import { Const } from '../constants';
import { Effects } from '../effects';
import { Sound } from '../sound';
import { BossEntity, GameState, HitTarget, PlayerInterface } from '../types';
import { BossUtil, PartBreaker } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const REST_HIP_H = 88;
const LEG_SEG_LEN = 37.5;
const lerp = BossUtil.lerp;
const pointToSeg = BossUtil.pointToSeg;

interface ClothSprites {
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
}

let cachedSprites: ClothSprites | null = null;

function makeCanvas(w: number, h: number, drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);
  addOutline(ctx, w, h);
  return c;
}

function addOutline(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const src = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > 0) continue;
      let hit = false;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h && src[(ny * w + nx) * 4 + 3] > 0) {
          hit = true;
          break;
        }
      }
      if (hit) {
        d[idx] = 22;
        d[idx + 1] = 17;
        d[idx + 2] = 15;
        d[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawCrossStitches(ctx: CanvasRenderingContext2D, x: number, y: number, count: number, vertical: boolean) {
  ctx.fillStyle = '#1f1814';
  for (let i = 0; i < count; i++) {
    const px = vertical ? x : x + i * 5;
    const py = vertical ? y + i * 5 : y;
    ctx.fillRect(px, py, 1, 1);
    ctx.fillRect(px + 2, py, 1, 1);
    ctx.fillRect(px + 1, py + 1, 1, 1);
    ctx.fillRect(px, py + 2, 1, 1);
    ctx.fillRect(px + 2, py + 2, 1, 1);
  }
}

function buildClothSprites(): ClothSprites {
  // 1. Head: burlap sack mask + 1 stuffed cloth horn + 1 cardboard/marker horn + scribbled mouth & tag
  const head = makeCanvas(80, 74, (ctx, w) => {
    const cx = w / 2;

    // Left horn: stuffed burlap cone bound with twine
    for (let dx = 1; dx <= 20; dx++) {
      const x = cx - 15 - dx;
      const hy = Math.round(34 - Math.pow(dx, 1.12) * 1.1);
      ctx.fillStyle = dx > 14 ? '#d9c496' : '#a88459';
      ctx.fillRect(Math.round(x), hy - 5, 2, 10);
      if (dx % 6 === 0) {
        ctx.fillStyle = '#e8dfc8';
        ctx.fillRect(Math.round(x), hy - 5, 1, 10);
      }
    }

    // Right horn: cheap taped cardboard replacement drawn with marker
    for (let dx = 1; dx <= 19; dx++) {
      const x = cx + 15 + dx;
      const hy = Math.round(35 - dx * 0.9);
      ctx.fillStyle = '#d4b886';
      ctx.fillRect(Math.round(x), hy - 4, 2, 8);
      ctx.fillStyle = '#252b38';
      ctx.fillRect(Math.round(x), hy - 4, 1, 1);
      ctx.fillRect(Math.round(x), hy + 3, 1, 1);
    }
    // Duct tape holding the cardboard horn
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx + 13, 28, 7, 10);
    ctx.fillStyle = '#bfc5cc';
    ctx.fillRect(cx + 14, 30, 5, 2);

    // Top paper crest taped on
    ctx.fillStyle = '#e3dac3';
    ctx.fillRect(cx - 5, 8, 10, 14);
    ctx.fillStyle = '#c49d44';
    ctx.fillRect(cx - 3, 10, 6, 9);
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx - 6, 19, 12, 3);

    // Burlap head main body
    for (let y = 20; y <= 65; y++) {
      const hw = Math.round(y < 40 ? 21 + (y - 20) * 0.22 : 26 - (y - 40) * 0.5);
      ctx.fillStyle = y % 3 === 0 ? '#a88358' : '#ba9569';
      ctx.fillRect(cx - hw, y, hw * 2, 1);
      // Darker right-side shading
      ctx.fillStyle = '#8b6842';
      ctx.fillRect(cx + Math.round(hw * 0.35), y, Math.round(hw * 0.65), 1);
    }

    // Blue denim patch on left cheek
    ctx.fillStyle = '#48668d';
    ctx.fillRect(cx - 19, 38, 13, 14);
    ctx.fillStyle = '#5e80ab';
    ctx.fillRect(cx - 18, 39, 11, 4);
    drawCrossStitches(ctx, cx - 19, 37, 3, false);

    // Red rag patch on forehead
    ctx.fillStyle = '#9c4542';
    ctx.fillRect(cx + 3, 22, 14, 10);
    drawCrossStitches(ctx, cx + 3, 30, 3, false);

    // Crooked paper strip for visor + marker pen eye squiggle
    ctx.fillStyle = '#ebe4d1';
    ctx.fillRect(cx - 16, 31, 28, 7);
    ctx.fillStyle = '#2472e8';
    ctx.fillRect(cx - 13, 33, 20, 3);
    ctx.fillStyle = '#7fc8ff';
    ctx.fillRect(cx - 9, 34, 8, 1);

    // Marker-drawn mouth grill (wobbly hand-drawn vertical lines)
    ctx.fillStyle = '#e3dac3';
    ctx.fillRect(cx - 12, 49, 22, 11);
    ctx.fillStyle = '#1f232e';
    ctx.fillRect(cx - 12, 49, 22, 1);
    ctx.fillRect(cx - 12, 59, 22, 1);
    for (let mx = -9; mx <= 7; mx += 4) {
      ctx.fillRect(cx + mx, 50, 2, 9);
    }

    // Little cotton stuffing puff peeking out top left
    ctx.fillStyle = '#f5f2e8';
    ctx.fillRect(cx - 21, 24, 4, 4);

    // Dangling cardboard price/test tag on right side
    ctx.fillStyle = '#ebe4d1';
    ctx.fillRect(cx + 22, 43, 8, 12);
    ctx.fillStyle = '#cc3333';
    ctx.fillRect(cx + 24, 46, 4, 2);
    ctx.fillRect(cx + 24, 50, 4, 2);
  });

  // 2. Torso: huge stitched patchwork quilt + cardboard marker-drawn core + cotton stuffing leaks
  const torso = makeCanvas(144, 136, (ctx, w) => {
    const cx = w / 2;
    for (let y = 12; y <= 126; y++) {
      const t = Math.max(0, Math.min(1, (y - 12) / 112));
      const hw = Math.round(62 * (1 - t) + 37 * t);
      ctx.fillStyle = y % 4 === 0 ? '#9e7a52' : '#b59064';
      ctx.fillRect(cx - hw, y, hw * 2, 1);
      // Slight woven burlap grain
      if (y % 5 === 0) {
        ctx.fillStyle = '#8b6842';
        for (let px = -hw + 2; px < hw - 2; px += 6) {
          ctx.fillRect(cx + px, y, 2, 1);
        }
      }
    }

    // Big blue tarp patch on left chest/shoulder
    ctx.fillStyle = '#426085';
    ctx.fillRect(cx - 52, 18, 38, 42);
    ctx.fillStyle = '#5376a3';
    ctx.fillRect(cx - 50, 20, 34, 10);
    drawCrossStitches(ctx, cx - 51, 58, 7, false);
    drawCrossStitches(ctx, cx - 16, 20, 7, true);

    // Faded red flannel patch on right ribs
    ctx.fillStyle = '#994340';
    ctx.fillRect(cx + 16, 62, 34, 34);
    ctx.fillStyle = '#b55652';
    ctx.fillRect(cx + 18, 64, 30, 6);
    drawCrossStitches(ctx, cx + 16, 62, 6, false);
    drawCrossStitches(ctx, cx + 16, 94, 6, false);

    // Cream canvas patch at lower abdomen
    ctx.fillStyle = '#d1c5aa';
    ctx.fillRect(cx - 28, 86, 40, 36);
    drawCrossStitches(ctx, cx - 28, 86, 8, false);

    // Marker-drawn fake rib lines on belly
    ctx.fillStyle = '#242936';
    ctx.fillRect(cx - 22, 95, 24, 2);
    ctx.fillRect(cx - 20, 104, 20, 2);
    ctx.fillRect(cx - 18, 113, 16, 2);

    // Duct-tape collar trim
    ctx.fillStyle = '#9ca2a8';
    ctx.fillRect(cx - 28, 13, 56, 8);
    ctx.fillStyle = '#c5cbd1';
    ctx.fillRect(cx - 24, 15, 48, 2);

    // Cardboard square taped on chest + wobbly blue marker-pen core spiral!
    ctx.fillStyle = '#eee7d5';
    ctx.fillRect(cx - 19, 40, 38, 38);
    // Four duct-tape corners holding cardboard core
    ctx.fillStyle = '#8e949c';
    ctx.fillRect(cx - 21, 38, 9, 5);
    ctx.fillRect(cx + 12, 38, 9, 5);
    ctx.fillRect(cx - 21, 74, 9, 5);
    ctx.fillRect(cx + 12, 74, 9, 5);
    // Marker-pen blue spiral ring & center dot
    ctx.fillStyle = '#2374eb';
    ctx.fillRect(cx - 12, 46, 24, 3);
    ctx.fillRect(cx - 13, 49, 3, 20);
    ctx.fillRect(cx + 10, 49, 3, 18);
    ctx.fillRect(cx - 10, 67, 21, 3);
    ctx.fillRect(cx - 6, 53, 12, 3);
    ctx.fillRect(cx - 6, 56, 3, 7);
    ctx.fillRect(cx + 3, 56, 3, 7);
    ctx.fillRect(cx - 3, 58, 6, 4);
    ctx.fillStyle = '#70b8ff';
    ctx.fillRect(cx - 1, 59, 2, 2);

    // Cotton batting bursting out of seam tears
    ctx.fillStyle = '#f7f4ec';
    ctx.fillRect(cx - 46, 74, 9, 9);
    ctx.fillRect(cx - 48, 76, 4, 5);
    ctx.fillRect(cx + 35, 32, 8, 7);
  });

  // 3. Pauldron: stitched cloth & cardboard shoulder plate
  const pauldron = makeCanvas(68, 64, (ctx, w) => {
    const cx = w / 2;
    // Cloth spike
    ctx.fillStyle = '#a88358';
    ctx.fillRect(16, 12, 11, 14);
    ctx.fillStyle = '#994340';
    ctx.fillRect(38, 10, 12, 14);
    // Shoulder dome
    for (let y = 18; y <= 55; y++) {
      const hw = Math.round(27 - Math.max(0, y - 34) * 0.45);
      ctx.fillStyle = y < 38 ? '#b59064' : '#96724b';
      ctx.fillRect(cx - hw, y, hw * 2, 1);
    }
    // Blue tarp patch + tape
    ctx.fillStyle = '#426085';
    ctx.fillRect(cx - 18, 24, 22, 18);
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx - 22, 44, 44, 5);
    // Marker-drawn glowing trim line
    ctx.fillStyle = '#2472e8';
    ctx.fillRect(cx - 12, 31, 16, 3);
    drawCrossStitches(ctx, cx - 17, 41, 4, false);
  });

  // 4. Pelvis: rope belt + patchwork cloth skirt
  const pelvis = makeCanvas(102, 38, (ctx, w) => {
    const cx = w / 2;
    for (let y = 4; y <= 24; y++) {
      const hw = Math.round(42 - (y - 4) * 0.25);
      ctx.fillStyle = '#9e7a52';
      ctx.fillRect(cx - hw, y, hw * 2, 1);
    }
    // Rope belt
    ctx.fillStyle = '#dfd4b8';
    ctx.fillRect(cx - 41, 11, 82, 4);
    // Cardboard buckle with marker yellow
    ctx.fillStyle = '#e3dac3';
    ctx.fillRect(cx - 8, 7, 16, 12);
    ctx.fillStyle = '#d49d2a';
    ctx.fillRect(cx - 6, 9, 12, 8);
    // Cloth loincloth flap
    ctx.fillStyle = '#426085';
    ctx.fillRect(cx - 12, 20, 24, 14);
    drawCrossStitches(ctx, cx - 10, 22, 4, false);
  });

  // 5. Thigh: stitched cloth trouser leg
  const thigh = makeCanvas(38, 52, (ctx, w) => {
    const cx = w / 2;
    for (let y = 4; y <= 47; y++) {
      const hw = Math.round(13 - Math.abs(y - 24) * 0.14);
      ctx.fillStyle = y < 26 ? '#b08b5f' : '#96724b';
      ctx.fillRect(cx - hw, y, hw * 2, 1);
    }
    ctx.fillStyle = '#994340';
    ctx.fillRect(cx - 10, 14, 14, 12);
    ctx.fillStyle = '#dfd4b8';
    ctx.fillRect(cx - 11, 36, 22, 4);
    drawCrossStitches(ctx, cx - 9, 25, 3, false);
  });

  // 6. Shin: stuffed knee patch + cardboard guard
  const shin = makeCanvas(36, 52, (ctx, w) => {
    const cx = w / 2;
    // Cardboard knee pad
    ctx.fillStyle = '#d4b886';
    ctx.fillRect(cx - 12, 3, 24, 14);
    ctx.fillStyle = '#2472e8';
    ctx.fillRect(cx - 5, 8, 10, 4);
    // Lower leg cloth
    for (let y = 16; y <= 48; y++) {
      const hw = Math.round(11 - (y - 16) * 0.06);
      ctx.fillStyle = '#a88358';
      ctx.fillRect(cx - hw, y, hw * 2, 1);
    }
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx - 9, 29, 18, 4);
  });

  // 7. Boot: stuffed burlap sack boot
  const boot = makeCanvas(46, 22, (ctx, w) => {
    const cx = w / 2;
    ctx.fillStyle = '#8b6842';
    ctx.fillRect(cx - 19, 7, 31, 11);
    ctx.fillRect(cx - 10, 3, 22, 5);
    // Masking tape sole
    ctx.fillStyle = '#d9cfb6';
    ctx.fillRect(cx - 20, 15, 32, 3);
    drawCrossStitches(ctx, cx - 12, 9, 3, false);
  });

  // 8. Arm segment
  const armSeg = makeCanvas(36, 78, (ctx, w) => {
    const cx = w / 2;
    for (let y = 4; y <= 74; y++) {
      const hw = Math.round(12 - Math.abs(y - 39) * 0.08);
      ctx.fillStyle = y % 3 === 0 ? '#a68258' : '#b89265';
      ctx.fillRect(cx - hw, y, hw * 2, 1);
    }
    // Blue tarp band + twine
    ctx.fillStyle = '#426085';
    ctx.fillRect(cx - 10, 26, 20, 14);
    ctx.fillStyle = '#dfd4b8';
    ctx.fillRect(cx - 10, 56, 20, 3);
    drawCrossStitches(ctx, cx - 8, 28, 3, false);
  });

  // 9. Fist: giant stuffed sandbag boxing glove
  const fist = makeCanvas(64, 66, (ctx, w) => {
    const cx = w / 2;
    ctx.fillStyle = '#b59064';
    ctx.fillRect(cx - 22, 8, 44, 40);
    ctx.fillStyle = '#994340';
    ctx.fillRect(cx - 18, 12, 20, 16);
    // Stitched cloth fingers
    for (const fx of [-15, -2, 11]) {
      ctx.fillStyle = '#d4b886';
      ctx.fillRect(cx + fx, 46, 7, 13);
      ctx.fillStyle = '#1f232e';
      ctx.fillRect(cx + fx + 2, 48, 2, 8);
    }
    // Duct tape knuckle strap
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx - 20, 36, 40, 6);
    drawCrossStitches(ctx, cx - 16, 28, 4, false);
  });

  // 10. Sword hand
  const swordHand = makeCanvas(36, 34, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#a88358';
    ctx.fillRect(cx - 12, cy - 11, 24, 22);
    ctx.fillStyle = '#dfd4b8';
    ctx.fillRect(cx - 9, cy - 3, 18, 5);
  });

  // 11. Greatsword: giant wooden plank + duct tape + blue marker zigzags!
  const greatsword = makeCanvas(46, 172, (ctx, w) => {
    const cx = w / 2;
    // Handle wrapped in twine
    ctx.fillStyle = '#6f4e2e';
    ctx.fillRect(cx - 4, 4, 8, 22);
    ctx.fillStyle = '#d9cfb6';
    ctx.fillRect(cx - 7, 4, 14, 6);
    // Wooden crossguard plank
    ctx.fillStyle = '#8b5e35';
    ctx.fillRect(cx - 18, 24, 36, 10);
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx - 6, 23, 12, 12);

    // Wide wooden blade plank
    for (let y = 34; y <= 162; y++) {
      let hw = 13;
      if (y > 134) hw = Math.max(1, Math.round(13 - (y - 134) * 0.44));
      ctx.fillStyle = y % 7 === 0 ? '#855830' : '#a87544';
      ctx.fillRect(cx - hw, y, hw * 2, 1);
      // Lighter bevel edge
      ctx.fillStyle = '#c99b66';
      ctx.fillRect(cx - hw, y, 3, 1);
      ctx.fillRect(cx + hw - 3, y, 3, 1);
    }
    // Duct tape reinforcement wraps
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx - 13, 54, 26, 7);
    ctx.fillRect(cx - 13, 112, 26, 6);
    // Crooked blue marker-pen fuller lines pretending to be arcane runes
    ctx.fillStyle = '#2678ed';
    for (let y = 42; y < 142; y += 3) {
      const wobble = ((y / 3) | 0) % 2 === 0 ? -1 : 1;
      ctx.fillRect(cx + wobble - 1, y, 3, 3);
    }
  });

  // 12. Cardboard "floating stone tablet" with marker squiggles
  const tablet = makeCanvas(22, 36, (ctx) => {
    ctx.fillStyle = '#caa774';
    ctx.fillRect(3, 3, 16, 30);
    ctx.fillStyle = '#b08b58';
    ctx.fillRect(3, 28, 16, 5);
    // Corrugated cardboard lines
    ctx.fillStyle = '#947042';
    ctx.fillRect(4, 10, 14, 1);
    ctx.fillRect(4, 22, 14, 1);
    // Blue marker-pen runes
    ctx.fillStyle = '#2374eb';
    ctx.fillRect(9, 7, 4, 2);
    ctx.fillRect(7, 11, 8, 2);
    ctx.fillRect(10, 13, 2, 8);
    ctx.fillRect(7, 17, 8, 2);
    ctx.fillRect(8, 23, 6, 2);
  });

  return { head, torso, pauldron, pelvis, thigh, shin, boot, armSeg, fist, swordHand, greatsword, tablet };
}

