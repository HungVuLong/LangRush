package com.langrush.service;

import com.langrush.domain.User;
import com.langrush.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.NoSuchElementException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class UserService {

    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public User get(UUID id) { return userRepository.findById(id).orElseThrow(() -> new NoSuchElementException("User not found")); }

    @Transactional(readOnly = true)
    public User getByUsername(String username) { return userRepository.findByUsername(username).orElseThrow(() -> new NoSuchElementException("User not found")); }

    @Transactional(readOnly = true)
    public User require(String username) { return getByUsername(username); }

    public User updateProfile(UUID id, String displayName, String avatarUrl, String email) {
        User u = get(id);
        if (displayName != null) { if (displayName.length() > 100) throw new IllegalArgumentException("displayName <=100"); u.setDisplayName(displayName); }
        if (avatarUrl != null) { if (avatarUrl.length() > 500) throw new IllegalArgumentException("avatarUrl <=500"); u.setAvatarUrl(avatarUrl); }
        if (email != null) { if (email.length() > 255) throw new IllegalArgumentException("email <=255"); u.setEmail(email); }
        return userRepository.save(u);
    }
}
