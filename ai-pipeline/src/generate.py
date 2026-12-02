"""
LangRush AI Content Generation — P09 controlled pipeline.

Generate structured Japanese learning questions (LLM) -> STRICT validation -> duplicate detection
-> submit for HUMAN REVIEW (PENDING_REVIEW) -> approve/reject -> export approved -> insert approved into PostgreSQL.

NEVER trust generated translations automatically. NEVER publish unvalidated content.
API keys in env. API failures + rate limits handled. Generation metadata logged. NO Firebase; PostgreSQL only.
"""
from __future__ import annotations

import os
import json
import logging
from typing import List, Optional

import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
from tqdm import tqdm

from .schema import (
    Category, Difficulty, QuestionType, ReviewStatus, GeneratedQuestion, GenerationRequest,
    GenerationMetadata, detect_duplicates, normalize_key,
)
from .review import submit_for_review, export_approved, list_pending, review

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# LLM provider + rate-limit/failure handling
# ---------------------------------------------------------------------------

class ContentGenerator:
    def __init__(self, provider: str = "openai", model: Optional[str] = None, prompt_version: str = "v1"):
        self.provider = provider
        self.prompt_version = prompt_version
        self.model = model or os.getenv("LANGRUSH_MODEL") or ("gpt-4o-mini" if provider == "openai" else "claude-3-5-sonnet-20241022")
        self.client = self._init_client()

    def _init_client(self):
        if self.provider == "openai":
            from openai import OpenAI
            api_key = os.getenv("OPENAI_API_KEY")
            if not api_key:
                raise ValueError("OPENAI_API_KEY must be set in environment")
            return OpenAI(api_key=api_key)
        if self.provider == "anthropic":
            import anthropic
            api_key = os.getenv("ANTHROPIC_API_KEY")
            if not api_key:
                raise ValueError("ANTHROPIC_API_KEY must be set in environment")
            return anthropic.Anthropic(api_key=api_key)
        raise ValueError(f"Unknown provider: {self.provider}")

    def generate_vocabulary_batch(
        self, category: Category, difficulty: Difficulty, count: int = 10,
        source: Optional[str] = None, seed: Optional[str] = None,
    ) -> List[GeneratedQuestion]:
        req = GenerationRequest(japanese=seed, category=category, difficulty=difficulty, count=count,
                                source=source, provider=self.provider, prompt_version=self.prompt_version)
        prompt = self._build_prompt(req)
        response, meta = self._call_llm(prompt, req)
        questions = self._parse_response(response, req, meta)
        return questions

    # Retry on transient + RATE LIMIT errors; exponential backoff. Failures don't publish anything.
    @retry(stop=stop_after_attempt(4), wait=wait_exponential(multiplier=1, min=2, max=30),
           retry=retry_if_exception_type(Exception))
    def _call_llm(self, prompt: str, req: GenerationRequest) -> tuple[str, GenerationMetadata]:
        meta = GenerationMetadata(provider=self.provider, model=self.model, prompt_version=self.prompt_version,
                                  category=req.category.value, difficulty=req.difficulty.value,
                                  count_requested=req.count, source=req.source)
        try:
            if self.provider == "openai":
                response = self.client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": "You are a Japanese language expert. Output ONLY valid JSON."},
                        {"role": "user", "content": prompt},
                    ],
                    temperature=0.7, max_tokens=4000, response_format={"type": "json_object"},
                )
                text = response.choices[0].message.content
                usage = getattr(response, "usage", None)
                meta.prompt_tokens = getattr(usage, "prompt_tokens", None)
                meta.completion_tokens = getattr(usage, "completion_tokens", None)
                meta.total_tokens = getattr(usage, "total_tokens", None)
                meta.request_id = getattr(response, "id", None)
                return text, meta
            # anthropic
            response = self.client.messages.create(model=self.model, max_tokens=4000, temperature=0.7,
                                                   messages=[{"role": "user", "content": prompt}])
            meta.prompt_tokens = getattr(getattr(response, "usage", None), "input_tokens", None)
            meta.completion_tokens = getattr(getattr(response, "usage", None), "output_tokens", None)
            return response.content[0].text, meta
        except Exception as e:
            logger.error("LLM call failed (will retry; nothing published): %s", e)
            raise

    def _build_prompt(self, req: GenerationRequest) -> str:
        difficulty_instructions = {
            Difficulty.EASY: "Basic vocabulary translation (single word to English). Simple, common words. question_type=translation.",
            Difficulty.MEDIUM: "Image-based vocabulary recognition. Provide emoji as image placeholder. question_type=image.",
            Difficulty.HARD: "Full sentence translation with contextual distractors + grammar. question_type=sentence.",
        }
        category_contexts = {
            Category.VOCABULARY: "General everyday Japanese vocabulary",
            Category.KANJI: "Kanji compounds and readings",
            Category.GRAMMAR: "Grammar patterns and structures (Minna no Nihongo style)",
            Category.BUSINESS: "Business Japanese (keigo, formal expressions)",
            Category.IT: "IT/Technical Japanese terminology",
        }
        seed = f"\nSeed: {req.japanese}" if req.japanese else ""
        source = f"\nSource curriculum: {req.source}" if req.source else ""
        return f"""Generate {req.count} Japanese language learning questions for LangRush.

Category: {req.category.value} - {category_contexts[req.category]}
Difficulty: {req.difficulty.value} - {difficulty_instructions[req.difficulty]}{seed}{source}

For each question provide EXACTLY 4 multiple choice options (1 correct + 3 PLAUSIBLE distractors; distinct; not trivially removable):
japanese, romaji, english, category, difficulty, question_type, options[4], correct_index(0-3), image_url?, context_sentence_jp?, context_sentence_en?, explanation?

Return a JSON OBJECT with a "questions" array. No extra text. Correctness will NOT be trusted; output will be human-reviewed."""

    def _parse_response(self, response: str, req: GenerationRequest, meta: GenerationMetadata) -> List[GeneratedQuestion]:
        try:
            data = json.loads(response)
            if isinstance(data, dict) and "questions" in data:
                data = data["questions"]
            if isinstance(data, dict):
                data = [data]
            raw = list(data or [])
        except Exception as e:
            logger.error("Failed to parse LLM JSON: %s", e)
            raise
        questions: List[GeneratedQuestion] = []
        for item in raw:
            if not isinstance(item, dict):
                logger.warning("skipping non-object generated item")
                continue
            item = dict(item)
            item["category"] = req.category.value
            item["difficulty"] = req.difficulty.value
            item.setdefault("question_type", _default_qtype(req.difficulty).value)
            item.setdefault("language", req.language if hasattr(req, "language") else "ja")
            item["review_status"] = ReviewStatus.PENDING_REVIEW.value
            try:
                q = GeneratedQuestion(**item)  # STRICT structure validation
                questions.append(q)
            except Exception as e:
                logger.warning("rejecting invalid generated question: %s", e)  # never publish unvalidated
        # duplicate detection
        unique, duplicates = detect_duplicates(questions)
        meta.count_generated = len(raw)
        meta.count_valid = len(unique)
        meta.count_duplicate = len(duplicates)
        logger.info("GENERATION METADATA %s", json.dumps(meta.model_dump(), default=str))  # log metadata
        return unique


