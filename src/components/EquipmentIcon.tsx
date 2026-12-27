import { memo, useEffect, useRef } from 'react';

const ICON_SIZE = 16;

type PixelCtx = CanvasRenderingContext2D;

function px(g: PixelCtx, x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawCrispOutline(canvas: HTMLCanvasElement, color = '#090a12') {
  const g = canvas.getContext('2d');
  if (!g) return;
  const w = canvas.width;
  const h = canvas.height;
  const src = g.getImageData(0, 0, w, h);
  const d = src.data;
  const out: Array<[number, number]> = [];
  const has = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return d[(y * w + x) * 4 + 3] > 180;
  };
  const isSeed = (x: number, y: number) => {
    if (!has(x, y)) return false;
    const i = (y * w + x) * 4;
    return !(d[i] <= 18 && d[i + 1] <= 18 && d[i + 2] <= 24);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (has(x, y)) continue;
      if (isSeed(x - 1, y) || isSeed(x + 1, y) || isSeed(x, y - 1) || isSeed(x, y + 1)) {
        out.push([x, y]);
      }
    }
  }
  g.fillStyle = color;
  for (const [x, y] of out) {
    g.fillRect(x, y, 1, 1);
  }
}

function renderIconToCanvas(id: string | null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ICON_SIZE;
  c.height = ICON_SIZE;
  const g = c.getContext('2d');
  if (!g) return c;
  g.imageSmoothingEnabled = false;

  if (id === null) {
    // Crisp "外す" (unequip / bare) symbol — muted antique circle-slash
    const ring = '#8b97ae';
    const hi = '#c7d0e0';
    px(g, 5, 2, 6, 1, hi);
    px(g, 5, 13, 6, 1, ring);
    px(g, 2, 5, 1, 6, hi);
    px(g, 13, 5, 1, 6, ring);
    px(g, 3, 4, 2, 1, hi);
    px(g, 4, 3, 1, 2, hi);
    px(g, 11, 3, 2, 1, ring);
    px(g, 12, 4, 1, 2, ring);
    px(g, 3, 11, 1, 2, ring);
    px(g, 4, 12, 2, 1, ring);
    px(g, 11, 12, 2, 1, ring);
    px(g, 12, 11, 1, 2, ring);
    // Diagonal slash
    for (let i = 0; i < 8; i++) {
      px(g, 4 + i, 4 + i, 1, 1, '#c96f7b');
      px(g, 4 + i, 5 + i, 1, 1, '#9d4854');
    }
    return c;
  }

  switch (id) {
    case 'trav_head': {
      // Exact match to in-game playerSprites.ts trav_head:
      // side-facing slate-blue hood, back-left peak tail, shadowed right opening, bright cyan eye glint
      // Main body (#3f5c8a)
      px(g, 4, 4, 10, 7, '#3f5c8a');
      px(g, 5, 11, 8, 2, '#23334f');
      // Crown highlight (#6f96cf)
      px(g, 5, 2, 8, 2, '#6f96cf');
      px(g, 7, 2, 5, 3, '#6f96cf');
      px(g, 4, 4, 2, 1, '#587cb5');
      // Dark back edge (#23334f)
      px(g, 3, 4, 3, 7, '#23334f');
      px(g, 4, 11, 1, 1, '#23334f');
      // Pointed hood peak tail sticking out behind (left)
      px(g, 1, 5, 2, 4, '#23334f');
      px(g, 2, 5, 1, 2, '#3f5c8a');
      px(g, 1, 9, 2, 1, '#1a263c');
      // Shadowed face opening on front-right (#141a2b)
      px(g, 8, 7, 6, 4, '#141a2b');
      px(g, 7, 8, 1, 3, '#141a2b');
      // Lower collar rim
      px(g, 5, 11, 8, 2, '#23334f');
      px(g, 6, 11, 6, 1, '#314669');
      // Crisp cyan eye glint matching playerSprites.ts (#66ffff / #e8ffff)
      px(g, 10, 8, 3, 2, '#66ffff');
      px(g, 11, 8, 2, 1, '#e8ffff');
      break;
    }

    case 'trav_body': {
      // Traveler tunic with diagonal leather strap & brass belt buckle
      // Shoulders & sleeves
      px(g, 2, 4, 12, 3, '#445e8c');
      px(g, 2, 6, 3, 5, '#273854');
      px(g, 11, 6, 3, 5, '#3b537e');
      px(g, 2, 10, 3, 1, '#785838');
      px(g, 11, 10, 3, 1, '#9c7852');
      // Collar
      px(g, 5, 2, 6, 2, '#273854');
      px(g, 6, 3, 4, 1, '#182136');
      // Main torso
      px(g, 4, 4, 8, 9, '#445e8c');
      px(g, 4, 4, 3, 9, '#2d4163');
      px(g, 7, 4, 4, 4, '#6a8cc4');
      px(g, 5, 12, 6, 2, '#364d75');
      px(g, 4, 12, 1, 2, '#273854');
      px(g, 11, 12, 1, 2, '#273854');
      // Diagonal leather strap
      for (let i = 0; i < 6; i++) {
        px(g, 4 + i, 4 + i, 2, 1, '#9c703e');
      }
      px(g, 5, 4, 1, 1, '#ba8c56');
      px(g, 7, 6, 1, 1, '#ba8c56');
      // Belt & brass buckle
      px(g, 4, 9, 8, 2, '#5e4024');
      px(g, 7, 9, 2, 2, '#e8c068');
      px(g, 7, 9, 1, 1, '#fff0b3');
      break;
    }

    case 'trav_legs': {
      // Paired leather boots with dark slate trouser cuffs
      // Left boot
      px(g, 3, 3, 4, 4, '#384866');
      px(g, 3, 3, 2, 4, '#4b5f85');
      px(g, 3, 7, 4, 4, '#785838');
      px(g, 4, 7, 2, 3, '#9c7852');
      px(g, 2, 11, 5, 2, '#5e4631');
      px(g, 3, 11, 3, 1, '#8c6844');
      // Right boot
      px(g, 9, 3, 4, 4, '#27334a');
      px(g, 10, 3, 2, 4, '#384866');
      px(g, 9, 7, 4, 4, '#5e4631');
      px(g, 10, 7, 2, 3, '#785838');
      px(g, 9, 11, 5, 2, '#4e3a28');
      px(g, 10, 11, 3, 1, '#785838');
      // Boot fold line
      px(g, 3, 7, 4, 1, '#a9865d');
      px(g, 9, 7, 4, 1, '#8c6844');
      break;
    }

    case 'trav_cloak': {
      // Sweeping crimson scarf-cloak
      px(g, 4, 3, 8, 3, '#d62749');
      px(g, 5, 3, 6, 1, '#ff7799');
      px(g, 3, 4, 10, 3, '#ff3355');
      px(g, 4, 5, 7, 1, '#9c1430');
      // Trailing scarf tails
      px(g, 3, 6, 5, 3, '#d62749');
      px(g, 2, 8, 5, 3, '#b81d3d');
      px(g, 1, 10, 4, 3, '#9c1430');
      px(g, 5, 7, 3, 4, '#ff3355');
      px(g, 6, 9, 2, 3, '#ff6688');
      // Secondary fold on right
      px(g, 8, 6, 4, 4, '#9c1430');
      px(g, 9, 7, 3, 4, '#b81d3d');
      px(g, 10, 10, 2, 3, '#d62749');
      // Highlight edge
      px(g, 2, 11, 2, 1, '#ff6688');
      break;
    }

    case 'trav_sword': {
      // Crisp diagonal steel longsword (bottom-left hilt -> top-right tip)
      // Pommel & grip
      px(g, 2, 12, 2, 2, '#9c7852');
      px(g, 3, 11, 2, 2, '#6e583d');
      px(g, 4, 10, 2, 2, '#4f3d28');
      // Crossguard
      px(g, 4, 7, 1, 3, '#b08b57');
      px(g, 5, 8, 2, 2, '#e8c068');
      px(g, 6, 10, 2, 1, '#b08b57');
      px(g, 7, 11, 1, 1, '#7a5d36');
      // Blade
      for (let i = 0; i < 6; i++) {
        px(g, 6 + i, 8 - i, 2, 1, '#6983ab');
        px(g, 7 + i, 7 - i, 2, 1, '#a9c6ee');
        px(g, 6 + i, 7 - i, 1, 1, '#e8f3ff');
      }
      // Tip
      px(g, 12, 2, 2, 2, '#e8f3ff');
      px(g, 13, 2, 1, 1, '#ffffff');
      break;
    }

    case 'volc_head': {
      // Exact 3/4 right-facing horned helm matching reference knight
      // Left diagonal horn
      px(g, 1, 2, 2, 2, '#cc9436');
      px(g, 1, 2, 1, 1, '#fbd75d');
      px(g, 2, 4, 2, 2, '#38415e');
      px(g, 3, 5, 1, 1, '#090a12');
      // Right diagonal horn
      px(g, 13, 2, 2, 2, '#cc9436');
      px(g, 14, 2, 1, 1, '#fbd75d');
      px(g, 12, 4, 2, 2, '#38415e');
      px(g, 12, 5, 1, 1, '#090a12');
      // Gold crown brow band + right-shifted single peak
      px(g, 8, 2, 2, 2, '#cc9436');
      px(g, 9, 2, 1, 1, '#fbd75d');
      px(g, 4, 4, 8, 2, '#cc9436');
      px(g, 7, 4, 4, 1, '#fbd75d');
      px(g, 4, 5, 8, 1, '#090a12'); // crisp brow/face separator
      // Solid 3/4 right-facing dark-slate helm body
      px(g, 4, 6, 8, 6, '#38415e');
      px(g, 4, 6, 2, 6, '#21263c');
      px(g, 9, 6, 2, 6, '#556589');
      // Horizontal glowing cyan visor shifted slightly right
      px(g, 6, 8, 6, 2, '#4cd5ff');
      px(g, 7, 8, 4, 1, '#d4fafe');
      px(g, 6, 7, 6, 1, '#090a12'); // crisp visor top seam
      // Solid black chin/neck divider
      px(g, 4, 12, 8, 1, '#090a12');
      break;
    }

    case 'seraph_head': {
      // Golden 3-pronged crown helm with dark navy visor & glowing ice-cyan eye slit
      px(g, 3, 1, 2, 4, '#e8b33d');
      px(g, 3, 1, 1, 2, '#ffe066');
      px(g, 7, 2, 2, 3, '#e8b33d');
      px(g, 7, 2, 1, 1, '#ffe066');
      px(g, 11, 1, 2, 4, '#e8b33d');
      px(g, 12, 1, 1, 2, '#ffe066');
      // Solid crown band
      px(g, 3, 4, 10, 2, '#c98e26');
      px(g, 4, 4, 8, 1, '#ffe066');
      px(g, 4, 5, 8, 1, '#090a12');
      // Dark navy helm body
      px(g, 4, 6, 8, 6, '#232b45');
      px(g, 4, 6, 2, 6, '#151929');
      px(g, 9, 6, 2, 6, '#3b486e');
      // Horizontal glowing cyan visor slit
      px(g, 6, 8, 6, 2, '#4cd5ff');
      px(g, 7, 8, 4, 1, '#b6f6ff');
      px(g, 6, 7, 6, 1, '#090a12');
      px(g, 4, 12, 8, 1, '#090a12');
      break;
    }

    case 'seraph_body': {
      // Dark navy armor with cyan crystal shoulder spikes, gold pauldrons, round ice-blue chest core
      // Left & right cyan crystal shoulder spikes
      px(g, 1, 1, 1, 2, '#ffffff');
      px(g, 1, 3, 2, 2, '#4cd5ff');
      px(g, 2, 2, 1, 1, '#b6f6ff');
      px(g, 14, 1, 1, 2, '#ffffff');
      px(g, 13, 3, 2, 2, '#4cd5ff');
      px(g, 13, 2, 1, 1, '#b6f6ff');
      // Gold shoulder pauldrons
      px(g, 1, 5, 4, 2, '#e8b33d');
      px(g, 1, 5, 3, 1, '#ffe066');
      px(g, 1, 7, 4, 1, '#090a12');
      px(g, 11, 5, 4, 2, '#e8b33d');
      px(g, 12, 5, 3, 1, '#ffe066');
      px(g, 11, 7, 4, 1, '#090a12');
      // Torso armor
      px(g, 5, 3, 6, 1, '#090a12');
      px(g, 5, 4, 6, 8, '#232b45');
      px(g, 4, 4, 1, 8, '#090a12');
      px(g, 11, 4, 1, 8, '#090a12');
      // Cyan collar accents
      px(g, 6, 4, 1, 1, '#4cd5ff');
      px(g, 9, 4, 1, 1, '#4cd5ff');
      // Golden chest rim + ice-blue crystal core
      px(g, 6, 5, 4, 5, '#e8b33d');
      px(g, 7, 5, 2, 1, '#ffe066');
      px(g, 7, 6, 2, 3, '#4cd5ff');
      px(g, 7, 6, 1, 2, '#b6f6ff');
      px(g, 8, 6, 1, 1, '#ffffff');
      // Gold waist belt & dark bottom edge
      px(g, 5, 11, 6, 1, '#c98e26');
      px(g, 6, 11, 4, 1, '#ffe066');
      px(g, 5, 12, 6, 1, '#090a12');
      break;
    }

    case 'seraph_legs': {
      // Dark navy greaves with glowing cyan knee/shin crystals & gold boot toes
      px(g, 3, 2, 4, 1, '#090a12');
      px(g, 9, 2, 4, 1, '#090a12');
      // Left leg
      px(g, 3, 3, 4, 8, '#232b45');
      px(g, 4, 4, 2, 3, '#4cd5ff');
      px(g, 5, 4, 1, 1, '#b6f6ff');
      px(g, 3, 9, 4, 1, '#3b486e');
      px(g, 2, 11, 5, 2, '#e8b33d');
      px(g, 4, 11, 2, 1, '#ffe066');
      // Gap
      px(g, 7, 2, 2, 11, '#090a12');
      // Right leg
      px(g, 9, 3, 4, 8, '#232b45');
      px(g, 10, 4, 2, 3, '#4cd5ff');
      px(g, 11, 4, 1, 1, '#b6f6ff');
      px(g, 9, 9, 4, 1, '#3b486e');
      px(g, 9, 11, 5, 2, '#e8b33d');
      px(g, 11, 11, 2, 1, '#ffe066');
      break;
    }

    case 'seraph_sword_right': {
      // Diagonal ice-blue & white crystal greatsword (right-hand tilt: bottom-left -> top-right)
      px(g, 2, 12, 2, 2, '#c98e26');
      px(g, 2, 13, 1, 1, '#ffe066');
      px(g, 3, 11, 2, 2, '#151929');
      // Gold crossguard
      px(g, 2, 8, 1, 1, '#ffe066');
      px(g, 3, 9, 2, 1, '#e8b33d');
      px(g, 5, 10, 1, 2, '#e8b33d');
      px(g, 6, 12, 2, 1, '#ffe066');
      // Luminous crystal blade
      for (let t = 1; t <= 7; t++) {
        const cx = 4 + t;
        const cy = 10 - t;
        px(g, cx - 1, cy, 1, 1, t >= 5 ? '#ffffff' : '#b6f6ff');
        px(g, cx, cy, 1, 1, t >= 6 ? '#ffffff' : t % 2 === 0 ? '#b6f6ff' : '#4cd5ff');
        px(g, cx, cy + 1, 1, 1, '#1f8fd8');
      }
      px(g, 12, 2, 1, 1, '#ffffff');
      px(g, 11, 2, 1, 1, '#b6f6ff');
      break;
    }

    case 'seraph_sword_left': {
      // Diagonal mirrored ice-blue & white crystal greatsword (left-hand tilt: bottom-right -> top-left)
      px(g, 12, 12, 2, 2, '#c98e26');
      px(g, 13, 13, 1, 1, '#ffe066');
      px(g, 11, 11, 2, 2, '#151929');
      // Gold crossguard
      px(g, 13, 8, 1, 1, '#ffe066');
      px(g, 11, 9, 2, 1, '#e8b33d');
      px(g, 10, 10, 1, 2, '#e8b33d');
      px(g, 8, 12, 2, 1, '#ffe066');
      // Luminous crystal blade
      for (let t = 1; t <= 7; t++) {
        const cx = 11 - t;
        const cy = 10 - t;
        px(g, cx + 1, cy, 1, 1, t >= 5 ? '#ffffff' : '#b6f6ff');
        px(g, cx, cy, 1, 1, t >= 6 ? '#ffffff' : t % 2 === 0 ? '#b6f6ff' : '#4cd5ff');
        px(g, cx, cy + 1, 1, 1, '#1f8fd8');
      }
      px(g, 3, 2, 1, 1, '#ffffff');
      px(g, 4, 2, 1, 1, '#b6f6ff');
      break;
    }

    case 'volc_body': {
      // Exact 3/4 right-facing cuirass with wide near pauldron, narrow far pauldron, black part dividers, gold-ringed cyan core
      // Near (left) wide shoulder pauldron
      px(g, 1, 4, 4, 3, '#38415e');
      px(g, 1, 4, 2, 1, '#fbd75d');
      px(g, 3, 4, 1, 1, '#556589');
      px(g, 1, 6, 4, 1, '#cc9436');
      px(g, 2, 6, 2, 1, '#fbd75d');
      px(g, 1, 7, 4, 1, '#090a12'); // black under-pauldron divider
      // Far (right) narrower shoulder pauldron
      px(g, 11, 4, 3, 3, '#21263c');
      px(g, 12, 4, 2, 1, '#fbd75d');
      px(g, 11, 6, 3, 1, '#cc9436');
      px(g, 11, 7, 3, 1, '#090a12');
      // Black collar/neck divider
      px(g, 5, 3, 6, 1, '#090a12');
      // Main torso cuirass separated cleanly from pauldrons by black lines
      px(g, 5, 4, 6, 8, '#38415e');
      px(g, 4, 4, 1, 8, '#090a12');
      px(g, 11, 4, 1, 8, '#090a12');
      px(g, 5, 4, 6, 1, '#556589');
      // Prominent right-shifted circular cyan core ringed in gold
      px(g, 7, 5, 3, 5, '#cc9436');
      px(g, 6, 6, 5, 3, '#cc9436');
      px(g, 8, 5, 2, 1, '#fbd75d');
      px(g, 7, 6, 3, 3, '#4cd5ff');
      px(g, 8, 6, 1, 2, '#d4fafe');
      // Clean lower waist + black waist border
      px(g, 5, 11, 6, 1, '#21263c');
      px(g, 6, 11, 4, 1, '#556589');
      px(g, 5, 12, 6, 1, '#090a12');
      break;
    }

    case 'volc_legs': {
      // Exact black-separated slate greaves with cyan knee dots & gold boot toes
      // Black hip divider bar
      px(g, 3, 2, 4, 1, '#090a12');
      px(g, 9, 2, 4, 1, '#090a12');
      // Left leg
      px(g, 3, 3, 4, 8, '#38415e');
      px(g, 5, 7, 2, 4, '#556589');
      px(g, 4, 5, 2, 2, '#4cd5ff');
      px(g, 2, 11, 5, 2, '#cc9436');
      px(g, 4, 11, 2, 1, '#fbd75d');
      // Crisp black center gap between legs (flush with boots, no overhang)
      px(g, 7, 2, 2, 11, '#090a12');
      // Right leg
      px(g, 9, 3, 4, 8, '#38415e');
      px(g, 11, 7, 2, 4, '#556589');
      px(g, 10, 5, 2, 2, '#4cd5ff');
      px(g, 9, 11, 5, 2, '#cc9436');
      px(g, 11, 11, 2, 1, '#fbd75d');
      break;
    }

    case 'volc_emblem': {
      // Exact deep midnight indigo cape with crisp fold highlight & gold bottom hem
      px(g, 5, 2, 6, 2, '#272952');
      px(g, 5, 2, 2, 2, '#444782');
      px(g, 4, 4, 8, 4, '#272952');
      px(g, 4, 4, 2, 4, '#444782');
      px(g, 3, 7, 10, 5, '#272952');
      px(g, 3, 7, 2, 5, '#444782');
      px(g, 7, 4, 1, 8, '#1d2042');
      px(g, 2, 10, 2, 2, '#444782');
      // Crisp gold bottom hem border with bright left glint
      px(g, 2, 12, 10, 1, '#cc9436');
      px(g, 2, 12, 3, 1, '#fbd75d');
      px(g, 8, 13, 4, 1, '#cc9436');
      break;
    }

    case 'volc_sword': {
      // Volcanos colossal greatsword: wide flared gold wing-guard, notched broad slate-iron blade, silver bevels, straight cyan center fuller, symmetrical spearhead tip
      // Antique gold pommel cap
      px(g, 1, 13, 2, 2, '#cc9436');
      px(g, 2, 14, 1, 1, '#fbd75d');
      // Slim dark slate grip
      px(g, 2, 12, 2, 1, '#21263c');
      px(g, 3, 11, 2, 1, '#21263c');
      // WIDE flared antique gold wing-guard
      px(g, 2, 7, 1, 1, '#fbd75d');
      px(g, 2, 8, 1, 1, '#cc9436');
      px(g, 3, 8, 1, 1, '#cc9436');
      px(g, 3, 9, 1, 1, '#fbd75d');
      px(g, 4, 9, 1, 1, '#cc9436');
      px(g, 4, 10, 1, 1, '#fbd75d');
      px(g, 5, 10, 1, 1, '#fbd75d');
      px(g, 5, 11, 1, 1, '#cc9436');
      px(g, 6, 11, 1, 1, '#cc9436');
      px(g, 6, 12, 1, 1, '#fbd75d');
      px(g, 7, 12, 1, 1, '#fbd75d');
      px(g, 7, 13, 1, 1, '#cc9436');
      // Broad flat Volcanos blade with square edge notches & straight cyan center fuller
      for (let t = 1; t <= 7; t++) {
        const cx = 5 + t;
        const cy = 10 - t;
        if (t <= 6) {
          px(g, cx, cy, 1, 1, t === 6 ? '#d4fafe' : '#4cd5ff');
        }
        px(g, cx - 1, cy, 1, 1, '#38415e');
        px(g, cx, cy + 1, 1, 1, '#38415e');
        // Signature Volcanos square edge notches (open at t=3 and t=6)
        if (t === 1 || t === 2 || t === 4 || t === 5) {
          px(g, cx - 1, cy - 1, 1, 1, '#b8d2f2');
          px(g, cx + 1, cy + 1, 1, 1, '#7a92c0');
        }
        if (t === 6) {
          px(g, cx - 1, cy - 1, 1, 1, '#7a92c0');
          px(g, cx + 1, cy + 1, 1, 1, '#7a92c0');
        }
        if (t === 7) {
          // Symmetrical sharp spearhead tip
          px(g, cx, cy, 1, 1, '#b8d2f2');
          px(g, cx - 1, cy, 1, 1, '#7a92c0');
          px(g, cx, cy + 1, 1, 1, '#7a92c0');
          px(g, cx + 1, cy - 1, 1, 1, '#ffffff');
        }
      }
      break;
    }

    case 'slime_head': {
      // Clean standalone empty rounded crystal-aqua slime hood/helm (ZERO skin/hair/eyes!)
      px(g, 7, 2, 2, 1, '#28b8ac');
      px(g, 7, 2, 1, 1, '#e6ffff');
      px(g, 5, 3, 6, 1, '#28b8ac');
      px(g, 3, 4, 10, 7, '#28b8ac');
      // Soft darker depth rim on left/back & bottom
      px(g, 3, 5, 2, 6, '#1a7d79');
      px(g, 3, 10, 2, 2, '#1a7d79'); // cute tiny trailing gel drop
      px(g, 4, 11, 7, 1, '#115e5d');
      // Smooth upper dome glow & glossy specular arc
      px(g, 5, 3, 4, 1, '#4fe0d2');
      px(g, 4, 4, 7, 2, '#4fe0d2');
      px(g, 5, 3, 2, 1, '#e6ffff');
      px(g, 4, 4, 1, 2, '#e6ffff');
      px(g, 10, 5, 1, 1, '#8cfaf0');
      // Clean empty hollow face opening (deep shaded teal, reads clearly as wearable headgear)
      px(g, 6, 6, 6, 4, '#0f3e42');
      px(g, 7, 7, 4, 3, '#115e5d');
      px(g, 7, 6, 4, 1, '#167a75');
      break;
    }

    case 'slime_body': {
      // Clean standalone empty rounded crystal-aqua slime armor/tunic with one-point pink-magenta core gem
      // Soft rounded shoulders & short sleeves
      px(g, 4, 3, 8, 1, '#4fe0d2');
      px(g, 2, 4, 12, 3, '#28b8ac');
      px(g, 2, 5, 2, 2, '#1a7d79');
      px(g, 12, 5, 2, 2, '#1a7d79');
      // Hollow neck collar opening
      px(g, 6, 3, 4, 1, '#0f3e42');
      // Smooth rounded chest & waist
      px(g, 4, 5, 8, 6, '#28b8ac');
      px(g, 4, 5, 1, 6, '#1a7d79');
      px(g, 11, 5, 1, 6, '#1a7d79');
      // Subtle wavy bottom hem
      px(g, 4, 10, 8, 1, '#1a7d79');
      px(g, 5, 11, 2, 1, '#28b8ac');
      px(g, 9, 11, 2, 1, '#1a7d79');
      px(g, 7, 11, 1, 2, '#4fe0d2');
      // Glossy shoulder highlights & tiny bubble
      px(g, 4, 4, 2, 1, '#e6ffff');
      px(g, 10, 4, 2, 1, '#8cfaf0');
      px(g, 5, 6, 1, 1, '#e6ffff');
      // One-point glowing pink-magenta core gem centered cleanly on chest inside dark-teal bezel
      px(g, 7, 6, 2, 3, '#115e5d');
      px(g, 6, 7, 4, 1, '#115e5d');
      px(g, 7, 7, 2, 1, '#e03c7c');
      px(g, 7, 7, 1, 1, '#ff9ec2');
      break;
    }

    case 'slime_legs': {
      // Clean standalone empty pair of rounded crystal-aqua slime greaves/boots (ZERO skin!)
      // Hollow dark-teal top waist/cuff openings
      px(g, 3, 2, 4, 1, '#0f3e42');
      px(g, 9, 2, 4, 1, '#0f3e42');
      // Left leg
      px(g, 3, 3, 4, 8, '#28b8ac');
      px(g, 3, 3, 1, 8, '#1a7d79');
      px(g, 5, 4, 2, 5, '#4fe0d2');
      px(g, 2, 10, 5, 2, '#28b8ac');
      px(g, 2, 11, 5, 1, '#115e5d');
      px(g, 5, 6, 1, 1, '#e6ffff');
      px(g, 3, 10, 2, 1, '#8cfaf0');
      // Clean center leg gap
      px(g, 7, 2, 2, 10, '#090a12');
      // Right leg
      px(g, 9, 3, 4, 8, '#28b8ac');
      px(g, 12, 3, 1, 8, '#1a7d79');
      px(g, 10, 4, 2, 5, '#4fe0d2');
      px(g, 9, 10, 5, 2, '#28b8ac');
      px(g, 9, 11, 5, 1, '#115e5d');
      px(g, 10, 6, 1, 1, '#e6ffff');
      px(g, 11, 10, 2, 1, '#8cfaf0');
      break;
    }

    case 'slime_pet': {
      // Pure cute crystal-aqua translucent squishy dome slime with sparkling bubbles & dark eyes
      g.globalAlpha = 0.84;
      px(g, 5, 4, 6, 2, '#3ad4c6');
      px(g, 3, 6, 10, 5, '#16857f');
      px(g, 4, 5, 8, 6, '#3ad4c6');
      px(g, 2, 8, 12, 3, '#16857f');
      px(g, 3, 7, 10, 3, '#3ad4c6');
      px(g, 3, 11, 10, 1, '#167a75');
      // Top-left glossy bubble specular & soft inner aqua glow
      g.globalAlpha = 0.95;
      px(g, 4, 5, 3, 1, '#b8fff6');
      px(g, 3, 6, 1, 2, '#f2ffff');
      px(g, 5, 6, 1, 1, '#f2ffff');
      px(g, 6, 8, 2, 1, '#69eee2');
      px(g, 5, 9, 1, 1, '#d8fffb');
      // Cute dark eyes
      g.globalAlpha = 1;
      px(g, 9, 8, 1, 2, '#090a12');
      px(g, 11, 8, 1, 2, '#090a12');
      break;
    }

    case 'slime_sword': {
      // Diagonal crystal-aqua translucent longsword with a clean one-point pink-magenta core gem in the hilt/guard
      // One-point pink-magenta core pommel & deep sea-teal grip
      px(g, 1, 13, 2, 2, '#e03c7c');
      px(g, 2, 13, 1, 1, '#ff9ec2');
      px(g, 2, 12, 2, 1, '#115e5d');
      px(g, 3, 11, 2, 1, '#115e5d');
      // Soft curved teardrop aqua gel crossguard with tiny pink-magenta core gem
      px(g, 3, 8, 1, 2, '#167a75');
      px(g, 4, 9, 2, 2, '#3ad4c6');
      px(g, 5, 10, 2, 2, '#28b8ac');
      px(g, 6, 11, 2, 1, '#167a75');
      px(g, 4, 9, 1, 1, '#ff9ec2');
      px(g, 5, 10, 1, 1, '#e03c7c');
      // Crystal-clear translucent aqua gel blade with icy mint edge sheen & bubble sparkles
      for (let i = 0; i < 7; i++) {
        const bx = 6 + i;
        const by = 9 - i;
        g.globalAlpha = 0.94;
        px(g, bx - 1, by, 1, 1, i % 2 === 0 ? '#e8ffff' : '#69eee2');
        g.globalAlpha = 0.88;
        px(g, bx, by, 1, 1, i >= 5 ? '#d8fffb' : '#3ad4c6');
        if (i < 6) {
          g.globalAlpha = 0.82;
          px(g, bx, by + 1, 1, 1, '#167a75');
        }
      }
      // Sparkling crystal-white tip
      g.globalAlpha = 1;
      px(g, 13, 2, 1, 1, '#f2ffff');
      px(g, 12, 2, 1, 1, '#d8fffb');
      break;
    }

    case 'sand_head': {
      // Exact reference horned helm (#0b0c10/#442723/#6d4235/#a3714f/#c4ac88/#f4e7c5 + #fe6521/#feb532)
      // Curved upward bone-ivory horns
      px(g, 2, 2, 2, 2, '#f4e7c5');
      px(g, 2, 4, 2, 1, '#c4ac88');
      px(g, 3, 4, 1, 1, '#f4e7c5');
      px(g, 12, 2, 2, 2, '#f4e7c5');
      px(g, 12, 4, 2, 1, '#c4ac88');
      px(g, 12, 4, 1, 1, '#f4e7c5');
      // Rich mahogany helm dome
      px(g, 4, 4, 8, 7, '#6d4235');
      px(g, 4, 4, 2, 7, '#442723');
      px(g, 9, 4, 3, 2, '#a3714f');
      px(g, 6, 4, 3, 2, '#6d4235');
      px(g, 10, 8, 2, 2, '#a3714f');
      // Vertical black center visor slit
      px(g, 8, 8, 1, 4, '#0b0c10');
      // BOTH glowing orange-amber eyes
      px(g, 5, 7, 2, 1, '#fe6521');
      px(g, 6, 7, 1, 1, '#feb532');
      px(g, 9, 7, 2, 1, '#fe6521');
      // Lower chin shadow
      px(g, 4, 11, 8, 1, '#0b0c10');
      px(g, 5, 10, 2, 1, '#442723');
      px(g, 10, 10, 1, 1, '#a3714f');
      break;
    }

    case 'sand_body': {
      // Exact reference cuirass: rounded pauldrons w/ bone glint + bold cross (+) orange-amber chest core
      // Near (left) wide rounded pauldron w/ bright bone highlight
      px(g, 1, 4, 4, 3, '#6d4235');
      px(g, 2, 4, 2, 1, '#f4e7c5');
      px(g, 4, 4, 1, 1, '#a3714f');
      px(g, 2, 5, 3, 1, '#a3714f');
      px(g, 1, 6, 4, 1, '#442723');
      px(g, 1, 7, 4, 1, '#0b0c10');
      // Far (right) rounded pauldron
      px(g, 11, 4, 4, 3, '#442723');
      px(g, 12, 5, 2, 2, '#6d4235');
      px(g, 11, 7, 4, 1, '#0b0c10');
      // Neck collar bar
      px(g, 5, 3, 6, 1, '#0b0c10');
      // Main rounded mahogany chestplate
      px(g, 5, 4, 6, 8, '#442723');
      px(g, 5, 4, 6, 2, '#6d4235');
      px(g, 6, 5, 4, 2, '#a3714f');
      // Bold cross (+) glowing orange-amber core
      px(g, 7, 5, 2, 5, '#fe6521');
      px(g, 5, 6, 6, 2, '#fe6521');
      px(g, 7, 6, 2, 2, '#feb532');
      // Sculpted lower waist
      px(g, 6, 10, 4, 1, '#6d4235');
      px(g, 7, 10, 2, 1, '#a3714f');
      px(g, 6, 11, 4, 1, '#442723');
      break;
    }

    case 'sand_legs': {
      // Exact reference chunky greaves: bright bone knee caps, mahogany shins, warm bronze toes
      // Left leg
      px(g, 3, 2, 4, 2, '#442723');
      px(g, 4, 4, 2, 2, '#f4e7c5');
      px(g, 3, 4, 1, 2, '#a3714f');
      px(g, 3, 6, 4, 5, '#6d4235');
      px(g, 5, 6, 2, 3, '#a3714f');
      px(g, 2, 10, 5, 2, '#6d4235');
      px(g, 5, 11, 2, 1, '#a3714f');
      // Crisp black center gap
      px(g, 7, 2, 2, 10, '#0b0c10');
      // Right leg
      px(g, 9, 2, 4, 2, '#442723');
      px(g, 10, 4, 2, 2, '#f4e7c5');
      px(g, 9, 4, 1, 2, '#a3714f');
      px(g, 9, 6, 4, 5, '#6d4235');
      px(g, 11, 6, 2, 3, '#a3714f');
      px(g, 9, 10, 5, 2, '#6d4235');
      px(g, 12, 11, 2, 1, '#a3714f');
      break;
    }

    case 'sand_tail': {
      // Exact reference forked tail icon plotted directly from the extracted pixels
      const iconTail = [
        'kkkk.........',
        'kwwwk........',
        '.kwbhk..kkmdd',
        '..kbmdkkhmddb',
        '...kmmhmmdbb.',
        '..kbmdddbbbk.',
        '.kwbdkkkkkk..',
        'kkkkk........',
      ];
      const pal: Record<string, string> = {
        k: '#0b0c10',
        d: '#442723',
        m: '#6d4235',
        h: '#a3714f',
        b: '#c4ac88',
        w: '#f4e7c5',
      };
      for (let r = 0; r < iconTail.length; r++) {
        for (let c = 0; c < iconTail[r].length; c++) {
          const ch = iconTail[r][c];
          if (ch === '.') continue;
          px(g, 1 + c, 4 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'sand_sword': {
      // Exact reference broad cleaver icon (#0b0c10/#442723/#6d4235/#a3714f/#c4ac88/#f4e7c5 + #feb532)
      const iconSword = [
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
      const pal: Record<string, string> = {
        k: '#0b0c10',
        d: '#442723',
        m: '#6d4235',
        h: '#a3714f',
        b: '#c4ac88',
        w: '#f4e7c5',
        y: '#feb532',
      };
      for (let r = 0; r < iconSword.length; r++) {
        for (let c = 0; c < iconSword[r].length; c++) {
          const ch = iconSword[r][c];
          if (ch === '.') continue;
          px(g, 3 + c, 1 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'elder_head': {
      // Hooded emerald mage cowl with gold diadem, pitch-black face void, and single glowing white eye (10x8)
      const iconHead = [
        '...kkkk...',
        '..k2332k..',
        '.k23G33Gk.',
        '.k23GYYGk.',
        'k23GvvvvGk',
        'k2GvSvvvgk',
        'k2gvvvvvgk',
        'k1gvvvvvgk',
      ];
      const pal: Record<string, string> = {
        k: '#090a12',
        v: '#040407',
        '1': '#0b221c',
        '2': '#184637',
        '3': '#286e54',
        g: '#8c6c1e',
        G: '#d6b03c',
        Y: '#ffef8a',
        S: '#ffffff',
      };
      for (let r = 0; r < iconHead.length; r++) {
        for (let c = 0; c < iconHead[r].length; c++) {
          const ch = iconHead[r][c];
          if (ch === '.') continue;
          px(g, 3 + c, 4 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'elder_body': {
      // Upturned wing pauldrons + emerald prism chestplate + gold belt (14x9)
      const iconBody = [
        'Yk3k1gkkkgk3kY',
        'G332g1111g233G',
        'kYGg1g33g1gGGk',
        '.k112GWEG211k.',
        'k12k2GWEG2k21k',
        'k22k2GEeG2k22k',
        'k2Gk1g33g1kG2k',
        'kG2kgG22Ggk2Gk',
        'k23k12GG21k32k',
      ];
      const pal: Record<string, string> = {
        k: '#090a12',
        '1': '#0b221c',
        '2': '#184637',
        '3': '#286e54',
        g: '#8c6c1e',
        G: '#d6b03c',
        Y: '#ffef8a',
        e: '#1bd49e',
        E: '#6affd0',
        W: '#edfff8',
      };
      for (let r = 0; r < iconBody.length; r++) {
        for (let c = 0; c < iconBody[r].length; c++) {
          const ch = iconBody[r][c];
          if (ch === '.') continue;
          px(g, 1 + c, 4 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'elder_legs': {
      // Long gold-trimmed emerald mage robe over golden boots (12x6)
      const iconLegs = [
        '.k22g22g22k.',
        '.k23G33G32k.',
        '.k23G33G32k.',
        'kgGGkYYkGGgk',
        '..k11kk11k..',
        '..kGYkkYGk..',
      ];
      const pal: Record<string, string> = {
        k: '#090a12',
        '1': '#0b221c',
        '2': '#184637',
        '3': '#286e54',
        g: '#8c6c1e',
        G: '#d6b03c',
        Y: '#ffef8a',
      };
      for (let r = 0; r < iconLegs.length; r++) {
        for (let c = 0; c < iconLegs[r].length; c++) {
          const ch = iconLegs[r][c];
          if (ch === '.') continue;
          px(g, 2 + c, 5 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'elder_core_acc': {
      // Sharp tall azure diamond crystal encircled by a delicate 1px tilted golden halo ring (13x11)
      const iconCore = [
        '......k......',
        '.....kWk.....',
        '...ggkBkgg...',
        '.GY.kAWak.YG.',
        'G..kABWBak..G',
        'Y..kAWABak..Y',
        '.GGkABABakGG.',
        '...gGBAAGg...',
        '....kAaak....',
        '.....kak.....',
        '......k......',
      ];
      const pal: Record<string, string> = {
        k: '#090a12',
        g: '#8c6c1e',
        G: '#d6b03c',
        Y: '#ffef8a',
        a: '#0d3b66',
        A: '#40d6ff',
        B: '#c8f6ff',
        W: '#ffffff',
      };
      for (let r = 0; r < iconCore.length; r++) {
        for (let c = 0; c < iconCore[r].length; c++) {
          const ch = iconCore[r][c];
          if (ch === '.') continue;
          px(g, 2 + c, 2 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'elder_staff': {
      // Ornate golden crescent-lotus archmage staff with suspended emerald diamond crystal (13x13)
      const iconStaff = [
        '.........Y...',
        '.......kYWEk.',
        '......kG.Eek.',
        '......kgkGgk.',
        '.......YGGk..',
        '......k32k...',
        '.....kGg.....',
        '....k32k.....',
        '...kGg.......',
        '..k32k.......',
        '.kGg.........',
        '.k1k.........',
        '..k..........',
      ];
      const pal: Record<string, string> = {
        k: '#090a12',
        '1': '#0b221c',
        '2': '#184637',
        '3': '#286e54',
        g: '#8c6c1e',
        G: '#d6b03c',
        Y: '#ffef8a',
        e: '#1bd49e',
        E: '#6affd0',
        W: '#edfff8',
      };
      for (let r = 0; r < iconStaff.length; r++) {
        for (let c = 0; c < iconStaff[r].length; c++) {
          const ch = iconStaff[r][c];
          if (ch === '.') continue;
          px(g, 2 + c, 1 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'ashura_head': {
      // 1:1 native-scale compact Ashura kabuto (16x9): sharp curved oni horns, gold V-maedate, flared left shikoro, single crimson eye & menpo jaw
      const iconHead = [
        '..k..........k..',
        '..k2k.kkkk.k2k..',
        '...k11kY1Yk11k..',
        '...k111gYg11k...',
        '...k1123G321k...',
        '..k123kkkkkRkk..',
        '.k123kkkkkkRkk..',
        '..kkkk12221kkk..',
        '...kkkk122kkk...',
      ];
      const pal: Record<string, string> = {
        k: '#080910',
        '1': '#13141b',
        '2': '#26262d',
        '3': '#383743',
        g: '#ac813a',
        G: '#e0ae4c',
        Y: '#fece69',
        R: '#fe2d56',
      };
      for (let r = 0; r < iconHead.length; r++) {
        for (let c = 0; c < iconHead[r].length; c++) {
          const ch = iconHead[r][c];
          if (ch === '.') continue;
          px(g, c, 3 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'ashura_body': {
      // 1:1 exact pixel transcription (16x10): angled gold collar, shoulder bands, 3x3 crimson cross, gold forearm dot, curved U-belt
      const iconBody = [
        '..kkkkgkkkgkkk..',
        '..k11gkgGgkg11k.',
        '.k132k12321k12k.',
        '.kgGkk12R21kGgk.',
        '.kkkkk1rWr1kkdk.',
        '.k112k12R21kkdk.',
        '.k1Gkg11111gk1k.',
        '..k12kgGGGgk2k..',
        '..k12k21232k2k..',
        '..kkkk1k111k1k..',
      ];
      const pal: Record<string, string> = {
        k: '#080910',
        '1': '#13141b',
        '2': '#26262d',
        '3': '#383743',
        d: '#28171c',
        g: '#ac813a',
        G: '#e0ae4c',
        r: '#a72445',
        R: '#fe2d56',
        W: '#ff6688',
      };
      for (let r = 0; r < iconBody.length; r++) {
        for (let c = 0; c < iconBody[r].length; c++) {
          const ch = iconBody[r][c];
          if (ch === '.') continue;
          px(g, c, 3 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'ashura_legs': {
      // 1:1 exact pixel transcription (16x9): staggered 3-panel kusazuri flaps w/ crimson dots, thick shin guards, flared boots
      const iconLegs = [
        '..kk123k233k21k.',
        '.kkr2rkk222kkrk.',
        '..kkkk1kr2rk1kk.',
        '...kkkk1kk11kkk.',
        '...k121k..kk2k..',
        '...k12k...k12kk.',
        '..k122k...k1123k',
        '..k122k...k1111k',
        '..kkkkk...kkkkkk',
      ];
      const pal: Record<string, string> = {
        k: '#080910',
        '1': '#13141b',
        '2': '#26262d',
        '3': '#383743',
        r: '#a72445',
      };
      for (let r = 0; r < iconLegs.length; r++) {
        for (let c = 0; c < iconLegs[r].length; c++) {
          const ch = iconLegs[r][c];
          if (ch === '.') continue;
          px(g, c, 3 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'ashura_ring_acc': {
      // Golden spiked circular halo (光背) matching the rotating backpiece
      const pal: Record<string, string> = {
        g: '#9e7426',
        G: '#d4a23a',
        Y: '#f6d468',
      };
      const halo = [
        '......Y......',
        '..Y...G...Y..',
        '...gGYGGg....',
        '..G.......G..',
        '..G.......G..',
        '.gG.......Gg.',
        'YG.........GY',
        '.gG.......Gg.',
        '..G.......G..',
        '..G.......G..',
        '...gGGYGg....',
        '..Y...G...Y..',
        '......Y......',
      ];
      for (let r = 0; r < halo.length; r++) {
        for (let c = 0; c < halo[r].length; c++) {
          const ch = halo[r][c];
          if (ch === '.') continue;
          px(g, 1 + c, 1 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    case 'ashura_blade': {
      // Curved diagonal obsidian katana with vivid glowing crimson cutting edge & warm gold tsuba guard
      const iconBlade = [
        '..........kR',
        '.........k2R',
        '........k1RR',
        '.......k1Rr.',
        '......k1RR..',
        '.....k1RR...',
        '....k1Rr....',
        '...k1RR.....',
        '..kYGg......',
        '..kdg.......',
        '.kd.........',
        'kd..........',
      ];
      const pal: Record<string, string> = {
        k: '#090a12',
        d: '#2e1d24',
        '1': '#15141f',
        '2': '#232132',
        g: '#9e7426',
        G: '#d8a63c',
        Y: '#f6d468',
        r: '#b81742',
        R: '#ff245b',
      };
      for (let r = 0; r < iconBlade.length; r++) {
        for (let c = 0; c < iconBlade[r].length; c++) {
          const ch = iconBlade[r][c];
          if (ch === '.') continue;
          px(g, 2 + c, 2 + r, 1, 1, pal[ch]);
        }
      }
      break;
    }

    default: {
      // Quiet fallback diamond
      px(g, 7, 4, 2, 8, '#8b97ae');
      px(g, 4, 7, 8, 2, '#8b97ae');
      px(g, 6, 6, 4, 4, '#c7d0e0');
      break;
    }
  }

  drawCrispOutline(c);
  return c;
}

const iconCache = new Map<string, HTMLCanvasElement>();

function resolveIconVisualId(id: string | null, evolved = false): string | null {
  if (!id || !evolved) return id;
  if (id === 'volc_head') return 'seraph_head';
  if (id === 'volc_body') return 'seraph_body';
  if (id === 'volc_legs') return 'seraph_legs';
  if (id === 'volc_emblem') return 'seraph_sword_left';
  if (id === 'volc_sword') return 'seraph_sword_right';
  return id;
}

function getEquipmentIconCanvas(id: string | null, evolved = false): HTMLCanvasElement {
  const visualId = resolveIconVisualId(id, evolved);
  const key = visualId ?? '__unequip__';
  const hit = iconCache.get(key);
  if (hit) return hit;
  const created = renderIconToCanvas(visualId);
  iconCache.set(key, created);
  return created;
}

interface EquipmentIconProps {
  itemId: string | null;
  evolved?: boolean;
  size?: number;
  className?: string;
  alt?: string;
}

export const EquipmentIcon = memo(function EquipmentIcon({
  itemId,
  evolved = false,
  size = 44,
  className = '',
  alt,
}: EquipmentIconProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE);
    ctx.drawImage(getEquipmentIconCanvas(itemId, evolved), 0, 0);
  }, [itemId, evolved]);

  return (
    <canvas
      ref={canvasRef}
      width={ICON_SIZE}
      height={ICON_SIZE}
      aria-label={alt}
      className={`block pixel-canvas ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        imageRendering: 'pixelated',
      }}
    />
  );
});
