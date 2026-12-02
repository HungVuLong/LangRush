# LangRush — Architecture (P01)

Status: **foundation**. This document reflects what is implemented after P01, not the aspirational end-state in `SKILL.md`. The P00 findings remain in `docs/project-audit.md`. No feature work was added in P01; a previously **non-compiling** skeleton was made to compile and given a minimal, layered foundation.

## 1. Architectural principles (enforced)

- **Separate presentation, domain, infrastructure.** See `frontend` layout + Spring `controller / service / repository / domain / config / security`.
- **Keep Phaser game logic independent from React UI.** `RaceScene` lives in `frontend/src/scenes/RaceScene.ts`, imports no React; `GameCanvas.tsx` is a thin React wrapper. Rules live in `frontend/src/game-core/`.
- **Keep backend business logic independent from controllers.** `Controller → Service → Repository`. No repository calls from controllers in new code; **existing controllers that reach repositories are noted as known debt (P00) and are not expanded in P01.** No business logic in controllers.
- **Avoid unnecessary abstractions.** No new frameworks; minimal additions only.
- **Do not duplicate sources of truth.** Canonical shared game logic = `frontend/src/game-core`. Canonical API base = `VITE_API_URL`. Canonical paths/mechanics = `game-core` `PATHS`/`TOTAL_CHECKPOINTS`/`MAX_STEPS`. **Known duplication remains from P00** (e.g. `utils/gameConfig.LR`, `prototype`, the still-present second `RaceScene` engine, 4× SRS) and is **not** claimed as resolved in P01; see §6.

## 2. Technology stack (unchanged; no new deps added)

| Layer | Choice |
|---|---|
| Frontend | React 18 + TypeScript 5.2 + Vite 5 + Tailwind 3.4 |
| Game engine | Phaser.js 3.80.1 (HTML5 Canvas), embedded in React |
| Shared game logic | `frontend/src/game-core` (pure, framework-free, tested) |
| Client state | zustand 4.5 |
| API client | `frontend/src/lib/api.ts` (`fetch`, `VITE_API_URL`, `ApiError`, `setAuthTokenProvider`) |
| Backend | Spring Boot 3.2.5 (Java 17), Spring Security, Spring Data JPA |
| Realtime/Auth (target) | Firebase Realtime Database + Firebase Auth; `firebase-admin` verifies token (Spring). **Party/realtime not implemented in P01.** |
| Persistence | PostgreSQL 16; Flyway; `V1__initial_schema.sql` + `V2__foundation_constraints.sql`; `ddl-auto=validate` |
| Build | Vite + `tsc`; Maven **`./mvnw`** (wrapper added); `mvn test` / `mvn package` |
| AI content | Python offline `ai-pipeline` (not called at runtime; **not re-verified in P01; known P00 bug `q.metadata`**) |

**Frontend dependencies were NOT modified.** `.eslintrc.cjs`, `vite-env.d.ts`, `.dockerignore`, `.gitignore`, `scenes/`, `lib/api.ts`, `mvnw*`, `.mvn/wrapper`, Flyway `V2`, `GlobalExceptionHandler`, `.env.example`, docs are **additions**, not new package dependencies.

## 3. Frontend architecture

```
frontend/src/
├── main.tsx                 # React 18 root (only entry; orphan Vite `main.ts`/`counter.ts`/`style.css` remain, unused, excluded from lint; typechecked)
├── App.tsx                  # screen router + dual modals; raceState = store
├── vite-env.d.ts            # vite/client types
├── components/              # presentation only
│   ├── AuthScreen.tsx       # SIMULATED auth (P00); not Firebase-wired in P01
│   ├── HomeScreen.tsx
│   ├── RaceScreen.tsx
│   ├── GameCanvas.tsx       # thin Phaser React wrapper
│   ├── CheckpointModal.tsx
│   ├── QuestionModal.tsx
│   └── ResultsScreen.tsx    # known P00: currently unreachable (no setScreen('results'))
├── scenes/
│   ├── RaceScene.ts         # Phaser scene; NO React import; rendering + callbacks
│   └── index.ts
├── game-core/               # CANONICAL shared, pure, no DOM/React/Phaser
│   ├── types.ts paths.ts scoring.ts raceState.ts srs.ts questionPicker.ts index.ts
│   └── __tests__/raceState.test.ts   # Vitest
├── hooks/useGameStore.ts    # zustand; UI + currently client-local race state (P00 dup; P01 typecheck fix only)
├── lib/firebase.ts          # Firebase init (UNUSED in P01; Party/auth not wired)
├── lib/api.ts               # API communication layer
├── data/questions.ts        # ALL_QUESTIONS (currently unused; P00)
├── utils/gameConfig.ts      # LR + duplicate config (P00; not removed in P01)
└── assets/ ...
```

