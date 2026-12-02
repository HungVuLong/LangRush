package com.langrush.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "xp_awards", uniqueConstraints = @UniqueConstraint(name = "uq_xp_award_user_key", columnNames = {"user_id", "idempotency_key"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class XpAward {

    @Id
    @GeneratedValue
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "match_id")
    private UUID matchId;

    @Column(name = "source", nullable = false, length = 40)
    private String source;

    @Column(name = "amount", nullable = false)
    private long amount;

    @Column(name = "idempotency_key", nullable = false, length = 255)
    private String idempotencyKey;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
