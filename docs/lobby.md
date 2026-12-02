# LangRush — P05 Multiplayer Lobby

Multiplayer lobby for **2–8 players**. **PostgreSQL**. **No synchronized gameplay** (not P06). 

## Technology
`frontend/src/realtime/lobby.ts` + `frontend/src/hooks/useLobby.ts` + `frontend/src/components/LobbyScreen.tsx`. PostgreSQL `rooms`+`room_players`. `@api`. `GET /api/rooms`. `listenRoom` polling. 

## Room data structure
```
rooms/{CODE}/
  code: string                 // == $code
  hostId: string               // uid of host
  status: LOBBY|STARTING|IN_MATCH|FINISHED|CLOSED
  minPlayers: 2
  maxPlayers: 2..8             // player limit (default 8)
  matchId: string|null
  createdAt: serverTimestamp
  players/{uid}/
    id, name, ready, isHost, connected, joinedAt, lastSeen
```
`rooms/{CODE}` single source. `listenRoom` polling. 

## Operations
- **createRoom(db, identity, {maxPlayers})**: validate identity; `generateRoomCode` (`CODE_LENGTH=5`, alphabet no ambiguous `I,O,0,1`, `CODE_REGEX=/^[A-HJ-NP-Z2-9]{5}$/`); unique (`get` + `runTransaction` abort); host=creator; `LOBBY`; `min=2,max<=8`; `setupPresence`. Retries collisions. 
- **joinRoom(db, code, identity)**: normalize; `INVALID_ROOM_CODE`; atomic `runTransaction`; `ROOM_NOT_FOUND`; `ROOM_CLOSED`; `ALREADY_STARTED`; `ALREADY_IN_ROOM`; `ROOM_FULL`; adds player `ready=false`. `setupPresence`. 
- **leaveRoom(db, code, uid)**: remove; **host transfer** to another; empty room `CLOSED`+removed. 
- **setReady(db, code, uid, ready)**: self only; `INVALID_PLAYER`; `LOBBY`. 
- **startMatch(db, code, uid, {requireAllReady=true})**: **host only `NOT_HOST`**; `LOBBY`; `minPlayers<=n<=maxPlayers`; `allReady`; `NOT_ENOUGH_PLAYERS`; `PLAYERS_NOT_READY`; `ROOM_FULL`; `ALREADY_STARTED`; `STARTING`→`IN_MATCH`; `matchId`. **No gameplay sync.** `onMatchStart`. 
- **closeRoom(db, code, uid)**: host only. 
- `LobbyError(code)`. 

## Presence / disconnection
`setupPresence` POST presence `connected=true`; `markDisconnected` `connected=false`; `leaveRoom`; host transfer. Disconnected shown `offline`. 

## Room status
`LOBBY → STARTING → IN_MATCH → FINISHED | CLOSED`. Join only `LOBBY`. ready only `LOBBY`. 

## Host permissions
`isHost(room,uid)`; `startMatch`/`closeRoom` `NOT_HOST`. `canStart`. 

## Realtime synchronization
`listenRoom(db,code,cb)`. `useLobby`. **All participants see synchronized lobby state.** 

## `useLobby`
`create`,`join`,`leave`,`ready`,`start`,`close`,`room`,`code`,`error`,`busy`,`isHost`,`canStart`,`playerCount`,`minPlayers`,`maxPlayers`. `db`. `identity`. 

## UI `LobbyScreen`
Create/join (code), room code, players+host+ready+connected, min/max, ready toggle, host start, close, leave, error, `screen==='lobby'`, `HomeScreen onLobby`, `onMatchStart`. 

## PostgreSQL config + rules
``VITE_API_URL`. `AuthScreen` is simulated (P00); `userId` passed; **not** re-implementing PostgreSQL Auth in P05. 

## Invalid operations rejected
`LobbyError`. `@` no. 

## Tests (executed)
`lobby.test.ts` **in-memory PostgreSQL API mock, multiple sessions**: code, invalid, not-found, full(8), host, ready, start gating, `NOT_HOST`, `NOT_ENOUGH_PLAYERS`, `PLAYERS_NOT_READY`, `ALREADY_STARTED`, leave/host-transfer/empty, canStart. **Not claimed: live PostgreSQL + 2 real browsers** (backend not run here). `typecheck/lint/test(50)/build`. 

**Stop after completing the lobby. No synchronized gameplay.**



