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

// Crisp hand-crafted cel-shaded pixel-art palette (NO dithering static, NO confetti noise)
const PAL = {
  outlineIron: '#0d0c11',
  ironDeep: '#181a21',
  ironDark: '#262b35',
  ironMid: '#3b424f',
  ironLight: '#586475',
  ironHi: '#8291a4',
  ironSpec: '#abb9ca',

  rustDeep: '#3d1914',
  rustDark: '#69291c',
  rustMid: '#9a4025',
  rustLight: '#c95d33',
  rustHi: '#e0824a',

  brassDark: '#6b532e',
  brassMid: '#a17f44',

  outlineSlime: '#051a18',
  slimeDeep: '#092e2b',
  slimeDark: '#104e47',
  slimeMid: '#1d8070',
  slimeLight: '#31bc9d',
  slimeHi: '#71ebc8',
  slimeSpec: '#cafff1',

  glowDeep: '#176b5c',
  glowMid: '#38e8ae',
  glowCore: '#dcfff4',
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
  ctx.fillRect(x, y, Math.max(1, width - 1), Math.max(2, Math.floor(len * 0.72)));
  if (heavy) {
    ctx.fillStyle = PAL.rustLight;
    ctx.fillRect(x, y + 1, 1, Math.max(2, Math.floor(len * 0.42)));
  }
}

/** Angular, stepped pixel-art corrosion patch (replaces smooth oval rust blobs). */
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

/** Draw crisp rotated plate/link along an arc for welded spare tank-track armor & coiled rivets. */
function drawArcTrackLink(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  angle: number,
  w: number,
  h: number,
  rusted: boolean
) {
  const lx = cx + Math.cos(angle) * r;
  const ly = cy + Math.sin(angle) * r;
  const tx = -Math.sin(angle);
  const ty = Math.cos(angle);
  const nx = Math.cos(angle);
  const ny = Math.sin(angle);
  const hw = w / 2;
  const hh = h / 2;
  const pts: Array<[number, number]> = [
    [lx - tx * hw - nx * hh, ly - ty * hw - ny * hh],
    [lx + tx * hw - nx * hh, ly + ty * hw - ny * hh],
    [lx + tx * hw + nx * hh, ly + ty * hw + ny * hh],
    [lx - tx * hw + nx * hh, ly - ty * hw + ny * hh],
  ];
  fillPoly(ctx, pts, PAL.outlineIron);
  const inner: Array<[number, number]> = [
    [lx - tx * (hw - 1) - nx * (hh - 1), ly - ty * (hw - 1) - ny * (hh - 1)],
    [lx + tx * (hw - 1) - nx * (hh - 1), ly + ty * (hw - 1) - ny * (hh - 1)],
    [lx + tx * (hw - 1) + nx * (hh - 1), ly + ty * (hw - 1) + ny * (hh - 1)],
    [lx - tx * (hw - 1) + nx * (hh - 1), ly - ty * (hw - 1) + ny * (hh - 1)],
  ];
  fillPoly(ctx, inner, rusted ? PAL.rustDark : PAL.ironMid);
  // Twin recessed grouser bars inside each spare track block for unmistakable tank-tread DNA
  const gx0 = lx - tx * 1.6;
  const gy0 = ly - ty * 1.6;
  const gx1 = lx + tx * 1.6;
  const gy1 = ly + ty * 1.6;
  drawPixelLine(ctx, gx0 - nx * (hh - 2), gy0 - ny * (hh - 2), gx0 + nx * (hh - 2), gy0 + ny * (hh - 2), PAL.ironDeep, 1);
  drawPixelLine(ctx, gx1 - nx * (hh - 2), gy1 - ny * (hh - 2), gx1 + nx * (hh - 2), gy1 + ny * (hh - 2), PAL.ironDeep, 1);
  // Subtle top highlight edge on upper links
  if (Math.sin(angle) < 0.25) {
    drawPixelLine(
      ctx,
      lx - tx * (hw - 2) + nx * (hh - 1),
      ly - ty * (hw - 2) + ny * (hh - 1),
      lx + tx * (hw - 2) + nx * (hh - 1),
      ly + ty * (hw - 2) + ny * (hh - 1),
      rusted ? PAL.rustLight : PAL.ironHi,
      1
    );
  }
}

