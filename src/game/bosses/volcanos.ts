import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, HitTarget, PlayerInterface } from '../types';
import { BossUtil, PartBreaker } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const REST_HIP_H = 88;
const LEG_SEG_LEN = 37.5;
const lerp = BossUtil.lerp;
const pointToSeg = BossUtil.pointToSeg;

interface VolcanosSprites {
  head: HTMLCanvasElement;
  torso: HTMLCanvasElement;
  pauldron: HTMLCanvasElement;
  pelvis: HTMLCanvasElement;
  thigh: HTMLCanvasElement;
  shin: HTMLCanvasElement;
  boot: HTMLCanvasElement;
  armSeg: HTMLCanvasElement;
  fist: HTMLCanvasElement;
  swordHand: HTMLCanvasElement;
  greatsword: HTMLCanvasElement;
  tablet: HTMLCanvasElement;
  boulder: HTMLCanvasElement;
}

let spritesP1: VolcanosSprites | null = null;
let spritesP2: VolcanosSprites | null = null;

function buildSprites(phase2: boolean): VolcanosSprites {
  const shades = phase2
    ? [
        [26, 16, 28],
        [48, 28, 40],
        [84, 48, 60],
        [134, 82, 92],
      ]
    : [
        [22, 27, 46],
        [40, 49, 76],
        [72, 88, 126],
        [122, 146, 192],
      ];
  const glowCol = phase2 ? [255, 76, 36] : [76, 212, 255];
  const brightCol = phase2 ? [255, 228, 145] : [220, 252, 255];
  const opt = (cracks?: Array<{ x: number; y: number; dx: number; dy: number; len: number; glow?: boolean }>) => ({
    shades,
    glowCol,
    brightCol,
    cracks,
  });

  const head = PixelArt.buildPart(
    80,
    74,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y < 38 && Math.abs(cx) > 15 && Math.abs(cx) < 37) {
        const distOut = Math.abs(cx) - 15;
        const hornY = 34 - Math.pow(distOut, 1.15) * 1.15;
        if (y >= hornY - 7 && y <= hornY + 6) {
          if (distOut > 15) return { type: 'GOLD', shade: 0.9 - y / 50 };
          return { shade: 0.88 - y / 40 };
        }
      }
      if (y >= 6 && y <= 24 && Math.abs(cx) <= Math.max(1, (y - 6) * 0.45)) return { type: 'GOLD', shade: 0.9 - Math.abs(cx) / 10 };
      if (y >= 20 && y <= 66) {
        const halfW = y < 40 ? 22 + (y - 20) * 0.25 : 27 - (y - 40) * 0.52;
        if (Math.abs(cx) <= halfW) {
          if (y >= 22 && y <= 26 && Math.abs(cx) > 6 && Math.abs(cx) < 18) return { type: 'GOLD', shade: 0.78 };
          if (y >= 26 && y <= 33 && Math.abs(cx) <= 2) return { type: 'GLOW', bright: true };
          if (y >= 50 && y <= 60 && Math.abs(cx) < 13 && Math.abs(cx) % 4 === 0) return { shade: 0.06 };
          return { shade: 0.92 - Math.abs(cx) / 40 - (y - 20) / 85 };
        }
      }
      return null;
    },
    opt([{ x: 28, y: 30, dx: 0.4, dy: 1, len: 16, glow: phase2 }])
  );

  const torso = PixelArt.buildPart(
    144,
    136,
    (x, y, w) => {
      const cx = x - w / 2;
      const t = Math.max(0, Math.min(1, (y - 12) / 112));
      const halfW = 64 * (1 - t) + 38 * t;
      if (y >= 12 && y <= 126 && Math.abs(cx) <= halfW) {
        const cd = Math.hypot(cx, y - 58);
        if (cd < 16) return { type: 'GLOW', bright: cd < 7 };
        if (cd < 23 && cd >= 18) return { type: 'GOLD', shade: 0.92 - Math.abs(cx) / 40 };
        if (y >= 12 && y <= 22 && Math.abs(cx) < 34) return { type: 'GOLD', shade: 0.85 - Math.abs(cx) / 50 };
        if (Math.abs(Math.abs(cx) - 36) < 2 && y > 26 && y < 80) return { type: 'GLOW', bright: false };
        const rib = y > 86 && y % 9 < 3 ? -0.18 : 0;
        return { shade: 0.9 - Math.abs(cx) / 92 - t * 0.35 + rib };
      }
      return null;
    },
    opt([
      { x: 40, y: 34, dx: 0.6, dy: 0.9, len: 34, glow: true },
      { x: 102, y: 34, dx: -0.6, dy: 0.9, len: 34, glow: true },
      { x: 54, y: 92, dx: 0.7, dy: 0.8, len: 22, glow: phase2 },
    ])
  );

  const pauldron = PixelArt.buildPart(
    68,
    64,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y < 24 && x > 14 && x < 28 && y > 24 - (x - 14) * 1.6) return { shade: 0.92 - y / 40 };
      if (y < 20 && x > 36 && x < 52 && y > 20 - (52 - x) * 1.4) return { type: 'GOLD', shade: 0.9 };
      if (y >= 18 && y <= 56) {
        const hw = 28 - Math.max(0, y - 34) * 0.45;
        if (Math.abs(cx) <= hw) {
          if (y >= 46 && y <= 51) return { type: 'GOLD', shade: 0.85 };
          if (y >= 30 && y <= 34 && Math.abs(cx) < 16) return { type: 'GLOW', bright: false };
          return { shade: 0.92 - Math.abs(cx) / 42 - (y - 18) / 70 };
        }
      }
      return null;
    },
    opt()
  );

  const pelvis = PixelArt.buildPart(
    102,
    38,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 4 && y <= 24 && Math.abs(cx) <= 44 - (y - 4) * 0.25) {
        if (Math.abs(cx) <= 8 && y >= 7 && y <= 19) return { type: 'GOLD', shade: 0.92 };
        if (y >= 12 && y <= 15 && Math.abs(cx) > 10) return { type: 'GLOW', bright: false };
        return { shade: 0.8 - Math.abs(cx) / 68 - y / 75 };
      }
      if (y > 20 && y <= 34 && Math.abs(cx) <= 13 - (y - 20) * 0.4) {
        if (Math.abs(cx) <= 3) return { type: 'GOLD', shade: 0.88 };
        return { shade: 0.72 - y / 90 };
      }
      return null;
    },
    opt()
  );

  const thigh = PixelArt.buildPart(
    38,
    52,
    (x, y, w) => {
      const cx = x - w / 2;
      const halfW = 14 - Math.abs(y - 24) * 0.14;
      if (y >= 4 && y <= 47 && Math.abs(cx) <= halfW) {
        if (y >= 12 && y <= 15 && Math.abs(cx) <= 8) return { type: 'GLOW', bright: false };
        if (y >= 36 && y <= 40 && Math.abs(cx) <= 11) return { type: 'GOLD', shade: 0.84 };
        return { shade: 0.88 - Math.abs(cx) / 22 - y / 110 };
      }
      return null;
    },
    opt()
  );

  const shin = PixelArt.buildPart(
    36,
    52,
    (x, y, w) => {
      const cx = x - w / 2;
      // 膝当て（上部）
      if (y >= 3 && y <= 17 && Math.abs(cx) <= 13) {
        if (y >= 7 && y <= 12 && Math.abs(cx) <= 5) return { type: 'GLOW', bright: phase2 };
        return { shade: 0.94 - Math.abs(cx) / 20 };
      }
      // 脛プレート
      if (y > 14 && y <= 48 && Math.abs(cx) <= 11 - (y - 14) * 0.06) {
        if (y % 11 === 0 && Math.abs(cx) < 7) return { type: 'GOLD', shade: 0.85 };
        return { shade: 0.84 - Math.abs(cx) / 18 - y / 120 };
      }
      return null;
    },
    opt()
  );

  const boot = PixelArt.buildPart(
    46,
    22,
    (x, y, w) => {
      const cx = x - w / 2;
      // 前方（-cx側）に突き出す重装甲ブーツ
      if (y >= 3 && y <= 18 && cx >= -20 && cx <= 13) {
        if (cx < -10 && y < 8) return null;
        if (y >= 13) return { type: 'GOLD', shade: 0.84 - (cx + 20) / 70 };
        if (y >= 7 && y <= 10 && Math.abs(cx + 4) < 5) return { type: 'GLOW', bright: false };
        return { shade: 0.92 - (cx + 20) / 50 };
      }
      return null;
    },
    opt()
  );

  const armSeg = PixelArt.buildPart(
    36,
    78,
    (x, y, w) => {
      const cx = Math.abs(x - w / 2);
      if (y >= 4 && y <= 74 && cx <= 13 - Math.abs(y - 39) * 0.08) {
        if (y % 12 === 0 && cx < 8) return { type: 'GLOW', bright: false };
        return { shade: 0.86 - cx / 20 - y / 130 };
      }
      return null;
    },
    opt()
  );

  const fist = PixelArt.buildPart(
    64,
    66,
    (x, y, w) => {
      const dx = x - w / 2;
      const dy = y - 28;
      if (y >= 46 && y <= 62) {
        if (
          Math.abs(dx + 14) < 4 - (y - 46) * 0.2 ||
          Math.abs(dx) < 4 - (y - 46) * 0.2 ||
          Math.abs(dx - 14) < 4 - (y - 46) * 0.2
        ) {
          return { type: 'GOLD', shade: 0.92 - (y - 46) / 30 };
        }
      }
      if (Math.abs(dx) <= 23 && Math.abs(dy) <= 20) {
        if (Math.abs(dx) < 16 && dy > 8 && dy < 14) return { type: 'GLOW', bright: phase2 };
        return { shade: 0.92 - (dx + 24) / 70 - (dy + 22) / 75 };
      }
      return null;
    },
    opt([{ x: 20, y: 18, dx: 0.6, dy: 0.8, len: 18, glow: phase2 }])
  );

  const swordHand = PixelArt.buildPart(
    36,
    34,
    (x, y, w, h) => {
      const dx = x - w / 2;
      const dy = y - h / 2;
      if (Math.abs(dx) <= 13 && Math.abs(dy) <= 12) {
        if (Math.abs(dy) <= 3 && Math.abs(dx) <= 9) return { type: 'GOLD', shade: 0.92 - Math.abs(dx) / 18 };
        if (dy > 5 && dy < 9 && Math.abs(dx) < 7) return { type: 'GLOW', bright: phase2 };
        return { shade: 0.9 - (dx + 14) / 36 - (dy + 13) / 38 };
      }
      return null;
    },
    opt()
  );

  const greatsword = PixelArt.buildPart(
    46,
    172,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 4 && y <= 24 && Math.abs(cx) <= 4) return { shade: 0.65 };
      if (y >= 4 && y <= 10 && Math.abs(cx) <= 7) return { type: 'GOLD', shade: 0.9 };
      if (y >= 24 && y <= 34 && Math.abs(cx) <= 19 - Math.abs(y - 29) * 0.8) return { type: 'GOLD', shade: 0.92 - Math.abs(cx) / 28 };
      if (y > 34 && y <= 164) {
        let halfW = 13;
        if (y > 134) halfW = Math.max(1, 13 - (y - 134) * 0.44);
        if (y > 46 && y < 130 && y % 14 < 4 && Math.abs(cx) > 10) return null;
        if (Math.abs(cx) <= halfW) {
          if (Math.abs(cx) <= 2 && y > 40 && y < 144) return { type: 'GLOW', bright: true };
          if (Math.abs(cx) > halfW - 4) return { shade: 0.98 };
          return { shade: 0.78 - Math.abs(cx) / 25 };
        }
      }
      return null;
    },
    opt()
  );

  const tablet = PixelArt.buildPart(
    22,
    36,
    (x, y) => {
      if (x >= 3 && x <= 18 && y >= 3 && y <= 32) {
        if (Math.abs(x - 10.5) < 1.5 && y > 8 && y < 27) return { type: 'GLOW', bright: true };
        return { shade: 0.85 - x / 30 - y / 50 };
      }
      return null;
    },
    opt()
  );

  const boulder = PixelArt.buildPart(
    24,
    24,
    (x, y) => {
      const d = Math.hypot(x - 12, y - 12);
      if (d <= 9.5 + Math.sin(x * 0.7) * 1.2) return { shade: 0.8 - d / 16 };
      return null;
    },
    {
      shades: [
        [26, 16, 28],
        [48, 28, 40],
        [84, 48, 60],
        [134, 82, 92],
      ],
    }
  );

  return { head, torso, pauldron, pelvis, thigh, shin, boot, armSeg, fist, swordHand, greatsword, tablet, boulder };
}

interface FloorCrackBranch {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  w: number;
}

interface FloorCrack {
  x: number;
  branches: FloorCrackBranch[];
  life: number;
  maxLife: number;
  glowCol: string;
}

interface GroundChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface DebrisRock {
  x: number;
  y: number;
  vy: number;
  r: number;
  warnTimer: number;
  maxWarn: number;
}

interface RibbonSample {
  handX: number;
  handY: number;
  midX: number;
  midY: number;
  tipX: number;
  tipY: number;
  life: number;
}

