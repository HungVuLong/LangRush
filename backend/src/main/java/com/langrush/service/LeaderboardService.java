package com.langrush.service;

import com.langrush.domain.User;
import com.langrush.domain.UserProgression;
import com.langrush.repository.UserProgressionRepository;
import com.langrush.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class LeaderboardService {

    private final UserProgressionRepository progressionRepository;
    private final UserRepository userRepository;

    public record LeaderboardEntry(java.util.UUID userId, String username, long xp, int level, int wins, int losses, int matchesPlayed, int rank) {}

    @Transactional(readOnly = true)
    public Page<LeaderboardEntry> leaderboard(Pageable pageable) {
        Page<UserProgression> page = progressionRepository.findLeaderboard(pageable);
        int startRank = pageable.getPageNumber() * pageable.getPageSize();
        List<LeaderboardEntry> content = page.getContent().stream().map(p -> {
            String username = userRepository.findById(p.getUserId()).map(User::getUsername).orElse("unknown");
            int rank = startRank + 1 + page.getContent().indexOf(p);
            return new LeaderboardEntry(p.getUserId(), username, p.getXp(), p.getLevel(), p.getWins(), p.getLosses(), p.getMatchesPlayed(), rank);
        }).toList();
        return new PageImpl<>(content, pageable, page.getTotalElements());
    }
}
