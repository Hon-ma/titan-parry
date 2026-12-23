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
      // Exact miniature replica of Volcanos boss head (volcanos.ts lines 57-83)
      // Wide sweeping bull horns flaring out & curving steeply UP with gold tips
      px(g, 1, 2, 1, 3, '#d4a43e');
      px(g, 1, 2, 1, 1, '#ffe073');
      px(g, 2, 4, 2, 2, '#48587e');
      px(g, 3, 5, 2, 2, '#28314c');
      px(g, 14, 2, 1, 3, '#d4a43e');
      px(g, 14, 2, 1, 1, '#ffe073');
      px(g, 12, 4, 2, 2, '#48587e');
      px(g, 11, 5, 2, 2, '#28314c');
      // Single narrow sharp central GOLD forehead spire (clearly separated from curved horns)
      px(g, 7, 1, 2, 3, '#d4a43e');
      px(g, 7, 1, 1, 2, '#ffe073');
      px(g, 6, 3, 4, 1, '#946e2a');
      // Broad upper iron helm dome tapering sharply to narrow jaw
      px(g, 4, 4, 8, 5, '#28314c');
      px(g, 4, 4, 2, 5, '#161b2e');
      px(g, 6, 4, 4, 2, '#48587e');
      px(g, 7, 4, 2, 1, '#7a92c0');
      // Gold brow chevrons flanking the vertical eye slit
      px(g, 5, 5, 2, 1, '#d4a43e');
      px(g, 9, 5, 2, 1, '#d4a43e');
      // Iconic vertical glowing cyan eye slit
      px(g, 7, 5, 2, 4, '#101526');
      px(g, 7, 5, 2, 3, '#4cd4ff');
      px(g, 7, 5, 1, 2, '#dcfcfe');
      // Narrow tapering jaw / chin with vertical dark grill slots
      px(g, 5, 9, 6, 3, '#28314c');
      px(g, 6, 12, 4, 2, '#161b2e');
      px(g, 6, 10, 1, 2, '#080a12');
      px(g, 8, 10, 1, 2, '#080a12');
      px(g, 10, 10, 1, 1, '#080a12');
      break;
    }

    case 'volc_body': {
      // Exact miniature replica of Volcanos torso + pauldrons + pelvis (volcanos.ts lines 85-147)
      // Peaked pauldrons: iron outer horn, gold inner peak, cyan mid-slit, gold bottom rim
      px(g, 1, 2, 1, 2, '#7a92c0');
      px(g, 1, 3, 3, 4, '#28314c');
      px(g, 2, 3, 1, 1, '#ffe073');
      px(g, 1, 5, 3, 1, '#4cd4ff');
      px(g, 1, 6, 3, 1, '#d4a43e');
      px(g, 14, 2, 1, 2, '#7a92c0');
      px(g, 12, 3, 3, 4, '#28314c');
      px(g, 13, 3, 1, 1, '#ffe073');
      px(g, 12, 5, 3, 1, '#4cd4ff');
      px(g, 12, 6, 3, 1, '#d4a43e');
      // Gold collar neckline
      px(g, 5, 2, 6, 2, '#d4a43e');
      px(g, 6, 2, 4, 1, '#ffe073');
      // Wide V-tapered obsidian-iron chestplate
      px(g, 4, 3, 8, 7, '#28314c');
      px(g, 4, 3, 2, 7, '#161b2e');
      px(g, 10, 3, 2, 7, '#161b2e');
      px(g, 5, 3, 6, 2, '#48587e');
      // Side glowing cyan armor cracks
      px(g, 5, 5, 1, 3, '#4cd4ff');
      px(g, 10, 5, 1, 3, '#4cd4ff');
      // Large ROUND glowing cyan chest reactor core framed by clean gold O-ring
      px(g, 6, 4, 4, 4, '#d4a43e');
      px(g, 7, 4, 2, 1, '#ffe073');
      px(g, 7, 5, 2, 2, '#4cd4ff');
      px(g, 7, 5, 1, 1, '#dcfcfe');
      // Pelvis belt + gold center buckle + narrow hanging loin tasset
      px(g, 4, 10, 8, 2, '#161b2e');
      px(g, 4, 10, 2, 1, '#4cd4ff');
      px(g, 10, 10, 2, 1, '#4cd4ff');
      px(g, 7, 10, 2, 2, '#d4a43e');
      px(g, 6, 12, 4, 2, '#28314c');
      px(g, 7, 12, 2, 2, '#d4a43e');
      break;
    }

    case 'volc_legs': {
      // Exact miniature replica of Volcanos thigh + shin + boot (volcanos.ts lines 149-200)
      // Left leg
      px(g, 3, 2, 4, 3, '#28314c');
      px(g, 4, 2, 2, 1, '#4cd4ff');
      px(g, 3, 4, 4, 1, '#d4a43e');
      // Bulky iron knee guard with glowing cyan center
      px(g, 3, 5, 4, 3, '#48587e');
      px(g, 3, 5, 3, 1, '#7a92c0');
      px(g, 4, 6, 2, 1, '#4cd4ff');
      px(g, 4, 6, 1, 1, '#dcfcfe');
      // Iron shin with crisp 1px horizontal gold stripe
      px(g, 3, 8, 4, 3, '#28314c');
      px(g, 3, 9, 4, 1, '#d4a43e');
      // Heavy iron boot with crisp 1px gold bottom sole
      px(g, 2, 11, 5, 2, '#28314c');
      px(g, 3, 11, 3, 1, '#48587e');
      px(g, 4, 12, 1, 1, '#4cd4ff');
      px(g, 2, 13, 5, 1, '#d4a43e');
      // Right leg
      px(g, 9, 2, 4, 3, '#161b2e');
      px(g, 10, 2, 2, 1, '#4cd4ff');
      px(g, 9, 4, 4, 1, '#946e2a');
      px(g, 9, 5, 4, 3, '#28314c');
      px(g, 10, 5, 2, 1, '#48587e');
      px(g, 10, 6, 2, 1, '#4cd4ff');
      px(g, 9, 8, 4, 3, '#161b2e');
      px(g, 9, 9, 4, 1, '#946e2a');
      px(g, 9, 11, 5, 2, '#161b2e');
      px(g, 10, 11, 3, 1, '#28314c');
      px(g, 9, 13, 5, 1, '#946e2a');
      break;
    }

    case 'volc_emblem': {
      // Volcanos-inspired deep black-and-blue billowing tattered Ancient Cloak (太古のマント)
      // High steel-blue mantle collar & clasp
      px(g, 4, 2, 8, 2, '#24385e');
      px(g, 5, 2, 6, 1, '#5c87c9');
      px(g, 7, 3, 2, 1, '#9ab4db');
      // Billowing dark abyssal body
      px(g, 3, 4, 10, 4, '#16223d');
      px(g, 2, 7, 12, 4, '#121a30');
      // Deep shadow folds
      px(g, 5, 4, 2, 8, '#0c1224');
      px(g, 9, 5, 2, 6, '#0c1224');
      // Dramatic steel-blue side edges & ridge highlights (echoes Volcanos cape border #3a588a)
      px(g, 2, 5, 1, 6, '#3a588a');
      px(g, 3, 4, 1, 3, '#5c87c9');
      px(g, 12, 4, 1, 4, '#3a588a');
      px(g, 13, 7, 1, 4, '#3a588a');
      // Tattered sweeping lower hem with blue rim glow
      px(g, 1, 11, 4, 2, '#16223d');
      px(g, 1, 12, 3, 1, '#3a588a');
      px(g, 2, 13, 2, 1, '#5c87c9');
      px(g, 6, 11, 4, 2, '#121a30');
      px(g, 6, 13, 3, 1, '#3a588a');
      px(g, 11, 11, 4, 2, '#16223d');
      px(g, 11, 12, 3, 1, '#3a588a');
      px(g, 12, 13, 2, 1, '#4cd4ff');
      break;
    }

    case 'volc_sword': {
      // Exact miniature replica of Volcanos greatsword (volcanos.ts lines 256-277)
      // Gold pommel & dark grip
      px(g, 2, 12, 2, 2, '#d4a43e');
      px(g, 2, 12, 1, 1, '#ffe073');
      px(g, 3, 11, 2, 2, '#28314c');
      // Dramatic wide winged gold crossguard
      px(g, 1, 6, 3, 2, '#d4a43e');
      px(g, 2, 6, 1, 1, '#ffe073');
      px(g, 3, 7, 3, 2, '#d4a43e');
      px(g, 4, 8, 2, 1, '#ffe073');
      px(g, 5, 9, 3, 3, '#d4a43e');
      px(g, 7, 11, 2, 2, '#946e2a');
      // Broad parallel obsidian-iron blade with notched edge cutouts & razor #7a92c0 edges
      for (let i = 0; i < 6; i++) {
        px(g, 6 + i, 8 - i, 3, 2, '#28314c');
        px(g, 6 + i, 7 - i, 1, 1, i === 2 || i === 4 ? '#161b2e' : '#7a92c0');
        px(g, 8 + i, 9 - i, 1, 1, i === 1 || i === 3 ? '#161b2e' : '#7a92c0');
        px(g, 7 + i, 7 - i, 1, 1, i >= 4 ? '#dcfcfe' : '#4cd4ff');
      }
      // Stout triangular tip with blazing cyan center line
      px(g, 11, 2, 3, 3, '#28314c');
      px(g, 12, 2, 2, 1, '#7a92c0');
      px(g, 13, 2, 1, 2, '#7a92c0');
      px(g, 12, 3, 1, 1, '#dcfcfe');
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
