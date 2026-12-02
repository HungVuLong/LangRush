package com.langrush.repository;

import com.langrush.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByFirebaseUid(String firebaseUid);
    Optional<User> findByUsername(String username);
    boolean existsByFirebaseUid(String firebaseUid);
    boolean existsByUsername(String username);
}