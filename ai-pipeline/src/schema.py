"""P09 LangRush AI content generation — schemas.

Generation input schema + strict output validation. Reuses LangRush question schema (P04).
NEVER trust generated translations automatically; NEVER publish unvalidated content.
"""
from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

# ---------------------------------------------------------------------------
# enums (match backend / game-core)
# ---------------------------------------------------------------------------


class Difficulty(str, Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class Category(str, Enum):
    VOCABULARY = "vocabulary"
    KANJI = "kanji"
    GRAMMAR = "grammar"
    BUSINESS = "business"
    IT = "it"


class QuestionType(str, Enum):
    TRANSLATION = "translation"   # easy
    IMAGE = "image"               # medium
    SENTENCE = "sentence"         # hard


class ReviewStatus(str, Enum):
    DRAFT = "DRAFT"
    PENDING_REVIEW = "PENDING_REVIEW"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    PUBLISHED = "PUBLISHED"


# ---------------------------------------------------------------------------
# Generation input schema
# ---------------------------------------------------------------------------


class GenerationRequest(BaseModel):
    """Input schema for generation."""
    japanese: Optional[str] = None                 # seed word/sentence (optional)
    category: Category = Category.VOCABULARY
    difficulty: Difficulty = Difficulty.EASY
    question_type: Optional[QuestionType] = None
    count: int = Field(default=10, ge=1, le=200)
    language: str = "ja"
    source: Optional[str] = None                   # curriculum e.g. Minna no Nihongo
    provider: str = "openai"
    prompt_version: str = "v1"


# ---------------------------------------------------------------------------
# Generation metadata (logged)
# ---------------------------------------------------------------------------


class GenerationMetadata(BaseModel):
    provider: str = "openai"
    model: str = "unknown"
    prompt_version: str = "v1"
    prompt_tokens: Optional[int] = None
    completion_tokens: Optional[int] = None
    total_tokens: Optional[int] = None
    attempt: int = 1
    request_id: Optional[str] = None
    created_at: Optional[str] = None
    category: Optional[str] = None
    difficulty: Optional[str] = None
    count_requested: Optional[int] = None
    count_generated: Optional[int] = None
    count_valid: Optional[int] = None
    count_duplicate: Optional[int] = None
    source: Optional[str] = None
    extra: Dict[str, Any] = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# Generated question + answer option (output structure validation)
# ---------------------------------------------------------------------------


class AnswerOption(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    is_correct: bool = False
    order: int = Field(ge=0, le=3)


class GeneratedQuestion(BaseModel):
    """Strict output structure. Reuses LangRush `vocabulary` + `question_options`."""
    japanese: str = Field(min_length=1, max_length=200)
    romaji: Optional[str] = Field(default=None, max_length=200)
    english: str = Field(min_length=1, max_length=500)   # translation; NOT trusted automatically; needs review
    category: str
    difficulty: str
    question_type: str
    options: List[str] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    image_url: Optional[str] = None
    context_sentence_jp: Optional[str] = None
    context_sentence_en: Optional[str] = None
    explanation: Optional[str] = None
    language: str = "ja"
    # P00 bug fix: `metadata` IS a field now.
    metadata: Dict[str, Any] = Field(default_factory=dict)
    # P09 review workflow
    review_status: ReviewStatus = ReviewStatus.PENDING_REVIEW
    review_notes: Optional[str] = None

    @field_validator("difficulty")
    @classmethod
    def difficulty_valid(cls, v: str) -> str:
        if v not in {d.value for d in Difficulty}:
            raise ValueError(f"invalid difficulty {v}")
        return v

    @field_validator("question_type")
    @classmethod
    def qtype_valid(cls, v: str) -> str:
        if v not in {q.value for q in QuestionType}:
            raise ValueError(f"invalid question_type {v}")
        return v

    @field_validator("category")
    @classmethod
    def category_valid(cls, v: str) -> str:
        if v not in {c.value for c in Category}:
            raise ValueError(f"invalid category {v}")
        return v

    @field_validator("options")
    @classmethod
    def options_valid(cls, v: List[str]) -> List[str]:
        if len(v) != 4:
            raise ValueError("exactly 4 options")
        cleaned = [o.strip() for o in v]
        if any(not o for o in cleaned):
            raise ValueError("options cannot be empty")
        if len(set(o.lower() for o in cleaned)) != 4:
            raise ValueError("options must be distinct (3 plausible distractors + 1 correct)")
        return cleaned

    @model_validator(mode="after")
    def correct_option_ok(self) -> "GeneratedQuestion":
        correct = self.options[self.correct_index].strip()
        if not correct:
            raise ValueError("correct option cannot be empty")
        # correct option should differ from distractors (already distinct); translation not auto-trusted -> review
        return self

    def answer_options(self) -> List[AnswerOption]:
        return [AnswerOption(text=t, is_correct=(i == self.correct_index), order=i) for i, t in enumerate(self.options)]


# ---------------------------------------------------------------------------
# duplicate detection
# ---------------------------------------------------------------------------


def normalize_key(text: str) -> str:
    return "".join((text or "").split()).strip().lower()


def question_key(q: GeneratedQuestion) -> tuple:
    return (normalize_key(q.japanese), q.category, q.question_type)


def detect_duplicates(questions: List[GeneratedQuestion], seen: Optional[set] = None) -> tuple[List[GeneratedQuestion], List[GeneratedQuestion]]:
    """Return (unique, duplicates). `seen` keyset updated."""
    seen = seen if seen is not None else set()
    unique: List[GeneratedQuestion] = []
    duplicates: List[GeneratedQuestion] = []
    for q in questions:
        k = question_key(q)
        if k in seen:
            duplicates.append(q)
        else:
            seen.add(k)
            unique.append(q)
    return unique, duplicates
