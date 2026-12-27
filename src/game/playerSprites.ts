import { EQUIPMENT_MAP } from './equipmentData';
import { AccessoryVisualStyle, EquipmentSlot, PlayerWeaponVisualPalette } from './types';

export type PlayerPoseKey =
  | 'idle'
  | 'run1'
  | 'run2'
  | 'run3'
  | 'run4'
  | 'jump'
  | 'attack'
  | 'parry'
  | 'plunge';

export interface PlayerSpriteSet {
  idle: HTMLCanvasElement;
  run1: HTMLCanvasElement;
  run2: HTMLCanvasElement;
  run3: HTMLCanvasElement;
  run4: HTMLCanvasElement;
  jump: HTMLCanvasElement;
  attack: HTMLCanvasElement;
  parry: HTMLCanvasElement;
  plunge: HTMLCanvasElement;
  anchorX: number;
  anchorY: number;
}

const BASE_ANCHOR_X = 12;
const BASE_ANCHOR_Y = 23;
const SPRITE_W = 42;
const SPRITE_H = 35;
const ANCHOR_X = 19;
const ANCHOR_Y = 34; // +11px top headroom for exact 16x32 Ashura armor + jump/plunge outlines; feet stay anchored to ground_y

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
  // 4-frame sprint cycle: Stride A (low) -> Passing A (high -1px) -> Stride B (low, swapped legs) -> Passing B (high -1px)
  // NOTE: legs ALWAYS stay anchored to the floor line (baseTorsoY=13 -> foot sole y=33) so planted boots NEVER float!
  run1: {
    headX: 13,
    headY: 7,
    torsoX: 12,
    torsoY: 13,
    backLeg: [10, 16, 6, 21],
    frontLeg: [13, 16, 17, 21],
    backArm: [9, 12, 7, 14],
    frontArm: [14, 12, 17, 13],
    sword: { x: 7, y: 14, dir: 'RUN' },
  },
  run2: {
    headX: 13,
    headY: 6,
    torsoX: 12,
    torsoY: 12,
    backLeg: [10, 16, 11, 21],
    frontLeg: [13, 16, 15, 19],
    backArm: [9, 11, 8, 14],
    frontArm: [14, 11, 15, 13],
    sword: { x: 8, y: 13, dir: 'REST_BACK' },
  },
  run3: {
    headX: 13,
    headY: 7,
    torsoX: 12,
    torsoY: 13,
    backLeg: [10, 16, 17, 21],
    frontLeg: [13, 16, 6, 21],
    backArm: [9, 12, 8, 15],
    frontArm: [14, 12, 13, 14],
    sword: { x: 8, y: 15, dir: 'RUN' },
  },
  run4: {
    headX: 13,
    headY: 6,
    torsoX: 12,
    torsoY: 12,
    backLeg: [10, 16, 14, 19],
    frontLeg: [13, 16, 11, 21],
    backArm: [9, 11, 8, 13],
    frontArm: [14, 11, 16, 12],
    sword: { x: 8, y: 14, dir: 'REST_BACK' },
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
    backArm: [9, 12, 9, 14],
    frontArm: [14, 12, 17, 13],
    sword: { x: 18, y: 13, dir: 'PARRY' },
  },
  plunge: {
    headX: 12,
    headY: 6,
    torsoX: 12,
    torsoY: 12,
    backLeg: [10, 15, 9, 18],
    frontLeg: [13, 15, 15, 18],
    backArm: [10, 11, 11, 13],
    frontArm: [14, 11, 13, 13],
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

// Elder Core P1 palette: calm deep emerald mass + regal antique gold trim + luminous mint core + void face
const ELDER_PAL: Record<string, string> = {
  k: '#090a12', // crisp outline & divider
  v: '#040407', // pitch-black hooded face void
  '1': '#0b221c', // deepest emerald shadow
  '2': '#184637', // calm dark emerald armor/robe body
  '3': '#286e54', // subtle lit emerald bevel
  '4': '#4aa87c', // soft leaf edge highlight
  g: '#8c6c1e', // antique gold shadow
  G: '#d6b03c', // regal gold trim
  Y: '#ffef8a', // bright gold tip highlight
  e: '#1bd49e', // emerald crystal mid
  E: '#6affd0', // bright luminous emerald focal point
  W: '#edfff8', // pure mint-white glint
  S: '#ffffff', // pure white glowing eye glint inside hood void
};

// 1:1 transcription from attached reference image: emerald hood, gold diadem brow, void face & white eye (10x8)
const ELDER_HEAD_MAP = [
  '...kkkk...', // 0  hood apex outline
  '..k2332k..', // 1  curved emerald hood crown
  '.k23G33Gk.', // 2  arched emerald crown + twin gold horn trims
  '.k23GYYGk.', // 3  bright golden forehead diadem bar
  'k23GvvvvGk', // 4  pitch-black face void opening
  'k2GvSvvvgk', // 5  single glowing white eye pixel inside deep shadow
  'k2gvvvvvgk', // 6  shadowed lower hood interior
  'k1gvvvvvgk', // 7  flush tuck behind upturned collar
];

// 1:1 transcription from attached reference image: upturned wing pauldrons, emerald prism core & gold belt (14x9, idle)
const ELDER_BODY_MAP = [
  'Yk3k1gkkkgk3kY', // 0  sharp upturned gold-tipped emerald shoulder crests
  'G332g1111g233G', // 1  sweeping winged pauldrons + dark armored collar
  'kYGg1g33g1gGGk', // 2  gold pauldron rims + upper emerald chest frame
  '.k112GWEG211k.', // 3  sleeves + radiant emerald crystal apex
  'k12k2GWEG2k21k', // 4  gold-framed glowing emerald crystal heart
  'k22k2GEeG2k22k', // 5  tapered crystal base in gold bezel
  'k2Gk1g33g1kG2k', // 6  gold sleeve wrist cuffs + lower cuirass
  'kG2kgG22Ggk2Gk', // 7  sculpted golden waist belt
  'k23k12GG21k32k', // 8  sleeves end + robe waist flares cleanly below belt
];

// Dynamic pose torso keeping iconic upturned winged emerald-gold pauldrons (arms attach cleanly underneath)
const ELDER_BODY_NO_ARMS_MAP = [
  'Yk3k1gkkkgk3kY', // 0  sharp upturned gold-tipped emerald shoulder crests
  'G332g1111g233G', // 1  sweeping winged pauldrons + dark armored collar
  'kYGg1g33g1gGGk', // 2  gold pauldron rims + upper emerald chest frame
  '...k2GWEG2k...', // 3  crystal apex
  '...k2GWEG2k...', // 4  crystal heart
  '...k2GEeG2k...', // 5  crystal base
  '...k1g33g1k...', // 6  lower cuirass
  '...kgG22Ggk...', // 7  golden waist belt
  '...k12GG21k...', // 8  upper robe waist
];

// 1:1 transcription from attached reference image: long gold-trimmed emerald robe over golden boots (12x6, idle)
const ELDER_LEGS_MAP = [
  '.k22g22g22k.', // 0  upper robe flare directly beneath belt
  '.k23G33G32k.', // 1  sweeping emerald robe with twin vertical gold bands
  '.k23G33G32k.', // 2  lower robe body
  'kgGGkYYkGGgk', // 3  wide gold-trimmed robe hem
  '..k11kk11k..', // 4  dark emerald cuff shadow underneath hem
  '..kGYkkYGk..', // 5  golden boot tips resting flush on floor
];

// Dark Asura palette sampled directly from the user's attached image (matte charcoal-black armor, warm gold trim, vivid crimson accents)
const ASHURA_PAL: Record<string, string> = {
  k: '#080910', // exact crisp charcoal-black outline & visor void
  '1': '#13141b', // exact deep charcoal armor shadow
  '2': '#26262d', // exact mid charcoal armor plate
  '3': '#383743', // exact subtle bevel highlight
  d: '#28171c', // exact subtle dark maroon-brown katana grip arm shadow
  g: '#ac813a', // exact antique warm gold shadow
  G: '#e0ae4c', // exact warm samurai gold trim
  Y: '#fece69', // exact sunlit gold highlight
  r: '#a72445', // exact deep crimson cross sides & skirt dots
  R: '#fe2d56', // exact vivid crimson eye & vertical cross
  W: '#ff6688', // exact hot pink cross center core
};

// 1:1 native-scale compact Ashura kabuto (16x9): sharp curved oni horns, gold V-maedate, flared left shikoro, single crimson eye, menpo jaw
const ASHURA_HEAD_MAP = [
  '..k..........k..', // 0  sharp outward-curving oni horn tips
  '..k2k.kkkk.k2k..', // 1  curved horn shafts + kabuto dome top
  '...k11kY1Yk11k..', // 2  horn base + crisp symmetric golden V-maedate forks
  '...k111gYg11k...', // 3  golden V-maedate mid
  '...k1123G321k...', // 4  kabuto visor brow bevel + V-crest tip
  '..k123kkkkkRkk..', // 5  left shikoro + void visor + crimson eye (top)
  '.k123kkkkkkRkk..', // 6  flared left shikoro + void visor + crimson eye (bottom)
  '..kkkk12221kkk..', // 7  menpo jaw bar
  '...kkkk122kkk...', // 8  chin outline locking flush onto collarSeamRelY
];

// 1:1 exact pixel transcription from user's attached image (16x10, rows 13..22): angled gold V-collar, shoulder bands, 3x3 crimson cross, gold forearm dot, curved U-belt
const ASHURA_BODY_MAP = [
  '..kkkkgkkkgkkk..', // 0  angled golden collar top
  '..k11gkgGgkg11k.', // 1  golden gorget bar
  '.k132k12321k12k.', // 2  rounded dark pauldrons + upper chestplate
  '.kgGkk12R21kGgk.', // 3  horizontal gold shoulder bands + crimson cross top
  '.kkkkk1rWr1kkdk.', // 4  dark gauntlets + glowing crimson 3x3 cross core
  '.k112k12R21kkdk.', // 5  dark arms + crimson cross bottom
  '.k1Gkg11111gk1k.', // 6  1px left forearm gold dot + belt side corners
  '..k12kgGGGgk2k..', // 7  curved golden U-shaped waist belt
  '..k12k21232k2k..', // 8  lower cuirass below belt
  '..kkkk1k111k1k..', // 9  waist seam locking flush onto kusazuri
];

// Dynamic pose torso keeping full-width rounded dark pauldrons + horizontal gold shoulder bands
const ASHURA_BODY_NO_ARMS_MAP = [
  '..kkkkgkkkgkkk..', // 0  angled golden collar top
  '..k11gkgGgkg11k.', // 1  golden gorget bar
  '.k132k12321k12k.', // 2  full-width rounded dark pauldrons + upper chestplate
  '.kgGkk12R21kGgk.', // 3  horizontal gold shoulder bands + crimson cross top
  '..kk.k1rWr1k.k..', // 4  under-pauldron seam + glowing crimson 3x3 cross core
  '.....k12R21k....', // 5  crimson cross bottom
  '.....g11111g....', // 6  belt side corners
  '.....kgGGGgk....', // 7  curved golden U-shaped waist belt
  '.....k21232k....', // 8  lower cuirass below belt
  '.....k1k111k....', // 9  waist seam locking flush onto kusazuri
];

// 1:1 exact pixel transcription from user's attached image (16x9, rows 23..31): staggered 3-panel kusazuri w/ crimson dots, thick shin guards, flared boots
const ASHURA_LEGS_MAP = [
  '..kk123k233k21k.', // 0  three-panel obsidian kusazuri upper
  '.kkr2rkk222kkrk.', // 1  left (r2r) & right (r) crimson dots w/ crisp outer outline
  '..kkkk1kr2rk1kk.', // 2  center panel 1px lower w/ crimson dots (r2r)
  '...kkkk1kk11kkk.', // 3  kusazuri bottom hem
  '...k121k..kk2k..', // 4  upper greaves with clean leg gap
  '...k12k...k12kk.', // 5  obsidian shin guards
  '..k122k...k1123k', // 6  flared boot tops (left toe left, right toe right)
  '..k122k...k1111k', // 7  flared dark armored boots
  '..kkkkk...kkkkkk', // 8  crisp flat floor contact outline
];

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

// Dynamic pose torso keeping broad rounded bone-rimmed pauldrons matching idle silhouette
const SAND_BODY_NO_ARMS_MAP = [
  '.kwhdkkmkddmk.', // 0  bone-rimmed broad pauldrons + collar
  'kdmhhkddddkmmk', // 1  rounded mahogany shoulder domes
  'khhdkmhhohhdkh', // 2  lower pauldron rims + fiery solar core top
  '..k.kmhoyomk..', // 3  solar core mid
  '....kddddoddk.', // 4  dark chestplate lower
  '....kddmhmhk..', // 5  waist armor
  '....kddmhdk...', // 6  lower waist
  '....kkmddmk...', // 7  belt seam
  '..............', // 8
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

// ============================================================
// Per-Equipment Visual Anchor Registry
// Every new head, body, legs, or weapon MUST register its neck/chin,
// waist, hand, and grip anchor coordinates here so mixing any pieces
// across sets stays seamlessly aligned with zero gaps or overlaps.
// ============================================================

export interface HeadVisualAnchors {
  /** Bottom chin/neck-seam row relative to rig.headY (snaps flush onto body.collarSeamRelY) */
  chinBottomRelY: number;
  /** Optional horizontal nudge relative to rig.headX to center the chin/neck over collars */
  neckOffsetX: number;
}

const DEFAULT_HEAD_ANCHORS: HeadVisualAnchors = {
  chinBottomRelY: 1,
  neckOffsetX: 0,
};

const HEAD_VISUAL_ANCHORS: Record<string, HeadVisualAnchors> = {
  trav_head: { chinBottomRelY: 2, neckOffsetX: 0 },
  slime_head: { chinBottomRelY: 2, neckOffsetX: 0 },
  volc_head: { chinBottomRelY: 1, neckOffsetX: 0 },
  sand_head: { chinBottomRelY: 0, neckOffsetX: 0 },
  elder_head: { chinBottomRelY: 0, neckOffsetX: 0 },
  ashura_head: { chinBottomRelY: 1, neckOffsetX: 0 },
  seraph_head: { chinBottomRelY: 1, neckOffsetX: 0 },
};

export function getHeadVisualAnchors(headId: string | null | undefined): HeadVisualAnchors {
  if (!headId) return DEFAULT_HEAD_ANCHORS;
  return HEAD_VISUAL_ANCHORS[headId] ?? DEFAULT_HEAD_ANCHORS;
}

export interface BodyVisualAnchors {
  /** Collar band style drawn on top of torso/neck seam for trav_cloak */
  collarStyle: 'standard' | 'thin';
  /** Collar rectangle relative to rig.torsoX, rig.torsoY */
  neckCollar: [number, number, number, number];
  /** Target row relative to rig.torsoY where any head's chinBottomRelY snaps flush */
  collarSeamRelY: number;
  /** Bottom waist row relative to rig.torsoY (snaps flush right above legs.waistTopRelY) */
  waistBottomRelY: number;
  /** Optional bottom waist row specifically for dynamic (NO_ARMS) torso maps when different from idle */
  dynamicWaistBottomRelY?: number;
  /** Vertical offset applied to dynamic-pose arms/hands relative to default rig arms */
  armOffsetY: number;
  /** Scarf ribbon tail root relative to footX, footY (facing right) */
  scarfTailRoot: [number, number];
  /** Right-hand fist anchor for REST_SIDE weapons relative to rig.torsoX, rig.torsoY */
  weaponHandIdle: [number, number];
  /** Optional offset for back-mounted halo center relative to footX, footY (facing right) */
  haloOffset: [number, number];
  /** Horizontal offset applied to back-mounted tail relative to footX (facing right) */
  backTailOffsetX: number;
  /** Whether torso draws its own arms during idle pose */
  hasCustomIdleArms: boolean;
  /** Collar top Y relative to rig.torsoY */
  collarTopRelY: number;
  /** Whether torso already includes a high collar/black neck divider needing thin scarf drawn after head */
  usesHighCollar: boolean;
  /** Preferred outline color when this torso is worn */
  outlineHex: string;
}

const DEFAULT_BODY_ANCHORS: BodyVisualAnchors = {
  collarStyle: 'standard',
  neckCollar: [-4, -3, 7, 2],
  collarSeamRelY: -4,
  waistBottomRelY: 2,
  armOffsetY: 0,
  scarfTailRoot: [-4, -13],
  weaponHandIdle: [4, 1],
  haloOffset: [-1, -13],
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
    collarSeamRelY: -5,
    waistBottomRelY: 3,
    dynamicWaistBottomRelY: 3,
    armOffsetY: -2,
    scarfTailRoot: [-5, -15],
    weaponHandIdle: [4, 1],
    haloOffset: [-1, -13],
    backTailOffsetX: 0,
    hasCustomIdleArms: true,
    collarTopRelY: -5,
    usesHighCollar: true,
    outlineHex: OUTLINE_HEX,
  },
  sand_body: {
    collarStyle: 'thin',
    neckCollar: [-2, -5, 5, 1],
    collarSeamRelY: -6,
    waistBottomRelY: 3,
    dynamicWaistBottomRelY: 2,
    armOffsetY: -2,
    scarfTailRoot: [-5, -15],
    weaponHandIdle: [5, 1],
    haloOffset: [-1, -13],
    backTailOffsetX: 0,
    hasCustomIdleArms: true,
    collarTopRelY: -5,
    usesHighCollar: true,
    outlineHex: SAND_OUTLINE_HEX,
  },
  elder_body: {
    collarStyle: 'thin',
    neckCollar: [-2, -5, 5, 1],
    collarSeamRelY: -5,
    waistBottomRelY: 3,
    dynamicWaistBottomRelY: 3,
    armOffsetY: -2,
    scarfTailRoot: [-5, -15],
    weaponHandIdle: [4, 1],
    haloOffset: [-1, -13],
    backTailOffsetX: 0,
    hasCustomIdleArms: true,
    collarTopRelY: -5,
    usesHighCollar: true,
    outlineHex: OUTLINE_HEX,
  },
  ashura_body: {
    collarStyle: 'thin',
    neckCollar: [-2, -9, 5, 1],
    collarSeamRelY: -10,
    waistBottomRelY: 0,
    dynamicWaistBottomRelY: 2,
    armOffsetY: -5,
    scarfTailRoot: [-5, -19],
    weaponHandIdle: [5, -3],
    haloOffset: [-1, -18],
    backTailOffsetX: 0,
    hasCustomIdleArms: true,
    collarTopRelY: -9,
    usesHighCollar: true,
    outlineHex: OUTLINE_HEX,
  },
  seraph_body: {
    collarStyle: 'thin',
    neckCollar: [-2, -5, 5, 1],
    collarSeamRelY: -5,
    waistBottomRelY: 3,
    dynamicWaistBottomRelY: 3,
    armOffsetY: -2,
    scarfTailRoot: [-5, -15],
    weaponHandIdle: [4, 1],
    haloOffset: [-1, -13],
    backTailOffsetX: 0,
    hasCustomIdleArms: true,
    collarTopRelY: -5,
    usesHighCollar: true,
    outlineHex: OUTLINE_HEX,
  },
};

export interface LegsVisualAnchors {
  /** Top waist/belt row relative to rig.torsoY (body.waistBottomRelY snaps flush to waistTopRelY - 1) */
  waistTopRelY: number;
  /** Hip band fill color used when a heavy leg piece is paired with a light torso */
  hipSealColor?: string;
  /** Width of the hip band fill centered on rig.torsoX */
  hipSealWidth?: number;
}

const DEFAULT_LEGS_ANCHORS: LegsVisualAnchors = {
  waistTopRelY: 3,
};

const LEGS_VISUAL_ANCHORS: Record<string, LegsVisualAnchors> = {
  trav_legs: { waistTopRelY: 3 },
  slime_legs: { waistTopRelY: 3 },
  volc_legs: { waistTopRelY: 4, hipSealColor: '#21263c', hipSealWidth: 6 },
  sand_legs: { waistTopRelY: 3 },
  elder_legs: { waistTopRelY: 4, hipSealColor: '#184637', hipSealWidth: 8 },
  ashura_legs: { waistTopRelY: 1, hipSealColor: '#13141b', hipSealWidth: 8 },
  seraph_legs: { waistTopRelY: 4, hipSealColor: '#151929', hipSealWidth: 6 },
};

export function getLegsVisualAnchors(legsId: string | null | undefined): LegsVisualAnchors {
  if (!legsId) return DEFAULT_LEGS_ANCHORS;
  return LEGS_VISUAL_ANCHORS[legsId] ?? DEFAULT_LEGS_ANCHORS;
}

export interface WeaponVisualAnchors {
  /** Grip adjustment relative to the active torso's weaponHandIdle pixel during REST_SIDE */
  gripOffsetIdle: [number, number];
}

const DEFAULT_WEAPON_ANCHORS: WeaponVisualAnchors = {
  gripOffsetIdle: [0, 0],
};

const WEAPON_VISUAL_ANCHORS: Record<string, WeaponVisualAnchors> = {
  trav_sword: { gripOffsetIdle: [0, 0] },
  volc_sword: { gripOffsetIdle: [0, 0] },
  slime_sword: { gripOffsetIdle: [0, 0] },
  sand_sword: { gripOffsetIdle: [0, 0] },
  elder_staff: { gripOffsetIdle: [0, 0] },
  ashura_blade: { gripOffsetIdle: [0, 1] },
  seraph_sword_right: { gripOffsetIdle: [0, 0] },
};

export function getWeaponVisualAnchors(weaponId: string | null | undefined): WeaponVisualAnchors {
  if (!weaponId) return DEFAULT_WEAPON_ANCHORS;
  return WEAPON_VISUAL_ANCHORS[weaponId] ?? DEFAULT_WEAPON_ANCHORS;
}

export function getBodyVisualAnchors(bodyId: string | null | undefined): BodyVisualAnchors {
  if (!bodyId) return DEFAULT_BODY_ANCHORS;
  return BODY_VISUAL_ANCHORS[bodyId] ?? DEFAULT_BODY_ANCHORS;
}

export function getTorsoAttachOffsetY(
  bodyId: string | null | undefined,
  legsId: string | null | undefined,
  _pose: PlayerPoseKey = 'idle'
): number {
  const body = getBodyVisualAnchors(bodyId);
  const legs = getLegsVisualAnchors(legsId);
  // Always lock torso height to the exact same idle seam across ALL poses & mixed combos.
  // Eliminates vertical stretching/jumping when switching between idle, run, attack, and parry.
  return legs.waistTopRelY - 1 - body.waistBottomRelY;
}

function getHeadAttachOffsetY(headId: string | null, bodyId: string | null, rig: PoseRig): number {
  const body = getBodyVisualAnchors(bodyId);
  const head = getHeadVisualAnchors(headId);
  // Compute exact vertical snap so head.chinBottomRelY lands flush on body.collarSeamRelY
  return rig.torsoY + body.collarSeamRelY - (rig.headY + head.chinBottomRelY);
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
  '....12GCEYk..', // 11
  '....12GCCY1..', // 12
  '....122GY2k..', // 13
  '....112232k..', // 14
  '....121112k..', // 15
  '....k22322k..', // 16
];

const VOLC_LEGS_MAP = [
  '..11kk1...', // 17 black hip seam meets waist divider
  '..2Ckk2C..', // 18 legs w/ cyan knee dots + crisp black leg gap
  '.222kk22..', // 19 upper shin + crisp black leg gap
  '.233kk233.', // 20 lower shin highlight + crisp black leg gap
  '.GGYkkGGY.', // 21 gold boot toes/soles + crisp black leg gap
];

// ===== Seraphion Evolved Set (pixel-faithful to reference mockup) =====
const SERAPH_PAL: Record<string, string> = {
  k: '#090a12',
  '1': '#151929', // deep midnight navy shadow
  '2': '#232b45', // slate-navy armor mid
  '3': '#3b486e', // armor bevel highlight
  g: '#c98e26', // antique gold shadow
  G: '#e8b33d', // bright gold main
  Y: '#ffe066', // specular gold tip
  c: '#1f8fd8', // deep ice-cyan crystal shadow
  C: '#4cd5ff', // radiant ice-cyan crystal
  E: '#b6f6ff', // bright pale cyan highlight
  W: '#ffffff', // pure white crystal glint
};

// 12w x 10h placed at (headX - 6, headY - 8): row 8 = chin seam flush onto body.collarSeamRelY
const SERAPH_HEAD_MAP = [
  '..Y.....Y...', // 0  crown outer tips
  '..G..Y..G...', // 1  3-pronged royal crown
  '..G.gGg.G...', // 2  crown prongs
  '..gGGYGGg...', // 3  solid gold crown band
  '...k2232k...', // 4  dark navy helm top
  '...k2CEEC...', // 5  horizontal glowing cyan eye slit
  '...k2232k...', // 6  helm cheek/jaw
  '...k12231...', // 7  helm chin
  '....kkkkk...', // 8  crisp black neck divider
];

// 13w x 9h placed at (torsoX - 7, torsoY - 5): cyan shoulder crystal spikes + gold pauldrons + round ice-blue chest core
const SERAPH_BODY_MAP = [
  '.W...kkk...W.', // 8  cyan crystal spike tips rising above pauldrons
  '.CEg.1C1.gEC.', // 9  shoulder crystals + cyan collar accent
  '.gGYk2G2kYGg.', // 10 gold shoulder pauldrons + chest core top rim
  '..11kGWEGk1..', // 11 gold-rimmed ice-blue crystal core mid
  '..1k1gCECg1..', // 12 near left arm w/ black crease + core lower
  '..1k12gGg2k..', // 13 near left arm + gold waist trim
  '..2gk1gGg1k2.', // 14 near gauntleted fist + gold belt + far right arm
  '..22k21112k2.', // 15 arm bottom + waist shadow
  '..kkkk223kkk.', // 16 crisp black waist-to-leg divider
];

const SERAPH_BODY_NO_ARMS_MAP = [
  '.W...kkk...W.', // 8
  '.CEg.1C1.gEC.', // 9
  '.gGYk2G2kYGg.', // 10
  '....1GWEGk...', // 11
  '....1gCECg...', // 12
  '....12gGg2...', // 13
  '....11gGg1...', // 14
  '....121112...', // 15
  '....k2232k...', // 16
];

// 10w x 5h placed at (torsoX - 4, torsoY + 4) for idle
const SERAPH_LEGS_MAP = [
  '..11kk11..', // 17 hip seam
  '..2Ckk2C..', // 18 cyan knee crystals
  '.2E2kk2E2.', // 19 pale cyan shin glint
  '.232kk232.', // 20 lower shin bevel
  '.gGYkkGGY.', // 21 gold boot toes/soles
];

// 14w x 8h placed at (rig.torsoX - 7, rig.torsoY + 2) => y = 26..33 (row 7 = k on y=33!)
const SERAPH_LEGS_POSES: Record<Exclude<PlayerPoseKey, 'idle'>, string[]> = {
  run1: [
    '..............',
    '...k112g21k...',
    '..k12Ck1EC2k..',
    '.k122k..k233k.',
    'k112k....k2C3k',
    'k22k.....k233k',
    'kgGk.....kGGYY',
    'kkk......kkkkk',
  ],
  run2: [
    '...k112g21k...',
    '...k112g21k...',
    '...k11k2EC2k..',
    '...k1Ck.k233k.',
    '...k12k.kGGYY.',
    '...k22k..kkk..',
    '...kgGY.......',
    '...kkkk.......',
  ],
  run3: [
    '..............',
    '...k112g21k...',
    '..k2ECk1121k..',
    '.k233k..k11Ck.',
    'k2C3k....k112k',
    'k222k....k122k',
    'kgGk.....kGGYY',
    'kkk......kkkkk',
  ],
  run4: [
    '...k112g21k...',
    '...k112g21k...',
    '...k23k11C2k..',
    '...k2Ek.k112k.',
    '...k23k.kGGYY.',
    '...k23k..kkk..',
    '...kGGYY......',
    '...kkkkk......',
  ],
  jump: [
    '..............',
    '...k112g21k...',
    '..k12Ck1EC2k..',
    '.k122k.k233k..',
    '.kgGYk.kGGYk..',
    '..kkk...kkk...',
    '..............',
    '..............',
  ],
  attack: [
    '..............',
    '...k112g21k...',
    '..k12Ck1EC2k..',
    '.k122k..k233k.',
    'k1C2k....k2C3k',
    'k223k....k233k',
    'kgGYk....kGGYY',
    'kkkkk....kkkkk',
  ],
  parry: [
    '..............',
    '...k112g21k...',
    '..k12Ck1EC2k..',
    '..k122k.k233k.',
    '..k2C3k.k2C3k.',
    '..k223k.k233k.',
    '..kgGYk.kGGYk.',
    '..kkkkk.kkkkk.',
  ],
  plunge: [
    '..............',
    '...k112g21k...',
    '..k12Ck1EC2k..',
    '..k122k.k233k.',
    '..k22k..k233k.',
    '..kgGk..kGGYk.',
    '...kk....kkk..',
    '..............',
  ],
};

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
  const headYOff = getHeadAttachOffsetY(headId, bodyId, rig);
  const headXOff = getHeadVisualAnchors(headId).neckOffsetX;
  const hx = rig.headX + headXOff - 3;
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
    plotMap(g, rig.headX + headXOff - 6, rig.headY + headYOff - 7, VOLC_HEAD_MAP);
  } else if (headId === 'seraph_head') {
    // Golden 3-pronged royal crown helm with glowing cyan visor slit matching reference mockup
    plotMap(g, rig.headX + headXOff - 6, rig.headY + headYOff - 7, SERAPH_HEAD_MAP, SERAPH_PAL);
  } else if (headId === 'sand_head') {
    // 1:1 reference extraction: curved bone horns, mahogany dome, both glowing orange-amber eyes, vertical black slit
    plotMap(g, rig.headX + headXOff - 6, rig.headY + headYOff - 7, SAND_HEAD_MAP, SAND_PAL);
  } else if (headId === 'elder_head') {
    // 1:1 emerald hood with gold diadem, pitch-black face void, and single glowing white eye pixel
    plotMap(g, rig.headX + headXOff - 5, rig.headY + headYOff - 7, ELDER_HEAD_MAP, ELDER_PAL);
  } else if (headId === 'ashura_head') {
    // 1:1 compact Ashura kabuto (16x9): bottom chin row (8) snaps flush onto body.collarSeamRelY
    plotMap(g, rig.headX + headXOff - 8, rig.headY + headYOff - 7, ASHURA_HEAD_MAP, ASHURA_PAL);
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

// Pose-specific pixel-art leg/skirt/robe maps matching idle volume & detail across all 6 sets
// STRICT GROUNDING CONTRACT:
//   Grounded poses (run1, run2, run3, run4, attack, parry) ALWAYS land their bottom sole row `k` on y = 33 (ANCHOR_Y - 1)!
//   `legsRig` for run2/run4 stays at y = 24 (NOT bobbed up!) while the torso/head bob UP 1px, bridged cleanly by row 0 (`y = 26`).
//   Airborne poses (jump, plunge) intentionally lift boots ~2px above ground line (y = 30..31).

const TRAV_PAL: Record<string, string> = {
  k: '#090a12',
  '1': '#232c40', // dark trouser shadow (back leg)
  '2': '#384866', // mid trouser (front leg)
  '3': '#52688e', // trouser highlight (front leg)
  b: '#4e3a28', // dark leather boot (back leg)
  B: '#785838', // mid leather boot (front leg)
  L: '#9c7852', // boot highlight (front leg)
};

// 14w x 8h placed at (rig.torsoX - 7, rig.torsoY + 2) => y = 26..33 (row 0 seals -1px bob, row 7 = k on y=33!)
const TRAV_LEGS_POSES: Record<Exclude<PlayerPoseKey, 'idle'>, string[]> = {
  // Wide stride A: bright front leg kicks far RIGHT, dark back leg pushes far LEFT
  run1: [
    '..............',
    '...k122232k...',
    '..k122k1232k..',
    '.k121k..k233k.',
    'k11k.....k232k',
    'kbbk.....kBBBk',
    'kbbk.....kBBLL',
    'kkk......kkkkk',
  ],
  // Passing A (torso bobs UP -1px): dark back leg planted straight on y=33, bright front knee tucked HIGH
  run2: [
    '...k122232k...',
    '...k122232k...',
    '...k11k2332k..',
    '...k11k.kBBBk.',
    '...k11k.kBBLL.',
    '...kbbk..kkk..',
    '...kbbL.......',
    '...kkkk.......',
  ],
  // Wide stride B: SWAPPED! dark back leg kicks far RIGHT, bright front leg pushes far LEFT
  run3: [
    '..............',
    '...k122232k...',
    '..k232k1121k..',
    '.k232k..k112k.',
    'k22k.....k111k',
    'kBBk.....kbbbk',
    'kBBk.....kbbLL',
    'kkk......kkkkk',
  ],
  // Passing B (torso bobs UP -1px): bright front leg planted straight on y=33, dark back knee tucked HIGH
  run4: [
    '...k122232k...',
    '...k122232k...',
    '...k23k1121k..',
    '...k23k.kbbbk.',
    '...k23k.kbbLL.',
    '...kBBk..kkk..',
    '...kBBLL......',
    '...kkkkk......',
  ],
  jump: [
    '..............',
    '...k122232k...',
    '..k121k1232k..',
    '.k121k.k232k..',
    '.kbbbk.kBBLLk.',
    '..kkk...kkkk..',
    '..............',
    '..............',
  ],
  attack: [
    '..............',
    '...k122232k...',
    '..k122k1232k..',
    '.k121k..k233k.',
    'k121k....k232k',
    'kbBbk....kBBBk',
    'kbbbL....kBBLL',
    'kkkkk....kkkkk',
  ],
  parry: [
    '..............',
    '...k122232k...',
    '..k122k1232k..',
    '..k121k.k232k.',
    '..k121k.k232k.',
    '..kbBbk.kBBBk.',
    '..kbbLk.kBBLL.',
    '..kkkkk.kkkkk.',
  ],
  plunge: [
    '..............',
    '...k122232k...',
    '..k122k1232k..',
    '..k121k.k23k..',
    '..k121k.k23k..',
    '..kbbbk.kBBL..',
    '...kkk...kkk..',
    '..............',
  ],
};

// 14w x 8h placed at (rig.torsoX - 7, rig.torsoY + 2) => y = 26..33 (row 7 = k on y=33!)
const VOLC_LEGS_POSES: Record<Exclude<PlayerPoseKey, 'idle'>, string[]> = {
  run1: [
    '..............',
    '...k112231k...',
    '..k12Ck12C2k..',
    '.k122k..k233k.',
    'k112k....k233k',
    'k22k.....k233k',
    'kGGk.....kGGYY',
    'kkk......kkkkk',
  ],
  run2: [
    '...k112231k...',
    '...k112231k...',
    '...k11k23C2k..',
    '...k1Ck.k233k.',
    '...k12k.kGGYY.',
    '...k22k..kkk..',
    '...kGGY.......',
    '...kkkk.......',
  ],
  run3: [
    '..............',
    '...k112231k...',
    '..k23Ck1121k..',
    '.k233k..k11Ck.',
    'k233k....k112k',
    'k222k....k122k',
    'kGGk.....kGGYY',
    'kkk......kkkkk',
  ],
  run4: [
    '...k112231k...',
    '...k112231k...',
    '...k23k11C2k..',
    '...k2Ck.k112k.',
    '...k23k.kGGYY.',
    '...k23k..kkk..',
    '...kGGYY......',
    '...kkkkk......',
  ],
  jump: [
    '..............',
    '...k112231k...',
    '..k12Ck12C2k..',
    '.k122k.k233k..',
    '.kGGYk.kGGYk..',
    '..kkk...kkk...',
    '..............',
    '..............',
  ],
  attack: [
    '..............',
    '...k112231k...',
    '..k12Ck12C2k..',
    '.k122k..k233k.',
    'k122k....k233k',
    'k223k....k233k',
    'kGGYk....kGGYY',
    'kkkkk....kkkkk',
  ],
  parry: [
    '..............',
    '...k112231k...',
    '..k12Ck12C2k..',
    '..k122k.k233k.',
    '..k223k.k233k.',
    '..k223k.k233k.',
    '..kGGYk.kGGYk.',
    '..kkkkk.kkkkk.',
  ],
  plunge: [
    '..............',
    '...k112231k...',
    '..k12Ck12C2k..',
    '..k122k.k233k.',
    '..k22k..k233k.',
    '..kGGk..kGGYk.',
    '...kk....kkk..',
    '..............',
  ],
};

// 14w x 8h placed at (rig.torsoX - 7, rig.torsoY + 2) => y = 26..33 (row 7 = k on y=33!)
const SAND_LEGS_POSES: Record<Exclude<PlayerPoseKey, 'idle'>, string[]> = {
  run1: [
    '..............',
    '...kdkmhkmmk..',
    '..kddkkdkmh...',
    '.khwkk..kmwk..',
    'kddhk....kmmhk',
    'kddhk....kdmhk',
    'kdmhk....kdmhk',
    'kkkk.....kkkkk',
  ],
  run2: [
    '...kdkmhkmmk..',
    '...kdkmhkmmk..',
    '...kddk.kmwk..',
    '...khwk.kmmhk.',
    '...kddk.kdmhk.',
    '...kddk..kkk..',
    '...kdmh.......',
    '...kkkk.......',
  ],
  run3: [
    '..............',
    '...kdkmhkmmk..',
    '..kmhkkddkk...',
    '.kmwkk..khwk..',
    'kmmhk....kddhk',
    'kdmhk....kddhk',
    'kdmhk....kdmhk',
    'kkkk.....kkkkk',
  ],
  run4: [
    '...kdkmhkmmk..',
    '...kdkmhkmmk..',
    '...kmhk.khwk..',
    '...kmwk.kddhk.',
    '...kmmk.kdmhk.',
    '...kmmk..kkk..',
    '...kdmhk......',
    '...kkkkk......',
  ],
  jump: [
    '..............',
    '...kdkmhkmmk..',
    '..kddkkdkmhk..',
    '.khwkk.kmwkk..',
    '.kmmhk.kdmhk..',
    '..kkkk..kkkk..',
    '..............',
    '..............',
  ],
  attack: [
    '..............',
    '...kdkmhkmmk..',
    '..kddkkdkmhk..',
    '.khwkk..kmwk..',
    'kmmhk....kmhk.',
    'kmddk....kmmh.',
    'kdmhk....kdmh.',
    'kkkkk....kkkk.',
  ],
  parry: [
    '..............',
    '...kdkmhkmmk..',
    '..kddkkdkmhk..',
    '..khwk..kmwk..',
    '..kmmhk.kmmhk.',
    '..kmddk.kdmhk.',
    '..kdmhk.kdmhk.',
    '..kkkkk.kkkkk.',
  ],
  plunge: [
    '..............',
    '...kdkmhkmmk..',
    '..kddkkdkmhk..',
    '..khwk..kmwk..',
    '..kmmhk.kdmhk.',
    '..kdmhk.kdmhk.',
    '...kkk...kkk..',
    '..............',
  ],
};

// 14w x 8h placed at (rig.torsoX - 7, rig.torsoY + 2) => y = 26..33 (row 7 = k on y=33!)
const ELDER_LEGS_POSES: Record<Exclude<PlayerPoseKey, 'idle'>, string[]> = {
  run1: [
    '..............',
    '..k22g22g22k..',
    '..k23G33G32k..',
    '.k23G323G323k.',
    'kgGGk2YYkGGGgk',
    'kgggk...kGGggk',
    'kgYg.....kGYkk',
    'kkk......kkkk.',
  ],
  run2: [
    '..k22g22g22k..',
    '..k22g22g22k..',
    '..k23G33G32k..',
    '..k23G33G323k.',
    '..kgGGkYYGGGk.',
    '..k11k..kGYgk.',
    '..kgYg...kkk..',
    '..kkkk........',
  ],
  run3: [
    '..............',
    '..k22g22g22k..',
    '..k23G33G32k..',
    '.k23G323G323k.',
    'kgGGk2YYkGGGgk',
    'kGGgk...kggggk',
    'kGYk.....kgYg.',
    'kkk......kkkk.',
  ],
  run4: [
    '..k22g22g22k..',
    '..k22g22g22k..',
    '..k23G33G32k..',
    '..k23G33G323k.',
    '..kgGGkYYGGGk.',
    '..k11k..kgYgk.',
    '..kGYk...kkk..',
    '..kkkk........',
  ],
  jump: [
    '..............',
    '..k22g22g22k..',
    '..k23G33G32k..',
    '.k23G333G323k.',
    'kgGGkYYYYkGGgk',
    '.k11k1kk1k11k.',
    '..kGYk..kYGk..',
    '..kkkk..kkkk..',
  ],
  attack: [
    '..............',
    '..k22g22g22k..',
    '..k23G33G32k..',
    '.k23G323G323k.',
    'kgGGk2YY2kGGgk',
    'k111k....k111k',
    'kGYgk....kGGYk',
    'kkkkk....kkkkk',
  ],
  parry: [
    '..............',
    '..k22g22g22k..',
    '..k23G33G32k..',
    '..k23G33G32k..',
    '.kgGGkYYkGGgk.',
    '..k11k..k11k..',
    '..kGYk..kGYk..',
    '..kkkk..kkkk..',
  ],
  plunge: [
    '..............',
    '..k22g22g22k..',
    '..k23G33G32k..',
    '.k23G333G323k.',
    '.kgGGkYYkGGgk.',
    '..k11k..k11k..',
    '..kGYk..kYGk..',
    '..kkkk..kkkk..',
  ],
};

// 16w x 10h placed at (rig.torsoX - 8, rig.torsoY + 0) => y = 24..33 (row 0 seals -1px bob, row 9 = k on y=33!)
const ASHURA_LEGS_POSES: Record<Exclude<PlayerPoseKey, 'idle'>, string[]> = {
  run1: [
    '................',
    '..kk123k233k21k.',
    '.kkr2rkk222kkrk.',
    'kkkk11kr2rk11kk.',
    '..kkk1kk11kkkk..',
    '.k121k....kk23k.',
    'k112k......k123k',
    'k111k......k1123',
    'k111k......k111k',
    'kkkk.......kkkkk',
  ],
  run2: [
    '..kk123k233k21k.',
    '..kk123k233k21k.',
    '.kkr2rkk222kkrk.',
    '..kkkk1kr2rk1kk.',
    '...kkk1kk11kkk..',
    '...k111k.kk33k..',
    '...k111k.k2333k.',
    '...k112k..kkkk..',
    '...k111k........',
    '...kkkkk........',
  ],
  run3: [
    '................',
    '..kk123k233k21k.',
    '.kkr2rkk222kkrk.',
    '.kkkk1kr2rk11kkk',
    '..kkk1kk11kkkk..',
    '.k232k....kk11k.',
    'k123k......k111k',
    'k112k......k112k',
    'k111k......k111k',
    'kkkk.......kkkkk',
  ],
  run4: [
    '..kk123k233k21k.',
    '..kk123k233k21k.',
    '.kkr2rkk222kkrk.',
    '..kkkk1kr2rk1kk.',
    '...kkk1kk11kkk..',
    '...k331k.k111k..',
    '...k233k.k1122k.',
    '...k111k..kkkk..',
    '...k111k........',
    '...kkkkk........',
  ],
  jump: [
    '................',
    '..kk123k233k21k.',
    '.kkr2rkk222kkrk.',
    '.kkkk1kr2rk11kk.',
    '..kkk1kk11kkkk..',
    '.k121k...kk23k..',
    'k122k....k1223k.',
    'k1222k...k1111k.',
    '.kkkkk...kkkkkk.',
    '................',
  ],
  attack: [
    '................',
    '..kk123k233k21k.',
    '.kkr2rkk222kkrk.',
    'kkkk11kr2rk11kk.',
    '..kkk1kk11kkkk..',
    '..k121k...kk2k..',
    '.k122k.....k123k',
    'k1222k.....k1123',
    'k1221k.....k111k',
    'kkkkk......kkkkk',
  ],
  parry: [
    '................',
    '..kk123k233k21k.',
    '.kkr2rkk222kkrk.',
    '..kkkk1kr2rk1kk.',
    '...kkkk1kk11kkk.',
    '...k121k..kk2k..',
    '...k12k...k12kk.',
    '..k122k...k1123k',
    '..k122k...k1111k',
    '..kkkkk...kkkkkk',
  ],
  plunge: [
    '................',
    '..kk123k233k21k.',
    '.kkr2rkk222kkrk.',
    '..kkkk1kr2rk1kk.',
    '...kkk1kk11kkk..',
    '..k121k..kk23k..',
    '..k122k..k1223k.',
    '..k122k..k1111k.',
    '..kkkkk..kkkkkk.',
    '................',
  ],
};

// 14w x 8h placed at (rig.torsoX - 7, rig.torsoY + 2) => y = 26..33 (row 7 = k strictly on y=33!)
const SLIME_LEGS_POSES: Record<Exclude<PlayerPoseKey, 'idle'>, string[]> = {
  run1: [
    '..............',
    '...kbtthhbtk..',
    '..kbttkbtthtk.',
    '.kbttk..ktthk.',
    'kbbtk....ktthk',
    'kbbtk....ktthk',
    'kbbtk....ktbbw',
    'kkkk.....kkkkk',
  ],
  run2: [
    '...kbtthhbtk..',
    '...kbtthhbtk..',
    '...kbbkktthwk.',
    '...kbbk.ktthwk',
    '...kbbk.kbbtw.',
    '...kbbk..kkk..',
    '...kbbw.......',
    '...kkkk.......',
  ],
  run3: [
    '..............',
    '...kbtthhbtk..',
    '..kthhkkbbtk..',
    '.ktthk..kbbtk.',
    'ktthk....kbbtk',
    'ktthk....kbbtk',
    'kbbtk....kbbtw',
    'kkkk.....kkkkk',
  ],
  run4: [
    '...kbtthhbtk..',
    '...kbtthhbtk..',
    '...ktthkbbtk..',
    '...ktth.kbbtw.',
    '...kbbt.kbbtw.',
    '...kbbt..kkk..',
    '...kbbw.......',
    '...kkkk.......',
  ],
  jump: [
    '..............',
    '...kbtthhbtk..',
    '..kbttkbtthtk.',
    '.kbttk.ktthwk.',
    '.kbttk.ktthwk.',
    '.kbbtk.ktbbwk.',
    '..kkk...kkkk..',
    '..............',
  ],
  attack: [
    '..............',
    '...kbtthhbtk..',
    '..kbttkbtthtk.',
    '.kbttk..ktthk.',
    'kbttk....ktthk',
    'kbttk....ktwwk',
    'kbbtk....kbbww',
    'kkkkk....kkkkk',
  ],
  parry: [
    '..............',
    '...kbtthhbtk..',
    '..kbttkbtthtk.',
    '..kbttk.ktthk.',
    '..kbttk.ktthk.',
    '..kbttk.ktthk.',
    '..kbbwk.kbbwk.',
    '..kkkkk.kkkkk.',
  ],
  plunge: [
    '..............',
    '...kbtthhbtk..',
    '..kbttkbtthtk.',
    '..kbttk.ktthk.',
    '..kbttk.ktthk.',
    '..kbbtk.kbbwk.',
    '...kkk...kkk..',
    '..............',
  ],
};

function drawSlimeLegsPoseMap(g: CanvasRenderingContext2D, ox: number, oy: number, rows: string[]) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      if (ch === 'k') {
        px(g, ox + c, oy + r, 1, 1, '#090a12');
      } else if (ch === 'b') {
        px(g, ox + c, oy + r, 1, 1, SKIN_DARK);
        pxAlpha(g, ox + c, oy + r, 1, 1, '#1a7d79', 0.68);
      } else if (ch === 't') {
        px(g, ox + c, oy + r, 1, 1, SKIN_MID);
        pxAlpha(g, ox + c, oy + r, 1, 1, '#28b8ac', 0.56);
      } else if (ch === 'h') {
        px(g, ox + c, oy + r, 1, 1, SKIN_LIGHT);
        pxAlpha(g, ox + c, oy + r, 1, 1, '#69eee2', 0.72);
      } else if (ch === 'w') {
        px(g, ox + c, oy + r, 1, 1, SKIN_LIGHT);
        pxAlpha(g, ox + c, oy + r, 1, 1, '#e6ffff', 0.88);
      }
    }
  }
}

