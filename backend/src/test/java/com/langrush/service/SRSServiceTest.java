package com.langrush.service;

import com.langrush.domain.User;
import com.langrush.domain.UserSRS;
import com.langrush.domain.Vocabulary;
import com.langrush.repository.SrsReviewRepository;
import com.langrush.repository.UserSRSRepository;
import com.langrush.repository.VocabularyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SRSServiceTest {

    @Mock UserSRSRepository srsRepository;
    @Mock VocabularyRepository vocabularyRepository;
    @Mock SrsReviewRepository srsReviewRepository;
    SRSService service;
    UUID vid = UUID.randomUUID();
    User user = User.builder().id(UUID.randomUUID()).username("a").build();
    Vocabulary vocab = Vocabulary.builder().id(vid).japanese("バグ").english("Bug").difficulty("easy").build();

    @BeforeEach void setup() {
        service = new SRSService(srsRepository, vocabularyRepository, srsReviewRepository);
        when(vocabularyRepository.findById(vid)).thenReturn(Optional.of(vocab));
        when(srsRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(srsReviewRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private UserSRS srs(int reviews, int interval, String ease) {
        return UserSRS.builder().user(user).vocabulary(vocab).reviewsCount(reviews).intervalDays(interval).easeFactor(new BigDecimal(ease)).build();
    }

    @Test void scheduling_algorithm_sm2_configurable() {
        UserSRS s = srs(0, 0, "2.50");
        SRSService.applySm2(s, true, Instant.now(), service.getConfig());
        assertThat(s.getReviewsCount()).isEqualTo(1);
        assertThat(s.getIntervalDays()).isEqualTo(service.getConfig().firstIntervalDays()); // 1
        assertThat(s.getNextReviewAt()).isNotNull();
        assertThat(s.getEaseFactor()).isEqualByComparingTo("2.60");

        s.setReviewsCount(1);
        SRSService.applySm2(s, true, Instant.now(), service.getConfig());
        assertThat(s.getReviewsCount()).isEqualTo(2);
        assertThat(s.getIntervalDays()).isEqualTo(service.getConfig().secondIntervalDays()); // 6

        s.setReviewsCount(2); s.setIntervalDays(6); s.setEaseFactor(new BigDecimal("2.50"));
        SRSService.applySm2(s, true, Instant.now(), service.getConfig());
        assertThat(s.getReviewsCount()).isEqualTo(3);
        assertThat(s.getIntervalDays()).isEqualTo(15); // round(6*2.5)
    }

    @Test void incorrectNotPermanent_and_difficulty() {
        UserSRS s = srs(3, 15, "2.80");
        SRSService.applySm2(s, false, Instant.now(), service.getConfig());
        assertThat(s.getReviewsCount()).isZero();       // reset, not permanent
        assertThat(s.getIntervalDays()).isEqualTo(1);   // short re-review
        assertThat(s.getEaseFactor()).isEqualByComparingTo("2.60"); // reduced but >= min 1.30
        assertThat(s.getEaseFactor()).isGreaterThan(new BigDecimal("1.30"));
        // min ease floor
        s.setEaseFactor(new BigDecimal("1.30"));
        SRSService.applySm2(s, false, Instant.now(), service.getConfig());
        assertThat(s.getEaseFactor()).isEqualByComparingTo("1.30");
    }

    @Test void recordReview_tracksHistory_and_queue_accuracy() {
        when(srsRepository.findByUserIdAndVocabularyId(user.getId(), vid)).thenReturn(Optional.of(srs(0, 0, "2.50")));
        service.recordReview(user, vid, false); // incorrect tracked
        verify(srsReviewRepository).save(argThat(r -> !r.isCorrect() && r.getVocabularyId().equals(vid)));
        verify(srsRepository).save(argThat(p -> p.getReviewsCount() == 0 && p.getIntervalDays() == 1));
        service.recordReview(user, vid, true);  // successful recall tracked
        verify(srsReviewRepository, atLeastOnce()).save(argThat(r -> r.isCorrect()));
    }

    @Test void configurableScheduling() {
        SRSService.Sm2Config custom = new SRSService.Sm2Config(new BigDecimal("2.00"), new BigDecimal("1.00"), new BigDecimal("0.05"), new BigDecimal("0.10"), 2, 4, 2, true);
        UserSRS s = srs(0, 0, "2.00");
        SRSService.applySm2(s, true, Instant.now(), custom);
        assertThat(s.getIntervalDays()).isEqualTo(2); // custom firstIntervalDays
        assertThat(s.getEaseFactor()).isEqualByComparingTo("2.05");
        SRSService.applySm2(s, false, Instant.now(), custom);
        assertThat(s.getIntervalDays()).isEqualTo(2); // custom wrongIntervalDays
    }
}
