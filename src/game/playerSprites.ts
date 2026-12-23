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

const SPRITE_W = 28;
const SPRITE_H = 24;
const ANCHOR_X = 12;
const ANCHOR_Y = 23; // 1px room for bottom outline so feet align to ground_y seamlessly

const OUTLINE_HEX = '#090a12';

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
  headId: string | null
) {
  const hx = rig.headX - 3;
  const hy = rig.headY - 3;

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
    // 1:1 match to user reference image: clean dark-slate helm, gold brow crown w/ single neat center peak, diagonal sweeping gold-tipped horns, horizontal cyan visor slit
    // Left sweeping horn (diagonal out-up: dark base -> gold tip)
    px(g, hx - 1, hy, 1, 1, '#28314c');
    px(g, hx - 2, hy - 1, 2, 1, '#3f4f73');
    px(g, hx - 3, hy - 2, 2, 1, '#d4a43e');
    px(g, hx - 3, hy - 3, 1, 1, '#ffe073');
    // Right sweeping horn (mirror diagonal out-up: dark base -> gold tip)
    px(g, hx + 6, hy, 1, 1, '#28314c');
    px(g, hx + 6, hy - 1, 2, 1, '#3f4f73');
    px(g, hx + 7, hy - 2, 2, 1, '#d4a43e');
    px(g, hx + 8, hy - 3, 1, 1, '#ffe073');
    // Solid clean dark-slate helm dome
    px(g, hx, hy, 6, 6, '#28314c');
    px(g, hx, hy + 1, 2, 5, '#1b2236');
    px(g, hx + 3, hy + 1, 2, 5, '#3f4f73');
    // Clean gold crown brow band + single neat central gold peak
    px(g, hx, hy, 6, 1, '#d4a43e');
    px(g, hx + 2, hy - 1, 2, 1, '#d4a43e');
    px(g, hx + 3, hy - 1, 1, 1, '#ffe073');
    px(g, hx + 1, hy, 4, 1, '#ffe073');
    // Clean HORIZONTAL glowing cyan visor slit
    px(g, hx + 1, hy + 2, 5, 1, '#36c8ff');
    px(g, hx + 2, hy + 2, 3, 1, '#b8f5ff');
    // Clean subtle jaw shadow
    px(g, hx, hy + 5, 6, 1, '#1b2236');
    px(g, hx + 2, hy + 4, 2, 2, '#3f4f73');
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
  legsId: string | null
) {
  const drawOneLeg = (leg: [number, number, number, number], isFront: boolean) => {
    const [x1, y1, x2, y2] = leg;
    if (legsId === 'trav_legs') {
      // Dark trousers + leather boot
      drawLimb(g, x1, y1, x2, y2 - 2, 2, isFront ? '#384866' : '#232c40');
      drawLimb(g, x2, y2 - 2, x2, y2, 2, isFront ? '#785838' : '#4e3a28');
      px(g, x2, y2, 3, 1, isFront ? '#9c7852' : '#5e4631');
    } else if (legsId === 'volc_legs') {
      // 1:1 match to user reference image: clean dark-slate greaves, crisp cyan knee dot, flat gold boot toes
      drawLimb(g, x1, y1, x2, y2 - 1, 2, isFront ? '#28314c' : '#1b2236');
      if (isFront) {
        drawLimb(g, x1 + 1, y1, x2 + 1, y2 - 2, 1, '#3f4f73');
      }
      // Crisp single cyan knee dot on BOTH legs (matches reference!)
      const kneeX = Math.round((x1 + x2) * 0.5);
      const kneeY = Math.round((y1 + y2) * 0.5) - 1;
      px(g, kneeX + (isFront ? 1 : 0), kneeY, 1, 2, '#36c8ff');
      if (isFront) {
        px(g, kneeX + 1, kneeY, 1, 1, '#99f2ff');
      }
      // Clean flat gold boot sole/toe
      px(g, x2, y2 - 1, 3, 1, isFront ? '#3f4f73' : '#28314c');
      px(g, x2, y2, 3, 1, isFront ? '#d4a43e' : '#b88c32');
      if (isFront) {
        px(g, x2 + 1, y2, 1, 1, '#ffe073');
      }
    } else {
      // Bare legs (skin tone) below white briefs
      drawLimb(g, x1, y1 + 1, x2, y2, 2, isFront ? SKIN_MID : SKIN_DARK);
      px(g, x2, y2, 3, 1, isFront ? SKIN_MID : SKIN_DARK);
    }
  };

  // Back leg first
  drawOneLeg(rig.backLeg, false);
  // Bare white briefs/shorts ("白のパンツだけ履かせてあげて")
  if (!legsId) {
    px(g, rig.torsoX - 3, rig.torsoY + 2, 6, 3, UNDER_DARK);
    px(g, rig.torsoX - 2, rig.torsoY + 2, 5, 2, UNDER_LIGHT);
    px(g, rig.torsoX - 3, rig.torsoY + 2, 6, 1, '#dce5f4');
  }
  drawOneLeg(rig.frontLeg, true);
  // Keep front waistband crisp when bare legs
  if (!legsId) {
    px(g, rig.torsoX - 2, rig.torsoY + 2, 5, 2, UNDER_LIGHT);
    px(g, rig.torsoX, rig.torsoY + 3, 1, 1, UNDER_DARK);
  }
}

