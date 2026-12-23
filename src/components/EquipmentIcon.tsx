import { useEffect, useRef } from 'react';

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
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (has(x, y)) continue;
      if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) {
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
      // 1:1 match to user reference image: clean dark-slate helm, gold brow crown w/ neat center peak, diagonal outward horns w/ gold tips, HORIZONTAL cyan visor slit
      // Sweeping diagonal horns
      px(g, 1, 2, 2, 2, '#d4a43e');
      px(g, 1, 2, 1, 1, '#ffe073');
      px(g, 2, 4, 2, 2, '#3f4f73');
      px(g, 3, 5, 1, 1, '#28314c');
      px(g, 13, 2, 2, 2, '#d4a43e');
      px(g, 14, 2, 1, 1, '#ffe073');
      px(g, 12, 4, 2, 2, '#3f4f73');
      px(g, 12, 5, 1, 1, '#28314c');
      // Gold crown brow band + neat single center peak
      px(g, 7, 2, 2, 2, '#d4a43e');
      px(g, 7, 2, 1, 1, '#ffe073');
      px(g, 4, 4, 8, 2, '#d4a43e');
      px(g, 5, 4, 6, 1, '#ffe073');
      // Solid clean dark-slate helm body
      px(g, 4, 6, 8, 7, '#28314c');
      px(g, 4, 6, 2, 7, '#1b2236');
      px(g, 10, 6, 2, 7, '#1b2236');
      px(g, 6, 6, 4, 7, '#3f4f73');
      // Clean HORIZONTAL glowing cyan visor slit
      px(g, 5, 8, 6, 2, '#36c8ff');
      px(g, 6, 8, 4, 1, '#b8f5ff');
      // Bottom chin shadow
      px(g, 4, 12, 8, 1, '#1b2236');
      break;
    }

    case 'volc_body': {
      // 1:1 match to user reference image: rounded gold-rimmed pauldrons w/ gold peak dot, clean dark-slate cuirass, BIG gold-ringed cyan chest core
      // Broad shoulder pauldrons w/ gold top stud & gold bottom rim
      px(g, 1, 4, 4, 3, '#28314c');
      px(g, 2, 3, 2, 1, '#ffe073');
      px(g, 1, 4, 4, 1, '#3f4f73');
      px(g, 1, 6, 4, 1, '#d4a43e');
      px(g, 11, 4, 4, 3, '#28314c');
      px(g, 12, 3, 2, 1, '#ffe073');
      px(g, 11, 4, 4, 1, '#3f4f73');
      px(g, 11, 6, 4, 1, '#d4a43e');
      // Clean collar
      px(g, 5, 2, 6, 2, '#1b2236');
      px(g, 6, 3, 4, 1, '#28314c');
      // Dark-slate cuirass body
      px(g, 4, 4, 8, 9, '#28314c');
      px(g, 4, 4, 2, 9, '#1b2236');
      px(g, 10, 4, 2, 9, '#1b2236');
      px(g, 5, 4, 6, 2, '#3f4f73');
      // Large circular glowing cyan chest reactor core completely ringed in gold!
      px(g, 6, 5, 4, 5, '#d4a43e');
      px(g, 5, 6, 6, 3, '#d4a43e');
      px(g, 7, 5, 2, 1, '#ffe073');
      px(g, 7, 6, 2, 3, '#36c8ff');
      px(g, 6, 7, 4, 1, '#36c8ff');
      px(g, 7, 7, 1, 1, '#dcfcfe');
      // Clean lower belt & gold trim edge
      px(g, 4, 11, 8, 2, '#1b2236');
      px(g, 5, 11, 6, 1, '#3f4f73');
      px(g, 10, 12, 2, 1, '#d4a43e');
      break;
    }

    case 'volc_legs': {
      // 1:1 match to user reference image: clean dark-slate greaves, crisp cyan knee dot, flat gold boot soles
      // Left leg
      px(g, 3, 2, 4, 9, '#28314c');
      px(g, 3, 2, 1, 9, '#1b2236');
      px(g, 5, 2, 1, 9, '#3f4f73');
      // Crisp cyan knee dot
      px(g, 4, 6, 2, 2, '#36c8ff');
      px(g, 4, 6, 1, 1, '#99f2ff');
      // Clean flat gold boot sole/toe
      px(g, 2, 11, 5, 1, '#3f4f73');
      px(g, 2, 12, 5, 2, '#d4a43e');
      px(g, 3, 12, 3, 1, '#ffe073');
      // Right leg
      px(g, 9, 2, 4, 9, '#1b2236');
      px(g, 10, 2, 2, 9, '#28314c');
      px(g, 10, 6, 2, 2, '#36c8ff');
      px(g, 9, 11, 5, 1, '#28314c');
      px(g, 9, 12, 5, 2, '#b88c32');
      px(g, 10, 12, 3, 1, '#d4a43e');
      break;
    }

    case 'volc_emblem': {
      // 1:1 match to user reference image: deep midnight navy-indigo cape with crisp GOLD bottom hem
      // Shoulder collar
      px(g, 5, 2, 6, 2, '#232952');
      px(g, 6, 2, 4, 1, '#343e73');
      // Draping deep navy-indigo mantle widening toward the hem
      px(g, 4, 4, 8, 4, '#232952');
      px(g, 3, 7, 10, 5, '#232952');
      // Vertical fold shading
      px(g, 5, 4, 2, 8, '#181d3b');
      px(g, 9, 4, 2, 8, '#181d3b');
      px(g, 7, 4, 2, 8, '#343e73');
      // Sweeping left edge
      px(g, 2, 10, 2, 2, '#232952');
      // Signature crisp GOLD bottom hem border
      px(g, 2, 12, 11, 2, '#d4a43e');
      px(g, 3, 12, 5, 1, '#ffe073');
      px(g, 11, 12, 2, 1, '#b88c32');
      break;
    }

    case 'volc_sword': {
      // 1:1 match to user reference image: gold crossguard, bold slate-blue broadsword blade, crisp cyan center fuller, white-blue top edge
      // Gold pommel & hilt
      px(g, 2, 12, 2, 2, '#d4a43e');
      px(g, 3, 11, 2, 2, '#28314c');
      // Gold crossguard
      px(g, 3, 7, 2, 2, '#d4a43e');
      px(g, 4, 8, 2, 2, '#ffe073');
      px(g, 5, 9, 3, 2, '#d4a43e');
      // Bold broadsword blade w/ bright cyan center line & crisp white-blue upper edge
      for (let i = 0; i < 6; i++) {
        px(g, 6 + i, 8 - i, 3, 2, '#28314c');
        px(g, 6 + i, 7 - i, 1, 1, i >= 3 ? '#eaf6ff' : '#6d84b0');
        px(g, 7 + i, 7 - i, 1, 1, i >= 4 ? '#99f2ff' : '#36c8ff');
      }
      // Crisp bright white-blue tip
      px(g, 11, 2, 3, 3, '#6d84b0');
      px(g, 12, 2, 2, 2, '#eaf6ff');
      px(g, 13, 2, 1, 1, '#ffffff');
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

function getEquipmentIconCanvas(id: string | null): HTMLCanvasElement {
  const key = id ?? '__unequip__';
  const hit = iconCache.get(key);
  if (hit) return hit;
  const created = renderIconToCanvas(id);
  iconCache.set(key, created);
  return created;
}

interface EquipmentIconProps {
  itemId: string | null;
  size?: number;
  className?: string;
  alt?: string;
}

export function EquipmentIcon({ itemId, size = 44, className = '', alt }: EquipmentIconProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE);
    ctx.drawImage(getEquipmentIconCanvas(itemId), 0, 0);
  }, [itemId]);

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
}
