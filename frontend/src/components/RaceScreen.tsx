import { GameCanvas } from './GameCanvas';
import { MAX_STEPS } from '../game-core';

interface Opponent { id: string; username?: string; position: number; stunned?: boolean; connected?: boolean; finished?: boolean; rank?: number | null; }

interface RaceScreenProps {
  raceState: { checkpoint: number; totalCheckpoints: number; position: number; correct: number; incorrect: number; isStunned?: boolean; stunRemaining?: number };
  opponents?: Opponent[];
  onApproach: () => void;
  onQuit: () => void;
}

/** P10 HUD. Current position + (optional P06) opponent positions + status. No mechanic change. */
export const RaceScreen: React.FC<RaceScreenProps> = ({ raceState, opponents = [], onApproach, onQuit }) => {
  const stunned = raceState.isStunned ?? false;
  return (
    <div className="space-y-4">
      <section className="bg-white dark:bg-gray-800 rounded-2xl shadow border p-4" aria-label="HUD">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <span className="font-medium"><strong>Checkpoint {Math.min(raceState.checkpoint + 1, raceState.totalCheckpoints)}/{raceState.totalCheckpoints}</strong></span>
          <span><strong>You</strong> {raceState.position}/{MAX_STEPS}</span>
          <span className={stunned ? 'text-red-600 font-medium' : 'text-gray-500'}>{stunned ? `Stunned ${((raceState.stunRemaining ?? 0) / 1000).toFixed(1)}s` : 'Active'}</span>
          <span className="text-green-600">✓ {raceState.correct}</span>
          <span className="text-red-600">✗ {raceState.incorrect}</span>
        </div>
        {/* progress bar */}
        <div className="mt-2 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden" role="progressbar" aria-valuenow={raceState.position} aria-valuemin={0} aria-valuemax={MAX_STEPS}>
          <div className="h-full bg-blue-600" style={{ width: `${Math.max(0, Math.min(100, (raceState.position / MAX_STEPS) * 100))}%` }} />
        </div>
      </section>

      {opponents.length > 0 && (
        <section className="bg-white dark:bg-gray-800 rounded-2xl shadow border p-4" aria-label="Opponent positions">
          <h2 className="font-semibold text-sm mb-2">Opponents</h2>
          <ul className="space-y-1 text-sm">
            {opponents.map((o) => (
              <li key={o.id} className="flex items-center justify-between">
                <span>{o.username ?? o.id}{o.finished ? ' · finished' : ''}{o.rank ? ` · #${o.rank}` : ''}</span>
                <span className="font-mono">
                  {o.position}/{MAX_STEPS} {o.stunned ? '· stunned' : ''} {o.connected === false ? '· offline' : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow border p-4">
        <GameCanvas raceState={raceState} />
      </div>

      <div className="flex gap-3">
        <button onClick={onApproach} disabled={raceState.checkpoint >= raceState.totalCheckpoints || stunned}
          className="flex-1 py-3 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">
          {raceState.checkpoint >= raceState.totalCheckpoints ? 'Race Finished' : `Approach checkpoint ${raceState.checkpoint + 1}`}
        </button>
        <button onClick={onQuit} className="px-6 py-3 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">Quit</button>
      </div>
    </div>
  );
};
