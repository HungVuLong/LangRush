import { useEffect, useState } from 'react';
import { apiClient } from '../lib/api';

interface SrsItem { vocabularyId: string; japanese: string; english: string; difficulty: string; easeFactor: number; intervalDays: number; reviewsCount: number; nextReviewAt: string | null; }
interface SrsReview { id: string; vocabularyId: string; correct: boolean; createdAt: string; }
interface Accuracy { total: number; correct: number; incorrect: number; accuracy: number; }

/** P08 frontend review interface. Kept separate from racing. Reuses P04 questions + P08 SRS APIs. */
export function ReviewScreen({ onExit }: { onExit?: () => void }) {
  const [queue, setQueue] = useState<SrsItem[]>([]);
  const [accuracy, setAccuracy] = useState<Accuracy | null>(null);
  const [history, setHistory] = useState<SrsReview[]>([]);
  const [incorrect, setIncorrect] = useState<SrsReview[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [q, a, h, inc] = await Promise.all([
        apiClient.get<SrsItem[]>('srs/queue').catch(() => apiClient.get<SrsItem[]>('srs/due').catch(() => [])),
        apiClient.get<Accuracy>('srs/accuracy').catch(() => null),
        apiClient.get<SrsReview[]>('srs/history').catch(() => []),
        apiClient.get<SrsReview[]>('srs/incorrect').catch(() => []),
      ]);
      setQueue(q); setAccuracy(a); setHistory(h); setIncorrect(inc);
    } catch (e) { setError((e as Error).message); }
  };

  useEffect(() => { void load(); }, []);

  const review = async (vocabularyId: string, correct: boolean) => {
    try { await apiClient.post('srs/review', { vocabularyId, correct }); await load(); }
    catch (e) { setError((e as Error).message); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Spaced Repetition Review</h1>
        {onExit && <button className="px-3 py-1 border rounded" onClick={onExit}>Exit</button>}
      </div>
      {error && <div role="alert" className="p-3 border border-red-200 bg-red-50 text-red-700 rounded">{error}</div>}

      <section className="p-4 border rounded-lg text-sm">
        <strong>Recall accuracy:</strong> {accuracy ? `${Math.round(accuracy.accuracy * 100)}% (${accuracy.correct}/${accuracy.total})` : '—'}
        {' · '}<strong>Missed:</strong> {incorrect.length}
      </section>

      <section className="p-4 border rounded-lg">
        <h2 className="font-semibold mb-2">Review queue ({queue.length})</h2>
        {queue.length === 0 ? <div className="text-sm text-gray-500">Nothing due. Missed words reappear soon.</div> : (
          <ul className="space-y-2">
            {queue.map((v) => (
              <li key={v.vocabularyId} className="flex items-center justify-between border rounded p-2 text-sm">
                <span>{v.japanese} — {v.english} · Lv difficulty {v.difficulty} · ease {v.easeFactor} · reviews {v.reviewsCount} · interval {v.intervalDays}d</span>
                <span className="flex gap-1">
                  <button className="px-2 py-1 border rounded text-green-700" onClick={() => review(v.vocabularyId, true)}>Recall ✓</button>
                  <button className="px-2 py-1 border rounded text-red-700" onClick={() => review(v.vocabularyId, false)}>Missed ✗</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="p-4 border rounded-lg text-sm">
        <h2 className="font-semibold mb-2">Review history ({history.length})</h2>
        {history.length === 0 ? <div className="text-gray-500">No reviews yet.</div> : (
          <ul className="space-y-1">{history.slice(0, 30).map((r) => <li key={r.id}>{r.correct ? '✓' : '✗'} {new Date(r.createdAt).toLocaleString()}</li>)}</ul>
        )}
      </section>
    </div>
  );
}

export default ReviewScreen;