function drawTorso(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  bodyId: string | null,
  legsId: string | null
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
    // 1:1 match to user reference image:
    // Broad gold-rimmed pauldrons w/ gold peak dot, clean dark-slate cuirass, prominent round gold-ringed cyan chest core, clean waist
    // Main cuirass body
    px(g, tx, ty, 6, 6, '#28314c');
    px(g, tx, ty, 1, 6, '#1b2236');
    px(g, tx + 1, ty, 4, 1, '#3f4f73');
    // Broad shoulder pauldrons overhanging BOTH arms with gold top stud & crisp gold bottom rim
    px(g, tx - 2, ty, 3, 2, '#28314c');
    px(g, tx - 1, ty, 1, 1, '#ffe073');
    px(g, tx - 2, ty + 1, 3, 1, '#d4a43e');
    px(g, tx + 5, ty, 3, 2, '#28314c');
    px(g, tx + 6, ty, 1, 1, '#ffe073');
    px(g, tx + 5, ty + 1, 3, 1, '#d4a43e');
    // Prominent circular glowing cyan chest reactor core completely ringed in gold!
    px(g, tx + 2, ty + 1, 2, 1, '#d4a43e'); // top ring
    px(g, tx + 1, ty + 2, 4, 2, '#d4a43e'); // middle outer gold
    px(g, tx + 2, ty + 4, 2, 1, '#d4a43e'); // bottom ring
    px(g, tx + 2, ty + 1, 1, 1, '#ffe073');
    px(g, tx + 2, ty + 2, 2, 2, '#36c8ff'); // bright cyan core
    px(g, tx + 2, ty + 2, 1, 1, '#dcfcfe'); // inner glint
    // Clean waist armor shading + crisp gold side edge dot
    px(g, tx, ty + 5, 6, 1, '#1b2236');
    px(g, tx + 1, ty + 5, 4, 1, '#3f4f73');
    px(g, tx + 5, ty + 5, 1, 1, '#d4a43e');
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
  let col = isFront ? SKIN_MID : SKIN_DARK;
  let handCol = isFront ? SKIN_LIGHT : SKIN_DARK;
  if (bodyId === 'trav_body') {
    col = isFront ? '#445e8c' : '#273854';
    handCol = isFront ? '#9c7852' : '#5e4631';
  } else if (bodyId === 'volc_body') {
    col = isFront ? '#28314c' : '#1b2236';
    handCol = isFront ? '#3f4f73' : '#28314c';
  }
  drawLimb(g, x1, y1, x2, y2, 2, col);
  px(g, x2, y2, 2, 2, handCol);
}

function drawAccessoryOnBody(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  style: AccessoryVisualStyle,
  primary: string,
  accent: string
) {
  if (style === 'cloak') {
    // Crisp scarf collar around shoulders (tail is simulated in Player.draw)
    px(g, rig.torsoX - 4, rig.torsoY - 3, 7, 2, primary);
    px(g, rig.torsoX - 5, rig.torsoY - 2, 3, 2, accent);
    px(g, rig.torsoX - 3, rig.torsoY - 2, 4, 1, '#9c1430');
  } else if (style === 'abyss_cloak') {
    // Subtle dark-navy back attachment tucked cleanly behind shoulder
    px(g, rig.torsoX - 4, rig.torsoY - 2, 1, 2, primary);
  } else if (style === 'emblem') {
    // Floating rune stone tablet is rendered dynamically via drawFloatingRuneTablet
    // so it visibly hovers behind the player's shoulder without obscuring the armor.
  }
}

