package com.langrush.controller;

import com.langrush.domain.User;
import com.langrush.service.AuthService;
import com.langrush.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** P07 profile APIs. Protected. PostgreSQL. DTOs. @Valid. */
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final AuthService authService;

    @GetMapping("/me")
    public UserDTO me(Authentication authentication) { return UserDTO.from(authService.requireUser(authentication)); }

    @GetMapping("/{id}")
    public UserDTO get(@PathVariable UUID id) { return UserDTO.from(userService.get(id)); }

    @PutMapping("/me")
    public UserDTO updateMe(Authentication authentication, @Valid @RequestBody UpdateProfileRequest req) {
        User user = authService.requireUser(authentication);
        return UserDTO.from(userService.updateProfile(user.getId(), req.displayName(), req.avatarUrl(), req.email()));
    }

    public record UpdateProfileRequest(String displayName, String avatarUrl, String email) {}
}
