import { EQUIPMENT_MAP } from './equipmentData';
import { AccessoryVisualStyle, EquipmentSlot, PlayerWeaponVisualPalette } from './types';

export type PlayerPoseKey = 'idle' | 'run1' | 'run2' | 'jump' | 'attack' | 'parry' | 'plunge';

export interface PlayerSpriteSet {
  idle: HTMLCanvasElement;
  run1: HTMLCanvasElement;
  run2: HTMLCanvasElement;
  jump: HTMLCanvasElement;
  attack: HTMLCanvasElement;
  parry: HTMLCanvasElement;
  plunge: HTMLCanvasElement;
  anchorX: number;
  anchorY: number;
}

const BASE_ANCHOR_X = 12;
const BASE_ANCHOR_Y = 23;
const SPRITE_W = 38;
const SPRITE_H = 26;
const ANCHOR_X = 17;
const ANCHOR_Y = 25; // +2px top headroom for jump/plunge horn & crown outlines; feet stay anchored to ground_y

const OUTLINE_HEX = '#090a12';
const SAND_OUTLINE_HEX = '#0b0c10';

const SKIN_DARK = '#c48660';
const SKIN_MID = '#ebbb92';
const SKIN_LIGHT = '#f9d7b6';

const HAIR_DARK = '#1f1d2e';
const HAIR_MID = '#37324c';

const UNDER_DARK = '#c4d0e4';
const UNDER_LIGHT = '#f4f8ff';

interface PoseRig {
  headX: number;
  headY: number;
  torsoX: number;
  torsoY: number;
  frontLeg: [number, number, number, number]; // hipX, hipY, footX, footY
  backLeg: [number, number, number, number];
  frontArm: [number, number, number, number];
  backArm: [number, number, number, number];
  sword: {
    x: number;
    y: number;
    dir: 'REST_BACK' | 'REST_SIDE' | 'RUN' | 'JUMP' | 'SLASH' | 'PARRY' | 'PLUNGE';
  };
}

const POSE_RIGS: Record<PlayerPoseKey, PoseRig> = {
  idle: {
    headX: 12,
    headY: 7,
    torsoX: 12,
    torsoY: 13,
    backLeg: [10, 16, 9, 21],
    frontLeg: [13, 16, 14, 21],
    backArm: [9, 12, 8, 15],
    frontArm: [14, 12, 16, 15],
    sword: { x: 16, y: 14, dir: 'REST_SIDE' },
  },
  run1: {
    headX: 13,
    headY: 7,
    torsoX: 12,
    torsoY: 13,
    backLeg: [10, 16, 7, 20],
    frontLeg: [13, 16, 16, 21],
    backArm: [9, 12, 7, 14],
    frontArm: [14, 12, 16, 14],
    sword: { x: 15, y: 14, dir: 'RUN' },
  },
  run2: {
    headX: 13,
    headY: 8,
    torsoX: 12,
    torsoY: 13,
    backLeg: [10, 16, 11, 21],
    frontLeg: [13, 16, 14, 20],
    backArm: [9, 12, 8, 15],
    frontArm: [14, 12, 15, 15],
    sword: { x: 15, y: 14, dir: 'REST_BACK' },
  },
  jump: {
    headX: 12,
    headY: 6,
    torsoX: 12,
    torsoY: 12,
    backLeg: [10, 15, 8, 19],
    frontLeg: [13, 15, 15, 19],
    backArm: [9, 11, 7, 13],
    frontArm: [14, 11, 16, 12],
    sword: { x: 16, y: 12, dir: 'JUMP' },
  },
  attack: {
    headX: 13,
    headY: 7,
    torsoX: 12,
    torsoY: 13,
    backLeg: [9, 16, 7, 21],
    frontLeg: [14, 16, 17, 21],
    backArm: [9, 12, 7, 14],
    frontArm: [15, 12, 17, 12],
    sword: { x: 17, y: 12, dir: 'SLASH' },
  },
  parry: {
    headX: 12,
    headY: 7,
    torsoX: 12,
    torsoY: 13,
    backLeg: [10, 16, 8, 21],
    frontLeg: [14, 16, 16, 21],
    backArm: [10, 12, 12, 13],
    frontArm: [14, 12, 17, 13],
    sword: { x: 17, y: 13, dir: 'PARRY' },
  },
  plunge: {
    headX: 12,
    headY: 6,
    torsoX: 12,
    torsoY: 12,
    backLeg: [10, 15, 10, 18],
    frontLeg: [13, 15, 14, 18],
    backArm: [10, 11, 11, 14],
    frontArm: [14, 11, 13, 14],
    sword: { x: 12, y: 15, dir: 'PLUNGE' },
  },
};

function px(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// Exact palette transcribed from the user's reference knight pixel art
const VOLC_PAL: Record<string, string> = {
  k: '#090a12', // crisp black outline & internal part divider
  '1': '#21263c', // darkest armor slate
  '2': '#38415e', // mid armor slate
  '3': '#556589', // light armor slate highlight
  '4': '#455377', // sword blade steel
  B: '#7a92c0', // sword silver-steel bevel edge
  s: '#b8d2f2', // sword pale ice-blue bevel highlight
  W: '#ffffff', // sword pure white tip specular
  C: '#4cd5ff', // glowing cyan
  E: '#d4fafe', // hot white-cyan center glow
  G: '#cc9436', // antique gold
  Y: '#fbd75d', // bright gold highlight
  p: '#272952', // cloak deep midnight indigo
  P: '#444782', // cloak indigo highlight
};

// Exact 8-color palette sampled directly from the attached reference image (image_b56f4d76__1___1__cda06a8b.jpg)
const SAND_PAL: Record<string, string> = {
  k: '#0b0c10', // crisp black outline & divider
  d: '#442723', // deep dark umber shadow
  m: '#6d4235', // rich mahogany midtone
  h: '#a3714f', // warm bronze-ochre highlight
  b: '#c4ac88', // bone ivory shadow
  w: '#f4e7c5', // bright sunlit bone ivory
  o: '#fe6521', // fiery orange glow
  y: '#feb532', // bright golden amber glow
};

function plotMap(
  g: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  rows: string[],
  pal: Record<string, string> = VOLC_PAL
) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(Math.round(ox + c), Math.round(oy + r), 1, 1);
    }
  }
}

// 1:1 pixel extraction from attached reference image (34x23 grid, 0 mismatches on reassembly)
// Placement on 36x24 sprite (anchorX=17, anchorY=23): head@(11,0), body@(10,8), legs@(13,16), sword@(23,2), tail@(1,15)
const SAND_HEAD_MAP = [
  '.k.......k.',
  'kwk.kkkk.wk',
  'kbwkdmmhkbk',
  '.kbmmdmmhk.',
  '..kdmmdmdk.',
  '..kdmoymok.',
  '..kddmmkhk.',
  '.kkkddmkmkk',
];

const SAND_BODY_MAP = [
  '.kwhdkkmkddmk.',
  'kdmhhkddddkmmk',
  'khhdkmhhohhdkh',
  '.kddkmhoyomkk.',
  'khdkddddodddk.',
  'kmhkddmhmhkdm.',
  'kmdmkddmhdkdk.',
  '.kmmkkmddmkkdd',
  'kmkk..........',
];

const SAND_BODY_NO_ARMS_MAP = [
  '.....kkmkdd...',
  '.....kddddk...',
  '....kmhhohhd..',
  '....kmhoyomk..',
  '....kddddoddk.',
  '....kddmhmhk..',
  '....kddmhdk...',
  '....kkmddmk...',
  '..............',
];

const SAND_LEGS_MAP = [
  '.kdkmhkkmkk',
  '.kddkkdkk..',
  '.khwkkmwk..',
  'kmmhkdmhk..',
  'kmddkdmdk..',
  'kdmhkddmhk.',
  'kkkkkkkkkk.',
];

const SAND_TAIL_MAP = [
  'kkkk.........',
  'kwwwk........',
  '.kwbhk..kkmdd',
  '..kbmdkkhmddb',
  '...kmmhmmdbb.',
  '..kbmdddbbbk.',
  '.kwbdkkkkkk..',
  'kkkkk........',
];

const SAND_SWORD_MAP = [
  '.........k.',
  '........kwk',
  '.......khwk',
  '......khmwk',
  '.....khmhwk',
  '....khmhwk.',
  '...khmhwk..',
  '..khmhwk...',
  '.khmhwk....',
  'dmdhwk.....',
  'kydbk......',
  'kdmk.......',
  'mkkmk......',
  '.k.k.......',
];

export interface BodyVisualAnchors {
  /** Collar band style drawn on top of torso/neck seam for trav_cloak */
  collarStyle: 'standard' | 'thin';
  /** Collar rectangle relative to rig.torsoX, rig.torsoY */
  neckCollar: [number, number, number, number];
  /** Scarf ribbon tail root relative to footX, footY (facing right) */
  scarfTailRoot: [number, number];
  /** Right-hand grip anchor for REST_SIDE weapons relative to rig.torsoX, rig.torsoY */
  weaponHandIdle: [number, number];
  /** Horizontal offset applied to back-mounted tail relative to footX (facing right) */
  backTailOffsetX: number;
  /** Whether torso draws its own arms during idle pose */
  hasCustomIdleArms: boolean;
  /** Collar top Y relative to rig.torsoY (used to align taller/shorter helmets without neck gaps) */
  collarTopRelY: number;
  /** Whether torso already includes a high collar/black neck divider needing thin scarf drawn after head */
  usesHighCollar: boolean;
  /** Preferred outline color when this torso is worn */
  outlineHex: string;
}

