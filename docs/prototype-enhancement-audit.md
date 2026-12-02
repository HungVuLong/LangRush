# LangRush — Prototype Enhancement Audit (Phase A)

**Scope:** Phase A only — inspect existing prototype, run it, report findings. **No code rewritten, no engine replaced, no features added.** Wait for approval before major architectural changes. 

## Verification performed (actual)

| Check | Command | Result |
|---|---|---|
| Dev server | `cd frontend && npm run dev` + `GET http://localhost:3000` | **served** `index.html`, `/src/main.tsx` |
| Typecheck | `npm run typecheck` | **PASS** |
| Tests | `npm run test` | **PASS 50/50** (4 files) |
| Upstream state | `git status` | many untracked files; no changes made in this phase except this report |

**Not claimed:** visual pixel verification of the Phaser canvas in a browser; real 3D rendering (none exists); live backend. 

---

## 1. Existing implementation overview

### Repository / app structure
```
frontend/src/
├── App.tsx                     screen router: auth | home | race | results | prototype | lobby | profile | review
├── main.tsx                    React root (real entry)
├── components/
│   ├── AuthScreen, HomeScreen, RaceScreen, ResultsScreen
│   ├── CheckpointModal, QuestionModal
│   ├── GameCanvas + RaceScene wrapper (Solo)
│   ├── PrototypeCanvas + PrototypeScreen (P02 standalone prototype)
│   ├── LobbyScreen, ProfileScreen, ReviewScreen
├── scenes/
│   ├── PrototypeScene.ts       single-player 2D branching prototype
│   ├── RaceScene.ts            Solo 2D track/renderer
│   └── index.ts
├── game-core/                  pure rules engine (PATHS, scoring, raceState, engine, srs, questionPicker, types)
├── hooks/useGameStore.ts       zustand Solo state
├── hooks/useLobby.ts           PostgreSQL lobby state
├── lib/api.ts                  fetch client
├── realtime/lobby.ts           PostgreSQL rooms API client (no Firebase)
├── data/questions.ts           hardcoded questions (20)
├── utils/gameConfig.ts         LR legacy config + hardcoded questions (11)
└── index.css                   Tailwind + system font stack
```
**Backend** Spring Boot 3.2.5 + Gradle, Java 17, PostgreSQL, Flyway V1–V7, Spring Security; lobby, match (P06), questions (P04), SRS (P08), progression (P07). 
**Root `prototype/`** original vanilla JS reference (`app.js`,`dataset.js`,`game.js`,`logic.js`,`index.html`,`styles.css`) — not used by the React app. 
**`ai-pipeline/`** Python content generation with human review. 

### Two playable surfaces
1. **Solo Practice** (`RaceScreen`) — `useGameStore` + `CheckpointModal` + `QuestionModal` + `GameCanvas`/`RaceScene`. 6 checkpoints, 24 steps, +1/+2/+4, stun 1/2/3.5s, hard −1. Routes: **buttons**. Client-side answer check (known P00); results reachable after P10. 
2. **P02 Prototype** (`PrototypeScreen`) — `PrototypeCanvas` + `PrototypeScene`. Standalone single-player, no question UI (route choice == correct), no SRS, no auth. Routes: **three buttons** feeding `applyOutcome`. 

---

## 2. Current gameplay flow

```text
App (auth screen, simulated/PG auth)
  -> Home
     -> Solo Practice
        RaceScreen -> "Approach checkpoint"
          -> CheckpointModal (Easy/Medium/Hard)
             -> QuestionModal (question + 4 options)
                -> submitAnswer -> move + stun/feedback
                   -> continueRace -> checkpoint++
                      -> results when 6 checkpoints done
     -> P02 2D Prototype
        PrototypeScreen -> route buttons (Easy/Medium/Hard)
          -> PrototypeCanvas.applyOutcome(pathId)
             -> PrototypeScene.applyOutcome
                -> game-core applyCorrect/applyWrong
                -> tween token horizontally
                -> emit state -> HUD update -> finish banner
     -> Multiplayer Lobby (PostgreSQL rooms)
     -> Profile & Progression
     -> Spaced Repetition Review
```

Core mechanic preserved: **learn → decide → choose direction → move → compete**. `PATHS` from `game-core` is the single config source for +1/+2/+4 and wrong penalties. 

---

## 3. Current rendering technology

