import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, PlayerInterface } from '../types';
import { BossUtil } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

let domesP1: HTMLCanvasElement[] | null = null;
let domesP2: HTMLCanvasElement[] | null = null;
let coreSpr: HTMLCanvasElement | null = null;
let bldPillar: HTMLCanvasElement | null = null;
let bldWall: HTMLCanvasElement | null = null;
let bldSign: HTMLCanvasElement | null = null;
let miniSpr: HTMLCanvasElement | null = null;
let lobOrbSpr: HTMLCanvasElement | null = null;
let manholeSpr: HTMLCanvasElement | null = null;
let manholeRimSpr: HTMLCanvasElement | null = null;

function ensureSprites() {
  if (domesP1) return;

  const p2Shades = [
    [14, 62, 42],
    [28, 128, 76],
    [54, 198, 112],
    [135, 245, 175],
  ];

  const makeDome = (w: number, h: number, p2: boolean, frame: number) => {
    const shades = p2
      ? p2Shades
      : [
          [14, 58, 56],
          [26, 116, 108],
          [48, 186, 168],
          [138, 248, 232],
        ];
    return PixelArt.buildPart(
      w,
      h,
      (x, y) => {
        const cx = x - w / 2;
        const rx = w * 0.45;
        const ry = h * 0.89;
        const nx = cx / rx;
        const ny = (h - 3 - y) / ry;
        if (ny < 0) return null;
        const wob = Math.sin(nx * 5 + frame * Math.PI * 0.5) * 0.045;
        const d = Math.hypot(nx, ny);
        if (d <= 1.0 + wob) {
          const b1 = Math.hypot(cx + w * 0.18, y - h * 0.44);
          const b2 = Math.hypot(cx - w * 0.22, y - h * 0.58);
          if ((b1 > 4 && b1 < 7) || (b2 > 3 && b2 < 6)) return { shade: 0.98, alpha: 222 };
          const shade = 0.88 - (nx + 0.5) * 0.34 - (1 - ny) * 0.34;
          return { shade: Math.max(0.08, shade), alpha: 184 };
        }
        return null;
      },
      { shades, outlineCol: [6, 28, 22], outlineAlpha: 215, noNoise: true }
    );
  };

  domesP1 = [0, 1, 2, 3].map((f) => makeDome(224, 128, false, f));
  domesP2 = [0, 1, 2, 3].map((f) => makeDome(324, 174, true, f));

  coreSpr = PixelArt.buildPart(
    46,
    46,
    (x, y) => {
      const cx = Math.abs(x - 23);
      const cy = Math.abs(y - 23);
      const d = Math.hypot(cx * 0.92, cy * 1.06);
      if (d <= 18) {
        if (d < 7) return { type: 'GLOW', bright: true };
        if (Math.abs(cx - cy) < 2 && d > 8) return { type: 'GLOW', shade: 0.78 };
        return { shade: 0.95 - d / 24 };
      }
      return null;
    },
    {
      shades: [
        [95, 16, 48],
        [156, 28, 78],
        [225, 55, 118],
        [255, 145, 185],
      ],
      glowCol: [255, 90, 150],
      brightCol: [255, 235, 245],
    }
  );

  bldPillar = PixelArt.buildPart(
    30,
    74,
    (x, y) => {
      if (x >= 3 && x <= 26 && y >= 4 && y <= 69) {
        if ((x + y) % 13 < 3 && y > 18) return { type: 'GOLD', shade: 0.75 };
        if (y % 18 < 2) return { shade: 0.25 };
        return { shade: 0.8 - x / 38 };
      }
      return null;
    },
    {
      shades: [
        [48, 54, 62],
        [74, 82, 92],
        [108, 118, 130],
        [148, 160, 174],
      ],
      altShades: [
        [28, 72, 32],
        [44, 112, 48],
        [68, 156, 66],
        [105, 198, 92],
      ],
    }
  );

  bldWall = PixelArt.buildPart(
    86,
    66,
    (x, y) => {
      if (x >= 4 && x <= 81 && y >= 6 && y <= 61) {
        if (x % 18 >= 7 && x % 18 <= 14 && y % 20 >= 8 && y % 20 <= 16) return { shade: 0.08 };
        if (Math.sin(x * 0.35 + y * 0.3) > 0.45) return { type: 'GOLD', shade: 0.78 };
        return { shade: 0.84 - x / 120 - y / 140 };
      }
      return null;
    },
    {
      shades: [
        [50, 56, 64],
        [78, 86, 96],
        [112, 122, 134],
        [150, 162, 176],
      ],
      altShades: [
        [28, 72, 32],
        [44, 112, 48],
        [68, 156, 66],
        [105, 198, 92],
      ],
    }
  );

  bldSign = PixelArt.buildPart(
    34,
    34,
    (x, y) => {
      if (x >= 4 && x <= 29 && y >= 6 && y <= 26) {
        if (x > 8 && x < 25 && y > 10 && y < 22) return { type: 'GLOW', bright: true };
        return { shade: 0.8 - y / 35 };
      }
      return null;
    },
    {
      shades: [
        [40, 44, 52],
        [68, 74, 84],
        [100, 108, 120],
        [140, 148, 160],
      ],
      glowCol: [230, 80, 70],
      brightCol: [255, 220, 140],
    }
  );

  miniSpr = PixelArt.buildPart(
    22,
    18,
    (x, y) => {
      const nx = (x - 11) / 8.5;
      const ny = (15 - y) / 11.5;
      if (ny >= 0 && Math.hypot(nx, ny) <= 1) {
        if (Math.abs(x - 7.5) <= 1.2 && y >= 7 && y <= 9) return { type: 'GLOW', bright: true };
        return { shade: 0.86 - Math.abs(nx) * 0.42 };
      }
      return null;
    },
    {
      shades: [
        [14, 62, 42],
        [28, 128, 76],
        [54, 198, 112],
        [135, 245, 175],
      ],
      brightCol: [255, 240, 120],
    }
  );

  lobOrbSpr = PixelArt.buildPart(
    38,
    36,
    (x, y) => {
      const cx = x - 19;
      const cy = y - 18;
      const ang = Math.atan2(cy, cx);
      const wob = Math.sin(ang * 4 + 0.6) * 1.4 + Math.cos(ang * 3 - 0.5) * 1.0;
      const d = Math.hypot(cx, cy) + wob;
      if (d <= 14.5) {
        const b1 = Math.hypot(cx + 5, cy + 5);
        const b2 = Math.hypot(cx - 5, cy + 2);
        if (b1 < 3.4 || (b2 > 2 && b2 < 4)) return { type: 'GLOW', bright: true };
        return { shade: 0.94 - d / 17, alpha: 226 };
      }
      return null;
    },
    {
      shades: [
        [16, 74, 52],
        [34, 152, 92],
        [64, 222, 134],
        [152, 255, 198],
      ],
      brightCol: [235, 255, 245],
      outlineCol: [8, 34, 24],
    }
  );

  manholeSpr = PixelArt.buildPart(
    58,
    12,
    (x, y) => {
      if (x >= 2 && x <= 55 && y >= 2 && y <= 9) {
        if (y === 2 || y === 9) return { shade: 0.8 };
        if ((x === 14 || x === 43) && y >= 4 && y <= 7) return { shade: 0.92 };
        if (x % 6 === 0 && y >= 4 && y <= 7) return { shade: 0.14 };
        if ((x + y) % 8 < 2) return { shade: 0.65 };
        return { shade: 0.44 - (y - 5) * 0.05 };
      }
      return null;
    },
    {
      shades: [
        [24, 28, 34],
        [46, 54, 62],
        [72, 82, 94],
        [114, 126, 140],
      ],
      outlineCol: [10, 14, 18],
    }
  );

  manholeRimSpr = PixelArt.buildPart(
    74,
    14,
    (x, y) => {
      if (x >= 1 && x <= 72 && y >= 3 && y <= 12) {
        const innerX = x >= 11 && x <= 62;
        const innerY = y >= 5 && y <= 10;
        if (innerX && innerY) return { shade: 0.06 };
        if (y === 3 || y === 4) return { shade: 0.85 };
        if (x % 10 === 0 && y >= 4 && y <= 9) return { shade: 0.35 };
        return { shade: 0.56 - (y - 4) * 0.04 };
      }
      return null;
    },
    {
      shades: [
        [10, 14, 18],
        [38, 44, 52],
        [66, 76, 86],
        [98, 110, 124],
      ],
      outlineCol: [6, 8, 12],
    }
  );
}

interface AbsorbedItem {
  ox?: number;
  oy?: number;
  x?: number;
  y?: number;
  rot: number;
  type: 'wall' | 'pillar' | 'sign';
  phase?: number;
  meltSeed?: number;
}

interface SlimeProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX?: number;
  flightTime?: number;
  totalFlight?: number;
  kind: 'glob' | 'sign' | 'pillar';
  reflected: boolean;
  unblockable?: boolean;
  life: number;
  rot: number;
  grav: number;
  bouncesLeft: number;
}

interface MiniSlime {
  x: number;
  y: number;
  vx: number;
  vy: number;
  reflected: boolean;
  reflectKind?: 'parry' | 'smash';
  trail?: Array<{ x: number; y: number }>;
  life: number;
  phase: number;
}

interface FloorCrack {
  x: number;
  branches: Array<{ x1: number; y1: number; x2: number; y2: number; w: number }>;
  life: number;
  maxLife: number;
  col: string;
}

interface AcidChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SkyDropState {
  active: boolean;
  safeSide: 'LEFT' | 'RIGHT';
  safeWidth: number;
  timer: number;
  maxTimer: number;
  dropX: number;
  impacted: boolean;
}

interface Puddle {
  x: number;
  halfW: number;
  life: number;
  maxLife: number;
  phase: number;
}

interface GelBubble {
  nx: number;
  ny: number;
  sz: number;
  speed: number;
  phase: number;
}

interface SplitPincerState {
  active: boolean;
  ax: number;
  bx: number;
  by: number;
  startAx: number;
  targetBx: number;
  mergeX: number;
  halfW: number;
  halfH: number;
}

interface IntroMovieState {
  lidX: number;
  lidY: number;
  lidVx: number;
  lidVy: number;
  lidRot: number;
  lidBounced: boolean;
  geyserH: number;
  spillW: number;
  coreRiseT: number;
}

function makeBubbles(): GelBubble[] {
  return Array.from({ length: 18 }, (_, i) => ({
    nx: ((i * 37) % 100) / 100 * 1.4 - 0.7,
    ny: Math.random() * 0.8 + 0.08,
    sz: i % 3 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
    speed: 0.004 + (i % 5) * 0.0014,
    phase: i * 0.7,
  }));
}

