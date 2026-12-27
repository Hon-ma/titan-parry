import { AshuraBoss } from './bosses/ashura';
import { BossUtil } from './bosses/baseBoss';
import { ClothVolcanosBoss } from './bosses/clothVolcanos';
import { NatureBoss } from './bosses/nature';
import { SandwormBoss } from './bosses/sandworm';
import { SeraphionBoss } from './bosses/seraphion';
import { SlimeBoss } from './bosses/slime';
import { TankSnailBoss } from './bosses/tankSnail';
import { TrainingAutomaton } from './bosses/trainingAutomaton';
import { VolcanosBoss } from './bosses/volcanos';
import {
  evaluateDepthUnlock,
  getBossDossierByBossId,
  getBossDossierByBossIndex,
  getMainRouteAncestorNodeIndex,
  getNodeDossier,
  isDossierVisible,
  MAP_NODE_DOSSIERS,
  MapNodeDossier,
} from './bossDossierData';
import { Const, DEV_ASHURA_P2_ENABLED, DEV_MODE_PASSWORD } from './constants';
import {
  clearMapParticles,
  CONTINENT_NODES,
  drawContinentMap,
  findMapPathBFS,
  getSegmentPoints,
  getTargetMapCamera,
  MAIN_NODE_COUNT,
  MAP_H,
  MAP_W,
  MapWalkerState,
  RouteUnlockAnim,
  samplePolyline,
  spawnMapDust,
  updateContinentParticles,
} from './continentMap';
import { Effects } from './effects';
import {
  buildEquipmentSnapshot,
  canCraftEquipment,
  canEnhanceEquipment,
  canEvolveEquipment,
  compareBossRank,
  computePlayerStats,
  createDevCompleteEquipmentState,
  createStarterEquipmentState,
  EQUIPMENT_MAP,
  getEnhanceRecipe,
  getEquipmentEvolutionDef,
  MAX_ENHANCE_LEVEL,
  PersistedEquipmentState,
  rollBossDrops,
} from './equipmentData';
import { Input } from './input';
import { PixelArt } from './pixelArt';
import { Player } from './player';
import { evaluateBossRank } from './rankEvaluator';
import { Sound } from './sound';
import { TrainingManager } from './trainingManager';
import {
  BossEntity,
  BossRank,
  BossRecord,
  EngineUISnapshot,
  EquipmentSlot,
  GameState,
  MovieFlags,
  StagePlatform,
  TrainingSandboxOptions,
  VictorySummary,
} from './types';

const RECORDS_STORAGE_KEY = 'titan_parry_records';
const ENTERED_BRANCHES_STORAGE_KEY = 'titan_parry_entered_branches';

export class GameEngine {
  private dispCanvas: HTMLCanvasElement;
  private dCtx: CanvasRenderingContext2D;
  private pixCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  state: GameState = 'TITLE';
  bossList: BossEntity[] = [
    VolcanosBoss,
    SlimeBoss,
    SandwormBoss,
    NatureBoss,
    AshuraBoss,
    SeraphionBoss,
    TankSnailBoss,
  ];
  selectedIndex = 0;
  currentMapNode = 0; // 0 = Vanguard Outpost, 1..5 = Main Depth 1 Bosses, 6 = Ruins Depth 2, 7 = Sunken Capital Depth 2
  boss: BossEntity = VolcanosBoss;
  battleTime = 0;
  movieTimer = 0;
  movieFlags: MovieFlags = { landed: false, roared: false, eyeFlashed: false };
  playerDeathTimer = 0;
  endOverlayTimer = 0;
  records: Record<string, BossRecord> = {};
  skipIntro = false;
  hoveredMapNode: number | null = null;
  uiModalOpen = false;

  mapWalker: MapWalkerState = {
    currentNode: 0,
    queue: [],
    stepFrom: 0,
    stepTo: 0,
    progress: 0,
    x: CONTINENT_NODES[0].x,
    y: CONTINENT_NODES[0].y,
    facing: 1,
    isMoving: false,
    walkCycle: 0,
  };
  mapCamX = 0;
  mapCamY = 198;
  private mapManualPan = false;
  unlockAnim: RouteUnlockAnim | null = null;
  private pendingUnlockQueue: Array<{ routeIndex: number; fromNode: number; targetNode: number }> = [];
  private pendingWalkAfterUnlock: number | null = null;
  private newlyUnlockedBranchNotice: string | null = null;
  private damageTakenThisRun = false;
  private prevPlayerHp = 100;
  private onUiChange: ((snap: EngineUISnapshot) => void) | null = null;
  private onMapCamChange: ((camX: number, camY: number) => void) | null = null;
  private lastMuted = false;
  private devMode = false;
  private normalRecordsBackup: Record<string, BossRecord> | null = null;
  private normalEnteredBranchesBackup: Set<number> | null = null;
  private enteredBranchNodes = new Set<number>();
  private equipmentState: PersistedEquipmentState = createStarterEquipmentState();
  private lastVictorySummary: VictorySummary | null = null;
  // DEV_ONLY: Active developer Phase 2 test session config (null in normal gameplay)
  private devBattleConfig: { bossId: 'ashura'; withTransition: boolean } | null = null;
  training: TrainingManager = new TrainingManager(() => this.emitUiSnapshot());

  private rafId: number | null = null;
  private cleanupInput: (() => void) | null = null;
  private destroyed = false;

  constructor(displayCanvas: HTMLCanvasElement) {
    this.dispCanvas = displayCanvas;
    const dCtx = displayCanvas.getContext('2d');
    if (!dCtx) {
      throw new Error('Failed to acquire 2D context for display canvas');
    }
    this.dCtx = dCtx;

    this.pixCanvas = document.createElement('canvas');
    this.pixCanvas.width = Const.PW;
    this.pixCanvas.height = Const.PH;
    const pCtx = this.pixCanvas.getContext('2d');
    if (!pCtx) {
      throw new Error('Failed to acquire 2D context for pixel canvas');
    }
    pCtx.imageSmoothingEnabled = false;
    this.ctx = pCtx;
  }

  setUiCallback(cb: ((snap: EngineUISnapshot) => void) | null) {
    this.onUiChange = cb;
    this.emitUiSnapshot();
  }

  private resolveBossForDossier(dossier: MapNodeDossier): { boss: BossEntity; bossListIndex: number } | null {
    if (dossier.bossId) {
      const idx = this.bossList.findIndex((b) => b.id === dossier.bossId);
      if (idx >= 0) {
        return { boss: this.bossList[idx], bossListIndex: idx };
      }
    }
    if (dossier.bossIndex !== null && this.bossList[dossier.bossIndex]) {
      return { boss: this.bossList[dossier.bossIndex], bossListIndex: dossier.bossIndex };
    }
    return null;
  }

  getUnlockedMaxNode(): number {
    if (this.devMode) return MAIN_NODE_COUNT - 1;
    let maxNode = 1; // Outpost (0) + first main region (1) always accessible
    // Main Depth 1 regional bosses (nodes 1 .. MAIN_NODE_COUNT - 2) gate progression along the main route
    for (let nodeIdx = 1; nodeIdx <= MAIN_NODE_COUNT - 2; nodeIdx++) {
      const d = getNodeDossier(nodeIdx);
      if (d.bossId && this.records[d.bossId]?.cleared) {
        maxNode = nodeIdx + 1;
      } else {
        break;
      }
    }
    return Math.min(MAIN_NODE_COUNT - 1, maxNode);
  }

  getUnlockedBranchNodes(): number[] {
    const unlocked: number[] = [];
    for (const d of MAP_NODE_DOSSIERS) {
      if (!d.isBranch || !isDossierVisible(d, this.devMode)) continue;
      if (
        this.devMode ||
        (this.enteredBranchNodes.has(d.nodeIndex) &&
          evaluateDepthUnlock(d.unlockRule, this.records))
      ) {
        unlocked.push(d.nodeIndex);
      }
    }
    return unlocked;
  }

  isNodeUnlocked(nodeIndex: number): boolean {
    if (nodeIndex < 0 || nodeIndex >= CONTINENT_NODES.length) return false;
    if (!isDossierVisible(getNodeDossier(nodeIndex), this.devMode)) return false;
    if (nodeIndex < MAIN_NODE_COUNT) {
      return nodeIndex <= this.getUnlockedMaxNode();
    }
    return this.getUnlockedBranchNodes().includes(nodeIndex);
  }

  activateDevMode(password: string): boolean {
    Sound.init();
    if (password.trim() !== DEV_MODE_PASSWORD) {
      Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
      return false;
    }
    if (!this.devMode) {
      const backup: Record<string, BossRecord> = {};
      for (const [k, v] of Object.entries(this.records)) {
        backup[k] = { ...v };
      }
      this.normalRecordsBackup = backup;
      this.normalEnteredBranchesBackup = new Set(this.enteredBranchNodes);
    }

    this.devMode = true;
    this.training.setReadOnly(true);

    const completeRecords: Record<string, BossRecord> = {};
    const completeBranches = new Set<number>();
    for (const d of MAP_NODE_DOSSIERS) {
      if (d.isBranch) {
        completeBranches.add(d.nodeIndex);
      }
      if (d.bossId) {
        const existing = this.normalRecordsBackup?.[d.bossId];
        completeRecords[d.bossId] = {
          cleared: true,
          time: existing?.cleared ? existing.time : 45.0,
          rank: 'S',
          attempts: Math.max(existing?.attempts ?? 0, 4),
          encountered: true,
          bestFlasksLeft: Math.max(existing?.bestFlasksLeft ?? 0, 3),
          bestParries: Math.max(existing?.bestParries ?? 0, 10),
          noDamageCleared: true,
          bestScore: 100,
        };
      }
    }

    this.records = completeRecords;
    this.enteredBranchNodes = completeBranches;
    this.equipmentState = createDevCompleteEquipmentState();
    this.lastVictorySummary = null;
    this.syncPlayerEquipmentStats();
    this.pendingUnlockQueue = [];
    this.pendingWalkAfterUnlock = null;
    this.unlockAnim = null;
    this.devBattleConfig = null;
    Sound.confirm();
    this.emitUiSnapshot();
    return true;
  }

  deactivateDevMode() {
    if (!this.devMode) return;
    Sound.init();
    this.devMode = false;
    this.training.setReadOnly(false);
    this.records = this.normalRecordsBackup ?? {};
    this.enteredBranchNodes = this.normalEnteredBranchesBackup ?? new Set<number>();
    this.equipmentState = createStarterEquipmentState();
    this.lastVictorySummary = null;
    this.normalRecordsBackup = null;
    this.normalEnteredBranchesBackup = null;
    this.syncPlayerEquipmentStats();
    this.devBattleConfig = null;
    this.pendingUnlockQueue = [];
    this.pendingWalkAfterUnlock = null;
    this.unlockAnim = null;
    if (!this.isNodeUnlocked(this.currentMapNode)) {
      this.currentMapNode = 0;
    }
    Sound.select();
    this.emitUiSnapshot();
  }

  getUiSnapshot(): EngineUISnapshot {
    return {
      state: this.state,
      selectedIndex: this.selectedIndex,
      currentMapNode: this.currentMapNode,
      unlockedMaxNode: this.getUnlockedMaxNode(),
      unlockedBranchNodes: this.getUnlockedBranchNodes(),
      isMoving: this.mapWalker.isMoving,
      isUnlockAnimating: this.unlockAnim !== null,
      unlockTargetNode: this.unlockAnim ? this.unlockAnim.targetNode : null,
      muted: Sound.muted,
      records: { ...this.records },
      devMode: this.devMode,
      trainingCompleted: this.devMode || this.training.persisted.completed,
      trainingPromptDismissed: this.devMode || this.training.persisted.promptDismissed,
      training: this.training.getSnapshot(),
      equipment: buildEquipmentSnapshot(this.equipmentState),
      lastVictorySummary: this.lastVictorySummary,
      newlyUnlockedBranchNotice: this.newlyUnlockedBranchNotice,
    };
  }

  emitUiSnapshot() {
    this.onUiChange?.(this.getUiSnapshot());
  }

  mount(): () => void {
    this.destroyed = false;
    this.cleanupInput = Input.init();
    PixelArt.initAssets();
    Effects.init();
    Player.setCallbacks({
      isBattleActive: () => this.state === 'BATTLE',
      onDied: () => this.onPlayerDied(),
    });
    Player.setTrainingCallback((ev) => this.training.handlePlayerEvent(ev));

    // Equipment & drops are strictly DEV-mode only; always boot Normal Mode on starter baseline without reading localStorage.
    this.equipmentState = createStarterEquipmentState();
    this.syncPlayerEquipmentStats();

    this.boss = this.bossList[0];
    this.boss.reset();
    Player.reset();
    Player.x = 425;
    Player.y = Const.GROUND_Y;
    Player.facing = 1;
    Player.state = 'IDLE';

    try {
      const saved = localStorage.getItem(RECORDS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const recMap = parsed as Record<string, BossRecord>;
          for (const key of Object.keys(recMap)) {
            const r = recMap[key];
            if (r && r.cleared) {
              r.encountered = true;
              if (r.attempts === undefined || r.attempts < 4) {
                r.attempts = 4;
              }
            }
          }
          this.records = recMap;
        }
      }
    } catch {
      // Ignore storage errors
    }

