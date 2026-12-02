package com.langrush.controller;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record VocabProgressDTO(
        UUID vocabularyId, String japanese, String english, BigDecimal easeFactor, int intervalDays, int reviewsCount, Instant lastReviewedAt, Instant nextReviewAt
) {}
