import { describe, it, expect, vi } from 'vitest';

// Phaser requires a DOM; we test the scene's pure outcome logic with a stub.
vi.mock('phaser', () => {
  class Scene {
    constructor(_sceneKey?: unknown) {}
  }
  return { default: { Scene }, Scene, __esModule: true };
});

import { PrototypeScene } from '../PrototypeScene';
import { PATHS, MAX_STEPS, TOTAL_CHECKPOINTS } from '../../game-core';

function scene() { return new PrototypeScene(); }
function clearStun(s: PrototypeScene) {
  s.stunned = false;
  s.race = { ...s.race, status: 'active', stunEndsAt: 0 };
}

describe('PrototypeScene — P02 branching path selection', () => {
  it('START state', () => {
    const s = scene();
    expect(s.race.position).toBe(0);
    expect(s.race.status).toBe('active');
  });

  it('Easy correct advances +1', () => {
    const s = scene(); s.applyOutcome('easy', true);
    expect(s.race.position).toBe(1);
    expect(s.race.status).toBe('active');
  });

  it('Medium correct advances +2', () => {
    const s = scene(); s.applyOutcome('medium', true);
    expect(s.race.position).toBe(2);
  });

  it('Hard correct advances +4', () => {
    const s = scene(); s.applyOutcome('hard', true);
    expect(s.race.position).toBe(4);
  });

  it('Easy wrong stuns 1s, no back', () => {
    const s = scene(); s.applyOutcome('easy', true);
    clearStun(s);
    const pos = s.race.position; s.applyOutcome('easy', false);
    expect(s.race.status).toBe('stunned');
    expect(s.race.position).toBe(pos);
    expect(PATHS.easy.stun).toBe(1000);
  });

  it('Medium wrong stuns 2s, no back', () => {
    const s = scene(); s.applyOutcome('medium', true);
    clearStun(s);
    const pos = s.race.position; s.applyOutcome('medium', false);
    expect(s.race.status).toBe('stunned');
    expect(s.race.position).toBe(pos);
    expect(PATHS.medium.stun).toBe(2000);
  });

  it('Hard wrong moves back 1 and stuns 3.5s', () => {
    const s = scene(); s.applyOutcome('hard', true);
    clearStun(s);
    s.applyOutcome('hard', false);
    expect(s.race.position).toBe(3);
    expect(s.race.status).toBe('stunned');
    expect(PATHS.hard.stun).toBe(3500);
    expect(PATHS.hard.back).toBe(1);
  });

  it('path values are configurable via setPaths', () => {
    const s = scene();
    s.setPaths({ easy: { ...PATHS.easy, step: 5 } });
    s.applyOutcome('easy', true);
    expect(s.race.position).toBe(5);
  });

  it('reaching MAX_STEPS finishes + emits onFinish once', () => {
    const s = scene();
    let finishCount = 0; s.onFinish = () => { finishCount++; };
    let guard = 0;
    while (s.race.status !== 'finished' && s.race.position < MAX_STEPS && guard++ < 100) {
      clearStun(s); s.applyOutcome('hard', true);
    }
    expect(s.race.position).toBe(MAX_STEPS);
    expect(s.race.status).toBe('finished');
    expect(finishCount).toBe(1);
    s.applyOutcome('easy', true);
    expect(finishCount).toBe(1);
  });

  it('TOTAL_CHECKPOINTS=6, MAX_STEPS=24', () => {
    expect(TOTAL_CHECKPOINTS).toBe(6);
    expect(MAX_STEPS).toBe(24);
  });
});
