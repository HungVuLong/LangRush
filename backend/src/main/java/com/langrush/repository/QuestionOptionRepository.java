package com.langrush.repository;

import com.langrush.domain.QuestionOption;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface QuestionOptionRepository extends JpaRepository<QuestionOption, UUID> {

    List<QuestionOption> findByVocabularyIdOrderByOptionOrderAsc(UUID vocabularyId);

    Optional<QuestionOption> findByIdAndVocabularyId(UUID id, UUID vocabularyId);

    @Query("SELECT o FROM QuestionOption o WHERE o.vocabulary.id = :vocabularyId AND o.isCorrect = true")
    Optional<QuestionOption> findCorrectByVocabularyId(@Param("vocabularyId") UUID vocabularyId);
}
