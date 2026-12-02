import { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import Phaser from 'phaser';
import { PrototypeScene } from '../scenes/PrototypeScene';
import type { PathId, RaceState } from '../game-core';

export interface PrototypeCanvasHandle {
  applyOutcome: (pathId: PathId, isCorrect?: boolean) => RaceState | null;
  chooseRoute: (pathId: PathId) => RaceState | null;
  resetRace: () => void;
  setPaths: (paths: Partial<Record<PathId, any>>) => void;
}

interface PrototypeCanvasProps {
  onStateChange?: (state: RaceState) => void;
  onFinish?: (state: RaceState) => void;
  width?: number;
  height?: number;
}

/** Thin React wrapper. No game logic here; Phaser scene owns rendering + rules. */
export const PrototypeCanvas = forwardRef<PrototypeCanvasHandle, PrototypeCanvasProps>(
  ({ onStateChange, onFinish, width = 800, height = 480 }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const gameRef = useRef<Phaser.Game | null>(null);
    const sceneRef = useRef<PrototypeScene | null>(null);
    const onStateChangeRef = useRef(onStateChange);
    const onFinishRef = useRef(onFinish);
    onStateChangeRef.current = onStateChange;
    onFinishRef.current = onFinish;

    useEffect(() => {
      if (!containerRef.current) return;

      const scene = new PrototypeScene();
      sceneRef.current = scene;

      const config: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        parent: containerRef.current,
        width,
        height,
        backgroundColor: '#0f1419',
        scene,
        render: { antialias: true, pixelArt: true },
      };

      const game = new Phaser.Game(config);
      gameRef.current = game;

      game.events.once('ready', () => {
        scene.onStateChange = (s) => onStateChangeRef.current?.(s);
        scene.onFinish = (s) => onFinishRef.current?.(s);
      });

      return () => {
        game.destroy(true);
        gameRef.current = null;
        sceneRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useImperativeHandle(ref, () => ({
      applyOutcome: (pathId, isCorrect = true) => sceneRef.current?.applyOutcome(pathId, isCorrect) ?? null,
      chooseRoute: (pathId) => sceneRef.current?.chooseRoute(pathId) ?? null,
      resetRace: () => sceneRef.current?.resetRace(),
      setPaths: (paths) => sceneRef.current?.setPaths(paths),
    }));

    return <div ref={containerRef} className="w-full max-w-3xl mx-auto rounded-lg overflow-hidden border border-gray-700" />;
  },
);

PrototypeCanvas.displayName = 'PrototypeCanvas';