function drawLegs(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  legsId: string | null,
  pose: PlayerPoseKey = 'idle',
  bodyId: string | null = null
) {
  const legsAnchor = getLegsVisualAnchors(legsId);
  const bodyUsesHighCollar = getBodyVisualAnchors(bodyId).usesHighCollar;
  if (pose === 'idle' && legsAnchor.hipSealColor && legsAnchor.hipSealWidth && !bodyUsesHighCollar) {
    const hw = legsAnchor.hipSealWidth;
    px(g, rig.torsoX - Math.floor(hw / 2), rig.torsoY + 3, hw, 1, legsAnchor.hipSealColor);
    px(g, rig.torsoX - 1, rig.torsoY + 3, 2, 1, '#090a12');
  }
  if (legsId === 'volc_legs') {
    if (pose === 'idle') {
      plotMap(g, rig.torsoX - 4, rig.torsoY + 4, VOLC_LEGS_MAP);
    } else {
      plotMap(g, rig.torsoX - 7, rig.torsoY + 2, VOLC_LEGS_POSES[pose]);
    }
    return;
  }
  if (legsId === 'seraph_legs') {
    if (pose === 'idle') {
      plotMap(g, rig.torsoX - 4, rig.torsoY + 4, SERAPH_LEGS_MAP, SERAPH_PAL);
    } else {
      plotMap(g, rig.torsoX - 7, rig.torsoY + 2, SERAPH_LEGS_POSES[pose], SERAPH_PAL);
    }
    return;
  }
  if (legsId === 'sand_legs') {
    if (pose === 'idle') {
      plotMap(g, rig.torsoX - 4, rig.torsoY + 3, SAND_LEGS_MAP, SAND_PAL);
    } else {
      plotMap(g, rig.torsoX - 7, rig.torsoY + 2, SAND_LEGS_POSES[pose], SAND_PAL);
    }
    return;
  }
  if (legsId === 'elder_legs') {
    if (pose === 'idle') {
      plotMap(g, rig.torsoX - 6, rig.torsoY + 3, ELDER_LEGS_MAP, ELDER_PAL);
    } else {
      plotMap(g, rig.torsoX - 7, rig.torsoY + 2, ELDER_LEGS_POSES[pose], ELDER_PAL);
    }
    return;
  }
  if (legsId === 'ashura_legs') {
    if (pose === 'idle') {
      plotMap(g, rig.torsoX - 8, rig.torsoY + 1, ASHURA_LEGS_MAP, ASHURA_PAL);
    } else {
      plotMap(g, rig.torsoX - 8, rig.torsoY + 0, ASHURA_LEGS_POSES[pose], ASHURA_PAL);
    }
    return;
  }
  if (legsId === 'trav_legs' && pose !== 'idle') {
    plotMap(g, rig.torsoX - 7, rig.torsoY + 2, TRAV_LEGS_POSES[pose], TRAV_PAL);
    return;
  }
  if (legsId === 'slime_legs' && pose !== 'idle') {
    drawSlimeLegsPoseMap(g, rig.torsoX - 7, rig.torsoY + 2, SLIME_LEGS_POSES[pose]);
    return;
  }

  const drawOneLeg = (leg: [number, number, number, number], isFront: boolean) => {
    const [x1, y1, x2, y2Raw] = leg;
    // Keep idle boot fill ending at y=32 so applyCrispOutline lands the black sole strictly on y=33 (no 1px sink below run/attack/parry!)
    const y2 = y2Raw - 1;
    if (legsId === 'trav_legs') {
      // Dark trousers + leather boot (idle)
      drawLimb(g, x1, y1, x2, y2 - 1, 2, isFront ? '#384866' : '#232c40');
      drawLimb(g, x2, y2 - 1, x2, y2, 2, isFront ? '#785838' : '#4e3a28');
      px(g, x2, y2 + 1, 3, 1, isFront ? '#9c7852' : '#5e4631');
    } else if (legsId === 'slime_legs') {
      // Idle translucent aqua jelly legs (sole lands strictly on y=33)
      drawLimb(g, x1, y1 + 1, x2, y2, 2, isFront ? SKIN_MID : SKIN_DARK);
      px(g, x2, y2 + 1, 3, 1, isFront ? SKIN_MID : SKIN_DARK);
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
            pxAlpha(g, lx + dx, ly + dy, 1, 1, isFront ? '#28b8ac' : '#1a7d79', isFront ? 0.56 : 0.62);
          }
        }
      }
      if (isFront) {
        const midX = Math.round((x1 + x2) * 0.5);
        const midY = Math.round((y1 + y2) * 0.5);
        pxAlpha(g, midX + 1, midY, 1, 1, '#8cfaf0', 0.85);
      }
      pxAlpha(g, x2, y2, 2, 1, isFront ? '#28b8ac' : '#1a7d79', 0.68);
      pxAlpha(g, x2, y2 + 1, 3, 1, isFront ? '#1a7d79' : '#115e5d', 0.78);
      pxAlpha(g, x2 + 1, y2, 1, 1, '#8cfaf0', isFront ? 0.9 : 0.72);
      pxAlpha(g, x2 + 2, y2 + 1, 1, 1, '#e6ffff', isFront ? 0.94 : 0.74);
    } else {
      // Bare legs (skin tone) below white briefs
      drawLimb(g, x1, y1 + 1, x2, y2, 2, isFront ? SKIN_MID : SKIN_DARK);
      px(g, x2, y2 + 1, 3, 1, isFront ? SKIN_MID : SKIN_DARK);
    }
  };

  // Back leg first
  drawOneLeg(rig.backLeg, false);
  // Seamless hip/pelvis seal between back & front legs
  if (!legsId || legsId === 'slime_legs') {
    px(g, rig.torsoX - 3, rig.torsoY + 2, 6, 3, UNDER_DARK);
    px(g, rig.torsoX - 2, rig.torsoY + 2, 5, 2, UNDER_LIGHT);
    px(g, rig.torsoX - 3, rig.torsoY + 2, 6, 1, '#dce5f4');
    if (legsId === 'slime_legs') {
      pxAlpha(g, rig.torsoX - 3, rig.torsoY + 2, 6, 3, '#28b8ac', 0.56);
      pxAlpha(g, rig.torsoX - 3, rig.torsoY + 2, 6, 1, '#115e5d', 0.52);
    }
  } else if (legsId === 'trav_legs') {
    px(g, rig.torsoX - 3, rig.torsoY + 3, 6, 2, '#232c40');
    px(g, rig.torsoX - 2, rig.torsoY + 3, 4, 1, '#384866');
  }
  drawOneLeg(rig.frontLeg, true);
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
  } else if (bodyId === 'seraph_body') {
    // Seraphion evolved armor: cyan crystal shoulder spikes, gold pauldrons, round ice-blue chest crystal core
    plotMap(
      g,
      rig.torsoX - 7,
      rig.torsoY - 5,
      pose === 'idle' ? SERAPH_BODY_MAP : SERAPH_BODY_NO_ARMS_MAP,
      SERAPH_PAL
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
  } else if (bodyId === 'elder_body') {
    // 1:1 emerald mage chestplate with upturned wing pauldrons & radiant emerald prism core
    plotMap(
      g,
      rig.torsoX - 7,
      rig.torsoY - 5,
      pose === 'idle' ? ELDER_BODY_MAP : ELDER_BODY_NO_ARMS_MAP,
      ELDER_PAL
    );
  } else if (bodyId === 'ashura_body') {
    // 1:1 exact pixel transcription (16x10): exact same height in idle & dynamic poses (no extra stretched skirt rows!)
    plotMap(
      g,
      rig.torsoX - 8,
      rig.torsoY - 9,
      pose === 'idle' ? ASHURA_BODY_MAP : ASHURA_BODY_NO_ARMS_MAP,
      ASHURA_PAL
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
          pxAlpha(g, ax + dx, ay + dy, 1, 1, isFront ? '#28b8ac' : '#1a7d79', isFront ? 0.56 : 0.62);
        }
      }
    }
    pxAlpha(g, x2, y2, 2, 2, isFront ? '#4fe0d2' : '#115e5d', 0.64);
    if (isFront) {
      pxAlpha(g, x1, y1, 1, 1, '#8cfaf0', 0.88);
      pxAlpha(g, x2 + 1, y2, 1, 1, '#e6ffff', 0.88);
    }
    return;
  }
  let col = isFront ? SKIN_MID : SKIN_DARK;
  let shade = isFront ? SKIN_DARK : SKIN_DARK;
  let handCol = isFront ? SKIN_LIGHT : SKIN_DARK;
  let trimCol: string | null = null;
  if (bodyId === 'trav_body') {
    col = isFront ? '#445e8c' : '#273854';
    shade = '#23334f';
    handCol = isFront ? '#9c7852' : '#5e4631';
  } else if (bodyId === 'volc_body') {
    col = isFront ? '#38415e' : '#21263c';
    shade = '#21263c';
    handCol = isFront ? '#556589' : '#38415e';
    trimCol = '#cc9436';
  } else if (bodyId === 'seraph_body') {
    col = isFront ? '#232b45' : '#151929';
    shade = '#151929';
    handCol = isFront ? '#3b486e' : '#232b45';
    trimCol = '#e8b33d';
  } else if (bodyId === 'sand_body') {
    col = isFront ? '#6d4235' : '#442723';
    shade = '#442723';
    handCol = isFront ? '#a3714f' : '#6d4235';
    trimCol = '#c4ac88';
  } else if (bodyId === 'elder_body') {
    col = isFront ? '#286e54' : '#184637';
    shade = '#0b221c';
    handCol = isFront ? '#d6b03c' : '#8c6c1e';
    trimCol = '#d6b03c';
  } else if (bodyId === 'ashura_body') {
    col = isFront ? '#26262d' : '#13141b';
    shade = '#13141b';
    handCol = isFront ? '#383743' : '#13141b';
    trimCol = '#e0ae4c';
  }
  // Thick 2px forearm with shadowed underside + crisp 2x2 armored gauntlet fist & cuff trim
  drawLimb(g, x1, y1 + 1, x2, y2 + 1, 2, shade);
  drawLimb(g, x1, y1, x2, y2, 2, col);
  px(g, x2, y2, 2, 2, handCol);
  if (isFront && trimCol) {
    // Subtle gauntlet cuff dot matching each armor's idle trim
    px(g, x2, y2, 1, 1, trimCol);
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
  isMoving = false,
  legsId?: string | null,
  pose: PlayerPoseKey = 'idle'
) {
  const f = facing >= 0 ? 1 : -1;
  const [rx, ry] = getBodyVisualAnchors(bodyId).scarfTailRoot;
  const torsoOffY = legsId !== undefined ? getTorsoAttachOffsetY(bodyId, legsId, pose) : 0;
  const baseX = footX + rx * f;
  const baseY = footY + ry + torsoOffY;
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

/**
 * Elder Core Phase-2 floating azure crystal core accessory:
 * Tall razor-sharp faceted azure diamond crystal encircled by a delicate 1px tilted golden halo ring.
 * Blocky cross aura removed for crisp high-resolution pixel readability.
 */
export function drawFloatingElderCore(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  footY: number,
  facing: number,
  nowMs: number,
  primaryColor = '#40d6ff',
  accentColor = '#ffef8a'
) {
  const f = facing >= 0 ? 1 : -1;
  const bob = Math.sin(nowMs * 0.0042) * 1.4;
  const cx = Math.round(centerX - f * 14);
  const cy = Math.round(footY - 20 + bob);
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0075);

  const deepAzure = '#0d3b66';
  const brightAzure = pulse > 0.35 ? '#c8f6ff' : '#85e8ff';
  const specWhite = pulse > 0.2 ? '#ffffff' : '#d8f9ff';
  const goldDark = '#8c6c1e';
  const goldMid = '#d6b03c';
  const goldTip = accentColor;

  // 1. Back arc of delicate 1px tilted golden halo ring (behind crystal)
  const backRing: Array<[number, number, string]> = [
    [-6, -1, goldMid],
    [-5, -2, goldMid],
    [-4, -2, goldTip],
    [-3, -3, goldDark],
    [-2, -3, goldDark],
    [2, -3, goldDark],
    [3, -3, goldDark],
    [4, -2, goldTip],
    [5, -2, goldMid],
    [6, -1, goldMid],
  ];
  for (const [dx, dy, col] of backRing) {
    px(ctx, cx + dx, cy + dy, 1, 1, col);
  }

  // 2. Razor-sharp tall faceted azure diamond crystal (5x11 with crisp #090a12 outline)
  const cleanCrystal = [
    '...k...',
    '..kWk..',
    '..kBk..',
    '.kAWak.',
    'kABWBak',
    'kAWABak',
    'kABABak',
    '.kABAak',
    '.kAaak.',
    '..kak..',
    '...k...',
  ];
  const pal: Record<string, string> = {
    k: '#090a12',
    a: deepAzure,
    A: primaryColor,
    B: brightAzure,
    W: specWhite,
  };
  const ox = cx - 3;
  const oy = cy - 5;
  for (let r = 0; r < cleanCrystal.length; r++) {
    const row = cleanCrystal[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      px(ctx, ox + c, oy + r, 1, 1, pal[ch]);
    }
  }

  // 3. Front arc of delicate 1px tilted golden halo ring (crossing gently across crystal lower waist)
  const frontRing: Array<[number, number, string]> = [
    [-6, 0, goldTip],
    [-5, 1, goldMid],
    [-4, 1, goldMid],
    [-3, 2, goldDark],
    [-2, 2, goldMid],
    [-1, 2, goldTip],
    [0, 2, goldTip],
    [1, 2, goldMid],
    [2, 2, goldMid],
    [3, 2, goldDark],
    [4, 1, goldMid],
    [5, 1, goldMid],
    [6, 0, goldTip],
  ];
  for (const [dx, dy, col] of frontRing) {
    px(ctx, cx + dx, cy + dy, 1, 1, col);
  }

  // 4. Clean separated star glints kept clear of both halo ring and knight crown
  ctx.save();
  ctx.globalAlpha = 0.45 + pulse * 0.45;
  ctx.fillStyle = pulse > 0.5 ? '#edfff8' : goldTip;
  ctx.fillRect(cx - 6, cy - 5, 1, 1);
  ctx.globalAlpha = 0.4 + (1 - pulse) * 0.45;
  ctx.fillStyle = pulse > 0.5 ? primaryColor : '#c8f6ff';
  ctx.fillRect(cx + 5, cy - 5, 1, 1);
  ctx.restore();
}

