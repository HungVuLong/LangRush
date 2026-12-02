/**
 * game-core/grid.ts — P02 3D grid map. Grid data SEPARATE from 3D meshes. No rendering. No Phaser. No Three.
 *
 * Logical grid position is source of truth. `GridPosition{x,y}`. Four directions. No diagonal.
 */

export interface GridPosition { x: number; y: number }

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type CellState = 'NORMAL' | 'WALKABLE' | 'BLOCKED' | 'DECISION' | 'START' | 'FINISH' | 'PLAYER_OCCUPIED';

export const CELL_STATES: CellState[] = ['NORMAL', 'WALKABLE', 'BLOCKED', 'DECISION', 'START', 'FINISH', 'PLAYER_OCCUPIED'];

export const DIRECTIONS: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

export const DIRECTION_DELTA: Record<Direction, GridPosition> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export interface Cell {
  position: GridPosition;
  state: CellState;
  walkable: boolean;
  /** explicit branching connections (route graph). */
  connections?: Partial<Record<Direction, GridPosition>>;
  routeId?: 'easy' | 'medium' | 'hard';
  meta?: Record<string, unknown>;
}

export interface Grid {
  rows: number;
  columns: number;
  cellSize: number;
  origin: GridPosition;
  cells: Cell[];
  start: GridPosition;
  finish: GridPosition;
}

/** Data-defined map (NOT hardcoded in rendering). */
export interface MapDefinition {
  rows: number;
  columns: number;
  cellSize?: number;
  start?: GridPosition;
  finish?: GridPosition;
  /** `x,y` keys of blocked cells. */
  blocked?: string[];
  /** `x,y` keys of decision cells. */
  decision?: string[];
  /** `x,y` keys of explicitly walkable cells. */
  walkable?: string[];
  connections?: Record<string, Partial<Record<Direction, GridPosition>>>;
}

export function key(p: GridPosition): string { return `${p.x},${p.y}`; }

export function createGrid(def: MapDefinition): Grid {
  const rows = Math.max(1, Math.floor(def.rows));
  const columns = Math.max(1, Math.floor(def.columns));
  const cellSize = def.cellSize ?? 1;
  const start = def.start ?? { x: 0, y: rows - 1 };
  const finish = def.finish ?? { x: columns - 1, y: 0 };
  const blocked = new Set((def.blocked ?? []).map(normalizeKey));
  const decision = new Set((def.decision ?? []).map(normalizeKey));
  const walkable = new Set((def.walkable ?? []).map(normalizeKey));

  const cells: Cell[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const position = { x, y };
      const k = key(position);
      let state: CellState = 'NORMAL';
      if (samePos(position, start)) state = 'START';
      else if (samePos(position, finish)) state = 'FINISH';
      else if (blocked.has(k)) state = 'BLOCKED';
      else if (decision.has(k)) state = 'DECISION';
      else if (walkable.has(k)) state = 'WALKABLE';
      const isWalkable = state !== 'BLOCKED';
      cells.push({ position, state, walkable: isWalkable, connections: def.connections?.[k] });
    }
  }
  return { rows, columns, cellSize, origin: { x: 0, y: 0 }, cells, start, finish };
}

function normalizeKey(k: string): string { return k.trim(); }
function samePos(a: GridPosition, b: GridPosition): boolean { return a.x === b.x && a.y === b.y; }

export function cellAt(grid: Grid, p: GridPosition): Cell | undefined {
  if (p.x < 0 || p.y < 0 || p.x >= grid.columns || p.y >= grid.rows) return undefined;
  return grid.cells[p.y * grid.columns + p.x];
}

export function applyDirection(from: GridPosition, dir: Direction, amount = 1): GridPosition {
  const d = DIRECTION_DELTA[dir];
  return { x: from.x + d.x * amount, y: from.y + d.y * amount };
}

export function isValidDirection(d: unknown): d is Direction {
  return d === 'UP' || d === 'DOWN' || d === 'LEFT' || d === 'RIGHT';
}

/** Is target a valid adjacent move (no diagonal, in-bounds, walkable, route-connection-ok, not occupied)? */
export function canMove(grid: Grid, from: GridPosition, dir: Direction, occupied: GridPosition[] = []): boolean {
  if (!isValidDirection(dir)) return false;
  const cell = cellAt(grid, from);
  if (!cell || !cell.walkable) return false;
  const target = applyDirection(from, dir);
  // no diagonal: exactly one axis changes by 1
  if (Math.abs(target.x - from.x) + Math.abs(target.y - from.y) !== 1) return false;
  const dest = cellAt(grid, target);
  if (!dest || !dest.walkable || dest.state === 'BLOCKED') return false;
  // branching DECISION cells require explicit connection
  if (cell.state === 'DECISION' && cell.connections && !cell.connections[dir]) {
    if (Object.keys(cell.connections).length > 0) return false;
  }
  // no overlapping movement
  if (occupied.some((o) => o.x === target.x && o.y === target.y)) return false;
  return true;
}

/** Neighboring walkable cells (no diagonal). */
export function validNeighbors(grid: Grid, from: GridPosition, occupied: GridPosition[] = []): Array<{ direction: Direction; position: GridPosition }> {
  return DIRECTIONS.filter((d) => canMove(grid, from, d, occupied)).map((d) => ({ direction: d, position: applyDirection(from, d) }));
}

/** Logical -> world space (renderer only). */
export function gridToWorld(p: GridPosition, cellSize = 1, origin: GridPosition = { x: 0, y: 0 }): { x: number; z: number; y: number } {
  return { x: (origin.x + p.x) * cellSize, y: 0, z: (origin.y + p.y) * cellSize };
}
