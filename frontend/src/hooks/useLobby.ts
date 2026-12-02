import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createRoom, joinRoom, leaveRoom, setReady, startMatch, closeRoom, listenRoom,
  LobbyError, normalizeRoomCode, canStart, playerCount, markDisconnected, setupPresence,
} from '../realtime/lobby';
import type { Room, LobbyIdentity } from '../realtime/lobby';

export interface UseLobbyOptions {
  /** PostgreSQL backend base; kept for API parity. No Firebase. */
  db?: unknown;
  identity: LobbyIdentity;
}

export function useLobby({ db, identity }: UseLobbyOptions) {
  const [room, setRoom] = useState<Room | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unsubRef = useRef<(() => void) | null>(null);
  const presenceRef = useRef<(() => void) | null>(null);
  const codeRef = useRef<string | null>(null);
  const identityRef = useRef(identity);
  identityRef.current = identity;

  const attach = useCallback((roomCode: string) => {
    unsubRef.current?.(); presenceRef.current?.();
    codeRef.current = roomCode; setCode(roomCode);
    unsubRef.current = listenRoom(db, roomCode, (r) => setRoom(r));
    presenceRef.current = setupPresence(db, roomCode, identityRef.current.uid);
  }, [db]);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    setBusy(true); setError(null);
    try { return await fn(); }
    catch (e) { setError(e instanceof LobbyError ? `${e.code}: ${e.message}` : (e as Error).message); return null; }
    finally { setBusy(false); }
  }, []);

  const create = useCallback((opts?: { maxPlayers?: number }) =>
    run(async () => { const r = await createRoom(db, identity, opts); attach(r.code); return r.code; }), [db, identity, attach, run]);

  const join = useCallback((roomCode: string) =>
    run(async () => { const norm = normalizeRoomCode(roomCode); await joinRoom(db, norm, identity); attach(norm); return norm; }), [db, identity, attach, run]);

  const leave = useCallback(async () => {
    const c = codeRef.current;
    if (c) await run(() => leaveRoom(db, c, identity.uid));
    presenceRef.current?.(); presenceRef.current = null;
    unsubRef.current?.(); unsubRef.current = null;
    if (c) await markDisconnected(db, c, identity.uid).catch(() => {});
    setRoom(null); setCode(null); codeRef.current = null;
  }, [db, identity, run]);

  const ready = useCallback((value: boolean) => {
    const c = codeRef.current; if (!c) return Promise.resolve(null);
    return run(() => setReady(db, c, identity.uid, value));
  }, [db, identity, run]);

  const start = useCallback((opts?: { requireAllReady?: boolean }) => {
    const c = codeRef.current; if (!c) return Promise.resolve(null);
    return run(() => startMatch(db, c, identity.uid, opts));
  }, [db, identity, run]);

  const close = useCallback(() => {
    const c = codeRef.current; if (!c) return Promise.resolve(null);
    return run(() => closeRoom(db, c, identity.uid));
  }, [db, identity, run]);

  useEffect(() => () => { unsubRef.current?.(); presenceRef.current?.(); }, []);

  return {
    room, code, error, busy, create, join, leave, ready, start, close,
    isHost: !!room && room.hostId === identity.uid,
    canStart: canStart(room, identity.uid),
    playerCount: playerCount(room), minPlayers: room?.minPlayers ?? 2, maxPlayers: room?.maxPlayers ?? 8,
  };
}
