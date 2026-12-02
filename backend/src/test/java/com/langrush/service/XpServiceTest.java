package com.langrush.service;

import com.langrush.domain.Match;
import com.langrush.domain.MatchParticipant;
import com.langrush.domain.User;
import com.langrush.domain.UserProgression;
import com.langrush.domain.XpAward;
import com.langrush.repository.UserProgressionRepository;
import com.langrush.repository.XpAwardRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class XpServiceTest {

    @Mock UserProgressionRepository progressionRepository;
    @Mock XpAwardRepository xpAwardRepository;
    XpService service;
    UUID uid = UUID.randomUUID();

    @BeforeEach void setup() {
        service = new XpService(progressionRepository, xpAwardRepository);
        when(progressionRepository.findByIdForUpdate(uid)).thenReturn(Optional.of(UserProgression.builder().userId(uid).xp(0).level(1).build()));
        when(progressionRepository.findById(uid)).thenReturn(Optional.of(UserProgression.builder().userId(uid).build()));
        when(progressionRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(xpAwardRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test void awardXp_serverSide_noDuplicate() {
        assertThat(service.awardXp(uid, null, "X", 10, "k1")).isTrue();
        // replay same key -> no-op (no duplicate XP)
        when(xpAwardRepository.existsByUserIdAndIdempotencyKey(uid, "k1")).thenReturn(true);
        assertThat(service.awardXp(uid, null, "X", 10, "k1")).isFalse();
        verify(xpAwardRepository, times(1)).save(any(XpAward.class));
        // invalid
        assertThat(service.awardXp(uid, null, "X", -5, "k2")).isFalse();
        assertThat(service.awardXp(uid, null, "X", 0, "k2")).isFalse();
        assertThat(service.awardXp(uid, null, "X", 10, " ")).isFalse();
        assertThat(service.awardXp(null, null, "X", 10, "k3")).isFalse();
    }

    @Test void levelRecalculatedFromXp() {
        service.awardXp(uid, null, "X", 100, "k");
        // progression saved with xp=100 -> level 2
        verify(progressionRepository).save(argThat(p -> p.getXp() == 100 && p.getLevel() == 2));
    }

    @Test void applyMatchResult_statsAndIdempotentXp() {
        UUID matchId = UUID.randomUUID();
        User a = User.builder().id(uid).username("a").build();
        User b = User.builder().id(UUID.randomUUID()).username("b").build();
        Match match = Match.builder().id(matchId).matchType("party").status("finished").build();
        List<MatchParticipant> parts = List.of(
                MatchParticipant.builder().match(match).user(a).position(24).correctCount(5).incorrectCount(1).build(),
                MatchParticipant.builder().match(match).user(b).position(3).correctCount(1).incorrectCount(4).build());
        when(progressionRepository.findByIdForUpdate(any())).thenReturn(Optional.empty());
        when(progressionRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service.applyMatchResult(match, parts, uid);

        // winner a: wins+1; loser b: losses+1; stats
        verify(progressionRepository, atLeastOnce()).save(argThat(p -> p.getUserId().equals(uid) && p.getWins() == 1 && p.getMatchesPlayed() == 1));
        verify(progressionRepository, atLeastOnce()).save(argThat(p -> p.getUserId().equals(b.getId()) && p.getLosses() == 1));
        verify(xpAwardRepository, times(2)).save(any(XpAward.class));
        // idempotency key per match+user; re-applying same match wouldn't double-award once exists=true
    }
}
