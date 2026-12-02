package com.langrush.service;

import com.langrush.domain.Match;
import com.langrush.domain.MatchEvent;
import com.langrush.domain.MatchParticipant;
import com.langrush.domain.User;
import com.langrush.controller.QuestionDTOs;
import com.langrush.repository.MatchEventRepository;
import com.langrush.repository.MatchParticipantRepository;
import com.langrush.repository.MatchRepository;
import com.langrush.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * P06 Real-time multiplayer — TRUSTED COORDINATOR (server-authoritative).
 *
 * PostgreSQL single source of truth. NO Firebase. Clients never determine correctness,
 * rewards, positions, match results, or opponent state; all important transitions are validated here.
 *
 * Concurrency: `@Transactional` + `PESSIMISTIC_WRITE` lock on `Match` + serialized per-match
 * processing. Simultaneous actions from same/different players are applied in a serial order.
 * Duplicate actions prevented by `idempotencyKey` (`match_events` UNIQUE + `last_action_id` + replay check).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class MatchService {

    public static final int MAX_STEPS = 24;
    public static final int TOTAL_CHECKPOINTS = 6;
    public static final int MIN_PLAYERS = 2;
    public static final int MAX_PLAYERS = 8;

    private final MatchRepository matchRepository;
    private final MatchParticipantRepository participantRepository;
    private final UserRepository userRepository;
    private final MatchEventRepository matchEventRepository;
    private final QuestionService questionService;
    private final XpService xpService;

    // ------------------------------------------------------------- creation

    public Match createSoloMatch(User user) {
        Match match = matchRepository.save(Match.builder().matchType("solo").status("in_progress").startedAt(Instant.now()).build());
        participantRepository.save(participant(match, user));
        return match;
    }

    public Match createPartyMatch(User creator, List<UUID> participantIds) {
        Match match = matchRepository.save(Match.builder().matchType("party").status("in_progress").startedAt(Instant.now()).build());
        final Match savedMatch = match;
        participantRepository.save(participant(savedMatch, creator));
        List<UUID> ids = participantIds == null ? List.of() : participantIds;
        for (UUID participantId : ids) {
            if (participantId == null || participantId.equals(creator.getId())) continue;
            userRepository.findById(participantId).ifPresent(u -> participantRepository.save(participant(savedMatch, u)));
        }
        return match;
    }

    private MatchParticipant participant(Match match, User user) {
        return MatchParticipant.builder().match(match).user(user).position(0).correctCount(0).incorrectCount(0)
                .connected(true).lastSeen(Instant.now()).build();
    }

    // ------------------------------------------------------------- queries (consistent state for all players)

    @Transactional(readOnly = true)
    public Optional<Match> getMatch(UUID matchId) { return matchRepository.findById(matchId); }

    @Transactional(readOnly = true)
    public List<MatchParticipant> getParticipants(UUID matchId) { return participantRepository.findByMatchIdOrderByPositionDesc(matchId); }

    @Transactional(readOnly = true)
    public Optional<MatchState> getMatchState(UUID matchId) {
        return matchRepository.findById(matchId).map(this::toState);
    }

    @Transactional(readOnly = true)
    public List<MatchEvent> getEvents(UUID matchId) { return matchEventRepository.findByMatchIdOrderByCreatedAtAsc(matchId); }

    private MatchState toState(Match match) {
        long now = System.currentTimeMillis();
        List<MatchPlayer> players = participantRepository.findByMatchIdOrderByPositionDesc(match.getId()).stream()
                .map(p -> MatchPlayer.from(p, MAX_STEPS, TOTAL_CHECKPOINTS, now))
                .toList();
        UUID winnerId = match.getWinner() == null ? null : match.getWinner().getId();
        return new MatchState(match.getId(), match.getMatchType(), phase(match), players, winnerId, match.getFinishedAt(),
                matchEventRepository.findByMatchIdOrderByCreatedAtAsc(match.getId()).size());
    }

    private MatchPhase phase(Match match) {
        return "finished".equals(match.getStatus()) ? MatchPhase.FINISHED : MatchPhase.CHOOSING_ROUTE;
    }

    // ------------------------------------------------------------- presence / disconnection / reconnection

    public MatchParticipant setConnected(UUID matchId, UUID userId, boolean connected) {
        MatchParticipant p = participant(matchId, userId);
        p.setConnected(connected);
        p.setLastSeen(Instant.now());
        MatchParticipant saved = participantRepository.save(p);
        recordEvent(matchId, userId, connected ? ActionType.RECONNECTED.name() : ActionType.DISCONNECTED.name(),
                "{\"connected\":" + connected + "}", "presence-" + userId + "-" + connected + "-" + saved.getLastSeen().toEpochMilli());
        // disconnection never corrupts match; in-progress state retained; reconnection resumes from DB
        return saved;
    }

    public MatchParticipant heartbeat(UUID matchId, UUID userId) {
        MatchParticipant p = participant(matchId, userId);
        p.setLastSeen(Instant.now()); p.setConnected(true);
        return participantRepository.save(p);
    }

    public MatchParticipant leaveMatch(UUID matchId, UUID userId) {
        MatchParticipant p = participant(matchId, userId);
        p.setConnected(false); p.setLastSeen(Instant.now());
        MatchParticipant saved = participantRepository.save(p);
        recordEvent(matchId, userId, ActionType.LEAVE.name(), null, "leave-" + userId + "-" + saved.getLastSeen().toEpochMilli());
        return saved;
    }

    // ------------------------------------------------------------- core: trusted action processing

    /** Process a player action atomically. Server-authoritative. Idempotent. Rejects invalid transitions. */
    public MatchState submitMatchAction(UUID matchId, UUID userId, MatchAction action) {
        if (action == null || action.type() == null) throw new IllegalArgumentException("action.type required");
        if (action.idempotencyKey() == null || action.idempotencyKey().isBlank()) throw new IllegalArgumentException("idempotencyKey required");
        if (matchId == null || userId == null) throw new IllegalArgumentException("matchId + userId required");

        // PESSIMISTIC_WRITE lock serializes concurrent actions on this match
        Match match = matchRepository.findByIdForUpdate(matchId)
                .orElseThrow(() -> new IllegalArgumentException("Match not found: " + matchId));

        if ("finished".equals(match.getStatus())) throw new IllegalStateException("Match already finished");

        // Prevent duplicate actions (same key replayed) AND same player last_action
        if (matchEventRepository.existsByMatchIdAndIdempotencyKey(matchId, action.idempotencyKey()))
            return toState(match); // idempotent replay -> no-op

        MatchParticipant player = participantRepository.findByMatchIdAndUserId(matchId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Not a participant")); // no trusting opponent state; must be a member

        if (action.idempotencyKey().equals(player.getLastActionId())) return toState(match); // duplicate per-player

        long now = System.currentTimeMillis();
        boolean stunned = player.getStunnedUntil() != null && player.getStunnedUntil().toEpochMilli() > now;

        switch (action.type()) {
            case ROUTE_SELECTED -> applyRouteSelected(player, action, match, stunned);
            case ANSWER_SUBMITTED -> applyAnswerSubmitted(player, action, match, stunned, matchId, userId);
            case DISCONNECTED -> { player.setConnected(false); player.setLastSeen(Instant.now()); }
            case RECONNECTED -> { player.setConnected(true); player.setLastSeen(Instant.now()); }
            case LEAVE -> { player.setConnected(false); player.setLastSeen(Instant.now()); }
            case HEARTBEAT -> { player.setConnected(true); player.setLastSeen(Instant.now()); }
        }

        player.setLastActionId(action.idempotencyKey());
        player.setLastSeen(Instant.now());
        participantRepository.save(player);
        recordEvent(matchId, userId, action.type().name(), action.payload(), action.idempotencyKey());

        // finish detection + winner (server-only)
        maybeFinish(match);
        return toState(match);
    }

    private void applyRouteSelected(MatchParticipant player, MatchAction action, Match match, boolean stunned) {
        if (stunned) throw new IllegalStateException("Player is stunned"); // invalid transition rejected
        if (action.routeId() == null || !isValidRoute(action.routeId())) throw new IllegalArgumentException("Invalid route");
        // server records route; does NOT trust client rewards. Question assignment done separately server-side.
        // No position change here; movement applied only after validated answer.
    }

    private void applyAnswerSubmitted(MatchParticipant player, MatchAction action, Match match, boolean stunned, UUID matchId, UUID userId) {
        if (stunned) throw new IllegalStateException("Player is stunned");
        if (action.questionId() == null || action.selectedOptionId() == null) throw new IllegalArgumentException("questionId + selectedOptionId required");
        if (action.routeId() == null || !isValidRoute(action.routeId())) throw new IllegalArgumentException("Invalid route");

        // SERVER validates answer against question_options.is_correct (never trust client correctness).
        QuestionDTOs.AnswerResultDTO result = questionService.submitAnswer(
                new QuestionDTOs.AnswerSubmission(action.questionId(), action.selectedOptionId(), matchId, userId));
        boolean correct = result.correct();

        // SERVER computes reward/penalty (never trust client movement).
        RouteOutcome outcome = resolveRoute(player.getPosition(), action.routeId(), correct);
        player.setPosition(outcome.position());
        if (correct) player.setCorrectCount(player.getCorrectCount() + 1);
        else player.setIncorrectCount(player.getIncorrectCount() + 1);
        if (outcome.stunMs() > 0) player.setStunnedUntil(Instant.now().plusMillis(outcome.stunMs()));
        else player.setStunnedUntil(null);
    }

    public record RouteOutcome(int position, long stunMs, int movedBack, int stepsGained) {}

    /** Mirror game-core scoring server-side (canonical; not trusting client). */
    public RouteOutcome resolveRoute(int currentPosition, String routeId, boolean correct) {
        RouteCfg cfg = route(routeId);
        if (correct) {
            int newPos = Math.min(MAX_STEPS, currentPosition + cfg.step());
            return new RouteOutcome(newPos, 0, 0, newPos - currentPosition);
        }
        int newPos = Math.max(0, currentPosition - cfg.back());
        return new RouteOutcome(newPos, cfg.stunMs(), currentPosition - newPos, 0);
    }

    public boolean isValidRoute(String routeId) { return routeId != null && (routeId.equals("easy") || routeId.equals("medium") || routeId.equals("hard")); }

    private record RouteCfg(int step, int back, long stunMs) {}
    private RouteCfg route(String id) {
        return switch (id) {
            case "medium" -> new RouteCfg(2, 0, 2000);
            case "hard" -> new RouteCfg(4, 1, 3500);
            default -> new RouteCfg(1, 0, 1000);
        };
    }

    // ------------------------------------------------------------- finish + winner (server-only, consistent)

    public Match finishMatch(UUID matchId, UUID winnerId) {
        // NOTE: prefer server-derived finish. This manual entry still recomputes winner server-side, not trusting caller.
        Match match = matchRepository.findByIdForUpdate(matchId).orElseThrow(() -> new IllegalArgumentException("Match not found: " + matchId));
        if ("finished".equals(match.getStatus())) return match; // idempotent
        return finishInternal(match);
    }

    private Match maybeFinish(Match match) {
        List<MatchParticipant> participants = participantRepository.findByMatchIdOrderByPositionDesc(match.getId());
        boolean anyFinished = participants.stream().anyMatch(p -> (p.getPosition() == null ? 0 : p.getPosition()) >= MAX_STEPS);
        if (!anyFinished) return match;
        return finishInternal(match);
    }

    private Match finishInternal(Match match) {
        match.setStatus("finished");
        match.setFinishedAt(Instant.now());
        List<MatchParticipant> participants = participantRepository.findByMatchIdOrderByPositionDesc(match.getId());
        // server-derived ranking; winner NOT taken from client
        List<MatchParticipant> sorted = participants.stream()
                .sorted(Comparator.comparing((MatchParticipant p) -> p.getPosition() == null ? 0 : p.getPosition()).reversed()
                        .thenComparing(Comparator.comparing((MatchParticipant p) -> p.getCorrectCount() == null ? 0 : p.getCorrectCount()).reversed())
                        .thenComparingInt(p -> p.getIncorrectCount() == null ? 0 : p.getIncorrectCount()))
                .toList();
        for (int i = 0; i < sorted.size(); i++) { sorted.get(i).setFinalRank(i + 1); participantRepository.save(sorted.get(i)); }
        MatchParticipant winner = sorted.isEmpty() ? null : sorted.get(0);
        if (winner != null) match.setWinner(winner.getUser());
        Match saved = matchRepository.save(match);
        xpService.applyMatchResult(saved, participants, winner == null ? null : winner.getUser().getId());
                recordEvent(saved.getId(), winner == null ? saved.getId() : winner.getUser().getId(), "FINISHED",
                "{\"winnerId\":" + (winner == null ? "null" : "\"" + winner.getUser().getId() + "\"") + "}", "finish-" + saved.getId());
        return saved;
    }

    private void recordEvent(UUID matchId, UUID playerId, String type, String payload, String idempotencyKey) {
        if (matchEventRepository.existsByMatchIdAndIdempotencyKey(matchId, idempotencyKey)) return;
        matchEventRepository.save(MatchEvent.builder().matchId(matchId).playerId(playerId).type(type).payload(payload)
                .idempotencyKey(idempotencyKey).createdAt(Instant.now()).build());
    }

    private MatchParticipant participant(UUID matchId, UUID userId) {
        return participantRepository.findByMatchIdAndUserId(matchId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Not a participant"));
    }

    // ------------------------------------------------------------- LEGACY (P01) — no longer client-authoritative; kept for compatibility but not used by P06
    /** @deprecated P06: do NOT trust client position/correct/incorrect. Use {@link #submitMatchAction}. */
    @Deprecated
    public MatchParticipant updateProgress(UUID matchId, UUID userId, int position, int correct, int incorrect) {
        // server-authoritative: ignore client-supplied values; recompute not possible here; retain prior server state
        MatchParticipant p = participant(matchId, userId);
        return participantRepository.save(p); // no trust; use submitMatchAction
    }
}



