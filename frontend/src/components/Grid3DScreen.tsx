import { useMemo, useState } from 'react';
import { Grid3D } from '../renderer3d/Grid3D';
import { createGrid, canMove, validNeighbors, applyDirection } from '../game-core/grid';
import type { Cell, GridPosition, Direction, MapDefinition } from '../game-core/grid';

const DEFAULT_DEF: MapDefinition = {
  rows: 8, columns: 8, cellSize: 1,
  start: { x: 0, y: 7 }, finish: { x: 7, y: 0 },
  blocked: ['3,3', '3,4', '4,3', '4,4', '5,2', '2,5'],
  decision: ['2,3', '5,4'],
};

/** P02 standalone 3D grid map prototype. No question system. No hardcoded rendering. */
export function Grid3DScreen({ onExit }: { onExit?: () => void }) {
  const [rows, setRows] = useState(8);
  const [cols, setCols] = useState(8);
  const [def] = useState<MapDefinition>(DEFAULT_DEF);
  const [pos, setPos] = useState<GridPosition>(def.start ?? { x: 0, y: def.rows - 1 });

  const grid = useMemo(() => createGrid({ ...def, rows, columns: cols }), [def, rows, cols]);
  const valid = useMemo(() => validNeighbors(grid, pos, []), [grid, pos]);

  const move = (dir: Direction) => {
    if (canMove(grid, pos, dir, [])) setPos(applyDirection(pos, dir));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold">3D Grid Map Prototype</h1>
        {onExit && <button className="px-3 py-1 border rounded" onClick={onExit}>Exit</button>}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1">Rows
          <input type="number" min={2} max={32} value={rows} onChange={(e) => setRows(Number(e.target.value))} className="w-16 border rounded px-1" />
        </label>
        <label className="flex items-center gap-1">Columns
          <input type="number" min={2} max={32} value={cols} onChange={(e) => setCols(Number(e.target.value))} className="w-16 border rounded px-1" />
        </label>
        <button className="px-3 py-1 border rounded" onClick={() => setPos(grid.start)}>Reset to START</button>
        <span className="font-mono">Player cell: {pos.x},{pos.y}</span>
      </div>

      <Grid3D
        grid={grid}
        current={pos}
        occupied={[pos]}
        onCellClick={(cell: Cell) => { /* no-op; movement via 4-dir buttons; no question system */ void cell; }}
        className="w-full h-[420px] sm:h-[520px] rounded-2xl overflow-hidden border"
      />

      <div className="grid grid-cols-3 gap-2 max-w-[180px] mx-auto">
        <div />
        <button className="p-3 border rounded" onClick={() => move('UP')} aria-label="Move up">▲</button>
        <div />
        <button className="p-3 border rounded" onClick={() => move('LEFT')} aria-label="Move left">◀</button>
        <button className="p-3 border rounded" onClick={() => move('DOWN')} aria-label="Move down">▼</button>
        <button className="p-3 border rounded" onClick={() => move('RIGHT')} aria-label="Move right">▶</button>
      </div>

      <div className="text-sm">
        <strong>Valid neighbors:</strong>{' '}
        {valid.length ? valid.map((n) => `${n.direction}→${n.position.x},${n.position.y}`).join(' · ') : 'none'}
      </div>
    </div>
  );
}

export default Grid3DScreen;

