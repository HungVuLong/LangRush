package com.langrush.controller;

import java.time.Instant;
import java.util.UUID;

public record MatchHistoryDTO(
        UUID matchId, String matchType, String status, Instant startedAt, Instant finishedAt,
        UUID winnerId, boolean winner, Integer position, Integer correctCount, Integer incorrectCount, Integer finalRank
) {}
