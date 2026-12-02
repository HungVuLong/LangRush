import { PATHS } from '../game-core';
import type { PathId } from '../game-core';

interface CheckpointModalProps {
  isOpen: boolean;
  onChoose: (pathId: string) => void;
  onCancel: () => void;
}

const SHORTCUTS: Record<string, PathId> = { e: 'easy', m: 'medium', h: 'hard' };
const ORDER: PathId[] = ['easy', 'medium', 'hard'];

/** P10 route selection. Clear difficulty + potential reward + potential penalty. game-core PATHS (no mechanic change). */
export const CheckpointModal: React.FC<CheckpointModalProps> = ({ isOpen, onChoose, onCancel }) => {
  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onCancel();
    const k = SHORTCUTS[e.key.toLowerCase()];
    if (k) onChoose(k);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
      role="dialog" aria-modal="true" aria-labelledby="cp-title" onKeyDown={handleKeyDown}
    >
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl max-w-md w-full p-6">
        <h2 id="cp-title" className="text-xl font-bold mb-1">Choose your route</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Higher difficulty = bigger <strong>reward</strong> and bigger <strong>penalty</strong>.
        </p>

        <ul className="space-y-3">
          {ORDER.map((id) => {
            const p = PATHS[id];
            return (
              <li key={id}>
                <button
                  onClick={() => onChoose(id)}
                  className="w-full text-left p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                  style={{ borderColor: `#${p.color.toString(16).padStart(6, '0')}` }}
                  aria-label={`${p.label} route. Difficulty ${p.label}. Correct +${p.step}. Wrong ${p.back ? `-${p.back} ` : ''}stun ${p.stun / 1000}s.`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-semibold">{p.label}</span>
                    <kbd className="px-1.5 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 rounded border">
                      {id === 'easy' ? 'E' : id === 'medium' ? 'M' : 'H'}
                    </kbd>
                  </div>
                  <div className="flex justify-between mt-1 text-xs font-mono">
                    <span className="text-green-600 dark:text-green-400">Correct +{p.step}</span>
                    <span className="text-red-600 dark:text-red-400">Wrong {p.back ? `−${p.back} ` : ''}· stun {p.stun / 1000}s</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {id === 'easy' ? 'Vocabulary' : id === 'medium' ? 'Image' : 'Sentence + grammar'}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>

        <button onClick={onCancel} className="mt-4 w-full py-2 px-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">Cancel</button>
      </div>
    </div>
  );
};
