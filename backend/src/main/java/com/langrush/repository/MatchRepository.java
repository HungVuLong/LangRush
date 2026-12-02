package com.langrush.repository;

import com.langrush.domain.Match;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface MatchRepository extends JpaRepository<Match, UUID> {

    List<Match> findByStatus(String status);

    @Query("SELECT m FROM Match m WHERE m.winner.id = :userId ORDER BY m.startedAt DESC")
    Page<Match> findByWinnerId(@Param("userId") UUID userId, Pageable pageable);

    @Query("SELECT DISTINCT m FROM Match m JOIN m.participants p WHERE p.user.id = :userId ORDER BY m.startedAt DESC")
    Page<Match> findByParticipantId(@Param("userId") UUID userId, Pageable pageable);

    @Query("SELECT m FROM Match m WHERE m.id = :id")
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Match> findByIdForUpdate(@Param("id") UUID id);

    @Query("SELECT m FROM Match m LEFT JOIN FETCH m.participants WHERE m.id = :id")
    Optional<Match> findByIdWithParticipants(@Param("id") UUID id);
}




