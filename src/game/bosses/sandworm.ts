import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, HitTarget, PlayerInterface } from '../types';
import { BossUtil } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const pointToSeg = BossUtil.pointToSeg;

interface SandwormSpriteSet {
  headClosed: HTMLCanvasElement;
  headOpen: HTMLCanvasElement;
  headBeam: HTMLCanvasElement;
  seg: HTMLCanvasElement;
  tail: HTMLCanvasElement;
  boulder: HTMLCanvasElement;
  boulderReflected: HTMLCanvasElement;
  sandWave: HTMLCanvasElement;
  pillars: HTMLCanvasElement[];
}

let sprP1: SandwormSpriteSet | null = null;
let sprP2: SandwormSpriteSet | null = null;

function ensureSprites() {
  if (sprP1) return;

  const makeSet = (p2: boolean): SandwormSpriteSet => {
    const shades = p2
      ? [
          [24, 12, 16],
          [52, 22, 24],
          [94, 38, 32],
          [148, 68, 44],
        ]
      : [
          [48, 30, 18],
          [94, 62, 34],
          [154, 108, 56],
          [218, 168, 96],
        ];
    const fangShades = p2
      ? [
          [142, 98, 66],
          [194, 140, 88],
          [244, 196, 122],
          [255, 244, 198],
        ]
      : [
          [124, 110, 88],
          [176, 162, 134],
          [224, 212, 182],
          [255, 248, 224],
        ];
    const glowCol = p2 ? [255, 92, 28] : [255, 170, 48];
    const brightCol = [255, 246, 188];
    const outlineCol = p2 ? [12, 6, 8] : [22, 12, 8];

    const makeHead = (mode: 'CLOSED' | 'OPEN' | 'BEAM') =>
      PixelArt.buildPart(
        96,
        86,
        (x, y, _w, h) => {
          const cy = y - h / 2;
          const openAmt = mode === 'CLOSED' ? 0.35 : mode === 'OPEN' ? 0.92 : 1.0;

          if (x >= 50) {
            const jx = x - 50;
            const flare = 12 + openAmt * 18;
            const jawHalf = flare - jx * 0.16;

            if (x <= 78 && Math.abs(cy) < jawHalf - 3) {
              const coreDist = Math.hypot(x - 56, cy * 0.95);
              if (mode === 'BEAM') {
                if (coreDist < 12) return { type: 'GLOW', bright: true };
                if (coreDist < 18) return { type: 'GLOW', bright: false };
              } else if (mode === 'OPEN') {
                if (coreDist < 7) return { type: 'GLOW', bright: true };
                if (coreDist < 13) return { type: 'GLOW', bright: false };
              } else {
                if (coreDist < 5) return { type: 'GLOW', bright: p2 };
              }
              if (x > 60 && x < 72 && Math.abs(Math.abs(cy) - (jawHalf - 6)) < 2.6 && Math.floor(cy + 40) % 5 < 3) {
                return { type: 'GOLD', shade: 0.72 };
              }
              return { shade: 0.05 };
            }

            const upperEdge = -jawHalf;
            const lowerEdge = jawHalf;
            const onJawBand =
              (cy >= upperEdge - 6 && cy <= upperEdge + 4) ||
              (cy >= lowerEdge - 4 && cy <= lowerEdge + 6);
            if (onJawBand && jx <= 40) {
              const innerDist = Math.min(Math.abs(cy - upperEdge), Math.abs(cy - lowerEdge));
              if (jx > 18 && innerDist < 3.4 - (jx - 18) * 0.12) {
                return { type: 'GOLD', shade: 0.95 - jx / 52 };
              }
              if (jx <= 28) {
                return { shade: 0.88 - jx / 56 - Math.abs(cy) / 50 };
              }
            }
            if (jx > 16 && jx <= 36 && Math.abs(cy) < jawHalf - 1) {
              const toothY = Math.abs(((cy + 60) % 9) - 4.5);
              const toothReach = 24 + (1 - Math.abs(cy) / (jawHalf + 2)) * 10;
              if (jx <= toothReach && toothY < 2.4 - (jx - 16) * 0.08) {
                return { type: 'GOLD', shade: 0.92 - jx / 46 };
              }
            }
            return null;
          }

          const bodyRadius = x < 20 ? 22 + (x - 6) * 0.85 : 34 - (x - 20) * 0.08;
          if (x > 16 && x < 46 && Math.abs(cy) > bodyRadius - 2 && Math.abs(cy) <= bodyRadius + 8) {
            const spikeSlot = (x - 16) % 14;
            if (spikeSlot < 9 && Math.abs(cy) <= bodyRadius + (9 - spikeSlot) * 0.85) {
              return { type: 'GOLD', shade: 0.82 - Math.abs(cy) / 60 };
            }
          }
          if (Math.abs(cy) <= bodyRadius) {
            if (x >= 32 && x <= 42 && Math.abs(cy) > 15 && Math.abs(cy) < 22) {
              return { type: 'GLOW', bright: mode !== 'CLOSED' || p2 };
            }
            if (x % 12 < 2 && x > 12) return { shade: 0.18 };
            if (p2 && Math.abs(cy - Math.sin(x * 0.28) * 12) < 1.6) {
              return { type: 'GLOW', bright: true };
            }
            return { shade: 0.94 - Math.abs(cy) / 42 - (52 - x) / 140 };
          }
          return null;
        },
        {
          shades,
          altShades: fangShades,
          glowCol,
          brightCol,
          outlineCol,
          cracks: p2
            ? [
                { x: 18, y: 28, dx: 0.65, dy: 0.35, len: 20, glow: true },
                { x: 24, y: 58, dx: 0.55, dy: -0.45, len: 18, glow: true },
              ]
            : undefined,
        }
      );

    const seg = PixelArt.buildPart(
      66,
      66,
      (x, y, _w, h) => {
        const cx = x - 33;
        const cy = y - h / 2;
        if (Math.abs(cy) > 22 && Math.abs(cy) <= 30 && cx > -10 && cx < 10) {
          const tipH = 30 - Math.max(0, cx + 6) * 0.55;
          if (Math.abs(cy) <= tipH && cx > -8) {
            return { type: 'GOLD', shade: 0.85 - Math.abs(cy) / 40 };
          }
        }
        const nx = cx / 21;
        const ny = cy / 24;
        const d = Math.hypot(nx, ny);
        if (d <= 1.0) {
          if (Math.abs(cx - 8) < 2 && Math.abs(cy) < 19) return { type: 'GLOW', bright: p2 };
          if (cx < -11 && Math.abs(cy) < 20) return { shade: 0.24 };
          if (p2 && Math.abs(cy - Math.sin(cx * 0.25) * 8) < 1.5 && cx > -8 && cx < 6) {
            return { type: 'GLOW', bright: true };
          }
          const shade = 0.92 - (cy + 24) / 62 - Math.abs(cx) / 48;
          return { shade: clamp(shade, 0.12, 0.98) };
        }
        return null;
      },
      { shades, altShades: fangShades, glowCol, brightCol, outlineCol }
    );

    const tail = PixelArt.buildPart(
      76,
      56,
      (x, y, _w, h) => {
        const cy = y - h / 2;
        if (x >= 44 && x <= 70) {
          const halfH = 19 - (68 - x) * 0.15;
          if (Math.abs(cy) <= halfH) {
            if (x % 9 < 2) return { shade: 0.22 };
            return { shade: 0.86 - Math.abs(cy) / 30 };
          }
        }
        if (x >= 6 && x < 48) {
          const t = (x - 6) / 42;
          const halfH = 1.5 + t * 15;
          const curveY = cy - Math.pow(1 - t, 1.8) * 5;
          if (Math.abs(curveY) <= halfH) {
            if (x < 24) return { type: 'GOLD', shade: 0.94 - (24 - x) / 30 };
            if (p2 && Math.abs(curveY) < 2) return { type: 'GLOW', bright: true };
            return { shade: 0.88 - Math.abs(curveY) / 24 };
          }
        }
        return null;
      },
      { shades, altShades: fangShades, glowCol, brightCol, outlineCol }
    );

    const makeBoulder = (reflected: boolean) =>
      PixelArt.buildPart(
        28,
        28,
        (x, y) => {
          const dx = x - 14;
          const dy = y - 14;
          const ang = Math.atan2(dy, dx);
          const r = 10 + Math.sin(ang * 5) * 1.6 + Math.cos(ang * 3) * 1.1;
          const d = Math.hypot(dx, dy);
          if (d <= r) {
            if (d < 4.5 && (reflected || p2)) return { type: 'GLOW', bright: true };
            if (Math.abs(dx + dy * 0.5) < 1.3 && d > 3) return { type: 'GLOW', bright: reflected };
            return { shade: 0.92 - (dx + 10) / 32 - (dy + 10) / 36 };
          }
          return null;
        },
        {
          shades: reflected
            ? [
                [22, 82, 118],
                [44, 152, 198],
                [98, 224, 255],
                [215, 252, 255],
              ]
            : p2
              ? [
                  [58, 18, 14],
                  [118, 38, 22],
                  [192, 76, 32],
                  [255, 165, 68],
                ]
              : [
                  [78, 46, 22],
                  [136, 86, 40],
                  [198, 138, 64],
                  [245, 202, 118],
                ],
          glowCol: reflected ? [120, 245, 255] : [255, 185, 60],
          brightCol: [255, 252, 220],
          outlineCol,
        }
      );

    const sandWave = PixelArt.buildPart(
      62,
      40,
      (x, y) => {
        const nx = x / 61;
        const crest = 36 - Math.pow(nx, 0.72) * 30 - Math.sin(nx * 11) * 2.2;
        if (y < crest || y > 37) return null;
        if (nx > 0.78 && y > 15 && y < 24 && (x - 48) * 0.8 + (24 - y) > 4) return null;
        if (y - crest < 3) return { type: 'GLOW', bright: nx > 0.65 };
        const depth = (y - crest) / Math.max(1, 37 - crest);
        return { shade: 0.94 - depth * 0.68, alpha: 225 };
      },
      {
        shades: p2
          ? [
              [82, 26, 16],
              [148, 52, 24],
              [218, 96, 36],
              [255, 178, 72],
            ]
          : [
              [88, 48, 20],
              [146, 88, 38],
              [206, 142, 62],
              [248, 208, 118],
            ],
        glowCol: p2 ? [255, 210, 95] : [255, 236, 165],
        brightCol: [255, 250, 225],
        outlineCol,
      }
    );

    const pillars = [0, 1, 2].map((frame) =>
      PixelArt.buildPart(
        46,
        136,
        (x, y, w, h) => {
          const cx = Math.abs(x - w / 2);
          const ny = 1 - y / h;
          const taper =
            ny < 0.14
              ? 18 - (0.14 - ny) * 22
              : ny > 0.84
                ? 11 - (ny - 0.84) * 58
                : 11 + Math.sin(ny * 13 + frame * 2.1) * 2.6;
          if (cx <= taper) {
            if (cx <= 3.5 && ny < 0.88) return { type: 'GLOW', bright: ny < 0.45 };
            if (Math.sin(y * 0.42 + frame * 2.2 + cx * 0.65) > 0.55) {
              return { type: 'GLOW', bright: false };
            }
            return { shade: clamp(0.9 - cx / 16 - ny * 0.22, 0.1, 0.95), alpha: 235 };
          }
          if (
            cx <= taper + 4 &&
            ((x * 13 + y * 7 + frame * 11) % 19 === 0 || (ny > 0.72 && (x + y + frame) % 7 === 0))
          ) {
            return { type: 'GLOW', bright: true, alpha: 220 };
          }
          return null;
        },
        {
          shades: p2
            ? [
                [76, 22, 16],
                [142, 46, 24],
                [214, 92, 34],
                [255, 164, 62],
              ]
            : [
                [84, 46, 20],
                [138, 82, 36],
                [196, 134, 60],
                [244, 198, 108],
              ],
          glowCol: p2 ? [255, 208, 92] : [255, 224, 136],
          brightCol: [255, 250, 220],
          outlineCol,
          noNoise: true,
        }
      )
    );

    return {
      headClosed: makeHead('CLOSED'),
      headOpen: makeHead('OPEN'),
      headBeam: makeHead('BEAM'),
      seg,
      tail,
      boulder: makeBoulder(false),
      boulderReflected: makeBoulder(true),
      sandWave,
      pillars,
    };
  };

  sprP1 = makeSet(false);
  sprP2 = makeSet(true);
}

