package com.langrush.service;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

/** P06 player action. Server validates + applies. `idempotencyKey` prevents duplicate actions. */
public record MatchAction(
        @NotNull ActionType type,
        @NotBlank String idempotencyKey,
        String routeId,
        UUID questionId,
        UUID selectedOptionId,
        String payload
) {}
