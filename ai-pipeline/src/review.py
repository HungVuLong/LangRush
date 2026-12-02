"""P09 content review workflow.

Generated -> PENDING_REVIEW -> human APPROVE/REJECT -> export approved -> PUBLISHED.
NEVER publish unvalidated content. NEVER trust generated translations automatically.
"""
from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timezone
from typing import List, Optional

import psycopg2
from psycopg2.extras import RealDictCursor

from .schema import GeneratedQuestion, ReviewStatus, detect_duplicates, normalize_key

logger = logging.getLogger(__name__)

REVIEW_TABLE = "content_reviews"


def _connect():
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=os.getenv("DB_PORT", "5432"),
        database=os.getenv("DB_NAME", "langrush"),
        user=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD", "postgres"),
        cursor_factory=RealDictCursor,
    )


def ensure_review_schema(conn) -> None:
    """Create review table (non-destructive). PG single source; no Firebase."""
    with conn.cursor() as cur:
        cur.execute(
            f"""
            CREATE TABLE IF NOT EXISTS {REVIEW_TABLE} (
                id SERIAL PRIMARY KEY,
                question_key VARCHAR(600) NOT NULL,
                question JSONB NOT NULL,
                review_status VARCHAR(20) NOT NULL DEFAULT 'PENDING_REVIEW',
                review_notes TEXT,
                approved_by VARCHAR(100),
                reviewed_at TIMESTAMP WITH TIME ZONE,
                created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (question_key)
            )
            """
        )
    conn.commit()


def submit_for_review(questions: List[GeneratedQuestion], conn=None) -> int:
    """Insert generated questions as PENDING_REVIEW. NOT published. Detect duplicates."""
    own = conn is None
    conn = conn or _connect()
    try:
        ensure_review_schema(conn)
        unique, duplicates = detect_duplicates(questions)
        if duplicates:
            logger.info("duplicate detection: skipped %d duplicate generated questions", len(duplicates))
        inserted = 0
        with conn.cursor() as cur:
            for q in unique:
                q = q.model_copy(update={"review_status": ReviewStatus.PENDING_REVIEW})
                key = "|".join([normalize_key(q.japanese), q.category, q.question_type])
                cur.execute(
                    f"INSERT INTO {REVIEW_TABLE} (question_key, question, review_status) VALUES (%s,%s,'PENDING_REVIEW') "
                    f"ON CONFLICT (question_key) DO NOTHING",
                    (key, json.dumps(q.model_dump(), default=str, ensure_ascii=False)),
                )
                inserted += cur.rowcount or 0
        conn.commit()
        logger.info("submitted %d questions for review (not published)", inserted)
        return inserted
    finally:
        if own:
            conn.close()


def list_pending(conn=None) -> List[dict]:
    own = conn is None
    conn = conn or _connect()
    try:
        ensure_review_schema(conn)
        with conn.cursor() as cur:
            cur.execute(f"SELECT * FROM {REVIEW_TABLE} WHERE review_status='PENDING_REVIEW' ORDER BY created_at DESC")
            return [dict(r) for r in cur.fetchall()]
    finally:
        if own:
            conn.close()


def review(question_key: str, approved: bool, reviewer: str, notes: Optional[str] = None, conn=None) -> bool:
    """Human approval. APPROVED or REJECTED. Approval is a prerequisite for export/publish."""
    own = conn is None
    conn = conn or _connect()
    try:
        status = "APPROVED" if approved else "REJECTED"
        with conn.cursor() as cur:
            cur.execute(
                f"UPDATE {REVIEW_TABLE} SET review_status=%s, review_notes=%s, approved_by=%s, reviewed_at=%s WHERE question_key=%s",
                (status, notes, reviewer, datetime.now(timezone.utc), question_key),
            )
            ok = (cur.rowcount or 0) > 0
        conn.commit()
        logger.info("review %s key=%s reviewer=%s", status, question_key, reviewer)
        return ok
    finally:
        if own:
            conn.close()


def export_approved(out_path: str, conn=None) -> int:
    """Export APPROVED questions to JSON. Never exports unapproved."""
    own = conn is None
    conn = conn or _connect()
    try:
        with conn.cursor() as cur:
            cur.execute(f"SELECT question FROM {REVIEW_TABLE} WHERE review_status='APPROVED' ORDER BY reviewed_at")
            rows = cur.fetchall()
        questions = [r["question"] for r in rows]
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(questions, f, ensure_ascii=False, indent=2, default=str)
        logger.info("exported %d approved questions -> %s", len(questions), out_path)
        return len(questions)
    finally:
        if own:
            conn.close()