const DEFAULT_BODY_ANCHORS: BodyVisualAnchors = {
  collarStyle: 'standard',
  neckCollar: [-4, -3, 7, 2],
  scarfTailRoot: [-4, -13],
  weaponHandIdle: [4, 1],
  backTailOffsetX: 1,
  hasCustomIdleArms: false,
  collarTopRelY: -3,
  usesHighCollar: false,
  outlineHex: OUTLINE_HEX,
};

const BODY_VISUAL_ANCHORS: Record<string, BodyVisualAnchors> = {
  trav_body: {
    ...DEFAULT_BODY_ANCHORS,
  },
  slime_body: {
    ...DEFAULT_BODY_ANCHORS,
  },
  volc_body: {
    collarStyle: 'thin',
    neckCollar: [-2, -5, 5, 1],
    scarfTailRoot: [-5, -15],
    weaponHandIdle: [4, 1],
    backTailOffsetX: 0,
    hasCustomIdleArms: true,
    collarTopRelY: -5,
    usesHighCollar: true,
    outlineHex: OUTLINE_HEX,
  },
  sand_body: {
    collarStyle: 'thin',
    neckCollar: [-2, -5, 5, 1],
    scarfTailRoot: [-5, -15],
    weaponHandIdle: [5, 1],
    backTailOffsetX: 0,
    hasCustomIdleArms: true,
    collarTopRelY: -5,
    usesHighCollar: true,
    outlineHex: SAND_OUTLINE_HEX,
  },
};

export function getBodyVisualAnchors(bodyId: string | null | undefined): BodyVisualAnchors {
  if (!bodyId) return DEFAULT_BODY_ANCHORS;
  return BODY_VISUAL_ANCHORS[bodyId] ?? DEFAULT_BODY_ANCHORS;
}

function getHeadAttachOffsetY(headId: string | null, bodyId: string | null): number {
  const anchors = getBodyVisualAnchors(bodyId);
  // Keep every helm resting flush on the torso's collar seam (no floating gap on light torsos)
  if (!anchors.usesHighCollar) {
    if (headId === 'sand_head') return 2; // SAND_HEAD chin divider sits at headY; shift down to meet collar at torsoY-3 (y=10)
    if (headId === 'volc_head') return 1; // VOLC_HEAD chin divider sits at headY+1; shift down to meet collar at torsoY-3 (y=10)
  }
  return 0;
}

function shiftRig(rig: PoseRig, dx: number, dy = 0): PoseRig {
  if (dx === 0 && dy === 0) return rig;
  return {
    headX: rig.headX + dx,
    headY: rig.headY + dy,
    torsoX: rig.torsoX + dx,
    torsoY: rig.torsoY + dy,
    frontLeg: [rig.frontLeg[0] + dx, rig.frontLeg[1] + dy, rig.frontLeg[2] + dx, rig.frontLeg[3] + dy],
    backLeg: [rig.backLeg[0] + dx, rig.backLeg[1] + dy, rig.backLeg[2] + dx, rig.backLeg[3] + dy],
    frontArm: [rig.frontArm[0] + dx, rig.frontArm[1] + dy, rig.frontArm[2] + dx, rig.frontArm[3] + dy],
    backArm: [rig.backArm[0] + dx, rig.backArm[1] + dy, rig.backArm[2] + dx, rig.backArm[3] + dy],
    sword: { ...rig.sword, x: rig.sword.x + dx, y: rig.sword.y + dy },
  };
}

const VOLC_HEAD_MAP = [
  '............', // 0  (applyCrispOutline adds 1px outline above horn tips)
  '.G.......G..', // 1  gold horn tips
  '.22.k.GY.2..', // 2  horn bases + gold crown peak
  '..12GGGYG...', // 3  gold brow band (shifted right)
  '...k22232...', // 4  3/4 right-facing helm top
  '...k2CEEC...', // 5  3/4 right-facing horizontal cyan visor
  '...k22232...', // 6  helm jaw
  '...k12231...', // 7  chin
  '....kkkkk...', // 8  crisp black neck/chin divider
];

const VOLC_BODY_MAP = [
  '..Y3Gkkkkk2Y.', // 8  wide near pauldron + black neck bar + narrow far pauldron
  '.1232k2232121', // 9  black vertical shoulder/chest divider
  '.GGGYk2GY2kG.', // 10 gold near pauldron rim + chest core top + far rim
  '..11k2GCEYk..', // 11 black under-pauldron line + chest core mid
  '..1k12GCCY1..', // 12 near left arm w/ black crease + chest core lower
  '..1k122GY2k..', // 13 near left arm + core bottom gold rim + right black edge
  '..23k12232k2.', // 14 near gauntleted fist + waist + far right arm
  '..22k21112k22', // 15 near arm bottom + waist shadow + far right arm
  '..kkkk223kG..', // 16 crisp black waist-to-leg divider
];

const VOLC_BODY_NO_ARMS_MAP = [
  '..Y3Gkkkkk2Y.', // 8
  '.1232k2232121', // 9
  '.GGGYk2GY2kG.', // 10
  '.....2GCEYk..', // 11
  '.....2GCCY1..', // 12
  '.....22GY2k..', // 13
  '.....12232k..', // 14
  '.....21112k..', // 15
  '.....k223kG..', // 16
];

const VOLC_LEGS_MAP = [
  '..11kk1...', // 17 black hip seam meets waist divider
  '..2Ckk2C..', // 18 legs w/ cyan knee dots + crisp black leg gap
  '.222kk22..', // 19 upper shin + crisp black leg gap
  '.233kk233.', // 20 lower shin highlight + crisp black leg gap
  '.GGYkkGGY.', // 21 gold boot toes/soles + crisp black leg gap
];

function pxAlpha(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha: number
) {
  const prev = g.globalAlpha;
  g.globalAlpha = prev * alpha;
  px(g, x, y, w, h, color);
  g.globalAlpha = prev;
}

// Volcanos Colossal Greatsword (drawn via helper in drawWeapon for clean symmetry & blade notches)

const ABYSS_CLOAK_MAP = [
  '..kPPk..', // 12
  '..kPpk..', // 13
  '..kPpk..', // 14
  '.kPppk..', // 15
  '.kPpppk.', // 16
  'kPpppppk', // 17
  'kYGGpppk', // 18 crisp gold bottom hem
  '.kkkGGk.', // 19 gold corner fold + black bottom outline
];

function drawLimb(
  g: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  color: string
) {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  g.fillStyle = color;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x1 + (x2 - x1) * t);
    const y = Math.round(y1 + (y2 - y1) * t);
    g.fillRect(x, y, thickness, thickness);
  }
}

function drawHead(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  headId: string | null,
  bodyId: string | null = null
) {
  const headYOff = getHeadAttachOffsetY(headId, bodyId);
  const hx = rig.headX - 3;
  const hy = rig.headY + headYOff - 3;

  if (headId === 'trav_head') {
    // Slate-blue hood with shadowed face & bright cyan eye glint
    px(g, hx, hy - 1, 6, 1, '#6f96cf');
    px(g, hx - 1, hy, 7, 5, '#3f5c8a');
    px(g, hx - 1, hy, 2, 5, '#23334f');
    px(g, hx + 1, hy - 1, 4, 2, '#6f96cf');
    // Hood peak tail behind head
    px(g, hx - 2, hy + 1, 2, 3, '#23334f');
    // Shadowed inner opening + eyes
    px(g, hx + 2, hy + 2, 4, 3, '#141a2b');
    px(g, hx + 4, hy + 3, 2, 1, '#66ffff');
    px(g, hx + 5, hy + 3, 1, 1, '#e8ffff');
    // Lower rim collar
    px(g, hx, hy + 5, 6, 1, '#23334f');
  } else if (headId === 'volc_head') {
    // 1:1 transcription from reference image: 3/4 right-facing helm, horizontal cyan visor, gold crown peak, diagonal gold-tipped horns, crisp black neck divider
    plotMap(g, rig.headX - 6, rig.headY + headYOff - 7, VOLC_HEAD_MAP);
  } else if (headId === 'sand_head') {
    // 1:1 reference extraction: curved bone horns, mahogany dome, both glowing orange-amber eyes, vertical black slit
    plotMap(g, rig.headX - 6, rig.headY + headYOff - 7, SAND_HEAD_MAP, SAND_PAL);
  } else if (headId === 'slime_head') {
    // 1. Opaque bare head (hair, warm skin, dark eye) shows cleanly through translucent full-coverage slime dome
    px(g, hx, hy, 6, 5, SKIN_MID);
    px(g, hx + 4, hy + 1, 2, 3, SKIN_LIGHT);
    px(g, hx, hy + 4, 5, 1, SKIN_DARK);
    px(g, hx - 1, hy - 1, 7, 2, HAIR_MID);
    px(g, hx - 1, hy, 2, 4, HAIR_DARK);
    px(g, hx + 1, hy - 1, 3, 1, '#4d4766');
    px(g, hx + 5, hy, 1, 1, HAIR_DARK);
    px(g, hx + 4, hy + 2, 1, 1, '#101420');
    px(g, hx + 5, hy + 2, 1, 1, '#1f283b');

    // 2. Full-coverage smooth rounded translucent crystal-aqua slime dome & cute top droplet
    pxAlpha(g, hx + 1, hy - 3, 2, 1, '#28b8ac', 0.78);
    pxAlpha(g, hx + 2, hy - 3, 1, 1, '#e6ffff', 0.94);
    pxAlpha(g, hx - 1, hy - 2, 7, 1, '#28b8ac', 0.74);
    pxAlpha(g, hx - 2, hy - 1, 9, 2, '#28b8ac', 0.62);
    // Thicker jelly rim around back/sides + trailing drop
    pxAlpha(g, hx - 2, hy + 1, 2, 4, '#1a7d79', 0.64);
    pxAlpha(g, hx - 2, hy + 4, 2, 2, '#28b8ac', 0.68);
    pxAlpha(g, hx + 5, hy + 1, 2, 4, '#28b8ac', 0.52);
    // Clear translucent veil across face so hair, skin & eye show cleanly through aqua jelly
    pxAlpha(g, hx, hy + 1, 5, 4, '#4fe0d2', 0.34);
    // Glossy crown sheen & tiny specular bubble
    pxAlpha(g, hx, hy - 2, 3, 1, '#e6ffff', 0.9);
    pxAlpha(g, hx - 1, hy - 1, 1, 2, '#e6ffff', 0.88);
    pxAlpha(g, hx + 4, hy - 1, 1, 1, '#8cfaf0', 0.86);
    pxAlpha(g, hx, hy + 3, 1, 1, '#8cfaf0', 0.72);
    // Subtle dark chin seam separating head cleanly from torso
    pxAlpha(g, hx - 1, hy + 5, 7, 1, '#090a12', 0.75);
  } else {
    // Bare head: dark tousled hair + warm skin face
    px(g, hx, hy, 6, 5, SKIN_MID);
    px(g, hx + 4, hy + 1, 2, 3, SKIN_LIGHT);
    px(g, hx, hy + 4, 5, 1, SKIN_DARK);
    // Hair cap & back tuft
    px(g, hx - 1, hy - 1, 7, 2, HAIR_MID);
    px(g, hx - 1, hy, 2, 4, HAIR_DARK);
    px(g, hx + 1, hy - 1, 3, 1, '#4d4766');
    px(g, hx + 5, hy, 1, 1, HAIR_DARK);
    // Crisp eye pixel
    px(g, hx + 4, hy + 2, 1, 1, '#101420');
    px(g, hx + 5, hy + 2, 1, 1, '#1f283b');
  }
}

