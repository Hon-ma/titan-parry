import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, HitTarget, PlayerInterface, WireTarget } from '../types';
import { BossUtil } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface ExhaustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  tinted: boolean;
}

interface SlimeDrop {
  x: number;
  y: number;
  vy: number;
  len: number;
  life: number;
}

interface SlimeTrailNode {
  x: number;
  w: number;
  life: number;
  maxLife: number;
  hasGlint: boolean;
}

interface TankSnailSprites {
  turret: HTMLCanvasElement;
  mainCannon: HTMLCanvasElement;
  exhaustPipeFar: HTMLCanvasElement;
  exhaustPipeNear: HTMLCanvasElement;
  skirtArmor: HTMLCanvasElement;
  treadHousing: HTMLCanvasElement;
  roadWheelLarge: HTMLCanvasElement;
  roadWheelSmall: HTMLCanvasElement;
  sprocketWheel: HTMLCanvasElement;
  snailHead: HTMLCanvasElement;
  snailTail: HTMLCanvasElement;
  eyeOrb: HTMLCanvasElement;
}

let sprites: TankSnailSprites | null = null;

function buildTankSnailSprites(): TankSnailSprites {
  // Heavy rusted iron + dark charcoal steel + oxidized red-rust (altShades) + emerald glow
  const ironShades = [
    [22, 26, 32],
    [40, 46, 54],
    [68, 76, 86],
    [116, 126, 136],
  ];
  const darkIronShades = [
    [14, 17, 22],
    [26, 31, 38],
    [46, 52, 60],
    [78, 86, 94],
  ];
  const rustShades = [
    [62, 22, 16],
    [104, 38, 22],
    [152, 60, 32],
    [194, 92, 46],
  ];
  const slimeShades = [
    [10, 42, 40],
    [18, 84, 74],
    [38, 158, 130],
    [112, 240, 200],
  ];
  const glowEmerald = [42, 232, 170];
  const glowBright = [196, 255, 238];

  const isRustNoise = (x: number, y: number, seed = 0) => {
    const h = Math.sin(x * 12.9898 + y * 78.233 + seed * 31.7) * 43758.5453;
    return h - Math.floor(h);
  };

  // 1. Brutalist Riveted Heavy Tank Turret Shell (166 x 84, authored facing RIGHT +X)
  const turret = PixelArt.buildPart(
    166,
    84,
    (x, y, w, h) => {
      // Top cupola hatch dome (rear-center)
      const inCupola =
        y >= 6 &&
        y <= 24 &&
        x >= 44 &&
        x <= 94 &&
        x >= 44 + Math.max(0, 14 - y) * 0.7 &&
        x <= 94 - Math.max(0, 14 - y) * 0.6;
      if (inCupola) {
        // Commander periscope emerald slit facing forward (+X)
        if (y >= 12 && y <= 15 && x >= 76 && x <= 88) {
          return { type: 'GLOW', bright: x >= 80 && x <= 85 && y >= 13 && y <= 14 };
        }
        if (y === 10 || y === 21) return { shade: 0.14 };
        if (x === 56 || x === 68) return { shade: 0.22 };
        if ((y === 18 || y === 22) && x % 8 === 0) return { type: 'GOLD', shade: 0.78 };
        if (y <= 9) return { shade: 0.92 };
        const rust = isRustNoise(Math.floor(x / 3), Math.floor(y / 3), 1) > 0.78;
        if (rust) return { type: 'GOLD', shade: 0.68 - y / 90 };
        return { shade: clamp(0.84 - (y - 6) / 48 - (94 - x) * 0.004, 0.2, 0.94) };
      }

      // Main armored turret hull: sloped front glacis (+X), chunky bustle rear (-X)
      const topY = x < 34 ? 26 + (34 - x) * 0.22 : x > 122 ? 22 + (x - 122) * 0.56 : 22;
      const botY = 78;
      const leftX = y < 44 ? 14 + (44 - y) * 0.28 : 10 + (y - 44) * 0.16;
      const rightX = y < 48 ? 148 + (y - 22) * 0.26 : 155 - (y - 48) * 0.22;
      if (y < topY || y > botY || x < leftX || x > rightX) return null;

      // Mantlet reinforcement cheek housing where main barrel mounts
      if (x >= 132 && x <= 156 && y >= 34 && y <= 62) {
        if (y <= 36 || y >= 60 || x <= 134) return { shade: 0.14 };
        if (Math.abs(y - 48) <= 3 && x >= 146) return { type: 'GLOW', bright: true };
        if ((y === 39 || y === 57) && x % 6 === 0) return { shade: 0.96 };
        const r = isRustNoise(Math.floor(x / 2), Math.floor(y / 3), 9) > 0.74;
        if (r) return { type: 'GOLD', shade: 0.62 };
        return { shade: clamp(0.76 - (y - 34) / 46, 0.24, 0.9) };
      }

      // Armored recessed emerald reactor slit on lower rear-flank
      if (x >= 30 && x <= 58 && y >= 55 && y <= 61) {
        if (y === 55 || y === 61 || x === 30 || x === 58) return { shade: 0.1 };
        if ((x - 32) % 7 === 0) return { shade: 0.16 };
        return { type: 'GLOW', bright: y === 58 };
      }

      // Heavy rear bustle ammo-grill louver bars
      if (x >= 16 && x <= 38 && y >= 34 && y <= 49) {
        if (y % 4 === 0) return { shade: 0.08 };
        return { shade: 0.36 };
      }

      // Welded armor seam grooves dividing turret plates
      if (
        Math.abs(x - 62) <= 0.6 ||
        Math.abs(x - 108) <= 0.6 ||
        Math.abs(y - 44) <= 0.6 ||
        (y >= 64 && y <= 65)
      ) {
        return { shade: 0.12 };
      }

      // Industrial stencil vertical markings near center panel ("VII" vibe)
      if (y >= 31 && y <= 39 && (x === 74 || x === 75 || x === 81 || x === 82 || x === 88 || x === 89)) {
        return { type: 'GOLD', shade: 0.88 };
      }

      // Crisp rivet studs along seams & top/bottom rims
      const onRivetBand =
        (Math.abs(y - 28) <= 1 && x % 10 === 0 && x > 26 && x < 126) ||
        (Math.abs(y - 71) <= 1 && x % 11 === 0 && x > 20 && x < 142) ||
        (Math.abs(x - 66) <= 1 && y % 9 === 0 && y > 26 && y < 74) ||
        (Math.abs(x - 112) <= 1 && y % 9 === 0 && y > 26 && y < 74);
      if (onRivetBand) {
        return { shade: 0.96 };
      }

      // Drip red-rust streaks running vertically down from rivets & roof rim
      const rustCol = Math.sin(x * 0.43 + 1.2) + Math.sin(x * 1.13);
      const dripLen = 14 + ((x * 17) % 24);
      if (rustCol > 0.72 && y - topY < dripLen && isRustNoise(x, Math.floor(y / 2), 3) > 0.35) {
        return { type: 'GOLD', shade: clamp(0.82 - (y - topY) / 48, 0.25, 0.92) };
      }
      // Rust pooling along bottom seam & rear corrosion
      if (botY - y < 9 && isRustNoise(Math.floor(x / 2), Math.floor(y / 2), 5) > 0.46) {
        return { type: 'GOLD', shade: 0.56 - (botY - y) * 0.02 };
      }
      // Broad corrosion patches
      if (isRustNoise(Math.floor(x / 5), Math.floor(y / 4), 2) > 0.78) {
        return { type: 'GOLD', shade: clamp(0.74 - (y / h) * 0.42, 0.24, 0.86) };
      }

      // Top highlight bevel & lower dark ambient occlusion
      if (y - topY <= 2.4) return { shade: 0.95 };
      if (botY - y <= 4.0) return { shade: 0.18 };
      const faceLight = x > 108 ? 0.78 : x > 62 ? 0.66 : 0.48;
      return { shade: clamp(faceLight - ((y - 22) / 62) * 0.42, 0.14, 0.92) };
    },
    {
      shades: ironShades,
      altShades: rustShades,
      glowCol: glowEmerald,
      brightCol: glowBright,
      outlineCol: [10, 12, 16],
      cracks: [
        { x: 48, y: 26, dx: 0.35, dy: 1, len: 18 },
        { x: 96, y: 28, dx: -0.25, dy: 1, len: 22 },
        { x: 120, y: 52, dx: 0.3, dy: 0.8, len: 14, glow: true },
      ],
    }
  );

  // 2. Long Heavy Tank Main Cannon Barrel (136 x 30, pivot at left x=14, y=15)
  const mainCannon = PixelArt.buildPart(
    136,
    30,
    (x, y) => {
      // Rear breech mount collar
      if (x >= 2 && x <= 20 && y >= 5 && y <= 25) {
        if (y <= 7 || y >= 23) return { shade: 0.18 };
        if (x === 10 || x === 18) return { shade: 0.92 };
        return { shade: clamp(0.8 - (y - 5) / 22, 0.2, 0.92) };
      }
      // Thick armored recoil jacket
      if (x >= 20 && x <= 52 && y >= 8 && y <= 22) {
        if (y === 8 || y === 22) return { shade: 0.14 };
        if (x === 34 || x === 50) return { type: 'GOLD', shade: 0.72 };
        if (isRustNoise(Math.floor(x / 3), Math.floor(y / 2), 11) > 0.75) {
          return { type: 'GOLD', shade: 0.62 };
        }
        return { shade: clamp(0.88 - (y - 8) / 16, 0.22, 0.95) };
      }
      // Bore evacuator bulge (排煙エジェクター)
      if (x >= 68 && x <= 90 && y >= 7 && y <= 23) {
        if (x === 68 || x === 90) return { shade: 0.2 };
        if (y >= 11 && y <= 14 && (x === 74 || x === 84)) return { type: 'GLOW', bright: false };
        if (isRustNoise(Math.floor(x / 2), Math.floor(y / 2), 13) > 0.76) {
          return { type: 'GOLD', shade: 0.58 };
        }
        return { shade: clamp(0.9 - Math.abs(y - 12) / 14, 0.2, 0.96) };
      }
      // Slotted heavy muzzle brake (マズルブレーキ) at tip
      if (x >= 112 && x <= 133 && y >= 5 && y <= 25) {
        // Side vent cutouts
        if ((x >= 116 && x <= 120) || (x >= 124 && x <= 128)) {
          if (y >= 11 && y <= 19) return { type: 'GLOW', bright: y >= 13 && y <= 17 };
        }
        if (x >= 130 && y >= 10 && y <= 20) return { shade: 0.08 };
        if (x === 112 || x === 122) return { type: 'GOLD', shade: 0.78 };
        return { shade: clamp(0.85 - (y - 5) / 22, 0.18, 0.94) };
      }
      // Main long tapered tube
      if (x >= 52 && x <= 112 && y >= 10 && y <= 20) {
        if (y <= 11) return { shade: 0.94 };
        if (y >= 19) return { shade: 0.16 };
        if ((x === 60 || x === 98 || x === 108) && y >= 10 && y <= 20) {
          return { type: 'GOLD', shade: 0.72 };
        }
        return { shade: clamp(0.84 - (y - 10) / 12, 0.22, 0.92) };
      }
      return null;
    },
    {
      shades: ironShades,
      altShades: rustShades,
      glowCol: glowEmerald,
      brightCol: glowBright,
      outlineCol: [10, 12, 16],
    }
  );

  // 3. Exhaust Chimney Stacks (far darker & near corroded iron)
  const makeExhaustPipe = (dark: boolean) =>
    PixelArt.buildPart(
      26,
      64,
      (x, y) => {
        // Flared soot-blackened rain cap/rim at top
        if (y >= 4 && y <= 10 && x >= 5 && x <= 21) {
          if (y <= 5) return { shade: 0.12 };
          return { shade: dark ? 0.26 : 0.45 };
        }
        // Main exhaust tube with corrugated heat shield
        if (y >= 10 && y <= 58 && x >= 7 && x <= 19) {
          if (y >= 22 && y <= 46 && y % 4 === 0) return { shade: 0.16 };
          if (y >= 50) return { type: 'GOLD', shade: 0.72 };
          if (y >= 16 && y <= 20 && x >= 11 && x <= 15) return { type: 'GLOW', bright: false };
          if (isRustNoise(Math.floor(x / 2), Math.floor(y / 3), dark ? 21 : 22) > 0.65) {
            return { type: 'GOLD', shade: dark ? 0.48 : 0.72 };
          }
          return { shade: clamp((dark ? 0.56 : 0.78) - (x - 7) / 18, 0.18, 0.9) };
        }
        return null;
      },
      {
        shades: dark ? darkIronShades : ironShades,
        altShades: rustShades,
        glowCol: glowEmerald,
        brightCol: glowBright,
        outlineCol: [10, 12, 16],
      }
    );

  // 4. Side Armored Skirt Plates (196 x 48) with jagged corroded bottom & emerald slime seepage
  const skirtArmor = PixelArt.buildPart(
    196,
    48,
    (x, y) => {
      if (x < 6 || x > 190 || y < 5) return null;
      // Sloped front and rear fender chamfer
      if (x < 22 && y < 5 + (22 - x) * 0.9) return null;
      if (x > 174 && y < 5 + (x - 174) * 0.9) return null;

      // Corroded jagged bottom edge per segment
      const seg = Math.floor((x - 6) / 36);
      const localX = (x - 6) % 36;
      const notch =
        Math.sin(x * 0.24 + seg * 1.7) * 4 +
        Math.cos(x * 0.61) * 2.5 +
        (seg === 2 ? -3 : 0);
      const maxY = 39 + notch;
      if (y > maxY) return null;

      // Deep dark panel split gaps between the 5 riveted skirt plates
      if (localX <= 1 && y >= 10 && x > 14 && x < 180) {
        if (y > 24 && y % 5 <= 2) return { type: 'GLOW', bright: false };
        return null;
      }

      // Glistening emerald slime weeping right along bottom corroded edges
      if (maxY - y <= 3.5 && isRustNoise(Math.floor(x / 3), Math.floor(y / 2), 33) > 0.42) {
        return { type: 'GLOW', bright: maxY - y <= 1.4 };
      }

      // Top angled armored lip & rivets
      if (y <= 8) return { shade: 0.94 };
      if (y >= 11 && y <= 13 && localX % 9 === 4) return { shade: 0.96 };
      if (y >= 30 && y <= 32 && localX % 12 === 6) return { shade: 0.92 };

      // Vertical red-rust streaks running heavily across lower skirts
      const rustScore =
        (y / 44) * 0.55 + isRustNoise(Math.floor(x / 4), Math.floor(y / 3), 41) * 0.55;
      if (rustScore > 0.72) {
        return { type: 'GOLD', shade: clamp(0.84 - (y / 48) * 0.48, 0.22, 0.92) };
      }

      return { shade: clamp(0.76 - (y - 5) / 52 - Math.abs(localX - 18) * 0.004, 0.16, 0.88) };
    },
    {
      shades: ironShades,
      altShades: rustShades,
      glowCol: glowEmerald,
      brightCol: glowBright,
      outlineCol: [10, 12, 16],
    }
  );

  // 5. Recessed Dark Iron Track Bay / Road-Wheel Housing (192 x 38)
  const treadHousing = PixelArt.buildPart(
    192,
    38,
    (x, y) => {
      const top = 4;
      const bot = 33;
      const lx = y < 18 ? 10 + (18 - y) * 0.8 : 10 + (y - 18) * 0.8;
      const rx = y < 18 ? 182 - (18 - y) * 0.8 : 182 - (y - 18) * 0.8;
      if (y < top || y > bot || x < lx || x > rx) return null;
      if (y <= 7) return { shade: 0.48 };
      if (y >= 29) return { shade: 0.12 };
      if (x % 22 < 2) return { type: 'GOLD', shade: 0.45 };
      return { shade: 0.2 + ((x + y) % 7 === 0 ? 0.08 : 0) };
    },
    { shades: darkIronShades, altShades: rustShades, outlineCol: [8, 10, 14] }
  );

  // 6. Road Wheels & Drive Sprocket (Crisp rotating steel wheels with rust & spokes)
  const makeWheel = (size: number, spokeCount: number, isSprocket: boolean) =>
    PixelArt.buildPart(
      size,
      size,
      (x, y) => {
        const c = size / 2;
        const dx = x - c;
        const dy = y - c;
        const r = Math.hypot(dx, dy);
        const outerR = size * 0.44;
        if (r > outerR) return null;
        if (isSprocket && r > outerR - 2.6) {
          const ang = Math.atan2(dy, dx);
          if (Math.sin(ang * spokeCount * 2) > 0.25) return { shade: 0.92 };
        }
        // Dark rubber outer rim
        if (r > outerR - 3.2) return { shade: 0.14 };
        // Hub cap
        if (r < size * 0.18) {
          if (r < size * 0.08) return { type: 'GLOW', bright: false };
          return { shade: 0.88 };
        }
        // Cutout spokes / bolt holes so rotation reads clearly
        const ang = Math.atan2(dy, dx);
        const spokeWave = Math.cos(ang * spokeCount);
        if (r > size * 0.2 && r < outerR - 4.4 && spokeWave < -0.25) {
          return { shade: 0.1 };
        }
        if (isRustNoise(Math.floor(x / 2), Math.floor(y / 2), size) > 0.72) {
          return { type: 'GOLD', shade: 0.64 };
        }
        return { shade: clamp(0.76 - dy / size, 0.24, 0.92) };
      },
      {
        shades: ironShades,
        altShades: rustShades,
        glowCol: glowEmerald,
        outlineCol: [8, 10, 14],
        noNoise: true,
      }
    );

  // 7. Glistening Fleshy Emerald-Cyan Snail Head & Muscular Neck (82 x 58, facing +X)
  const snailHead = PixelArt.buildPart(
    82,
    58,
    (x, y) => {
      // Broad muscular snail foot meeting the ground along bottom (y = 53)
      const inFoot = y >= 32 && y <= 54 && x >= 4 && x <= 74 - Math.max(0, 44 - y) * 0.6;
      // Rounded bulbous snail brow arching forward toward +X
      const hx = (x - 42) / 30;
      const hy = (y - 29) / 21;
      const inHead = hx * hx + hy * hy <= 1.0 && x >= 8 && y <= 52;
      // Protruding fleshy mouth/snout lip
      const sx = (x - 68) / 10;
      const sy = (y - 43) / 9;
      const inSnout = sx * sx + sy * sy <= 1.0;
      if (!inFoot && !inHead && !inSnout) return null;

      // Armored jaw crease / dark mouth line
      if (inSnout && y >= 45 && y <= 47 && x >= 62 && x <= 76) return { shade: 0.08 };

      // Bioluminescent vein ribs along the neck & cheek
      const vein = Math.sin((x - y * 0.6) * 0.45);
      if (vein > 0.86 && y >= 22 && y <= 48 && x >= 18 && x <= 62) {
        return { type: 'GLOW', bright: vein > 0.95 };
      }

      // Glossy wet moisture highlight stripes along upper crown
      if (y >= 12 && y <= 23 && x >= 24 && x <= 58 && (x + y) % 9 < 3 && y < 19) {
        return { shade: 0.98 };
      }

      // Soft skin wrinkles near foot base
      if (y >= 46 && (x % 7 === 0 || y === 53)) {
        return { shade: 0.14 };
      }

      const dShade = 0.84 - (y / 58) * 0.56 - (x < 24 ? (24 - x) * 0.015 : 0);
      return { shade: clamp(dShade, 0.1, 0.96) };
    },
    {
      shades: slimeShades,
      glowCol: glowEmerald,
      brightCol: glowBright,
      outlineCol: [6, 24, 22],
      noNoise: true,
    }
  );

  // 8. Trailing Fleshy Snail Foot Tail peeking from behind rear treads (52 x 30, pointing -X)
  const snailTail = PixelArt.buildPart(
    52,
    30,
    (x, y) => {
      if (y < 6 || y > 26 || x < 4 || x > 49) return null;
      const topSlope = 10 + Math.pow(Math.max(0, 46 - x) / 42, 1.4) * 14;
      if (y < topSlope) return null;
      if (y <= topSlope + 2.2) return { shade: 0.96 };
      if (y >= 24) return { shade: 0.18 };
      if (x % 10 === 0 && y > topSlope + 4) return { type: 'GLOW', bright: false };
      return { shade: clamp(0.76 - (y - topSlope) / 22, 0.18, 0.92) };
    },
    {
      shades: slimeShades,
      glowCol: glowEmerald,
      brightCol: glowBright,
      outlineCol: [6, 24, 22],
      noNoise: true,
    }
  );

  // 9. Bioluminescent Eye-Stalk Bulb (18 x 18)
  const eyeOrb = PixelArt.buildPart(
    18,
    18,
    (x, y) => {
      const d = Math.hypot(x - 9, y - 9);
      if (d > 7.4) return null;
      if (d < 3.4) return { type: 'GLOW', bright: true };
      if (d < 5.6) return { type: 'GLOW', bright: false };
      return { shade: clamp(0.72 - (y - 2) / 14, 0.2, 0.9) };
    },
    {
      shades: slimeShades,
      glowCol: glowEmerald,
      brightCol: glowBright,
      outlineCol: [6, 26, 22],
      noNoise: true,
    }
  );

  return {
    turret,
    mainCannon,
    exhaustPipeFar: makeExhaustPipe(true),
    exhaustPipeNear: makeExhaustPipe(false),
    skirtArmor,
    treadHousing,
    roadWheelLarge: makeWheel(26, 5, false),
    roadWheelSmall: makeWheel(18, 4, false),
    sprocketWheel: makeWheel(30, 6, true),
    snailHead,
    snailTail,
    eyeOrb,
  };
}

