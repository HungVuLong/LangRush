import type { Cell } from '../game-core/grid';
import { gridToWorld } from '../game-core/grid';

export interface Cell3DProps {
  cell: Cell;
  cellSize: number;
  /** current player cell */
  current?: boolean;
  /** valid neighboring cell */
  valid?: boolean;
  /** selected cell */
  selected?: boolean;
  /** player occupies */
  occupied?: boolean;
  onClick?: (cell: Cell) => void;
}

const COLORS: Record<string, string> = {
  NORMAL: '#cbd5e1',
  WALKABLE: '#86efac',
  BLOCKED: '#ef4444',
  DECISION: '#fbbf24',
  START: '#22c55e',
  FINISH: '#38bdf8',
  PLAYER_OCCUPIED: '#a78bfa',
};

/** Reusable low-poly 3D cell. Rendering only; grid data separate. */
export function Cell3D({ cell, cellSize, current, valid, selected, occupied, onClick }: Cell3DProps) {
  const blocked = cell.state === 'BLOCKED';
  const height = blocked ? 0.55 : 0.12;
  const color = occupied ? COLORS.PLAYER_OCCUPIED : COLORS[cell.state] ?? COLORS.NORMAL;
  const w = gridToWorld(cell.position, cellSize);
  const size = cellSize * 0.92;

  return (
    <group
      position={[w.x + cellSize / 2, height / 2, w.z + cellSize / 2]}
      onClick={(e) => { e.stopPropagation(); onClick?.(cell); }}
    >
      {/* cell tile */}
      <mesh receiveShadow castShadow={!blocked}>
        <boxGeometry args={[size, height, size]} />
        <meshStandardMaterial color={color} roughness={0.85} metalness={0.05} transparent={blocked} opacity={blocked ? 0.95 : 1} />
      </mesh>
      {/* blocked marker */}
      {blocked && (
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[size * 0.5, 0.4, size * 0.5]} />
          <meshStandardMaterial color="#991b1b" />
        </mesh>
      )}
      {/* current player cell highlight */}
      {current && (
        <mesh position={[0, 0.18, 0]}>
          <ringGeometry args={[size * 0.45, size * 0.5, 32]} />
          <meshBasicMaterial color="#7c3aed" toneMapped={false} />
        </mesh>
      )}
      {/* valid neighbor highlight */}
      {valid && !current && (
        <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[size * 0.3, size * 0.38, 32]} />
          <meshBasicMaterial color="#0ea5e9" toneMapped={false} transparent opacity={0.8} />
        </mesh>
      )}
      {/* selected */}
      {selected && (
        <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[size * 0.42, size * 0.48, 32]} />
          <meshBasicMaterial color="#f59e0b" toneMapped={false} />
        </mesh>
      )}
      {/* start/finish markers */}
      {cell.state === 'START' && <mesh position={[0, 0.4, 0]}><coneGeometry args={[size * 0.25, 0.5, 4]} /><meshStandardMaterial color="#166534" /></mesh>}
      {cell.state === 'FINISH' && <mesh position={[0, 0.4, 0]}><coneGeometry args={[size * 0.25, 0.5, 4]} /><meshStandardMaterial color="#075985" /></mesh>}
      {cell.state === 'DECISION' && <mesh position={[0, 0.35, 0]}><octahedronGeometry args={[size * 0.22, 0]} /><meshStandardMaterial color="#92400e" emissive="#f59e0b" emissiveIntensity={0.2} /></mesh>}
    </group>
  );
}
