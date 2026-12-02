# LangRush — P08 Spaced Repetition System

SRS to improve vocabulary retention. **Separate from racing.** PostgreSQL. SM-2-inspired + simple Leitner-like resetting; **scheduling algorithm configurable.** Backend `SRSService` + `user_srs` + `srs_reviews` + `SRSController`; frontend `game-core/srs.ts` + `ReviewScreen`. 

## Conflict note
P05 "no SRS" applied to the lobby/P02/P03 prototype only. **P07 already uses `user_srs`/`SRSService`; P08 builds SRS.** Keep review separate from racing. 

## Vocabulary learning models
- **`Vocabulary`.** `User`. 
- **`UserSRS`** `user_srs`: `user_id`,`vocabulary_id`,`easeFactor`(2.50/min1.30),`intervalDays`,`reviewsCount`,`lastReviewedAt`,`nextReviewAt`,`UNIQUE(user,vocabulary)`. 
- **`SrsReview`** `srs_reviews` `V7`: `user_id`,`vocabulary_id`,`correct`,`answer_given`,`session_id`,`created_at`. **review history.** 
- **`game-core.SRSCard`** `questionId`,`interval`,`easeFactor`,`dueAfterRun`,`lapses`,`successes`; `SRSState`. 

## Review scheduling (algorithm + limitations)
**SM-2-inspired (not full SM-2).** Backend `SRSService.applySm2` + **`Sm2Config`** (`initialEaseFactor=2.50`,`minEaseFactor=1.30`,`easeBonusCorrect=+0.10`,`easePenaltyWrong=-0.20`,`firstIntervalDays=1`,`secondIntervalDays=6`,`wrongIntervalDays=1`,`maxEaseCap=3.00`, interval `*ease`, `nextReviewAt=now+interval`). 
**Correct:** `reviews++`, 1→`first`,2→`second`,3+→`interval*ease`, `ease+0.10`. **Wrong:** `reviews=0`,`interval=wrong`, `ease-0.20`, floor `min`, due soon. **Not permanent failure.** `getDueForReview` `nextReviewAt<=now or null`. 

**Limitations:** simplified ease; no full SM-2 quality grades (0-5); no SM-2 `q`; not Anki FSRS; intervals days (not minutes); no offline-first merge; no `match`-weighted scheduling; `game-core` separate run-based SM-2-inspired (`langrush_srs_v1`, no `localStorage` adapter injection despite doc; **P00 known**); **`SRSController.recordReview` `correct`** still accepts server-side flag but P04/P06 validate answers; backend `user_srs` + `game-core` not merged. 

## Tracking
- **Incorrect** `SrsReview.correct=false`, `getIncorrect`, `getMissedVocabulary`, `reviewsCount=0`. 
- **Successful recall** `correct=true`, `successes`. 
- **Recall accuracy** `SRSService.getRecallAccuracy` total/correct/incorrect/accuracy; `GET /api/srs/accuracy`. 
- **Review history** `srs_reviews`, `getReviewHistory`,`getVocabReviewHistory`,`GET /api/srs/history`. 
- **Difficulty** `difficulty`,`easeFactor`,`getDifficultVocabulary`,`GET /api/srs/difficult`,`GET /api/users/{id}/vocabulary-progress`. 

## Review queue + sessions
`getDueForReview`,`getReviewQueue`,`GET /api/srs/due`,`/api/srs/queue`. **`POST /api/srs/review` + `/review-session`** `@Valid @NotNull vocabularyId`,`correct`,`@AuthenticationPrincipal`. `review` once; `recordReview`. `ReviewScreen`. `P04` `QuestionService`. 

## Review APIs
`SRSController /api/srs`: `POST /review`,`/review-session`; `GET /due`,`/queue`,`/`,`/history`,`/incorrect`,`/accuracy`,`/difficult`. `@Valid`. protected. `SRSService`. Controller→Service→Repository. 

## Integration with question system + racing
`P04` `QuestionService`. `P08` records reviews; `P07` `user_srs` progress; `game-core.srs`. **`game-core` `recordCorrect/recordWrong`,`buildRunQueues`,`pickWeighted`,`cardWeight`** for racing question selection; **`P02/P03/P06` not coupled to SRS scheduling.** P05/P02 `no SRS` historical. **P06 `MatchService` currently does NOT call `SRSService` on answer** (separate; known); can call `SRSService.recordReview` in P06 later. 

## `game-core` (frontend, separate, pure)
`srs.ts` `recordCorrect`,`recordWrong`,`updateCardCorrect`,`updateCardWrong`,`getCard`,`cardWeight`,`pickWeighted`,`buildRunQueues`,`loadSRSState`,`saveSRSState`,`loadRunCount`,`saveRunCount`. no React/Phaser. 

## Frontend review interface
`ReviewScreen`. `api`. `/api/srs/*`. `screen==='review'`. `HomeScreen`. `P07 profile`. 

## DB
`user_srs` `V1`; `srs_reviews` `V7`. `ddl-auto=validate`. 

## Tests (executed)
`SRSServiceTest`. `gradlew clean build`. `game-core` Vitest. 

**Stop after verification.**
