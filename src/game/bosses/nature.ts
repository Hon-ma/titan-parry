import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, HitTarget, MovieFlags, PlayerInterface, WireTarget } from '../types';
import { BossUtil, PartBreaker } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) * (1 - clamp(t, 0, 1));
const pointToSeg = BossUtil.pointToSeg;

interface NatureSprites {
  petalOuter: HTMLCanvasElement;
  petalOuterBroken: HTMLCanvasElement;
  petalInner: HTMLCanvasElement;
  coreGemP1: HTMLCanvasElement;
  coreGemP2: HTMLCanvasElement;
  floraCrest: HTMLCanvasElement;
  bitPetal: HTMLCanvasElement;
  bitPetalGold: HTMLCanvasElement;
  vineNode: HTMLCanvasElement;
  vineSpear: HTMLCanvasElement;
  meteorRed: HTMLCanvasElement;
  meteorGold: HTMLCanvasElement;
  mineRed: HTMLCanvasElement;
  mineGold: HTMLCanvasElement;
  mineBloomRed: HTMLCanvasElement;
  mineBloomGold: HTMLCanvasElement;
  riftSeal: HTMLCanvasElement;
  thornWave: HTMLCanvasElement;
}

interface VineSegment {
  x: number;
  y: number;
}

interface TentacleLimb {
  side: -1 | 1;
  tier: 0 | 1 | 2; // 0 = lower/primary, 1 = mid, 2 = upper/crown
  anchorX: number;
  anchorY: number;
  tipX: number;
  tipY: number;
  baseTipX: number;
  baseTipY: number;
  phase: number;
  segs: VineSegment[];
  telegraph: 'NONE' | 'YELLOW' | 'RED';
  telegraphProg: number;
  active: boolean;
}

interface WhipRibbon {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  col: string;
  life: number;
  maxLife: number;
}

interface ArcaneOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  isLarge: boolean;
  reflected: boolean;
  targetType: 'P1' | 'ASTRAL';
  life: number;
  maxLife: number;
  hitPlayer: boolean;
  trail: { x: number; y: number }[];
}

interface SigilTrap {
  x: number;
  y: number;
  w: number;
  h: number;
  timer: number;
  warnDur: number;
  activeDur: number;
  dmg: number;
  hitPlayer: boolean;
  isThorn: boolean;
}

interface PrismBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  startAngle: number;
  endAngle: number;
  length: number;
  timer: number;
  warnDur: number;
  activeDur: number;
  dmg: number;
  hitCooldown: number;
  bitIdx?: number;
}

interface GroundWave {
  x: number;
  vx: number;
  w: number;
  h: number;
  dmg: number;
  life: number;
  hitPlayer: boolean;
}

interface PetalBit {
  angle: number;
  dist: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  telegraph: 'NONE' | 'YELLOW' | 'RED';
  telegraphProg: number;
}

interface SpatialRift {
  x: number;
  y: number;
  r: number;
  timer: number;
  warnDur: number;
  activeDur: number;
  dmg: number;
  hitPlayer: boolean;
  rot: number;
}

interface StarMeteor {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  x: number;
  y: number;
  timer: number;
  warnDur: number;
  fallDur: number;
  burstDur: number;
  r: number;
  dmg: number;
  parryable: boolean;
  reflected: boolean;
  hitPlayer: boolean;
  trail: { x: number; y: number }[];
}

interface LotusMine {
  x: number;
  y: number;
  startX: number;
  startY: number;
  timer: number;
  deployDur: number;
  warnDur: number;
  activeDur: number;
  r: number;
  dmg: number;
  parryable: boolean;
  hitPlayer: boolean;
  reflected: boolean;
  rot: number;
}

let sprites: NatureSprites | null = null;

function ensureSprites(): NatureSprites {
  if (sprites) return sprites;

  const barkEmerald = [
    [10, 32, 26],
    [22, 66, 50],
    [40, 118, 82],
    [82, 188, 128],
  ];
  const azurePetal = [
    [14, 34, 62],
    [26, 74, 120],
    [48, 134, 198],
    [116, 214, 250],
  ];
  const goldTrim = [
    [98, 76, 22],
    [158, 128, 38],
    [220, 186, 66],
    [255, 240, 140],
  ];

  // ヴォルカノスより一回り小さい堂々サイズ（外殻花弁 36x56）
  const makeOuterPetal = (broken: boolean) =>
    PixelArt.buildPart(
      36,
      56,
      (x, y, w, h) => {
        const nx = (x - w / 2) / (w * 0.44);
        const ny = (y - h / 2) / (h * 0.46);
        const taper = 1 - Math.abs(ny) * 0.52;
        const dist = Math.abs(nx) / Math.max(0.18, taper) + Math.pow(Math.abs(ny), 2.1) * 0.72;
        if (dist > 1) return null;
        if (broken && ((x > 19 && y > 9 && y < 24) || (x < 14 && y > 32 && y < 44))) return null;
        if (Math.abs(nx) < 0.14 && Math.abs(ny) < 0.74) {
          return { type: 'GLOW', bright: Math.abs(ny) < 0.34 };
        }
        if (dist > 0.78 && ny < 0.44) return { type: 'GOLD', shade: 0.76 };
        return { shade: 0.85 - Math.abs(nx) * 0.45 - ny * 0.2 };
      },
      {
        shades: barkEmerald,
        altShades: goldTrim,
        glowCol: [80, 255, 196],
        brightCol: [220, 255, 244],
        cracks: broken
          ? [
              { x: 9, y: 18, dx: 0.8, dy: 0.5, len: 14, glow: true },
              { x: 24, y: 36, dx: -0.7, dy: 0.6, len: 12, glow: true },
            ]
          : undefined,
      }
    );

  // 内側蒼光花弁（26x40）
  const petalInner = PixelArt.buildPart(
    26,
    40,
    (x, y, w, h) => {
      const nx = (x - w / 2) / (w * 0.44);
      const ny = (y - h / 2) / (h * 0.46);
      const d = Math.abs(nx) / Math.max(0.2, 1 - Math.abs(ny) * 0.55) + Math.abs(ny) * 0.82;
      if (d > 1) return null;
      if (Math.abs(nx) < 0.2 && ny > -0.58 && ny < 0.58) return { type: 'GLOW', bright: true };
      if (d > 0.82) return { type: 'GOLD', shade: 0.78 };
      return { shade: 0.9 - d * 0.4 };
    },
    { shades: azurePetal, altShades: goldTrim, glowCol: [88, 234, 255], brightCol: [234, 254, 255] }
  );

  // 中央コア結晶（38x38）
  const makeCoreGem = (isP2: boolean) =>
    PixelArt.buildPart(
      38,
      38,
      (x, y, w, h) => {
        const dx = Math.abs(x - w / 2) / 15.5;
        const dy = Math.abs(y - h / 2) / 15.5;
        const oct = Math.max(dx + dy * 0.65, dy + dx * 0.65);
        if (oct > 1.04) return null;
        if (oct < 0.42) return { type: 'GLOW', bright: true };
        if (oct < 0.72) return { type: 'GLOW', bright: false };
        if (Math.abs(dx - dy) < 0.14) return { type: 'GOLD', shade: 0.9 };
        return { type: 'GOLD', shade: 0.58 };
      },
      {
        altShades: goldTrim,
        glowCol: isP2 ? [64, 214, 255] : [68, 255, 188],
        brightCol: [238, 255, 255],
      }
    );

  // 第2形態「翠花の霊花冠・エルダ」：王冠・金脈鎧・垂直翠玉コアを持つ気高い花冠守護精（56x60）
  const floraCrest = PixelArt.buildPart(
    56,
    60,
    (x, y, w, h) => {
      const cx = x - w / 2;
      const cy = y - h / 2;
      // 頭頂の3尖王冠クレスト（黄金縁＋翠玉中央尖峰）
      if (y >= 4 && y <= 20) {
        const centerPeak = Math.abs(cx) <= (y - 4) * 0.42;
        const sideHornL = cx >= -18 && cx <= -7 && Math.abs(y - (16 - (cx + 18) * 0.35)) < 3.6;
        const sideHornR = cx <= 18 && cx >= 7 && Math.abs(y - (16 - (18 - cx) * 0.35)) < 3.6;
        if (centerPeak) {
          if (Math.abs(cx) < 1.8 && y > 8) return { type: 'GLOW', bright: y > 12 };
          if (Math.abs(cx) > (y - 4) * 0.28) return { type: 'GOLD', shade: 0.92 };
          return { shade: 0.92 - Math.abs(cx) / 14 };
        }
        if (sideHornL || sideHornR) return { type: 'GOLD', shade: 0.86 - Math.abs(cx) / 40 };
      }

      // 主花冠ボディ（上広の逆三角〜下端の尖り花萼スカート）
      if (y >= 17 && y <= 55) {
        const halfW =
          y < 32
            ? 14 + (y - 17) * 0.65
            : y < 44
              ? 24 - (y - 32) * 0.65
              : Math.max(2, 16 - (y - 44) * 1.25);
        if (Math.abs(cx) <= halfW) {
          // 中央の垂直菱形スピリットコア（不気味な横並び目玉を廃止）
          const coreDist = Math.abs(cx) / 5.5 + Math.abs(cy + 1) / 9.5;
          if (coreDist < 0.62) return { type: 'GLOW', bright: true };
          if (coreDist < 0.95) return { type: 'GLOW', bright: false };
          if (coreDist < 1.24) return { type: 'GOLD', shade: 0.94 };
          // 肩・胸の黄金葉脈リブ
          if (y >= 22 && y <= 26 && Math.abs(cx) > 7 && Math.abs(cx) < halfW - 2) {
            return { type: 'GOLD', shade: 0.88 - Math.abs(cx) / 46 };
          }
          if (Math.abs(Math.abs(cx) - halfW) < 2.2 && y < 45) {
            return { type: 'GOLD', shade: 0.78 };
          }
          return { shade: clamp(0.92 - Math.abs(cx) / 34 - (y - 17) / 68, 0.16, 0.96) };
        }
      }
      return null;
    },
    { shades: barkEmerald, altShades: goldTrim, glowCol: [94, 255, 180], brightCol: [240, 255, 228] }
  );

  // 公転花弁ビット（20x26）
  const makeBitPetal = (gold: boolean) =>
    PixelArt.buildPart(
      20,
      26,
      (x, y, w, h) => {
        const nx = Math.abs(x - w / 2) / 7;
        const ny = (y - h / 2) / 10.5;
        if (nx / Math.max(0.24, 1 - Math.abs(ny) * 0.6) + Math.abs(ny) * 0.78 > 1) return null;
        if (nx < 0.25 && Math.abs(ny) < 0.52) return { type: 'GLOW', bright: true };
        return gold ? { type: 'GOLD', shade: 0.88 } : { shade: 0.88 - nx * 0.4 };
      },
      {
        shades: azurePetal,
        altShades: goldTrim,
        glowCol: gold ? [255, 232, 92] : [96, 240, 255],
        brightCol: [255, 255, 245],
      }
    );

  // 滑らかな菱形葉刃リンクの蔓節（14x18：丸玉の数珠繋ぎを廃止し、シャープな装甲植物刃へ）
  const vineNode = PixelArt.buildPart(
    14,
    18,
    (x, y, w, h) => {
      const dx = Math.abs(x - w / 2) / 5.2;
      const ny = (y - h / 2) / 7.5;
      const taper = 1 - Math.abs(ny) * 0.55;
      if (dx > taper || Math.abs(ny) > 1) return null;
      if (dx < 0.26 && Math.abs(ny) < 0.72) return { type: 'GLOW', bright: Math.abs(ny) < 0.35 };
      if (dx > taper - 0.22 && ny < 0.2) return { type: 'GOLD', shade: 0.8 };
      return { shade: 0.9 - dx * 0.42 - ny * 0.16 };
    },
    { shades: barkEmerald, altShades: goldTrim, glowCol: [92, 252, 180], brightCol: [232, 255, 244] }
  );

  const vineSpear = PixelArt.buildPart(
    22,
    28,
    (x, y, w, h) => {
      const dx = Math.abs(x - w / 2);
      const prog = y / h;
      const halfW = prog < 0.65 ? prog * 13.5 : (1 - prog) * 19;
      if (dx > halfW || y < 2 || y > h - 2) return null;
      if (dx <= 1.8 && prog > 0.2 && prog < 0.78) return { type: 'GLOW', bright: prog < 0.5 };
      if (dx > halfW - 1.8 && prog < 0.65) return { type: 'GOLD', shade: 0.84 };
      return { shade: 0.88 - dx / 13 };
    },
    { shades: barkEmerald, altShades: goldTrim, glowCol: [98, 255, 204], brightCol: [238, 255, 244] }
  );

  const crimsonShades = [
    [58, 12, 28],
    [118, 24, 52],
    [194, 48, 86],
    [255, 118, 148],
  ];
  const spaceShades = [
    [42, 14, 58],
    [92, 26, 108],
    [164, 48, 154],
    [244, 124, 212],
  ];

  // 新規魔法用ドット絵：星辰メテオ結晶（赤／黄、26x36、下向き矢尻結晶）
  const makeMeteorSpr = (isGold: boolean) =>
    PixelArt.buildPart(
      26,
      36,
      (x, y, w, h) => {
        const cx = Math.abs(x - w / 2);
        const prog = y / h;
        const halfW = prog < 0.35 ? 2 + prog * 18 : prog < 0.62 ? 8.3 : Math.max(0, (1 - prog) * 22);
        if (cx > halfW || y < 2 || y > h - 2) return null;
        if (cx <= 2.2 && prog > 0.25 && prog < 0.88) return { type: 'GLOW', bright: prog > 0.45 };
        if (prog >= 0.32 && prog <= 0.45 && cx > 3) return { type: 'GOLD', shade: 0.9 };
        return isGold
          ? { type: 'GOLD', shade: 0.94 - cx / 14 }
          : { shade: 0.92 - cx / 12 - (1 - prog) * 0.25 };
      },
      {
        shades: crimsonShades,
        altShades: goldTrim,
        glowCol: isGold ? [255, 224, 85] : [255, 76, 128],
        brightCol: [255, 252, 240],
      }
    );

  // 新規魔法用ドット絵：浮遊ルーン花雷結晶（32x32）＆開花爆発スプライト（64x64）
  const makeMineSpr = (isGold: boolean) =>
    PixelArt.buildPart(
      32,
      32,
      (x, y, w, h) => {
        const dx = x - w / 2;
        const dy = y - h / 2;
        const r = Math.hypot(dx, dy);
        if (r > 13.5 || r < 0.1) return null;
        const ang = Math.atan2(dy, dx);
        const lobe = Math.abs(Math.cos(ang * 3));
        const maxR = 6.5 + lobe * 6.8;
        if (r > maxR) return null;
        if (r < 3.6) return { type: 'GLOW', bright: true };
        if (r < 6.0) return { type: 'GLOW', bright: false };
        if (lobe > 0.86 && r > maxR - 2.4) return { type: 'GOLD', shade: 0.94 };
        return isGold
          ? { type: 'GOLD', shade: 0.94 - r / 18 }
          : { shade: 0.92 - r / 18 + lobe * 0.15 };
      },
      {
        shades: crimsonShades,
        altShades: goldTrim,
        glowCol: isGold ? [255, 232, 92] : [255, 72, 134],
        brightCol: [255, 250, 245],
      }
    );

  const makeMineBloomSpr = (isGold: boolean) =>
    PixelArt.buildPart(
      64,
      64,
      (x, y, w, h) => {
        const dx = x - w / 2;
        const dy = y - h / 2;
        const r = Math.hypot(dx, dy);
        if (r > 29) return null;
        const ang = Math.atan2(dy, dx);
        const lobe = Math.pow(Math.abs(Math.cos(ang * 3)), 0.75);
        const maxR = 11 + lobe * 18;
        if (r > maxR) return null;
        if (r < 8) return { type: 'GLOW', bright: true };
        if (r < 14 && lobe > 0.45) return { type: 'GLOW', bright: false };
        if (r > maxR - 3) return { type: 'GOLD', shade: 0.95 };
        return isGold ? { type: 'GOLD', shade: 0.95 - r / 36 } : { shade: 0.94 - r / 36 };
      },
      {
        shades: crimsonShades,
        altShades: goldTrim,
        glowCol: isGold ? [255, 234, 102] : [255, 84, 152],
        brightCol: [255, 255, 250],
      }
    );

  // 新規魔法用ドット絵：空間花牢ミラー結晶枠（46x46）
  const riftSeal = PixelArt.buildPart(
    46,
    46,
    (x, y, w, h) => {
      const dx = Math.abs(x - w / 2);
      const dy = Math.abs(y - h / 2);
      const diam = dx + dy;
      const sq = Math.max(dx, dy);
      if (diam > 21 && sq > 15) return null;
      if (diam < 6) return { type: 'GLOW', bright: true };
      if (diam < 10 || Math.abs(dx - dy) < 1.6) return { type: 'GLOW', bright: false };
      if ((diam > 18 && diam <= 21) || (sq > 13 && sq <= 15 && diam <= 21)) {
        return { type: 'GOLD', shade: 0.92 };
      }
      if (diam <= 21) return { shade: 0.9 - diam / 28 };
      return null;
    },
    {
      shades: spaceShades,
      altShades: goldTrim,
      glowCol: [255, 88, 178],
      brightCol: [255, 240, 252],
    }
  );

  // 地這い茨ウェーブ用ドット絵（36x34）
  const thornWave = PixelArt.buildPart(
    36,
    34,
    (x, y, w, h) => {
      const cx = x - w / 2;
      const ny = (h - 2 - y) / (h - 4);
      if (ny < 0 || ny > 1) return null;
      const crest = Math.max(
        1 - Math.abs(cx + 6) / 11 - ny * 0.55,
        1 - Math.abs(cx - 7) / 10 - ny * 0.62
      );
      if (crest < 0 && Math.abs(cx) > (1 - ny) * 15) return null;
      const maxH = Math.max(
        1 - Math.abs(cx + 6) * 0.085,
        0.92 - Math.abs(cx - 7) * 0.095,
        0.68 - Math.abs(cx) * 0.05
      );
      if (ny > maxH) return null;
      if (ny > maxH - 0.14) return { type: 'GOLD', shade: 0.94 };
      if (Math.abs(cx) < 3 && ny < 0.65) return { type: 'GLOW', bright: ny < 0.35 };
      return { shade: 0.92 - Math.abs(cx) / 22 - ny * 0.2 };
    },
    {
      shades: barkEmerald,
      altShades: crimsonShades,
      glowCol: [98, 255, 190],
      brightCol: [238, 255, 245],
    }
  );

  sprites = {
    petalOuter: makeOuterPetal(false),
    petalOuterBroken: makeOuterPetal(true),
    petalInner,
    coreGemP1: makeCoreGem(false),
    coreGemP2: makeCoreGem(true),
    floraCrest,
    bitPetal: makeBitPetal(false),
    bitPetalGold: makeBitPetal(true),
    vineNode,
    vineSpear,
    meteorRed: makeMeteorSpr(false),
    meteorGold: makeMeteorSpr(true),
    mineRed: makeMineSpr(false),
    mineGold: makeMineSpr(true),
    mineBloomRed: makeMineBloomSpr(false),
    mineBloomGold: makeMineBloomSpr(true),
    riftSeal,
    thornWave,
  };
  return sprites;
}

function makeTentacle(side: -1 | 1, tier: 0 | 1 | 2, ax: number, ay: number): TentacleLimb {
  const spreadX = tier === 0 ? 64 : tier === 1 ? 82 : 52;
  const spreadY = tier === 0 ? 58 : tier === 1 ? 16 : -34;
  const tipX = ax + side * spreadX;
  const tipY = ay + spreadY;
  return {
    side,
    tier,
    anchorX: ax,
    anchorY: ay,
    tipX,
    tipY,
    baseTipX: tipX,
    baseTipY: tipY,
    phase: (side === -1 ? 0 : Math.PI) + tier * 1.15,
    segs: Array.from({ length: 12 }, () => ({ x: ax, y: ay })),
    telegraph: 'NONE',
    telegraphProg: 0,
    active: false,
  };
}

type P1Attack =
  | 'DUAL_VINE_WHIP'
  | 'ARCANE_ORB_VOLLEY'
  | 'FLOWER_SIGIL_BLOOM'
  | 'VINE_SPEAR_FLURRY'
  | 'PETAL_VORTEX_SLASH'
  | 'ROOT_PILLAR_CASCADE'
  | 'ASTRAL_CROSS_PRISM'
  | 'ORBITAL_BIT_SALVO'
  | 'SKYROOT_METEOR_SLAM'
  | 'ASTRAL_RUNE_PRISON'
  | 'LOTUS_MINE_FIELD';

type P2Attack =
  | 'P2_WHIP_AND_ORB'
  | 'P2_SIGIL_AND_LANCE'
  | 'P2_RESONANCE_BARRAGE'
  | 'P2_THORN_AND_SWEEP'
  | 'P2_KALEIDOSCOPE_FINALE'
  | 'P2_SPIRAL_ORB_AND_WAVE'
  | 'P2_BIT_PRISM_CROSSFIRE'
  | 'P2_TWIN_VORTEX_CONVERGENCE';

