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
const pointToSeg = BossUtil.pointToSeg;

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
}

let spritesP1: SeraphionSprites | null = null;
let spritesP2: SeraphionSprites | null = null;

function buildSeraphionSprites(phase2: boolean): SeraphionSprites {
  const silverShades = phase2
    ? [
        [44, 52, 74],
        [96, 108, 140],
        [176, 188, 220],
        [240, 246, 255],
      ]
    : [
        [38, 46, 68],
        [82, 96, 124],
        [152, 168, 198],
        [226, 236, 250],
      ];

  const goldTrim = phase2
    ? [
        [136, 98, 24],
        [194, 146, 44],
        [246, 202, 86],
        [255, 246, 178],
      ]
    : [
        [118, 84, 22],
        [176, 132, 42],
        [232, 184, 72],
        [255, 236, 148],
      ];

  const crystalShades = phase2
    ? [
        [42, 148, 202],
        [94, 218, 248],
        [182, 248, 255],
        [248, 255, 255],
      ]
    : [
        [34, 130, 182],
        [78, 198, 240],
        [158, 238, 255],
        [236, 254, 255],
      ];

  const glowCol = phase2 ? [255, 226, 118] : [110, 242, 255];
  const brightCol = [245, 255, 255];

  const makeHead = (broken: boolean) =>
    PixelArt.buildPart(
      74,
      94,
      (x, y, w) => {
        const cx = x - w / 2;

        // Tall twin golden horns (outer vertical spires matching concept art)
        if (y >= 4 && y <= 46 && Math.abs(cx) >= 7.5 && Math.abs(cx) <= 16.5) {
          if (broken && cx > 4 && y < 24) return null;
          const taper = y < 16 ? (16 - y) * 0.24 : 0;
          const inHorn = Math.abs(cx) >= 8 + taper * 0.45 && Math.abs(cx) <= 15.8 - taper * 0.7;
          if (inHorn) {
            if (phase2 && Math.abs(Math.abs(cx) - 11.8) < 1.1 && y > 18 && y < 40) {
              return { type: 'GLOW', bright: y % 4 < 2 };
            }
            const bevel = 0.94 - (Math.abs(cx) - 8) / 14 - y / 95;
            return { type: 'GOLD', shade: bevel };
          }
        }

        // Inner silver crown spires flanking the center bridge
        if (y >= 13 && y <= 46 && Math.abs(cx) >= 2.2 && Math.abs(cx) <= 6.8) {
          if (broken && cx > 2 && y < 20) return null;
          if (y < 20 && Math.abs(cx) > 2.2 + (20 - y) * 0.45) return null;
          return { shade: 0.94 - Math.abs(cx) / 12 - y / 110 };
        }

        // Center golden crest bridge
        if (y >= 24 && y <= 46 && Math.abs(cx) <= 2.6) {
          if (phase2 && y >= 28 && y <= 36) return { type: 'GLOW', bright: true };
          return { type: 'GOLD', shade: 0.92 - y / 90 };
        }

        // Cheek / temple flare crests
        if (y >= 34 && y <= 57 && Math.abs(cx) >= 12 && Math.abs(cx) <= 19.5) {
          const flareT = (y - 34) / 23;
          const maxOut = 19.5 - flareT * 6;
          if (Math.abs(cx) <= maxOut) {
            if (y < 42) return { type: 'GOLD', shade: 0.88 };
            return { shade: 0.82 - flareT * 0.25 };
          }
        }

        // Sharp angular silver face & golden jawline + diamond cyan eye core
        if (y >= 42 && y <= 78) {
          const halfW = y < 58 ? 6 + (y - 42) * 0.65 : Math.max(1.8, 16.4 - (y - 58) * 0.72);
          if (Math.abs(cx) <= halfW) {
            const eyeD = Math.abs(cx) / 5.4 + Math.abs(y - 58) / 7.2;
            if (eyeD <= 1.0) return { type: 'GLOW', bright: eyeD < 0.48 };
            if (eyeD <= 1.28) return { type: 'GOLD', shade: 0.9 };
            if (Math.abs(cx) > halfW - 2.6 || y >= 74) {
              return { type: 'GOLD', shade: 0.88 - Math.abs(cx) / 24 };
            }
            if (phase2 && Math.abs(Math.abs(cx) - 8) < 1.2 && y > 50 && y < 67) {
              return { type: 'GLOW', bright: false };
            }
            return { shade: 0.94 - Math.abs(cx) / 24 - (y - 42) / 90 };
          }
        }
        return null;
      },
      {
        shades: silverShades,
        altShades: goldTrim,
        glowCol,
        brightCol,
        cracks: broken
          ? [
              { x: 46, y: 24, dx: -0.35, dy: 0.9, len: 16, glow: true },
              { x: 42, y: 48, dx: -0.5, dy: 0.85, len: 12, glow: phase2 },
            ]
          : undefined,
      }
    );

  const torso = PixelArt.buildPart(
    112,
    114,
    (x, y, w) => {
      const cx = x - w / 2;

      // Golden collarbone yoke
      if (y >= 4 && y <= 15) {
        const yokeW = 14 + (y - 4) * 1.6;
        if (Math.abs(cx) <= yokeW) {
          if (Math.abs(cx) <= 2.4 && y >= 7) return { type: 'GLOW', bright: true };
          return { type: 'GOLD', shade: 0.92 - Math.abs(cx) / 34 };
        }
      }

      // Slender inverted-triangle upper chest + circular cyan-gold core
      if (y >= 10 && y <= 62) {
        const t = (y - 10) / 52;
        const halfW = t < 0.16 ? 24 + t * 130 : 45 - (t - 0.16) * 38;
        if (Math.abs(cx) <= halfW) {
          const coreD = Math.hypot(cx, y - 32);
          if (coreD <= 10.2) return { type: 'GLOW', bright: coreD < 5.4 };
          if (coreD <= 14.8) return { type: 'GOLD', shade: 0.95 - Math.abs(cx) / 26 };

          // Shoulder-to-waist silver rib facets + P2 glowing circuit veins
          if (Math.abs(Math.abs(cx) - (halfW - 4.5)) < 1.8 && y > 22) {
            if (phase2) return { type: 'GLOW', bright: false };
            return { shade: 0.56 };
          }
          if (Math.abs(Math.abs(cx) - (halfW - 2.2)) <= 2.2 && y > 18) {
            return { type: 'GOLD', shade: 0.84 };
          }
          return { shade: 0.95 - Math.abs(cx) / 58 - t * 0.28 };
        }
      }

      // Double V-shaped golden waist armor plates narrowing cleanly into lower chassis
      if (y > 48 && y <= 102) {
        const t = (y - 48) / 54;
        const halfW = Math.max(2, 16.5 * (1 - t * 0.86));
        const v1 = 60 + (16.5 - Math.abs(cx)) * 1.15;
        const v2 = 76 + (14.5 - Math.abs(cx)) * 1.25;
        const inUpperChevron = Math.abs(y - v1) <= 4.4 && Math.abs(cx) <= 16.5;
        const inLowerChevron = Math.abs(y - v2) <= 4.6 && Math.abs(cx) <= 14.5;

        if (Math.abs(cx) <= halfW || inUpperChevron || inLowerChevron) {
          if (Math.abs(cx) <= 1.8 && y >= 54 && y <= 88) {
            return { type: 'GLOW', bright: y < 72 };
          }
          if (inUpperChevron || inLowerChevron || y > 86) {
            return { type: 'GOLD', shade: 0.94 - Math.abs(cx) / 24 - t * 0.22 };
          }
          return { shade: 0.74 - Math.abs(cx) / 24 - t * 0.24 };
        }
      }
      return null;
    },
    { shades: silverShades, altShades: goldTrim, glowCol, brightCol }
  );

  // Integrated Hollow-Center Crystal Ring + Twin Parallel Crystal Spears
  const lowerChassis = PixelArt.buildPart(
    90,
    122,
    (x, y, w) => {
      const cx = x - w / 2;
      const ringCenterY = 42;

      // Upper flanking crystal horns embracing the golden V-waist
      if (y >= 8 && y <= 38) {
        const t = (y - 8) / 30;
        const innerGap = 11 + Math.sin(t * Math.PI * 0.5) * 4;
        const outerEdge = 17 + t * 18;
        if (Math.abs(cx) >= innerGap && Math.abs(cx) <= outerEdge) {
          if (Math.abs(cx) >= outerEdge - 2.4) return { shade: 0.98, alpha: 242 };
          if (phase2 && Math.abs(Math.abs(cx) - (innerGap + 3.2)) < 1.3) {
            return { type: 'GLOW', bright: false, alpha: 240 };
          }
          return { shade: 0.78 - (Math.abs(cx) - innerGap) / 26, alpha: 222 };
        }
      }

      // Bulbous circular crystal ring with clean hollow circular center
      if (y >= 16 && y <= 70) {
        const dx = cx / 35.5;
        const dy = (y - ringCenterY) / 25.5;
        const outerD = Math.hypot(dx, dy);
        const holeD = Math.hypot(cx, y - ringCenterY);
        if (outerD <= 1.0 && holeD >= 12.2) {
          if (holeD <= 14.8) return { type: 'GLOW', bright: holeD < 13.4, alpha: 245 };
          if (outerD >= 0.88) return { shade: 0.98, alpha: 242 };
          const midBand = Math.abs(outerD - 0.68) < 0.09;
          if (midBand) return { type: 'GLOW', bright: false, alpha: 228 };
          return { shade: 0.62 + (1 - outerD) * 0.34, alpha: 214 };
        }
      }

      // Twin parallel crystal spears converging downward from the ring
      if (y >= 58 && y <= 118) {
        const t = (y - 58) / 60;
        const centerGap = t > 0.78 ? 2.2 : 1.5;
        const outerHalfW = Math.max(4.0, 26 * (1 - Math.pow(t, 1.08)) + 3.2);
        if (Math.abs(cx) >= centerGap && Math.abs(cx) <= outerHalfW) {
          const spearLocalMid = (centerGap + outerHalfW) * 0.5;
          if (Math.abs(Math.abs(cx) - spearLocalMid) <= 1.6) {
            return { type: 'GLOW', bright: t < 0.7, alpha: 248 };
          }
          if (Math.abs(cx) >= outerHalfW - 2.1 || Math.abs(cx) <= centerGap + 1.4) {
            return { shade: 0.97, alpha: 242 };
          }
          const facetBias = cx < 0 ? 0.12 : -0.06;
          return { shade: 0.58 + (1 - Math.abs(Math.abs(cx) - spearLocalMid) / 14) * 0.3 + facetBias, alpha: 214 };
        }
      }

      return null;
    },
    {
      shades: crystalShades,
      altShades: goldTrim,
      glowCol: phase2 ? [255, 228, 122] : [132, 246, 255],
      brightCol: [248, 255, 255],
      outlineCol: [16, 56, 86],
    }
  );

  const pauldron = PixelArt.buildPart(
    76,
    50,
    (x, y, w) => {
      const cx = x - w / 2;
      // Sharp winged silver shoulder armor with triangular cyan rune
      if (y >= 5 && y <= 29) {
        const topSlope = 5 + Math.max(0, 22 - Math.abs(cx)) * 0.08;
        const botY = 21 + Math.max(0, 26 - Math.abs(cx)) * 0.34;
        const maxW = 34 - Math.max(0, y - 14) * 0.9;
        if (y >= topSlope && y <= botY && Math.abs(cx) <= maxW) {
          // Inverted triangle cyan rune inlay
          const triTop = 10;
          const triBot = 20;
          if (y >= triTop && y <= triBot) {
            const triHalf = ((triBot - y) / (triBot - triTop)) * 5.2;
            if (Math.abs(cx + 2) <= triHalf) {
              return { type: 'GLOW', bright: Math.abs(cx + 2) < triHalf * 0.5 };
            }
          }
          if (y <= topSlope + 2.2) return { shade: 0.98 };
          if (phase2 && Math.abs(y - (botY - 3)) < 1.5) return { type: 'GLOW', bright: false };
          return { shade: 0.92 - Math.abs(cx) / 48 - (y - 5) / 56 };
        }
      }
      // Sculpted golden bicep cuff beneath the pauldron
      if (y >= 26 && y <= 41 && Math.abs(cx) <= 18 - (y - 26) * 0.25) {
        if (y <= 29) return { type: 'GOLD', shade: 0.94 - Math.abs(cx) / 30 };
        if (phase2 && y >= 32 && y <= 34 && Math.abs(cx) < 10) return { type: 'GLOW', bright: false };
        return { type: 'GOLD', shade: 0.86 - Math.abs(cx) / 28 - (y - 26) / 36 };
      }
      return null;
    },
    { shades: silverShades, altShades: goldTrim, glowCol, brightCol }
  );

  const armSeg = PixelArt.buildPart(
    26,
    74,
    (x, y, w) => {
      const cx = Math.abs(x - w / 2);
      if (y >= 3 && y <= 70) {
        const halfW = 8.4 - (y / 70) * 3.2;
        if (cx <= halfW) {
          if (y <= 10 || y >= 61) return { type: 'GOLD', shade: 0.88 - cx / 14 };
          if (cx <= 1.4 && y > 16 && y < 54) return { type: 'GLOW', bright: phase2 };
          return { shade: 0.94 - cx / 12 - y / 150 };
        }
      }
      return null;
    },
    { shades: silverShades, altShades: goldTrim, glowCol, brightCol }
  );

  // Symmetric Gauntlet Crystal Twin-Blade (with U-shaped forearm recess at base)
  const makeGauntletBlade = (w: number, h: number, guardW: number, maxHalfW: number, fused: boolean) =>
    PixelArt.buildPart(
      w,
      h,
      (x, y, bw) => {
        const cx = x - bw / 2;
        const recessBottom = fused ? 32 : 27;

        // U-shaped upper gauntlet clasp wings flanking the forearm
        if (y >= 4 && y <= 46) {
          const wingPeakY = fused ? 30 : 25;
          const wingDist = Math.abs(y - wingPeakY);
          if (wingDist <= 18) {
            const wingP = 1 - wingDist / 18;
            const flare = (fused ? 10 : 8) + wingP * guardW;
            const inRecess = y < recessBottom && Math.abs(cx) < (y < 14 ? 7.6 : 6.4 - (y - 14) * 0.25);
            if (!inRecess && Math.abs(cx) <= flare) {
              if (y >= recessBottom - 4 && y <= recessBottom + 1 && Math.abs(cx) <= 8) {
                return phase2 ? { type: 'GLOW', bright: true, alpha: 245 } : { type: 'GOLD', shade: 0.92 };
              }
              if (Math.abs(cx) <= 2.4 && y >= recessBottom) return { type: 'GLOW', bright: true, alpha: 248 };
              if (Math.abs(cx) > flare - 2.3) return { shade: 0.98, alpha: 242 };
              return { shade: 0.68 + (cx < 0 ? 0.1 : -0.05) - Math.abs(cx) / 48, alpha: 215 };
            }
          }
        }

        // Monumental tapered double-edged crystal blade
        const bodyTop = fused ? 34 : 29;
        if (y > bodyTop && y <= h - 4) {
          const t = (y - bodyTop) / (h - 4 - bodyTop);
          const halfW = Math.max(1.3, (1 - Math.pow(t, 1.12)) * maxHalfW);
          if (Math.abs(cx) <= halfW) {
            if (Math.abs(cx) <= (fused ? 2.6 : 2.0)) return { type: 'GLOW', bright: true, alpha: 248 };
            if (Math.abs(cx) >= halfW - 2.2) return { shade: 0.98, alpha: 244 };
            const facetLight = cx < 0 ? 0.14 : -0.08;
            return { shade: 0.56 + (1 - Math.abs(cx) / halfW) * 0.3 + facetLight, alpha: 206 };
          }
        }
        return null;
      },
      {
        shades: crystalShades,
        altShades: goldTrim,
        glowCol: phase2 ? [255, 228, 122] : [138, 248, 255],
        brightCol: [248, 255, 255],
        outlineCol: [16, 56, 86],
      }
    );

  // Faceted Prism Funnel with gold equatorial collar
  const crystalShard = PixelArt.buildPart(
    22,
    34,
    (x, y, w, h) => {
      const cx = x - w / 2;
      const ny = Math.abs(y - h / 2) / 14.2;
      const nx = Math.abs(cx) / 7.8;
      if (nx + ny <= 1.0) {
        if (Math.abs(y - h / 2) <= 2.2) return { type: 'GOLD', shade: 0.92 - Math.abs(cx) / 14 };
        if (nx + ny < 0.42) return { type: 'GLOW', bright: true, alpha: 248 };
        if (nx + ny > 0.84) return { shade: 0.98, alpha: 242 };
        return { shade: 0.72 + (cx < 0 ? 0.16 : -0.08), alpha: 222 };
      }
      return null;
    },
    {
      shades: crystalShades,
      altShades: goldTrim,
      glowCol: phase2 ? [255, 228, 122] : [140, 248, 255],
      brightCol: [255, 255, 255],
      outlineCol: [16, 56, 86],
    }
  );

  return {
    head: makeHead(false),
    headBroken: makeHead(true),
    torso,
    lowerChassis,
    pauldron,
    armSeg,
    twinBlade: makeGauntletBlade(60, 140, 18.5, 13.0, false),
    fusedCleaver: makeGauntletBlade(76, 188, 24.0, 18.5, true),
    crystalShard,
  };
}

