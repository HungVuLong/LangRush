package com.langrush.controller;

import com.langrush.domain.User;
import com.langrush.repository.UserRepository;
import com.langrush.service.QuestionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * P04 question system REST API. Controller→Service→Repository. DTOs. @Valid. No correctness leak.
 */
@RestController
@RequestMapping("/api/questions")
@RequiredArgsConstructor
public class QuestionController {

    private final QuestionService questionService;
    private final UserRepository userRepository;

    /** List questions; difficulty + language filtering; safe DTO (no correct answer). */
    @GetMapping
    public List<QuestionDTOs.QuestionDTO> list(
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String language,
            @RequestParam(defaultValue = "20") int limit
    ) {
        return questionService.listQuestions(difficulty, category, language, limit);
    }

    /** Random question for route difficulty + language; `exclude` (comma-separated ids) avoids repeats within a match. */
    @GetMapping("/random")
    public ResponseEntity<QuestionDTOs.QuestionDTO> random(
            @RequestParam(defaultValue = "easy") String difficulty,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) List<UUID> exclude
    ) {
        Set<UUID> excl = exclude == null ? Set.of() : Set.copyOf(exclude);
        return questionService.randomQuestion(difficulty, language, category, excl)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}")
    public ResponseEntity<QuestionDTOs.QuestionDTO> get(@PathVariable UUID id) {
        return questionService.findQuestion(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    /** Server-side answer validation. Correctness + explanation revealed ONLY after submission. User id from auth, NOT client. */
    @PostMapping("/{id}/answer")
    public QuestionDTOs.AnswerResultDTO answer(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody QuestionDTOs.AnswerSubmission body
    ) {
        UUID userId = userRepository.findByUsername(userDetails.getUsername())
                .map(User::getId)
                .orElse(null);
        QuestionDTOs.AnswerSubmission submission = new QuestionDTOs.AnswerSubmission(
                id, body.selectedOptionId(), body.matchId(), userId);
        return questionService.submitAnswer(submission);
    }

    @GetMapping("/languages")
    public List<String> languages() { return questionService.languages(); }

    @GetMapping("/difficulties")
    public List<String> difficulties() { return questionService.difficulties(); }
}
