# LangRush — API (P01)

Base: `${server.port:3030}` + `/api`. **No `server.servlet.context-path`.** Content `application/json`. Errors `application/problem+json` (`ProblemDetail`, `@ControllerAdvice`). `@Valid`. Frontend base `VITE_API_URL` (`http://localhost:3030/api`) via `frontend/src/lib/api.ts`. **Party/realtime not implemented.**

## Auth
Stateless; `FirebaseTokenFilter` verifies `Authorization: Bearer <Firebase ID token>` (`firebase-admin`); `ROLE_USER`; `/api/health`,`/api/public/**` permitAll; `/api/admin/**` `ROLE_ADMIN`. **No user provisioning; no endpoint trusts client user id in new code; `FirebaseAuth` bean; requires `FIREBASE_PROJECT_ID` + service account.** **P00 known gaps (not fixed in P01): no `spring-boot-starter-oauth2-resource-server`, no Firebase token issued by frontend, no authorization on `MatchController`, `winner=caller`, no answer validation, `Vocabulary` exposure, `SRS` client `correct`.** 

## Health
`GET /api/health` → `200 {"status":"UP","service":"langrush-backend"}` (permitAll). Actuator `GET /actuator/health`, `GET /actuator/info`. 

## Endpoints (existing; not all verified at runtime; not expanded in P01)

### Vocabulary `GET /api/vocabulary` *(auth)*  [P00 known issues]
- `GET /api/vocabulary/random?difficulty=&category=&limit=10`
- `GET /api/vocabulary/{id}`
- `GET /api/vocabulary/categories`
Returns `Vocabulary` entity. **Known P00: exposes `english`,`context_sentence_en`,`romaji`, no option sanitization; no server question payload. Not fixed in P01.** 

### SRS `/api/srs` *(auth)*  [P00 known issues]
- `POST /api/srs/review` `{vocabularyId, correct}` → `{easeFactor,intervalDays,reviewsCount,nextReviewAt}` **`correct` client-asserted; not server-validated (P00).**
- `GET /api/srs/due`
- `GET /api/srs`
SM-2-ish `user_srs`. `@Valid @NotNull`. `BigDecimal` fixed. 

### Matches `/api/matches` *(auth)*  [P00 known issues]
- `POST /api/matches/solo`
- `POST /api/matches/party` `{participantIds}` `@Valid`
- `GET /api/matches/{matchId}`
- `GET /api/matches/{matchId}/participants`
- `PUT /api/matches/{matchId}/progress` `{position,correct,incorrect}` `@Valid @Min(0)` **client-authoritative (P00).**
- `POST /api/matches/{matchId}/finish` **`winner=caller`; no authorization (P00); no Firebase match-end sync.**
`Match.participants`; `MatchRepository` fixed; Flyway `V2`. 

## API client (frontend)
`api<T>(path,{token,body,...})`, `apiClient.get/post/put/delete`, `getHealth`, `ApiError`, `setAuthTokenProvider`. Single base; no duplicated endpoints; no feature calls wired in P01. 

**Stop after completing the foundation.**