interface BoomerangBlade {
  x: number;
  y: number;
  startX: number;
  turnX: number;
  outY: number;
  retY: number;
  rot: number;
  rotSpd: number;
  timer: number;
  outDur: number;
  retDur: number;
  isLong: boolean;
  dmg: number;
  disrupted: boolean;
  hitPlayer: boolean;
}

interface FunnelShot {
  funnelIdx: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  speed: number;
  dmg: number;
  aimTimer: number;
  aimDur: number;
  fired: boolean;
  reflected: boolean;
  hitTarget: boolean;
  life: number;
  trail: Array<{ x: number; y: number }>;
}

interface BladeRibbonSample {
  hx: number;
  hy: number;
  tx: number;
  ty: number;
  life: number;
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
  currentPattern: string;
  lastPattern: string;
  comboStage: number;
  windupDur: number;
  recoverDur: number;
  isParryable: boolean;
  isUnblockable: boolean;
  isPurpleGuardBreak: boolean;
  hitPlayerThisAttack: boolean;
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
  bladesDetached: boolean;
  bladesFused: boolean;
  boomerangs: BoomerangBlade[];
  funnelShots: FunnelShot[];
  funnelDeployTimer: number;
  aegisActive: boolean;
  aegisCounterTriggered: boolean;
  frontLightStreak: number;
  frontLightStreakTimer: number;
  lastPlayerRef: PlayerInterface | null;
  ribbonsR: BladeRibbonSample[];
  ribbonsL: BladeRibbonSample[];
  afterimages: Array<{ x: number; coreY: number; facing: number; torsoTilt: number; alpha: number }>;
  thrusterTrails: Array<{ x: number; y: number; vx: number; vy: number; life: number; maxLife: number; size: number }>;
  ringAngle: number;
  funnels: Array<{ x: number; y: number; ang: number; flash: number }>;
  moveStartX: number;
  moveEndX: number;
  diveStartY: number;
  initSprites(): void;
  updateParts(): void;
  chooseAttack(player: PlayerInterface): void;
  spawnFunnelSalvo(player: PlayerInterface, count: number, aimDelay: number): void;
} = {
  id: 'seraphion',
  name: '聖域の双刃機神 セラフィオン',
  subName: 'ANCIENT TWIN-BLADE SERAPH',
  stageTheme: 'ruins',
  phase2Label: '第2形態：蒼晶星翼・連撃開門',
  desc: '古代聖堂に封じられた双晶大剣の守護機神。鋭い連撃と分離する往復刃、蒼晶鏡盾の見切り反撃、結晶ファンネルの援護射撃で戦う！',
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
  comboHitsLeft: 0,
  comboStage: 0,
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
  corePos: { x: 680, y: 110, r: 24 },
  headPos: { x: 680, y: 66, r: 24 },
  currentPattern: '',
  lastPattern: '',
  windupDur: 24,
  recoverDur: 22,
  isParryable: false,
  isUnblockable: false,
  isPurpleGuardBreak: false,
  hitPlayerThisAttack: false,
  torsoTilt: 0,
  armAngleR: 0.48,
  armAngleL: -0.46,
  bladeRotR: 0.48,
  bladeRotL: -0.46,
  shoulderRPos: { x: 644, y: 94 },
  shoulderLPos: { x: 716, y: 94 },
  handRPos: { x: 616, y: 147 },
  handLPos: { x: 743, y: 148 },
  tipRPos: { x: 568, y: 235 },
  tipLPos: { x: 787, y: 236 },
  hitFlash: 0,
  flinchTimer: 0,
  bladesDetached: false,
  bladesFused: false,
  boomerangs: [],
  funnelShots: [],
  funnelDeployTimer: 0,
  aegisActive: false,
  aegisCounterTriggered: false,
  frontLightStreak: 0,
  frontLightStreakTimer: 0,
  lastPlayerRef: null,
  ribbonsR: [],
  ribbonsL: [],
  afterimages: [],
  thrusterTrails: [],
  ringAngle: 0,
  funnels: [],
  moveStartX: 680,
  moveEndX: 520,
  diveStartY: 0,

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
    this.stateTimer = 14;
    this.posture = 0;
    this.maxPosture = 195;
    this.postureDelay = 0;
    this.fatalTaken = false;
    this.partBreaker = BossUtil.createPartBreaker({
      CROWN: { hp: 600, label: '宝冠破壊（ファンネル数減＆照準鈍化）' },
    });
    this.breathPhase = 0;
    this.hoverPhase = 0;
    this.comboHitsLeft = 0;
    this.comboStage = 0;
    this.currentPattern = '';
    this.lastPattern = '';
    this.windupDur = 24;
    this.recoverDur = 22;
    this.isParryable = false;
    this.isUnblockable = false;
    this.isPurpleGuardBreak = false;
    this.hitPlayerThisAttack = false;
    this.torsoTilt = 0;
    this.armAngleR = 0.48;
    this.armAngleL = -0.46;
    this.bladeRotR = 0.48;
    this.bladeRotL = -0.46;
    this.hitFlash = 0;
    this.flinchTimer = 0;
    this.bladesDetached = false;
    this.bladesFused = false;
    this.boomerangs = [];
    this.funnelShots = [];
    this.funnelDeployTimer = 0;
    this.aegisActive = false;
    this.aegisCounterTriggered = false;
    this.frontLightStreak = 0;
    this.frontLightStreakTimer = 0;
    this.lastPlayerRef = null;
    this.ribbonsR = [];
    this.ribbonsL = [];
    this.afterimages = [];
    this.thrusterTrails = [];
    this.ringAngle = 0;
    this.funnels = Array.from({ length: 5 }, (_, i) => ({
      x: 680 + (i - 2) * 38,
      y: GY() - 196,
      ang: i * 0.65,
      flash: 0,
    }));
    this.updateParts();
  },

  setupMovie() {
    this.reset();
    this.x = 696;
    this.hoverY = 190;
    this.armAngleR = 0.68;
    this.armAngleL = -0.62;
    this.bladeRotR = 0.68;
    this.bladeRotL = -0.62;
    this.updateParts();
  },

  updateMovie(t: number, flags: MovieFlags): boolean {
    this.breathPhase += 0.05;
    this.hoverPhase += 0.07;
    this.ringAngle += 0.05;
    if (t < 35) {
      Effects.camX = lerp(Effects.camX, 420, 0.08);
      if (t % 3 === 0) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 44, GY() - this.hoverY - 80, '#66eeff', 2, 2.2, 1.5);
      }
    } else if (t < 82) {
      Effects.camX = lerp(Effects.camX, 420, 0.1);
      this.hoverY = lerp(this.hoverY, 6, 0.08);
      if (t >= 64 && !flags.landed) {
        flags.landed = true;
        Sound.bossStep();
        Effects.shakeMag = 6.5;
        Effects.addShockwave(this.x, GY(), '#66eeff', 175, 3);
        Effects.spawnParticles(this.x, GY() - 12, '#99f6ff', 28, 4.4, 2.2);
      }
    } else if (t < 145) {
      this.hoverY = lerp(this.hoverY, 0, 0.12);
      this.armAngleR = lerp(this.armAngleR, 0.22, 0.12);
      this.armAngleL = lerp(this.armAngleL, -0.22, 0.12);
      this.bladeRotR = lerp(this.bladeRotR, -0.28, 0.14);
      this.bladeRotL = lerp(this.bladeRotL, 0.28, 0.14);
      if (t >= 110 && !flags.eyeFlashed) {
        flags.eyeFlashed = true;
        Sound.eyeFlash();
        Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#99ffff', 22, 4.2, 2);
      }
      if (t >= 112 && t < 134) {
        this.ribbonsR.push({
          hx: this.handRPos.x,
          hy: this.handRPos.y,
          tx: this.tipRPos.x,
          ty: this.tipRPos.y,
          life: 10,
        });
        this.ribbonsL.push({
          hx: this.handLPos.x,
          hy: this.handLPos.y,
          tx: this.tipLPos.x,
          ty: this.tipLPos.y,
          life: 10,
        });
      }
    } else if (t < 208) {
      if (!flags.roared) {
        flags.roared = true;
        Sound.magicCast();
        Sound.bossRoar();
        Effects.triggerZoom(1.09, 20);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#66eeff', 220, 3.5);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe078', 130, 2);
      }
      this.armAngleR = lerp(this.armAngleR, 0.48, 0.12);
      this.armAngleL = lerp(this.armAngleL, -0.46, 0.12);
      this.bladeRotR = lerp(this.bladeRotR, 0.48, 0.12);
      this.bladeRotL = lerp(this.bladeRotL, -0.46, 0.12);
    } else if (t < 252) {
      const targetCam = clamp(220 * 0.55 + this.x * 0.45 - Const.PW / 2, 0, WW() - Const.PW);
      Effects.camX = lerp(Effects.camX, targetCam, 0.12);
    } else {
      return true;
    }
    for (let i = this.ribbonsR.length - 1; i >= 0; i--) {
      this.ribbonsR[i].life -= 1;
      if (this.ribbonsR[i].life <= 0) this.ribbonsR.splice(i, 1);
    }
    for (let i = this.ribbonsL.length - 1; i >= 0; i--) {
      this.ribbonsL[i].life -= 1;
      if (this.ribbonsL[i].life <= 0) this.ribbonsL.splice(i, 1);
    }
    this.updateParts();
    return false;
  },

  skipPhaseChange() {
    this.hoverY = 0;
    this.torsoTilt = 0;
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
    if (this.aegisActive && this.state === 'AEGIS_STANCE') {
      return {
        label: '蒼晶鏡盾・見切り構え',
        detail: '正面からの軽攻撃は弾き反撃！ 溜め斬り・落下斬り・背後回り込みで盾を砕け',
        accent: '#ffe066',
        progress: clamp(1 - (this.stateTimer ?? 0) / 74, 0, 1),
      };
    }
    if (this.bladesDetached && this.boomerangs.length > 0) {
      return {
        label: '双剣分離状態（素手）',
        detail: '往復刃を [C] パリィで弾きつつ、無防備な本体の体幹を削れ！',
        accent: '#99f6ff',
      };
    }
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
    const floatBob = Math.sin(this.hoverPhase) * 3.4;
    const baseCenterY = gy - 128 - this.hoverY + floatBob;

    if (this.state === 'IDLE' || this.state === 'MOVE') {
      const sway = Math.sin(this.breathPhase * 0.9) * 0.045;
      this.armAngleR = 0.48 + sway;
      this.armAngleL = -0.46 - sway;
      // Keep twin gauntlet blades strictly aligned with forearm during idle/move
      this.bladeRotR = this.armAngleR;
      this.bladeRotL = this.armAngleL;
    }

    const coreOffsetX = Math.sin(this.torsoTilt) * 14 * this.facing;
    this.corePos!.x = this.x + coreOffsetX;
    this.corePos!.y = baseCenterY;

    this.headPos!.x = this.x + Math.sin(this.torsoTilt) * 52 * this.facing;
    this.headPos!.y = baseCenterY - 44;

    const dir = this.facing;
    this.shoulderRPos = { x: this.x + dir * 36, y: baseCenterY - 16 };
    this.shoulderLPos = { x: this.x - dir * 36, y: baseCenterY - 16 };

    const armLen = 60;
    this.handRPos = {
      x: this.shoulderRPos.x + dir * Math.sin(this.armAngleR) * armLen,
      y: this.shoulderRPos.y + Math.cos(this.armAngleR) * armLen,
    };
    this.handLPos = {
      x: this.shoulderLPos.x + dir * Math.sin(this.armAngleL) * armLen,
      y: this.shoulderLPos.y + Math.cos(this.armAngleL) * armLen,
    };

    const bladeLenR = this.bladesFused ? 148 : 100;
    const bladeLenL = 100;
    this.tipRPos = {
      x: this.handRPos.x + dir * Math.sin(this.bladeRotR) * bladeLenR,
      y: this.handRPos.y + Math.cos(this.bladeRotR) * bladeLenR,
    };
    this.tipLPos = {
      x: this.handLPos.x + dir * Math.sin(this.bladeRotL) * bladeLenL,
      y: this.handLPos.y + Math.cos(this.bladeRotL) * bladeLenL,
    };

    const funnelCount = this.phase === 2 ? 5 : 3;
    const wideSpread = this.funnelDeployTimer > 0;
    for (let i = 0; i < funnelCount; i++) {
      const f = this.funnels[i];
      if (!f) continue;
      f.ang += 0.045;
      const spreadIdx = i - (funnelCount - 1) / 2;
      const spanX = wideSpread ? 66 : 44;
      const baseOffY = wideSpread ? 92 : 76;
      const tx = this.x + spreadIdx * spanX + Math.cos(f.ang + i) * 7;
      const ty = baseCenterY - baseOffY - Math.abs(spreadIdx) * (wideSpread ? 6 : 12) + Math.sin(f.ang * 1.4 + i) * 6;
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
      this.aegisActive = false;
      this.bladesFused = false;
      this.isParryable = false;
      this.isUnblockable = false;
      this.isPurpleGuardBreak = false;
      this.comboHitsLeft = 0;
      this.comboStage = 0;
      this.flinchTimer = 18;
      this.armAngleR = 2.35;
      this.armAngleL = 0.65;
      this.bladeRotR = 2.25;
      this.bladeRotL = 0.6;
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

    // Signature Gimmick #2: Duelist Aegis Counter Stance
    const atkType = this.lastPlayerRef?.attackType ?? 'NORMAL1';
    const isHeavyAtk =
      atkType === 'CHARGE_SLASH' ||
      atkType === 'PLUNGE' ||
      atkType === 'ULT' ||
      atkType === 'TRUE_ULT' ||
      atkType === 'COUNTER' ||
      atkType === 'FATAL';
    const playerFromFront = this.lastPlayerRef
      ? (this.lastPlayerRef.x < this.x ? -1 : 1) === this.facing
      : true;

    if (this.aegisActive && this.state === 'AEGIS_STANCE') {
      if (!isHeavyAtk && playerFromFront) {
        // Frontal light attack gets parried by Aegis -> swift Yellow parryable riposte!
        Sound.parry();
        Effects.triggerHitStop(6, 4);
        Effects.addShockwave(this.x + this.facing * 26, this.corePos!.y, '#ffe066', 90, 2.5);
        Effects.spawnParticles(hitX, hitY, '#ffe066', 14, 4, 2);
        Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 18, '鏡盾弾き！ 見切り反撃！', '#ffe066', 23);
        this.lastPlayerRef?.applyExternalForce?.(-this.facing * 4.5, 0);
        this.aegisActive = false;
        this.currentPattern = 'AEGIS_COUNTER_SLASH';
        this.state = 'WINDUP';
        this.stateTimer = 0;
        this.windupDur = 14;
        this.recoverDur = 28;
        this.isParryable = true;
        this.isUnblockable = false;
        this.isPurpleGuardBreak = false;
        return;
      } else {
        // Heavy attack or flanking attack shatters the shield!
        this.aegisActive = false;
        this.flinchTimer = 20;
        this.hitFlash = 8;
        const crushDmg = Math.round(dmg * 1.4);
        this.hp = Math.max(0, this.hp - crushDmg);
        Sound.bossSlam();
        Effects.triggerHitStop(9, 6);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#66eeff', 135, 3);
        Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 20, `鏡盾砕破!! -${crushDmg}`, '#66eeff', 26);
        if (this.hp <= 0) {
          this.state = 'DEAD';
          this.stateTimer = 0;
          this.hoverY = 0;
          this.bladesDetached = false;
          this.bladesFused = false;
          this.boomerangs = [];
          this.funnelShots = [];
          Effects.triggerSlowMo(48, 0.25);
          Effects.triggerFlash(0.7, '#ffffff');
          Effects.triggerHitStop(14, 8);
          Sound.ultimate(true);
          Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#66eeff', 220, 4);
          return;
        }
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.recoverDur = 46;
        this.addPosture!(58);
        return;
      }
    }

    if (playerFromFront && !isHeavyAtk && this.state !== 'STAGGER') {
      this.frontLightStreak++;
      this.frontLightStreakTimer = 85;
    } else {
      this.frontLightStreak = 0;
    }

    let finalDmg = dmg;
    let postureGain = 9;
    if (this.state === 'STAGGER') {
      finalDmg = Math.round(dmg * 1.3);
      postureGain = 0;
    } else if (this.state === 'WINDUP' || this.state === 'ATTACK') {
      postureGain = 11;
    }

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

    if (this.bladesDetached && this.boomerangs.length > 0) {
      // Bonus posture damage when punishing bare-handed Seraphion while blades are spinning out!
      this.addPosture!(6);
    }

    if (this.partBreaker && partId === 'CROWN') {
      const brokenNow = this.partBreaker.damage('CROWN', dmg, hitX, hitY);
      if (brokenNow && this.state !== 'STAGGER' && this.state !== 'PHASE_CHANGE') {
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.recoverDur = 36;
        this.isParryable = false;
        this.isUnblockable = false;
        this.isPurpleGuardBreak = false;
        this.flinchTimer = 22;
        this.addPosture!(42);
      }
    }

    // Reactive Aegis Counter Stance trigger on 3+ frontal light mash hits!
    if (
      this.frontLightStreak >= 3 &&
      (this.state === 'IDLE' || this.state === 'MOVE' || this.state === 'RECOVER') &&
      this.hp > 0
    ) {
      this.frontLightStreak = 0;
      this.state = 'AEGIS_STANCE';
      this.stateTimer = 0;
      this.aegisActive = true;
      this.bladesDetached = false;
      this.bladesFused = false;
      this.boomerangs = [];
      Sound.guard();
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 14, '蒼晶鏡盾 展開！', '#ffe066', 21);
    }

    // Phase 2 Transition at 55% HP
    if (this.phase === 1 && this.hp <= this.maxHp * 0.55 && this.hp > 0) {
      this.phase = 2;
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      this.maxPosture = 240;
      this.posture = 0;
      this.hoverY = 26;
      this.aegisActive = false;
      this.bladesFused = false;
      this.isParryable = false;
      this.isUnblockable = false;
      this.isPurpleGuardBreak = false;
      this.comboStage = 0;
      Sound.bossSlam();
      Sound.magicCast();
      Effects.triggerHitStop(10, 6);
      Effects.triggerFlash(0.45, '#66eeff');
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe078', 190, 3.5);
      Effects.spawnFloatingText(this.x, this.headPos!.y - 20, 'PHASE 2: 蒼晶星翼・連撃開門！', '#ffe078', 30);
    }

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      this.hoverY = 0;
      this.aegisActive = false;
      this.bladesDetached = false;
      this.bladesFused = false;
      this.boomerangs = [];
      this.funnelShots = [];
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
    this.torsoTilt = 0.18;
    this.state = 'RECOVER';
    this.stateTimer = 0;
    this.recoverDur = 28;
    this.bladesFused = false;
    this.comboStage = 0;
    this.isParryable = false;
    this.isUnblockable = false;
    this.isPurpleGuardBreak = false;
    this.vx = knockDir * 2.4;
    Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 14, 'PARRIED! (体幹削り)', '#ffe066', 22);
  },

  spawnFunnelSalvo(player: PlayerInterface, count: number, aimDelay: number) {
    const p2 = this.phase === 2;
    const crownBroken = this.partBreaker?.isBroken('CROWN') ?? false;
    const maxFunnels = p2 ? 5 : 3;
    const actualCount = clamp(crownBroken ? count - 1 : count, 1, maxFunnels);
    const aimDur = crownBroken ? Math.round(aimDelay * 1.25) : aimDelay;
    const speed = p2 ? 8.6 : 7.4;

    this.funnelDeployTimer = aimDur + actualCount * 9 + 18;
    const startIdx = Math.floor((maxFunnels - actualCount) / 2);

    for (let i = 0; i < actualCount; i++) {
      const fIdx = (startIdx + i) % maxFunnels;
      const f = this.funnels[fIdx];
      if (!f) continue;
      f.flash = 12;
      this.funnelShots.push({
        funnelIdx: fIdx,
        x: f.x,
        y: f.y,
        tx: clamp(player.x + (i - (actualCount - 1) / 2) * 18, 40, WW() - 40),
        ty: player.y - 14,
        vx: 0,
        vy: 0,
        speed,
        dmg: Math.round(16 * (p2 ? 1.12 : 1.0)),
        aimTimer: -i * 9, // Staggered rhythm!
        aimDur,
        fired: false,
        reflected: false,
        hitTarget: false,
        life: 0,
        trail: [],
      });
    }
  },

  chooseAttack(player: PlayerInterface) {
    this.facing = player.x < this.x ? -1 : 1;
    this.hitPlayerThisAttack = false;
    this.ribbonsR = [];
    this.ribbonsL = [];
    this.bladesFused = false;
    this.comboStage = 0;

    const p2 = this.phase === 2;
    const dist = Math.abs(player.x - this.x);

    // Core swordsmanship-first pool + 2 signature tricks + Depth 2 Crystal Funnels
    let pool: string[] = [
      'TWIN_CROSS_COMBO',
      'TWIN_CROSS_COMBO',
      'PHANTOM_LUNGE_THRUST',
      'AERIAL_CRESCENT_DIVE',
      'TWIN_BOOMERANG_PINCER',
      'CRYSTAL_FUNNEL_VOLLEY',
    ];
    if (dist < 220) {
      pool.push('TWIN_CROSS_COMBO', 'AEGIS_COUNTER_STANCE');
    } else {
      pool.push('PHANTOM_LUNGE_THRUST', 'CRYSTAL_FUNNEL_VOLLEY');
    }
    if (p2) {
      pool.push('FUSED_CLEAVER_ARC', 'FUSED_CLEAVER_ARC');
    }

    pool = pool.filter((p) => p !== this.lastPattern);
    if (pool.length === 0) pool = ['TWIN_CROSS_COMBO'];

    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.currentPattern = pick;
    this.lastPattern = pick;

    if (pick === 'AEGIS_COUNTER_STANCE') {
      this.state = 'AEGIS_STANCE';
      this.stateTimer = 0;
      this.aegisActive = true;
      Sound.guard();
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 14, '蒼晶鏡盾・構え', '#ffe066', 21);
      return;
    }

    this.state = 'WINDUP';
    this.stateTimer = 0;
    this.isPurpleGuardBreak = false;
    this.isUnblockable = false;
    this.isParryable = true;

    const timingMap: Record<string, { w: number; r: number }> = {
      TWIN_CROSS_COMBO: { w: 20, r: 22 },
      PHANTOM_LUNGE_THRUST: { w: 26, r: 24 },
      AERIAL_CRESCENT_DIVE: { w: 28, r: 24 },
      TWIN_BOOMERANG_PINCER: { w: 22, r: 34 },
      CRYSTAL_FUNNEL_VOLLEY: { w: 26, r: 24 },
      FUSED_CLEAVER_ARC: { w: 26, r: 28 },
    };
    const tm = timingMap[pick] || { w: 24, r: 24 };
    this.windupDur = p2 ? Math.round(tm.w * 0.9) : tm.w;
    this.recoverDur = tm.r;

    if (pick === 'PHANTOM_LUNGE_THRUST') {
      this.moveStartX = this.x;
      this.moveEndX = clamp(player.x - this.facing * 72, 76, WW() - 76);
      // Ensure dash always has crisp forward lunge distance
      if (Math.abs(this.moveEndX - this.x) < 110) {
        this.moveEndX = clamp(this.x + this.facing * 185, 76, WW() - 76);
      }
    } else if (pick === 'AERIAL_CRESCENT_DIVE') {
      this.moveStartX = this.x;
      this.moveEndX = clamp(player.x + this.facing * 70, 76, WW() - 76);
      this.diveStartY = this.hoverY;
    } else if (pick === 'CRYSTAL_FUNNEL_VOLLEY') {
      const shotCount = p2 ? 4 : 3;
      this.spawnFunnelSalvo(player, shotCount, p2 ? 22 : 26);
      Sound.magicCast();
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 16, '蒼晶ファンネル展開！', '#99f6ff', 20);
    } else if (pick === 'FUSED_CLEAVER_ARC') {
      this.bladesFused = true;
      Effects.spawnFloatingText(this.corePos!.x, this.headPos!.y - 16, '双剣合体・蒼晶一閃！', '#ffe066', 21);
    }

    Sound.bossWarn(this.isUnblockable);
  },

  update(dt: number, player: PlayerInterface) {
    this.lastPlayerRef = player;
    const gy = GY();
    const p2 = this.phase === 2;
    this.breathPhase += 0.048 * dt;
    this.hoverPhase += (p2 ? 0.078 : 0.058) * dt;
    this.ringAngle += (p2 ? 0.075 : 0.048) * dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.5 * dt);
    if (this.funnelDeployTimer > 0) this.funnelDeployTimer = Math.max(0, this.funnelDeployTimer - dt);
    if (this.frontLightStreakTimer > 0) {
      this.frontLightStreakTimer -= dt;
      if (this.frontLightStreakTimer <= 0) this.frontLightStreak = 0;
    }

    for (let i = this.ribbonsR.length - 1; i >= 0; i--) {
      this.ribbonsR[i].life -= dt;
      if (this.ribbonsR[i].life <= 0) this.ribbonsR.splice(i, 1);
    }
    for (let i = this.ribbonsL.length - 1; i >= 0; i--) {
      this.ribbonsL[i].life -= dt;
      if (this.ribbonsL[i].life <= 0) this.ribbonsL.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= 0.075 * dt;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.thrusterTrails.length - 1; i >= 0; i--) {
      const tr = this.thrusterTrails[i];
      tr.x += tr.vx * dt;
      tr.y += tr.vy * dt;
      tr.life -= dt;
      if (tr.life <= 0) this.thrusterTrails.splice(i, 1);
    }

    // Lower Crystal Spear Thruster Jets during movement, lunges, and dives
    const isHighMobility =
      this.state === 'MOVE' ||
      (this.state === 'ATTACK' &&
        (this.currentPattern === 'PHANTOM_LUNGE_THRUST' ||
          this.currentPattern === 'AERIAL_CRESCENT_DIVE' ||
          (this.currentPattern === 'FUSED_CLEAVER_ARC' && this.comboStage === 1)));
    if (isHighMobility && Math.random() < 0.85) {
      const spearY = this.corePos!.y + 114;
      for (const offset of [-11, 11]) {
        this.thrusterTrails.push({
          x: this.x + offset + (Math.random() - 0.5) * 4,
          y: spearY,
          vx: -this.facing * (1.2 + Math.random() * 1.4),
          vy: 0.4 + Math.random() * 0.9,
          life: 14,
          maxLife: 14,
          size: p2 ? 4 : 3,
        });
      }
      if (this.state === 'ATTACK' && Math.random() < 0.48) {
        this.afterimages.push({
          x: this.x,
          coreY: this.corePos!.y,
          facing: this.facing,
          torsoTilt: this.torsoTilt,
          alpha: 0.42,
        });
      }
    }

    // Update Detached Boomerang Blades
    for (let i = this.boomerangs.length - 1; i >= 0; i--) {
      const bm = this.boomerangs[i];
      bm.timer += dt;
      bm.rot += bm.rotSpd * dt;
      if (bm.timer <= bm.outDur) {
        const p = clamp(bm.timer / bm.outDur, 0, 1);
        const ease = 1 - Math.pow(1 - p, 2);
        bm.x = lerp(bm.startX, bm.turnX, ease);
        bm.y = bm.outY;
      } else {
        const p = clamp((bm.timer - bm.outDur) / bm.retDur, 0, 1);
        const ease = p * p;
        const targetX = bm.disrupted ? bm.turnX + (bm.turnX > this.x ? 180 : -180) : this.x;
        bm.x = lerp(bm.turnX, targetX, ease);
        bm.y = lerp(bm.outY, bm.retY, Math.sin(p * Math.PI * 0.5));
      }

      if (!bm.hitPlayer && !bm.disrupted) {
        const d = Math.hypot(player.x - bm.x, player.y - 14 - bm.y);
        if (d < (bm.isLong ? 30 : 24)) {
          bm.hitPlayer = true;
          const knockDir = player.x < bm.x ? -1 : 1;
          player.receiveAttack(bm.dmg, knockDir, bm.x, bm.y, true, this, () => {
            bm.disrupted = true;
            this.addPosture!(28);
            Effects.spawnParticles(bm.x, bm.y, '#ffe066', 14, 4, 2);
            Effects.spawnFloatingText(bm.x, bm.y - 14, '双刃弾き！ +28体幹', '#ffe066', 21);
          });
        }
      }

      if (bm.timer >= bm.outDur + bm.retDur) {
        this.boomerangs.splice(i, 1);
      }
    }
    if (this.bladesDetached && this.boomerangs.length === 0) {
      this.bladesDetached = false;
    }

    // Update Active Crystal Funnel Shots
    for (let i = this.funnelShots.length - 1; i >= 0; i--) {
      const fs = this.funnelShots[i];
      const f = this.funnels[fs.funnelIdx];

      if (!fs.fired) {
        fs.aimTimer += dt;
        if (f) {
          fs.x = f.x;
          fs.y = f.y;
        }
        // Smoothly track player during the first 60% of lock-on, then freeze aim line cleanly!
        if (fs.aimTimer < fs.aimDur * 0.6) {
          fs.tx = lerp(fs.tx, player.x, 0.16 * dt);
          fs.ty = lerp(fs.ty, player.y - 14, 0.16 * dt);
        }
        if (fs.aimTimer >= fs.aimDur) {
          fs.fired = true;
          const dx = fs.tx - fs.x;
          const dy = fs.ty - fs.y;
          const dist = Math.hypot(dx, dy) || 1;
          fs.vx = (dx / dist) * fs.speed;
          fs.vy = (dy / dist) * fs.speed;
          if (f) f.flash = 8;
          Sound.select();
          Effects.spawnParticles(fs.x, fs.y, '#99ffff', 6, 2.4, 1.4);
        }
        continue;
      }

      fs.life += dt;
      fs.trail.push({ x: fs.x, y: fs.y });
      if (fs.trail.length > 7) fs.trail.shift();

      if (fs.reflected) {
        const ang = Math.atan2(this.corePos!.y - fs.y, this.corePos!.x - fs.x);
        fs.x += Math.cos(ang) * 11.5 * dt;
        fs.y += Math.sin(ang) * 11.5 * dt;
        if (Math.hypot(this.corePos!.x - fs.x, this.corePos!.y - fs.y) < 30) {
          const crownBroken = this.partBreaker?.isBroken('CROWN') ?? false;
          const refDmg = crownBroken ? 135 : 115;
          this.onHit(refDmg, fs.x, fs.y, true, `ファンネル逆反射 ${refDmg}!`);
          this.addPosture!(26);
          this.funnelShots.splice(i, 1);
          continue;
        }
      } else {
        fs.x += fs.vx * dt;
        fs.y += fs.vy * dt;
        if (!fs.hitTarget && Math.hypot(player.x - fs.x, player.y - 14 - fs.y) < 18) {
          player.receiveAttack(fs.dmg, fs.vx < 0 ? -1 : 1, fs.x, fs.y, true, this, () => {
            fs.reflected = true;
            fs.life = 0;
            Effects.spawnParticles(fs.x, fs.y, '#ffe066', 12, 3.6, 1.8);
            Effects.spawnFloatingText(fs.x, fs.y - 14, '弾き返し！', '#ffe066', 20);
          });
          if (!fs.reflected) fs.hitTarget = true;
        }
      }

      if (fs.hitTarget || fs.life > 160 || fs.y > gy + 24 || fs.x < -30 || fs.x > WW() + 30) {
        this.funnelShots.splice(i, 1);
      }
    }

    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.hoverY = Math.max(-28, this.hoverY - 0.3 * dt);
      this.torsoTilt = lerp(this.torsoTilt, 0.38, 0.06);
      this.armAngleR = lerp(this.armAngleR, 2.55, 0.06);
      this.armAngleL = lerp(this.armAngleL, 0.6, 0.06);
      this.bladeRotR = lerp(this.bladeRotR, 2.55, 0.06);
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

    this.stateTimer = (this.stateTimer ?? 0) + dt * (p2 ? 1.12 : 1.0);
    const t = this.stateTimer;

    if (this.state === 'PHASE_CHANGE') {
      this.hoverY = lerp(this.hoverY, 30, 0.1 * dt);
      this.armAngleR = lerp(this.armAngleR, 2.35, 0.1 * dt);
      this.armAngleL = lerp(this.armAngleL, -2.35, 0.1 * dt);
      this.bladeRotR = lerp(this.bladeRotR, 2.45, 0.1 * dt);
      this.bladeRotL = lerp(this.bladeRotL, -2.45, 0.1 * dt);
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
      this.armAngleR = lerp(this.armAngleR, 2.35, 0.1 * dt);
      this.armAngleL = lerp(this.armAngleL, 0.65, 0.1 * dt);
      this.bladeRotR = lerp(this.bladeRotR, 2.25, 0.1 * dt);
      this.bladeRotL = lerp(this.bladeRotL, 0.6, 0.1 * dt);
      if (t >= 140) {
        this.state = 'IDLE';
        this.stateTimer = 0;
        this.posture = 0;
        this.torsoTilt = 0;
      }
      this.updateParts();
      return;
    }

    // Signature Gimmick #2: AEGIS_STANCE
    if (this.state === 'AEGIS_STANCE') {
      this.facing = player.x < this.x ? -1 : 1;
      this.hoverY = lerp(this.hoverY, 0, 0.14 * dt);
      this.armAngleR = lerp(this.armAngleR, 0.52, 0.22 * dt);
      this.armAngleL = lerp(this.armAngleL, -0.52, 0.22 * dt);
      this.bladeRotR = lerp(this.bladeRotR, -0.45, 0.22 * dt);
      this.bladeRotL = lerp(this.bladeRotL, 0.45, 0.22 * dt);
      if (t >= 74) {
        // Stalling against Aegis converts into Purple Guard-Break Bash!
        this.aegisActive = false;
        this.currentPattern = 'AEGIS_SHIELD_BASH';
        this.state = 'WINDUP';
        this.stateTimer = 0;
        this.windupDur = 20;
        this.recoverDur = 28;
        this.isPurpleGuardBreak = true;
        this.isUnblockable = false;
        this.isParryable = false;
        this.moveStartX = this.x;
        this.moveEndX = clamp(this.x + this.facing * 165, 76, WW() - 76);
        Sound.bossWarn(true);
      }
      this.updateParts();
      return;
    }

    if (this.state === 'IDLE') {
      this.hoverY = lerp(this.hoverY, 0, 0.14 * dt);
      this.torsoTilt = lerp(this.torsoTilt, 0, 0.14 * dt);
      this.facing = player.x < this.x ? -1 : 1;
      if (t >= (p2 ? 12 : 18)) {
        if (Math.abs(player.x - this.x) > 220 && Math.random() < 0.5) {
          this.state = 'MOVE';
          this.stateTimer = 0;
        } else {
          this.chooseAttack(player);
        }
      }
    } else if (this.state === 'MOVE') {
      const dir = player.x < this.x ? -1 : 1;
      this.facing = dir;
      this.vx = dir * (p2 ? 4.1 : 3.2);
      this.x = clamp(this.x + this.vx * dt, 68, WW() - 68);
      this.torsoTilt = lerp(this.torsoTilt, 0.16, 0.15 * dt);
      if (Math.abs(player.x - this.x) < 145 || t > 38) {
        this.vx = 0;
        this.chooseAttack(player);
      }
    } else if (this.state === 'WINDUP') {
      const p = clamp(t / this.windupDur, 0, 1);

      if (this.currentPattern === 'TWIN_CROSS_COMBO') {
        if (this.comboStage === 0) {
          this.torsoTilt = lerp(this.torsoTilt, -0.18, 0.22 * dt);
          this.armAngleR = lerp(this.armAngleR, 2.35, 0.24 * dt);
          this.bladeRotR = lerp(this.bladeRotR, 2.55, 0.24 * dt);
          this.armAngleL = lerp(this.armAngleL, -0.46, 0.2 * dt);
          this.bladeRotL = lerp(this.bladeRotL, -0.46, 0.2 * dt);
        } else if (this.comboStage === 1) {
          this.torsoTilt = lerp(this.torsoTilt, 0.12, 0.24 * dt);
          this.armAngleL = lerp(this.armAngleL, -2.2, 0.26 * dt);
          this.bladeRotL = lerp(this.bladeRotL, -2.42, 0.26 * dt);
        } else {
          this.torsoTilt = lerp(this.torsoTilt, -0.22, 0.24 * dt);
          this.armAngleR = lerp(this.armAngleR, 2.2, 0.26 * dt);
          this.armAngleL = lerp(this.armAngleL, -2.2, 0.26 * dt);
          this.bladeRotR = lerp(this.bladeRotR, 2.42, 0.26 * dt);
          this.bladeRotL = lerp(this.bladeRotL, -2.42, 0.26 * dt);
        }
      } else if (this.currentPattern === 'PHANTOM_LUNGE_THRUST') {
        // Brief backstep stance then level piercing crystal blade!
        if (p < 0.45) {
          this.x = clamp(this.x - this.facing * 1.8 * dt, 70, WW() - 70);
          this.moveStartX = this.x;
        }
        this.torsoTilt = lerp(this.torsoTilt, 0.26, 0.2 * dt);
        this.armAngleR = lerp(this.armAngleR, 1.56, 0.24 * dt);
        this.bladeRotR = lerp(this.bladeRotR, 1.57, 0.24 * dt);
        this.armAngleL = lerp(this.armAngleL, -0.95, 0.2 * dt);
        this.bladeRotL = lerp(this.bladeRotL, -1.05, 0.2 * dt);
      } else if (this.currentPattern === 'AERIAL_CRESCENT_DIVE') {
        this.hoverY = lerp(this.hoverY, 88, 0.15 * dt);
        this.torsoTilt = lerp(this.torsoTilt, 0.2, 0.16 * dt);
        this.armAngleR = lerp(this.armAngleR, 2.55, 0.2 * dt);
        this.armAngleL = lerp(this.armAngleL, -2.4, 0.2 * dt);
        this.bladeRotR = lerp(this.bladeRotR, 2.75, 0.2 * dt);
        this.bladeRotL = lerp(this.bladeRotL, -2.65, 0.2 * dt);
        this.moveEndX = clamp(lerp(this.moveEndX, player.x + this.facing * 50, 0.08 * dt), 76, WW() - 76);
      } else if (this.currentPattern === 'TWIN_BOOMERANG_PINCER') {
        this.torsoTilt = lerp(this.torsoTilt, -0.2, 0.2 * dt);
        this.armAngleR = lerp(this.armAngleR, 2.45, 0.22 * dt);
        this.armAngleL = lerp(this.armAngleL, -2.45, 0.22 * dt);
        this.bladeRotR = lerp(this.bladeRotR, 2.55, 0.22 * dt);
        this.bladeRotL = lerp(this.bladeRotL, -2.55, 0.22 * dt);
      } else if (this.currentPattern === 'CRYSTAL_FUNNEL_VOLLEY') {
        this.hoverY = lerp(this.hoverY, 18, 0.14 * dt);
        this.armAngleR = lerp(this.armAngleR, 1.35, 0.18 * dt);
        this.armAngleL = lerp(this.armAngleL, -1.35, 0.18 * dt);
        this.bladeRotR = lerp(this.bladeRotR, 1.35, 0.18 * dt);
        this.bladeRotL = lerp(this.bladeRotL, -1.35, 0.18 * dt);
      } else if (this.currentPattern === 'FUSED_CLEAVER_ARC') {
        this.bladesFused = true;
        if (this.comboStage === 0) {
          this.torsoTilt = lerp(this.torsoTilt, -0.24, 0.2 * dt);
          this.armAngleR = lerp(this.armAngleR, 2.68, 0.22 * dt);
          this.bladeRotR = lerp(this.bladeRotR, 2.86, 0.22 * dt);
        } else {
          this.torsoTilt = lerp(this.torsoTilt, 0.24, 0.24 * dt);
          this.armAngleR = lerp(this.armAngleR, 1.45, 0.24 * dt);
          this.bladeRotR = lerp(this.bladeRotR, 1.62, 0.24 * dt);
          this.moveStartX = this.x;
          this.moveEndX = clamp(this.x + this.facing * 200, 76, WW() - 76);
        }
      } else if (this.currentPattern === 'AEGIS_COUNTER_SLASH') {
        this.torsoTilt = lerp(this.torsoTilt, -0.2, 0.24 * dt);
        this.armAngleR = lerp(this.armAngleR, 2.55, 0.26 * dt);
        this.armAngleL = lerp(this.armAngleL, -2.25, 0.26 * dt);
        this.bladeRotR = lerp(this.bladeRotR, 2.75, 0.26 * dt);
        this.bladeRotL = lerp(this.bladeRotL, -2.45, 0.26 * dt);
      } else if (this.currentPattern === 'AEGIS_SHIELD_BASH') {
        this.torsoTilt = lerp(this.torsoTilt, 0.25, 0.2 * dt);
        this.armAngleR = lerp(this.armAngleR, 0.6, 0.2 * dt);
        this.armAngleL = lerp(this.armAngleL, -0.6, 0.2 * dt);
        this.bladeRotR = lerp(this.bladeRotR, 0.35, 0.2 * dt);
        this.bladeRotL = lerp(this.bladeRotL, -0.35, 0.2 * dt);
      }

      if (p >= 1) {
        this.state = 'ATTACK';
        this.stateTimer = 0;
        this.hitPlayerThisAttack = false;
      }
    } else if (this.state === 'ATTACK') {
      const dmgMult = p2 ? 1.15 : 1.0;

      if (this.currentPattern === 'TWIN_CROSS_COMBO') {
        const dur = 12;
        const p = clamp(t / dur, 0, 1);
        this.x = clamp(this.x + this.facing * 2.1 * dt, 68, WW() - 68);
        if (t < 2) Sound.swordSwing();

        if (this.comboStage === 0) {
          this.armAngleR = lerp(2.35, -0.45, p);
          this.bladeRotR = lerp(2.55, -0.78, p);
          this.ribbonsR.push({ hx: this.handRPos.x, hy: this.handRPos.y, tx: this.tipRPos.x, ty: this.tipRPos.y, life: 7 });
        } else if (this.comboStage === 1) {
          this.armAngleL = lerp(-2.2, 1.45, p);
          this.bladeRotL = lerp(-2.42, 1.78, p);
          this.ribbonsL.push({ hx: this.handLPos.x, hy: this.handLPos.y, tx: this.tipLPos.x, ty: this.tipLPos.y, life: 7 });
        } else {
          this.armAngleR = lerp(2.2, -0.55, p);
          this.armAngleL = lerp(-2.2, 1.55, p);
          this.bladeRotR = lerp(2.42, -0.84, p);
          this.bladeRotL = lerp(-2.42, 1.84, p);
          this.ribbonsR.push({ hx: this.handRPos.x, hy: this.handRPos.y, tx: this.tipRPos.x, ty: this.tipRPos.y, life: 7 });
          this.ribbonsL.push({ hx: this.handLPos.x, hy: this.handLPos.y, tx: this.tipLPos.x, ty: this.tipLPos.y, life: 7 });
        }

        if (p > 0.14 && p < 0.85 && !this.hitPlayerThisAttack) {
          const hitR =
            this.comboStage !== 1
              ? pointToSeg(player.x, player.y - 12, this.handRPos.x, this.handRPos.y, this.tipRPos.x, this.tipRPos.y)
              : 999;
          const hitL =
            this.comboStage !== 0
              ? pointToSeg(player.x, player.y - 12, this.handLPos.x, this.handLPos.y, this.tipLPos.x, this.tipLPos.y)
              : 999;
          if (Math.min(hitR, hitL) < 28) {
            this.hitPlayerThisAttack = true;
            const dVal = Math.round((this.comboStage === 2 ? 22 : 18) * dmgMult);
            player.receiveAttack(dVal, this.facing, this.corePos!.x, this.corePos!.y, true, this, () =>
              this.onParried!(-this.facing)
            );
          }
        }

        if (t >= dur && this.state === 'ATTACK') {
          const maxStages = p2 ? 2 : 1;
          if (this.comboStage < maxStages) {
            this.comboStage++;
            this.facing = player.x < this.x ? -1 : 1;
            this.state = 'WINDUP';
            this.stateTimer = 0;
            this.windupDur = p2 ? 11 : 13;
            this.isParryable = true;
            this.isUnblockable = false;
            Sound.bossWarn(false);
          } else {
            // Depth 2 P2 finisher: 1–2 funnels fire a clean follow-up shot!
            if (p2 && Math.random() < 0.65) {
              this.spawnFunnelSalvo(player, 2, 24);
            }
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
        }
      } else if (this.currentPattern === 'PHANTOM_LUNGE_THRUST') {
        const dur = 15;
        const p = clamp(t / dur, 0, 1);
        const ease = 1 - Math.pow(1 - p, 2.2);
        this.x = lerp(this.moveStartX, this.moveEndX, ease);
        this.armAngleR = 1.56;
        this.bladeRotR = 1.57;
        this.ribbonsR.push({ hx: this.handRPos.x, hy: this.handRPos.y, tx: this.tipRPos.x, ty: this.tipRPos.y, life: 9 });
        if (t < 2) {
          Sound.dash();
          Sound.swordSwing();
          Effects.spawnParticles(this.x, this.corePos!.y, '#99f6ff', 14, 3.6, 1.8);
        }
        if (p > 0.08 && p < 0.88 && !this.hitPlayerThisAttack) {
          const d = pointToSeg(player.x, player.y - 12, this.handRPos.x, this.handRPos.y, this.tipRPos.x, this.tipRPos.y);
          if (d < 28) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(24 * dmgMult), this.facing, this.tipRPos.x, this.tipRPos.y, true, this, () =>
              this.onParried!(-this.facing)
            );
          }
        }
        if (t >= dur && this.state === 'ATTACK') {
          if (p2 && Math.random() < 0.55) {
            this.spawnFunnelSalvo(player, 1, 22);
          }
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (this.currentPattern === 'AERIAL_CRESCENT_DIVE') {
        const dur = 16;
        const p = clamp(t / dur, 0, 1);
        this.x = lerp(this.moveStartX, this.moveEndX, p);
        this.hoverY = lerp(88, 0, p * p);
        this.armAngleR = lerp(2.55, -0.5, p);
        this.armAngleL = lerp(-2.4, 1.35, p);
        this.bladeRotR = lerp(2.7, -0.6, p);
        this.bladeRotL = lerp(-2.6, 1.5, p);
        this.ribbonsR.push({ hx: this.handRPos.x, hy: this.handRPos.y, tx: this.tipRPos.x, ty: this.tipRPos.y, life: 8 });
        this.ribbonsL.push({ hx: this.handLPos.x, hy: this.handLPos.y, tx: this.tipLPos.x, ty: this.tipLPos.y, life: 8 });
        if (t < 2) Sound.swordSwing();
        if (p > 0.2 && p < 0.9 && !this.hitPlayerThisAttack) {
          const dR = pointToSeg(player.x, player.y - 12, this.handRPos.x, this.handRPos.y, this.tipRPos.x, this.tipRPos.y);
          const dL = pointToSeg(player.x, player.y - 12, this.handLPos.x, this.handLPos.y, this.tipLPos.x, this.tipLPos.y);
          if (Math.min(dR, dL) < 30) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(25 * dmgMult), this.facing, this.corePos!.x, this.corePos!.y, true, this, () =>
              this.onParried!(-this.facing)
            );
          }
        }
        if (t >= dur && this.state === 'ATTACK') {
          Sound.bossStep();
          Effects.addShockwave(this.x, gy, '#66eeff', 100, 2);
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (this.currentPattern === 'TWIN_BOOMERANG_PINCER') {
        if (t < 2) {
          this.bladesDetached = true;
          Sound.swordSwing();
          Sound.dash();
          const f = this.facing;
          this.boomerangs.push(
            {
              x: this.handRPos.x,
              y: gy - 34,
              startX: this.x + f * 30,
              turnX: clamp(this.x + f * 380, 55, WW() - 55),
              outY: gy - 34,
              retY: gy - 68,
              rot: 0,
              rotSpd: f * 0.48,
              timer: 0,
              outDur: 40,
              retDur: 42,
              isLong: true,
              dmg: Math.round(22 * dmgMult),
              disrupted: false,
              hitPlayer: false,
            },
            {
              x: this.handLPos.x,
              y: gy - 82,
              startX: this.x - f * 20,
              turnX: clamp(this.x - f * 260, 55, WW() - 55),
              outY: gy - 84,
              retY: gy - 30,
              rot: 0,
              rotSpd: -f * 0.55,
              timer: 0,
              outDur: 36,
              retDur: 46,
              isLong: false,
              dmg: Math.round(19 * dmgMult),
              disrupted: false,
              hitPlayer: false,
            }
          );
        }
        if (t >= 18) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (this.currentPattern === 'CRYSTAL_FUNNEL_VOLLEY') {
        // Funnels handle their staggered aim & shot autonomously; boss poses cleanly
        this.hoverY = lerp(this.hoverY, 14, 0.14 * dt);
        if (t >= 16) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (this.currentPattern === 'FUSED_CLEAVER_ARC') {
        this.bladesFused = true;
        if (this.comboStage === 0) {
          const dur = 15;
          const p = clamp(t / dur, 0, 1);
          this.armAngleR = lerp(2.68, -0.45, p);
          this.bladeRotR = lerp(2.82, -0.55, p);
          this.ribbonsR.push({ hx: this.handRPos.x, hy: this.handRPos.y, tx: this.tipRPos.x, ty: this.tipRPos.y, life: 8 });
          if (t < 2) Sound.swordSwing();
          if (p > 0.15 && p < 0.85 && !this.hitPlayerThisAttack) {
            const d = pointToSeg(player.x, player.y - 12, this.handRPos.x, this.handRPos.y, this.tipRPos.x, this.tipRPos.y);
            if (d < 34) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(26 * dmgMult), this.facing, this.tipRPos.x, this.tipRPos.y, true, this, () =>
                this.onParried!(-this.facing)
              );
            }
          }
          if (t >= dur && this.state === 'ATTACK') {
            // Unparried -> follow-up Red Unblockable horizontal cleave dash!
            this.comboStage = 1;
            this.facing = player.x < this.x ? -1 : 1;
            this.state = 'WINDUP';
            this.stateTimer = 0;
            this.windupDur = 16;
            this.isParryable = false;
            this.isUnblockable = true;
            this.isPurpleGuardBreak = false;
            Sound.bossWarn(true);
          }
        } else {
          const dur = 14;
          const p = clamp(t / dur, 0, 1);
          this.x = lerp(this.moveStartX, this.moveEndX, 1 - Math.pow(1 - p, 2));
          this.armAngleR = lerp(1.45, -0.65, p);
          this.bladeRotR = lerp(1.55, -0.75, p);
          this.ribbonsR.push({ hx: this.handRPos.x, hy: this.handRPos.y, tx: this.tipRPos.x, ty: this.tipRPos.y, life: 9 });
          if (t < 2) {
            Sound.dash();
            Sound.swordSwing();
          }
          if (p > 0.1 && p < 0.88 && !this.hitPlayerThisAttack) {
            const d = pointToSeg(player.x, player.y - 12, this.handRPos.x, this.handRPos.y, this.tipRPos.x, this.tipRPos.y);
            if (d < 34) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(28 * dmgMult), this.facing, this.tipRPos.x, this.tipRPos.y, false, this);
            }
          }
          if (t >= dur && this.state === 'ATTACK') {
            this.bladesFused = false;
            this.state = 'RECOVER';
            this.stateTimer = 0;
          }
        }
      } else if (this.currentPattern === 'AEGIS_COUNTER_SLASH') {
        const dur = 14;
        const p = clamp(t / dur, 0, 1);
        this.x = clamp(this.x + this.facing * 2.5 * dt, 68, WW() - 68);
        this.armAngleR = lerp(2.55, -0.35, p);
        this.armAngleL = lerp(-2.25, 1.35, p);
        this.bladeRotR = lerp(2.75, -0.72, p);
        this.bladeRotL = lerp(-2.45, 1.65, p);
        this.ribbonsR.push({ hx: this.handRPos.x, hy: this.handRPos.y, tx: this.tipRPos.x, ty: this.tipRPos.y, life: 7 });
        this.ribbonsL.push({ hx: this.handLPos.x, hy: this.handLPos.y, tx: this.tipLPos.x, ty: this.tipLPos.y, life: 7 });
        if (t < 2) Sound.swordSwing();
        if (p > 0.1 && p < 0.85 && !this.hitPlayerThisAttack) {
          const dR = pointToSeg(player.x, player.y - 12, this.handRPos.x, this.handRPos.y, this.tipRPos.x, this.tipRPos.y);
          const dL = pointToSeg(player.x, player.y - 12, this.handLPos.x, this.handLPos.y, this.tipLPos.x, this.tipLPos.y);
          if (Math.min(dR, dL) < 32) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(25 * dmgMult), this.facing, this.corePos!.x, this.corePos!.y, true, this, () => {
              this.addPosture!(58);
              Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 16, '見切り返し!! +58体幹', '#ffe066', 25);
              if (this.state === 'STAGGER') return;
              this.state = 'RECOVER';
              this.stateTimer = 0;
              this.recoverDur = 36;
            });
          }
        }
        if (t >= dur && this.state === 'ATTACK') {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (this.currentPattern === 'AEGIS_SHIELD_BASH') {
        const dur = 18;
        const p = clamp(t / dur, 0, 1);
        this.x = lerp(this.moveStartX, this.moveEndX, 1 - Math.pow(1 - p, 2));
        if (t < 2) Sound.dash();
        if (p < 0.85 && !this.hitPlayerThisAttack) {
          if (Math.abs(player.x - this.x) < 52 && Math.abs(player.y - GY()) < 48) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(26 * dmgMult), this.facing, this.x, GY() - 24, false, this, null, {
              purpleGuardBreak: true,
              stunFrames: 40,
            });
          }
        }
        if (t >= dur) {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (this.state === 'RECOVER') {
      this.hoverY = lerp(this.hoverY, 0, 0.14 * dt);
      this.torsoTilt = lerp(this.torsoTilt, 0, 0.14 * dt);
      this.armAngleR = lerp(this.armAngleR, 0.48, 0.14 * dt);
      this.armAngleL = lerp(this.armAngleL, -0.46, 0.14 * dt);
      this.bladeRotR = lerp(this.bladeRotR, 0.48, 0.14 * dt);
      this.bladeRotL = lerp(this.bladeRotL, -0.46, 0.14 * dt);
      this.bladesFused = false;
      this.vx *= Math.pow(0.84, dt);
      this.x = clamp(this.x + this.vx * dt, 68, WW() - 68);
      if (t >= this.recoverDur) {
        this.vx = 0;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    }

    this.updateParts();
  },

  draw(ctx: CanvasRenderingContext2D, gameState?: string) {
    this.initSprites();
    const p2 = this.phase === 2;
    const sp = p2 ? spritesP2! : spritesP1!;
    const gy = GY();
    const dir = this.facing;
    const coreY = this.corePos!.y;
    const isPortraitPreview = gameState === 'TITLE';

    // 1. Ground shadow & ambient crystal motes
    const shadowScale = clamp(1 - this.hoverY / 240, 0.38, 1);
    ctx.fillStyle = `rgba(6, 12, 24, ${(0.5 * shadowScale).toFixed(2)})`;
    ctx.fillRect(Math.round(this.x - 48 * shadowScale), gy - 2, Math.round(96 * shadowScale), 5);

    if (!isPortraitPreview) {
      for (const ai of this.afterimages) {
        ctx.save();
        ctx.globalAlpha = clamp(ai.alpha, 0, 0.45);
        ctx.translate(Math.round(ai.x), Math.round(ai.coreY));
        ctx.rotate(ai.torsoTilt * ai.facing);
        ctx.scale(ai.facing < 0 ? 1 : -1, 1);
        ctx.drawImage(sp.torso, Math.round(-sp.torso.width / 2), -30);
        ctx.restore();
      }
    }

    // Lower Spear Thruster Trails & Ambient Floating Motes
    for (const tr of this.thrusterTrails) {
      const a = clamp(tr.life / tr.maxLife, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * 0.72;
      ctx.fillStyle = p2 ? '#ffe078' : '#70f4ff';
      ctx.fillRect(Math.round(tr.x - tr.size / 2), Math.round(tr.y - tr.size / 2), tr.size, tr.size + 3);
      ctx.restore();
    }

    const moteBase = this.hoverPhase * 0.65;
    for (let m = 0; m < 6; m++) {
      const mx = this.x + Math.sin(moteBase + m * 1.35) * 44;
      const my = coreY + 46 - ((moteBase * 18 + m * 28) % 130);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.48 + Math.sin(this.hoverPhase * 2 + m) * 0.22;
      ctx.fillStyle = p2 && m % 2 === 0 ? '#ffe078' : '#8ef7ff';
      ctx.fillRect(Math.round(mx), Math.round(my), 2, 2);
      ctx.restore();
    }

    // 2. [Phase 2 Only] 8 Dynamic Translucent Geometric Crystal Star Wings (蒼金星翼)
    if (p2) {
      ctx.save();
      ctx.translate(Math.round(this.x), Math.round(coreY - 4));
      ctx.rotate(this.torsoTilt * dir * 0.75);
      const wingSpreadBoost =
        this.state === 'PHASE_CHANGE' || this.currentPattern === 'AERIAL_CRESCENT_DIVE'
          ? 0.22
          : this.state === 'WINDUP'
            ? 0.12
            : 0;
      const wingAngles = [-0.95, -0.52, -0.14, 0.28];
      const wingLengths = [118, 134, 108, 86];
      const wingWidths = [20, 22, 17, 14];

      for (const side of [-1, 1]) {
        for (let w = 0; w < 4; w++) {
          const flutter = Math.sin(this.hoverPhase * 1.35 + w * 0.75) * 0.065;
          const ang = wingAngles[w] - wingSpreadBoost + flutter;
          const len = wingLengths[w];
          const wid = wingWidths[w];

          ctx.save();
          ctx.scale(side, 1);
          ctx.rotate(ang);

          // Translucent crystal feather body
          ctx.fillStyle = w % 2 === 0 ? 'rgba(92, 232, 255, 0.22)' : 'rgba(255, 222, 118, 0.18)';
          ctx.strokeStyle = w % 2 === 0 ? 'rgba(255, 226, 130, 0.85)' : 'rgba(164, 248, 255, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(14 + len * 0.36, -wid);
          ctx.lineTo(14 + len, -wid * 0.15);
          ctx.lineTo(14 + len * 0.42, wid * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Luminous inner star spine
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(245, 255, 255, 0.65)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(18, 0);
          ctx.lineTo(14 + len * 0.88, -wid * 0.12);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // 3. Funnel Aim Telegraphs
    if (!isPortraitPreview) {
      for (const fs of this.funnelShots) {
        if (!fs.fired && fs.aimTimer > 0) {
          const ap = clamp(fs.aimTimer / fs.aimDur, 0, 1);
          ctx.save();
          ctx.strokeStyle = ap > 0.72 ? 'rgba(255, 224, 96, 0.86)' : 'rgba(102, 238, 255, 0.52)';
          ctx.lineWidth = ap > 0.72 ? 2.2 : 1.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(fs.x, fs.y);
          ctx.lineTo(fs.tx, fs.ty);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 4. Multi-layered Sword Slash Ribbons
    const drawRibbons = (ribbons: BladeRibbonSample[], col: string) => {
      for (const r of ribbons) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(r.life / 10, 0, 1) * 0.58;
        ctx.strokeStyle = col;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(r.hx, r.hy);
        ctx.lineTo(r.tx, r.ty);
        ctx.stroke();
        ctx.strokeStyle = p2 ? '#fff4cc' : '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(r.hx, r.hy);
        ctx.lineTo(r.tx, r.ty);
        ctx.stroke();
        ctx.restore();
      }
    };
    drawRibbons(this.ribbonsL, p2 ? '#80f4ff' : '#48ddff');
    drawRibbons(this.ribbonsR, p2 ? '#ffe078' : '#88f4ff');

    // 5. Articulated Arm + Symmetric Gauntlet Twin-Blade Helper
    const drawArmAndBlade = (
      shoulder: { x: number; y: number },
      hand: { x: number; y: number },
      tip: { x: number; y: number },
      bladeSpr: HTMLCanvasElement | null
    ) => {
      const armAng = Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x) - Math.PI / 2;
      ctx.save();
      ctx.translate(Math.round(shoulder.x), Math.round(shoulder.y));
      ctx.rotate(armAng);
      ctx.drawImage(sp.armSeg, Math.round(-sp.armSeg.width / 2), 0);
      ctx.restore();

      if (bladeSpr) {
        const bAng = Math.atan2(tip.y - hand.y, tip.x - hand.x) - Math.PI / 2;
        ctx.save();
        ctx.translate(Math.round(hand.x), Math.round(hand.y));
        ctx.rotate(bAng);
        // -34 offset nests the forearm seamlessly inside the blade's U-shaped upper recess
        ctx.drawImage(bladeSpr, Math.round(-bladeSpr.width / 2), -34);

        // Additive luminous edge refraction streak down the crystal blade spine
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.34 + Math.sin(this.hoverPhase * 1.8) * 0.12;
        ctx.fillStyle = p2 ? '#ffe896' : '#aef9ff';
        ctx.fillRect(-1, -4, 2, bladeSpr.height - 44);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(Math.round(shoulder.x), Math.round(shoulder.y - 4));
      ctx.scale(shoulder.x < this.x ? 1 : -1, 1);
      ctx.drawImage(sp.pauldron, Math.round(-sp.pauldron.width / 2), -16);
      ctx.restore();
    };

    const leftBlade = this.bladesDetached || this.bladesFused ? null : sp.twinBlade;
    const rightBlade = this.bladesDetached
      ? null
      : this.bladesFused
        ? sp.fusedCleaver
        : sp.twinBlade;

    drawArmAndBlade(this.shoulderLPos, this.handLPos, this.tipLPos, leftBlade);

    // 6. Orbiting Faceted Prism Funnels
    const funnelCount = p2 ? 5 : 3;
    for (let i = 0; i < funnelCount; i++) {
      const f = this.funnels[i];
      if (!f) continue;
      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.rotate(Math.sin(f.ang) * 0.22);
      if (f.flash > 0) ctx.filter = 'brightness(2.0)';
      ctx.drawImage(sp.crystalShard, -Math.floor(sp.crystalShard.width / 2), -Math.floor(sp.crystalShard.height / 2));
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = f.flash > 0 ? 0.65 : 0.28;
      ctx.strokeStyle = p2 ? '#ffe078' : '#8ef7ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 14, f.ang, f.ang + Math.PI * 1.15);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Lower Integrated Hollow-Center Crystal Ring & Twin Parallel Spears
    const ringScreenY = coreY + 62;
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(coreY + 12));

    // Rotating luminous ring inside the hollow crystal cavity
    ctx.save();
    ctx.translate(0, 42);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = p2 ? 'rgba(255, 224, 110, 0.72)' : 'rgba(110, 245, 255, 0.68)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, this.ringAngle, this.ringAngle + Math.PI * 1.25);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, -this.ringAngle * 1.5, -this.ringAngle * 1.5 + Math.PI * 1.1);
    ctx.stroke();
    ctx.restore();

    if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';
    ctx.drawImage(sp.lowerChassis, Math.round(-sp.lowerChassis.width / 2), 0);
    ctx.restore();

    // 8. Slender Inverted-Triangle Torso, Double-V Waist & Tall Crown Head
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(coreY));
    ctx.rotate(this.torsoTilt * dir);
    ctx.scale(dir < 0 ? 1 : -1, 1);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';
    ctx.drawImage(sp.torso, Math.round(-sp.torso.width / 2), -32);
    const crownBroken = this.partBreaker?.isBroken('CROWN') ?? false;
    const headSpr = crownBroken ? sp.headBroken : sp.head;
    ctx.drawImage(headSpr, Math.round(-headSpr.width / 2), -98);

    // Additive pulsing chest core double-ring & diamond eye aura
    ctx.globalCompositeOperation = 'lighter';
    const corePulse = 0.55 + Math.sin(this.hoverPhase * 1.9) * 0.25;
    ctx.strokeStyle = p2 ? `rgba(255, 224, 112, ${corePulse.toFixed(2)})` : `rgba(110, 245, 255, ${corePulse.toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + Math.sin(this.hoverPhase * 2.2) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(220, 254, 255, ${(corePulse * 0.45).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -40, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawArmAndBlade(this.shoulderRPos, this.handRPos, this.tipRPos, rightBlade);

    // 9. Upgraded Aegis Crystal Mirror Shield (蒼晶鏡盾)
    if (this.aegisActive && this.state === 'AEGIS_STANCE') {
      const sx = this.x + dir * 40;
      const pulse = 0.8 + Math.sin(this.hoverPhase * 4) * 0.2;
      ctx.save();
      ctx.translate(Math.round(sx), Math.round(coreY + 4));
      // Outer faceted translucent barrier
      ctx.fillStyle = 'rgba(102, 238, 255, 0.24)';
      ctx.strokeStyle = '#ffe078';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -54);
      ctx.lineTo(dir * 18, -18);
      ctx.lineTo(dir * 20, 22);
      ctx.lineTo(0, 56);
      ctx.lineTo(-dir * 11, 20);
      ctx.lineTo(-dir * 11, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner crystal facet & golden rune lattice
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(180, 252, 255, ${(0.72 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -42);
      ctx.lineTo(dir * 10, 0);
      ctx.lineTo(0, 42);
      ctx.lineTo(-dir * 6, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-dir * 10, 0);
      ctx.lineTo(dir * 18, 0);
      ctx.stroke();
      ctx.restore();
    }

    // 10. Spinning Detached Boomerang Saw-Blades (Unified Gauntlet Blades + Orbital Halo)
    for (const bm of this.boomerangs) {
      ctx.save();
      ctx.translate(Math.round(bm.x), Math.round(bm.y));

      // Luminous slash ring & trailing afterimage
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p2 ? 'rgba(255, 224, 110, 0.72)' : 'rgba(110, 245, 255, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, bm.isLong ? 38 : 32, bm.rot, bm.rot + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.rotate(bm.rot - bm.rotSpd * 1.4);
      ctx.drawImage(sp.twinBlade, Math.round(-sp.twinBlade.width / 2), Math.round(-sp.twinBlade.height / 2));
      ctx.restore();

      ctx.rotate(bm.rot);
      ctx.drawImage(sp.twinBlade, Math.round(-sp.twinBlade.width / 2), Math.round(-sp.twinBlade.height / 2));
      ctx.restore();
    }

    // 11. Fired Faceted Crystal Funnel Bolts (Yellow Parryable)
    for (const fs of this.funnelShots) {
      if (!fs.fired) continue;
      for (let ti = 0; ti < fs.trail.length; ti++) {
        const tp = fs.trail[ti];
        const a = ((ti + 1) / fs.trail.length) * 0.55;
        ctx.fillStyle = fs.reflected ? `rgba(255, 224, 102, ${a.toFixed(2)})` : `rgba(102, 238, 255, ${a.toFixed(2)})`;
        ctx.fillRect(Math.round(tp.x - 2), Math.round(tp.y - 2), 4, 4);
      }
      const boltAng = Math.atan2(fs.vy, fs.vx);
      ctx.save();
      ctx.translate(Math.round(fs.x), Math.round(fs.y));
      ctx.rotate(fs.reflected ? Math.atan2(coreY - fs.y, this.x - fs.x) : boltAng);
      ctx.fillStyle = fs.reflected ? '#88f4ff' : '#ffe855';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(0, -6);
      ctx.lineTo(-9, 0);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -2, 8, 4);
      ctx.restore();
    }

    // 12. Subtle hollow-ring anchor shadow spark on ground line (avoid unused variable lint on ringScreenY)
    if (ringScreenY > 0 && this.state === 'AERIAL_CRESCENT_DIVE' && this.hoverY > 12) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#70f4ff';
      ctx.fillRect(Math.round(this.x - 16), gy - 2, 32, 2);
      ctx.restore();
    }

    // 13. Windup Telegraphs
    if (this.state === 'WINDUP') {
      const p = clamp((this.stateTimer ?? 0) / this.windupDur, 0, 1);
      const tone = this.isPurpleGuardBreak ? 'PURPLE' : this.isUnblockable ? 'RED' : 'YELLOW';
      BossUtil.drawTelegraphRing(ctx, this.corePos!.x, this.headPos!.y - 28, p, tone);

      if (this.currentPattern === 'AEGIS_SHIELD_BASH') {
        const minX = Math.min(this.moveStartX, this.moveEndX) - 45;
        const maxX = Math.max(this.moveStartX, this.moveEndX) + 45;
        BossUtil.drawDangerZone(ctx, (minX + maxX) / 2, gy, maxX - minX, 34, p, 'PURPLE');
      } else if (this.currentPattern === 'PHANTOM_LUNGE_THRUST' && p > 0.35) {
        const minX = Math.min(this.moveStartX, this.moveEndX);
        const maxX = Math.max(this.moveStartX, this.moveEndX);
        BossUtil.drawDangerZone(ctx, (minX + maxX) / 2, gy, maxX - minX + 70, 30, (p - 0.35) / 0.65, 'YELLOW');
      }
    }
  },
};
