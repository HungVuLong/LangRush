/**
 * game-core/engine.ts — P03 LangRush Core Game Engine.
 *
 * Clean, deterministic, testable game-logic layer.
 * NO React. NO Phaser. NO DOM. NO browser. NO rendering.
 *
 * Pure functions: `f(state, input, now) -> { state, events }`.
 * Identical inputs => identical outputs. `now` injected for determinism.
 *
 * Core components: GameState, PlayerState, Route, MapNode, Question,
 * AnswerResult, GameEvent, MatchResult. State machine + invalid-action protection.
 * Route configs are data-driven + configurable. Rules are NOT embedded in UI.
 */

import type { PathId, PathConfig, Question } from './types';
import { PATHS, MAX_STEPS, TOTAL_CHECKPOINTS } from './paths';
import { applyCorrect, applyWrong } from './scoring';
import { checkpointFromPosition } from './raceState';

// ---------------------------------------------------------------------------
// Aliases (canonical primitives are exported by types/paths; no re-export to avoid clashes)
// ---------------------------------------------------------------------------

/** A choosable route. Alias of `PathConfig`. */
export type Route = PathConfig;
export type RouteId = PathId;

/** A point on the map. */
export interface MapNode {
  id: string;
  kind: 'start' | 'checkpoint' | 'finish';
  /** step position on the track */
  position: number;
  /** checkpoint index for 'checkpoint' nodes */
  checkpoint?: number;
}

// ---------------------------------------------------------------------------
// Game states
// ---------------------------------------------------------------------------

export type GamePhase =
  | 'WAITING'
  | 'STARTING'
  | 'CHOOSING_ROUTE'
  | 'ANSWERING'
  | 'RESOLVING'
  | 'MOVING'
  | 'FINISHED';

export type PlayerStatus = 'active' | 'stunned' | 'finished';

export interface PlayerState {
  id: string;
  name?: string;
  position: number;
  checkpoint: number;
  status: PlayerStatus;
  /** absolute ms timestamp when stun ends; 0 if not stunned */
  stunEndsAt: number;
  correct: number;
  incorrect: number;
  /** question ids answered correctly */
  answeredCorrect: string[];
  /** question ids answered incorrectly */
  missed: string[];
  /** vocab seen */
  vocabSeen: string[];
  lastRouteId?: RouteId;
}

export interface GameState {
  matchId: string;
  phase: GamePhase;
  /** ordered players; single-player P03 uses one */
  players: PlayerState[];
  currentPlayerId: string | null;
  currentRoute: Route | null;
  currentQuestion: Question | null;
  /** map nodes (start/checkpoints/finish) */
  nodes: MapNode[];
  /** configurable routes */
  routes: Route[];
  /** total checkpoints */
  totalCheckpoints: number;
  /** max steps / finish line */
  maxSteps: number;
  /** absolute ms timestamp of last update */
  now: number;
  /** match result once FINISHED */
  result: MatchResult | null;
}

// ---------------------------------------------------------------------------
// AnswerResult + GameEvent + MatchResult
// ---------------------------------------------------------------------------

export interface AnswerResult {
  questionId: string;
  routeId: RouteId;
  selectedIndex: number;
  correctIndex: number;
  correct: boolean;
  /** steps actually gained (0 on wrong) */
  stepsGained: number;
  /** steps moved back on wrong (0 unless hard-wrong) */
  movedBack: number;
  /** stun applied in ms (0 on correct) */
  stunMs: number;
  /** position before */
  fromPosition: number;
  /** position after */
  toPosition: number;
}

export type GameEvent =
  | { type: 'GAME_STARTED'; at: number; playerId: string }
  | { type: 'ROUTE_CHOSEN'; at: number; playerId: string; routeId: RouteId; route: Route }
  | { type: 'QUESTION_PRESENTED'; at: number; playerId: string; questionId: string; routeId: RouteId }
  | { type: 'ANSWER_SUBMITTED'; at: number; playerId: string; questionId: string; selectedIndex: number }
  | { type: 'ANSWER_RESOLVED'; at: number; playerId: string; result: AnswerResult }
  | { type: 'MOVED'; at: number; playerId: string; fromPosition: number; toPosition: number }
  | { type: 'STUN_APPLIED'; at: number; playerId: string; stunMs: number; stunEndsAt: number }
  | { type: 'STUN_CLEARED'; at: number; playerId: string }
  | { type: 'CHECKPOINT_REACHED'; at: number; playerId: string; checkpoint: number }
  | { type: 'FINISHED'; at: number; playerId: string; result: MatchResult }
  | { type: 'INVALID_ACTION'; at: number; reason: string; action: string; phase: GamePhase };

