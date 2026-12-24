import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import {
  BossEntity,
  GameState,
  HitTarget,
  MovieFlags,
  PlayerInterface,
  TelegraphTone,
  WireTarget,
} from '../types';
import { BossUtil } from './baseBoss';

export type AutomatonRule =
  | 'IDLE'
  | 'YELLOW_DRILL'
  | 'MIXED_DRILL'
  | 'YELLOW_POSTURE_DRILL'
  | 'SANDBOX_YELLOW'
  | 'SANDBOX_MIXED'
  | 'SANDBOX_SPARRING';

type AutomatonAttackKind =
  | 'YELLOW_SLASH'
  | 'YELLOW_DOUBLE'
  | 'RED_SMASH'
  | 'PURPLE_BURST'
  | 'ENERGY_ORB';

interface EnergyOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  reflected: boolean;
  life: number;
}

interface AutomatonSprites {
  torso: HTMLCanvasElement;
  head: HTMLCanvasElement;
  pauldron: HTMLCanvasElement;
  armSword: HTMLCanvasElement;
  greaves: HTMLCanvasElement;
  gearHalo: HTMLCanvasElement;
  instructor: HTMLCanvasElement;
}

let cachedSprites: AutomatonSprites | null = null;

function ensureSprites(): AutomatonSprites {
  if (cachedSprites) return cachedSprites;

  const ironShades = [
    [18, 22, 34],
    [34, 42, 62],
    [60, 74, 104],
    [102, 122, 160],
  ];
  const brassShades = [
    [94, 66, 24],
    [146, 108, 38],
    [206, 160, 58],
    [252, 222, 118],
  ];
  const glowCol = [78, 224, 255];
  const brightCol = [228, 254, 255];

  const torso = PixelArt.buildPart(
    54,
    58,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y < 6 || y > 52) return null;
      const hw = y < 28 ? 22 - (y - 6) * 0.14 : 19 - (y - 28) * 0.28;
      if (Math.abs(cx) > hw) return null;
      const coreDist = Math.hypot(cx, y - 24);
      if (coreDist < 6.5) return { type: 'GLOW', bright: coreDist < 3.2 };
      if (coreDist < 9.5) return { type: 'GOLD', shade: 0.9 - Math.abs(cx) / 25 };
      if (y <= 11 || (y >= 42 && y <= 46)) return { type: 'GOLD', shade: 0.82 - Math.abs(cx) / 40 };
      return { shade: 0.9 - Math.abs(cx) / 36 - (y - 6) / 72 };
    },
    { shades: ironShades, altShades: brassShades, glowCol, brightCol }
  );

  const head = PixelArt.buildPart(
    34,
    34,
    (x, y, w) => {
      const cx = x - w / 2;
      // Overhead wire crystal crest
      if (y >= 2 && y <= 10 && Math.abs(cx) <= Math.max(1, (y - 2) * 0.48)) {
        return { type: 'GLOW', bright: y >= 4 && y <= 8 && Math.abs(cx) <= 2 };
      }
      if (y >= 10 && y <= 30) {
        const hw = y < 20 ? 12 : 12 - (y - 20) * 0.35;
        if (Math.abs(cx) <= hw) {
          if (y >= 16 && y <= 19 && Math.abs(cx) <= 7) return { type: 'GLOW', bright: Math.abs(cx) <= 3 };
          if (y >= 11 && y <= 13) return { type: 'GOLD', shade: 0.85 };
          return { shade: 0.9 - Math.abs(cx) / 22 - (y - 10) / 38 };
        }
      }
      return null;
    },
    { shades: ironShades, altShades: brassShades, glowCol, brightCol }
  );

  const pauldron = PixelArt.buildPart(
    28,
    26,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y < 3 || y > 22) return null;
      const hw = 12 - Math.max(0, y - 12) * 0.45;
      if (Math.abs(cx) > hw) return null;
      if (y >= 17 && y <= 20) return { type: 'GOLD', shade: 0.86 };
      return { shade: 0.92 - Math.abs(cx) / 20 - y / 38 };
    },
    { shades: ironShades, altShades: brassShades, glowCol, brightCol }
  );

  const armSword = PixelArt.buildPart(
    74,
    22,
    (x, y, h) => {
      const cy = y - h / 2;
      // Brass gauntlet + long training greatsword
      if (x >= 4 && x <= 18 && Math.abs(cy) <= 6) {
        return { shade: 0.85 - Math.abs(cy) / 10 };
      }
      if (x >= 18 && x <= 22 && Math.abs(cy) <= 8) {
        return { type: 'GOLD', shade: 0.9 - Math.abs(cy) / 12 };
      }
      if (x > 22 && x <= 68) {
        const taper = x > 56 ? Math.max(0.5, 3.6 - (x - 56) * 0.28) : 3.6;
        if (Math.abs(cy) <= taper) {
          if (Math.abs(cy) <= 1.1 && x < 54) return { type: 'GLOW', bright: false };
          return { shade: cy < 0 ? 0.95 : 0.45 };
        }
      }
      return null;
    },
    { shades: ironShades, altShades: brassShades, glowCol, brightCol }
  );

  const greaves = PixelArt.buildPart(
    24,
    30,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y < 2 || y > 27) return null;
      const hw = y > 22 ? 8 : 6;
      if (Math.abs(cx) > hw) return null;
      if (y >= 9 && y <= 11) return { type: 'GOLD', shade: 0.84 };
      return { shade: 0.85 - Math.abs(cx) / 14 - y / 44 };
    },
    { shades: ironShades, altShades: brassShades, glowCol, brightCol }
  );

  const gearHalo = PixelArt.buildPart(
    52,
    52,
    (x, y, w, h) => {
      const cx = x - w / 2;
      const cy = y - h / 2;
      const r = Math.hypot(cx, cy);
      const ang = Math.atan2(cy, cx);
      const tooth = Math.cos(ang * 8) > 0.35 && r >= 18 && r <= 23;
      const ring = r >= 13 && r <= 18;
      if (tooth || ring) {
        return { type: 'GOLD', shade: 0.78 - cy / 60 };
      }
      return null;
    },
    { shades: ironShades, altShades: brassShades, glowCol, brightCol, noOutline: true }
  );

  const instructor = PixelArt.createSprite(
    [
      '......KKKK........',
      '.....KGGGGK.......',
      '....KGMMMMGK......',
      '....KMKKKEEK......',
      '....KDDDDDDK......',
      '...KGGDDDDMMK.....',
      '..KBBKMMMMMMMK....',
      '..KBBKMMLLMMMK....',
      '..KBBKDDDDDDDK....',
      '..KBBKGGGGGGGK....',
      '..KBBKMMMMMMMK....',
      '.....KDDKKKDDK....',
      '.....KDDK.KDDK....',
      '.....KDDK.KDDK....',
      '.....KMMK.KMMK....',
      '.....KDDK.KDDK....',
      '....KDDDK.KDDDK...',
      '....KKKKK.KKKKK...',
    ],
    {
      K: '#090b12',
      D: '#1e2740',
      M: '#364d7a',
      L: '#6e94d9',
      E: '#ffe078',
      G: '#e8b84b',
      B: '#285296',
    }
  );

  cachedSprites = {
    torso,
    head,
    pauldron,
    armSword,
    greaves,
    gearHalo,
    instructor,
  };
  return cachedSprites;
}

