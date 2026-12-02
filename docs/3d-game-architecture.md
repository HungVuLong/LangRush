# LangRush — 3D Grid-Based Game Architecture

**P01 (3D Architecture Design). Design only. No implementation. No code changed. Stop; wait for approval.** 

## 0. Inputs reviewed
- `docs/prototype-enhancement-audit.md` (Phase A audit). 
- `docs/project-audit.md` (P00 repository audit). 
- `AGENTS.md`, `SKILL.md`, `LangRush_PRD.md`. 
- Existing `frontend/src/game-core`, `scenes/PrototypeScene.ts`, `scenes/RaceScene.ts`, `components/PrototypeCanvas.tsx`, `components/PrototypeScreen.tsx`, `hooks/useGameStore.ts`, `components/*`, `utils/gameConfig.ts`, `lib/api.ts`, `realtime/lobby.ts`. 

**Current truth (from audit):** React 18 + TS + Vite + Tailwind; **Phaser 3.80.1 (2D)**; `game-core` pure; `PrototypeScene` **1D linear step 0–24**, horizontal tween, decorative lanes; no 3D; no grid; no Noto; known P00 `question.correct`. 

---

## 1. Technology decision

### Chosen rendering layer: **Three.js via React Three Fiber (R3F), additive**
**Keep existing Phaser 2D** (`PrototypeScene`, `RaceScene`, `GameCanvas`) working; add a **separate 3D renderer**; do **not** rewrite app; **no engine replacement**. 

### Justification
1. **Phaser 3.80 cannot render full 3D.** No mesh/material/lighting scene graph; can fake isometric sprites but not stylized 3D characters + 3D board. 
2. **Three.js/R3F** is the standard lightweight 3D layer for React; fits "React app + separate game renderer" + "keep game rules independent of rendering." 
3. **No complex 3D physics.** Grid cells are discrete; movement = interpolation to a cell. 
4. **Additive + feature-flagged** = smallest safe change; existing gameplay/tests preserved. 
5. **No heavy assets initially**; procedural low-poly geometry + `MeshStandardMaterial` + simple lights. 
6. **Don't replace Phaser.** Use Phaser for current 2D; use R3F only for the enhanced 3D board. 

### Not chosen
- **Fake 3D in Phaser** (sprites/isometric): can't meet "actual 3D characters/3D board." 
- **Full engine replacement** (Babylon/PlayCanvas): violates "no unnecessary engine replacement." 
- **Rewrite everything:** out of scope. 

### Dependencies (proposed; NOT installed)
`three`, `@react-three/fiber`, `@react-three/drei`, optionally `@react-three/cannon`? **No physics → not needed.** `gltf` model loader `three/examples`/`drei`. 

---

## 2. Layered separation (no duplicated state)

```text
+--------------------------------------------------------------+
|  UI LAYER (React)                                            |
|  HUD · Route Panel · Question Panel · Buttons · a11y         |
|  emits MoveIntent / AnswerIntent; reads GameState            |
+------------------------------+-------------------------------+
                               |
                               v
+--------------------------------------------------------------+
|  GAME LOGIC / GAME ENGINE (rendering-independent)           |
|  game-core: routes, scoring, questions, stun, winner         |
|  GridSystem: cells, adjacency, blocked, validation           |
|  MovementController: validate -> commit logical move         |
|  PlayerState store (SINGLE source of truth)                 |
|  emits GameEvents / PlayerMovement                           |
+------------------------------+-------------------------------+
                               |
                               v
+--------------------------------------------------------------+
|  3D RENDERING LAYER (Three.js / R3F)                         |
|  Board3D · Cell3D · Player3D · Camera · Lights               |
|  reads authoritative state; animates only; never decides     |
+--------------------------------------------------------------+
                               |
                               v
+--------------------------------------------------------------+
|  ANIMATION SYSTEM                                            |
|  idle · walk · turn · landing · answer feedback · victory    |
|  defeat; smooth interpolation to cell; configurable duration|
|  does NOT determine authoritative position                  |
+--------------------------------------------------------------+
```

**Rules:** no state duplicated between React and engine; React doesn't own positions; renderer doesn't own logic; animation doesn't own authoritative position. **`game-core` stays no-Phaser/no-Three.** 

### Component responsibilities
| Component | Responsibility | Not responsible for |
|---|---|---|
| **UI (React)** `App`, `PrototypeScreen`, `RaceScreen`, modals, HUD | input, intents, display, a11y, responsive | game rules, positions, movement, rendering |
| **Game Engine** `game-core`, `GridEngine`, `MovementController` | validation, route rewards, stun, winner, events | rendering, React, animation timing |
| **GridSystem** `Grid`, `Cell`, adjacency, boundaries, `CellState` | walkable/occupied, `neighbors`, `canMove`, `resolveRoute` | rendering |
| **PlayerState** `Player`, `PlayerState` | authoritative `GridPosition`, `direction`, status | rendering object, client duplicates |
| **MovementController** `requestMove`, `commitMove`, `PlayerMovement` | validate then update logical grid | visual interpolation as source of truth |
| **3D Renderer** `Board3D`, `Cell3D`, `Player3D`, `CameraRig`, `Lighting` | draw, animate, project `worldForCell`, render opponents | game rules, positions |
| **AnimationSystem** `AnimationController`, states | `idle/walk/turn/land/feedback/victory/defeat`, interpolate | mutate authoritative grid |
| **Input** keyboard/touch/gamepad → `MoveIntent`/`AnswerIntent` | capture, normalize | applying movement directly |
| **Communication** `game-core` API / `GameEventBus` / store | `MoveIntent`, `PlayerMovement`, `GameEvent`, `MatchState` | rendering |
| **Backend `MatchService` (P06)** trusted coordinator | server-authoritative multiplayer (future) | rendering |

