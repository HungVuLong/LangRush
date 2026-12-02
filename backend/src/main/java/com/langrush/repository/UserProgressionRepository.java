package com.langrush.repository;

import com.langrush.domain.UserProgression;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserProgressionRepository extends JpaRepository<UserProgression, UUID> {

    @Query("SELECT p FROM UserProgression p WHERE p.userId = :userId")
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<UserProgression> findByIdForUpdate(UUID userId);

    @Query("SELECT p FROM UserProgression p ORDER BY p.xp DESC, p.level DESC, p.wins DESC, p.userId ASC")
    Page<UserProgression> findLeaderboard(Pageable pageable);
}
