package com.langrush.controller;

import com.langrush.domain.User;
import com.langrush.domain.UserSRS;
import com.langrush.domain.Vocabulary;
import com.langrush.repository.UserRepository;
import com.langrush.service.SRSService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/srs")
@RequiredArgsConstructor
public class SRSController {

    private final SRSService srsService;
    private final UserRepository userRepository;

    @PostMapping({"/review", "/review-session"})
    public ResponseEntity<Map<String, Object>> recordReview(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody ReviewRequest request
    ) {
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        UserSRS srs = srsService.recordReview(user, request.vocabularyId(), request.correct());

        return ResponseEntity.ok(Map.of(
                "easeFactor", srs.getEaseFactor(),
                "intervalDays", srs.getIntervalDays(),
                "reviewsCount", srs.getReviewsCount(),
                "nextReviewAt", srs.getNextReviewAt()
        ));
    }

    @GetMapping("/due")
    public ResponseEntity<List<SRSResponse>> getDueForReview(
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        List<UserSRS> due = srsService.getDueForReview(user);

        List<SRSResponse> response = due.stream()
                .map(this::toResponse)
                .collect(Collectors.toList());

        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<List<SRSResponse>> getAllSRS(
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        List<UserSRS> all = srsService.getAllSRSForUser(user);

        List<SRSResponse> response = all.stream()
                .map(this::toResponse)
                .collect(Collectors.toList());

        return ResponseEntity.ok(response);
    }

    // ---- P08 ----
    @GetMapping("/queue")
    public ResponseEntity<List<SRSResponse>> getReviewQueue(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userRepository.findByUsername(userDetails.getUsername()).orElseThrow(() -> new IllegalArgumentException("User not found"));
        return ResponseEntity.ok(srsService.getReviewQueue(user).stream().map(this::toResponse).collect(Collectors.toList()));
    }

    @GetMapping("/history")
    public ResponseEntity<List<com.langrush.domain.SrsReview>> getHistory(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userRepository.findByUsername(userDetails.getUsername()).orElseThrow(() -> new IllegalArgumentException("User not found"));
        return ResponseEntity.ok(srsService.getReviewHistory(user));
    }

    @GetMapping("/incorrect")
    public ResponseEntity<List<com.langrush.domain.SrsReview>> getIncorrect(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userRepository.findByUsername(userDetails.getUsername()).orElseThrow(() -> new IllegalArgumentException("User not found"));
        return ResponseEntity.ok(srsService.getIncorrect(user));
    }

    @GetMapping("/accuracy")
    public ResponseEntity<SRSService.RecallAccuracy> getAccuracy(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userRepository.findByUsername(userDetails.getUsername()).orElseThrow(() -> new IllegalArgumentException("User not found"));
        return ResponseEntity.ok(srsService.getRecallAccuracy(user));
    }

    @GetMapping("/difficult")
    public ResponseEntity<List<SRSResponse>> getDifficult(@AuthenticationPrincipal UserDetails userDetails) {
        User user = userRepository.findByUsername(userDetails.getUsername()).orElseThrow(() -> new IllegalArgumentException("User not found"));
        return ResponseEntity.ok(srsService.getDifficultVocabulary(user).stream().map(this::toResponse).collect(Collectors.toList()));
    }

    private SRSResponse toResponse(UserSRS srs) {
        Vocabulary vocab = srs.getVocabulary();
        return new SRSResponse(
                vocab.getId(),
                vocab.getJapanese(),
                vocab.getEnglish(),
                vocab.getDifficulty(),
                srs.getEaseFactor(),
                srs.getIntervalDays(),
                srs.getReviewsCount(),
                srs.getLastReviewedAt(),
                srs.getNextReviewAt()
        );
    }

    record ReviewRequest(@NotNull UUID vocabularyId, boolean correct) {}
    record SRSResponse(
            UUID vocabularyId,
            String japanese,
            String english,
            String difficulty,
            BigDecimal easeFactor,
            int intervalDays,
            int reviewsCount,
            java.time.Instant lastReviewedAt,
            java.time.Instant nextReviewAt
    ) {}
}

