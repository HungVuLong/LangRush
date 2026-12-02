# LangRush — P04 Question System

Reusable language-learning question system. **Spring Boot + PostgreSQL.** DTOs. `@Valid`. **No correct answer before submission.** Difficulty + language filtering. Server-side answer validation. Explanations. No repeated questions within a match where practical. Seed data. Integrated with `game-core`.

## Models

### Persistence (JPA `domain`)
- **`Vocabulary`** (`vocabulary`): `id`, `japanese`, `romaji`, `english`, `category`, `difficulty`, `questionType` (`translation|image|sentence`), **`language`** (`ja` default; Flyway V3), **`explanation`** (post-answer; not pre-submission), `imageUrl`, `contextSentenceJp`, `contextSentenceEn`, `metadata`, timestamps. 
- **`QuestionOption`** (`question_options`; a.k.a. **answer option**): `id`, `vocabulary`, `optionText`, **`isCorrect`** (server-only), `optionOrder`, `createdAt`. **`isCorrect` NEVER serialized pre-submission.** 
- `QuestionOptionRepository`.

### `VocabularyRepository` (repository)
`findByLanguage`, `findRandomByDifficultyAndLanguage`, `findRandomByCategoryAndDifficultyAndLanguage`, `findDistinctLanguages`, `findDistinctDifficulties`, existing random/filter. 

### DTOs (`QuestionDTOs`, `controller`; validated)
- **`QuestionDTO`** `id`,`vocabulary`,`prompt`,`questionType`,`category`,`difficulty`,`tier`,`language`,`imageUrl`,`contextSentenceJp`,`options`. **No `correct`, no `english`, no `contextSentenceEn`, no `explanation`, no `isCorrect`.** `tier`==difficulty. 
- **`AnswerOptionDTO`** `id`,`text`,`order`. **No `isCorrect`.** 
- **`AnswerSubmission`** `@NotNull questionId`,`@NotNull selectedOptionId`,`matchId?`,`userId?`. `@Valid`. 
- **`AnswerResultDTO`** `questionId`,`correct`,`selectedOptionId`,`correctOptionId`,`explanation`,`vocabulary`,`english`,`contextSentenceEn`. **Correctness + answer + explanation revealed ONLY after validation.** 
- `QuestionFilter`. 

### `QuestionService` (`service`, `@Transactional`)
`findQuestion`, `listQuestions`, `randomQuestion`, `submitAnswer`, `languages`, `difficulties`. Controller→Service→Repository. `QuestionDTOs.toQuestionDTO`. 

## Question categories
- **EASY**: basic vocabulary; word translation; simple recognition. (`difficulty=easy`, `questionType=translation`; seed `vocabulary`/`it`.) 
- **MEDIUM**: image-based vocabulary; contextual vocabulary. (`difficulty=medium`, `questionType=image`; emoji `imageUrl`; seed.) 
- **HARD**: sentence translation; contextual meaning; grammar challenges; difficult distractors. (`difficulty=hard`, `questionType=sentence`; `contextSentenceJp`, 3 plausible distractors; seed.) 

`category` filter (`vocabulary|kanji|grammar|business|it`). `questionType` filter. 

## Difficulty filtering + language filtering
`GET /api/questions?difficulty=easy|medium|hard&language=ja&category=&limit=`. `GET /api/questions/random?difficulty=&language=&category=&exclude=`. `GET /api/questions/languages`, `/difficulties`. **`language`** (e.g. `ja`,`en`; default `ja`). (`Vocabulary.language`, Flyway V3.) `/api/vocabulary/...` mirrors + safe DTO. 

## Answer validation
`POST /api/questions/{id}/answer` `{questionId?, selectedOptionId, matchId?, userId?}`. **Server checks `question_options.is_correct`; `selectedOptionId` must belong to `questionId`.** `@Valid`. `GlobalExceptionHandler`→`ProblemDetail`. `NoSuchElement`→404; `IllegalArgument`→400. **Client never decides.** `SKILL`. 

## Explanations
`vocabulary.explanation`. Returned in `AnswerResultDTO` after submission. Not in `QuestionDTO`. 

## No repeated questions within a match (where practical)
`QuestionService.randomQuestion(..., exclude: Set<UUID>)`. `exclude` (comma-separated ids) skips already-seen; `match_participants.vocab_encountered`. Falls back to allowing repeats if pool exhausted. `QuestionController /random?exclude=`. 

## REST API (`QuestionController`, `/api/questions`, auth per `SecurityConfig`; P04 not re-securing)
- `GET /api/questions`
- `GET /api/questions/random`
- `GET /api/questions/{id}`
- `POST /api/questions/{id}/answer`
- `GET /api/questions/languages`
- `GET /api/questions/difficulties`
**`/api/vocabulary`** safe-DTO backed by `QuestionService`. 

## Integration with game engine (`frontend/src/game-core`)
`game-core.Question` (`id`,`vocab`,`prompt`,`options[4]`,`correct?`,`image?`,`tier`). `QuestionDTO`→`Question`. `tier`. **`correct` optional (P04 server-validated); `game-core.submitAnswer` `correctIndex=-1` when absent.** `presentQuestion` + `submitAnswer`. Route difficulty selects question tier; `QuestionService.randomQuestion(difficulty,language,exclude)`. `game-core` has no Phaser. **NOTE:** `game-core` `submitAnswer` uses `question.correct` when present; P04 authoritative validation is backend `QuestionService.submitAnswer`. P01 `useGameStore` client check is P00 debt; not removed in P04. 

## Seed data
Flyway **`V3__question_system.sql`**: `language`,`explanation`,`idx_vocabulary_language_difficulty`; seed IT-Japanese EASY/MEDIUM/HARD (`vocabulary`,`it`,`business`; `translation`/`image`/`sentence`; 4 options, 1 `is_correct`, contextual distractors; `ON CONFLICT DO NOTHING`, `WHERE NOT EXISTS`). 

## Tests (executed)
`QuestionServiceTest` (**7**): DTO no-leak, correct/wrong/foreign/unknown answer, difficulty+language, no-repeat. `mvn test` BUILD SUCCESS. Frontend unaffected (43). 

**Stop after testing the question workflow.**