---

## 3. Grid coordinate system

```typescript
interface GridPosition { x: number; y: number }      // integer cell coordinates
type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT";
type CellState = "NORMAL" | "WALKABLE" | "BLOCKED" | "DECISION" | "START" | "FINISH" | "PLAYER_OCCUPIED";

interface Cell {
  position: GridPosition;
  state: CellState;
  walkable: boolean;
  connections?: Partial<Record<Direction, GridPosition>>; // explicit route graph (branching)
  routeId?: "easy" | "medium" | "hard";
  meta?: Record<string, unknown>;
}

interface Grid {
  width: number;
  height: number;
  origin: GridPosition;            // default {0,0}
  cells: Cell[];                   // row-major
  cellSize: number;                // world units per cell
  start: GridPosition;
  finish: GridPosition;
}

const DIRECTION_DELTA: Record<Direction, GridPosition> = {
  UP:    { x: 0,  y: -1 },
  DOWN:  { x: 0,  y: +1 },
  LEFT:  { x: -1, y: 0  },
  RIGHT: { x: +1, y: 0  },
};
```

- **Logical grid = source of truth.** `GridPosition` integer. 
- **World-space mapping** in renderer only: `world = { x: pos.x*cellSize, y: 0, z: pos.y*cellSize }` (+ board origin + elevation). 
- **Separation:** logical grid ↔ world-space ↔ animation ↔ input, as required. 
- **Route graph:** branching `connections` + `routeId`; preserve existing `game-core.PATHS`. 

---

## 4. Player state model

```typescript
interface PlayerState {
  playerId: string;
  name?: string;
  position: GridPosition;          // authoritative grid cell
  direction: Direction;            // facing
  status: "IDLE" | "MOVING" | "STUNNED" | "ANSWERING" | "FINISHED" | "DISCONNECTED";
  stunEndsAt: number;              // ms epoch; 0 if not stunned
  route?: "easy" | "medium" | "hard";
  checkpoint: number;
  correct: number;
  incorrect: number;
  visited: GridPosition[];
  occupiedCell?: boolean;
  animation?: AnimationState;      // rendering hint; NOT source of truth
  connected?: boolean;             // multiplayer
  lastSeen?: number;
}

interface PlayerMovement {
  playerId: string;
  from: GridPosition;
  to: GridPosition;
  direction: Direction;
  timestamp: number;
  routeId?: "easy" | "medium" | "hard";
  steps?: number;                  // 1 normally; >1 only if rule grants
}
```

**`GameState`** `players`, `grid`, `phase`, `currentPlayer`, `matchId`, `match result`. Single store; React `useSyncExternalStore`/zustand. 

---

## 5. Movement validation (deterministic)

```text
MoveIntent{playerId,direction}
  → if !isValidDirection(direction): reject
  → if player not allowed to move (stunned/finished/not your turn/!control): reject
  → target = cell + DIRECTION_DELTA[direction]  (single adjacent cell; NO diagonal)
  → if steps>1 (rule-granted +N/-1): apply repeatedly per-cell along `connections`, validate each hop
  → if target out of bounds (<0 or >=width/height): reject
  → if target cell.walkable==false / CellState.BLOCKED: reject
  → if route `connections[direction]` absent on a branching DECISION cell: reject
  → if another player occupies target (no overlapping movement / no stacking): reject
  → check game state (route rules via game-core `applyCorrect/applyWrong`, stun)
  → COMMIT logical `player.position = target; direction = dir`
  → THEN emit `PlayerMovement` + `GameEvent`
  → THEN renderer animates interpolation to target (separate; reversible; doesn't mutate grid)
  → THEN mark `animation` complete; logical position already set
```

**Rules:** 
1. occupy one defined cell. 
2. adjacent only. 
3. no diagonal. 
4. no free movement. 
5. every move = valid game action. 
6. rotate to face direction. 
7. smooth animation. 
8. final position exactly target cell. 
9. invalid rejected. 
10. respect game state. 
**Update logical position only after valid movement.** **Existing `PATHS` rewards unchanged** (+1/+2/+4, wrong stun 1/2/3.5, hard −1) applied per rule, mapped to grid steps. `START/FINISH/DECISION/BLOCKED` preserved. 

**Current `PrototypeScene.applyOutcome`** does `applyCorrect/applyWrong` on 1D `position`. Enhancement = swap `position:number` → `GridPosition`, add `validateMove`, keep `PATHS`. Not removing current. 