export interface TrainingAutomatonCallbacks {
  onParried?: () => void;
  onAttackAvoided?: (tone: 'RED' | 'PURPLE', usedEvade: boolean) => void;
  onStaggered?: () => void;
}

export const TrainingAutomaton: BossEntity & {
  x: number;
  y: number;
  facing: number;
  stateTimer: number;
  _posture: number;
  _maxPosture: number;
  _postureDelay: number;
  _postureDelayTarget: number;
  _fatalTaken: boolean;
  rule: AutomatonRule;
  attackKind: AutomatonAttackKind;
  cooldown: number;
  flash: number;
  gearAngle: number;
  breathPhase: number;
  swingAngle: number;
  attackLandedThisSwing: boolean;
  playerEvadedThisSwing: boolean;
  mixedToggle: number;
  comboLeft: number;
  orbs: EnergyOrb[];
  callbacks: TrainingAutomatonCallbacks;
  setRule(rule: AutomatonRule): void;
  setTrainingCallbacks(cbs: TrainingAutomatonCallbacks): void;
  chooseNextAttack(absDist: number): void;
  checkMeleeHit(player: PlayerInterface): void;
  drawInstructor(ctx: CanvasRenderingContext2D, alert: boolean): void;
} = {
  id: 'automaton',
  name: '訓練用カラクリ兵器 試作零号',
  subName: 'VANGUARD TRAINING AUTOMATON',
  stageTheme: 'vanguard_outpost',
  phase2Label: '実戦模擬稼働',
  desc: '討伐団の鍛冶師が巨像戦を想定して組み上げた対人模擬カラクリ。',
  color: '#e8b84b',
  p2Color: '#44ddff',
  maxHp: 2400,
  hp: 2400,
  delayedHp: 2400,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  _posture: 0,
  _maxPosture: 100,
  _postureDelay: 0,
  _postureDelayTarget: 220,
  _fatalTaken: false,

  x: 610,
  y: Const.GROUND_Y,
  facing: -1,
  rule: 'IDLE',
  attackKind: 'YELLOW_SLASH',
  cooldown: 45,
  flash: 0,
  gearAngle: 0,
  swingAngle: -0.45,
  attackLandedThisSwing: false,
  playerEvadedThisSwing: false,
  mixedToggle: 0,
  comboLeft: 0,
  orbs: [],
  callbacks: {},

  setRule(rule: AutomatonRule) {
    if (this.rule === rule) return;
    this.rule = rule;
    this.cooldown = rule === 'IDLE' ? 9999 : 34;
    if (this.state !== 'STAGGER' && this.state !== 'REPAIRING') {
      this.state = 'IDLE';
      this.stateTimer = 0;
    }
    this.orbs = [];
  },

  setTrainingCallbacks(cbs: TrainingAutomatonCallbacks) {
    this.callbacks = cbs;
  },

  reset() {
    ensureSprites();
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.x = 610;
    this.y = Const.GROUND_Y;
    this.facing = -1;
    this.cooldown = 42;
    this.flash = 0;
    this.gearAngle = 0;
    this.breathPhase = 0;
    this.swingAngle = -0.45;
    this.attackLandedThisSwing = false;
    this.playerEvadedThisSwing = false;
    this.mixedToggle = 0;
    this.comboLeft = 0;
    this.orbs = [];
    this._posture = 0;
    this._maxPosture = 100;
    this._postureDelay = 0;
    this._fatalTaken = false;
  },

  updateMovie() {
    return true;
  },

  isDead() {
    return false;
  },

  isDeathDone() {
    return false;
  },

  getFocusX() {
    return this.x;
  },

  getHudInfo() {
    const modeTitle =
      this.rule === 'IDLE'
        ? '[待機演習]'
        : this.rule === 'YELLOW_DRILL' || this.rule === 'SANDBOX_YELLOW'
          ? '[黄閃光・パリィ特訓]'
          : this.rule === 'MIXED_DRILL'
            ? '[赤・紫閃光 見極め]'
            : this.rule === 'YELLOW_POSTURE_DRILL'
              ? '[体幹ブレイク演習]'
              : this.rule === 'SANDBOX_MIXED'
                ? '[三色予兆ミックス]'
                : '[模擬実戦AI]';
    return {
      name: this.name,
      p2Title: modeTitle,
      hp: this.hp,
      delayedHp: this.delayedHp,
      maxHp: this.maxHp,
      phase: 1,
      posture: this._posture,
      maxPosture: this._maxPosture,
    };
  },

  getWireTargets(): WireTarget[] {
    const crownY = this.state === 'STAGGER' ? this.y - 46 : this.y - 68;
    return [{ x: this.x, y: crownY, type: 'BOSS_CROWN' }];
  },

  getHitTargets(): HitTarget[] {
    const crouch = this.state === 'STAGGER' ? 18 : 0;
    return [
      { id: 'BODY', x: this.x, y: this.y - 30 + crouch * 0.5, r: 22, mult: 1.0, crit: false, postureMult: 1.0 },
      { id: 'HEAD', x: this.x, y: this.y - 60 + crouch, r: 14, mult: 1.35, crit: true, postureMult: 1.25 },
    ];
  },

  onHit(dmg, hitX, hitY, isCrit, label) {
    if (this.flash !== undefined) this.flash = 6;
    const mult = this.state === 'STAGGER' ? 1.5 : 1.0;
    const actual = Math.max(1, Math.round(dmg * mult));
    this.hp = Math.max(1, this.hp - actual);
    Sound.hit(isCrit || this.state === 'STAGGER');
    Effects.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#66ddff', isCrit ? 12 : 7, 3.0, 2);
    Effects.spawnFloatingText(
      hitX,
      hitY - 14,
      label || (isCrit ? `${actual}!` : `${actual}`),
      isCrit ? '#ffe066' : '#ffffff',
      isCrit ? 22 : 17
    );

    if (this.hp <= 1 && this.state !== 'REPAIRING' && this.state !== 'STAGGER') {
      this.state = 'REPAIRING';
      this.stateTimer = 0;
      Sound.magicCast();
      Effects.addShockwave(this.x, this.y - 32, '#44ddff', 68, 2);
      Effects.spawnFloatingText(this.x, this.y - 78, 'HP自動修復開始…', '#66eeff', 18);
    }
  },

  isFatalReady() {
    return this.state === 'STAGGER' && !this._fatalTaken;
  },

  getFatalPos() {
    return { x: this.x, y: this.y - 32 };
  },

  addPosture(amount: number) {
    if (this.state === 'STAGGER' || this.state === 'REPAIRING' || amount <= 0) return;
    this._postureDelay = this._postureDelayTarget;
    this._posture = Math.min(this._maxPosture, this._posture + amount);
    if (this._posture >= this._maxPosture) {
      this._posture = 0;
      this._fatalTaken = false;
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.comboLeft = 0;
      this.orbs = [];
      Sound.bossSlam();
      Effects.triggerHitStop(8, 6);
      Effects.addShockwave(this.x, this.y - 32, '#ffe055', 95, 3);
      Effects.spawnFloatingText(this.x, this.y - 78, 'STANCE BROKEN!! 致命チャンス！', '#ffe055', 24);
      this.callbacks.onStaggered?.();
    }
  },

  updatePosture(dt: number) {
    if (this.state !== 'STAGGER' && this.state !== 'REPAIRING') {
      this._fatalTaken = false;
      if (this._postureDelay > 0) this._postureDelay -= dt;
      else if (this._posture > 0) this._posture = Math.max(0, this._posture - 0.14 * dt);
    }
  },

  onParried(knockDir) {
    if (this.state === 'STAGGER') return;
    this.stateTimer = 0;
    this.comboLeft = 0;
    this.state = 'PARRIED_STUN';
    this.x = Math.max(160, Math.min(Const.WORLD_W - 100, this.x + knockDir * 12));
    this.callbacks.onParried?.();
  },

  onFatalHit(totalDmg) {
    this.state = 'STAGGER';
    this.stateTimer = this.rule === 'YELLOW_POSTURE_DRILL' ? 270 : 175;
    this._posture = 0;
    this._fatalTaken = true;
    Effects.spawnFloatingText(this.x, this.y - 84, `FATAL ${totalDmg}!!`, '#ffbb33', 24);
  },

  getStaggerRatio() {
    if (this.state !== 'STAGGER') return 0;
    const dur = this.rule === 'YELLOW_POSTURE_DRILL' ? 320 : 195;
    return Math.max(0, Math.min(1, (dur - (this.stateTimer ?? 0)) / dur));
  },

  update(dt: number, player: PlayerInterface) {
    ensureSprites();
    this.breathPhase += 0.045 * dt;
    this.gearAngle += (this.state === 'STAGGER' ? 0.01 : 0.045) * dt;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);
    this.delayedHp = BossUtil.lerp(this.delayedHp, this.hp, 0.08 * dt);

    // Update ranged energy orbs (used in SANDBOX_SPARRING)
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (!o) continue;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.life += dt;
      if (!o.reflected && Math.hypot(player.x - o.x, player.y - 10 - o.y) <= o.r + 11) {
        const knock = player.x < o.x ? -1 : 1;
        player.receiveAttack(10, knock, o.x, o.y, true, this, () => {
          o.reflected = true;
          const dx = this.x - o.x;
          const dy = this.y - 36 - o.y;
          const d = Math.hypot(dx, dy) || 1;
          o.vx = (dx / d) * 6.8;
          o.vy = (dy / d) * 6.8;
          this.callbacks.onParried?.();
          Effects.spawnFloatingText(o.x, o.y - 18, '魔導弾反射!!', '#ffe066', 20);
        });
        if (!o.reflected) {
          this.orbs.splice(i, 1);
          continue;
        }
      } else if (o.reflected && Math.hypot(this.x - o.x, this.y - 36 - o.y) <= 26) {
        this.onHit(160, o.x, o.y, true, '反射 160!');
        BossUtil.applyPosture(this, 36, player);
        if (this.orbs.length === 0) break;
        this.orbs.splice(i, 1);
        continue;
      }
      if (o.life > 180 || o.x < 20 || o.x > Const.WORLD_W - 20) {
        this.orbs.splice(i, 1);
      }
    }

    if (this.state === 'REPAIRING') {
      this.stateTimer += dt;
      if (Math.random() < 0.45) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 28, this.y - 30, '#66eeff', 1, 2.2, 2);
      }
      if (this.stateTimer >= 34) {
        this.hp = this.maxHp;
        this.delayedHp = this.maxHp;
        this.state = 'IDLE';
        this.stateTimer = 0;
        Sound.confirm();
        Effects.addShockwave(this.x, this.y - 32, '#55ff99', 54, 2);
        Effects.spawnFloatingText(this.x, this.y - 76, '自動修復完了', '#55ff99', 18);
      }
      return;
    }

    if (this.state === 'STAGGER') {
      this.stateTimer += dt;
      this.swingAngle = BossUtil.lerp(this.swingAngle, 0.9, 0.12 * dt);
      const dur = this.rule === 'YELLOW_POSTURE_DRILL' ? 320 : 195;
      if (this.stateTimer >= dur) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this._posture = 0;
        this._fatalTaken = false;
        this.cooldown = 36;
      }
      return;
    }

    if (this.state === 'PARRIED_STUN') {
      this.stateTimer += dt;
      this.swingAngle = BossUtil.lerp(this.swingAngle, -1.25, 0.2 * dt);
      if (this.stateTimer >= 32) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this.cooldown = 38;
      }
      return;
    }

    const dxToPlayer = player.x - this.x;
    const absDist = Math.abs(dxToPlayer);

    if (this.state === 'IDLE') {
      this.facing = dxToPlayer >= 0 ? 1 : -1;
      this.swingAngle = BossUtil.lerp(this.swingAngle, -0.45, 0.12 * dt);

      if (this.rule === 'IDLE') {
        // Gentle anchor spacing if player pushes very far
        if (absDist > 260) {
          this.x = BossUtil.lerp(this.x, 600, 0.03 * dt);
        }
        return;
      }

      // Close into comfortable training range smoothly
      const idealDist =
        this.rule === 'SANDBOX_SPARRING' && absDist > 220
          ? 220
          : this.rule === 'YELLOW_POSTURE_DRILL'
            ? 66
            : 88;
      if (absDist > idealDist + 8 && this.attackKind !== 'ENERGY_ORB') {
        this.x += Math.sign(dxToPlayer) * 1.9 * dt;
      } else if (absDist < 42) {
        this.x -= Math.sign(dxToPlayer || 1) * 1.1 * dt;
      }
      this.x = Math.max(190, Math.min(Const.WORLD_W - 110, this.x));

      this.cooldown -= dt;
      if (this.cooldown <= 0) {
        this.chooseNextAttack(absDist);
      }
      return;
    }

    if (this.state === 'WINDUP') {
      this.stateTimer += dt;
      if (this.stateTimer < 14) {
        this.facing = player.x >= this.x ? 1 : -1;
      }
      const windupDur =
        this.attackKind === 'RED_SMASH' || this.attackKind === 'PURPLE_BURST'
          ? 42
          : this.attackKind === 'ENERGY_ORB'
            ? 36
            : 34;

      if (this.attackKind === 'PURPLE_BURST') {
        this.swingAngle = BossUtil.lerp(this.swingAngle, -0.15, 0.16 * dt);
      } else {
        this.swingAngle = BossUtil.lerp(this.swingAngle, -1.68, 0.18 * dt);
      }

      if (this.stateTimer === 1 || Math.floor(this.stateTimer) === 2) {
        Sound.bossWarn(this.attackKind === 'RED_SMASH' || this.attackKind === 'PURPLE_BURST');
      }

      if (this.stateTimer >= windupDur) {
        this.state = 'ATTACK';
        this.stateTimer = 0;
        this.attackLandedThisSwing = false;
        this.playerEvadedThisSwing = false;
        if (this.attackKind === 'ENERGY_ORB') {
          Sound.magicCast();
          const ox = this.x + this.facing * 24;
          const oy = this.y - 36;
          this.orbs.push({
            x: ox,
            y: oy,
            vx: this.facing * 4.2,
            vy: 0,
            r: 8,
            reflected: false,
            life: 0,
          });
        } else {
          Sound.swordSwing();
        }
      }
      return;
    }

    if (this.state === 'ATTACK') {
      this.stateTimer += dt;
      if (player.state === 'DASH' || player.state === 'WIRE') {
        this.playerEvadedThisSwing = true;
      }

      const activeDur = this.attackKind === 'RED_SMASH' || this.attackKind === 'PURPLE_BURST' ? 14 : 11;
      if (this.attackKind === 'PURPLE_BURST') {
        this.swingAngle = BossUtil.lerp(this.swingAngle, 0.1, 0.35 * dt);
      } else if (this.attackKind !== 'ENERGY_ORB') {
        this.swingAngle = BossUtil.lerp(this.swingAngle, 0.72, 0.38 * dt);
      }

      if (this.attackKind !== 'ENERGY_ORB' && this.stateTimer >= 2 && this.stateTimer <= activeDur - 2 && !this.attackLandedThisSwing) {
        this.checkMeleeHit(player);
      }

      if (this.stateTimer >= activeDur) {
        if (this.attackKind === 'RED_SMASH' && !this.attackLandedThisSwing) {
          this.callbacks.onAttackAvoided?.('RED', this.playerEvadedThisSwing);
        } else if (this.attackKind === 'PURPLE_BURST' && !this.attackLandedThisSwing) {
          this.callbacks.onAttackAvoided?.('PURPLE', this.playerEvadedThisSwing);
        }

        if (this.attackKind === 'YELLOW_DOUBLE' && this.comboLeft > 0) {
          this.comboLeft--;
          this.state = 'WINDUP';
          this.stateTimer = 8;
        } else {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
      return;
    }

    if (this.state === 'RECOVER') {
      this.stateTimer += dt;
      this.swingAngle = BossUtil.lerp(this.swingAngle, -0.45, 0.14 * dt);
      if (this.stateTimer >= 24) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this.cooldown =
          this.rule === 'YELLOW_DRILL' || this.rule === 'MIXED_DRILL'
            ? 46
            : this.rule === 'SANDBOX_SPARRING'
              ? 48
              : 58;
      }
    }
  },

  chooseNextAttack(absDist: number) {
    this.state = 'WINDUP';
    this.stateTimer = 0;
    this.comboLeft = 0;

    if (this.rule === 'YELLOW_DRILL' || this.rule === 'YELLOW_POSTURE_DRILL') {
      this.attackKind = 'YELLOW_SLASH';
      return;
    }
    if (this.rule === 'SANDBOX_YELLOW') {
      this.mixedToggle = (this.mixedToggle + 1) % 3;
      this.attackKind = this.mixedToggle === 2 ? 'YELLOW_DOUBLE' : 'YELLOW_SLASH';
      if (this.attackKind === 'YELLOW_DOUBLE') this.comboLeft = 1;
      return;
    }
    if (this.rule === 'MIXED_DRILL') {
      this.mixedToggle = (this.mixedToggle + 1) % 2;
      this.attackKind = this.mixedToggle === 0 ? 'RED_SMASH' : 'PURPLE_BURST';
      return;
    }
    if (this.rule === 'SANDBOX_MIXED') {
      this.mixedToggle = (this.mixedToggle + 1) % 3;
      this.attackKind =
        this.mixedToggle === 0 ? 'YELLOW_SLASH' : this.mixedToggle === 1 ? 'RED_SMASH' : 'PURPLE_BURST';
      return;
    }

    // SANDBOX_SPARRING
    if (absDist > 185) {
      this.attackKind = 'ENERGY_ORB';
      return;
    }
    const cycle: AutomatonAttackKind[] = ['YELLOW_SLASH', 'RED_SMASH', 'YELLOW_DOUBLE', 'PURPLE_BURST'];
    this.attackKind = cycle[this.mixedToggle % cycle.length];
    this.mixedToggle++;
    if (this.attackKind === 'YELLOW_DOUBLE') this.comboLeft = 1;
  },

  checkMeleeHit(player: PlayerInterface) {
    const reachX = this.attackKind === 'PURPLE_BURST' ? 88 : 84;
    const minX = this.facing > 0 ? this.x - 10 : this.x - reachX;
    const maxX = this.facing > 0 ? this.x + reachX : this.x + 10;
    const hitYMin = this.y - 62;

    if (player.x >= minX && player.x <= maxX && player.y >= hitYMin) {
      const knock = player.x < this.x ? -1 : 1;
      if (this.attackKind === 'YELLOW_SLASH' || this.attackKind === 'YELLOW_DOUBLE') {
        const prevParryCount = player.state === 'PARRY' ? 1 : 0;
        const wasWindow = (player.parryWindow ?? 0) > 0;
        player.receiveAttack(12, knock, this.x + this.facing * 26, this.y - 26, true, this, () => {
          Effects.addShockwave(this.x, this.y - 30, '#ffe055', 56, 2);
          BossUtil.applyPosture(this, 36, player);
          if (this.state !== 'STAGGER') {
            this.onParried?.(knock);
          }
        });
        if (prevParryCount === 0 || !wasWindow) {
          this.attackLandedThisSwing = true;
        }
      } else if (this.attackKind === 'RED_SMASH') {
        if (player.invulnTimer > 0) {
          this.playerEvadedThisSwing = true;
          player.receiveAttack(18, knock, this.x + this.facing * 32, this.y - 22, false, this);
        } else {
          this.attackLandedThisSwing = true;
          player.receiveAttack(18, knock, this.x + this.facing * 32, this.y - 22, false, this);
        }
      } else if (this.attackKind === 'PURPLE_BURST') {
        if (player.invulnTimer > 0) {
          this.playerEvadedThisSwing = true;
          player.receiveAttack(14, knock, this.x + this.facing * 32, this.y - 24, false, this, null, {
            purpleGuardBreak: true,
            stunFrames: 30,
          });
        } else {
          this.attackLandedThisSwing = true;
          player.receiveAttack(14, knock, this.x + this.facing * 32, this.y - 24, false, this, null, {
            purpleGuardBreak: true,
            stunFrames: 30,
          });
        }
      }
    }
  },

  drawInstructor(ctx: CanvasRenderingContext2D, alert: boolean) {
    const sp = ensureSprites();
    const ix = 178;
    const iy = Const.GROUND_Y;
    const bob = Math.round(Math.sin(performance.now() * 0.004) * 1);

    ctx.save();
    // Subtle ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(ix - 8, iy - 1, 16, 2);

    // Flagstone pedestal & banner behind instructor
    ctx.fillStyle = '#d4a23c';
    ctx.fillRect(ix - 18, iy - 46, 2, 46);
    const wave = Math.floor(performance.now() / 240) % 2;
    ctx.fillStyle = '#c48322';
    ctx.fillRect(ix - 16, iy - 45, 11 + wave, 8);
    ctx.fillStyle = '#ffe580';
    ctx.fillRect(ix - 16, iy - 43, 9 + wave, 3);

    // Instructor knight pixel sprite
    ctx.drawImage(sp.instructor, ix - Math.floor(sp.instructor.width / 2), iy - sp.instructor.height + bob);

    // Crisp pixel speech cue above instructor
    const cueY = iy - sp.instructor.height - 10 + bob;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(ix - 7, cueY - 5, 14, 9);
    ctx.strokeStyle = alert ? '#ff6644' : '#e8b84b';
    ctx.lineWidth = 1;
    ctx.strokeRect(ix - 6.5, cueY - 4.5, 13, 8);
    ctx.fillStyle = alert ? '#ff8866' : '#ffe078';
    if (alert) {
      ctx.fillRect(ix - 1, cueY - 3, 2, 3);
      ctx.fillRect(ix - 1, cueY + 1, 2, 1);
    } else {
      ctx.fillRect(ix - 4, cueY - 1, 2, 2);
      ctx.fillRect(ix - 1, cueY - 1, 2, 2);
      ctx.fillRect(ix + 2, cueY - 1, 2, 2);
    }
    ctx.restore();
  },

  draw(ctx: CanvasRenderingContext2D, _gameState: GameState) {
    const sp = ensureSprites();
    const crouch = this.state === 'STAGGER' ? 16 : 0;
    const breath = Math.sin(this.breathPhase) * 1.4;
    const bx = Math.round(this.x);
    const by = Math.round(this.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(bx - 24, by - 2, 48, 4);

    // Danger Zone during RED / PURPLE windup
    if (this.state === 'WINDUP' && (this.attackKind === 'RED_SMASH' || this.attackKind === 'PURPLE_BURST')) {
      const windupDur = 42;
      const p = Math.min(1, (this.stateTimer ?? 0) / windupDur);
      const zoneCenter = this.x + this.facing * 44;
      BossUtil.drawDangerZone(ctx, zoneCenter, this.y, 82, 44, p, this.attackKind === 'PURPLE_BURST' ? 'PURPLE' : 'RED');
    }

    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(this.facing, 1);
    const drawAutomaton = (c: CanvasRenderingContext2D) => {
      // Back spinning brass gear halo
      c.save();
      c.translate(-4, -44 + crouch + breath * 0.6);
      c.rotate(this.gearAngle);
      c.drawImage(sp.gearHalo, -sp.gearHalo.width / 2, -sp.gearHalo.height / 2);
      c.restore();

      // Greaves / Legs
      c.drawImage(sp.greaves, -17, -26 + crouch * 0.4);
      c.drawImage(sp.greaves, -3, -26 + crouch * 0.4);

      // Torso
      c.drawImage(sp.torso, -sp.torso.width / 2, -62 + crouch + breath);

      // Head + wire crystal
      c.drawImage(sp.head, -sp.head.width / 2 + 2, -88 + crouch + breath * 1.1);

      // Sword Arm + Pauldron
      c.save();
      c.translate(10, -48 + crouch + breath);
      c.rotate(this.swingAngle);
      c.drawImage(sp.armSword, -8, -11);
      c.restore();
      c.drawImage(sp.pauldron, -4, -60 + crouch + breath);
    };

    if (this.flash > 0) {
      BossUtil.drawFlashed(ctx, '#ffffff', 0.42, drawAutomaton);
    } else if (this.state === 'REPAIRING') {
      BossUtil.drawFlashed(ctx, '#ffe066', 0.28, drawAutomaton);
    } else {
      drawAutomaton(ctx);
    }

    ctx.restore();

    // Active slash VFX during ATTACK
    if (this.state === 'ATTACK' && this.attackKind !== 'ENERGY_ORB' && (this.stateTimer ?? 0) <= 5) {
      const col =
        this.attackKind === 'PURPLE_BURST'
          ? '#cc55ff'
          : this.attackKind === 'RED_SMASH'
            ? '#ff4433'
            : '#ffe066';
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const angStart = this.facing > 0 ? -0.9 : Math.PI - 0.5;
      const angEnd = this.facing > 0 ? 0.5 : Math.PI + 0.9;
      ctx.arc(bx + this.facing * 18, by - 36, 48, angStart, angEnd);
      ctx.stroke();
      ctx.restore();
    }

    // Windup Telegraph Cross & Ring
    if (this.state === 'WINDUP') {
      const windupDur =
        this.attackKind === 'RED_SMASH' || this.attackKind === 'PURPLE_BURST'
          ? 42
          : this.attackKind === 'ENERGY_ORB'
            ? 36
            : 34;
      const prog = Math.min(1, (this.stateTimer ?? 0) / windupDur);
      const tone: TelegraphTone =
        this.attackKind === 'PURPLE_BURST'
          ? 'PURPLE'
          : this.attackKind === 'RED_SMASH'
            ? 'RED'
            : 'YELLOW';
      const tx = bx + this.facing * 24;
      const ty = by - 50;
      BossUtil.drawTelegraphRing(ctx, tx, ty, prog, tone);
      if (prog >= 0.45) {
        BossUtil.drawWindupCross(ctx, tx, ty, tone);
      }
    }

    // Energy orbs
    for (const o of this.orbs) {
      ctx.save();
      ctx.fillStyle = o.reflected ? '#66eeff' : '#ffe055';
      ctx.beginPath();
      ctx.arc(Math.round(o.x), Math.round(o.y), o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(Math.round(o.x), Math.round(o.y), o.r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },
};
