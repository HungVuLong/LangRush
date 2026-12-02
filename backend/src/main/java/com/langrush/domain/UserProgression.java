package com.langrush.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_progression")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserProgression {

    @Id
    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "xp", nullable = false)
    @Builder.Default
    private long xp = 0;

    @Column(name = "level", nullable = false)
    @Builder.Default
    private int level = 1;

    @Column(name = "matches_played", nullable = false)
    @Builder.Default
    private int matchesPlayed = 0;

    @Column(name = "wins", nullable = false)
    @Builder.Default
    private int wins = 0;

    @Column(name = "losses", nullable = false)
    @Builder.Default
    private int losses = 0;

    @Column(name = "draws", nullable = false)
    @Builder.Default
    private int draws = 0;

    @Column(name = "correct_count", nullable = false)
    @Builder.Default
    private int correctCount = 0;

    @Column(name = "incorrect_count", nullable = false)
    @Builder.Default
    private int incorrectCount = 0;

    @Column(name = "vocab_mastered", nullable = false)
    @Builder.Default
    private int vocabMastered = 0;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
