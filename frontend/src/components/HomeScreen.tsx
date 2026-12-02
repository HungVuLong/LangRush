interface HomeScreenProps {
  username: string;
  onStart: () => void;
  onLogout: () => void;
  onPrototype?: () => void;
  onLobby?: () => void;
  onProfile?: () => void;
  onReview?: () => void;
  onGrid3D?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ username, onStart, onLogout, onPrototype, onLobby, onProfile, onReview, onGrid3D }) => {
  return (
    <div className="max-w-md mx-auto text-center">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-8">
        <h1 className="text-2xl font-bold mb-2">Welcome, {username}</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-8">
          Solo Practice — race, choose a path at each checkpoint, and answer questions to advance.
        </p>
        <div className="space-y-3">
          <button
            onClick={onStart}
            className="w-full py-3 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900 text-lg"
          >
            Start Solo Practice
          </button>
          {onPrototype && (
            <button
              onClick={onPrototype}
              className="w-full py-3 px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
            >
              P02 2D Prototype
            </button>
          )}
          {onLobby && (
            <button
              onClick={onLobby}
              className="w-full py-3 px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
            >
              Multiplayer Lobby
            </button>
          )}
          {onProfile && (
            <button
              onClick={onProfile}
              className="w-full py-3 px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
            >
              Profile &amp; Progression
            </button>
          )}
          {onReview && (
            <button
              onClick={onReview}
              className="w-full py-3 px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
            >
              Spaced Repetition Review
            </button>
          )}
          {onGrid3D && (
            <button onClick={onGrid3D} className="w-full py-3 px-4 border rounded-lg">3D Grid Map</button>
          )}
          <button
            onClick={onLogout}
            className="w-full py-3 px-4 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
};



