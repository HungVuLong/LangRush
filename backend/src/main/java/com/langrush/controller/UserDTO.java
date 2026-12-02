package com.langrush.controller;

import com.langrush.domain.User;

import java.time.Instant;
import java.util.UUID;

/** Safe user DTO. NEVER exposes passwordHash. */
public record UserDTO(
        UUID id, String username, String displayName, String avatarUrl, String email, String role, Instant createdAt, Instant lastLoginAt
) {
    public static UserDTO from(User u) {
        return new UserDTO(u.getId(), u.getUsername(), u.getDisplayName(), u.getAvatarUrl(), u.getEmail(),
                u.getRole(), u.getCreatedAt(), u.getLastLoginAt());
    }
}
