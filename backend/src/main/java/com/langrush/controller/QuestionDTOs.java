package com.langrush.controller;

import com.langrush.domain.QuestionOption;
import com.langrush.domain.Vocabulary;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

/** DTOs for the question system. Safe-by-default: no correctness leaked before submission. */
public final class QuestionDTOs {

    private QuestionDTOs() {}

    /** Safe answer option. NEVER includes isCorrect. */
    public record AnswerOptionDTO(
            UUID id,
            String text,
            int order
    ) {
        public static AnswerOptionDTO from(QuestionOption o) {
            return new AnswerOptionDTO(o.getId(), o.getOptionText(), o.getOptionOrder() == null ? 0 : o.getOptionOrder());
        }
    }

    /** Question payload before answering. NO correct answer, NO english translation, NO context_sentence_en. */
    public record QuestionDTO(
            UUID id,
            String vocabulary,          // Japanese form; not the answer itself
            String prompt,
            String questionType,        // translation | image | sentence
            String category,
            String difficulty,          // easy | medium | hard
            String tier,                // == difficulty (game-core QuestionTier)
            String language,
            String imageUrl,
            String contextSentenceJp,   // safe; no English
            List<AnswerOptionDTO> options
    ) {}

    /** Result after server-side answer validation. Explanation + correctness revealed ONLY now. */
    public record AnswerResultDTO(
            UUID questionId,
            boolean correct,
            UUID selectedOptionId,
            UUID correctOptionId,
            String explanation,
            String vocabulary,          // Japanese
            String english,             // answer/translation (revealed after submission)
            String contextSentenceEn
    ) {}

    /** Submitted answer. Validated. questionId may come from the path; at least selectedOptionId is required. */
    public record AnswerSubmission(
            UUID questionId,
            @NotNull UUID selectedOptionId,
            UUID matchId,
            UUID userId
    ) {}

    /** Build a safe QuestionDTO. */
    public static QuestionDTO toQuestionDTO(Vocabulary v, List<QuestionOption> options) {
        List<AnswerOptionDTO> opts = options.stream()
                .sorted((a, b) -> Integer.compare(
                        a.getOptionOrder() == null ? 0 : a.getOptionOrder(),
                        b.getOptionOrder() == null ? 0 : b.getOptionOrder()))
                .map(AnswerOptionDTO::from)
                .toList();
        String type = v.getQuestionType() == null ? "translation" : v.getQuestionType();
        return new QuestionDTO(
                v.getId(),
                v.getJapanese(),
                buildPrompt(v, type),
                type,
                v.getCategory(),
                v.getDifficulty(),
                v.getDifficulty(),
                v.getLanguage() == null ? "ja" : v.getLanguage(),
                v.getImageUrl(),
                v.getContextSentenceJp(),
                opts
        );
    }

    private static String buildPrompt(Vocabulary v, String type) {
        return switch (type) {
            case "image" -> "Identify the word for this image.";
            case "sentence" -> "Translate: 「" + safe(v.getContextSentenceJp() != null ? v.getContextSentenceJp() : v.getJapanese()) + "」";
            default -> "Translate the word: 「" + v.getJapanese() + "」";
        };
    }

    private static String safe(String s) { return s == null ? "" : s; }

    /** @NotBlank/@Min carriers for filtering params reuse. */
    public record QuestionFilter(
            @NotBlank String difficulty,
            String category,
            String language,
            @Min(1) int limit,
            List<UUID> exclude
    ) {}
}