- **Phaser.js 3.80.1** (`phaser` in `package.json`), WEBGL/Canvas via `Phaser.AUTO`. **2D only.** No true 3D models, no camera depth projection, no mesh/material/lighting system. 
- `PrototypeScene`: 800×480, background `#0f1419`, `pixelArt: true`, generated `Graphics` shapes; token is a `Container` of rectangles + `Graphics`. 
- `RaceScene`: 640×300, generated `'token'`/`'flag'` textures via `Graphics.generateTexture`, line track, circles, text labels. 
- React owns all UI; Phaser scenes own canvas only. `PrototypeCanvas` uses `forwardRef` + `useImperativeHandle` to expose `applyOutcome`/`chooseRoute`/`resetRace`. 
- **No Three.js / R3F / model files / textures / animation rig.** No WebGL 3D evaluation done yet. 
- **Phaser 3 cannot directly render full 3D models.** It can fake depth with sprites/graphics but has no scene graph for meshes, skeletal animation, or lighting. 

---

## 4. Existing movement system

**`PrototypeScene`** (`xForStep`, `applyOutcome`):
- Logical value is a **linear step** `0..MAX_STEPS(24)` (`RaceState.position`). 
- X = `trackLeft + (trackRight-trackLeft) * (step/24)` (70 → 730). Y fixed at `trackY=240`. 
- `applyCorrect` → `position += step` (capped 24); `applyWrong` → `position -= back` (floor 0), stun. 
- Tween `x/y` to target over **380 ms** (`Cubic.easeOut`); no rotation, no direction, no walking/idle animation. 
- Branch lanes are **decorative** — drawn as three arcs (`yLane(-34/0/+34)`) from each decision point; the token always lands on the **same straight track Y**, so selected route does not control the visual path. 
- No grid cells, no adjacency, no blocked cells, no 4-direction validation, no diagonal restriction (movement is 1D). 
- `currentCheckpoint` derived as `floor(position/4)` clamped to 5. 
- Stun timer via `time.delayedCall`; finish when `position>=24`. 

**`useGameStore` / `RaceScene`** similarly use numeric `position` + checkpoint counter; no grid. 

---

## 5. Current UI/UX assessment

**Strengths:** consistent Tailwind styling, dark mode, rounded surfaces, keyboard shortcuts (`E/M/H`, `A/B/C/D`, Enter, Escape), `role=dialog`/`aria-modal`, `aria-label`, a11y on modals, progress bar in `RaceScreen`, clear rewards/penalties in `CheckpointModal`, loading/error in lobby/profile/review, results reachable. 

**Gaps:** 
- No true 3D board or character; game board is a thin horizontal line with decorative branch arcs. 
- Route choice is communicated via **buttons**, not spatial movement; direction is decorative. 
- No visible opponent tokens on the prototype board. 
- Player status limited to stun tint/alpha; no idle/walk/victory/defeat animation. 
- Question panel has no loading state or timer; correctness shown via color + ✓/✗ (also `aria-live`, good). 
- Fixed-size Phaser canvas (`800×480`, `640×300`) — not viewport-adaptive; mobile usability limited. 
- Font stack is `system-ui` + `'Noto Sans JP'` as a *fallback name only*; no bundled Noto fonts, no multilingual tokens, no script-specific subsets. 
- Some legacy scaffolding remains (`main.ts`,`counter.ts`,`style.css`, Vite assets) — does not affect runtime but adds noise. 

---

## 6. Existing assets

| Asset | Type | Use | Notes |
|---|---|---|---|
| `frontend/src/assets/hero.png` | image | unused scaffold | Vite template leftover |
| `frontend/src/assets/typescript.svg`,`vite.svg` | SVG | unused scaffold | leftover |
| `frontend/public/favicon.svg`,`icons.svg` | SVG | favicon / demo icons | small |
| Phaser generated `'token'`,`'flag'` | runtime `Graphics` | Solo token/finish | procedural, no files |
| `prototype/` vanilla JS | reference | original prototype | not used |
| **No 3D models / textures / rigs / Noto WOFF2** | — | — | must be created/added deliberately |

---

## 7. Problems and limitations

