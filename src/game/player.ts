import { BossUtil } from './bosses/baseBoss';
import { Const } from './constants';
import { Effects } from './effects';
import { BARE_GAUGE_INTERNAL_SCALE, computePlayerStats, STARTER_EQUIPPED } from './equipmentData';
import { Input } from './input';
import {
  drawChibiSlime,
  drawFloatingAshuraRing,
  drawFloatingElderCore,
  drawFloatingRuneTablet,
  drawScarfRibbon,
  drawTyrantTail,
  getBodyVisualAnchors,
  getPlayerSpriteSet,
  getTorsoAttachOffsetY,
  PlayerSpriteSet,
  visualSelectionFromEquipped,
} from './playerSprites';
import { Sound } from './sound';
import {
  BossEntity,
  PlayerComputedStats,
  PlayerInterface,
  PlayerTrainingEvent,
  WireTarget,
} from './types';

const DEFAULT_EQUIP_STATS: PlayerComputedStats = computePlayerStats(STARTER_EQUIPPED);

interface Afterimage {
  x: number;
  y: number;
  facing: number;
  alpha: number;
}

interface ScarfNode {
  x: number;
  y: number;
}

interface MagicProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  postureDmg: number;
  chargeLv: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
}

export const Player: PlayerInterface & {
  stamina: number;
  maxStamina: number;
  staminaRegenDelay: number;
  staminaExhausted: boolean;
  flasks: number;
  maxFlasks: number;
  healedThisUse: boolean;
  gauge: number;
  maxGauge: number;
  grounded: boolean;
  standingPlatformId: string | null;
  dropThroughTimer: number;
  jumpsLeft: number;
  wireLeft: number;
  airSlashCount: number;
  state: string;
  stateTimer: number;
  invulnTimer: number;
  parryWindow: number;
  parryCooldown: number;
  parryPenaltyCount: number;
  parryPenaltyTimer: number;
  guardedThisParry: boolean;
  guardBreakDuration: number;
  counterWindow: number;
  plungeCooldown: number;
  dashCooldown: number;
  wireCooldown: number;
  reverseTimer: number;
  justDodgedThisDash: boolean;
  quickChargeTimer: number;
  comboStep: number;
  comboResetTimer: number;
  attackType: string;
  chargeTime: number;
  chargeLevel: number;
  releasedChargeLevel: number;
  chargePeakFlash: number;
  multiHitStep: number;
  fatalTargetPos: { x: number; y: number } | null;
  attackHitIds: Set<string>;
  plungeStartY: number;
  wireTarget: WireTarget | null;
  afterimages: Afterimage[];
  magicProjectiles: MagicProjectile[];
  reviveAvailable: boolean;
  scarf: ScarfNode[];
  petX: number;
  petY: number;
  petVx: number;
  petFacing: number;
  lastSkillLabel: string;
  lastSkillTimer: number;
  parryCount: number;
  maxCombo: number;
  currentHitCombo: number;
  hitComboTimer: number;
  engulfStruggle: number;
  engulfStruggleMax: number;
  engulfMode: 'ACID' | 'VINE_DRAIN' | 'ASHURA_BIND';
  equipStats: PlayerComputedStats;
  spriteSet: PlayerSpriteSet | null;
  _isBattleActive: () => boolean;
  _onDied: () => void;
  _handleDeath(boss?: BossEntity | null): boolean;
  _onTrainingEvent: ((ev: PlayerTrainingEvent) => void) | null;
  setCallbacks(cbs: { isBattleActive: () => boolean; onDied: () => void }): void;
  setTrainingCallback(cb: ((ev: PlayerTrainingEvent) => void) | null): void;
  applyEquipmentStats(stats: PlayerComputedStats): void;
  addGauge(rawAmount: number, extraFlat?: number): void;
  reset(): void;
  applyExternalForce(dx: number, dy: number): void;
  startEngulfed(
    boss: BossEntity,
    mode?: 'ACID' | 'VINE_DRAIN' | 'ASHURA_BIND',
    struggleMax?: number
  ): void;
  canUseStamina(): boolean;
  consumeStamina(cost: number): void;
  canPerformFatal(boss: BossEntity | null): boolean;
  getBestWireTarget(boss: BossEntity | null): WireTarget | null;
  startCharge(bonusTime?: number): void;
  startAttack(type: string, boss: BossEntity | null): void;
  update(dt: number, now: number, boss: BossEntity | null, options?: { allowAttack?: boolean }): void;
  isLowHpBonusActive(): boolean;
  getActiveAttackMult(): number;
  checkAttackHit(boss: BossEntity | null): void;
  draw(ctx: CanvasRenderingContext2D): void;
} = {
  x: 240,
  y: 238,
  vx: 0,
  vy: 0,
  facing: 1,
  hp: 100,
  maxHp: 100,
  stamina: 100,
  maxStamina: 100,
  staminaRegenDelay: 0,
  staminaExhausted: false,
  flasks: 3,
  maxFlasks: 3,
  healedThisUse: false,
  gauge: 25,
  maxGauge: 100,
  grounded: true,
  standingPlatformId: null,
  dropThroughTimer: 0,
  jumpsLeft: 2,
  wireLeft: 1,
  airSlashCount: 0,
  state: 'IDLE',
  stateTimer: 0,
  invulnTimer: 0,
  parryWindow: 0,
  parryCooldown: 0,
  parryPenaltyCount: 0,
  parryPenaltyTimer: 0,
  guardedThisParry: false,
  guardBreakDuration: 30,
  counterWindow: 0,
  plungeCooldown: 0,
  dashCooldown: 0,
  wireCooldown: 0,
  slowTimer: 0,
  reverseTimer: 0,
  justDodgedThisDash: false,
  quickChargeTimer: 0,
  comboStep: 0,
  comboResetTimer: 0,
  attackType: 'NORMAL1',
  chargeTime: 0,
  chargeLevel: 1,
  releasedChargeLevel: 1,
  chargePeakFlash: 0,
  multiHitStep: 0,
  fatalTargetPos: null,
  attackHitIds: new Set<string>(),
  plungeStartY: 0,
  wireTarget: null,
  afterimages: [],
  magicProjectiles: [],
  reviveAvailable: false,
  scarf: [],
  petX: 226,
  petY: 238,
  petVx: 0,
  petFacing: 1,
  lastSkillLabel: '',
  lastSkillTimer: 0,
  parryCount: 0,
  maxCombo: 0,
  currentHitCombo: 0,
  hitComboTimer: 0,
  engulfStruggle: 0,
  engulfStruggleMax: 5,
  engulfMode: 'ACID',
  equipStats: DEFAULT_EQUIP_STATS,
  spriteSet: null,
  _isBattleActive: () => true,
  _onDied: () => {},
  _handleDeath(boss) {
    if (this.reviveAvailable) {
      this.reviveAvailable = false;
      const ratio = this.equipStats.surviveLethalHpRatio ?? 0;
      const reviveHp = ratio > 0 ? Math.max(1, Math.round(this.maxHp * ratio)) : 1;
      this.hp = reviveHp;
      this.invulnTimer = 60;
      this.parryWindow = 0;
      if (this.state === 'ENGULFED') {
        this.state = 'JUMP';
        this.stateTimer = 0;
        this.vy = -4.2;
        this.vx = -this.facing * 3.4;
        this.grounded = false;
        this.jumpsLeft = 1;
        boss?.onEngulfEscape?.(true, this);
      }
      Sound.parry();
      Sound.magicCast();
      Effects.triggerHitStop(10, 6);
      Effects.triggerFlash(0.38, '#50ffc4');
      Effects.addShockwave(this.x, this.y - 10, '#fff08c', 68, 3);
      Effects.addShockwave(this.x, this.y - 10, '#50ffc4', 44, 2);
      Effects.spawnParticles(this.x, this.y - 10, '#50ffc4', 22, 4.2, 2.2);
      Effects.spawnParticles(this.x, this.y - 10, '#fff08c', 14, 3.4, 2);
      Effects.spawnFloatingText(
        this.x,
        this.y - 28,
        ratio > 0 ? `不屈の霊花！ HP${Math.round(ratio * 100)}%` : '不屈の霊花！ HP1',
        '#fff08c',
        24
      );
      return false;
    }
    this._onDied();
    return true;
  },
  _onTrainingEvent: null,

  setCallbacks(cbs) {
    this._isBattleActive = cbs.isBattleActive;
    this._onDied = cbs.onDied;
  },

  setTrainingCallback(cb) {
    this._onTrainingEvent = cb;
  },

  applyEquipmentStats(stats) {
    this.equipStats = stats;
    this.maxHp = stats.maxHp;
    this.hp = Math.min(this.hp, this.maxHp);
    if (typeof document !== 'undefined') {
      this.spriteSet = getPlayerSpriteSet(
        visualSelectionFromEquipped(
          {
            head: stats.equippedHeadId,
            body: stats.equippedBodyId,
            legs: stats.equippedLegsId,
            accessory: stats.equippedAccessoryId,
            weapon: stats.equippedWeaponId,
          },
          stats.weaponPalette,
          stats.accessoryVisualStyle,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          stats.evolvedIds
        )
      );
    }
  },

  addGauge(rawAmount, extraFlat = 0) {
    const gained = rawAmount * (this.equipStats.gaugeGainMult * BARE_GAUGE_INTERNAL_SCALE) + extraFlat;
    this.gauge = Math.min(this.maxGauge, this.gauge + gained);
  },

  reset() {
    const GY = Const.GROUND_Y;
    this.x = 220;
    this.y = GY;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.maxHp = this.equipStats.maxHp;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.staminaRegenDelay = 0;
    this.staminaExhausted = false;
    this.maxFlasks = 3 + (this.equipStats.flaskBonus ?? 0);
    this.flasks = this.maxFlasks;
    this.reviveAvailable = Boolean(this.equipStats.surviveLethalOnce);
    this.healedThisUse = false;
    this.gauge = 25;
    this.grounded = true;
    this.standingPlatformId = null;
    this.dropThroughTimer = 0;
    this.jumpsLeft = 2;
    this.wireLeft = 1;
    this.airSlashCount = 0;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.invulnTimer = 0;
    this.parryWindow = 0;
    this.parryCooldown = 0;
    this.parryPenaltyCount = 0;
    this.parryPenaltyTimer = 0;
    this.guardedThisParry = false;
    this.guardBreakDuration = 30;
    this.counterWindow = 0;
    this.plungeCooldown = 0;
    this.dashCooldown = 0;
    this.wireCooldown = 0;
    this.slowTimer = 0;
    this.reverseTimer = 0;
    this.justDodgedThisDash = false;
    this.quickChargeTimer = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.attackType = 'NORMAL1';
    this.chargeTime = 0;
    this.chargeLevel = 1;
    this.releasedChargeLevel = 1;
    this.chargePeakFlash = 0;
    this.multiHitStep = 0;
    this.fatalTargetPos = null;
    this.attackHitIds.clear();
    this.afterimages = [];
    this.magicProjectiles = [];
    this.scarf = Array.from({ length: 7 }, () => ({ x: this.x, y: GY - 13 }));
    this.petX = this.x - this.facing * 14;
    this.petY = GY;
    this.petVx = 0;
    this.petFacing = this.facing;
    this.lastSkillLabel = '';
    this.lastSkillTimer = 0;
    this.parryCount = 0;
    this.maxCombo = 0;
    this.currentHitCombo = 0;
    this.hitComboTimer = 0;
    this.engulfStruggle = 0;
    this.engulfStruggleMax = 5;
    this.engulfMode = 'ACID';
  },

  applyExternalForce(dx, dy) {
    if (
      this.state === 'DASH' ||
      this.state === 'WIRE' ||
      this.state === 'ENGULFED' ||
      this.state === 'GUARD_BREAK' ||
      this.state === 'HURT'
    ) {
      return;
    }
    this.x = Math.max(18, Math.min(Const.WORLD_W - 18, this.x + dx));
    if (dy !== 0) {
      this.y = Math.min(Const.GROUND_Y, this.y + dy);
    }
  },

  startEngulfed(boss, mode = 'ACID', struggleMax = 6) {
    this.state = 'ENGULFED';
    this.stateTimer = 0;
    this.engulfStruggle = 0;
    this.engulfStruggleMax = struggleMax;
    this.engulfMode = mode;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.lastSkillLabel =
      mode === 'ASHURA_BIND'
        ? '修羅の腕に捕縛された！[Space]連打で振りほどけ！'
        : mode === 'VINE_DRAIN'
          ? '棘蔓に捕縛された！[Space]連打で切り裂け！'
          : '呑み込まれた！[Space]連打で切り裂け！';
    this.lastSkillTimer = 115;
    if (boss.getEngulfTarget) {
      const tgt = boss.getEngulfTarget(this);
      this.x = BossUtil.lerp(this.x, tgt.x, mode === 'ASHURA_BIND' ? 0.85 : 0.4);
      this.y = BossUtil.lerp(this.y, tgt.y, mode === 'ASHURA_BIND' ? 0.85 : 0.4);
    } else if (boss.corePos) {
      this.x = BossUtil.lerp(this.x, boss.corePos.x, 0.35);
    }
    if (mode === 'ASHURA_BIND') {
      Sound.guard();
      Effects.triggerHitStop(6, 5);
      Effects.spawnParticles(this.x, this.y - 10, '#cc44ff', 14, 3.6, 2);
    } else if (mode === 'VINE_DRAIN') {
      Sound.bossSlam();
      Effects.triggerHitStop(6, 5);
      Effects.spawnParticles(this.x, this.y - 10, '#ff4477', 14, 3.4, 2);
    } else {
      Sound.slimeSquish();
      Effects.triggerHitStop(5, 4);
      Effects.spawnParticles(this.x, this.y - 10, '#44ffaa', 14, 3.2, 2);
    }
  },

  forceGuardBreak(knockDir, stunFrames = 24, label = '崩し！！', dmg = 0) {
    if (!this._isBattleActive()) return;
    if (dmg > 0) {
      this.hp = Math.max(0, this.hp - dmg);
    }
    this.state = 'GUARD_BREAK';
    this.stateTimer = 0;
    this.guardBreakDuration = stunFrames;
    this.invulnTimer = Math.max(this.invulnTimer, 10);
    this.parryWindow = 0;
    this.vx = knockDir * 3.8;
    this.vy = 0;
    this.currentHitCombo = 0;
    Sound.guard();
    Sound.parry();
    Effects.triggerHitStop(7, 5);
    Effects.triggerFlash(0.24, '#d966ff');
    Effects.addShockwave(this.x, this.y - 11, '#e888ff', 48, 2);
    Effects.spawnParticles(this.x, this.y - 11, '#d966ff', 16, 3.5, 2);
    Effects.spawnFloatingText(this.x, this.y - 26, label, '#f0aaff', 24);
    if (this.hp <= 0) this._handleDeath(null);
  },

  canUseStamina() {
    return !this.staminaExhausted && this.stamina > 0;
  },

  consumeStamina(cost) {
    this.stamina = Math.max(0, this.stamina - cost);
    if (this.stamina <= 0) {
      this.staminaExhausted = true;
      this.staminaRegenDelay = 45;
      this._onTrainingEvent?.({ type: 'STAMINA_EXHAUSTED' });
    } else {
      this.staminaRegenDelay = Math.max(this.staminaRegenDelay, 24);
    }
  },

  canPerformFatal(boss) {
    if (!boss || !BossUtil.isFatalReady(boss)) return false;
    const fp = BossUtil.getFatalPos(boss, this);
    return Math.abs(this.x - fp.x) <= 58 && this.grounded;
  },

  getBestWireTarget(boss) {
    const candidates: WireTarget[] = Const.ANCHORS.map((a) => ({ x: a.x, y: a.y, type: 'ANCHOR' }));
    if (boss && boss.getWireTargets) {
      candidates.push(...boss.getWireTargets());
    }
    let aimDx = (Input.isDown('right') ? 1 : 0) - (Input.isDown('left') ? 1 : 0);
    let aimDy = (Input.isDown('down') ? 1 : 0) - (Input.isDown('up') ? 1 : 0);
    const hasDirInput = aimDx !== 0 || aimDy !== 0;
    if (!hasDirInput) {
      aimDx = this.facing * 0.65;
      aimDy = -0.75;
    }
    const aimLen = Math.hypot(aimDx, aimDy) || 1;
    aimDx /= aimLen;
    aimDy /= aimLen;

    let best: WireTarget | null = null;
    let bestScore = -Infinity;
    for (const c of candidates) {
      const dx = c.x - this.x;
      const dy = c.y - (this.y - 12);
      const dist = Math.hypot(dx, dy);
      if (dist < 22 || dist > 360) continue;
      const dot = (dx / dist) * aimDx + (dy / dist) * aimDy;
      if (dot < (hasDirInput ? -0.15 : -0.35)) continue;
      const distScore = 1 - Math.abs(dist - 150) / 360;
      const bossBonus = c.type && c.type.startsWith('BOSS') ? 0.25 : c.type === 'PLATFORM_ANCHOR' ? 0.22 : 0;
      const score = dot * 2.2 + distScore + bossBonus;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  },

  startCharge(bonusTime = 0) {
    this.state = 'CHARGE';
    this.stateTimer = 0;
    this.chargeTime = bonusTime;
    this.chargeLevel = 1;
    this.chargePeakFlash = 0;
    this.vx *= 0.25;
    this.lastSkillLabel = '大剣構え（Space離して解放）';
    this.lastSkillTimer = 70;
  },

  startAttack(type, boss) {
    this.state = 'ATTACK';
    this.attackType = type;
    this.attackHitIds.clear();
    this.stateTimer = 0;
    this.multiHitStep = 0;

    const wp = this.equipStats.weaponPalette;
    const reachSteps = this.equipStats.comboReachSteps;
    const isSlimeBlade = this.equipStats.equippedWeaponId === 'slime_sword';
    const isAshuraBlade = this.equipStats.equippedWeaponId === 'ashura_blade';
    const isSeraphDual = Boolean(this.equipStats.dualBladeCombo4);
    const romanSteps = ['I', 'II', 'III', 'IV', 'V', 'VI'];

    if (type === 'NORMAL1') {
      this.consumeStamina(isAshuraBlade ? 8 : isSeraphDual ? 9 : 10);
      this.vx = this.facing * (isAshuraBlade ? 2.2 : isSeraphDual ? 2.3 : 1.8);
      Sound.slash(1);
      const r1 = reachSteps ? reachSteps[0] : 24;
      const slashCol = isAshuraBlade && this.comboStep % 2 === 0 ? wp.slashHeavy : wp.slashLight;
      Effects.addSlash(this.x + this.facing * (reachSteps ? 11 : 10), this.y - 10, this.facing > 0 ? -0.2 : Math.PI + 0.2, r1, 1.8, slashCol);
      if (isSeraphDual && this.comboStep === 3) {
        Effects.addSlash(this.x + this.facing * 15, this.y - 12, this.facing > 0 ? 0.24 : Math.PI - 0.24, r1 + 4, 2.0, wp.slashHeavy, true);
        Effects.spawnParticles(this.x + this.facing * (r1 * 0.78), this.y - 11, '#66e8ff', 8, 2.8, 1.7);
      } else if (isSeraphDual) {
        Effects.spawnParticles(this.x + this.facing * (r1 * 0.75), this.y - 11, '#b8f6ff', 5, 2.4, 1.5);
      } else if (isSlimeBlade && reachSteps) {
        Effects.spawnParticles(this.x + this.facing * (r1 * 0.72), this.y - 11, '#8af8e8', 4, 2.2, 1.5);
      } else if (isAshuraBlade) {
        Effects.spawnParticles(this.x + this.facing * (r1 * 0.75), this.y - 11, slashCol, 4, 2.4, 1.4);
      }
      this.lastSkillLabel = isAshuraBlade
        ? `六連斬 ${romanSteps[Math.min(5, Math.max(0, this.comboStep - 1))]}`
        : isSeraphDual
          ? `双剣四段斬り ${romanSteps[Math.min(3, Math.max(0, this.comboStep - 1))]}`
          : isSlimeBlade
            ? '伸縮斬 I (長押しで溜めへ)'
            : '斬撃 I (長押しで溜めへ)';
    } else if (type === 'NORMAL2') {
      this.consumeStamina(isAshuraBlade ? 8 : isSeraphDual ? 10 : 12);
      this.vx = this.facing * (isAshuraBlade ? 2.5 : isSeraphDual ? 2.6 : 2.4);
      Sound.slash(2);
      const r2 = reachSteps ? reachSteps[1] : 27;
      const slashCol = isAshuraBlade && this.comboStep % 2 === 0
        ? wp.slashHeavy
        : isSeraphDual
          ? wp.slashHeavy
          : wp.slashLight;
      Effects.addSlash(this.x + this.facing * (reachSteps ? 14 : 11), this.y - 11, this.facing > 0 ? 0.2 : Math.PI - 0.2, r2, 2.0, slashCol);
      if (isSeraphDual) {
        Effects.spawnParticles(this.x + this.facing * (r2 * 0.8), this.y - 11, '#66e8ff', 6, 2.8, 1.6);
      } else if (isSlimeBlade && reachSteps) {
        Effects.spawnParticles(this.x + this.facing * (r2 * 0.8), this.y - 11, '#30baa8', 7, 2.8, 1.8);
      } else if (isAshuraBlade) {
        Effects.spawnParticles(this.x + this.facing * (r2 * 0.8), this.y - 11, slashCol, 6, 2.8, 1.6);
      }
      this.lastSkillLabel = isAshuraBlade
        ? `六連斬 ${romanSteps[Math.min(5, Math.max(0, this.comboStep - 1))]}`
        : isSeraphDual
          ? `双剣四段斬り ${romanSteps[Math.min(3, Math.max(0, this.comboStep - 1))]}`
          : isSlimeBlade
            ? '伸縮斬 II（延伸）'
            : '斬撃 II';
    } else if (type === 'NORMAL3') {
      this.consumeStamina(isAshuraBlade ? 12 : isSeraphDual ? 14 : 16);
      this.vx = this.facing * (isSeraphDual ? 4.2 : 3.8);
      Sound.slash(3);
      const r3 = reachSteps ? (isSeraphDual ? (reachSteps as unknown as number[])[3] ?? reachSteps[2] : reachSteps[2]) : 34;
      Effects.addSlash(this.x + this.facing * (reachSteps ? 18 : 12), this.y - 11, this.facing > 0 ? 0 : Math.PI, r3, 2.4, wp.slashHeavy, true);
      if (isSeraphDual) {
        // Crossed twin crystal finisher!
        Effects.addSlash(this.x + this.facing * 20, this.y - 12, this.facing > 0 ? -0.22 : Math.PI + 0.22, r3 + 3, 2.1, wp.slashUlt, true);
        Effects.addSlash(this.x + this.facing * 20, this.y - 10, this.facing > 0 ? 0.22 : Math.PI - 0.22, r3, 1.9, wp.slashLight, true);
        Effects.spawnParticles(this.x + this.facing * (r3 * 0.85), this.y - 11, '#66e8ff', 10, 3.6, 2.0);
        Effects.spawnParticles(this.x + this.facing * (r3 * 0.72), this.y - 11, '#ffe073', 7, 3.2, 1.8);
      } else if (isSlimeBlade && reachSteps) {
        Effects.addSlash(this.x + this.facing * 22, this.y - 11, this.facing > 0 ? -0.08 : Math.PI + 0.08, r3 - 4, 1.6, '#e8ffff', true);
        Effects.spawnParticles(this.x + this.facing * (r3 * 0.85), this.y - 11, '#8af8e8', 11, 3.4, 2.0);
        Effects.spawnParticles(this.x + this.facing * (r3 * 0.7), this.y - 11, '#e8ffff', 5, 2.6, 1.5);
      } else if (isAshuraBlade) {
        Effects.addSlash(this.x + this.facing * 18, this.y - 12, this.facing > 0 ? -0.18 : Math.PI + 0.18, r3 + 2, 1.9, wp.slashLight, true);
        Effects.spawnParticles(this.x + this.facing * (r3 * 0.85), this.y - 11, '#cc55ff', 10, 3.4, 1.9);
        Effects.spawnParticles(this.x + this.facing * (r3 * 0.75), this.y - 11, '#ff3388', 7, 3.0, 1.7);
      }
      this.lastSkillLabel = isAshuraBlade
        ? '六連斬 VI（終閃！）'
        : isSeraphDual
          ? '双剣四段斬り IV（交差閃！）'
          : isSlimeBlade
            ? '伸縮斬 III（最大延伸！）'
            : '重撃フィニッシュ';
    } else if (type === 'AIR_SLASH') {
      this.consumeStamina(10);
      this.airSlashCount++;
      this.vx = this.facing * 2.8;
      this.vy = Math.min(this.vy, 1.2);
      Sound.slash(2);
      Effects.addSlash(this.x + this.facing * 12, this.y - 12, this.facing > 0 ? 0.1 : Math.PI - 0.1, 30, 2.2, wp.slashLight, true);
      this.lastSkillLabel = '空中回転斬り';
    } else if (type === 'CHARGE_SLASH') {
      this.quickChargeTimer = 0;
      const lv = this.releasedChargeLevel;
      if (this.equipStats.rangedChargeMagic) {
        // Ranged Elder Core staff trades melee strength and stamina for safe ranged magic orbs
        this.consumeStamina(lv === 3 ? 48 : lv === 2 ? 34 : 26);
        this.vx = -this.facing * (lv === 3 ? 1.8 : 0.9);
        const spd = lv === 3 ? 8.8 : lv === 2 ? 7.4 : 6.2;
        const dmg = lv === 3 ? 243 : lv === 2 ? 132 : 67;
        const postureDmg = lv === 3 ? 16 : lv === 2 ? 9 : 5;
        const r = lv === 3 ? 12 : lv === 2 ? 9 : 6;
        const maxLife = lv === 3 ? 90 : lv === 2 ? 75 : 60;
        const color = lv === 3 ? '#fff08c' : lv === 2 ? '#40d6ff' : '#50ffc4';
        const coreColor = lv === 3 ? '#50ffc4' : '#eeffff';

        const spawnX = this.x + this.facing * 14;
        const spawnY = this.y - 12;
        let vx = this.facing * spd;
        let vy = 0;
        if (boss) {
          const targets = boss.getHitTargets();
          let bestT: { x: number; y: number } | null = null;
          let bestDist = Infinity;
          for (const t of targets) {
            const dx = t.x - spawnX;
            if (dx * this.facing < -12) continue;
            const d = Math.hypot(dx, t.y - spawnY);
            if (d < bestDist) {
              bestDist = d;
              bestT = t;
            }
          }
          if (bestT) {
            const dx = bestT.x - spawnX;
            const dy = bestT.y - spawnY;
            const dist = Math.hypot(dx, dy) || 1;
            const clampedSin = Math.max(-0.55, Math.min(0.55, dy / dist));
            const cos = Math.sqrt(Math.max(0.05, 1 - clampedSin * clampedSin));
            vx = this.facing * spd * cos;
            vy = spd * clampedSin;
          }
        }
        this.magicProjectiles.push({
          x: spawnX,
          y: spawnY,
          vx,
          vy,
          r,
          dmg,
          postureDmg,
          chargeLv: lv,
          life: maxLife,
          maxLife,
          color,
          coreColor,
        });
        Sound.magicCast();
        if (lv === 3) {
          Effects.addShockwave(spawnX, spawnY, '#fff08c', 42, 2.5);
          Effects.spawnParticles(spawnX, spawnY, '#50ffc4', 14, 3.2, 2);
          this.lastSkillLabel = '★ 真・翠玉星弾！！';
        } else if (lv === 2) {
          Effects.addShockwave(spawnX, spawnY, '#40d6ff', 28, 2);
          Effects.spawnParticles(spawnX, spawnY, '#40d6ff', 10, 2.6, 1.8);
          this.lastSkillLabel = '強・蒼光魔弾！';
        } else {
          Effects.spawnParticles(spawnX, spawnY, '#50ffc4', 7, 2.2, 1.5);
          this.lastSkillLabel = '翠玉魔弾';
        }
      } else {
        this.vx = this.facing * (lv === 3 ? 5.2 : lv === 2 ? 3.8 : 2.6);
        Sound.slash(lv + 1);
        if (lv === 3) {
          Sound.swordSwing();
          Effects.addSlash(this.x + this.facing * 18, this.y - 12, this.facing > 0 ? -0.1 : Math.PI + 0.1, 56, 2.8, wp.charge3, true);
          Effects.addShockwave(this.x + this.facing * 24, Const.GROUND_Y - 2, wp.charge2, 64, 3);
          Effects.spawnHeavyImpact(this.x + this.facing * 26, this.y - 10, this.facing, wp.charge3);
          this.lastSkillLabel = '★ 真・溜め斬り！！';
        } else if (lv === 2) {
          Effects.addSlash(this.x + this.facing * 15, this.y - 12, this.facing > 0 ? 0 : Math.PI, 44, 2.5, wp.charge2, true);
          this.lastSkillLabel = '強・溜め斬り！';
        } else {
          Effects.addSlash(this.x + this.facing * 13, this.y - 11, this.facing > 0 ? 0 : Math.PI, 34, 2.2, wp.charge1, true);
          this.lastSkillLabel = '溜め斬り';
        }
      }
    } else if (type === 'FATAL') {
      const fp = BossUtil.getFatalPos(boss, this);
      this.fatalTargetPos = fp;
      this.facing = fp.x >= this.x ? 1 : -1;
      this.x = fp.x - this.facing * 22;
      this.vx = 0;
      this.vy = 0;
      this.invulnTimer = 42;
      this.counterWindow = 0;
      this.stamina = this.maxStamina;
      this.staminaExhausted = false;
      Sound.ultimate(true);
      Effects.triggerSlowMo(18, 0.35);
      Effects.triggerZoom(1.16, 26);
      const isFatalBoosted = (this.equipStats.fatalDamageMult || 1) > 1;
      Effects.addShockwave(fp.x, fp.y, isFatalBoosted ? '#cc55ff' : '#ffaa33', 70, 3);
      Effects.spawnFloatingText(
        this.x,
        this.y - 34,
        isFatalBoosted ? 'SHURA FATAL!!' : 'FATAL STRIKE!!',
        isFatalBoosted ? '#ff3388' : '#ffbb33',
        28
      );
      this.lastSkillLabel = isFatalBoosted ? '★ 修羅・致命の一撃！！' : '★ 致命の一撃！！';
    } else if (type === 'UPPER') {
      this.consumeStamina(15);
      this.vy = -5.9;
      this.vx = this.facing * 1.2;
      this.grounded = false;
      Sound.slash(3);
      Effects.addSlash(
        this.x + this.facing * 7,
        this.y - 16,
        this.facing > 0 ? -Math.PI * 0.4 : -Math.PI * 0.6,
        30,
        2.2,
        '#70ffda',
        true
      );
      this.lastSkillLabel = 'コマンド: 昇竜斬り (↑+Space)';
    } else if (type === 'PLUNGE') {
      this.consumeStamina(14);
      this.vx = this.facing * 0.8;
      this.vy = 8.6;
      this.plungeStartY = this.y;
      this.plungeCooldown = 20;
      Sound.slash(2);
      this.lastSkillLabel = 'コマンド: 兜割り (空中↓+Space)';
    } else if (type === 'STINGER') {
      this.consumeStamina(14);
      this.vx = this.facing * 7.4;
      this.vy = Math.min(0, this.vy);
      Sound.slash(3);
      Sound.dash();
      Effects.addSlash(this.x + this.facing * 16, this.y - 10, this.facing > 0 ? 0 : Math.PI, 34, 0.8, '#ffaa44', true);
      this.lastSkillLabel = 'コマンド: 疾風突き (回避+Space)';
    } else if (type === 'COUNTER') {
      this.vx = this.facing * 5.2;
      this.invulnTimer = 20;
      Sound.slash(4);
      Effects.addSlash(this.x + this.facing * 13, this.y - 11, this.facing > 0 ? -0.1 : Math.PI + 0.1, 46, 2.6, '#ffe066', true);
      Effects.addShockwave(this.x, this.y - 11, '#ffe066', 44, 2);
      this.lastSkillLabel = 'カウンター: 一閃！';
    } else if (type === 'ULT' || type === 'TRUE_ULT') {
      const isTrue = type === 'TRUE_ULT';
      this.gauge = 0;
      this.invulnTimer = 48;
      this.vx = this.facing * (isTrue ? 6.6 : 4.8);
      this.vy = -0.8;
      Sound.ultimate(isTrue);
      Effects.triggerFlash(isTrue ? 0.5 : 0.32, isTrue ? '#ffaa33' : '#66ddff');
      Effects.triggerSlowMo(isTrue ? 24 : 14, 0.35);
      Effects.addShockwave(this.x, this.y - 11, isTrue ? wp.slashUlt : wp.slashLight, isTrue ? 105 : 72, 3);
      Effects.addSlash(
        this.x + this.facing * 20,
        this.y - 12,
        this.facing > 0 ? 0 : Math.PI,
        isTrue ? 68 : 50,
        3.0,
        isTrue ? wp.slashUlt : wp.slashLight,
        true
      );
      this.lastSkillLabel = isTrue ? '★コマンド奥義: 真・蒼炎乱舞！' : '奥義: 蒼炎連閃';
      Effects.spawnFloatingText(
        this.x,
        this.y - 32,
        isTrue ? 'COMMAND BONUS! 真・奥義' : '奥義発動！',
        isTrue ? '#ffcc33' : '#66eeff',
        isTrue ? 26 : 22
      );
    }
    this.lastSkillTimer = 95;
  },

  update(dt, now, boss, options) {
    const GY = Const.GROUND_Y;
    const WW = Const.WORLD_W;

    if (this.state === 'DEAD') {
      this.stateTimer += dt;
      this.vx *= Math.pow(this.grounded ? 0.78 : 0.96, dt);
      this.vy += 0.27 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.y >= GY) {
        if (!this.grounded && this.vy > 1.4) {
          Effects.spawnParticles(this.x, GY, '#778899', 10, 2.0, 1.5);
        }
        this.y = GY;
        this.vy = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
      this.x = Math.max(18, Math.min(WW - 18, this.x));

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= 0.08 * dt;
        if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
      }

      let prevX = this.x - this.facing * (this.grounded ? 10 : 2);
      let prevY = this.y - (this.grounded ? 3 : 13);
      for (let i = 0; i < this.scarf.length; i++) {
        const s = this.scarf[i];
        s.x += -this.facing * 0.25 - this.vx * 0.1;
        s.y += 0.35;
        const dx = s.x - prevX;
        const dy = s.y - prevY;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 2.4) {
          s.x = prevX + (dx / d) * 2.4;
          s.y = Math.min(GY - 1, prevY + (dy / d) * 2.4);
        }
        prevX = s.x;
        prevY = s.y;
      }
      return;
    }

    if (this.state === 'ENGULFED') {
      if (!boss || boss.isDead() || boss.state === 'STAGGER' || boss.state === 'PHASE_CHANGE' || boss.state === 'SPLITTING') {
        this.state = 'JUMP';
        this.stateTimer = 0;
        this.vy = -3.8;
        this.invulnTimer = 24;
        return;
      }
      const prevT = this.stateTimer;
      this.stateTimer += dt;
      if (this.chargePeakFlash > 0) this.chargePeakFlash -= dt;
      if (this.lastSkillTimer > 0) this.lastSkillTimer -= dt;

      const isVine = this.engulfMode === 'VINE_DRAIN';
      const isBind = this.engulfMode === 'ASHURA_BIND';
      const anchor = boss.getEngulfTarget
        ? boss.getEngulfTarget(this)
        : {
            x: boss.corePos?.x ?? boss.getFocusX(this.x),
            y: (boss.corePos?.y ?? GY - 40) + 12,
          };
      const targetX = anchor.x + Math.sin(this.stateTimer * 0.25) * (isBind ? 1.8 : 3.5);
      const targetY = anchor.y + Math.cos(this.stateTimer * 0.3) * (isBind ? 1.5 : 3);
      this.x = BossUtil.lerp(this.x, targetX, isBind ? 0.35 : 0.28);
      this.y = BossUtil.lerp(this.y, targetY, isBind ? 0.35 : 0.28);

      if (!isBind) {
        const tickInterval = isVine ? 22 : 24;
        if (Math.floor(prevT / tickInterval) < Math.floor(this.stateTimer / tickInterval)) {
          const tickDmg = isVine ? 4 : 5;
          this.hp = Math.max(0, this.hp - tickDmg);
          if (isVine) {
            Sound.magicCast();
            Effects.spawnParticles(this.x, this.y - 10, '#ff4488', 7, 2.5, 1.8);
            Effects.spawnFloatingText(this.x, this.y - 22, `-${tickDmg} 吸収`, '#ff6699', 15);
            boss.onEngulfDrainTick?.(tickDmg, this);
          } else {
            Sound.slimeSquish();
            Effects.spawnParticles(this.x, this.y - 10, '#55ff88', 6, 2.2, 1.5);
            Effects.spawnFloatingText(this.x, this.y - 20, `-${tickDmg}`, '#77ff99', 15);
          }
          if (this.hp <= 0) {
            this._handleDeath(boss);
            return;
          }
        }
      } else if (boss.isP2Enraged?.()) {
        const tickInterval = 24;
        if (Math.floor(prevT / tickInterval) < Math.floor(this.stateTimer / tickInterval)) {
          const tickDmg = 2;
          this.hp = Math.max(0, this.hp - tickDmg);
          Effects.spawnParticles(this.x, this.y - 10, '#ff3388', 7, 2.8, 1.8);
          Effects.spawnFloatingText(this.x, this.y - 22, `-${tickDmg} 吸収`, '#ff66bb', 15);
          boss.onEngulfDrainTick?.(tickDmg, this);
          if (this.hp <= 0) {
            this._handleDeath(boss);
            return;
          }
        }
      }

      if (Input.wasPressed('attack')) {
        this.engulfStruggle++;
        this.chargePeakFlash = 6;
        Sound.slash((this.engulfStruggle % 3) + 1);
        Effects.addSlash(this.x, this.y - 10, Math.random() * Math.PI * 2, 22, 2.2, '#ffe066', true);
        Effects.spawnParticles(this.x, this.y - 10, isBind ? '#e599ff' : '#aaffcc', 9, 3.2, 2);
        boss.onEngulfStruggle?.();
      }

      if (this.engulfStruggle >= this.engulfStruggleMax) {
        this.state = 'JUMP';
        this.stateTimer = 0;
        this.vy = -5.4;
        this.vx = -this.facing * 3.8;
        this.grounded = false;
        this.jumpsLeft = 1;
        this.invulnTimer = 34;
        Sound.hit(true);
        if (!isVine && !isBind) Sound.slimeSquish();
        Effects.triggerHitStop(8, 5.5);
        Effects.triggerZoom(1.07, 10);
        Effects.addShockwave(this.x, this.y - 10, '#ffe055', 75, 3);
        Effects.spawnFloatingText(
          this.x,
          this.y - 30,
          isBind ? '修羅腕撃破！！' : isVine ? '蔓切断脱出！！' : '破裂脱出！！',
          '#ffe055',
          25
        );
        boss.onEngulfEscape?.(true, this);
        return;
      }

      const maxHold = isBind ? 360 : isVine ? 108 : 115;
      if (this.stateTimer >= maxHold) {
        const finDmg = isBind ? 16 : isVine ? 12 : 24;
        this.hp = Math.max(0, this.hp - finDmg);
        this.state = 'HURT';
        this.stateTimer = 0;
        this.invulnTimer = 28;
        this.vy = -4.0;
        this.vx = -this.facing * 5.2;
        this.grounded = false;
        Sound.damage();
        Effects.triggerHitStop(7, 5);
        Effects.triggerFlash(0.32, isBind ? '#aa44ff' : isVine ? '#ff4477' : '#44ff88');
        Effects.spawnFloatingText(
          this.x,
          this.y - 24,
          isBind ? `修羅握砕 -${finDmg}` : isVine ? `生命強奪 -${finDmg}` : `消化吐出 -${finDmg}`,
          '#ff5555',
          22
        );
        boss.onEngulfEscape?.(false, this);
        if (this.hp <= 0) this._handleDeath(boss);
        return;
      }

      for (const s of this.scarf) {
        s.x = BossUtil.lerp(s.x, this.x, 0.35);
        s.y = BossUtil.lerp(s.y, this.y - 11, 0.35);
      }
      // Chibi Slime stays grounded directly beneath the player even while engulfed/airborne
      const petTargetEng = Math.max(18, Math.min(WW - 18, this.x - this.facing * 14));
      const dxEng = petTargetEng - this.petX;
      this.petVx = Math.max(-8.5, Math.min(8.5, this.petVx * Math.pow(0.76, dt) + dxEng * 0.032 * dt));
      this.petX = Math.max(18, Math.min(WW - 18, this.petX + this.petVx * dt));
      this.petY = GY;
      this.petFacing = Math.abs(dxEng) > 3 ? (dxEng >= 0 ? 1 : -1) : this.facing;
      return;
    }

    const allowAttack = options?.allowAttack !== false;
    if (!allowAttack && (this.state === 'ATTACK' || this.state === 'CHARGE' || this.state === 'PARRY')) {
      this.state = this.grounded ? 'IDLE' : 'JUMP';
      this.stateTimer = 0;
      this.chargeTime = 0;
      this.chargeLevel = 1;
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.dropThroughTimer > 0) this.dropThroughTimer -= dt;
    if (this.parryWindow > 0) this.parryWindow -= dt;
    if (this.parryCooldown > 0) this.parryCooldown -= dt;
    if (this.parryPenaltyTimer > 0) {
      this.parryPenaltyTimer -= dt;
      if (this.parryPenaltyTimer <= 0) this.parryPenaltyCount = 0;
    }
    if (this.counterWindow > 0) this.counterWindow -= dt;
    if (this.plungeCooldown > 0) this.plungeCooldown -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.wireCooldown > 0) this.wireCooldown -= dt;
    if (this.equipStats.equippedLegsId === 'slime_legs') this.slowTimer = 0;
    else if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.reverseTimer > 0) this.reverseTimer = Math.max(0, this.reverseTimer - dt);
    if (this.quickChargeTimer > 0) this.quickChargeTimer -= dt;
    if (this.staminaRegenDelay > 0) this.staminaRegenDelay -= dt;
    if (this.chargePeakFlash > 0) this.chargePeakFlash -= dt;
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    if (this.lastSkillTimer > 0) this.lastSkillTimer -= dt;
    if (this.hitComboTimer > 0) {
      this.hitComboTimer -= dt;
      if (this.hitComboTimer <= 0) this.currentHitCombo = 0;
    }

    if (
      this.staminaRegenDelay <= 0 &&
      !['DASH', 'HEAL', 'ATTACK', 'CHARGE', 'GUARD_BREAK', 'HURT'].includes(this.state)
    ) {
      const regenRate =
        (this.state === 'PARRY' ? 0.14 : 0.78) * (this.equipStats.staminaRegenMult ?? 1.0);
      this.stamina = Math.min(this.maxStamina, this.stamina + regenRate * dt);
      if (this.staminaExhausted && this.stamina >= 22) {
        this.staminaExhausted = false;
      }
    }

    this.addGauge(0.022 * dt);
    const rawMoveDir = (Input.isDown('right') ? 1 : 0) - (Input.isDown('left') ? 1 : 0);
    const moveDir = this.reverseTimer > 0 ? -rawMoveDir : rawMoveDir;

    const canAct = this.state === 'IDLE' || this.state === 'RUN' || this.state === 'JUMP';
    const isLightAttack = this.state === 'ATTACK' && (this.attackType === 'NORMAL1' || this.attackType === 'NORMAL2');
    const isCancelableAir = this.state === 'ATTACK' && this.attackType === 'AIR_SLASH';
    const canLightCancel = (isLightAttack || isCancelableAir) && (this.stateTimer >= 3 || this.attackHitIds.size > 0);
    const chainThr = this.equipStats.attackSpeedMult > 1 ? Math.max(6, Math.round(9 / this.equipStats.attackSpeedMult)) : 9;
    const canComboChain = isLightAttack && this.stateTimer >= chainThr;
    const canExitParry = this.state === 'PARRY' && (this.guardedThisParry || this.stateTimer >= 8);
    const isCharging = this.state === 'CHARGE';

    const bossFocusX = boss ? boss.getFocusX(this.x) : this.x + this.facing;

    if (allowAttack && (canAct || canLightCancel || this.state === 'PARRY') && this.gauge >= this.maxGauge) {
      const hadou = Input.checkHadouken(now);
      if (Input.wasBuffered('attack') && (Input.isDown('parry') || hadou)) {
        Input.consumeBuffer('attack');
        if (bossFocusX !== this.x) this.facing = bossFocusX > this.x ? 1 : -1;
        this.startAttack(hadou ? 'TRUE_ULT' : 'ULT', boss);
      } else if (Input.wasBuffered('parry') && Input.isDown('attack')) {
        Input.consumeBuffer('parry');
        if (bossFocusX !== this.x) this.facing = bossFocusX > this.x ? 1 : -1;
        this.startAttack('ULT', boss);
      }
    }

    if (
      (canAct || canLightCancel || canExitParry) &&
      Input.wasBuffered('heal') &&
      this.flasks > 0 &&
      (this.hp < this.maxHp || this.stamina < this.maxStamina || this.staminaExhausted)
    ) {
      Input.consumeBuffer('heal');
      this.state = 'HEAL';
      this.stateTimer = 0;
      this.healedThisUse = false;
      this.vx *= 0.35;
      this.lastSkillLabel = `聖杯瓶 (残${this.flasks - 1})`;
      this.lastSkillTimer = 60;
    }

    if (
      allowAttack &&
      (canAct ||
        canLightCancel ||
        isCharging ||
        (this.state === 'DASH' && this.stateTimer >= 15) ||
        this.state === 'WIRE') &&
      Input.wasBuffered('parry') &&
      this.parryCooldown <= 0
    ) {
      Input.consumeBuffer('parry');
      this.consumeStamina(8);
      this.state = 'PARRY';
      this.stateTimer = 0;
      this.guardedThisParry = false;
      const winTable = [10, 5, 0];
      const baseWin = winTable[Math.min(2, this.parryPenaltyCount)];
      this.parryWindow = this.staminaExhausted ? 0 : baseWin;
      this.parryPenaltyCount = Math.min(3, this.parryPenaltyCount + 1);
      this.parryPenaltyTimer = 44;
      if (this.parryPenaltyCount >= 2) {
        this._onTrainingEvent?.({ type: 'PARRY_PENALTY' });
      }
      this.vx *= 0.25;
      if (moveDir !== 0) this.facing = moveDir;
    }

    if (
      (canAct || canLightCancel || isCharging || canExitParry || this.state === 'WIRE' || this.state === 'HURT') &&
      Input.wasBuffered('dash') &&
      this.dashCooldown <= 0 &&
      this.canUseStamina()
    ) {
      Input.consumeBuffer('dash');
      this.consumeStamina(26);
      this.state = 'DASH';
      this.stateTimer = 0;
      this.justDodgedThisDash = false;
      this.dashCooldown = 22;
      this.invulnTimer = Math.max(this.invulnTimer, 10);
      if (moveDir !== 0) this.facing = moveDir;
      this.vx = this.facing * 6.3 * this.equipStats.dashDistanceMult;
      this.vy = Math.min(0, this.vy);
      Sound.dash();
      Effects.spawnParticles(this.x, this.y - 6, '#aaccff', 8, 2.2, 1.5);
      this._onTrainingEvent?.({ type: 'DASH' });
    }

    if (
      (canAct || canLightCancel || canExitParry || (this.state === 'DASH' && this.stateTimer >= 12)) &&
      Input.wasBuffered('wire') &&
      this.wireCooldown <= 0 &&
      (this.grounded || this.wireLeft > 0) &&
      (this.equipStats.freeWireStamina || this.canUseStamina())
    ) {
      const target = this.getBestWireTarget(boss);
      if (target) {
        Input.consumeBuffer('wire');
        if (!this.equipStats.freeWireStamina) {
          this.consumeStamina(22);
        }
        if (!this.grounded) this.wireLeft = Math.max(0, this.wireLeft - 1);
        this.wireCooldown = 26;
        this.state = 'WIRE';
        this.stateTimer = 0;
        this.wireTarget = target;
        this.grounded = false;
        this.invulnTimer = Math.max(this.invulnTimer, 5);
        this.facing = target.x >= this.x ? 1 : -1;
        Sound.wire();
        Effects.spawnParticles(
          this.x,
          this.y - 12,
          this.equipStats.freeWireStamina ? '#f6d468' : '#55eeff',
          8,
          2.5,
          1.5
        );
        this._onTrainingEvent?.({ type: 'WIRE' });
      }
    }

    if (allowAttack && Input.wasBuffered('attack')) {
      const rollChargeWindow = this.state === 'DASH' && this.stateTimer >= 10 && this.grounded && this.justDodgedThisDash;
      const dashAttackWindow = this.state === 'DASH' && this.stateTimer >= 4 && this.stateTimer <= 13 && !rollChargeWindow;
      if (canAct || canExitParry || this.state === 'WIRE' || dashAttackWindow || rollChargeWindow) {
        Input.consumeBuffer('attack');
        if (this.canPerformFatal(boss)) {
          this.startAttack('FATAL', boss);
        } else if (this.counterWindow > 0) {
          this.counterWindow = 0;
          if (bossFocusX !== this.x) this.facing = bossFocusX > this.x ? 1 : -1;
          this.startAttack('COUNTER', boss);
        } else if (rollChargeWindow && this.canUseStamina()) {
          if (moveDir !== 0) this.facing = moveDir;
          this.startCharge(16);
        } else if (!this.canUseStamina()) {
          // Stamina exhausted
        } else if (dashAttackWindow) {
          this.startAttack('STINGER', boss);
        } else if (!this.grounded && Input.isDown('down') && this.y < GY - 18 && this.plungeCooldown <= 0) {
          this.startAttack('PLUNGE', boss);
        } else if (!this.grounded && this.airSlashCount < 1) {
          if (moveDir !== 0) this.facing = moveDir;
          this.startAttack('AIR_SLASH', boss);
        } else if (this.grounded && Input.isDown('down')) {
          if (moveDir !== 0) this.facing = moveDir;
          this.startCharge(8);
        } else if (this.grounded && Input.isDown('up')) {
          if (moveDir !== 0) this.facing = moveDir;
          this.startAttack('UPPER', boss);
        } else {
          if (moveDir !== 0) this.facing = moveDir;
          const maxCombo = Math.max(1, this.equipStats.comboCount || 3);
          this.comboStep = (this.comboStep % maxCombo) + 1;
          this.comboResetTimer = maxCombo > 3 ? 38 : 34;
          const atkKind =
            maxCombo > 3
              ? this.comboStep === maxCombo
                ? 'NORMAL3'
                : this.comboStep % 2 === 1
                  ? 'NORMAL1'
                  : 'NORMAL2'
              : 'NORMAL' + Math.min(3, this.comboStep);
          this.startAttack(atkKind, boss);
        }
      } else if (canComboChain && this.canUseStamina()) {
        Input.consumeBuffer('attack');
        if (moveDir !== 0) this.facing = moveDir;
        const maxCombo = Math.max(1, this.equipStats.comboCount || 3);
        this.comboStep = (this.comboStep % maxCombo) + 1;
        this.comboResetTimer = maxCombo > 3 ? 38 : 34;
        const atkKind =
          maxCombo > 3
            ? this.comboStep === maxCombo
              ? 'NORMAL3'
              : this.comboStep % 2 === 1
                ? 'NORMAL1'
                : 'NORMAL2'
            : 'NORMAL' + Math.min(3, this.comboStep);
        this.startAttack(atkKind, boss);
      }
    }

    if (
      Input.wasBuffered('jump') &&
      this.grounded &&
      this.standingPlatformId &&
      Input.isDown('down') &&
      (canAct || canExitParry)
    ) {
      Input.consumeBuffer('jump');
      this.dropThroughTimer = 15;
      this.standingPlatformId = null;
      this.grounded = false;
      this.vy = 1.6;
      this.state = 'JUMP';
    } else if (Input.wasBuffered('jump') && (canAct || canExitParry || this.state === 'WIRE') && this.jumpsLeft > 0) {
      const wasAirborne = !this.grounded;
      Input.consumeBuffer('jump');
      this.vy = -5.4;
      this.grounded = false;
      this.standingPlatformId = null;
      this.jumpsLeft--;
      this.state = 'JUMP';
      Effects.spawnParticles(this.x, this.y, '#aaddff', 6, 1.8, 1.5);
      if (wasAirborne) {
        this._onTrainingEvent?.({ type: 'DOUBLE_JUMP' });
      }
    }

    this.stateTimer += dt;
    const slowMult = this.slowTimer > 0 ? 0.52 : 1.0;

    if (this.state === 'IDLE' || this.state === 'RUN' || this.state === 'JUMP') {
      const moveMult = this.equipStats.moveSpeedMult ?? 1.0;
      const accel = (this.grounded ? 0.65 : 0.42) * slowMult * moveMult;
      const maxSpd = 3.05 * slowMult * moveMult;
      if (moveDir !== 0) {
        this.facing = moveDir;
        this.vx = Math.max(-maxSpd, Math.min(maxSpd, this.vx + moveDir * accel * dt));
        if (this.grounded) this._onTrainingEvent?.({ type: 'MOVE' });
      } else {
        this.vx *= Math.pow(this.grounded ? 0.72 : 0.9, dt);
      }
      this.vy += 0.27 * dt;
      if (this.grounded) this.state = Math.abs(this.vx) > 0.25 ? 'RUN' : 'IDLE';
      else this.state = 'JUMP';
    } else if (this.state === 'CHARGE') {
      this.vx *= 0.72;
      this.vy += 0.27 * dt;
      if (moveDir !== 0) this.facing = moveDir;
      const cMult = (this.quickChargeTimer > 0 ? 1.65 : 1.0) * (this.equipStats.chargeSpeedMult || 1.0);
      this.chargeTime += dt * cMult;

      const prevLv = this.chargeLevel;
      if (this.chargeTime >= 76) this.chargeLevel = 2;
      else if (this.chargeTime >= 44) this.chargeLevel = 3;
      else if (this.chargeTime >= 20) this.chargeLevel = 2;
      else this.chargeLevel = 1;

      if (this.chargeLevel > prevLv) {
        this.chargePeakFlash = 10;
        const wp = this.equipStats.weaponPalette;
        const col = this.chargeLevel === 3 ? wp.charge3 : wp.charge1;
        Effects.addShockwave(this.x, this.y - 10, col, this.chargeLevel === 3 ? 34 : 22, 2);
        Effects.spawnParticles(this.x, this.y - 10, col, this.chargeLevel === 3 ? 14 : 8, 2.5, 2);
        Sound.select();
      }
      if (this.chargeLevel === 3 && Math.random() < 0.45) {
        Effects.spawnParticles(this.x - this.facing * 4, this.y - 12, '#ffe066', 1, 1.5, 1.5, -0.04);
      }

      if ((!Input.isDown('attack') && this.stateTimer >= 4) || this.chargeTime >= 88) {
        this.releasedChargeLevel = this.chargeLevel;
        this.startAttack('CHARGE_SLASH', boss);
      }
    } else if (this.state === 'DASH') {
      if (this.stateTimer < 11) {
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6 });
      } else {
        this.vx *= Math.pow(0.7, dt);
      }
      this.vy += 0.24 * dt;
      if (this.stateTimer >= 20) {
        this.vx *= 0.4;
        this.state = this.grounded ? 'IDLE' : 'JUMP';
      }
    } else if (this.state === 'HEAL') {
      const walkSpd = 1.05 * slowMult;
      if (moveDir !== 0) this.vx = moveDir * walkSpd;
      else this.vx *= 0.75;
      this.vy += 0.27 * dt;
      if (this.stateTimer >= 15 && !this.healedThisUse) {
        this.healedThisUse = true;
        this.flasks = Math.max(0, this.flasks - 1);
        const healAmt = 50 + (this.equipStats.healBonus ?? 0);
        this.hp = Math.min(this.maxHp, this.hp + healAmt);
        this.stamina = this.maxStamina;
        this.staminaExhausted = false;
        this.staminaRegenDelay = 0;
        Sound.confirm();
        Effects.spawnParticles(this.x, this.y - 10, '#55ff99', 18, 2.8, 2, -0.05);
        Effects.addShockwave(this.x, this.y - 10, '#55ff99', 36, 2);
        Effects.spawnFloatingText(this.x, this.y - 26, `HEAL +${healAmt} & STAMINA MAX`, '#55ff99', 20);
        this._onTrainingEvent?.({ type: 'HEAL' });
      }
      if (this.stateTimer >= 32) {
        this.state = this.grounded ? 'IDLE' : 'JUMP';
      }
    } else if (this.state === 'WIRE') {
      const t = this.wireTarget;
      if (!t) {
        this.state = 'JUMP';
      } else {
        const dx = t.x - this.x;
        const dy = t.y - (this.y - 10);
        const dist = Math.hypot(dx, dy);
        if (dist < 20 || this.stateTimer > 22) {
          this.vx = (dx / (dist || 1)) * 2.8;
          this.vy = -2.8;
          this.state = 'JUMP';
        } else {
          this.vx = (dx / dist) * 9.4;
          this.vy = (dy / dist) * 9.4;
          this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.55 });
        }
      }
    } else if (this.state === 'PARRY') {
      this.vx *= 0.8;
      this.vy += 0.27 * dt;
      if (moveDir !== 0) this.facing = moveDir;
      if (!Input.isDown('parry') && this.stateTimer >= 13) {
        if (!this.guardedThisParry) this.parryCooldown = 12;
        this.state = this.grounded ? 'IDLE' : 'JUMP';
      }
    } else if (this.state === 'GUARD_BREAK') {
      this.vx *= 0.86;
      this.vy += 0.27 * dt;
      if (this.stateTimer >= (this.guardBreakDuration || 30)) {
        this.guardBreakDuration = 30;
        this.state = this.grounded ? 'IDLE' : 'JUMP';
      }
    } else if (this.state === 'ATTACK') {
      if (this.attackType === 'FATAL') {
        const fp = this.fatalTargetPos || BossUtil.getFatalPos(boss, this);
        const fatalMult = this.equipStats.fatalDamageMult || 1;
        const isFatalBoosted = fatalMult > 1;
        if (this.multiHitStep === 0 && this.stateTimer >= 4) {
          this.multiHitStep = 1;
          Sound.hit(true);
          Effects.addSlash(fp.x, fp.y, this.facing > 0 ? 0 : Math.PI, 36, 1.2, isFatalBoosted ? '#cc55ff' : '#66eeff', true);
          Effects.triggerHitStop(7, 4.5);
          if (boss && !boss.isDead()) {
            const f1 = Math.round(120 * this.getActiveAttackMult() * fatalMult);
            this.registerHit(f1, true);
            boss.onHit(f1, fp.x, fp.y, true, `${f1}!`);
          }
        } else if (this.multiHitStep === 1 && this.stateTimer >= 16) {
          this.multiHitStep = 2;
          this.vx = -this.facing * 3.8;
          Sound.swordSwing();
          Sound.bossSlam();
          Effects.triggerHitStop(15, 9.5);
          Effects.triggerImpactFrame(3);
          Effects.triggerFlash(0.45, isFatalBoosted ? '#cc55ff' : '#ffaa33');
          Effects.addSlash(
            fp.x,
            fp.y,
            this.facing > 0 ? -0.3 : Math.PI + 0.3,
            64,
            2.8,
            isFatalBoosted ? '#ff3388' : this.equipStats.weaponPalette.charge3,
            true
          );
          Effects.spawnHeavyImpact(fp.x, fp.y, this.facing, isFatalBoosted ? '#ff3388' : '#ffaa33');
          if (boss && !boss.isDead()) {
            const f2 = Math.round(260 * this.getActiveAttackMult() * fatalMult);
            this.registerHit(f2, true);
            boss.onHit(f2, fp.x, fp.y - 8, true, `致命 ${f2}!!`);
            BossUtil.onFatalStrike(boss, Math.round(380 * this.getActiveAttackMult() * fatalMult));
            this._onTrainingEvent?.({ type: 'ATTACK_HIT', attackType: 'FATAL', isCrit: true });
          }
        }
        this.vx *= Math.pow(0.85, dt);
        if (this.stateTimer >= 32) {
          this.state = this.grounded ? 'IDLE' : 'JUMP';
        }
      } else if (this.attackType === 'NORMAL1' && this.stateTimer >= 10 && Input.isDown('attack') && this.grounded && this.canUseStamina()) {
        this.startCharge(0);
      } else if (this.attackType === 'PLUNGE') {
        this.vy = 8.8;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6 });
        this.checkAttackHit(boss);
        if (this.y >= GY) {
          const dropDist = Math.max(15, GY - this.plungeStartY);
          const isHighDrop = dropDist >= 55;
          Sound.bossSlam();
          Effects.triggerHitStop(isHighDrop ? 8 : 5, isHighDrop ? 6 : 3.5);
          if (isHighDrop) Effects.triggerZoom(1.07, 10);
          Effects.addShockwave(this.x, GY, isHighDrop ? '#ffe066' : '#66eeff', 44 + dropDist * 0.25, isHighDrop ? 3 : 2);
          Effects.spawnParticles(this.x, GY, isHighDrop ? '#ffe066' : '#88eeff', isHighDrop ? 24 : 14, 3.8, 2.2);

          if (dropDist >= 40 && !this.attackHitIds.has('HIT') && boss && !boss.isDead()) {
            const targets = boss.getHitTargets();
            for (const t of targets) {
              if (Math.hypot(this.x - t.x, GY - 8 - t.y) <= 44 + t.r) {
                this.attackHitIds.add('HIT');
                const waveDmg = Math.round((45 + Math.min(40, dropDist * 0.35)) * t.mult * this.getActiveAttackMult());
                this.registerHit(waveDmg, t.crit);
                boss.onHit(waveDmg, t.x, t.y, t.crit, `衝撃波 ${waveDmg}`, t.targetRef);
                BossUtil.applyPosture(boss, 14, this);
                this._onTrainingEvent?.({ type: 'ATTACK_HIT', attackType: 'PLUNGE', isCrit: t.crit });
                break;
              }
            }
          }
          this.state = 'IDLE';
        }
      } else {
        this.vx *= Math.pow(0.84, dt);
        if (this.attackType !== 'STINGER' && this.attackType !== 'ULT' && this.attackType !== 'TRUE_ULT') {
          this.vy += 0.22 * dt;
        }

        if (this.attackType === 'CHARGE_SLASH' && this.releasedChargeLevel === 3) {
          if (this.multiHitStep === 0 && this.stateTimer >= 2) {
            this.multiHitStep = 1;
            this.attackHitIds.clear();
          } else if (this.multiHitStep === 1 && this.stateTimer >= 8) {
            this.multiHitStep = 2;
            this.attackHitIds.clear();
          }
          if (this.stateTimer >= 2 && this.stateTimer <= 18) this.checkAttackHit(boss);
        } else if (this.attackType === 'ULT') {
          const thr = [3, 9, 16];
          if (this.multiHitStep < thr.length && this.stateTimer >= thr[this.multiHitStep]) {
            this.multiHitStep++;
            this.attackHitIds.clear();
            Effects.addSlash(
              this.x + this.facing * 20,
              this.y - 12,
              (Math.random() - 0.5) * 1.4 + (this.facing > 0 ? 0 : Math.PI),
              48,
              2.5,
              this.equipStats.weaponPalette.slashLight,
              true
            );
          }
          if (this.stateTimer >= 2 && this.stateTimer <= 24) this.checkAttackHit(boss);
        } else if (this.attackType === 'TRUE_ULT') {
          const thr = [2, 6, 10, 14, 20];
          if (this.multiHitStep < thr.length && this.stateTimer >= thr[this.multiHitStep]) {
            this.multiHitStep++;
            this.attackHitIds.clear();
            Effects.addSlash(
              this.x + this.facing * 24,
              this.y - 12,
              (Math.random() - 0.5) * 2.0 + (this.facing > 0 ? 0 : Math.PI),
              62,
              2.8,
              this.multiHitStep === 5 ? this.equipStats.weaponPalette.charge3 : this.equipStats.weaponPalette.slashUlt,
              true
            );
          }
          if (this.stateTimer >= 2 && this.stateTimer <= 26) this.checkAttackHit(boss);
        } else {
          if (this.stateTimer >= 2 && this.stateTimer <= 14) this.checkAttackHit(boss);
        }

        const spd = this.equipStats.attackSpeedMult || 1;
        const isRapidCombo = (this.equipStats.comboCount || 3) >= 6;
        const endDur =
          this.attackType === 'ULT' || this.attackType === 'TRUE_ULT'
            ? 28
            : this.attackType === 'CHARGE_SLASH'
              ? this.releasedChargeLevel === 3
                ? 28
                : 22
              : this.attackType === 'NORMAL3'
                ? Math.max(13, Math.round(24 / spd))
                : this.attackType === 'UPPER' ||
                    this.attackType === 'STINGER' ||
                    this.attackType === 'COUNTER' ||
                    this.attackType === 'AIR_SLASH'
                  ? 17
                  : Math.max(isRapidCombo ? 7 : 9, Math.round(14 / spd));
        if (this.stateTimer >= endDur) this.state = this.grounded ? 'IDLE' : 'JUMP';
      }
    } else if (this.state === 'HURT') {
      this.vx *= 0.92;
      this.vy += 0.27 * dt;
      if (this.stateTimer > 20) this.state = this.grounded ? 'IDLE' : 'JUMP';
    }

    const prevPlatX = this.x;
    const prevPlatY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(18, Math.min(WW - 18, this.x));

    const walls = boss?.getWalls?.() ?? [];
    for (const wall of walls) {
      const halfW = wall.w * 0.5 + 7;
      if (this.y > wall.y + 4) {
        if (prevPlatX <= wall.x - halfW && this.x > wall.x - halfW) {
          this.x = wall.x - halfW;
          if (this.vx > 0) this.vx = 0;
        } else if (prevPlatX >= wall.x + halfW && this.x < wall.x + halfW) {
          this.x = wall.x + halfW;
          if (this.vx < 0) this.vx = 0;
        } else if (this.x > wall.x - halfW && this.x < wall.x + halfW) {
          this.x = this.x < wall.x ? wall.x - halfW : wall.x + halfW;
          if (Math.sign(this.vx) === Math.sign(wall.x - this.x)) this.vx = 0;
        }
      }
    }

    const platforms = boss?.getPlatforms?.() ?? [];
    const allowPlatformLand =
      this.vy >= 0 &&
      this.dropThroughTimer <= 0 &&
      !(this.state === 'ATTACK' && this.attackType === 'PLUNGE');

    let landedPlatId: string | null = null;
    if (allowPlatformLand && this.y < GY) {
      for (const plat of platforms) {
        const halfW = plat.w * 0.5;
        if (this.x >= plat.x - halfW && this.x <= plat.x + halfW && prevPlatY <= plat.y + 5 && this.y >= plat.y) {
          this.y = plat.y;
          this.vy = 0;
          this.grounded = true;
          this.jumpsLeft = 2;
          this.wireLeft = 1;
          this.airSlashCount = 0;
          landedPlatId = plat.id;
          break;
        }
      }
    }

    if (this.y >= GY) {
      this.y = GY;
      this.vy = 0;
      this.grounded = true;
      this.jumpsLeft = 2;
      this.wireLeft = 1;
      this.airSlashCount = 0;
      this.standingPlatformId = null;
    } else if (landedPlatId) {
      this.standingPlatformId = landedPlatId;
    } else {
      this.grounded = false;
      this.standingPlatformId = null;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= 0.08 * dt;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    // Update ranged magic projectiles fired by Elder Core staff charge attacks
    for (let i = this.magicProjectiles.length - 1; i >= 0; i--) {
      const p = this.magicProjectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (Math.random() < 0.65) {
        Effects.spawnParticles(p.x, p.y, p.color, 1, 1.0, p.chargeLv === 3 ? 2.0 : 1.3);
      }
      let hit = false;
      if (boss) {
        const targets = boss.getHitTargets();
        for (const t of targets) {
          if (Math.hypot(p.x - t.x, p.y - t.y) <= p.r + t.r) {
            const dmg = Math.round(p.dmg * t.mult * this.getActiveAttackMult());
            this.registerHit(dmg, t.crit);
            if (this.equipStats.chargeHitGaugeBonus > 0) {
              this.addGauge(0, this.equipStats.chargeHitGaugeBonus);
            }
            boss.onHit(dmg, p.x, p.y, t.crit, null, t.targetRef, t.id);
            this._onTrainingEvent?.({ type: 'ATTACK_HIT', attackType: 'CHARGE_SLASH', isCrit: t.crit });
            const pMult = t.postureMult !== undefined ? t.postureMult : t.crit ? 1.15 : 1.0;
            BossUtil.applyPosture(boss, p.postureDmg * pMult * this.equipStats.postureChargeMult, this);
            if (p.chargeLv === 3) {
              Effects.triggerHitStop(7, 5);
              Effects.addShockwave(p.x, p.y, p.color, 46, 2.5);
              Effects.spawnParticles(p.x, p.y, p.coreColor, 18, 3.8, 2);
              Effects.spawnParticles(p.x, p.y, p.color, 14, 3.2, 1.8);
              if (boss.onHeavyFlinch) boss.onHeavyFlinch(p.vx >= 0 ? 1 : -1);
            } else {
              Effects.triggerHitStop(p.chargeLv === 2 ? 5 : 3, p.chargeLv === 2 ? 3.5 : 2);
              Effects.addShockwave(p.x, p.y, p.color, 26, 2);
              Effects.spawnParticles(p.x, p.y, p.coreColor, 10, 2.8, 1.6);
            }
            Sound.hit(p.chargeLv >= 2);
            hit = true;
            break;
          }
        }
      }
      if (hit || p.life <= 0 || p.x < -30 || p.x > WW + 30 || p.y < -40 || p.y > GY + 20) {
        this.magicProjectiles.splice(i, 1);
      }
    }

    const [scarfRootX, scarfRootY] =
      this.equipStats.accessoryVisualStyle === 'cloak'
        ? getBodyVisualAnchors(this.equipStats.equippedBodyId).scarfTailRoot
        : [-2, -13];
    const scarfTorsoOffY = getTorsoAttachOffsetY(
      this.equipStats.equippedBodyId,
      this.equipStats.equippedLegsId
    );
    let prevX = this.x + this.facing * scarfRootX;
    let prevY = this.y + scarfRootY + scarfTorsoOffY;
    for (let i = 0; i < this.scarf.length; i++) {
      const s = this.scarf[i];
      s.x += -this.facing * 0.85 - this.vx * 0.15;
      s.y += Math.sin(performance.now() * 0.015 + i * 0.8) * 0.45 + 0.2;
      const dx = s.x - prevX;
      const dy = s.y - prevY;
      const d = Math.hypot(dx, dy) || 1;
      const maxDist = this.equipStats.accessoryVisualStyle === 'cloak' ? 2.2 : 2.6;
      if (d > maxDist) {
        s.x = prevX + (dx / d) * maxDist;
        s.y = prevY + (dy / d) * maxDist;
      }
      prevX = s.x;
      prevY = s.y;
    }

    // Chibi Slime pet ALWAYS stays grounded on Const.GROUND_Y underneath the player (never airborne during wire/jump)
    const petTargetX = Math.max(18, Math.min(WW - 18, this.x - this.facing * 14));
    const dxPet = petTargetX - this.petX;
    this.petVx = Math.max(-8.5, Math.min(8.5, this.petVx * Math.pow(0.76, dt) + dxPet * 0.032 * dt));
    this.petX = Math.max(18, Math.min(WW - 18, this.petX + this.petVx * dt));
    this.petY = GY;
    if (Math.abs(dxPet) > 3) this.petFacing = dxPet >= 0 ? 1 : -1;
    else this.petFacing = this.facing;
  },

  isLowHpBonusActive() {
    const threshold = this.equipStats.lowHpThreshold ?? 0;
    const bonusMult = this.equipStats.lowHpAttackMult ?? 1;
    return (
      this.state !== 'DEAD' &&
      threshold > 0 &&
      bonusMult > 1 &&
      this.hp / Math.max(1, this.maxHp) <= threshold
    );
  },

  getActiveAttackMult() {
    const base = this.equipStats.attackMult ?? 1;
    return this.isLowHpBonusActive() ? base * (this.equipStats.lowHpAttackMult ?? 1) : base;
  },

  checkAttackHit(boss) {
    if (!boss || boss.isDead()) return;
    const reachSteps = this.equipStats.comboReachSteps;
    let hx = this.x + this.facing * 18;
    let hy = this.y - 12;
    let reach = reachSteps ? reachSteps[0] : 26;
    let baseDmg = 26;
    let postureDmg = 8;

    if (this.attackType === 'NORMAL2') {
      baseDmg = 32;
      if (reachSteps) {
        reach = reachSteps[1];
        hx = this.x + this.facing * 21;
      }
      postureDmg = 10;
    } else if (this.attackType === 'NORMAL3') {
      baseDmg = this.equipStats.dualBladeCombo4 ? 72 : 60;
      const reachArr = reachSteps as unknown as number[] | undefined;
      reach = reachArr
        ? this.equipStats.dualBladeCombo4
          ? (reachArr[3] ?? reachArr[2] ?? 34)
          : (reachArr[2] ?? 34)
        : 34;
      if (reachSteps) hx = this.x + this.facing * 26;
      postureDmg = this.equipStats.dualBladeCombo4 ? 24 : 20;
    } else if (this.attackType === 'AIR_SLASH') {
      baseDmg = 28;
      reach = 28;
      postureDmg = 6;
    } else if (this.attackType === 'CHARGE_SLASH') {
      const lv = this.releasedChargeLevel;
      if (lv === 1) {
        baseDmg = 95;
        reach = 38;
        postureDmg = 26;
      } else if (lv === 2) {
        baseDmg = 165;
        reach = 46;
        postureDmg = 46;
      } else {
        baseDmg = this.multiHitStep <= 1 ? 195 : 90;
        reach = this.multiHitStep <= 1 ? 54 : 60;
        postureDmg = this.multiHitStep <= 1 ? 52 : 28;
        hx = this.x + this.facing * 24;
        hy = this.y - 24;
      }
    } else if (this.attackType === 'UPPER') {
      baseDmg = 52;
      hy -= 8;
      reach = 32;
      postureDmg = 18;
    } else if (this.attackType === 'PLUNGE') {
      const dropBonus = Math.min(1.45, 1 + Math.max(0, this.y - this.plungeStartY) / 180);
      baseDmg = Math.round(72 * dropBonus);
      hx = this.x;
      hy = this.y - 6;
      reach = 28;
      postureDmg = Math.round(16 * dropBonus);
    } else if (this.attackType === 'STINGER') {
      baseDmg = 56;
      reach = 34;
      postureDmg = 18;
    } else if (this.attackType === 'COUNTER') {
      baseDmg = 190;
      reach = 46;
      postureDmg = 32;
    } else if (this.attackType === 'ULT') {
      baseDmg = this.multiHitStep >= 3 ? 160 : 90;
      reach = 68;
      postureDmg = 18;
    } else if (this.attackType === 'TRUE_ULT') {
      baseDmg = this.multiHitStep >= 5 ? 210 : 80;
      reach = 86;
      postureDmg = 15;
    }

    if (this.attackType === 'CHARGE_SLASH' && this.equipStats.rangedChargeMagic) return;
    if (this.attackHitIds.has('HIT')) return;
    const targets = boss.getHitTargets();
    let bestT = null;
    let bestScore = -1;
    let bestDist = Infinity;
    for (const t of targets) {
      const d = Math.hypot(hx - t.x, hy - t.y);
      if (d <= reach + t.r) {
        if (t.mult > bestScore || (t.mult === bestScore && d < bestDist)) {
          bestT = t;
          bestScore = t.mult;
          bestDist = d;
        }
      }
    }
    if (bestT) {
      const t = bestT;
      this.attackHitIds.add('HIT');
      const dmg = Math.round(baseDmg * t.mult * this.getActiveAttackMult());
      this.registerHit(dmg, t.crit);
      if (this.attackType === 'CHARGE_SLASH' && this.equipStats.chargeHitGaugeBonus > 0) {
        this.addGauge(0, this.equipStats.chargeHitGaugeBonus);
      }
      boss.onHit(dmg, (hx + t.x) * 0.5, (hy + t.y) * 0.5, t.crit, null, t.targetRef, t.id);
      this._onTrainingEvent?.({ type: 'ATTACK_HIT', attackType: this.attackType, isCrit: t.crit });
      if ((this.state as string) === 'GUARD_BREAK') return;
      const pMult = t.postureMult !== undefined ? t.postureMult : t.crit ? 1.15 : 1.0;
      const chargeSetMult = this.attackType === 'CHARGE_SLASH' ? this.equipStats.postureChargeMult : 1.0;
      const weaponPostureMult = this.equipStats.weaponPostureMult ?? 1.0;
      BossUtil.applyPosture(boss, postureDmg * pMult * chargeSetMult * weaponPostureMult, this);

      const hitX = (hx + t.x) * 0.5;
      const hitY = (hy + t.y) * 0.5;

      if (this.attackType === 'CHARGE_SLASH') {
        if (this.releasedChargeLevel === 3) {
          Effects.triggerHitStop(this.multiHitStep <= 1 ? 12 : 7, 8);
          if (this.multiHitStep <= 1) {
            Effects.triggerImpactFrame(2);
            Effects.triggerZoom(1.12, 16);
            if (boss.onHeavyFlinch) boss.onHeavyFlinch(this.facing);
          }
          Effects.spawnHeavyImpact(hitX, hitY, this.facing, '#ffe066');
        } else if (this.releasedChargeLevel === 2) {
          Effects.triggerHitStop(7, 4.5);
          Effects.triggerZoom(1.06, 10);
          Effects.spawnHeavyImpact(hitX, hitY, this.facing, '#ffaa44');
        } else {
          Effects.triggerHitStop(4, 2.5);
        }
      } else if (this.attackType === 'COUNTER') {
        Effects.triggerHitStop(10, 5.5);
        Effects.triggerZoom(1.08, 12);
        Effects.spawnHeavyImpact(hitX, hitY, this.facing, '#ffe066');
      } else if (this.attackType === 'ULT' || this.attackType === 'TRUE_ULT') {
        const isFinal =
          (this.attackType === 'ULT' && this.multiHitStep >= 3) ||
          (this.attackType === 'TRUE_ULT' && this.multiHitStep >= 5);
        Effects.triggerHitStop(isFinal ? 12 : 3, isFinal ? 7 : 2.5);
        if (isFinal) {
          Effects.triggerImpactFrame(2);
          Effects.triggerZoom(this.attackType === 'TRUE_ULT' ? 1.14 : 1.09, 16);
          Effects.spawnHeavyImpact(hitX, hitY, this.facing, '#ffaa33');
        }
      } else if (this.attackType === 'NORMAL3') {
        Effects.triggerHitStop(6, 3.5);
      } else if (this.attackType === 'PLUNGE') {
        const dropDist = Math.max(0, this.y - this.plungeStartY);
        const isHigh = dropDist >= 55;
        Effects.triggerHitStop(isHigh ? 10 : 6, isHigh ? 6.5 : 3.5);
        if (isHigh) {
          Effects.triggerImpactFrame(2);
          Effects.triggerZoom(1.1, 14);
          Effects.spawnHeavyImpact(hitX, hitY, this.facing, '#66ffff');
          if ((t.crit || t.id === 'DORSAL') && boss.onHeavyFlinch) boss.onHeavyFlinch(this.facing);
        }
        const fx = boss.getFocusX(this.x);
        this.vy = -3.4;
        this.vx = (this.x < fx ? -1 : 1) * 3.2;
        this.state = 'JUMP';
        if (t.crit) Effects.spawnFloatingText(this.x, this.y - 22, 'WEAKPOINT CRUSH!', '#ffe066', 22);
      } else if (this.attackType === 'AIR_SLASH') {
        Effects.triggerHitStop(3, 2);
        this.vy = -2.2;
      } else {
        Effects.triggerHitStop(2, 1.5);
      }
    }
  },

  registerHit(_dmg, isCrit) {
    this.currentHitCombo++;
    this.hitComboTimer = 140;
    if (this.currentHitCombo > this.maxCombo) this.maxCombo = this.currentHitCombo;
    this.addGauge(isCrit ? 8 : 4);
  },

  receiveAttack(rawDmg, knockDir, ax, ay, canParry, boss, onParryCallback = null, options) {
    if (!this._isBattleActive()) return;
    if (this.state === 'ENGULFED') {
      if (!options?.hitEngulfed) return;
      this.hp = Math.max(0, this.hp - rawDmg);
      this.currentHitCombo = 0;
      this.chargePeakFlash = 6;
      if (options.releaseEngulf) {
        this.state = 'HURT';
        this.stateTimer = 0;
        this.invulnTimer = 30;
        this.vx = knockDir * 5.6;
        this.vy = -3.8;
        this.grounded = false;
      } else {
        this.invulnTimer = 0;
      }
      Sound.damage();
      Effects.triggerHitStop(options.releaseEngulf ? 10 : 5, options.releaseEngulf ? 6 : 3);
      Effects.triggerFlash(0.32, '#ff2244');
      Effects.spawnParticles(this.x, this.y - 10, '#ff4466', 18, 4.0, 2);
      Effects.spawnFloatingText(this.x, this.y - 24, `-${rawDmg}`, '#ff5555', options.releaseEngulf ? 26 : 22);
      if (this.hp <= 0) this._handleDeath(null);
      return;
    }
    if (this.invulnTimer > 0) {
      if (this.state === 'DASH' && !this.justDodgedThisDash) {
        this.justDodgedThisDash = true;
        this.stamina = Math.min(this.maxStamina, this.stamina + 18);
        this.staminaExhausted = false;
        this.quickChargeTimer = 75;
        this.addGauge(10);
        Sound.dash();
        Effects.triggerSlowMo(6, 0.45);
        Effects.addShockwave(this.x, this.y - 10, '#66eeff', 38, 2);
        Effects.spawnParticles(this.x, this.y - 10, '#88ffff', 16, 3.8, 2);
        Effects.spawnFloatingText(this.x, this.y - 26, 'JUST DODGE! (高速溜め)', '#66eeff', 22);
        this._onTrainingEvent?.({ type: 'JUST_DODGE' });
      }
      return;
    }

    if (options?.purpleGuardBreak && this.state === 'PARRY') {
      this.hp = Math.max(0, this.hp - rawDmg);
      this.stamina = 0;
      this.staminaExhausted = true;
      this.staminaRegenDelay = 52;
      this.parryWindow = 0;
      this.invulnTimer = 18;
      this.state = 'GUARD_BREAK';
      this.stateTimer = 0;
      this.guardBreakDuration = options.stunFrames ?? 32;
      this.vx = knockDir * 4.4;
      Sound.damage();
      Sound.guard();
      Effects.triggerHitStop(9, 6);
      Effects.triggerFlash(0.32, '#c844ff');
      Effects.addShockwave(this.x, this.y - 10, '#d966ff', 54, 2);
      Effects.spawnParticles(this.x, this.y - 10, '#d966ff', 20, 4.0, 2);
      Effects.spawnFloatingText(this.x, this.y - 26, `GUARD CRUSH!! -${rawDmg}`, '#e888ff', 25);
      this._onTrainingEvent?.({ type: 'GUARD_CRUSH' });
      if (this.hp <= 0) this._handleDeath(null);
      return;
    }

    if (canParry && this.state === 'PARRY' && this.parryWindow > 0) {
      this.parryCount++;
      this.parryCooldown = 0;
      this.parryPenaltyCount = 0;
      this.parryPenaltyTimer = 0;
      this.guardedThisParry = true;
      this.invulnTimer = 22;
      this.counterWindow = 48;
      this.plungeCooldown = 0;
      this.stamina = Math.min(this.maxStamina, this.stamina + 25);
      this.staminaExhausted = false;
      this.addGauge(25, this.equipStats.parryGaugeBonus);
      this.state = 'IDLE';
      this.vx = -knockDir * 1.4;

      Sound.parry();
      Effects.triggerHitStop(10, 5.5);
      Effects.triggerZoom(1.09, 13);
      Effects.triggerSlowMo(14, 0.3);
      Effects.triggerFlash(0.35, '#ffe877');

      const px = (this.x + ax) * 0.5;
      const py = this.y - 12;
      Effects.addShockwave(px, py, '#ffe055', 75, 3);
      Effects.spawnParticles(px, py, '#ffee77', 30, 5.2, 2, 0.08);
      for (let i = 0; i < 6; i++) Effects.addSparkLine(px, py, Math.random() * Math.PI * 2, 22, '#ffe877');
      Effects.spawnFloatingText(this.x, this.y - 26, 'JUST PARRY!', '#ffe055', 26);
      this._onTrainingEvent?.({ type: 'JUST_PARRY' });

      const prevPosture = boss?.getHudInfo?.().posture ?? boss?._posture ?? 0;
      const wasStaggered = boss ? BossUtil.isBossStaggered(boss) : true;
      if (onParryCallback) {
        onParryCallback();
      } else if (boss && boss.onParried) {
        boss.onParried(knockDir);
      }
      if (boss && this.equipStats.postureParryMult > 1 && !wasStaggered && !BossUtil.isBossStaggered(boss)) {
        const nextPosture = boss.getHudInfo?.().posture ?? boss._posture ?? 0;
        const gained = Math.max(0, nextPosture - prevPosture);
        const bonusBase = gained > 0 ? gained : boss.addPosture ? 0 : 45;
        const extraPosture = Math.round(bonusBase * (this.equipStats.postureParryMult - 1));
        if (extraPosture > 0) {
          BossUtil.applyPosture(boss, extraPosture, this);
        }
      }
      return;
    }

    const yellowReduced =
      canParry && !options?.purpleGuardBreak && this.equipStats.yellowDamageMult < 1 && rawDmg > 0;
    const baseEffDmg = yellowReduced
      ? Math.max(1, Math.round(rawDmg * this.equipStats.yellowDamageMult))
      : rawDmg;
    const takenMult = this.equipStats.damageTakenMult ?? 1;
    const effDmg =
      takenMult !== 1 && rawDmg > 0
        ? Math.max(1, Math.round(baseEffDmg * takenMult))
        : baseEffDmg;

    if (canParry && this.state === 'PARRY') {
      this.guardedThisParry = true;
      this._onTrainingEvent?.({ type: 'GUARD_EARLY' });
      const chip = Math.max(1, Math.round(effDmg * 0.25));
      this.hp = Math.max(0, this.hp - chip);
      if (yellowReduced) {
        Effects.spawnParticles(this.x, this.y - 10, '#8af8e8', 6, 2.4, 1.5);
      }
      if (options?.noKnockback) {
        this.invulnTimer = 14;
        Sound.guard();
        Effects.spawnParticles(this.x, this.y - 10, '#aaaaff', 8, 2.2, 1.5);
        Effects.spawnFloatingText(this.x, this.y - 24, `GUARD -${chip}`, '#aaccff', 17);
      } else {
        this.consumeStamina(36);

        if (this.stamina <= 0) {
          this.invulnTimer = 18;
          this.state = 'GUARD_BREAK';
          this.stateTimer = 0;
          this.vx = knockDir * 4.2;
          Sound.damage();
          Effects.triggerHitStop(7, 5);
          Effects.triggerFlash(0.28, '#ff5522');
          Effects.spawnParticles(this.x, this.y - 10, '#ff8844', 16, 3.5, 2);
          Effects.spawnFloatingText(this.x, this.y - 26, `GUARD BREAK! -${chip}`, '#ff6644', 24);
        } else {
          this.invulnTimer = 24;
          this.vx = knockDir * 3.4;
          Sound.guard();
          Effects.triggerHitStop(4, 2.5);
          Effects.spawnParticles(this.x, this.y - 10, '#aaaaff', 10, 2.8, 1.5);
          Effects.spawnFloatingText(this.x, this.y - 24, `GUARD -${chip}`, '#aaccff', 18);
        }
      }
    } else if (options?.noKnockback) {
      this.hp = Math.max(0, this.hp - effDmg);
      this.invulnTimer = 14;
      Sound.slimeSquish();
      Effects.triggerFlash(0.18, '#ff4444');
      Effects.spawnParticles(this.x, this.y - 10, yellowReduced ? '#8af8e8' : '#ff4444', 10, 2.8, 1.5);
      Effects.spawnFloatingText(this.x, this.y - 24, `-${effDmg}`, yellowReduced ? '#8af8e8' : '#ff6666', 19);
    } else {
      this.hp = Math.max(0, this.hp - effDmg);
      this.invulnTimer = 26;
      if (options?.stunFrames && options.stunFrames > 0) {
        this.state = 'GUARD_BREAK';
        this.guardBreakDuration = options.stunFrames;
      } else {
        this.state = 'HURT';
      }
      this.stateTimer = 0;
      this.vx = knockDir * (options?.knockSpeedX ?? (options?.stunFrames ? 2.4 : 4.5));
      this.vy = options?.knockSpeedY ?? (options?.stunFrames ? -0.8 : -2.6);
      if (!options?.stunFrames) this.grounded = false;
      if (effDmg > 0) {
        this.currentHitCombo = 0;
        Sound.damage();
        Effects.triggerHitStop(8, 5.5);
        Effects.triggerFlash(0.35, '#ff2222');
        Effects.spawnParticles(this.x, this.y - 10, '#ff4444', 18, 3.8, 2);
        if (yellowReduced) {
          Effects.spawnParticles(this.x, this.y - 10, '#8af8e8', 8, 2.8, 1.6);
        }
        Effects.spawnFloatingText(
          this.x,
          this.y - 24,
          yellowReduced ? `-${effDmg} (軽減)` : `-${effDmg}`,
          yellowReduced ? '#8af8e8' : '#ff5555',
          yellowReduced ? 22 : 24
        );
      } else {
        Sound.guard();
        Effects.triggerHitStop(6, 4.0);
        Effects.triggerFlash(0.24, '#ffe055');
        Effects.spawnParticles(this.x, this.y - 10, '#ffe055', 16, 4.2, 2);
        Effects.spawnFloatingText(this.x, this.y - 24, '吹飛!!', '#ffe055', 22);
      }
      if (!canParry) {
        this._onTrainingEvent?.({ type: 'HIT_UNPARRYABLE' });
      }
    }

    if (this.hp <= 0) {
      this._handleDeath(null);
    }
  },

  draw(ctx) {
    if (this.state === 'WIRE' && this.wireTarget) {
      ctx.strokeStyle = '#66ffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(this.x), Math.round(this.y - 12));
      ctx.lineTo(Math.round(this.wireTarget.x), Math.round(this.wireTarget.y));
      ctx.stroke();
    }
    for (const ai of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = ai.alpha * 0.55;
      ctx.fillStyle = '#44ddff';
      ctx.fillRect(Math.round(ai.x - 4), Math.round(ai.y - 17), 8, 17);
      ctx.restore();
    }
    if (this.equipStats.accessoryVisualStyle === 'cloak') {
      const statusOverride =
        this.counterWindow > 0
          ? '#ffe055'
          : this.quickChargeTimer > 0
            ? '#66eeff'
            : this.state === 'HEAL'
              ? '#55ff99'
              : this.reverseTimer > 0
                ? '#ff44cc'
                : this.slowTimer > 0
                  ? '#44ffaa'
                  : null;
      const scarfPrimary = statusOverride ?? this.equipStats.accessoryPrimaryColor;
      const scarfAccent = statusOverride ? undefined : this.equipStats.accessoryAccentColor;
      drawScarfRibbon(ctx, this.scarf, scarfPrimary, scarfAccent);
    } else if (this.equipStats.accessoryVisualStyle === 'abyss_cloak') {
      // Crisp integer pixel-art deep navy-indigo mantle with gold bottom hem (1:1 match to reference!)
      const primary =
        this.counterWindow > 0
          ? '#4a3d1a'
          : this.quickChargeTimer > 0
            ? '#163554'
            : this.state === 'HEAL'
              ? '#14382c'
              : this.equipStats.accessoryPrimaryColor;
      const trim =
        this.counterWindow > 0
          ? '#ffe055'
          : this.quickChargeTimer > 0
            ? '#66eeff'
            : this.state === 'HEAL'
              ? '#55ff99'
              : this.equipStats.accessoryAccentColor;
      const nodes = this.scarf;
      // Dark crisp outline pass first
      ctx.fillStyle = '#080a12';
      for (let i = 0; i < nodes.length; i++) {
        const x = Math.round(nodes[i].x);
        const y = Math.round(nodes[i].y);
        const h = Math.round(3 + i * 0.9);
        ctx.fillRect(x - 1, y - 1, 4, h + 2);
      }
      // Solid deep navy-indigo fill + fold shade + crisp gold bottom hem
      for (let i = 0; i < nodes.length; i++) {
        const x = Math.round(nodes[i].x);
        const y = Math.round(nodes[i].y);
        const h = Math.round(3 + i * 0.9);
        ctx.fillStyle = i % 3 === 1 ? '#181d3b' : i % 3 === 2 ? '#343e73' : primary;
        ctx.fillRect(x, y, 2, h);
        ctx.fillStyle = i >= nodes.length - 2 ? '#ffe073' : trim;
        ctx.fillRect(x, y + h - 1, 2, 1);
      }
    } else if (this.equipStats.accessoryVisualStyle === 'emblem' && this.state !== 'DEAD') {
      // Orbiting ancient rune stone tablet visibly hovering behind the player's shoulder
      drawFloatingRuneTablet(
        ctx,
        this.x,
        this.y,
        this.facing,
        performance.now(),
        this.equipStats.accessoryPrimaryColor,
        this.equipStats.accessoryAccentColor
      );
    } else if (this.equipStats.accessoryVisualStyle === 'slime_pet' && this.state !== 'DEAD') {
      // Grounded Chibi Slime companion trailing directly beneath the player on Const.GROUND_Y
      drawChibiSlime(
        ctx,
        this.petX,
        Const.GROUND_Y,
        this.petFacing,
        performance.now(),
        Math.abs(this.petVx) > 0.25,
        this.equipStats.accessoryPrimaryColor,
        this.equipStats.accessoryAccentColor
      );
    } else if (this.equipStats.accessoryVisualStyle === 'tail' && this.state !== 'DEAD') {
      drawTyrantTail(
        ctx,
        this.x,
        this.y,
        this.facing,
        performance.now(),
        this.state === 'RUN' || Math.abs(this.vx) > 0.35,
        this.equipStats.accessoryPrimaryColor,
        this.equipStats.accessoryAccentColor,
        this.equipStats.equippedBodyId,
        this.equipStats.equippedLegsId
      );
    } else if (this.equipStats.accessoryVisualStyle === 'elder_core' && this.state !== 'DEAD') {
      drawFloatingElderCore(
        ctx,
        this.x,
        this.y,
        this.facing,
        performance.now(),
        this.equipStats.accessoryPrimaryColor,
        this.equipStats.accessoryAccentColor
      );
    } else if (this.equipStats.accessoryVisualStyle === 'ashura_ring' && this.state !== 'DEAD') {
      drawFloatingAshuraRing(
        ctx,
        this.x,
        this.y,
        this.facing,
        performance.now(),
        this.equipStats.accessoryPrimaryColor,
        this.equipStats.accessoryAccentColor,
        this.equipStats.equippedBodyId,
        this.equipStats.equippedLegsId
      );
    }

    // Subtle emerald ward shimmer while Elder Core set lethal-survive bonus is ready (no ctx.filter)
    if (this.reviveAvailable && this.state !== 'DEAD') {
      const nowMs = performance.now();
      const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);
      const ax = Math.round(this.x);
      const ay = Math.round(this.y);
      ctx.save();
      ctx.globalAlpha = 0.1 + pulse * 0.1;
      ctx.fillStyle = '#50ffc4';
      ctx.fillRect(ax - 7, ay - 21, 14, 1);
      ctx.fillRect(ax - 8, ay - 14, 1, 6);
      ctx.fillRect(ax + 7, ay - 14, 1, 6);
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = pulse > 0.5 ? '#fff08c' : '#50ffc4';
      const orbitX = Math.round(ax + Math.cos(nowMs * 0.005) * 9);
      const orbitY = Math.round(ay - 11 + Math.sin(nowMs * 0.005) * 4);
      ctx.fillRect(orbitX, orbitY, 1, 1);
      ctx.restore();
    }

    // Draw player ranged magic projectiles fired by Elder Core staff
    for (const p of this.magicProjectiles) {
      const px0 = Math.round(p.x);
      const py0 = Math.round(p.y);
      const r0 = Math.round(p.r * 0.72);
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = p.color;
      ctx.fillRect(px0 - p.r, py0 - p.r, p.r * 2, p.r * 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#090a12';
      ctx.fillRect(px0 - r0 - 1, py0 - r0 - 1, (r0 + 1) * 2, (r0 + 1) * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(px0 - r0, py0 - r0, r0 * 2, r0 * 2);
      const cr = Math.max(2, Math.floor(r0 * 0.55));
      ctx.fillStyle = p.coreColor;
      ctx.fillRect(px0 - cr, py0 - cr, cr * 2, cr * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px0 - 1, py0 - 1, 2, 2);
      ctx.restore();
    }

    // Lightweight pure-pixel amber aura when Sandworm low-HP set bonus is active (no ctx.filter)
    if (this.isLowHpBonusActive()) {
      const nowMs = performance.now();
      const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.012);
      const ax = Math.round(this.x);
      const ay = Math.round(this.y);
      ctx.save();
      ctx.globalAlpha = 0.16 + pulse * 0.12;
      ctx.fillStyle = '#ff8822';
      ctx.fillRect(ax - 9, ay - 20, 18, 20);
      ctx.globalAlpha = 0.24 + pulse * 0.14;
      ctx.fillStyle = '#ffbb33';
      ctx.fillRect(ax - 7, ay - 18, 14, 17);
      // Ground heat ring
      ctx.globalAlpha = 0.35 + pulse * 0.2;
      ctx.fillStyle = '#ffaa44';
      ctx.fillRect(ax - 10, ay - 2, 20, 2);
      // Rising amber ember wisps
      for (let i = 0; i < 5; i++) {
        const life = ((nowMs * 0.0022 + i * 0.23) % 1);
        const ex = Math.round(ax + Math.sin(i * 2.1 + nowMs * 0.004) * 8);
        const ey = Math.round(ay - 2 - life * 24);
        ctx.globalAlpha = (1 - life) * 0.85;
        ctx.fillStyle = i % 2 === 0 ? '#ffbb33' : '#ff6611';
        ctx.fillRect(ex, ey, i % 3 === 0 ? 2 : 1, 2);
      }
      ctx.restore();
    }

    if (this.state === 'CHARGE') {
      const wp = this.equipStats.weaponPalette;
      const col = this.chargeLevel === 3 ? wp.charge3 : this.chargeLevel === 2 ? wp.charge2 : wp.charge1;
      ctx.save();
      ctx.globalAlpha = this.chargeLevel === 3 ? 0.55 : 0.32;
      ctx.strokeStyle = col;
      ctx.lineWidth = this.chargeLevel === 3 ? 2 : 1;
      const rad = 11 + Math.sin(performance.now() * 0.03) * 2;
      ctx.beginPath();
      ctx.arc(Math.round(this.x), Math.round(this.y - 10), rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#090b12';
      ctx.fillRect(Math.round(this.x - 12), Math.round(this.y + 3), 24, 3);
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(this.x - 11), Math.round(this.y + 4), Math.round(22 * Math.min(1, this.chargeTime / 45)), 1);
      ctx.restore();
    }

    if (!this.spriteSet) {
      this.applyEquipmentStats(this.equipStats);
    }
    const sp = this.spriteSet!;
    let spr = sp.idle;
    if (this.state === 'RUN' || this.state === 'HEAL') {
      const runFrames = [sp.run1, sp.run2, sp.run3, sp.run4];
      spr = runFrames[Math.floor(performance.now() / 95) % 4];
    }
    else if (this.state === 'JUMP' || this.state === 'WIRE') spr = sp.jump;
    else if (this.state === 'PARRY' || this.state === 'CHARGE') spr = sp.parry;
    else if (this.state === 'ATTACK') spr = this.attackType === 'PLUNGE' ? sp.plunge : sp.attack;

    ctx.save();
    if (this.state !== 'DEAD' && this.state !== 'ENGULFED' && this.invulnTimer > 0 && Math.floor(this.invulnTimer / 3) % 2 === 0 && this.state !== 'DASH') {
      ctx.globalAlpha = 0.45;
    }
    if (this.state === 'DEAD') {
      ctx.filter = 'brightness(0.65) saturate(0.6)';
    } else if (this.state === 'ENGULFED') {
      if (this.engulfMode === 'ASHURA_BIND') {
        ctx.filter = this.chargePeakFlash > 0 ? 'brightness(1.5)' : 'brightness(0.95) contrast(1.08)';
      } else if (this.engulfMode === 'VINE_DRAIN') {
        ctx.filter = this.chargePeakFlash > 0 ? 'brightness(1.5)' : 'brightness(0.9) saturate(1.1)';
      } else {
        ctx.globalAlpha = 0.72;
        ctx.filter = 'hue-rotate(85deg) saturate(1.25)';
      }
    } else if (this.state === 'GUARD_BREAK') {
      ctx.filter = 'brightness(0.75) sepia(1) hue-rotate(-30deg)';
    } else if (this.state === 'HEAL' || this.chargePeakFlash > 0 || (this.state === 'PARRY' && this.parryWindow > 0)) {
      ctx.filter = 'brightness(1.5)';
    }

    const jitterX =
      this.state === 'CHARGE' && this.chargeLevel === 3
        ? (Math.random() - 0.5) * 1.6
        : this.state === 'ENGULFED'
          ? Math.sin(performance.now() * 0.05) * 1.5
          : 0;
    ctx.translate(Math.round(this.x + jitterX), Math.round(this.y));
    ctx.scale(this.facing, 1);

    const spinOffsetY = sp.anchorY - 12;
    if (this.state === 'DEAD') {
      if (this.grounded) {
        ctx.translate(0, -4);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(sp.idle, -sp.anchorX, -sp.anchorY);
      } else {
        ctx.translate(0, -9);
        ctx.rotate(-0.65);
        ctx.drawImage(sp.jump, -sp.anchorX, -spinOffsetY);
      }
    } else if (this.state === 'DASH' && this.stateTimer < 12) {
      ctx.translate(0, -8);
      ctx.rotate((this.stateTimer / 12) * Math.PI * 2);
      ctx.drawImage(sp.jump, -sp.anchorX, -spinOffsetY);
    } else {
      ctx.drawImage(spr, -sp.anchorX, -sp.anchorY);
    }
    ctx.restore();

    if (this.state === 'ENGULFED') {
      if (this.engulfMode === 'VINE_DRAIN') {
        const px = Math.round(this.x);
        const py = Math.round(this.y - 10);
        ctx.save();
        for (let k = -1; k <= 1; k++) {
          ctx.fillStyle = '#080a12';
          ctx.fillRect(px - 8, py + k * 5 - 2, 16, 4);
          ctx.fillStyle = k === 0 ? '#287a4e' : '#1d5c3a';
          ctx.fillRect(px - 7, py + k * 5 - 1, 14, 2);
          ctx.fillStyle = '#ff4488';
          ctx.fillRect(px + (k % 2 === 0 ? -5 : 3), py + k * 5 - 1, 2, 2);
        }
        ctx.restore();
      }
      const ratio = Math.min(1, this.engulfStruggle / Math.max(1, this.engulfStruggleMax));
      const bx = Math.round(this.x - 16);
      const barOffY =
        this.equipStats.equippedBodyId === 'ashura_body' || this.equipStats.equippedLegsId === 'ashura_legs'
          ? 32
          : 26;
      const by = Math.round(this.y - barOffY);
      ctx.save();
      ctx.fillStyle = '#091210';
      ctx.fillRect(bx - 1, by - 1, 34, 6);
      ctx.fillStyle = '#244434';
      ctx.fillRect(bx, by, 32, 4);
      ctx.fillStyle = '#ffe055';
      ctx.fillRect(bx, by, Math.round(32 * ratio), 4);
      ctx.restore();
    }

    if (this.reverseTimer > 0 && this.state !== 'DEAD') {
      const px = Math.round(this.x);
      const py = Math.round(this.y - 28 + Math.sin(performance.now() * 0.014) * 2);
      const pulse = Math.sin(performance.now() * 0.022);
      const warnFade = this.reverseTimer < 60 ? (Math.floor(this.reverseTimer / 6) % 2 === 0 ? 0.95 : 0.45) : 0.95;
      ctx.save();
      ctx.globalAlpha = warnFade;
      ctx.strokeStyle = '#ff44aa';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 5 + pulse * 1.1, 0, Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#ffd2f0';
      ctx.beginPath();
      ctx.arc(px, py, 3, Math.PI, Math.PI * 2.25);
      ctx.stroke();
      ctx.fillStyle = '#ffdd66';
      ctx.fillRect(px - 6, py - 1, 2, 2);
      ctx.fillRect(px + 4, py - 1, 2, 2);
      ctx.restore();
    }
  },
};
