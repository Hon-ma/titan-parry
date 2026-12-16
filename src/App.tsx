/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ContinentMapUI } from './components/ContinentMapUI';
import { ControlsModal } from './components/ControlsModal';
import { TitleScreen } from './components/TitleScreen';
import { MAP_NODE_DOSSIERS } from './game/bossDossierData';
import { GameEngine } from './game/engine';
import { EngineUISnapshot } from './game/types';

const INITIAL_SNAPSHOT: EngineUISnapshot = {
  state: 'TITLE',
  selectedIndex: 0,
  currentMapNode: 0,
  unlockedMaxNode: 1,
  isMoving: false,
  isUnlockAnimating: false,
  unlockTargetNode: null,
  muted: false,
  records: {},
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [snapshot, setSnapshot] = useState<EngineUISnapshot>(INITIAL_SNAPSHOT);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [skipIntro, setSkipIntro] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.focus();

    const engine = new GameEngine(canvas);
    engineRef.current = engine;
    engine.setUiCallback((snap) => setSnapshot(snap));
    const unmount = engine.mount();

    return () => {
      engine.setUiCallback(null);
      engineRef.current = null;
      unmount();
    };
  }, []);

  const openControls = useCallback(() => {
    engineRef.current?.setUiModalOpen(true);
    setControlsOpen(true);
  }, []);

  const closeControls = useCallback(() => {
    engineRef.current?.setUiModalOpen(false);
    setControlsOpen(false);
    canvasRef.current?.focus();
  }, []);

  const handleEnterMap = useCallback(() => {
    engineRef.current?.goToSelect(false);
    canvasRef.current?.focus();
  }, []);

  const handleGoTitle = useCallback(() => {
    engineRef.current?.goToTitle();
    canvasRef.current?.focus();
  }, []);

  const handleWalkToNode = useCallback((nodeIndex: number) => {
    engineRef.current?.walkToNode(nodeIndex);
    canvasRef.current?.focus();
  }, []);

  const handleLaunchBoss = useCallback(() => {
    engineRef.current?.launchSelectedBoss(skipIntro);
    canvasRef.current?.focus();
  }, [skipIntro]);

  // DEV_ONLY: Launch Dark Ashura Phase 2 test battle
  const handleLaunchDevAshuraP2 = useCallback((withTransition: boolean) => {
    engineRef.current?.launchDevAshuraP2(withTransition);
    canvasRef.current?.focus();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
    canvasRef.current?.focus();
  }, []);

  const handleToggleSkipIntro = useCallback((next: boolean) => {
    setSkipIntro(next);
    engineRef.current?.setSkipIntro(next);
  }, []);

  const handleHoverNode = useCallback((nodeIndex: number | null) => {
    engineRef.current?.setHoveredMapNode(nodeIndex);
  }, []);

  const registerMapCamSync = useCallback(
    (cb: ((camX: number, camY: number) => void) | null) => {
      engineRef.current?.setMapCamCallback(cb);
    },
    []
  );

  const handlePanMap = useCallback((dxPixel: number, dyPixel: number) => {
    engineRef.current?.panMapCamera(dxPixel, dyPixel);
  }, []);

  const handleCenterMap = useCallback((worldX: number, worldY: number) => {
    engineRef.current?.centerMapCameraOn(worldX, worldY);
  }, []);

  const handleResetMapFollow = useCallback(() => {
    engineRef.current?.resetMapCameraAutoFollow();
  }, []);

  const totalBosses = MAP_NODE_DOSSIERS.filter((d) => d.kind === 'BOSS').length;
  const clearedCount = MAP_NODE_DOSSIERS.filter(
    (d) => d.kind === 'BOSS' && d.bossId && snapshot.records[d.bossId]?.cleared
  ).length;

  return (
    <main className="w-screen h-screen bg-[#040408] flex items-center justify-center overflow-hidden select-none">
      <div
        className="relative overflow-hidden shadow-[0_0_70px_rgba(0,0,0,0.95)] bg-[#070810]"
        style={{
          width: 'min(100vw, 177.7778vh)',
          height: 'min(100vh, 56.25vw)',
        }}
      >
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          tabIndex={0}
          aria-label="TITAN PARRY"
          className="w-full h-full block pixel-canvas outline-none"
        />

        {snapshot.state === 'TITLE' && (
          <TitleScreen
            clearedCount={clearedCount}
            totalBosses={totalBosses}
            muted={snapshot.muted}
            onEnterMap={handleEnterMap}
            onOpenGuide={openControls}
            onToggleMute={handleToggleMute}
          />
        )}

        {snapshot.state === 'SELECT' && (
          <ContinentMapUI
            snapshot={snapshot}
            skipIntro={skipIntro}
            onWalkToNode={handleWalkToNode}
            onLaunchBoss={handleLaunchBoss}
            onLaunchDevAshuraP2={handleLaunchDevAshuraP2}
            onGoTitle={handleGoTitle}
            onOpenGuide={openControls}
            onToggleMute={handleToggleMute}
            onToggleSkipIntro={handleToggleSkipIntro}
            onHoverNode={handleHoverNode}
            registerMapCamSync={registerMapCamSync}
            onPanMap={handlePanMap}
            onCenterMap={handleCenterMap}
            onResetMapFollow={handleResetMapFollow}
          />
        )}

        <ControlsModal isOpen={controlsOpen} onClose={closeControls} />
      </div>
    </main>
  );
}
