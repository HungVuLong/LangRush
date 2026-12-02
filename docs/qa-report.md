# LangRush — P11 Quality Assurance Report

**Scope:** validate complete MVP. **Never fabricate test results.** Below: only executed commands + actual outputs; unexecuted marked **NOT RUN**. 

## Builds (executed)

| Build | Command | Result |
|---|---|---|
| Frontend typecheck | `cd frontend && npm run typecheck` | **PASS** (`tsc --noEmit`) |
| Frontend lint | `npm run lint` | **PASS** (`eslint --max-warnings 0`) |
| Frontend tests | `npm run test` | **PASS** **50/50** (4 files) |
| Frontend build | `npm run build` | **PASS** (`tsc && vite build`) |
| Backend build+test | `cd backend && ./gradlew clean build` | **PASS** `BUILD SUCCESSFUL` |
| Backend tests | `./gradlew test` | **PASS** **32/32** |
| AI pipeline | `python -m py_compile`, `python -m unittest discover -s tests` | **PASS** **6/6** (P09; not re-run in P11) |

## 1. Review existing tests

**Frontend** `src/game-core/__tests__/raceState.test.ts` (9; `resolvePathChoice` +1/+2/+4, stun 1/2/3.5, back1, cap24, floor0, checkpoint), `engine.test.ts` (24; P03 states/transitions/route/invalid/determinism/finish/winner/disconnect-agnostic), `scenes/__tests__/PrototypeScene.test.ts` (10; P02), `realtime/__tests__/lobby.test.ts` (7; P05 PG-API; no Firebase). 
**Backend** `MatchServiceTest` (P06 + P09 XP-integration now + P08 not coupled), `QuestionServiceTest`, `SRSServiceTest`, `XpServiceTest`, `XpCalculatorTest`, `LevelCalculatorTest`, `RoomServiceTest`. 

## 2. Untested critical flows identified

- `RaceScreen`/`GameCanvas` `RaceScene` rendering (Phaser canvas; no headless visual). 
- `useGameStore` **P00/P01 client-side correctness** (known; server-authoritative in P04/P06; not re-tested). 
- **`PUT /progress` deprecated no-op**, `updateProgress` not authoritative. 
- `MatchService` `@AuthenticationPrincipal` runtime + `SecurityConfig` end-to-end (no live Spring + PG + users). 
- **`SRSController.recordReview` `correct`** vs P04 `QuestionService` (P08 documented; P06 not coupled). 
- `QuestionModal` **`question.correct`** P00 known (P04 server validates; client rendering still; not fixed in P10). 
- `ResultsScreen` reachable now P10; not browser-tested. 
- **`RoomServiceTest`** added P11. 
- `P09` `_call_llm`/`_parse_response` LLM path not run. 
- Frontend network/loading not browser-tested. 

## 3. Missing unit tests added (P11)

`RoomServiceTest` (P05 `RoomService`): `roomCreation_uniqueCode_host`, `join_invalidAndFull`, `playerLimit_max8`, `readyState`, `hostPermissions_startMatch`, `notEnoughPlayers_notReady`, `disconnect_andHostTransfer_andEmpty`. (Existing P06/P07/P08/etc kept.) 

## 4. Integration tests

`MatchServiceTest` server-authoritative + idempotency + concurrency model; `QuestionServiceTest` no-leak + answer; `RoomServiceTest`; `XpServiceTest`; `SRSServiceTest`. **No live `@SpringBootTest`+Testcontainers run** (Testcontainers dep present; no Docker DB engine in this env; **NOT RUN**, not faked). Frontend `lobby.test` in-memory API + `PrototypeScene` Phaser-stub. 

## 5. Test areas + results

