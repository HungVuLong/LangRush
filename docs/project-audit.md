# LangRush — Repository Audit (P00)

| | |
|---|---|
| **Task** | P00 — LangRush Repository Audit (read-only; no implementation, no rewrites, no deletions, no dependency installs) |
| **Role** | Senior Software Architect / Technical Lead |
| **Date** | 2026-12-01 |
| **Repository** | `D:\Project\LangRush` (git; branch `feature/game-core-race-state`, tracking `origin/feature/game-core-race-state`) |
| **Method** | Read `AGENTS.md`, `SKILL.md`, `LangRush_PRD.md`, `README.md`; enumerate tree; read all source (`frontend`, `backend`, `ai-pipeline`, `docker`, `prototype`, infra); inspect `package.json`/`pom.xml`/`requirements.txt`; **verify build & tests** (`npm run typecheck`, `npm run test`, `tsc`, `javac` with Lombok against the local `~/.m2`, `git status/ls-files`, `git check-ignore`); compare against product vision. |
| **Scope note** | Only verified facts are stated. Items that could not be executed (no Maven, no DB, no Firebase, no network) are marked **[inferred]** or **[unverified-at-runtime]**. Undocumented features are **not** assumed to exist. |

> Nothing in the repository was modified by this audit. No secrets are reproduced below; secret *presence* is reported, secret *values* are not.

---

## 1. Project overview

**LangRush** is intended to be a **real-time multiplayer language-learning racing game** (React + Phaser frontend; Spring Boot + PostgreSQL backend; Firebase Realtime Database + Firestore + Auth for realtime/identity; offline Python AI pipeline for pre-generated Japanese content; Dockerized deployment). Per `LangRush_PRD.md`, MVP content is **IT Japanese / business vocabulary / Minna no Nihongo**, Phase-1 scope is **Solo Practice**, phased roadmap goes to 8-player Party + sabotage (P3), React Native (P4), full AI dataset (P5).

**Reality on disk (verified):**

- The product code in `frontend/`, `backend/`, `ai-pipeline/`, `docker/` is **largely untracked** in git; only docs, `SKILL.md`, `prototype/`, Postman scaffolding, course-material `chapter-*` folders, `.postman`, `postman`, `.github/modernize`, `.kilo` are tracked; several tracked files are **locally modified**. There is **no root `.gitignore`**.
- **Phase 1 is not met.** The frontend **does not compile** (`npm run typecheck` → ~50 TypeScript errors; `npm run build` = `tsc && vite build` would fail), **would throw at runtime** (uninitialized global `LR`, missing `raceState`, unreachable results screen), ships **no real backend integration**, **no realtime**, **no server-side answer validation**, **no Firebase auth**, and **persistent SRS is local-only and divergent across implementations**. The **backend does not compile** (one missing import) and has **multiple runtime blockers**; **nothing runs end-to-end**. The **AI pipeline has a bug that writes zero rows**. **Docker Compose paths are broken.**
- A well-designed but **unused** pure-logic core exists (`frontend/src/game-core`, 9 passing Vitest tests), which is the strongest reusable asset.

**Net assessment:** architecture *intent* (documented in `SKILL.md`/PRD) is sound and matches the vision, but the *implementation* is an early, partially-wired prototype with a **broken build**, **duplicated game logic (4+ copies)**, **contract drift**, and **several SKILL.md security invariants violated**. Recommended next phase (P01) is **stabilization**, not new features (see §8).

---

## 2. Technology stack

### 2.1 Documented vs. actual

| Layer | Documented (`AGENTS.md`/`SKILL.md`/PRD/README) | Actual on disk (verified) | Gap |
|---|---|---|---|
| Frontend | React 18 + TS + Vite + Tailwind | React **18.2**, TS **5.2**, Vite **5.1**, Tailwind **3.4**; `frontend` | `React Next.js/Vite` ambiguity in SKILL; **orphan Vite-template files**; `React` namespace used without import reliance; `ImportMeta.env` untyped |
| Game engine | Phaser.js 3, embedded in React; **scene shared web+mobile** | Phaser **3.80.1**; `RaceScene` **re-implemented inline in `GameCanvas.tsx`**; **no `scenes/` content** (empty `scenes/`); **no mobile**; `game-core` pure core exists but **not wired**; app uses a **second divergent engine** | SKILL "shared game logic" **not satisfied**; `scenes/index.ts` referenced by docs doesn't exist |
| State | (implied) | **zustand 4.5** `useGameStore`; separate `LR` global; Phaser scene own state; **3 state stores in parallel** | drift; `raceState` mismatch |
| Realtime & Auth | **Firebase RTDB** (high-freq) + **Firestore** (metadata); **Firebase Auth**; Spring verifies token via Admin SDK | `firebase` **10.8**; `lib/firebase.ts` initializes app/`auth`/`rtdb`/`db` but **nothing imports it**; **no RTDB/Firestore reads or writes**; **no Cloud Functions**; **no auth**; `AuthScreen` is **simulated** | **all realtime + auth rules unmet** |
| Backend | **Spring Boot 3 (Java 17) + PostgreSQL**; Controller→Service→Repository; **Flyway** | **Spring Boot 3.2.5**, Java **17**; **no `spring-boot-starter-oauth2-resource-server`**; `firebase-admin` **9.2.0**; `jjwt` **0.12.5** (unused); Lombok; `spring-boot-starter-validation`; **Flyway** (V1 only) + `flyway-maven-plugin`; **Testcontainers** (no tests); **no Maven wrapper** | **doesn't compile**; **no `FirebaseAuth` bean**; **inert OAuth2 yml**; **controllers call repositories**; **no authorization**; **schema mismatch**; `context-path` double-`/api`; **no `mvn`** |
| DB | PostgreSQL **single source of truth**; **PG16**; `users`,`vocabulary`,`question_options`,`user_srs`,`matches`,`match_participants` | PostgreSQL **16** (Docker); **Flyway `V1__initial_schema.sql` only**; `ddl-auto=validate`; **`question_options` schema lacks `created_at` mapped by `QuestionOption`**; `vocabulary` has **no UNIQUE**; no party/sabotage tables | startup validation likely fails; answer fields exposed; no match→PG sync guarantee |
| AI content | **Python + OpenAI/Claude**, **offline batch**, **pre-generated into PG**, **never runtime**, **Minna no Nihongo**, manual QA | `ai-pipeline` Python **3.11**; `psycopg2`; `openai>=1.3`; `anthropic>=0.7`; `pydantic>=2.5`; `tenacity`; `tqdm`; `gpt-4-turbo-preview`; `claude-3-opus-20240229`; writes `vocabulary`+`question_options` | **`q.metadata` AttributeError → writes nothing**; no QA; no dedup unique; `ON CONFLICT` no-op; no curriculum; env knobs ignored; `response_format json_object` vs "JSON array"; no `__init__.py`; hardcoded tiny dataset used instead |
| Deployment | Docker + Nginx Ubuntu VPS (backend/DB); **Vercel frontend**; **Expo mobile**; `mvnw`; `.env.example` | `docker/docker-compose.yml` (postgres+backend+frontend+ai); backend `Dockerfile` (`mvn`, **EXPOSE 1010** vs app **8080**); frontend `Dockerfile` (`npm run build` + nginx; **EXPOSE 3000**); frontend `nginx.conf` `/api`→`backend:8080`; **broken build contexts**; `version: '3.8'`; **no root `.gitignore`**; no CI | **`docker compose up` would fail**; frontend build would fail (`tsc`); mobile **not started**; docs claim `mvnw` (absent) |
| Testing | Frontend "no test framework" (AGENTS) / actually **Vitest**; backend **JUnit + Testcontainers**; AI manual QA | Frontend **Vitest 3.2.7** + `@vitest/coverage-v8`, **1 test file / 9 tests pass**; backend **test deps but zero tests**; `src/test` **absent**; no CI | docs drift; **no testnet for app**; backend untested |
| Persistence claims | **SRS in localStorage AND PostgreSQL**; **Firebase ephemeral, match-end sync to PG** | `game-core` localStorage key `langrush_srs_v1` + `langrush_run_count_v1`; **GameCanvas** `langrush_srs`; **prototype** `langrush_srs`; backend `user_srs`; **no sync**; `useGameStore` uses **no SRS** | **not satisfied**; **key/format fragmentation** |

