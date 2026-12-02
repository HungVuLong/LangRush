import Phaser from 'phaser';
import {
  PATHS,
  MAX_STEPS,
  TOTAL_CHECKPOINTS,
  applyCorrect,
  applyWrong,
  checkpointFromPosition,
  createRaceState,
} from '../game-core';
import type { PathId, PathConfig, RaceState, RaceStatus } from '../game-core';

/**
 * PrototypeScene — P02 standalone single-player 2D prototype.
 *
 * NO React imports. NO multiplayer. NO auth. NO SRS. NO AI.
 * Pure Phaser rendering + movement; game *rules* reuse `../game-core`.
 *
 * Branching path selection at each decision point:
 *   Easy   correct +1  / wrong stun 1.0s
 *   Medium correct +2  / wrong stun 2.0s
 *   Hard   correct +4  / wrong back 1 + stun 3.5s
 * Path values are CONFIGURABLE via `paths` / `setPaths`.
 */
export class PrototypeScene extends Phaser.Scene {
  static readonly KEY = 'PrototypeScene';

  /** Configurable path definitions (single source: game-core PATHS by default). */
  paths: Record<string, PathConfig> = { ...PATHS };

  race: RaceState = createRaceState();
  stunned = false;

  onStateChange: ((state: RaceState) => void) | null = null;
  onRouteChoice: ((pathId: PathId, isCorrect: boolean, state: RaceState) => void) | null = null;
  onFinish: ((state: RaceState) => void) | null = null;

  // --- tunables ---
  readonly trackY = 240;
  readonly trackLeft = 70;
  readonly trackRight = 730;
  readonly width = 800;
  readonly height = 480;
  readonly stepsPerCheckpoint = MAX_STEPS / TOTAL_CHECKPOINTS; // 4

  private player!: Phaser.GameObjects.Container;
  private tokenShape!: Phaser.GameObjects.Graphics;
  private layer!: Phaser.GameObjects.Graphics;
  private hudText!: Phaser.GameObjects.Text;
  private stunTimer: Phaser.Time.TimerEvent | null = null;
  private finishedEmitted = false;

  constructor() {
    super(PrototypeScene.KEY);
  }

  /** Configure route values at runtime (easy/medium/hard). */
  setPaths(paths: Partial<Record<PathId, PathConfig>>): void {
    this.paths = { ...this.paths, ...paths };
    this.draw();
  }

  preload(): void {
    // No external assets; everything is generated (stylized pixel-ish blocks).
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#0f1419');
    this.layer = this.add.graphics();

    // Player token (simple stylized "pixel" character).
    this.tokenShape = this.add.graphics();
    const body = this.add.rectangle(0, -6, 18, 18, 0xf6c177).setStrokeStyle(2, 0x1a1b26);
    const head = this.add.rectangle(0, -18, 14, 12, 0xe0af68).setStrokeStyle(2, 0x1a1b26);
    const legL = this.add.rectangle(-4, 6, 5, 8, 0x9ece6a);
    const legR = this.add.rectangle(4, 6, 5, 8, 0x9ece6a);
    this.player = this.add.container(this.xForStep(0), this.trackY, [this.tokenShape, body, head, legL, legR]);
    this.player.setDepth(10);

    this.hudText = this.add.text(12, 12, '', { fontSize: '14px', color: '#c0caf5', fontFamily: 'monospace' }).setDepth(20);

    this.draw();
    this.emitState();
  }

  update(): void {
    // Clear stun when timer elapses (time-based; safe if timer removed).
    if (this.stunned && this.race.stunEndsAt > 0 && Date.now() >= this.race.stunEndsAt) {
      this.clearStun();
    }
  }

  // ------------------------------------------------------------------ rules

  /** Apply a route choice + answer correctness; animate; detect finish. */
  applyOutcome(pathId: PathId, isCorrect = true, now: number = Date.now()): RaceState {
    const path = this.paths[pathId];
    if (!path) return this.race;
    if (this.race.status === 'finished') return this.race;
    if (this.stunned) {
      // ignore input while stunned
      return this.race;
    }

    const prev = this.race.position;
    let newPosition: number;
    let stunMs = 0;
    let status: RaceStatus;

    if (isCorrect) {
      newPosition = applyCorrect(prev, path).newPosition;
      stunMs = 0;
      status = newPosition >= MAX_STEPS ? 'finished' : 'active';
    } else {
      newPosition = applyWrong(prev, path);
      stunMs = path.stun;
      status = 'stunned';
    }

    this.race = {
      position: newPosition,
      currentCheckpoint: checkpointFromPosition(newPosition),
      status,
      stunEndsAt: isCorrect ? 0 : now + stunMs,
    };

    // Animate movement to the new step (backwards for hard-wrong).
    const targetX = this.xForStep(newPosition);
    const targetY = this.trackY;
    if (this.tweens) {
      this.tweens.add({
        targets: this.player,
        x: targetX,
        y: targetY,
        duration: 380,
        ease: 'Cubic.easeOut',
      });
    }

    // Stun feedback + gating.
    if (stunMs > 0) {
      this.stunned = true;
      this.flashStun(stunMs);
      if (this.stunTimer) this.stunTimer.remove();
      if (this.time) {
        this.stunTimer = this.time.delayedCall(stunMs, () => this.clearStun(), [], this);
      }
    }

    this.draw();
    this.emitState();
    this.onRouteChoice?.(pathId, isCorrect, { ...this.race });

    // Finish detection.
    if (this.race.status === 'finished' && !this.finishedEmitted) {
      this.finishedEmitted = true;
      this.showFinishBanner();
      this.onFinish?.({ ...this.race });
    }

    return { ...this.race };
  }

