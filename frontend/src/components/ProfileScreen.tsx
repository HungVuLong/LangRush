import { useEffect, useState } from 'react';
import { apiClient } from '../lib/api';

interface Progression {
  userId: string; xp: number; level: number; xpToNextLevel: number; xpForCurrentLevel: number;
  matchesPlayed: number; wins: number; losses: number; draws: number; correctCount: number; incorrectCount: number; vocabMastered: number; winRate: number;
}
interface MatchHistory {
  matchId: string; matchType: string; status: string; startedAt: string; finishedAt: string | null;
  winnerId: string | null; winner: boolean; position: number | null; correctCount: number | null; incorrectCount: number | null; finalRank: number | null;
}
interface VocabProgress { vocabularyId: string; japanese: string; english: string; easeFactor: number; intervalDays: number; reviewsCount: number; lastReviewedAt: string | null; nextReviewAt: string | null; }
interface LearningStats { vocabularyCount: number; dueForReview: number; mastered: number; totalCorrectReviews: number; }
interface LeaderEntry { userId: string; username: string; xp: number; level: number; wins: number; losses: number; matchesPlayed: number; rank: number; }
interface Profile { id: string; username: string; displayName: string | null; avatarUrl: string | null; email: string | null; role: string; }

export function ProfileScreen({ userId, onExit }: { userId?: string; onExit?: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [prog, setProg] = useState<Progression | null>(null);
  const [matches, setMatches] = useState<MatchHistory[]>([]);
  const [vocab, setVocab] = useState<VocabProgress[]>([]);
  const [learning, setLearning] = useState<LearningStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await apiClient.get<Profile>('users/me').catch(() => null);
        const id = userId ?? me?.id;
        const [p, prog, mh, vp, ls, lb] = await Promise.all([
          me ? Promise.resolve(me) : Promise.resolve(null),
          id ? apiClient.get<Progression>(`users/${id}/progression`).catch(() => apiClient.get<Progression>('progression').catch(() => null)) : apiClient.get<Progression>('progression').catch(() => null),
          id ? apiClient.get<{ content: MatchHistory[] }>(`users/${id}/matches`).then((r) => r.content).catch(() => []) : Promise.resolve([]),
          id ? apiClient.get<VocabProgress[]>(`users/${id}/vocabulary-progress`).catch(() => []) : Promise.resolve([]),
          apiClient.get<LearningStats>('learning-stats').catch(() => null),
          apiClient.get<{ content: LeaderEntry[] }>('leaderboard').then((r) => r.content).catch(() => []),
        ]);
        if (cancelled) return;
        setProfile(p); setProg(prog); setMatches(mh); setVocab(vp); setLearning(ls); setLeaderboard(lb);
      } catch (e) { if (!cancelled) setError((e as Error).message); }
    })();
    return () => { cancelled = true; };
  }, [userId]);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Profile & Progression</h1>
        {onExit && <button className="px-3 py-1 border rounded" onClick={onExit}>Exit</button>}
      </div>
      {error && <div role="alert" className="p-3 border border-red-200 bg-red-50 text-red-700 rounded">{error}</div>}

      <section className="p-4 border rounded-lg">
        <h2 className="font-semibold mb-2">Profile</h2>
        <div className="text-sm">Username: {profile?.username ?? '—'}</div>
        <div className="text-sm">Display: {profile?.displayName ?? '—'}</div>
        <div className="text-sm">Role: {profile?.role ?? '—'}</div>
      </section>

      <section className="p-4 border rounded-lg">
        <h2 className="font-semibold mb-2">XP & Level</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
          <div><div className="text-2xl font-bold">{prog?.level ?? 1}</div>Level</div>
          <div><div className="text-2xl font-bold">{prog?.xp ?? 0}</div>XP</div>
          <div><div className="text-2xl font-bold">{prog?.xpToNextLevel ?? 100}</div>XP to next</div>
          <div><div className="text-2xl font-bold">{prog?.winRate ?? 0}%</div>Win rate</div>
          <div>Matches {prog?.matchesPlayed ?? 0}</div>
          <div>Wins {prog?.wins ?? 0} · Losses {prog?.losses ?? 0} · Draws {prog?.draws ?? 0}</div>
          <div>Correct {prog?.correctCount ?? 0} · Wrong {prog?.incorrectCount ?? 0}</div>
          <div>Vocab mastered {prog?.vocabMastered ?? 0}</div>
        </div>
      </section>

      <section className="p-4 border rounded-lg">
        <h2 className="font-semibold mb-2">Learning statistics</h2>
        <div className="text-sm">Vocabulary {learning?.vocabularyCount ?? 0} · Due {learning?.dueForReview ?? 0} · Mastered {learning?.mastered ?? 0} · Reviews {learning?.totalCorrectReviews ?? 0}</div>
      </section>

      <section className="p-4 border rounded-lg">
        <h2 className="font-semibold mb-2">Match history</h2>
        {matches.length === 0 ? <div className="text-sm text-gray-500">No matches.</div> : (
          <ul className="space-y-1 text-sm">
            {matches.map((m) => <li key={m.matchId}>{m.matchType} · {m.status} · {m.winner ? 'WIN' : 'loss'} · pos {m.position ?? '—'} · {m.correctCount ?? 0}/{m.incorrectCount ?? 0} · rank {m.finalRank ?? '—'}</li>)}
          </ul>
        )}
      </section>

      <section className="p-4 border rounded-lg">
        <h2 className="font-semibold mb-2">Vocabulary progress</h2>
        {vocab.length === 0 ? <div className="text-sm text-gray-500">No vocabulary progress.</div> : (
          <ul className="space-y-1 text-sm">
            {vocab.slice(0, 50).map((v) => <li key={v.vocabularyId}>{v.japanese} — {v.english} · ease {v.easeFactor} · reviews {v.reviewsCount} · interval {v.intervalDays}d</li>)}
          </ul>
        )}
      </section>

      <section className="p-4 border rounded-lg">
        <h2 className="font-semibold mb-2">Leaderboard</h2>
        {leaderboard.length === 0 ? <div className="text-sm text-gray-500">No leaderboard data.</div> : (
          <ol className="space-y-1 text-sm">
            {leaderboard.map((l) => <li key={l.userId}>#{l.rank} {l.username} · Lv{l.level} · {l.xp} XP · {l.wins}W/{l.losses}L</li>)}
          </ol>
        )}
      </section>
    </div>
  );
}

export default ProfileScreen;
