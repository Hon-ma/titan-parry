import { Const } from './constants';
import { MAP_NODE_DOSSIERS } from './bossDossierData';
import { PixelArt } from './pixelArt';
import { BossRecord } from './types';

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
}

// 6 nodes placed across x=48..258 of the 426x240 canvas so the right dossier panel (x~295..426) never covers them
export const CONTINENT_NODES: ContinentNodeGeo[] = [
  { nodeIndex: 0, x: 52, y: 152, pctX: (52 / 426) * 100, pctY: (152 / 240) * 100 }, // 討伐団の前線砦
  { nodeIndex: 1, x: 118, y: 182, pctX: (118 / 426) * 100, pctY: (182 / 240) * 100 }, // 古代遺跡 (ヴォルカノス)
  { nodeIndex: 2, x: 188, y: 168, pctX: (188 / 426) * 100, pctY: (168 / 240) * 100 }, // 水没の廃都 (ゲル・アビス)
  { nodeIndex: 3, x: 258, y: 128, pctX: (258 / 426) * 100, pctY: (128 / 240) * 100 }, // 灼熱砂漠 (デザート・イーター)
  { nodeIndex: 4, x: 212, y: 74, pctX: (212 / 426) * 100, pctY: (74 / 240) * 100 }, // 聖域の森 (エルダ・コア)
  { nodeIndex: 5, x: 114, y: 58, pctX: (114 / 426) * 100, pctY: (58 / 240) * 100 }, // 修羅の霊峰 (ダークアシュラ)
];

// Multi-waypoint curved paths connecting node i -> node i+1
export const ROUTE_SEGMENTS: MapPoint[][] = [
  [
    { x: 52, y: 152 },
    { x: 70, y: 164 },
    { x: 92, y: 176 },
    { x: 118, y: 182 },
  ],
  [
    { x: 118, y: 182 },
    { x: 142, y: 184 },
    { x: 166, y: 176 },
    { x: 188, y: 168 },
  ],
  [
    { x: 188, y: 168 },
    { x: 214, y: 160 },
    { x: 240, y: 146 },
    { x: 258, y: 128 },
  ],
  [
    { x: 258, y: 128 },
    { x: 256, y: 104 },
    { x: 236, y: 86 },
    { x: 212, y: 74 },
  ],
  [
    { x: 212, y: 74 },
    { x: 182, y: 66 },
    { x: 148, y: 68 },
    { x: 114, y: 58 },
  ],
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
  routeIndex: number; // 1..4 (between node routeIndex and routeIndex+1)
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

let mapTerrainCache: HTMLCanvasElement | null = null;
const mapDust: DustPuff[] = [];

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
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
  if (toNode === fromNode + 1 && ROUTE_SEGMENTS[fromNode]) {
    return ROUTE_SEGMENTS[fromNode];
  }
  if (fromNode === toNode + 1 && ROUTE_SEGMENTS[toNode]) {
    return [...ROUTE_SEGMENTS[toNode]].reverse();
  }
  return [CONTINENT_NODES[fromNode], CONTINENT_NODES[toNode]];
}

export function spawnMapDust(x: number, y: number, col: string, count = 2, speed = 0.6) {
  for (let i = 0; i < count; i++) {
    mapDust.push({
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 3,
      vx: (Math.random() - 0.5) * speed,
      vy: -0.25 - Math.random() * 0.45,
      life: 0,
      maxLife: 16 + Math.random() * 14,
      col,
    });
  }
}

export function clearMapParticles() {
  mapDust.length = 0;
}

