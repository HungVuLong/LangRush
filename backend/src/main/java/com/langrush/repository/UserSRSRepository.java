package com.langrush.repository;

import com.langrush.domain.UserSRS;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserSRSRepository extends JpaRepository<UserSRS, UUID> {

    Optional<UserSRS> findByUserIdAndVocabularyId(UUID userId, UUID vocabularyId);

    List<UserSRS> findByUserId(UUID userId);

    @Query("SELECT s FROM UserSRS s WHERE s.user.id = :userId AND (s.nextReviewAt IS NULL OR s.nextReviewAt <= :now)")
    List<UserSRS> findDueForReview(@Param("userId") UUID userId, @Param("now") Instant now);

    @Query("SELECT s FROM UserSRS s WHERE s.user.id = :userId ORDER BY s.nextReviewAt ASC NULLS FIRST")
    Page<UserSRS> findByUserIdOrderByNextReview(@Param("userId") UUID userId, Pageable pageable);
}