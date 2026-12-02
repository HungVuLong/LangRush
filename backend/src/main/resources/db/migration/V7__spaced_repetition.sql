-- LangRush P08 SRS — review history + scheduling. Separate from racing. Non-destructive.
CREATE TABLE IF NOT EXISTS srs_reviews (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL,
    vocabulary_id   UUID NOT NULL,
    correct         BOOLEAN NOT NULL,
    answer_given    VARCHAR(500),
    session_id      VARCHAR(255),
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_srs_reviews_user_vocab ON srs_reviews(user_id, vocabulary_id, created_at);
CREATE INDEX IF NOT EXISTS idx_srs_reviews_user ON srs_reviews(user_id, created_at);

-- scheduling config lives in app; user_srs persists per-user/per-vocab state.
