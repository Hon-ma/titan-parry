/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ContinentMapUI } from './components/ContinentMapUI';
import { ControlsModal } from './components/ControlsModal';
import { DevModeModal } from './components/DevModeModal';
import { EquipmentScreen } from './components/EquipmentScreen';
import { ForgeWorkshopScreen } from './components/ForgeWorkshopScreen';
import { TitleScreen } from './components/TitleScreen';
import { TrainingHUD } from './components/TrainingHUD';
import { VictoryOverlay } from './components/VictoryOverlay';
import { isDossierVisible, MAP_NODE_DOSSIERS } from './game/bossDossierData';
import { GameEngine } from './game/engine';
import { buildEquipmentSnapshot, createStarterEquipmentState } from './game/equipmentData';
import { EngineUISnapshot, EquipmentSlot, TrainingSandboxOptions } from './game/types';

const INITIAL_SNAPSHOT: EngineUISnapshot = {
  state: 'TITLE',
  selectedIndex: 0,
  currentMapNode: 0,
  unlockedMaxNode: 1,
  unlockedBranchNodes: [],
  isMoving: false,
  isUnlockAnimating: false,
  unlockTargetNode: null,
  muted: false,
  records: {},
  devMode: false,
  trainingCompleted: false,
  trainingPromptDismissed: false,
  training: null,
  equipment: buildEquipmentSnapshot(createStarterEquipmentState()),
  lastVictorySummary: null,
  newlyUnlockedBranchNotice: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [snapshot, setSnapshot] = useState<EngineUISnapshot>(INITIAL_SNAPSHOT);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [devModeOpen, setDevModeOpen] = useState(false);
  const [equipScreenOpen, setEquipScreenOpen] = useState(false);
  const [equipOpenedFromForge, setEquipOpenedFromForge] = useState(false);
  const [forgeModalOpen, setForgeModalOpen] = useState(false);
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
    setControlsOpen(false);
    engineRef.current?.setUiModalOpen(devModeOpen || equipScreenOpen || forgeModalOpen);
    canvasRef.current?.focus();
  }, [devModeOpen, equipScreenOpen, forgeModalOpen]);

  const openDevMode = useCallback(() => {
    engineRef.current?.setUiModalOpen(true);
    setDevModeOpen(true);
  }, []);

  const closeDevMode = useCallback(() => {
    setDevModeOpen(false);
    engineRef.current?.setUiModalOpen(controlsOpen || equipScreenOpen || forgeModalOpen);
    canvasRef.current?.focus();
  }, [controlsOpen, equipScreenOpen, forgeModalOpen]);

  const openEquipOnly = useCallback(() => {
    if (!snapshot.devMode) return;
    engineRef.current?.setUiModalOpen(true);
    setForgeModalOpen(false);
    setEquipOpenedFromForge(false);
    setEquipScreenOpen(true);
  }, [snapshot.devMode]);

  const switchForgeToEquip = useCallback(() => {
    if (!snapshot.devMode) return;
    engineRef.current?.setUiModalOpen(true);
    setForgeModalOpen(false);
    setEquipOpenedFromForge(true);
    setEquipScreenOpen(true);
  }, [snapshot.devMode]);

  const returnEquipToForge = useCallback(() => {
    if (!snapshot.devMode) return;
    engineRef.current?.setUiModalOpen(true);
    setEquipScreenOpen(false);
    setEquipOpenedFromForge(false);
    setForgeModalOpen(true);
  }, [snapshot.devMode]);

  const closeEquipScreen = useCallback(() => {
    setEquipScreenOpen(false);
    setEquipOpenedFromForge(false);
    engineRef.current?.setUiModalOpen(controlsOpen || devModeOpen || forgeModalOpen);
    canvasRef.current?.focus();
  }, [controlsOpen, devModeOpen, forgeModalOpen]);

  const openForge = useCallback(() => {
    if (!snapshot.devMode) return;
    engineRef.current?.setUiModalOpen(true);
    setEquipScreenOpen(false);
    setEquipOpenedFromForge(false);
    setForgeModalOpen(true);
  }, [snapshot.devMode]);

  const closeForgeModal = useCallback(() => {
    setForgeModalOpen(false);
    engineRef.current?.setUiModalOpen(controlsOpen || devModeOpen || equipScreenOpen);
    canvasRef.current?.focus();
  }, [controlsOpen, devModeOpen, equipScreenOpen]);

  useEffect(() => {
    if (!snapshot.devMode && (equipScreenOpen || forgeModalOpen)) {
      setEquipScreenOpen(false);
      setEquipOpenedFromForge(false);
      setForgeModalOpen(false);
      engineRef.current?.setUiModalOpen(controlsOpen || devModeOpen);
    }
  }, [snapshot.devMode, equipScreenOpen, forgeModalOpen, controlsOpen, devModeOpen]);

  const handleEquipItem = useCallback((slot: EquipmentSlot, itemId: string | null) => {
    engineRef.current?.equipItem(slot, itemId);
  }, []);

  const handleCraftItem = useCallback((itemId: string) => {
    return engineRef.current?.craftItem(itemId) ?? false;
  }, []);

  const handleEnhanceItem = useCallback((itemId: string) => {
    return engineRef.current?.enhanceItem(itemId) ?? false;
  }, []);

  const handleEvolveItem = useCallback((itemId: string) => {
    return engineRef.current?.evolveItem(itemId) ?? false;
  }, []);

  const handleRetryVictory = useCallback(() => {
    engineRef.current?.retryFromVictory();
    canvasRef.current?.focus();
  }, []);

  const handleReturnVictory = useCallback(() => {
    engineRef.current?.returnFromVictory();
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

  const handleEnterDepthBranch = useCallback((nodeIndex: number) => {
    engineRef.current?.enterDepthBranch(nodeIndex);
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

  const handleActivateDevMode = useCallback((password: string) => {
    const ok = engineRef.current?.activateDevMode(password) ?? false;
    if (ok) {
      canvasRef.current?.focus();
    }
    return ok;
  }, []);

  const handleDeactivateDevMode = useCallback(() => {
    engineRef.current?.deactivateDevMode();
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

  const handleStartTraining = useCallback((mode: 'GUIDED' | 'SANDBOX') => {
    engineRef.current?.startTraining(mode);
    canvasRef.current?.focus();
  }, []);

  const handleSetTrainingStep = useCallback((stepIndex: number) => {
    engineRef.current?.setTrainingStep(stepIndex);
    canvasRef.current?.focus();
  }, []);

  const handleSwitchTrainingSandbox = useCallback(() => {
    engineRef.current?.switchTrainingToSandbox();
    canvasRef.current?.focus();
  }, []);

  const handleStartBossMockBattle = useCallback(() => {
    engineRef.current?.startBossMockBattle();
    canvasRef.current?.focus();
  }, []);

  const handleUpdateTrainingSandbox = useCallback((patch: Partial<TrainingSandboxOptions>) => {
    engineRef.current?.updateTrainingSandbox(patch);
    canvasRef.current?.focus();
  }, []);

  const handleDismissTrainingPrompt = useCallback(() => {
    engineRef.current?.dismissTrainingPrompt();
    canvasRef.current?.focus();
  }, []);

  const handleExitTraining = useCallback(() => {
    engineRef.current?.exitTrainingToOutpost();
    canvasRef.current?.focus();
  }, []);

  const visibleDossiers = MAP_NODE_DOSSIERS.filter((d) =>
    isDossierVisible(d, snapshot.devMode)
  );
  const mainBosses = visibleDossiers.filter((d) => d.kind === 'BOSS' && !d.isBranch);
  const branchBosses = visibleDossiers.filter((d) => d.kind === 'BOSS' && d.isBranch);
  const clearedCount = mainBosses.filter(
    (d) => d.bossId && snapshot.records[d.bossId]?.cleared
  ).length;
  const totalBosses = mainBosses.length;
  const depthClearedCount = branchBosses.filter(
    (d) => d.bossId && snapshot.records[d.bossId]?.cleared
  ).length;
  const depthTotalBosses = branchBosses.length;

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
            depthClearedCount={depthClearedCount}
            depthTotalBosses={
              snapshot.unlockedBranchNodes.length > 0 || depthClearedCount > 0 ? depthTotalBosses : 0
            }
            muted={snapshot.muted}
            devMode={snapshot.devMode}
            onEnterMap={handleEnterMap}
            onOpenGuide={openControls}
            onOpenDevMode={openDevMode}
            onToggleMute={handleToggleMute}
          />
        )}

        {snapshot.state === 'SELECT' && (
          <ContinentMapUI
            snapshot={snapshot}
            skipIntro={skipIntro}
            onWalkToNode={handleWalkToNode}
            onEnterDepthBranch={handleEnterDepthBranch}
            onLaunchBoss={handleLaunchBoss}
            onStartTraining={handleStartTraining}
            onDismissTrainingPrompt={handleDismissTrainingPrompt}
            onLaunchDevAshuraP2={handleLaunchDevAshuraP2}
            onGoTitle={handleGoTitle}
            onOpenGuide={openControls}
            onOpenEquip={openEquipOnly}
            onOpenForge={openForge}
            onToggleMute={handleToggleMute}
            onToggleSkipIntro={handleToggleSkipIntro}
            onHoverNode={handleHoverNode}
            registerMapCamSync={registerMapCamSync}
            onPanMap={handlePanMap}
            onCenterMap={handleCenterMap}
            onResetMapFollow={handleResetMapFollow}
          />
        )}

        {snapshot.state === 'BATTLE' &&
          snapshot.training?.active &&
          (snapshot.training.mode === 'GUIDED' ||
            snapshot.training.sandbox.opponent !== 'CLOTH_VOLCANOS' ||
            snapshot.training.clothVolcanosDefeated) && (
            <TrainingHUD
              training={snapshot.training}
              trainingCompleted={snapshot.trainingCompleted}
              onSelectStep={handleSetTrainingStep}
              onSwitchToSandbox={handleSwitchTrainingSandbox}
              onStartBossMockBattle={handleStartBossMockBattle}
              onUpdateSandbox={handleUpdateTrainingSandbox}
              onExit={handleExitTraining}
            />
          )}

        {snapshot.devMode && snapshot.state === 'VICTORY' && snapshot.lastVictorySummary && (
          <VictoryOverlay
            summary={snapshot.lastVictorySummary}
            newlyUnlockedBranchNotice={snapshot.newlyUnlockedBranchNotice}
            onRetry={handleRetryVictory}
            onReturn={handleReturnVictory}
          />
        )}

        <EquipmentScreen
          isOpen={snapshot.devMode && equipScreenOpen}
          equipment={snapshot.equipment}
          onEquip={handleEquipItem}
          onReturnToForge={equipOpenedFromForge ? returnEquipToForge : undefined}
          onClose={closeEquipScreen}
        />

        <ForgeWorkshopScreen
          isOpen={snapshot.devMode && forgeModalOpen}
          equipment={snapshot.equipment}
          records={snapshot.records}
          onCraft={handleCraftItem}
          onEnhance={handleEnhanceItem}
          onEvolve={handleEvolveItem}
          onEquip={handleEquipItem}
          onSwitchToEquipScreen={switchForgeToEquip}
          onClose={closeForgeModal}
        />

        <ControlsModal isOpen={controlsOpen} onClose={closeControls} />
        <DevModeModal
          isOpen={devModeOpen}
          devMode={snapshot.devMode}
          onActivate={handleActivateDevMode}
          onDeactivate={handleDeactivateDevMode}
          onClose={closeDevMode}
        />
      </div>
    </main>
  );
}
