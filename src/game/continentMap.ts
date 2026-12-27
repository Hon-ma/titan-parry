import { Const } from './constants';
import { getNodeDossier, isDossierVisible, MAP_NODE_DOSSIERS } from './bossDossierData';
import { PixelArt } from './pixelArt';
import {
  drawAbyssCloakPreview,
  drawChibiSlime,
  drawFloatingAshuraRing,
  drawFloatingElderCore,
  drawFloatingRuneTablet,
  drawStaticScarfTail,
  drawTyrantTail,
  PlayerSpriteSet,
} from './playerSprites';
import { BossRecord, PlayerComputedStats } from './types';

export interface MapPlayerVisual {
  sprites: PlayerSpriteSet;
  stats: PlayerComputedStats;
}

export const MAP_W = 960;
export const MAP_H = 540;
export const MAIN_NODE_COUNT = 6;

export interface MapPoint {
  x: number;
  y: number;
}

export interface ContinentNodeGeo {
  nodeIndex: number;
  x: number;
  y: number;
  pctX: number;
  pctY: number;
  isBranch?: boolean;
  parentNodeIndex?: number;
  labelAbove?: boolean;
}

export interface BranchRouteEdge {
  id: string;
  fromNode: number;
  toNode: number;
  points: MapPoint[];
  accentColor: string;
}

// Nodes spread across a vast 960x540 continent (viewport is 480x270, so terrain overflows all edges)
export const CONTINENT_NODES: ContinentNodeGeo[] = [
  { nodeIndex: 0, x: 168, y: 336, pctX: (168 / MAP_W) * 100, pctY: (336 / MAP_H) * 100 }, // 討伐団の前線砦
  { nodeIndex: 1, x: 328, y: 418, pctX: (328 / MAP_W) * 100, pctY: (418 / MAP_H) * 100 }, // 古代遺跡 (ヴォルカノス)
  { nodeIndex: 2, x: 542, y: 378, pctX: (542 / MAP_W) * 100, pctY: (378 / MAP_H) * 100 }, // 水没の廃都 (ゲル・アビス)
  { nodeIndex: 3, x: 688, y: 282, pctX: (688 / MAP_W) * 100, pctY: (282 / MAP_H) * 100 }, // 灼熱砂漠 (デザート・イーター)
  { nodeIndex: 4, x: 585, y: 138, pctX: (585 / MAP_W) * 100, pctY: (138 / MAP_H) * 100, labelAbove: true }, // 聖域の森 (エルダ・コア)
  { nodeIndex: 5, x: 292, y: 114, pctX: (292 / MAP_W) * 100, pctY: (114 / MAP_H) * 100, labelAbove: true }, // 修羅の霊峰 (ダークアシュラ)
  {
    nodeIndex: 6,
    x: 252,
    y: 456,
    pctX: (252 / MAP_W) * 100,
    pctY: (456 / MAP_H) * 100,
    isBranch: true,
    parentNodeIndex: 1,
  }, // 古代遺跡·深度II (セラフィオン)
  {
    nodeIndex: 7,
    x: 492,
    y: 444,
    pctX: (492 / MAP_W) * 100,
    pctY: (444 / MAP_H) * 100,
    isBranch: true,
    parentNodeIndex: 2,
  }, // 水没の廃都·深層 (ガル・シェルツァー)
];

// Multi-waypoint curved roads connecting main node i -> node i+1
export const ROUTE_SEGMENTS: MapPoint[][] = [
  [
    { x: 168, y: 336 },
    { x: 208, y: 362 },
    { x: 248, y: 392 },
    { x: 288, y: 412 },
    { x: 328, y: 418 },
  ],
  [
    { x: 328, y: 418 },
    { x: 382, y: 428 },
    { x: 438, y: 416 },
    { x: 492, y: 398 },
    { x: 542, y: 378 },
  ],
  [
    { x: 542, y: 378 },
    { x: 588, y: 356 },
    { x: 632, y: 332 },
    { x: 666, y: 308 },
    { x: 688, y: 282 },
  ],
  [
    { x: 688, y: 282 },
    { x: 690, y: 238 },
    { x: 666, y: 196 },
    { x: 628, y: 162 },
    { x: 585, y: 138 },
  ],
  [
    { x: 585, y: 138 },
    { x: 516, y: 122 },
    { x: 444, y: 126 },
    { x: 368, y: 124 },
    { x: 292, y: 114 },
  ],
];

// Depth branch roads extending outward from Depth 1 regional nodes
export const BRANCH_ROUTES: BranchRouteEdge[] = [
  {
    id: 'ruins_d2',
    fromNode: 1,
    toNode: 6,
    points: [
      { x: 328, y: 418 },
      { x: 308, y: 434 },
      { x: 282, y: 448 },
      { x: 252, y: 456 },
    ],
    accentColor: '#66eeff',
  },
  {
    id: 'sunken_d2',
    fromNode: 2,
    toNode: 7,
    points: [
      { x: 542, y: 378 },
      { x: 528, y: 404 },
      { x: 512, y: 426 },
      { x: 492, y: 444 },
    ],
    accentColor: '#3ee8a8',
  },
];

export interface MapWalkerState {
  currentNode: number;
  queue: number[];
  stepFrom: number;
  stepTo: number;
  progress: number;
  x: number;
  y: number;
  facing: 1 | -1;
  isMoving: boolean;
  walkCycle: number;
}

export interface RouteUnlockAnim {
  routeIndex: number; // 0..4 for main routes, -1 for branch routes
  fromNode: number;
  targetNode: number;
  progress: number; // 0..1
  completedBurstTimer: number;
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  col: string;
}

interface MapCloud {
  x: number;
  y: number;
  w: number;
  h: number;
  spd: number;
}

interface CoastSurfPoint {
  x: number;
  y: number;
  phase: number;
}

let mapTerrainCache: HTMLCanvasElement | null = null;
let mapMinimapCache: HTMLCanvasElement | null = null;
let coastSurfPixels: CoastSurfPoint[] = [];

const mapDust: DustPuff[] = [];
const mapClouds: MapCloud[] = [
  { x: 90, y: 68, w: 54, h: 14, spd: 0.14 },
  { x: 390, y: 190, w: 66, h: 16, spd: 0.1 },
  { x: 740, y: 92, w: 58, h: 14, spd: 0.16 },
  { x: 220, y: 455, w: 72, h: 16, spd: 0.12 },
  { x: 640, y: 420, w: 50, h: 12, spd: 0.18 },
  { x: 860, y: 245, w: 62, h: 15, spd: 0.11 },
  { x: 495, y: 52, w: 48, h: 12, spd: 0.13 },
];

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

type BiomeId = 'outpost' | 'ruins' | 'urban' | 'desert' | 'grove' | 'ashura' | 'central';

const HEX_RGB_CACHE = new Map<string, [number, number, number]>();

function hexToRgbTuple(hex: string): [number, number, number] {
  let cached = HEX_RGB_CACHE.get(hex);
  if (cached) return cached;
  const n = parseInt(hex.slice(1), 16);
  cached = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  HEX_RGB_CACHE.set(hex, cached);
  return cached;
}

function lerpHexColor(a: string, b: string, t: number): string {
  if (a === b) return a;
  const [ar, ag, ab] = hexToRgbTuple(a);
  const [br, bg, bb] = hexToRgbTuple(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

function sampleContinentBiome(
  x: number,
  y: number
): { primary: BiomeId; secondary: BiomeId; gap: number } {
  // Multi-octave organic domain warp so biome borders meander naturally like ridges & valleys
  const wx =
    x +
    Math.sin(y * 0.021 + x * 0.008) * 32 +
    Math.cos(y * 0.058 - x * 0.036) * 14 +
    Math.sin(x * 0.13 + y * 0.11) * 5;
  const wy =
    y +
    Math.cos(x * 0.023 - y * 0.009) * 30 +
    Math.sin(x * 0.055 + y * 0.042) * 14 +
    Math.cos(x * 0.12 - y * 0.14) * 5;

  const scores: Array<[BiomeId, number]> = [
    ['outpost', Math.hypot(wx - 156, wy - 332)],
    ['ruins', Math.hypot(wx - 324, wy - 420) - 6],
    ['urban', Math.hypot((wx - 544) * 1.05, wy - 378) + 6],
    ['desert', Math.hypot((wx - 750) * 0.76, (wy - 282) * 0.92) - 10],
    ['grove', Math.hypot((wx - 616) * 0.94, wy - 134) - 4],
    ['ashura', Math.hypot((wx - 278) * 0.9, wy - 114) - 6],
    ['central', Math.hypot((wx - 422) * 0.92, (wy - 256) * 1.12) + 34],
  ];

  let bestId: BiomeId = scores[0][0];
  let bestD = scores[0][1];
  let secondId: BiomeId = scores[1][0];
  let secondD = scores[1][1];
  if (secondD < bestD) {
    bestId = scores[1][0];
    bestD = scores[1][1];
    secondId = scores[0][0];
    secondD = scores[0][1];
  }

  for (let i = 2; i < scores.length; i++) {
    const [id, d] = scores[i];
    if (d < bestD) {
      secondId = bestId;
      secondD = bestD;
      bestId = id;
      bestD = d;
    } else if (d < secondD) {
      secondId = id;
      secondD = d;
    }
  }

  return { primary: bestId, secondary: secondId, gap: secondD - bestD };
}

function sampleBiomeColor(
  biome: BiomeId,
  x: number,
  y: number,
  val: number,
  tier: number,
  bayer: number,
  tierDropSouth: boolean,
  tierDropSouth2: boolean,
  tierRimNorth: boolean,
  isNorthCoastRim: boolean,
  purity: number
): string {
  const ridge = tier === 3;
  const highland = tier === 2;

  switch (biome) {
    case 'ashura': {
      if (tierDropSouth) return '#120b1c';
      if (tierDropSouth2) return '#201333';
      if (tierRimNorth || isNorthCoastRim) return '#6c5291';
      if (ridge) return bayer < 0.42 ? '#614882' : '#402c5c';
      if (highland) return bayer < 0.45 ? '#382752' : '#281b3d';
      return val > 0.78 ? '#211830' : '#171124';
    }
    case 'grove': {
      if (tierDropSouth) return '#0d261d';
      if (tierDropSouth2) return '#163d2e';
      if (tierRimNorth || isNorthCoastRim) return '#5ac995';
      if (ridge) return bayer < 0.45 ? '#48b07e' : '#31855e';
      if (highland) return bayer < 0.4 ? '#2c7855' : '#205e44';
      return val > 0.8 ? '#1b4f3a' : '#143c2d';
    }
    case 'desert': {
      const dune = Math.sin(x * 0.11 + y * 0.08 + Math.sin(y * 0.03) * 1.4);
      if (tierDropSouth) return '#4f2c10';
      if (tierDropSouth2) return '#6e3f19';
      if (tierRimNorth || isNorthCoastRim) return '#ebad60';
      if (ridge) return bayer < 0.45 ? '#db964a' : '#b87430';
      if (dune > 0.34) return '#d19249';
      if (dune > 0.05) return '#b57838';
      if (dune > -0.22) return bayer < 0.35 ? '#9c642c' : '#855221';
      return '#683e18';
    }
    case 'urban': {
      // Crumbled masonry density tapers off gracefully near edges
      const cellHash = hash2D(x >> 3, y >> 3);
      const block =
        (x % 14 === 0 || y % 12 === 0) && cellHash > 0.35 + (1 - purity) * 0.48;
      const innerRuin =
        x % 14 < 10 && y % 12 < 8 && cellHash > 0.68 + (1 - purity) * 0.28;
      if (tierDropSouth) return '#112224';
      if (block) return '#3b5759';
      if (innerRuin && val < 0.78) return '#24454a';
      if (val < 0.72) return '#17383b';
      return bayer < 0.45 ? '#264642' : '#1e3936';
    }
    case 'ruins': {
      const tileHash = hash2D(x >> 2, y >> 2);
      const tile =
        (x % 10 === 0 || y % 10 === 0) && tileHash > 0.4 + (1 - purity) * 0.45;
      if (tierDropSouth) return '#161c29';
      if (tierDropSouth2) return '#222b3d';
      if (tierRimNorth || isNorthCoastRim) return '#62759c';
      if (ridge) return '#4b5b7a';
      if (tile) return '#232c40';
      return bayer < 0.4 ? '#34415c' : '#2a354b';
    }
    case 'outpost': {
      if (tierDropSouth) return '#17261f';
      if (tierDropSouth2) return '#21362c';
      if (tierRimNorth || isNorthCoastRim) return '#7aa382';
      if (ridge) return bayer < 0.45 ? '#618569' : '#46664f';
      if (highland) return bayer < 0.45 ? '#436350' : '#334f41';
      return val > 0.8 ? '#314c3d' : '#263b31';
    }
    case 'central':
    default: {
      if (tierDropSouth) return '#14211b';
      if (tierDropSouth2) return '#1d3027';
      if (tierRimNorth || isNorthCoastRim) return '#6e9176';
      if (ridge) return bayer < 0.45 ? '#5b7a62' : '#415e4b';
      if (highland) return bayer < 0.45 ? '#3d594a' : '#2f473c';
      return val > 0.8 ? '#2b4237' : '#22342d';
    }
  }
}

function polylineLength(pts: MapPoint[]): number {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return total || 1;
}

export function samplePolyline(pts: MapPoint[], t: number): { x: number; y: number; dx: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const total = polylineLength(pts);
  let target = clamped * total;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    if (target <= segLen || i === pts.length - 2) {
      const f = Math.max(0, Math.min(1, target / segLen));
      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        dx: b.x - a.x,
      };
    }
    target -= segLen;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, dx: 1 };
}

