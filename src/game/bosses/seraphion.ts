import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import {
  BossEntity,
  BossSpecialHud,
  HitTarget,
  MovieFlags,
  PlayerInterface,
  StageWall,
  TelegraphTone,
  WireTarget,
} from '../types';
import { BossUtil, PartBreaker } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface SeraphionSprites {
  head: HTMLCanvasElement;
  headBroken: HTMLCanvasElement;
  torso: HTMLCanvasElement;
  lowerChassis: HTMLCanvasElement;
  pauldron: HTMLCanvasElement;
  armSeg: HTMLCanvasElement;
  twinBlade: HTMLCanvasElement;
  fusedCleaver: HTMLCanvasElement;
  crystalShard: HTMLCanvasElement;
  wingCrystalA: HTMLCanvasElement;
  wingCrystalB: HTMLCanvasElement;
}

let spritesP1: SeraphionSprites | null = null;
let spritesP2: SeraphionSprites | null = null;

function buildSeraphionSprites(phase2: boolean): SeraphionSprites {
  // Unified with Volcanos P1 steel-navy / antique-gold / astral-cyan palette
  const armorShades = [
    [22, 27, 46],
    [40, 49, 76],
    [72, 88, 126],
    [122, 146, 192],
  ];
  const goldShades = [
    [92, 68, 26],
    [148, 110, 42],
    [212, 164, 62],
    [255, 224, 115],
  ];
  const crystalShades = phase2
    ? [
        [44, 134, 184],
        [88, 198, 238],
        [152, 236, 255],
        [222, 253, 255],
      ]
    : [
        [36, 118, 166],
        [72, 178, 222],
        [134, 226, 250],
        [208, 249, 255],
      ];

  const glowCol = phase2 ? [110, 232, 255] : [76, 212, 255];
  const brightCol = [220, 252, 255];
  const outlineCol = [8, 10, 18];

  // Authentic Volcanos-grade Bayer pixel dithering without random surface noise
  const armorOpts = (cracks?: Array<{ x: number; y: number; dx: number; dy: number; len: number; glow?: boolean }>) => ({
    shades: armorShades,
    altShades: goldShades,
    glowCol,
    brightCol,
    outlineCol,
    noNoise: true,
    noDither: false,
    cracks,
  });

  const crystalOpts = () => ({
    shades: crystalShades,
    altShades: goldShades,
    glowCol,
    brightCol,
    outlineCol,
    noNoise: true,
    noDither: false,
  });

  // 1. 3/4 Facing Diamond Head (-cx = forward toward player), Flared Golden V-Collar & 4-Prong Crown (70x96, drawn at y=-110)
  const makeHead = (broken: boolean) =>
    PixelArt.buildPart(
      70,
      96,
      (x, y, w) => {
        const cx = x - w / 2;
        const ax = Math.abs(cx);
        // Forward-turned 3/4 central ridge (-cx is facing direction toward opponent)
        const ridgeX = -4.0;
        const eyeCx = -4.8;

        // Near/front outer golden crown prong (left/-cx side, closer & slightly higher)
        const inFrontOuterVert = y >= 13 && y <= 63 && cx >= -17.5 && cx <= -13.1;
        const inFrontOuterElbow = y >= 58.5 && y <= 63.5 && cx >= -17.5 && cx <= -8.5;
        if (inFrontOuterVert || inFrontOuterElbow) {
          if ((y >= 15 && y <= 17 && Math.abs(cx + 15.3) <= 0.8) || (y >= 60 && y <= 62 && Math.abs(cx + 15.3) <= 0.9)) {
            return { type: 'GLOW', bright: true };
          }
          if (y === 23 || y === 39 || y === 52) {
            return { type: 'GOLD', shade: 0.12 };
          }
          const bevel = cx > -14.2 ? 0.98 : cx < -16.4 ? 0.42 : 0.82;
          return { type: 'GOLD', shade: clamp(bevel - y / 240, 0.25, 1.0) };
        }

        // Far/rear outer golden crown prong (+cx side, foreshortened slightly inward & shorter)
        const inRearOuterVert = y >= 16 && y <= 63 && cx >= 8.2 && cx <= 12.6;
        const inRearOuterElbow = y >= 58.5 && y <= 63.5 && cx >= 4.2 && cx <= 12.6;
        if (inRearOuterVert || inRearOuterElbow) {
          if (!(broken && y < 40)) {
            if ((y >= 18 && y <= 20 && Math.abs(cx - 10.4) <= 0.8) || (y >= 60 && y <= 62 && Math.abs(cx - 10.4) <= 0.9)) {
              return { type: 'GLOW', bright: true };
            }
            if (y === 26 || y === 41 || y === 53) {
              return { type: 'GOLD', shade: 0.12 };
            }
            const bevel = cx < 9.4 ? 0.78 : cx > 11.4 ? 0.24 : 0.52;
            return { type: 'GOLD', shade: clamp(bevel - y / 240, 0.18, 0.92) };
          }
        }

        // Front inner prong (-cx) & rear inner prong (+cx, tucked closer behind turned forehead)
        const inFrontInner = y >= 23 && y <= 55 && cx >= -10.3 && cx <= -6.7;
        const inRearInner = y >= 25 && y <= 55 && cx >= 0.4 && cx <= 3.8;
        if (inFrontInner || inRearInner) {
          const isFront = inFrontInner;
          const midX = isFront ? -8.5 : 2.1;
          if (y >= (isFront ? 25 : 27) && y <= (isFront ? 27 : 29) && Math.abs(cx - midX) <= 0.8) {
            return { type: 'GLOW', bright: phase2 };
          }
          if (y === 33 || y === 46) {
            return { type: 'GOLD', shade: 0.12 };
          }
          return { type: 'GOLD', shade: isFront ? 0.9 : 0.58 };
        }

        // 3/4 Turned Diamond Head: narrower bright front plane (-cx), broader shaded rear cheek (+cx)
        const dxRidge = cx - ridgeX;
        const ny = Math.abs(y - 62) / 18.5;
        const nx = dxRidge < 0 ? Math.abs(dxRidge) / 9.2 : dxRidge / 16.0;
        if (nx + ny <= 1.0) {
          const eyeDx = cx - eyeCx;
          const eyeNx = eyeDx < 0 ? Math.abs(eyeDx) / 3.4 : eyeDx / 4.8;
          const eyeNy = Math.abs(y - 62) / 7.6;
          const eyeD = eyeNx + eyeNy;
          if (eyeD <= 1.0) {
            return { type: 'GLOW', bright: eyeD < 0.48 };
          }
          if (eyeD <= 1.28) {
            return { shade: 0.06 };
          }
          if (eyeD <= 1.56) {
            return { type: 'GOLD', shade: eyeDx < 0 ? 0.94 : 0.58 };
          }
          if (Math.abs(y - 62) <= 0.8 && Math.abs(dxRidge) >= 6.0) {
            return { shade: 0.14 };
          }
          // Crisp dark jawline seam separating the turned diamond face from the golden collar behind it
          if (nx + ny >= 0.9 && y > 62) {
            return { shade: 0.08 };
          }
          // Prominent front-turned vertical nose/crest ridge highlight
          if (Math.abs(dxRidge) <= 1.1) {
            return { shade: 0.98 };
          }
          if (nx + ny >= 0.84) {
            return { shade: dxRidge < 0 ? 0.98 : 0.34 };
          }
          const planeShade = dxRidge < 0 ? 0.9 - Math.abs(dxRidge) * 0.015 : 0.56 - dxRidge * 0.022;
          return { shade: clamp(planeShade - (y - 44) / 68, 0.2, 0.98) };
        }

        // Flared golden neck-gorget bridging the 3/4 turned head down into the centered chest V-collar
        if (y >= 67 && y <= 91) {
          const collarCx = -2.2 * (1 - (y - 67) / 24);
          const dxCollar = Math.abs(cx - collarCx);
          const collarHalfW =
            y <= 81
              ? 9.2 + ((y - 67) / 14) * 9.2
              : 18.4 * (1 - (y - 81) / 10.5);
          if (dxCollar <= collarHalfW) {
            const claspD = Math.abs(cx - collarCx) / 1.8 + Math.abs(y - 84.5) / 2.3;
            if (claspD <= 1.0) {
              return { type: 'GLOW', bright: claspD < 0.48 };
            }
            if (claspD <= 1.45) {
              return { type: 'GOLD', shade: 0.96 };
            }
            if (nx + ny <= 1.15 && y > 62) {
              return { type: 'GOLD', shade: 0.24 };
            }
            if (y === 77 || (y >= 82 && Math.abs(y - (87 - dxCollar * 0.28)) <= 0.75)) {
              return { type: 'GOLD', shade: 0.14 };
            }
            if (dxCollar >= collarHalfW - 2.0 || y >= 89) {
              return { type: 'GOLD', shade: cx < collarCx ? 0.96 : 0.52 };
            }
            return { type: 'GOLD', shade: clamp(0.86 - (cx - collarCx) / 26 - (y - 67) / 50, 0.22, 0.98) };
          }
        }
        return null;
      },
      armorOpts(
        broken
          ? [
              { x: 34, y: 59, dx: -0.35, dy: 0.9, len: 14, glow: true },
              { x: 26, y: 58, dx: 0.4, dy: 0.75, len: 9, glow: false },
            ]
          : undefined
      )
    );

  // 2. Broad, Stocky Inverted-Triangle Steel Torso with Upward-Sloping Chest Shoulders (118x116, drawn at y=-36 => y=36 is coreY)
  const torso = PixelArt.buildPart(
    118,
    116,
    (x, y, w) => {
      const cx = x - w / 2;
      const ax = Math.abs(cx);

      // Broad, heavy inverted-triangle steel chest whose top edge slopes UPWARD from shoulders toward the neck collar
      if (y >= 6 && y <= 55) {
        const topSlope =
          ax >= 24
            ? 14 - (46 - ax) * 0.24
            : 8.7 - (24 - ax) * 0.11;
        const halfW = 46 - (Math.max(0, y - 14) / 41) * 31.5;
        if (y >= topSlope && ax <= halfW) {
          const coreD = Math.hypot(cx, y - 36);
          // Multi-layered Chest Core Reactor
          if (coreD <= 9.2) {
            return { type: 'GLOW', bright: coreD <= 4.8 };
          }
          if (coreD <= 10.8) {
            return { shade: 0.06 };
          }
          if (coreD <= 16.4) {
            const onAxis = (Math.abs(cx) <= 1.5 || Math.abs(y - 36) <= 1.5) && coreD >= 13.4;
            if (onAxis) return { type: 'GOLD', shade: 0.18 };
            if (coreD <= 12.6) return { type: 'GOLD', shade: 0.96 };
            return { type: 'GOLD', shade: clamp(0.86 - cx / 34 - (y - 20) / 62, 0.25, 0.98) };
          }
          if (coreD <= 18.0) {
            return { shade: 0.1 };
          }

          // Subtle shadow cradle right where the golden V-collar rests on the upper chest peak
          if (y <= 18 && ax <= 19 - (y - 8) * 0.5) {
            return { shade: clamp(0.42 - cx / 44, 0.14, 0.72) };
          }

          // Glowing cyan clavicle energy slits angled along the upward-sloping chest ridge
          if (y >= 16 && y <= 21 && ax >= 22 && ax <= 31 && Math.abs(y - (16 + (ax - 22) * 0.26)) <= 1.0) {
            return { type: 'GLOW', bright: phase2 };
          }

          // Diagonal pectoral plate seam & sternum bevel line
          const pecSeamY = 22 + (40 - ax) * 0.42;
          if (ax >= 17 && Math.abs(y - pecSeamY) <= 0.95) {
            return { shade: 0.1 };
          }
          if (ax <= 1.4 && y >= 50) {
            return { shade: 0.12 };
          }
          if (y <= topSlope + 2.3 || ax >= halfW - 2.4) {
            return { shade: cx < 0 ? 0.98 : 0.46 };
          }
          return { shade: clamp(0.9 - cx / 84 - (y - 8) / 74, 0.2, 0.98) };
        }
      }

      // Stocky armored waist & hip spike with layered abdominal ribs + double-V gold bands + faceted cyan trim
      if (y >= 52 && y <= 104) {
        const halfW =
          y < 66
            ? 14.5 + ((y - 52) / 14) * 9.5
            : Math.max(1.2, 24.0 * (1 - (y - 66) / 38));
        if (ax <= halfW) {
          if (y >= 64 && y <= 92 && ax >= halfW - 2.8) {
            return { type: 'GLOW', bright: ax >= halfW - 1.4 && y < 78 };
          }
          const v1 = 68 - ax * 0.72;
          const v2 = 81 - ax * 0.8;
          const vValley = 74.5 - ax * 0.76;
          const inUpperV = Math.abs(y - v1) <= 3.5 && ax <= 22.5;
          const inLowerV = Math.abs(y - v2) <= 3.7 && ax <= 21.0;

          const beltGemD = ax / 2.8 + Math.abs(y - 70) / 3.6;
          if (beltGemD <= 1.0) {
            return { type: 'GLOW', bright: beltGemD < 0.45 };
          }
          if (beltGemD <= 1.55) {
            return { type: 'GOLD', shade: 0.96 };
          }

          if (Math.abs(y - vValley) <= 1.1 && ax <= 21.0) {
            return { shade: 0.08 };
          }
          if (inUpperV || inLowerV || (y >= 82 && ax >= halfW - 5.2) || y >= 96) {
            const topBevel = (inUpperV && y < v1 - 1.4) || (inLowerV && y < v2 - 1.4);
            return {
              type: 'GOLD',
              shade: clamp((topBevel ? 0.96 : 0.78) - cx / 36 - (y - 56) / 96, 0.22, 0.98),
            };
          }
          if (y <= 64 && y % 4 === 0) {
            return { shade: 0.12 };
          }
          if (ax <= 1.3 && y >= 82 && y <= 95) {
            return { shade: 0.98 };
          }
          return { shade: clamp(0.84 - cx / 38 - (y - 52) / 76, 0.22, 0.98) };
        }
      }
      return null;
    },
    armorOpts([
      { x: 30, y: 28, dx: 0.5, dy: 0.9, len: 16, glow: true },
      { x: 86, y: 26, dx: -0.45, dy: 0.88, len: 15, glow: phase2 },
    ])
  );

  // 3. Separated Left/Right Lower Crystal Crescent Ring Halves & Split Twin Blade-Legs (96x128, drawn at y=+14)
  const lowerChassis = PixelArt.buildPart(
    96,
    128,
    (x, y, w) => {
      const cx = x - w / 2;
      const ax = Math.abs(cx);
      // Clean centerline gap separating both the lower crystal ring halves and the twin blade-legs
      const centerSplitGap = 3.2;

      // Twin separated curved crystal ring halves cradling the waist tip (hole centered at y=40, r=12.0)
      const ringDy = (y - 40) * 0.92;
      const ringD = Math.hypot(cx, ringDy);
      const topNotch = y < 34 && ax < 13.5;
      const centerSplit = ax < centerSplitGap;
      if (!topNotch && !centerSplit && ringD >= 12.0 && ringD <= 29.0 && y <= 62) {
        if (ringD <= 13.8 && y >= 34) {
          return { type: 'GOLD', shade: cx < 0 ? 0.94 : 0.65 };
        }
        if (ringD <= 15.2) {
          return { type: 'GLOW', bright: false, alpha: 244 };
        }
        const ringMid = 20.5;
        if (Math.abs(ringD - ringMid) <= 1.35) {
          return { shade: 0.98, alpha: 244 };
        }
        if (Math.abs(y - 40) <= 0.9 && ringD >= 14.5) {
          return { shade: 0.14, alpha: 236 };
        }
        if (ringD >= 26.2 || (y >= 46 && ax <= centerSplitGap + 1.4)) {
          return { shade: cx < 0 ? 0.98 : 0.62, alpha: 244 };
        }
        const outerFacet = ringD > ringMid ? -0.14 : 0.12;
        return { shade: clamp(0.68 - cx / 52 + outerFacet, 0.14, 0.98), alpha: 226 };
      }

      // Twin separated downward crystal blade-legs aligned cleanly to the split ring gap
      if (y >= 48 && y <= 118) {
        const innerGap = y < 53 ? Math.max(centerSplitGap, 12.0 - (y - 48) * 2.2) : centerSplitGap;
        const t = Math.max(0, (y - 54) / 64);
        const outerEdge = y < 54 ? 24.5 - (y - 48) * 0.5 : 21.5 - t * 17.5;
        if (ax >= innerGap && ax <= outerEdge) {
          const legSpine = innerGap + (outerEdge - innerGap) * 0.44;
          if (Math.abs(ax - legSpine) <= 1.35 && y >= 56 && y <= 108) {
            return { type: 'GLOW', bright: y < 86, alpha: 248 };
          }
          if (Math.abs(y - (58 + (ax - innerGap) * 0.45)) <= 0.9) {
            return { shade: 0.18, alpha: 236 };
          }
          if (ax >= outerEdge - 2.1 || ax <= innerGap + 1.4) {
            return { shade: 0.98, alpha: 246 };
          }
          const sideFacet = ax < legSpine ? 0.16 : -0.16;
          return { shade: clamp(0.64 - cx / 44 - t * 0.18 + sideFacet, 0.14, 0.98), alpha: 226 };
        }
      }
      return null;
    },
    crystalOpts()
  );

  // 4. Broad, Heavy Flat-Topped Angular Wing Pauldron with Framed Cyan Gem & Gold Cuff (72x44, drawn at (-36, -5))
  const pauldron = PixelArt.buildPart(
    72,
    44,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 4 && y <= 21) {
        const leftBound = -31 + ((y - 4) / 17) * 15;
        const rightBound = 19 - ((y - 4) / 17) * 8;
        if (cx >= leftBound && cx <= rightBound) {
          const inGem = y >= 9 && y <= 15 && cx >= -13 + (y - 9) * 0.45 && cx <= -2 - (y - 9) * 0.45;
          if (inGem) {
            return { type: 'GLOW', bright: y <= 11 };
          }
          const inGemFrame = y >= 8 && y <= 16 && cx >= -14.5 + (y - 8) * 0.45 && cx <= -0.5 - (y - 8) * 0.45;
          if (inGemFrame) {
            return y <= 9 ? { type: 'GOLD', shade: 0.92 } : { shade: 0.1 };
          }
          if (y <= 6.4) return { shade: 0.98 };
          if (Math.abs(cx + (y - 4) * 0.9 + 16) <= 0.9) return { shade: 0.12 };
          return { shade: clamp(0.84 - (cx + 12) / 50 - (y - 4) / 42, 0.22, 0.98) };
        }
      }
      if (y > 21 && y <= 31) {
        const t = (y - 21) / 10;
        const leftBound = -16 + t * 4.5;
        const rightBound = 11 - t * 3.0;
        if (cx >= leftBound && cx <= rightBound) {
          if (y <= 22.3) return { shade: 0.08 };
          if (y >= 26.5 && y <= 27.8) return { type: 'GOLD', shade: 0.16 };
          if (y >= 24.0 && y <= 25.8 && cx >= -5.5 && cx <= -2.0) return { type: 'GLOW', bright: false };
          return { type: 'GOLD', shade: clamp(0.88 - cx / 30 - t * 0.22, 0.24, 0.98) };
        }
      }
      return null;
    },
    armorOpts()
  );

  // 5. Muscular Tapered Armored Forearm with Rounded Shoulder Ball-Cap (30x80, drawn at (-15, -4))
  const armSeg = PixelArt.buildPart(
    30,
    80,
    (x, y, w) => {
      const cx = x - w / 2;
      const ax = Math.abs(cx);
      if (y >= 4 && y <= 74) {
        const capHalfW =
          y < 14
            ? Math.sqrt(Math.max(0, 42.25 - (10.5 - y) * (10.5 - y)))
            : 9.0;
        const t = Math.max(0, (y - 14) / 60);
        const halfW = y < 14 ? Math.min(8.8, capHalfW + 1.8) : 9.0 * (1 - t) + 1.8 * t;
        if (ax <= halfW) {
          if (y === 20 || y === 41) return { shade: 0.1 };
          if (y >= 54 && y <= 59) {
            if (y === 54 || y === 59) return { type: 'GOLD', shade: 0.18 };
            return { type: 'GOLD', shade: clamp(0.88 - cx / 12, 0.28, 0.98) };
          }
          if (ax <= 1.3 && y >= 15 && y <= 67) {
            return { type: 'GLOW', bright: y > 52 || phase2 };
          }
          return { shade: clamp(0.88 - cx / 16 - t * 0.22, 0.2, 0.98) };
        }
      }
      return null;
    },
    armorOpts()
  );

  // 6. Larger, Heavier Ring-Cutout Multi-Faceted Crystal Greatsword / Fused Cleaver (hole centered at y=34)
  const makeGauntletBlade = (w: number, h: number, flareW: number, bladeBaseW: number, tipY: number) =>
    PixelArt.buildPart(
      w,
      h,
      (x, y, bw) => {
        const cx = x - bw / 2;
        const ax = Math.abs(cx);
        const holeR = w > 94 ? 10.6 : 9.2;
        const holeD = Math.hypot(cx, y - 34);

        if (holeD < holeR) return null;

        if (y >= 7 && y <= 52) {
          const topOpen = y < 25 ? 7.5 - (y - 7) * 0.28 : 0;
          let outer = 0;
          if (y < 23) {
            const p = (y - 7) / 16;
            outer = 7.5 + Math.pow(p, 0.8) * (flareW - 7.5);
          } else {
            const p = (y - 23) / 29;
            outer = flareW - Math.pow(p, 0.85) * (flareW - bladeBaseW);
          }
          if (ax >= topOpen && ax <= outer) {
            if (holeD <= holeR + 2.5 && y >= 24) {
              if (y >= 33 && y <= 36 && ax >= holeR + 0.4) return { type: 'GLOW', bright: true };
              return { type: 'GOLD', shade: clamp(0.88 - cx / 24, 0.28, 0.98) };
            }
            if (holeD <= holeR + 3.7 && y >= 24) {
              return { shade: 0.14 };
            }
            if (Math.abs(y - (23 + (ax - 10) * 0.18)) <= 0.95 && ax > holeR + 3.2) {
              return { shade: 0.98, alpha: 244 };
            }
            if (ax >= outer - 2.1 || cx < -outer * 0.52) {
              return { shade: 0.98, alpha: 244 };
            }
            return { shade: clamp(0.68 - cx / (flareW * 1.5), 0.16, 0.98), alpha: 226 };
          }
        }

        if (y > 52 && y <= tipY) {
          const t = (y - 52) / (tipY - 52);
          const halfW = Math.max(1.2, bladeBaseW * (1 - t) + 1.1 * t);
          if (ax <= halfW) {
            if (y <= 56 && ax <= halfW * 0.65) {
              return { type: 'GOLD', shade: clamp(0.88 - cx / 16, 0.26, 0.98) };
            }
            if (ax <= (w > 94 ? 2.1 : 1.65) && t < 0.88) {
              return { type: 'GLOW', bright: t < 0.38 || phase2, alpha: 248 };
            }
            if (t > 0.08 && t < 0.78 && Math.abs(((y - 52 + ax * 1.3) % 24) - 12) <= 0.85) {
              return { shade: 0.22, alpha: 230 };
            }
            if (ax >= halfW - 2.0) {
              return { shade: 0.98, alpha: 246 };
            }
            const facetLight = cx < 0 ? 0.16 : -0.18;
            return { shade: clamp(0.62 + (1 - ax / halfW) * 0.22 + facetLight, 0.16, 0.98), alpha: 226 };
          }
        }
        return null;
      },
      crystalOpts()
    );

  // 7. Preserved Feather-Bit Funnel Drone (harmonized palette + Bayer bevel)
  const crystalShard = PixelArt.buildPart(
    28,
    44,
    (x, y, w, h) => {
      const cx = x - w / 2;
      const ax = Math.abs(cx);
      if (y >= 10 && y <= 34 && ax >= 4.5 && ax <= 12.5) {
        const finT = Math.abs(y - 22) / 12;
        const maxOut = 12.5 - finT * 6.5;
        if (ax <= maxOut) {
          if (Math.abs(y - 22) <= 2.2) return { type: 'GOLD', shade: 0.94 };
          return { shade: clamp(0.88 - finT * 0.32 - cx / 28, 0.22, 0.98) };
        }
      }
      const ny = Math.abs(y - h / 2) / 19.0;
      const nx = ax / 6.2;
      if (nx + ny <= 1.0) {
        if (nx + ny < 0.44) return { type: 'GLOW', bright: true, alpha: 248 };
        if (nx + ny > 0.84) return { shade: 0.98, alpha: 244 };
        return { shade: clamp(0.74 - cx / 16, 0.2, 0.98), alpha: 228 };
      }
      return null;
    },
    {
      shades: armorShades,
      altShades: goldShades,
      glowCol,
      brightCol,
      outlineCol,
      noNoise: true,
      noDither: false,
    }
  );

  // 8. Phase 2 Modest Faceted Crystal Wings (omitted completely in Phase 1)
  const makeCrystalWing = (w: number, h: number) =>
    PixelArt.buildPart(
      w,
      h,
      (x, y, bw, bh) => {
        if (x < 3 || x > bw - 3) return null;
        const t = (x - 3) / (bw - 6);
        const midY = bh * 0.5;
        const halfH = t < 0.25 ? 2.5 + (t / 0.25) * (bh * 0.32) : Math.max(1.0, (1 - (t - 0.25) / 0.75) * (bh * 0.36));
        if (Math.abs(y - midY) <= halfH) {
          if (x < 13) {
            if (x < 6 || y < midY - halfH * 0.35) return { type: 'GOLD', shade: 0.94 };
            return { type: 'GOLD', shade: 0.56 };
          }
          if (Math.abs(y - midY) <= 1.2 && t < 0.88) {
            return { type: 'GLOW', bright: t < 0.45, alpha: 246 };
          }
          if (y < midY - halfH * 0.45 || y > midY + halfH * 0.55) {
            return { shade: 0.98, alpha: 242 };
          }
          return { shade: clamp(0.68 - (y - midY) / 14, 0.18, 0.96), alpha: 222 };
        }
        return null;
      },
      crystalOpts()
    );

  return {
    head: makeHead(false),
    headBroken: makeHead(true),
    torso,
    lowerChassis,
    pauldron,
    armSeg,
    twinBlade: makeGauntletBlade(88, 186, 36.5, 16.5, 176),
    fusedCleaver: makeGauntletBlade(104, 224, 44.5, 20.5, 218),
    crystalShard,
    wingCrystalA: makeCrystalWing(88, 26),
    wingCrystalB: makeCrystalWing(66, 20),
  };
}

