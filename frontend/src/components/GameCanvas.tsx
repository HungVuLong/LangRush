import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { MAX_STEPS } from '../utils/gameConfig';
import { useGameStore } from '../hooks/useGameStore';
import { RaceScene } from '../scenes/RaceScene';

interface GameCanvasProps {
  raceState: { position: number; checkpoint: number };
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ raceState }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<Phaser.Scene | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: 'phaser-game-container',
      width: 640,
      height: 300,
      backgroundColor: '#f4f5f7',
      scene: RaceScene,
      render: { antialias: true },
    };

    gameRef.current = new Phaser.Game(config);

    gameRef.current.events.once('ready', () => {
      sceneRef.current = gameRef.current?.scene.getScene('RaceScene') || null;
      if (sceneRef.current) {
        bindSceneCallbacks();
      }
    });

    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  const bindSceneCallbacks = () => {
    const scene = sceneRef.current as any;
    if (!scene) return;

    scene.onCheckpointReached = (data: any) => {
      useGameStore.getState().updateRaceState({
        checkpoint: data.checkpoint - 1,
        position: data.position,
        correct: data.correct,
        incorrect: data.incorrect,
      });

      if (data.showChoice) {
        useGameStore.getState().updateRaceState({ showCheckpointModal: true });
      }
    };

    scene.onQuestionAnswered = (data: any) => {
      if (data.showQuestion) {
        useGameStore.getState().updateRaceState({
          currentPath: data.path,
          currentQuestion: data.question,
          showQuestionModal: true,
          showCheckpointModal: false,
        });
      } else if (data.showFeedback) {
        useGameStore.getState().updateRaceState({
          feedback: { correct: data.correct, message: '' },
          selectedIndex: data.selectedIndex,
        });
      } else if (data.stunEnded) {
        useGameStore.getState().setStun(false, 0);
      }
    };

    scene.onRaceFinished = (data: any) => {
      useGameStore.getState().updateRaceState({
        correct: data.correct,
        incorrect: data.incorrect,
        position: data.position,
        vocab: data.vocab,
        raceFinished: true,
      });
    };
  };

  // Sync race state to Phaser scene
  useEffect(() => {
    const scene = sceneRef.current as any;
    if (!scene) return;

    if (scene.playerToken) {
      const trackLeft = 40;
      const trackRight = 640 - 40;
      const trackWidth = trackRight - trackLeft;
      const pct = Math.max(0, Math.min(1, raceState.position / MAX_STEPS));
      const x = trackLeft + trackWidth * pct;
      scene.tweens.add({
        targets: scene.playerToken,
        x: x,
        duration: 400,
        ease: 'Cubic.easeOut',
      });
    }

    if (scene.checkpointMarkers) {
      scene.checkpointMarkers.forEach((cp: any, i: number) => {
        if (i < raceState.checkpoint) {
          cp.marker.setFillStyle(0x1f7a4d, 1);
          cp.label.setColor('#1f7a4d');
        } else if (i === raceState.checkpoint) {
          cp.marker.setFillStyle(0xff9800, 1);
          cp.label.setColor('#ff9800');
        } else {
          cp.marker.setFillStyle(0x2b5bd7, 0.6);
          cp.label.setColor('#2b5bd7');
        }
      });
    }
  }, [raceState.position, raceState.checkpoint]);

  return <div ref={containerRef} id="phaser-game-container" className="w-full max-w-2xl mx-auto" />;
};
