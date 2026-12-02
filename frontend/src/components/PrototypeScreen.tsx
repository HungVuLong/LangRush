import { useRef, useState } from 'react';
import { PrototypeCanvas } from './PrototypeCanvas';
import type { PrototypeCanvasHandle } from './PrototypeCanvas';
import { PATHS, TOTAL_CHECKPOINTS, MAX_STEPS } from '../game-core';
import type { PathId, RaceState } from '../game-core';

/**
 * P02 standalone single-player 2D prototype screen.
 * No auth, no multiplayer, no SRS, no AI. Reuses game-core PATHS (configurable).
 */
export function PrototypeScreen({ onExit }: { onExit?: () => void }) {
  const canvasRef = useRef<PrototypeCanvasHandle>(null);
  const [race, setRace] = useState<RaceState>({ position: 0, currentCheckpoint: 0, status: 'active', stunEndsAt: 0 });
  const [finished, setFinished] = useState(false);
  const [lastRoute, setLastRoute] = useState<string>('—');

  const choose = (pathId: PathId) => {
    const next = canvasRef.current?.applyOutcome(pathId, true) ?? null;
    if (next) setRace(next);
    setLastRoute(`${PATHS[pathId]?.label ?? pathId}`);
  };

  const restart = () => {
    canvasRef.current?.resetRace();
    setFinished(false);
    setLastRoute('—');
    setRace({ position: 0, currentCheckpoint: 0, status: 'active', stunEndsAt: 0 });
  };

  const stunned = race.status === 'stunned';
  const canAct = race.status === 'active' && !finished;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold">LangRush — P02 2D Prototype</h1>
        {onExit && (
          <button onClick={onExit} className="px-3 py-1 border rounded text-sm">Exit</button>
        )}
      </div>

      {/* HUD */}
      <div className="flex flex-wrap gap-3 text-sm bg-gray-900 text-gray-100 rounded-lg p-3 font-mono">
        <span><strong>Step</strong> {race.position}/{MAX_STEPS}</span>
        <span><strong>Checkpoint</strong> {Math.min(race.currentCheckpoint + 1, TOTAL_CHECKPOINTS)}/{TOTAL_CHECKPOINTS}</span>
        <span><strong>Status</strong> {race.status}{stunned ? ' (stunned)' : ''}</span>
        <span><strong>Last route</strong> {lastRoute}</span>
        <span><strong>{finished ? 'FINISHED' : 'Racing'}</strong></span>
      </div>

      <PrototypeCanvas
        ref={canvasRef}
        onStateChange={(s) => setRace(s)}
        onFinish={() => setFinished(true)}
      />

      {/* Route choices */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(['easy', 'medium', 'hard'] as PathId[]).map((id) => {
          const p = PATHS[id];
          return (
            <button
              key={id}
              disabled={!canAct}
              onClick={() => choose(id)}
              className="p-4 rounded-lg border text-left hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label={`${p.label} route: +${p.step}${p.back ? ` / -${p.back}` : ''}, stun ${p.stun / 1000}s`}
            >
              <div className="flex justify-between">
                <span className="font-semibold">{p.label}</span>
                <span className="font-mono text-xs">{p.icon}</span>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Correct +{p.step}{p.back ? ` · Wrong −${p.back}` : ''} · Wrong stun {p.stun / 1000}s
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex gap-3">
        <button onClick={restart} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Restart</button>
      </div>

      {finished && (
        <div role="status" className="p-4 rounded-lg bg-green-50 border border-green-200 text-green-800">
          <strong>Finish reached!</strong> step {race.position}/{MAX_STEPS}.
        </div>
      )}
    </div>
  );
}

export default PrototypeScreen;