export interface ParticipantResult {
  playerId: string;
  position: number;
  correct: number;
  incorrect: number;
  rank: number;
  finished: boolean;
}

export interface MatchResult {
  matchId: string;
  finished: boolean;
  /** winner for single-player = the player; null if not finished */
  winnerId: string | null;
  participants: ParticipantResult[];
  /** total correct across participants */
  totalCorrect: number;
  /** total incorrect */
  totalIncorrect: number;
}

export interface EngineResult {
  state: GameState;
  events: GameEvent[];
}

// ---------------------------------------------------------------------------
// Defaults / constructors
// ---------------------------------------------------------------------------

export const DEFAULT_ROUTES: Route[] = Object.values(PATHS).map((r) => ({ ...r }));

export function routesFrom(paths: Partial<Record<RouteId, Route>> | Route[]): Route[] {
  if (Array.isArray(paths)) return paths.map((r) => ({ ...r }));
  const base = DEFAULT_ROUTES.map((r) => ({ ...r }));
  for (const key of Object.keys(paths) as RouteId[]) {
    const idx = base.findIndex((r) => r.id === key);
    const merged = { ...base[idx < 0 ? 0 : idx], ...paths[key] } as Route;
    if (idx < 0) base.push(merged); else base[idx] = merged;
  }
  return base;
}

export function createPlayer(id: string, name?: string): PlayerState {
  return {
    id, name, position: 0, checkpoint: 0, status: 'active', stunEndsAt: 0,
    correct: 0, incorrect: 0, answeredCorrect: [], missed: [], vocabSeen: [], lastRouteId: undefined,
  };
}

export function createMapNodes(totalCheckpoints = TOTAL_CHECKPOINTS, maxSteps = MAX_STEPS): MapNode[] {
  const stepsPerCheckpoint = totalCheckpoints > 0 ? maxSteps / totalCheckpoints : maxSteps;
  const nodes: MapNode[] = [{ id: 'start', kind: 'start', position: 0 }];
  for (let cp = 1; cp <= totalCheckpoints; cp++) {
    nodes.push({ id: `cp-${cp}`, kind: 'checkpoint', position: Math.round(stepsPerCheckpoint * cp), checkpoint: cp });
  }
  nodes.push({ id: 'finish', kind: 'finish', position: maxSteps });
  return nodes;
}

export interface CreateStateOptions {
  matchId?: string;
  playerId?: string;
  playerName?: string;
  players?: PlayerState[];
  routes?: Route[] | Partial<Record<RouteId, Route>>;
  totalCheckpoints?: number;
  maxSteps?: number;
  now?: number;
}

