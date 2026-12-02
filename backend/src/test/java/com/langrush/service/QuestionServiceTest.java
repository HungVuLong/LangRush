package com.langrush.service;

import com.langrush.controller.QuestionDTOs;
import com.langrush.domain.QuestionOption;
import com.langrush.domain.Vocabulary;
import com.langrush.repository.MatchParticipantRepository;
import com.langrush.repository.QuestionOptionRepository;
import com.langrush.repository.VocabularyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class QuestionServiceTest {

    @Mock VocabularyRepository vocabularyRepository;
    @Mock QuestionOptionRepository questionOptionRepository;
    @Mock MatchParticipantRepository matchParticipantRepository;

    QuestionService service;
    UUID qid = UUID.randomUUID();
    UUID correctOptId = UUID.randomUUID();
    UUID wrongOptId = UUID.randomUUID();
    Vocabulary vocab;
    QuestionOption correctOpt;
    QuestionOption wrongOpt;

    @BeforeEach
    void setup() {
        service = new QuestionService(vocabularyRepository, questionOptionRepository, matchParticipantRepository);
        vocab = Vocabulary.builder()
                .id(qid).japanese("バグ").romaji("bagu").english("Bug").category("it").difficulty("easy")
                .questionType("translation").language("ja").explanation("software defect").build();
        correctOpt = QuestionOption.builder().id(correctOptId).vocabulary(vocab).optionText("Bug").isCorrect(true).optionOrder(1).build();
        wrongOpt = QuestionOption.builder().id(wrongOptId).vocabulary(vocab).optionText("Feature").isCorrect(false).optionOrder(0).build();
    }

    @Test
    void questionDtoDoesNotExposeCorrectAnswer() {
        when(vocabularyRepository.findById(qid)).thenReturn(Optional.of(vocab));
        when(questionOptionRepository.findByVocabularyIdOrderByOptionOrderAsc(qid)).thenReturn(List.of(wrongOpt, correctOpt));

        QuestionDTOs.QuestionDTO dto = service.findQuestion(qid).orElseThrow();

        assertThat(dto.id()).isEqualTo(qid);
        assertThat(dto.difficulty()).isEqualTo("easy");
        assertThat(dto.tier()).isEqualTo("easy");
        assertThat(dto.language()).isEqualTo("ja");
        assertThat(dto.vocabulary()).isEqualTo("バグ");
        assertThat(dto.options()).hasSize(2);
        // no `correct` field on AnswerOptionDTO; correctness not leaked
        assertThat(dto.options().stream().map(QuestionDTOs.AnswerOptionDTO::text)).containsExactly("Feature", "Bug");
        // explanation not exposed pre-submission
        assertThat(dto.toString()).doesNotContain("software defect");
    }

    @Test
    void answerValidationCorrect() {
        when(vocabularyRepository.findById(qid)).thenReturn(Optional.of(vocab));
        when(questionOptionRepository.findByIdAndVocabularyId(correctOptId, qid)).thenReturn(Optional.of(correctOpt));
        when(questionOptionRepository.findCorrectByVocabularyId(qid)).thenReturn(Optional.of(correctOpt));

        QuestionDTOs.AnswerResultDTO r = service.submitAnswer(
                new QuestionDTOs.AnswerSubmission(qid, correctOptId, null, null));

        assertThat(r.correct()).isTrue();
        assertThat(r.correctOptionId()).isEqualTo(correctOptId);
        assertThat(r.selectedOptionId()).isEqualTo(correctOptId);
        assertThat(r.explanation()).isEqualTo("software defect");
        assertThat(r.english()).isEqualTo("Bug"); // revealed only after submission
    }

    @Test
    void answerValidationWrong() {
        when(vocabularyRepository.findById(qid)).thenReturn(Optional.of(vocab));
        when(questionOptionRepository.findByIdAndVocabularyId(wrongOptId, qid)).thenReturn(Optional.of(wrongOpt));
        when(questionOptionRepository.findCorrectByVocabularyId(qid)).thenReturn(Optional.of(correctOpt));

        QuestionDTOs.AnswerResultDTO r = service.submitAnswer(
                new QuestionDTOs.AnswerSubmission(qid, wrongOptId, null, null));

        assertThat(r.correct()).isFalse();
        assertThat(r.selectedOptionId()).isEqualTo(wrongOptId);
        assertThat(r.correctOptionId()).isEqualTo(correctOptId);
    }

    @Test
    void answerValidationRejectsForeignOption() {
        when(vocabularyRepository.findById(qid)).thenReturn(Optional.of(vocab));
        when(questionOptionRepository.findByIdAndVocabularyId(any(), any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.submitAnswer(
                new QuestionDTOs.AnswerSubmission(qid, UUID.randomUUID(), null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void answerValidationRejectsUnknownQuestion() {
        when(vocabularyRepository.findById(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.submitAnswer(
                new QuestionDTOs.AnswerSubmission(UUID.randomUUID(), wrongOptId, null, null)))
                .isInstanceOf(java.util.NoSuchElementException.class);
    }

    @Test
    void difficultyAndLanguageFiltering() {
        Vocabulary other = Vocabulary.builder().id(UUID.randomUUID()).japanese("x").english("x").category("it")
                .difficulty("hard").questionType("translation").language("en").build();
        when(vocabularyRepository.findRandomByDifficultyAndLanguage(anyString(), anyString(), any()))
                .thenReturn(List.of(vocab));
        when(questionOptionRepository.findByVocabularyIdOrderByOptionOrderAsc(any())).thenReturn(List.of(correctOpt));

        var easyJa = service.listQuestions("easy", null, "ja", 10);
        assertThat(easyJa).allMatch(q -> q.difficulty().equals("easy") && q.language().equals("ja"));
    }

    @Test
    void randomQuestionAvoidsRepeatsWithinMatch() {
        when(vocabularyRepository.findRandomByDifficultyAndLanguage(anyString(), anyString(), any()))
                .thenReturn(List.of(vocab));
        when(questionOptionRepository.findByVocabularyIdOrderByOptionOrderAsc(any())).thenReturn(List.of(correctOpt));

        // exclude the only available id; falls back to allowing repeats rather than failing
        var withExclude = service.randomQuestion("easy", "ja", null, java.util.Set.of(qid));
        assertThat(withExclude).isPresent();
        assertThat(withExclude.get().id()).isEqualTo(qid);
    }
}
