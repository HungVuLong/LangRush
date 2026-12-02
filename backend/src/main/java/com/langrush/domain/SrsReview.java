package com.langrush.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

/** P08 review history. Per-answer event. Incorrect tracking + recall accuracy + difficulty. Separate from racing. */
@Entity
@Table(name = "srs_reviews", indexes = { @Index(name = "idx_srs_reviews_user_vocab", columnList = "user_id, vocabulary_id, created_at") })
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SrsReview {

    @Id
    @GeneratedValue
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "vocabulary_id", nullable = false)
    private UUID vocabularyId;

    @Column(name = "correct", nullable = false)
    private boolean correct;

    @Column(name = "answer_given", length = 500)
    private String answerGiven;

    @Column(name = "session_id", length = 255)
    private String sessionId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
