package com.langrush.security;

import com.langrush.domain.User;
import com.langrush.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

/** PostgreSQL-backed authentication. NO Firebase. */
@Service
@RequiredArgsConstructor
public class PgUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));
        String role = user.getRole() == null || user.getRole().isBlank() ? "USER" : user.getRole();
        String password = user.getPasswordHash() == null ? "" : user.getPasswordHash();
        return org.springframework.security.core.userdetails.User
                .withUsername(user.getUsername())
                .password(password)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_" + role)))
                .accountExpired(false).accountLocked(false).credentialsExpired(false).disabled(false)
                .build();
    }
}
