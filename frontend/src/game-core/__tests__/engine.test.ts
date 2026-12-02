import { describe, it, expect } from 'vitest';
import {
  createInitialState, startGame, chooseRoute, presentQuestion, submitAnswer, clearStun, advance,
  applyGameEvent, computeMatchResult, resetGame, routesFrom, getRoute, createPlayer, createMapNodes,
} from '../engine';
import { PATHS, MAX_STEPS, TOTAL_CHECKPOINTS } from '..';
import type { Question, Route, GameEvent } from '..';

function q(over: Partial<Question> = {}): Question {
  return { id: 'q1', vocab: 'バグ', prompt: 'Translate', options: ['a', 'b', 'c', 'd'], correct: 1, tier: 'easy', ...over };
}

function started(opts: Parameters<typeof createInitialState>[0] = {}) {
  return startGame(createInitialState(opts), 1000).state;
}

describe('P03 core domain model', () => {
  it('creates GameState + PlayerState + nodes + configurable routes', () => {
    const s = createInitialState({ matchId: 'm', playerId: 'p1' });
    expect(s.phase).toBe('WAITING');
    expect(s.matchId).toBe('m');
    expect(s.players[0]).toMatchObject({ id: 'p1', position: 0, checkpoint: 0, status: 'active', stunEndsAt: 0, correct: 0, incorrect: 0 });
    expect(s.totalCheckpoints).toBe(TOTAL_CHECKPOINTS);
    expect(s.maxSteps).toBe(MAX_STEPS);
    expect(s.nodes[0]).toMatchObject({ kind: 'start', position: 0 });
    expect(s.nodes[s.nodes.length - 1]).toMatchObject({ kind: 'finish', position: MAX_STEPS });
    expect(s.nodes.filter((n) => n.kind === 'checkpoint').length).toBe(TOTAL_CHECKPOINTS);
    expect(s.routes.map((r) => r.id).sort()).toEqual(['easy', 'hard', 'medium']);
    expect(s.currentRoute).toBeNull();
    expect(s.currentQuestion).toBeNull();
    expect(s.result).toBeNull();
  });

  it('routes are data-driven + configurable (values + extra route)', () => {
    const custom: Route = { id: 'hard', label: 'Hard', step: 99, stun: 500, back: 9, icon: 'X', color: 0 };
    const s = createInitialState({ routes: { hard: custom } });
    expect(getRoute(s, 'hard')?.step).toBe(99);
    expect(getRoute(s, 'hard')?.stun).toBe(500);
    expect(routesFrom({ easy: { ...PATHS.easy, step: 3 } }).find((r) => r.id === 'easy')?.step).toBe(3);
    expect(routesFrom([custom]).length).toBe(1);
  });

  it('default routes match PRD + P02 (+1/+2/+4, 1s/2s/3.5s, back1)', () => {
    expect(PATHS.easy.step).toBe(1); expect(PATHS.easy.stun).toBe(1000); expect(PATHS.easy.back).toBe(0);
    expect(PATHS.medium.step).toBe(2); expect(PATHS.medium.stun).toBe(2000); expect(PATHS.medium.back).toBe(0);
    expect(PATHS.hard.step).toBe(4); expect(PATHS.hard.stun).toBe(3500); expect(PATHS.hard.back).toBe(1);
  });
});

describe('P03 game states + transitions', () => {
  it('WAITING -> STARTING -> CHOOSING_ROUTE', () => {
    const r = startGame(createInitialState(), 5);
    expect(r.state.phase).toBe('CHOOSING_ROUTE');
    expect(r.events[0]).toMatchObject({ type: 'GAME_STARTED', at: 5 });
  });

  it('CHOOSING_ROUTE -> ANSWERING -> RESOLVING -> MOVING -> CHOOSING_ROUTE', () => {
    let s = started();
    s = chooseRoute(s, 'easy', 1100).state;
    expect(s.phase).toBe('ANSWERING');
    expect(s.currentRoute?.id).toBe('easy');
    s = presentQuestion(s, q(), 1200).state;
    expect(s.currentQuestion?.id).toBe('q1');
    const r = submitAnswer(s, 1, 1300); // correct
    expect(r.events.some((e) => e.type === 'ANSWER_SUBMITTED')).toBe(true);
    expect(r.events.some((e) => e.type === 'ANSWER_RESOLVED')).toBe(true);
    expect(r.events.some((e) => e.type === 'MOVED')).toBe(true);
    expect(r.state.phase).toBe('CHOOSING_ROUTE');
    expect(r.state.players[0].position).toBe(1);
  });

  it('full correct path advances +1 / +2 / +4', () => {
    for (const [route, step] of [['easy', 1], ['medium', 2], ['hard', 4]] as const) {
      let s = chooseRoute(started(), route, 100).state;
      s = presentQuestion(s, q({ tier: route }), 100).state;
      s = submitAnswer(s, 1, 100).state;
      expect(s.players[0].position).toBe(step);
      expect(s.players[0].correct).toBe(1);
    }
  });
});