type SeraphionPattern =
  | 'ALTERNATING_DUO'
  | 'SWORD_WALL_DROP'
  | 'CLOSE_CRYSTAL_PUNISH'
  | 'DASH_DRAG_SLASH'
  | 'TWIN_BOOMERANG'
  | 'DETACHED_MID_CLEAVE'
  | 'EYE_FUNNEL_BEAMS'
  | 'SANCTUARY_DISCHARGE'
  | 'P2_SERAPH_JUDGMENT';

type BladeSide = 'R' | 'L';

interface BoomerangBlade {
  side: BladeSide;
  aura: TelegraphTone;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  phase: 'OUT' | 'APEX' | 'BACK';
  timer: number;
  startX: number;
  targetX: number;
  hitOut: boolean;
  hitBack: boolean;
  parriedOut: boolean;
}

interface RibbonNode {
  handX: number;
  handY: number;
  midX: number;
  midY: number;
  tipX: number;
  tipY: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloorCrack {
  branches: Array<{ x1: number; y1: number; x2: number; y2: number; w: number }>;
  life: number;
  maxLife: number;
  glowCol: string;
}

interface CrystalPillar {
  x: number;
  w: number;
  h: number;
  maxH: number;
  color: string;
  life: number;
  maxLife: number;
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

interface ActiveBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tone: TelegraphTone;
  life: number;
  maxLife: number;
  width: number;
  dmg: number;
  didHit: boolean;
  isFunnelBeam: boolean;
  funnelIdx: number;
}

interface FunnelUnit {
  x: number;
  y: number;
  ang: number;
  flash: number;
  downTimer: number;
  autoCooldown: number;
  aimTimer: number;
  aimX: number;
  aimY: number;
  aimLocked: boolean;
}

const wrapAngle = (a: number): number => {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
};
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOutCubic = (t: number) => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

function auraHex(tone: TelegraphTone): string {
  if (tone === 'RED') return '#ff3344';
  if (tone === 'PURPLE') return '#c855ff';
  return '#ffe055';
}

function auraRgb(tone: TelegraphTone): string {
  if (tone === 'RED') return '255, 51, 68';
  if (tone === 'PURPLE') return '200, 85, 255';
  return '255, 224, 85';
}

function rollToneWeighted(): TelegraphTone {
  const r = Math.random();
  if (r < 0.44) return 'YELLOW';
  if (r < 0.76) return 'RED';
  return 'PURPLE';
}

export const SeraphionBoss: BossEntity & {
  x: number;
  y: number;
  hoverY: number;
  vx: number;
  facing: number;
  posture: number;
  maxPosture: number;
  postureDelay: number;
  fatalTaken: boolean;
  partBreaker: PartBreaker | null;
  breathPhase: number;
  hoverPhase: number;
  walkCycle: number;
  torsoTilt: number;
  headPitchOffset: number;
  armAngleR: number;
  armAngleL: number;
  bladeRotR: number;
  bladeRotL: number;
  startArmR: number;
  startArmL: number;
  startBladeR: number;
  startBladeL: number;
  startHoverY: number;
  startTilt: number;
  shoulderRPos: { x: number; y: number };
  shoulderLPos: { x: number; y: number };
  handRPos: { x: number; y: number };
  handLPos: { x: number; y: number };
  midRPos: { x: number; y: number };
  midLPos: { x: number; y: number };
  tipRPos: { x: number; y: number };
  tipLPos: { x: number; y: number };
  hitFlash: number;
  flinchTimer: number;
  ringAngle: number;

  auraR: TelegraphTone;
  auraL: TelegraphTone;
  swordAttackCount: number;
  shiftDone: boolean;
  hasBladeR: boolean;
  hasBladeL: boolean;

  currentPattern: SeraphionPattern | '';
  lastPattern: SeraphionPattern | '';
  subPhase: number;
  windupDur: number;
  recoverDur: number;
  attackDidHit: boolean;
  combatTicks: number;
  patternCooldowns: Record<SeraphionPattern, number>;

  duoOrder: [BladeSide, BladeSide];
  duoDelayed: boolean;

  wallSide: BladeSide;
  wallAura: TelegraphTone;
  wallState: 'NONE' | 'DROPPING' | 'PLANTED' | 'REBOUND';
  wallX: number;
  wallY: number;
  wallStartX: number;
  wallStartY: number;
  wallTimer: number;
  wallDidHit: boolean;
  retrieveGrabbed: boolean;

  dragArm: BladeSide;
  dragActive: boolean;

  detachedArm: BladeSide;
  detachedX: number;
  detachedY: number;
  detachedRot: number;
  detachedActive: boolean;

  boomerangs: BoomerangBlade[];

  beamTargetX: number;
  beamTargetY: number;
  beamAimLocked: boolean;
  beamFiredEye: boolean;
  beamFunnelStep: number;
  beamFunnelTimer: number;
  beamFunnelLock: Array<{ active: boolean; timer: number; tx: number; ty: number; locked: boolean }>;
  activeBeams: ActiveBeam[];

  ultTargetX: number;
  ultSlamDone: boolean;
  crystalSlamDone: boolean;
  dischargeStabbed: boolean;

  funnels: FunnelUnit[];
  swordRibbonR: RibbonNode[];
  swordRibbonL: RibbonNode[];
  detachedRibbon: RibbonNode[];
  floorCracks: FloorCrack[];
  crystalPillars: CrystalPillar[];
  groundChunks: GroundChunk[];

  initSprites(): void;
  captureStartPose(): void;
  pushRibbon(side: 'R' | 'L' | 'DETACHED', color: string): void;
  spawnGroundDestruction(impactX: number, glowCol: string): void;
  updateVisualEffects(dt: number): void;
  updateParts(): void;
  shiftBladeAuras(): void;
  recallAllWeapons(): void;
  chooseAttack(player: PlayerInterface): void;
  finishAttackToIdle(wasSwordAttack: boolean): void;
} = {
  id: 'seraphion',
  name: '聖域の双刃機神 セラフィオン',
  subName: 'ANCIENT TWIN-BLADE SERAPH',
  stageTheme: 'ruins',
  phase2Label: '第2形態：蒼晶星翼・開門',
  desc: '古代聖堂に封じられた双晶大剣の守護機神。左右の刃に宿す三色のオーラと、地形を断つ結晶壁・ファンネル連携で侵入者を試す。',
  color: '#66eeff',
  p2Color: '#ffe078',

  maxHp: 7400,
  hp: 7400,
  delayedHp: 7400,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  hoverPhase: 0,
  walkCycle: 0,
  comboHitsLeft: 0,
  x: 680,
  y: 238,
  hoverY: 0,
  vx: 0,
  facing: -1,
  posture: 0,
  maxPosture: 195,
  postureDelay: 0,
  fatalTaken: false,
  partBreaker: null,
  corePos: { x: 680, y: 88, r: 24 },
  headPos: { x: 680, y: 40, r: 24 },
  torsoTilt: 0.04,
  headPitchOffset: 0,
  armAngleR: 0.44,
  armAngleL: -0.46,
  bladeRotR: 0.8,
  bladeRotL: -0.8,
  startArmR: 0.44,
  startArmL: -0.46,
  startBladeR: 0.8,
  startBladeL: -0.8,
  startHoverY: 0,
  startTilt: 0.04,
  shoulderRPos: { x: 638, y: 72 },
  shoulderLPos: { x: 722, y: 72 },
  handRPos: { x: 611, y: 130 },
  handLPos: { x: 750, y: 129 },
  midRPos: { x: 560, y: 180 },
  midLPos: { x: 800, y: 180 },
  tipRPos: { x: 509, y: 229 },
  tipLPos: { x: 852, y: 228 },
  hitFlash: 0,
  flinchTimer: 0,
  ringAngle: 0,

  auraR: 'YELLOW',
  auraL: 'RED',
  swordAttackCount: 0,
  shiftDone: false,
  hasBladeR: true,
  hasBladeL: true,

  currentPattern: '',
  lastPattern: '',
  subPhase: 0,
  windupDur: 24,
  recoverDur: 20,
  attackDidHit: false,
  combatTicks: 0,
  patternCooldowns: {
    ALTERNATING_DUO: 0,
    SWORD_WALL_DROP: 0,
    CLOSE_CRYSTAL_PUNISH: 0,
    DASH_DRAG_SLASH: 0,
    TWIN_BOOMERANG: 0,
    DETACHED_MID_CLEAVE: 0,
    EYE_FUNNEL_BEAMS: 0,
    SANCTUARY_DISCHARGE: 0,
    P2_SERAPH_JUDGMENT: 0,
  },

  duoOrder: ['R', 'L'],
  duoDelayed: false,

  wallSide: 'L',
  wallAura: 'YELLOW',
  wallState: 'NONE',
  wallX: 480,
  wallY: 238,
  wallStartX: 680,
  wallStartY: 80,
  wallTimer: 0,
  wallDidHit: false,
  retrieveGrabbed: false,

  dragArm: 'R',
  dragActive: false,

  detachedArm: 'R',
  detachedX: 540,
  detachedY: 160,
  detachedRot: 0,
  detachedActive: false,

  boomerangs: [],

  beamTargetX: 220,
  beamTargetY: 224,
  beamAimLocked: false,
  beamFiredEye: false,
  beamFunnelStep: 0,
  beamFunnelTimer: 0,
  beamFunnelLock: [],
  activeBeams: [],

  ultTargetX: 240,
  ultSlamDone: false,
  crystalSlamDone: false,
  dischargeStabbed: false,

  funnels: [],
  swordRibbonR: [],
  swordRibbonL: [],
  detachedRibbon: [],
  floorCracks: [],
  crystalPillars: [],
  groundChunks: [],

  initSprites() {
    if (!spritesP1) {
      spritesP1 = buildSeraphionSprites(false);
      spritesP2 = buildSeraphionSprites(true);
    }
  },

  captureStartPose() {
    this.armAngleR = wrapAngle(this.armAngleR);
    this.armAngleL = wrapAngle(this.armAngleL);
    this.bladeRotR = wrapAngle(this.bladeRotR);
    this.bladeRotL = wrapAngle(this.bladeRotL);
    this.startArmR = this.armAngleR;
    this.startArmL = this.armAngleL;
    this.startBladeR = this.bladeRotR;
    this.startBladeL = this.bladeRotL;
    this.startHoverY = this.hoverY;
    this.startTilt = this.torsoTilt;
  },

  pushRibbon(side, color) {
    if (side === 'R') {
      this.swordRibbonR.push({
        handX: this.handRPos.x,
        handY: this.handRPos.y,
        midX: this.midRPos.x,
        midY: this.midRPos.y,
        tipX: this.tipRPos.x,
        tipY: this.tipRPos.y,
        life: 11,
        maxLife: 11,
        color,
      });
    } else if (side === 'L') {
      this.swordRibbonL.push({
        handX: this.handLPos.x,
        handY: this.handLPos.y,
        midX: this.midLPos.x,
        midY: this.midLPos.y,
        tipX: this.tipLPos.x,
        tipY: this.tipLPos.y,
        life: 11,
        maxLife: 11,
        color,
      });
    } else {
      const tipX = this.detachedX + Math.cos(this.detachedRot + Math.PI / 2) * 142;
      const tipY = this.detachedY + Math.sin(this.detachedRot + Math.PI / 2) * 142;
      const midX = (this.detachedX + tipX) * 0.5;
      const midY = (this.detachedY + tipY) * 0.5;
      this.detachedRibbon.push({
        handX: this.detachedX,
        handY: this.detachedY,
        midX,
        midY,
        tipX,
        tipY,
        life: 11,
        maxLife: 11,
        color,
      });
    }
  },

  spawnGroundDestruction(impactX, glowCol) {
    const gy = GY();
    const x = clamp(impactX, 24, WW() - 24);
    const branches: Array<{ x1: number; y1: number; x2: number; y2: number; w: number }> = [];
    for (let i = 0; i < 6; i++) {
      const d = i === 0 ? 0 : i % 2 === 0 ? 1 : -1;
      const sx = x + d * (3 + Math.random() * 14);
      const sy = gy + 1 + Math.random() * 3;
      const mx = sx + d * (10 + Math.random() * 18) + (Math.random() - 0.5) * 10;
      const my = sy + 6 + Math.random() * 8;
      const ex = mx + d * (8 + Math.random() * 12) + (Math.random() - 0.5) * 8;
      const ey = Math.min(Const.PH - 2, my + 5 + Math.random() * 7);
      branches.push({ x1: sx, y1: sy, x2: mx, y2: my, w: i < 3 ? 2 : 1 });
      branches.push({ x1: mx, y1: my, x2: ex, y2: ey, w: 1 });
    }
    this.floorCracks.push({ branches, life: 0, maxLife: 180, glowCol });

    const cols = ['#25304c', '#4a5a82', '#66eeff', glowCol];
    for (let i = 0; i < 14; i++) {
      const ang = -Math.PI * (0.14 + Math.random() * 0.72);
      const spd = 2.4 + Math.random() * 4.2;
      this.groundChunks.push({
        x: x + (Math.random() - 0.5) * 20,
        y: gy - 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.7,
        size: i % 3 === 0 ? 4 : 2,
        color: cols[i % cols.length],
        life: 0,
        maxLife: 38 + Math.random() * 20,
      });
    }
  },

  updateVisualEffects(dt) {
    for (let i = this.swordRibbonR.length - 1; i >= 0; i--) {
      this.swordRibbonR[i].life -= dt;
      if (this.swordRibbonR[i].life <= 0) this.swordRibbonR.splice(i, 1);
    }
    for (let i = this.swordRibbonL.length - 1; i >= 0; i--) {
      this.swordRibbonL[i].life -= dt;
      if (this.swordRibbonL[i].life <= 0) this.swordRibbonL.splice(i, 1);
    }
    for (let i = this.detachedRibbon.length - 1; i >= 0; i--) {
      this.detachedRibbon[i].life -= dt;
      if (this.detachedRibbon[i].life <= 0) this.detachedRibbon.splice(i, 1);
    }
    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      this.floorCracks[i].life += dt;
      if (this.floorCracks[i].life >= this.floorCracks[i].maxLife) this.floorCracks.splice(i, 1);
    }
    for (let i = this.crystalPillars.length - 1; i >= 0; i--) {
      const cp = this.crystalPillars[i];
      cp.life += dt;
      if (cp.life >= cp.maxLife) this.crystalPillars.splice(i, 1);
    }
    for (let i = this.groundChunks.length - 1; i >= 0; i--) {
      const gc = this.groundChunks[i];
      gc.x += gc.vx * dt;
      gc.y += gc.vy * dt;
      gc.vy += 0.25 * dt;
      if (gc.y >= GY()) {
        gc.y = GY();
        gc.vy *= -0.38;
        gc.vx *= 0.72;
      }
      gc.life += dt;
      if (gc.life >= gc.maxLife) this.groundChunks.splice(i, 1);
    }
  },

