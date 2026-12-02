# LangRush — Progress

## P00 — Repository audit
`docs/project-audit.md`. 

## P01 — Project foundation
Spring Boot + Gradle + PostgreSQL; React/Vite; env; security; health; error; logging; `mvnw`/`gradlew`. 

## Prototype enhancement — Phase A audit
`docs/prototype-enhancement-audit.md`. 

## P01 (3D architecture design)
`docs/3d-game-architecture.md`. Three.js + R3F additive; `GridPosition`; 4-dir; no diagonal; no duplicate state. 

## P02 (3D Grid Map Prototype) — completed
- `game-core/grid.ts`. 
- `renderer3d/Cell3D`, `renderer3d/Grid3D`. 
- `Grid3DScreen`. `screen==='grid3d'`. 
- Three.js + `@react-three/fiber` + `@react-three/drei`. 
- stylized low-poly, soft lighting/shadows, isometric/elevated camera, responsive. 
- configurable rows/cols; cell states; valid + current highlight; `docs/3d-grid-map.md`. 
- **Verified:** `typecheck`/`lint`/`test 50`/`build`. No full question system. 

**Next:** (approval-gated) gameplay integration. 
