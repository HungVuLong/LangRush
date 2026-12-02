-- LangRush P07 user & progression — PostgreSQL. NO Firebase. (not deleting existing columns; firebase_uid left nullable/unused)
-- V6__user_progression.sql (additive, non-destructive)

-- User account extensions
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'USER';
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ALTER COLUMN firebase_uid DROP NOT NULL; -- Firebase removed; PostgreSQL auth

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- Progression
CREATE TABLE IF NOT EXISTS user_progression (
    user_id          UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    xp               BIGINT NOT NULL DEFAULT 0,
    level            INT NOT NULL DEFAULT 1,
    matches_played   INT NOT NULL DEFAULT 0,
    wins             INT NOT NULL DEFAULT 0,
    losses           INT NOT NULL DEFAULT 0,
    draws            INT NOT NULL DEFAULT 0,
    correct_count    INT NOT NULL DEFAULT 0,
    incorrect_count  INT NOT NULL DEFAULT 0,
    vocab_mastered   INT NOT NULL DEFAULT 0,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- XP awards (audit + no duplicate XP). Server-only.
CREATE TABLE IF NOT EXISTS xp_awards (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    match_id        UUID NULL,
    source          VARCHAR(40) NOT NULL,   -- MATCH_WIN|MATCH_COMPLETE|CORRECT_ANSWER|...
    amount          BIGINT NOT NULL CHECK (amount > 0),
    idempotency_key VARCHAR(255) NOT NULL,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_xp_awards_user ON xp_awards(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_xp_awards_match ON xp_awards(match_id);

CREATE INDEX IF NOT EXISTS idx_user_progression_xp ON user_progression(xp DESC, level DESC);
