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
  // 1. COILED HEAVY IRON TANK SHELL (166 x 136, pivot center (88, 74))
  //    Reads IMMEDIATELY as a huge rounded spiral snail shell forged from
  //    a rusted heavy battleship/tank turret!
  //    - NO flat bottom tracks underneath (instead spare track links wrap
  //      the outer curved armor rim & a drive-sprocket forms the spiral hub!)
  //    - Wide arched dark hollow opening on lower-front where the snail emerges.
  // ------------------------------------------------------------------
  const [tankShell, tsCtx] = makeCanvas(166, 136);
  const cx = 74;
  const cy = 76;

  // Rear dark hollow base shadow & main rounded bulbous armored snail-shell dome
  fillEllipse(tsCtx, cx - 2, cy + 4, 60, 52, PAL.ironDeep);
  fillEllipse(tsCtx, cx, cy, 60, 52, PAL.ironDark);

  // Extended front-upper armored brow/mantlet shoulder housing main cannon
  fillPoly(
    tsCtx,
    [
      [78, 25],
      [118, 32],
      [142, 46],
      [144, 68],
      [128, 76],
      [96, 68],
    ],
    PAL.ironDark
  );

  // Extended lower-front armored collar housing the snug hollow aperture cave
  fillPoly(
    tsCtx,
    [
      [82, 68],
      [130, 68],
      [136, 98],
      [126, 122],
      [74, 124],
      [58, 114],
    ],
    PAL.ironDeep
  );

  // Lit middle armored whorl band (classic spiral snail shell mass curving clockwise!)
  fillEllipse(tsCtx, cx + 2, cy - 4, 54, 46, PAL.ironMid);
  fillPoly(
    tsCtx,
    [
      [82, 26],
      [118, 34],
      [140, 48],
      [138, 66],
      [108, 62],
      [78, 52],
    ],
    PAL.ironMid
  );

  // Upper sky-lit armored dome crescent (strong top-front directional lighting!)
  fillEllipse(tsCtx, cx + 6, cy - 12, 46, 34, PAL.ironLight);
  fillEllipse(tsCtx, cx - 2, cy + 2, 40, 32, PAL.ironMid);

  // Clean curved armor plate crown specular bevel
  for (let a = -2.6; a <= -0.25; a += 0.03) {
    const px = cx + Math.cos(a) * 55;
    const py = cy + Math.sin(a) * 47;
    tsCtx.fillStyle = PAL.ironHi;
    tsCtx.fillRect(Math.round(px), Math.round(py), 3, 2);
    if (a > -2.1 && a < -0.75) {
      tsCtx.fillStyle = PAL.ironSpec;
      tsCtx.fillRect(Math.round(px), Math.round(py), 2, 1);
    }
  }

  // Welded spare caterpillar-track links hugging the curved rear-upper armor shell rim!
  // (Real WW2 tank crews welded track links onto curved turrets for armor — iconic tank DNA!)
  for (let i = 0; i < 11; i++) {
    const ang = -2.88 + i * 0.21;
    const rusted = i === 1 || i === 5 || i === 9;
    drawArcTrackLink(tsCtx, cx, cy, 56, ang, 10, 7, rusted);
  }

  // Coiled armored snail-shell whorl ribs curving inward toward the central spiral hub!
  const drawRadialSeam = (ang: number, r0: number, r1: number) => {
    const x0 = cx + Math.cos(ang) * r0;
    const y0 = cy + Math.sin(ang) * r0;
    const x1 = cx + Math.cos(ang) * r1;
    const y1 = cy + Math.sin(ang) * r1;
    drawPixelLine(tsCtx, x0, y0, x1, y1, PAL.ironDeep, 2);
    drawPixelLine(tsCtx, x0 + 1, y0 - 1, x1 + 1, y1 - 1, PAL.ironLight, 1);
  };
  for (const ang of [-2.45, -1.75, -1.05, 2.75, 2.15]) {
    drawRadialSeam(ang, 29, 54);
  }

  // Faded industrial brass tactical stripe curving across one outer armor segment
  for (let a = -2.28; a <= -1.92; a += 0.04) {
    drawPixelLine(
      tsCtx,
      cx + Math.cos(a) * 34,
      cy + Math.sin(a) * 31,
      cx + Math.cos(a) * 47,
      cy + Math.sin(a) * 42,
      a < -2.1 ? PAL.brassMid : PAL.brassDark,
      2
    );
  }

  // Iconic spiral whorl groove spiraling 1.7 turns around the side face of the tank shell!
  for (let t = 0; t <= 1.0; t += 0.004) {
    const ang = -0.3 + t * Math.PI * 3.15;
    const rx = 50 * (1 - t * 0.62);
    const ry = 43 * (1 - t * 0.62);
    const sx = cx + Math.cos(ang) * rx;
    const sy = cy + Math.sin(ang) * ry;
    tsCtx.fillStyle = PAL.outlineIron;
    tsCtx.fillRect(Math.round(sx - 1), Math.round(sy - 1), 3, 3);
    tsCtx.fillStyle = PAL.ironDark;
    tsCtx.fillRect(Math.round(sx), Math.round(sy + 1), 2, 2);
    if (Math.sin(ang) < 0.35) {
      tsCtx.fillStyle = PAL.ironHi;
      tsCtx.fillRect(Math.round(sx), Math.round(sy - 2), 2, 1);
    }
  }

  // Armored rear cooling louvers + recessed emerald furnace glow slots embedded on rear whorl
  for (let ly = 66; ly <= 86; ly += 5) {
    tsCtx.fillStyle = PAL.ironDeep;
    tsCtx.fillRect(22, ly, 16, 3);
    if (ly === 71 || ly === 76) {
      tsCtx.fillStyle = PAL.glowDeep;
      tsCtx.fillRect(24, ly + 1, 12, 1);
      tsCtx.fillStyle = PAL.glowMid;
      tsCtx.fillRect(25, ly + 1, 3, 1);
      tsCtx.fillRect(30, ly + 1, 3, 1);
    } else {
      tsCtx.fillStyle = PAL.ironMid;
      tsCtx.fillRect(22, ly + 2, 16, 1);
    }
  }

  // Narrow seam-hugging oxidized red-rust corrosion bands & rain-rust streaks
  drawRustCluster(
    tsCtx,
    [
      [30, 102],
      [44, 98],
      [49, 102],
      [45, 107],
      [33, 108],
      [28, 105],
    ],
    34,
    107,
    8
  );
  drawRustCluster(
    tsCtx,
    [
      [90, 38],
      [104, 40],
      [105, 44],
      [93, 45],
      [88, 42],
    ],
    96,
    44,
    10
  );
  drawRustCluster(tsCtx, [
    [60, 117],
    [74, 116],
    [76, 121],
    [62, 122],
  ]);

  drawRustStreak(tsCtx, 46, 38, 14, 2, true);
  drawRustStreak(tsCtx, 66, 30, 11, 2, false);
  drawRustStreak(tsCtx, 110, 41, 15, 2, true);
  drawRustStreak(tsCtx, 28, 86, 10, 2, false);

  // Subtle glistening emerald slime pooled at the very base rim of the tank shell
  drawPixelLine(tsCtx, 44, 120, 74, 125, PAL.slimeDark, 3);
  drawPixelLine(tsCtx, 49, 119, 68, 123, PAL.slimeMid, 2);
  tsCtx.fillStyle = PAL.slimeLight;
  tsCtx.fillRect(54, 120, 4, 1);
  tsCtx.fillRect(65, 122, 3, 1);

  // Raised steel rivets tracing the outer armored coil ring
  for (let i = 0; i < 12; i++) {
    const a = -2.55 + i * 0.42;
    const rx = Math.round(cx + Math.cos(a) * 44);
    const ry = Math.round(cy + Math.sin(a) * 38);
    if (rx < 116 && ry < 116) {
      drawRivet(tsCtx, rx, ry, i % 4 === 1);
    }
  }

  // Central dark recessed circular well where the rotating sprocket spiral hub sits!
  fillEllipse(tsCtx, cx, cy, 20, 20, PAL.ironDeep);
  fillEllipse(tsCtx, cx, cy, 17, 17, PAL.outlineIron);
  // Soft deep emerald core backlight inside the spiral well
  fillEllipse(tsCtx, cx, cy, 11, 11, PAL.slimeDeep);
  fillEllipse(tsCtx, cx, cy, 6, 6, PAL.glowDeep);

  // Heavy Rounded Cast-Steel Gun Mantlet Shield on front-upper brow
  fillPoly(
    tsCtx,
    [
      [112, 34],
      [142, 42],
      [148, 56],
      [142, 70],
      [114, 68],
    ],
    PAL.ironDark
  );
  fillPoly(
    tsCtx,
    [
      [114, 35],
      [140, 42],
      [144, 51],
      [114, 50],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(116, 36, 20, 2);
  drawRivet(tsCtx, 119, 55, false);
  drawRivet(tsCtx, 119, 62, true);
  drawRustStreak(tsCtx, 134, 58, 9, 2, true);

  // Cylindrical Commander Cupola Dome sitting atop the rounded tank-shell crown!
  fillPoly(
    tsCtx,
    [
      [56, 26],
      [60, 12],
      [90, 12],
      [96, 26],
    ],
    PAL.ironMid
  );
  fillPoly(
    tsCtx,
    [
      [60, 12],
      [90, 12],
      [94, 18],
      [58, 18],
    ],
    PAL.ironLight
  );
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(62, 10, 26, 3);
  tsCtx.fillStyle = PAL.ironSpec;
  tsCtx.fillRect(65, 10, 18, 1);
  // Narrow recessed armored periscope visor slit with controlled emerald glow
  tsCtx.fillStyle = PAL.ironDeep;
  tsCtx.fillRect(78, 15, 13, 5);
  tsCtx.fillStyle = PAL.glowDeep;
  tsCtx.fillRect(80, 17, 9, 2);
  tsCtx.fillStyle = PAL.glowMid;
  tsCtx.fillRect(82, 17, 6, 1);
  tsCtx.fillStyle = PAL.glowCore;
  tsCtx.fillRect(85, 17, 2, 1);
  drawRivet(tsCtx, 62, 21, false);
  drawRivet(tsCtx, 71, 21, true);
  drawRivet(tsCtx, 80, 22, false);
  drawRivet(tsCtx, 88, 22, false);
  drawRustStreak(tsCtx, 64, 19, 6, 1, false);

  // Thin radio whip antenna stub behind cupola
  tsCtx.fillStyle = PAL.ironDark;
  tsCtx.fillRect(57, 2, 2, 16);
  tsCtx.fillStyle = PAL.ironHi;
  tsCtx.fillRect(57, 1, 1, 14);
  tsCtx.fillStyle = PAL.rustMid;
  tsCtx.fillRect(56, 15, 4, 3);

  // Subtle recessed hollow mouth cavity on lower-front edge (tightly sized to match snail's torso!)
  fillPoly(
    tsCtx,
    [
      [108, 72],
      [130, 72],
      [136, 98],
      [130, 122],
      [96, 124],
      [96, 92],
    ],
    PAL.outlineIron
  );
  fillPoly(
    tsCtx,
    [
      [111, 76],
      [126, 76],
      [132, 99],
      [127, 120],
      [104, 121],
    ],
    '#07090d'
  );

  applyPixelOutline(tankShell, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 2. CENTRAL SPIRAL SPROCKET HUB (34 x 34)
  //    A rusted toothed tank drive-sprocket forming the hypnotic spiral core
  //    of the snail shell! Slowly turns while glowing emerald inside.
  // ------------------------------------------------------------------
  const [spiralHub, shCtx] = makeCanvas(34, 34);
  const hc = 17;
  // 8 bold toothed sprocket cogs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tx = Math.round(hc + Math.cos(a) * 14);
    const ty = Math.round(hc + Math.sin(a) * 14);
    shCtx.fillStyle = i % 3 === 0 ? PAL.rustLight : PAL.ironHi;
    shCtx.fillRect(tx - 2, ty - 2, 4, 4);
  }
  fillEllipse(shCtx, hc, hc, 12.5, 12.5, PAL.ironMid);
  fillEllipse(shCtx, hc - 0.5, hc - 1, 10.5, 10.5, PAL.ironLight);
  fillEllipse(shCtx, hc + 0.5, hc + 0.8, 10.5, 10.5, PAL.ironMid);
  // Recessed emerald-glowing cutout vents between spokes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const vx = Math.round(hc + Math.cos(a) * 7.2);
    const vy = Math.round(hc + Math.sin(a) * 7.2);
    fillEllipse(shCtx, vx, vy, 2.2, 2.2, PAL.glowDeep);
    shCtx.fillStyle = PAL.glowMid;
    shCtx.fillRect(vx, vy, 1, 1);
  }
  // Rusted center bolt boss
  fillEllipse(shCtx, hc, hc, 4.2, 4.2, PAL.rustMid);
  shCtx.fillStyle = PAL.rustHi;
  shCtx.fillRect(hc - 2, hc - 2, 2, 2);
  shCtx.fillStyle = PAL.ironSpec;
  shCtx.fillRect(hc - 1, hc - 1, 1, 1);
  applyPixelOutline(spiralHub, PAL.outlineIron);

  // ------------------------------------------------------------------
  // 3. ROLLED ARMORED SHELL APERTURE LIP (46 x 62)
  //    Drawn IN FRONT of the snail's emerging neck so the snail literally
  //    crawls OUT OF the hollow tank-shell mouth! Fuses cleanly upward
  //    into the gun mantlet brow & wraps tightly around the snail torso.
  // ------------------------------------------------------------------
  const [apertureLip, alCtx] = makeCanvas(46, 62);
  // Thick curved rolled-steel collar hugging the upper-right rim & sloping down over the snail's back
  fillPoly(
    alCtx,
    [
      [0, 2],
      [22, 4],
      [33, 18],
      [35, 36],
      [30, 56],
      [18, 56],
      [20, 36],
      [16, 20],
      [4, 14],
      [0, 14],
    ],
    PAL.ironMid
  );
  // Dark shadowed inner bevel underneath the rolled flange
  fillPoly(
    alCtx,
    [
      [19, 35],
      [35, 35],
      [30, 56],
      [18, 56],
    ],
    PAL.ironDark
  );
  // Top-front lit steel bevel lip
  fillPoly(
    alCtx,
    [
      [2, 2],
      [22, 4],
      [32, 17],
      [24, 22],
      [13, 11],
      [2, 9],
    ],
    PAL.ironLight
  );
  alCtx.fillStyle = PAL.ironHi;
  alCtx.fillRect(3, 3, 17, 2);
  alCtx.fillStyle = PAL.ironSpec;
  alCtx.fillRect(6, 3, 10, 1);
  // Heavy rivets along rolled aperture flange
  drawRivet(alCtx, 9, 9, false);
  drawRivet(alCtx, 21, 14, true);
  drawRivet(alCtx, 27, 26, false);
  drawRivet(alCtx, 26, 39, true);
  drawRivet(alCtx, 22, 50, false);
  // Rust dripping from lower aperture rim
  drawRustStreak(alCtx, 27, 36, 12, 2, true);
  drawRustStreak(alCtx, 17, 15, 6, 1, false);

  // Glistening emerald slime mantle cuff sealing the snail's back cleanly to the steel lip!
  drawPixelLine(alCtx, 19, 21, 23, 34, PAL.slimeLight, 3);
  drawPixelLine(alCtx, 23, 34, 21, 52, PAL.slimeMid, 4);
  drawPixelLine(alCtx, 23, 36, 20, 54, PAL.slimeDark, 2);
  alCtx.fillStyle = PAL.slimeHi;
  alCtx.fillRect(20, 23, 2, 4);
  alCtx.fillRect(22, 33, 2, 4);
  // Small glistening slime bead hanging under upper lip
  alCtx.fillStyle = PAL.slimeLight;
  alCtx.fillRect(26, 19, 2, 5);
  alCtx.fillStyle = PAL.slimeSpec;
  alCtx.fillRect(26, 23, 1, 1);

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

  // Natural curved cast shadow dropped by the front steel aperture lip onto the emerging neck
  fillPoly(
    sbCtx,
    [
      [126, 20],
      [142, 22],
      [147, 36],
      [144, 54],
      [128, 54],
      [130, 36],
    ],
    PAL.slimeDeep
  );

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

    // Exhaust soot puffs from rear curved shell smokestacks
    this.puffTimer += dt;
    const puffInterval = isMoving ? 10 : 24;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pipe =
        Math.random() < 0.5 ? { ox: rearDir * 78, oy: -124 } : { ox: rearDir * 96, oy: -110 };
      this.exhaustPuffs.push({
        x: this.x + pipe.ox,
        y: gy + pipe.oy + this.bodyBounce,
        vx: rearDir * (0.42 + Math.random() * 0.28) - this.vx * 0.2,
        vy: -(0.7 + Math.random() * 0.4),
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

    // Rest heavy coiled shell cleanly atop the ground plane (zero poke-through below road!)
    const shellTilt = -0.04 + pitch;
    const shellX = -22;
    const shellY = Math.round(-60 + bounce);

    // 4. MASSIVE COILED ARMORED TANK-SHELL (drawn BEHIND emerging snail neck!)
    //    Includes exhaust stacks, spiral dome body, rotating sprocket hub & elevated main cannon.
    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);

    // 4a. Far exhaust smokestack protruding cleanly from upper-rear crest of shell
    ctx.save();
    ctx.translate(-34, -36);
    ctx.rotate(-0.46);
    ctx.drawImage(sp.exhaustFar, -11, -30);
    ctx.restore();

    // 4b. Long heavy stepped main cannon emerging from front-upper gun mantlet
    ctx.save();
    ctx.translate(44, -20);
    ctx.rotate(this.cannonAngle);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.mainCannon, -12, -13);
    ctx.restore();

    // 4c. Coiled heavy riveted iron tank-shell dome
    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.tankShell, -88, -74);
    ctx.restore();

    // 4d. Slowly rotating toothed drive-sprocket spiral hub nested in the shell's center coil!
    ctx.save();
    ctx.translate(-14, 2);
    ctx.rotate(this.treadPhase * 0.35);
    ctx.drawImage(sp.spiralHub, -17, -17);
    ctx.restore();

    // 4e. Near exhaust smokestack seated cleanly along rear-upper ridge (clear of center coil!)
    ctx.save();
    ctx.translate(-48, -22);
    ctx.rotate(-0.58);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.32)';
    ctx.drawImage(sp.exhaustNear, -11, -28);
    ctx.restore();

    ctx.restore(); // end tank-shell transform

    // 5. SLEEK UNIFIED EMERALD-JADE SNAIL BODY sliding cleanly OUT OF the shell mouth!
    const headBob = Math.sin(this.slimeWavePhase * 0.85) * 1.2;
    const footStretch = Math.cos(this.slimeWavePhase * 0.85) * 1.6;
    const bodyX = Math.round(-106 + footStretch * 0.3);
    const bodyY = Math.round(-63 + headBob * 0.2);

    ctx.save();
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.snailBody, bodyX, bodyY);
    ctx.restore();

    // 6. ROLLED ARMORED SHELL APERTURE LIP (drawn IN FRONT of the snail's emerging neck!)
    //    Tightly aligned with tankShell's carved mouth and overlapping down cleanly onto the foot sole.
    ctx.save();
    ctx.translate(shellX, shellY);
    ctx.rotate(shellTilt);
    if (this.hitFlash > 0) ctx.filter = 'brightness(1.38)';
    ctx.drawImage(sp.apertureLip, 22, -2);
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
