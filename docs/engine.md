# LangRush — P03 Core Game Engine

Clean, **deterministic, testable, Phaser-free** game-logic layer in `frontend/src/game-core`. **No React. No Phaser. No DOM. No browser.** Pure functions. 

## File
`frontend/src/game-core/engine.ts`, exported via `frontend/src/game-core/index.ts`. TypeScript. 

## Core components
- **`GameState`** — `matchId`, `phase`, `players`, `currentPlayerId`, `currentRoute`, `currentQuestion`, `nodes`, `routes`, `totalCheckpoints`, `maxSteps`, `now`, `result`. 
- **`PlayerState`** — `id`, `name?`, `position`, `checkpoint`, `status` (`active|stunned|finished`), `stunEndsAt`, `correct`, `incorrect`, `answeredCorrect`, `missed`, `vocabSeen`, `lastRouteId`. 
- **`Route`** (alias `PathConfig`) + `RouteId`. Data-driven. `DEFAULT_ROUTES` from `game-core.PATHS`. **`routesFrom(...)`, `setRoutes` via `createInitialState({routes})`, `getRoute`.** 
- **`MapNode`** — `id`, `kind` (`start|checkpoint|finish`), `position`, `checkpoint?`. `createMapNodes`. 
- **`Question`** (reused `game-core.Question`) — `id`,`vocab`,`prompt`,`options[4]`,`correct`,`image?`,`tier`. 
- **`AnswerResult`** — `questionId`,`routeId`,`selectedIndex`,`correctIndex`,`correct`,`stepsGained`,`movedBack`,`stunMs`,`fromPosition`,`toPosition`. 
- **`GameEvent`** — `GAME_STARTED`,`ROUTE_CHOSEN`,`QUESTION_PRESENTED`,`ANSWER_SUBMITTED`,`ANSWER_RESOLVED`,`MOVED`,`STUN_APPLIED`,`STUN_CLEARED`,`CHECKPOINT_REACHED`,`FINISHED`,`INVALID_ACTION`. 
- **`MatchResult`** — `matchId`,`finished`,`winnerId`,`participants[]`,`totalCorrect`,`totalIncorrect`. `ParticipantResult`. `computeMatchResult`. 

## Game states (`GamePhase`)
`WAITING → STARTING → CHOOSING_ROUTE → ANSWERING → RESOLVING → MOVING → CHOOSING_ROUTE → … → FINISHED`. 

`startGame` (WAITING→STARTING→CHOOSING_ROUTE), `chooseRoute` (→ANSWERING), `presentQuestion`, `submitAnswer` (→RESOLVING→MOVING→CHOOSING_ROUTE|FINISHED), `clearStun`, `advance`, `applyGameEvent`, `resetGame`, `applyGameEvent`, `computeMatchResult`. 

## Route resolution + rewards + penalties + stun + backward
`resolveRoute(player, route, isCorrect, maxSteps)`. Reuses `game-core.applyCorrect`/`applyWrong`/`checkpointFromPosition`. 

| Path | Correct | Wrong |
|---|---|---|
| Easy | +1 | stun 1.0s |
| Medium | +2 | stun 2.0s |
| Hard | +4 | back 1 + stun 3.5s |

Correct caps `maxSteps`; wrong `applyWrong` floored `0`; wrong no `+step`; stun `stunEndsAt=now+stun`. `PATHS`. `TOTAL_CHECKPOINTS=6`, `MAX_STEPS=24`. **`Route` values configurable; `maxSteps`/`totalCheckpoints`.** 

## Finish detection
`position>=maxSteps` → `status='finished'`, `phase=FINISHED`, `FINISHED` event, `result`. 

## Invalid-action protection
`INVALID_ACTION` (no throw) for: action in wrong `phase`; `chooseRoute` when not `CHOOSING_ROUTE`/unknown route/`finished`/`stunned`; `submitAnswer` when not `ANSWERING`/no question/no route/`selectedIndex` not integer in `[0,options.length)`/`finished`/`stunned`; `clearStun` when not stunned / not yet elapsed (no-op); `advance` when not `MOVING`; `startGame` when not `WAITING`/`FINISHED`; unknown player; no current player. 

## Determinism
Pure; **`now` injected**; no `Math.random`, no `Date.now`, no mutation of input. Identical inputs ⇒ identical `{state,events}`. `applyGameEvent` pure. 

## Separation from Phaser
`game-core` no Phaser imports; testable in `node` (Vitest) **without Phaser** (P02 `PrototypeScene` test mocks Phaser; P03 `engine.test` doesn't import Phaser at all). UI must not embed rules; call engine. 

## Verification (executed)
`npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`. **P03 `engine.test.ts`: 24 tests.** Total **43**. 

**Stop after completing + verifying the engine.**
