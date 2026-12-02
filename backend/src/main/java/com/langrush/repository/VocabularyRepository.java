package com.langrush.repository;

import com.langrush.domain.Vocabulary;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface VocabularyRepository extends JpaRepository<Vocabulary, UUID> {

    List<Vocabulary> findByCategoryAndDifficulty(String category, String difficulty);

    List<Vocabulary> findByDifficulty(String difficulty);

    @Query("SELECT v FROM Vocabulary v WHERE v.difficulty = :difficulty ORDER BY RANDOM()")
    List<Vocabulary> findRandomByDifficulty(@Param("difficulty") String difficulty, Pageable pageable);

    @Query("SELECT v FROM Vocabulary v WHERE v.category = :category AND v.difficulty = :difficulty ORDER BY RANDOM()")
    List<Vocabulary> findRandomByCategoryAndDifficulty(
            @Param("category") String category,
            @Param("difficulty") String difficulty,
            Pageable pageable
    );

    List<Vocabulary> findByCategory(String category);

    List<Vocabulary> findByLanguage(String language);

    @Query("SELECT v FROM Vocabulary v WHERE v.difficulty = :difficulty AND v.language = :language ORDER BY RANDOM()")
    List<Vocabulary> findRandomByDifficultyAndLanguage(
            @Param("difficulty") String difficulty, @Param("language") String language, Pageable pageable);

    @Query("SELECT v FROM Vocabulary v WHERE v.category = :category AND v.difficulty = :difficulty AND v.language = :language ORDER BY RANDOM()")
    List<Vocabulary> findRandomByCategoryAndDifficultyAndLanguage(
            @Param("category") String category, @Param("difficulty") String difficulty,
            @Param("language") String language, Pageable pageable);

    @Query("SELECT DISTINCT v.language FROM Vocabulary v")
    List<String> findDistinctLanguages();

    @Query("SELECT DISTINCT v.difficulty FROM Vocabulary v")
    List<String> findDistinctDifficulties();
}