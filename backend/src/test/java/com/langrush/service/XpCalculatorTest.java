package com.langrush.service;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class XpCalculatorTest {
    @Test void matchXp() {
        assertThat(XpCalculator.calculateMatchXp(new XpCalculator.XpInputs(0, 0, false, true)))
                .isEqualTo(XpCalculator.XP_MATCH_COMPLETE + XpCalculator.XP_MATCH_LOSS);
        assertThat(XpCalculator.calculateMatchXp(new XpCalculator.XpInputs(3, 1, true, true)))
                .isEqualTo(3 * XpCalculator.XP_CORRECT_ANSWER + XpCalculator.XP_MATCH_COMPLETE + XpCalculator.XP_MATCH_WIN);
        assertThat(XpCalculator.calculateMatchXp(new XpCalculator.XpInputs(2, 0, true, true)))
                .isEqualTo(2 * XpCalculator.XP_CORRECT_ANSWER + XpCalculator.XP_MATCH_COMPLETE + XpCalculator.XP_MATCH_WIN + XpCalculator.XP_PERFECT_MATCH_BONUS);
        assertThat(XpCalculator.calculateMatchXp(new XpCalculator.XpInputs(0, 5, false, false))).isEqualTo(0);
    }
}

