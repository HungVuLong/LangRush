package com.langrush.repository;

import com.langrush.domain.SrsReview;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface SrsReviewRepository extends JpaRepository<SrsReview, UUID> {
    List<SrsReview> findByUserIdOrderByCreatedAtDesc(UUID userId);
    List<SrsReview> findByUserIdAndVocabularyIdOrderByCreatedAtDesc(UUID userId, UUID vocabularyId);
    long countByUserIdAndCorrect(UUID userId, boolean correct);
    List<SrsReview> findByUserIdAndCorrect(UUID userId, boolean correct);
}
