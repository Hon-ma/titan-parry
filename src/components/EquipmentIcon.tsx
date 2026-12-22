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
      // Slate-blue traveler hood with warm inner shadow
      px(g, 5, 2, 6, 2, '#5a7cb5');
      px(g, 4, 3, 8, 2, '#445e8c');
      px(g, 3, 5, 10, 4, '#364d75');
      px(g, 2, 8, 12, 3, '#273854');
      px(g, 3, 11, 10, 2, '#1f2d44');
      // Light crown highlight
      px(g, 6, 2, 4, 1, '#7ea2db');
      px(g, 5, 3, 3, 1, '#6f94d0');
      px(g, 4, 5, 2, 3, '#5a7cb5');
      // Draped tail on back-left
      px(g, 2, 10, 3, 3, '#273854');
      px(g, 1, 12, 2, 2, '#1c2638');
      // Dark interior opening
      px(g, 6, 6, 5, 5, '#0f1626');
      px(g, 7, 7, 3, 3, '#182136');
      // Hood rim trim
      px(g, 5, 6, 1, 5, '#7294cc');
      px(g, 6, 5, 5, 1, '#7294cc');
      px(g, 11, 6, 1, 4, '#3b537e');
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
      // Horned black-iron helm with glowing azure visor slit
      // Horns
      px(g, 2, 2, 2, 2, '#9ab2d4');
      px(g, 3, 4, 2, 2, '#62789e');
      px(g, 12, 2, 2, 2, '#9ab2d4');
      px(g, 11, 4, 2, 2, '#62789e');
      px(g, 2, 2, 1, 1, '#d8e8ff');
      px(g, 13, 2, 1, 1, '#d8e8ff');
      // Helm dome
      px(g, 5, 3, 6, 2, '#5d749c');
      px(g, 6, 3, 4, 1, '#8ca4cc');
      px(g, 4, 5, 8, 7, '#323f57');
      px(g, 4, 5, 2, 7, '#1b2230');
      px(g, 10, 5, 2, 7, '#273247');
      // Forehead crest
      px(g, 7, 4, 2, 4, '#62789e');
      px(g, 7, 4, 1, 2, '#8ca4cc');
      // Cheek guard & chin
      px(g, 5, 11, 6, 2, '#1b2230');
      px(g, 6, 11, 4, 1, '#4d6185');
      // Glowing azure visor slit
      px(g, 5, 8, 6, 2, '#0b1324');
      px(g, 5, 8, 6, 1, '#33c8ff');
      px(g, 7, 8, 2, 1, '#ccfbff');
      px(g, 6, 9, 4, 1, '#2072b8');
      break;
    }

    case 'volc_body': {
      // Heavy black-iron breastplate with glowing azure rune core
      // Pauldrons
      px(g, 1, 4, 4, 4, '#5d749c');
      px(g, 1, 4, 3, 1, '#8ca4cc');
      px(g, 1, 6, 4, 2, '#273247');
      px(g, 11, 4, 4, 4, '#5d749c');
      px(g, 12, 4, 3, 1, '#8ca4cc');
      px(g, 11, 6, 4, 2, '#273247');
      // Collar
      px(g, 5, 2, 6, 2, '#1b2230');
      px(g, 6, 3, 4, 1, '#323f57');
      // Chestplate
      px(g, 4, 4, 8, 8, '#323f57');
      px(g, 4, 4, 2, 8, '#1b2230');
      px(g, 6, 4, 4, 2, '#62789e');
      // Glowing rune slit core
      px(g, 7, 6, 2, 4, '#0c1628');
      px(g, 7, 7, 2, 2, '#33c8ff');
      px(g, 7, 7, 1, 1, '#e6fcff');
      // Waist fauld
      px(g, 4, 11, 8, 2, '#1b2230');
      px(g, 5, 11, 6, 1, '#4d6185');
      // Small azure trim rivets
      px(g, 2, 5, 1, 1, '#44d8ff');
      px(g, 13, 5, 1, 1, '#44d8ff');
      break;
    }

    case 'volc_legs': {
      // Heavy black-iron greaves with azure knee rivets
      // Left greave
      px(g, 3, 3, 4, 8, '#37445e');
      px(g, 3, 3, 1, 8, '#1d2433');
      px(g, 4, 3, 2, 3, '#50648a');
      px(g, 3, 6, 4, 2, '#62789e');
      px(g, 4, 6, 2, 1, '#33c8ff');
      px(g, 5, 6, 1, 1, '#ccfbff');
      px(g, 2, 11, 5, 2, '#263042');
      px(g, 3, 11, 3, 1, '#50648a');
      // Right greave
      px(g, 9, 3, 4, 8, '#263042');
      px(g, 10, 3, 2, 3, '#37445e');
      px(g, 9, 6, 4, 2, '#50648a');
      px(g, 10, 6, 2, 1, '#2588d8');
      px(g, 11, 6, 1, 1, '#7ceaff');
      px(g, 9, 11, 5, 2, '#1d2433');
      px(g, 10, 11, 3, 1, '#37445e');
      break;
    }

    case 'volc_emblem': {
      // Dark rune waist sash with glowing azure diamond medallion
      // Sash band
      px(g, 2, 6, 12, 3, '#1c2436');
      px(g, 2, 6, 12, 1, '#394866');
      // Trailing rune ribbon
      px(g, 4, 9, 2, 4, '#2588d8');
      px(g, 4, 12, 1, 2, '#66f0ff');
      px(g, 10, 9, 2, 3, '#1e5b9c');
      // Center medallion frame
      px(g, 6, 3, 4, 1, '#5d749c');
      px(g, 5, 4, 6, 7, '#1b263d');
      px(g, 6, 11, 4, 1, '#5d749c');
      // Diamond azure core
      px(g, 7, 4, 2, 7, '#2588d8');
      px(g, 6, 6, 4, 3, '#33c8ff');
      px(g, 7, 6, 2, 2, '#7ceaff');
      px(g, 7, 6, 1, 1, '#ffffff');
      break;
    }

    case 'volc_sword': {
      // Broad black-iron greatsword blazing with azure runes
      // Pommel & hilt
      px(g, 2, 12, 2, 2, '#44d8ff');
      px(g, 3, 11, 2, 2, '#3b4354');
      // Heavy winged crossguard
      px(g, 3, 7, 2, 2, '#5d749c');
      px(g, 4, 8, 3, 2, '#323f57');
      px(g, 6, 10, 3, 2, '#5d749c');
      px(g, 5, 9, 1, 1, '#33c8ff');
      // Broad blade with azure rune fuller
      for (let i = 0; i < 6; i++) {
        px(g, 6 + i, 8 - i, 3, 2, '#1b2c4a');
        px(g, 6 + i, 7 - i, 2, 1, '#3184d6');
        px(g, 7 + i, 7 - i, 1, 1, '#7ceaff');
      }
      // Razor tip
      px(g, 11, 2, 3, 3, '#3184d6');
      px(g, 12, 2, 2, 2, '#7ceaff');
      px(g, 13, 2, 1, 1, '#e8fcff');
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