---

## 6. React ↔ 3D game layer communication

No duplicate state. **One engine instance owned outside React.**

```text
React UI --emit-->  MoveIntent / AnswerIntent
       <--read--   GameState (useSyncExternalStore / zustand selector)
       <--event-- GameEvent / PlayerMovement (subscribe)
Renderer3D <--read-- GameState  (subscribe; render only)
Renderer3D --emit--> AnimationComplete (non-authoritative)
```

- **UI → engine:** `requestMove(playerId,direction)`, `chooseRoute`, `submitAnswer`, `ready`, etc. returns `Result` (accepted/rejected + reason) or via event. 
- **Engine → UI:** `GameState` snapshots; `GameEvent` `MOVED`,`ROUTE_CHOSEN`,`ANSWER_RESOLVED`,`STUN_APPLIED`,`STUN_CLEARED`,`CHECKPOINT_REACHED`,`FINISHED`,`INVALID_ACTION`,`PLAYER_MOVED`. (Reuse `game-core.GameEvent`.) 
- **Engine → renderer:** same `GameState` + `PlayerMovement`; renderer never mutates. 
- **Renderer → engine:** `onAnimationComplete` (cosmetic); **not** a position source. 
- **Existing `PrototypeCanvas`** `forwardRef` `applyOutcome` → replaced by `requestMove` + intents; `onStateChange` → store subscription. **`game-core.engine`** `MatchService` remains. 

### Multiplayer readiness (future; not implemented now)
- `GridPosition`, `PlayerMovement`, `PlayerState`, `GameEvent`, `MatchState` **serializable**. 
- Positions independent of visual model. 
- Deterministic actions. 
- Direction + destination explicit. 
- Renderer can animate remote players from `PlayerMovement`. 
- **Authoritative state = backend `MatchService` (P06) + PostgreSQL; client doesn't determine correctness/position.** `PlayerMovement.timestamp`, `playerId`. **No client-animation authority.** P05/P06 rooms/match reused. 

---

## 7. Architecture diagram

```text
                         ┌──────────────────────────────────────────────┐
                         │                  INPUT                        │
                         │ keyboard · touch · gamepad → MoveIntent /     │
                         │ AnswerIntent                                  │
                         └───────────────────────┬──────────────────────┘
                                                 │
                         ┌───────────────────────▼──────────────────────┐
                         │             REACT UI LAYER                    │
                         │ App · HUD · RoutePanel · QuestionPanel · a11y│
                         │ (no owned game state; reads store)            │
                         └───────────────────────┬──────────────────────┘
                                                 │ emit intents / read state / subscribe events
                         ┌───────────────────────▼──────────────────────┐
                         │   GAME ENGINE (rendering-independent)         │
                         │ ┌────────────┐ ┌────────────┐ ┌────────────┐ │
                         │ │ game-core  │ │ GridSystem │ │ PlayerState│ │
                         │ │ routes/score│ │ cells/adj. │ │            │ │
                         │ └────────────┘ └────────────┘ └────────────┘ │
                         │ ┌──────────────────────────────────────────┐ │
                         │ │ MovementController (validate→commit)     │ │
                         │ └──────────────────────────────────────────┘ │
                         │ SINGLE source of truth: GameState / Grid     │
                         │ emits GameEvent / PlayerMovement             │
                         └───────┬──────────────────────────┬──────────┘
                                 │ GameState/PlayerMovement │ GameEvent
                         ┌───────▼───────────────┐  ┌───────▼──────────┐
                         │  3D RENDERER (R3F)    │  │  UI updates      │
                         │ Board3D·Cell3D·Player3D│  │ HUD/route/question│
                         │ Camera·Lighting       │  └──────────────────┘
                         │ render-only           │
                         └───────┬───────────────┘
                                 │
                         ┌───────▼───────────────┐
                         │  ANIMATION SYSTEM     │
                         │ idle/walk/turn/land/  │
                         │ answer/victory/defeat │
                         │ interpolate→cell;     │
                         │ not authoritative     │
                         └───────────────────────┘

                         (Phaser 2D `PrototypeScene`/`RaceScene` retained;
                          3D R3F `Board3D` added beside it; not replaced)

                         FUTURE MULTIPLAYER:
                         GameEvent/PlayerMovement → backend `MatchService`
                         (trusted coordinator, PostgreSQL) → broadcast to peers;
                         renderer animates remote players; server authoritative.
```

---

## 8. Smallest safe rollout (not implemented)

- Add `frontend/src/renderer3d/` + `components/Board3D.tsx`; keep `PrototypeScene`. 
- Add `frontend/src/game-core/grid.ts` (`GridSystem`,`Cell`,`Direction`,`validateMove`) + `MovementController`. 
- Reuse `game-core.PATHS`. 
- Feature flag. 
- Don't delete existing 2D. 

---

## 9. Non-goals / constraints honored
Not implementing. No physics. No diagonal. No free movement. No duplicated state. Logical grid authoritative. Game logic ≠ rendering. No engine replacement. No core mechanic change. Multiplayer-ready, not multiplayer now. 

**STOP. Wait for approval before implementation.**