1. **No true 3D.** Phaser 3.80 is 2D; no mesh/material/lighting/3D camera. 
2. **Movement is 1D, not grid-based.** No `GridPosition {x,y}`, no UP/DOWN/LEFT/RIGHT, no adjacency/blocked cells, no rotation. 
3. **Route choice is decorative spatially.** Lanes don't determine destination; only step delta changes. 
4. **Authoritative visual mismatch risk.** `applyOutcome` updates logical `position` and tween target together; no explicit validation pipeline (`validate direction → adjacent cell → rules → animate → update logical`). 
5. **No animation states** (idle/walk/turn/answer-feedback/victory/defeat). 
6. **No serializable movement event** for multiplayer (`PlayerMovement`). 
7. **Fixed canvas size**; responsive only at layout level. 
8. **Typography**: no Noto assets, no per-script coverage verification, no tokens. 
9. **Known P00/P01 debt:** `question.correct` shipped to client / `useGameStore.submitAnswer` client check (backend P04/P06 authoritative); `RaceScene` duplicate state; `game-core` SRS vs others. 
10. **Prototype no questions** (route button == correct), so "learn → decide" partially simulated. 
11. **Two engines** (`useGameStore` + `PrototypeScene`) duplicate mechanics; any grid enhancement must target both or choose one progressively. 

---

## 8. Proposed enhancement plan (Phase B+; requires approval)

### Rendering approach — recommendation
**Keep Phaser 3 for existing 2D gameplay; add a separate, isolated 3D renderer for the enhanced board.** Do **not** try to make Phaser render full 3D. 
- Preferred: **Three.js via React Three Fiber** or plain Three.js in a dedicated `Board3D` component, mounted where `PrototypeCanvas` currently sits, behind a feature flag/progressive route. 
- Keep React for HUD/question/route/profile UI (existing `App`/components). 
- Keep `game-core` as the **only** source of game rules; renderer reads state and emits *intent*, never decides correctness/position. 
- No complex physics; orthographic/isometric camera; low-poly stylized procedural geometry (no heavy models initially). 
- **Smallest safe change:** new `frontend/src/renderer3d/` + `components/Board3D.tsx`, **do not delete** `PrototypeScene`/`RaceScene`; add a new "3D Prototype" entry. 

### Grid coordinate system
```ts
interface GridPosition { x: number; y: number }
type Direction = 'UP'|'DOWN'|'LEFT'|'RIGHT';
type CellState = 'NORMAL'|'WALKABLE'|'BLOCKED'|'DECISION'|'START'|'FINISH'|'PLAYER_OCCUPIED';
interface PlayerMovement { playerId:string; from:GridPosition; to:GridPosition; direction:Direction; timestamp:number }
```
Mapping: `step 0..24` → one of a connected grid path; Easy +1 = 1 cell forward, Medium +2 = 2 cells, Hard +4 = 4 cells along hard branch; wrong hard = 1 cell back. Adjacency validated using `DIRECTIONS`. Logical grid position authoritative; visual model only interpolates. 

### Movement pipeline (deterministic)
`intent → validate direction → check adjacent cell → validate game rules (PATHS/state) → animate → update logical position → emit PlayerMovement`. Reject diagonal/blocked/invalid. Configurable duration. Character rotates to face direction; idle/walk/landing/answer/victory/defeat states driven by emitted events. 

### Board
Isometric/top-down stylized floating board; cells with distinct color/icon states; START/FINISH/decision/visited/opponent indicators; route direction shown spatially. 

### UI/UX
Reuse `PrototypeScreen`/`RaceScreen` layout, add spatial route panel (name, difficulty, reward, penalty, category, direction), question panel states (loading/default/selected/correct/incorrect/disabled), non-color-only feedback (icons + text + animation), HUD step/progress/status/opponents, responsive `sm:` layouts, touch-friendly buttons. 

### Typography
Bundle **Noto Sans / Noto Sans JP / SC / TC / KR** WOFF2 subsets; `@font-face` with `font-display: swap`; CSS variables + tokens (Display/H1/H2/H3/Body/BodySmall/Caption/Button/Label); `font-synthesis: none`; test the six provided sample strings for missing glyphs, clipping, wrapping; visually verify actual coverage (not assume one font covers all scripts). 

### Multiplayer-ready
Serialize `GridPosition`/`PlayerMovement`; positions independent of visuals; remote players animated from authoritative events; no client-authoritative position. 

### Phases
B design → C 3D grid prototype → D gameplay integration → E UI → F typography → G QA. **Do not skip.** 

---

## 9. Decision points needing approval
1. Introduce **Three.js/R3F** as an additive renderer (recommended) vs Phaser fake-3D sprites (lower fidelity). 
2. Build new grid board beside existing linear board vs replace `PrototypeScene` (recommend **beside**, feature-flagged). 
3. Bundle Noto WOFF2 subsets locally vs CDN (recommend **local subsets**; verify coverage). 
4. Add lightweight procedural 3D characters vs external models (recommend **procedural low-poly** first). 

**Stop after Phase A report. Wait for approval before Phase B+ major changes.**
