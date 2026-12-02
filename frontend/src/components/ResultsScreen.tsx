interface ResultsScreenProps {
  raceState: { correct: number; incorrect: number; position: number; vocab: string[] };
  onPlayAgain: () => void;
  onHome: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({ raceState, onPlayAgain, onHome }) => {
  const total = raceState.correct + raceState.incorrect;
  const accuracy = total === 0 ? 0 : Math.round((raceState.correct / total) * 100);
  return (
    <div className="max-w-lg mx-auto">
      <section className="bg-white dark:bg-gray-800 rounded-2xl shadow border p-6" aria-labelledby="results-title">
        <h1 id="results-title" className="text-2xl font-bold mb-6 text-center">🏁 Learning Results</h1>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <Stat value={raceState.correct} label="Correct" tone="text-green-600" />
          <Stat value={raceState.incorrect} label="Wrong" tone="text-red-600" />
          <Stat value={raceState.position} label="Steps" tone="text-blue-600" />
          <Stat value={`${accuracy}%`} label="Accuracy" tone="text-purple-600" />
        </div>

        <h2 className="text-lg font-medium mb-3">Vocabulary this run</h2>
        <ul className="flex flex-wrap gap-2 mb-6" aria-label="Vocabulary seen">
          {raceState.vocab.length === 0 ? (
            <li className="text-gray-400">—</li>
          ) : (
            raceState.vocab.map((v, i) => <li key={i} className="bg-gray-100 dark:bg-gray-700 rounded-full px-3 py-1 text-sm">{v}</li>)
          )}
        </ul>

        <div className="flex flex-col sm:flex-row gap-3">
          <button onClick={onPlayAgain} className="flex-1 py-3 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:ring-2 focus:ring-blue-500">Play again</button>
          <button onClick={onHome} className="flex-1 py-3 px-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800">Home</button>
        </div>
      </section>
    </div>
  );
};

function Stat({ value, label, tone }: { value: number | string; label: string; tone: string }) {
  return (
    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3 text-center">
      <div className={`text-2xl font-bold ${tone}`}>{value}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
    </div>
  );
}