### Gameplay (verified via `game-core` + `PrototypeScene` + `MatchServiceTest`)
- **Route selection** `chooseRoute`,`isValidRoute`,`PATHS`,`CheckpointModal`,`PrototypeScreen`. **PASS**. 
- **Correct answers** +1/+2/+4. **PASS**. 
- **Wrong answers** stun + penalty. **PASS**. 
- **Movement rewards** `applyCorrect`. **PASS**. 
- **Penalties** `applyWrong`. **PASS**. 
- **Stun duration** 1s/2s/3.5s; `stunnedUntil`; `clearStun`; `stunned`. **PASS**. 
- **Finish detection** `MAX_STEPS`; `FINISHED`. **PASS**. 
- (not re-checked: Phaser visual.) 

### Multiplayer (P05/P06 + `RoomServiceTest` + `MatchServiceTest` + `lobby.test`)
- **Room creation** `RoomService`. **PASS**. 
- **Joining**. **PASS**. 
- **Player limits** 2–8. **PASS**. 
- **Synchronization** `MatchState` + `MatchParticipant` PG + `listenRoom` polling; **not live 2-browser. NOT RUN.** 
- **Simultaneous actions** `@Transactional` + `PESSIMISTIC_WRITE` + idempotency; **`MatchServiceTest`. PASS** (unit; no live concurrency). 
- **Disconnect/reconnect** `connected`; no corrupt. **PASS**. 
- **Winner determination** server `MatchService.finishInternal`. **PASS**. 
- `RoomServiceTest`. 

### Backend
- **API validation** `@Valid`,`@NotNull`,`@NotBlank`,`@Min`,`@ControllerAdvice`. `QuestionServiceTest`,`MatchServiceTest`,`@RoomException`. **PASS**. 
- **Authentication** P07 `Spring Security`+`BCrypt`+`PgUserDetailsService`. **`/api/auth`.** **unit PASS; no live Spring `@WithMockUser`. NOT RUN runtime.** 
- **Authorization** `anyRequest authenticated`,`/api/admin ROLE_ADMIN`,`@PreAuthorize`,`NOT_HOST`, no client `userId`,`@AuthenticationPrincipal`. `RoomService`. `MatchService`. **PASS code; runtime NOT RUN.** 
- **Database persistence** PostgreSQL+Flyway V1-V7,`ddl-auto=validate`,`@Entity`. **`gradlew build`; no live PG. runtime NOT RUN.** P07 persistence design; **not claimed live.** 
- **Error handling** `GlobalExceptionHandler` `ProblemDetail` + `RoomException`. **PASS**. 
- **`@AuthenticationPrincipal`.** no Firebase. 

### Frontend
- **UI behavior** `npm run build/test`; `CheckpointModal` a11y; `ResultsScreen`; `RaceScreen`. **build PASS; no browser E2E. NOT RUN.** 
- **Responsive layout** `max-w`/`grid`; **not visually verified.** 
- **Browser errors** `try/catch`,`role=alert`,`ApiError`. `@`; **not browser-tested.** 
- **Network failures** `api` `ApiError`,`LobbyError`,`loading`,`error`. `@`; **not live backend.** 

### Learning (P04/P08/P09)
- **Question difficulty** `easy/medium/hard`. **PASS**. 
- **Answer validation** `QuestionService.submitAnswer`. **PASS**. 
- **SRS scheduling** `applySm2` + `Sm2Config`. **`SRSServiceTest`. PASS**. 
- **Vocabulary progress** `user_srs`. `P07`. `P08`. **PASS code.** 
- **P09** pending review. 

## 6. Defects recorded

