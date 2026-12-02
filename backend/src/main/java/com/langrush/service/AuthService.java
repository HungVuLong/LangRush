package com.langrush.service;

import com.langrush.domain.User;
import com.langrush.domain.UserProgression;
import com.langrush.repository.UserProgressionRepository;
import com.langrush.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/** P07 auth. PostgreSQL + Spring Security. NO Firebase. */
@Service
@RequiredArgsConstructor
@Transactional
public class AuthService {

    private final UserRepository userRepository;
    private final UserProgressionRepository progressionRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;

    public record AuthResult(User user, String message) {}

    public User register(String username, String password, String email, String displayName) {
        if (username == null || username.isBlank()) throw new IllegalArgumentException("username required");
        if (username.length() < 3 || username.length() > 100) throw new IllegalArgumentException("username 3-100");
        if (password == null || password.length() < 6) throw new IllegalArgumentException("password >= 6");
        if (userRepository.existsByUsername(username)) throw new IllegalArgumentException("username already taken");

        User user = User.builder()
                .username(username)
                .displayName(displayName == null || displayName.isBlank() ? username : displayName)
                .email(email)
                .passwordHash(passwordEncoder.encode(password))
                .firebaseUid("pg-" + UUID.randomUUID()) // not Firebase; satisfies legacy non-null historically
                .role("USER")
                .build();
        User saved = userRepository.save(user);
        progressionRepository.save(UserProgression.builder().userId(saved.getId()).build());
        return saved;
    }

    public User login(String username, String password) {
        try {
            authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(username, password));
        } catch (BadCredentialsException e) {
            throw new BadCredentialsException("Invalid credentials");
        }
        User user = userRepository.findByUsername(username).orElseThrow(() -> new BadCredentialsException("Invalid credentials"));
        user.setLastLoginAt(Instant.now());
        return userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public User requireUser(org.springframework.security.core.Authentication auth) {
        if (auth == null || !auth.isAuthenticated() || auth.getName() == null) throw new IllegalArgumentException("Not authenticated");
        return userRepository.findByUsername(auth.getName()).orElseThrow(() -> new IllegalArgumentException("User not found"));
    }
}
