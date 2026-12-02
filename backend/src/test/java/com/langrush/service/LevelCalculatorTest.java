package com.langrush.service;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class LevelCalculatorTest {
    @Test void curve() {
        assertThat(LevelCalculator.levelForXp(0)).isEqualTo(1);
        assertThat(LevelCalculator.levelForXp(99)).isEqualTo(1);
        assertThat(LevelCalculator.levelForXp(100)).isEqualTo(2);
        assertThat(LevelCalculator.levelForXp(400)).isEqualTo(3);
        assertThat(LevelCalculator.xpForLevel(1)).isEqualTo(0);
        assertThat(LevelCalculator.xpForLevel(2)).isEqualTo(100);
        assertThat(LevelCalculator.xpForLevel(3)).isEqualTo(400);
        assertThat(LevelCalculator.xpToNextLevel(150)).isEqualTo(250);
    }
}