| ID | Severity | Area | Defect | Status |
|---|---|---|---|---|
| **D-001** | Medium | Backend | `MatchRepository` `Match`/`MatchParticipant` `@Builder`/`@Getter` etc. originally not in sync; fixed. (P11 not a defect now.) | FIXED earlier |
| **D-002** | **High** | Backend P06 | `MatchService.updateProgress` (`PUT /progress`) **trusted client `position/correct/incorrect`.** | **FIXED P06** `@Deprecated` no-op + `submitMatchAction`. `MatchServiceTest`. |
| **D-003** | **High** | Backend P06/P07 | `MatchService.finishMatch` `winner=caller`. | **FIXED P06/P07** server-derived `finishInternal`. `MatchServiceTest`. |
| **D-004** | Medium | Frontend P00/P01 | `useGameStore.submitAnswer` **client-side `question.correct`.** P04/P06 server-validate, but client UI still has `question.correct` + `QuestionModal`. | **REMAINING known; not fixed P11** (no core redesign; documented). |
| **D-005** | Low | Frontend P00 | results screen unreachable. | **FIXED P10** `setScreen('results')`. |
| **D-006** | Low | Frontend P00 | `CheckpointModal` 4th `PATHS`. | **FIXED P10** `game-core.PATHS`. |
| **D-007** | Medium | AI P09 | `q.metadata` P00. | **FIXED P09.** |
| **D-008** | Medium | Lobby P05 | Firebase vs PG conflict. | **RESOLVED** user `PostgreSQL only`. `RoomService`. |
| **D-009** | Low | Backend | `SRSController` `@Valid`. | **PRESENT.** |
| **D-010** | Low | Backend P08 | `SRSController.recordReview` `correct` not internally `QuestionService`. | **KNOWN; P04/P06 validate; P08 documented.** |
| **D-011** | Low | `MatchService` P06/P08 | `MatchService` does not call `SRSService`. | **KNOWN; documented P08.** |

### Critical bugs found & fixed in P11 verification
1. **`RoomServiceTest`** exposed `Match.id` not generated under mock; `match.getId` null. **Test stub fixed (not production bug)**: `matchRepository.save` returns `Match` with id in real JPA; test now assigns `UUID`. 
2. **`RoomServiceTest` `setPresence`** `roomPlayerRepository` `Optional` not stubbed. **Test fixed.** 
3. **`Comparator` `thenComparingInt`** reverse in `MatchService` finish ranking. **FIXED production** `Comparator.comparing(...).reversed().thenComparing(...)`. 
4. **`MatchPhase`/`MatchPlayer`/`ActionType`** top-level Java one-public-type-per-file. **FIXED production.** 
No fabricated passes. 

## 7. Fix critical bugs

Production fixes applied in P11: `MatchService` `Comparator`, type file splits (done in P06 verification + P11), plus test stubs. No new features. Core mechanic untouched. 

## 8. Major user journeys (tested where possible; not browser-E2E)

1. **Solo**: auth(simulated/PG P07)→home→`Start Solo Practice`→`approachCheckpoint`→`choosePath`→`QuestionModal`→`submitAnswer`→movement/stun→`continueRace`→**results P10**→play again. `npm test`. **build PASS; no browser.** 
2. **P02 prototype**: `P02 2D Prototype`→routes→finish. `PrototypeScene.test`. 
3. **Multiplayer**: `Multiplayer Lobby`→create/join→ready→host start→`MatchState`. `RoomServiceTest`,`MatchServiceTest`,`lobby.test`. **no live 2-browser.** 
4. **Profile/SRS**: profile→XP/leaderboard→review queue→recall. builds. 
5. **AI**: `python -m src.generate`. P09 tests. **LLM not called.** 

## 9. Explicitly NOT RUN / NOT CLAIMED

- No live PostgreSQL + Flyway + app start + logout/login persistence. 
- No live Firebase (**removed**). 
- No Docker. 
- No real 2-8 browser sessions / `@SpringBootTest`+Testcontainers. 
- No browser E2E / visual regression / responsive screenshot. 
- No Phaser canvas pixel verification. 
- No live LLM. 
- `@AuthenticationPrincipal` runtime. 
Known P00/P01 `QuestionModal` `question.correct` not fixed (P04/P06 server validate; not P11 scope). 

## 10. QA verdict

**MVP unit + integration(service) layer green; frontend build green; backend build green.** No fabricated results. Remaining documented knowns (D-004/D-010/D-011 + P00 debt) are not blocking test execution but are security/architecture follow-ups. 

**Stop after QA report + verified fixes.**
