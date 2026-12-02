import { useState } from 'react';
import { useLobby } from '../hooks/useLobby';
import { roomPlayers, MIN_PLAYERS, MAX_PLAYERS } from '../realtime/lobby';

/**
 * P05 Multiplayer Lobby UI. 2–8 players. PostgreSQL (Spring Boot + `@api`). NO synchronized gameplay.
 */
export function LobbyScreen({
  userId, username = 'Player', onExit, onMatchStart,
}: {
  userId: string;
  username?: string;
  onExit?: () => void;
  onMatchStart?: (matchId: string) => void;
}) {
  const lobby = useLobby({ identity: { uid: userId, name: username } });
  const [codeInput, setCodeInput] = useState('');
  const { room, code, error, busy, isHost, canStart, playerCount } = lobby;
  const players = roomPlayers(room);

  const handleStart = async () => {
    const res = await lobby.start({ requireAllReady: true });
    if (res?.matchId) onMatchStart?.(res.matchId);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Multiplayer Lobby</h1>
        {onExit && <button className="px-3 py-1 border rounded" onClick={onExit}>Exit</button>}
      </div>

      {!room && (
        <div className="space-y-3 p-4 border rounded-lg">
          <div className="flex gap-2">
            <button className="px-4 py-2 bg-blue-600 text-white rounded" disabled={busy} onClick={() => lobby.create()}>Create room</button>
          </div>
          <div className="flex gap-2">
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Room code"
              className="px-3 py-2 border rounded uppercase tracking-widest"
              maxLength={5}
              aria-label="Room code"
            />
            <button className="px-4 py-2 border rounded" disabled={busy || codeInput.trim().length < 5} onClick={() => lobby.join(codeInput)}>Join</button>
          </div>
        </div>
      )}

      {room && (
        <div className="space-y-4 p-4 border rounded-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm text-gray-500">Room code</div>
              <div className="text-3xl font-mono font-bold tracking-widest">{code ?? room.code}</div>
            </div>
            <div className="text-right">
              <div className="text-sm">{playerCount}/{room.maxPlayers} players</div>
              <div className="text-xs text-gray-500">status {room.status}</div>
              <div className="text-xs">{isHost ? 'You are host' : `Host: ${room.hostId}`}</div>
            </div>
          </div>

          <ul className="space-y-2">
            {players.map((p) => (
              <li key={p.id} className="flex items-center justify-between border rounded px-3 py-2">
                <span className="font-medium">
                  {p.name}{p.id === userId ? ' (you)' : ''}{p.isHost ? ' · host' : ''}
                </span>
                <span className="flex items-center gap-2 text-sm">
                  <span className={p.connected ? 'text-green-600' : 'text-gray-400'}>{p.connected ? 'online' : 'offline'}</span>
                  <span className={p.ready ? 'text-green-600' : 'text-gray-400'}>{p.ready ? 'ready' : 'not ready'}</span>
                </span>
              </li>
            ))}
          </ul>

          <p className="text-xs text-gray-500">{MIN_PLAYERS}–{MAX_PLAYERS} players. All participants see synchronized lobby state.</p>

          <div className="flex flex-wrap gap-2">
            <button className="px-4 py-2 border rounded" disabled={busy || room.status !== 'LOBBY'}
              onClick={() => lobby.ready(!(players.find((p) => p.id === userId)?.ready ?? false))}>
              {players.find((p) => p.id === userId)?.ready ? 'Unready' : 'Ready'}
            </button>
            {isHost && (
              <button className="px-4 py-2 bg-blue-600 text-white rounded" disabled={busy || !canStart} onClick={handleStart}>
                Start match
              </button>
            )}
            {isHost && <button className="px-4 py-2 border rounded" disabled={busy} onClick={() => lobby.close()}>Close room</button>}
            <button className="px-4 py-2 border rounded" disabled={busy} onClick={() => lobby.leave()}>Leave</button>
          </div>
        </div>
      )}

      {error && <div role="alert" className="p-3 border border-red-200 bg-red-50 text-red-700 rounded">{error}</div>}
    </div>
  );
}

export default LobbyScreen;
