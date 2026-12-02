package com.langrush.service;

import com.langrush.controller.QuestionDTOs;
import com.langrush.domain.QuestionOption;
import com.langrush.domain.Vocabulary;
import com.langrush.repository.MatchParticipantRepository;
import com.langrush.repository.QuestionOptionRepository;
import com.langrush.repository.VocabularyRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Question system service. Server-side. Returns safe DTOs; validates answers.
 * Difficulty + language filtering; avoids repeated questions within a match (exclude list).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class QuestionService {

    public static final String DEFAULT_LANGUAGE = "ja";
    public static final List<String> DIFFICULTIES = List.of("easy", "medium", "hard");

    private final VocabularyRepository vocabularyRepository;
    private final QuestionOptionRepository questionOptionRepository;
    private final MatchParticipantRepository matchParticipantRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // ------------------------------------------------------------- queries

    @Transactional(readOnly = true)
    public Optional<QuestionDTOs.QuestionDTO> findQuestion(UUID id) {
        return vocabularyRepository.findById(id)
                .map(v -> QuestionDTOs.toQuestionDTO(v, optionsFor(v.getId())));
    }

    @Transactional(readOnly = true)
    public List<QuestionDTOs.QuestionDTO> listQuestions(String difficulty, String category, String language, int limit) {
        List<Vocabulary> vs = filter(difficulty, category, language, null, limit);
        return vs.stream().map(v -> QuestionDTOs.toQuestionDTO(v, optionsFor(v.getId()))).toList();
    }

    /** Random question for a route difficulty + language; `exclude` avoids repeats (e.g. within a match). */
    @Transactional(readOnly = true)
    public Optional<QuestionDTOs.QuestionDTO> randomQuestion(String difficulty, String language, String category, Set<UUID> exclude) {
        String diff = difficulty == null || difficulty.isBlank() ? "easy" : difficulty.toLowerCase();
        String lang = language == null || language.isBlank() ? DEFAULT_LANGUAGE : language;
        List<Vocabulary> pool = filter(diff, category, lang, exclude, 200);
        if (pool.isEmpty()) {
            // fall back to language-agnostic pool before giving up
            pool = filter(diff, category, null, exclude, 200);
        }
        if (pool.isEmpty() && exclude != null && !exclude.isEmpty()) {
            // no non-repeated questions left; allow repeats rather than fail
            pool = filter(diff, category, lang, null, 200);
            if (pool.isEmpty()) pool = filter(diff, category, null, null, 200);
        }
        if (pool.isEmpty()) return Optional.empty();
        Vocabulary v = pool.get(new java.security.SecureRandom().nextInt(pool.size()));
        return Optional.of(QuestionDTOs.toQuestionDTO(v, optionsFor(v.getId())));
    }

    @Transactional(readOnly = true)
    public List<String> languages() { return vocabularyRepository.findDistinctLanguages(); }

    @Transactional(readOnly = true)
    public List<String> difficulties() { return vocabularyRepository.findDistinctDifficulties(); }

    // ------------------------------------------------------------- answers

    /** Server-side answer validation. Correctness + explanation revealed ONLY after submission. */
    @Transactional
    public QuestionDTOs.AnswerResultDTO submitAnswer(QuestionDTOs.AnswerSubmission submission) {
        Vocabulary v = vocabularyRepository.findById(submission.questionId())
                .orElseThrow(() -> new NoSuchElementException("Question not found: " + submission.questionId()));

        QuestionOption selected = questionOptionRepository.findByIdAndVocabularyId(submission.selectedOptionId(), v.getId())
                .orElseThrow(() -> new IllegalArgumentException("Option does not belong to question"));

        QuestionOption correct = questionOptionRepository.findCorrectByVocabularyId(v.getId())
                .orElseThrow(() -> new IllegalStateException("Question has no correct option"));

        boolean isCorrect = Boolean.TRUE.equals(selected.getIsCorrect());

        // Track vocab seen in this match for no-repeat question selection (match_participants.vocab_encountered).
        recordVocabEncountered(submission, v.getJapanese());

        return new QuestionDTOs.AnswerResultDTO(
                v.getId(),
                isCorrect,
                selected.getId(),
                correct.getId(),
                v.getExplanation(),
                v.getJapanese(),
                v.getEnglish(),
                v.getContextSentenceEn()
        );
    }

    private void recordVocabEncountered(QuestionDTOs.AnswerSubmission submission, String japanese) {
        if (submission == null || submission.matchId() == null || submission.userId() == null || japanese == null) return;
        matchParticipantRepository.findByMatchIdAndUserId(submission.matchId(), submission.userId()).ifPresent(p -> {
            try {
                List<String> seen = new ArrayList<>();
                String raw = p.getVocabEncountered();
                if (raw != null && !raw.isBlank()) {
                    seen.addAll(objectMapper.readValue(raw, objectMapper.getTypeFactory().constructCollectionType(List.class, String.class)));
                }
                if (!seen.contains(japanese)) seen.add(japanese);
                p.setVocabEncountered(objectMapper.writeValueAsString(seen));
                matchParticipantRepository.save(p);
            } catch (Exception ignored) {
                // never let telemetry break answer validation
            }
        });
    }

    // ------------------------------------------------------------- internals

    private List<QuestionOption> optionsFor(UUID vocabularyId) {
        return questionOptionRepository.findByVocabularyIdOrderByOptionOrderAsc(vocabularyId);
    }

    private List<Vocabulary> filter(String difficulty, String category, String language, Set<UUID> exclude, int limit) {
        String diff = difficulty == null || difficulty.isBlank() ? null : difficulty.toLowerCase();
        Pageable pageable = PageRequest.of(0, Math.max(1, Math.min(500, limit)));
        List<Vocabulary> base;
        if (diff == null) {
            base = vocabularyRepository.findAll();
        } else if (category != null && !category.isBlank()) {
            base = language == null
                    ? vocabularyRepository.findByCategoryAndDifficulty(category, diff)
                    : vocabularyRepository.findRandomByCategoryAndDifficultyAndLanguage(category, diff, language, pageable);
        } else if (language == null) {
            base = vocabularyRepository.findByDifficulty(diff);
        } else {
            base = vocabularyRepository.findRandomByDifficultyAndLanguage(diff, language, pageable);
        }

        List<Vocabulary> result = new ArrayList<>(base);
        if (diff != null) result.removeIf(v -> v.getDifficulty() == null || !v.getDifficulty().equalsIgnoreCase(diff));
        if (category != null && !category.isBlank()) result.removeIf(v -> v.getCategory() == null || !v.getCategory().equalsIgnoreCase(category));
        if (language != null) result.removeIf(v -> v.getLanguage() == null || !v.getLanguage().equalsIgnoreCase(language));
        if (exclude != null && !exclude.isEmpty()) result.removeIf(v -> exclude.contains(v.getId()));
        if (result.size() > limit) result = result.subList(0, limit);
        return result;
    }
}
