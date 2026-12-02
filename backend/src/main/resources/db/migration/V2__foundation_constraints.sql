-- LangRush P01 foundation hardening
-- V2__foundation_constraints.sql
-- Safe additive migration; does not drop or rewrite existing data.

-- QuestionOption maps @CreationTimestamp created_at; schema originally omitted it.
ALTER TABLE question_options
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Prevent duplicate content (supports idempotent pipeline inserts / ON CONFLICT).
-- Non-destructive: fails loudly if duplicates already exist rather than deleting them.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_vocabulary_japanese_category_type'
    ) THEN
        ALTER TABLE vocabulary
            ADD CONSTRAINT uq_vocabulary_japanese_category_type
            UNIQUE (japanese, category, question_type);
    END IF;
END $$;

-- One participant row per user per match.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_match_participants_match_user'
    ) THEN
        ALTER TABLE match_participants
            ADD CONSTRAINT uq_match_participants_match_user
            UNIQUE (match_id, user_id);
    END IF;
END $$;

-- One SRS row per user per vocabulary is already enforced (uk_user_srs_user_vocab);
-- index already exists. Keep match status queryable.
CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status);
