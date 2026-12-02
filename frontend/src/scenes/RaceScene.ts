import Phaser from 'phaser';
import { LR, TOTAL_CHECKPOINTS, MAX_STEPS } from '../utils/gameConfig';

/**
 * RaceScene — pure Phaser rendering layer. No React imports.
 *
 * Game *rules* live in `../game-core`; this scene only renders and forwards
 * events via callbacks. Kept separate from React UI.
 */
export class RaceScene extends Phaser.Scene {
  checkpoint: number = 0;
  position: number = 0;
  correct: number = 0;
  incorrect: number = 0;
  vocab: string[] = [];
  currentQuestion: any = null;
  currentPath: any = null;
  playerToken: Phaser.GameObjects.Image | null = null;
  checkpointMarkers: any[] = [];
  trackGraphics: Phaser.GameObjects.Graphics | null = null;
  isStunned: boolean = false;
  stunTimer: Phaser.Time.TimerEvent | null = null;

  onCheckpointReached: ((data: any) => void) | null = null;
  onQuestionAnswered: ((data: any) => void) | null = null;
  onRaceFinished: ((data: any) => void) | null = null;

  srsData: Record<string, any> = {};

  constructor() {
    super('RaceScene');
    this.loadSRS();
  }

  loadSRS() {
    try {
      const stored = localStorage.getItem('langrush_srs');
      this.srsData = stored ? JSON.parse(stored) : {};
    } catch {
      this.srsData = {};
    }
  }

  saveSRS() {
    try {
      localStorage.setItem('langrush_srs', JSON.stringify(this.srsData));
    } catch (e) {
      console.warn('Failed to save SRS data:', e);
    }
  }

  getSRSWeight(vocab: string) {
    const data = this.srsData[vocab];
    if (!data) return 1;
    const now = Date.now();
    const elapsed = now - data.lastReview;
    const interval = data.interval || 1;
    if (elapsed >= interval) {
      return Math.min(10, data.easeFactor || 2.5);
    }
    return 0.5;
  }

  updateSRS(vocab: string, correct: boolean) {
    const now = Date.now();
    const data = this.srsData[vocab] || { interval: 1, easeFactor: 2.5, lastReview: now, reviews: 0 };

    if (correct) {
      data.reviews++;
      if (data.reviews === 1) data.interval = 1 * 24 * 60 * 60 * 1000;
      else if (data.reviews === 2) data.interval = 6 * 24 * 60 * 60 * 1000;
      else data.interval = Math.round(data.interval * data.easeFactor);
      data.easeFactor = Math.max(1.3, data.easeFactor + 0.1);
    } else {
      data.reviews = 0;
      data.interval = 1 * 24 * 60 * 60 * 1000;
      data.easeFactor = Math.max(1.3, data.easeFactor - 0.2);
    }
    data.lastReview = now;
    this.srsData[vocab] = data;
    this.saveSRS();
  }

  preload() {
    const graphics = this.make.graphics({ x: 0, y: 0 }, false);
    graphics.fillStyle(0x2b5bd7, 1);
    graphics.fillCircle(24, 24, 24);
    graphics.generateTexture('token', 48, 48);
    graphics.destroy();

    const flagGraphics = this.make.graphics({ x: 0, y: 0 }, false);
    flagGraphics.fillStyle(0xf44336, 1);
    flagGraphics.fillRect(0, 0, 32, 48);
    flagGraphics.fillStyle(0xffffff, 1);
    flagGraphics.fillTriangle(16, 0, 32, 16, 16, 32);
    flagGraphics.generateTexture('flag', 48, 48);
    flagGraphics.destroy();
  }

  create() {
    this.createTrack();
    this.createCheckpointMarkers();
    this.createPlayerToken();
    this.createFlag();
    this.updateUI();
  }

  createTrack() {
    this.trackGraphics = this.add.graphics();
    this.drawTrack();
  }

  drawTrack() {
    const g = this.trackGraphics!;
    g.clear();

    const trackY = 150;
    const trackLeft = 40;
    const trackRight = 600;
    const trackWidth = trackRight - trackLeft;

    g.lineStyle(4, 0x333842);
    g.beginPath();
    g.moveTo(trackLeft, trackY);
    g.lineTo(trackRight, trackY);
    g.strokePath();

    g.lineStyle(2, 0x2b5bd7, 0.6);
    for (let i = 1; i <= TOTAL_CHECKPOINTS; i++) {
      const x = trackLeft + (trackWidth * i / (TOTAL_CHECKPOINTS + 1));
      g.beginPath();
      g.moveTo(x, trackY - 10);
      g.lineTo(x, trackY + 10);
      g.strokePath();
    }
  }

  createCheckpointMarkers() {
    const trackY = 150;
    const trackLeft = 40;
    const trackRight = 600;
    const trackWidth = trackRight - trackLeft;

    for (let i = 1; i <= TOTAL_CHECKPOINTS; i++) {
      const x = trackLeft + (trackWidth * i / (TOTAL_CHECKPOINTS + 1));
      const marker = this.add.circle(x, trackY, 8, 0x2b5bd7, 0.6);
      marker.setStrokeStyle(2, 0x2b5bd7);
      const label = this.add.text(x, trackY - 25, `CP${i}`, {
        fontSize: '12px',
        color: '#2b5bd7',
        fontFamily: 'system-ui',
      }).setOrigin(0.5);
      this.checkpointMarkers.push({ marker, label, x, checkpoint: i });
    }
  }

