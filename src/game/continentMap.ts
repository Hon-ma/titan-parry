import { Const } from './constants';
import { MAP_NODE_DOSSIERS } from './bossDossierData';
import { PixelArt } from './pixelArt';
import { BossRecord } from './types';

export const MAP_W = 960;
export const MAP_H = 540;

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

// 6 nodes spread across a vast 960x540 continent (viewport is 480x270, so terrain overflows all edges)
export const CONTINENT_NODES: ContinentNodeGeo[] = [
  { nodeIndex: 0, x: 168, y: 336, pctX: (168 / MAP_W) * 100, pctY: (336 / MAP_H) * 100 }, // 討伐団の前線砦
  { nodeIndex: 1, x: 328, y: 418, pctX: (328 / MAP_W) * 100, pctY: (418 / MAP_H) * 100 }, // 古代遺跡 (ヴォルカノス)
  { nodeIndex: 2, x: 542, y: 378, pctX: (542 / MAP_W) * 100, pctY: (378 / MAP_H) * 100 }, // 水没の廃都 (ゲル・アビス)
  { nodeIndex: 3, x: 688, y: 282, pctX: (688 / MAP_W) * 100, pctY: (282 / MAP_H) * 100 }, // 灼熱砂漠 (デザート・イーター)
  { nodeIndex: 4, x: 585, y: 138, pctX: (585 / MAP_W) * 100, pctY: (138 / MAP_H) * 100 }, // 聖域の森 (エルダ・コア)
  { nodeIndex: 5, x: 292, y: 114, pctX: (292 / MAP_W) * 100, pctY: (114 / MAP_H) * 100 }, // 修羅の霊峰 (ダークアシュラ)
];

// Multi-waypoint curved roads connecting node i -> node i+1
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
  routeIndex: number; // 1..4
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

