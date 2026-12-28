import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import {
  BossEntity,
  BossSpecialHud,
  GameState,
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

  // 2. Broad Inverted-Triangle Steel Torso flowing into a Slender Elongated Double-V Golden Waist Spear (118x122, drawn at y=-36 => y=36 is coreY)
  const torso = PixelArt.buildPart(
    118,
    122,
    (x, y, w) => {
      const cx = x - w / 2;
      const ax = Math.abs(cx);

      // Broad, heavy inverted-triangle steel chest whose top edge slopes UPWARD from shoulders toward the neck collar
      if (y >= 6 && y <= 55) {
        const topSlope =
          ax >= 24
            ? 14 - (46 - ax) * 0.24
            : 8.7 - (24 - ax) * 0.11;
        const halfW = 46 - (Math.max(0, y - 14) / 41) * 32.2;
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

      // Compact armored waist tapering into a crisp double-V golden hilt-spear seated into the lower greatsword collar
      if (y >= 52 && y <= 94) {
        const halfW =
          y < 65
            ? 13.8 + ((y - 52) / 13) * 4.2
            : Math.max(1.2, 18.0 * Math.pow(Math.max(0, 1 - (y - 65) / 29), 1.08));
        if (ax <= halfW) {
          const v1 = 68 - ax * 0.72;
          const v2 = 79 - ax * 0.8;
          const vValley = 73.5 - ax * 0.76;
          const inUpperV = Math.abs(y - v1) <= 2.9 && ax <= 17.6;
          const inLowerV = Math.abs(y - v2) <= 3.0 && ax <= 15.6;

          const beltGemD = ax / 2.6 + Math.abs(y - 70) / 3.4;
          if (beltGemD <= 1.0) {
            return { type: 'GLOW', bright: beltGemD < 0.45 };
          }
          if (beltGemD <= 1.5) {
            return { type: 'GOLD', shade: 0.96 };
          }

          if (Math.abs(y - vValley) <= 1.0 && ax <= 15.6) {
            return { shade: 0.08 };
          }
          if (inUpperV || inLowerV || (y >= 80 && ax >= halfW - 3.6) || y >= 85) {
            const topBevel = (inUpperV && y < v1 - 1.1) || (inLowerV && y < v2 - 1.1);
            return {
              type: 'GOLD',
              shade: clamp((topBevel ? 0.96 : 0.78) - cx / 32 - (y - 56) / 90, 0.22, 0.98),
            };
          }
          if (y <= 64 && y % 4 === 0) {
            return { shade: 0.12 };
          }
          if (ax <= 1.2 && y >= 78 && y <= 86) {
            return { shade: 0.98 };
          }
          return { shade: clamp(0.84 - cx / 34 - (y - 52) / 72, 0.22, 0.98) };
        }
      }
      return null;
    },
    armorOpts([
      { x: 30, y: 28, dx: 0.5, dy: 0.9, len: 16, glow: true },
      { x: 86, y: 26, dx: -0.45, dy: 0.88, len: 15, glow: phase2 },
    ])
  );

  // 3. Lower chassis sprite placeholder (rebuilt below using the exact crystal greatsword builder)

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
    lowerChassis: makeGauntletBlade(92, 142, 34.5, 16.5, 136),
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
  | 'REPULSE_BACKSTEP'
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
  lowerTilt: number;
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
  startLowerTilt: number;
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
  colorShiftFlash: number;
  hasBladeR: boolean;
  hasBladeL: boolean;
  hasLowerCrystal: boolean;
  lowerDropOffset: number;
  hoverVelY: number;
  staggerLanded: boolean;
  lowerAimAngle: number;
  lowerAimActive: boolean;
  closeCampTimer: number;
  headLookAngle: number;
  introPillarAlpha: number;
  introWingOpen: number;
  introEyeStage: number;
  deathBladesShattered: boolean;
  deathWingsScattered: boolean;
  deathAlpha: number;
  deathPillarAlpha: number;
  deathShards: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vRot: number;
    w: number;
    h: number;
    color: string;
    life: number;
    maxLife: number;
  }>;

  currentPattern: SeraphionPattern | '';
  lastPattern: SeraphionPattern | '';
  subPhase: number;
  windupDur: number;
  recoverDur: number;
  attackDidHit: boolean;
  slashVfxFired: boolean;
  combatTicks: number;
  patternCooldowns: Record<SeraphionPattern, number>;

  duoOrder: [BladeSide, BladeSide];
  duoDelayed: boolean;

  wallSide: BladeSide;
  wallAura: TelegraphTone;
  wallState: 'NONE' | 'DROPPING' | 'PLANTED' | 'REBOUND';
  wallX: number;
  wallY: number;
  wallTargetX: number;
  wallStartX: number;
  wallStartY: number;
  wallTimer: number;
  wallDidHit: boolean;
  retrieveGrabbed: boolean;

  dragArm: BladeSide;
  dragFollowArm: BladeSide;
  dragActive: boolean;
  dashPlungeX: number;

  repulseDir: number;
  repulseWaveRadius: number;
  repulseWaveActive: boolean;

  boomThrowStage: number;
  boomTargetX: number;
  boomLockDir: number;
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
  p2UltFunnelStep: number;
  p2UltFunnelTimer: number;
  p2UltFunnelIndices: number[];
  crystalSlamDone: boolean;
  dischargeStabbed: boolean;

  funnels: FunnelUnit[];
  swordRibbonR: RibbonNode[];
  swordRibbonL: RibbonNode[];
  floorCracks: FloorCrack[];
  crystalPillars: CrystalPillar[];
  groundChunks: GroundChunk[];

  initSprites(): void;
  captureStartPose(): void;
  pushRibbon(side: 'R' | 'L', color: string): void;
  spawnGroundDestruction(impactX: number, glowCol: string): void;
  updateVisualEffects(dt: number): void;
  updateParts(): void;
  shiftBladeAuras(): void;
  recallAllWeapons(preservePlantedWall?: boolean): void;
  chooseAttack(player: PlayerInterface): void;
  finishAttackToIdle(wasSwordAttack: boolean): void;
} = {
  id: 'seraphion',
  name: '遺構の双刃機神 セラフィオン',
  subName: 'ANCIENT TWIN-BLADE SERAPH',
  stageTheme: 'ruins',
  phase2Label: '第2形態：蒼晶星翼・開門',
  desc: '古代遺跡の地下に封じられた双晶大剣の守護機神。左右の刃に宿す三色のオーラと、地形を断つ結晶壁・ファンネル連携で侵入者を試す。',
  color: '#66eeff',
  p2Color: '#ffe078',

  maxHp: 8500,
  hp: 8500,
  delayedHp: 8500,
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
  torsoTilt: 0.0,
  lowerTilt: 0.0,
  headPitchOffset: 0,
  armAngleR: 0.54,
  armAngleL: -0.54,
  bladeRotR: 0.72,
  bladeRotL: -0.72,
  startArmR: 0.54,
  startArmL: -0.54,
  startBladeR: 0.72,
  startBladeL: -0.72,
  startHoverY: 0,
  startTilt: 0.0,
  startLowerTilt: 0.0,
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
  colorShiftFlash: 0,
  hasBladeR: true,
  hasBladeL: true,
  hasLowerCrystal: true,
  lowerDropOffset: 0,
  hoverVelY: 0,
  staggerLanded: false,
  lowerAimAngle: 0,
  lowerAimActive: false,
  closeCampTimer: 0,
  headLookAngle: 0,
  introPillarAlpha: 0,
  introWingOpen: 0,
  introEyeStage: 0,
  deathBladesShattered: false,
  deathWingsScattered: false,
  deathAlpha: 1,
  deathPillarAlpha: 0,
  deathShards: [],

  currentPattern: '',
  lastPattern: '',
  subPhase: 0,
  windupDur: 24,
  recoverDur: 32,
  attackDidHit: false,
  slashVfxFired: false,
  combatTicks: 0,
  patternCooldowns: {
    ALTERNATING_DUO: 0,
    SWORD_WALL_DROP: 0,
    CLOSE_CRYSTAL_PUNISH: 0,
    DASH_DRAG_SLASH: 0,
    TWIN_BOOMERANG: 0,
    REPULSE_BACKSTEP: 0,
    EYE_FUNNEL_BEAMS: 0,
    SANCTUARY_DISCHARGE: 0,
    P2_SERAPH_JUDGMENT: 0,
  },

  duoOrder: ['R', 'L'],
  duoDelayed: false,

  wallSide: 'L',
  wallAura: 'RED',
  wallState: 'NONE',
  wallX: 480,
  wallY: 238,
  wallTargetX: 480,
  wallStartX: 680,
  wallStartY: 80,
  wallTimer: 0,
  wallDidHit: false,
  retrieveGrabbed: false,

  dragArm: 'R',
  dragFollowArm: 'L',
  dragActive: false,
  dashPlungeX: 680,

  repulseDir: 1,
  repulseWaveRadius: 0,
  repulseWaveActive: false,

  boomThrowStage: 0,
  boomTargetX: 400,
  boomLockDir: -1,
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
  p2UltFunnelStep: 0,
  p2UltFunnelTimer: 0,
  p2UltFunnelIndices: [],
  crystalSlamDone: false,
  dischargeStabbed: false,

  funnels: [],
  swordRibbonR: [],
  swordRibbonL: [],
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
    this.startLowerTilt = this.lowerTilt;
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
        life: 15,
        maxLife: 15,
        color,
      });
    } else {
      this.swordRibbonL.push({
        handX: this.handLPos.x,
        handY: this.handLPos.y,
        midX: this.midLPos.x,
        midY: this.midLPos.y,
        tipX: this.tipLPos.x,
        tipY: this.tipLPos.y,
        life: 15,
        maxLife: 15,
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
    this.torsoTilt = 0.0;
    this.lowerTilt = 0.0;
    this.headPitchOffset = 0;
    this.armAngleR = 0.54;
    this.armAngleL = -0.54;
    this.bladeRotR = 0.72;
    this.bladeRotL = -0.72;
    this.startArmR = 0.54;
    this.startArmL = -0.54;
    this.startBladeR = 0.72;
    this.startBladeL = -0.72;
    this.startHoverY = 0;
    this.startTilt = 0.0;
    this.startLowerTilt = 0.0;
    this.hitFlash = 0;
    this.flinchTimer = 0;
    this.ringAngle = 0;

    this.auraR = 'YELLOW';
    this.auraL = Math.random() < 0.5 ? 'RED' : 'PURPLE';
    this.swordAttackCount = 0;
    this.shiftDone = false;
    this.colorShiftFlash = 0;
    this.hasBladeR = true;
    this.hasBladeL = true;
    this.hasLowerCrystal = true;
    this.lowerDropOffset = 0;
    this.hoverVelY = 0;
    this.staggerLanded = false;
    this.lowerAimAngle = 0;
    this.lowerAimActive = false;
    this.closeCampTimer = 0;
    this.headLookAngle = 0;
    this.introPillarAlpha = 0;
    this.introWingOpen = 0;
    this.introEyeStage = 0;
    this.deathBladesShattered = false;
    this.deathWingsScattered = false;
    this.deathAlpha = 1;
    this.deathPillarAlpha = 0;
    this.deathShards = [];

    this.currentPattern = '';
    this.lastPattern = '';
    this.subPhase = 0;
    this.windupDur = 24;
    this.recoverDur = 32;
    this.attackDidHit = false;
    this.slashVfxFired = false;
    this.combatTicks = 0;
    for (const k of Object.keys(this.patternCooldowns) as SeraphionPattern[]) {
      this.patternCooldowns[k] = 0;
    }
    this.patternCooldowns.SANCTUARY_DISCHARGE = 240;

    this.duoOrder = ['R', 'L'];
    this.duoDelayed = false;

    this.wallState = 'NONE';
    this.wallAura = 'RED';
    this.wallTimer = 0;
    this.wallTargetX = 480;
    this.wallDidHit = false;
    this.retrieveGrabbed = false;

    this.dragActive = false;
    this.dashPlungeX = 680;
    this.repulseDir = 1;
    this.repulseWaveRadius = 0;
    this.repulseWaveActive = false;
    this.boomThrowStage = 0;
    this.boomTargetX = 400;
    this.boomLockDir = -1;
    this.p2UltFunnelStep = 0;
    this.p2UltFunnelTimer = 0;
    this.p2UltFunnelIndices = [];
    this.crystalSlamDone = false;
    this.dischargeStabbed = false;
    this.boomerangs = [];
    this.activeBeams = [];
    this.swordRibbonR = [];
    this.swordRibbonL = [];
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
    this.hoverY = 215;
    this.torsoTilt = -0.06;
    this.headPitchOffset = -0.18;
    this.armAngleR = 0.12;
    this.armAngleL = -0.12;
    this.bladeRotR = 0.08;
    this.bladeRotL = -0.08;
    this.introPillarAlpha = 0;
    this.introWingOpen = 0;
    this.introEyeStage = 0;
    // Gather funnels close behind shoulders before unfolding
    const tightOffsets = [
      [-18, -32],
      [18, -32],
      [-28, -20],
      [28, -20],
    ];
    for (let i = 0; i < 4; i++) {
      const f = this.funnels[i];
      if (!f) continue;
      f.x = this.x + tightOffsets[i][0];
      f.y = GY() - 150 - this.hoverY + tightOffsets[i][1];
    }
    this.updateParts();
  },

  updateMovie(t: number, flags: MovieFlags): boolean {
    this.breathPhase += 0.028;
    this.hoverPhase += 0.032;
    this.ringAngle += 0.036;

    const formOffsets = [
      [-64, -56],
      [64, -56],
      [-98, -36],
      [98, -36],
    ];

    if (t < 72) {
      // Act 1: 天光降臨 — Descending serenely inside a celestial pillar of light
      const p = clamp(t / 72, 0, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      Effects.camX = lerp(Effects.camX, 420, 0.09);
      this.introPillarAlpha = clamp(t / 18, 0, 1);
      this.hoverY = lerp(215, 8, ease);
      this.torsoTilt = lerp(-0.06, 0.0, ease);
      this.headPitchOffset = lerp(-0.18, -0.12, ease);
      this.armAngleR = lerp(this.armAngleR, 0.14, 0.12);
      this.armAngleL = lerp(this.armAngleL, -0.14, 0.12);
      this.bladeRotR = lerp(this.bladeRotR, 0.12, 0.12);
      this.bladeRotL = lerp(this.bladeRotL, -0.12, 0.12);

      if (t >= 8 && !flags.landed) {
        flags.landed = true;
        Sound.magicCast();
        Effects.addShockwave(this.x, GY() - 4, '#66eeff', 140, 2.4);
      }
      if (t % 3 === 0) {
        Effects.spawnParticles(
          this.x + (Math.random() - 0.5) * 68,
          GY() - Math.random() * 250,
          Math.random() < 0.45 ? '#ffe078' : '#8ef6ff',
          2,
          1.4,
          1.6,
          -0.06
        );
      }
      const tightOffsets = [
        [-20, -30],
        [20, -30],
        [-30, -16],
        [30, -16],
      ];
      for (let i = 0; i < 4; i++) {
        const f = this.funnels[i];
        if (!f) continue;
        f.x = lerp(f.x, this.x + tightOffsets[i][0], 0.14);
        f.y = lerp(f.y, this.corePos!.y + tightOffsets[i][1], 0.14);
      }
    } else if (t < 134) {
      // Act 2: 双剣・星環展開 — Blades, halo sigil, and 4 crystal funnels unfurl outward
      const p = clamp((t - 72) / 62, 0, 1);
      const ease = 1 - Math.pow(1 - p, 2.6);
      Effects.camX = lerp(Effects.camX, 420, 0.1);
      this.hoverY = lerp(8, 0, ease);
      this.introWingOpen = ease;
      this.introPillarAlpha = lerp(1, 0.52, ease);
      this.armAngleR = lerp(0.14, 0.58, ease);
      this.armAngleL = lerp(-0.14, -0.58, ease);
      this.bladeRotR = lerp(0.12, 0.78, ease);
      this.bladeRotL = lerp(-0.12, -0.78, ease);
      this.headPitchOffset = lerp(-0.12, -0.05, ease);

      if (t >= 76 && !flags.roared) {
        flags.roared = true;
        Sound.slash(2);
        Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe078', 180, 2.8);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#66eeff', 220, 2.2);
      }
      for (let i = 0; i < 4; i++) {
        const f = this.funnels[i];
        if (!f) continue;
        f.x = lerp(f.x, this.x + formOffsets[i][0], 0.11);
        f.y = lerp(f.y, this.corePos!.y + formOffsets[i][1] + Math.sin(this.hoverPhase + i) * 3, 0.11);
      }
      if (t % 4 === 0) {
        Effects.spawnParticles(this.midRPos.x, this.midRPos.y, '#66eeff', 1, 1.8, 1.4);
        Effects.spawnParticles(this.midLPos.x, this.midLPos.y, '#ffe078', 1, 1.8, 1.4);
      }
    } else if (t < 200) {
      // Act 3: 4眼開眼・威圧 — Sequential 4-eye ignition followed by central eye awakening
      this.hoverY = lerp(this.hoverY, 0, 0.12);
      this.introWingOpen = lerp(this.introWingOpen, 0.15, 0.05);
      this.armAngleR = lerp(this.armAngleR, 0.54, 0.1);
      this.armAngleL = lerp(this.armAngleL, -0.54, 0.1);
      this.bladeRotR = lerp(this.bladeRotR, 0.72, 0.1);
      this.bladeRotL = lerp(this.bladeRotL, -0.72, 0.1);
      this.headPitchOffset = lerp(this.headPitchOffset, -0.14, 0.08);
      for (let i = 0; i < 4; i++) {
        const f = this.funnels[i];
        if (!f) continue;
        f.x = lerp(f.x, this.x + formOffsets[i][0], 0.14);
        f.y = lerp(f.y, this.corePos!.y + formOffsets[i][1] + Math.sin(this.hoverPhase + i) * 3, 0.14);
      }

      const eyeTicks = [138, 148, 158, 168];
      for (let i = 0; i < 4; i++) {
        if (t >= eyeTicks[i] && this.introEyeStage <= i) {
          this.introEyeStage = i + 1;
          const f = this.funnels[i];
          if (f) {
            f.flash = 16;
            Effects.addShockwave(f.x, f.y, i % 2 === 0 ? '#66eeff' : '#ffe078', 48, 2.2);
            Effects.spawnParticles(f.x, f.y, '#ffffff', 8, 2.8, 1.5);
          }
          Sound.eyeFlash();
        }
      }

      if (t >= 178 && !flags.eyeFlashed) {
        flags.eyeFlashed = true;
        Sound.eyeFlash();
        Sound.bossRoar();
        Effects.triggerZoom(1.07, 22);
        Effects.shakeMag = Math.max(Effects.shakeMag, 6.5);
        Effects.triggerFlash(0.28, '#ccffff');
        Effects.addShockwave(this.headPos!.x, this.headPos!.y, '#99ffff', 175, 3.2);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe078', 240, 2.8);
        Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#ffffff', 24, 4.4, 2.0);
      }
      if (t >= 178) {
        this.introPillarAlpha = Math.max(0, 1 - (t - 178) / 22);
      }
    } else if (t < 236) {
      this.introPillarAlpha = 0;
      this.introWingOpen = 0;
      const targetCam = clamp(220 * 0.55 + this.x * 0.45 - Const.PW / 2, 0, WW() - Const.PW);
      Effects.camX = lerp(Effects.camX, targetCam, 0.12);
    } else {
      this.introPillarAlpha = 0;
      this.introWingOpen = 0;
      this.introEyeStage = 0;
      return true;
    }
    this.updateParts();
    return false;
  },

  skipPhaseChange() {
    this.hoverY = 0;
    this.torsoTilt = 0.0;
    this.lowerTilt = 0.0;
    this.headPitchOffset = 0;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.recallAllWeapons();
  },

  isDead() {
    return this.state === 'DEAD';
  },

  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 195;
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

  recallAllWeapons(preservePlantedWall = false) {
    const keepPlanted = preservePlantedWall && this.wallState === 'PLANTED';
    if (!keepPlanted && this.wallState !== 'NONE') {
      if (this.wallState === 'PLANTED') {
        Effects.spawnParticles(this.wallX, GY() - 40, auraHex(this.wallAura), 14, 3.2, 2);
      }
      this.wallState = 'NONE';
      this.wallTimer = 0;
    }
    this.boomerangs.length = 0;
    this.dragActive = false;
    this.lowerAimActive = false;
    this.lowerAimAngle = 0;
    this.repulseWaveActive = false;
    this.activeBeams.length = 0;
    this.crystalPillars.length = 0;
    for (const fl of this.beamFunnelLock) fl.active = false;
    for (const f of this.funnels) {
      f.aimTimer = 0;
      f.aimLocked = false;
    }
    this.hasBladeR = true;
    this.hasBladeL = true;
    if (!keepPlanted) {
      this.hasLowerCrystal = true;
      this.lowerDropOffset = 0;
    }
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
    this.colorShiftFlash = 32;
    Sound.eyeFlash();
    Sound.magicCast();
    Effects.triggerZoom(1.05, 14);
    Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
    const colR = auraHex(nextR);
    const colL = auraHex(nextL);
    Effects.addShockwave(this.midRPos.x, this.midRPos.y, colR, 118, 3.2);
    Effects.addShockwave(this.midRPos.x, this.midRPos.y, '#ffffff', 68, 2);
    Effects.addShockwave(this.midLPos.x, this.midLPos.y, colL, 118, 3.2);
    Effects.addShockwave(this.midLPos.x, this.midLPos.y, '#ffffff', 68, 2);
    Effects.spawnParticles(this.midRPos.x, this.midRPos.y, colR, 28, 4.8, 2.6, 0.04);
    Effects.spawnParticles(this.midLPos.x, this.midLPos.y, colL, 28, 4.8, 2.6, 0.04);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      Effects.addSparkLine(this.midRPos.x, this.midRPos.y, ang, 28 + Math.random() * 18, colR);
      Effects.addSparkLine(this.midLPos.x, this.midLPos.y, ang, 28 + Math.random() * 18, colL);
    }
  },

  finishAttackToIdle(wasSwordAttack: boolean) {
    this.currentPattern = '';
    this.subPhase = 0;
    this.dragActive = false;
    this.lowerAimActive = false;
    this.lowerAimAngle = 0;
    this.repulseWaveActive = false;
    this.attackDidHit = false;
    this.armAngleR = wrapAngle(this.armAngleR);
    this.armAngleL = wrapAngle(this.armAngleL);
    this.bladeRotR = wrapAngle(this.bladeRotR);
    this.bladeRotL = wrapAngle(this.bladeRotL);
    if (wasSwordAttack) {
      this.swordAttackCount++;
    }
    if (
      this.swordAttackCount >= 3 &&
      this.wallState !== 'DROPPING' &&
      this.wallState !== 'REBOUND' &&
      this.hasBladeR &&
      this.hasBladeL &&
      this.boomerangs.length === 0
    ) {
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
    const floatBob = Math.sin(this.hoverPhase * 0.65) * 1.1;
    const baseCenterY = gy - 150 + this.lowerDropOffset - this.hoverY + floatBob;
    const dropT = clamp(this.lowerDropOffset / 34, 0, 1);

    if (this.state === 'IDLE' || this.state === 'MOVE') {
      const breath = Math.sin(this.breathPhase * 0.5) * 0.008;
      const restArm = lerp(0.54, 0.68, dropT);
      if (this.state === 'MOVE') {
        const restBladeMove = lerp(0.88, 1.18, dropT);
        this.armAngleR = lerp(this.armAngleR, restArm + breath, 0.16);
        this.armAngleL = lerp(this.armAngleL, -restArm - breath, 0.16);
        this.bladeRotR = lerp(this.bladeRotR, restBladeMove, 0.18);
        this.bladeRotL = lerp(this.bladeRotL, -restBladeMove, 0.18);
      } else {
        const restBladeIdle = lerp(0.72, 1.12, dropT);
        this.armAngleR = lerp(this.armAngleR, restArm + breath, 0.14);
        this.armAngleL = lerp(this.armAngleL, -restArm - breath, 0.14);
        this.bladeRotR = lerp(this.bladeRotR, restBladeIdle, 0.16);
        this.bladeRotL = lerp(this.bladeRotL, -restBladeIdle, 0.16);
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
    const tiltRad = this.torsoTilt * this.facing;
    const lowerRad = this.lowerTilt * this.facing;
    const waistX = this.x - 38 * Math.sin(tiltRad);
    const waistY = this.corePos!.y + 38 * Math.cos(tiltRad);
    const lowerX = waistX - 44 * Math.sin(lowerRad);
    const lowerY = Math.min(GY() - 26, waistY + 44 * Math.cos(lowerRad));
    const targets: HitTarget[] = [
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
        x: (this.x + waistX) * 0.5,
        y: (this.corePos!.y + waistY) * 0.5,
        r: 36,
        mult: 0.9,
        crit: false,
      },
    ];
    if (this.hasLowerCrystal) {
      targets.push({
        id: 'LOWER',
        x: lowerX,
        y: lowerY,
        r: 34,
        mult: 0.8,
        crit: false,
      });
    }
    return targets;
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
      // Keep current hoverY and let gravity pull Seraphion down to the ground!
      this.hoverVelY = 0;
      this.staggerLanded = false;
      this.headPitchOffset = -0.14;
      this.flinchTimer = 18;
      this.armAngleR = 0.85;
      this.armAngleL = -0.85;
      this.bladeRotR = 1.05;
      this.bladeRotL = -1.05;
      // Preserve a planted lower-crystal wall so it stays in the ground until retrieved after recovery
      this.recallAllWeapons(true);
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
    if (this.state === 'STAGGER') {
      this.stateTimer = Math.max(this.stateTimer ?? 0, 110);
    }
  },

  getStaggerRatio() {
    if (this.state !== 'STAGGER') return 0;
    return clamp((140 - (this.stateTimer ?? 0)) / 140, 0, 1);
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
    const hasAnyBlade = this.hasBladeR || this.hasBladeL;
    const hasBothBlades = this.hasBladeR && this.hasBladeL;
    const cds = this.patternCooldowns;

    // If far away, actively dash/glide in a portion of decisions instead of standing passively
    if (absDx > 350 && Math.random() < 0.38) {
      this.state = 'MOVE';
      this.stateTimer = 0;
      this.walkCycle = 0;
      return;
    }

    const candidates: Array<{ pat: SeraphionPattern; w: number }> = [];
    const add = (pat: SeraphionPattern, w: number) => {
      if (cds[pat] > 0 || w <= 0) return;
      const repeatMult = this.lastPattern === pat ? 0.14 : 1;
      candidates.push({ pat, w: w * repeatMult });
    };

    // Strict effective-hit-envelope selection (never whiff short-range moves out of reach!)
    const canWallDrop = this.hasLowerCrystal && this.wallState === 'NONE';
    if (absDx <= 95) {
      if (this.closeCampTimer >= 72 && cds.REPULSE_BACKSTEP <= 0) {
        add('REPULSE_BACKSTEP', 120);
      } else {
        add('REPULSE_BACKSTEP', 24);
      }
      if (this.hasLowerCrystal) add('CLOSE_CRYSTAL_PUNISH', 34);
      add('ALTERNATING_DUO', hasAnyBlade ? 30 : 0);
      add('SWORD_WALL_DROP', canWallDrop ? 18 : 0);
      if (this.combatTicks > 180 && this.hasLowerCrystal) add('SANCTUARY_DISCHARGE', 12);
      if (p2 && hasBothBlades) add('P2_SERAPH_JUDGMENT', 16);
    } else if (absDx <= 165) {
      if (absDx <= 122 && this.closeCampTimer >= 88 && cds.REPULSE_BACKSTEP <= 0) {
        add('REPULSE_BACKSTEP', 95);
      } else if (absDx <= 125) {
        add('REPULSE_BACKSTEP', 16);
      }
      add('ALTERNATING_DUO', hasAnyBlade ? 32 : 0);
      add('SWORD_WALL_DROP', canWallDrop ? 24 : 0);
      add('TWIN_BOOMERANG', hasBothBlades ? 16 : 0);
      if (this.combatTicks > 180 && this.hasLowerCrystal) add('SANCTUARY_DISCHARGE', 12);
      if (p2 && hasBothBlades) add('P2_SERAPH_JUDGMENT', 22);
    } else if (absDx <= 235) {
      add('DASH_DRAG_SLASH', hasAnyBlade ? 34 : 0);
      add('TWIN_BOOMERANG', hasBothBlades ? 26 : 0);
      add('SWORD_WALL_DROP', canWallDrop ? 22 : 0);
      add('EYE_FUNNEL_BEAMS', 20);
      if (this.combatTicks > 180 && this.hasLowerCrystal) add('SANCTUARY_DISCHARGE', 12);
      if (p2 && hasBothBlades) add('P2_SERAPH_JUDGMENT', 24);
    } else {
      add('DASH_DRAG_SLASH', hasAnyBlade ? 36 : 0);
      add('EYE_FUNNEL_BEAMS', 28);
      add('TWIN_BOOMERANG', hasBothBlades ? 28 : 0);
      add('SWORD_WALL_DROP', canWallDrop ? 22 : 0);
      if (this.combatTicks > 180 && this.hasLowerCrystal) add('SANCTUARY_DISCHARGE', 14);
      if (p2 && hasBothBlades && absDx <= 420) add('P2_SERAPH_JUDGMENT', 24);
    }

    if (candidates.length === 0) {
      if (absDx > 165) {
        add('EYE_FUNNEL_BEAMS', 12);
        if (hasAnyBlade) add('DASH_DRAG_SLASH', 12);
      } else if (hasAnyBlade) {
        add('ALTERNATING_DUO', 12);
      } else {
        add('EYE_FUNNEL_BEAMS', 10);
      }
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
    this.slashVfxFired = false;
    this.dragActive = false;
    this.lowerAimActive = false;
    this.repulseWaveActive = false;
    this.crystalSlamDone = false;
    this.dischargeStabbed = false;
    this.facing = player.x < this.x ? -1 : 1;
    this.captureStartPose();

    const firstArm = (): BladeSide => {
      if (this.hasBladeR && !this.hasBladeL) return 'R';
      if (!this.hasBladeR && this.hasBladeL) return 'L';
      return Math.random() < 0.5 ? 'R' : 'L';
    };

    const computeWallCutoffX = (px: number): number => {
      const awayDir = px >= this.x ? 1 : -1;
      const safeMin = 150;
      const safeMax = WW() - 150;
      let tx = px + awayDir * 98;
      if (tx < safeMin || tx > safeMax) {
        tx = clamp(px - awayDir * 94, safeMin, safeMax);
      }
      if (Math.abs(tx - px) < 58) {
        tx = clamp(px + (px < WW() * 0.5 ? 92 : -92), safeMin, safeMax);
      }
      return tx;
    };

    switch (chosen) {
      case 'ALTERNATING_DUO': {
        const a = firstArm();
        this.duoOrder = a === 'R' ? ['R', 'L'] : ['L', 'R'];
        this.duoDelayed = false;
        this.windupDur = p2 ? 24 : 28;
        this.recoverDur = p2 ? 28 : 34;
        cds.ALTERNATING_DUO = 65;
        const tone = a === 'R' ? this.auraR : this.auraL;
        Sound.bossWarn(tone !== 'YELLOW');
        break;
      }
      case 'SWORD_WALL_DROP': {
        this.wallSide = 'R';
        // Always RED because it is fired from the massive lower-body crystal
        this.wallAura = 'RED';
        this.wallTargetX = computeWallCutoffX(player.x);
        this.wallX = this.wallTargetX;
        this.wallY = GY();
        this.wallDidHit = false;
        this.lowerAimActive = true;
        this.lowerAimAngle = 0;
        this.windupDur = p2 ? 40 : 46;
        this.recoverDur = 30;
        cds.SWORD_WALL_DROP = 320;
        Sound.bossWarn(true);
        break;
      }
      case 'CLOSE_CRYSTAL_PUNISH': {
        this.windupDur = p2 ? 32 : 38;
        this.recoverDur = 36;
        cds.CLOSE_CRYSTAL_PUNISH = 240;
        Sound.bossWarn(true);
        break;
      }
      case 'DASH_DRAG_SLASH': {
        this.dragArm = firstArm();
        this.dragFollowArm = this.dragArm === 'R' ? 'L' : 'R';
        this.dashPlungeX = player.x;
        this.windupDur = p2 ? 26 : 32;
        this.recoverDur = 36;
        cds.DASH_DRAG_SLASH = 200;
        const tone = this.dragArm === 'R' ? this.auraR : this.auraL;
        Sound.bossWarn(tone !== 'YELLOW');
        break;
      }
      case 'TWIN_BOOMERANG': {
        this.boomThrowStage = 0;
        this.boomLockDir = this.facing;
        const rng = clamp(Math.abs(player.x - this.x) + 95, 235, 360);
        this.boomTargetX = clamp(this.x + this.boomLockDir * rng, 60, WW() - 60);
        this.windupDur = p2 ? 24 : 28;
        this.recoverDur = 30;
        cds.TWIN_BOOMERANG = 260;
        Sound.bossWarn(this.auraR !== 'YELLOW');
        break;
      }
      case 'REPULSE_BACKSTEP': {
        this.closeCampTimer = 0;
        const awayFromPlayer = this.x >= player.x ? 1 : -1;
        const spaceRight = WW() - 95 - this.x;
        const spaceLeft = this.x - 95;
        // Prefer stepping away from player, unless that side is cramped and the opposite side has far more room
        if (awayFromPlayer > 0 && spaceRight < 185 && spaceLeft > spaceRight + 80) {
          this.repulseDir = -1;
        } else if (awayFromPlayer < 0 && spaceLeft < 185 && spaceRight > spaceLeft + 80) {
          this.repulseDir = 1;
        } else {
          this.repulseDir = awayFromPlayer;
        }
        this.windupDur = p2 ? 18 : 22;
        this.recoverDur = 14;
        cds.REPULSE_BACKSTEP = 180;
        Sound.bossWarn(false);
        break;
      }
      case 'EYE_FUNNEL_BEAMS': {
        this.windupDur = p2 ? 30 : 36;
        this.recoverDur = 34;
        this.beamTargetX = player.x;
        this.beamTargetY = GY() - 12;
        this.beamAimLocked = false;
        this.beamFiredEye = false;
        this.beamFunnelStep = 0;
        this.beamFunnelTimer = 0;
        for (const fl of this.beamFunnelLock) fl.active = false;
        cds.EYE_FUNNEL_BEAMS = 270;
        Sound.bossWarn(true);
        break;
      }
      case 'SANCTUARY_DISCHARGE': {
        this.windupDur = p2 ? 56 : 64;
        this.recoverDur = 46;
        cds.SANCTUARY_DISCHARGE = 460;
        Sound.bossWarn(true);
        Sound.magicCast();
        break;
      }
      case 'P2_SERAPH_JUDGMENT': {
        this.dragArm = 'R';
        this.dragFollowArm = 'L';
        this.windupDur = 24;
        this.recoverDur = 54;
        this.ultTargetX = player.x;
        this.ultSlamDone = false;
        this.p2UltFunnelStep = 0;
        this.p2UltFunnelTimer = 0;
        this.p2UltFunnelIndices = [];
        for (const fl of this.beamFunnelLock) fl.active = false;
        cds.P2_SERAPH_JUDGMENT = 480;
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
    if (this.colorShiftFlash > 0) this.colorShiftFlash = Math.max(0, this.colorShiftFlash - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.5 * dt);

    this.lowerDropOffset = lerp(this.lowerDropOffset, this.hasLowerCrystal ? 0 : 34, Math.min(1, 0.14 * dt));
    const dyLook = player.y - 16 - (this.headPos?.y ?? gy - 190);
    const dxLook = Math.max(48, Math.abs(player.x - (this.headPos?.x ?? this.x)));
    const rawLook = clamp(-Math.atan2(dyLook, dxLook) * 0.48, -0.36, 0.24);
    const allowLook =
      this.state === 'IDLE' ||
      this.state === 'MOVE' ||
      this.state === 'RECOVER' ||
      (this.state === 'WINDUP' && this.currentPattern !== 'EYE_FUNNEL_BEAMS');
    this.headLookAngle = lerp(this.headLookAngle, allowLook ? rawLook : 0, Math.min(1, 0.14 * dt));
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

      // Update shattering crystalline shards
      for (let i = this.deathShards.length - 1; i >= 0; i--) {
        const sh = this.deathShards[i];
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vy += (curT >= 64 ? -0.025 : 0.14) * dt;
        sh.vx *= Math.pow(0.985, dt);
        sh.rot += sh.vRot * dt;
        sh.life += dt;
        if (sh.life >= sh.maxLife) this.deathShards.splice(i, 1);
      }

      if (curT < 58) {
        // Act 1: 双剣が亀裂閃光とともに砕け散る
        const shakeAmp = curT < 38 ? 0.015 + (curT / 38) * 0.03 : 0.0;
        this.hoverY = Math.max(-18, this.hoverY - 0.12 * dt);
        this.torsoTilt = lerp(this.torsoTilt, 0.22, 0.08 * dt) + Math.sin(curT * 1.9) * shakeAmp;
        this.headPitchOffset = lerp(this.headPitchOffset, -0.26, 0.1 * dt);
        this.armAngleR = lerp(this.armAngleR, 0.92, 0.08 * dt);
        this.armAngleL = lerp(this.armAngleL, -0.92, 0.08 * dt);
        this.bladeRotR = lerp(this.bladeRotR, 1.05, 0.08 * dt);
        this.bladeRotL = lerp(this.bladeRotL, -1.05, 0.08 * dt);

        if (curT < 38 && Math.random() < 0.55 * dt) {
          if (this.hasBladeR) {
            Effects.spawnParticles(lerp(this.handRPos.x, this.tipRPos.x, Math.random()), lerp(this.handRPos.y, this.tipRPos.y, Math.random()), auraHex(this.auraR), 1, 2.2, 1.4);
          }
          if (this.hasBladeL) {
            Effects.spawnParticles(lerp(this.handLPos.x, this.tipLPos.x, Math.random()), lerp(this.handLPos.y, this.tipLPos.y, Math.random()), auraHex(this.auraL), 1, 2.2, 1.4);
          }
        }
        if (!this.deathBladesShattered && curT >= 38) {
          this.deathBladesShattered = true;
          this.hasBladeR = false;
          this.hasBladeL = false;
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 8);
          Effects.triggerFlash(0.24, '#e0fbff');
          const spawnBladeShards = (hand: { x: number; y: number }, tip: { x: number; y: number }, col: string) => {
            for (let k = 0; k < 18; k++) {
              const u = Math.random();
              const sx = lerp(hand.x, tip.x, u);
              const sy = lerp(hand.y, tip.y, u);
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.6 + Math.random() * 4.4;
              this.deathShards.push({
                x: sx,
                y: sy,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 1.8,
                rot: Math.random() * Math.PI * 2,
                vRot: (Math.random() - 0.5) * 0.34,
                w: 4 + Math.random() * 9,
                h: 3 + Math.random() * 5,
                color: k % 3 === 0 ? '#ffffff' : col,
                life: 0,
                maxLife: 55 + Math.random() * 45,
              });
            }
          };
          spawnBladeShards(this.handRPos, this.tipRPos, auraHex(this.auraR));
          spawnBladeShards(this.handLPos, this.tipLPos, auraHex(this.auraL));
          Effects.addShockwave(this.midRPos.x, this.midRPos.y, auraHex(this.auraR), 95, 2.5);
          Effects.addShockwave(this.midLPos.x, this.midLPos.y, auraHex(this.auraL), 95, 2.5);
        }
      } else if (curT < 118) {
        // Act 2: 背面の結晶翼・ファンネル・外装片が蒼金に光り舞い散る
        this.hoverY = lerp(this.hoverY, 18, 0.04 * dt);
        this.torsoTilt = lerp(this.torsoTilt, -0.08, 0.06 * dt);
        this.headPitchOffset = lerp(this.headPitchOffset, 0.08, 0.06 * dt);
        this.armAngleR = lerp(this.armAngleR, 1.48, 0.06 * dt);
        this.armAngleL = lerp(this.armAngleL, -1.48, 0.06 * dt);

        if (!this.deathWingsScattered && curT >= 64) {
          this.deathWingsScattered = true;
          Sound.magicCast();
          Effects.shakeMag = Math.max(Effects.shakeMag, 6);
          Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe078', 170, 3.0);
          Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#66eeff', 210, 2.4);
          for (let k = 0; k < 32; k++) {
            const side = k % 2 === 0 ? 1 : -1;
            const ang = (side > 0 ? -0.9 : Math.PI - 0.9) + (Math.random() - 0.5) * 1.4;
            const spd = 1.2 + Math.random() * 3.8;
            this.deathShards.push({
              x: this.x + side * (22 + Math.random() * 34),
              y: this.corePos!.y - 12 + (Math.random() - 0.5) * 44,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 1.2,
              rot: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 0.2,
              w: 6 + Math.random() * 14,
              h: 3 + Math.random() * 6,
              color: k % 3 === 0 ? '#ffe078' : k % 3 === 1 ? '#80f4ff' : '#e8f6ff',
              life: 0,
              maxLife: 75 + Math.random() * 55,
            });
          }
          for (const f of this.funnels) {
            if (f) f.downTimer = 999;
          }
        }
        if (Math.random() < 0.75 * dt) {
          Effects.spawnParticles(
            this.x + (Math.random() - 0.5) * 86,
            this.corePos!.y + (Math.random() - 0.5) * 80,
            Math.random() < 0.5 ? '#ffe078' : '#88f6ff',
            2,
            2.2,
            1.8,
            -0.06
          );
        }
      } else {
        // Act 3: コアから天空への光柱が開き、本体が上昇しながら粒子となって消える
        const p = clamp((curT - 118) / 77, 0, 1);
        this.deathPillarAlpha = p < 0.22 ? p / 0.22 : Math.max(0, 1 - (p - 0.22) / 0.78);
        this.deathAlpha = Math.max(0, 1 - Math.pow(p, 1.35));
        this.hoverY += 0.52 * dt;
        this.torsoTilt = lerp(this.torsoTilt, 0, 0.08 * dt);
        this.headPitchOffset = lerp(this.headPitchOffset, 0.14, 0.08 * dt);
        if (prevT < 118 && curT >= 118) {
          Sound.bossRoar();
          Sound.ultimate(true);
          Effects.shakeMag = 9;
          Effects.triggerFlash(0.55, '#ffffff');
          Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe078', 250, 4);
          Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#88f6ff', 300, 3);
        }
        if (Math.random() < 0.9 * dt) {
          Effects.spawnParticles(
            this.x + (Math.random() - 0.5) * 56,
            this.corePos!.y + (Math.random() - 0.5) * 90,
            Math.random() < 0.45 ? '#ffe078' : '#ffffff',
            2,
            2.6,
            1.8,
            -0.12
          );
        }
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
      // Lower Seraphion decisively whether or not the lower crystal is attached so fatal strikes are always reachable
      const groundHoverY = this.hasLowerCrystal ? -86 : -62;
      if (!this.staggerLanded) {
        this.hoverVelY += 0.85 * dt;
        this.hoverY -= this.hoverVelY * dt;
        if (this.hoverY <= groundHoverY) {
          const impactSpd = this.hoverVelY;
          this.hoverY = groundHoverY;
          this.hoverVelY = 0;
          this.staggerLanded = true;
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, impactSpd > 6 ? 9.0 : 5.0);
          Effects.addShockwave(this.x, gy - 4, '#ffe055', impactSpd > 6 ? 132 : 84, 2.8);
          Effects.spawnParticles(this.x, gy - 8, '#94a3b8', 18, 3.8, 2.1);
        }
      } else {
        this.hoverY = lerp(this.hoverY, groundHoverY + Math.sin(t * 0.14) * 1.4, 0.25 * dt);
      }
      // Heavy defeated slump: bowed head, deeply tilted torso, obliquely stabbed crystal, drooping blades
      this.torsoTilt = lerp(this.torsoTilt, 0.52 + Math.sin(t * 0.16) * 0.015, 0.13 * dt);
      this.lowerTilt = lerp(this.lowerTilt, this.hasLowerCrystal ? 0.68 : 0, 0.14 * dt);
      this.headPitchOffset = lerp(this.headPitchOffset, -0.34, 0.16 * dt);
      this.armAngleR = lerp(this.armAngleR, 0.44, 0.12 * dt);
      this.armAngleL = lerp(this.armAngleL, -0.44, 0.12 * dt);
      this.bladeRotR = lerp(this.bladeRotR, 1.18, 0.12 * dt);
      this.bladeRotL = lerp(this.bladeRotL, -1.18, 0.12 * dt);
      if (this.staggerLanded && Math.random() < 0.28 * dt) {
        Effects.spawnParticles(
          this.corePos!.x + (Math.random() - 0.5) * 44,
          this.corePos!.y + (Math.random() - 0.5) * 28,
          Math.random() < 0.5 ? '#ffe055' : '#66eeff',
          1,
          2.0,
          1.4,
          0.08
        );
      }
      this.vx *= Math.pow(0.84, dt);
      this.x = clamp(this.x + this.vx * dt, 90, WW() - 90);
      if (t >= 140) {
        this.posture = 0;
        this.headPitchOffset = 0;
        this.staggerLanded = false;
        this.hoverVelY = 0;
        if (this.wallState === 'PLANTED') {
          this.state = 'RETRIEVE_SWORD';
          this.stateTimer = 0;
          this.subPhase = 0;
          this.captureStartPose();
        } else {
          this.state = 'IDLE';
          this.stateTimer = 0;
          this.torsoTilt = 0.04;
        }
      }
      this.updateParts();
      return;
    }

    this.combatTicks += dt;
    if (Math.abs(player.x - this.x) <= 115) {
      this.closeCampTimer += dt;
    } else {
      this.closeCampTimer = Math.max(0, this.closeCampTimer - 1.4 * dt);
    }
    for (const k of Object.keys(this.patternCooldowns) as SeraphionPattern[]) {
      if (this.patternCooldowns[k] > 0) this.patternCooldowns[k] = Math.max(0, this.patternCooldowns[k] - dt);
    }

    if (this.wallState === 'PLANTED') {
      this.wallTimer -= dt;
    } else if (this.wallState === 'REBOUND') {
      this.wallTimer -= dt;
      const waistX = this.x;
      const waistY = this.corePos!.y + 38;
      const prog = clamp(1 - this.wallTimer / 14, 0, 1);
      this.wallX = lerp(this.wallStartX, waistX, prog);
      this.wallY = lerp(this.wallStartY, waistY, prog);
      if (this.wallTimer <= 0) {
        this.wallState = 'NONE';
        this.hasLowerCrystal = true;
        Sound.slash(2);
        Effects.spawnParticles(waistX, waistY + 24, auraHex(this.wallAura), 14, 3.2, 2);
      }
    }

    // Update flying boomerangs centered around blade midpoint so visual spin == hitbox
    for (let i = this.boomerangs.length - 1; i >= 0; i--) {
      const b = this.boomerangs[i];
      if (!b) break;
      b.timer += dt;
      b.spin += (b.vx >= 0 ? 0.44 : -0.44) * dt;
      const hand = b.side === 'R' ? this.handRPos : this.handLPos;
      const sinB = Math.sin(b.spin);
      const cosB = Math.cos(b.spin);
      const bx1 = b.x + sinB * 68;
      const by1 = b.y - cosB * 68;
      const bx2 = b.x - sinB * 68;
      const by2 = b.y + cosB * 68;

      if (b.phase === 'OUT') {
        b.x += b.vx * dt;
        b.y = lerp(b.y, gy - 54, 0.16 * dt);
        if (Math.random() < 0.85 * dt) {
          Effects.spawnParticles(b.x + (Math.random() - 0.5) * 44, b.y + (Math.random() - 0.5) * 44, auraHex(b.aura), 2, 2.8, 2.0, 0.03);
        }
        if (Math.floor(b.timer) % 5 === 0) {
          Effects.addSlash(b.x, b.y, b.spin, 58, 2.4, auraHex(b.aura), false, 'ARC');
        }
        if (!b.hitOut && BossUtil.pointToSeg(player.x, player.y - 12, bx1, by1, bx2, by2) < 22) {
          b.hitOut = true;
          const kDir = b.vx >= 0 ? 1 : -1;
          applySwordHit(24, kDir, b.x, b.y, b.aura, () => {
            b.parriedOut = true;
            b.phase = 'BACK';
            b.timer = 0;
            this.addPosture!(42);
            this.flinchTimer = 10;
          });
          if (this.state === 'STAGGER' || this.state === 'DEAD' || this.state === 'PHASE_CHANGE') {
            this.updateParts();
            return;
          }
        }
        const traveled = Math.abs(b.x - b.startX);
        if (traveled >= Math.abs(b.targetX - b.startX) || b.x < 52 || b.x > WW() - 52) {
          b.phase = 'APEX';
          b.timer = 0;
          Effects.addShockwave(b.x, b.y, auraHex(b.aura), 58, 2.4);
        }
      } else if (b.phase === 'APEX') {
        if (Math.random() < 0.7 * dt) {
          Effects.spawnParticles(b.x, b.y, auraHex(b.aura), 2, 3.0, 2.0, 0.02);
        }
        if (b.timer >= 10) {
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
        if (Math.random() < 0.75 * dt) {
          Effects.spawnParticles(b.x + (Math.random() - 0.5) * 40, b.y + (Math.random() - 0.5) * 40, auraHex(b.aura), 1, 2.4, 1.8, 0.02);
        }
        if (!b.parriedOut && !b.hitBack && BossUtil.pointToSeg(player.x, player.y - 12, bx1, by1, bx2, by2) < 22) {
          b.hitBack = true;
          const kDir = b.vx >= 0 ? 1 : -1;
          applySwordHit(20, kDir, b.x, b.y, b.aura, () => {
            b.parriedOut = true;
            this.addPosture!(36);
          });
          if (this.state === 'STAGGER' || this.state === 'DEAD' || this.state === 'PHASE_CHANGE') {
            this.updateParts();
            return;
          }
        }
        if (Math.hypot(hand.x - b.x, hand.y - b.y) < 28 || b.timer > 115) {
          if (b.side === 'R') this.hasBladeR = true;
          else this.hasBladeL = true;
          Sound.slash(1);
          Effects.addShockwave(hand.x, hand.y, auraHex(b.aura), 42, 2.2);
          Effects.spawnParticles(hand.x, hand.y, auraHex(b.aura), 12, 3.2, 2.2);
          this.boomerangs.splice(i, 1);
        }
      }
    }

    // Update active laser beams
    for (let i = this.activeBeams.length - 1; i >= 0; i--) {
      const bm = this.activeBeams[i];
      if (!bm) break;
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
          if (this.state === 'STAGGER' || this.state === 'DEAD' || this.state === 'PHASE_CHANGE') {
            this.updateParts();
            return;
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
            BossUtil.recordYellowAttack();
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
      if (t < 18) {
        const e = easeOutCubic(t / 18);
        this.hoverY = lerp(this.startHoverY, 26, e);
        this.torsoTilt = lerp(this.startTilt, -0.06, e);
        this.lowerTilt = lerp(this.startLowerTilt, -0.02, e);
        this.headPitchOffset = lerp(0, -0.06, e);
        this.armAngleR = lerp(this.startArmR, 2.25, e);
        this.bladeRotR = lerp(this.startBladeR, 2.75, e);
        this.armAngleL = lerp(this.startArmL, -2.25, e);
        this.bladeRotL = lerp(this.startBladeL, -2.75, e);
        if (Math.random() < 0.9 * dt) {
          Effects.spawnParticles(this.midRPos.x + (Math.random() - 0.5) * 32, this.midRPos.y + (Math.random() - 0.5) * 32, '#ffffff', 1, 2.4, 2.0, -0.04);
          Effects.spawnParticles(this.midLPos.x + (Math.random() - 0.5) * 32, this.midLPos.y + (Math.random() - 0.5) * 32, '#ffffff', 1, 2.4, 2.0, -0.04);
        }
      } else if (t < 33) {
        if (!this.shiftDone) {
          this.shiftDone = true;
          this.shiftBladeAuras();
        }
        // Hold flared display pose so new blade colors are unmistakably visible
        this.hoverY = 26;
        this.torsoTilt = -0.06;
        this.lowerTilt = -0.02;
        this.headPitchOffset = -0.06;
        this.armAngleR = 2.25;
        this.bladeRotR = 2.75;
        this.armAngleL = -2.25;
        this.bladeRotL = -2.75;
        if (Math.random() < 0.85 * dt) {
          Effects.spawnParticles(this.midRPos.x, this.midRPos.y, auraHex(this.auraR), 2, 2.8, 2.2, -0.03);
          Effects.spawnParticles(this.midLPos.x, this.midLPos.y, auraHex(this.auraL), 2, 2.8, 2.2, -0.03);
        }
      } else {
        const e = easeInOutCubic((t - 33) / 15);
        this.hoverY = lerp(26, 0, e);
        this.torsoTilt = lerp(-0.06, 0.0, e);
        this.lowerTilt = lerp(-0.02, 0.0, e);
        this.headPitchOffset = lerp(-0.06, 0, e);
        this.armAngleR = lerp(2.25, 0.54, e);
        this.bladeRotR = lerp(2.75, 0.72, e);
        this.armAngleL = lerp(-2.25, -0.54, e);
        this.bladeRotL = lerp(-2.75, -0.72, e);
      }
      if (t >= 48) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this.hoverY = 0;
        this.lowerTilt = 0.0;
        this.headPitchOffset = 0;
      }
      this.updateParts();
      return;
    }

    if (this.state === 'RETRIEVE_SWORD') {
      const distWall = this.wallX - this.x;
      if (Math.abs(distWall) > 8) this.facing = distWall < 0 ? -1 : 1;
      const stopX = clamp(this.wallX, 90, WW() - 90);
      if (this.subPhase === 0) {
        const diff = stopX - this.x;
        this.hoverY = lerp(this.hoverY, 0, 0.16 * dt);
        if (Math.abs(diff) > 8) {
          // 1.5x faster glide speed while the lower crystal is detached
          const maxSpd = 6.6 * (this.hasLowerCrystal ? 1 : 1.5);
          const spd = Math.sign(diff) * Math.min(Math.abs(diff), maxSpd);
          this.vx = lerp(this.vx, spd, 0.24 * dt);
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          this.torsoTilt = lerp(this.torsoTilt, 0.14, 0.16 * dt);
          this.lowerTilt = lerp(this.lowerTilt, 0.08, 0.16 * dt);
          this.armAngleR = lerp(this.armAngleR, 0.92, 0.16 * dt);
          this.armAngleL = lerp(this.armAngleL, -0.92, 0.16 * dt);
          this.bladeRotR = lerp(this.bladeRotR, 1.32, 0.16 * dt);
          this.bladeRotL = lerp(this.bladeRotL, -1.32, 0.16 * dt);
        } else {
          this.vx = 0;
          this.subPhase = 1;
          this.stateTimer = 0;
          this.retrieveGrabbed = false;
          this.captureStartPose();
        }
      } else {
        const grabT = this.stateTimer;
        if (grabT < 10) {
          const e = easeOutCubic(grabT / 10);
          this.hoverY = lerp(this.startHoverY, -10, e);
          this.torsoTilt = lerp(this.startTilt, 0.0, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.0, e);
          this.armAngleR = lerp(this.startArmR, 1.18, e);
          this.armAngleL = lerp(this.startArmL, -1.18, e);
          this.bladeRotR = lerp(this.startBladeR, 1.52, e);
          this.bladeRotL = lerp(this.startBladeL, -1.52, e);
        } else {
          if (!this.retrieveGrabbed) {
            this.retrieveGrabbed = true;
            this.wallState = 'NONE';
            this.hasLowerCrystal = true;
            Sound.slash(2);
            Effects.addShockwave(this.wallX, gy - 14, auraHex(this.wallAura), 92, 3.0);
            Effects.spawnParticles(this.wallX, gy - 18, auraHex(this.wallAura), 24, 4.4, 2.4);
          }
          const e = easeOutCubic((grabT - 10) / 16);
          this.hoverY = lerp(-10, 6, Math.sin(e * Math.PI * 0.75));
          this.torsoTilt = 0.0;
          this.lowerTilt = 0.0;
          this.armAngleR = lerp(1.18, 0.54, e);
          this.armAngleL = lerp(-1.18, -0.54, e);
          this.bladeRotR = lerp(1.52, 0.72, e);
          this.bladeRotL = lerp(-1.52, -0.72, e);
          if (grabT >= 26) {
            this.hoverY = 0;
            this.torsoTilt = 0.0;
            this.lowerTilt = 0.0;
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
          const e = easeOutCubic(prog);
          this.hoverY = lerp(this.startHoverY, 16, e);
          this.torsoTilt = lerp(this.startTilt, -0.08, e);
          this.lowerTilt = lerp(this.startLowerTilt, -0.05, e);
          this.headPitchOffset = lerp(0, -0.04, e);
          if (arm === 'R') {
            this.armAngleR = lerp(this.startArmR, -2.42, e);
            this.bladeRotR = lerp(this.startBladeR, -2.85, e);
            this.armAngleL = lerp(this.startArmL, -0.78, e);
            this.bladeRotL = lerp(this.startBladeL, -1.15, e);
          } else {
            this.armAngleL = lerp(this.startArmL, -2.42, e);
            this.bladeRotL = lerp(this.startBladeL, -2.85, e);
            this.armAngleR = lerp(this.startArmR, 0.35, e);
            this.bladeRotR = lerp(this.startBladeR, 0.65, e);
          }
        } else {
          const e = easeOutCubic(Math.min(1, prog * (this.duoDelayed ? 1.65 : 1.1)));
          this.hoverY = lerp(this.startHoverY, -32, e);
          this.torsoTilt = lerp(this.startTilt, 0.36, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.6, e);
          this.headPitchOffset = lerp(0, 0.06, e);
          if (arm === 'R') {
            this.armAngleR = lerp(this.startArmR, -0.82, e);
            this.bladeRotR = lerp(this.startBladeR, -1.45, e);
            this.armAngleL = lerp(this.startArmL, -0.82, e);
            this.bladeRotL = lerp(this.startBladeL, -1.1, e);
          } else {
            this.armAngleL = lerp(this.startArmL, -0.82, e);
            this.bladeRotL = lerp(this.startBladeL, -1.45, e);
            this.armAngleR = lerp(this.startArmR, -0.62, e);
            this.bladeRotR = lerp(this.startBladeR, -0.9, e);
          }
          if (this.duoDelayed && prog > 0.35 && Math.random() < 0.75 * dt) {
            const tip = arm === 'R' ? this.tipRPos : this.tipLPos;
            const aura = arm === 'R' ? this.auraR : this.auraL;
            Effects.spawnParticles(tip.x, tip.y, auraHex(aura), 2, 2.8, 2.2);
          }
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.attackDidHit = false;
          this.slashVfxFired = false;
          this.captureStartPose();
          const gap = Math.abs(player.x - this.x);
          this.vx = this.facing * (gap > 85 ? 6.8 : 4.2);
          Sound.swordSwing();
        }
      } else if (pat === 'SWORD_WALL_DROP') {
        const e = easeOutCubic(prog);
        // Rise high first so the lower-body crystal can visibly aim down at the target before firing!
        this.hoverY = lerp(this.startHoverY, 58, e);
        this.torsoTilt = lerp(this.startTilt, -0.06, e);
        this.headPitchOffset = lerp(0, 0.08, e);
        this.armAngleR = lerp(this.startArmR, 1.62, e);
        this.bladeRotR = lerp(this.startBladeR, 1.98, e);
        this.armAngleL = lerp(this.startArmL, -1.62, e);
        this.bladeRotL = lerp(this.startBladeL, -1.98, e);
        if (t < wd * 0.48) {
          const awayDir = player.x >= this.x ? 1 : -1;
          let trackX = player.x + awayDir * 98;
          if (trackX < 150 || trackX > WW() - 150) {
            trackX = clamp(player.x - awayDir * 94, 150, WW() - 150);
          }
          if (Math.abs(trackX - player.x) < 58) {
            trackX = clamp(player.x + (player.x < WW() * 0.5 ? 92 : -92), 150, WW() - 150);
          }
          this.wallTargetX = lerp(this.wallTargetX, trackX, 0.22 * dt);
        }
        this.wallX = this.wallTargetX;
        const tiltRad = this.torsoTilt * this.facing;
        const waistX = this.x - 38 * Math.sin(tiltRad);
        const waistY = this.corePos!.y + 38 * Math.cos(tiltRad);
        const aimDx = this.wallTargetX - waistX;
        const aimDy = Math.max(24, gy - waistY);
        const desiredWorldRot = clamp(Math.atan2(-aimDx, aimDy), -1.16, 1.16);
        this.lowerAimActive = true;
        this.lowerAimAngle = lerp(this.lowerAimAngle, desiredWorldRot, Math.min(1, 0.24 * dt));
        this.lowerTilt = this.lowerAimAngle / this.facing;
        const tipX = waistX - Math.sin(this.lowerAimAngle) * 102;
        const tipY = waistY + Math.cos(this.lowerAimAngle) * 102;
        if (Math.random() < 0.85 * dt) {
          Effects.spawnParticles(tipX + (Math.random() - 0.5) * 14, tipY, '#ff3344', 1, 2.8, 2.0, -0.03);
          Effects.spawnParticles(this.wallTargetX + (Math.random() - 0.5) * 20, gy - 4, '#ff3344', 1, 2.6, 1.8, -0.06);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.captureStartPose();
          this.lowerAimActive = false;
          this.hasLowerCrystal = false;
          this.wallState = 'DROPPING';
          this.wallAura = 'RED';
          this.wallDidHit = false;
          this.wallStartX = tipX;
          this.wallStartY = tipY;
          this.wallX = this.wallStartX;
          this.wallY = this.wallStartY;
          Sound.slash(2);
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
          Effects.addShockwave(tipX, tipY, '#ff3344', 76, 2.8);
          Effects.spawnParticles(tipX, tipY, '#ff4455', 16, 4.2, 2.2);
        }
      } else if (pat === 'CLOSE_CRYSTAL_PUNISH') {
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, 54, e);
        this.torsoTilt = lerp(this.startTilt, -0.04, e);
        this.lowerTilt = lerp(this.startLowerTilt, 0.0, e);
        this.headPitchOffset = lerp(0, -0.06, e);
        this.armAngleR = lerp(this.startArmR, 1.45, e);
        this.bladeRotR = lerp(this.startBladeR, 1.85, e);
        this.armAngleL = lerp(this.startArmL, -1.45, e);
        this.bladeRotL = lerp(this.startBladeL, -1.85, e);
        if (Math.random() < 0.9 * dt) {
          Effects.spawnParticles(this.x + (Math.random() - 0.5) * 44, gy - 36 - this.hoverY * 0.6, '#ff3344', 2, 3.2, 2.2, -0.05);
          Effects.addSparkLine(this.x + (Math.random() - 0.5) * 56, gy - 2, -Math.PI / 2 + (Math.random() - 0.5) * 0.6, 18 + Math.random() * 14, '#ff4455');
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
        this.hoverY = lerp(this.startHoverY, -26, e);
        this.torsoTilt = lerp(this.startTilt, 0.36, e);
        this.lowerTilt = lerp(this.startLowerTilt, 0.56, e);
        this.headPitchOffset = lerp(0, 0.08, e);
        this.dragActive = true;
        if (this.dragArm === 'R') {
          this.armAngleR = lerp(this.startArmR, -0.62, e);
          this.armAngleL = lerp(this.startArmL, 0.65, e);
          this.bladeRotL = lerp(this.startBladeL, 0.92, e);
        } else {
          this.armAngleL = lerp(this.startArmL, -0.62, e);
          this.armAngleR = lerp(this.startArmR, 0.65, e);
          this.bladeRotR = lerp(this.startBladeR, 0.92, e);
        }
        const tip = this.dragArm === 'R' ? this.tipRPos : this.tipLPos;
        const aura = this.dragArm === 'R' ? this.auraR : this.auraL;
        if (Math.random() < 0.85 * dt) {
          Effects.spawnParticles(tip.x, gy - 2, auraHex(aura), 2, 3.2, 2.2);
          Effects.addSparkLine(tip.x, gy - 2, this.facing < 0 ? -0.3 : Math.PI + 0.3, 18, auraHex(aura));
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.subPhase = 0;
          this.attackDidHit = false;
          this.slashVfxFired = false;
          this.facing = player.x < this.x ? -1 : 1;
          this.captureStartPose();
          Sound.dash();
        }
      } else if (pat === 'TWIN_BOOMERANG') {
        // Sequential windup: 1st sword (R) only!
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, 8, e);
        this.torsoTilt = lerp(this.startTilt, -0.14, e);
        this.lowerTilt = lerp(this.startLowerTilt, -0.05, e);
        this.headPitchOffset = lerp(0, -0.06, e);
        this.armAngleR = lerp(this.startArmR, -2.02, e);
        this.bladeRotR = lerp(this.startBladeR, -2.38, e);
        this.armAngleL = lerp(this.startArmL, -0.68, e);
        this.bladeRotL = lerp(this.startBladeL, -0.95, e);
        if (t < wd * 0.5) {
          this.boomLockDir = player.x < this.x ? -1 : 1;
          this.facing = this.boomLockDir;
          const rng = clamp(Math.abs(player.x - this.x) + 95, 235, 360);
          this.boomTargetX = clamp(this.x + this.boomLockDir * rng, 60, WW() - 60);
        }
        if (Math.random() < 0.85 * dt) {
          Effects.spawnParticles(this.midRPos.x, this.midRPos.y, auraHex(this.auraR), 1, 2.8, 1.8);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.subPhase = 0;
          this.boomThrowStage = 1;
          this.captureStartPose();
        }
      } else if (pat === 'REPULSE_BACKSTEP') {
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, 4, e);
        this.torsoTilt = lerp(this.startTilt, -0.14, e);
        this.lowerTilt = lerp(this.startLowerTilt, -0.06, e);
        this.armAngleR = lerp(this.startArmR, -0.25, e);
        this.bladeRotR = lerp(this.startBladeR, 0.35, e);
        this.armAngleL = lerp(this.startArmL, 0.25, e);
        this.bladeRotL = lerp(this.startBladeL, -0.35, e);
        if (Math.random() < 0.9 * dt) {
          const ang = Math.random() * Math.PI * 2;
          Effects.spawnParticles(
            this.corePos!.x + Math.cos(ang) * 28,
            this.corePos!.y + Math.sin(ang) * 28,
            '#88f6ff',
            1,
            2.2,
            1.8
          );
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.subPhase = 0;
          this.repulseWaveActive = true;
          this.repulseWaveRadius = 18;
          this.captureStartPose();
          Sound.magicCast();
          Sound.dash();
          Effects.shakeMag = Math.max(Effects.shakeMag, 6.0);
          Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#88f6ff', 210, 3.6);
          Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffffff', 125, 2.4);
          Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#88f6ff', 22, 5.2, 2.4);
        }
      } else if (pat === 'EYE_FUNNEL_BEAMS') {
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, 22, e);
        this.torsoTilt = lerp(this.startTilt, -0.1, e);
        this.headPitchOffset = lerp(0, 0.1, e);
        this.armAngleR = lerp(this.startArmR, 1.05, e);
        this.armAngleL = lerp(this.startArmL, -1.05, e);
        this.bladeRotR = lerp(this.startBladeR, 1.35, e);
        this.bladeRotL = lerp(this.startBladeL, -1.35, e);
        if (t < wd * 0.64) {
          this.beamTargetX = lerp(this.beamTargetX, player.x, 0.24);
          this.beamTargetY = lerp(this.beamTargetY, player.y - 12, 0.24);
        } else {
          this.beamAimLocked = true;
        }
        if (Math.random() < 0.85 * dt) {
          Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#ff4455', 2, 3.2, 2.2);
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
        if (t < 15) {
          const e = easeOutCubic(t / 15);
          this.hoverY = lerp(this.startHoverY, 48, e);
          this.torsoTilt = lerp(this.startTilt, -0.16, e);
          this.armAngleR = lerp(this.startArmR, 2.0, e);
          this.armAngleL = lerp(this.startArmL, -2.0, e);
          this.bladeRotR = lerp(this.startBladeR, 2.3, e);
          this.bladeRotL = lerp(this.startBladeL, -2.3, e);
        } else if (t < 24) {
          const e = easeOutCubic((t - 15) / 9);
          this.hoverY = lerp(48, -28, e);
          this.torsoTilt = lerp(-0.16, 0.14, e);
          this.headPitchOffset = lerp(0, -0.12, e);
          this.armAngleR = lerp(2.0, 1.05, e);
          this.armAngleL = lerp(-2.0, -1.05, e);
          this.bladeRotR = lerp(2.3, 0.9, e);
          this.bladeRotL = lerp(-2.3, -0.9, e);
        } else {
          if (!this.dischargeStabbed) {
            this.dischargeStabbed = true;
            Sound.bossSlam();
            Effects.shakeMag = 7.5;
            Effects.addShockwave(this.x, gy - 4, '#66eeff', 260, 3.5);
            Effects.addShockwave(this.x, gy - 4, '#ff3344', 180, 3);
            this.spawnGroundDestruction(this.x, '#ff3344');
          }
          this.hoverY = -28 + Math.sin(t * 1.4) * 1.5;
          this.torsoTilt = 0.14;
          if (Math.random() < 1.2 * dt) {
            const rx = Math.random() * WW();
            Effects.spawnParticles(rx, gy - 4, prog > 0.65 ? '#ff3344' : '#66eeff', 3, 4.2, 2.4, -0.08);
            Effects.addSparkLine(rx, gy - 2, -Math.PI / 2 + (Math.random() - 0.5) * 0.4, 24 + Math.random() * 24, prog > 0.65 ? '#ff5566' : '#88f4ff');
          }
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.attackDidHit = false;
          this.captureStartPose();
          Sound.bossSlam();
          Sound.ultimate(false);
          Effects.shakeMag = 12;
          Effects.triggerImpactFrame(3);
          Effects.triggerZoom(1.08, 18);
          Effects.triggerFlash(0.45, '#ff3355');
          Effects.addShockwave(this.x, gy - 6, '#ff3344', 320, 4.5);
          Effects.addShockwave(this.x, gy - 6, '#99f6ff', 220, 3.5);
          for (let px = 32; px < WW(); px += 46) {
            const mh = 110 + Math.random() * 58;
            this.crystalPillars.push({
              x: px + (Math.random() - 0.5) * 14,
              w: 18 + Math.random() * 14,
              h: mh,
              maxH: mh,
              color: px % 2 === 0 ? '#ff3344' : '#66eeff',
              life: 0,
              maxLife: 28,
            });
            if (px % 92 < 50) {
              Effects.addShockwave(px, gy - 6, '#ff3344', 96, 3.0);
              Effects.addSparkLine(px, gy - 4, -Math.PI / 2, 70 + Math.random() * 45, '#ffffff');
            }
            Effects.spawnParticles(px, gy - 16, '#ff5566', 7, 5.4, 2.8);
          }
        }
      } else if (pat === 'P2_SERAPH_JUDGMENT') {
        // Reworked Act 1 preparation: soar aloft spreading crystal wings with radiant golden halo
        const e = easeOutCubic(prog);
        this.hoverY = lerp(this.startHoverY, 44, e);
        this.torsoTilt = lerp(this.startTilt, -0.1, e);
        this.lowerTilt = lerp(this.startLowerTilt, -0.04, e);
        this.headPitchOffset = lerp(0, -0.08, e);
        this.armAngleR = lerp(this.startArmR, 2.05, e);
        this.bladeRotR = lerp(this.startBladeR, 2.45, e);
        this.armAngleL = lerp(this.startArmL, -2.05, e);
        this.bladeRotL = lerp(this.startBladeL, -2.45, e);
        if (Math.random() < 0.9 * dt) {
          Effects.spawnParticles(this.corePos!.x + (Math.random() - 0.5) * 60, this.corePos!.y + (Math.random() - 0.5) * 44, '#ffe078', 2, 3.2, 2.2, -0.04);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.subPhase = 0;
          this.p2UltFunnelStep = 0;
          this.p2UltFunnelTimer = 0;
          const live = [0, 1, 2, 3].filter((i) => this.funnels[i] && this.funnels[i].downTimer <= 0);
          this.p2UltFunnelIndices = live.slice(0, 2);
          this.attackDidHit = false;
          this.slashVfxFired = false;
          this.captureStartPose();
          Sound.magicCast();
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
          // Deep waist crouch forward while legs sweep backward -> blade sweeps ground-parallel right underneath & forward!
          this.hoverY = lerp(this.startHoverY, -34, e);
          this.torsoTilt = lerp(this.startTilt, 0.38, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.62, e);
          this.headPitchOffset = lerp(-0.04, 0.08, e);
          if (arm === 'R') {
            this.armAngleR = lerp(-2.42, -5.92, e);
            this.bladeRotR = lerp(-2.85, -5.82, e);
          } else {
            this.armAngleL = lerp(-2.42, -5.92, e);
            this.bladeRotL = lerp(-2.85, -5.82, e);
          }
        } else {
          // Stay crouched low -> reverse horizontal cleave passing straight under boss up to ground-parallel forward
          this.hoverY = lerp(this.startHoverY, -24, e);
          this.torsoTilt = lerp(this.startTilt, 0.24, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.44, e);
          this.headPitchOffset = lerp(0.08, -0.02, e);
          if (arm === 'R') {
            this.armAngleR = lerp(-0.82, 1.48, e);
            this.bladeRotR = lerp(-1.45, 1.54, e);
          } else {
            this.armAngleL = lerp(-0.82, 1.48, e);
            this.bladeRotL = lerp(-1.45, 1.54, e);
          }
        }

        this.updateParts();
        if (t < 11) {
          this.pushRibbon(arm, auraHex(aura));
        }
        if (!this.slashVfxFired && t >= 3.0) {
          this.slashVfxFired = true;
          if (aura === 'YELLOW') BossUtil.recordYellowAttack();
          const col = auraHex(aura);
          const ang = this.subPhase === 0 ? (dir > 0 ? 0.24 : Math.PI - 0.24) : dir > 0 ? -0.08 : Math.PI + 0.08;
          Effects.addSlash(this.x + dir * 20, gy - 44, ang, 162, 2.35, col, true, 'CRESCENT', 22);
          Effects.addShockwave(this.x + dir * 68, gy - 10, col, 72, 2.4);
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.8);
          for (let i = 0; i < 6; i++) {
            const tip = arm === 'R' ? this.tipRPos : this.tipLPos;
            Effects.addSparkLine(tip.x, Math.min(gy - 4, tip.y), ang + (Math.random() - 0.5) * 0.9, 24 + Math.random() * 20, col);
          }
        }

        const winStart = this.subPhase === 0 ? 3 : 2;
        const winEnd = this.subPhase === 0 ? 10 : 9;
        if (t >= winStart && t <= winEnd && !this.attackDidHit) {
          const shoulder = arm === 'R' ? this.shoulderRPos : this.shoulderLPos;
          const hand = arm === 'R' ? this.handRPos : this.handLPos;
          const tip = arm === 'R' ? this.tipRPos : this.tipLPos;
          const dBlade = BossUtil.pointToSeg(player.x, player.y - 12, hand.x, hand.y, tip.x, tip.y);
          const dArm = BossUtil.pointToSeg(player.x, player.y - 12, shoulder.x, shoulder.y, tip.x, tip.y);
          const underChestSweep = Math.abs(player.x - (this.x + dir * 18)) <= 64 && player.y >= gy - 68 && t >= 4;
          if (dBlade < 28 || dArm < 24 || underChestSweep) {
            this.attackDidHit = true;
            const dmg = this.subPhase === 0 ? 24 : 28;
            applySwordHit(dmg, dir, tip.x, Math.min(gy - 12, tip.y), aura);
            Effects.triggerHitStop(4, 4.5);
          }
        }

        if (t >= 14) {
          const canChainSecond = this.subPhase === 0 && this.hasBladeR && this.hasBladeL;
          if (canChainSecond) {
            this.subPhase = 1;
            this.state = 'WINDUP';
            this.stateTimer = 0;
            this.facing = player.x < this.x ? -1 : 1;
            this.captureStartPose();
            this.duoDelayed = Math.random() < 0.28;
            this.windupDur = this.duoDelayed ? (p2 ? 34 : 38) : p2 ? 19 : 23;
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
        this.hoverY = lerp(this.startHoverY, 12, throwE);
        this.torsoTilt = lerp(this.startTilt, 0.14, throwE);
        this.lowerTilt = lerp(this.startLowerTilt, 0.16, throwE);
        this.armAngleR = lerp(1.62, 0.86, throwE);
        this.bladeRotR = lerp(1.98, 1.18, throwE);
        this.armAngleL = lerp(-1.62, -0.86, throwE);
        this.bladeRotL = lerp(-1.98, -1.18, throwE);
        // Straight diagonal projectile from crystal tip directly to target impact point
        this.wallX = lerp(this.wallStartX, this.wallTargetX, prog);
        this.wallY = lerp(this.wallStartY, gy, prog);

        if (!this.wallDidHit && prog >= 0.45) {
          const dWall = BossUtil.pointToSeg(player.x, player.y - 12, this.wallX, this.wallY - 88, this.wallX, this.wallY);
          if (dWall < 24) {
            this.wallDidHit = true;
            const kDir = player.x < this.wallX ? -1 : 1;
            // Always RED (unblockable / unparryable)
            applySwordHit(30, kDir, this.wallX, Math.min(gy - 16, this.wallY - 24), 'RED');
          }
        }

        if (t >= dropDur) {
          this.wallState = 'PLANTED';
          this.wallX = this.wallTargetX;
          this.wallY = gy;
          this.wallTimer = 600;
          Sound.bossSlam();
          Effects.shakeMag = 9.0;
          Effects.triggerHitStop(4, 6);
          this.spawnGroundDestruction(this.wallX, '#ff3344');
          Effects.addShockwave(this.wallX, gy - 6, '#ff3344', 132, 3.4);
          Effects.addShockwave(this.wallX, gy - 6, '#ffffff', 74, 2);
          Effects.spawnHeavyImpact(this.wallX, gy - 6, 1, '#ff3344');
          for (const off of [-34, -18, 18, 34]) {
            this.crystalPillars.push({
              x: this.wallX + off,
              w: 14,
              h: 50,
              maxH: 50,
              color: '#ff3344',
              life: 0,
              maxLife: 20,
            });
          }
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'CLOSE_CRYSTAL_PUNISH') {
        if (t < 5) {
          const e = easeOutCubic(t / 5);
          this.hoverY = lerp(this.startHoverY, -40, e);
          this.torsoTilt = lerp(this.startTilt, 0.08, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.02, e);
          this.armAngleR = lerp(this.startArmR, 1.58, e);
          this.bladeRotR = lerp(this.startBladeR, 1.9, e);
          this.armAngleL = lerp(this.startArmL, -1.58, e);
          this.bladeRotL = lerp(this.startBladeL, -1.9, e);
        } else {
          if (!this.crystalSlamDone) {
            this.crystalSlamDone = true;
            Sound.bossSlam();
            Effects.shakeMag = 10.5;
            Effects.triggerHitStop(6, 7);
            Effects.triggerImpactFrame(2);
            Effects.triggerZoom(1.07, 14);
            Effects.triggerFlash(0.26, '#ff3344');
            this.spawnGroundDestruction(this.x, '#ff3344');
            Effects.addShockwave(this.x, gy - 6, '#ff3344', 165, 4.0);
            Effects.addShockwave(this.x, gy - 6, '#99f6ff', 105, 3.0);
            Effects.spawnHeavyImpact(this.x, gy - 6, 1, '#ff4455');
            for (const off of [-84, -60, -34, -14, 14, 34, 60, 84]) {
              const mh = 86 - Math.abs(off) * 0.45 + Math.random() * 20;
              this.crystalPillars.push({
                x: this.x + off,
                w: 18,
                h: mh,
                maxH: mh,
                color: Math.abs(off) < 40 ? '#ff3344' : '#ff6677',
                life: 0,
                maxLife: 22,
              });
            }
          }
          this.hoverY = -40 + Math.sin(t * 1.2) * 1.2;
          if (!this.attackDidHit && t >= 5 && t <= 11) {
            if (Math.abs(player.x - this.x) <= 92 && player.y >= gy - 76) {
              this.attackDidHit = true;
              const kDir = player.x < this.x ? -1 : 1;
              player.receiveAttack(32, kDir, this.x, gy - 18, false, this, null, {
                knockSpeedX: 7.8,
                knockSpeedY: -4.4,
              });
            }
          }
        }
        if (t >= 18) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'DASH_DRAG_SLASH') {
        const aura = this.dragArm === 'R' ? this.auraR : this.auraL;
        const col = auraHex(aura);
        if (this.subPhase === 0) {
          this.dragActive = true;
          this.hoverY = -26;
          this.torsoTilt = 0.36;
          this.lowerTilt = 0.56;
          const dashSpd = p2 ? 16.0 : 13.8;
          this.vx = dir * dashSpd;
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          const tip = this.dragArm === 'R' ? this.tipRPos : this.tipLPos;
          if (Math.random() < 1.6 * dt) {
            const sparkAng = dir < 0 ? -0.12 - Math.random() * 0.65 : Math.PI + 0.12 + Math.random() * 0.65;
            Effects.addSparkLine(tip.x, gy - 2, sparkAng, 28 + Math.random() * 30, col);
            Effects.addSparkLine(this.x - dir * 24, this.corePos!.y + (Math.random() - 0.5) * 76, dir < 0 ? 0 : Math.PI, 36 + Math.random() * 28, '#99f6ff');
            Effects.spawnParticles(tip.x, gy - 2, '#ffffff', 3, 4.8, 2.2, 0.08);
            Effects.spawnParticles(tip.x, gy - 1, col, 3, 4.0, 2.4, 0.07);
          }
          const distAhead = (player.x - this.x) * dir;
          const hitEdge = (dir < 0 && this.x <= 84) || (dir > 0 && this.x >= WW() - 84);
          // Keep dashing until Hit 1 cleanly reaches the player (no short fixed-distance cutoff!)
          if ((t >= 2 && distAhead <= 132) || distAhead < -10 || hitEdge || t >= 115) {
            this.subPhase = 1;
            this.stateTimer = 0;
            this.dragActive = false;
            this.attackDidHit = false;
            this.slashVfxFired = false;
            this.captureStartPose();
            Sound.swordSwing();
          }
        } else if (this.subPhase === 1) {
          // Stay low and brake sharply so Hit 1 cleanly sweeps through stationary close/mid players!
          const e = easeOutCubic(clamp(t / 9, 0, 1));
          this.vx *= Math.pow(0.68, dt);
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          this.hoverY = lerp(this.startHoverY, -8, e);
          this.torsoTilt = lerp(this.startTilt, 0.14, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.22, e);
          this.headPitchOffset = lerp(0.08, 0.0, e);
          if (this.dragArm === 'R') {
            this.armAngleR = lerp(this.startArmR, 1.65, e);
            this.bladeRotR = lerp(this.startBladeR, 1.82, e);
          } else {
            this.armAngleL = lerp(this.startArmL, 1.65, e);
            this.bladeRotL = lerp(this.startBladeL, 1.82, e);
          }
          this.updateParts();
          if (t < 11) {
            this.pushRibbon(this.dragArm, col);
          }
          if (!this.slashVfxFired && t >= 2.2) {
            this.slashVfxFired = true;
            if (aura === 'YELLOW') BossUtil.recordYellowAttack();
            const ang = dir > 0 ? -0.18 : Math.PI + 0.18;
            Effects.addSlash(this.x + dir * 32, gy - 46, ang, 166, 2.35, col, true, 'CRESCENT', 24);
            Effects.addShockwave(this.x + dir * 68, gy - 10, col, 86, 2.8);
            Effects.shakeMag = Math.max(Effects.shakeMag, 6.5);
            Effects.spawnHeavyImpact(this.x + dir * 74, gy - 12, dir, col);
          }
          if (t >= 1 && t <= 9 && !this.attackDidHit) {
            const shoulder = this.dragArm === 'R' ? this.shoulderRPos : this.shoulderLPos;
            const hand = this.dragArm === 'R' ? this.handRPos : this.handLPos;
            const tip = this.dragArm === 'R' ? this.tipRPos : this.tipLPos;
            const dBlade = BossUtil.pointToSeg(player.x, player.y - 12, hand.x, hand.y, tip.x, tip.y);
            const dArm = BossUtil.pointToSeg(player.x, player.y - 12, shoulder.x, shoulder.y, tip.x, tip.y);
            if (dBlade < 34 || dArm < 28) {
              this.attackDidHit = true;
              applySwordHit(28, dir, tip.x, Math.min(gy - 12, tip.y), aura);
              Effects.triggerHitStop(5, 6);
            }
          }
          if (t >= 13) {
            const followHasBlade = this.dragFollowArm === 'R' ? this.hasBladeR : this.hasBladeL;
            if (followHasBlade) {
              this.subPhase = 2;
              this.stateTimer = 0;
              this.facing = player.x < this.x ? -1 : 1;
              this.dashPlungeX = clamp(player.x, 76, WW() - 76);
              this.captureStartPose();
              const fAura = this.dragFollowArm === 'R' ? this.auraR : this.auraL;
              Sound.bossWarn(fAura !== 'YELLOW');
            } else {
              this.state = 'RECOVER';
              this.stateTimer = 0;
              this.captureStartPose();
            }
          }
          return;
        } else if (this.subPhase === 2) {
          // Rise and aim the OTHER greatsword DEAD VERTICAL pointing straight down over the player!
          const windDur = p2 ? 17 : 20;
          const e = easeOutCubic(clamp(t / windDur, 0, 1));
          const aimArmAngle = this.dragFollowArm === 'R' ? 1.75 : 1.65;
          if (t < 10) {
            this.facing = player.x < this.x ? -1 : 1;
            this.dashPlungeX = lerp(this.dashPlungeX, clamp(player.x, 76, WW() - 76), 0.28 * dt);
          }
          this.hoverY = lerp(this.startHoverY, 28 + this.lowerDropOffset, e);
          this.torsoTilt = lerp(this.startTilt, 0.0, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.0, e);
          this.headPitchOffset = lerp(0, 0.06, e);
          if (this.dragFollowArm === 'R') {
            this.armAngleR = lerp(this.startArmR, aimArmAngle, e);
            this.bladeRotR = lerp(this.startBladeR, 0.0, e);
            this.armAngleL = lerp(this.startArmL, -0.88, e);
            this.bladeRotL = lerp(this.startBladeL, -1.25, e);
          } else {
            this.armAngleL = lerp(this.startArmL, aimArmAngle, e);
            this.bladeRotL = lerp(this.startBladeL, 0.0, e);
            this.armAngleR = lerp(this.startArmR, 0.88, e);
            this.bladeRotR = lerp(this.startBladeR, 1.25, e);
          }
          const curArmAng = this.dragFollowArm === 'R' ? this.armAngleR : this.armAngleL;
          const followOffX =
            this.dragFollowArm === 'R'
              ? this.facing * (42 + Math.sin(curArmAng) * 64)
              : this.facing * (-42 + Math.sin(curArmAng) * 64);
          this.x = lerp(this.x, clamp(this.dashPlungeX - followOffX, 76, WW() - 76), 0.26 * dt);
          const fAura = this.dragFollowArm === 'R' ? this.auraR : this.auraL;
          if (Math.random() < 0.85 * dt) {
            const tip = this.dragFollowArm === 'R' ? this.tipRPos : this.tipLPos;
            Effects.spawnParticles(tip.x, tip.y, auraHex(fAura), 2, 3.0, 2.0);
          }
          if (t >= windDur) {
            this.subPhase = 3;
            this.stateTimer = 0;
            this.attackDidHit = false;
            this.slashVfxFired = false;
            this.captureStartPose();
            Sound.swordSwing();
          }
        } else {
          // 2nd Hit: High-speed Vertical Diving Sword Plunge straight into the stone floor!
          const followAura = this.dragFollowArm === 'R' ? this.auraR : this.auraL;
          const followCol = auraHex(followAura);
          const plungeE = easeOutCubic(clamp(t / 5.5, 0, 1));
          const plungeArmEnd = this.dragFollowArm === 'R' ? 0.26 : 0.85;
          this.hoverY = lerp(this.startHoverY, -36 + this.lowerDropOffset, plungeE);
          this.torsoTilt = lerp(this.startTilt, 0.14, plungeE);
          this.lowerTilt = lerp(this.startLowerTilt, 0.08, plungeE);
          this.headPitchOffset = lerp(0.06, 0.12, plungeE);
          if (this.dragFollowArm === 'R') {
            this.armAngleR = lerp(this.startArmR, plungeArmEnd, plungeE);
            this.bladeRotR = 0.0;
            this.armAngleL = lerp(this.startArmL, -1.15, plungeE);
          } else {
            this.armAngleL = lerp(this.startArmL, plungeArmEnd, plungeE);
            this.bladeRotL = 0.0;
            this.armAngleR = lerp(this.startArmR, 1.15, plungeE);
          }
          const curArmAng = this.dragFollowArm === 'R' ? this.armAngleR : this.armAngleL;
          const followOffX =
            this.dragFollowArm === 'R'
              ? dir * (42 + Math.sin(curArmAng) * 64)
              : dir * (-42 + Math.sin(curArmAng) * 64);
          this.x = clamp(this.dashPlungeX - followOffX, 76, WW() - 76);
          this.updateParts();
          if (t < 8) {
            this.pushRibbon(this.dragFollowArm, followCol);
          }
          if (!this.slashVfxFired && t >= 5.0) {
            this.slashVfxFired = true;
            if (followAura === 'YELLOW') BossUtil.recordYellowAttack();
            Sound.bossSlam();
            Effects.shakeMag = Math.max(Effects.shakeMag, 9.5);
            Effects.triggerHitStop(5, 7);
            Effects.triggerZoom(1.06, 14);
            const impX = clamp(this.dashPlungeX, 36, WW() - 36);
            this.spawnGroundDestruction(impX, followCol);
            Effects.addShockwave(impX, gy - 4, followCol, 138, 3.4);
            Effects.addShockwave(impX, gy - 4, '#ffffff', 74, 2.2);
            Effects.spawnHeavyImpact(impX, gy - 8, dir, followCol);
            Effects.addSparkLine(impX, gy - 6, -Math.PI / 2, 74, '#ffffff');
            for (const off of [-44, -22, 22, 44]) {
              const mh = 64 - Math.abs(off) * 0.45 + Math.random() * 14;
              this.crystalPillars.push({
                x: impX + off,
                w: 15,
                h: mh,
                maxH: mh,
                color: followCol,
                life: 0,
                maxLife: 20,
              });
            }
          }
          if (t >= 1.5 && t <= 9 && !this.attackDidHit) {
            const hand = this.dragFollowArm === 'R' ? this.handRPos : this.handLPos;
            const tip = this.dragFollowArm === 'R' ? this.tipRPos : this.tipLPos;
            const dBlade = BossUtil.pointToSeg(player.x, player.y - 12, hand.x, hand.y, tip.x, Math.min(gy, tip.y));
            const groundShockHit = t >= 4.5 && Math.abs(player.x - this.dashPlungeX) <= 72 && player.y >= gy - 68;
            if (dBlade < 32 || groundShockHit) {
              this.attackDidHit = true;
              const kDir = player.x < this.dashPlungeX ? -1 : 1;
              applySwordHit(34, kDir, this.dashPlungeX, gy - 14, followAura);
              Effects.triggerHitStop(6, 7);
            }
          }
          if (t >= 16) {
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
          const bDir = this.boomLockDir;
          const targetX = this.boomTargetX;
          this.boomerangs.push({
            side,
            aura,
            x: hand.x,
            y: hand.y,
            vx: bDir * (p2 ? 9.2 : 8.2),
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
          if (aura === 'YELLOW') BossUtil.recordYellowAttack();
          Sound.slash(2);
          Effects.addShockwave(hand.x, hand.y, auraHex(aura), 56, 2.4);
          Effects.spawnParticles(hand.x, hand.y, auraHex(aura), 16, 4.0, 2.4);
        };

        if (this.subPhase === 0) {
          // 1st throw (R blade release)
          const e = easeOutCubic(clamp(t / 7, 0, 1));
          this.torsoTilt = lerp(-0.14, 0.24, e);
          this.armAngleR = lerp(-2.02, 1.5, e);
          this.bladeRotR = lerp(-2.38, 1.85, e);
          this.armAngleL = lerp(-0.68, -0.82, e);
          this.bladeRotL = lerp(-0.95, -1.1, e);
          if (t >= 3 && this.hasBladeR) {
            spawnBoom('R');
          }
          if (t >= 14) {
            this.subPhase = 1;
            this.stateTimer = 0;
            this.boomThrowStage = 2;
            this.boomLockDir = player.x < this.x ? -1 : 1;
            this.facing = this.boomLockDir;
            const rng = clamp(Math.abs(player.x - this.x) + 95, 235, 360);
            this.boomTargetX = clamp(this.x + this.boomLockDir * rng, 60, WW() - 60);
            this.captureStartPose();
            Sound.bossWarn(this.auraL !== 'YELLOW');
          }
        } else if (this.subPhase === 1) {
          // 2nd sword (L) distinct windup telegraph beat -> throw!
          const windL = p2 ? 18 : 22;
          if (t < windL) {
            const e = easeOutCubic(clamp(t / windL, 0, 1));
            this.torsoTilt = lerp(this.startTilt, -0.14, e);
            this.armAngleL = lerp(this.startArmL, -2.02, e);
            this.bladeRotL = lerp(this.startBladeL, -2.38, e);
            this.armAngleR = lerp(this.startArmR, 0.55, e);
            if (t < windL * 0.45) {
              this.boomLockDir = player.x < this.x ? -1 : 1;
              this.facing = this.boomLockDir;
              const rng = clamp(Math.abs(player.x - this.x) + 95, 235, 360);
              this.boomTargetX = clamp(this.x + this.boomLockDir * rng, 60, WW() - 60);
            }
            if (Math.random() < 0.85 * dt) {
              Effects.spawnParticles(this.midLPos.x, this.midLPos.y, auraHex(this.auraL), 1, 2.8, 1.8);
            }
          } else {
            const e = easeOutCubic(clamp((t - windL) / 7, 0, 1));
            this.torsoTilt = lerp(-0.14, 0.28, e);
            this.armAngleL = lerp(-2.02, 1.5, e);
            this.bladeRotL = lerp(-2.38, 1.85, e);
            if (t >= windL + 3 && this.hasBladeL) {
              spawnBoom('L');
            }
            if (t >= windL + 12) {
              this.subPhase = 2;
              this.stateTimer = 0;
              this.boomThrowStage = 3;
            }
          }
        } else {
          // Wait cleanly in poised control stance until both boomerangs return!
          this.torsoTilt = lerp(this.torsoTilt, 0.08, 0.14 * dt);
          this.armAngleR = lerp(this.armAngleR, 0.85, 0.16 * dt);
          this.armAngleL = lerp(this.armAngleL, -0.85, 0.16 * dt);
          if (this.boomerangs.length === 0 || t >= 120) {
            this.hasBladeR = true;
            this.hasBladeL = true;
            this.boomerangs.length = 0;
            this.boomThrowStage = 0;
            this.state = 'RECOVER';
            this.stateTimer = 0;
            this.captureStartPose();
          }
        }
      } else if (pat === 'REPULSE_BACKSTEP') {
        const backDur = 20;
        const p = clamp(t / backDur, 0, 1);
        const waveE = easeOutCubic(p);
        this.repulseWaveRadius = 18 + waveE * 195;

        // Smoothly push close/under-boss players outward away from the core shockwave
        const distPlayer = player.x - this.x;
        const absDist = Math.abs(distPlayer);
        if (p < 0.72 && absDist < 175 && player.applyExternalForce) {
          const pushDir = absDist < 4 ? -this.repulseDir : distPlayer >= 0 ? 1 : -1;
          const pushForce = (1 - p / 0.72) * 10.5 * dt;
          player.applyExternalForce(pushDir * pushForce, 0);
        }

        // Stylish flat low-hover backward glide — no jump hop!
        const backSpd = (1 - p * 0.46) * 18.2;
        this.vx = this.repulseDir * backSpd;
        this.x = clamp(this.x + this.vx * dt, 86, WW() - 86);
        this.hoverY = lerp(this.hoverY, 6, 0.24 * dt);
        this.torsoTilt = lerp(this.torsoTilt, -0.34, 0.24 * dt);
        this.lowerTilt = lerp(this.lowerTilt, -0.44, 0.22 * dt);
        this.headPitchOffset = lerp(this.headPitchOffset, -0.06, 0.18 * dt);
        this.armAngleR = lerp(this.armAngleR, 1.56, 0.22 * dt);
        this.bladeRotR = lerp(this.bladeRotR, 1.98, 0.22 * dt);
        this.armAngleL = lerp(this.armAngleL, -1.56, 0.22 * dt);
        this.bladeRotL = lerp(this.bladeRotL, -1.98, 0.22 * dt);

        if (Math.random() < 1.3 * dt) {
          const streakAng = this.repulseDir > 0 ? Math.PI : 0;
          Effects.addSparkLine(
            this.x - this.repulseDir * 12,
            this.corePos!.y + (Math.random() - 0.5) * 90,
            streakAng,
            34 + Math.random() * 26,
            '#88f6ff'
          );
          Effects.spawnParticles(this.x - this.repulseDir * 18, this.corePos!.y + (Math.random() - 0.5) * 58, '#c8fbff', 1, 2.4, 1.5);
        }
        if (t >= backDur) {
          this.repulseWaveActive = false;
          this.vx = 0;
          this.facing = player.x < this.x ? -1 : 1;
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'EYE_FUNNEL_BEAMS') {
        if (!this.beamFiredEye) {
          this.beamFiredEye = true;
          this.headPitchOffset = -0.16;
          this.torsoTilt = -0.16;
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
            maxLife: 20,
            width: 28,
            dmg: 30,
            didHit: false,
            isFunnelBeam: false,
            funnelIdx: -1,
          });
          Sound.magicCast();
          Sound.bossSlam();
          Effects.shakeMag = 7.5;
          Effects.triggerFlash(0.22, '#ff3344');
          const groundT = (gy - this.headPos!.y) / Math.max(0.08, Math.sin(ang));
          const groundHitX = clamp(this.headPos!.x + Math.cos(ang) * groundT, 24, WW() - 24);
          this.spawnGroundDestruction(groundHitX, '#ff3344');
          Effects.addShockwave(this.headPos!.x, this.headPos!.y, '#ff4455', 68, 2.5);
          Effects.addShockwave(groundHitX, gy - 4, '#ff3344', 110, 3.2);
          Effects.spawnHeavyImpact(groundHitX, gy - 4, 1, '#ff4455');
        }

        // Spaced to finish player's 26f post-hit invincibility right before next funnel beam lands!
        this.beamFunnelTimer += dt;
        const stepInterval = p2 ? 27 : 29;
        if (this.beamFunnelStep < 4 && this.beamFunnelTimer >= 12 + this.beamFunnelStep * stepInterval) {
          const idx = this.beamFunnelStep;
          this.beamFunnelStep++;
          const fl = this.beamFunnelLock[idx];
          if (fl && this.funnels[idx] && this.funnels[idx].downTimer <= 0) {
            fl.active = true;
            fl.timer = 0;
            fl.tx = player.x;
            fl.ty = player.y - 12;
            fl.locked = false;
            this.funnels[idx].flash = 10;
          }
        }

        for (let idx = 0; idx < 4; idx++) {
          const fl = this.beamFunnelLock[idx];
          const f = this.funnels[idx];
          if (!fl || !fl.active || !f) continue;
          fl.timer += dt;
          if (fl.timer < 8) {
            fl.tx = lerp(fl.tx, player.x, 0.28);
            fl.ty = lerp(fl.ty, player.y - 12, 0.28);
          } else {
            fl.locked = true;
          }
          if (fl.timer >= 16) {
            fl.active = false;
            const ang = Math.atan2(fl.ty - f.y, fl.tx - f.x);
            this.activeBeams.push({
              x1: f.x,
              y1: f.y,
              x2: f.x + Math.cos(ang) * 760,
              y2: f.y + Math.sin(ang) * 760,
              tone: 'YELLOW',
              life: 0,
              maxLife: 13,
              width: 14,
              dmg: 16,
              didHit: false,
              isFunnelBeam: true,
              funnelIdx: idx,
            });
            BossUtil.recordYellowAttack();
            f.flash = 12;
            Sound.slash(2);
            Effects.addShockwave(f.x, f.y, '#ffe055', 38, 2);
          }
        }

        const allLocksDone = this.beamFunnelStep >= 4 && this.beamFunnelLock.every((l) => !l.active);
        if (allLocksDone && t >= 42) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'SANCTUARY_DISCHARGE') {
        const e = easeOutCubic(clamp(t / 12, 0, 1));
        this.hoverY = lerp(-36, 26, e);
        this.torsoTilt = lerp(0.08, -0.06, e);
        this.lowerTilt = lerp(0.02, -0.02, e);
        this.headPitchOffset = lerp(-0.08, -0.1, e);
        this.armAngleR = lerp(1.05, 2.38, e);
        this.armAngleL = lerp(-1.05, -2.38, e);
        this.bladeRotR = lerp(0.9, 2.68, e);
        this.bladeRotL = lerp(-0.9, -2.68, e);
        // Sustained 36-frame floor eruption forces overhead wire escape rather than single dash i-frames
        if (!this.attackDidHit && t <= 36) {
          if (player.y > gy - 125) {
            this.attackDidHit = true;
            const kDir = player.x < this.x ? -1 : 1;
            player.receiveAttack(40, kDir, player.x, gy - 32, false, this);
          }
        }
        if (t <= 36 && Math.random() < 1.5 * dt) {
          const rx = Math.random() * WW();
          Effects.spawnParticles(rx, gy - 6 - Math.random() * 68, Math.random() < 0.55 ? '#ff4455' : '#99f6ff', 1, 2.6, 1.5, -0.1);
        }
        if (t >= 48) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.captureStartPose();
        }
      } else if (pat === 'P2_SERAPH_JUDGMENT') {
        if (this.subPhase === 0) {
          // Act 1: Radiant halo aloft + 2 staggered yellow parryable funnel beams
          this.hoverY = 44 + Math.sin(t * 0.22) * 3;
          this.torsoTilt = -0.08;
          this.armAngleR = 2.05;
          this.bladeRotR = 2.45;
          this.armAngleL = -2.05;
          this.bladeRotL = -2.45;
          this.p2UltFunnelTimer += dt;
          if (this.p2UltFunnelStep < this.p2UltFunnelIndices.length && this.p2UltFunnelTimer >= 4 + this.p2UltFunnelStep * 24) {
            const idx = this.p2UltFunnelIndices[this.p2UltFunnelStep++];
            const fl = this.beamFunnelLock[idx];
            if (fl && this.funnels[idx] && this.funnels[idx].downTimer <= 0) {
              fl.active = true;
              fl.timer = 0;
              fl.tx = player.x;
              fl.ty = player.y - 12;
              fl.locked = false;
              this.funnels[idx].flash = 12;
            }
          }
          for (const idx of this.p2UltFunnelIndices) {
            const fl = this.beamFunnelLock[idx];
            const f = this.funnels[idx];
            if (!fl || !fl.active || !f) continue;
            fl.timer += dt;
            if (fl.timer < 8) {
              fl.tx = lerp(fl.tx, player.x, 0.28);
              fl.ty = lerp(fl.ty, player.y - 12, 0.28);
            } else {
              fl.locked = true;
            }
            if (fl.timer >= 15) {
              fl.active = false;
              const ang = Math.atan2(fl.ty - f.y, fl.tx - f.x);
              this.activeBeams.push({
                x1: f.x,
                y1: f.y,
                x2: f.x + Math.cos(ang) * 760,
                y2: f.y + Math.sin(ang) * 760,
                tone: 'YELLOW',
                life: 0,
                maxLife: 13,
                width: 15,
                dmg: 16,
                didHit: false,
                isFunnelBeam: true,
                funnelIdx: idx,
              });
              BossUtil.recordYellowAttack();
              f.flash = 12;
              Sound.slash(2);
              Effects.addShockwave(f.x, f.y, '#ffe055', 38, 2);
            }
          }
          const doneBeams =
            this.p2UltFunnelIndices.length === 0 ||
            (this.p2UltFunnelStep >= this.p2UltFunnelIndices.length &&
              this.p2UltFunnelIndices.every((idx) => !this.beamFunnelLock[idx]?.active));
          if ((doneBeams && t >= (this.p2UltFunnelIndices.length === 0 ? 18 : 42)) || t >= 72) {
            this.subPhase = 1;
            this.stateTimer = 0;
            this.facing = player.x < this.x ? -1 : 1;
            this.captureStartPose();
            Sound.bossWarn(this.auraR !== 'YELLOW');
          }
        } else if (this.subPhase === 1) {
          // Act 2 Prep: Dive straight into low blade-drag stance
          const e = easeOutCubic(clamp(t / 14, 0, 1));
          this.hoverY = lerp(this.startHoverY, -24, e);
          this.torsoTilt = lerp(this.startTilt, 0.36, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.56, e);
          this.dragActive = true;
          this.armAngleR = lerp(this.startArmR, -0.48, e);
          this.armAngleL = lerp(this.startArmL, 0.58, e);
          this.bladeRotL = lerp(this.startBladeL, 0.88, e);
          if (t >= 14) {
            this.subPhase = 2;
            this.stateTimer = 0;
            this.facing = player.x < this.x ? -1 : 1;
            this.captureStartPose();
            Sound.dash();
          }
        } else if (this.subPhase === 2) {
          // Act 2 Dash: Adaptive distance dash until reaching Hit 1 sweep range
          this.dragActive = true;
          this.hoverY = -24;
          this.torsoTilt = 0.36;
          this.lowerTilt = 0.56;
          this.vx = dir * 16.4;
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          if (Math.random() < 1.5 * dt) {
            Effects.addSparkLine(this.tipRPos.x, gy - 2, dir < 0 ? -0.35 : Math.PI + 0.35, 28, auraHex(this.auraR));
            Effects.addSparkLine(this.x - dir * 24, this.corePos!.y + (Math.random() - 0.5) * 76, dir < 0 ? 0 : Math.PI, 36, '#ffe078');
            Effects.spawnParticles(this.tipRPos.x, gy - 2, '#ffffff', 3, 4.6, 2.2);
          }
          const distAhead = (player.x - this.x) * dir;
          const hitEdge = (dir < 0 && this.x <= 84) || (dir > 0 && this.x >= WW() - 84);
          if ((t >= 2 && distAhead <= 132) || distAhead < -10 || hitEdge || t >= 110) {
            this.subPhase = 3;
            this.stateTimer = 0;
            this.dragActive = false;
            this.attackDidHit = false;
            this.slashVfxFired = false;
            this.captureStartPose();
            Sound.swordSwing();
          }
        } else if (this.subPhase === 3) {
          // Act 2 Slash: Fierce horizontal drag cleave across player
          const e = easeOutCubic(clamp(t / 9, 0, 1));
          const col = auraHex(this.auraR);
          this.vx *= Math.pow(0.68, dt);
          this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
          this.hoverY = lerp(this.startHoverY, -8, e);
          this.torsoTilt = lerp(this.startTilt, 0.14, e);
          this.lowerTilt = lerp(this.startLowerTilt, 0.22, e);
          this.armAngleR = lerp(this.startArmR, 1.65, e);
          this.bladeRotR = lerp(this.startBladeR, 1.82, e);
          this.updateParts();
          if (t < 10) this.pushRibbon('R', col);
          if (!this.slashVfxFired && t >= 2.2) {
            this.slashVfxFired = true;
            if (this.auraR === 'YELLOW') BossUtil.recordYellowAttack();
            Effects.addSlash(this.x + dir * 32, gy - 46, dir > 0 ? -0.18 : Math.PI + 0.18, 166, 2.35, col, true, 'CRESCENT', 22);
            Effects.spawnHeavyImpact(this.x + dir * 68, gy - 10, dir, col);
          }
          if (t >= 1 && t <= 9 && !this.attackDidHit) {
            const dBlade = BossUtil.pointToSeg(player.x, player.y - 12, this.handRPos.x, this.handRPos.y, this.tipRPos.x, this.tipRPos.y);
            const dArm = BossUtil.pointToSeg(player.x, player.y - 12, this.shoulderRPos.x, this.shoulderRPos.y, this.tipRPos.x, this.tipRPos.y);
            if (dBlade < 34 || dArm < 28) {
              this.attackDidHit = true;
              applySwordHit(28, dir, this.tipRPos.x, Math.min(gy - 12, this.tipRPos.y), this.auraR);
            }
          }
          if (t >= 13) {
            this.subPhase = 4;
            this.stateTimer = 0;
            this.captureStartPose();
            this.ultTargetX = clamp(player.x, 110, WW() - 110);
            Sound.bossWarn(true);
            Sound.magicCast();
          }
          return;
        } else if (this.subPhase === 4) {
          // Act 3 Prep: Skyward ascent directly above target with clear vertical crimson-gold beacon
          const e = easeOutCubic(clamp(t / 30, 0, 1));
          this.hoverY = lerp(this.startHoverY, 78, e);
          this.x = lerp(this.x, this.ultTargetX, 0.16 * dt);
          this.torsoTilt = lerp(this.startTilt, -0.08, e);
          this.lowerTilt = lerp(this.startLowerTilt, -0.04, e);
          this.headPitchOffset = lerp(0, -0.06, e);
          this.armAngleR = lerp(this.startArmR, 2.55, e);
          this.bladeRotR = lerp(this.startBladeR, 2.95, e);
          this.armAngleL = lerp(this.startArmL, -2.55, e);
          this.bladeRotL = lerp(this.startBladeL, -2.95, e);
          if (t < 15) {
            this.ultTargetX = lerp(this.ultTargetX, clamp(player.x, 110, WW() - 110), 0.18 * dt);
          }
          if (Math.random() < 0.9 * dt) {
            Effects.spawnParticles(this.x + (Math.random() - 0.5) * 68, this.corePos!.y + (Math.random() - 0.5) * 52, '#ffe078', 2, 3.6, 2.4, -0.05);
          }
          if (t >= 30) {
            this.subPhase = 5;
            this.stateTimer = 0;
            this.attackDidHit = false;
            this.ultSlamDone = false;
            this.slashVfxFired = false;
            this.captureStartPose();
            Sound.swordSwing();
          }
        } else {
          // Act 3 Slam: Heaven-splitting X-cross twin-blade slam
          const slamE = easeOutCubic(clamp(t / 8, 0, 1));
          this.hoverY = lerp(78, -34, slamE);
          this.torsoTilt = lerp(-0.08, 0.36, slamE);
          this.lowerTilt = lerp(-0.04, 0.56, slamE);
          this.headPitchOffset = lerp(-0.06, 0.08, slamE);
          this.armAngleR = lerp(2.55, 0.42, slamE);
          this.bladeRotR = lerp(2.95, 0.28, slamE);
          this.armAngleL = lerp(-2.55, -5.92, slamE);
          this.bladeRotL = lerp(-2.95, -6.0, slamE);
          this.updateParts();
          if (t < 10) {
            this.pushRibbon('R', auraHex(this.auraR));
            this.pushRibbon('L', auraHex(this.auraL));
          }
          if (!this.slashVfxFired && t >= 4) {
            this.slashVfxFired = true;
            Effects.addSlash(this.x + dir * 24, gy - 78, dir > 0 ? 0.34 : Math.PI - 0.34, 165, 2.35, '#ffe078', true, 'CRESCENT', 24);
            Effects.addSlash(this.x + dir * 24, gy - 78, dir > 0 ? -0.18 : Math.PI + 0.18, 165, 2.35, '#ff3344', true, 'CRESCENT', 20);
          }
          if (!this.ultSlamDone && t >= 6.5) {
            this.ultSlamDone = true;
            Sound.bossSlam();
            Sound.ultimate(false);
            Effects.shakeMag = 13;
            Effects.triggerHitStop(7, 8);
            Effects.triggerImpactFrame(3);
            Effects.triggerZoom(1.1, 20);
            Effects.triggerFlash(0.45, '#ffe078');
            this.spawnGroundDestruction(this.x, '#ffe078');
            Effects.addShockwave(this.x, gy - 6, '#ffe078', 220, 4.5);
            Effects.addShockwave(this.x, gy - 6, '#ff3344', 155, 3.6);
            Effects.spawnHeavyImpact(this.x, gy - 8, 1, '#ffe078');
            for (const off of [-94, -66, -38, -14, 14, 38, 66, 94]) {
              const mh = 112 - Math.abs(off) * 0.55 + Math.random() * 24;
              this.crystalPillars.push({
                x: this.x + off,
                w: 20,
                h: mh,
                maxH: mh,
                color: Math.abs(off) < 48 ? '#ffe078' : '#ff3344',
                life: 0,
                maxLife: 28,
              });
            }
          }
          if (this.ultSlamDone && !this.attackDidHit && t <= 13) {
            if (Math.abs(player.x - this.x) <= 104 && player.y >= gy - 94) {
              this.attackDidHit = true;
              const kDir = player.x < this.x ? -1 : 1;
              player.receiveAttack(40, kDir, this.x, gy - 20, false, this, null, {
                knockSpeedX: 7.6,
                knockSpeedY: -4.2,
              });
            }
          }
          if (t >= 20) {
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
      const dropT = clamp(this.lowerDropOffset / 34, 0, 1);
      const restArm = lerp(0.54, 0.68, dropT);
      const restBlade = lerp(0.72, 1.12, dropT);
      this.vx *= Math.pow(0.82, dt);
      this.x = clamp(this.x + this.vx * dt, 80, WW() - 80);
      this.hoverY = lerp(this.startHoverY, 0, e);
      this.torsoTilt = lerp(this.startTilt, 0.0, e);
      this.lowerTilt = lerp(this.startLowerTilt, 0.0, e);
      this.headPitchOffset = lerp(this.headPitchOffset, 0, 0.18 * dt);
      this.armAngleR = lerp(this.startArmR, restArm, e);
      this.armAngleL = lerp(this.startArmL, -restArm, e);
      this.bladeRotR = lerp(this.startBladeR, restBlade, e);
      this.bladeRotL = lerp(this.startBladeL, -restBlade, e);
      if (t >= this.recoverDur) {
        const swordPat =
          this.currentPattern === 'ALTERNATING_DUO' ||
          this.currentPattern === 'SWORD_WALL_DROP' ||
          this.currentPattern === 'DASH_DRAG_SLASH' ||
          this.currentPattern === 'TWIN_BOOMERANG' ||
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
      // 1.5x faster floating speed when lower-body crystal is detached/planted
      const moveSpd = (p2 ? 2.65 : 2.25) * (this.hasLowerCrystal ? 1 : 1.5);
      this.vx = lerp(this.vx, moveDir * moveSpd, Math.min(1, 0.2 * dt));
      this.x = clamp(this.x + this.vx * dt, 90, WW() - 90);
      this.torsoTilt = lerp(this.torsoTilt, 0.14, Math.min(1, 0.14 * dt));
      this.lowerTilt = lerp(this.lowerTilt, 0.18, Math.min(1, 0.14 * dt));
      this.hoverY = lerp(this.hoverY, -2, Math.min(1, 0.14 * dt));

      if ((absDx <= 112 && t >= 10) || t >= (p2 ? 24 : 30)) {
        this.chooseAttack(player);
      }
    } else {
      this.state = 'IDLE';
      this.hoverY = lerp(this.hoverY, 0, Math.min(1, 0.14 * dt));
      this.torsoTilt = lerp(this.torsoTilt, 0.0, Math.min(1, 0.14 * dt));
      this.lowerTilt = lerp(this.lowerTilt, 0.0, Math.min(1, 0.14 * dt));
      this.headPitchOffset = lerp(this.headPitchOffset, 0, Math.min(1, 0.16 * dt));
      this.vx *= Math.pow(0.82, dt);
      this.x = clamp(this.x + this.vx * dt, 90, WW() - 90);
      // Cut passive standing short: actively close gap or launch ranged pursuers quickly!
      if (absDx > 140 && t >= 6) {
        if (Math.random() < 0.65) {
          this.state = 'MOVE';
          this.stateTimer = 0;
          this.walkCycle = 0;
        } else {
          this.chooseAttack(player);
        }
      } else if (t >= (p2 ? 12 : 16)) {
        this.chooseAttack(player);
      }
    }

    this.updateParts();
  },

  draw(ctx: CanvasRenderingContext2D, gameState: GameState) {
    this.initSprites();
    const p2 = this.phase === 2;
    const sp = p2 ? spritesP2! : spritesP1!;
    const gy = GY();
    const dir = this.facing;
    const coreY = this.corePos!.y;
    const st = this.stateTimer ?? 0;
    const isShiftPreBurst = this.state === 'COLOR_SHIFT' && st < 18;
    const shiftBoost = this.state === 'COLOR_SHIFT' ? 1 : clamp(this.colorShiftFlash / 32, 0, 1);

    // 0. Celestial Intro / Ascension Light Pillar behind boss
    const pillarAlpha = gameState === 'MOVIE' ? this.introPillarAlpha : this.state === 'DEAD' ? this.deathPillarAlpha : 0;
    if (pillarAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamW = 86 + Math.sin(this.hoverPhase * 3.1) * 8;
      const beamGrad = ctx.createLinearGradient(this.x - beamW, 0, this.x + beamW, 0);
      beamGrad.addColorStop(0, 'rgba(102, 238, 255, 0)');
      beamGrad.addColorStop(0.24, `rgba(102, 238, 255, ${(0.22 * pillarAlpha).toFixed(2)})`);
      beamGrad.addColorStop(0.45, `rgba(255, 228, 138, ${(0.38 * pillarAlpha).toFixed(2)})`);
      beamGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.68 * pillarAlpha).toFixed(2)})`);
      beamGrad.addColorStop(0.55, `rgba(255, 228, 138, ${(0.38 * pillarAlpha).toFixed(2)})`);
      beamGrad.addColorStop(0.76, `rgba(102, 238, 255, ${(0.22 * pillarAlpha).toFixed(2)})`);
      beamGrad.addColorStop(1, 'rgba(102, 238, 255, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(Math.round(this.x - beamW), 0, Math.round(beamW * 2), gy + 2);

      // Subtle crisp floor sanctuary sigil halo
      ctx.strokeStyle = `rgba(255, 224, 120, ${(0.62 * pillarAlpha).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.x, gy - 2, 74, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(128, 244, 255, ${(0.58 * pillarAlpha).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(this.x, gy - 2, 108, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 0b. Intro Expanding Geometric Star-Ring Halo
    if (gameState === 'MOVIE' && this.introWingOpen > 0.02) {
      const rHalo = 36 + this.introWingOpen * 54;
      ctx.save();
      ctx.translate(Math.round(this.x), Math.round(coreY - 8));
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(this.introWingOpen * 0.72, 0, 0.72);
      ctx.strokeStyle = '#ffe078';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, rHalo, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#66eeff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rHalo * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      // Rotating diamond star lattice
      ctx.rotate(this.ringAngle);
      ctx.strokeStyle = 'rgba(255, 244, 200, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-rHalo * 0.56, -rHalo * 0.56, rHalo * 1.12, rHalo * 1.12);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-rHalo * 0.56, -rHalo * 0.56, rHalo * 1.12, rHalo * 1.12);
      ctx.restore();
    }

    const drawRibbonList = (nodes: RibbonNode[]) => {
      if (nodes.length < 2) return;
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1];
        const c = nodes[i];
        const alpha = clamp(c.life / c.maxLife, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.62;
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.moveTo(a.midX, a.midY);
        ctx.lineTo(a.tipX, a.tipY);
        ctx.lineTo(c.tipX, c.tipY);
        ctx.lineTo(c.midX, c.midY);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha * 0.36;
        ctx.beginPath();
        ctx.moveTo(a.handX, a.handY);
        ctx.lineTo(a.midX, a.midY);
        ctx.lineTo(c.midX, c.midY);
        ctx.lineTo(c.handX, c.handY);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = alpha * 0.96;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(a.tipX, a.tipY);
        ctx.lineTo(c.tipX, c.tipY);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(a.tipX, a.tipY);
        ctx.lineTo(c.tipX, c.tipY);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawBladeWithAura = (bladeSpr: HTMLCanvasElement, aura: TelegraphTone, tipLen = 142) => {
      const col = isShiftPreBurst ? '#ffffff' : auraHex(aura);
      const rgb = isShiftPreBurst ? '255, 255, 255' : auraRgb(aura);
      const auraPulse = 0.34 + Math.sin(this.hoverPhase * 2.8) * 0.1 + shiftBoost * 0.36;

      // Tapered crystal-sword silhouette aura (expands vividly on color shift)
      const wScale = 1 + shiftBoost * 0.42;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(${rgb}, ${Math.min(0.88, auraPulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(-10 * wScale, -25);
      ctx.lineTo(-42 * wScale, -11);
      ctx.lineTo(-21 * wScale, 18);
      ctx.lineTo(0, tipLen + 10 + shiftBoost * 16);
      ctx.lineTo(21 * wScale, 18);
      ctx.lineTo(42 * wScale, -11);
      ctx.lineTo(10 * wScale, -25);
      ctx.closePath();
      ctx.fill();

      // Ring-guard pulse
      ctx.fillStyle = `rgba(${rgb}, ${Math.min(0.95, auraPulse + 0.22).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 13 + shiftBoost * 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const drawBladeSpr =
        this.hitFlash > 0 ? BossUtil.getTintedSprite(bladeSpr, 'flash', '#ffffff', 0.48) : bladeSpr;
      ctx.drawImage(drawBladeSpr, Math.round(-drawBladeSpr.width / 2), -34);

      // Tapered luminous inner spine & edge
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = col;
      ctx.globalAlpha = Math.min(0.96, 0.78 + shiftBoost * 0.18);
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(-6 - shiftBoost * 3, 22);
      ctx.lineTo(0, tipLen + 3);
      ctx.lineTo(6 + shiftBoost * 3, 22);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 1.8 + shiftBoost * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 16);
      ctx.lineTo(0, tipLen - 4);
      ctx.stroke();
      ctx.restore();
    };

    // 1. Ground cracks & flying stone chunks
    for (const fc of this.floorCracks) {
      const fade = 1 - Math.pow(fc.life / fc.maxLife, 1.6);
      const glowFade = Math.max(0, 1 - fc.life / 64);
      ctx.save();
      ctx.globalAlpha = fade;
      for (const br of fc.branches) {
        ctx.strokeStyle = '#05060c';
        ctx.lineWidth = br.w + 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.round(br.x1), Math.round(br.y1));
        ctx.lineTo(Math.round(br.x2), Math.round(br.y2));
        ctx.stroke();
        if (glowFade > 0.05) {
          ctx.globalAlpha = fade * glowFade * 0.94;
          ctx.strokeStyle = fc.glowCol;
          ctx.lineWidth = 1.8;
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
    ctx.fillStyle = `rgba(6, 12, 24, ${(0.52 * shadowScale).toFixed(2)})`;
    ctx.fillRect(Math.round(this.x - 52 * shadowScale), gy - 2, Math.round(104 * shadowScale), 4);
    if (this.dragActive) {
      const tip = this.dragArm === 'R' ? this.tipRPos : this.tipLPos;
      if (tip.y >= gy - 12) {
        const sx = Math.round(tip.x);
        const aura = this.dragArm === 'R' ? this.auraR : this.auraL;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(${auraRgb(aura)}, 0.86)`;
        ctx.fillRect(dir < 0 ? sx - 4 : sx - 36, gy - 3, 40, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 6, gy - 4, 12, 4);
        ctx.restore();
      }
    }

    // 1c. Crisp floor danger lines & aiming telegraphs
    if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      const prog = clamp(st / Math.max(1, this.windupDur), 0, 1);
      if (pat === 'SWORD_WALL_DROP') {
        const locked = prog >= 0.48;
        const tiltRadT = this.torsoTilt * dir;
        const waistX = this.x - 38 * Math.sin(tiltRadT);
        const waistY = coreY + 38 * Math.cos(tiltRadT);
        const tipX = waistX - Math.sin(this.lowerAimAngle) * 102;
        const tipY = waistY + Math.cos(this.lowerAimAngle) * 102;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Crisp red aiming laser directly from lower crystal tip to ground impact marker
        ctx.strokeStyle = locked ? 'rgba(255, 51, 68, 0.94)' : 'rgba(255, 68, 85, 0.62)';
        ctx.lineWidth = locked ? 3.2 : 1.8;
        ctx.setLineDash(locked ? [] : [7, 5]);
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(this.wallTargetX, gy - 2);
        ctx.stroke();
        if (locked) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(this.wallTargetX, gy - 2);
          ctx.stroke();
        }
        ctx.restore();
        BossUtil.drawDangerZone(ctx, this.wallTargetX, gy, 44, 12, prog, 'RED');
        BossUtil.drawTelegraphRing(ctx, this.wallTargetX, gy - 16, prog, 'RED');
      } else if (pat === 'CLOSE_CRYSTAL_PUNISH') {
        BossUtil.drawDangerZone(ctx, this.x, gy, 184, 14, prog, 'RED');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255, 68, 85, ${(0.42 + prog * 0.55).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(this.x, gy - 2, 92 * (0.35 + 0.65 * prog), 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        BossUtil.drawTelegraphRing(ctx, this.x, gy - 44, prog, 'RED');
      } else if (pat === 'TWIN_BOOMERANG') {
        // Sequential telegraph: show ONLY the 1st blade (R) lane & apex matching auraR!
        const bDir = this.boomLockDir;
        const laneTargetX = this.boomTargetX;
        const yLane = gy - 58;
        const rgb = auraRgb(this.auraR);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(${rgb}, ${(0.42 + prog * 0.5).toFixed(2)})`;
        ctx.lineWidth = 2.8;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(this.handRPos.x, yLane);
        ctx.lineTo(laneTargetX, yLane);
        ctx.stroke();
        ctx.setLineDash([]);
        // Arrowhead showing throw direction
        ctx.fillStyle = `rgba(${rgb}, ${(0.55 + prog * 0.4).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(laneTargetX, yLane - 9);
        ctx.lineTo(laneTargetX + bDir * 11, yLane);
        ctx.lineTo(laneTargetX, yLane + 9);
        ctx.lineTo(laneTargetX - bDir * 9, yLane);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (pat === 'REPULSE_BACKSTEP') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rShrink = 72 - prog * 48;
        ctx.strokeStyle = `rgba(136, 246, 255, ${(0.35 + prog * 0.6).toFixed(2)})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(this.corePos!.x, this.corePos!.y, rShrink, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.25 + prog * 0.55).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(this.corePos!.x, this.corePos!.y, rShrink * 0.58, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (pat === 'EYE_FUNNEL_BEAMS') {
        ctx.save();
        ctx.strokeStyle = this.beamAimLocked ? '#ff3344' : 'rgba(255, 68, 85, 0.66)';
        ctx.lineWidth = this.beamAimLocked ? 2.5 : 1.4;
        ctx.setLineDash(this.beamAimLocked ? [] : [6, 5]);
        ctx.beginPath();
        ctx.moveTo(this.headPos!.x, this.headPos!.y);
        ctx.lineTo(this.beamTargetX, this.beamTargetY);
        ctx.stroke();
        // Eye charge orb & flare rays
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 51, 68, ${(0.38 + prog * 0.52).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(this.headPos!.x, this.headPos!.y, 7 + prog * 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(this.headPos!.x, this.headPos!.y, 3 + prog * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        BossUtil.drawTelegraphRing(ctx, this.headPos!.x, this.headPos!.y, prog, 'RED');
      } else if (pat === 'SANCTUARY_DISCHARGE') {
        BossUtil.drawDangerZone(ctx, WW() / 2, gy, WW(), 16, prog, 'RED');
        if (this.dischargeStabbed) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(255, 70, 90, ${(0.45 + prog * 0.55).toFixed(2)})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(this.x, gy - 3);
          ctx.lineTo(Math.max(18, this.x - prog * 560), gy - 3);
          ctx.moveTo(this.x, gy - 3);
          ctx.lineTo(Math.min(WW() - 18, this.x + prog * 560), gy - 3);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(this.x, gy - 3);
          ctx.lineTo(Math.max(18, this.x - prog * 560), gy - 3);
          ctx.moveTo(this.x, gy - 3);
          ctx.lineTo(Math.min(WW() - 18, this.x + prog * 560), gy - 3);
          ctx.stroke();
          ctx.restore();
        }
        for (const a of Const.ANCHORS) {
          ctx.save();
          ctx.strokeStyle = `rgba(102, 238, 255, ${(0.58 + 0.4 * Math.sin(performance.now() * 0.016)).toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(a.x, a.y, 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    } else if (this.state === 'ATTACK') {
      const pat = this.currentPattern;
      if (pat === 'DASH_DRAG_SLASH' && this.subPhase === 2) {
        const fArm = this.dragFollowArm;
        const fAura = fArm === 'R' ? this.auraR : this.auraL;
        const prog = clamp(st / (p2 ? 17 : 20), 0, 1);
        const px = clamp(this.dashPlungeX, 60, WW() - 60);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(${auraRgb(fAura)}, ${(0.14 + prog * 0.22).toFixed(2)})`;
        ctx.fillRect(Math.round(px - 10), 0, 20, gy);
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.08 + prog * 0.16).toFixed(2)})`;
        ctx.fillRect(Math.round(px - 2), 0, 4, gy);
        ctx.restore();
        BossUtil.drawDangerZone(ctx, px, gy, 144, 14, prog, fAura);
      } else if (pat === 'SANCTUARY_DISCHARGE') {
        // High-craft sustained sanctuary eruption (crimson crystal spears + atmospheric gradient veil to exact safe ceiling gy - 125)
        const rise = clamp(st / 5, 0, 1);
        const sustain = st <= 36 ? 1 : clamp(1 - (st - 36) / 12, 0, 1);
        const intensity = rise * sustain;
        const ceilingH = 125;

        ctx.save();
        // 1. Dark scorched ground rim for crisp contrast
        ctx.fillStyle = `rgba(10, 8, 18, ${(0.82 * sustain).toFixed(2)})`;
        ctx.fillRect(0, gy - 3, WW(), 10);

        // 2. Smooth vertical atmospheric energy veil (NOT a flat opaque block)
        ctx.globalCompositeOperation = 'lighter';
        const veilGrad = ctx.createLinearGradient(0, gy, 0, gy - ceilingH - 12);
        veilGrad.addColorStop(0, `rgba(255, 58, 72, ${(0.48 * intensity).toFixed(2)})`);
        veilGrad.addColorStop(0.28, `rgba(218, 36, 62, ${(0.28 * intensity).toFixed(2)})`);
        veilGrad.addColorStop(0.7, `rgba(90, 210, 245, ${(0.14 * intensity).toFixed(2)})`);
        veilGrad.addColorStop(1, 'rgba(102, 238, 255, 0)');
        ctx.fillStyle = veilGrad;
        ctx.fillRect(0, gy - ceilingH - 12, WW(), ceilingH + 12);

        // 3. Undulating faceted crimson-and-white crystal spears erupting along the floor
        const spearSpacing = 44;
        for (let sx = 22; sx < WW(); sx += spearSpacing) {
          const dist = Math.abs(sx - this.x);
          const wave = 0.55 + 0.45 * Math.sin(st * 0.42 - dist * 0.025 + sx * 0.13);
          const h = Math.max(8, ceilingH * (0.64 + 0.34 * wave) * intensity);
          const hw = 10 + ((sx * 7) % 5);

          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = `rgba(14, 12, 26, ${(0.65 * sustain).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(sx - hw - 1.5, gy);
          ctx.lineTo(sx - hw * 0.28, gy - h * 0.62);
          ctx.lineTo(sx, gy - h - 2);
          ctx.lineTo(sx + hw * 0.28, gy - h * 0.62);
          ctx.lineTo(sx + hw + 1.5, gy);
          ctx.closePath();
          ctx.fill();

          ctx.globalCompositeOperation = 'lighter';
          const spGrad = ctx.createLinearGradient(sx, gy, sx, gy - h);
          spGrad.addColorStop(0, `rgba(255, 58, 78, ${(0.86 * intensity).toFixed(2)})`);
          spGrad.addColorStop(0.55, `rgba(255, 118, 92, ${(0.62 * intensity).toFixed(2)})`);
          spGrad.addColorStop(1, `rgba(155, 246, 255, ${(0.42 * intensity).toFixed(2)})`);
          ctx.fillStyle = spGrad;
          ctx.beginPath();
          ctx.moveTo(sx - hw, gy);
          ctx.lineTo(sx - hw * 0.24, gy - h * 0.62);
          ctx.lineTo(sx, gy - h);
          ctx.lineTo(sx + hw * 0.24, gy - h * 0.62);
          ctx.lineTo(sx + hw, gy);
          ctx.closePath();
          ctx.fill();

          // White crystalline inner spine
          ctx.strokeStyle = `rgba(255, 248, 240, ${(0.78 * intensity).toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx, gy);
          ctx.lineTo(sx, gy - h * 0.94);
          ctx.stroke();
        }

        // 4. Razor-crisp glowing floor fissure seam & subtle altitude ceiling sheen line (gy - 125)
        ctx.fillStyle = `rgba(255, 232, 210, ${(0.92 * intensity).toFixed(2)})`;
        ctx.fillRect(0, gy - 3, WW(), 3);
        ctx.strokeStyle = `rgba(136, 244, 255, ${(0.52 * intensity).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(0, gy - ceilingH);
        ctx.lineTo(WW(), gy - ceilingH);
        ctx.stroke();
        ctx.setLineDash([]);

        // 5. Delicate downward arcs from outstretched dual blades to ground seam
        if (st <= 36) {
          const arcFrom = [this.midRPos, this.midLPos];
          for (const src of arcFrom) {
            const gxEnd = clamp(src.x + (Math.random() - 0.5) * 90, 24, WW() - 24);
            ctx.strokeStyle = `rgba(166, 248, 255, ${(0.72 * sustain).toFixed(2)})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(src.x, src.y);
            ctx.lineTo((src.x + gxEnd) / 2 + (Math.random() - 0.5) * 24, (src.y + gy) / 2);
            ctx.lineTo(gxEnd, gy - 2);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Soft pulsing beacons on safe overhead wire anchors during discharge
        for (const a of Const.ANCHORS) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(118, 242, 255, ${(0.62 * sustain).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(a.x, a.y, 13 + Math.sin(st * 0.5) * 2.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (pat === 'TWIN_BOOMERANG' && this.subPhase === 1) {
        // Sequential telegraph for 2nd blade (L) during its windup beat
        const windL = p2 ? 18 : 22;
        if (st < windL) {
          const progL = clamp(st / windL, 0, 1);
          const bDir = this.boomLockDir;
          const laneTargetX = this.boomTargetX;
          const yLane = gy - 52;
          const rgb = auraRgb(this.auraL);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(${rgb}, ${(0.42 + progL * 0.5).toFixed(2)})`;
          ctx.lineWidth = 2.8;
          ctx.setLineDash([8, 5]);
          ctx.beginPath();
          ctx.moveTo(this.handLPos.x, yLane);
          ctx.lineTo(laneTargetX, yLane);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(${rgb}, ${(0.55 + progL * 0.4).toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(laneTargetX, yLane - 9);
          ctx.lineTo(laneTargetX + bDir * 11, yLane);
          ctx.lineTo(laneTargetX, yLane + 9);
          ctx.lineTo(laneTargetX - bDir * 9, yLane);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (pat === 'REPULSE_BACKSTEP' && this.repulseWaveActive) {
        const fade = clamp(1 - this.repulseWaveRadius / 215, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(136, 246, 255, ${(fade * 0.85).toFixed(2)})`;
        ctx.lineWidth = 5 + fade * 6;
        ctx.beginPath();
        ctx.arc(this.corePos!.x, this.corePos!.y, this.repulseWaveRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(fade * 0.7).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.corePos!.x, this.corePos!.y, Math.max(8, this.repulseWaveRadius - 12), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (pat === 'P2_SERAPH_JUDGMENT') {
        if (this.subPhase === 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const haloPulse = 0.52 + Math.sin(st * 0.25) * 0.2;
          ctx.strokeStyle = `rgba(255, 224, 120, ${haloPulse.toFixed(2)})`;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(this.x, coreY - 6, 46 + Math.sin(st * 0.2) * 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(110, 232, 255, ${(haloPulse * 0.75).toFixed(2)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(this.x, coreY - 6, 58, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (this.subPhase === 4) {
          const prog = clamp(st / 28, 0, 1);
          BossUtil.drawDangerZone(ctx, this.ultTargetX, gy, 208, 16, prog, 'RED');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(255, 68, 85, ${(0.12 + prog * 0.2).toFixed(2)})`;
          ctx.fillRect(Math.round(this.ultTargetX - 28), 0, 56, gy);
          ctx.fillStyle = `rgba(255, 224, 120, ${(0.1 + prog * 0.22).toFixed(2)})`;
          ctx.fillRect(Math.round(this.ultTargetX - 6), 0, 12, gy);
          ctx.strokeStyle = `rgba(255, 224, 120, ${(0.45 + prog * 0.5).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(this.x, coreY - 26, 38 + prog * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          BossUtil.drawTelegraphRing(ctx, this.ultTargetX, gy - 68, prog, 'RED');
        }
      }
    }

    // 1d. Erupting jagged faceted crystal pillar clusters
    for (const cp of this.crystalPillars) {
      const p = cp.life / cp.maxLife;
      const grow = p < 0.22 ? easeOutCubic(p / 0.22) : 1 - Math.pow((p - 0.22) / 0.78, 1.8);
      const curH = Math.max(2, cp.maxH * grow);
      const halfW = cp.w * (0.45 + 0.55 * (1 - p * 0.35));
      const fade = clamp(1.15 - p, 0, 1);

      ctx.save();
      ctx.globalAlpha = fade;
      // Dark crisp crystalline silhouette rim
      ctx.fillStyle = '#0c1020';
      ctx.beginPath();
      ctx.moveTo(cp.x - halfW - 2, gy);
      ctx.lineTo(cp.x - halfW * 0.42 - 1, gy - curH * 0.68);
      ctx.lineTo(cp.x, gy - curH - 3);
      ctx.lineTo(cp.x + halfW * 0.42 + 1, gy - curH * 0.68);
      ctx.lineTo(cp.x + halfW + 2, gy);
      ctx.closePath();
      ctx.fill();

      ctx.globalCompositeOperation = 'lighter';
      // Main colored spire
      ctx.fillStyle = cp.color;
      ctx.beginPath();
      ctx.moveTo(cp.x - halfW, gy);
      ctx.lineTo(cp.x - halfW * 0.35, gy - curH * 0.65);
      ctx.lineTo(cp.x, gy - curH);
      ctx.lineTo(cp.x + halfW * 0.35, gy - curH * 0.65);
      ctx.lineTo(cp.x + halfW, gy);
      ctx.closePath();
      ctx.fill();

      // Flanking side shards for multi-crystal impact
      ctx.globalAlpha = fade * 0.8;
      ctx.beginPath();
      ctx.moveTo(cp.x - halfW * 1.25, gy);
      ctx.lineTo(cp.x - halfW * 0.9, gy - curH * 0.48);
      ctx.lineTo(cp.x - halfW * 0.4, gy);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cp.x + halfW * 0.4, gy);
      ctx.lineTo(cp.x + halfW * 0.9, gy - curH * 0.46);
      ctx.lineTo(cp.x + halfW * 1.25, gy);
      ctx.closePath();
      ctx.fill();

      // Blinding white inner core + base bloom
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = clamp((1 - p) * 0.86, 0, 1);
      ctx.beginPath();
      ctx.moveTo(cp.x - halfW * 0.38, gy);
      ctx.lineTo(cp.x, gy - curH * 0.9);
      ctx.lineTo(cp.x + halfW * 0.38, gy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = cp.color;
      ctx.globalAlpha = clamp((1 - p) * 0.62, 0, 1);
      ctx.beginPath();
      ctx.ellipse(cp.x, gy - 2, halfW * 1.3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 1e. Sword Ribbon Slash Trails behind/around boss
    drawRibbonList(this.swordRibbonR);
    drawRibbonList(this.swordRibbonL);

    const delayShake =
      this.state === 'WINDUP' &&
      this.currentPattern === 'ALTERNATING_DUO' &&
      this.duoDelayed &&
      st >= this.windupDur * 0.42
        ? Math.round((Math.random() - 0.5) * 3)
        : 0;
    const flinchShake = this.flinchTimer > 0 ? Math.round(Math.sin(this.flinchTimer * 2.2) * 2.5) : 0;
    const shakeX = delayShake + flinchShake;

    // Apply smooth fade-out during Act 3 ascension death sequence
    const bodyAlpha = this.state === 'DEAD' ? this.deathAlpha : 1;
    ctx.save();
    ctx.globalAlpha = bodyAlpha;

    // 2. Phase 2 Modest Crystal Wings behind shoulders (hidden once scattered in death Act 2)
    if (p2 && !this.deathWingsScattered) {
      ctx.save();
      ctx.translate(Math.round(this.x + shakeX), Math.round(coreY - 14));
      ctx.rotate(this.torsoTilt * dir * 0.7);
      const spreadBoost =
        this.state === 'PHASE_CHANGE' || (this.currentPattern === 'P2_SERAPH_JUDGMENT' && this.subPhase >= 4) ? 0.28 : 0;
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
        const isPlungeBlade =
          (this.currentPattern === 'DASH_DRAG_SLASH' &&
            this.state === 'ATTACK' &&
            this.subPhase === 3 &&
            ((isRightArm && this.dragFollowArm === 'R') || (!isRightArm && this.dragFollowArm === 'L'))) ||
          this.state === 'STAGGER';
        const bAng = Math.atan2(tip.y - hand.y, tip.x - hand.x) - Math.PI / 2;
        ctx.save();
        if (isPlungeBlade && tip.y > gy + 1) {
          ctx.beginPath();
          ctx.rect(0, 0, WW(), gy + 1);
          ctx.clip();
        }
        ctx.translate(Math.round(hand.x + shakeX), Math.round(hand.y));
        ctx.rotate(bAng);
        drawBladeWithAura(bladeSpr, aura);
        ctx.restore();
      }

      const armAng = Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x) - Math.PI / 2;
      ctx.save();
      ctx.translate(Math.round(shoulder.x + shakeX), Math.round(shoulder.y));
      ctx.rotate(armAng);
      const drawArmSeg =
        this.hitFlash > 0 ? BossUtil.getTintedSprite(sp.armSeg, 'flash', '#ffffff', 0.48) : sp.armSeg;
      ctx.drawImage(drawArmSeg, Math.round(-drawArmSeg.width / 2), -4);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = auraHex(aura);
      ctx.beginPath();
      ctx.arc(0, 64, hasBlade ? 4.8 : 7.0, 0, Math.PI * 2);
      ctx.fill();
      if (!hasBlade) {
        // Open telekinetic gauntlet focus ring when sword is detached / planted / thrown
        ctx.strokeStyle = auraHex(aura);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 64, 11 + Math.sin(this.hoverPhase * 3.5) * 1.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 64, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const armDelta = armAngle - restAngle;
      const outwardLift = isRightArm ? armDelta : -armDelta;
      const pauldronDelta = outwardLift > 0 ? outwardLift * 0.8 : outwardLift * 0.16;
      const pauldronRot = tiltRad - dir * (isRightArm ? pauldronDelta : -pauldronDelta);
      ctx.save();
      ctx.translate(Math.round(shoulder.x + shakeX), Math.round(shoulder.y));
      ctx.rotate(pauldronRot);
      ctx.scale(isLeftOnScreen ? 1 : -1, 1);
      const drawPauldron =
        this.hitFlash > 0 ? BossUtil.getTintedSprite(sp.pauldron, 'flash', '#ffffff', 0.48) : sp.pauldron;
      ctx.drawImage(drawPauldron, Math.round(-drawPauldron.width / 2), -12);
      ctx.restore();
    };

    const drawGroundCraterOverlay = (stabX: number, craterCol: string, craterRgb: string) => {
      ctx.save();
      const slabs = [
        { ox: -34, oy: -4, w: 18, h: 10, ang: -0.26 },
        { ox: -15, oy: -6, w: 17, h: 12, ang: -0.14 },
        { ox: 15, oy: -6, w: 17, h: 12, ang: 0.14 },
        { ox: 34, oy: -4, w: 18, h: 10, ang: 0.26 },
      ];
      for (const s of slabs) {
        ctx.save();
        ctx.translate(stabX + s.ox, gy + s.oy);
        ctx.rotate(s.ang);
        ctx.fillStyle = '#0b101d';
        ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
        ctx.fillStyle = '#25314d';
        ctx.fillRect(-s.w / 2 + 1, -s.h / 2 + 1, s.w - 2, 3);
        ctx.restore();
      }
      ctx.fillStyle = '#090c16';
      ctx.fillRect(stabX - 36, gy + 1, 72, 10);
      ctx.fillStyle = '#1d2740';
      ctx.fillRect(stabX - 36, gy + 1, 72, 2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(${craterRgb}, 0.72)`;
      ctx.beginPath();
      ctx.ellipse(stabX, gy - 1, 34, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(stabX, gy - 1, 18, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = craterCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(stabX - 24, gy - 2);
      ctx.lineTo(stabX - 10, gy - 11);
      ctx.moveTo(stabX + 24, gy - 2);
      ctx.lineTo(stabX + 10, gy - 11);
      ctx.stroke();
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
      0.54,
      true,
      dir < 0
    );

    // 4. Articulated Waist Joint + Massive Lower Crystal Greatsword Keel (detached when wall-planted)
    const waistWorldX = this.x + shakeX - 38 * Math.sin(tiltRad);
    const waistWorldY = coreY + 38 * Math.cos(tiltRad);
    const lowerRot = this.lowerAimActive ? this.lowerAimAngle : this.lowerTilt * dir;
    const isCrimsonLegs =
      (this.currentPattern === 'CLOSE_CRYSTAL_PUNISH' && (this.state === 'WINDUP' || this.state === 'ATTACK')) ||
      (this.currentPattern === 'SANCTUARY_DISCHARGE' && this.dischargeStabbed);
    const isStabbedIntoFloor =
      this.hasLowerCrystal &&
      ((this.currentPattern === 'CLOSE_CRYSTAL_PUNISH' && this.state === 'ATTACK' && st >= 4) ||
        (this.currentPattern === 'SANCTUARY_DISCHARGE' && this.dischargeStabbed) ||
        (this.state === 'STAGGER' && this.staggerLanded));

    if (this.hasLowerCrystal) {
      ctx.save();
      if (this.hoverY < -8 || isStabbedIntoFloor) {
        ctx.beginPath();
        ctx.rect(0, 0, WW(), gy + 1);
        ctx.clip();
      }
      ctx.translate(Math.round(waistWorldX), Math.round(waistWorldY));
      ctx.rotate(lowerRot);
      if (this.currentPattern === 'SWORD_WALL_DROP' && this.state === 'WINDUP') {
        drawBladeWithAura(sp.lowerChassis, 'RED', 102);
      } else {
        const drawLower =
          this.hitFlash > 0
            ? BossUtil.getTintedSprite(sp.lowerChassis, 'flash', '#ffffff', 0.48)
            : sp.lowerChassis;
        ctx.drawImage(drawLower, Math.round(-drawLower.width / 2), -34);
      }
      if (isCrimsonLegs) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 55, 75, 0.72)';
        ctx.beginPath();
        ctx.moveTo(-17, 18);
        ctx.lineTo(0, 102);
        ctx.lineTo(17, 18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 4b. Foreground Floor Crater Lip & Shattered Slabs overlapping buried lower blade tip!
      if (isStabbedIntoFloor) {
        const stabX = Math.round(waistWorldX - 38 * Math.sin(lowerRot));
        const craterCol = isCrimsonLegs ? '#ff3344' : '#66eeff';
        const craterRgb = isCrimsonLegs ? '255, 51, 68' : '102, 238, 255';
        drawGroundCraterOverlay(stabX, craterCol, craterRgb);
      }
    }

    // 5. Sculpted Torso & Chest Core
    ctx.save();
    ctx.translate(Math.round(this.x + shakeX), Math.round(coreY));
    ctx.rotate(tiltRad);
    ctx.scale(dir < 0 ? 1 : -1, 1);
    const drawTorso =
      this.hitFlash > 0 ? BossUtil.getTintedSprite(sp.torso, 'flash', '#ffffff', 0.48) : sp.torso;
    ctx.drawImage(drawTorso, Math.round(-drawTorso.width / 2), -36);

    const pulse = 0.28 + Math.sin(this.hoverPhase * 2.0) * 0.14;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = p2 ? `rgba(140, 242, 255, ${pulse.toFixed(2)})` : `rgba(102, 232, 255, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // 6. Upright Target-Locked 3/4 Diamond Head with smooth player gaze tracking
    const neckWorldX = this.x + shakeX + 28 * Math.sin(tiltRad);
    const neckWorldY = coreY - 28 * Math.cos(tiltRad);
    const headPitch = this.headPitchOffset + this.headLookAngle + Math.sin(this.hoverPhase * 1.1) * 0.015;
    ctx.save();
    ctx.translate(Math.round(neckWorldX), Math.round(neckWorldY));
    ctx.scale(dir < 0 ? 1 : -1, 1);
    ctx.rotate(headPitch);
    const crownBroken = this.partBreaker?.isBroken('CROWN') ?? false;
    const headSpr = crownBroken ? sp.headBroken : sp.head;
    const drawHeadSpr =
      this.hitFlash > 0 ? BossUtil.getTintedSprite(headSpr, 'flash', '#ffffff', 0.48) : headSpr;
    ctx.drawImage(drawHeadSpr, Math.round(-drawHeadSpr.width / 2), -82);
    ctx.globalCompositeOperation = 'lighter';
    const eyeDim = this.state === 'DEAD' && st >= 118;
    if (!eyeDim) {
      const eyeShiftY = clamp(-this.headLookAngle * 4.5, -1.5, 2.2);
      ctx.fillStyle =
        this.currentPattern === 'EYE_FUNNEL_BEAMS' && (this.state === 'WINDUP' || this.state === 'ATTACK')
          ? '#ff4455'
          : p2
            ? `rgba(140, 242, 255, ${Math.min(0.95, pulse + 0.35).toFixed(2)})`
            : `rgba(102, 232, 255, ${Math.min(0.95, pulse + 0.3).toFixed(2)})`;
      ctx.fillRect(-7, Math.round(-24 + eyeShiftY), 4, 8);
      // Central eye flare on intro ignition
      if (gameState === 'MOVIE' && this.introEyeStage >= 4) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-14, -21, 18, 2);
        ctx.fillRect(-6, -29, 2, 18);
      }
    }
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
      -0.54,
      false,
      dir > 0
    );

    // End body fade-out wrapper (death Act 3 ascension)
    ctx.restore();

    // Render shattering blade / wing crystalline shards above fading body
    for (const sh of this.deathShards) {
      const a = clamp(1 - sh.life / sh.maxLife, 0, 1);
      ctx.save();
      ctx.translate(Math.round(sh.x), Math.round(sh.y));
      ctx.rotate(sh.rot);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.fillStyle = sh.color;
      ctx.beginPath();
      ctx.moveTo(-sh.w / 2, 0);
      ctx.lineTo(0, -sh.h / 2);
      ctx.lineTo(sh.w / 2, 0);
      ctx.lineTo(0, sh.h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (this.currentPattern === 'DASH_DRAG_SLASH' && this.state === 'ATTACK' && this.subPhase === 3 && st >= 5) {
      const fAura = this.dragFollowArm === 'R' ? this.auraR : this.auraL;
      drawGroundCraterOverlay(Math.round(this.dashPlungeX), auraHex(fAura), auraRgb(fAura));
    }

    // 7b. Dramatic COLOR_SHIFT / colorShiftFlash Twin-Blade Aura Flare
    if (this.state === 'COLOR_SHIFT' || this.colorShiftFlash > 0) {
      const arms: Array<{ has: boolean; mid: { x: number; y: number }; hand: { x: number; y: number }; tip: { x: number; y: number }; aura: TelegraphTone }> = [
        { has: this.hasBladeR, mid: this.midRPos, hand: this.handRPos, tip: this.tipRPos, aura: this.auraR },
        { has: this.hasBladeL, mid: this.midLPos, hand: this.handLPos, tip: this.tipLPos, aura: this.auraL },
      ];
      for (const item of arms) {
        if (!item.has) continue;
        if (isShiftPreBurst) {
          const gp = clamp(st / 18, 0, 1);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(255, 255, 255, ${(0.45 + gp * 0.45).toFixed(2)})`;
          ctx.lineWidth = 2;
          const rOuter = 68 - gp * 48;
          ctx.beginPath();
          ctx.arc(item.mid.x, item.mid.y, rOuter, 0, Math.PI * 2);
          ctx.stroke();
          for (let k = 0; k < 4; k++) {
            const rayA = gp * 2.2 + (k * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(item.mid.x + Math.cos(rayA) * rOuter, item.mid.y + Math.sin(rayA) * rOuter);
            ctx.lineTo(item.mid.x + Math.cos(rayA) * Math.max(6, rOuter - 20), item.mid.y + Math.sin(rayA) * Math.max(6, rOuter - 20));
            ctx.stroke();
          }
          ctx.restore();
        } else {
          const col = auraHex(item.aura);
          const rgb = auraRgb(item.aura);
          const fRatio = this.state === 'COLOR_SHIFT' ? clamp(1 - Math.max(0, st - 18) / 30, 0.35, 1) : clamp(this.colorShiftFlash / 32, 0, 1);
          const ringR = 26 + (1 - fRatio) * 56;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          // Double expanding colored energy rings
          ctx.strokeStyle = `rgba(${rgb}, ${(0.88 * fRatio).toFixed(2)})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(item.mid.x, item.mid.y, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${(0.72 * fRatio).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(item.mid.x, item.mid.y, ringR * 0.62, 0, Math.PI * 2);
          ctx.stroke();

          // Blazing vertical aura beam along shifted sword
          ctx.fillStyle = `rgba(${rgb}, ${(0.42 * fRatio).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(item.mid.x, item.mid.y, 18 + fRatio * 14, 72 + fRatio * 24, 0, 0, Math.PI * 2);
          ctx.fill();

          // 4-point star flare at blade center
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.85 * fRatio;
          ctx.beginPath();
          ctx.moveTo(item.mid.x, item.mid.y - 38 * fRatio);
          ctx.lineTo(item.mid.x + 7 * fRatio, item.mid.y);
          ctx.lineTo(item.mid.x, item.mid.y + 38 * fRatio);
          ctx.lineTo(item.mid.x - 7 * fRatio, item.mid.y);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(item.mid.x - 38 * fRatio, item.mid.y);
          ctx.lineTo(item.mid.x, item.mid.y + 7 * fRatio);
          ctx.lineTo(item.mid.x + 38 * fRatio, item.mid.y);
          ctx.lineTo(item.mid.x, item.mid.y - 7 * fRatio);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // 8. Windup Telegraph Cross on active swinging hand
    if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      const prog = clamp(st / Math.max(1, this.windupDur), 0, 1);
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
        // Only highlight the 1st blade (R) during initial windup
        BossUtil.drawTelegraphRing(ctx, this.handRPos.x, this.handRPos.y, prog, this.auraR);
        BossUtil.drawWindupCross(ctx, this.handRPos.x, this.handRPos.y, this.auraR);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(${auraRgb(this.auraR)}, ${(0.45 + prog * 0.5).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        const spinA = st * 0.36;
        ctx.beginPath();
        ctx.arc(this.midRPos.x, this.midRPos.y, 38 - prog * 12, spinA, spinA + Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();
      }
    } else if (this.state === 'ATTACK' && this.currentPattern === 'TWIN_BOOMERANG' && this.subPhase === 1) {
      const windL = p2 ? 18 : 22;
      if (st < windL) {
        const progL = clamp(st / windL, 0, 1);
        BossUtil.drawTelegraphRing(ctx, this.handLPos.x, this.handLPos.y, progL, this.auraL);
        BossUtil.drawWindupCross(ctx, this.handLPos.x, this.handLPos.y, this.auraL);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(${auraRgb(this.auraL)}, ${(0.45 + progL * 0.5).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        const spinA = -st * 0.36;
        ctx.beginPath();
        ctx.arc(this.midLPos.x, this.midLPos.y, 38 - progL * 12, spinA, spinA + Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();
      }
    } else if (this.state === 'ATTACK' && this.currentPattern === 'DASH_DRAG_SLASH' && this.subPhase === 2) {
      const prog = clamp(st / (p2 ? 17 : 20), 0, 1);
      const fArm = this.dragFollowArm;
      const fAura = fArm === 'R' ? this.auraR : this.auraL;
      const fPos = fArm === 'R' ? this.handRPos : this.handLPos;
      BossUtil.drawTelegraphRing(ctx, fPos.x, fPos.y, prog, fAura);
      if (prog > 0.35) BossUtil.drawWindupCross(ctx, fPos.x, fPos.y, fAura);
    }

    // 10. Planted Lower-Body Crystal Greatsword Wall (or Dropping / Rebounding Crystal)
    if (this.wallState !== 'NONE') {
      if (this.wallState === 'PLANTED') {
        const fadeWarn = this.wallTimer < 90 && Math.floor(this.wallTimer / 6) % 2 === 0;
        const rgb = auraRgb(this.wallAura);
        ctx.save();
        ctx.translate(Math.round(this.wallX), Math.round(gy - 96));
        if (fadeWarn) ctx.globalAlpha = 0.55;
        // Ground fracture base
        ctx.fillStyle = 'rgba(10, 16, 28, 0.92)';
        ctx.fillRect(-22, 92, 44, 8);
        // Radiant crystal barrier curtain
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(${rgb}, 0.42)`;
        ctx.beginPath();
        ctx.moveTo(-26, -24);
        ctx.lineTo(26, -24);
        ctx.lineTo(15, 98);
        ctx.lineTo(-15, 98);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, 0.48)`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-18, -20, 36, 114);
        ctx.restore();
        drawBladeWithAura(sp.lowerChassis, this.wallAura, 102);
        ctx.restore();
      } else {
        ctx.save();
        if (this.wallState === 'DROPPING') {
          ctx.beginPath();
          ctx.rect(0, 0, WW(), gy + 3);
          ctx.clip();
          const dropAng = clamp(
            Math.atan2(-(this.wallTargetX - this.wallStartX), Math.max(12, gy - this.wallStartY)),
            -1.18,
            1.18
          );
          ctx.translate(Math.round(this.wallX), Math.round(this.wallY));
          ctx.rotate(dropAng);
          ctx.translate(0, -102);
          drawBladeWithAura(sp.lowerChassis, 'RED', 102);
        } else {
          ctx.translate(Math.round(this.wallX), Math.round(this.wallY - 34));
          ctx.rotate(this.wallTimer * 0.55);
          drawBladeWithAura(sp.lowerChassis, this.wallAura, 102);
        }
        ctx.restore();
      }
    }

    // 11. Flying Boomerang Swords (centered symmetrically around midpoint + spinning vortex rings)
    for (const b of this.boomerangs) {
      const col = auraHex(b.aura);
      const rgb = auraRgb(b.aura);
      ctx.save();
      ctx.translate(Math.round(b.x), Math.round(b.y));

      // Circular whirlwind slash halo around spinning blade
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${rgb}, 0.52)`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 68, b.spin, b.spin + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 62, b.spin + Math.PI, b.spin + Math.PI * 2.1);
      ctx.stroke();
      ctx.fillStyle = `rgba(${rgb}, 0.16)`;
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.rotate(b.spin);
      ctx.translate(0, -58);
      drawBladeWithAura(sp.twinBlade, b.aura);
      ctx.restore();

      if (Math.random() < 0.45) {
        Effects.spawnParticles(b.x, b.y, col, 1, 2.2, 1.4);
      }
    }

    // 12. 4 Feather-Bit Funnels + Aiming Sight Lines (hidden once scattered in death Act 2)
    if (!(this.state === 'DEAD' && this.deathWingsScattered)) {
      for (let i = 0; i < 4; i++) {
        const f = this.funnels[i];
        if (!f) continue;
        const side = i % 2 === 0 ? -1 : 1;

        const fl = this.beamFunnelLock[i];
        let aimAng: number | null = null;
        if (fl && fl.active) {
          aimAng = Math.atan2(fl.ty - f.y, fl.tx - f.x) - Math.PI / 2;
          ctx.save();
          ctx.strokeStyle = fl.locked ? '#ffe055' : 'rgba(255, 224, 85, 0.65)';
          ctx.lineWidth = fl.locked ? 2.4 : 1.2;
          ctx.setLineDash(fl.locked ? [] : [5, 4]);
          ctx.beginPath();
          ctx.moveTo(f.x, f.y);
          ctx.lineTo(fl.tx, fl.ty);
          ctx.stroke();
          ctx.restore();
        } else if (p2 && f.aimTimer > 0 && f.downTimer <= 0) {
          aimAng = Math.atan2(f.aimY - f.y, f.aimX - f.x) - Math.PI / 2;
          ctx.save();
          ctx.strokeStyle = f.aimLocked ? '#ffe055' : 'rgba(255, 224, 85, 0.6)';
          ctx.lineWidth = f.aimLocked ? 2.2 : 1.2;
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
        const drawShard =
          f.downTimer > 0
            ? BossUtil.getTintedSprite(sp.crystalShard, 'down', '#101420', 0.55, 0.85)
            : f.flash > 0
              ? BossUtil.getTintedSprite(sp.crystalShard, 'flash', '#ffffff', 0.55)
              : sp.crystalShard;
        ctx.drawImage(drawShard, -Math.floor(drawShard.width / 2), -Math.floor(drawShard.height / 2));
        ctx.restore();

        // Intro sequential 4-eye cross-flare ignition
        if (gameState === 'MOVIE' && this.introEyeStage > i) {
          ctx.save();
          ctx.translate(Math.round(f.x), Math.round(f.y));
          ctx.globalCompositeOperation = 'lighter';
          const col = i % 2 === 0 ? '#66eeff' : '#ffe078';
          const len = 14 + Math.sin(this.hoverPhase * 5 + i) * 3;
          ctx.fillStyle = col;
          ctx.fillRect(-len, -1, len * 2, 2);
          ctx.fillRect(-1, -len, 2, len * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-3, -3, 6, 6);
          ctx.restore();
        }
      }
    }

    // 13. Active Laser Beams (Eye & Funnel Beams) + Muzzle Bloom & Star Flare
    for (const bm of this.activeBeams) {
      const fade = clamp(1 - bm.life / bm.maxLife, 0, 1);
      const col = auraHex(bm.tone);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // Wide outer bloom
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.34 * fade;
      ctx.lineWidth = bm.width * 1.55 * (0.75 + 0.25 * fade);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      // Main colored laser
      ctx.globalAlpha = 0.78 * fade;
      ctx.lineWidth = bm.width * (0.75 + 0.25 * fade);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      // White incandescent core
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.96 * fade;
      ctx.lineWidth = Math.max(2.5, bm.width * 0.42 * fade);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      // Muzzle bloom + cross flare
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85 * fade;
      ctx.beginPath();
      ctx.arc(bm.x1, bm.y1, bm.width * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bm.x1, bm.y1, bm.width * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },
};