function drawLegs(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  legsId: string | null,
  pose: PlayerPoseKey = 'idle',
  bodyId: string | null = null
) {
  if (legsId === 'volc_legs' && pose === 'idle') {
    // Fill crisp dark hip band when paired with lighter torsos so there is never a 1px waist gap
    if (bodyId !== 'volc_body' && bodyId !== 'sand_body') {
      px(g, rig.torsoX - 3, rig.torsoY + 3, 6, 1, '#21263c');
      px(g, rig.torsoX - 1, rig.torsoY + 3, 2, 1, '#090a12');
    }
    // 1:1 transcription from reference image: crisp black hip divider & leg gap, cyan knee dots, gold boot toes
    plotMap(g, rig.torsoX - 4, rig.torsoY + 4, VOLC_LEGS_MAP);
    return;
  }
  if (legsId === 'sand_legs' && pose === 'idle') {
    // 1:1 reference extraction: chunky greaves, ivory knee caps, crisp black gap & boots
    plotMap(g, rig.torsoX - 4, rig.torsoY + 3, SAND_LEGS_MAP, SAND_PAL);
    return;
  }

  const drawOneLeg = (leg: [number, number, number, number], isFront: boolean) => {
    const [x1, y1, x2, y2] = leg;
    if (legsId === 'trav_legs') {
      // Dark trousers + leather boot
      drawLimb(g, x1, y1, x2, y2 - 2, 2, isFront ? '#384866' : '#232c40');
      drawLimb(g, x2, y2 - 2, x2, y2, 2, isFront ? '#785838' : '#4e3a28');
      px(g, x2, y2, 3, 1, isFront ? '#9c7852' : '#5e4631');
    } else if (legsId === 'volc_legs') {
      // Dynamic pose black-separated greaves matching reference palette
      drawLimb(g, x1, y1, x2, y2 - 1, 2, isFront ? '#38415e' : '#21263c');
      px(g, x1, y1, 2, 1, '#090a12'); // hip divider
      if (isFront) {
        drawLimb(g, x1 + 1, y1 + 2, x2 + 1, y2 - 1, 1, '#556589');
      }
      const kneeX = Math.round((x1 + x2) * 0.5);
      const kneeY = Math.round((y1 + y2) * 0.5) - 1;
      px(g, kneeX + (isFront ? 1 : 0), kneeY, 1, 1, '#4cd5ff');
      px(g, x2, y2, 3, 1, isFront ? '#cc9436' : '#b8832c');
      px(g, x2 + 2, y2, 1, 1, '#fbd75d');
    } else if (legsId === 'sand_legs') {
      // Dynamic pose greaves matching exact reference image palette
      drawLimb(g, x1, y1, x2, y2 - 1, 2, isFront ? '#6d4235' : '#442723');
      px(g, x1, y1, 2, 1, '#0b0c10');
      const kneeX = Math.round((x1 + x2) * 0.5);
      const kneeY = Math.round((y1 + y2) * 0.5) - 1;
      px(g, kneeX + (isFront ? 1 : 0), kneeY, 1, 1, isFront ? '#f4e7c5' : '#c4ac88');
      px(g, x2, y2 - 1, 2, 1, isFront ? '#6d4235' : '#442723');
      px(g, x2, y2, 3, 1, isFront ? '#6d4235' : '#442723');
      px(g, x2 + 2, y2, 1, 1, isFront ? '#a3714f' : '#6d4235');
      if (isFront) {
        px(g, x2 + 1, y2, 1, 1, '#a3714f');
      }
    } else if (legsId === 'slime_legs') {
      // 1. Opaque bare skin leg underneath
      drawLimb(g, x1, y1 + 1, x2, y2, 2, isFront ? SKIN_MID : SKIN_DARK);
      px(g, x2, y2, 3, 1, isFront ? SKIN_MID : SKIN_DARK);

      // 2. Full-coverage translucent aqua-teal jelly leg wrap & glossy boots (single alpha pass, exact match to bare leg)
      const painted = new Set<number>();
      const lyStart = y1 + 1;
      const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - lyStart), 1);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const lx = Math.round(x1 + (x2 - x1) * t);
        const ly = Math.round(lyStart + (y2 - lyStart) * t);
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const key = (ly + dy) * 64 + (lx + dx);
            if (painted.has(key)) continue;
            painted.add(key);
            pxAlpha(g, lx + dx, ly + dy, 1, 1, isFront ? '#28b8ac' : '#1a7d79', isFront ? 0.54 : 0.6);
          }
        }
      }
      if (isFront) {
        const midX = Math.round((x1 + x2) * 0.5);
        const midY = Math.round((y1 + y2) * 0.5);
        pxAlpha(g, midX + 1, midY, 1, 1, '#8cfaf0', 0.85);
      }
      // Rounded translucent gel boot coating + glossy toe specular
      pxAlpha(g, x2, y2 - 1, 2, 1, isFront ? '#28b8ac' : '#1a7d79', 0.66);
      pxAlpha(g, x2, y2, 3, 1, isFront ? '#1a7d79' : '#115e5d', 0.72);
      pxAlpha(g, x2 + 1, y2 - 1, 1, 1, '#8cfaf0', isFront ? 0.9 : 0.7);
      pxAlpha(g, x2 + 2, y2, 1, 1, '#e6ffff', isFront ? 0.92 : 0.74);
    } else {
      // Bare legs (skin tone) below white briefs
      drawLimb(g, x1, y1 + 1, x2, y2, 2, isFront ? SKIN_MID : SKIN_DARK);
      px(g, x2, y2, 3, 1, isFront ? SKIN_MID : SKIN_DARK);
    }
  };

  // Back leg first
  drawOneLeg(rig.backLeg, false);
  // Bare white briefs remain subtly visible through translucent slime pelvis wrap
  if (!legsId || legsId === 'slime_legs') {
    px(g, rig.torsoX - 3, rig.torsoY + 2, 6, 3, UNDER_DARK);
    px(g, rig.torsoX - 2, rig.torsoY + 2, 5, 2, UNDER_LIGHT);
    px(g, rig.torsoX - 3, rig.torsoY + 2, 6, 1, '#dce5f4');
    if (legsId === 'slime_legs') {
      pxAlpha(g, rig.torsoX - 3, rig.torsoY + 2, 6, 3, '#28b8ac', 0.56);
      pxAlpha(g, rig.torsoX - 3, rig.torsoY + 2, 6, 1, '#115e5d', 0.52);
    }
  }
  drawOneLeg(rig.frontLeg, true);
  // Keep front waistband crisp & clean leg gap on idle
  if (!legsId || legsId === 'slime_legs') {
    px(g, rig.torsoX - 2, rig.torsoY + 2, 5, 2, UNDER_LIGHT);
    px(g, rig.torsoX, rig.torsoY + 3, 1, 1, UNDER_DARK);
    if (legsId === 'slime_legs') {
      pxAlpha(g, rig.torsoX - 2, rig.torsoY + 2, 5, 2, '#28b8ac', 0.52);
      pxAlpha(g, rig.torsoX + 1, rig.torsoY + 2, 2, 1, '#4fe0d2', 0.55);
      if (pose === 'idle') {
        px(g, rig.torsoX - 1, rig.torsoY + 4, 1, 4, '#090a12');
      }
    }
  }
}

