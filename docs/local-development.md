# LangRush — Local Development (P01)

Read `AGENTS.md`, `SKILL.md`, `docs/project-audit.md`, `docs/architecture.md`. **Do not print/commit secrets.** No `npm install`/`pip install` was run by P01; no dependencies added. Build tooling: **Maven wrapper `./mvnw`** (added; downloads Maven 3.9.16 + deps on first run), Node 20+, Java 17, PostgreSQL 16.

## Environment

Copy examples; fill locally; never commit. `.gitignore` ignores `.env*`, `!.env.example`, `docker/.env`, `**/firebase-service-account.json`, `*.pem`, `*.key`, `node_modules`, `dist`, `target`, `__pycache__`, `.venv`.

- `.env.example` (repo root) → `.env`
- `frontend/.env.example` → `frontend/.env.local` (Vite `VITE_*`; **`VITE_*` are public**; no secrets)
- `backend/.env.example` → `backend/.env`
- `ai-pipeline/.env.example` → `ai-pipeline/.env`
- `docker/.env.example` → `docker/.env`

### Required backend env

`FIREBASE_PROJECT_ID` (**required**; no default), `FIREBASE_CREDENTIALS_PATH` (default `classpath:firebase-service-account.json`; **file must exist on classpath or filesystem; NOT committed; use real service account**; for local P01 a `backend/firebase-service-account.json` exists on disk in some checkouts — **it is gitignored and must not be committed**), `DB_HOST`,`DB_PORT`,`DB_NAME`,`DB_USER`,`DB_PASSWORD`, `SERVER_PORT=3030`, `CORS_ALLOWED_ORIGINS`, `LOG_LEVEL_COM_LANGRUSH`, `LOG_LEVEL_SPRING_SECURITY`. `SPRING_PROFILES_ACTIVE`. (`JWT_*` present but **unused**; Party/Firebase RTDB **not** configured in P01.)

### Required frontend env

`VITE_API_URL=http://localhost:3030/api`, `VITE_FIREBASE_*`. `vite.config.ts` dev port 3000; `/api`→`http://localhost:3030`. **No Firebase wiring in P01; app runs without Firebase env.**

## PostgreSQL

PostgreSQL 16. `application.yml`: `jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:langrush}`, `${DB_USER:postgres}`, `${DB_PASSWORD:postgres}`, Hikari 20, `ddl-auto=validate`, Flyway `classpath:db/migration`, `baseline-on-migrate`. 

```bash
# create db (example)
createdb -h localhost -p 5432 -U postgres langrush
```

Flyway applies `V1__initial_schema.sql` + `V2__foundation_constraints.sql` on backend startup. Or:
```bash
cd backend
./mvnw flyway:migrate -Dflyway.url=jdbc:postgresql://localhost:5432/langrush -Dflyway.user=postgres -Dflyway.password=postgres
```
**`ddl-auto=validate` will fail fast if schema drifts.** `V2` is additive/non-destructive. 

## Run frontend

```bash
cd frontend
npm install        # not run by P01; node_modules already present in some checkouts
npm run dev        # http://localhost:3000
npm run typecheck  # tsc --noEmit
npm run lint       # eslint --max-warnings 0 (.eslintrc.cjs)
npm run test       # vitest run (game-core)
npm run build      # tsc && vite build
```
App is **solo, client-local in P01**; **not** wired to backend APIs yet; **results screen currently unreachable** (P00). 

## Run backend

```bash
cd backend
# Gradle
./gradlew clean build      # compile + test + bootJar
./gradlew test             # tests
./gradlew bootJar          # executable jar
./gradlew bootRun          # run (requires DB; no Firebase)

# Maven (still present; P01)
./mvnw test
./mvnw clean package
./mvnw clean package -DskipTests # build fat jar
./mvnw spring-boot:run           # requires DB + FIREBASE_PROJECT_ID + Firebase service account
```
**Backend builds; full app startup is NOT claimed without PostgreSQL. No Firebase.** Port `${SERVER_PORT:3030}`; API prefix `/api` (no `context-path`); health `GET /api/health` (`permitAll`, `{"status":"UP","service":"langrush-backend"}`); actuator `/actuator/health`,`/actuator/info`; **all other endpoints require Firebase auth** (`/api/admin/**` `ROLE_ADMIN`). 

## API communication

Frontend `lib/api.ts`: `api()`, `apiClient`, `ApiError`, `VITE_API_URL`, `setAuthTokenProvider`. **No endpoints called in P01.** Backend `GlobalExceptionHandler` → `application/problem+json`. `@Valid`. `CORS` `CORS_ALLOWED_ORIGINS`. 

## Docker (P01 does NOT re-verify; P00 found issues)

`docker/docker-compose.yml`. **P00 audit found broken `context` (`./frontend`,`./ai-pipeline`,`./backend`), wrong service-account mount, `EXPOSE 1010` vs 8080, `version: '3.8'`, frontend `npm run build` would fail. P01 did NOT fix compose.** Docker engine must be running. `cd docker && docker compose up`. **Do not claim `docker compose up` works.** 

## AI pipeline (not part of P01 verification)

`cd ai-pipeline && pip install -r requirements.txt && python -m src.generate ...`. **P00 verified `q.metadata` bug writes zero rows. Not fixed in P01.** Not run. 

## Prototype

`prototype/` tracked reference; not part of build. 

## Logging

Spring console `%d %-5level %logger{36}`; `com.langrush` `${LOG_LEVEL_COM_LANGRUSH:DEBUG}`; `org.springframework.security` `${LOG_LEVEL_SPRING_SECURITY:INFO}`; `GlobalExceptionHandler` logs unhandled at ERROR; no secrets logged. `management` actuator `health,info`. 

## Verification (run; do not claim success otherwise)

**P01 actually ran & passed:** `frontend npm run typecheck`, `npm run lint`, `npm run test` (9), `npm run build`; `backend ./mvnw test`, `./mvnw clean package`. See final report. 
**NOT claimed:** app runtime, live DB connect, Firebase, Docker, AI pipeline. 

**Stop after completing the foundation.**



