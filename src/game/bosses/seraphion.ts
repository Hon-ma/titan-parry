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
  armAngleR: number;
  armAngleL: number;
  bladeRotR: number;
  bladeRotL: number;
  shoulderRPos: { x: number; y: number };
  shoulderLPos: { x: number; y: number };
  handRPos: { x: number; y: number };
  handLPos: { x: number; y: number };
  tipRPos: { x: number; y: number };
  tipLPos: { x: number; y: number };
  hitFlash: number;
  flinchTimer: number;
  ringAngle: number;
  funnels: Array<{ x: number; y: number; ang: number; flash: number }>;
  initSprites(): void;
  updateParts(): void;
} = {
  id: 'seraphion',
  name: '聖域の双刃機神 セラフィオン',
  subName: 'ANCIENT TWIN-BLADE SERAPH',
  stageTheme: 'ruins',
  phase2Label: '第2形態：蒼晶星翼・開門',
  desc: '古代聖堂に封じられた双晶大剣の守護機神。巨躯を浮遊させながら重い結晶大剣を地に引きずり、静かに侵入者を見据えている。',
  color: '#66eeff',
  p2Color: '#ffe078',

  maxHp: 7200,
  hp: 7200,
  delayedHp: 7200,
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
  corePos: { x: 680, y: 92, r: 24 },
  headPos: { x: 680, y: 44, r: 24 },
  torsoTilt: 0.05,
  armAngleR: -0.18,
  armAngleL: -0.38,
  bladeRotR: -0.82,
  bladeRotL: -0.78,
  shoulderRPos: { x: 638, y: 76 },
  shoulderLPos: { x: 722, y: 76 },
  handRPos: { x: 650, y: 141 },
  handLPos: { x: 747, y: 138 },
  tipRPos: { x: 754, y: 238 },
  tipLPos: { x: 847, y: 238 },
  hitFlash: 0,
  flinchTimer: 0,
  ringAngle: 0,
  funnels: [],

  initSprites() {
    if (!spritesP1) {
      spritesP1 = buildSeraphionSprites(false);
      spritesP2 = buildSeraphionSprites(true);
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
    this.torsoTilt = 0.05;
    this.armAngleR = -0.18;
    this.armAngleL = -0.38;
    this.bladeRotR = -0.82;
    this.bladeRotL = -0.78;
    this.hitFlash = 0;
    this.flinchTimer = 0;
    this.ringAngle = 0;
    const initFormOffsets = [
      [-54, -50],
      [54, -50],
      [-84, -36],
      [84, -36],
      [-106, -14],
      [106, -14],
    ];
    this.funnels = initFormOffsets.map(([ox, oy], i) => ({
      x: 680 + ox,
      y: GY() - 146 + oy,
      ang: i * 0.72,
      flash: 0,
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
      this.armAngleR = lerp(this.armAngleR, -0.18, 0.1);
      this.armAngleL = lerp(this.armAngleL, -0.38, 0.1);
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
    this.torsoTilt = 0.05;
    this.state = 'IDLE';
    this.stateTimer = 0;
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

  updateParts() {
    const gy = GY();
    // Slower, heavier monolithic levitation bob
    const floatBob = Math.sin(this.hoverPhase) * 2.4;
    const baseCenterY = gy - 146 - this.hoverY + floatBob;

    if (this.state === 'IDLE' || this.state === 'MOVE') {
      const sway = Math.sin(this.breathPhase * 0.85) * 0.02;
      if (this.state === 'MOVE') {
        const strideSway = Math.sin(this.walkCycle) * 0.036;
        this.armAngleR = -0.28 + sway + strideSway;
        this.armAngleL = -0.46 - sway - strideSway;
      } else {
        this.armAngleR = -0.18 + sway;
        this.armAngleL = -0.38 - sway;
      }
    }

    const dir = this.facing;
    const tiltRad = this.torsoTilt * dir;
    const cosT = Math.cos(tiltRad);
    const sinT = Math.sin(tiltRad);

    // Core pivot matches visual chest reactor center (this.x, baseCenterY)
    this.corePos!.x = this.x;
    this.corePos!.y = baseCenterY;

    // Head stays level looking toward player while neck socket rides the tilted torso
    const neckWorldX = this.x + 28 * sinT;
    const neckWorldY = baseCenterY - 28 * cosT;
    this.headPos!.x = neckWorldX;
    this.headPos!.y = neckWorldY - 20;

    // Shoulder sockets sit slightly tucked into the chest top so raised arms never clip above pauldrons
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

    const armLen = 66;
    this.handRPos = {
      x: this.shoulderRPos.x + dir * Math.sin(this.armAngleR) * armLen,
      y: this.shoulderRPos.y + Math.cos(this.armAngleR) * armLen,
    };
    this.handLPos = {
      x: this.shoulderLPos.x + dir * Math.sin(this.armAngleL) * armLen,
      y: this.shoulderLPos.y + Math.cos(this.armAngleL) * armLen,
    };

    const bladeLen = 142;

    // While body hovers above ground, drag BOTH heavy greatswords trailing backward (-dir) along the ground
    if (this.hoverY < 32 && (this.state === 'IDLE' || this.state === 'MOVE')) {
      const targetRotR = -Math.acos(clamp((gy - this.handRPos.y) / bladeLen, 0.2, 0.99));
      const targetRotL = -Math.acos(clamp((gy - this.handLPos.y) / bladeLen, 0.2, 0.99));
      this.bladeRotR = lerp(this.bladeRotR, targetRotR, 0.25);
      this.bladeRotL = lerp(this.bladeRotL, targetRotL, 0.25);
    }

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
      [-106, -14],
      [106, -14],
    ];
    const funnelCount = this.phase === 2 ? 6 : 4;
    for (let i = 0; i < funnelCount; i++) {
      const f = this.funnels[i];
      if (!f) continue;
      f.ang += 0.032;
      const [ox, oy] = funnelSlots[i];
      const tx = this.x + ox + Math.cos(f.ang + i * 0.9) * 3.5;
      const ty = Math.max(22, baseCenterY + oy + Math.sin(f.ang * 1.25 + i * 0.7) * 4.5);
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
        y: GY() - 40 - this.hoverY * 0.5,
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
      this.hoverY = 0;
      this.flinchTimer = 18;
      this.armAngleR = 2.1;
      this.armAngleL = 0.55;
      this.bladeRotR = 2.0;
      this.bladeRotL = 0.55;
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
      this.maxPosture = 240;
      this.posture = 0;
      this.hoverY = 24;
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
      this.hoverY = 0;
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
    this.vx = knockDir * 2.0;
  },

  update(dt: number, player: PlayerInterface) {
    const p2 = this.phase === 2;
    this.breathPhase += 0.028 * dt;
    this.hoverPhase += (p2 ? 0.042 : 0.032) * dt;
    this.ringAngle += (p2 ? 0.045 : 0.03) * dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.5 * dt);

    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.hoverY = Math.max(-28, this.hoverY - 0.3 * dt);
      this.torsoTilt = lerp(this.torsoTilt, 0.38, 0.06);
      this.armAngleR = lerp(this.armAngleR, 2.35, 0.06);
      this.armAngleL = lerp(this.armAngleL, 0.6, 0.06);
      this.bladeRotR = lerp(this.bladeRotR, 2.35, 0.06);
      this.bladeRotL = lerp(this.bladeRotL, 0.6, 0.06);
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
      this.hoverY = lerp(this.hoverY, 24, 0.08 * dt);
      this.armAngleR = lerp(this.armAngleR, 2.15, 0.08 * dt);
      this.armAngleL = lerp(this.armAngleL, -2.15, 0.08 * dt);
      this.bladeRotR = lerp(this.bladeRotR, 2.25, 0.08 * dt);
      this.bladeRotL = lerp(this.bladeRotL, -2.25, 0.08 * dt);
      if (Math.random() < 0.65) {
        Effects.spawnParticles(this.corePos!.x + (Math.random() - 0.5) * 70, this.corePos!.y + (Math.random() - 0.5) * 60, '#ffe078', 2, 2.8, 1.8);
      }
      if (t >= 48) {
        this.hoverY = 0;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
      this.updateParts();
      return;
    }

    if (this.state === 'STAGGER') {
      this.hoverY = lerp(this.hoverY, 0, 0.15 * dt);
      this.torsoTilt = lerp(this.torsoTilt, 0.34, 0.12 * dt);
      this.armAngleR = lerp(this.armAngleR, 2.1, 0.1 * dt);
      this.armAngleL = lerp(this.armAngleL, 0.55, 0.1 * dt);
      this.bladeRotR = lerp(this.bladeRotR, 2.0, 0.1 * dt);
      this.bladeRotL = lerp(this.bladeRotL, 0.55, 0.1 * dt);
      if (t >= 140) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this.posture = 0;
        this.torsoTilt = 0.05;
      }
      this.updateParts();
      return;
    }

    // Heavy hover-walk <-> IDLE pacing (attacks cleared pending combat rework)
    const dx = player.x - this.x;
    const absDx = Math.abs(dx);
    if (absDx > 10) {
      this.facing = dx < 0 ? -1 : 1;
    }

    if (this.state === 'MOVE') {
      const moveDir = dx < 0 ? -1 : 1;
      this.walkCycle += (p2 ? 0.056 : 0.044) * dt;
      const cadence = 0.62 + 0.52 * Math.pow(Math.max(0, Math.sin(this.walkCycle)), 0.85);
      const moveSpd = (p2 ? 0.94 : 0.72) * cadence;
      this.vx = lerp(this.vx, moveDir * moveSpd, Math.min(1, 0.16 * dt));
      this.x = clamp(this.x + this.vx * dt, 90, WW() - 90);
      this.torsoTilt = lerp(this.torsoTilt, 0.11 + Math.sin(this.walkCycle) * 0.022, Math.min(1, 0.1 * dt));
      this.hoverY = lerp(this.hoverY, Math.sin(this.walkCycle) * 2.2, Math.min(1, 0.12 * dt));

      if (Math.abs(this.vx) > 0.22 && this.hoverY < 14) {
        const gy = GY();
        const emitDragFx = (tip: { x: number; y: number }) => {
          if (tip.y < gy - 6) return;
          if (Math.random() < 0.78 * dt) {
            const sparkAng =
              moveDir < 0
                ? -0.14 - Math.random() * 0.62
                : Math.PI + 0.14 + Math.random() * 0.62;
            const sparkCol = Math.random() < 0.45 ? '#ffe88a' : Math.random() < 0.6 ? '#8cf4ff' : '#ffffff';
            Effects.addSparkLine(tip.x, gy - 2, sparkAng, 11 + Math.random() * 15, sparkCol);
          }
          if (Math.random() < 0.65 * dt) {
            Effects.spawnParticles(tip.x, gy - 2, '#99f6ff', 2, 2.9, 2, 0.08);
            Effects.spawnParticles(tip.x, gy - 1, '#98a6bd', 1, 2.2, 2.2, 0.06);
          }
        };
        emitDragFx(this.tipLPos);
        emitDragFx(this.tipRPos);
      }

      if (absDx <= 116) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else {
      this.state = 'IDLE';
      this.hoverY = lerp(this.hoverY, 0, Math.min(1, 0.1 * dt));
      this.torsoTilt = lerp(this.torsoTilt, 0.05, Math.min(1, 0.1 * dt));
      this.vx *= Math.pow(0.82, dt);
      this.x = clamp(this.x + this.vx * dt, 90, WW() - 90);
      if ((absDx > 148 && t > 18) || absDx > 230) {
        this.state = 'MOVE';
        this.stateTimer = 0;
        this.walkCycle = 0;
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

    // 1. Ground shadow under hovering body + blade-tip contact shadows + drag-friction ground glow
    const shadowScale = clamp(1 - this.hoverY / 240, 0.38, 1);
    ctx.fillStyle = `rgba(6, 12, 24, ${(0.48 * shadowScale).toFixed(2)})`;
    ctx.fillRect(Math.round(this.x - 48 * shadowScale), gy - 2, Math.round(96 * shadowScale), 4);
    const drawTipContact = (tip: { x: number; y: number }) => {
      if (tip.y < gy - 5) return;
      ctx.fillStyle = 'rgba(6, 12, 24, 0.54)';
      ctx.fillRect(Math.round(tip.x - 9), gy - 1, 18, 3);
      if (this.state === 'MOVE' && Math.abs(this.vx) > 0.2) {
        const trailDir = -Math.sign(this.vx || dir);
        const sx = Math.round(tip.x);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(130, 242, 255, 0.62)';
        ctx.fillRect(trailDir > 0 ? sx - 2 : sx - 16, gy - 2, 18, 2);
        ctx.fillStyle = 'rgba(255, 236, 145, 0.82)';
        ctx.fillRect(sx - 3, gy - 3, 6, 3);
        ctx.restore();
      }
    };
    drawTipContact(this.tipRPos);
    drawTipContact(this.tipLPos);

    // 2. Phase 2 Modest Crystal Wings behind shoulders (Phase 1 has no back ornaments)
    if (p2) {
      ctx.save();
      ctx.translate(Math.round(this.x), Math.round(coreY - 14));
      ctx.rotate(this.torsoTilt * dir * 0.7);
      const spreadBoost = this.state === 'PHASE_CHANGE' ? 0.16 : 0;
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

    // 3. Blade -> Rounded-Cap Forearm tucked inside Pauldron -> Articulated Pauldron
    const drawArmAndBlade = (
      shoulder: { x: number; y: number },
      hand: { x: number; y: number },
      tip: { x: number; y: number },
      bladeSpr: HTMLCanvasElement,
      armAngle: number,
      restAngle: number,
      isRightArm: boolean,
      isLeftOnScreen: boolean
    ) => {
      const bAng = Math.atan2(tip.y - hand.y, tip.x - hand.x) - Math.PI / 2;
      ctx.save();
      ctx.translate(Math.round(hand.x), Math.round(hand.y));
      ctx.rotate(bAng);
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
      ctx.drawImage(bladeSpr, Math.round(-bladeSpr.width / 2), -34);
      ctx.restore();

      const armAng = Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x) - Math.PI / 2;
      ctx.save();
      ctx.translate(Math.round(shoulder.x), Math.round(shoulder.y));
      ctx.rotate(armAng);
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
      ctx.drawImage(sp.armSeg, Math.round(-sp.armSeg.width / 2), -4);
      ctx.restore();

      // Track upward/outward arm lifts strongly so raised arms never poke above the pauldron
      const armDelta = armAngle - restAngle;
      const outwardLift = isRightArm ? armDelta : -armDelta;
      const pauldronDelta = outwardLift > 0 ? outwardLift * 0.8 : outwardLift * 0.16;
      const pauldronRot = tiltRad - dir * (isRightArm ? pauldronDelta : -pauldronDelta);
      ctx.save();
      ctx.translate(Math.round(shoulder.x), Math.round(shoulder.y));
      ctx.rotate(pauldronRot);
      ctx.scale(isLeftOnScreen ? 1 : -1, 1);
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
      ctx.drawImage(sp.pauldron, Math.round(-sp.pauldron.width / 2), -12);
      ctx.restore();
    };

    // Player-side shoulder/arm/sword is the far side in 3/4 view -> drawn BEHIND torso
    drawArmAndBlade(this.shoulderRPos, this.handRPos, this.tipRPos, sp.twinBlade, this.armAngleR, -0.18, true, dir < 0);

    // 4. Lower Crystal Cradle & Twin Blade-Legs locked to the tilted torso waist joint
    const ringWorldX = this.x - 54 * Math.sin(tiltRad);
    const ringWorldY = coreY + 54 * Math.cos(tiltRad);
    const lowerRot = tiltRad * 0.72 + Math.sin(this.hoverPhase - 0.6) * 0.018;
    ctx.save();
    ctx.translate(Math.round(ringWorldX), Math.round(ringWorldY));
    ctx.rotate(lowerRot);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
    ctx.drawImage(sp.lowerChassis, Math.round(-sp.lowerChassis.width / 2), -40);
    ctx.restore();

    // 5. Sculpted Torso & Double-V Gold Waist
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(coreY));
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

    // 6. Upright Target-Locked 3/4 Diamond Head anchored at neck socket (stays level looking at player)
    const neckWorldX = this.x + 28 * Math.sin(tiltRad);
    const neckWorldY = coreY - 28 * Math.cos(tiltRad);
    const headPitch =
      (this.state === 'STAGGER' || this.state === 'DEAD' ? -0.14 : 0) +
      Math.sin(this.hoverPhase * 1.1) * 0.015;
    ctx.save();
    ctx.translate(Math.round(neckWorldX), Math.round(neckWorldY));
    ctx.scale(dir < 0 ? 1 : -1, 1);
    ctx.rotate(headPitch);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.75)';
    const crownBroken = this.partBreaker?.isBroken('CROWN') ?? false;
    const headSpr = crownBroken ? sp.headBroken : sp.head;
    ctx.drawImage(headSpr, Math.round(-headSpr.width / 2), -82);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = p2 ? `rgba(140, 242, 255, ${pulse.toFixed(2)})` : `rgba(102, 232, 255, ${pulse.toFixed(2)})`;
    ctx.fillRect(-7, -24, 4, 8);
    ctx.restore();

    // Camera-side (non-player-side) shoulder/arm/sword is the near side in 3/4 view -> drawn IN FRONT OF torso
    drawArmAndBlade(this.shoulderLPos, this.handLPos, this.tipLPos, sp.twinBlade, this.armAngleL, -0.38, false, dir > 0);

    // 7. Flanking Feather-Bit Funnels drawn clearly in front/beside silhouette within viewport
    const funnelCount = p2 ? 6 : 4;
    for (let i = 0; i < funnelCount; i++) {
      const f = this.funnels[i];
      if (!f) continue;
      const side = i % 2 === 0 ? -1 : 1;
      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.rotate(side * 0.16 + Math.sin(f.ang) * 0.12);
      if (f.flash > 0) ctx.filter = 'brightness(2.0)';
      ctx.drawImage(sp.crystalShard, -Math.floor(sp.crystalShard.width / 2), -Math.floor(sp.crystalShard.height / 2));
      ctx.restore();
    }
  },
};
