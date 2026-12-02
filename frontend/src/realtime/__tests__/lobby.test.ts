import { describe, it, expect, vi, beforeEach } from 'vitest';

// In-memory PostgreSQL-backed API stub (multiple sessions share one store). NO Firebase.
interface PRoom { code: string; hostId: string; status: string; minPlayers: number; maxPlayers: number; matchId: string | null; createdAt: number; players: Record<string, any>; }
const store = new Map<string, PRoom>();

vi.mock('../../lib/api', () => {
  const api = {
    post: vi.fn(async (path: string, body: any) => {
      const parts = path.split('/');
      if (path === 'rooms') {
        const code = 'ABC23';
        const room: PRoom = { code, hostId: body.identity.uid, status: 'LOBBY', minPlayers: 2, maxPlayers: body.maxPlayers ?? 8, matchId: null, createdAt: 0, players: {} };
        room.players[body.identity.uid] = { id: body.identity.uid, name: body.identity.name, ready: false, isHost: true, connected: true, joinedAt: 0, lastSeen: 0 };
        store.set(code, room); return room;
      }
      const code = parts[1].toUpperCase();
      const room = store.get(code); if (!room) throw Object.assign(new Error('not found'), { name: 'ApiError', status: 404, body: { code: 'ROOM_NOT_FOUND' } });
      const action = parts[2];
      if (action === 'join') {
        if (room.players[body.identity.uid]) throw Object.assign(new Error('dup'), { name: 'ApiError', status: 409, body: { code: 'ALREADY_IN_ROOM' } });
        if (Object.keys(room.players).length >= room.maxPlayers) throw Object.assign(new Error('full'), { name: 'ApiError', status: 409, body: { code: 'ROOM_FULL' } });
        if (room.status !== 'LOBBY') throw Object.assign(new Error('started'), { name: 'ApiError', status: 409, body: { code: 'ALREADY_STARTED' } });
        room.players[body.identity.uid] = { id: body.identity.uid, name: body.identity.name, ready: false, isHost: false, connected: true, joinedAt: 0, lastSeen: 0 };
        return room;
      }
      if (action === 'leave') {
        delete room.players[body.uid];
        if (Object.keys(room.players).length === 0) { store.delete(code); return; }
        if (room.hostId === body.uid) { const nh = Object.keys(room.players)[0]; room.hostId = nh; for (const k of Object.keys(room.players)) room.players[k].isHost = k === nh; }
        return;
      }
      if (action === 'ready') { room.players[body.uid].ready = body.ready; return; }
      if (action === 'start') {
        if (room.hostId !== body.uid) throw Object.assign(new Error('not host'), { name: 'ApiError', status: 403, body: { code: 'NOT_HOST' } });
        const n = Object.keys(room.players).length;
        if (n < room.minPlayers) throw Object.assign(new Error('few'), { name: 'ApiError', status: 409, body: { code: 'NOT_ENOUGH_PLAYERS' } });
        if (body.requireAllReady !== false && Object.values(room.players).some((p: any) => !p.ready)) throw Object.assign(new Error('not ready'), { name: 'ApiError', status: 409, body: { code: 'PLAYERS_NOT_READY' } });
        if (room.status !== 'LOBBY') throw Object.assign(new Error('started'), { name: 'ApiError', status: 409, body: { code: 'ALREADY_STARTED' } });
        room.status = 'IN_MATCH'; const matchId = 'match-1'; room.matchId = matchId; return { matchId };
      }
      if (action === 'close') { room.status = 'CLOSED'; return; }
      if (action === 'presence') { return; }
      return;
    }),
    get: vi.fn(async (path: string) => {
      const code = path.split('/')[1]?.toUpperCase(); const room = store.get(code);
      if (!room) throw Object.assign(new Error('not found'), { name: 'ApiError', status: 404 });
      return room;
    }),
  };
  class ApiError extends Error { status = 0; body: unknown; constructor(m = 'x') { super(m); } }
  return { api, apiClient: api, ApiError };
});

import {
  createRoom, joinRoom, leaveRoom, setReady, startMatch, listenRoom, isValidRoomCode,
  normalizeRoomCode, generateRoomCode, playerCount, canStart, MIN_PLAYERS, MAX_PLAYERS,
} from '../lobby';

