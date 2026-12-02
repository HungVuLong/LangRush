package com.langrush.controller;

import com.langrush.domain.Match;
import com.langrush.domain.MatchParticipant;
import com.langrush.domain.User;
import com.langrush.repository.UserRepository;
import com.langrush.service.MatchService;
import com.langrush.service.MatchAction;
import com.langrush.service.MatchState;
import com.langrush.domain.MatchEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/matches")
@RequiredArgsConstructor
public class MatchController {

    private final MatchService matchService;
    private final UserRepository userRepository;

    @PostMapping("/solo")
    public ResponseEntity<MatchResponse> createSoloMatch(
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Match match = matchService.createSoloMatch(user);

        return ResponseEntity.ok(toResponse(match));
    }

    @PostMapping("/party")
    public ResponseEntity<MatchResponse> createPartyMatch(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody CreatePartyRequest request
    ) {
        User creator = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Match match = matchService.createPartyMatch(creator, request.participantIds());

        return ResponseEntity.ok(toResponse(match));
    }

    @GetMapping("/{matchId}")
    public ResponseEntity<MatchResponse> getMatch(@PathVariable UUID matchId) {
        return matchService.getMatch(matchId)
                .map(this::toResponse)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{matchId}/participants")
    public ResponseEntity<List<ParticipantResponse>> getParticipants(@PathVariable UUID matchId) {
        List<MatchParticipant> participants = matchService.getParticipants(matchId);
        List<ParticipantResponse> response = participants.stream()
                .map(this::toParticipantResponse)
                .collect(Collectors.toList());
        return ResponseEntity.ok(response);
    }

    @PutMapping("/{matchId}/progress")
    public ResponseEntity<ParticipantResponse> updateProgress(
            @PathVariable UUID matchId,
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody ProgressRequest request
    ) {
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        MatchParticipant participant = matchService.updateProgress(
                matchId, user.getId(), request.position(), request.correct(), request.incorrect()
        );

        return ResponseEntity.ok(toParticipantResponse(participant));
    }

    @PostMapping("/{matchId}/finish")
    public ResponseEntity<MatchResponse> finishMatch(
            @PathVariable UUID matchId,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        User user = userRepository.findByUsername(userDetails.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Match match = matchService.finishMatch(matchId, user.getId());

        return ResponseEntity.ok(toResponse(match));
    }

    // -------------------------------------------------------- P06 real-time trusted coordinator
    @GetMapping("/{matchId}/state")
    public ResponseEntity<MatchState> getState(@PathVariable UUID matchId) {
        return matchService.getMatchState(matchId).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{matchId}/events")
    public List<MatchEvent> getEvents(@PathVariable UUID matchId) { return matchService.getEvents(matchId); }

    @PostMapping("/{matchId}/actions")
    public MatchState submitAction(@PathVariable UUID matchId, @AuthenticationPrincipal UserDetails userDetails, @Valid @RequestBody MatchAction action) {
        User user = user(userDetails);
        return matchService.submitMatchAction(matchId, user.getId(), action);
    }

    @PostMapping("/{matchId}/presence")
    public void presence(@PathVariable UUID matchId, @AuthenticationPrincipal UserDetails userDetails, @RequestBody Map<String, Boolean> body) {
        matchService.setConnected(matchId, user(userDetails).getId(), body.getOrDefault("connected", true));
    }

    private User user(UserDetails userDetails) {
        return userRepository.findByUsername(userDetails.getUsername()).orElseThrow(() -> new IllegalArgumentException("User not found"));
    }

    private MatchResponse toResponse(Match match) {
        return new MatchResponse(
                match.getId(),
                match.getMatchType(),
                match.getStatus(),
                match.getStartedAt(),
                match.getFinishedAt(),
                match.getWinner() != null ? match.getWinner().getId() : null
        );
    }

    private ParticipantResponse toParticipantResponse(MatchParticipant p) {
        return new ParticipantResponse(
                p.getId(),
                p.getUser().getId(),
                p.getUser().getUsername(),
                p.getPosition(),
                p.getCorrectCount(),
                p.getIncorrectCount(),
                p.getFinalRank()
        );
    }

    record CreatePartyRequest(List<@NotNull UUID> participantIds) {}
    record ProgressRequest(@Min(0) int position, @Min(0) int correct, @Min(0) int incorrect) {}
    record MatchResponse(
            UUID id,
            String matchType,
            String status,
            java.time.Instant startedAt,
            java.time.Instant finishedAt,
            UUID winnerId
    ) {}
    record ParticipantResponse(
            UUID id,
            UUID userId,
            String username,
            int position,
            int correctCount,
            int incorrectCount,
            Integer finalRank
    ) {}
}
