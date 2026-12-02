package com.langrush.controller;

import com.langrush.domain.Room;
import com.langrush.domain.RoomPlayer;
import com.langrush.service.RoomService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/** P05 lobby REST API. PostgreSQL. Controller→Service→Repository. @Valid. Host permissions. No gameplay sync. */
@RestController
@RequestMapping("/api/rooms")
@RequiredArgsConstructor
public class RoomController {

    private final RoomService roomService;

    @PostMapping
    public RoomDTO create(@Valid @RequestBody CreateRoomRequest req) {
        return toDto(roomService.createRoom(new RoomService.Identity(req.identity().uid(), req.identity().name()), req.maxPlayers()));
    }

    @PostMapping("/{code}/join")
    public RoomDTO join(@PathVariable String code, @Valid @RequestBody JoinRequest req) {
        return toDto(roomService.joinRoom(code, new RoomService.Identity(req.identity().uid(), req.identity().name())));
    }

    @PostMapping("/{code}/leave")
    public void leave(@PathVariable String code, @Valid @RequestBody UidRequest req) {
        roomService.leaveRoom(code, req.uid());
    }

    @PostMapping("/{code}/ready")
    public void ready(@PathVariable String code, @Valid @RequestBody ReadyRequest req) {
        roomService.setReady(code, req.uid(), req.ready());
    }

    @PostMapping("/{code}/start")
    public Map<String, String> start(@PathVariable String code, @Valid @RequestBody StartRequest req) {
        UUID matchId = roomService.startMatch(code, req.uid(), req.requireAllReady() == null || req.requireAllReady());
        return Map.of("matchId", matchId.toString());
    }

    @PostMapping("/{code}/close")
    public void close(@PathVariable String code, @Valid @RequestBody UidRequest req) {
        roomService.closeRoom(code, req.uid());
    }

    @PostMapping("/{code}/presence")
    public void presence(@PathVariable String code, @Valid @RequestBody PresenceRequest req) {
        roomService.setPresence(code, req.uid(), req.connected());
    }

    @GetMapping("/{code}")
    public RoomDTO get(@PathVariable String code) {
        return toDto(roomService.getRoom(code));
    }

    // -------------------------------------------------------------- DTO

    public record RoomDTO(
            String code, String hostId, String status, int minPlayers, int maxPlayers, UUID matchId, long createdAt,
            Map<String, PlayerDTO> players) {}

    public record PlayerDTO(String id, String name, boolean ready, boolean isHost, boolean connected, long joinedAt, long lastSeen) {}

    private static RoomDTO toDto(Room r) {
        Map<String, PlayerDTO> players = new LinkedHashMap<>();
        for (RoomPlayer p : r.getPlayers()) {
            players.put(p.getUid(), new PlayerDTO(p.getUid(), p.getName(), p.isReady(), p.isHost(), p.isConnected(),
                    p.getJoinedAt() == null ? 0 : p.getJoinedAt().toEpochMilli(),
                    p.getLastSeen() == null ? 0 : p.getLastSeen().toEpochMilli()));
        }
        return new RoomDTO(r.getCode(), r.getHostId(), r.getStatus(), r.getMinPlayers(), r.getMaxPlayers(), r.getMatchId(),
                r.getCreatedAt() == null ? 0 : r.getCreatedAt().toEpochMilli(), players);
    }

    // -------------------------------------------------------------- requests

    public record Identity(@NotBlank String uid, @NotBlank String name) {}
    public record CreateRoomRequest(@NotNull Identity identity, Integer maxPlayers) {}
    public record JoinRequest(@NotNull Identity identity) {}
    public record UidRequest(@NotBlank String uid) {}
    public record ReadyRequest(@NotBlank String uid, boolean ready) {}
    public record StartRequest(@NotBlank String uid, Boolean requireAllReady) {}
    public record PresenceRequest(@NotBlank String uid, boolean connected) {}
}
