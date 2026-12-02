package com.langrush.controller;

import com.langrush.domain.User;
import com.langrush.service.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/** P07 auth APIs. Public /api/auth. PostgreSQL. Spring Security. NO Firebase. */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public UserDTO register(@Valid @RequestBody RegisterRequest req) {
        return UserDTO.from(authService.register(req.username(), req.password(), req.email(), req.displayName()));
    }

    @PostMapping("/login")
    public UserDTO login(@Valid @RequestBody LoginRequest req) {
        return UserDTO.from(authService.login(req.username(), req.password()));
    }

    @org.springframework.security.access.prepost.PreAuthorize("isAuthenticated()")
    @GetMapping("/me")
    public UserDTO me(Authentication authentication) {
        return UserDTO.from(authService.requireUser(authentication));
    }

    public record RegisterRequest(@NotBlank String username, @NotBlank String password, String email, String displayName) {}
    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}
}