function drawTorso(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  bodyId: string | null,
  legsId: string | null,
  pose: PlayerPoseKey = 'idle'
) {
  const tx = rig.torsoX - 3;
  const ty = rig.torsoY - 3;

  if (bodyId === 'trav_body') {
    // Slate-blue tunic + shoulder leather strap + brass belt buckle
    px(g, tx, ty, 6, 5, '#445e8c');
    px(g, tx, ty, 2, 5, '#273854');
    px(g, tx + 2, ty, 3, 2, '#7294cc');
    // Diagonal leather strap
    px(g, tx, ty, 1, 1, '#9c703e');
    px(g, tx + 1, ty + 1, 1, 1, '#9c703e');
    px(g, tx + 2, ty + 2, 1, 1, '#9c703e');
    px(g, tx + 3, ty + 3, 1, 1, '#9c703e');
    // Belt
    px(g, tx, ty + 4, 6, 1, '#5e4024');
    px(g, tx + 3, ty + 4, 2, 1, '#e8c068');
    if (!legsId) {
      // Short tunic hem peeking over bare white pants
      px(g, tx, ty + 5, 6, 1, UNDER_LIGHT);
    } else {
      px(g, tx, ty + 5, 6, 1, '#232c40');
    }
  } else if (bodyId === 'volc_body') {
    // 1:1 transcription from reference image: 3/4 right-facing chestplate, wide near pauldron, narrow far pauldron, black part dividers, gold-ringed cyan core
    plotMap(
      g,
      rig.torsoX - 7,
      rig.torsoY - 5,
      pose === 'idle' ? VOLC_BODY_MAP : VOLC_BODY_NO_ARMS_MAP
    );
  } else if (bodyId === 'sand_body') {
    // Exact transcription from reference image in Desert Eater palette: rounded pauldrons + bold cross solar core
    plotMap(
      g,
      rig.torsoX - 7,
      rig.torsoY - 5,
      pose === 'idle' ? SAND_BODY_MAP : SAND_BODY_NO_ARMS_MAP,
      SAND_PAL
    );
  } else if (bodyId === 'slime_body') {
    // 1. Opaque bare torso underneath so skin subtly shines through the full-coverage translucent slime shell
    px(g, tx, ty, 6, 5, SKIN_MID);
    px(g, tx, ty, 1, 5, SKIN_DARK);
    px(g, tx + 2, ty, 3, 2, SKIN_LIGHT);
    px(g, tx + 2, ty + 2, 2, 1, SKIN_DARK);
    px(g, tx + 1, ty + 3, 4, 1, SKIN_DARK);
    if (!legsId || legsId === 'slime_legs') {
      px(g, tx, ty + 5, 6, 1, UNDER_LIGHT);
    }

    // 2. Full-coverage smooth rounded translucent crystal-aqua slime tunic
    pxAlpha(g, tx - 1, ty, 8, 1, '#4fe0d2', 0.66);
    pxAlpha(g, tx - 1, ty + 1, 8, 4, '#28b8ac', 0.5);
    pxAlpha(g, tx - 1, ty + 1, 1, 3, '#1a7d79', 0.62);
    pxAlpha(g, tx, ty + 1, 1, 4, '#1a7d79', 0.56);
    pxAlpha(g, tx + 6, ty + 1, 1, 3, '#1a7d79', 0.58);
    // Glossy shoulder highlights
    pxAlpha(g, tx, ty, 2, 1, '#e6ffff', 0.9);
    pxAlpha(g, tx + 4, ty, 2, 1, '#8cfaf0', 0.85);
    // Soft wavy bottom hem wrapping cleanly to waist
    pxAlpha(g, tx, ty + 4, 6, 1, '#1a7d79', 0.58);
    pxAlpha(g, tx + 2, ty + 5, 1, 1, '#28b8ac', 0.6);
    if (legsId) {
      pxAlpha(g, tx, ty + 5, 6, 1, '#115e5d', 0.64);
    }
    // Crisp one-point glowing pink-magenta core gem nestled cleanly on chest
    pxAlpha(g, tx + 3, ty + 1, 2, 3, '#115e5d', 0.85);
    pxAlpha(g, tx + 2, ty + 2, 4, 1, '#115e5d', 0.85);
    px(g, tx + 3, ty + 2, 2, 1, '#e03c7c');
    px(g, tx + 3, ty + 2, 1, 1, '#ff9ec2');
    // Tiny crystal bubble glint on upper-left chest
    pxAlpha(g, tx + 1, ty + 2, 1, 1, '#e6ffff', 0.88);
  } else {
    // Bare muscular torso
    px(g, tx, ty, 6, 5, SKIN_MID);
    px(g, tx, ty, 1, 5, SKIN_DARK);
    px(g, tx + 2, ty, 3, 2, SKIN_LIGHT);
    px(g, tx + 2, ty + 2, 2, 1, SKIN_DARK);
    px(g, tx + 1, ty + 3, 4, 1, SKIN_DARK);
    // Crisp waist seam connecting to white briefs if bare legs
    if (!legsId) {
      px(g, tx, ty + 5, 6, 1, UNDER_LIGHT);
    }
  }
}

function drawArm(
  g: CanvasRenderingContext2D,
  arm: [number, number, number, number],
  bodyId: string | null,
  isFront: boolean
) {
  const [x1, y1, x2, y2] = arm;
  if (bodyId === 'slime_body') {
    // Full-coverage translucent aqua-teal slime sleeves & gloves over bare arms (single alpha pass)
    drawLimb(g, x1, y1, x2, y2, 2, isFront ? SKIN_MID : SKIN_DARK);
    px(g, x2, y2, 2, 2, isFront ? SKIN_LIGHT : SKIN_DARK);
    const painted = new Set<number>();
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ax = Math.round(x1 + (x2 - x1) * t);
      const ay = Math.round(y1 + (y2 - y1) * t);
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const key = (ay + dy) * 64 + (ax + dx);
          if (painted.has(key)) continue;
          painted.add(key);
          pxAlpha(g, ax + dx, ay + dy, 1, 1, isFront ? '#28b8ac' : '#1a7d79', isFront ? 0.54 : 0.6);
        }
      }
    }
    pxAlpha(g, x2, y2, 2, 2, isFront ? '#4fe0d2' : '#115e5d', 0.58);
    if (isFront) {
      pxAlpha(g, x1, y1, 1, 1, '#8cfaf0', 0.85);
      pxAlpha(g, x2 + 1, y2, 1, 1, '#e6ffff', 0.82);
    }
    return;
  }
  let col = isFront ? SKIN_MID : SKIN_DARK;
  let handCol = isFront ? SKIN_LIGHT : SKIN_DARK;
  if (bodyId === 'trav_body') {
    col = isFront ? '#445e8c' : '#273854';
    handCol = isFront ? '#9c7852' : '#5e4631';
  } else if (bodyId === 'volc_body') {
    col = isFront ? '#38415e' : '#21263c';
    handCol = isFront ? '#556589' : '#38415e';
  } else if (bodyId === 'sand_body') {
    col = isFront ? '#6d4235' : '#442723';
    handCol = isFront ? '#a3714f' : '#6d4235';
  }
  drawLimb(g, x1, y1, x2, y2, 2, col);
  px(g, x2, y2, 2, 2, handCol);
  if (bodyId === 'sand_body' && isFront) {
    px(g, x1, y1, 2, 1, '#f4e7c5'); // bone shoulder highlight matching reference
  }
}

function drawAccessoryOnBody(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  style: AccessoryVisualStyle,
  primary: string,
  accent: string,
  bodyId: string | null = null
) {
  if (style === 'cloak') {
    const anchors = getBodyVisualAnchors(bodyId);
    const [ox, oy, w, h] = anchors.neckCollar;
    const cx = rig.torsoX + ox;
    const cy = rig.torsoY + oy;
    if (anchors.collarStyle === 'thin') {
      // Thin 1px neck scarf tucked cleanly along the collar seam on heavy armors (never covers chest core)
      px(g, cx, cy, w, 1, primary);
      px(g, cx, cy, 2, 1, accent);
      px(g, cx + w - 2, cy, 2, 1, '#9c1430');
    } else {
      // Crisp shoulder scarf collar on light torsos/bare body
      px(g, cx, cy, w, h, primary);
      px(g, cx - 1, cy + 1, 3, h, accent);
      px(g, cx + 1, cy + 1, 4, 1, '#9c1430');
    }
  } else if (style === 'abyss_cloak') {
    // Subtle dark-navy back attachment tucked cleanly behind shoulder
    px(g, rig.torsoX - 4, rig.torsoY - 2, 1, 2, primary);
  } else if (style === 'emblem' || style === 'slime_pet') {
    // Rendered dynamically via drawFloatingRuneTablet / drawChibiSlime
  }
}

/**
 * Draws a gap-free continuous flowing pixel ribbon through the given node points.
 * Used across combat (player.ts), equipment screen, preview canvas, and continent map.
 */
export function drawScarfRibbon(
  ctx: CanvasRenderingContext2D,
  nodes: ReadonlyArray<{ x: number; y: number }>,
  primaryColor: string,
  accentColor?: string
) {
  if (nodes.length === 0) return;
  const maxIdx = Math.max(nodes.length - 1, 1);

  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const steps = Math.max(Math.abs(Math.round(b.x) - Math.round(a.x)), Math.abs(Math.round(b.y) - Math.round(a.y)), 1);
    const t0 = i / maxIdx;
    const isWide = t0 < 0.45;
    const sz = isWide ? 2 : 1;

    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const rx = Math.round(a.x + (b.x - a.x) * f);
      const ry = Math.round(a.y + (b.y - a.y) * f);
      ctx.fillStyle = primaryColor;
      ctx.fillRect(rx, ry, sz, sz);
      if (accentColor && isWide && s % 2 === 0 && i < 2) {
        ctx.fillStyle = accentColor;
        ctx.fillRect(rx, ry, 1, 1);
      }
    }
  }
}

