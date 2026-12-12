import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, HitTarget, PlayerInterface } from '../types';
import { BossUtil, PartBreaker } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) * (1 - clamp(t, 0, 1));
const lerpAngle = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const pointToSeg = BossUtil.pointToSeg;

// 15節の体節プロファイル（頭部=0, 胸胴=1..4, 腹胴=5..12, 尾基部=13, 尾鎌=14）
const SEG_SCALES = [1.0, 1.24, 1.2, 1.13, 1.05, 0.96, 0.9, 0.85, 0.81, 0.77, 0.74, 0.72, 0.7, 0.73, 0.96];
const SEG_SPACINGS = [0, 25, 25, 24, 22, 20, 19, 18, 17, 17, 16, 16, 16, 17, 22];
const DORSAL_FIN_SCALES = [0, 1.06, 1.0, 0.88, 0.72, 0.56];

interface SandwormSpriteSet {
  cranium: HTMLCanvasElement;
  craniumBroken: HTMLCanvasElement;
  upperJaw: HTMLCanvasElement;
  upperJawBroken: HTMLCanvasElement;
  lowerJaw: HTMLCanvasElement;
  lowerJawBroken: HTMLCanvasElement;
  thoraxSeg: HTMLCanvasElement;
  abdomenSeg: HTMLCanvasElement;
  dorsalFin: HTMLCanvasElement;
  dorsalFinBroken: HTMLCanvasElement;
  tail: HTMLCanvasElement;
  tailBroken: HTMLCanvasElement;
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
    // P1: 黄金〜褐色の重厚な外殻キチン / P2: 外殻パージ後の焦げた黒紅皮膚＋灼熱亀裂
    const shades = p2
      ? [
          [22, 10, 14],
          [48, 18, 20],
          [90, 32, 26],
          [142, 56, 36],
        ]
      : [
          [48, 30, 18],
          [94, 62, 34],
          [154, 108, 56],
          [218, 168, 96],
        ];
    const fangShades = p2
      ? [
          [138, 92, 58],
          [190, 134, 82],
          [242, 192, 118],
          [255, 244, 198],
        ]
      : [
          [124, 110, 88],
          [176, 162, 134],
          [224, 212, 182],
          [255, 248, 224],
        ];
    const finShades = p2
      ? [
          [56, 16, 14],
          [116, 34, 22],
          [188, 68, 30],
          [255, 148, 58],
        ]
      : [
          [66, 38, 18],
          [116, 72, 34],
          [174, 118, 54],
          [232, 182, 92],
        ];
    const glowCol = p2 ? [255, 96, 28] : [255, 174, 48];
    const brightCol = [255, 248, 194];
    const outlineCol = p2 ? [12, 6, 8] : [22, 12, 8];

    // 頭部頭蓋（+Xが前、-Yが背面・頭頂、+Yが喉側）
    const makeCranium = (jawBroken: boolean) =>
      PixelArt.buildPart(
        74,
        66,
        (x, y, _w, h) => {
          const cy = y - h / 2;
          const cx = x - 34;

          // 頭頂の後ろ向き角・庇（眉庇）
          if (cx >= -24 && cx <= 18 && cy < -14) {
            const crestTop = -25 - Math.max(0, 6 - cx) * 0.25;
            if (cy >= crestTop && cy <= -14) {
              if (cx < -6 && Math.abs(cy - crestTop) < 3.5) return { type: 'GOLD', shade: 0.92 };
              return { shade: 0.9 - Math.abs(cx) / 48 };
            }
          }

          // 後頭部の甲殻シルエット
          const rx = cx < -4 ? 26 : 23;
          const ry = cx < 6 ? 24 - Math.max(0, -cx - 10) * 0.35 : 22 - (cx - 6) * 0.3;
          if (Math.hypot(cx / rx, cy / Math.max(8, ry)) <= 1.0) {
            // 凶悪な細目（上寄りに配置）
            if (cx >= 2 && cx <= 13 && cy >= -13 && cy <= -6) {
              const eyeDist = Math.abs(cy + 9.5 + (cx - 7) * 0.22);
              if (eyeDist < 2.8) return { type: 'GLOW', bright: p2 };
              return { shade: 0.08 };
            }
            // 喉奥の太陽炉スリット
            if (cx >= 11 && Math.abs(cy) < 11) {
              const coreD = Math.hypot(cx - 16, cy * 0.9);
              if (coreD < 6.5) return { type: 'GLOW', bright: p2 };
              return { shade: 0.12 };
            }
            // 甲殻の継ぎ目
            if (cx < 0 && Math.abs(cx % 10) < 1.5) return { shade: 0.2 };
            if (jawBroken && cx > 6 && Math.abs(cy - 6) < 2) return { type: 'GLOW', bright: true };
            if (p2 && Math.abs(cy - Math.sin(cx * 0.28) * 10) < 1.6) {
              return { type: 'GLOW', bright: true };
            }
            return { shade: clamp(0.95 - (cy + 24) / 56 - Math.abs(cx) / 68, 0.14, 0.98) };
          }
          return null;
        },
        {
          shades,
          altShades: fangShades,
          glowCol,
          brightCol,
          outlineCol,
          cracks: p2 || jawBroken
            ? [
                { x: 18, y: 20, dx: 0.65, dy: 0.35, len: 18, glow: true },
                { x: 24, y: 44, dx: 0.55, dy: -0.4, len: 16, glow: true },
              ]
            : undefined,
        }
      );

    // 独立上顎（ヒンジは左下 (x=8, y=22) 付近、+X方向へ伸び、下辺に牙が並ぶ）
    const makeUpperJaw = (broken: boolean) =>
      PixelArt.buildPart(
        48,
        30,
        (x, y) => {
          const jx = x - 6;
          if (jx < 0 || jx > 38) return null;
          // 欠損時は先端が折れて短くなる
          const maxReach = broken ? 27 : 37;
          if (jx > maxReach) return null;

          // 上顎プレートの上縁・下縁
          const topEdge = 4 + Math.pow(jx / 38, 1.4) * 10;
          const botEdge = 19 - Math.max(0, jx - 24) * 0.28;
          if (y >= topEdge && y <= botEdge) {
            if (broken && jx > maxReach - 4 && (y % 4 < 2)) return { type: 'GLOW', bright: true };
            if (jx > 18 && y < topEdge + 3.5) return { type: 'GOLD', shade: 0.92 - jx / 65 };
            if (p2 && Math.abs(y - 12) < 1.3 && jx < 22) return { type: 'GLOW', bright: true };
            return { shade: clamp(0.94 - (y - topEdge) / 18 - jx / 72, 0.2, 0.98) };
          }

          // 鋭い牙（下向きに突き出す）
          if (y > botEdge && y <= botEdge + 8) {
            const fangDrop = y - botEdge;
            // 最先端の巨大犬歯
            if (!broken && jx >= 25 && jx <= 32) {
              const tipW = 3.6 - fangDrop * 0.42;
              if (Math.abs(jx - 28.5) <= tipW) return { type: 'GOLD', shade: 0.96 - fangDrop * 0.06 };
            }
            // 中間の鋸歯
            const toothPhase = (jx - 6) % 7;
            if (jx >= 7 && jx <= maxReach - 3 && toothPhase < 4.2) {
              const tw = 2.1 - fangDrop * 0.36;
              if (Math.abs(toothPhase - 2.1) <= tw && fangDrop <= 5.5) {
                return { type: 'GOLD', shade: 0.9 - fangDrop * 0.08 };
              }
            }
          }
          return null;
        },
        { shades, altShades: fangShades, glowCol, brightCol, outlineCol }
      );

    // 独立下顎（ヒンジは左上 (x=8, y=7) 付近、+X方向へ伸び、上辺に牙が並ぶ）
    const makeLowerJaw = (broken: boolean) =>
      PixelArt.buildPart(
        46,
        28,
        (x, y) => {
          const jx = x - 6;
          if (jx < 0 || jx > 36) return null;
          const maxReach = broken ? 25 : 35;
          if (jx > maxReach) return null;

          const topEdge = 9 + Math.max(0, jx - 22) * 0.24;
          const botEdge = 23 - Math.pow(jx / 36, 1.4) * 8;
          if (y >= topEdge && y <= botEdge) {
            if (broken && jx > maxReach - 4 && (y % 3 < 2)) return { type: 'GLOW', bright: true };
            if (jx > 16 && y > botEdge - 3) return { type: 'GOLD', shade: 0.84 - jx / 70 };
            if (p2 && Math.abs(y - 16) < 1.2 && jx < 20) return { type: 'GLOW', bright: true };
            return { shade: clamp(0.82 - (y - topEdge) / 16 - jx / 75, 0.16, 0.95) };
          }

          // 上向きの牙
          if (y < topEdge && y >= topEdge - 7) {
            const fangRise = topEdge - y;
            if (!broken && jx >= 23 && jx <= 30) {
              const tipW = 3.2 - fangRise * 0.42;
              if (Math.abs(jx - 26.5) <= tipW) return { type: 'GOLD', shade: 0.95 - fangRise * 0.06 };
            }
            const toothPhase = (jx - 6) % 7;
            if (jx >= 7 && jx <= maxReach - 3 && toothPhase < 4.0) {
              const tw = 2.0 - fangRise * 0.36;
              if (Math.abs(toothPhase - 2.0) <= tw && fangRise <= 5.0) {
                return { type: 'GOLD', shade: 0.88 - fangRise * 0.08 };
              }
            }
          }
          return null;
        },
        { shades, altShades: fangShades, glowCol, brightCol, outlineCol }
      );

    // 胸胴体節（太く重装甲）
    const thoraxSeg = PixelArt.buildPart(
      74,
      74,
      (x, y, _w, h) => {
        const cx = x - 37;
        const cy = y - h / 2;
        // 上下の甲殻棘
        if (Math.abs(cy) > 25 && Math.abs(cy) <= 34 && cx > -12 && cx < 12) {
          const tipH = 34 - Math.max(0, cx + 6) * 0.55;
          if (Math.abs(cy) <= tipH && cx > -9) {
            return { type: 'GOLD', shade: 0.88 - Math.abs(cy) / 44 };
          }
        }
        const d = Math.hypot(cx / 25, cy / 28);
        if (d <= 1.0) {
          if (Math.abs(cx - 10) < 2.2 && Math.abs(cy) < 22) return { type: 'GLOW', bright: p2 };
          if (cx < -13 && Math.abs(cy) < 23) return { shade: 0.2 };
          if (p2 && Math.abs(cy - Math.sin(cx * 0.24) * 11) < 1.7 && cx > -10 && cx < 8) {
            return { type: 'GLOW', bright: true };
          }
          // 腹側の節理（+Y側が少し暗い）
          const ventral = cy > 14 ? 0.18 : 0;
          return { shade: clamp(0.94 - (cy + 28) / 68 - Math.abs(cx) / 56 - ventral, 0.14, 0.98) };
        }
        return null;
      },
      {
        shades,
        altShades: fangShades,
        glowCol,
        brightCol,
        outlineCol,
        cracks: p2 ? [{ x: 24, y: 26, dx: 0.7, dy: 0.4, len: 18, glow: true }] : undefined,
      }
    );

    // 腹胴体節（引き締まった伸縮節）
    const abdomenSeg = PixelArt.buildPart(
      62,
      62,
      (x, y, _w, h) => {
        const cx = x - 31;
        const cy = y - h / 2;
        if (cy < -20 && cy >= -27 && cx > -8 && cx < 8) {
          const tipH = 27 - Math.max(0, cx + 4) * 0.55;
          if (-cy <= tipH && cx > -6) return { type: 'GOLD', shade: 0.82 };
        }
        const d = Math.hypot(cx / 20, cy / 22);
        if (d <= 1.0) {
          if (Math.abs(cx - 8) < 1.8 && Math.abs(cy) < 17) return { type: 'GLOW', bright: p2 };
          if (cx < -10 && Math.abs(cy) < 18) return { shade: 0.22 };
          if (p2 && Math.abs(cy - Math.cos(cx * 0.28) * 7) < 1.5 && cx > -8 && cx < 6) {
            return { type: 'GLOW', bright: true };
          }
          return { shade: clamp(0.9 - (cy + 22) / 58 - Math.abs(cx) / 46, 0.14, 0.96) };
        }
        return null;
      },
      { shades, altShades: fangShades, glowCol, brightCol, outlineCol }
    );