export const SlimeBoss: BossEntity & {
  x: number;
  y: number;
  jumpY: number;
  vx: number;
  vy: number;
  facing: number;
  posture: number;
  maxPosture: number;
  postureDelay: number;
  fatalTaken: boolean;
  currentPattern: string;
  lastPattern: string;
  isParryable: boolean;
  isUnblockable: boolean;
  hitPlayerThisAttack: boolean;
  radiusX: number;
  radiusY: number;
  squashX: number;
  squashY: number;
  bodyTilt: number;
  slidePuddleStep: number;
  titanDropCooldown: number;
  attackTargetX: number;
  engulfFlash: number;
  introMovie: IntroMovieState;
  pincer: SplitPincerState;
  skyDrop: SkyDropState;
  absorbedBuildings: AbsorbedItem[];
  absorbAnimItems: AbsorbedItem[];
  projectiles: SlimeProjectile[];
  miniSlimes: MiniSlime[];
  puddles: Puddle[];
  floorCracks: FloorCrack[];
  acidChunks: AcidChunk[];
  bubbles: GelBubble[];
  hitFlash: number;
  wobblePhase: number;
  updateCore(): void;
  chooseAttack(player: PlayerInterface): void;
  spawnGroundCrackAndChunks(impactX: number, chunkCount?: number, col?: string): void;
  spawnMiniSwarm(count: number, originX: number, dirBias?: number): void;
} = {
  id: 'slime',
  name: '崩食の粘液王 ゲル・アビス',
  subName: 'GIANT SLIME',
  stageTheme: 'urban_ruins',
  phase2Label: '第2形態：廃墟吸収・超巨大化',
  desc: '通常攻撃は粘液に吸収されるが、溜め斬り・ジャスガ(C)・分裂群の弾き返しで体幹を削り、露出したコアを叩き潰せ！',
  color: '#33eeaa',
  p2Color: '#55ff66',

  x: 660,
  y: 238,
  jumpY: 0,
  vx: 0,
  vy: 0,
  facing: -1,
  hp: 5400,
  delayedHp: 5400,
  maxHp: 5400,
  posture: 0,
  maxPosture: 125,
  postureDelay: 0,
  fatalTaken: false,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  currentPattern: '',
  lastPattern: '',
  isParryable: false,
  isUnblockable: false,
  hitPlayerThisAttack: false,
  radiusX: 108,
  radiusY: 118,
  squashX: 1.0,
  squashY: 1.0,
  bodyTilt: 0,
  slidePuddleStep: 0,
  titanDropCooldown: 0,
  attackTargetX: 520,
  engulfFlash: 0,
  introMovie: {
    lidX: 660,
    lidY: 235,
    lidVx: 0,
    lidVy: 0,
    lidRot: 0,
    lidBounced: false,
    geyserH: 0,
    spillW: 0,
    coreRiseT: 0,
  },
  corePos: { x: 660, y: 170, r: 22 },
  pincer: {
    active: false,
    ax: 660,
    bx: 660,
    by: 238,
    startAx: 660,
    targetBx: 660,
    mergeX: 660,
    halfW: 112,
    halfH: 96,
  },
  skyDrop: {
    active: false,
    safeSide: 'LEFT',
    safeWidth: 145,
    timer: 0,
    maxTimer: 140,
    dropX: 540,
    impacted: false,
  },
  absorbedBuildings: [],
  absorbAnimItems: [],
  projectiles: [],
  miniSlimes: [],
  puddles: [],
  floorCracks: [],
  acidChunks: [],
  bubbles: makeBubbles(),
  hitFlash: 0,
  wobblePhase: 0,
  comboHitsLeft: 0,

  isDead() {
    return this.state === 'DEAD';
  },
  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 135;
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

  isFatalReady() {
    return this.state === 'STAGGER' && !this.fatalTaken;
  },

  getFatalPos() {
    return { x: this.corePos!.x, y: this.corePos!.y };
  },

  addPosture(amount) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'PHASE_CHANGE') return;
    this.postureDelay = 150;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    if (this.posture >= this.maxPosture) {
      this.posture = 0;
      this.fatalTaken = false;
      this.pincer.active = false;
      this.skyDrop.active = false;
      this.bodyTilt = 0;
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.comboHitsLeft = 0;
      this.squashX = 1.28;
      this.squashY = 0.64;
      Sound.bossSlam();
      Effects.triggerHitStop(9, 6.5);
      Effects.triggerZoom(1.08, 14);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe055', 135, 3);
      this.spawnGroundCrackAndChunks(this.corePos!.x, 16, '#ffe055');
      Effects.spawnFloatingText(this.corePos!.x, this.corePos!.y - 36, 'CORE EXPOSED!! 今が好機！', '#ffe055', 28);
    }
  },

  updatePosture(dt) {
    if (this.state !== 'STAGGER' && this.state !== 'DEAD') {
      if (this.postureDelay > 0) this.postureDelay -= dt;
      else if (this.posture > 0) this.posture = Math.max(0, this.posture - 0.14 * dt);
    }
  },

  onFatalHit() {
    this.fatalTaken = true;
    this.posture = 0;
    if (this.state === 'STAGGER') {
      this.stateTimer = Math.max(this.stateTimer ?? 0, this.phase === 2 ? 120 : 86);
    }
  },

  spawnGroundCrackAndChunks(impactX, chunkCount = 14, col) {
    const gy = GY();
    const x = clamp(impactX, 24, WW() - 24);
    const branches: FloorCrack['branches'] = [];
    for (let i = 0; i < 6; i++) {
      const dir = i === 0 ? 0 : i % 2 === 0 ? 1 : -1;
      const sx = x + dir * (2 + Math.random() * 10);
      const sy = gy + 1 + Math.random() * 3;
      const mx = sx + dir * (8 + Math.random() * 14) + (Math.random() - 0.5) * 8;
      const my = sy + 5 + Math.random() * 7;
      const ex = mx + dir * (6 + Math.random() * 12) + (Math.random() - 0.5) * 6;
      const ey = Math.min(Const.PH - 2, my + 4 + Math.random() * 7);
      branches.push({ x1: sx, y1: sy, x2: mx, y2: my, w: i < 2 ? 2 : 1 });
      branches.push({ x1: mx, y1: my, x2: ex, y2: ey, w: 1 });
    }
    this.floorCracks.push({
      x,
      branches,
      life: 0,
      maxLife: 190,
      col: col || (this.phase === 2 ? '#55ff77' : '#44ffbb'),
    });

    const chunkCols =
      this.phase === 2 ? ['#1c6c42', '#38b86a', '#66ff88', '#d8ffe4'] : ['#185c54', '#2ea898', '#4effcc', '#d8fff4'];
    for (let i = 0; i < chunkCount; i++) {
      const ang = -Math.PI * (0.15 + Math.random() * 0.7);
      const spd = 2.6 + Math.random() * 4.2;
      this.acidChunks.push({
        x: x + (Math.random() - 0.5) * 18,
        y: gy - 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.0,
        size: i % 4 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
        color: chunkCols[i % chunkCols.length],
        life: 0,
        maxLife: 34 + Math.random() * 22,
      });
    }
  },

  spawnMiniSwarm(count, originX, dirBias = 0) {
    for (let k = 0; k < count; k++) {
      if (this.miniSlimes.length >= 12) this.miniSlimes.shift();
      const dir = dirBias !== 0 ? dirBias : k % 2 === 0 ? -1 : 1;
      const spread = dirBias !== 0 ? (k % 3) * 0.75 + Math.random() * 1.6 : 1.4 + Math.random() * 3.8;
      this.miniSlimes.push({
        x: clamp(originX + dir * (12 + (k % 4) * 14), 32, WW() - 32),
        y: GY() - 24 - (k % 3) * 14,
        vx: dir * (3.4 + spread),
        vy: -2.6 - (k % 4) * 1.15 - Math.random() * 1.1,
        reflected: false,
        life: 240,
        phase: k * 1.1,
      });
    }
  },

  reset() {
    ensureSprites();
    this.x = 660;
    this.y = GY();
    this.jumpY = 0;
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
    this.radiusX = 108;
    this.radiusY = 118;
    this.squashX = 1;
    this.squashY = 1;
    this.bodyTilt = 0;
    this.slidePuddleStep = 0;
    this.titanDropCooldown = 0;
    this.attackTargetX = 520;
    this.engulfFlash = 0;
    this.introMovie = {
      lidX: 660,
      lidY: GY() - 3,
      lidVx: 0,
      lidVy: 0,
      lidRot: 0,
      lidBounced: false,
      geyserH: 0,
      spillW: 0,
      coreRiseT: 0,
    };
    this.pincer = {
      active: false,
      ax: 660,
      bx: 660,
      by: GY(),
      startAx: 660,
      targetBx: 660,
      mergeX: 660,
      halfW: 112,
      halfH: 96,
    };
    this.skyDrop = {
      active: false,
      safeSide: 'LEFT',
      safeWidth: 145,
      timer: 0,
      maxTimer: 140,
      dropX: 540,
      impacted: false,
    };
    this.absorbedBuildings = [];
    this.absorbAnimItems = [];
    this.projectiles = [];
    this.miniSlimes = [];
    this.puddles = [];
    this.floorCracks = [];
    this.acidChunks = [];
    this.bubbles = makeBubbles();
    this.hitFlash = 0;
    this.wobblePhase = 0;
    this.comboHitsLeft = 0;
    this.posture = 0;
    this.maxPosture = 125;
    this.postureDelay = 0;
    this.fatalTaken = false;
    this.updateCore();
  },

  setupMovie() {
    this.reset();
    this.radiusX = 16;
    this.radiusY = 8;
    this.jumpY = 0;
    this.introMovie = {
      lidX: this.x,
      lidY: GY() - 3,
      lidVx: 0,
      lidVy: 0,
      lidRot: 0,
      lidBounced: false,
      geyserH: 0,
      spillW: 0,
      coreRiseT: 0,
    };
    this.updateCore();
  },

  skipPhaseChange() {
    for (const item of this.absorbAnimItems) {
      this.absorbedBuildings.push({
        ox: (Math.random() - 0.5) * 124,
        oy: -38 - Math.random() * 90,
        rot: item.rot,
        type: item.type,
        phase: Math.random() * 6.28,
        meltSeed: Math.random() * 10,
      });
    }
    this.absorbAnimItems = [];
    this.radiusX = 156;
    this.radiusY = 164;
    this.squashX = 1;
    this.squashY = 1;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.updateCore();
  },

  updateMovie(t, flags) {
    this.wobblePhase += 0.085;
    for (const b of this.bubbles) {
      b.ny -= b.speed;
      if (b.ny < 0.08) b.ny = 0.88;
    }
    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      this.floorCracks[i].life += 1;
      if (this.floorCracks[i].life >= this.floorCracks[i].maxLife) this.floorCracks.splice(i, 1);
    }
    for (let i = this.acidChunks.length - 1; i >= 0; i--) {
      const c = this.acidChunks[i];
      c.x += c.vx;
      c.y += c.vy;
      c.vy += 0.25;
      c.life += 1;
      if (c.y >= GY()) {
        c.y = GY();
        c.vy *= -0.28;
        c.vx *= 0.65;
      }
      if (c.life >= c.maxLife) this.acidChunks.splice(i, 1);
    }

    const im = this.introMovie;
    if (t < 46) {
      Effects.camX = lerp(Effects.camX, 380, 0.06);
      if (t === 20 || t === 33) {
        im.lidVy = t === 20 ? -2.9 : -3.8;
        Sound.bossStep();
        Effects.shakeMag = Math.max(Effects.shakeMag, t === 20 ? 2.5 : 3.8);
        for (let k = 0; k < 5; k++) {
          this.acidChunks.push({
            x: this.x + (k % 2 === 0 ? -24 : 24),
            y: GY() - 4,
            vx: (k % 2 === 0 ? -1 : 1) * (1.8 + Math.random() * 2.2),
            vy: -1.4 - Math.random() * 2.0,
            size: 2,
            color: '#44ffbb',
            life: 0,
            maxLife: 24,
          });
        }
      }
      if (t > 14) {
        im.lidY += im.lidVy;
        im.lidVy += 0.45;
        if (im.lidY >= GY() - 3) {
          im.lidY = GY() - 3;
          im.lidVy = 0;
        }
        if (Math.random() < 0.4) {
          this.acidChunks.push({
            x: this.x + (Math.random() < 0.5 ? -26 : 26),
            y: GY() - 3,
            vx: (Math.random() - 0.5) * 3.0,
            vy: -1.2 - Math.random() * 1.8,
            size: 2,
            color: '#66ffcc',
            life: 0,
            maxLife: 20,
          });
        }
      }
    } else if (t < 100) {
      Effects.camX = lerp(Effects.camX, 380, 0.08);
      if (!flags.landed) {
        flags.landed = true;
        im.lidVx = -1.9;
        im.lidVy = -11.4;
        Sound.bossSlam();
        Sound.slimeSquish();
        Effects.shakeMag = 8;
        Effects.addShockwave(this.x, GY(), '#33eeaa', 150, 3);
        Effects.spawnParticles(this.x, GY() - 8, '#44ffbb', 30, 4.8, 2);
        this.spawnGroundCrackAndChunks(this.x, 22);
      }
      const p = clamp((t - 46) / 34, 0, 1);
      im.geyserH = Math.sin(p * Math.PI * 0.78) * 104;
      im.spillW = lerp(im.spillW, 130, 0.08);
      if (Math.random() < 0.78) {
        this.acidChunks.push({
          x: this.x + (Math.random() - 0.5) * 34,
          y: GY() - im.geyserH * (0.4 + Math.random() * 0.6),
          vx: (Math.random() - 0.5) * 5.2,
          vy: -2.2 - Math.random() * 3.4,
          size: Math.random() < 0.35 ? 4 : 3,
          color: Math.random() < 0.5 ? '#44ffbb' : '#aaffee',
          life: 0,
          maxLife: 32,
        });
      }
      if (t === 74) Sound.slimeSquish();
    } else if (t < 168) {
      Effects.camX = lerp(Effects.camX, 380, 0.08);
      const p = clamp((t - 100) / 65, 0, 1);
      im.geyserH = lerp(im.geyserH, 0, 0.14);
      im.spillW = lerp(im.spillW, 218, 0.08);
      im.coreRiseT = clamp((t - 115) / 42, 0, 1);
      this.radiusX = lerp(28, 108, p);
      this.radiusY = lerp(14, 118, p);
      this.squashX = 1 + Math.sin(t * 0.3) * 0.14 * (1 - p * 0.65);
      this.squashY = 1 - Math.sin(t * 0.3) * 0.14 * (1 - p * 0.65);
      if (t === 116 || t === 142) {
        Sound.slimeSquish();
      }
      if (t >= 165 && !flags.roared) {
        flags.roared = true;
        this.radiusX = 108;
        this.radiusY = 118;
        this.squashX = 1.26;
        this.squashY = 0.8;
        Sound.slimeSquish();
        Sound.bossRoar();
        Effects.shakeMag = 6.5;
        Effects.triggerZoom(1.08, 16);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#33eeaa', 190, 3);
      }
    } else if (t < 245) {
      im.geyserH = 0;
      im.spillW = lerp(im.spillW, 0, 0.12);
      im.coreRiseT = 1;
      this.squashX = lerp(this.squashX, 1, 0.12);
      this.squashY = lerp(this.squashY, 1, 0.12);
      const targetCam = clamp(220 * 0.65 + this.x * 0.35 - Const.PW / 2, 0, WW() - Const.PW);
      Effects.camX = lerp(Effects.camX, targetCam, 0.1);
    } else {
      this.radiusX = 108;
      this.radiusY = 118;
      this.squashX = 1;
      this.squashY = 1;
      this.updateCore();
      return true;
    }

    if (t >= 46) {
      if (!im.lidBounced || Math.abs(im.lidVy) > 0.2 || im.lidY < GY() - 3) {
        im.lidX += im.lidVx;
        im.lidY += im.lidVy;
        im.lidVy += 0.32;
        im.lidRot += im.lidBounced ? 0.06 : 0.18;
        if (im.lidY >= GY() - 3) {
          im.lidY = GY() - 3;
          if (!im.lidBounced) {
            im.lidBounced = true;
            im.lidVy = -3.4;
            im.lidVx *= 0.55;
            Sound.guard();
            Effects.spawnParticles(im.lidX, GY() - 2, '#aaccdd', 8, 2.4, 1.5);
          } else {
            im.lidVy = 0;
            im.lidVx = 0;
            im.lidRot = Math.round(im.lidRot / Math.PI) * Math.PI;
          }
        }
      }
    }
    this.updateCore();
    return false;
  },

  updateCore() {
    const curH = this.radiusY * this.squashY;
    if (this.state === 'STAGGER') {
      this.corePos!.x = this.x + Math.sin(this.wobblePhase * 1.2) * 3;
      this.corePos!.y = GY() - 48 + Math.cos(this.wobblePhase * 1.4) * 2.5;
    } else {
      this.corePos!.x = this.x + Math.sin(this.wobblePhase * 0.6) * 5;
      this.corePos!.y = GY() - this.jumpY - curH * 0.48 + Math.cos(this.wobblePhase) * 3.5;
    }
    this.corePos!.r = this.phase === 2 ? 26 : 22;
  },

  getWireTargets() {
    if (this.skyDrop.active || this.jumpY > 180) return [];
    return [
      { x: this.corePos!.x, y: this.corePos!.y, type: 'BOSS_CORE' },
      { x: this.x, y: GY() - this.jumpY - this.radiusY * this.squashY + 12, type: 'BOSS_HEAD' },
    ];
  },

  getHitTargets() {
    if (this.jumpY > 95 || this.skyDrop.active) return [];
    if (this.pincer.active) {
      return [
        {
          id: 'BODY_L',
          x: this.pincer.ax,
          y: GY() - 36,
          r: this.pincer.halfW * 0.45,
          mult: 1.0,
          crit: false,
          postureMult: 0.12,
        },
        {
          id: 'BODY_R',
          x: this.pincer.bx,
          y: this.pincer.by - 36,
          r: this.pincer.halfW * 0.45,
          mult: 1.0,
          crit: false,
          postureMult: 0.12,
        },
      ];
    }
    const curH = this.radiusY * this.squashY;
    const curW = this.radiusX * this.squashX;
    if (this.state === 'STAGGER') {
      return [
        {
          id: 'CORE',
          x: this.corePos!.x,
          y: this.corePos!.y,
          r: this.corePos!.r + 16,
          mult: 1.9,
          crit: true,
          postureMult: 1.0,
        },
      ];
    }
    return [
      {
        id: 'CORE',
        x: this.corePos!.x,
        y: this.corePos!.y,
        r: this.corePos!.r + 6,
        mult: 1.2,
        crit: false,
        postureMult: 0.25,
      },
      {
        id: 'BODY_L',
        x: this.x - curW * 0.42,
        y: GY() - this.jumpY - curH * 0.35,
        r: curW * 0.44,
        mult: 1.0,
        crit: false,
        postureMult: 0.12,
      },
      {
        id: 'BODY_R',
        x: this.x + curW * 0.42,
        y: GY() - this.jumpY - curH * 0.35,
        r: curW * 0.44,
        mult: 1.0,
        crit: false,
        postureMult: 0.12,
      },
    ];
  },

  onEngulfStruggle() {
    this.hitFlash = 4;
    this.engulfFlash = 6;
    this.squashX = 1.16;
    this.squashY = 0.86;
    this.spawnGroundCrackAndChunks(this.x, 4);
  },

  onEngulfEscape(brokeOut, player) {
    if (brokeOut) {
      const dmg = 110;
      this.hitFlash = 7;
      this.squashX = 1.42;
      this.squashY = 0.62;
      this.spawnGroundCrackAndChunks(this.x, 18, '#ffe055');
      player.registerHit(dmg, true);
      this.onHit(dmg, this.corePos!.x, this.corePos!.y, true, `体内破裂 ${dmg}!!`);
      this.addPosture!(55);
    } else {
      this.squashX = 1.25;
      this.squashY = 0.78;
      Sound.slimeSquish();
    }
    // 脱出・吐出の勢いで子スライムも飛び散る
    for (let k = 0; k < 2; k++) {
      if (this.miniSlimes.length >= 12) this.miniSlimes.shift();
      this.miniSlimes.push({
        x: this.x + (k === 0 ? -36 : 36),
        y: GY() - 28,
        vx: (k === 0 ? -1 : 1) * (3.6 + Math.random() * 1.4),
        vy: -3.8 - Math.random(),
        reflected: false,
        life: 210,
        phase: k * 1.5,
      });
    }
    if (this.state !== 'STAGGER' && this.state !== 'PHASE_CHANGE' && this.state !== 'DEAD') {
      this.state = 'RECOVER';
      this.stateTimer = 0;
    }
  },

  onHit(dmg, hitX, hitY, _isCrit, label, _targetRef, partId) {
    if (this.state === 'DEAD') return;
    let actualDmg = dmg;
    let text = label;

    const col = this.phase === 2 ? '#55ff88' : '#44ffbb';
    for (let i = 0; i < (dmg >= 85 ? 6 : 3); i++) {
      this.acidChunks.push({
        x: hitX,
        y: hitY,
        vx: (Math.random() - 0.5) * 4.2,
        vy: -1.4 - Math.random() * 2.4,
        size: i % 2 === 0 ? 3 : 2,
        color: col,
        life: 0,
        maxLife: 24 + Math.random() * 14,
      });
    }

    if (this.state === 'STAGGER' || label) {
      this.hitFlash = 5;
      Sound.hit(true);
      Effects.spawnParticles(hitX, hitY, '#ffe066', 18, 4.5, 2.2);
      Effects.spawnFloatingText(hitX + (Math.random() - 0.5) * 14, hitY - 10, text || `${actualDmg}!!`, '#ffdd44', 28);
    } else if (dmg >= 85) {
      const pierceRatio = dmg >= 190 ? 0.44 : dmg >= 140 ? 0.34 : 0.26;
      actualDmg = Math.max(12, Math.round(dmg * pierceRatio));
      text = `${actualDmg} (粘液貫通)`;
      this.hitFlash = 4;
      Sound.hit(dmg >= 170);
      Sound.slimeSquish();
      Effects.spawnParticles(hitX, hitY, '#88ffcc', 12, 3.8, 2);
      Effects.spawnFloatingText(hitX + (Math.random() - 0.5) * 14, hitY - 12, text, '#88ffbb', 21);
      const bonusPosture = partId === 'CORE' ? 6 : 2;
      this.addPosture!(bonusPosture);
    } else {
      const hitCore = partId === 'CORE';
      actualDmg = hitCore ? 5 : 1;
      text = hitCore ? '5 (コア振動)' : '1 (粘液吸収)';
      Sound.slimeSquish();
      Effects.spawnParticles(hitX, hitY, '#44ffbb', 5, 2.5, 1.5);
      Effects.spawnFloatingText(
        hitX + (Math.random() - 0.5) * 14,
        hitY - 8,
        text,
        hitCore ? '#aaffdd' : '#88ddbb',
        hitCore ? 17 : 15
      );
    }

    this.hp = Math.max(0, this.hp - actualDmg);

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
      this.phase = 2;
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.pincer.active = false;
      this.skyDrop.active = false;
      this.bodyTilt = 0;
      this.jumpY = 0;
      this.miniSlimes = [];
      this.maxPosture = 155;
      this.posture = 0;
      this.fatalTaken = false;
      Sound.bossRoar();
      Sound.slimeSquish();
      Effects.triggerHitStop(10, 6);
      Effects.triggerFlash(0.45, '#33ffaa');
      this.absorbAnimItems = [
        { x: Math.max(80, this.x - 320), y: GY() - 36, rot: 0, type: 'wall' },
        { x: Math.max(120, this.x - 190), y: GY() - 40, rot: 0.3, type: 'pillar' },
        { x: Math.max(160, this.x - 110), y: GY() - 28, rot: -0.3, type: 'sign' },
        { x: Math.min(WW() - 80, this.x + 300), y: GY() - 36, rot: 0.2, type: 'wall' },
        { x: Math.min(WW() - 120, this.x + 185), y: GY() - 40, rot: -0.4, type: 'pillar' },
        { x: Math.min(WW() - 160, this.x + 115), y: GY() - 26, rot: 0.5, type: 'sign' },
      ];
    }
    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      this.pincer.active = false;
      this.skyDrop.active = false;
      this.bodyTilt = 0;
      this.jumpY = 0;
      Effects.triggerSlowMo(50, 0.25);
      Effects.triggerFlash(0.7, '#ffffff');
      Effects.triggerHitStop(14, 8);
      Sound.ultimate(true);
      this.spawnGroundCrackAndChunks(this.corePos!.x, 24);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#55ffaa', 230, 4);
    }
  },

  onParried(knockDir) {
    this.addPosture!(60);
    if (this.state === 'STAGGER') return;

    if (this.currentPattern === 'DEBRIS_MAELSTROM' && (this.comboHitsLeft ?? 0) > 1) {
      this.hitFlash = 5;
      Effects.spawnFloatingText(this.corePos!.x, this.corePos!.y - 28, 'PARRIED! (連続回転中)', '#ffe055', 20);
    } else {
      if (this.pincer.active) {
        this.x = clamp(this.pincer.mergeX, 145, WW() - 145);
        this.pincer.active = false;
      }
      this.skyDrop.active = false;
      this.bodyTilt = 0;
      this.state = 'RECOVER';
      this.stateTimer = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.squashX = 1.24;
      this.squashY = 0.76;
      this.vx = knockDir * 1.6;
      Effects.spawnFloatingText(this.corePos!.x, this.corePos!.y - 28, 'PARRIED! (体幹削り)', '#ffe066', 22);
    }
  },

  chooseAttack(player) {
    this.facing = player.x < this.x ? -1 : 1;
    this.hitPlayerThisAttack = false;
    this.pincer.active = false;
    this.skyDrop.active = false;
    this.bodyTilt = 0;
    this.slidePuddleStep = 0;
    if (this.titanDropCooldown > 0) this.titanDropCooldown--;
    const dist = Math.abs(player.x - this.x);
    const p2 = this.phase === 2;
    let pool: string[] = [];

    if (dist <= 185) {
      if (!p2) pool.push('SLIME_SLIDE');
      pool.push('ENGULF_TRAP', 'PRESSURE_BURST', 'SPLIT_PINCER', 'MINI_GEL_RUSH');
    } else if (dist <= 350) {
      if (!p2) pool.push('SLIME_SLIDE');
      pool.push('SPLIT_PINCER', 'BOUND_PRESS', 'MINI_GEL_RUSH', 'ENGULF_TRAP', 'SLIME_LOB');
    } else {
      if (!p2) pool.push('SLIME_SLIDE');
      pool.push('SLIME_LOB', 'MINI_GEL_RUSH', 'SPLIT_PINCER');
    }

    if (p2) {
      if (dist <= 250) {
        pool.push('DEBRIS_MAELSTROM', 'MINI_GEL_RUSH');
      } else {
        pool.push('RUBBLE_REGURGITATE', 'SLIME_LOB');
      }
      if (this.titanDropCooldown <= 0) {
        pool.push('TITAN_DROP_SLAM');
      }
    }

    pool = pool.filter((p) => p !== this.lastPattern);
    const pick = pool[Math.floor(Math.random() * pool.length)] || 'MINI_GEL_RUSH';
    this.currentPattern = pick;
    this.lastPattern = pick;
    this.state = 'WINDUP';
    this.stateTimer = 0;
    this.attackTargetX = clamp(player.x, 110, WW() - 110);

    this.isUnblockable = ['ENGULF_TRAP', 'PRESSURE_BURST', 'BOUND_PRESS', 'TITAN_DROP_SLAM'].includes(pick);
    this.isParryable = !this.isUnblockable;
    this.comboHitsLeft = pick === 'DEBRIS_MAELSTROM' ? (p2 ? 3 : 2) : pick === 'BOUND_PRESS' ? 2 : 1;

    if (pick === 'SPLIT_PINCER') {
      const center = clamp(player.x, 210, WW() - 210);
      const dir = player.x < this.x ? -1 : 1;
      this.pincer = {
        active: true,
        ax: this.x,
        bx: this.x,
        by: GY(),
        startAx: clamp(center - dir * 135, 110, WW() - 110),
        targetBx: clamp(center + dir * 135, 110, WW() - 110),
        mergeX: center,
        halfW: p2 ? 156 : 112,
        halfH: p2 ? 114 : 86,
      };
    } else if (pick === 'TITAN_DROP_SLAM') {
      this.titanDropCooldown = 4;
      const safeSide: 'LEFT' | 'RIGHT' = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
      this.skyDrop = {
        active: false,
        safeSide,
        safeWidth: 145,
        timer: 0,
        maxTimer: 140,
        dropX: safeSide === 'LEFT' ? 540 : 420,
        impacted: false,
      };
    }

    Sound.bossWarn(this.isUnblockable);
  },

  update(dt, player) {
    this.wobblePhase += 0.085 * dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.engulfFlash > 0) this.engulfFlash -= dt;
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.2 * dt);

    const bubbleMult = this.currentPattern === 'PRESSURE_BURST' && this.state === 'WINDUP' ? 2.6 : 1.0;
    for (const b of this.bubbles) {
      b.ny -= b.speed * bubbleMult * dt;
      if (b.ny < 0.08) {
        b.ny = 0.86 + Math.random() * 0.08;
        b.nx = (Math.random() - 0.5) * 1.4;
      }
    }

    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      this.floorCracks[i].life += dt;
      if (this.floorCracks[i].life >= this.floorCracks[i].maxLife) this.floorCracks.splice(i, 1);
    }

    for (let i = this.acidChunks.length - 1; i >= 0; i--) {
      const c = this.acidChunks[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 0.25 * dt;
      c.life += dt;
      if (c.y >= GY()) {
        c.y = GY();
        c.vy *= -0.28;
        c.vx *= 0.65;
      }
      if (c.life >= c.maxLife) this.acidChunks.splice(i, 1);
    }

    const p2 = this.phase === 2;
    const spd = p2 ? 1.14 : 1.0;

    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const t = this.stateTimer;
      this.squashX = lerp(this.squashX, 2.15, 0.045 * dt);
      this.squashY = lerp(this.squashY, 0.14, 0.045 * dt);
      if (Math.random() < 0.65) {
        Effects.spawnParticles(
          this.x + (Math.random() - 0.5) * 165,
          GY() - 16 - Math.random() * 68,
          p2 ? '#55ff88' : '#44ffaa',
          5,
          3.2,
          2
        );
      }
      if (prevT < 48 && t >= 48) {
        Sound.slimeSquish();
        Effects.shakeMag = Math.max(Effects.shakeMag, 5);
        Effects.addShockwave(this.x, GY() - 24, p2 ? '#55ff88' : '#33eeaa', 155, 3);
        this.spawnGroundCrackAndChunks(this.x, 16);
      }
      if (prevT < 112 && t >= 112) {
        Sound.bossSlam();
        Sound.slimeSquish();
        Effects.triggerZoom(1.1, 18);
        Effects.triggerFlash(0.45, '#bbffdd');
        Effects.shakeMag = Math.max(Effects.shakeMag, 8);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe066', 235, 4);
        Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#ffe066', 32, 5.2, 2.4);
      }
      this.updateCore();
      return;
    }

    const prevT = this.stateTimer ?? 0;
    this.stateTimer = prevT + dt * spd;
    const t = this.stateTimer;

    if (this.state === 'IDLE') {
      this.pincer.active = false;
      this.skyDrop.active = false;
      this.bodyTilt = lerp(this.bodyTilt, 0, 0.2);
      this.squashX = lerp(this.squashX, 1 + Math.sin(this.wobblePhase) * 0.04, 0.14);
      this.squashY = lerp(this.squashY, 1 - Math.sin(this.wobblePhase) * 0.04, 0.14);
      this.jumpY *= 0.85;
      if (t > (p2 ? 18 : 24)) {
        if (Math.abs(player.x - this.x) > 375 && Math.random() < 0.35) {
          this.state = 'MOVE';
          this.stateTimer = 0;
        } else {
          this.chooseAttack(player);
        }
      }
    } else if (this.state === 'MOVE') {
      const dir = player.x < this.x ? -1 : 1;
      this.facing = dir;
      const hop = Math.abs(Math.sin(t * 0.16));
      this.jumpY = hop * 24;
      this.squashY = 0.85 + hop * 0.24;
      this.squashX = 1.15 - hop * 0.2;
      this.x = clamp(this.x + dir * (p2 ? 3.1 : 2.3) * dt, 145, WW() - 145);
      if (Math.abs(player.x - this.x) < 225 || t > 38) {
        this.jumpY = 0;
        Sound.slimeSquish();
        this.chooseAttack(player);
      }
    } else if (this.state === 'PHASE_CHANGE') {
      Effects.camX = lerp(Effects.camX, clamp(this.x - Const.PW / 2, 0, WW() - Const.PW), 0.1);
      Effects.shakeMag = Math.max(Effects.shakeMag, 3.0);
      if (t < 18 && Math.abs(player.x - this.x) < 210) {
        player.vx = (player.x < this.x ? -1 : 1) * 4.8;
      }
      for (let i = this.absorbAnimItems.length - 1; i >= 0; i--) {
        const item = this.absorbAnimItems[i];
        item.x = lerp(item.x ?? 0, this.x, 0.08 * dt);
        item.y = lerp(item.y ?? 0, this.corePos!.y, 0.08 * dt);
        item.rot += 0.11 * dt;
        if (Math.hypot(item.x - this.x, item.y - this.corePos!.y) < 32) {
          this.absorbedBuildings.push({
            ox: (Math.random() - 0.5) * 124,
            oy: -38 - Math.random() * 90,
            rot: item.rot,
            type: item.type,
            phase: Math.random() * 6.28,
            meltSeed: Math.random() * 10,
          });
          this.absorbAnimItems.splice(i, 1);
          Sound.slimeSquish();
          Effects.shakeMag = 6;
          this.squashX = 1.18;
          this.squashY = 0.86;
        }
      }
      this.radiusX = lerp(this.radiusX, 156, 0.045 * dt);
      this.radiusY = lerp(this.radiusY, 164, 0.045 * dt);
      this.squashX = lerp(this.squashX, 1, 0.1);
      this.squashY = lerp(this.squashY, 1, 0.1);

      if (prevT < 90 && t >= 90) {
        Sound.bossRoar();
        Effects.triggerZoom(1.1, 24);
        Effects.shakeMag = Math.max(Effects.shakeMag, 7);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#55ff88', 210, 4);
        Effects.spawnFloatingText(this.x, GY() - 200, 'PHASE 2: 廃墟吸収・超巨大化！！', '#66ff88', 32);
      }
      if (t > 118) {
        this.radiusX = 156;
        this.radiusY = 164;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'STAGGER') {
      this.pincer.active = false;
      this.squashX = lerp(this.squashX, 1.28, 0.15);
      this.squashY = lerp(this.squashY, 0.64, 0.15);
      this.vx *= 0.85;
      this.x = clamp(this.x + this.vx * dt, 145, WW() - 145);
      if (t > (p2 ? 154 : 118)) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      const pat = this.currentPattern;

      if (pat === 'SLIME_SLIDE') {
        this.squashX = lerp(this.squashX, 0.72, 0.16);
        this.squashY = lerp(this.squashY, 1.32, 0.16);
        if (t >= 25) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.slidePuddleStep = 0;
          this.vx = this.facing * 14.5;
          Sound.slimeSquish();
          Sound.swordSwing();
          this.spawnGroundCrackAndChunks(this.x, 12);
        }
      } else if (pat === 'ENGULF_TRAP') {
        this.squashX = lerp(this.squashX, 1.18, 0.16);
        this.squashY = lerp(this.squashY, 0.86, 0.16);
        // 吸引パーティクル
        if (Math.random() < 0.75) {
          const px = this.x + this.facing * (45 + Math.random() * 115);
          Effects.spawnParticles(px, GY() - 10 - Math.random() * 24, '#77ffbb', 1, 1.8, 1.5, -0.02);
        }
        if (t >= 28) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.vx = this.facing * (p2 ? 6.4 : 5.6);
          Sound.slimeSquish();
        }
      } else if (pat === 'SPLIT_PINCER') {
        const pn = this.pincer;
        this.x = lerp(this.x, pn.mergeX, 0.16);
        if (t <= 22) {
          const p = Math.min(1, t / 22);
          pn.ax = lerp(this.x, pn.startAx, p);
          pn.bx = lerp(this.x, pn.targetBx, p);
          pn.by = GY() - Math.sin(p * Math.PI) * 115;
          if (Math.floor(t) === 2) {
            Sound.slimeSquish();
            this.spawnGroundCrackAndChunks(this.x, 12);
          }
        } else {
          pn.ax = pn.startAx;
          pn.bx = pn.targetBx;
          pn.by = GY();
          this.squashX = lerp(this.squashX, 0.78, 0.18);
          this.squashY = lerp(this.squashY, 1.26, 0.18);
        }
        if (t >= 42) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.swordSwing();
          Sound.slimeSquish();
        }
      } else if (pat === 'PRESSURE_BURST') {
        const prog = Math.min(1, t / 32);
        this.squashX = lerp(this.squashX, 0.8 + prog * 0.48, 0.16);
        this.squashY = lerp(this.squashY, 1.24 - prog * 0.1, 0.16);
        if (t >= 32) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.squashX = 1.46;
          this.squashY = 0.58;
          Sound.bossSlam();
          Sound.slimeSquish();
          Effects.triggerHitStop(7, 8);
          const r = this.radiusX + 64;
          Effects.addShockwave(this.x, GY() - 16, '#55ff66', r, 4);
          this.spawnGroundCrackAndChunks(this.x, 24);
          if (Math.abs(player.x - this.x) < r && player.y > GY() - 115) {
            player.receiveAttack(42, player.x < this.x ? -1 : 1, this.x, GY() - 30, false, this);
          }
          for (let k = -1; k <= 1; k++) {
            this.puddles.push({
              x: clamp(this.x + k * (this.radiusX + 24), 46, WW() - 46),
              halfW: 25,
              life: 270,
              maxLife: 270,
              phase: Math.random() * 6,
            });
          }
          this.spawnMiniSwarm(p2 ? 6 : 4, this.x);
        }
      } else if (pat === 'MINI_GEL_RUSH') {
        this.squashX = lerp(this.squashX, 1.24, 0.14);
        this.squashY = lerp(this.squashY, 0.78, 0.14);
        if (t >= 24) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.slimeSquish();
          Sound.bossSlam();
          const cnt = p2 ? 9 : 6;
          const spawnX = this.x + this.facing * (this.radiusX * 0.52);
          this.spawnGroundCrackAndChunks(spawnX, 12);
          this.spawnMiniSwarm(cnt, spawnX, this.facing);
        }
      } else if (pat === 'BOUND_PRESS') {
        this.squashX = lerp(this.squashX, 1.38, 0.18);
        this.squashY = lerp(this.squashY, 0.56, 0.18);
        this.attackTargetX = lerp(this.attackTargetX, clamp(player.x, 140, WW() - 140), 0.15 * dt);
        if (t >= 30) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.slimeSquish();
          this.vy = 8.4;
          const airFrames = (2 * this.vy) / 0.28;
          this.vx = (this.attackTargetX - this.x) / airFrames;
        }
      } else if (pat === 'SLIME_LOB') {
        this.squashX = lerp(this.squashX, 0.88, 0.14);
        this.squashY = lerp(this.squashY, 1.16, 0.14);
        if (t >= 26) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.slimeSquish();
          const spawnX = this.x + this.facing * (this.radiusX * 0.38);
          const spawnY = this.corePos!.y - 16;
          const count = p2 ? 3 : 2;
          const grav = 0.19;
          for (let k = 0; k < count; k++) {
            const spread = (k - (count - 1) / 2) * 86;
            const targetX = clamp(player.x + spread, 56, WW() - 56);
            const flightFrames = 74 + k * 14;
            const vx = (targetX - spawnX) / flightFrames;
            const vy = (GY() - 10 - spawnY - 0.5 * grav * flightFrames * flightFrames) / flightFrames;
            this.projectiles.push({
              x: spawnX,
              y: spawnY,
              vx,
              vy,
              targetX,
              flightTime: 0,
              totalFlight: flightFrames,
              kind: 'glob',
              reflected: false,
              life: 260,
              rot: 0,
              grav,
              bouncesLeft: 0,
            });
          }
        }
      } else if (pat === 'RUBBLE_REGURGITATE') {
        this.bodyTilt = lerp(this.bodyTilt, -this.facing * 0.30, 0.14);
        this.squashX = lerp(this.squashX, 1.14, 0.14);
        this.squashY = lerp(this.squashY, 0.86, 0.14);
        if (Math.random() < 0.55) {
          Effects.spawnParticles(
            this.corePos!.x - this.facing * 24 + (Math.random() - 0.5) * 26,
            this.corePos!.y + (Math.random() - 0.5) * 20,
            '#88ffaa',
            1,
            2.2,
            1.8
          );
        }
        if (t >= 42) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.bodyTilt = this.facing * 0.22;
          this.squashX = 0.88;
          this.squashY = 1.16;
          Sound.slimeSquish();
          Sound.bossRoar();
          const spawnX = this.x + this.facing * (this.radiusX * 0.42);
          const spawnY = this.corePos!.y - 12;
          const kinds: ('pillar' | 'sign')[] = ['pillar', 'sign', 'pillar'];
          const redIdx = Math.floor(Math.random() * 3);
          const grav = 0.105;
          for (let k = 0; k < 3; k++) {
            const targetX = clamp(player.x - this.facing * (18 + k * 56), 55, WW() - 55);
            const flightFrames = 84 + k * 24;
            const vx = (targetX - spawnX) / flightFrames;
            const vy = (GY() - spawnY - 0.5 * grav * flightFrames * flightFrames) / flightFrames;
            this.projectiles.push({
              x: spawnX,
              y: spawnY,
              vx,
              vy,
              targetX,
              flightTime: 0,
              totalFlight: flightFrames,
              kind: kinds[k],
              reflected: false,
              unblockable: k === redIdx,
              life: 380,
              rot: 0,
              grav,
              bouncesLeft: 2,
            });
          }
        }
      } else if (pat === 'TITAN_DROP_SLAM') {
        this.squashX = lerp(this.squashX, 1.56, 0.18);
        this.squashY = lerp(this.squashY, 0.42, 0.18);
        if (Math.random() < 0.7) {
          Effects.spawnParticles(this.x + (Math.random() - 0.5) * this.radiusX, GY() - 8, '#ff5544', 1, 2.6, 2);
        }
        if (t >= 26) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.skyDrop.active = true;
          this.skyDrop.timer = 0;
          this.skyDrop.impacted = false;
          this.vy = 24;
          this.squashX = 0.72;
          this.squashY = 1.38;
          Sound.bossSlam();
          Sound.bossRoar();
          Effects.shakeMag = Math.max(Effects.shakeMag, 7.5);
          this.spawnGroundCrackAndChunks(this.x, 16, '#ff4444');
        }
      } else if (pat === 'DEBRIS_MAELSTROM') {
        this.squashX = lerp(this.squashX, 1.14, 0.14);
        this.squashY = lerp(this.squashY, 0.9, 0.14);
        if (t >= 24) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.swordSwing();
        }
      }
    } else if (this.state === 'ATTACK') {
      const pat = this.currentPattern;

      if (pat === 'SLIME_SLIDE') {
        this.squashX = lerp(this.squashX, 1.52, 0.22);
        this.squashY = lerp(this.squashY, 0.58, 0.22);
        this.x = clamp(this.x + this.vx * dt, 120, WW() - 120);
        this.vx *= Math.pow(0.955, dt);
        if (t < 24 && Math.random() < 0.72) {
          this.acidChunks.push({
            x: this.x - this.facing * 45,
            y: GY() - 6,
            vx: -this.facing * (1.2 + Math.random() * 2.2),
            vy: -1.4 - Math.random() * 1.8,
            size: 3,
            color: '#44ffbb',
            life: 0,
            maxLife: 24,
          });
        }
        const nextPuddleT = (this.slidePuddleStep + 1) * 6;
        if (this.slidePuddleStep < 4 && t >= nextPuddleT) {
          this.slidePuddleStep++;
          this.puddles.push({
            x: clamp(this.x - this.facing * 24, 42, WW() - 42),
            halfW: 24,
            life: 285,
            maxLife: 285,
            phase: Math.random() * 6,
          });
        }
        if (t >= 2 && t <= 24 && !this.hitPlayerThisAttack) {
          const hitR = this.radiusX * 1.24;
          if (Math.abs(player.x - this.x) < hitR && player.y > GY() - 58) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(36, this.facing, this.x + this.facing * 35, GY() - 24, true, this);
          }
        }
        if (t >= 28) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'ENGULF_TRAP') {
        this.squashX = lerp(this.squashX, 1.32, 0.2);
        this.squashY = lerp(this.squashY, 0.74, 0.2);
        this.x = clamp(this.x + this.vx * dt, 130, WW() - 130);
        this.vx *= Math.pow(0.88, dt);

        if (t >= 2 && t <= 16 && !this.hitPlayerThisAttack && player.state !== 'ENGULFED') {
          const grabCenter = this.x + this.facing * (this.radiusX * 0.45);
          if (Math.abs(player.x - grabCenter) < this.radiusX * 0.72 && player.y > GY() - 56) {
            if (player.invulnTimer <= 0 && player.startEngulfed) {
              this.hitPlayerThisAttack = true;
              player.startEngulfed(this);
            }
          }
        }
        if (player.state === 'ENGULFED') {
          // プレイヤーを呑み込んでいる間は拘束終了まで待つ
          this.squashX = lerp(this.squashX, 1.06 + Math.sin(this.wobblePhase * 2) * 0.06, 0.2);
          this.squashY = lerp(this.squashY, 0.96 - Math.sin(this.wobblePhase * 2) * 0.06, 0.2);
          this.vx = 0;
        } else if (t >= 22) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'SPLIT_PINCER') {
        const pn = this.pincer;
        const p = Math.min(1, t / 14);
        const ease = p * p;
        pn.ax = lerp(pn.startAx, pn.mergeX - 18, ease);
        pn.bx = lerp(pn.targetBx, pn.mergeX + 18, ease);
        pn.by = GY();
        this.squashX = 1.25;
        this.squashY = 0.78;
        if (t >= 3 && t <= 14 && !this.hitPlayerThisAttack) {
          if (Math.abs(player.x - pn.ax) < pn.halfW * 0.52 && player.y > GY() - 62) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(38, pn.mergeX >= pn.startAx ? 1 : -1, pn.ax, GY() - 24, true, this);
          } else if (Math.abs(player.x - pn.bx) < pn.halfW * 0.52 && player.y > GY() - 62) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(38, pn.mergeX >= pn.targetBx ? 1 : -1, pn.bx, GY() - 24, true, this);
          }
        }
        if (t >= 14 && pn.active) {
          pn.active = false;
          this.x = clamp(pn.mergeX, 145, WW() - 145);
          this.squashX = 1.38;
          this.squashY = 0.66;
          Sound.bossSlam();
          Sound.slimeSquish();
          Effects.addShockwave(this.x, GY(), p2 ? '#55ff88' : '#44ffbb', 120, 3);
          this.spawnGroundCrackAndChunks(this.x, 18);
          this.spawnMiniSwarm(p2 ? 3 : 2, this.x);
        }
        if (t >= 22) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'BOUND_PRESS') {
        this.x = clamp(this.x + this.vx * dt, 130, WW() - 130);
        this.jumpY += this.vy * dt;
        this.vy -= 0.28 * dt;
        this.squashX = 0.85;
        this.squashY = 1.2;
        if (this.jumpY <= 0) {
          this.jumpY = 0;
          this.squashX = 1.38;
          this.squashY = 0.62;
          Sound.bossSlam();
          Sound.slimeSquish();
          Effects.triggerHitStop(7, 11);
          Effects.shakeMag = Math.max(Effects.shakeMag, 12.5);
          const hitR = this.radiusX + 30;
          Effects.addShockwave(this.x, GY(), '#44ffaa', hitR + 18, 4);
          this.spawnGroundCrackAndChunks(this.x, 22);
          this.spawnMiniSwarm(2, this.x);
          if (!this.hitPlayerThisAttack && Math.abs(player.x - this.x) < hitR && player.y > GY() - 42) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(38, player.x < this.x ? -1 : 1, this.x, GY() - 20, false, this);
          }
          if ((this.comboHitsLeft ?? 0) > 1) {
            this.comboHitsLeft!--;
            this.hitPlayerThisAttack = false;
            this.attackTargetX = clamp(player.x, 140, WW() - 140);
            this.vy = 5.8;
            const airFrames = (2 * this.vy) / 0.28;
            this.vx = (this.attackTargetX - this.x) / airFrames;
            Sound.bossWarn(true);
          } else {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
        }
      } else if (pat === 'TITAN_DROP_SLAM') {
        const sd = this.skyDrop;
        if (sd.timer < sd.maxTimer) {
          this.jumpY = Math.min(390, this.jumpY + 26 * dt);
          sd.timer += dt;
          this.squashX = 0.78;
          this.squashY = 1.28;
        } else if (!sd.impacted) {
          this.x = sd.dropX;
          this.jumpY = Math.max(0, this.jumpY - 40 * dt);
          this.squashX = 0.76;
          this.squashY = 1.32;

          // 落下中の巨体当たり判定
          const bodyTop = GY() - this.jumpY - this.radiusY * this.squashY;
          const bodyBottom = GY() - this.jumpY;
          if (
            !this.hitPlayerThisAttack &&
            Math.abs(player.x - this.x) < this.radiusX * 0.92 &&
            player.y > bodyTop &&
            player.y - 24 < bodyBottom
          ) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(44, player.x < this.x ? -1 : 1, this.x, bodyBottom - 20, false, this);
          }

          if (this.jumpY <= 0) {
            this.jumpY = 0;
            sd.impacted = true;
            sd.active = false;
            this.squashX = 1.65;
            this.squashY = 0.40;
            this.updateCore();
            Sound.bossSlam();
            Sound.slimeSquish();
            Effects.triggerHitStop(10, 14);
            Effects.shakeMag = Math.max(Effects.shakeMag, 15);
            Effects.triggerZoom(1.12, 16);
            Effects.triggerFlash(0.4, '#ff5544');
            Effects.addShockwave(this.x, GY(), '#ff4433', 260, 4);
            Effects.addShockwave(this.x, GY(), '#55ff88', 150, 3);
            this.spawnGroundCrackAndChunks(this.x, 24, '#ff5544');
            this.spawnGroundCrackAndChunks(clamp(this.x - 190, 40, WW() - 40), 10, '#ff5544');
            this.spawnGroundCrackAndChunks(clamp(this.x + 190, 40, WW() - 40), 10, '#ff5544');

            const inDanger = sd.safeSide === 'LEFT' ? player.x > sd.safeWidth : player.x < WW() - sd.safeWidth;
            if (!this.hitPlayerThisAttack && inDanger && player.y > GY() - 135) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(46, player.x < this.x ? -1 : 1, this.x, GY() - 32, false, this);
            }

            Effects.spawnFloatingText(this.corePos!.x, this.corePos!.y - 24, '超質量反動！体幹 -50', '#ffe055', 22);
            this.addPosture!(50);
            if (this.state === 'ATTACK') {
              this.state = 'RECOVER';
              this.stateTimer = -16;
            }
          }
        }
      } else if (pat === 'DEBRIS_MAELSTROM') {
        this.squashX = 1.16;
        this.squashY = 0.88;
        if (t >= 4 && t <= 16 && !this.hitPlayerThisAttack) {
          if (Math.abs(player.x - this.x) < this.radiusX + 58 && player.y > GY() - 138) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(36, player.x < this.x ? -1 : 1, this.x, this.corePos!.y, true, this);
          }
        }
        if (t >= 18) {
          if ((this.comboHitsLeft ?? 0) > 1) {
            this.comboHitsLeft!--;
            this.hitPlayerThisAttack = false;
            this.state = 'WINDUP';
            this.stateTimer = 4;
            Sound.bossWarn(false);
          } else {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
        }
      } else {
        this.bodyTilt = lerp(this.bodyTilt, 0, 0.14);
        if (t >= 20) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (this.state === 'RECOVER') {
      this.pincer.active = false;
      this.skyDrop.active = false;
      this.isParryable = false;
      this.isUnblockable = false;
      this.bodyTilt = lerp(this.bodyTilt, 0, 0.2);
      this.squashX = lerp(this.squashX, 1, 0.15);
      this.squashY = lerp(this.squashY, 1, 0.15);
      if (t > (p2 ? 22 : 28)) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    }

    // 放物線粘液塊・跳ねる溶解瓦礫の更新
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const b = this.projectiles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (!b.reflected) {
        b.vy += b.grav * dt;
        b.flightTime = (b.flightTime ?? 0) + dt;
      }
      b.life -= dt;
      b.rot += (b.kind === 'glob' ? 0.045 : 0.085) * dt;
      const r = b.kind === 'pillar' ? 18 : b.kind === 'glob' ? 22 : 14;
      if (!b.reflected) {
        if (Math.hypot(player.x - b.x, player.y - 10 - b.y) < r) {
          const canParry = !b.unblockable;
          player.receiveAttack(
            b.kind === 'pillar' ? 38 : b.kind === 'sign' ? 30 : 24,
            b.vx > 0 ? 1 : -1,
            b.x,
            b.y,
            canParry,
            this,
            canParry
              ? () => {
                  b.reflected = true;
                  const dx = this.corePos!.x - b.x;
                  const dy = this.corePos!.y - b.y;
                  const d = Math.hypot(dx, dy) || 1;
                  b.vx = (dx / d) * 8.8;
                  b.vy = (dy / d) * 8.8;
                  Effects.spawnFloatingText(player.x, player.y - 32, 'PARRY RETURN!!', '#55ffaa', 22);
                }
              : undefined
          );
          if (!b.reflected) {
            Effects.spawnParticles(b.x, b.y, b.unblockable ? '#ff4444' : '#44ffaa', 12, 3.2, 2);
            this.projectiles.splice(i, 1);
            continue;
          }
        }
      } else if (Math.hypot(b.x - this.corePos!.x, b.y - this.corePos!.y) < this.corePos!.r + 28) {
        const d = b.kind === 'pillar' ? 280 : b.kind === 'glob' ? 240 : 210;
        const pos = b.kind === 'glob' ? 45 : 62;
        player.registerHit(d, true);
        this.onHit(d, b.x, b.y, true, `コア貫通 ${d}!!`);
        this.addPosture!(pos);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (b.y >= GY() && !b.reflected && b.bouncesLeft > 0) {
        b.y = GY() - 2;
        b.vy = b.kind === 'glob' ? -4.6 : -4.0;
        if (b.kind !== 'glob') b.vx *= 0.86;
        b.bouncesLeft--;
        if (b.kind === 'glob') {
          Sound.bossStep();
          this.spawnGroundCrackAndChunks(b.x, 5);
        } else {
          const nextT = (-b.vy + Math.sqrt(b.vy * b.vy + 4 * b.grav)) / b.grav;
          b.flightTime = 0;
          b.totalFlight = nextT;
          b.targetX = clamp(b.x + b.vx * nextT, 18, WW() - 18);
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 3.2);
          this.spawnGroundCrackAndChunks(b.x, 8, b.unblockable ? '#ff4444' : undefined);
        }
      } else if (b.y >= GY() || b.life <= 0 || b.x < 10 || b.x > WW() - 10) {
        if (b.y >= GY() && !b.reflected && b.kind === 'glob') {
          Sound.slimeSquish();
          this.puddles.push({
            x: clamp(b.x, 46, WW() - 46),
            halfW: 36,
            life: 300,
            maxLife: 300,
            phase: Math.random() * 6,
          });
          this.spawnGroundCrackAndChunks(b.x, 8);
          if (Math.random() < 0.45 && this.miniSlimes.length < 12) {
            this.spawnMiniSwarm(1, b.x);
          }
        }
        Effects.spawnParticles(b.x, Math.min(GY(), b.y), b.unblockable ? '#ff4444' : '#44ffaa', 10, 2.8, 2);
        this.projectiles.splice(i, 1);
      }
    }

    // 分裂ミニスライムの更新（画面バウンド＋剣斬り処理＋ジャスガ跳ね返し）
    const isHeavySwing =
      player.state === 'ATTACK' &&
      ['CHARGE_SLASH', 'COUNTER', 'PLUNGE', 'NORMAL3', 'UPPER', 'STINGER', 'ULT', 'TRUE_ULT'].includes(
        player.attackType || ''
      );
    for (let i = this.miniSlimes.length - 1; i >= 0; i--) {
      const m = this.miniSlimes[i];
      if (!m) continue;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (!m.reflected) {
        m.vy += 0.22 * dt;
        if (m.x <= 24 || m.x >= WW() - 24) {
          m.x = clamp(m.x, 24, WW() - 24);
          m.vx *= -1;
        }
      }
      m.life -= dt;
      m.phase += 0.22 * dt;
      if (m.reflected) {
        if (!m.trail) m.trail = [];
        m.trail.push({ x: m.x, y: m.y });
        if (m.trail.length > 6) m.trail.shift();
        if (Math.random() < 0.75) {
          Effects.spawnParticles(
            m.x,
            m.y - 8,
            m.reflectKind === 'parry' ? '#55ffff' : '#ffe066',
            1,
            2.2,
            1.8
          );
        }
      }
      if (!m.reflected && m.y >= GY()) {
        m.y = GY();
        m.vy = -3.8 - Math.random() * 1.6;
      }
      if (!m.reflected) {
        // プレイヤーの剣振りによる処理（重攻撃はコアへ打ち返し、通常斬りは切り捨て）
        if (
          player.state === 'ATTACK' &&
          Math.abs(m.x - (player.x + player.facing * 22)) < 40 &&
          Math.abs(m.y - 8 - (player.y - 12)) < 38
        ) {
          if (isHeavySwing) {
            m.reflected = true;
            m.reflectKind = 'smash';
            m.trail = [{ x: m.x, y: m.y }];
            const dx = this.corePos!.x - m.x;
            const dy = this.corePos!.y - m.y;
            const d = Math.hypot(dx, dy) || 1;
            m.vx = (dx / d) * 9.2;
            m.vy = (dy / d) * 9.2;
            Sound.hit(true);
            Sound.select();
            Effects.triggerHitStop(3, 2);
            Effects.addShockwave(m.x, m.y - 8, '#ffe066', 30, 2);
            const aim = Math.atan2(dy, dx);
            for (let s = 0; s < 3; s++) {
              Effects.addSparkLine(
                m.x,
                m.y - 8,
                aim + (s - 1) * 0.42,
                18 + Math.random() * 10,
                s === 1 ? '#ffffff' : '#ffe066'
              );
            }
            Effects.spawnParticles(m.x, m.y - 8, '#ffe066', 8, 3.8, 2);
            Effects.spawnFloatingText(m.x, m.y - 20, 'SLIME SMASH!!', '#ffe066', 17);
            continue;
          } else {
            Sound.slimeSquish();
            Effects.spawnParticles(m.x, m.y - 6, p2 ? '#55ff88' : '#44ffbb', 10, 3.2, 1.8);
            this.miniSlimes.splice(i, 1);
            continue;
          }
        }

        if (Math.hypot(player.x - m.x, player.y - 10 - (m.y - 7)) < 15) {
          player.receiveAttack(
            12,
            m.vx > 0 ? 1 : -1,
            m.x,
            m.y - 6,
            true,
            this,
            () => {
              m.reflected = true;
              m.reflectKind = 'parry';
              m.trail = [{ x: m.x, y: m.y }];
              const dx = this.corePos!.x - m.x;
              const dy = this.corePos!.y - m.y;
              const d = Math.hypot(dx, dy) || 1;
              m.vx = (dx / d) * 9.4;
              m.vy = (dy / d) * 9.4;
              Effects.addShockwave(m.x, m.y - 8, '#55ffff', 34, 2);
              const aim = Math.atan2(dy, dx);
              for (let s = 0; s < 3; s++) {
                Effects.addSparkLine(m.x, m.y - 8, aim + (s - 1) * 0.35, 20, s === 1 ? '#ffffff' : '#55ffff');
              }
              Effects.spawnFloatingText(player.x, player.y - 28, 'SMASH BACK!!', '#ffe055', 22);
            },
            { noKnockback: true }
          );
          if (!m.reflected) {
            this.miniSlimes.splice(i, 1);
            continue;
          }
        }
      } else if (Math.hypot(m.x - this.corePos!.x, m.y - this.corePos!.y) < this.corePos!.r + 24) {
        const isSmash = m.reflectKind === 'smash';
        const dmg = isSmash ? 105 : 180;
        const posDmg = isSmash ? 18 : 36;
        const burstCol = isSmash ? '#ffe066' : '#55ffff';
        Effects.addShockwave(m.x, m.y, burstCol, 68, 3);
        Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
        for (let s = 0; s < 5; s++) {
          Effects.addSparkLine(
            m.x,
            m.y,
            (s / 5) * Math.PI * 2 + Math.random() * 0.35,
            22 + Math.random() * 12,
            s % 2 === 0 ? '#ffffff' : burstCol
          );
        }
        Effects.spawnParticles(m.x, m.y, burstCol, 16, 4.6, 2.2);
        Sound.hit(true);
        Sound.slimeSquish();
        player.registerHit(dmg, true);
        this.onHit(dmg, m.x, m.y, true, `分裂逆撃 ${dmg}!!`);
        this.addPosture!(posDmg);
        if (this.miniSlimes.length === 0) break;
        this.miniSlimes.splice(i, 1);
        continue;
      }
      if (m.life <= 0 || m.x < 0 || m.x > WW()) this.miniSlimes.splice(i, 1);
    }

    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      pd.life -= dt;
      pd.phase += 0.14 * dt;
      if (this.state !== 'PHASE_CHANGE' && Math.abs(player.x - pd.x) < pd.halfW && player.y >= GY() - 4) player.slowTimer = 10;
      if (pd.life <= 0) this.puddles.splice(i, 1);
    }

    this.updateCore();
  },

  draw(ctx, gameState, movieTimer) {
    ensureSprites();
    const gy = GY();
    const p2 = this.phase === 2;
    const frameIdx = Math.floor(this.wobblePhase * 1.4) & 3;
    const domeSpr = p2 ? domesP2![frameIdx] : domesP1![frameIdx];
    const by = gy - this.jumpY;
    const movieScaleX = gameState === 'MOVIE' ? clamp(this.radiusX / 108, 0.14, 1) : 1;
    const movieScaleY = gameState === 'MOVIE' ? clamp(this.radiusY / 118, 0.14, 1) : 1;
    const drawW = Math.round(domeSpr.width * this.squashX * movieScaleX);
    const drawH = Math.round(domeSpr.height * this.squashY * movieScaleY);

    // 1. 床下の分岐発光クラック（ヴォルカノスと同規格の高密度地面演出）
    for (const fc of this.floorCracks) {
      const a = 1 - Math.pow(fc.life / fc.maxLife, 2);
      ctx.save();
      ctx.globalAlpha = a;
      for (const br of fc.branches) {
        ctx.strokeStyle = '#07140d';
        ctx.lineWidth = br.w + 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(br.x1), Math.round(br.y1));
        ctx.lineTo(Math.round(br.x2), Math.round(br.y2));
        ctx.stroke();

        ctx.strokeStyle = fc.col;
        ctx.lineWidth = br.w;
        ctx.beginPath();
        ctx.moveTo(Math.round(br.x1), Math.round(br.y1));
        ctx.lineTo(Math.round(br.x2), Math.round(br.y2));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1b. 登場ムービー専用：マンホール枠＆噴き上がる粘液柱＆吹き飛ぶ鉄蓋
    if (gameState === 'MOVIE') {
      const im = this.introMovie;
      const rimAlpha = movieTimer > 185 ? clamp(1 - (movieTimer - 185) / 35, 0, 1) : 1;
      if (rimAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = rimAlpha;
        ctx.drawImage(manholeRimSpr!, Math.round(this.x - 37), gy - 5);
        if (movieTimer >= 16) {
          ctx.fillStyle = 'rgba(54, 224, 152, 0.78)';
          ctx.fillRect(Math.round(this.x - 24), gy - 2, 48, 4);
        }
        ctx.restore();
      }

      // マンホールから噴き上がる粘液間欠泉＆周囲への溢れ出し
      if (im.spillW > 4) {
        const sw = Math.round(im.spillW);
        ctx.save();
        ctx.fillStyle = 'rgba(26, 116, 108, 0.88)';
        ctx.fillRect(Math.round(this.x - sw / 2), gy - 5, sw, 6);
        ctx.fillStyle = 'rgba(48, 186, 168, 0.9)';
        ctx.fillRect(Math.round(this.x - sw * 0.42), gy - 8, Math.round(sw * 0.84), 5);
        ctx.fillStyle = 'rgba(138, 248, 232, 0.72)';
        ctx.fillRect(Math.round(this.x - sw * 0.28), gy - 9, Math.round(sw * 0.56), 2);
        ctx.restore();
      }
      if (im.geyserH > 2) {
        const gh = Math.round(im.geyserH);
        const topY = gy - gh;
        const wob = Math.sin(this.wobblePhase * 2.2) * 3;
        ctx.save();
        // 外側輪郭・濃色スライム柱
        ctx.fillStyle = 'rgba(14, 72, 68, 0.92)';
        ctx.fillRect(Math.round(this.x - 22), topY + 6, 44, gh - 6);
        // 中間明度の湧き上がる粘液柱
        ctx.fillStyle = 'rgba(42, 168, 152, 0.92)';
        ctx.fillRect(Math.round(this.x - 16 + wob * 0.4), topY + 4, 32, gh - 4);
        // 中心の上昇ハイライト筋
        ctx.fillStyle = 'rgba(145, 250, 235, 0.82)';
        ctx.fillRect(Math.round(this.x - 6 - wob * 0.3), topY + 8, 12, gh - 10);
        // 噴き上がり先端の泡立つ飛沫冠
        ctx.fillStyle = '#30baa8';
        ctx.fillRect(Math.round(this.x - 26), topY + 2, 52, 12);
        ctx.fillStyle = '#8af8e8';
        ctx.fillRect(Math.round(this.x - 18), topY, 36, 5);
        ctx.restore();
      }

      // マンホール鉄蓋（震動・跳ね上がり後に吹き飛び、路面にバウンドして残る）
      const lidAlpha = movieTimer > 200 ? clamp(1 - (movieTimer - 200) / 30, 0, 1) : 1;
      if (lidAlpha > 0.02) {
        const shakeX = movieTimer < 46 && movieTimer > 14 && im.lidY >= gy - 4 ? (Math.random() - 0.5) * 3 : 0;
        ctx.save();
        ctx.globalAlpha = lidAlpha;
        ctx.translate(Math.round(im.lidX + shakeX), Math.round(im.lidY));
        ctx.rotate(im.lidRot);
        ctx.drawImage(manholeSpr!, -29, -6);
        ctx.restore();
      }
    }

    // 2. 地面の酸溜まり（ドット泡立ち）
    for (const pd of this.puddles) {
      const fade = Math.min(1, pd.life / 35);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = p2 ? 'rgba(65, 240, 110, 0.74)' : 'rgba(40, 230, 150, 0.74)';
      ctx.fillRect(Math.round(pd.x - pd.halfW), gy - 3, pd.halfW * 2, 3);
      ctx.fillStyle = '#ccffe6';
      ctx.fillRect(Math.round(pd.x - pd.halfW * 0.4 + Math.sin(pd.phase) * 5), gy - 3, 8, 1);
      const bubY = Math.round(gy - 4 - ((pd.phase * 3.5) % 6));
      ctx.fillStyle = '#bbffdd';
      ctx.fillRect(Math.round(pd.x + Math.cos(pd.phase) * (pd.halfW * 0.55)), bubY, 2, 2);
      ctx.restore();
    }

    // 3. 各種グラウンド危険エリア（WINDUP & BOUND_PRESS / TITAN_DROP_SLAM）
    if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      if (pat === 'SLIME_SLIDE') {
        const p = clamp((this.stateTimer ?? 0) / 25, 0, 1);
        BossUtil.drawDangerZone(ctx, this.x + this.facing * 175, gy, 350, 10, p);
      } else if (pat === 'ENGULF_TRAP') {
        const p = clamp((this.stateTimer ?? 0) / 28, 0, 1);
        BossUtil.drawDangerZone(ctx, this.x + this.facing * (this.radiusX * 0.52), gy, this.radiusX * 1.5, 14, p);
      } else if (pat === 'SPLIT_PINCER' && (this.stateTimer ?? 0) > 22) {
        const p = clamp(((this.stateTimer ?? 0) - 22) / 20, 0, 1);
        BossUtil.drawDangerZone(ctx, this.pincer.mergeX, gy, 260, 12, p);
      } else if (pat === 'PRESSURE_BURST') {
        const p = clamp((this.stateTimer ?? 0) / 32, 0, 1);
        BossUtil.drawDangerZone(ctx, this.x, gy, (this.radiusX + 64) * 2, 12, p);
      } else if (pat === 'BOUND_PRESS') {
        const p = clamp((this.stateTimer ?? 0) / 30, 0, 1);
        BossUtil.drawDangerZone(ctx, this.attackTargetX, gy, (this.radiusX + 30) * 2, 12, p);
      } else if (pat === 'DEBRIS_MAELSTROM') {
        const p = clamp((this.stateTimer ?? 0) / 24, 0, 1);
        BossUtil.drawDangerZone(ctx, this.x, gy, (this.radiusX + 58) * 2, 10, p);
      }
    } else if (this.state === 'ATTACK' && this.currentPattern === 'BOUND_PRESS') {
      BossUtil.drawDangerZone(ctx, this.attackTargetX, gy, (this.radiusX + 30) * 2, 12, 1);
    } else if (this.state === 'ATTACK' && this.currentPattern === 'TITAN_DROP_SLAM') {
      const sd = this.skyDrop;
      const p = clamp(sd.timer / sd.maxTimer, 0, 1);
      const dangerW = WW() - sd.safeWidth;
      const dangerCx = sd.safeSide === 'LEFT' ? sd.safeWidth + dangerW / 2 : dangerW / 2;
      BossUtil.drawDangerZone(ctx, dangerCx, gy, dangerW, 24, p);

      // 安全地帯（左端または右端）のエメラルド誘導マーカー
      const safeX = sd.safeSide === 'LEFT' ? 0 : WW() - sd.safeWidth;
      const pulse = 0.25 + 0.2 * Math.sin(performance.now() * 0.014);
      ctx.save();
      ctx.fillStyle = `rgba(60, 255, 160, ${pulse})`;
      ctx.fillRect(safeX, gy - 14, sd.safeWidth, 14);
      ctx.fillStyle = '#55ffaa';
      ctx.fillRect(safeX, gy - 3, sd.safeWidth, 3);
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ccffe8';
      ctx.fillText(sd.safeSide === 'LEFT' ? '<< SAFE ZONE' : 'SAFE ZONE >>', safeX + sd.safeWidth / 2, gy - 20);

      // カメラ内追従・安全方向ガイド矢印（画面端が視界外でも一目で回避方向が分かる）
      if (sd.timer < sd.maxTimer) {
        const isLeft = sd.safeSide === 'LEFT';
        const blink = Math.floor(performance.now() / 130) % 2 === 0;
        const bob = Math.sin(performance.now() * 0.015) * 5 * (isLeft ? -1 : 1);
        const guideX = Math.round(Effects.camX + (isLeft ? 88 : Const.PW - 88) + bob);
        const guideY = gy - 72;
        ctx.fillStyle = 'rgba(8, 28, 18, 0.84)';
        ctx.fillRect(guideX - 58, guideY - 14, 116, 26);
        ctx.strokeStyle = blink ? '#77ffbb' : '#33cc88';
        ctx.lineWidth = 2;
        ctx.strokeRect(guideX - 58, guideY - 14, 116, 26);
        ctx.fillStyle = blink ? '#ffffff' : '#66ffaa';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(isLeft ? '◀◀ SAFE (左端)' : '(右端) SAFE ▶▶', guideX, guideY + 3);
      }
      ctx.restore();
    }

    // 3b. SLIME_LOB / RUBBLE_REGURGITATE 着弾地点予兆
    for (const b of this.projectiles) {
      if (!b.reflected && b.targetX !== undefined && (b.kind === 'glob' || b.kind === 'pillar' || b.kind === 'sign')) {
        const prog = clamp((b.flightTime ?? 0) / (b.totalFlight || 80), 0, 1);
        const tx = Math.round(b.targetX);
        const zoneW = b.kind === 'glob' ? 72 : b.kind === 'pillar' ? 48 : 40;
        const isRed = Boolean(b.unblockable);
        if (isRed) {
          BossUtil.drawDangerZone(ctx, tx, gy, zoneW, 9, prog);
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 75, 65, 0.36)';
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.moveTo(Math.round(b.x), Math.round(b.y + 10));
          ctx.lineTo(tx, gy - 9);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          BossUtil.drawTelegraphRing(ctx, tx, gy - 4, prog, true);
        } else {
          const rx = Math.round(tx - zoneW / 2);
          const fillW = Math.round(zoneW * prog);
          ctx.save();
          ctx.fillStyle = 'rgba(255, 224, 85, 0.2)';
          ctx.fillRect(rx, gy - 8, zoneW, 8);
          ctx.fillStyle = b.kind === 'glob' ? 'rgba(85, 255, 160, 0.52)' : 'rgba(255, 214, 70, 0.54)';
          ctx.fillRect(Math.round(tx - fillW / 2), gy - 8, fillW, 8);
          ctx.strokeStyle = b.kind === 'glob' ? (prog > 0.78 ? '#ffe055' : '#55ffaa') : '#ffe055';
          ctx.lineWidth = 1;
          ctx.strokeRect(rx, gy - 8, zoneW, 8);
          ctx.strokeStyle = b.kind === 'glob' ? 'rgba(130, 255, 190, 0.28)' : 'rgba(255, 224, 95, 0.35)';
          ctx.setLineDash([3, 4]);
          ctx.beginPath();
          ctx.moveTo(Math.round(b.x), Math.round(b.y + 12));
          ctx.lineTo(tx, gy - 8);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          BossUtil.drawTelegraphRing(ctx, tx, gy - 4, prog, false);
        }
      }
    }

    // 5. 第2形態移行時の吸収瓦礫アニメーション
    for (const item of this.absorbAnimItems) {
      const s = item.type === 'wall' ? bldWall! : item.type === 'pillar' ? bldPillar! : bldSign!;
      ctx.save();
      ctx.translate(Math.round(item.x ?? 0), Math.round(item.y ?? 0));
      ctx.rotate(item.rot);
      ctx.drawImage(s, -Math.floor(s.width / 2), -Math.floor(s.height / 2));
      ctx.restore();
    }

    // 8. スライム本体（分裂二体モード or 通常ディザ本体）
    const hideDomeForIntro = gameState === 'MOVIE' && movieTimer < 98;
    if (this.pincer.active) {
      const pn = this.pincer;
      const drawHalf = (hx: number, hy: number) => {
        ctx.save();
        if (this.hitFlash > 0) ctx.filter = 'brightness(1.6)';
        const hw = Math.round(pn.halfW * this.squashX);
        const hh = Math.round(pn.halfH * this.squashY);
        ctx.drawImage(domeSpr, Math.round(hx - hw / 2), Math.round(hy - hh), hw, hh);
        ctx.restore();
      };
      drawHalf(pn.ax, gy);
      drawHalf(pn.bx, pn.by);

      if (this.state === 'WINDUP' && (this.stateTimer ?? 0) > 22) {
        const prog = clamp(((this.stateTimer ?? 0) - 22) / 20, 0, 1);
        BossUtil.drawTelegraphRing(ctx, pn.ax, gy - 42, prog, false);
        BossUtil.drawTelegraphRing(ctx, pn.bx, gy - 42, prog, false);
      }
    } else if (!hideDomeForIntro) {
      // 本体後傾パース（RUBBLE_REGURGITATEの反り溜め）
      const bodyPivotX = Math.round(this.x);
      const bodyPivotY = Math.round(by - drawH * 0.48);
      ctx.save();
      if (Math.abs(this.bodyTilt) > 0.005) {
        ctx.translate(bodyPivotX, bodyPivotY);
        ctx.rotate(this.bodyTilt);
        ctx.translate(-bodyPivotX, -bodyPivotY);
      }

      // 第2形態：体内で溶けつつ蠢く吸収瓦礫（半透明ボディの奥に描画）
      for (const ab of this.absorbedBuildings) {
        const isStorm =
          (this.state === 'ATTACK' || this.state === 'WINDUP') && this.currentPattern === 'DEBRIS_MAELSTROM';
        const storm = isStorm && this.state === 'ATTACK' ? 1.5 : isStorm ? 1.18 : 1.0;
        const rot = ab.rot + performance.now() * (storm > 1.2 ? 0.013 : 0.0011);
        const ax = this.x + (ab.ox ?? 0) * this.squashX * storm + Math.sin(performance.now() * 0.002 + (ab.phase ?? 0)) * 7;
        const ay =
          by + (ab.oy ?? 0) * this.squashY * (isStorm ? 1.12 : 1.0) + Math.cos(performance.now() * 0.0024 + (ab.phase ?? 0)) * 5;
        const s = ab.type === 'wall' ? bldWall! : ab.type === 'pillar' ? bldPillar! : bldSign!;
        ctx.save();
        ctx.translate(Math.round(ax), Math.round(ay));
        ctx.rotate(rot);
        ctx.drawImage(s, -Math.floor(s.width / 2), -Math.floor(s.height / 2));
        // 瓦礫表面で明滅する溶解ドット
        if (Math.floor(performance.now() / 120 + (ab.meltSeed ?? 0)) % 2 === 0) {
          ctx.fillStyle = 'rgba(110, 255, 145, 0.45)';
          ctx.fillRect(-4, -8, 3, 3);
          ctx.fillRect(5, 4, 2, 2);
        }
        ctx.restore();
      }

      // 脈動するコア（STAGGER時は完全露出＆明滅強調、登場時はマンホールから浮上）
      if (gameState !== 'MOVIE' || movieTimer >= 115) {
        const coreY =
          gameState === 'MOVIE'
            ? lerp(gy - 6, this.corePos!.y, this.introMovie.coreRiseT)
            : this.corePos!.y;
        ctx.save();
        if (this.state === 'STAGGER') ctx.filter = 'brightness(1.4)';
        if (gameState === 'MOVIE') ctx.globalAlpha = clamp((movieTimer - 115) / 28, 0, 1);
        ctx.drawImage(coreSpr!, Math.round(this.corePos!.x - 23), Math.round(coreY - 23));
        ctx.restore();
      }

      // 元のディザ質感ドーム
      ctx.save();
      if (this.hitFlash > 0 || this.engulfFlash > 0) ctx.filter = 'brightness(1.75)';
      if (this.currentPattern === 'PRESSURE_BURST' && this.state === 'WINDUP' && Math.floor(performance.now() / 70) % 2 === 0) {
        ctx.filter = 'brightness(1.35) hue-rotate(-35deg)';
      }

      if (this.state === 'STAGGER') {
        const hw = Math.floor(domeSpr.width / 2);
        const splitGap = p2 ? 32 : 26;
        // 裂け目を繋ぐドット絵の粘液糸
        ctx.fillStyle = p2 ? 'rgba(65, 225, 130, 0.72)' : 'rgba(55, 215, 195, 0.72)';
        for (let s = 0; s < 4; s++) {
          const sy = gy - 12 - s * 10 + Math.round(Math.sin(this.wobblePhase + s) * 2);
          ctx.fillRect(Math.round(this.x - splitGap), sy, splitGap * 2, s === 0 ? 3 : 2);
        }
        ctx.globalAlpha = 0.76;
        ctx.drawImage(
          domeSpr,
          0,
          0,
          hw,
          domeSpr.height,
          Math.round(this.x - drawW / 2 - splitGap),
          Math.round(by - drawH),
          Math.floor(drawW / 2),
          drawH
        );
        ctx.drawImage(
          domeSpr,
          hw,
          0,
          hw,
          domeSpr.height,
          Math.round(this.x + splitGap),
          Math.round(by - drawH),
          Math.floor(drawW / 2),
          drawH
        );
      } else {
        ctx.drawImage(domeSpr, Math.round(this.x - drawW / 2), Math.round(by - drawH), drawW, drawH);

        // 半透明ボディ内のドット気泡
        for (const b of this.bubbles) {
          const bx = Math.round(this.x + b.nx * drawW * 0.34 + Math.sin(this.wobblePhase + b.phase) * 3);
          const bby = Math.round(by - b.ny * drawH * 0.8);
          ctx.fillStyle = p2 ? 'rgba(175, 255, 195, 0.55)' : 'rgba(195, 255, 245, 0.55)';
          ctx.fillRect(bx, bby, b.sz, b.sz);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.fillRect(bx, bby, 1, 1);
        }
      }
      ctx.restore();
      ctx.restore();

      // DEBRIS_MAELSTROM 攻撃中の回転風ドットリング
      if (this.state === 'ATTACK' && this.currentPattern === 'DEBRIS_MAELSTROM') {
        const r = this.radiusX + 58;
        const spin = performance.now() * 0.018;
        ctx.save();
        ctx.fillStyle = '#99ffaa';
        for (let k = 0; k < 12; k++) {
          const a = spin + k * ((Math.PI * 2) / 12);
          ctx.fillRect(Math.round(this.x + Math.cos(a) * r), Math.round(gy - 56 + Math.sin(a) * 28), 4, 3);
        }
        ctx.restore();
      }
    }

    // 9. 飛び散るドット酸塊・スライム破片
    for (const c of this.acidChunks) {
      const a = 1 - c.life / c.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = c.color;
      ctx.fillRect(Math.round(c.x), Math.round(c.y), c.size, c.size);
      ctx.restore();
    }

    // 10. 予兆リング（通常・呑み込み・バウンド等）
    if (this.state === 'WINDUP' && this.currentPattern !== 'SPLIT_PINCER') {
      const pat = this.currentPattern;
      const dur =
        pat === 'RUBBLE_REGURGITATE'
          ? 42
          : pat === 'PRESSURE_BURST'
            ? 32
            : pat === 'BOUND_PRESS'
              ? 30
              : pat === 'ENGULF_TRAP'
                ? 28
                : pat === 'SLIME_SLIDE'
                  ? 25
                  : pat === 'MINI_GEL_RUSH' || pat === 'DEBRIS_MAELSTROM'
                    ? 24
                    : 26;
      const prog = clamp((this.stateTimer ?? 0) / dur, 0, 1);
      const tx = pat === 'SLIME_SLIDE' || pat === 'ENGULF_TRAP' ? this.x + this.facing * (this.radiusX * 0.55) : this.corePos!.x;
      const ty = pat === 'SLIME_SLIDE' || pat === 'ENGULF_TRAP' ? gy - 36 : this.corePos!.y;
      BossUtil.drawTelegraphRing(ctx, tx, ty, prog, this.isUnblockable);
    }

    // 11. 粘液塊・跳ねる瓦礫（枠線なし、赤攻撃瓦礫は赤い危険オーラ＆閃光で明示）
    for (const b of this.projectiles) {
      const isRed = Boolean(b.unblockable && !b.reflected);
      const auraCol = b.reflected
        ? 'rgba(95, 245, 255, 0.42)'
        : isRed
          ? 'rgba(255, 42, 52, 0.56)'
          : 'rgba(255, 224, 85, 0.42)';
      if (b.kind === 'pillar' || b.kind === 'sign') {
        const s = b.kind === 'pillar' ? bldPillar! : bldSign!;
        const r = b.kind === 'pillar' ? 22 : 17;
        ctx.save();
        ctx.translate(Math.round(b.x), Math.round(b.y));
        ctx.fillStyle = auraCol;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        if (isRed) {
          ctx.strokeStyle = '#ff3344';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, r + 1 + Math.sin(performance.now() * 0.02) * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.rotate(b.rot);
        ctx.drawImage(s, -Math.floor(s.width / 2), -Math.floor(s.height / 2));
        if (isRed) {
          ctx.fillStyle = '#ff5566';
          ctx.fillRect(-10, -1, 20, 2);
          ctx.fillRect(-1, -10, 2, 20);
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(Math.round(b.x), Math.round(b.y));
        ctx.fillStyle = auraCol;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(b.rot);
        ctx.drawImage(lobOrbSpr!, -19, -18);
        ctx.restore();
      }
    }

    // 12. 分裂ミニスライム（打ち返し中は軌跡・コメット演出付き）
    for (const m of this.miniSlimes) {
      if (m.reflected && m.trail && m.trail.length > 1) {
        const trailCol = m.reflectKind === 'parry' ? '#55ffff' : '#ffe066';
        ctx.save();
        for (let ti = 0; ti < m.trail.length; ti++) {
          const tp = m.trail[ti];
          const frac = (ti + 1) / (m.trail.length + 1);
          ctx.globalAlpha = frac * 0.45;
          ctx.fillStyle = trailCol;
          ctx.beginPath();
          ctx.arc(Math.round(tp.x), Math.round(tp.y - 8), 5 + frac * 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(Math.round(m.x), Math.round(m.y));
      ctx.fillStyle = m.reflected
        ? m.reflectKind === 'parry'
          ? 'rgba(95, 245, 255, 0.55)'
          : 'rgba(255, 224, 95, 0.55)'
        : 'rgba(255, 224, 85, 0.4)';
      ctx.beginPath();
      ctx.arc(0, -8, m.reflected ? 15 : 13, 0, Math.PI * 2);
      ctx.fill();
      if (m.reflected) {
        ctx.translate(0, -8);
        ctx.rotate(Math.atan2(m.vy, m.vx));
        ctx.scale(1.22, 0.84);
        ctx.drawImage(miniSpr!, -11, -10);
      } else {
        ctx.scale(m.vx >= 0 ? 1 : -1, 1);
        ctx.drawImage(miniSpr!, -11, -18);
      }
      ctx.restore();
    }
  },
};
