package com.langrush.controller;

import java.util.UUID;

public record ProgressionDTO(
        UUID userId, long xp, int level, long xpForCurrentLevel, long xpToNextLevel,
        int matchesPlayed, int wins, int losses, int draws, int correctCount, int incorrectCount, int vocabMastered, int winRate
) {}