    // 鋸歯状の大型背ビレ（底辺がy=26、上-Yへ反り返って伸びる）
    const makeDorsalFin = (broken: boolean) =>
      PixelArt.buildPart(
        40,
        30,
        (x, y) => {
          const ny = (28 - y) / 26; // 0 (base) .. 1 (tip)
          if (ny < 0 || ny > 1) return null;
          if (broken && ny > 0.56) return null;
          const sweepX = 20 - ny * 11;
          const halfW = (1 - ny * 0.72) * 11;
          if (Math.abs(x - sweepX) <= halfW) {
            // 後ろ側の鋸歯状ノッチ
            if (x < sweepX - halfW + 3 && ny > 0.2 && Math.floor(y) % 5 < 2) return null;
            if (broken && ny > 0.48 && (x % 4 < 2)) return { type: 'GLOW', bright: true };
            if (x > sweepX + halfW - 3.2) return { type: 'GOLD', shade: 0.95 - ny * 0.2 };
            if (p2 && Math.abs(x - sweepX) < 1.6 && ny < 0.78) return { type: 'GLOW', bright: true };
            return { shade: clamp(0.92 - (sweepX - x) / 16 - ny * 0.18, 0.18, 0.98) };
          }
          return null;
        },
        { shades: finShades, altShades: fangShades, glowCol, brightCol, outlineCol }
      );

