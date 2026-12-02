/**
 * data/questions.ts
 *
 * IT-Japanese vocabulary dataset — 20 words across 3 difficulty tiers.
 *
 * Easy  (8): JP word → EN translation, multiple-choice
 * Medium(6): emoji/image clue → JP word, multiple-choice
 * Hard  (6): JP sentence → EN translation, contextual distractors
 *
 * All question IDs are stable — they are used as SRS card keys in
 * localStorage, so never rename them once shipped.
 */

import type { Question } from '../game-core/types';

// ---------------------------------------------------------------------------
// Easy — vocabulary translation (Japanese → English)
// ---------------------------------------------------------------------------

const easyQuestions: Question[] = [
  {
    id: 'e-bug',
    vocab: 'バグ',
    tier: 'easy',
    prompt: 'Translate: 「バグ」',
    options: ['Feature', 'Bug', 'Test', 'Build'],
    correct: 1,
  },
  {
    id: 'e-server',
    vocab: 'サーバー',
    tier: 'easy',
    prompt: 'Translate: 「サーバー」',
    options: ['Client', 'Router', 'Server', 'Database'],
    correct: 2,
  },
  {
    id: 'e-database',
    vocab: 'データベース',
    tier: 'easy',
    prompt: 'Translate: 「データベース」',
    options: ['Network', 'Database', 'Storage', 'Cache'],
    correct: 1,
  },
  {
    id: 'e-network',
    vocab: 'ネットワーク',
    tier: 'easy',
    prompt: 'Translate: 「ネットワーク」',
    options: ['Network', 'Internet', 'Firewall', 'Protocol'],
    correct: 0,
  },
  {
    id: 'e-file',
    vocab: 'ファイル',
    tier: 'easy',
    prompt: 'Translate: 「ファイル」',
    options: ['Folder', 'File', 'Directory', 'Archive'],
    correct: 1,
  },
  {
    id: 'e-code',
    vocab: 'コード',
    tier: 'easy',
    prompt: 'Translate: 「コード」',
    options: ['Comment', 'Code', 'Script', 'Module'],
    correct: 1,
  },
  {
    id: 'e-test',
    vocab: 'テスト',
    tier: 'easy',
    prompt: 'Translate: 「テスト」',
    options: ['Deploy', 'Review', 'Test', 'Build'],
    correct: 2,
  },
  {
    id: 'e-error',
    vocab: 'エラー',
    tier: 'easy',
    prompt: 'Translate: 「エラー」',
    options: ['Warning', 'Log', 'Error', 'Alert'],
    correct: 2,
  },
];

// ---------------------------------------------------------------------------
// Medium — image/emoji clue → Japanese word
// ---------------------------------------------------------------------------

const mediumQuestions: Question[] = [
  {
    id: 'm-pc',
    vocab: 'パソコン',
    tier: 'medium',
    prompt: 'What is the Japanese word for this?',
    image: '💻',
    options: ['スマートフォン', 'パソコン', 'タブレット', 'モニター'],
    correct: 1,
  },
  {
    id: 'm-monitor',
    vocab: 'モニター',
    tier: 'medium',
    prompt: 'What is the Japanese word for this?',
    image: '🖥️',
    options: ['キーボード', 'プリンター', 'モニター', 'スピーカー'],
    correct: 2,
  },
  {
    id: 'm-keyboard',
    vocab: 'キーボード',
    tier: 'medium',
    prompt: 'What is the Japanese word for this?',
    image: '⌨️',
    options: ['マウス', 'キーボード', 'タッチパッド', 'スキャナー'],
    correct: 1,
  },
  {
    id: 'm-mouse',
    vocab: 'マウス',
    tier: 'medium',
    prompt: 'What is the Japanese word for this?',
    image: '🖱️',
    options: ['マウス', 'キーボード', 'ペン', 'コントローラー'],
    correct: 0,
  },
  {
    id: 'm-smartphone',
    vocab: 'スマートフォン',
    tier: 'medium',
    prompt: 'What is the Japanese word for this?',
    image: '📱',
    options: ['タブレット', 'パソコン', 'スマートフォン', 'カメラ'],
    correct: 2,
  },
  {
    id: 'm-lock',
    vocab: 'セキュリティ',
    tier: 'medium',
    prompt: 'What is the Japanese word for this?',
    image: '🔒',
    options: ['プライバシー', 'セキュリティ', 'パスワード', 'ログイン'],
    correct: 1,
  },
];

// ---------------------------------------------------------------------------
// Hard — full-sentence translation with contextual distractors
// ---------------------------------------------------------------------------

const hardQuestions: Question[] = [
  {
    id: 'h-meeting',
    vocab: '会議は三時に始まります',
    tier: 'hard',
    prompt: 'Translate: 「会議は三時に始まります。」',
    options: [
      'The meeting ends at three.',
      'The meeting starts at three.',
      'The meeting is cancelled today.',
      'Please attend the three o\'clock meeting.',
    ],
    correct: 1,
  },
  {
    id: 'h-review',
    vocab: 'このコードを確認してください',
    tier: 'hard',
    prompt: 'Translate: 「このコードを確認してください。」',
    options: [
      'Please write this code.',
      'Please delete this code.',
      'Please check this code.',
      'Please run this code.',
    ],
    correct: 2,
  },
  {
    id: 'h-deadline',
    vocab: '明日までに送ります',
    tier: 'hard',
    prompt: 'Translate: 「明日までに送ります。」',
    options: [
      'I will send it by tomorrow.',
      'I sent it yesterday.',
      'I will call you tomorrow.',
      'I cannot send it today.',
    ],
    correct: 0,
  },
  {
    id: 'h-deploy',
    vocab: 'デプロイは完了しました',
    tier: 'hard',
    prompt: 'Translate: 「デプロイは完了しました。」',
    options: [
      'The deployment failed.',
      'The deployment is in progress.',
      'The deployment has been completed.',
      'Please start the deployment.',
    ],
    correct: 2,
  },
  {
    id: 'h-pr',
    vocab: 'プルリクエストをレビューしてもらえますか',
    tier: 'hard',
    prompt: 'Translate: 「プルリクエストをレビューしてもらえますか？」',
    options: [
      'Can you merge the pull request?',
      'Can you review the pull request?',
      'Can you close the pull request?',
      'Can you create a pull request?',
    ],
    correct: 1,
  },
  {
    id: 'h-bug-report',
    vocab: 'バグを修正しました',
    tier: 'hard',
    prompt: 'Translate: 「バグを修正しました。」',
    options: [
      'I found a bug.',
      'I reported the bug.',
      'I fixed the bug.',
      'The bug is still there.',
    ],
    correct: 2,
  },
];

// ---------------------------------------------------------------------------
// Combined export
// ---------------------------------------------------------------------------

export const ALL_QUESTIONS: Question[] = [
  ...easyQuestions,
  ...mediumQuestions,
  ...hardQuestions,
];

export { easyQuestions, mediumQuestions, hardQuestions };
