package com.langrush.service;

/** P07 level progression. Pure. XP -> level. Server-side. */
public final class LevelCalculator {

    private LevelCalculator() {}

    /** XP required to reach a given level (level 1 = 0). curve: 100 * level^2. */
    public static long xpForLevel(int level) {
        if (level <= 1) return 0;
        long l = level - 1;
        return 100 * l * l;
    }

    /** Current level for total XP (>=1). */
    public static int levelForXp(long xp) {
        if (xp <= 0) return 1;
        int level = 1;
        while (xpForLevel(level + 1) <= xp) level++;
        return level;
    }

    public static long xpToNextLevel(long xp) { return xpForLevel(levelForXp(xp) + 1) - xp; }
    public static long xpIntoLevel(long xp) { return xp - xpForLevel(levelForXp(xp)); }
}
