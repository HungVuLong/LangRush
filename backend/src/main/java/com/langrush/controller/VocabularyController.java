package com.langrush.controller;

import com.langrush.service.QuestionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * P04: safe DTOs only; no correct answer exposed. Prefer /api/questions.
 * Backed by QuestionService (Controller→Service→Repository).
 */
@RestController
@RequestMapping("/api/vocabulary")
@RequiredArgsConstructor
public class VocabularyController {

    private final QuestionService questionService;

    @GetMapping("/random")
    public ResponseEntity<List<QuestionDTOs.QuestionDTO>> getRandomQuestions(
            @RequestParam String difficulty,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String language,
            @RequestParam(defaultValue = "10") int limit
    ) {
        return ResponseEntity.ok(questionService.listQuestions(difficulty, category, language, limit));
    }

    @GetMapping("/{id}")
    public ResponseEntity<QuestionDTOs.QuestionDTO> getVocabulary(@PathVariable UUID id) {
        return questionService.findQuestion(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/categories")
    public ResponseEntity<List<String>> getCategories() {
        return ResponseEntity.ok(List.of("vocabulary", "kanji", "grammar", "business", "it"));
    }

    @GetMapping("/languages")
    public ResponseEntity<List<String>> getLanguages() {
        return ResponseEntity.ok(questionService.languages());
    }

    /** Random route question without exposing correctness; `exclude` avoids repeats. */
    @GetMapping("/random-question")
    public ResponseEntity<QuestionDTOs.QuestionDTO> randomQuestion(
            @RequestParam(defaultValue = "easy") String difficulty,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) List<UUID> exclude
    ) {
        Set<UUID> excl = exclude == null ? Set.of() : Set.copyOf(exclude);
        return questionService.randomQuestion(difficulty, language, category, excl)
                .map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }
}