interface NatureBossEntity extends BossEntity {
  x: number;
  y: number;
  hitFlash: number;
  coreExposed: boolean;
  flora: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    targetX: number;
    targetY: number;
    facing: number;
    tilt: number;
    open: number;
    hitFlash: number;
    hurtSquash: number;
    tentacles: TentacleLimb[];
  };
  astral: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    targetX: number;
    targetY: number;
    ringAngle: number;
    open: number;
    hitFlash: number;
    stalledTimer: number;
    orbFlash: number;
  };
  orbs: ArcaneOrb[];
  sigils: SigilTrap[];
  beams: PrismBeam[];
  waves: GroundWave[];
  whipRibbons: WhipRibbon[];
  rifts: SpatialRift[];
  meteors: StarMeteor[];
  mines: LotusMine[];
  bits: PetalBit[];
  bitMode: 'ORBIT' | 'SALVO_ARC' | 'PRISM_MOUNT';
  bitRecoil: number[];
  flurryBaseX: number;
  flurryLocks: { x: number; y: number; dir: number }[];
  slamTargetX: number;
  prisonWaveActive: boolean;
  prisonPullProg: number;
  rootStabs: { targetX: number; groundX: number; impacted: boolean }[];
  tentacles: TentacleLimb[];
  partBreaker: PartBreaker;
  currentPattern: P1Attack | P2Attack;
  patternStep: number;
  lastPatterns: string[];
  hoverPhase: number;
  ringAngle: number;
  petalOpen: number;
  fatalResetTimer: number;
  pulseAnim: number;
  hurtSquash: number;
  splitAnimProg: number;
  deathTimer: number;
  castBurst: number;
  vortexActive: boolean;
  vortexR: number;
  introSigilProg: number;
  introRiftProg: number;
  introCoreY: number;
  introCoreAlpha: number;
  introRootScale: number;
  addPosture(amount: number): void;
  enterStagger(): void;
  triggerPhaseSplit(): void;
  enterDeath(): void;
  updateTentaclesIdle(cx: number, cy: number, limbs: TentacleLimb[], dt: number, spread?: number, wingPose?: boolean): void;
  updateBits(dt: number): void;
  spawnReflectableOrb(sx: number, sy: number, tx: number, ty: number, speed: number, dmg: number, isLarge?: boolean): void;
  addWhipRibbon(x1: number, y1: number, x2: number, y2: number, col: string): void;
  updateProjectiles(dt: number, player: PlayerInterface): void;
  chooseP1Pattern(player: PlayerInterface): P1Attack;
  chooseP2Pattern(): P2Attack;
  startAttackState(pat: P1Attack | P2Attack): void;
  triggerPetalResetPulse(player: PlayerInterface): void;
  updatePhase1(dt: number, player: PlayerInterface): void;
  updatePhase2(dt: number, player: PlayerInterface): void;
  drawRuneRings(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    baseAngle: number,
    isP2: boolean,
    warnCol: string | null,
    scale?: number
  ): void;
  drawTentacles(ctx: CanvasRenderingContext2D, limbs: TentacleLimb[], spr: NatureSprites, hitFlash: number): void;
  drawBlossomBody(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    open: number,
    armorBroken: boolean,
    hitFlash: number,
    spr: NatureSprites,
    isP2Astral?: boolean,
    hideCore?: boolean
  ): void;
  drawEffectsAndProjectiles(ctx: CanvasRenderingContext2D): void;
}