/**
 * Shared animated scarf tail helper for static/preview screens (EquipmentScreen, PlayerPreviewCanvas, continentMap).
 * Anchors directly to the active torso's scarfTailRoot and draws a continuous unbroken ribbon.
 */
export function drawStaticScarfTail(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  facing: number,
  nowMs: number,
  bodyId: string | null | undefined,
  primaryColor: string,
  accentColor?: string,
  isMoving = false
) {
  const f = facing >= 0 ? 1 : -1;
  const [rx, ry] = getBodyVisualAnchors(bodyId).scarfTailRoot;
  const baseX = footX + rx * f;
  const baseY = footY + ry;
  const speed = isMoving ? 0.015 : 0.008;
  const amp = isMoving ? 1.8 : 1.15;
  const nodes: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    nodes.push({
      x: baseX - f * i * 1.9,
      y: baseY + Math.sin(nowMs * speed - i * 0.72) * amp * (0.25 + t * 0.9) + i * 0.35,
    });
  }
  drawScarfRibbon(ctx, nodes, primaryColor, accentColor);
}

export function drawAbyssCloakPreview(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  _nowMs: number,
  primaryColor = '#272952',
  accentColor = '#cc9436'
) {
  // 1:1 transcription from reference image: deep midnight indigo draping cape with crisp black outline & gold bottom hem
  const ox = footX - 10;
  const oy = footY - 11;
  for (let r = 0; r < ABYSS_CLOAK_MAP.length; r++) {
    const row = ABYSS_CLOAK_MAP[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      let col = VOLC_PAL[ch];
      if (ch === 'p') col = primaryColor;
      if (ch === 'G') col = accentColor;
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(ox + c), Math.round(oy + r), 1, 1);
    }
  }
}

export function drawFloatingRuneTablet(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  footY: number,
  facing: number,
  nowMs: number,
  primaryColor = '#4cd4ff',
  accentColor = '#dcfcfe'
) {
  const bob = Math.sin(nowMs * 0.0045) * 1.4;
  const tx = Math.round(centerX - facing * 10);
  const ty = Math.round(footY - 19 + bob);
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);

  // Soft pulsing cyan halo around hovering tablet
  ctx.save();
  ctx.globalAlpha = 0.16 + pulse * 0.14;
  ctx.fillStyle = primaryColor;
  ctx.fillRect(tx - 4, ty - 2, 8, 12);
  ctx.restore();

  // Crisp dark outline (5x9 body -> 7x11 silhouette)
  px(ctx, tx - 3, ty - 1, 6, 10, '#090a12');
  // Chamfered ancient dark-stone monolith corners
  px(ctx, tx - 2, ty - 1, 4, 1, '#090a12');
  px(ctx, tx - 2, ty + 8, 4, 1, '#090a12');

  // Stone body
  px(ctx, tx - 2, ty, 4, 8, '#28314c');
  px(ctx, tx - 2, ty, 1, 8, '#161b2e');
  px(ctx, tx + 1, ty, 1, 7, '#48587e');

  // Antique gold cap & base trim (mirrors Volcanos trim)
  px(ctx, tx - 2, ty, 4, 1, '#d4a43e');
  px(ctx, tx - 1, ty, 2, 1, '#ffe073');
  px(ctx, tx - 2, ty + 7, 4, 1, '#946e2a');
  px(ctx, tx - 1, ty + 7, 2, 1, '#d4a43e');

  // Vertical glowing cyan rune slit carved down center
  px(ctx, tx - 1, ty + 2, 2, 4, '#101b33');
  px(ctx, tx, ty + 2, 1, 4, primaryColor);
  if (pulse > 0.3) {
    px(ctx, tx, ty + 3, 1, 2, accentColor);
  }
  // Tiny horizontal levitation rune tick
  px(ctx, tx - 1, ty + 3, 1, 1, primaryColor);

  // Subtle floating dust / ember mote drifting below tablet
  const moteY = Math.round(ty + 9 + (nowMs * 0.008) % 3);
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = pulse > 0.5 ? accentColor : primaryColor;
  ctx.fillRect(tx, moteY, 1, 1);
  ctx.restore();
}

export function drawChibiSlime(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  facing: number,
  nowMs: number,
  isMoving: boolean,
  primaryColor = '#3ad4c6',
  accentColor = '#b8fff6'
) {
  // Always grounded cleanly on top of groundY with cute rounded-dome squish/hop bounce (max 2px)
  const phase = nowMs * (isMoving ? 0.015 : 0.0055);
  const hopRaw = Math.abs(Math.sin(phase));
  const hopY = isMoving ? Math.round(hopRaw * 2.2) : 0;
  const squishWide = isMoving ? hopRaw < 0.25 : Math.sin(phase) > 0.35;

  const cx = Math.round(x);
  const by = Math.round(groundY - 1 - hopY); // bottom outline rests cleanly on groundY - 1

  // Subtle ground contact shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fillRect(cx - 4, Math.round(groundY - 1), 9, 1);
  ctx.restore();

  // Pure glossy translucent aqua-teal squishy dome (11x7 idle, 11x6 squished; zero red/pink)
  const ox = cx - 5;
  const oy = by - (squishWide ? 5 : 6);
  const dome = squishWide
    ? [
        '...kkkkk...',
        '..khhtttk..',
        '.khtttswtk.',
        'kbttrtttbbk',
        'kbbtttttbbk',
        '.kkkkkkkkk.',
      ]
    : [
        '....kkk....',
        '..kkhhhkk..',
        '.khtwttttk.',
        '.khttttttk.',
        'kbttttsttbk',
        'kbbtttttbbk',
        '.kkkkkkkkk.',
      ];

  for (let r = 0; r < dome.length; r++) {
    const row = dome[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      let col = '#090a12';
      let alpha = 1;
      if (ch === 'h') {
        col = accentColor;
        alpha = 0.94;
      } else if (ch === 'w') {
        col = '#f2ffff';
        alpha = 0.98;
      } else if (ch === 's') {
        col = '#d8fffb';
        alpha = 0.88;
      } else if (ch === 't') {
        col = primaryColor;
        alpha = 0.82;
      } else if (ch === 'r') {
        col = '#69eee2';
        alpha = 0.86;
      } else if (ch === 'b') {
        col = '#16857f';
        alpha = 0.88;
      }
      pxAlpha(ctx, ox + c, oy + r, 1, 1, col, alpha);
    }
  }

  // Cute tiny dark eyes facing forward (offset so both eyes stay cleanly inside dome)
  const eyeY = by - 2;
  if (facing >= 0) {
    px(ctx, cx + 1, eyeY, 1, 1, '#090a12');
    px(ctx, cx + 3, eyeY, 1, 1, '#090a12');
  } else {
    px(ctx, cx - 3, eyeY, 1, 1, '#090a12');
    px(ctx, cx - 1, eyeY, 1, 1, '#090a12');
  }
}

export function drawTyrantTail(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  facing: number,
  nowMs: number,
  isMoving: boolean,
  primaryColor = '#6d4235',
  accentColor = '#f4e7c5',
  bodyId: string | null = null
) {
  // 1:1 pixel-art tail extracted directly from attached reference image (13x8 at x=1..13, y=15..22 relative to anchor 17,23)
  const f = facing >= 0 ? 1 : -1;
  const attachDx = getBodyVisualAnchors(bodyId).backTailOffsetX;
  const speed = 0.015;
  const amp = isMoving ? 1.45 : 0;
  const rows = SAND_TAIL_MAP;
  const colW = rows[0].length;
  const rowH = rows.length;

  for (let c = 0; c < colW; c++) {
    // Keep right hip root (c >= 10) anchored solidly; wave ripples smoothly out toward forked fin tip (c = 0)
    const dist = Math.max(0, 10 - c) / 10;
    const dy = amp > 0 ? Math.round(Math.sin(nowMs * speed - dist * 3.8) * amp * Math.pow(dist, 0.9)) : 0;
    const worldX = Math.round(footX + (c - 16 + attachDx) * f);
    for (let r = 0; r < rowH; r++) {
      const ch = rows[r][c];
      if (ch === '.') continue;
      let col = SAND_PAL[ch];
      if (ch === 'm') col = primaryColor;
      else if (ch === 'w') col = accentColor;
      ctx.fillStyle = col;
      ctx.fillRect(worldX, Math.round(footY + (r - 8) + dy), 1, 1);
    }
  }
}