/**
 * Dark Asura rotating golden spiked halo (光背) backpiece:
 * Drawn directly behind the warrior's torso/shoulders so the golden ring and
 * 8 rotating outer spikes frame the silhouette like the reference design.
 */
export function drawFloatingAshuraRing(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  footY: number,
  facing: number,
  nowMs: number,
  primaryColor = '#d4a23a',
  accentColor = '#f6d468',
  bodyId: string | null = null,
  legsId?: string | null,
  pose: PlayerPoseKey = 'idle'
) {
  const f = facing >= 0 ? 1 : -1;
  const [offX, offY] = getBodyVisualAnchors(bodyId).haloOffset;
  const torsoOffY = legsId !== undefined ? getTorsoAttachOffsetY(bodyId, legsId, pose) : 0;
  const bob = Math.sin(nowMs * 0.0036) * 0.45;
  const cx = Math.round(centerX + offX * f);
  const cy = Math.round(footY + offY + torsoOffY + bob);
  const rot = nowMs * 0.0012 * f;

  const goldShadow = '#9e7426';
  const ringRadius = 8.2;

  // 1. Hollow golden circular halo ring drawn at crisp 1px resolution
  ctx.save();
  ctx.globalAlpha = 0.92;
  const ringSteps = 48;
  const drawn = new Set<number>();
  for (let i = 0; i < ringSteps; i++) {
    const a = (i / ringSteps) * Math.PI * 2;
    const rx = Math.round(cx + Math.cos(a) * ringRadius);
    const ry = Math.round(cy + Math.sin(a) * ringRadius);
    const key = (ry + 64) * 2048 + (rx + 1024);
    if (drawn.has(key)) continue;
    drawn.add(key);
    const shimmer = Math.cos(a - rot * 2);
    const col = shimmer > 0.55 ? accentColor : shimmer < -0.45 ? goldShadow : primaryColor;
    px(ctx, rx, ry, 1, 1, col);
  }
  ctx.restore();

  // 2. 8 evenly spaced rotating golden spikes radiating outward around the halo
  for (let i = 0; i < 8; i++) {
    const ang = rot + (i * Math.PI) / 4;
    const sx1 = Math.round(cx + Math.cos(ang) * (ringRadius + 0.9));
    const sy1 = Math.round(cy + Math.sin(ang) * (ringRadius + 0.9));
    const sx2 = Math.round(cx + Math.cos(ang) * (ringRadius + 2.0));
    const sy2 = Math.round(cy + Math.sin(ang) * (ringRadius + 2.0));
    px(ctx, sx1, sy1, 1, 1, primaryColor);
    px(ctx, sx2, sy2, 1, 1, i % 2 === 0 ? accentColor : primaryColor);
  }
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
  bodyId: string | null = null,
  legsId?: string | null,
  pose: PlayerPoseKey = 'idle'
) {
  // 1:1 pixel-art tail extracted directly from attached reference image (13x8 at x=1..13, y=15..22 relative to anchor 17,23)
  const f = facing >= 0 ? 1 : -1;
  const attachDx = getBodyVisualAnchors(bodyId).backTailOffsetX;
  const torsoOffY = legsId !== undefined ? getTorsoAttachOffsetY(bodyId, legsId, pose) : 0;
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
      ctx.fillRect(worldX, Math.round(footY + (r - 8) + torsoOffY + dy), 1, 1);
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
  // Resolve per-body right-hand anchor + per-weapon grip offset so every weapon sits cleanly in every torso's fist
  const [handOffX, handOffY] = getBodyVisualAnchors(bodyId).weaponHandIdle;
  const [gripOffX, gripOffY] = getWeaponVisualAnchors(weaponId).gripOffsetIdle;
  const hx = rig.torsoX + handOffX + gripOffX;
  const hy = rig.torsoY + handOffY + gripOffY;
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
      // Swept backward: flared gold wing-guard, 3px notched steel blade, cyan center fuller (no thick black box; applyCrispOutline handles 1px outline)
      px(g, x, y, 2, 2, '#21263c');
      plotVolc(x + 1, y + 1, '#fbd75d');
      px(g, x - 1, y - 2, 1, 5, '#cc9436');
      plotVolc(x - 1, y - 1, '#fbd75d');
      plotVolc(x - 1, y + 1, '#fbd75d');
      for (let i = 0; i < 8; i++) {
        const bx = x - 2 - i;
        const by = y - Math.floor(i * 0.45);
        const notched = i === 2 || i === 5;
        if (i < 6) {
          plotVolc(bx, by - 1, notched ? '#38415e' : '#b8d2f2');
          plotVolc(bx, by, i >= 5 ? '#d4fafe' : '#4cd5ff');
          plotVolc(bx, by + 1, notched ? '#38415e' : '#7a92c0');
        } else if (i === 6) {
          plotVolc(bx, by - 1, '#7a92c0');
          plotVolc(bx, by, '#d4fafe');
          plotVolc(bx, by + 1, '#38415e');
        } else {
          plotVolc(bx, by, '#ffffff');
        }
      }
    } else if (dir === 'REST_BACK') {
      px(g, x, y, 2, 2, '#21263c');
      px(g, x - 1, y - 2, 1, 5, '#cc9436');
      plotVolc(x - 1, y - 1, '#fbd75d');
      plotVolc(x - 1, y + 1, '#fbd75d');
      for (let i = 0; i < 8; i++) {
        const bx = x - 2 - i;
        const by = y - 1 - Math.floor(i * 0.55);
        const notched = i === 2 || i === 5;
        if (i < 6) {
          plotVolc(bx, by - 1, notched ? '#38415e' : '#b8d2f2');
          plotVolc(bx, by, i >= 5 ? '#d4fafe' : '#4cd5ff');
          plotVolc(bx, by + 1, notched ? '#38415e' : '#7a92c0');
        } else if (i === 6) {
          plotVolc(bx, by - 1, '#7a92c0');
          plotVolc(bx, by, '#d4fafe');
          plotVolc(bx, by + 1, '#38415e');
        } else {
          plotVolc(bx, by, '#ffffff');
        }
      }
    } else if (dir === 'JUMP') {
      px(g, x - 1, y, 2, 2, '#21263c');
      px(g, x + 1, y - 2, 1, 5, '#cc9436');
      plotVolc(x + 1, y - 1, '#fbd75d');
      plotVolc(x + 1, y + 1, '#fbd75d');
      for (let i = 0; i < 8; i++) {
        const bx = x + 2 + i;
        const by = y - 1 - Math.floor(i * 0.55);
        const notched = i === 2 || i === 5;
        if (i < 6) {
          plotVolc(bx, by - 1, notched ? '#38415e' : '#b8d2f2');
          plotVolc(bx, by, i >= 5 ? '#d4fafe' : '#4cd5ff');
          plotVolc(bx, by + 1, notched ? '#38415e' : '#7a92c0');
        } else if (i === 6) {
          plotVolc(bx, by - 1, '#7a92c0');
          plotVolc(bx, by, '#d4fafe');
          plotVolc(bx, by + 1, '#38415e');
        } else {
          plotVolc(bx, by, '#ffffff');
        }
      }
    } else if (dir === 'SLASH') {
      // Wide horizontal colossal greatsword slash: crisp 3px notched steel blade + flared gold wing-guard
      px(g, x - 1, y, 2, 1, '#21263c');
      plotVolc(x - 1, y, '#fbd75d');
      px(g, x + 1, y - 3, 1, 7, '#cc9436');
      px(g, x + 1, y - 2, 1, 5, '#fbd75d');
      plotVolc(x + 1, y, '#38415e');
      for (let i = 0; i < 9; i++) {
        const bx = x + 2 + i;
        const notched = i === 2 || i === 5;
        if (i < 7) {
          plotVolc(bx, y - 1, notched ? '#38415e' : '#b8d2f2');
          plotVolc(bx, y, i >= 5 ? '#d4fafe' : '#4cd5ff');
          plotVolc(bx, y + 1, notched ? '#38415e' : '#7a92c0');
        } else if (i === 7) {
          plotVolc(bx, y - 1, '#7a92c0');
          plotVolc(bx, y, '#d4fafe');
          plotVolc(bx, y + 1, '#38415e');
        } else {
          plotVolc(bx, y, '#ffffff');
        }
      }
    } else if (dir === 'PARRY') {
      // Upright colossal greatsword guard stance: sleek 3px notched steel blade + 5px flared gold wing-guard (matches icon & idle!)
      plotVolc(x, y + 3, '#fbd75d');
      plotVolc(x, y + 2, '#21263c');
      plotVolc(x, y + 1, '#21263c');
      px(g, x - 2, y, 5, 1, '#cc9436');
      plotVolc(x - 1, y, '#fbd75d');
      plotVolc(x + 1, y, '#fbd75d');
      plotVolc(x - 3, y - 1, '#fbd75d');
      plotVolc(x + 3, y - 1, '#cc9436');
      for (let i = 0; i < 9; i++) {
        const by = y - 1 - i;
        const notched = i === 2 || i === 5;
        if (i < 7) {
          plotVolc(x - 1, by, notched ? '#38415e' : '#b8d2f2');
          plotVolc(x, by, i >= 5 ? '#d4fafe' : '#4cd5ff');
          plotVolc(x + 1, by, notched ? '#38415e' : '#7a92c0');
        } else if (i === 7) {
          plotVolc(x - 1, by, '#7a92c0');
          plotVolc(x, by, '#d4fafe');
          plotVolc(x + 1, by, '#38415e');
        } else {
          plotVolc(x, by, '#ffffff');
        }
      }
    } else if (dir === 'PLUNGE') {
      // Pointed straight down: sleek 3px notched steel blade + flared gold wing-guard
      plotVolc(x, y - 3, '#fbd75d');
      plotVolc(x, y - 2, '#21263c');
      px(g, x - 2, y - 1, 5, 1, '#cc9436');
      plotVolc(x - 1, y - 1, '#fbd75d');
      plotVolc(x + 1, y - 1, '#fbd75d');
      for (let i = 0; i < 8; i++) {
        const by = y + i;
        const notched = i === 2 || i === 5;
        if (i < 6) {
          plotVolc(x - 1, by, notched ? '#38415e' : '#b8d2f2');
          plotVolc(x, by, i >= 4 ? '#d4fafe' : '#4cd5ff');
          plotVolc(x + 1, by, notched ? '#38415e' : '#7a92c0');
        } else if (i === 6) {
          plotVolc(x - 1, by, '#7a92c0');
          plotVolc(x, by, '#d4fafe');
          plotVolc(x + 1, by, '#38415e');
        } else {
          plotVolc(x, by, '#ffffff');
        }
      }
    }
    return;
  }

  if (weaponId === 'seraph_sword_right') {
    // Seraphion Crystal Twin Sword (Right): luminous ice-blue & white faceted crystal blade with antique gold wing crossguard
    const p = (bx: number, by: number, color: string) => px(g, bx, by, 1, 1, color);
    if (dir === 'REST_SIDE') {
      // Gold pommel & dark grip anchored to right hand
      p(hx + 1, hy + 1, '#c98e26');
      p(hx + 2, hy + 1, '#ffe066');
      p(hx + 2, hy, '#151929');
      // Chunkier gold crossguard matching reference mockup
      p(hx + 2, hy - 3, '#ffe066');
      p(hx + 2, hy - 2, '#e8b33d');
      p(hx + 3, hy - 2, '#ffe066');
      p(hx + 3, hy - 1, '#e8b33d');
      p(hx + 4, hy - 1, '#e8b33d');
      p(hx + 4, hy, '#ffe066');
      p(hx + 5, hy, '#c98e26');
      // Diagonal ice-blue/white crystal blade fanning up-right (matching reference mockup!)
      for (let t = 1; t <= 7; t++) {
        const cx = hx + 2 + t;
        const cy = hy - 2 - t;
        if (t <= 6) {
          p(cx - 1, cy, t >= 5 ? '#ffffff' : '#b6f6ff');
          p(cx, cy, t === 6 ? '#ffffff' : t % 2 === 0 ? '#b6f6ff' : '#4cd5ff');
          p(cx + 1, cy, '#1f8fd8');
          p(cx, cy + 1, '#4cd5ff');
        } else {
          p(cx - 1, cy, '#b6f6ff');
          p(cx, cy, '#ffffff');
          p(cx, cy - 1, '#ffffff');
        }
      }
    } else if (dir === 'RUN' || dir === 'REST_BACK') {
      const slope = dir === 'RUN' ? 0.5 : 0.6;
      px(g, x, y, 2, 2, '#151929');
      p(x + 1, y + 1, '#ffe066');
      px(g, x - 1, y - 2, 1, 5, '#e8b33d');
      p(x - 1, y - 1, '#ffe066');
      p(x - 1, y + 1, '#ffe066');
      for (let i = 0; i < 8; i++) {
        const bx = x - 2 - i;
        const by = y - Math.floor(i * slope);
        if (i < 6) {
          p(bx, by - 1, i >= 4 ? '#ffffff' : '#b6f6ff');
          p(bx, by, i >= 5 ? '#ffffff' : i % 2 === 0 ? '#4cd5ff' : '#b6f6ff');
          p(bx, by + 1, '#1f8fd8');
        } else if (i === 6) {
          p(bx, by - 1, '#b6f6ff');
          p(bx, by, '#ffffff');
        } else {
          p(bx, by, '#ffffff');
        }
      }
    } else if (dir === 'JUMP') {
      px(g, x - 1, y, 2, 2, '#151929');
      px(g, x + 1, y - 2, 1, 5, '#e8b33d');
      p(x + 1, y - 1, '#ffe066');
      p(x + 1, y + 1, '#ffe066');
      for (let i = 0; i < 8; i++) {
        const bx = x + 2 + i;
        const by = y - 1 - Math.floor(i * 0.55);
        if (i < 6) {
          p(bx, by - 1, i >= 4 ? '#ffffff' : '#b6f6ff');
          p(bx, by, i % 2 === 0 ? '#4cd5ff' : '#b6f6ff');
          p(bx, by + 1, '#1f8fd8');
        } else {
          p(bx, by, '#ffffff');
        }
      }
    } else if (dir === 'SLASH') {
      px(g, x - 1, y, 2, 1, '#151929');
      p(x - 1, y, '#ffe066');
      px(g, x + 1, y - 3, 1, 7, '#e8b33d');
      px(g, x + 1, y - 2, 1, 5, '#ffe066');
      for (let i = 0; i < 9; i++) {
        const bx = x + 2 + i;
        if (i < 7) {
          p(bx, y - 1, i >= 5 ? '#ffffff' : '#b6f6ff');
          p(bx, y, i >= 6 ? '#ffffff' : i % 2 === 0 ? '#4cd5ff' : '#b6f6ff');
          p(bx, y + 1, '#1f8fd8');
        } else if (i === 7) {
          p(bx, y - 1, '#b6f6ff');
          p(bx, y, '#ffffff');
        } else {
          p(bx, y, '#ffffff');
        }
      }
    } else if (dir === 'PARRY') {
      p(x, y + 3, '#ffe066');
      p(x, y + 1, '#151929');
      p(x, y + 2, '#151929');
      px(g, x - 2, y, 5, 1, '#e8b33d');
      p(x - 1, y, '#ffe066');
      p(x + 1, y, '#ffe066');
      p(x - 3, y - 1, '#ffe066');
      p(x + 3, y - 1, '#c98e26');
      for (let i = 0; i < 9; i++) {
        const by = y - 1 - i;
        if (i < 7) {
          p(x - 1, by, i >= 5 ? '#ffffff' : '#b6f6ff');
          p(x, by, i >= 6 ? '#ffffff' : i % 2 === 0 ? '#4cd5ff' : '#b6f6ff');
          p(x + 1, by, '#1f8fd8');
        } else {
          p(x, by, '#ffffff');
        }
      }
    } else if (dir === 'PLUNGE') {
      p(x, y - 3, '#ffe066');
      p(x, y - 2, '#151929');
      px(g, x - 2, y - 1, 5, 1, '#e8b33d');
      p(x - 1, y - 1, '#ffe066');
      p(x + 1, y - 1, '#ffe066');
      for (let i = 0; i < 8; i++) {
        const by = y + i;
        if (i < 6) {
          p(x - 1, by, i >= 4 ? '#ffffff' : '#b6f6ff');
          p(x, by, i % 2 === 0 ? '#4cd5ff' : '#b6f6ff');
          p(x + 1, by, '#1f8fd8');
        } else {
          p(x, by, '#ffffff');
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
      plotSlime(x, y - 3, '#ff9ec2');
      px(g, x, y - 2, 1, 1, '#115e5d');
      px(g, x - 2, y - 1, 5, 1, '#3ad4c6');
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
      // Crisp straight-diagonal broad bone cleaver (matches SAND_SWORD_MAP angle & taper, never tail-like)
      px(g, x, y, 2, 2, '#442723');
      px(g, x - 1, y - 2, 1, 4, '#6d4235');
      plotSand(x - 1, y, '#feb532');
      plotSand(x - 1, y - 1, '#fe6521');
      for (let i = 0; i < 8; i++) {
        const bx = x - 2 - i;
        const by = y - Math.floor(i * 0.4);
        if (i < 6) {
          plotSand(bx, by - 1, '#6d4235');
          plotSand(bx, by, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(bx, by + 1, i >= 2 ? '#f4e7c5' : '#c4ac88');
        } else if (i === 6) {
          plotSand(bx, by, '#a3714f');
          plotSand(bx, by + 1, '#f4e7c5');
        } else {
          plotSand(bx, by, '#f4e7c5');
        }
      }
    } else if (dir === 'REST_BACK') {
      px(g, x, y, 2, 2, '#442723');
      px(g, x - 1, y - 2, 1, 4, '#6d4235');
      plotSand(x - 1, y, '#feb532');
      plotSand(x - 1, y - 1, '#fe6521');
      for (let i = 0; i < 8; i++) {
        const bx = x - 2 - i;
        const by = y - 1 - Math.floor(i * 0.55);
        if (i < 6) {
          plotSand(bx, by - 1, '#6d4235');
          plotSand(bx, by, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(bx, by + 1, i >= 2 ? '#f4e7c5' : '#c4ac88');
        } else if (i === 6) {
          plotSand(bx, by, '#a3714f');
          plotSand(bx, by + 1, '#f4e7c5');
        } else {
          plotSand(bx, by, '#f4e7c5');
        }
      }
    } else if (dir === 'JUMP') {
      px(g, x, y, 2, 2, '#442723');
      plotSand(x + 1, y, '#feb532');
      px(g, x + 1, y - 2, 1, 4, '#6d4235');
      plotSand(x + 1, y - 1, '#fe6521');
      for (let i = 0; i < 9; i++) {
        const bx = x + 2 + i;
        const by = y - 1 - Math.floor(i * 0.6);
        if (i < 6) {
          plotSand(bx, by - 1, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(bx, by, '#6d4235');
          plotSand(bx, by + 1, i >= 2 ? '#f4e7c5' : '#c4ac88');
        } else if (i === 6) {
          plotSand(bx, by - 1, '#6d4235');
          plotSand(bx, by, '#a3714f');
          plotSand(bx, by + 1, '#f4e7c5');
        } else if (i === 7) {
          plotSand(bx, by, '#f4e7c5');
          plotSand(bx, by - 1, '#a3714f');
        } else {
          plotSand(bx, by - 1, '#f4e7c5');
        }
      }
    } else if (dir === 'SLASH') {
      // Broad tapered cleaver matching SAND_SWORD_MAP: sunlit bone edge + warm bronze spine + fiery amber hilt gem
      px(g, x - 1, y, 2, 2, '#442723');
      px(g, x + 1, y - 2, 1, 5, '#6d4235');
      plotSand(x, y, '#fe6521');
      plotSand(x, y - 1, '#feb532');
      plotSand(x + 1, y, '#fe6521');
      for (let i = 0; i < 10; i++) {
        const bx = x + 2 + i;
        if (i < 6) {
          plotSand(bx, y - 2, '#6d4235');
          plotSand(bx, y - 1, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(bx, y, '#c4ac88');
          plotSand(bx, y + 1, i >= 1 ? '#f4e7c5' : '#c4ac88');
        } else if (i === 6) {
          plotSand(bx, y - 1, '#a3714f');
          plotSand(bx, y, '#c4ac88');
          plotSand(bx, y + 1, '#f4e7c5');
        } else if (i === 7) {
          plotSand(bx, y - 1, '#6d4235');
          plotSand(bx, y, '#f4e7c5');
        } else if (i === 8) {
          plotSand(bx, y - 1, '#f4e7c5');
        } else {
          plotSand(bx, y - 1, '#f4e7c5');
        }
      }
    } else if (dir === 'PARRY') {
      plotSand(x, y + 2, '#442723');
      px(g, x - 2, y + 1, 5, 1, '#6d4235');
      plotSand(x, y + 1, '#feb532');
      plotSand(x - 1, y + 1, '#fe6521');
      for (let i = 0; i < 9; i++) {
        const by = y - i;
        if (i < 6) {
          plotSand(x - 1, by, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(x, by, '#6d4235');
          plotSand(x + 1, by, i >= 2 ? '#f4e7c5' : '#c4ac88');
        } else if (i === 6) {
          plotSand(x - 1, by, '#6d4235');
          plotSand(x, by, '#a3714f');
          plotSand(x + 1, by, '#f4e7c5');
        } else if (i === 7) {
          plotSand(x, by, '#f4e7c5');
        } else {
          plotSand(x, by, '#f4e7c5');
        }
      }
    } else if (dir === 'PLUNGE') {
      plotSand(x, y - 2, '#442723');
      px(g, x - 2, y - 1, 5, 1, '#6d4235');
      plotSand(x, y - 1, '#feb532');
      plotSand(x - 1, y - 1, '#fe6521');
      for (let i = 0; i < 8; i++) {
        const by = y + i;
        if (i < 5) {
          plotSand(x - 1, by, i % 2 === 0 ? '#a3714f' : '#6d4235');
          plotSand(x, by, '#6d4235');
          plotSand(x + 1, by, i >= 1 ? '#f4e7c5' : '#c4ac88');
        } else if (i === 5) {
          plotSand(x, by, '#a3714f');
          plotSand(x + 1, by, '#f4e7c5');
        } else if (i === 6) {
          plotSand(x, by, '#f4e7c5');
        } else {
          plotSand(x, by, '#f4e7c5');
        }
      }
    }
    return;
  }

  if (weaponId === 'elder_staff') {
    // Ornate Celestial Archmage Staff: dark emerald shaft with gold collars + wide golden crescent-lotus cradle holding a suspended diamond crystal
    const plotStaff = (bx: number, by: number, color: string) => px(g, bx, by, 1, 1, color);
    const drawDiamondGem = (gx: number, gy: number) => {
      plotStaff(gx, gy - 2, '#edfff8');
      plotStaff(gx - 1, gy - 1, '#6affd0');
      plotStaff(gx, gy - 1, '#edfff8');
      plotStaff(gx + 1, gy - 1, '#1bd49e');
      plotStaff(gx - 1, gy, '#1bd49e');
      plotStaff(gx, gy, '#6affd0');
      plotStaff(gx + 1, gy, '#0b221c');
      plotStaff(gx, gy + 1, '#1bd49e');
    };
    if (dir === 'REST_SIDE') {
      // Gold finial + clean 1-2px weighted emerald shaft with gold collars
      plotStaff(hx, hy + 2, '#ffef8a');
      plotStaff(hx + 1, hy + 1, '#d6b03c');
      for (let i = 0; i <= 6; i++) {
        const bx = hx + 1 + Math.floor(i * 0.9);
        const by = hy - i;
        const isRing = i === 1 || i === 4 || i === 6;
        plotStaff(bx, by, isRing ? '#d6b03c' : '#184637');
        plotStaff(bx + 1, by, isRing ? '#8c6c1e' : '#286e54');
      }
      // Wide golden crescent-lotus cradle flanking suspended emerald diamond crystal
      const tx = hx + 8;
      const ty = hy - 8;
      plotStaff(tx - 1, ty + 2, '#d6b03c');
      plotStaff(tx, ty + 2, '#ffef8a');
      plotStaff(tx + 1, ty + 2, '#8c6c1e');
      plotStaff(tx - 2, ty + 1, '#d6b03c');
      plotStaff(tx - 3, ty, '#d6b03c');
      plotStaff(tx - 3, ty - 1, '#ffef8a');
      plotStaff(tx + 2, ty + 1, '#8c6c1e');
      plotStaff(tx + 3, ty, '#d6b03c');
      plotStaff(tx + 3, ty - 1, '#ffef8a');
      drawDiamondGem(tx, ty - 1);
    } else if (dir === 'RUN') {
      for (let i = 0; i < 8; i++) {
        const bx = x - 1 - i;
        const by = y - Math.floor(i * 0.45);
        const isRing = i === 0 || i === 3 || i === 7;
        plotStaff(bx, by, isRing ? '#d6b03c' : '#286e54');
        plotStaff(bx, by + 1, isRing ? '#8c6c1e' : '#184637');
      }
      // Symmetric swept-back golden crescent-lotus cradle
      const tx = x - 10;
      const ty = y - 4;
      plotStaff(tx + 2, ty + 1, '#d6b03c');
      plotStaff(tx + 1, ty - 1, '#d6b03c');
      plotStaff(tx + 1, ty + 2, '#8c6c1e');
      plotStaff(tx, ty - 2, '#ffef8a');
      plotStaff(tx - 1, ty - 2, '#d6b03c');
      plotStaff(tx, ty + 2, '#d6b03c');
      plotStaff(tx - 1, ty + 2, '#ffef8a');
      drawDiamondGem(tx - 1, ty);
    } else if (dir === 'REST_BACK') {
      for (let i = 0; i < 8; i++) {
        const bx = x - 1 - i;
        const by = y - Math.floor(i * 0.55);
        const isRing = i === 0 || i === 4 || i === 7;
        plotStaff(bx, by, isRing ? '#d6b03c' : '#286e54');
        plotStaff(bx, by + 1, isRing ? '#8c6c1e' : '#184637');
      }
      // Symmetric angled golden crescent-lotus cradle
      const tx = x - 10;
      const ty = y - 5;
      plotStaff(tx + 2, ty + 1, '#d6b03c');
      plotStaff(tx + 2, ty - 1, '#d6b03c');
      plotStaff(tx + 1, ty + 2, '#8c6c1e');
      plotStaff(tx + 1, ty - 2, '#ffef8a');
      plotStaff(tx, ty + 2, '#d6b03c');
      plotStaff(tx, ty - 2, '#d6b03c');
      plotStaff(tx - 1, ty + 2, '#ffef8a');
      plotStaff(tx - 1, ty - 2, '#ffef8a');
      drawDiamondGem(tx - 1, ty);
    } else if (dir === 'JUMP') {
      for (let i = -1; i < 8; i++) {
        const bx = x + 1 + i;
        const by = y - Math.floor(i * 0.55);
        const isRing = i === 0 || i === 3 || i === 7;
        plotStaff(bx, by, isRing ? '#d6b03c' : '#286e54');
        plotStaff(bx, by + 1, isRing ? '#8c6c1e' : '#184637');
      }
      const tx = x + 10;
      const ty = y - 5;
      plotStaff(tx - 2, ty + 1, '#d6b03c');
      plotStaff(tx - 2, ty - 1, '#ffef8a');
      plotStaff(tx - 1, ty + 2, '#d6b03c');
      plotStaff(tx + 1, ty + 2, '#8c6c1e');
      plotStaff(tx + 2, ty + 1, '#d6b03c');
      plotStaff(tx + 2, ty - 1, '#ffef8a');
      drawDiamondGem(tx, ty - 1);
    } else if (dir === 'SLASH') {
      for (let i = -2; i < 8; i++) {
        const bx = x + i;
        const isRing = i === -1 || i === 3 || i === 7;
        plotStaff(bx, y, isRing ? '#d6b03c' : '#286e54');
        plotStaff(bx, y + 1, isRing ? '#8c6c1e' : '#184637');
      }
      const tx = x + 10;
      plotStaff(tx - 2, y - 2, '#d6b03c');
      plotStaff(tx - 2, y + 2, '#8c6c1e');
      plotStaff(tx - 1, y - 3, '#ffef8a');
      plotStaff(tx - 1, y + 3, '#ffef8a');
      plotStaff(tx - 1, y - 1, '#d6b03c');
      plotStaff(tx - 1, y + 1, '#8c6c1e');
      plotStaff(tx, y - 3, '#d6b03c');
      plotStaff(tx, y + 3, '#8c6c1e');
      plotStaff(tx + 1, y - 2, '#ffef8a');
      plotStaff(tx + 1, y + 2, '#ffef8a');
      drawDiamondGem(tx + 1, y);
    } else if (dir === 'PARRY') {
      for (let i = -2; i < 8; i++) {
        const by = y - i;
        const isRing = i === -1 || i === 3 || i === 7;
        plotStaff(x, by, isRing ? '#d6b03c' : '#286e54');
        plotStaff(x + 1, by, isRing ? '#8c6c1e' : '#184637');
      }
      const ty = y - 9;
      plotStaff(x - 1, ty + 2, '#d6b03c');
      plotStaff(x, ty + 2, '#ffef8a');
      plotStaff(x + 1, ty + 2, '#8c6c1e');
      plotStaff(x + 2, ty + 2, '#d6b03c');
      plotStaff(x - 2, ty + 1, '#d6b03c');
      plotStaff(x - 2, ty, '#ffef8a');
      plotStaff(x + 3, ty + 1, '#8c6c1e');
      plotStaff(x + 3, ty, '#ffef8a');
      drawDiamondGem(x, ty - 1);
    } else if (dir === 'PLUNGE') {
      // Raised 2px and tightened so the bottom diamond crystal keeps a clean 1px outline margin inside the 38x26 canvas
      for (let i = -4; i < 3; i++) {
        const by = y + i;
        const isRing = i === -3 || i === 0 || i === 2;
        plotStaff(x, by, isRing ? '#d6b03c' : '#286e54');
        plotStaff(x + 1, by, isRing ? '#8c6c1e' : '#184637');
      }
      const ty = y + 4;
      plotStaff(x - 1, ty - 1, '#d6b03c');
      plotStaff(x + 2, ty - 1, '#8c6c1e');
      plotStaff(x - 2, ty, '#ffef8a');
      plotStaff(x + 3, ty, '#ffef8a');
      plotStaff(x, ty + 1, '#6affd0');
      plotStaff(x + 1, ty + 1, '#1bd49e');
      plotStaff(x, ty, '#edfff8');
      plotStaff(x + 1, ty, '#6affd0');
      plotStaff(x, ty + 2, '#1bd49e');
      plotStaff(x + 1, ty + 2, '#0b221c');
    }
    return;
  }

  if (weaponId === 'ashura_blade') {
    // Curved matte-obsidian katana with vivid glowing crimson cutting edge & warm gold tsuba guard
    const p = (bx: number, by: number, color: string) => px(g, bx, by, 1, 1, color);
    if (dir === 'REST_SIDE') {
      // Dark hilt + gold tsuba guard anchored cleanly to the right hand (hx, hy)
      p(hx - 1, hy + 1, '#1d1418');
      p(hx, hy, '#2e1d24');
      p(hx, hy - 1, '#d8a63c');
      p(hx + 1, hy, '#9e7426');
      p(hx + 1, hy - 1, '#f6d468');
      // Gently curved katana: dark obsidian spine on upper-left, vivid glowing crimson edge on lower-right
      const curve: Array<[number, number]> = [
        [2, -2],
        [3, -3],
        [4, -4],
        [5, -5],
        [6, -6],
        [7, -7],
        [7, -8],
        [8, -9],
        [8, -10],
      ];
      for (let i = 0; i < curve.length; i++) {
        const [dx, dy] = curve[i];
        const bx = hx + dx;
        const by = hy + dy;
        p(bx - 1, by, i >= 7 ? '#232132' : '#15141f');
        p(bx, by, i >= 7 ? '#ff5584' : i === 0 ? '#b81742' : '#ff245b');
        if (i >= 1 && i <= 6) {
          p(bx + 1, by, i >= 5 ? '#b81742' : '#ff245b');
        }
      }
      // Crisp crimson katana tip glint
      p(hx + 8, hy - 11, '#ff245b');
    } else if (dir === 'RUN') {
      // Swept-back CURVED katana matching idle obsidian spine + vivid crimson edge + gold tsuba
      p(x + 1, y + 1, '#1d1418');
      p(x, y, '#2e1d24');
      p(x - 1, y - 1, '#d8a63c');
      p(x - 1, y, '#f6d468');
      p(x - 1, y + 1, '#9e7426');
      const runCurve: Array<[number, number]> = [
        [-2, 0],
        [-3, 0],
        [-4, -1],
        [-5, -1],
        [-6, -2],
        [-7, -2],
        [-8, -3],
        [-9, -4],
        [-10, -5],
        [-11, -6],
      ];
      for (let i = 0; i < runCurve.length; i++) {
        const [dx, dy] = runCurve[i];
        const bx = x + dx;
        const by = y + dy;
        p(bx, by, i >= 8 ? '#232132' : '#15141f');
        p(bx, by + 1, i >= 8 ? '#ff5584' : i === 0 ? '#b81742' : '#ff245b');
        if (i >= 1 && i <= 5) {
          p(bx, by + 2, '#b81742');
        }
      }
      p(x - 11, y - 5, '#ff5584');
    } else if (dir === 'REST_BACK') {
      // Raised diagonally back with graceful katana curve
      p(x + 1, y + 1, '#1d1418');
      p(x, y, '#2e1d24');
      p(x - 1, y - 1, '#d8a63c');
      p(x - 1, y, '#f6d468');
      p(x - 1, y + 1, '#9e7426');
      const backCurve: Array<[number, number]> = [
        [-2, -1],
        [-3, -2],
        [-4, -2],
        [-5, -3],
        [-6, -4],
        [-7, -5],
        [-8, -6],
        [-8, -7],
        [-9, -8],
        [-9, -9],
      ];
      for (let i = 0; i < backCurve.length; i++) {
        const [dx, dy] = backCurve[i];
        const bx = x + dx;
        const by = y + dy;
        p(bx, by, i >= 8 ? '#232132' : '#15141f');
        p(bx - 1, by + 1, i >= 8 ? '#ff5584' : '#ff245b');
      }
      p(x - 10, y - 9, '#ff5584');
    } else if (dir === 'JUMP') {
      // Swept forward-up with crisp curved katana blade
      p(x - 1, y + 1, '#1d1418');
      p(x, y, '#2e1d24');
      p(x + 1, y - 1, '#d8a63c');
      p(x + 1, y, '#f6d468');
      p(x + 1, y + 1, '#9e7426');
      const jumpCurve: Array<[number, number]> = [
        [2, -1],
        [3, -2],
        [4, -3],
        [5, -4],
        [6, -5],
        [7, -6],
        [8, -7],
        [8, -8],
        [9, -9],
        [9, -10],
      ];
      for (let i = 0; i < jumpCurve.length; i++) {
        const [dx, dy] = jumpCurve[i];
        const bx = x + dx;
        const by = y + dy;
        p(bx - 1, by, i >= 8 ? '#232132' : '#15141f');
        p(bx, by, i >= 8 ? '#ff5584' : i === 0 ? '#b81742' : '#ff245b');
        if (i >= 1 && i <= 6) {
          p(bx + 1, by, '#b81742');
        }
      }
      p(x + 9, y - 11, '#ff5584');
    } else if (dir === 'SLASH') {
      // Sweeping long horizontal CURVED obsidian-and-crimson katana slash
      p(x - 1, y, '#1d1418');
      p(x, y, '#2e1d24');
      px(g, x + 1, y - 2, 1, 5, '#d8a63c');
      p(x + 1, y - 1, '#f6d468');
      p(x + 1, y + 1, '#9e7426');
      const slashCurve: Array<[number, number]> = [
        [2, 0],
        [3, 0],
        [4, 0],
        [5, 0],
        [6, 0],
        [7, 0],
        [8, -1],
        [9, -1],
        [10, -2],
        [11, -2],
        [12, -3],
      ];
      for (let i = 0; i < slashCurve.length; i++) {
        const [dx, dy] = slashCurve[i];
        const bx = x + dx;
        const by = y + dy;
        p(bx, by - 1, i >= 9 ? '#232132' : '#15141f');
        p(bx, by, i >= 9 ? '#ff5584' : i === 0 ? '#b81742' : '#ff245b');
        if (i >= 1 && i <= 7) {
          p(bx, by + 1, '#b81742');
        }
      }
      p(x + 13, y - 3, '#ff89a8');
    } else if (dir === 'PARRY') {
      // Upright curved katana guard stance with graceful tip curve
      p(x, y + 1, '#1d1418');
      p(x, y + 2, '#2e1d24');
      px(g, x - 2, y, 5, 1, '#d8a63c');
      p(x - 1, y, '#f6d468');
      p(x + 1, y, '#9e7426');
      const parryCurve: Array<[number, number]> = [
        [0, -1],
        [0, -2],
        [0, -3],
        [0, -4],
        [0, -5],
        [1, -6],
        [1, -7],
        [1, -8],
        [2, -9],
        [2, -10],
      ];
      for (let i = 0; i < parryCurve.length; i++) {
        const [dx, dy] = parryCurve[i];
        const bx = x + dx;
        const by = y + dy;
        p(bx - 1, by, i >= 8 ? '#232132' : '#15141f');
        p(bx, by, i >= 8 ? '#ff5584' : i === 0 ? '#b81742' : '#ff245b');
        if (i >= 1 && i <= 6) {
          p(bx + 1, by, '#b81742');
        }
      }
      p(x + 2, y - 11, '#ff89a8');
    } else if (dir === 'PLUNGE') {
      // Downward curved katana plunge keeping sharp tip cleanly above canvas edge
      p(x, y - 4, '#1d1418');
      px(g, x - 1, y - 3, 4, 1, '#d8a63c');
      p(x, y - 3, '#f6d468');
      const plungeCurve: Array<[number, number]> = [
        [0, -2],
        [0, -1],
        [0, 0],
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 4],
        [1, 5],
        [1, 6],
      ];
      for (let i = 0; i < plungeCurve.length; i++) {
        const [dx, dy] = plungeCurve[i];
        const bx = x + dx;
        const by = y + dy;
        p(bx - 1, by, i >= 7 ? '#232132' : '#15141f');
        p(bx, by, i >= 7 ? '#ff5584' : '#ff245b');
        if (i >= 1 && i <= 5) {
          p(bx + 1, by, '#b81742');
        }
      }
      p(x + 1, y + 7, '#ff89a8');
    }
    return;
  }

  // Default / Traveler Sword (and bare shortblade): crisp crossguard + consistent steel blade across all 7 poses
  if (dir === 'REST_SIDE') {
    // Angled sword held forward-up anchored to right hand (hx, hy)
    px(g, hx, hy, 1, 2, pal.hilt);
    if (!isBareSword) {
      px(g, hx - 1, hy - 1, 3, 1, pal.hilt);
      px(g, hx + 1, hy - 1, 1, 1, pal.bladeLight);
    }
    for (let i = 0; i < len; i++) {
      const bx = hx + 1 + Math.floor(i * 0.7);
      const by = hy - 2 - i;
      px(g, bx, by, 2, 1, i === len - 1 ? pal.edgeGlow : i % 2 === 0 ? pal.bladeMid : pal.bladeLight);
      if (!isBareSword && i >= 1 && i < len - 1) px(g, bx, by + 1, 1, 1, pal.bladeDark);
    }
  } else if (dir === 'RUN') {
    // Swept backward while running
    px(g, x, y, 2, 2, pal.hilt);
    if (!isBareSword) px(g, x - 1, y - 1, 1, 4, pal.hilt);
    for (let i = 0; i < len; i++) {
      const bx = x - 2 - i;
      const by = y - Math.floor(i * 0.55);
      px(g, bx, by, 1, 2, i === len - 1 ? pal.edgeGlow : i < 2 ? pal.bladeDark : pal.bladeMid);
      if (i >= 1 && i < len - 1) px(g, bx, by, 1, 1, pal.bladeLight);
    }
  } else if (dir === 'REST_BACK') {
    px(g, x - 1, y - 1, 2, 2, pal.hilt);
    if (!isBareSword) px(g, x - 2, y - 2, 1, 4, pal.hilt);
    for (let i = 0; i < len; i++) {
      const bx = x - 3 - i;
      const by = y - 1 - Math.floor(i * 0.7);
      px(g, bx, by, 2, 1, i === len - 1 ? pal.edgeGlow : pal.bladeLight);
      if (!isBareSword && i < len - 1) px(g, bx, by + 1, 1, 1, pal.bladeDark);
    }
  } else if (dir === 'JUMP') {
    px(g, x, y, 2, 2, pal.hilt);
    if (!isBareSword) px(g, x + 1, y - 2, 1, 4, pal.hilt);
    for (let i = 0; i < len; i++) {
      const bx = x + 2 + Math.floor(i * 0.9);
      const by = y - Math.floor(i * 0.7);
      px(g, bx, by, 2, 2, i === len - 1 ? pal.edgeGlow : i % 2 === 0 ? pal.bladeLight : pal.bladeMid);
      if (!isBareSword && i < len - 2) px(g, bx, by + 1, 1, 1, pal.bladeDark);
    }
  } else if (dir === 'SLASH') {
    // Wide horizontal swing right
    px(g, x - 1, y, 2, 1, pal.hilt);
    if (!isBareSword) px(g, x + 1, y - 2, 1, 5, pal.hilt);
    for (let i = 0; i < len + 1; i++) {
      const bx = x + 2 + i;
      px(g, bx, y - 1, 1, 1, i >= len - 2 ? pal.edgeGlow : pal.bladeLight);
      px(g, bx, y, 1, 1, i >= len - 1 ? pal.edgeGlow : pal.bladeMid);
      if (!isBareSword && i < len - 1) px(g, bx, y + 1, 1, 1, pal.bladeDark);
    }
  } else if (dir === 'PARRY') {
    // Vertical guard stance matching slash/idle blade thickness
    px(g, x, y + 1, 1, 2, pal.hilt);
    px(g, x - 2, y, 5, 1, pal.hilt);
    for (let i = 0; i < len; i++) {
      if (!isBareSword && i < len - 1) {
        px(g, x - 1, y - 1 - i, 1, 1, pal.bladeDark);
        px(g, x, y - 1 - i, 1, 1, i >= len - 2 ? pal.edgeGlow : pal.bladeMid);
        px(g, x + 1, y - 1 - i, 1, 1, i >= len - 2 ? pal.edgeGlow : pal.bladeLight);
      } else {
        px(g, x, y - 1 - i, 1, 1, pal.edgeGlow);
      }
    }
  } else if (dir === 'PLUNGE') {
    // Blade pointed straight down matching slash/parry thickness
    px(g, x, y - 2, 1, 1, pal.hilt);
    px(g, x - 2, y - 1, 5, 1, pal.hilt);
    for (let i = 0; i < len; i++) {
      if (!isBareSword && i < len - 1) {
        px(g, x - 1, y + i, 1, 1, pal.bladeDark);
        px(g, x, y + i, 1, 1, i >= len - 2 ? pal.edgeGlow : pal.bladeMid);
        px(g, x + 1, y + i, 1, 1, i >= len - 2 ? pal.edgeGlow : pal.bladeLight);
      } else {
        px(g, x, y + i, 1, 1, pal.edgeGlow);
      }
    }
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
  const baseRig = shiftRig(POSE_RIGS[pose], ANCHOR_X - BASE_ANCHOR_X, ANCHOR_Y - BASE_ANCHOR_Y);
  // Keep legs strictly anchored to the floor line during the 4-frame run cycle (torso/head bob up 1px on run2/run4, feet NEVER float!)
  const isRunPassing = pose === 'run2' || pose === 'run4';
  const legsRig = isRunPassing ? shiftRig(baseRig, 0, 1) : baseRig;
  // Universal waist snap: ALWAYS uses the exact idle height formula across ALL poses & mixed combos
  const torsoYOff = getTorsoAttachOffsetY(sel.bodyId, sel.legsId, pose);
  const torsoRig = shiftRig(baseRig, 0, torsoYOff);
  // Universal shoulder snap: keep dynamic-pose arms and weapon hands attached to each torso's shoulders
  const armRig = shiftRig(baseRig, 0, torsoYOff + anchors.armOffsetY);
  const isCustomIdleBody = anchors.hasCustomIdleArms && pose === 'idle';
  const usesHighCollar = anchors.usesHighCollar;
  const isRunPose = pose === 'run1' || pose === 'run2' || pose === 'run3' || pose === 'run4';

  // Draw Seraphion left crystal sword behind torso (symmetrical twin greatsword silhouette matching mockup!)
  if (sel.accessoryStyle === 'seraph_twin_left') {
    const lx = pose === 'idle' ? torsoRig.torsoX - 5 : armRig.backArm[2] - 1;
    const ly = pose === 'idle' ? torsoRig.torsoY + 1 : armRig.backArm[3];
    const lp = (bx: number, by: number, color: string) => px(g, bx, by, 1, 1, color);
    if (pose === 'idle') {
      // Gold pommel & diagonal left crystal sword fanning up-left symmetrically
      lp(lx - 1, ly + 1, '#c98e26');
      lp(lx - 2, ly + 1, '#ffe066');
      lp(lx - 2, ly, '#151929');
      // Chunkier gold crossguard matching right sword
      lp(lx - 2, ly - 3, '#ffe066');
      lp(lx - 2, ly - 2, '#e8b33d');
      lp(lx - 3, ly - 2, '#ffe066');
      lp(lx - 3, ly - 1, '#e8b33d');
      lp(lx - 4, ly - 1, '#e8b33d');
      lp(lx - 4, ly, '#ffe066');
      lp(lx - 5, ly, '#c98e26');
      for (let t = 1; t <= 7; t++) {
        const cx = lx - 2 - t;
        const cy = ly - 2 - t;
        if (t <= 6) {
          lp(cx + 1, cy, t >= 5 ? '#ffffff' : '#b6f6ff');
          lp(cx, cy, t === 6 ? '#ffffff' : t % 2 === 0 ? '#b6f6ff' : '#4cd5ff');
          lp(cx - 1, cy, '#1f8fd8');
          lp(cx, cy + 1, '#4cd5ff');
        } else {
          lp(cx + 1, cy, '#b6f6ff');
          lp(cx, cy, '#ffffff');
          lp(cx, cy - 1, '#ffffff');
        }
      }
    } else if (pose === 'parry') {
      // Guarded angled up-left behind shield arm
      lp(lx, ly + 1, '#151929');
      px(g, lx - 2, ly, 4, 1, '#e8b33d');
      for (let t = 1; t <= 7; t++) {
        const cx = lx - Math.floor(t * 0.55);
        const cy = ly - t;
        lp(cx, cy, t >= 6 ? '#ffffff' : t % 2 === 0 ? '#b6f6ff' : '#4cd5ff');
        lp(cx - 1, cy, '#1f8fd8');
      }
    } else if (pose === 'plunge') {
      // Twin diagonal wing-like grip fanned up-left above the diving right sword
      lp(lx - 1, ly, '#e8b33d');
      lp(lx - 2, ly - 1, '#ffe066');
      for (let t = 1; t <= 6; t++) {
        const cx = lx - 1 - t;
        const cy = ly - 1 - Math.floor(t * 0.85);
        lp(cx, cy, t >= 5 ? '#ffffff' : t % 2 === 0 ? '#b6f6ff' : '#4cd5ff');
        lp(cx, cy + 1, '#1f8fd8');
      }
    } else {
      // Fanned clearly above-left on run1..4 so both twin crystal swords read distinctly
      const ox = isRunPose ? lx : lx;
      const oy = isRunPose ? ly - 2 : ly;
      lp(ox, oy + 1, '#ffe066');
      px(g, ox - 2, oy - 2, 1, 4, '#e8b33d');
      for (let t = 1; t <= 7; t++) {
        const cx = ox - 2 - t;
        const cy = oy - 1 - Math.floor(t * (isRunPose ? 0.92 : 0.72));
        if (t < 6) {
          lp(cx, cy - 1, t >= 4 ? '#ffffff' : '#b6f6ff');
          lp(cx, cy, t % 2 === 0 ? '#4cd5ff' : '#b6f6ff');
          lp(cx, cy + 1, '#1f8fd8');
        } else {
          lp(cx, cy, '#ffffff');
        }
      }
    }
  }
  // Back arm behind torso (skipped on custom idle body maps that draw exact arms with black creases)
  if (!isCustomIdleBody) {
    drawArm(g, armRig.backArm, sel.bodyId, false);
  }
  // Sword behind body on all 4 run frames
  if (isRunPose) {
    drawWeapon(g, armRig, sel.weaponPalette, sel.weaponId, sel.bodyId);
  }
  // Legs & bare white briefs (planted strictly on ground line during run1-run4, idle, attack, parry)
  drawLegs(g, legsRig, sel.legsId, pose, sel.bodyId);
  // Accessory collar behind armor so it never erases chestplate details
  drawAccessoryOnBody(g, torsoRig, sel.accessoryStyle, sel.accessoryPrimary, sel.accessoryAccent, sel.bodyId);
  // Torso armor / bare skin snapped flush onto active legs
  drawTorso(g, torsoRig, sel.bodyId, sel.legsId, pose);
  // Red scarf collar sits nicely on top of tunic collar (high-collar armors draw thin neck band after drawHead)
  if (sel.accessoryStyle === 'cloak' && !usesHighCollar) {
    drawAccessoryOnBody(g, torsoRig, sel.accessoryStyle, sel.accessoryPrimary, sel.accessoryAccent, sel.bodyId);
  }
  // Head / hood / horned helm snapped flush onto snapped torso collar
  drawHead(g, torsoRig, sel.headId, sel.bodyId);
  // For high-collar armors, draw thin 1px neck scarf right on top of the black neck seam under the visor
  if (sel.accessoryStyle === 'cloak' && usesHighCollar) {
    drawAccessoryOnBody(g, torsoRig, sel.accessoryStyle, sel.accessoryPrimary, sel.accessoryAccent, sel.bodyId);
  }
  // Front arm (skipped on custom idle body maps so exact chest/pauldron/sword hand stays crisp)
  if (!isCustomIdleBody) {
    drawArm(g, armRig.frontArm, sel.bodyId, true);
  }
  // Foreground weapon (REST_SIDE uses torsoRig hand anchor; dynamic poses follow armRig hand)
  if (!isRunPose) {
    drawWeapon(g, pose === 'idle' ? torsoRig : armRig, sel.weaponPalette, sel.weaponId, sel.bodyId);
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
    run3: buildPoseCanvas('run3', sel),
    run4: buildPoseCanvas('run4', sel),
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
  accessoryAccent: string,
  evolvedIds: string[] = []
): PlayerVisualSelection {
  const evo = new Set(evolvedIds);
  const headId =
    equipped.head && EQUIPMENT_MAP[equipped.head]
      ? equipped.head === 'volc_head' && evo.has('volc_head')
        ? 'seraph_head'
        : equipped.head
      : null;
  const bodyId =
    equipped.body && EQUIPMENT_MAP[equipped.body]
      ? equipped.body === 'volc_body' && evo.has('volc_body')
        ? 'seraph_body'
        : equipped.body
      : null;
  const legsId =
    equipped.legs && EQUIPMENT_MAP[equipped.legs]
      ? equipped.legs === 'volc_legs' && evo.has('volc_legs')
        ? 'seraph_legs'
        : equipped.legs
      : null;
  const accessoryId =
    equipped.accessory && EQUIPMENT_MAP[equipped.accessory]
      ? equipped.accessory === 'volc_emblem' && evo.has('volc_emblem')
        ? 'seraph_sword_left'
        : equipped.accessory
      : null;
  const weaponId =
    equipped.weapon && EQUIPMENT_MAP[equipped.weapon]
      ? equipped.weapon === 'volc_sword' && evo.has('volc_sword')
        ? 'seraph_sword_right'
        : equipped.weapon
      : null;

  return {
    headId,
    bodyId,
    legsId,
    accessoryId,
    weaponId,
    weaponPalette,
    accessoryStyle,
    accessoryPrimary,
    accessoryAccent,
  };
}