export function createInitialState(opts: CreateStateOptions = {}): GameState {
  const totalCheckpoints = opts.totalCheckpoints ?? TOTAL_CHECKPOINTS;
  const maxSteps = opts.maxSteps ?? MAX_STEPS;
  const players = opts.players?.length ? opts.players.map((p) => ({ ...p })) : [createPlayer(opts.playerId ?? 'p1', opts.playerName)];
  const currentPlayerId = players[0]?.id ?? null;
  return {
    matchId: opts.matchId ?? 'match-1',
    phase: 'WAITING',
    players,
    currentPlayerId,
    currentRoute: null,
    currentQuestion: null,
    nodes: createMapNodes(totalCheckpoints, maxSteps),
    routes: opts.routes ? routesFrom(opts.routes) : DEFAULT_ROUTES.map((r) => ({ ...r })),
    totalCheckpoints,
    maxSteps,
    now: opts.now ?? 0,
    result: null,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function currentPlayer(state: GameState): PlayerState | null {
  if (!state.currentPlayerId) return null;
  return state.players.find((p) => p.id === state.currentPlayerId) ?? null;
}

function withPlayer(state: GameState, playerId: string, fn: (p: PlayerState) => PlayerState): GameState {
  return { ...state, players: state.players.map((p) => (p.id === playerId ? fn({ ...p }) : p)) };
}

function invalid(state: GameState, action: string, reason: string, at: number): EngineResult {
  return { state, events: [{ type: 'INVALID_ACTION', at, reason, action, phase: state.phase }] };
}

export function getRoute(state: GameState, routeId: RouteId): Route | undefined {
  return state.routes.find((r) => r.id === routeId);
}

/** Replace / merge configurable routes. */
export function setRoutes(state: GameState, routes: Route[] | Partial<Record<RouteId, Route>>): GameState {
  return { ...state, routes: routesFrom(routes) };
}

// ---------------------------------------------------------------------------
// Pure scoring / route resolution
// ---------------------------------------------------------------------------

export function resolveRoute(
  player: PlayerState,
  route: Route,
  isCorrect: boolean,
  maxSteps = MAX_STEPS,
): { player: PlayerState; answer: Omit<AnswerResult, 'questionId' | 'selectedIndex' | 'correctIndex'> } {
  const fromPosition = player.position;
  let toPosition: number;
  let stepsGained = 0;
  let movedBack = 0;
  let stunMs = 0;
  let status: PlayerStatus;

  if (isCorrect) {
    const r = applyCorrect(fromPosition, route);
    toPosition = Math.min(maxSteps, r.newPosition);
    stepsGained = toPosition - fromPosition;
    stunMs = 0;
    status = toPosition >= maxSteps ? 'finished' : 'active';
  } else {
    toPosition = applyWrong(fromPosition, route);
    movedBack = fromPosition - toPosition;
    stunMs = route.stun;
    status = 'stunned';
  }

  const updated: PlayerState = {
    ...player,
    position: toPosition,
    checkpoint: checkpointFromPosition(toPosition),
    status: toPosition >= maxSteps ? 'finished' : status,
    stunEndsAt: isCorrect ? 0 : 0, // set by caller (needs `now`)
    lastRouteId: route.id,
  };

  return {
    player: updated,
    answer: { routeId: route.id, correct: isCorrect, stepsGained, movedBack, stunMs, fromPosition, toPosition },
  };
}

// ---------------------------------------------------------------------------
// State transitions (pure)
// ---------------------------------------------------------------------------

/** WAITING -> STARTING -> CHOOSING_ROUTE */
export function startGame(state: GameState, now: number = state.now): EngineResult {
  if (state.phase === 'FINISHED') return invalid(state, 'START_GAME', 'already finished', now);
  if (state.phase !== 'WAITING') return invalid(state, 'START_GAME', `cannot start from ${state.phase}`, now);
  const playerId = state.currentPlayerId ?? state.players[0]?.id ?? 'p1';
  let s: GameState = { ...state, phase: 'STARTING', now };
  s = { ...s, phase: 'CHOOSING_ROUTE' };
  return { state: s, events: [{ type: 'GAME_STARTED', at: now, playerId }] };
}

/** CHOOSING_ROUTE -> ANSWERING */
export function chooseRoute(state: GameState, routeId: RouteId, now: number = state.now): EngineResult {
  if (state.phase !== 'CHOOSING_ROUTE') return invalid(state, 'CHOOSE_ROUTE', `cannot choose route in ${state.phase}`, now);

  const player = currentPlayer(state);
  if (!player) return invalid(state, 'CHOOSE_ROUTE', 'no current player', now);
  if (player.status === 'finished') return invalid(state, 'CHOOSE_ROUTE', 'player finished', now);
  if (player.status === 'stunned' && player.stunEndsAt > now) return invalid(state, 'CHOOSE_ROUTE', 'player is stunned', now);

  const route = getRoute(state, routeId);
  if (!route) return invalid(state, 'CHOOSE_ROUTE', `unknown route ${routeId}`, now);

  const s: GameState = { ...state, phase: 'ANSWERING', currentRoute: route, now };
  // currentQuestion is supplied separately (game doesn't pick/render questions); require it before answering.
  return {
    state: s,
    events: [
      { type: 'ROUTE_CHOSEN', at: now, playerId: player.id, routeId, route },
    ],
  };
}

/** Attach a question while ANSWERING. */
export function presentQuestion(state: GameState, question: Question, now: number = state.now): EngineResult {
  if (state.phase !== 'ANSWERING' && state.phase !== 'CHOOSING_ROUTE') return invalid(state, 'PRESENT_QUESTION', `cannot present in ${state.phase}`, now);
  const player = currentPlayer(state);
  if (!player) return invalid(state, 'PRESENT_QUESTION', 'no current player', now);
  const s: GameState = { ...state, phase: 'ANSWERING', currentQuestion: question, now };
  const routeId = (state.currentRoute?.id ?? question.tier ?? 'easy') as RouteId;
  return { state: s, events: [{ type: 'QUESTION_PRESENTED', at: now, playerId: player.id, questionId: question.id, routeId }] };
}

/** ANSWERING -> RESOLVING -> MOVING -> CHOOSING_ROUTE | FINISHED */
export function submitAnswer(state: GameState, selectedIndex: number, now: number = state.now): EngineResult {
  if (state.phase !== 'ANSWERING') return invalid(state, 'SUBMIT_ANSWER', `cannot answer in ${state.phase}`, now);

  const player = currentPlayer(state);
  if (!player) return invalid(state, 'SUBMIT_ANSWER', 'no current player', now);
  if (player.status === 'finished') return invalid(state, 'SUBMIT_ANSWER', 'player finished', now);
  if (player.status === 'stunned' && player.stunEndsAt > now) return invalid(state, 'SUBMIT_ANSWER', 'player is stunned', now);

  const question = state.currentQuestion;
  const route = state.currentRoute;
  if (!question) return invalid(state, 'SUBMIT_ANSWER', 'no current question', now);
  if (!route) return invalid(state, 'SUBMIT_ANSWER', 'no current route', now);

  // invalid-action protection: selectedIndex must be a valid option
  if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.options.length) {
    return invalid(state, 'SUBMIT_ANSWER', `selectedIndex ${selectedIndex} out of range`, now);
  }

  const correctIndex = question.correct ?? -1; // P04: server-validated questions may omit `correct`
  const isCorrect = selectedIndex === correctIndex;
  const resolved = resolveRoute(player, route, isCorrect, state.maxSteps);

  const fromPosition = player.position;
  const toPosition = resolved.player.position;
  const stunMs = resolved.answer.stunMs;
  const stunEndsAt = isCorrect ? 0 : now + stunMs;

  const nextPlayer: PlayerState = {
    ...resolved.player,
    stunEndsAt,
    status: toPosition >= state.maxSteps ? 'finished' : (stunMs > 0 ? 'stunned' : 'active'),
    correct: player.correct + (isCorrect ? 1 : 0),
    incorrect: player.incorrect + (isCorrect ? 0 : 1),
    answeredCorrect: isCorrect ? [...player.answeredCorrect, question.id] : player.answeredCorrect,
    missed: isCorrect ? player.missed : [...player.missed, question.id],
    vocabSeen: [...player.vocabSeen, question.vocab],
  };

  const answerResult: AnswerResult = {
    ...resolved.answer,
    questionId: question.id,
    selectedIndex,
    correctIndex,
  };

  // RESOLVING -> MOVING
  let s: GameState = { ...state, phase: 'RESOLVING', now };
  s = withPlayer(s, player.id, () => nextPlayer);
  s = { ...s, phase: 'MOVING' };

  const events: GameEvent[] = [
    { type: 'ANSWER_SUBMITTED', at: now, playerId: player.id, questionId: question.id, selectedIndex },
    { type: 'ANSWER_RESOLVED', at: now, playerId: player.id, result: answerResult },
    { type: 'MOVED', at: now, playerId: player.id, fromPosition, toPosition },
  ];

  if (stunMs > 0) {
    events.push({ type: 'STUN_APPLIED', at: now, playerId: player.id, stunMs, stunEndsAt });
  }

  // checkpoint reached?
  const prevCheckpoint = player.checkpoint;
  if (nextPlayer.checkpoint > prevCheckpoint && nextPlayer.status !== 'finished') {
    events.push({ type: 'CHECKPOINT_REACHED', at: now, playerId: player.id, checkpoint: nextPlayer.checkpoint });
  }

  // finish detection
  if (nextPlayer.status === 'finished' || toPosition >= state.maxSteps) {
    s = { ...s, phase: 'FINISHED' };
    const result = computeMatchResult(s);
    s = { ...s, result };
    events.push({ type: 'FINISHED', at: now, playerId: player.id, result });
  } else {
    s = { ...s, phase: 'CHOOSING_ROUTE', currentRoute: null, currentQuestion: null };
  }

  return { state: s, events };
}

/** Clear stun when time has elapsed; no-op otherwise. */
export function clearStun(state: GameState, playerId?: string, now: number = state.now): EngineResult {
  const id = playerId ?? state.currentPlayerId;
  if (!id) return invalid(state, 'CLEAR_STUN', 'no player', now);
  const player = state.players.find((p) => p.id === id);
  if (!player) return invalid(state, 'CLEAR_STUN', `unknown player ${id}`, now);
  if (player.status !== 'stunned') return { state, events: [] };
  if (player.stunEndsAt > now) return { state, events: [] }; // invalid-action protection: not yet elapsed
  const s = withPlayer(state, id, (p) => ({ ...p, status: p.position >= state.maxSteps ? 'finished' : 'active', stunEndsAt: 0 }));
  return { state: { ...s, now }, events: [{ type: 'STUN_CLEARED', at: now, playerId: id }] };
}

/** Advance phase MOVING -> CHOOSING_ROUTE (no-op if already advanced by submitAnswer). */
export function advance(state: GameState, now: number = state.now): EngineResult {
  if (state.phase === 'FINISHED') return invalid(state, 'ADVANCE', 'finished', now);
  if (state.phase !== 'MOVING') return invalid(state, 'ADVANCE', `cannot advance in ${state.phase}`, now);
  return { state: { ...state, phase: 'CHOOSING_ROUTE', currentRoute: null, currentQuestion: null, now }, events: [] };
}

/** Reset to WAITING (new match). */
export function resetGame(state: GameState, now: number = state.now): GameState {
  return createInitialState({
    matchId: state.matchId, players: state.players.map((p) => createPlayer(p.id, p.name)),
    routes: state.routes, totalCheckpoints: state.totalCheckpoints, maxSteps: state.maxSteps, now,
  });
}

// ---------------------------------------------------------------------------
// Event reducer (applyGameEvent) — pure
// ---------------------------------------------------------------------------

export function applyGameEvent(state: GameState, event: GameEvent): GameState {
  switch (event.type) {
    case 'GAME_STARTED':
      return { ...state, phase: 'CHOOSING_ROUTE', currentPlayerId: event.playerId, now: event.at };
    case 'ROUTE_CHOSEN':
      return { ...state, phase: 'ANSWERING', currentRoute: event.route, currentPlayerId: event.playerId, now: event.at };
    case 'QUESTION_PRESENTED':
      return { ...state, phase: 'ANSWERING', currentPlayerId: event.playerId, now: event.at };
    case 'MOVED': {
      const p = event.playerId;
      const s = withPlayer(state, p, (pl) => ({ ...pl, position: event.toPosition, checkpoint: checkpointFromPosition(event.toPosition) }));
      return { ...s, now: event.at };
    }
    case 'STUN_APPLIED':
      return { ...withPlayer(state, event.playerId, (pl) => ({ ...pl, status: 'stunned', stunEndsAt: event.stunEndsAt })), now: event.at };
    case 'STUN_CLEARED':
      return { ...withPlayer(state, event.playerId, (pl) => ({ ...pl, status: pl.position >= state.maxSteps ? 'finished' : 'active', stunEndsAt: 0 })), now: event.at };
    case 'FINISHED':
      return { ...state, phase: 'FINISHED', result: event.result, now: event.at };
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// MatchResult
// ---------------------------------------------------------------------------

export function computeMatchResult(state: GameState): MatchResult {
  const sorted = [...state.players].sort((a, b) =>
    b.position - a.position || b.correct - a.correct || a.incorrect - b.incorrect || a.id.localeCompare(b.id),
  );
  const participants: ParticipantResult[] = sorted.map((p, i) => ({
    playerId: p.id,
    position: p.position,
    correct: p.correct,
    incorrect: p.incorrect,
    rank: i + 1,
    finished: p.status === 'finished' || p.position >= state.maxSteps,
  }));
  const finished = state.players.some((p) => p.status === 'finished' || p.position >= state.maxSteps);
  const winnerId = participants.length ? participants[0].playerId : null;
  return {
    matchId: state.matchId,
    finished,
    winnerId,
    participants,
    totalCorrect: state.players.reduce((s, p) => s + p.correct, 0),
    totalIncorrect: state.players.reduce((s, p) => s + p.incorrect, 0),
  };
}