  /** Selecting a route == correct outcome in this no-question prototype. */
  chooseRoute(pathId: PathId): RaceState {
    return this.applyOutcome(pathId, true);
  }

  resetRace(): void {
    if (this.stunTimer) { this.stunTimer.remove(); this.stunTimer = null; }
    this.stunned = false;
    this.finishedEmitted = false;
    this.race = createRaceState();
    this.player?.setPosition(this.xForStep(0), this.trackY);
    this.draw();
    this.emitState();
  }

  // -------------------------------------------------------------- rendering

  xForStep(step: number): number {
    const t = Math.max(0, Math.min(1, step / MAX_STEPS));
    return this.trackLeft + (this.trackRight - this.trackLeft) * t;
  }

  private yLane(offset: number): number { return this.trackY + offset; }

  draw(): void {
    if (!this.layer) return;
    const g = this.layer;
    g.clear();

    // Track base.
    g.lineStyle(4, 0x3b4261, 1);
    g.beginPath(); g.moveTo(this.trackLeft, this.trackY); g.lineTo(this.trackRight, this.trackY); g.strokePath();

    // START / FINISH.
    this.node(g, this.trackLeft, this.trackY, 0x9ece6a, 'START');
    this.node(g, this.trackRight, this.trackY, 0xf7768e, 'FINISH');

    // Decision points + branching routes.
    for (let cp = 0; cp < TOTAL_CHECKPOINTS; cp++) {
      const fromStep = cp * this.stepsPerCheckpoint;
      const x = this.xForStep(fromStep);

      // decision point marker
      g.fillStyle(0x7aa2f7, 1); g.fillCircle(x, this.trackY, 7); g.lineStyle(2, 0x1a1b26, 1); g.strokeCircle(x, this.trackY, 7);

      // three branching lanes from this decision point toward next checkpoint
      this.drawBranch(g, x, this.xForStep(fromStep + this.paths.easy.step), this.yLane(-34), this.paths.easy.color);
      this.drawBranch(g, x, this.xForStep(fromStep + this.paths.medium.step), this.yLane(0), this.paths.medium.color);
      this.drawBranch(g, x, this.xForStep(fromStep + this.paths.hard.step), this.yLane(34), this.paths.hard.color);

      // route labels
      this.addText(x + 4, this.trackY - 50, `E +${this.paths.easy.step}`, this.paths.easy.color, 11).setName(`lbl-${cp}-easy`);
      this.addText(x + 4, this.trackY + 40, `M +${this.paths.medium.step}`, this.paths.medium.color, 11).setName(`lbl-${cp}-medium`);
      this.addText(x + 4, this.trackY + 74, `H +${this.paths.hard.step}/-${this.paths.hard.back}`, this.paths.hard.color, 11).setName(`lbl-${cp}-hard`);
    }

    // Finish line.
    g.lineStyle(3, 0xf7768e, 0.8);
    g.beginPath(); g.moveTo(this.trackRight, this.trackY - 30); g.lineTo(this.trackRight, this.trackY + 30); g.strokePath();

    // Stunned tint on token.
    if (this.stunned && this.player) {
      g.lineStyle(2, 0xf7768e, 1); g.strokeCircle(this.player.x, this.player.y, 16);
    }

    this.updateHud();
  }

  private drawBranch(g: Phaser.GameObjects.Graphics, fromX: number, toX: number, y: number, color: number): void {
    g.lineStyle(2, color, 0.5);
    g.beginPath();
    g.moveTo(fromX, this.trackY);
    g.lineTo((fromX + toX) / 2, y);
    g.lineTo(toX, this.trackY);
    g.strokePath();
  }

  private node(g: Phaser.GameObjects.Graphics, x: number, y: number, color: number, _label: string): void {
    g.fillStyle(color, 1); g.fillRect(x - 8, y - 24, 16, 48);
    g.lineStyle(2, 0x1a1b26, 1); g.strokeRect(x - 8, y - 24, 16, 48);
  }

  private flashStun(_ms: number): void {
    this.player?.setAlpha(0.55);
    if (this.time) this.time.delayedCall(120, () => this.player?.setAlpha(1));
  }

  private clearStun(): void {
    this.stunned = false;
    if (this.race.status === 'stunned') {
      this.race = { ...this.race, status: 'active', stunEndsAt: 0 };
    }
    this.draw();
    this.emitState();
  }

  private showFinishBanner(): void {
    if (!this.add) return;
    this.addText(this.width / 2 - 70, 60, 'FINISH!', 0xf7768e, 24).setName('finish-banner').setDepth(30);
  }

  private addText(x: number, y: number, text: string, color: number, size: number): Phaser.GameObjects.Text {
    return this.add.text(x, y, text, { fontSize: `${size}px`, color: `#${color.toString(16).padStart(6, '0')}`, fontFamily: 'monospace' });
  }

  private updateHud(): void {
    if (!this.hudText) return;
    const r = this.race;
    this.hudText.setText([
      `P02 Prototype`,
      `step ${r.position}/${MAX_STEPS}   checkpoint ${r.currentCheckpoint + 1}/${TOTAL_CHECKPOINTS}`,
      `status ${r.status}${this.stunned ? ' (stunned)' : ''}`,
    ]);
  }

  private emitState(): void { this.onStateChange?.({ ...this.race }); }
}

export default PrototypeScene;
