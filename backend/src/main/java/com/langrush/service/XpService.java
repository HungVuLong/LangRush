package com.langrush.service;

import com.langrush.domain.Match;
import com.langrush.domain.MatchParticipant;
import com.langrush.domain.UserProgression;
import com.langrush.domain.XpAward;
import com.langrush.repository.UserProgressionRepository;
import com.langrush.repository.XpAwardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * P07 XP + progression. SERVER-SIDE only. No duplicate XP.
 * `@Transactional` + `PESSIMISTIC_WRITE` + `xp_awards UNIQUE(user_id,idempotency_key)` + idempotency checks.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class XpService {

    public static final String SRC_MATCH_WIN = "MATCH_WIN";
    public static final String SRC_MATCH_COMPLETE = "MATCH_COMPLETE";
    public static final String SRC_CORRECT_ANSWER = "CORRECT_ANSWER";

    private final UserProgressionRepository progressionRepository;
    private final XpAwardRepository xpAwardRepository;

    public UserProgression getOrCreate(UUID userId) {
        return progressionRepository.findByIdForUpdate(userId).orElseGet(() -> {
            UserProgression p = UserProgression.builder().userId(userId).build();
            return progressionRepository.save(p);
        });
    }

    /** Award XP once. Returns true if awarded, false if duplicate/no-op. Server computes amount. */
    public boolean awardXp(UUID userId, UUID matchId, String source, long amount, String idempotencyKey) {
        if (userId == null || idempotencyKey == null || idempotencyKey.isBlank() || amount <= 0) return false;
        if (xpAwardRepository.existsByUserIdAndIdempotencyKey(userId, idempotencyKey)) return false; // no duplicate XP
        UserProgression p = getOrCreate(userId);
        p.setXp(p.getXp() + amount);
        p.setLevel(LevelCalculator.levelForXp(p.getXp()));
        progressionRepository.save(p);
        xpAwardRepository.save(XpAward.builder().userId(userId).matchId(matchId).source(source).amount(amount)
                .idempotencyKey(idempotencyKey).build());
        return true;
    }

    /** Apply a finished match to progression. Called once per participant by trusted coordinator; idempotent per match. */
    public void applyMatchResult(Match match, List<MatchParticipant> participants, UUID winnerId) {
        if (match == null || participants == null) return;
        UUID matchId = match.getId();
        for (MatchParticipant part : participants) {
            if (part.getUser() == null) continue;
            UUID uid = part.getUser().getId();
            int correct = part.getCorrectCount() == null ? 0 : part.getCorrectCount();
            int incorrect = part.getIncorrectCount() == null ? 0 : part.getIncorrectCount();
            boolean winner = winnerId != null && winnerId.equals(uid);
            boolean drew = winnerId == null;

            // progression stats (not XP; XP awarded idempotently below)
            UserProgression p = getOrCreate(uid);
            p.setMatchesPlayed(p.getMatchesPlayed() + 1);
            if (winner) p.setWins(p.getWins() + 1);
            else if (drew) p.setDraws(p.getDraws() + 1);
            else p.setLosses(p.getLosses() + 1);
            p.setCorrectCount(p.getCorrectCount() + correct);
            p.setIncorrectCount(p.getIncorrectCount() + incorrect);
            progressionRepository.save(p);

            long matchXp = XpCalculator.calculateMatchXp(new XpCalculator.XpInputs(correct, incorrect, winner, true));
            awardXp(uid, matchId, winner ? SRC_MATCH_WIN : SRC_MATCH_COMPLETE, matchXp, "match-xp-" + matchId + "-" + uid);
        }
    }

    @Transactional(readOnly = true)
    public UserProgression progression(UUID userId) { return progressionRepository.findById(userId).orElse(null); }
}