def _default_qtype(difficulty: Difficulty) -> QuestionType:
    return {Difficulty.EASY: QuestionType.TRANSLATION, Difficulty.MEDIUM: QuestionType.IMAGE, Difficulty.HARD: QuestionType.SENTENCE}[difficulty]


# ---------------------------------------------------------------------------
# PostgreSQL: insert ONLY approved + validated. No Firebase.
# ---------------------------------------------------------------------------

class DatabaseWriter:
    def __init__(self):
        self.conn = self._connect()

    def _connect(self):
        return psycopg2.connect(
            host=os.getenv("DB_HOST", "localhost"), port=os.getenv("DB_PORT", "5432"),
            database=os.getenv("DB_NAME", "langrush"), user=os.getenv("DB_USER", "postgres"),
            password=os.getenv("DB_PASSWORD", "postgres"), cursor_factory=RealDictCursor,
        )

    def write_questions(self, questions: List[GeneratedQuestion], require_approved: bool = True) -> int:
        """Insert approved+validated questions. `require_approved` default True -> never publish unvalidated."""
        written = 0
        with self.conn.cursor() as cur:
            for q in tqdm(questions, desc="Writing approved to PostgreSQL"):
                try:
                    if require_approved and q.review_status != ReviewStatus.APPROVED:
                        logger.warning("skipping unapproved question (review required): %s", q.japanese)
                        continue
                    cur.execute(
                        """INSERT INTO vocabulary
                           (japanese, romaji, english, category, difficulty, question_type, image_url,
                            context_sentence_jp, context_sentence_en, explanation, language, metadata)
                           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                           ON CONFLICT (japanese, category, question_type) DO NOTHING RETURNING id""",
                        (q.japanese, q.romaji, q.english, q.category, q.difficulty, q.question_type,
                         q.image_url, q.context_sentence_jp, q.context_sentence_en, q.explanation,
                         q.language, json.dumps(q.metadata, default=str, ensure_ascii=False)),  # P00 `q.metadata` fixed
                    )
                    result = cur.fetchone()
                    if result:
                        vocab_id = result["id"]
                        for i, option_text in enumerate(q.options):
                            cur.execute(
                                """INSERT INTO question_options (vocabulary_id, option_text, is_correct, option_order)
                                   VALUES (%s,%s,%s,%s)""",
                                (vocab_id, option_text, i == q.correct_index, i),
                            )
                        written += 1
                    self.conn.commit()
                except Exception as e:
                    logger.error("Failed to write question: %s", e)
                    self.conn.rollback()
        return written

    def close(self):
        self.conn.close()


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main():
    import argparse

    parser = argparse.ArgumentParser(description="LangRush AI Content Pipeline (P09)")
    parser.add_argument("--provider", choices=["openai", "anthropic"], default=os.getenv("LLM_PROVIDER", "openai"))
    parser.add_argument("--category", choices=[c.value for c in Category], default="vocabulary")
    parser.add_argument("--difficulty", choices=[d.value for d in Difficulty], default="easy")
    parser.add_argument("--count", type=int, default=int(os.getenv("DEFAULT_COUNT", "10")))
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--source", default=None)
    parser.add_argument("--prompt-version", default="v1")
    parser.add_argument("--mode", choices=["generate", "review", "export", "publish"], default="generate",
                        help="generate->PENDING_REVIEW; review=list; export approved json; publish approved->PG")
    parser.add_argument("--export-path", default="approved_questions.json")
    args = parser.parse_args()

    if args.mode == "review":
        for item in list_pending():
            print(json.dumps({"question_key": item["question_key"], "review_status": item["review_status"]}, ensure_ascii=False))
        return
    if args.mode == "export":
        export_approved(args.export_path); return

    generator = ContentGenerator(provider=args.provider, prompt_version=args.prompt_version)

    if args.mode == "publish":
        # publish only APPROVED from review store
        own_writer = DatabaseWriter()
        try:
            # re-read approved from review store + insert (see review.export; use export then insert path)
            import tempfile
            with tempfile.NamedTemporaryFile("w+", suffix=".json", delete=False, encoding="utf-8") as tmp:
                tmp_path = tmp.name
            n = export_approved(tmp_path)
            with open(tmp_path, encoding="utf-8") as f:
                approved = [GeneratedQuestion(**{**item, "review_status": "APPROVED"}) for item in json.load(f)]
            written = own_writer.write_questions(approved, require_approved=True)
            logger.info("published %d approved questions to PostgreSQL (reviewed=%d)", written, n)
        finally:
            own_writer.close()
        return

    # mode == generate : produce -> validate -> submit for review (NOT published)
    combinations = [(c, d) for c in Category for d in Difficulty] if args.all else [(Category(args.category), Difficulty(args.difficulty))]
    total = 0
    for category, difficulty in combinations:
        logger.info("Generating %s questions for %s/%s", args.count, category.value, difficulty.value)
        try:
            questions = generator.generate_vocabulary_batch(category, difficulty, args.count, source=args.source)
        except Exception as e:
            logger.error("generation failed (nothing submitted): %s", e)
            continue
        total += submit_for_review(questions)  # PENDING_REVIEW; human approval required
    logger.info("Submitted %d generated questions for REVIEW (not published)", total)


if __name__ == "__main__":
    main()
