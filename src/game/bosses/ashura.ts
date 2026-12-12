import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, PlayerInterface } from '../types';
import { BossUtil } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;

let giantTorso: HTMLCanvasElement | null = null;
let giantHead: HTMLCanvasElement | null = null;
let giantSword: HTMLCanvasElement | null = null;
let smallSpr: HTMLCanvasElement | null = null;
let smallAtkSpr: HTMLCanvasElement | null = null;

function ensureSprites() {
  if (giantTorso) return;
  const shades = [
    [18, 12, 26],
    [36, 22, 52],
    [68, 40, 96],
    [116, 72, 162],
  ];
  const glow = [210, 75, 255];
  const bright = [255, 210, 255];

  giantHead = PixelArt.buildPart(
    64,
    64,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y < 28 && Math.abs(cx) > 10 && Math.abs(cx) < 28) {
        const hy = 26 - (Math.abs(cx) - 10) * 1.1;
        if (Math.abs(y - hy) < 5) return { type: 'GOLD', shade: 0.9 };
      }
      if (y >= 18 && y <= 56 && Math.abs(cx) <= 22 - Math.max(0, y - 35) * 0.4) {
        if (y >= 30 && y <= 34 && (Math.abs(cx + 8) < 4 || Math.abs(cx - 8) < 4)) return { type: 'GLOW', bright: true };
        if (y >= 22 && y <= 26 && Math.abs(cx) < 3) return { type: 'GLOW', bright: true };
        return { shade: 0.85 - Math.abs(cx) / 34 - y / 90 };
      }
      return null;
    },
    { shades, glowCol: glow, brightCol: bright }
  );

  giantTorso = PixelArt.buildPart(
    116,
    124,
    (x, y, w) => {
      const cx = x - w / 2;
      const hw = 48 - Math.max(0, y - 30) * 0.22;
      if (y >= 10 && y <= 116 && Math.abs(cx) <= hw) {
        if (Math.hypot(cx, y - 50) < 12) return { type: 'GLOW', bright: true };
        if (y % 18 < 3 && Math.abs(cx) < 30) return { type: 'GOLD', shade: 0.85 };
        return { shade: 0.85 - Math.abs(cx) / 70 - y / 180 };
      }
      return null;
    },
    { shades, glowCol: glow, brightCol: bright }
  );

  giantSword = PixelArt.buildPart(
    24,
    96,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 4 && y <= 20 && Math.abs(cx) <= 3) return { type: 'GOLD', shade: 0.85 };
      if (y >= 20 && y <= 26 && Math.abs(cx) <= 9) return { type: 'GOLD', shade: 0.9 };
      if (y > 26 && y <= 92) {
        const hw = y > 74 ? Math.max(1, 6 - (y - 74) * 0.3) : 6;
        if (Math.abs(cx) <= hw) {
          if (Math.abs(cx) <= 1.5) return { type: 'GLOW', bright: true };
          return { shade: 0.9 - Math.abs(cx) / 10 };
        }
      }
      return null;
    },
    { shades, glowCol: glow, brightCol: bright }
  );

  const S_PAL: Record<string, string> = {
    K: '#09060e',
    D: '#28143b',
    M: '#4d2673',
    L: '#8648c2',
    G: '#f0c44d',
    E: '#ff55ff',
    W: '#ffffff',
    P: '#cc44ff',
  };
  const idleRaw = PixelArt.createSprite(
    [
      '.........KKKK.........',
      '........KGGGGK........',
      '.......KMMMMMMK.......',
      '......KMMKEEKMMK......',
      '......KDDDDDDDDK......',
      '.....KGGDDDDDDGGK.....',
      '....KMMKMMMMMMKMMK....',
      '...KMMK.KMLMLK.KMMK...',
      '..KPPK..KDDDDK..KPPK..',
      '..KPK...KGGGGK...KPK..',
      '........KMMMMK........',
      '.......KMMKKMMK.......',
      '.......KDDK.KDDK......',
      '......KDDK...KDDK.....',
      '......KMMK...KMMK.....',
      '.....KDDK.....KDDK....',
      '.....KDDK.....KDDK....',
      '....KDDDK.....KDDDK...',
      '....KKKKK.....KKKKK...',
    ],
    S_PAL
  );
  const makeScaled = (src: HTMLCanvasElement, sc: number) => {
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * sc);
    c.height = Math.round(src.height * sc);
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  };
  smallSpr = makeScaled(idleRaw, 1.7);

  const atkRaw = PixelArt.createSprite(
    [
      '..........KKKK........',
      '.........KGGGGK.......',
      '........KMMMMMMK......',
      '.......KMMKEEKMMK.....',
      '.......KDDDDDDDDK.....',
      '....KKGGDDDDDDMMKPPWWW',
      '..KPPPKMMMMMMMMKPPPPWW',
      '.......KMLMLMK..KPPW..',
      '.......KDDDDDK........',
      '......KMMKKMMK........',
      '.....KDDK..KDDK.......',
      '....KDDK....KDDK......',
      '...KMMK......KMMK.....',
      '...KDDDK.....KDDDK....',
      '...KKKKK.....KKKKK....',
    ],
    S_PAL
  );
  smallAtkSpr = makeScaled(atkRaw, 1.7);
}