let mapTerrainCache: HTMLCanvasElement | null = null;
const mapDust: DustPuff[] = [];
const mapClouds: MapCloud[] = [
  { x: 90, y: 68, w: 46, h: 14, spd: 0.14 },
  { x: 390, y: 190, w: 58, h: 16, spd: 0.1 },
  { x: 740, y: 92, w: 52, h: 14, spd: 0.16 },
  { x: 220, y: 455, w: 64, h: 16, spd: 0.12 },
  { x: 640, y: 420, w: 44, h: 12, spd: 0.18 },
  { x: 860, y: 245, w: 54, h: 15, spd: 0.11 },
];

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
    // Eastern Scorching Desert plateau & far-east badlands (extends to edge!)
    { x: 718, y: 286, rx: 122, ry: 96, w: 1.1 },
    { x: 854, y: 266, rx: 94, ry: 78, w: 0.96 },
    { x: 820, y: 368, rx: 74, ry: 52, w: 0.88 },
    // Sacred Grove highlands & northeastern coastal cliffs
    { x: 598, y: 146, rx: 124, ry: 82, w: 1.1 },
    { x: 745, y: 136, rx: 88, ry: 64, w: 0.95 },
    { x: 618, y: 66, rx: 84, ry: 48, w: 0.86 },
    // Northwestern Ashura Spirit Peak & obsidian crags (extends toward NW corner!)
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
      if (val > 0.58) landMask[idx] = 1;
    }
  }

  // 1. Paint ocean bathymetry, grid lines, cliffs & rich biome terrain
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const onLand = landMask[idx] === 1;
      const val = elevMap[idx];
      const bayer = B[y & 3][x & 3] / 16;

      if (!onLand) {
        const isCoast = val > 0.51;
        const isShoal = val > 0.41;
        const isShallow = val > 0.28;
        const isMidSea = val > 0.15;
        const gridLine = (x % 64 === 0 || y % 64 === 0) && ((x + y) % 2 === 0);

        if (isCoast) {
          g.fillStyle = bayer < 0.45 ? '#356a8f' : '#214969';
        } else if (isShoal) {
          g.fillStyle = val + (bayer - 0.5) * 0.06 > 0.45 ? '#204564' : '#173752';
        } else if (isShallow) {
          g.fillStyle = val + (bayer - 0.5) * 0.06 > 0.34 ? '#14304a' : '#0f253c';
        } else if (isMidSea) {
          g.fillStyle = val + (bayer - 0.5) * 0.05 > 0.2 ? '#0c1f34' : '#091728';
        } else {
          g.fillStyle = gridLine ? '#122138' : '#07101f';
        }
        g.fillRect(x, y, 1, 1);
        continue;
      }

      // Coastal cliff drop edge (2-3px vertical shadow face)
      const isSouthCliff = y + 1 < H && landMask[(y + 1) * W + x] === 0;
      const isSouthCliff2 = y + 2 < H && landMask[(y + 2) * W + x] === 0;
      const isSouthCliff3 = y + 3 < H && landMask[(y + 3) * W + x] === 0;
      const isEastCliff = x + 1 < W && landMask[y * W + (x + 1)] === 0;
      if (isSouthCliff || isEastCliff) {
        g.fillStyle = '#121620';
        g.fillRect(x, y, 1, 1);
        continue;
      }
      if (isSouthCliff2) {
        g.fillStyle = '#252c3b';
        g.fillRect(x, y, 1, 1);
        continue;
      }
      if (isSouthCliff3) {
        g.fillStyle = '#384357';
        g.fillRect(x, y, 1, 1);
        continue;
      }

      // Biome distances across the 6 regions
      const dOutpost = Math.hypot(x - 168, y - 336);
      const dRuins = Math.hypot(x - 328, y - 418);
      const dUrban = Math.hypot(x - 542, y - 378);
      const dDesert = Math.hypot((x - 735) * 0.85, y - 282);
      const dGrove = Math.hypot(x - 605, y - 138);
      const dAshura = Math.hypot(x - 290, y - 118);

      const minD = Math.min(dOutpost, dRuins, dUrban, dDesert, dGrove, dAshura);
      const ridge = val > 1.38;
      const highland = val > 1.05;

      if (minD === dAshura && dAshura < 185) {
        // 修羅の霊峰：黒曜石と火山灰・紫電の霊峰
        if (ridge) g.fillStyle = bayer < 0.42 ? '#5d467c' : '#3d2b57';
        else if (highland) g.fillStyle = bayer < 0.45 ? '#35264c' : '#261b39';
        else g.fillStyle = val > 0.78 ? '#211830' : '#171124';
      } else if (minD === dGrove && dGrove < 185) {
        // 聖域の森：エメラルドの霊森と苔むす高台
        if (ridge) g.fillStyle = bayer < 0.45 ? '#43a476' : '#2e7d58';
        else if (highland) g.fillStyle = bayer < 0.4 ? '#2b7352' : '#1f5a41';
        else g.fillStyle = val > 0.8 ? '#1b4f3a' : '#143c2d';
      } else if (minD === dDesert && dDesert < 195) {
        // 灼熱砂漠：風紋が刻まれた黄金と赤褐色の砂丘
        const dune = Math.sin(x * 0.11 + y * 0.08 + Math.sin(y * 0.03) * 1.4);
        if (ridge) g.fillStyle = bayer < 0.45 ? '#d49048' : '#b27130';
        else if (dune > 0.28) g.fillStyle = '#bd803e';
        else if (dune > -0.15) g.fillStyle = bayer < 0.35 ? '#a16930' : '#8d5926';
        else g.fillStyle = '#6c421c';
      } else if (minD === dUrban && dUrban < 135) {
        // 水没の廃都：沈んだ都市区画と苔の湿地
        const block = (x % 14 === 0 || y % 12 === 0) && hash2D(x >> 3, y >> 3) > 0.35;
        if (block) g.fillStyle = '#364d4e';
        else if (val < 0.72) g.fillStyle = '#183b3e';
        else g.fillStyle = bayer < 0.45 ? '#264642' : '#1e3936';
      } else if (minD === dRuins && dRuins < 145) {
        // 古代遺跡：風化した青灰色の石畳と蒼焔石碑群
        const tile = (x % 9 === 0 || y % 9 === 0) && hash2D(x >> 2, y >> 2) > 0.45;
        if (ridge) g.fillStyle = '#475573';
        else if (tile) g.fillStyle = '#242d40';
        else g.fillStyle = bayer < 0.4 ? '#313d56' : '#283348';
      } else {
        // 西岸砦と大陸中央の山野
        if (ridge) g.fillStyle = bayer < 0.45 ? '#55735c' : '#3d5847';
        else if (highland) g.fillStyle = bayer < 0.45 ? '#3a5547' : '#2d453a';
        else g.fillStyle = val > 0.8 ? '#2a4136' : '#21332c';
      }
      g.fillRect(x, y, 1, 1);
    }
  }

  // 2. Winding continental river flowing from Sacred Grove waterfalls down to Sunken Bay
  for (let ry = 152; ry <= 415; ry++) {
    const prog = (ry - 152) / (415 - 152);
    const rx = Math.round(582 - prog * 54 + Math.sin(ry * 0.055) * 18);
    const halfW = ry > 330 ? 4 : ry > 235 ? 3 : 2;
    if (landMask[ry * W + rx] === 1 || ry < 405) {
      g.fillStyle = '#14314a';
      g.fillRect(rx - halfW - 1, ry, halfW * 2 + 2, 1);
      g.fillStyle = '#1f5578';
      g.fillRect(rx - halfW, ry, halfW * 2, 1);
      if (ry % 3 === 0) {
        g.fillStyle = '#5ab8db';
        g.fillRect(rx - 1, ry, 2, 1);
      }
    }
  }

  // Flowing crimson magma fissures on Ashura volcanic slopes
  for (let i = 0; i < 65; i++) {
    const mx = Math.round(256 + i * 0.9 + Math.sin(i * 0.25) * 6);
    const my = Math.round(82 + i * 1.15);
    g.fillStyle = '#6e1915';
    g.fillRect(mx - 1, my, 3, 2);
    g.fillStyle = i % 3 === 0 ? '#ffaa33' : '#ff4422';
    g.fillRect(mx, my, 1, 1);
  }

  // 3. Detailed pixel mountain ranges across the interior & north
  const drawMountain = (px: number, py: number, h: number, lit: string, dark: string, snow?: string) => {
    for (let row = 0; row < h; row++) {
      const hw = Math.round((row + 1) * 0.95);
      g.fillStyle = '#0d1018';
      g.fillRect(px - hw - 1, py + row, 1, 1);
      g.fillRect(px + hw + 1, py + row, 1, 1);
      g.fillStyle = snow && row < Math.ceil(h * 0.28) ? snow : lit;
      g.fillRect(px - hw, py + row, hw + 1, 1);
      g.fillStyle = snow && row < Math.ceil(h * 0.2) ? '#b7c2d9' : dark;
      g.fillRect(px + 1, py + row, hw, 1);
    }
  };

  const mountains: Array<[number, number, number, string, string, string?]> = [
    // Ashura NW volcanic ridge
    [225, 72, 18, '#5b457a', '#2d1e42', '#9c8db8'],
    [258, 62, 21, '#634b85', '#302047', '#b4a5d1'],
    [332, 76, 17, '#584275', '#2a1c3d'],
    [206, 134, 14, '#4c3966', '#251936'],
    // Central spine dividing coast from peaks
    [392, 206, 18, '#4e5d75', '#2a3342', '#9cb0cc'],
    [422, 224, 15, '#47566c', '#262f3d'],
    [364, 232, 14, '#465469', '#252e3b'],
    [452, 258, 13, '#435263', '#242d38'],
    // Grove cliffs
    [548, 86, 16, '#397d5b', '#1e4a36'],
    [652, 82, 18, '#3f8a65', '#21543d'],
    [694, 108, 14, '#367555', '#1d4734'],
    // Desert sandstone mesas
    [762, 204, 15, '#c9853c', '#73461a'],
    [814, 228, 17, '#cf8b42', '#7a4b1d'],
    [728, 344, 13, '#b57432', '#693e18'],
    // Outpost coast hills
    [136, 272, 13, '#486352', '#26382f'],
    [222, 312, 12, '#425c4d', '#22332b'],
  ];
  for (const [mx, my, mh, ml, md, ms] of mountains) {
    drawMountain(mx, my, mh, ml, md, ms);
  }

  // 4. Secondary handcrafted environmental landmarks across the giant map
  // 4a. Western Harbor Pier, Lighthouse & Moored Longship (near Outpost x=92, y=354)
  g.fillStyle = '#47301e';
  g.fillRect(92, 354, 24, 4);
  g.fillStyle = '#704b2d';
  g.fillRect(92, 354, 24, 2);
  // Moored hull
  g.fillStyle = '#382213';
  g.fillRect(72, 358, 22, 6);
  g.fillStyle = '#6e4526';
  g.fillRect(74, 358, 18, 3);
  g.fillStyle = '#e8d8b0';
  g.fillRect(82, 342, 6, 14);
  g.fillStyle = '#c43b3b';
  g.fillRect(82, 345, 6, 3);
  // Cliff lighthouse
  g.fillStyle = '#3d485e';
  g.fillRect(102, 326, 8, 22);
  g.fillStyle = '#6c7c9e';
  g.fillRect(103, 326, 4, 22);
  g.fillStyle = '#ffe680';
  g.fillRect(103, 322, 6, 4);

  // 4b. Ancient Stone Aqueduct Ruins (x=252..294, y=378)
  for (let ax = 252; ax <= 292; ax += 10) {
    g.fillStyle = '#252d3d';
    g.fillRect(ax, 368, 4, 16);
    g.fillStyle = '#465470';
    g.fillRect(ax, 368, 2, 16);
  }
  g.fillStyle = '#39465e';
  g.fillRect(250, 365, 48, 4);
  g.fillStyle = '#526485';
  g.fillRect(250, 365, 48, 2);

  // 4c. Giant Bleached Leviathan Ribcage Fossil in the Eastern Desert (x=786, y=246)
  g.fillStyle = '#5e4933';
  g.fillRect(774, 250, 32, 4);
  for (let r = 0; r < 5; r++) {
    const rx = 776 + r * 6;
    g.fillStyle = '#c9bda3';
    g.fillRect(rx, 236 - (r % 2) * 2, 3, 14);
    g.fillStyle = '#efe6cf';
    g.fillRect(rx, 236 - (r % 2) * 2, 2, 6);
  }
  // Skull
  g.fillStyle = '#dfd4b8';
  g.fillRect(764, 240, 10, 10);
  g.fillStyle = '#2e2217';
  g.fillRect(766, 243, 3, 3);

  // 4d. Desert Oasis Palms (x=640, y=322)
  g.fillStyle = '#1f5e78';
  g.fillRect(632, 320, 16, 8);
  g.fillStyle = '#4aa6c4';
  g.fillRect(635, 322, 10, 4);

  // 4e. Sunken Highway Broken Pier (x=472, y=428)
  g.fillStyle = '#243033';
  g.fillRect(466, 424, 22, 6);
  g.fillStyle = '#45595e';
  g.fillRect(468, 424, 18, 2);

  // 4f. Sacred Grove Twin Waterfalls (pouring into river around x=578, y=156)
  for (const wx of [574, 588]) {
    g.fillStyle = '#2a6f94';
    g.fillRect(wx, 148, 5, 16);
    g.fillStyle = '#7cd7f5';
    g.fillRect(wx + 1, 148, 3, 15);
    g.fillStyle = '#d9f7ff';
    g.fillRect(wx - 1, 162, 7, 3);
  }

  // 5. Dense pixel tree clusters (Sacred Grove, West Coast, Ashura dead pines)
  const drawTree = (tx: number, ty: number, cLight: string, cDark: string) => {
    g.fillStyle = '#1b120c';
    g.fillRect(tx, ty + 2, 2, 3);
    g.fillStyle = cDark;
    g.fillRect(tx - 3, ty, 7, 3);
    g.fillStyle = cLight;
    g.fillRect(tx - 2, ty - 2, 5, 3);
    g.fillRect(tx - 1, ty - 3, 3, 1);
  };
  for (let i = 0; i < 42; i++) {
    const gx = 528 + Math.round(hash2D(i, 11) * 168);
    const gy = 86 + Math.round(hash2D(i, 23) * 98);
    if (landMask[gy * W + gx] && Math.hypot(gx - 585, gy - 138) > 16) {
      drawTree(gx, gy, i % 3 === 0 ? '#6effcd' : '#43c991', '#1a6648');
    }
  }
  for (let i = 0; i < 24; i++) {
    const wx = 112 + Math.round(hash2D(i, 37) * 116);
    const wy = 278 + Math.round(hash2D(i, 49) * 108);
    if (landMask[wy * W + wx] && Math.hypot(wx - 168, wy - 336) > 18) {
      drawTree(wx, wy, '#64a36b', '#2b5237');
    }
  }

  // 6. Ornate Cartographic Compass Rose in bottom-west ocean (x=76, y=476)
  const cx = 76;
  const cy = 476;
  g.fillStyle = '#122038';
  g.fillRect(cx - 22, cy - 1, 45, 3);
  g.fillRect(cx - 1, cy - 22, 3, 45);
  g.fillStyle = '#5373a3';
  g.fillRect(cx - 19, cy, 39, 1);
  g.fillRect(cx, cy - 19, 1, 39);
  g.fillStyle = '#e8b84b';
  g.fillRect(cx - 2, cy - 22, 5, 7);
  g.fillRect(cx - 2, cy - 2, 5, 5);
  for (let d = 5; d <= 12; d++) {
    g.fillStyle = d % 2 === 0 ? '#4d6c96' : '#2a4163';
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
    // Shrouded stone obelisk under mist
    ctx.fillStyle = '#111622';
    ctx.fillRect(x - 10, y - 10, 20, 14);
    ctx.fillStyle = '#232b40';
    ctx.fillRect(x - 8, y - 8, 16, 10);
    ctx.fillStyle = '#4c5775';
    ctx.fillRect(x - 3, y - 6, 6, 6);
    return;
  }

  if (selected) {
    const r = 19 + (Math.floor(now / 260) % 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - r, y - r + 2, r * 2, r * 2 - 4);
    // Corner ticks
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - r - 1, y - r + 1, 3, 2);
    ctx.fillRect(x + r - 2, y - r + 1, 3, 2);
    ctx.fillRect(x - r - 1, y + r - 3, 3, 2);
    ctx.fillRect(x + r - 2, y + r - 3, 3, 2);
  }

  switch (nodeIndex) {
    case 0: {
      // 討伐団の前線砦: Twin-tower stone bastion + golden war banner + twin campfires
      ctx.fillStyle = '#141822';
      ctx.fillRect(x - 16, y - 15, 32, 18);
      ctx.fillStyle = '#4c5970';
      ctx.fillRect(x - 14, y - 13, 28, 15);
      ctx.fillStyle = '#6f809e';
      ctx.fillRect(x - 16, y - 18, 6, 5);
      ctx.fillRect(x - 4, y - 18, 8, 5);
      ctx.fillRect(x + 10, y - 18, 6, 5);
      ctx.fillStyle = '#22150d';
      ctx.fillRect(x - 4, y - 7, 8, 9);
      // Flagpole + waving banner
      ctx.fillStyle = '#d4a23c';
      ctx.fillRect(x - 1, y - 27, 2, 10);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(x + 1, y - 27, 8 + (pulse > 0 ? 2 : 0), 5);
      // Flickering braziers
      ctx.fillStyle = '#ff8822';
      ctx.fillRect(x - 19, y - 3, 4, 4);
      ctx.fillRect(x + 15, y - 3, 4, 4);
      ctx.fillStyle = '#fff3aa';
      ctx.fillRect(x - 18, y - 4 - (pulse > 0 ? 1 : 0), 2, 2);
      ctx.fillRect(x + 16, y - 4 - (pulse < 0 ? 1 : 0), 2, 2);
      break;
    }
    case 1: {
      // 古代遺跡: Colosseum arches + obsidian monoliths + cyan rune altar
      ctx.fillStyle = '#111724';
      ctx.fillRect(x - 15, y - 18, 9, 20);
      ctx.fillRect(x + 6, y - 16, 9, 18);
      ctx.fillRect(x - 6, y - 9, 12, 11);
      ctx.fillStyle = '#334466';
      ctx.fillRect(x - 14, y - 17, 7, 18);
      ctx.fillRect(x + 7, y - 15, 7, 16);
      ctx.fillStyle = '#495f8a';
      ctx.fillRect(x - 5, y - 8, 10, 8);
      ctx.fillStyle = cleared ? '#ffe066' : '#44bbff';
      ctx.fillRect(x - 12, y - 13, 3, 8);
      ctx.fillRect(x + 9, y - 11, 3, 6);
      ctx.fillRect(x - 3, y - 3, 6, 3);
      break;
    }
    case 2: {
      // 水没の廃都: Flooded rusted skyscrapers + broken overpass + glowing emerald ooze
      ctx.fillStyle = '#121d21';
      ctx.fillRect(x - 15, y - 17, 10, 19);
      ctx.fillRect(x + 3, y - 22, 10, 24);
      ctx.fillStyle = '#2d474d';
      ctx.fillRect(x - 14, y - 16, 8, 17);
      ctx.fillRect(x + 4, y - 21, 8, 22);
      // Window grid
      ctx.fillStyle = '#16272b';
      ctx.fillRect(x + 6, y - 18, 2, 2);
      ctx.fillRect(x + 9, y - 18, 2, 2);
      ctx.fillRect(x + 6, y - 13, 2, 2);
      ctx.fillRect(x + 9, y - 13, 2, 2);
      // Slime pool glow
      ctx.fillStyle = '#2cd996';
      ctx.fillRect(x - 10, y - 3, 20, 4);
      if (pulse > 0) {
        ctx.fillStyle = '#a3ffe0';
        ctx.fillRect(x - 4, y - 5, 5, 2);
      }
      break;
    }
    case 3: {
      // 灼熱砂漠: Grand stepped sandstone ziggurat + magma fissure vent
      ctx.fillStyle = '#5c3114';
      ctx.fillRect(x - 16, y - 5, 32, 7);
      ctx.fillStyle = '#8f5220';
      ctx.fillRect(x - 12, y - 11, 24, 6);
      ctx.fillStyle = '#c98033';
      ctx.fillRect(x - 8, y - 17, 16, 6);
      ctx.fillStyle = '#f2b14b';
      ctx.fillRect(x - 4, y - 22, 8, 5);
      ctx.fillStyle = cleared ? '#ffe066' : '#ff5522';
      ctx.fillRect(x - 2, y - 11, 4, 7);
      ctx.fillStyle = '#fff0a8';
      ctx.fillRect(x - 1, y - 20, 2, 2);
      break;
    }
    case 4: {
      // 聖域の森: Towering World Tree + luminous emerald canopy + spirit shrine core
      ctx.fillStyle = '#2e1e19';
      ctx.fillRect(x - 5, y - 9, 10, 12);
      ctx.fillRect(x - 9, y - 1, 18, 4);
      ctx.fillStyle = '#19573e';
      ctx.fillRect(x - 16, y - 20, 32, 12);
      ctx.fillStyle = '#2f996b';
      ctx.fillRect(x - 12, y - 25, 24, 11);
      ctx.fillStyle = '#52d99b';
      ctx.fillRect(x - 7, y - 28, 14, 6);
      ctx.fillStyle = '#9effdf';
      ctx.fillRect(x - 3, y - 20 + (pulse > 0 ? -1 : 0), 6, 6);
      break;
    }
    case 5: {
      // 修羅の霊峰: Horned obsidian citadel + demon torii + purple spirit flames
      ctx.fillStyle = '#180f24';
      ctx.fillRect(x - 15, y - 19, 30, 21);
      ctx.fillStyle = '#3a1d54';
      ctx.fillRect(x - 13, y - 17, 26, 17);
      ctx.fillStyle = '#5e2987';
      ctx.fillRect(x - 17, y - 22, 34, 4);
      ctx.fillStyle = '#d45eff';
      ctx.fillRect(x - 18, y - 26, 4, 5);
      ctx.fillRect(x + 14, y - 26, 4, 5);
      ctx.fillStyle = '#ff44cc';
      ctx.fillRect(x - 3, y - 12, 6, 9);
      ctx.fillStyle = '#ffd6ff';
      ctx.fillRect(x - 1, y - 10 + (pulse > 0 ? -1 : 0), 2, 4);
      break;
    }
  }

  if (cleared) {
    ctx.fillStyle = '#ffe055';
    ctx.fillRect(x - 2, y - 31, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 30, 2, 2);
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
  walker: MapWalkerState,
  unlockAnim: RouteUnlockAnim | null,
  records: Record<string, BossRecord>,
  hoveredNode: number | null,
  now: number
) {
  if (!mapTerrainCache) buildContinentTerrainCache();

  const cx = Math.round(camX);
  const cy = Math.round(camY);

  ctx.save();
  ctx.translate(-cx, -cy);

  ctx.drawImage(mapTerrainCache!, 0, 0);

  // Subtle animated sea wave glints across visible ocean regions
  const waveTick = Math.floor(now / 260);
  for (let i = 0; i < 60; i++) {
    const wx = ((i * 89 + ((waveTick + i) % 3) * 5) % (MAP_W - 24)) + 12;
    const wy = ((i * 53) % (MAP_H - 24)) + 12;
    if (wx < cx - 10 || wx > cx + Const.PW + 10 || wy < cy - 10 || wy > cy + Const.PH + 10) continue;
    // Ocean fringes (outer borders + southern bay)
    if (wx < 56 || wx > 905 || wy < 38 || wy > 476 || (wx > 455 && wx < 525 && wy > 420)) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 165, 215, 0.36)' : 'rgba(145, 215, 255, 0.28)';
      ctx.fillRect(Math.round(wx), Math.round(wy), 4, 1);
    }
  }

  // Animated waterfall shimmer in Sacred Grove
  const wfShift = Math.floor(now / 120) % 4;
  for (const wx of [574, 588]) {
    ctx.fillStyle = '#d9f7ff';
    ctx.fillRect(wx + 1, 149 + wfShift * 3, 3, 2);
  }

  // Draw winding cobblestone & timber roads (0..4)
  for (let r = 0; r < ROUTE_SEGMENTS.length; r++) {
    const pts = ROUTE_SEGMENTS[r];
    const targetNode = r + 1;
    const isAnimatingThis = unlockAnim && unlockAnim.routeIndex === r;
    const isUnlocked = targetNode <= unlockedMaxNode && !isAnimatingThis;

    if (!isUnlocked && !isAnimatingThis) {
      const steps = 22;
      for (let s = 1; s < steps; s += 2) {
        const pt = samplePolyline(pts, s / steps);
        ctx.fillStyle = 'rgba(18, 24, 38, 0.58)';
        ctx.fillRect(Math.round(pt.x) - 1, Math.round(pt.y) - 1, 3, 3);
      }
      continue;
    }

    const revealFrac = isAnimatingThis ? unlockAnim!.progress : 1;
    const steps = 68;
    const maxStep = Math.floor(steps * revealFrac);
    for (let s = 0; s <= maxStep; s++) {
      const pt = samplePolyline(pts, s / steps);
      const px = Math.round(pt.x);
      const py = Math.round(pt.y);
      ctx.fillStyle = '#15120e';
      ctx.fillRect(px - 2, py - 2, 5, 5);
      ctx.fillStyle = s % 3 === 0 ? '#dec288' : '#9e8457';
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }

    if (isAnimatingThis && revealFrac < 1) {
      const tip = samplePolyline(pts, revealFrac);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(Math.round(tip.x) - 3, Math.round(tip.y) - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(tip.x) - 1, Math.round(tip.y) - 1, 2, 2);
    }
  }

  // Swirling dark pixel mist over locked regions
  for (let n = 0; n < CONTINENT_NODES.length; n++) {
    const isUnlockingTarget = unlockAnim && unlockAnim.targetNode === n && unlockAnim.progress < 0.95;
    if (n > unlockedMaxNode || isUnlockingTarget) {
      const node = CONTINENT_NODES[n];
      const fogAlpha = isUnlockingTarget ? Math.max(0, 1 - unlockAnim!.progress) : 1;
      ctx.save();
      ctx.globalAlpha = fogAlpha * 0.74;
      for (let c = 0; c < 8; c++) {
        const ox = Math.sin(now * 0.0007 + c * 1.4 + n) * 14 + (c - 3.5) * 12;
        const oy = Math.cos(now * 0.0006 + c * 1.8) * 6 + ((c % 2) - 0.5) * 14;
        ctx.fillStyle = c % 2 === 0 ? '#0b0f1b' : '#131a2c';
        ctx.fillRect(Math.round(node.x + ox - 14), Math.round(node.y + oy - 8), 28, 16);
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

  // Unlock arrival shockwave
  if (unlockAnim && unlockAnim.completedBurstTimer > 0) {
    const t = 1 - unlockAnim.completedBurstTimer / 28;
    const tgt = CONTINENT_NODES[unlockAnim.targetNode];
    const r = Math.round(8 + t * 30);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = MAP_NODE_DOSSIERS[unlockAnim.targetNode].accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tgt.x, tgt.y - 4, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Dust particles
  for (const p of mapDust) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.col;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    ctx.restore();
  }

  // Walking player sprite
  const ps = PixelArt.playerSprites;
  if (ps) {
    const spr = walker.isMoving ? (Math.floor(walker.walkCycle) % 2 === 0 ? ps.run1 : ps.run2) : ps.idle;
    const px = Math.round(walker.x);
    const bob = walker.isMoving ? (Math.floor(walker.walkCycle) % 2 === 0 ? -1 : 0) : Math.sin(now * 0.005) > 0.3 ? -1 : 0;
    const py = Math.round(walker.y + bob);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.fillRect(px - 6, Math.round(walker.y) + 1, 12, 3);

    ctx.save();
    ctx.translate(px, py - spr.height + 2);
    ctx.scale(walker.facing, 1);
    ctx.drawImage(spr, -Math.floor(spr.width / 2), 0);
    ctx.restore();
  }

  // High-altitude drifting pixel clouds + ground shadows
  for (const cl of mapClouds) {
    const clX = Math.round(cl.x);
    const clY = Math.round(cl.y);
    ctx.fillStyle = 'rgba(4, 6, 12, 0.24)';
    ctx.fillRect(clX + 6, clY + 12, cl.w - 4, cl.h - 4);
    ctx.fillStyle = 'rgba(180, 205, 235, 0.14)';
    ctx.fillRect(clX, clY, cl.w, cl.h);
    ctx.fillRect(clX + 8, clY - 4, cl.w - 16, 4);
  }

  ctx.restore();
}
