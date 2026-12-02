package com.langrush.service;

/** P07 XP calculation. Pure + configurable. Server-side only; clients cannot set XP. */
public final class XpCalculator {

    private XpCalculator() {}

    // configurable rewards
    public static final long XP_CORRECT_ANSWER = 10;
    public static final long XP_MATCH_COMPLETE = 25;
    public static final long XP_MATCH_WIN = 50;
    public static final long XP_MATCH_LOSS = 5;
    public static final long XP_PERFECT_MATCH_BONUS = 15;

    public record XpInputs(int correct, int incorrect, boolean winner, boolean matchCompleted) {}

    public static long calculateMatchXp(XpInputs in) {
        if (in == null) return 0;
        long xp = Math.max(0, in.correct()) * XP_CORRECT_ANSWER;
        if (in.matchCompleted()) xp += XP_MATCH_COMPLETE;
        if (in.winner()) xp += XP_MATCH_WIN;
        else if (in.matchCompleted()) xp += XP_MATCH_LOSS;
        if (in.correct() > 0 && in.incorrect() == 0 && in.matchCompleted()) xp += XP_PERFECT_MATCH_BONUS;
        return xp;
    }

    public static long calculateCorrectXp(int correct) { return Math.max(0, correct) * XP_CORRECT_ANSWER; }
}