interface SandbagDebris {
  x: number;
  y: number;
  vy: number;
  r: number;
  warnTimer: number;
  maxWarn: number;
}

function solveLegIK(hx: number, hy: number, ax: number, ay: number, l1 = LEG_SEG_LEN, l2 = LEG_SEG_LEN): { kx: number; ky: number } {
  const dx = ax - hx;
  const dy = ay - hy;
  const d = Math.max(14, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy)));
  const baseAng = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const bend = Math.acos(cosA);
  const thighAng = baseAng + bend;
  return {
    kx: hx + Math.cos(thighAng) * l1,
    ky: hy + Math.sin(thighAng) * l1,
  };
}

export const ClothVolcanosBoss: BossEntity & {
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
  closeTicks: number;
  thrustStartX: number;
  thrustEndX: number;
  thrustTipEndX: number;
  slamImpactDone: boolean;
  shockProjectiles: Array<{ x: number; vx: number; life: number }>;
  debris: SandbagDebris[];
  hitFlash: number;
  onDefeatedCb: (() => void) | null;
  setDefeatedCallback(cb: (() => void) | null): void;
  initSprites(): void;
  localToWorld(lx: number, ly: number): { x: number; y: number };
  upperToLocal(ux: number, uy: number): { lx: number; ly: number };
  updateParts(): void;
  updateCape(dt: number): void;
  isPlayerInFront(player: PlayerInterface, backMargin?: number): boolean;
  chooseAttack(player: PlayerInterface): void;
  finishCombo(player: PlayerInterface): void;
  swordDamageMult(): number;
  drawArm(ctx: CanvasRenderingContext2D, sp: ClothSprites, sx: number, sy: number, fx: number, fy: number, isFront: boolean): void;
  drawLeg(ctx: CanvasRenderingContext2D, sp: ClothSprites, hx: number, hy: number, fx: number, fy: number, footPitch: number): void;
} = {
  id: 'cloth_volcanos',
  name: '訓練の布巨人 ゔぉるかのす',
  subName: 'PATCHWORK TRAINING COLOSSUS',
  stageTheme: 'vanguard_outpost',
  phase2Label: '',
  desc: 'ヴォルカノスを等身大で模した巨大な布製模擬人形。第1形態の型のみを使い、攻撃力も抑えられている。',
  color: '#d4a66a',
  p2Color: '#d4a66a',

  x: 680,
  y: 238,
  jumpY: 0,
  vx: 0,
  facing: -1,
  hp: 2900,
  delayedHp: 2900,
  maxHp: 2900,
  posture: 0,
  maxPosture: 150,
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
  closeTicks: 0,
  thrustStartX: 680,
  thrustEndX: 522,
  thrustTipEndX: 351,
  slamImpactDone: false,
  shockProjectiles: [],
  debris: [],
  hitFlash: 0,
  comboHitsLeft: 0,
  onDefeatedCb: null,

  setDefeatedCallback(cb) {
    this.onDefeatedCb = cb;
  },

  initSprites() {
    if (!cachedSprites) {
      cachedSprites = buildClothSprites();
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

  // Stay inside training arena when defeated instead of exiting to victory modal
  isDead() {
    return false;
  },

  isDeathDone() {
    return false;
  },

  getFocusX() {
    return this.x;
  },

  getHudInfo() {
    return {
      name: this.name,
      p2Title: '',
      hp: this.hp,
      delayedHp: this.delayedHp,
      maxHp: this.maxHp,
      posture: this.posture,
      maxPosture: this.maxPosture,
      phase: 1,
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
    this.maxPosture = 150;
    this.postureDelay = 0;
    this.fatalTaken = false;
    this.partBreaker = BossUtil.createPartBreaker({
      HEAD: { hp: 360, label: 'ハリボテ角破損（弱点露出）' },
      SWORD: { hp: 420, label: '木製大剣破損（威力ダウン）' },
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
    this.closeTicks = 0;
    this.slamImpactDone = false;
    this.shockProjectiles = [];
    this.debris = [];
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
    this.updateParts();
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
          Effects.spawnParticles(this.x + (Math.random() - 0.5) * 44, GY() - 4 - Math.random() * 14, '#e6d3a7', 1, 2.2, 1.6, -0.04);
        }
      }
    } else if (t < 52) {
      Effects.camX = lerp(Effects.camX, 420, 0.1);
      this.jumpY = Math.max(0, this.jumpY - 19);
      if (this.jumpY > 0 && Math.random() < 0.9) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 38, GY() - this.jumpY - 40, '#f5f0e2', 2, 2.4, 1.8, -0.08);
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
        Effects.triggerFlash(0.28, '#ffe088');
        Effects.triggerZoom(1.07, 14);
        Effects.addShockwave(this.x, GY(), '#d4a66a', 195, 4);
        Effects.addShockwave(this.swordMidPos.x, GY(), '#f5f0e2', 115, 2.5);
        Effects.spawnParticles(this.x, GY() - 4, '#f5f0e2', 32, 5.0, 2.5, 0.1);
      }
    } else if (t < 88) {
      this.bodyDropY = lerp(this.bodyDropY, 64, 0.12);
      this.torsoTilt = lerp(this.torsoTilt, -0.26, 0.12);
      this.headPitch = lerp(this.headPitch, 0.28, 0.12);
      this.armAngleSword = lerp(this.armAngleSword, -2.85, 0.15);
      this.swordRot = lerp(this.swordRot, 0.1, 0.15);
      this.armAngleFist = lerp(this.armAngleFist, 2.02, 0.15);
      if (Math.random() < 0.45) {
        Effects.spawnParticles(this.corePos!.x + (Math.random() - 0.5) * 24, this.corePos!.y + (Math.random() - 0.5) * 18, '#77bbff', 1, 1.8, 1.5, -0.04);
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
        Effects.spawnParticles(this.swordMidPos.x, GY() - 4, '#d4b886', 14, 3.2, 2);
      }
      if (t >= 92) {
        this.armAngleSword = lerp(this.armAngleSword, 0.65, 0.15);
        this.swordRot = lerp(this.swordRot, -0.65, 0.15);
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
        Effects.addShockwave(this.x - 24, GY(), '#d4a66a', 58, 2);
        Effects.spawnParticles(this.x - 24, GY() - 2, '#f5f0e2', 14, 3.0, 2);
      }
    } else if (t < 196) {
      this.x = 680;
      this.frontFootLift = 0;
      if (!flags.eyeFlashed) {
        flags.eyeFlashed = true;
        Sound.eyeFlash();
        Effects.spawnParticles(this.headPos!.x, this.headPos!.y, '#88ddff', 22, 4.2, 2, 0.02);
      }
      this.armAngleSword = lerp(this.armAngleSword, -1.45, 0.15);
      this.swordRot = lerp(this.swordRot, 2.75, 0.15);
      this.armAngleFist = lerp(this.armAngleFist, 2.25, 0.14);
      this.torsoTilt = lerp(this.torsoTilt, 0.18, 0.12);
      this.headPitch = lerp(this.headPitch, -0.16, 0.12);
      if (t >= 165 && !flags.roared) {
        flags.roared = true;
        this.bodyScaleX = 0.92;
        this.bodyScaleY = 1.1;
        Sound.bossRoar();
        Effects.shakeMag = 8.5;
        Effects.triggerZoom(1.11, 22);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#d4a66a', 235, 4);
        Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#f5f0e2', 135, 2.5);
        Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#f5f0e2', 32, 5.4, 2.4);
      }
      if (t >= 165 && Math.random() < 0.65) {
        Effects.spawnParticles(this.x + (Math.random() - 0.5) * 90, GY() - 8 - Math.random() * 140, '#f5f0e2', 1, 2.4, 1.8, -0.06);
      }
    } else if (t < 235) {
      this.torsoTilt = lerp(this.torsoTilt, 0, 0.1);
      this.headPitch = lerp(this.headPitch, 0, 0.1);
      this.bodyDropY = lerp(this.bodyDropY, 0, 0.12);
      this.armAngleSword = lerp(this.armAngleSword, 1.24, 0.11);
      this.swordRot = lerp(this.swordRot, -0.35, 0.11);
      this.armAngleFist = lerp(this.armAngleFist, 1.88, 0.11);
    } else if (t < 275) {
      const targetCam = Math.max(0, Math.min(WW() - Const.PW, 290 * 0.55 + this.x * 0.45 - Const.PW / 2));
      Effects.camX = lerp(Effects.camX, targetCam, 0.12);
    } else {
      return true;
    }
    this.updateCape(1);
    this.updateParts();
    return false;
  },

  updateCape(dt) {
    const gy = GY();
    const anchor = this.upperToLocal(42, gy - 164 + Math.sin(this.breathPhase) * 2);
    this.capeNodes[0].x = anchor.lx;
    this.capeNodes[0].y = anchor.ly;
    const windBack = Math.max(0.55, Math.abs(this.vx) * 0.45 + (this.state === 'WINDUP' ? 0.95 : 0.55));
    for (let i = 1; i < this.capeNodes.length; i++) {
      const prev = this.capeNodes[i - 1];
      const cur = this.capeNodes[i];
      const wave = Math.sin(performance.now() * 0.006 + i * 0.9) * 0.6;
      cur.x += (windBack * 0.8 + wave * 0.25) * dt;
      cur.y += (1.15 + Math.cos(performance.now() * 0.008 + i) * 0.3) * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const segLen = 17;
      const d = Math.hypot(dx, dy) || 1;
      cur.x = prev.x + (dx / d) * segLen;
      cur.y = Math.min(gy - 3, prev.y + (dy / d) * segLen);
    }
  },

  updateParts() {
    const b = Math.sin(this.breathPhase) * 2.5;
    const gy = GY();
    if (this.state === 'IDLE' || this.state === 'MOVE') {
      const walkSwing = this.state === 'MOVE' ? Math.sin(this.walkCycle) * 0.11 : 0;
      this.armAngleFist = 1.88 + Math.sin(this.breathPhase * 0.8) * 0.09 - walkSwing;
      this.armAngleSword = 1.24 - Math.sin(this.breathPhase * 0.8) * 0.09 + walkSwing * 0.75;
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
    if (this.state === 'DEFEATED') return [];
    return [
      { x: this.headPos!.x, y: this.headPos!.y, type: 'BOSS_HEAD' },
      { x: this.corePos!.x, y: this.corePos!.y, type: 'BOSS_CORE' },
      { x: this.x - 44 * this.facing, y: this.corePos!.y - 26, type: 'BOSS_SHOULDER' },
    ];
  },

  getHitTargets(): HitTarget[] {
    if (this.state === 'DEFEATED' || this.jumpY > 80) return [];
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
    if (this.state === 'DEFEATED' || this.state === 'STAGGER') return;
    this.postureDelay = 130;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    if (this.posture >= this.maxPosture) {
      this.posture = 0;
      this.fatalTaken = false;
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.swordStuck = false;
      this.comboHitsLeft = 0;
      this.frontFootLift = 0;
      this.backFootLift = 0;
      this.flinchTimer = 16;
      if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
      Sound.bossSlam();
      Effects.triggerHitStop(8, 6);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe055', 120, 3);
      Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#f5f0e2', 20, 3.8, 2);
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 16, 'STANCE BROKEN!! 致命チャンス！', '#ffe055', 26);
    }
  },

  updatePosture(dt) {
    if (this.state !== 'STAGGER' && this.state !== 'DEFEATED') {
      if (this.postureDelay > 0) this.postureDelay -= dt;
      else if (this.posture > 0) this.posture = Math.max(0, this.posture - 0.18 * dt);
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
    if (this.state === 'DEFEATED' || this.state === 'STAGGER') return;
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
    if (this.state === 'DEFEATED') return;
    if (this.state === 'STAGGER') dmg = Math.round(dmg * 1.45);
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 5;
    if (isCrit) {
      this.bodyScaleX = 1.04;
      this.bodyScaleY = 0.96;
    }
    Sound.hit(isCrit);
    // Fluffy cotton stuffing & cloth scraps instead of steel sparks
    Effects.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#f5f0e2', isCrit ? 14 : 7, isCrit ? 3.8 : 2.6, 2.2);
    Effects.spawnParticles(hitX, hitY, '#c9a675', 4, 2.4, 1.8);
    Effects.spawnFloatingText(
      hitX + (Math.random() - 0.5) * 14,
      hitY - 8,
      label || `${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#ffdd44' : '#ffffff',
      isCrit ? 24 : 18
    );

    if (this.partBreaker && (partId === 'HEAD' || partId === 'SWORD')) {
      const brokenNow = this.partBreaker.damage(partId, dmg, hitX, hitY);
      if (brokenNow && this.state !== 'STAGGER' && this.hp > 0) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.recoverDur = 44;
        this.isParryable = false;
        this.isUnblockable = false;
        this.frontFootLift = 0;
        this.flinchTimer = 24;
        this.torsoTilt = 0.28;
        this.headPitch = 0.26;
        this.bodyScaleX = 1.1;
        this.bodyScaleY = 0.9;
        this.addPosture!(40);
      }
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'DEFEATED';
      this.stateTimer = 0;
      this.isParryable = false;
      this.isUnblockable = false;
      this.shockProjectiles = [];
      this.debris = [];
      this.frontFootLift = 0;
      this.backFootLift = 0;
      if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
      Sound.confirm();
      Sound.bossSlam();
      Effects.triggerHitStop(10, 6);
      Effects.triggerFlash(0.35, '#ffe899');
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe066', 160, 3);
      Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#f7f4ec', 36, 4.8, 2.5);
      Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#cfa66e', 18, 4.0, 2.2);
      Effects.spawnFloatingText(this.headPos!.x, this.headPos!.y - 20, '布巨人 ゔぉるかのす 撃破！！', '#ffe066', 26);
      this.onDefeatedCb?.();
    }
  },

  onParried(knockDir) {
    if (this.state === 'DEFEATED') return;
    this.addPosture!(50);
    if (this.state === 'STAGGER') return;
    this.flinchTimer = 18;
    this.torsoTilt = 0.22;
    this.headPitch = 0.16;

    if (this.currentPattern === 'CROSS_COMBO' && (this.comboHitsLeft ?? 0) > 1) {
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

  chooseAttack(player) {
    this.facing = player.x < this.x ? -1 : 1;
    this.hitPlayerThisAttack = false;
    this.slamImpactDone = false;
    this.swordStuck = false;
    if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;

    const dist = Math.abs(player.x - this.x);
    let pool: string[] = [];

    // Strictly Phase 1 Volcanos moveset (no LASER / METEOR_DROP / TRIPLE_FRENZY / swordWaves)
    const playerInAir = player.y < GY() - 38;
    if (playerInAir && dist < 185 && Math.random() < 0.78) {
      pool.push('ANTI_AIR_SLASH', 'ANTI_AIR_PULSE', 'ANTI_AIR_SLASH');
    } else if (dist < 62 && this.closeTicks > 24) {
      pool.push('SHOCK_BURST', 'SHOCK_BURST', 'STOMP');
    } else if (dist <= 190) {
      pool.push('QUICK_FIST', 'SWORD_SWEEP', 'DELAY_SLAM', 'STOMP', 'CROSS_COMBO');
    } else {
      pool.push('THRUST_CHARGE', 'THRUST_CHARGE', 'SWORD_SWEEP', 'STOMP');
    }

    pool = pool.filter((p) => p !== this.lastPattern);
    if (pool.length === 0) pool = [dist <= 190 ? 'DELAY_SLAM' : 'THRUST_CHARGE'];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.currentPattern = pick;
    this.lastPattern = pick;
    this.state = 'WINDUP';
    this.stateTimer = 0;

    this.isUnblockable = ['STOMP', 'ANTI_AIR_PULSE', 'SHOCK_BURST'].includes(pick);
    this.isParryable = !this.isUnblockable;
    this.comboHitsLeft = pick === 'CROSS_COMBO' ? 2 : 1;

    const timingMap: Record<string, { w: number; r: number }> = {
      QUICK_FIST: { w: 25, r: 18 },
      SHOCK_BURST: { w: 28, r: 24 },
      SWORD_SWEEP: { w: 30, r: 24 },
      DELAY_SLAM: { w: 54, r: 46 },
      CROSS_COMBO: { w: 26, r: 38 },
      THRUST_CHARGE: { w: 36, r: 38 },
      STOMP: { w: 36, r: 28 },
      ANTI_AIR_SLASH: { w: 22, r: 24 },
      ANTI_AIR_PULSE: { w: 26, r: 24 },
    };
    const tm = timingMap[pick] || { w: 30, r: 24 };
    this.windupDur = tm.w;
    this.recoverDur = tm.r;

    if (pick === 'SHOCK_BURST') this.closeTicks = 0;
    if (pick === 'THRUST_CHARGE') {
      const dashDist = 158;
      this.thrustStartX = this.x;
      this.thrustEndX = Math.max(195, Math.min(WW() - 65, this.x + this.facing * dashDist));
      this.thrustTipEndX = Math.max(110, Math.min(WW() - 12, this.thrustEndX + this.facing * 171));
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
      this.windupDur = 18;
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
    this.breathPhase += 0.042 * dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.2 * dt);

    this.bodyScaleX = lerp(this.bodyScaleX, 1, 0.16 * dt);
    this.bodyScaleY = lerp(this.bodyScaleY, 1, 0.16 * dt);
    this.headPitch = lerp(this.headPitch, 0, 0.14 * dt);

    if (this.state === 'DEFEATED') {
      this.stateTimer = (this.stateTimer ?? 0) + dt;
      this.bodyDropY = lerp(this.bodyDropY, 96, 0.14 * dt);
      this.torsoTilt = lerp(this.torsoTilt, -0.58, 0.12 * dt);
      this.headPitch = lerp(this.headPitch, 0.42, 0.12 * dt);
      this.armAngleSword = lerp(this.armAngleSword, 2.05, 0.1 * dt);
      this.swordRot = lerp(this.swordRot, 1.5, 0.1 * dt);
      this.armAngleFist = lerp(this.armAngleFist, 2.4, 0.1 * dt);
      this.frontFootX = lerp(this.frontFootX, -18, 0.12 * dt);
      this.backFootX = lerp(this.backFootX, 18, 0.12 * dt);
      this.updateCape(dt);
      this.updateParts();
      return;
    }

    if (Math.abs(player.x - this.x) < 58 && player.y > GY() - 75 && this.state !== 'STAGGER') {
      this.closeTicks += dt;
    } else {
      this.closeTicks = Math.max(0, this.closeTicks - 0.5 * dt);
    }

    const swMult = this.swordDamageMult();
    this.stateTimer = (this.stateTimer ?? 0) + dt;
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
      if (t > 24) {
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
      const walkSpd = 0.054;
      this.walkCycle += walkSpd * dt;
      const tau = Math.PI * 2;
      const cyc = ((this.walkCycle % tau) + tau) % tau;
      const halfIdx = cyc < Math.PI ? 0 : 1;
      const u = (cyc - halfIdx * Math.PI) / Math.PI;

      const strideLen = 36;
      const pushRate = 0.35 + 1.05 * Math.sin(u * Math.PI);
      const pushMean = 0.35 + 2.1 / Math.PI;
      const stepDx = (strideLen / (Math.PI * pushMean)) * walkSpd * pushRate * dt;
      this.x = Math.max(205, Math.min(WW() - 85, this.x + dir * stepDx));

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

      const plantSink = u < 0.32 ? Math.sin((u / 0.32) * Math.PI) * 7.5 : 0;
      const strideSink = Math.sin(u * Math.PI) * 4.5;
      this.bodyDropY = lerp(this.bodyDropY, 2 + plantSink + strideSink, 0.32);
      this.torsoTilt = lerp(this.torsoTilt, -0.065 - Math.sin(u * Math.PI) * 0.035 + (u < 0.22 ? 0.03 : 0), 0.15);

      if (halfIdx !== this.walkStepFlag) {
        this.walkStepFlag = halfIdx;
        const plantedLocalX = halfIdx === 1 ? -48 : 8;
        const plantedWorldX = this.x + plantedLocalX * -this.facing;
        Sound.bossStep();
        Effects.shakeMag = Math.max(Effects.shakeMag, 2.0);
        Effects.spawnParticles(plantedWorldX, GY() - 2, '#c9a675', 6, 2.2, 1.8);
      }

      const distNow = Math.abs(player.x - this.x);
      if (distNow < 120 || (distNow < 155 && (u < 0.14 || u > 0.88)) || t > 110) {
        this.chooseAttack(player);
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
      this.x = Math.max(205, Math.min(WW() - 85, this.x + this.vx * dt));
      if (t > 145) {
        this.fatalTaken = false;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      const wd = this.windupDur;
      if (pat !== 'STOMP') {
        this.frontFootLift = lerp(this.frontFootLift, 0, 0.25);
        this.backFootLift = lerp(this.backFootLift, 0, 0.25);
      }

      if (pat === 'DELAY_SLAM') {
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
        } else if (t < wd * 0.42) {
          this.bodyDropY = lerp(this.bodyDropY, 0, 0.15);
        }
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.slamImpactDone = false;
          Sound.swordSwing();
        }
      } else if (pat === 'SWORD_SWEEP' || (pat === 'CROSS_COMBO' && this.comboHitsLeft === 1)) {
        this.armAngleSword = lerp(this.armAngleSword, -0.35, 0.18);
        this.swordRot = lerp(this.swordRot, -1.7, 0.18);
        this.torsoTilt = lerp(this.torsoTilt, 0.18, 0.16);
        this.bodyDropY = lerp(this.bodyDropY, 0, 0.16);
        this.frontFootX = lerp(this.frontFootX, -10, 0.16);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          Sound.swordSwing();
        }
      } else if (pat === 'QUICK_FIST' || (pat === 'CROSS_COMBO' && this.comboHitsLeft === 2)) {
        this.armAngleFist = lerp(this.armAngleFist, -1.55, 0.22);
        this.torsoTilt = lerp(this.torsoTilt, 0.15, 0.18);
        this.bodyDropY = lerp(this.bodyDropY, 16, 0.15);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
        }
      } else if (pat === 'THRUST_CHARGE') {
        this.armAngleSword = lerp(this.armAngleSword, 0.72, 0.22);
        this.swordRot = lerp(this.swordRot, 1.57, 0.24);
        this.armAngleFist = lerp(this.armAngleFist, 0.95, 0.2);
        this.bodyDropY = lerp(this.bodyDropY, 56, 0.2);
        this.torsoTilt = lerp(this.torsoTilt, -0.1, 0.18);
        this.frontFootX = lerp(this.frontFootX, -22, 0.18);
        this.backFootX = lerp(this.backFootX, 24, 0.18);
        this.bodyScaleX = 1.06;
        this.bodyScaleY = 0.94;
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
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
          Effects.triggerHitStop(5, 5);
          Effects.addShockwave(this.x, GY() - 24, '#ff6644', 110, 3);
          Effects.spawnParticles(this.x, GY() - 24, '#f5f0e2', 20, 4.5, 2.2);
          if (Math.abs(player.x - this.x) < 105 && player.y > GY() - 90) {
            // 1/5 damage: 36 -> 7
            player.receiveAttack(7, player.x < this.x ? -1 : 1, this.x, GY() - 24, false, this);
          }
        }
      } else if (pat === 'STOMP') {
        this.frontFootLift = lerp(this.frontFootLift, 48, 0.18);
        this.frontFootX = lerp(this.frontFootX, -14, 0.18);
        this.backFootX = lerp(this.backFootX, 10, 0.16);
        this.bodyDropY = lerp(this.bodyDropY, -4, 0.16);
        this.torsoTilt = lerp(this.torsoTilt, 0.18, 0.16);
        this.headPitch = -0.12;
        this.armAngleFist = lerp(this.armAngleFist, 0.85, 0.16);
        this.armAngleSword = lerp(this.armAngleSword, 0.75, 0.16);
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
          Effects.triggerHitStop(4, 4.5);
          Effects.addShockwave(stompX, GY(), '#ff5533', 105, 2.5);
          Effects.spawnParticles(stompX, GY() - 2, '#d4b483', 16, 3.6, 2);
          if (Math.abs(player.x - this.x) < 96 && player.y > GY() - 34) {
            // 1/5 damage: 30 -> 6
            player.receiveAttack(6, player.x < this.x ? -1 : 1, stompX, GY() - 12, false, this);
          }
          this.shockProjectiles.push({ x: stompX - 14, vx: -4.6, life: 120 });
          this.shockProjectiles.push({ x: stompX + 14, vx: 4.6, life: 120 });
          for (let i = 0; i < 4; i++) {
            const warnDur = 26 + i * 4;
            this.debris.push({
              x: Math.max(190, Math.min(WW() - 40, player.x + (Math.random() - 0.5) * 280)),
              y: -14,
              vy: 2.1 + Math.random() * 1.2,
              r: 6,
              warnTimer: warnDur,
              maxWarn: warnDur,
            });
          }
        }
      } else if (pat === 'ANTI_AIR_SLASH') {
        this.armAngleSword = lerp(this.armAngleSword, 2.35, 0.22);
        this.swordRot = lerp(this.swordRot, 0.6, 0.22);
        this.bodyDropY = lerp(this.bodyDropY, 18, 0.16);
        this.torsoTilt = lerp(this.torsoTilt, -0.16, 0.18);
        if (t >= wd) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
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
          Effects.triggerHitStop(4, 5);
          Effects.addShockwave(this.headPos!.x, this.headPos!.y + 15, '#ff4444', 130, 3);
          Effects.spawnParticles(this.headPos!.x, this.headPos!.y + 15, '#f5f0e2', 20, 4.5, 2.2);
          if (player.y < GY() - 32 && Math.hypot(player.x - this.x, player.y - 10 - (this.headPos!.y + 20)) < 145) {
            // 1/5 damage: 36 -> 7
            player.receiveAttack(7, player.x < this.x ? -1 : 1, this.headPos!.x, this.headPos!.y, false, this);
          }
        }
      }
    } else if (this.state === 'ATTACK') {
      const pat = this.currentPattern;

      if (pat === 'DELAY_SLAM') {
        if (t < 7 && Math.abs(player.x - this.x) > 75 && this.isPlayerInFront(player)) {
          this.x = Math.max(205, Math.min(WW() - 70, this.x + this.facing * 2.6 * dt));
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

        if (t >= 6 && t <= 13 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -16)) {
          const hitBlade =
            pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 23;
          const groundImpactHit = t >= 9 && Math.abs(player.x - this.swordMidPos.x) < 90 && player.y > GY() - 38;
          const closeFront = t >= 8.5 && Math.abs(player.x - this.x) < 56 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48;
          if (hitBlade || groundImpactHit || closeFront) {
            this.hitPlayerThisAttack = true;
            // 1/5 damage: 40 -> 8
            player.receiveAttack(Math.round(8 * swMult), this.facing, this.swordMidPos.x, Math.min(GY() - 10, this.swordMidPos.y), true, this);
          }
        }

        if (!this.slamImpactDone && t >= 9) {
          this.slamImpactDone = true;
          this.bodyScaleX = 1.12;
          this.bodyScaleY = 0.88;
          const midX = Math.max(24, Math.min(WW() - 24, this.swordMidPos.x));
          const tipX = Math.max(24, Math.min(WW() - 24, this.swordTipPos.x));
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 6.5);
          Effects.addShockwave(midX, GY(), '#e6b872', 88, 2.5);
          Effects.spawnParticles(tipX, GY() - 3, '#f5f0e2', 16, 3.6, 2);
        }
        if (t >= 18) this.finishCombo(player);
      } else if (pat === 'SWORD_SWEEP' || (pat === 'CROSS_COMBO' && this.comboHitsLeft === 1)) {
        if (t < 9 && Math.abs(player.x - this.x) > 75 && this.isPlayerInFront(player)) {
          this.x = Math.max(205, Math.min(WW() - 70, this.x + this.facing * 3.0 * dt));
        }
        this.armAngleSword = lerp(this.armAngleSword, 2.68, 0.34);
        this.swordRot = lerp(this.swordRot, 1.55, 0.36);
        this.armAngleFist = lerp(this.armAngleFist, 0.88, 0.28);
        this.torsoTilt = lerp(this.torsoTilt, -0.2, 0.28);
        this.bodyDropY = lerp(this.bodyDropY, 16, 0.24);
        this.frontFootX = lerp(this.frontFootX, -20, 0.24);
        this.updateParts();
        if (t >= 4 && t <= 15 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -16)) {
          const closeFront = Math.abs(player.x - this.x) < 52 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48;
          if (
            closeFront ||
            pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 20
          ) {
            this.hitPlayerThisAttack = true;
            // 1/5 damage: 32 -> 6
            player.receiveAttack(Math.round(6 * swMult), this.facing, this.swordMidPos.x, this.swordMidPos.y, true, this);
          }
        }
        if (t >= 20) this.finishCombo(player);
      } else if (pat === 'QUICK_FIST' || (pat === 'CROSS_COMBO' && this.comboHitsLeft === 2)) {
        const dist = Math.abs(player.x - this.x);
        if (t < 8 && dist > 95 && this.isPlayerInFront(player)) {
          this.x = Math.max(205, Math.min(WW() - 70, this.x + this.facing * 2.8 * dt));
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
            // 1/5 damage: 26 -> 5
            player.receiveAttack(5, this.facing, this.fistPos.x, this.fistPos.y, true, this);
          }
        }
        if (Math.floor(t) === 9) {
          this.bodyScaleX = 1.09;
          this.bodyScaleY = 0.91;
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 3.2);
          Effects.addShockwave(this.fistPos.x, GY(), '#e6b872', 58, 2);
          Effects.spawnParticles(this.fistPos.x, GY(), '#f5f0e2', 12, 2.8, 2);
        }
        if (t >= 18) this.finishCombo(player);
      } else if (pat === 'THRUST_CHARGE') {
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
        if (Math.random() < 0.6) {
          Effects.spawnParticles(this.x - this.facing * 20, GY() - 3, '#d4b483', 2, 2.2, 1.4);
        }
        if (t >= 1 && t <= 22 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -14)) {
          const closeFront = Math.abs(player.x - this.x) < 54 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48;
          if (
            closeFront ||
            pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 22
          ) {
            this.hitPlayerThisAttack = true;
            // 1/5 damage: 36 -> 7
            player.receiveAttack(Math.round(7 * swMult), this.facing, this.swordTipPos.x, this.swordTipPos.y, true, this);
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
        if (t >= 2 && t <= 14 && !this.hitPlayerThisAttack) {
          const hitSeg = pointToSeg(player.x, player.y - 10, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 28;
          const hitTop = player.y < GY() - 35 && Math.hypot(player.x - this.headPos!.x, player.y - 10 - this.headPos!.y) < 92;
          if (hitSeg || hitTop) {
            this.hitPlayerThisAttack = true;
            // 1/5 damage: 32 -> 6
            player.receiveAttack(Math.round(6 * swMult), this.facing, this.headPos!.x, this.headPos!.y, true, this);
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
      }
    } else if (this.state === 'RECOVER') {
      this.isParryable = false;
      this.isUnblockable = false;
      this.jumpY *= 0.85;
      this.vx *= 0.85;
      this.x = Math.max(205, Math.min(WW() - 85, this.x + this.vx * dt));
      if (this.armAngleSword < -Math.PI) this.armAngleSword += Math.PI * 2;
      this.frontFootLift = lerp(this.frontFootLift, 0, 0.25);
      this.backFootLift = lerp(this.backFootLift, 0, 0.25);

      if ((this.currentPattern === 'DELAY_SLAM' || this.currentPattern === 'THRUST_CHARGE') && this.recoverDur >= 34) {
        this.bodyDropY = lerp(this.bodyDropY, 62, 0.18);
        this.torsoTilt = lerp(this.torsoTilt, -0.18, 0.16);
        this.armAngleSword = lerp(this.armAngleSword, 2.28, 0.16);
        this.swordRot = lerp(this.swordRot, Math.PI / 2, 0.18);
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

    for (let i = this.shockProjectiles.length - 1; i >= 0; i--) {
      const sp = this.shockProjectiles[i];
      sp.x += sp.vx * dt;
      sp.life -= dt;
      if (Math.random() < 0.45) Effects.spawnParticles(sp.x, GY() - 4, '#d4b483', 1, 1.4, 1.4);
      if (Math.abs(player.x - sp.x) < 11 && player.y > GY() - 24) {
        // 1/5 damage: 28 -> 6
        player.receiveAttack(6, sp.vx > 0 ? 1 : -1, sp.x, GY() - 10, false, this);
      }
      if (sp.life <= 0 || sp.x < 170 || sp.x > WW() + 20) this.shockProjectiles.splice(i, 1);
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
        // 1/5 damage: 22 -> 4
        player.receiveAttack(4, player.x < db.x ? -1 : 1, db.x, db.y, false, this);
        Effects.spawnParticles(db.x, db.y, '#f5f0e2', 7, 2.2, 1.5);
        this.debris.splice(i, 1);
        continue;
      }
      if (db.y >= GY()) {
        Effects.spawnParticles(db.x, GY(), '#c9a675', 5, 1.8, 1.4);
        this.debris.splice(i, 1);
      }
    }

    this.updateCape(dt);
    this.updateParts();
  },

  draw(ctx: CanvasRenderingContext2D, gameState: GameState, movieTimer = 0) {
    this.initSprites();
    const sp = cachedSprites!;
    const drop = Math.round(this.bodyDropY - this.jumpY);
    const bx = Math.round(this.x);
    const gy = GY();
    const headBroken = this.partBreaker && this.partBreaker.isBroken('HEAD');
    const swordBroken = this.partBreaker && this.partBreaker.isBroken('SWORD');
    const isDefeated = this.state === 'DEFEATED';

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

    // Falling sandbag debris warning & sprite
    for (const db of this.debris) {
      if (db.warnTimer > 0) {
        const prog = 1 - db.warnTimer / db.maxWarn;
        ctx.save();
        ctx.fillStyle = `rgba(255, 50, 35, ${0.14 + prog * 0.26})`;
        ctx.fillRect(Math.round(db.x - 5), 0, 10, gy);
        ctx.restore();
        BossUtil.drawDangerZone(ctx, db.x, gy, 18, 6, prog);
      }
    }

    const delayShake =
      this.state === 'WINDUP' && this.currentPattern === 'DELAY_SLAM' && (this.stateTimer ?? 0) >= this.windupDur * 0.42
        ? Math.round((Math.random() - 0.5) * 3)
        : 0;
    const flinchShake = this.flinchTimer > 0 ? Math.round(Math.sin(this.flinchTimer * 2.2) * 2.5) : 0;

    ctx.save();
    ctx.translate(bx + delayShake + flinchShake, 0);
    ctx.scale(-this.facing, 1);
    const drawClothVolcanosBody = (ctx: CanvasRenderingContext2D) => {

    // Cheap wooden hula-hoop halo tied behind torso + cardboard tablets on strings!
    const haloLoc = this.upperToLocal(0, gy - 156);
    const haloY = haloLoc.ly;
    ctx.save();
    ctx.translate(haloLoc.lx, haloY);
    const haloScale = isDefeated ? 0.85 : this.state === 'STAGGER' ? 0.82 : 1.0;
    ctx.scale(haloScale, haloScale);
    // Wooden cross braces
    ctx.fillStyle = '#6f4e2e';
    ctx.fillRect(-3, -72, 6, 144);
    ctx.fillRect(-72, -3, 144, 6);
    // Wooden hoop ring
    ctx.strokeStyle = '#9c6b3f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#1b1612';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Patchwork bedsheet cape (stitched mismatched squares)
    ctx.save();
    ctx.fillStyle = 'rgba(72, 92, 118, 0.92)';
    ctx.strokeStyle = '#1f1814';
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
    // Stitched red patch on cape
    if (this.capeNodes.length >= 4) {
      ctx.fillStyle = '#994340';
      ctx.fillRect(Math.round(this.capeNodes[2].x - 4), Math.round(this.capeNodes[2].y - 4), 12, 12);
    }
    ctx.restore();

    // Cardboard "magic tablets" dangling from thin strings off the wooden hoop
    for (let i = 0; i < 4; i++) {
      const ang = (isDefeated ? 0.4 : performance.now() * 0.0008) + (i * Math.PI) / 2;
      const rad = isDefeated ? 66 : this.state === 'STAGGER' ? 68 : 84;
      const tx = Math.round(haloLoc.lx + Math.cos(ang) * rad);
      const ty = Math.round(haloY + Math.sin(ang * 2) * 12);
      // Visible string from hoop to cardboard sheet
      ctx.strokeStyle = '#dfd4b8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(haloLoc.lx + Math.cos(ang) * 70), Math.round(haloY + Math.sin(ang) * 70));
      ctx.lineTo(tx, ty - 16);
      ctx.stroke();
      ctx.drawImage(sp.tablet, tx - 11, ty - 18);
    }

    const hipY = gy - REST_HIP_H + drop;
    const hipShiftX = Math.round(Math.sin(this.torsoTilt) * 6);
    const backFootLX = 28 + this.backFootX;
    const backFootLY = gy - this.jumpY - this.backFootLift;
    const frontFootLX = -28 + this.frontFootX;
    const frontFootLY = gy - this.jumpY - this.frontFootLift;

    this.drawLeg(ctx, sp, hipShiftX + 26, hipY + 4, backFootLX, backFootLY, this.backFootLift * 0.008);

    const sSX = this.swordShoulderLocal.x;
    const sSY = this.swordShoulderLocal.y;
    const swHX = this.swordHandLocal.x;
    const swHY = this.swordHandLocal.y;
    const isSwordAttackPat =
      ['DELAY_SLAM', 'SWORD_SWEEP', 'THRUST_CHARGE', 'ANTI_AIR_SLASH'].includes(this.currentPattern) ||
      (this.currentPattern === 'CROSS_COMBO' && this.comboHitsLeft === 1);

    const swordInFront =
      swHX < 24 ||
      Math.sin(this.armAngleSword) < -0.45 ||
      this.state === 'STAGGER' ||
      isDefeated ||
      (this.state === 'WINDUP' && ['DELAY_SLAM', 'THRUST_CHARGE', 'ANTI_AIR_SLASH'].includes(this.currentPattern)) ||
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
        // Broken cardboard tip + stuffed fluff
        ctx.fillStyle = '#070810';
        ctx.fillRect(-16, 128, 32, 30);
        ctx.fillStyle = '#f5f2e8';
        ctx.fillRect(-8, 124, 16, 5);
      }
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

    drawFistArmAndPauldron();
    if (!swordInFront) {
      drawSwordArmAndBlade();
    }

    ctx.save();
    ctx.translate(hipShiftX, hipY);
    ctx.rotate(this.torsoTilt * 0.4);
    ctx.drawImage(sp.pelvis, -51, -12);
    ctx.restore();

    const frontFootPitch = this.currentPattern === 'STOMP' && this.state === 'WINDUP' ? -this.frontFootLift * 0.012 : this.frontFootLift * 0.006;
    this.drawLeg(ctx, sp, hipShiftX - 26, hipY + 4, frontFootLX, frontFootLY, frontFootPitch);

    // Torso & Head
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
      ctx.fillStyle = '#f5f2e8';
      ctx.fillRect(-26, -24, 6, 5);
    }

    // Marker-pen eyes (drawn with X eyes when defeated!)
    if (isDefeated) {
      ctx.fillStyle = '#1f232e';
      // Left X
      ctx.fillRect(-12, -5, 2, 2);
      ctx.fillRect(-8, -5, 2, 2);
      ctx.fillRect(-10, -3, 2, 2);
      ctx.fillRect(-12, -1, 2, 2);
      ctx.fillRect(-8, -1, 2, 2);
      // Right X
      ctx.fillRect(0, -5, 2, 2);
      ctx.fillRect(4, -5, 2, 2);
      ctx.fillRect(2, -3, 2, 2);
      ctx.fillRect(0, -1, 2, 2);
      ctx.fillRect(4, -1, 2, 2);
    } else if (this.isUnblockable || this.isParryable) {
      ctx.fillStyle = this.isUnblockable ? '#ff2222' : '#ffe044';
      ctx.fillRect(-13, -4, 22, 3);
    }
    if (gameState === 'MOVIE' && movieTimer >= 145 && movieTimer <= 178) {
      const len = 34 - Math.abs(movieTimer - 160) * 1.4;
      if (len > 2) {
        ctx.fillStyle = '#88ddff';
        ctx.fillRect(-4 - len, -4, len * 2, 2);
        ctx.fillRect(-5, -3 - len * 0.6, 2, len * 1.2);
      }
    }
    ctx.restore();
    ctx.restore();

    if (swordInFront) {
      drawSwordArmAndBlade();
    }
    drawSwordPauldron();
    };
    if (this.hitFlash > 0) {
      BossUtil.drawFlashed(ctx, '#ffffff', 0.44, drawClothVolcanosBody);
    } else {
      drawClothVolcanosBody(ctx);
    }
    ctx.restore();

    // Defeated cardboard "K.O." sign sticking out
    if (isDefeated) {
      const signX = Math.round(this.headPos!.x);
      const signY = Math.round(this.headPos!.y - 26);
      ctx.fillStyle = '#dfd4b8';
      ctx.fillRect(signX - 18, signY - 9, 36, 15);
      ctx.strokeStyle = '#1f1814';
      ctx.lineWidth = 1;
      ctx.strokeRect(signX - 18, signY - 9, 36, 15);
      ctx.fillStyle = '#cc2222';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('K.O.!', signX, signY + 2);
    }

    if (this.state === 'WINDUP') {
      let tp = this.headPos!;
      if (this.currentPattern === 'ANTI_AIR_PULSE') tp = this.headPos!;
      else if (this.currentPattern === 'SHOCK_BURST') tp = this.corePos!;
      else if (this.currentPattern === 'STOMP') tp = { x: this.stompFootWorldPos.x, y: this.stompFootWorldPos.y - 12, r: 18 };
      else if (!this.isUnblockable) {
        const useSw =
          ['DELAY_SLAM', 'SWORD_SWEEP', 'THRUST_CHARGE', 'ANTI_AIR_SLASH'].includes(this.currentPattern) ||
          (this.currentPattern === 'CROSS_COMBO' && this.comboHitsLeft === 1);
        tp = useSw ? { x: this.swordHandPos.x, y: this.swordHandPos.y, r: 16 } : this.fistPos;
      }
      let prog = Math.min(1, (this.stateTimer ?? 0) / this.windupDur);
      if (this.currentPattern === 'DELAY_SLAM') {
        prog = prog < 0.42 ? prog : prog < 0.86 ? 0.42 + (prog - 0.42) * 0.45 : 0.62 + (prog - 0.86) * 2.7;
      }
      BossUtil.drawTelegraphRing(ctx, tp.x, tp.y, prog, this.isUnblockable);
    }

    for (const spj of this.shockProjectiles) {
      const sx = Math.round(spj.x);
      ctx.fillStyle = '#d49a44';
      ctx.beginPath();
      ctx.moveTo(sx - 9, gy);
      ctx.lineTo(sx, gy - 22);
      ctx.lineTo(sx + 9, gy);
      ctx.fill();
      ctx.fillStyle = '#ff6644';
      ctx.fillRect(sx - 2, gy - 14, 4, 12);
    }

    for (const db of this.debris) {
      if (db.warnTimer > 0) continue;
      const dx = Math.round(db.x);
      const dy = Math.round(db.y);
      // Burlap sandbag falling weight
      ctx.fillStyle = '#1f1814';
      ctx.fillRect(dx - 6, dy - 6, 12, 12);
      ctx.fillStyle = '#b59064';
      ctx.fillRect(dx - 5, dy - 5, 10, 10);
      ctx.fillStyle = '#dfd4b8';
      ctx.fillRect(dx - 3, dy - 5, 6, 2);
    }
  },

  drawLeg(ctx, sp, hx, hy, fx, fy, footPitch) {
    const ax = fx;
    const ay = fy - 10;
    const { kx, ky } = solveLegIK(hx, hy, ax, ay, LEG_SEG_LEN, LEG_SEG_LEN);

    ctx.save();
    ctx.translate(Math.round(hx), Math.round(hy));
    ctx.rotate(Math.atan2(ky - hy, kx - hx) - Math.PI / 2);
    ctx.drawImage(sp.thigh, -19, -8);
    ctx.restore();

    const shinAng = Math.atan2(ay - ky, ax - kx) - Math.PI / 2;
    ctx.save();
    ctx.translate(Math.round(kx), Math.round(ky));
    ctx.rotate(shinAng);
    ctx.drawImage(sp.shin, -18, -8);
    ctx.restore();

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