function solveLegIK(hx: number, hy: number, ax: number, ay: number, l1 = LEG_SEG_LEN, l2 = LEG_SEG_LEN): { kx: number; ky: number } {
  const dx = ax - hx;
  const dy = ay - hy;
  const d = Math.max(14, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const baseAng = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const bend = Math.acos(cosA);
  // ローカル空間では -x が前方の為、+bend で膝を前方へ曲げる
  const thighAng = baseAng + bend;
  return {
    kx: hx + Math.cos(thighAng) * l1,
    ky: hy + Math.sin(thighAng) * l1,
  };
}

export const VolcanosBoss: BossEntity & {
  x: number;
  y: number;
  jumpY: number;
  vx: number;
  facing: number;
  posture: number;
  maxPosture: number;
  postureDelay: number;
  fatalTaken: boolean;
  partBreaker: PartBreaker | null;
  windupDur: number;
  recoverDur: number;
  swordStuck: boolean;
  currentPattern: string;
  lastPattern: string;
  isParryable: boolean;
  isUnblockable: boolean;
  hitPlayerThisAttack: boolean;
  breathPhase: number;
  armAngleFist: number;
  armAngleSword: number;
  swordRot: number;
  torsoTilt: number;
  headPitch: number;
  bodyScaleX: number;
  bodyScaleY: number;
  walkCycle: number;
  walkStepFlag: number;
  flinchTimer: number;
  frontFootX: number;
  frontFootLift: number;
  backFootX: number;
  backFootLift: number;
  stompFootWorldPos: { x: number; y: number };
  capeNodes: Array<{ x: number; y: number }>;
  fistPos: { x: number; y: number; r: number };
  fistShoulderPos: { x: number; y: number };
  swordShoulderPos: { x: number; y: number };
  swordHandPos: { x: number; y: number };
  swordTipPos: { x: number; y: number };
  swordMidPos: { x: number; y: number };
  swordHandLocal: { x: number; y: number };
  swordShoulderLocal: { x: number; y: number };
  fistHandLocal: { x: number; y: number };
  fistShoulderLocal: { x: number; y: number };
  bodyDropY: number;
  laserAngle: number;
  laserActive: boolean;
  meteorTargetX: number;
  closeTicks: number;
  thrustStartX: number;
  thrustEndX: number;
  thrustTipEndX: number;
  slamImpactDone: boolean;
  shockProjectiles: Array<{ x: number; vx: number; life: number }>;
  swordWaves: Array<{ x: number; y: number; vx: number; reflected: boolean; life: number }>;
  debris: DebrisRock[];
  floorCracks: FloorCrack[];
  groundChunks: GroundChunk[];
  swordTrail: Array<{ x1: number; y1: number; x2: number; y2: number; life: number }>;
  swordRibbon: RibbonSample[];
  hitFlash: number;
  initSprites(): void;
  localToWorld(lx: number, ly: number): { x: number; y: number };
  upperToLocal(ux: number, uy: number): { lx: number; ly: number };
  updateParts(): void;
  updateCape(dt: number): void;
  updateVisualEffects(dt: number): void;
  isPlayerInFront(player: PlayerInterface, backMargin?: number): boolean;
  chooseAttack(player: PlayerInterface): void;
  finishCombo(player: PlayerInterface): void;
  swordDamageMult(): number;
  spawnGroundDestruction(impactX: number, p2: boolean): void;
  drawArm(ctx: CanvasRenderingContext2D, sp: VolcanosSprites, sx: number, sy: number, fx: number, fy: number, isFront: boolean): void;
  drawLeg(ctx: CanvasRenderingContext2D, sp: VolcanosSprites, hx: number, hy: number, fx: number, fy: number, footPitch: number): void;
} = {
  id: 'volcanos',
  name: '深淵の鉄巨人 ヴォルカノス',
  subName: 'ANCIENT COLOSSUS',
  stageTheme: 'ruins',
  phase2Label: '第2形態：深淵翼覚醒',
  desc: '明確な構えから重い一撃を繰り出す黒鉄の巨像。懐へ潜り込む回避やパリィで理を読み切り、確反の溜め斬りを叩き込め！',
  color: '#44bbff',
  p2Color: '#ff5533',

  x: 680,
  y: 238,
  jumpY: 0,
  vx: 0,
  facing: -1,
  hp: 5800,
  delayedHp: 5800,
  maxHp: 5800,
  posture: 0,
  maxPosture: 170,
  postureDelay: 0,
  fatalTaken: false,
  partBreaker: null,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  windupDur: 30,
  recoverDur: 20,
  swordStuck: false,
  currentPattern: '',
  lastPattern: '',
  isParryable: false,
  isUnblockable: false,
  hitPlayerThisAttack: false,
  breathPhase: 0,
  armAngleFist: 1.9,
  armAngleSword: 1.25,
  swordRot: -0.35,
  torsoTilt: 0,
  headPitch: 0,
  bodyScaleX: 1,
  bodyScaleY: 1,
  walkCycle: 0,
  walkStepFlag: 1,
  flinchTimer: 0,
  frontFootX: 0,
  frontFootLift: 0,
  backFootX: 0,
  backFootLift: 0,
  stompFootWorldPos: { x: 650, y: 238 },
  capeNodes: Array.from({ length: 6 }, (_, i) => ({ x: 40 + i * 10, y: 100 + i * 18 })),
  fistPos: { x: 600, y: 170, r: 24 },
  fistShoulderPos: { x: 630, y: 90 },
  swordShoulderPos: { x: 720, y: 94 },
  swordHandPos: { x: 720, y: 150 },
  swordTipPos: { x: 620, y: 210 },
  swordMidPos: { x: 670, y: 180 },
  swordHandLocal: { x: 60, y: 150 },
  swordShoulderLocal: { x: 50, y: 94 },
  fistHandLocal: { x: -40, y: 170 },
  fistShoulderLocal: { x: -52, y: 94 },
  headPos: { x: 680, y: 52, r: 24 },
  corePos: { x: 680, y: 122, r: 20 },
  bodyDropY: 0,
  laserAngle: 0,
  laserActive: false,
  meteorTargetX: 480,
  closeTicks: 0,
  thrustStartX: 680,
  thrustEndX: 522,
  thrustTipEndX: 351,
  slamImpactDone: false,
  shockProjectiles: [],
  swordWaves: [],
  debris: [],
  floorCracks: [],
  groundChunks: [],
  swordTrail: [],
  swordRibbon: [],
  hitFlash: 0,
  comboHitsLeft: 0,

  initSprites() {
    if (!spritesP1) {
      spritesP1 = buildSprites(false);
      spritesP2 = buildSprites(true);
    }
  },

  localToWorld(lx, ly) {
    return { x: this.x + lx * -this.facing, y: ly };
  },

  upperToLocal(ux, uy) {
    const gy = GY();
    const restHipY = gy - REST_HIP_H;
    const hipY = restHipY + (this.bodyDropY - this.jumpY);
    const dx = ux * this.bodyScaleX;
    const dy = (uy - restHipY) * this.bodyScaleY;
    const c = Math.cos(this.torsoTilt);
    const s = Math.sin(this.torsoTilt);
    return {
      lx: dx * c - dy * s,
      ly: hipY + dx * s + dy * c,
    };
  },

  isDead() {
    return this.state === 'DEAD';
  },

  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 135;
  },

  skipPhaseChange() {
    this.bodyDropY = 0;
    this.torsoTilt = 0;
    this.headPitch = 0;
    this.bodyScaleX = 1;
    this.bodyScaleY = 1;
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
      posture: this.posture,
      maxPosture: this.maxPosture,
      phase: this.phase,
    };
  },

  reset() {
    this.initSprites();
    this.x = 680;
    this.y = GY();
    this.jumpY = 0;
    this.vx = 0;
    this.facing = -1;
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.posture = 0;
    this.maxPosture = 170;
    this.postureDelay = 0;
    this.fatalTaken = false;
    this.partBreaker = BossUtil.createPartBreaker({
      HEAD: { hp: 520, label: '角破壊（弱点露出＆レーザー短縮）' },
      SWORD: { hp: 620, label: '大剣破損（剣火力ダウン）' },
    });
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 18;
    this.windupDur = 30;
    this.recoverDur = 20;
    this.swordStuck = false;
    this.currentPattern = '';
    this.lastPattern = '';
    this.isParryable = false;
    this.isUnblockable = false;
    this.bodyDropY = 0;
    this.torsoTilt = 0;
    this.headPitch = 0;
    this.bodyScaleX = 1;
    this.bodyScaleY = 1;
    this.walkCycle = 0;
    this.walkStepFlag = 1;
    this.flinchTimer = 0;
    this.frontFootX = 0;
    this.frontFootLift = 0;
    this.backFootX = 0;
    this.backFootLift = 0;
    this.capeNodes = Array.from({ length: 6 }, (_, i) => ({ x: 40 + i * 10, y: 100 + i * 18 }));
    this.laserActive = false;
    this.closeTicks = 0;
    this.slamImpactDone = false;
    this.shockProjectiles = [];
    this.swordWaves = [];
    this.debris = [];
    this.floorCracks = [];
    this.groundChunks = [];
    this.swordTrail = [];
    this.swordRibbon = [];
    this.hitFlash = 0;
    this.comboHitsLeft = 0;
    this.armAngleFist = 1.88;
    this.armAngleSword = 1.24;
    this.swordRot = -0.35;
    this.updateParts();
  },

  setupMovie() {
    this.reset();
    this.x = 724;
    this.jumpY = 360;
    this.bodyDropY = 62;
    this.torsoTilt = -0.26;
    this.headPitch = 0.24;
    this.armAngleSword = -2.85;
    this.swordRot = 0.12;
    this.armAngleFist = 2.05;
    this.frontFootX = -16;
    this.backFootX = 16;
    this.floorCracks = [];
    this.groundChunks = [];
    this.swordTrail = [];
    this.swordRibbon = [];
    this.updateParts();
  },

  updateVisualEffects(dt) {
    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      this.floorCracks[i].life += dt;
      if (this.floorCracks[i].life >= this.floorCracks[i].maxLife) this.floorCracks.splice(i, 1);
    }
    for (let i = this.groundChunks.length - 1; i >= 0; i--) {
      const gc = this.groundChunks[i];
      gc.x += gc.vx * dt;
      gc.y += gc.vy * dt;
      gc.vy += 0.26 * dt;
      if (gc.y >= GY()) {
        gc.y = GY();
        gc.vy *= -0.42;
        gc.vx *= 0.72;
      }
      gc.life += dt;
      if (gc.life >= gc.maxLife) this.groundChunks.splice(i, 1);
    }
    for (let i = this.swordTrail.length - 1; i >= 0; i--) {
      this.swordTrail[i].life -= dt;
      if (this.swordTrail[i].life <= 0) this.swordTrail.splice(i, 1);
    }
    for (let i = this.swordRibbon.length - 1; i >= 0; i--) {
      this.swordRibbon[i].life -= dt;
      if (this.swordRibbon[i].life <= 0) this.swordRibbon.splice(i, 1);
    }
  },

  updateMovie(t, flags) {
    this.breathPhase += 0.035;
    this.bodyScaleX = lerp(this.bodyScaleX, 1, 0.14);
    this.bodyScaleY = lerp(this.bodyScaleY, 1, 0.14);

    if (t < 26) {
      Effects.camX = lerp(Effects.camX, 420, 0.065);
      if (t >= 10) {
        Effects.shakeMag = Math.max(Effects.shakeMag, 1.5);
        if (Math.random() < 0.75) {
          Effects.spawnParticles(this.x + (Math.random() - 0.5) * 44, GY() - 4 - Math.random() * 14, '#66ddff', 1, 2.2, 1.6, -0.04);
        }
      }
    } else if (t < 52) {
      Effects.camX = lerp(Effects.camX, 420, 0.1);
      this.jumpY = Math.max(0, this.jumpY - 19);
      if (this.jumpY > 0 && Math.random() < 0.9) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 38, GY() - this.jumpY - 40, '#66eeff', 2, 2.4, 1.8, -0.08);
      }
      if (this.jumpY === 0 && !flags.landed) {
        flags.landed = true;
        this.bodyDropY = 68;
        this.torsoTilt = -0.3;
        this.headPitch = 0.34;
        this.bodyScaleX = 1.18;
        this.bodyScaleY = 0.82;
        Sound.bossSlam();
        Effects.shakeMag = 11;
        Effects.triggerFlash(0.32, '#66ddff');
        Effects.triggerZoom(1.07, 14);
        Effects.addShockwave(this.x, GY(), '#66ccff', 195, 4);
        Effects.addShockwave(this.swordMidPos.x, GY(), '#ffffff', 115, 2.5);
        this.spawnGroundDestruction(this.x, false);
        this.spawnGroundDestruction(this.swordMidPos.x, false);
        Effects.spawnParticles(this.x, GY() - 4, '#88ddff', 36, 5.0, 2.5, 0.1);
      }
    } else if (t < 88) {
      this.bodyDropY = lerp(this.bodyDropY, 64, 0.12);
      this.torsoTilt = lerp(this.torsoTilt, -0.26, 0.12);
      this.headPitch = lerp(this.headPitch, 0.28, 0.12);
      this.armAngleSword = lerp(this.armAngleSword, -2.85, 0.15);
      this.swordRot = lerp(this.swordRot, 0.1, 0.15);
      this.armAngleFist = lerp(this.armAngleFist, 2.02, 0.15);
      if (Math.random() < 0.45) {
        Effects.spawnParticles(this.corePos!.x + (Math.random() - 0.5) * 24, this.corePos!.y + (Math.random() - 0.5) * 18, '#55ddff', 1, 1.8, 1.5, -0.04);
      }
    } else if (t < 118) {
      this.bodyDropY = lerp(this.bodyDropY, 4, 0.11);
      this.torsoTilt = lerp(this.torsoTilt, 0.04, 0.11);
      this.headPitch = lerp(this.headPitch, 0.08, 0.11);
      this.armAngleFist = lerp(this.armAngleFist, 1.88, 0.12);
      if (t === 94) {
        Sound.swordSwing();
        Sound.bossStep();
        Effects.shakeMag = Math.max(Effects.shakeMag, 4.8);
        this.spawnGroundDestruction(this.swordMidPos.x, false);
      }
      if (t >= 92) {
        this.armAngleSword = lerp(this.armAngleSword, 0.65, 0.15);
        this.swordRot = lerp(this.swordRot, -0.65, 0.15);
        if (t < 108) {
          this.swordTrail.push({ x1: this.swordMidPos.x, y1: this.swordMidPos.y, x2: this.swordTipPos.x, y2: this.swordTipPos.y, life: 9 });
          this.swordRibbon.push({
            handX: this.swordHandPos.x,
            handY: this.swordHandPos.y,
            midX: this.swordMidPos.x,
            midY: this.swordMidPos.y,
            tipX: this.swordTipPos.x,
            tipY: this.swordTipPos.y,
            life: 10,
          });
        }
      }
    } else if (t < 146) {
      const stepP = Math.min(1, (t - 118) / 22);
      this.x = lerp(724, 680, stepP);
      this.frontFootLift = stepP < 1 ? Math.sin(stepP * Math.PI) * 20 : 0;
      this.frontFootX = lerp(-16, -5, stepP);
      this.backFootX = lerp(16, 5, stepP);
      this.bodyDropY = lerp(this.bodyDropY, stepP < 0.9 ? 10 : 0, 0.18);
      this.torsoTilt = lerp(this.torsoTilt, -0.05, 0.14);
      this.armAngleSword = lerp(this.armAngleSword, 1.18, 0.12);
      this.swordRot = lerp(this.swordRot, -0.45, 0.12);
      if (t === 140) {
        this.frontFootLift = 0;
        Sound.bossStep();
        Effects.shakeMag = Math.max(Effects.shakeMag, 5.2);
        Effects.addShockwave(this.x - 24, GY(), '#66aadd', 58, 2);
        Effects.spawnParticles(this.x - 24, GY() - 2, '#7799bb', 14, 3.0, 2);
      }
    } else if (t < 196) {
      this.x = 680;
      this.frontFootLift = 0;
      if (!flags.eyeFlashed) {
        flags.eyeFlashed = true;
        Sound.eyeFlash();
        Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#66ffff', 24, 4.4, 2, 0.02);
      }
      this.armAngleSword = lerp(this.armAngleSword, -1.45, 0.15);
      this.swordRot = lerp(this.swordRot, 2.75, 0.15);
      this.armAngleFist = lerp(this.armAngleFist, 2.25, 0.14);
      this.torsoTilt = lerp(this.torsoTilt, 0.18, 0.12);
      this.headPitch = lerp(this.headPitch, -0.16, 0.12);
      if (t < 164) {
        this.swordTrail.push({ x1: this.swordMidPos.x, y1: this.swordMidPos.y, x2: this.swordTipPos.x, y2: this.swordTipPos.y, life: 9 });
        this.swordRibbon.push({
          handX: this.swordHandPos.x,
          handY: this.swordHandPos.y,
          midX: this.swordMidPos.x,
          midY: this.swordMidPos.y,
          tipX: this.swordTipPos.x,
          tipY: this.swordTipPos.y,
          life: 10,
        });
      }
      if (t >= 165 && !flags.roared) {
        flags.roared = true;
        this.bodyScaleX = 0.92;
        this.bodyScaleY = 1.1;
        Sound.bossRoar();
        Effects.shakeMag = 8.5;
        Effects.triggerZoom(1.11, 22);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#44ccff', 235, 4);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffffff', 135, 2.5);
        Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#77eeff', 36, 5.4, 2.4);
      }
      if (t >= 165 && Math.random() < 0.7) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 90, GY() - 8 - Math.random() * 140, '#66ddff', 1, 2.4, 1.8, -0.06);
      }
    } else if (t < 235) {
      this.torsoTilt = lerp(this.torsoTilt, 0, 0.1);
      this.headPitch = lerp(this.headPitch, 0, 0.1);
      this.bodyDropY = lerp(this.bodyDropY, 0, 0.12);
      this.armAngleSword = lerp(this.armAngleSword, 1.24, 0.11);
      this.swordRot = lerp(this.swordRot, -0.35, 0.11);
      this.armAngleFist = lerp(this.armAngleFist, 1.88, 0.11);
    } else if (t < 275) {
      const targetCam = Math.max(0, Math.min(WW() - Const.PW, 220 * 0.55 + this.x * 0.45 - Const.PW / 2));
      Effects.camX = lerp(Effects.camX, targetCam, 0.12);
    } else {
      return true;
    }
    this.updateVisualEffects(1);
    this.updateCape(1);
    this.updateParts();
    return false;
  },

  updateCape(dt) {
    const gy = GY();
    const anchor = this.upperToLocal(42, gy - 164 + Math.sin(this.breathPhase) * 2);
    this.capeNodes[0].x = anchor.lx;
    this.capeNodes[0].y = anchor.ly;
    const p2 = this.phase === 2;
    const flutter = p2 ? 1.55 : 0.75;
    const windBack = Math.max(0.7, Math.abs(this.vx) * 0.55 + (this.state === 'WINDUP' ? 1.15 : 0.7));
    for (let i = 1; i < this.capeNodes.length; i++) {
      const prev = this.capeNodes[i - 1];
      const cur = this.capeNodes[i];
      const wave = Math.sin(performance.now() * (p2 ? 0.012 : 0.007) + i * 0.9) * flutter;
      cur.x += (windBack * 0.9 + wave * 0.3) * dt;
      cur.y += (1.15 + Math.cos(performance.now() * 0.008 + i) * 0.35) * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const segLen = 17;
      const d = Math.hypot(dx, dy) || 1;
      cur.x = prev.x + (dx / d) * segLen;
      cur.y = Math.min(gy - 3, prev.y + (dy / d) * segLen);
    }
  },

  updateParts() {
    const b = Math.sin(this.breathPhase) * 3;
    const gy = GY();
    if (this.state === 'IDLE' || this.state === 'MOVE') {
      const walkSwing = this.state === 'MOVE' ? Math.sin(this.walkCycle) * 0.11 : 0;
      this.armAngleFist = 1.88 + Math.sin(this.breathPhase * 0.8) * 0.1 - walkSwing;
      this.armAngleSword = 1.24 - Math.sin(this.breathPhase * 0.8) * 0.1 + walkSwing * 0.75;
      this.swordRot = -0.35 + Math.sin(this.breathPhase * 0.8) * 0.08 + walkSwing * 0.2;
    }

    const headLoc = this.upperToLocal(0, gy - 196 + b);
    const coreLoc = this.upperToLocal(0, gy - 128 + b * 0.7);
    const fShLoc = this.upperToLocal(-52, gy - 154 + b);
    const sShLoc = this.upperToLocal(50, gy - 154 + b);

    const headW = this.localToWorld(headLoc.lx, headLoc.ly);
    const coreW = this.localToWorld(coreLoc.lx, coreLoc.ly);
    this.headPos!.x = headW.x;
    this.headPos!.y = headW.y;
    this.corePos!.x = coreW.x;
    this.corePos!.y = coreW.y;

    this.fistShoulderLocal = { x: fShLoc.lx, y: fShLoc.ly };
    this.swordShoulderLocal = { x: sShLoc.lx, y: sShLoc.ly };
    this.fistShoulderPos = this.localToWorld(fShLoc.lx, fShLoc.ly);
    this.swordShoulderPos = this.localToWorld(sShLoc.lx, sShLoc.ly);

    const armLen = 112;
    const lFistX = fShLoc.lx + Math.cos(this.armAngleFist) * armLen;
    const lFistY = Math.min(gy - 10 - this.jumpY, fShLoc.ly + Math.sin(this.armAngleFist) * armLen);
    this.fistHandLocal = { x: lFistX, y: lFistY };
    const wFist = this.localToWorld(lFistX, lFistY);
    this.fistPos.x = wFist.x;
    this.fistPos.y = wFist.y;

    const lSwX = sShLoc.lx + Math.cos(this.armAngleSword) * armLen;
    const lSwY = Math.min(gy - 10 - this.jumpY, sShLoc.ly + Math.sin(this.armAngleSword) * armLen);
    this.swordHandLocal = { x: lSwX, y: lSwY };
    this.swordHandPos = this.localToWorld(lSwX, lSwY);

    const swDirX = -Math.sin(this.swordRot);
    const swDirY = Math.cos(this.swordRot);
    this.swordMidPos = this.localToWorld(lSwX + swDirX * 72, Math.min(gy - 4, lSwY + swDirY * 72));
    this.swordTipPos = this.localToWorld(lSwX + swDirX * 142, Math.min(gy + 10, lSwY + swDirY * 142));

    const frontFootLX = -28 + this.frontFootX;
    const frontFootLY = gy - this.jumpY - this.frontFootLift;
    this.stompFootWorldPos = this.localToWorld(frontFootLX, frontFootLY);
  },

  getWireTargets() {
    return [
      { x: this.headPos!.x, y: this.headPos!.y, type: 'BOSS_HEAD' },
      { x: this.corePos!.x, y: this.corePos!.y, type: 'BOSS_CORE' },
      { x: this.x - 44 * this.facing, y: this.corePos!.y - 26, type: 'BOSS_SHOULDER' },
    ];
  },

  getHitTargets() {
    if (this.jumpY > 80) return [];
    const headBroken = this.partBreaker && this.partBreaker.isBroken('HEAD');
    const list: HitTarget[] = [
      { id: 'HEAD', x: this.headPos!.x, y: this.headPos!.y, r: this.headPos!.r + 4, mult: headBroken ? 1.9 : 1.7, crit: true },
      { id: 'CORE', x: this.corePos!.x, y: this.corePos!.y, r: this.corePos!.r + 3, mult: 1.55, crit: true },
    ];
    if (this.swordMidPos.y > GY() - 120) {
      list.push({ id: 'SWORD', x: this.swordMidPos.x, y: this.swordMidPos.y, r: 22, mult: 1.0, crit: false });
    }
    list.push(
      { id: 'BODY', x: this.corePos!.x, y: this.corePos!.y + 10, r: 44, mult: 0.72, crit: false },
      { id: 'LOWER', x: this.x, y: GY() - 36, r: 40, mult: 0.42, crit: false, postureMult: 0.35 }
    );
    return list;
  },

  isFatalReady() {
    return this.state === 'STAGGER' && !this.fatalTaken;
  },

  getFatalPos() {
    return { x: this.corePos!.x, y: this.corePos!.y };
  },

  addPosture(amount) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'PHASE_CHANGE') return;
    this.postureDelay = 120;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    if (this.posture >= this.maxPosture) {
      this.posture = 0;
      this.fatalTaken = false;
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.laserActive = false;
      this.swordStuck = false;
      this.comboHitsLeft = 0;
      this.frontFootLift = 0;
      this.backFootLift = 0;
      this.flinchTimer = 16;
      if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
      Sound.bossSlam();
      Effects.triggerHitStop(9, 6.5);
      Effects.triggerZoom(1.08, 14);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe055', 135, 3);
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 16, 'STANCE BROKEN!! 致命チャンス！', '#ffe055', 28);
    }
  },

  updatePosture(dt) {
    if (this.state !== 'STAGGER' && this.state !== 'DEAD') {
      if (this.postureDelay > 0) this.postureDelay -= dt;
      else if (this.posture > 0) this.posture = Math.max(0, this.posture - 0.22 * dt);
    }
  },

  onFatalHit() {
    this.fatalTaken = true;
    this.posture = 0;
    this.flinchTimer = 20;
    this.bodyScaleX = 1.12;
    this.bodyScaleY = 0.88;
    if (this.state === 'STAGGER') {
      this.stateTimer = Math.max(this.stateTimer ?? 0, 118);
    }
  },

  getStaggerRatio() {
    if (this.state !== 'STAGGER') return 0;
    return Math.max(0, Math.min(1, (145 - (this.stateTimer ?? 0)) / 145));
  },

  onHeavyFlinch(knockDir) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'PHASE_CHANGE') return;
    const smallMoves = ['QUICK_FIST', 'SWORD_SWEEP'];
    const interruptibleWindup =
      this.state === 'WINDUP' && smallMoves.includes(this.currentPattern) && (this.stateTimer ?? 0) < this.windupDur * 0.5;
    if (this.state === 'IDLE' || this.state === 'MOVE' || interruptibleWindup) {
      this.state = 'RECOVER';
      this.stateTimer = 0;
      this.recoverDur = 24;
      this.isParryable = false;
      this.isUnblockable = false;
      this.frontFootLift = 0;
      this.flinchTimer = 16;
      this.torsoTilt = 0.24;
      this.headPitch = 0.22;
      this.vx = knockDir * 2.2;
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 18, 'FLINCH!!', '#ffdd55', 22);
    }
  },

  onHit(dmg, hitX, hitY, isCrit, label, _targetRef, partId) {
    if (this.state === 'DEAD') return;
    if (this.state === 'STAGGER') dmg = Math.round(dmg * 1.45);
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 5;
    if (isCrit) {
      this.bodyScaleX = 1.04;
      this.bodyScaleY = 0.96;
    }
    Sound.hit(isCrit);
    Effects.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#66e0ff', isCrit ? 16 : 8, isCrit ? 4.2 : 2.8, isCrit ? 2.5 : 1.5);
    Effects.spawnFloatingText(
      hitX + (Math.random() - 0.5) * 14,
      hitY - 8,
      label || `${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#ffdd44' : '#ffffff',
      isCrit ? 26 : 18
    );

    if (this.partBreaker && (partId === 'HEAD' || partId === 'SWORD')) {
      const brokenNow = this.partBreaker.damage(partId, dmg, hitX, hitY);
      if (brokenNow && this.state !== 'STAGGER' && this.state !== 'PHASE_CHANGE') {
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.recoverDur = 48;
        this.isParryable = false;
        this.isUnblockable = false;
        this.laserActive = false;
        this.frontFootLift = 0;
        this.flinchTimer = 26;
        this.torsoTilt = 0.28;
        this.headPitch = 0.26;
        this.bodyScaleX = 1.1;
        this.bodyScaleY = 0.9;
        this.addPosture!(45);
      }
    }

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
      this.phase = 2;
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      this.maxPosture = 210;
      this.posture = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.laserActive = false;
      this.jumpY = 0;
      this.frontFootLift = 0;
      this.backFootLift = 0;
      this.swordStuck = false;
      if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
      Sound.bossSlam();
      Effects.triggerHitStop(10, 6);
      Effects.triggerFlash(0.5, '#ff3322');
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ff4422', 180, 3);
      Effects.spawnFloatingText(this.x, this.headPos!.y - 16, 'PHASE 2: 深淵翼覚醒！', '#ff5533', 32);
    }
    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      this.laserActive = false;
      this.jumpY = 0;
      this.frontFootLift = 0;
      this.backFootLift = 0;
      Effects.triggerSlowMo(50, 0.25);
      Effects.triggerFlash(0.7, '#ffffff');
      Effects.triggerHitStop(14, 8);
      Sound.ultimate(true);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffaa33', 220, 4);
    }
  },

  onParried(knockDir) {
    this.addPosture!(55);
    if (this.state === 'STAGGER') return;
    this.flinchTimer = 18;
    this.torsoTilt = 0.22;
    this.headPitch = 0.16;

    if ((this.currentPattern === 'CROSS_COMBO' || this.currentPattern === 'TRIPLE_FRENZY') && (this.comboHitsLeft ?? 0) > 1) {
      this.hitFlash = 5;
    } else {
      if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
      this.state = 'RECOVER';
      this.stateTimer = 0;
      this.recoverDur = 32;
      this.isParryable = false;
      this.isUnblockable = false;
      this.vx = knockDir * 1.6;
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 12, 'PARRIED! (体幹削り)', '#ffe066', 22);
    }
  },

  isPlayerInFront(player, backMargin = -18) {
    return (player.x - this.x) * this.facing >= backMargin;
  },

  spawnGroundDestruction(impactX, p2) {
    const gy = GY();
    const x = Math.max(24, Math.min(WW() - 24, impactX));
    const branches: FloorCrackBranch[] = [];
    for (let i = 0; i < 7; i++) {
      const dir = i === 0 ? 0 : i % 2 === 0 ? 1 : -1;
      const sx = x + dir * (3 + Math.random() * 14);
      const sy = gy + 1 + Math.random() * 4;
      const mx = sx + dir * (10 + Math.random() * 18) + (Math.random() - 0.5) * 10;
      const my = sy + 6 + Math.random() * 9;
      const ex = mx + dir * (8 + Math.random() * 14) + (Math.random() - 0.5) * 8;
      const ey = Math.min(Const.PH - 2, my + 5 + Math.random() * 8);
      branches.push({ x1: sx, y1: sy, x2: mx, y2: my, w: i < 3 ? 2 : 1 });
      branches.push({ x1: mx, y1: my, x2: ex, y2: ey, w: 1 });
    }
    this.floorCracks.push({
      x,
      branches,
      life: 0,
      maxLife: 210,
      glowCol: p2 ? '#ff5522' : '#55ccff',
    });

    const chunkCols = ['#2b324e', '#48547a', '#1b2033', p2 ? '#ff6633' : '#66ddff'];
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI * (0.12 + Math.random() * 0.76);
      const spd = 2.4 + Math.random() * 4.4;
      this.groundChunks.push({
        x: x + (Math.random() - 0.5) * 20,
        y: gy - 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        size: i % 4 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
        color: chunkCols[i % chunkCols.length],
        life: 0,
        maxLife: 40 + Math.random() * 24,
      });
    }
  },

  chooseAttack(player) {
    this.facing = player.x < this.x ? -1 : 1;
    this.hitPlayerThisAttack = false;
    this.slamImpactDone = false;
    this.swordStuck = false;
    this.swordTrail = [];
    this.swordRibbon = [];
    if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;

    const dist = Math.abs(player.x - this.x);
    const p2 = this.phase === 2;
    let pool: string[] = [];

    const playerInAir = player.y < GY() - 38;
    if (playerInAir && dist < 185 && Math.random() < 0.78) {
      pool.push('ANTI_AIR_SLASH', 'ANTI_AIR_PULSE', 'ANTI_AIR_SLASH');
    } else if (dist < 62 && this.closeTicks > 24) {
      pool.push('SHOCK_BURST', 'SHOCK_BURST', 'STOMP');
    } else if (dist <= 190) {
      pool.push('QUICK_FIST', 'SWORD_SWEEP', 'DELAY_SLAM', 'STOMP');
      pool.push(p2 ? 'TRIPLE_FRENZY' : 'CROSS_COMBO');
      if (p2) pool.push('METEOR_DROP', 'LASER', 'DELAY_SLAM');
    } else {
      pool.push('THRUST_CHARGE', 'THRUST_CHARGE', 'SWORD_SWEEP', 'STOMP');
      if (p2) pool.push('LASER', 'METEOR_DROP');
    }

    pool = pool.filter((p) => p !== this.lastPattern);
    if (pool.length === 0) pool = [dist <= 190 ? 'DELAY_SLAM' : 'THRUST_CHARGE'];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.currentPattern = pick;
    this.lastPattern = pick;
    this.state = 'WINDUP';
    this.stateTimer = 0;

    this.isUnblockable = ['STOMP', 'LASER', 'METEOR_DROP', 'ANTI_AIR_PULSE', 'SHOCK_BURST'].includes(pick);
    this.isParryable = !this.isUnblockable;
    this.comboHitsLeft = pick === 'CROSS_COMBO' ? 2 : pick === 'TRIPLE_FRENZY' ? 3 : 1;

    const timingMap: Record<string, { w: number; r: number }> = {
      QUICK_FIST: { w: 25, r: 18 },
      SHOCK_BURST: { w: 28, r: 24 },
      SWORD_SWEEP: { w: 30, r: 24 },
      DELAY_SLAM: { w: 54, r: 46 },
      CROSS_COMBO: { w: 26, r: 38 },
      TRIPLE_FRENZY: { w: 24, r: 44 },
      THRUST_CHARGE: { w: 36, r: 38 },
      STOMP: { w: 36, r: 28 },
      LASER: { w: 46, r: 32 },
      METEOR_DROP: { w: 34, r: 68 },
      ANTI_AIR_SLASH: { w: 22, r: 24 },
      ANTI_AIR_PULSE: { w: 26, r: 24 },
    };
    const tm = timingMap[pick] || { w: 30, r: 24 };
    this.windupDur = p2 ? Math.round(tm.w * 0.9) : tm.w;
    this.recoverDur = tm.r;

    if (pick === 'SHOCK_BURST') this.closeTicks = 0;
    if (pick === 'METEOR_DROP') {
      if (p2) this.windupDur *= 2;
      this.meteorTargetX = Math.max(85, Math.min(WW() - 85, player.x));
    }
    if (pick === 'THRUST_CHARGE') {
      // 突進移動距離と傾き込みの大剣リーチ終点を一致させ、予兆ラインを超過しないようにする
      const dashDist = 158;
      this.thrustStartX = this.x;
      this.thrustEndX = Math.max(65, Math.min(WW() - 65, this.x + this.facing * dashDist));
      this.thrustTipEndX = Math.max(12, Math.min(WW() - 12, this.thrustEndX + this.facing * 171));
    }
    Sound.bossWarn(this.isUnblockable);
  },

  finishCombo(player) {
    if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
    if ((this.comboHitsLeft ?? 0) > 1) {
      this.comboHitsLeft!--;
      this.hitPlayerThisAttack = false;
      this.slamImpactDone = false;
      this.facing = player.x < this.x ? -1 : 1;
      this.state = 'WINDUP';
      this.stateTimer = 0;
      this.windupDur = this.currentPattern === 'TRIPLE_FRENZY' && this.comboHitsLeft === 1 ? 26 : 18;
      Sound.bossWarn(false);
    } else {
      this.state = 'RECOVER';
      this.stateTimer = 0;
    }
  },

  swordDamageMult() {
    return this.partBreaker && this.partBreaker.isBroken('SWORD') ? 0.85 : 1.0;
  },

  update(dt, player) {
    this.breathPhase += 0.045 * dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.2 * dt);

    // 伸縮スケールと頭部ピッチの自然復帰
    this.bodyScaleX = lerp(this.bodyScaleX, 1, 0.16 * dt);
    this.bodyScaleY = lerp(this.bodyScaleY, 1, 0.16 * dt);
    this.headPitch = lerp(this.headPitch, 0, 0.14 * dt);

    if (Math.abs(player.x - this.x) < 58 && player.y > GY() - 75 && this.state !== 'STAGGER' && this.state !== 'DEAD') {
      this.closeTicks += dt;
    } else {
      this.closeTicks = Math.max(0, this.closeTicks - 0.5 * dt);
    }

    const p2 = this.phase === 2;
    const spdScale = p2 ? 1.15 : 1.0;
    const swMult = this.swordDamageMult();

    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.bodyDropY = Math.min(98, curT * 0.95);
      this.torsoTilt = lerp(this.torsoTilt, -0.52, 0.06);
      this.headPitch = 0.35;
      this.armAngleSword = lerp(this.armAngleSword, 2.05, 0.08);
      this.swordRot = lerp(this.swordRot, 1.5, 0.08);
      this.armAngleFist = lerp(this.armAngleFist, 2.35, 0.08);
      if (Math.random() < 0.72) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 90, GY() - 35 - Math.random() * 100, '#ff8833', 5, 3.4, 2);
      }
      if ((prevT < 42 && curT >= 42) || (prevT < 82 && curT >= 82) || (prevT < 115 && curT >= 115)) {
        const isFinal = curT >= 115;
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, isFinal ? 11 : 5);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, isFinal ? '#ffe066' : '#ff5522', isFinal ? 220 : 120, isFinal ? 4 : 2.5);
        Effects.spawnParticles(this.corePos!.x, this.corePos!.y, isFinal ? '#ffe066' : '#ff6622', isFinal ? 36 : 18, 5, 2.5);
        if (isFinal) {
          Effects.triggerFlash(0.45, '#ffaa44');
          Effects.triggerZoom(1.1, 18);
        }
      }
      this.updateCape(dt);
      this.updateParts();
      return;
    }

    const prevT = this.stateTimer ?? 0;
    this.stateTimer = prevT + dt * spdScale;
    const t = this.stateTimer;

    if (this.state === 'IDLE') {
      this.bodyDropY *= 0.86;
      this.jumpY *= 0.85;
      this.torsoTilt = lerp(this.torsoTilt, Math.sin(this.breathPhase) * 0.025, 0.14);
      this.frontFootX = lerp(this.frontFootX, -5, 0.16);
      this.backFootX = lerp(this.backFootX, 5, 0.16);
      this.frontFootLift = lerp(this.frontFootLift, 0, 0.25);
      this.backFootLift = lerp(this.backFootLift, 0, 0.25);
      this.swordStuck = false;
      if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
      this.facing = player.x < this.x ? -1 : 1;
      if (t > (p2 ? 15 : 22)) {
        if (Math.abs(player.x - this.x) > 210 && Math.random() < 0.45) {
          this.state = 'MOVE';
          this.stateTimer = 0;
          this.walkCycle = 0.05;
          this.walkStepFlag = 0;
        } else {
          this.chooseAttack(player);
        }
      }
    } else if (this.state === 'MOVE') {
      const dir = player.x < this.x ? -1 : 1;
      this.facing = dir;

      // 巨人らしい重い歩調：軸足を地面に固定し、体重移動と着地の沈み込みを連動させる
      const walkSpd = p2 ? 0.068 : 0.054;
      this.walkCycle += walkSpd * dt;
      const tau = Math.PI * 2;
      const cyc = ((this.walkCycle % tau) + tau) % tau;
      const halfIdx = cyc < Math.PI ? 0 : 1;
      const u = (cyc - halfIdx * Math.PI) / Math.PI;

      // 踏み込み時は溜め、蹴り出しで前へ進む重厚な推進カーブ
      const strideLen = 36;
      const pushRate = 0.35 + 1.05 * Math.sin(u * Math.PI);
      const pushMean = 0.35 + 2.1 / Math.PI;
      const stepDx = (strideLen / (Math.PI * pushMean)) * walkSpd * pushRate * dt;
      this.x = Math.max(85, Math.min(WW() - 85, this.x + dir * stepDx));

      const travelFrac = (0.35 * u + (1.05 / Math.PI) * (1 - Math.cos(u * Math.PI))) / pushMean;
      const swingU = u < 0.14 ? 0 : (1 - Math.cos(((u - 0.14) / 0.86) * Math.PI)) * 0.5;
      const swingLift = Math.pow(Math.sin(u * Math.PI), 0.75) * 12;

      const targetFrontX = halfIdx === 0 ? lerp(16, -20, swingU) : lerp(-20, 16, travelFrac);
      const targetBackX = halfIdx === 1 ? lerp(16, -20, swingU) : lerp(-20, 16, travelFrac);
      const targetFrontLift = halfIdx === 0 ? swingLift : 0;
      const targetBackLift = halfIdx === 1 ? swingLift : 0;

      const footGain = Math.min(1, 0.22 + t * 0.08);
      this.frontFootX = lerp(this.frontFootX, targetFrontX, footGain);
      this.backFootX = lerp(this.backFootX, targetBackX, footGain);
      this.frontFootLift = lerp(this.frontFootLift, targetFrontLift, footGain);
      this.backFootLift = lerp(this.backFootLift, targetBackLift, footGain);

      // 着地瞬間の重い膝の沈み込み＋歩幅に応じた自然な重心低下
      const plantSink = u < 0.32 ? Math.sin((u / 0.32) * Math.PI) * 7.5 : 0;
      const strideSink = Math.sin(u * Math.PI) * 4.5;
      this.bodyDropY = lerp(this.bodyDropY, 2 + plantSink + strideSink, 0.32);
      this.torsoTilt = lerp(this.torsoTilt, -0.065 - Math.sin(u * Math.PI) * 0.035 + (u < 0.22 ? 0.03 : 0), 0.15);

      if (halfIdx !== this.walkStepFlag) {
        this.walkStepFlag = halfIdx;
        const plantedLocalX = halfIdx === 1 ? -48 : 8;
        const plantedWorldX = this.x + plantedLocalX * -this.facing;
        Sound.bossStep();
        Effects.shakeMag = Math.max(Effects.shakeMag, 2.8);
        Effects.spawnParticles(plantedWorldX, GY() - 2, '#7788aa', 8, 2.4, 2.0);
        Effects.addShockwave(plantedWorldX, GY(), p2 ? '#ff5522' : '#66aadd', 38, 1.5);
      }

      const distNow = Math.abs(player.x - this.x);
      if (distNow < 120 || (distNow < 155 && (u < 0.14 || u > 0.88)) || t > 110) {
        this.chooseAttack(player);
      }
    } else if (this.state === 'PHASE_CHANGE') {
      Effects.camX = lerp(Effects.camX, Math.max(0, Math.min(WW() - Const.PW, this.x - Const.PW / 2)), 0.1);
      if (t < 48) {
        this.bodyDropY = lerp(this.bodyDropY, 52, 0.14);
        this.torsoTilt = lerp(this.torsoTilt, -0.22, 0.14);
        this.headPitch = 0.25;
        this.bodyScaleX = 1.05;
        this.bodyScaleY = 0.93;
        this.armAngleSword = lerp(this.armAngleSword, 0.95, 0.12);
        this.swordRot = lerp(this.swordRot, -0.5, 0.12);
        this.armAngleFist = lerp(this.armAngleFist, 2.35, 0.12);
        if (Math.random() < 0.7) {
          const ang = Math.random() * Math.PI * 2;
          Effects.spawnParticles(this.corePos!.x + Math.cos(ang) * 44, this.corePos!.y + Math.sin(ang) * 44, '#ff4422', 2, 1.5, 2, -0.02);
        }
      } else {
        this.bodyDropY = lerp(this.bodyDropY, -8, 0.18);
        this.torsoTilt = lerp(this.torsoTilt, 0.26, 0.18);
        this.headPitch = -0.22;
        this.armAngleSword = lerp(this.armAngleSword, -1.65, 0.16);
        this.swordRot = lerp(this.swordRot, 3.0, 0.16);
        this.armAngleFist = lerp(this.armAngleFist, -0.95, 0.16);
      }
      if (t < 18 && Math.abs(player.x - this.x) < 175) player.vx = (player.x < this.x ? -1 : 1) * 4.5;
      if (prevT < 48 && t >= 48) {
        this.bodyScaleX = 0.92;
        this.bodyScaleY = 1.12;
        Sound.bossRoar();
        Sound.eyeFlash();
        Effects.shakeMag = 8;
        Effects.triggerZoom(1.12, 24);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ff4422', 235, 4);
        Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#ff5522', 40, 5.8, 2.5);
      }
      if (t > 106) {
        this.bodyDropY = 0;
        this.torsoTilt = 0;
        this.headPitch = 0;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'STAGGER') {
      this.bodyDropY = lerp(this.bodyDropY, 82, 0.22);
      this.torsoTilt = lerp(this.torsoTilt, -0.3 + Math.sin(t * 0.2) * 0.02, 0.16);
      this.headPitch = 0.28;
      this.frontFootX = lerp(this.frontFootX, -22, 0.18);
      this.backFootX = lerp(this.backFootX, 24, 0.18);
      this.armAngleFist = lerp(this.armAngleFist, 2.45, 0.2);
      this.armAngleSword = lerp(this.armAngleSword, 1.35, 0.2);
      this.swordRot = lerp(this.swordRot, 0.5, 0.2);
      this.vx *= 0.85;
      this.x = Math.max(85, Math.min(WW() - 85, this.x + this.vx * dt));
      if (t > 145) {
        this.fatalTaken = false;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      const wd = this.windupDur;
      if (pat !== 'STOMP' && pat !== 'METEOR_DROP') {
        this.frontFootLift = lerp(this.frontFootLift, 0, 0.25);
        this.backFootLift = lerp(this.backFootLift, 0, 0.25);
      }

      if (pat === 'DELAY_SLAM') {
        // ③ 大剣を頭上へ高く掲げつつ体を後ろへ反らせ溜める
        this.armAngleSword = lerp(this.armAngleSword, -1.85, 0.18);
        this.swordRot = lerp(this.swordRot, 3.05, 0.18);
        this.armAngleFist = lerp(this.armAngleFist, 2.25, 0.15);
        this.torsoTilt = lerp(this.torsoTilt, 0.2, 0.14);
        this.headPitch = -0.1;
        this.frontFootX = lerp(this.frontFootX, -12, 0.14);
        this.backFootX = lerp(this.backFootX, 12, 0.14);
        if (t >= wd * 0.42 && t < wd * 0.92) {
          this.bodyDropY = lerp(this.bodyDropY, 16, 0.12);
          this.bodyScaleX = 1.05;
          this.bodyScaleY = 0.95;
          if (Math.random() < 0.5) Effects.spawnParticles(this.swordTipPos.x, this.swordTipPos.y, '#ffe066', 1, 2.0, 1.5);
        } else if (t < wd * 0.42) {
          this.bodyDropY = lerp(this.bodyDropY, 0, 0.15);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.slamImpactDone = false;
          BossUtil.recordYellowAttack();
          Sound.swordSwing();
        }
      } else if (
        pat === 'SWORD_SWEEP' ||
        (pat === 'CROSS_COMBO' && this.comboHitsLeft === 1) ||
        (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 2)
      ) {
        this.armAngleSword = lerp(this.armAngleSword, -0.35, 0.18);
        this.swordRot = lerp(this.swordRot, -1.7, 0.18);
        this.torsoTilt = lerp(this.torsoTilt, 0.18, 0.16);
        this.bodyDropY = lerp(this.bodyDropY, 0, 0.16);
        this.frontFootX = lerp(this.frontFootX, -10, 0.16);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          BossUtil.recordYellowAttack();
          Sound.swordSwing();
        }
      } else if (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 1) {
        this.armAngleSword = lerp(this.armAngleSword, -1.85, 0.18);
        this.swordRot = lerp(this.swordRot, 3.05, 0.18);
        this.torsoTilt = lerp(this.torsoTilt, 0.2, 0.16);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.slamImpactDone = false;
          BossUtil.recordYellowAttack();
          Sound.swordSwing();
        }
      } else if (
        pat === 'QUICK_FIST' ||
        (pat === 'CROSS_COMBO' && this.comboHitsLeft === 2) ||
        (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 3)
      ) {
        this.armAngleFist = lerp(this.armAngleFist, -1.55, 0.22);
        this.torsoTilt = lerp(this.torsoTilt, 0.15, 0.18);
        this.bodyDropY = lerp(this.bodyDropY, 16, 0.15);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          BossUtil.recordYellowAttack();
        }
      } else if (pat === 'THRUST_CHARGE') {
        // ⑥ 低姿勢ランジ構え：腰を落とし体を傾け、剣を背後水平に引く（左手は後ろへ引いてバランスを取る）
        this.armAngleSword = lerp(this.armAngleSword, 0.72, 0.22);
        this.swordRot = lerp(this.swordRot, 1.57, 0.24);
        this.armAngleFist = lerp(this.armAngleFist, 0.95, 0.2);
        this.bodyDropY = lerp(this.bodyDropY, 56, 0.2);
        this.torsoTilt = lerp(this.torsoTilt, -0.1, 0.18);
        this.frontFootX = lerp(this.frontFootX, -22, 0.18);
        this.backFootX = lerp(this.backFootX, 24, 0.18);
        this.bodyScaleX = 1.06;
        this.bodyScaleY = 0.94;
        if (Math.random() < 0.45) Effects.spawnParticles(this.swordTipPos.x, GY() - 8, '#ffaa44', 1, 2, 1.5);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          BossUtil.recordYellowAttack();
          Sound.swordSwing();
        }
      } else if (pat === 'SHOCK_BURST') {
        this.bodyDropY = lerp(this.bodyDropY, 32, 0.2);
        this.torsoTilt = lerp(this.torsoTilt, -0.14, 0.16);
        this.armAngleFist = lerp(this.armAngleFist, 0.4, 0.16);
        this.armAngleSword = lerp(this.armAngleSword, 0.5, 0.16);
        this.bodyScaleX = 1.07;
        this.bodyScaleY = 0.93;
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.torsoTilt = 0.18;
          this.bodyScaleX = 0.92;
          this.bodyScaleY = 1.1;
          Sound.bossSlam();
          Effects.triggerHitStop(7, 8);
          Effects.addShockwave(this.x, GY() - 24, '#ff3322', 118, 4);
          Effects.spawnParticles(this.x, GY() - 24, '#ff5533', 28, 5.5, 2.5);
          if (Math.abs(player.x - this.x) < 105 && player.y > GY() - 90) {
            player.receiveAttack(36, player.x < this.x ? -1 : 1, this.x, GY() - 24, false, this);
          }
        }
      } else if (pat === 'STOMP') {
        // ⑧ 片脚を高く振り上げ、上半身を後傾させバランスを取る踏みつけ溜め
        this.frontFootLift = lerp(this.frontFootLift, 48, 0.18);
        this.frontFootX = lerp(this.frontFootX, -14, 0.18);
        this.backFootX = lerp(this.backFootX, 10, 0.16);
        this.bodyDropY = lerp(this.bodyDropY, -4, 0.16);
        this.torsoTilt = lerp(this.torsoTilt, 0.18, 0.16);
        this.headPitch = -0.12;
        this.armAngleFist = lerp(this.armAngleFist, 0.85, 0.16);
        this.armAngleSword = lerp(this.armAngleSword, 0.75, 0.16);
        if (Math.random() < 0.35) {
          Effects.spawnParticles(this.stompFootWorldPos.x, this.stompFootWorldPos.y - 4, '#ff4422', 1, 1.5, 1.5);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.frontFootLift = 0;
          this.frontFootX = -22;
          this.bodyDropY = 30;
          this.torsoTilt = -0.16;
          this.bodyScaleX = 1.14;
          this.bodyScaleY = 0.86;
          const stompX = this.stompFootWorldPos.x;
          Sound.bossSlam();
          Effects.triggerHitStop(5, 6);
          Effects.addShockwave(stompX, GY(), '#ff3322', 120, 3);
          Effects.spawnHeavyImpact(stompX, GY() - 2, this.facing, '#ff5522');
          this.spawnGroundDestruction(stompX, true);
          if (Math.abs(player.x - this.x) < 96 && player.y > GY() - 34) {
            player.receiveAttack(30, player.x < this.x ? -1 : 1, stompX, GY() - 12, false, this);
          }
          this.shockProjectiles.push({ x: stompX - 14, vx: -5.0, life: 140 });
          this.shockProjectiles.push({ x: stompX + 14, vx: 5.0, life: 140 });
          // ⑧ 落石に事前予兆タイマーを付与して落下地点を可視化
          for (let i = 0; i < 6; i++) {
            const warnDur = 24 + i * 3;
            this.debris.push({
              x: Math.max(40, Math.min(WW() - 40, player.x + (Math.random() - 0.5) * 320)),
              y: -14,
              vy: 2.2 + Math.random() * 1.4,
              r: 6,
              warnTimer: warnDur,
              maxWarn: warnDur,
            });
          }
        }
      } else if (pat === 'LASER') {
        this.armAngleFist = lerp(this.armAngleFist, -1.1, 0.12);
        this.armAngleSword = lerp(this.armAngleSword, -1.8, 0.12);
        this.torsoTilt = lerp(this.torsoTilt, 0.14, 0.12);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.laserActive = true;
          this.laserAngle = this.facing < 0 ? Math.PI * 0.65 : Math.PI * 0.35;
          Sound.ultimate(false);
        }
      } else if (pat === 'METEOR_DROP') {
        this.jumpY = lerp(this.jumpY, 260, 0.18);
        this.x = lerp(this.x, this.meteorTargetX, 0.14);
        this.torsoTilt = lerp(this.torsoTilt, -0.18, 0.16);
        this.frontFootLift = lerp(this.frontFootLift, 20, 0.16);
        this.backFootLift = lerp(this.backFootLift, 16, 0.16);
        this.armAngleSword = lerp(this.armAngleSword, -1.9, 0.16);
        this.swordRot = lerp(this.swordRot, 2.9, 0.16);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.bossSlam();
        }
      } else if (pat === 'ANTI_AIR_SLASH') {
        this.armAngleSword = lerp(this.armAngleSword, 2.35, 0.22);
        this.swordRot = lerp(this.swordRot, 0.6, 0.22);
        this.bodyDropY = lerp(this.bodyDropY, 18, 0.16);
        this.torsoTilt = lerp(this.torsoTilt, -0.16, 0.18);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          BossUtil.recordYellowAttack();
          Sound.swordSwing();
        }
      } else if (pat === 'ANTI_AIR_PULSE') {
        this.bodyDropY = lerp(this.bodyDropY, 18, 0.16);
        this.torsoTilt = lerp(this.torsoTilt, 0.12, 0.16);
        this.armAngleFist = lerp(this.armAngleFist, -1.2, 0.15);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.bossSlam();
          Effects.triggerHitStop(5, 6);
          Effects.addShockwave(this.headPos!.x, this.headPos!.y + 15, '#ff3344', 140, 4);
          Effects.spawnParticles(this.headPos!.x, this.headPos!.y + 15, '#ff4422', 28, 5.5, 2.5);
          if (player.y < GY() - 32 && Math.hypot(player.x - this.x, player.y - 10 - (this.headPos!.y + 20)) < 145) {
            player.receiveAttack(36, player.x < this.x ? -1 : 1, this.headPos!.x, this.headPos!.y, false, this);
          }
        }
      }
    } else if (this.state === 'ATTACK') {
      const pat = this.currentPattern;

      if (pat === 'DELAY_SLAM' || (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 1)) {
        // ③ 前方頭上から全身を深く沈み込ませ、大剣を地面と水平(swordRot = PI/2)に叩きつける
        if (t < 7 && Math.abs(player.x - this.x) > 75 && this.isPlayerInFront(player)) {
          this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 2.6 * dt));
        }
        const swingProg = Math.min(1, t / 9);
        const armEase = Math.min(1, Math.pow(swingProg, 1.35));
        const bladeEase = Math.min(1, Math.pow(swingProg, 1.15));
        this.armAngleSword = lerp(-1.85, -3.96, armEase);
        this.swordRot = lerp(3.05, Math.PI / 2, bladeEase);
        this.torsoTilt = lerp(0.2, -0.28, armEase);
        this.bodyDropY = lerp(16, 74, armEase);
        this.frontFootX = lerp(-12, -26, armEase);
        this.backFootX = lerp(12, 22, armEase);
        this.armAngleFist = lerp(2.25, 0.95, armEase);
        this.updateParts();

        if (t < 11) {
          this.swordTrail.push({ x1: this.swordMidPos.x, y1: this.swordMidPos.y, x2: this.swordTipPos.x, y2: this.swordTipPos.y, life: 10 });
          this.swordRibbon.push({
            handX: this.swordHandPos.x,
            handY: this.swordHandPos.y,
            midX: this.swordMidPos.x,
            midY: this.swordMidPos.y,
            tipX: this.swordTipPos.x,
            tipY: this.swordTipPos.y,
            life: 11,
          });
        }

        if (t >= 6 && t <= 13 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -16)) {
          const hitBlade =
            pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 23;
          const groundImpactHit = t >= 9 && Math.abs(player.x - this.swordMidPos.x) < 90 && player.y > GY() - 38;
          const closeFront = t >= 8.5 && Math.abs(player.x - this.x) < 56 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48;
          if (hitBlade || groundImpactHit || closeFront) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(40 * swMult), this.facing, this.swordMidPos.x, Math.min(GY() - 10, this.swordMidPos.y), true, this);
          }
        }

        if (!this.slamImpactDone && t >= 9) {
          this.slamImpactDone = true;
          this.bodyScaleX = 1.12;
          this.bodyScaleY = 0.88;
          const midX = Math.max(24, Math.min(WW() - 24, this.swordMidPos.x));
          const tipX = Math.max(24, Math.min(WW() - 24, this.swordTipPos.x));
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 9.5);
          Effects.addShockwave(midX, GY(), p2 ? '#ff5522' : '#ffaa44', 108, 3);
          Effects.addShockwave(tipX, GY(), p2 ? '#ff5522' : '#ffaa44', 92, 3);
          Effects.spawnHeavyImpact(midX, GY() - 3, this.facing, p2 ? '#ff6633' : '#ffe066');
          Effects.spawnHeavyImpact(tipX, GY() - 3, this.facing, p2 ? '#ff6633' : '#ffe066');
          this.spawnGroundDestruction(midX, p2);
          this.spawnGroundDestruction(tipX, p2);
          if (p2) {
            this.swordWaves.push({ x: tipX, y: GY() - 14, vx: this.facing * 5.8, reflected: false, life: 130 });
            BossUtil.recordYellowAttack();
          }
        }
        if (t >= 18) this.finishCombo(player);
      } else if (
        pat === 'SWORD_SWEEP' ||
        (pat === 'CROSS_COMBO' && this.comboHitsLeft === 1) ||
        (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 2)
      ) {
        if (t < 9 && Math.abs(player.x - this.x) > 75 && this.isPlayerInFront(player)) {
          this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 3.0 * dt));
        }
        this.armAngleSword = lerp(this.armAngleSword, 2.68, 0.34);
        this.swordRot = lerp(this.swordRot, 1.55, 0.36);
        this.armAngleFist = lerp(this.armAngleFist, 0.88, 0.28);
        this.torsoTilt = lerp(this.torsoTilt, -0.2, 0.28);
        this.bodyDropY = lerp(this.bodyDropY, 16, 0.24);
        this.frontFootX = lerp(this.frontFootX, -20, 0.24);
        this.updateParts();
        if (t < 14) {
          this.swordTrail.push({ x1: this.swordMidPos.x, y1: this.swordMidPos.y, x2: this.swordTipPos.x, y2: this.swordTipPos.y, life: 9 });
          this.swordRibbon.push({
            handX: this.swordHandPos.x,
            handY: this.swordHandPos.y,
            midX: this.swordMidPos.x,
            midY: this.swordMidPos.y,
            tipX: this.swordTipPos.x,
            tipY: this.swordTipPos.y,
            life: 10,
          });
        }
        if (t >= 4 && t <= 15 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -16)) {
          const closeFront = Math.abs(player.x - this.x) < 52 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48;
          if (
            closeFront ||
            pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 20
          ) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(32 * swMult), this.facing, this.swordMidPos.x, this.swordMidPos.y, true, this);
          }
        }
        if (t >= 20) this.finishCombo(player);
      } else if (
        pat === 'QUICK_FIST' ||
        (pat === 'CROSS_COMBO' && this.comboHitsLeft === 2) ||
        (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 3)
      ) {
        const dist = Math.abs(player.x - this.x);
        if (t < 8 && dist > 95 && this.isPlayerInFront(player)) {
          this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 2.8 * dt));
        }
        this.armAngleFist = lerp(this.armAngleFist, dist > 110 ? 2.55 : 1.98, 0.42);
        this.torsoTilt = lerp(this.torsoTilt, -0.18, 0.3);
        this.bodyDropY = lerp(this.bodyDropY, 22, 0.28);
        this.updateParts();
        if (t >= 4 && t <= 14 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -14)) {
          const hitArm = pointToSeg(player.x, player.y - 9, this.fistShoulderPos.x, this.fistShoulderPos.y, this.fistPos.x, this.fistPos.y) < 22;
          const hitSlam =
            Math.floor(t) >= 8 && Math.floor(t) <= 12 && Math.hypot(player.x - this.fistPos.x, player.y - 9 - GY()) < 42;
          const closeFront = Math.abs(player.x - this.x) < 48 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 44;
          if (hitArm || hitSlam || closeFront) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(26, this.facing, this.fistPos.x, this.fistPos.y, true, this);
          }
        }
        if (Math.floor(t) === 9) {
          this.bodyScaleX = 1.09;
          this.bodyScaleY = 0.91;
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
          Effects.addShockwave(this.fistPos.x, GY(), '#ffaa44', 70, 2);
          Effects.spawnParticles(this.fistPos.x, GY(), '#ddaa77', 14, 3.2, 2);
        }
        if (t >= 18) this.finishCombo(player);
      } else if (pat === 'THRUST_CHARGE') {
        // ⑥ 予兆ライン終点(thrustEndX / thrustTipEndX)と完全に一致する低姿勢突進突き＋地面火花
        const p = Math.min(1, t / 20);
        const ease = 1 - Math.pow(1 - p, 2);
        this.x = lerp(this.thrustStartX, this.thrustEndX, ease);
        this.armAngleSword = lerp(this.armAngleSword, 2.24, 0.36);
        this.swordRot = lerp(this.swordRot, 1.57, 0.36);
        this.armAngleFist = lerp(this.armAngleFist, 0.92, 0.3);
        this.bodyDropY = lerp(this.bodyDropY, 60, 0.36);
        this.torsoTilt = lerp(this.torsoTilt, -0.14, 0.34);
        this.bodyScaleX = 1.0;
        this.bodyScaleY = 1.0;
        this.updateParts();
        if (Math.random() < 0.75) {
          Effects.spawnParticles(this.x - this.facing * 20, GY() - 3, '#ffaa44', 2, 2.6, 1.5);
          Effects.spawnParticles(this.swordMidPos.x, GY() - 6, '#ffe066', 1, 2.0, 1.4);
        }

        if (t >= 1 && t <= 22 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -14)) {
          const closeFront = Math.abs(player.x - this.x) < 54 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48;
          if (
            closeFront ||
            pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 22
          ) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(36 * swMult), this.facing, this.swordTipPos.x, this.swordTipPos.y, true, this);
          }
        }
        if (t >= 24) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'ANTI_AIR_SLASH') {
        this.armAngleSword = lerp(this.armAngleSword, -1.95, 0.36);
        this.swordRot = lerp(this.swordRot, -2.55, 0.36);
        this.bodyDropY = lerp(this.bodyDropY, -8, 0.22);
        this.torsoTilt = lerp(this.torsoTilt, 0.22, 0.3);
        this.updateParts();
        if (t < 12) {
          this.swordTrail.push({ x1: this.swordMidPos.x, y1: this.swordMidPos.y, x2: this.swordTipPos.x, y2: this.swordTipPos.y, life: 9 });
          this.swordRibbon.push({
            handX: this.swordHandPos.x,
            handY: this.swordHandPos.y,
            midX: this.swordMidPos.x,
            midY: this.swordMidPos.y,
            tipX: this.swordTipPos.x,
            tipY: this.swordTipPos.y,
            life: 10,
          });
        }
        if (t >= 2 && t <= 14 && !this.hitPlayerThisAttack) {
          const hitSeg = pointToSeg(player.x, player.y - 10, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 28;
          const hitTop = player.y < GY() - 35 && Math.hypot(player.x - this.headPos!.x, player.y - 10 - this.headPos!.y) < 92;
          if (hitSeg || hitTop) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(32 * swMult), this.facing, this.headPos!.x, this.headPos!.y, true, this);
          }
        }
        if (t >= 18) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'STOMP') {
        this.bodyDropY = lerp(this.bodyDropY, 0, 0.22);
        this.torsoTilt = lerp(this.torsoTilt, 0, 0.2);
        this.frontFootX = lerp(this.frontFootX, -6, 0.16);
        this.backFootX = lerp(this.backFootX, 4, 0.16);
        if (t >= 18) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'ANTI_AIR_PULSE' || pat === 'SHOCK_BURST') {
        this.bodyDropY = lerp(this.bodyDropY, 0, 0.25);
        this.torsoTilt = lerp(this.torsoTilt, 0, 0.22);
        if (t >= 18) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'LASER') {
        const dur = this.partBreaker && this.partBreaker.isBroken('HEAD') ? 36 : 52;
        this.laserAngle += (this.facing < 0 ? -0.017 : 0.017) * dt;
        this.torsoTilt = lerp(this.torsoTilt, 0.08, 0.12);
        Effects.shakeMag = Math.max(Effects.shakeMag, 2);
        const lx1 = this.corePos!.x;
        const ly1 = this.corePos!.y;
        const lx2 = lx1 + Math.cos(this.laserAngle) * 520;
        const ly2 = ly1 + Math.sin(this.laserAngle) * 520;
        if (pointToSeg(player.x, player.y - 10, lx1, ly1, lx2, ly2) < 12) {
          player.receiveAttack(38, this.facing, player.x, player.y - 10, false, this);
        }
        if (t >= dur) {
          this.laserActive = false;
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'METEOR_DROP') {
        this.jumpY = Math.max(0, this.jumpY - 28 * dt);
        this.torsoTilt = lerp(this.torsoTilt, -0.24, 0.22);
        if (this.jumpY === 0 && !this.hitPlayerThisAttack) {
          this.hitPlayerThisAttack = true;
          this.swordStuck = true;
          this.frontFootLift = 0;
          this.backFootLift = 0;
          this.bodyScaleX = 1.18;
          this.bodyScaleY = 0.82;
          Sound.bossSlam();
          Effects.triggerHitStop(9, 8.5);
          Effects.addShockwave(this.x, GY(), '#ff3322', 150, 4);
          Effects.spawnParticles(this.x, GY(), '#ff7744', 32, 5.5, 2.5);
          this.spawnGroundDestruction(this.x, p2);
          if (Math.abs(player.x - this.x) < 80 && player.y > GY() - 68) {
            player.receiveAttack(44, player.x < this.x ? -1 : 1, this.x, GY() - 20, false, this);
          }
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (this.state === 'RECOVER') {
      this.isParryable = false;
      this.isUnblockable = false;
      this.jumpY *= 0.85;
      this.vx *= 0.85;
      this.x = Math.max(85, Math.min(WW() - 85, this.x + this.vx * dt));
      if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
      this.frontFootLift = lerp(this.frontFootLift, 0, 0.25);
      this.backFootLift = lerp(this.backFootLift, 0, 0.25);

      if (this.recoverDur >= 32 && Math.random() < 0.45) {
        Effects.spawnParticles(this.corePos!.x + (Math.random() - 0.5) * 30, this.corePos!.y, '#c8e8ff', 1, 1.4, 1.8, -0.08);
      }

      if (this.swordStuck) {
        this.bodyDropY = lerp(this.bodyDropY, 56, 0.25);
        this.torsoTilt = lerp(this.torsoTilt, -0.22, 0.2);
        this.armAngleSword = lerp(this.armAngleSword, 2.25, 0.2);
        this.swordRot = lerp(this.swordRot, Math.PI / 2, 0.2);
        if (t > this.recoverDur - 12) {
          this.bodyDropY += Math.sin(t * 0.9) * 2;
        }
      } else if ((this.currentPattern === 'DELAY_SLAM' || this.currentPattern === 'THRUST_CHARGE') && this.recoverDur >= 34) {
        this.bodyDropY = lerp(this.bodyDropY, 62, 0.18);
        this.torsoTilt = lerp(this.torsoTilt, -0.18, 0.16);
        this.armAngleSword = lerp(this.armAngleSword, 2.28, 0.16);
        this.swordRot = lerp(this.swordRot, Math.PI / 2, 0.18);
        if (t > this.recoverDur - 14 && Math.random() < 0.55) {
          Effects.spawnParticles(this.swordMidPos.x, GY() - 4, '#ffaa44', 1, 1.8, 1.4);
        }
      } else {
        this.bodyDropY *= 0.85;
        this.torsoTilt = lerp(this.torsoTilt, this.flinchTimer > 0 ? 0.2 : 0, 0.14);
        this.frontFootX = lerp(this.frontFootX, -5, 0.16);
        this.backFootX = lerp(this.backFootX, 5, 0.16);
      }
      if (t >= this.recoverDur) {
        this.swordStuck = false;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    }

    this.updateVisualEffects(dt);
    for (let i = this.swordWaves.length - 1; i >= 0; i--) {
      const sw = this.swordWaves[i];
      if (!sw) continue;
      sw.x += sw.vx * dt;
      sw.life -= dt;
      if (!sw.reflected) {
        if (Math.abs(player.x - sw.x) < 16 && Math.abs(player.y - 10 - sw.y) < 26) {
          player.receiveAttack(28, sw.vx > 0 ? 1 : -1, sw.x, sw.y, true, this, () => {
            sw.reflected = true;
            sw.vx = -sw.vx * 1.6;
            sw.life = 100;
            Effects.spawnFloatingText(player.x, player.y - 32, 'REFLECT!!', '#66ffff', 24);
          });
          if (!sw.reflected) {
            this.swordWaves.splice(i, 1);
            continue;
          }
        }
      } else if (Math.abs(sw.x - this.corePos!.x) < 42) {
        player.registerHit(240, true);
        this.onHit(240, sw.x, sw.y, true, '反射斬撃 240!!');
        this.addPosture!(45);
        if (this.swordWaves.length === 0) break;
        this.swordWaves.splice(i, 1);
        continue;
      }
      if (sw.life <= 0 || sw.x < -30 || sw.x > WW() + 30) this.swordWaves.splice(i, 1);
    }
    for (let i = this.shockProjectiles.length - 1; i >= 0; i--) {
      const sp = this.shockProjectiles[i];
      sp.x += sp.vx * dt;
      sp.life -= dt;
      if (Math.random() < 0.5) Effects.spawnParticles(sp.x, GY() - 4, '#ff4422', 2, 1.5, 1.5);
      if (Math.abs(player.x - sp.x) < 11 && player.y > GY() - 24) {
        player.receiveAttack(28, sp.vx > 0 ? 1 : -1, sp.x, GY() - 10, false, this);
      }
      if (sp.life <= 0 || sp.x < -20 || sp.x > WW() + 20) this.shockProjectiles.splice(i, 1);
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const db = this.debris[i];
      if (db.warnTimer > 0) {
        db.warnTimer -= dt;
        continue;
      }
      db.y += db.vy * dt;
      db.vy += 0.14 * dt;
      if (Math.hypot(player.x - db.x, player.y - 10 - db.y) < db.r + 7) {
        player.receiveAttack(22, player.x < db.x ? -1 : 1, db.x, db.y, false, this);
        Effects.spawnParticles(db.x, db.y, '#ff6644', 8, 2.5, 1.5);
        this.debris.splice(i, 1);
        continue;
      }
      if (db.y >= GY()) {
        Effects.spawnParticles(db.x, GY(), '#aa8866', 6, 2, 1.5);
        this.debris.splice(i, 1);
      }
    }

    this.updateCape(dt);
    this.updateParts();
  },

  draw(ctx, gameState, movieTimer) {
    const sp = this.phase === 2 ? spritesP2! : spritesP1!;
    const b = Math.round(Math.sin(this.breathPhase) * 3);
    const drop = Math.round(this.bodyDropY - this.jumpY);
    const bx = Math.round(this.x);
    const gy = GY();
    const accent = this.phase === 2 ? '#ff4422' : '#44ccff';
    const headBroken = this.partBreaker && this.partBreaker.isBroken('HEAD');
    const swordBroken = this.partBreaker && this.partBreaker.isBroken('SWORD');

    // 地面の亀裂（DELAY_SLAM・STOMP・METEOR_DROP 破壊演出）
    for (const fc of this.floorCracks) {
      const fade = 1 - Math.pow(fc.life / fc.maxLife, 1.6);
      const glowFade = Math.max(0, 1 - fc.life / 55);
      ctx.save();
      ctx.globalAlpha = fade;
      for (const br of fc.branches) {
        ctx.strokeStyle = '#05060c';
        ctx.lineWidth = br.w + 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(br.x1), Math.round(br.y1));
        ctx.lineTo(Math.round(br.x2), Math.round(br.y2));
        ctx.stroke();

        if (glowFade > 0.05) {
          ctx.globalAlpha = fade * glowFade * 0.85;
          ctx.strokeStyle = fc.glowCol;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(Math.round(br.x1), Math.round(br.y1));
          ctx.lineTo(Math.round(br.x2), Math.round(br.y2));
          ctx.stroke();
          ctx.globalAlpha = fade;
        }
      }
      ctx.restore();
    }

    // 飛び散る地面破片
    for (const gc of this.groundChunks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - gc.life / gc.maxLife);
      ctx.fillStyle = gc.color;
      ctx.fillRect(Math.round(gc.x - gc.size / 2), Math.round(gc.y - gc.size), gc.size, gc.size);
      ctx.restore();
    }

    if (gameState === 'MOVIE' && movieTimer >= 8 && movieTimer <= 48) {
      const prog = movieTimer < 26 ? (movieTimer - 8) / 18 : 1 - (movieTimer - 26) / 22;
      const beamW = Math.round(10 + prog * 32);
      ctx.save();
      ctx.fillStyle = `rgba(68, 204, 255, ${0.18 * prog})`;
      ctx.fillRect(bx - beamW, 0, beamW * 2, gy);
      ctx.fillStyle = `rgba(180, 245, 255, ${0.32 * prog})`;
      ctx.fillRect(bx - Math.round(beamW * 0.35), 0, Math.round(beamW * 0.7), gy);
      BossUtil.drawDangerZone(ctx, bx, gy, 140, 10, Math.min(1, prog));
      ctx.restore();
    }

    if (this.currentPattern === 'METEOR_DROP' && (this.state === 'WINDUP' || (this.state === 'ATTACK' && this.jumpY > 20))) {
      const prog = this.state === 'WINDUP' ? Math.min(1, (this.stateTimer ?? 0) / this.windupDur) : 1;
      BossUtil.drawDangerZone(ctx, this.meteorTargetX, gy, 148, 12, prog);
    }

    // ⑥ 正確な到達距離と一致した突進予測ライン
    if (this.currentPattern === 'THRUST_CHARGE' && this.state === 'WINDUP') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / this.windupDur);
      const startX = this.thrustStartX + this.facing * 18;
      const endX = this.thrustTipEndX;
      const lineLen = Math.max(40, Math.abs(endX - startX));
      const rx = (startX + endX) * 0.5;
      BossUtil.drawDangerZone(ctx, rx, gy, lineLen, 14, prog * 0.9, false);
    }

    if (this.currentPattern === 'SHOCK_BURST' && this.state === 'WINDUP') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / this.windupDur);
      BossUtil.drawDangerZone(ctx, bx, gy, 210, 14, prog);
    }

    if (this.currentPattern === 'STOMP' && this.state === 'WINDUP') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / this.windupDur);
      BossUtil.drawDangerZone(ctx, this.stompFootWorldPos.x, gy, 140, 12, prog);
    }

    if (this.currentPattern === 'ANTI_AIR_PULSE' && this.state === 'WINDUP') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / this.windupDur);
      ctx.save();
      ctx.strokeStyle = '#ff3344';
      ctx.globalAlpha = 0.25 + prog * 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(this.headPos!.x), Math.round(this.headPos!.y + 20), Math.round(145 * (1 - prog * 0.25)), Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    }

    // ⑧ 落石の落下予測マーカー＆警告ライン
    for (const db of this.debris) {
      if (db.warnTimer > 0) {
        const prog = 1 - db.warnTimer / db.maxWarn;
        ctx.save();
        ctx.fillStyle = `rgba(255, 50, 35, ${0.14 + prog * 0.28})`;
        ctx.fillRect(Math.round(db.x - 5), 0, 10, gy);
        ctx.restore();
        BossUtil.drawDangerZone(ctx, db.x, gy, 18, 6, prog);
      } else if (db.y < gy - 12) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 65, 45, 0.22)';
        ctx.fillRect(Math.round(db.x - 4), Math.max(0, Math.round(db.y)), 8, Math.max(0, gy - Math.round(db.y)));
        ctx.fillStyle = '#ff3333';
        ctx.fillRect(Math.round(db.x - 7), gy - 3, 14, 3);
        ctx.restore();
      }
    }

    // 多層リボン斬撃トレイル
    if (this.swordRibbon.length >= 2) {
      for (let i = 1; i < this.swordRibbon.length; i++) {
        const a = this.swordRibbon[i - 1];
        const c = this.swordRibbon[i];
        const alpha = Math.max(0, Math.min(1, c.life / 11));
        ctx.save();
        ctx.globalAlpha = alpha * 0.48;
        ctx.fillStyle = this.phase === 2 ? '#ff5522' : '#44ddff';
        ctx.beginPath();
        ctx.moveTo(a.midX, a.midY);
        ctx.lineTo(a.tipX, a.tipY);
        ctx.lineTo(c.tipX, c.tipY);
        ctx.lineTo(c.midX, c.midY);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.tipX, a.tipY);
        ctx.lineTo(c.tipX, c.tipY);
        ctx.stroke();
        ctx.restore();
      }
    }

    for (const tr of this.swordTrail) {
      ctx.save();
      ctx.globalAlpha = tr.life / 10;
      ctx.strokeStyle = this.phase === 2 ? '#ff6633' : '#66eeff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
      ctx.restore();
    }

    const delayShake =
      this.state === 'WINDUP' && this.currentPattern === 'DELAY_SLAM' && (this.stateTimer ?? 0) >= this.windupDur * 0.42
        ? Math.round((Math.random() - 0.5) * 3)
        : 0;
    const flinchShake = this.flinchTimer > 0 ? Math.round(Math.sin(this.flinchTimer * 2.2) * 2.5) : 0;

    ctx.save();
    ctx.translate(bx + delayShake + flinchShake, 0);
    ctx.scale(-this.facing, 1);
    const drawVolcanosBody = (ctx: CanvasRenderingContext2D) => {

    // 背後の神域光輪・第2形態の翼
    const haloLoc = this.upperToLocal(0, gy - 156);
    const haloY = haloLoc.ly;
    ctx.save();
    ctx.translate(haloLoc.lx, haloY);
    const haloAng = performance.now() * (this.phase === 2 ? 0.0018 : gameState === 'MOVIE' && movieTimer >= 150 ? 0.0022 : 0.0008);
    const haloScale =
      this.state === 'PHASE_CHANGE' || (gameState === 'MOVIE' && movieTimer >= 165 && movieTimer <= 205)
        ? 1.18
        : this.state === 'STAGGER'
          ? 0.82
          : 1.0;
    ctx.scale(haloScale, haloScale);
    ctx.strokeStyle = this.phase === 2 ? 'rgba(255, 70, 30, 0.55)' : 'rgba(70, 190, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 74, haloAng, haloAng + Math.PI * 1.4);
    ctx.stroke();
    if (this.phase === 2) {
      ctx.fillStyle = 'rgba(255, 55, 25, 0.52)';
      for (const side of [-1, 1]) {
        for (let w = 0; w < 3; w++) {
          const flap = Math.sin(performance.now() * 0.006 + w) * 6;
          ctx.beginPath();
          ctx.moveTo(side * 30, -10 + w * 14);
          ctx.lineTo(side * (128 - w * 16), -62 + w * 22 + flap);
          ctx.lineTo(side * (92 - w * 12), -24 + w * 20 + flap);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    ctx.restore();

    // 揺れる深淵マント（背後に靡く多関節マント）
    ctx.save();
    ctx.fillStyle = this.phase === 2 ? 'rgba(130, 24, 24, 0.88)' : 'rgba(18, 26, 48, 0.9)';
    ctx.strokeStyle = this.phase === 2 ? '#ff5533' : '#3a588a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(this.capeNodes[0].x - 8, this.capeNodes[0].y);
    for (let i = 1; i < this.capeNodes.length; i++) {
      ctx.lineTo(this.capeNodes[i].x - (8 + i * 3), this.capeNodes[i].y);
    }
    for (let i = this.capeNodes.length - 1; i >= 0; i--) {
      ctx.lineTo(this.capeNodes[i].x + (12 + i * 4), this.capeNodes[i].y + (i === this.capeNodes.length - 1 ? 6 : 0));
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 周回する魔法石板
    for (let i = 0; i < 4; i++) {
      const ang = performance.now() * (this.phase === 2 ? 0.0018 : 0.001) + (i * Math.PI) / 2;
      const rad =
        this.state === 'STAGGER'
          ? 68
          : this.state === 'PHASE_CHANGE' || (gameState === 'MOVIE' && movieTimer >= 165 && movieTimer <= 205)
            ? 112
            : 90;
      ctx.drawImage(sp.tablet, Math.round(haloLoc.lx + Math.cos(ang) * rad - 11), Math.round(haloY + Math.sin(ang * 2) * 14 - 18));
    }

    // 関節付き両脚・腰パーツ描画
    const hipY = gy - REST_HIP_H + drop;
    const hipShiftX = Math.round(Math.sin(this.torsoTilt) * 6);
    const backFootLX = 28 + this.backFootX;
    const backFootLY = gy - this.jumpY - this.backFootLift;
    const frontFootLX = -28 + this.frontFootX;
    const frontFootLY = gy - this.jumpY - this.frontFootLift;

    // 1. 奥側の後ろ脚
    this.drawLeg(ctx, sp, hipShiftX + 26, hipY + 4, backFootLX, backFootLY, this.backFootLift * 0.008);

    // 大剣腕＆武器描画ヘルパー
    const sSX = this.swordShoulderLocal.x;
    const sSY = this.swordShoulderLocal.y;
    const swHX = this.swordHandLocal.x;
    const swHY = this.swordHandLocal.y;
    const isSwordAttackPat =
      ['DELAY_SLAM', 'SWORD_SWEEP', 'THRUST_CHARGE', 'ANTI_AIR_SLASH', 'METEOR_DROP'].includes(this.currentPattern) ||
      (this.currentPattern === 'CROSS_COMBO' && this.comboHitsLeft === 1) ||
      (this.currentPattern === 'TRIPLE_FRENZY' && this.comboHitsLeft !== 3);

    // 剣の腕・大剣が胴体および左手(非剣腕)より手前にあるべきか判定し、脇の下を通るような不自然な重なりを防ぐ
    const swordInFront =
      swHX < 24 ||
      Math.sin(this.armAngleSword) < -0.45 ||
      this.state === 'STAGGER' ||
      this.state === 'PHASE_CHANGE' ||
      this.state === 'DEAD' ||
      (this.state === 'WINDUP' && ['DELAY_SLAM', 'THRUST_CHARGE', 'ANTI_AIR_SLASH', 'METEOR_DROP'].includes(this.currentPattern)) ||
      (this.state === 'ATTACK' && isSwordAttackPat) ||
      (this.state === 'RECOVER' && (this.swordStuck || isSwordAttackPat));

    const drawSwordArmAndBlade = () => {
      this.drawArm(ctx, sp, sSX, sSY, swHX, swHY, false);
      ctx.save();
      if (gameState === 'MOVIE' && movieTimer >= 42 && movieTimer <= 96) {
        ctx.beginPath();
        ctx.rect(-400, -400, 800, 400 + gy + 2);
        ctx.clip();
      }
      ctx.translate(Math.round(swHX), Math.round(swHY));
      ctx.rotate(this.swordRot);
      ctx.drawImage(sp.greatsword, -23, -16);
      if (swordBroken) {
        ctx.fillStyle = '#070810';
        ctx.fillRect(-16, 128, 32, 30);
        ctx.fillStyle = '#ff6622';
        ctx.fillRect(-8, 125, 16, 3);
      }
      // 剣の柄を握る専用ガントレット手首
      ctx.drawImage(sp.swordHand, -18, -17);
      ctx.restore();
    };

    const drawSwordPauldron = () => {
      ctx.save();
      ctx.translate(Math.round(sSX), Math.round(sSY));
      ctx.rotate(this.torsoTilt);
      ctx.scale(this.bodyScaleX, this.bodyScaleY);
      ctx.drawImage(sp.pauldron, -30, -34);
      ctx.restore();
    };

    const drawFistArmAndPauldron = () => {
      const fSX = this.fistShoulderLocal.x;
      const fSY = this.fistShoulderLocal.y;
      const fHX = this.fistHandLocal.x;
      const fHY = this.fistHandLocal.y;
      this.drawArm(ctx, sp, fSX, fSY, fHX, fHY, true);
      ctx.save();
      ctx.translate(Math.round(fHX), Math.round(fHY));
      ctx.rotate((this.armAngleFist - 1.9) * 0.35);
      ctx.drawImage(sp.fist, -32, -30);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(fSX), Math.round(fSY));
      ctx.rotate(this.torsoTilt);
      ctx.scale(-this.bodyScaleX, this.bodyScaleY);
      ctx.drawImage(sp.pauldron, -36, -34);
      ctx.restore();
    };

    // 2. 剣なし側の腕は常に胴体の奥、剣腕は背後に構えている時だけ胴体の奥に描く
    drawFistArmAndPauldron();
    if (!swordInFront) {
      drawSwordArmAndBlade();
    }

    // 3. 腰部プレート＆手前側の踏みつけ脚
    ctx.save();
    ctx.translate(hipShiftX, hipY);
    ctx.rotate(this.torsoTilt * 0.4);
    ctx.drawImage(sp.pelvis, -51, -12);
    ctx.restore();

    const frontFootPitch = this.currentPattern === 'STOMP' && this.state === 'WINDUP' ? -this.frontFootLift * 0.012 : this.frontFootLift * 0.006;
    this.drawLeg(ctx, sp, hipShiftX - 26, hipY + 4, frontFootLX, frontFootLY, frontFootPitch);

    // 踏みつけ構え中は振り上げた足裏にも赤熱エネルギーを表示
    if (this.currentPattern === 'STOMP' && this.state === 'WINDUP' && this.frontFootLift > 12) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#ff3322';
      ctx.fillRect(Math.round(frontFootLX - 18), Math.round(frontFootLY - 4), 28, 4);
      ctx.restore();
    }

    // 4. 傾き・伸縮が反映された胴体＆頭部
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(this.torsoTilt);
    ctx.scale(this.bodyScaleX, this.bodyScaleY);
    ctx.drawImage(sp.torso, -72, -106);

    const restHeadY = -108;
    ctx.save();
    ctx.translate(0, restHeadY);
    ctx.rotate(this.headPitch);
    ctx.drawImage(sp.head, -40, -38);
    if (headBroken) {
      ctx.fillStyle = '#070810';
      ctx.fillRect(-42, -42, 18, 22);
      ctx.fillStyle = '#ff7733';
      ctx.fillRect(-26, -22, 4, 3);
    }

    const eyeCol = this.isUnblockable ? '#ff2222' : this.isParryable ? '#ffe044' : accent;
    ctx.fillStyle = eyeCol;
    ctx.fillRect(-14, -3, 24, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-7, -2, 7, 2);

    if (
      (gameState === 'MOVIE' && movieTimer >= 145 && movieTimer <= 178) ||
      (gameState === 'PHASE_MOVIE' && movieTimer >= 46 && movieTimer <= 78)
    ) {
      const centerT = gameState === 'PHASE_MOVIE' ? 62 : 160;
      const len = 36 - Math.abs(movieTimer - centerT) * 1.5;
      if (len > 2) {
        ctx.fillStyle = gameState === 'PHASE_MOVIE' ? '#ff9977' : '#aaffff';
        ctx.fillRect(-4 - len, -2, len * 2, 2);
        ctx.fillRect(-5, -1 - len * 0.6, 2, len * 1.2);
      }
    }
    ctx.restore();
    ctx.restore();

    // 5. 剣腕・大剣（手前時）および剣側肩当てを最前面に描画
    if (swordInFront) {
      drawSwordArmAndBlade();
    }
    drawSwordPauldron();
    };
    if (this.hitFlash > 0) {
      BossUtil.drawFlashed(ctx, '#ffffff', 0.48, drawVolcanosBody);
    } else {
      drawVolcanosBody(ctx);
    }
    ctx.restore();

    if (this.state === 'WINDUP' && this.currentPattern !== 'METEOR_DROP') {
      let tp = this.headPos!;
      if (this.currentPattern === 'ANTI_AIR_PULSE') tp = this.headPos!;
      else if (this.currentPattern === 'SHOCK_BURST') tp = this.corePos!;
      else if (this.currentPattern === 'STOMP') tp = { x: this.stompFootWorldPos.x, y: this.stompFootWorldPos.y - 12, r: 18 };
      else if (!this.isUnblockable) {
        const useSw =
          ['DELAY_SLAM', 'SWORD_SWEEP', 'THRUST_CHARGE', 'ANTI_AIR_SLASH'].includes(this.currentPattern) ||
          (this.currentPattern === 'CROSS_COMBO' && this.comboHitsLeft === 1) ||
          (this.currentPattern === 'TRIPLE_FRENZY' && this.comboHitsLeft !== 3);
        tp = useSw ? { x: this.swordHandPos.x, y: this.swordHandPos.y, r: 16 } : this.fistPos;
      }
      let prog = Math.min(1, (this.stateTimer ?? 0) / this.windupDur);
      if (this.currentPattern === 'DELAY_SLAM') {
        prog = prog < 0.42 ? prog : prog < 0.86 ? 0.42 + (prog - 0.42) * 0.45 : 0.62 + (prog - 0.86) * 2.7;
      }
      BossUtil.drawTelegraphRing(ctx, tp.x, tp.y, prog, this.isUnblockable);
    }

    if (this.laserActive) {
      const lx1 = Math.round(this.corePos!.x);
      const ly1 = Math.round(this.corePos!.y);
      const lx2 = Math.round(lx1 + Math.cos(this.laserAngle) * 520);
      const ly2 = Math.round(ly1 + Math.sin(this.laserAngle) * 520);
      ctx.strokeStyle = '#ff3322';
      ctx.lineWidth = 14 + (Math.floor(performance.now() / 40) % 4);
      ctx.beginPath();
      ctx.moveTo(lx1, ly1);
      ctx.lineTo(lx2, ly2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(lx1, ly1);
      ctx.lineTo(lx2, ly2);
      ctx.stroke();
    }
    for (const sw of this.swordWaves) {
      const wx = Math.round(sw.x);
      const wy = Math.round(sw.y);
      const dir = sw.vx >= 0 ? 1 : -1;
      ctx.fillStyle = sw.reflected ? '#66ffff' : '#ffe055';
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
    for (const spj of this.shockProjectiles) {
      const sx = Math.round(spj.x);
      ctx.fillStyle = '#ff3322';
      ctx.beginPath();
      ctx.moveTo(sx - 9, gy);
      ctx.lineTo(sx, gy - 24);
      ctx.lineTo(sx + 9, gy);
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(sx - 2, gy - 16, 4, 14);
    }
    for (const db of this.debris) {
      if (db.warnTimer > 0) continue;
      const dx = Math.round(db.x);
      const dy = Math.round(db.y);
      ctx.fillStyle = '#110d14';
      ctx.fillRect(dx - 6, dy - 6, 12, 12);
      ctx.fillStyle = '#ff5533';
      ctx.fillRect(dx - 4, dy - 4, 8, 8);
      ctx.fillStyle = '#3d2a2a';
      ctx.fillRect(dx - 3, dy - 3, 6, 6);
    }
  },

  drawLeg(ctx, sp, hx, hy, fx, fy, footPitch) {
    const ax = fx;
    const ay = fy - 10;
    const { kx, ky } = solveLegIK(hx, hy, ax, ay, LEG_SEG_LEN, LEG_SEG_LEN);

    // 太腿
    ctx.save();
    ctx.translate(Math.round(hx), Math.round(hy));
    ctx.rotate(Math.atan2(ky - hy, kx - hx) - Math.PI / 2);
    ctx.drawImage(sp.thigh, -19, -8);
    ctx.restore();

    // 脛（膝から足首へ正確に追従）
    const shinAng = Math.atan2(ay - ky, ax - kx) - Math.PI / 2;
    ctx.save();
    ctx.translate(Math.round(kx), Math.round(ky));
    ctx.rotate(shinAng);
    ctx.drawImage(sp.shin, -18, -8);
    ctx.restore();

    // 足首に接地する重装甲ブーツ
    ctx.save();
    ctx.translate(Math.round(ax), Math.round(ay));
    ctx.rotate(footPitch);
    ctx.drawImage(sp.boot, -23, -8);
    ctx.restore();
  },

  drawArm(ctx, sp, sx, sy, fx, fy, isFront) {
    const mx = (sx + fx) * 0.5 + (isFront ? -12 : 12);
    const my = (sy + fy) * 0.5 - 6;
    const seg = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.save();
      ctx.translate(Math.round((x1 + x2) * 0.5), Math.round((y1 + y2) * 0.5));
      ctx.rotate(Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2);
      ctx.drawImage(sp.armSeg, -18, -39);
      ctx.restore();
    };
    seg(sx, sy, mx, my);
    seg(mx, my, fx, fy);
  },
};
