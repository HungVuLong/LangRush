package com.langrush.repository;

import com.langrush.domain.MatchEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface MatchEventRepository extends JpaRepository<MatchEvent, UUID> {
    boolean existsByMatchIdAndIdempotencyKey(UUID matchId, String idempotencyKey);
    List<MatchEvent> findByMatchIdOrderByCreatedAtAsc(UUID matchId);
}