interface WormSegment {
  x: number;
  y: number;
  ang: number;
}

interface SandBoulder {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  bounced: boolean;
  reflected: boolean;
  life: number;
}

interface SandPillar {
  x: number;
  warnTimer: number;
  maxWarn: number;
  activeTimer: number;
  maxActive: number;
  hitDone: boolean;
  scorched: boolean;
}

interface SandWaveProj {
  x: number;
  vx: number;
  life: number;
  hitDone: boolean;
}

interface FloorCrack {
  x: number;
  branches: Array<{ x1: number; y1: number; x2: number; y2: number; w: number }>;
  life: number;
  maxLife: number;
  col: string;
}

interface SandChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

type WormStance = 'SURFACE' | 'SUBTERRANEAN';

export const SandwormBoss: BossEntity & {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  facing: number;
  posture: number;
  maxPosture: number;
  postureDelay: number;
  fatalTaken: boolean;
  stance: WormStance;
  surfaceMovesLeft: number;
  sandHoleX: number;
  burrowX: number;
  burrowTargetX: number;
  burrowPhase: number;
  surfStartX: number;
  surfEndX: number;
  currentPattern: string;
  lastPattern: string;
  windupDur: number;
  isParryable: boolean;
  isUnblockable: boolean;
  hitPlayerThisAttack: boolean;
  underground: boolean;
  surfMode: boolean;
  mouthMode: 'CLOSED' | 'OPEN' | 'BEAM';
  warnX: number;
  beamActive: boolean;
  beamAngle: number;
  beamSweepDir: number;
  beamWidth: number;
  beamHitCooldown: number;
  vortexActive: boolean;
  vortexX: number;
  vortexRadius: number;
  vortexCrunchDone: boolean;
  breachPhase: number;
  segments: WormSegment[];
  boulders: SandBoulder[];
  pillars: SandPillar[];
  sandWaves: SandWaveProj[];
  floorCracks: FloorCrack[];
  sandChunks: SandChunk[];
  hitFlash: number;
  comboCount: number;
  addPosture(amount: number): void;
  updatePosture(dt: number): void;
  isFatalReady(): boolean;
  getFatalPos(): { x: number; y: number };
  onFatalHit(): void;
  moveSegmentsTo(hx: number, hy: number, dt: number): void;
  poseHalfEmerged(hx: number, hy: number, holeX: number, headAng: number): void;
  beginBurrowIn(targetX?: number, fromAerial?: boolean): void;
  syncHead(): void;
  chooseAttack(player: PlayerInterface): void;
  spawnGroundImpact(impactX: number, chunkCount?: number, col?: string): void;
} = {
  id: 'sandworm',
  name: '砂漠の穿孔王 デザート・イーター',
  subName: 'SANDWORM',
  stageTheme: 'scorching_desert',
  phase2Label: '第2形態：灼熱流砂・極太太陽砲',
  desc: '砂海を潜行・奇襲する巨大砂虫。砂中技をジャスガで地上へ引きずり出し、極太太陽ビームを凌ぎ切れ！',
  color: '#eeaa44',
  p2Color: '#ff3322',

  x: 680,
  y: 176,
  vx: 0,
  vy: 0,
  angle: Math.PI,
  facing: -1,
  hp: 6600,
  delayedHp: 6600,
  maxHp: 6600,
  posture: 0,
  maxPosture: 175,
  postureDelay: 0,
  fatalTaken: false,
  stance: 'SURFACE',
  surfaceMovesLeft: 2,
  sandHoleX: 740,
  burrowX: 680,
  burrowTargetX: 680,
  burrowPhase: 0,
  surfStartX: 880,
  surfEndX: 40,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  currentPattern: '',
  lastPattern: '',
  windupDur: 32,
  isParryable: false,
  isUnblockable: false,
  hitPlayerThisAttack: false,
  underground: false,
  surfMode: false,
  mouthMode: 'CLOSED',
  warnX: 480,
  beamActive: false,
  beamAngle: Math.PI,
  beamSweepDir: -1,
  beamWidth: 14,
  beamHitCooldown: 0,
  vortexActive: false,
  vortexX: 520,
  vortexRadius: 195,
  vortexCrunchDone: false,
  breachPhase: 0,
  segments: [],
  boulders: [],
  pillars: [],
  sandWaves: [],
  floorCracks: [],
  sandChunks: [],
  hitFlash: 0,
  comboCount: 0,
  headPos: { x: 680, y: 176, r: 34 },
  corePos: { x: 680, y: 176, r: 22 },

  isDead() {
    return this.state === 'DEAD';
  },
  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 95;
  },
  getFocusX() {
    if (this.underground) return this.burrowX;
    return this.segments[0] ? this.segments[0].x : this.x;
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
    this.postureDelay = 120;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    if (this.posture >= this.maxPosture) {
      this.posture = 0;
      this.fatalTaken = false;
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.stance = 'SURFACE';
      this.surfaceMovesLeft = this.phase === 2 ? 2 : 3;
      this.underground = false;
      this.surfMode = false;
      this.beamActive = false;
      this.vortexActive = false;
      this.mouthMode = 'OPEN';
      this.isParryable = false;
      this.isUnblockable = false;
      this.comboCount = 0;
      this.vx = -this.facing * 2.0;
      this.sandHoleX = clamp(this.headPos!.x - this.facing * 65, 50, WW() - 50);
      this.poseHalfEmerged(clamp(this.headPos!.x, 70, WW() - 70), GY() - 28, this.sandHoleX, this.facing < 0 ? Math.PI : 0);
      Sound.bossSlam();
      Effects.triggerHitStop(9, 6.5);
      Effects.triggerZoom(1.08, 14);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe055', 135, 3);
      this.spawnGroundImpact(this.corePos!.x, 16, '#ffe055');
      Effects.spawnFloatingText(this.corePos!.x, this.corePos!.y - 36, 'JAW SHATTERED!! 太陽炉を貫け！', '#ffe055', 28);
    }
  },

  updatePosture(dt) {
    if (this.state !== 'STAGGER' && this.state !== 'DEAD') {
      if (this.postureDelay > 0) this.postureDelay -= dt;
      else if (this.posture > 0) this.posture = Math.max(0, this.posture - 0.18 * dt);
    }
  },

  onFatalHit() {
    this.fatalTaken = true;
    this.posture = 0;
    if (this.state === 'STAGGER') {
      this.stateTimer = Math.max(this.stateTimer ?? 0, 88);
    }
  },

  spawnGroundImpact(impactX, chunkCount = 14, col) {
    const gy = GY();
    const x = clamp(impactX, 24, WW() - 24);
    const branches: FloorCrack['branches'] = [];
    for (let i = 0; i < 5; i++) {
      const dir = i === 0 ? 0 : i % 2 === 0 ? 1 : -1;
      const sx = x + dir * (2 + Math.random() * 10);
      const sy = gy + 1 + Math.random() * 2;
      const mx = sx + dir * (8 + Math.random() * 14) + (Math.random() - 0.5) * 8;
      const my = sy + 4 + Math.random() * 6;
      const ex = mx + dir * (6 + Math.random() * 10) + (Math.random() - 0.5) * 5;
      const ey = Math.min(Const.PH - 2, my + 3 + Math.random() * 6);
      branches.push({ x1: sx, y1: sy, x2: mx, y2: my, w: i < 2 ? 2 : 1 });
      branches.push({ x1: mx, y1: my, x2: ex, y2: ey, w: 1 });
    }
    this.floorCracks.push({
      x,
      branches,
      life: 0,
      maxLife: 150,
      col: col || (this.phase === 2 ? '#ff6622' : '#f2b552'),
    });

    const chunkCols =
      this.phase === 2 ? ['#5c1e14', '#b8421c', '#ff7b2e', '#ffe078'] : ['#7a3c15', '#b86e28', '#e6a84c', '#ffe49e'];
    for (let i = 0; i < chunkCount; i++) {
      const ang = -Math.PI * (0.14 + Math.random() * 0.72);
      const spd = 2.6 + Math.random() * 4.4;
      this.sandChunks.push({
        x: x + (Math.random() - 0.5) * 22,
        y: gy - 3,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        size: i % 4 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
        color: chunkCols[i % chunkCols.length],
        life: 0,
        maxLife: 34 + Math.random() * 22,
      });
    }
  },

  reset() {
    ensureSprites();
    this.x = 680;
    this.y = GY() - 56;
    this.vx = 0;
    this.vy = 0;
    this.angle = Math.PI;
    this.facing = -1;
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.posture = 0;
    this.maxPosture = 175;
    this.postureDelay = 0;
    this.fatalTaken = false;
    this.stance = 'SURFACE';
    this.surfaceMovesLeft = 2;
    this.sandHoleX = 740;
    this.burrowX = 680;
    this.burrowTargetX = 680;
    this.burrowPhase = 0;
    this.state = 'IDLE';
    this.stateTimer = 16;
    this.currentPattern = '';
    this.lastPattern = '';
    this.windupDur = 32;
    this.isParryable = false;
    this.isUnblockable = false;
    this.hitPlayerThisAttack = false;
    this.underground = false;
    this.surfMode = false;
    this.mouthMode = 'CLOSED';
    this.beamActive = false;
    this.beamHitCooldown = 0;
    this.vortexActive = false;
    this.vortexCrunchDone = false;
    this.breachPhase = 0;
    this.hitFlash = 0;
    this.comboCount = 0;
    this.boulders = [];
    this.pillars = [];
    this.sandWaves = [];
    this.floorCracks = [];
    this.sandChunks = [];
    this.segments = Array.from({ length: 15 }, () => ({ x: 680, y: GY() + 40, ang: -Math.PI / 2 }));
    this.poseHalfEmerged(this.x, this.y, this.sandHoleX, Math.PI);
    this.syncHead();
  },

  setupMovie() {
    this.reset();
    this.underground = true;
    for (const s of this.segments) {
      s.x = 680;
      s.y = GY() + 70;
    }
    this.syncHead();
  },

  updateMovie(t, flags) {
    const gy = GY();
    if (t < 75) {
      Effects.camX = lerp(Effects.camX, 380, 0.05);
      if (t > 32 && Math.random() < 0.78) {
        Effects.spawnParticles(680 + (Math.random() - 0.5) * 48, gy - 2, '#f2b552', 4, 2.8, 2);
        Effects.shakeMag = 3.2;
      }
    } else if (t < 155) {
      this.underground = false;
      this.mouthMode = t > 90 && t < 135 ? 'OPEN' : 'CLOSED';
      const p = (t - 75) / 80;
      const hx = 680 - Math.sin(p * Math.PI * 0.5) * 46;
      const hy = gy + 30 - Math.sin(p * Math.PI) * 145;
      this.poseHalfEmerged(hx, Math.min(gy - 54, hy), 740, Math.PI);
      if (!flags.landed) {
        flags.landed = true;
        Sound.bossSlam();
        Sound.bossRoar();
        Effects.shakeMag = 8.5;
        Effects.addShockwave(680, gy, '#eeaa44', 175, 4);
        this.spawnGroundImpact(680, 22, '#f2b552');
      }
    } else if (t < 220) {
      this.mouthMode = 'CLOSED';
      const targetCam = Math.max(0, Math.min(WW() - Const.PW, 220 * 0.65 + this.headPos!.x * 0.35 - Const.PW / 2));
      Effects.camX = lerp(Effects.camX, targetCam, 0.1);
    } else {
      return true;
    }
    this.syncHead();
    return false;
  },

  moveSegmentsTo(hx, hy) {
    const head = this.segments[0];
    const dx = hx - head.x;
    const dy = hy - head.y;
    if (Math.hypot(dx, dy) > 0.25) head.ang = Math.atan2(dy, dx);
    head.x = hx;
    head.y = hy;
    for (let i = 1; i < this.segments.length; i++) {
      const prev = this.segments[i - 1];
      const cur = this.segments[i];
      const sx = cur.x - prev.x;
      const sy = cur.y - prev.y;
      const d = Math.hypot(sx, sy) || 1;
      const spacing = i === this.segments.length - 1 ? 24 : 21;
      cur.x = prev.x + (sx / d) * spacing;
      cur.y = prev.y + (sy / d) * spacing;
      cur.ang = Math.atan2(prev.y - cur.y, prev.x - cur.x);
    }
    this.x = head.x;
    this.y = head.y;
    this.angle = head.ang;
    if (Math.abs(Math.cos(head.ang)) > 0.15) {
      this.facing = Math.cos(head.ang) >= 0 ? 1 : -1;
    }
  },

  // 地上待機・地上技用：尾側を砂に埋めたまま上半身（頭〜前胴）だけを鎌首状に露出させる
  poseHalfEmerged(hx, hy, holeX, headAng) {
    const gy = GY();
    const n = this.segments.length;
    const p0 = { x: hx, y: hy };
    const ctrlX = lerp(hx, holeX, 0.45);
    const ctrlY = Math.min(gy - 12, hy + 28);
    const p2 = { x: holeX, y: gy + 125 };
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const inv = 1 - u;
      this.segments[i].x = inv * inv * p0.x + 2 * inv * u * ctrlX + u * u * p2.x;
      this.segments[i].y = inv * inv * p0.y + 2 * inv * u * ctrlY + u * u * p2.y;
    }
    this.segments[0].ang = headAng;
    for (let i = 1; i < n; i++) {
      const prev = this.segments[i - 1];
      const cur = this.segments[i];
      cur.ang = Math.atan2(prev.y - cur.y, prev.x - cur.x);
    }
    this.x = hx;
    this.y = hy;
    this.angle = headAng;
  },

  beginBurrowIn(targetX, fromAerial = false) {
    this.state = 'BURROW_IN';
    this.stateTimer = 0;
    this.burrowPhase = fromAerial ? 1 : 0;
    this.underground = false;
    this.surfMode = false;
    this.beamActive = false;
    this.vortexActive = false;
    this.isParryable = false;
    this.isUnblockable = false;
    this.mouthMode = 'CLOSED';
    this.burrowX = clamp(this.headPos!.x, 50, WW() - 50);
    this.burrowTargetX = targetX !== undefined ? clamp(targetX, 50, WW() - 50) : this.burrowX;
    this.sandHoleX = clamp(this.headPos!.x - this.facing * 44, 45, WW() - 45);
    if (fromAerial) {
      this.vx = clamp(this.vx * 0.4, -2.5, 2.5);
      this.vy = Math.max(5.2, this.vy);
      Sound.bossStep();
    } else {
      this.vx = this.facing * 1.4;
      this.vy = -2.2;
    }
  },

  syncHead() {
    const h = this.segments[0];
    if (h) {
      this.headPos!.x = h.x;
      this.headPos!.y = h.y;
      this.corePos!.x = h.x + Math.cos(h.ang) * 12;
      this.corePos!.y = h.y + Math.sin(h.ang) * 12;
    }
  },

  getWireTargets() {
    if (this.underground) return [];
    const list: Array<{ x: number; y: number; type: string }> = [];
    if (this.headPos!.y <= GY() + 8) {
      list.push({ x: this.headPos!.x, y: this.headPos!.y, type: 'BOSS_HEAD' });
    }
    if (this.segments[3] && this.segments[3].y <= GY() + 8) {
      list.push({ x: this.segments[3].x, y: this.segments[3].y, type: 'BOSS_BODY' });
    }
    return list;
  },

  getHitTargets() {
    if (this.underground) return [];
    const gy = GY();
    const mawExposed = this.mouthMode !== 'CLOSED' || this.state === 'STAGGER';
    const p2 = this.phase === 2;
    const targets: HitTarget[] = [];
    // 頭部が砂より上に出ている間は攻撃可能（潜行途中は胴体・尾だけでも殴れる）
    if (this.headPos!.y <= gy + 12) {
      targets.push({
        id: 'HEAD',
        x: this.headPos!.x,
        y: this.headPos!.y,
        r: 32,
        mult: mawExposed ? (p2 ? 1.52 : 1.6) : 1.05,
        crit: mawExposed,
        postureMult: mawExposed ? 1.25 : 0.9,
      });
    }
    for (let i = 2; i < this.segments.length; i += 2) {
      const s = this.segments[i];
      if (s.y <= gy + 10) {
        targets.push({
          id: 'SEG' + i,
          x: s.x,
          y: s.y,
          r: 25,
          mult: p2 ? 0.58 : 0.68,
          crit: false,
          postureMult: 0.65,
        });
      }
    }
    return targets;
  },

  onHit(dmg, hitX, hitY, isCrit, label) {
    if (this.state === 'DEAD') return;
    if (this.state === 'STAGGER') dmg = Math.round(dmg * 1.55);
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 5;
    Sound.hit(isCrit);
    Effects.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#ffaa44', isCrit ? 16 : 8, 4, 2);
    Effects.spawnFloatingText(
      hitX + (Math.random() - 0.5) * 14,
      hitY - 8,
      label || `${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#ffdd44' : '#ffffff',
      isCrit ? 26 : 18
    );

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
      this.phase = 2;
      this.maxPosture = 245;
      this.posture = 0;
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      this.stance = 'SURFACE';
      this.surfaceMovesLeft = 2;
      this.underground = false;
      this.surfMode = false;
      this.beamActive = false;
      this.vortexActive = false;
      this.mouthMode = 'OPEN';
      this.isParryable = false;
      this.isUnblockable = false;
      this.comboCount = 0;
      const cx = this.underground ? this.burrowX : this.headPos!.x;
      this.burrowX = clamp(cx, 50, WW() - 50);
      this.sandHoleX = clamp(cx - this.facing * 50, 70, WW() - 70);
      this.poseHalfEmerged(clamp(cx, 85, WW() - 85), GY() - 92, this.sandHoleX, this.facing < 0 ? Math.PI : 0);
      Sound.bossRoar();
      Effects.triggerHitStop(12, 8);
      Effects.triggerFlash(0.6, '#ff3311');
      Effects.addShockwave(this.headPos!.x, this.headPos!.y, '#ff5522', 220, 4);
      this.spawnGroundImpact(this.headPos!.x, 22, '#ff5522');
      Effects.spawnFloatingText(
        this.headPos!.x,
        this.headPos!.y - 34,
        'PHASE 2: 灼熱流砂・極太太陽砲！',
        '#ff5522',
        28
      );
    }
    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      this.underground = false;
      this.surfMode = false;
      this.beamActive = false;
      this.vortexActive = false;
      this.boulders = [];
      this.pillars = [];
      this.sandWaves = [];
      Effects.triggerSlowMo(55, 0.25);
      Effects.triggerFlash(0.75, '#ffffff');
      Effects.triggerHitStop(14, 9);
      Sound.ultimate(true);
      Effects.addShockwave(this.headPos!.x, this.headPos!.y, '#ffaa33', 230, 4);
    }
  },

  onParried(knockDir) {
    Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#ffe055', 16, 4.5, 2.2);
    const wasSubterranean = this.stance === 'SUBTERRANEAN';
    this.addPosture(40);
    if (this.state !== 'STAGGER') {
      this.comboCount = Math.max(0, this.comboCount - 1);
      // 砂中技をジャスガされた場合：地上フェーズへ引きずり出す！
      if (wasSubterranean) {
        this.stance = 'SURFACE';
        this.surfaceMovesLeft = this.phase === 2 ? 2 : 3;
        this.surfMode = false;
        this.underground = false;
        this.comboCount = 0;
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.vx = knockDir * 3.0;
        this.mouthMode = 'OPEN';
        this.sandHoleX = clamp(this.headPos!.x - this.facing * 55, 50, WW() - 50);
        this.poseHalfEmerged(clamp(this.headPos!.x, 60, WW() - 60), GY() - 40, this.sandHoleX, this.facing < 0 ? Math.PI : 0);
        this.spawnGroundImpact(this.headPos!.x, 16, '#ffe055');
        Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 28, 'PARRY!! 地上へ引きずり出した！', '#ffe055', 24);
      } else if (this.comboCount > 0 && this.currentPattern === 'JAW_SNAP_COMBO') {
        this.hitPlayerThisAttack = false;
        this.state = 'WINDUP';
        this.stateTimer = 10;
        Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 26, 'PARRY!! 体幹削り！', '#ffe055', 22);
      } else {
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.vx = knockDir * 2.5;
        this.mouthMode = 'CLOSED';
        Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 26, 'PARRY!! 体幹削り！', '#ffe055', 22);
      }
    }
  },

  chooseAttack(player) {
    this.hitPlayerThisAttack = false;
    this.surfMode = false;
    this.beamActive = false;
    this.vortexActive = false;
    this.vortexCrunchDone = false;
    this.breachPhase = 0;

    const p2 = this.phase === 2;
    const dist = Math.abs(player.x - this.getFocusX(player.x));
    let pool: string[];

    if (this.stance === 'SURFACE') {
      // 地上技プール（暴走大顎3連咬砕は削除済み）
      if (dist < 170) {
        pool = ['JAW_SNAP_COMBO', 'TAIL_SWEEP', 'SAND_PILLAR_ERUPTION', 'SOLAR_BEAM', 'BOULDER_VOLLEY'];
      } else {
        pool = ['SOLAR_BEAM', 'BOULDER_VOLLEY', 'SAND_PILLAR_ERUPTION', 'TAIL_SWEEP', 'JAW_SNAP_COMBO'];
      }
      if (p2) pool.push('QUICKSAND_VORTEX', 'SOLAR_BEAM');
    } else {
      // 砂中技プール
      pool = ['BURROW_AMBUSH', 'SAND_SURF_CHARGE', 'ARCH_LEAP', 'JAW_SNAP_COMBO'];
      if (p2) pool.push('BLAZING_BREACH_FRENZY', 'SAND_SURF_CHARGE');
    }

    const filtered = pool.filter((p) => p !== this.lastPattern);
    const pickPool = filtered.length > 0 ? filtered : pool;
    const pick = pickPool[Math.floor(Math.random() * pickPool.length)];
    this.currentPattern = pick;
    this.lastPattern = pick;
    this.state = 'WINDUP';
    this.stateTimer = 0;

    const dir = player.x < this.getFocusX(player.x) ? -1 : 1;
    this.facing = dir;
    this.comboCount =
      pick === 'JAW_SNAP_COMBO'
        ? 2
        : pick === 'ARCH_LEAP' && p2
          ? 2
          : 1;

    this.isUnblockable =
      pick === 'SOLAR_BEAM' ||
      pick === 'BURROW_AMBUSH' ||
      pick === 'SAND_PILLAR_ERUPTION' ||
      pick === 'QUICKSAND_VORTEX' ||
      pick === 'BLAZING_BREACH_FRENZY';
    this.isParryable = !this.isUnblockable;

    if (this.stance === 'SURFACE') {
      this.surfaceMovesLeft = Math.max(0, this.surfaceMovesLeft - 1);
    }

    if (pick === 'SOLAR_BEAM') {
      this.windupDur = 48;
      this.mouthMode = 'OPEN';
      this.beamWidth = p2 ? 22 : 8;
      const aimAng = Math.atan2(player.y - 12 - (GY() - 122), player.x - this.headPos!.x);
      this.beamSweepDir = dir < 0 ? -1 : 1;
      this.beamAngle = aimAng - this.beamSweepDir * 0.54;
    } else if (pick === 'SAND_SURF_CHARGE') {
      // プレイヤー位置に関わらず、画面端から反対の画面端まで高速突進
      this.windupDur = 34;
      this.mouthMode = 'OPEN';
      const goRight = this.burrowX < WW() * 0.5;
      this.surfStartX = goRight ? 36 : WW() - 36;
      this.surfEndX = goRight ? WW() - 36 : 36;
      this.facing = goRight ? 1 : -1;
      this.burrowTargetX = this.surfStartX;
    } else if (pick === 'ARCH_LEAP') {
      this.windupDur = 32;
      this.mouthMode = 'OPEN';
      this.burrowTargetX = clamp(
        player.x + (this.burrowX < player.x ? -185 : 185),
        60,
        WW() - 60
      );
    } else if (pick === 'BURROW_AMBUSH') {
      this.windupDur = 44;
      this.warnX = clamp(player.x, 54, WW() - 54);
    } else if (pick === 'JAW_SNAP_COMBO') {
      this.windupDur = this.stance === 'SUBTERRANEAN' ? 32 : 28;
      this.mouthMode = 'OPEN';
      this.burrowTargetX = clamp(player.x + (player.x < WW() * 0.5 ? 78 : -78), 65, WW() - 65);
    } else if (pick === 'BOULDER_VOLLEY') {
      this.windupDur = 30;
      this.mouthMode = 'OPEN';
    } else if (pick === 'TAIL_SWEEP') {
      this.windupDur = 32;
      this.mouthMode = 'CLOSED';
    } else if (pick === 'SAND_PILLAR_ERUPTION') {
      this.windupDur = 32;
      this.mouthMode = 'CLOSED';
    } else if (pick === 'QUICKSAND_VORTEX') {
      this.windupDur = 34;
      this.vortexX = clamp(this.headPos!.x, 150, WW() - 150);
      this.vortexRadius = 195;
      this.mouthMode = 'OPEN';
    } else if (pick === 'BLAZING_BREACH_FRENZY') {
      this.windupDur = 32;
      this.warnX = clamp(player.x, 60, WW() - 60);
    }

    Sound.bossWarn(this.isUnblockable);
  },

  update(dt, player) {
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 6.0 * dt);
    if (this.beamHitCooldown > 0) this.beamHitCooldown -= dt;

    const p2 = this.phase === 2;
    const spd = p2 ? 1.48 : 1.0;
    const dmgMult = p2 ? 1.42 : 1.0;
    const gy = GY();

    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      const fc = this.floorCracks[i];
      fc.life += dt;
      if (fc.life >= fc.maxLife) this.floorCracks.splice(i, 1);
    }
    for (let i = this.sandChunks.length - 1; i >= 0; i--) {
      const sc = this.sandChunks[i];
      sc.x += sc.vx * dt;
      sc.y += sc.vy * dt;
      sc.vy += 0.24 * dt;
      sc.life += dt;
      if (sc.y >= gy + 2 || sc.life >= sc.maxLife) this.sandChunks.splice(i, 1);
    }

    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      if (!b) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 0.14 * dt;
      b.rot += (b.vx >= 0 ? 0.18 : -0.18) * dt;
      b.life -= dt;
      if (!b.bounced && b.y >= gy - 10 && b.vy > 0) {
        b.bounced = true;
        b.y = gy - 10;
        b.vy = -4.2;
        Effects.spawnParticles(b.x, gy - 2, p2 ? '#ff7733' : '#f2b552', 6, 2.2, 2);
      }
      if (!b.reflected) {
        if (Math.hypot(player.x - b.x, player.y - 10 - b.y) < 15) {
          player.receiveAttack(Math.round(22 * dmgMult), b.vx >= 0 ? 1 : -1, b.x, b.y, true, this, () => {
            b.reflected = true;
            const dx = this.headPos!.x - b.x;
            const dy = this.headPos!.y - b.y;
            const d = Math.hypot(dx, dy) || 1;
            b.vx = (dx / d) * 9.5;
            b.vy = (dy / d) * 9.5;
            b.life = 120;
            Effects.spawnFloatingText(player.x, player.y - 30, 'BOULDER REFLECT!!', '#ffe055', 22);
          });
          if (!b.reflected) {
            this.boulders.splice(i, 1);
            continue;
          }
        }
      } else if (!this.underground && Math.hypot(b.x - this.headPos!.x, b.y - this.headPos!.y) < 42) {
        player.registerHit(230, true);
        this.onHit(230, b.x, b.y, true, '砂岩返し 230!!');
        this.addPosture(32);
        if (this.boulders.length === 0) break;
        this.boulders.splice(i, 1);
        continue;
      }
      if (b.y >= gy + 6 || b.life <= 0) {
        Effects.spawnParticles(b.x, Math.min(gy, b.y), '#d89042', 6, 2.2, 2);
        this.boulders.splice(i, 1);
      }
    }

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pl = this.pillars[i];
      if (!pl) continue;
      if (pl.warnTimer > 0) {
        pl.warnTimer -= dt;
        if (Math.random() < 0.35) {
          Effects.spawnParticles(pl.x + (Math.random() - 0.5) * 26, gy - 2, pl.scorched ? '#ff6622' : '#f2b552', 2, 1.8, 2);
        }
        if (pl.warnTimer <= 0) {
          pl.activeTimer = pl.maxActive;
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
          this.spawnGroundImpact(pl.x, 12, pl.scorched ? '#ff5522' : '#f2b552');
        }
      } else {
        pl.activeTimer -= dt;
        if (!pl.hitDone && pl.activeTimer > pl.maxActive * 0.25 && Math.abs(player.x - pl.x) < 22 && player.y > gy - 122) {
          pl.hitDone = true;
          player.receiveAttack(Math.round(28 * dmgMult), player.x < pl.x ? -1 : 1, pl.x, gy - 40, false, this);
        }
        if (pl.activeTimer <= 0) {
          this.pillars.splice(i, 1);
        }
      }
    }

    for (let i = this.sandWaves.length - 1; i >= 0; i--) {
      const sw = this.sandWaves[i];
      sw.x += sw.vx * dt;
      sw.life -= dt;
      if (Math.random() < 0.5) {
        Effects.spawnParticles(sw.x, gy - 6, p2 ? '#ff6622' : '#f2b552', 1, 2, 2);
      }
      if (!sw.hitDone && Math.abs(player.x - sw.x) < 24 && player.y > gy - 34) {
        sw.hitDone = true;
        player.receiveAttack(Math.round(26 * dmgMult), sw.vx >= 0 ? 1 : -1, sw.x, gy - 14, true, this);
      }
      if (sw.life <= 0 || sw.x < 10 || sw.x > WW() - 10) {
        this.sandWaves.splice(i, 1);
      }
    }

    if (this.state === 'DEAD') {
      this.stateTimer = (this.stateTimer ?? 0) + dt;
      this.mouthMode = 'OPEN';
      this.moveSegmentsTo(this.headPos!.x, Math.min(gy - 14, this.headPos!.y + 1.6 * dt), dt);
      if (Math.random() < 0.65) {
        Effects.spawnParticles(this.headPos!.x + (Math.random() - 0.5) * 80, gy - 24, '#ff6622', 6, 3.4, 2);
      }
      this.syncHead();
      return;
    }

    this.stateTimer = (this.stateTimer ?? 0) + dt * spd;
    const t = this.stateTimer;

    if (this.state === 'IDLE') {
      // 地上フェーズ：尻尾側を砂に埋めた半身露出ポーズ（空中でバタバタしない）
      this.underground = false;
      this.surfMode = false;
      this.mouthMode = 'CLOSED';
      if (this.surfaceMovesLeft <= 0) {
        this.beginBurrowIn(this.headPos!.x);
        this.syncHead();
        return;
      }
      const dirToP = player.x < this.headPos!.x ? -1 : 1;
      this.facing = dirToP;
      const swayX = this.headPos!.x + Math.sin(performance.now() * 0.0032) * 0.4;
      const swayY = gy - 58 + Math.sin(performance.now() * 0.0045) * 6;
      this.sandHoleX = lerp(this.sandHoleX, clamp(swayX - dirToP * 48, 50, WW() - 50), 0.08 * dt);
      this.poseHalfEmerged(clamp(swayX, 75, WW() - 75), swayY, this.sandHoleX, dirToP < 0 ? Math.PI : 0);
      if (t > (p2 ? 12 : 22)) this.chooseAttack(player);
    } else if (this.state === 'BURROW_IN') {
      // 頭から砂へ潜り込むモーション（全節が砂に入るまで露出部への攻撃が可能）
      this.underground = false;
      this.mouthMode = 'CLOSED';
      const tail = this.segments[this.segments.length - 1];
      if (this.burrowPhase === 0) {
        const hx = clamp(this.headPos!.x + this.facing * 1.1 * dt, 55, WW() - 55);
        const liftY = lerp(this.headPos!.y, gy - 84, 0.2 * dt);
        const diveAng = this.facing < 0 ? Math.PI * 0.72 : Math.PI * 0.28;
        if (tail && tail.y <= gy + 5) {
          this.moveSegmentsTo(hx, liftY, dt);
          this.segments[0].ang = diveAng;
        } else {
          this.poseHalfEmerged(hx, liftY, this.sandHoleX, diveAng);
        }
        if (t >= 12) {
          this.burrowPhase = 1;
          this.vx = this.facing * 2.0;
          this.vy = 5.2;
          Sound.bossStep();
        }
      } else {
        this.vy = Math.min(8.8, this.vy + 0.34 * dt);
        this.vx *= 0.94;
        const nx = clamp(this.headPos!.x + this.vx * dt, 45, WW() - 45);
        const ny = this.headPos!.y + this.vy * dt;
        this.moveSegmentsTo(nx, ny, dt);
        if (ny >= gy - 8 && ny <= gy + 28) {
          this.burrowX = nx;
        }
        if (Math.random() < 0.85) {
          Effects.spawnParticles(this.burrowX + (Math.random() - 0.5) * 26, gy - 2, p2 ? '#ff6622' : '#f2b552', 3, 2.8, 2);
        }
        if (this.segments.every((s) => s.y > gy + 12) || t > 95) {
          this.underground = true;
          this.stance = 'SUBTERRANEAN';
          this.burrowX = clamp(this.segments[0].x, 50, WW() - 50);
          this.state = 'BURROW_IDLE';
          this.stateTimer = 0;
        }
      }
    } else if (this.state === 'BURROW_IDLE') {
      // 砂中フェーズの移動（砂盛りでプレイヤー側へ潜行接近）
      this.underground = true;
      this.surfMode = false;
      this.burrowX = lerp(this.burrowX, clamp(player.x, 60, WW() - 60), 0.045 * dt);
      for (const s of this.segments) {
        s.x = this.burrowX;
        s.y = gy + 75;
      }
      if (Math.random() < 0.6) {
        Effects.spawnParticles(this.burrowX + (Math.random() - 0.5) * 26, gy - 2, p2 ? '#ff6622' : '#e09a44', 2, 2.0, 2);
      }
      if (t > (p2 ? 12 : 20)) this.chooseAttack(player);
    } else if (this.state === 'PHASE_CHANGE') {
      this.mouthMode = 'OPEN';
      this.poseHalfEmerged(
        this.headPos!.x,
        lerp(this.headPos!.y, gy - 96, 0.1 * dt),
        this.sandHoleX,
        this.facing < 0 ? Math.PI : 0
      );
      if (Math.random() < 0.75) {
        Effects.spawnParticles(this.headPos!.x + (Math.random() - 0.5) * 55, this.headPos!.y, '#ff5522', 5, 4.5, 2);
      }
      if (t > 68) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'STAGGER') {
      this.mouthMode = 'OPEN';
      const hx = clamp(this.headPos!.x + this.vx * dt, 70, WW() - 70);
      this.poseHalfEmerged(hx, lerp(this.headPos!.y, gy - 28, 0.16 * dt), this.sandHoleX, this.facing < 0 ? Math.PI : 0);
      this.vx *= 0.85;
      if (t > (p2 ? 105 : 130)) {
        this.mouthMode = 'CLOSED';
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      const pat = this.currentPattern;

      if (pat === 'SOLAR_BEAM') {
        this.mouthMode = 'OPEN';
        const dir = player.x < this.headPos!.x ? -1 : 1;
        this.facing = dir;
        const desiredX =
          Math.abs(player.x - this.headPos!.x) < 120
            ? clamp(player.x - dir * 160, 100, WW() - 100)
            : clamp(this.headPos!.x, 100, WW() - 100);
        const hx = lerp(this.headPos!.x, desiredX, 0.08 * dt);
        const hy = lerp(this.headPos!.y, gy - 122, 0.12 * dt);
        this.sandHoleX = lerp(this.sandHoleX, clamp(hx - dir * 48, 50, WW() - 50), 0.1 * dt);
        this.poseHalfEmerged(hx, hy, this.sandHoleX, this.beamAngle);
        if (Math.random() < 0.7) {
          const rAng = Math.random() * Math.PI * 2;
          const dist = 28 + Math.random() * 24;
          Effects.spawnParticles(
            this.corePos!.x + Math.cos(rAng) * dist,
            this.corePos!.y + Math.sin(rAng) * dist,
            p2 ? '#ffaa22' : '#ffe677',
            2,
            1.6,
            2,
            0
          );
        }
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.beamActive = true;
          this.mouthMode = 'BEAM';
          Sound.bossRoar();
          Sound.bossSlam();
          Effects.triggerFlash(p2 ? 0.35 : 0.18, '#ffbb33');
          Effects.shakeMag = p2 ? 8 : 5;
        }
      } else if (pat === 'SAND_SURF_CHARGE') {
        // 画面端へ砂中移動して半身を出し、端から端へ一気に突進する構え
        if (t < this.windupDur * 0.55) {
          this.underground = true;
          this.burrowX = lerp(this.burrowX, this.surfStartX, 0.2 * dt);
          for (const s of this.segments) {
            s.x = this.burrowX;
            s.y = gy + 70;
          }
          if (Math.random() < 0.8) {
            Effects.spawnParticles(this.burrowX + (Math.random() - 0.5) * 30, gy - 2, p2 ? '#ff6622' : '#f2b552', 3, 2.8, 2);
          }
        } else {
          this.underground = false;
          this.surfMode = true;
          this.mouthMode = 'OPEN';
          const emergeY = lerp(this.segments[0].y > gy ? gy + 12 : this.headPos!.y, gy - 22, 0.25 * dt);
          this.poseHalfEmerged(
            this.surfStartX,
            emergeY,
            clamp(this.surfStartX - this.facing * 44, 10, WW() - 10),
            this.facing < 0 ? Math.PI : 0
          );
        }
        if (t >= this.windupDur) {
          this.underground = false;
          this.surfMode = true;
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.vx = this.facing * (p2 ? 11.4 : 8.8);
          Sound.bossRoar();
          this.spawnGroundImpact(this.surfStartX, 14);
        }
      } else if (pat === 'ARCH_LEAP') {
        // 砂中から助走をつけて大跳躍
        this.underground = true;
        this.burrowX = lerp(this.burrowX, this.burrowTargetX, 0.16 * dt);
        this.warnX = this.burrowX;
        for (const s of this.segments) {
          s.x = this.burrowX;
          s.y = gy + 68;
        }
        if (Math.random() < 0.75) {
          Effects.spawnParticles(this.burrowX + (Math.random() - 0.5) * 28, gy - 2, p2 ? '#ff6622' : '#f2b552', 3, 2.6, 2);
        }
        if (t >= this.windupDur) {
          this.underground = false;
          this.mouthMode = 'OPEN';
          this.state = 'ATTACK';
          this.stateTimer = 0;
          const dir = player.x < this.burrowX ? -1 : 1;
          this.facing = dir;
          const dist = clamp(Math.abs(player.x - this.burrowX), 110, 290);
          for (let i = 0; i < this.segments.length; i++) {
            this.segments[i].x = this.burrowX - dir * i * 6;
            this.segments[i].y = gy + 10 + i * 10;
          }
          this.vx = dir * (dist / 42);
          this.vy = -9.4;
          Sound.swordSwing();
          this.spawnGroundImpact(this.burrowX, 14);
        }
      } else if (pat === 'BURROW_AMBUSH') {
        this.underground = true;
        if (t < this.windupDur * 0.65) {
          this.warnX = lerp(this.warnX, clamp(player.x, 54, WW() - 54), 0.15 * dt);
          this.burrowX = this.warnX;
        }
        for (const s of this.segments) {
          s.x = this.warnX;
          s.y = gy + 75;
        }
        if (Math.random() < 0.72) {
          Effects.spawnParticles(this.warnX + (Math.random() - 0.5) * 32, gy - 2, p2 ? '#ff6622' : '#f2b552', 3, 2.8, 2);
        }
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.underground = false;
          this.mouthMode = 'OPEN';
          for (let i = 0; i < this.segments.length; i++) {
            this.segments[i].x = this.warnX;
            this.segments[i].y = gy + 12 + i * 14;
            this.segments[i].ang = -Math.PI / 2;
          }
          this.vx = 0;
          this.vy = -13.2;
          Sound.bossSlam();
          Effects.shakeMag = 7.5;
          Effects.addShockwave(this.warnX, gy, '#ff4422', 110, 3);
          this.spawnGroundImpact(this.warnX, 18, '#ff4422');
        }
      } else if (pat === 'JAW_SNAP_COMBO') {
        // 地上・砂中の両方で発動！
        if (this.stance === 'SUBTERRANEAN' && this.underground) {
          if (t < this.windupDur * 0.52) {
            this.burrowX = lerp(this.burrowX, this.burrowTargetX, 0.18 * dt);
            for (const s of this.segments) {
              s.x = this.burrowX;
              s.y = gy + 64;
            }
            if (Math.random() < 0.7) {
              Effects.spawnParticles(this.burrowX + (Math.random() - 0.5) * 26, gy - 2, p2 ? '#ff6622' : '#f2b552', 3, 2.4, 2);
            }
          } else {
            this.underground = false;
            this.facing = player.x < this.burrowX ? -1 : 1;
            this.sandHoleX = clamp(this.burrowX - this.facing * 36, 45, WW() - 45);
            this.poseHalfEmerged(this.burrowX, gy - 34, this.sandHoleX, this.facing < 0 ? Math.PI : 0);
            this.spawnGroundImpact(this.burrowX, 10);
          }
        } else {
          this.underground = false;
          this.mouthMode = 'OPEN';
          const dir = player.x < this.headPos!.x ? -1 : 1;
          this.facing = dir;
          const hx = lerp(this.headPos!.x, clamp(player.x - dir * 82, 65, WW() - 65), 0.12 * dt);
          this.sandHoleX = lerp(this.sandHoleX, clamp(hx - dir * 48, 45, WW() - 45), 0.12 * dt);
          this.poseHalfEmerged(hx, lerp(this.headPos!.y, gy - 34, 0.16 * dt), this.sandHoleX, dir < 0 ? Math.PI : 0);
        }
        if (t >= this.windupDur) {
          this.underground = false;
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.vx = this.facing * (p2 ? 7.2 : 5.4);
          this.mouthMode = 'CLOSED';
          Sound.swordSwing();
        }
      } else if (pat === 'BOULDER_VOLLEY') {
        this.mouthMode = 'OPEN';
        const dir = player.x < this.headPos!.x ? -1 : 1;
        this.facing = dir;
        const aimAng = Math.atan2(player.y - 12 - this.headPos!.y, player.x - this.headPos!.x);
        this.poseHalfEmerged(this.headPos!.x, lerp(this.headPos!.y, gy - 96, 0.14 * dt), this.sandHoleX, aimAng);
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.bossSlam();
          const cnt = p2 ? 5 : 3;
          const baseAng = Math.atan2(player.y - 14 - this.corePos!.y, player.x - this.corePos!.x);
          for (let k = 0; k < cnt; k++) {
            const spread = (k - (cnt - 1) / 2) * 0.16;
            const bSpd = (p2 ? 5.8 : 4.5) + (k % 2) * 0.5;
            this.boulders.push({
              x: this.corePos!.x,
              y: this.corePos!.y,
              vx: Math.cos(baseAng + spread) * bSpd,
              vy: Math.sin(baseAng + spread) * bSpd - 1.1,
              rot: Math.random() * Math.PI,
              bounced: false,
              reflected: false,
              life: 165,
            });
          }
        }
      } else if (pat === 'TAIL_SWEEP') {
        this.mouthMode = 'CLOSED';
        const dir = player.x < this.headPos!.x ? -1 : 1;
        this.facing = dir;
        const hx = lerp(this.headPos!.x, clamp(player.x - dir * 95, 85, WW() - 85), 0.12 * dt);
        this.moveSegmentsTo(hx, lerp(this.headPos!.y, gy - 26, 0.16 * dt), dt);
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.vx = dir * (p2 ? 6.6 : 4.8);
          Sound.swordSwing();
          this.sandWaves.push({
            x: this.headPos!.x + dir * 20,
            vx: dir * (p2 ? 6.2 : 4.5),
            life: 85,
            hitDone: false,
          });
        }
      } else if (pat === 'SAND_PILLAR_ERUPTION') {
        this.mouthMode = 'CLOSED';
        const dir = player.x < this.headPos!.x ? -1 : 1;
        this.facing = dir;
        this.poseHalfEmerged(
          this.headPos!.x,
          lerp(this.headPos!.y, gy - 20, 0.2 * dt),
          this.sandHoleX,
          dir < 0 ? Math.PI * 0.72 : Math.PI * 0.28
        );
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.bossSlam();
          Effects.shakeMag = 6.5;
          this.spawnGroundImpact(this.headPos!.x, 16);
          const count = p2 ? 6 : 4;
          const startX = clamp(player.x - dir * 90, 50, WW() - 50);
          for (let k = 0; k < count; k++) {
            const px = clamp(startX + dir * k * 64 + (Math.random() - 0.5) * 18, 40, WW() - 40);
            this.pillars.push({
              x: px,
              warnTimer: 26 + k * 7,
              maxWarn: 26 + k * 7,
              activeTimer: 0,
              maxActive: 28,
              hitDone: false,
              scorched: p2,
            });
          }
        }
      } else if (pat === 'QUICKSAND_VORTEX') {
        this.mouthMode = 'OPEN';
        const hx = lerp(this.headPos!.x, this.vortexX, 0.14 * dt);
        this.sandHoleX = lerp(this.sandHoleX, this.vortexX, 0.14 * dt);
        this.poseHalfEmerged(hx, lerp(this.headPos!.y, gy - 26, 0.16 * dt), this.sandHoleX, -Math.PI / 2);
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.vortexActive = true;
          this.vortexCrunchDone = false;
          Sound.bossRoar();
        }
      } else if (pat === 'BLAZING_BREACH_FRENZY') {
        this.underground = true;
        this.warnX = lerp(this.warnX, clamp(player.x, 60, WW() - 60), 0.18 * dt);
        this.burrowX = this.warnX;
        for (const s of this.segments) {
          s.x = this.warnX;
          s.y = gy + 70;
        }
        if (Math.random() < 0.75) {
          Effects.spawnParticles(this.warnX + (Math.random() - 0.5) * 32, gy - 2, '#ff5522', 3, 3, 2);
        }
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.underground = false;
          this.breachPhase = 0;
          this.hitPlayerThisAttack = false;
          this.mouthMode = 'OPEN';
          const dir = player.x < this.warnX ? -1 : 1;
          this.facing = dir;
          for (let i = 0; i < this.segments.length; i++) {
            this.segments[i].x = this.warnX;
            this.segments[i].y = gy + 10 + i * 12;
          }
          this.vx = dir * 2.8;
          this.vy = -12.6;
          Sound.bossSlam();
          this.spawnGroundImpact(this.warnX, 16, '#ff5522');
          this.pillars.push({
            x: this.warnX,
            warnTimer: 16,
            maxWarn: 16,
            activeTimer: 0,
            maxActive: 26,
            hitDone: false,
            scorched: true,
          });
        }
      }
    } else if (this.state === 'ATTACK') {
      const pat = this.currentPattern;

      if (pat === 'SOLAR_BEAM') {
        const dur = p2 ? 54 : 42;
        this.beamActive = true;
        this.mouthMode = 'BEAM';
        this.beamAngle += this.beamSweepDir * (p2 ? 0.017 : 0.015) * dt;
        this.segments[0].ang = this.beamAngle;
        const bx1 = this.corePos!.x;
        const by1 = this.corePos!.y;
        const bx2 = bx1 + Math.cos(this.beamAngle) * 620;
        const by2 = by1 + Math.sin(this.beamAngle) * 620;
        Effects.shakeMag = Math.max(Effects.shakeMag, p2 ? 4.5 : 2.2);

        if (Math.sin(this.beamAngle) > 0.05) {
          const hitDist = (gy - by1) / Math.sin(this.beamAngle);
          if (hitDist > 0 && hitDist < 620) {
            const gx = bx1 + Math.cos(this.beamAngle) * hitDist;
            if (gx > 15 && gx < WW() - 15 && Math.random() < (p2 ? 0.9 : 0.55)) {
              Effects.spawnParticles(gx, gy - 2, p2 ? '#ff7722' : '#ffe066', p2 ? 4 : 2, 3.6, 2.2);
              if (p2 && Math.random() < 0.28) {
                this.spawnGroundImpact(gx, 5, '#ff5522');
              }
            }
          }
        }

        const hitRadius = p2 ? 17 : 10;
        if (this.beamHitCooldown <= 0 && pointToSeg(player.x, player.y - 10, bx1, by1, bx2, by2) < hitRadius) {
          this.beamHitCooldown = 28;
          player.receiveAttack(Math.round((p2 ? 32 : 34) * dmgMult), this.facing, player.x, player.y - 10, false, this);
        }
        if (t >= dur) {
          this.beamActive = false;
          this.mouthMode = 'OPEN';
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'SAND_SURF_CHARGE') {
        // 端から端まで高速移動（ジャスガされた時のみ止まる）
        this.surfMode = true;
        const nx = clamp(this.headPos!.x + this.vx * dt, 24, WW() - 24);
        const ny = gy - 22 + Math.sin(t * 0.48) * 6;
        this.moveSegmentsTo(nx, ny, dt);
        this.segments[0].ang = this.vx >= 0 ? 0 : Math.PI;
        if (Math.random() < 0.85) {
          Effects.spawnParticles(nx, gy - 3, p2 ? '#ff6622' : '#f2b552', 4, 3.0, 2);
        }
        if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, player.y - 10 - ny) < 35) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.round(30 * dmgMult), this.vx >= 0 ? 1 : -1, nx, ny, true, this);
        }
        const reachedFarEdge = this.facing > 0 ? nx >= this.surfEndX : nx <= this.surfEndX;
        if (reachedFarEdge || t >= 120) {
          this.surfMode = false;
          this.beginBurrowIn(nx);
        }
      } else if (pat === 'ARCH_LEAP') {
        this.vy += 0.26 * dt;
        const nx = clamp(this.headPos!.x + this.vx * dt, 44, WW() - 44);
        const ny = this.headPos!.y + this.vy * dt;
        this.moveSegmentsTo(nx, ny, dt);
        if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, player.y - 10 - ny) < 34) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.round(28 * dmgMult), this.vx >= 0 ? 1 : -1, nx, ny, true, this);
        }
        if (ny >= gy - 14 && this.vy > 0) {
          Sound.bossSlam();
          Effects.addShockwave(nx, gy, p2 ? '#ff5522' : '#eeaa44', 82, 3);
          this.spawnGroundImpact(nx, 14);
          if (this.comboCount > 1) {
            this.comboCount--;
            this.hitPlayerThisAttack = false;
            this.burrowTargetX = nx;
            this.state = 'WINDUP';
            this.stateTimer = 10;
            Sound.bossWarn(false);
          } else {
            // ジャスガされなければそのまま砂中へ潜行
            this.beginBurrowIn(nx, true);
          }
        }
      } else if (pat === 'BURROW_AMBUSH') {
        this.vy += 0.36 * dt;
        const nx = this.headPos!.x;
        const ny = this.headPos!.y + this.vy * dt;
        this.moveSegmentsTo(nx, ny, dt);
        if (this.vy > -2) this.mouthMode = 'CLOSED';
        if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, player.y - 10 - ny) < 34) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.round(34 * dmgMult), player.x < nx ? -1 : 1, nx, ny, false, this);
        }
        if (this.vy > 0 && ny >= gy - 14) {
          Sound.bossSlam();
          this.spawnGroundImpact(nx, 12);
          this.beginBurrowIn(nx, true);
        }
      } else if (pat === 'JAW_SNAP_COMBO') {
        const nx = clamp(this.headPos!.x + this.vx * dt, 46, WW() - 46);
        const ny = gy - 28 + Math.sin(t * 0.45) * 6;
        this.sandHoleX = lerp(this.sandHoleX, clamp(nx - this.facing * 45, 45, WW() - 45), 0.14 * dt);
        this.poseHalfEmerged(nx, ny, this.sandHoleX, this.facing < 0 ? Math.PI : 0);
        this.vx *= 0.88;
        this.mouthMode = t > 6 ? 'CLOSED' : 'OPEN';
        if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, player.y - 12 - ny) < 38) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.round(25 * dmgMult), this.facing, nx, ny, true, this);
        }
        if (t >= 16) {
          if (this.comboCount > 1) {
            this.comboCount--;
            this.hitPlayerThisAttack = false;
            this.state = 'WINDUP';
            this.stateTimer = 10;
            this.mouthMode = 'OPEN';
            Sound.bossWarn(false);
          } else if (this.stance === 'SUBTERRANEAN') {
            this.beginBurrowIn(nx);
          } else {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
        }
      } else if (pat === 'BOULDER_VOLLEY') {
        this.mouthMode = t < 8 ? 'OPEN' : 'CLOSED';
        if (t >= 18) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'TAIL_SWEEP') {
        const nx = clamp(this.headPos!.x + this.vx * dt, 46, WW() - 46);
        this.moveSegmentsTo(nx, gy - 24, dt);
        this.vx *= 0.9;
        if (!this.hitPlayerThisAttack) {
          for (let i = 3; i < this.segments.length; i += 2) {
            const s = this.segments[i];
            if (s.y <= gy + 8 && Math.hypot(player.x - s.x, player.y - 10 - s.y) < 30) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(28 * dmgMult), this.facing, s.x, s.y, true, this);
              break;
            }
          }
        }
        if (t >= 26) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'SAND_PILLAR_ERUPTION') {
        this.poseHalfEmerged(this.headPos!.x, lerp(this.headPos!.y, gy - 46, 0.14 * dt), this.sandHoleX, this.facing < 0 ? Math.PI : 0);
        if (t >= 24) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'QUICKSAND_VORTEX') {
        this.vortexActive = true;
        this.poseHalfEmerged(this.vortexX, gy - 24 + Math.sin(t * 0.45) * 6, this.vortexX, -Math.PI / 2 + Math.sin(t * 0.6) * 0.35);
        const dx = this.vortexX - player.x;
        const dist = Math.abs(dx);
        if (t < 68) {
          if (dist < this.vortexRadius && dist > 14 && player.state !== 'DASH' && player.state !== 'WIRE') {
            const pull = (1 - dist / this.vortexRadius) * 1.45 + 0.72;
            player.x = clamp(player.x + Math.sign(dx) * pull * dt, 18, WW() - 18);
          }
          if (Math.random() < 0.85) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const sx = this.vortexX + side * (25 + Math.random() * (this.vortexRadius - 30));
            Effects.spawnParticles(sx, gy - 4, '#ffaa44', 2, 2.2, 2);
          }
        } else if (!this.vortexCrunchDone) {
          this.vortexCrunchDone = true;
          this.vortexActive = false;
          this.mouthMode = 'CLOSED';
          Sound.bossSlam();
          Effects.triggerHitStop(8, 7);
          Effects.addShockwave(this.vortexX, gy - 12, '#ff4422', 115, 4);
          this.spawnGroundImpact(this.vortexX, 20, '#ff4422');
          if (Math.abs(player.x - this.vortexX) < 62 && player.y > gy - 72) {
            player.receiveAttack(Math.round(36 * dmgMult), player.x < this.vortexX ? -1 : 1, this.vortexX, gy - 20, false, this);
          }
        }
        if (t >= 84) {
          this.vortexActive = false;
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (pat === 'BLAZING_BREACH_FRENZY') {
        if (this.breachPhase === 0) {
          this.vy += 0.38 * dt;
          const nx = clamp(this.headPos!.x + this.vx * dt, 50, WW() - 50);
          const ny = this.headPos!.y + this.vy * dt;
          this.moveSegmentsTo(nx, ny, dt);
          if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, player.y - 10 - ny) < 32) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(28 * dmgMult), player.x < nx ? -1 : 1, nx, ny, false, this);
          }
          if (this.vy > 0 && ny >= gy - 14) {
            this.breachPhase = 1;
            this.underground = true;
            this.warnX = clamp(player.x, 60, WW() - 60);
            this.stateTimer = 0;
          }
        } else if (this.breachPhase === 1) {
          this.underground = true;
          this.burrowX = this.warnX;
          for (const s of this.segments) {
            s.x = this.warnX;
            s.y = gy + 70;
          }
          if (t < 10) this.warnX = lerp(this.warnX, clamp(player.x, 60, WW() - 60), 0.16 * dt);
          if (Math.random() < 0.7) {
            Effects.spawnParticles(this.warnX + (Math.random() - 0.5) * 28, gy - 2, '#ff5522', 2, 2.5, 2);
          }
          if (t >= 20) {
            this.breachPhase = 2;
            this.underground = false;
            this.hitPlayerThisAttack = false;
            const dir = player.x < this.warnX ? -1 : 1;
            this.facing = dir;
            for (let i = 0; i < this.segments.length; i++) {
              this.segments[i].x = this.warnX;
              this.segments[i].y = gy + 10 + i * 12;
            }
            this.vx = dir * 3.0;
            this.vy = -12.4;
            Sound.bossSlam();
            this.spawnGroundImpact(this.warnX, 16, '#ff5522');
            this.pillars.push({
              x: this.warnX,
              warnTimer: 16,
              maxWarn: 16,
              activeTimer: 0,
              maxActive: 26,
              hitDone: false,
              scorched: true,
            });
          }
        } else if (this.breachPhase === 2) {
          this.vy += 0.38 * dt;
          const nx = clamp(this.headPos!.x + this.vx * dt, 50, WW() - 50);
          const ny = this.headPos!.y + this.vy * dt;
          this.moveSegmentsTo(nx, ny, dt);
          if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, player.y - 10 - ny) < 32) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(28 * dmgMult), player.x < nx ? -1 : 1, nx, ny, false, this);
          }
          if (this.vy > 0 && ny >= gy - 16) {
            this.breachPhase = 3;
            this.stateTimer = 0;
            this.isUnblockable = false;
            this.isParryable = true;
            this.hitPlayerThisAttack = false;
            this.mouthMode = 'OPEN';
            Sound.bossWarn(false);
          }
        } else if (this.breachPhase === 3) {
          this.moveSegmentsTo(this.headPos!.x, lerp(this.headPos!.y, gy - 84, 0.16 * dt), dt);
          this.segments[0].ang = Math.atan2(player.y - 12 - this.headPos!.y, player.x - this.headPos!.x);
          if (t >= 18) {
            this.breachPhase = 4;
            const dir = player.x < this.headPos!.x ? -1 : 1;
            this.facing = dir;
            this.vx = dir * 6.8;
            this.vy = -6.2;
          }
        } else {
          this.vy += 0.28 * dt;
          const nx = clamp(this.headPos!.x + this.vx * dt, 44, WW() - 44);
          const ny = this.headPos!.y + this.vy * dt;
          this.moveSegmentsTo(nx, ny, dt);
          if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, player.y - 10 - ny) < 35) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(30 * dmgMult), this.vx >= 0 ? 1 : -1, nx, ny, true, this);
          }
          if (this.vy > 0 && ny >= gy - 14) {
            Sound.bossSlam();
            this.spawnGroundImpact(nx, 14, '#ff5522');
            this.beginBurrowIn(nx, true);
          }
        }
      } else {
        if (t >= 18) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (this.state === 'RECOVER') {
      this.isParryable = false;
      this.isUnblockable = false;
      this.beamActive = false;
      this.vortexActive = false;
      this.surfMode = false;
      this.mouthMode = 'CLOSED';
      const hx = clamp(this.headPos!.x, 75, WW() - 75);
      this.sandHoleX = lerp(this.sandHoleX, clamp(hx - this.facing * 48, 50, WW() - 50), 0.12 * dt);
      this.poseHalfEmerged(hx, lerp(this.headPos!.y, gy - 54, 0.15 * dt), this.sandHoleX, this.facing < 0 ? Math.PI : 0);
      if (t > (p2 ? 12 : 22)) {
        if (this.stance === 'SURFACE' && this.surfaceMovesLeft <= 0) {
          this.beginBurrowIn(hx);
        } else {
          this.state = 'IDLE';
          this.stateTimer = 0;
        }
      }
    }

    this.syncHead();
  },

  draw(ctx) {
    const p2 = this.phase === 2;
    const sp = p2 ? sprP2! : sprP1!;
    const gy = GY();

    const drawSandMound = (mx: number, w = 38, h = 10) => {
      const rx = Math.round(mx);
      ctx.fillStyle = p2 ? '#8a2c16' : '#a85d20';
      ctx.fillRect(rx - w / 2, gy - h, w, h);
      ctx.fillStyle = p2 ? '#ff6622' : '#f2b552';
      ctx.fillRect(rx - w / 2 + 4, gy - h, w - 8, 3);
    };

    // 地面亀裂・砂跡の描画
    for (const fc of this.floorCracks) {
      const fade = Math.max(0, 1 - Math.max(0, fc.life - fc.maxLife * 0.65) / (fc.maxLife * 0.35));
      ctx.save();
      ctx.globalAlpha = fade * 0.85;
      for (const br of fc.branches) {
        ctx.strokeStyle = '#24100a';
        ctx.lineWidth = br.w + 2;
        ctx.beginPath();
        ctx.moveTo(Math.round(br.x1), Math.round(br.y1));
        ctx.lineTo(Math.round(br.x2), Math.round(br.y2));
        ctx.stroke();
        ctx.strokeStyle = fc.col;
        ctx.lineWidth = br.w;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 流砂渦グラウンドリング（第2形態）
    if (this.vortexActive) {
      const pulse = 0.65 + Math.sin(performance.now() * 0.02) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = '#ff6622';
      ctx.lineWidth = 2;
      for (let r = 34; r <= this.vortexRadius; r += 36) {
        const animR = r - ((performance.now() * 0.08) % 36);
        if (animR < 14) continue;
        ctx.beginPath();
        ctx.ellipse(Math.round(this.vortexX), gy - 2, animR, Math.max(4, animR * 0.14), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      BossUtil.drawDangerZone(ctx, this.vortexX, gy, 118, 20, Math.min(1, (this.stateTimer ?? 0) / 68));
      ctx.restore();
    }

    // 砂中移動時の砂盛り＆地中奇襲の予兆
    if (this.underground) {
      if (
        (this.state === 'WINDUP' && (this.currentPattern === 'BURROW_AMBUSH' || this.currentPattern === 'BLAZING_BREACH_FRENZY')) ||
        (this.state === 'ATTACK' && this.currentPattern === 'BLAZING_BREACH_FRENZY')
      ) {
        const dur = this.state === 'WINDUP' ? Math.max(1, this.windupDur) : 20;
        const prog = Math.min(1, (this.stateTimer ?? 0) / dur);
        const wx = Math.round(this.warnX);
        BossUtil.drawDangerZone(ctx, wx, gy, 56, 22, prog);
        drawSandMound(wx, Math.round(28 + prog * 14), Math.round(6 + prog * 8));
        BossUtil.drawTelegraphRing(ctx, wx, gy - 16, prog, true);
      } else {
        const pulse = Math.round(Math.sin(performance.now() * 0.02) * 2);
        drawSandMound(this.burrowX, 42 + pulse, 8);
      }
    }

    // 砂柱間欠泉の予兆＆高密度ドット砂柱
    for (const pl of this.pillars) {
      if (pl.warnTimer > 0) {
        const prog = 1 - pl.warnTimer / Math.max(1, pl.maxWarn);
        BossUtil.drawDangerZone(ctx, pl.x, gy, 42, 14, prog);
      } else {
        const frameIdx = Math.floor(performance.now() / 55) % sp.pillars.length;
        const spr = sp.pillars[frameIdx];
        const rise = Math.min(1, (pl.maxActive - pl.activeTimer) / 5);
        const drop = pl.activeTimer < 7 ? pl.activeTimer / 7 : 1;
        const hScale = Math.min(rise, drop);
        const dh = Math.max(12, Math.round(spr.height * hScale));
        ctx.drawImage(spr, 0, 0, spr.width, spr.height, Math.round(pl.x - spr.width / 2), gy - dh, spr.width, dh);
      }
    }

    // 太陽ビームの照準予兆ライン
    if (this.state === 'WINDUP' && this.currentPattern === 'SOLAR_BEAM') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / this.windupDur);
      if (prog > 0.35) {
        const lx1 = Math.round(this.corePos!.x);
        const ly1 = Math.round(this.corePos!.y);
        const lx2 = Math.round(lx1 + Math.cos(this.beamAngle) * 580);
        const ly2 = Math.round(ly1 + Math.sin(this.beamAngle) * 580);
        ctx.save();
        ctx.globalAlpha = (prog - 0.35) * 1.1;
        ctx.strokeStyle = '#ff3322';
        ctx.lineWidth = p2 ? 4 : 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(lx1, ly1);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // サンドワーム本体（砂面より上のみ描画クリップし、砂に潜り／半身を出している質感を表現）
    if (!this.underground) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, WW(), gy + 3);
      ctx.clip();
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';

      for (let i = this.segments.length - 1; i >= 1; i--) {
        const s = this.segments[i];
        if (s.y > gy + 26) continue;
        const isTail = i === this.segments.length - 1;
        const sc = Math.max(0.6, 1 - i * 0.028);
        ctx.save();
        ctx.translate(Math.round(s.x), Math.round(s.y));
        ctx.rotate(s.ang);
        ctx.scale(sc, sc);
        if (isTail) {
          ctx.drawImage(sp.tail, -44, -28);
        } else {
          ctx.drawImage(sp.seg, -33, -33);
        }
        ctx.restore();
      }

      const h = this.segments[0];
      if (h.y <= gy + 36) {
        const headImg =
          this.mouthMode === 'BEAM' ? sp.headBeam : this.mouthMode === 'OPEN' ? sp.headOpen : sp.headClosed;
        ctx.save();
        ctx.translate(Math.round(h.x), Math.round(h.y));
        ctx.rotate(h.ang);
        ctx.drawImage(headImg, -48, -43);
        ctx.restore();
      }
      ctx.restore();

      // 胴体が砂面を貫通する地点に砂穴・砂盛りリングを描画（アーチ潜行時は入口・出口の両方）
      const holeXs: number[] = [];
      for (let i = 0; i < this.segments.length - 1; i++) {
        const a = this.segments[i];
        const b = this.segments[i + 1];
        if ((a.y <= gy && b.y > gy) || (a.y > gy && b.y <= gy)) {
          const frac = (gy - a.y) / (b.y - a.y || 1);
          const hx = a.x + (b.x - a.x) * frac;
          if (holeXs.every((ex) => Math.abs(ex - hx) > 22)) {
            holeXs.push(hx);
            if (holeXs.length >= 2) break;
          }
        }
      }
      for (const hx of holeXs) {
        drawSandMound(hx, 46, 9);
      }

      // 砂波潜行突進時の砂波クレスト描画
      if (this.surfMode) {
        const wx = Math.round(h.x);
        ctx.save();
        ctx.translate(wx, gy);
        if (this.facing < 0) ctx.scale(-1, 1);
        ctx.drawImage(sp.sandWave, -18, -36);
        ctx.restore();
      }
    }

    // 灼熱太陽ビーム描画
    if (this.beamActive) {
      const bx1 = Math.round(this.corePos!.x);
      const by1 = Math.round(this.corePos!.y);
      const bx2 = Math.round(bx1 + Math.cos(this.beamAngle) * 620);
      const by2 = Math.round(by1 + Math.sin(this.beamAngle) * 620);
      const pulse = Math.floor(performance.now() / 35) % 4;
      const outerW = (p2 ? 42 : 16) + pulse * 2;
      const midW = (p2 ? 26 : 10) + pulse;
      const coreW = p2 ? 12 : 4;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = p2 ? 'rgba(255, 50, 12, 0.78)' : 'rgba(255, 110, 20, 0.72)';
      ctx.lineWidth = outerW;
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();

      ctx.strokeStyle = p2 ? '#ffaa22' : '#ffd844';
      ctx.lineWidth = midW;
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();

      ctx.strokeStyle = '#fffce6';
      ctx.lineWidth = coreW;
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();

      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(bx1, by1, p2 ? 17 + pulse : 9 + (pulse % 2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 攻撃予兆リング
    if (this.state === 'WINDUP' && !this.underground) {
      const prog = Math.min(1, (this.stateTimer ?? 0) / Math.max(1, this.windupDur));
      const tx = this.currentPattern === 'TAIL_SWEEP' && this.segments[10] ? this.segments[10].x : this.headPos!.x;
      const ty = this.currentPattern === 'TAIL_SWEEP' && this.segments[10] ? Math.min(gy - 16, this.segments[10].y) : this.headPos!.y;
      BossUtil.drawTelegraphRing(ctx, tx, ty, prog, this.isUnblockable);
    } else if (
      this.state === 'ATTACK' &&
      this.currentPattern === 'BLAZING_BREACH_FRENZY' &&
      this.breachPhase === 3 &&
      this.isParryable
    ) {
      const prog = Math.min(1, (this.stateTimer ?? 0) / 18);
      BossUtil.drawTelegraphRing(ctx, this.headPos!.x, this.headPos!.y, prog, false);
    }

    // 尾薙ぎ払い砂波
    for (const sw of this.sandWaves) {
      ctx.save();
      ctx.translate(Math.round(sw.x), gy);
      if (sw.vx < 0) ctx.scale(-1, 1);
      ctx.drawImage(sp.sandWave, -36, -34, 48, 34);
      ctx.restore();
    }

    // 回転砂岩弾
    for (const b of this.boulders) {
      const spr = b.reflected ? sp.boulderReflected : sp.boulder;
      ctx.save();
      ctx.translate(Math.round(b.x), Math.round(b.y));
      ctx.rotate(b.rot);
      ctx.drawImage(spr, -14, -14);
      ctx.restore();
    }

    // 飛び散るドット砂礫塊
    for (const sc of this.sandChunks) {
      const alpha = Math.max(0, 1 - sc.life / sc.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sc.color;
      ctx.fillRect(Math.round(sc.x), Math.round(sc.y), sc.size, sc.size);
      ctx.restore();
    }
  },
};