function buildContinentTerrainCache(): HTMLCanvasElement {
  const W = Const.PW;
  const H = Const.PH;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const B = PixelArt.BAYER4;

  // 1. Ocean background + subtle cartography latitude/longitude grid + landmass elevation mask
  const landMask = new Uint8Array(W * H);
  const elevMap = new Float32Array(W * H);

  // Landmass formed by organic metaballs around our continent spine
  const blobs = [
    { x: 58, y: 146, rx: 40, ry: 34, w: 1.05 }, // West outpost headland
    { x: 118, y: 174, rx: 48, ry: 32, w: 1.05 }, // Ruins south cape
    { x: 186, y: 158, rx: 52, ry: 36, w: 1.0 }, // Sunken city bay
    { x: 248, y: 124, rx: 46, ry: 44, w: 1.05 }, // Eastern desert plateau
    { x: 204, y: 74, rx: 54, ry: 34, w: 1.05 }, // Sacred grove highlands
    { x: 122, y: 66, rx: 46, ry: 34, w: 1.08 }, // Northwest Ashura mountain peak
    { x: 148, y: 118, rx: 72, ry: 48, w: 0.92 }, // Central continent heartland
    // Small decorative eastern islands
    { x: 318, y: 64, rx: 16, ry: 11, w: 0.85 },
    { x: 356, y: 182, rx: 22, ry: 12, w: 0.85 },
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
      const n =
        Math.sin(x * 0.09 + y * 0.07) * 0.09 +
        Math.cos(x * 0.21 - y * 0.17) * 0.05 +
        (hash2D(x >> 1, y >> 1) - 0.5) * 0.04;
      const val = field + n;
      const idx = y * W + x;
      elevMap[idx] = val;
      if (val > 0.58) landMask[idx] = 1;
    }
  }

  // Paint ocean bathymetry & landmass
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const onLand = landMask[idx] === 1;
      const val = elevMap[idx];
      const bayer = B[y & 3][x & 3] / 16;

      if (!onLand) {
        // Sea depth bands
        const isCoast = val > 0.51;
        const isShallow = val > 0.36;
        const isMidSea = val > 0.19;
        if (isCoast) {
          g.fillStyle = bayer < 0.45 ? '#2c5878' : '#1b3c58';
        } else if (isShallow) {
          g.fillStyle = val + (bayer - 0.5) * 0.06 > 0.41 ? '#17344f' : '#112840';
        } else if (isMidSea) {
          g.fillStyle = val + (bayer - 0.5) * 0.05 > 0.24 ? '#0f2238' : '#0b182b';
        } else {
          g.fillStyle = (x % 32 === 0 || y % 32 === 0) && ((x + y) % 2 === 0) ? '#111e33' : '#081222';
        }
        g.fillRect(x, y, 1, 1);
        continue;
      }

      // Coastal cliff drop edge (check pixel below)
      const isSouthCliff = y + 1 < H && landMask[(y + 1) * W + x] === 0;
      const isSouthCliff2 = y + 2 < H && landMask[(y + 2) * W + x] === 0;
      if (isSouthCliff) {
        g.fillStyle = '#181c26';
        g.fillRect(x, y, 1, 1);
        continue;
      }
      if (isSouthCliff2) {
        g.fillStyle = '#2d3544';
        g.fillRect(x, y, 1, 1);
        continue;
      }

      // Biome blending across the 6 regions
      const dOutpost = Math.hypot(x - 54, y - 148);
      const dRuins = Math.hypot(x - 118, y - 176);
      const dUrban = Math.hypot(x - 188, y - 160);
      const dDesert = Math.hypot(x - 252, y - 126);
      const dGrove = Math.hypot(x - 208, y - 72);
      const dAshura = Math.hypot(x - 116, y - 62);

      const minD = Math.min(dOutpost, dRuins, dUrban, dDesert, dGrove, dAshura);
      const ridge = val > 1.15;

      if (minD === dAshura && dAshura < 64) {
        // Volcanic obsidian & ash highlands
        if (ridge) g.fillStyle = bayer < 0.4 ? '#4d3a68' : '#35254d';
        else g.fillStyle = val > 0.82 ? '#291f3b' : '#1b152a';
      } else if (minD === dGrove && dGrove < 68) {
        // Luminous sacred emerald grove
        if (ridge) g.fillStyle = bayer < 0.45 ? '#358c63' : '#256c4c';
        else g.fillStyle = val > 0.85 ? '#26664b' : '#194a38';
      } else if (minD === dDesert && dDesert < 64) {
        // Scorching golden desert dunes
        const dune = Math.sin(x * 0.16 + y * 0.11);
        if (ridge) g.fillStyle = '#b97b39';
        else g.fillStyle = dune > 0.15 ? '#a87035' : dune > -0.35 ? '#875728' : '#68411e';
      } else if (minD === dUrban && dUrban < 56) {
        // Sunken steel metropolis & moss marsh
        const grid = (x % 7 === 0 || y % 6 === 0) && hash2D(x >> 2, y >> 2) > 0.4;
        if (grid) g.fillStyle = '#334848';
        else g.fillStyle = val < 0.72 ? '#1a383a' : '#23403c';
      } else if (minD === dRuins && dRuins < 56) {
        // Ancient obsidian stone ruins
        if (ridge) g.fillStyle = '#3f4b66';
        else g.fillStyle = (x + y) % 5 === 0 ? '#242e42' : '#2b364d';
      } else {
        // Western mossy outpost coast & central highlands
        if (ridge) g.fillStyle = bayer < 0.45 ? '#4c6652' : '#374e40';
        else g.fillStyle = val > 0.86 ? '#324d40' : '#263b34';
      }
      g.fillRect(x, y, 1, 1);
    }
  }

  // 2. Central inland river flowing from Sacred Grove (206, 86) down into Sunken Bay (186, 152)
  for (let ry = 82; ry <= 162; ry++) {
    const rx = Math.round(196 + Math.sin(ry * 0.08) * 10);
    g.fillStyle = '#184463';
    g.fillRect(rx - 1, ry, 3, 1);
    if (ry % 4 === 0) {
      g.fillStyle = '#4794b8';
      g.fillRect(rx, ry, 1, 1);
    }
  }

  // 3. Pixel mountain ridge peaks around North-West Ashura & Central Spine
  const drawMiniPeak = (px: number, py: number, h: number, litCol: string, darkCol: string) => {
    for (let row = 0; row < h; row++) {
      const hw = Math.round((row + 1) * 0.85);
      g.fillStyle = litCol;
      g.fillRect(px - hw, py + row, hw + 1, 1);
      g.fillStyle = darkCol;
      g.fillRect(px + 1, py + row, hw, 1);
    }
  };
  const peaks = [
    { x: 96, y: 44, h: 10, l: '#4e3b6b', d: '#281d3b' },
    { x: 132, y: 46, h: 9, l: '#4b3868', d: '#241a36' },
    { x: 162, y: 98, h: 9, l: '#4a556a', d: '#272f3d' },
    { x: 146, y: 108, h: 8, l: '#445064', d: '#252c3a' },
    { x: 248, y: 102, h: 8, l: '#b37a3c', d: '#6d451e' },
    { x: 84, y: 122, h: 7, l: '#42594c', d: '#25362e' },
  ];
  for (const p of peaks) drawMiniPeak(p.x, p.y, p.h, p.l, p.d);

  // 4. Tiny pixel-art trees in Sacred Grove & West Coast
  const drawMiniTree = (tx: number, ty: number, col1: string, col2: string) => {
    g.fillStyle = '#1d140f';
    g.fillRect(tx, ty + 2, 1, 2);
    g.fillStyle = col2;
    g.fillRect(tx - 2, ty + 1, 5, 2);
    g.fillStyle = col1;
    g.fillRect(tx - 1, ty - 1, 3, 2);
  };
  const groveTrees = [
    [192, 62],
    [224, 60],
    [232, 76],
    [198, 86],
    [224, 92],
    [186, 76],
  ];
  for (const [tx, ty] of groveTrees) drawMiniTree(tx, ty, '#5effc6', '#217552');
  for (const [tx, ty] of [
    [40, 134],
    [66, 132],
    [44, 166],
    [76, 148],
  ]) {
    drawMiniTree(tx, ty, '#68a66e', '#2e593a');
  }

  // 5. Compass Rose in bottom-left sea corner (x=36, y=206) so it frames the map cleanly
  const cx = 34;
  const cy = 204;
  g.fillStyle = '#1a2a44';
  g.fillRect(cx - 12, cy - 1, 25, 3);
  g.fillRect(cx - 1, cy - 12, 3, 25);
  g.fillStyle = '#6b87b0';
  g.fillRect(cx - 10, cy, 21, 1);
  g.fillRect(cx, cy - 10, 1, 21);
  g.fillStyle = '#e8b84b';
  g.fillRect(cx - 1, cy - 12, 3, 4);
  g.fillRect(cx - 1, cy - 1, 3, 3);
  // Diagonal ticks
  for (let d = 3; d <= 6; d++) {
    g.fillStyle = '#3c5678';
    g.fillRect(cx + d, cy + d, 1, 1);
    g.fillRect(cx - d, cy + d, 1, 1);
    g.fillRect(cx + d, cy - d, 1, 1);
    g.fillRect(cx - d, cy - d, 1, 1);
  }

  mapTerrainCache = c;
  return c;
}

