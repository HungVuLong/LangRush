package com.langrush.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "match_participants")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MatchParticipant {

    @Id
    @GeneratedValue
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "match_id", nullable = false)
    private Match match;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "position", nullable = false)
    private Integer position = 0;

    @Column(name = "correct_count", nullable = false)
    private Integer correctCount = 0;

    @Column(name = "incorrect_count", nullable = false)
    private Integer incorrectCount = 0;

    @Column(name = "final_rank")
    private Integer finalRank;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "vocab_encountered", columnDefinition = "jsonb")
    private String vocabEncountered;

    @Column(name = "connected", nullable = false)
    @Builder.Default
    private Boolean connected = true;

    @Column(name = "stunned_until")
    private Instant stunnedUntil;

    @Column(name = "last_seen")
    private Instant lastSeen;

    @Column(name = "last_action_id", length = 255)
    private String lastActionId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}


