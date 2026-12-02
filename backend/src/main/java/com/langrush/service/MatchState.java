package com.langrush.service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** P06 synchronized match state (single source of truth = PostgreSQL). */
public record MatchState(
        UUID matchId,
        String matchType,
        MatchPhase phase,
        List<MatchPlayer> players,
        UUID winnerId,
        Instant finishedAt,
        long version
) {}
