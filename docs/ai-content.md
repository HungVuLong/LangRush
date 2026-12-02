# LangRush — P09 AI Content Generation

Controlled AI-assisted question generation. **Python + LLM API + existing LangRush schema.** **Never trust generated translations automatically. Never publish unvalidated content.** API keys env. Failures + rate limits. Metadata logged. **Human approval.** PostgreSQL; **no Firebase.** Runtime app never calls LLM (SKILL); pipeline is offline. 

## Technology
`ai-pipeline`. `src/generate.py`,`src/schema.py`,`src/review.py`. `psycopg2`. `pydantic>=2.5`. `tenacity`. `openai`,`anthropic`. `python-dotenv`. `python -m src.generate`. `Docker`. 

## Generation input schema
`GenerationRequest`. `japanese?`,`category`,`difficulty`,`question_type?`,`count`,`language`,`source`,`provider`,`prompt_version`. `Category`(`vocabulary|kanji|grammar|business|it`),`Difficulty`(`easy|medium|hard`),`QuestionType`(`translation|image|sentence`). 

## Output schema + validation
**`GeneratedQuestion`.** `japanese`,`romaji`,`english`,`category`,`difficulty`,`question_type`,`options[4]`,`correct_index`,`image_url?`,`context_sentence_jp?`,`context_sentence_en?`,`explanation?`,`language`,**`metadata` (P00 `q.metadata` fixed)**,`review_status`. `AnswerOption`. **Strict:** 4 distinct non-empty; 1 correct; valid enums; non-empty; `correct_index`; `@field_validator`,`@model_validator`. **Invalid rejected, not published.** `json_object` + `"questions"`. 

**Generated content types.** vocabulary questions; translation questions; contextual sentences; distractors (3 plausible); difficulty assigned; **grammar** hard; image `image_url`. 

## Content quality + human review
**Generated translations NOT trusted automatically.** `review_status=PENDING_REVIEW`. **`content_reviews`** `submit_for_review`. `list_pending`. `review(key,approved,reviewer,notes)`. `APPROVED`/`REJECTED`. **Only `APPROVED` exported + inserted.** `export_approved`. `PENDING`→`APPROVED`→`PUBLISHED`. 

**`Never publish unvalidated`** + **`never trust generated translations automatically`** + **`never publish unvalidated content`.** 

## Duplicate detection
`normalize_key`,`question_key(japanese,category,question_type)`,`detect_duplicates`,`UNIQUE`,`ON CONFLICT DO NOTHING`,`content_reviews UNIQUE(question_key)`. 

## Generation metadata
`GenerationMetadata`. `provider`,`model`,`prompt_version`,`prompt_tokens`,`completion_tokens`,`total_tokens`,`request_id`,`created_at`,`category`,`difficulty`,`count_requested`,`count_generated`,`count_valid`,`count_duplicate`,`source`,`attempt`. `logger`. `vocabulary.metadata`. 

## API keys + failure + rate limits
`OPENAI_API_KEY`,`ANTHROPIC_API_KEY` **env only**. `LLM_PROVIDER`. `ValueError` if missing. **`@retry stop_after_attempt(4) wait_exponential + retry_if_exception_type`** (incl rate limits); nothing published on failure; `_parse_response` validation; per-question DB try/rollback. 

## Export approved + integrate backend
`export_approved` JSON. `DatabaseWriter.write_questions(...require_approved=True)`. `vocabulary`+`question_options`. `ON CONFLICT`. `P04`/`P08`. `metadata`. `language`,`explanation`. `review`. 

## CLI modes
`python -m src.generate --mode generate|review|export|publish`. `--provider`,`--category`,`--difficulty`,`--count`,`--all`,`--source`,`--prompt-version`,`--export-path`. `LLM_PROVIDER`,`DEFAULT_COUNT`. 

## Tests (executed)
`ai-pipeline/tests` `unittest`. `python -m unittest discover -s tests`. `python -m py_compile`. `pydantic` installed. 

**Stop after verification.**
