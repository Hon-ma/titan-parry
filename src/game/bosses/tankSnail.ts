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
  tankShell: HTMLCanvasElement;
  trackFrame: HTMLCanvasElement;
  roadWheel: HTMLCanvasElement;
  sideSkirts: HTMLCanvasElement;
  mainCannon: HTMLCanvasElement;
  exhaustFar: HTMLCanvasElement;
  exhaustNear: HTMLCanvasElement;
  snailBody: HTMLCanvasElement;
  eyeOrbFront: HTMLCanvasElement;
  eyeOrbBack: HTMLCanvasElement;
}

let sprites: TankSnailSprites | null = null;

// Exact native 1px pixel-art palette sampled directly from the user's transparent reference PNG
const PAL = {
  outlineIron: '#0c0c14',
  ironDeep: '#181a24',
  ironDark: '#242834',
  ironMid: '#363c48',
  ironLight: '#525b6b',
  ironHi: '#7a879a',
  ironSpec: '#a9b7c8',

  rustDeep: '#421a12',
  rustDark: '#7a2b18',
  rustMid: '#b5461e',
  rustLight: '#dc6226',

  brassDark: '#685020',
  brassMid: '#a07834',

  mossDeep: '#1d4626',
  mossDark: '#2f6e30',
  mossMid: '#4c9c3d',
  mossLight: '#7ac44e',
  soot: '#121319',

  outlineSlime: '#071718',
  slimeDeep: '#0a4a42',
  slimeDark: '#0f5f55',
  slimeMid: '#16826e',
  slimeLight: '#1fba94',
  slimeHi: '#82f9d3',
  slimeSpec: '#ddfff6',

  footFringeDark: '#2a8f7a',
  footFringe: '#6ac2a6',
  footFringeHi: '#a4e8cb',

  glowDeep: '#12856c',
  glowMid: '#38f0b8',
  glowCore: '#ddfff6',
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

function applyPixelOutline(canvas: HTMLCanvasElement, hex: string, alpha = 255) {
  const ctx = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] > 20 ? 1 : 0;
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

/** Snap Bezier alpha edges to razor-sharp 1px pixel-art opacity before outlining. */
function quantizeCanvasAlpha(canvas: HTMLCanvasElement, threshold = 115) {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = d[i + 3] >= threshold ? 255 : 0;
  }
  ctx.putImageData(img, 0, 0);
}

function fillPoly(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, color: string) {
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
  ctx.fillRect(x, y, Math.max(1, width - 1), Math.max(2, Math.floor(len * 0.78)));
  if (heavy) {
    ctx.fillStyle = PAL.rustLight;
    ctx.fillRect(x, y + 1, Math.max(1, width - 1), Math.max(2, Math.floor(len * 0.45)));
  }
}

function drawRustCluster(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  streakX?: number,
  streakY?: number,
  streakLen = 0
) {
  fillPoly(ctx, pts, PAL.rustDeep);
  let cx = 0;
  let cy = 0;
  for (const [x, y] of pts) {
    cx += x;
    cy += y;
  }
  cx /= pts.length;
  cy /= pts.length;
  const inner = pts.map(([x, y]): [number, number] => [
    cx + (x - cx) * 0.72,
    cy + (y - cy) * 0.68 - 0.5,
  ]);
  fillPoly(ctx, inner, PAL.rustDark);
  const core = pts.map(([x, y]): [number, number] => [
    cx + (x - cx) * 0.36,
    cy + (y - cy) * 0.32 - 0.6,
  ]);
  fillPoly(ctx, core, PAL.rustMid);
  if (streakX !== undefined && streakY !== undefined && streakLen > 0) {
    drawRustStreak(ctx, streakX, streakY, streakLen, 2, false);
  }
}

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

/** Shared tank datum: canvas pixel (px, py) -> tank local (lx = px - 100, ly = py - 104). */
const TANK_CX = 100;
const TANK_CY = 104;

// Wheel center positions in track-frame local coordinates (offset from (-TANK_CX, -14))
const ROADWHEEL_CENTERS: Array<{ x: number; y: number }> = [
  { x: 54, y: 27 },
  { x: 76, y: 27 },
  { x: 98, y: 27 },
  { x: 120, y: 27 },
  { x: 142, y: 27 },
];

