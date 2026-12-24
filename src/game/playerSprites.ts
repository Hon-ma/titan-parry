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

// Dynamic pose torso without custom arms (arms drawn via drawArm)
const ELDER_BODY_NO_ARMS_MAP = [
  '...k1gkkkg1k..', // 0  collar rim
  '..k2g1111g2k..', // 1  upper chest + gorget
  '..k11g33g11k..', // 2  emerald chest frame
  '...k2GWEG2k...', // 3  crystal apex
  '...k2GWEG2k...', // 4  crystal heart
  '...k2GEeG2k...', // 5  crystal base
  '...k1g33g1k...', // 6  lower cuirass
  '..kgG22Ggk..', // 7  golden waist belt
  '..k12GG21k..', // 8  upper robe waist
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

// Dark Asura palette: crisp charcoal-obsidian war-god steel + violet lightning + crimson lotus + antique gold trim
const ASHURA_PAL: Record<string, string> = {
  k: '#090a12', // crisp outline & divider
  v: '#05040a', // deep shadowed helm interior
  '1': '#1d1b2c', // deep obsidian armor shadow
  '2': '#312c4d', // main dark indigo-obsidian plate (pops cleanly against dark bg)
  '3': '#4c4573', // lit obsidian bevel
  s: '#9ba3c7', // cool steel edge highlight
  g: '#8a6f2e', // muted antique gold shadow
  G: '#d4b157', // muted antique gold crest/guard
  Y: '#f6df8c', // bright gold tip glint
  p: '#7a25c4', // deep violet shade
  V: '#c45cff', // vivid violet lightning
  L: '#ebbdff', // bright electric lavender glint
  r: '#c2185b', // deep crimson lotus
  R: '#ff3388', // glowing crimson core / eyes
  W: '#ffd6e8', // hot pale rose pinpoint glint
};

// Symmetrical obsidian samurai kabuto with sweeping violet-tipped oni horns, gold crescent maedate & twin crimson eyes (12x8)
const ASHURA_HEAD_MAP = [
  '.k........k.', // 0  horn tips outline
  'kLk..kk..kLk', // 1  electric violet horn tips + crown apex
  '.kVkkGGkkVk.', // 2  violet horn shafts + centered gold maedate base
  '..k2GYYG2k..', // 3  sharp golden crescent crest across brow
  '..k232232k..', // 4  flared obsidian brow plate
  '..k1vRvRvk..', // 5  deep void visor with twin glowing crimson eyes
  '..k21vv12k..', // 6  iron menpo cheek guards
  '...kk11kk...', // 7  crisp chin divider meeting torso collar
];

// Symmetrical layered war-god pauldrons rimmed in violet lightning, crimson chest sigil & armored kusazuri waist (14x9, idle)
const ASHURA_BODY_MAP = [
  'Vk3k12kk21k3kV', // 0  upturned violet-tipped sode shoulder crests
  'p322k1221k223p', // 1  heavy armored pauldrons + dark collar seam
  'kVs1k3sR3k1sVk', // 2  violet rims + glowing crimson chest sigil top
  '.k11k2RWRk11k.', // 3  obsidian upper torso + radiant crimson core
  'k12k12rRr21k2k', // 4  gauntlet arms + tapered crimson war-sigil
  'k22k122g221k2k', // 5  iron waist plates + antique gold clasp
  'k2rk1gG2Gg1krk', // 6  crimson wrist wraps + armored belt
  'k32k1221221k2k', // 7  layered kusazuri waist trim
  '.kkk12pp21kkkk', // 8  fists + symmetrical violet waist hem locked flush above legs
];

// Dynamic pose torso without custom arms (arms drawn via drawArm)
const ASHURA_BODY_NO_ARMS_MAP = [
  '...k12kk21k...', // 0  collar rim
  '..k12s22s21k..', // 1  upper chest armor
  '...k3sRR3k....', // 2  crimson sigil apex
  '...k2RWR2k....', // 3  radiant crimson core
  '...k2rRr2k....', // 4  sigil base
  '...k12g22k....', // 5  waist plate
  '..k1gG2Gg1k...', // 6  gold clasp belt
  '..k1221221k...', // 7  kusazuri trim
  '..k12pp21k....', // 8  hem joining legs
];

// Separated obsidian greaves with violet knee highlights, crimson ankle lacing & steel sabatons (10x6, idle)
const ASHURA_LEGS_MAP = [
  '.k12kk21k.', // 0  upper thigh plates directly beneath kusazuri
  '.k2VkkV2k.', // 1  vivid violet knee-guard crests
  '.k23kk32k.', // 2  shin bevels with crisp leg gap
  '.k1rkk1rk.', // 3  crimson ankle lacing
  'k23skks32k', // 4  flared steel-trimmed sabatons
  'kkkkkkkkkk', // 5  crisp flat floor contact outline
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
  elder_body: {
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
  ashura_body: {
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
    if (headId === 'volc_head' || headId === 'elder_head' || headId === 'ashura_head') return 1; // chin divider sits at headY+1; shift down to meet collar at torsoY-3 (y=10)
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
  } else if (headId === 'elder_head') {
    // 1:1 emerald hood with gold diadem, pitch-black face void, and single glowing white eye pixel
    plotMap(g, rig.headX - 5, rig.headY + headYOff - 7, ELDER_HEAD_MAP, ELDER_PAL);
  } else if (headId === 'ashura_head') {
    // Obsidian kabuto with jagged violet-tipped oni horns, gold crest & twin glowing crimson eyes
    plotMap(g, rig.headX - 6, rig.headY + headYOff - 7, ASHURA_HEAD_MAP, ASHURA_PAL);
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
    if (bodyId !== 'volc_body' && bodyId !== 'sand_body' && bodyId !== 'elder_body' && bodyId !== 'ashura_body') {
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
  if (legsId === 'elder_legs' && pose === 'idle') {
    // Seal hip band on lighter torsos so robe top locks flush against waist
    if (bodyId !== 'volc_body' && bodyId !== 'sand_body' && bodyId !== 'elder_body' && bodyId !== 'ashura_body') {
      px(g, rig.torsoX - 4, rig.torsoY + 3, 8, 1, '#184637');
      px(g, rig.torsoX - 1, rig.torsoY + 3, 2, 1, '#090a12');
    }
    // 12px wide long gold-trimmed emerald robe centered dead-on beneath hood & chestplate
    plotMap(g, rig.torsoX - 6, rig.torsoY + 4, ELDER_LEGS_MAP, ELDER_PAL);
    return;
  }
  if (legsId === 'ashura_legs' && pose === 'idle') {
    if (bodyId !== 'volc_body' && bodyId !== 'sand_body' && bodyId !== 'elder_body' && bodyId !== 'ashura_body') {
      px(g, rig.torsoX - 4, rig.torsoY + 3, 8, 1, '#242138');
      px(g, rig.torsoX - 1, rig.torsoY + 3, 2, 1, '#090a12');
    }
    plotMap(g, rig.torsoX - 5, rig.torsoY + 4, ASHURA_LEGS_MAP, ASHURA_PAL);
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
    } else if (legsId === 'elder_legs') {
      // Dynamic pose flowing emerald mage robe legs with gold hem & boots
      drawLimb(g, x1, y1, x2, y2 - 1, 2, isFront ? '#286e54' : '#184637');
      px(g, x1, y1, 2, 1, '#090a12');
      if (isFront) {
        drawLimb(g, x1 + 1, y1 + 1, x2 + 1, y2 - 2, 1, '#d6b03c');
      }
      px(g, x2 - 1, y2 - 1, 3, 1, isFront ? '#d6b03c' : '#8c6c1e');
      px(g, x2, y2, 3, 1, isFront ? '#d6b03c' : '#8c6c1e');
      px(g, x2 + 2, y2, 1, 1, '#ffef8a');
    } else if (legsId === 'ashura_legs') {
      // Dynamic pose obsidian samurai greaves with violet knee accents & crimson lacing
      drawLimb(g, x1, y1, x2, y2 - 1, 2, isFront ? '#242138' : '#141320');
      px(g, x1, y1, 2, 1, '#090a12');
      if (isFront) {
        drawLimb(g, x1 + 1, y1 + 2, x2 + 1, y2 - 1, 1, '#3b3656');
      }
      const kneeX = Math.round((x1 + x2) * 0.5);
      const kneeY = Math.round((y1 + y2) * 0.5) - 1;
      px(g, kneeX + (isFront ? 1 : 0), kneeY, 1, 1, isFront ? '#b84dff' : '#7a25c4');
      px(g, x2, y2 - 1, 2, 1, isFront ? '#c2185b' : '#141320');
      px(g, x2, y2, 3, 1, isFront ? '#3b3656' : '#242138');
      px(g, x2 + 2, y2, 1, 1, '#7d85a6');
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
  } else if (bodyId === 'elder_body') {
    // 1:1 emerald mage chestplate with upturned wing pauldrons & radiant emerald prism core
    plotMap(
      g,
      rig.torsoX - 7,
      rig.torsoY - 5,
      pose === 'idle' ? ELDER_BODY_MAP : ELDER_BODY_NO_ARMS_MAP,
      ELDER_PAL
    );
    if (pose !== 'idle') {
      // Subtle flowing robe skirt rim connecting torso to moving legs
      px(g, rig.torsoX - 3, rig.torsoY + 4, 6, 1, '#184637');
      px(g, rig.torsoX - 1, rig.torsoY + 4, 2, 1, '#d6b03c');
    }
  } else if (bodyId === 'ashura_body') {
    // Obsidian war-god armor with violet-rimmed sode pauldrons & glowing crimson core sigil
    plotMap(
      g,
      rig.torsoX - 7,
      rig.torsoY - 5,
      pose === 'idle' ? ASHURA_BODY_MAP : ASHURA_BODY_NO_ARMS_MAP,
      ASHURA_PAL
    );
    if (pose !== 'idle') {
      px(g, rig.torsoX - 3, rig.torsoY + 4, 6, 1, '#242138');
      px(g, rig.torsoX - 1, rig.torsoY + 4, 2, 1, '#b84dff');
    }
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
  } else if (bodyId === 'elder_body') {
    col = isFront ? '#286e54' : '#184637';
    handCol = isFront ? '#d6b03c' : '#8c6c1e';
  } else if (bodyId === 'ashura_body') {
    col = isFront ? '#242138' : '#141320';
    handCol = isFront ? '#c2185b' : '#3b3656';
  }
  drawLimb(g, x1, y1, x2, y2, 2, col);
  px(g, x2, y2, 2, 2, handCol);
  if (bodyId === 'sand_body' && isFront) {
    px(g, x1, y1, 2, 1, '#f4e7c5'); // bone shoulder highlight matching reference
  } else if (bodyId === 'elder_body' && isFront) {
    px(g, x1, y1, 2, 1, '#ffef8a'); // golden shoulder leaf rim
  } else if (bodyId === 'ashura_body' && isFront) {
    px(g, x1, y1, 2, 1, '#b84dff'); // violet lightning sode rim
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
 * Dark Asura floating 6-node shura halo ring accessory:
 * Delicate 1px obsidian-gold circular ring echoing Asura's six arms,
 * dotted with 6 softly pulsing violet (#cc55ff) and crimson (#ff3388) rune nodes.
 */
export function drawFloatingAshuraRing(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  footY: number,
  facing: number,
  nowMs: number,
  primaryColor = '#cc55ff',
  accentColor = '#ff3388'
) {
  const f = facing >= 0 ? 1 : -1;
  const bob = Math.sin(nowMs * 0.0046) * 1.1;
  // Offset slightly farther back so the halo has crisp breathing room from the helm & sode pauldrons
  const cx = Math.round(centerX - f * 15);
  const cy = Math.round(footY - 21 + bob);
  const rot = nowMs * 0.0018 * f;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0085);

  const ringDark = '#2b2640';
  const ringGold = '#b08e3c';
  const ringMid = '#61568a';

  // Delicate 1px hollow circular halo ring (radius 5px, crisp single-pixel points)
  const ringPts: Array<[number, number, string]> = [
    [-2, -5, ringMid], [-1, -5, ringGold], [0, -5, ringGold], [1, -5, ringGold], [2, -5, ringMid],
    [-4, -4, ringDark], [-3, -4, ringMid], [3, -4, ringMid], [4, -4, ringDark],
    [-4, -3, ringMid], [4, -3, ringMid],
    [-5, -2, ringDark], [-5, -1, ringMid], [-5, 0, ringGold], [-5, 1, ringMid], [-5, 2, ringDark],
    [5, -2, ringDark], [5, -1, ringMid], [5, 0, ringGold], [5, 1, ringMid], [5, 2, ringDark],
    [-4, 3, ringMid], [4, 3, ringMid],
    [-4, 4, ringDark], [-3, 4, ringMid], [3, 4, ringMid], [4, 4, ringDark],
    [-2, 5, ringMid], [-1, 5, ringGold], [0, 5, ringGold], [1, 5, ringGold], [2, 5, ringMid],
  ];
  for (const [dx, dy, col] of ringPts) {
    px(ctx, cx + dx, cy + dy, 1, 1, col);
  }

  // 6 slowly orbiting violet/crimson rune nodes pinned directly along the halo with crisp inner ticks
  for (let i = 0; i < 6; i++) {
    const ang = rot + (i * Math.PI) / 3;
    const nx = Math.round(cx + Math.cos(ang) * 5.2);
    const ny = Math.round(cy + Math.sin(ang) * 5.2);
    const tx = Math.round(cx + Math.cos(ang) * 3.8);
    const ty = Math.round(cy + Math.sin(ang) * 3.8);
    const isCrimson = i % 2 === 1;
    px(ctx, tx, ty, 1, 1, ringDark);
    px(ctx, nx, ny, 1, 1, isCrimson ? accentColor : primaryColor);
    if ((i + (pulse > 0.5 ? 0 : 1)) % 3 === 0) {
      px(ctx, nx, ny, 1, 1, isCrimson ? '#ffd6e8' : '#f1d6ff');
    }
  }

  // Crisp 3x3 central war-god lotus diamond crest (no blocky cross aura)
  px(ctx, cx, cy - 2, 1, 1, '#090a12');
  px(ctx, cx, cy + 2, 1, 1, '#090a12');
  px(ctx, cx - 2, cy, 1, 1, '#090a12');
  px(ctx, cx + 2, cy, 1, 1, '#090a12');
  px(ctx, cx, cy - 1, 1, 1, primaryColor);
  px(ctx, cx, cy + 1, 1, 1, primaryColor);
  px(ctx, cx - 1, cy, 1, 1, accentColor);
  px(ctx, cx + 1, cy, 1, 1, accentColor);
  px(ctx, cx, cy, 1, 1, pulse > 0.45 ? '#ffd6e8' : '#f1d6ff');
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
      // Swept-back golden crescent-lotus cradle
      const tx = x - 10;
      const ty = y - 4;
      plotStaff(tx + 2, ty + 1, '#d6b03c');
      plotStaff(tx + 1, ty - 1, '#d6b03c');
      plotStaff(tx + 1, ty + 2, '#8c6c1e');
      plotStaff(tx, ty - 2, '#ffef8a');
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
      const tx = x - 10;
      const ty = y - 5;
      plotStaff(tx + 2, ty + 1, '#d6b03c');
      plotStaff(tx + 1, ty - 2, '#ffef8a');
      plotStaff(tx + 1, ty + 2, '#d6b03c');
      plotStaff(tx - 1, ty - 2, '#ffef8a');
      drawDiamondGem(tx, ty);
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
      drawDiamondGem(tx + 1, y + 1);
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
    // Slightly longer sleek obsidian odachi crackling with violet lightning edge & crimson hilt wrap
    const p = (bx: number, by: number, color: string) => px(g, bx, by, 1, 1, color);
    if (dir === 'REST_SIDE') {
      // Pommel + crimson grip anchored cleanly to right hand (hx, hy) + gold tsuba guard
      p(hx - 1, hy + 2, '#d4b157');
      p(hx, hy + 1, '#c2185b');
      p(hx + 1, hy, '#ff3388');
      p(hx + 1, hy - 1, '#d4b157');
      p(hx + 2, hy, '#8a6f2e');
      p(hx + 2, hy - 1, '#d4b157');
      // Gently curved sleek katana blade with unbroken luminous violet cutting edge over steel/obsidian spine
      for (let i = 0; i < 10; i++) {
        const bx = hx + 2 + i;
        const by = hy - 2 - i + (i >= 6 ? 1 : 0);
        p(bx, by, i >= 8 ? '#ffffff' : i >= 6 ? '#ebbdff' : '#c45cff');
        if (i < 9) {
          p(bx, by + 1, i >= 7 ? '#c45cff' : '#9ba3c7');
        }
        if (i < 8) {
          p(bx + 1, by + 1, '#312c4d');
        }
      }
      // Subtle violet lightning fleck near upper blade tip
      p(hx + 11, hy - 10, '#e3a8ff');
    } else if (dir === 'RUN') {
      p(x + 1, y, '#c2185b');
      p(x, y, '#ff3388');
      p(x - 1, y - 1, '#d4b157');
      p(x - 1, y + 1, '#8a6f2e');
      for (let i = 0; i < 10; i++) {
        const bx = x - 2 - i;
        const by = y - Math.floor(i * 0.45);
        p(bx, by, i >= 8 ? '#f1d6ff' : i % 2 === 0 ? '#cc55ff' : '#7d85a6');
        p(bx, by + 1, '#242138');
      }
    } else if (dir === 'REST_BACK') {
      p(x, y - 1, '#c2185b');
      p(x - 1, y, '#d4b157');
      for (let i = 0; i < 10; i++) {
        const bx = x - 2 - i;
        const by = y - 1 - Math.floor(i * 0.6);
        p(bx, by, i >= 8 ? '#f1d6ff' : i % 2 === 0 ? '#cc55ff' : '#7d85a6');
        p(bx, by + 1, '#242138');
      }
    } else if (dir === 'JUMP') {
      p(x, y + 1, '#c2185b');
      p(x + 1, y, '#d4b157');
      for (let i = 0; i < 10; i++) {
        const bx = x + 2 + i;
        const by = y - 1 - Math.floor(i * 0.6);
        p(bx, by, i >= 8 ? '#f1d6ff' : i % 2 === 0 ? '#cc55ff' : '#7d85a6');
        p(bx, by + 1, '#242138');
      }
    } else if (dir === 'SLASH') {
      // Sweeping long horizontal crimson/violet odachi slash
      p(x - 1, y, '#c2185b');
      p(x, y, '#ff3388');
      px(g, x + 1, y - 2, 1, 5, '#d4b157');
      for (let i = 0; i < 12; i++) {
        const bx = x + 2 + i;
        p(bx, y - 1, i >= 9 ? '#f1d6ff' : i % 2 === 0 ? '#cc55ff' : '#e3a8ff');
        p(bx, y, i >= 10 ? '#ff99c2' : '#7d85a6');
        if (i < 10) p(bx, y + 1, '#242138');
      }
    } else if (dir === 'PARRY') {
      p(x, y + 1, '#c2185b');
      p(x, y + 2, '#ff3388');
      px(g, x - 2, y, 5, 1, '#d4b157');
      for (let i = 0; i < 10; i++) {
        p(x, y - 1 - i, '#242138');
        p(x + 1, y - 1 - i, i >= 8 ? '#f1d6ff' : i % 2 === 0 ? '#cc55ff' : '#7d85a6');
      }
    } else if (dir === 'PLUNGE') {
      // Raised tightly so blade tip & outline remain inside 38x26 canvas
      p(x, y - 4, '#c2185b');
      px(g, x - 1, y - 3, 4, 1, '#d4b157');
      for (let i = 0; i < 9; i++) {
        const by = y - 2 + i;
        p(x, by, '#242138');
        p(x + 1, by, i >= 7 ? '#f1d6ff' : i % 2 === 0 ? '#cc55ff' : '#7d85a6');
      }
      p(x + 1, y + 6, '#e3a8ff');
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
