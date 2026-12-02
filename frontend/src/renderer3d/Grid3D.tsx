import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Cell3D } from './Cell3D';
import { validNeighbors, key } from '../game-core/grid';
import type { Cell, Grid, GridPosition, MapDefinition, Direction } from '../game-core/grid';
import { createGrid } from '../game-core/grid';

export interface Grid3DProps {
  /** Data-defined map. NOT hardcoded in rendering. */
  definition?: MapDefinition;
  /** Or a pre-built grid. */
  grid?: Grid;
  /** rows/columns convenience. */
  rows?: number;
  columns?: number;
  cellSize?: number;
  current?: GridPosition;
  selected?: GridPosition | null;
  occupied?: GridPosition[];
  highlightValid?: boolean;
  onCellClick?: (cell: Cell) => void;
  className?: string;
}

/** Working 3D grid map. Stylized low-poly. Soft lighting + shadows. Responsive. */
export function Grid3D({
  definition, grid: providedGrid, rows, columns, cellSize, current, selected, occupied = [], highlightValid = true, onCellClick, className,
}: Grid3DProps) {
  const grid = useMemo<Grid>(() => {
    if (providedGrid) return providedGrid;
    if (definition) return createGrid(definition);
    return createGrid({ rows: rows ?? 8, columns: columns ?? 8, cellSize: cellSize ?? 1 });
  }, [providedGrid, definition, rows, columns, cellSize]);

  const cur = current ?? grid.start;
  const validKeys = useMemo(() => {
    const set = new Set<string>();
    if (highlightValid) for (const n of validNeighbors(grid, cur, occupied)) set.add(key(n.position));
    return set;
  }, [grid, cur, occupied, highlightValid]);

  const occKeys = useMemo(() => new Set(occupied.map(key)), [occupied]);
  const cs = grid.cellSize;
  const width = grid.columns * cs;
  const depth = grid.rows * cs;
  const cx = width / 2;
  const cz = depth / 2;
  const dist = Math.max(grid.rows, grid.columns) * cs * 1.5 + 5;

  return (
    <div className={className ?? 'w-full h-[480px] rounded-2xl overflow-hidden'} style={{ minHeight: 320 }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [cx + dist * 0.7, dist, cz + dist * 0.7], fov: 45, near: 0.1, far: 200 }}
        onCreated={({ gl }) => gl.setClearColor('#0b1020')}
        style={{ width: '100%', height: '100%' }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[cx + 5, 12, cz + 3]} intensity={1.1} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[cx - 4, 6, cz - 4]} intensity={0.3} />
        <hemisphereLight intensity={0.4} groundColor="#1f2937" />

        {/* board base */}
        <mesh receiveShadow position={[cx, -0.1, cz]}>
          <boxGeometry args={[width + 0.6, 0.2, depth + 0.6]} />
          <meshStandardMaterial color="#1e293b" roughness={1} />
        </mesh>

        {grid.cells.map((cell) => (
          <Cell3D
            key={key(cell.position)}
            cell={cell}
            cellSize={cs}
            current={cell.position.x === cur.x && cell.position.y === cur.y}
            valid={validKeys.has(key(cell.position))}
            selected={!!selected && selected.x === cell.position.x && selected.y === cell.position.y}
            occupied={occKeys.has(key(cell.position))}
            onClick={onCellClick}
          />
        ))}

        <OrbitControls
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={dist * 0.4}
          maxDistance={dist * 2}
          maxPolarAngle={Math.PI / 2.2}
          minPolarAngle={0.3}
          target={[cx, 0, cz]}
        />
      </Canvas>
    </div>
  );
}

export type { Direction };