export const NatureBoss: NatureBossEntity = {
  id: 'nature',
  name: '自然魔導生命体 エルダ・コア',
  subName: 'CELESTIAL FLORA',
  stageTheme: 'sacred_grove',
  phase2Label: '【第2形態：星辰分離・翠蔓と蒼核】',
  desc: '浮遊する巨大星辰花冠と6本の茨蔓を操る聖域の植物体。黄の魔導弾や蔓撃はパリィ反射で返し、第2形態の双星共鳴を耐え抜く総力戦を制せ！',
  color: '#3cf2a6',
  p2Color: '#48ddff',

  maxHp: 10000,
  hp: 10000,
  delayedHp: 10000,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  _posture: 0,
  _maxPosture: 210,
  _postureDelay: 0,
  _fatalTaken: false,

  x: 680,
  y: 148,
  hitFlash: 0,
  coreExposed: false,
  hoverPhase: 0,
  ringAngle: 0,
  petalOpen: 0.4,
  fatalResetTimer: 0,
  pulseAnim: 0,
  hurtSquash: 0,
  splitAnimProg: 0,
  deathTimer: 0,
  castBurst: 0,
  vortexActive: false,
  vortexR: 0,

  introSigilProg: 0,
  introRiftProg: 0,
  introCoreY: 30,
  introCoreAlpha: 1,
  introRootScale: 1,

  currentPattern: 'DUAL_VINE_WHIP',
  patternStep: 0,
  lastPatterns: [],
  comboHitsLeft: 0,

  tentacles: [],
  bits: [],
  bitMode: 'ORBIT',
  bitRecoil: [0, 0, 0, 0, 0, 0],
  flurryBaseX: 420,
  flurryLocks: [],
  slamTargetX: 420,
  prisonWaveActive: false,
  prisonPullProg: 0,
  rootStabs: [],
  orbs: [],
  sigils: [],
  beams: [],
  waves: [],
  whipRibbons: [],
  rifts: [],
  meteors: [],
  mines: [],
  partBreaker: BossUtil.createPartBreaker({
    PETAL_ARMOR: { hp: 950, label: '聖樹の外殻花弁' },
  }),

  flora: {
    x: 610,
    y: 192,
    vx: 0,
    vy: 0,
    targetX: 610,
    targetY: 192,
    facing: -1,
    tilt: 0,
    open: 0.45,
    hitFlash: 0,
    hurtSquash: 0,
    tentacles: [],
  },
  astral: {
    x: 720,
    y: 124,
    vx: 0,
    vy: 0,
    targetX: 720,
    targetY: 124,
    ringAngle: 0,
    open: 0.5,
    hitFlash: 0,
    stalledTimer: 0,
    orbFlash: 0,
  },

  reset() {
    const gy = GY();
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.breathPhase = 0;
    this._posture = 0;
    this._maxPosture = 210;
    this._postureDelay = 0;
    this._fatalTaken = false;

    this.x = 680;
    this.y = gy - 102;
    this.hitFlash = 0;
    this.coreExposed = false;
    this.hoverPhase = 0;
    this.ringAngle = 0;
    this.petalOpen = 0.4;
    this.fatalResetTimer = 0;
    this.pulseAnim = 0;
    this.hurtSquash = 0;
    this.splitAnimProg = 0;
    this.deathTimer = 0;
    this.castBurst = 0;
    this.vortexActive = false;
    this.vortexR = 0;
    this.introSigilProg = 0;
    this.introRiftProg = 0;
    this.introCoreY = this.y;
    this.introCoreAlpha = 1;
    this.introRootScale = 1;

    this.currentPattern = 'DUAL_VINE_WHIP';
    this.patternStep = 0;
    this.lastPatterns = [];
    this.comboHitsLeft = 0;

    this.orbs = [];
    this.sigils = [];
    this.beams = [];
    this.waves = [];
    this.whipRibbons = [];
    this.rifts = [];
    this.meteors = [];
    this.mines = [];
    this.bitMode = 'ORBIT';
    this.bitRecoil = [0, 0, 0, 0, 0, 0];
    this.flurryBaseX = 420;
    this.flurryLocks = [];
    this.slamTargetX = 420;
    this.prisonWaveActive = false;
    this.prisonPullProg = 0;
    this.rootStabs = [];

    this.partBreaker = BossUtil.createPartBreaker({
      PETAL_ARMOR: { hp: 950, label: '聖樹の外殻花弁' },
    });

    this.bits = Array.from({ length: 6 }, (_, i) => ({
      angle: (i * Math.PI) / 3,
      dist: 68,
      x: this.x,
      y: this.y,
      targetX: this.x,
      targetY: this.y,
      telegraph: 'NONE' as const,
      telegraphProg: 0,
    }));

    this.tentacles = [
      makeTentacle(-1, 0, this.x, this.y),
      makeTentacle(1, 0, this.x, this.y),
      makeTentacle(-1, 1, this.x, this.y),
      makeTentacle(1, 1, this.x, this.y),
      makeTentacle(-1, 2, this.x, this.y),
      makeTentacle(1, 2, this.x, this.y),
    ];

    this.flora = {
      x: 610,
      y: gy - 54,
      vx: 0,
      vy: 0,
      targetX: 610,
      targetY: gy - 54,
      facing: -1,
      tilt: 0,
      open: 0.45,
      hitFlash: 0,
      hurtSquash: 0,
      tentacles: [
        makeTentacle(-1, 0, 610, gy - 54),
        makeTentacle(1, 0, 610, gy - 54),
        makeTentacle(-1, 1, 610, gy - 54),
        makeTentacle(1, 1, 610, gy - 54),
        makeTentacle(-1, 2, 610, gy - 54),
        makeTentacle(1, 2, 610, gy - 54),
      ],
    };
    this.astral = {
      x: 720,
      y: gy - 126,
      vx: 0,
      vy: 0,
      targetX: 720,
      targetY: gy - 126,
      ringAngle: 0,
      open: 0.55,
      hitFlash: 0,
      stalledTimer: 0,
      orbFlash: 0,
    };

    if (typeof document !== 'undefined') ensureSprites();
  },

  setupMovie() {
    this.reset();
    this.state = 'MOVIE';
    this.petalOpen = 0.02;
    this.y = GY() + 20;
    this.introSigilProg = 0;
    this.introRiftProg = 0;
    this.introCoreY = 24;
    this.introCoreAlpha = 0;
    this.introRootScale = 0.1;
    for (const t of this.tentacles) {
      t.tipX = this.x;
      t.tipY = GY();
      for (const s of t.segs) {
        s.x = this.x;
        s.y = GY();
      }
    }
  },

  updateMovie(t: number, flags: MovieFlags): boolean {
    const gy = GY();
    const targetCam = Math.max(0, Math.min(WW() - Const.PW, this.x - Const.PW * 0.6));
    Effects.camX = lerp(Effects.camX, targetCam, t < 35 ? 0.08 : 0.11);
    this.ringAngle += 0.028 + Math.min(0.04, t * 0.00025);
    this.hoverPhase += 0.06;

    if (t < 48) {
      // 第1幕：地面に巨大魔導陣展開
      this.introSigilProg = clamp(t / 44, 0, 1);
      this.introRootScale = 0.1;
      this.introCoreAlpha = 0;
      this.y = gy + 24;
      this.petalOpen = 0.02;
      if (t === 8) Sound.magicCast();
      if (t % 6 === 0) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 90, gy - 2, '#55ffbb', 4, 2.2, 2, -0.09);
      }
    } else if (t < 98) {
      // 第2幕：大魔法陣から巨根と蕾花冠が噴出！
      this.introSigilProg = 1;
      const p = easeOut((t - 48) / 42);
      this.introRootScale = lerp(0.15, 1.0, p);
      this.y = lerp(gy + 16, gy - 98, p);
      this.petalOpen = lerp(0.02, 0.22, p);
      if (!flags.landed && t >= 66) {
        flags.landed = true;
        Sound.bossSlam();
        Effects.shakeMag = 8;
        Effects.addShockwave(this.x, gy - 4, '#44ffaa', 135, 3);
        Effects.spawnParticles(this.x, gy - 6, '#88ffbb', 28, 4.5, 2.5, 0.04);
      }
      if (t % 5 === 0) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 56, gy - 10, '#66ffaa', 3, 3.0, 2, -0.12);
      }
    } else if (t < 150) {
      // 第3幕：上空に空間の裂け目が開き、蒼翠の結晶コア＋三重ルーン環が降臨！
      this.y = gy - 100 + Math.sin(this.hoverPhase) * 2;
      this.petalOpen = lerp(0.22, 0.45, (t - 98) / 52);
      this.introRiftProg = clamp(Math.sin(((t - 98) / 52) * Math.PI), 0.15, 1);
      const dropP = easeOut((t - 104) / 44);
      this.introCoreAlpha = clamp((t - 100) / 14, 0, 1);
      this.introCoreY = lerp(24, this.y, dropP);
      if (t === 102) {
        Sound.magicCast();
        Effects.addShockwave(this.x, 34, '#66eeff', 95, 2);
      }
      if (t % 4 === 0) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 28, this.introCoreY, '#88ffff', 3, 2.4, 2, -0.02);
      }
    } else if (t < 204) {
      // 第4幕：コア合体・大開花＆星辰の咆哮！
      this.introRiftProg = Math.max(0, 1 - (t - 150) / 18);
      this.introCoreAlpha = 1;
      this.introCoreY = this.y;
      this.y = gy - 102 + Math.sin(this.hoverPhase) * 3;
      if (!flags.eyeFlashed && t >= 150) {
        flags.eyeFlashed = true;
        this.castBurst = 22;
        this.coreExposed = true;
        Sound.eyeFlash();
        Effects.triggerFlash(0.35, '#88ffee');
        Effects.addShockwave(this.x, this.y, '#aaffff', 135, 3);
      }
      if (!flags.roared && t >= 165) {
        flags.roared = true;
        this.petalOpen = 1.05;
        Sound.bossRoar();
        Effects.shakeMag = 10;
        Effects.triggerZoom(1.09, 28);
        Effects.addShockwave(this.x, this.y, '#44ffaa', 185, 4);
        Effects.addShockwave(this.x, gy - 4, '#66eeff', 150, 3);
        Effects.spawnParticles(this.x, this.y, '#aaffea', 44, 5.4, 2.4, -0.03);
      }
    } else {
      // 第5幕：魔法陣が消え、戦闘態勢へ収束
      this.introSigilProg = Math.max(0, 1 - (t - 204) / 30);
      this.coreExposed = false;
      this.petalOpen = lerp(this.petalOpen, 0.4, 0.1);
      this.y = gy - 102 + Math.sin(this.hoverPhase) * 4;
    }

    const spread = t < 55 ? 0.2 : t < 165 ? 0.8 : t < 200 ? 1.32 : 1.05;
    this.updateTentaclesIdle(this.x, this.y, this.tentacles, 1, spread);
    this.updateBits(1);

    if (t >= 245) {
      // 重要修正：無スキップ完走時に必ず戦闘ステート（IDLE）へ移行させる！
      this.state = 'IDLE';
      this.stateTimer = 8;
      this.coreExposed = false;
      this.introSigilProg = 0;
      this.introRiftProg = 0;
      return true;
    }
    return false;
  },

  skipPhaseChange() {
    if (this.phase < 2) this.phase = 2;
    const gy = GY();
    this.flora.x = clamp(this.x - 55, 110, WW() - 110);
    this.flora.y = gy - 54;
    this.flora.targetX = this.flora.x;
    this.flora.targetY = this.flora.y;
    this.astral.x = clamp(this.x + 70, 120, WW() - 120);
    this.astral.y = gy - 126;
    this.astral.targetX = this.astral.x;
    this.astral.targetY = this.astral.y;
    this.state = 'RECOVER';
    this.stateTimer = 18;
    this.coreExposed = false;
  },

  isDead() {
    return this.state === 'DEAD';
  },

  isDeathDone() {
    return this.state === 'DEAD' && this.deathTimer > 135;
  },

  getFocusX(px: number) {
    if (this.phase === 2 && this.state !== 'SPLITTING') {
      const df = Math.abs(px - this.flora.x);
      const da = Math.abs(px - this.astral.x);
      if (this.astral.stalledTimer > 0) return (this.flora.x + this.astral.x) * 0.5;
      return df < da * 1.15 ? this.flora.x * 0.65 + this.astral.x * 0.35 : this.astral.x * 0.6 + this.flora.x * 0.4;
    }
    return this.x;
  },

  getHudInfo() {
    return {
      name: this.name,
      p2Title: this.phase === 2 ? this.phase2Label : '',
      hp: Math.max(0, Math.round(this.hp)),
      delayedHp: Math.max(0, Math.round(this.delayedHp)),
      maxHp: this.maxHp,
      phase: this.phase,
      posture: this._posture,
      maxPosture: this._maxPosture,
    };
  },

  getWireTargets(): WireTarget[] {
    if (this.state === 'DEAD') return [];
    if (this.phase === 2) {
      return [
        { x: this.flora.x, y: this.flora.y - 20, type: 'BOSS_FLORA' },
        { x: this.astral.x, y: this.astral.y, type: 'BOSS_CORE' },
      ];
    }
    return [
      { x: this.x, y: this.y - 38, type: 'BOSS_ANTLER' },
      { x: this.x, y: this.y + 4, type: 'BOSS_CORE' },
    ];
  },

  getHitTargets(): HitTarget[] {
    if (this.state === 'DEAD' || this.state === 'SPLITTING') return [];
    const targets: HitTarget[] = [];
    if (this.phase === 1) {
      const armorBroken = this.partBreaker.isBroken('PETAL_ARMOR');
      const coreCrit = this.coreExposed || armorBroken || this.state === 'RECOVER';
      targets.push({
        id: 'CORE',
        x: this.x,
        y: this.y + 2,
        r: 28,
        mult: this.state === 'STAGGER' ? 1.2 : coreCrit ? 1.35 : 1.0,
        crit: coreCrit,
        postureMult: 1.15,
      });
      targets.push({
        id: 'CALYX',
        x: this.x,
        y: this.y + 18,
        r: 38,
        mult: this.state === 'STAGGER' ? 1.15 : 0.9,
        crit: false,
      });
      if (!armorBroken) {
        targets.push({
          id: 'PETAL_ARMOR',
          x: this.x,
          y: this.y - 24,
          r: 26,
          mult: 0.95,
          crit: false,
          postureMult: 1.2,
        });
      }
      for (let i = 0; i < 4; i++) {
        const limb = this.tentacles[i];
        if (limb && (limb.active || limb.tipY > GY() - 80)) {
          targets.push({
            id: `TENTACLE_${i}`,
            x: limb.tipX,
            y: limb.tipY,
            r: 20,
            mult: 0.85,
            crit: false,
          });
        }
      }
    } else {
      targets.push({
        id: 'FLORA_CORE',
        x: this.flora.x,
        y: this.flora.y,
        r: 30,
        mult: this.state === 'STAGGER' ? 1.2 : 1.15,
        crit: false,
        postureMult: 1.05,
        targetRef: 'FLORA',
      });
      targets.push({
        id: 'ASTRAL_CORE',
        x: this.astral.x,
        y: this.astral.y,
        r: 28,
        mult: this.state === 'STAGGER' ? 1.2 : this.astral.stalledTimer > 0 ? 1.4 : 1.25,
        crit: true,
        postureMult: 1.25,
        targetRef: 'ASTRAL',
      });
    }
    return targets;
  },

  isFatalReady() {
    return this.state === 'STAGGER' && !this._fatalTaken;
  },

  getFatalPos() {
    if (this.phase === 2) {
      return { x: this.flora.x, y: this.flora.y - 4 };
    }
    return { x: this.x, y: this.y + 6 };
  },

  addPosture(amount: number) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'SPLITTING') return;
    if (amount <= 0) return;
    const maxP = this._maxPosture ?? 210;
    this._postureDelay = 190;
    this._posture = Math.min(maxP, (this._posture ?? 0) + amount);
    if (this._posture >= maxP) {
      this._posture = 0;
      this._fatalTaken = false;
      this.enterStagger();
    }
  },

  updatePosture(dt: number) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'SPLITTING') return;
    this._fatalTaken = false;
    if ((this._postureDelay ?? 0) > 0) {
      this._postureDelay = Math.max(0, (this._postureDelay ?? 0) - dt);
    } else if ((this._posture ?? 0) > 0) {
      this._posture = Math.max(0, (this._posture ?? 0) - 0.14 * dt);
    }
  },

  onFatalHit(_totalDmg: number) {
    this._fatalTaken = true;
    this._posture = 0;
    if (this.state === 'STAGGER') {
      this.fatalResetTimer = 22;
      this.stateTimer = Math.min(this.stateTimer ?? 24, 24);
    }
  },

  enterStagger() {
    this.state = 'STAGGER';
    this.stateTimer = 142;
    this.fatalResetTimer = 0;
    this.vortexActive = false;
    this.bitMode = 'ORBIT';
    this.bitRecoil = [0, 0, 0, 0, 0, 0];
    this.prisonWaveActive = false;
    this.beams = [];
    this.sigils = [];
    this.rifts = [];
    this.meteors = [];
    this.mines = [];
    this.comboHitsLeft = 0;
    this.coreExposed = true;
    for (const b of this.bits) b.telegraph = 'NONE';
    for (const t of this.tentacles) {
      t.telegraph = 'NONE';
      t.active = false;
    }
    for (const t of this.flora.tentacles) {
      t.telegraph = 'NONE';
      t.active = false;
    }
    Sound.bossSlam();
    Effects.triggerHitStop(9, 6);
    const fx = this.phase === 2 ? this.flora.x : this.x;
    const fy = this.phase === 2 ? this.flora.y : this.y;
    Effects.addShockwave(fx, fy, '#ffe055', 145, 3);
    Effects.spawnFloatingText(fx, fy - 40, 'STANCE BROKEN!! 致命チャンス！', '#ffe055', 26);
  },

  onHit(dmg: number, hitX: number, hitY: number, isCrit: boolean, label?: string | null, targetRef?: unknown, partId?: string) {
    if (this.state === 'DEAD' || this.state === 'SPLITTING') return;

    this.hp = Math.max(0, this.hp - dmg);
    if (targetRef === 'ASTRAL') {
      this.astral.hitFlash = 10;
    } else if (targetRef === 'FLORA') {
      this.flora.hitFlash = 10;
      this.flora.hurtSquash = 0.25;
    } else {
      this.hitFlash = 10;
      this.hurtSquash = 0.25;
    }

    if (partId === 'PETAL_ARMOR' && !this.partBreaker.isBroken('PETAL_ARMOR')) {
      const justBroken = this.partBreaker.damage('PETAL_ARMOR', dmg, hitX, hitY);
      if (justBroken) {
        this.hp = Math.max(0, this.hp - 160);
        this.addPosture(28);
        this.coreExposed = true;
        this.petalOpen = 1.0;
      }
    }

    Sound.hit(isCrit);
    Effects.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#5effc8', isCrit ? 12 : 7, 3.0, 2);
    Effects.spawnFloatingText(
      hitX,
      hitY - 12,
      label || (isCrit ? `${dmg}!` : `${dmg}`),
      isCrit ? '#ffe066' : '#ffffff',
      isCrit ? 22 : 18
    );

    if (this.hp <= 0) {
      this.enterDeath();
      return;
    }

    if (this.phase === 1 && this.hp <= this.maxHp * 0.55) {
      this.triggerPhaseSplit();
    }
  },

  onParried(knockDir: number) {
    if (this.state === 'DEAD' || this.state === 'SPLITTING' || this.state === 'STAGGER') return;
    if (this.comboHitsLeft && this.comboHitsLeft > 1) {
      this.comboHitsLeft--;
      if (this.phase === 1) {
        this.hitFlash = 8;
        this.x = clamp(this.x + knockDir * 10, 75, WW() - 75);
      } else {
        this.flora.hitFlash = 8;
        this.flora.x = clamp(this.flora.x + knockDir * 12, 75, WW() - 75);
      }
      return;
    }

    this.comboHitsLeft = 0;
    this.vortexActive = false;
    this.bitMode = 'ORBIT';
    this.bitRecoil = [0, 0, 0, 0, 0, 0];
    this.prisonWaveActive = false;
    this.coreExposed = true;
    for (const b of this.bits) b.telegraph = 'NONE';
    for (const t of this.tentacles) {
      t.telegraph = 'NONE';
      t.active = false;
    }
    for (const t of this.flora.tentacles) {
      t.telegraph = 'NONE';
      t.active = false;
    }
    if (this.phase === 1) {
      this.hitFlash = 14;
      this.x = clamp(this.x + knockDir * 24, 75, WW() - 75);
    } else {
      this.flora.hitFlash = 14;
      this.flora.x = clamp(this.flora.x + knockDir * 24, 75, WW() - 75);
    }
    this.state = 'RECOVER';
    this.stateTimer = 46;
  },

  onHeavyFlinch(knockDir: number) {
    if (this.state === 'DEAD' || this.state === 'SPLITTING' || this.state === 'STAGGER') return;
    if (this.state === 'RECOVER' || this.state === 'IDLE' || this.state === 'MOVE') {
      if (this.phase === 1) {
        this.hitFlash = 12;
        this.hurtSquash = 0.35;
        this.x = clamp(this.x + knockDir * 14, 75, WW() - 75);
      } else {
        this.flora.hitFlash = 12;
        this.flora.hurtSquash = 0.35;
        this.flora.x = clamp(this.flora.x + knockDir * 16, 75, WW() - 75);
      }
    }
  },

  triggerPhaseSplit() {
    this.phase = 2;
    this.state = 'SPLITTING';
    this.stateTimer = 0;
    this.splitAnimProg = 0;
    this.vortexActive = false;
    this.bitMode = 'ORBIT';
    this.prisonWaveActive = false;
    this.beams = [];
    this.sigils = [];
    this.orbs = [];
    this.waves = [];
    this.whipRibbons = [];
    this.rifts = [];
    this.meteors = [];
    this.mines = [];
    this.comboHitsLeft = 0;
    this.lastPatterns = [];
    this._posture = Math.min(this._posture ?? 0, 80);

    this.flora.x = this.x;
    this.flora.y = this.y + 12;
    this.astral.x = this.x;
    this.astral.y = this.y - 10;
    for (const b of this.bits) b.telegraph = 'NONE';
    for (const t of this.flora.tentacles) {
      t.telegraph = 'NONE';
      t.active = false;
    }

    Sound.bossRoar();
    Effects.triggerHitStop(10, 7);
    Effects.triggerFlash(0.42, '#55ffee');
    Effects.addShockwave(this.x, this.y, '#44ffaa', 155, 3);
  },

  enterDeath() {
    this.hp = 0;
    this.state = 'DEAD';
    this.stateTimer = 0;
    this.deathTimer = 0;
    this.vortexActive = false;
    this.bitMode = 'ORBIT';
    this.prisonWaveActive = false;
    this.beams = [];
    this.sigils = [];
    this.orbs = [];
    this.waves = [];
    this.rifts = [];
    this.meteors = [];
    this.mines = [];
    Sound.bossRoar();
    Effects.triggerSlowMo(36, 0.32);
    Effects.triggerFlash(0.55, '#aaffee');
    const fx = this.phase === 2 ? this.flora.x : this.x;
    const fy = this.phase === 2 ? this.flora.y : this.y;
    Effects.addShockwave(fx, fy, '#55ffbb', 180, 4);
  },

  updateTentaclesIdle(cx: number, cy: number, limbs: TentacleLimb[], dt: number, spread = 1.0, wingPose = false) {
    const gy = GY();
    for (const limb of limbs) {
      limb.anchorX = cx + limb.side * (limb.tier === 0 ? 18 : limb.tier === 1 ? 26 : 16);
      limb.anchorY = cy + (limb.tier === 0 ? 18 : limb.tier === 1 ? 0 : -18);
      const swayX = Math.sin(this.hoverPhase * 1.18 + limb.phase) * (wingPose ? 4 + limb.tier * 2 : 12 + limb.tier * 5);
      const swayY = Math.cos(this.hoverPhase * 0.92 + limb.phase) * (wingPose ? 4 : 9);
      const baseOffX = wingPose
        ? limb.tier === 0
          ? 46
          : limb.tier === 1
            ? 66
            : 40
        : limb.tier === 0
          ? 64
          : limb.tier === 1
            ? 82
            : 52;
      const baseOffY = wingPose
        ? limb.tier === 0
          ? 32
          : limb.tier === 1
            ? -4
            : -40
        : limb.tier === 0
          ? 58
          : limb.tier === 1
            ? 16
            : -34;
      limb.baseTipX = limb.anchorX + limb.side * baseOffX * spread + swayX;
      limb.baseTipY = Math.min(gy - 8, limb.anchorY + baseOffY * Math.min(1.1, spread) + swayY);

      if (!limb.active) {
        limb.tipX = lerp(limb.tipX, limb.baseTipX, 0.18 * dt);
        limb.tipY = lerp(limb.tipY, limb.baseTipY, 0.18 * dt);
      }

      const n = limb.segs.length;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const arcBow = Math.sin(u * Math.PI) * limb.side * (limb.active ? 10 : wingPose ? 12 : 18);
        const wave = Math.sin(this.hoverPhase * 1.9 - u * 4.4 + limb.phase) * (limb.active ? 3 : wingPose ? 2.5 : 6);
        limb.segs[i].x = lerp(limb.anchorX, limb.tipX, u) + arcBow + wave * 0.5;
        limb.segs[i].y = lerp(limb.anchorY, limb.tipY, u) + Math.sin(u * Math.PI) * (limb.active ? -5 : wingPose ? 6 : 12);
      }
    }
  },

  updateBits(dt: number) {
    for (let i = 0; i < this.bits.length; i++) {
      const b = this.bits[i];
      if (this.bitRecoil[i] > 0) this.bitRecoil[i] = Math.max(0, this.bitRecoil[i] - 0.85 * dt);
      b.angle += (this.vortexActive ? 0.16 : 0.03) * dt;
      const r = this.vortexActive ? this.vortexR : 66 + Math.sin(this.hoverPhase + i) * 5;
      const orbitX = this.x + Math.cos(b.angle) * r;
      const orbitY = this.y + Math.sin(b.angle) * (this.vortexActive ? r * 0.58 : r * 0.72);
      if (this.bitMode === 'SALVO_ARC' || (this.bitMode === 'PRISM_MOUNT' && (i === 0 || i === 1))) {
        b.x = lerp(b.x, b.targetX, 0.22 * dt);
        b.y = lerp(b.y, b.targetY - this.bitRecoil[i], 0.24 * dt);
      } else {
        b.x = lerp(b.x, orbitX, 0.28 * dt);
        b.y = lerp(b.y, orbitY, 0.28 * dt);
        b.telegraph = 'NONE';
      }
    }
  },

  addWhipRibbon(x1: number, y1: number, x2: number, y2: number, col: string) {
    this.whipRibbons.push({ x1, y1, x2, y2, col, life: 0, maxLife: 16 });
  },

  spawnReflectableOrb(sx: number, sy: number, tx: number, ty: number, speed: number, dmg: number, isLarge = false) {
    const dx = tx - sx;
    const dy = ty - sy;
    const d = Math.hypot(dx, dy) || 1;
    this.orbs.push({
      x: sx,
      y: sy,
      vx: (dx / d) * speed,
      vy: (dy / d) * speed,
      r: isLarge ? 16 : 11,
      dmg,
      isLarge,
      reflected: false,
      targetType: this.phase === 2 ? 'ASTRAL' : 'P1',
      life: 0,
      maxLife: 245,
      hitPlayer: false,
      trail: [],
    });
    Sound.magicCast();
    Effects.addShockwave(sx, sy, '#ffe055', isLarge ? 56 : 36, 2);
    Effects.spawnParticles(sx, sy, '#ffe055', isLarge ? 20 : 12, 3.4, 2.2);
  },

  updateProjectiles(dt: number, player: PlayerInterface) {
    const gy = GY();
    const ww = WW();

    for (let i = this.whipRibbons.length - 1; i >= 0; i--) {
      this.whipRibbons[i].life += dt;
      if (this.whipRibbons[i].life >= this.whipRibbons[i].maxLife) {
        this.whipRibbons.splice(i, 1);
      }
    }

    // 1. 反射可能魔導弾（ARCANE ORBS）
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.life += dt;
      o.trail.push({ x: o.x, y: o.y });
      if (o.trail.length > 10) o.trail.shift();

      if (!o.reflected) {
        const dx = player.x - o.x;
        const dy = player.y - 12 - o.y;
        const d = Math.hypot(dx, dy) || 1;
        const spd = Math.hypot(o.vx, o.vy) || 2.9;
        if (o.life < 95) {
          o.vx = lerp(o.vx, (dx / d) * spd, 0.024 * dt);
          o.vy = lerp(o.vy, (dy / d) * spd, 0.024 * dt);
        }
        o.x += o.vx * dt;
        o.y += o.vy * dt;

        const hitR = player.state === 'PARRY' ? o.r + 15 : o.r + 7;
        if (!o.hitPlayer && Math.hypot(player.x - o.x, player.y - 12 - o.y) <= hitR) {
          const knockDir = o.vx >= 0 ? 1 : -1;
          player.receiveAttack(o.dmg, knockDir, o.x, o.y, true, this, () => {
            o.reflected = true;
            o.life = 0;
            o.trail = [];
            const tx = o.targetType === 'ASTRAL' ? this.astral.x : this.x;
            const ty = o.targetType === 'ASTRAL' ? this.astral.y : this.y;
            const rdx = tx - o.x;
            const rdy = ty - o.y;
            const rd = Math.hypot(rdx, rdy) || 1;
            const rSpd = o.isLarge ? 8.6 : 7.8;
            o.vx = (rdx / rd) * rSpd;
            o.vy = (rdy / rd) * rSpd;
            Sound.magicCast();
            Effects.addShockwave(o.x, o.y, '#66ffff', o.isLarge ? 72 : 48, 3);
            for (let k = 0; k < 5; k++) Effects.addSparkLine(o.x, o.y, Math.random() * Math.PI * 2, 24, '#66ffff');
            Effects.spawnFloatingText(o.x, o.y - 26, 'MAGIC REFLECT!!', '#66ffff', 24);
          });
          if (!o.reflected) {
            o.hitPlayer = true;
            Effects.spawnParticles(o.x, o.y, '#ffe055', 14, 3.2, 2.2);
            this.orbs.splice(i, 1);
            continue;
          }
        }
      } else {
        const tx = o.targetType === 'ASTRAL' ? this.astral.x : this.x;
        const ty = o.targetType === 'ASTRAL' ? this.astral.y : this.y;
        const dx = tx - o.x;
        const dy = ty - o.y;
        const d = Math.hypot(dx, dy) || 1;
        const spd = Math.hypot(o.vx, o.vy) || 7.8;
        o.vx = (dx / d) * spd;
        o.vy = (dy / d) * spd;
        o.x += o.vx * dt;
        o.y += o.vy * dt;

        if (d < 32) {
          const reflDmg = o.isLarge ? 260 : 205;
          const postAmt = o.isLarge ? 48 : 32;
          Sound.hit(true);
          Effects.triggerHitStop(o.isLarge ? 10 : 6, o.isLarge ? 7 : 4);
          Effects.addShockwave(tx, ty, '#66ffff', o.isLarge ? 105 : 64, 3);
          Effects.spawnHeavyImpact(tx, ty, 1, '#66ffff');
          this.onHit(
            reflDmg,
            tx,
            ty,
            true,
            o.isLarge ? `大魔導反射 ${reflDmg}!!` : `反射 ${reflDmg}!`,
            o.targetType === 'ASTRAL' ? 'ASTRAL' : undefined
          );
          this.addPosture(postAmt);
          if (o.targetType === 'ASTRAL' && o.isLarge && this.state !== 'STAGGER') {
            this.astral.stalledTimer = 115;
            Effects.spawnFloatingText(tx, ty - 30, '蒼核墜落チャンス！', '#66eeff', 22);
          } else if (this.phase === 1) {
            this.coreExposed = true;
          }
          this.orbs.splice(i, 1);
          continue;
        }
      }

      if (o.life > o.maxLife || o.x < -30 || o.x > ww + 30 || o.y > gy + 20 || o.y < -60) {
        if (!o.reflected && o.y >= gy - 4) {
          Effects.addShockwave(o.x, gy - 2, '#99ffdd', 28, 2);
          Effects.spawnParticles(o.x, gy - 2, '#99ffdd', 10, 2.5, 2);
        }
        this.orbs.splice(i, 1);
      }
    }

    // 2. 地面魔法陣＆巨大霊光／茨棘柱（RED UNBLOCKABLE）
    for (let i = this.sigils.length - 1; i >= 0; i--) {
      const s = this.sigils[i];
      s.timer += dt;
      if (s.timer >= s.warnDur && s.timer < s.warnDur + s.activeDur) {
        if (s.timer - dt < s.warnDur) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
          Effects.spawnParticles(s.x, gy - 8, s.isThorn ? '#66ff99' : '#ff5566', 20, 4.2, 2.4, -0.08);
          Effects.addShockwave(s.x, gy - 4, '#ff4444', 56, 3);
        }
        if (
          !s.hitPlayer &&
          Math.abs(player.x - s.x) < s.w * 0.45 &&
          player.y > gy - s.h &&
          player.y <= gy + 8
        ) {
          s.hitPlayer = true;
          const knockDir = player.x >= s.x ? 1 : -1;
          player.receiveAttack(s.dmg, knockDir, s.x, gy - 24, false, this);
        }
      }
      if (s.timer >= s.warnDur + s.activeDur) {
        this.sigils.splice(i, 1);
      }
    }

    // 3. 星辰プリズムレーザー（RED UNBLOCKABLE）
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.timer += dt;
      if (b.bitIdx !== undefined && this.bits[b.bitIdx]) {
        b.x1 = this.bits[b.bitIdx].x;
        b.y1 = this.bits[b.bitIdx].y;
      }
      if (b.hitCooldown > 0) b.hitCooldown = Math.max(0, b.hitCooldown - dt);
      const ang =
        b.timer < b.warnDur
          ? b.startAngle
          : lerp(b.startAngle, b.endAngle, clamp((b.timer - b.warnDur) / b.activeDur, 0, 1));
      b.x2 = b.x1 + Math.cos(ang) * b.length;
      b.y2 = b.y1 + Math.sin(ang) * b.length;

      if (b.timer >= b.warnDur && b.timer < b.warnDur + b.activeDur) {
        if (b.timer - dt < b.warnDur) {
          Sound.eyeFlash();
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 5.5);
          Effects.addShockwave(b.x1, b.y1, '#ff4466', 64, 3);
        }
        // 地表との交点で灼熱スパーク
        if (Math.sin(ang) > 0.15 && Math.floor(b.timer) % 2 === 0) {
          const hitGyX = b.x1 + ((gy - b.y1) / Math.sin(ang)) * Math.cos(ang);
          if (hitGyX > 10 && hitGyX < ww - 10) {
            Effects.spawnParticles(hitGyX, gy - 2, '#ff6655', 3, 2.8, 2, -0.05);
          }
        }
        if (b.hitCooldown <= 0) {
          const dist = pointToSeg(player.x, player.y - 12, b.x1, b.y1, b.x2, b.y2);
          if (dist < 15) {
            b.hitCooldown = 36;
            const knockDir = player.x >= b.x1 ? 1 : -1;
            player.receiveAttack(b.dmg, knockDir, player.x, player.y - 12, false, this);
          }
        }
      }
      if (b.timer >= b.warnDur + b.activeDur) {
        this.beams.splice(i, 1);
      }
    }

    // 4. 地這い巨大棘波（RED UNBLOCKABLE）
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wv = this.waves[i];
      wv.x += wv.vx * dt;
      wv.life += dt;
      if (Math.floor(wv.life) % 3 === 0) {
        Effects.spawnParticles(wv.x, gy - 4, '#55ff88', 4, 2.6, 2, -0.06);
      }
      if (!wv.hitPlayer && Math.abs(player.x - wv.x) < wv.w * 0.5 && player.y > gy - wv.h) {
        wv.hitPlayer = true;
        player.receiveAttack(wv.dmg, wv.vx >= 0 ? 1 : -1, wv.x, gy - 14, false, this);
      }
      if (wv.x < -36 || wv.x > ww + 36 || wv.life > 150) {
        this.waves.splice(i, 1);
      }
    }

    // 5. 星辰禁域・空間花牢破砕（ASTRAL RIFT / RED UNBLOCKABLE）
    for (let i = this.rifts.length - 1; i >= 0; i--) {
      const rf = this.rifts[i];
      rf.timer += dt;
      rf.rot += 0.06 * dt;
      if (rf.timer >= rf.warnDur && rf.timer < rf.warnDur + rf.activeDur) {
        if (rf.timer - dt < rf.warnDur) {
          Sound.bossSlam();
          Sound.magicCast();
          Effects.shakeMag = Math.max(Effects.shakeMag, 5.2);
          Effects.addShockwave(rf.x, rf.y, '#ff4488', rf.r + 22, 3);
          Effects.spawnParticles(rf.x, rf.y, '#ff77aa', 22, 4.6, 2.5, -0.04);
          for (let k = 0; k < 6; k++) {
            Effects.addSparkLine(rf.x, rf.y, (k * Math.PI) / 3 + rf.rot, rf.r * 0.9, '#ffffff');
          }
        }
        if (
          !rf.hitPlayer &&
          Math.abs(player.x - rf.x) < rf.r * 0.85 &&
          player.y > gy - rf.r * 1.65 &&
          player.y <= gy + 8
        ) {
          rf.hitPlayer = true;
          const knockDir = player.x >= rf.x ? 1 : -1;
          player.receiveAttack(rf.dmg, knockDir, rf.x, rf.y, false, this);
        }
      }
      if (rf.timer >= rf.warnDur + rf.activeDur) {
        this.rifts.splice(i, 1);
      }
    }

    // 6. 星辰流星（斜め降下メテオ：赤回避／黄パリィ反射）
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.timer += dt;
      if (m.timer < m.warnDur) {
        m.x = m.sx;
        m.y = m.sy;
      } else if (m.timer < m.warnDur + m.fallDur) {
        const p = clamp((m.timer - m.warnDur) / m.fallDur, 0, 1);
        m.x = lerp(m.sx, m.tx, p);
        m.y = lerp(m.sy, m.ty, p);
        m.trail.push({ x: m.x, y: m.y });
        if (m.trail.length > 8) m.trail.shift();

        if (m.parryable && !m.reflected && !m.hitPlayer && p > 0.55) {
          if (Math.hypot(player.x - m.x, player.y - 12 - m.y) <= m.r * 0.92) {
            player.receiveAttack(m.dmg, player.x >= m.tx ? 1 : -1, m.x, m.y, true, this, () => {
              m.reflected = true;
              const bx = this.phase === 2 ? this.astral.x : this.x;
              const by = this.phase === 2 ? this.astral.y : this.y;
              Sound.magicCast();
              Effects.addShockwave(m.x, m.y, '#66ffff', 72, 3);
              Effects.addShockwave(bx, by, '#66ffff', 84, 3);
              Effects.spawnFloatingText(m.x, m.y - 28, 'STAR COUNTER 220!!', '#66ffff', 24);
              this.onHit(220, bx, by, true, '星辰反撃 220!!', this.phase === 2 ? 'ASTRAL' : undefined);
              this.addPosture(38);
            });
            if (!m.reflected) m.hitPlayer = true;
          }
        }
      } else if (m.timer < m.warnDur + m.fallDur + m.burstDur) {
        m.x = m.tx;
        m.y = m.ty;
        if (m.timer - dt < m.warnDur + m.fallDur && !m.reflected) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, m.parryable ? 5.5 : 4.0);
          Effects.addShockwave(m.tx, gy - 4, m.parryable ? '#ffe055' : '#ff4466', m.r + 18, 3);
          Effects.spawnParticles(m.tx, gy - 6, m.parryable ? '#ffe877' : '#ff88aa', 16, 4.0, 2.2, -0.06);
        }
        if (!m.hitPlayer && !m.reflected && m.timer < m.warnDur + m.fallDur + 8) {
          if (Math.abs(player.x - m.tx) < m.r && player.y > gy - m.r * 1.45 && player.y <= gy + 8) {
            player.receiveAttack(m.dmg, player.x >= m.tx ? 1 : -1, m.tx, gy - 14, m.parryable, this, () => {
              m.reflected = true;
              const bx = this.phase === 2 ? this.astral.x : this.x;
              const by = this.phase === 2 ? this.astral.y : this.y;
              Sound.magicCast();
              Effects.addShockwave(m.tx, gy - 14, '#66ffff', 72, 3);
              Effects.addShockwave(bx, by, '#66ffff', 84, 3);
              Effects.spawnFloatingText(m.tx, gy - 32, 'STAR COUNTER 220!!', '#66ffff', 24);
              this.onHit(220, bx, by, true, '星辰反撃 220!!', this.phase === 2 ? 'ASTRAL' : undefined);
              this.addPosture(38);
            });
            if (!m.reflected) m.hitPlayer = true;
          }
        }
      }
      if (m.timer >= m.warnDur + m.fallDur + m.burstDur) {
        this.meteors.splice(i, 1);
      }
    }

    // 7. 万華花雷・浮遊ルーン機雷（空間設置・時限開花爆破）
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mn = this.mines[i];
      mn.timer += dt;
      mn.rot += (mn.timer < mn.deployDur + mn.warnDur ? 0.05 : 0.14) * dt;
      const blastStart = mn.deployDur + mn.warnDur;
      if (mn.timer >= blastStart && mn.timer < blastStart + mn.activeDur) {
        if (mn.timer - dt < blastStart) {
          Sound.magicCast();
          Effects.addShockwave(mn.x, mn.y, mn.parryable ? '#ffe055' : '#ff4488', mn.r + 16, 3);
          Effects.spawnParticles(mn.x, mn.y, mn.parryable ? '#ffe877' : '#ff88bb', 14, 3.8, 2.2);
        }
        if (!mn.hitPlayer && !mn.reflected && mn.timer < blastStart + 9) {
          if (Math.hypot(player.x - mn.x, player.y - 12 - mn.y) <= mn.r + 6) {
            player.receiveAttack(mn.dmg, player.x >= mn.x ? 1 : -1, mn.x, mn.y, mn.parryable, this, () => {
              mn.reflected = true;
              const bx = this.phase === 2 ? this.astral.x : this.x;
              const by = this.phase === 2 ? this.astral.y : this.y;
              Sound.magicCast();
              Effects.addShockwave(bx, by, '#66ffff', 72, 3);
              Effects.spawnFloatingText(mn.x, mn.y - 26, 'BLOOM PARRY 150!!', '#66ffff', 22);
              this.onHit(150, bx, by, true, '花雷反撃 150!!', this.phase === 2 ? 'ASTRAL' : undefined);
              this.addPosture(28);
            });
            if (!mn.reflected) mn.hitPlayer = true;
          }
        }
      }
      if (mn.timer >= blastStart + mn.activeDur) {
        this.mines.splice(i, 1);
      }
    }
  },

  chooseP1Pattern(player: PlayerInterface): P1Attack {
    const dist = Math.abs(player.x - this.x);
    const unlockedMid = this.hp <= this.maxHp * 0.82;
    const basePool: P1Attack[] =
      dist < 150
        ? [
            'DUAL_VINE_WHIP',
            'VINE_SPEAR_FLURRY',
            'FLOWER_SIGIL_BLOOM',
            'PETAL_VORTEX_SLASH',
            'ARCANE_ORB_VOLLEY',
            'ORBITAL_BIT_SALVO',
            'LOTUS_MINE_FIELD',
          ]
        : [
            'ARCANE_ORB_VOLLEY',
            'ORBITAL_BIT_SALVO',
            'LOTUS_MINE_FIELD',
            'VINE_SPEAR_FLURRY',
            'ROOT_PILLAR_CASCADE',
            'ASTRAL_CROSS_PRISM',
            'FLOWER_SIGIL_BLOOM',
          ];
    const pool: P1Attack[] = unlockedMid
      ? [...basePool, 'SKYROOT_METEOR_SLAM', 'ASTRAL_RUNE_PRISON']
      : basePool;
    const filtered = pool.filter((p) => !this.lastPatterns.includes(p));
    const pickFrom = filtered.length > 0 ? filtered : pool;
    const chosen = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    this.lastPatterns.push(chosen);
    if (this.lastPatterns.length > 3) this.lastPatterns.shift();
    return chosen;
  },

  chooseP2Pattern(): P2Attack {
    const pool: P2Attack[] = [
      'P2_WHIP_AND_ORB',
      'P2_SIGIL_AND_LANCE',
      'P2_RESONANCE_BARRAGE',
      'P2_THORN_AND_SWEEP',
      'P2_KALEIDOSCOPE_FINALE',
      'P2_SPIRAL_ORB_AND_WAVE',
      'P2_BIT_PRISM_CROSSFIRE',
      'P2_TWIN_VORTEX_CONVERGENCE',
    ];
    const filtered = pool.filter((p) => !this.lastPatterns.includes(p));
    const pickFrom = filtered.length > 0 ? filtered : pool;
    const chosen = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    this.lastPatterns.push(chosen);
    if (this.lastPatterns.length > 3) this.lastPatterns.shift();
    return chosen;
  },

  startAttackState(pat: P1Attack | P2Attack) {
    this.currentPattern = pat;
    this.state = 'ATTACK';
    this.stateTimer = 0;
    this.patternStep = 0;
    this.comboHitsLeft = 0;
    this.vortexActive = false;
    this.bitMode = 'ORBIT';
    this.bitRecoil = [0, 0, 0, 0, 0, 0];
    this.prisonWaveActive = false;
    this.prisonPullProg = 0;
    this.rootStabs = [];
    this.flurryLocks = [];
    for (const b of this.bits) b.telegraph = 'NONE';
    for (const limb of this.tentacles) {
      limb.telegraph = 'NONE';
      limb.active = false;
    }
    for (const limb of this.flora.tentacles) {
      limb.telegraph = 'NONE';
      limb.active = false;
    }
  },

  update(dt: number, player: PlayerInterface) {
    const gy = GY();
    const ww = WW();

    // 戦闘中に万が一 MOVIE ステートが残っていれば即座に IDLE へ復帰する安全ガード
    if (this.state === 'MOVIE') {
      this.state = 'IDLE';
      this.stateTimer = 0;
      this.introSigilProg = 0;
      this.introRiftProg = 0;
    }

    this.delayedHp = lerp(this.delayedHp, this.hp, 0.08 * dt);
    this.hoverPhase += 0.055 * dt;
    this.ringAngle += (this.phase === 2 ? 0.044 : 0.03) * dt;
    this.astral.ringAngle += 0.05 * dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.flora.hitFlash > 0) this.flora.hitFlash = Math.max(0, this.flora.hitFlash - dt);
    if (this.astral.hitFlash > 0) this.astral.hitFlash = Math.max(0, this.astral.hitFlash - dt);
    if (this.astral.orbFlash > 0) this.astral.orbFlash = Math.max(0, this.astral.orbFlash - dt);
    if (this.hurtSquash > 0) this.hurtSquash = Math.max(0, this.hurtSquash - 0.04 * dt);
    if (this.flora.hurtSquash > 0) this.flora.hurtSquash = Math.max(0, this.flora.hurtSquash - 0.04 * dt);
    if (this.castBurst > 0) this.castBurst = Math.max(0, this.castBurst - dt);
    if (this.pulseAnim > 0) this.pulseAnim = Math.max(0, this.pulseAnim - dt);

    if (this.state === 'DEAD') {
      this.deathTimer += dt;
      if (this.phase === 1) {
        this.y = lerp(this.y, gy - 32, 0.06 * dt);
        this.petalOpen = lerp(this.petalOpen, 0, 0.05 * dt);
        if (Math.floor(this.deathTimer) % 6 === 0 && this.deathTimer < 110) {
          Effects.spawnParticles(this.x + (Math.random() - 0.5) * 60, this.y, '#66ffbb', 8, 2.8, 2.2, -0.04);
        }
      } else {
        this.flora.y = lerp(this.flora.y, gy - 26, 0.06 * dt);
        this.astral.y = lerp(this.astral.y, gy - 32, 0.05 * dt);
        this.astral.x = lerp(this.astral.x, this.flora.x, 0.03 * dt);
        if (Math.floor(this.deathTimer) % 5 === 0 && this.deathTimer < 110) {
          Effects.spawnParticles(this.flora.x + (Math.random() - 0.5) * 48, this.flora.y, '#55ffaa', 6, 2.8, 2, -0.05);
          Effects.spawnParticles(this.astral.x + (Math.random() - 0.5) * 38, this.astral.y, '#66eeff', 6, 2.8, 2, -0.05);
        }
      }
      if (Math.floor(this.deathTimer) === 98) {
        Sound.bossSlam();
        Effects.triggerFlash(0.45, '#bbffee');
        const cx = this.phase === 2 ? this.flora.x : this.x;
        Effects.addShockwave(cx, gy - 30, '#88ffdd', 180, 4);
      }
      this.updateTentaclesIdle(
        this.phase === 2 ? this.flora.x : this.x,
        this.phase === 2 ? this.flora.y : this.y,
        this.phase === 2 ? this.flora.tentacles : this.tentacles,
        dt,
        0.5
      );
      return;
    }

    if (this.state === 'SPLITTING') {
      this.stateTimer = (this.stateTimer ?? 0) + dt;
      const t = this.stateTimer;
      this.splitAnimProg = clamp(t / 120, 0, 1);

      if (t < 40) {
        this.petalOpen = lerp(this.petalOpen, 0.08, 0.14 * dt);
        this.x += Math.sin(t * 1.4) * 1.8;
        if (Math.floor(t) % 5 === 0) {
          Effects.spawnParticles(this.x, this.y, '#55ffee', 8, 3.4, 2.2);
        }
      } else if (t < 86) {
        if (t - dt < 40) {
          Sound.magicCast();
          Sound.bossSlam();
          Effects.triggerFlash(0.45, '#88ffff');
          Effects.addShockwave(this.x, this.y, '#44ddff', 175, 4);
        }
        const p = easeOut((t - 40) / 46);
        const fDestX = clamp(this.x - 75, 120, ww - 160);
        const aDestX = clamp(this.x + 88, 160, ww - 120);
        this.flora.x = lerp(this.x, fDestX, p);
        this.flora.y = lerp(this.y + 10, gy - 54, p);
        this.astral.x = lerp(this.x, aDestX, p);
        this.astral.y = lerp(this.y - 10, gy - 126, p);
      } else {
        if (t - dt < 86) {
          Sound.eyeFlash();
          Effects.addShockwave(this.astral.x, this.astral.y, '#66eeff', 110, 3);
          Effects.addShockwave(this.flora.x, this.flora.y, '#55ff99', 110, 3);
        }
        this.flora.y = gy - 54 + Math.sin(this.hoverPhase) * 4;
        this.astral.y = gy - 126 + Math.cos(this.hoverPhase) * 5;
      }

      this.updateTentaclesIdle(this.flora.x, this.flora.y, this.flora.tentacles, dt, 1.05);
      if (t >= 124) {
        this.state = 'IDLE';
        this.stateTimer = 14;
      }
      return;
    }

    if (this.state === 'STAGGER') {
      this.stateTimer = (this.stateTimer ?? 0) - dt;
      if (this.phase === 1) {
        this.y = lerp(this.y, gy - 38, 0.14 * dt);
        this.petalOpen = 1.0;
        this.updateTentaclesIdle(this.x, this.y, this.tentacles, dt, 1.25);
        this.updateBits(dt);
      } else {
        this.flora.y = lerp(this.flora.y, gy - 36, 0.14 * dt);
        this.astral.y = lerp(this.astral.y, gy - 48, 0.12 * dt);
        this.astral.x = lerp(this.astral.x, clamp(this.flora.x + 56, 80, ww - 80), 0.08 * dt);
        this.updateTentaclesIdle(this.flora.x, this.flora.y, this.flora.tentacles, dt, 1.2);
      }

      if (this.fatalResetTimer > 0) {
        this.fatalResetTimer -= dt;
        if (this.fatalResetTimer <= 0) {
          this.triggerPetalResetPulse(player);
        }
      } else if ((this.stateTimer ?? 0) <= 0) {
        this.triggerPetalResetPulse(player);
      }
      this.updateProjectiles(dt, player);
      return;
    }

    this.updateProjectiles(dt, player);

    if (this.phase === 1) {
      this.updatePhase1(dt, player);
    } else {
      this.updatePhase2(dt, player);
    }
  },

  triggerPetalResetPulse(player: PlayerInterface) {
    const cx = this.phase === 2 ? this.flora.x : this.x;
    const cy = this.phase === 2 ? this.flora.y : this.y;
    this.pulseAnim = 24;
    this._fatalTaken = false;
    this._posture = 0;
    this.coreExposed = false;
    Sound.magicCast();
    Effects.addShockwave(cx, cy, '#66ffdd', 135, 3);
    Effects.spawnParticles(cx, cy, '#aaffee', 28, 4.6, 2.2, -0.04);
    Effects.spawnFloatingText(cx, cy - 36, '星辰復帰・態勢リセット', '#77ffdd', 20);

    if (Math.abs(player.x - cx) < 80) {
      const dir = player.x >= cx ? 1 : -1;
      player.vx = dir * 3.8;
    }

    if (this.phase === 1) {
      this.y = GY() - 102;
    } else {
      this.flora.y = GY() - 56;
      this.astral.y = GY() - 126;
    }
    this.state = 'RECOVER';
    this.stateTimer = 26;
  },

  updatePhase1(dt: number, player: PlayerInterface) {
    const gy = GY();
    const ww = WW();
    this.stateTimer = (this.stateTimer ?? 0) + dt;
    const t = this.stateTimer;
    const lateP1 = this.hp <= this.maxHp * 0.82;

    if (this.state === 'IDLE') {
      this.coreExposed = false;
      this.bitMode = 'ORBIT';
      this.prisonWaveActive = false;
      this.petalOpen = lerp(this.petalOpen, 0.38, 0.1 * dt);
      this.y = lerp(this.y, gy - 102 + Math.sin(this.hoverPhase) * 6, 0.08 * dt);
      if (t >= (lateP1 ? 16 : 22)) {
        this.state = 'MOVE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'MOVE') {
      this.coreExposed = false;
      this.bitMode = 'ORBIT';
      this.petalOpen = lerp(this.petalOpen, 0.44, 0.1 * dt);
      const desiredOffset = player.x < this.x ? 165 : -165;
      const tx = clamp(player.x + desiredOffset, 95, ww - 95);
      const ty = gy - 98 + Math.sin(this.hoverPhase) * 6;
      this.x = lerp(this.x, tx, 0.056 * dt);
      this.y = lerp(this.y, ty, 0.078 * dt);
      if (t >= (lateP1 ? 24 : 30) || Math.abs(this.x - tx) < 18) {
        const pat = this.chooseP1Pattern(player);
        this.startAttackState(pat);
      }
    } else if (this.state === 'RECOVER') {
      const armorBroken = this.partBreaker.isBroken('PETAL_ARMOR');
      this.coreExposed = true;
      this.bitMode = 'ORBIT';
      this.prisonWaveActive = false;
      this.petalOpen = lerp(this.petalOpen, armorBroken ? 0.92 : 0.72, 0.12 * dt);
      this.y = lerp(this.y, gy - 82 + Math.sin(this.hoverPhase) * 4, 0.08 * dt);
      if (t >= (armorBroken ? (lateP1 ? 38 : 44) : lateP1 ? 28 : 34)) {
        this.coreExposed = false;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'ATTACK') {
      const armorBroken = this.partBreaker.isBroken('PETAL_ARMOR');
      switch (this.currentPattern as P1Attack) {
        case 'DUAL_VINE_WHIP': {
          // 1. 双蔓大凪ぎ払い（黄→黄）
          const dir = player.x >= this.x ? 1 : -1;
          if (t < 34) {
            this.x = lerp(this.x, clamp(player.x - dir * 96, 95, ww - 95), 0.08 * dt);
            this.y = lerp(this.y, gy - 78, 0.1 * dt);
            for (const limb of [this.tentacles[0], this.tentacles[2]]) {
              limb.active = true;
              limb.telegraph = 'YELLOW';
              limb.telegraphProg = t / 34;
              limb.tipX = lerp(limb.tipX, this.x - dir * 74, 0.22 * dt);
              limb.tipY = lerp(limb.tipY, gy - 92, 0.22 * dt);
            }
            if (this.patternStep === 0) {
              this.patternStep = 1;
              this.comboHitsLeft = 2;
              Sound.bossWarn(false);
            }
          } else if (t < 52) {
            const p = easeOut((t - 34) / 14);
            for (const limb of [this.tentacles[0], this.tentacles[2]]) {
              limb.telegraph = 'NONE';
              limb.tipX = lerp(this.x - dir * 70, this.x + dir * 138, p);
              limb.tipY = lerp(gy - 90, gy - 16, p);
            }
            if (this.patternStep === 1 && t >= 38) {
              this.patternStep = 2;
              Sound.swordSwing();
              Effects.shakeMag = Math.max(Effects.shakeMag, 4.2);
              this.addWhipRibbon(this.x - dir * 32, gy - 72, this.x + dir * 132, gy - 16, '#55ffbb');
              Effects.addSlash(this.x + dir * 60, gy - 38, dir > 0 ? 0.15 : Math.PI - 0.15, 78, 2.4, '#66ffbb', true);
              Effects.addShockwave(this.x + dir * 92, gy - 12, '#66ffbb', 54, 2);
              Effects.spawnParticles(this.x + dir * 88, gy - 16, '#88ffdd', 16, 4.0, 2.2);
              if (Math.abs(player.x - (this.x + dir * 56)) < 78 && player.y > gy - 64) {
                player.receiveAttack(20, dir, this.tentacles[0].tipX, gy - 26, true, this);
              }
            }
          } else if (t < 72) {
            this.tentacles[0].active = false;
            this.tentacles[2].active = false;
            for (const limb2 of [this.tentacles[1], this.tentacles[3]]) {
              limb2.active = true;
              limb2.telegraph = 'YELLOW';
              limb2.telegraphProg = (t - 52) / 20;
              limb2.tipX = lerp(limb2.tipX, this.x - dir * 68, 0.24 * dt);
              limb2.tipY = lerp(limb2.tipY, gy - 102, 0.24 * dt);
            }
            if (this.patternStep === 2) {
              this.patternStep = 3;
              Sound.bossWarn(false);
            }
          } else if (t < 92) {
            const p = easeOut((t - 72) / 14);
            for (const limb2 of [this.tentacles[1], this.tentacles[3]]) {
              limb2.telegraph = 'NONE';
              limb2.tipX = lerp(this.x - dir * 64, this.x + dir * 150, p);
              limb2.tipY = lerp(gy - 96, gy - 14, p);
            }
            if (this.patternStep === 3 && t >= 76) {
              this.patternStep = 4;
              Sound.swordSwing();
              Effects.shakeMag = Math.max(Effects.shakeMag, 5.2);
              this.addWhipRibbon(this.x - dir * 24, gy - 80, this.x + dir * 144, gy - 14, '#ffe066');
              Effects.addSlash(this.x + dir * 68, gy - 40, dir > 0 ? -0.1 : Math.PI + 0.1, 88, 2.6, '#ffe066', true);
              Effects.addShockwave(this.x + dir * 105, gy - 12, '#ffe066', 68, 3);
              Effects.spawnParticles(this.x + dir * 102, gy - 14, '#ffe066', 20, 4.4, 2.4);
              if (Math.abs(player.x - (this.x + dir * 66)) < 84 && player.y > gy - 68) {
                player.receiveAttack(24, dir, this.tentacles[1].tipX, gy - 28, true, this);
              }
            }
          } else {
            this.tentacles[1].active = false;
            this.tentacles[3].active = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'ARCANE_ORB_VOLLEY': {
          // 2. コメット魔導弾・4連射（黄×4・反射可）
          this.coreExposed = true;
          this.petalOpen = lerp(this.petalOpen, 1.0, 0.16 * dt);
          this.y = lerp(this.y, gy - 110 + Math.sin(this.hoverPhase) * 4, 0.08 * dt);
          const fireTimes = [24, 46, 68, 90];
          if (this.patternStep < fireTimes.length && t >= fireTimes[this.patternStep]) {
            const idx = this.patternStep;
            this.patternStep++;
            this.castBurst = 14;
            const sx = this.x + Math.cos(idx * 1.5) * 28;
            const sy = this.y + Math.sin(idx * 1.5) * 18;
            this.spawnReflectableOrb(sx, sy, player.x, player.y - 14, armorBroken ? 2.9 : 3.2, 22, idx === 3);
          }
          if (t >= 114) {
            this.coreExposed = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'FLOWER_SIGIL_BLOOM': {
          // 3. 聖花魔導陣・4連蓮華光柱（赤・広い柱間・長めの溜め・4本同時噴出）
          if (t < 16) {
            this.petalOpen = lerp(this.petalOpen, 0.12, 0.18 * dt);
            this.y = lerp(this.y, gy - 110, 0.12 * dt);
            for (const limb of this.tentacles) {
              limb.active = true;
              limb.telegraph = 'RED';
              limb.telegraphProg = t / 16;
              limb.tipX = lerp(limb.tipX, this.x + limb.side * (28 + limb.tier * 14), 0.22 * dt);
              limb.tipY = lerp(limb.tipY, this.y - 52, 0.22 * dt);
            }
          } else {
            this.petalOpen = lerp(this.petalOpen, 1.06, 0.16 * dt);
            this.y = lerp(this.y, gy - 128, 0.08 * dt);
            this.ringAngle += 0.05 * dt;
            for (const limb of this.tentacles) {
              limb.telegraph = 'NONE';
              limb.active = t < 30;
              if (t < 30) {
                limb.tipX = lerp(limb.tipX, this.x + limb.side * (72 + limb.tier * 12), 0.22 * dt);
                limb.tipY = lerp(limb.tipY, this.y + 18, 0.22 * dt);
              }
            }
          }
          if (this.patternStep === 0 && t >= 16) {
            this.patternStep = 1;
            this.castBurst = 16;
            Sound.bossWarn(true);
            Sound.magicCast();
            Effects.addShockwave(this.x, this.y, '#ff4466', 84, 3);
            const baseX = clamp(player.x, 245, ww - 245);
            const offsets = [-195, -65, 65, 195];
            for (let k = 0; k < offsets.length; k++) {
              this.sigils.push({
                x: clamp(baseX + offsets[k], 48, ww - 48),
                y: gy,
                w: 54,
                h: 135,
                timer: 0,
                warnDur: 68,
                activeDur: 22,
                dmg: 26,
                hitPlayer: false,
                isThorn: false,
              });
            }
          }
          if (t >= 112) {
            for (const limb of this.tentacles) limb.active = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'VINE_SPEAR_FLURRY': {
          // 4. 6蔓棘槍・6連散開突き（プレイヤー位置を常に追いながら周囲へ散らし、別方向へ逃げても追従エイム）
          const dir = player.x >= this.x ? 1 : -1;
          if (t < 30) {
            this.x = lerp(this.x, clamp(player.x - dir * 120, 95, ww - 95), 0.1 * dt);
            this.y = lerp(this.y, gy - 76, 0.12 * dt);
            this.flurryBaseX = t < 2 ? clamp(player.x, 55, ww - 55) : lerp(this.flurryBaseX, clamp(player.x, 55, ww - 55), 0.25 * dt);
            if (this.patternStep === 0) {
              this.patternStep = 1;
              this.comboHitsLeft = 6;
              Sound.bossWarn(false);
            }
            for (const limb of this.tentacles) {
              limb.telegraph = 'YELLOW';
              limb.telegraphProg = t / 30;
            }
          } else {
            this.flurryBaseX = lerp(this.flurryBaseX, clamp(player.x, 55, ww - 55), 0.18 * dt);
            if (Math.abs(player.x - this.x) > 155) {
              this.x = lerp(this.x, clamp(player.x - dir * 125, 85, ww - 85), 0.06 * dt);
            }
            const beats = [30, 44, 58, 72, 86, 100];
            // [0,3,5]: 追従立ち位置貫通 / [1]: 手前狩り / [2]: ジャンプ狩り / [4]: 奥側狩り
            const targetConfigs = [
              { dx: 26, y: gy - 10 },
              { dx: -44, y: gy - 14 },
              { dx: 36, y: gy - 48 },
              { dx: 22, y: gy - 12 },
              { dx: 76, y: gy - 46 },
              { dx: 28, y: gy - 11 },
            ];
            for (let b = 0; b < 6; b++) {
              const bt = beats[b];
              const limb = this.tentacles[b];
              const cfg = targetConfigs[b];
              if (t >= bt && !this.flurryLocks[b]) {
                const trackedX = lerp(this.flurryBaseX, clamp(player.x, 48, ww - 48), 0.45);
                this.flurryLocks[b] = {
                  x: clamp(trackedX + cfg.dx * dir, 30, ww - 30),
                  y: cfg.y,
                  dir,
                };
              }
              const lock = this.flurryLocks[b];
              if (lock && t >= bt && t < bt + 14) {
                limb.active = true;
                limb.telegraph = 'NONE';
                limb.anchorX = this.x + limb.side * 22;
                limb.anchorY = this.y + (limb.tier === 0 ? 16 : limb.tier === 1 ? 0 : -16);
                const p = easeOut((t - bt) / 6);
                limb.tipX = lerp(limb.anchorX + lock.dir * 16, lock.x, p);
                limb.tipY = lerp(limb.anchorY, lock.y, p);
                if (this.patternStep === b + 1 && t >= bt + 6) {
                  this.patternStep = b + 2;
                  Sound.slash(3);
                  this.addWhipRibbon(limb.anchorX, limb.anchorY, limb.tipX, limb.tipY, '#ffe055');
                  Effects.addShockwave(lock.x, lock.y, '#ffe055', 40, 2);
                  Effects.addSparkLine(lock.x, lock.y, lock.dir > 0 ? 0 : Math.PI, 40, '#ffe055');
                  if (pointToSeg(player.x, player.y - 12, limb.anchorX, limb.anchorY, limb.tipX, limb.tipY) < 22) {
                    player.receiveAttack(14, lock.dir, lock.x, lock.y, true, this);
                  }
                }
              } else if (t >= bt + 14) {
                limb.active = false;
              }
            }
            if (t >= 122) {
              this.state = 'RECOVER';
              this.stateTimer = 0;
            }
          }
          break;
        }

        case 'PETAL_VORTEX_SLASH': {
          // 5. 黄金花弁旋風（赤）＆ 大開花ノヴァ斬撃（黄・パリィ可）
          const dir = player.x >= this.x ? 1 : -1;
          if (t < 46) {
            this.vortexActive = true;
            this.vortexR = lerp(this.vortexR, 68, 0.14 * dt);
            this.x = lerp(this.x, clamp(player.x - dir * 56, 84, ww - 84), 0.07 * dt);
            this.y = lerp(this.y, gy - 68, 0.1 * dt);
            if (Math.floor(t) % 6 === 0) {
              Effects.spawnParticles(this.x + (Math.random() - 0.5) * 90, this.y + (Math.random() - 0.5) * 60, '#ff6644', 3, 2.8, 2);
            }
            if (Math.floor(t) % 12 === 0 && t > 14 && Math.hypot(player.x - this.x, player.y - 12 - this.y) < 62) {
              player.receiveAttack(20, dir, this.x, this.y, false, this);
            }
            if (this.patternStep === 0) {
              this.patternStep = 1;
              Sound.bossWarn(true);
            }
          } else if (t < 72) {
            this.vortexActive = false;
            this.coreExposed = true;
            this.petalOpen = 1.08;
            if (this.patternStep === 1) {
              this.patternStep = 2;
              Sound.bossWarn(false);
            }
          } else if (t < 90) {
            if (this.patternStep === 2) {
              this.patternStep = 3;
              Sound.swordSwing();
              Sound.bossSlam();
              Effects.shakeMag = Math.max(Effects.shakeMag, 6.5);
              Effects.addShockwave(this.x, this.y, '#ffe055', 135, 4);
              Effects.addSlash(this.x, this.y, 0, 108, Math.PI * 1.95, '#66ffbb', true);
              Effects.spawnHeavyImpact(this.x, this.y, dir, '#ffe055');
              if (Math.hypot(player.x - this.x, player.y - 14 - this.y) < 104) {
                player.receiveAttack(26, dir, this.x, this.y, true, this);
              }
            }
          } else {
            this.coreExposed = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'ROOT_PILLAR_CASCADE': {
          // 6. 追尾・地底根撃4連棘柱（蔓を1本ずつ順番に地面へ突き刺し、刺さった瞬間に棘柱が噴出）
          this.y = lerp(this.y, gy - 94, 0.1 * dt);
          const warnAt = [10, 34, 58, 82];
          const warnDur = 32;
          const stabStartOff = 25;
          const activeEndOff = 46;

          for (let k = 0; k < 4; k++) {
            const limb = this.tentacles[k];
            if (t >= warnAt[k] && this.rootStabs.length === k) {
              const targetX = clamp(player.x, 44, ww - 44);
              const baseOff = limb.side * (limb.tier === 0 ? 48 : 74);
              const groundX = clamp(lerp(this.x + baseOff, targetX, 0.28), 44, ww - 44);
              this.rootStabs.push({ targetX, groundX, impacted: false });
              Sound.bossWarn(true);
              this.sigils.push({
                x: targetX,
                y: gy,
                w: 46,
                h: 124,
                timer: 0,
                warnDur,
                activeDur: 22,
                dmg: 24,
                hitPlayer: false,
                isThorn: true,
              });
            }

            if (k < this.rootStabs.length) {
              const stab = this.rootStabs[k];
              const localT = t - warnAt[k];
              const coilX = lerp(this.x + limb.side * 42, stab.groundX, 0.35);
              if (localT < stabStartOff) {
                limb.active = true;
                limb.telegraph = 'RED';
                limb.telegraphProg = clamp(localT / warnDur, 0, 1);
                limb.tipX = lerp(limb.tipX, coilX, 0.24 * dt);
                limb.tipY = lerp(limb.tipY, this.y - 44, 0.24 * dt);
              } else if (localT < warnDur) {
                const p = easeOut((localT - stabStartOff) / (warnDur - stabStartOff));
                limb.active = true;
                limb.telegraph = 'NONE';
                limb.tipX = lerp(coilX, stab.groundX, p);
                limb.tipY = lerp(this.y - 44, gy + 4, p);
              } else if (localT < activeEndOff) {
                limb.active = true;
                limb.telegraph = 'NONE';
                limb.tipX = stab.groundX;
                limb.tipY = gy + 4;
                if (!stab.impacted) {
                  stab.impacted = true;
                  Effects.addShockwave(stab.groundX, gy - 2, '#66ff99', 46, 2);
                  Effects.spawnParticles(stab.groundX, gy - 4, '#66ff99', 12, 3.6, 2.2, -0.06);
                }
              } else {
                limb.active = false;
                limb.telegraph = 'NONE';
              }
            }
          }

          if (t >= 134) {
            for (let i = 0; i < 4; i++) {
              this.tentacles[i].active = false;
              this.tentacles[i].telegraph = 'NONE';
            }
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'ASTRAL_CROSS_PRISM': {
          // 7. 花弁ビット展開・交差プリズムレーザー（2枚の浮遊花弁ビットが左右上空へ展開して発射！）
          this.coreExposed = true;
          this.petalOpen = 1.0;
          this.bitMode = 'PRISM_MOUNT';
          this.y = lerp(this.y, gy - 134, 0.08 * dt);

          const lx = clamp(player.x - 155, 50, ww - 200);
          const rx = clamp(player.x + 155, 200, ww - 50);
          const sy = gy - 165;
          if (t < 24) {
            this.bits[0].targetX = lx;
            this.bits[0].targetY = sy;
            this.bits[0].telegraph = 'RED';
            this.bits[0].telegraphProg = t / 24;
            this.bits[1].targetX = rx;
            this.bits[1].targetY = sy;
            this.bits[1].telegraph = 'RED';
            this.bits[1].telegraphProg = t / 24;
          }
          if (this.patternStep === 0 && t >= 22) {
            this.patternStep = 1;
            Sound.bossWarn(true);
            this.bits[0].telegraph = 'NONE';
            this.bits[1].telegraph = 'NONE';
            Effects.addShockwave(this.bits[0].x, this.bits[0].y, '#ff4466', 44, 2);
            Effects.addShockwave(this.bits[1].x, this.bits[1].y, '#ff4466', 44, 2);
            const angL = Math.atan2(gy - this.bits[0].y, player.x - this.bits[0].x);
            const angR = Math.atan2(gy - this.bits[1].y, player.x - this.bits[1].x);
            this.beams.push(
              {
                x1: this.bits[0].x,
                y1: this.bits[0].y,
                x2: this.bits[0].x,
                y2: gy,
                startAngle: angL - 0.14,
                endAngle: angL + 0.18,
                length: 310,
                timer: 0,
                warnDur: 44,
                activeDur: 30,
                dmg: 30,
                hitCooldown: 0,
                bitIdx: 0,
              },
              {
                x1: this.bits[1].x,
                y1: this.bits[1].y,
                x2: this.bits[1].x,
                y2: gy,
                startAngle: angR + 0.14,
                endAngle: angR - 0.18,
                length: 310,
                timer: 0,
                warnDur: 44,
                activeDur: 30,
                dmg: 30,
                hitCooldown: 0,
                bitIdx: 1,
              }
            );
          }
          if (t >= 106) {
            this.coreExposed = false;
            this.bitMode = 'ORBIT';
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'ORBITAL_BIT_SALVO': {
          // 8. 星花ビット・星辰流星雨（6枚の花弁ビットが頭上天蓋へ展開し斜め降下メテオ5連＋最後の一撃は黄パリィ可！）
          this.coreExposed = true;
          this.bitMode = 'SALVO_ARC';
          this.ringAngle += 0.045 * dt;

          if (t < 24) {
            this.petalOpen = lerp(this.petalOpen, 0.1, 0.18 * dt);
            this.y = lerp(this.y, gy - 134, 0.1 * dt);
            for (const limb of this.tentacles) {
              limb.active = true;
              limb.tipX = lerp(limb.tipX, this.x + limb.side * (34 + limb.tier * 16), 0.2 * dt);
              limb.tipY = lerp(limb.tipY, this.y - 64, 0.2 * dt);
            }
            if (Math.floor(t) % 4 === 0) {
              Effects.spawnParticles(this.x + (Math.random() - 0.5) * 40, this.y - 20, '#ff88aa', 2, 2.5, 2, -0.09);
            }
          } else {
            this.petalOpen = lerp(this.petalOpen, 1.08, 0.14 * dt);
            this.y = lerp(this.y, gy - 124 + Math.sin(this.hoverPhase) * 4, 0.08 * dt);
            for (const limb of this.tentacles) {
              limb.active = t < 90;
              if (t < 90) {
                limb.tipX = lerp(limb.tipX, this.x + limb.side * (78 + limb.tier * 12), 0.16 * dt);
                limb.tipY = lerp(limb.tipY, this.y - 24 + limb.tier * 14, 0.16 * dt);
              }
            }
          }

          const centerX = clamp(player.x, 160, ww - 160);
          const centerY = gy - 44;
          const arcAngles = [-2.62, -2.22, -1.82, -1.32, -0.92, -0.52];
          for (let i = 0; i < 6; i++) {
            const rad = 148;
            this.bits[i].targetX = clamp(centerX + Math.cos(arcAngles[i]) * rad, 44, ww - 44);
            this.bits[i].targetY = clamp(centerY + Math.sin(arcAngles[i]) * rad, 24, gy - 126);
          }

          const beats = [24, 34, 44, 54, 64, 78];
          const fireOrder = [0, 5, 1, 4, 2, 3];
          const spreadOffsets = [0, -64, 64, -28, 28, 0];
          for (let k = 0; k < beats.length; k++) {
            const bit = this.bits[fireOrder[k]];
            const isParryFinal = k === 5;
            if (t >= beats[k] - 16 && t < beats[k]) {
              bit.telegraph = isParryFinal ? 'YELLOW' : 'RED';
              bit.telegraphProg = (t - (beats[k] - 16)) / 16;
            } else if (t >= beats[k]) {
              bit.telegraph = 'NONE';
            }
          }

          if (this.patternStep < beats.length && t >= beats[this.patternStep]) {
            const k = this.patternStep;
            const bitIdx = fireOrder[k];
            const bit = this.bits[bitIdx];
            const isParryFinal = k === 5;
            this.patternStep++;
            this.castBurst = 12;
            this.bitRecoil[bitIdx] = isParryFinal ? 13 : 9;
            Sound.bossWarn(!isParryFinal);
            Sound.magicCast();
            Effects.addShockwave(bit.x, bit.y, isParryFinal ? '#ffe055' : '#ff4477', isParryFinal ? 46 : 30, 2);
            const tx = clamp(player.x + spreadOffsets[k], 46, ww - 46);
            this.meteors.push({
              sx: bit.x,
              sy: bit.y,
              tx,
              ty: gy,
              x: bit.x,
              y: bit.y,
              timer: 0,
              warnDur: isParryFinal ? 36 : 34,
              fallDur: isParryFinal ? 12 : 11,
              burstDur: 16,
              r: isParryFinal ? 38 : 30,
              dmg: isParryFinal ? 26 : 24,
              parryable: isParryFinal,
              reflected: false,
              hitPlayer: false,
              trail: [],
            });
          }
          if (t >= 132) {
            this.coreExposed = false;
            this.bitMode = 'ORBIT';
            for (const b of this.bits) b.telegraph = 'NONE';
            for (const limb of this.tentacles) limb.active = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'SKYROOT_METEOR_SLAM': {
          // 9. 天昇巨根叩きつけ＆両側茨ウェーブ（HP82%以下解禁・6蔓収束ドリル急降下）
          if (t < 36) {
            if (t < 24) {
              this.slamTargetX = lerp(this.slamTargetX, clamp(player.x, 85, ww - 85), 0.16 * dt);
            }
            this.x = lerp(this.x, this.slamTargetX, 0.15 * dt);
            this.y = lerp(this.y, gy - 154, 0.16 * dt);
            this.petalOpen = lerp(this.petalOpen, 0.08, 0.16 * dt);
            for (let i = 0; i < 6; i++) {
              const limb = this.tentacles[i];
              limb.active = true;
              limb.telegraph = 'RED';
              limb.telegraphProg = t / 36;
              limb.tipX = this.x + Math.sin(t * 0.6 + i) * 14;
              limb.tipY = this.y + 48;
            }
            if (this.patternStep === 0) {
              this.patternStep = 1;
              Sound.bossWarn(true);
            }
          } else if (t < 52) {
            const p = easeOut((t - 36) / 9);
            this.y = lerp(gy - 154, gy - 42, p);
            for (let i = 0; i < 6; i++) {
              this.tentacles[i].telegraph = 'NONE';
              this.tentacles[i].tipX = this.x + (i % 2 === 0 ? -24 : 24) * (1 + i * 0.25);
              this.tentacles[i].tipY = gy - 2;
            }
            if (this.patternStep === 1 && t >= 45) {
              this.patternStep = 2;
              this.petalOpen = 1.05;
              Sound.bossSlam();
              Effects.shakeMag = Math.max(Effects.shakeMag, 8.5);
              Effects.spawnHeavyImpact(this.x, gy - 6, 1, '#ff4444');
              Effects.addShockwave(this.x, gy - 4, '#66ff99', 118, 4);
              if (Math.abs(player.x - this.x) < 56 && player.y > gy - 72) {
                player.receiveAttack(28, player.x >= this.x ? 1 : -1, this.x, gy - 26, false, this);
              }
              this.waves.push(
                { x: this.x - 22, vx: -4.6, w: 38, h: 36, dmg: 24, life: 0, hitPlayer: false },
                { x: this.x + 22, vx: 4.6, w: 38, h: 36, dmg: 24, life: 0, hitPlayer: false }
              );
            }
          } else {
            for (let i = 0; i < 6; i++) this.tentacles[i].active = false;
            this.y = lerp(this.y, gy - 96, 0.1 * dt);
            if (t >= 78) {
              this.state = 'RECOVER';
              this.stateTimer = 0;
            }
          }
          break;
        }

        case 'ASTRAL_RUNE_PRISON': {
          // 10. 星辰禁域・空間花牢 ＆ 万華鏡破砕（HP82%以下解禁・空間収束の構え→6蔓全開放で鏡界展開）
          this.coreExposed = true;
          this.y = lerp(this.y, gy - 122 + Math.sin(this.hoverPhase) * 4, 0.08 * dt);

          if (t < 48) {
            this.petalOpen = lerp(this.petalOpen, 0.3, 0.14 * dt);
            this.ringAngle += 0.055 * dt;
            this.prisonWaveActive = true;
            this.prisonPullProg = clamp(t / 44, 0, 1);
            if (this.patternStep === 0) {
              this.patternStep = 1;
              this.slamTargetX = clamp(player.x, 90, ww - 90);
              Sound.magicCast();
              Sound.bossWarn(false);
            }
            for (const limb of this.tentacles) {
              limb.active = true;
              limb.telegraph = 'YELLOW';
              limb.telegraphProg = clamp(t / 44, 0, 1);
              limb.tipX = lerp(limb.tipX, lerp(this.x + limb.side * 40, this.slamTargetX, 0.25), 0.18 * dt);
              limb.tipY = lerp(limb.tipY, this.y + 42, 0.18 * dt);
            }
            const dx = this.slamTargetX - player.x;
            if (Math.abs(dx) > 12 && Math.abs(dx) < 145) {
              player.x += Math.sign(dx) * 0.95 * dt;
            }
            if (this.patternStep === 1 && t >= 44) {
              this.patternStep = 2;
              this.prisonWaveActive = false;
              Sound.eyeFlash();
              Effects.addShockwave(this.slamTargetX, gy - 18, '#ffe055', 96, 3);
              Effects.spawnParticles(this.slamTargetX, gy - 16, '#ffe055', 18, 3.8, 2.2);
              if (Math.abs(player.x - this.slamTargetX) < 88 && player.y > gy - 82) {
                player.receiveAttack(20, player.x >= this.slamTargetX ? 1 : -1, this.slamTargetX, gy - 20, true, this, () => {
                  Sound.magicCast();
                  Effects.addShockwave(this.x, this.y, '#66ffff', 74, 3);
                  this.onHit(140, this.x, this.y, true, '空間反響 140!!');
                  this.addPosture(30);
                });
              }
            }
          } else {
            this.petalOpen = lerp(this.petalOpen, 1.12, 0.18 * dt);
            for (const limb of this.tentacles) {
              limb.telegraph = 'NONE';
              limb.active = t < 66;
              if (t < 66) {
                limb.tipX = lerp(limb.tipX, this.x + limb.side * (88 + limb.tier * 14), 0.22 * dt);
                limb.tipY = lerp(limb.tipY, this.y - 16 + limb.tier * 20, 0.22 * dt);
              }
            }
            if (this.patternStep === 2 && t >= 50) {
              this.patternStep = 3;
              this.castBurst = 16;
              Sound.bossWarn(true);
              Effects.addShockwave(this.x, this.y, '#ff55aa', 92, 3);
              Effects.addSlash(this.x, this.y, 0, 74, Math.PI * 1.9, '#ff77cc', true);
              const cx = this.slamTargetX;
              this.rifts.push(
                { x: cx, y: gy - 46, r: 52, timer: 0, warnDur: 40, activeDur: 18, dmg: 28, hitPlayer: false, rot: 0 },
                { x: clamp(cx - 108, 48, ww - 48), y: gy - 46, r: 52, timer: -16, warnDur: 40, activeDur: 18, dmg: 28, hitPlayer: false, rot: 0.4 },
                { x: clamp(cx + 108, 48, ww - 48), y: gy - 46, r: 52, timer: -16, warnDur: 40, activeDur: 18, dmg: 28, hitPlayer: false, rot: 0.8 }
              );
            }
            if (t >= 114) {
              this.coreExposed = false;
              this.prisonWaveActive = false;
              for (const limb of this.tentacles) limb.active = false;
              this.state = 'RECOVER';
              this.stateTimer = 0;
            }
          }
          break;
        }

        case 'LOTUS_MINE_FIELD': {
          // 11. 万華花雷・浮遊ルーン機雷陣（蕾収束→大開花モーションとともに結晶花雷を放出し時限爆発！）
          this.coreExposed = true;
          this.y = lerp(this.y, gy - 118 + Math.sin(this.hoverPhase) * 4, 0.08 * dt);

          if (t < 18) {
            this.petalOpen = lerp(this.petalOpen, 0.1, 0.2 * dt);
            for (const limb of this.tentacles) {
              limb.active = true;
              limb.telegraph = 'RED';
              limb.telegraphProg = t / 18;
              limb.tipX = lerp(limb.tipX, this.x + limb.side * 24, 0.25 * dt);
              limb.tipY = lerp(limb.tipY, this.y + (limb.tier - 1) * 14, 0.25 * dt);
            }
            if (Math.floor(t) % 3 === 0) {
              Effects.spawnParticles(this.x + (Math.random() - 0.5) * 28, this.y, '#ff6699', 2, 2.2, 2);
            }
          } else {
            this.petalOpen = lerp(this.petalOpen, 1.15, 0.18 * dt);
            this.ringAngle += 0.05 * dt;
            for (const limb of this.tentacles) {
              limb.telegraph = 'NONE';
              limb.active = t < 50;
              if (t < 50) {
                limb.tipX = lerp(limb.tipX, this.x + limb.side * (84 + limb.tier * 12), 0.2 * dt);
                limb.tipY = lerp(limb.tipY, this.y + (limb.tier - 1) * 24, 0.2 * dt);
              }
            }
          }

          if (this.patternStep === 0 && t >= 18) {
            this.patternStep = 1;
            this.castBurst = 16;
            Sound.magicCast();
            Sound.bossWarn(true);
            Effects.addShockwave(this.x, this.y, '#ff4488', 88, 3);
            Effects.addSlash(this.x, this.y, 0, 72, Math.PI * 1.9, '#ff6699', false);
            const cx = clamp(player.x, 128, ww - 128);
            const wave1 = [
              { x: cx - 108, y: gy - 20 },
              { x: cx, y: gy - 72 },
              { x: cx + 108, y: gy - 20 },
            ];
            for (let k = 0; k < wave1.length; k++) {
              this.mines.push({
                x: wave1[k].x,
                y: wave1[k].y,
                startX: this.x,
                startY: this.y,
                timer: 0,
                deployDur: 16,
                warnDur: 46,
                activeDur: 16,
                r: 36,
                dmg: 24,
                parryable: false,
                hitPlayer: false,
                reflected: false,
                rot: k * 0.7,
              });
            }
          }
          if (this.patternStep === 1 && t >= 34) {
            this.patternStep = 2;
            this.castBurst = 14;
            Sound.bossWarn(false);
            Effects.addShockwave(this.x, this.y, '#ffe055', 68, 2);
            const px = clamp(player.x, 90, ww - 90);
            for (const dx of [-52, 52]) {
              this.mines.push({
                x: clamp(px + dx, 54, ww - 54),
                y: gy - 24,
                startX: this.x,
                startY: this.y,
                timer: 0,
                deployDur: 14,
                warnDur: 48,
                activeDur: 16,
                r: 34,
                dmg: 22,
                parryable: true,
                hitPlayer: false,
                reflected: false,
                rot: dx > 0 ? 0.4 : -0.4,
              });
            }
          }
          if (t >= 116) {
            this.coreExposed = false;
            for (const limb of this.tentacles) limb.active = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }
      }
    }

    this.updateTentaclesIdle(this.x, this.y, this.tentacles, dt, this.petalOpen > 0.7 ? 1.15 : 1.0);
    this.updateBits(dt);
  },

  updatePhase2(dt: number, player: PlayerInterface) {
    const gy = GY();
    const ww = WW();
    this.stateTimer = (this.stateTimer ?? 0) + dt;
    const t = this.stateTimer;

    if (this.astral.stalledTimer > 0) {
      this.astral.stalledTimer = Math.max(0, this.astral.stalledTimer - dt);
      this.astral.y = lerp(this.astral.y, gy - 54, 0.12 * dt);
    }

    if (this.state === 'IDLE') {
      this.flora.y = lerp(this.flora.y, gy - 54 + Math.sin(this.hoverPhase) * 4, 0.09 * dt);
      if (this.astral.stalledTimer <= 0) {
        this.astral.y = lerp(this.astral.y, gy - 126 + Math.cos(this.hoverPhase) * 5, 0.08 * dt);
      }
      if (t >= 18) {
        this.state = 'MOVE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'MOVE') {
      const side = player.x < this.flora.x ? 1 : -1;
      const fx = clamp(player.x + side * 148, 95, ww - 95);
      const ax = clamp(player.x - side * 115, 100, ww - 100);
      this.flora.x = lerp(this.flora.x, fx, 0.06 * dt);
      this.flora.y = lerp(this.flora.y, gy - 54 + Math.sin(this.hoverPhase) * 4, 0.08 * dt);
      this.astral.x = lerp(this.astral.x, ax, 0.055 * dt);
      if (this.astral.stalledTimer <= 0) {
        this.astral.y = lerp(this.astral.y, gy - 126 + Math.cos(this.hoverPhase) * 5, 0.08 * dt);
      }
      if (t >= 24) {
        const pat = this.chooseP2Pattern();
        this.startAttackState(pat);
      }
    } else if (this.state === 'RECOVER') {
      this.flora.y = lerp(this.flora.y, gy - 50 + Math.sin(this.hoverPhase) * 4, 0.08 * dt);
      if (this.astral.stalledTimer <= 0) {
        this.astral.y = lerp(this.astral.y, gy - 122 + Math.cos(this.hoverPhase) * 5, 0.08 * dt);
      }
      if (t >= 30) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'ATTACK') {
      switch (this.currentPattern as P2Attack) {
        case 'P2_WHIP_AND_ORB': {
          // 1. 翠花：大振り3連巨蔓鞭（黄）＋ 蒼核：魔導弾（黄）
          const dir = player.x >= this.flora.x ? 1 : -1;
          if (t < 24) {
            this.flora.x = lerp(this.flora.x, clamp(player.x - dir * 94, 85, ww - 85), 0.09 * dt);
            this.astral.x = lerp(this.astral.x, clamp(player.x + dir * 145, 95, ww - 95), 0.07 * dt);
            if (this.patternStep === 0) {
              this.patternStep = 1;
              this.comboHitsLeft = 3;
              Sound.bossWarn(false);
            }
          }
          const whipBeats = [26, 52, 82];
          for (let b = 0; b < 3; b++) {
            const bt = whipBeats[b];
            const limb = this.flora.tentacles[b % 3];
            if (t >= bt - 14 && t < bt) {
              limb.active = true;
              limb.telegraph = 'YELLOW';
              limb.telegraphProg = (t - (bt - 14)) / 14;
              limb.tipX = this.flora.x - dir * 58;
              limb.tipY = gy - 84;
            } else if (t >= bt && t < bt + 14) {
              limb.telegraph = 'NONE';
              const p = easeOut((t - bt) / 12);
              limb.tipX = lerp(this.flora.x - dir * 52, this.flora.x + dir * 136, p);
              limb.tipY = lerp(gy - 80, gy - 16, p);
              if (this.patternStep === b + 1 && t >= bt + 3) {
                this.patternStep = b + 2;
                Sound.swordSwing();
                Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
                this.addWhipRibbon(this.flora.x - dir * 24, gy - 68, this.flora.x + dir * 132, gy - 18, b === 2 ? '#ffe066' : '#66ffbb');
                Effects.addSlash(this.flora.x + dir * 60, gy - 36, dir > 0 ? 0.1 : Math.PI - 0.1, 78, 2.4, b === 2 ? '#ffe066' : '#66ffbb', true);
                Effects.addShockwave(this.flora.x + dir * 92, gy - 12, '#66ffbb', 52, 2);
                if (Math.abs(player.x - (this.flora.x + dir * 58)) < 76 && player.y > gy - 64) {
                  player.receiveAttack(b === 2 ? 26 : 22, dir, limb.tipX, gy - 24, true, this);
                }
              }
            } else if (t >= bt + 14) {
              limb.active = false;
            }
          }
          if (t >= 64 && t - dt < 64) {
            this.spawnReflectableOrb(this.astral.x, this.astral.y, player.x, player.y - 12, 3.15, 22, false);
          }
          if (t >= 106) {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'P2_SIGIL_AND_LANCE': {
          // 2. 蒼核双光柱（赤）＋ 翠花・疾風棘槍突進（黄）
          const dir = player.x >= this.flora.x ? 1 : -1;
          if (t < 38) {
            this.flora.x = lerp(this.flora.x, clamp(player.x - dir * 145, 76, ww - 76), 0.1 * dt);
            this.flora.y = lerp(this.flora.y, gy - 46, 0.1 * dt);
            this.flora.tentacles[0].active = true;
            this.flora.tentacles[0].telegraph = 'YELLOW';
            this.flora.tentacles[0].telegraphProg = t / 38;
            this.flora.tentacles[0].tipX = this.flora.x + dir * 44;
            this.flora.tentacles[0].tipY = gy - 26;
            if (this.patternStep === 0) {
              this.patternStep = 1;
              Sound.bossWarn(true);
              this.sigils.push(
                { x: clamp(player.x - 108, 48, ww - 48), y: gy, w: 52, h: 125, timer: 0, warnDur: 44, activeDur: 22, dmg: 26, hitPlayer: false, isThorn: false },
                { x: clamp(player.x + 108, 48, ww - 48), y: gy, w: 52, h: 125, timer: 0, warnDur: 44, activeDur: 22, dmg: 26, hitPlayer: false, isThorn: false }
              );
            }
            if (t >= 20 && this.patternStep === 1) {
              this.patternStep = 2;
              Sound.bossWarn(false);
            }
          } else if (t < 64) {
            this.flora.tentacles[0].telegraph = 'NONE';
            this.flora.x = clamp(this.flora.x + dir * 7.2 * dt, 70, ww - 70);
            this.flora.tentacles[0].tipX = this.flora.x + dir * 74;
            this.flora.tentacles[0].tipY = gy - 22;
            if (Math.floor(t) % 2 === 0) {
              Effects.spawnParticles(this.flora.x + dir * 32, gy - 20, '#ffe055', 3, 3.0, 2);
            }
            if (this.patternStep === 2) {
              this.patternStep = 3;
              Sound.slash(3);
              Effects.addShockwave(this.flora.x, this.flora.y, '#ffe055', 75, 3);
            }
            if (this.patternStep === 3 && Math.abs(player.x - (this.flora.x + dir * 36)) < 50 && player.y > gy - 58) {
              this.patternStep = 4;
              player.receiveAttack(28, dir, this.flora.x + dir * 40, gy - 24, true, this);
            }
          } else {
            this.flora.tentacles[0].active = false;
            if (t >= 86) {
              this.state = 'RECOVER';
              this.stateTimer = 0;
            }
          }
          break;
        }

        case 'P2_RESONANCE_BARRAGE': {
          // 3. 蒼核・4連共鳴星弾＆大星弾（黄×4・大星弾反射で墜落チャンス）
          const dir = player.x >= this.astral.x ? 1 : -1;
          this.astral.x = lerp(this.astral.x, clamp(player.x - dir * 170, 95, ww - 95), 0.06 * dt);
          this.flora.x = lerp(this.flora.x, clamp(player.x + dir * 160, 95, ww - 95), 0.05 * dt);
          const shots = [24, 48, 72, 98];
          if (this.patternStep < shots.length && t >= shots[this.patternStep]) {
            const idx = this.patternStep;
            this.patternStep++;
            const isLast = idx === 3;
            this.astral.orbFlash = isLast ? 24 : 14;
            this.spawnReflectableOrb(this.astral.x, this.astral.y, player.x, player.y - 12, isLast ? 2.95 : 3.3, isLast ? 30 : 20, isLast);
          }
          if (t >= 126) {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'P2_THORN_AND_SWEEP': {
          // 4. 翠花3連茨柱（赤）＋ 蒼核・極太レーザー掃射（赤）
          if (this.patternStep === 0 && t >= 16) {
            this.patternStep = 1;
            Sound.bossWarn(true);
            const sideSign = player.x < ww * 0.5 ? 1 : -1;
            for (let k = 0; k < 3; k++) {
              this.sigils.push({
                x: clamp(player.x + sideSign * (24 + k * 58), 50, ww - 50),
                y: gy,
                w: 46,
                h: 122,
                timer: -k * 8,
                warnDur: 44,
                activeDur: 22,
                dmg: 26,
                hitPlayer: false,
                isThorn: true,
              });
            }
            const baseAng = Math.atan2(gy - this.astral.y, player.x - this.astral.x);
            this.beams.push({
              x1: this.astral.x,
              y1: this.astral.y,
              x2: player.x,
              y2: gy,
              startAngle: baseAng - 0.36,
              endAngle: baseAng + 0.36,
              length: 320,
              timer: 0,
              warnDur: 48,
              activeDur: 34,
              dmg: 30,
              hitCooldown: 0,
            });
          }
          if (t >= 104) {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'P2_KALEIDOSCOPE_FINALE': {
          // 5. 蒼核双陣（赤）＋ 翠花・大暴風回転スラッシュ（黄）
          const dir = player.x >= this.flora.x ? 1 : -1;
          if (t < 48) {
            this.astral.x = lerp(this.astral.x, clamp(player.x, 120, ww - 120), 0.08 * dt);
            this.flora.x = lerp(this.flora.x, clamp(player.x - dir * 96, 85, ww - 85), 0.07 * dt);
            if (this.patternStep === 0 && t >= 14) {
              this.patternStep = 1;
              Sound.bossWarn(true);
              this.sigils.push(
                { x: clamp(player.x - 62, 48, ww - 48), y: gy, w: 48, h: 120, timer: 0, warnDur: 42, activeDur: 20, dmg: 24, hitPlayer: false, isThorn: false },
                { x: clamp(player.x + 62, 48, ww - 48), y: gy, w: 48, h: 120, timer: 0, warnDur: 42, activeDur: 20, dmg: 24, hitPlayer: false, isThorn: false }
              );
            }
            if (t >= 34 && this.patternStep === 1) {
              this.patternStep = 2;
              Sound.bossWarn(false);
            }
            if (t >= 34) {
              for (const limb of this.flora.tentacles) {
                limb.telegraph = 'YELLOW';
                limb.telegraphProg = (t - 34) / 24;
              }
            }
          } else if (t < 74) {
            for (const limb of this.flora.tentacles) limb.telegraph = 'NONE';
            this.flora.x = lerp(this.flora.x, clamp(player.x, 80, ww - 80), 0.14 * dt);
            if (this.patternStep === 2 && t >= 58) {
              this.patternStep = 3;
              Sound.swordSwing();
              Sound.bossSlam();
              Effects.shakeMag = Math.max(Effects.shakeMag, 6.5);
              Effects.addShockwave(this.flora.x, this.flora.y, '#ffe055', 130, 4);
              Effects.addSlash(this.flora.x, this.flora.y, 0, 98, Math.PI * 1.95, '#66ffaa', true);
              Effects.spawnHeavyImpact(this.flora.x, this.flora.y, dir, '#ffe055');
              if (Math.hypot(player.x - this.flora.x, player.y - 12 - this.flora.y) < 96) {
                player.receiveAttack(32, dir, this.flora.x, this.flora.y, true, this);
              }
            }
          } else {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'P2_SPIRAL_ORB_AND_WAVE': {
          // 6. 大地裂き茨波（赤）＋ 蒼核・浮遊花雷3連陣（赤2＋黄パリィ可1）
          const dir = player.x >= this.flora.x ? 1 : -1;
          if (t < 32) {
            this.flora.y = lerp(this.flora.y, gy - 46, 0.14 * dt);
            this.flora.open = lerp(this.flora.open, 0.25, 0.16 * dt);
            for (let li = 0; li < 2; li++) {
              const limb = this.flora.tentacles[li];
              limb.active = true;
              limb.telegraph = 'RED';
              limb.telegraphProg = clamp(t / 32, 0, 1);
              limb.tipX = lerp(limb.tipX, this.flora.x + (li === 0 ? -1 : 1) * 42, 0.18 * dt);
              limb.tipY = lerp(limb.tipY, this.flora.y - 54, 0.18 * dt);
            }
            if (this.patternStep === 0) {
              this.patternStep = 1;
              this.astral.orbFlash = 20;
              Sound.bossWarn(true);
            }
          } else if (t < 46 && this.patternStep === 1) {
            this.patternStep = 2;
            this.flora.open = 1.1;
            this.astral.orbFlash = 22;
            for (let li = 0; li < 2; li++) {
              const limb = this.flora.tentacles[li];
              limb.telegraph = 'NONE';
              limb.tipX = this.flora.x + dir * (28 + li * 20);
              limb.tipY = gy - 2;
            }
            Sound.bossSlam();
            Sound.magicCast();
            Effects.shakeMag = Math.max(Effects.shakeMag, 5.5);
            Effects.addShockwave(this.flora.x, gy - 4, '#ff4444', 84, 3);
            Effects.addShockwave(this.astral.x, this.astral.y, '#ffe055', 66, 2);
            this.waves.push({
              x: this.flora.x + dir * 20,
              vx: dir * 4.8,
              w: 38,
              h: 36,
              dmg: 26,
              life: 0,
              hitPlayer: false,
            });
            const cx = clamp(player.x, 110, ww - 110);
            const spots = [
              { x: cx - 84, y: gy - 22, parry: false },
              { x: cx + 84, y: gy - 22, parry: false },
              { x: cx, y: gy - 26, parry: true },
            ];
            for (let k = 0; k < spots.length; k++) {
              this.mines.push({
                x: spots[k].x,
                y: spots[k].y,
                startX: this.astral.x,
                startY: this.astral.y,
                timer: -k * 6,
                deployDur: 15,
                warnDur: 44,
                activeDur: 16,
                r: 34,
                dmg: 24,
                parryable: spots[k].parry,
                hitPlayer: false,
                reflected: false,
                rot: k * 0.6,
              });
            }
          } else if (t >= 46 && t < 64) {
            this.flora.y = lerp(this.flora.y, gy - 36, 0.14 * dt);
          } else if (t >= 64) {
            this.flora.tentacles[0].active = false;
            this.flora.tentacles[1].active = false;
          }
          if (t >= 110) {
            this.flora.tentacles[0].active = false;
            this.flora.tentacles[1].active = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'P2_BIT_PRISM_CROSSFIRE': {
          // 7. 新連携：蒼核・3連星辰メテオシャワー（赤2＋黄1）＋ 翠花・跳躍根撃叩きつけ（赤）
          if (t < 24) {
            this.astral.x = lerp(this.astral.x, clamp(player.x, 120, ww - 120), 0.08 * dt);
            this.slamTargetX = clamp(player.x, 80, ww - 80);
            if (this.patternStep === 0) {
              this.patternStep = 1;
              this.astral.orbFlash = 24;
              Sound.bossWarn(true);
            }
          }
          if (this.patternStep === 1 && t >= 20) {
            this.patternStep = 2;
            const px = clamp(player.x, 95, ww - 95);
            this.meteors.push(
              {
                sx: this.astral.x - 56,
                sy: this.astral.y - 12,
                tx: clamp(px - 68, 46, ww - 46),
                ty: gy,
                x: this.astral.x - 56,
                y: this.astral.y - 12,
                timer: 0,
                warnDur: 34,
                fallDur: 11,
                burstDur: 16,
                r: 32,
                dmg: 24,
                parryable: false,
                reflected: false,
                hitPlayer: false,
                trail: [],
              },
              {
                sx: this.astral.x + 56,
                sy: this.astral.y - 12,
                tx: clamp(px + 68, 46, ww - 46),
                ty: gy,
                x: this.astral.x + 56,
                y: this.astral.y - 12,
                timer: -10,
                warnDur: 34,
                fallDur: 11,
                burstDur: 16,
                r: 32,
                dmg: 24,
                parryable: false,
                reflected: false,
                hitPlayer: false,
                trail: [],
              }
            );
          }
          if (this.patternStep === 2 && t >= 46) {
            this.patternStep = 3;
            Sound.bossWarn(false);
            this.slamTargetX = clamp(player.x, 80, ww - 80);
            this.meteors.push({
              sx: this.astral.x,
              sy: this.astral.y - 16,
              tx: clamp(player.x, 50, ww - 50),
              ty: gy,
              x: this.astral.x,
              y: this.astral.y - 16,
              timer: 0,
              warnDur: 36,
              fallDur: 12,
              burstDur: 16,
              r: 36,
              dmg: 26,
              parryable: true,
              reflected: false,
              hitPlayer: false,
              trail: [],
            });
          }
          if (t >= 34 && t < 68) {
            this.flora.x = lerp(this.flora.x, this.slamTargetX, 0.16 * dt);
            this.flora.y = lerp(this.flora.y, gy - 134, 0.16 * dt);
            for (const limb of this.flora.tentacles) {
              limb.telegraph = 'RED';
              limb.telegraphProg = (t - 34) / 34;
            }
          } else if (t >= 68 && t < 82) {
            const p = easeOut((t - 68) / 8);
            this.flora.y = lerp(gy - 134, gy - 42, p);
            for (const limb of this.flora.tentacles) limb.telegraph = 'NONE';
            if (this.patternStep === 3 && t >= 75) {
              this.patternStep = 4;
              Sound.bossSlam();
              Effects.shakeMag = Math.max(Effects.shakeMag, 7.5);
              Effects.addShockwave(this.flora.x, gy - 4, '#ff4444', 96, 3);
              Effects.spawnParticles(this.flora.x, gy - 8, '#66ffaa', 22, 4.4, 2.2);
              if (Math.abs(player.x - this.flora.x) < 56 && player.y > gy - 68) {
                player.receiveAttack(26, player.x >= this.flora.x ? 1 : -1, this.flora.x, gy - 20, false, this);
              }
            }
          } else if (t >= 106) {
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }

        case 'P2_TWIN_VORTEX_CONVERGENCE': {
          // 8. 新連携：蒼核・双星挟みレーザー（赤）＋ 翠花・中央決闘2連斬（黄×2）
          const dir = player.x >= this.flora.x ? 1 : -1;
          if (this.patternStep === 0 && t >= 16) {
            this.patternStep = 1;
            this.comboHitsLeft = 2;
            Sound.bossWarn(true);
            const lx = clamp(player.x - 118, 48, ww - 200);
            const rx = clamp(player.x + 118, 200, ww - 48);
            this.beams.push(
              {
                x1: this.astral.x - 36,
                y1: this.astral.y,
                x2: lx,
                y2: gy,
                startAngle: Math.atan2(gy - this.astral.y, lx - (this.astral.x - 36)),
                endAngle: Math.atan2(gy - this.astral.y, lx - (this.astral.x - 36)),
                length: 300,
                timer: 0,
                warnDur: 44,
                activeDur: 46,
                dmg: 28,
                hitCooldown: 0,
              },
              {
                x1: this.astral.x + 36,
                y1: this.astral.y,
                x2: rx,
                y2: gy,
                startAngle: Math.atan2(gy - this.astral.y, rx - (this.astral.x + 36)),
                endAngle: Math.atan2(gy - this.astral.y, rx - (this.astral.x + 36)),
                length: 300,
                timer: 0,
                warnDur: 44,
                activeDur: 46,
                dmg: 28,
                hitCooldown: 0,
              }
            );
          }

          if (t >= 20 && t < 38) {
            this.flora.x = lerp(this.flora.x, clamp(player.x - dir * 82, 78, ww - 78), 0.12 * dt);
            this.flora.tentacles[0].active = true;
            this.flora.tentacles[0].telegraph = 'YELLOW';
            this.flora.tentacles[0].telegraphProg = (t - 20) / 18;
            if (this.patternStep === 1 && t >= 22) {
              this.patternStep = 2;
              Sound.bossWarn(false);
            }
          } else if (t >= 38 && t < 56) {
            this.flora.tentacles[0].telegraph = 'NONE';
            this.flora.tentacles[0].tipX = this.flora.x + dir * 124;
            this.flora.tentacles[0].tipY = gy - 18;
            if (this.patternStep === 2 && t >= 40) {
              this.patternStep = 3;
              Sound.swordSwing();
              this.addWhipRibbon(this.flora.x - dir * 20, gy - 60, this.flora.x + dir * 124, gy - 18, '#66ffbb');
              Effects.addSlash(this.flora.x + dir * 52, gy - 32, dir > 0 ? 0 : Math.PI, 74, 2.2, '#66ffbb', true);
              if (Math.abs(player.x - (this.flora.x + dir * 52)) < 74 && player.y > gy - 62) {
                player.receiveAttack(22, dir, this.flora.x + dir * 64, gy - 24, true, this);
              }
            }
          } else if (t >= 56 && t < 74) {
            this.flora.tentacles[0].active = false;
            this.flora.tentacles[1].active = true;
            this.flora.tentacles[1].telegraph = 'YELLOW';
            this.flora.tentacles[1].telegraphProg = (t - 56) / 18;
          } else if (t >= 74 && t < 92) {
            this.flora.tentacles[1].telegraph = 'NONE';
            this.flora.tentacles[1].tipX = this.flora.x + dir * 138;
            this.flora.tentacles[1].tipY = gy - 16;
            if (this.patternStep === 3 && t >= 76) {
              this.patternStep = 4;
              Sound.swordSwing();
              Effects.shakeMag = Math.max(Effects.shakeMag, 5);
              this.addWhipRibbon(this.flora.x - dir * 20, gy - 72, this.flora.x + dir * 138, gy - 16, '#ffe066');
              Effects.addSlash(this.flora.x + dir * 60, gy - 36, dir > 0 ? -0.1 : Math.PI + 0.1, 84, 2.4, '#ffe066', true);
              if (Math.abs(player.x - (this.flora.x + dir * 58)) < 80 && player.y > gy - 64) {
                player.receiveAttack(28, dir, this.flora.x + dir * 70, gy - 24, true, this);
              }
            }
          } else if (t >= 104) {
            this.flora.tentacles[1].active = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
          break;
        }
      }
    }

    this.flora.facing = player.x >= this.flora.x ? 1 : -1;
    this.flora.tilt = lerp(this.flora.tilt, clamp((this.flora.targetX - this.flora.x) * 0.005, -0.2, 0.2), 0.1 * dt);
    this.flora.open = lerp(this.flora.open, this.state === 'ATTACK' ? 0.92 : 0.46, 0.1 * dt);
    this.updateTentaclesIdle(this.flora.x, this.flora.y, this.flora.tentacles, dt, 1.0, true);
  },

  drawRuneRings(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    baseAngle: number,
    isP2: boolean,
    warnCol: string | null,
    scale = 1
  ) {
    const sx = Math.round(cx);
    const sy = Math.round(cy);
    const ringDefs = [
      { r: Math.round(68 * scale), speed: 1.0, segs: 10, col: isP2 ? '#44ddff' : '#32e8a0', w: 2 },
      { r: Math.round(49 * scale), speed: -1.45, segs: 8, col: isP2 ? '#a8f8ff' : '#96ffd4', w: 1.5 },
      { r: Math.round(32 * scale), speed: 2.1, segs: 6, col: '#ffe066', w: 1.5 },
    ];
    ctx.save();
    for (const ring of ringDefs) {
      if (ring.r < 6) continue;
      const a0 = baseAngle * ring.speed;
      ctx.strokeStyle = warnCol || ring.col;
      ctx.globalAlpha = warnCol ? 0.94 : 0.76;
      ctx.lineWidth = ring.w;
      const arcStep = (Math.PI * 2) / ring.segs;
      for (let i = 0; i < ring.segs; i++) {
        const s = a0 + i * arcStep;
        ctx.beginPath();
        ctx.arc(sx, sy, ring.r, s, s + arcStep * 0.62);
        ctx.stroke();
        const nx = Math.round(sx + Math.cos(s) * ring.r);
        const ny = Math.round(sy + Math.sin(s) * ring.r);
        ctx.fillStyle = warnCol || '#eafffa';
        ctx.fillRect(nx - 2, ny - 2, 4, 4);
      }
    }
    ctx.restore();
  },

  drawTentacles(ctx: CanvasRenderingContext2D, limbs: TentacleLimb[], spr: NatureSprites, hitFlash: number) {
    for (const limb of limbs) {
      const n = limb.segs.length;
      for (let i = 0; i < n - 1; i++) {
        const s = limb.segs[i];
        const nxt = limb.segs[i + 1];
        const segAng = Math.atan2(nxt.y - s.y, nxt.x - s.x) - Math.PI / 2;
        const scale = 1.08 - i * 0.045;
        const w = Math.round(spr.vineNode.width * scale);
        const h = Math.round(spr.vineNode.height * scale);
        ctx.save();
        ctx.translate(Math.round(s.x), Math.round(s.y));
        ctx.rotate(segAng);
        if (hitFlash > 0) ctx.filter = 'brightness(2.0)';
        ctx.drawImage(spr.vineNode, -Math.round(w / 2), -Math.round(h / 2), w, h);
        ctx.restore();
      }
      const prev = limb.segs[n - 2];
      const tip = limb.segs[n - 1];
      const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x) - Math.PI / 2;
      ctx.save();
      ctx.translate(Math.round(tip.x), Math.round(tip.y));
      ctx.rotate(ang);
      if (hitFlash > 0) ctx.filter = 'brightness(2.0)';
      ctx.drawImage(spr.vineSpear, -Math.round(spr.vineSpear.width / 2), -Math.round(spr.vineSpear.height / 2));
      ctx.restore();

      if (limb.telegraph !== 'NONE') {
        const isUnblockable = limb.telegraph === 'RED';
        BossUtil.drawTelegraphRing(ctx, tip.x, tip.y, limb.telegraphProg, isUnblockable);
        if (limb.telegraphProg > 0.42) {
          BossUtil.drawWindupCross(ctx, tip.x, tip.y, isUnblockable);
        }
      }
    }
  },

  drawBlossomBody(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    open: number,
    armorBroken: boolean,
    hitFlash: number,
    spr: NatureSprites,
    isP2Astral = false,
    hideCore = false
  ) {
    const sx = Math.round(cx);
    const sy = Math.round(cy);

    ctx.save();
    if (hitFlash > 0) ctx.filter = 'brightness(2.2)';

    // 背面の内花冠（6枚の大型蒼翡翠花弁）
    const innerSpread = 0.25 + open * 0.72;
    const innerAngles = [
      -innerSpread,
      innerSpread,
      -innerSpread * 0.45,
      innerSpread * 0.45,
      Math.PI - innerSpread * 0.78,
      Math.PI + innerSpread * 0.78,
    ];
    for (const a of innerAngles) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a);
      ctx.drawImage(spr.petalInner, -Math.round(spr.petalInner.width / 2), -spr.petalInner.height + 4);
      ctx.restore();
    }

    // 中央の魔導結晶コア
    if (!hideCore) {
      const gem = isP2Astral ? spr.coreGemP2 : spr.coreGemP1;
      const pulse = 1 + Math.sin(this.hoverPhase * 2.5) * 0.06;
      const gw = Math.round(gem.width * pulse);
      const gh = Math.round(gem.height * pulse);
      ctx.drawImage(gem, sx - Math.round(gw / 2), sy - Math.round(gh / 2), gw, gh);
    }

    // 外側の守護花冠（4枚の大型緑樹皮花弁、部位破壊で欠け＆開きやすくなる）
    if (!isP2Astral) {
      const outerSpread = (armorBroken ? 0.54 : 0.22) + open * 0.88;
      const pSpr = armorBroken ? spr.petalOuterBroken : spr.petalOuter;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(sx + side * (6 + open * 12), sy + 6);
        ctx.rotate(side * outerSpread);
        ctx.drawImage(pSpr, -Math.round(pSpr.width / 2), -pSpr.height + 10);
        ctx.restore();

        ctx.save();
        ctx.translate(sx + side * (3 + open * 6), sy - 8);
        ctx.rotate(side * outerSpread * 0.55);
        ctx.drawImage(pSpr, -Math.round(pSpr.width / 2), -pSpr.height + 10);
        ctx.restore();
      }
    }
    ctx.restore();
  },

  drawEffectsAndProjectiles(ctx: CanvasRenderingContext2D) {
    const gy = GY();

    // 豪快な蔓鞭スラッシュ軌道リボン
    for (const r of this.whipRibbons) {
      const a = 1 - r.life / r.maxLife;
      ctx.save();
      ctx.strokeStyle = r.col;
      ctx.globalAlpha = a * 0.75;
      ctx.lineWidth = Math.max(2, Math.round(12 * a));
      ctx.beginPath();
      ctx.moveTo(Math.round(r.x1), Math.round(r.y1));
      ctx.quadraticCurveTo(
        Math.round((r.x1 + r.x2) * 0.5),
        Math.round(Math.min(r.y1, r.y2) - 24),
        Math.round(r.x2),
        Math.round(r.y2)
      );
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = a * 0.9;
      ctx.lineWidth = Math.max(1, Math.round(4 * a));
      ctx.stroke();
      ctx.restore();
    }

    // 華麗な多重魔導陣＆蓮華霊光／棘槍柱（チープな単色矩形を廃止）
    for (const s of this.sigils) {
      if (s.timer < 0) continue;
      const rx = Math.round(s.x);
      if (s.timer < s.warnDur) {
        const prog = clamp(s.timer / s.warnDur, 0, 1);
        BossUtil.drawDangerZone(ctx, s.x, gy, s.w, 14, prog, true);
        const rot = s.timer * 0.14;
        ctx.save();
        // 二重魔法陣リング＋回転六芒星ノード
        ctx.strokeStyle = s.isThorn ? '#ff5544' : '#ff3366';
        ctx.globalAlpha = 0.65 + prog * 0.35;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(rx, gy - 2, Math.round(s.w * 0.62), 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffbbcc';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(rx, gy - 2, Math.round(s.w * 0.38), 3.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        // 立ち昇る魔導光糸と回転星紋
        for (let k = 0; k < 6; k++) {
          const a = rot + (k * Math.PI) / 3;
          const px = Math.round(rx + Math.cos(a) * (s.w * 0.56));
          const py = gy - 2 + Math.round(Math.sin(a) * 5);
          ctx.fillStyle = k % 2 === 0 ? '#ffffff' : '#ff6688';
          ctx.fillRect(px - 1, py - 1, 2, 2);
          if (k % 2 === 0 && prog > 0.35) {
            ctx.fillStyle = 'rgba(255, 110, 145, 0.35)';
            ctx.fillRect(px, gy - Math.round(28 * prog), 1, Math.round(26 * prog));
          }
        }
        ctx.restore();
      } else {
        const activeP = clamp((s.timer - s.warnDur) / s.activeDur, 0, 1);
        const env = activeP < 0.2 ? activeP / 0.2 : 1 - (activeP - 0.2) * 0.62;
        const h = Math.max(8, Math.round(s.h * env));
        ctx.save();

        if (!s.isThorn) {
          // 蓮華霊光柱：地面で開く蓮弁冠＋先細り放射光柱＋二重螺旋リボン＋星晶粒子
          const baseHalf = Math.round(s.w * 0.48 * env);
          const topHalf = Math.round(s.w * 0.22 * env);

          // 地面の開花光冠
          ctx.fillStyle = 'rgba(255, 65, 115, 0.52)';
          ctx.beginPath();
          ctx.ellipse(rx, gy - 2, Math.round(baseHalf * 1.45), 8, 0, 0, Math.PI * 2);
          ctx.fill();
          for (const side of [-1, 1]) {
            ctx.fillStyle = '#ff6699';
            ctx.beginPath();
            ctx.moveTo(rx, gy);
            ctx.lineTo(rx + side * Math.round(baseHalf * 1.35), gy - 22);
            ctx.lineTo(rx + side * Math.round(baseHalf * 0.55), gy - 2);
            ctx.closePath();
            ctx.fill();
          }

          // 外側グラデーション光柱（台形）
          ctx.fillStyle = 'rgba(255, 48, 102, 0.42)';
          ctx.beginPath();
          ctx.moveTo(rx - baseHalf, gy);
          ctx.lineTo(rx - topHalf, gy - h);
          ctx.lineTo(rx + topHalf, gy - h);
          ctx.lineTo(rx + baseHalf, gy);
          ctx.closePath();
          ctx.fill();

          // 中層ローズ光柱
          ctx.fillStyle = 'rgba(255, 128, 168, 0.84)';
          ctx.beginPath();
          ctx.moveTo(rx - Math.round(baseHalf * 0.58), gy);
          ctx.lineTo(rx - Math.round(topHalf * 0.48), gy - h);
          ctx.lineTo(rx + Math.round(topHalf * 0.48), gy - h);
          ctx.lineTo(rx + Math.round(baseHalf * 0.58), gy);
          ctx.closePath();
          ctx.fill();

          // 白金中心コア
          ctx.fillStyle = '#fff5f8';
          ctx.beginPath();
          ctx.moveTo(rx - Math.max(3, Math.round(baseHalf * 0.24)), gy);
          ctx.lineTo(rx - 2, gy - h);
          ctx.lineTo(rx + 2, gy - h);
          ctx.lineTo(rx + Math.max(3, Math.round(baseHalf * 0.24)), gy);
          ctx.closePath();
          ctx.fill();

          // 二重螺旋エネルギーリボン＆星晶粒子
          for (let strand = 0; strand < 2; strand++) {
            ctx.strokeStyle = strand === 0 ? '#ffe888' : '#ffffff';
            ctx.lineWidth = strand === 0 ? 2 : 1.5;
            ctx.globalAlpha = 0.85;
            ctx.beginPath();
            for (let yy = 0; yy <= h; yy += 6) {
              const u = yy / h;
              const amp = lerp(baseHalf * 0.85, topHalf * 1.15, u);
              const px = rx + Math.sin(yy * 0.14 - s.timer * 0.45 + strand * Math.PI) * amp;
              if (yy === 0) ctx.moveTo(Math.round(px), gy - yy);
              else ctx.lineTo(Math.round(px), gy - yy);
            }
            ctx.stroke();
          }
          for (let m = 0; m < 4; m++) {
            const my = gy - Math.round(((s.timer * 7 + m * 31) % Math.max(20, h - 8)));
            const mx = rx + Math.round(Math.sin(m * 2.1 + s.timer * 0.25) * baseHalf * 0.65);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(mx - 1, my - 3, 2, 6);
            ctx.fillRect(mx - 3, my - 1, 6, 2);
          }
        } else {
          // 巨大棘槍柱：先細りの有機的樹皮＋左右へ突き出す鋭利な棘牙＋翠脈コア
          const baseHalf = Math.round(s.w * 0.46 * env);
          ctx.fillStyle = 'rgba(255, 50, 75, 0.32)';
          ctx.beginPath();
          ctx.moveTo(rx - baseHalf - 5, gy);
          ctx.lineTo(rx, gy - h - 10);
          ctx.lineTo(rx + baseHalf + 5, gy);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#1d693e';
          ctx.beginPath();
          ctx.moveTo(rx - baseHalf, gy);
          ctx.lineTo(rx - 2, gy - h);
          ctx.lineTo(rx + 2, gy - h);
          ctx.lineTo(rx + baseHalf, gy);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#55ff9e';
          ctx.beginPath();
          ctx.moveTo(rx - Math.round(baseHalf * 0.35), gy);
          ctx.lineTo(rx, gy - h + 4);
          ctx.lineTo(rx + Math.round(baseHalf * 0.35), gy);
          ctx.closePath();
          ctx.fill();

          for (let yy = 12; yy < h - 10; yy += 16) {
            const frac = 1 - yy / h;
            const sw = Math.round(baseHalf * frac) + 6;
            const side = Math.floor(yy / 16) % 2 === 0 ? -1 : 1;
            ctx.fillStyle = '#aaffcc';
            ctx.beginPath();
            ctx.moveTo(rx + side * Math.round(sw * 0.3), gy - yy);
            ctx.lineTo(rx + side * (sw + 6), gy - yy - 7);
            ctx.lineTo(rx + side * Math.round(sw * 0.3), gy - yy - 4);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // 巨大地這い茨波（ドット絵スプライト）
    const spr = ensureSprites();
    for (const wv of this.waves) {
      const wx = Math.round(wv.x);
      ctx.save();
      if (wv.vx < 0) {
        ctx.translate(wx, gy);
        ctx.scale(-1, 1);
        ctx.drawImage(spr.thornWave, -Math.round(spr.thornWave.width / 2), -spr.thornWave.height);
      } else {
        ctx.drawImage(spr.thornWave, wx - Math.round(spr.thornWave.width / 2), gy - spr.thornWave.height);
      }
      ctx.restore();
    }

    // 星辰禁域・空間花牢（ドット絵ダイヤモンド収束波＆空間結晶ミラー）
    if (this.prisonWaveActive) {
      const px = Math.round(this.slamTargetX);
      const rad = Math.max(8, Math.round(lerp(96, 8, this.prisonPullProg)));
      ctx.save();
      BossUtil.drawDangerZone(ctx, px, gy, 176, 12, this.prisonPullProg, false);
      ctx.strokeStyle = '#ffe055';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65 + this.prisonPullProg * 0.35;
      // 回転ドット菱形リング
      ctx.beginPath();
      ctx.moveTo(px, gy - 20 - Math.round(rad * 0.5));
      ctx.lineTo(px + rad, gy - 20);
      ctx.lineTo(px, gy - 20 + Math.round(rad * 0.35));
      ctx.lineTo(px - rad, gy - 20);
      ctx.closePath();
      ctx.stroke();

      for (let d = 0; d < 8; d++) {
        const a = this.ringAngle * 2.2 + (d * Math.PI) / 4;
        const mx = Math.round(px + Math.cos(a) * rad);
        const my = Math.round(gy - 20 + Math.sin(a) * Math.round(rad * 0.35));
        ctx.fillStyle = d % 2 === 0 ? '#ffe055' : '#ffffff';
        ctx.fillRect(mx - 2, my - 2, 4, 4);
      }
      ctx.restore();
    }

    for (const rf of this.rifts) {
      if (rf.timer < 0) continue;
      const rx = Math.round(rf.x);
      const ry = Math.round(rf.y);
      ctx.save();
      if (rf.timer < rf.warnDur) {
        const prog = clamp(rf.timer / rf.warnDur, 0, 1);
        BossUtil.drawDangerZone(ctx, rf.x, gy, rf.r * 1.55, 12, prog, true);
        const sc = 0.55 + prog * 0.58;
        ctx.translate(rx, ry);
        ctx.rotate(rf.rot);
        ctx.globalAlpha = 0.65 + prog * 0.35;
        const dw = Math.round(spr.riftSeal.width * sc);
        const dh = Math.round(spr.riftSeal.height * sc);
        ctx.drawImage(spr.riftSeal, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      } else {
        const activeP = clamp((rf.timer - rf.warnDur) / rf.activeDur, 0, 1);
        const alpha = 1 - activeP;
        const expSc = 1.15 + activeP * 0.95;
        ctx.globalAlpha = alpha;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(rf.rot);
        const dw = Math.round(spr.riftSeal.width * expSc);
        const dh = Math.round(spr.riftSeal.height * expSc);
        ctx.drawImage(spr.riftSeal, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
        ctx.restore();

        // ドット絵破砕クリスタル破片
        const expR = Math.round(rf.r * (0.55 + activeP * 0.65));
        for (let k = 0; k < 8; k++) {
          const ang = rf.rot + (k * Math.PI) / 4;
          const sx = Math.round(rx + Math.cos(ang) * expR);
          const sy = Math.round(ry + Math.sin(ang) * expR);
          ctx.fillStyle = k % 2 === 0 ? '#ff3377' : '#ffffff';
          ctx.fillRect(sx - 3, sy - 3, 6, 6);
          ctx.fillStyle = '#ffe0aa';
          ctx.fillRect(sx - 1, sy - 1, 2, 2);
        }
      }
      ctx.restore();
    }

    // 極太星辰プリズムレーザー（ビット展開時はビット自体が発射元になる）
    for (const b of this.beams) {
      const px = Math.round(b.x1);
      const py = Math.round(b.y1);
      ctx.save();
      if (b.bitIdx === undefined) {
        ctx.fillStyle = '#ff3355';
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 3, py - 3, 6, 6);
      } else {
        ctx.strokeStyle = '#ff3366';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (b.timer < b.warnDur) {
        const prog = b.timer / b.warnDur;
        ctx.strokeStyle = '#ff3333';
        ctx.globalAlpha = 0.45 + prog * 0.55;
        ctx.lineWidth = prog > 0.72 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(Math.round(b.x2), Math.round(b.y2));
        ctx.stroke();
        BossUtil.drawTelegraphRing(ctx, b.x1, b.y1, prog, true);
      } else {
        ctx.strokeStyle = '#ff2255';
        ctx.lineWidth = 20;
        ctx.globalAlpha = 0.48;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(Math.round(b.x2), Math.round(b.y2));
        ctx.stroke();

        ctx.strokeStyle = '#ff5577';
        ctx.lineWidth = 11;
        ctx.globalAlpha = 0.82;
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.globalAlpha = 0.98;
        ctx.stroke();
      }
      ctx.restore();
    }

    // コメット魔導弾（星光フレア＋二重オーラ）
    for (const o of this.orbs) {
      for (let ti = 0; ti < o.trail.length; ti++) {
        const tp = o.trail[ti];
        const a = ((ti + 1) / o.trail.length) * 0.55;
        ctx.fillStyle = o.reflected ? `rgba(102, 255, 255, ${a})` : `rgba(255, 224, 85, ${a})`;
        const tr = Math.max(2, Math.round(o.r * 0.65 * ((ti + 1) / o.trail.length)));
        ctx.fillRect(Math.round(tp.x - tr), Math.round(tp.y - tr), tr * 2, tr * 2);
      }
      const ox = Math.round(o.x);
      const oy = Math.round(o.y);
      const flare = o.r + 7 + (Math.floor(o.life / 3) % 3);
      ctx.save();
      ctx.fillStyle = o.reflected ? '#66ffff' : '#ffe055';
      ctx.fillRect(ox - flare, oy - 1, flare * 2, 2);
      ctx.fillRect(ox - 1, oy - flare, 2, flare * 2);

      ctx.strokeStyle = o.reflected ? '#88ffff' : '#ffe866';
      ctx.lineWidth = o.isLarge ? 3 : 2;
      ctx.beginPath();
      ctx.arc(ox, oy, o.r + 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = o.reflected ? '#44eeff' : '#ffdd44';
      ctx.beginPath();
      ctx.arc(ox, oy, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - 3, oy - 3, 6, 6);
      ctx.restore();
    }

    // 8. 星辰流星（ドット絵メテオ結晶スプライト＋ピクセル軌道＆破砕ピラー）
    for (const m of this.meteors) {
      if (m.timer < 0) continue;
      const mainCol = m.parryable ? '#ffe055' : '#ff3366';
      const meteorSpr = m.parryable ? spr.meteorGold : spr.meteorRed;
      const fallAng = Math.atan2(m.ty - m.sy, m.tx - m.sx) - Math.PI / 2;

      if (m.timer < m.warnDur) {
        const prog = clamp(m.timer / m.warnDur, 0, 1);
        BossUtil.drawDangerZone(ctx, m.tx, gy, m.r * 1.6, 12, prog, !m.parryable);
        ctx.save();
        // ピクセルドット点線軌道
        const steps = 10;
        for (let s = 1; s < steps; s++) {
          const u = s / steps;
          const dx = Math.round(lerp(m.sx, m.tx, u));
          const dy = Math.round(lerp(m.sy, gy, u));
          ctx.fillStyle = s % 2 === 0 ? mainCol : '#ffffff';
          ctx.globalAlpha = 0.28 + prog * 0.55;
          ctx.fillRect(dx - 1, dy - 1, 2, 2);
        }
        // 発射元での星門チャージアニメーション
        BossUtil.drawTelegraphRing(ctx, m.sx, m.sy, prog, !m.parryable);
        const sc = 0.45 + prog * 0.55;
        ctx.translate(Math.round(m.sx), Math.round(m.sy));
        ctx.rotate(fallAng);
        ctx.globalAlpha = 0.75 + prog * 0.25;
        ctx.drawImage(
          meteorSpr,
          -Math.round((meteorSpr.width * sc) / 2),
          -Math.round((meteorSpr.height * sc) / 2),
          Math.round(meteorSpr.width * sc),
          Math.round(meteorSpr.height * sc)
        );
        ctx.restore();
      } else if (m.timer < m.warnDur + m.fallDur) {
        ctx.save();
        for (let ti = 0; ti < m.trail.length; ti++) {
          const tp = m.trail[ti];
          const a = ((ti + 1) / m.trail.length) * 0.72;
          ctx.fillStyle = m.parryable ? `rgba(255, 224, 85, ${a})` : `rgba(255, 68, 119, ${a})`;
          const tr = Math.max(2, Math.round(7 * ((ti + 1) / m.trail.length)));
          ctx.fillRect(Math.round(tp.x - tr), Math.round(tp.y - tr), tr * 2, tr * 2);
        }
        ctx.translate(Math.round(m.x), Math.round(m.y));
        ctx.rotate(fallAng);
        ctx.drawImage(meteorSpr, -Math.round(meteorSpr.width / 2), -Math.round(meteorSpr.height / 2));
        ctx.restore();
      } else {
        // 着弾時のドット絵クリスタル炸裂バースト
        const bp = clamp((m.timer - (m.warnDur + m.fallDur)) / m.burstDur, 0, 1);
        const alpha = 1 - bp;
        const tx = Math.round(m.tx);
        const burstH = Math.max(6, Math.round(m.r * 1.45 * (1 - bp * 0.65)));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = m.reflected ? '#66ffff' : mainCol;
        ctx.fillRect(tx - Math.round(m.r * 0.45), gy - burstH, Math.round(m.r * 0.9), burstH);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tx - Math.round(m.r * 0.2), gy - Math.round(burstH * 0.8), Math.round(m.r * 0.4), Math.round(burstH * 0.8));
        for (let s = -2; s <= 2; s++) {
          const sx = tx + s * Math.round(m.r * 0.34);
          const sh = Math.round(burstH * (0.45 + (1 - Math.abs(s) * 0.2) * 0.4));
          ctx.fillStyle = s % 2 === 0 ? '#ffffff' : mainCol;
          ctx.fillRect(sx - 2, gy - sh - Math.round(bp * 12), 4, 4);
        }
        ctx.restore();
      }
    }

    // 9. 万華花雷・浮遊ルーン機雷（ドット絵花結晶＋回転ピクセル危険枠＋開花爆裂スプライト）
    for (const mn of this.mines) {
      if (mn.timer < 0) continue;
      const isDeploying = mn.timer < mn.deployDur;
      const blastStart = mn.deployDur + mn.warnDur;
      const curX = isDeploying ? lerp(mn.startX, mn.x, easeOut(mn.timer / mn.deployDur)) : mn.x;
      const curY = isDeploying ? lerp(mn.startY, mn.y, easeOut(mn.timer / mn.deployDur)) : mn.y;
      const mx = Math.round(curX);
      const my = Math.round(curY);
      const mainCol = mn.parryable ? '#ffe055' : '#ff3377';
      const mineSpr = mn.parryable ? spr.mineGold : spr.mineRed;
      const bloomSpr = mn.parryable ? spr.mineBloomGold : spr.mineBloomRed;

      ctx.save();
      if (mn.timer < blastStart) {
        const warnP = isDeploying ? 0 : clamp((mn.timer - mn.deployDur) / mn.warnDur, 0, 1);
        // 8方向ドット絵危険境界ピクセル（スムースベクター円ではなくドット絵世界観に統一）
        for (let k = 0; k < 8; k++) {
          const a = mn.rot * 0.7 + (k * Math.PI) / 4;
          const bx = Math.round(mx + Math.cos(a) * mn.r);
          const by = Math.round(my + Math.sin(a) * mn.r);
          ctx.fillStyle = k % 2 === 0 ? mainCol : '#ffffff';
          ctx.globalAlpha = isDeploying ? 0.35 : 0.55 + warnP * 0.45;
          ctx.fillRect(bx - 2, by - 2, 4, 4);
        }

        if (!isDeploying && warnP > 0.1) {
          BossUtil.drawTelegraphRing(ctx, curX, curY, warnP, !mn.parryable);
        }

        const pulse = isDeploying ? 0.65 : 0.85 + Math.sin(mn.timer * 0.35) * 0.12 + warnP * 0.2;
        const dw = Math.round(mineSpr.width * pulse);
        const dh = Math.round(mineSpr.height * pulse);
        ctx.translate(mx, my);
        ctx.rotate(mn.rot);
        ctx.globalAlpha = 1;
        ctx.drawImage(mineSpr, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      } else {
        const bp = clamp((mn.timer - blastStart) / mn.activeDur, 0, 1);
        const alpha = 1 - bp;
        const sc = 0.85 + bp * 0.48;
        const dw = Math.round(bloomSpr.width * sc);
        const dh = Math.round(bloomSpr.height * sc);
        ctx.globalAlpha = alpha;
        ctx.translate(mx, my);
        ctx.rotate(mn.rot * 1.4);
        ctx.drawImage(bloomSpr, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const sx = Math.round(Math.cos(a) * mn.r * (0.6 + bp * 0.5));
          const sy = Math.round(Math.sin(a) * mn.r * (0.6 + bp * 0.5));
          ctx.fillStyle = mn.reflected ? '#66ffff' : '#ffffff';
          ctx.fillRect(sx - 2, sy - 2, 4, 4);
        }
      }
      ctx.restore();
    }
  },

  draw(ctx: CanvasRenderingContext2D, gameState: string, movieTimer: number) {
    const spr = ensureSprites();
    const gy = GY();
    const st = this.stateTimer ?? 0;

    // 登場ムービー専用エフェクト（大魔法陣・噴出する巨根・空間の裂け目）
    if (gameState === 'MOVIE') {
      if (this.introSigilProg > 0.02) {
        const sx = Math.round(this.x);
        const rad = Math.round(104 * this.introSigilProg);
        ctx.save();
        ctx.strokeStyle = '#44ffaa';
        ctx.globalAlpha = 0.78 * this.introSigilProg;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(sx, gy - 2, rad, Math.round(rad * 0.14), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(sx, gy - 2, Math.round(rad * 0.68), Math.round(rad * 0.09), 0, 0, Math.PI * 2);
        ctx.stroke();
        // 魔法陣から立ち昇る光の柱カーテン
        if (movieTimer >= 36 && movieTimer <= 178) {
          ctx.fillStyle = 'rgba(72, 255, 185, 0.16)';
          ctx.fillRect(sx - Math.round(rad * 0.45), 0, Math.round(rad * 0.9), gy);
        }
        ctx.restore();
      }

      // 魔法陣から噴出する巨根柱（第2〜第4幕）
      if (movieTimer >= 42 && movieTimer <= 204 && this.introRootScale > 0.08) {
        const sx = Math.round(this.x);
        const fade = movieTimer > 165 ? clamp(1 - (movieTimer - 165) / 36, 0, 1) : 1;
        const rootH = Math.round(126 * this.introRootScale);
        ctx.save();
        ctx.globalAlpha = 0.92 * fade;
        const rootOffsets = [-38, -16, 16, 38];
        for (let ri = 0; ri < rootOffsets.length; ri++) {
          const rx = sx + rootOffsets[ri];
          const w = ri === 1 || ri === 2 ? 12 : 8;
          const h = Math.round(rootH * (ri === 1 || ri === 2 ? 1.0 : 0.78));
          const bend = (ri < 2 ? -1 : 1) * (10 + Math.sin(movieTimer * 0.1 + ri) * 4);
          ctx.fillStyle = '#184434';
          ctx.fillRect(rx - Math.round(w / 2), gy - h, w, h);
          ctx.fillStyle = '#2d7d57';
          ctx.fillRect(rx - Math.round(w * 0.35), gy - h + 4, Math.max(2, Math.round(w * 0.65)), Math.max(0, h - 4));
          // 黄金ルーン脈と先端棘
          ctx.fillStyle = '#66ffbb';
          for (let ry = gy - 12; ry > gy - h + 10; ry -= 16) {
            ctx.fillRect(rx + Math.round(bend * 0.15) - 1, ry, 2, 6);
          }
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(rx - 2, gy - h - 4, 4, 6);
        }
        ctx.restore();
      }

      if (this.introRiftProg > 0.02) {
        const rx = Math.round(this.x);
        const ry = 28;
        const h = Math.round(44 * this.introRiftProg);
        const w = Math.round(16 * this.introRiftProg);
        ctx.save();
        ctx.fillStyle = '#44eeff';
        ctx.globalAlpha = 0.75 * this.introRiftProg;
        ctx.fillRect(rx - w, ry - h / 2, w * 2, h);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(rx - Math.max(2, Math.round(w * 0.35)), ry - h / 2, Math.max(4, Math.round(w * 0.7)), h);
        ctx.restore();
      }
    }

    if (this.phase === 1 || this.state === 'SPLITTING') {
      const splitFade = this.state === 'SPLITTING' ? clamp(1 - (st - 32) / 18, 0, 1) : 1;
      if (splitFade > 0.02) {
        ctx.save();
        if (gameState === 'MOVIE' && movieTimer < 105) {
          ctx.beginPath();
          ctx.rect(0, 0, WW(), gy);
          ctx.clip();
        }
        ctx.globalAlpha = splitFade;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.fillRect(Math.round(this.x - 36), gy - 4, 72, 5);

        const warnCol =
          this.state === 'ATTACK' && this.currentPattern === 'PETAL_VORTEX_SLASH' && st >= 46 && st < 72
            ? '#ffe055'
            : this.state === 'ATTACK' && (this.currentPattern === 'FLOWER_SIGIL_BLOOM' || this.currentPattern === 'ASTRAL_CROSS_PRISM')
              ? '#ff3344'
              : null;

        const isMovieSplitCore = gameState === 'MOVIE' && movieTimer < 150;
        if (!isMovieSplitCore) {
          this.drawRuneRings(ctx, this.x, this.y, this.ringAngle, false, warnCol);
        }
        this.drawTentacles(ctx, this.tentacles, spr, this.hitFlash);
        this.drawBlossomBody(
          ctx,
          this.x,
          this.y,
          this.petalOpen,
          this.partBreaker.isBroken('PETAL_ARMOR'),
          this.hitFlash,
          spr,
          false,
          isMovieSplitCore
        );

        // 登場演出第3幕：空の裂け目から降臨するコア＋ルーン環
        if (isMovieSplitCore && this.introCoreAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = this.introCoreAlpha;
          this.drawRuneRings(ctx, this.x, this.introCoreY, this.ringAngle * 1.4, true, null, 0.85);
          ctx.drawImage(
            spr.coreGemP1,
            Math.round(this.x - spr.coreGemP1.width / 2),
            Math.round(this.introCoreY - spr.coreGemP1.height / 2)
          );
          ctx.restore();
        }

        // 6枚の公転／展開花弁ビット（展開時は本体と光のルーン糸で連結＋予兆リング表示）
        if (!(gameState === 'MOVIE' && movieTimer < 156)) {
          for (let bi = 0; bi < this.bits.length; bi++) {
            const b = this.bits[bi];
            if (this.bitMode === 'SALVO_ARC' || (this.bitMode === 'PRISM_MOUNT' && (bi === 0 || bi === 1))) {
              ctx.save();
              ctx.strokeStyle = this.bitMode === 'PRISM_MOUNT' ? 'rgba(255, 70, 100, 0.45)' : 'rgba(255, 224, 90, 0.38)';
              ctx.lineWidth = 1.2;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(Math.round(this.x), Math.round(this.y));
              ctx.lineTo(Math.round(b.x), Math.round(b.y));
              ctx.stroke();
              ctx.restore();
            }
            const bitSpr = this.vortexActive || b.telegraph === 'YELLOW' ? spr.bitPetalGold : spr.bitPetal;
            ctx.drawImage(bitSpr, Math.round(b.x - bitSpr.width / 2), Math.round(b.y - bitSpr.height / 2));
            if (b.telegraph !== 'NONE') {
              const isRed = b.telegraph === 'RED';
              BossUtil.drawTelegraphRing(ctx, b.x, b.y, b.telegraphProg, isRed);
              if (b.telegraphProg > 0.45) {
                BossUtil.drawWindupCross(ctx, b.x, b.y, isRed);
              }
            }
          }
        }

        if (this.state === 'ATTACK' && this.currentPattern === 'PETAL_VORTEX_SLASH') {
          if (st < 46) {
            BossUtil.drawTelegraphRing(ctx, this.x, this.y, st / 46, true);
          } else if (st < 72) {
            BossUtil.drawTelegraphRing(ctx, this.x, this.y, (st - 46) / 26, false);
            BossUtil.drawWindupCross(ctx, this.x, this.y, false);
          }
        }
        if (this.state === 'ATTACK' && this.currentPattern === 'SKYROOT_METEOR_SLAM' && st < 46) {
          BossUtil.drawDangerZone(ctx, this.slamTargetX, gy, 92, 16, clamp(st / 45, 0, 1), true);
        }
        ctx.restore();
      }
    }

    if (this.phase === 2 && (this.state !== 'SPLITTING' || st >= 38)) {
      const p2Alpha = this.state === 'SPLITTING' ? clamp((st - 38) / 22, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = p2Alpha;

      if (this.state !== 'DEAD') {
        ctx.save();
        ctx.strokeStyle = this.astral.stalledTimer > 0 ? 'rgba(255, 224, 85, 0.42)' : 'rgba(85, 255, 210, 0.3)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(Math.round(this.flora.x), Math.round(this.flora.y));
        ctx.lineTo(Math.round(this.astral.x), Math.round(this.astral.y));
        ctx.stroke();
        ctx.restore();
      }

      // ① 翠花の霊花冠・エルダ（翠玉ルーン環＋展開する外殻花弁翼＋気高い王冠守護精ボディ）
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(Math.round(this.flora.x - 32), gy - 4, 64, 5);
      const floraWarn =
        this.state === 'ATTACK' && (this.currentPattern === 'P2_BIT_PRISM_CROSSFIRE' || this.currentPattern === 'P2_THORN_AND_SWEEP')
          ? '#ff3344'
          : this.state === 'ATTACK' && this.currentPattern === 'P2_KALEIDOSCOPE_FINALE' && st >= 34 && st < 58
            ? '#ffe055'
            : null;
      this.drawRuneRings(ctx, this.flora.x, this.flora.y, -this.ringAngle * 0.9, false, floraWarn, 0.74);
      this.drawTentacles(ctx, this.flora.tentacles, spr, this.flora.hitFlash);

      ctx.save();
      ctx.translate(Math.round(this.flora.x), Math.round(this.flora.y));
      ctx.rotate(this.flora.tilt);
      if (this.flora.hitFlash > 0) ctx.filter = 'brightness(2.2)';

      // 背面の外殻樹皮花弁ウイング（第1形態と統一感のある鎧花弁）
      const fOpen = this.flora.open;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * (10 + fOpen * 6), 4);
        ctx.rotate(side * (0.55 + fOpen * 0.35));
        ctx.drawImage(spr.petalOuterBroken, -Math.round(spr.petalOuterBroken.width / 2), -spr.petalOuterBroken.height + 12);
        ctx.restore();

        ctx.save();
        ctx.translate(side * (6 + fOpen * 4), -4);
        ctx.rotate(side * (1.02 + fOpen * 0.38));
        ctx.drawImage(spr.petalOuter, -Math.round(spr.petalOuter.width / 2), -spr.petalOuter.height + 14);
        ctx.restore();
      }

      ctx.drawImage(
        spr.floraCrest,
        -Math.round(spr.floraCrest.width / 2),
        -Math.round(spr.floraCrest.height / 2)
      );
      ctx.restore();

      if (this.state === 'ATTACK' && this.currentPattern === 'P2_BIT_PRISM_CROSSFIRE' && st >= 34 && st < 75) {
        BossUtil.drawDangerZone(ctx, this.slamTargetX, gy, 88, 16, clamp((st - 34) / 41, 0, 1), true);
      }
      if (
        this.state === 'ATTACK' &&
        ((this.currentPattern === 'P2_KALEIDOSCOPE_FINALE' && st >= 34 && st < 58) ||
          (this.currentPattern === 'P2_SIGIL_AND_LANCE' && st >= 18 && st < 38))
      ) {
        BossUtil.drawWindupCross(ctx, this.flora.x, this.flora.y - 8, false);
      }

      // ② 蒼星の核晶・コア（大型回転ルーン環＋結晶コア）
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.fillRect(Math.round(this.astral.x - 24), gy - 3, 48, 3);
      const astralWarn =
        this.astral.orbFlash > 0
          ? '#ffe055'
          : this.state === 'ATTACK' &&
              (this.currentPattern === 'P2_THORN_AND_SWEEP' || this.currentPattern === 'P2_TWIN_VORTEX_CONVERGENCE')
            ? '#ff3344'
            : null;
      this.drawRuneRings(ctx, this.astral.x, this.astral.y, this.astral.ringAngle, true, astralWarn, 0.88);
      this.drawBlossomBody(ctx, this.astral.x, this.astral.y, 0.85, true, this.astral.hitFlash, spr, true);
      ctx.restore();
    }

    if (gameState !== 'TITLE') {
      this.drawEffectsAndProjectiles(ctx);
    }
  },
};
