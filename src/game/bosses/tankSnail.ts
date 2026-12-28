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
  scrapSprites: HTMLCanvasElement[];
  flash: {
    tankShell: HTMLCanvasElement;
    trackFrame: HTMLCanvasElement;
    roadWheel: HTMLCanvasElement;
    sideSkirts: HTMLCanvasElement;
    mainCannon: HTMLCanvasElement;
    exhaustNear: HTMLCanvasElement;
    snailBody: HTMLCanvasElement;
  };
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

  // ------------------------------------------------------------------
  // 8. FOUR PIXEL-ART JUNK / SCRAP DEBRIS PROJECTILES (for ガラクタ砲撃)
  // ------------------------------------------------------------------
  const makeScrapConcrete = () => {
    const [sc, sCtx] = makeCanvas(30, 26);
    // Bent rusty rebar rods poking out from broken masonry
    drawPixelLine(sCtx, 3, 6, 11, 10, PAL.rustDark, 2);
    drawPixelLine(sCtx, 4, 6, 10, 9, PAL.rustLight, 1);
    drawPixelLine(sCtx, 19, 17, 27, 21, PAL.rustDark, 2);
    drawPixelLine(sCtx, 20, 17, 26, 20, PAL.rustLight, 1);
    drawPixelLine(sCtx, 18, 8, 25, 3, PAL.rustMid, 2);
    // Jagged concrete chunk body
    fillPoly(
      sCtx,
      [
        [8, 6],
        [18, 4],
        [23, 10],
        [21, 19],
        [14, 22],
        [7, 18],
        [5, 11],
      ],
      '#4e5662'
    );
    fillPoly(
      sCtx,
      [
        [8, 6],
        [18, 4],
        [21, 9],
        [14, 13],
        [7, 11],
      ],
      '#727c8b'
    );
    fillPoly(
      sCtx,
      [
        [9, 6],
        [17, 5],
        [18, 8],
        [10, 9],
      ],
      '#9aa4b2'
    );
    // Cracks, soot, and ruined-city moss tuft
    drawPixelLine(sCtx, 11, 11, 17, 17, '#262b34', 1);
    drawPixelLine(sCtx, 15, 13, 19, 11, '#262b34', 1);
    sCtx.fillStyle = PAL.mossDark;
    sCtx.fillRect(8, 6, 5, 3);
    sCtx.fillStyle = PAL.mossMid;
    sCtx.fillRect(9, 6, 3, 2);
    sCtx.fillStyle = PAL.ironDeep;
    sCtx.fillRect(10, 16, 4, 3);
    applyPixelOutline(sc, PAL.outlineIron);
    return sc;
  };

  const makeScrapCogwheel = () => {
    const [sc, sCtx] = makeCanvas(28, 28);
    const cx = 14;
    const cy = 14;
    // Heavy iron cog teeth (2 missing/broken teeth for derelict feel)
    for (let i = 0; i < 8; i++) {
      if (i === 2 || i === 6) continue;
      const a = (i / 8) * Math.PI * 2;
      const tx = cx + Math.cos(a) * 9.5;
      const ty = cy + Math.sin(a) * 9.5;
      const perpX = -Math.sin(a);
      const perpY = Math.cos(a);
      const radX = Math.cos(a);
      const radY = Math.sin(a);
      fillPoly(
        sCtx,
        [
          [tx - radX * 3 - perpX * 2.5, ty - radY * 3 - perpY * 2.5],
          [tx + radX * 2.6 - perpX * 2, ty + radY * 2.6 - perpY * 2],
          [tx + radX * 2.6 + perpX * 2, ty + radY * 2.6 + perpY * 2],
          [tx - radX * 3 + perpX * 2.5, ty - radY * 3 + perpY * 2.5],
        ],
        i < 4 ? PAL.ironLight : PAL.ironDark
      );
    }
    fillEllipse(sCtx, cx, cy, 8.2, 8.2, PAL.ironDark);
    fillEllipse(sCtx, cx - 0.6, cy - 0.6, 6.8, 6.8, PAL.ironMid);
    fillEllipse(sCtx, cx - 1.2, cy - 1.4, 4.8, 4.2, PAL.ironLight);
    // Rust crust & bright rim bevel
    drawRustStreak(sCtx, 10, 7, 6, 2, true);
    drawRustStreak(sCtx, 16, 15, 5, 2, false);
    sCtx.fillStyle = PAL.ironHi;
    sCtx.fillRect(10, 8, 5, 1);
    sCtx.fillRect(8, 11, 1, 4);
    // Broken tooth scar
    sCtx.fillStyle = PAL.rustMid;
    sCtx.fillRect(12, 21, 3, 2);
    // Dark hollow axle hole
    fillEllipse(sCtx, cx, cy, 3.0, 3.0, PAL.outlineIron);
    sCtx.fillStyle = PAL.ironSpec;
    sCtx.fillRect(11, 11, 1, 1);
    applyPixelOutline(sc, PAL.outlineIron);
    return sc;
  };

  const makeScrapGirder = () => {
    const [sc, sCtx] = makeCanvas(34, 22);
    // Twisted riveted steel I-beam / broken hull armor shard
    fillPoly(
      sCtx,
      [
        [3, 8],
        [29, 3],
        [31, 9],
        [27, 11],
        [29, 15],
        [5, 19],
        [2, 13],
      ],
      PAL.ironDark
    );
    fillPoly(
      sCtx,
      [
        [3, 8],
        [29, 3],
        [30, 6],
        [4, 11],
      ],
      PAL.ironLight
    );
    drawPixelLine(sCtx, 4, 8, 28, 3.5, PAL.ironHi, 1);
    // Inner recessed web
    fillPoly(
      sCtx,
      [
        [5, 11],
        [27, 7],
        [28, 12],
        [6, 16],
      ],
      PAL.ironMid
    );
    // Orange rust streaks & rivets
    drawRustStreak(sCtx, 11, 8, 9, 2, true);
    drawRustStreak(sCtx, 20, 7, 8, 2, false);
    drawRivet(sCtx, 7, 11, true);
    drawRivet(sCtx, 15, 10, false);
    drawRivet(sCtx, 23, 8, true);
    // Jagged metallic sheen on sheared end
    sCtx.fillStyle = PAL.ironSpec;
    sCtx.fillRect(28, 4, 2, 2);
    sCtx.fillRect(3, 10, 1, 3);
    applyPixelOutline(sc, PAL.outlineIron);
    return sc;
  };

  const makeScrapPipe = () => {
    const [sc, sCtx] = makeCanvas(30, 22);
    // Crushed flanged iron pipe / corroded drum scrap
    fillPoly(
      sCtx,
      [
        [4, 7],
        [24, 5],
        [26, 10],
        [24, 16],
        [6, 18],
        [3, 13],
      ],
      PAL.ironDark
    );
    fillPoly(
      sCtx,
      [
        [4, 7],
        [24, 5],
        [25, 9],
        [4, 11],
      ],
      PAL.ironMid
    );
    fillPoly(
      sCtx,
      [
        [5, 7],
        [23, 5],
        [23, 7],
        [5, 9],
      ],
      PAL.ironLight
    );
    // Corroded orange drum band & soot charring
    fillPoly(
      sCtx,
      [
        [11, 6],
        [17, 5],
        [18, 17],
        [12, 17],
      ],
      PAL.rustDark
    );
    sCtx.fillStyle = PAL.rustMid;
    sCtx.fillRect(12, 7, 5, 6);
    sCtx.fillStyle = PAL.rustLight;
    sCtx.fillRect(12, 7, 2, 3);
    // Dark hollow crushed pipe end
    fillEllipse(sCtx, 24, 10.5, 2.2, 4.5, PAL.outlineIron);
    // Soot & flange bolt rim
    sCtx.fillStyle = PAL.ironHi;
    sCtx.fillRect(6, 7, 2, 10);
    sCtx.fillStyle = PAL.soot;
    sCtx.fillRect(19, 10, 4, 6);
    applyPixelOutline(sc, PAL.outlineIron);
    return sc;
  };

  const makeFlashSprite = (src: HTMLCanvasElement, alpha = 0.34) => {
    const [fc, fCtx] = makeCanvas(src.width, src.height);
    fCtx.drawImage(src, 0, 0);
    fCtx.globalCompositeOperation = 'source-atop';
    fCtx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    fCtx.fillRect(0, 0, src.width, src.height);
    fCtx.globalCompositeOperation = 'source-over';
    return fc;
  };

  const exhaustNear = makeExhaust(false);

  return {
    tankShell,
    trackFrame,
    roadWheel,
    sideSkirts,
    mainCannon,
    exhaustFar: makeExhaust(true),
    exhaustNear,
    snailBody,
    eyeOrbFront: makeEyeOrb(12, false),
    eyeOrbBack: makeEyeOrb(11, true),
    scrapSprites: [
      makeScrapConcrete(),
      makeScrapCogwheel(),
      makeScrapGirder(),
      makeScrapPipe(),
    ],
    flash: {
      tankShell: makeFlashSprite(tankShell, 0.34),
      trackFrame: makeFlashSprite(trackFrame, 0.34),
      roadWheel: makeFlashSprite(roadWheel, 0.34),
      sideSkirts: makeFlashSprite(sideSkirts, 0.34),
      mainCannon: makeFlashSprite(mainCannon, 0.34),
      exhaustNear: makeFlashSprite(exhaustNear, 0.28),
      snailBody: makeFlashSprite(snailBody, 0.34),
    },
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

type CannonState = 'IDLE' | 'AIM_CHARGE' | 'RECOIL_RECOVER';
type ShellTone = 'YELLOW' | 'RED' | 'PURPLE';

interface ScrapShell {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  tone: ShellTone;
  spriteIdx: number; // 0: concrete, 1: cogwheel, 2: girder, 3: pipe
  rot: number;
  rotVel: number;
  reflected: boolean;
  radius: number;
  life: number;
  hitBoss?: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface MuzzleBlast {
  x: number;
  y: number;
  portAX: number;
  portAY: number;
  portBX: number;
  portBY: number;
  ang: number;
  tone: ShellTone;
  life: number;
  maxLife: number;
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

const TONE_HEX: Record<ShellTone, { rim: string; mid: string; core: string; glow: string }> = {
  YELLOW: { rim: '#c47b08', mid: '#ffe044', core: '#fffbe0', glow: 'rgba(255, 224, 68,' },
  RED: { rim: '#8f1212', mid: '#ff3b30', core: '#ffe2dd', glow: 'rgba(255, 59, 48,' },
  PURPLE: { rim: '#5e1499', mid: '#c855ff', core: '#f6d8ff', glow: 'rgba(200, 85, 255,' },
};

// Realistic expanded barrel elevation relative to tank shell (world adds shellTilt)
const CANNON_MIN_ANGLE = -0.58; // ~-33° upward
const CANNON_MAX_ANGLE = 0.44;  // ~+25° downward
const CANNON_MAX_RECOIL = 26;

// Pre-allocated scratch buffers for zero-allocation pixel tentacle scanline rasterizer
const _tSpineX = new Float32Array(64);
const _tSpineY = new Float32Array(64);
const _tSpineNx = new Float32Array(64);
const _tSpineNy = new Float32Array(64);
const _tSpineR = new Float32Array(64);
const _tSpineT = new Float32Array(64);
const _tPolyX = new Float32Array(128);
const _tPolyY = new Float32Array(128);
const _tScanXs = new Float32Array(32);

function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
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
  aimHullTilt: number;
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
  shellKickX: number;
  shellKickVelX: number;
  shellKickY: number;
  shellKickVelY: number;
  shellKickPitch: number;
  shellKickPitchVel: number;
  bodySquash: number;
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

  // Focused Junk Cannon state
  cannonState: CannonState;
  cannonTimer: number;
  cannonCooldown: number;
  cannonTone: ShellTone;
  cannonDelayFeint: boolean;
  cannonFeintDone: boolean;
  cannonFired: boolean;
  cannonAimTarget: number;
  cannonLockAt: number;
  cannonFireAt: number;
  cannonRealStartAt: number;
  cannonDelayFeintAt: number;
  cannonBurstQueue: ShellTone[];
  cannonBurstShot: boolean;
  lastSingleTone: ShellTone | null;
  singleShotCount: number;
  shotCount: number;
  chargeRatio: number;
  lastFireSoundDone: boolean;
  deathSmokeTimer: number;

  shells: ScrapShell[];
  muzzleBlasts: MuzzleBlast[];
  dustPuffs: DustPuff[];

  initSprites(): void;
  updateVisuals(dt: number): void;
  getCannonCoords(): {
    pivotX: number;
    pivotY: number;
    muzzleX: number;
    muzzleY: number;
    portAX: number;
    portAY: number;
    portBX: number;
    portBY: number;
    ang: number;
    ax: number;
    ay: number;
    px: number;
    py: number;
  };
  pickCannonTone(): ShellTone;
  spawnFireEffects(c: ReturnType<typeof TankSnailBoss.getCannonCoords>, tone: ShellTone): void;
  spawnImpactBurst(x: number, y: number, ang: number, tone: ShellTone, onGround: boolean): void;
  applyGimmickDamage(
    dmg: number,
    postureDmg: number,
    hitX: number,
    hitY: number,
    label: string,
    color?: string,
    fontSize?: number
  ): void;
  updateCannonAI(dt: number, player: PlayerInterface): void;
  updateProjectiles(dt: number, player: PlayerInterface): void;
} = {
  id: 'gar_scheltzer',
  name: '重殻の砲戦蝸牛 ガル・シェルツァー',
  subName: 'IRONCLAD TANK SNAIL',
  stageTheme: 'urban_ruins',
  phase2Label: '第2形態：全開砲塔・総力戦',
  desc: '水没した廃都の底を這い回る、赤錆の鉄甲戦車を背負う巨大蝸牛。現在は主砲「ガラクタ砲撃」の単体モーション・重厚演出を検証調整中。',
  color: '#3ee8a8',
  p2Color: '#ffaa44',

  maxHp: 6400,
  hp: 6400,
  delayedHp: 6400,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  corePos: { x: 656, y: 152, r: 36 },
  headPos: { x: 560, y: 220, r: 28 },

  x: 720,
  y: 238,
  vx: 0,
  facing: -1,
  treadPhase: 0,
  bodyBounce: 0,
  bodyPitch: 0,
  aimHullTilt: 0,
  cannonAngle: -0.14,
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
  shellKickX: 0,
  shellKickVelX: 0,
  shellKickY: 0,
  shellKickVelY: 0,
  shellKickPitch: 0,
  shellKickPitchVel: 0,
  bodySquash: 0,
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
  maxPosture: 140,
  postureDelay: 0,
  fatalTaken: false,
  staggerTimer: 0,
  exhaustPuffs: [],
  slimeDrops: [],
  slimeTrail: [],

  cannonState: 'IDLE',
  cannonTimer: 0,
  cannonCooldown: 70,
  cannonTone: 'YELLOW',
  cannonDelayFeint: false,
  cannonFeintDone: false,
  cannonFired: false,
  cannonAimTarget: -0.12,
  cannonLockAt: 16,
  cannonFireAt: 26,
  cannonRealStartAt: 0,
  cannonDelayFeintAt: 19,
  cannonBurstQueue: [],
  cannonBurstShot: false,
  lastSingleTone: null,
  singleShotCount: 0,
  shotCount: 0,
  chargeRatio: 0,
  lastFireSoundDone: false,
  deathSmokeTimer: 0,

  shells: [],
  muzzleBlasts: [],
  dustPuffs: [],

  initSprites() {
    if (!sprites) {
      sprites = buildTankSnailSprites();
    }
  },

  reset() {
    this.initSprites();
    this.x = 720;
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
    this.aimHullTilt = 0;
    this.cannonAngle = -0.14;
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
    this.shellKickX = 0;
    this.shellKickVelX = 0;
    this.shellKickY = 0;
    this.shellKickVelY = 0;
    this.shellKickPitch = 0;
    this.shellKickPitchVel = 0;
    this.bodySquash = 0;
    this.stalkLookAngle = 0;
    this.stalkWavePhase = 0;
    this.slimeWavePhase = 0;
    this.moveMode = 'PAUSE';
    this.modeTimer = 50;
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

    this.cannonState = 'IDLE';
    this.cannonTimer = 0;
    this.cannonCooldown = 62;
    this.cannonTone = 'YELLOW';
    this.cannonDelayFeint = false;
    this.cannonFeintDone = false;
    this.cannonFired = false;
    this.cannonAimTarget = -0.12;
    this.cannonLockAt = 16;
    this.cannonFireAt = 26;
    this.cannonRealStartAt = 0;
    this.cannonDelayFeintAt = 19;
    this.cannonBurstQueue = [];
    this.cannonBurstShot = false;
    this.lastSingleTone = null;
    this.singleShotCount = 0;
    this.shotCount = 0;
    this.chargeRatio = 0;
    this.lastFireSoundDone = false;
    this.deathSmokeTimer = 0;

    this.shells = [];
    this.muzzleBlasts = [];
    this.dustPuffs = [];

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
      this.cannonState = 'IDLE';
      this.cannonTimer = 0;
      this.cannonCooldown = 135;
      this.cannonBurstQueue = [];
      this.cannonBurstShot = false;
      this.chargeRatio = 0;
      this.shellKickVelX -= 2.4;
      this.shellKickPitchVel -= 0.03;
      this.vx = -this.facing * 2.6;
      this.cannonSpringVel += 0.09;
      this.antennaVel -= 0.55;
      Sound.bossSlam();
      Effects.triggerHitStop(9, 8);
      Effects.triggerImpactFrame(2);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe055', 118, 4);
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
    this.cannonRecoilVel += 4.5;
    this.shellKickVelX -= 2.0;
    this.antennaVel += 0.65;
    Effects.spawnHeavyImpact(this.corePos!.x, this.corePos!.y, -this.facing, '#ffdd55');
    Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ffe066', 120, 4);
    if (totalDmg > 0) {
      this.applyGimmickDamage(280, 0, this.corePos!.x, this.corePos!.y - 16, '殻内部粉砕 +280!!', '#ffe055', 22);
    }
  },

  getWireTargets(): WireTarget[] {
    return [
      {
        x: this.corePos!.x,
        y: GY() - 128 + this.bodyBounce + this.shellHeaveY + this.shellKickY,
        type: 'BOSS',
      },
    ];
  },

  getHitTargets(): HitTarget[] {
    return [
      {
        id: 'HEAD',
        x: this.headPos!.x,
        y: this.headPos!.y,
        r: 28,
        mult: 1.0,
        crit: this.state === 'STAGGER',
        postureMult: 0,
      },
      {
        id: 'SHELL',
        x: this.corePos!.x,
        y: this.corePos!.y + 6,
        r: 64,
        mult: 1.0,
        crit: this.state === 'STAGGER',
        postureMult: 0,
      },
    ];
  },

  /** Exact world coordinates & direction vectors shared by drawing, telegraphs, blast jets, and projectile spawn. */
  getCannonCoords() {
    const gy = GY();
    const dir = this.facing;
    const shellTilt = -0.075 + this.bodyPitch;
    const shellX = -32 + this.shellShiftX + this.shellKickX;
    const shellY = -48 + this.bodyBounce + this.shellHeaveY + this.shellKickY;
    const cosS = Math.cos(shellTilt);
    const sinS = Math.sin(shellTilt);
    const pivotLX = shellX + 34 * cosS - -61 * sinS;
    const pivotLY = shellY + 34 * sinS + -61 * cosS;
    const totalAng = shellTilt + this.cannonAngle;
    const cosT = Math.cos(totalAng);
    const sinT = Math.sin(totalAng);

    // Exact distances matching mainCannon sprite (130x30 drawn at -12,-15):
    // Muzzle face x=127 -> local 115; Brake slot A x=110 -> 98; Brake slot B x=119 -> 107
    const rOff = this.cannonRecoil;
    const muzzleDist = 115 - rOff;
    const portADist = 98 - rOff;
    const portBDist = 107 - rOff;

    const toWorld = (dist: number) => ({
      x: this.x + dir * (pivotLX + cosT * dist),
      y: gy + (pivotLY + sinT * dist),
    });

    const muzzle = toWorld(muzzleDist);
    const portA = toWorld(portADist);
    const portB = toWorld(portBDist);
    const ang = dir === 1 ? totalAng : Math.PI - totalAng;
    const ax = Math.cos(ang);
    const ay = Math.sin(ang);

    return {
      pivotX: this.x + dir * pivotLX,
      pivotY: gy + pivotLY,
      muzzleX: muzzle.x,
      muzzleY: muzzle.y,
      portAX: portA.x,
      portAY: portA.y,
      portBX: portB.x,
      portBY: portB.y,
      ang,
      ax,
      ay,
      px: -ay,
      py: ax,
    };
  },

  pickCannonTone(): ShellTone {
    // First single shot is parryable YELLOW so players immediately feel the reflect rhythm;
    // every subsequent single shot never repeats the previous single shot's color.
    if (this.lastSingleTone === null) {
      this.lastSingleTone = 'YELLOW';
      return 'YELLOW';
    }
    const candidates: ShellTone[] = (['YELLOW', 'RED', 'PURPLE'] as ShellTone[]).filter(
      (t) => t !== this.lastSingleTone
    );
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.lastSingleTone = chosen;
    return chosen;
  },

  spawnFireEffects(c, tone: ShellTone) {
    const gy = GY();
    const tc = TONE_HEX[tone];

    // 1. Directional muzzle blast & twin side-vent jets from muzzle brake slots
    this.muzzleBlasts.push({
      x: c.muzzleX,
      y: c.muzzleY,
      portAX: c.portAX,
      portAY: c.portAY,
      portBX: c.portBX,
      portBY: c.portBY,
      ang: c.ang,
      tone,
      life: 0,
      maxLife: 11,
    });

    // 2. Heavy billowing gun smoke surging out of muzzle
    for (let i = 0; i < 10; i++) {
      const spread = (Math.random() - 0.5) * 0.78;
      const spd = 2.6 + Math.random() * 5.2;
      const ang = c.ang + spread;
      this.exhaustPuffs.push({
        x: c.muzzleX + c.ax * (4 + Math.random() * 14),
        y: c.muzzleY + c.ay * (4 + Math.random() * 14),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.35,
        size: 11 + Math.random() * 6,
        maxSize: 28 + Math.random() * 18,
        life: 0,
        maxLife: 42 + Math.random() * 24,
        tinted: i < 2,
        seed: Math.random() * 10,
      });
    }

    // 3. Side-vent brake puffs billowing perpendicularly out of both brake ports
    for (const sgn of [-1, 1]) {
      for (const port of [
        { x: c.portAX, y: c.portAY },
        { x: c.portBX, y: c.portBY },
      ]) {
        const vx = c.px * sgn * (2.6 + Math.random() * 2.2) - c.ax * 0.8;
        const vy = c.py * sgn * (2.6 + Math.random() * 2.2) - c.ay * 0.8;
        this.exhaustPuffs.push({
          x: port.x,
          y: port.y,
          vx,
          vy,
          size: 8 + Math.random() * 4,
          maxSize: 22 + Math.random() * 10,
          life: 0,
          maxLife: 34 + Math.random() * 18,
          tinted: false,
          seed: Math.random() * 10,
        });
      }
    }

    // 4. Twin rear smokestacks kick out dense soot burst simultaneously!
    const rearDir = -this.facing;
    for (let i = 0; i < 6; i++) {
      const pipeX = this.x + rearDir * (112 + (i % 2) * 9) + this.facing * (this.shellShiftX + this.shellKickX);
      const pipeY = gy + (-115 + (i % 2) * 9) + this.bodyBounce + this.shellHeaveY;
      this.exhaustPuffs.push({
        x: pipeX,
        y: pipeY,
        vx: rearDir * (1.4 + Math.random() * 1.8),
        vy: -1.6 - Math.random() * 1.8,
        size: 9 + Math.random() * 5,
        maxSize: 24 + Math.random() * 10,
        life: 0,
        maxLife: 48 + Math.random() * 22,
        tinted: i === 0,
        seed: Math.random() * 10,
      });
    }

    // 5. High-velocity spark streaks & color embers shooting from muzzle
    for (let i = 0; i < 12; i++) {
      const spAng = c.ang + (Math.random() - 0.5) * 0.9;
      Effects.addSparkLine(
        c.muzzleX,
        c.muzzleY,
        spAng,
        24 + Math.random() * 34,
        i % 3 === 0 ? '#ffffff' : tc.mid
      );
    }
    Effects.spawnParticles(c.muzzleX, c.muzzleY, tc.mid, 14, 5.8, 2.2, 0.12);
    Effects.spawnParticles(c.muzzleX, c.muzzleY, '#ffaa44', 10, 4.4, 2.0, 0.18);
    Effects.addShockwave(c.muzzleX, c.muzzleY, tc.mid, 78, 4);
    Effects.addShockwave(c.muzzleX + c.ax * 12, c.muzzleY + c.ay * 12, '#ffffff', 42, 3);

    // 6. Ground blast dust shockwave erupting beneath the muzzle!
    const dustOriginX = c.muzzleX + c.ax * 18;
    Effects.addShockwave(dustOriginX, gy - 4, '#b8aa90', 98, 4);
    for (let i = 0; i < 12; i++) {
      const side = i < 6 ? -1 : 1;
      this.dustPuffs.push({
        x: dustOriginX + (Math.random() - 0.5) * 44,
        y: gy - 3 - Math.random() * 8,
        vx: side * (1.2 + Math.random() * 3.8) + c.ax * 1.4,
        vy: -0.6 - Math.random() * 2.1,
        r: 6 + Math.random() * 6,
        maxR: 18 + Math.random() * 14,
        life: 0,
        maxLife: 28 + Math.random() * 22,
        color: i % 3 === 0 ? '#7d7363' : i % 3 === 1 ? '#575046' : '#3a3530',
      });
    }
    // Kick tiny gravel chips up from the ruined road
    Effects.spawnParticles(dustOriginX, gy - 2, '#9a8e78', 12, 4.2, 2.0, 0.24);
    Effects.spawnParticles(this.x - this.facing * 65, gy - 2, '#7d7363', 8, 3.0, 1.8, 0.22);

    // 7. Screen shake, punchy short hitstop, subtle flash & layered boom SFX
    Effects.triggerHitStop(3, 10.5);
    Effects.triggerFlash(0.14, tc.mid);
    Sound.bossSlam();
    Sound.bossRoar();
  },

  spawnImpactBurst(x: number, y: number, ang: number, tone: ShellTone, onGround: boolean) {
    const gy = GY();
    const tc = TONE_HEX[tone];
    const radius = tone === 'RED' ? 96 : tone === 'PURPLE' ? 84 : 74;
    Effects.addShockwave(x, y, tc.mid, radius, 4);
    Effects.addShockwave(x, y, '#ffffff', radius * 0.55, 2);
    Effects.spawnHeavyImpact(x, y, Math.cos(ang) >= 0 ? 1 : -1, tc.mid);
    // Flying concrete & rust shrapnel chunks
    Effects.spawnParticles(x, y, '#525b6b', 12, 5.2, 2.8, 0.26);
    Effects.spawnParticles(x, y, PAL.rustMid, 8, 4.4, 2.2, 0.24);
    Effects.spawnParticles(x, y, tc.mid, 14, 5.0, 2.4, 0.14);

    if (onGround) {
      for (let i = 0; i < 10; i++) {
        const sgn = i % 2 === 0 ? -1 : 1;
        this.dustPuffs.push({
          x: x + (Math.random() - 0.5) * 28,
          y: gy - 3,
          vx: sgn * (1.2 + Math.random() * 3.6),
          vy: -0.9 - Math.random() * 2.6,
          r: 7 + Math.random() * 6,
          maxR: 20 + Math.random() * 14,
          life: 0,
          maxLife: 28 + Math.random() * 20,
          color: i % 3 === 0 ? '#8c806c' : '#4a433b',
        });
      }
      Effects.shakeMag = Math.max(Effects.shakeMag, tone === 'RED' ? 8 : 5.5);
    }
    Sound.bossSlam();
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
    this.hitFlash = Math.max(this.hitFlash, 6);
    Sound.hit(true);
    Effects.spawnParticles(hitX, hitY, color, 14, 4.0, 2.2);
    if (label) Effects.spawnFloatingText(hitX, hitY - 12, label, color, fontSize);
    if (postureDmg > 0) this.addPosture!(postureDmg);

    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'DEAD';
      this.cannonState = 'IDLE';
      this.cannonBurstQueue = [];
      this.cannonBurstShot = false;
      this.stateTimer = 0;
      this.deathSmokeTimer = 0;
      this.shells = [];
      Sound.bossRoar();
      Effects.triggerHitStop(12, 10);
      Effects.triggerImpactFrame(3);
      Effects.addShockwave(this.corePos!.x, this.corePos!.y, '#ff8844', 150, 5);
      Effects.spawnHeavyImpact(this.corePos!.x, this.corePos!.y, -this.facing, '#ffaa44');
    }
  },

  onHit(dmg, hitX, hitY, _isCrit, label, _targetRef, partId) {
    if (this.state === 'DEAD') return;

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

    if (dmg >= 85) {
      const pierce = Math.max(18, Math.round(dmg * 0.22));
      this.hp = Math.max(0, this.hp - pierce);
      this.hitFlash = 4;
      this.antennaVel += 0.14;
      this.cannonSpringVel += 0.025;
      Effects.spawnParticles(hitX, hitY, '#3ee8a8', 9, 3.2, 1.8);
      Effects.spawnFloatingText(hitX, hitY - 12, `${pierce} (重殻貫通)`, '#88ffdd', 18);
      Sound.hit(false);
      this.addPosture!(6);
      if (this.hp <= 0) {
        this.applyGimmickDamage(0, 0, hitX, hitY, '', '#ffaa44', 22);
      }
      return;
    }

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
      p.vx *= Math.pow(0.95, dt);
      p.vy *= Math.pow(0.97, dt);
      p.size = lerp(p.size, p.maxSize, Math.min(1, 0.065 * dt));
      p.life += dt;
      if (p.life >= p.maxLife) this.exhaustPuffs.splice(i, 1);
    }

    for (let i = this.muzzleBlasts.length - 1; i >= 0; i--) {
      this.muzzleBlasts[i].life += dt;
      if (this.muzzleBlasts[i].life >= this.muzzleBlasts[i].maxLife) {
        this.muzzleBlasts.splice(i, 1);
      }
    }

    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const dp = this.dustPuffs[i];
      dp.x += dp.vx * dt;
      dp.y += dp.vy * dt;
      dp.vx *= Math.pow(0.92, dt);
      dp.vy += 0.03 * dt;
      if (dp.y > GY() - 2) {
        dp.y = GY() - 2;
        dp.vy = Math.min(0, -dp.vy * 0.2);
      }
      dp.r = lerp(dp.r, dp.maxR, Math.min(1, 0.1 * dt));
      dp.life += dt;
      if (dp.life >= dp.maxLife) this.dustPuffs.splice(i, 1);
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

    if (this.exhaustPuffs.length > 90) this.exhaustPuffs.splice(0, this.exhaustPuffs.length - 90);
    if (this.dustPuffs.length > 70) this.dustPuffs.splice(0, this.dustPuffs.length - 70);
    if (this.slimeTrail.length > 45) this.slimeTrail.splice(0, this.slimeTrail.length - 45);
  },

  updateCannonAI(dt: number, player: PlayerInterface) {
    if (this.state === 'STAGGER' || this.state === 'DEAD') return;

    const gy = GY();
    const t = this.cannonTimer;
    const nextT = t + dt;
    const crossed = (mark: number) => t < mark && nextT >= mark;

    if (this.cannonState === 'IDLE') {
      this.chargeRatio = lerp(this.chargeRatio, 0, Math.min(1, 0.2 * dt));
      this.aimHullTilt = lerp(this.aimHullTilt, 0, Math.min(1, 0.1 * dt));
      this.cannonCooldown -= dt;
      if (this.cannonCooldown <= 0) {
        this.cannonState = 'AIM_CHARGE';
        this.cannonTimer = 0;
        this.cannonFired = false;
        this.cannonFeintDone = false;
        this.lastFireSoundDone = false;
        this.cannonBurstShot = false;

        // 20% = 3-shot burst (YELLOW -> RED -> PURPLE at 36f intervals), 80% = Single shot (no repeat color, 15% delay)
        const isBurst = Math.random() < 0.2;
        if (isBurst) {
          this.cannonTone = 'YELLOW';
          this.cannonBurstQueue = ['RED', 'PURPLE'];
          this.cannonDelayFeint = false;
          this.cannonLockAt = 16;
          this.cannonRealStartAt = 0;
          this.cannonDelayFeintAt = 0;
          this.cannonFireAt = 26;
        } else {
          this.cannonTone = this.pickCannonTone();
          this.cannonBurstQueue = [];
          this.cannonDelayFeint = this.singleShotCount > 0 && Math.random() < 0.15;
          this.singleShotCount++;
          this.cannonLockAt = 16;
          this.cannonRealStartAt = this.cannonDelayFeint ? 46 : 0;
          this.cannonDelayFeintAt = 19;
          this.cannonFireAt = this.cannonDelayFeint ? 66 : 26;
        }
        Sound.bossWarn(this.cannonTone !== 'YELLOW');
      }
      return;
    }

    this.cannonTimer = nextT;

    if (this.cannonState === 'AIM_CHARGE') {
      // Snap-track player height strictly within mechanical barrel range!
      const cNow = this.getCannonCoords();
      const targetY = clamp(player.y - 16, gy - 140, gy - 14);
      const localDx = Math.max(48, (player.x - cNow.pivotX) * this.facing);
      const worldTargetAng = Math.atan2(targetY - cNow.pivotY, localDx);

      // Subtle forward hull tilt assist when depressing the cannon down toward nearby targets
      const desiredHullTilt = clamp(worldTargetAng * 0.25, -0.025, 0.085);
      const desiredLocalAng = clamp(
        worldTargetAng - (-0.075 + desiredHullTilt),
        CANNON_MIN_ANGLE,
        CANNON_MAX_ANGLE
      );

      // Lock angle right before trigger so player reads the true straight trajectory!
      if (nextT < this.cannonLockAt) {
        this.aimHullTilt = lerp(this.aimHullTilt, desiredHullTilt, Math.min(1, 0.24 * dt));
        this.cannonAimTarget = desiredLocalAng;
      }

      // Crisp heavy breech compression right before ignition
      const preFireWindow = this.cannonFireAt - nextT;
      if (preFireWindow > 0 && preFireWindow <= 8 && !this.cannonFired) {
        this.cannonRecoil = Math.max(this.cannonRecoil, (1 - preFireWindow / 8) * 3.8);
      }

      // Optional delay feint: distinct emerald/white steam puff + click at the expected normal fire beat, then hold one full extra beat!
      if (this.cannonDelayFeint && !this.cannonFeintDone && crossed(this.cannonDelayFeintAt)) {
        this.cannonFeintDone = true;
        this.cannonRecoil = 4.6;
        this.cannonRecoilVel = 0;
        const mc = this.getCannonCoords();
        Effects.spawnParticles(mc.muzzleX, mc.muzzleY, '#7ef0ce', 10, 3.6, 1.6);
        this.exhaustPuffs.push({
          x: mc.portBX,
          y: mc.portBY,
          vx: mc.px * 2.5,
          vy: mc.py * 2.5 - 0.6,
          size: 8,
          maxSize: 18,
          life: 0,
          maxLife: 24,
          tinted: true,
          seed: Math.random() * 10,
        });
        Sound.eyeFlash();
      }

      // Telegraph charge curve
      if (this.cannonDelayFeint && nextT < this.cannonRealStartAt) {
        if (nextT < this.cannonDelayFeintAt) {
          // Fake initial build mimicking a normal quick shot
          this.chargeRatio = clamp(nextT / 26, 0, 0.72);
        } else {
          // Distinct drop-and-hold beat so reading the feint feels crisp and rewarding
          this.chargeRatio = Math.max(0, this.chargeRatio - 0.14 * dt);
        }
      } else if (nextT >= this.cannonRealStartAt && !this.cannonFired) {
        const span = Math.max(1, this.cannonFireAt - this.cannonRealStartAt);
        this.chargeRatio = clamp((nextT - this.cannonRealStartAt) / span, 0, 1);
        if (this.cannonDelayFeint && !this.lastFireSoundDone && crossed(this.cannonRealStartAt + 1)) {
          this.lastFireSoundDone = true;
          Sound.bossWarn(this.cannonTone !== 'YELLOW');
        }
        if (this.cannonBurstShot && !this.lastFireSoundDone && crossed(this.cannonRealStartAt)) {
          this.lastFireSoundDone = true;
          Sound.bossWarn(this.cannonTone !== 'YELLOW');
        }
        // Subtle intake embers spiraling into the muzzle as pressure builds
        if (Math.random() < 0.5 + this.chargeRatio * 0.4) {
          const mc = this.getCannonCoords();
          const ang = Math.random() * Math.PI * 2;
          const dist = 14 + (1 - this.chargeRatio) * 18;
          Effects.spawnParticles(
            mc.muzzleX + Math.cos(ang) * dist,
            mc.muzzleY + Math.sin(ang) * dist,
            TONE_HEX[this.cannonTone].mid,
            1,
            1.4,
            1.4,
            0
          );
        }
      } else {
        this.chargeRatio = 0;
      }

      // Fire promptly at fireAt (strict 36f cadence on burst shots; brief settle only if wildly misaligned on single)
      const angleErr = Math.abs(this.cannonAngle - this.cannonAimTarget);
      const readyToFire = this.cannonBurstShot
        ? nextT >= this.cannonFireAt
        : nextT >= this.cannonFireAt && (angleErr < 0.14 || nextT >= this.cannonFireAt + 6);
      if (!this.cannonFired && readyToFire) {
        this.cannonFired = true;
        this.shotCount++;
        this.chargeRatio = 0;

        // Read EXACT barrel world coordinates & vector — ZERO angle cheating!
        const c = this.getCannonCoords();
        const speed =
          this.cannonTone === 'PURPLE' ? 19.5 : this.cannonTone === 'RED' ? 16.5 : 17.5;
        const spriteIdx = Math.floor(Math.random() * sprites!.scrapSprites.length);
        this.shells.push({
          x: c.muzzleX + c.ax * 4,
          y: c.muzzleY + c.ay * 4,
          prevX: c.muzzleX,
          prevY: c.muzzleY,
          vx: c.ax * speed,
          vy: c.ay * speed,
          tone: this.cannonTone,
          spriteIdx,
          rot: Math.random() * Math.PI * 2,
          rotVel: (Math.random() < 0.5 ? -1 : 1) * (0.24 + Math.random() * 0.22),
          reflected: false,
          radius: 13,
          life: 0,
          trail: [{ x: c.muzzleX, y: c.muzzleY }],
        });
        if (this.cannonTone === 'YELLOW') BossUtil.recordYellowAttack();

        // EXTREME heavy recoil & tank shell kickback!
        this.cannonRecoil = CANNON_MAX_RECOIL;
        this.cannonRecoilVel = 0;
        this.cannonSpringVel -= 0.14;
        this.shellKickX = -11;
        this.shellKickVelX = -2.8;
        this.shellKickY = -3.2;
        this.shellKickVelY = -1.2;
        this.shellKickPitch = -0.11;
        this.shellKickPitchVel = -0.028;
        this.bodySquash = 0.068;
        this.antennaVel -= 0.78;
        this.vx -= this.facing * 3.1;

        this.spawnFireEffects(c, this.cannonTone);

        // If 3-shot burst has remaining queued shots (RED -> PURPLE), chain strictly at 36f intervals!
        if (this.cannonBurstQueue.length > 0) {
          this.cannonTone = this.cannonBurstQueue.shift()!;
          this.cannonState = 'AIM_CHARGE';
          this.cannonBurstShot = true;
          this.cannonDelayFeint = false;
          this.cannonFeintDone = false;
          this.cannonFired = false;
          this.lastFireSoundDone = false;
          this.cannonTimer = 0;
          this.cannonLockAt = 24;
          this.cannonRealStartAt = 10;
          this.cannonDelayFeintAt = 0;
          this.cannonFireAt = 36;
        } else {
          this.cannonBurstShot = false;
          this.cannonState = 'RECOIL_RECOVER';
          this.cannonTimer = 0;
        }
      }
      return;
    }

    // RECOIL_RECOVER: heavy hydraulic settle before next shot
    if (this.cannonState === 'RECOIL_RECOVER') {
      // Trail residual smoke wisps lazily from the hot muzzle
      if (nextT < 36 && Math.random() < 0.38) {
        const mc = this.getCannonCoords();
        this.exhaustPuffs.push({
          x: mc.muzzleX,
          y: mc.muzzleY,
          vx: mc.ax * (0.3 + Math.random() * 0.5),
          vy: -0.6 - Math.random() * 0.6,
          size: 5 + Math.random() * 3,
          maxSize: 15 + Math.random() * 6,
          life: 0,
          maxLife: 34 + Math.random() * 14,
          tinted: false,
          seed: Math.random() * 10,
        });
      }
      if (nextT >= 52) {
        this.cannonState = 'IDLE';
        this.cannonTimer = 0;
        this.cannonCooldown = 54 + Math.random() * 36;
      }
    }
  },

  updateProjectiles(dt: number, player: PlayerInterface) {
    const gy = GY();

    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life += dt;
      sh.prevX = sh.x;
      sh.prevY = sh.y;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.rotVel * dt;

      sh.trail.push({ x: sh.x, y: sh.y });
      if (sh.trail.length > 7) sh.trail.shift();

      // Trailing sparks & dark smoke specks along the screaming flight path
      if (Math.random() < 0.85) {
        Effects.spawnParticles(sh.x, sh.y, TONE_HEX[sh.tone].mid, 1, 1.2, 1.6, 0.04);
      }

      // 1. Reflected YELLOW scrap smashing straight back into turret core (swept test!)
      if (sh.reflected && !sh.hitBoss) {
        const coreDist = distPointToSegment(
          this.corePos!.x,
          this.corePos!.y + 8,
          sh.prevX,
          sh.prevY,
          sh.x,
          sh.y
        );
        if (coreDist <= 68) {
          sh.hitBoss = true;
          this.shells.splice(i, 1);
          this.cannonRecoil = Math.max(this.cannonRecoil, 16);
          this.shellKickVelX -= 2.2;
          this.shellKickPitchVel -= 0.025;
          this.antennaVel += 0.55;
          Effects.triggerHitStop(7, 8);
          Effects.triggerImpactFrame(2);
          this.spawnImpactBurst(sh.x, sh.y, Math.atan2(sh.vy, sh.vx), 'YELLOW', false);
          this.applyGimmickDamage(340, 48, sh.x, sh.y, '跳弾粉砕 340!!', '#ffe055', 25);
          continue;
        }
      }

      // 2. Unreflected scrap hitting player (swept test prevents tunneling at 17-20 px/f!)
      if (!sh.reflected) {
        const pDist = distPointToSegment(
          player.x,
          player.y - 14,
          sh.prevX,
          sh.prevY,
          sh.x,
          sh.y
        );
        if (pDist <= sh.radius + 14) {
          const canParry = sh.tone === 'YELLOW';
          const kDir = sh.vx >= 0 ? 1 : -1;
          const prevHp = player.hp;
          const prevInv = player.invulnTimer;
          // Damage ratios based on RED (26): YELLOW = 1.5x (39), RED = 1.0x (26), PURPLE = 0.8x (21)
          const baseRedDmg = 26;
          const shellDmg =
            sh.tone === 'YELLOW'
              ? Math.round(baseRedDmg * 1.5)
              : sh.tone === 'PURPLE'
                ? Math.round(baseRedDmg * 0.8)
                : baseRedDmg;
          player.receiveAttack(
            shellDmg,
            kDir,
            sh.x,
            sh.y,
            canParry,
            this,
            canParry
              ? () => {
                  sh.reflected = true;
                  const ang = Math.atan2(this.corePos!.y + 6 - sh.y, this.corePos!.x - sh.x);
                  sh.vx = Math.cos(ang) * 20.5;
                  sh.vy = Math.sin(ang) * 20.5;
                  sh.prevX = sh.x;
                  sh.prevY = sh.y;
                  sh.life = 0;
                  sh.trail = [{ x: sh.x, y: sh.y }];
                  sh.rotVel *= -1.6;
                  Effects.addShockwave(sh.x, sh.y, '#ffe055', 70, 4);
                  Effects.spawnFloatingText(sh.x, sh.y - 22, '跳弾!!', '#ffe055', 22);
                }
              : null,
            sh.tone === 'PURPLE'
              ? { purpleGuardBreak: true, stunFrames: 42, knockSpeedX: 7.4, knockSpeedY: -3.0 }
              : sh.tone === 'RED'
                ? { knockSpeedX: 7.2, knockSpeedY: -3.2 }
                : { knockSpeedX: 5.8, knockSpeedY: -2.4 }
          );
          if (sh.reflected) continue;

          const blocked = prevInv <= 0 && (player.state === 'GUARD' || player.state === 'PARRY');
          if (
            player.hp < prevHp ||
            blocked ||
            player.state === 'GUARD_BREAK' ||
            (prevInv <= 0 && !canParry)
          ) {
            this.spawnImpactBurst(sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.tone, false);
            this.shells.splice(i, 1);
            continue;
          }
        }
      }

      // 3. Swept ground impact or arena bounds exit
      if (sh.y >= gy - 4) {
        const hitT =
          Math.abs(sh.y - sh.prevY) > 0.01 ? clamp((gy - 4 - sh.prevY) / (sh.y - sh.prevY), 0, 1) : 1;
        const ix = sh.prevX + (sh.x - sh.prevX) * hitT;
        this.spawnImpactBurst(ix, gy - 4, Math.atan2(sh.vy, sh.vx), sh.tone, true);
        this.shells.splice(i, 1);
        continue;
      }
      if (sh.x < -100 || sh.x > WW() + 100 || sh.y < -120 || sh.life > 180) {
        this.shells.splice(i, 1);
      }
    }
  },

  update(dt: number, player: PlayerInterface) {
    this.initSprites();
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.turnCooldown > 0) this.turnCooldown = Math.max(0, this.turnCooldown - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 18 * dt);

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

    // Stagger state (earned via reflected yellow shells / heavy breaks!)
    if (this.state === 'STAGGER') {
      this.staggerTimer += dt;
      this.vx = lerp(this.vx, 0, Math.min(1, 0.15 * dt));
      if (this.staggerTimer >= 150) {
        this.state = 'IDLE';
        this.staggerTimer = 0;
        this.fatalTaken = false;
      }
      this.corePos!.x = this.x + this.facing * (-34 + this.shellShiftX + this.shellKickX);
      this.corePos!.y = gy - 86 + this.bodyBounce + this.shellHeaveY + this.shellKickY;
      this.headPos!.x = this.x + this.facing * 134;
      this.headPos!.y = gy - 25;
      this.updateProjectiles(dt, player);
      this.updateVisuals(dt);
      return;
    }

    this.updatePosture!(dt);

    const dx = player.x - this.x;
    const absDx = Math.abs(dx);

    // Facing turn (never snap mid-aim charge lock)
    const canTurn =
      this.turnCooldown <= 0 &&
      absDx > 110 &&
      !(this.cannonState === 'AIM_CHARGE' && this.cannonTimer >= this.cannonLockAt - 12);
    if (canTurn) {
      const desiredDir = dx >= 0 ? 1 : -1;
      if (desiredDir !== this.facing) {
        this.facing = desiredDir;
        this.turnCooldown = 78;
        this.cannonSpringVel += 0.02;
        this.antennaVel -= 0.14;
      }
    }

    // Slow snail crawl locomotion (backs off gently when player hugs too close for cannon depression)
    this.modeTimer -= dt;
    if (this.modeTimer <= 0) {
      if (absDx < 220) {
        this.moveMode = 'RETREAT';
        this.modeTimer = 65 + Math.random() * 40;
      } else if (absDx > 390) {
        this.moveMode = 'ADVANCE';
        this.modeTimer = 85 + Math.random() * 45;
      } else if (this.moveMode === 'PAUSE') {
        this.moveMode = Math.random() < 0.65 ? 'ADVANCE' : 'RETREAT';
        this.modeTimer = 55 + Math.random() * 40;
      } else {
        this.moveMode = 'PAUSE';
        this.modeTimer = 50 + Math.random() * 40;
      }
    }

    let targetVx = 0;
    const crawlStride = 0.78 + 0.36 * (0.5 + 0.5 * Math.sin(this.crawlPhase + 0.25));
    if (this.moveMode === 'ADVANCE' && absDx > 240) {
      targetVx = this.facing * 0.46 * crawlStride;
    } else if (this.moveMode === 'RETREAT' && absDx < 360) {
      targetVx = -this.facing * 0.34 * crawlStride;
    }
    // Let recoil velocity push the heavy tank back smoothly before crawl damping resumes
    const vxBlend = this.cannonState === 'RECOIL_RECOVER' && this.cannonTimer < 22 ? 0.055 : 0.08;
    this.vx = lerp(this.vx, targetVx, Math.min(1, vxBlend * dt));

    const prevVx = this.vx;
    const prevX = this.x;
    this.x = clamp(this.x + this.vx * dt, 175, WW() - 175);
    const movedDx = this.x - prevX;
    const isMoving = Math.abs(movedDx) > 0.02;
    this.state = isMoving ? 'MOVE' : 'IDLE';

    // Drive wheel rotation, tread scrolling & peristaltic crawl wave strictly from actual travel
    const speedRatio = clamp(Math.abs(this.vx) / 0.46, 0, 1);
    this.crawlSpeed = lerp(this.crawlSpeed, isMoving ? speedRatio : 0, Math.min(1, 0.12 * dt));
    this.crawlAmp = lerp(
      this.crawlAmp,
      isMoving && this.cannonState !== 'RECOIL_RECOVER' ? clamp(speedRatio * 1.15, 0.35, 1) : 0,
      Math.min(1, (isMoving ? 0.09 : 0.08) * dt)
    );
    if (isMoving) {
      this.crawlPhase += ((movedDx * this.facing) / 0.46) * 0.045;
    }
    this.treadPhase += movedDx * this.facing * 0.16;

    // Coupled heavy tank shell motion riding the snail back
    const midSample = sampleSnailDeform(0.32, this.crawlPhase, this.crawlAmp, this.breathPhase);
    const rearSample = sampleSnailDeform(0.18, this.crawlPhase, this.crawlAmp, this.breathPhase);
    const frontSample = sampleSnailDeform(0.5, this.crawlPhase, this.crawlAmp, this.breathPhase);
    this.shellShiftX = lerp(this.shellShiftX, midSample.dx * 0.72, Math.min(1, 0.12 * dt));
    this.shellHeaveY = lerp(this.shellHeaveY, midSample.dy * 0.65, Math.min(1, 0.14 * dt));
    const slopeTilt = Math.atan2(frontSample.dy - rearSample.dy, 102) * 0.55;
    this.shellRoll = lerp(
      this.shellRoll,
      slopeTilt + Math.cos(this.crawlPhase) * 0.011 * this.crawlAmp,
      Math.min(1, 0.1 * dt)
    );

    // Heavy spring physics for tank-shell kickback (massive damped thump!)
    this.shellKickVelX += (-this.shellKickX * 0.075 - this.shellKickVelX * 0.24) * dt;
    this.shellKickX = clamp(this.shellKickX + this.shellKickVelX * dt, -18, 6);
    this.shellKickVelY += (-this.shellKickY * 0.11 - this.shellKickVelY * 0.26) * dt;
    this.shellKickY = clamp(this.shellKickY + this.shellKickVelY * dt, -9, 6);
    this.shellKickPitchVel += (-this.shellKickPitch * 0.08 - this.shellKickPitchVel * 0.24) * dt;
    this.shellKickPitch = clamp(this.shellKickPitch + this.shellKickPitchVel * dt, -0.2, 0.12);
    this.bodySquash = lerp(this.bodySquash, 0, Math.min(1, 0.12 * dt));

    const targetBounce = isMoving
      ? Math.sin(this.crawlPhase * 2 - 0.6) * 0.75 * speedRatio
      : Math.sin(this.breathPhase) * 0.65;
    this.bodyBounce = lerp(this.bodyBounce, targetBounce, Math.min(1, 0.18 * dt));

    const targetPitch =
      -this.vx * this.facing * 0.016 +
      this.shellRoll +
      this.aimHullTilt +
      this.shellKickPitch +
      (isMoving
        ? Math.cos(this.crawlPhase - 0.5) * 0.008
        : Math.sin(this.breathPhase * 0.7) * 0.005);
    const prevPitch = this.bodyPitch;
    this.bodyPitch = lerp(this.bodyPitch, targetPitch, Math.min(1, 0.18 * dt));

    // Main cannon hydraulic elevation & heavy damped recoil slide
    const pitchImpulse = (this.bodyPitch - prevPitch) * 0.65;
    const isAiming = this.cannonState === 'AIM_CHARGE';
    const restCannon = isAiming
      ? this.cannonAimTarget
      : -0.14 +
        (isMoving
          ? Math.sin(this.crawlPhase - 0.8) * 0.016 * speedRatio
          : Math.sin(this.breathPhase * 0.8) * 0.008);
    const springK = isAiming ? 0.28 : 0.075;
    const springD = isAiming ? 0.44 : 0.24;
    const springForce =
      (restCannon - this.cannonAngle) * springK -
      this.cannonSpringVel * springD -
      pitchImpulse * (isAiming ? 0.25 : 0.65);
    this.cannonSpringVel += springForce * dt;
    this.cannonAngle = clamp(
      this.cannonAngle + this.cannonSpringVel * dt,
      CANNON_MIN_ANGLE,
      CANNON_MAX_ANGLE
    );

    // Heavy hydraulic recovery after firing (faster cycle during 3-shot burst so 36f cadence snaps cleanly!)
    const recK = this.cannonBurstShot ? 0.14 : 0.068;
    const recD = this.cannonBurstShot ? 0.32 : 0.25;
    this.cannonRecoilVel += (-this.cannonRecoil * recK - this.cannonRecoilVel * recD) * dt;
    this.cannonRecoil = clamp(this.cannonRecoil + this.cannonRecoilVel * dt, 0, CANNON_MAX_RECOIL);

    // Whip antenna spring sway with acceleration & blast shock
    const accelKick = (this.vx - prevVx) * this.facing * -0.55;
    const antRest = -0.04 + Math.sin(this.breathPhase * 1.4) * 0.045;
    this.antennaVel += ((antRest - this.antennaAngle) * 0.11 - this.antennaVel * 0.18 + accelKick) * dt;
    this.antennaAngle = clamp(this.antennaAngle + this.antennaVel * dt, -0.78, 0.62);

    // Subtle directional lean of the eyeless glowing upper tentacles
    const eyeBaseX = this.x + this.facing * 134;
    const eyeBaseY = gy - 32;
    const targetLookDy = player.y - 16 - eyeBaseY;
    const targetLookDx = Math.max(54, Math.abs(player.x - eyeBaseX));
    const targetStalkAngle = clamp(Math.atan2(targetLookDy, targetLookDx) * 0.22, -0.2, 0.14);
    this.stalkLookAngle = lerp(this.stalkLookAngle, targetStalkAngle, Math.min(1, 0.08 * dt));

    // Ambient exhaust smoke puffs from twin rear smokestacks
    this.puffTimer += dt;
    const puffInterval = this.cannonState === 'AIM_CHARGE' ? 8 : isMoving ? 15 : 24;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pipe =
        Math.random() < 0.55 ? { ox: rearDir * 121, oy: -106 } : { ox: rearDir * 112, oy: -115 };
      this.exhaustPuffs.push({
        x: this.x + pipe.ox + this.facing * (this.shellShiftX + this.shellKickX),
        y: gy + pipe.oy + this.bodyBounce + this.shellHeaveY + this.shellKickY,
        vx: rearDir * (0.44 + Math.random() * 0.28) - this.vx * 0.2,
        vy: -(0.7 + Math.random() * 0.42),
        size: isMoving || this.cannonState === 'AIM_CHARGE' ? 9 : 6,
        maxSize: isMoving || this.cannonState === 'AIM_CHARGE' ? 20 + Math.random() * 6 : 13 + Math.random() * 4,
        life: 0,
        maxLife: 54 + Math.random() * 20,
        tinted: Math.random() < 0.42,
        seed: Math.random() * 10,
      });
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
    if (isMoving && this.trailTimer >= 12) {
      this.trailTimer = 0;
      this.slimeTrail.push({
        x: this.x + this.facing * (-148 + tailDeform.dx + (Math.random() - 0.5) * 6),
        w: 14 + Math.random() * 10,
        life: 0,
        maxLife: 165,
        hasGlint: Math.random() < 0.55,
      });
    }

    this.corePos!.x = this.x + this.facing * (-34 + this.shellShiftX + this.shellKickX);
    this.corePos!.y = gy - 86 + this.bodyBounce + this.shellHeaveY + this.shellKickY;
    this.headPos!.x = this.x + this.facing * (134 + headDeform.dx);
    this.headPos!.y = gy - 25 + headDeform.dy * 0.65;

    // Run focused Junk Cannon AI & update projectiles
    this.updateCannonAI(dt, player);
    this.updateProjectiles(dt, player);
    this.updateVisuals(dt);
  },

  draw(ctx: CanvasRenderingContext2D) {
    this.initSprites();
    const sp = sprites!;
    const gy = GY();
    const dir = this.facing;
    const bounce = this.bodyBounce;
    const pitch = this.bodyPitch;
    const flashing = this.hitFlash > 0;

    // 1. Fading wet slime trail on road behind tail
    if (this.slimeTrail.length > 0) {
      ctx.save();
      for (const tr of this.slimeTrail) {
        const a = clamp(1 - tr.life / tr.maxLife, 0, 1);
        ctx.globalAlpha = a * 0.72;
        ctx.fillStyle = PAL.slimeDark;
        ctx.fillRect(Math.round(tr.x - tr.w / 2), gy - 2, Math.round(tr.w), 3);
        ctx.fillStyle = PAL.slimeLight;
        ctx.fillRect(Math.round(tr.x - tr.w * 0.35), gy - 2, Math.round(tr.w * 0.7), 1);
        if (tr.hasGlint) {
          ctx.fillStyle = PAL.slimeSpec;
          ctx.fillRect(Math.round(tr.x - 1), gy - 2, 3, 1);
        }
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
        x: bodyX + px + s.dx,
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

    // 3. Exhaust smoke clouds (drawn behind/around hull)
    for (const p of this.exhaustPuffs) {
      drawPixelSmoke(ctx, p);
    }

    // Body local transform: +X is forward, y=0 is GROUND
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(this.x), Math.round(gy));
    ctx.scale(dir, 1);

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
      const steps = Math.max(14, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 0.65));
      const spineCount = steps + 1;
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
        _tSpineX[i] = x;
        _tSpineY[i] = y;
        _tSpineNx[i] = -dy / dlen;
        _tSpineNy[i] = dx / dlen;
        _tSpineR[i] = lerp(rStart, rEnd, t) + flare;
        _tSpineT[i] = t;
      }

      // Zero-allocation polygon builder & integer scanline fill (100% pixel-identical!)
      const fillBandFromOffsets = (
        leftOff: number,
        rightOff: number,
        isAbsoluteWidth: boolean,
        minT: number,
        color: string,
        maxYClip = Infinity
      ) => {
        let count = 0;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < spineCount; i++) {
          if (_tSpineT[i] < minT) continue;
          const r = _tSpineR[i];
          const lw = isAbsoluteWidth ? r + leftOff : r * leftOff;
          const py = _tSpineY[i] - _tSpineNy[i] * lw;
          _tPolyX[count] = _tSpineX[i] - _tSpineNx[i] * lw;
          _tPolyY[count] = py;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
          count++;
        }
        for (let i = spineCount - 1; i >= 0; i--) {
          if (_tSpineT[i] < minT) continue;
          const r = _tSpineR[i];
          const rw = isAbsoluteWidth ? r + rightOff : r * rightOff;
          const py = _tSpineY[i] + _tSpineNy[i] * rw;
          _tPolyX[count] = _tSpineX[i] + _tSpineNx[i] * rw;
          _tPolyY[count] = py;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
          count++;
        }
        if (count < 3) return;
        const yStart = Math.floor(minY);
        const yEnd = Math.min(Math.ceil(maxY), Math.floor(maxYClip));
        ctx.fillStyle = color;
        for (let y = yStart; y <= yEnd; y++) {
          const py = y + 0.5;
          let xCount = 0;
          for (let i = 0, j = count - 1; i < count; j = i++) {
            const y1p = _tPolyY[i];
            const y2p = _tPolyY[j];
            if ((y1p <= py && y2p > py) || (y2p <= py && y1p > py)) {
              const x1p = _tPolyX[i];
              _tScanXs[xCount++] = x1p + ((py - y1p) * (_tPolyX[j] - x1p)) / (y2p - y1p);
            }
          }
          // Tiny insertion sort (xCount is almost always 2..4)
          for (let a = 1; a < xCount; a++) {
            const val = _tScanXs[a];
            let b = a - 1;
            while (b >= 0 && _tScanXs[b] > val) {
              _tScanXs[b + 1] = _tScanXs[b];
              b--;
            }
            _tScanXs[b + 1] = val;
          }
          for (let k = 0; k + 1 < xCount; k += 2) {
            const xa = Math.round(_tScanXs[k]);
            const xb = Math.round(_tScanXs[k + 1]);
            if (xb >= xa) ctx.fillRect(xa, y, xb - xa + 1, 1);
          }
        }
      };

      const outlineMaxY = !isFar && !isMouthFeeler ? nearBrowY : Infinity;
      const outlineMinT = isFar ? 0 : isMouthFeeler ? 0.24 : 0;

      fillBandFromOffsets(1.0, 1.0, true, outlineMinT, PAL.outlineSlime, outlineMaxY);
      if (isMouthFeeler) {
        const endIdx = spineCount - 1;
        const or = Math.round(_tSpineR[endIdx] + 1);
        ctx.fillStyle = PAL.outlineSlime;
        ctx.fillRect(Math.round(_tSpineX[endIdx] - or), Math.round(_tSpineY[endIdx] - or + 1), or * 2, or * 2 - 1);
      }

      if (isFar) {
        fillBandFromOffsets(1.0, 1.0, false, 0, flashing ? PAL.slimeLight : PAL.slimeDark);
        fillBandFromOffsets(1.0, 0.35, false, 0, flashing ? PAL.slimeHi : PAL.slimeMid);
        fillBandFromOffsets(1.0, -0.35, false, 0.08, flashing ? PAL.slimeSpec : PAL.slimeLight);
      } else if (isMouthFeeler) {
        fillBandFromOffsets(1.0, 1.0, false, 0.22, flashing ? PAL.slimeLight : PAL.slimeDark);
        fillBandFromOffsets(1.0, 0.25, false, 0, flashing ? PAL.slimeHi : PAL.slimeMid);
        fillBandFromOffsets(1.0, -0.35, false, 0.38, flashing ? PAL.slimeSpec : PAL.slimeLight);
      } else {
        fillBandFromOffsets(1.0, 1.0, false, 0.14, flashing ? PAL.slimeLight : PAL.slimeDark, nearBrowY);
        fillBandFromOffsets(1.0, 0.45, false, 0, flashing ? PAL.slimeHi : PAL.slimeLight);
        fillBandFromOffsets(1.0, -0.15, false, 0.12, flashing ? PAL.slimeSpec : PAL.slimeHi);
      }
    };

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
      const recoilWhip = -this.shellKickPitch * 0.9;
      const ang = baseAng + this.stalkLookAngle * 0.4 + wave + crawlNod + recoilWhip;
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
      const glowPulse = (isFar ? 0.16 : 0.22) + Math.sin(this.breathPhase * 1.65 + phaseOffset) * 0.08;
      const gx = Math.round(tipX);
      const gy2 = Math.round(tipY);
      ctx.fillStyle = `rgba(56, 240, 184, ${glowPulse.toFixed(2)})`;
      ctx.fillRect(gx - 5, gy2 - 6, 10, 12);
      ctx.fillRect(gx - 6, gy2 - 5, 12, 10);
      ctx.globalCompositeOperation = 'source-over';

      const orb = isFar ? sp.eyeOrbBack : sp.eyeOrbFront;
      ctx.drawImage(orb, Math.round(tipX - orb.width / 2), Math.round(tipY - orb.height / 2));
      ctx.restore();
    };

    const farEyeRoot = mapBodyPoint(279, 34);
    const farFeelerRoot = mapBodyPoint(291, 49);
    const nearFeelerRoot = mapBodyPoint(286, 53);
    const nearEyeRoot = mapBodyPoint(269, 33);

    // 4. SNAIL BODY (subtle squash on cannon recoil shock!)
    const snailImg = flashing ? sp.flash.snailBody : sp.snailBody;
    ctx.save();
    if (this.bodySquash > 0.002) {
      ctx.scale(1 + this.bodySquash * 0.55, 1 - this.bodySquash);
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
      ctx.drawImage(snailImg, bodyX, bodyY);
    } else {
      // Merge adjacent 2px columns that share identical integer (destH, 1:1 width) -> 100% identical pixels, ~8x fewer drawImage calls!
      const sliceW = 2;
      const bodyW = snailImg.width;
      let prevX = Math.round(bodyX + sampleSnailDeform(0, crawlPhase, crawlAmp, breathPhase).dx);
      let runSx = -1;
      let runSrcW = 0;
      let runDestX = 0;
      let runDestW = 0;
      let runDestH = -1;
      for (let sx = 0; sx < bodyW; sx += sliceW) {
        const nextSx = Math.min(bodyW, sx + sliceW);
        const curSrcW = nextSx - sx;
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
        if (
          runSx >= 0 &&
          destH === runDestH &&
          curSrcW === sliceW &&
          destW === curSrcW &&
          runDestW === runSrcW &&
          prevX === runDestX + runDestW
        ) {
          runSrcW += curSrcW;
          runDestW += destW;
        } else {
          if (runSx >= 0) {
            ctx.drawImage(snailImg, runSx, 0, runSrcW, bodyH, runDestX, bodyBottom - runDestH, runDestW, runDestH);
          }
          runSx = sx;
          runSrcW = curSrcW;
          runDestX = prevX;
          runDestW = destW;
          runDestH = destH;
        }
        prevX = nextX;
      }
      if (runSx >= 0) {
        ctx.drawImage(snailImg, runSx, 0, runSrcW, bodyH, runDestX, bodyBottom - runDestH, runDestW, runDestH);
      }
    }
    ctx.restore();

    // 5. HEAVY BATTLE-TANK SHELL (includes heavy kickback offsets & hull pitch!)
    const shellTilt = -0.075 + pitch;
    const shellX = Math.round(-32 + this.shellShiftX + this.shellKickX);
    const shellY = Math.round(-48 + bounce + this.shellHeaveY + this.shellKickY);

    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);

    // 5a. Far exhaust smokestack
    ctx.save();
    ctx.translate(-74, -31);
    ctx.rotate(-0.2);
    ctx.drawImage(sp.exhaustFar, -12, -40);
    ctx.restore();

    // 5b. Long stepped main cannon (exact shared pivot + recoil slide!)
    ctx.save();
    ctx.translate(34, -61);
    ctx.rotate(this.cannonAngle);
    ctx.translate(-this.cannonRecoil, 0);
    ctx.drawImage(flashing ? sp.flash.mainCannon : sp.mainCannon, -12, -15);
    // Glowing charging ports along barrel & slotted muzzle brake matching cannon tone!
    if (this.cannonState === 'AIM_CHARGE' && this.chargeRatio > 0.02) {
      const tc = TONE_HEX[this.cannonTone];
      const cr = this.chargeRatio;
      ctx.fillStyle = tc.mid;
      ctx.globalAlpha = clamp(0.35 + cr * 0.65, 0, 1);
      // Glowing brake ports matching exact mainCannon sprite slots (x=108..112, 117..121 -> local 96..100, 105..109)
      ctx.fillRect(96, -3, 4, 6);
      ctx.fillRect(105, -3, 4, 6);
      // Energy pulse climbing along barrel toward muzzle
      const pulseX = Math.round(28 + cr * 76);
      ctx.fillRect(pulseX, -3, 12, 6);
      ctx.fillStyle = tc.core;
      ctx.fillRect(105, -1, 4, 2);
      ctx.fillRect(111, -3, 5, 6);
    }
    ctx.restore();

    // 5c. Tank hull + turret + cupola
    ctx.save();
    ctx.drawImage(flashing ? sp.flash.tankShell : sp.tankShell, -TANK_CX, -TANK_CY);
    if (this.cannonState === 'AIM_CHARGE' && this.chargeRatio > 0.05) {
      ctx.fillStyle = TONE_HEX[this.cannonTone].mid;
      ctx.globalAlpha = clamp(0.25 + this.chargeRatio * 0.55, 0, 0.85);
      ctx.fillRect(-53, -72, 21, 16);
    }
    ctx.restore();

    // 5d. Track housing + scrolling tread lugs + 5 rotating roadwheels
    const trackX = -TANK_CX;
    const trackY = -12;
    ctx.save();
    ctx.drawImage(flashing ? sp.flash.trackFrame : sp.trackFrame, trackX, trackY);

    const treadOff = ((this.treadPhase * 5.2) % 7 + 7) % 7;
    ctx.fillStyle = flashing ? PAL.ironSpec : PAL.ironLight;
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

    const wheelImg = flashing ? sp.flash.roadWheel : sp.roadWheel;
    for (let i = 0; i < ROADWHEEL_CENTERS.length; i++) {
      const wc = ROADWHEEL_CENTERS[i];
      ctx.save();
      ctx.translate(trackX + wc.x, trackY + wc.y);
      ctx.rotate(this.treadPhase * 0.72 + i * 0.35);
      ctx.drawImage(wheelImg, -11, -11);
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
    ctx.drawImage(flashing ? sp.flash.exhaustNear : sp.exhaustNear, -12, -40);
    ctx.restore();

    // 5g. Side armor skirts
    ctx.save();
    ctx.drawImage(flashing ? sp.flash.sideSkirts : sp.sideSkirts, -TANK_CX, -33);
    ctx.restore();

    ctx.restore(); // end tank-shell transform

    // Subtle grounded grip pulses along sole fringe
    if (crawlAmp > 0.08) {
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

    // 6 & 7. NEAR-side appendages
    ctx.save();
    if (this.bodySquash > 0.002) {
      ctx.scale(1 + this.bodySquash * 0.55, 1 - this.bodySquash);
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

    // 9. Ground shockwave dust puffs
    for (const dp of this.dustPuffs) {
      const a = 1 - Math.pow(dp.life / dp.maxLife, 1.4);
      ctx.save();
      ctx.globalAlpha = clamp(a * 0.85, 0, 0.85);
      ctx.fillStyle = dp.color;
      const r = Math.round(dp.r);
      ctx.fillRect(Math.round(dp.x - r), Math.round(dp.y - r * 0.72), r * 2, Math.round(r * 1.44));
      ctx.fillStyle = '#9c907b';
      ctx.globalAlpha = clamp(a * 0.35, 0, 0.35);
      ctx.fillRect(Math.round(dp.x - r * 0.65), Math.round(dp.y - r * 0.52), Math.round(r * 1.3), Math.round(r * 0.5));
      ctx.restore();
    }

    // 10. Giant muzzle blast cones & twin side-vent brake flame jets!
    for (const mb of this.muzzleBlasts) {
      const p = mb.life / mb.maxLife;
      const shrink = 1 - p * 0.78;
      const tc = TONE_HEX[mb.tone];
      ctx.save();
      ctx.globalAlpha = clamp(1 - p * p, 0, 1);

      // Main forward stepped blast cone along exact barrel axis
      ctx.save();
      ctx.translate(Math.round(mb.x), Math.round(mb.y));
      ctx.rotate(mb.ang);
      const coneLen = Math.round((78 + (1 - p) * 24) * shrink);
      const coneW = Math.round(32 * shrink);
      // Outer soot/orange flare
      ctx.fillStyle = '#ff6622';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(coneLen * 0.45, -coneW);
      ctx.lineTo(coneLen, 0);
      ctx.lineTo(coneLen * 0.45, coneW);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      // Mid shell-tone blast flame
      ctx.fillStyle = tc.mid;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(coneLen * 0.38, -coneW * 0.66);
      ctx.lineTo(coneLen * 0.85, 0);
      ctx.lineTo(coneLen * 0.38, coneW * 0.66);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
      // Blazing white core spike
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(coneLen * 0.3, -coneW * 0.32);
      ctx.lineTo(coneLen * 0.62, 0);
      ctx.lineTo(coneLen * 0.3, coneW * 0.32);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Twin perpendicular brake-port flame jets shooting straight out of muzzle vents!
      const drawPortJets = (px: number, py: number, scale: number) => {
        ctx.save();
        ctx.translate(Math.round(px), Math.round(py));
        ctx.rotate(mb.ang);
        const jetL = Math.round(34 * scale * shrink);
        const jetW = Math.round(6 * shrink);
        for (const sgn of [-1, 1]) {
          ctx.fillStyle = '#ff7722';
          ctx.beginPath();
          ctx.moveTo(-jetW, 0);
          ctx.lineTo(-jetW * 0.3, sgn * jetL);
          ctx.lineTo(jetW * 0.6, sgn * jetL * 0.55);
          ctx.lineTo(jetW, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = tc.core;
          ctx.beginPath();
          ctx.moveTo(-jetW * 0.45, 0);
          ctx.lineTo(0, sgn * jetL * 0.62);
          ctx.lineTo(jetW * 0.4, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };
      drawPortJets(mb.portAX, mb.portAY, 0.85);
      drawPortJets(mb.portBX, mb.portBY, 1.15);

      ctx.restore();
    }

    // 11. Subtle barrel-aligned laser/heat sightline during real windup (teaches straight trajectory + parry timing!)
    if (this.cannonState === 'AIM_CHARGE' && this.chargeRatio > 0.12 && !this.cannonFired) {
      const c = this.getCannonCoords();
      const tc = TONE_HEX[this.cannonTone];
      const cr = this.chargeRatio;
      const beamLen = 520;
      const endX = c.muzzleX + c.ax * beamLen;
      const endY = c.muzzleY + c.ay * beamLen;
      ctx.save();
      ctx.strokeStyle = `${tc.glow}${(0.16 + cr * 0.44).toFixed(2)})`;
      ctx.lineWidth = cr > 0.78 ? 3 : 1.5;
      ctx.setLineDash(cr > 0.78 ? [] : [8, 6]);
      ctx.beginPath();
      ctx.moveTo(c.muzzleX, c.muzzleY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 12. Rotating pixel-art JUNK / SCRAP projectiles wrapped in vibrant 3-color aura!
    for (const sh of this.shells) {
      const tc = sh.reflected
        ? { rim: '#ffffff', mid: '#ffe044', core: '#ffffff', glow: 'rgba(255, 224, 68,' }
        : TONE_HEX[sh.tone];
      const spr = sp.scrapSprites[sh.spriteIdx % sp.scrapSprites.length];

      // 12a. Blistering high-speed streak ribbon behind scrap debris
      if (sh.trail.length >= 2) {
        const tail = sh.trail[0];
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = `${tc.glow}0.32)`;
        ctx.lineWidth = 24;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(sh.x, sh.y);
        ctx.stroke();

        ctx.strokeStyle = `${tc.glow}0.62)`;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(sh.x, sh.y);
        ctx.stroke();

        ctx.strokeStyle = tc.core;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo((tail.x + sh.x) * 0.5, (tail.y + sh.y) * 0.5);
        ctx.lineTo(sh.x, sh.y);
        ctx.stroke();
        ctx.restore();
      }

      // 12b. Pulsing aura halo around the junk sprite (clearly communicates parry color!)
      const sx = Math.round(sh.x);
      const sy = Math.round(sh.y);
      const pulse = 1 + Math.sin(sh.life * 0.9) * 0.14;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `${tc.glow}0.36)`;
      ctx.beginPath();
      ctx.arc(sx, sy, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = tc.mid;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 17 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';

      // 12c. Crisp rotated pixel-art scrap chunk in the center!
      ctx.translate(sx, sy);
      ctx.rotate(sh.rot);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spr, Math.round(-spr.width / 2), Math.round(-spr.height / 2));
      ctx.restore();
    }

    // 13. Muzzle telegraph ring & glint cross (exact barrel tip alignment!)
    if (this.cannonState === 'AIM_CHARGE' && this.chargeRatio > 0.01 && !this.cannonFired) {
      const c = this.getCannonCoords();
      BossUtil.drawTelegraphRing(ctx, c.muzzleX, c.muzzleY, this.chargeRatio, this.cannonTone);
      if (this.chargeRatio > 0.72) {
        BossUtil.drawWindupCross(ctx, c.muzzleX, c.muzzleY, this.cannonTone);
      }
    }

    // 14. Fatal strike reticle when stance-broken
    if (this.isFatalReady!()) {
      const fp = this.getFatalPos!();
      BossUtil.drawFatalMarker(ctx, fp.x, fp.y);
    }
  },
};