function drawPixelLandmark(
  ctx: CanvasRenderingContext2D,
  nodeIndex: number,
  x: number,
  y: number,
  unlocked: boolean,
  selected: boolean,
  cleared: boolean,
  now: number
) {
  const pulse = Math.sin(now * 0.005 + nodeIndex * 1.3);
  const dossier = MAP_NODE_DOSSIERS[nodeIndex];
  const accent = dossier.accentColor;

  if (!unlocked) {
    // Dim shrouded stone marker
    ctx.fillStyle = '#141824';
    ctx.fillRect(x - 7, y - 7, 14, 10);
    ctx.fillStyle = '#252c40';
    ctx.fillRect(x - 5, y - 5, 10, 6);
    ctx.fillStyle = '#48526e';
    ctx.fillRect(x - 2, y - 4, 4, 4);
    return;
  }

  // Selection ring underneath landmark
  if (selected) {
    const r = 13 + (Math.floor(now / 260) % 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - r, y - r + 1, r * 2, r * 2 - 4);
  }

  // Landmark pixel architecture by nodeIndex
  switch (nodeIndex) {
    case 0: {
      // 討伐団の前線砦: Keep + battlements + golden banner + warm brazier
      ctx.fillStyle = '#181c26';
      ctx.fillRect(x - 10, y - 10, 20, 12);
      ctx.fillStyle = '#536075';
      ctx.fillRect(x - 9, y - 9, 18, 10);
      ctx.fillStyle = '#738299';
      ctx.fillRect(x - 10, y - 12, 4, 3);
      ctx.fillRect(x - 2, y - 12, 4, 3);
      ctx.fillRect(x + 6, y - 12, 4, 3);
      // Gate
      ctx.fillStyle = '#21150e';
      ctx.fillRect(x - 3, y - 5, 6, 6);
      // Banner
      ctx.fillStyle = '#c89632';
      ctx.fillRect(x - 1, y - 18, 2, 6);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(x + 1, y - 18, 5 + (pulse > 0 ? 1 : 0), 3);
      // Campfire spark
      ctx.fillStyle = '#ff9933';
      ctx.fillRect(x - 12, y - 2, 3, 3);
      ctx.fillStyle = '#fff0a0';
      ctx.fillRect(x - 11, y - 3 - (pulse > 0 ? 1 : 0), 1, 2);
      break;
    }
    case 1: {
      // 古代遺跡: Obsidian monoliths + glowing cyan rune fissure
      ctx.fillStyle = '#121826';
      ctx.fillRect(x - 9, y - 13, 6, 14);
      ctx.fillRect(x + 3, y - 11, 6, 12);
      ctx.fillStyle = '#334466';
      ctx.fillRect(x - 8, y - 12, 4, 12);
      ctx.fillRect(x + 4, y - 10, 4, 10);
      ctx.fillStyle = cleared ? '#ffe066' : '#44bbff';
      ctx.fillRect(x - 7, y - 9, 2, 5);
      ctx.fillRect(x + 5, y - 7, 2, 4);
      ctx.fillRect(x - 2, y - 2, 4, 2);
      break;
    }
    case 2: {
      // 水没の廃都: Tilted steel towers + emerald slime glow
      ctx.fillStyle = '#142024';
      ctx.fillRect(x - 10, y - 12, 7, 13);
      ctx.fillRect(x + 1, y - 15, 7, 16);
      ctx.fillStyle = '#2f494d';
      ctx.fillRect(x - 9, y - 11, 5, 10);
      ctx.fillRect(x + 2, y - 14, 5, 13);
      ctx.fillStyle = '#33eeaa';
      ctx.fillRect(x - 6, y - 3, 12, 3);
      if (pulse > 0) {
        ctx.fillStyle = '#99ffdd';
        ctx.fillRect(x - 2, y - 4, 3, 2);
      }
      break;
    }
    case 3: {
      // 灼熱砂漠: Stepped pyramid obelisk + heat vent crest
      ctx.fillStyle = '#5e3415';
      ctx.fillRect(x - 10, y - 4, 20, 5);
      ctx.fillStyle = '#995c24';
      ctx.fillRect(x - 7, y - 9, 14, 5);
      ctx.fillStyle = '#d48d3a';
      ctx.fillRect(x - 4, y - 14, 8, 5);
      ctx.fillStyle = '#ffbb44';
      ctx.fillRect(x - 2, y - 16, 4, 3);
      ctx.fillStyle = cleared ? '#ffe066' : '#ff5522';
      ctx.fillRect(x - 1, y - 7, 2, 4);
      break;
    }
    case 4: {
      // 聖域の森: World Tree canopy + glowing lotus core
      ctx.fillStyle = '#2b1e1a';
      ctx.fillRect(x - 3, y - 6, 6, 8);
      ctx.fillStyle = '#1c5c42';
      ctx.fillRect(x - 11, y - 14, 22, 9);
      ctx.fillStyle = '#35a874';
      ctx.fillRect(x - 8, y - 17, 16, 8);
      ctx.fillStyle = '#7effd4';
      ctx.fillRect(x - 2, y - 14 + (pulse > 0 ? -1 : 0), 4, 4);
      break;
    }
    case 5: {
      // 修羅の霊峰: Horned demon torii / dark citadel spire
      ctx.fillStyle = '#1b1128';
      ctx.fillRect(x - 10, y - 13, 20, 14);
      ctx.fillStyle = '#4f246e';
      ctx.fillRect(x - 11, y - 15, 22, 3);
      ctx.fillStyle = '#cc55ff';
      ctx.fillRect(x - 12, y - 17, 3, 3);
      ctx.fillRect(x + 9, y - 17, 3, 3);
      ctx.fillStyle = '#ff44cc';
      ctx.fillRect(x - 2, y - 9, 4, 6);
      break;
    }
  }

  // Cleared star / crown pip above node
  if (cleared) {
    ctx.fillStyle = '#ffe055';
    ctx.fillRect(x - 1, y - 21, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y - 20, 1, 1);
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
}

export function drawContinentMap(
  ctx: CanvasRenderingContext2D,
  unlockedMaxNode: number,
  walker: MapWalkerState,
  unlockAnim: RouteUnlockAnim | null,
  records: Record<string, BossRecord>,
  hoveredNode: number | null,
  now: number
) {
  if (!mapTerrainCache) buildContinentTerrainCache();
  ctx.drawImage(mapTerrainCache!, 0, 0);

  // Subtle animated sea wave glints
  const waveTick = Math.floor(now / 260);
  for (let i = 0; i < 28; i++) {
    const wx = (i * 53 + ((waveTick + i) % 3) * 4) % Const.PW;
    const wy = 16 + ((i * 37) % (Const.PH - 32));
    const tx = Math.round(wx);
    const ty = Math.round(wy);
    // Quick check against sea regions (right ocean + bottom edge)
    if (tx > 296 || ty > 206 || tx < 24) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 165, 215, 0.35)' : 'rgba(145, 215, 255, 0.25)';
      ctx.fillRect(tx, ty, 3, 1);
    }
  }

  // Draw roads (0..4)
  for (let r = 0; r < ROUTE_SEGMENTS.length; r++) {
    const pts = ROUTE_SEGMENTS[r];
    const targetNode = r + 1;
    const isAnimatingThis = unlockAnim && unlockAnim.routeIndex === r;
    const isUnlocked = targetNode <= unlockedMaxNode && !isAnimatingThis;

    if (!isUnlocked && !isAnimatingThis) {
      // Faint dotted shadowed path under fog
      const steps = 16;
      for (let s = 1; s < steps; s += 2) {
        const pt = samplePolyline(pts, s / steps);
        ctx.fillStyle = 'rgba(20, 26, 40, 0.55)';
        ctx.fillRect(Math.round(pt.x) - 1, Math.round(pt.y) - 1, 2, 2);
      }
      continue;
    }

    const revealFrac = isAnimatingThis ? unlockAnim!.progress : 1;
    const steps = 42;
    const maxStep = Math.floor(steps * revealFrac);
    for (let s = 0; s <= maxStep; s++) {
      const pt = samplePolyline(pts, s / steps);
      const px = Math.round(pt.x);
      const py = Math.round(pt.y);
      ctx.fillStyle = '#181410';
      ctx.fillRect(px - 2, py - 2, 4, 4);
      ctx.fillStyle = s % 3 === 0 ? '#d9bd82' : '#9c8356';
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }

    if (isAnimatingThis && revealFrac < 1) {
      const tip = samplePolyline(pts, revealFrac);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(Math.round(tip.x) - 2, Math.round(tip.y) - 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(tip.x) - 1, Math.round(tip.y) - 1, 2, 2);
    }
  }

  // Draw swirling pixel fog over locked territories (beyond unlockedMaxNode)
  for (let n = 0; n < CONTINENT_NODES.length; n++) {
    const isUnlockingTarget = unlockAnim && unlockAnim.targetNode === n && unlockAnim.progress < 0.95;
    if (n > unlockedMaxNode || isUnlockingTarget) {
      const node = CONTINENT_NODES[n];
      const fogAlpha = isUnlockingTarget ? Math.max(0, 1 - unlockAnim!.progress) : 1;
      ctx.save();
      ctx.globalAlpha = fogAlpha * 0.72;
      for (let c = 0; c < 6; c++) {
        const ox = Math.sin(now * 0.0008 + c * 1.4 + n) * 9 + (c - 2.5) * 9;
        const oy = Math.cos(now * 0.0007 + c * 1.8) * 4 + ((c % 2) - 0.5) * 10;
        ctx.fillStyle = c % 2 === 0 ? '#0c101c' : '#13192b';
        ctx.fillRect(Math.round(node.x + ox - 11), Math.round(node.y + oy - 6), 22, 12);
      }
      ctx.restore();
    }
  }

  // Draw all 6 landmarks
  for (let i = 0; i < CONTINENT_NODES.length; i++) {
    const node = CONTINENT_NODES[i];
    const dossier = MAP_NODE_DOSSIERS[i];
    const rec = dossier.bossId ? records[dossier.bossId] : undefined;
    const isUnlocked = i <= unlockedMaxNode && !(unlockAnim && unlockAnim.targetNode === i && unlockAnim.progress < 0.92);
    const isSelected = !walker.isMoving && walker.currentNode === i;
    const isHovered = hoveredNode === i && isUnlocked;

    drawPixelLandmark(
      ctx,
      i,
      node.x,
      node.y,
      isUnlocked,
      isSelected || isHovered,
      Boolean(rec?.cleared),
      now
    );
  }

  // Draw unlock arrival shockwave
  if (unlockAnim && unlockAnim.completedBurstTimer > 0) {
    const t = 1 - unlockAnim.completedBurstTimer / 28;
    const tgt = CONTINENT_NODES[unlockAnim.targetNode];
    const r = Math.round(6 + t * 24);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = MAP_NODE_DOSSIERS[unlockAnim.targetNode].accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tgt.x, tgt.y - 4, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Draw dust particles
  for (const p of mapDust) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.col;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    ctx.restore();
  }

  // Draw walking player avatar using PixelArt.playerSprites!
  const ps = PixelArt.playerSprites;
  if (ps) {
    const spr = walker.isMoving ? (Math.floor(walker.walkCycle) % 2 === 0 ? ps.run1 : ps.run2) : ps.idle;
    const px = Math.round(walker.x);
    const bob = walker.isMoving ? (Math.floor(walker.walkCycle) % 2 === 0 ? -1 : 0) : Math.sin(now * 0.005) > 0.3 ? -1 : 0;
    const py = Math.round(walker.y + bob);

    // Shadow under feet
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(px - 5, Math.round(walker.y) + 1, 10, 3);

    ctx.save();
    ctx.translate(px, py - spr.height + 2);
    ctx.scale(walker.facing, 1);
    ctx.drawImage(spr, -Math.floor(spr.width / 2), 0);
    ctx.restore();
  }
}