describe('P03 route resolution + rewards + penalties + stun + backward', () => {
  function play(route: 'easy' | 'medium' | 'hard', correct: boolean, startPos = 5) {
    let s = started();
    s.players[0].position = startPos;
    s.players[0].checkpoint = Math.floor(startPos / 4);
    s = chooseRoute(s, route, 100).state;
    s = presentQuestion(s, q({ tier: route }), 100).state;
    return submitAnswer(s, correct ? 1 : 0, 100);
  }

  it('correct-answer rewards', () => {
    expect(play('easy', true).state.players[0].position).toBe(6);
    expect(play('medium', true).state.players[0].position).toBe(7);
    expect(play('hard', true).state.players[0].position).toBe(9);
    expect(play('easy', true).state.players[0].correct).toBe(1);
  });

  it('position capped at maxSteps', () => {
    expect(play('hard', true, MAX_STEPS - 1).state.players[0].position).toBe(MAX_STEPS);
    expect(play('hard', true, MAX_STEPS - 1).state.players[0].status).toBe('finished');
  });

  it('wrong-answer penalties: stun durations', () => {
    const easy = play('easy', false);
    expect(easy.state.players[0].status).toBe('stunned');
    expect(easy.events.find((e) => e.type === 'STUN_APPLIED')).toMatchObject({ stunMs: 1000, stunEndsAt: 100 + 1000 });
    expect(play('medium', false).events.find((e) => e.type === 'STUN_APPLIED')).toMatchObject({ stunMs: 2000 });
    expect(play('hard', false).events.find((e) => e.type === 'STUN_APPLIED')).toMatchObject({ stunMs: 3500 });
    expect(play('easy', false).state.players[0].incorrect).toBe(1);
  });

  it('wrong no-step; hard-wrong backward movement (floored at 0)', () => {
    expect(play('easy', false, 5).state.players[0].position).toBe(5);
    expect(play('medium', false, 5).state.players[0].position).toBe(5);
    expect(play('hard', false, 5).state.players[0].position).toBe(4); // back 1
    expect(play('hard', false, 0).state.players[0].position).toBe(0); // floored
  });

  it('AnswerResult shape', () => {
    const r = play('hard', false, 5).events.find((e) => e.type === 'ANSWER_RESOLVED')!;
    if (r.type !== 'ANSWER_RESOLVED') throw new Error('x');
    expect(r.result).toMatchObject({
      questionId: 'q1', routeId: 'hard', selectedIndex: 0, correctIndex: 1, correct: false,
      stepsGained: 0, movedBack: 1, stunMs: 3500, fromPosition: 5, toPosition: 4,
    });
  });

  it('stun logic: clearStun only after stunEndsAt; blocks actions while stunned', () => {
    const stunned = play('hard', false, 5).state; // stunEndsAt = 100+3500
    expect(stunned.players[0].status).toBe('stunned');
    // invalid action while stunned
    let s2 = chooseRoute(stunned, 'easy', 200);
    expect(s2.events[0].type).toBe('INVALID_ACTION');
    expect(s2.state.phase).toBe(stunned.phase);
    // cannot answer while stunned
    s2 = submitAnswer({ ...stunned, phase: 'ANSWERING', currentQuestion: q(), currentRoute: PATHS.easy }, 1, 200);
    expect(s2.events[0].type).toBe('INVALID_ACTION');
    // clearStun before elapsed -> no-op
    let c = clearStun(stunned, 'p1', 100 + 3500 - 1);
    expect(c.events.length).toBe(0);
    // clearStun at/after elapsed -> STUN_CLEARED + active
    c = clearStun(stunned, 'p1', 100 + 3500);
    expect(c.events[0]).toMatchObject({ type: 'STUN_CLEARED', playerId: 'p1' });
    expect(c.state.players[0].status).toBe('active');
    expect(c.state.players[0].stunEndsAt).toBe(0);
  });
});

describe('P03 finish detection + MatchResult', () => {
  it('FINISHED when position reaches maxSteps; emits FINISHED + MatchResult once', () => {
    let s = started();
    s.players[0].position = MAX_STEPS - 4;
    s.players[0].checkpoint = TOTAL_CHECKPOINTS - 1;
    s = chooseRoute(s, 'hard', 100).state;
    s = presentQuestion(s, q({ tier: 'hard' }), 100).state;
    const r = submitAnswer(s, 1, 100);
    expect(r.state.phase).toBe('FINISHED');
    expect(r.state.players[0].status).toBe('finished');
    expect(r.state.players[0].position).toBe(MAX_STEPS);
    const fin = r.events.find((e) => e.type === 'FINISHED');
    expect(fin).toBeTruthy();
    expect(r.state.result).not.toBeNull();
    expect(r.state.result!.finished).toBe(true);
    expect(r.state.result!.winnerId).toBe('p1');
    // invalid actions after finish
    expect(chooseRoute(r.state, 'easy', 200).events[0].type).toBe('INVALID_ACTION');
    expect(submitAnswer(r.state, 1, 200).events[0].type).toBe('INVALID_ACTION');
    expect(startGame(r.state, 200).events[0].type).toBe('INVALID_ACTION');
  });

  it('computeMatchResult ranks participants; single-player winner', () => {
    const s = createInitialState({ players: [createPlayer('a'), createPlayer('b')] });
    s.players[0].position = 10; s.players[0].correct = 3;
    s.players[1].position = 4; s.players[1].correct = 1;
    const mr = computeMatchResult(s);
    expect(mr.participants.length).toBe(2);
    expect(mr.participants[0]).toMatchObject({ playerId: 'a', rank: 1 });
    expect(mr.participants[1].rank).toBe(2);
    expect(mr.totalCorrect).toBe(4);
  });
});

