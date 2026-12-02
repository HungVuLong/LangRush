package com.langrush.service;

import com.langrush.domain.Match;
import com.langrush.domain.Room;
import com.langrush.domain.RoomPlayer;
import com.langrush.repository.MatchRepository;
import com.langrush.repository.RoomPlayerRepository;
import com.langrush.repository.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * P05 multiplayer lobby — PostgreSQL ONLY. No Firebase. No synchronized gameplay.
 * 2–8 players. Room code. Host. Ready. Presence. Status. Host permissions. Validation.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class RoomService {

    public static final int MIN_PLAYERS = 2;
    public static final int MAX_PLAYERS = 8;
    public static final int CODE_LENGTH = 5;
    public static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final RoomRepository roomRepository;
    private final RoomPlayerRepository roomPlayerRepository;
    private final MatchRepository matchRepository;

    private final SecureRandom secureRandom = new SecureRandom();

    // -------------------------------------------------------------- create

    public Room createRoom(Identity identity, Integer maxPlayers) {
        validateIdentity(identity);
        int max = clampMax(maxPlayers == null ? MAX_PLAYERS : maxPlayers);

        for (int attempt = 0; attempt < 16; attempt++) {
            String code = generateRoomCode();
            if (roomRepository.existsByCode(code)) continue;
            Room room = Room.builder()
                    .code(code).hostId(identity.uid()).status("LOBBY")
                    .minPlayers(MIN_PLAYERS).maxPlayers(max).createdAt(Instant.now())
                    .build();
            RoomPlayer host = player(room, identity, true);
            room.getPlayers().add(host);
            Room saved = roomRepository.save(room);
            return saved;
        }
        throw new RoomException(RoomException.Code.UNKNOWN, "Could not allocate unique room code");
    }

    // -------------------------------------------------------------- join

    public Room joinRoom(String code, Identity identity) {
        validateIdentity(identity);
        String norm = normalize(code);
        if (!isValidRoomCode(norm)) throw new RoomException(RoomException.Code.INVALID_ROOM_CODE, "Invalid room code");
        Room room = roomRepository.findById(norm).orElseThrow(() -> new RoomException(RoomException.Code.ROOM_NOT_FOUND, "No room " + norm));

        if ("CLOSED".equals(room.getStatus())) throw new RoomException(RoomException.Code.ROOM_CLOSED, "Room closed");
        if (!"LOBBY".equals(room.getStatus())) throw new RoomException(RoomException.Code.ALREADY_STARTED, "Room not joinable");
        if (roomPlayerRepository.findByIdRoomCodeAndIdUid(norm, identity.uid()).isPresent())
            throw new RoomException(RoomException.Code.ALREADY_IN_ROOM, "Already in room");
        if (room.getPlayers().size() >= room.getMaxPlayers())
            throw new RoomException(RoomException.Code.ROOM_FULL, "Room full (max " + room.getMaxPlayers() + ")");

        RoomPlayer p = player(room, identity, false);
        room.getPlayers().add(p);
        return roomRepository.save(room);
    }

    // -------------------------------------------------------------- leave

    public void leaveRoom(String code, String uid) {
        String norm = normalize(code);
        Room room = roomRepository.findById(norm).orElse(null);
        if (room == null) return;
        RoomPlayer leaving = room.getPlayers().stream().filter(p -> p.getUid().equals(uid)).findFirst().orElse(null);
        if (leaving == null) return;

        boolean wasHost = room.getHostId().equals(uid);
        room.getPlayers().removeIf(p -> p.getUid().equals(uid));
        roomPlayerRepository.delete(leaving);

        if (room.getPlayers().isEmpty()) {
            room.setStatus("CLOSED");
            roomRepository.save(room);
            roomRepository.delete(room); // empty room cleanup
            return;
        }

        if (wasHost) {
            String newHost = room.getPlayers().get(0).getUid();
            room.setHostId(newHost);
            for (RoomPlayer p : room.getPlayers()) p.setHost(p.getUid().equals(newHost));
        }
        roomRepository.save(room);
    }

    // -------------------------------------------------------------- ready

    public void setReady(String code, String uid, boolean ready) {
        String norm = normalize(code);
        Room room = roomRepository.findById(norm).orElseThrow(() -> new RoomException(RoomException.Code.ROOM_NOT_FOUND, "No room"));
        RoomPlayer p = room.getPlayers().stream().filter(x -> x.getUid().equals(uid)).findFirst()
                .orElseThrow(() -> new RoomException(RoomException.Code.INVALID_PLAYER, "Not in room"));
        if (!"LOBBY".equals(room.getStatus())) throw new RoomException(RoomException.Code.ALREADY_STARTED, "Not in lobby");
        p.setReady(ready);
        p.setConnected(true);
        p.setLastSeen(Instant.now());
        roomRepository.save(room);
    }

    // -------------------------------------------------------------- start

    public UUID startMatch(String code, String uid, boolean requireAllReady) {
        String norm = normalize(code);
        Room room = roomRepository.findById(norm).orElseThrow(() -> new RoomException(RoomException.Code.ROOM_NOT_FOUND, "No room"));

        if (!room.getHostId().equals(uid)) throw new RoomException(RoomException.Code.NOT_HOST, "Only host can start");
        if (!"LOBBY".equals(room.getStatus())) throw new RoomException(RoomException.Code.ALREADY_STARTED, "Already started");
        int n = room.getPlayers().size();
        if (n < room.getMinPlayers()) throw new RoomException(RoomException.Code.NOT_ENOUGH_PLAYERS, "Need >= " + room.getMinPlayers());
        if (n > room.getMaxPlayers()) throw new RoomException(RoomException.Code.ROOM_FULL, "Too many players");
        if (requireAllReady && room.getPlayers().stream().anyMatch(p -> !p.isReady()))
            throw new RoomException(RoomException.Code.PLAYERS_NOT_READY, "Not all players ready");

        Match match = matchRepository.save(Match.builder()
                .matchType("party").status("in_progress").startedAt(Instant.now()).build());

        room.setStatus("STARTING");
        room.setMatchId(match.getId());
        roomRepository.save(room);
        room.setStatus("IN_MATCH");
        roomRepository.save(room);
        return match.getId();
    }

    public void closeRoom(String code, String uid) {
        String norm = normalize(code);
        Room room = roomRepository.findById(norm).orElse(null);
        if (room == null) return;
        if (!room.getHostId().equals(uid)) throw new RoomException(RoomException.Code.NOT_HOST, "Only host can close");
        room.setStatus("CLOSED");
        roomRepository.save(room);
    }

    // -------------------------------------------------------------- presence

    public void setPresence(String code, String uid, boolean connected) {
        String norm = normalize(code);
        roomPlayerRepository.findByIdRoomCodeAndIdUid(norm, uid).ifPresent(p -> {
            p.setConnected(connected);
            p.setLastSeen(Instant.now());
            roomPlayerRepository.save(p);
        });
    }

    // -------------------------------------------------------------- query

    @Transactional(readOnly = true)
    public Room getRoom(String code) {
        return roomRepository.findById(normalize(code)).orElseThrow(() -> new RoomException(RoomException.Code.ROOM_NOT_FOUND, "No room"));
    }

    // -------------------------------------------------------------- helpers

    public record Identity(String uid, String name) {}

    private RoomPlayer player(Room room, Identity identity, boolean host) {
        return RoomPlayer.builder()
                .id(new RoomPlayer.RoomPlayerId(room.getCode(), identity.uid()))
                .room(room).name(identity.name().trim().substring(0, Math.min(32, identity.name().trim().length())))
                .ready(false).host(host).connected(true).joinedAt(Instant.now()).lastSeen(Instant.now())
                .build();
    }

    private void validateIdentity(Identity identity) {
        if (identity == null || identity.uid() == null || identity.uid().isBlank())
            throw new RoomException(RoomException.Code.UNAUTHENTICATED, "Missing uid");
        String name = identity.name() == null ? "" : identity.name().trim();
        if (name.length() < 1 || name.length() > 32) throw new RoomException(RoomException.Code.INVALID_NAME, "Name 1-32");
    }

    public String generateRoomCode() {
        StringBuilder sb = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) sb.append(CODE_ALPHABET.charAt(secureRandom.nextInt(CODE_ALPHABET.length())));
        return sb.toString();
    }

    public boolean isValidRoomCode(String code) { return code != null && code.matches("[A-HJ-NP-Z2-9]{5}"); }
    public String normalize(String code) { return code == null ? "" : code.trim().toUpperCase().replaceAll("\\s+", ""); }

    private int clampMax(int n) { return Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, n)); }

    public static List<String> statuses() { return List.of("LOBBY", "STARTING", "IN_MATCH", "FINISHED", "CLOSED"); }
}