function buildTankSnailSprites(): TankSnailSprites {
  // ------------------------------------------------------------------
  // 1. TALL, HEAVY, BLOCKY BATTLE-TANK SHELL (200 x 146, pivot (100, 104))
  //    Matched tightly to the reference's proportions, seams, moss, brass
  //    emblem plate, 3 glowing rear bustle louvers, driver slit & cupola.
  // ------------------------------------------------------------------
  const [tankShell, tsCtx] = makeCanvas(200, 146);

  // Dark inner hull shadow behind wheels & side skirts (flush with extended rear track)
  fillPoly(
    tsCtx,
    [
      [19, 92],
      [166, 82],
      [168, 114],
      [22, 122],
    ],
    '#0b0d13'
  );

  // --- LOWER HULL & ENGINE DECK ---
  fillPoly(
    tsCtx,
    [
      [18, 65],
      [48, 62],
      [140, 60],
      [172, 76],
      [170, 92],
      [20, 92],
    ],
    PAL.ironDark
  );
  // Lit upper deck plane
  fillPoly(
    tsCtx,
    [
      [20, 65],
      [48, 62],
      [140, 60],
      [170, 76],
      [160, 81],
      [22, 81],
    ],
    PAL.ironMid
  );
  // Sloped front glacis highlight bevel
  fillPoly(
    tsCtx,
    [
      [134, 60],
      [142, 60],
      [172, 76],
      [162, 80],
    ],
    PAL.ironLight
  );
  drawPixelLine(tsCtx, 140, 61, 170, 76, PAL.ironHi, 2);
  drawPixelLine(tsCtx, 20, 65, 48, 62, PAL.ironLight, 2);

  // Horizontal armor recess shadow strip above skirts
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(20, 79, 144, 5);
  tsCtx.fillStyle = PAL.ironLight;
  tsCtx.fillRect(20, 79, 138, 1);

  // Driver's cyan-emerald vision slit on front glacis
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(132, 72, 14, 5);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(134, 73, 10, 3);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(136, 73, 6, 2);
  tsCtx.fillStyle = PAL.glowCore;
  tsCtx.fillRect(137, 74, 3, 1);

  // Front glacis deck armored headlight/smoke pod cluster
  fillPoly(
    tsCtx,
    [
      [142, 54],
      [150, 54],
      [156, 60],
      [154, 65],
      [140, 64],
    ],
    PAL.ironDark
  );
  fillEllipse(tsCtx, 149, 59, 3.6, 4.1, PAL.rustDeep);
  fillEllipse(tsCtx, 149, 59, 2.3, 2.7, PAL.rustMid);
  fillEllipse(tsCtx, 143, 60, 2.5, 2.5, PAL.ironLight);
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(142, 59, 1, 1);

  // Rear engine deck vents
  for (let vy = 68; vy <= 76; vy += 3) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(25, vy, 18, 2);
  }
  drawRivet(tsCtx, 46, 70, false);
  drawRivet(tsCtx, 72, 70, true);
  drawRivet(tsCtx, 118, 68, false);

  // --- TALL, BLOCKY, IMPOSING TURRET (matched to reference height/width!) ---
  fillPoly(
    tsCtx,
    [
      [42, 62],
      [38, 27],
      [48, 19],
      [114, 19],
      [134, 34],
      [137, 61],
    ],
    PAL.ironDark
  );
  // Mid-tone main turret flank
  fillPoly(
    tsCtx,
    [
      [44, 55],
      [40, 28],
      [49, 20],
      [112, 20],
      [131, 35],
      [131, 55],
    ],
    PAL.ironMid
  );
  // Sky-lit upper turret deck & sloped front cheek
  fillPoly(
    tsCtx,
    [
      [49, 20],
      [112, 20],
      [131, 35],
      [112, 36],
      [44, 31],
    ],
    PAL.ironLight
  );
  fillPoly(
    tsCtx,
    [
      [50, 19],
      [113, 19],
      [118, 24],
      [48, 24],
    ],
    PAL.ironHi
  );
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(54, 19, 54, 1);

  // Bold vertical weld seams dividing bustle, crew turret & cheek
  drawPixelLine(tsCtx, 74, 21, 74, 61, PAL.outlineIron, 2);
  drawPixelLine(tsCtx, 76, 21, 76, 61, PAL.ironLight, 1);
  drawPixelLine(tsCtx, 108, 21, 111, 61, PAL.outlineIron, 2);
  drawPixelLine(tsCtx, 110, 21, 113, 61, PAL.ironLight, 1);

  // Rear bustle cooling louvers with 3 glowing cyan-emerald slits
  for (let ly = 31; ly <= 49; ly += 6) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(46, ly, 23, 4);
    tsCtx.fillStyle = PAL.glowDeep;
    tsCtx.fillRect(48, ly + 1, 19, 2);
    tsCtx.fillStyle = PAL.glowMid;
    tsCtx.fillRect(49, ly + 1, 15, 1);
    tsCtx.fillStyle = PAL.glowCore;
    tsCtx.fillRect(51, ly + 1, 5, 1);
    tsCtx.fillRect(59, ly + 1, 4, 1);
  }

  // Heavy draped moss/vines creeping down the rear turret corner & louvers (matches city ruins)
  tsCtx.fillStyle = PAL.mossDeep;
  tsCtx.fillRect(39, 22, 14, 6);
  tsCtx.fillRect(38, 28, 8, 8);
  tsCtx.fillRect(46, 28, 3, 9);
  tsCtx.fillRect(52, 26, 2, 7);
  tsCtx.fillStyle = PAL.mossDark;
  tsCtx.fillRect(40, 21, 12, 5);
  tsCtx.fillRect(39, 26, 6, 7);
  tsCtx.fillRect(46, 26, 2, 8);
  tsCtx.fillRect(52, 24, 2, 5);
  tsCtx.fillStyle = PAL.mossMid;
  tsCtx.fillRect(41, 21, 8, 3);
  tsCtx.fillRect(40, 26, 3, 4);
  tsCtx.fillRect(47, 29, 1, 3);
  tsCtx.fillStyle = PAL.mossLight;
  tsCtx.fillRect(42, 21, 4, 1);
  tsCtx.fillRect(40, 26, 2, 1);

  // Subtle creeping moss tuft tucked onto the engine deck recess & front hull corner
  tsCtx.fillStyle = PAL.mossDeep;
  tsCtx.fillRect(50, 61, 14, 3);
  tsCtx.fillRect(102, 59, 9, 3);
  tsCtx.fillStyle = PAL.mossDark;
  tsCtx.fillRect(51, 60, 12, 2);
  tsCtx.fillRect(103, 58, 7, 2);
  tsCtx.fillStyle = PAL.mossMid;
  tsCtx.fillRect(53, 60, 6, 1);
  tsCtx.fillRect(104, 58, 4, 1);

  // Weathered brass/ochre square emblem panel with peeling paint & crack
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(80, 27, 22, 2);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(81, 26, 20, 1);
  tsCtx.fillStyle = PAL.brassDark;
  tsCtx.fillRect(82, 34, 18, 17);
  tsCtx.fillStyle = PAL.brassMid;
  tsCtx.fillRect(82, 34, 16, 8);
  tsCtx.fillStyle = PAL.ironMid;
  tsCtx.fillRect(90, 36, 2, 13);
  // Peeling rust chips across emblem corner
  tsCtx.fillStyle = PAL.rustDeep;
  tsCtx.fillRect(82, 46, 5, 5);
  tsCtx.fillRect(95, 34, 5, 4);
  tsCtx.fillStyle = PAL.rustMid;
  tsCtx.fillRect(83, 47, 3, 3);
  tsCtx.fillRect(96, 35, 3, 2);
  tsCtx.fillStyle = PAL.ironDark;
  tsCtx.fillRect(88, 39, 1, 2);
  tsCtx.fillRect(93, 44, 2, 2);

  // Vertical rain/oil grime streaks beneath turret seams & lower deck
  tsCtx.fillStyle = PAL.soot;
  for (const [gx, gy, gl] of [
    [60, 25, 6],
    [65, 52, 8],
    [86, 21, 9],
    [104, 23, 12],
    [120, 28, 8],
    [40, 66, 11],
    [62, 65, 13],
    [94, 63, 15],
    [126, 65, 10],
  ] as Array<[number, number, number]>) {
    tsCtx.globalAlpha = 0.42;
    tsCtx.fillRect(gx, gy, 2, gl);
  }
  tsCtx.globalAlpha = 1;

  // Heavy orange-rust vertical streaks, corrosion clusters & battle scratches
  drawRustStreak(tsCtx, 78, 30, 16, 2, true);
  drawRustStreak(tsCtx, 97, 42, 16, 2, true);
  drawRustStreak(tsCtx, 71, 43, 15, 2, false);
  drawRustStreak(tsCtx, 108, 31, 23, 2, true);
  drawRustStreak(tsCtx, 46, 50, 11, 2, true);
  drawRustStreak(tsCtx, 62, 24, 7, 2, false);
  drawRustStreak(tsCtx, 31, 66, 12, 2, true);
  drawRustStreak(tsCtx, 88, 64, 14, 2, false);
  drawRustCluster(
    tsCtx,
    [
      [81, 52],
      [96, 52],
      [99, 58],
      [84, 59],
    ],
    89,
    54,
    6
  );
  drawRustCluster(
    tsCtx,
    [
      [42, 48],
      [51, 48],
      [52, 57],
      [43, 58],
    ],
    46,
    51,
    6
  );
  drawRustCluster(
    tsCtx,
    [
      [148, 68],
      [162, 71],
      [164, 78],
      [149, 77],
    ],
    156,
    72,
    6
  );

  // Small battle-worn shell pockmarks & chipped steel scratches on turret flank
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(101, 26, 3, 2);
  tsCtx.fillRect(58, 53, 3, 2);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(101, 25, 2, 1);
  tsCtx.fillRect(58, 52, 2, 1);
  drawPixelLine(tsCtx, 114, 42, 120, 47, PAL.ironDeep, 1);
  drawPixelLine(tsCtx, 114, 41, 119, 46, PAL.ironHi, 1);
  drawPixelLine(tsCtx, 83, 66, 92, 69, PAL.ironDeep, 1);
  drawPixelLine(tsCtx, 83, 65, 91, 68, PAL.ironHi, 1);

  // Cast-steel gun mantlet shield on front turret face
  fillPoly(
    tsCtx,
    [
      [118, 29],
      [142, 32],
      [145, 46],
      [141, 60],
      [118, 59],
    ],
    PAL.ironDark
  );
  fillPoly(
    tsCtx,
    [
      [120, 30],
      [141, 33],
      [143, 43],
      [120, 42],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(121, 31, 17, 2);
  drawRivet(tsCtx, 122, 46, false);
  drawRivet(tsCtx, 122, 53, true);
  drawRustStreak(tsCtx, 135, 41, 16, 2, true);
  drawRustStreak(tsCtx, 126, 31, 8, 2, false);
  // Hanging moss tuft beneath mantlet edge
  tsCtx.fillStyle = PAL.mossDeep;
  tsCtx.fillRect(129, 58, 7, 3);
  tsCtx.fillStyle = PAL.mossMid;
  tsCtx.fillRect(130, 58, 4, 2);

  for (const [rx, ry, r] of [
    [80, 23, false],
    [98, 23, true],
    [80, 55, true],
    [102, 55, false],
    [114, 28, false],
    [114, 54, true],
    [54, 56, false],
  ] as Array<[number, number, boolean]>) {
    drawRivet(tsCtx, rx, ry, r);
  }

  // Dark turret ring seam meeting the hull deck
  tsCtx.fillStyle = PAL.outlineIron;
  tsCtx.fillRect(42, 60, 92, 3);

  // --- COMMANDER CUPOLA ---
  fillPoly(
    tsCtx,
    [
      [68, 19],
      [74, 6],
      [105, 6],
      [111, 19],
    ],
    PAL.ironMid
  );
  fillPoly(
    tsCtx,
    [
      [74, 6],
      [105, 6],
      [108, 11],
      [71, 11],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(76, 4, 26, 3);
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(79, 4, 18, 1);
  // Glowing cyan-emerald periscope visor slit
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(90, 10, 13, 4);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(92, 11, 9, 2);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(94, 11, 5, 1);
  tsCtx.fillStyle = PAL.glowCore;
  tsCtx.fillRect(95, 11, 3, 1);
  drawRivet(tsCtx, 76, 14, false);
  drawRivet(tsCtx, 85, 15, true);
  drawRivet(tsCtx, 103, 15, false);
  // Cupola weathering: rust drips & moss patch on left edge
  drawRustStreak(tsCtx, 80, 11, 8, 2, true);
  tsCtx.fillStyle = PAL.mossDark;
  tsCtx.fillRect(70, 13, 5, 5);
  tsCtx.fillStyle = PAL.mossMid;
  tsCtx.fillRect(71, 13, 3, 3);

  // Rusted radio antenna socket mount behind cupola
  tsCtx.fillStyle = PAL.rustDark;
  tsCtx.fillRect(65, 11, 6, 8);
  tsCtx.fillStyle = PAL.rustMid;
  tsCtx.fillRect(66, 11, 4, 4);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(66, 9, 4, 2);

  applyPixelOutline(tankShell, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 2. TRACK HOUSING FRAME (200 x 56, pivot (100, 14)) + SINGLE ROTATING
  //    ROADWHEEL SPRITE (20 x 20) so all 5 roadwheels genuinely spin!
  // ------------------------------------------------------------------
  const [trackFrame, tfCtx] = makeCanvas(200, 56);
  // Extended rearward cleanly to x=19 so the caterpillar track locks flush behind the rear armor skirt!
  const trackOuter: Array<[number, number]> = [
    [19, 25],
    [20, 11],
    [154, 7],
    [174, 10],
    [177, 19],
    [165, 34],
    [146, 42],
    [27, 42],
    [19, 36],
  ];
  fillPoly(tfCtx, trackOuter, PAL.ironDeep);

  const trackInner: Array<[number, number]> = [
    [23, 27],
    [24, 15],
    [152, 11],
    [168, 13],
    [170, 19],
    [160, 31],
    [143, 37],
    [29, 37],
    [23, 33],
  ];
  fillPoly(tfCtx, trackInner, '#12141b');

  // Solid bottom, rear & angled front steel track rails (animated tread lugs drawn in draw())
  drawPixelLine(tfCtx, 27, 41, 146, 41, PAL.ironDark, 3);
  drawPixelLine(tfCtx, 146, 41, 165, 33, PAL.ironDark, 3);
  drawPixelLine(tfCtx, 165, 33, 176, 18, PAL.ironDark, 3);
  drawPixelLine(tfCtx, 20, 34, 27, 41, PAL.ironDark, 2);

  // Rear drive sprocket seated flush inside the extended rear track housing
  fillEllipse(tfCtx, 31, 27, 8.5, 8.5, PAL.ironDark);
  fillEllipse(tfCtx, 31, 27, 5.8, 5.8, PAL.ironDeep);
  fillEllipse(tfCtx, 31, 27, 2.8, 2.8, PAL.rustDark);
  fillEllipse(tfCtx, 31, 27, 1.6, 1.6, PAL.rustMid);

  // Raised front idler sprocket framed under angled front fender
  fillEllipse(tfCtx, 161, 20, 7.2, 7.2, PAL.ironDark);
  fillEllipse(tfCtx, 161, 20, 5.0, 5.0, PAL.ironMid);
  fillEllipse(tfCtx, 161, 20, 3.0, 3.0, PAL.ironDeep);
  fillEllipse(tfCtx, 161, 20, 1.5, 1.5, PAL.ironHi);

  // Derelict rust & mud speckles along lower track rails
  tfCtx.fillStyle = PAL.rustDark;
  for (const rx of [34, 52, 78, 108, 134, 152]) {
    tfCtx.fillRect(rx, 40, 3, 2);
  }
  tfCtx.fillStyle = PAL.rustMid;
  tfCtx.fillRect(53, 40, 2, 1);
  tfCtx.fillRect(109, 40, 2, 1);

  // Emerald slime & moss clinging along the top front/rear track angles
  drawPixelLine(tfCtx, 147, 11, 170, 10, PAL.slimeMid, 2);
  tfCtx.fillStyle = PAL.slimeLight;
  tfCtx.fillRect(151, 10, 8, 1);
  tfCtx.fillRect(162, 9, 5, 1);
  tfCtx.fillStyle = PAL.mossDark;
  tfCtx.fillRect(21, 14, 5, 4);
  tfCtx.fillStyle = PAL.mossMid;
  tfCtx.fillRect(22, 14, 3, 2);

  applyPixelOutline(trackFrame, PAL.outlineIron);

  // Individual crisp rotating steel roadwheel sprite (22 x 22)
  const [roadWheel, rwCtx] = makeCanvas(22, 22);
  const wc = 10.5;
  fillEllipse(rwCtx, wc, wc, 9.2, 9.2, PAL.ironDark);
  fillEllipse(rwCtx, wc, wc, 7.8, 7.8, PAL.ironMid);
  fillEllipse(rwCtx, wc, wc, 5.6, 5.6, PAL.ironDeep);
  fillEllipse(rwCtx, wc, wc, 4.4, 4.4, '#1d212b');
  // 4 distinct bolts / radial ribs so rotation visibly reads while crawling
  rwCtx.fillStyle = PAL.ironMid;
  rwCtx.fillRect(9, 4, 3, 2);
  rwCtx.fillRect(9, 15, 3, 2);
  rwCtx.fillRect(4, 9, 2, 3);
  rwCtx.fillRect(15, 9, 2, 3);
  rwCtx.fillStyle = PAL.ironHi;
  rwCtx.fillRect(9, 4, 2, 1);
  rwCtx.fillRect(15, 9, 1, 2);
  // Subtle rust grime specks on derelict wheel rim
  rwCtx.fillStyle = PAL.rustDark;
  rwCtx.fillRect(5, 12, 2, 2);
  rwCtx.fillRect(13, 6, 2, 1);
  // Subtle wheel rim highlight
  rwCtx.fillStyle = PAL.ironLight;
  rwCtx.fillRect(6, 15, 7, 1);
  rwCtx.fillRect(15, 7, 1, 5);
  rwCtx.fillRect(8, 3, 5, 1);
  // Center hub cap with slight rust ring
  fillEllipse(rwCtx, wc, wc, 2.5, 2.5, PAL.ironMid);
  rwCtx.fillStyle = PAL.rustMid;
  rwCtx.fillRect(11, 10, 1, 2);
  rwCtx.fillStyle = PAL.ironSpec;
  rwCtx.fillRect(9, 9, 2, 1);
  applyPixelOutline(roadWheel, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 3. 4 BOLTED SIDE ARMOR SKIRTS (シュルツェン) + FRONT FENDER (200 x 56)
  // ------------------------------------------------------------------
  const [sideSkirts, skCtx] = makeCanvas(200, 56);
  const panels: Array<[number, number, number, number]> = [
    [19, 8, 29, 32],
    [50, 8, 33, 32],
    [85, 8, 34, 32],
  ];
  for (let i = 0; i < panels.length; i++) {
    const [sx, sy, sw, sh] = panels[i];
    skCtx.fillStyle = PAL.ironDark;
    skCtx.fillRect(sx, sy, sw, sh);
    skCtx.fillStyle = PAL.ironMid;
    skCtx.fillRect(sx, sy, sw, Math.floor(sh * 0.72));
    skCtx.fillStyle = PAL.ironLight;
    skCtx.fillRect(sx, sy, sw, 4);
    skCtx.fillStyle = PAL.ironHi;
    skCtx.fillRect(sx, sy, sw, 2);
    // Bold vertical seam divider
    skCtx.fillStyle = PAL.outlineIron;
    skCtx.fillRect(sx + sw, sy, 2, sh);
    drawRivet(skCtx, sx + 3, sy + 6, i === 1);
    drawRivet(skCtx, sx + sw - 5, sy + 6, false);
    drawRivet(skCtx, sx + 3, sy + sh - 7, i === 0);
    drawRivet(skCtx, sx + sw - 5, sy + sh - 7, i === 2);
    skCtx.fillStyle = PAL.ironDeep;
    skCtx.fillRect(sx, sy + sh - 3, sw, 3);
  }

  // Bold vertical orange-rust streaks, rivet corrosion & battle scars running down skirts
  drawRustStreak(skCtx, 28, 12, 21, 2, true);
  drawRustStreak(skCtx, 42, 16, 14, 2, false);
  drawRustStreak(skCtx, 55, 13, 22, 2, true);
  drawRustStreak(skCtx, 73, 17, 16, 2, false);
  drawRustStreak(skCtx, 95, 11, 24, 2, true);
  drawRustStreak(skCtx, 112, 19, 15, 2, false);
  drawRustStreak(skCtx, 102, 26, 9, 2, true);

  // Subtle vertical rain/oil grime stains under top skirt bevel
  skCtx.fillStyle = PAL.soot;
  skCtx.globalAlpha = 0.36;
  for (const [gx, gy, gl] of [
    [23, 12, 16],
    [35, 12, 14],
    [62, 12, 18],
    [79, 12, 19],
    [90, 12, 15],
    [107, 12, 20],
  ] as Array<[number, number, number]>) {
    skCtx.fillRect(gx, gy, 2, gl);
  }
  skCtx.globalAlpha = 1;

  // Dithered lower-skirt grime / mud flecks along the bottom edges
  skCtx.fillStyle = PAL.ironDeep;
  for (let gx = 20; gx < 118; gx += 4) {
    skCtx.fillRect(gx, 34 + ((gx * 3) % 3), 2, 2);
  }

  // Diagonal chipped steel battle scratches & small bullet dent crater
  drawPixelLine(skCtx, 61, 17, 68, 24, PAL.ironDeep, 1);
  drawPixelLine(skCtx, 61, 16, 68, 23, PAL.ironHi, 1);
  drawPixelLine(skCtx, 98, 24, 106, 18, PAL.ironDeep, 1);
  drawPixelLine(skCtx, 98, 23, 105, 17, PAL.ironHi, 1);
  skCtx.fillStyle = PAL.ironDeep;
  skCtx.fillRect(58, 27, 4, 3);
  skCtx.fillStyle = PAL.rustDark;
  skCtx.fillRect(57, 29, 5, 2);
  skCtx.fillStyle = PAL.ironHi;
  skCtx.fillRect(58, 26, 3, 1);

  drawRustCluster(
    skCtx,
    [
      [22, 29],
      [36, 27],
      [39, 35],
      [33, 39],
      [23, 38],
    ],
    28,
    33,
    6
  );
  drawRustCluster(
    skCtx,
    [
      [66, 31],
      [78, 32],
      [79, 38],
      [67, 38],
    ],
    72,
    34,
    4
  );

  // Overgrown city-ruin moss tufts clinging along top lips & panel seams
  skCtx.fillStyle = PAL.mossDeep;
  skCtx.fillRect(21, 8, 9, 4);
  skCtx.fillRect(83, 8, 7, 5);
  skCtx.fillRect(84, 13, 3, 5);
  skCtx.fillStyle = PAL.mossDark;
  skCtx.fillRect(22, 8, 7, 3);
  skCtx.fillRect(83, 8, 6, 4);
  skCtx.fillRect(84, 12, 2, 4);
  skCtx.fillStyle = PAL.mossMid;
  skCtx.fillRect(23, 8, 4, 2);
  skCtx.fillRect(84, 8, 3, 2);
  skCtx.fillStyle = PAL.mossLight;
  skCtx.fillRect(23, 8, 2, 1);

  // 4th front-arch armor fender stepped forward over the sloped front track
  fillPoly(
    skCtx,
    [
      [121, 8],
      [154, 8],
      [175, 14],
      [175, 27],
      [158, 31],
      [144, 37],
      [121, 39],
    ],
    PAL.ironMid
  );
  fillPoly(
    skCtx,
    [
      [121, 8],
      [154, 8],
      [175, 14],
      [168, 17],
      [150, 12],
      [121, 12],
    ],
    PAL.ironLight
  );
  skCtx.fillStyle = PAL.ironHi;
  skCtx.fillRect(122, 8, 31, 2);
  skCtx.fillStyle = PAL.ironSpec;
  skCtx.fillRect(125, 8, 22, 1);
  fillPoly(
    skCtx,
    [
      [142, 35],
      [175, 25],
      [170, 29],
      [145, 39],
      [121, 40],
      [121, 37],
    ],
    PAL.ironDark
  );
  drawRivet(skCtx, 125, 14, false);
  drawRivet(skCtx, 141, 14, true);
  drawRivet(skCtx, 160, 17, false);
  drawRivet(skCtx, 126, 29, true);
  drawRustStreak(skCtx, 145, 16, 16, 2, true);
  drawRustStreak(skCtx, 163, 18, 10, 2, false);
  drawRustStreak(skCtx, 130, 19, 14, 2, false);
  skCtx.fillStyle = PAL.mossDark;
  skCtx.fillRect(150, 8, 8, 3);
  skCtx.fillStyle = PAL.mossMid;
  skCtx.fillRect(151, 8, 5, 2);
  drawPixelLine(skCtx, 133, 22, 141, 26, PAL.ironDeep, 1);
  drawPixelLine(skCtx, 133, 21, 140, 25, PAL.ironHi, 1);

  // Wet teal-emerald slime dripping along bottom hems above the 5 visible wheels
  skCtx.fillStyle = PAL.slimeDeep;
  skCtx.fillRect(19, 38, 29, 3);
  skCtx.fillRect(50, 38, 33, 3);
  skCtx.fillRect(85, 38, 34, 3);
  skCtx.fillStyle = PAL.slimeMid;
  skCtx.fillRect(23, 39, 15, 2);
  skCtx.fillRect(58, 39, 16, 2);
  skCtx.fillRect(92, 39, 15, 2);
  skCtx.fillStyle = PAL.slimeLight;
  skCtx.fillRect(27, 39, 6, 1);
  skCtx.fillRect(62, 39, 6, 1);
  skCtx.fillRect(96, 39, 5, 1);
  // Corner slime drips
  skCtx.fillStyle = PAL.slimeDark;
  skCtx.fillRect(17, 38, 4, 7);
  skCtx.fillStyle = PAL.slimeLight;
  skCtx.fillRect(18, 39, 2, 5);
  skCtx.fillRect(48, 39, 2, 6);
  skCtx.fillStyle = PAL.slimeSpec;
  skCtx.fillRect(48, 44, 1, 1);
  drawPixelLine(skCtx, 126, 39, 146, 36, PAL.slimeDark, 2);
  drawPixelLine(skCtx, 146, 36, 171, 29, PAL.slimeMid, 2);
  skCtx.fillStyle = PAL.slimeLight;
  skCtx.fillRect(150, 34, 6, 1);
  skCtx.fillRect(168, 28, 2, 6);
  skCtx.fillStyle = PAL.slimeSpec;
  skCtx.fillRect(168, 33, 1, 1);

  applyPixelOutline(sideSkirts, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 4. LONG STEPPED HEAVY MAIN CANNON (130 x 30, pivot x=12, y=15)
  // ------------------------------------------------------------------
  const [mainCannon, cCtx] = makeCanvas(130, 30);
  // Heavy breech recoil collar
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(2, 7, 22, 16);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(3, 8, 20, 10);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(3, 8, 20, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(3, 8, 20, 2);
  drawRustStreak(cCtx, 11, 13, 9, 2, true);

  // Armored recoil sleeve with bold orange-rust collar band
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(24, 9, 26, 12);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(24, 9, 26, 8);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(24, 9, 26, 4);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(24, 9, 26, 2);
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(43, 9, 6, 12);
  cCtx.fillStyle = PAL.rustMid;
  cCtx.fillRect(44, 9, 4, 8);
  cCtx.fillStyle = PAL.rustLight;
  cCtx.fillRect(44, 10, 2, 4);

  // Long slender main barrel tube
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(50, 11, 54, 8);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(50, 11, 54, 5);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(50, 11, 54, 3);
  cCtx.fillStyle = PAL.ironSpec;
  cCtx.fillRect(50, 11, 54, 1);

  // Cylindrical bore evacuator bulge
  fillPoly(
    cCtx,
    [
      [68, 8],
      [90, 8],
      [92, 11],
      [92, 19],
      [90, 22],
      [68, 22],
      [66, 19],
      [66, 11],
    ],
    PAL.ironDark
  );
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(67, 9, 24, 9);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(68, 8, 22, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(69, 8, 20, 2);
  cCtx.fillStyle = PAL.ironSpec;
  cCtx.fillRect(70, 8, 16, 1);
  drawRustStreak(cCtx, 68, 12, 9, 2, true);
  drawRustStreak(cCtx, 88, 13, 8, 2, false);
  // Hanging moss strand draped over bore evacuator & barrel underside rust flakes
  cCtx.fillStyle = PAL.mossDeep;
  cCtx.fillRect(74, 8, 9, 3);
  cCtx.fillRect(77, 11, 2, 4);
  cCtx.fillStyle = PAL.mossDark;
  cCtx.fillRect(75, 8, 7, 2);
  cCtx.fillRect(77, 10, 2, 3);
  cCtx.fillStyle = PAL.mossMid;
  cCtx.fillRect(76, 8, 4, 1);
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(54, 16, 6, 3);
  cCtx.fillRect(94, 16, 5, 3);

  // Oversized chunky slotted muzzle brake with soot charring & 2 bright cyan-emerald ports
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(102, 5, 25, 20);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(102, 5, 25, 13);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(102, 5, 25, 6);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(102, 5, 25, 2);
  // Heavy dark soot staining wrapping around muzzle vents
  cCtx.fillStyle = PAL.soot;
  cCtx.globalAlpha = 0.55;
  cCtx.fillRect(106, 7, 19, 4);
  cCtx.fillRect(112, 18, 15, 7);
  cCtx.fillRect(99, 10, 4, 10);
  cCtx.globalAlpha = 1;
  cCtx.fillStyle = PAL.ironDeep;
  cCtx.fillRect(107, 11, 6, 8);
  cCtx.fillRect(116, 11, 6, 8);
  cCtx.fillRect(124, 11, 3, 8);
  cCtx.fillStyle = PAL.glowDeep;
  cCtx.fillRect(108, 12, 4, 5);
  cCtx.fillRect(117, 12, 4, 5);
  cCtx.fillStyle = PAL.glowMid;
  cCtx.fillRect(109, 13, 3, 3);
  cCtx.fillRect(118, 13, 3, 3);
  cCtx.fillStyle = PAL.glowCore;
  cCtx.fillRect(110, 14, 1, 1);
  cCtx.fillRect(119, 14, 1, 1);
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(102, 19, 5, 6);
  cCtx.fillRect(113, 20, 4, 5);

  applyPixelOutline(mainCannon, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 5. TWIN FLANGED CAST-IRON EXHAUST SMOKESTACKS (24 x 48)
  // ------------------------------------------------------------------
  const makeExhaust = (far: boolean) => {
    const [ex, eCtx] = makeCanvas(24, 48);
    eCtx.fillStyle = far ? PAL.ironDeep : PAL.ironDark;
    eCtx.fillRect(6, 7, 12, 38);
    eCtx.fillStyle = far ? PAL.ironDark : PAL.ironMid;
    eCtx.fillRect(8, 7, 8, 37);
    if (!far) {
      eCtx.fillStyle = PAL.ironLight;
      eCtx.fillRect(12, 7, 4, 36);
      eCtx.fillStyle = PAL.ironHi;
      eCtx.fillRect(13, 7, 2, 34);
    }
    eCtx.fillStyle = far ? PAL.ironDark : PAL.ironMid;
    eCtx.fillRect(4, 36, 16, 8);
    eCtx.fillStyle = far ? PAL.rustDeep : PAL.rustDark;
    eCtx.fillRect(4, 40, 16, 4);
    for (const by of [14, 22, 30]) {
      eCtx.fillStyle = far ? PAL.ironDeep : PAL.ironHi;
      eCtx.fillRect(5, by, 14, 2);
      eCtx.fillStyle = PAL.ironDeep;
      eCtx.fillRect(5, by + 2, 14, 1);
      if (!far && by !== 22) {
        eCtx.fillStyle = PAL.rustDark;
        eCtx.fillRect(6, by + 1, 5, 2);
      }
    }
    if (!far) {
      drawRustStreak(eCtx, 7, 25, 14, 2, true);
      drawRustStreak(eCtx, 13, 15, 7, 2, false);
    }
    // Heavy black soot staining near top exhaust lip
    eCtx.fillStyle = PAL.soot;
    eCtx.globalAlpha = 0.6;
    eCtx.fillRect(6, 7, 12, 6);
    eCtx.globalAlpha = 1;
    eCtx.fillStyle = PAL.ironDeep;
    eCtx.fillRect(4, 2, 16, 6);
    eCtx.fillStyle = far ? PAL.ironDark : PAL.ironMid;
    eCtx.fillRect(4, 4, 16, 4);
    if (!far) {
      eCtx.fillStyle = PAL.ironLight;
      eCtx.fillRect(12, 4, 7, 2);
    }
    applyPixelOutline(ex, PAL.outlineIron);
    return ex;
  };

  // ------------------------------------------------------------------
  // 6. RAZOR-SHARP PIXEL-ART SNAIL BODY (320 x 72, flat sole y=68)
  //    Extended, gentle, shallow neck curve matching reference:
  //    • Low sweeping TAIL tip:             px=4..52   (wy=67 -> 50)
  //    • Track-cradling hollow (5 wheels):  px=52..146 (wy=46..43)
  //    • Mantle meeting front sloped track: px=146..189(wy=43 -> 14)
  //    • Long gentle shallow NECK:          px=189..235(wy=14 -> 37)
  //    • Broad plump HEAD dome + snout:     px=235..295(wy=28.5..58.5)
  //    • Graceful throat arch to flat sole: px=268..246(wy=58.5 -> 68)
  //    • Continuous pale lime-sage pleated foot fringe along the sole!
  // ------------------------------------------------------------------
  const [snailBody, sbCtx] = makeCanvas(320, 72);
  sbCtx.imageSmoothingEnabled = true;

  const traceSnailSilhouette = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    // Low sharp tail tip
    c.moveTo(4, 67);
    // Low sleek sweeping tail meeting rear track edge
    c.bezierCurveTo(22, 64, 40, 58, 52, 50);
    // Gentle low cradle beneath the 5 visible roadwheels
    c.bezierCurveTo(84, 46, 120, 43, 146, 43);
    // High mantle rising seamlessly behind the sloped front track fender
    c.bezierCurveTo(164, 38, 176, 20, 189, 14);
    // Long, graceful, shallow forward-sweeping neck curve
    c.bezierCurveTo(196, 21, 211, 35, 235, 37);
    // Smooth eased rise into the broad plump rounded snail forehead dome
    c.bezierCurveTo(248, 37.5, 257, 28.5, 268, 28.5);
    // Generous rounded crown sweeping down to the forward snout
    c.bezierCurveTo(280, 28.5, 294, 34, 295, 46);
    // Plump lower snout & raised rounded chin tuck
    c.bezierCurveTo(295.5, 53.5, 287, 58.5, 268, 58.5);
    // Graceful diagonal throat arch descending smoothly onto the flat sole
    c.bezierCurveTo(259, 58.5, 254, 64.5, 246, 68);
    // Continuous flat ground-hugging sole tapering smoothly to tail tip
    c.quadraticCurveTo(125, 69, 4, 68);
    c.closePath();
  };

  sbCtx.save();
  traceSnailSilhouette(sbCtx);
  // Base fill: dominant curved jade-teal midtone flank (gives strong 3D volume beneath the top-lit crest!)
  sbCtx.fillStyle = PAL.slimeMid;
  sbCtx.fill();
  sbCtx.clip();

  // 1. Narrow bright top-lit turquoise-emerald dorsal band (occupies only upper ~25-30% like reference)
  sbCtx.beginPath();
  sbCtx.moveTo(4, 67);
  sbCtx.bezierCurveTo(22, 64, 40, 58, 52, 50);
  sbCtx.bezierCurveTo(84, 46, 120, 43, 146, 43);
  sbCtx.bezierCurveTo(164, 38, 176, 20, 189, 14);
  sbCtx.bezierCurveTo(196, 21, 211, 35, 235, 37);
  sbCtx.bezierCurveTo(248, 37.5, 257, 28.5, 268, 28.5);
  sbCtx.bezierCurveTo(278, 28.5, 288, 32, 293, 39);
  // Inner curve rolls smoothly across the brow so forehead transitions evenly into midtone face
  sbCtx.bezierCurveTo(286, 36, 276, 34.5, 266, 37);
  sbCtx.bezierCurveTo(255, 39.5, 245, 45, 231, 45);
  sbCtx.bezierCurveTo(207, 44.5, 193, 35, 181, 29);
  sbCtx.bezierCurveTo(168, 36, 156, 47, 142, 48);
  sbCtx.bezierCurveTo(116, 49, 82, 52, 52, 55);
  sbCtx.bezierCurveTo(36, 61, 20, 65, 4, 68);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.slimeLight;
  sbCtx.fill();

  // 2. Soft underside shadow rounding the lower chin, throat arch, and rear cheek
  sbCtx.beginPath();
  sbCtx.moveTo(295, 47);
  sbCtx.bezierCurveTo(295.5, 53.5, 287, 58.5, 268, 58.5);
  sbCtx.bezierCurveTo(259, 58.5, 254, 64.5, 246, 68);
  sbCtx.lineTo(240, 68);
  sbCtx.bezierCurveTo(248, 62, 255, 55.5, 266, 54.5);
  sbCtx.bezierCurveTo(280, 53.5, 290, 51, 295, 47);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.slimeDark;
  sbCtx.fill();

  // 4. Strong overhanging cast shadow directly beneath the tank shell & extended rear/sloped front track
  sbCtx.beginPath();
  sbCtx.moveTo(24, 58.5);
  sbCtx.quadraticCurveTo(38, 63.5, 52, 64);
  sbCtx.lineTo(170, 56.5);
  sbCtx.quadraticCurveTo(186, 51, 195, 44);
  sbCtx.quadraticCurveTo(204, 35, 209, 29.5);
  sbCtx.lineTo(194, 15);
  sbCtx.lineTo(148, 41);
  sbCtx.lineTo(36, 49);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.slimeDark;
  sbCtx.fill();

  // Deepest track crevice contact occlusion hugging right beneath the rotated black treads
  sbCtx.beginPath();
  sbCtx.moveTo(34, 53.5);
  sbCtx.quadraticCurveTo(44, 59.5, 52, 60);
  sbCtx.lineTo(169, 52);
  sbCtx.quadraticCurveTo(181, 46, 189, 41.5);
  sbCtx.quadraticCurveTo(196, 33, 201, 25);
  sbCtx.lineTo(192, 16);
  sbCtx.lineTo(150, 41.5);
  sbCtx.lineTo(38, 49.5);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.slimeDeep;
  sbCtx.fill();

  // 5. Undulating scalloped dark-teal shadow groove directly above the pale foot fringe
  sbCtx.beginPath();
  sbCtx.moveTo(4, 67);
  sbCtx.quadraticCurveTo(26, 65.5, 48, 63.2);
  sbCtx.quadraticCurveTo(64, 61.5, 80, 63.8);
  sbCtx.quadraticCurveTo(98, 66.0, 118, 63.0);
  sbCtx.quadraticCurveTo(138, 60.5, 158, 63.5);
  sbCtx.quadraticCurveTo(180, 66.0, 202, 62.6);
  sbCtx.quadraticCurveTo(220, 60.2, 236, 62.8);
  sbCtx.quadraticCurveTo(246, 63.8, 254, 60.0);
  sbCtx.lineTo(258, 69);
  sbCtx.lineTo(4, 69);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.slimeDark;
  sbCtx.fill();

  // 6. Soft sage-teal transition lip separating groove from bright foot ridge
  sbCtx.beginPath();
  sbCtx.moveTo(4, 67.5);
  sbCtx.quadraticCurveTo(28, 66.5, 50, 64.8);
  sbCtx.quadraticCurveTo(66, 63.6, 82, 65.5);
  sbCtx.quadraticCurveTo(100, 67.2, 120, 64.6);
  sbCtx.quadraticCurveTo(140, 62.8, 160, 65.2);
  sbCtx.quadraticCurveTo(182, 67.2, 204, 64.3);
  sbCtx.quadraticCurveTo(222, 62.5, 238, 64.6);
  sbCtx.quadraticCurveTo(248, 65.2, 256, 61.2);
  sbCtx.lineTo(258, 70);
  sbCtx.lineTo(4, 70);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.footFringeDark;
  sbCtx.fill();

  // 7. Continuous scalloped pale-sage pleated foot fringe catching bounced ground light
  sbCtx.beginPath();
  sbCtx.moveTo(5, 67.8);
  sbCtx.quadraticCurveTo(28, 67.2, 50, 65.8);
  sbCtx.quadraticCurveTo(66, 64.8, 82, 66.6);
  sbCtx.quadraticCurveTo(100, 68.0, 120, 65.8);
  sbCtx.quadraticCurveTo(140, 64.2, 160, 66.4);
  sbCtx.quadraticCurveTo(182, 68.0, 204, 65.6);
  sbCtx.quadraticCurveTo(222, 64.0, 238, 65.8);
  sbCtx.quadraticCurveTo(248, 66.4, 254, 62.4);
  sbCtx.lineTo(256, 70);
  sbCtx.lineTo(4, 70);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.footFringe;
  sbCtx.fill();

  // Crisp pale-mint crest catchlights on the undulating foot pleats
  sbCtx.lineCap = 'round';
  sbCtx.strokeStyle = PAL.footFringeHi;
  sbCtx.lineWidth = 1.1;
  sbCtx.beginPath();
  sbCtx.moveTo(10, 67.4);
  sbCtx.quadraticCurveTo(50, 65.8, 64, 65.2);
  sbCtx.stroke();
  sbCtx.beginPath();
  sbCtx.moveTo(120, 65.8);
  sbCtx.quadraticCurveTo(138, 64.4, 152, 65.6);
  sbCtx.stroke();
  sbCtx.beginPath();
  sbCtx.moveTo(206, 65.5);
  sbCtx.quadraticCurveTo(224, 64.2, 236, 65.4);
  sbCtx.stroke();

  // Small dark underside tuck along the bottom contact shadows between ripples
  sbCtx.fillStyle = PAL.slimeDeep;
  sbCtx.fillRect(88, 67, 16, 2);
  sbCtx.fillRect(172, 67, 18, 2);

  // 8. Crisp glossy wet mint dorsal rim highlights along sky-facing top curves
  //    (stops cleanly outside the tank's cast overhang shadow so light & shadow contrast reads crisply!)
  sbCtx.strokeStyle = PAL.slimeHi;
  sbCtx.lineWidth = 2.0;
  sbCtx.beginPath();
  sbCtx.moveTo(10, 65);
  sbCtx.bezierCurveTo(22, 62.5, 31, 59.5, 38, 56.5);
  sbCtx.stroke();

  sbCtx.beginPath();
  sbCtx.moveTo(207, 30.5);
  sbCtx.bezierCurveTo(216, 35, 226, 37.2, 235, 37.8);
  sbCtx.bezierCurveTo(248, 38.0, 257, 30.0, 268, 29.6);
  sbCtx.stroke();

  // Crisp top-edge wet specular glints (neck hollow & forehead crest)
  sbCtx.strokeStyle = PAL.slimeSpec;
  sbCtx.lineWidth = 1.0;
  sbCtx.beginPath();
  sbCtx.moveTo(222, 36.6);
  sbCtx.quadraticCurveTo(234, 38.4, 244, 36.6);
  sbCtx.stroke();

  sbCtx.beginPath();
  sbCtx.moveTo(261, 30.0);
  sbCtx.quadraticCurveTo(266, 29.2, 270, 29.6);
  sbCtx.stroke();

  sbCtx.restore();

  // Quantize anti-aliased Bezier edges to crisp native pixel art & apply 1px dark outline
  quantizeCanvasAlpha(snailBody, 118);
  applyPixelOutline(snailBody, PAL.outlineSlime);

  // ------------------------------------------------------------------
  // 7. EYELESS BIOLUMINESCENT SENSORY ORBS (crisp 1px outlined — NO pupils!)
  // ------------------------------------------------------------------
  const makeEyeOrb = (size: number, back: boolean) => {
    const [orb, oCtx] = makeCanvas(size, size);
    const c = (size - 1) / 2;
    const r = size * 0.36;
    fillEllipse(oCtx, c, c, r, r * 1.05, back ? PAL.slimeDark : PAL.slimeMid);
    fillEllipse(oCtx, c, c - 0.2, r - 1.0, r - 0.8, back ? PAL.glowDeep : PAL.glowMid);
    fillEllipse(
      oCtx,
      c + 0.4,
      c - 0.6,
      Math.max(1.2, r - 2.0),
      Math.max(1.2, r - 1.9),
      back ? PAL.glowMid : PAL.glowCore
    );
    applyPixelOutline(orb, PAL.outlineSlime);
    return orb;
  };

  return {
    tankShell,
    trackFrame,
    roadWheel,
    sideSkirts,
    mainCannon,
    exhaustFar: makeExhaust(true),
    exhaustNear: makeExhaust(false),
    snailBody,
    eyeOrbFront: makeEyeOrb(12, false),
    eyeOrbBack: makeEyeOrb(11, true),
  };
}

/** Crisp cel-shaded multi-lobe stepped pixel-art smoke puffs. */
function drawPixelSmoke(ctx: CanvasRenderingContext2D, p: ExhaustPuff) {
  const t = p.life / p.maxLife;
  const alpha = (1 - Math.pow(t, 1.6)) * (p.tinted ? 0.78 : 0.88);
  const sz = Math.max(4, Math.round(p.size / 2) * 2);
  const x = Math.round(p.x);
  const y = Math.round(p.y);

  const rimCol = p.tinted ? '#0f3630' : '#14171d';
  const darkCol = p.tinted ? '#175e50' : '#252a34';
  const midCol = p.tinted ? '#2eb38f' : '#3d4452';
  const hiCol = p.tinted ? '#7ef0ce' : '#657082';

  const drawLobe = (cx: number, cy: number, s: number) => {
    const h = Math.floor(s / 2);
    ctx.fillStyle = rimCol;
    ctx.fillRect(cx - h + 2, cy - h, Math.max(2, s - 4), s);
    ctx.fillRect(cx - h, cy - h + 2, s, Math.max(2, s - 4));
    ctx.fillStyle = darkCol;
    ctx.fillRect(cx - h + 2, cy - h + 1, Math.max(2, s - 4), Math.max(2, s - 2));
    ctx.fillRect(cx - h + 1, cy - h + 2, Math.max(2, s - 2), Math.max(2, s - 4));
    if (s >= 6) {
      ctx.fillStyle = midCol;
      ctx.fillRect(cx - h + 2, cy - h + 1, Math.max(2, s - 5), Math.max(2, s - 4));
      ctx.fillStyle = hiCol;
      ctx.fillRect(
        cx - h + 2,
        cy - h + 1,
        Math.max(2, Math.floor(s * 0.42)),
        Math.max(1, Math.floor(s * 0.24))
      );
    }
  };

  ctx.save();
  ctx.globalAlpha = alpha;
  const dir = p.seed > 5 ? 1 : -1;
  drawLobe(x, y, sz);
  if (sz >= 8) {
    drawLobe(x + dir * Math.round(sz * 0.42), y + Math.round(sz * 0.14), Math.round(sz * 0.72));
    drawLobe(x - dir * Math.round(sz * 0.34), y - Math.round(sz * 0.18), Math.round(sz * 0.64));
  }
  ctx.restore();
}

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

interface CrawlSample {
  dx: number;
  dy: number;
  arch: number;
  planted: number;
}

/** Peristaltic crawl deformation shared between update() and draw() (zero offset when amp=0). */
function sampleSnailDeform(
  u: number,
  phase: number,
  amp: number,
  breathPhase: number
): CrawlSample {
  if (amp <= 0.001) {
    return { dx: 0, dy: 0, arch: 0, planted: 1 };
  }
  const tailWave = Math.sin(phase - 2.35);
  const headWave = Math.sin(phase);
  // Subtle alternating tail-pull & head-reach inching
  const reachX = (tailWave * (1 - u) * 2.8 + headWave * u * 3.2) * amp;
  // Gentle traveling peristaltic muscular wave along the body surface (tail -> head)
  const waveArg = u * Math.PI * 4.4 - phase * 1.1;
  const waveX = Math.sin(waveArg) * 1.15 * amp;

  const soleMask =
    (0.35 + 0.65 * smoothstep(0.0, 0.08, u)) * (1 - smoothstep(0.73, 0.83, u));
  const rawLift = Math.sin(waveArg);
  const arch = Math.pow(Math.max(0, rawLift), 1.35) * 1.8 * amp * soleMask;
  const planted = clamp((-rawLift - 0.1) * 1.4, 0, 1) * soleMask;

  // Middle body swells upward gently as the tail catches up to the head
  const bunch =
    Math.max(0, tailWave - headWave) * 1.0 * amp * Math.sin(clamp(u, 0, 1) * Math.PI);

  // Subtle head/neck nod synced with slow forward reach
  const headMask = smoothstep(0.62, 0.86, u);
  const headBob =
    (Math.sin(phase + 0.85) * 1.2 + Math.sin(breathPhase * 1.1) * 0.35) * amp * headMask;

  return {
    dx: reachX + waveX,
    dy: -(arch + bunch) + headBob,
    arch,
    planted,
  };
}

type TankAttackState =
  | 'IDLE'
  | 'VENT'
  | 'CANNON'
  | 'BOOST'
  | 'MISSILES'
  | 'SMOKE'
  | 'FOLLOWUP_SHOT';

type SnailAttackState =
  | 'IDLE'
  | 'SHELL_RETREAT'
  | 'BRAINWASH'
  | 'HEADBUTT'
  | 'DEAD';

type ShellTone = 'YELLOW' | 'RED' | 'PURPLE';

interface Landmine {
  id: number;
  x: number;
  armedTimer: number;
  fuseTimer: number; // >= 0 when triggered for staggered chain detonation
  chainCount: number;
  life: number;
  maxLife: number;
  blinkPhase: number;
}

interface CannonShell {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tone: ShellTone;
  reflected: boolean;
  radius: number;
  life: number;
  hitBoss?: boolean;
}

interface MortarMissile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  phase: 'RISE' | 'WAIT' | 'FALL';
  timer: number;
}

interface FallingRubble {
  x: number;
  y: number;
  vy: number;
  targetX: number;
  warnTimer: number;
  size: number;
  rot: number;
}

interface CombatWave {
  x: number;
  y: number;
  vx: number;
  life: number;
  maxLife: number;
  hitPlayer: boolean;
  kind: 'BRAINWASH' | 'SHOCKWAVE';
  r: number;
}

interface SmokeCloud {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  seed: number;
}

const TONE_HEX: Record<ShellTone, { rim: string; mid: string; core: string }> = {
  YELLOW: { rim: '#c48610', mid: '#ffe044', core: '#fffbe0' },
  RED: { rim: '#8f1616', mid: '#ff3b30', core: '#ffe2dd' },
  PURPLE: { rim: '#5e1499', mid: '#c855ff', core: '#f6d8ff' },
};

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
  cannonRecoil: number;
  cannonRecoilVel: number;
  antennaAngle: number;
  antennaVel: number;
  crawlSpeed: number;
  crawlPhase: number;
  crawlAmp: number;
  shellShiftX: number;
  shellHeaveY: number;
  shellRoll: number;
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
  postureDelay: number;
  fatalTaken: boolean;
  staggerTimer: number;
  exhaustPuffs: ExhaustPuff[];
  slimeDrops: SlimeDrop[];
  slimeTrail: SlimeTrailNode[];

  // Phase 1 dual-AI & gimmick state
  tankState: TankAttackState;
  tankTimer: number;
  tankCooldown: number;
  lastTankAttack: Exclude<TankAttackState, 'IDLE' | 'FOLLOWUP_SHOT'> | null;
  cannonTone: ShellTone;
  cannonDelayFeint: boolean;
  cannonFired: boolean;
  cannonAimAngle: number;
  nonYellowStreak: number;
  ventBlastFlash: number;
  hatchOpen: number;
  boostCharge: number;
  smokeActiveTimer: number;
  recentMineHitTimer: number;
  mineSpawnTimer: number;
  nextMineId: number;
  deathSmokeTimer: number;

  snailState: SnailAttackState;
  snailTimer: number;
  snailCooldown: number;
  shellRetreatCooldown: number;
  headbuttCooldown: number;
  tankRetract: number;
  headRearAngle: number;
  headReachOffset: number;
  headbuttHitDone: boolean;
  headbuttWaveDone: boolean;
  headbuttFollowupDone: boolean;
  brainwashFired: boolean;
  healTickTimer: number;

  mines: Landmine[];
  shells: CannonShell[];
  missiles: MortarMissile[];
  rubble: FallingRubble[];
  waves: CombatWave[];
  smokeClouds: SmokeCloud[];

  initSprites(): void;
  updateVisuals(dt: number): void;
  getMuzzleWorldPos(): { x: number; y: number; ang: number };
  pickCannonTone(): ShellTone;
  spawnMine(x: number): void;
  detonateMine(mine: Landmine, player: PlayerInterface | null): void;
  triggerMinesInRadius(x: number, y: number, radius: number, chainCount: number): void;
  crackShellRetreat(sourceLabel: string, player?: PlayerInterface | null): void;
  applyGimmickDamage(
    dmg: number,
    postureDmg: number,
    hitX: number,
    hitY: number,
    label: string,
    color?: string,
    fontSize?: number
  ): void;
  spawnSmokeBurst(count: number, wide?: boolean): void;
  updateTankAI(dt: number, player: PlayerInterface): void;
  updateSnailAI(dt: number, player: PlayerInterface): void;
  updateCombatEntities(dt: number, player: PlayerInterface): void;
} = {
  id: 'gar_scheltzer',
  name: '重殻の砲戦蝸牛 ガル・シェルツァー',
  subName: 'IRONCLAD TANK SNAIL',
  stageTheme: 'urban_ruins',
  phase2Label: '第2形態：全開砲塔・総力戦',
  desc: '水没した廃都の底を這い回る、赤錆の鉄甲戦車を背負う巨大蝸牛。通常攻撃を弾く重殻を持ち、地雷の連鎖爆発や砲撃跳弾でしか崩せない難敵（第1形態・開発中）。',
  color: '#3ee8a8',
  p2Color: '#ffaa44',

  maxHp: 8800,
  hp: 8800,
  delayedHp: 8800,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  corePos: { x: 656, y: 152, r: 36 },
  headPos: { x: 560, y: 220, r: 28 },

  x: 690,
  y: 238,
  vx: 0,
  facing: -1,
  treadPhase: 0,
  bodyBounce: 0,
  bodyPitch: 0,
  cannonAngle: -0.21,
  cannonSpringVel: 0,
  cannonRecoil: 0,
  cannonRecoilVel: 0,
  antennaAngle: 0,
  antennaVel: 0,
  crawlSpeed: 0,
  crawlPhase: 0,
  crawlAmp: 0,
  shellShiftX: 0,
  shellHeaveY: 0,
  shellRoll: 0,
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
  maxPosture: 160,
  postureDelay: 0,
  fatalTaken: false,
  staggerTimer: 0,
  exhaustPuffs: [],
  slimeDrops: [],
  slimeTrail: [],

  tankState: 'IDLE',
  tankTimer: 0,
  tankCooldown: 95,
  lastTankAttack: null,
  cannonTone: 'YELLOW',
  cannonDelayFeint: false,
  cannonFired: false,
  cannonAimAngle: -0.14,
  nonYellowStreak: 0,
  ventBlastFlash: 0,
  hatchOpen: 0,
  boostCharge: 0,
  smokeActiveTimer: 0,
  recentMineHitTimer: 0,
  mineSpawnTimer: 110,
  nextMineId: 1,
  deathSmokeTimer: 0,

  snailState: 'IDLE',
  snailTimer: 0,
  snailCooldown: 145,
  shellRetreatCooldown: 260,
  headbuttCooldown: 280,
  tankRetract: 0,
  headRearAngle: 0,
  headReachOffset: 0,
  headbuttHitDone: false,
  headbuttWaveDone: false,
  headbuttFollowupDone: false,
  brainwashFired: false,
  healTickTimer: 0,

  mines: [],
  shells: [],
  missiles: [],
  rubble: [],
  waves: [],
  smokeClouds: [],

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
    this.cannonAngle = -0.21;
    this.cannonSpringVel = 0;
    this.cannonRecoil = 0;
    this.cannonRecoilVel = 0;
    this.antennaAngle = 0;
    this.antennaVel = 0;
    this.crawlSpeed = 0;
    this.crawlPhase = 0;
    this.crawlAmp = 0;
    this.shellShiftX = 0;
    this.shellHeaveY = 0;
    this.shellRoll = 0;
    this.stalkLookAngle = 0;
    this.stalkWavePhase = 0;
    this.slimeWavePhase = 0;
    this.moveMode = 'ADVANCE';
    this.modeTimer = 60;
    this.turnCooldown = 0;
    this.puffTimer = 0;
    this.dropTimer = 0;
    this.trailTimer = 0;
    this.hitFlash = 0;
    this.posture = 0;
    this.postureDelay = 0;
    this.fatalTaken = false;
    this.staggerTimer = 0;
    this.exhaustPuffs = [];
    this.slimeDrops = [];
    this.slimeTrail = [];

    this.tankState = 'IDLE';
    this.tankTimer = 0;
    this.tankCooldown = 80;
    this.lastTankAttack = null;
    this.cannonTone = 'YELLOW';
    this.cannonDelayFeint = false;
    this.cannonFired = false;
    this.cannonAimAngle = -0.14;
    this.nonYellowStreak = 0;
    this.ventBlastFlash = 0;
    this.hatchOpen = 0;
    this.boostCharge = 0;
    this.smokeActiveTimer = 0;
    this.recentMineHitTimer = 0;
    this.mineSpawnTimer = 95;
    this.nextMineId = 1;
    this.deathSmokeTimer = 0;

    this.snailState = 'IDLE';
    this.snailTimer = 0;
    this.snailCooldown = 140;
    this.shellRetreatCooldown = 280;
    this.headbuttCooldown = 300;
    this.tankRetract = 0;
    this.headRearAngle = 0;
    this.headReachOffset = 0;
    this.headbuttHitDone = false;
    this.headbuttWaveDone = false;
    this.headbuttFollowupDone = false;
    this.brainwashFired = false;
    this.healTickTimer = 0;

    this.mines = [];
    this.shells = [];
    this.missiles = [];
    this.rubble = [];
    this.waves = [];
    this.smokeClouds = [];

    this.corePos = { x: this.x - this.facing * 34, y: GY() - 86, r: 36 };
    this.headPos = { x: this.x + this.facing * 134, y: GY() - 25, r: 28 };
  },

  updateMovie() {
    return true;
  },

  isDead() {
    return this.state === 'DEAD';
  },

  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 78;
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
      p2Title: '',
      posture: this.posture,
      maxPosture: this.maxPosture,
    };
  },

  isFatalReady() {
    return this.state === 'STAGGER' && !this.fatalTaken && this.hp > 0;
  },

  getFatalPos() {
    return { x: this.corePos!.x, y: this.corePos!.y + 10 };
  },

  getStaggerRatio() {
    if (this.state !== 'STAGGER') return 0;
    return clamp(1 - this.staggerTimer / 150, 0, 1);
  },

  addPosture(amount: number) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || amount <= 0) return;
    this.postureDelay = 190;
    this.posture = Math.min(this.maxPosture, this.posture + amount);
    if (this.posture >= this.maxPosture) {
      this.posture = 0;
      this.fatalTaken = false;
      this.state = 'STAGGER';
      this.staggerTimer = 0;
      this.tankState = 'IDLE';
      this.tankTimer = 0;
      this.tankCooldown = 140;
      if (this.snailState === 'SHELL_RETREAT' || this.snailState === 'HEADBUTT' || this.snailState === 'BRAINWASH') {
        this.snailState = 'IDLE';
        this.snailTimer = 0;
        this.snailCooldown = 140;
      }
      this.vx = -this.facing * 2.2;
      this.cannonSpringVel += 0.08;
      this.antennaVel -= 0.45;
      Sound.bossSlam();
      Effects.triggerHitStop(9, 7);
      Effects.triggerImpactFrame(2);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe055', 115, 4);
      Effects.spawnFloatingText(
        this.corePos!.x,
        this.corePos!.y - 36,
        'STANCE BROKEN!! 致命チャンス！',
        '#ffe055',
        26
      );
    }
  },

  updatePosture(dt: number) {
    if (this.state === 'STAGGER' || this.state === 'DEAD') return;
    if (this.postureDelay > 0) this.postureDelay -= dt;
    else if (this.posture > 0) this.posture = Math.max(0, this.posture - 0.14 * dt);
  },

  onFatalHit(totalDmg: number) {
    this.fatalTaken = true;
    this.posture = 0;
    this.staggerTimer = Math.max(this.staggerTimer, 96);
    this.hitFlash = 8;
    this.cannonRecoilVel += 3.8;
    this.antennaVel += 0.6;
    Effects.spawnHeavyImpact(this.corePos!.x, this.corePos!.y, -this.facing, '#ffdd55');
    Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe066', 120, 4);
    if (totalDmg > 0) {
      this.applyGimmickDamage(260, 0, this.corePos!.x, this.corePos!.y - 16, '殻内部粉砕 +260!!', '#ffe055', 22);
    }
  },

  getWireTargets(): WireTarget[] {
    return [{ x: this.corePos!.x, y: GY() - 128 + this.bodyBounce + this.shellHeaveY, type: 'BOSS' }];
  },

  getHitTargets(): HitTarget[] {
    const targets: HitTarget[] = [];
    // Active mines can be struck by ANY player attack (light slash, charged, plunge, shockwave)
    for (const m of this.mines) {
      if (m.armedTimer <= 0 && m.fuseTimer < 0) {
        targets.push({
          id: 'MINE',
          x: m.x,
          y: GY() - 8,
          r: 20,
          mult: 1.0,
          crit: false,
          postureMult: 0,
          targetRef: m,
        });
      }
    }
    if (this.snailState !== 'SHELL_RETREAT') {
      targets.push({
        id: 'HEAD',
        x: this.headPos!.x,
        y: this.headPos!.y,
        r: 28,
        mult: 1.0,
        crit: this.state === 'STAGGER',
        postureMult: 0,
      });
    }
    targets.push({
      id: 'SHELL',
      x: this.corePos!.x,
      y: this.corePos!.y + 6,
      r: 64,
      mult: 1.0,
      crit: this.state === 'STAGGER',
      postureMult: 0,
    });
    return targets;
  },

  getMuzzleWorldPos() {
    const gy = GY();
    const dir = this.facing;
    const shellTilt = -0.075 + this.bodyPitch;
    const shellX = -32 + this.shellShiftX;
    const shellY = -48 + this.bodyBounce + this.shellHeaveY;
    // Turret mantlet pivot in tank-shell local coords: (34, -61)
    const cosS = Math.cos(shellTilt);
    const sinS = Math.sin(shellTilt);
    const pivotLX = shellX + 34 * cosS - -61 * sinS;
    const pivotLY = shellY + 34 * sinS + -61 * cosS;
    // Cannon tip distance from mantlet pivot (sprite 130 wide, pivot x=12 -> tip ~115)
    const tipDist = 112 - this.cannonRecoil;
    const totalAng = shellTilt + this.cannonAngle;
    const tipLX = pivotLX + Math.cos(totalAng) * tipDist;
    const tipLY = pivotLY + Math.sin(totalAng) * tipDist;
    return {
      x: this.x + dir * tipLX,
      y: gy + tipLY,
      ang: dir === 1 ? totalAng : Math.PI - totalAng,
    };
  },

  pickCannonTone(): ShellTone {
    // Never starve the player of parryable yellow rounds
    if (this.nonYellowStreak >= 2) {
      this.nonYellowStreak = 0;
      return 'YELLOW';
    }
    const hpRatio = this.hp / this.maxHp;
    const smokeActive = this.smokeActiveTimer > 0;
    const r = Math.random();

    // PURPLE (guard-crush): mine retaliation or right after high-load Vent / Boost
    if (
      this.recentMineHitTimer > 0 ||
      this.lastTankAttack === 'VENT' ||
      this.lastTankAttack === 'BOOST'
    ) {
      if (r < 0.72) {
        this.nonYellowStreak++;
        return 'PURPLE';
      }
      this.nonYellowStreak = 0;
      return 'YELLOW';
    }

    // RED (unparryable blast, triggers mines): smoke screen or critical overheat HP < 50%
    if (smokeActive || hpRatio < 0.5) {
      if (r < 0.65) {
        this.nonYellowStreak++;
        return 'RED';
      }
      if (r < 0.78) {
        this.nonYellowStreak++;
        return 'PURPLE';
      }
      this.nonYellowStreak = 0;
      return 'YELLOW';
    }

    // Baseline mixup
    if (r < 0.16) {
      this.nonYellowStreak++;
      return 'PURPLE';
    }
    if (r < 0.34) {
      this.nonYellowStreak++;
      return 'RED';
    }
    this.nonYellowStreak = 0;
    return 'YELLOW';
  },

  spawnMine(x: number) {
    const mx = clamp(x, 70, WW() - 70);
    // Keep mines decently spaced so visuals stay crisp
    for (const m of this.mines) {
      if (Math.abs(m.x - mx) < 42) return;
    }
    if (this.mines.length >= 6) {
      // Fizz out oldest unfused mine smoothly
      const oldestIdx = this.mines.findIndex((m) => m.fuseTimer < 0);
      if (oldestIdx >= 0) {
        const old = this.mines.splice(oldestIdx, 1)[0];
        Effects.spawnParticles(old.x, GY() - 6, '#3ee8a8', 4, 1.5, 1.2);
      }
    }
    this.mines.push({
      id: this.nextMineId++,
      x: mx,
      armedTimer: 32,
      fuseTimer: -1,
      chainCount: 0,
      life: 0,
      maxLife: 960, // ~16s
      blinkPhase: Math.random() * Math.PI * 2,
    });
    Effects.spawnParticles(mx, GY() - 4, '#38f0b8', 4, 1.4, 1.0);
    Sound.bossStep();
  },

  triggerMinesInRadius(x: number, y: number, radius: number, chainCount: number) {
    if (Math.abs(y - GY()) > 76) return;
    for (const m of this.mines) {
      if (m.fuseTimer >= 0) continue;
      if (Math.abs(m.x - x) <= radius) {
        m.armedTimer = 0;
        m.fuseTimer = 9; // Snappy 0.15s domino chain beat
        m.chainCount = Math.max(m.chainCount, chainCount);
      }
    }
  },

  detonateMine(mine: Landmine, player: PlayerInterface | null) {
    const gy = GY();
    const chain = Math.max(1, mine.chainCount || 1);
    const blastX = mine.x;
    const blastY = gy - 14;
    const visualRadius = chain >= 3 ? 112 : chain === 2 ? 96 : 82;

    Sound.bossSlam();
    Effects.triggerHitStop(chain >= 2 ? 7 : 4, Math.min(10, 4 + chain * 2));
    if (chain >= 2) Effects.triggerImpactFrame(1);
    Effects.addShockwave(blastX, blastY, chain >= 2 ? '#ffaa33' : '#ff6644', visualRadius, 4);
    Effects.spawnHeavyImpact(blastX, blastY, 1, chain >= 2 ? '#ffe055' : '#ff7733');
    Effects.spawnParticles(blastX, gy - 8, '#38f0b8', 12, 3.8, 2.2, 0.08);
    Effects.spawnParticles(blastX, gy - 10, '#ff8833', 14, 4.4, 2.6, 0.1);

    // Chain-detonate neighboring mines
    this.triggerMinesInRadius(blastX, gy, 118, chain + 1);

    // Hurt PLAYER if caught inside blast (no parry; brief invuln prevents unfair chain insta-kill)
    if (player && Math.abs(player.x - blastX) <= 68 && Math.abs(player.y - gy) <= 66) {
      const kDir = player.x >= blastX ? 1 : -1;
      const pDmg = chain >= 2 ? 22 : 18;
      player.receiveAttack(pDmg, kDir, blastX, blastY, false, this, null, {
        knockSpeedX: 5.2,
        knockSpeedY: -3.2,
      });
    }

    // Hurt BOSS if blast catches its hull/tail/head
    const distBoss = Math.abs(this.x - blastX);
    if (this.state !== 'DEAD' && distBoss <= 156) {
      this.recentMineHitTimer = 210; // Drives PURPLE cannon retaliation!
      this.hitFlash = 6;
      this.antennaVel += (this.x >= blastX ? 1 : -1) * 0.42;
      this.cannonSpringVel += 0.06;

      if (this.snailState === 'SHELL_RETREAT') {
        this.crackShellRetreat('地雷誘爆', player);
      } else {
        const dmg = chain >= 3 ? 580 : chain === 2 ? 410 : 260;
        const pos = chain >= 3 ? 66 : chain === 2 ? 46 : 28;
        const lbl = chain >= 2 ? `${chain}連鎖爆破 ${dmg}!!` : `地雷誘爆 ${dmg}!`;
        this.applyGimmickDamage(
          dmg,
          pos,
          blastX,
          gy - 48,
          lbl,
          chain >= 2 ? '#ffdd44' : '#ff9944',
          chain >= 2 ? 25 : 21
        );
      }
    }
  },

  crackShellRetreat(sourceLabel: string, _player?: PlayerInterface | null) {
    if (this.snailState !== 'SHELL_RETREAT') return;
    this.snailState = 'IDLE';
    this.snailTimer = 0;
    this.snailCooldown = 130;
    this.shellRetreatCooldown = 540;
    this.vx = -this.facing * 2.8;
    this.antennaVel -= 0.5;
    this.cannonSpringVel += 0.09;
    this.hitFlash = 8;
    Sound.bossSlam();
    Sound.parry();
    Effects.triggerHitStop(9, 8);
    Effects.triggerImpactFrame(2);
    Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffdd55', 130, 4);
    Effects.spawnHeavyImpact(this.corePos!.x, this.corePos!.y, -this.facing, '#ffe066');
    this.applyGimmickDamage(
      460,
      54,
      this.corePos!.x,
      this.corePos!.y - 26,
      `殻強制解除(${sourceLabel}) 460!!`,
      '#ffe055',
      25
    );
  },

  applyGimmickDamage(
    dmg: number,
    postureDmg: number,
    hitX: number,
    hitY: number,
    label: string,
    color = '#ffdd55',
    fontSize = 22
  ) {
    if (this.state === 'DEAD') return;
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = Math.max(this.hitFlash, 5);
    Sound.hit(true);
    Effects.spawnParticles(hitX, hitY, color, 12, 3.8, 2.2);
    Effects.spawnFloatingText(hitX, hitY - 12, label, color, fontSize);
    if (postureDmg > 0) this.addPosture!(postureDmg);

    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'DEAD';
      this.snailState = 'DEAD';
      this.tankState = 'IDLE';
      this.stateTimer = 0;
      this.deathSmokeTimer = 0;
      this.shells = [];
      this.missiles = [];
      this.rubble = [];
      this.waves = [];
      this.mines = [];
      Sound.bossRoar();
      Effects.triggerHitStop(12, 9);
      Effects.triggerImpactFrame(3);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ff8844', 150, 5);
      Effects.spawnHeavyImpact(this.corePos!.x, this.corePos!.y, -this.facing, '#ffaa44');
    }
  },

  spawnSmokeBurst(count: number, wide = false) {
    const gy = GY();
    for (let i = 0; i < count; i++) {
      const spreadX = wide ? (Math.random() - 0.5) * 300 : (Math.random() - 0.5) * 210;
      const spreadY = -18 - Math.random() * (wide ? 110 : 95);
      this.smokeClouds.push({
        x: this.x + spreadX,
        y: gy + spreadY,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -0.06 - Math.random() * 0.14,
        r: 22 + Math.random() * 14,
        maxR: wide ? 46 + Math.random() * 24 : 38 + Math.random() * 20,
        life: 0,
        maxLife: 245 + Math.random() * 70,
        seed: Math.random() * 10,
      });
    }
  },

  onHit(dmg, hitX, hitY, _isCrit, label, targetRef, partId) {
    if (this.state === 'DEAD') return;

    // 1. Player struck a live landmine! Detonate immediately for chain fun!
    if (partId === 'MINE' && targetRef) {
      const mine = targetRef as Landmine;
      if (this.mines.includes(mine) && mine.fuseTimer < 0) {
        mine.fuseTimer = 0;
        mine.chainCount = 1;
        Effects.spawnParticles(mine.x, GY() - 8, '#ffe055', 8, 3.0, 2.0);
        Sound.hit(false);
        return;
      }
      return;
    }

    // 2. Shell Retreat interrupt by charged/heavy strike!
    if (this.snailState === 'SHELL_RETREAT' && !label) {
      if (dmg >= 85) {
        this.crackShellRetreat('重撃');
      } else {
        this.hitFlash = 2;
        Effects.spawnParticles(hitX, hitY, '#b8c4d4', 5, 2.4, 1.4);
        Effects.spawnFloatingText(hitX, hitY - 12, '1 (殻籠り)', '#9aa8ba', 15);
        this.hp = Math.max(0, this.hp - 1);
        Sound.guard();
      }
      return;
    }

    // 3. Fatal / Stagger / Explicit gimmick label -> full damage!
    if (this.state === 'STAGGER' || label) {
      const finalDmg = label ? dmg : Math.round(dmg * 1.15);
      this.applyGimmickDamage(
        finalDmg,
        label ? 0 : 12,
        hitX,
        hitY,
        label || `${finalDmg}!!`,
        '#ffe055',
        24
      );
      return;
    }

    // 4. Heavy charged strikes pierce ironclad shell slightly (like Gel Abyss)
    if (dmg >= 85) {
      const pierce = Math.max(18, Math.round(dmg * 0.22));
      this.hp = Math.max(0, this.hp - pierce);
      this.hitFlash = 4;
      this.antennaVel += 0.12;
      this.cannonSpringVel += 0.02;
      Effects.spawnParticles(hitX, hitY, '#3ee8a8', 9, 3.2, 1.8);
      Effects.spawnFloatingText(hitX, hitY - 12, `${pierce} (重殻貫通)`, '#88ffdd', 18);
      Sound.hit(false);
      this.addPosture!(6);
      if (this.hp <= 0) {
        this.applyGimmickDamage(0, 0, hitX, hitY, '', '#ffaa44', 22);
      }
      return;
    }

    // 5. Normal light attack bounced off heavy armor! (0 posture, 1-2 HP)
    const chip = partId === 'HEAD' ? 2 : 1;
    this.hp = Math.max(0, this.hp - chip);
    this.hitFlash = 2;
    this.antennaVel += 0.05;
    Effects.spawnParticles(hitX, hitY, partId === 'HEAD' ? '#3ee8a8' : '#b8c4d4', 4, 2.2, 1.3);
    Effects.spawnFloatingText(
      hitX,
      hitY - 12,
      partId === 'HEAD' ? '2 (粘殻)' : '1 (重殻)',
      partId === 'HEAD' ? '#88ddcc' : '#aab6c8',
      14
    );
    if (partId === 'HEAD') Sound.slimeSquish();
    else Sound.guard();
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

    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const sc = this.smokeClouds[i];
      sc.x += sc.vx * dt;
      sc.y += sc.vy * dt;
      sc.r = lerp(sc.r, sc.maxR, 0.04 * dt);
      sc.life += dt;
      if (sc.life >= sc.maxLife) this.smokeClouds.splice(i, 1);
    }
  },

  updateTankAI(dt: number, player: PlayerInterface) {
    const gy = GY();
    const dx = player.x - this.x;
    const absDx = Math.abs(dx);
    const t = this.tankTimer;

    // Suspend random tank actions during Stagger or Cataclysmic Headbutt
    if (this.state === 'STAGGER' || this.state === 'DEAD') return;
    if (this.snailState === 'HEADBUTT' && this.tankState !== 'FOLLOWUP_SHOT') return;

    if (this.tankState === 'IDLE') {
      this.tankCooldown -= dt;
      this.hatchOpen = lerp(this.hatchOpen, 0, Math.min(1, 0.1 * dt));
      this.boostCharge = lerp(this.boostCharge, 0, Math.min(1, 0.15 * dt));
      if (this.tankCooldown > 0) return;

      // Avoid starting a lethal attack on the exact moment Snail lands a lethal slam
      const snailThreatSoon =
        (this.snailState === 'BRAINWASH' && this.snailTimer >= 36 && this.snailTimer <= 68) ||
        (this.snailState === 'HEADBUTT');
      if (snailThreatSoon) {
        this.tankCooldown = 26;
        return;
      }

      // Shell Retreat: restrict Tank to light self-defense (Vent / Smoke / occasional Cannon)
      if (this.snailState === 'SHELL_RETREAT') {
        const r = Math.random();
        if (absDx < 135 && r < 0.55) {
          this.tankState = 'VENT';
          this.lastTankAttack = 'VENT';
        } else if (this.smokeActiveTimer <= 40 && r < 0.78) {
          this.tankState = 'SMOKE';
          this.lastTankAttack = 'SMOKE';
        } else {
          this.tankState = 'CANNON';
          this.cannonTone = this.pickCannonTone();
          this.cannonDelayFeint = Math.random() < 0.45;
          this.cannonFired = false;
          this.lastTankAttack = 'CANNON';
        }
        this.tankTimer = 0;
        return;
      }

      // Normal weighted Tank attack pool (5 distinct skills!)
      const r = Math.random();
      if (absDx < 120 && r < 0.42 && this.lastTankAttack !== 'VENT') {
        this.tankState = 'VENT';
        this.lastTankAttack = 'VENT';
      } else if (absDx > 240 && r < 0.34 && this.lastTankAttack !== 'BOOST') {
        this.tankState = 'BOOST';
        this.lastTankAttack = 'BOOST';
      } else if (r < 0.2 && this.smokeActiveTimer <= 60 && this.lastTankAttack !== 'SMOKE') {
        this.tankState = 'SMOKE';
        this.lastTankAttack = 'SMOKE';
      } else if (r < 0.45 && this.lastTankAttack !== 'MISSILES') {
        this.tankState = 'MISSILES';
        this.lastTankAttack = 'MISSILES';
      } else if (r < 0.65 && this.lastTankAttack !== 'BOOST') {
        this.tankState = 'BOOST';
        this.lastTankAttack = 'BOOST';
      } else {
        this.tankState = 'CANNON';
        this.cannonTone = this.pickCannonTone();
        this.cannonDelayFeint = Math.random() < 0.46;
        this.cannonFired = false;
        this.lastTankAttack = 'CANNON';
      }
      this.tankTimer = 0;
      return;
    }

    const nextT = t + dt;
    this.tankTimer = nextT;
    const crossed = (mark: number) => t < mark && nextT >= mark;

    // 1. 緊急熱排出 (Anti-hug radial blast, ignites nearby landmines!)
    if (this.tankState === 'VENT') {
      if (t === 0) Sound.bossWarn(true);
      if (nextT < 46) {
        this.ventBlastFlash = nextT / 46;
        if (Math.random() < 0.35) {
          Effects.spawnParticles(
            this.x + (Math.random() - 0.5) * 140,
            gy - 22 - Math.random() * 48,
            '#ff6633',
            1,
            1.6,
            1.2
          );
        }
      } else if (this.ventBlastFlash >= 0) {
        this.ventBlastFlash = -1;
        Sound.bossSlam();
        Effects.addShockwave(this.x - this.facing * 26, gy - 44, '#ff5522', 165, 5);
        Effects.spawnHeavyImpact(this.x - this.facing * 26, gy - 34, 1, '#ff7733');
        // Ignites nearby mines for crazy risk-reward!
        this.triggerMinesInRadius(this.x - this.facing * 20, gy, 175, 1);
        if (absDx <= 155 && Math.abs(player.y - gy) <= 98) {
          const kDir = player.x >= this.x ? 1 : -1;
          player.receiveAttack(22, kDir, this.x, gy - 38, false, this, null, {
            knockSpeedX: 7.4,
            knockSpeedY: -3.5,
          });
        }
      } else if (nextT >= 76) {
        this.ventBlastFlash = 0;
        this.tankState = 'IDLE';
        this.tankCooldown = 86 + Math.random() * 34;
      }
      return;
    }

    // 2. ガラクタ砲撃 (3-color gimmick: YELLOW / RED / PURPLE + optional bait delay!)
    if (this.tankState === 'CANNON' || this.tankState === 'FOLLOWUP_SHOT') {
      const isFollowup = this.tankState === 'FOLLOWUP_SHOT';
      const fireAt = isFollowup ? 28 : this.cannonDelayFeint ? 72 : 42;
      const endAt = fireAt + 34;

      // Track turret angle gently toward player
      const desiredElev = clamp(Math.atan2((player.y - 16) - (gy - 108), Math.max(90, absDx)), -0.34, 0.08);
      this.cannonAimAngle = lerp(this.cannonAimAngle, desiredElev, Math.min(1, 0.14 * dt));

      // Bait glint at frame 24 on delayed shot (emerald/white steam spark — distinct from real ring!)
      if (!isFollowup && this.cannonDelayFeint && crossed(24) && !this.cannonFired) {
        const m = this.getMuzzleWorldPos();
        Effects.spawnParticles(m.x, m.y, '#7ef0ce', 6, 2.8, 1.4);
        this.cannonRecoil = 3.5;
        Sound.eyeFlash();
      }
      if (t === 0 || (!isFollowup && this.cannonDelayFeint && crossed(44))) {
        Sound.bossWarn(this.cannonTone !== 'YELLOW');
      }

      if (!this.cannonFired && nextT >= fireAt) {
        // Fairness arbiter: if Snail is about to slam on exact same beat, slip shot by a beat
        if (
          !isFollowup &&
          this.snailState === 'BRAINWASH' &&
          Math.abs(this.snailTimer - 62) < 12
        ) {
          this.tankTimer -= 2;
          return;
        }
        this.cannonFired = true;
        const m = this.getMuzzleWorldPos();
        const spd = this.cannonTone === 'PURPLE' ? 7.8 : this.cannonTone === 'RED' ? 6.6 : 6.9;
        // Aim slightly straight across player torso height
        const targetX = player.x;
        const targetY = clamp(player.y - 14, gy - 84, gy - 12);
        const dirAng = Math.atan2(targetY - m.y, targetX - m.x);
        this.shells.push({
          x: m.x,
          y: m.y,
          vx: Math.cos(dirAng) * spd,
          vy: Math.sin(dirAng) * spd * 0.65,
          tone: this.cannonTone,
          reflected: false,
          radius: this.cannonTone === 'PURPLE' ? 11 : 10,
          life: 0,
        });
        this.cannonRecoil = 10;
        this.cannonRecoilVel = 0;
        this.cannonSpringVel -= 0.08;
        this.antennaVel -= 0.25;
        this.vx -= this.facing * 1.1;
        const hex = TONE_HEX[this.cannonTone].mid;
        Effects.addShockwave(m.x, m.y, hex, 46, 3);
        Effects.spawnParticles(m.x, m.y, hex, 10, 3.8, 2.0);
        Sound.bossSlam();
      }

      if (nextT >= endAt) {
        this.tankState = 'IDLE';
        this.tankCooldown = isFollowup ? 115 : 88 + Math.random() * 44;
        this.cannonDelayFeint = false;
      }
      return;
    }

    // 3. ぶっとびブースト (Rear thermal charge -> runaway high-speed ram!)
    if (this.tankState === 'BOOST') {
      if (t === 0) Sound.bossWarn(true);
      if (nextT < 46) {
        this.boostCharge = nextT / 46;
        // Aim facing toward player at windup start
        if (nextT < 24 && absDx > 40) {
          this.facing = dx >= 0 ? 1 : -1;
        }
        this.vx = lerp(this.vx, -this.facing * 0.35, 0.2 * dt);
        if (Math.random() < 0.55) {
          const rearX = this.x - this.facing * 116;
          Effects.spawnParticles(rearX, gy - 68 + (Math.random() - 0.5) * 26, '#ff8833', 2, 2.2, 1.4);
        }
      } else if (nextT < 82) {
        this.boostCharge = 1.0;
        const dashSpd = 6.4;
        this.vx = this.facing * dashSpd;
        // Ram straight through mines on the road -> triggers explosive self-hit chain!
        this.triggerMinesInRadius(this.x + this.facing * 24, gy, 88, 1);
        // Ram player (can dash/jump over!)
        if (absDx <= 112 && Math.abs(player.y - gy) <= 84) {
          player.receiveAttack(28, this.facing, this.x, gy - 42, false, this, null, {
            knockSpeedX: 8.2,
            knockSpeedY: -3.6,
          });
        }
        if (Math.random() < 0.7) {
          const rearX = this.x - this.facing * 124;
          Effects.spawnParticles(rearX, gy - 68, '#ffaa44', 3, 3.2, 2.2);
          Effects.spawnParticles(rearX, gy - 26, '#38f0b8', 2, 2.4, 1.8);
        }
        // Hit arena boundary -> spark halt
        if ((this.facing === 1 && this.x >= WW() - 180) || (this.facing === -1 && this.x <= 180)) {
          this.tankTimer = 82;
          Sound.bossSlam();
          Effects.addShockwave(this.x + this.facing * 90, gy - 48, '#ff8833', 80, 3);
        }
      } else if (nextT < 108) {
        this.boostCharge = Math.max(0, 1 - (nextT - 82) / 26);
        this.vx = lerp(this.vx, 0, Math.min(1, 0.14 * dt));
      } else {
        this.boostCharge = 0;
        this.tankState = 'IDLE';
        this.tankCooldown = 104 + Math.random() * 44;
      }
      return;
    }

    // 4. 3連小型ミサイル (Hatch opens -> launch 3 rockets skyward -> staggered drop!)
    if (this.tankState === 'MISSILES') {
      this.hatchOpen = nextT < 56 ? lerp(this.hatchOpen, 1, 0.18 * dt) : lerp(this.hatchOpen, 0, 0.12 * dt);
      if (t === 0) Sound.bossWarn(false);
      const launchMarks = [18, 28, 38];
      const offsets = [-82, 0, 88];
      for (let idx = 0; idx < launchMarks.length; idx++) {
        if (crossed(launchMarks[idx])) {
          const targetX = clamp(player.x + offsets[idx] + (Math.random() - 0.5) * 28, 60, WW() - 60);
          this.missiles.push({
            x: this.corePos!.x - this.facing * 12,
            y: this.corePos!.y - 26,
            vx: (Math.random() - 0.5) * 1.4,
            vy: -7.5 - Math.random() * 1.2,
            targetX,
            phase: 'RISE',
            timer: 46 + idx * 24,
          });
          Sound.dash();
          Effects.spawnParticles(this.corePos!.x, this.corePos!.y - 32, '#ffe066', 6, 2.2, 1.5);
        }
      }
      if (nextT >= 76) {
        this.tankState = 'IDLE';
        this.tankCooldown = 108 + Math.random() * 44;
      }
      return;
    }

    // 5. スモークボム (Thick concealing smoke around body — read telegraphs ONLY!)
    if (this.tankState === 'SMOKE') {
      if (crossed(10)) {
        Sound.dash();
        this.smokeActiveTimer = 290;
        this.spawnSmokeBurst(18, true);
        Effects.addShockwave(this.x, gy - 26, '#7ef0ce', 120, 3);
      }
      if (nextT >= 34) {
        this.tankState = 'IDLE';
        this.tankCooldown = 68 + Math.random() * 30;
      }
    }
  },

  updateSnailAI(dt: number, player: PlayerInterface) {
    const gy = GY();
    const dx = player.x - this.x;
    const absDx = Math.abs(dx);
    const t = this.snailTimer;

    if (this.state === 'STAGGER' || this.state === 'DEAD') return;

    if (this.snailState === 'IDLE') {
      this.snailCooldown -= dt;
      this.tankRetract = lerp(this.tankRetract, 0, Math.min(1, 0.12 * dt));
      this.headRearAngle = lerp(this.headRearAngle, 0, Math.min(1, 0.12 * dt));
      this.headReachOffset = lerp(this.headReachOffset, 0, Math.min(1, 0.12 * dt));
      if (this.snailCooldown > 0) return;

      // Avoid launching a huge snail attack mid-Boost ram
      if (this.tankState === 'BOOST') {
        this.snailCooldown = 28;
        return;
      }

      const hpRatio = this.hp / this.maxHp;
      const canRetreat = hpRatio < 0.88 && this.shellRetreatCooldown <= 0;
      const canHeadbutt = this.headbuttCooldown <= 0 && absDx < 380;

      const r = Math.random();
      if (canRetreat && r < 0.28) {
        this.snailState = 'SHELL_RETREAT';
        this.healTickTimer = 0;
        this.snailTimer = 0;
        Sound.slimeSquish();
      } else if (canHeadbutt && r < 0.62) {
        this.snailState = 'HEADBUTT';
        this.headbuttHitDone = false;
        this.headbuttWaveDone = false;
        this.headbuttFollowupDone = false;
        this.snailTimer = 0;
        // Interrupt idle tank so it pairs cleanly into follow-up cannon shot
        if (this.tankState !== 'MISSILES' && this.tankState !== 'SMOKE') {
          this.tankState = 'IDLE';
          this.tankCooldown = 999;
        }
        Sound.bossWarn(true);
      } else {
        this.snailState = 'BRAINWASH';
        this.brainwashFired = false;
        this.snailTimer = 0;
        Sound.eyeFlash();
      }
      return;
    }

    this.snailTimer += dt;

    // 1. 殻籠り (Retreats inside tank & heals HP over time; cracked by Mine OR Heavy Strike!)
    if (this.snailState === 'SHELL_RETREAT') {
      this.tankRetract = lerp(this.tankRetract, 1, Math.min(1, 0.08 * dt));
      this.vx = lerp(this.vx, 0, Math.min(1, 0.12 * dt));
      this.healTickTimer += dt;
      if (this.healTickTimer >= 34 && this.hp < this.maxHp) {
        this.healTickTimer = 0;
        const healAmt = 115;
        this.hp = Math.min(this.maxHp, this.hp + healAmt);
        this.delayedHp = Math.max(this.delayedHp, this.hp);
        Effects.spawnParticles(this.corePos!.x, this.corePos!.y, '#38f0b8', 7, 2.2, 1.8, -0.04);
        Effects.spawnFloatingText(this.corePos!.x, this.corePos!.y - 24, `+${healAmt}`, '#66ffbb', 16);
        Sound.magicCast();
      }
      if (t >= 340) {
        this.snailState = 'IDLE';
        this.shellRetreatCooldown = 480;
        this.snailCooldown = 140;
      }
      return;
    }

    // 2. 洗脳でん波 (Glowing tentacles emit RED psychic wave -> reverses Left/Right for ~5s!)
    if (this.snailState === 'BRAINWASH') {
      this.vx = lerp(this.vx, 0, Math.min(1, 0.1 * dt));
      if (t < 58) {
        // Dramatic swelling charge on eyeless glowing tentacles
        this.headRearAngle = lerp(this.headRearAngle, -0.22, Math.min(1, 0.08 * dt));
        if (Math.random() < 0.35) {
          Effects.spawnParticles(this.headPos!.x, this.headPos!.y - 36, '#ff44aa', 1, 2.0, 1.4);
        }
      } else if (!this.brainwashFired && t >= 58) {
        this.brainwashFired = true;
        this.headRearAngle = 0.14;
        this.headReachOffset = 10;
        this.waves.push({
          x: this.headPos!.x + this.facing * 18,
          y: gy - 34,
          vx: this.facing * 5.2,
          life: 0,
          maxLife: 150,
          hitPlayer: false,
          kind: 'BRAINWASH',
          r: 22,
        });
        Sound.bossWarn(true);
        Effects.addShockwave(this.headPos!.x, this.headPos!.y - 26, '#ff44aa', 62, 3);
      } else if (t >= 86) {
        this.snailState = 'IDLE';
        this.snailCooldown = 155 + Math.random() * 55;
      }
      return;
    }

    // 3. 天変地異ヘッドバット (Slow suction windup -> monstrous headbutt -> omni shockwave -> cannon follow-up -> falling rubble!)
    if (this.snailState === 'HEADBUTT') {
      if (t < 82) {
        // Agonizingly slow rear-up WITH strong player suction pull!
        const p = t / 82;
        this.headRearAngle = lerp(this.headRearAngle, -0.52, Math.min(1, 0.05 * dt));
        this.headReachOffset = lerp(this.headReachOffset, -14, Math.min(1, 0.06 * dt));
        this.vx = lerp(this.vx, -this.facing * 0.25, Math.min(1, 0.1 * dt));
        if (player.applyExternalForce && absDx > 90 && absDx < 480) {
          const pullDir = this.x > player.x ? 1 : -1;
          player.applyExternalForce(pullDir * (0.9 + p * 1.45) * dt, 0);
        }
        if (Math.random() < 0.48) {
          const sDir = Math.random() < 0.5 ? -1 : 1;
          Effects.spawnParticles(
            this.x + sDir * (140 + Math.random() * 140),
            gy - 12 - Math.random() * 34,
            '#38f0b8',
            1,
            -sDir * 2.2,
            1.4
          );
        }
      } else if (t < 96) {
        // Monstrous forward surge headbutt!
        this.headRearAngle = lerp(this.headRearAngle, 0.36, Math.min(1, 0.35 * dt));
        this.headReachOffset = lerp(this.headReachOffset, 24, Math.min(1, 0.35 * dt));
        this.vx = this.facing * 4.4;
        if (!this.headbuttHitDone && t >= 87) {
          this.headbuttHitDone = true;
          Sound.bossSlam();
          Sound.bossRoar();
          Effects.triggerHitStop(7, 8);
          Effects.triggerImpactFrame(1);
          const impactX = this.x + this.facing * 148;
          Effects.addShockwave(impactX, gy - 16, '#ff4433', 140, 5);
          Effects.spawnHeavyImpact(impactX, gy - 18, this.facing, '#38f0b8');
          // Direct headbutt impact -> heavy knockback
          if (Math.abs(player.x - impactX) <= 102 && Math.abs(player.y - gy) <= 78) {
            player.receiveAttack(34, this.facing, impactX, gy - 26, false, this, null, {
              knockSpeedX: 9.0,
              knockSpeedY: -4.2,
            });
          }
          // Omnidirectional shockwaves & mine detonation!
          if (!this.headbuttWaveDone) {
            this.headbuttWaveDone = true;
            this.triggerMinesInRadius(impactX, gy, 145, 1);
            this.waves.push(
              {
                x: impactX,
                y: gy - 12,
                vx: -5.4,
                life: 0,
                maxLife: 130,
                hitPlayer: false,
                kind: 'SHOCKWAVE',
                r: 18,
              },
              {
                x: impactX,
                y: gy - 12,
                vx: 5.4,
                life: 0,
                maxLife: 130,
                hitPlayer: false,
                kind: 'SHOCKWAVE',
                r: 18,
              }
            );
            // Spawn 4 falling ruin rubble rocks across the arena!
            for (let k = 0; k < 4; k++) {
              const rx = clamp(player.x + (k - 1.5) * 125 + (Math.random() - 0.5) * 40, 65, WW() - 65);
              this.rubble.push({
                x: rx,
                y: -30 - k * 34,
                vy: 0,
                targetX: rx,
                warnTimer: 32 + k * 14,
                size: 16 + Math.floor(Math.random() * 10),
                rot: Math.random() * Math.PI,
              });
            }
          }
        }
      } else {
        // Recover upright seamlessly (NO goofy stuck-in-ground opening!) and trigger tank follow-up cannon!
        this.vx = lerp(this.vx, 0, Math.min(1, 0.16 * dt));
        this.headRearAngle = lerp(this.headRearAngle, 0, Math.min(1, 0.12 * dt));
        this.headReachOffset = lerp(this.headReachOffset, 0, Math.min(1, 0.12 * dt));
        if (!this.headbuttFollowupDone && t >= 104) {
          this.headbuttFollowupDone = true;
          this.tankState = 'FOLLOWUP_SHOT';
          this.tankTimer = 0;
          this.cannonTone = Math.random() < 0.55 ? 'YELLOW' : 'PURPLE';
          this.cannonFired = false;
          this.cannonDelayFeint = false;
        }
        if (t >= 130) {
          this.snailState = 'IDLE';
          this.headbuttCooldown = 430;
          this.snailCooldown = 160 + Math.random() * 50;
          if (this.tankCooldown > 200) this.tankCooldown = 115;
        }
      }
    }
  },

  updateCombatEntities(dt: number, player: PlayerInterface) {
    const gy = GY();

    // 1. Landmines (arm, blink, staggered chain fuse, auto-expire)
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.blinkPhase += 0.18 * dt;
      m.life += dt;
      if (m.armedTimer > 0) m.armedTimer = Math.max(0, m.armedTimer - dt);

      if (m.fuseTimer >= 0) {
        m.fuseTimer -= dt;
        if (m.fuseTimer <= 0) {
          this.mines.splice(i, 1);
          this.detonateMine(m, player);
        }
        continue;
      }

      if (m.life >= m.maxLife) {
        Effects.spawnParticles(m.x, gy - 6, '#3ee8a8', 4, 1.4, 1.0);
        this.mines.splice(i, 1);
      }
    }

    // 2. Cannon Shells (YELLOW parry-reflects straight back, RED/PURPLE detonate mines!)
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life += dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;

      // Any cannon shell touching a live landmine detonates it!
      if (sh.y >= gy - 44) {
        this.triggerMinesInRadius(sh.x, gy, 42, 1);
      }

      // Reflected YELLOW shell smashing straight back into Gar Scheltzer!
      if (sh.reflected && !sh.hitBoss) {
        const distCore = Math.hypot(sh.x - this.corePos!.x, sh.y - (this.corePos!.y + 8));
        if (distCore <= 68 || (Math.abs(sh.x - this.x) <= 58 && sh.y >= gy - 120)) {
          sh.hitBoss = true;
          this.shells.splice(i, 1);
          this.cannonRecoil = 9;
          this.antennaVel += 0.45;
          Effects.triggerHitStop(7, 6);
          Effects.triggerImpactFrame(1);
          Effects.addShockwave(sh.x, sh.y, '#ffe055', 96, 4);
          Effects.spawnHeavyImpact(sh.x, sh.y, Math.sign(sh.vx) || 1, '#ffe055');
          if (this.snailState === 'SHELL_RETREAT') {
            this.crackShellRetreat('跳弾', player);
          } else {
            this.applyGimmickDamage(290, 42, sh.x, sh.y, '跳弾 290!!', '#ffe055', 24);
          }
          continue;
        }
      }

      // Unreflected shell hitting player
      if (!sh.reflected) {
        const pDist = Math.hypot(sh.x - player.x, sh.y - (player.y - 12));
        if (pDist <= sh.radius + 14) {
          const canParry = sh.tone === 'YELLOW';
          const kDir = sh.vx >= 0 ? 1 : -1;
          const prevHp = player.hp;
          const prevInv = player.invulnTimer;
          player.receiveAttack(
            sh.tone === 'PURPLE' ? 28 : sh.tone === 'RED' ? 26 : 22,
            kDir,
            sh.x,
            sh.y,
            canParry,
            this,
            canParry
              ? () => {
                  // Reflect straight back toward Gar Scheltzer's turret core!
                  sh.reflected = true;
                  const ang = Math.atan2(this.corePos!.y + 6 - sh.y, this.corePos!.x - sh.x);
                  sh.vx = Math.cos(ang) * 9.8;
                  sh.vy = Math.sin(ang) * 9.8;
                  sh.life = 0;
                  Effects.addShockwave(sh.x, sh.y, '#ffe055', 56, 3);
                  Effects.spawnFloatingText(sh.x, sh.y - 20, '跳弾!!', '#ffe055', 20);
                }
              : null,
            sh.tone === 'PURPLE'
              ? { purpleGuardBreak: true, stunFrames: 42, knockSpeedX: 6.2, knockSpeedY: -2.8 }
              : sh.tone === 'RED'
                ? { knockSpeedX: 6.0, knockSpeedY: -2.8 }
                : undefined
          );
          if (sh.reflected) continue;
          // Remove shell if hit, guarded, or unparryable (dodge i-frames let it fly past cleanly)
          const blocked = prevInv <= 0 && (player.state === 'GUARD' || player.state === 'PARRY');
          if (player.hp < prevHp || blocked || player.state === 'GUARD_BREAK' || (prevInv <= 0 && !canParry)) {
            Effects.addShockwave(sh.x, sh.y, TONE_HEX[sh.tone].mid, 60, 3);
            this.shells.splice(i, 1);
            continue;
          }
        }
      }

      // Ground impact or out-of-bounds
      if (sh.y >= gy - 6 || sh.x < -80 || sh.x > WW() + 80 || sh.life > 240) {
        if (sh.y >= gy - 6) {
          Effects.addShockwave(sh.x, gy - 6, TONE_HEX[sh.tone].mid, sh.tone === 'RED' ? 76 : 48, 3);
          this.triggerMinesInRadius(sh.x, gy, sh.tone === 'RED' ? 88 : 54, 1);
          Sound.bossStep();
        }
        this.shells.splice(i, 1);
      }
    }

    // 3. 3連小型ミサイル
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const ms = this.missiles[i];
      if (ms.phase === 'RISE') {
        ms.x += ms.vx * dt;
        ms.y += ms.vy * dt;
        if (Math.random() < 0.7) {
          Effects.spawnParticles(ms.x, ms.y + 6, '#ffaa44', 1, 1.2, 1.2);
        }
        if (ms.y < -55) {
          ms.phase = 'WAIT';
          ms.x = ms.targetX;
        }
      } else if (ms.phase === 'WAIT') {
        ms.timer -= dt;
        if (ms.timer <= 0) {
          ms.phase = 'FALL';
          ms.y = -40;
          ms.vy = 8.4;
        }
      } else {
        ms.y += ms.vy * dt;
        ms.vy += 0.3 * dt;
        if (ms.y >= gy - 6) {
          Sound.bossSlam();
          Effects.addShockwave(ms.targetX, gy - 8, '#ff6633', 72, 4);
          Effects.spawnHeavyImpact(ms.targetX, gy - 8, 1, '#ffaa33');
          this.triggerMinesInRadius(ms.targetX, gy, 76, 1);
          if (Math.abs(player.x - ms.targetX) <= 44 && Math.abs(player.y - gy) <= 68) {
            player.receiveAttack(24, player.x >= ms.targetX ? 1 : -1, ms.targetX, gy - 14, false, this, null, {
              knockSpeedX: 4.8,
              knockSpeedY: -3.2,
            });
          }
          this.missiles.splice(i, 1);
        }
      }
    }

    // 4. Falling Ruin Rubble (from 天変地異ヘッドバット)
    for (let i = this.rubble.length - 1; i >= 0; i--) {
      const rb = this.rubble[i];
      if (rb.warnTimer > 0) {
        rb.warnTimer -= dt;
        continue;
      }
      rb.vy += 0.42 * dt;
      rb.y += rb.vy * dt;
      rb.rot += 0.08 * dt;
      if (rb.y >= gy - rb.size * 0.5) {
        Sound.bossStep();
        Effects.spawnParticles(rb.targetX, gy - 4, '#6a7a74', 8, 3.2, 2.2, 0.14);
        this.triggerMinesInRadius(rb.targetX, gy, 56, 1);
        if (Math.abs(player.x - rb.targetX) <= rb.size + 14 && Math.abs(player.y - gy) <= 48) {
          player.receiveAttack(18, player.x >= rb.targetX ? 1 : -1, rb.targetX, gy - 12, false, this, null, {
            knockSpeedX: 4.0,
            knockSpeedY: -2.4,
          });
        }
        this.rubble.splice(i, 1);
      }
    }

    // 5. Psychic Brainwash Wave & Headbutt Shockwaves
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wv = this.waves[i];
      wv.life += dt;
      wv.x += wv.vx * dt;
      if (wv.kind === 'SHOCKWAVE') {
        this.triggerMinesInRadius(wv.x, gy, 32, 1);
      }
      if (!wv.hitPlayer) {
        const hitX = Math.abs(player.x - wv.x) <= wv.r + 12;
        const hitY =
          wv.kind === 'BRAINWASH'
            ? player.y >= gy - 68 && player.y <= gy + 8
            : player.y >= gy - 42 && player.y <= gy + 8;
        if (hitX && hitY) {
          const prevInv = player.invulnTimer;
          const kDir = wv.vx >= 0 ? 1 : -1;
          if (wv.kind === 'BRAINWASH') {
            player.receiveAttack(12, kDir, wv.x, wv.y, false, this, null, {
              noKnockback: true,
            });
            // Apply ~5 seconds Left/Right reversal if not dodged with i-frames!
            if (prevInv <= 0) {
              player.reverseTimer = 300;
              Effects.spawnFloatingText(player.x, player.y - 34, '洗脳・左右反転!!', '#ff55cc', 20);
              Sound.magicCast();
              wv.hitPlayer = true;
            }
          } else {
            player.receiveAttack(22, kDir, wv.x, wv.y, false, this, null, {
              knockSpeedX: 6.8,
              knockSpeedY: -3.2,
            });
            if (prevInv <= 0) wv.hitPlayer = true;
          }
        }
      }
      if (wv.life >= wv.maxLife || wv.x < -80 || wv.x > WW() + 80) {
        this.waves.splice(i, 1);
      }
    }
  },

  update(dt: number, player: PlayerInterface) {
    this.initSprites();
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.turnCooldown > 0) this.turnCooldown = Math.max(0, this.turnCooldown - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 18 * dt);
    if (this.smokeActiveTimer > 0) this.smokeActiveTimer = Math.max(0, this.smokeActiveTimer - dt);
    if (this.recentMineHitTimer > 0) this.recentMineHitTimer = Math.max(0, this.recentMineHitTimer - dt);
    if (this.shellRetreatCooldown > 0) this.shellRetreatCooldown = Math.max(0, this.shellRetreatCooldown - dt);
    if (this.headbuttCooldown > 0) this.headbuttCooldown = Math.max(0, this.headbuttCooldown - dt);

    const gy = GY();

    // Death sequence
    if (this.state === 'DEAD') {
      this.stateTimer = (this.stateTimer ?? 0) + dt;
      this.deathSmokeTimer += dt;
      this.vx = lerp(this.vx, 0, Math.min(1, 0.1 * dt));
      if (this.deathSmokeTimer >= 12) {
        this.deathSmokeTimer = 0;
        const rx = this.x + (Math.random() - 0.5) * 180;
        const ry = gy - 20 - Math.random() * 90;
        Effects.spawnHeavyImpact(rx, ry, 1, '#ff8833');
        Effects.addShockwave(rx, ry, '#3ee8a8', 65, 3);
        Sound.bossStep();
      }
      this.updateVisuals(dt);
      return;
    }

    // Stagger state (Fatal strike window earned via posture break!)
    if (this.state === 'STAGGER') {
      this.staggerTimer += dt;
      this.vx = lerp(this.vx, 0, Math.min(1, 0.15 * dt));
      this.tankRetract = lerp(this.tankRetract, 0, Math.min(1, 0.1 * dt));
      this.headRearAngle = lerp(this.headRearAngle, 0.12, Math.min(1, 0.1 * dt));
      if (this.staggerTimer >= 150) {
        this.state = 'IDLE';
        this.staggerTimer = 0;
        this.fatalTaken = false;
      }
      this.corePos!.x = this.x + this.facing * (-34 + this.shellShiftX);
      this.corePos!.y = gy - 86 + this.bodyBounce + this.shellHeaveY;
      this.headPos!.x = this.x + this.facing * 134;
      this.headPos!.y = gy - 25;
      this.updateCombatEntities(dt, player);
      this.updateVisuals(dt);
      return;
    }

    this.updatePosture!(dt);

    const dx = player.x - this.x;
    const absDx = Math.abs(dx);

    // Facing turn (suppressed during Boost ram / Headbutt / Shell Retreat)
    if (
      this.turnCooldown <= 0 &&
      absDx > 105 &&
      this.tankState !== 'BOOST' &&
      this.snailState !== 'HEADBUTT' &&
      this.snailState !== 'SHELL_RETREAT'
    ) {
      const desiredDir = dx >= 0 ? 1 : -1;
      if (desiredDir !== this.facing) {
        this.facing = desiredDir;
        this.turnCooldown = 78;
        this.cannonSpringVel += 0.02;
        this.antennaVel -= 0.14;
      }
    }

    // Slow snail locomotion (when not overridden by Boost, Headbutt, or Shell Retreat)
    const freeMove =
      this.tankState !== 'BOOST' &&
      this.snailState !== 'HEADBUTT' &&
      this.snailState !== 'SHELL_RETREAT' &&
      this.snailState !== 'BRAINWASH';

    if (freeMove) {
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
      const crawlStride = 0.78 + 0.36 * (0.5 + 0.5 * Math.sin(this.crawlPhase + 0.25));
      if (this.moveMode === 'ADVANCE' && absDx > 142) {
        targetVx = this.facing * 0.46 * crawlStride;
      } else if (this.moveMode === 'RETREAT') {
        targetVx = -this.facing * 0.28 * crawlStride;
      }
      this.vx = lerp(this.vx, targetVx, Math.min(1, 0.07 * dt));
    }

    const prevVx = this.vx;
    const prevX = this.x;
    this.x = clamp(this.x + this.vx * dt, 175, WW() - 175);
    const movedDx = this.x - prevX;
    const isMoving = Math.abs(movedDx) > 0.02;
    this.state = isMoving ? 'MOVE' : 'IDLE';

    // Run independent Tank & Snail AIs!
    this.updateTankAI(dt, player);
    this.updateSnailAI(dt, player);

    // Passive landmine dropping behind tail while crawling!
    if (isMoving && freeMove) {
      this.mineSpawnTimer -= dt;
      if (this.mineSpawnTimer <= 0) {
        this.mineSpawnTimer = 145 + Math.random() * 90;
        if (Math.random() < 0.78) {
          this.spawnMine(this.x - this.facing * 144);
        }
      }
    }

    // Drive wheel rotation, tread scrolling, peristaltic crawl wave strictly from actual travel
    const speedRatio = clamp(Math.abs(this.vx) / 0.46, 0, 1);
    this.crawlSpeed = lerp(this.crawlSpeed, isMoving ? speedRatio : 0, Math.min(1, 0.12 * dt));
    this.crawlAmp = lerp(
      this.crawlAmp,
      isMoving && freeMove ? clamp(speedRatio * 1.15, 0.35, 1) : 0,
      Math.min(1, (isMoving ? 0.09 : 0.08) * dt)
    );
    if (isMoving) {
      this.crawlPhase += (movedDx * this.facing / 0.46) * 0.045;
    }
    this.treadPhase += movedDx * this.facing * 0.16;

    // Coupled heavy tank motion riding the undulating mid-back of the snail body
    const midSample = sampleSnailDeform(0.32, this.crawlPhase, this.crawlAmp, this.breathPhase);
    const rearSample = sampleSnailDeform(0.18, this.crawlPhase, this.crawlAmp, this.breathPhase);
    const frontSample = sampleSnailDeform(0.50, this.crawlPhase, this.crawlAmp, this.breathPhase);
    this.shellShiftX = lerp(this.shellShiftX, midSample.dx * 0.72, Math.min(1, 0.12 * dt));
    this.shellHeaveY = lerp(this.shellHeaveY, midSample.dy * 0.65, Math.min(1, 0.14 * dt));
    const slopeTilt = Math.atan2(frontSample.dy - rearSample.dy, 102) * 0.55;
    this.shellRoll = lerp(
      this.shellRoll,
      slopeTilt + Math.cos(this.crawlPhase) * 0.011 * this.crawlAmp,
      Math.min(1, 0.1 * dt)
    );

    const targetBounce = isMoving
      ? Math.sin(this.crawlPhase * 2 - 0.6) * 0.75 * speedRatio
      : Math.sin(this.breathPhase) * 0.65;
    this.bodyBounce = lerp(this.bodyBounce, targetBounce, Math.min(1, 0.18 * dt));

    const boostTilt = this.tankState === 'BOOST' ? -0.045 * this.boostCharge : 0;
    const targetPitch =
      -this.vx * this.facing * 0.018 +
      this.shellRoll +
      boostTilt +
      (isMoving
        ? Math.cos(this.crawlPhase - 0.5) * 0.008
        : Math.sin(this.breathPhase * 0.7) * 0.005);
    const prevPitch = this.bodyPitch;
    this.bodyPitch = lerp(this.bodyPitch, targetPitch, Math.min(1, 0.1 * dt));

    // Main cannon independent suspension & aiming during Cannon attacks
    const pitchImpulse = (this.bodyPitch - prevPitch) * 0.75;
    const aimingCannon = this.tankState === 'CANNON' || this.tankState === 'FOLLOWUP_SHOT';
    const restCannon = aimingCannon
      ? this.cannonAimAngle
      : -0.21 +
        (isMoving
          ? Math.sin(this.crawlPhase - 0.8) * 0.018 * speedRatio
          : Math.sin(this.breathPhase * 0.8) * 0.008);
    const springForce =
      (restCannon - this.cannonAngle) * (aimingCannon ? 0.18 : 0.08) -
      this.cannonSpringVel * 0.24 -
      pitchImpulse;
    this.cannonSpringVel += springForce * dt;
    this.cannonAngle = clamp(this.cannonAngle + this.cannonSpringVel * dt, -0.4, 0.12);

    this.cannonRecoilVel += (-this.cannonRecoil * 0.16 - this.cannonRecoilVel * 0.28) * dt;
    this.cannonRecoil = clamp(this.cannonRecoil + this.cannonRecoilVel * dt, 0, 12);

    // Whip antenna spring sway with acceleration & wind
    const accelKick = (this.vx - prevVx) * this.facing * -0.55;
    const antRest = -0.04 + Math.sin(this.breathPhase * 1.4) * 0.045;
    this.antennaVel += ((antRest - this.antennaAngle) * 0.11 - this.antennaVel * 0.18 + accelKick) * dt;
    this.antennaAngle = clamp(this.antennaAngle + this.antennaVel * dt, -0.62, 0.52);

    // Subtle directional lean of the eyeless glowing upper tentacles
    const eyeBaseX = this.x + this.facing * 134;
    const eyeBaseY = gy - 32;
    const targetLookDy = player.y - 16 - eyeBaseY;
    const targetLookDx = Math.max(54, Math.abs(player.x - eyeBaseX));
    const targetStalkAngle = clamp(Math.atan2(targetLookDy, targetLookDx) * 0.22, -0.2, 0.14);
    this.stalkLookAngle = lerp(this.stalkLookAngle, targetStalkAngle, Math.min(1, 0.08 * dt));

    // Exhaust smoke puffs from twin rear smokestacks
    this.puffTimer += dt;
    const puffInterval = this.tankState === 'BOOST' ? 4 : isMoving ? 15 : 24;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pipe =
        Math.random() < 0.55 ? { ox: rearDir * 121, oy: -106 } : { ox: rearDir * 112, oy: -115 };
      this.exhaustPuffs.push({
        x: this.x + pipe.ox + this.facing * this.shellShiftX,
        y: gy + pipe.oy + this.bodyBounce + this.shellHeaveY,
        vx: rearDir * (this.tankState === 'BOOST' ? 1.8 : 0.44 + Math.random() * 0.28) - this.vx * 0.2,
        vy: -(0.7 + Math.random() * 0.42),
        size: isMoving ? 9 : 6,
        maxSize: isMoving ? 20 + Math.random() * 6 : 13 + Math.random() * 4,
        life: 0,
        maxLife: isMoving ? 54 + Math.random() * 20 : 44 + Math.random() * 18,
        tinted: this.snailState === 'SHELL_RETREAT' || Math.random() < 0.42,
        seed: Math.random() * 10,
      });
    }

    // Occasional thick smoke reinforcement while Smoke Bomb is active
    if (this.smokeActiveTimer > 60 && Math.random() < 0.07 * dt) {
      this.spawnSmokeBurst(1, false);
    }

    // Slime drops
    this.dropTimer += dt;
    if (this.dropTimer >= (isMoving ? 42 : 60)) {
      this.dropTimer = 0;
      const isFront = Math.random() < 0.65;
      this.slimeDrops.push({
        x:
          this.x +
          this.facing *
            ((isFront ? 24 + Math.random() * 8 : -(104 + Math.random() * 8)) + this.shellShiftX),
        y: gy + (isFront ? -40 : -28) + this.bodyBounce + this.shellHeaveY,
        vy: 0.18,
        len: 4 + Math.random() * 2,
      });
    }

    // Slime trail spawned at tail tip
    const tailDeform = sampleSnailDeform(4 / 320, this.crawlPhase, this.crawlAmp, this.breathPhase);
    const headDeform = sampleSnailDeform(286 / 320, this.crawlPhase, this.crawlAmp, this.breathPhase);
    this.trailTimer += dt;
    if (isMoving && freeMove && this.trailTimer >= 12) {
      this.trailTimer = 0;
      this.slimeTrail.push({
        x: this.x + this.facing * (-148 + tailDeform.dx + (Math.random() - 0.5) * 6),
        w: 14 + Math.random() * 10,
        life: 0,
        maxLife: 165,
        hasGlint: Math.random() < 0.55,
      });
    }

    this.corePos!.x = this.x + this.facing * (-34 + this.shellShiftX);
    this.corePos!.y = gy - 86 + this.bodyBounce + this.shellHeaveY;
    this.headPos!.x =
      this.x + this.facing * (134 + headDeform.dx + this.headReachOffset - this.tankRetract * 84);
    this.headPos!.y = gy - 25 + headDeform.dy * 0.65 + Math.sin(this.headRearAngle) * 34;

    this.updateCombatEntities(dt, player);
    this.updateVisuals(dt);
  },

  draw(ctx: CanvasRenderingContext2D) {
    this.initSprites();
    const sp = sprites!;
    const gy = GY();
    const dir = this.facing;
    const bounce = this.bodyBounce;
    const pitch = this.bodyPitch;

    // 1. Fading wet slime trail on road behind tail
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

    const bodyX = -152;
    const bodyY = -69;
    const bodyH = sp.snailBody.height;
    const bodyBottom = bodyY + bodyH;
    const crawlPhase = this.crawlPhase;
    const crawlAmp = this.crawlAmp;
    const breathPhase = this.breathPhase;
    const mapBodyPoint = (px: number, py: number) => {
      const s = sampleSnailDeform(px / 320, crawlPhase, crawlAmp, breathPhase);
      const destH = clamp(bodyH - s.dy, bodyH - 2, bodyH + 4);
      const scaleY = destH / bodyH;
      const mappedY = bodyBottom - (bodyH - py) * scaleY;
      return {
        x: bodyX + px + s.dx + this.headReachOffset * smoothstep(0.62, 0.9, px / 320),
        y: mappedY,
        sample: s,
      };
    };
    const tailTipLocalX = mapBodyPoint(4, 68).x;
    const throatLocalX = mapBodyPoint(270, 68).x;

    // 2. Grounded contact shadow
    const shLeft = dir === 1 ? this.x + tailTipLocalX : this.x - throatLocalX;
    const shWidth = Math.max(180, Math.round(throatLocalX - tailTipLocalX));
    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 16, 0.58)';
    ctx.fillRect(Math.round(shLeft), gy - 2, shWidth, 4);
    ctx.fillStyle = 'rgba(18, 92, 76, 0.28)';
    ctx.fillRect(Math.round(shLeft + 12), gy - 1, Math.max(150, shWidth - 24), 2);
    ctx.restore();

    // 3. Exhaust smoke clouds
    for (const p of this.exhaustPuffs) {
      drawPixelSmoke(ctx, p);
    }

    // 3b. Active landmines (body drawn beneath boss/smoke; bright blink drawn again on top layer!)
    for (const m of this.mines) {
      const mx = Math.round(m.x);
      ctx.save();
      ctx.fillStyle = '#0c0c14';
      ctx.fillRect(mx - 10, gy - 7, 20, 7);
      ctx.fillStyle = '#363c48';
      ctx.fillRect(mx - 8, gy - 6, 16, 5);
      ctx.fillStyle = '#7a2b18';
      ctx.fillRect(mx - 6, gy - 5, 12, 2);
      ctx.fillStyle = m.fuseTimer >= 0 ? '#ffe055' : m.armedTimer > 0 ? '#3ee8a8' : '#ff4433';
      ctx.fillRect(mx - 3, gy - 9, 6, 3);
      ctx.restore();
    }

    // Body local transform: +X is forward, y=0 is GROUND
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(this.x), Math.round(gy));
    ctx.scale(dir, 1);

    // 4. SNAIL BODY (slides smoothly back inside tank during 殻籠り, rears up during ヘッドバット!)
    const retractShift = -this.tankRetract * 62;
    const retractAlpha = clamp(1 - this.tankRetract * 0.85, 0.12, 1);
    const nearBrowY = mapBodyPoint(269, 28).y;

    const drawPixelTentacle = (
      x0: number,
      y0: number,
      cpx: number,
      cpy: number,
      x1: number,
      y1: number,
      rStart: number,
      rEnd: number,
      isFar: boolean,
      isMouthFeeler = false
    ) => {
      const steps = Math.max(18, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4));
      const spine: Array<{ x: number; y: number; nx: number; ny: number; r: number; t: number }> = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const inv = 1 - t;
        const x = inv * inv * x0 + 2 * inv * t * cpx + t * t * x1;
        const y = inv * inv * y0 + 2 * inv * t * cpy + t * t * y1;
        const dx = 2 * inv * (cpx - x0) + 2 * t * (x1 - cpx);
        const dy = 2 * inv * (cpy - y0) + 2 * t * (y1 - cpy);
        const dlen = Math.hypot(dx, dy) || 1;
        const flare =
          !isFar && t < 0.28 ? Math.pow(1 - t / 0.28, 2.0) * (isMouthFeeler ? 0.9 : 2.8) : 0;
        spine.push({
          x,
          y,
          nx: -dy / dlen,
          ny: dx / dlen,
          r: lerp(rStart, rEnd, t) + flare,
          t,
        });
      }

      const makeBand = (leftOff: number, rightOff: number, minT = 0): Array<[number, number]> => {
        const left: Array<[number, number]> = [];
        const right: Array<[number, number]> = [];
        for (const p of spine) {
          if (p.t < minT) continue;
          const lw = p.r * leftOff;
          const rw = p.r * rightOff;
          left.push([p.x - p.nx * lw, p.y - p.ny * lw]);
          right.push([p.x + p.nx * rw, p.y + p.ny * rw]);
        }
        return left.concat(right.reverse());
      };

      const fillBand = (pts: Array<[number, number]>, color: string, maxYClip = Infinity) => {
        if (pts.length < 3) return;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const [, py] of pts) {
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
        minY = Math.floor(minY);
        maxY = Math.min(Math.ceil(maxY), Math.floor(maxYClip));
        ctx.fillStyle = color;
        for (let y = minY; y <= maxY; y++) {
          const py = y + 0.5;
          const xs: number[] = [];
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [x1p, y1p] = pts[i];
            const [x2p, y2p] = pts[j];
            if ((y1p <= py && y2p > py) || (y2p <= py && y1p > py)) {
              xs.push(x1p + ((py - y1p) * (x2p - x1p)) / (y2p - y1p));
            }
          }
          xs.sort((a, b) => a - b);
          for (let k = 0; k + 1 < xs.length; k += 2) {
            const xa = Math.round(xs[k]);
            const xb = Math.round(xs[k + 1]);
            if (xb >= xa) ctx.fillRect(xa, y, xb - xa + 1, 1);
          }
        }
      };

      const outlineMaxY = !isFar && !isMouthFeeler ? nearBrowY : Infinity;
      const outlineMinT = isFar ? 0 : isMouthFeeler ? 0.24 : 0;

      const leftOut: Array<[number, number]> = [];
      const rightOut: Array<[number, number]> = [];
      for (const p of spine) {
        if (p.t < outlineMinT) continue;
        const w = p.r + 1.0;
        leftOut.push([p.x - p.nx * w, p.y - p.ny * w]);
        rightOut.push([p.x + p.nx * w, p.y + p.ny * w]);
      }
      fillBand(leftOut.concat(rightOut.reverse()), PAL.outlineSlime, outlineMaxY);
      if (isMouthFeeler) {
        const end = spine[spine.length - 1];
        const or = Math.round(end.r + 1);
        ctx.fillStyle = PAL.outlineSlime;
        ctx.fillRect(Math.round(end.x - or), Math.round(end.y - or + 1), or * 2, or * 2 - 1);
      }

      if (isFar) {
        fillBand(makeBand(1.0, 1.0), PAL.slimeDark);
        fillBand(makeBand(1.0, 0.35), PAL.slimeMid);
        fillBand(makeBand(1.0, -0.35, 0.08), PAL.slimeLight);
      } else if (isMouthFeeler) {
        fillBand(makeBand(1.0, 1.0, 0.22), PAL.slimeDark);
        fillBand(makeBand(1.0, 0.25), PAL.slimeMid);
        fillBand(makeBand(1.0, -0.35, 0.38), PAL.slimeLight);
      } else {
        fillBand(makeBand(1.0, 1.0, 0.14), PAL.slimeDark, nearBrowY);
        fillBand(makeBand(1.0, 0.45), PAL.slimeLight);
        fillBand(makeBand(1.0, -0.15, 0.12), PAL.slimeHi);
      }
    };

    const isBrainwashCharging = this.snailState === 'BRAINWASH' && this.snailTimer < 60;
    const drawSensorStalk = (
      baseX: number,
      baseY: number,
      len: number,
      baseAng: number,
      phaseOffset: number,
      isFar: boolean
    ) => {
      const wave = Math.sin(this.stalkWavePhase * 0.72 + phaseOffset) * 0.04;
      const crawlNod = Math.cos(this.crawlPhase + 0.85 + phaseOffset * 0.35) * 0.035 * this.crawlAmp;
      const ang = baseAng + this.stalkLookAngle * 0.4 + wave + crawlNod + this.headRearAngle * 0.55;
      const rootOffset = isFar ? 2 : 4.5;
      const rootX = baseX - Math.cos(ang) * rootOffset;
      const rootY = baseY - Math.sin(ang) * rootOffset;
      const midX = baseX + Math.cos(ang - 0.04) * (len * 0.52);
      const midY = baseY + Math.sin(ang - 0.04) * (len * 0.52);
      const tipX = baseX + Math.cos(ang) * len;
      const tipY = baseY + Math.sin(ang) * len;

      drawPixelTentacle(
        rootX,
        rootY,
        midX,
        midY,
        tipX,
        tipY,
        isFar ? 2.1 : 2.5,
        isFar ? 1.25 : 1.4,
        isFar,
        false
      );

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowPulse =
        (isBrainwashCharging ? 0.55 : isFar ? 0.16 : 0.22) +
        Math.sin(this.breathPhase * (isBrainwashCharging ? 5 : 1.65) + phaseOffset) * 0.1;
      const gx = Math.round(tipX);
      const gy2 = Math.round(tipY);
      ctx.fillStyle = isBrainwashCharging
        ? `rgba(255, 68, 170, ${clamp(glowPulse, 0.2, 0.85).toFixed(2)})`
        : `rgba(56, 240, 184, ${glowPulse.toFixed(2)})`;
      ctx.fillRect(gx - (isBrainwashCharging ? 8 : 5), gy2 - (isBrainwashCharging ? 9 : 6), isBrainwashCharging ? 16 : 10, isBrainwashCharging ? 18 : 12);
      ctx.fillRect(gx - (isBrainwashCharging ? 9 : 6), gy2 - (isBrainwashCharging ? 8 : 5), isBrainwashCharging ? 18 : 12, isBrainwashCharging ? 16 : 10);
      ctx.globalCompositeOperation = 'source-over';

      const orb = isFar ? sp.eyeOrbBack : sp.eyeOrbFront;
      ctx.drawImage(orb, Math.round(tipX - orb.width / 2), Math.round(tipY - orb.height / 2));
      ctx.restore();
    };

    const farEyeRoot = mapBodyPoint(279, 34);
    const farFeelerRoot = mapBodyPoint(291, 49);
    const nearFeelerRoot = mapBodyPoint(286, 53);
    const nearEyeRoot = mapBodyPoint(269, 33);

    // 4a & 4b. Snail Body (retracted inside tank during 殻籠り, rear-up pivot during ヘッドバット!)
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.globalAlpha = retractAlpha;
    if (this.tankRetract > 0.01) {
      ctx.translate(Math.round(retractShift), 0);
    }
    if (Math.abs(this.headRearAngle) > 0.01) {
      ctx.translate(32, -8);
      ctx.rotate(this.headRearAngle * 0.65);
      ctx.translate(-32, 8);
    }

    drawSensorStalk(farEyeRoot.x, farEyeRoot.y, 42, -0.78, 1.4, true);
    {
      const fx = farFeelerRoot.x;
      const fy = farFeelerRoot.y;
      const sway = Math.sin(this.stalkWavePhase * 1.15 + 1.8) * 0.8;
      const tx = fx + 8;
      const ty = Math.min(-3, fy + 2 + sway);
      drawPixelTentacle(fx, fy, fx + 4, fy + 0.5, tx, ty, 1.5, 1.0, true, true);
    }

    if (crawlAmp <= 0.005) {
      ctx.drawImage(sp.snailBody, bodyX + this.headReachOffset * 0.35, bodyY);
    } else {
      const sliceW = 2;
      const bodyW = sp.snailBody.width;
      let prevX = Math.round(bodyX + sampleSnailDeform(0, crawlPhase, crawlAmp, breathPhase).dx);
      for (let sx = 0; sx < bodyW; sx += sliceW) {
        const nextSx = Math.min(bodyW, sx + sliceW);
        const nextX = Math.round(
          bodyX + nextSx + sampleSnailDeform(nextSx / 320, crawlPhase, crawlAmp, breathPhase).dx
        );
        const destW = Math.max(1, nextX - prevX);
        const midSample = sampleSnailDeform(
          (sx + sliceW * 0.5) / 320,
          crawlPhase,
          crawlAmp,
          breathPhase
        );
        const destH = Math.round(clamp(bodyH - midSample.dy, bodyH - 2, bodyH + 4));
        const destY = bodyBottom - destH;
        ctx.drawImage(sp.snailBody, sx, 0, nextSx - sx, bodyH, prevX, destY, destW, destH);
        prevX = nextX;
      }
    }
    ctx.restore();

    // 5. HEAVY BATTLE-TANK SHELL
    const shellTilt = -0.075 + pitch;
    const shellX = Math.round(-32 + this.shellShiftX);
    const shellY = Math.round(-48 + bounce + this.shellHeaveY);

    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);

    // Rear thermal boost jet flame behind exhausts
    if (this.boostCharge > 0.08) {
      const jLen = Math.round(18 + this.boostCharge * 42 + Math.random() * 14);
      ctx.save();
      ctx.fillStyle = '#ff6622';
      ctx.fillRect(-86 - jLen, -42, jLen, 18);
      ctx.fillStyle = '#ffdd55';
      ctx.fillRect(-86 - Math.round(jLen * 0.65), -38, Math.round(jLen * 0.65), 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-86 - Math.round(jLen * 0.3), -35, Math.round(jLen * 0.3), 4);
      ctx.restore();
    }

    // 5a. Far exhaust smokestack
    ctx.save();
    ctx.translate(-74, -31);
    ctx.rotate(-0.2);
    ctx.drawImage(sp.exhaustFar, -12, -40);
    ctx.restore();

    // 5b. Long stepped main cannon
    ctx.save();
    ctx.translate(34, -61);
    ctx.rotate(this.cannonAngle);
    ctx.translate(-this.cannonRecoil, 0);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.mainCannon, -12, -15);
    // Glow tint matching loaded ガラクタ砲撃 color!
    if (this.tankState === 'CANNON' || this.tankState === 'FOLLOWUP_SHOT') {
      const tc = TONE_HEX[this.cannonTone];
      ctx.fillStyle = tc.mid;
      ctx.globalAlpha = 0.72 + Math.sin(performance.now() * 0.04) * 0.2;
      ctx.fillRect(94, -5, 18, 10);
      ctx.fillStyle = tc.core;
      ctx.fillRect(99, -2, 8, 4);
    }
    ctx.restore();

    // 5c. Tank hull + turret + cupola
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    if (this.snailState === 'SHELL_RETREAT') {
      ctx.filter = `brightness(${(1.12 + Math.sin(performance.now() * 0.015) * 0.1).toFixed(2)})`;
    }
    ctx.drawImage(sp.tankShell, -TANK_CX, -TANK_CY);
    // Rear louver glow color cue matching cannon tone / emergency vent!
    if (this.ventBlastFlash > 0) {
      ctx.fillStyle = '#ff4422';
      ctx.globalAlpha = clamp(this.ventBlastFlash * 0.85, 0, 0.85);
      ctx.fillRect(-54, -74, 24, 22);
    } else if (this.tankState === 'CANNON' || this.tankState === 'FOLLOWUP_SHOT') {
      ctx.fillStyle = TONE_HEX[this.cannonTone].mid;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(-53, -72, 21, 16);
    } else if (this.snailState === 'SHELL_RETREAT') {
      ctx.fillStyle = '#38f0b8';
      ctx.globalAlpha = 0.45 + Math.sin(performance.now() * 0.016) * 0.2;
      ctx.fillRect(-53, -72, 21, 16);
    }
    ctx.restore();

    // Missile hatch door popping open on top of turret during 3連小型ミサイル
    if (this.hatchOpen > 0.02) {
      ctx.save();
      ctx.translate(-14, -85);
      ctx.rotate(-this.hatchOpen * 1.15);
      ctx.fillStyle = PAL.outlineIron;
      ctx.fillRect(-10, -5, 22, 6);
      ctx.fillStyle = PAL.ironLight;
      ctx.fillRect(-9, -4, 20, 4);
      ctx.restore();
    }

    // 5d. Track housing + scrolling tread lugs + 5 rotating roadwheels
    const trackX = -TANK_CX;
    const trackY = -12;
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.trackFrame, trackX, trackY);

    const treadOff = ((this.treadPhase * 5.2) % 7 + 7) % 7;
    ctx.fillStyle = PAL.ironLight;
    for (let tx = 28 + treadOff; tx <= 144; tx += 7) {
      ctx.fillRect(Math.round(trackX + tx), trackY + 40, 3, 2);
    }
    const slopeOff = ((this.treadPhase * 0.4) % 1 + 1) % 1;
    for (let k = 0; k < 4; k++) {
      const u = k + slopeOff;
      const sx = trackX + 148 + u * 6.5;
      const sy = trackY + 39 - u * 4.5;
      if (sx < trackX + 174) {
        ctx.fillRect(Math.round(sx), Math.round(sy), 3, 2);
      }
    }

    for (let i = 0; i < ROADWHEEL_CENTERS.length; i++) {
      const wc = ROADWHEEL_CENTERS[i];
      ctx.save();
      ctx.translate(trackX + wc.x, trackY + wc.y);
      ctx.rotate(this.treadPhase * 0.72 + i * 0.35);
      ctx.drawImage(sp.roadWheel, -11, -11);
      ctx.restore();
    }
    ctx.restore();

    // 5e. Radio whip antenna
    const antBaseX = -32;
    const antBaseY = -93;
    const antTipX = antBaseX + Math.sin(this.antennaAngle) * 20;
    const antTipY = antBaseY - Math.cos(this.antennaAngle) * 20;
    const antMidX = antBaseX + Math.sin(this.antennaAngle * 0.45) * 10;
    const antMidY = antBaseY - Math.cos(this.antennaAngle * 0.45) * 10;
    drawPixelLine(ctx, antBaseX, antBaseY, antMidX, antMidY, PAL.outlineIron, 3);
    drawPixelLine(ctx, antMidX, antMidY, antTipX, antTipY, PAL.outlineIron, 2);
    drawPixelLine(ctx, antBaseX, antBaseY, antMidX, antMidY, PAL.ironLight, 1);
    drawPixelLine(ctx, antMidX, antMidY, antTipX, antTipY, PAL.ironHi, 1);
    ctx.fillStyle = PAL.glowMid;
    ctx.fillRect(Math.round(antTipX - 1), Math.round(antTipY - 1), 2, 2);
    ctx.fillStyle = PAL.glowCore;
    ctx.fillRect(Math.round(antTipX), Math.round(antTipY - 1), 1, 1);

    // 5f. Near exhaust smokestack
    ctx.save();
    ctx.translate(-81, -22);
    ctx.rotate(-0.24);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.32)';
    ctx.drawImage(sp.exhaustNear, -12, -40);
    ctx.restore();

    // 5g. Side armor skirts
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.sideSkirts, -TANK_CX, -33);
    ctx.restore();

    ctx.restore(); // end tank-shell transform

    // Subtle grounded grip pulses along sole fringe
    if (crawlAmp > 0.08 && this.tankRetract < 0.2) {
      const rippleAlpha = clamp(crawlAmp * 0.42, 0, 0.38);
      ctx.save();
      ctx.globalAlpha = rippleAlpha;
      for (let px = 18; px <= 236; px += 8) {
        const pt = mapBodyPoint(px, 68);
        if (pt.sample.planted > 0.3) {
          const rx = Math.round(pt.x);
          ctx.fillStyle = PAL.footFringeDark;
          ctx.fillRect(rx - 3, -1, 6, 1);
          if (pt.sample.planted > 0.68) {
            ctx.fillStyle = PAL.footFringeHi;
            ctx.fillRect(rx - 2, -2, 4, 1);
          }
        }
      }
      ctx.restore();
    }

    // 6 & 7. NEAR-side appendages (retract inside shell during 殻籠り!)
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.globalAlpha = retractAlpha;
    if (this.tankRetract > 0.01) {
      ctx.translate(Math.round(retractShift), 0);
    }
    if (Math.abs(this.headRearAngle) > 0.01) {
      ctx.translate(32, -8);
      ctx.rotate(this.headRearAngle * 0.65);
      ctx.translate(-32, 8);
    }
    {
      const fx = nearFeelerRoot.x;
      const fy = nearFeelerRoot.y;
      const sway = Math.sin(this.stalkWavePhase * 1.15) * 0.9;
      const tx = fx + 5;
      const ty = Math.min(-3, fy + 7 + sway);
      drawPixelTentacle(fx, fy, fx + 3, fy + 2.5, tx, ty, 1.8, 1.15, false, true);
    }
    drawSensorStalk(nearEyeRoot.x, nearEyeRoot.y, 47, -1.04, 0.0, false);
    ctx.restore();

    ctx.restore(); // end body facing transform

    // 8. Falling slime drops
    for (const d of this.slimeDrops) {
      ctx.fillStyle = PAL.slimeLight;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - d.len), 1, Math.round(d.len));
      ctx.fillStyle = PAL.slimeSpec;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - 1), 1, 2);
    }

    // 9. Small rising/falling missiles & falling rubble bodies
    for (const ms of this.missiles) {
      if (ms.phase === 'WAIT') continue;
      ctx.save();
      ctx.translate(Math.round(ms.x), Math.round(ms.y));
      ctx.rotate(ms.phase === 'RISE' ? -Math.PI / 2 : Math.PI / 2);
      ctx.fillStyle = '#0c0c14';
      ctx.fillRect(-7, -4, 14, 8);
      ctx.fillStyle = '#7a879a';
      ctx.fillRect(-6, -3, 10, 6);
      ctx.fillStyle = '#ff4433';
      ctx.fillRect(4, -2, 3, 4);
      ctx.fillStyle = '#ffdd55';
      ctx.fillRect(-9, -2, 3, 4);
      ctx.restore();
    }

    for (const rb of this.rubble) {
      if (rb.warnTimer > 0) continue;
      ctx.save();
      ctx.translate(Math.round(rb.x), Math.round(rb.y));
      ctx.rotate(rb.rot);
      const s = rb.size;
      ctx.fillStyle = '#0c0c14';
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.fillStyle = '#4a5460';
      ctx.fillRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4);
      ctx.fillStyle = '#2f6e30';
      ctx.fillRect(-s / 2 + 2, -s / 2 + 2, Math.max(3, Math.floor(s * 0.45)), 3);
      ctx.restore();
    }

    // 10. SMOKE BOMB VEIL (drawn OVER boss body so silhouette hides in fog!)
    for (const sc of this.smokeClouds) {
      const lifeRatio = sc.life / sc.maxLife;
      const alpha = lifeRatio < 0.15 ? lifeRatio / 0.15 : 1 - Math.pow((lifeRatio - 0.15) / 0.85, 1.4);
      ctx.save();
      ctx.globalAlpha = clamp(alpha * 0.92, 0, 0.92);
      const x = Math.round(sc.x);
      const y = Math.round(sc.y);
      const r = Math.round(sc.r);
      ctx.fillStyle = '#182426';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a3f42';
      ctx.beginPath();
      ctx.arc(x - r * 0.16, y - r * 0.16, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#446866';
      ctx.beginPath();
      ctx.arc(x - r * 0.24, y - r * 0.24, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 11. TOP READABILITY LAYER (ALWAYS sharp even through Smoke Bomb fog!)
    // 11a. Blinking landmine indicator cores & chain fuse rings
    for (const m of this.mines) {
      const mx = Math.round(m.x);
      const fusing = m.fuseTimer >= 0;
      const blinkOn = fusing || m.armedTimer > 0 ? true : Math.sin(m.blinkPhase) > 0;
      ctx.save();
      if (fusing) {
        const p = 1 - clamp(m.fuseTimer / 9, 0, 1);
        ctx.strokeStyle = '#ffaa33';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, gy - 8, 12 + p * 44, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (blinkOn) {
        ctx.fillStyle = fusing ? '#fff2aa' : m.armedTimer > 0 ? '#7ef0ce' : '#ff3333';
        ctx.fillRect(mx - 2, gy - 10, 4, 4);
      }
      ctx.restore();
    }

    // 11b. Cannon shells
    for (const sh of this.shells) {
      const tc = sh.reflected ? { rim: '#ffffff', mid: '#ffe044', core: '#ffffff' } : TONE_HEX[sh.tone];
      const sx = Math.round(sh.x);
      const sy = Math.round(sh.y);
      ctx.save();
      ctx.fillStyle = tc.rim;
      ctx.beginPath();
      ctx.arc(sx, sy, sh.radius + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tc.mid;
      ctx.beginPath();
      ctx.arc(sx, sy, sh.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tc.core;
      ctx.beginPath();
      ctx.arc(sx - 2, sy - 2, Math.max(2, sh.radius * 0.45), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 11c. Missile & Rubble danger zones
    for (const ms of this.missiles) {
      if (ms.phase === 'RISE') continue;
      const prog = ms.phase === 'WAIT' ? clamp(1 - ms.timer / 75, 0, 0.88) : 0.96;
      BossUtil.drawDangerZone(ctx, ms.targetX, gy, 62, 56, prog, 'RED');
    }
    for (const rb of this.rubble) {
      if (rb.warnTimer > 0) {
        BossUtil.drawDangerZone(ctx, rb.targetX, gy, rb.size * 2.2, 48, clamp(1 - rb.warnTimer / 46, 0, 0.9), 'RED');
      }
    }

    // 11d. Brainwash psychic waves & Headbutt shockwaves
    for (const wv of this.waves) {
      const wx = Math.round(wv.x);
      const wy = Math.round(wv.y);
      ctx.save();
      if (wv.kind === 'BRAINWASH') {
        ctx.strokeStyle = '#ff2a55';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(wx, wy, wv.r, -Math.PI * 0.48, Math.PI * 0.48, wv.vx < 0);
        ctx.stroke();
        ctx.strokeStyle = '#ff77dd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wx - Math.sign(wv.vx) * 7, wy, wv.r * 0.72, -Math.PI * 0.42, Math.PI * 0.42, wv.vx < 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255, 58, 48, 0.65)';
        ctx.fillRect(wx - 10, gy - 32, 20, 32);
        ctx.fillStyle = '#a8ffdf';
        ctx.fillRect(wx - 4, gy - 26, 8, 26);
      }
      ctx.restore();
    }

    // 11e. Telegraph flashes piercing straight through smoke!
    if (this.tankState === 'CANNON' || this.tankState === 'FOLLOWUP_SHOT') {
      const fireAt = this.tankState === 'FOLLOWUP_SHOT' ? 28 : this.cannonDelayFeint ? 72 : 42;
      const startShow = !this.cannonFired && (!this.cannonDelayFeint || this.tankTimer >= 42);
      if (startShow) {
        const m = this.getMuzzleWorldPos();
        const prog = this.cannonDelayFeint
          ? (this.tankTimer - 42) / (fireAt - 42)
          : this.tankTimer / fireAt;
        BossUtil.drawTelegraphRing(ctx, m.x, m.y, clamp(prog, 0, 1), this.cannonTone);
        if (prog > 0.72) BossUtil.drawWindupCross(ctx, m.x, m.y, this.cannonTone);
      }
    }
    if (this.tankState === 'VENT' && this.ventBlastFlash > 0) {
      BossUtil.drawTelegraphRing(ctx, this.corePos!.x, gy - 44, this.ventBlastFlash, 'RED');
      if (this.ventBlastFlash > 0.7) BossUtil.drawWindupCross(ctx, this.corePos!.x, gy - 44, 'RED');
    }
    if (this.tankState === 'BOOST' && this.boostCharge > 0 && this.tankTimer < 46) {
      const fx = this.x + this.facing * 92;
      BossUtil.drawTelegraphRing(ctx, fx, gy - 44, this.boostCharge, 'RED');
      if (this.boostCharge > 0.65) BossUtil.drawWindupCross(ctx, fx, gy - 44, 'RED');
    }
    if (this.snailState === 'BRAINWASH' && !this.brainwashFired) {
      const prog = this.snailTimer / 58;
      BossUtil.drawTelegraphRing(ctx, this.headPos!.x, this.headPos!.y - 26, prog, 'RED');
      if (prog > 0.68) BossUtil.drawWindupCross(ctx, this.headPos!.x, this.headPos!.y - 26, 'RED');
    }
    if (this.snailState === 'HEADBUTT' && !this.headbuttHitDone) {
      const prog = this.snailTimer / 86;
      BossUtil.drawTelegraphRing(ctx, this.headPos!.x, this.headPos!.y - 16, prog, 'RED');
      if (prog > 0.72) BossUtil.drawWindupCross(ctx, this.headPos!.x, this.headPos!.y - 16, 'RED');
    }
    if (this.isFatalReady!()) {
      const fp = this.getFatalPos!();
      BossUtil.drawFatalMarker(ctx, fp.x, fp.y);
    }
  },
};
