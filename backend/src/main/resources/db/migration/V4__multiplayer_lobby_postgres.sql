-- LangRush P05 multiplayer lobby — PostgreSQL ONLY (Firebase removed).
-- V4__multiplayer_lobby_postgres.sql (additive, non-destructive)

CREATE TABLE IF NOT EXISTS rooms (
    code          VARCHAR(8) PRIMARY KEY,
    host_id       VARCHAR(255) NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'LOBBY',
    min_players   INT NOT NULL DEFAULT 2 CHECK (min_players >= 2),
    max_players   INT NOT NULL DEFAULT 8 CHECK (max_players >= 2 AND max_players <= 8),
    match_id      UUID NULL,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS room_players (
    room_code   VARCHAR(8) NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
    uid         VARCHAR(255) NOT NULL,
    name        VARCHAR(32) NOT NULL,
    ready       BOOLEAN NOT NULL DEFAULT FALSE,
    is_host     BOOLEAN NOT NULL DEFAULT FALSE,
    connected   BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (room_code, uid)
);

CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status);
CREATE INDEX IF NOT EXISTS idx_room_players_uid ON room_players(uid);

-- no Firebase; room state lives in PostgreSQL.