export function getSegmentPoints(fromNode: number, toNode: number): MapPoint[] {
  if (fromNode < MAIN_NODE_COUNT && toNode < MAIN_NODE_COUNT) {
    if (toNode === fromNode + 1 && ROUTE_SEGMENTS[fromNode]) {
      return ROUTE_SEGMENTS[fromNode];
    }
    if (fromNode === toNode + 1 && ROUTE_SEGMENTS[toNode]) {
      return [...ROUTE_SEGMENTS[toNode]].reverse();
    }
  }
  for (const edge of BRANCH_ROUTES) {
    if (edge.fromNode === fromNode && edge.toNode === toNode) {
      return edge.points;
    }
    if (edge.toNode === fromNode && edge.fromNode === toNode) {
      return [...edge.points].reverse();
    }
  }
  return [CONTINENT_NODES[fromNode], CONTINENT_NODES[toNode]];
}

export function findMapPathBFS(
  fromNode: number,
  toNode: number,
  isNodeUnlocked: (nodeIdx: number) => boolean
): number[] {
  if (fromNode === toNode) return [];
  if (!isNodeUnlocked(toNode)) return [];

  const adj = new Map<number, number[]>();
  const addEdge = (a: number, b: number) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push(b);
    adj.get(b)!.push(a);
  };

  for (let i = 0; i < ROUTE_SEGMENTS.length; i++) {
    addEdge(i, i + 1);
  }
  for (const edge of BRANCH_ROUTES) {
    addEdge(edge.fromNode, edge.toNode);
  }

  const visited = new Set<number>([fromNode]);
  const parent = new Map<number, number>();
  const q: number[] = [fromNode];

  while (q.length > 0) {
    const cur = q.shift()!;
    if (cur === toNode) {
      const path: number[] = [];
      let trace = toNode;
      while (trace !== fromNode) {
        path.unshift(trace);
        trace = parent.get(trace)!;
      }
      return path;
    }
    for (const next of adj.get(cur) ?? []) {
      if (!visited.has(next) && isNodeUnlocked(next)) {
        visited.add(next);
        parent.set(next, cur);
        q.push(next);
      }
    }
  }
  return [];
}

export function getTargetMapCamera(focusX: number, focusY: number): { camX: number; camY: number } {
  // Position the focused node in the left-center ~37% so the right Dossier panel never covers it
  const maxCamX = MAP_W - Const.PW;
  const maxCamY = MAP_H - Const.PH;
  return {
    camX: Math.max(0, Math.min(maxCamX, focusX - 178)),
    camY: Math.max(0, Math.min(maxCamY, focusY - 138)),
  };
}

export function spawnMapDust(x: number, y: number, col: string, count = 2, speed = 0.6) {
  for (let i = 0; i < count; i++) {
    mapDust.push({
      x: x + (Math.random() - 0.5) * 6,
      y: y + (Math.random() - 0.5) * 4,
      vx: (Math.random() - 0.5) * speed,
      vy: -0.25 - Math.random() * 0.45,
      life: 0,
      maxLife: 18 + Math.random() * 14,
      col,
    });
  }
}

export function clearMapParticles() {
  mapDust.length = 0;
}

function drawBresenhamDottedLine(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  stepMask = 3
) {
  g.fillStyle = color;
  let ix0 = Math.round(x0);
  if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) return;
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;
  let step = 0;
  while (step <= 4096) {
    if (step % stepMask === 0) {
      g.fillRect(ix0, iy0, 1, 1);
    }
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
    step++;
  }
}

function drawCompassRose(g: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  // Subtle concentric chart rings
  for (let a = 0; a < 72; a++) {
    const rad = (a / 72) * Math.PI * 2;
    const rx = Math.round(cx + Math.cos(rad) * (radius - 2));
    const ry = Math.round(cy + Math.sin(rad) * (radius - 2));
    g.fillStyle = a % 3 === 0 ? '#5c7fb0' : '#243c5e';
    g.fillRect(rx, ry, 1, 1);
  }
  for (let a = 0; a < 48; a++) {
    const rad = (a / 48) * Math.PI * 2;
    const rx = Math.round(cx + Math.cos(rad) * (radius * 0.56));
    const ry = Math.round(cy + Math.sin(rad) * (radius * 0.56));
    g.fillStyle = '#33527d';
    g.fillRect(rx, ry, 1, 1);
  }

  // Diagonal secondary needles
  const diagLen = Math.round(radius * 0.68);
  for (let d = 2; d <= diagLen; d++) {
    const colLit = d % 2 === 0 ? '#8aa8cf' : '#4a6994';
    const colDark = '#1a2b45';
    g.fillStyle = colLit;
    g.fillRect(cx + d, cy - d, 1, 1);
    g.fillRect(cx - d, cy - d, 1, 1);
    g.fillRect(cx + d, cy + d, 1, 1);
    g.fillRect(cx - d, cy + d, 1, 1);
    g.fillStyle = colDark;
    g.fillRect(cx + d + 1, cy - d, 1, 1);
    g.fillRect(cx - d - 1, cy + d, 1, 1);
  }

  // Cardinal 4-point faceted star needles
  for (let i = 1; i <= radius; i++) {
    const halfW = Math.max(0, Math.round((1 - i / radius) * 3.2));
    // North needle (gilded gold)
    g.fillStyle = '#ffe585';
    g.fillRect(cx - halfW, cy - i, halfW + 1, 1);
    g.fillStyle = '#9e7023';
    g.fillRect(cx + 1, cy - i, halfW, 1);

    // South needle
    g.fillStyle = '#b4c9e8';
    g.fillRect(cx - halfW, cy + i, halfW + 1, 1);
    g.fillStyle = '#334d73';
    g.fillRect(cx + 1, cy + i, halfW, 1);

    // West & East needles
    g.fillStyle = '#b4c9e8';
    g.fillRect(cx - i, cy - halfW, 1, halfW + 1);
    g.fillRect(cx + i, cy - halfW, 1, halfW + 1);
    g.fillStyle = '#334d73';
    g.fillRect(cx - i, cy + 1, 1, halfW);
    g.fillRect(cx + i, cy + 1, 1, halfW);
  }

  // Jewel center hub
  g.fillStyle = '#0c1629';
  g.fillRect(cx - 3, cy - 3, 7, 7);
  g.fillStyle = '#e8b84b';
  g.fillRect(cx - 2, cy - 2, 5, 5);
  g.fillStyle = '#fff5bd';
  g.fillRect(cx - 1, cy - 1, 2, 2);

  // Tiny pixel "N" marker above north tip
  const ny = cy - radius - 8;
  g.fillStyle = '#ffe078';
  g.fillRect(cx - 2, ny, 1, 5);
  g.fillRect(cx + 2, ny, 1, 5);
  g.fillRect(cx - 1, ny + 1, 1, 1);
  g.fillRect(cx, ny + 2, 1, 1);
  g.fillRect(cx + 1, ny + 3, 1, 1);
}