function buildTankSnailSprites(): TankSnailSprites {
  // ------------------------------------------------------------------
  // 1. CLASSIC HEAVY BATTLE-TANK SHELL (192 x 126, pivot (96, 86))
  //    Authentic angular sloped heavy tank (turret + cupola + bustle +
  //    sloped front glacis + stepped rear engine deck + bolted side skirts),
  //    hollowed underneath with rear broken track remnants tucked in shadow
  //    so the snail unmistakably WEARS this real battle tank as its shell!
  // ------------------------------------------------------------------
  const [tankShell, tsCtx] = makeCanvas(192, 126);

  // Dark hollow interior belly cavity (visible behind the emerging snail neck)
  fillPoly(
    tsCtx,
    [
      [20, 92],
      [150, 82],
      [156, 110],
      [112, 114],
      [26, 112],
    ],
    '#07090d'
  );

  // Faint shadowed rusted sprocket/broken track remnants peeking ONLY inside rear bay
  fillEllipse(tsCtx, 36, 107, 9, 9, PAL.ironDeep);
  fillEllipse(tsCtx, 36, 107, 6, 6, PAL.rustDeep);
  fillEllipse(tsCtx, 36, 107, 3, 3, PAL.rustDark);
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(24, 104, 5, 11);
  tsCtx.fillRect(28, 112, 18, 4);
  tsCtx.fillStyle = PAL.rustDark;
  tsCtx.fillRect(30, 113, 6, 2);
  tsCtx.fillRect(40, 113, 4, 2);
  // Subtle recessed dark wheel shadow peeking behind rear skirt gap
  fillEllipse(tsCtx, 58, 109, 7, 7, '#0d1016');
  fillEllipse(tsCtx, 58, 109, 4, 4, PAL.ironDeep);

  // --- LOWER HULL & ENGINE DECK ---
  // Main armored hull box
  fillPoly(
    tsCtx,
    [
      [16, 60],
      [56, 56],
      [134, 54],
      [166, 68],
      [164, 82],
      [18, 86],
    ],
    PAL.ironDark
  );
  // Stepped rear engine deck + top lit armor plane
  fillPoly(
    tsCtx,
    [
      [18, 60],
      [58, 56],
      [134, 54],
      [164, 68],
      [152, 72],
      [20, 74],
    ],
    PAL.ironMid
  );
  // Sky-lit crisp sloped front glacis armor bevel
  fillPoly(
    tsCtx,
    [
      [126, 54],
      [134, 54],
      [165, 68],
      [154, 71],
    ],
    PAL.ironLight
  );
  drawPixelLine(tsCtx, 132, 55, 163, 68, PAL.ironHi, 2);
  drawPixelLine(tsCtx, 18, 60, 56, 56, PAL.ironLight, 2);

  // Small recessed emerald driver's vision slit on upper glacis brow
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(136, 63, 12, 4);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(138, 64, 8, 2);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(140, 64, 4, 1);

  // Rear engine deck cooling vent slits
  for (let vy = 62; vy <= 71; vy += 3) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(24, vy, 18, 2);
  }

  // Note: Bolted side armor skirts (シュルツェン) are drawn in foreground `apertureLip`
  // IN FRONT of `snailBody` so the snail literally crawls INSIDE the hollow tank hull!

  // Subtle dark lower hull shadow under the turret ring & skirt mount bar
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(18, 74, 144, 6);
  // Narrow oxidized rust corrosion band hugging rear hull base
  drawRustCluster(
    tsCtx,
    [
      [19, 98],
      [34, 96],
      [38, 101],
      [32, 104],
      [20, 104],
    ],
    24,
    102,
    5
  );

  // --- HEAVY ANGULAR SLOPED TANK TURRET ---
  fillPoly(
    tsCtx,
    [
      [44, 56],
      [40, 28],
      [48, 20],
      [114, 20],
      [134, 34],
      [136, 54],
    ],
    PAL.ironDark
  );
  // Main lit mid-tone side armor face
  fillPoly(
    tsCtx,
    [
      [46, 48],
      [42, 28],
      [49, 21],
      [112, 21],
      [131, 34],
      [130, 48],
    ],
    PAL.ironMid
  );
  // Strong sky-lit top sloped roof & front turret cheek
  fillPoly(
    tsCtx,
    [
      [49, 21],
      [112, 21],
      [131, 34],
      [112, 34],
      [46, 28],
    ],
    PAL.ironLight
  );
  fillPoly(
    tsCtx,
    [
      [50, 20],
      [112, 20],
      [118, 24],
      [48, 24],
    ],
    PAL.ironHi
  );
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(54, 20, 52, 1);

  // Sloped vertical weld seam separating bustle, crew turret & front cheek
  drawPixelLine(tsCtx, 74, 22, 74, 54, PAL.ironDeep, 2);
  drawPixelLine(tsCtx, 76, 22, 76, 54, PAL.ironLight, 1);
  drawPixelLine(tsCtx, 106, 22, 110, 54, PAL.ironDeep, 2);
  drawPixelLine(tsCtx, 108, 22, 112, 54, PAL.ironLight, 1);

  // Faded industrial brass tactical stripe on side turret plate
  tsCtx.fillStyle = PAL.brassDark;
  tsCtx.fillRect(82, 35, 16, 12);
  tsCtx.fillStyle = PAL.brassMid;
  tsCtx.fillRect(82, 35, 14, 5);
  tsCtx.fillStyle = PAL.ironMid;
  tsCtx.fillRect(88, 37, 2, 8);

  // Rear turret bustle cooling louvers + glowing emerald furnace vents
  for (let ly = 29; ly <= 45; ly += 4) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(46, ly, 22, 3);
    if (ly === 33 || ly === 37) {
      tsCtx.fillStyle = PAL.glowDeep;
      tsCtx.fillRect(48, ly + 1, 18, 1);
      tsCtx.fillStyle = PAL.glowMid;
      tsCtx.fillRect(50, ly + 1, 4, 1);
      tsCtx.fillRect(58, ly + 1, 4, 1);
    } else {
      tsCtx.fillStyle = PAL.ironMid;
      tsCtx.fillRect(46, ly + 2, 22, 1);
    }
  }

  // Heavy Cast-Steel Gun Mantlet Shield on front turret face
  fillPoly(
    tsCtx,
    [
      [118, 29],
      [140, 32],
      [144, 44],
      [139, 54],
      [118, 53],
    ],
    PAL.ironDark
  );
  fillPoly(
    tsCtx,
    [
      [120, 30],
      [139, 33],
      [142, 41],
      [120, 40],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(121, 31, 16, 2);
  drawRivet(tsCtx, 122, 44, false);
  drawRivet(tsCtx, 122, 49, true);
  drawRustStreak(tsCtx, 134, 42, 10, 2, true);

  // Crisp turret rivets & directional rust streaks
  for (const [rx, ry, r] of [
    [79, 25, false],
    [94, 25, true],
    [79, 50, true],
    [99, 50, false],
    [113, 27, false],
    [114, 49, true],
  ] as Array<[number, number, boolean]>) {
    drawRivet(tsCtx, rx, ry, r);
  }
  drawRustStreak(tsCtx, 94, 26, 9, 2, true);
  drawRustStreak(tsCtx, 69, 43, 11, 2, false);
  drawRustStreak(tsCtx, 106, 36, 15, 2, true);
  drawRustCluster(tsCtx, [
    [82, 49],
    [96, 48],
    [99, 53],
    [83, 54],
  ]);

  // Turret ring dark collar seam meeting the hull deck
  tsCtx.fillStyle = PAL.outlineIron;
  tsCtx.fillRect(46, 54, 88, 2);

  // --- COMMANDER CUPOLA & RADIO WHIP ANTENNA ---
  fillPoly(
    tsCtx,
    [
      [68, 20],
      [72, 8],
      [100, 8],
      [105, 20],
    ],
    PAL.ironMid
  );
  fillPoly(
    tsCtx,
    [
      [72, 8],
      [100, 8],
      [103, 13],
      [70, 13],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(74, 6, 24, 3);
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(77, 6, 16, 1);
  // Narrow emerald periscope visor slit
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(88, 12, 12, 4);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(90, 13, 8, 2);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(92, 13, 5, 1);
  tsCtx.fillStyle = PAL.glowCore;
  tsCtx.fillRect(94, 13, 2, 1);
  drawRivet(tsCtx, 74, 16, false);
  drawRivet(tsCtx, 82, 16, true);
  drawRivet(tsCtx, 98, 17, false);

  // Vertical whip antenna stub behind cupola
  tsCtx.fillStyle = PAL.ironDark;
  tsCtx.fillRect(68, 0, 2, 14);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(68, 0, 1, 12);
  tsCtx.fillStyle = PAL.rustMid;
  tsCtx.fillRect(67, 13, 4, 3);

  applyPixelOutline(tankShell, PAL.outlineIron);

  // Dummy unused sprite placeholder kept minimal for type parity
  const [spiralHub] = makeCanvas(2, 2);

  // ------------------------------------------------------------------
  // 3. FULL FOREGROUND SIDE ARMOR SKIRTS (シュルツェン) + FRONT FENDER (192 x 60)
  //    Drawn IN FRONT of the snail's body so the snail physically sits
  //    INSIDE the hollowed-out real battle tank (zero green wedge cutting
  //    across the outside of the steel armor plates!).
  // ------------------------------------------------------------------
  const [apertureLip, alCtx] = makeCanvas(192, 60);

  // 3 full-length bolted rear armor skirt panels hanging straight down over the snail's flank
  const fgSkirts: Array<[number, number, number, number]> = [
    [18, 10, 30, 30],
    [50, 9, 32, 31],
    [84, 8, 30, 31],
  ];
  for (let i = 0; i < fgSkirts.length; i++) {
    const [sx, sy, sw, sh] = fgSkirts[i];
    alCtx.fillStyle = PAL.ironDark;
    alCtx.fillRect(sx, sy, sw, sh);
    alCtx.fillStyle = PAL.ironMid;
    alCtx.fillRect(sx, sy, sw, Math.floor(sh * 0.62));
    alCtx.fillStyle = PAL.ironLight;
    alCtx.fillRect(sx, sy, sw, 4);
    alCtx.fillStyle = PAL.ironHi;
    alCtx.fillRect(sx, sy, sw, 2);
    // Panel seam bevels & crisp steel rivets
    alCtx.fillStyle = PAL.outlineIron;
    alCtx.fillRect(sx + sw, sy, 2, sh);
    drawRivet(alCtx, sx + 3, sy + 6, i === 1);
    drawRivet(alCtx, sx + sw - 5, sy + 6, false);
    drawRivet(alCtx, sx + 3, sy + sh - 7, i === 0);
    drawRivet(alCtx, sx + sw - 5, sy + sh - 7, i === 2);
    // Dark lower edge shadow
    alCtx.fillStyle = PAL.ironDeep;
    alCtx.fillRect(sx, sy + sh - 3, sw, 3);
  }
  // Vertical rust drips from skirt bolts
  drawRustStreak(alCtx, 22, 18, 15, 2, true);
  drawRustStreak(alCtx, 55, 16, 17, 2, false);
  drawRustStreak(alCtx, 96, 14, 15, 2, true);

  // Subtle emerald slime squeezed up cleanly along the bottom hem of the steel skirts
  alCtx.fillStyle = PAL.slimeDark;
  alCtx.fillRect(19, 38, 28, 3);
  alCtx.fillRect(51, 38, 30, 3);
  alCtx.fillRect(85, 37, 28, 3);
  alCtx.fillStyle = PAL.slimeMid;
  alCtx.fillRect(24, 39, 14, 2);
  alCtx.fillRect(59, 39, 12, 2);
  alCtx.fillRect(92, 38, 10, 2);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(27, 39, 5, 1);
  alCtx.fillRect(62, 39, 4, 1);
  // Subtle slime bead hanging off rear-middle skirt seam
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(49, 40, 2, 4);
  alCtx.fillStyle = PAL.slimeSpec;
  alCtx.fillRect(49, 43, 1, 1);

  // 4th front-arch armor fender wrapping UP cleanly over the snail's emerging neck!
  fillPoly(
    alCtx,
    [
      [115, 8],
      [146, 6],
      [168, 10],
      [169, 18],
      [148, 19],
      [136, 26],
      [129, 38],
      [115, 38],
    ],
    PAL.ironMid
  );
  // Dark shadowed underside rim facing the snail's emerging neck
  fillPoly(
    alCtx,
    [
      [136, 25],
      [168, 18],
      [163, 22],
      [140, 28],
      [131, 38],
      [124, 38],
    ],
    PAL.ironDark
  );
  // Sky-lit continuous top bevel ridge matching the 3 rear skirts
  fillPoly(
    alCtx,
    [
      [115, 8],
      [146, 6],
      [168, 10],
      [164, 13],
      [144, 10],
      [115, 12],
    ],
    PAL.ironLight
  );
  alCtx.fillStyle = PAL.ironHi;
  alCtx.fillRect(116, 8, 28, 2);
  alCtx.fillStyle = PAL.ironSpec;
  alCtx.fillRect(120, 8, 18, 1);
  drawRivet(alCtx, 119, 14, false);
  drawRivet(alCtx, 134, 13, true);
  drawRivet(alCtx, 152, 12, false);
  drawRivet(alCtx, 119, 28, true);
  drawRustStreak(alCtx, 136, 15, 9, 2, true);
  drawRustStreak(alCtx, 154, 14, 6, 2, false);

  // Subtle emerald slime seal tucked snugly UNDER the dark front fender bevel
  drawPixelLine(alCtx, 132, 37, 139, 27, PAL.slimeDark, 2);
  drawPixelLine(alCtx, 139, 27, 158, 21, PAL.slimeMid, 2);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(142, 26, 4, 1);
  // Tiny glistening slime bead dripping straight down from front fender corner
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(156, 21, 2, 5);
  alCtx.fillStyle = PAL.slimeSpec;
  alCtx.fillRect(156, 25, 1, 1);

  // Narrow oxidized rust corrosion band hugging rear lower skirt edge
  drawRustCluster(
    alCtx,
    [
      [20, 32],
      [34, 30],
      [37, 35],
      [31, 38],
      [21, 37],
    ],
    26,
    36,
    4
  );

  applyPixelOutline(apertureLip, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 4. LONG STEPPED HEAVY MAIN CANNON (126 x 26, pivot x=12, y=13)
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
  drawRustStreak(cCtx, 66, 11, 8, 2, true);
  drawRustStreak(cCtx, 86, 12, 7, 2, false);

  // Heavy Slotted Muzzle Brake
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(102, 5, 22, 16);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(102, 5, 22, 11);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(102, 5, 22, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(102, 5, 22, 2);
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
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(102, 16, 4, 5);
  cCtx.fillRect(112, 17, 3, 4);

  applyPixelOutline(mainCannon, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 5. BOLTED CAST-IRON EXHAUST SMOKESTACKS (22 x 44)
  // ------------------------------------------------------------------
  const makeExhaust = (far: boolean) => {
    const [ex, eCtx] = makeCanvas(22, 44);
    eCtx.fillStyle = far ? PAL.ironDeep : PAL.ironDark;
    eCtx.fillRect(6, 7, 10, 34);
    eCtx.fillStyle = far ? PAL.ironDark : PAL.ironMid;
    eCtx.fillRect(8, 7, 6, 33);
    if (!far) {
      eCtx.fillStyle = PAL.ironLight;
      eCtx.fillRect(11, 7, 3, 32);
    }
    eCtx.fillStyle = far ? PAL.ironDark : PAL.ironMid;
    eCtx.fillRect(4, 34, 14, 6);
    eCtx.fillStyle = far ? PAL.rustDeep : PAL.rustDark;
    eCtx.fillRect(4, 37, 14, 3);
    for (const by of [14, 21, 28]) {
      eCtx.fillStyle = far ? PAL.ironDeep : PAL.ironHi;
      eCtx.fillRect(5, by, 12, 2);
      eCtx.fillStyle = PAL.ironDeep;
      eCtx.fillRect(5, by + 2, 12, 1);
    }
    if (!far) {
      drawRustStreak(eCtx, 7, 27, 9, 2, true);
    }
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
  // 6. SLEEK, GRACEFUL EMERALD-JADE SNAIL BODY (248 x 66, flat sole y=63)
  //    Full rounded torso rises smoothly right INSIDE the hollow tank shell
  //    mouth (x=108..148) so there is ZERO gap — the snail truly wears the
  //    coiled armored turret as its shell!
  // ------------------------------------------------------------------
  const [snailBody, sbCtx] = makeCanvas(248, 66);

  // Full continuous muscular snail foot + raised torso rising INSIDE shell mouth
  fillPoly(
    sbCtx,
    [
      [18, 62],
      [34, 54],
      [62, 45],
      [96, 26],
      [130, 20],
      [158, 24],
      [180, 22],
      [198, 16],
      [216, 17],
      [230, 26],
      [240, 40],
      [243, 55],
      [238, 62],
      [226, 63],
      [20, 63],
    ],
    PAL.slimeDark
  );

  // Rich mid-jade muscular torso arching into the shell cavity & out to proud neck
  fillPoly(
    sbCtx,
    [
      [28, 56],
      [60, 45],
      [96, 27],
      [130, 21],
      [158, 25],
      [182, 21],
      [202, 16],
      [218, 18],
      [230, 28],
      [238, 42],
      [234, 54],
      [32, 54],
    ],
    PAL.slimeMid
  );

  // Sculpted bulbous snail head & rounded brow
  fillEllipse(sbCtx, 210, 32, 22, 16, PAL.slimeMid);
  fillEllipse(sbCtx, 224, 44, 15, 11, PAL.slimeMid);

  // Cel-shaded top light mass running along tail crest, emerging neck & brow
  fillPoly(
    sbCtx,
    [
      [36, 53],
      [64, 44],
      [100, 26],
      [132, 21],
      [158, 25],
      [184, 21],
      [204, 16],
      [218, 18],
      [227, 27],
      [218, 32],
      [194, 30],
      [164, 38],
      [142, 46],
      [64, 52],
    ],
    PAL.slimeLight
  );
  fillEllipse(sbCtx, 208, 26, 16, 8, PAL.slimeLight);

  // Subtle thin shadow tucked just beneath the front armor skirt seam
  drawPixelLine(sbCtx, 134, 24, 152, 26, PAL.slimeDark, 2);

  // Low creeping muscular sole flange running uninterrupted from tail tip to snout chin
  sbCtx.fillStyle = PAL.slimeDeep;
  sbCtx.fillRect(22, 58, 212, 5);
  fillPoly(
    sbCtx,
    [
      [30, 53],
      [228, 53],
      [236, 58],
      [24, 58],
    ],
    PAL.slimeDark
  );
  for (let fx = 38; fx <= 222; fx += 14) {
    sbCtx.fillStyle = PAL.slimeMid;
    sbCtx.fillRect(fx, 55, 9, 2);
  }

  // Soft curved dark mouth / jaw tuck under snout
  sbCtx.fillStyle = PAL.outlineSlime;
  sbCtx.fillRect(223, 53, 13, 2);
  sbCtx.fillRect(221, 52, 3, 1);

  // Glossy wet moisture highlights on tail, proud emerging neck & forehead brow
  drawPixelLine(sbCtx, 38, 51, 62, 44, PAL.slimeHi, 2);
  drawPixelLine(sbCtx, 160, 26, 198, 17, PAL.slimeHi, 2);
  drawPixelLine(sbCtx, 202, 18, 217, 24, PAL.slimeHi, 2);
  sbCtx.fillStyle = PAL.slimeSpec;
  sbCtx.fillRect(46, 48, 6, 1);
  sbCtx.fillRect(178, 20, 8, 1);
  sbCtx.fillRect(208, 20, 6, 1);

  // Subtle organic skin fold creases on neck & cheek
  drawPixelLine(sbCtx, 166, 36, 188, 44, PAL.slimeDark, 1);
  drawPixelLine(sbCtx, 182, 33, 202, 41, PAL.slimeDeep, 1);
  drawPixelLine(sbCtx, 198, 34, 212, 40, PAL.slimeDeep, 1);

  // Subtle bioluminescent jade gland pores along neck flank & tail ridge
  sbCtx.fillStyle = PAL.glowMid;
  sbCtx.fillRect(184, 30, 2, 2);
  sbCtx.fillRect(198, 34, 2, 2);
  sbCtx.fillRect(58, 48, 2, 2);
  sbCtx.fillStyle = PAL.glowCore;
  sbCtx.fillRect(184, 30, 1, 1);
  sbCtx.fillRect(58, 48, 1, 1);

  applyPixelOutline(snailBody, PAL.outlineSlime);

  // ------------------------------------------------------------------
  // 7. EXPRESSIVE BIOLUMINESCENT EYE-STALK ORBS (Front 14x14, Back 12x12)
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
    tankShell,
    apertureLip,
    spiralHub,
    mainCannon,
    exhaustFar: makeExhaust(true),
    exhaustNear: makeExhaust(false),
    snailBody,
    eyeOrbFront: makeEyeOrb(14, false),
    eyeOrbBack: makeEyeOrb(12, true),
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
  desc: '水没した廃都の底を這い回る、赤錆の鉄甲戦車を渦巻く殻として背負う巨大蝸牛。蒼緑に発光する触角と主砲を備えた重装甲殻で泥濘を進む（現在は造形・歩行モーションの先行公開中）。',
  color: '#3ee8a8',
  p2Color: '#ffaa44',

  maxHp: 8800,
  hp: 8800,
  delayedHp: 8800,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  corePos: { x: 690, y: 158, r: 30 },
  headPos: { x: 580, y: 202, r: 24 },

  x: 690,
  y: 238,
  vx: 0,
  facing: -1,
  treadPhase: 0,
  bodyBounce: 0,
  bodyPitch: 0,
  cannonAngle: -0.14,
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
    this.cannonAngle = -0.14;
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
    this.corePos = { x: this.x - this.facing * 26, y: GY() - 72, r: 30 };
    this.headPos = { x: this.x + this.facing * 98, y: GY() - 32, r: 24 };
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
    return [{ x: this.x - this.facing * 24, y: GY() - 102, type: 'BOSS' }];
  },

  getHitTargets(): HitTarget[] {
    return [
      { id: 'HEAD', x: this.headPos!.x, y: this.headPos!.y, r: 26, mult: 1.0, crit: true },
      { id: 'SHELL', x: this.x - this.facing * 26, y: GY() - 70, r: 54, mult: 0.4, crit: false },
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
    this.vx = lerp(this.vx, targetVx, Math.min(1, 0.08 * dt));
    const prevX = this.x;
    this.x = clamp(this.x + this.vx * dt, 165, WW() - 165);
    const movedDx = this.x - prevX;
    const isMoving = Math.abs(movedDx) > 0.05;
    this.state = isMoving ? 'MOVE' : 'IDLE';

    // Drive slow menacing rotation of the central spiral sprocket hub inside the shell
    this.treadPhase += movedDx * this.facing * 0.14 + (isMoving ? 0.05 * dt : 0.015 * dt);
    const speedRatio = clamp(Math.abs(this.vx) / 1.1, 0, 1);

    // Weighty slow rocking of the massive coiled tank-shell on the snail's back
    const targetBounce = isMoving
      ? Math.sin(this.slimeWavePhase * 0.9) * 2.1 * speedRatio
      : Math.sin(this.breathPhase) * 0.9;
    this.bodyBounce = lerp(this.bodyBounce, targetBounce, Math.min(1, 0.22 * dt));

    const targetPitch =
      -this.vx * this.facing * 0.016 +
      (isMoving
        ? Math.cos(this.slimeWavePhase * 0.45) * 0.018
        : Math.sin(this.breathPhase * 0.7) * 0.008);
    const prevPitch = this.bodyPitch;
    this.bodyPitch = lerp(this.bodyPitch, targetPitch, Math.min(1, 0.12 * dt));

    // Elevated main cannon secondary spring suspension (combined with -0.07 shell tilt => ~-12° upward!)
    const pitchImpulse = (this.bodyPitch - prevPitch) * 0.75;
    const restCannon =
      -0.14 +
      (isMoving
        ? Math.sin(this.slimeWavePhase * 0.9 - 0.8) * 0.025 * speedRatio
        : Math.sin(this.breathPhase * 0.8) * 0.008);
    const springForce =
      (restCannon - this.cannonAngle) * 0.08 - this.cannonSpringVel * 0.24 - pitchImpulse;
    this.cannonSpringVel += springForce * dt;
    this.cannonAngle = clamp(this.cannonAngle + this.cannonSpringVel * dt, -0.28, -0.02);

    // Track player position/height with the glowing bioluminescent eye-stalks
    const eyeBaseX = this.x + this.facing * 98;
    const eyeBaseY = gy - 44;
    const targetLookDy = player.y - 16 - eyeBaseY;
    const targetLookDx = Math.max(54, Math.abs(player.x - eyeBaseX));
    const targetStalkAngle = clamp(Math.atan2(targetLookDy, targetLookDx) * 0.5, -0.52, 0.24);
    this.stalkLookAngle = lerp(this.stalkLookAngle, targetStalkAngle, Math.min(1, 0.12 * dt));

    // Exhaust soot puffs from rear bolted twin tank exhaust stacks
    this.puffTimer += dt;
    const puffInterval = isMoving ? 10 : 24;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pipe =
        Math.random() < 0.5 ? { ox: rearDir * 94, oy: -102 } : { ox: rearDir * 102, oy: -94 };
      this.exhaustPuffs.push({
        x: this.x + pipe.ox,
        y: gy + pipe.oy + this.bodyBounce,
        vx: rearDir * (0.42 + Math.random() * 0.28) - this.vx * 0.2,
        vy: -(0.72 + Math.random() * 0.42),
        size: isMoving ? 8 : 6,
        maxSize: isMoving ? 18 + Math.random() * 6 : 12 + Math.random() * 4,
        life: 0,
        maxLife: isMoving ? 52 + Math.random() * 20 : 42 + Math.random() * 18,
        tinted: Math.random() < 0.24,
        seed: Math.random() * 10,
      });
    }

    // Restrained emerald slime drops falling from the shell aperture rim
    this.dropTimer += dt;
    if (this.dropTimer >= (isMoving ? 34 : 58)) {
      this.dropTimer = 0;
      this.slimeDrops.push({
        x: this.x + this.facing * (34 + Math.random() * 14),
        y: gy - 34 + this.bodyBounce,
        vy: 0.18,
        len: 4 + Math.random() * 2,
      });
    }

    // Wet glistening slime trail left behind the snail tail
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

    this.corePos!.x = this.x - this.facing * 26;
    this.corePos!.y = gy - 72 + this.bodyBounce;
    this.headPos!.x = this.x + this.facing * 98;
    this.headPos!.y = gy - 32 + this.bodyBounce * 0.25;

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

    // 2. Grounded contact shadow beneath the snail's continuous sole
    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 16, 0.58)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -100 : -136)), gy - 2, 236, 4);
    ctx.fillStyle = 'rgba(18, 92, 76, 0.28)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -92 : -128)), gy - 1, 220, 2);
    ctx.restore();

    // 3. Billowy pixel-art exhaust smoke clouds
    for (const p of this.exhaustPuffs) {
      drawPixelSmoke(ctx, p);
    }

    // Body local transform: +X is forward, y=0 is GROUND
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(gy));
    ctx.scale(dir, 1);

    // Classic heavy battle tank tilted gently back like a worn shell!
    const shellTilt = -0.09 + pitch;
    const shellX = -18;
    const shellY = Math.round(-44 + bounce);

    // 4. REAL HEAVY BATTLE-TANK SHELL (drawn BEHIND emerging snail neck!)
    //    Includes twin rear exhausts, main cannon, sloped turret, cupola & bolted hull skirts.
    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);

    // 4a. Far exhaust smokestack protruding from rear engine deck
    ctx.save();
    ctx.translate(-74, -22);
    ctx.rotate(-0.24);
    ctx.drawImage(sp.exhaustFar, -11, -34);
    ctx.restore();

    // 4b. Long heavy stepped main cannon emerging from front turret mantlet
    ctx.save();
    ctx.translate(42, -45);
    ctx.rotate(this.cannonAngle);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.mainCannon, -12, -13);
    ctx.restore();

    // 4c. Classic angular sloped heavy tank hull + turret + bolted side skirts
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.tankShell, -96, -86);
    ctx.restore();

    // 4d. Near exhaust smokestack bolted firmly to rear engine deck
    ctx.save();
    ctx.translate(-80, -14);
    ctx.rotate(-0.28);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.32)';
    ctx.drawImage(sp.exhaustNear, -11, -32);
    ctx.restore();

    ctx.restore(); // end tank-shell transform

    // 5. SLEEK EMERALD-JADE SNAIL BODY emerging straight out from under the tank glacis!
    const headBob = Math.sin(this.slimeWavePhase * 0.85) * 1.2;
    const footStretch = Math.cos(this.slimeWavePhase * 0.85) * 1.6;
    const bodyX = Math.round(-108 + footStretch * 0.3);
    const bodyY = Math.round(-63 + headBob * 0.2);

    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.snailBody, bodyX, bodyY);
    ctx.restore();

    // 6. FULL FOREGROUND SIDE ARMOR SKIRTS + FRONT FENDER LIP (drawn IN FRONT of snail body!)
    //    Wraps cleanly over the snail's back & neck so the snail literally crawls INSIDE the real tank hull.
    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.apertureLip, -96, -20);
    ctx.restore();

    // Animated peristaltic muscle waves gliding along the slender sole
    const waveProg = (this.slimeWavePhase * 0.55) % 1;
    const w1 = Math.round(bodyX + 34 + ((waveProg * 180) % 180));
    const w2 = Math.round(bodyX + 34 + (((waveProg + 0.5) * 180) % 180));
    ctx.fillStyle = PAL.slimeLight;
    ctx.fillRect(w1, -5, 13, 2);
    ctx.fillRect(w2, -5, 11, 2);
    ctx.fillStyle = PAL.slimeHi;
    ctx.fillRect(w1 + 2, -5, 6, 1);

    // Subtle delicate jaw slime droplet hanging from lower snout lip
    const snoutBaseX = bodyX + 230;
    const droolH = Math.round(2 + Math.sin(this.slimeWavePhase * 1.5) * 1.5);
    ctx.fillStyle = PAL.slimeLight;
    ctx.fillRect(snoutBaseX, -8, 1, droolH);
    ctx.fillStyle = PAL.slimeSpec;
    ctx.fillRect(snoutBaseX, -8 + droolH, 1, 1);

    // 7. Short delicate curved lower sensory feelers hovering above road
    for (const side of [0, 1]) {
      const fx = bodyX + 231 + side * 4;
      const fy = -11 + side * 2;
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

    // 8. Expressive distinctly-separated bioluminescent eye-stalks tracking player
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

    drawEyeStalk(bodyX + 206, bodyY + 18, 42, -0.68, 1.3, true);
    drawEyeStalk(bodyX + 220, bodyY + 23, 44, -0.2, 0.0, false);

    ctx.restore(); // end body facing transform

    // 9. Falling emerald slime drops
    for (const d of this.slimeDrops) {
      ctx.fillStyle = PAL.slimeLight;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - d.len), 1, Math.round(d.len));
      ctx.fillStyle = PAL.slimeSpec;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - 1), 1, 2);
    }
  },
};
