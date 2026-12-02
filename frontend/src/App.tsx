import { useState, useEffect } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { HomeScreen } from './components/HomeScreen';
import { RaceScreen } from './components/RaceScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { CheckpointModal } from './components/CheckpointModal';
import { QuestionModal } from './components/QuestionModal';
import { PrototypeScreen } from './components/PrototypeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { Grid3DScreen } from './components/Grid3DScreen';
import { useGameStore } from './hooks/useGameStore';
import { LR } from './utils/gameConfig';

type Screen = 'auth' | 'home' | 'race' | 'results' | 'prototype' | 'lobby' | 'profile' | 'review' | 'grid3d';

function App() {
  const [screen, setScreen] = useState<Screen>('auth');
  const [user, setUser] = useState<string | null>(null);
  const store = useGameStore();
  const raceState = store;
  const {
    startRace,
    quitRace,
    approachCheckpoint,
    choosePath,
    submitAnswer,
    continueRace,
    playAgain,
    goHome,
    resetGame,
  } = store;

  useEffect(() => {
    LR.questions = LR.questions || {};
    LR.config = LR.config || {};
    LR.accounts = LR.accounts || {};
  }, []);

  const handleAuth = (username: string) => {
    setUser(username);
    setScreen('home');
  };

  const handleLogout = () => {
    setUser(null);
    setScreen('auth');
    resetGame();
  };

  const handleStartRace = () => {
    startRace();
    setScreen('race');
  };

  const handleQuitRace = () => {
    quitRace();
    setScreen('home');
  };

  const handleApproachCheckpoint = () => {
    approachCheckpoint();
  };

  const handleChoosePath = (pathId: string) => {
    choosePath(pathId);
  };

  const handleSubmitAnswer = (selectedIndex: number) => {
    submitAnswer(selectedIndex);
  };

  const handleContinueRace = () => {
    continueRace();
  };

  const handlePlayAgain = () => {
    playAgain();
    setScreen('race');
  };

  const handleGoHome = () => {
    goHome();
    setScreen('home');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <span className="font-bold text-xl text-blue-600 dark:text-blue-400">LangRush</span>
          <span className="text-sm text-gray-500 dark:text-gray-400">Solo Practice</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {screen === 'auth' && (
          <AuthScreen onAuth={handleAuth} />
        )}

        {screen === 'home' && user && (
          <HomeScreen
            username={user}
            onStart={handleStartRace}
            onLogout={handleLogout}
            onPrototype={() => setScreen('prototype')}
            onLobby={() => setScreen('lobby')}
            onProfile={() => setScreen('profile')}
            onReview={() => setScreen('review')}
            onGrid3D={() => setScreen('grid3d')}
          />
        )}

        {screen === 'race' && (
          <RaceScreen
            raceState={raceState}
            onApproach={handleApproachCheckpoint}
            onQuit={handleQuitRace}
          />
        )}

        {screen === 'profile' && (<ProfileScreen userId={user ?? undefined} onExit={() => setScreen('home')} />)}

        {screen === 'review' && (<ReviewScreen onExit={() => setScreen('home')} />)}

        {screen === 'grid3d' && (<Grid3DScreen onExit={() => setScreen('home')} />)}

        {screen === 'prototype' && (
          <PrototypeScreen onExit={() => setScreen('home')} />
        )}

        {screen === 'lobby' && (
          <LobbyScreen userId={user ?? 'anonymous'} username={user ?? 'Player'} onExit={() => setScreen('home')} />
        )}

        {screen === 'results' && (
          <ResultsScreen
            raceState={raceState}
            onPlayAgain={handlePlayAgain}
            onHome={handleGoHome}
          />
        )}
      </main>

      <CheckpointModal
        isOpen={raceState.showCheckpointModal}
        onChoose={handleChoosePath}
        onCancel={() => {}}
      />

      <QuestionModal
        isOpen={raceState.showQuestionModal}
        question={raceState.currentQuestion}
        path={raceState.currentPath}
        selectedIndex={raceState.selectedIndex}
        onSelect={handleSubmitAnswer}
        onContinue={handleContinueRace}
        feedback={raceState.feedback}
        isStunned={raceState.isStunned}
        stunRemaining={raceState.stunRemaining}
      />
    </div>
  );
}

export default App;