export function drawAbyssCloakPreview(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  nowMs: number,
  primaryColor = '#232952',
  accentColor = '#d4a43e'
) {
  // 1:1 match to user reference image:
  // Deep midnight navy-indigo cape draping GRACEFULLY DOWN behind the left side with a crisp GOLD bottom hem!
  const sway = Math.round(Math.sin(nowMs * 0.0045) * 0.7);
  const outline = '#080a12';
  const foldDark = '#181d3b';
  const foldLight = '#343e73';
  const goldHi = '#ffe073';

  // Vertical columns from left trailing tip sweeping up right to behind shoulder
  // [dx, topYOffFromFoot, botYOffFromFoot]
  const cols: Array<[number, number, number]> = [
    [-11 + sway, -6, -4],
    [-10 + sway, -8, -4],
    [-9 + sway, -10, -4],
    [-8 + sway, -12, -3],
    [-7, -12, -3],
    [-6, -13, -3],
    [-5, -13, -4],
    [-4, -14, -4],
  ];

  // 1. Crisp 1px dark outline pass
  for (const [dx, topOff, botOff] of cols) {
    const x = footX + dx;
    const y0 = footY + topOff;
    const y1 = footY + botOff;
    px(ctx, x - 1, y0, 3, y1 - y0 + 1, outline);
    px(ctx, x, y0 - 1, 1, y1 - y0 + 3, outline);
  }

  // 2. Deep navy-indigo fabric fill + subtle vertical fold + crisp GOLD bottom hem
  for (let i = 0; i < cols.length; i++) {
    const [dx, topOff, botOff] = cols[i];
    const x = footX + dx;
    const y0 = footY + topOff;
    const y1 = footY + botOff;
    const h = Math.max(1, y1 - y0 + 1);
    const col = i === 1 || i === 4 ? foldDark : i === 2 || i === 3 ? foldLight : primaryColor;
    px(ctx, x, y0, 1, h, col);
    // Crisp antique gold bottom hem border (matches target image!)
    px(ctx, x, y1, 1, 1, i <= 2 ? goldHi : accentColor);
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

function drawWeapon(
  g: CanvasRenderingContext2D,
  rig: PoseRig,
  pal: PlayerWeaponVisualPalette,
  weaponId: string | null
) {
  const { x, y, dir } = rig.sword;
  const isBareSword = !weaponId;
  const isVolcSword = weaponId === 'volc_sword';
  const len = isBareSword ? 5 : isVolcSword ? 10 : 8;

  if (isVolcSword) {
    // 1:1 match to user reference image:
    // clean gold crossguard, bold slate-blue broadsword blade, crisp bright cyan center fuller, bright white-blue upper razor edge
    if (dir === 'REST_SIDE') {
      px(g, x, y, 2, 1, '#d4a43e');
      px(g, x - 1, y - 1, 4, 1, '#d4a43e');
      px(g, x, y - 1, 2, 1, '#ffe073');
      for (let i = 0; i < len - 1; i++) {
        const bx = x + Math.floor(i * 0.65);
        const by = y - 2 - i;
        px(g, bx, by, 3, 1, '#28314c');
        px(g, bx, by, 1, 1, i >= len - 4 ? '#eaf6ff' : '#6d84b0');
        px(g, bx + 1, by, 1, 1, i >= len - 3 ? '#99f2ff' : '#36c8ff');
        px(g, bx + 2, by, 1, 1, i >= len - 5 ? '#6d84b0' : '#28314c');
      }
      // Clean rounded-sharp white-blue tip
      const txTip = x + Math.floor((len - 2) * 0.65) + 1;
      const tyTip = y - 2 - (len - 1);
      px(g, txTip - 1, tyTip, 2, 1, '#ffffff');
      px(g, txTip, tyTip + 1, 1, 1, '#99f2ff');
    } else if (dir === 'RUN') {
      px(g, x, y, 2, 1, '#d4a43e');
      px(g, x - 1, y - 1, 2, 3, '#d4a43e');
      for (let i = 0; i < len - 1; i++) {
        const bx = x - 2 - i;
        const by = y - Math.floor(i * 0.55);
        px(g, bx, by, 2, 3, '#28314c');
        px(g, bx, by, 2, 1, i >= len - 4 ? '#eaf6ff' : '#6d84b0');
        px(g, bx, by + 1, 2, 1, i >= len - 3 ? '#99f2ff' : '#36c8ff');
      }
    } else if (dir === 'REST_BACK') {
      px(g, x - 1, y - 1, 2, 3, '#d4a43e');
      for (let i = 0; i < len - 1; i++) {
        const bx = x - 2 - i;
        const by = y - 1 - Math.floor(i * 0.65);
        px(g, bx, by, 2, 3, '#28314c');
        px(g, bx, by, 2, 1, '#6d84b0');
        px(g, bx, by + 1, 2, 1, '#36c8ff');
      }
    } else if (dir === 'JUMP') {
      px(g, x, y - 1, 2, 3, '#d4a43e');
      for (let i = 0; i < len - 1; i++) {
        const bx = x + 1 + Math.floor(i * 0.8);
        const by = y - 1 - Math.floor(i * 0.65);
        px(g, bx, by, 2, 3, '#28314c');
        px(g, bx, by, 1, 1, i >= len - 4 ? '#eaf6ff' : '#6d84b0');
        px(g, bx + 1, by + 1, 1, 1, '#36c8ff');
      }
    } else if (dir === 'SLASH') {
      px(g, x - 1, y - 2, 2, 5, '#d4a43e');
      px(g, x, y - 1, 1, 3, '#ffe073');
      for (let i = 0; i < len - 1; i++) {
        const bx = x + 1 + i;
        px(g, bx, y - 1, 1, 1, i >= len - 3 ? '#ffffff' : '#6d84b0');
        px(g, bx, y, 1, 1, i >= len - 3 ? '#99f2ff' : '#36c8ff');
        if (i < len - 2) px(g, bx, y + 1, 1, 1, '#28314c');
      }
    } else if (dir === 'PARRY') {
      px(g, x - 1, y + 1, 4, 1, '#d4a43e');
      px(g, x, y + 1, 2, 1, '#ffe073');
      for (let i = 0; i < len - 1; i++) {
        px(g, x - 1, y - i, 1, 1, i >= len - 3 ? '#ffffff' : '#6d84b0');
        px(g, x, y - i, 1, 1, i >= len - 3 ? '#99f2ff' : '#36c8ff');
        if (i < len - 2) px(g, x + 1, y - i, 1, 1, '#28314c');
      }
    } else if (dir === 'PLUNGE') {
      px(g, x - 1, y - 1, 4, 1, '#d4a43e');
      px(g, x, y - 1, 2, 1, '#ffe073');
      for (let i = 0; i < len - 1; i++) {
        px(g, x - 1, y + i, 1, 1, '#28314c');
        px(g, x, y + i, 1, 1, i >= len - 3 ? '#99f2ff' : '#36c8ff');
        if (i < len - 2) px(g, x + 1, y + i, 1, 1, '#6d84b0');
      }
    }
    return;
  }

  if (dir === 'REST_SIDE') {
    // Angled greatsword held casually forward-up
    px(g, x, y - 1, 2, 2, pal.hilt);
    for (let i = 0; i < len; i++) {
      const bx = x + 1 + Math.floor(i * 0.7);
      const by = y - 1 - i;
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

function applyCrispOutline(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data, width, height } = img;
  const solid = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    solid[i] = data[i * 4 + 3] > 20 ? 1 : 0;
  }

  const or = parseInt(OUTLINE_HEX.slice(1, 3), 16);
  const og = parseInt(OUTLINE_HEX.slice(3, 5), 16);
  const ob = parseInt(OUTLINE_HEX.slice(5, 7), 16);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (solid[idx]) continue;
      const near =
        (x > 0 && solid[idx - 1]) ||
        (x < width - 1 && solid[idx + 1]) ||
        (y > 0 && solid[idx - width]) ||
        (y < height - 1 && solid[idx + width]);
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

  const rig = POSE_RIGS[pose];

  // Back arm behind torso
  drawArm(g, rig.backArm, sel.bodyId, false);
  // Sword behind body only on RUN / REST_BACK
  if (pose === 'run1' || pose === 'run2') {
    drawWeapon(g, rig, sel.weaponPalette, sel.weaponId);
  }
  // Legs & bare white briefs
  drawLegs(g, rig, sel.legsId);
  // Accessory collar behind armor so it never erases chestplate details
  drawAccessoryOnBody(g, rig, sel.accessoryStyle, sel.accessoryPrimary, sel.accessoryAccent);
  // Torso armor / bare skin
  drawTorso(g, rig, sel.bodyId, sel.legsId);
  // Red scarf collar sits nicely on top of tunic collar
  if (sel.accessoryStyle === 'cloak') {
    drawAccessoryOnBody(g, rig, sel.accessoryStyle, sel.accessoryPrimary, sel.accessoryAccent);
  }
  // Head / hood / horned helm
  drawHead(g, rig, sel.headId);
  // Front arm
  drawArm(g, rig.frontArm, sel.bodyId, true);
  // Foreground weapon
  if (pose !== 'run1' && pose !== 'run2') {
    drawWeapon(g, rig, sel.weaponPalette, sel.weaponId);
  }

  applyCrispOutline(c);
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