### 2.2 Concrete dependency inventory (verified from manifests)

**frontend/package.json** — runtime: `phaser@^3.80.1`, `react@^18.2.0`, `react-dom@^18.2.0`, `firebase@^10.8.0`, `zustand@^4.5.0`. Dev: `@types/react`, `@types/react-dom`, `@typescript-eslint/*@^6`, `@vitejs/plugin-react@^4.2.1`, `@vitest/coverage-v8@^3.2.7`, `autoprefixer`, `eslint@^8`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `postcss`, `tailwindcss@^3.4.1`, `typescript@^5.2.2`, `vite@^5.1.0`, `vitest@^3.2.7`. Scripts: `dev`, `build=tsc && vite build`, `preview`, `lint`, `typecheck`, `test`, `test:watch`, `test:coverage`. `type: module`. `package-lock.json` present. `node_modules` present (ignored). `vite.config.ts`: `@`→`src`, dev port 3000, `/api`→`localhost:8080`, `test.environment=node`, coverage `src/game-core`, uses `__dirname`. TS: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noEmit`, `jsx react-jsx`, `moduleResolution bundler`, `isolatedModules`, `allowImportingTsExtensions`, `@/*`. **No `vite/client` types; no `vite-env.d.ts`.**

**backend/pom.xml** — parent `spring-boot-starter-parent@3.2.5`; Java 17; `spring-boot-starter-web`, `-data-jpa`, `-security`, `-validation`; `postgresql` (runtime); `flyway-core`; `firebase-admin@9.2.0`; `jjwt-api/-impl/-jackson@0.12.5`; `lombok`; test `spring-boot-starter-test`, `org.testcontainers:postgresql@1.19.7`, `org.testcontainers:junit-jupiter@1.19.7`; `spring-boot-maven-plugin` (excludes lombok); `flyway-maven-plugin@10.11.0`. **No `spring-boot-starter-oauth2-resource-server`. No Maven wrapper.** `application.yml`: `context-path=/api`, port 8080, `ddl-auto=validate`, `flyway` `classpath:db/migration` `baseline-on-migrate`, `spring.security.oauth2.resourceserver.jwt.issuer-uri=securetoken.google.com/${FIREBASE_PROJECT_ID}`, `firebase.project-id=${FIREBASE_PROJECT_ID}` (no default), `firebase.credentials-path=${FIREBASE_CREDENTIALS_PATH:classpath:firebase-service-account.json}`, DEBUG logging, actuator `health,info`, `show-details=always`. Hikari 20. 

**ai-pipeline/requirements.txt** — `openai>=1.3.0`, `anthropic>=0.7.0`, `psycopg2-binary>=2.9.9`, `python-dotenv>=1.0.0`, `pydantic>=2.5.0`, `tenacity>=8.2.0`, `tqdm>=4.66.0`. Single module `ai-pipeline/src/generate.py`. `Dockerfile` python 3.11 + `pip install`, `ENTRYPOINT python -m src.generate`. 

**docker/docker-compose.yml** — postgres 16-alpine; backend (`../backend`, **`./backend` mount source**, `FIREBASE_CREDENTIALS_PATH=/app/firebase-service-account.json`, 8080:8080, healthcheck depends); **frontend `context: ./frontend`**; **ai-pipeline `context: ./ai-pipeline`** + `profiles: ai`; volumes `postgres_data`. 

---

## 3. Folder structure

Documented structure (`AGENTS.md`/README) lists `frontend`, `backend`, `ai-pipeline`, `docker`, `prototype`, `SKILL.md`, `LangRush_PRD.md`, `README.md`. **Actual verified tree (trimmed; `node_modules`, `target`, `.git`, `dist`, caches omitted; `*` = not git-tracked):**

```
LangRush/
├── AGENTS.md                          (tracked, MODIFIED)
├── SKILL.md                           (tracked)
├── LangRush_PRD.md                    (tracked)
├── README.md                          (tracked, MODIFIED)
├── .env                               (* untracked, NOT gitignored; keys incl FIREBASE_*, JWT_SECRET, OPENAI/ANTHROPIC keys)
├── .env.example                       (* untracked)
├── .postman/resources.yaml            (tracked, MODIFIED)
├── .kilo/                             (* agent config; untracked)
├── .github/modernize/java-upgrade/    (tracked tooling hooks; NOT CI)
├── .idea/                             (editor; its own .gitignore)
├── postman/globals/workspace.globals.yaml (tracked)
├── chapter-01-ai-in-software-engineering/ (tracked course material)
├── chapter-03-ai-for-requirements-product-analysis/ (tracked course material)
├── chapter-04-ai-for-product-design/  (tracked course material)
├── docs/                              ← created for this report; audit output only
├── prototype/                         (tracked reference; app.js, dataset.js, game.js, index.html, logic.js, styles.css; MODIFIED)
├── frontend/  *                       (largely untracked)
│   ├── index.html → /src/main.tsx
│   ├── vite.config.ts · tsconfig.json · tsconfig.node.json · tailwind.config.js · postcss.config.js
│   ├── package.json · package-lock.json · .env.example · .gitignore · Dockerfile · nginx.conf
│   ├── public/ (favicon.svg, icons.svg; index.html references /vite.svg → 404)
│   └── src/
│       ├── main.tsx            (real entry)
│       ├── main.ts             (* ORPHAN Vite starter; not loaded; broken)
│       ├── counter.ts          (* ORPHAN Vite starter)
│       ├── App.tsx             (screens; dual modals; unused GameCanvas import; `raceState` mismatch; results unreachable)
│       ├── index.css · style.css(* dup; main.tsx↔index.css, orphan main.ts↔style.css)
│       ├── assets/ (hero.png, vite.svg, typescript.svg *)
│       ├── components/ AuthScreen · HomeScreen · RaceScreen · GameCanvas · CheckpointModal · QuestionModal · ResultsScreen
│       ├── scenes/             (* EMPTY)
│       ├── hooks/useGameStore.ts   (zustand; broken; duplicates scoring; no SRS)
│       ├── lib/firebase.ts     (init; exports auth/rtdb/db; UNUSED)
│       ├── game-core/ types · paths · scoring · raceState · srs · questionPicker · index  +  __tests__/raceState.test.ts   (PURE; TESTED; UNWIRED)
│       ├── data/questions.ts   (ALL_QUESTIONS; 20; UNUSED)
│       ├── utils/gameConfig.ts (LR + duplicate PATHS/Question/PathConfig/RaceState; hardcoded questions; client accounts)
│       └── (scenes/, lib/, hooks/…)
├── backend/  *                        (untracked; no .gitignore; no mvnw)
│   ├── pom.xml · Dockerfile · .env.example · firebase-service-account.json (* UNTRACKED, NOT IGNORED, real-looking PEM) · target/ (* stale)
│   └── src/main/
│       ├── java/com/langrush/
│       │   ├── LangRushBackendApplication.java
│       │   ├── config/SecurityConfig.java · config/FirebaseConfig.java (**declares package com.langrush.security**)
│       │   ├── security/FirebaseTokenFilter.java · security/FirebaseUserDetailsService.java
│       │   ├── controller/HealthController · VocabularyController · SRSController · MatchController
│       │   ├── service/SRSService · MatchService
│       │   ├── repository/User·Vocabulary·QuestionOption?(* no QuestionOptionRepository)·UserSRS·Match·MatchParticipant ...
│       │   └── domain/User · Vocabulary · QuestionOption · UserSRS · Match · MatchParticipant
│       └── resources/application.yml · db/migration/V1__initial_schema.sql
│   └── src/test/                      (* ABSENT)
├── ai-pipeline/ *                     (untracked; src/generate.py only; requirements.txt; Dockerfile; .env.example)
├── docker/ *                          (untracked; docker-compose.yml; .env.example; .env * untracked NOT ignored)
└── (root has NO .gitignore, NO LICENSE file present, NO CI workflows, NO docs/ except this audit)
```

---

## 4. Existing features (what is actually implemented)

Verified present; **"works" ≠ wired**. Phase-1 is **not** end-to-end.

### 4.1 Frontend (React + TS + Phaser) — **does not compile**

- **Screens** (`App.tsx`): `auth → home → race → results`. **`screen==='results'` is never set** (`setScreen('results')` absent) → `ResultsScreen` **unreachable**; `raceFinished` store flag not consumed. `CheckpointModal onCancel={()=>{}}`. Local React `user` string; **no persistence**.
- **Auth**: `AuthScreen` — **simulated** 600 ms delay; **no credential check**; login/register both call `onAuth(username)`; `password` collected but unused; writes nothing; **no Firebase**; `LR.accounts: Record<string,{password:string}>` type exists, unused; "Data resets on reload."
- **Racing UI**: `RaceScreen` shows checkpoint/position/correct/incorrect + `GameCanvas`; "Approach checkpoint" → `useGameStore.approachCheckpoint`. `CheckpointModal` 3 paths (**own hardcoded `PATHS`, 4th copy**). `QuestionModal` 4-option MC + image + keyboard (a/b/c/d, Enter) + feedback + stun countdown + Continue; **`question.correct` rendered; correct option highlighted; `isCorrect` computed client-side**.
- **`GameCanvas` (Phaser 3 `RaceScene`)**: 640×300 track, checkpoint markers, generated token/flag textures, tween movement, stun timer, checkpoint UI; **its own complete engine** (`choosePath`,`submitAnswer`,`continueRace`,`finishRace`,`resetRace`,`updateSRS`,`getSRSWeight`,`triggerStun`) reading `LR`; emits callbacks; **scene callbacks bound but scene `choosePath/submitAnswer/continueRace/approachCheckpoint` are never invoked**; store-driven token/marker sync from React; **copied from `prototype/game.js`**.
- **Two engines run simultaneously**: `useGameStore` (zustand) drives UI + `GameCanvas` is fed store state; `RaceScene` keeps independent state + emits into store; App-level modals read store. `App.tsx` imports `GameCanvas` **unused**.
- **`game-core` (pure, framework-free, tested; intended shared web+mobile)**: `PATHS` (+`TOTAL_CHECKPOINTS=6`,`MAX_STEPS=24`, values match PRD), `applyCorrect`(cap 24)/`applyWrong`, `resolvePathChoice` + `createRaceState` + `checkpointFromPosition` (+`RaceStatus`, `PathChoiceResult`), **SM-2-inspired SRS** (`SRSCard`,`recordCorrect`,`recordWrong`,`updateCardCorrect/Wrong`,`getCard`,`cardWeight`,`pickWeighted`,`buildRunQueues`,`loadSRSState/saveSRSState`,`loadRunCount/saveRunCount`), `Question`/`QuestionTier`. **9 Vitest tests for `resolvePathChoice`. NOT used by app.** Self-contradiction: "no DOM / storage-adapter" yet **`localStorage` hardcoded**; `updateCardWrong.dueAfterRun=0`.
- **`useGameStore` (zustand)** — **currently broken**; intended API `startRace,quitRace,approachCheckpoint,choosePath,submitAnswer,continueRace,playAgain,goHome,resetGame,setSelectedIndex,setFeedback,setStun,updateRaceState`. `choosePath` **random pick from `LR.questions[pathId]`, comment "SRS weighting can be added later"**; `submitAnswer` **client-side `selectedIndex===question.correct`**; `+step`, hard `−back`, clamp≥0; **no `MAX_STEPS` cap**; **wrong-answer stun via `setInterval(100ms)`** (no cleanup on unmount/quit); **no SRS calls**; imports **unused** `applyCorrect/applyWrong/loadSRSState/saveSRSState/loadRunCount/saveRunCount/recordCorrect/recordWrong/buildRunQueues/PATHS` + `ALL_QUESTIONS`; **`LR`,`RaceState` not imported**; uses **`LR` at module-init**; `GameStore extends RaceState` (unresolved); App reads **`raceState`** (not in store).
- **Question sources**: hardcoded `LR.questions` (**11**; easy 4/medium 4/hard 3; no `tier`; `correct` index); `data/questions.ts` `ALL_QUESTIONS` (**20**; 8/6/6; `tier`; `correct`); **backend `vocabulary` not consulted**; no `tier` alignment; `Question` type **4-way conflict**.
- **SRS**: 4 divergent implementations (see §6); localStorage only; no backend sync.
- **Firebase**: `lib/firebase.ts` initializes app + `auth/rtdb/db`; `VITE_FIREBASE_*`; **unused**; `tsc` `ImportMeta.env` errors; no `.env` required to build (nothing imports it).
- **Infra-level**: `@` alias unused; `favicon /vite.svg` 404; `#app` vs `#root`; `main.ts` `#app`; `style.css` vs `index.css`. 

### 4.2 Backend (Spring Boot 3 + JPA + Flyway + Firebase-Admin) — **doesn't compile; wouldn't start**

- `@SpringBootApplication`, `@EnableAsync`, port 8080, `/api`.
- **`javac` result (verified, Lombok on): exactly 1 real error** — `SRSController.java:99` `BigDecimal` not imported. (Separate annotation-processor noise from a stray Maven artifact, not a project issue.) `SRSController` `User` resolves; earlier `User` flag only without Lombok.
- **`FirebaseConfig`** (`package com.langrush.security` in `com/langrush/config`; compiles; **component-scanned**) creates **`FirebaseApp`** (classpath/file creds; `project-id`); **no `@Bean FirebaseAuth`**; `FirebaseTokenFilter` injects **`FirebaseAuth` → no qualifying bean**; `spring.security.oauth2.resourceserver` **inert** (no dep); `FIREBASE_PROJECT_ID` **required**; `credentials-path` default `classpath:firebase-service-account.json` **not on classpath** (file at `backend/`; compose mounts `docker/backend/...`).
- **`SecurityConfig`**: stateless; CSRF off; CORS `localhost:3000/5173`; `permitAll /api/health,/api/public/**`; `hasRole ADMIN /api/admin/**`; `anyRequest authenticated`; `FirebaseTokenFilter`. **`context-path=/api` + `@RequestMapping("/api/...")` ⇒ `/api/api/...`**; matchers `/api/health...` **mismatched**; `/health` actual; `HealthController` `/health`. **Only `ROLE_USER`.** 
- **`FirebaseTokenFilter`**: `Bearer` → `firebaseAuth.verifyIdToken` → `loadUserByFirebaseUid` → set `UsernamePasswordAuthenticationToken(ROLE_USER)`; on `FirebaseAuthException` 401; **no token ⇒ proceed** (relies on `.authenticated()`); **`FirebaseUserDetailsService` returns `null` if user row absent ⇒ not authenticated; no user provisioning; no `UserController`; nothing creates `users` rows**; `loadUserByUsername` unused. No `@AuthenticationPrincipal` user-id binding beyond **username lookup**; no token-claims trust of user id (good) but **no authorization**.
- **Controllers** (no `@Valid`, no `@ControllerAdvice`, no `@PreAuthorize`; **call repositories directly**; `IllegalArgumentException`→500):
  - `HealthController` `/health`.
  - **`VocabularyController /api/vocabulary`**: `GET /random` (`difficulty`,`category`,`limit=10`, `ORDER BY RANDOM()`); `GET /{id}`; `GET /categories` (hardcoded list + `"it"`); **returns full `Vocabulary`** incl `english`, `romaji`, `context_sentence_en`, `context_sentence_jp`, `image_url`, `metadata`, `questionType`, `category`, `difficulty`, timestamps; **no options; no answer sanitization**; **no service layer**; unused injected `AuthenticationPrincipal/UserDetails`. → **violates SKILL #3**. `/categories` "would need custom query".
  - **`SRSController /api/srs`**: `POST /review` `(vocabularyId, correct)` (**client-asserted `correct`; no server validation; no answer**) → `SRSService`; `GET /due`; `GET`; **user via `userDetails.getUsername()`**; **`BigDecimal`/`User` import bugs**; unused `VocabularyRepository`. `GET /due` uses `nextReviewAt<=now or null`.
  - **`MatchController /api/matches`**: `POST /solo`; `POST /party` `(participantIds)` (**arbitrary user ids; no invite/consent; no dedup; no room code**); `GET /{matchId}`; `GET /{matchId}/participants`; `PUT /{matchId}/progress` `(position,correct,incorrect)` (**client-authoritative; no validation; no answer check; no Firebase sync**); `POST /{matchId}/finish` (**winner = caller; no authorization; no rank recomputation correctness**). **No participant check on reads/finish; no `@Transactional` boundaries beyond service.**
- **Services**: `SRSService` **SM-2-ish** (`INITIAL_EASE 2.5`,`MIN 1.3`,`+0.1`,`−0.2`, reviews 1→1d,2→6d,else `interval*ease`, `nextReviewAt=now+interval`, **`correct` trusted**, no cross-store sync); `MatchService` **`@Transactional`**; `createSolo/Party`, `updateProgress` (trust), `finishMatch` (status,`finishedAt`,**winner=caller**,**finalRank by `position desc`**), `getMatch`, `getParticipants`. **No match-end→PG sync from Firebase; no idempotency; no vocab-encountered persistence.**
- **Repositories** (Spring Data): `User`,`Vocabulary`,`UserSRS`,`Match`,`MatchParticipant`; **no `QuestionOptionRepository`**; **no `Match.participants`**; `MatchRepository.findByParticipantId` **`JOIN m.participants` invalid JPQL**; **`findByIdWithParticipants` invalid derived query**; `VocabularyRepository.findRandom*` `ORDER BY RANDOM()` + `Pageable`; `UserSRSRepository.findDueForReview`; `MatchRepository.findByWinnerId/...`. **No tests.** 
- **Persistence**: `ddl-auto=validate`. 

### 4.3 Database (PostgreSQL 16 + Flyway; single `V1__initial_schema.sql`)

`users(id uuid pk default gen_random_uuid, firebase_uid unique, username unique, display_name, avatar_url, created_at, updated_at)`; `vocabulary(id uuid, japanese, romaji, english, category, difficulty, question_type, image_url, context_sentence_jp, context_sentence_en, metadata jsonb, created_at, updated_at; idx cat+diff)` **no UNIQUE**; `question_options(id uuid, vocabulary_id fk cascade, option_text, is_correct default false, option_order default 0; idx)` **no `created_at`**; `user_srs(id uuid, user_id fk, vocabulary_id fk, ease_factor 4,2 default 2.5, interval_days default 0, reviews_count, last_reviewed_at, next_review_at, unique(user_id,vocabulary_id); idx)`; `matches(id uuid, match_type, status default in_progress, started_at, finished_at, winner_id fk null, metadata jsonb; idx status)`; `match_participants(id uuid, match_id fk cascade, user_id fk cascade, position, correct_count, incorrect_count, final_rank null, vocab_encountered jsonb, created_at; idx; **no unique(match_id,user_id)**; **no app-level enforcement**)`. **No Flyway version >1; no `.gitignore`.**

- **Verified mismatch:** `QuestionOption` maps `@CreationTimestamp created_at` (non-null) but `question_options` has **no `created_at` column** → `ddl-auto=validate` startup failure **[inferred; schema + entity read; no DB to run]**.
- **No Party/Firebase schema; no sabotage; no room; no `questions` separate table; answer lives in `question_options.is_correct` + `vocabulary.english`/`context_sentence_en`.**
- **No match-end sync logic; no `vocab_encountered` writes.**

### 4.4 Realtime (Firebase RTDB/Firestore) — **none**

`getDatabase`/`getFirestore` called; **no RTDB/Firestore read/write/listener; no presence; no room codes; no lobby; no sabotage; no first-write-wins; no match-end trigger/`Cloud Function`; no websocket/SSE; no Party Mode UI.** Party backend exists but **doesn't run**. PRD Party Mode (P2/P3) **not implemented**.

### 4.5 AI content pipeline (Python; offline) — **present but writes zero rows**

`GeneratedQuestion`(japanese,romaji,english,category,difficulty,question_type,**options[4]**,**correct_index 0–3**,image_url,context_sentence_jp,context_sentence_en); `ContentGenerator`(OpenAI/Anthropic; `@retry`3; JSON; `json_object`; array-vs-`questions` handling; **`response_format=json_object` + "return ONLY JSON array"**); `_parse_response` overrides category/difficulty; `DatabaseWriter` **psycopg2** insert `vocabulary` + `question_options` (`ON CONFLICT DO NOTHING` + `RETURNING id`, but **no UNIQUE**); **`metadata` accessed (`q.metadata`) but not a field → `AttributeError` → caught → rollback → nothing written**; per-question try/rollback; `commit` inside loop; `close`. CLI `--provider/--category/--difficulty/--count/--all`; `Category`+`Difficulty`. **No `__init__.py`.** **`LLM_PROVIDER`,`DEFAULT_COUNT`,`BATCH_SIZE` not read; `provider` CLI default `openai`; keys from env; `load_dotenv`.** **No Minna no Nihongo corpus; no QA; no dedup; no schema creation; no DB retry; no `vocab_encountered`.** **PRD P5 / SKILL not met; runtime never calls LLM (currently no LLM calls from app at all).**

### 4.6 Infra / DevOps

`docker-compose` (see §2.1; **broken contexts/mounts; frontend `npm run build` would fail; `EXPOSE 1010` vs 8080; `version 3.8`; no `.dockerignore`; no CI; no root `.gitignore`; `docker/.env` untracked+not ignored incl unused Kafka/OneSignal keys; `docker/.env.example` ≠ compose keys**). backend `Dockerfile` `mvn`, `EXPOSE 1010`. frontend `Dockerfile` + nginx SPA + `/api` proxy. **No `mvnw`. No CI. No `docs/`. `postman` scaffolding. `chapter-*`. `.kilo`.**

### 4.7 Prototype (tracked reference)

`prototype/` vanilla JS; **own `PATHS`,`TOTAL_CHECKPOINTS`,`MAX_STEPS`, `SRSManager` (`langrush_srs`, ms-based SM-2, `getWeight` **10**/0.5/min10, `update` 1d/6d/ease±,min1.3), `LangRushLogic`, `RaceScene`; `window.LR`**; logic duplicated vs `game-core`. 