describe('P03 invalid-action protection', () => {
  it('rejects actions in wrong phase', () => {
    const w = createInitialState(); // WAITING
    expect(chooseRoute(w, 'easy', 1).events[0].type).toBe('INVALID_ACTION');
    expect(submitAnswer(w, 1, 1).events[0].type).toBe('INVALID_ACTION');
    expect(clearStun(w, 'p1', 1).events.length).toBe(0); // not stunned -> no-op
    expect(advance(w, 1).events[0].type).toBe('INVALID_ACTION');
  });
  it('rejects unknown route', () => {
    const r = chooseRoute(started(), 'nope' as any, 1);
    expect(r.events[0].type).toBe('INVALID_ACTION');
  });
  it('rejects answering with no current question / route', () => {
    const s = { ...started(), phase: 'ANSWERING' as const, currentQuestion: null, currentRoute: null };
    expect(submitAnswer(s, 1, 1).events[0].type).toBe('INVALID_ACTION');
  });
  it('rejects invalid selectedIndex', () => {
    let s = chooseRoute(started(), 'easy', 1).state;
    s = presentQuestion(s, q(), 1).state;
    expect(submitAnswer(s, -1, 1).events[0].type).toBe('INVALID_ACTION');
    expect(submitAnswer(s, 4, 1).events[0].type).toBe('INVALID_ACTION');
    expect(submitAnswer(s, 1.5, 1).events[0].type).toBe('INVALID_ACTION');
    expect(submitAnswer(s, 1, 1).events[0].type).not.toBe('INVALID_ACTION');
  });
});

describe('P03 event reducer + reset + determinism', () => {
  it('applyGameEvent reduces events', () => {
    let s = started();
    s = applyGameEvent(s, { type: 'ROUTE_CHOSEN', at: 1, playerId: 'p1', routeId: 'easy', route: PATHS.easy });
    expect(s.phase).toBe('ANSWERING');
    expect(s.currentRoute?.id).toBe('easy');
    s = applyGameEvent(s, { type: 'MOVED', at: 2, playerId: 'p1', fromPosition: 0, toPosition: 4 });
    expect(s.players[0].position).toBe(4);
    s = applyGameEvent(s, { type: 'STUN_APPLIED', at: 3, playerId: 'p1', stunMs: 1000, stunEndsAt: 1003 });
    expect(s.players[0].status).toBe('stunned');
    s = applyGameEvent(s, { type: 'STUN_CLEARED', at: 4, playerId: 'p1' });
    expect(s.players[0].status).toBe('active');
  });

  it('resetGame -> WAITING fresh', () => {
    const s = started(); s.players[0].position = 10;
    const r = resetGame(s, 0);
    expect(r.phase).toBe('WAITING'); expect(r.players[0].position).toBe(0); expect(r.players[0].correct).toBe(0);
  });

  it('deterministic: identical inputs => identical outputs', () => {
    const run = () => {
      let s = chooseRoute(started(), 'hard', 100).state;
      s = presentQuestion(s, q({ tier: 'hard' }), 100).state;
      return submitAnswer(s, 1, 100);
    };
    const a = run(); const b = run();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('pure: does not mutate input state', () => {
    const s = chooseRoute(started(), 'easy', 100).state;
    const snapshot = JSON.stringify(s);
    submitAnswer(presentQuestion(s, q(), 100).state, 1, 100);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('P03 game logic independent of Phaser', () => {
  it('module has no Phaser/React/DOM dependency', () => {
    // importing in a node (non-DOM, non-Phaser) environment already proves independence
    expect(typeof createInitialState).toBe('function');
    expect(typeof startGame).toBe('function');
    expect(typeof submitAnswer).toBe('function');
  });
});

describe('P03 createMapNodes', () => {
  it('start + checkpoints + finish', () => {
    const n = createMapNodes(6, 24);
    expect(n[0]).toMatchObject({ kind: 'start', position: 0 });
    expect(n[n.length - 1]).toMatchObject({ kind: 'finish', position: 24 });
    expect(n.filter((x) => x.kind === 'checkpoint').length).toBe(6);
  });
});

// type-level sanity
const _evt: GameEvent = { type: 'INVALID_ACTION', at: 0, reason: 'x', action: 'y', phase: 'WAITING' };
void _evt;