    try {
      const savedBranches = localStorage.getItem(ENTERED_BRANCHES_STORAGE_KEY);
      if (savedBranches) {
        const parsedBranches = JSON.parse(savedBranches) as unknown;
        if (Array.isArray(parsedBranches)) {
          for (const n of parsedBranches) {
            if (typeof n === 'number') this.enteredBranchNodes.add(n);
          }
        }
      }
      // Preserve access for existing saves that have already fought or cleared a branch boss
      for (const d of MAP_NODE_DOSSIERS) {
        if (
          d.isBranch &&
          d.bossId &&
          (this.records[d.bossId]?.cleared || (this.records[d.bossId]?.attempts ?? 0) > 0)
        ) {
          this.enteredBranchNodes.add(d.nodeIndex);
        }
      }
    } catch {
      // Ignore storage errors
    }

    this.lastMuted = Sound.muted;
    this.emitUiSnapshot();

    const tick = () => {
      if (this.destroyed) return;
      try {
        this.update();
        this.draw();
        if (this.lastMuted !== Sound.muted) {
          this.lastMuted = Sound.muted;
          this.emitUiSnapshot();
        }
      } catch (err) {
        console.error('[GameLoop Error]', err);
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);

    return () => this.destroy();
  }

  destroy() {
    this.destroyed = true;
    Player.setTrainingCallback(null);
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.cleanupInput) {
      this.cleanupInput();
      this.cleanupInput = null;
    }
  }

  private persistRecords() {
    if (this.devMode) return;
    try {
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(this.records));
    } catch {
      // Ignore storage errors
    }
  }

  private persistEnteredBranches() {
    if (this.devMode) return;
    try {
      localStorage.setItem(
        ENTERED_BRANCHES_STORAGE_KEY,
        JSON.stringify(Array.from(this.enteredBranchNodes))
      );
    } catch {
      // Ignore storage errors
    }
  }

  private persistEquipment() {
    // DEV-only feature: never write equipment data to localStorage while gated to Developer Mode.
  }

  private syncPlayerEquipmentStats() {
    const equipped = this.devMode
      ? this.equipmentState.equipped
      : createStarterEquipmentState().equipped;
    const upgradeLevels = this.devMode ? this.equipmentState.upgradeLevels : {};
    const evolvedIds = this.devMode ? this.equipmentState.evolvedIds : [];
    const stats = computePlayerStats(equipped, upgradeLevels, evolvedIds);
    Player.applyEquipmentStats(stats);
  }

  equipItem(slot: EquipmentSlot, itemId: string | null) {
    if (!this.devMode) return;
    Sound.init();
    if (itemId !== null) {
      const def = EQUIPMENT_MAP[itemId];
      if (!def || def.slot !== slot) return;
      if (!this.equipmentState.ownedIds.includes(itemId)) return;
    }
    this.equipmentState = {
      ...this.equipmentState,
      equipped: {
        ...this.equipmentState.equipped,
        [slot]: itemId,
      },
    };
    this.syncPlayerEquipmentStats();
    this.persistEquipment();
    Sound.select();
    this.emitUiSnapshot();
  }

  craftItem(itemId: string): boolean {
    if (!this.devMode) return false;
    Sound.init();
    const def = EQUIPMENT_MAP[itemId];
    if (!def) return false;
    if (!canCraftEquipment(def, this.equipmentState.ownedIds, this.equipmentState.materials)) {
      Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
      return false;
    }
    const nextMaterials = { ...this.equipmentState.materials };
    for (const ing of def.recipe ?? []) {
      nextMaterials[ing.materialId] = Math.max(0, (nextMaterials[ing.materialId] ?? 0) - ing.count);
    }
    this.equipmentState = {
      ...this.equipmentState,
      materials: nextMaterials,
      ownedIds: [...this.equipmentState.ownedIds, def.id],
      equipped: {
        ...this.equipmentState.equipped,
        [def.slot]: def.id, // Auto-equip newly forged gear so players feel it immediately
      },
    };
    this.syncPlayerEquipmentStats();
    this.persistEquipment();
    Sound.forgeCraft();
    this.emitUiSnapshot();
    return true;
  }

  enhanceItem(itemId: string): boolean {
    if (!this.devMode) return false;
    Sound.init();
    const def = EQUIPMENT_MAP[itemId];
    if (!def) return false;
    const curLv = this.equipmentState.upgradeLevels[itemId] ?? 0;
    if (
      !canEnhanceEquipment(
        def,
        this.equipmentState.ownedIds,
        this.equipmentState.upgradeLevels,
        this.equipmentState.materials
      )
    ) {
      Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
      return false;
    }
    const recipe = getEnhanceRecipe(def, curLv);
    const nextMaterials = { ...this.equipmentState.materials };
    for (const ing of recipe) {
      if (ing.count > 0) {
        nextMaterials[ing.materialId] = Math.max(0, (nextMaterials[ing.materialId] ?? 0) - ing.count);
      }
    }
    this.equipmentState = {
      ...this.equipmentState,
      materials: nextMaterials,
      upgradeLevels: {
        ...this.equipmentState.upgradeLevels,
        [itemId]: Math.min(MAX_ENHANCE_LEVEL, curLv + 1),
      },
    };
    this.syncPlayerEquipmentStats();
    this.persistEquipment();
    Sound.forgeEnhance();
    this.emitUiSnapshot();
    return true;
  }

  evolveItem(itemId: string): boolean {
    if (!this.devMode) return false;
    Sound.init();
    const def = EQUIPMENT_MAP[itemId];
    if (!def) return false;
    const evo = getEquipmentEvolutionDef(def);
    if (
      !evo ||
      !canEvolveEquipment(
        def,
        this.equipmentState.ownedIds,
        this.equipmentState.upgradeLevels,
        this.equipmentState.evolvedIds,
        this.equipmentState.materials
      )
    ) {
      Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
      return false;
    }
    const nextMaterials = { ...this.equipmentState.materials };
    for (const ing of evo.recipe) {
      nextMaterials[ing.materialId] = Math.max(0, (nextMaterials[ing.materialId] ?? 0) - ing.count);
    }
    this.equipmentState = {
      ...this.equipmentState,
      materials: nextMaterials,
      evolvedIds: [...this.equipmentState.evolvedIds, def.id],
    };
    this.syncPlayerEquipmentStats();
    this.persistEquipment();
    Sound.forgeEvolve();
    this.emitUiSnapshot();
    return true;
  }

  retryFromVictory() {
    Sound.init();
    Sound.confirm();
    if (this.devBattleConfig) {
      this.launchDevAshuraP2(this.devBattleConfig.withTransition);
    } else {
      this.startBossBattle(false);
    }
  }

  returnFromVictory() {
    Sound.init();
    Sound.select();
    this.goToSelect(true);
  }

  private markEncountered(bossId: string) {
    const prev = this.records[bossId];
    if (prev?.encountered) return;
    if (prev) {
      this.records[bossId] = {
        ...prev,
        encountered: true,
      };
    } else {
      this.records[bossId] = {
        cleared: false,
        time: 0,
        rank: 'B',
        attempts: 1,
        encountered: true,
      };
    }
    this.persistRecords();
    this.emitUiSnapshot();
  }

  private recordAttempt(bossId: string) {
    const prev = this.records[bossId];
    if (prev) {
      this.records[bossId] = {
        ...prev,
        attempts: (prev.attempts ?? (prev.cleared ? 4 : 0)) + 1,
      };
    } else {
      this.records[bossId] = {
        cleared: false,
        time: 0,
        rank: 'B',
        attempts: 1,
      };
    }
    this.persistRecords();
    this.emitUiSnapshot();
  }

  toggleMute() {
    Sound.init();
    Sound.muted = !Sound.muted;
    this.lastMuted = Sound.muted;
    this.emitUiSnapshot();
  }

  setSkipIntro(skip: boolean) {
    this.skipIntro = skip;
  }

  setUiModalOpen(open: boolean) {
    this.uiModalOpen = open;
    Input.clearAll();
  }

  setHoveredMapNode(nodeIndex: number | null) {
    this.hoveredMapNode = nodeIndex;
  }

  setMapCamCallback(cb: ((camX: number, camY: number) => void) | null) {
    this.onMapCamChange = cb;
    cb?.(this.mapCamX, this.mapCamY);
  }

  panMapCamera(dxPixel: number, dyPixel: number) {
    if (this.state !== 'SELECT') return;
    this.mapManualPan = true;
    this.mapCamX = Math.max(0, Math.min(MAP_W - Const.PW, this.mapCamX + dxPixel));
    this.mapCamY = Math.max(0, Math.min(MAP_H - Const.PH, this.mapCamY + dyPixel));
    this.onMapCamChange?.(this.mapCamX, this.mapCamY);
  }

  centerMapCameraOn(worldX: number, worldY: number) {
    if (this.state !== 'SELECT') return;
    this.mapManualPan = true;
    this.mapCamX = Math.max(0, Math.min(MAP_W - Const.PW, worldX - Const.PW * 0.5));
    this.mapCamY = Math.max(0, Math.min(MAP_H - Const.PH, worldY - Const.PH * 0.5));
    this.onMapCamChange?.(this.mapCamX, this.mapCamY);
  }

  resetMapCameraAutoFollow() {
    this.mapManualPan = false;
  }

  goToSelect(keepCurrentNode = false) {
    Sound.init();
    this.training.stop();
    this.devBattleConfig = null;
    if (!keepCurrentNode) {
      this.currentMapNode = 0;
    }
    const targetNode = this.isNodeUnlocked(this.currentMapNode)
      ? this.currentMapNode
      : Math.max(0, Math.min(this.getUnlockedMaxNode(), this.currentMapNode));
    this.currentMapNode = targetNode;
    const dossier = getNodeDossier(targetNode);
    const resolved = this.resolveBossForDossier(dossier);
    if (resolved) {
      this.selectedIndex = resolved.bossListIndex;
      this.boss = resolved.boss;
      this.boss.reset();
    }
    const geo = CONTINENT_NODES[targetNode];
    this.mapWalker = {
      currentNode: targetNode,
      queue: [],
      stepFrom: targetNode,
      stepTo: targetNode,
      progress: 0,
      x: geo.x,
      y: geo.y,
      facing: targetNode === 0 ? 1 : -1,
      isMoving: false,
      walkCycle: 0,
    };
    const tgtCam = getTargetMapCamera(geo.x, geo.y);
    this.mapCamX = tgtCam.camX;
    this.mapCamY = tgtCam.camY;
    this.mapManualPan = false;
    clearMapParticles();
    this.state = 'SELECT';
    Input.clearAll();

    if (this.pendingUnlockQueue.length > 0) {
      const nextUnlock = this.pendingUnlockQueue.shift()!;
      this.unlockAnim = {
        routeIndex: nextUnlock.routeIndex,
        fromNode: nextUnlock.fromNode,
        targetNode: nextUnlock.targetNode,
        progress: 0,
        completedBurstTimer: 0,
      };
      Sound.magicCast();
    }
    this.onMapCamChange?.(this.mapCamX, this.mapCamY);
    this.emitUiSnapshot();
  }

  goToTitle() {
    Sound.init();
    this.training.stop();
    this.devBattleConfig = null;
    this.mapWalker.isMoving = false;
    this.mapWalker.queue = [];
    this.unlockAnim = null;
    this.pendingWalkAfterUnlock = null;
    this.boss = this.bossList[0];
    this.boss.reset();
    Player.reset();
    Player.x = 425;
    Player.y = Const.GROUND_Y;
    Player.facing = 1;
    Player.state = 'IDLE';
    this.state = 'TITLE';
    Input.clearAll();
    this.emitUiSnapshot();
  }

  enterDepthBranch(nodeIndex: number) {
    if (this.state !== 'SELECT' || this.mapWalker.isMoving || this.unlockAnim !== null || this.uiModalOpen) {
      return;
    }
    const dossier = getNodeDossier(nodeIndex);
    if (
      !dossier.isBranch ||
      !isDossierVisible(dossier, this.devMode) ||
      !evaluateDepthUnlock(dossier.unlockRule, this.records)
    ) {
      Sound.init();
      Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
      return;
    }
    if (this.enteredBranchNodes.has(nodeIndex)) {
      this.walkToNode(nodeIndex);
      return;
    }

    this.enteredBranchNodes.add(nodeIndex);
    this.persistEnteredBranches();
    this.mapManualPan = false;
    this.hoveredMapNode = null;
    this.pendingWalkAfterUnlock = nodeIndex;
    this.unlockAnim = {
      routeIndex: -1,
      fromNode: dossier.parentNodeIndex ?? 1,
      targetNode: nodeIndex,
      progress: 0,
      completedBurstTimer: 0,
    };
    Sound.init();
    Sound.magicCast();
    this.emitUiSnapshot();
  }

  walkToNode(targetNode: number) {
    if (this.state !== 'SELECT' || this.unlockAnim !== null || this.uiModalOpen) return;
    Sound.init();
    this.mapManualPan = false;
    if (!this.isNodeUnlocked(targetNode)) {
      Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
      return;
    }
    const startNode = this.mapWalker.isMoving ? this.mapWalker.stepTo : this.currentMapNode;
    if (targetNode === startNode && !this.mapWalker.isMoving) return;

    const queue = findMapPathBFS(startNode, targetNode, (n) => this.isNodeUnlocked(n));
    if (queue.length === 0) return;

    if (this.mapWalker.isMoving) {
      this.mapWalker.queue = queue;
      this.emitUiSnapshot();
      return;
    }

    const firstNext = queue.shift();
    if (firstNext === undefined) return;
    this.mapWalker.stepFrom = startNode;
    this.mapWalker.stepTo = firstNext;
    this.mapWalker.queue = queue;
    this.mapWalker.progress = 0;
    this.mapWalker.isMoving = true;
    this.mapWalker.facing = CONTINENT_NODES[firstNext].x >= CONTINENT_NODES[startNode].x ? 1 : -1;
    Sound.select();
    this.emitUiSnapshot();
  }

  launchSelectedBoss(overrideSkip?: boolean) {
    if (this.state !== 'SELECT' || this.mapWalker.isMoving || this.unlockAnim !== null) return;
    const dossier = getNodeDossier(this.currentMapNode);
    const resolved = dossier.kind === 'BOSS' ? this.resolveBossForDossier(dossier) : null;
    if (!resolved) {
      this.startTraining(this.devMode || this.training.persisted.completed ? 'SANDBOX' : 'GUIDED');
      return;
    }
    if (!this.isNodeUnlocked(dossier.nodeIndex)) {
      Sound.init();
      Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
      return;
    }
    this.selectedIndex = resolved.bossListIndex;
    this.boss = resolved.boss;
    Sound.init();
    Sound.confirm();
    const useMovie = overrideSkip !== undefined ? !overrideSkip : !this.skipIntro;
    this.startBossBattle(useMovie);
  }

  startTraining(mode: 'GUIDED' | 'SANDBOX') {
    Sound.init();
    Sound.confirm();
    this.devBattleConfig = null;
    this.currentMapNode = 0;
    if (mode === 'GUIDED') {
      this.training.sandbox.opponent = 'AUTOMATON';
    }
    const useCloth = mode === 'SANDBOX' && this.training.sandbox.opponent === 'CLOTH_VOLCANOS';
    TrainingAutomaton.reset();
    ClothVolcanosBoss.reset();
    this.boss = useCloth ? ClothVolcanosBoss : TrainingAutomaton;
    Player.reset();
    Player.x = 290;
    Player.y = Const.GROUND_Y;
    Player.facing = 1;
    TrainingAutomaton.x = 500;
    ClothVolcanosBoss.x = 650;
    Effects.clear();
    Input.clearAll();
    this.battleTime = 0;
    this.playerDeathTimer = 0;
    this.endOverlayTimer = 0;
    this.state = 'BATTLE';
    this.training.start(mode);
    Effects.camX = Math.max(
      0,
      Math.min(
        Const.WORLD_W - Const.PW,
        Player.x * 0.55 + this.boss.getFocusX(Player.x) * 0.45 - Const.PW / 2
      )
    );
    this.emitUiSnapshot();
  }

  setTrainingStep(stepIndex: number) {
    if (!this.training.active) return;
    Sound.select();
    if (this.boss.id !== 'automaton') {
      this.boss = TrainingAutomaton;
      TrainingAutomaton.reset();
      TrainingAutomaton.x = 520;
      Effects.clear();
    }
    Player.hp = Player.maxHp;
    Player.stamina = Player.maxStamina;
    Player.staminaExhausted = false;
    this.training.enterStep(stepIndex);
    Effects.camX = Math.max(
      0,
      Math.min(
        Const.WORLD_W - Const.PW,
        Player.x * 0.55 + TrainingAutomaton.getFocusX(Player.x) * 0.45 - Const.PW / 2
      )
    );
  }

  switchTrainingToSandbox() {
    if (!this.training.active) return;
    if (this.training.sandbox.opponent === 'CLOTH_VOLCANOS') {
      this.startBossMockBattle();
      return;
    }
    Sound.confirm();
    this.boss = TrainingAutomaton;
    Player.hp = Player.maxHp;
    Player.stamina = Player.maxStamina;
    Player.staminaExhausted = false;
    this.training.switchToSandbox();
  }

  startBossMockBattle() {
    if (!this.training.active) return;
    Sound.init();
    Sound.confirm();
    if (this.training.mode !== 'SANDBOX') {
      this.training.switchToSandbox();
    }
    this.training.setSandboxOptions({ opponent: 'CLOTH_VOLCANOS' });
    this.training.markClothVolcanosReset();
    this.boss = ClothVolcanosBoss;
    Player.reset();
    Player.x = 290;
    Player.y = Const.GROUND_Y;
    Player.facing = 1;
    Effects.clear();
    Input.clearAll();
    this.battleTime = 0;
    this.playerDeathTimer = 0;
    this.endOverlayTimer = 0;
    this.state = 'MOVIE';
    this.movieTimer = 0;
    this.movieFlags = { landed: false, roared: false, eyeFlashed: false };
    Effects.camX = 0;
    ClothVolcanosBoss.setupMovie?.();
    this.emitUiSnapshot();
  }

  returnFromClothVolcanosToAutomaton(reason: 'ESC' | 'DEFEATED') {
    if (!this.training.active) return;
    Effects.timeScale = 1.0;
    Effects.slowMoTimer = 0;
    Effects.zoom = 1.0;
    Effects.targetZoom = 1.0;
    Effects.zoomTimer = 0;
    Effects.zoomAnchorY = 0.5;
    Effects.impactFrames = 0;
    this.state = 'BATTLE';
    this.movieTimer = 0;
    this.playerDeathTimer = 0;
    this.endOverlayTimer = 0;
    this.boss = TrainingAutomaton;
    TrainingAutomaton.reset();
    TrainingAutomaton.x = 520;
    ClothVolcanosBoss.reset();
    Player.reset();
    Player.x = 290;
    Player.y = Const.GROUND_Y;
    Player.facing = 1;
    Effects.clear();
    Input.clearAll();
    if (reason === 'DEFEATED') {
      Sound.confirm();
      this.training.handleClothVolcanosPlayerDefeated();
    } else {
      Sound.select();
      this.training.handleClothVolcanosReturned();
    }
    Effects.camX = Math.max(
      0,
      Math.min(
        Const.WORLD_W - Const.PW,
        Player.x * 0.55 + TrainingAutomaton.getFocusX(Player.x) * 0.45 - Const.PW / 2
      )
    );
    this.emitUiSnapshot();
  }

  updateTrainingSandbox(patch: Partial<TrainingSandboxOptions>) {
    if (patch.opponent === 'CLOTH_VOLCANOS') {
      this.startBossMockBattle();
      return;
    }
    if (patch.opponent === 'AUTOMATON' && this.boss.id !== 'automaton') {
      Sound.select();
      this.boss = TrainingAutomaton;
      TrainingAutomaton.reset();
      TrainingAutomaton.x = 520;
      Player.x = 290;
      Player.y = Const.GROUND_Y;
      Player.facing = 1;
      Player.vx = 0;
      Player.vy = 0;
      Player.state = 'IDLE';
      Effects.clear();
      Input.clearAll();
      this.training.setSandboxOptions(patch);
      Effects.camX = Math.max(
        0,
        Math.min(
          Const.WORLD_W - Const.PW,
          Player.x * 0.55 + TrainingAutomaton.getFocusX(Player.x) * 0.45 - Const.PW / 2
        )
      );
      this.emitUiSnapshot();
      return;
    }
    this.training.setSandboxOptions(patch);
  }

  dismissTrainingPrompt() {
    this.training.dismissPrompt();
  }

  exitTrainingToOutpost() {
    Sound.select();
    this.goToSelect(false);
  }

  // DEV_ONLY: Launch Dark Ashura Phase 2 directly without saving attempts/records
  launchDevAshuraP2(withTransition: boolean) {
    if (!this.devMode && !DEV_ASHURA_P2_ENABLED) return;
    if (this.state === 'SELECT' && (this.mapWalker.isMoving || this.unlockAnim !== null)) return;
    this.training.stop();
    const idx = this.bossList.findIndex((b) => b.id === 'ashura');
    if (idx < 0) return;
    this.selectedIndex = idx;
    this.currentMapNode = getBossDossierByBossId('ashura')?.nodeIndex ?? idx + 1;
    this.boss = AshuraBoss;
    this.devBattleConfig = { bossId: 'ashura', withTransition };

    Sound.init();
    Sound.confirm();
    Player.reset();
    Effects.clear();
    Input.clearAll();
    this.battleTime = 0;
    this.playerDeathTimer = 0;
    this.endOverlayTimer = 0;

    AshuraBoss.setupPhase2?.(withTransition);
    Effects.camX = Math.max(
      0,
      Math.min(
        Const.WORLD_W - Const.PW,
        Player.x * 0.55 + AshuraBoss.getFocusX(Player.x) * 0.45 - Const.PW / 2
      )
    );

    if (withTransition) {
      this.state = 'PHASE_MOVIE';
      this.movieTimer = 0;
      Player.invulnTimer = 999;
    } else {
      this.state = 'BATTLE';
    }
    this.emitUiSnapshot();
  }

  startBossBattle(playMovie: boolean) {
    const b = this.bossList[this.selectedIndex];
    const bossDossier = getBossDossierByBossId(b.id) ?? getBossDossierByBossIndex(this.selectedIndex);
    if (!isDossierVisible(bossDossier, this.devMode)) {
      Sound.init();
      Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
      return;
    }
    this.training.stop();
    this.devBattleConfig = null;
    this.boss = b;
    this.currentMapNode = bossDossier.nodeIndex;
    this.recordAttempt(b.id);
    Player.reset();
    const flaskPenalty = bossDossier.curse?.flaskPenalty ?? 0;
    if (flaskPenalty > 0) {
      Player.maxFlasks = Math.max(0, Player.maxFlasks - flaskPenalty);
      Player.flasks = Player.maxFlasks;
    }
    Effects.clear();
    Input.clearAll();
    this.battleTime = 0;
    this.playerDeathTimer = 0;
    this.endOverlayTimer = 0;
    this.damageTakenThisRun = false;
    this.prevPlayerHp = Player.maxHp;
    this.newlyUnlockedBranchNotice = null;

    if (playMovie && b.setupMovie) {
      this.state = 'MOVIE';
      this.movieTimer = 0;
      this.movieFlags = { landed: false, roared: false, eyeFlashed: false };
      Effects.camX = 0;
      b.setupMovie();
    } else {
      this.state = 'BATTLE';
      b.reset();
      Effects.camX = Math.max(
        0,
        Math.min(
          Const.WORLD_W - Const.PW,
          Player.x * 0.55 + b.getFocusX(Player.x) * 0.45 - Const.PW / 2
        )
      );
    }
    this.emitUiSnapshot();
  }

  onPlayerDied() {
    if (this.state !== 'BATTLE') return;
    // Never let the player die during Automaton training (fallback safety if big hit drops HP to 0 in one frame)
    if (this.training.active && this.boss.id === 'automaton') {
      Player.hp = Player.maxHp;
      Sound.confirm();
      Effects.spawnParticles(Player.x, Player.y - 12, '#55ff99', 14, 2.5, 2);
      Effects.spawnFloatingText(Player.x, Player.y - 28, '教官の応急処置！ HP全快', '#55ff99', 18);
      return;
    }
    this.state = 'PLAYER_DYING';
    this.playerDeathTimer = 0;
    this.endOverlayTimer = 0;
    Player.state = 'DEAD';
    Player.stateTimer = 0;
    Player.invulnTimer = 999;
    if (Player.grounded) {
      Player.vy = -2.2;
      Player.grounded = false;
    }
    Input.clearAll();
    Effects.triggerSlowMo(92, 0.24);
    Effects.triggerZoom(1.1, 88);
    Effects.triggerFlash(0.42, '#bb1122');
    Sound.damage();
    this.emitUiSnapshot();
  }

  saveRecord(rank: BossRank, score?: number) {
    const id = this.boss.id;
    const prev = this.records[id];
    const wasCleared = Boolean(prev?.cleared);
    const isBetter = !prev || !prev.cleared || this.battleTime < prev.time;
    const bestRank = prev && prev.cleared && compareBossRank(prev.rank, rank) > 0 ? prev.rank : rank;
    const flasksLeft = Player.flasks;
    const parryCount = Player.parryCount;
    const noDamageNow = !this.damageTakenThisRun;

    this.records[id] = {
      cleared: true,
      time: isBetter ? this.battleTime : prev.time,
      rank: bestRank,
      attempts: Math.max(prev?.attempts ?? 1, 1),
      encountered: true,
      bestFlasksLeft: Math.max(prev?.bestFlasksLeft ?? 0, flasksLeft),
      bestParries: Math.max(prev?.bestParries ?? 0, parryCount),
      noDamageCleared: Boolean(prev?.noDamageCleared || noDamageNow),
      bestScore: score !== undefined ? Math.max(prev?.bestScore ?? 0, score) : (prev?.bestScore ?? 0),
    };

    const currentDossier = getBossDossierByBossId(id) ?? getBossDossierByBossIndex(this.selectedIndex);
    if (!wasCleared && !currentDossier.isBranch && currentDossier.nodeIndex < MAIN_NODE_COUNT - 1) {
      this.pendingUnlockQueue.push({
        routeIndex: currentDossier.nodeIndex,
        fromNode: currentDossier.nodeIndex,
        targetNode: currentDossier.nodeIndex + 1,
      });
    }

    this.persistRecords();
    this.emitUiSnapshot();
  }

  updateCamera(dt: number) {
    const PW = Const.PW;
    const WW = Const.WORLD_W;
    const px = Player.x;
    const bx = this.boss.getFocusX(px);
    const bossBusy = this.boss.state === 'WINDUP' || this.boss.state === 'ATTACK';
    const bWeight = bossBusy ? 0.48 : 0.42;
    let targetCam = px * (1 - bWeight) + bx * bWeight - PW / 2;
    targetCam = Math.max(px - PW + 58, Math.min(px - 58, targetCam));
    targetCam = Math.max(0, Math.min(WW - PW, targetCam));
    Effects.camX = BossUtil.lerp(Effects.camX, targetCam, 0.13 * dt);
  }

  update() {
    const I = Input;
    const E = Effects;
    const S = Sound;

    if (this.state === 'TITLE') {
      E.updateAmbient();
      E.camX = 320;
      if (this.boss.breathPhase !== undefined) this.boss.breathPhase += 0.03;
      // Gentle wind in Hunter's crimson scarf on Title screen
      let prevX = Player.x - Player.facing * 2;
      let prevY = Player.y - 13;
      for (let i = 0; i < Player.scarf.length; i++) {
        const s = Player.scarf[i];
        s.x += -0.55;
        s.y += Math.sin(performance.now() * 0.008 + i * 0.9) * 0.22 + 0.08;
        const dx = s.x - prevX;
        const dy = s.y - prevY;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 2.6) {
          s.x = prevX + (dx / d) * 2.6;
          s.y = prevY + (dy / d) * 2.6;
        }
        prevX = s.x;
        prevY = s.y;
      }
      if (!this.uiModalOpen && I.anyPressed() && !I.wasPressed('back') && !I.justPressed['KeyM']) {
        S.confirm();
        this.goToSelect(false);
      }
      I.endFrame();
      return;
    }

    if (this.state === 'SELECT') {
      updateContinentParticles(1);

      // Update smooth map camera auto-follow unless player is dragging manually
      if (!this.mapManualPan) {
        let fx = this.mapWalker.x;
        let fy = this.mapWalker.y;
        if (this.unlockAnim) {
          const pts = getSegmentPoints(this.unlockAnim.fromNode, this.unlockAnim.targetNode);
          const tip = samplePolyline(pts, Math.min(1, this.unlockAnim.progress));
          fx = tip.x;
          fy = tip.y;
        } else if (!this.mapWalker.isMoving) {
          const cur = CONTINENT_NODES[this.currentMapNode];
          fx = cur.x;
          fy = cur.y;
        }
        const tgt = getTargetMapCamera(fx, fy);
        this.mapCamX = BossUtil.lerp(this.mapCamX, tgt.camX, 0.1);
        this.mapCamY = BossUtil.lerp(this.mapCamY, tgt.camY, 0.1);
      }
      this.onMapCamChange?.(this.mapCamX, this.mapCamY);

      if (this.unlockAnim) {
        if (this.unlockAnim.progress < 1) {
          this.unlockAnim.progress = Math.min(1, this.unlockAnim.progress + 0.018);
          const pts = getSegmentPoints(this.unlockAnim.fromNode, this.unlockAnim.targetNode);
          const tip = samplePolyline(pts, this.unlockAnim.progress);
          if (Math.random() < 0.65) {
            spawnMapDust(tip.x, tip.y, '#ffe066', 1, 0.9);
          }
          if (this.unlockAnim.progress >= 1) {
            this.unlockAnim.completedBurstTimer = 28;
            const tgt = CONTINENT_NODES[this.unlockAnim.targetNode];
            const tgtAccent = getNodeDossier(this.unlockAnim.targetNode).accentColor || '#66eeff';
            spawnMapDust(tgt.x, tgt.y - 4, tgtAccent, 14, 1.4);
            S.confirm();
          }
        } else {
          this.unlockAnim.completedBurstTimer--;
          if (this.unlockAnim.completedBurstTimer <= 0) {
            if (this.pendingUnlockQueue.length > 0) {
              const nextUnlock = this.pendingUnlockQueue.shift()!;
              this.unlockAnim = {
                routeIndex: nextUnlock.routeIndex,
                fromNode: nextUnlock.fromNode,
                targetNode: nextUnlock.targetNode,
                progress: 0,
                completedBurstTimer: 0,
              };
              Sound.magicCast();
            } else {
              this.unlockAnim = null;
              if (this.pendingWalkAfterUnlock !== null) {
                const walkTarget = this.pendingWalkAfterUnlock;
                this.pendingWalkAfterUnlock = null;
                this.walkToNode(walkTarget);
              }
            }
            this.emitUiSnapshot();
          }
        }
        I.endFrame();
        return;
      }

      if (this.mapWalker.isMoving) {
        const pts = getSegmentPoints(this.mapWalker.stepFrom, this.mapWalker.stepTo);
        this.mapWalker.progress = Math.min(1, this.mapWalker.progress + 0.032);
        this.mapWalker.walkCycle += 0.28;
        const pos = samplePolyline(pts, this.mapWalker.progress);
        this.mapWalker.x = pos.x;
        this.mapWalker.y = pos.y;
        if (Math.abs(pos.dx) > 0.05) {
          this.mapWalker.facing = pos.dx >= 0 ? 1 : -1;
        }
        if (Math.floor(this.mapWalker.walkCycle * 10) % 7 === 0) {
          spawnMapDust(pos.x, pos.y + 1, '#c8b88a', 1, 0.45);
        }

        if (this.mapWalker.progress >= 1) {
          const arrived = this.mapWalker.stepTo;
          this.mapWalker.currentNode = arrived;
          this.currentMapNode = arrived;
          if (this.mapWalker.queue.length > 0) {
            const nextStep = this.mapWalker.queue.shift()!;
            this.mapWalker.stepFrom = arrived;
            this.mapWalker.stepTo = nextStep;
            this.mapWalker.progress = 0;
            this.mapWalker.facing = CONTINENT_NODES[nextStep].x >= CONTINENT_NODES[arrived].x ? 1 : -1;
          } else {
            this.mapWalker.isMoving = false;
            this.mapWalker.progress = 0;
            const arrivedDossier = getNodeDossier(arrived);
            const resolved = this.resolveBossForDossier(arrivedDossier);
            if (resolved) {
              this.selectedIndex = resolved.bossListIndex;
              this.boss = resolved.boss;
              this.boss.reset();
            }
            S.select();
            this.emitUiSnapshot();
          }
        }
      }

      if (!this.uiModalOpen) {
        const activeBase = this.mapWalker.isMoving ? this.mapWalker.stepTo : this.currentMapNode;
        const activeDossier = getNodeDossier(activeBase);
        const unlockedChildBranch = MAP_NODE_DOSSIERS.find(
          (d) => d.isBranch && d.parentNodeIndex === activeBase && this.isNodeUnlocked(d.nodeIndex)
        );
        if (I.wasPressed('left')) {
          if (activeDossier.isBranch && activeDossier.parentNodeIndex !== null) {
            this.walkToNode(activeDossier.parentNodeIndex);
          } else {
            this.walkToNode(activeBase - 1);
          }
        } else if (I.wasPressed('right')) {
          if (activeDossier.isBranch && activeDossier.parentNodeIndex !== null) {
            const mainAncestor = getMainRouteAncestorNodeIndex(activeBase);
            if (mainAncestor + 1 < MAIN_NODE_COUNT) {
              this.walkToNode(mainAncestor + 1);
            }
          } else {
            this.walkToNode(activeBase + 1);
          }
        } else if (I.wasPressed('up')) {
          if (activeDossier.isBranch && activeDossier.parentNodeIndex !== null) {
            this.walkToNode(activeDossier.parentNodeIndex);
          } else {
            this.walkToNode(activeBase - 1);
          }
        } else if (I.wasPressed('down')) {
          if (unlockedChildBranch) {
            this.walkToNode(unlockedChildBranch.nodeIndex);
          } else if (!activeDossier.isBranch) {
            this.walkToNode(activeBase + 1);
          }
        } else if (I.wasPressed('selectConfirm') && !this.mapWalker.isMoving) {
          const resolved = activeDossier.kind === 'BOSS' ? this.resolveBossForDossier(activeDossier) : null;
          if (resolved) {
            if (!this.isNodeUnlocked(activeDossier.nodeIndex)) {
              Sound.playTone(130, 90, 0.09, 'triangle', 0.08);
            } else {
              this.selectedIndex = resolved.bossListIndex;
              this.boss = resolved.boss;
              S.confirm();
              this.startBossBattle(!this.skipIntro);
            }
          } else {
            this.startTraining(this.devMode || this.training.persisted.completed ? 'SANDBOX' : 'GUIDED');
          }
        } else if (I.wasPressed('back')) {
          this.goToTitle();
        }
      }

      I.endFrame();
      return;
    }

    if (this.state === 'MOVIE') {
      if (this.training.active && this.boss.id === 'cloth_volcanos' && !this.uiModalOpen && I.wasPressed('back')) {
        this.returnFromClothVolcanosToAutomaton('ESC');
        I.endFrame();
        return;
      }
      this.movieTimer++;
      E.updateAmbient();
      E.update(1.0);
      const done = this.boss.updateMovie(this.movieTimer, this.movieFlags);
      if (done || (this.movieTimer > 15 && I.wasPressed('skip'))) {
        if (!done) {
          this.boss.reset();
          E.camX = Math.max(
            0,
            Math.min(
              Const.WORLD_W - Const.PW,
              Player.x * 0.55 + this.boss.getFocusX(Player.x) * 0.45 - Const.PW / 2
            )
          );
        }
        I.clearAll();
        this.state = 'BATTLE';
        this.emitUiSnapshot();
      }
      I.endFrame();
      return;
    }

    if (this.state === 'PHASE_MOVIE') {
      if (E.impactFrames > 0) E.impactFrames--;
      if (E.hitStop > 0) {
        E.hitStop--;
        E.shakeMag *= 0.88;
        E.updateZoom();
        I.endFrame();
        return;
      }
      if (E.slowMoTimer > 0) {
        E.slowMoTimer--;
        if (E.slowMoTimer === 0) E.timeScale = 1.0;
      }

      const dt = E.timeScale;
      const now = performance.now();
      this.movieTimer++;
      I.recordDirection(Player.facing, now);
      Player.invulnTimer = 999;
      Player.slowTimer = 0;
      Player.update(dt, now, this.boss, { allowAttack: false });
      this.boss.update(dt, Player);
      BossUtil.updateGenericPosture(this.boss, dt);
      const bossFocus = this.boss.getFocusX(Player.x);
      const isAshuraPhase = this.boss.id === 'ashura';
      let targetCam: number;
      if (isAshuraPhase && this.movieTimer < 266) {
        targetCam = Math.max(0, Math.min(Const.WORLD_W - Const.PW, bossFocus - Const.PW / 2));
      } else {
        targetCam = Math.max(
          0,
          Math.min(Const.WORLD_W - Const.PW, bossFocus * 0.72 + Player.x * 0.28 - Const.PW / 2)
        );
        const minCamForPlayer = Math.max(0, Player.x - Const.PW + 58);
        const maxCamForPlayer = Math.max(0, Math.min(Const.WORLD_W - Const.PW, Player.x - 58));
        if (minCamForPlayer <= maxCamForPlayer) {
          targetCam = Math.max(minCamForPlayer, Math.min(maxCamForPlayer, targetCam));
        }
      }
      E.camX = BossUtil.lerp(E.camX, targetCam, (isAshuraPhase ? 0.1 : 0.14) * dt);
      E.updateAmbient();
      E.update(dt);
      I.updateBuffer(dt);

      const phaseEnded = this.boss.state !== 'PHASE_CHANGE' && this.boss.state !== 'SPLITTING';
      if (phaseEnded || (this.movieTimer > 15 && I.wasPressed('skip'))) {
        if (!phaseEnded) {
          this.boss.skipPhaseChange?.();
        }
        Player.invulnTimer = 35;
        E.zoom = 1.0;
        E.targetZoom = 1.0;
        E.zoomTimer = 0;
        E.zoomAnchorY = 0.5;
        E.impactFrames = 0;
        I.clearAll();
        this.state = 'BATTLE';
        this.emitUiSnapshot();
      }
      I.endFrame();
      return;
    }

    if (this.state === 'DEATH_MOVIE') {
      if (E.impactFrames > 0) E.impactFrames--;
      if (E.hitStop > 0) {
        E.hitStop--;
        E.shakeMag *= 0.88;
        E.updateZoom();
        I.endFrame();
        return;
      }
      if (E.slowMoTimer > 0) {
        E.slowMoTimer--;
        if (E.slowMoTimer === 0) E.timeScale = 1.0;
      }

      const dt = E.timeScale;
      this.movieTimer++;
      this.settlePlayerForMovie(dt);
      this.boss.update(dt, Player);
      const targetCam = Math.max(0, Math.min(Const.WORLD_W - Const.PW, this.boss.getFocusX(Player.x) - Const.PW / 2));
      E.camX = BossUtil.lerp(E.camX, targetCam, 0.09 * Math.max(0.45, dt));
      E.updateAmbient();
      E.update(dt);

      if (this.boss.isDeathDone() || (this.movieTimer > 20 && I.wasPressed('skip'))) {
        E.timeScale = 1.0;
        E.slowMoTimer = 0;
        E.zoom = 1.0;
        E.targetZoom = 1.0;
        if (!this.devMode) {
          let classicRank: 'S' | 'A' | 'B' = 'B';
          if (this.battleTime < 90 && Player.hp >= 60) classicRank = 'S';
          else if (this.battleTime < 130) classicRank = 'A';
          if (!this.devBattleConfig) {
            this.saveRecord(classicRank);
          }
          this.lastVictorySummary = null;
        } else {
          const rankEval = evaluateBossRank({
            bossId: this.boss.id,
            battleTime: this.battleTime,
            parryCount: Player.parryCount,
            maxCombo: Player.maxCombo,
            hpLeft: Player.hp,
            maxHp: Player.maxHp,
            flasksLeft: Player.flasks,
            noDamage: !this.damageTakenThisRun,
          });

          let drops: VictorySummary['drops'] = [];
          if (!this.devBattleConfig) {
            this.saveRecord(rankEval.rank, rankEval.score);
            const rolled = rollBossDrops(this.boss.id, rankEval.rank, this.equipmentState.rarePity);
            drops = rolled.drops;
            const nextMaterials = { ...this.equipmentState.materials };
            for (const d of drops) {
              nextMaterials[d.materialId] = (nextMaterials[d.materialId] ?? 0) + d.count;
            }
            this.equipmentState = {
              ...this.equipmentState,
              materials: nextMaterials,
              rarePity: {
                ...this.equipmentState.rarePity,
                [this.boss.id]: rolled.nextPity,
              },
            };
          }

          this.lastVictorySummary = {
            bossId: this.boss.id,
            bossName: this.boss.name,
            rankEval,
            drops,
            battleTime: this.battleTime,
            parryCount: Player.parryCount,
            maxCombo: Player.maxCombo,
            flasksLeft: Player.flasks,
            maxFlasks: Player.maxFlasks,
            hpLeft: Player.hp,
            maxHp: Player.maxHp,
            noDamage: !this.damageTakenThisRun,
            isDevTest: Boolean(this.devBattleConfig),
          };
        }

        I.clearAll();
        this.endOverlayTimer = 0;
        this.state = 'VICTORY';
        this.emitUiSnapshot();
      }
      I.endFrame();
      return;
    }

    if (this.state === 'PLAYER_DYING') {
      if (E.impactFrames > 0) E.impactFrames--;
      if (E.hitStop > 0) {
        E.hitStop--;
        E.shakeMag *= 0.88;
        E.updateZoom();
        I.endFrame();
        return;
      }
      if (E.slowMoTimer > 0) {
        E.slowMoTimer--;
        if (E.slowMoTimer === 0) E.timeScale = 1.0;
      }

      const dt = Math.min(0.32, E.timeScale);
      const now = performance.now();
      this.playerDeathTimer++;

      Player.update(dt, now, this.boss);
      this.boss.update(dt, Player);
      BossUtil.updateGenericPosture(this.boss, dt);
      this.updateCamera(dt);
      E.updateAmbient();
      E.update(dt);

      if (this.training.active && this.boss.id === 'cloth_volcanos' && !this.uiModalOpen && I.wasPressed('back')) {
        this.returnFromClothVolcanosToAutomaton('ESC');
        I.endFrame();
        return;
      }

      if (this.playerDeathTimer >= 88) {
        E.timeScale = 1.0;
        E.slowMoTimer = 0;
        I.clearAll();
        if (this.training.active && this.boss.id === 'cloth_volcanos') {
          this.returnFromClothVolcanosToAutomaton('DEFEATED');
          I.endFrame();
          return;
        }
        this.endOverlayTimer = 0;
        if (!this.devBattleConfig) {
          this.markEncountered(this.boss.id);
        }
        this.state = 'GAMEOVER';
        S.playTone(130, 52, 0.75, 'triangle', 0.22);
        this.emitUiSnapshot();
      }

      I.endFrame();
      return;
    }

    if (this.state === 'VICTORY' || this.state === 'GAMEOVER') {
      this.endOverlayTimer++;
      E.update(0.4);
      const unlockDelay = this.state === 'GAMEOVER' ? 45 : 30;
      if (this.endOverlayTimer >= unlockDelay) {
        if (I.wasPressed('confirm')) {
          S.confirm();
          if (this.devBattleConfig) {
            this.launchDevAshuraP2(this.devBattleConfig.withTransition);
          } else {
            this.startBossBattle(false);
          }
        } else if (I.wasPressed('back') || I.wasPressed('wire')) {
          S.select();
          this.goToSelect(true);
        }
      }
      I.endFrame();
      return;
    }

    // BATTLE：ヒットストップ中は入力を捨てずに保持する
    if (E.impactFrames > 0) E.impactFrames--;
    if (E.hitStop > 0) {
      E.hitStop--;
      E.shakeMag *= 0.88;
      E.updateZoom();
      return;
    }
    if (E.slowMoTimer > 0) {
      E.slowMoTimer--;
      if (E.slowMoTimer === 0) E.timeScale = 1.0;
    }

    const dt = E.timeScale;
    this.battleTime += dt / 60;

    const now = performance.now();
    I.recordDirection(Player.facing, now);

    if (this.training.active && !this.uiModalOpen && I.wasPressed('back')) {
      if (this.boss.id === 'cloth_volcanos') {
        this.returnFromClothVolcanosToAutomaton('ESC');
      } else {
        this.exitTrainingToOutpost();
      }
      I.endFrame();
      return;
    }

    Player.update(dt, now, this.boss);
    if (Player.hp < this.prevPlayerHp) {
      this.damageTakenThisRun = true;
    }
    this.prevPlayerHp = Player.hp;
    this.boss.update(dt, Player);
    BossUtil.updateGenericPosture(this.boss, dt);
    if (this.training.active) {
      this.training.update(dt);
    }
    this.updateCamera(dt);
    E.updateAmbient();
    E.update(dt);
    I.updateBuffer(dt);

    if (this.boss.isDead()) {
      this.state = 'DEATH_MOVIE';
      this.movieTimer = 0;
      Player.invulnTimer = 999;
      if (Player.state === 'ENGULFED') Player.state = Player.grounded ? 'IDLE' : 'JUMP';
      I.clearAll();
      this.emitUiSnapshot();
    } else if (this.boss.state === 'PHASE_CHANGE' || this.boss.state === 'SPLITTING') {
      this.state = 'PHASE_MOVIE';
      this.movieTimer = 0;
      Player.invulnTimer = 999;
      if (Player.state === 'ENGULFED' || Player.state === 'ATTACK' || Player.state === 'CHARGE' || Player.state === 'PARRY') {
        Player.state = Player.grounded ? 'IDLE' : 'JUMP';
        Player.stateTimer = 0;
        Player.chargeTime = 0;
        Player.chargeLevel = 1;
      }
      I.clearAll();
      this.emitUiSnapshot();
    }

    I.endFrame();
  }

  private settlePlayerForMovie(dt: number) {
    Player.invulnTimer = 999;
    Player.slowTimer = 0;
    Player.vx *= Math.pow(0.75, dt);
    if (!Player.grounded) {
      Player.vy += 0.27 * dt;
      Player.y += Player.vy * dt;
      if (Player.y >= Const.GROUND_Y) {
        Player.y = Const.GROUND_Y;
        Player.vy = 0;
        Player.grounded = true;
        Player.state = 'IDLE';
      }
    } else {
      Player.state = 'IDLE';
    }
    Player.x = Math.max(18, Math.min(Const.WORLD_W - 18, Player.x + Player.vx * dt));
    for (let i = Player.afterimages.length - 1; i >= 0; i--) {
      Player.afterimages[i].alpha -= 0.1 * dt;
      if (Player.afterimages[i].alpha <= 0) Player.afterimages.splice(i, 1);
    }
    let prevX = Player.x - Player.facing * 2;
    let prevY = Player.y - 13;
    for (let i = 0; i < Player.scarf.length; i++) {
      const s = Player.scarf[i];
      s.x += -Player.facing * 0.65;
      s.y += Math.sin(performance.now() * 0.015 + i * 0.8) * 0.35 + 0.15;
      const dx = s.x - prevX;
      const dy = s.y - prevY;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 2.6) {
        s.x = prevX + (dx / d) * 2.6;
        s.y = prevY + (dy / d) * 2.6;
      }
      prevX = s.x;
      prevY = s.y;
    }
  }

  draw() {
    const ctx = this.ctx;
    const dCtx = this.dCtx;
    const E = Effects;
    const C = Const;

    if (this.state === 'SELECT') {
      ctx.clearRect(0, 0, C.PW, C.PH);
      drawContinentMap(
        ctx,
        this.mapCamX,
        this.mapCamY,
        this.getUnlockedMaxNode(),
        this.getUnlockedBranchNodes(),
        this.mapWalker,
        this.unlockAnim,
        this.records,
        this.hoveredMapNode,
        performance.now(),
        this.devMode,
        this.devMode && Player.spriteSet
          ? { sprites: Player.spriteSet, stats: Player.equipStats }
          : undefined
      );
      const W = this.dispCanvas.width;
      const H = this.dispCanvas.height;
      dCtx.imageSmoothingEnabled = false;
      dCtx.clearRect(0, 0, W, H);
      dCtx.drawImage(this.pixCanvas, 0, 0, W, H);
      return;
    }

    const cx = Math.round(E.camX);
    const sx = E.shakeMag > 0.2 ? Math.round((Math.random() - 0.5) * E.shakeMag * 2) : 0;
    const sy = E.shakeMag > 0.2 ? Math.round((Math.random() - 0.5) * E.shakeMag * 2) : 0;

    ctx.save();
    ctx.translate(sx, sy);

    const theme = this.boss && this.boss.stageTheme ? this.boss.stageTheme : 'ruins';
    const isUrban = theme === 'urban_ruins';
    const isDesert = theme === 'scorching_desert';
    const isGrove = theme === 'sacred_grove';
    const isAshura = theme === 'ashura_peak';
    const isOutpost = theme === 'vanguard_outpost';

    const skyImg = isUrban
      ? PixelArt.urbanSkyCache
      : isDesert
        ? PixelArt.desertSkyCache
        : isGrove
          ? PixelArt.groveSkyCache
          : isAshura
            ? PixelArt.ashuraSkyCache
            : isOutpost
              ? PixelArt.outpostSkyCache
              : PixelArt.skyCache;
    const midImg = isUrban
      ? PixelArt.urbanMidCache
      : isDesert
        ? PixelArt.desertMidCache
        : isGrove
          ? PixelArt.groveMidCache
          : isAshura
            ? PixelArt.ashuraMidCache
            : isOutpost
              ? PixelArt.outpostMidCache
              : PixelArt.midCache;
    const floorImg = isUrban
      ? PixelArt.urbanFloorCache
      : isDesert
        ? PixelArt.desertFloorCache
        : isGrove
          ? PixelArt.groveFloorCache
          : isAshura
            ? PixelArt.ashuraFloorCache
            : isOutpost
              ? PixelArt.outpostFloorCache
              : PixelArt.floorCache;

    ctx.drawImage(skyImg, Math.round(-cx * 0.18), 0);
    ctx.drawImage(midImg, Math.round(-cx * 0.48), 0);
    if (!isUrban && !isOutpost && this.boss && this.boss.phase === 2) {
      ctx.fillStyle = isDesert
        ? 'rgba(165, 28, 10, 0.24)'
        : isGrove
          ? 'rgba(10, 48, 66, 0.26)'
          : isAshura
            ? 'rgba(78, 12, 66, 0.28)'
            : 'rgba(110, 18, 24, 0.22)';
      ctx.fillRect(0, 0, C.PW, C.GROUND_Y);
    }

    ctx.save();
    ctx.translate(-cx, 0);
    ctx.drawImage(floorImg, 0, C.GROUND_Y);
    if (isGrove && this.boss && this.boss.phase === 2) {
      const pulse = 0.35 + Math.sin(performance.now() * 0.008) * 0.2;
      ctx.fillStyle = `rgba(72, 235, 255, ${pulse})`;
      ctx.fillRect(0, C.GROUND_Y + 3, C.WORLD_W, 2);
    } else if (isAshura && this.boss && this.boss.phase === 2) {
      const pulse = 0.35 + Math.sin(performance.now() * 0.01) * 0.22;
      ctx.fillStyle = `rgba(232, 85, 255, ${pulse})`;
      ctx.fillRect(0, C.GROUND_Y + 3, C.WORLD_W, 2);
    }
    ctx.fillStyle = isUrban
      ? '#48b848'
      : isDesert
        ? '#ffaa33'
        : isGrove
          ? this.boss?.phase === 2
            ? '#55ddff'
            : '#44ffaa'
          : isAshura
            ? this.boss?.phase === 2
              ? '#ff3388'
              : '#c044ff'
            : isOutpost
              ? '#e8b84b'
              : '#4488ff';
    ctx.fillRect(0, 0, 3, C.GROUND_Y);
    ctx.fillRect(C.WORLD_W - 3, 0, 3, C.GROUND_Y);

    for (const bx of C.BRAZIERS) {
      if (isUrban) this.drawStreetLamp(ctx, bx, C.GROUND_Y);
      else if (isDesert) this.drawDesertObelisk(ctx, bx, C.GROUND_Y);
      else if (isGrove) this.drawGroveLantern(ctx, bx, C.GROUND_Y);
      else if (isAshura) this.drawAshuraLantern(ctx, bx, C.GROUND_Y);
      else if (isOutpost) this.drawOutpostTorch(ctx, bx, C.GROUND_Y);
      else this.drawBrazier(ctx, bx, C.GROUND_Y);
    }
    ctx.save();
    const isP2 = Boolean(this.boss && this.boss.phase === 2);
    for (const e of E.embers) {
      const ex = Math.round(e.x);
      const ey = Math.round(e.y);
      const fx = Math.floor(e.x);
      if (isUrban) {
        ctx.globalAlpha = e.alpha;
        ctx.fillStyle = fx % 2 === 0 ? '#78e664' : '#ffffff';
        ctx.fillRect(ex, ey, 2, 1);
      } else if (isDesert) {
        const isDust = fx % 3 !== 0;
        ctx.globalAlpha = isP2 ? (isDust ? e.alpha * 0.85 : e.alpha) : isDust ? e.alpha * 0.75 : e.alpha * 0.9;
        ctx.fillStyle = isP2 ? (isDust ? '#ffa541' : '#ff551e') : isDust ? '#ebb95f' : '#ffe178';
        ctx.fillRect(ex, ey, isDust ? 2 : 1, 1);
      } else if (isGrove) {
        const isAzure = fx % 2 === 0;
        ctx.globalAlpha = isP2 ? (isAzure ? e.alpha * 0.9 : e.alpha * 0.85) : isAzure ? e.alpha * 0.85 : e.alpha * 0.75;
        ctx.fillStyle = isP2 ? (isAzure ? '#5adcff' : '#73ffaf') : isAzure ? '#78ffc8' : '#c3ff91';
        ctx.fillRect(ex, ey, isAzure ? 2 : 1, 1);
      } else if (isAshura) {
        const isCrimson = fx % 3 === 0;
        ctx.globalAlpha = isP2 ? (isCrimson ? e.alpha : e.alpha * 0.85) : isCrimson ? e.alpha * 0.9 : e.alpha * 0.75;
        ctx.fillStyle = isP2 ? (isCrimson ? '#ff378c' : '#fad26e') : isCrimson ? '#dc50ff' : '#af6eff';
        ctx.fillRect(ex, ey, isCrimson ? 2 : 1, 1);
      } else if (isOutpost) {
        const isGold = fx % 2 === 0;
        ctx.globalAlpha = isGold ? e.alpha * 0.85 : e.alpha * 0.6;
        ctx.fillStyle = isGold ? '#ffce66' : '#84cdff';
        ctx.fillRect(ex, ey, isGold ? 2 : 1, 1);
      } else {
        ctx.globalAlpha = e.alpha;
        ctx.fillStyle = isP2 ? '#ff6e32' : '#5abeff';
        ctx.fillRect(ex, ey, 1, 1);
      }
    }
    ctx.restore();

    if (
      this.state === 'BATTLE' ||
      this.state === 'MOVIE' ||
      this.state === 'PHASE_MOVIE' ||
      this.state === 'DEATH_MOVIE' ||
      this.state === 'PLAYER_DYING'
    ) {
      const platforms = this.boss.getPlatforms?.() ?? [];
      if (platforms.length > 0) {
        this.drawStagePlatforms(ctx, platforms);
      }
      this.drawAnchors(ctx);
      if (this.training.active) {
        TrainingAutomaton.drawInstructor(ctx, this.training.tipAlert);
      }
      this.boss.draw(ctx, this.state, this.movieTimer);
      if (this.state === 'BATTLE' && BossUtil.isFatalReady(this.boss)) {
        const fp = BossUtil.getFatalPos(this.boss, Player);
        BossUtil.drawFatalMarker(ctx, fp.x, fp.y);
      }
      Player.draw(ctx);
      E.draw(ctx);
    } else if (this.state === 'TITLE') {
      this.boss.draw(ctx, this.state, 0);
      Player.draw(ctx);
    } else if (this.state === 'VICTORY' || this.state === 'GAMEOVER') {
      this.boss.draw(ctx, this.state, 0);
      Player.draw(ctx);
      E.draw(ctx);
    }
    ctx.restore();

    if (E.flashAlpha > 0.01) {
      ctx.fillStyle = E.flashColor;
      ctx.globalAlpha = E.flashAlpha;
      ctx.fillRect(0, 0, C.PW, C.PH);
      ctx.globalAlpha = 1;
    }

    if (E.impactFrames > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, C.PW, C.PH);
      ctx.restore();
    }
    ctx.restore();

    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    dCtx.imageSmoothingEnabled = false;
    dCtx.clearRect(0, 0, W, H);

    dCtx.save();
    if (E.zoom !== 1.0) {
      const ay = H * E.zoomAnchorY;
      dCtx.translate(W / 2, ay);
      dCtx.scale(E.zoom, E.zoom);
      dCtx.translate(-W / 2, -ay);
    }
    dCtx.drawImage(this.pixCanvas, 0, 0, W, H);
    E.drawFloatingTextsHD(dCtx, W / C.PW, H / C.PH);
    dCtx.restore();

    if (this.state === 'TITLE') {
      return;
    } else if (this.state === 'MOVIE') this.drawMovieOverlay('INTRO');
    else if (this.state === 'PHASE_MOVIE') this.drawMovieOverlay('PHASE2');
    else if (this.state === 'DEATH_MOVIE') this.drawMovieOverlay('DEATH');
    else {
      this.drawHUD(cx);
      if (this.state === 'PLAYER_DYING') {
        const prog = Math.min(1, this.playerDeathTimer / 88);
        dCtx.fillStyle = `rgba(18, 2, 6, ${prog * 0.42})`;
        dCtx.fillRect(0, 0, W, H);
      } else if (this.state === 'VICTORY') {
        if (!this.devMode || !this.lastVictorySummary) {
          this.drawEndOverlay(true);
        }
      } else if (this.state === 'GAMEOVER') this.drawEndOverlay(false);
    }
  }

  private drawStreetLamp(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#3c424a';
    ctx.fillRect(bx - 2, by - 36, 4, 36);
    ctx.fillRect(bx - 2, by - 36, 12, 3);
    ctx.fillStyle = '#388e3c';
    ctx.fillRect(bx - 4, by - 12, 8, 12);
    ctx.fillRect(bx - 3, by - 28, 6, 8);
  }

  private drawBrazier(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#191d2e';
    ctx.fillRect(bx - 5, by - 12, 10, 12);
    ctx.fillStyle = '#2d3552';
    ctx.fillRect(bx - 7, by - 14, 14, 3);
    const f = Math.floor(performance.now() / 110 + bx) % 3;
    ctx.fillStyle = this.boss && this.boss.phase === 2 ? '#ff5522' : '#44bbff';
    ctx.fillRect(bx - 3, by - 18 - f, 6, 4 + f);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - 1, by - 16 - (f % 2), 2, 2);
  }

  private drawDesertObelisk(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#4e2715';
    ctx.fillRect(bx - 5, by - 16, 10, 16);
    ctx.fillStyle = '#8b4d22';
    ctx.fillRect(bx - 4, by - 16, 4, 16);
    ctx.fillStyle = '#c47b35';
    ctx.fillRect(bx - 7, by - 18, 14, 3);
    const f = Math.floor(performance.now() / 100 + bx) % 3;
    ctx.fillStyle = this.boss && this.boss.phase === 2 ? '#ff4411' : '#ffaa22';
    ctx.fillRect(bx - 3, by - 22 - f, 6, 4 + f);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(bx - 1, by - 20 - (f % 2), 2, 2);
  }

  private drawGroveLantern(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#182b2b';
    ctx.fillRect(bx - 5, by - 14, 10, 14);
    ctx.fillStyle = '#336954';
    ctx.fillRect(bx - 4, by - 10, 8, 4);
    ctx.fillStyle = '#254242';
    ctx.fillRect(bx - 6, by - 16, 12, 3);
    const bob = Math.round(Math.sin(performance.now() * 0.006 + bx) * 1.5);
    const isP2 = this.boss && this.boss.phase === 2;
    ctx.fillStyle = isP2 ? '#44ddff' : '#44ffaa';
    ctx.fillRect(bx - 3, by - 25 + bob, 6, 6);
    ctx.fillStyle = '#eafffa';
    ctx.fillRect(bx - 1, by - 23 + bob, 2, 2);
  }

  private drawAshuraLantern(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#140b24';
    ctx.fillRect(bx - 4, by - 17, 8, 17);
    ctx.fillStyle = '#2d184f';
    ctx.fillRect(bx - 7, by - 20, 14, 3);
    ctx.fillRect(bx - 5, by - 22, 10, 2);
    const f = Math.floor(performance.now() / 90 + bx) % 3;
    const isP2 = this.boss && this.boss.phase === 2;
    ctx.fillStyle = isP2 ? '#ff3388' : '#c044ff';
    ctx.fillRect(bx - 3, by - 27 - f, 6, 5 + f);
    ctx.fillStyle = '#fae8ff';
    ctx.fillRect(bx - 1, by - 25 - (f % 2), 2, 3);
  }

  private drawOutpostTorch(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#1b1815';
    ctx.fillRect(bx - 4, by - 14, 8, 14);
    ctx.fillStyle = '#4a3c2c';
    ctx.fillRect(bx - 6, by - 16, 12, 3);
    const f = Math.floor(performance.now() / 95 + bx) % 3;
    ctx.fillStyle = '#ff6622';
    ctx.fillRect(bx - 3, by - 20 - f, 6, 4 + f);
    ctx.fillStyle = '#ffdd66';
    ctx.fillRect(bx - 1, by - 18 - (f % 2), 2, 3);
  }

  private drawAnchors(ctx: CanvasRenderingContext2D) {
    const best = this.state === 'BATTLE' || this.state === 'PHASE_MOVIE' ? Player.getBestWireTarget(this.boss) : null;
    const theme = this.boss && this.boss.stageTheme ? this.boss.stageTheme : 'ruins';
    const isUrban = theme === 'urban_ruins';
    const isDesert = theme === 'scorching_desert';
    const isGrove = theme === 'sacred_grove';
    const isAshura = theme === 'ashura_peak';
    const isOutpost = theme === 'vanguard_outpost';
    for (const a of Const.ANCHORS) {
      const isBest = best && best.type === 'ANCHOR' && best.x === a.x && best.y === a.y;
      const ax = Math.round(a.x);
      const ay = Math.round(a.y);
      if (isUrban) {
        ctx.fillStyle = '#2b3038';
        ctx.fillRect(ax - 1, 0, 2, ay);
        ctx.fillStyle = '#1b1f26';
        ctx.fillRect(ax - 6, ay - 4, 12, 8);
        ctx.fillStyle = isBest ? '#66ffff' : '#55cc66';
        ctx.fillRect(ax - 4, ay - 2, 8, 4);
      } else if (isDesert) {
        ctx.fillStyle = '#3b1c12';
        ctx.fillRect(ax - 6, ay - 6, 12, 12);
        ctx.fillStyle = isBest ? '#66ffff' : '#c97b32';
        ctx.fillRect(ax - 4, ay - 4, 8, 8);
        ctx.fillStyle = isBest ? '#ffffff' : '#ffdd66';
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      } else if (isGrove) {
        ctx.fillStyle = '#1e4d33';
        ctx.fillRect(ax - 1, 0, 2, ay);
        ctx.fillStyle = '#142a28';
        ctx.fillRect(ax - 6, ay - 6, 12, 12);
        ctx.fillStyle = isBest ? '#66ffff' : '#35b887';
        ctx.fillRect(ax - 4, ay - 4, 8, 8);
        ctx.fillStyle = isBest ? '#ffffff' : '#9effdf';
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      } else if (isAshura) {
        ctx.fillStyle = '#261140';
        ctx.fillRect(ax - 6, ay - 6, 12, 12);
        ctx.fillStyle = isBest ? '#66ffff' : '#a855f7';
        ctx.fillRect(ax - 4, ay - 4, 8, 8);
        ctx.fillStyle = isBest ? '#ffffff' : '#f5d061';
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      } else if (isOutpost) {
        ctx.fillStyle = '#3d2a18';
        ctx.fillRect(ax - 1, 0, 2, ay);
        ctx.fillStyle = '#1c1510';
        ctx.fillRect(ax - 6, ay - 5, 12, 10);
        ctx.fillStyle = isBest ? '#66ffff' : '#d69929';
        ctx.fillRect(ax - 4, ay - 3, 8, 6);
        ctx.fillStyle = isBest ? '#ffffff' : '#ffe885';
        ctx.fillRect(ax - 2, ay - 1, 4, 2);
      } else {
        ctx.fillStyle = '#090b12';
        ctx.fillRect(ax - 5, ay - 5, 10, 10);
        ctx.fillStyle = isBest ? '#66ffff' : '#336699';
        ctx.fillRect(ax - 4, ay - 4, 8, 8);
        ctx.fillStyle = isBest ? '#ffffff' : '#66aadd';
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      }
    }
    const wireTargets = this.boss?.getWireTargets?.() ?? [];
    for (const wt of wireTargets) {
      if (wt.type !== 'PLATFORM_ANCHOR') continue;
      const isBest = best && best.type === 'PLATFORM_ANCHOR' && best.x === wt.x && best.y === wt.y;
      const wx = Math.round(wt.x);
      const wy = Math.round(wt.y);
      ctx.fillStyle = '#122038';
      ctx.fillRect(wx - 5, wy - 5, 10, 10);
      ctx.fillStyle = isBest ? '#ffe066' : '#44ccff';
      ctx.fillRect(wx - 3, wy - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wx - 1, wy - 1, 2, 2);
    }
    if (best) {
      const bx = Math.round(best.x);
      const by = Math.round(best.y);
      const r = 9 + (Math.floor(performance.now() / 180) % 2);
      ctx.fillStyle = '#55ffff';
      ctx.fillRect(bx - r, by - r, 4, 1);
      ctx.fillRect(bx - r, by - r, 1, 4);
      ctx.fillRect(bx + r - 3, by - r, 4, 1);
      ctx.fillRect(bx + r, by - r, 1, 4);
      ctx.fillRect(bx - r, by + r, 4, 1);
      ctx.fillRect(bx - r, by + r - 3, 1, 4);
      ctx.fillRect(bx + r - 3, by + r, 4, 1);
      ctx.fillRect(bx + r, by + r - 3, 1, 4);
    }
  }

  private drawStagePlatforms(ctx: CanvasRenderingContext2D, platforms: StagePlatform[]) {
    const bobBase = Math.sin(performance.now() * 0.004) * 1.5;
    for (const p of platforms) {
      const left = Math.round(p.x - p.w * 0.5);
      const top = Math.round(p.y);
      const w = Math.round(p.w);
      const col = p.glowColor || '#66eeff';

      // Glowing underside levitation aura
      ctx.save();
      ctx.globalAlpha = 0.28 + Math.sin(performance.now() * 0.006 + p.x) * 0.1;
      ctx.fillStyle = col;
      ctx.fillRect(left + 8, top + 8, w - 16, 4);
      ctx.restore();

      // Solid ancient sanctum stone slab body
      ctx.fillStyle = '#182236';
      ctx.fillRect(left, top, w, 9);
      ctx.fillStyle = '#2d3f5e';
      ctx.fillRect(left + 1, top, w - 2, 4);
      // Gold filigree corner brackets & crystal top lip
      ctx.fillStyle = '#e8b84b';
      ctx.fillRect(left, top, 8, 3);
      ctx.fillRect(left + w - 8, top, 8, 3);
      ctx.fillStyle = col;
      ctx.fillRect(left + 10, top, w - 20, 2);

      // Subtle floating crystal pylon below center
      ctx.fillStyle = '#243652';
      ctx.fillRect(Math.round(p.x - 10), Math.round(top + 9 + bobBase * 0.3), 20, 4);
    }
  }


  private drawMovieOverlay(mode: 'INTRO' | 'PHASE2' | 'DEATH') {
    const dCtx = this.dCtx;
    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    const mt = this.movieTimer;
    const isLongIntro = mode === 'INTRO' && this.boss.id === 'ashura';
    const isAshuraPhase2 = mode === 'PHASE2' && this.boss.id === 'ashura';
    const introCloseStart = isLongIntro ? 346 : 220;
    const bannerStart = isLongIntro ? 248 : isAshuraPhase2 ? 205 : 135;
    const bannerEnd = isLongIntro ? 340 : isAshuraPhase2 ? 278 : 220;

    let barH = isAshuraPhase2 ? 56 : 88;
    if (mode === 'INTRO') {
      if (mt < 20) barH = (mt / 20) * 88;
      else if (mt > introCloseStart) barH = Math.max(0, (1 - (mt - introCloseStart) / 34) * 88);
    } else if (isAshuraPhase2) {
      if (mt < 18) barH = (mt / 18) * 56;
      else if (mt > 268) barH = Math.max(0, (1 - (mt - 268) / 32) * 56);
    } else {
      if (mt < 14) barH = (mt / 14) * 88;
    }
    dCtx.fillStyle = '#000000';
    dCtx.fillRect(0, 0, W, barH);
    dCtx.fillRect(0, H - barH, W, barH);

    const showBanner =
      mode === 'INTRO'
        ? mt >= bannerStart && mt <= bannerEnd
        : mode === 'PHASE2'
          ? isAshuraPhase2
            ? mt >= bannerStart && mt <= bannerEnd
            : mt >= 24 && mt <= 112
          : false;

    if (showBanner) {
      const alpha =
        mode === 'INTRO'
          ? mt < bannerStart + 15
            ? (mt - bannerStart) / 15
            : mt > bannerEnd - 20
              ? (bannerEnd - mt) / 20
              : 1
          : isAshuraPhase2
            ? mt < bannerStart + 14
              ? (mt - bannerStart) / 14
              : mt > bannerEnd - 18
                ? (bannerEnd - mt) / 18
                : 1
            : mode === 'PHASE2'
              ? mt < 36
                ? (mt - 24) / 12
                : mt > 96
                  ? (112 - mt) / 16
                  : 1
              : mt < 56
                ? (mt - 42) / 14
                : mt > 116
                  ? (132 - mt) / 16
                  : 1;

      const accent =
        mode === 'INTRO' ? this.boss.color : mode === 'PHASE2' ? this.boss.p2Color : '#ffe055';
      const subText =
        mode === 'INTRO'
          ? `${this.boss.subName} AWAKENED`
          : mode === 'PHASE2'
            ? 'PHASE 2 : AWAKENING'
            : 'COLOSSUS FALLEN';
      const mainText =
        mode === 'PHASE2' ? this.boss.phase2Label || `${this.boss.name} 第2形態` : this.boss.name;

      const bannerY = isAshuraPhase2 ? 142 : H / 2;
      const bannerHalfH = isAshuraPhase2 ? 48 : 64;

      dCtx.save();
      dCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
      dCtx.textAlign = 'center';
      dCtx.fillStyle = isAshuraPhase2 ? 'rgba(6, 4, 12, 0.72)' : 'rgba(0, 0, 0, 0.62)';
      dCtx.fillRect(0, bannerY - bannerHalfH, W, bannerHalfH * 2);
      dCtx.strokeStyle = accent;
      dCtx.lineWidth = 2;
      dCtx.beginPath();
      dCtx.moveTo(W * 0.22, bannerY - bannerHalfH);
      dCtx.lineTo(W * 0.78, bannerY - bannerHalfH);
      dCtx.moveTo(W * 0.22, bannerY + bannerHalfH);
      dCtx.lineTo(W * 0.78, bannerY + bannerHalfH);
      dCtx.stroke();

      dCtx.fillStyle = accent;
      dCtx.font = `bold ${isAshuraPhase2 ? 16 : 18}px sans-serif`;
      dCtx.fillText(subText, W / 2, bannerY - (isAshuraPhase2 ? 16 : 22));
      dCtx.fillStyle = '#ffffff';
      dCtx.font = `bold ${isAshuraPhase2 ? 36 : 40}px sans-serif`;
      dCtx.fillText(mainText, W / 2, bannerY + (isAshuraPhase2 ? 24 : 30));
      dCtx.restore();
    }
    dCtx.fillStyle = 'rgba(255,255,255,0.55)';
    dCtx.font = '14px sans-serif';
    dCtx.textAlign = 'right';
    dCtx.fillText('PRESS [ENTER] TO SKIP', W - 24, H - 24);
  }

  private drawHUD(cx: number) {
    const dCtx = this.dCtx;
    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    const P = Player;
    const info = this.boss.getHudInfo();

    // 瀕死時（HP 35以下）の赤い脈動ビネット
    if (this.state === 'BATTLE' && P.hp > 0 && P.hp <= 35) {
      const pulse = 0.14 + Math.sin(performance.now() * 0.01) * 0.08;
      dCtx.save();
      dCtx.strokeStyle = `rgba(255, 30, 40, ${pulse + 0.15})`;
      dCtx.lineWidth = 22;
      dCtx.strokeRect(0, 0, W, H);
      dCtx.restore();
    }

    // ボスHPバー＋体幹（ブレイク）ゲージ
    const hideSidePanelForMock =
      this.training.active && this.boss.id === 'cloth_volcanos' && !this.training.clothVolcanosDefeated;
    const isTrainingHud = this.training.active && !hideSidePanelForMock;
    const bw = isTrainingHud ? 470 : 720;
    const bx = isTrainingHud ? 326 : (W - bw) / 2;
    const by = 32;
    dCtx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    dCtx.fillRect(bx - 4, by - 4, bw + 8, 30);
    dCtx.fillStyle = '#442222';
    dCtx.fillRect(bx, by, bw * (info.delayedHp / info.maxHp), 14);
    const hpGrad = dCtx.createLinearGradient(bx, 0, bx + bw, 0);
    hpGrad.addColorStop(0, info.phase === 2 ? '#ff2244' : '#cc2233');
    hpGrad.addColorStop(1, info.phase === 2 ? '#ff8833' : '#ff5544');
    dCtx.fillStyle = hpGrad;
    dCtx.fillRect(bx, by, bw * (info.hp / info.maxHp), 14);

    // 体幹ゲージ
    const pCur = info.posture !== undefined ? info.posture : this.boss._posture || 0;
    const pMax = info.maxPosture !== undefined ? info.maxPosture : this.boss._maxPosture || 120;
    const isBroken = BossUtil.isBossStaggered(this.boss);
    dCtx.fillStyle = '#1b160a';
    dCtx.fillRect(bx, by + 17, bw, 6);
    if (isBroken) {
      const ratio = BossUtil.getStaggerRatio(this.boss);
      dCtx.fillStyle = Math.floor(performance.now() / 80) % 2 === 0 ? '#ffe055' : '#ff8822';
      dCtx.fillRect(bx, by + 17, bw * ratio, 6);
    } else {
      dCtx.fillStyle = pCur / pMax > 0.75 ? '#ffaa22' : '#e6b830';
      dCtx.fillRect(bx, by + 17, bw * Math.min(1, pCur / pMax), 6);
    }

    dCtx.font = 'bold 16px sans-serif';
    dCtx.textAlign = 'center';
    dCtx.fillStyle = '#eee';
    dCtx.fillText(info.p2Title ? `${info.name}  ${info.p2Title}` : info.name, bx + bw / 2, by - 10);

    const specialHud = this.state === 'BATTLE' ? this.boss.getSpecialHud?.() : null;
    if (specialHud) {
      const sy = by + 30;
      dCtx.save();
      dCtx.fillStyle = 'rgba(8, 12, 24, 0.84)';
      dCtx.fillRect(bx, sy, bw, 24);
      dCtx.strokeStyle = specialHud.accent;
      dCtx.lineWidth = 1;
      dCtx.strokeRect(bx, sy, bw, 24);
      if (specialHud.progress !== undefined) {
        dCtx.fillStyle = specialHud.accent;
        dCtx.globalAlpha = 0.25;
        dCtx.fillRect(bx + 1, sy + 1, (bw - 2) * Math.max(0, Math.min(1, specialHud.progress)), 22);
        dCtx.globalAlpha = 1;
      }
      dCtx.textAlign = 'left';
      dCtx.font = 'bold 12px sans-serif';
      dCtx.fillStyle = specialHud.accent;
      dCtx.fillText(specialHud.label, bx + 10, sy + 16);
      dCtx.textAlign = 'right';
      dCtx.font = '12px sans-serif';
      dCtx.fillStyle = '#dce8f8';
      dCtx.fillText(specialHud.detail, bx + bw - 10, sy + 16);
      dCtx.restore();
    }

    if (hideSidePanelForMock && this.state === 'BATTLE') {
      dCtx.fillStyle = 'rgba(220, 232, 255, 0.72)';
      dCtx.font = 'bold 12px monospace';
      dCtx.textAlign = 'right';
      dCtx.fillText('[ESC] カラクリ稽古へ戻る', W - 16, 26);
    }

    // 致命の一撃 / 呑み込み脱出プロンプト
    if (this.state === 'BATTLE' && P.state === 'ENGULFED') {
      const sx = (P.x - cx) * (W / Const.PW);
      const sy = (P.y - 42) * (H / Const.PH);
      const prompt =
        P.engulfMode === 'ASHURA_BIND'
          ? '⚡ [Space] 連打で振りほどけ！'
          : P.engulfMode === 'VINE_DRAIN'
            ? '🌿 [Space] 連打で蔓を切り裂け！'
            : '⚡ [Space] 連打で切り裂け！';
      dCtx.save();
      dCtx.textAlign = 'center';
      dCtx.font = 'bold 21px sans-serif';
      dCtx.fillStyle = '#000';
      dCtx.fillText(prompt, sx + 2, sy + 2);
      dCtx.fillStyle = Math.floor(performance.now() / 80) % 2 === 0 ? '#ffe055' : '#ffffff';
      dCtx.fillText(prompt, sx, sy);
      dCtx.restore();
    } else if (this.state === 'BATTLE' && P.canPerformFatal(this.boss)) {
      const fp = BossUtil.getFatalPos(this.boss, P);
      const sx = (fp.x - cx) * (W / Const.PW);
      const sy = (fp.y - 26) * (H / Const.PH);
      dCtx.save();
      dCtx.textAlign = 'center';
      dCtx.font = 'bold 20px sans-serif';
      dCtx.fillStyle = '#000';
      dCtx.fillText('★ 致命の一撃 [Space]', sx + 2, sy + 2);
      dCtx.fillStyle = '#ffdd44';
      dCtx.fillText('★ 致命の一撃 [Space]', sx, sy);
      dCtx.restore();
    }

    if (this.state === 'BATTLE') {
      const bossScreenX = this.boss.getFocusX(P.x) - cx;
      if (bossScreenX < -20) {
        dCtx.fillStyle = '#ff6644';
        dCtx.font = 'bold 20px sans-serif';
        dCtx.textAlign = 'left';
        dCtx.fillText('◀ BOSS', 20, H / 2);
      } else if (bossScreenX > Const.PW + 20) {
        dCtx.fillStyle = '#ff6644';
        dCtx.font = 'bold 20px sans-serif';
        dCtx.textAlign = 'right';
        dCtx.fillText('BOSS ▶', W - 20, H / 2);
      }
    }

    dCtx.textAlign = 'left';
    dCtx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    dCtx.fillRect(28, 28, 268, 60);

    dCtx.fillStyle = '#331118';
    dCtx.fillRect(34, 34, 256, 15);
    dCtx.fillStyle = P.hp > 30 ? '#33ee88' : '#ff3344';
    dCtx.fillRect(34, 34, 256 * (P.hp / P.maxHp), 15);

    dCtx.fillStyle = '#262210';
    dCtx.fillRect(34, 53, 256, 11);
    const stamCol = P.staminaExhausted
      ? Math.floor(performance.now() / 100) % 2 === 0
        ? '#ff4433'
        : '#882211'
      : '#e6c235';
    dCtx.fillStyle = stamCol;
    dCtx.fillRect(34, 53, 256 * (P.stamina / P.maxStamina), 11);

    dCtx.fillStyle = '#112233';
    dCtx.fillRect(34, 68, 256, 9);
    dCtx.fillStyle = P.gauge >= P.maxGauge ? '#ffdd44' : '#44ccff';
    dCtx.fillRect(34, 68, 256 * (P.gauge / P.maxGauge), 9);

    dCtx.font = 'bold 12px sans-serif';
    dCtx.fillStyle = '#fff';
    dCtx.fillText(`HP ${P.hp}/${P.maxHp}`, 38, 46);
    dCtx.fillStyle = '#1a1400';
    dCtx.fillText(`STAMINA ${Math.round(P.stamina)}`, 38, 63);

    const totalSlots = Math.max(3, P.maxFlasks);
    const flaskBoxW = 118 + totalSlots * 22 - 28 + 10;
    dCtx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    dCtx.fillRect(28, 92, flaskBoxW, 28);
    dCtx.font = 'bold 13px sans-serif';
    dCtx.fillStyle = P.flasks > 0 ? '#55ff99' : '#667777';
    dCtx.fillText('[E] 聖杯瓶', 36, 111);
    for (let i = 0; i < totalSlots; i++) {
      const fx = 118 + i * 22;
      const fy = 98;
      if (i >= P.maxFlasks) {
        // Cursed/sealed flask slot
        dCtx.fillStyle = '#261218';
        dCtx.fillRect(fx + 2, fy, 6, 3);
        dCtx.fillRect(fx, fy + 3, 10, 12);
        dCtx.strokeStyle = '#ff4466';
        dCtx.lineWidth = 1.5;
        dCtx.beginPath();
        dCtx.moveTo(fx - 1, fy + 2);
        dCtx.lineTo(fx + 11, fy + 16);
        dCtx.moveTo(fx + 11, fy + 2);
        dCtx.lineTo(fx - 1, fy + 16);
        dCtx.stroke();
      } else {
        dCtx.fillStyle = i < P.flasks ? '#55ff99' : '#2a3333';
        dCtx.fillRect(fx + 2, fy, 6, 3);
        dCtx.fillRect(fx, fy + 3, 10, 12);
        if (i < P.flasks) {
          dCtx.fillStyle = '#ccffdd';
          dCtx.fillRect(fx + 2, fy + 5, 3, 7);
        }
      }
    }

    if (P.gauge >= P.maxGauge) {
      dCtx.fillStyle = '#ffe055';
      dCtx.font = 'bold 13px sans-serif';
      dCtx.fillText('★ 奥義READY! (Space+C / ↓↘→+Spaceで真・奥義)', 28, 140);
    }

    if (P.currentHitCombo > 1) {
      dCtx.font = 'bold 28px sans-serif';
      dCtx.fillStyle = '#66eeff';
      dCtx.fillText(`${P.currentHitCombo} HITS!`, 34, 178);
    }
    if (P.lastSkillTimer > 0) {
      dCtx.font = 'bold 15px sans-serif';
      dCtx.fillStyle = '#ffdd77';
      dCtx.fillText(P.lastSkillLabel, 34, H - 54);
    }

    if (this.devBattleConfig) {
      dCtx.save();
      dCtx.fillStyle = 'rgba(20, 8, 32, 0.85)';
      dCtx.fillRect(W - 236, 28, 208, 24);
      dCtx.strokeStyle = '#ff3388';
      dCtx.lineWidth = 1.5;
      dCtx.strokeRect(W - 236, 28, 208, 24);
      dCtx.font = 'bold 12px monospace';
      dCtx.fillStyle = '#ff88bb';
      dCtx.textAlign = 'center';
      dCtx.fillText('DEV P2 TEST · 記録保存なし', W - 132, 44);
      dCtx.restore();
    }

    dCtx.fillStyle = 'rgba(0,0,0,0.6)';
    dCtx.fillRect(0, H - 32, W, 32);
    dCtx.font = '13px sans-serif';
    dCtx.fillStyle = '#ccc';
    dCtx.textAlign = 'center';
    dCtx.fillText(
      '移動:A/D(←→)  回避:Shift  ジャンプ:W/↑  攻撃:Space(長押し/↓+Space長押し:溜め斬り)  ガード/パリィ:C  ワイヤー:X  回復:E',
      W / 2,
      H - 11
    );
  }

  private drawEndOverlay(isVictory: boolean) {
    const dCtx = this.dCtx;
    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    const P = Player;
    const fade = Math.min(1, this.endOverlayTimer / 26);
    const unlockDelay = isVictory ? 30 : 45;
    const promptAlpha = this.endOverlayTimer >= unlockDelay ? Math.min(1, (this.endOverlayTimer - unlockDelay) / 14) : 0;

    dCtx.save();
    dCtx.fillStyle = isVictory ? `rgba(4, 4, 10, ${0.78 * fade})` : `rgba(8, 2, 6, ${0.42 + 0.38 * fade})`;
    dCtx.fillRect(0, 0, W, H);
    dCtx.globalAlpha = fade;
    dCtx.textAlign = 'center';
    if (isVictory) {
      dCtx.fillStyle = '#ffe055';
      dCtx.font = 'bold 64px sans-serif';
      dCtx.fillText('COLOSSUS SLAIN!', W / 2, 240);
      let rank: 'S' | 'A' | 'B' = 'B';
      if (this.battleTime < 90 && P.hp >= 60) rank = 'S';
      else if (this.battleTime < 130) rank = 'A';
      dCtx.fillStyle = '#ffffff';
      dCtx.font = '24px sans-serif';
      dCtx.fillText(
        `討伐タイム: ${this.battleTime.toFixed(1)}秒   |   パリィ成功: ${P.parryCount}回   |   最大コンボ: ${P.maxCombo}`,
        W / 2,
        320
      );
      dCtx.fillStyle = rank === 'S' ? '#ffdd44' : '#66eeff';
      dCtx.font = 'bold 44px sans-serif';
      dCtx.fillText(`RANK : ${rank}`, W / 2, 395);
      if (this.newlyUnlockedBranchNotice) {
        dCtx.fillStyle = '#66eeff';
        dCtx.font = 'bold 20px sans-serif';
        dCtx.fillText(`▶ 深層ルート解放：${this.newlyUnlockedBranchNotice}`, W / 2, 438);
      }
    } else {
      dCtx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      dCtx.fillRect(0, 212, W, 110);
      dCtx.strokeStyle = 'rgba(255, 50, 68, 0.55)';
      dCtx.lineWidth = 2;
      dCtx.beginPath();
      dCtx.moveTo(W * 0.22, 212);
      dCtx.lineTo(W * 0.78, 212);
      dCtx.moveTo(W * 0.22, 322);
      dCtx.lineTo(W * 0.78, 322);
      dCtx.stroke();

      dCtx.fillStyle = '#ff3344';
      dCtx.font = 'bold 68px sans-serif';
      dCtx.fillText('YOU DIED', W / 2, 290);
      dCtx.fillStyle = '#ccc';
      dCtx.font = '20px sans-serif';
      dCtx.fillText(
        'スタミナ管理と Shift回避・ワイヤー(X) で見極め、隙に溜め斬り(Space長押し)や回復(E)を！',
        W / 2,
        375
      );
    }
    if (this.devBattleConfig) {
      dCtx.fillStyle = '#ff88bb';
      dCtx.font = 'bold 14px monospace';
      dCtx.fillText('[DEV P2 TEST] 開発者テストモード（討伐記録・解放状態には保存されません）', W / 2, 165);
    }
    if (promptAlpha > 0) {
      dCtx.globalAlpha = promptAlpha;
      dCtx.fillStyle = '#ffe055';
      dCtx.font = 'bold 24px sans-serif';
      dCtx.fillText('[ENTER] / [R] で即リトライ   |   [X] / [ESC] でボス選択へ戻る', W / 2, 485);
    }
    dCtx.restore();
  }
}
