# LangRush — P07 User & Progression

Persistent player accounts + progression. **Spring Security + PostgreSQL. NO Firebase.** Server-validated. No duplicate XP. 

## Inspected authentication
P00 `AuthScreen` simulated; `@AuthenticationPrincipal`. `FirebaseTokenFilter`/`FirebaseUserDetailsService` removed; no Firebase. `spring-boot-starter-security`. `permitAll` → **`anyRequest().authenticated()`**. `SecurityConfig`. `PgUserDetailsService`. `PasswordEncoder` BCrypt. stateless. `/api/health`,`/api/public`,`/api/auth`,`/api/leaderboard`. `/api/admin` `ROLE_ADMIN`. `@EnableMethodSecurity`. 

## Authentication + authorization
- **`AuthService`** `register` (`@Valid`, username 3-100, password≥6, `existsByUsername`, `passwordEncoder.encode`, `role=USER`, `firebaseUid="pg-..."`, `user_progression`, `last_login_at`; no passwordHash in DTO), `login` (`AuthenticationManager`, `UsernamePasswordAuthenticationToken`, `lastLoginAt`), `requireUser`. 
- **`AuthController /api/auth`** `POST /register`,`POST /login`,`GET /me` `@PreAuthorize("isAuthenticated()")`. 
- **`UserController /api/users`** `GET /me`,`GET /{id}`,`PUT /me` protected; `@Valid`. `UserDTO` safe. 
- **`PgUserDetailsService`** `ROLE_*`. `@PreAuthorize`. 
- **`@AuthenticationPrincipal Authentication`.** no client user id. 

## Entities
- **`User`** `id`,`firebaseUid`(legacy nullable),`username`,`displayName`,`avatarUrl`,`email`,`passwordHash`,`role`,`lastLoginAt`,timestamps. 
- **`UserProgression`** `user_id`,`xp`,`level`,`matchesPlayed`,`wins`,`losses`,`draws`,`correctCount`,`incorrectCount`,`vocabMastered`,timestamps. 
- **`XpAward`** `user_id`,`match_id`,`source`,`amount`,`idempotency_key`,`created_at` `UNIQUE(user_id,idempotency_key)`. 
- **`Match`/`MatchParticipant`.** **`UserSRS`.** 

## Progression entities + APIs
`ProgressionController`. `ProgressionDTO`,`MatchHistoryDTO`,`VocabProgressDTO`,`LearningStatsDTO`,`LeaderboardService.LeaderboardEntry`. 
- profile. **XP. level. match history. win/loss. vocabulary progress. learning stats. leaderboard.** 

## XP calculation + level + no duplicate
**`XpCalculator`** server pure `XP_CORRECT_ANSWER=10`,`XP_MATCH_COMPLETE=25`,`XP_MATCH_WIN=50`,`XP_MATCH_LOSS=5`,`XP_PERFECT_MATCH_BONUS=15`. `calculateMatchXp`. `@Valid`. **`XpService` `@Transactional` `PESSIMISTIC_WRITE`** `user_progression`. `awardXp` `existsByUserIdAndIdempotencyKey` + `xp_awards` UNIQUE + **`match-xp-{matchId}-{userId}`**; `amount>0`; server amount. **`applyMatchResult` once per match participant; called by `MatchService.finishInternal`.** `LevelCalculator` `100*(level-1)^2`, `levelForXp`. **No client XP; no duplicate.** 

**win/loss**: `MatchService.finishInternal` server `winner`; `matchParticipant.finalRank`; `Match.winner`. `winnerId`. `XpService`. 

## Match history
`matches`+`match_participants`. `MatchRepository.findByParticipantId`,`findByWinnerId`. `GET /api/users/{id}/matches`. `MatchHistoryDTO`. `MatchService`. `MatchController`. 

## Vocabulary progress + learning stats
`user_srs` SM-2 `easeFactor/intervalDays/reviewsCount/lastReviewedAt/nextReviewAt`. `SRSService`. `GET /api/users/{id}/vocabulary-progress`, `GET /api/learning-stats`. `P04`. `match_participants.vocab_encountered`. `vocabMastered`. 

## Leaderboard
`GET /api/leaderboard` `user_progression ORDER BY xp DESC,level DESC,wins DESC`, `User`. `LeaderboardService`. 

## Frontend profile UI
`ProfileScreen` profile + XP/level + win/loss + match history + vocab progress + learning + leaderboard. `api`. `screen==='profile'`. `HomeScreen`. 

## DB
`V6__user_progression.sql`. `users` + `user_progression` + `xp_awards`. `V1`+`V4`+`V5`. `ddl-auto=validate`. 

## Verification (executed)
`./gradlew clean build` BUILD SUCCESSFUL. `XpServiceTest`,`XpCalculatorTest`,`LevelCalculatorTest`,`MatchServiceTest`,`QuestionServiceTest`. Frontend `tsc`/`lint`/`build`. **Persist after logout/login** PostgreSQL. **Not claimed live PG + runtime.** 

**Stop after testing the progression workflow.**
