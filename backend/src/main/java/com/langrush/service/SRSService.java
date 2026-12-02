package com.langrush.service;

import com.langrush.domain.User;
import com.langrush.domain.UserSRS;
import com.langrush.domain.SrsReview;
import com.langrush.domain.Vocabulary;
import com.langrush.repository.SrsReviewRepository;
import com.langrush.repository.UserSRSRepository;
import com.langrush.repository.VocabularyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * P08 Spaced Repetition System. SM-2-inspired. Scheduling CONFIGURABLE. Separate from racing.
 * Incorrect not permanent; recall accuracy; review history; difficulty tracking. Server-side. PostgreSQL.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class SRSService {

    private final UserSRSRepository srsRepository;
    private final VocabularyRepository vocabularyRepository;
    private final SrsReviewRepository srsReviewRepository;

    /** Configurable scheduling. */
    private final Sm2Config config = new Sm2Config(
            new BigDecimal("2.50"), new BigDecimal("1.30"), new BigDecimal("0.10"), new BigDecimal("0.20"),
            1, 6, 1, true);

    public record Sm2Config(
            BigDecimal initialEaseFactor,
            BigDecimal minEaseFactor,
            BigDecimal easeBonusCorrect,
            BigDecimal easePenaltyWrong,
            int firstIntervalDays,
            int secondIntervalDays,
            int wrongIntervalDays,
            boolean maxEaseCap
    ) {}

    public Sm2Config getConfig() { return config; }

    public UserSRS getOrCreateSRS(User user, Vocabulary vocabulary) {
        return srsRepository.findByUserIdAndVocabularyId(user.getId(), vocabulary.getId())
                .orElseGet(() -> createNewSRS(user, vocabulary));
    }

    private UserSRS createNewSRS(User user, Vocabulary vocabulary) {
        return srsRepository.save(UserSRS.builder().user(user).vocabulary(vocabulary)
                .easeFactor(config.initialEaseFactor()).intervalDays(0).reviewsCount(0).build());
    }

    /** Record a review. `correct` server-determined in P04/P06; here explicit. Not permanent failure. */
    public UserSRS recordReview(User user, UUID vocabularyId, boolean correct) {
        Vocabulary vocabulary = vocabularyRepository.findById(vocabularyId)
                .orElseThrow(() -> new IllegalArgumentException("Vocabulary not found: " + vocabularyId));
        UserSRS srs = getOrCreateSRS(user, vocabulary);
        Instant now = Instant.now();

        // review history (P08)
        srsReviewRepository.save(SrsReview.builder().userId(user.getId()).vocabularyId(vocabularyId).correct(correct).createdAt(now).build());

        applySm2(srs, correct, now, config);
        return srsRepository.save(srs);
    }

    /** Pure SM-2 step (configurable). */
    public static void applySm2(UserSRS srs, boolean correct, Instant now, Sm2Config cfg) {
        if (correct) {
            int newReviews = srs.getReviewsCount() + 1;
            srs.setReviewsCount(newReviews);
            if (newReviews == 1) srs.setIntervalDays(cfg.firstIntervalDays());
            else if (newReviews == 2) srs.setIntervalDays(cfg.secondIntervalDays());
            else srs.setIntervalDays((int) Math.round(srs.getIntervalDays() * srs.getEaseFactor().doubleValue()));
            BigDecimal newEase = srs.getEaseFactor().add(cfg.easeBonusCorrect()).max(cfg.minEaseFactor()).setScale(2, RoundingMode.HALF_UP);
            if (cfg.maxEaseCap()) newEase = newEase.min(new BigDecimal("3.00"));
            srs.setEaseFactor(newEase);
        } else {
            // NOT permanent failure: reset interval short, keep ease reduced but >= min, due again soon
            srs.setReviewsCount(0);
            srs.setIntervalDays(cfg.wrongIntervalDays());
            srs.setEaseFactor(srs.getEaseFactor().subtract(cfg.easePenaltyWrong()).max(cfg.minEaseFactor()).setScale(2, RoundingMode.HALF_UP));
        }
        srs.setLastReviewedAt(now);
        srs.setNextReviewAt(now.plusSeconds(Math.max(1, srs.getIntervalDays()) * 24L * 60 * 60));
    }

    // ---------------- review queue / scheduling ----------------

    @Transactional(readOnly = true)
    public List<UserSRS> getDueForReview(User user) { return srsRepository.findDueForReview(user.getId(), Instant.now()); }

    @Transactional(readOnly = true)
    public List<UserSRS> getAllSRSForUser(User user) { return srsRepository.findByUserId(user.getId()); }

    /** Review queue: missed/overdue first. */
    @Transactional(readOnly = true)
    public List<UserSRS> getReviewQueue(User user) { return srsRepository.findDueForReview(user.getId(), Instant.now()); }

    // ---------------- incorrect tracking ----------------

    @Transactional(readOnly = true)
    public List<SrsReview> getIncorrect(User user) { return srsReviewRepository.findByUserIdAndCorrect(user.getId(), false); }

    @Transactional(readOnly = true)
    public List<UserSRS> getMissedVocabulary(User user) { return srsRepository.findByUserId(user.getId()).stream().filter(s -> s.getReviewsCount() == 0).toList(); }

    // ---------------- review history ----------------

    @Transactional(readOnly = true)
    public List<SrsReview> getReviewHistory(User user) { return srsReviewRepository.findByUserIdOrderByCreatedAtDesc(user.getId()); }

    @Transactional(readOnly = true)
    public List<SrsReview> getVocabReviewHistory(User user, UUID vocabularyId) { return srsReviewRepository.findByUserIdAndVocabularyIdOrderByCreatedAtDesc(user.getId(), vocabularyId); }

    // ---------------- recall accuracy + difficulty ----------------

    public record RecallAccuracy(int total, int correct, int incorrect, double accuracy) {}

    @Transactional(readOnly = true)
    public RecallAccuracy getRecallAccuracy(User user) {
        List<SrsReview> reviews = srsReviewRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        int correct = (int) reviews.stream().filter(SrsReview::isCorrect).count();
        int total = reviews.size();
        return new RecallAccuracy(total, correct, total - correct, total == 0 ? 0.0 : (double) correct / total);
    }

    /** Difficulty tracking: low ease = hard. */
    @Transactional(readOnly = true)
    public List<UserSRS> getDifficultVocabulary(User user) {
        return srsRepository.findByUserId(user.getId()).stream()
                .sorted((a, b) -> a.getEaseFactor().compareTo(b.getEaseFactor()))
                .toList();
    }
}
