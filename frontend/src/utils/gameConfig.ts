export interface PathConfig {
  id: string;
  label: string;
  step: number;
  stun: number;
  back: number;
  icon: string;
  color: number;
}

export interface Question {
  id: string;
  vocab: string;
  prompt: string;
  options: string[];
  correct: number;
  image?: string;
}

export interface RaceState {
  checkpoint: number;
  totalCheckpoints: number;
  position: number;
  correct: number;
  incorrect: number;
  vocab: string[];
  currentQuestion: Question | null;
  currentPath: PathConfig | null;
  selectedIndex: number | null;
  feedback: { correct: boolean; message: string } | null;
  isStunned: boolean;
  stunRemaining: number;
  showCheckpointModal: boolean;
  showQuestionModal: boolean;
  raceFinished: boolean;
}

export const PATHS: Record<string, PathConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    step: 1,
    stun: 1000,
    back: 0,
    icon: '▲ +1 · ⏱ 1s',
    color: 0x4caf50,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    step: 2,
    stun: 2000,
    back: 0,
    icon: '▲ +2 · ⏱ 2s',
    color: 0xff9800,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    step: 4,
    stun: 3500,
    back: 1,
    icon: '▲ +4 · ↩ −1 · ⏱ 3.5s',
    color: 0xf44336,
  },
};

export const TOTAL_CHECKPOINTS = 6;
export const MAX_STEPS = 24;

export const LR = {
  config: {
    checkpoints: TOTAL_CHECKPOINTS,
    maxSteps: MAX_STEPS,
    paths: PATHS,
  },
  questions: {
    easy: [
      { id: 'e1', vocab: 'ねこ', prompt: 'Translate the word: 「ねこ」', options: ['Dog', 'Cat', 'Bird', 'Fish'], correct: 1 },
      { id: 'e2', vocab: 'みず', prompt: 'Translate the word: 「みず」', options: ['Fire', 'Water', 'Wind', 'Earth'], correct: 1 },
      { id: 'e3', vocab: 'ほん', prompt: 'Translate the word: 「ほん」', options: ['Pen', 'Desk', 'Book', 'Chair'], correct: 2 },
      { id: 'e4', vocab: 'でんわ', prompt: 'Translate the word: 「でんわ」', options: ['Phone', 'Computer', 'Camera', 'Radio'], correct: 0 },
    ],
    medium: [
      { id: 'm1', vocab: 'りんご', prompt: 'Identify the word for this image:', image: '🍎', options: ['みかん', 'りんご', 'ぶどう', 'いちご'], correct: 1 },
      { id: 'm2', vocab: 'いぬ', prompt: 'Identify the word for this image:', image: '🐶', options: ['ねこ', 'とり', 'いぬ', 'うま'], correct: 2 },
      { id: 'm3', vocab: 'くるま', prompt: 'Identify the word for this image:', image: '🚗', options: ['くるま', 'ふね', 'ひこうき', 'じてんしゃ'], correct: 0 },
      { id: 'm4', vocab: 'コーヒー', prompt: 'Identify the word for this image:', image: '☕', options: ['みず', 'おちゃ', 'コーヒー', 'ジュース'], correct: 2 },
    ],
    hard: [
      { id: 'h1', vocab: '会議は三時に始まります', prompt: 'Translate: 「会議は三時に始まります。」', options: ['The meeting ends at three.', 'The meeting starts at three.', 'The meeting is at a hotel.', 'There is no meeting today.'], correct: 1 },
      { id: 'h2', vocab: 'このコードを確認してください', prompt: 'Translate: 「このコードを確認してください。」', options: ['Please write this code.', 'Please delete this code.', 'Please check this code.', 'Please run this code.'], correct: 2 },
      { id: 'h3', vocab: '明日までに送ります', prompt: 'Translate: 「明日までに送ります。」', options: ['I will send it by tomorrow.', 'I sent it yesterday.', 'I will call tomorrow.', 'I cannot send it.'], correct: 0 },
    ],
  },
  accounts: {} as Record<string, { password: string }>,
};