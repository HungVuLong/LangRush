package com.langrush.service;

import com.langrush.domain.MatchParticipant;

/** P06 synchronized per-player match state. */
public record MatchPlayer(
        java.util.UUID playerId,
        String username,
        int position,
        int correct,
        int incorrect,
        int checkpoint,
        boolean stunned,
        Long stunnedUntilMs,
        boolean connected,
        boolean finished,
        Integer rank,
        long lastSeenMs
) {
    public static MatchPlayer from(MatchParticipant p, int maxSteps, int totalCheckpoints, long nowMs) {
        int pos = p.getPosition() == null ? 0 : p.getPosition();
        boolean stunned = p.getStunnedUntil() != null && p.getStunnedUntil().toEpochMilli() > nowMs;
        int checkpoint = totalCheckpoints <= 0 ? 0 : Math.min(totalCheckpoints - 1, pos / Math.max(1, maxSteps / totalCheckpoints));
        boolean finished = pos >= maxSteps;
        return new MatchPlayer(
                p.getUser().getId(), p.getUser().getUsername(), pos,
                p.getCorrectCount() == null ? 0 : p.getCorrectCount(),
                p.getIncorrectCount() == null ? 0 : p.getIncorrectCount(),
                checkpoint, stunned, p.getStunnedUntil() == null ? null : p.getStunnedUntil().toEpochMilli(),
                p.getConnected() == null || p.getConnected(), finished, p.getFinalRank(),
                p.getLastSeen() == null ? 0 : p.getLastSeen().toEpochMilli());
    }
}
