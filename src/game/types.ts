export type GameState =
  | 'TITLE'
  | 'SELECT'
  | 'MOVIE'
  | 'PHASE_MOVIE'
  | 'DEATH_MOVIE'
  | 'BATTLE'
  | 'PLAYER_DYING'
  | 'VICTORY'
  | 'GAMEOVER';

export type TelegraphTone = 'YELLOW' | 'RED' | 'PURPLE';

export interface WireTarget {
  x: number;
  y: number;
  type: string;
}

export interface HitTarget {
  id: string;
  x: number;
  y: number;
  r: number;
  mult: number;
  crit: boolean;
  postureMult?: number;
  targetRef?: unknown;
}

export interface StagePlatform {
  id: string;
  x: number;
  y: number;
  w: number;
  glowColor?: string;
}

export interface StageWall {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BossSpecialHud {
  label: string;
  detail: string;
  accent: string;
  progress?: number;
}

export interface HudInfo {
  name: string;
  p2Title: string;
  hp: number;
  delayedHp: number;
  maxHp: number;
  phase: number;
  posture?: number;
  maxPosture?: number;
}

export interface MovieFlags {
  landed: boolean;
  roared: boolean;
  eyeFlashed: boolean;
}

export type BossRank = 'S' | 'A' | 'B' | 'C';

export type EquipmentSlot = 'head' | 'body' | 'legs' | 'accessory' | 'weapon';

export type AccessoryVisualStyle =
  | 'cloak'
  | 'abyss_cloak'
  | 'emblem'
  | 'slime_pet'
  | 'tail'
  | 'elder_core'
  | 'ashura_ring'
  | 'seraph_twin_left'
  | 'aura'
  | 'none';

export type MaterialRarity = 'COMMON' | 'RARE';

export interface RankScoreBreakdown {
  timeScore: number;
  timeMax: number;
  parryScore: number;
  parryMax: number;
  survivalScore: number;
  survivalMax: number;
  comboScore: number;
  comboMax: number;
  timeTarget: number;
  withinTimeTarget: boolean;
  noDamage: boolean;
  parryAccuracy: number | null;
  yellowAttackCount: number;
}

export interface RankEvaluation {
  rank: BossRank;
  score: number;
  breakdown: RankScoreBreakdown;
}

export interface LootDropItem {
  materialId: string;
  name: string;
  rarity: MaterialRarity;
  count: number;
  color: string;
  accentColor: string;
  isPity?: boolean;
}

export interface VictorySummary {
  bossId: string;
  bossName: string;
  rankEval: RankEvaluation;
  drops: LootDropItem[];
  battleTime: number;
  parryCount: number;
  yellowAttackCount: number;
  maxCombo: number;
  flasksLeft: number;
  maxFlasks: number;
  hpLeft: number;
  maxHp: number;
  noDamage: boolean;
  isDevTest: boolean;
}

export interface PlayerWeaponVisualPalette {
  bladeDark: string;
  bladeMid: string;
  bladeLight: string;
  edgeGlow: string;
  hilt: string;
  slashLight: string;
  slashHeavy: string;
  slashUlt: string;
  charge1: string;
  charge2: string;
  charge3: string;
}

export interface PlayerComputedStats {
  baseHp: number;
  armorHpBonus: number;
  setHpBonus: number;
  maxHp: number;
  activeSetId: string | null;
  activeSetName: string | null;
  activeSetBonusLabel: string | null;
  activeSetMinLevel: number;
  gaugeGainMult: number;
  parryGaugeBonus: number;
  chargeHitGaugeBonus: number;
  attackMult: number;
  attackSpeedMult: number;
  comboReachSteps?: [number, number, number];
  healBonus: number;
  yellowDamageMult: number;
  damageTakenMult: number;
  moveSpeedMult: number;
  lowHpAttackMult: number;
  lowHpThreshold: number;
  flaskBonus: number;
  surviveLethalOnce: boolean;
  surviveLethalHpRatio: number;
  fatalDamageMult: number;
  freeWireStamina: boolean;
  staminaRegenMult: number;
  rangedChargeMagic: boolean;
  dashDistanceMult: number;
  postureParryMult: number;
  postureChargeMult: number;
  weaponPostureMult: number;
  comboCount: number;
  chargeSpeedMult: number;
  dualBladeCombo4: boolean;
  evolvedIds: string[];
  weaponName: string;
  weaponPowerLabel: string;
  weaponIntervalLabel: string;
  weaponComboLabel: string;
  weaponPalette: PlayerWeaponVisualPalette;
  accessoryVisualStyle: AccessoryVisualStyle;
  accessoryPrimaryColor: string;
  accessoryAccentColor: string;
  equippedHeadId: string | null;
  equippedBodyId: string | null;
  equippedLegsId: string | null;
  equippedAccessoryId: string | null;
  equippedWeaponId: string | null;
}

export interface EquipmentSnapshot {
  equipped: Record<EquipmentSlot, string | null>;
  ownedIds: string[];
  upgradeLevels: Record<string, number>;
  evolvedIds: string[];
  materials: Record<string, number>;
  rarePity: Record<string, number>;
  stats: PlayerComputedStats;
}

export interface BossRecord {
  cleared: boolean;
  time: number;
  rank: BossRank;
  attempts?: number;
  encountered?: boolean;
  bestFlasksLeft?: number;
  bestParries?: number;
  noDamageCleared?: boolean;
  bestScore?: number;
}

export type MapNodeKind = 'FACILITY' | 'BOSS';

export type DepthLevel = 1 | 2 | 3;

export type DepthUnlockRule =
  | { type: 'MAIN_PROGRESSION' }
  | {
      type: 'BOSS_CONDITION';
      prereqBossId: string;
      conditionType: 'CLEARED' | 'RANK_S' | 'MIN_FLASKS' | 'MIN_PARRIES' | 'NO_DAMAGE';
      threshold?: number;
      label: string;
    };

export type TrainingMode = 'NONE' | 'GUIDED' | 'SANDBOX';

export type TrainingSandboxOpponent = 'AUTOMATON' | 'CLOTH_VOLCANOS';

export type TrainingAutomatonBehavior = 'IDLE' | 'YELLOW_PARRY' | 'MIXED_EVADE' | 'SPARRING';

export interface TrainingSandboxOptions {
  opponent: TrainingSandboxOpponent;
  behavior: TrainingAutomatonBehavior;
  immortal: boolean;
  infiniteGauge: boolean;
  infiniteFlasks: boolean;
}

export interface TrainingChecklistItem {
  label: string;
  done: boolean;
  progressText?: string;
}

export interface TrainingUISnapshot {
  active: boolean;
  mode: TrainingMode;
  stepIndex: number;
  totalSteps: number;
  stepTitle: string;
  stepSummary: string;
  keyHints: string[];
  instructorTip: string;
  tipAlert: boolean;
  checklist: TrainingChecklistItem[];
  justCompletedBanner: string | null;
  allStepsCompleted: boolean;
  clothVolcanosDefeated: boolean;
  sandbox: TrainingSandboxOptions;
}

export interface EngineUISnapshot {
  state: GameState;
  selectedIndex: number;
  currentMapNode: number;
  unlockedMaxNode: number;
  unlockedBranchNodes: number[];
  isMoving: boolean;
  isUnlockAnimating: boolean;
  unlockTargetNode: number | null;
  muted: boolean;
  records: Record<string, BossRecord>;
  devMode: boolean;
  trainingCompleted: boolean;
  trainingPromptDismissed: boolean;
  training: TrainingUISnapshot | null;
  equipment: EquipmentSnapshot;
  lastVictorySummary: VictorySummary | null;
  newlyUnlockedBranchNotice: string | null;
}

export type PlayerTrainingEvent =
  | { type: 'MOVE' }
  | { type: 'DOUBLE_JUMP' }
  | { type: 'DASH' }
  | { type: 'JUST_DODGE' }
  | { type: 'WIRE' }
  | { type: 'HEAL' }
  | { type: 'STAMINA_EXHAUSTED' }
  | { type: 'PARRY_PENALTY' }
  | { type: 'JUST_PARRY' }
  | { type: 'GUARD_EARLY' }
  | { type: 'GUARD_CRUSH' }
  | { type: 'HIT_UNPARRYABLE' }
  | { type: 'ATTACK_HIT'; attackType: string; isCrit: boolean };

export interface PlayerInterface {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  maxHp: number;
  slowTimer: number;
  reverseTimer?: number;
  equipStats?: { equippedLegsId?: string | null };
  state: string;
  stateTimer?: number;
  parryWindow?: number;
  grounded?: boolean;
  guardBreakDuration?: number;
  invulnTimer: number;
  attackType?: string;
  releasedChargeLevel?: number;
  engulfMode?: 'ACID' | 'VINE_DRAIN' | 'ASHURA_BIND';
  engulfStruggleMax?: number;
  applyExternalForce?(dx: number, dy: number): void;
  startEngulfed?(
    boss: BossEntity,
    mode?: 'ACID' | 'VINE_DRAIN' | 'ASHURA_BIND',
    struggleMax?: number
  ): void;
  forceGuardBreak?(knockDir: number, stunFrames?: number, label?: string, dmg?: number): void;
  registerHit(dmg: number, isCrit: boolean): void;
  receiveAttack(
    rawDmg: number,
    knockDir: number,
    ax: number,
    ay: number,
    canParry: boolean,
    boss: BossEntity | null,
    onParryCallback?: (() => void) | null,
    options?: {
      noKnockback?: boolean;
      purpleGuardBreak?: boolean;
      stunFrames?: number;
      hitEngulfed?: boolean;
      releaseEngulf?: boolean;
      knockSpeedX?: number;
      knockSpeedY?: number;
    }
  ): void;
}

export interface BossEntity {
  id: string;
  name: string;
  subName: string;
  stageTheme?: string;
  phase2Label: string;
  desc: string;
  color: string;
  p2Color: string;
  maxHp: number;
  hp: number;
  delayedHp: number;
  phase: number;
  state: string;
  stateTimer?: number;
  breathPhase?: number;
  comboHitsLeft?: number;
  comboLeft?: number;
  corePos?: { x: number; y: number; r: number };
  headPos?: { x: number; y: number; r: number };
  a?: { x: number; state: string; timer: number };
  _posture?: number;
  _maxPosture?: number;
  _postureDelay?: number;
  _postureDelayTarget?: number;
  _fatalTaken?: boolean;

