package com.langrush.domain;

import jakarta.persistence.*;
import lombok.*;

import java.io.Serializable;
import java.time.Instant;

@Entity
@Table(name = "room_players")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RoomPlayer {

    @EmbeddedId
    private RoomPlayerId id;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("roomCode")
    @JoinColumn(name = "room_code", nullable = false)
    private Room room;

    @Column(name = "name", nullable = false, length = 32)
    private String name;

    @Column(name = "ready", nullable = false)
    @Builder.Default
    private boolean ready = false;

    @Column(name = "is_host", nullable = false)
    @Builder.Default
    private boolean host = false;

    @Column(name = "connected", nullable = false)
    @Builder.Default
    private boolean connected = true;

    @Column(name = "joined_at", nullable = false)
    private Instant joinedAt;

    @Column(name = "last_seen", nullable = false)
    private Instant lastSeen;

    @Embeddable
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class RoomPlayerId implements Serializable {
        private String roomCode;
        private String uid;
    }

    public String getUid() { return id == null ? null : id.getUid(); }
    public String getRoomCode() { return id == null ? null : id.getRoomCode(); }
}
