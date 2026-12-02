import { create } from 'zustand';
import { TOTAL_CHECKPOINTS } from '../game-core';
import { LR } from '../utils/gameConfig';
import type { Question, PathConfig, RaceState } from '../utils/gameConfig';

interface GameStore extends RaceState {
  startRace: () => void;
  quitRace: () => void;
  approachCheckpoint: () => void;
  choosePath: (pathId: string) => void;
  submitAnswer: (selectedIndex: number) => void;
  continueRace: () => void;
  playAgain: () => void;
  goHome: () => void;
  resetGame: () => void;
  setSelectedIndex: (index: number) => void;
  setFeedback: (feedback: { correct: boolean; message: string } | null) => void;
  setStun: (isStunned: boolean, remaining?: number) => void;
  updateRaceState: (updates: Partial<RaceState>) => void;
}

const initialState: RaceState = {
  checkpoint: 0,
  totalCheckpoints: LR.config.checkpoints,
  position: 0,
  correct: 0,
  incorrect: 0,
  vocab: [],
  currentQuestion: null,
  currentPath: null,
  selectedIndex: null,
  feedback: null,
  isStunned: false,
  stunRemaining: 0,
  showCheckpointModal: false,
  showQuestionModal: false,
  raceFinished: false,
};

export const useGameStore = create<GameStore>((set, get) => ({
  ...initialState,

  startRace: () => {
    set({
      ...initialState,
      checkpoint: 0,
      totalCheckpoints: LR.config.checkpoints,
      position: 0,
      correct: 0,
      incorrect: 0,
      vocab: [],
      raceFinished: false,
    });
  },

  quitRace: () => {
    set({ ...initialState });
  },

  approachCheckpoint: () => {
    const { checkpoint, totalCheckpoints } = get();
    if (checkpoint >= totalCheckpoints) return;
    set({ showCheckpointModal: true });
  },

  choosePath: (pathId: string) => {
    const path = LR.config.paths[pathId];
    if (!path) return;

    const pool = LR.questions[pathId as keyof typeof LR.questions] || [];
    if (!pool.length) return;

    // Simple random selection for now - SRS weighting can be added later
    const question = pool[Math.floor(Math.random() * pool.length)];

    set({
      currentPath: path,
      currentQuestion: question,
      showCheckpointModal: false,
      showQuestionModal: true,
      selectedIndex: null,
      feedback: null,
    });
  },

  submitAnswer: (selectedIndex: number) => {
    const { currentQuestion, currentPath } = get();
    if (!currentQuestion || !currentPath) return;

    const correct = selectedIndex === currentQuestion.correct;
    const newVocab = [...get().vocab, currentQuestion.vocab];

    if (correct) {
      set((state) => ({
        correct: state.correct + 1,
        position: state.position + currentPath.step,
        vocab: newVocab,
        feedback: { correct: true, message: `Correct — advance ${currentPath.step} step${currentPath.step > 1 ? 's' : ''}` },
        selectedIndex,
      }));
    } else {
      let newPosition = get().position;
      if (currentPath.back) {
        newPosition = Math.max(0, newPosition - currentPath.back);
      }
      set((state) => ({
        incorrect: state.incorrect + 1,
        position: newPosition,
        vocab: newVocab,
        feedback: {
          correct: false,
          message: `Wrong — stunned ${currentPath.stun / 1000}s${currentPath.back ? `, back ${currentPath.back}` : ''}`,
        },
        selectedIndex,
        isStunned: true,
        stunRemaining: currentPath.stun,
      }));

      // Simulate stun timer
      let remaining = currentPath.stun;
      const interval = setInterval(() => {
        remaining -= 100;
        set({ stunRemaining: Math.max(0, remaining) });
        if (remaining <= 0) {
          clearInterval(interval);
          set({ isStunned: false, stunRemaining: 0 });
        }
      }, 100);
    }
  },

  continueRace: () => {
    const { checkpoint, totalCheckpoints } = get();
    const nextCheckpoint = checkpoint + 1;

    if (nextCheckpoint >= totalCheckpoints) {
      set({
        showQuestionModal: false,
        raceFinished: true,
        checkpoint: nextCheckpoint,
      });
    } else {
      set({
        showQuestionModal: false,
        checkpoint: nextCheckpoint,
        currentQuestion: null,
        currentPath: null,
        selectedIndex: null,
        feedback: null,
      });
    }
  },

  playAgain: () => {
    set({
      ...initialState,
      checkpoint: 0,
      totalCheckpoints: LR.config.checkpoints,
      position: 0,
      correct: 0,
      incorrect: 0,
      vocab: [],
      raceFinished: false,
    });
  },

  goHome: () => {
    set({ ...initialState });
  },

  resetGame: () => {
    set({ ...initialState });
  },

  setSelectedIndex: (index: number) => {
    set({ selectedIndex: index });
  },

  setFeedback: (feedback) => {
    set({ feedback });
  },

  setStun: (isStunned: boolean, remaining = 0) => {
    set({ isStunned, stunRemaining: remaining });
  },

  updateRaceState: (updates) => {
    set((state) => ({ ...state, ...updates }));
  },
}));

// Re-export canonical config used across the app (single source of truth).
export { TOTAL_CHECKPOINTS };
export type { Question, PathConfig, RaceState };