  reset() {
    this.initSprites();
    this.x = 680;
    this.y = GY();
    this.hoverY = 0;
    this.vx = 0;
    this.facing = -1;
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.posture = 0;
    this.maxPosture = 195;
    this.postureDelay = 0;
    this.fatalTaken = false;
    this.partBreaker = BossUtil.createPartBreaker({
      CROWN: { hp: 600, label: '宝冠破壊（第2形態パーツ破損）' },
    });
    this.breathPhase = 0;
    this.hoverPhase = 0;
    this.walkCycle = 0;
    this.torsoTilt = 0.04;
    this.headPitchOffset = 0;
    this.armAngleR = 0.44;
    this.armAngleL = -0.46;
    this.bladeRotR = 0.8;
    this.bladeRotL = -0.8;
    this.startArmR = 0.44;
    this.startArmL = -0.46;
    this.startBladeR = 0.8;
    this.startBladeL = -0.8;
    this.startHoverY = 0;
    this.startTilt = 0.04;
    this.hitFlash = 0;
    this.flinchTimer = 0;
    this.ringAngle = 0;

    this.auraR = 'YELLOW';
    this.auraL = Math.random() < 0.5 ? 'RED' : 'PURPLE';
    this.swordAttackCount = 0;
    this.shiftDone = false;
    this.hasBladeR = true;
    this.hasBladeL = true;

    this.currentPattern = '';
    this.lastPattern = '';
    this.subPhase = 0;
    this.windupDur = 24;
    this.recoverDur = 20;
    this.attackDidHit = false;
    this.combatTicks = 0;
    for (const k of Object.keys(this.patternCooldowns) as SeraphionPattern[]) {
      this.patternCooldowns[k] = 0;
    }
    this.patternCooldowns.SANCTUARY_DISCHARGE = 240;

    this.duoOrder = ['R', 'L'];
    this.duoDelayed = false;

    this.wallState = 'NONE';
    this.wallTimer = 0;
    this.wallDidHit = false;
    this.retrieveGrabbed = false;

    this.dragActive = false;
    this.detachedActive = false;
    this.crystalSlamDone = false;
    this.dischargeStabbed = false;
    this.boomerangs = [];
    this.activeBeams = [];
    this.swordRibbonR = [];
    this.swordRibbonL = [];
    this.detachedRibbon = [];
    this.floorCracks = [];
    this.crystalPillars = [];
    this.groundChunks = [];
    this.beamFunnelLock = Array.from({ length: 4 }, () => ({
      active: false,
      timer: 0,
      tx: 240,
      ty: GY() - 12,
      locked: false,
    }));

    const initFormOffsets = [
      [-54, -50],
      [54, -50],
      [-84, -36],
      [84, -36],
    ];
    this.funnels = initFormOffsets.map(([ox, oy], i) => ({
      x: 680 + ox,
      y: GY() - 150 + oy,
      ang: i * 0.72,
      flash: 0,
      downTimer: 0,
      autoCooldown: 110 + i * 95,
      aimTimer: 0,
      aimX: 240,
      aimY: GY() - 12,
      aimLocked: false,
    }));
    this.updateParts();
  },

  setupMovie() {
    this.reset();
    this.x = 696;
    this.hoverY = 190;
    this.armAngleR = 0.56;
    this.armAngleL = -0.56;
    this.bladeRotR = 0.62;
    this.bladeRotL = -0.62;
    this.updateParts();
  },