function buildContinentTerrainCache(): HTMLCanvasElement {
  const W = MAP_W;
  const H = MAP_H;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const B = PixelArt.BAYER4;

  const landMask = new Uint8Array(W * H);
  const elevMap = new Float32Array(W * H);
  const tierMap = new Uint8Array(W * H);
  coastSurfPixels = [];

  // Expansive continent spine + coastal peninsulas + outer archipelagos filling 960x540
  const blobs = [
    // Western Outpost cliffs & northern headlands
    { x: 158, y: 332, rx: 95, ry: 74, w: 1.08 },
    { x: 96, y: 264, rx: 72, ry: 60, w: 0.92 },
    { x: 132, y: 416, rx: 64, ry: 48, w: 0.88 },
    // Southern Ancient Ruins cape & aqueduct cliffs
    { x: 326, y: 416, rx: 112, ry: 72, w: 1.08 },
    { x: 245, y: 446, rx: 68, ry: 46, w: 0.88 },
    { x: 418, y: 442, rx: 64, ry: 46, w: 0.86 },
    // Sunken Metropolis & marsh delta bay (intentionally carved bay on south)
    { x: 544, y: 374, rx: 102, ry: 72, w: 1.04 },
    { x: 632, y: 414, rx: 62, ry: 44, w: 0.88 },
    // Eastern Scorching Desert plateau & far-east badlands
    { x: 718, y: 286, rx: 122, ry: 96, w: 1.1 },
    { x: 854, y: 266, rx: 94, ry: 78, w: 0.96 },
    { x: 820, y: 368, rx: 74, ry: 52, w: 0.88 },
    // Sacred Grove highlands & northeastern coastal cliffs
    { x: 598, y: 146, rx: 124, ry: 82, w: 1.1 },
    { x: 745, y: 136, rx: 88, ry: 64, w: 0.95 },
    { x: 618, y: 66, rx: 84, ry: 48, w: 0.86 },
    // Northwestern Ashura Spirit Peak & obsidian crags
    { x: 294, y: 126, rx: 118, ry: 82, w: 1.12 },
    { x: 162, y: 118, rx: 88, ry: 64, w: 0.95 },
    { x: 438, y: 136, rx: 94, ry: 66, w: 1.0 },
    // Central continent interior & mountain heartland
    { x: 416, y: 264, rx: 175, ry: 118, w: 0.98 },
    { x: 556, y: 256, rx: 118, ry: 88, w: 0.94 },
    // Outer islands & sea stacks
    { x: 52, y: 176, rx: 28, ry: 20, w: 0.85 },
    { x: 64, y: 442, rx: 32, ry: 22, w: 0.84 },
    { x: 884, y: 132, rx: 38, ry: 26, w: 0.86 },
    { x: 780, y: 472, rx: 48, ry: 26, w: 0.85 },
    { x: 468, y: 492, rx: 32, ry: 18, w: 0.82 },
    { x: 912, y: 392, rx: 24, ry: 18, w: 0.82 },
  ];

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let field = 0;
      for (const b of blobs) {
        const dx = (x - b.x) / b.rx;
        const dy = (y - b.y) / b.ry;
        const d2 = dx * dx + dy * dy;
        if (d2 < 2.2) {
          field += Math.max(0, 1 - d2 * 0.56) * b.w;
        }
      }
      // Sunken bay carve-out below Sunken City so water channels wind inland
      const bayD = Math.hypot((x - 488) / 48, (y - 442) / 36);
      if (bayD < 1.2) field -= (1.2 - bayD) * 0.48;

      const n =
        Math.sin(x * 0.055 + y * 0.045) * 0.095 +
        Math.cos(x * 0.14 - y * 0.12) * 0.055 +
        Math.sin(x * 0.29 + y * 0.24) * 0.028 +
        (hash2D(x >> 1, y >> 1) - 0.5) * 0.045;
      const val = field + n;
      const idx = y * W + x;
      elevMap[idx] = val;
      if (val > 0.58) {
        landMask[idx] = 1;
        tierMap[idx] = val > 1.38 ? 3 : val > 1.06 ? 2 : 1;
      }
    }
  }

  // 1. Paint ocean bathymetry, cartographic grid, coastal shelves, cliff ledges & detailed biomes
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const onLand = landMask[idx] === 1;
      const val = elevMap[idx];
      const bayer = B[y & 3][x & 3] / 16;

      if (!onLand) {
        // Check proximity to coastline for surf animation
        const nearLand =
          (x > 0 && landMask[idx - 1] === 1) ||
          (x + 1 < W && landMask[idx + 1] === 1) ||
          (y > 0 && landMask[idx - W] === 1) ||
          (y + 1 < H && landMask[idx + W] === 1);
        const nearLand2 =
          !nearLand &&
          ((x > 1 && landMask[idx - 2] === 1) ||
            (x + 2 < W && landMask[idx + 2] === 1) ||
            (y > 1 && landMask[idx - W * 2] === 1) ||
            (y + 2 < H && landMask[idx + W * 2] === 1));

        if (nearLand || nearLand2) {
          if ((x + y) % 2 === 0 || nearLand) {
            coastSurfPixels.push({ x, y, phase: ((x * 7 + y * 13) % 16) / 16 });
          }
        }

        const isCoast = val > 0.52 || nearLand;
        const isShoal = val > 0.42;
        const isShallow = val > 0.29;
        const isMidSea = val > 0.16;
        const gridLine = (x % 80 === 0 || y % 80 === 0) && (x + y) % 3 === 0;
        const fineCross = x % 80 === 0 && y % 80 === 0;

        if (isCoast) {
          g.fillStyle = bayer < 0.45 ? '#3d7ba3' : '#26587c';
        } else if (isShoal) {
          g.fillStyle = val + (bayer - 0.5) * 0.06 > 0.46 ? '#244f73' : '#193d5c';
        } else if (isShallow) {
          g.fillStyle = val + (bayer - 0.5) * 0.06 > 0.35 ? '#153452' : '#102842';
        } else if (isMidSea) {
          g.fillStyle = val + (bayer - 0.5) * 0.05 > 0.21 ? '#0c2038' : '#09182b';
        } else {
          g.fillStyle = fineCross ? '#2b476e' : gridLine ? '#13243e' : '#07101f';
        }
        g.fillRect(x, y, 1, 1);
        continue;
      }

      // Coastal cliff drop edge (3px vertical rocky escarpment)
      const isSouthCliff = y + 1 < H && landMask[(y + 1) * W + x] === 0;
      const isSouthCliff2 = y + 2 < H && landMask[(y + 2) * W + x] === 0;
      const isSouthCliff3 = y + 3 < H && landMask[(y + 3) * W + x] === 0;
      const isEastCliff = x + 1 < W && landMask[y * W + (x + 1)] === 0;
      const isNorthCoastRim = y > 0 && landMask[(y - 1) * W + x] === 0;

      if (isSouthCliff || isEastCliff) {
        g.fillStyle = '#0f131d';
        g.fillRect(x, y, 1, 1);
        continue;
      }
      if (isSouthCliff2) {
        g.fillStyle = (x + y) % 3 === 0 ? '#2f384c' : '#232a3a';
        g.fillRect(x, y, 1, 1);
        continue;
      }
      if (isSouthCliff3) {
        g.fillStyle = '#404d66';
        g.fillRect(x, y, 1, 1);
        continue;
      }

      const tier = tierMap[idx];

      // Stepped inland plateau cliff shading (adds tactile 16-bit elevation depth)
      const tierDropSouth = y + 1 < H && landMask[(y + 1) * W + x] === 1 && tierMap[(y + 1) * W + x] < tier;
      const tierDropSouth2 = y + 2 < H && landMask[(y + 2) * W + x] === 1 && tierMap[(y + 2) * W + x] < tier;
      const tierRimNorth = y > 0 && landMask[(y - 1) * W + x] === 1 && tierMap[(y - 1) * W + x] < tier;

      // Smooth organic domain-warped biome blending across a 48px transition zone
      const { primary, secondary, gap } = sampleContinentBiome(x, y);
      const transitionW = 48;

      if (gap >= transitionW) {
        g.fillStyle = sampleBiomeColor(
          primary,
          x,
          y,
          val,
          tier,
          bayer,
          tierDropSouth,
          tierDropSouth2,
          tierRimNorth,
          isNorthCoastRim,
          1
        );
      } else {
        const u = Math.max(0, Math.min(1, gap / transitionW));
        const primaryCol = sampleBiomeColor(
          primary,
          x,
          y,
          val,
          tier,
          bayer,
          tierDropSouth,
          tierDropSouth2,
          tierRimNorth,
          isNorthCoastRim,
          0.42 + 0.58 * u
        );
        const secondaryCol = sampleBiomeColor(
          secondary,
          x,
          y,
          val,
          tier,
          bayer,
          tierDropSouth,
          tierDropSouth2,
          tierRimNorth,
          isNorthCoastRim,
          0.42 * (1 - u)
        );
        // Combine clumpy organic patch waves + 4x4 Bayer dithering for natural terrain scatter
        const clump =
          (Math.sin(x * 0.14 + y * 0.09) * Math.cos(y * 0.15 - x * 0.08) + 1) * 0.32 +
          hash2D(x >> 1, y >> 1) * 0.36;
        const dither = bayer * 0.52 + clump * 0.48;
        const bleed = 0.5 * (1 - u);

        if (dither < bleed * 0.78) {
          g.fillStyle = secondaryCol;
        } else if (dither < bleed * 1.48) {
          g.fillStyle = lerpHexColor(primaryCol, secondaryCol, 0.46);
        } else {
          g.fillStyle = primaryCol;
        }
      }
      g.fillRect(x, y, 1, 1);
    }
  }

  // 2. Cartographic Rhumb Lines across Ocean Areas (only paint where landMask === 0)
  const paintSeaLines = (cx: number, cy: number) => {
    const dirs = 16;
    for (let i = 0; i < dirs; i++) {
      const ang = (i / dirs) * Math.PI * 2;
      const len = i % 2 === 0 ? 320 : 180;
      for (let r = 28; r < len; r += 3) {
        const px = Math.round(cx + Math.cos(ang) * r);
        const py = Math.round(cy + Math.sin(ang) * r);
        if (px < 10 || px >= W - 10 || py < 10 || py >= H - 10) break;
        if (landMask[py * W + px] === 1) continue;
        g.fillStyle = r % 6 === 0 ? 'rgba(92, 140, 194, 0.22)' : 'rgba(65, 108, 158, 0.12)';
        g.fillRect(px, py, 1, 1);
      }
    }
  };
  paintSeaLines(84, 468);
  paintSeaLines(882, 74);

  // 3. Continental River + Plunge Pool + Twin Waterfalls (Sacred Grove -> Sunken Bay)
  // Plunge pool at waterfall base
  g.fillStyle = '#143854';
  g.fillRect(571, 159, 24, 10);
  g.fillStyle = '#24668c';
  g.fillRect(574, 161, 18, 6);
  g.fillStyle = '#7cd7f5';
  g.fillRect(577, 163, 12, 2);

  for (let ry = 166; ry <= 424; ry++) {
    const prog = (ry - 166) / (424 - 166);
    const rx = Math.round(582 - prog * 56 + Math.sin(ry * 0.055) * 18);
    const halfW = ry > 345 ? 5 : ry > 245 ? 3 : 2;
    if (landMask[ry * W + rx] === 1 || ry < 416) {
      // Riverbank shadow + sand/mud border
      g.fillStyle = '#10263b';
      g.fillRect(rx - halfW - 1, ry, halfW * 2 + 2, 1);
      g.fillStyle = '#1f5a80';
      g.fillRect(rx - halfW, ry, halfW * 2, 1);
      if (ry % 2 === 0) {
        g.fillStyle = '#479bc4';
        g.fillRect(rx - halfW + 1, ry, Math.max(1, halfW), 1);
      }
      if (ry % 4 === 0) {
        g.fillStyle = '#9be8ff';
        g.fillRect(rx - 1, ry, 2, 1);
      }
    }
  }

  // Flowing crimson magma veins & obsidian craters on Ashura volcanic slopes
  const lavaPaths: Array<[number, number, number, number]> = [
    [252, 76, 290, 146],
    [318, 72, 286, 138],
    [232, 108, 268, 152],
  ];
  for (const [lx0, ly0, lx1, ly1] of lavaPaths) {
    const steps = 42;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const mx = Math.round(lx0 + (lx1 - lx0) * f + Math.sin(f * 10) * 5);
      const my = Math.round(ly0 + (ly1 - ly0) * f);
      g.fillStyle = '#4f1014';
      g.fillRect(mx - 2, my - 1, 4, 3);
      g.fillStyle = s % 3 === 0 ? '#ff9922' : '#e62e1e';
      g.fillRect(mx - 1, my, 2, 1);
    }
  }

  // 4. Multi-faceted Jagged Pixel Mountain Chains (y-sorted back-to-front)
  const drawJaggedPeak = (
    px: number,
    py: number,
    h: number,
    wScale: number,
    lit: string,
    mid: string,
    dark: string,
    snow?: string
  ) => {
    const spineShift: number[] = [];
    for (let r = 0; r < h; r++) {
      spineShift.push(Math.round(Math.sin(r * 0.45 + px * 0.1) * 1.4));
    }
    for (let row = 0; row < h; row++) {
      const hwL = Math.max(1, Math.round((row + 1) * 0.92 * wScale + (hash2D(px + row, py) - 0.5) * 1.6));
      const hwR = Math.max(1, Math.round((row + 1) * 1.02 * wScale + (hash2D(px, py + row) - 0.5) * 1.6));
      const ridgeX = px + spineShift[row];

      // Dark base outline
      g.fillStyle = '#0c0f17';
      g.fillRect(px - hwL - 1, py + row, 1, 1);
      g.fillRect(px + hwR + 1, py + row, 1, 1);

      // Lit western slope
      const snowLimit = Math.ceil(h * 0.3);
      g.fillStyle = snow && row < snowLimit - (row % 2) ? snow : lit;
      g.fillRect(px - hwL, py + row, Math.max(1, ridgeX - (px - hwL)), 1);

      // Midtone ridge crest
      g.fillStyle = snow && row < snowLimit - 1 ? snow : mid;
      g.fillRect(ridgeX, py + row, 2, 1);

      // Shadowed eastern cliff face with vertical crag cracks
      g.fillStyle = snow && row < Math.ceil(h * 0.22) ? '#9aa9c4' : dark;
      g.fillRect(ridgeX + 2, py + row, Math.max(1, px + hwR - (ridgeX + 1)), 1);

      if (row > 4 && row % 4 === 0 && hwR > 4) {
        g.fillStyle = '#121621';
        g.fillRect(ridgeX + Math.floor(hwR * 0.45), py + row, 1, 2);
      }
    }
  };

  const peaks: Array<[number, number, number, number, string, string, string, string?]> = [
    // Ashura NW volcanic ridge
    [258, 56, 24, 1.1, '#7a5ca3', '#523b75', '#2a1b40', '#cbbce3'],
    [224, 68, 20, 1.0, '#6c5191', '#483466', '#251738', '#b5a5d1'],
    [336, 70, 20, 1.05, '#6a4f8f', '#463263', '#231636', '#b0a0cc'],
    [194, 114, 16, 0.95, '#594278', '#3c2b54', '#1f1430'],
    [208, 138, 15, 0.9, '#533d70', '#38284f', '#1c122b'],
    [378, 86, 15, 0.95, '#5b4b75', '#3d3152', '#211930'],
    // Central continental spine
    [392, 198, 22, 1.1, '#637594', '#445269', '#232b38', '#b7c8e3'],
    [426, 218, 18, 1.0, '#576885', '#3d4a61', '#1f2633', '#9fb1cc'],
    [362, 226, 16, 0.95, '#536480', '#3a465c', '#1d2430'],
    [456, 252, 15, 0.95, '#4f6078', '#374457', '#1c232e'],
    // Grove cliffs
    [548, 78, 18, 1.0, '#4ea67a', '#317554', '#1a422f'],
    [654, 74, 21, 1.1, '#54b082', '#357d5a', '#1b4733', '#a6f0ce'],
    [698, 102, 16, 0.95, '#46966e', '#2d6b4d', '#183d2c'],
    [742, 122, 15, 0.95, '#438c68', '#2a6347', '#163828'],
    // Desert sandstone mesas & spires
    [762, 198, 18, 1.15, '#de994e', '#ab6c2b', '#633a14'],
    [818, 222, 21, 1.1, '#e39e52', '#b3712e', '#693e16'],
    [864, 248, 16, 1.0, '#cf8b43', '#9e6226', '#5c3512'],
    [728, 342, 15, 1.0, '#c4803b', '#945922', '#573110'],
    // Outpost coast hills
    [134, 266, 16, 1.0, '#587863', '#3b5445', '#1f3027'],
    [224, 308, 14, 0.95, '#4e6b58', '#344a3d', '#1b2921'],
  ];
  peaks.sort((a, b) => a[1] - b[1]);
  for (const [mx, my, mh, ws, ml, mm, md, ms] of peaks) {
    drawJaggedPeak(mx, my, mh, ws, ml, mm, md, ms);
  }

  // 5. Handcrafted Environmental Landmarks & Biome Storytelling Props
  // 5a. Western Harbor Pier, Flagship Longship, Palisade & Lighthouse
  // Timber palisade arcing north of outpost
  for (let px = 128; px <= 198; px += 5) {
    const py = 304 + Math.round(Math.sin((px - 128) * 0.05) * 6);
    g.fillStyle = '#291a0f';
    g.fillRect(px, py, 3, 6);
    g.fillStyle = '#6b472b';
    g.fillRect(px + 1, py, 1, 5);
  }
  // Harbor stone quay + wooden pier
  g.fillStyle = '#2e384a';
  g.fillRect(102, 348, 18, 10);
  g.fillStyle = '#536482';
  g.fillRect(103, 348, 16, 4);
  g.fillStyle = '#47301e';
  g.fillRect(86, 353, 22, 4);
  g.fillStyle = '#7d5432';
  g.fillRect(86, 353, 22, 2);
  // Cliff Lighthouse
  g.fillStyle = '#141924';
  g.fillRect(101, 323, 10, 26);
  g.fillStyle = '#46546e';
  g.fillRect(102, 324, 8, 24);
  g.fillStyle = '#7c90b5';
  g.fillRect(103, 324, 3, 24);
  g.fillStyle = '#c43b3b';
  g.fillRect(102, 333, 8, 3);
  g.fillRect(102, 341, 8, 3);
  g.fillStyle = '#ffea85';
  g.fillRect(103, 319, 6, 5);

  // 5b. Ancient Ruins Colosseum Floor Mosaic, Aqueduct & Fallen Titan Sword
  // Circular engraved floor seal beneath Ancient Ruins
  for (let a = 0; a < 40; a++) {
    const rad = (a / 40) * Math.PI * 2;
    const rx = Math.round(328 + Math.cos(rad) * 26);
    const ry = Math.round(416 + Math.sin(rad) * 14);
    g.fillStyle = a % 2 === 0 ? '#4e6791' : '#26344f';
    g.fillRect(rx, ry, 2, 1);
  }
  // Subtle Depth 2 Sanctum crystal dais mosaic on SW headland (252, 456)
  for (let a = 0; a < 28; a++) {
    const rad = (a / 28) * Math.PI * 2;
    const rx = Math.round(252 + Math.cos(rad) * 18);
    const ry = Math.round(456 + Math.sin(rad) * 10);
    g.fillStyle = a % 2 === 0 ? '#3b7396' : '#1b314a';
    g.fillRect(rx, ry, 2, 1);
  }
  // Tall Ancient Stone Aqueduct spanning west of Ruins
  for (let ax = 248; ax <= 298; ax += 10) {
    g.fillStyle = '#1b2230';
    g.fillRect(ax, 366, 5, 19);
    g.fillStyle = '#465673';
    g.fillRect(ax + 1, 366, 3, 18);
  }
  g.fillStyle = '#252f42';
  g.fillRect(245, 363, 58, 5);
  g.fillStyle = '#5a6e91';
  g.fillRect(245, 363, 58, 2);
  // Fallen Giant Titan Blade sticking out of ruins ridge
  g.fillStyle = '#1b2230';
  g.fillRect(365, 396, 5, 18);
  g.fillStyle = '#7389b0';
  g.fillRect(366, 396, 3, 17);
  g.fillStyle = '#e8b84b';
  g.fillRect(362, 399, 11, 2);

  // 5c. Sunken Metropolis Broken Highway Viaduct, Shipwreck & Toxic Basins
  // Broken overpass piers
  for (const bx of [464, 480, 496]) {
    g.fillStyle = '#192426';
    g.fillRect(bx, 422, 5, 10);
    g.fillStyle = '#435b5e';
    g.fillRect(bx + 1, 422, 3, 8);
  }
  g.fillStyle = '#2f4347';
  g.fillRect(460, 419, 28, 4);
  g.fillStyle = '#527278';
  g.fillRect(460, 419, 28, 2);
  // Sunken shipwreck mast in Southern Bay
  g.fillStyle = '#3d2818';
  g.fillRect(482, 456, 12, 4);
  g.fillStyle = '#634329';
  g.fillRect(487, 446, 2, 12);
  g.fillStyle = '#b8a98a';
  g.fillRect(489, 448, 5, 4);

  // 5d. Eastern Desert: Bleached Leviathan Ribcage, Sandworm Bore-Crater & Lush Oasis
  // Giant Sandworm spiral bore crater (x=654, y=254)
  g.fillStyle = '#4a290f';
  g.fillRect(646, 250, 16, 9);
  g.fillStyle = '#2b1607';
  g.fillRect(649, 252, 10, 5);
  g.fillStyle = '#d9984c';
  g.fillRect(645, 249, 18, 2);

  // Bleached Leviathan Ribcage Fossil (x=786, y=244)
  g.fillStyle = '#5e4933';
  g.fillRect(772, 249, 36, 4);
  for (let r = 0; r < 6; r++) {
    const rx = 776 + r * 6;
    g.fillStyle = '#bfb297';
    g.fillRect(rx, 234 - (r % 2) * 2, 3, 15);
    g.fillStyle = '#f5ecd5';
    g.fillRect(rx, 234 - (r % 2) * 2, 2, 7);
  }
  g.fillStyle = '#ebe0c5';
  g.fillRect(762, 238, 11, 11);
  g.fillStyle = '#2e2217';
  g.fillRect(765, 242, 3, 3);

  // Desert Oasis Lagoon + Palm Trees (x=640, y=322)
  g.fillStyle = '#184e66';
  g.fillRect(630, 318, 20, 10);
  g.fillStyle = '#3289a8';
  g.fillRect(632, 320, 16, 6);
  g.fillStyle = '#75d6f0';
  g.fillRect(635, 321, 9, 3);
  for (const [px, py] of [
    [628, 316],
    [649, 315],
    [640, 328],
  ]) {
    g.fillStyle = '#5c3c1e';
    g.fillRect(px, py - 4, 2, 5);
    g.fillStyle = '#3ba86b';
    g.fillRect(px - 3, py - 6, 8, 2);
    g.fillStyle = '#6fe09a';
    g.fillRect(px - 2, py - 7, 6, 1);
  }

  // 5e. Sacred Grove Twin Waterfalls & Mana Leyline Roots
  for (const wx of [574, 588]) {
    g.fillStyle = '#2a6f94';
    g.fillRect(wx, 145, 5, 17);
    g.fillStyle = '#7cd7f5';
    g.fillRect(wx + 1, 145, 3, 16);
    g.fillStyle = '#e0faff';
    g.fillRect(wx - 1, 160, 7, 3);
  }
  // Glowing forest leyline roots around Sacred Grove
  drawBresenhamDottedLine(g, 585, 138, 545, 162, '#3cf2a6', 2);
  drawBresenhamDottedLine(g, 585, 138, 626, 160, '#3cf2a6', 2);
  drawBresenhamDottedLine(g, 585, 138, 594, 100, '#48ddff', 2);

  // 5f. Ashura Peak Crimson Torii Gates leading up the slope
  for (const [tx, ty] of [
    [324, 124],
    [304, 118],
  ]) {
    g.fillStyle = '#290a10';
    g.fillRect(tx - 4, ty - 8, 2, 9);
    g.fillRect(tx + 3, ty - 8, 2, 9);
    g.fillStyle = '#d12c38';
    g.fillRect(tx - 6, ty - 9, 13, 2);
    g.fillRect(tx - 4, ty - 6, 9, 1);
  }

  // 6. Lush Pixel Tree Clusters (Sacred Grove, West Coast, Ashura Dead Pines)
  const drawCanopyTree = (tx: number, ty: number, cTop: string, cMid: string, cDark: string) => {
    g.fillStyle = '#140d09';
    g.fillRect(tx, ty + 2, 2, 3);
    g.fillStyle = cDark;
    g.fillRect(tx - 4, ty, 9, 3);
    g.fillStyle = cMid;
    g.fillRect(tx - 3, ty - 3, 7, 4);
    g.fillStyle = cTop;
    g.fillRect(tx - 2, ty - 4, 5, 2);
  };
  for (let i = 0; i < 92; i++) {
    const gx = 480 + Math.round(hash2D(i, 11) * 260);
    const gy = 65 + Math.round(hash2D(i, 23) * 145);
    if (!landMask[gy * W + gx] || Math.hypot(gx - 585, gy - 138) <= 19) continue;
    const b = sampleContinentBiome(gx, gy);
    const allowGrove =
      b.primary === 'grove' || (b.secondary === 'grove' && b.gap < 18 && hash2D(i, 91) > 0.45);
    if (allowGrove) {
      drawCanopyTree(
        gx,
        gy,
        i % 4 === 0 ? '#9effdf' : '#65e8b2',
        i % 3 === 0 ? '#3ec48c' : '#2ea372',
        '#15543b'
      );
    }
  }
  for (let i = 0; i < 58; i++) {
    const wx = 86 + Math.round(hash2D(i, 37) * 340);
    const wy = 195 + Math.round(hash2D(i, 49) * 210);
    if (!landMask[wy * W + wx] || Math.hypot(wx - 168, wy - 336) <= 20) continue;
    const b = sampleContinentBiome(wx, wy);
    if (b.primary === 'outpost' || b.primary === 'central') {
      drawCanopyTree(wx, wy, '#7ec278', '#4c8c53', '#234730');
    }
  }
  // Scorched dead pine silhouettes near Ashura Peak
  for (let i = 0; i < 28; i++) {
    const ax = 185 + Math.round(hash2D(i, 71) * 200);
    const ay = 75 + Math.round(hash2D(i, 83) * 110);
    if (!landMask[ay * W + ax] || Math.hypot(ax - 292, ay - 114) <= 20) continue;
    const b = sampleContinentBiome(ax, ay);
    if (b.primary === 'ashura' || (b.secondary === 'ashura' && b.gap < 14)) {
      g.fillStyle = '#181024';
      g.fillRect(ax, ay - 5, 1, 6);
      g.fillStyle = '#3c2a54';
      g.fillRect(ax - 2, ay - 3, 5, 1);
      g.fillRect(ax - 1, ay - 5, 3, 1);
    }
  }

  // 7. Sea Stacks with White Shoal Collars & Coiled Sea Serpent Illustration
  const seaStacks: Array<[number, number]> = [
    [138, 492],
    [438, 498],
    [888, 326],
    [76, 122],
    [820, 72],
  ];
  for (const [sx, sy] of seaStacks) {
    g.fillStyle = '#2b6b94';
    g.fillRect(sx - 5, sy + 1, 11, 3);
    g.fillStyle = '#1e2536';
    g.fillRect(sx - 3, sy - 5, 6, 7);
    g.fillStyle = '#475675';
    g.fillRect(sx - 2, sy - 4, 3, 5);
  }
  // Cartographic sea serpent ink motif in deep SE sea (x=832, y=458)
  for (let s = 0; s < 3; s++) {
    const sx = 824 + s * 11;
    const sy = 458;
    g.fillStyle = '#183759';
    g.fillRect(sx, sy - 3, 6, 4);
    g.fillStyle = '#2d5c8a';
    g.fillRect(sx + 1, sy - 3, 4, 2);
    g.fillStyle = '#5ca3d9';
    g.fillRect(sx - 1, sy + 1, 8, 1);
  }

  // 8. Ornate Cartographic Compass Rose + Chart Scale Bar + Atlas Border Frame
  drawCompassRose(g, 84, 468, 24);
  // Secondary tiny north compass glyph (x=882, y=74)
  drawCompassRose(g, 882, 74, 13);

  // Brass cartographic scale bar near Compass Rose (x=122..182, y=476)
  g.fillStyle = '#0c1629';
  g.fillRect(121, 474, 62, 7);
  for (let seg = 0; seg < 6; seg++) {
    g.fillStyle = seg % 2 === 0 ? '#d9ab4c' : '#4a648c';
    g.fillRect(122 + seg * 10, 475, 10, 3);
  }
  g.fillStyle = '#9bb5db';
  g.fillRect(122, 479, 60, 1);

  // Subtle cartographic outer border ruler ticks along edges of the 960x540 continent
  g.fillStyle = '#1c314f';
  g.fillRect(0, 0, W, 2);
  g.fillRect(0, H - 2, W, 2);
  g.fillRect(0, 0, 2, H);
  g.fillRect(W - 2, 0, 2, H);
  for (let x = 0; x < W; x += 40) {
    g.fillStyle = x % 80 === 0 ? '#5b7aa8' : '#2e4970';
    g.fillRect(x, 0, 2, 4);
    g.fillRect(x, H - 4, 2, 4);
  }
  for (let y = 0; y < H; y += 40) {
    g.fillStyle = y % 80 === 0 ? '#5b7aa8' : '#2e4970';
    g.fillRect(0, y, 4, 2);
    g.fillRect(W - 4, y, 4, 2);
  }

  mapTerrainCache = c;

  // Build crisp 192x108 minimap cache immediately from terrain
  const mw = 192;
  const mh = 108;
  const mc = document.createElement('canvas');
  mc.width = mw;
  mc.height = mh;
  const mg = mc.getContext('2d')!;
  mg.imageSmoothingEnabled = false;
  mg.drawImage(c, 0, 0, mw, mh);
  mapMinimapCache = mc;

  return c;
}