**Layering:** `components`/`screens` → `hooks` → `game-core`; `scenes` consume `game-core` + `LR`, emit callbacks; `lib` infrastructure. **Known P00 violations not fully resolved in P01:** second engine in `RaceScene`, `RaceScene` own `updateSRS`, `useGameStore` client-side correctness check, hardcoded questions, `LR`. P01 guarantees **build + type safety + Phaser/React file separation**, not full dedup.

## 4. Backend architecture

```
backend/src/main/java/com/langrush/
├── LangRushBackendApplication.java
├── controller/      # REST @RestController; @Valid; maps to service; no entity returns for new code; GlobalExceptionHandler
│   ├── HealthController            GET /api/health  (permitAll)
│   ├── VocabularyController        /api/vocabulary   [P00: returns full entity; known answer-exposure; not fixed in P01]
│   ├── SRSController               /api/srs          [P00: client `correct`; known; not fixed in P01]
│   ├── MatchController             /api/matches
│   └── GlobalExceptionHandler      RFC 7807 ProblemDetail
├── service/         # @Service @Transactional business logic; MatchService, SRSService
├── repository/      # Spring Data JPA; MatchRepository fixed; no QuestionOptionRepository
├── domain/          # JPA @Entity; Match.participants added
├── config/          # SecurityConfig, FirebaseConfig (FirebaseApp + FirebaseAuth beans; package fixed)
└── security/        # FirebaseTokenFilter, FirebaseUserDetailsService
backend/src/main/resources/
├── application.yml  # no context-path; env-driven; flyway; cors; logging
└── db/migration/V1__initial_schema.sql + V2__foundation_constraints.sql
```

**Target layering `Controller → Service → Repository`.** P01 fixes compilation + JPA + `@Valid` + `@ControllerAdvice` + CORS/env. **P00 anti-cheat / authorization violations are documented and NOT fixed in P01** (no server answer validation, `winner=caller`, no `@PreAuthorize`, no answer sanitization, no user provisioning, no Firebase match-end sync, no `spring-boot-starter-oauth2-resource-server`, `FirebaseAuth` bean added but requires real Firebase `FIREBASE_PROJECT_ID` + service account).

## 5. Realtime & data boundaries (target vs. current)

- **Target (SKILL/PRD, not built in P01):** Firebase **RTDB** high-frequency; Firestore low-frequency rooms; Firebase Auth; match-end → PostgreSQL via Spring; first-write-wins. 
- **Current P01:** **No realtime.** `lib/firebase.ts` initializes Firebase but is unused; no Party; `MatchController` exists but requires auth + DB + Firebase. 
- **PostgreSQL is the single source of truth** for persistent data. Flyway `V1`+`V2`. `ddl-auto=validate`. `V2` adds `question_options.created_at`, `uq_vocabulary_japanese_category_type`, `uq_match_participants_match_user` (non-destructive; `DO $$`; `IF NOT EXISTS`). 

## 6. Known duplication / drift (from P00; not removed in P01)

`PATHS` ×4; `Question` type ×4; `RaceState` ×3; **SRS ×4** (`game-core` `langrush_srs_v1`, `RaceScene` `langrush_srs`, prototype `langrush_srs`, `user_srs`); **two race engines**; `game-core` tested but `useGameStore` not yet built on `resolvePathChoice`; `LR`; `ALL_QUESTIONS`; orphan Vite scaffolding. **P01 guarantees green builds + layered file structure, not semantic dedup.** See `docs/project-audit.md`. 

## 7. Security posture (P01 vs. target)

**P01 achieves:** env-based config; `.gitignore` for secrets; `.dockerignore`; `FirebaseConfig` correct package + `FirebaseAuth`; `FirebaseTokenFilter` present; stateless CORS; `/api/health` permitAll; `ROLE_ADMIN` matcher; `@Valid`; `@ControllerAdvice`; no secrets in repo (verify `git status`). 

**NOT achieved (P00, target P-later):** `PG`-only truth for answers; no correct-answer exposure; server-side answer validation; Firebase token verification end-to-end (requires real Firebase + `FirebaseAuth`); authorization; `winner` server-derived; match-end sync; `spring-boot-starter-oauth2-resource-server`; `VocabularyController` sanitization. **No security regression was introduced; known gaps remain.**

## 8. Verification (see `docs/local-development.md`)

Frontend `npm run typecheck && npm run lint && npm run test && npm run build`. Backend `./mvnw test` + `./mvnw clean package`. P01 ran these; outputs reported honestly. **Runtime app start + live PostgreSQL + Firebase + end-to-end Party are NOT claimed.** 

**Stop after completing the foundation.**