export const TankSnailBoss: BossEntity & {
  x: number;
  y: number;
  vx: number;
  facing: number;
  breathPhase: number;
  treadPhase: number;
  bodyBounce: number;
  bodyPitch: number;
  cannonAngle: number;
  cannonSpringVel: number;
  stalkLookAngle: number;
  stalkWavePhase: number;
  slimeWavePhase: number;
  moveMode: 'PAUSE' | 'ADVANCE' | 'RETREAT';
  modeTimer: number;
  turnCooldown: number;
  puffTimer: number;
  dropTimer: number;
  trailTimer: number;
  hitFlash: number;
  posture: number;
  maxPosture: number;
  exhaustPuffs: ExhaustPuff[];
  slimeDrops: SlimeDrop[];
  slimeTrail: SlimeTrailNode[];
  initSprites(): void;
  updateVisuals(dt: number): void;
} = {
  id: 'gar_scheltzer',
  name: '重殻の砲戦蝸牛 ガル・シェルツァー',
  subName: 'IRONCLAD TANK SNAIL',
  stageTheme: 'urban_ruins',
  phase2Label: '第2形態：全開砲塔・総力戦',
  desc: '水没した廃都の底を這い回る、赤錆の鉄甲戦車を殻とした巨大蝸牛。蒼緑に発光する触角と重い履帯で泥濘を進む（現在は造形・歩行モーションの先行公開中）。',
  color: '#3ee8a8',
  p2Color: '#ffaa44',

  maxHp: 8800,
  hp: 8800,
  delayedHp: 8800,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  corePos: { x: 660, y: 170, r: 28 },
  headPos: { x: 560, y: 196, r: 24 },

  x: 660,
  y: 238,
  vx: 0,
  facing: -1,
  treadPhase: 0,
  bodyBounce: 0,
  bodyPitch: 0,
  cannonAngle: -0.06,
  cannonSpringVel: 0,
  stalkLookAngle: 0,
  stalkWavePhase: 0,
  slimeWavePhase: 0,
  moveMode: 'PAUSE',
  modeTimer: 55,
  turnCooldown: 0,
  puffTimer: 0,
  dropTimer: 0,
  trailTimer: 0,
  hitFlash: 0,
  posture: 0,
  maxPosture: 185,
  exhaustPuffs: [],
  slimeDrops: [],
  slimeTrail: [],

  initSprites() {
    if (!sprites) {
      sprites = buildTankSnailSprites();
    }
  },

  reset() {
    this.initSprites();
    this.x = 690;
    this.y = GY();
    this.vx = 0;
    this.facing = -1;
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.breathPhase = 0;
    this.treadPhase = 0;
    this.bodyBounce = 0;
    this.bodyPitch = 0;
    this.cannonAngle = -0.06;
    this.cannonSpringVel = 0;
    this.stalkLookAngle = 0;
    this.stalkWavePhase = 0;
    this.slimeWavePhase = 0;
    this.moveMode = 'PAUSE';
    this.modeTimer = 48;
    this.turnCooldown = 0;
    this.puffTimer = 0;
    this.dropTimer = 0;
    this.trailTimer = 0;
    this.hitFlash = 0;
    this.posture = 0;
    this.exhaustPuffs = [];
    this.slimeDrops = [];
    this.slimeTrail = [];
    this.corePos = { x: this.x, y: GY() - 72, r: 28 };
    this.headPos = { x: this.x + this.facing * 98, y: GY() - 36, r: 24 };
  },

  updateMovie() {
    return true;
  },

  isDead() {
    return this.state === 'DEAD';
  },

  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 60;
  },

  getFocusX() {
    return this.x;
  },

  getHudInfo() {
    return {
      name: this.name,
      subName: this.subName,
      hp: this.hp,
      delayedHp: this.delayedHp,
      maxHp: this.maxHp,
      phase: this.phase,
      p2Title: this.phase === 2 ? `【${this.phase2Label}】` : '',
      posture: this.posture,
      maxPosture: this.maxPosture,
    };
  },

  getWireTargets(): WireTarget[] {
    return [{ x: this.x, y: GY() - 96, type: 'BOSS' }];
  },

  getHitTargets(): HitTarget[] {
    return [
      { id: 'HEAD', x: this.headPos!.x, y: this.headPos!.y, r: 26, mult: 1.0, crit: true },
      { id: 'TURRET', x: this.x, y: GY() - 80, r: 58, mult: 0.4, crit: false },
    ];
  },

  onHit(dmg, hitX, hitY) {
    if (this.state === 'DEAD') return;
    // Preview phase: gentle invincible feedback so user can inspect visuals & motion indefinitely
    this.hitFlash = 4;
    Effects.spawnParticles(hitX, hitY, '#3ee8a8', 4, 2.2, 1.4);
    Effects.spawnFloatingText(hitX, hitY - 14, `${dmg}`, '#a8f6db', 15);
    Sound.hit(false);
  },

  updateVisuals(dt: number) {
    this.breathPhase += 0.036 * dt;
    this.stalkWavePhase += 0.048 * dt;
    this.slimeWavePhase += 0.055 * dt;

    // Update exhaust puffs rising from twin chimneys
    for (let i = this.exhaustPuffs.length - 1; i >= 0; i--) {
      const p = this.exhaustPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.97, dt);
      p.r = lerp(p.r, p.maxR, 0.045 * dt);
      p.life += dt;
      if (p.life >= p.maxLife) this.exhaustPuffs.splice(i, 1);
    }

    // Update falling acid slime droplets
    for (let i = this.slimeDrops.length - 1; i >= 0; i--) {
      const d = this.slimeDrops[i];
      d.vy += 0.28 * dt;
      d.y += d.vy * dt;
      d.life += dt;
      if (d.y >= GY()) {
        Effects.spawnParticles(d.x, GY() - 2, '#3ee8a8', 2, 1.4, 1.0, 0.05);
        this.slimeDrops.splice(i, 1);
      }
    }

    // Update glistening ground slime trail left behind the treads & tail
    for (let i = this.slimeTrail.length - 1; i >= 0; i--) {
      const tr = this.slimeTrail[i];
      tr.life += dt;
      if (tr.life >= tr.maxLife) this.slimeTrail.splice(i, 1);
    }
  },

  update(dt: number, player: PlayerInterface) {
    this.initSprites();
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.turnCooldown > 0) this.turnCooldown = Math.max(0, this.turnCooldown - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5 * dt);

    const dx = player.x - this.x;
    const absDx = Math.abs(dx);
    const gy = GY();

    // Slow weighty facing turn only when player clearly crosses behind
    if (this.turnCooldown <= 0 && absDx > 95) {
      const desiredDir = dx >= 0 ? 1 : -1;
      if (desiredDir !== this.facing) {
        this.facing = desiredDir;
        this.turnCooldown = 70;
        this.cannonSpringVel += 0.025;
      }
    }

    // Natural non-attacking tank snail walk loop (advance / pause / slight retreat)
    this.modeTimer -= dt;
    if (this.modeTimer <= 0) {
      if (absDx > 245) {
        this.moveMode = 'ADVANCE';
        this.modeTimer = 85 + Math.random() * 55;
      } else if (absDx < 110) {
        this.moveMode = 'RETREAT';
        this.modeTimer = 50 + Math.random() * 35;
      } else if (this.moveMode === 'PAUSE') {
        this.moveMode = Math.random() < 0.72 ? 'ADVANCE' : 'RETREAT';
        this.modeTimer = 60 + Math.random() * 50;
      } else {
        this.moveMode = 'PAUSE';
        this.modeTimer = 55 + Math.random() * 45;
      }
    }

    let targetVx = 0;
    if (this.moveMode === 'ADVANCE' && absDx > 135) {
      targetVx = this.facing * 1.18;
    } else if (this.moveMode === 'RETREAT') {
      targetVx = -this.facing * 0.72;
    }
    this.vx = lerp(this.vx, targetVx, Math.min(1, 0.08 * dt));
    const prevX = this.x;
    this.x = clamp(this.x + this.vx * dt, 155, WW() - 155);
    const movedDx = this.x - prevX;
    const isMoving = Math.abs(movedDx) > 0.06;
    this.state = isMoving ? 'MOVE' : 'IDLE';

    // Drive treads & suspension bounce strictly in sync with actual horizontal movement
    this.treadPhase += movedDx * this.facing * 0.36;
    const speedRatio = clamp(Math.abs(this.vx) / 1.2, 0, 1);

    const targetBounce = isMoving ? Math.sin(this.treadPhase * 0.7) * 2.2 * speedRatio : Math.sin(this.breathPhase) * 0.65;
    this.bodyBounce = lerp(this.bodyBounce, targetBounce, Math.min(1, 0.25 * dt));

    const targetPitch = -this.vx * this.facing * 0.022 + (isMoving ? Math.cos(this.treadPhase * 0.35) * 0.012 : 0);
    const prevPitch = this.bodyPitch;
    this.bodyPitch = lerp(this.bodyPitch, targetPitch, Math.min(1, 0.14 * dt));

    // Heavy long cannon barrel secondary spring suspension
    const pitchImpulse = (this.bodyPitch - prevPitch) * 0.85;
    const restCannon = -0.05 + (isMoving ? Math.sin(this.treadPhase * 0.7 - 0.8) * 0.028 * speedRatio : Math.sin(this.breathPhase * 0.8) * 0.01);
    const springForce = (restCannon - this.cannonAngle) * 0.08 - this.cannonSpringVel * 0.22 - pitchImpulse;
    this.cannonSpringVel += springForce * dt;
    this.cannonAngle = clamp(this.cannonAngle + this.cannonSpringVel * dt, -0.22, 0.14);

    // Smoothly track player position/height with the glowing bioluminescent eye-stalks
    const eyeBaseX = this.x + this.facing * 102;
    const eyeBaseY = gy - 54;
    const targetLookDy = player.y - 16 - eyeBaseY;
    const targetLookDx = Math.max(52, Math.abs(player.x - eyeBaseX));
    const targetStalkAngle = clamp(Math.atan2(targetLookDy, targetLookDx) * 0.55, -0.68, 0.28);
    this.stalkLookAngle = lerp(this.stalkLookAngle, targetStalkAngle, Math.min(1, 0.12 * dt));

    // Exhaust puffs from twin rear chimneys
    this.puffTimer += dt;
    const puffInterval = isMoving ? 10 : 28;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pipeOffsets = [
        { ox: rearDir * 68, oy: -124 },
        { ox: rearDir * 48, oy: -119 },
      ];
      const p = pipeOffsets[Math.random() < 0.5 ? 0 : 1];
      this.exhaustPuffs.push({
        x: this.x + p.ox,
        y: gy + p.oy + this.bodyBounce,
        vx: rearDir * (0.45 + Math.random() * 0.35) - this.vx * 0.25,
        vy: -(0.75 + Math.random() * 0.45),
        r: isMoving ? 5 : 3.5,
        maxR: isMoving ? 14 + Math.random() * 5 : 9 + Math.random() * 3,
        life: 0,
        maxLife: isMoving ? 56 + Math.random() * 24 : 46 + Math.random() * 20,
        tinted: Math.random() < 0.38,
      });
    }

    // Periodic emerald slime droplets oozing from corroded armor skirt seams
    this.dropTimer += dt;
    if (this.dropTimer >= (isMoving ? 24 : 44)) {
      this.dropTimer = 0;
      const dropX = this.x + (Math.random() - 0.5) * 145;
      this.slimeDrops.push({
        x: dropX,
        y: gy - 32 + this.bodyBounce,
        vy: 0.2,
        len: 4 + Math.random() * 3,
        life: 0,
      });
    }

    // Leave glistening toxic slime trail along the floor behind the snail
    this.trailTimer += dt;
    if (isMoving && this.trailTimer >= 6) {
      this.trailTimer = 0;
      this.slimeTrail.push({
        x: this.x - this.facing * (72 + Math.random() * 14),
        w: 18 + Math.random() * 12,
        life: 0,
        maxLife: 165,
        hasGlint: Math.random() < 0.55,
      });
    }

    this.corePos!.x = this.x;
    this.corePos!.y = gy - 78 + this.bodyBounce;
    this.headPos!.x = this.x + this.facing * 98;
    this.headPos!.y = gy - 32 + this.bodyBounce * 0.3;

    this.updateVisuals(dt);
  },

  draw(ctx: CanvasRenderingContext2D) {
    this.initSprites();
    const sp = sprites!;
    const gy = GY();
    const dir = this.facing;
    const bounce = this.bodyBounce;
    const pitch = this.bodyPitch;

    // 1. Fading glistening emerald slime trail on ground behind treads
    for (const tr of this.slimeTrail) {
      const a = clamp(1 - tr.life / tr.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.72;
      ctx.fillStyle = '#0e4a42';
      ctx.fillRect(Math.round(tr.x - tr.w / 2), gy - 2, Math.round(tr.w), 4);
      ctx.fillStyle = '#2ad99b';
      ctx.fillRect(Math.round(tr.x - tr.w * 0.38), gy - 2, Math.round(tr.w * 0.76), 2);
      if (tr.hasGlint) {
        ctx.fillStyle = '#b4ffe6';
        ctx.fillRect(Math.round(tr.x - 2), gy - 2, 4, 1);
      }
      ctx.restore();
    }

    // 2. Heavy ambient ground contact shadow
    ctx.save();
    ctx.fillStyle = 'rgba(4, 10, 12, 0.62)';
    ctx.fillRect(Math.round(this.x - 108), gy - 3, 216, 6);
    ctx.fillStyle = 'rgba(20, 120, 96, 0.28)';
    ctx.fillRect(Math.round(this.x - 98), gy - 2, 196, 3);
    ctx.restore();

    // 3. Exhaust smoke & emerald-tinted steam puffs rising behind turret
    for (const p of this.exhaustPuffs) {
      const t = p.life / p.maxLife;
      const a = (1 - Math.pow(t, 1.3)) * (p.tinted ? 0.44 : 0.48);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.tinted ? '#3ee8a8' : '#2a2e35';
      ctx.beginPath();
      ctx.arc(Math.round(p.x), Math.round(p.y), p.r, 0, Math.PI * 2);
      ctx.fill();
      if (!p.tinted) {
        ctx.fillStyle = '#535862';
        ctx.beginPath();
        ctx.arc(Math.round(p.x - p.r * 0.25), Math.round(p.y - p.r * 0.25), p.r * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Body local transform: +X is forward toward facing direction
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(gy));
    ctx.scale(dir, 1);

    // 4. Trailing fleshy emerald snail tail peeking behind rear treads
    const tailSquish = Math.sin(this.slimeWavePhase) * 2.5;
    ctx.save();
    ctx.translate(Math.round(-106 + tailSquish * 0.6), -25);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.4)';
    ctx.drawImage(sp.snailTail, -18, 0);
    ctx.restore();

    // 5. Recessed dark tread bay + animated rolling track cleats + rotating road wheels
    ctx.save();
    ctx.drawImage(sp.treadHousing, -96, -39);

    // Track belt outline loop (flat top, flat bottom, curved ends)
    const beltLeft = -88;
    const beltRight = 88;
    const beltTop = -34;
    const beltBot = -4;
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(beltLeft, beltBot - 3, beltRight - beltLeft, 7);
    ctx.fillRect(beltLeft, beltTop - 1, beltRight - beltLeft, 4);

    // Individual riveted track cleats marching around bottom, front/rear wraps, and top
    const step = 12;
    const offset = ((this.treadPhase * 4.5) % step + step) % step;
    for (let tx = beltLeft + offset; tx <= beltRight - 4; tx += step) {
      // Bottom cleats biting ground
      ctx.fillStyle = '#2d343d';
      ctx.fillRect(Math.round(tx), beltBot - 2, 7, 5);
      ctx.fillStyle = '#6c7682';
      ctx.fillRect(Math.round(tx + 1), beltBot - 1, 5, 2);
      // Rust glint on every 3rd cleat
      if (Math.floor(tx / step) % 3 === 0) {
        ctx.fillStyle = '#a64428';
        ctx.fillRect(Math.round(tx + 2), beltBot, 3, 2);
      }
      // Top cleats (moving opposite direction)
      const topTx = beltRight - (tx - beltLeft);
      ctx.fillStyle = '#2a3038';
      ctx.fillRect(Math.round(topTx - 6), beltTop - 1, 6, 3);
    }

    // Rear drive sprocket & front idler wheel
    const wheelRot = this.treadPhase * 0.24;
    const drawWheel = (spr: HTMLCanvasElement, wx: number, wy: number, scaleRot = 1) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(wheelRot * scaleRot);
      ctx.drawImage(spr, -Math.floor(spr.width / 2), -Math.floor(spr.height / 2));
      ctx.restore();
    };
    drawWheel(sp.sprocketWheel, -76, -20, 0.85);
    drawWheel(sp.sprocketWheel, 76, -20, 0.85);
    // 5 lower road wheels riding along the belt with subtle suspension micro-jitter
    for (let i = 0; i < 5; i++) {
      const wx = -50 + i * 25;
      const microBob = Math.sin(this.treadPhase * 1.1 + i * 1.3) * 0.8;
      drawWheel(sp.roadWheelLarge, wx, Math.round(-16 + microBob), 1.0);
    }
    // 2 small return rollers above
    drawWheel(sp.roadWheelSmall, -34, -29, 1.35);
    drawWheel(sp.roadWheelSmall, 34, -29, 1.35);
    ctx.restore();

    // 6. Protruding fleshy emerald-cyan snail head & breathing neck folds
    const headBob = Math.sin(this.slimeWavePhase * 0.85) * 1.6;
    const headStretch = Math.cos(this.slimeWavePhase * 0.85) * 2.2;
    ctx.save();
    ctx.translate(Math.round(62 + headStretch * 0.5), Math.round(-54 + headBob * 0.35));
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.45)';
    ctx.drawImage(sp.snailHead, 0, 0);

    // Glistening slime drool strand hanging from snail jaw
    const droolH = 4 + Math.sin(this.slimeWavePhase * 1.4) * 2;
    ctx.fillStyle = '#3ee8a8';
    ctx.fillRect(68, 47, 2, Math.round(droolH));
    ctx.fillStyle = '#c4fff0';
    ctx.fillRect(68, Math.round(47 + droolH - 1), 2, 2);
    ctx.restore();

    // 7. Short lower sensory feelers near snout
    for (const side of [0, 1]) {
      const fx = 122 + side * 6;
      const fy = -22 + side * 4 + headBob * 0.3;
      const sway = Math.sin(this.stalkWavePhase * 1.3 + side * 2.1) * 3;
      ctx.save();
      ctx.strokeStyle = '#071b19';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy - 4);
      ctx.lineTo(fx + 10, fy + 6 + sway);
      ctx.stroke();
      ctx.strokeStyle = '#2ad99b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy - 4);
      ctx.lineTo(fx + 10, fy + 6 + sway);
      ctx.stroke();
      ctx.fillStyle = '#c4fff0';
      ctx.fillRect(Math.round(fx + 9), Math.round(fy + 5 + sway), 2, 2);
      ctx.restore();
    }

    // 8. Articulated Glowing Bioluminescent Eye-Stalks tracking player position/height
    const drawEyeStalk = (baseX: number, baseY: number, len: number, phaseOffset: number, isBack: boolean) => {
      const wave = Math.sin(this.stalkWavePhase + phaseOffset) * 0.1;
      const stalkAng = -0.78 + this.stalkLookAngle * 0.72 + wave;
      const midX = baseX + Math.cos(stalkAng - 0.16) * (len * 0.54);
      const midY = baseY + Math.sin(stalkAng - 0.16) * (len * 0.54);
      const tipX = baseX + Math.cos(stalkAng) * len;
      const tipY = baseY + Math.sin(stalkAng) * len;

      ctx.save();
      // Crisp dark outline + fleshy emerald stalk core
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#061a18';
      ctx.lineWidth = isBack ? 6 : 7;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = isBack ? '#1c7c6c' : '#2bc998';
      ctx.lineWidth = isBack ? 3 : 4;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();

      // Specular vein glint running up the front stalk
      if (!isBack) {
        ctx.strokeStyle = '#a4ffe2';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(baseX + 1, baseY - 1);
        ctx.quadraticCurveTo(midX + 1, midY - 1, tipX, tipY);
        ctx.stroke();
      }

      // Soft bioluminescent additive glow halo around eye bulb
      ctx.globalCompositeOperation = 'lighter';
      const glowPulse = 0.48 + Math.sin(this.breathPhase * 2.2 + phaseOffset) * 0.16;
      ctx.fillStyle = `rgba(62, 232, 168, ${glowPulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(Math.round(tipX), Math.round(tipY), isBack ? 11 : 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      ctx.drawImage(sp.eyeOrb, Math.round(tipX - 9), Math.round(tipY - 9));
      // Subtle tiny gaze pupil offset matching look angle
      ctx.fillStyle = '#082420';
      ctx.fillRect(
        Math.round(tipX + 2),
        Math.round(tipY - 1 + Math.sin(this.stalkLookAngle) * 3),
        2,
        3
      );
      ctx.restore();
    };
    // Back stalk behind turret nose, front stalk prominently visible
    drawEyeStalk(104, -46 + headBob * 0.35, 50, 1.4, true);
    drawEyeStalk(114, -44 + headBob * 0.35, 58, 0, false);

    // 9. Upper Body Suspension Transform (Skirts + Twin Exhausts + Turret + Long Cannon)
    ctx.save();
    ctx.translate(0, Math.round(-40 + bounce));
    ctx.rotate(pitch);

    // 9a. Far Exhaust Chimney behind turret deck
    ctx.save();
    ctx.translate(-56, -78);
    ctx.rotate(-0.2);
    ctx.drawImage(sp.exhaustPipeFar, -12, -22);
    ctx.restore();

    // 9b. Side Armored Skirt Plates covering upper treads
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.45)';
    ctx.drawImage(sp.skirtArmor, -98, -10);
    ctx.restore();

    // 9c. Long Brutalist Main Cannon Barrel with damped spring lag
    ctx.save();
    ctx.translate(64, -36);
    ctx.rotate(this.cannonAngle);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.45)';
    ctx.drawImage(sp.mainCannon, -14, -15);
    // Subtle glowing emerald muzzle interior pulse
    ctx.globalCompositeOperation = 'lighter';
    const muzzleGlow = 0.28 + Math.sin(this.breathPhase * 2.0) * 0.14;
    ctx.fillStyle = `rgba(62, 232, 168, ${muzzleGlow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(116, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 9d. Riveted Heavy Tank Turret Shell
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.45)';
    ctx.drawImage(sp.turret, -84, -82);
    // Ambient emerald furnace glow leaking softly from turret slit
    ctx.globalCompositeOperation = 'lighter';
    const slitGlow = 0.34 + Math.sin(this.breathPhase * 1.8) * 0.16;
    ctx.fillStyle = `rgba(62, 232, 168, ${slitGlow.toFixed(2)})`;
    ctx.fillRect(-52, -27, 26, 6);
    // Soft glow on commander cupola periscope
    ctx.fillRect(-8, -70, 12, 4);
    ctx.restore();

    // 9e. Near Exhaust Chimney foreground
    ctx.save();
    ctx.translate(-74, -74);
    ctx.rotate(-0.24);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.35)';
    ctx.drawImage(sp.exhaustPipeNear, -12, -22);
    ctx.restore();

    ctx.restore(); // end upper suspension transform
    ctx.restore(); // end body facing transform

    // 10. Falling emerald acid slime drops detached from skirt seams
    for (const d of this.slimeDrops) {
      ctx.save();
      ctx.fillStyle = '#2ad99b';
      ctx.fillRect(Math.round(d.x - 1), Math.round(d.y - d.len), 2, Math.round(d.len));
      ctx.fillStyle = '#c4fff0';
      ctx.fillRect(Math.round(d.x - 1), Math.round(d.y - 2), 2, 2);
      ctx.restore();
    }
  },
};