export function getContinentMinimapCanvas(): HTMLCanvasElement {
  if (!mapMinimapCache) {
    buildContinentTerrainCache();
  }
  return mapMinimapCache!;
}

function drawStoneBridge(ctx: CanvasRenderingContext2D, bx: number, by: number) {
  ctx.fillStyle = '#121821';
  ctx.fillRect(bx - 10, by - 4, 20, 8);
  ctx.fillStyle = '#736552';
  ctx.fillRect(bx - 9, by - 3, 18, 6);
  ctx.fillStyle = '#b09d80';
  ctx.fillRect(bx - 9, by - 3, 18, 2);
  // Bridge stone posts
  ctx.fillStyle = '#dec9a4';
  ctx.fillRect(bx - 9, by - 5, 2, 3);
  ctx.fillRect(bx + 7, by - 5, 2, 3);
  ctx.fillRect(bx - 9, by + 2, 2, 3);
  ctx.fillRect(bx + 7, by + 2, 2, 3);
}

function drawPixelLandmark(
  ctx: CanvasRenderingContext2D,
  nodeIndex: number,
  x: number,
  y: number,
  unlocked: boolean,
  selected: boolean,
  hovered: boolean,
  cleared: boolean,
  now: number
) {
  const pulse = Math.sin(now * 0.005 + nodeIndex * 1.3);
  const pulseFast = Math.sin(now * 0.011 + nodeIndex * 2.1);
  const dossier = getNodeDossier(nodeIndex);
  const accent = dossier.accentColor;

  if (!unlocked) {
    if (dossier.isBranch) {
      // Unentered Depth branch: completely concealed beneath dense storm fog
      return;
    }
    // Shrouded sealed stone obelisk under dark mist
    ctx.fillStyle = '#0c101a';
    ctx.fillRect(x - 11, y - 13, 22, 17);
    ctx.fillStyle = '#1e2538';
    ctx.fillRect(x - 9, y - 11, 18, 13);
    ctx.fillStyle = '#2d3752';
    ctx.fillRect(x - 6, y - 14, 12, 4);
    ctx.fillStyle = '#75539e';
    ctx.fillRect(x - 2, y - 7, 4, 4);
    return;
  }

  // Ground pedestal / magic ring underneath selected or hovered landmark
  if (selected || hovered) {
    const breathe = Math.round((Math.sin(now * 0.006) + 1) * 1.5);
    const r = 21 + breathe;
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = selected ? 0.55 : 0.32;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y - 1, r, Math.round(r * 0.55), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Crisp 4-corner pixel reticle brackets
    const bx = 22 + breathe;
    const byTop = 28 + breathe;
    const byBot = 7 + Math.floor(breathe * 0.5);
    ctx.fillStyle = accent;
    // Top-left
    ctx.fillRect(x - bx, y - byTop, 6, 2);
    ctx.fillRect(x - bx, y - byTop, 2, 6);
    // Top-right
    ctx.fillRect(x + bx - 6, y - byTop, 6, 2);
    ctx.fillRect(x + bx - 2, y - byTop, 2, 6);
    // Bottom-left
    ctx.fillRect(x - bx, y + byBot - 2, 6, 2);
    ctx.fillRect(x - bx, y + byBot - 6, 2, 6);
    // Bottom-right
    ctx.fillRect(x + bx - 6, y + byBot - 2, 6, 2);
    ctx.fillRect(x + bx - 2, y + byBot - 6, 2, 6);
  }

  // Crisp oval ground shadow for all landmarks
  ctx.fillStyle = 'rgba(4, 6, 12, 0.55)';
  ctx.fillRect(x - 17, y + 1, 34, 4);

  switch (nodeIndex) {
    case 0: {
      // 討伐団の前線砦: Stepped stone keep, twin watchtowers, waving golden banner & flickering braziers
      ctx.fillStyle = '#121621';
      ctx.fillRect(x - 18, y - 16, 36, 19);
      // Flanking towers
      ctx.fillStyle = '#3f4b63';
      ctx.fillRect(x - 17, y - 19, 8, 21);
      ctx.fillRect(x + 9, y - 19, 8, 21);
      ctx.fillStyle = '#5c6d8f';
      ctx.fillRect(x - 16, y - 18, 3, 19);
      ctx.fillRect(x + 10, y - 18, 3, 19);
      // Central stone bastion
      ctx.fillStyle = '#4e5d7a';
      ctx.fillRect(x - 9, y - 15, 18, 17);
      ctx.fillStyle = '#7387ab';
      ctx.fillRect(x - 18, y - 21, 5, 3);
      ctx.fillRect(x - 5, y - 18, 10, 3);
      ctx.fillRect(x + 13, y - 21, 5, 3);
      // Arched timber gate + warm windows
      ctx.fillStyle = '#1e120a';
      ctx.fillRect(x - 4, y - 8, 8, 10);
      ctx.fillStyle = '#ffaa33';
      ctx.fillRect(x - 14, y - 14, 2, 3);
      ctx.fillRect(x + 12, y - 14, 2, 3);
      // Tall flagpole + animated banner
      ctx.fillStyle = '#d4a23c';
      ctx.fillRect(x - 1, y - 30, 2, 13);
      const wave = pulse > 0 ? 1 : 0;
      ctx.fillStyle = '#d69929';
      ctx.fillRect(x + 1, y - 30, 9 + wave, 6);
      ctx.fillStyle = '#ffe678';
      ctx.fillRect(x + 1, y - 29, 8 + wave, 3);
      // Twin flickering braziers
      ctx.fillStyle = '#ff6622';
      ctx.fillRect(x - 21, y - 3, 4, 4);
      ctx.fillRect(x + 17, y - 3, 4, 4);
      ctx.fillStyle = '#fff5aa';
      ctx.fillRect(x - 20, y - 4 - (pulse > 0 ? 1 : 0), 2, 2);
      ctx.fillRect(x + 18, y - 4 - (pulse < 0 ? 1 : 0), 2, 2);
      break;
    }
    case 1: {
      // 古代遺跡: Monumental broken stone arches, rune obelisks & pulsing cyan altar
      ctx.fillStyle = '#0f1522';
      ctx.fillRect(x - 17, y - 20, 10, 22);
      ctx.fillRect(x + 7, y - 18, 10, 20);
      ctx.fillRect(x - 7, y - 11, 14, 13);
      // Lit pillars
      ctx.fillStyle = '#36486b';
      ctx.fillRect(x - 16, y - 19, 8, 20);
      ctx.fillRect(x + 8, y - 17, 8, 18);
      ctx.fillStyle = '#566f9e';
      ctx.fillRect(x - 16, y - 19, 3, 20);
      ctx.fillRect(x + 8, y - 17, 3, 18);
      // Broken lintel bridge
      ctx.fillStyle = '#475b82';
      ctx.fillRect(x - 12, y - 21, 9, 4);
      ctx.fillRect(x + 5, y - 19, 8, 3);
      // Central altar dais
      ctx.fillStyle = '#4e658f';
      ctx.fillRect(x - 6, y - 9, 12, 9);
      ctx.fillStyle = '#253147';
      ctx.fillRect(x - 4, y - 6, 8, 6);
      // Pulsing cyan runic inscriptions
      const runeCol = cleared ? '#ffe066' : pulse > 0 ? '#73ddff' : '#33aaff';
      ctx.fillStyle = runeCol;
      ctx.fillRect(x - 13, y - 14, 3, 9);
      ctx.fillRect(x + 10, y - 12, 3, 7);
      ctx.fillRect(x - 3, y - 11, 6, 2);
      if (pulseFast > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 1, y - 12, 2, 2);
      }
      break;
    }
    case 2: {
      // 水没の廃都: Rusted ruined skyscrapers, tilted spire, broken windows & bubbling emerald slime pool
      ctx.fillStyle = '#0f1a1e';
      ctx.fillRect(x - 17, y - 19, 11, 21);
      ctx.fillRect(x + 2, y - 25, 12, 27);
      ctx.fillRect(x - 7, y - 12, 10, 14);
      // Tower facades
      ctx.fillStyle = '#2d474d';
      ctx.fillRect(x - 16, y - 18, 9, 19);
      ctx.fillRect(x + 3, y - 24, 10, 25);
      ctx.fillStyle = '#456970';
      ctx.fillRect(x - 16, y - 18, 3, 19);
      ctx.fillRect(x + 3, y - 24, 3, 25);
      // Crumbled antenna spire
      ctx.fillStyle = '#5c858c';
      ctx.fillRect(x + 8, y - 30, 2, 6);
      // Window grid
      ctx.fillStyle = '#132124';
      for (let wy = -21; wy <= -10; wy += 4) {
        ctx.fillRect(x + 5, y + wy, 2, 2);
        ctx.fillRect(x + 9, y + wy, 2, 2);
      }
      ctx.fillRect(x - 13, y - 14, 2, 2);
      ctx.fillRect(x - 10, y - 14, 2, 2);
      // Toxic emerald slime pool + animated bubbles
      ctx.fillStyle = '#188c63';
      ctx.fillRect(x - 13, y - 4, 26, 6);
      ctx.fillStyle = '#33eeaa';
      ctx.fillRect(x - 10, y - 3, 20, 4);
      ctx.fillStyle = '#b3ffe6';
      ctx.fillRect(x - 5 + (pulse > 0 ? 1 : 0), y - 5, 4, 2);
      if (pulseFast > 0) {
        ctx.fillRect(x + 4, y - 6, 3, 2);
      }
      break;
    }
    case 3: {
      // 灼熱砂漠: Grand stepped sandstone ziggurat, twin obelisks & glowing heat fissure
      ctx.fillStyle = '#45220b';
      ctx.fillRect(x - 18, y - 6, 36, 8);
      ctx.fillStyle = '#7d461b';
      ctx.fillRect(x - 17, y - 6, 34, 7);
      ctx.fillStyle = '#a86327';
      ctx.fillRect(x - 13, y - 12, 26, 6);
      ctx.fillStyle = '#cf8334';
      ctx.fillRect(x - 9, y - 18, 18, 6);
      ctx.fillStyle = '#f2b14b';
      ctx.fillRect(x - 5, y - 24, 10, 6);
      // Lit left bevels
      ctx.fillStyle = '#ffd580';
      ctx.fillRect(x - 5, y - 24, 4, 6);
      ctx.fillRect(x - 9, y - 18, 5, 6);
      // Glowing temple doorway + ember vent
      ctx.fillStyle = cleared ? '#ffe066' : '#ff4d1a';
      ctx.fillRect(x - 2, y - 12, 4, 8);
      ctx.fillStyle = '#fff3b8';
      ctx.fillRect(x - 1, y - 21 - (pulse > 0 ? 1 : 0), 2, 3);
      // Mini obelisk guardians
      ctx.fillStyle = '#b56e2c';
      ctx.fillRect(x - 20, y - 10, 3, 10);
      ctx.fillRect(x + 17, y - 10, 3, 10);
      break;
    }
    case 4: {
      // 聖域の森: Towering World Tree with gnarled roots, multi-layered emerald canopy & orbiting spirit light
      ctx.fillStyle = '#241612';
      ctx.fillRect(x - 6, y - 11, 12, 14);
      ctx.fillRect(x - 11, y - 2, 22, 4);
      ctx.fillStyle = '#472c22';
      ctx.fillRect(x - 3, y - 10, 4, 12);
      // Multi-tiered canopy
      ctx.fillStyle = '#134732';
      ctx.fillRect(x - 19, y - 21, 38, 13);
      ctx.fillStyle = '#247d57';
      ctx.fillRect(x - 15, y - 27, 30, 12);
      ctx.fillStyle = '#3fc98d';
      ctx.fillRect(x - 10, y - 31, 20, 8);
      ctx.fillStyle = '#82f5c2';
      ctx.fillRect(x - 6, y - 33, 12, 4);
      // Luminous spirit shrine core + orbiting astral wisp
      ctx.fillStyle = '#a8ffe5';
      ctx.fillRect(x - 3, y - 21 + (pulse > 0 ? -1 : 0), 6, 6);
      const orbX = Math.round(x + Math.cos(now * 0.004) * 14);
      const orbY = Math.round(y - 22 + Math.sin(now * 0.004) * 4);
      ctx.fillStyle = '#66eeff';
      ctx.fillRect(orbX - 1, orbY - 1, 3, 3);
      break;
    }
    case 5: {
      // 修羅の霊峰: Horned obsidian demon citadel, tiered pagoda roof, crimson eyes & spirit flames
      ctx.fillStyle = '#120a1c';
      ctx.fillRect(x - 17, y - 21, 34, 23);
      ctx.fillStyle = '#2f1647';
      ctx.fillRect(x - 14, y - 18, 28, 18);
      // Double flared demon roof eaves
      ctx.fillStyle = '#53237a';
      ctx.fillRect(x - 20, y - 22, 40, 4);
      ctx.fillRect(x - 14, y - 27, 28, 4);
      // Horned purple spires
      ctx.fillStyle = '#d45eff';
      ctx.fillRect(x - 21, y - 27, 4, 6);
      ctx.fillRect(x + 17, y - 27, 4, 6);
      ctx.fillRect(x - 2, y - 33, 4, 6);
      // Demon gate & pulsing spirit flame
      ctx.fillStyle = '#e033b5';
      ctx.fillRect(x - 4, y - 13, 8, 10);
      ctx.fillStyle = '#ffd9ff';
      ctx.fillRect(x - 1, y - 11 + (pulse > 0 ? -1 : 0), 2, 5);
      // Flanking violet braziers
      ctx.fillStyle = pulseFast > 0 ? '#ff66ff' : '#a633ff';
      ctx.fillRect(x - 12, y - 5, 3, 4);
      ctx.fillRect(x + 9, y - 5, 3, 4);
      break;
    }
    case 6: {
      // 古代遺跡·深層（深度II）: Sunken Seraph Sanctum, twin cyan crystal obelisks & hovering halo crystal
      ctx.fillStyle = '#0c1322';
      ctx.fillRect(x - 16, y - 18, 32, 20);
      // Stepped white-silver sanctum dais
      ctx.fillStyle = '#485b7a';
      ctx.fillRect(x - 12, y - 6, 24, 7);
      ctx.fillStyle = '#738cb5';
      ctx.fillRect(x - 8, y - 10, 16, 4);
      // Twin golden-crowned crystal obelisks
      ctx.fillStyle = '#36547a';
      ctx.fillRect(x - 14, y - 22, 6, 22);
      ctx.fillRect(x + 8, y - 22, 6, 22);
      ctx.fillStyle = '#e8b84b';
      ctx.fillRect(x - 13, y - 25, 4, 3);
      ctx.fillRect(x + 9, y - 25, 4, 3);
      // Glowing cyan twin-blade sigil at center
      const lift = pulse > 0 ? -1 : 0;
      ctx.fillStyle = cleared ? '#ffe066' : '#66eeff';
      ctx.fillRect(x - 12, y - 17, 2, 11);
      ctx.fillRect(x + 10, y - 17, 2, 11);
      ctx.fillRect(x - 3, y - 19 + lift, 6, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 17 + lift, 2, 3);
      break;
    }
    case 7: {
      // 水没の廃都·深層（深度II）: Sunken rusted iron tank bunker half-submerged in glowing emerald floodwater
      // Floodwater basin base
      ctx.fillStyle = '#081f1d';
      ctx.fillRect(x - 18, y - 6, 36, 9);
      ctx.fillStyle = '#144d44';
      ctx.fillRect(x - 16, y - 5, 32, 6);
      // Glowing emerald slime ripples
      ctx.fillStyle = cleared ? '#ffe066' : '#3ee8a8';
      ctx.fillRect(x - 14 + (pulse > 0 ? 1 : 0), y - 3, 6, 1);
      ctx.fillRect(x + 7 - (pulse > 0 ? 1 : 0), y - 2, 5, 1);
      // Heavy rusted armored casemate hull
      ctx.fillStyle = '#1a1514';
      ctx.fillRect(x - 13, y - 17, 26, 13);
      ctx.fillStyle = '#3a302e';
      ctx.fillRect(x - 11, y - 16, 22, 11);
      // Red-rust weathered plates
      ctx.fillStyle = '#8b3a24';
      ctx.fillRect(x - 10, y - 15, 7, 5);
      ctx.fillRect(x + 3, y - 11, 7, 4);
      ctx.fillStyle = '#b45430';
      ctx.fillRect(x - 9, y - 15, 4, 2);
      // Twin dark exhaust vents rising from rear
      ctx.fillStyle = '#252a30';
      ctx.fillRect(x + 6, y - 24, 3, 8);
      ctx.fillRect(x + 10, y - 22, 3, 6);
      ctx.fillStyle = pulseFast > 0 ? '#79ffd0' : '#256b59';
      ctx.fillRect(x + 6, y - 26, 2, 2);
      // Protruding main cannon barrel pointing left
      ctx.fillStyle = '#181c22';
      ctx.fillRect(x - 24, y - 14, 13, 4);
      ctx.fillStyle = '#505a66';
      ctx.fillRect(x - 23, y - 13, 12, 2);
      ctx.fillStyle = '#9a4628';
      ctx.fillRect(x - 25, y - 15, 3, 6);
      // Glowing emerald optic slit & slime ooze drip
      ctx.fillStyle = cleared ? '#ffe066' : '#3ee8a8';
      ctx.fillRect(x - 10, y - 10, 4, 2);
      ctx.fillRect(x - 4, y - 6, 2, 3 + (pulse > 0 ? 1 : 0));
      ctx.fillStyle = '#d4fff0';
      ctx.fillRect(x - 9, y - 10, 2, 1);
      break;
    }
    default: {
      // Generic Depth II / III sanctum obelisk fallback until custom landmark art is added
      const isDepth3 = dossier.depth === 3;
      ctx.fillStyle = '#0c101c';
      ctx.fillRect(x - 14, y - 18, 28, 20);
      ctx.fillStyle = '#2d3b54';
      ctx.fillRect(x - 11, y - 7, 22, 8);
      ctx.fillStyle = '#475b82';
      ctx.fillRect(x - 7, y - 12, 14, 5);
      ctx.fillStyle = '#314261';
      ctx.fillRect(x - 5, y - 22, 10, 12);
      if (isDepth3) {
        ctx.fillStyle = '#e8b84b';
        ctx.fillRect(x - 13, y - 20, 3, 14);
        ctx.fillRect(x + 10, y - 20, 3, 14);
      }
      const lift = pulse > 0 ? -1 : 0;
      ctx.fillStyle = cleared ? '#ffe066' : accent;
      ctx.fillRect(x - 3, y - 19 + lift, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 17 + lift, 2, 2);
      break;
    }
  }

  // Golden victory laurel crown / beacon for cleared bosses
  if (cleared) {
    const cy = y - 36;
    ctx.fillStyle = '#090c14';
    ctx.fillRect(x - 6, cy - 1, 12, 6);
    ctx.fillStyle = '#e8b84b';
    ctx.fillRect(x - 5, cy, 10, 4);
    ctx.fillStyle = '#fff2a6';
    ctx.fillRect(x - 5, cy - 2, 2, 3);
    ctx.fillRect(x - 1, cy - 3, 2, 4);
    ctx.fillRect(x + 3, cy - 2, 2, 3);
  }
}