  updateMovie(t: number, flags: MovieFlags): boolean {
    this.breathPhase += 0.028;
    this.hoverPhase += 0.032;
    this.ringAngle += 0.03;
    if (t < 35) {
      Effects.camX = lerp(Effects.camX, 420, 0.08);
      if (t % 3 === 0) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 44, GY() - this.hoverY - 80, '#66eeff', 2, 2.2, 1.5);
      }
    } else if (t < 85) {
      Effects.camX = lerp(Effects.camX, 420, 0.1);
      this.hoverY = lerp(this.hoverY, 4, 0.075);
      if (t >= 64 && !flags.landed) {
        flags.landed = true;
        Sound.bossStep();
        Effects.shakeMag = 6.5;
        Effects.addShockwave(this.x, GY(), '#66eeff', 175, 3);
        Effects.spawnParticles(this.x, GY() - 12, '#99f6ff', 28, 4.4, 2.2);
      }
    } else if (t < 155) {
      this.hoverY = lerp(this.hoverY, 0, 0.1);
      this.armAngleR = lerp(this.armAngleR, 0.44, 0.1);
      this.armAngleL = lerp(this.armAngleL, -0.46, 0.1);
      this.bladeRotR = lerp(this.bladeRotR, 0.8, 0.1);
      this.bladeRotL = lerp(this.bladeRotL, -0.8, 0.1);
      if (t >= 110 && !flags.eyeFlashed) {
        flags.eyeFlashed = true;
        Sound.eyeFlash();
        Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#99ffff', 22, 4.2, 2);
      }
      if (t >= 132 && !flags.roared) {
        flags.roared = true;
        Sound.magicCast();
        Sound.bossRoar();
        Effects.triggerZoom(1.07, 18);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#66eeff', 200, 3.2);
      }
    } else if (t < 205) {
      const targetCam = clamp(220 * 0.55 + this.x * 0.45 - Const.PW / 2, 0, WW() - Const.PW);
      Effects.camX = lerp(Effects.camX, targetCam, 0.12);
    } else {
      return true;
    }
    this.updateParts();
    return false;
  },

  skipPhaseChange() {
    this.hoverY = 0;
    this.torsoTilt = 0.04;
    this.headPitchOffset = 0;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.recallAllWeapons();
  },

  isDead() {
    return this.state === 'DEAD';
  },

  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 125;
  },

  getFocusX() {
    return this.x;
  },

  getWalls(): StageWall[] {
    if (this.wallState === 'PLANTED' && this.state !== 'DEAD') {
      return [
        {
          id: 'seraphion_planted_blade',
          x: this.wallX,
          y: GY() - 104,
          w: 22,
          h: 104,
        },
      ];
    }
    return [];
  },

  getSpecialHud(): BossSpecialHud | null {
    return null;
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

  recallAllWeapons() {
    if (this.wallState !== 'NONE') {
      if (this.wallState === 'PLANTED') {
        Effects.spawnParticles(this.wallX, GY() - 40, auraHex(this.wallAura), 14, 3.2, 2);
      }
      this.wallState = 'NONE';
      this.wallTimer = 0;
    }
    this.boomerangs.length = 0;
    this.detachedActive = false;
    this.dragActive = false;
    this.activeBeams.length = 0;
    this.crystalPillars.length = 0;
    for (const fl of this.beamFunnelLock) fl.active = false;
    for (const f of this.funnels) {
      f.aimTimer = 0;
      f.aimLocked = false;
    }
    this.hasBladeR = true;
    this.hasBladeL = true;
  },

  shiftBladeAuras() {
    const prevR = this.auraR;
    const prevL = this.auraL;
    let nextR: TelegraphTone = prevR;
    let nextL: TelegraphTone = prevL;
    for (let attempt = 0; attempt < 8; attempt++) {
      if (Math.random() < 0.82) {
        if (Math.random() < 0.5) {
          nextR = 'YELLOW';
          nextL = rollToneWeighted();
        } else {
          nextR = rollToneWeighted();
          nextL = 'YELLOW';
        }
      } else {
        nextR = rollToneWeighted();
        nextL = rollToneWeighted();
      }
      if (nextR !== prevR || nextL !== prevL) break;
    }
    this.auraR = nextR;
    this.auraL = nextL;
    this.swordAttackCount = 0;
    Sound.eyeFlash();
    Effects.addShockwave(this.handRPos.x, this.handRPos.y, auraHex(nextR), 46, 2.5);
    Effects.addShockwave(this.handLPos.x, this.handLPos.y, auraHex(nextL), 46, 2.5);
    Effects.spawnParticles(this.handRPos.x, this.handRPos.y, auraHex(nextR), 14, 3.6, 2);
    Effects.spawnParticles(this.handLPos.x, this.handLPos.y, auraHex(nextL), 14, 3.6, 2);
  },

  finishAttackToIdle(wasSwordAttack: boolean) {
    this.currentPattern = '';
    this.subPhase = 0;
    this.dragActive = false;
    this.detachedActive = false;
    this.attackDidHit = false;
    this.armAngleR = wrapAngle(this.armAngleR);
    this.armAngleL = wrapAngle(this.armAngleL);
    this.bladeRotR = wrapAngle(this.bladeRotR);
    this.bladeRotL = wrapAngle(this.bladeRotL);
    if (wasSwordAttack) {
      this.swordAttackCount++;
    }
    if (this.swordAttackCount >= 3 && this.wallState === 'NONE' && this.hasBladeR && this.hasBladeL) {
      this.state = 'COLOR_SHIFT';
      this.stateTimer = 0;
      this.shiftDone = false;
      this.captureStartPose();
      return;
    }
    this.state = 'IDLE';
    this.stateTimer = 0;
  },

  updateParts() {
    const gy = GY();
    const floatBob = Math.sin(this.hoverPhase) * 2.2;
    const baseCenterY = gy - 150 - this.hoverY + floatBob;

    if (this.state === 'IDLE' || this.state === 'MOVE') {
      const sway = Math.sin(this.breathPhase * 0.85) * 0.025;
      if (this.state === 'MOVE') {
        const strideSway = Math.sin(this.walkCycle) * 0.032;
        this.armAngleR = lerp(this.armAngleR, 0.42 + sway + strideSway, 0.16);
        this.armAngleL = lerp(this.armAngleL, -0.46 - sway - strideSway, 0.16);
        this.bladeRotR = lerp(this.bladeRotR, 0.84 + Math.sin(this.walkCycle) * 0.03, 0.18);
        this.bladeRotL = lerp(this.bladeRotL, -0.84 - Math.sin(this.walkCycle) * 0.03, 0.18);
      } else {
        this.armAngleR = lerp(this.armAngleR, 0.44 + sway, 0.14);
        this.armAngleL = lerp(this.armAngleL, -0.46 - sway, 0.14);
        this.bladeRotR = lerp(this.bladeRotR, 0.8, 0.16);
        this.bladeRotL = lerp(this.bladeRotL, -0.8, 0.16);
      }
    }

    const dir = this.facing;
    const tiltRad = this.torsoTilt * dir;
    const cosT = Math.cos(tiltRad);
    const sinT = Math.sin(tiltRad);

    this.corePos!.x = this.x;
    this.corePos!.y = baseCenterY;

    const neckWorldX = this.x + 28 * sinT;
    const neckWorldY = baseCenterY - 28 * cosT;
    this.headPos!.x = neckWorldX;
    this.headPos!.y = neckWorldY - 20;

    const oxR = dir * 42;
    const oxL = -dir * 42;
    const oyShoulder = -16;
    this.shoulderRPos = {
      x: this.x + oxR * cosT - oyShoulder * sinT,
      y: baseCenterY + oxR * sinT + oyShoulder * cosT,
    };
    this.shoulderLPos = {
      x: this.x + oxL * cosT - oyShoulder * sinT,
      y: baseCenterY + oxL * sinT + oyShoulder * cosT,
    };

    const armLen = 64;
    this.handRPos = {
      x: this.shoulderRPos.x + dir * Math.sin(this.armAngleR) * armLen,
      y: this.shoulderRPos.y + Math.cos(this.armAngleR) * armLen,
    };
    this.handLPos = {
      x: this.shoulderLPos.x + dir * Math.sin(this.armAngleL) * armLen,
      y: this.shoulderLPos.y + Math.cos(this.armAngleL) * armLen,
    };

    const bladeLen = 142;

    if (this.dragActive) {
      if (this.dragArm === 'R' && this.hasBladeR) {
        const targetDragR = -Math.acos(clamp((gy - this.handRPos.y) / bladeLen, 0.18, 0.99));
        this.bladeRotR = lerp(this.bladeRotR, targetDragR, 0.48);
      } else if (this.dragArm === 'L' && this.hasBladeL) {
        const targetDragL = -Math.acos(clamp((gy - this.handLPos.y) / bladeLen, 0.18, 0.99));
        this.bladeRotL = lerp(this.bladeRotL, targetDragL, 0.48);
      }
    }

    this.midRPos = {
      x: this.handRPos.x + dir * Math.sin(this.bladeRotR) * (bladeLen * 0.52),
      y: this.handRPos.y + Math.cos(this.bladeRotR) * (bladeLen * 0.52),
    };
    this.midLPos = {
      x: this.handLPos.x + dir * Math.sin(this.bladeRotL) * (bladeLen * 0.52),
      y: this.handLPos.y + Math.cos(this.bladeRotL) * (bladeLen * 0.52),
    };

    this.tipRPos = {
      x: this.handRPos.x + dir * Math.sin(this.bladeRotR) * bladeLen,
      y: this.handRPos.y + Math.cos(this.bladeRotR) * bladeLen,
    };
    this.tipLPos = {
      x: this.handLPos.x + dir * Math.sin(this.bladeRotL) * bladeLen,
      y: this.handLPos.y + Math.cos(this.bladeRotL) * bladeLen,
    };

    const funnelSlots: Array<[number, number]> = [
      [-54, -50],
      [54, -50],
      [-84, -36],
      [84, -36],
    ];
    for (let i = 0; i < 4; i++) {
      const f = this.funnels[i];
      if (!f) continue;
      f.ang += f.downTimer > 0 ? 0.008 : 0.032;
      const [ox, oy] = funnelSlots[i];
      const downDrop = f.downTimer > 0 ? 28 : 0;
      const tx = this.x + ox + Math.cos(f.ang + i * 0.9) * (f.downTimer > 0 ? 1.5 : 3.5);
      const ty = Math.max(22, baseCenterY + oy + downDrop + Math.sin(f.ang * 1.25 + i * 0.7) * (f.downTimer > 0 ? 2 : 4.5));
      f.x = lerp(f.x, tx, 0.16);
      f.y = lerp(f.y, ty, 0.16);
      if (f.flash > 0) f.flash = Math.max(0, f.flash - 1);
    }
  },

  getWireTargets(): WireTarget[] {
    return [
      { x: this.headPos!.x, y: this.headPos!.y, type: 'BOSS_HEAD' },
      { x: this.corePos!.x, y: this.corePos!.y, type: 'BOSS_CORE' },
    ];
  },

  getHitTargets(): HitTarget[] {
    const crownBroken = this.partBreaker?.isBroken('CROWN') ?? false;
    return [
      {
        id: 'CROWN',
        x: this.headPos!.x,
        y: this.headPos!.y - 10,
        r: 25,
        mult: crownBroken ? 1.85 : 1.6,
        crit: true,
      },
      {
        id: 'CORE',
        x: this.corePos!.x,
        y: this.corePos!.y,
        r: 24,
        mult: 1.5,
        crit: true,
      },
      {
        id: 'BODY',
        x: this.x,
        y: this.corePos!.y + 30,
        r: 36,
        mult: 0.9,
        crit: false,
      },
      {
        id: 'LOWER',
        x: this.x,
        y: GY() - 42 - this.hoverY * 0.5,
        r: 34,
        mult: 0.8,
        crit: false,
      },
    ];
  },

  isFatalReady() {
    return this.state === 'STAGGER' && !this.fatalTaken;
  },

  getFatalPos() {
    return { x: this.corePos!.x, y: this.corePos!.y };
  },

  addPosture(amount: number) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'PHASE_CHANGE') {
      return;
    }
    this.postureDelay = 125;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    if (this.posture >= this.maxPosture) {
      this.posture = 0;
      this.fatalTaken = false;
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.currentPattern = '';
      this.hoverY = 0;
      this.headPitchOffset = -0.14;
      this.flinchTimer = 18;
      this.armAngleR = 0.85;
      this.armAngleL = -0.85;
      this.bladeRotR = 1.05;
      this.bladeRotL = -1.05;
      this.recallAllWeapons();
      Sound.bossSlam();
      Effects.triggerHitStop(9, 6);
      Effects.triggerZoom(1.08, 14);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe055', 140, 3);
      Effects.spawnFloatingText(
        this.headPos!.x,
        this.headPos!.y - 16,
        'STANCE BROKEN!! 致命チャンス！',
        '#ffe055',
        26
      );
    }
  },

  updatePosture(dt: number) {
    if (this.state !== 'STAGGER' && this.state !== 'DEAD') {
      if (this.postureDelay > 0) this.postureDelay -= dt;
      else if (this.posture > 0) this.posture = Math.max(0, this.posture - 0.24 * dt);
    }
  },

  onFatalHit() {
    this.fatalTaken = true;
    this.posture = 0;
    this.flinchTimer = 20;
    this.stateTimer = Math.max(this.stateTimer ?? 0, 110);
  },

  onHit(dmg, hitX, hitY, isCrit, label, _targetRef, partId) {
    if (this.state === 'DEAD') return;

    const finalDmg = this.state === 'STAGGER' ? Math.round(dmg * 1.3) : dmg;
    const postureGain = this.state === 'STAGGER' ? 0 : 9;

    this.hp = Math.max(0, this.hp - finalDmg);
    this.hitFlash = 5;
    this.addPosture!(postureGain);

    Effects.spawnFloatingText(
      hitX,
      hitY - 10,
      label || `${finalDmg}${isCrit ? '!' : ''}`,
      isCrit ? '#ffe066' : '#ffffff',
      isCrit ? 22 : 18
    );

    if (this.partBreaker && partId === 'CROWN') {
      const brokenNow = this.partBreaker.damage('CROWN', dmg, hitX, hitY);
      if (brokenNow && this.state !== 'STAGGER' && this.state !== 'PHASE_CHANGE') {
        this.flinchTimer = 22;
        this.addPosture!(42);
      }
    }

    if (this.phase === 1 && this.hp <= this.maxHp * 0.55 && this.hp > 0) {
      this.phase = 2;
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      this.currentPattern = '';
      this.maxPosture = 240;
      this.posture = 0;
      this.hoverY = 24;
      this.recallAllWeapons();
      for (let i = 0; i < 4; i++) {
        if (this.funnels[i]) {
          this.funnels[i].downTimer = 0;
          this.funnels[i].autoCooldown = 95 + i * 95;
        }
      }
      Sound.bossSlam();
      Sound.magicCast();
      Effects.triggerHitStop(10, 6);
      Effects.triggerFlash(0.45, '#66eeff');
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe078', 190, 3.5);
      Effects.spawnFloatingText(this.x, this.headPos!.y - 20, 'PHASE 2: 蒼晶星翼・開門！', '#ffe078', 30);
    }

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      this.currentPattern = '';
      this.hoverY = 0;
      this.recallAllWeapons();
      Effects.triggerSlowMo(48, 0.25);
      Effects.triggerFlash(0.7, '#ffffff');
      Effects.triggerHitStop(14, 8);
      Sound.ultimate(true);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#66eeff', 220, 4);
    }
  },

  onParried(knockDir: number) {
    this.addPosture!(54);
    if (this.state === 'STAGGER') return;
    this.flinchTimer = 14;
    this.vx = knockDir * 1.6;
  },

  chooseAttack(player: PlayerInterface) {
    const p2 = this.phase === 2;
    const absDx = Math.abs(player.x - this.x);
    const hasBothBlades = this.hasBladeR && this.hasBladeL;
    const cds = this.patternCooldowns;

    const candidates: Array<{ pat: SeraphionPattern; w: number }> = [];
    const add = (pat: SeraphionPattern, w: number) => {
      if (cds[pat] > 0 || w <= 0) return;
      const repeatMult = this.lastPattern === pat ? 0.18 : 1;
      candidates.push({ pat, w: w * repeatMult });
    };

    // Distance-aware + state-aware weighted selection across P1 8 attacks + P2 Ultimate
    if (absDx <= 95) {
      // Extreme close range
      add('CLOSE_CRYSTAL_PUNISH', 34);
      add('ALTERNATING_DUO', 30);
      add('DETACHED_MID_CLEAVE', 12);
      add('SWORD_WALL_DROP', hasBothBlades && this.wallState === 'NONE' ? 12 : 0);
      if (this.combatTicks > 180) add('SANCTUARY_DISCHARGE', 10);
      if (p2 && hasBothBlades) add('P2_SERAPH_JUDGMENT', 16);
    } else if (absDx <= 185) {
      // Close-to-mid range
      add('ALTERNATING_DUO', 30);
      add('DETACHED_MID_CLEAVE', 26);
      add('DASH_DRAG_SLASH', 18);
      add('SWORD_WALL_DROP', hasBothBlades && this.wallState === 'NONE' ? 16 : 0);
      add('TWIN_BOOMERANG', hasBothBlades ? 16 : 0);
      add('EYE_FUNNEL_BEAMS', 14);
      if (this.combatTicks > 180) add('SANCTUARY_DISCHARGE', 12);
      if (p2 && hasBothBlades) add('P2_SERAPH_JUDGMENT', 20);
    } else if (absDx <= 285) {
      // Mid-to-far range
      add('DASH_DRAG_SLASH', 28);
      add('TWIN_BOOMERANG', hasBothBlades ? 24 : 0);
      add('EYE_FUNNEL_BEAMS', 24);
      add('DETACHED_MID_CLEAVE', 18);
      add('SWORD_WALL_DROP', hasBothBlades && this.wallState === 'NONE' ? 18 : 0);
      if (this.combatTicks > 180) add('SANCTUARY_DISCHARGE', 14);
      if (p2 && hasBothBlades) add('P2_SERAPH_JUDGMENT', 22);
    } else {
      // Far range
      add('DASH_DRAG_SLASH', 32);
      add('EYE_FUNNEL_BEAMS', 28);
      add('TWIN_BOOMERANG', hasBothBlades ? 24 : 0);
      add('SWORD_WALL_DROP', hasBothBlades && this.wallState === 'NONE' ? 20 : 0);
      if (this.combatTicks > 180) add('SANCTUARY_DISCHARGE', 16);
      if (p2 && hasBothBlades) add('P2_SERAPH_JUDGMENT', 24);
    }

    if (candidates.length === 0) {
      add('ALTERNATING_DUO', 10);
      if (candidates.length === 0) {
        this.state = 'MOVE';
        this.stateTimer = 0;
        return;
      }
    }

    let totalW = 0;
    for (const c of candidates) totalW += c.w;
    let pick = Math.random() * totalW;
    let chosen: SeraphionPattern = candidates[0].pat;
    for (const c of candidates) {
      pick -= c.w;
      if (pick <= 0) {
        chosen = c.pat;
        break;
      }
    }

    this.currentPattern = chosen;
    this.lastPattern = chosen;
    this.state = 'WINDUP';
    this.stateTimer = 0;
    this.subPhase = 0;
    this.attackDidHit = false;
    this.dragActive = false;
    this.detachedActive = false;
    this.crystalSlamDone = false;
    this.dischargeStabbed = false;
    this.facing = player.x < this.x ? -1 : 1;
    this.captureStartPose();

    const firstArm = (): BladeSide => {
      if (this.hasBladeR && !this.hasBladeL) return 'R';
      if (!this.hasBladeR && this.hasBladeL) return 'L';
      return Math.random() < 0.5 ? 'R' : 'L';
    };

    switch (chosen) {
      case 'ALTERNATING_DUO': {
        const a = firstArm();
        this.duoOrder = a === 'R' ? ['R', 'L'] : ['L', 'R'];
        this.duoDelayed = false;
        this.windupDur = p2 ? 20 : 24;
        this.recoverDur = p2 ? 18 : 22;
        cds.ALTERNATING_DUO = 45;
        const tone = a === 'R' ? this.auraR : this.auraL;
        Sound.bossWarn(tone !== 'YELLOW');
        break;
      }
      case 'SWORD_WALL_DROP': {
        this.wallSide =
          this.auraR === 'YELLOW' && this.auraL !== 'YELLOW' && Math.random() < 0.65
            ? 'R'
            : this.auraL === 'YELLOW' && this.auraR !== 'YELLOW' && Math.random() < 0.65
              ? 'L'
              : firstArm();
        this.wallAura = this.wallSide === 'R' ? this.auraR : this.auraL;
        this.wallX = clamp(player.x, 76, WW() - 76);
        this.wallY = GY();
        this.wallDidHit = false;
        this.windupDur = p2 ? 26 : 30;
        this.recoverDur = 18;
        cds.SWORD_WALL_DROP = 310;
        Sound.bossWarn(this.wallAura !== 'YELLOW');
        break;
      }
      case 'CLOSE_CRYSTAL_PUNISH': {
        this.windupDur = p2 ? 26 : 30;
        this.recoverDur = 26;
        cds.CLOSE_CRYSTAL_PUNISH = 230;
        Sound.bossWarn(true);
        break;
      }
      case 'DASH_DRAG_SLASH': {
        this.dragArm = firstArm();
        this.windupDur = p2 ? 22 : 26;
        this.recoverDur = 24;
        cds.DASH_DRAG_SLASH = 180;
        const tone = this.dragArm === 'R' ? this.auraR : this.auraL;
        Sound.bossWarn(tone !== 'YELLOW');
        break;
      }
      case 'TWIN_BOOMERANG': {
        this.windupDur = p2 ? 18 : 22;
        this.recoverDur = 24;
        cds.TWIN_BOOMERANG = 220;
        Sound.bossWarn(this.auraR !== 'YELLOW' && this.auraL !== 'YELLOW');
        break;
      }
      case 'DETACHED_MID_CLEAVE': {
        this.detachedArm = firstArm();
        this.windupDur = p2 ? 23 : 28;
        this.recoverDur = 22;
        cds.DETACHED_MID_CLEAVE = 175;
        const hand = this.detachedArm === 'R' ? this.handRPos : this.handLPos;
        this.detachedX = hand.x;
        this.detachedY = hand.y;
        this.detachedRot = this.detachedArm === 'R' ? this.bladeRotR : this.bladeRotL;
        const tone = this.detachedArm === 'R' ? this.auraR : this.auraL;
        Sound.bossWarn(tone !== 'YELLOW');
        break;
      }
      case 'EYE_FUNNEL_BEAMS': {
        this.windupDur = p2 ? 24 : 28;
        this.recoverDur = 24;
        this.beamTargetX = player.x;
        this.beamTargetY = GY() - 12;
        this.beamAimLocked = false;
        this.beamFiredEye = false;
        this.beamFunnelStep = 0;
        this.beamFunnelTimer = 0;
        for (const fl of this.beamFunnelLock) fl.active = false;
        cds.EYE_FUNNEL_BEAMS = 250;
        Sound.bossWarn(true);
        break;
      }
      case 'SANCTUARY_DISCHARGE': {
        this.windupDur = p2 ? 48 : 56;
        this.recoverDur = 34;
        cds.SANCTUARY_DISCHARGE = 440;
        Sound.bossWarn(true);
        Sound.magicCast();
        break;
      }
      case 'P2_SERAPH_JUDGMENT': {
        this.dragArm = 'R';
        this.detachedArm = 'L';
        this.windupDur = 22;
        this.recoverDur = 42;
        this.ultTargetX = player.x;
        this.ultSlamDone = false;
        cds.P2_SERAPH_JUDGMENT = 460;
        Sound.ultimate(false);
        break;
      }
    }
  },

  update(dt: number, player: PlayerInterface) {
    const p2 = this.phase === 2;
    const gy = GY();
    this.breathPhase += 0.028 * dt;
    this.hoverPhase += (p2 ? 0.04 : 0.032) * dt;
    this.ringAngle += (p2 ? 0.045 : 0.03) * dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.5 * dt);

    this.updateVisualEffects(dt);

    const applySwordHit = (
      dmg: number,
      knockDir: number,
      ax: number,
      ay: number,
      aura: TelegraphTone,
      onParryCb?: () => void
    ) => {
      if (aura === 'YELLOW') {
        player.receiveAttack(dmg, knockDir, ax, ay, true, this, onParryCb ?? null);
      } else if (aura === 'PURPLE') {
        player.receiveAttack(dmg, knockDir, ax, ay, false, this, null, { purpleGuardBreak: true });
      } else {
        player.receiveAttack(dmg, knockDir, ax, ay, false, this);
      }
    };

    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.hoverY = Math.max(-28, this.hoverY - 0.3 * dt);
      this.torsoTilt = lerp(this.torsoTilt, 0.38, 0.06);
      this.headPitchOffset = -0.18;
      this.armAngleR = lerp(this.armAngleR, 1.4, 0.06);
      this.armAngleL = lerp(this.armAngleL, -1.4, 0.06);
      this.bladeRotR = lerp(this.bladeRotR, 1.6, 0.06);
      this.bladeRotL = lerp(this.bladeRotL, -1.6, 0.06);
      if (Math.random() < 0.7) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 76, this.corePos!.y + (Math.random() - 0.5) * 70, '#66eeff', 3, 3.2, 2);
      }
      if ((prevT < 45 && curT >= 45) || (prevT < 92 && curT >= 92)) {
        const isFinal = curT >= 92;
        Sound.bossSlam();
        Effects.shakeMag = isFinal ? 10 : 5;
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, isFinal ? '#ffe078' : '#66eeff', isFinal ? 210 : 120, isFinal ? 4 : 2.5);
        if (isFinal) Effects.triggerFlash(0.45, '#ffffff');
      }
      this.updateParts();
      return;
    }

    this.stateTimer = (this.stateTimer ?? 0) + dt;
    const t = this.stateTimer;

    if (this.state === 'PHASE_CHANGE') {
      this.hoverY = lerp(this.hoverY, 28, 0.08 * dt);
      this.headPitchOffset = lerp(this.headPitchOffset, -0.14, 0.1 * dt);
      this.armAngleR = lerp(this.armAngleR, 2.25, 0.09 * dt);
      this.armAngleL = lerp(this.armAngleL, -2.25, 0.09 * dt);
      this.bladeRotR = lerp(this.bladeRotR, 2.55, 0.09 * dt);
      this.bladeRotL = lerp(this.bladeRotL, -2.55, 0.09 * dt);
      if (Math.random() < 0.65) {
        Effects.spawnParticles(this.corePos!.x + (Math.random() - 0.5) * 70, this.corePos!.y + (Math.random() - 0.5) * 60, '#ffe078', 2, 2.8, 1.8);
      }
      if (t >= 48) {
        this.hoverY = 0;
        this.headPitchOffset = 0;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
      this.updateParts();
      return;
    }

    if (this.state === 'STAGGER') {
      this.hoverY = lerp(this.hoverY, 0, 0.15 * dt);
      this.torsoTilt = lerp(this.torsoTilt, 0.3, 0.12 * dt);
      this.headPitchOffset = -0.16;
      this.armAngleR = lerp(this.armAngleR, 0.85, 0.1 * dt);
      this.armAngleL = lerp(this.armAngleL, -0.85, 0.1 * dt);
      this.bladeRotR = lerp(this.bladeRotR, 1.05, 0.1 * dt);
      this.bladeRotL = lerp(this.bladeRotL, -1.05, 0.1 * dt);
      this.vx *= Math.pow(0.84, dt);
      this.x = clamp(this.x + this.vx * dt, 90, WW() - 90);
      if (t >= 140) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this.posture = 0;
        this.torsoTilt = 0.04;
        this.headPitchOffset = 0;
      }
      this.updateParts();
      return;
    }

    this.combatTicks += dt;
    for (const k of Object.keys(this.patternCooldowns) as SeraphionPattern[]) {
      if (this.patternCooldowns[k] > 0) this.patternCooldowns[k] = Math.max(0, this.patternCooldowns[k] - dt);
    }

    if (this.wallState === 'PLANTED') {
      this.wallTimer -= dt;
    } else if (this.wallState === 'REBOUND') {
      this.wallTimer -= dt;
      const hand = this.wallSide === 'R' ? this.handRPos : this.handLPos;
      const prog = clamp(1 - this.wallTimer / 14, 0, 1);
      this.wallX = lerp(this.wallStartX, hand.x, prog);
      this.wallY = lerp(this.wallStartY, hand.y, prog);
      if (this.wallTimer <= 0) {
        this.wallState = 'NONE';
        if (this.wallSide === 'R') this.hasBladeR = true;
        else this.hasBladeL = true;
        Sound.slash(2);
        Effects.spawnParticles(hand.x, hand.y, auraHex(this.wallAura), 10, 2.8, 2);
      }
    }

    // Update flying boomerangs smoothly from hand height down to chest height
    for (let i = this.boomerangs.length - 1; i >= 0; i--) {
      const b = this.boomerangs[i];
      b.timer += dt;
      b.spin += (b.vx >= 0 ? 0.44 : -0.44) * dt;
      const hand = b.side === 'R' ? this.handRPos : this.handLPos;
      if (b.phase === 'OUT') {
        b.x += b.vx * dt;
        b.y = lerp(b.y, gy - 32, 0.16 * dt);
        if (Math.random() < 0.65) {
          Effects.spawnParticles(b.x, b.y, auraHex(b.aura), 1, 2.0, 1.6);
        }
        if (!b.hitOut && Math.hypot(player.x - b.x, player.y - 12 - b.y) < 36) {
          b.hitOut = true;
          const kDir = b.vx >= 0 ? 1 : -1;
          applySwordHit(18, kDir, b.x, b.y, b.aura, () => {
            b.parriedOut = true;
            b.phase = 'BACK';
            b.timer = 0;
            this.addPosture!(38);
            this.flinchTimer = 10;
          });
        }
        const traveled = Math.abs(b.x - b.startX);
        if (traveled >= Math.abs(b.targetX - b.startX) || b.x < 40 || b.x > WW() - 40) {
          b.phase = 'APEX';
          b.timer = 0;
        }
      } else if (b.phase === 'APEX') {
        if (b.timer >= 9) {
          b.phase = 'BACK';
          b.timer = 0;
        }
      } else {
        const ang = Math.atan2(hand.y - b.y, hand.x - b.x);
        const retSpd = b.parriedOut ? 11.8 : 8.6;
        b.vx = Math.cos(ang) * retSpd;
        b.vy = Math.sin(ang) * retSpd;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (Math.random() < 0.55) {
          Effects.spawnParticles(b.x, b.y, auraHex(b.aura), 1, 1.8, 1.4);
        }
        if (!b.parriedOut && !b.hitBack && Math.hypot(player.x - b.x, player.y - 12 - b.y) < 34) {
          b.hitBack = true;
          const kDir = b.vx >= 0 ? 1 : -1;
          applySwordHit(16, kDir, b.x, b.y, b.aura, () => {
            b.parriedOut = true;
            this.addPosture!(34);
          });
        }
        if (Math.hypot(hand.x - b.x, hand.y - b.y) < 24 || b.timer > 110) {
          if (b.side === 'R') this.hasBladeR = true;
          else this.hasBladeL = true;
          Sound.slash(1);
          Effects.spawnParticles(hand.x, hand.y, auraHex(b.aura), 8, 2.5, 1.8);
          this.boomerangs.splice(i, 1);
        }
      }
    }

    // Update active laser beams
    for (let i = this.activeBeams.length - 1; i >= 0; i--) {
      const bm = this.activeBeams[i];
      bm.life += dt;
      if (!bm.didHit && bm.life <= bm.maxLife * 0.72) {
        const d = BossUtil.pointToSeg(player.x, player.y - 12, bm.x1, bm.y1, bm.x2, bm.y2);
        if (d <= bm.width * 0.5 + 9) {
          bm.didHit = true;
          const kDir = player.x < bm.x1 ? -1 : 1;
          if (bm.tone === 'YELLOW') {
            player.receiveAttack(bm.dmg, kDir, player.x, player.y - 12, true, this, () => {
              if (bm.isFunnelBeam && bm.funnelIdx >= 0 && this.funnels[bm.funnelIdx]) {
                if (this.phase === 2 && this.currentPattern !== 'EYE_FUNNEL_BEAMS') {
                  const f = this.funnels[bm.funnelIdx];
                  f.downTimer = 480;
                  f.aimTimer = 0;
                  f.aimLocked = false;
                  f.flash = 16;
                  Effects.addShockwave(f.x, f.y, '#ffe055', 42, 2);
                  Effects.spawnParticles(f.x, f.y, '#ffe055', 16, 3.6, 2);
                  Effects.spawnFloatingText(f.x, f.y - 14, 'FUNNEL DOWN!', '#ffe055', 17);
                } else {
                  this.addPosture!(28);
                  if (this.funnels[bm.funnelIdx]) this.funnels[bm.funnelIdx].flash = 12;
                }
              }
            });
          } else {
            player.receiveAttack(bm.dmg, kDir, player.x, player.y - 12, false, this);
          }
        }
      }
      if (bm.life >= bm.maxLife) {
        this.activeBeams.splice(i, 1);
      }
    }

    // P2 Passive: 4 funnels fire yellow beams sequentially independently of boss attacks
    if (p2 && this.currentPattern !== 'EYE_FUNNEL_BEAMS') {
      for (let i = 0; i < 4; i++) {
        const f = this.funnels[i];
        if (!f) continue;
        if (f.downTimer > 0) {
          f.downTimer = Math.max(0, f.downTimer - dt);
          if (Math.random() < 0.08 * dt) {
            Effects.spawnParticles(f.x, f.y, '#64748b', 1, 1.0, 1.3);
          }
          if (f.downTimer === 0) {
            f.autoCooldown = 140 + i * 45;
            f.flash = 10;
            Effects.spawnParticles(f.x, f.y, '#ffe078', 8, 2.2, 1.6);
          }
          continue;
        }
        if (f.aimTimer > 0) {
          f.aimTimer -= dt;
          if (f.aimTimer > 10) {
            f.aimX = lerp(f.aimX, player.x, 0.25);
            f.aimY = lerp(f.aimY, player.y - 12, 0.25);
          } else {
            f.aimLocked = true;
          }
          if (f.aimTimer <= 0) {
            const ang = Math.atan2(f.aimY - f.y, f.aimX - f.x);
            this.activeBeams.push({
              x1: f.x,
              y1: f.y,
              x2: f.x + Math.cos(ang) * 760,
              y2: f.y + Math.sin(ang) * 760,
              tone: 'YELLOW',
              life: 0,
              maxLife: 11,
              width: 10,
              dmg: 15,
              didHit: false,
              isFunnelBeam: true,
              funnelIdx: i,
            });
            f.flash = 10;
            f.aimLocked = false;
            f.autoCooldown = 360;
            Sound.slash(2);
          }
        } else {
          f.autoCooldown -= dt;
          if (f.autoCooldown <= 0) {
            f.aimTimer = 28;
            f.aimX = player.x;
            f.aimY = player.y - 12;
            f.aimLocked = false;
            f.flash = 8;
          }
        }
      }
    }

    // === STATE MACHINE ===
    if (this.state === 'COLOR_SHIFT') {
      if (t < 14) {
        const e = easeOutCubic(t / 14);
        this.hoverY = lerp(this.startHoverY, 14, e);
        this.torsoTilt = lerp(this.startTilt, -0.08, e);
        this.headPitchOffset = lerp(0, -0.06, e);
        this.armAngleR = lerp(this.startArmR, 1.85, e);
        this.bladeRotR = lerp(this.startBladeR, 2.35, e);
        this.armAngleL = lerp(this.startArmL, -1.85, e);
        this.bladeRotL = lerp(this.startBladeL, -2.35, e);
      } else {
        if (!this.shiftDone) {
          this.shiftDone = true;
          this.shiftBladeAuras();
        }
        const e = easeInOutCubic((t - 14) / 14);
        this.hoverY = lerp(14, 0, e);
        this.torsoTilt = lerp(-0.08, 0.04, e);
        this.headPitchOffset = lerp(-0.06, 0, e);
        this.armAngleR = lerp(1.85, 0.44, e);
        this.bladeRotR = lerp(2.35, 0.8, e);
        this.armAngleL = lerp(-1.85, -0.46, e);
        this.bladeRotL = lerp(-2.35, -0.8, e);
      }
      if (t >= 28) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this.hoverY = 0;
        this.headPitchOffset = 0;
      }
      this.updateParts();
      return;
    }

    if (this.state === 'RETRIEVE_SWORD') {
      const distWall = this.wallX - this.x;
      this.facing = distWall < 0 ? -1 : 1;
      const stopX = this.wallX - this.facing * 46;
      if (this.subPhase === 0) {
        const diff = stopX - this.x;
        if (Math.abs(diff) > 10) {
          const spd = Math.sign(diff) * Math.min(Math.abs(diff), 6.2);
          this.vx = lerp(this.vx, spd, 0.24 * dt);
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          this.torsoTilt = lerp(this.torsoTilt, 0.16, 0.16 * dt);
          if (this.wallSide === 'R') this.armAngleR = lerp(this.armAngleR, 0.95, 0.18 * dt);
          else this.armAngleL = lerp(this.armAngleL, 0.95, 0.18 * dt);
        } else {
          this.vx = 0;
          this.subPhase = 1;
          this.stateTimer = 0;
          this.retrieveGrabbed = false;
          this.captureStartPose();
        }
      } else {
        const grabT = this.stateTimer;
        if (grabT < 11) {
          const e = easeOutCubic(grabT / 11);
          this.hoverY = lerp(this.startHoverY, -12, e);
          this.torsoTilt = lerp(this.startTilt, 0.28, e);
          if (this.wallSide === 'R') this.armAngleR = lerp(this.startArmR, 0.72, e);
          else this.armAngleL = lerp(this.startArmL, 0.72, e);
        } else {
          if (!this.retrieveGrabbed) {
            this.retrieveGrabbed = true;
            this.wallState = 'NONE';
            if (this.wallSide === 'R') {
              this.hasBladeR = true;
              this.bladeRotR = 0.08;
            } else {
              this.hasBladeL = true;
              this.bladeRotL = 0.08;
            }
            Sound.slash(2);
            Effects.addShockwave(this.wallX, gy - 12, auraHex(this.wallAura), 52, 2.2);
            Effects.spawnParticles(this.wallX, gy - 14, auraHex(this.wallAura), 16, 3.6, 2);
          }
          const e = easeOutCubic((grabT - 11) / 15);
          this.hoverY = lerp(-12, 8, Math.sin(e * Math.PI * 0.7));
          this.torsoTilt = lerp(0.28, -0.06, e);
          if (this.wallSide === 'R') {
            this.armAngleR = lerp(0.72, 1.95 * (1 - e) + 0.44 * e, 0.45);
            this.bladeRotR = lerp(0.08, 0.8, e);
          } else {
            this.armAngleL = lerp(0.72, -0.46, e);
            this.bladeRotL = lerp(0.08, -0.8, e);
          }
          if (grabT >= 26) {
            this.hoverY = 0;
            this.torsoTilt = 0.04;
            this.state = 'IDLE';
            this.stateTimer = 0;
          }
        }
      }
      this.updateParts();
      return;
    }

    if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      const wd = this.windupDur;
      const prog = clamp(t / wd, 0, 1);

      if (pat === 'ALTERNATING_DUO') {
        const arm = this.duoOrder[this.subPhase] ?? 'R';
        if (this.subPhase === 0) {
          // Hit 1 Windup: coil torso back & raise active blade HIGH OVERHEAD-BACK (-2.35 / -2.85)
          const e = easeOutCubic(prog);
          this.hoverY = lerp(this.startHoverY, 12, e);
          this.torsoTilt = lerp(this.startTilt, -0.18, e);
          this.headPitchOffset = lerp(0, -0.07, e);
          if (arm === 'R') {
            this.armAngleR = lerp(this.startArmR, -2.35, e);
            this.bladeRotR = lerp(this.startBladeR, -2.85, e);
            this.armAngleL = lerp(this.startArmL, -0.78, e);
            this.bladeRotL = lerp(this.startBladeL, -1.15, e);
          } else {
            this.armAngleL = lerp(this.startArmL, -2.35, e);
            this.bladeRotL = lerp(this.startBladeL, -2.85, e);
            this.armAngleR = lerp(this.startArmR, 0.35, e);
            this.bladeRotR = lerp(this.startBladeR, 0.65, e);
          }
        } else {
          // Hit 2 Windup: drop low into a coiled backhand uppercut crouch (-0.65 / -1.35)
          const e = easeOutCubic(Math.min(1, prog * (this.duoDelayed ? 1.65 : 1.1)));
          this.hoverY = lerp(this.startHoverY, -10, e);
          this.torsoTilt = lerp(this.startTilt, 0.16, e);
          this.headPitchOffset = lerp(0, 0.05, e);
          if (arm === 'R') {
            this.armAngleR = lerp(this.startArmR, -0.65, e);
            this.bladeRotR = lerp(this.startBladeR, -1.35, e);
            this.armAngleL = lerp(this.startArmL, -0.75, e);
            this.bladeRotL = lerp(this.startBladeL, -1.1, e);
          } else {
            this.armAngleL = lerp(this.startArmL, -0.65, e);
            this.bladeRotL = lerp(this.startBladeL, -1.35, e);
            this.armAngleR = lerp(this.startArmR, -0.55, e);
            this.bladeRotR = lerp(this.startBladeR, -0.9, e);
          }
          if (this.duoDelayed && prog > 0.35 && Math.random() < 0.55 * dt) {
            const tip = arm === 'R' ? this.tipRPos : this.tipLPos;
            const aura = arm === 'R' ? this.auraR : this.auraL;
            Effects.spawnParticles(tip.x, tip.y, auraHex(aura), 1, 2.4, 1.8);
          }
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.attackDidHit = false;
          this.captureStartPose();
          this.vx = this.facing * (this.subPhase === 0 ? 5.2 : 6.0);
          Sound.swordSwing();
        }
      } else if (pat === 'SWORD_WALL_DROP') {
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, 18, e);
        this.torsoTilt = lerp(this.startTilt, -0.2, e);
        this.headPitchOffset = lerp(0, -0.06, e);
        if (this.wallSide === 'R') {
          this.armAngleR = lerp(this.startArmR, -2.75, e);
          this.bladeRotR = lerp(this.startBladeR, -3.05, e);
          this.armAngleL = lerp(this.startArmL, -0.65, e);
        } else {
          this.armAngleL = lerp(this.startArmL, -2.75, e);
          this.bladeRotL = lerp(this.startBladeL, -3.05, e);
          this.armAngleR = lerp(this.startArmR, 0.55, e);
        }
        if (t < wd * 0.55) {
          this.wallX = lerp(this.wallX, clamp(player.x, 76, WW() - 76), 0.18 * dt);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.captureStartPose();
          this.wallState = 'DROPPING';
          this.wallDidHit = false;
          if (this.wallSide === 'R') {
            this.hasBladeR = false;
            this.wallStartX = this.handRPos.x;
            this.wallStartY = this.handRPos.y;
          } else {
            this.hasBladeL = false;
            this.wallStartX = this.handLPos.x;
            this.wallStartY = this.handLPos.y;
          }
          this.wallY = this.wallStartY;
          Sound.slash(2);
        }
      } else if (pat === 'CLOSE_CRYSTAL_PUNISH') {
        // Rise high & flare arms while lower crystal legs glow crimson red
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, 46, e);
        this.torsoTilt = lerp(this.startTilt, -0.14, e);
        this.headPitchOffset = lerp(0, -0.1, e);
        this.armAngleR = lerp(this.startArmR, 1.35, e);
        this.bladeRotR = lerp(this.startBladeR, 1.75, e);
        this.armAngleL = lerp(this.startArmL, -1.35, e);
        this.bladeRotL = lerp(this.startBladeL, -1.75, e);
        if (Math.random() < 0.6 * dt) {
          Effects.spawnParticles(this.x + (Math.random() - 0.5) * 34, gy - 40 - this.hoverY * 0.5, '#ff4455', 1, 2.4, 1.8);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.attackDidHit = false;
          this.crystalSlamDone = false;
          this.captureStartPose();
        }
      } else if (pat === 'DASH_DRAG_SLASH') {
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, -16, e);
        this.torsoTilt = lerp(this.startTilt, 0.34, e);
        this.headPitchOffset = lerp(0, 0.1, e);
        this.dragActive = true;
        if (this.dragArm === 'R') {
          this.armAngleR = lerp(this.startArmR, -0.45, e);
          this.armAngleL = lerp(this.startArmL, 0.55, e);
          this.bladeRotL = lerp(this.startBladeL, 0.85, e);
        } else {
          this.armAngleL = lerp(this.startArmL, -0.45, e);
          this.armAngleR = lerp(this.startArmR, 0.55, e);
          this.bladeRotR = lerp(this.startBladeR, 0.85, e);
        }
        const tip = this.dragArm === 'R' ? this.tipRPos : this.tipLPos;
        const aura = this.dragArm === 'R' ? this.auraR : this.auraL;
        if (Math.random() < 0.65 * dt) {
          Effects.spawnParticles(tip.x, gy - 2, auraHex(aura), 1, 2.6, 1.8);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.subPhase = 0;
          this.attackDidHit = false;
          this.captureStartPose();
          Sound.dash();
        }
      } else if (pat === 'TWIN_BOOMERANG') {
        const e = easeOutCubic(prog);
        this.torsoTilt = lerp(this.startTilt, -0.18, e);
        this.armAngleR = lerp(this.startArmR, -1.45, e);
        this.bladeRotR = lerp(this.startBladeR, -1.95, e);
        this.armAngleL = lerp(this.startArmL, 0.72, e);
        this.bladeRotL = lerp(this.startBladeL, 1.05, e);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.subPhase = 0;
          this.captureStartPose();
        }
      } else if (pat === 'DETACHED_MID_CLEAVE') {
        const e = easeOutCubic(prog);
        const dir = this.facing;
        this.torsoTilt = lerp(this.startTilt, 0.14, e);
        if (this.detachedArm === 'R') {
          this.armAngleR = lerp(this.startArmR, 1.45, e);
        } else {
          this.armAngleL = lerp(this.startArmL, 1.45, e);
        }
        this.detachedActive = true;
        this.detachedX = lerp(this.detachedX, this.x + dir * 185, e);
        this.detachedY = lerp(this.detachedY, gy - 96, e);
        this.detachedRot = lerp(this.detachedRot, dir * 1.85, e);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.attackDidHit = false;
          this.captureStartPose();
          Sound.swordSwing();
        }
      } else if (pat === 'EYE_FUNNEL_BEAMS') {
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, 18, e);
        this.torsoTilt = lerp(this.startTilt, -0.08, e);
        this.headPitchOffset = lerp(0, 0.1, e);
        this.armAngleR = lerp(this.startArmR, 0.95, e);
        this.armAngleL = lerp(this.startArmL, -0.95, e);
        this.bladeRotR = lerp(this.startBladeR, 1.25, e);
        this.bladeRotL = lerp(this.startBladeL, -1.25, e);
        if (t < wd * 0.64) {
          this.beamTargetX = lerp(this.beamTargetX, player.x, 0.24);
          this.beamTargetY = lerp(this.beamTargetY, player.y - 12, 0.24);
        } else {
          this.beamAimLocked = true;
        }
        if (Math.random() < 0.55 * dt) {
          Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#ff4455', 1, 2.4, 1.8);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.beamFiredEye = false;
          this.beamFunnelStep = 0;
          this.beamFunnelTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'SANCTUARY_DISCHARGE') {
        // Rise briefly, then slam lower crystal legs deep into the stage floor and channel energy!
        if (t < 14) {
          const e = easeOutCubic(t / 14);
          this.hoverY = lerp(this.startHoverY, 42, e);
          this.torsoTilt = lerp(this.startTilt, -0.14, e);
          this.armAngleR = lerp(this.startArmR, 1.9, e);
          this.armAngleL = lerp(this.startArmL, -1.9, e);
          this.bladeRotR = lerp(this.startBladeR, 2.2, e);
          this.bladeRotL = lerp(this.startBladeL, -2.2, e);
        } else if (t < 22) {
          const e = easeOutCubic((t - 14) / 8);
          this.hoverY = lerp(42, -28, e);
          this.torsoTilt = lerp(-0.14, 0.14, e);
          this.headPitchOffset = lerp(0, -0.12, e);
          this.armAngleR = lerp(1.9, 1.05, e);
          this.armAngleL = lerp(-1.9, -1.05, e);
          this.bladeRotR = lerp(2.2, 0.9, e);
          this.bladeRotL = lerp(-2.2, -0.9, e);
        } else {
          if (!this.dischargeStabbed) {
            this.dischargeStabbed = true;
            Sound.bossSlam();
            Effects.shakeMag = 6.5;
            Effects.addShockwave(this.x, gy - 4, '#66eeff', 220, 3);
            this.spawnGroundDestruction(this.x, '#ff3344');
          }
          this.hoverY = -28 + Math.sin(t * 1.4) * 1.5;
          this.torsoTilt = 0.14;
          if (Math.random() < 0.95 * dt) {
            Effects.spawnParticles(Math.random() * WW(), gy - 4, prog > 0.65 ? '#ff4455' : '#66eeff', 2, 3.0, 2);
          }
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.attackDidHit = false;
          this.captureStartPose();
          Sound.bossSlam();
          Sound.ultimate(false);
          Effects.shakeMag = 10;
          Effects.triggerFlash(0.32, '#ff3344');
          for (let px = 45; px < WW(); px += 62) {
            const mh = 85 + Math.random() * 44;
            this.crystalPillars.push({
              x: px + (Math.random() - 0.5) * 16,
              w: 16 + Math.random() * 14,
              h: mh,
              maxH: mh,
              color: px % 2 === 0 ? '#ff3344' : '#66eeff',
              life: 0,
              maxLife: 24,
            });
            if (px % 124 < 65) Effects.addShockwave(px, gy - 6, '#ff3344', 86, 2.8);
            Effects.spawnParticles(px, gy - 14, '#ff5566', 6, 4.5, 2.4);
          }
        }
      } else if (pat === 'P2_SERAPH_JUDGMENT') {
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, -16, e);
        this.torsoTilt = lerp(this.startTilt, 0.34, e);
        this.headPitchOffset = lerp(0, 0.1, e);
        this.dragActive = true;
        this.armAngleR = lerp(this.startArmR, -0.45, e);
        this.armAngleL = lerp(this.startArmL, 0.55, e);
        this.bladeRotL = lerp(this.startBladeL, 0.85, e);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.subPhase = 0;
          this.attackDidHit = false;
          this.captureStartPose();
          Sound.dash();
        }
      }
      this.updateParts();
      return;
    }

    if (this.state === 'ATTACK') {
      const pat = this.currentPattern;
      const dir = this.facing;

      if (pat === 'ALTERNATING_DUO') {
        const arm = this.duoOrder[this.subPhase] ?? 'R';
        const aura = arm === 'R' ? this.auraR : this.auraL;
        const swingProg = clamp(t / 10, 0, 1);
        const e = easeOutCubic(swingProg);

        this.vx *= Math.pow(0.84, dt);
        this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);

        if (this.subPhase === 0) {
          // Hit 1: Overhead-to-low-forward sweeping arc (-2.35 -> -5.65)
          this.hoverY = lerp(this.startHoverY, -4, e);
          this.torsoTilt = lerp(this.startTilt, 0.26, e);
          this.headPitchOffset = lerp(-0.07, 0.06, e);
          if (arm === 'R') {
            this.armAngleR = lerp(-2.35, -5.65, e);
            this.bladeRotR = lerp(-2.85, -5.45, e);
          } else {
            this.armAngleL = lerp(-2.35, -5.65, e);
            this.bladeRotL = lerp(-2.85, -5.45, e);
          }
        } else {
          // Hit 2: Low-to-high rising reverse cleave (-0.65 -> +2.25)
          this.hoverY = lerp(this.startHoverY, 12, e);
          this.torsoTilt = lerp(this.startTilt, -0.18, e);
          this.headPitchOffset = lerp(0.05, -0.08, e);
          if (arm === 'R') {
            this.armAngleR = lerp(-0.65, 2.25, e);
            this.bladeRotR = lerp(-1.35, 2.65, e);
          } else {
            this.armAngleL = lerp(-0.65, 2.25, e);
            this.bladeRotL = lerp(-1.35, 2.65, e);
          }
        }

        this.updateParts();
        if (t < 10) {
          this.pushRibbon(arm, auraHex(aura));
        }

        if (t >= 2 && t <= 9 && !this.attackDidHit) {
          const hand = arm === 'R' ? this.handRPos : this.handLPos;
          const tip = arm === 'R' ? this.tipRPos : this.tipLPos;
          const dSeg = BossUtil.pointToSeg(player.x, player.y - 12, hand.x, hand.y, tip.x, tip.y);
          const inSwing =
            (player.x - this.x) * dir > -24 &&
            Math.abs(player.x - this.x) <= 138 &&
            player.y >= gy - 110;
          if (dSeg < 30 || inSwing) {
            this.attackDidHit = true;
            const dmg = this.subPhase === 0 ? 18 : 20;
            applySwordHit(dmg, dir, tip.x, tip.y, aura);
          }
        }

        if (t >= 13) {
          const canChainSecond = this.subPhase === 0 && this.hasBladeR && this.hasBladeL;
          if (canChainSecond) {
            this.subPhase = 1;
            this.state = 'WINDUP';
            this.stateTimer = 0;
            this.facing = player.x < this.x ? -1 : 1;
            this.captureStartPose();
            this.duoDelayed = Math.random() < 0.26;
            this.windupDur = this.duoDelayed ? (p2 ? 30 : 34) : p2 ? 16 : 19;
            const nextArm = this.duoOrder[1];
            const nextTone = nextArm === 'R' ? this.auraR : this.auraL;
            Sound.bossWarn(nextTone !== 'YELLOW');
          } else {
            this.state = 'RECOVER';
            this.stateTimer = 0;
            this.captureStartPose();
          }
        }
        return;
      } else if (pat === 'SWORD_WALL_DROP') {
        const dropDur = 11;
        const prog = clamp(t / dropDur, 0, 1);
        const throwE = easeOutCubic(Math.min(1, t / 7));
        this.hoverY = lerp(this.startHoverY, 2, throwE);
        this.torsoTilt = lerp(this.startTilt, 0.26, throwE);
        if (this.wallSide === 'R') {
          this.armAngleR = lerp(-2.75, -5.2, throwE);
        } else {
          this.armAngleL = lerp(-2.75, -5.2, throwE);
        }
        this.wallX = lerp(this.wallStartX, this.wallX, 0.22);
        this.wallY = lerp(this.wallStartY, gy, prog * prog);

        if (!this.wallDidHit && prog >= 0.55) {
          if (Math.abs(player.x - this.wallX) <= 30 && player.y >= gy - 78) {
            this.wallDidHit = true;
            const kDir = player.x < this.wallX ? -1 : 1;
            applySwordHit(22, kDir, this.wallX, gy - 20, this.wallAura, () => {
              this.wallState = 'REBOUND';
              this.wallTimer = 14;
              this.wallStartX = this.wallX;
              this.wallStartY = this.wallY;
              this.addPosture!(54);
              this.flinchTimer = 14;
            });
          }
        }

        if (this.wallState === 'REBOUND') {
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        } else if (t >= dropDur) {
          this.wallState = 'PLANTED';
          this.wallY = gy;
          this.wallTimer = 600;
          Sound.bossSlam();
          Effects.shakeMag = 6.5;
          this.spawnGroundDestruction(this.wallX, auraHex(this.wallAura));
          Effects.addShockwave(this.wallX, gy - 4, auraHex(this.wallAura), 84, 2.5);
          Effects.spawnParticles(this.wallX, gy - 8, auraHex(this.wallAura), 22, 4.2, 2.2);
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'CLOSE_CRYSTAL_PUNISH') {
        if (t < 5) {
          const e = easeOutCubic(t / 5);
          this.hoverY = lerp(this.startHoverY, -28, e);
          this.torsoTilt = lerp(this.startTilt, 0.2, e);
          this.armAngleR = lerp(this.startArmR, 1.58, e);
          this.bladeRotR = lerp(this.startBladeR, 1.9, e);
          this.armAngleL = lerp(this.startArmL, -1.58, e);
          this.bladeRotL = lerp(this.startBladeL, -1.9, e);
        } else {
          if (!this.crystalSlamDone) {
            this.crystalSlamDone = true;
            Sound.bossSlam();
            Effects.shakeMag = 8.5;
            Effects.triggerHitStop(5, 6);
            this.spawnGroundDestruction(this.x, '#ff3344');
            Effects.addShockwave(this.x, gy - 6, '#ff3344', 120, 3.6);
            Effects.spawnParticles(this.x, gy - 8, '#ff5566', 26, 5.2, 2.4);
            Effects.spawnParticles(this.x, gy - 6, '#99f6ff', 14, 3.8, 2.0);
            for (const off of [-64, -32, 32, 64]) {
              this.crystalPillars.push({
                x: this.x + off,
                w: 16,
                h: 56,
                maxH: 56,
                color: '#ff3344',
                life: 0,
                maxLife: 18,
              });
            }
          }
          this.hoverY = -28 + Math.sin(t * 1.2) * 1.5;
          if (!this.attackDidHit && t <= 10) {
            if (Math.abs(player.x - this.x) <= 92 && player.y >= gy - 78) {
              this.attackDidHit = true;
              const kDir = player.x < this.x ? -1 : 1;
              player.receiveAttack(26, kDir, this.x, gy - 18, false, this, null, {
                knockSpeedX: 7.4,
                knockSpeedY: -4.2,
              });
            }
          }
        }
        if (t >= 16) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'DASH_DRAG_SLASH') {
        const aura = this.dragArm === 'R' ? this.auraR : this.auraL;
        if (this.subPhase === 0) {
          this.dragActive = true;
          this.hoverY = -16;
          this.torsoTilt = 0.34;
          const dashSpd = p2 ? 11.2 : 9.2;
          this.vx = dir * dashSpd;
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          const tip = this.dragArm === 'R' ? this.tipRPos : this.tipLPos;
          if (Math.random() < 0.95 * dt) {
            const sparkAng = dir < 0 ? -0.14 - Math.random() * 0.65 : Math.PI + 0.14 + Math.random() * 0.65;
            Effects.addSparkLine(tip.x, gy - 2, sparkAng, 16 + Math.random() * 20, auraHex(aura));
            Effects.spawnParticles(tip.x, gy - 2, '#ffffff', 2, 3.6, 2, 0.08);
            Effects.spawnParticles(tip.x, gy - 1, '#99f6ff', 2, 3.0, 2.2, 0.07);
          }
          const distAhead = (player.x - this.x) * dir;
          if (distAhead <= 82 || t >= 24) {
            this.subPhase = 1;
            this.stateTimer = 0;
            this.dragActive = false;
            this.attackDidHit = false;
            this.captureStartPose();
            Sound.swordSwing();
          }
        } else {
          // Violent low-to-skyward upward sweep from floor
          const e = easeOutCubic(clamp(t / 9, 0, 1));
          this.vx *= Math.pow(0.8, dt);
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          this.hoverY = lerp(this.startHoverY, 16, e);
          this.torsoTilt = lerp(this.startTilt, -0.24, e);
          this.headPitchOffset = lerp(0.1, -0.12, e);
          if (this.dragArm === 'R') {
            this.armAngleR = lerp(this.startArmR, 2.35, e);
            this.bladeRotR = lerp(this.startBladeR, 2.68, e);
          } else {
            this.armAngleL = lerp(this.startArmL, 2.35, e);
            this.bladeRotL = lerp(this.startBladeL, 2.68, e);
          }
          this.updateParts();
          if (t < 10) {
            this.pushRibbon(this.dragArm, auraHex(aura));
          }
          if (t >= 1 && t <= 8 && !this.attackDidHit) {
            const hand = this.dragArm === 'R' ? this.handRPos : this.handLPos;
            const tip = this.dragArm === 'R' ? this.tipRPos : this.tipLPos;
            const dSeg = BossUtil.pointToSeg(player.x, player.y - 12, hand.x, hand.y, tip.x, tip.y);
            const inArc =
              (player.x - this.x) * dir > -22 &&
              Math.abs(player.x - this.x) <= 135 &&
              player.y >= gy - 125;
            if (dSeg < 32 || inArc) {
              this.attackDidHit = true;
              applySwordHit(26, dir, tip.x, tip.y, aura);
            }
          }
          if (t >= 13) {
            this.state = 'RECOVER';
            this.stateTimer = 0;
            this.captureStartPose();
          }
          return;
        }
      } else if (pat === 'TWIN_BOOMERANG') {
        const spawnBoom = (side: BladeSide) => {
          const hand = side === 'R' ? this.handRPos : this.handLPos;
          const aura = side === 'R' ? this.auraR : this.auraL;
          if (side === 'R') this.hasBladeR = false;
          else this.hasBladeL = false;
          const range = clamp(Math.abs(player.x - this.x) + 85, 220, 340);
          const targetX = clamp(this.x + dir * range, 55, WW() - 55);
          this.boomerangs.push({
            side,
            aura,
            x: hand.x,
            y: hand.y,
            vx: dir * (p2 ? 8.8 : 7.8),
            vy: 0,
            spin: 0,
            phase: 'OUT',
            timer: 0,
            startX: hand.x,
            targetX,
            hitOut: false,
            hitBack: false,
            parriedOut: false,
          });
          Sound.slash(2);
          Effects.spawnParticles(hand.x, hand.y, auraHex(aura), 10, 3.0, 2);
        };

        if (this.subPhase === 0) {
          // Whip R arm forward (-1.45 -> +1.50), cock L arm back (-1.55)
          const e = easeOutCubic(clamp(t / 7, 0, 1));
          this.torsoTilt = lerp(-0.18, 0.24, e);
          this.armAngleR = lerp(-1.45, 1.5, e);
          this.armAngleL = lerp(0.72, -1.55, e);
          this.bladeRotL = lerp(1.05, -2.05, e);
          if (t >= 5 && this.hasBladeR) {
            spawnBoom('R');
          }
          if (t >= 13) {
            this.subPhase = 1;
            this.stateTimer = 0;
          }
        } else {
          // Whip L arm forward (-1.55 -> +1.50)
          const e = easeOutCubic(clamp(t / 7, 0, 1));
          this.torsoTilt = lerp(0.24, 0.3, e);
          this.armAngleL = lerp(-1.55, 1.5, e);
          this.armAngleR = lerp(1.5, 0.45, e);
          if (t >= 5 && this.hasBladeL) {
            spawnBoom('L');
          }
          if (t >= 14) {
            this.state = 'RECOVER';
            this.stateTimer = 0;
            this.captureStartPose();
          }
        }
      } else if (pat === 'DETACHED_MID_CLEAVE') {
        const aura = this.detachedArm === 'R' ? this.auraR : this.auraL;
        const spinP = easeOutCubic(clamp(t / 10, 0, 1));
        this.torsoTilt = lerp(this.startTilt, -0.08, spinP);
        if (this.detachedArm === 'R') this.armAngleR = lerp(1.45, 0.25, spinP);
        else this.armAngleL = lerp(1.45, 0.25, spinP);

        // Wide telekinetic slash sweep across [66..218px]
        this.detachedX = this.x + dir * (185 - Math.sin(spinP * Math.PI * 0.8) * 76);
        this.detachedY = gy - 96 + spinP * 68;
        this.detachedRot = dir * (1.85 - spinP * 3.15);

        if (t < 10) {
          this.pushRibbon('DETACHED', auraHex(aura));
        }

        if (t >= 1 && t <= 9 && !this.attackDidHit) {
          const forwardDist = (player.x - this.x) * dir;
          if (forwardDist >= 66 && forwardDist <= 218 && player.y >= gy - 110) {
            this.attackDidHit = true;
            applySwordHit(24, dir, this.detachedX, this.detachedY, aura);
          }
        }
        if (t >= 13) {
          this.detachedActive = false;
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'EYE_FUNNEL_BEAMS') {
        if (!this.beamFiredEye) {
          this.beamFiredEye = true;
          this.headPitchOffset = -0.14;
          this.torsoTilt = -0.14;
          const ang = Math.atan2(this.beamTargetY - this.headPos!.y, this.beamTargetX - this.headPos!.x);
          const x2 = this.headPos!.x + Math.cos(ang) * 860;
          const y2 = this.headPos!.y + Math.sin(ang) * 860;
          this.activeBeams.push({
            x1: this.headPos!.x,
            y1: this.headPos!.y,
            x2,
            y2,
            tone: 'RED',
            life: 0,
            maxLife: 16,
            width: 18,
            dmg: 24,
            didHit: false,
            isFunnelBeam: false,
            funnelIdx: -1,
          });
          Sound.magicCast();
          Effects.shakeMag = 5;
          Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#ff4455', 18, 4.2, 2);
          Effects.spawnParticles(this.beamTargetX, gy - 4, '#ff4455', 16, 4.0, 2);
        }

        this.beamFunnelTimer += dt;
        const stepInterval = p2 ? 9 : 11;
        if (this.beamFunnelStep < 4 && this.beamFunnelTimer >= 6 + this.beamFunnelStep * stepInterval) {
          const idx = this.beamFunnelStep;
          this.beamFunnelStep++;
          const fl = this.beamFunnelLock[idx];
          if (fl && this.funnels[idx] && this.funnels[idx].downTimer <= 0) {
            fl.active = true;
            fl.timer = 0;
            fl.tx = player.x;
            fl.ty = player.y - 12;
            fl.locked = false;
            this.funnels[idx].flash = 8;
          }
        }

        for (let idx = 0; idx < 4; idx++) {
          const fl = this.beamFunnelLock[idx];
          const f = this.funnels[idx];
          if (!fl || !fl.active || !f) continue;
          fl.timer += dt;
          if (fl.timer < 7) {
            fl.tx = lerp(fl.tx, player.x, 0.28);
            fl.ty = lerp(fl.ty, player.y - 12, 0.28);
          } else {
            fl.locked = true;
          }
          if (fl.timer >= 14) {
            fl.active = false;
            const ang = Math.atan2(fl.ty - f.y, fl.tx - f.x);
            this.activeBeams.push({
              x1: f.x,
              y1: f.y,
              x2: f.x + Math.cos(ang) * 760,
              y2: f.y + Math.sin(ang) * 760,
              tone: 'YELLOW',
              life: 0,
              maxLife: 11,
              width: 11,
              dmg: 14,
              didHit: false,
              isFunnelBeam: true,
              funnelIdx: idx,
            });
            f.flash = 10;
            Sound.slash(2);
          }
        }

        const allLocksDone = this.beamFunnelStep >= 4 && this.beamFunnelLock.every((l) => !l.active);
        if (allLocksDone && t >= 30) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'SANCTUARY_DISCHARGE') {
        const e = easeOutCubic(clamp(t / 10, 0, 1));
        this.hoverY = lerp(-28, 18, e);
        this.torsoTilt = lerp(0.14, -0.18, e);
        this.headPitchOffset = lerp(-0.12, -0.16, e);
        this.armAngleR = lerp(1.05, 2.25, e);
        this.armAngleL = lerp(-1.05, -2.25, e);
        this.bladeRotR = lerp(0.9, 2.5, e);
        this.bladeRotL = lerp(-0.9, -2.5, e);
        if (!this.attackDidHit && t <= 10) {
          if (player.y > gy - 125) {
            this.attackDidHit = true;
            const kDir = player.x < this.x ? -1 : 1;
            player.receiveAttack(34, kDir, player.x, gy - 32, false, this);
          }
        }
        if (t >= 20) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'P2_SERAPH_JUDGMENT') {
        if (this.subPhase === 0) {
          this.dragActive = true;
          this.hoverY = -16;
          this.torsoTilt = 0.34;
          this.vx = dir * 11.4;
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          if (Math.random() < 0.95 * dt) {
            Effects.addSparkLine(this.tipRPos.x, gy - 2, dir < 0 ? -0.35 : Math.PI + 0.35, 18, auraHex(this.auraR));
            Effects.spawnParticles(this.tipRPos.x, gy - 2, '#ffffff', 2, 3.4, 2);
          }
          if ((player.x - this.x) * dir <= 80 || t >= 22) {
            this.subPhase = 1;
            this.stateTimer = 0;
            this.dragActive = false;
            this.attackDidHit = false;
            this.captureStartPose();
            Sound.swordSwing();
          }
        } else if (this.subPhase === 1) {
          const e = easeOutCubic(clamp(t / 9, 0, 1));
          this.vx *= Math.pow(0.8, dt);
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          this.hoverY = lerp(this.startHoverY, 16, e);
          this.torsoTilt = lerp(this.startTilt, -0.24, e);
          this.armAngleR = lerp(this.startArmR, 2.35, e);
          this.bladeRotR = lerp(this.startBladeR, 2.68, e);
          this.updateParts();
          if (t < 9) this.pushRibbon('R', auraHex(this.auraR));

          if (t >= 1 && t <= 8 && !this.attackDidHit) {
            if ((player.x - this.x) * dir > -20 && Math.abs(player.x - this.x) <= 136 && player.y >= gy - 120) {
              this.attackDidHit = true;
              applySwordHit(22, dir, this.tipRPos.x, this.tipRPos.y, this.auraR);
            }
          }
          if (t >= 11) {
            this.subPhase = 2;
            this.stateTimer = 0;
            this.facing = player.x < this.x ? -1 : 1;
            this.captureStartPose();
            this.detachedActive = true;
            this.detachedArm = 'L';
            this.detachedX = this.handLPos.x;
            this.detachedY = this.handLPos.y;
            this.detachedRot = this.bladeRotL;
            Sound.bossWarn(this.auraL !== 'YELLOW');
          }
          return;
        } else if (this.subPhase === 2) {
          const e = easeOutCubic(clamp(t / 18, 0, 1));
          this.torsoTilt = lerp(this.startTilt, 0.14, e);
          this.armAngleL = lerp(this.startArmL, 1.45, e);
          this.detachedX = lerp(this.detachedX, this.x + dir * 185, e);
          this.detachedY = lerp(this.detachedY, gy - 96, e);
          this.detachedRot = lerp(this.detachedRot, dir * 1.85, e);
          if (t >= 18) {
            this.subPhase = 3;
            this.stateTimer = 0;
            this.attackDidHit = false;
            this.captureStartPose();
            Sound.swordSwing();
          }
        } else if (this.subPhase === 3) {
          const spinP = easeOutCubic(clamp(t / 10, 0, 1));
          this.torsoTilt = lerp(this.startTilt, -0.08, spinP);
          this.armAngleL = lerp(1.45, 0.25, spinP);
          this.detachedX = this.x + dir * (185 - Math.sin(spinP * Math.PI * 0.8) * 76);
          this.detachedY = gy - 96 + spinP * 68;
          this.detachedRot = dir * (1.85 - spinP * 3.15);
          if (t < 10) this.pushRibbon('DETACHED', auraHex(this.auraL));
          if (t >= 1 && t <= 8 && !this.attackDidHit) {
            const forwardDist = (player.x - this.x) * dir;
            if (forwardDist >= 64 && forwardDist <= 218 && player.y >= gy - 110) {
              this.attackDidHit = true;
              applySwordHit(22, dir, this.detachedX, this.detachedY, this.auraL);
            }
          }
          if (t >= 11) {
            this.detachedActive = false;
            this.subPhase = 4;
            this.stateTimer = 0;
            this.captureStartPose();
            this.ultTargetX = clamp(player.x, 110, WW() - 110);
            Sound.bossWarn(true);
            Sound.magicCast();
          }
        } else if (this.subPhase === 4) {
          const e = easeOutCubic(clamp(t / 28, 0, 1));
          this.hoverY = lerp(this.startHoverY, 108, e);
          this.x = lerp(this.x, this.ultTargetX, 0.16 * dt);
          this.torsoTilt = lerp(this.startTilt, -0.2, e);
          this.headPitchOffset = lerp(0, -0.1, e);
          this.armAngleR = lerp(this.startArmR, 2.55, e);
          this.bladeRotR = lerp(this.startBladeR, 2.95, e);
          this.armAngleL = lerp(this.startArmL, -2.55, e);
          this.bladeRotL = lerp(this.startBladeL, -2.95, e);
          if (t < 15) {
            this.ultTargetX = lerp(this.ultTargetX, clamp(player.x, 110, WW() - 110), 0.18 * dt);
          }
          if (t >= 28) {
            this.subPhase = 5;
            this.stateTimer = 0;
            this.attackDidHit = false;
            this.ultSlamDone = false;
            this.captureStartPose();
            Sound.swordSwing();
          }
        } else {
          // Heaven-splitting X-cross slam!
          const slamE = easeOutCubic(clamp(t / 8, 0, 1));
          this.hoverY = lerp(108, -22, slamE);
          this.torsoTilt = lerp(-0.2, 0.32, slamE);
          this.headPitchOffset = lerp(-0.1, 0.1, slamE);
          this.armAngleR = lerp(2.55, 0.42, slamE);
          this.bladeRotR = lerp(2.95, 0.28, slamE);
          this.armAngleL = lerp(-2.55, -5.92, slamE);
          this.bladeRotL = lerp(-2.95, -6.0, slamE);
          this.updateParts();
          if (t < 9) {
            this.pushRibbon('R', auraHex(this.auraR));
            this.pushRibbon('L', auraHex(this.auraL));
          }
          if (!this.ultSlamDone && t >= 6.5) {
            this.ultSlamDone = true;
            Sound.bossSlam();
            Effects.shakeMag = 11;
            Effects.triggerHitStop(6, 7);
            this.spawnGroundDestruction(this.x, '#ffe078');
            Effects.addShockwave(this.x, gy - 6, '#ffe078', 155, 3.8);
            Effects.addShockwave(this.x, gy - 6, '#ff3344', 110, 3);
            Effects.spawnHeavyImpact(this.x, gy - 8, 1, '#ffe078');
            for (const off of [-72, -36, 36, 72]) {
              this.crystalPillars.push({
                x: this.x + off,
                w: 18,
                h: 68,
                maxH: 68,
                color: Math.abs(off) < 50 ? '#ffe078' : '#ff3344',
                life: 0,
                maxLife: 22,
              });
            }
          }
          if (this.ultSlamDone && !this.attackDidHit && t <= 13) {
            if (Math.abs(player.x - this.x) <= 98 && player.y >= gy - 90) {
              this.attackDidHit = true;
              const kDir = player.x < this.x ? -1 : 1;
              player.receiveAttack(34, kDir, this.x, gy - 20, false, this, null, {
                knockSpeedX: 7.2,
                knockSpeedY: -3.8,
              });
            }
          }
          if (t >= 18) {
            this.state = 'RECOVER';
            this.stateTimer = 0;
            this.captureStartPose();
          }
          return;
        }
      }
      this.updateParts();
      return;
    }

    if (this.state === 'RECOVER') {
      const e = easeInOutCubic(clamp(t / Math.max(1, this.recoverDur), 0, 1));
      this.vx *= Math.pow(0.82, dt);
      this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
      this.hoverY = lerp(this.startHoverY, 0, e);
      this.torsoTilt = lerp(this.startTilt, 0.04, e);
      this.headPitchOffset = lerp(this.headPitchOffset, 0, 0.18 * dt);
      this.armAngleR = lerp(this.startArmR, 0.44, e);
      this.armAngleL = lerp(this.startArmL, -0.46, e);
      this.bladeRotR = lerp(this.startBladeR, 0.8, e);
      this.bladeRotL = lerp(this.startBladeL, -0.8, e);
      if (t >= this.recoverDur) {
        const swordPat =
          this.currentPattern === 'ALTERNATING_DUO' ||
          this.currentPattern === 'SWORD_WALL_DROP' ||
          this.currentPattern === 'DASH_DRAG_SLASH' ||
          this.currentPattern === 'TWIN_BOOMERANG' ||
          this.currentPattern === 'DETACHED_MID_CLEAVE' ||
          this.currentPattern === 'P2_SERAPH_JUDGMENT';
        this.finishAttackToIdle(swordPat);
      }
      this.updateParts();
      return;
    }

    // === IDLE & MOVE ===
    const dx = player.x - this.x;
    const absDx = Math.abs(dx);
    if (absDx > 10) {
      this.facing = dx < 0 ? -1 : 1;
    }

    if (this.wallState === 'PLANTED' && this.wallTimer <= 0) {
      this.state = 'RETRIEVE_SWORD';
      this.stateTimer = 0;
      this.subPhase = 0;
      this.updateParts();
      return;
    }

    if (this.state === 'MOVE') {
      const moveDir = dx < 0 ? -1 : 1;
      this.walkCycle += (p2 ? 0.056 : 0.044) * dt;
      const cadence = 0.68 + 0.42 * Math.pow(Math.max(0, Math.sin(this.walkCycle)), 0.85);
      const moveSpd = (p2 ? 1.12 : 0.88) * cadence;
      this.vx = lerp(this.vx, moveDir * moveSpd, Math.min(1, 0.16 * dt));
      this.x = clamp(this.x + this.vx * dt, 90, WW() - 90);
      this.torsoTilt = lerp(this.torsoTilt, 0.08 + Math.sin(this.walkCycle) * 0.018, Math.min(1, 0.1 * dt));
      this.hoverY = lerp(this.hoverY, Math.sin(this.walkCycle) * 2.2, Math.min(1, 0.12 * dt));

      if (t >= (p2 ? 24 : 34) || absDx <= 118) {
        this.chooseAttack(player);
      }
    } else {
      this.state = 'IDLE';
      this.hoverY = lerp(this.hoverY, 0, Math.min(1, 0.12 * dt));
      this.torsoTilt = lerp(this.torsoTilt, 0.04, Math.min(1, 0.12 * dt));
      this.headPitchOffset = lerp(this.headPitchOffset, 0, Math.min(1, 0.14 * dt));
      this.vx *= Math.pow(0.82, dt);
      this.x = clamp(this.x + this.vx * dt, 90, WW() - 90);
      if (t >= (p2 ? 16 : 24)) {
        if (absDx > 240 && Math.random() < 0.42) {
          this.state = 'MOVE';
          this.stateTimer = 0;
          this.walkCycle = 0;
        } else {
          this.chooseAttack(player);
        }
      }
    }

    this.updateParts();
  },

  draw(ctx: CanvasRenderingContext2D) {
    this.initSprites();
    const p2 = this.phase === 2;
    const sp = p2 ? spritesP2! : spritesP1!;
    const gy = GY();
    const dir = this.facing;
    const coreY = this.corePos!.y;

    const drawRibbonList = (nodes: RibbonNode[]) => {
      if (nodes.length < 2) return;
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1];
        const c = nodes[i];
        const alpha = clamp(c.life / c.maxLife, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.44;
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.moveTo(a.midX, a.midY);
        ctx.lineTo(a.tipX, a.tipY);
        ctx.lineTo(c.tipX, c.tipY);
        ctx.lineTo(c.midX, c.midY);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha * 0.24;
        ctx.beginPath();
        ctx.moveTo(a.handX, a.handY);
        ctx.lineTo(a.midX, a.midY);
        ctx.lineTo(c.midX, c.midY);
        ctx.lineTo(c.handX, c.handY);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.tipX, a.tipY);
        ctx.lineTo(c.tipX, c.tipY);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawBladeWithAura = (bladeSpr: HTMLCanvasElement, aura: TelegraphTone) => {
      const col = auraHex(aura);
      const rgb = auraRgb(aura);
      const auraPulse = 0.28 + Math.sin(this.hoverPhase * 2.8) * 0.1;

      // Tapered crystal-sword silhouette aura (no flat rectangle!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(${rgb}, ${auraPulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(-10, -25);
      ctx.lineTo(-39, -11);
      ctx.lineTo(-19, 18);
      ctx.lineTo(0, 148);
      ctx.lineTo(19, 18);
      ctx.lineTo(39, -11);
      ctx.lineTo(10, -25);
      ctx.closePath();
      ctx.fill();

      // Ring-guard pulse
      ctx.fillStyle = `rgba(${rgb}, ${(auraPulse + 0.16).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
      ctx.drawImage(bladeSpr, Math.round(-bladeSpr.width / 2), -34);

      // Tapered luminous inner spine & edge
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(-5, 22);
      ctx.lineTo(0, 143);
      ctx.lineTo(5, 22);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, 136);
      ctx.stroke();
      ctx.restore();
    };

    // 1. Ground cracks & flying stone chunks
    for (const fc of this.floorCracks) {
      const fade = 1 - Math.pow(fc.life / fc.maxLife, 1.6);
      const glowFade = Math.max(0, 1 - fc.life / 58);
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
          ctx.globalAlpha = fade * glowFade * 0.88;
          ctx.strokeStyle = fc.glowCol;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(Math.round(br.x1), Math.round(br.y1));
          ctx.lineTo(Math.round(br.x2), Math.round(br.y2));
          ctx.stroke();
          ctx.globalAlpha = fade;
        }
      }
      ctx.restore();
    }

    for (const gc of this.groundChunks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - gc.life / gc.maxLife);
      ctx.fillStyle = gc.color;
      ctx.fillRect(Math.round(gc.x - gc.size / 2), Math.round(gc.y - gc.size), gc.size, gc.size);
      ctx.restore();
    }

    // 1b. Ground shadow under hovering body + drag sparks glow
    const shadowScale = clamp(1 - this.hoverY / 240, 0.38, 1);
    ctx.fillStyle = `rgba(6, 12, 24, ${(0.48 * shadowScale).toFixed(2)})`;
    ctx.fillRect(Math.round(this.x - 48 * shadowScale), gy - 2, Math.round(96 * shadowScale), 4);
    if (this.dragActive) {
      const tip = this.dragArm === 'R' ? this.tipRPos : this.tipLPos;
      if (tip.y >= gy - 10) {
        const sx = Math.round(tip.x);
        const aura = this.dragArm === 'R' ? this.auraR : this.auraL;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(${auraRgb(aura)}, 0.78)`;
        ctx.fillRect(dir < 0 ? sx - 2 : sx - 26, gy - 2, 28, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 4, gy - 3, 8, 3);
        ctx.restore();
      }
    }

    // 1c. Crisp floor danger lines & aiming telegraphs (no giant opaque wall boxes)
    if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      const prog = clamp((this.stateTimer ?? 0) / Math.max(1, this.windupDur), 0, 1);
      if (pat === 'SWORD_WALL_DROP') {
        ctx.save();
        ctx.fillStyle = `rgba(${auraRgb(this.wallAura)}, ${(0.1 + prog * 0.16).toFixed(2)})`;
        ctx.fillRect(Math.round(this.wallX - 6), 0, 12, gy);
        ctx.restore();
        BossUtil.drawDangerZone(ctx, this.wallX, gy, 38, 12, prog, this.wallAura);
        BossUtil.drawTelegraphRing(ctx, this.wallX, gy - 72, prog, this.wallAura);
      } else if (pat === 'CLOSE_CRYSTAL_PUNISH') {
        BossUtil.drawDangerZone(ctx, this.x, gy, 184, 12, prog, 'RED');
        ctx.save();
        ctx.strokeStyle = `rgba(255, 68, 85, ${(0.3 + prog * 0.55).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(this.x, gy - 2, 92 * (0.4 + 0.6 * prog), 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        BossUtil.drawTelegraphRing(ctx, this.x, gy - 42, prog, 'RED');
      } else if (pat === 'DETACHED_MID_CLEAVE') {
        const aura = this.detachedArm === 'R' ? this.auraR : this.auraL;
        BossUtil.drawDangerZone(ctx, this.x + dir * 142, gy, 152, 12, prog, aura);
        ctx.save();
        ctx.strokeStyle = `rgba(${auraRgb(aura)}, ${(0.28 + prog * 0.45).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(this.x + dir * 126, gy - 54, 62, dir > 0 ? -0.95 : Math.PI + 0.95, dir > 0 ? 0.95 : Math.PI - 0.95, dir < 0);
        ctx.stroke();
        ctx.restore();
        BossUtil.drawTelegraphRing(ctx, this.detachedX, this.detachedY, prog, aura);
      } else if (pat === 'EYE_FUNNEL_BEAMS') {
        ctx.save();
        ctx.strokeStyle = this.beamAimLocked ? '#ff3344' : 'rgba(255, 68, 85, 0.58)';
        ctx.lineWidth = this.beamAimLocked ? 2 : 1;
        ctx.setLineDash(this.beamAimLocked ? [] : [6, 5]);
        ctx.beginPath();
        ctx.moveTo(this.headPos!.x, this.headPos!.y);
        ctx.lineTo(this.beamTargetX, this.beamTargetY);
        ctx.stroke();
        ctx.restore();
        BossUtil.drawTelegraphRing(ctx, this.headPos!.x, this.headPos!.y, prog, 'RED');
      } else if (pat === 'SANCTUARY_DISCHARGE') {
        BossUtil.drawDangerZone(ctx, WW() / 2, gy, WW(), 14, prog, 'RED');
        if (this.dischargeStabbed) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(255, 70, 90, ${(0.35 + prog * 0.55).toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(this.x, gy - 2);
          ctx.lineTo(Math.max(18, this.x - prog * 540), gy - 2);
          ctx.moveTo(this.x, gy - 2);
          ctx.lineTo(Math.min(WW() - 18, this.x + prog * 540), gy - 2);
          ctx.stroke();
          ctx.restore();
        }
        for (const a of Const.ANCHORS) {
          ctx.save();
          ctx.strokeStyle = `rgba(102, 238, 255, ${(0.5 + 0.45 * Math.sin(performance.now() * 0.016)).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(a.x, a.y, 13, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    } else if (this.state === 'ATTACK') {
      const pat = this.currentPattern;
      if (pat === 'SANCTUARY_DISCHARGE') {
        const pulse = clamp(1 - (this.stateTimer ?? 0) / 18, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 50, 75, ${(0.24 * pulse).toFixed(2)})`;
        ctx.fillRect(0, gy - 14, WW(), 14);
        ctx.restore();
      } else if (pat === 'P2_SERAPH_JUDGMENT') {
        if (this.subPhase === 2) {
          const prog = clamp((this.stateTimer ?? 0) / 18, 0, 1);
          BossUtil.drawDangerZone(ctx, this.x + dir * 141, gy, 154, 12, prog, this.auraL);
          BossUtil.drawTelegraphRing(ctx, this.detachedX, this.detachedY, prog, this.auraL);
        } else if (this.subPhase === 4) {
          const prog = clamp((this.stateTimer ?? 0) / 28, 0, 1);
          BossUtil.drawDangerZone(ctx, this.ultTargetX, gy, 196, 14, prog, 'RED');
          ctx.save();
          ctx.fillStyle = `rgba(255, 68, 85, ${(0.08 + prog * 0.14).toFixed(2)})`;
          ctx.fillRect(Math.round(this.ultTargetX - 24), 0, 48, gy);
          ctx.restore();
          BossUtil.drawTelegraphRing(ctx, this.ultTargetX, gy - 68, prog, 'RED');
        }
      }
    }

    // 1d. Erupting jagged crystal pillars (CLOSE_CRYSTAL_PUNISH, SANCTUARY_DISCHARGE, P2_SERAPH_JUDGMENT)
    for (const cp of this.crystalPillars) {
      const p = cp.life / cp.maxLife;
      const grow = p < 0.22 ? easeOutCubic(p / 0.22) : 1 - Math.pow((p - 0.22) / 0.78, 1.8);
      const curH = Math.max(2, cp.maxH * grow);
      const halfW = cp.w * (0.45 + 0.55 * (1 - p * 0.4));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(1.15 - p, 0, 1);
      ctx.fillStyle = cp.color;
      ctx.beginPath();
      ctx.moveTo(cp.x - halfW, gy);
      ctx.lineTo(cp.x - halfW * 0.35, gy - curH * 0.65);
      ctx.lineTo(cp.x, gy - curH);
      ctx.lineTo(cp.x + halfW * 0.35, gy - curH * 0.65);
      ctx.lineTo(cp.x + halfW, gy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = clamp((1 - p) * 0.75, 0, 1);
      ctx.beginPath();
      ctx.moveTo(cp.x - halfW * 0.36, gy);
      ctx.lineTo(cp.x, gy - curH * 0.88);
      ctx.lineTo(cp.x + halfW * 0.36, gy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 1e. Sword Ribbon Slash Trails behind/around boss
    drawRibbonList(this.swordRibbonR);
    drawRibbonList(this.swordRibbonL);
    drawRibbonList(this.detachedRibbon);

    const delayShake =
      this.state === 'WINDUP' &&
      this.currentPattern === 'ALTERNATING_DUO' &&
      this.duoDelayed &&
      (this.stateTimer ?? 0) >= this.windupDur * 0.42
        ? Math.round((Math.random() - 0.5) * 3)
        : 0;
    const flinchShake = this.flinchTimer > 0 ? Math.round(Math.sin(this.flinchTimer * 2.2) * 2.5) : 0;
    const shakeX = delayShake + flinchShake;

    // 2. Phase 2 Modest Crystal Wings behind shoulders
    if (p2) {
      ctx.save();
      ctx.translate(Math.round(this.x + shakeX), Math.round(coreY - 14));
      ctx.rotate(this.torsoTilt * dir * 0.7);
      const spreadBoost =
        this.state === 'PHASE_CHANGE' || (this.currentPattern === 'P2_SERAPH_JUDGMENT' && this.subPhase >= 4) ? 0.24 : 0;
      const wingAngles = [-0.46, -0.14];
      const wingOffsetsY = [-10, 4];
      for (const side of [-1, 1]) {
        for (let w = 0; w < 2; w++) {
          const flutter = Math.sin(this.hoverPhase * 1.2 + w * 0.85) * 0.03;
          const spr = w === 0 ? sp.wingCrystalA : sp.wingCrystalB;
          ctx.save();
          ctx.scale(side, 1);
          ctx.translate(20, wingOffsetsY[w]);
          ctx.rotate(wingAngles[w] - spreadBoost + flutter);
          ctx.drawImage(spr, 0, -Math.floor(spr.height / 2));
          ctx.restore();
        }
      }
      ctx.restore();
    }

    const tiltRad = this.torsoTilt * dir;

    const drawArmAndBlade = (
      shoulder: { x: number; y: number },
      hand: { x: number; y: number },
      tip: { x: number; y: number },
      hasBlade: boolean,
      aura: TelegraphTone,
      bladeSpr: HTMLCanvasElement,
      armAngle: number,
      restAngle: number,
      isRightArm: boolean,
      isLeftOnScreen: boolean
    ) => {
      if (hasBlade) {
        const bAng = Math.atan2(tip.y - hand.y, tip.x - hand.x) - Math.PI / 2;
        ctx.save();
        ctx.translate(Math.round(hand.x + shakeX), Math.round(hand.y));
        ctx.rotate(bAng);
        drawBladeWithAura(bladeSpr, aura);
        ctx.restore();
      }

      const armAng = Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x) - Math.PI / 2;
      ctx.save();
      ctx.translate(Math.round(shoulder.x + shakeX), Math.round(shoulder.y));
      ctx.rotate(armAng);
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
      ctx.drawImage(sp.armSeg, Math.round(-sp.armSeg.width / 2), -4);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = auraHex(aura);
      ctx.beginPath();
      ctx.arc(0, 64, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const armDelta = armAngle - restAngle;
      const outwardLift = isRightArm ? armDelta : -armDelta;
      const pauldronDelta = outwardLift > 0 ? outwardLift * 0.8 : outwardLift * 0.16;
      const pauldronRot = tiltRad - dir * (isRightArm ? pauldronDelta : -pauldronDelta);
      ctx.save();
      ctx.translate(Math.round(shoulder.x + shakeX), Math.round(shoulder.y));
      ctx.rotate(pauldronRot);
      ctx.scale(isLeftOnScreen ? 1 : -1, 1);
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
      ctx.drawImage(sp.pauldron, Math.round(-sp.pauldron.width / 2), -12);
      ctx.restore();
    };

    // 3. Far (player-side) Shoulder/Arm/Blade behind torso
    drawArmAndBlade(
      this.shoulderRPos,
      this.handRPos,
      this.tipRPos,
      this.hasBladeR,
      this.auraR,
      sp.twinBlade,
      this.armAngleR,
      0.44,
      true,
      dir < 0
    );

    // 4. Lower Crystal Cradle & Twin Blade-Legs (clipped at floor when slamming into ground!)
    const ringWorldX = this.x + shakeX - 54 * Math.sin(tiltRad);
    const ringWorldY = coreY + 54 * Math.cos(tiltRad);
    const lowerRot = tiltRad * 0.72 + Math.sin(this.hoverPhase - 0.6) * 0.018;
    const isCrimsonLegs =
      (this.currentPattern === 'CLOSE_CRYSTAL_PUNISH' && (this.state === 'WINDUP' || this.state === 'ATTACK')) ||
      (this.currentPattern === 'SANCTUARY_DISCHARGE' && this.dischargeStabbed);
    ctx.save();
    if (this.hoverY < -8) {
      ctx.beginPath();
      ctx.rect(0, 0, WW(), gy + 3);
      ctx.clip();
    }
    ctx.translate(Math.round(ringWorldX), Math.round(ringWorldY));
    ctx.rotate(lowerRot);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
    ctx.drawImage(sp.lowerChassis, Math.round(-sp.lowerChassis.width / 2), -40);
    if (isCrimsonLegs) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255, 55, 75, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-22, 10);
      ctx.lineTo(-10, 76);
      ctx.lineTo(-3, 14);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(22, 10);
      ctx.lineTo(10, 76);
      ctx.lineTo(3, 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 5. Sculpted Torso & Chest Core
    ctx.save();
    ctx.translate(Math.round(this.x + shakeX), Math.round(coreY));
    ctx.rotate(tiltRad);
    ctx.scale(dir < 0 ? 1 : -1, 1);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
    ctx.drawImage(sp.torso, Math.round(-sp.torso.width / 2), -36);

    const pulse = 0.24 + Math.sin(this.hoverPhase * 2.0) * 0.14;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = p2 ? `rgba(140, 242, 255, ${pulse.toFixed(2)})` : `rgba(102, 232, 255, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // 6. Upright Target-Locked 3/4 Diamond Head
    const neckWorldX = this.x + shakeX + 28 * Math.sin(tiltRad);
    const neckWorldY = coreY - 28 * Math.cos(tiltRad);
    const headPitch = this.headPitchOffset + Math.sin(this.hoverPhase * 1.1) * 0.015;
    ctx.save();
    ctx.translate(Math.round(neckWorldX), Math.round(neckWorldY));
    ctx.scale(dir < 0 ? 1 : -1, 1);
    ctx.rotate(headPitch);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
    const crownBroken = this.partBreaker?.isBroken('CROWN') ?? false;
    const headSpr = crownBroken ? sp.headBroken : sp.head;
    ctx.drawImage(headSpr, Math.round(-headSpr.width / 2), -82);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle =
      this.currentPattern === 'EYE_FUNNEL_BEAMS' && (this.state === 'WINDUP' || this.state === 'ATTACK')
        ? '#ff4455'
        : p2
          ? `rgba(140, 242, 255, ${pulse.toFixed(2)})`
          : `rgba(102, 232, 255, ${pulse.toFixed(2)})`;
    ctx.fillRect(-7, -24, 4, 8);
    ctx.restore();

    // 7. Near (camera-side) Shoulder/Arm/Blade in front of torso
    drawArmAndBlade(
      this.shoulderLPos,
      this.handLPos,
      this.tipLPos,
      this.hasBladeL,
      this.auraL,
      sp.twinBlade,
      this.armAngleL,
      -0.46,
      false,
      dir > 0
    );

    // 8. Windup Telegraph Cross on active swinging hand
    if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      const prog = clamp((this.stateTimer ?? 0) / Math.max(1, this.windupDur), 0, 1);
      if (pat === 'ALTERNATING_DUO') {
        const arm = this.duoOrder[this.subPhase] ?? 'R';
        const aura = arm === 'R' ? this.auraR : this.auraL;
        const pos = arm === 'R' ? this.handRPos : this.handLPos;
        BossUtil.drawTelegraphRing(ctx, pos.x, pos.y, prog, aura);
        if (prog > 0.42) BossUtil.drawWindupCross(ctx, pos.x, pos.y, aura);
      } else if (pat === 'DASH_DRAG_SLASH' || (pat === 'P2_SERAPH_JUDGMENT' && this.subPhase === 0)) {
        const aura = this.dragArm === 'R' ? this.auraR : this.auraL;
        const pos = this.dragArm === 'R' ? this.handRPos : this.handLPos;
        BossUtil.drawTelegraphRing(ctx, pos.x, pos.y, prog, aura);
        if (prog > 0.45) BossUtil.drawWindupCross(ctx, pos.x, pos.y, aura);
      } else if (pat === 'TWIN_BOOMERANG') {
        BossUtil.drawTelegraphRing(ctx, this.handRPos.x, this.handRPos.y, prog, this.auraR);
      }
    }

    // 9. Detached Mid-Range Floating Sword + Telekinetic Tether
    if (this.detachedActive) {
      const aura = this.detachedArm === 'R' ? this.auraR : this.auraL;
      const hand = this.detachedArm === 'R' ? this.handRPos : this.handLPos;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = auraHex(aura);
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hand.x, hand.y);
      ctx.lineTo(this.detachedX, this.detachedY);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(this.detachedX), Math.round(this.detachedY));
      ctx.rotate(this.detachedRot);
      drawBladeWithAura(sp.twinBlade, aura);
      ctx.restore();
    }

    // 10. Planted Physical Wall Sword (or Dropping / Rebounding Sword)
    if (this.wallState !== 'NONE') {
      if (this.wallState === 'PLANTED') {
        const fadeWarn = this.wallTimer < 90 && Math.floor(this.wallTimer / 6) % 2 === 0;
        ctx.save();
        ctx.translate(Math.round(this.wallX), Math.round(gy - 104));
        if (fadeWarn) ctx.globalAlpha = 0.55;
        // Ground fracture base
        ctx.fillStyle = 'rgba(10, 16, 28, 0.85)';
        ctx.fillRect(-16, 99, 32, 6);
        // Tapered barrier aura
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(${auraRgb(this.wallAura)}, 0.34)`;
        ctx.beginPath();
        ctx.moveTo(-22, -4);
        ctx.lineTo(22, -4);
        ctx.lineTo(12, 104);
        ctx.lineTo(-12, 104);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.drawImage(sp.twinBlade, Math.round(-sp.twinBlade.width / 2), -24);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(Math.round(this.wallX), Math.round(this.wallY - 40));
        if (this.wallState === 'REBOUND') ctx.rotate(this.wallTimer * 0.6);
        drawBladeWithAura(sp.twinBlade, this.wallAura);
        ctx.restore();
      }
    }

    // 11. Flying Boomerang Swords
    for (const b of this.boomerangs) {
      ctx.save();
      ctx.translate(Math.round(b.x), Math.round(b.y));
      ctx.rotate(b.spin);
      drawBladeWithAura(sp.twinBlade, b.aura);
      ctx.restore();
    }

    // 12. 4 Feather-Bit Funnels + Aiming Sight Lines
    for (let i = 0; i < 4; i++) {
      const f = this.funnels[i];
      if (!f) continue;
      const side = i % 2 === 0 ? -1 : 1;

      const fl = this.beamFunnelLock[i];
      let aimAng: number | null = null;
      if (fl && fl.active) {
        aimAng = Math.atan2(fl.ty - f.y, fl.tx - f.x) - Math.PI / 2;
        ctx.save();
        ctx.strokeStyle = fl.locked ? '#ffe055' : 'rgba(255, 224, 85, 0.55)';
        ctx.lineWidth = fl.locked ? 2 : 1;
        ctx.setLineDash(fl.locked ? [] : [5, 4]);
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(fl.tx, fl.ty);
        ctx.stroke();
        ctx.restore();
      } else if (p2 && f.aimTimer > 0 && f.downTimer <= 0) {
        aimAng = Math.atan2(f.aimY - f.y, f.aimX - f.x) - Math.PI / 2;
        ctx.save();
        ctx.strokeStyle = f.aimLocked ? '#ffe055' : 'rgba(255, 224, 85, 0.5)';
        ctx.lineWidth = f.aimLocked ? 2 : 1;
        ctx.setLineDash(f.aimLocked ? [] : [5, 4]);
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.aimX, f.aimY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.rotate(
        f.downTimer > 0
          ? side * 0.55
          : aimAng !== null
            ? aimAng
            : side * 0.16 + Math.sin(f.ang) * 0.12
      );
      if (f.downTimer > 0) {
        ctx.filter = 'brightness(0.45) grayscale(0.75)';
      } else if (f.flash > 0) {
        ctx.filter = 'brightness(2.0)';
      }
      ctx.drawImage(sp.crystalShard, -Math.floor(sp.crystalShard.width / 2), -Math.floor(sp.crystalShard.height / 2));
      ctx.restore();
    }

    // 13. Active Laser Beams (Eye & Funnel Beams) + Muzzle Bloom
    for (const bm of this.activeBeams) {
      const fade = clamp(1 - bm.life / bm.maxLife, 0, 1);
      const col = auraHex(bm.tone);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.62 * fade;
      ctx.lineWidth = bm.width * (0.7 + 0.3 * fade);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.92 * fade;
      ctx.lineWidth = Math.max(2, bm.width * 0.36 * fade);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.globalAlpha = 0.78 * fade;
      ctx.beginPath();
      ctx.arc(bm.x1, bm.y1, bm.width * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },
};

