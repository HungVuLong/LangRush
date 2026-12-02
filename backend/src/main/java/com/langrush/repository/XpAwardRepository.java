package com.langrush.repository;

import com.langrush.domain.XpAward;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface XpAwardRepository extends JpaRepository<XpAward, UUID> {
    boolean existsByUserIdAndIdempotencyKey(UUID userId, String idempotencyKey);
    boolean existsByUserIdAndMatchIdAndSource(UUID userId, UUID matchId, String source);
    List<XpAward> findByUserIdOrderByCreatedAtDesc(UUID userId);
    List<XpAward> findByMatchId(UUID matchId);
}
