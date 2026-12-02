package com.langrush.service;

import com.langrush.controller.QuestionDTOs;
import com.langrush.domain.Match;
import com.langrush.domain.MatchParticipant;
import com.langrush.domain.User;
import com.langrush.repository.MatchEventRepository;
import com.langrush.repository.MatchParticipantRepository;
import com.langrush.repository.MatchRepository;
import com.langrush.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MatchServiceTest {

    @Mock MatchRepository matchRepository;
    @Mock MatchParticipantRepository participantRepository;
    @Mock UserRepository userRepository;
    @Mock MatchEventRepository matchEventRepository;
    @Mock QuestionService questionService;
    @Mock XpService xpService;

    MatchService service;
    UUID matchId = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    UUID otherId = UUID.randomUUID();
    UUID qid = UUID.randomUUID();
    UUID correctOpt = UUID.randomUUID();
    User user;
    Match match;
    MatchParticipant player;

    @BeforeEach
    void setup() {
        service = new MatchService(matchRepository, participantRepository, userRepository, matchEventRepository, questionService, xpService);
        user = User.builder().id(userId).username("alice").firebaseUid("x").build();
        match = Match.builder().id(matchId).matchType("party").status("in_progress").build();
        player = MatchParticipant.builder().id(UUID.randomUUID()).match(match).user(user).position(0).correctCount(0).incorrectCount(0).connected(true).build();
    }

    private void stubMatch() {
        when(matchRepository.findByIdForUpdate(matchId)).thenReturn(Optional.of(match));
        when(participantRepository.findByMatchIdAndUserId(matchId, userId)).thenReturn(Optional.of(player));
        when(matchEventRepository.existsByMatchIdAndIdempotencyKey(any(), anyString())).thenReturn(false);
        when(participantRepository.findByMatchIdOrderByPositionDesc(matchId)).thenReturn(List.of(player));
        when(matchRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(participantRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void serverValidatesAnswerAndComputesReward_notTrustingClient() {
        stubMatch();
        when(questionService.submitAnswer(any())).thenReturn(new QuestionDTOs.AnswerResultDTO(qid, true, correctOpt, correctOpt, "expl", "jp", "en", null));

        MatchState s = service.submitMatchAction(matchId, userId,
                new MatchAction(ActionType.ANSWER_SUBMITTED, "k1", "hard", qid, correctOpt, null));

        // server reward +4, not client-supplied; correctness from QuestionService
        assertThat(s.players().get(0).position()).isEqualTo(4);
        assertThat(s.players().get(0).correct()).isEqualTo(1);
        verify(questionService).submitAnswer(argThat(a -> a.selectedOptionId().equals(correctOpt) && a.questionId().equals(qid)));
    }

    @Test
    void wrongAnswerPenalty_hardBack1Stun_and_easyStun() {
        stubMatch();
        when(questionService.submitAnswer(any())).thenReturn(new QuestionDTOs.AnswerResultDTO(qid, false, correctOpt, correctOpt, "expl", "jp", "en", null));

        MatchState s = service.submitMatchAction(matchId, userId, new MatchAction(ActionType.ANSWER_SUBMITTED, "k", "hard", qid, UUID.randomUUID(), null));
        MatchPlayer p = s.players().get(0);
        assertThat(p.position()).isEqualTo(0); // back 1 floored at 0
        assertThat(p.incorrect()).isEqualTo(1);
        assertThat(p.stunned()).isTrue(); // 3.5s
        assertThat(p.stunnedUntilMs()).isNotNull();
    }

    @Test
    void resolveRoute_serverSide() {
        assertThat(service.resolveRoute(5, "easy", true).position()).isEqualTo(6);
        assertThat(service.resolveRoute(5, "medium", true).position()).isEqualTo(7);
        assertThat(service.resolveRoute(5, "hard", true).position()).isEqualTo(9);
        assertThat(service.resolveRoute(5, "easy", false).stunMs()).isEqualTo(1000);
        assertThat(service.resolveRoute(5, "medium", false).stunMs()).isEqualTo(2000);
        assertThat(service.resolveRoute(5, "hard", false)).isEqualTo(new MatchService.RouteOutcome(4, 3500, 1, 0));
        assertThat(service.resolveRoute(23, "hard", true).position()).isEqualTo(24); // cap
        assertThat(service.resolveRoute(0, "hard", false).position()).isEqualTo(0); // floor
        assertThat(service.isValidRoute("easy")).isTrue(); assertThat(service.isValidRoute("nope")).isFalse();
    }

    @Test
    void duplicateActionPrevented_idempotency() {
        stubMatch();
        // already processed key
        when(matchEventRepository.existsByMatchIdAndIdempotencyKey(matchId, "k1")).thenReturn(true);
        service.submitMatchAction(matchId, userId, new MatchAction(ActionType.ANSWER_SUBMITTED, "k1", "easy", qid, correctOpt, null));
        verify(questionService, never()).submitAnswer(any()); // no re-apply
    }

    @Test
    void samePlayerDuplicateLastActionId() {
        stubMatch();
        player.setLastActionId("k1");
        service.submitMatchAction(matchId, userId, new MatchAction(ActionType.HEARTBEAT, "k1", null, null, null, null));
        verify(participantRepository, never()).save(any()); // no-op duplicate
    }

    @Test
    void invalidTransitionsRejected() {
        stubMatch();
        // answering while stunned
        player.setStunnedUntil(java.time.Instant.now().plusSeconds(60));
        assertThatThrownBy(() -> service.submitMatchAction(matchId, userId, new MatchAction(ActionType.ANSWER_SUBMITTED, "k", "easy", qid, correctOpt, null)))
                .isInstanceOf(IllegalStateException.class);
        // invalid route
        player.setStunnedUntil(null);
        assertThatThrownBy(() -> service.submitMatchAction(matchId, userId, new MatchAction(ActionType.ANSWER_SUBMITTED, "k", "nope", qid, correctOpt, null)))
                .isInstanceOf(IllegalArgumentException.class);
        // missing idempotency key
        assertThatThrownBy(() -> service.submitMatchAction(matchId, userId, new MatchAction(ActionType.HEARTBEAT, "", null, null, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
        // not a participant
        when(participantRepository.findByMatchIdAndUserId(matchId, userId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.submitMatchAction(matchId, userId, new MatchAction(ActionType.HEARTBEAT, "k", null, null, null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void finishWhenAnyPlayerReachesMax_steps_winnerServerDerived() {
        stubMatch();
        when(questionService.submitAnswer(any())).thenReturn(new QuestionDTOs.AnswerResultDTO(qid, true, correctOpt, correctOpt, null, "jp", "en", null));
        player.setPosition(MatchService.MAX_STEPS - 4);
        MatchParticipant other = MatchParticipant.builder().id(UUID.randomUUID()).match(match).user(User.builder().id(otherId).username("bob").firebaseUid("y").build()).position(3).correctCount(0).incorrectCount(0).connected(true).build();
        when(participantRepository.findByMatchIdOrderByPositionDesc(matchId)).thenReturn(List.of(player, other));

        MatchState s = service.submitMatchAction(matchId, userId, new MatchAction(ActionType.ANSWER_SUBMITTED, "k", "hard", qid, correctOpt, null));
        assertThat(s.phase()).isEqualTo(MatchPhase.FINISHED);
        assertThat(s.winnerId()).isEqualTo(userId); // server-derived, not caller
        assertThat(match.getStatus()).isEqualTo("finished");
        assertThat(player.getFinalRank()).isEqualTo(1);
    }

    @Test
    void finishMatch_idempotent_serverWinnerNotCaller() {
        when(matchRepository.findByIdForUpdate(matchId)).thenReturn(Optional.of(match));
        when(participantRepository.findByMatchIdOrderByPositionDesc(matchId)).thenReturn(List.of(player));
        when(matchRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(participantRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(matchEventRepository.existsByMatchIdAndIdempotencyKey(any(), anyString())).thenReturn(false);

        match.setStatus("in_progress");
        Match finished = service.finishMatch(matchId, otherId /* caller-supplied winner IGNORED */);
        assertThat(finished.getWinner().getId()).isEqualTo(userId); // server-derived
        // idempotent
        match.setStatus("finished");
        assertThat(service.finishMatch(matchId, otherId)).isSameAs(match);
    }

    @Test
    void disconnectionAndReconnection_doNotCorrupt() {
        when(participantRepository.findByMatchIdAndUserId(matchId, userId)).thenReturn(Optional.of(player));
        when(participantRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(matchEventRepository.existsByMatchIdAndIdempotencyKey(any(), anyString())).thenReturn(false);
        int posBefore = player.getPosition();
        service.setConnected(matchId, userId, false);
        assertThat(player.getConnected()).isFalse();
        assertThat(player.getPosition()).isEqualTo(posBefore); // state retained
        service.setConnected(matchId, userId, true); // reconnect
        assertThat(player.getConnected()).isTrue();
        assertThat(player.getPosition()).isEqualTo(posBefore);
    }
}



