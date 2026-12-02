interface QuestionModalProps {
  isOpen: boolean;
  question: {
    id: string;
    vocab: string;
    prompt: string;
    options: string[];
    correct: number;
    image?: string;
  } | null;
  path: {
    id: string;
    label: string;
    step: number;
    stun: number;
    back: number;
    icon: string;
    color: number;
  } | null;
  selectedIndex: number | null;
  onSelect: (index: number) => void;
  onContinue: () => void;
  feedback: { correct: boolean; message: string } | null;
  isStunned: boolean;
  stunRemaining: number;
}

const LETTERS = ['A', 'B', 'C', 'D'];

export const QuestionModal: React.FC<QuestionModalProps> = ({
  isOpen,
  question,
  path,
  selectedIndex,
  onSelect,
  onContinue,
  feedback,
  isStunned,
  stunRemaining,
}) => {
  if (!isOpen || !question || !path) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const keyMap: Record<string, number> = { a: 0, b: 1, c: 2, d: 3 };
    const idx = keyMap[e.key.toLowerCase()];
    if (idx !== undefined && idx < question.options.length && !feedback) {
      onSelect(idx);
    } else if (e.key === 'Enter') {
      if (feedback && !isStunned) {
        onContinue();
      } else if (!feedback && selectedIndex !== null) {
        onSelect(selectedIndex);
      }
    }
  };

  const isCorrect = selectedIndex === question.correct;
  const showFeedback = feedback !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="q-title"
      onKeyDown={handleKeyDown}
    >
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-auto">
        <h2 id="q-title" className="sr-only">Question</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-4 font-mono text-sm">{path.label} path — {path.icon}</p>

        {question.image && (
          <div className="text-5xl text-center mb-4" role="img" aria-label="Image clue">
            {question.image}
          </div>
        )}

        <p className="text-xl mb-6">{question.prompt}</p>

        <ul className="space-y-3 mb-4" role="radiogroup" aria-label="Answer options">
          {question.options.map((option, i) => {
            let className = 'w-full text-left p-3 border rounded-lg flex items-center gap-3';
            let keyClassName = 'flex-shrink-0 w-8 h-8 flex items-center justify-center text-sm font-bold border rounded';

            if (showFeedback) {
              if (i === question.correct) {
                className += ' border-green-500 bg-green-50 dark:bg-green-900/20';
                keyClassName += ' bg-green-500 text-white border-green-500';
              } else if (i === selectedIndex && !isCorrect) {
                className += ' border-red-500 bg-red-50 dark:bg-red-900/20';
                keyClassName += ' bg-red-500 text-white border-red-500';
              } else {
                className += ' border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700';
                keyClassName += ' border-gray-300 dark:border-gray-600 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400';
              }
            } else if (i === selectedIndex) {
              className += ' border-blue-500 bg-blue-50 dark:bg-blue-900/20';
              keyClassName += ' border-blue-500 bg-blue-500 text-white';
            } else {
              className += ' border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600';
              keyClassName += ' border-gray-300 dark:border-gray-600 bg-gray-100 dark:bg-gray-800';
            }

            return (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => !showFeedback && onSelect(i)}
                  disabled={showFeedback}
                  className={`${className} focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900 transition-colors ${showFeedback ? 'cursor-default' : 'cursor-pointer'}`}
                  role="radio"
                  aria-checked={i === selectedIndex}
                >
                  <span className={keyClassName}>{LETTERS[i]}</span>
                  <span className="flex-1">{option}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {showFeedback && feedback && (
          <div className={`mb-4 p-3 rounded-lg flex items-center gap-3 ${feedback.correct ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400' : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400'}`} role="status" aria-live="polite">
            <span className="text-xl">{feedback.correct ? '✓' : '✗'}</span>
            <span className="font-medium">{feedback.message}</span>
          </div>
        )}

        <div className="flex gap-3">
          {!showFeedback && (
            <button
              onClick={() => selectedIndex !== null && onSelect(selectedIndex)}
              disabled={selectedIndex === null}
              className="flex-1 py-3 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Submit
            </button>
          )}

          {showFeedback && (
            <button
              onClick={onContinue}
              disabled={isStunned}
              className="flex-1 py-3 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isStunned ? `Stunned… ${(stunRemaining / 1000).toFixed(1)}s` : 'Continue'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};