    // 大型の鎌・棘ブレード尾（+X側が基部、-X側へ鋭く湾曲して伸びる）
    const makeTail = (broken: boolean) =>
      PixelArt.buildPart(
        84,
        60,
        (x, y, _w, h) => {
          const cy = y - h / 2;
          // 接続基部 (x: 52..78)
          if (x >= 52 && x <= 78) {
            const halfH = 19 - (76 - x) * 0.12;
            if (Math.abs(cy) <= halfH) {
              if (x % 9 < 2) return { shade: 0.22 };
              return { shade: clamp(0.88 - Math.abs(cy) / 30, 0.16, 0.96) };
            }
          }
          // 湾曲した砂鎌ブレード (x: 6..54)
          const minX = broken ? 24 : 6;
          if (x >= minX && x < 55) {
            const t = (x - 6) / 49; // 0 (tip) .. 1 (base)
            const halfH = 2.0 + t * 15.5;
            const curveY = cy - Math.pow(1 - t, 1.75) * 6;
            if (Math.abs(curveY) <= halfH) {
              if (broken && x < minX + 4 && Math.abs(curveY) < 6) return { type: 'GLOW', bright: true };
              if (x < 28) return { type: 'GOLD', shade: 0.95 - (28 - x) / 36 };
              // 刃の縁取りハイライト
              if (curveY < -halfH + 3.5) return { type: 'GOLD', shade: 0.9 };
              if (p2 && Math.abs(curveY) < 2.0) return { type: 'GLOW', bright: true };
              return { shade: clamp(0.9 - Math.abs(curveY) / 24, 0.16, 0.96) };
            }
            // 背側の逆棘
            if (x > 22 && x < 46 && curveY < -halfH && curveY >= -halfH - 7) {
              const sp = (x - 22) % 12;
              if (sp < 7 && -curveY - halfH <= 7 - sp * 0.8) return { type: 'GOLD', shade: 0.86 };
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
      cranium: makeCranium(false),
      craniumBroken: makeCranium(true),
      upperJaw: makeUpperJaw(false),
      upperJawBroken: makeUpperJaw(true),
      lowerJaw: makeLowerJaw(false),
      lowerJawBroken: makeLowerJaw(true),
      thoraxSeg,
      abdomenSeg,
      dorsalFin: makeDorsalFin(false),
      dorsalFinBroken: makeDorsalFin(true),
      tail: makeTail(false),
      tailBroken: makeTail(true),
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

interface RoarRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  col: string;
}

interface GroundFire {
  x: number;
  life: number;
  maxLife: number;
  intensity: number;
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
  partBreaker: PartBreaker | null;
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
  recoverDur: number;
  pullDownDur: number;
  isParryable: boolean;
  isUnblockable: boolean;
  hitPlayerThisAttack: boolean;
  underground: boolean;
  surfMode: boolean;
  mouthMode: 'CLOSED' | 'OPEN' | 'BEAM';
  jawOpen: number;
  targetJawOpen: number;
  warnX: number;
  tailAnchorX: number;
  tailSlamX: number;
  tailSlamDone: boolean;
  tailPhase: number;
  roarPushDone: boolean;
  lungeBaseX: number;
  biteSnapDone: boolean;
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
  poseFromSegs: WormSegment[];
  poseFromHeadAng: number;
  poseBlendDur: number;
  boulders: SandBoulder[];
  pillars: SandPillar[];
  sandWaves: SandWaveProj[];
  floorCracks: FloorCrack[];
  sandChunks: SandChunk[];
  roarRings: RoarRing[];
  groundFires: GroundFire[];
  hitFlash: number;
  comboCount: number;
  addPosture(amount: number): void;
  updatePosture(dt: number): void;
  isFatalReady(): boolean;
  getFatalPos(): { x: number; y: number };
  onFatalHit(): void;
  capturePoseStart(blendFrames?: number): void;
  applyPoseBlend(t: number): void;
  moveSegmentsTo(hx: number, hy: number): void;
  poseHalfEmerged(hx: number, hy: number, holeX: number, headAng: number): void;
  posePullOutDown(hx: number, dir: number, settleFrac: number): void;
  poseTailWhip(anchorX: number, dir: number, mode: 'WINDUP' | 'SWEEP' | 'HOLD', prog: number, reach: number): void;
  poseTailSlam(anchorX: number, dir: number, slamX: number, mode: 'WINDUP' | 'SLAM' | 'HOLD', prog: number): void;
  beginBurrowIn(targetX?: number, fromAerial?: boolean): void;
  enterPullOutDown(dur: number, postureGain: number, title: string, knockDir?: number): void;
  triggerRoarWave(player: PlayerInterface | null, applyPush: boolean): void;
  syncHead(): void;
  chooseAttack(player: PlayerInterface): void;
  spawnGroundImpact(impactX: number, chunkCount?: number, col?: string): void;
} = {
  id: 'sandworm',
  name: '砂漠の穿孔王 デザート・イーター',
  subName: 'SANDWORM',
  stageTheme: 'scorching_desert',
  phase2Label: '第2形態：外殻崩壊・熱暴走',
  desc: '砂漠を潜行し、大顎と巨尾で襲いかかる巨大砂漠獣。砂中突進をジャスガで地上へ引きずり出せ！',
  color: '#eeaa44',
  p2Color: '#ff3322',

  x: 680,
  y: 176,
  vx: 0,
  vy: 0,
  angle: Math.PI,
  facing: -1,
  hp: 8200,
  delayedHp: 8200,
  maxHp: 8200,
  posture: 0,
  maxPosture: 240,
  postureDelay: 0,
  fatalTaken: false,
  partBreaker: null,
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
  recoverDur: 20,
  pullDownDur: 72,
  isParryable: false,
  isUnblockable: false,
  hitPlayerThisAttack: false,
  underground: false,
  surfMode: false,
  mouthMode: 'CLOSED',
  jawOpen: 0.08,
  targetJawOpen: 0.08,
  warnX: 480,
  tailAnchorX: 640,
  tailSlamX: 440,
  tailSlamDone: false,
  tailPhase: 0,
  roarPushDone: false,
  lungeBaseX: 640,
  biteSnapDone: false,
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
  poseFromSegs: [],
  poseFromHeadAng: Math.PI,
  poseBlendDur: 0,
  boulders: [],
  pillars: [],
  sandWaves: [],
  floorCracks: [],
  sandChunks: [],
  roarRings: [],
  groundFires: [],
  hitFlash: 0,
  comboCount: 0,
  headPos: { x: 680, y: 176, r: 34 },
  corePos: { x: 680, y: 176, r: 22 },

  isDead() {
    return this.state === 'DEAD';
  },
  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 135;
  },
  skipPhaseChange() {
    this.mouthMode = 'CLOSED';
    this.targetJawOpen = 0.22;
    this.jawOpen = 0.22;
    this.state = 'IDLE';
    this.stateTimer = 0;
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
      this.surfaceMovesLeft = 2;
      this.underground = false;
      this.surfMode = false;
      this.beamActive = false;
      this.vortexActive = false;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 1.0;
      this.jawOpen = 1.0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.comboCount = 0;
      this.vx = -this.facing * 2.0;
      const hx = clamp(this.headPos!.x, 80, WW() - 80);
      this.sandHoleX = clamp(hx - this.facing * 75, 50, WW() - 50);
      this.posePullOutDown(hx, this.facing, 1);
      Sound.bossSlam();
      Effects.triggerHitStop(10, 7);
      Effects.triggerZoom(1.1, 16);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe055', 145, 3);
      this.spawnGroundImpact(this.corePos!.x, 18, '#ffe055');
      Effects.spawnFloatingText(this.corePos!.x, this.corePos!.y - 36, 'STANCE BROKEN!! 太陽炉を貫け！', '#ffe055', 28);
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
      this.stateTimer = Math.max(this.stateTimer ?? 0, 64);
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

  triggerRoarWave(player, applyPush) {
    const rx = this.corePos ? this.corePos.x : this.headPos!.x;
    const ry = this.corePos ? this.corePos.y : this.headPos!.y;
    const col = this.phase === 2 ? '#ff6622' : '#ffbb44';
    Sound.bossRoar();
    Effects.shakeMag = Math.max(Effects.shakeMag, this.phase === 2 ? 8 : 6);
    this.roarRings.push(
      { x: rx, y: ry, r: 16, maxR: 220, life: 0, maxLife: 24, col },
      { x: rx, y: ry, r: 8, maxR: 170, life: -4, maxLife: 20, col: '#fff0aa' }
    );
    Effects.spawnParticles(rx, ry, col, 18, 4.4, 2);

    if (applyPush && player && this.state !== 'PHASE_CHANGE') {
      const dist = Math.hypot(player.x - rx, player.y - 12 - ry);
      if (dist < 220 && player.state !== 'DASH' && player.state !== 'WIRE' && player.invulnTimer <= 0) {
        const pushDir = player.x < rx ? -1 : 1;
        if (player.state === 'PARRY') {
          player.vx = pushDir * 1.4;
          Sound.guard();
          Effects.spawnParticles(player.x, player.y - 12, '#ffe066', 10, 3.0, 1.5);
          Effects.spawnFloatingText(player.x, player.y - 26, '咆哮ガード！', '#ffe066', 19);
        } else {
          player.vx = pushDir * 5.8;
          player.vy = Math.min(player.vy, -1.8);
          Effects.spawnFloatingText(player.x, player.y - 26, '咆哮の風圧！', '#ffaa44', 18);
        }
      }
    }
  },

  enterPullOutDown(dur, postureGain, title, knockDir) {
    const gy = GY();
    const prevX = this.underground ? this.burrowX : this.headPos!.x;
    const hx = clamp(prevX, 82, WW() - 82);
    if (knockDir) this.facing = -knockDir;
    this.capturePoseStart(10);
    this.stance = 'SURFACE';
    this.surfaceMovesLeft = 2;
    this.underground = false;
    this.surfMode = false;
    this.beamActive = false;
    this.vortexActive = false;
    this.isParryable = false;
    this.isUnblockable = false;
    this.comboCount = 0;
    this.mouthMode = 'OPEN';
    this.targetJawOpen = 0.96;
    this.jawOpen = 0.96;
    this.sandHoleX = clamp(hx - this.facing * 92, 50, WW() - 50);

    this.addPosture(postureGain);
    if (this.state !== 'STAGGER') {
      this.state = 'PULL_OUT_DOWN';
      this.stateTimer = 0;
      this.pullDownDur = dur;
      this.vx = (knockDir ?? -this.facing) * 2.2;
      this.posePullOutDown(hx, this.facing, 0);
      this.applyPoseBlend(0);
      Sound.bossSlam();
      Effects.triggerHitStop(11, 7.5);
      Effects.triggerZoom(1.1, 15);
      Effects.addShockwave(hx, gy - 12, '#ffe055', 140, 3.5);
      this.spawnGroundImpact(hx, 20, '#ffe055');
      Effects.spawnFloatingText(hx, gy - 44, title, '#ffe055', 25);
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
    this.maxPosture = 240;
    this.postureDelay = 0;
    this.fatalTaken = false;
    this.partBreaker = null;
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
    this.recoverDur = 20;
    this.pullDownDur = 72;
    this.isParryable = false;
    this.isUnblockable = false;
    this.hitPlayerThisAttack = false;
    this.underground = false;
    this.surfMode = false;
    this.mouthMode = 'CLOSED';
    this.jawOpen = 0.08;
    this.targetJawOpen = 0.08;
    this.tailAnchorX = 680;
    this.tailSlamX = 440;
    this.tailSlamDone = false;
    this.tailPhase = 0;
    this.roarPushDone = false;
    this.lungeBaseX = 680;
    this.biteSnapDone = false;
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
    this.roarRings = [];
    this.groundFires = [];
    this.poseFromSegs = [];
    this.poseFromHeadAng = Math.PI;
    this.poseBlendDur = 0;
    this.segments = Array.from({ length: 15 }, () => ({ x: 680, y: GY() + 40, ang: -Math.PI / 2 }));
    this.poseHalfEmerged(this.x, this.y, this.sandHoleX, Math.PI);
    this.syncHead();
  },

  setupMovie() {
    this.reset();
    this.underground = true;
    this.burrowX = 780;
    for (const s of this.segments) {
      s.x = 780;
      s.y = GY() + 70;
    }
    this.syncHead();
  },

  updateMovie(t, flags) {
    const gy = GY();
    for (let i = this.sandChunks.length - 1; i >= 0; i--) {
      const sc = this.sandChunks[i];
      sc.x += sc.vx;
      sc.y += sc.vy;
      sc.vy += 0.24;
      sc.life++;
      if (sc.y >= gy + 2 || sc.life >= sc.maxLife) this.sandChunks.splice(i, 1);
    }
    for (let i = this.roarRings.length - 1; i >= 0; i--) {
      const rr = this.roarRings[i];
      rr.life++;
      if (rr.life >= rr.maxLife) this.roarRings.splice(i, 1);
    }

    if (t < 65) {
      // 遠景の震動と連続砂噴出
      Effects.camX = lerp(Effects.camX, 340, 0.06);
      this.underground = true;
      this.burrowX = 760;
      if (t === 18 || t === 36 || t === 54) {
        const gx = t === 18 ? 500 : t === 36 ? 600 : 695;
        Sound.bossStep();
        Effects.shakeMag = Math.max(Effects.shakeMag, 3.5);
        this.spawnGroundImpact(gx, 12, '#f2b552');
      }
    } else if (t < 115) {
      // 巨大な背ビレが砂面を切り裂いて往復走行
      this.underground = true;
      const p = (t - 65) / 50;
      this.burrowX = p < 0.55 ? lerp(790, 520, p / 0.55) : lerp(520, 680, (p - 0.55) / 0.45);
      this.facing = p < 0.55 ? -1 : 1;
      Effects.camX = lerp(Effects.camX, 380, 0.08);
      if (Math.random() < 0.85) {
        Effects.spawnParticles(this.burrowX + (Math.random() - 0.5) * 26, gy - 4, '#f2b552', 3, 2.8, 2);
        Effects.shakeMag = Math.max(Effects.shakeMag, 2.8);
      }
    } else if (t < 168) {
      // 大砂爆発ブリーチング跳躍〜叩きつけ着地
      this.underground = false;
      this.facing = -1;
      const p = (t - 115) / 53;
      this.jawOpen = p < 0.65 ? lerp(0.2, 0.95, p / 0.65) : lerp(0.95, 0.25, (p - 0.65) / 0.35);
      this.mouthMode = this.jawOpen > 0.45 ? 'OPEN' : 'CLOSED';
      const hx = lerp(700, 650, p);
      const hy = gy + 24 - Math.sin(p * Math.PI) * 155;
      const ang = p < 0.45 ? -Math.PI * 0.68 : p < 0.72 ? Math.PI * 0.92 : Math.PI * 0.75;
      this.moveSegmentsTo(hx, Math.min(gy - 18, hy));
      this.segments[0].ang = ang;
      if (!flags.landed && t >= 122) {
        flags.landed = true;
        Sound.bossSlam();
        Effects.shakeMag = 7.5;
        Effects.addShockwave(700, gy, '#eeaa44', 150, 3.5);
        this.spawnGroundImpact(700, 20, '#f2b552');
      }
      if (t === 164) {
        Sound.bossSlam();
        Effects.shakeMag = 9;
        Effects.addShockwave(650, gy, '#ffe066', 175, 4);
        this.spawnGroundImpact(650, 22, '#f2b552');
      }
    } else if (t < 228) {
      // 巨体を起こして大顎全開の獣の咆哮
      const p = (t - 168) / 60;
      const hx = 665;
      const hy = lerp(gy - 34, gy - 78, Math.min(1, p * 2.2));
      this.sandHoleX = lerp(this.sandHoleX, 735, 0.14);
      this.poseHalfEmerged(hx, hy, this.sandHoleX, Math.PI + Math.sin(t * 0.35) * 0.06);
      this.jawOpen = p < 0.75 ? lerp(0.3, 1.0, Math.min(1, p * 3)) : lerp(1.0, 0.12, (p - 0.75) / 0.25);
      this.mouthMode = this.jawOpen > 0.45 ? 'OPEN' : 'CLOSED';
      if (!flags.roared && t >= 176) {
        flags.roared = true;
        this.triggerRoarWave(null, false);
        Effects.triggerZoom(1.08, 18);
      }
      const targetCam = Math.max(0, Math.min(WW() - Const.PW, 220 * 0.6 + this.headPos!.x * 0.4 - Const.PW / 2));
      Effects.camX = lerp(Effects.camX, targetCam, 0.08);
    } else {
      this.jawOpen = 0.08;
      this.mouthMode = 'CLOSED';
      return true;
    }
    this.syncHead();
    return false;
  },

  capturePoseStart(blendFrames = 14) {
    this.poseFromSegs = this.segments.map((s) => ({ x: s.x, y: s.y, ang: s.ang }));
    this.poseFromHeadAng = this.segments[0]?.ang ?? this.angle;
    this.poseBlendDur = blendFrames;
  },

  applyPoseBlend(t) {
    if (this.poseBlendDur <= 0 || t >= this.poseBlendDur || this.poseFromSegs.length !== this.segments.length) return;
    const alpha = easeOut(clamp(t / this.poseBlendDur, 0, 1));
    const targetHeadAng = this.segments[0].ang;
    for (let i = 0; i < this.segments.length; i++) {
      this.segments[i].x = lerp(this.poseFromSegs[i].x, this.segments[i].x, alpha);
      this.segments[i].y = lerp(this.poseFromSegs[i].y, this.segments[i].y, alpha);
    }
    this.segments[0].ang = lerpAngle(this.poseFromHeadAng, targetHeadAng, alpha);
    for (let i = 1; i < this.segments.length; i++) {
      const prev = this.segments[i - 1];
      const cur = this.segments[i];
      cur.ang = Math.atan2(prev.y - cur.y, prev.x - cur.x);
    }
    this.x = this.segments[0].x;
    this.y = this.segments[0].y;
    this.angle = this.segments[0].ang;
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
      const spacing = SEG_SPACINGS[i] ?? 18;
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

  // 地上待機・地上技用：尾側を砂に埋めたまま頭〜前胴を鎌首状に露出させる
  poseHalfEmerged(hx, hy, holeX, headAng) {
    const gy = GY();
    const n = this.segments.length;
    const p0 = { x: hx, y: hy };
    const ctrlX = lerp(hx, holeX, 0.45);
    const ctrlY = Math.min(gy - 14, hy + 24);
    const p2 = { x: holeX, y: gy + 135 };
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

  // 引きずり出し／大ダウン用：顎を砂面近くに投げ出し、胸胴〜背ビレを無防備に晒す
  posePullOutDown(hx, dir, settleFrac) {
    const gy = GY();
    const n = this.segments.length;
    const headY = lerp(gy - 42, gy - 20, settleFrac);
    const tailAnchorX = clamp(hx - dir * 165, 36, WW() - 36);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const sx = lerp(hx, tailAnchorX, u);
      const arch = i <= 4 ? Math.sin((i / 4) * Math.PI) * 14 : 0;
      const sy = i < 7 ? gy - 18 - arch * 0.6 : lerp(gy - 16, gy + 70, (i - 6) / (n - 7));
      this.segments[i].x = sx;
      this.segments[i].y = sy;
    }
    this.segments[0].x = hx;
    this.segments[0].y = headY;
    this.segments[0].ang = dir < 0 ? Math.PI - 0.12 : 0.12;
    for (let i = 1; i < n; i++) {
      const prev = this.segments[i - 1];
      const cur = this.segments[i];
      cur.ang = Math.atan2(prev.y - cur.y, prev.x - cur.x);
    }
    this.x = hx;
    this.y = headY;
    this.angle = this.segments[0].ang;
  },

  // 本物の尾を使った薙ぎ払い骨格ソルバ（WINDUP(1) === SWEEP(0), SWEEP(1) === HOLD(0) の連続保証）
  poseTailWhip(anchorX, dir, mode, prog, reach) {
    const gy = GY();
    const p = clamp(prog, 0, 1);
    const n = this.segments.length;

    // 頭〜胸胴 (0..4) は現在位置で低く踏ん張って固定
    for (let i = 0; i <= 4; i++) {
      this.segments[i].x = clamp(anchorX - dir * i * 15, 36, WW() - 36);
      this.segments[i].y = gy - 24 + i * 4.5;
    }
    this.segments[0].ang = dir < 0 ? Math.PI : 0;

    const pivotX = this.segments[4].x;
    const pivotY = this.segments[4].y;
    const coiledTipX = clamp(pivotX - dir * 132, 24, WW() - 24);
    const coiledTipY = gy - 84;
    const coiledCtrlX = clamp(pivotX - dir * 90, 24, WW() - 24);
    const coiledCtrlY = gy - 18;
    const endX = clamp(anchorX + dir * reach, 34, WW() - 34);
    const endY = gy - 13;
    const endCtrlX = clamp(anchorX + dir * (reach * 0.42), 28, WW() - 28);
    const endCtrlY = gy - 26;

    let ctrlX = coiledCtrlX;
    let ctrlY = coiledCtrlY;
    let tipX = coiledTipX;
    let tipY = coiledTipY;

    if (mode === 'WINDUP') {
      const ep = easeOut(p);
      tipX = lerp(pivotX - dir * 24, coiledTipX, ep);
      tipY = lerp(gy - 12, coiledTipY, ep);
      ctrlX = lerp(pivotX - dir * 20, coiledCtrlX, ep);
      ctrlY = lerp(gy - 16, coiledCtrlY, ep);
    } else if (mode === 'SWEEP') {
      // 前半で振り切り、ジャンプ飛び越し可能な低軌道 (gy-13..-26) を描く
      const ep = p < 0.78 ? Math.pow(p / 0.78, 1.45) : 1;
      tipX = lerp(coiledTipX, endX, ep);
      tipY = lerp(coiledTipY, endY, ep) - Math.sin(ep * Math.PI) * 14;
      ctrlX = lerp(coiledCtrlX, endCtrlX, ep);
      ctrlY = lerp(coiledCtrlY, endCtrlY, ep) - Math.sin(ep * Math.PI) * 10;
    } else {
      // HOLD / RECOVER: 尾先が砂上にしばらく残ってから滑らかに潜り戻る
      const retract = clamp(p, 0, 1);
      tipX = lerp(endX, pivotX - dir * 28, retract);
      tipY = lerp(endY, gy + 28, retract);
      ctrlX = lerp(endCtrlX, pivotX - dir * 18, retract);
      ctrlY = lerp(endCtrlY, gy + 14, retract);
    }

    for (let i = 5; i < n; i++) {
      const u = (i - 4) / (n - 5);
      const inv = 1 - u;
      this.segments[i].x = clamp(inv * inv * pivotX + 2 * inv * u * ctrlX + u * u * tipX, 16, WW() - 16);
      this.segments[i].y = inv * inv * pivotY + 2 * inv * u * ctrlY + u * u * tipY;
    }
    for (let i = 1; i < n; i++) {
      const prev = this.segments[i - 1];
      const cur = this.segments[i];
      cur.ang = Math.atan2(prev.y - cur.y, prev.x - cur.x);
    }
    this.x = this.segments[0].x;
    this.y = this.segments[0].y;
    this.angle = this.segments[0].ang;
  },

  // 頭上アーチから地面を砕く巨尾叩きつけ骨格ソルバ（WINDUP(1) === SLAM(0), SLAM(1) === HOLD(0)）
  poseTailSlam(anchorX, dir, slamX, mode, prog) {
    const gy = GY();
    const p = clamp(prog, 0, 1);
    const n = this.segments.length;

    for (let i = 0; i <= 4; i++) {
      this.segments[i].x = clamp(anchorX - dir * i * 13, 36, WW() - 36);
      this.segments[i].y = gy - 26 + i * 4;
    }
    this.segments[0].ang = dir < 0 ? Math.PI : 0;

    const pivotX = this.segments[4].x;
    const pivotY = this.segments[4].y;
    const apexTipX = lerp(anchorX, slamX, 0.56);
    const apexTipY = gy - 148;
    const apexCtrlX = anchorX - dir * 18;
    const apexCtrlY = gy - 120;
    const hitCtrlX = lerp(anchorX, slamX, 0.45);
    const hitCtrlY = gy - 78;

    let ctrlX = apexCtrlX;
    let ctrlY = apexCtrlY;
    let tipX = apexTipX;
    let tipY = apexTipY;

    if (mode === 'WINDUP') {
      const ep = easeOut(p);
      tipX = lerp(pivotX - dir * 24, apexTipX, ep);
      tipY = lerp(gy - 10, apexTipY, ep);
      ctrlX = lerp(pivotX - dir * 30, apexCtrlX, ep);
      ctrlY = lerp(gy - 18, apexCtrlY, ep);
    } else if (mode === 'SLAM') {
      const ep = Math.min(1, p * p);
      tipX = lerp(apexTipX, slamX, ep);
      tipY = lerp(apexTipY, gy - 10, ep);
      ctrlX = lerp(apexCtrlX, hitCtrlX, ep);
      ctrlY = lerp(apexCtrlY, hitCtrlY, ep);
    } else {
      const retract = clamp(p, 0, 1);
      tipX = lerp(slamX, pivotX - dir * 24, retract);
      tipY = lerp(gy - 10, gy + 26, retract);
      ctrlX = lerp(hitCtrlX, pivotX - dir * 14, retract);
      ctrlY = lerp(hitCtrlY, gy + 12, retract);
    }

    for (let i = 5; i < n; i++) {
      const u = (i - 4) / (n - 5);
      const inv = 1 - u;
      this.segments[i].x = clamp(inv * inv * pivotX + 2 * inv * u * ctrlX + u * u * tipX, 16, WW() - 16);
      this.segments[i].y = inv * inv * pivotY + 2 * inv * u * ctrlY + u * u * tipY;
    }
    for (let i = 1; i < n; i++) {
      const prev = this.segments[i - 1];
      const cur = this.segments[i];
      cur.ang = Math.atan2(prev.y - cur.y, prev.x - cur.x);
    }
    this.x = this.segments[0].x;
    this.y = this.segments[0].y;
    this.angle = this.segments[0].ang;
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
    this.targetJawOpen = 0.06;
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
      this.corePos!.x = h.x + Math.cos(h.ang) * 14;
      this.corePos!.y = h.y + Math.sin(h.ang) * 14;
    }
  },

  getWireTargets() {
    if (this.underground) return [];
    const list: Array<{ x: number; y: number; type: string }> = [];
    if (this.headPos!.y <= GY() + 8) {
      list.push({ x: this.headPos!.x, y: this.headPos!.y, type: 'BOSS_HEAD' });
    }
    if (this.segments[3] && this.segments[3].y <= GY() + 8) {
      list.push({ x: this.segments[3].x, y: this.segments[3].y, type: 'BOSS_DORSAL' });
    }
    if (this.segments[12] && this.segments[12].y <= GY() - 28) {
      list.push({ x: this.segments[12].x, y: this.segments[12].y, type: 'BOSS_TAIL' });
    }
    return list;
  },

  getHitTargets() {
    const gy = GY();

    if (this.underground) {
      // 砂面を背ビレで切り裂いて移動中は背ビレを攻撃可能
      const finExposed =
        this.state === 'BURROW_IDLE' ||
        (this.state === 'WINDUP' &&
          (this.currentPattern === 'DORSAL_SURF_CHARGE' ||
            this.currentPattern === 'BREACH_ARCH_LEAP' ||
            this.currentPattern === 'FANG_LUNGE_COMBO'));
      if (!finExposed) return [];
      return [
        {
          id: 'DORSAL',
          x: this.burrowX,
          y: gy - 12,
          r: 22,
          mult: 1.0,
          crit: false,
          postureMult: 0.75,
        },
      ];
    }

    const targets: HitTarget[] = [];

    // 大顎・頭部（弱点部位）
    if (this.headPos!.y <= gy + 16) {
      targets.push({
        id: 'JAW',
        x: this.headPos!.x,
        y: this.headPos!.y,
        r: 33,
        mult: 1.2,
        crit: true,
        postureMult: 1.15,
      });
    }

    // 背ビレ・胸前胴 (1, 3, 5)
    for (const i of [1, 3, 5]) {
      const s = this.segments[i];
      if (s && s.y <= gy + 14) {
        targets.push({
          id: 'DORSAL',
          x: s.x,
          y: s.y - 6,
          r: i <= 3 ? 28 : 24,
          mult: 0.95,
          crit: false,
          postureMult: 0.85,
        });
      }
    }

    // 中〜後胴 (7, 9)
    for (const i of [7, 9]) {
      const s = this.segments[i];
      if (s && s.y <= gy + 12) {
        targets.push({
          id: 'BODY',
          x: s.x,
          y: s.y,
          r: 22,
          mult: 0.9,
          crit: false,
          postureMult: 0.85,
        });
      }
    }

    // 尾 (11, 13, 14)
    for (const i of [11, 13, 14]) {
      const s = this.segments[i];
      if (s && s.y <= gy + 14) {
        targets.push({
          id: 'TAIL',
          x: s.x,
          y: s.y,
          r: i === 14 ? 26 : 22,
          mult: 0.95,
          crit: false,
          postureMult: 0.85,
        });
      }
    }

    return targets;
  },

  onHit(dmg, hitX, hitY, isCrit, label) {
    if (this.state === 'DEAD') return;
    if (this.state === 'STAGGER') dmg = Math.round(dmg * 1.3);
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
      // 第2形態：外殻パージ・熱暴走（火力・速度UP、代わりに体幹上限220へ低下）
      const wasUnderground = this.underground;
      if (!wasUnderground) this.capturePoseStart(12);
      this.phase = 2;
      this.maxPosture = 220;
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
      this.targetJawOpen = 0.92;
      this.jawOpen = 0.72;
      this.isParryable = false;
      this.isUnblockable = false;
      this.comboCount = 0;
      const cx = wasUnderground ? this.burrowX : this.headPos!.x;
      this.burrowX = clamp(cx, 50, WW() - 50);
      this.sandHoleX = clamp(cx - this.facing * 50, 70, WW() - 70);
      this.poseHalfEmerged(clamp(cx, 85, WW() - 85), GY() - 86, this.sandHoleX, this.facing < 0 ? Math.PI : 0);
      if (!wasUnderground) this.applyPoseBlend(0);
      Sound.bossRoar();
      Effects.triggerHitStop(12, 8);
      Effects.triggerFlash(0.55, '#ff4411');
      Effects.addShockwave(this.headPos!.x, this.headPos!.y, '#ff5522', 210, 4);
      this.spawnGroundImpact(this.headPos!.x, 20, '#ff5522');
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 34, '外殻崩壊・熱暴走！！', '#ff5522', 28);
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
      this.targetJawOpen = 0.85;
      Effects.triggerSlowMo(55, 0.25);
      Effects.triggerFlash(0.75, '#ffffff');
      Effects.triggerHitStop(14, 9);
      Sound.ultimate(true);
      Effects.addShockwave(this.headPos!.x, this.headPos!.y, '#ffaa33', 230, 4);
    }
  },

  onParried(knockDir) {
    Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#ffe055', 18, 4.8, 2.2);
    const wasSubterraneanPullout =
      this.stance === 'SUBTERRANEAN' ||
      this.surfMode ||
      this.currentPattern === 'DORSAL_SURF_CHARGE' ||
      this.currentPattern === 'BREACH_ARCH_LEAP';

    if (wasSubterraneanPullout) {
      // ジャスガ引きずり出し：砂中・飛び出し突進を弾いて地上へ叩き伏せる！
      const p2 = this.phase === 2;
      this.enterPullOutDown(p2 ? 40 : 48, 38, 'PARRY!! 砂中から引きずり出した！', knockDir);
      return;
    }

    this.addPosture(28);
    if (this.state !== 'STAGGER') {
      const p2 = this.phase === 2;
      this.comboCount = Math.max(0, this.comboCount - 1);
      if (this.comboCount > 0 && this.currentPattern === 'FANG_LUNGE_COMBO') {
        this.capturePoseStart(12);
        this.hitPlayerThisAttack = false;
        this.biteSnapDone = false;
        this.lungeBaseX = clamp(this.headPos!.x, 75, WW() - 75);
        this.state = 'WINDUP';
        this.stateTimer = 0;
        this.windupDur = p2 ? 20 : 16;
        this.targetJawOpen = 0.94;
        Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 26, 'PARRY!! 体幹削り！', '#ffe055', 22);
      } else {
        this.capturePoseStart(16);
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.recoverDur = this.currentPattern === 'TAIL_WHIP_SWEEP' ? 18 : 14;
        this.vx = knockDir * 2.5;
        this.mouthMode = 'OPEN';
        this.targetJawOpen = 0.55;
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
    this.tailSlamDone = false;
    this.tailPhase = 0;
    this.roarPushDone = false;
    this.biteSnapDone = false;

    const p2 = this.phase === 2;
    const dist = Math.abs(player.x - this.getFocusX(player.x));
    let pool: string[];

    if (this.stance === 'SURFACE') {
      if (dist < 220) {
        pool = ['FANG_LUNGE_COMBO', 'TAIL_WHIP_SWEEP', 'TAIL_OVERHEAD_SLAM', 'SAND_PILLAR_ERUPTION', 'BOULDER_SPIT'];
      } else {
        pool = ['SOLAR_BEAM', 'BOULDER_SPIT', 'TAIL_OVERHEAD_SLAM', 'SAND_PILLAR_ERUPTION'];
      }
      if (p2) pool.push('SOLAR_BEAM', 'BEAST_ROAR');
    } else {
      pool = ['DORSAL_SURF_CHARGE', 'BREACH_ARCH_LEAP', 'SAND_GEYSER_AMBUSH', 'FANG_LUNGE_COMBO'];
      if (p2) pool.push('QUICKSAND_VORTEX', 'BLAZING_BREACH_FRENZY', 'DORSAL_SURF_CHARGE');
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
    this.comboCount = pick === 'FANG_LUNGE_COMBO' ? 2 : pick === 'BREACH_ARCH_LEAP' && p2 ? 2 : 1;

    this.isUnblockable =
      pick === 'SOLAR_BEAM' ||
      pick === 'TAIL_OVERHEAD_SLAM' ||
      pick === 'SAND_GEYSER_AMBUSH' ||
      pick === 'SAND_PILLAR_ERUPTION' ||
      pick === 'QUICKSAND_VORTEX' ||
      pick === 'BLAZING_BREACH_FRENZY' ||
      pick === 'BEAST_ROAR';
    this.isParryable = !this.isUnblockable;

    if (this.stance === 'SURFACE') {
      this.surfaceMovesLeft = Math.max(0, this.surfaceMovesLeft - 1);
    }

    // 地上姿勢からの連続モーション開始点をスナップショット（瞬間移動ゼロ）
    if (!this.underground) {
      const blendF =
        pick === 'SOLAR_BEAM'
          ? 18
          : pick === 'TAIL_WHIP_SWEEP' || pick === 'TAIL_OVERHEAD_SLAM'
            ? 16
            : 14;
      this.capturePoseStart(blendF);
    } else {
      this.poseBlendDur = 0;
    }

    if (pick === 'SOLAR_BEAM') {
      this.windupDur = p2 ? 64 : 54;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 1.0;
      this.beamWidth = p2 ? 20 : 10;
      this.lungeBaseX = clamp(this.headPos!.x, 92, WW() - 92);
      const rawAim = Math.atan2(player.y - 12 - (GY() - 126), player.x - this.lungeBaseX);
      const clampedAim =
        dir < 0 ? clamp(rawAim, Math.PI - 0.85, Math.PI + 0.12) : clamp(rawAim, -0.12, 0.85);
      this.beamSweepDir = dir < 0 ? -1 : 1;
      this.beamAngle = clampedAim - this.beamSweepDir * 0.34;
    } else if (pick === 'DORSAL_SURF_CHARGE') {
      this.windupDur = 32;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 0.78;
      const goRight = this.burrowX < WW() * 0.5;
      this.surfStartX = goRight ? 38 : WW() - 38;
      this.surfEndX = goRight ? WW() - 38 : 38;
      this.facing = goRight ? 1 : -1;
      this.burrowTargetX = this.surfStartX;
    } else if (pick === 'BREACH_ARCH_LEAP') {
      this.windupDur = 30;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 0.85;
      this.burrowTargetX = clamp(player.x + (this.burrowX < player.x ? -185 : 185), 60, WW() - 60);
    } else if (pick === 'SAND_GEYSER_AMBUSH') {
      this.windupDur = 42;
      this.warnX = clamp(player.x, 54, WW() - 54);
      this.targetJawOpen = 0.92;
    } else if (pick === 'FANG_LUNGE_COMBO') {
      this.windupDur = this.stance === 'SUBTERRANEAN' ? 32 : p2 ? 38 : 32;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 0.96;
      this.lungeBaseX = clamp(this.headPos!.x, 75, WW() - 75);
      this.burrowTargetX = clamp(player.x + (player.x < WW() * 0.5 ? 84 : -84), 68, WW() - 68);
    } else if (pick === 'BOULDER_SPIT') {
      this.windupDur = p2 ? 40 : 34;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 0.88;
      this.lungeBaseX = clamp(this.headPos!.x, 75, WW() - 75);
    } else if (pick === 'TAIL_WHIP_SWEEP') {
      this.windupDur = p2 ? 48 : 40;
      this.mouthMode = 'CLOSED';
      this.targetJawOpen = 0.12;
      this.tailAnchorX = clamp(this.headPos!.x, 88, WW() - 88);
    } else if (pick === 'TAIL_OVERHEAD_SLAM') {
      this.windupDur = p2 ? 54 : 46;
      this.mouthMode = 'CLOSED';
      this.targetJawOpen = 0.2;
      this.tailAnchorX = clamp(this.headPos!.x, 86, WW() - 86);
      const maxReach = 210;
      const idealSlam = clamp(player.x, this.tailAnchorX - maxReach, this.tailAnchorX + maxReach);
      this.tailSlamX = clamp(idealSlam, 46, WW() - 46);
    } else if (pick === 'SAND_PILLAR_ERUPTION') {
      this.windupDur = p2 ? 40 : 34;
      this.mouthMode = 'CLOSED';
      this.targetJawOpen = 0.12;
      this.lungeBaseX = clamp(this.headPos!.x, 75, WW() - 75);
    } else if (pick === 'QUICKSAND_VORTEX') {
      this.windupDur = 34;
      this.vortexX = clamp(this.underground ? this.burrowX : this.headPos!.x, 150, WW() - 150);
      this.vortexRadius = 195;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 0.95;
    } else if (pick === 'BLAZING_BREACH_FRENZY') {
      this.windupDur = 30;
      this.warnX = clamp(player.x, 60, WW() - 60);
      this.targetJawOpen = 0.92;
    } else if (pick === 'BEAST_ROAR') {
      this.windupDur = p2 ? 36 : 30;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 0.36;
      this.lungeBaseX = clamp(this.headPos!.x, 75, WW() - 75);
    }

    Sound.bossWarn(this.isUnblockable);
  },

  update(dt, player) {
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 6.0 * dt);
    if (this.beamHitCooldown > 0) this.beamHitCooldown -= dt;

    // 顎の滑らかな補間開閉
    this.jawOpen = lerp(this.jawOpen, this.targetJawOpen, Math.min(1, 0.26 * dt));

    const p2 = this.phase === 2;
    const spd = p2 ? 1.38 : 1.0;
    const dmgMult = p2 ? 1.22 : 1.0;
    const gy = GY();

    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      const fc = this.floorCracks[i];
      fc.life += dt;
      if (fc.life >= fc.maxLife) this.floorCracks.splice(i, 1);
    }

    for (let i = this.roarRings.length - 1; i >= 0; i--) {
      const rr = this.roarRings[i];
      rr.life += dt;
      if (rr.life >= rr.maxLife) this.roarRings.splice(i, 1);
    }

    for (let i = this.sandChunks.length - 1; i >= 0; i--) {
      const sc = this.sandChunks[i];
      sc.x += sc.vx * dt;
      sc.y += sc.vy * dt;
      sc.vy += 0.24 * dt;
      sc.life += dt;
      if (sc.y >= gy + 2 || sc.life >= sc.maxLife) this.sandChunks.splice(i, 1);
    }

    for (let i = this.groundFires.length - 1; i >= 0; i--) {
      const gf = this.groundFires[i];
      gf.life += dt;
      if (Math.random() < 0.32 * gf.intensity) {
        Effects.spawnParticles(gf.x + (Math.random() - 0.5) * 16, gy - 4, p2 ? '#ff6622' : '#ffaa33', 1, 1.9, 1.5, -0.05);
      }
      if (gf.life >= gf.maxLife) this.groundFires.splice(i, 1);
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
          player.receiveAttack(Math.round(28 * dmgMult), b.vx >= 0 ? 1 : -1, b.x, b.y, true, this, () => {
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
        player.registerHit(170, true);
        this.onHit(170, b.x, b.y, true, '砂岩返し 170!!', undefined, 'JAW');
        this.addPosture(24);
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
          player.receiveAttack(Math.round(34 * dmgMult), player.x < pl.x ? -1 : 1, pl.x, gy - 40, false, this);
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
      if (!sw.hitDone && Math.abs(player.x - sw.x) < 22 && player.y > gy - 28) {
        sw.hitDone = true;
        player.receiveAttack(Math.round(30 * dmgMult), sw.vx >= 0 ? 1 : -1, sw.x, gy - 14, true, this);
      }
      if (sw.life <= 0 || sw.x < 10 || sw.x > WW() - 10) {
        this.sandWaves.splice(i, 1);
      }
    }

    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = curT < 85 ? 0.88 : 0.45;
      const thrash = Math.sin(curT * 0.25) * Math.max(0, 1 - curT / 95) * 14;
      this.moveSegmentsTo(this.headPos!.x + thrash * 0.15, Math.min(gy - 10, this.headPos!.y + 1.4 * dt));
      if (Math.random() < 0.72) {
        Effects.spawnParticles(this.headPos!.x + (Math.random() - 0.5) * 90, gy - 24, '#ff6622', 6, 3.6, 2);
      }
      if ((prevT < 40 && curT >= 40) || (prevT < 80 && curT >= 80) || (prevT < 114 && curT >= 114)) {
        const isFinal = curT >= 114;
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, isFinal ? 10 : 5);
        Effects.addShockwave(this.headPos!.x, gy - 12, isFinal ? '#ffe066' : '#ff5522', isFinal ? 210 : 120, isFinal ? 4 : 2.5);
        this.spawnGroundImpact(this.headPos!.x, isFinal ? 22 : 10, isFinal ? '#ffe066' : '#ff6622');
        if (isFinal) {
          Effects.triggerFlash(0.42, '#ffaa44');
          Effects.triggerZoom(1.1, 18);
        }
      }
      this.syncHead();
      return;
    }

    this.stateTimer = (this.stateTimer ?? 0) + dt * spd;
    const t = this.stateTimer;

    if (this.state === 'IDLE') {
      this.underground = false;
      this.surfMode = false;
      this.mouthMode = 'CLOSED';
      this.targetJawOpen = (p2 ? 0.22 : 0.08) + Math.sin(performance.now() * 0.006) * 0.06;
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
      this.applyPoseBlend(t);
      if (t > (p2 ? 6 : 11)) this.chooseAttack(player);
    } else if (this.state === 'BURROW_IN') {
      this.underground = false;
      this.mouthMode = 'CLOSED';
      this.targetJawOpen = 0.05;
      const tail = this.segments[this.segments.length - 1];
      if (this.burrowPhase === 0) {
        const hx = clamp(this.headPos!.x + this.facing * 1.1 * dt, 55, WW() - 55);
        const liftY = lerp(this.headPos!.y, gy - 84, 0.2 * dt);
        const diveAng = this.facing < 0 ? Math.PI * 0.72 : Math.PI * 0.28;
        if (tail && tail.y <= gy + 5) {
          this.moveSegmentsTo(hx, liftY);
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
        this.moveSegmentsTo(nx, ny);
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
      this.underground = true;
      this.surfMode = false;
      const targetX = clamp(player.x, 60, WW() - 60);
      this.facing = targetX >= this.burrowX ? 1 : -1;
      this.burrowX = lerp(this.burrowX, targetX, 0.08 * dt);
      for (const s of this.segments) {
        s.x = this.burrowX;
        s.y = gy + 75;
      }
      if (Math.random() < 0.65) {
        Effects.spawnParticles(this.burrowX + (Math.random() - 0.5) * 26, gy - 2, p2 ? '#ff6622' : '#e09a44', 2, 2.2, 2);
      }
      if (t > (p2 ? 6 : 11)) this.chooseAttack(player);
    } else if (this.state === 'PHASE_CHANGE') {
      // 外殻パージ・熱暴走シネマティック
      this.mouthMode = 'OPEN';
      this.targetJawOpen = t > 40 ? 1.0 : 0.45;
      const targetY = t < 44 ? gy - 82 : gy - 122;
      this.poseHalfEmerged(
        this.headPos!.x,
        lerp(this.headPos!.y, targetY, 0.1 * dt),
        this.sandHoleX,
        this.facing < 0 ? Math.PI : 0
      );
      this.applyPoseBlend(t);
      if (Math.random() < 0.78) {
        Effects.spawnParticles(this.headPos!.x + (Math.random() - 0.5) * 65, this.headPos!.y, '#ff5522', 5, 4.5, 2);
      }
      if (!this.roarPushDone && t >= 44) {
        this.roarPushDone = true;
        this.triggerRoarWave(player, false);
        Effects.triggerZoom(1.12, 24);
        Effects.shakeMag = 9;
        Effects.addShockwave(this.headPos!.x, this.headPos!.y, '#ff5522', 225, 4);
        this.spawnGroundImpact(this.headPos!.x, 22, '#ff5522');
        // 砕け散る外殻プレート破片
        for (let k = 0; k < 22; k++) {
          const ang = -Math.PI * (0.08 + Math.random() * 0.84);
          const sp = 3.2 + Math.random() * 5.0;
          this.sandChunks.push({
            x: this.headPos!.x + (Math.random() - 0.5) * 38,
            y: this.headPos!.y + (Math.random() - 0.5) * 24,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp - 1.5,
            size: k % 3 === 0 ? 4 : 3,
            color: k % 2 === 0 ? '#e6a84c' : '#ff6622',
            life: 0,
            maxLife: 48,
          });
        }
      }
      if (t > 104) {
        this.capturePoseStart(12);
        this.mouthMode = 'CLOSED';
        this.targetJawOpen = 0.22;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'PULL_OUT_DOWN') {
      // ジャスガ引きずり出し・音爆衝撃・部位破壊による無防備ダウン！
      this.underground = false;
      this.surfMode = false;
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 0.96;
      const hx = clamp(this.headPos!.x + this.vx * dt, 82, WW() - 82);
      this.vx *= 0.84;
      this.sandHoleX = lerp(this.sandHoleX, clamp(hx - this.facing * 92, 50, WW() - 50), 0.14 * dt);
      const settle = Math.min(1, t / 14);
      this.posePullOutDown(hx, this.facing, settle);
      this.applyPoseBlend(t);
      if (t >= this.pullDownDur) {
        this.capturePoseStart(14);
        this.mouthMode = 'CLOSED';
        this.targetJawOpen = p2 ? 0.22 : 0.1;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'STAGGER') {
      this.mouthMode = 'OPEN';
      this.targetJawOpen = 1.0;
      const hx = clamp(this.headPos!.x + this.vx * dt, 82, WW() - 82);
      this.posePullOutDown(hx, this.facing, 1);
      this.vx *= 0.85;
      if (t > (p2 ? 74 : 88)) {
        this.mouthMode = 'CLOSED';
        this.targetJawOpen = p2 ? 0.22 : 0.1;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      const pat = this.currentPattern;

      if (pat === 'SOLAR_BEAM') {
        this.mouthMode = 'OPEN';
        this.targetJawOpen = 1.0;
        const prog = clamp(t / Math.max(1, this.windupDur), 0, 1);
        const dir = this.facing;
        const hx = clamp(this.lungeBaseX - dir * easeOut(prog) * 14, 90, WW() - 90);
        const tremor = prog > 0.45 ? Math.sin(t * 1.5) * 1.7 : 0;
        const hy = gy - 126 + tremor;
        this.sandHoleX = lerp(this.sandHoleX, clamp(hx - dir * 48, 50, WW() - 50), 0.12 * dt);
        this.poseHalfEmerged(hx, hy, this.sandHoleX, this.beamAngle);
        this.applyPoseBlend(t);
        if (Math.random() < 0.78) {
          const rAng = Math.random() * Math.PI * 2;
          const dist = lerp(52, 10, prog) + Math.random() * 14;
          const px = this.corePos!.x + Math.cos(rAng) * dist;
          const py = this.corePos!.y + Math.sin(rAng) * dist;
          Effects.spawnParticles(px, py, p2 ? '#ffaa22' : '#ffe677', 2, 1.8, 2, 0);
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
      } else if (pat === 'DORSAL_SURF_CHARGE') {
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
          this.targetJawOpen = 0.78;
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
          const surfSpd = p2 ? 11.0 : 8.6;
          this.vx = this.facing * surfSpd;
          Sound.bossRoar();
          this.spawnGroundImpact(this.surfStartX, 14);
        }
      } else if (pat === 'BREACH_ARCH_LEAP') {
        this.underground = true;
        this.burrowX = lerp(this.burrowX, this.burrowTargetX, 0.16 * dt);
        this.facing = player.x >= this.burrowX ? 1 : -1;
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
          this.targetJawOpen = 0.85;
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
      } else if (pat === 'SAND_GEYSER_AMBUSH') {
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
          this.targetJawOpen = 0.94;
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
      } else if (pat === 'FANG_LUNGE_COMBO') {
        this.targetJawOpen = 0.96;
        if (this.stance === 'SUBTERRANEAN' && this.underground) {
          if (t < this.windupDur * 0.52) {
            this.burrowX = lerp(this.burrowX, this.burrowTargetX, 0.18 * dt);
            this.facing = player.x >= this.burrowX ? 1 : -1;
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
            this.lungeBaseX = clamp(this.burrowX, 75, WW() - 75);
            this.sandHoleX = clamp(this.burrowX - this.facing * 40, 45, WW() - 45);
            this.poseHalfEmerged(this.burrowX, gy - 40, this.sandHoleX, this.facing < 0 ? Math.PI : 0);
            this.spawnGroundImpact(this.burrowX, 12);
          }
        } else {
          // 地上版：現在位置を起点に首を高く後傾させて大きくS字の溜め（砂煙＆牙閃光）
          this.underground = false;
          this.mouthMode = 'OPEN';
          const dir = player.x < this.lungeBaseX ? -1 : 1;
          this.facing = dir;
          const prog = clamp(t / Math.max(1, this.windupDur), 0, 1);
          const coil = easeOut(prog);
          const hx = clamp(this.lungeBaseX - dir * (30 * coil), 58, WW() - 58);
          const hy = gy - lerp(56, 76, coil);
          const rearTilt = dir < 0 ? Math.PI + 0.22 * coil : -0.22 * coil;
          this.sandHoleX = lerp(this.sandHoleX, clamp(this.lungeBaseX - dir * 68, 45, WW() - 45), 0.14 * dt);
          this.poseHalfEmerged(hx, hy, this.sandHoleX, rearTilt);
          this.applyPoseBlend(t);
          if (Math.random() < 0.48) {
            Effects.spawnParticles(this.sandHoleX + (Math.random() - 0.5) * 26, gy - 3, p2 ? '#ff7733' : '#e6a84c', 1, 2.2, 2);
          }
          if (prog > 0.58 && Math.random() < 0.55) {
            Effects.spawnParticles(this.corePos!.x + dir * 12, this.corePos!.y, '#ffe688', 2, 2.0, 1.4, 0);
          }
        }
        if (t >= this.windupDur) {
          this.underground = false;
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.biteSnapDone = false;
          this.vx = this.facing * (p2 ? 8.2 : 6.4);
          Sound.swordSwing();
          this.spawnGroundImpact(this.sandHoleX, 10);
        }
      } else if (pat === 'BOULDER_SPIT') {
        this.mouthMode = 'OPEN';
        this.targetJawOpen = 0.88;
        const dir = player.x < this.headPos!.x ? -1 : 1;
        this.facing = dir;
        const prog = clamp(t / Math.max(1, this.windupDur), 0, 1);
        const coil = easeOut(prog);
        const hx = clamp(this.lungeBaseX - dir * (18 * coil), 70, WW() - 70);
        const hy = gy - lerp(58, 102, coil);
        const aimAng = Math.atan2(player.y - 12 - hy, player.x - hx);
        this.poseHalfEmerged(hx, hy, this.sandHoleX, aimAng);
        this.applyPoseBlend(t);
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
          Effects.spawnParticles(this.corePos!.x, this.corePos!.y, p2 ? '#ff7733' : '#ffbb44', 14, 3.6, 2);
          const cnt = p2 ? 5 : 3;
          const baseAng = Math.atan2(player.y - 14 - this.corePos!.y, player.x - this.corePos!.x);
          for (let k = 0; k < cnt; k++) {
            const spread = (k - (cnt - 1) / 2) * 0.16;
            const bSpd = (p2 ? 4.8 : 4.0) + (k % 2) * 0.4;
            this.boulders.push({
              x: this.corePos!.x,
              y: this.corePos!.y,
              vx: Math.cos(baseAng + spread) * bSpd,
              vy: Math.sin(baseAng + spread) * bSpd - 1.1,
              rot: Math.random() * Math.PI,
              bounced: false,
              reflected: false,
              life: 175,
            });
          }
        }
      } else if (pat === 'TAIL_WHIP_SWEEP') {
        this.mouthMode = 'CLOSED';
        this.targetJawOpen = 0.12;
        const prog = t / Math.max(1, this.windupDur);
        const reach = 215;
        this.poseTailWhip(this.tailAnchorX, this.facing, 'WINDUP', prog, reach);
        this.applyPoseBlend(t);
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.tailPhase = 0;
          Sound.swordSwing();
        }
      } else if (pat === 'TAIL_OVERHEAD_SLAM') {
        this.mouthMode = 'CLOSED';
        this.targetJawOpen = 0.2;
        const prog = t / Math.max(1, this.windupDur);
        if (prog < 0.4) {
          const ideal = clamp(player.x, this.tailAnchorX - 210, this.tailAnchorX + 210);
          this.tailSlamX = lerp(this.tailSlamX, clamp(ideal, 46, WW() - 46), 0.14 * dt);
        }
        this.poseTailSlam(this.tailAnchorX, this.facing, this.tailSlamX, 'WINDUP', prog);
        this.applyPoseBlend(t);
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.tailSlamDone = false;
          Sound.swordSwing();
        }
      } else if (pat === 'SAND_PILLAR_ERUPTION') {
        this.mouthMode = 'CLOSED';
        this.targetJawOpen = 0.14;
        const dir = player.x < this.lungeBaseX ? -1 : 1;
        this.facing = dir;
        const prog = clamp(t / Math.max(1, this.windupDur), 0, 1);
        const crouch = easeOut(prog);
        this.poseHalfEmerged(
          this.lungeBaseX,
          gy - lerp(56, 22, crouch),
          this.sandHoleX,
          dir < 0 ? Math.PI * 0.72 : Math.PI * 0.28
        );
        this.applyPoseBlend(t);
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.bossSlam();
          Effects.shakeMag = 6.5;
          this.spawnGroundImpact(this.headPos!.x, 16);
          const count = p2 ? 5 : 4;
          const startX = clamp(player.x - dir * 110, 50, WW() - 50);
          for (let k = 0; k < count; k++) {
            const px = clamp(startX + dir * k * 76 + (Math.random() - 0.5) * 14, 42, WW() - 42);
            this.pillars.push({
              x: px,
              warnTimer: 38 + k * 8,
              maxWarn: 38 + k * 8,
              activeTimer: 0,
              maxActive: 28,
              hitDone: false,
              scorched: p2,
            });
          }
        }
      } else if (pat === 'QUICKSAND_VORTEX') {
        this.mouthMode = 'OPEN';
        this.targetJawOpen = 0.95;
        if (this.underground && t > this.windupDur * 0.35) {
          this.underground = false;
        }
        if (!this.underground) {
          const hx = lerp(this.headPos!.x, this.vortexX, 0.16 * dt);
          this.sandHoleX = lerp(this.sandHoleX, this.vortexX, 0.16 * dt);
          this.poseHalfEmerged(hx, lerp(this.headPos!.y, gy - 26, 0.16 * dt), this.sandHoleX, -Math.PI / 2);
        } else {
          this.burrowX = lerp(this.burrowX, this.vortexX, 0.16 * dt);
        }
        if (t >= this.windupDur) {
          this.underground = false;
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
          this.targetJawOpen = 0.92;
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
      } else if (pat === 'BEAST_ROAR') {
        this.mouthMode = 'OPEN';
        this.targetJawOpen = 0.36;
        const dir = player.x < this.lungeBaseX ? -1 : 1;
        this.facing = dir;
        const prog = clamp(t / Math.max(1, this.windupDur), 0, 1);
        const rise = easeOut(prog);
        this.poseHalfEmerged(
          this.lungeBaseX,
          gy - lerp(56, 94, rise),
          this.sandHoleX,
          dir < 0 ? Math.PI + 0.18 * rise : -0.18 * rise
        );
        this.applyPoseBlend(t);
        if (t >= this.windupDur) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.targetJawOpen = 1.0;
          this.jawOpen = 0.98;
          this.triggerRoarWave(player, true);
          // 咆哮の砂嵐噴煙と3重目ショックウェーブを追加
          const col = p2 ? '#ff5522' : '#ffbb44';
          this.roarRings.push({ x: this.corePos!.x, y: this.corePos!.y, r: 12, maxR: 255, life: -7, maxLife: 24, col });
          this.spawnGroundImpact(this.headPos!.x, 22, col);
          Effects.shakeMag = Math.max(Effects.shakeMag, p2 ? 9.5 : 7.5);
        }
      }
    } else if (this.state === 'ATTACK') {
      const pat = this.currentPattern;

      if (pat === 'SOLAR_BEAM') {
        const dur = p2 ? 62 : 52;
        this.beamActive = true;
        this.mouthMode = 'BEAM';
        this.targetJawOpen = 1.0;
        this.beamAngle += this.beamSweepDir * (p2 ? 0.0135 : 0.0115) * dt;
        const recoilX = -Math.cos(this.beamAngle) * (3.4 + Math.sin(t * 1.9) * 1.4);
        const recoilY = -Math.sin(this.beamAngle) * 2.6 + Math.cos(t * 2.4) * 1.6;
        const hx = clamp(this.lungeBaseX - this.facing * 14 + recoilX, 85, WW() - 85);
        const hy = gy - 126 + recoilY;
        this.poseHalfEmerged(hx, hy, this.sandHoleX, this.beamAngle);
        this.syncHead();
        const bx1 = this.corePos!.x;
        const by1 = this.corePos!.y;
        const bx2 = bx1 + Math.cos(this.beamAngle) * 620;
        const by2 = by1 + Math.sin(this.beamAngle) * 620;
        Effects.shakeMag = Math.max(Effects.shakeMag, p2 ? 5.2 : 3.2);

        if (Math.sin(this.beamAngle) > 0.04) {
          const hitDist = (gy - by1) / Math.sin(this.beamAngle);
          if (hitDist > 0 && hitDist < 620) {
            const gx = bx1 + Math.cos(this.beamAngle) * hitDist;
            if (gx > 15 && gx < WW() - 15) {
              if (Math.random() < (p2 ? 0.95 : 0.72)) {
                Effects.spawnParticles(gx, gy - 3, p2 ? '#ff6622' : '#ffbb33', p2 ? 4 : 3, 4.0, 2.4, -0.06);
              }
              if (this.groundFires.every((gf) => Math.abs(gf.x - gx) > 16)) {
                if (this.groundFires.length >= 20) this.groundFires.shift();
                this.groundFires.push({ x: gx, life: 0, maxLife: p2 ? 85 : 58, intensity: p2 ? 1.35 : 1.0 });
              }
              if (Math.random() < (p2 ? 0.34 : 0.16)) {
                this.spawnGroundImpact(gx, p2 ? 6 : 4, p2 ? '#ff5522' : '#ffaa33');
              }
            }
          }
        }

        const hitRadius = p2 ? 15 : 10;
        if (this.beamHitCooldown <= 0 && pointToSeg(player.x, player.y - 10, bx1, by1, bx2, by2) < hitRadius) {
          this.beamHitCooldown = 28;
          player.receiveAttack(Math.round(40 * dmgMult), this.facing, player.x, player.y - 10, false, this);
        }
        if (t >= dur) {
          this.capturePoseStart(18);
          this.beamActive = false;
          this.mouthMode = 'OPEN';
          this.targetJawOpen = 0.32;
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.recoverDur = 20;
        }
      } else if (pat === 'DORSAL_SURF_CHARGE') {
        this.surfMode = true;
        this.targetJawOpen = 0.72;
        const nx = clamp(this.headPos!.x + this.vx * dt, 24, WW() - 24);
        const ny = gy - 22 + Math.sin(t * 0.48) * 6;
        this.moveSegmentsTo(nx, ny);
        this.segments[0].ang = this.vx >= 0 ? 0 : Math.PI;
        if (Math.random() < 0.85) {
          Effects.spawnParticles(nx, gy - 3, p2 ? '#ff6622' : '#f2b552', 4, 3.0, 2);
        }
        if (!this.hitPlayerThisAttack) {
          if (Math.hypot(player.x - nx, player.y - 10 - ny) < 35) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(35 * dmgMult), this.vx >= 0 ? 1 : -1, nx, ny, true, this);
          } else {
            for (let i = 1; i <= 7 && i < this.segments.length; i++) {
              const s = this.segments[i];
              if (s.y <= gy + 10 && Math.hypot(player.x - s.x, player.y - 10 - s.y) < 24) {
                this.hitPlayerThisAttack = true;
                player.receiveAttack(Math.round(24 * dmgMult), this.vx >= 0 ? 1 : -1, s.x, s.y, true, this);
                break;
              }
            }
          }
        }
        const reachedFarEdge = this.facing > 0 ? nx >= this.surfEndX : nx <= this.surfEndX;
        if (reachedFarEdge || t >= 120) {
          this.surfMode = false;
          this.beginBurrowIn(nx);
        }
      } else if (pat === 'BREACH_ARCH_LEAP') {
        this.vy += 0.26 * dt;
        const nx = clamp(this.headPos!.x + this.vx * dt, 44, WW() - 44);
        const ny = this.headPos!.y + this.vy * dt;
        this.moveSegmentsTo(nx, ny);
        this.targetJawOpen = this.vy > 1 ? 0.18 : 0.85;
        if (!this.hitPlayerThisAttack) {
          if (Math.hypot(player.x - nx, player.y - 10 - ny) < 35) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(36 * dmgMult), this.vx >= 0 ? 1 : -1, nx, ny, true, this);
          } else {
            for (let i = 1; i <= 7 && i < this.segments.length; i++) {
              const s = this.segments[i];
              if (s.y <= gy + 8 && Math.hypot(player.x - s.x, player.y - 10 - s.y) < 24) {
                this.hitPlayerThisAttack = true;
                player.receiveAttack(Math.round(24 * dmgMult), this.vx >= 0 ? 1 : -1, s.x, s.y, true, this);
                break;
              }
            }
          }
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
            this.beginBurrowIn(nx, true);
          }
        }
      } else if (pat === 'SAND_GEYSER_AMBUSH') {
        this.vy += 0.36 * dt;
        const nx = this.headPos!.x;
        const ny = this.headPos!.y + this.vy * dt;
        this.moveSegmentsTo(nx, ny);
        if (this.vy > -2) {
          this.mouthMode = 'CLOSED';
          this.targetJawOpen = 0.08;
        }
        if (!this.hitPlayerThisAttack) {
          if (Math.hypot(player.x - nx, player.y - 10 - ny) < 34) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(40 * dmgMult), player.x < nx ? -1 : 1, nx, ny, false, this);
          } else if (this.vy < 4) {
            for (let i = 1; i <= 6 && i < this.segments.length; i++) {
              const s = this.segments[i];
              if (s.y <= gy + 8 && Math.hypot(player.x - s.x, player.y - 10 - s.y) < 24) {
                this.hitPlayerThisAttack = true;
                player.receiveAttack(Math.round(26 * dmgMult), player.x < s.x ? -1 : 1, s.x, s.y, false, this);
                break;
              }
            }
          }
        }
        if (this.vy > 0 && ny >= gy - 14) {
          Sound.bossSlam();
          this.spawnGroundImpact(nx, 12);
          this.beginBurrowIn(nx, true);
        }
      } else if (pat === 'FANG_LUNGE_COMBO') {
        const dur = p2 ? 21 : 18;
        const nx = clamp(this.headPos!.x + this.vx * dt, 46, WW() - 46);
        const ny = gy - 28 + Math.sin(t * 0.36) * 5;
        this.sandHoleX = lerp(this.sandHoleX, clamp(nx - this.facing * 52, 45, WW() - 45), 0.14 * dt);
        const biteTilt = this.facing < 0 ? Math.PI - 0.1 : 0.1;
        this.poseHalfEmerged(nx, ny, this.sandHoleX, biteTilt);
        this.vx *= 0.9;
        if (!this.biteSnapDone && t >= 6) {
          this.biteSnapDone = true;
          this.mouthMode = 'CLOSED';
          this.targetJawOpen = 0.04;
          this.jawOpen = 0.04;
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.2);
          Effects.addShockwave(this.corePos!.x, this.corePos!.y, p2 ? '#ff7733' : '#ffe066', 64, 2.5);
          Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#ffe688', 12, 3.8, 1.8);
          this.spawnGroundImpact(this.corePos!.x, 10);
        } else if (!this.biteSnapDone) {
          this.mouthMode = 'OPEN';
          this.targetJawOpen = 0.96;
          if (Math.random() < 0.7) {
            Effects.spawnParticles(this.sandHoleX + (Math.random() - 0.5) * 24, gy - 3, p2 ? '#ff6622' : '#e6a84c', 2, 2.5, 2);
          }
        }
        if (!this.hitPlayerThisAttack && t >= 1.5 && t <= 11 && player.y > gy - 54) {
          if (Math.hypot(player.x - nx, player.y - 12 - ny) < 38) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(32 * dmgMult), this.facing, nx, ny, true, this);
          } else {
            for (let i = 1; i <= 4 && i < this.segments.length; i++) {
              const s = this.segments[i];
              if (s.y <= gy + 8 && Math.hypot(player.x - s.x, player.y - 12 - s.y) < 24) {
                this.hitPlayerThisAttack = true;
                player.receiveAttack(Math.round(21 * dmgMult), this.facing, s.x, s.y, true, this);
                break;
              }
            }
          }
        }
        if (t >= dur) {
          if (this.comboCount > 1) {
            this.capturePoseStart(12);
            this.comboCount--;
            this.hitPlayerThisAttack = false;
            this.biteSnapDone = false;
            this.lungeBaseX = clamp(this.headPos!.x, 75, WW() - 75);
            this.state = 'WINDUP';
            this.stateTimer = 0;
            this.windupDur = p2 ? 20 : 16;
            this.mouthMode = 'OPEN';
            this.targetJawOpen = 0.96;
            Sound.bossWarn(false);
          } else if (this.stance === 'SUBTERRANEAN') {
            this.beginBurrowIn(nx);
          } else {
            this.capturePoseStart(16);
            this.state = 'RECOVER';
            this.stateTimer = 0;
            this.recoverDur = 14;
          }
        }
      } else if (pat === 'BOULDER_SPIT') {
        const recoil = Math.max(0, 1 - t / 10) * 14;
        this.poseHalfEmerged(
          clamp(this.lungeBaseX - this.facing * recoil, 68, WW() - 68),
          lerp(this.headPos!.y, gy - 72, 0.14 * dt),
          this.sandHoleX,
          this.facing < 0 ? Math.PI : 0
        );
        this.mouthMode = t < 8 ? 'OPEN' : 'CLOSED';
        this.targetJawOpen = t < 8 ? 0.76 : 0.08;
        if (t >= 20) {
          this.capturePoseStart(14);
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.recoverDur = 14;
        }
      } else if (pat === 'TAIL_WHIP_SWEEP') {
        const reach = 215;
        const sweepDur = p2 ? 28 : 24;
        const holdDur = p2 ? 18 : 15;
        if (t < sweepDur) {
          this.poseTailWhip(this.tailAnchorX, this.facing, 'SWEEP', t / sweepDur, reach);
          if (t >= sweepDur * 0.24 && t <= sweepDur * 0.86 && !this.hitPlayerThisAttack && player.y > gy - 38) {
            for (let i = 6; i < this.segments.length; i++) {
              const s = this.segments[i];
              if (s.y <= gy + 10 && s.y >= gy - 44 && Math.hypot(player.x - s.x, player.y - 10 - s.y) < 27) {
                this.hitPlayerThisAttack = true;
                player.receiveAttack(Math.round(34 * dmgMult), this.facing, s.x, s.y, true, this);
                break;
              }
            }
          }
          if (this.tailPhase === 0 && t >= sweepDur * 0.72) {
            this.tailPhase = 1;
            const waveCount = p2 ? 2 : 1;
            const tip = this.segments[this.segments.length - 1];
            Sound.bossSlam();
            this.spawnGroundImpact(tip.x, 12);
            for (let w = 0; w < waveCount; w++) {
              this.sandWaves.push({
                x: tip.x + this.facing * w * 18,
                vx: this.facing * (p2 ? 4.6 : 3.8) * (w === 1 ? 0.76 : 1),
                life: 95,
                hitDone: false,
              });
            }
          }
        } else {
          // 尾がしばらく地面に残り、尾狙い反撃のチャンスを作る
          this.poseTailWhip(this.tailAnchorX, this.facing, 'HOLD', (t - sweepDur) / holdDur, reach);
          if (t >= sweepDur + holdDur) {
            this.capturePoseStart(18);
            this.state = 'RECOVER';
            this.stateTimer = 0;
            this.recoverDur = 13;
          }
        }
      } else if (pat === 'TAIL_OVERHEAD_SLAM') {
        const slamDur = p2 ? 20 : 16;
        const holdDur = p2 ? 24 : 20;
        if (t < slamDur) {
          this.poseTailSlam(this.tailAnchorX, this.facing, this.tailSlamX, 'SLAM', t / slamDur);
          if (!this.tailSlamDone && t >= slamDur * 0.85) {
            this.tailSlamDone = true;
            const hitHalfW = 50;
            Sound.bossSlam();
            Effects.shakeMag = Math.max(Effects.shakeMag, 8.5);
            Effects.addShockwave(this.tailSlamX, gy - 8, p2 ? '#ff5522' : '#ffaa33', 120, 3);
            this.spawnGroundImpact(this.tailSlamX, 22);
            if (Math.abs(player.x - this.tailSlamX) < hitHalfW && player.y > gy - 54) {
              player.receiveAttack(
                Math.round(40 * dmgMult),
                player.x < this.tailSlamX ? -1 : 1,
                this.tailSlamX,
                gy - 16,
                false,
                this
              );
            }
          }
        } else {
          if (!this.tailSlamDone) {
            this.tailSlamDone = true;
            Sound.bossSlam();
            this.spawnGroundImpact(this.tailSlamX, 18);
          }
          // 叩きつけ後、尾が地面に刺さって露出する明確な隙
          this.poseTailSlam(this.tailAnchorX, this.facing, this.tailSlamX, 'HOLD', (t - slamDur) / holdDur);
          if (t >= slamDur + holdDur) {
            this.capturePoseStart(18);
            this.state = 'RECOVER';
            this.stateTimer = 0;
            this.recoverDur = 13;
          }
        }
      } else if (pat === 'SAND_PILLAR_ERUPTION') {
        this.poseHalfEmerged(this.headPos!.x, lerp(this.headPos!.y, gy - 46, 0.14 * dt), this.sandHoleX, this.facing < 0 ? Math.PI : 0);
        if (t >= 20) {
          this.capturePoseStart(14);
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.recoverDur = 14;
        }
      } else if (pat === 'QUICKSAND_VORTEX') {
        this.vortexActive = true;
        this.targetJawOpen = 0.96;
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
          this.targetJawOpen = 0.04;
          this.jawOpen = 0.04;
          Sound.bossSlam();
          Effects.triggerHitStop(8, 7);
          Effects.addShockwave(this.vortexX, gy - 12, '#ff4422', 115, 4);
          this.spawnGroundImpact(this.vortexX, 20, '#ff4422');
          if (Math.abs(player.x - this.vortexX) < 62 && player.y > gy - 72) {
            player.receiveAttack(Math.round(42 * dmgMult), player.x < this.vortexX ? -1 : 1, this.vortexX, gy - 20, false, this);
          }
        }
        if (t >= 84) {
          this.vortexActive = false;
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.recoverDur = 15;
        }
      } else if (pat === 'BLAZING_BREACH_FRENZY') {
        if (this.breachPhase === 0) {
          this.vy += 0.38 * dt;
          const nx = clamp(this.headPos!.x + this.vx * dt, 50, WW() - 50);
          const ny = this.headPos!.y + this.vy * dt;
          this.moveSegmentsTo(nx, ny);
          if (!this.hitPlayerThisAttack) {
            if (Math.hypot(player.x - nx, player.y - 10 - ny) < 32) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(34 * dmgMult), player.x < nx ? -1 : 1, nx, ny, false, this);
            } else if (this.vy < 4) {
              for (let i = 1; i <= 7 && i < this.segments.length; i++) {
                const s = this.segments[i];
                if (s.y <= gy + 8 && Math.hypot(player.x - s.x, player.y - 10 - s.y) < 24) {
                  this.hitPlayerThisAttack = true;
                  player.receiveAttack(Math.round(23 * dmgMult), player.x < s.x ? -1 : 1, s.x, s.y, false, this);
                  break;
                }
              }
            }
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
          this.moveSegmentsTo(nx, ny);
          if (!this.hitPlayerThisAttack) {
            if (Math.hypot(player.x - nx, player.y - 10 - ny) < 32) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(34 * dmgMult), player.x < nx ? -1 : 1, nx, ny, false, this);
            } else if (this.vy < 4) {
              for (let i = 1; i <= 7 && i < this.segments.length; i++) {
                const s = this.segments[i];
                if (s.y <= gy + 8 && Math.hypot(player.x - s.x, player.y - 10 - s.y) < 24) {
                  this.hitPlayerThisAttack = true;
                  player.receiveAttack(Math.round(23 * dmgMult), player.x < s.x ? -1 : 1, s.x, s.y, false, this);
                  break;
                }
              }
            }
          }
          if (this.vy > 0 && ny >= gy - 16) {
            this.breachPhase = 3;
            this.stateTimer = 0;
            this.isUnblockable = false;
            this.isParryable = true;
            this.hitPlayerThisAttack = false;
            this.mouthMode = 'OPEN';
            this.targetJawOpen = 0.92;
            Sound.bossWarn(false);
          }
        } else if (this.breachPhase === 3) {
          this.moveSegmentsTo(this.headPos!.x, lerp(this.headPos!.y, gy - 84, 0.16 * dt));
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
          this.moveSegmentsTo(nx, ny);
          if (!this.hitPlayerThisAttack) {
            if (Math.hypot(player.x - nx, player.y - 10 - ny) < 35) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(36 * dmgMult), this.vx >= 0 ? 1 : -1, nx, ny, true, this);
            } else {
              for (let i = 1; i <= 6 && i < this.segments.length; i++) {
                const s = this.segments[i];
                if (s.y <= gy + 8 && Math.hypot(player.x - s.x, player.y - 10 - s.y) < 24) {
                  this.hitPlayerThisAttack = true;
                  player.receiveAttack(Math.round(24 * dmgMult), this.vx >= 0 ? 1 : -1, s.x, s.y, true, this);
                  break;
                }
              }
            }
          }
          if (this.vy > 0 && ny >= gy - 14) {
            Sound.bossSlam();
            this.spawnGroundImpact(nx, 14, '#ff5522');
            this.beginBurrowIn(nx, true);
          }
        }
      } else if (pat === 'BEAST_ROAR') {
        this.targetJawOpen = t < 22 ? 1.0 : 0.28;
        this.poseHalfEmerged(
          this.lungeBaseX,
          gy - 94 + Math.sin(t * 0.45) * 4,
          this.sandHoleX,
          (this.facing < 0 ? Math.PI : 0) + Math.sin(t * 0.52) * 0.1
        );
        if (t < 18 && Math.random() < 0.78) {
          Effects.spawnParticles(this.headPos!.x + (Math.random() - 0.5) * 140, gy - 4, p2 ? '#ff6622' : '#f2b552', 2, 3.4, 2.2, -0.04);
        }
        if (t >= 28) {
          this.capturePoseStart(16);
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.recoverDur = 12;
        }
      } else {
        if (t >= 18) {
          this.capturePoseStart(14);
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.recoverDur = 14;
        }
      }
    } else if (this.state === 'RECOVER') {
      this.isParryable = false;
      this.isUnblockable = false;
      this.beamActive = false;
      this.vortexActive = false;
      this.surfMode = false;
      this.mouthMode = 'CLOSED';
      this.targetJawOpen = p2 ? 0.22 : 0.1;
      const hx = clamp(this.headPos!.x, 75, WW() - 75);
      this.sandHoleX = lerp(this.sandHoleX, clamp(hx - this.facing * 48, 50, WW() - 50), 0.12 * dt);
      this.poseHalfEmerged(hx, lerp(this.headPos!.y, gy - 54, 0.15 * dt), this.sandHoleX, this.facing < 0 ? Math.PI : 0);
      this.applyPoseBlend(t);
      if (t > this.recoverDur) {
        if (this.stance === 'SURFACE' && this.surfaceMovesLeft <= 0) {
          this.beginBurrowIn(hx);
        } else {
          this.capturePoseStart(8);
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

    // 尾叩きつけグラウンド予兆ゾーン
    if (this.state === 'WINDUP' && this.currentPattern === 'TAIL_OVERHEAD_SLAM') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / Math.max(1, this.windupDur));
      BossUtil.drawDangerZone(ctx, this.tailSlamX, gy, 100, 18, prog);
    }

    // 尾薙ぎ払いグラウンド軌道帯予兆（ジャンプ回避／ジャスガ可能な低空帯）
    if (this.state === 'WINDUP' && this.currentPattern === 'TAIL_WHIP_SWEEP') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / Math.max(1, this.windupDur));
      const reach = 215;
      const endX = clamp(this.tailAnchorX + this.facing * reach, 34, WW() - 34);
      const laneX1 = Math.min(this.tailAnchorX, endX);
      const laneW = Math.max(24, Math.abs(endX - this.tailAnchorX));
      ctx.save();
      ctx.fillStyle = 'rgba(255, 200, 55, 0.16)';
      ctx.fillRect(Math.round(laneX1), gy - 22, Math.round(laneW), 22);
      ctx.fillStyle = 'rgba(255, 220, 75, 0.42)';
      const sweepFill = Math.round(laneW * prog);
      const fillStartX = this.facing > 0 ? this.tailAnchorX : this.tailAnchorX - sweepFill;
      ctx.fillRect(Math.round(fillStartX), gy - 22, sweepFill, 22);
      ctx.strokeStyle = '#ffd444';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(laneX1), gy - 22, Math.round(laneW), 22);
      ctx.restore();
    }

    // 砂中移動時の砂盛り・突き出す背ビレ＆地中奇襲予兆
    if (this.underground) {
      if (
        (this.state === 'WINDUP' && (this.currentPattern === 'SAND_GEYSER_AMBUSH' || this.currentPattern === 'BLAZING_BREACH_FRENZY')) ||
        (this.state === 'ATTACK' && this.currentPattern === 'BLAZING_BREACH_FRENZY')
      ) {
        const dur = this.state === 'WINDUP' ? Math.max(1, this.windupDur) : 20;
        const prog = Math.min(1, (this.stateTimer ?? 0) / dur);
        const wx = Math.round(this.warnX);
        BossUtil.drawDangerZone(ctx, wx, gy, 56, 22, prog);
        drawSandMound(wx, Math.round(28 + prog * 14), Math.round(6 + prog * 8));
        BossUtil.drawTelegraphRing(ctx, wx, gy - 16, prog, true);
      } else {
        // 砂面を切り裂いて走る背ビレ！
        const bx = Math.round(this.burrowX);
        const bob = Math.sin(performance.now() * 0.018) * 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, WW(), gy + 1);
        ctx.clip();
        if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';
        ctx.translate(bx, gy - 1 + bob);
        if (this.facing < 0) ctx.scale(-1, 1);
        ctx.scale(1.12, 1.12);
        ctx.drawImage(sp.dorsalFin, -20, -28);
        ctx.restore();

        const pulse = Math.round(Math.sin(performance.now() * 0.02) * 2);
        drawSandMound(this.burrowX, 46 + pulse, 9);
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

    // 太陽ビームの照準＆掃射範囲扇形予兆
    if (this.state === 'WINDUP' && this.currentPattern === 'SOLAR_BEAM') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / Math.max(1, this.windupDur));
      const lx1 = Math.round(this.corePos!.x);
      const ly1 = Math.round(this.corePos!.y);
      const chargeR = Math.max(6, Math.round((1 - prog) * 38 + 6));
      ctx.save();
      ctx.strokeStyle = p2 ? '#ff8822' : '#ffe066';
      ctx.globalAlpha = 0.35 + prog * 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lx1, ly1, chargeR, 0, Math.PI * 2);
      ctx.stroke();

      if (prog > 0.25) {
        const endAng = this.beamAngle + this.beamSweepDir * 0.6;
        const a0 = Math.min(this.beamAngle, endAng);
        const a1 = Math.max(this.beamAngle, endAng);
        ctx.globalAlpha = Math.min(0.24, (prog - 0.25) * 0.32);
        ctx.fillStyle = '#ff3322';
        ctx.beginPath();
        ctx.moveTo(lx1, ly1);
        ctx.arc(lx1, ly1, 480, a0, a1);
        ctx.closePath();
        ctx.fill();

        const lx2 = Math.round(lx1 + Math.cos(this.beamAngle) * 580);
        const ly2 = Math.round(ly1 + Math.sin(this.beamAngle) * 580);
        ctx.globalAlpha = Math.min(1, (prog - 0.25) * 1.25);
        ctx.strokeStyle = '#ff3322';
        ctx.lineWidth = p2 ? 4 : 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(lx1, ly1);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // サンドワーム本体（砂面より上のみ描画クリップ）
    if (!this.underground) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, WW(), gy + 3);
      ctx.clip();
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';

      for (let i = this.segments.length - 1; i >= 1; i--) {
        const s = this.segments[i];
        if (s.y > gy + 28) continue;
        const isTail = i === this.segments.length - 1;
        const sc = SEG_SCALES[i] ?? 0.72;
        const flipY = Math.abs(Math.cos(s.ang)) > 0.08 ? (Math.cos(s.ang) < 0 ? -1 : 1) : this.facing < 0 ? -1 : 1;

        ctx.save();
        ctx.translate(Math.round(s.x), Math.round(s.y));
        ctx.rotate(s.ang);
        ctx.scale(sc, sc * flipY);

        if (isTail) {
          ctx.drawImage(sp.tail, -56, -30);
        } else {
          // 胸胴 (1..4) と 腹胴 (5..13) でメリハリを描き分け
          const segSpr = i <= 4 ? sp.thoraxSeg : sp.abdomenSeg;
          ctx.drawImage(segSpr, -segSpr.width / 2, -segSpr.height / 2);

          // 背ビレを胴の背面（-Y側）へ装着
          const finSc = DORSAL_FIN_SCALES[i] ?? 0;
          if (finSc > 0) {
            ctx.save();
            ctx.translate(-2, -23);
            ctx.scale(finSc, finSc);
            ctx.drawImage(sp.dorsalFin, -20, -26);
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // 頭部＋独立開閉する上下大顎の合成描画
      const h = this.segments[0];
      if (h.y <= gy + 36) {
        const flipY = Math.abs(Math.cos(h.ang)) > 0.08 ? (Math.cos(h.ang) < 0 ? -1 : 1) : this.facing < 0 ? -1 : 1;
        const jawSpread = this.jawOpen;

        ctx.save();
        ctx.translate(Math.round(h.x), Math.round(h.y));
        ctx.rotate(h.ang);
        ctx.scale(1, flipY);

        // 喉奥の灼熱コアグロー（顎が開くほど輝く）
        if (jawSpread > 0.25 || p2) {
          const glowR = 8 + jawSpread * 12;
          ctx.fillStyle = this.mouthMode === 'BEAM' ? '#fffce6' : p2 ? 'rgba(255, 95, 25, 0.85)' : 'rgba(255, 190, 60, 0.72)';
          ctx.beginPath();
          ctx.arc(16, 0, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        // 上顎（ヒンジ回転 -jawSpread * 0.60）
        ctx.save();
        ctx.translate(10, -4);
        ctx.rotate(-jawSpread * 0.6);
        ctx.drawImage(sp.upperJaw, -6, -22);
        ctx.restore();

        // 下顎（ヒンジ回転 +jawSpread * 0.56）
        ctx.save();
        ctx.translate(10, 4);
        ctx.rotate(jawSpread * 0.56);
        ctx.drawImage(sp.lowerJaw, -6, -7);
        ctx.restore();

        // 頭蓋ベース（顎の付け根を覆う）
        ctx.drawImage(sp.cranium, -37, -33);

        ctx.restore();
      }
      ctx.restore();

      // 胴体が砂面を貫通する地点に砂穴・砂盛りリングを描画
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

    // 咆哮風圧リング描画
    for (const rr of this.roarRings) {
      if (rr.life < 0) continue;
      const p = rr.life / rr.maxLife;
      const radius = lerp(rr.r, rr.maxR, easeOut(p));
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - p) * 0.75);
      ctx.strokeStyle = rr.col;
      ctx.lineWidth = p < 0.4 ? 3 : 2;
      ctx.beginPath();
      ctx.arc(Math.round(rr.x), Math.round(rr.y), Math.round(radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 攻撃予兆リング（尾技は尾先に表示）
    if (this.state === 'WINDUP' && !this.underground) {
      const prog = Math.min(1, (this.stateTimer ?? 0) / Math.max(1, this.windupDur));
      const isTailMove = this.currentPattern === 'TAIL_WHIP_SWEEP' || this.currentPattern === 'TAIL_OVERHEAD_SLAM';
      const tailTip = this.segments[13] ?? this.segments[10];
      const tx = isTailMove && tailTip ? tailTip.x : this.headPos!.x;
      const ty = isTailMove && tailTip ? Math.min(gy - 16, tailTip.y) : this.headPos!.y;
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

    // 太陽砲による地上炎上エフェクト
    for (const gf of this.groundFires) {
      const fade = Math.max(0, 1 - Math.max(0, gf.life - gf.maxLife * 0.45) / (gf.maxLife * 0.55));
      const flicker = Math.sin(performance.now() * 0.035 + gf.x * 0.2) * 3;
      const fx = Math.round(gf.x);
      const fh = Math.round((12 + gf.intensity * 6 + flicker) * fade);
      if (fh <= 2) continue;
      ctx.save();
      ctx.globalAlpha = fade * 0.9;
      ctx.fillStyle = p2 ? '#ff4411' : '#ff7722';
      ctx.fillRect(fx - 9, gy - Math.round(fh * 0.55), 18, Math.round(fh * 0.55));
      ctx.fillStyle = '#ffaa22';
      ctx.fillRect(fx - 6, gy - fh, 12, fh);
      ctx.fillStyle = '#fff3aa';
      ctx.fillRect(fx - 2, gy - Math.round(fh * 0.65), 4, Math.round(fh * 0.65));
      ctx.restore();
    }

    // 飛び散るドット砂礫・甲殻破片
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
