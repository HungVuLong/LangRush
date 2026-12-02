/**
 * P05 Multiplayer Lobby — PostgreSQL ONLY. Firebase removed.
 *
 * Realtime lobby for 2–8 players backed by Spring Boot + PostgreSQL (`/api/rooms`).
 * NO synchronized gameplay. NO Firebase / Realtime Database.
 *
 * Room data structure (PG `rooms` + `room_players`), exposed as `Room`:
 *   code, hostId, status, minPlayers, maxPlayers, matchId, createdAt
 *   players/{uid}: { id, name, ready, isHost, connected, joinedAt, lastSeen }
 *
 * Synchronization: `listenRoom` polls `GET /api/rooms/{code}` (all participants converge on same DB state).
 */

import { api, apiClient, ApiError } from '../lib/api';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const ROOM_CODE_LENGTH = 5;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_REGEX = /^[A-HJ-NP-Z2-9]{5}$/;
export const POLL_INTERVAL_MS = 1000;

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------

export type RoomStatus = 'LOBBY' | 'STARTING' | 'IN_MATCH' | 'FINISHED' | 'CLOSED';

export interface RoomPlayer {
  id: string;
  name: string;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
  lastSeen: number;
}

export interface Room {
  code: string;
  hostId: string;
  status: RoomStatus;
  minPlayers: number;
  maxPlayers: number;
  matchId: string | null;
  createdAt: number;
  players: Record<string, RoomPlayer>;
}

export interface LobbyIdentity {
  uid: string;
  name: string;
}

export type LobbyErrorCode =
  | 'UNAUTHENTICATED' | 'INVALID_ROOM_CODE' | 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'ROOM_CLOSED'
  | 'ALREADY_STARTED' | 'ALREADY_IN_ROOM' | 'NOT_HOST' | 'NOT_ENOUGH_PLAYERS' | 'PLAYERS_NOT_READY'
  | 'INVALID_PLAYER' | 'INVALID_NAME' | 'UNKNOWN';

export class LobbyError extends Error {
  readonly code: LobbyErrorCode;
  constructor(code: LobbyErrorCode, message?: string) { super(message ?? code); this.name = 'LobbyError'; this.code = code; }
}

export type Unsubscribe = () => void;

// ---------------------------------------------------------------------------
// Room code + validation (pure)
// ---------------------------------------------------------------------------

export function generateRoomCode(rng: (n: number) => Uint8Array = secureRandomBytes): string {
  const bytes = rng(ROOM_CODE_LENGTH); let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  return code;
}
function secureRandomBytes(n: number): Uint8Array {
  const arr = new Uint8Array(n);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(arr);
  else for (let i = 0; i < n; i++) arr[i] = Math.floor(Math.random() * 256);
  return arr;
}
export function normalizeRoomCode(code: string): string { return code.trim().toUpperCase().replace(/\s+/g, ''); }
export function isValidRoomCode(code: string): boolean { return ROOM_CODE_REGEX.test(normalizeRoomCode(code)); }

export function validateIdentity(identity: LobbyIdentity): void {
  if (!identity || !identity.uid || typeof identity.uid !== 'string') throw new LobbyError('UNAUTHENTICATED', 'Missing uid');
  const name = (identity.name ?? '').trim();
  if (name.length < 1 || name.length > 32) throw new LobbyError('INVALID_NAME', 'Name must be 1-32 chars');
}

export function playerCount(room: Room | null | undefined): number { return room?.players ? Object.keys(room.players).length : 0; }
export function isRoomOpen(room: Room | null | undefined): boolean {
  if (!room) return false;
  if (room.status === 'CLOSED' || room.status === 'IN_MATCH' || room.status === 'FINISHED') return false;
  return playerCount(room) < (room.maxPlayers ?? MAX_PLAYERS);
}
export function isHost(room: Room | null | undefined, uid: string): boolean { return !!room && room.hostId === uid; }
export function allReady(room: Room | null | undefined): boolean {
  const players = room ? Object.values(room.players ?? {}) : [];
  return players.length > 0 && players.every((p) => p.ready);
}
export function canStart(room: Room | null | undefined, uid: string): boolean {
  return isHost(room, uid) && room?.status === 'LOBBY' && playerCount(room) >= (room?.minPlayers ?? MIN_PLAYERS)
    && playerCount(room) <= (room?.maxPlayers ?? MAX_PLAYERS) && allReady(room);
}

// ---------------------------------------------------------------------------
// PostgreSQL-backed operations (Spring Boot /api/rooms)
// ---------------------------------------------------------------------------

