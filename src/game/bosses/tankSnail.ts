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
  trackBelt: HTMLCanvasElement;
  apertureLip: HTMLCanvasElement;
  spiralHub: HTMLCanvasElement;
  mainCannon: HTMLCanvasElement;
  exhaustFar: HTMLCanvasElement;
  exhaustNear: HTMLCanvasElement;
  snailBody: HTMLCanvasElement;
  eyeOrbFront: HTMLCanvasElement;
  eyeOrbBack: HTMLCanvasElement;
}

let sprites: TankSnailSprites | null = null;

// Crisp hand-crafted cel-shaded pixel-art palette matched closely to reference
const PAL = {
  outlineIron: '#0d0c11',
  ironDeep: '#181a21',
  ironDark: '#262b35',
  ironMid: '#3d4554',
  ironLight: '#5a6678',
  ironHi: '#8595a8',
  ironSpec: '#b0bfd0',

  rustDeep: '#3d1914',
  rustDark: '#6b2819',
  rustMid: '#a8411f',
  rustLight: '#d45a28',
  rustHi: '#e67e42',

  brassDark: '#7a5a26',
  brassMid: '#b58b3a',

  outlineSlime: '#051a18',
  slimeDeep: '#0a332f',
  slimeDark: '#125950',
  slimeMid: '#239680',
  slimeLight: '#38c7aa',
  slimeHi: '#7cf2d0',
  slimeSpec: '#d2fff3',
  footFringeDark: '#69c292',
  footFringe: '#a8e89e',
  footFringeHi: '#d9f7b8',

  glowDeep: '#197865',
  glowMid: '#42f2b8',
  glowCore: '#e2fff6',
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

/** Snap anti-aliased Bezier alpha edges to crisp pixel-art opacity before outlining. */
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

/** Angular, stepped pixel-art corrosion patch. */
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

function buildTankSnailSprites(): TankSnailSprites {
  // ------------------------------------------------------------------
  // 1. TALL, CHUNKY HEAVY BATTLE-TANK SHELL (200 x 146, pivot (100, 104))
  //    Reference-matched silhouette:
  //    • Tall heavy angular turret with rear glowing louvers & brass emblem
  //    • Sloped commander cupola with glowing cyan-emerald periscope slit
  //    • Lower armored hull & sloped front glacis with driver slit
  // ------------------------------------------------------------------
  const [tankShell, tsCtx] = makeCanvas(200, 146);

  // Dark inner hull chassis shadow behind wheels & skirts
  fillPoly(
    tsCtx,
    [
      [24, 92],
      [162, 82],
      [166, 118],
      [34, 122],
    ],
    '#0b0d13'
  );

  // --- LOWER HULL & ENGINE DECK (ly = -38..-16 => py = 66..88) ---
  fillPoly(
    tsCtx,
    [
      [22, 68],
      [54, 65],
      [138, 63],
      [168, 77],
      [166, 92],
      [24, 92],
    ],
    PAL.ironDark
  );
  // Top armor deck plane
  fillPoly(
    tsCtx,
    [
      [24, 68],
      [54, 65],
      [138, 63],
      [166, 77],
      [158, 82],
      [26, 82],
    ],
    PAL.ironMid
  );
  // Crisp sky-lit sloped front glacis bevel
  fillPoly(
    tsCtx,
    [
      [132, 63],
      [140, 63],
      [168, 77],
      [158, 81],
    ],
    PAL.ironLight
  );
  drawPixelLine(tsCtx, 138, 64, 166, 77, PAL.ironHi, 2);
  drawPixelLine(tsCtx, 24, 68, 54, 65, PAL.ironLight, 2);

  // Armored dark recessed horizontal shadow strip right above side skirts
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(24, 80, 138, 5);
  tsCtx.fillStyle = PAL.ironLight;
  tsCtx.fillRect(24, 80, 132, 1);

  // Bright cyan-emerald driver's vision slit on front glacis slope
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(131, 74, 13, 5);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(133, 75, 9, 3);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(135, 75, 6, 2);
  tsCtx.fillStyle = PAL.glowCore;
  tsCtx.fillRect(136, 76, 3, 1);

  // Front glacis deck armored headlight/smoke pod cluster (matches ref!)
  fillPoly(
    tsCtx,
    [
      [140, 56],
      [148, 56],
      [153, 62],
      [151, 67],
      [138, 66],
    ],
    PAL.ironDark
  );
  fillEllipse(tsCtx, 147, 61, 3.5, 4, PAL.rustDeep);
  fillEllipse(tsCtx, 147, 61, 2.2, 2.6, PAL.rustMid);
  fillEllipse(tsCtx, 141, 62, 2.5, 2.5, PAL.ironLight);
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(140, 61, 1, 1);

  // Rear engine deck cooling slits
  for (let vy = 70; vy <= 78; vy += 3) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(30, vy, 18, 2);
  }
  drawRivet(tsCtx, 52, 72, false);
  drawRivet(tsCtx, 74, 72, true);
  drawRivet(tsCtx, 118, 70, false);

  // --- TALL, HEAVY, COMMANDING ANGULAR TANK TURRET (ly = -78..-38 => py = 26..66) ---
  fillPoly(
    tsCtx,
    [
      [48, 65],
      [44, 34],
      [52, 26],
      [112, 26],
      [130, 39],
      [133, 64],
    ],
    PAL.ironDark
  );
  // Main lit mid-tone side armor face
  fillPoly(
    tsCtx,
    [
      [50, 58],
      [46, 35],
      [53, 27],
      [110, 27],
      [127, 40],
      [127, 58],
    ],
    PAL.ironMid
  );
  // Strong sky-lit upper sloped turret armor & front cheek
  fillPoly(
    tsCtx,
    [
      [53, 27],
      [110, 27],
      [127, 40],
      [110, 41],
      [50, 36],
    ],
    PAL.ironLight
  );
  fillPoly(
    tsCtx,
    [
      [54, 26],
      [111, 26],
      [116, 31],
      [52, 31],
    ],
    PAL.ironHi
  );
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(58, 26, 48, 1);

  // Bold vertical weld seams dividing bustle, crew turret & front cheek
  drawPixelLine(tsCtx, 77, 28, 77, 64, PAL.outlineIron, 2);
  drawPixelLine(tsCtx, 79, 28, 79, 64, PAL.ironLight, 1);
  drawPixelLine(tsCtx, 108, 28, 111, 64, PAL.outlineIron, 2);
  drawPixelLine(tsCtx, 110, 28, 113, 64, PAL.ironLight, 1);

  // Rear turret bustle cooling louvers with glowing emerald furnace vents
  for (let ly = 36; ly <= 53; ly += 5) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(52, ly, 21, 4);
    if (ly === 41 || ly === 46) {
      tsCtx.fillStyle = PAL.glowDeep;
      tsCtx.fillRect(53, ly + 1, 19, 2);
      tsCtx.fillStyle = PAL.glowMid;
      tsCtx.fillRect(54, ly + 1, 16, 1);
      tsCtx.fillStyle = PAL.glowCore;
      tsCtx.fillRect(56, ly + 1, 5, 1);
      tsCtx.fillRect(64, ly + 1, 4, 1);
    } else {
      tsCtx.fillStyle = PAL.glowDeep;
      tsCtx.fillRect(54, ly + 1, 15, 2);
      tsCtx.fillStyle = PAL.glowMid;
      tsCtx.fillRect(56, ly + 1, 9, 1);
    }
  }

  // Draped wet sunken-ruin algae/moss over top-rear corner of turret bustle
  tsCtx.fillStyle = PAL.slimeDeep;
  tsCtx.fillRect(46, 29, 11, 5);
  tsCtx.fillRect(44, 34, 6, 6);
  tsCtx.fillStyle = PAL.slimeDark;
  tsCtx.fillRect(47, 28, 9, 4);
  tsCtx.fillRect(45, 32, 5, 5);
  tsCtx.fillRect(52, 32, 2, 5);
  tsCtx.fillStyle = PAL.slimeMid;
  tsCtx.fillRect(47, 28, 6, 2);
  tsCtx.fillRect(46, 33, 2, 2);

  // Center turret stowage rail & weathered brass tactical square emblem
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(83, 33, 21, 2);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(84, 32, 19, 1);
  tsCtx.fillStyle = PAL.brassDark;
  tsCtx.fillRect(85, 39, 16, 15);
  tsCtx.fillStyle = PAL.brassMid;
  tsCtx.fillRect(85, 39, 14, 7);
  tsCtx.fillStyle = PAL.ironMid;
  tsCtx.fillRect(92, 41, 2, 11);

  // Crisp bright orange-rust streaks running vertically down turret bolts & seams
  drawRustStreak(tsCtx, 81, 35, 13, 2, true);
  drawRustStreak(tsCtx, 98, 46, 14, 2, true);
  drawRustStreak(tsCtx, 74, 49, 12, 2, false);
  drawRustStreak(tsCtx, 108, 38, 17, 2, true);
  drawRustStreak(tsCtx, 51, 55, 9, 2, false);

  // Heavy Cast-Steel Gun Mantlet Shield on front turret face
  fillPoly(
    tsCtx,
    [
      [117, 34],
      [139, 37],
      [142, 50],
      [138, 63],
      [117, 62],
    ],
    PAL.ironDark
  );
  fillPoly(
    tsCtx,
    [
      [119, 35],
      [138, 38],
      [140, 47],
      [119, 46],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(120, 36, 16, 2);
  drawRivet(tsCtx, 121, 50, false);
  drawRivet(tsCtx, 121, 56, true);
  drawRustStreak(tsCtx, 133, 47, 13, 2, true);

  for (const [rx, ry, r] of [
    [82, 30, false],
    [98, 30, true],
    [82, 58, true],
    [102, 58, false],
    [113, 33, false],
    [114, 57, true],
    [60, 59, false],
  ] as Array<[number, number, boolean]>) {
    drawRivet(tsCtx, rx, ry, r);
  }

  // Dark turret ring seam meeting the hull deck
  tsCtx.fillStyle = PAL.outlineIron;
  tsCtx.fillRect(48, 63, 84, 3);

  // --- COMMANDER CUPOLA ---
  fillPoly(
    tsCtx,
    [
      [71, 26],
      [76, 13],
      [104, 13],
      [109, 26],
    ],
    PAL.ironMid
  );
  fillPoly(
    tsCtx,
    [
      [76, 13],
      [104, 13],
      [107, 18],
      [74, 18],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(78, 11, 23, 3);
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(81, 11, 16, 1);
  // Bright glowing cyan-emerald periscope visor slit
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(91, 17, 12, 4);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(93, 18, 8, 2);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(95, 18, 5, 1);
  tsCtx.fillStyle = PAL.glowCore;
  tsCtx.fillRect(96, 18, 3, 1);
  drawRivet(tsCtx, 78, 21, false);
  drawRivet(tsCtx, 86, 22, true);
  drawRivet(tsCtx, 102, 22, false);

  // Chunky rusted radio antenna socket mount behind cupola
  tsCtx.fillStyle = PAL.rustDark;
  tsCtx.fillRect(68, 18, 6, 7);
  tsCtx.fillStyle = PAL.rustMid;
  tsCtx.fillRect(69, 18, 4, 4);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(69, 16, 4, 2);

  applyPixelOutline(tankShell, PAL.outlineIron);

  const [spiralHub] = makeCanvas(2, 2);

  // ------------------------------------------------------------------
  // 2. EXPOSED CATERPILLAR TRACK & 5 ROADWHEELS (200 x 60, pivot (100, 4))
  //    Drawn directly below the side armor skirts & angled front fender,
  //    rising cleanly toward the front idler sprocket just like reference!
  // ------------------------------------------------------------------
  const [trackBelt, tbCtx] = makeCanvas(200, 60);

  // Outer chunky dark track silhouette polygon wrapping rear sprocket, 5 roadwheels & raised front sprocket
  const trackOuter: Array<[number, number]> = [
    [29, 25],
    [31, 13],
    [152, 8],
    [172, 11],
    [175, 19],
    [164, 33],
    [146, 42],
    [39, 43],
    [29, 36],
  ];
  fillPoly(tbCtx, trackOuter, PAL.ironDeep);

  // Recessed track interior cavity behind roadwheels
  const trackInner: Array<[number, number]> = [
    [34, 27],
    [36, 16],
    [150, 12],
    [166, 14],
    [168, 19],
    [159, 30],
    [143, 37],
    [42, 38],
    [34, 33],
  ];
  fillPoly(tbCtx, trackInner, '#12141a');

  // Subtle upper/lower dark steel track link band ridges
  drawPixelLine(tbCtx, 39, 42, 146, 41, PAL.ironDark, 3);
  drawPixelLine(tbCtx, 146, 41, 164, 32, PAL.ironDark, 3);
  drawPixelLine(tbCtx, 164, 32, 174, 18, PAL.ironDark, 3);
  // Crisp metallic edge catches along outer bottom tread blocks
  for (let tx = 42; tx <= 142; tx += 7) {
    tbCtx.fillStyle = PAL.ironMid;
    tbCtx.fillRect(tx, 41, 4, 2);
  }
  for (let k = 0; k < 4; k++) {
    const px = 148 + k * 6;
    const py = 39 - k * 4.5;
    tbCtx.fillStyle = PAL.ironMid;
    tbCtx.fillRect(Math.round(px), Math.round(py), 3, 2);
  }

  // Rear drive sprocket tucked under rear skirt corner
  fillEllipse(tbCtx, 42, 27, 9, 9, PAL.ironDark);
  fillEllipse(tbCtx, 42, 27, 6, 6, PAL.ironDeep);
  fillEllipse(tbCtx, 42, 27, 3, 3, PAL.rustMid);

  // 5 distinct heavy steel roadwheels running cleanly beneath the armor skirts
  for (let i = 0; i < 5; i++) {
    const wx = 55 + i * 22;
    const wy = 28;
    // Outer tire rim
    fillEllipse(tbCtx, wx, wy, 9.5, 9.5, PAL.ironDark);
    fillEllipse(tbCtx, wx, wy, 8.2, 8.2, PAL.ironMid);
    // Recessed wheel dish
    fillEllipse(tbCtx, wx, wy, 6.2, 6.2, PAL.ironDeep);
    fillEllipse(tbCtx, wx, wy, 5.0, 5.0, '#1d212a');
    // Subtle lower-right rim highlight arc so every wheel pops crisply!
    fillEllipse(tbCtx, wx, wy, 3.2, 3.2, PAL.ironDark);
    tbCtx.fillStyle = PAL.ironLight;
    tbCtx.fillRect(wx - 4, wy + 5, 7, 1);
    tbCtx.fillRect(wx + 5, wy - 2, 1, 5);
    tbCtx.fillRect(wx - 2, wy - 6, 5, 1);
    // Center bolt hub
    fillEllipse(tbCtx, wx, wy, 2.2, 2.2, i === 0 || i === 4 ? PAL.rustMid : PAL.ironMid);
    tbCtx.fillStyle = PAL.ironHi;
    tbCtx.fillRect(wx - 1, wy - 1, 1, 1);
  }

  // Angled raised front idler sprocket framed beneath the sloped front fender
  fillEllipse(tbCtx, 159, 20, 7.5, 7.5, PAL.ironDark);
  fillEllipse(tbCtx, 159, 20, 5.5, 5.5, PAL.ironMid);
  fillEllipse(tbCtx, 159, 20, 3.6, 3.6, PAL.ironDeep);
  fillEllipse(tbCtx, 159, 20, 1.8, 1.8, PAL.ironHi);

  // Subtle wet emerald slime ooze clinging along the top front track angle
  drawPixelLine(tbCtx, 146, 12, 168, 11, PAL.slimeMid, 2);
  tbCtx.fillStyle = PAL.slimeLight;
  tbCtx.fillRect(150, 11, 8, 1);
  tbCtx.fillRect(160, 10, 5, 1);

  applyPixelOutline(trackBelt, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 3. FOREGROUND SIDE ARMOR SKIRTS (シュルツェン) + FRONT FENDER (200 x 56)
  //    Shared pivot (100, 28) -> covers ly = -28..+28 in tank-local space!
  //    Sits cleanly right OVER the top 1/4 of the roadwheels so all 5
  //    wheels & angled front track belt remain prominently visible!
  // ------------------------------------------------------------------
  const [apertureLip, alCtx] = makeCanvas(200, 56);

  // 3 chunky bolted vertical armor skirt panels framing rear & center wheels
  const fgSkirts: Array<[number, number, number, number]> = [
    [22, 8, 28, 32],
    [52, 8, 32, 32],
    [86, 8, 33, 32],
  ];
  for (let i = 0; i < fgSkirts.length; i++) {
    const [sx, sy, sw, sh] = fgSkirts[i];
    alCtx.fillStyle = PAL.ironDark;
    alCtx.fillRect(sx, sy, sw, sh);
    alCtx.fillStyle = PAL.ironMid;
    alCtx.fillRect(sx, sy, sw, Math.floor(sh * 0.72));
    alCtx.fillStyle = PAL.ironLight;
    alCtx.fillRect(sx, sy, sw, 4);
    alCtx.fillStyle = PAL.ironHi;
    alCtx.fillRect(sx, sy, sw, 2);
    // Bold vertical seam dividers
    alCtx.fillStyle = PAL.outlineIron;
    alCtx.fillRect(sx + sw, sy, 2, sh);
    // Crisp rivets top & bottom
    drawRivet(alCtx, sx + 3, sy + 6, i === 1);
    drawRivet(alCtx, sx + sw - 5, sy + 6, false);
    drawRivet(alCtx, sx + 3, sy + sh - 7, i === 0);
    drawRivet(alCtx, sx + sw - 5, sy + sh - 7, i === 2);
    // Dark lower edge shadow right above wheels
    alCtx.fillStyle = PAL.ironDeep;
    alCtx.fillRect(sx, sy + sh - 3, sw, 3);
  }

  // Bold vertical orange-rust streaks running down the bolted armor skirts
  drawRustStreak(alCtx, 31, 14, 18, 2, true);
  drawRustStreak(alCtx, 57, 15, 19, 2, true);
  drawRustStreak(alCtx, 74, 19, 13, 2, false);
  drawRustStreak(alCtx, 95, 13, 21, 2, true);
  drawRustStreak(alCtx, 111, 22, 11, 2, false);

  // Oxidized rust corrosion patch hugging rear-bottom corner of skirt 1
  drawRustCluster(
    alCtx,
    [
      [25, 29],
      [38, 27],
      [41, 35],
      [35, 39],
      [26, 38],
    ],
    31,
    33,
    6
  );

  // 4th front-arch armor fender stepped forward over the angled front track slope
  fillPoly(
    alCtx,
    [
      [121, 8],
      [152, 8],
      [172, 14],
      [172, 27],
      [156, 31],
      [142, 37],
      [121, 39],
    ],
    PAL.ironMid
  );
  fillPoly(
    alCtx,
    [
      [121, 8],
      [152, 8],
      [172, 14],
      [166, 17],
      [149, 12],
      [121, 12],
    ],
    PAL.ironLight
  );
  alCtx.fillStyle = PAL.ironHi;
  alCtx.fillRect(122, 8, 29, 2);
  alCtx.fillStyle = PAL.ironSpec;
  alCtx.fillRect(125, 8, 20, 1);
  // Dark underside bevel casting shadow onto front sprocket
  fillPoly(
    alCtx,
    [
      [141, 35],
      [172, 25],
      [168, 29],
      [144, 39],
      [121, 40],
      [121, 37],
    ],
    PAL.ironDark
  );
  drawRivet(alCtx, 125, 14, false);
  drawRivet(alCtx, 140, 14, true);
  drawRivet(alCtx, 158, 17, false);
  drawRivet(alCtx, 126, 29, true);
  drawRustStreak(alCtx, 143, 17, 13, 2, true);
  drawRustStreak(alCtx, 161, 19, 8, 2, false);

  // Wet teal-emerald slime & algae dripping along the bottom hems above the wheels!
  alCtx.fillStyle = PAL.slimeDeep;
  alCtx.fillRect(22, 38, 28, 3);
  alCtx.fillRect(52, 38, 32, 3);
  alCtx.fillRect(86, 38, 33, 3);
  alCtx.fillStyle = PAL.slimeMid;
  alCtx.fillRect(25, 39, 15, 2);
  alCtx.fillRect(59, 39, 16, 2);
  alCtx.fillRect(92, 39, 14, 2);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(29, 39, 6, 1);
  alCtx.fillRect(63, 39, 6, 1);
  alCtx.fillRect(96, 39, 5, 1);
  // Prominent slime drips dangling off skirt seam corners & front fender bevel
  alCtx.fillStyle = PAL.slimeDark;
  alCtx.fillRect(20, 38, 4, 7);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(21, 39, 2, 5);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(50, 39, 2, 6);
  alCtx.fillStyle = PAL.slimeSpec;
  alCtx.fillRect(50, 44, 1, 1);
  drawPixelLine(alCtx, 126, 39, 145, 36, PAL.slimeDark, 2);
  drawPixelLine(alCtx, 145, 36, 169, 29, PAL.slimeMid, 2);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(149, 34, 6, 1);
  alCtx.fillRect(166, 28, 2, 6);
  alCtx.fillStyle = PAL.slimeSpec;
  alCtx.fillRect(166, 33, 1, 1);

  applyPixelOutline(apertureLip, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 4. LONG STEPPED HEAVY MAIN CANNON (126 x 28, pivot x=12, y=14)
  // ------------------------------------------------------------------
  const [mainCannon, cCtx] = makeCanvas(126, 28);

  // Heavy breech recoil collar
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(2, 6, 20, 16);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(3, 7, 18, 10);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(3, 7, 18, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(3, 7, 18, 2);
  drawRustStreak(cCtx, 11, 12, 9, 2, true);

  // Armored recoil sleeve with bold orange-rust ring band
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(22, 8, 26, 12);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(22, 8, 26, 8);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(22, 8, 26, 4);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(22, 8, 26, 2);
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(42, 8, 6, 12);
  cCtx.fillStyle = PAL.rustMid;
  cCtx.fillRect(43, 8, 4, 8);
  cCtx.fillStyle = PAL.rustLight;
  cCtx.fillRect(43, 9, 2, 4);

  // Long slender main barrel tube
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(48, 10, 54, 8);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(48, 10, 54, 5);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(48, 10, 54, 3);
  cCtx.fillStyle = PAL.ironSpec;
  cCtx.fillRect(48, 10, 54, 1);

  // Cylindrical Bore Evacuator Bulge (排煙エジェクター)
  fillPoly(
    cCtx,
    [
      [66, 7],
      [88, 7],
      [90, 10],
      [90, 18],
      [88, 21],
      [66, 21],
      [64, 18],
      [64, 10],
    ],
    PAL.ironDark
  );
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(65, 8, 24, 9);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(66, 7, 22, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(67, 7, 20, 2);
  cCtx.fillStyle = PAL.ironSpec;
  cCtx.fillRect(68, 7, 16, 1);
  drawRustStreak(cCtx, 66, 11, 9, 2, true);
  drawRustStreak(cCtx, 86, 12, 8, 2, false);

  // Heavy Slotted Muzzle Brake with bright glowing emerald ports!
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(100, 5, 24, 18);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(100, 5, 24, 12);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(100, 5, 24, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(100, 5, 24, 2);
  cCtx.fillStyle = PAL.ironDeep;
  cCtx.fillRect(105, 10, 5, 8);
  cCtx.fillRect(113, 10, 5, 8);
  cCtx.fillRect(121, 10, 3, 8);
  cCtx.fillStyle = PAL.glowDeep;
  cCtx.fillRect(106, 12, 3, 4);
  cCtx.fillRect(114, 12, 3, 4);
  cCtx.fillStyle = PAL.glowMid;
  cCtx.fillRect(106, 13, 3, 2);
  cCtx.fillRect(114, 13, 3, 2);
  cCtx.fillStyle = PAL.glowCore;
  cCtx.fillRect(107, 13, 1, 1);
  cCtx.fillRect(115, 13, 1, 1);
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(100, 17, 5, 6);
  cCtx.fillRect(110, 18, 3, 5);

  applyPixelOutline(mainCannon, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 5. CHUNKY FLANGED CAST-IRON EXHAUST SMOKESTACKS (24 x 48)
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
    }
    if (!far) {
      drawRustStreak(eCtx, 7, 27, 12, 2, true);
    }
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
  // 6. SMOOTH BEZIER-CURVED SNAIL BODY (320 x 84, flat sole y=79)
  //    Drawn at bodyX = -164, bodyY = -80 => local wx = px - 164, wy = py - 80:
  //    • Sharp long sweeping TAIL tip:            px=4..68   (wx=-160..-96)
  //    • Big upward-arching MOUNTAIN BACK curve:  px=68..192 (wx=-96..+28)
  //      deeply burying the tank's lower hull (NO exposed wheels!)
  //    • Deep downward-dipping U-CURVE NECK:      px=192..246 (wx=+28..+82)
  //    • Short compact rounded HEAD + chin arch:  px=246..275 (wx=+82..+111)
  //    • Pale yellow-green foot fringe tapering smoothly to the tail tip!
  // ------------------------------------------------------------------
  const [snailBody, sbCtx] = makeCanvas(320, 84);
  sbCtx.imageSmoothingEnabled = true;

  const traceSnailSilhouette = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    // Sharp tail tip at bottom-left
    c.moveTo(4, 78);
    // Graceful sweeping tail rising seamlessly under rear armor skirt
    c.bezierCurveTo(30, 74, 52, 62, 68, 49);
    // 1a. Big upward-arching MOUNTAIN BACK curve (tank belly sinks deeply inside!)
    c.bezierCurveTo(106, 36, 152, 27, 192, 34);
    // 1b. Deep downward-dipping U-CURVE NECK VALLEY (slender organic throat!)
    c.bezierCurveTo(208, 37, 212, 56, 232, 56);
    // 1c. Tight short rise up into the compact rounded snail head
    c.quadraticCurveTo(246, 56, 254, 45);
    c.bezierCurveTo(259, 36, 267, 36, 270, 46);
    // Plump rounded front cheek & gentle chin tuck
    c.bezierCurveTo(274, 55, 275, 65, 270, 72);
    c.quadraticCurveTo(265, 77, 256, 75);
    // Classic subtle snail belly arch right beneath the throat
    c.quadraticCurveTo(247, 73, 239, 79);
    // Continuous flat ground-hugging sole tapering smoothly to sharp tail tip
    c.quadraticCurveTo(120, 80, 4, 79);
    c.closePath();
  };

  // Clip all internal cel-shading & rim layers strictly inside the smooth Bezier silhouette
  sbCtx.save();
  traceSnailSilhouette(sbCtx);
  sbCtx.fillStyle = PAL.slimeDark;
  sbCtx.fill();
  sbCtx.clip();

  // Mid-jade smooth organic volume across tail, mountain arch, U-neck & head
  sbCtx.beginPath();
  sbCtx.moveTo(10, 77);
  sbCtx.bezierCurveTo(34, 72, 54, 60, 70, 49);
  sbCtx.bezierCurveTo(108, 37, 152, 28, 191, 35);
  sbCtx.bezierCurveTo(207, 38, 212, 57, 232, 57);
  sbCtx.quadraticCurveTo(246, 57, 254, 46);
  sbCtx.bezierCurveTo(259, 38, 266, 38, 269, 47);
  sbCtx.bezierCurveTo(272, 56, 273, 64, 268, 69);
  sbCtx.quadraticCurveTo(258, 72, 240, 71);
  sbCtx.quadraticCurveTo(130, 74, 10, 77);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.slimeMid;
  sbCtx.fill();

  // Broad cel-shaded light-turquoise flank band flowing smoothly tail -> U-neck -> head
  sbCtx.beginPath();
  sbCtx.moveTo(18, 74);
  sbCtx.bezierCurveTo(42, 68, 60, 58, 76, 50);
  sbCtx.bezierCurveTo(116, 40, 156, 34, 190, 40);
  sbCtx.bezierCurveTo(206, 43, 213, 58, 232, 58);
  sbCtx.quadraticCurveTo(248, 58, 255, 48);
  sbCtx.bezierCurveTo(260, 41, 266, 42, 268, 50);
  sbCtx.bezierCurveTo(270, 56, 269, 62, 263, 65);
  sbCtx.quadraticCurveTo(242, 66, 216, 67);
  sbCtx.bezierCurveTo(160, 69, 88, 71, 18, 74);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.slimeLight;
  sbCtx.fill();

  // Grounded deep-teal contact shadow cast across the upper mountain arch directly beneath the tank armor
  sbCtx.beginPath();
  sbCtx.moveTo(64, 52);
  sbCtx.bezierCurveTo(104, 34, 152, 25, 194, 33);
  sbCtx.lineTo(192, 42);
  sbCtx.bezierCurveTo(156, 38, 114, 44, 72, 55);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.slimeDark;
  sbCtx.fill();

  // Crisp glossy wet dorsal highlight tracing tail slope, buried tank seam, & deep U-curve neck valley!
  sbCtx.lineCap = 'round';
  sbCtx.strokeStyle = PAL.slimeHi;
  sbCtx.lineWidth = 2.4;
  sbCtx.beginPath();
  sbCtx.moveTo(14, 75);
  sbCtx.bezierCurveTo(36, 69, 54, 59, 69, 49);
  sbCtx.stroke();

  sbCtx.lineWidth = 2.0;
  sbCtx.beginPath();
  sbCtx.moveTo(193, 36);
  sbCtx.bezierCurveTo(207, 40, 213, 56, 232, 56.5);
  sbCtx.quadraticCurveTo(246, 56.5, 254, 46);
  sbCtx.stroke();

  // Tiny crisp specular wet glints on the tail slope & bottom of the U-curve neck
  sbCtx.strokeStyle = PAL.slimeSpec;
  sbCtx.lineWidth = 1.2;
  sbCtx.beginPath();
  sbCtx.moveTo(28, 71);
  sbCtx.quadraticCurveTo(42, 65, 53, 59);
  sbCtx.stroke();
  sbCtx.beginPath();
  sbCtx.moveTo(222, 55.5);
  sbCtx.quadraticCurveTo(232, 57, 241, 55);
  sbCtx.stroke();

  // 3. Soft translucent-looking shaded trough directly above the pale yellow-green foot fringe
  sbCtx.beginPath();
  sbCtx.moveTo(6, 78);
  sbCtx.quadraticCurveTo(128, 73, 244, 73);
  sbCtx.quadraticCurveTo(256, 73, 266, 71);
  sbCtx.lineTo(266, 80);
  sbCtx.lineTo(4, 80);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.footFringeDark;
  sbCtx.fill();

  // Distinct pale yellow-green pleated foot fringe (薄い黄緑色のフチ/ヒダ) hugging the ground
  // and tapering smoothly all the way to the razor-thin tail tip!
  sbCtx.beginPath();
  sbCtx.moveTo(5, 78.5);
  sbCtx.quadraticCurveTo(124, 75, 239, 75);
  sbCtx.quadraticCurveTo(248, 73, 256, 74.5);
  sbCtx.quadraticCurveTo(264, 75.5, 270, 72);
  sbCtx.lineTo(270, 81);
  sbCtx.lineTo(4, 81);
  sbCtx.closePath();
  sbCtx.fillStyle = PAL.footFringe;
  sbCtx.fill();

  // Delicate bright pale-lime bottom lip catch right along the flat ground contact edge
  sbCtx.strokeStyle = PAL.footFringeHi;
  sbCtx.lineWidth = 1.4;
  sbCtx.beginPath();
  sbCtx.moveTo(8, 78.4);
  sbCtx.quadraticCurveTo(124, 76.2, 238, 76.4);
  sbCtx.stroke();

  sbCtx.restore();

  // Snap outer Bezier alpha to razor-sharp pixel-art edge before applying crisp 1px dark outline
  quantizeCanvasAlpha(snailBody, 115);
  applyPixelOutline(snailBody, PAL.outlineSlime);

  // ------------------------------------------------------------------
  // 7. EYELESS BIOLUMINESCENT SENSORY BULBS (smooth eerie orbs — NO pupils!)
  //    Slightly larger glowing cyan-white spheres matching reference!
  // ------------------------------------------------------------------
  const makeEyeOrb = (size: number, back: boolean) => {
    const [orb, oCtx] = makeCanvas(size, size);
    const c = (size - 1) / 2;
    const r = size * 0.36;
    fillEllipse(oCtx, c, c, r, r * 1.06, back ? PAL.slimeDark : PAL.slimeMid);
    fillEllipse(oCtx, c, c - 0.3, r - 1.0, r - 0.8, back ? PAL.glowDeep : PAL.glowMid);
    fillEllipse(
      oCtx,
      c + 0.4,
      c - 0.7,
      Math.max(1.2, r - 2.0),
      Math.max(1.2, r - 1.9),
      back ? PAL.glowMid : PAL.glowCore
    );
    applyPixelOutline(orb, PAL.outlineSlime);
    return orb;
  };

  return {
    tankShell,
    trackBelt,
    apertureLip,
    spiralHub,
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
    // Crisp 1px silhouette outline block
    ctx.fillStyle = rimCol;
    ctx.fillRect(cx - h + 2, cy - h, Math.max(2, s - 4), s);
    ctx.fillRect(cx - h, cy - h + 2, s, Math.max(2, s - 4));
    // Inner dark body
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
  antennaAngle: number;
  antennaVel: number;
  crawlSpeed: number;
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
  desc: '水没した廃都の底を這い回る、赤錆の鉄甲戦車を背負う巨大蝸牛。蒼緑に発光する触角と主砲を備えた重装甲殻で泥濘を進む（現在は造形・歩行モーションの先行公開中）。',
  color: '#3ee8a8',
  p2Color: '#ffaa44',

  maxHp: 8800,
  hp: 8800,
  delayedHp: 8800,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  corePos: { x: 670, y: 150, r: 34 },
  headPos: { x: 592, y: 220, r: 26 },

  x: 690,
  y: 238,
  vx: 0,
  facing: -1,
  treadPhase: 0,
  bodyBounce: 0,
  bodyPitch: 0,
  cannonAngle: -0.15,
  cannonSpringVel: 0,
  antennaAngle: 0,
  antennaVel: 0,
  crawlSpeed: 0,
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
    this.cannonAngle = -0.15;
    this.cannonSpringVel = 0;
    this.antennaAngle = 0;
    this.antennaVel = 0;
    this.crawlSpeed = 0;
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
    this.corePos = { x: this.x - this.facing * 20, y: GY() - 88, r: 34 };
    this.headPos = { x: this.x + this.facing * 98, y: GY() - 18, r: 26 };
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
    return [{ x: this.x - this.facing * 18, y: GY() - 124, type: 'BOSS' }];
  },

  getHitTargets(): HitTarget[] {
    return [
      { id: 'HEAD', x: this.headPos!.x, y: this.headPos!.y, r: 26, mult: 1.0, crit: true },
      { id: 'SHELL', x: this.x - this.facing * 20, y: GY() - 88, r: 58, mult: 0.4, crit: false },
    ];
  },

  onHit(dmg, hitX, hitY) {
    if (this.state === 'DEAD') return;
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

    if (this.turnCooldown <= 0 && absDx > 105) {
      const desiredDir = dx >= 0 ? 1 : -1;
      if (desiredDir !== this.facing) {
        this.facing = desiredDir;
        this.turnCooldown = 72;
        this.cannonSpringVel += 0.02;
      }
    }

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
      targetVx = this.facing * 1.1;
    } else if (this.moveMode === 'RETREAT') {
      targetVx = -this.facing * 0.68;
    }
    const prevVx = this.vx;
    this.vx = lerp(this.vx, targetVx, Math.min(1, 0.08 * dt));
    const prevX = this.x;
    this.x = clamp(this.x + this.vx * dt, 175, WW() - 175);
    const movedDx = this.x - prevX;
    const isMoving = Math.abs(movedDx) > 0.05;
    this.state = isMoving ? 'MOVE' : 'IDLE';

    // Drive organic pedal wave strictly from real movement (stops smoothly when idle!)
    const speedRatio = clamp(Math.abs(this.vx) / 1.1, 0, 1);
    this.crawlSpeed = lerp(this.crawlSpeed, isMoving ? speedRatio : 0, Math.min(1, 0.14 * dt));
    this.treadPhase += movedDx * this.facing * 0.16;

    // Weighty slow rocking of the forward-mounted tank shell on the snail's back
    const targetBounce = isMoving
      ? Math.sin(this.slimeWavePhase * 0.9) * 2.0 * speedRatio
      : Math.sin(this.breathPhase) * 0.85;
    this.bodyBounce = lerp(this.bodyBounce, targetBounce, Math.min(1, 0.22 * dt));

    const targetPitch =
      -this.vx * this.facing * 0.014 +
      (isMoving
        ? Math.cos(this.slimeWavePhase * 0.45) * 0.016
        : Math.sin(this.breathPhase * 0.7) * 0.007);
    const prevPitch = this.bodyPitch;
    this.bodyPitch = lerp(this.bodyPitch, targetPitch, Math.min(1, 0.12 * dt));

    // Elevated main cannon secondary spring suspension
    const pitchImpulse = (this.bodyPitch - prevPitch) * 0.75;
    const restCannon =
      -0.15 +
      (isMoving
        ? Math.sin(this.slimeWavePhase * 0.9 - 0.8) * 0.025 * speedRatio
        : Math.sin(this.breathPhase * 0.8) * 0.008);
    const springForce =
      (restCannon - this.cannonAngle) * 0.08 - this.cannonSpringVel * 0.24 - pitchImpulse;
    this.cannonSpringVel += springForce * dt;
    this.cannonAngle = clamp(this.cannonAngle + this.cannonSpringVel * dt, -0.3, -0.02);

    // Springy radio whip antenna swaying with acceleration, pitch, and gentle wind
    const accelKick = (this.vx - prevVx) * this.facing * -0.55;
    const antRest = -0.08 + Math.sin(this.breathPhase * 1.4) * 0.05;
    this.antennaVel += ((antRest - this.antennaAngle) * 0.11 - this.antennaVel * 0.18 + accelKick) * dt;
    this.antennaAngle = clamp(this.antennaAngle + this.antennaVel * dt, -0.68, 0.52);

    // Subtle eerie directional lean of the eyeless glowing sensory tentacles
    const eyeBaseX = this.x + this.facing * 102;
    const eyeBaseY = gy - 36;
    const targetLookDy = player.y - 16 - eyeBaseY;
    const targetLookDx = Math.max(54, Math.abs(player.x - eyeBaseX));
    const targetStalkAngle = clamp(Math.atan2(targetLookDy, targetLookDx) * 0.24, -0.24, 0.14);
    this.stalkLookAngle = lerp(this.stalkLookAngle, targetStalkAngle, Math.min(1, 0.08 * dt));

    // Exhaust soot puffs from high rear-mounted twin tank exhaust stacks
    this.puffTimer += dt;
    const puffInterval = isMoving ? 10 : 22;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pipe =
        Math.random() < 0.5 ? { ox: rearDir * 94, oy: -102 } : { ox: rearDir * 102, oy: -94 };
      this.exhaustPuffs.push({
        x: this.x + pipe.ox,
        y: gy + pipe.oy + this.bodyBounce,
        vx: rearDir * (0.42 + Math.random() * 0.28) - this.vx * 0.2,
        vy: -(0.68 + Math.random() * 0.42),
        size: isMoving ? 9 : 6,
        maxSize: isMoving ? 20 + Math.random() * 6 : 13 + Math.random() * 4,
        life: 0,
        maxLife: isMoving ? 54 + Math.random() * 20 : 44 + Math.random() * 18,
        tinted: Math.random() < 0.42,
        seed: Math.random() * 10,
      });
    }

    // Restrained emerald slime drops falling from front fender & rear skirt rims
    this.dropTimer += dt;
    if (this.dropTimer >= (isMoving ? 34 : 58)) {
      this.dropTimer = 0;
      const isFront = Math.random() < 0.65;
      this.slimeDrops.push({
        x: this.x + this.facing * (isFront ? 36 + Math.random() * 6 : -(94 + Math.random() * 6)),
        y: gy + (isFront ? -42 : -28) + this.bodyBounce,
        vy: 0.18,
        len: 4 + Math.random() * 2,
      });
    }

    // Wet glistening slime trail spawned cleanly right at the sharp rear tail tip
    this.trailTimer += dt;
    if (isMoving && this.trailTimer >= 6) {
      this.trailTimer = 0;
      this.slimeTrail.push({
        x: this.x - this.facing * (156 + Math.random() * 8),
        w: 14 + Math.random() * 10,
        life: 0,
        maxLife: 165,
        hasGlint: Math.random() < 0.55,
      });
    }

    this.corePos!.x = this.x - this.facing * 20;
    this.corePos!.y = gy - 88 + this.bodyBounce;
    this.headPos!.x = this.x + this.facing * 98;
    this.headPos!.y = gy - 18 + this.bodyBounce * 0.15;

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

    // 2. Grounded contact shadow spanning full sharp tail tip to throat arch
    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 16, 0.58)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -160 : -78)), gy - 2, 238, 4);
    ctx.fillStyle = 'rgba(18, 92, 76, 0.28)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -150 : -68)), gy - 1, 218, 2);
    ctx.restore();

    // 3. Billowy pixel-art exhaust smoke clouds
    for (const p of this.exhaustPuffs) {
      drawPixelSmoke(ctx, p);
    }

    // Body local transform: +X is forward, y=0 is GROUND
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(gy));
    ctx.scale(dir, 1);

    // Tank chassis settled deeply onto the snail's arched living back (NO exposed wheels!)
    const shellTilt = -0.08 + pitch;
    const shellX = -20;
    const shellY = Math.round(-46 + bounce);

    // 4. HEAVY BATTLE-TANK SHELL + BOLTED SIDE ARMOR SKIRTS (no roadwheels — buried in snail flesh!)
    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);

    // 4a. Far exhaust smokestack protruding from rear engine deck
    ctx.save();
    ctx.translate(-70, -28);
    ctx.rotate(-0.22);
    ctx.drawImage(sp.exhaustFar, -12, -40);
    ctx.restore();

    // 4b. Long heavy stepped main cannon emerging from front turret mantlet
    ctx.save();
    ctx.translate(32, -56);
    ctx.rotate(this.cannonAngle);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.mainCannon, -12, -14);
    ctx.restore();

    // 4c. Tall heavy tank hull + turret + cupola
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.tankShell, -TANK_CX, -TANK_CY);
    ctx.restore();

    // 4d. Springy procedural radio whip antenna behind cupola
    const antBaseX = -29;
    const antBaseY = -86;
    const antTipX = antBaseX + Math.sin(this.antennaAngle) * 21;
    const antTipY = antBaseY - Math.cos(this.antennaAngle) * 21;
    const antMidX = antBaseX + Math.sin(this.antennaAngle * 0.45) * 11;
    const antMidY = antBaseY - Math.cos(this.antennaAngle * 0.45) * 11;
    drawPixelLine(ctx, antBaseX, antBaseY, antMidX, antMidY, PAL.outlineIron, 3);
    drawPixelLine(ctx, antMidX, antMidY, antTipX, antTipY, PAL.outlineIron, 2);
    drawPixelLine(ctx, antBaseX, antBaseY, antMidX, antMidY, PAL.ironLight, 1);
    drawPixelLine(ctx, antMidX, antMidY, antTipX, antTipY, PAL.ironHi, 1);
    ctx.fillStyle = PAL.glowMid;
    ctx.fillRect(Math.round(antTipX - 1), Math.round(antTipY - 1), 2, 2);
    ctx.fillStyle = PAL.glowCore;
    ctx.fillRect(Math.round(antTipX), Math.round(antTipY - 1), 1, 1);

    // 4e. Near exhaust smokestack bolted firmly to rear engine deck
    ctx.save();
    ctx.translate(-76, -20);
    ctx.rotate(-0.26);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.32)';
    ctx.drawImage(sp.exhaustNear, -12, -40);
    ctx.restore();

    // 4f. Foreground bolted side armor skirts (シュルツェン) & front fender — bottom edge sinks into snail back!
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.apertureLip, -TANK_CX, -30);
    ctx.restore();

    ctx.restore(); // end tank-shell transform

    // 5. BEZIER-CURVED SNAIL BODY (drawn IN FRONT of tank skirt bottom so the armor sinks deeply into the flesh!)
    const headBob = Math.sin(this.slimeWavePhase * 0.85) * (0.35 + this.crawlSpeed * 0.45);
    const footStretch = Math.cos(this.treadPhase * 0.6) * (this.crawlSpeed * 1.0);
    const bodyX = Math.round(-164 + footStretch * 0.25);
    const bodyY = Math.round(-80 + headBob * 0.12);

    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.snailBody, bodyX, bodyY);
    ctx.restore();

    // Subtle organic muscular ground-grip pulses strictly when actually crawling (stops completely when idle!)
    if (this.crawlSpeed > 0.08) {
      const rippleAlpha = clamp(this.crawlSpeed * 0.56, 0, 0.5);
      ctx.save();
      ctx.globalAlpha = rippleAlpha;
      for (let i = 0; i < 4; i++) {
        const u = ((i * 0.25 + this.treadPhase * 0.14) % 1 + 1) % 1;
        const rx = Math.round(bodyX + 34 + u * 196);
        const bulge = Math.sin(u * Math.PI);
        if (bulge > 0.12) {
          ctx.fillStyle = PAL.footFringeDark;
          ctx.fillRect(rx - 4, -2, 8, 2);
          ctx.fillStyle = PAL.footFringeHi;
          ctx.fillRect(rx - 2, -3, 4, 1);
        }
      }
      ctx.restore();
    }

    // Helper: crisp stepped pixel-art tapered curve (matches cel-shaded pixel body!)
    const drawPixelTentacle = (
      x0: number,
      y0: number,
      cpx: number,
      cpy: number,
      x1: number,
      y1: number,
      rStart: number,
      rEnd: number,
      isBack: boolean
    ) => {
      const steps = Math.max(8, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.8));
      const pts: Array<{ x: number; y: number; r: number }> = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const inv = 1 - t;
        pts.push({
          x: Math.round(inv * inv * x0 + 2 * inv * t * cpx + t * t * x1),
          y: Math.round(inv * inv * y0 + 2 * inv * t * cpy + t * t * y1),
          r: lerp(rStart, rEnd, t),
        });
      }
      // Pass 1: Crisp 1px pixel outline
      ctx.fillStyle = PAL.outlineSlime;
      for (const p of pts) {
        const or = Math.max(1.5, p.r + 1.0);
        const s = Math.round(or * 2);
        ctx.fillRect(p.x - Math.floor(s / 2), p.y - Math.floor(s / 2), s, s);
      }
      // Pass 2: Shaded jade flesh core
      ctx.fillStyle = isBack ? PAL.slimeDark : PAL.slimeMid;
      for (const p of pts) {
        const s = Math.max(2, Math.round(p.r * 2));
        ctx.fillRect(p.x - Math.floor(s / 2), p.y - Math.floor(s / 2), s, s);
      }
      // Pass 3: Subtle glossy wet top moisture ridge on foreground tentacles
      if (!isBack) {
        ctx.fillStyle = PAL.slimeHi;
        for (let i = 1; i < pts.length - 1; i += 2) {
          const p = pts[i];
          ctx.fillRect(p.x, p.y - Math.max(1, Math.floor(p.r * 0.65)), 2, 1);
        }
      }
    };

    // 6. Short stubby rounded lower feelers (前触角) at lower front face
    for (const side of [0, 1]) {
      const fx = bodyX + 271 + side * 2;
      const fy = bodyY + 62 + side * 3;
      const sway = Math.sin(this.stalkWavePhase * 1.15 + side * 1.8) * 1.0;
      const tx = fx + 8;
      const ty = Math.min(-3, fy + 4 + sway);
      drawPixelTentacle(fx, fy, fx + 4, fy + 1.5, tx, ty, 1.5, 1.0, side === 0);
      ctx.fillStyle = PAL.slimeHi;
      ctx.fillRect(Math.round(tx - 1), Math.round(ty - 1), 2, 2);
    }

    // 7. Long sleek angled-upward EYELESS upper tentacles (no pupils, no blink — eerie glowing orbs!)
    const drawSensorStalk = (
      baseX: number,
      baseY: number,
      len: number,
      baseAng: number,
      phaseOffset: number,
      isBack: boolean
    ) => {
      const wave = Math.sin(this.stalkWavePhase * 0.72 + phaseOffset) * 0.04;
      const ang = baseAng + this.stalkLookAngle * 0.4 + wave;
      const midX = baseX + Math.cos(ang - 0.06) * (len * 0.52);
      const midY = baseY + Math.sin(ang - 0.06) * (len * 0.52);
      const tipX = baseX + Math.cos(ang) * len;
      const tipY = baseY + Math.sin(ang) * len;

      drawPixelTentacle(baseX, baseY, midX, midY, tipX, tipY, isBack ? 2.6 : 3.1, 1.35, isBack);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowPulse = 0.2 + Math.sin(this.breathPhase * 1.65 + phaseOffset) * 0.08;
      const gx = Math.round(tipX);
      const gy2 = Math.round(tipY);
      ctx.fillStyle = `rgba(66, 242, 184, ${glowPulse.toFixed(2)})`;
      ctx.fillRect(gx - 5, gy2 - 6, 10, 12);
      ctx.fillRect(gx - 6, gy2 - 5, 12, 10);
      ctx.fillStyle = `rgba(140, 255, 224, ${(glowPulse * 0.6).toFixed(2)})`;
      ctx.fillRect(gx - 3, gy2 - 8, 6, 16);
      ctx.fillRect(gx - 8, gy2 - 3, 16, 6);
      ctx.globalCompositeOperation = 'source-over';

      const orb = isBack ? sp.eyeOrbBack : sp.eyeOrbFront;
      ctx.drawImage(orb, Math.round(tipX - orb.width / 2), Math.round(tipY - orb.height / 2));
      ctx.restore();
    };

    drawSensorStalk(bodyX + 260, bodyY + 43, 44, -1.12, 1.4, true);
    drawSensorStalk(bodyX + 267, bodyY + 44, 47, -0.84, 0.0, false);

    ctx.restore(); // end body facing transform

    // 8. Falling emerald slime drops
    for (const d of this.slimeDrops) {
      ctx.fillStyle = PAL.slimeLight;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - d.len), 1, Math.round(d.len));
      ctx.fillStyle = PAL.slimeSpec;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - 1), 1, 2);
    }
  },
};