export const AshuraBoss: BossEntity & {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  currentPattern: string;
  lastPattern: string;
  isParryable: boolean;
  isUnblockable: boolean;
  hitPlayerThisAttack: boolean;
  waves: Array<{ x: number; y: number; vx: number; reflected: boolean; life: number }>;
  thunders: Array<{ x: number; timer: number }>;
  afterimages: Array<{ x: number; y: number; facing: number; alpha: number }>;
  domainZones: Array<{ x: number; r: number; timer: number }>;
  hitFlash: number;
  chooseAttack(player: PlayerInterface): void;
} = {
  id: 'ashura',
  name: '修羅の魔神 ダークアシュラ',
  subName: 'DARK ASHURA',
  phase2Label: '第2形態：修羅凝縮（小型・超高速剣戟）',
  desc: '6本腕の巨大な魔神。第2形態では逆にプレイヤーより2周り大きい程度に小さくなり、超高速の居合と連撃を仕掛ける！',
  color: '#cc55ff',
  p2Color: '#ff33cc',

  x: 680,
  y: 238,
  vx: 0,
  vy: 0,
  facing: -1,
  hp: 4000,
  delayedHp: 4000,
  maxHp: 4000,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  currentPattern: '',
  lastPattern: '',
  isParryable: false,
  isUnblockable: false,
  hitPlayerThisAttack: false,
  waves: [],
  thunders: [],
  afterimages: [],
  domainZones: [],
  comboLeft: 0,
  hitFlash: 0,

  isDead() {
    return this.state === 'DEAD';
  },
  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 135;
  },
  skipPhaseChange() {
    this.y = GY();
    this.state = 'IDLE';
    this.stateTimer = 0;
  },
  getFocusX() {
    return this.x;
  },
  getHudInfo() {
    return {
      name: this.name,
      p2Title: this.phase === 2 ? `【${this.phase2Label}】` : '',
      hp: this.hp,
      delayedHp: this.delayedHp,
      maxHp: this.maxHp,
      phase: this.phase,
    };
  },

  reset() {
    ensureSprites();
    this.x = 680;
    this.y = GY();
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 18;
    this.currentPattern = '';
    this.lastPattern = '';
    this.isParryable = false;
    this.isUnblockable = false;
    this.waves = [];
    this.thunders = [];
    this.afterimages = [];
    this.domainZones = [];
    this.comboLeft = 0;
    this.hitFlash = 0;
    this._posture = 0;
    this._maxPosture = 120;
    this._fatalTaken = false;
  },

  setupMovie() {
    this.reset();
    this.y = GY() - 220;
  },

  updateMovie(t, flags) {
    if (t < 65) Effects.camX = lerp(Effects.camX, 380, 0.05);
    else if (t < 110) {
      this.y = Math.min(GY(), this.y + 12);
      if (this.y >= GY() && !flags.landed) {
        flags.landed = true;
        Sound.bossSlam();
        Effects.shakeMag = 7;
        Effects.addShockwave(this.x, GY(), '#cc55ff', 170, 3);
      }
    } else if (t < 190) {
      if (t === 130 && !flags.roared) {
        flags.roared = true;
        Sound.bossRoar();
        Sound.eyeFlash();
        Effects.addShockwave(this.x, GY() - 100, '#ff44ff', 180, 3);
      }
    } else if (t < 245) {
      const targetCam = Math.max(0, Math.min(WW() - Const.PW, 220 * 0.65 + this.x * 0.35 - Const.PW / 2));
      Effects.camX = lerp(Effects.camX, targetCam, 0.1);
    } else {
      this.y = GY();
      return true;
    }
    return false;
  },

  getWireTargets() {
    if (this.phase === 2) return [{ x: this.x, y: this.y - 20, type: 'BOSS_HEAD' }];
    return [
      { x: this.x, y: this.y - 155, type: 'BOSS_HEAD' },
      { x: this.x, y: this.y - 95, type: 'BOSS_CORE' },
    ];
  },

  getHitTargets() {
    if (this.phase === 2) {
      return [{ id: 'SMALL', x: this.x, y: this.y - 17, r: 20, mult: 1.35, crit: true }];
    }
    return [
      { id: 'HEAD', x: this.x, y: this.y - 155, r: 26, mult: 1.7, crit: true },
      { id: 'CORE', x: this.x, y: this.y - 100, r: 28, mult: 1.55, crit: true },
      { id: 'BODY', x: this.x, y: this.y - 45, r: 36, mult: 0.75, crit: false },
    ];
  },

  onHit(dmg, hitX, hitY, isCrit, label) {
    if (this.state === 'DEAD') return;
    if (this.state === 'STAGGER') dmg = Math.round(dmg * 1.65);
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 5;
    Sound.hit(isCrit);
    Effects.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#dd66ff', isCrit ? 14 : 8, 4, 2);
    Effects.spawnFloatingText(
      hitX + (Math.random() - 0.5) * 14,
      hitY - 8,
      label || `${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#ffdd44' : '#ffffff',
      isCrit ? 26 : 18
    );

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
      this.phase = 2;
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.y = GY();
      Sound.bossRoar();
      Sound.ultimate(true);
      Effects.triggerHitStop(12, 8);
      Effects.triggerFlash(0.65, '#dd55ff');
      Effects.addShockwave(this.x, GY() - 90, '#ff44ff', 220, 4);
      Effects.spawnParticles(this.x, GY() - 90, '#aa44ff', 42, 6, 2.5);
      Effects.spawnFloatingText(this.x, GY() - 120, 'PHASE 2: 魔力凝縮！ 真・修羅アスラ', '#ff66ff', 30);
    }
    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      Effects.triggerSlowMo(50, 0.25);
      Effects.triggerFlash(0.7, '#ffffff');
      Effects.triggerHitStop(14, 8);
      Sound.ultimate(true);
      Effects.addShockwave(this.x, GY() - 25, '#ff66ff', 210, 4);
    }
  },

  onParried(knockDir) {
    if ((this.comboLeft ?? 0) > 1) {
      this.hitFlash = 5;
    } else {
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.vx = knockDir * (this.phase === 2 ? 2.6 : 1.3);
      Effects.spawnFloatingText(this.x, this.y - (this.phase === 2 ? 42 : 130), 'COUNTER CHANCE!!', '#66eeff', 26);
    }
  },

  chooseAttack(player) {
    this.facing = player.x < this.x ? -1 : 1;
    this.hitPlayerThisAttack = false;
    const dist = Math.abs(player.x - this.x);
    let pool: string[] = [];

    if (this.phase === 1) {
      pool =
        dist < 175
          ? ['SIX_ARM_FLURRY', 'SLAM_CRUSH', 'ASHURA_THUNDER', 'DARK_WAVE']
          : ['DARK_WAVE', 'ASHURA_THUNDER', 'SLAM_CRUSH'];
    } else {
      if (player.y < GY() - 40) pool = ['AIR_INTERCEPT', 'IAI_FLASH', 'WARP_BACKSTAB'];
      else if (dist < 130) pool = ['SHUKUCHI_COMBO', 'WARP_BACKSTAB', 'SHURA_DOMAIN', 'IAI_FLASH'];
      else pool = ['IAI_FLASH', 'SHUKUCHI_COMBO', 'WARP_BACKSTAB', 'SHURA_DOMAIN'];
    }
    pool = pool.filter((p) => p !== this.lastPattern);
    const pick = pool[Math.floor(Math.random() * pool.length)] || 'IAI_FLASH';
    this.currentPattern = pick;
    this.lastPattern = pick;
    this.state = 'WINDUP';
    this.stateTimer = 0;

    this.isUnblockable = ['ASHURA_THUNDER', 'SHURA_DOMAIN'].includes(pick);
    this.isParryable = !this.isUnblockable;
    this.comboLeft = pick === 'SIX_ARM_FLURRY' ? 3 : pick === 'SHUKUCHI_COMBO' ? 3 : 1;

    if (pick === 'ASHURA_THUNDER') {
      this.thunders = [
        { x: player.x, timer: 0 },
        { x: Math.max(40, player.x - 85), timer: -8 },
        { x: Math.min(WW() - 40, player.x + 85), timer: -16 },
      ];
    } else if (pick === 'SHURA_DOMAIN') {
      this.domainZones = [{ x: this.x, r: 95, timer: 0 }];
    }
    Sound.bossWarn(this.isUnblockable);
  },

  update(dt, player) {
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.2 * dt);

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= 0.08 * dt;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.y = Math.min(GY(), this.y + 1.5 * dt);
      if (Math.random() < 0.72) Effects.spawnParticles(this.x + (Math.random() - 0.5) * 54, GY() - 25, '#dd55ff', 5, 3.4, 2);
      if ((prevT < 40 && curT >= 40) || (prevT < 80 && curT >= 80) || (prevT < 114 && curT >= 114)) {
        const isFinal = curT >= 114;
        Sound.ultimate(isFinal);
        Effects.shakeMag = Math.max(Effects.shakeMag, isFinal ? 10 : 5);
        Effects.addShockwave(this.x, GY() - 24, isFinal ? '#ffffff' : '#ff44ff', isFinal ? 220 : 120, isFinal ? 4 : 2.5);
        Effects.spawnParticles(this.x, GY() - 24, isFinal ? '#ffe0ff' : '#cc44ff', isFinal ? 40 : 18, 5.2, 2.4);
        if (isFinal) {
          Effects.triggerFlash(0.48, '#ee88ff');
          Effects.triggerZoom(1.12, 18);
        }
      }
      return;
    }

    const p2 = this.phase === 2;
    this.stateTimer = (this.stateTimer ?? 0) + dt * (p2 ? 1.35 : 1.0);
    const t = this.stateTimer;

    if (this.state === 'IDLE') {
      this.facing = player.x < this.x ? -1 : 1;
      this.y = lerp(this.y, GY(), 0.2);
      if (t > (p2 ? 11 : 22)) {
        if (Math.abs(player.x - this.x) > (p2 ? 220 : 190) && Math.random() < 0.45) {
          this.state = 'MOVE';
          this.stateTimer = 0;
        } else {
          this.chooseAttack(player);
        }
      }
    } else if (this.state === 'MOVE') {
      const dir = player.x < this.x ? -1 : 1;
      this.facing = dir;
      this.x = Math.max(50, Math.min(WW() - 50, this.x + dir * (p2 ? 4.4 : 1.9) * dt));
      if (p2 && Math.random() < 0.5) this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.5 });
      if (Math.abs(player.x - this.x) < (p2 ? 100 : 145) || t > 38) this.chooseAttack(player);
    } else if (this.state === 'PHASE_CHANGE') {
      const prevT = t - dt * (p2 ? 1.35 : 1.0);
      if (t < 64 && Math.random() < 0.8) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 60 - (t / 64) * 42;
        Effects.spawnParticles(this.x + Math.cos(ang) * rad, GY() - 26 + Math.sin(ang) * rad, '#dd55ff', 2, 2.2, 2, -0.02);
      }
      if (prevT < 62 && t >= 62) {
        Sound.eyeFlash();
        Sound.bossRoar();
        Effects.triggerZoom(1.14, 24);
        Effects.shakeMag = 7.5;
        Effects.addShockwave(this.x, GY() - 24, '#ff66ff', 195, 4);
        Effects.spawnParticles(this.x, GY() - 24, '#ffffff', 28, 5.2, 2.4);
      }
      if (t > 132) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'STAGGER') {
      this.x = Math.max(40, Math.min(WW() - 40, this.x + this.vx * dt));
      this.y = lerp(this.y, GY(), 0.25);
      this.vx *= 0.85;
      if (t > (p2 ? 85 : 110)) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      if (pat === 'WARP_BACKSTAB' && t >= 18) {
        Effects.spawnParticles(this.x, this.y - 16, '#ff44ff', 14, 3, 2);
        this.x = Math.max(40, Math.min(WW() - 40, player.x + (player.facing > 0 ? -42 : 42)));
        this.facing = player.x < this.x ? -1 : 1;
        this.state = 'ATTACK';
        this.stateTimer = 0;
        Sound.swordSwing();
      } else if (pat === 'AIR_INTERCEPT') {
        if (t >= 20) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.vx = (player.x - this.x) * 0.08;
          this.vy = -7.2;
          Sound.dash();
        }
      } else if (t >= (p2 ? 26 : 32)) {
        this.state = 'ATTACK';
        this.stateTimer = 0;
        if (pat === 'DARK_WAVE') {
          this.waves.push({ x: this.x + this.facing * 45, y: GY() - 16, vx: this.facing * 5.8, reflected: false, life: 130 });
          Sound.swordSwing();
        } else if (pat === 'IAI_FLASH') {
          Sound.eyeFlash();
          Sound.swordSwing();
          this.vx = this.facing * 13.5;
        } else if (pat === 'SHUKUCHI_COMBO') {
          Sound.dash();
          Sound.swordSwing();
          this.vx = this.facing * 6.5;
        } else {
          Sound.swordSwing();
        }
      }
    } else if (this.state === 'ATTACK') {
      const pat = this.currentPattern;
      if (pat === 'SIX_ARM_FLURRY' || pat === 'SLAM_CRUSH') {
        if (t < 8) this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 2.6 * dt));
        if (t >= 3 && t <= 14 && !this.hitPlayerThisAttack) {
          if (Math.abs(player.x - (this.x + this.facing * 55)) < 80 && player.y > GY() - 95) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(pat === 'SLAM_CRUSH' ? 32 : 24, this.facing, this.x + this.facing * 55, GY() - 25, true, this);
          }
        }
        if (t >= 18) {
          if ((this.comboLeft ?? 0) > 1) {
            this.comboLeft!--;
            this.hitPlayerThisAttack = false;
            this.facing = player.x < this.x ? -1 : 1;
            this.state = 'WINDUP';
            this.stateTimer = 14;
            Sound.bossWarn(false);
          } else {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
        }
      } else if (pat === 'SHUKUCHI_COMBO') {
        this.x = Math.max(35, Math.min(WW() - 35, this.x + this.vx * dt));
        this.vx *= 0.85;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.7 });
        if (t >= 2 && t <= 11 && !this.hitPlayerThisAttack) {
          if (Math.hypot(player.x - (this.x + this.facing * 16), player.y - 10 - (this.y - 16)) < 32) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(24, this.facing, this.x, this.y - 16, true, this);
          }
        }
        if (t >= 14) {
          if ((this.comboLeft ?? 0) > 1) {
            this.comboLeft!--;
            this.hitPlayerThisAttack = false;
            this.facing = player.x < this.x ? -1 : 1;
            this.state = 'WINDUP';
            this.stateTimer = 12;
            Sound.bossWarn(false);
          } else {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
        }
      } else if (pat === 'IAI_FLASH') {
        this.x = Math.max(30, Math.min(WW() - 30, this.x + this.vx * dt));
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.85 });
        if (!this.hitPlayerThisAttack && Math.hypot(player.x - this.x, player.y - 10 - (this.y - 16)) < 30) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(36, this.facing, this.x, this.y - 16, true, this);
        }
        if (t >= 16) {
          this.vx = 0;
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'WARP_BACKSTAB') {
        if (t >= 8 && t <= 16 && !this.hitPlayerThisAttack) {
          if (Math.hypot(player.x - (this.x + this.facing * 18), player.y - 10 - (this.y - 16)) < 32) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(28, this.facing, this.x, this.y - 16, true, this);
          }
        }
        if (t >= 18) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'AIR_INTERCEPT') {
        this.x = Math.max(35, Math.min(WW() - 35, this.x + this.vx * dt));
        this.y += this.vy * dt;
        this.vy += 0.3 * dt;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6 });
        if (!this.hitPlayerThisAttack && Math.hypot(player.x - this.x, player.y - 10 - (this.y - 16)) < 28) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(28, this.facing, this.x, this.y - 16, true, this);
        }
        if (this.y >= GY()) {
          this.y = GY();
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'SHURA_DOMAIN') {
        for (const dz of this.domainZones) {
          dz.timer += dt;
          if (dz.timer >= 20 && dz.timer < 24 && !this.hitPlayerThisAttack) {
            if (Math.hypot(player.x - dz.x, player.y - 10 - (GY() - 16)) < dz.r) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(36, player.x < dz.x ? -1 : 1, dz.x, GY() - 20, false, this);
            }
          }
        }
        if (t >= 28) {
          this.domainZones = [];
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else {
        if (t >= 20) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (this.state === 'RECOVER') {
      this.isParryable = false;
      this.isUnblockable = false;
      this.y = lerp(this.y, GY(), 0.2);
      if (t > (p2 ? 10 : 18)) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    }

    for (let i = this.thunders.length - 1; i >= 0; i--) {
      const th = this.thunders[i];
      th.timer += dt;
      if (th.timer >= 26 && th.timer < 30) {
        if (th.timer < 27.5) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4);
        }
        if (Math.abs(player.x - th.x) < 16) player.receiveAttack(28, player.x < th.x ? -1 : 1, th.x, player.y - 10, false, this);
      }
      if (th.timer >= 36) this.thunders.splice(i, 1);
    }

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.x += w.vx * dt;
      w.life -= dt;
      if (!w.reflected) {
        if (Math.abs(player.x - w.x) < 16 && Math.abs(player.y - 10 - w.y) < 26) {
          player.receiveAttack(26, w.vx > 0 ? 1 : -1, w.x, w.y, true, this, () => {
            w.reflected = true;
            w.vx = -w.vx * 1.6;
            w.life = 100;
            Effects.spawnFloatingText(player.x, player.y - 32, 'REFLECT!!', '#66ffff', 22);
          });
          if (!w.reflected) {
            this.waves.splice(i, 1);
            continue;
          }
        }
      } else if (Math.abs(w.x - this.x) < 40) {
        player.registerHit(230, true);
        this.onHit(230, w.x, w.y, true, '紫電返し 230!!');
        this.waves.splice(i, 1);
        continue;
      }
      if (w.life <= 0 || w.x < -30 || w.x > WW() + 30) this.waves.splice(i, 1);
    }
  },

  draw(ctx) {
    const gy = GY();
    const bx = Math.round(this.x);
    const p2 = this.phase === 2;

    for (const th of this.thunders) {
      if (th.timer < 26) {
        ctx.fillStyle = 'rgba(255, 50, 120, 0.45)';
        ctx.fillRect(Math.round(th.x - 8), 0, 16, gy);
      } else {
        ctx.fillStyle = '#dd55ff';
        ctx.fillRect(Math.round(th.x - 12), 0, 24, gy);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(th.x - 4), 0, 8, gy);
      }
    }

    for (const dz of this.domainZones) {
      ctx.save();
      ctx.strokeStyle = dz.timer < 20 ? 'rgba(255, 40, 80, 0.7)' : '#ffffff';
      ctx.lineWidth = dz.timer < 20 ? 2 : 4;
      ctx.beginPath();
      ctx.arc(Math.round(dz.x), gy - 16, dz.r, 0, Math.PI * 2);
      ctx.stroke();
      if (dz.timer >= 20) {
        ctx.fillStyle = 'rgba(255, 40, 160, 0.45)';
        ctx.fill();
      }
      ctx.restore();
    }

    if (!p2) {
      ctx.save();
      ctx.translate(bx, Math.round(this.y));
      ctx.scale(-this.facing, 1);
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';

      ctx.strokeStyle = 'rgba(210, 60, 255, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -115, 76, 0, Math.PI * 2);
      ctx.stroke();

      const swingOff = this.state === 'ATTACK' ? -1.4 : this.state === 'WINDUP' ? 0.9 : 0;
      for (let i = 0; i < 6; i++) {
        const side = i < 3 ? -1 : 1;
        const row = i % 3;
        const sx = side * 42;
        const sy = -125 + row * 24;
        const baseAng = side * (0.6 + row * 0.4) + (side < 0 ? swingOff : -swingOff * 0.4);
        const ex = sx + Math.sin(baseAng) * 58;
        const ey = sy + Math.cos(baseAng) * 42;
        ctx.strokeStyle = '#381e54';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.save();
        ctx.translate(Math.round(ex), Math.round(ey));
        ctx.rotate(baseAng + (side < 0 ? 0.5 : -0.5));
        ctx.drawImage(giantSword!, -12, -16);
        ctx.restore();
      }

      ctx.drawImage(giantTorso!, -58, -135);
      ctx.drawImage(giantHead!, -32, -184);
      ctx.restore();

      if (this.state === 'WINDUP') {
        BossUtil.drawWindupCross(ctx, this.x + this.facing * 40, this.y - 110, this.isUnblockable);
      }
    } else {
      for (const ai of this.afterimages) {
        ctx.save();
        ctx.globalAlpha = ai.alpha * 0.55;
        ctx.translate(Math.round(ai.x), Math.round(ai.y));
        ctx.scale(ai.facing, 1);
        ctx.drawImage(smallSpr!, -Math.floor(smallSpr!.width / 2), -smallSpr!.height);
        ctx.restore();
      }
      ctx.save();
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';
      ctx.translate(bx, Math.round(this.y));
      ctx.scale(this.facing, 1);
      const spr = this.state === 'ATTACK' ? smallAtkSpr! : smallSpr!;
      ctx.drawImage(spr, -Math.floor(spr.width / 2), -spr.height);
      ctx.restore();

      if (this.state === 'WINDUP') {
        BossUtil.drawWindupCross(ctx, this.x, this.y - 20, this.isUnblockable);
      }
    }

    for (const w of this.waves) {
      const wx = Math.round(w.x);
      const wy = Math.round(w.y);
      const dir = w.vx >= 0 ? 1 : -1;
      ctx.fillStyle = w.reflected ? '#66ffff' : '#ee55ff';
      ctx.beginPath();
      ctx.moveTo(wx + dir * 10, wy);
      ctx.lineTo(wx - dir * 8, wy - 20);
      ctx.lineTo(wx, wy);
      ctx.lineTo(wx - dir * 8, wy + 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wx - 2, wy - 8, 4, 16);
    }
  },
};
