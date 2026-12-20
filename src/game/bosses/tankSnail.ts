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
  // 1. CLASSIC HEAVY BATTLE-TANK SHELL (184 x 126, pivot (92, 86))
  //    Compactly proportioned rear deck so the snail's long, fleshy tail
  //    extends unmistakably behind the hull while the tank sits forward
  //    over the snail's arched back and proud emerging neck!
  // ------------------------------------------------------------------
  const [tankShell, tsCtx] = makeCanvas(184, 126);

  // Dark hollow interior belly cavity (visible behind the emerging snail neck & tail)
  fillPoly(
    tsCtx,
    [
      [24, 92],
      [150, 82],
      [154, 108],
      [108, 112],
      [28, 110],
    ],
    '#07090d'
  );

  // Faint shadowed rusted sprocket/broken track remnants tucked INSIDE rear bay
  fillEllipse(tsCtx, 38, 105, 8, 8, PAL.ironDeep);
  fillEllipse(tsCtx, 38, 105, 5, 5, PAL.rustDeep);
  fillEllipse(tsCtx, 38, 105, 2.5, 2.5, PAL.rustDark);
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(28, 102, 4, 10);
  tsCtx.fillRect(30, 109, 16, 4);
  tsCtx.fillStyle = PAL.rustDark;
  tsCtx.fillRect(32, 110, 5, 2);
  tsCtx.fillRect(40, 110, 4, 2);
  fillEllipse(tsCtx, 58, 107, 6, 6, '#0d1016');
  fillEllipse(tsCtx, 58, 107, 3.5, 3.5, PAL.ironDeep);

  // --- LOWER HULL & ENGINE DECK ---
  fillPoly(
    tsCtx,
    [
      [22, 60],
      [56, 56],
      [130, 54],
      [158, 68],
      [156, 82],
      [24, 86],
    ],
    PAL.ironDark
  );
  // Stepped rear engine deck + top lit armor plane
  fillPoly(
    tsCtx,
    [
      [24, 60],
      [58, 56],
      [130, 54],
      [156, 68],
      [146, 72],
      [26, 74],
    ],
    PAL.ironMid
  );
  // Sky-lit crisp sloped front glacis armor bevel
  fillPoly(
    tsCtx,
    [
      [122, 54],
      [130, 54],
      [158, 68],
      [148, 71],
    ],
    PAL.ironLight
  );
  drawPixelLine(tsCtx, 128, 55, 156, 68, PAL.ironHi, 2);
  drawPixelLine(tsCtx, 24, 60, 56, 56, PAL.ironLight, 2);

  // Small recessed emerald driver's vision slit on upper glacis brow
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(130, 63, 12, 4);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(132, 64, 8, 2);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(134, 64, 4, 1);

  // Spare rusted front glacis tow-hook shackle
  tsCtx.fillStyle = PAL.rustDeep;
  tsCtx.fillRect(150, 72, 5, 5);
  tsCtx.fillStyle = PAL.rustMid;
  tsCtx.fillRect(151, 73, 3, 2);

  // Rear engine deck cooling vent slits + armored mudguard corner
  for (let vy = 62; vy <= 71; vy += 3) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(29, vy, 16, 2);
    tsCtx.fillStyle = PAL.glowDeep;
    if (vy === 65) tsCtx.fillRect(32, vy + 1, 9, 1);
  }
  // Welded spare track block on front glacis side for authentic tank detail
  for (let i = 0; i < 2; i++) {
    drawArcTrackLink(tsCtx, 134 + i * 9, 59, 0.1, 0.42, 7, 5, i === 1);
  }

  // Dark lower hull shadow under the turret ring & skirt mount bar
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(24, 74, 132, 6);
  // Subtle oxidized rust corrosion hugging rear hull base
  drawRustCluster(
    tsCtx,
    [
      [25, 96],
      [38, 94],
      [41, 100],
      [35, 103],
      [26, 103],
    ],
    30,
    100,
    5
  );

  // --- HEAVY ANGULAR SLOPED TANK TURRET ---
  fillPoly(
    tsCtx,
    [
      [44, 56],
      [40, 28],
      [48, 20],
      [110, 20],
      [129, 34],
      [131, 54],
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
      [108, 21],
      [126, 34],
      [125, 48],
    ],
    PAL.ironMid
  );
  // Strong sky-lit top sloped roof & front turret cheek
  fillPoly(
    tsCtx,
    [
      [49, 21],
      [108, 21],
      [126, 34],
      [108, 34],
      [46, 28],
    ],
    PAL.ironLight
  );
  fillPoly(
    tsCtx,
    [
      [50, 20],
      [108, 20],
      [114, 24],
      [48, 24],
    ],
    PAL.ironHi
  );
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(54, 20, 48, 1);

  // Sloped vertical weld seams separating bustle, crew turret & front cheek
  drawPixelLine(tsCtx, 72, 22, 72, 54, PAL.ironDeep, 2);
  drawPixelLine(tsCtx, 74, 22, 74, 54, PAL.ironLight, 1);
  drawPixelLine(tsCtx, 102, 22, 106, 54, PAL.ironDeep, 2);
  drawPixelLine(tsCtx, 104, 22, 108, 54, PAL.ironLight, 1);

  // Side turret hand-rail / stowage bar & faded brass tactical emblem
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(79, 28, 19, 2);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(80, 27, 17, 1);
  tsCtx.fillStyle = PAL.brassDark;
  tsCtx.fillRect(80, 35, 16, 12);
  tsCtx.fillStyle = PAL.brassMid;
  tsCtx.fillRect(80, 35, 14, 5);
  tsCtx.fillStyle = PAL.ironMid;
  tsCtx.fillRect(86, 37, 2, 8);
  // Subtle weathered number-tick stencils beside emblem
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(98, 37, 2, 6);
  tsCtx.fillRect(101, 37, 1, 6);

  // Rear turret bustle cooling louvers + glowing emerald furnace vents
  for (let ly = 29; ly <= 45; ly += 4) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(46, ly, 20, 3);
    if (ly === 33 || ly === 37) {
      tsCtx.fillStyle = PAL.glowDeep;
      tsCtx.fillRect(48, ly + 1, 16, 1);
      tsCtx.fillStyle = PAL.glowMid;
      tsCtx.fillRect(50, ly + 1, 4, 1);
      tsCtx.fillRect(57, ly + 1, 4, 1);
    } else {
      tsCtx.fillStyle = PAL.ironMid;
      tsCtx.fillRect(46, ly + 2, 20, 1);
    }
  }

  // Draped wet sunken-ruin algae/moss over rear turret bustle edge
  tsCtx.fillStyle = PAL.slimeDeep;
  tsCtx.fillRect(42, 23, 10, 4);
  tsCtx.fillRect(41, 27, 5, 5);
  tsCtx.fillStyle = PAL.slimeDark;
  tsCtx.fillRect(43, 22, 8, 3);
  tsCtx.fillRect(42, 25, 4, 4);
  tsCtx.fillRect(48, 25, 2, 4);
  tsCtx.fillStyle = PAL.slimeMid;
  tsCtx.fillRect(43, 22, 5, 2);
  tsCtx.fillRect(42, 26, 2, 2);

  // Smoke-grenade launcher tubes bolted beside front turret cheek
  fillPoly(
    tsCtx,
    [
      [111, 27],
      [121, 23],
      [123, 26],
      [113, 30],
    ],
    PAL.ironDark
  );
  drawPixelLine(tsCtx, 112, 27, 121, 23, PAL.ironHi, 1);

  // Heavy Cast-Steel Gun Mantlet Shield on front turret face
  fillPoly(
    tsCtx,
    [
      [114, 29],
      [135, 32],
      [139, 44],
      [134, 54],
      [114, 53],
    ],
    PAL.ironDark
  );
  fillPoly(
    tsCtx,
    [
      [116, 30],
      [134, 33],
      [137, 41],
      [116, 40],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(117, 31, 15, 2);
  drawRivet(tsCtx, 118, 44, false);
  drawRivet(tsCtx, 118, 49, true);
  drawRustStreak(tsCtx, 129, 42, 10, 2, true);

  // Crisp turret rivets & directional rust streaks
  for (const [rx, ry, r] of [
    [77, 25, false],
    [91, 25, true],
    [77, 50, true],
    [95, 50, false],
    [109, 27, false],
    [110, 49, true],
  ] as Array<[number, number, boolean]>) {
    drawRivet(tsCtx, rx, ry, r);
  }
  drawRustStreak(tsCtx, 91, 26, 9, 2, true);
  drawRustStreak(tsCtx, 68, 43, 11, 2, false);
  drawRustStreak(tsCtx, 102, 36, 15, 2, true);
  drawRustCluster(tsCtx, [
    [80, 49],
    [93, 48],
    [96, 53],
    [81, 54],
  ]);

  // Turret ring dark collar seam meeting the hull deck
  tsCtx.fillStyle = PAL.outlineIron;
  tsCtx.fillRect(46, 54, 84, 2);

  // --- COMMANDER CUPOLA (antenna drawn procedurally with spring sway!) ---
  fillPoly(
    tsCtx,
    [
      [66, 20],
      [70, 8],
      [96, 8],
      [101, 20],
    ],
    PAL.ironMid
  );
  fillPoly(
    tsCtx,
    [
      [70, 8],
      [96, 8],
      [99, 13],
      [68, 13],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(72, 6, 22, 3);
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(75, 6, 15, 1);
  // Narrow emerald periscope visor slit
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(85, 12, 11, 4);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(87, 13, 7, 2);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(89, 13, 4, 1);
  tsCtx.fillStyle = PAL.glowCore;
  tsCtx.fillRect(91, 13, 2, 1);
  drawRivet(tsCtx, 72, 16, false);
  drawRivet(tsCtx, 79, 16, true);
  drawRivet(tsCtx, 94, 17, false);

  // Antenna socket mount on cupola rear edge
  tsCtx.fillStyle = PAL.rustMid;
  tsCtx.fillRect(64, 12, 5, 4);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(65, 11, 3, 2);

  applyPixelOutline(tankShell, PAL.outlineIron);

  const [spiralHub] = makeCanvas(2, 2);

  // ------------------------------------------------------------------
  // 3. FOREGROUND SIDE ARMOR SKIRTS (シュルツェン) + FRONT FENDER (184 x 60)
  //    Drawn IN FRONT of the snail's body so the snail physically sits
  //    INSIDE the hollowed-out real battle tank, with organic algae &
  //    wet slime draping cleanly off the rusted bottom hems!
  // ------------------------------------------------------------------
  const [apertureLip, alCtx] = makeCanvas(184, 60);

  // 3 bolted armor skirt panels tightly framing the middle-rear torso
  const fgSkirts: Array<[number, number, number, number]> = [
    [22, 10, 27, 29],
    [51, 9, 28, 30],
    [81, 8, 28, 30],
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
  drawRustStreak(alCtx, 26, 17, 15, 2, true);
  drawRustStreak(alCtx, 56, 15, 16, 2, false);
  drawRustStreak(alCtx, 92, 14, 15, 2, true);

  // Subtle emerald moss & wet slime squeezed along the bottom hem of the steel skirts
  alCtx.fillStyle = PAL.slimeDeep;
  alCtx.fillRect(22, 36, 27, 4);
  alCtx.fillRect(51, 36, 28, 4);
  alCtx.fillRect(81, 35, 28, 4);
  alCtx.fillStyle = PAL.slimeDark;
  alCtx.fillRect(23, 37, 25, 3);
  alCtx.fillRect(52, 37, 26, 3);
  alCtx.fillRect(82, 36, 26, 3);
  alCtx.fillStyle = PAL.slimeMid;
  alCtx.fillRect(27, 38, 12, 2);
  alCtx.fillRect(59, 38, 12, 2);
  alCtx.fillRect(88, 37, 10, 2);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(30, 38, 5, 1);
  alCtx.fillRect(62, 38, 4, 1);
  // Draped wet algae hanging lightly off rear skirt seam right over the snail tail
  alCtx.fillStyle = PAL.slimeDark;
  alCtx.fillRect(21, 37, 4, 6);
  alCtx.fillStyle = PAL.slimeMid;
  alCtx.fillRect(22, 38, 2, 4);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(49, 38, 2, 5);
  alCtx.fillStyle = PAL.slimeSpec;
  alCtx.fillRect(49, 42, 1, 1);

  // 4th front-arch armor fender angled down to frame the emerging slim snail neck cleanly
  fillPoly(
    alCtx,
    [
      [110, 8],
      [142, 7],
      [162, 13],
      [162, 26],
      [148, 28],
      [134, 34],
      [126, 38],
      [110, 38],
    ],
    PAL.ironMid
  );
  // Dark shadowed underside rim facing the snail's emerging back
  fillPoly(
    alCtx,
    [
      [132, 32],
      [162, 24],
      [158, 28],
      [136, 35],
      [127, 38],
      [119, 38],
    ],
    PAL.ironDark
  );
  // Sky-lit continuous top bevel ridge matching the 3 rear skirts
  fillPoly(
    alCtx,
    [
      [110, 8],
      [142, 7],
      [162, 13],
      [157, 16],
      [139, 11],
      [110, 12],
    ],
    PAL.ironLight
  );
  alCtx.fillStyle = PAL.ironHi;
  alCtx.fillRect(111, 8, 29, 2);
  alCtx.fillStyle = PAL.ironSpec;
  alCtx.fillRect(115, 8, 18, 1);
  drawRivet(alCtx, 114, 14, false);
  drawRivet(alCtx, 129, 14, true);
  drawRivet(alCtx, 148, 16, false);
  drawRivet(alCtx, 114, 28, true);
  drawRustStreak(alCtx, 131, 16, 10, 2, true);
  drawRustStreak(alCtx, 149, 18, 7, 2, false);

  // Subtle wet slime seal + draped algae tucked snugly under the lowered front fender bevel
  drawPixelLine(alCtx, 127, 37, 136, 34, PAL.slimeDark, 2);
  drawPixelLine(alCtx, 136, 34, 157, 27, PAL.slimeMid, 2);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(139, 33, 4, 1);
  alCtx.fillStyle = PAL.slimeDark;
  alCtx.fillRect(157, 24, 4, 6);
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(152, 28, 2, 5);
  alCtx.fillStyle = PAL.slimeSpec;
  alCtx.fillRect(152, 32, 1, 1);

  // Narrow oxidized rust corrosion band hugging rear lower skirt edge
  drawRustCluster(
    alCtx,
    [
      [23, 31],
      [35, 29],
      [38, 34],
      [32, 37],
      [24, 36],
    ],
    29,
    35,
    4
  );

  applyPixelOutline(apertureLip, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 4. LONG STEPPED HEAVY MAIN CANNON (120 x 26, pivot x=12, y=13)
  // ------------------------------------------------------------------
  const [mainCannon, cCtx] = makeCanvas(120, 26);

  // Heavy breech recoil collar
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(2, 5, 20, 16);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(3, 6, 18, 10);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(3, 6, 18, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(3, 6, 18, 2);
  drawRustStreak(cCtx, 11, 12, 8, 2, true);

  // Armored recoil sleeve
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(22, 7, 24, 12);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(22, 7, 24, 8);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(22, 7, 24, 4);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(22, 7, 24, 2);
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(42, 7, 4, 12);
  cCtx.fillStyle = PAL.rustMid;
  cCtx.fillRect(42, 8, 3, 7);

  // Long slender main barrel tube
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(46, 9, 52, 8);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(46, 9, 52, 5);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(46, 9, 52, 3);
  cCtx.fillStyle = PAL.ironSpec;
  cCtx.fillRect(46, 9, 52, 1);

  // Cylindrical Bore Evacuator Bulge (排煙エジェクター)
  fillPoly(
    cCtx,
    [
      [62, 6],
      [83, 6],
      [85, 9],
      [85, 17],
      [83, 20],
      [62, 20],
      [60, 17],
      [60, 9],
    ],
    PAL.ironDark
  );
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(61, 7, 23, 9);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(62, 6, 21, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(63, 6, 19, 2);
  cCtx.fillStyle = PAL.ironSpec;
  cCtx.fillRect(64, 6, 15, 1);
  drawRustStreak(cCtx, 62, 11, 8, 2, true);
  drawRustStreak(cCtx, 81, 12, 7, 2, false);

  // Heavy Slotted Muzzle Brake
  cCtx.fillStyle = PAL.ironDark;
  cCtx.fillRect(96, 5, 22, 16);
  cCtx.fillStyle = PAL.ironMid;
  cCtx.fillRect(96, 5, 22, 11);
  cCtx.fillStyle = PAL.ironLight;
  cCtx.fillRect(96, 5, 22, 5);
  cCtx.fillStyle = PAL.ironHi;
  cCtx.fillRect(96, 5, 22, 2);
  cCtx.fillStyle = PAL.ironDeep;
  cCtx.fillRect(101, 9, 5, 8);
  cCtx.fillRect(109, 9, 5, 8);
  cCtx.fillRect(116, 9, 2, 8);
  cCtx.fillStyle = PAL.glowDeep;
  cCtx.fillRect(102, 12, 3, 3);
  cCtx.fillRect(110, 12, 3, 3);
  cCtx.fillStyle = PAL.glowMid;
  cCtx.fillRect(103, 13, 2, 1);
  cCtx.fillRect(111, 13, 2, 1);
  cCtx.fillStyle = PAL.rustDark;
  cCtx.fillRect(96, 16, 4, 5);
  cCtx.fillRect(106, 17, 3, 4);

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
  // 6. REAL-SNAIL SILHOUETTE BODY (304 x 56, flat sole y=53)
  //    Drawn at bodyX = -152, bodyY = -53 => local x=-140..+120:
  //    • Sharp flat triangular TAIL wedge:   x=12..56  (local -140..-96)
  //    • Low rounded saddle hump under tank: x=56..190 (local -96..+38)
  //    • Slim, low, tubular horizontal NECK: x=190..266 (local +38..+114)
  //    • Blunt compact vertical HEAD face:   x=266..272 (local +114..+120)
  //    Smooth cel-shaded emerald skin — ZERO scaly/reticulated patterns!
  // ------------------------------------------------------------------
  const [snailBody, sbCtx] = makeCanvas(304, 56);

  // Outer shaded body silhouette matching the reference snail diagram
  fillPoly(
    sbCtx,
    [
      [12, 52],
      [24, 47],
      [42, 41],
      [62, 35],
      [88, 24],
      [114, 18],
      [152, 18],
      [176, 24],
      [194, 30],
      [226, 30],
      [256, 29],
      [266, 29],
      [271, 35],
      [272, 43],
      [269, 49],
      [262, 53],
      [14, 53],
    ],
    PAL.slimeDark
  );

  // Clean smooth mid-jade volume across tail, arched saddle, long tubular neck & blunt head
  fillPoly(
    sbCtx,
    [
      [19, 49],
      [38, 43],
      [62, 36],
      [90, 25],
      [116, 19],
      [150, 19],
      [175, 25],
      [194, 31],
      [226, 31],
      [256, 30],
      [265, 30],
      [269, 36],
      [269, 44],
      [262, 47],
      [24, 48],
    ],
    PAL.slimeMid
  );

  // Smooth cel-shaded top-lit dorsal ridge flowing seamlessly tail -> neck -> brow
  fillPoly(
    sbCtx,
    [
      [24, 47],
      [44, 41],
      [64, 35],
      [92, 24],
      [118, 19],
      [150, 19],
      [174, 25],
      [194, 31],
      [228, 31],
      [264, 30],
      [267, 34],
      [262, 37],
      [226, 38],
      [190, 38],
      [164, 34],
      [90, 36],
      [60, 42],
      [34, 47],
    ],
    PAL.slimeLight
  );

  // Grounded darker shadow cast across the saddle directly beneath the heavy tank shell
  fillPoly(
    sbCtx,
    [
      [64, 34],
      [90, 24],
      [116, 18],
      [152, 18],
      [176, 24],
      [190, 30],
      [178, 34],
      [148, 29],
      [112, 29],
      [76, 36],
    ],
    PAL.slimeDark
  );

  // Subtle fleshy mantle collar lip right where the long neck emerges from the shell mouth
  drawPixelLine(sbCtx, 178, 26, 192, 31, PAL.slimeDark, 3);
  drawPixelLine(sbCtx, 180, 25, 193, 30, PAL.slimeMid, 2);

  // Smooth ground-hugging foot sole flange running uninterrupted tail tip to chin
  sbCtx.fillStyle = PAL.slimeDeep;
  sbCtx.fillRect(15, 49, 249, 4);
  sbCtx.fillStyle = PAL.slimeDark;
  sbCtx.fillRect(20, 47, 243, 2);
  // Barely noticeable smooth tonal contour along the sole edge (zero noisy stripes!)
  sbCtx.fillStyle = PAL.slimeMid;
  sbCtx.fillRect(30, 47, 14, 1);
  sbCtx.fillRect(204, 47, 22, 1);
  sbCtx.fillRect(236, 47, 16, 1);

  // Crisp glossy wet dorsal highlight along exposed sharp tail & long flat tubular neck
  drawPixelLine(sbCtx, 22, 47, 56, 37, PAL.slimeHi, 2);
  drawPixelLine(sbCtx, 196, 31, 261, 30, PAL.slimeHi, 2);
  sbCtx.fillStyle = PAL.slimeSpec;
  sbCtx.fillRect(30, 44, 6, 1);
  sbCtx.fillRect(46, 40, 6, 1);
  sbCtx.fillRect(208, 30, 10, 1);
  sbCtx.fillRect(236, 30, 12, 1);
  sbCtx.fillRect(256, 30, 6, 1);

  // Soft tiny chin tuck on the compact blunt vertical head
  sbCtx.fillStyle = PAL.outlineSlime;
  sbCtx.fillRect(262, 48, 6, 2);

  applyPixelOutline(snailBody, PAL.outlineSlime);

  // ------------------------------------------------------------------
  // 7. EYELESS BIOLUMINESCENT SENSORY BULBS (smooth eerie knobs — NO pupils!)
  // ------------------------------------------------------------------
  const makeEyeOrb = (size: number, back: boolean) => {
    const [orb, oCtx] = makeCanvas(size, size);
    const c = (size - 1) / 2;
    const r = size * 0.34;
    fillEllipse(oCtx, c, c, r, r * 1.12, back ? PAL.slimeDark : PAL.slimeMid);
    fillEllipse(oCtx, c, c - 0.3, r - 1.1, r - 0.8, back ? PAL.glowDeep : PAL.glowMid);
    fillEllipse(oCtx, c + 0.3, c - 0.6, Math.max(0.8, r - 2.1), Math.max(0.8, r - 1.9), back ? PAL.glowMid : PAL.glowCore);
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
    eyeOrbFront: makeEyeOrb(10, false),
    eyeOrbBack: makeEyeOrb(9, true),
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
  corePos: { x: 664, y: 156, r: 30 },
  headPos: { x: 592, y: 222, r: 24 },

  x: 690,
  y: 238,
  vx: 0,
  facing: -1,
  treadPhase: 0,
  bodyBounce: 0,
  bodyPitch: 0,
  cannonAngle: -0.14,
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
    this.cannonAngle = -0.14;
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
    this.corePos = { x: this.x - this.facing * 26, y: GY() - 82, r: 30 };
    this.headPos = { x: this.x + this.facing * 98, y: GY() - 16, r: 24 };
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
    return [{ x: this.x - this.facing * 26, y: GY() - 114, type: 'BOSS' }];
  },

  getHitTargets(): HitTarget[] {
    return [
      { id: 'HEAD', x: this.headPos!.x, y: this.headPos!.y, r: 26, mult: 1.0, crit: true },
      { id: 'SHELL', x: this.x - this.facing * 26, y: GY() - 82, r: 54, mult: 0.4, crit: false },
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
      -0.14 +
      (isMoving
        ? Math.sin(this.slimeWavePhase * 0.9 - 0.8) * 0.025 * speedRatio
        : Math.sin(this.breathPhase * 0.8) * 0.008);
    const springForce =
      (restCannon - this.cannonAngle) * 0.08 - this.cannonSpringVel * 0.24 - pitchImpulse;
    this.cannonSpringVel += springForce * dt;
    this.cannonAngle = clamp(this.cannonAngle + this.cannonSpringVel * dt, -0.28, -0.02);

    // Springy radio whip antenna swaying with acceleration, pitch, and gentle wind
    const accelKick = (this.vx - prevVx) * this.facing * -0.55;
    const antRest = -0.1 + Math.sin(this.breathPhase * 1.4) * 0.06;
    this.antennaVel += ((antRest - this.antennaAngle) * 0.11 - this.antennaVel * 0.18 + accelKick) * dt;
    this.antennaAngle = clamp(this.antennaAngle + this.antennaVel * dt, -0.68, 0.52);

    // Subtle eerie directional lean of the eyeless glowing sensory tentacles
    const eyeBaseX = this.x + this.facing * 112;
    const eyeBaseY = gy - 26;
    const targetLookDy = player.y - 16 - eyeBaseY;
    const targetLookDx = Math.max(54, Math.abs(player.x - eyeBaseX));
    const targetStalkAngle = clamp(Math.atan2(targetLookDy, targetLookDx) * 0.28, -0.26, 0.14);
    this.stalkLookAngle = lerp(this.stalkLookAngle, targetStalkAngle, Math.min(1, 0.08 * dt));

    // Exhaust soot puffs from high, slightly rear-mounted twin tank exhaust stacks
    this.puffTimer += dt;
    const puffInterval = isMoving ? 10 : 24;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pipe =
        Math.random() < 0.5 ? { ox: rearDir * 94, oy: -108 } : { ox: rearDir * 100, oy: -100 };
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

    // Restrained emerald slime drops falling from front fender & rear skirt rims
    this.dropTimer += dt;
    if (this.dropTimer >= (isMoving ? 34 : 58)) {
      this.dropTimer = 0;
      const isFront = Math.random() < 0.65;
      this.slimeDrops.push({
        x: this.x + this.facing * (isFront ? 32 + Math.random() * 6 : -(92 + Math.random() * 6)),
        y: gy + (isFront ? -39 : -28) + this.bodyBounce,
        vy: 0.18,
        len: 4 + Math.random() * 2,
      });
    }

    // Wet glistening slime trail spawned cleanly right at the sharp rear tail tip
    this.trailTimer += dt;
    if (isMoving && this.trailTimer >= 6) {
      this.trailTimer = 0;
      this.slimeTrail.push({
        x: this.x - this.facing * (134 + Math.random() * 8),
        w: 14 + Math.random() * 10,
        life: 0,
        maxLife: 165,
        hasGlint: Math.random() < 0.55,
      });
    }

    this.corePos!.x = this.x - this.facing * 26;
    this.corePos!.y = gy - 82 + this.bodyBounce;
    this.headPos!.x = this.x + this.facing * 98;
    this.headPos!.y = gy - 16 + this.bodyBounce * 0.15;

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

    // 2. Grounded contact shadow spanning full sharp tail tip to blunt head
    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 16, 0.58)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -140 : -122)), gy - 2, 262, 4);
    ctx.fillStyle = 'rgba(18, 92, 76, 0.28)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -130 : -112)), gy - 1, 242, 2);
    ctx.restore();

    // 3. Billowy pixel-art exhaust smoke clouds
    for (const p of this.exhaustPuffs) {
      drawPixelSmoke(ctx, p);
    }

    // Body local transform: +X is forward, y=0 is GROUND
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(gy));
    ctx.scale(dir, 1);

    // Tank shell perched HIGHER and slightly REARWARD over the low saddle hump,
    // letting the slender tubular neck stretch way out forward like a real snail!
    const shellTilt = -0.04 + pitch;
    const shellX = -26;
    const shellY = Math.round(-52 + bounce);

    // 4. REAL HEAVY BATTLE-TANK SHELL (drawn BEHIND emerging snail body)
    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);

    // 4a. Far exhaust smokestack protruding from rear engine deck
    ctx.save();
    ctx.translate(-68, -22);
    ctx.rotate(-0.22);
    ctx.drawImage(sp.exhaustFar, -11, -34);
    ctx.restore();

    // 4b. Long heavy stepped main cannon emerging from front turret mantlet
    ctx.save();
    ctx.translate(38, -45);
    ctx.rotate(this.cannonAngle);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.mainCannon, -12, -13);
    ctx.restore();

    // 4c. Heavy tank hull + sloped turret + cupola
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.tankShell, -92, -86);
    ctx.restore();

    // 4d. Springy procedural radio whip antenna behind cupola
    const antBaseX = -26;
    const antBaseY = -74;
    const antTipX = antBaseX + Math.sin(this.antennaAngle) * 19;
    const antTipY = antBaseY - Math.cos(this.antennaAngle) * 19;
    const antMidX = antBaseX + Math.sin(this.antennaAngle * 0.45) * 10;
    const antMidY = antBaseY - Math.cos(this.antennaAngle * 0.45) * 10;
    drawPixelLine(ctx, antBaseX, antBaseY, antMidX, antMidY, PAL.outlineIron, 3);
    drawPixelLine(ctx, antMidX, antMidY, antTipX, antTipY, PAL.outlineIron, 2);
    drawPixelLine(ctx, antBaseX, antBaseY, antMidX, antMidY, PAL.ironLight, 1);
    drawPixelLine(ctx, antMidX, antMidY, antTipX, antTipY, PAL.ironHi, 1);
    ctx.fillStyle = PAL.glowMid;
    ctx.fillRect(Math.round(antTipX - 1), Math.round(antTipY - 1), 2, 2);

    // 4e. Near exhaust smokestack bolted firmly to rear engine deck
    ctx.save();
    ctx.translate(-74, -14);
    ctx.rotate(-0.26);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.32)';
    ctx.drawImage(sp.exhaustNear, -11, -32);
    ctx.restore();

    ctx.restore(); // end tank-shell transform

    // 5. REAL-SNAIL SILHOUETTE BODY (sharp wedge tail + saddle + slim horizontal neck + blunt head)
    const headBob = Math.sin(this.slimeWavePhase * 0.85) * (0.35 + this.crawlSpeed * 0.5);
    const footStretch = Math.cos(this.treadPhase * 0.6) * (this.crawlSpeed * 1.2);
    const bodyX = Math.round(-152 + footStretch * 0.3);
    const bodyY = Math.round(-53 + headBob * 0.14);

    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.snailBody, bodyX, bodyY);
    ctx.restore();

    // Subtle organic muscular ground-grip pulses strictly when actually crawling
    if (this.crawlSpeed > 0.08) {
      const rippleAlpha = clamp(this.crawlSpeed * 0.68, 0, 0.62);
      ctx.save();
      ctx.globalAlpha = rippleAlpha;
      for (let i = 0; i < 4; i++) {
        const u = ((i * 0.25 + this.treadPhase * 0.14) % 1 + 1) % 1;
        const rx = Math.round(bodyX + 24 + u * 234);
        const bulge = Math.sin(u * Math.PI);
        if (bulge > 0.12) {
          ctx.fillStyle = PAL.slimeDeep;
          ctx.fillRect(rx - 4, -2, 8, 2);
          ctx.fillStyle = PAL.slimeDark;
          ctx.fillRect(rx - 3, -4, 6, 2);
          ctx.fillStyle = PAL.slimeMid;
          ctx.fillRect(rx - 2, -5, 4, 1);
        }
      }
      ctx.restore();
    }

    // 5b. Subtle stretching wet slime filaments bridging front fender & rear skirt rims to the saddle
    const slimeStretch = Math.round(Math.sin(this.slimeWavePhase * 0.9) * 1.2);
    const fStrandX = 11;
    const fStrandY = Math.round(-36 + bounce * 0.9);
    ctx.fillStyle = 'rgba(49, 188, 157, 0.56)';
    ctx.fillRect(fStrandX, fStrandY, 1, Math.max(5, 8 + slimeStretch));
    ctx.fillStyle = 'rgba(113, 235, 200, 0.58)';
    ctx.fillRect(fStrandX + 6, fStrandY - 2, 1, Math.max(5, 10 - slimeStretch));
    const rStrandX = -92;
    const rStrandY = Math.round(-30 + bounce * 0.9);
    ctx.fillStyle = 'rgba(49, 188, 157, 0.52)';
    ctx.fillRect(rStrandX, rStrandY, 1, Math.max(6, 12 + slimeStretch));

    // 6. FOREGROUND SIDE ARMOR SKIRTS + FRONT FENDER LIP (IN FRONT of snail body!)
    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.apertureLip, -92, -20);

    // Subtle dangling rusted tow-chain link swaying gently off rear hull corner above the wedge tail
    const chainSway = clamp(-this.antennaAngle * 5, -3.5, 3.5);
    const cx0 = -69;
    const cy0 = 18;
    for (let k = 0; k < 3; k++) {
      const lx = Math.round(cx0 + chainSway * ((k + 1) / 3) * 0.6);
      const ly = cy0 + k * 4;
      ctx.fillStyle = PAL.outlineIron;
      ctx.fillRect(lx - 2, ly, 4, 4);
      ctx.fillStyle = k === 1 ? PAL.rustMid : PAL.ironDark;
      ctx.fillRect(lx - 1, ly + 1, 2, 2);
    }
    ctx.restore();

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
      // Pass 3: Subtle top wet moisture ridge on foreground tentacles
      if (!isBack) {
        ctx.fillStyle = PAL.slimeHi;
        for (let i = 1; i < pts.length - 1; i += 2) {
          const p = pts[i];
          ctx.fillRect(p.x, p.y - Math.max(1, Math.floor(p.r * 0.65)), 2, 1);
        }
      }
    };

    // 7. Tiny short forward-pointing lower feelers (前触角) at lower front chin corner
    for (const side of [0, 1]) {
      const fx = bodyX + 266 + side * 2;
      const fy = -8 + side * 2;
      const sway = Math.sin(this.stalkWavePhase * 1.15 + side * 1.8) * 1.0;
      const tx = fx + 7;
      const ty = Math.min(-2, fy + 4 + sway);
      drawPixelTentacle(fx, fy, fx + 4, fy + 1.5, tx, ty, 1.3, 0.85, side === 0);
      ctx.fillStyle = PAL.slimeHi;
      ctx.fillRect(Math.round(tx - 1), Math.round(ty - 1), 2, 2);
    }

    // 8. Long straight angled-upward EYELESS upper tentacles (no pupils, no blink — eerie glowing bulbs!)
    const drawSensorStalk = (
      baseX: number,
      baseY: number,
      len: number,
      baseAng: number,
      phaseOffset: number,
      isBack: boolean
    ) => {
      const wave = Math.sin(this.stalkWavePhase * 0.72 + phaseOffset) * 0.045;
      const ang = baseAng + this.stalkLookAngle * 0.45 + wave;
      // Nearly straight sleek stalk like the real snail diagram
      const midX = baseX + Math.cos(ang - 0.05) * (len * 0.52);
      const midY = baseY + Math.sin(ang - 0.05) * (len * 0.52);
      const tipX = baseX + Math.cos(ang) * len;
      const tipY = baseY + Math.sin(ang) * len;

      drawPixelTentacle(baseX, baseY, midX, midY, tipX, tipY, isBack ? 2.1 : 2.5, 1.25, isBack);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowPulse = 0.14 + Math.sin(this.breathPhase * 1.65 + phaseOffset) * 0.075;
      const gx = Math.round(tipX);
      const gy2 = Math.round(tipY);
      ctx.fillStyle = `rgba(56, 232, 174, ${glowPulse.toFixed(2)})`;
      ctx.fillRect(gx - 4, gy2 - 5, 8, 10);
      ctx.fillRect(gx - 5, gy2 - 4, 10, 8);
      ctx.fillStyle = `rgba(118, 255, 214, ${(glowPulse * 0.55).toFixed(2)})`;
      ctx.fillRect(gx - 2, gy2 - 7, 4, 14);
      ctx.fillRect(gx - 7, gy2 - 2, 14, 4);
      ctx.globalCompositeOperation = 'source-over';

      const orb = isBack ? sp.eyeOrbBack : sp.eyeOrbFront;
      ctx.drawImage(orb, Math.round(tipX - orb.width / 2), Math.round(tipY - orb.height / 2));
      ctx.restore();
    };

    drawSensorStalk(bodyX + 258, bodyY + 30, 38, -1.04, 1.4, true);
    drawSensorStalk(bodyX + 265, bodyY + 31, 41, -0.82, 0.0, false);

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