function drawWeapon(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  pal: PlayerWeaponVisualPalette,
  weaponId: string | null,
  bodyId: string | null = null
) {
  const { x, y, dir } = rig.sword;
  // Resolve per-body right-hand anchor for REST_SIDE so every weapon sits cleanly in every torso's hand
  const [handOffX, handOffY] = getBodyVisualAnchors(bodyId).weaponHandIdle;
  const hx = rig.torsoX + handOffX;
  const hy = rig.torsoY + handOffY;
  const isBareSword = !weaponId;
  const isVolcSword = weaponId === 'volc_sword';
  const len = isBareSword ? 5 : isVolcSword ? 10 : 8;

  if (isVolcSword) {
    // Volcanos colossal greatsword: wide flared antique gold wing-guard, broad flat notched slate-iron blade, bright silver bevels, straight cyan center fuller, symmetrical spearhead tip
    const plotVolc = (bx: number, by: number, color: string) => px(g, bx, by, 1, 1, color);
    if (dir === 'REST_SIDE') {
      // Pommel & dark slate grip anchored to right hand (hx, hy)
      plotVolc(hx + 1, hy + 1, '#cc9436');
      plotVolc(hx + 2, hy + 1, '#fbd75d');
      plotVolc(hx + 2, hy, '#21263c');
      plotVolc(hx + 3, hy, '#21263c');
      plotVolc(hx + 3, hy - 1, '#21263c');
      // Crisp black gap from right shoulder pauldron + WIDE flared antique gold wing-guard
      plotVolc(hx + 1, hy - 4, '#090a12');
      plotVolc(hx + 2, hy - 4, '#fbd75d');
      plotVolc(hx + 2, hy - 3, '#cc9436');
      plotVolc(hx + 3, hy - 3, '#cc9436');
      plotVolc(hx + 3, hy - 2, '#fbd75d');
      plotVolc(hx + 4, hy - 2, '#fbd75d');
      plotVolc(hx + 4, hy - 1, '#cc9436');
      plotVolc(hx + 5, hy - 1, '#cc9436');
      plotVolc(hx + 5, hy, '#fbd75d');
      plotVolc(hx + 6, hy, '#cc9436');
      // Broad flat Volcanos blade with signature square edge notches & straight cyan center fuller
      for (let t = 1; t <= 7; t++) {
        const cx = hx + 3 + t;
        const cy = hy - 2 - t;
        if (t <= 6) plotVolc(cx, cy, t === 6 ? '#d4fafe' : '#4cd5ff');
        plotVolc(cx - 1, cy, '#38415e');
        plotVolc(cx, cy + 1, '#38415e');
        // Square Volcanos edge notches (carved at t=3 and t=5)
        if (t === 1 || t === 2 || t === 4 || t === 6) {
          plotVolc(cx - 1, cy - 1, t === 6 ? '#7a92c0' : '#b8d2f2');
          plotVolc(cx + 1, cy + 1, '#7a92c0');
        }
        if (t === 7) {
          // Symmetrical sharp spearhead tip
          plotVolc(cx, cy, '#b8d2f2');
          plotVolc(cx - 1, cy, '#7a92c0');
          plotVolc(cx, cy + 1, '#7a92c0');
          plotVolc(cx + 1, cy - 1, '#ffffff');
        }
      }
    } else if (dir === 'RUN') {
      // Swept backward: wide gold guard, notched slate-iron blade, cyan center fuller
      px(g, x, y - 1, 2, 3, '#cc9436');
      px(g, x - 1, y - 3, 2, 7, '#090a12');
      px(g, x - 1, y - 2, 1, 5, '#fbd75d');
      for (let i = 0; i < 8; i++) {
        const bx = x - 3 - i;
        const by = y - Math.floor(i * 0.45);
        const notched = i === 2 || i === 5;
        px(g, bx, by - 1, 1, 5, '#090a12');
        if (!notched && i < 7) plotVolc(bx, by - 1, '#b8d2f2');
        plotVolc(bx, by, i >= 6 ? '#ffffff' : '#38415e');
        plotVolc(bx, by + 1, i >= 6 ? '#d4fafe' : '#4cd5ff');
        plotVolc(bx, by + 2, i >= 6 ? '#7a92c0' : '#38415e');
        if (!notched && i < 7) plotVolc(bx, by + 3, '#7a92c0');
      }
      plotVolc(x - 11, y - 2, '#ffffff');
    } else if (dir === 'REST_BACK') {
      px(g, x - 1, y - 2, 2, 5, '#cc9436');
      for (let i = 0; i < 8; i++) {
        const bx = x - 3 - i;
        const by = y - 1 - Math.floor(i * 0.55);
        const notched = i === 2 || i === 5;
        px(g, bx, by - 1, 1, 5, '#090a12');
        if (!notched && i < 7) plotVolc(bx, by - 1, '#b8d2f2');
        plotVolc(bx, by, '#38415e');
        plotVolc(bx, by + 1, i >= 6 ? '#d4fafe' : '#4cd5ff');
        plotVolc(bx, by + 2, '#38415e');
        if (!notched && i < 7) plotVolc(bx, by + 3, '#7a92c0');
      }
    } else if (dir === 'JUMP') {
      px(g, x, y - 2, 2, 5, '#cc9436');
      for (let i = 0; i < 8; i++) {
        const bx = x + 2 + i;
        const by = y - 1 - Math.floor(i * 0.55);
        const notched = i === 2 || i === 5;
        px(g, bx, by - 1, 1, 5, '#090a12');
        if (!notched && i < 7) plotVolc(bx, by - 1, '#b8d2f2');
        plotVolc(bx, by, '#38415e');
        plotVolc(bx, by + 1, i >= 6 ? '#d4fafe' : '#4cd5ff');
        plotVolc(bx, by + 2, '#38415e');
        if (!notched && i < 7) plotVolc(bx, by + 3, '#7a92c0');
      }
      plotVolc(x + 10, y - 5, '#ffffff');
    } else if (dir === 'SLASH') {
      // Wide horizontal colossal greatsword slash with flared gold guard, edge notches & cyan center fuller
      px(g, x - 1, y - 4, 2, 9, '#090a12');
      px(g, x - 1, y - 3, 2, 7, '#cc9436');
      px(g, x, y - 2, 1, 5, '#fbd75d');
      for (let i = 0; i < 9; i++) {
        const bx = x + 1 + i;
        const notched = i === 2 || i === 5;
        px(g, bx, y - 3, 1, 7, '#090a12');
        if (i < 7) {
          if (!notched) plotVolc(bx, y - 2, '#b8d2f2');
          plotVolc(bx, y - 1, '#38415e');
          plotVolc(bx, y, i >= 5 ? '#d4fafe' : '#4cd5ff');
          plotVolc(bx, y + 1, '#38415e');
          if (!notched) plotVolc(bx, y + 2, '#7a92c0');
        } else if (i === 7) {
          plotVolc(bx, y - 1, '#b8d2f2');
          plotVolc(bx, y, '#d4fafe');
          plotVolc(bx, y + 1, '#7a92c0');
        } else {
          plotVolc(bx, y, '#ffffff');
        }
      }
    } else if (dir === 'PARRY') {
      // Upright colossal greatsword guard stance with wide flared gold wing-guard & notched blade
      px(g, x - 4, y + 1, 9, 2, '#090a12');
      px(g, x - 3, y + 1, 7, 1, '#cc9436');
      px(g, x - 2, y + 1, 5, 1, '#fbd75d');
      px(g, x, y + 2, 1, 2, '#cc9436');
      for (let i = 0; i < 9; i++) {
        const by = y - i;
        const notched = i === 2 || i === 5;
        px(g, x - 3, by, 7, 1, '#090a12');
        if (i < 7) {
          if (!notched) plotVolc(x - 2, by, '#b8d2f2');
          plotVolc(x - 1, by, '#38415e');
          plotVolc(x, by, i >= 5 ? '#d4fafe' : '#4cd5ff');
          plotVolc(x + 1, by, '#38415e');
          if (!notched) plotVolc(x + 2, by, '#7a92c0');
        } else if (i === 7) {
          plotVolc(x - 1, by, '#b8d2f2');
          plotVolc(x, by, '#d4fafe');
          plotVolc(x + 1, by, '#7a92c0');
        } else {
          plotVolc(x, by, '#ffffff');
        }
      }
    } else if (dir === 'PLUNGE') {
      // Pointed straight down: flared gold guard, notched slate-iron blade, cyan center fuller
      px(g, x - 4, y - 1, 9, 1, '#090a12');
      px(g, x - 3, y - 1, 7, 1, '#cc9436');
      px(g, x - 2, y - 1, 5, 1, '#fbd75d');
      for (let i = 0; i < 8; i++) {
        const by = y + i;
        const notched = i === 2 || i === 5;
        px(g, x - 3, by, 7, 1, '#090a12');
        if (i < 6) {
          if (!notched) plotVolc(x - 2, by, '#b8d2f2');
          plotVolc(x - 1, by, '#38415e');
          plotVolc(x, by, i >= 4 ? '#d4fafe' : '#4cd5ff');
          plotVolc(x + 1, by, '#38415e');
          if (!notched) plotVolc(x + 2, by, '#7a92c0');
        } else if (i === 6) {
          plotVolc(x - 1, by, '#b8d2f2');
          plotVolc(x, by, '#d4fafe');
          plotVolc(x + 1, by, '#7a92c0');
        } else {
          plotVolc(x, by, '#ffffff');
        }
      }
    }
    return;
  }

  if (weaponId === 'slime_sword') {
    // Crystal-clear aqua-teal slime gel longsword with a clean one-point pink-magenta core gem in the hilt/guard
    const plotSlime = (bx: number, by: number, color: string, alpha = 1) =>
      pxAlpha(g, bx, by, 1, 1, color, alpha);
    if (dir === 'REST_SIDE') {
      // One-point glowing pink-magenta core pommel & deep sea-teal grip anchored to right hand (hx, hy)
      plotSlime(hx + 1, hy + 1, '#e03c7c');
      plotSlime(hx + 2, hy + 1, '#ff9ec2');
      plotSlime(hx + 2, hy, '#115e5d');
      plotSlime(hx + 3, hy - 1, '#115e5d');
      // Soft curved teardrop aqua gel crossguard with tiny pink-magenta core center gem
      plotSlime(hx + 1, hy - 3, '#115e5d');
      plotSlime(hx + 2, hy - 2, '#28b8ac');
      plotSlime(hx + 3, hy - 2, '#e03c7c');
      plotSlime(hx + 4, hy - 1, '#28b8ac');
      plotSlime(hx + 5, hy, '#115e5d');
      // Pure crystal-clear aqua gel blade with icy mint edge sheen & bubble highlight
      for (let t = 1; t <= 8; t++) {
        const cx = hx + 3 + t;
        const cy = hy - 2 - t;
        plotSlime(cx, cy, t >= 6 ? '#d8fffb' : t % 3 === 0 ? '#69eee2' : '#3ad4c6', 0.88);
        plotSlime(cx - 1, cy, t >= 6 ? '#f2ffff' : t === 2 || t === 5 ? '#e8ffff' : '#69eee2', 0.94);
        if (t <= 6) {
          plotSlime(cx, cy + 1, '#167a75', 0.82);
        }
        if (t === 8) {
          plotSlime(cx + 1, cy - 1, '#f2ffff', 1);
        }
      }
    } else if (dir === 'RUN') {
      px(g, x, y, 2, 2, '#115e5d');
      px(g, x + 1, y + 1, 1, 1, '#e03c7c');
      px(g, x - 1, y - 2, 1, 5, '#3ad4c6');
      plotSlime(x - 1, y, '#ff9ec2');
      for (let i = 0; i < 8; i++) {
        const bx = x - 2 - i;
        const by = y - Math.floor(i * 0.45);
        plotSlime(bx, by - 1, i % 3 === 0 ? '#e8ffff' : '#69eee2', 0.92);
        plotSlime(bx, by, i >= 6 ? '#d8fffb' : '#3ad4c6', 0.86);
        if (i < 6) plotSlime(bx, by + 1, '#167a75', 0.82);
      }
    } else if (dir === 'REST_BACK') {
      px(g, x - 1, y - 1, 2, 2, '#115e5d');
      px(g, x, y, 1, 1, '#e03c7c');
      px(g, x - 2, y - 2, 1, 4, '#3ad4c6');
      plotSlime(x - 2, y, '#ff9ec2');
      for (let i = 0; i < 8; i++) {
        const bx = x - 3 - i;
        const by = y - 1 - Math.floor(i * 0.6);
        plotSlime(bx, by - 1, '#e8ffff', 0.92);
        plotSlime(bx, by, i >= 6 ? '#d8fffb' : '#3ad4c6', 0.86);
        if (i < 6) plotSlime(bx, by + 1, '#167a75', 0.82);
      }
    } else if (dir === 'JUMP') {
      px(g, x, y, 2, 2, '#115e5d');
      px(g, x, y + 1, 1, 1, '#e03c7c');
      px(g, x + 1, y - 2, 1, 4, '#3ad4c6');
      plotSlime(x + 1, y, '#ff9ec2');
      for (let i = 0; i < 8; i++) {
        const bx = x + 2 + i;
        const by = y - 1 - Math.floor(i * 0.55);
        plotSlime(bx, by - 1, '#e8ffff', 0.92);
        plotSlime(bx, by, i >= 6 ? '#d8fffb' : '#3ad4c6', 0.86);
        if (i < 6) plotSlime(bx, by + 1, '#167a75', 0.82);
      }
    } else if (dir === 'SLASH') {
      // Sleek stretched horizontal crystal-aqua gel blade + one-point pink-magenta core gem in guard
      px(g, x - 1, y - 2, 2, 5, '#3ad4c6');
      px(g, x - 1, y, 1, 2, '#115e5d');
      plotSlime(x, y, '#e03c7c');
      plotSlime(x, y - 1, '#ff9ec2');
      for (let i = 0; i < 10; i++) {
        const bx = x + 1 + i;
        if (i < 8) {
          plotSlime(bx, y - 1, i % 2 === 0 ? '#e8ffff' : '#69eee2', 0.94);
          plotSlime(bx, y, i >= 6 ? '#d8fffb' : '#3ad4c6', 0.88);
          plotSlime(bx, y + 1, '#167a75', 0.82);
        } else {
          plotSlime(bx, y, '#f2ffff', 1);
        }
      }
    } else if (dir === 'PARRY') {
      px(g, x - 2, y + 1, 6, 1, '#3ad4c6');
      px(g, x, y + 2, 1, 2, '#115e5d');
      plotSlime(x, y + 1, '#e03c7c');
      plotSlime(x + 1, y + 1, '#ff9ec2');
      for (let i = 0; i < 9; i++) {
        const by = y - i;
        if (i < 7) {
          plotSlime(x - 1, by, i % 2 === 0 ? '#e8ffff' : '#69eee2', 0.94);
          plotSlime(x, by, i >= 5 ? '#d8fffb' : '#3ad4c6', 0.88);
          plotSlime(x + 1, by, '#167a75', 0.82);
        } else {
          plotSlime(x, by, '#f2ffff', 1);
        }
      }
    } else if (dir === 'PLUNGE') {
      px(g, x - 2, y - 1, 6, 1, '#3ad4c6');
      plotSlime(x, y - 1, '#e03c7c');
      plotSlime(x + 1, y - 1, '#ff9ec2');
      for (let i = 0; i < 8; i++) {
        const by = y + i;
        if (i < 6) {
          plotSlime(x - 1, by, '#e8ffff', 0.94);
          plotSlime(x, by, i >= 4 ? '#d8fffb' : '#3ad4c6', 0.88);
          plotSlime(x + 1, by, '#167a75', 0.82);
        } else {
          plotSlime(x, by, '#f2ffff', 1);
        }
      }
    }
    return;
  }

  if (weaponId === 'sand_sword') {
    // Exact reference broad cleaver in exact attached image palette (#0b0c10/#442723/#6d4235/#a3714f/#c4ac88/#f4e7c5 + #fe6521/#feb532)
    const plotSand = (bx: number, by: number, color: string) => px(g, bx, by, 1, 1, color);
    if (dir === 'REST_SIDE') {
      // Anchored to right hand (hx, hy): on sand_body (hx=22, hy=14) plots at exact (23, 2)
      plotMap(g, hx + 1, hy - 12, SAND_SWORD_MAP, SAND_PAL);
    } else if (dir === 'RUN') {
      px(g, x, y, 2, 2, '#442723');
      plotSand(x, y, '#feb532');
      px(g, x - 1, y - 2, 1, 5, '#442723');
      for (let i = 0; i < 8; i++) {
        const bx = x - 2 - i;
        const by = y - Math.floor(i * 0.45);
        plotSand(bx, by - 2, '#442723');
        plotSand(bx, by - 1, i % 2 === 0 ? '#a3714f' : '#6d4235');
        plotSand(bx, by, '#6d4235');
        plotSand(bx, by + 1, i >= 4 ? '#f4e7c5' : '#c4ac88');
      }
      plotSand(x - 10, y - 3, '#f4e7c5');
    } else if (dir === 'REST_BACK') {
      px(g, x - 1, y - 1, 2, 2, '#442723');
      plotSand(x - 1, y, '#feb532');
      for (let i = 0; i < 8; i++) {
        const bx = x - 2 - i;
        const by = y - 1 - Math.floor(i * 0.6);
        plotSand(bx, by - 2, '#442723');
        plotSand(bx, by - 1, i % 2 === 0 ? '#a3714f' : '#6d4235');
        plotSand(bx, by, '#6d4235');
        plotSand(bx, by + 1, i >= 4 ? '#f4e7c5' : '#c4ac88');
      }
    } else if (dir === 'JUMP') {
      px(g, x, y, 2, 2, '#442723');
      plotSand(x + 1, y, '#feb532');
      for (let i = 0; i < 8; i++) {
        const bx = x + 2 + i;
        const by = y - 1 - Math.floor(i * 0.55);
        plotSand(bx, by - 2, '#442723');
        plotSand(bx, by - 1, i % 2 === 0 ? '#a3714f' : '#6d4235');
        plotSand(bx, by, '#6d4235');
        plotSand(bx, by + 1, i >= 4 ? '#f4e7c5' : '#c4ac88');
      }
      plotSand(x + 10, y - 4, '#f4e7c5');
    } else if (dir === 'SLASH') {
      px(g, x - 1, y - 2, 2, 5, '#442723');
      plotSand(x, y, '#fe6521');
      plotSand(x, y - 1, '#feb532');
      for (let i = 0; i < 9; i++) {
        const bx = x + 1 + i;
        if (i < 8) {
          plotSand(bx, y - 2, '#442723');
          plotSand(bx, y - 1, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(bx, y, '#6d4235');
          plotSand(bx, y + 1, i >= 3 ? '#f4e7c5' : '#c4ac88');
        } else {
          plotSand(bx, y - 1, '#f4e7c5');
          plotSand(bx, y, '#f4e7c5');
        }
      }
    } else if (dir === 'PARRY') {
      px(g, x - 2, y + 1, 6, 1, '#442723');
      plotSand(x, y + 1, '#feb532');
      for (let i = 0; i < 8; i++) {
        const by = y - i;
        if (i < 7) {
          plotSand(x - 1, by, '#442723');
          plotSand(x, by, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(x + 1, by, '#6d4235');
          plotSand(x + 2, by, i >= 3 ? '#f4e7c5' : '#c4ac88');
        } else {
          plotSand(x + 1, by, '#f4e7c5');
        }
      }
    } else if (dir === 'PLUNGE') {
      px(g, x - 2, y - 1, 6, 1, '#442723');
      plotSand(x, y - 1, '#feb532');
      for (let i = 0; i < 7; i++) {
        const by = y + i;
        if (i < 6) {
          plotSand(x - 1, by, '#442723');
          plotSand(x, by, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(x + 1, by, '#6d4235');
          plotSand(x + 2, by, i >= 2 ? '#f4e7c5' : '#c4ac88');
        } else {
          plotSand(x + 1, by, '#f4e7c5');
        }
      }
    }
    return;
  }

  if (dir === 'REST_SIDE') {
    // Angled greatsword held casually forward-up anchored to right hand (hx, hy)
    px(g, hx, hy - 1, 2, 2, pal.hilt);
    for (let i = 0; i < len; i++) {
      const bx = hx + 1 + Math.floor(i * 0.7);
      const by = hy - 1 - i;
      px(g, bx, by, 2, 1, i === len - 1 ? pal.edgeGlow : i % 2 === 0 ? pal.bladeMid : pal.bladeLight);
      if (!isBareSword && i >= 1 && i < len - 1) px(g, bx, by + 1, 1, 1, pal.bladeDark);
    }
  } else if (dir === 'RUN') {
    // Swept backward while running
    px(g, x, y, 2, 2, pal.hilt);
    for (let i = 0; i < len; i++) {
      const bx = x - 1 - i;
      const by = y - Math.floor(i * 0.55);
      px(g, bx, by, 2, 2, i === len - 1 ? pal.edgeGlow : i < 2 ? pal.bladeDark : pal.bladeMid);
      if (i >= 2 && i < len - 1) px(g, bx, by, 1, 1, pal.bladeLight);
    }
  } else if (dir === 'REST_BACK') {
    px(g, x - 1, y - 1, 2, 2, pal.hilt);
    for (let i = 0; i < len; i++) {
      const bx = x - 2 - i;
      const by = y - 1 - Math.floor(i * 0.7);
      px(g, bx, by, 2, 1, i === len - 1 ? pal.edgeGlow : pal.bladeLight);
      px(g, bx, by + 1, 1, 1, pal.bladeDark);
    }
  } else if (dir === 'JUMP') {
    px(g, x, y, 2, 2, pal.hilt);
    for (let i = 0; i < len; i++) {
      const bx = x + 1 + Math.floor(i * 0.9);
      const by = y - Math.floor(i * 0.7);
      px(g, bx, by, 2, 2, i === len - 1 ? pal.edgeGlow : i % 2 === 0 ? pal.bladeLight : pal.bladeMid);
      if (!isBareSword && i < len - 2) px(g, bx, by + 1, 1, 1, pal.bladeDark);
    }
  } else if (dir === 'SLASH') {
    // Wide horizontal swing right
    px(g, x - 1, y, 2, 2, pal.hilt);
    for (let i = 0; i < len + 1; i++) {
      const bx = x + 1 + i;
      px(g, bx, y - 1, 1, 1, i >= len - 2 ? pal.edgeGlow : pal.bladeLight);
      px(g, bx, y, 1, 1, pal.bladeMid);
      if (!isBareSword && i < len) px(g, bx, y + 1, 1, 1, pal.bladeDark);
    }
  } else if (dir === 'PARRY') {
    // Vertical guard stance directly in front
    px(g, x, y + 1, 2, 2, pal.hilt);
    px(g, x - 1, y, 4, 1, pal.hilt);
    for (let i = 0; i < len; i++) {
      px(g, x, y - 1 - i, 1, 1, pal.bladeDark);
      px(g, x + 1, y - 1 - i, 1, 1, i >= len - 2 ? pal.edgeGlow : pal.bladeLight);
    }
  } else if (dir === 'PLUNGE') {
    // Blade pointed straight down
    px(g, x, y - 1, 3, 1, pal.hilt);
    for (let i = 0; i < len; i++) {
      px(g, x, y + i, 1, 1, pal.bladeDark);
      px(g, x + 1, y + i, 1, 1, i >= len - 2 ? pal.edgeGlow : pal.bladeLight);
    }
    px(g, x + 1, y + len - 1, 1, 1, pal.edgeGlow);
  }
}

function applyCrispOutline(
  canvas: HTMLCanvasElement,
  outlineHex = OUTLINE_HEX,
  skipExistingOutline = false
) {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data, width, height } = img;
  const or = parseInt(outlineHex.slice(1, 3), 16);
  const og = parseInt(outlineHex.slice(3, 5), 16);
  const ob = parseInt(outlineHex.slice(5, 7), 16);

  const solid = new Uint8Array(width * height);
  const seed = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const p = i * 4;
    if (data[p + 3] > 20) {
      solid[i] = 1;
      const isDarkOutline =
        skipExistingOutline && data[p] <= 18 && data[p + 1] <= 18 && data[p + 2] <= 24;
      seed[i] = isDarkOutline ? 0 : 1;
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (solid[idx]) continue;
      const near =
        (x > 0 && seed[idx - 1]) ||
        (x < width - 1 && seed[idx + 1]) ||
        (y > 0 && seed[idx - width]) ||
        (y < height - 1 && seed[idx + width]);
      if (near) {
        const p = idx * 4;
        data[p] = or;
        data[p + 1] = og;
        data[p + 2] = ob;
        data[p + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

const spriteCache = new Map<string, PlayerSpriteSet>();

export interface PlayerVisualSelection {
  headId: string | null;
  bodyId: string | null;
  legsId: string | null;
  accessoryId: string | null;
  weaponId: string | null;
  weaponPalette: PlayerWeaponVisualPalette;
  accessoryStyle: AccessoryVisualStyle;
  accessoryPrimary: string;
  accessoryAccent: string;
}

function buildPoseCanvas(pose: PlayerPoseKey, sel: PlayerVisualSelection): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SPRITE_W;
  c.height = SPRITE_H;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;

  const anchors = getBodyVisualAnchors(sel.bodyId);
  const rig = shiftRig(POSE_RIGS[pose], ANCHOR_X - BASE_ANCHOR_X, ANCHOR_Y - BASE_ANCHOR_Y);
  const isCustomIdleBody = anchors.hasCustomIdleArms && pose === 'idle';
  const usesHighCollar = anchors.usesHighCollar;

  // Back arm behind torso (skipped on custom idle body maps that draw exact arms with black creases)
  if (!isCustomIdleBody) {
    drawArm(g, rig.backArm, sel.bodyId, false);
  }
  // Sword behind body only on RUN / REST_BACK
  if (pose === 'run1' || pose === 'run2') {
    drawWeapon(g, rig, sel.weaponPalette, sel.weaponId, sel.bodyId);
  }
  // Legs & bare white briefs (bodyId passed so volc_legs seals 1px hip gap on light torsos)
  drawLegs(g, rig, sel.legsId, pose, sel.bodyId);
  // Accessory collar behind armor so it never erases chestplate details
  drawAccessoryOnBody(g, rig, sel.accessoryStyle, sel.accessoryPrimary, sel.accessoryAccent, sel.bodyId);
  // Torso armor / bare skin
  drawTorso(g, rig, sel.bodyId, sel.legsId, pose);
  // Red scarf collar sits nicely on top of tunic collar (high-collar armors draw thin neck band after drawHead)
  if (sel.accessoryStyle === 'cloak' && !usesHighCollar) {
    drawAccessoryOnBody(g, rig, sel.accessoryStyle, sel.accessoryPrimary, sel.accessoryAccent, sel.bodyId);
  }
  // Head / hood / horned helm (bodyId passed so taller/shorter helms meet collar flush)
  drawHead(g, rig, sel.headId, sel.bodyId);
  // For high-collar armors, draw thin 1px neck scarf right on top of the black neck seam under the visor
  if (sel.accessoryStyle === 'cloak' && usesHighCollar) {
    drawAccessoryOnBody(g, rig, sel.accessoryStyle, sel.accessoryPrimary, sel.accessoryAccent, sel.bodyId);
  }
  // Front arm (skipped on custom idle body maps so exact chest/pauldron/sword hand stays crisp)
  if (!isCustomIdleBody) {
    drawArm(g, rig.frontArm, sel.bodyId, true);
  }
  // Foreground weapon
  if (pose !== 'run1' && pose !== 'run2') {
    drawWeapon(g, rig, sel.weaponPalette, sel.weaponId, sel.bodyId);
  }

  // Always run smart 1px outline so mixed #090a12 / #0b0c10 parts never double-thicken outlines
  applyCrispOutline(c, anchors.outlineHex, true);
  return c;
}

export function getPlayerSpriteSet(sel: PlayerVisualSelection): PlayerSpriteSet {
  const key = [
    sel.headId ?? 'none',
    sel.bodyId ?? 'none',
    sel.legsId ?? 'none',
    sel.accessoryId ?? 'none',
    sel.weaponId ?? 'none',
  ].join('|');

  const cached = spriteCache.get(key);
  if (cached) return cached;

  const set: PlayerSpriteSet = {
    idle: buildPoseCanvas('idle', sel),
    run1: buildPoseCanvas('run1', sel),
    run2: buildPoseCanvas('run2', sel),
    jump: buildPoseCanvas('jump', sel),
    attack: buildPoseCanvas('attack', sel),
    parry: buildPoseCanvas('parry', sel),
    plunge: buildPoseCanvas('plunge', sel),
    anchorX: ANCHOR_X,
    anchorY: ANCHOR_Y,
  };
  spriteCache.set(key, set);
  return set;
}

export function visualSelectionFromEquipped(
  equipped: Record<EquipmentSlot, string | null>,
  weaponPalette: PlayerWeaponVisualPalette,
  accessoryStyle: AccessoryVisualStyle,
  accessoryPrimary: string,
  accessoryAccent: string
): PlayerVisualSelection {
  return {
    headId: equipped.head && EQUIPMENT_MAP[equipped.head] ? equipped.head : null,
    bodyId: equipped.body && EQUIPMENT_MAP[equipped.body] ? equipped.body : null,
    legsId: equipped.legs && EQUIPMENT_MAP[equipped.legs] ? equipped.legs : null,
    accessoryId: equipped.accessory && EQUIPMENT_MAP[equipped.accessory] ? equipped.accessory : null,
    weaponId: equipped.weapon && EQUIPMENT_MAP[equipped.weapon] ? equipped.weapon : null,
    weaponPalette,
    accessoryStyle,
    accessoryPrimary,
    accessoryAccent,
  };
}