const db = undefined;
const A = { uid: 'alice', name: 'Alice' };
const B = { uid: 'bob', name: 'Bob' };

beforeEach(() => store.clear());

describe('P05 lobby — room codes + validation (PostgreSQL, no Firebase)', () => {
  it('room code format + normalization', () => {
    expect(isValidRoomCode('ABC23')).toBe(true);
    expect(isValidRoomCode('abc23')).toBe(true);
    expect(isValidRoomCode('ABC')).toBe(false);
    expect(isValidRoomCode('ABCIO')).toBe(false);
    expect(normalizeRoomCode(' abc23 ')).toBe('ABC23');
    expect(generateRoomCode(() => new Uint8Array([1, 2, 3, 4, 5])).length).toBe(5);
  });
  it('rejects invalid room operations', async () => {
    await expect(joinRoom(db, 'BAD', A)).rejects.toMatchObject({ code: 'INVALID_ROOM_CODE' });
    await expect(joinRoom(db, 'ZZZZZ', A)).rejects.toMatchObject({ code: 'ROOM_NOT_FOUND' });
    await expect(createRoom(db, { uid: '', name: 'x' })).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });
});

describe('P05 lobby — multiple sessions, 2–8 players, host, ready, sync', () => {
  it('create + join + synchronized room state', async () => {
    const room = await createRoom(db, A);
    expect(room.code.length).toBe(5); expect(room.hostId).toBe('alice'); expect(room.status).toBe('LOBBY'); expect(playerCount(room)).toBe(1);
    const seen: unknown[] = []; const unsub = listenRoom(db, room.code, (r) => seen.push(r));
    await joinRoom(db, room.code, B);
    const got = await import('../lobby').then((m) => m.getRoom(room.code));
    expect(playerCount(got!)).toBe(2); unsub();
  });

  it('only host can start; needs >=2; all ready', async () => {
    const room = await createRoom(db, A); await joinRoom(db, room.code, B);
    await expect(startMatch(db, room.code, 'bob')).rejects.toMatchObject({ code: 'NOT_HOST' });
    await expect(startMatch(db, room.code, 'alice')).rejects.toMatchObject({ code: 'PLAYERS_NOT_READY' });
    await setReady(db, room.code, 'alice', true); await setReady(db, room.code, 'bob', true);
    const { matchId } = await startMatch(db, room.code, 'alice'); expect(matchId).toBeTruthy();
    await expect(startMatch(db, room.code, 'alice')).rejects.toMatchObject({ code: 'ALREADY_STARTED' });
  });

  it('not enough players (min 2); player limit 8; room full', async () => {
    const room = await createRoom(db, A); await setReady(db, room.code, 'alice', true);
    await expect(startMatch(db, room.code, 'alice')).rejects.toMatchObject({ code: 'NOT_ENOUGH_PLAYERS' });
    const r2 = await createRoom(db, A);
    for (let i = 1; i < MAX_PLAYERS; i++) await joinRoom(db, r2.code, { uid: `u${i}`, name: `U${i}` });
    await expect(joinRoom(db, r2.code, { uid: 'uX', name: 'UX' })).rejects.toMatchObject({ code: 'ROOM_FULL' });
    expect(MIN_PLAYERS).toBe(2); expect(MAX_PLAYERS).toBe(8);
  });

  it('leave room; host transfer; empty room removed', async () => {
    const room = await createRoom(db, A); await joinRoom(db, room.code, B);
    await leaveRoom(db, room.code, 'alice');
    const after = await import('../lobby').then((m) => m.getRoom(room.code));
    expect(after?.hostId).toBe('bob'); expect(playerCount(after!)).toBe(1);
    await leaveRoom(db, room.code, 'bob');
    const gone = await import('../lobby').then((m) => m.getRoom(room.code));
    expect(gone).toBeNull();
  });

  it('canStart gating (host + min + all ready)', async () => {
    const room = await createRoom(db, A); await joinRoom(db, room.code, B);
    expect(canStart(room, 'alice')).toBe(false);
    await setReady(db, room.code, 'alice', true); await setReady(db, room.code, 'bob', true);
    const got = await import('../lobby').then((m) => m.getRoom(room.code));
    expect(canStart(got!, 'alice')).toBe(true); expect(canStart(got!, 'bob')).toBe(false);
  });
});

