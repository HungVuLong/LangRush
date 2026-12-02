# LangRush — P06 Real-Time Multiplayer

**2–8 players, one synchronized match.** **Server-authoritative.** **PostgreSQL single source of truth. NO Firebase.** No client-trusted correctness / rewards / positions / results / opponent state. Builds on P03 `game-core`, P04 `QuestionService`, P05 `Room`/`Match`. 

## Trusted coordinator
**Spring Boot `MatchService`** is the trusted coordinator. **Firebase + Spring Boot responsibility split:** **none — Firebase is removed.** No Firebase RTDB/Firestore/Auth; no dual store; no conflicting source of truth. **PostgreSQL `matches` + `match_participants` + `match_events`** is the only source. Lobby `RoomService` (P05) → `MatchService`. 

### Conflict resolution
`@Transactional` + **`MatchRepository.findByIdForUpdate` `PESSIMISTIC_WRITE`** lock + serialized per-match processing ⇒ simultaneous player actions applied in a **serial order**; last writer can't corrupt. **No first-write-wins Firebase; no client conflict resolution.** 

## Match state synchronization
**`MatchState`** `matchId,matchType,phase,players[MatchPlayer],winnerId,finishedAt,version`. `MatchPhase` `WAITING,STARTING,CHOOSING_ROUTE,ANSWERING,RESOLVING,MOVING,FINISHED`. **`MatchPlayer`** `playerId,username,position,correct,incorrect,checkpoint,stunned,stunnedUntilMs,connected,finished,rank,lastSeenMs`. `MAX_STEPS=24`,`TOTAL_CHECKPOINTS=6`,`MIN_PLAYERS=2`,`MAX_PLAYERS=8`. `GET /api/matches/{id}/state`, `/participants`, `/events`, `/{id}`. `MatchEvent` audit. Clients render server state; **do not** track opponent state. 

**`game-core`** `MatchResult`/`computeMatchResult`/`resolveRoute`/`applyCorrect`/`applyWrong` shared rules; server `MatchService.resolveRoute` canonical. 

## Synchronized
- **Player presence** `MatchParticipant.connected/lastSeen`; `setConnected`; `heartbeat`; `POST /{id}/presence`. 
- **Route selection** `MatchAction.ROUTE_SELECTED` `routeId`; server validates `isValidRoute(easy|medium|hard)`; rejects if stunned/invalid; **no client reward.** 
- **Question assignments** server `QuestionService.randomQuestion(...exclude)` + `match_participants.vocab_encountered` no-repeat (P04); client gets `QuestionDTO` **no correct**. 
- **Answer submissions** `MatchAction.ANSWER_SUBMITTED` `questionId,selectedOptionId`; **server `QuestionService.submitAnswer` validates `question_options.is_correct`; `match_participants.vocab_encountered`; no client correctness.** `matchId,userId` server. 
- **Rewards + penalties** server `resolveRoute`: Easy +1/1s, Medium +2/2s, Hard +4/back1/3.5s; cap24; floor0; `RouteOutcome`. 
- **Player movement** server `MatchParticipant.position`. 
- **Stun status** `stunnedUntil`; `stunned`; blocks actions; `STUN` cleared by time. 
- **Finish state** `FINISHED`; `matches.status=finished`; `finished_at`. 
- **Winner** server-derived `MatchService.finishInternal` sorted `position desc, correct desc, incorrect asc`; `final_rank`; `matches.winner_id`; **not caller-supplied; not client.** `computeMatchResult`. 

## Disconnection + reconnection
`connected=false` (not delete); `last_seen`; `DISCONNECTED`/`LEAVE`; **match state retained in PostgreSQL**; `RECONNECTED` resumes; `GET /state`; `heartbeat`. **Reconnection does not corrupt.** P05 lobby presence separate. 

## Prevent duplicate actions
`MatchAction.idempotencyKey` required; `match_events UNIQUE(match_id,idempotency_key)` + `existsByMatchIdAndIdempotencyKey` → idempotent replay no-op; `MatchParticipant.last_action_id`; `@Transactional`. `finishMatch` idempotent. 

## Handle simultaneous player actions
serialized `PESSIMISTIC_WRITE` + `@Transactional`; per-match ordering; no client merge. 

## Invalid state transitions rejected
`@Valid @NotNull @NotBlank`; `IllegalArgumentException`/`IllegalStateException`→`ProblemDetail`. Reject: `Match already finished`, not participant, stunned, invalid route, missing `questionId/selectedOptionId`, invalid `idempotencyKey`, unknown match, `selectedOptionId` not belonging. 

## API
`POST /api/matches/{id}/actions`, `GET /api/matches/{id}/state`, `GET /api/matches/{id}/events`, `POST /api/matches/{id}/presence`, `GET /api/matches/{id}`, `/participants`, `POST /finish`. **`PUT /progress` `@Deprecated` no longer trusts client `position/correct/incorrect`** (use `submitMatchAction`). **`POST /finish` winner server-derived** (caller id ignored). `@AuthenticationPrincipal`, no client `userId`. 

## DB
`V5__realtime_match.sql`: `match_participants.connected/stunned_until/last_seen/last_action_id`, `match_events`. `V1`+`V4`; `ddl-auto=validate`. 

## Tests (executed)
`MatchServiceTest` (server reward +4 not trusting client; hard-wrong back1+stun; resolveRoute; idempotency; duplicate; invalid; finish winner server; finish idempotent; disconnect/reconnect). `./gradlew test` **16** + **7**. 

**Stop after verification.**
