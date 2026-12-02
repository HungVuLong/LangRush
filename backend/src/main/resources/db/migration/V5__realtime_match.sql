-- LangRush P06 real-time multiplayer — PostgreSQL trusted coordinator. NO Firebase. NO client-authoritative state.
-- V5__realtime_match.sql (additive, non-destructive)

ALTER TABLE match_participants ADD COLUMN IF NOT EXISTS connected BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE match_participants ADD COLUMN IF NOT EXISTS stunned_until TIMESTAMP WITH TIME ZONE;
ALTER TABLE match_participants ADD COLUMN IF NOT EXISTS last_seen TIMESTAMP WITH TIME ZONE;
ALTER TABLE match_participants ADD COLUMN IF NOT EXISTS last_action_id VARCHAR(255);

CREATE TABLE IF NOT EXISTS match_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id        UUID NOT NULL,
    player_id       UUID NOT NULL,
    type            VARCHAR(40) NOT NULL,
    payload         JSONB,
    idempotency_key VARCHAR(255) NOT NULL,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (match_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_match_events_match ON match_events(match_id, created_at);

-- no Firebase; single source of truth = PostgreSQL.