function apiErrorToLobby(e: unknown): LobbyError {
  if (e instanceof LobbyError) return e;
  const anyE = e as { status?: number; body?: { code?: LobbyErrorCode; message?: string }; message?: string };
  if (e instanceof ApiError || anyE?.body !== undefined || anyE?.status !== undefined) {
    const code = anyE.body?.code ?? mapStatus(anyE.status ?? 0);
    return new LobbyError(code, anyE.body?.message ?? anyE.message);
  }
  return new LobbyError('UNKNOWN', (e as Error)?.message);
}
function mapStatus(status: number): LobbyErrorCode {
  switch (status) {
    case 401: return 'UNAUTHENTICATED';
    case 404: return 'ROOM_NOT_FOUND';
    case 409: return 'ROOM_FULL';
    case 403: return 'NOT_HOST';
    case 400: return 'INVALID_ROOM_CODE';
    default: return 'UNKNOWN';
  }
}

/** Create room; host=creator; unique 5-char code (server-generated, collision-safe). */
export async function createRoom(_db: unknown, identity: LobbyIdentity, opts: { maxPlayers?: number } = {}): Promise<Room> {
  validateIdentity(identity);
  try {
    return await apiClient.post<Room>('rooms', { identity, maxPlayers: opts.maxPlayers ?? MAX_PLAYERS });
  } catch (e) { throw apiErrorToLobby(e); }
}

export async function joinRoom(_db: unknown, code: string, identity: LobbyIdentity): Promise<Room> {
  validateIdentity(identity);
  const norm = normalizeRoomCode(code);
  if (!isValidRoomCode(norm)) throw new LobbyError('INVALID_ROOM_CODE', `Invalid room code: ${code}`);
  try { return await apiClient.post<Room>(`rooms/${norm}/join`, { identity }); }
  catch (e) { throw apiErrorToLobby(e); }
}

export async function leaveRoom(_db: unknown, code: string, uid: string): Promise<void> {
  try { await apiClient.post(`rooms/${normalizeRoomCode(code)}/leave`, { uid }); }
  catch (e) { throw apiErrorToLobby(e); }
}

export async function setReady(_db: unknown, code: string, uid: string, ready: boolean): Promise<void> {
  try { await apiClient.post(`rooms/${normalizeRoomCode(code)}/ready`, { uid, ready }); }
  catch (e) { throw apiErrorToLobby(e); }
}

export async function startMatch(_db: unknown, code: string, uid: string, opts: { requireAllReady?: boolean } = {}): Promise<{ matchId: string }> {
  try { return await apiClient.post<{ matchId: string }>(`rooms/${normalizeRoomCode(code)}/start`, { uid, requireAllReady: opts.requireAllReady }); }
  catch (e) { throw apiErrorToLobby(e); }
}

export async function closeRoom(_db: unknown, code: string, uid: string): Promise<void> {
  try { await apiClient.post(`rooms/${normalizeRoomCode(code)}/close`, { uid }); }
  catch (e) { throw apiErrorToLobby(e); }
}

export async function getRoom(code: string): Promise<Room | null> {
  try { return await apiClient.get<Room>(`rooms/${normalizeRoomCode(code)}`); }
  catch { return null; }
}

export async function markDisconnected(_db: unknown, code: string, uid: string): Promise<void> {
  try { await apiClient.post(`rooms/${normalizeRoomCode(code)}/presence`, { uid, connected: false }); } catch { /* ignore */ }
}

/** Subscribe to room updates. PostgreSQL has no push; poll so all participants converge on same state. */
export function listenRoom(_db: unknown, code: string, callback: (room: Room | null) => void, intervalMs = POLL_INTERVAL_MS): Unsubscribe {
  const norm = normalizeRoomCode(code);
  let cancelled = false;
  const tick = async () => {
    if (cancelled) return;
    const room = await getRoom(norm);
    if (!cancelled) callback(room);
  };
  void tick();
  const handle = setInterval(() => { void tick(); }, intervalMs);
  return () => { cancelled = true; clearInterval(handle); };
}

export function roomPlayers(room: Room | null | undefined): RoomPlayer[] { return room ? Object.values(room.players ?? {}) : []; }

// no-op kept for API parity; presence is server-managed (POST presence) + leave; no Firebase onDisconnect.
export function setupPresence(_db: unknown, code: string, uid: string): Unsubscribe {
  void apiClient.post(`rooms/${normalizeRoomCode(code)}/presence`, { uid, connected: true }).catch(() => {});
  return () => { void markDisconnected(null, code, uid); };
}

// `api` re-export for callers; no Firebase Database.
export { api, apiClient };