---

## 5. Missing features (vs. product vision)

### 5.1 Required but not implemented (verified absent)

**Compile/build health** — frontend `tsc` fails; backend missing import + runtime blockers; AI pipeline broken; Docker broken; no CI.

**Phase 1 (Solo Practice; exit: full loop + SRS end-to-end; PRD §9/§5.2)** —
- **Results screen unreachable**; race-finish not routed.
- **SRS not applied in `useGameStore`; no SRS-weighted question selection; no cross-session PG sync; 4 divergent SRS stores; "missed words re-appear at increasing priority" not realized; `data/questions.ts` unused; backend content unused.**
- **Not "endless run / time-attack"; no offline cache; 11 hardcoded questions; `MAX_STEPS` not enforced in `useGameStore`.**
- **No stun gating on path choice; no answer timing.**
- **No backend answer validation; no server-issued questions.**
- **Not verifiably playable** (doesn't compile).

**Party Mode (PRD P2/P3; §5.3; SKILL realtime)** — **no Firebase RTDB/Firestore; no auth token; no room code/lobby; no 2–8 player; no synchronized checkpoints; no realtime positions; no sabotage; no conflict resolution (first-write-wins); no match-end→PG sync; no Cloud Function; no frontend; backend can't run; no party DB tables.** Sabotage item list itself PRD-open, but nothing exists.

**Mobile (PRD P4)** — **no React Native/Expo; no WebView; no shared `game-core` consumption; `game-core` says reusable but unused; no `scenes/` content.**

**Full AI dataset (PRD P5)** — **pipeline broken; no corpus; no QA; no dedup; no runtime-offline guarantee; no seeded PG.**

**Security invariants (SKILL §Security; PRD §6)** — see §6. 

**Mobile/deployment** — Vercel/Expo/Docker VPS not realizable now.

**Product extras in PRD** — VietNoya theming/custom avatars (no), out-of-scope items correctly absent. 

**Repo hygiene/docs** — no root `.gitignore`; no `.dockerignore`; no CI; no `mvnw`; docs drift; no `docs/` (now added); no `QuestionOptionRepository`; no `@Valid`/error handling; no `ADMIN`.

---

## 6. Architecture assessment

### 6.1 Strengths (keep)

- **Clear architectural intent** in `SKILL.md` + PRD + AGENTS; layering `Controller→Service→Repository` *named*; `game-core` **pure, framework-free, DOM-free intent** + **Vitest** + good `resolvePathChoice` model + correct PRD mechanics (`+1/+2/+4`, stun 1/2/3.5s, `−1`, cap 24, 6 CPs, `MAX_STEPS`, `TOTAL_CHECKPOINTS`); **`PATHS` values match PRD**; `QuestionModal` a11y (roles, `aria-*`, keyboard); `CheckpointModal`; dark mode; `firebase` scaffolding; `FirebaseTokenFilter` + Firebase Admin **design**; `Flyway`; `Testcontainers` wired; `SRSService` reasonable SM-2; `MatchService` transactional; `docker-compose` shape; Postman; `.env.example`s; separate `game-core` already targeting **mobile reuse**; `main.tsx` StrictMode; `vite` proxy; `zustand`.
- **One pure, tested core** (`game-core`) is the right seed for shared logic.

### 6.2 Architectural issues (verified)

1. **Broken build is the dominant issue.** Frontend ~50 TS errors (`strict`,`noUnusedLocals`,`noUnusedParameters`): unimported `LR`,`RaceState`,`PATHS`; unused imports (incl. *all* SRS imports); `GameStore` doesn't extend resolved `RaceState`; App reads `raceState`; `GameCanvas` `raceState` unknown; `ImportMeta.env`; orphan `main.ts` (+`counter.ts`,`style.css`,`vite.svg`,`typescript.svg`,`hero.png`); `scenes/` empty; Phaser `make.graphics({add})` type; `__dirname`. Backend missing `java.math.BigDecimal`. 
2. **Two divergent race engines + duplicated logic (≥4 copies).** `game-core` (unused) vs `useGameStore` vs `RaceScene` vs prototype; `PATHS` ×4; `Question` type ×4; `SRS` ×4; `TOTAL_CHECKPOINTS`/`MAX_STEPS` repeated; scoring inline; `LR` global + `game-core`. Violates SKILL "shared, never fork" + "no business logic in controllers".
3. **Three state stores in parallel.** `useGameStore`, `LR`, Phaser scene + callback bridge; **scene fully populated but never driven**; App-level modals read store while a second `RaceScene` engine also emits into store. 
4. **SRS key/format/storage fragmentation.** `langrush_srs_v1`+`langrush_run_count_v1` vs `langrush_srs` vs `langrush_srs` vs `user_srs`; run-based vs ms-based vs day-based; **no sync**; claim contradicts code; **`useGameStore` no SRS**. 
5. **Contract drift.** `Question` (`tier`,4-tuple,`correct`) vs `LR` (no tier,`correct`,client-only) vs `QuestionModal` inline vs backend `Vocabulary` (no options; `english`); `RaceState` (game-core `position/status/stunEndsAt` vs `utils/gameConfig` `checkpoint/...` vs zustand) ; `PathConfig` `id:PathId` vs `string`; `QuestionModal.path.id` `string`. 
6. **Security invariant violations (SKILL #2–4; PRD §6; hard lines).** 
   - **Correct answer shipped to client** (`question.correct` in payload; `QuestionModal` highlight; `LR.questions`/`data/questions.ts` embed `correct`; backend returns `english`/`context_sentence_en` + `is_correct` *would*; AI pipeline stores `is_correct` in PG). 
   - **Answer validated client-side only** (`useGameStore`/`RaceScene`); **no server-side answer endpoint**; `SRSController.recordReview` **accepts client `correct`**; `MatchController.updateProgress` **accepts client score**; `finishMatch` **winner=caller**. 
   - **No Firebase token verification working** (no `FirebaseAuth` bean; no OAuth2 RS; no token from client; no auth in frontend). 
   - **No authorization** (IDOR on matches; any user `finish`; `createPartyMatch` arbitrary ids; `ROLE_USER` only; `ADMIN` unused). 
   - **`LR.accounts` stores `{password}`** in a client global (unused) + `frontend` env `VITE_FIREBASE_API_KEY`; **real Firebase service-account `private_key` on disk** (untracked, **not gitignored**); **no root `.gitignore`**; `.env` untracked-not-ignored. 
7. **Realtime not implemented.** SKILL RTDB/Firestore/Cloud Function/first-write-wins/match-end sync unmet; Party backend can't run; no sabotage. 
8. **`server.servlet.context-path=/api` + `/api/*` mappings ⇒ `/api/api/*`; security matchers mismatched; `/health` not `/api/health`.** 
9. **Packaging/naming.** `FirebaseConfig` wrong package dir; no Maven wrapper; `EXPOSE 1010` vs 8080; compose `./frontend`/`./ai-pipeline`/`./backend` contexts (wrong dir); mount `docker/backend/...`; `classpath:` creds not on classpath; `docker/.env*` drift; `version '3.8'`. 
10. **MatchRepository invalid JPA.** `m.participants` (no mapping) + invalid `findByIdWithParticipants`. 
11. **`Match` model lacks participants inverse; `QuestionOption` schema mismatch (`created_at`); `match_participants` no unique; `vocabulary` no unique; stringly-typed `match_type/status`.** 
12. **Layering violations.** Controllers inject repositories; no DTOs; no `@Valid`; no `@ControllerAdvice`; `Vocabulary` entity returned; `IllegalArgumentException`. 
13. **No testing discipline.** Frontend only pure-core tests; backend zero tests; no contract tests; **docs claim otherwise**. No CI. 
14. **No async/feature for `@EnableAsync`.** **jjwt** unused. **actuator** exposed. **DEBUG** logging. 
15. **Docs drift.** AGENTS/README claim no frontend test framework (Vitest present); `mvnw`; `Java17`; `scenes/index.ts`; `GameCanvas` scene; `SKILL` invariants vs code; PRD open questions (Firebase verify "not started") vs code. 
16. **Repo hygiene.** Mostly-untracked product; no root `.gitignore`; no `.dockerignore`; `target/`,`node_modules`,`.env`,`docker/.env`,`backend/firebase-service-account.json`,`__pycache__` not ignored; **course `chapter-*` + `.kilo` + Postman tracked**; `AGENTS.md` steps numbered `1..4,4`; `mvnw` absent. 
17. **Dead/leftover code.** Orphan `main.ts`,`counter.ts`,`style.css`,Vite assets; `scenes/` empty; `game-core` unused exports; `LR.accounts`; `App` `handleContinueRace`→store but results wiring broken; `screen` lacks results setter. 

### 6.3 SKILL.md compliance checklist (verified)

| SKILL rule | Status |
|---|---|
| RTDB high-frequency; Firestore low-freq only | **FAIL** — no realtime at all |
| Match-end sync Firebase→PG via Spring (Cloud Function preferred) | **FAIL** — Party not real; match-end only explicit `PUT/finish` into PG, **client-reported**; no trigger; SKILL says PG anyway source-of-truth but no guarantee |
| Never expose correct answer before submission | **FAIL** — `question.correct`, hardcoded; `QuestionModal` reveals; backend returns `english`/`context_sentence_en` answer fields (no sanitization); `question_options.is_correct` stored in PG and unprotected (not currently emitted only because `QuestionOption` isn't mapped/returned) |
| Server-side validation, one question at a time | **FAIL** — client-only; `correct` flag accepted; no current-question server state; **backend can't run** |
| Firebase Auth issued token; Spring Admin SDK verify every request; no client user id trust | **PARTIAL/FAIL** — `FirebaseTokenFilter` code exists; **no `FirebaseAuth` bean; no frontend token; no auth; username→user; no provisioning**; inert OAuth2; SKILL says no endpoint trusts client user id — **not enforced; `updateProgress`/`finish` rely on caller; score client-set** |
| Sabotage first-write-wins at RTDB; no client conflict resolution | **N/A/FAIL** — no sabotage/realtime |
| Shared game logic web+mobile; never fork | **PARTIAL** — `game-core` pure + intended; **app uses divergent `RaceScene`+`useGameStore`; prototype; no mobile** |
| Controller→Service→Repository; no business logic in controllers | **FAIL** — controllers→repositories; no `@Valid`; `winner=caller` passed from controller (not server-derived; `MatchService` reachable directly); SRS/match logic in service ok but controllers reach repos |
| Content pre-generated by Python→PG; runtime never calls LLM | **INTENT OK / NOT REALIZED** — no runtime LLM; but **pipeline broken; app uses hardcoded client questions; PG unused** |
| Review checklist 1–4 | **FAIL** (above) |

### 6.4 PRD compliance snapshot

- **P1 Solo (P1 exit):** **not met** (doesn't compile; results unreachable; no SRS end-to-end; no server validation; `MAX_STEPS` unenforced in app; only 11 questions). Pure `game-core` + tests is a good start.
- **P2 2-player RTDB no sabotage:** **not started** (Party backend can't run; no realtime/auth/lobby/sync).
- **P3 8P + sabotage + conflict:** **not started** (sabotage list PRD-open; nothing built).
- **P4 RN/Expo:** **not started**; shared-logic rule not satisfied. 
- **P5 full dataset:** **pipeline broken; no corpus.**
- **Non-functional:** latency ~300ms **n/a**; anti-cheat **fail**; PG source-of-truth **not honored** (Firebase-not-used; client-authoritative + hardcoded); cross-platform reuse **partial**; deployability **fail**.
- **Out-of-scope** (ELO, IAP, chat, tournament, native non-WebView, full content, etc.) correctly absent.

---

## 7. Technical risks (ranked)

1. **CRITICAL — Frontend does not compile; app would crash.** ~50 TS errors; `LR`/`RaceState` unimported; `LR` at module init; App `raceState`; `tsc&&vite build` fails; Docker frontend build fails. **Nothing is releasable.**
2. **CRITICAL — Backend does not compile + wouldn't start.** missing `java.math.BigDecimal`; **no `FirebaseAuth` bean**; `FIREBASE_PROJECT_ID` required; creds not on classpath; inert OAuth2; **invalid `MatchRepository` JPQL/derived query**; **`question_options.created_at` schema mismatch vs `ddl-auto=validate`**; **`context-path` + `/api` double prefix + security matcher mismatch**; `FirebaseConfig` package/dir; no Maven. Party/SRS/Vocab APIs unusable. 
3. **CRITICAL — Anti-cheat / data-integrity violation.** Correct answer exposed client-side; client-side validation; `correct` flag + scores accepted from client; no server-issued current question; `winner=caller`; no authorization; no Firebase token. SKILL hard lines + PRD §6 unmet. Cheating is trivial. 
4. **HIGH — Realtime architecture absent.** No RTDB/Firestore/Auth/sync/sabotage; can't satisfy SKILL/PRD P2/P3; `SKILL` is "source of truth" but code diverges. 
5. **HIGH — SRS integrity.** 4 divergent SRS; no localStorage↔PG sync; SRS not used by `useGameStore`; key `langrush_srs` vs `langrush_srs_v1` vs `user_srs`; `dueAfterRun=0` semantics; client `correct`. PRD learning-effectiveness metric not achievable. 
6. **HIGH — Duplicated game logic.** `game-core` unused; 2 engines; 4× PATHS; 4× Question; 3× state; prototype. Drift, double-counting, hard to make server-authoritative. 
7. **HIGH — Security secrets hygiene.** Real-looking Firebase `private_key` on disk; no root `.gitignore`; `.env`/`docker/.env` untracked-not-ignored; `backend/` fully untracked; `target/`; no `.dockerignore`; service-account path misconfig. **Not printed; not committed — but one `git add .` would leak.** 
8. **MEDIUM-HIGH — Docker/ops broken.** wrong contexts; wrong mount; `EXPOSE 1010`; `version`; build would fail; no CI; no `mvnw`; `docker/.env` drift. 
9. **MEDIUM — Schema/repo fragility.** only V1; no unique constraints; `validate`; stringly status; no `@OneToMany`; `created_at` mismatch; no `QuestionOptionRepository`; no `@Valid`. 
10. **MEDIUM — AI pipeline correctness.** `q.metadata`; `ON CONFLICT` no-op; no QA/dedup; `json_object`+array; `response_format`; `LLM_PROVIDER`/`DEFAULT_COUNT` ignored; `claude-3-opus` deprecation risk; `gpt-4-turbo-preview`; no `__init__.py`; no DB retry. 
11. **MEDIUM — Content scope.** tiny 11/20 hardcoded; no Minna no Nihongo; no PG; no offline cache. 
12. **MEDIUM — Race semantics.** `MAX_STEPS` not enforced in `useGameStore`; `checkpoint` vs `position` model mismatch; `continueRace` advances checkpoint independent of reaching checkpoint; `approachCheckpoint` spam; no `stunned` gating; `setInterval` not cleaned; results unreachable; `checkpointFromPosition` vs manual checkpoint. 
13. **LOW-MEDIUM — Docs/process drift + repo clutter.** AGENTS/README/SKILL vs reality; `mvnw`; no test claims; `mvnw`; `favicon`; `#app`; `@`; `docs`; `chapter-*`; `.kilo`; Postman. 
14. **LOW — Leftover scaffolding.** `main.ts`,`counter.ts`,`style.css`,`vite.svg`,`typescript.svg`,`hero.png`,`scenes/`,`@` alias, `jjwt`, `@EnableAsync`, unused `LR.accounts`, `Screen` 'results' never set, `setSelectedIndex`/`setFeedback`/`setStun`... 

---

## 8. Recommended development order

**Do P01 only after approving this audit. Nothing below is implemented here.** Honor phases in `LangRush_PRD.md` §9 + `SKILL.md`. **Get green builds + one pure core before any new feature; do not expand scope.**

### Stage 0 — Repository hygiene & build (prerequisite; no product behavior change)
1. Add **root `.gitignore`** + backend `.gitignore` + `.dockerignore`; ignore `.env*`, `node_modules`, `dist`, `target`, `__pycache__`, `backend/firebase-service-account.json`, `docker/.env`, `backend/target`; **rotate** Firebase credentials if any exposure occurred; move service-account out of repo; **commit** `frontend/`,`backend/`,`ai-pipeline/`,`docker/`; clean `git status`. 
2. Add **Maven wrapper**; document real commands; fix `EXPOSE 8080`; fix `docker-compose` **contexts `../frontend`,`../ai-pipeline`,`../backend`**; fix **mount `../backend/firebase-service-account.json`**; `context-path` vs controller mapping decision; `docker/.env*`. 
3. **Remove orphan scaffolding** (`main.ts`,`counter.ts`,`style.css`, unused Vite assets, empty `scenes/`, unused imports, unused `LR.accounts`, unused `jjwt`, inert `@EnableAsync`/OAuth2 yml, unused `VITE_API_URL` or wire it). *(Per P00 constraints, these removals are recommendations for P01, not done here.)*
4. `frontend`: add `vite/client` types / `vite-env.d.ts`; fix `ImportMeta.env`. 

### Stage 1 — Frontend compiles + single pure core (P01)
5. **Fix `useGameStore`:** import `LR`,`RaceState`,`PATHS`,`TOTAL_CHECKPOINTS`; `GameStore extends RaceState`; **stop using `raceState` in App** (destructure fields); remove unused imports; no module-init `LR`. 
6. **Collapse to `game-core`:** `useGameStore` uses `resolvePathChoice`/`applyCorrect`/`applyWrong`; enforce `MAX_STEPS`; **SRS-weighted `buildRunQueues`** + persistence; `Question` aligned (`tier`,4-tuple); **one `PATHS`.**
7. **Route results:** set `screen==='results'` on `raceFinished`. 
8. **One Phaser scene:** drop second engine; `RaceScene` pure renderer fed by store; remove duplicate `RaceScene` SRS + scoring + `LR` reads. 
9. **SRS persistence** + sync stub; **client no longer decides correctness** (prepare server contract). 

### Stage 2 — Backend compiles + runs + secure server-authoritative core
10. `java.math.BigDecimal`; `@Bean FirebaseAuth`; `FirebaseConfig` package; `FIREBASE_*`/`classpath`; `mvnw`. 
11. Fix `MatchRepository`; add `Match.participants`; Flyway **V2** `question_options.created_at` + unique `vocabulary(japanese,category,question_type)` + `match_participants` unique + enums; verify `ddl-auto=validate`. 
12. **`context-path`** + `/api` matcher cleanup; `/health` permit; `FirebaseTokenFilter` clear context + reject/require token per `.authenticated()`. 
13. **Server-side anti-cheat:** issue current-question; **answer-submission endpoint validates against `question_options.is_correct`**; never return correct; **DTOs**; `@Valid`; `@ControllerAdvice`. 
14. **Controller→Service→Repository:** services own logic; **no repo in controllers**. 
15. **Authorization:** participant checks; `winner` derived server-side; `finish` restricted; match scoring **not client-set**; user provisioning. 
16. **Match-end sync** to PG (transactional); **PG source of truth.** 
17. `SRSController` uses server-validated outcomes; unify SM-2 with `game-core`. 
18. Backend **tests** (JUnit+Testcontainers; security; answer-leak; match-end). 

### Stage 3 — Wire frontend↔backend (P01 exit; then PRD P2)
19. Frontend **`fetch` API**; `VITE_API_URL`; **Firebase Auth** issue token → `Authorization`; **real questions from PG** (no hardcoded); SRS sync; **match create/progress/finish**; **no `correct` client-side**. 
20. **Phase 1 exit check**; then **Party Mode P2:** **Firebase Auth** + **RTDB** high-freq + Firestore rooms + room code + lobby + synced checkpoints + **match-end→PG (Cloud Function→Spring)**; **2 players**. 

### Stage 4 — Phase 3+ (only after P2 stable)
21. **8-player**; **sabotage** (PRD open list); **first-write-wins RTDB**; no client conflict resolution. 
22. **Phase 4 React Native + Expo + WebView** consuming **`game-core`**. 
23. **Phase 5 full pipeline:** fix `q.metadata`; dedup; **QA**; **Minna no Nihongo**; seed PG; `LLM_PROVIDER`; env. 

### Cross-cutting
- **CI** (frontend `typecheck/lint/test/build`, backend `mvn verify`, AI tests); **no feature before green.** 
- Keep **`game-core`** as single source; update **`SKILL.md`** + `AGENTS.md` + README + `docs/project-audit.md`; re-verify SKILL checklist per change. 
- **Fix `SRSController`**; remove divergent SRS stores. 

---

## 9. Appendix

### 9.1 Commands run (read-only; nothing modified)
- Reads: `read`, `glob`, `grep`, `shell Get-ChildItem/Get-Content`. 
- `git status`, `git ls-files`, `git check-ignore`, `git branch`. 
- `frontend`: `npm run typecheck` (fails ~50), `npm run test` (1 file/9 pass), inspection of `package.json`. 
- `javac` with Lombok against local `~/.m2` (no `mvn`; no `-proc:none` for real check): **1 error `java.math.BigDecimal`.** (The `mvnw` absence + no `mvn` verified.) 
- Secret check **without printing**: `ConvertFrom-Json` key **names**; `private_key -match 'BEGIN PRIVATE KEY'` (true) + length; `git ls-files` proves **untracked**. 
- `New-Item docs` + write `docs/project-audit.md`. 

### 9.2 Key files read
`AGENTS.md`, `SKILL.md`, `LangRush_PRD.md`, `README.md`, `.env(.example)`, `docker/{docker-compose.yml,.env.example,.env}`, `frontend/{package.json,vite.config.ts,tsconfig*.json,tailwind.config.js,postcss.config.js,index.html,Dockerfile,nginx.conf,.env.example,.gitignore}`, `frontend/src/**` (`main.tsx`,`main.ts`,`counter.ts`,`App.tsx`,`index.css`,`style.css`,`components/*`,`hooks/useGameStore.ts`,`lib/firebase.ts`,`game-core/*`,`data/questions.ts`,`utils/gameConfig.ts`,`scenes/`,`assets/`), `backend/{pom.xml,Dockerfile,.env.example,application.yml,V1__initial_schema.sql}`, all `com.langrush.*`, `ai-pipeline/{src/generate.py,requirements.txt,Dockerfile,.env.example}`, `prototype/*`, `.postman`, `postman`, `.kilo`, `.github/modernize`, `chapter-*`. 

### 9.3 Documentation drift (examples)
- AGENTS "No test framework configured" vs **Vitest** + scripts + `game-core/__tests__`. 
- AGENTS/`README` `./mvnw` vs **no wrapper**. 
- AGENTS `frontend/src/components/GameCanvas.tsx` scene vs **inline `RaceScene`**; `scenes/` empty. 
- AGENTS "Phaser scene `GameCanvas.tsx`"; `scenes/index.ts`. 
- AGENTS backend "JUnit + Testcontainers" vs **no tests**. 
- AGENTS claims `game-core` shared + Phaser shared vs **divergent second engine**. 
- PRD §11 "Firebase Auth token verification… not yet started" vs `FirebaseTokenFilter` code (but broken). 
- PRD/README "Firebase RTDB…" vs **no realtime**. 
- SKILL invariants vs code (§6.3). 
- `AGENTS.md` numbering; `frontend port 3000`; `Mobile not started`. 

### 9.4 Security hygiene (no secret values disclosed)
- `backend/firebase-service-account.json`: **on disk; not git-tracked; not gitignored; contains service-account JSON with `private_key` (PEM `BEGIN PRIVATE KEY`), `client_email`, `private_key_id`, `client_id`, `project_id`, etc.** Recommend rotation + ignore + relocation. 
- **No root `.gitignore`.** `.env`, `docker/.env`, `.env.example`(root/service), `backend/target`, `backend/target/**`, `frontend/node_modules` (ignored by `frontend/.gitignore`), `__pycache__` not protected at root. 
- `LR.accounts` `{password}` client global (unused); no real auth; `VITE_FIREBASE_API_KEY` public-by-design (ok) but **no token**; `JWT_SECRET` unused; `FIREBASE_SERVICE_ACCOUNT` unused env. 
- **Correct-answer exposure** (§6.3). 
- Logging DEBUG; actuator `show-details=always`; broad CORS credentials. **[config observations; not exploiting]**

### 9.5 Constraints honored
No code rewritten; no files deleted; no dependencies installed; no new features implemented; no undocumented features assumed; **output limited to `docs/project-audit.md`.** 

### 9.6 Confidence
**Verified-compiled/read/run:** all claims marked above with concrete file references; `npm run typecheck` failure; `npm run test` success; `javac` result; `git` state; `javac` Lombok. **[inferred] / [unverified-at-runtime]:** Spring **runtime** startup failures (no Maven + no DB + no Firebase to run; static JPA/Spring analysis), Spring **security path matching** under `context-path`, `localStorage` runtime behavior, Firebase `initializeApp` with empty env, Docker build execution, Python **runtime** `AttributeError`, LLM API shape, `Minna no Nihongo` absence in DB. These are labeled, not overclaimed.

---

**Stop after completing the audit. Wait for approval before starting P01.**
