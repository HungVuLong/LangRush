# LangRush — P02 2D Prototype

Standalone **single-player 2D prototype** (Phaser.js 3.80.1 + React). **No multiplayer, no auth, no SRS, no AI.** No 3D / no vehicle simulation. Reuses `frontend/src/game-core` (`PATHS`, `MAX_STEPS`, `TOTAL_CHECKPOINTS`, `applyCorrect`, `applyWrong`, `checkpointFromPosition`, `createRaceState`, types). 

## Run
```bash
cd frontend
npm run dev      # http://localhost:3000
```
App → **P02 2D Prototype** (after the existing prototype auth screen; prototype itself has no auth). Or `PrototypeScreen` rendered at `screen==='prototype'`. 

**Verification (executed):** `npm run typecheck`, `npm run lint`, `npm run test` (**19**; 9 game-core + **10 `PrototypeScene`**), `npm run build`, `npm run dev` + serves `index.html` + `/src/main.tsx`. **Phaser canvas visual not pixel-verified in headless env.** 

## Core mechanic — Branching Path Selection
At each **decision point** (`TOTAL_CHECKPOINTS=6`), choose **Easy / Medium / Hard**:

| Path | Correct | Wrong |
|---|---|---|
| Easy | +1 step | stun 1.0s |
| Medium | +2 steps | stun 2.0s |
| Hard | +4 steps | **back 1 step** + stun 3.5s |

**Configurable.** `game-core.PATHS` + `PrototypeScene.paths` + `setPaths(Partial<Record<PathId,PathConfig>>)`. `PATHS` `step/stun/back/label/color/icon`. **`MAX_STEPS=24`.** Finish at `position>=MAX_STEPS`. Position floored `0`, capped `MAX_STEPS`. 

## What was built (tasks 1–11)
1. **Phaser↔React**: `PrototypeCanvas` (`forwardRef`, `useImperativeHandle`, `Phaser.Game`, `game.destroy`, callbacks, `pixelArt`), no logic in React. 
2. **2D scene**: `PrototypeScene extends Phaser.Scene`, generated assets (no external art), `pixelArt`. 
3. **START/FINISH nodes** + finish line. 
4. **Branching paths**: 3 lanes per decision point. 
5. **Player character**: stylized block token (`Phaser.GameObjects.Container`). 
6. **Decision points**: markers `CP`. 
7. **Route choices**: React `PrototypeScreen` buttons + in-canvas labels + `aria-label`. 
8. **Route selection**: `applyOutcome` / `chooseRoute` / `applyOutcome(...,isCorrect)`. 
9. **Animate movement**: `tweens.add` (Cubic.easeOut; backwards on hard-wrong). 
10. **Finish detection**: `status==='finished'`, `onFinish` once. 
11. **HUD**: `PrototypeScreen` + in-canvas text (step, checkpoint, status, stunned, last route, finished). 

## Architecture
`components/PrototypeScreen` → `PrototypeCanvas` → `scenes/PrototypeScene`. **No React in scene.** Rules `applyCorrect`/`applyWrong`/`checkpointFromPosition`/`createRaceState` from `game-core`. **Stunned** blocks input + clears after `stunEndsAt` (`update`) + `time.delayedCall`. 

## Wrong-answer support
`applyOutcome(pathId, isCorrect)`. `isCorrect=false` applies penalty. **Prototype route buttons currently call `isCorrect=true`** (no question/AI/SRS in P02); wrong-answer logic is implemented + tested. 

## Not in P02
Multiplayer, auth, **SRS**, AI. (Existing app still has P00/P01 `AuthScreen` + `RaceScene` SRS; prototype itself doesn't use them.) 

**Stop after completing + testing the prototype.**
