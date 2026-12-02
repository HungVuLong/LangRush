package com.langrush.service;

import com.langrush.domain.Room;
import com.langrush.domain.RoomPlayer;
import com.langrush.repository.MatchRepository;
import com.langrush.repository.RoomPlayerRepository;
import com.langrush.repository.RoomRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.ArrayList;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class RoomServiceTest {

    @Mock RoomRepository roomRepository;
    @Mock RoomPlayerRepository roomPlayerRepository;
    @Mock MatchRepository matchRepository;
    RoomService service;

    @BeforeEach void setup() {
        service = new RoomService(roomRepository, roomPlayerRepository, matchRepository);
        when(roomRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(roomPlayerRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(matchRepository.save(any())).thenAnswer(inv -> { com.langrush.domain.Match m = inv.getArgument(0); if (m.getId()==null) { m.setId(java.util.UUID.randomUUID()); } return m; });
    }

    private Room room(String code, String host, int max) {
        return Room.builder().code(code).hostId(host).status("LOBBY").minPlayers(2).maxPlayers(max).players(new ArrayList<>()).build();
    }

    @Test void roomCreation_uniqueCode_host() {
        when(roomRepository.existsByCode(anyString())).thenReturn(false);
        Room r = service.createRoom(new RoomService.Identity("alice", "Alice"), 8);
        assertThat(r.getCode()).matches("[A-HJ-NP-Z2-9]{5}");
        assertThat(r.getHostId()).isEqualTo("alice");
        assertThat(r.getStatus()).isEqualTo("LOBBY");
        assertThat(r.getMaxPlayers()).isEqualTo(8);
        assertThat(r.getPlayers().get(0).isHost()).isTrue();
        // player limit clamp 2..8
        assertThat(service.createRoom(new RoomService.Identity("a", "a"), 99).getMaxPlayers()).isEqualTo(8);
        assertThat(service.createRoom(new RoomService.Identity("a", "a"), 1).getMaxPlayers()).isEqualTo(2);
    }

    @Test void join_invalidAndFull() {
        Room r = room("ABC23", "alice", 8);
        when(roomRepository.findById("ABC23")).thenReturn(Optional.of(r));
        when(roomPlayerRepository.findByIdRoomCodeAndIdUid(anyString(), anyString())).thenReturn(Optional.empty());
        // invalid code
        assertThatThrownBy(() -> service.joinRoom("BAD", new RoomService.Identity("b", "B"))).isInstanceOf(RoomException.class);
        // not found
        when(roomRepository.findById("ZZZZZ")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.joinRoom("ZZZZZ", new RoomService.Identity("b", "B"))).isInstanceOf(RoomException.class);
    }

    @Test void playerLimit_max8() {
        Room r = room("ABC23", "alice", 8);
        for (int i = 0; i < 8; i++) r.getPlayers().add(RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "u" + i)).room(r).name("U").build());
        when(roomRepository.findById("ABC23")).thenReturn(Optional.of(r));
        assertThatThrownBy(() -> service.joinRoom("ABC23", new RoomService.Identity("new", "New")))
                .isInstanceOf(RoomException.class).hasFieldOrPropertyWithValue("code", RoomException.Code.ROOM_FULL);
    }

    @Test void readyState() {
        Room r = room("ABC23", "alice", 8);
        RoomPlayer p = RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "bob")).room(r).name("Bob").build();
        r.getPlayers().add(p);
        when(roomRepository.findById("ABC23")).thenReturn(Optional.of(r));
        service.setReady("ABC23", "bob", true);
        assertThat(p.isReady()).isTrue();
        assertThatThrownBy(() -> service.setReady("ABC23", "nobody", true)).isInstanceOf(RoomException.class);
    }

    @Test void hostPermissions_startMatch() {
        Room r = room("ABC23", "alice", 8);
        r.getPlayers().add(RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "alice")).room(r).name("A").ready(true).host(true).build());
        r.getPlayers().add(RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "bob")).room(r).name("B").ready(true).build());
        when(roomRepository.findById("ABC23")).thenReturn(Optional.of(r));
        // non-host cannot start
        assertThatThrownBy(() -> service.startMatch("ABC23", "bob", true)).isInstanceOf(RoomException.class).hasFieldOrPropertyWithValue("code", RoomException.Code.NOT_HOST);
        // host can start
        UUID matchId = service.startMatch("ABC23", "alice", true);
        assertThat(matchId).isNotNull();
        assertThat(r.getStatus()).isEqualTo("IN_MATCH");
    }

    @Test void notEnoughPlayers_notReady() {
        Room r = room("ABC23", "alice", 8);
        r.getPlayers().add(RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "alice")).room(r).name("A").host(true).ready(true).build());
        when(roomRepository.findById("ABC23")).thenReturn(Optional.of(r));
        assertThatThrownBy(() -> service.startMatch("ABC23", "alice", true)).isInstanceOf(RoomException.class); // min 2
        Room r2 = room("ABC23", "alice", 8);
        r2.getPlayers().add(RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "alice")).room(r2).name("A").host(true).ready(true).build());
        r2.getPlayers().add(RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "bob")).room(r2).name("B").ready(false).build());
        when(roomRepository.findById("ABC23")).thenReturn(Optional.of(r2));
        assertThatThrownBy(() -> service.startMatch("ABC23", "alice", true)).isInstanceOf(RoomException.class); // not all ready
    }

    @Test void disconnect_andHostTransfer_andEmpty() {
        Room r = room("ABC23", "alice", 8);
        RoomPlayer a = RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "alice")).room(r).name("A").host(true).build();
        RoomPlayer b = RoomPlayer.builder().id(new RoomPlayer.RoomPlayerId("ABC23", "bob")).room(r).name("B").build();
        r.getPlayers().add(a); r.getPlayers().add(b);
        when(roomRepository.findById("ABC23")).thenReturn(Optional.of(r));
        when(roomPlayerRepository.findByIdRoomCodeAndIdUid("ABC23", "alice")).thenReturn(Optional.of(a));
        service.setPresence("ABC23", "alice", false);
        assertThat(a.isConnected()).isFalse();
        service.leaveRoom("ABC23", "alice"); // host leaves
        assertThat(r.getHostId()).isEqualTo("bob");
        service.leaveRoom("ABC23", "bob");
        verify(roomRepository, atLeastOnce()).delete(any()); // empty room removed
    }
}