  reset(): void;
  setupMovie?(): void;
  updateMovie(t: number, flags: MovieFlags): boolean;
  skipPhaseChange?(): void;
  update(dt: number, player: PlayerInterface): void;
  draw(ctx: CanvasRenderingContext2D, gameState: GameState, movieTimer: number): void;
  isDead(): boolean;
  isDeathDone(): boolean;
  getFocusX(px: number): number;
  getHudInfo(): HudInfo;
  getPlatforms?(): StagePlatform[];
  getWalls?(): StageWall[];
  getSpecialHud?(): BossSpecialHud | null;
  getWireTargets(): WireTarget[];
  getHitTargets(): HitTarget[];
  onHit(
    dmg: number,
    hitX: number,
    hitY: number,
    isCrit: boolean,
    label?: string | null,
    targetRef?: unknown,
    partId?: string
  ): void;
  onParried?(knockDir: number): void;
  onHeavyFlinch?(knockDir: number): void;
  isFatalReady?(): boolean;
  getFatalPos?(): { x: number; y: number };
  addPosture?(amount: number): void;
  updatePosture?(dt: number): void;
  onFatalHit?(totalDmg: number): void;
  getStaggerRatio?(): number;
  getEngulfTarget?(player: PlayerInterface): { x: number; y: number };
  onEngulfStruggle?(): void;
  onEngulfDrainTick?(dmg: number, player: PlayerInterface): void;
  onEngulfEscape?(brokeOut: boolean, player: PlayerInterface): void;
  isP2Enraged?(): boolean;
}