export function updateContinentParticles(dt: number) {
  for (let i = mapDust.length - 1; i >= 0; i--) {
    const p = mapDust[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life >= p.maxLife) mapDust.splice(i, 1);
  }
  for (const c of mapClouds) {
    c.x += c.spd * dt;
    if (c.x > MAP_W + 40) c.x = -c.w - 30;
  }
}

export function drawContinentMap(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  unlockedMaxNode: number,
  unlockedBranchNodes: number[],
  walker: MapWalkerState,
  unlockAnim: RouteUnlockAnim | null,
  records: Record<string, BossRecord>,
  hoveredNode: number | null,
  now: number,
  devMode = false,
  playerVisual?: MapPlayerVisual
) {
  if (!mapTerrainCache) buildContinentTerrainCache();

  const isNodeUnlocked = (nodeIdx: number) =>
    nodeIdx < MAIN_NODE_COUNT ? nodeIdx <= unlockedMaxNode : unlockedBranchNodes.includes(nodeIdx);

  const cx = Math.round(camX);
  const cy = Math.round(camY);

  ctx.save();
  ctx.translate(-cx, -cy);

  ctx.drawImage(mapTerrainCache!, 0, 0);

  // 1. Animated shoreline surf/foam hugging visible coastline pixels
  const surfPhase = now * 0.004;
  for (let i = 0; i < coastSurfPixels.length; i += 2) {
    const sp = coastSurfPixels[i];
    if (sp.x < cx - 4 || sp.x > cx + Const.PW + 4 || sp.y < cy - 4 || sp.y > cy + Const.PH + 4) {
      continue;
    }
    const wave = Math.sin(surfPhase + sp.phase * Math.PI * 2);
    if (wave > 0.28) {
      ctx.fillStyle = wave > 0.72 ? 'rgba(222, 249, 255, 0.72)' : 'rgba(128, 212, 245, 0.45)';
      ctx.fillRect(sp.x, sp.y, 1, 1);
    }
  }

  // 2. Animated sea wave glints across visible ocean regions
  const waveTick = Math.floor(now / 260);
  for (let i = 0; i < 64; i++) {
    const wx = ((i * 89 + ((waveTick + i) % 3) * 5) % (MAP_W - 24)) + 12;
    const wy = ((i * 53) % (MAP_H - 24)) + 12;
    if (wx < cx - 10 || wx > cx + Const.PW + 10 || wy < cy - 10 || wy > cy + Const.PH + 10) continue;
    if (wx < 56 || wx > 905 || wy < 38 || wy > 476 || (wx > 455 && wx < 525 && wy > 420)) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 165, 215, 0.36)' : 'rgba(145, 215, 255, 0.28)';
      ctx.fillRect(Math.round(wx), Math.round(wy), 5, 1);
    }
  }

  // 3. Moored Vanguard Flagship (gently bobbing) + Lighthouse sweeping light cone
  const shipBob = Math.sin(now * 0.003) > 0.2 ? -1 : 0;
  ctx.fillStyle = '#382213';
  ctx.fillRect(68, 358 + shipBob, 24, 6);
  ctx.fillStyle = '#734828';
  ctx.fillRect(70, 358 + shipBob, 20, 3);
  ctx.fillStyle = '#f0e2c0';
  ctx.fillRect(78, 341 + shipBob, 7, 15);
  ctx.fillStyle = '#c43b3b';
  ctx.fillRect(78, 345 + shipBob, 7, 3);
  // Subtle lighthouse rotating beacon cone over western sea
  const beamAngle = Math.sin(now * 0.0014) * 0.45 + 3.05;
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#ffe98c';
  ctx.beginPath();
  ctx.moveTo(106, 321);
  ctx.lineTo(106 + Math.cos(beamAngle - 0.16) * 58, 321 + Math.sin(beamAngle - 0.16) * 58);
  ctx.lineTo(106 + Math.cos(beamAngle + 0.16) * 58, 321 + Math.sin(beamAngle + 0.16) * 58);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 4. Animated waterfall shimmer + river sparkle in Sacred Grove
  const wfShift = Math.floor(now / 110) % 4;
  for (const wx of [574, 588]) {
    ctx.fillStyle = '#e0faff';
    ctx.fillRect(wx + 1, 146 + wfShift * 3, 3, 2);
  }
  const rivTick = Math.floor(now / 180);
  for (let i = 0; i < 10; i++) {
    const ry = 172 + ((i * 25 + rivTick * 4) % 235);
    const prog = (ry - 166) / (424 - 166);
    const rx = Math.round(582 - prog * 56 + Math.sin(ry * 0.055) * 18);
    ctx.fillStyle = '#c7f6ff';
    ctx.fillRect(rx, ry, 2, 1);
  }

  // 5. Animated lava ember pulses on Ashura slopes
  const lavaTick = Math.floor(now / 220);
  for (let i = 0; i < 9; i++) {
    const f = ((i * 0.13 + lavaTick * 0.04) % 1);
    const mx = Math.round(252 + 38 * f + Math.sin(f * 10) * 5);
    const my = Math.round(76 + 70 * f);
    ctx.fillStyle = '#ffdd66';
    ctx.fillRect(mx, my, 2, 1);
  }

  // 6. Winding cobblestone roads + stone river bridge + lantern posts (0..4)
  for (let r = 0; r < ROUTE_SEGMENTS.length; r++) {
    const pts = ROUTE_SEGMENTS[r];
    const targetNode = r + 1;
    const isAnimatingThis = unlockAnim && unlockAnim.routeIndex === r;
    const isUnlocked = targetNode <= unlockedMaxNode && !isAnimatingThis;

    if (!isUnlocked && !isAnimatingThis) {
      // Surveyor dotted ink path across shrouded frontier
      const steps = 28;
      for (let s = 1; s < steps; s += 2) {
        const pt = samplePolyline(pts, s / steps);
        ctx.fillStyle = 'rgba(28, 38, 61, 0.72)';
        ctx.fillRect(Math.round(pt.x) - 1, Math.round(pt.y) - 1, 3, 3);
        if (s % 6 === 1) {
          ctx.fillStyle = 'rgba(130, 108, 173, 0.45)';
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 1, 1);
        }
      }
      continue;
    }

    const revealFrac = isAnimatingThis ? unlockAnim!.progress : 1;
    const steps = 76;
    const maxStep = Math.floor(steps * revealFrac);
    for (let s = 0; s <= maxStep; s++) {
      const pt = samplePolyline(pts, s / steps);
      const px = Math.round(pt.x);
      const py = Math.round(pt.y);
      ctx.fillStyle = '#14110c';
      ctx.fillRect(px - 2, py - 2, 5, 5);
      // Biome-tinted road pavers
      ctx.fillStyle =
        r === 2
          ? s % 3 === 0
            ? '#e3b366'
            : '#a87838'
          : r === 4
            ? s % 3 === 0
              ? '#9682a6'
              : '#5f4d6e'
            : s % 3 === 0
              ? '#dec48a'
              : '#9c8356';
      ctx.fillRect(px - 1, py - 1, 3, 3);

      // Tiny warm lantern wayposts along paved trails
      if (s > 6 && s < steps - 6 && s % 24 === 0 && !isAnimatingThis) {
        const glow = Math.sin(now * 0.008 + s) > 0;
        ctx.fillStyle = '#1f1914';
        ctx.fillRect(px + 3, py - 4, 2, 4);
        ctx.fillStyle = glow ? '#ffe680' : '#ffaa33';
        ctx.fillRect(px + 3, py - 5, 2, 2);
      }
    }

    // Draw arched stone bridge where Route 2 (Sunken City -> Desert) crosses the continental river
    if (r === 2 && revealFrac > 0.25) {
      drawStoneBridge(ctx, 560, 369);
    }

    if (isAnimatingThis && revealFrac < 1) {
      const tip = samplePolyline(pts, revealFrac);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(Math.round(tip.x) - 3, Math.round(tip.y) - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(tip.x) - 1, Math.round(tip.y) - 1, 2, 2);
    }
  }

  // 6b. Depth branch roads extending outward from Depth 1 / Depth 2 nodes
  for (const edge of BRANCH_ROUTES) {
    if (!isDossierVisible(getNodeDossier(edge.toNode), devMode)) continue;
    const isAnimatingThis = Boolean(unlockAnim && unlockAnim.targetNode === edge.toNode);
    const isUnlocked = isNodeUnlocked(edge.toNode) && !isAnimatingThis;
    const edgeColor = edge.accentColor || getNodeDossier(edge.toNode).accentColor || '#66eeff';

    if (!isUnlocked && !isAnimatingThis) {
      // Completely concealed until the player steps into the depths
      continue;
    }

    const revealFrac = isAnimatingThis ? unlockAnim!.progress : 1;
    const steps = 46;
    const maxStep = Math.floor(steps * revealFrac);
    for (let s = 0; s <= maxStep; s++) {
      const pt = samplePolyline(edge.points, s / steps);
      const px = Math.round(pt.x);
      const py = Math.round(pt.y);
      ctx.fillStyle = '#0d1524';
      ctx.fillRect(px - 2, py - 2, 5, 5);
      ctx.fillStyle = s % 4 === 0 ? edgeColor : s % 2 === 0 ? '#8ea8cf' : '#4a648c';
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }

    if (isAnimatingThis && revealFrac < 1) {
      const tip = samplePolyline(edge.points, revealFrac);
      ctx.fillStyle = edgeColor;
      ctx.fillRect(Math.round(tip.x) - 3, Math.round(tip.y) - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(tip.x) - 1, Math.round(tip.y) - 1, 2, 2);
    }
  }

  // 7. Swirling multi-layered storm fog-of-war over locked regions (dense shroud on unentered branch nodes)
  for (let n = 0; n < CONTINENT_NODES.length; n++) {
    const node = CONTINENT_NODES[n];
    if (!isDossierVisible(getNodeDossier(n), devMode)) continue;
    const isUnlockingTarget = Boolean(
      unlockAnim && unlockAnim.targetNode === n && unlockAnim.progress < 0.95
    );
    const locked = !isNodeUnlocked(n);
    if (locked || isUnlockingTarget) {
      const fogAlpha = isUnlockingTarget ? Math.max(0, 1 - unlockAnim!.progress) : 1;
      const isBranchMist = Boolean(node.isBranch);
      const puffCount = isBranchMist ? 14 : 14;
      ctx.save();
      for (let c = 0; c < puffCount; c++) {
        const ox =
          Math.sin(now * 0.0006 + c * 1.45 + n) * (isBranchMist ? 14 : 22) +
          ((c % 5) - 2) * (isBranchMist ? 11 : 15);
        const oy =
          Math.cos(now * 0.0005 + c * 1.9) * (isBranchMist ? 8 : 10) +
          (Math.floor(c / 5) - 1) * (isBranchMist ? 10 : 13);
        const fx = Math.round(node.x + ox - (isBranchMist ? 15 : 16));
        const fy = Math.round(node.y + oy - 7);
        const cw = (isBranchMist ? 24 : 26) + (c % 3) * (isBranchMist ? 5 : 6);
        ctx.globalAlpha = fogAlpha * (isBranchMist ? (c % 2 === 0 ? 0.9 : 0.74) : c % 2 === 0 ? 0.64 : 0.48);
        ctx.fillStyle = isBranchMist
          ? c % 3 === 0
            ? '#0a0f1c'
            : c % 3 === 1
              ? '#111b2e'
              : '#18253d'
          : c % 3 === 0
            ? '#0b0e1a'
            : c % 3 === 1
              ? '#141a2e'
              : '#1b1d36';
        ctx.fillRect(fx, fy, cw, isBranchMist ? 12 : 12);
        ctx.fillRect(fx + 4, fy - 3, Math.max(4, cw - 8), 3);
        ctx.fillRect(fx + 4, fy + 12, Math.max(4, cw - 8), 3);
      }
      ctx.restore();
    }
  }

  // 8. Draw all landmarks (main + depth branches)
  for (let i = 0; i < CONTINENT_NODES.length; i++) {
    const node = CONTINENT_NODES[i];
    const dossier = getNodeDossier(i);
    if (!isDossierVisible(dossier, devMode)) continue;
    const rec = dossier.bossId ? records[dossier.bossId] : undefined;
    const isUnlocked =
      isNodeUnlocked(i) &&
      !(unlockAnim && unlockAnim.targetNode === i && unlockAnim.progress < 0.92);
    const isSelected = !walker.isMoving && walker.currentNode === i;
    const isHovered = hoveredNode === i;

    drawPixelLandmark(
      ctx,
      i,
      node.x,
      node.y,
      isUnlocked,
      isSelected,
      isHovered,
      Boolean(rec?.cleared),
      now
    );
  }

  // 9. Biome ambient motes (fireflies in Grove, sand wisps in Desert, embers at Ashura, seabirds on coast)
  for (let i = 0; i < 12; i++) {
    // Sacred Grove fireflies
    const gx = 528 + ((i * 37 + Math.round(Math.sin(now * 0.0018 + i) * 14)) % 145);
    const gy = 98 + ((i * 23 + Math.round(Math.cos(now * 0.002 + i * 2) * 10)) % 82);
    if (Math.sin(now * 0.006 + i * 1.7) > 0) {
      ctx.fillStyle = i % 2 === 0 ? '#9effdf' : '#66eeff';
      ctx.fillRect(Math.round(gx), Math.round(gy), 1, 1);
    }
  }
  if (unlockedMaxNode >= 3) {
    // Drifting sand wisps in Desert
    for (let i = 0; i < 8; i++) {
      const sx = 640 + ((i * 41 + Math.floor(now * 0.035)) % 220);
      const sy = 220 + ((i * 29) % 130);
      ctx.fillStyle = 'rgba(245, 200, 118, 0.45)';
      ctx.fillRect(sx, sy, 4, 1);
    }
  }
  if (unlockedMaxNode >= 5) {
    // Ashura violet embers
    for (let i = 0; i < 8; i++) {
      const ex = 235 + ((i * 27) % 120);
      const ey = 148 - ((Math.floor(now * 0.02 + i * 17)) % 56);
      ctx.fillStyle = i % 2 === 0 ? '#ff66ff' : '#ffd17a';
      ctx.fillRect(ex, ey, 1, 1);
    }
  }
  // Tiny soaring coastal gulls near western bay
  for (let b = 0; b < 3; b++) {
    const bx = Math.round(45 + ((now * 0.014 + b * 65) % 140));
    const by = Math.round(372 + b * 22 + Math.sin(now * 0.004 + b) * 5);
    const wing = Math.sin(now * 0.015 + b * 2) > 0 ? -1 : 0;
    ctx.fillStyle = '#dce8f5';
    ctx.fillRect(bx, by, 1, 1);
    ctx.fillRect(bx - 2, by + wing, 2, 1);
    ctx.fillRect(bx + 1, by + wing, 2, 1);
  }

  // 10. Unlock arrival shockwave
  if (unlockAnim && unlockAnim.completedBurstTimer > 0) {
    const t = 1 - unlockAnim.completedBurstTimer / 28;
    const tgt = CONTINENT_NODES[unlockAnim.targetNode];
    const r = Math.round(8 + t * 32);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = getNodeDossier(unlockAnim.targetNode).accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tgt.x, tgt.y - 4, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 11. Dust particles
  for (const p of mapDust) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.col;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    ctx.restore();
  }

  // 12. Walking player sprite (reflects equipped outfit & accessory when provided)
  const ps = playerVisual?.sprites ?? PixelArt.playerSprites;
  if (ps) {
    let spr = ps.idle;
    if (walker.isMoving) {
      const ps4 = ps as { run1: HTMLCanvasElement; run2: HTMLCanvasElement; run3?: HTMLCanvasElement; run4?: HTMLCanvasElement };
      if (ps4.run3 && ps4.run4) {
        const idx = Math.floor(walker.walkCycle * 1.4) % 4;
        spr = idx === 0 ? ps4.run1 : idx === 1 ? ps4.run2 : idx === 2 ? ps4.run3 : ps4.run4;
      } else {
        spr = Math.floor(walker.walkCycle) % 2 === 0 ? ps4.run1 : ps4.run2;
      }
    }
    const px = Math.round(walker.x);
    // Keep feet strictly planted on the ground while idle and moving (run2/run4 already bob torso internally)
    const py = Math.round(walker.y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.fillRect(px - 6, Math.round(walker.y) + 1, 12, 3);

    if (playerVisual) {
      const { sprites, stats } = playerVisual;
      ctx.save();
      ctx.translate(px, py + 2);
      ctx.scale(walker.facing, 1);

      if (stats.accessoryVisualStyle === 'cloak') {
        drawStaticScarfTail(
          ctx,
          0,
          0,
          1,
          now,
          stats.equippedBodyId,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          walker.isMoving,
          stats.equippedLegsId
        );
      } else if (stats.accessoryVisualStyle === 'abyss_cloak') {
        drawAbyssCloakPreview(
          ctx,
          0,
          0,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'emblem') {
        drawFloatingRuneTablet(
          ctx,
          0,
          0,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'slime_pet') {
        drawChibiSlime(
          ctx,
          -13,
          0,
          1,
          now,
          walker.isMoving,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'tail') {
        drawTyrantTail(
          ctx,
          0,
          0,
          1,
          now,
          walker.isMoving,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          stats.equippedBodyId,
          stats.equippedLegsId
        );
      } else if (stats.accessoryVisualStyle === 'elder_core') {
        drawFloatingElderCore(
          ctx,
          0,
          0,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'ashura_ring') {
        drawFloatingAshuraRing(
          ctx,
          0,
          0,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          stats.equippedBodyId,
          stats.equippedLegsId
        );
      }

      ctx.drawImage(spr, -sprites.anchorX, -sprites.anchorY);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(px, py - spr.height + 2);
      ctx.scale(walker.facing, 1);
      ctx.drawImage(spr, -Math.floor(spr.width / 2), 0);
      ctx.restore();
    }
  }

  // 13. High-altitude drifting layered pixel clouds + ground shadows
  for (const cl of mapClouds) {
    const clX = Math.round(cl.x);
    const clY = Math.round(cl.y);
    ctx.fillStyle = 'rgba(4, 6, 12, 0.22)';
    ctx.fillRect(clX + 7, clY + 13, cl.w - 4, cl.h - 4);
    ctx.fillRect(clX + 13, clY + 10, cl.w - 16, 4);
    ctx.fillStyle = 'rgba(186, 212, 240, 0.13)';
    ctx.fillRect(clX, clY, cl.w, cl.h);
    ctx.fillRect(clX + 8, clY - 4, cl.w - 16, 4);
    ctx.fillStyle = 'rgba(235, 246, 255, 0.08)';
    ctx.fillRect(clX + 10, clY - 4, cl.w - 22, 2);
  }

  ctx.restore();
}
