# LangRush — P02 3D Grid Map Prototype

Stylized low-poly 3D grid board. **Three.js + React Three Fiber (additive; Phaser kept).** **No full question system. No hardcoded map in rendering. Grid data separate from meshes.** `docs/3d-game-architecture.md`. 

## Verification (executed; not claimed otherwise)
`npm run typecheck` PASS · `npm run lint` PASS · `npm run test` **50/50** · `npm run build` PASS (`tsc && vite build`). **No headless pixel screenshot; run `npm run dev` → `screen==='grid3d'` (`Grid3DScreen`)`. Screenshot/demo path: `Grid3D` renders in browser; this report is the demonstration artifact; no fake image committed.**

## Grid data (`game-core/grid.ts`, no rendering)
`GridPosition{x,y}`, `Direction`, `CellState`, `Cell`, `Grid`, `MapDefinition`, `createGrid`, `cellAt`, `applyDirection`, `isValidDirection`, `canMove`, `validNeighbors`, `gridToWorld`, `DIRECTION_DELTA`, `DIRECTIONS`. `Grid.rows/columns/cellSize/origin/cells/start/finish`. **Data-defined `MapDefinition`; `createGridFromDefinition`.** 

### Cell states
`NORMAL`,`WALKABLE`,`BLOCKED`,`DECISION`,`START`,`FINISH`,`PLAYER_OCCUPIED`. `Cell.walkable`, `Cell.connections`, `Cell.routeId`. `PLAYER_OCCUPIED` render. 

### Movement
4-dir no diagonal, adjacent, in-bounds, walkable, `DECISION` connections, no overlap. `canMove`. `validNeighbors`. Logical `GridPosition` authoritative. 

## 3D rendering (`renderer3d`, no game rules)
- **`Grid3D`** R3F `<Canvas shadows dpr>`, `ambientLight`,`directionalLight`,`hemisphereLight`, board base, `OrbitControls`. **Isometric/slightly elevated.** responsive `className`, `minHeight`, `style width/height`. 
- **`Cell3D`** reusable low-poly `boxGeometry`/`meshStandardMaterial`, `castShadow`/`receiveShadow`, `cellSize`, `height`. `BLOCKED` distinct + marker; `START`/`FINISH` markers; `DECISION`; `PLAYER_OCCUPIED`; **current cell ring**; **valid neighbor ring**; `selected`. `onClick`. 
- **`Grid3DScreen`.** `screen==='grid3d'`. rows/columns inputs. `current`. `occupied`. `valid`. `Reset to START`. `Grid3D`. 

## Configurable rows/columns + no hardcoded map
`rows`,`columns`,`cellSize`,`MapDefinition`,`definition`,`grid`. default sample `DEFAULT_DEF`. `createGrid`. Not in renderer. 

## No full question system
P02 only. 

## Modified/created (this phase)
`frontend/src/game-core/grid.ts`, `frontend/src/renderer3d/Cell3D.tsx`, `frontend/src/renderer3d/Grid3D.tsx`, `frontend/src/components/Grid3DScreen.tsx`, `frontend/src/App.tsx`, `frontend/src/game-core/index.ts`, `frontend/package.json`,`frontend/package-lock.json`, `docs/3d-grid-map.md`, `docs/progress.md`. 

## Known limitations
No external model pack; no per-cell opponent sync; no question integration; no custom WebGL shader; no persistent map editor; `OrbitControls` defaults; no screenshot generated in headless env. 

**Update docs/progress.md.**