  createPlayerToken() {
    const trackY = 150;
    const trackLeft = 40;
    this.playerToken = this.add.image(trackLeft, trackY, 'token').setScale(0.5);
    this.playerToken.setDepth(10);
  }

  createFlag() {
    const trackY = 150;
    const trackRight = 600;
    this.add.image(trackRight, trackY, 'flag').setScale(0.5);
  }

  updateUI() {
    if (this.onCheckpointReached) {
      this.onCheckpointReached({
        checkpoint: this.checkpoint + 1,
        total: TOTAL_CHECKPOINTS,
        position: this.position,
        correct: this.correct,
        incorrect: this.incorrect,
      });
    }
  }

  approachCheckpoint() {
    if (this.checkpoint >= TOTAL_CHECKPOINTS) return;
    if (this.onCheckpointReached) {
      this.onCheckpointReached({
        checkpoint: this.checkpoint + 1,
        total: TOTAL_CHECKPOINTS,
        position: this.position,
        correct: this.correct,
        incorrect: this.incorrect,
        showChoice: true,
      });
    }
  }

  choosePath(pathId: string) {
    this.currentPath = LR.config.paths[pathId];
    const pool = LR.questions[pathId as keyof typeof LR.questions] || [];
    if (!pool.length) return;

    const weightedPool = pool.map((q: any) => ({
      question: q,
      weight: this.getSRSWeight(q.vocab),
    }));

    const totalWeight = weightedPool.reduce((sum: number, w: any) => sum + w.weight, 0);
    let random = Math.random() * totalWeight;
    let selected = weightedPool[0];
    for (const w of weightedPool) {
      random -= w.weight;
      if (random <= 0) { selected = w; break; }
    }

    this.currentQuestion = selected.question;
    if (this.onQuestionAnswered) {
      this.onQuestionAnswered({
        path: this.currentPath,
        question: this.currentQuestion,
        showQuestion: true,
      });
    }
  }

  submitAnswer(selectedIndex: number) {
    if (!this.currentQuestion || this.isStunned) return;

    const correct = selectedIndex === this.currentQuestion.correct;
    this.vocab.push(this.currentQuestion.vocab);
    this.updateSRS(this.currentQuestion.vocab, correct);

    if (correct) {
      this.correct++;
      this.position += this.currentPath.step;
      this.updateTokenPosition();
      this.updateCheckpointMarkers();
    } else {
      this.incorrect++;
      if (this.currentPath.back) {
        this.position = Math.max(0, this.position - this.currentPath.back);
        this.updateTokenPosition();
      }
      this.triggerStun(this.currentPath.stun);
    }

    this.updateUI();

    if (this.onQuestionAnswered) {
      this.onQuestionAnswered({
        correct,
        path: this.currentPath,
        question: this.currentQuestion,
        selectedIndex,
        showFeedback: true,
      });
    }

    this.currentQuestion = null;
  }

  updateTokenPosition() {
    if (!this.playerToken) return;
    const trackLeft = 40;
    const trackRight = 600;
    const trackWidth = trackRight - trackLeft;
    const pct = Math.max(0, Math.min(1, this.position / MAX_STEPS));
    const x = trackLeft + trackWidth * pct;
    this.tweens.add({
      targets: this.playerToken,
      x: x,
      duration: 400,
      ease: 'Cubic.easeOut',
    });
  }

  updateCheckpointMarkers() {
    this.checkpointMarkers.forEach((cp, i) => {
      if (i < this.checkpoint) {
        cp.marker.setFillStyle(0x1f7a4d, 1);
        cp.label.setColor('#1f7a4d');
      } else if (i === this.checkpoint) {
        cp.marker.setFillStyle(0xff9800, 1);
        cp.label.setColor('#ff9800');
      } else {
        cp.marker.setFillStyle(0x2b5bd7, 0.6);
        cp.label.setColor('#2b5bd7');
      }
    });
  }

  triggerStun(ms: number) {
    this.isStunned = true;
    if (this.stunTimer) this.stunTimer.remove();
    this.stunTimer = this.time.delayedCall(ms, () => {
      this.isStunned = false;
      if (this.onQuestionAnswered) {
        this.onQuestionAnswered({ stunEnded: true });
      }
    });
  }

  continueRace() {
    this.checkpoint++;
    this.updateCheckpointMarkers();

    if (this.checkpoint >= TOTAL_CHECKPOINTS) {
      this.finishRace();
    } else {
      this.updateUI();
    }
  }

  finishRace() {
    if (this.onRaceFinished) {
      this.onRaceFinished({
        correct: this.correct,
        incorrect: this.incorrect,
        position: this.position,
        vocab: this.vocab,
      });
    }
  }

  resetRace() {
    this.checkpoint = 0;
    this.position = 0;
    this.correct = 0;
    this.incorrect = 0;
    this.vocab = [];
    this.currentQuestion = null;
    this.currentPath = null;
    this.isStunned = false;
    if (this.stunTimer) this.stunTimer.remove();
    if (this.playerToken) {
      this.playerToken.x = 40;
    }
    this.updateCheckpointMarkers();
    this.updateUI();
  }
}
