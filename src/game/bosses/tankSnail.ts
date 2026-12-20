import { Const } from '../constants';
import { Effects } from '../effects';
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
  size: number;
  maxSize: number;
  life: number;
  maxLife: number;
  tinted: boolean;
  seed: number;
}

interface SlimeDrop {
  x: number;
  y: number;
  vy: number;
  len: number;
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
  hullDeck: HTMLCanvasElement;
  sideSkirt: HTMLCanvasElement;
  mainCannon: HTMLCanvasElement;
  exhaustFar: HTMLCanvasElement;
  exhaustNear: HTMLCanvasElement;
  treadBay: HTMLCanvasElement;
  wheelLarge: HTMLCanvasElement;
  wheelSmall: HTMLCanvasElement;
  sprocket: HTMLCanvasElement;
  snailBody: HTMLCanvasElement;
  mantleCollar: HTMLCanvasElement;
  eyeOrbFront: HTMLCanvasElement;
  eyeOrbBack: HTMLCanvasElement;
}

let sprites: TankSnailSprites | null = null;

// Crisp hand-crafted pixel-art palette (NO Bayer static, NO confetti noise)
const PAL = {
  // Steel & Iron (5 clean cel-shaded stops, cool dark-slate shadow -> crisp blue-gray bevel)
  outlineIron: '#0d0c11',
  ironDeep: '#191b22',
  ironDark: '#262b35',
  ironMid: '#3a414d',
  ironLight: '#566170',
  ironHi: '#7e8c9e',
  ironSpec: '#a5b3c4',

  // Oxidized Red-Rust (4 warm stops, applied purposefully in streaks & lower crevices)
  rustDeep: '#3d1914',
  rustDark: '#69291c',
  rustMid: '#963e24',
  rustLight: '#c45b32',
  rustHi: '#dd7d47',

  // Stencil / faded hazard stripe
  brassDark: '#6b532e',
  brassMid: '#9e7d43',

  // Emerald Bioluminescent Mollusk Flesh (5 rich glossy jade/emerald stops)
  outlineSlime: '#051a18',
  slimeDeep: '#092e2b',
  slimeDark: '#104e47',
  slimeMid: '#1c7c6d',
  slimeLight: '#2fb89a',
  slimeHi: '#6ce8c6',
  slimeSpec: '#c7fff0',

  // Controlled optic glow
  glowDeep: '#176b5c',
  glowMid: '#38e8ae',
  glowCore: '#d9fff3',
};

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/** Add a crisp 1px outer pixel outline around all non-transparent pixels. */
function applyPixelOutline(canvas: HTMLCanvasElement, hex: string, alpha = 255) {
  const ctx = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    solid[i] = d[i * 4 + 3] > 20 ? 1 : 0;
  }
  const [r, g, b] = parseHex(hex);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (solid[idx]) continue;
      const touches =
        (x > 0 && solid[idx - 1]) ||
        (x < w - 1 && solid[idx + 1]) ||
        (y > 0 && solid[idx - w]) ||
        (y < h - 1 && solid[idx + w]);
      if (touches) {
        const p = idx * 4;
        d[p] = r;
        d[p + 1] = g;
        d[p + 2] = b;
        d[p + 3] = alpha;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Fill a crisp integer polygon with pixel accuracy (zero anti-aliasing). */
function fillPoly(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, color: string) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  let minY = h;
  let maxY = 0;
  for (const [, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  minY = Math.max(0, Math.floor(minY));
  maxY = Math.min(h - 1, Math.ceil(maxY));
  ctx.fillStyle = color;
  for (let y = minY; y <= maxY; y++) {
    const py = y + 0.5;
    const xs: number[] = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[j];
      if ((y1 <= py && y2 > py) || (y2 <= py && y1 > py)) {
        xs.push(x1 + ((py - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.round(xs[k]);
      const x1 = Math.round(xs[k + 1]);
      if (x1 >= x0) ctx.fillRect(x0, y, x1 - x0 + 1, 1);
    }
  }
}

/** Draw a crisp integer filled ellipse with zero anti-aliasing. */
function fillEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
) {
  const minY = Math.floor(cy - ry);
  const maxY = Math.ceil(cy + ry);
  ctx.fillStyle = color;
  for (let y = minY; y <= maxY; y++) {
    const ny = (y - cy) / ry;
    if (Math.abs(ny) >= 1) continue;
    const halfW = rx * Math.sqrt(1 - ny * ny);
    const x0 = Math.round(cx - halfW);
    const x1 = Math.round(cx + halfW);
    if (x1 >= x0) ctx.fillRect(x0, y, x1 - x0 + 1, 1);
  }
}

/** Draw a purposeful vertical rain-rust drip directly beneath a rivet or seam. */
function drawRustStreak(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  width = 2,
  heavy = false
) {
  ctx.fillStyle = PAL.rustDark;
  ctx.fillRect(x, y, width, len);
  ctx.fillStyle = PAL.rustMid;
  ctx.fillRect(x, y, Math.max(1, width - 1), Math.max(2, Math.floor(len * 0.72)));
  if (heavy) {
    ctx.fillStyle = PAL.rustLight;
    ctx.fillRect(x, y + 1, 1, Math.max(2, Math.floor(len * 0.42)));
  }
}

/** Draw a crisp 2px raised steel rivet with top specular dot & bottom shadow. */
function drawRivet(ctx: CanvasRenderingContext2D, x: number, y: number, rusted = false) {
  ctx.fillStyle = PAL.ironDeep;
  ctx.fillRect(x, y + 1, 2, 1);
  ctx.fillStyle = rusted ? PAL.rustLight : PAL.ironHi;
  ctx.fillRect(x, y, 2, 1);
  if (!rusted) {
    ctx.fillStyle = PAL.ironSpec;
    ctx.fillRect(x, y, 1, 1);
  }
}

/** Draw a clean solid pixel line (Bresenham) with given thickness. */
function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  size = 1
) {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;
  ctx.fillStyle = color;
  const off = Math.floor(size / 2);
  while (true) {
    ctx.fillRect(ix0 - off, iy0 - off, size, size);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

function buildTankSnailSprites(): TankSnailSprites {
  // ------------------------------------------------------------------
  // 1. BRUTALIST SLOPED HEAVY TURRET (132 x 74, facing RIGHT +X)
  //    Clear planes: dark rear bustle, lit sloped roof, angled front cheek,
  //    heavy cylindrical commander cupola, subtle emerald furnace louver.
  // ------------------------------------------------------------------
  const [turret, tCtx] = makeCanvas(132, 74);

  // Rear ammo bustle rack / overhang (darkest plane for depth)
  fillPoly(
    tCtx,
    [
      [4, 28],
      [26, 22],
      [26, 56],
      [8, 56],
      [4, 48],
    ],
    PAL.ironDark
  );
  // Sloped grille louver slats on rear bustle
  for (let gy = 30; gy <= 46; gy += 4) {
    tCtx.fillStyle = PAL.ironDeep;
    tCtx.fillRect(10, gy, 13, 2);
    tCtx.fillStyle = PAL.ironMid;
    tCtx.fillRect(10, gy + 2, 13, 1);
  }
  drawRustStreak(tCtx, 8, 48, 7, 3, true);
  drawRustStreak(tCtx, 18, 46, 9, 2, false);

  // Main sloped turret armor silhouette
  fillPoly(
    tCtx,
    [
      [24, 22],
      [88, 22],
      [114, 34],
      [120, 56],
      [108, 66],
      [20, 66],
      [20, 56],
    ],
    PAL.ironMid
  );

  // Lit upper-center chamfered side bevel plane
  fillPoly(
    tCtx,
    [
      [26, 23],
      [87, 23],
      [110, 35],
      [86, 39],
      [26, 38],
    ],
    PAL.ironLight
  );

  // Crisp top sky-lit armor roof edge highlight
  fillPoly(
    tCtx,
    [
      [27, 22],
      [88, 22],
      [112, 34],
      [109, 36],
      [87, 25],
      [27, 25],
    ],
    PAL.ironHi
  );
  tCtx.fillStyle = PAL.ironSpec;
  tCtx.fillRect(30, 22, 54, 1);

  // Sloped front cheek armor face (+X) — brighter plane facing light
  fillPoly(
    tCtx,
    [
      [88, 22],
      [114, 34],
      [120, 56],
      [108, 66],
      [92, 66],
      [88, 39],
    ],
    PAL.ironLight
  );
  // Subtle lower cheek cast shadow
  fillPoly(
    tCtx,
    [
      [91, 52],
      [119, 52],
      [117, 58],
      [108, 66],
      [92, 66],
    ],
    PAL.ironMid
  );

  // Shadowed lower turret belly band (sits on turret ring)
  tCtx.fillStyle = PAL.ironDark;
  tCtx.fillRect(21, 56, 94, 10);
  tCtx.fillStyle = PAL.ironDeep;
  tCtx.fillRect(22, 62, 88, 4);

  // Clean recessed weld seam lines dividing plates
  tCtx.fillStyle = PAL.ironDeep;
  tCtx.fillRect(56, 24, 1, 40);
  tCtx.fillRect(88, 24, 1, 40);
  tCtx.fillRect(25, 38, 64, 1);
  // Bright edge just below horizontal weld crease
  tCtx.fillStyle = PAL.ironLight;
  tCtx.fillRect(26, 39, 61, 1);

  // Subtle painted faded brass tactical stripe on central plate (industrial tank vibe)
  tCtx.fillStyle = PAL.brassDark;
  tCtx.fillRect(62, 42, 4, 12);
  tCtx.fillRect(69, 42, 4, 12);
  tCtx.fillStyle = PAL.brassMid;
  tCtx.fillRect(62, 42, 4, 5);
  tCtx.fillRect(69, 42, 4, 5);

  // Armored rear engine slit (narrow dark slot with deep emerald internal furnace glow)
  tCtx.fillStyle = PAL.ironDeep;
  tCtx.fillRect(30, 44, 21, 8);
  tCtx.fillStyle = PAL.slimeDeep;
  tCtx.fillRect(32, 46, 17, 4);
  tCtx.fillStyle = PAL.glowMid;
  tCtx.fillRect(33, 47, 4, 2);
  tCtx.fillRect(39, 47, 4, 2);
  tCtx.fillRect(45, 47, 3, 2);
  tCtx.fillStyle = PAL.ironHi;
  tCtx.fillRect(30, 52, 21, 1);

  // Subtle diagonal bevel shadows & grime near weld seams
  tCtx.fillStyle = PAL.ironDark;
  tCtx.fillRect(57, 25, 2, 39);
  tCtx.fillRect(89, 25, 2, 39);

  // Purposeful oxidized red-rust patches at seams & lower turret base ONLY
  fillPoly(
    tCtx,
    [
      [21, 56],
      [42, 56],
      [46, 60],
      [34, 65],
      [21, 64],
    ],
    PAL.rustDark
  );
  fillPoly(
    tCtx,
    [
      [24, 57],
      [36, 57],
      [32, 62],
      [23, 61],
    ],
    PAL.rustMid
  );
  fillPoly(
    tCtx,
    [
      [74, 58],
      [94, 56],
      [100, 62],
      [88, 65],
      [72, 64],
    ],
    PAL.rustDark
  );
  tCtx.fillStyle = PAL.rustMid;
  tCtx.fillRect(78, 59, 14, 3);
  tCtx.fillStyle = PAL.rustLight;
  tCtx.fillRect(80, 59, 7, 2);

  // Varied organic rain-rust drips from seams & rivets (non-uniform heights/widths)
  drawRustStreak(tCtx, 55, 26, 9, 2, false);
  drawRustStreak(tCtx, 87, 25, 19, 3, true);
  drawRustStreak(tCtx, 42, 39, 6, 1, false);
  drawRustStreak(tCtx, 78, 39, 14, 2, true);
  drawRustStreak(tCtx, 102, 46, 12, 2, false);
  drawRustStreak(tCtx, 31, 25, 7, 1, false);

  // Raised bolted steel rivets along seams & lower skirt lip
  for (let rx = 28; rx <= 84; rx += 10) {
    drawRivet(tCtx, rx, 27, rx === 48);
    drawRivet(tCtx, rx, 58, rx === 28 || rx === 78);
  }
  for (let ry = 32; ry <= 54; ry += 8) {
    drawRivet(tCtx, 59, ry, false);
    drawRivet(tCtx, 91, ry, ry === 48);
  }

  // Thin steel radio whip antenna stub rising from rear cupola for iconic tank silhouette
  tCtx.fillStyle = PAL.ironDark;
  tCtx.fillRect(45, 2, 2, 16);
  tCtx.fillStyle = PAL.ironHi;
  tCtx.fillRect(45, 1, 1, 14);
  tCtx.fillStyle = PAL.rustMid;
  tCtx.fillRect(44, 15, 4, 3);

  // Cylindrical Commander Cupola Dome on turret roof
  fillPoly(
    tCtx,
    [
      [44, 22],
      [48, 10],
      [76, 10],
      [82, 22],
    ],
    PAL.ironMid
  );
  fillPoly(
    tCtx,
    [
      [48, 10],
      [76, 10],
      [80, 16],
      [46, 16],
    ],
    PAL.ironLight
  );
  // Roof hatch cap & top specular rim
  tCtx.fillStyle = PAL.ironHi;
  tCtx.fillRect(49, 8, 26, 3);
  tCtx.fillStyle = PAL.ironSpec;
  tCtx.fillRect(52, 8, 18, 1);
  // Recessed dark armored visor brow + narrow glowing periscope slit
  tCtx.fillStyle = PAL.ironDeep;
  tCtx.fillRect(66, 13, 12, 5);
  tCtx.fillStyle = PAL.glowDeep;
  tCtx.fillRect(68, 15, 8, 2);
  tCtx.fillStyle = PAL.glowMid;
  tCtx.fillRect(70, 15, 5, 1);
  tCtx.fillStyle = PAL.glowCore;
  tCtx.fillRect(73, 15, 2, 1);
  // Cupola rivets
  drawRivet(tCtx, 50, 18, false);
  drawRivet(tCtx, 58, 18, false);
  drawRivet(tCtx, 66, 19, true);
  drawRivet(tCtx, 74, 19, false);

  // Heavy Cast-Iron Gun Mantlet Shield (front turret housing where elevated barrel pivots)
  fillPoly(
    tCtx,
    [
      [100, 34],
      [118, 34],
      [124, 42],
      [124, 54],
      [116, 60],
      [100, 58],
    ],
    PAL.ironDark
  );
  fillPoly(
    tCtx,
    [
      [102, 35],
      [117, 35],
      [121, 41],
      [102, 43],
    ],
    PAL.ironLight
  );
  tCtx.fillStyle = PAL.ironHi;
  tCtx.fillRect(103, 35, 13, 2);
  drawRivet(tCtx, 105, 48, false);
  drawRivet(tCtx, 105, 54, true);

  applyPixelOutline(turret, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 2. SLOPED ARMORED HULL DECK + MANTLE COLLAR (170 x 34, facing +X)
  //    Bridges turret ring smoothly down over tracks and frames the
  //    dark hollow shell opening where the snail's neck emerges!
  // ------------------------------------------------------------------
  const [hullDeck, hCtx] = makeCanvas(170, 34);
  fillPoly(
    hCtx,
    [
      [8, 10],
      [26, 6],
      [134, 6],
      [162, 18],
      [162, 28],
      [6, 28],
      [6, 18],
    ],
    PAL.ironDark
  );
  // Sloped upper glacis facing forward-up (+X, -Y)
  fillPoly(
    hCtx,
    [
      [26, 6],
      [134, 6],
      [160, 18],
      [132, 16],
      [10, 16],
      [10, 12],
    ],
    PAL.ironMid
  );
  hCtx.fillStyle = PAL.ironHi;
  hCtx.fillRect(28, 6, 105, 2);
  hCtx.fillStyle = PAL.ironSpec;
  hCtx.fillRect(36, 6, 86, 1);

  // Heavy cast front brow ridge overhanging snail mantle cavity
  fillPoly(
    hCtx,
    [
      [128, 12],
      [162, 18],
      [160, 23],
      [126, 20],
    ],
    PAL.ironLight
  );
  hCtx.fillStyle = PAL.ironDeep;
  hCtx.fillRect(128, 22, 32, 6);
  // Subtle recessed emerald organic seam glow deep inside shell opening
  hCtx.fillStyle = PAL.slimeDeep;
  hCtx.fillRect(130, 24, 24, 4);
  hCtx.fillStyle = PAL.glowMid;
  hCtx.fillRect(134, 26, 8, 1);
  hCtx.fillRect(146, 26, 5, 1);

  // Rear engine deck vents
  for (let vx = 16; vx <= 36; vx += 5) {
    hCtx.fillStyle = PAL.ironDeep;
    hCtx.fillRect(vx, 9, 3, 6);
  }
  drawRustStreak(hCtx, 48, 14, 11, 3, true);
  drawRustStreak(hCtx, 118, 15, 10, 3, false);
  drawRustStreak(hCtx, 146, 19, 6, 2, true);
  // Side weld bolts
  for (let bx = 22; bx <= 122; bx += 14) {
    drawRivet(hCtx, bx, 19, bx === 50 || bx === 106);
  }
  applyPixelOutline(hullDeck, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 3. SLEEK ARMORED SIDE SKIRT FENDER (166 x 22)
  //    Clean 4-plate riveted fender sitting ABOVE the road wheels so
  //    the rolling caterpillar tracks remain boldly visible!
  // ------------------------------------------------------------------
  const [sideSkirt, skCtx] = makeCanvas(166, 22);
  fillPoly(
    skCtx,
    [
      [4, 16],
      [12, 4],
      [152, 4],
      [162, 16],
      [162, 18],
      [4, 18],
    ],
    PAL.ironMid
  );
  // Top crisp beveled lip
  skCtx.fillStyle = PAL.ironLight;
  skCtx.fillRect(12, 4, 140, 4);
  skCtx.fillStyle = PAL.ironHi;
  skCtx.fillRect(13, 4, 138, 2);
  // Lower dark mudguard shadow band
  skCtx.fillStyle = PAL.ironDark;
  skCtx.fillRect(6, 14, 154, 4);

  // 4 clean divided armor plate seams
  for (const sx of [44, 82, 120]) {
    skCtx.fillStyle = PAL.ironDeep;
    skCtx.fillRect(sx, 5, 2, 13);
    drawRustStreak(skCtx, sx + 2, 10, 7, 2, sx === 82);
  }
  // Restrained rust accumulation along lower fender edge
  skCtx.fillStyle = PAL.rustDark;
  skCtx.fillRect(16, 15, 18, 3);
  skCtx.fillRect(60, 14, 20, 4);
  skCtx.fillRect(102, 15, 14, 3);
  skCtx.fillRect(136, 14, 18, 4);
  skCtx.fillStyle = PAL.rustMid;
  skCtx.fillRect(18, 15, 11, 2);
  skCtx.fillRect(64, 15, 13, 2);
  skCtx.fillRect(139, 15, 10, 2);

  // Small glistening emerald slime bead oozing at 2 plate seams (subtle, tasteful!)
  skCtx.fillStyle = PAL.slimeLight;
  skCtx.fillRect(44, 16, 2, 4);
  skCtx.fillRect(120, 16, 2, 3);
  skCtx.fillStyle = PAL.slimeHi;
  skCtx.fillRect(44, 19, 1, 1);

  for (let rx = 18; rx <= 146; rx += 12) {
    if (Math.abs(rx - 44) > 3 && Math.abs(rx - 82) > 3 && Math.abs(rx - 120) > 3) {
      drawRivet(skCtx, rx, 9, rx === 66 || rx === 138);
    }
  }
  applyPixelOutline(sideSkirt, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 4. LONG STEPPED HEAVY MAIN CANNON (126 x 26, pivot x=12, y=13)
  //    Clean cylindrical lighting: top spec highlight -> lit -> mid -> dark belly
  // ------------------------------------------------------------------
  const [mainCannon, cCtx] = makeCanvas(126, 26);

  // Heavy breech recoil collar
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(2, 5, 22, 16);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(3, 6, 20, 10);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(3, 6, 20, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(3, 6, 20, 2);
  drawRustStreak(cCtx, 12, 12, 8, 2, true);

  // Armored recoil sleeve
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(24, 7, 26, 12);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(24, 7, 26, 8);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(24, 7, 26, 4);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(24, 7, 26, 2);
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(46, 7, 4, 12);
  cCtx.fillStyle = PAL.rustMid;
  cCtx.fillRect(46, 8, 3, 7);

  // Long slender main barrel tube
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(50, 9, 54, 8);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(50, 9, 54, 5);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(50, 9, 54, 3);
  cCtx.fillStyle = PAL.ironSpec;
  cCtx.fillRect(50, 9, 54, 1);

  // Cylindrical Bore Evacuator Bulge (排煙エジェクター)
  fillPoly(
    cCtx,
    [
      [66, 6],
      [88, 6],
      [90, 9],
      [90, 17],
      [88, 20],
      [66, 20],
      [64, 17],
      [64, 9],
    ],
    PAL.ironDark
  );
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(65, 7, 24, 9);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(66, 6, 22, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(67, 6, 20, 2);
  cCtx.fillStyle = PAL.ironSpec;
  cCtx.fillRect(68, 6, 16, 1);
  // Subtle rust band at rear edge of evacuator
  drawRustStreak(cCtx, 66, 11, 8, 2, true);
  drawRustStreak(cCtx, 86, 12, 7, 2, false);

  // Heavy Slotted Muzzle Brake (マズルブレーキ)
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(102, 5, 22, 16);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(102, 5, 22, 11);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(102, 5, 22, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(102, 5, 22, 2);
  // Dark chamfered muzzle face & deep side blast vents (restrained internal emerald glint)
  cCtx.fillStyle = PAL.ironDeep;
  cCtx.fillRect(107, 9, 5, 8);
  cCtx.fillRect(115, 9, 5, 8);
  cCtx.fillRect(122, 9, 2, 8);
  cCtx.fillStyle = PAL.glowDeep;
  cCtx.fillRect(108, 12, 3, 3);
  cCtx.fillRect(116, 12, 3, 3);
  cCtx.fillStyle = PAL.glowMid;
  cCtx.fillRect(109, 13, 2, 1);
  cCtx.fillRect(117, 13, 2, 1);
  // Soot & rust ring on brake rim
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(102, 16, 4, 5);
  cCtx.fillRect(112, 17, 3, 4);

  applyPixelOutline(mainCannon, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 5. INTEGRATED HEAVY EXHAUST CHIMNEY STACKS (22 x 48)
  //    Clean vertical cast-iron smokestacks with flared soot rims,
  //    heat-shield bands, and mounting brackets (NO flat cyan squares!)
  // ------------------------------------------------------------------
  const makeExhaust = (far: boolean) => {
    const [ex, eCtx] = makeCanvas(22, 48);
    // Tube body
    eCtx.fillStyle = far ? PAL.ironDeep : PAL.ironDark;
    eCtx.fillRect(6, 7, 10, 38);
    eCtx.fillStyle = far ? PAL.ironDark : PAL.ironMid;
    eCtx.fillRect(8, 7, 6, 37);
    if (!far) {
      eCtx.fillStyle = PAL.ironLight;
      eCtx.fillRect(11, 7, 3, 36);
    }
    // Lower mounting bracket flange bolted to hull
    eCtx.fillStyle = far ? PAL.ironDark : PAL.ironMid;
    eCtx.fillRect(4, 38, 14, 6);
    eCtx.fillStyle = far ? PAL.rustDeep : PAL.rustDark;
    eCtx.fillRect(4, 41, 14, 3);
    // Corrugated heat shield collar bands
    for (const by of [15, 22, 29]) {
      eCtx.fillStyle = far ? PAL.ironDeep : PAL.ironHi;
      eCtx.fillRect(5, by, 12, 2);
      eCtx.fillStyle = PAL.ironDeep;
      eCtx.fillRect(5, by + 2, 12, 1);
    }
    // Rust staining near base
    if (!far) {
      drawRustStreak(eCtx, 7, 29, 10, 2, true);
      drawRustStreak(eCtx, 13, 32, 7, 2, false);
    }
    // Flared soot-blackened stack crown opening
    eCtx.fillStyle = PAL.ironDeep;
    eCtx.fillRect(4, 3, 14, 5);
    eCtx.fillStyle = far ? PAL.ironDark : PAL.ironMid;
    eCtx.fillRect(4, 5, 14, 3);
    if (!far) {
      eCtx.fillStyle = PAL.ironLight;
      eCtx.fillRect(11, 5, 6, 2);
    }
    applyPixelOutline(ex, PAL.outlineIron);
    return ex;
  };

  // ------------------------------------------------------------------
  // 6. RECESSED TRACK BAY + CRISP ROAD WHEELS & SPROCKETS
  // ------------------------------------------------------------------
  const [treadBay, tbCtx] = makeCanvas(164, 32);
  fillPoly(
    tbCtx,
    [
      [14, 2],
      [150, 2],
      [160, 14],
      [150, 28],
      [14, 28],
      [4, 14],
    ],
    PAL.ironDeep
  );
  // Subtle structural suspension arm silhouettes inside bay
  tbCtx.fillStyle = PAL.ironDark;
  tbCtx.fillRect(18, 6, 128, 6);
  for (let ax = 30; ax <= 134; ax += 26) {
    tbCtx.fillStyle = PAL.ironMid;
    tbCtx.fillRect(ax - 2, 10, 4, 12);
  }
  applyPixelOutline(treadBay, PAL.outlineIron);

  const makeWheel = (size: number, spokes: number, isSprocket: boolean) => {
    const [wh, wCtx] = makeCanvas(size, size);
    const c = Math.floor(size / 2);
    const outerR = size * 0.42;

    if (isSprocket) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tx = Math.round(c + Math.cos(a) * (outerR + 1.5));
        const ty = Math.round(c + Math.sin(a) * (outerR + 1.5));
        wCtx.fillStyle = PAL.ironLight;
        wCtx.fillRect(tx - 1, ty - 1, 3, 3);
      }
    }
    // Dark rubber tire rim
    fillEllipse(wCtx, c, c, outerR, outerR, PAL.ironDeep);
    // Painted steel dish
    fillEllipse(wCtx, c, c, outerR - 2.2, outerR - 2.2, PAL.ironMid);
    // Crisp top-lit crescent
    fillEllipse(wCtx, c - 0.5, c - 1, outerR - 3.6, outerR - 3.6, PAL.ironLight);
    fillEllipse(wCtx, c + 0.5, c + 0.8, outerR - 3.6, outerR - 3.6, PAL.ironMid);

    // Recessed spoke holes so spinning motion reads unmistakably
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const hx = Math.round(c + Math.cos(a) * (outerR * 0.52));
      const hy = Math.round(c + Math.sin(a) * (outerR * 0.52));
      fillEllipse(wCtx, hx, hy, Math.max(1.5, size * 0.09), Math.max(1.5, size * 0.09), PAL.ironDeep);
    }

    // Center rusted hub bolt cap
    fillEllipse(wCtx, c, c, Math.max(2.5, size * 0.16), Math.max(2.5, size * 0.16), PAL.rustMid);
    wCtx.fillStyle = PAL.ironHi;
    wCtx.fillRect(c - 1, c - 1, 2, 2);

    applyPixelOutline(wh, PAL.outlineIron);
    return wh;
  };

  // ------------------------------------------------------------------
  // 7. UNIFIED CONTINUOUS SNAIL BODY, FOOT, TAIL & NECK (256 x 76)
  //    Organic S-curved mollusk silhouette: low gliding tail -> rounded dorsal
  //    saddle cradling the tilted tank shell -> proud arching neck & sculpted head!
  // ------------------------------------------------------------------
  const [snailBody, sbCtx] = makeCanvas(256, 76);

  // Full continuous muscular foot & S-curved torso from rear tail (x=4) to snout (x=248)
  fillPoly(
    sbCtx,
    [
      [4, 71],
      [14, 66],
      [34, 61],
      [56, 56],
      [78, 49],
      [104, 44],
      [136, 40],
      [164, 35],
      [184, 27],
      [204, 21],
      [220, 22],
      [234, 31],
      [244, 46],
      [248, 62],
      [244, 71],
      [232, 72],
      [6, 72],
    ],
    PAL.slimeDark
  );

  // Upper rich jade muscular mass arching up cleanly along tail, belly & neck
  fillPoly(
    sbCtx,
    [
      [16, 66],
      [40, 59],
      [70, 51],
      [102, 44],
      [138, 40],
      [168, 34],
      [188, 26],
      [206, 21],
      [220, 23],
      [234, 33],
      [242, 48],
      [240, 62],
      [20, 62],
    ],
    PAL.slimeMid
  );

  // Rounded proud sculpted snail head & forehead brow (right end)
  fillEllipse(sbCtx, 214, 38, 23, 17, PAL.slimeMid);
  fillEllipse(sbCtx, 229, 51, 16, 12, PAL.slimeMid);

  // Cel-shaded upper light mass following the organic S-curve
  fillPoly(
    sbCtx,
    [
      [22, 63],
      [44, 57],
      [70, 51],
      [110, 44],
      [152, 38],
      [184, 28],
      [204, 22],
      [219, 23],
      [230, 32],
      [224, 39],
      [198, 37],
      [162, 45],
      [104, 52],
      [48, 60],
    ],
    PAL.slimeLight
  );
  fillEllipse(sbCtx, 212, 32, 16, 8, PAL.slimeLight);

  // Soft cast shadow tucked right along the saddle directly beneath the lifted tank shell
  fillPoly(
    sbCtx,
    [
      [62, 54],
      [88, 46],
      [126, 41],
      [160, 36],
      [184, 32],
      [188, 42],
      [148, 50],
      [98, 56],
      [64, 58],
    ],
    PAL.slimeDeep
  );

  // Thick uninterrupted lower foot skirt lip running from tail tip to snout chin
  sbCtx.fillStyle = PAL.slimeDeep;
  sbCtx.fillRect(8, 67, 233, 5);
  fillPoly(
    sbCtx,
    [
      [18, 61],
      [234, 61],
      [242, 66],
      [12, 66],
    ],
    PAL.slimeDark
  );
  for (let fx = 24; fx <= 228; fx += 14) {
    sbCtx.fillStyle = PAL.slimeMid;
    sbCtx.fillRect(fx, 63, 9, 2);
  }

  // Soft curved dark mouth / jaw tuck under snout
  sbCtx.fillStyle = PAL.outlineSlime;
  sbCtx.fillRect(228, 61, 14, 2);
  sbCtx.fillRect(226, 60, 3, 1);

  // Glossy wet moisture highlights hugging the organic curves
  drawPixelLine(sbCtx, 26, 62, 52, 55, PAL.slimeHi, 2);
  drawPixelLine(sbCtx, 178, 30, 206, 23, PAL.slimeHi, 2);
  drawPixelLine(sbCtx, 206, 24, 221, 29, PAL.slimeHi, 2);
  sbCtx.fillStyle = PAL.slimeSpec;
  sbCtx.fillRect(34, 59, 6, 1);
  sbCtx.fillRect(190, 25, 9, 1);
  sbCtx.fillRect(212, 26, 6, 1);
  sbCtx.fillRect(228, 42, 3, 2);

  // Subtle organic skin folds on arched neck & cheek
  drawPixelLine(sbCtx, 178, 44, 198, 51, PAL.slimeDeep, 1);
  drawPixelLine(sbCtx, 196, 40, 212, 47, PAL.slimeDeep, 1);

  // Bioluminescent jade gland pores along neck flank & tail ridge
  sbCtx.fillStyle = PAL.glowMid;
  sbCtx.fillRect(192, 39, 2, 2);
  sbCtx.fillRect(204, 42, 2, 2);
  sbCtx.fillRect(54, 58, 2, 2);
  sbCtx.fillStyle = PAL.glowCore;
  sbCtx.fillRect(192, 39, 1, 1);
  sbCtx.fillRect(54, 58, 1, 1);

  applyPixelOutline(snailBody, PAL.outlineSlime);

  // ------------------------------------------------------------------
  // 8. SEAMLESS SCALLOPED MANTLE LIP (164 x 14)
  //    Hugs flush AT the bottom rim of the lifted tank tracks with a wavy
  //    organic lower edge so there is ZERO straight seam line across the flesh!
  // ------------------------------------------------------------------
  const [mantleCollar, mcCtx] = makeCanvas(164, 14);
  fillPoly(
    mcCtx,
    [
      [2, 9],
      [14, 4],
      [34, 6],
      [58, 3],
      [82, 5],
      [108, 3],
      [134, 5],
      [152, 2],
      [162, 7],
      [154, 10],
      [132, 9],
      [106, 11],
      [80, 9],
      [56, 11],
      [32, 9],
      [10, 11],
    ],
    PAL.slimeMid
  );
  // Crisp dark top-edge contact shadow ONLY against the iron tracks
  drawPixelLine(mcCtx, 2, 9, 14, 4, PAL.outlineSlime, 1);
  drawPixelLine(mcCtx, 14, 4, 34, 6, PAL.outlineSlime, 1);
  drawPixelLine(mcCtx, 34, 6, 58, 3, PAL.outlineSlime, 1);
  drawPixelLine(mcCtx, 58, 3, 82, 5, PAL.outlineSlime, 1);
  drawPixelLine(mcCtx, 82, 5, 108, 3, PAL.outlineSlime, 1);
  drawPixelLine(mcCtx, 108, 3, 134, 5, PAL.outlineSlime, 1);
  drawPixelLine(mcCtx, 134, 5, 152, 2, PAL.outlineSlime, 1);
  drawPixelLine(mcCtx, 152, 2, 162, 7, PAL.outlineSlime, 1);

  // Soft glossy jade crest highlights along each fleshy grip lobe
  drawPixelLine(mcCtx, 15, 5, 32, 7, PAL.slimeLight, 2);
  drawPixelLine(mcCtx, 59, 4, 80, 6, PAL.slimeLight, 2);
  drawPixelLine(mcCtx, 109, 4, 132, 6, PAL.slimeLight, 2);
  drawPixelLine(mcCtx, 146, 5, 158, 4, PAL.slimeHi, 2);
  mcCtx.fillStyle = PAL.slimeSpec;
  mcCtx.fillRect(62, 4, 6, 1);
  mcCtx.fillRect(114, 4, 6, 1);
  mcCtx.fillRect(150, 3, 5, 1);

  // ------------------------------------------------------------------
  // 9. EXPRESSIVE BIOLUMINESCENT EYE-STALK ORBS (Front 14x14, Back 12x12)
  // ------------------------------------------------------------------
  const makeEyeOrb = (size: number, back: boolean) => {
    const [orb, oCtx] = makeCanvas(size, size);
    const c = Math.floor(size / 2);
    const r = size * 0.38;
    fillEllipse(oCtx, c, c, r, r, back ? PAL.slimeDark : PAL.slimeMid);
    fillEllipse(oCtx, c + 0.5, c, r - 1.3, r - 1.3, back ? PAL.glowDeep : PAL.glowMid);
    fillEllipse(oCtx, c + 1, c - 0.5, r - 2.6, r - 2.6, back ? PAL.glowMid : PAL.glowCore);
    applyPixelOutline(orb, PAL.outlineSlime);
    return orb;
  };

  return {
    turret,
    hullDeck,
    sideSkirt,
    mainCannon,
    exhaustFar: makeExhaust(true),
    exhaustNear: makeExhaust(false),
    treadBay,
    wheelLarge: makeWheel(22, 5, false),
    wheelSmall: makeWheel(14, 4, false),
    sprocket: makeWheel(24, 6, true),
    snailBody,
    mantleCollar,
    eyeOrbFront: makeEyeOrb(14, false),
    eyeOrbBack: makeEyeOrb(12, true),
  };
}

/** Draw billowy clustered pixel-art exhaust smoke puffs (ZERO anti-aliased circles or lone boxes). */
function drawPixelSmoke(ctx: CanvasRenderingContext2D, p: ExhaustPuff) {
  const t = p.life / p.maxLife;
  const alpha = (1 - Math.pow(t, 1.45)) * (p.tinted ? 0.56 : 0.68);
  const sz = Math.max(4, Math.round(p.size / 2) * 2);
  const x = Math.round(p.x);
  const y = Math.round(p.y);

  const darkCol = p.tinted ? '#144d42' : '#1b1d24';
  const midCol = p.tinted ? '#259e7d' : '#323742';
  const hiCol = p.tinted ? '#6ce8c6' : '#586272';

  const drawLobe = (cx: number, cy: number, s: number) => {
    const h = Math.floor(s / 2);
    ctx.fillStyle = darkCol;
    ctx.fillRect(cx - h + 2, cy - h, Math.max(2, s - 4), s);
    ctx.fillRect(cx - h, cy - h + 2, s, Math.max(2, s - 4));
    if (s >= 6) {
      ctx.fillStyle = midCol;
      ctx.fillRect(cx - h + 2, cy - h + 1, Math.max(2, s - 4), Math.max(2, s - 3));
      ctx.fillStyle = hiCol;
      ctx.fillRect(cx - h + 2, cy - h + 1, Math.max(2, Math.floor(s * 0.45)), Math.max(1, Math.floor(s * 0.25)));
    }
  };

  ctx.save();
  ctx.globalAlpha = alpha;
  // Multi-lobe billowy cluster driven deterministically by puff seed
  const dir = p.seed > 5 ? 1 : -1;
  drawLobe(x, y, sz);
  if (sz >= 8) {
    drawLobe(x + dir * Math.round(sz * 0.42), y + Math.round(sz * 0.14), Math.round(sz * 0.72));
    drawLobe(x - dir * Math.round(sz * 0.34), y - Math.round(sz * 0.18), Math.round(sz * 0.64));
  }
  ctx.restore();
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
  corePos: { x: 690, y: 158, r: 28 },
  headPos: { x: 580, y: 202, r: 24 },

  x: 690,
  y: 238,
  vx: 0,
  facing: -1,
  treadPhase: 0,
  bodyBounce: 0,
  bodyPitch: 0,
  cannonAngle: -0.09,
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
    this.cannonAngle = -0.09;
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
    this.corePos = { x: this.x, y: GY() - 84, r: 28 };
    this.headPos = { x: this.x + this.facing * 108, y: GY() - 32, r: 24 };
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
    return [{ x: this.x - this.facing * 10, y: GY() - 102, type: 'BOSS' }];
  },

  getHitTargets(): HitTarget[] {
    return [
      { id: 'HEAD', x: this.headPos!.x, y: this.headPos!.y, r: 26, mult: 1.0, crit: true },
      { id: 'TURRET', x: this.x - this.facing * 18, y: GY() - 86, r: 52, mult: 0.4, crit: false },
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
    this.slimeWavePhase += 0.056 * dt;

    for (let i = this.exhaustPuffs.length - 1; i >= 0; i--) {
      const p = this.exhaustPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.97, dt);
      p.size = lerp(p.size, p.maxSize, 0.05 * dt);
      p.life += dt;
      if (p.life >= p.maxLife) this.exhaustPuffs.splice(i, 1);
    }

    for (let i = this.slimeDrops.length - 1; i >= 0; i--) {
      const d = this.slimeDrops[i];
      d.vy += 0.28 * dt;
      d.y += d.vy * dt;
      if (d.y >= GY()) {
        Effects.spawnParticles(d.x, GY() - 2, '#3ee8a8', 2, 1.2, 0.9, 0.05);
        this.slimeDrops.splice(i, 1);
      }
    }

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
    if (this.turnCooldown <= 0 && absDx > 105) {
      const desiredDir = dx >= 0 ? 1 : -1;
      if (desiredDir !== this.facing) {
        this.facing = desiredDir;
        this.turnCooldown = 72;
        this.cannonSpringVel += 0.02;
      }
    }

    // Weighty non-attacking tank snail walk loop (advance / pause / slight retreat)
    this.modeTimer -= dt;
    if (this.modeTimer <= 0) {
      if (absDx > 250) {
        this.moveMode = 'ADVANCE';
        this.modeTimer = 85 + Math.random() * 55;
      } else if (absDx < 120) {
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
    if (this.moveMode === 'ADVANCE' && absDx > 142) {
      targetVx = this.facing * 1.12;
    } else if (this.moveMode === 'RETREAT') {
      targetVx = -this.facing * 0.68;
    }
    this.vx = lerp(this.vx, targetVx, Math.min(1, 0.08 * dt));
    const prevX = this.x;
    this.x = clamp(this.x + this.vx * dt, 165, WW() - 165);
    const movedDx = this.x - prevX;
    const isMoving = Math.abs(movedDx) > 0.05;
    this.state = isMoving ? 'MOVE' : 'IDLE';

    // Slow ambient wheel/tread idle drift + foot glide sync (tracks ride lifted on the shell!)
    this.treadPhase += movedDx * this.facing * 0.24 + (isMoving ? 0.08 * dt : 0.025 * dt);
    const speedRatio = clamp(Math.abs(this.vx) / 1.12, 0, 1);

    // Weighty slow rocking of the heavy tank-shell perched on the snail's back
    const targetBounce = isMoving
      ? Math.sin(this.slimeWavePhase * 0.9) * 2.2 * speedRatio
      : Math.sin(this.breathPhase) * 0.95;
    this.bodyBounce = lerp(this.bodyBounce, targetBounce, Math.min(1, 0.22 * dt));

    const targetPitch =
      -this.vx * this.facing * 0.015 +
      (isMoving ? Math.cos(this.slimeWavePhase * 0.45) * 0.018 : Math.sin(this.breathPhase * 0.7) * 0.006);
    const prevPitch = this.bodyPitch;
    this.bodyPitch = lerp(this.bodyPitch, targetPitch, Math.min(1, 0.12 * dt));

    // Local cannon rests at -0.09; combined with -0.12 shell tilt => -0.21 rad (~-12° upward!)
    const pitchImpulse = (this.bodyPitch - prevPitch) * 0.75;
    const restCannon =
      -0.09 +
      (isMoving
        ? Math.sin(this.slimeWavePhase * 0.9 - 0.8) * 0.028 * speedRatio
        : Math.sin(this.breathPhase * 0.8) * 0.01);
    const springForce =
      (restCannon - this.cannonAngle) * 0.08 - this.cannonSpringVel * 0.24 - pitchImpulse;
    this.cannonSpringVel += springForce * dt;
    this.cannonAngle = clamp(this.cannonAngle + this.cannonSpringVel * dt, -0.22, 0.04);

    // Track player height/distance with forward-swept glowing eye-stalks
    const eyeBaseX = this.x + this.facing * 98;
    const eyeBaseY = gy - 46;
    const targetLookDy = player.y - 16 - eyeBaseY;
    const targetLookDx = Math.max(54, Math.abs(player.x - eyeBaseX));
    const targetStalkAngle = clamp(Math.atan2(targetLookDy, targetLookDx) * 0.5, -0.52, 0.24);
    this.stalkLookAngle = lerp(this.stalkLookAngle, targetStalkAngle, Math.min(1, 0.12 * dt));

    // Pixelated exhaust soot puffs from integrated rear smokestacks (aligned to tilted lifted shell!)
    this.puffTimer += dt;
    const puffInterval = isMoving ? 10 : 24;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pipe =
        Math.random() < 0.5 ? { ox: rearDir * 89, oy: -136 } : { ox: rearDir * 96, oy: -124 };
      this.exhaustPuffs.push({
        x: this.x + pipe.ox,
        y: gy + pipe.oy + this.bodyBounce,
        vx: rearDir * (0.4 + Math.random() * 0.3) - this.vx * 0.2,
        vy: -(0.68 + Math.random() * 0.4),
        size: isMoving ? 8 : 6,
        maxSize: isMoving ? 18 + Math.random() * 6 : 12 + Math.random() * 4,
        life: 0,
        maxLife: isMoving ? 52 + Math.random() * 20 : 42 + Math.random() * 18,
        tinted: Math.random() < 0.24,
        seed: Math.random() * 10,
      });
    }

    // Occasional restrained emerald slime drop from skirt plate seam
    this.dropTimer += dt;
    if (this.dropTimer >= (isMoving ? 34 : 58)) {
      this.dropTimer = 0;
      const seamX = this.x + (Math.random() < 0.5 ? -36 : 38);
      this.slimeDrops.push({
        x: seamX,
        y: gy - 32 + this.bodyBounce,
        vy: 0.18,
        len: 4 + Math.random() * 2,
      });
    }

    // Crisp fading wet slime trail on road behind tail
    this.trailTimer += dt;
    if (isMoving && this.trailTimer >= 7) {
      this.trailTimer = 0;
      this.slimeTrail.push({
        x: this.x - this.facing * (78 + Math.random() * 10),
        w: 16 + Math.random() * 10,
        life: 0,
        maxLife: 155,
        hasGlint: Math.random() < 0.5,
      });
    }

    this.corePos!.x = this.x - this.facing * 24;
    this.corePos!.y = gy - 102 + this.bodyBounce;
    this.headPos!.x = this.x + this.facing * 98;
    this.headPos!.y = gy - 36 + this.bodyBounce * 0.25;

    this.updateVisuals(dt);
  },

  draw(ctx: CanvasRenderingContext2D) {
    this.initSprites();
    const sp = sprites!;
    const gy = GY();
    const dir = this.facing;
    const bounce = this.bodyBounce;
    const pitch = this.bodyPitch;

    // 1. Subtle wet glistening slime trail along the floor behind treads
    for (const tr of this.slimeTrail) {
      const a = clamp(1 - tr.life / tr.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.72;
      ctx.fillStyle = PAL.slimeDark;
      ctx.fillRect(Math.round(tr.x - tr.w / 2), gy - 2, Math.round(tr.w), 3);
      ctx.fillStyle = PAL.slimeLight;
      ctx.fillRect(Math.round(tr.x - tr.w * 0.35), gy - 2, Math.round(tr.w * 0.7), 1);
      if (tr.hasGlint) {
        ctx.fillStyle = PAL.slimeSpec;
        ctx.fillRect(Math.round(tr.x - 1), gy - 2, 3, 1);
      }
      ctx.restore();
    }

    // 2. Grounded contact shadow beneath tracks, tail, and snail head
    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 16, 0.58)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -104 : -136)), gy - 2, 240, 4);
    ctx.fillStyle = 'rgba(18, 92, 76, 0.28)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -96 : -128)), gy - 1, 224, 2);
    ctx.restore();

    // 3. Chunky stepped pixel-art exhaust smoke rising behind stacks
    for (const p of this.exhaustPuffs) {
      drawPixelSmoke(ctx, p);
    }

    // Body local transform: +X is forward toward facing direction, y=0 is GROUND
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(gy));
    ctx.scale(dir, 1);

    // 4. LIFTED, BACKWARD-TILTED HEAVY TANK SHELL perched ON TOP of the snail's back!
    //    Includes tracks, bogie wheels, fender, hull deck, exhausts, turret & cannon as ONE cohesive shell.
    const shellTilt = -0.09 + pitch;
    const shellX = -15;
    const shellY = Math.round(-23 + bounce);

    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);

    // 4a. Exposed tank tracks & rotating wheels lifted HIGH off the ground as armored shell ribs
    ctx.save();
    ctx.drawImage(sp.treadBay, -86, -32);
    const bLeft = -78;
    const bRight = 66;
    ctx.fillStyle = PAL.outlineIron;
    ctx.fillRect(bLeft, -4, bRight - bLeft, 4);
    ctx.fillRect(bLeft, -31, bRight - bLeft, 4);

    const step = 10;
    const offset = ((this.treadPhase * 4.5) % step + step) % step;
    for (let tx = bLeft + offset; tx <= bRight - 4; tx += step) {
      const ix = Math.round(tx);
      ctx.fillStyle = PAL.ironMid;
      ctx.fillRect(ix, -3, 6, 3);
      ctx.fillStyle = PAL.ironLight;
      ctx.fillRect(ix + 1, -3, 4, 1);
      const topX = Math.round(bRight - (tx - bLeft) - 6);
      ctx.fillStyle = PAL.ironDark;
      ctx.fillRect(topX, -31, 6, 3);
      ctx.fillStyle = PAL.ironMid;
      ctx.fillRect(topX + 1, -31, 4, 1);
    }

    const wheelRot = this.treadPhase * 0.28;
    const drawWheel = (spr: HTMLCanvasElement, wx: number, wy: number, mult = 1) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(wheelRot * mult);
      ctx.drawImage(spr, -Math.floor(spr.width / 2), -Math.floor(spr.height / 2));
      ctx.restore();
    };
    drawWheel(sp.sprocket, -74, -18, 0.9);
    drawWheel(sp.sprocket, 62, -18, 0.9);
    for (let i = 0; i < 5; i++) {
      const wx = -49 + i * 22;
      const microBob = Math.sin(this.treadPhase * 1.15 + i * 1.2) * 0.6;
      drawWheel(sp.wheelLarge, wx, Math.round(-13 + microBob), 1.0);
    }
    drawWheel(sp.wheelSmall, -28, -25, 1.4);
    drawWheel(sp.wheelSmall, 16, -25, 1.4);
    ctx.restore();

    // 4b. Upper shell components (stacks, fender, hull deck, turret, elevated cannon)
    ctx.save();
    ctx.translate(0, -36);

    // Far exhaust smokestack behind rear turret
    ctx.save();
    ctx.translate(-62, -48);
    ctx.rotate(-0.06);
    ctx.drawImage(sp.exhaustFar, -11, -30);
    ctx.restore();

    // Sleek 4-plate side armored fender above exposed wheels
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.sideSkirt, -87, -10);
    ctx.restore();

    // Sloped hull deck & front shell aperture brow
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.hullDeck, -88, -32);
    ctx.restore();

    // Near exhaust smokestack bolted flush onto rear hull deck
    ctx.save();
    ctx.translate(-71, -35);
    ctx.rotate(-0.07);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.32)';
    ctx.drawImage(sp.exhaustNear, -11, -30);
    ctx.restore();

    // Elevated long heavy main cannon seated cleanly inside turret mantlet
    ctx.save();
    ctx.translate(34, -46);
    ctx.rotate(this.cannonAngle);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.mainCannon, -12, -13);
    ctx.restore();

    // Brutalist sloped heavy turret shell
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.turret, -76, -92);
    ctx.restore();

    // Slime adhesion strands clinging organically between lifted shell skirt & wheels
    ctx.fillStyle = PAL.slimeMid;
    ctx.fillRect(-52, 8, 2, 16);
    ctx.fillRect(6, 7, 2, 13);
    ctx.fillRect(48, 8, 3, 18);
    ctx.fillStyle = PAL.slimeHi;
    ctx.fillRect(-52, 12, 1, 8);
    ctx.fillRect(49, 10, 1, 11);

    ctx.restore(); // end upper shell offset
    ctx.restore(); // end lifted tilted tank-shell transform

    // 5. UNIFIED CONTINUOUS GROUNDED SNAIL BODY, TAIL, FOOT & PROUD ARCHING NECK
    //    Drawn in front of the lifted tank shell's bottom edge so the snail clearly CARRIES the shell!
    const headBob = Math.sin(this.slimeWavePhase * 0.85) * 1.3;
    const footStretch = Math.cos(this.slimeWavePhase * 0.85) * 1.8;
    const bodyX = Math.round(-126 + footStretch * 0.3);
    const bodyY = Math.round(-72 + headBob * 0.2);

    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.snailBody, bodyX, bodyY);
    ctx.restore();

    // 6. SEAMLESS SCALLOPED MANTLE LIP hugging flush AT the lower rim of the lifted tracks!
    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.mantleCollar, -85, -4);
    ctx.restore();

    // Animated peristaltic muscle wave traveling along the entire continuous sole (tail -> chin!)
    const waveProg = (this.slimeWavePhase * 0.55) % 1;
    const w1 = Math.round(bodyX + 26 + ((waveProg * 195) % 195));
    const w2 = Math.round(bodyX + 26 + (((waveProg + 0.5) * 195) % 195));
    ctx.fillStyle = PAL.slimeLight;
    ctx.fillRect(w1, -5, 14, 2);
    ctx.fillRect(w2, -5, 12, 2);
    ctx.fillStyle = PAL.slimeHi;
    ctx.fillRect(w1 + 2, -5, 6, 1);

    // Subtle delicate jaw slime droplet hanging from lower snout lip
    const snoutBaseX = bodyX + 236;
    const droolH = Math.round(2 + Math.sin(this.slimeWavePhase * 1.5) * 1.5);
    ctx.fillStyle = PAL.slimeLight;
    ctx.fillRect(snoutBaseX, -9, 1, droolH);
    ctx.fillStyle = PAL.slimeSpec;
    ctx.fillRect(snoutBaseX, -9 + droolH, 1, 1);

    // 7. Short delicate curved lower sensory feelers hovering above road
    for (const side of [0, 1]) {
      const fx = bodyX + 236 + side * 4;
      const fy = -12 + side * 2;
      const sway = Math.sin(this.stalkWavePhase * 1.2 + side * 2.0) * 1.6;
      const cpx = fx + 7;
      const cpy = fy + 2 + sway * 0.4;
      const tx = fx + 12;
      const ty = Math.min(-3, fy + 6 + sway);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = PAL.outlineSlime;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(cpx, cpy, tx, ty);
      ctx.stroke();
      ctx.strokeStyle = side === 0 ? PAL.slimeDark : PAL.slimeLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(cpx, cpy, tx, ty);
      ctx.stroke();
      ctx.fillStyle = PAL.slimeSpec;
      ctx.fillRect(Math.round(tx - 1), Math.round(ty - 1), 2, 2);
      ctx.restore();
    }

    // 8. EXPRESSIVE DISTINCTLY-SEPARATED BIOLUMINESCENT EYE-STALKS
    //    Arise proudly from the snail's elevated head brow, completely clear of the lifted cannon!
    const drawEyeStalk = (
      baseX: number,
      baseY: number,
      len: number,
      baseAng: number,
      phaseOffset: number,
      isBack: boolean
    ) => {
      const wave = Math.sin(this.stalkWavePhase + phaseOffset) * 0.08;
      const ang = baseAng + this.stalkLookAngle * 0.55 + wave;
      const midX = baseX + Math.cos(ang - 0.22) * (len * 0.56);
      const midY = baseY + Math.sin(ang - 0.22) * (len * 0.56);
      const tipX = baseX + Math.cos(ang) * len;
      const tipY = baseY + Math.sin(ang) * len;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = PAL.outlineSlime;
      ctx.lineWidth = isBack ? 5 : 6;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = isBack ? PAL.slimeDark : PAL.slimeMid;
      ctx.lineWidth = isBack ? 3 : 4;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.stroke();
      if (!isBack) {
        ctx.strokeStyle = PAL.slimeHi;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY - 1);
        ctx.quadraticCurveTo(midX, midY - 1, tipX, tipY - 1);
        ctx.stroke();
      }

      // Soft restrained stepped-diamond pixel glow halo
      ctx.globalCompositeOperation = 'lighter';
      const glowPulse = 0.16 + Math.sin(this.breathPhase * 2.2 + phaseOffset) * 0.07;
      const gx = Math.round(tipX);
      const gy2 = Math.round(tipY);
      ctx.fillStyle = `rgba(56, 232, 174, ${glowPulse.toFixed(2)})`;
      ctx.fillRect(gx - 5, gy2 - 7, 10, 14);
      ctx.fillRect(gx - 7, gy2 - 5, 14, 10);
      ctx.fillStyle = `rgba(118, 255, 214, ${(glowPulse * 0.65).toFixed(2)})`;
      ctx.fillRect(gx - 3, gy2 - 9, 6, 18);
      ctx.fillRect(gx - 9, gy2 - 3, 18, 6);
      ctx.globalCompositeOperation = 'source-over';

      const orb = isBack ? sp.eyeOrbBack : sp.eyeOrbFront;
      ctx.drawImage(orb, Math.round(tipX - orb.width / 2), Math.round(tipY - orb.height / 2));

      ctx.fillStyle = PAL.outlineSlime;
      ctx.fillRect(
        Math.round(tipX + 1),
        Math.round(tipY - 1 + Math.sin(this.stalkLookAngle) * 2),
        2,
        3
      );
      ctx.restore();
    };

    drawEyeStalk(bodyX + 210, bodyY + 23, 42, -0.66, 1.3, true);
    drawEyeStalk(bodyX + 224, bodyY + 27, 45, -0.18, 0.0, false);

    ctx.restore(); // end body facing transform

    // 10. Crisp pixel falling emerald slime droplets from skirt seams
    for (const d of this.slimeDrops) {
      ctx.fillStyle = PAL.slimeLight;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - d.len), 1, Math.round(d.len));
      ctx.fillStyle = PAL.slimeSpec;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - 1), 1, 2);
    }
  },
};
