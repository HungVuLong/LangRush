package com.langrush.repository;

import com.langrush.domain.RoomPlayer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface RoomPlayerRepository extends JpaRepository<RoomPlayer, RoomPlayer.RoomPlayerId> {
    Optional<RoomPlayer> findByIdRoomCodeAndIdUid(String roomCode, String uid);
}
