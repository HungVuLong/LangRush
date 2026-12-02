package com.langrush.repository;

import com.langrush.domain.MatchParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface MatchParticipantRepository extends JpaRepository<MatchParticipant, UUID> {

    List<MatchParticipant> findByMatchId(UUID matchId);

    Optional<MatchParticipant> findByMatchIdAndUserId(UUID matchId, UUID userId);

    @Query("SELECT p FROM MatchParticipant p WHERE p.match.id = :matchId ORDER BY p.position DESC")
    List<MatchParticipant> findByMatchIdOrderByPositionDesc(@Param("matchId") UUID matchId);
}