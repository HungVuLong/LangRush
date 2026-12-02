package com.langrush.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "rooms")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Room {

    @Id
    @Column(name = "code", nullable = false, length = 8)
    private String code;

    @Column(name = "host_id", nullable = false, length = 255)
    private String hostId;

    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private String status = "LOBBY"; // LOBBY|STARTING|IN_MATCH|FINISHED|CLOSED

    @Column(name = "min_players", nullable = false)
    @Builder.Default
    private Integer minPlayers = 2;

    @Column(name = "max_players", nullable = false)
    @Builder.Default
    private Integer maxPlayers = 8;

    @Column(name = "match_id")
    private UUID matchId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @OneToMany(mappedBy = "room", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @Builder.Default
    private List<RoomPlayer> players = new ArrayList<>();
}
