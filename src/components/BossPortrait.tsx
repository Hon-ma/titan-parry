import { memo, useEffect, useRef } from 'react';
import { getBossDossierByBossId, getMainRouteAncestorNodeIndex } from '../game/bossDossierData';
import { AshuraBoss } from '../game/bosses/ashura';
import { NatureBoss } from '../game/bosses/nature';
import { SandwormBoss } from '../game/bosses/sandworm';
import { SeraphionBoss } from '../game/bosses/seraphion';
import { SlimeBoss } from '../game/bosses/slime';
import { TankSnailBoss } from '../game/bosses/tankSnail';
import { VolcanosBoss } from '../game/bosses/volcanos';
import { Const } from '../game/constants';
import { PixelArt } from '../game/pixelArt';
import { BossEntity } from '../game/types';

interface BossPortraitProps {
  kind: 'FACILITY' | 'BOSS';
  bossId: string | null;
  alt: string;
  accentColor: string;
  revealed: boolean;
}

const PORTRAIT_W = 192;
const PORTRAIT_H = 124;
const GROUND_Y_IN_PORTRAIT = 110;

interface BossFrameSpec {
  boss: BossEntity;
  srcCenterX: number;
  srcGroundY: number;
  scale: number;
  theme: 'ruins' | 'urban_ruins' | 'scorching_desert' | 'sacred_grove' | 'ashura_peak';
}

const BOSS_SPECS: Record<string, BossFrameSpec> = {
  volcanos: {
    boss: VolcanosBoss,
    srcCenterX: 672,
    srcGroundY: Const.GROUND_Y,
    scale: 0.56,
    theme: 'ruins',
  },
  slime: {
    boss: SlimeBoss,
    srcCenterX: 660,
    srcGroundY: Const.GROUND_Y,
    scale: 0.66,
    theme: 'urban_ruins',
  },
  sandworm: {
    boss: SandwormBoss,
    srcCenterX: 696,
    srcGroundY: Const.GROUND_Y,
    scale: 0.68,
    theme: 'scorching_desert',
  },
  nature: {
    boss: NatureBoss,
    srcCenterX: 680,
    srcGroundY: Const.GROUND_Y,
    scale: 0.54,
    theme: 'sacred_grove',
  },
  ashura: {
    boss: AshuraBoss,
    srcCenterX: 680,
    srcGroundY: Const.GROUND_Y,
    scale: 0.42,
    theme: 'ashura_peak',
  },
  seraphion: {
    boss: SeraphionBoss,
    srcCenterX: 680,
    srcGroundY: Const.GROUND_Y,
    scale: 0.41,
    theme: 'ruins',
  },
  gar_scheltzer: {
    boss: TankSnailBoss,
    srcCenterX: 682,
    srcGroundY: Const.GROUND_Y,
    scale: 0.48,
    theme: 'urban_ruins',
  },
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 180,
    parseInt(clean.slice(2, 4), 16) || 200,
    parseInt(clean.slice(4, 6), 16) || 255,
  ];
}

function drawOutpostDiorama(ctx: CanvasRenderingContext2D, tick: number) {
  // Deep sea-night sky bands
  const skyBands = ['#060a16', '#091022', '#0d1730', '#122140'];
  for (let i = 0; i < skyBands.length; i++) {
    ctx.fillStyle = skyBands[i];
    ctx.fillRect(0, i * 20, PORTRAIT_W, 22);
  }

  // Twinkling pixel stars
  const stars = [
    [18, 12],
    [42, 24],
    [68, 9],
    [96, 18],
    [122, 11],
    [164, 22],
    [180, 8],
    [32, 38],
    [82, 34],
  ];
  for (let i = 0; i < stars.length; i++) {
    const [sx, sy] = stars[i];
    ctx.fillStyle = (tick + i) % 6 === 0 ? '#ffe89c' : '#8ea7cc';
    ctx.fillRect(sx, sy, 1, 1);
  }

  // Pixel crescent moon
  ctx.fillStyle = '#f5e2a6';
  ctx.fillRect(148, 14, 10, 10);
  ctx.fillRect(150, 12, 6, 14);
  ctx.fillStyle = '#060a16';
  ctx.fillRect(147, 13, 6, 10);

  // Distant sea & shimmering horizon
  ctx.fillStyle = '#0b2238';
  ctx.fillRect(0, 72, PORTRAIT_W, 24);
  ctx.fillStyle = '#183d5e';
  ctx.fillRect(0, 74, PORTRAIT_W, 2);
  for (let i = 0; i < 10; i++) {
    const wx = ((i * 23 + tick * 2) % (PORTRAIT_W - 16)) + 4;
    const wy = 78 + (i % 4) * 3;
    ctx.fillStyle = i % 2 === 0 ? '#3a7da6' : '#65b4db';
    ctx.fillRect(wx, wy, 5, 1);
  }

  // Stone cliffside rampart & crenellations
  ctx.fillStyle = '#141926';
  ctx.fillRect(0, 92, PORTRAIT_W, PORTRAIT_H - 92);
  ctx.fillStyle = '#252f42';
  ctx.fillRect(0, 94, PORTRAIT_W, 18);
  ctx.fillStyle = '#384661';
  ctx.fillRect(0, 92, PORTRAIT_W, 3);
  for (let bx = 6; bx < PORTRAIT_W; bx += 22) {
    ctx.fillStyle = '#2c374d';
    ctx.fillRect(bx, 86, 12, 6);
    ctx.fillStyle = '#4a5a7a';
    ctx.fillRect(bx, 86, 12, 2);
  }

  // Watchtower arch & golden Vanguard banner on left
  ctx.fillStyle = '#1a2030';
  ctx.fillRect(18, 44, 34, 48);
  ctx.fillStyle = '#34415c';
  ctx.fillRect(20, 46, 30, 46);
  ctx.fillStyle = '#4e6085';
  ctx.fillRect(16, 40, 38, 6);
  // Warm watchtower window
  ctx.fillStyle = '#ffaa33';
  ctx.fillRect(32, 58, 6, 9);
  ctx.fillStyle = '#fff0a8';
  ctx.fillRect(34, 60, 2, 5);
  // Banner pole & waving cloth
  ctx.fillStyle = '#d4a23c';
  ctx.fillRect(62, 42, 2, 50);
  const wave = tick % 4 < 2 ? 0 : 1;
  ctx.fillStyle = '#e8b84b';
  ctx.fillRect(64, 44, 16, 9);
  ctx.fillStyle = '#fff2aa';
  ctx.fillRect(64, 46, 14 + wave, 2);

  // Flickering stone brazier campfire at center-right
  const fx = 128;
  const fy = 92;
  ctx.fillStyle = '#1d2433';
  ctx.fillRect(fx - 7, fy - 7, 14, 7);
  ctx.fillStyle = '#3f4b66';
  ctx.fillRect(fx - 9, fy - 9, 18, 3);
  const fH = tick % 3;
  ctx.fillStyle = '#ff5522';
  ctx.fillRect(fx - 5, fy - 14 - fH, 10, 6 + fH);
  ctx.fillStyle = '#ffbb33';
  ctx.fillRect(fx - 3, fy - 16 - ((tick + 1) % 3), 6, 6);
  ctx.fillStyle = '#fff7cc';
  ctx.fillRect(fx - 1, fy - 13 - (tick % 2), 2, 4);

  // Hunter sprite standing watch beside the bonfire
  const ps = PixelArt.playerSprites;
  if (ps) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(88, fy - 1, 14, 2);
    ctx.drawImage(ps.idle, 84, fy - ps.idle.height);
  }
}

function drawRegionBackdrop(
  ctx: CanvasRenderingContext2D,
  theme: BossFrameSpec['theme']
) {
  ctx.imageSmoothingEnabled = false;

  const sky =
    theme === 'urban_ruins'
      ? PixelArt.urbanSkyCache
      : theme === 'scorching_desert'
        ? PixelArt.desertSkyCache
        : theme === 'sacred_grove'
          ? PixelArt.groveSkyCache
          : theme === 'ashura_peak'
            ? PixelArt.ashuraSkyCache
            : PixelArt.skyCache;

  const mid =
    theme === 'urban_ruins'
      ? PixelArt.urbanMidCache
      : theme === 'scorching_desert'
        ? PixelArt.desertMidCache
        : theme === 'sacred_grove'
          ? PixelArt.groveMidCache
          : theme === 'ashura_peak'
            ? PixelArt.ashuraMidCache
            : PixelArt.midCache;

  const floor =
    theme === 'urban_ruins'
      ? PixelArt.urbanFloorCache
      : theme === 'scorching_desert'
        ? PixelArt.desertFloorCache
        : theme === 'sacred_grove'
          ? PixelArt.groveFloorCache
          : theme === 'ashura_peak'
            ? PixelArt.ashuraFloorCache
            : PixelArt.floorCache;

  // Draw crisp pixel slice of the battle stage caches
  ctx.drawImage(sky, 110, 18, 260, 146, 0, 0, PORTRAIT_W, GROUND_Y_IN_PORTRAIT);
  ctx.drawImage(mid, 140, 62, 260, 176, 0, 14, PORTRAIT_W, GROUND_Y_IN_PORTRAIT - 14);
  ctx.drawImage(
    floor,
    180,
    0,
    240,
    floor.height,
    0,
    GROUND_Y_IN_PORTRAIT,
    PORTRAIT_W,
    PORTRAIT_H - GROUND_Y_IN_PORTRAIT
  );
}

export function BossPortrait({ kind, bossId, alt, accentColor, revealed }: BossPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!PixelArt.initialized) {
      PixelArt.initAssets();
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    if (!offscreenRef.current) {
      const off = document.createElement('canvas');
      off.width = PORTRAIT_W;
      off.height = PORTRAIT_H;
      offscreenRef.current = off;
    }
    const offCanvas = offscreenRef.current;
    const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
    if (!offCtx) return;
    offCtx.imageSmoothingEnabled = false;

    const spec = bossId ? BOSS_SPECS[bossId] : undefined;
    if (kind === 'BOSS' && spec) {
      spec.boss.reset();
    }

    let tick = 0;

    const getFallbackTheme = (): BossFrameSpec['theme'] => {
      if (!bossId) return 'ruins';
      const dossier = getBossDossierByBossId(bossId);
      const rootNode = dossier ? getMainRouteAncestorNodeIndex(dossier.nodeIndex) : 1;
      if (rootNode === 2) return 'urban_ruins';
      if (rootNode === 3) return 'scorching_desert';
      if (rootNode === 4) return 'sacred_grove';
      if (rootNode === 5) return 'ashura_peak';
      return 'ruins';
    };

    const renderFrame = () => {
      ctx.clearRect(0, 0, PORTRAIT_W, PORTRAIT_H);

      if (kind === 'FACILITY') {
        drawOutpostDiorama(ctx, tick);
        tick++;
        return;
      }

      if (!spec) {
        drawRegionBackdrop(ctx, getFallbackTheme());
        ctx.fillStyle = 'rgba(4, 6, 12, 0.55)';
        ctx.fillRect(0, 0, PORTRAIT_W, PORTRAIT_H);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(PORTRAIT_W / 2 - 14), 42, 28, 36);
        ctx.fillStyle = accentColor;
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('?', Math.round(PORTRAIT_W / 2), 66);
        tick++;
        return;
      }

      // 1. Draw matching biome pixel backdrop
      drawRegionBackdrop(ctx, spec.theme);

      // 2. Render crisp pixel boss onto offscreen layer
      offCtx.clearRect(0, 0, PORTRAIT_W, PORTRAIT_H);
      offCtx.save();
      offCtx.translate(Math.round(PORTRAIT_W / 2), GROUND_Y_IN_PORTRAIT);
      offCtx.scale(spec.scale, spec.scale);
      offCtx.translate(-spec.srcCenterX, -spec.srcGroundY);
      spec.boss.draw(offCtx, 'TITLE', 0);
      offCtx.restore();

      if (!revealed) {
        // Unencountered boss: dark obsidian silhouette with 1px colored rim highlight
        const img = offCtx.getImageData(0, 0, PORTRAIT_W, PORTRAIT_H);
        const data = img.data;
        const alphaCopy = new Uint8Array(PORTRAIT_W * PORTRAIT_H);
        for (let i = 0; i < PORTRAIT_W * PORTRAIT_H; i++) {
          alphaCopy[i] = data[i * 4 + 3] > 28 ? 1 : 0;
        }
        const [ar, ag, ab] = hexToRgb(accentColor);

        for (let y = 0; y < PORTRAIT_H; y++) {
          for (let x = 0; x < PORTRAIT_W; x++) {
            const p = y * PORTRAIT_W + x;
            const idx = p * 4;
            if (!alphaCopy[p]) {
              data[idx + 3] = 0;
              continue;
            }
            const isEdge =
              x === 0 ||
              x === PORTRAIT_W - 1 ||
              y === 0 ||
              y === PORTRAIT_H - 1 ||
              !alphaCopy[p - 1] ||
              !alphaCopy[p + 1] ||
              !alphaCopy[p - PORTRAIT_W] ||
              !alphaCopy[p + PORTRAIT_W];

            if (isEdge) {
              data[idx] = ar;
              data[idx + 1] = ag;
              data[idx + 2] = ab;
              data[idx + 3] = 220;
            } else {
              data[idx] = 6;
              data[idx + 1] = 9;
              data[idx + 2] = 17;
              data[idx + 3] = 248;
            }
          }
        }
        offCtx.putImageData(img, 0, 0);
      }

      // 3. Subtle dark ground shadow + composite boss onto backdrop
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(Math.round(PORTRAIT_W / 2 - 42), GROUND_Y_IN_PORTRAIT - 1, 84, 3);
      ctx.drawImage(offCanvas, 0, 0);

      // Gently animate breathing/idle phase at authentic ~8fps pixel cadence
      if (spec.boss.breathPhase !== undefined) {
        spec.boss.breathPhase += 0.22;
      }
      if (bossId === 'slime') {
        const s = spec.boss as typeof SlimeBoss;
        s.wobblePhase += 0.25;
      } else if (bossId === 'nature') {
        const n = spec.boss as typeof NatureBoss;
        n.hoverPhase += 0.16;
        n.ringAngle += 0.08;
      } else if (bossId === 'ashura') {
        const a = spec.boss as typeof AshuraBoss;
        a.haloAngle += 0.06;
        (a as { updatePoseAnimation?: (dt: number) => void }).updatePoseAnimation?.(1);
        (a as { updateScarf?: (dt: number) => void }).updateScarf?.(1);
      } else if (bossId === 'seraphion') {
        const sr = spec.boss as typeof SeraphionBoss;
        sr.hoverPhase += 0.16;
        sr.ringAngle += 0.14;
        sr.updateParts();
      } else if (bossId === 'gar_scheltzer') {
        const ts = spec.boss as typeof TankSnailBoss;
        ts.stalkWavePhase += 0.2;
        ts.slimeWavePhase += 0.22;
        ts.treadPhase += 0.14;
      }
      tick++;
    };

    renderFrame();
    const timer = window.setInterval(renderFrame, 125);
    return () => window.clearInterval(timer);
  }, [kind, bossId, accentColor, revealed]);

  return (
    <div className="relative w-full aspect-[192/124] pixel-inset overflow-hidden bg-[#050811] shrink-0">
      <canvas
        ref={canvasRef}
        width={PORTRAIT_W}
        height={PORTRAIT_H}
        aria-label={revealed || kind === 'FACILITY' ? alt : `${alt}（未確認シルエット）`}
        className="w-full h-full block pixel-canvas"
      />

      {/* Top corner pixel index badge */}
      <div
        className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9px] font-mono-tech bg-[#060912]/90 border"
        style={{
          borderColor: accentColor,
          color: revealed || kind === 'FACILITY' ? accentColor : '#94a3b8',
        }}
      >
        {kind === 'FACILITY' ? 'BASE CAMP' : revealed ? 'TARGET LOCK' : 'SIGNAL ???'}
      </div>
    </div>
  );
}

const MINI_W = 64;
const MINI_H = 48;
const miniThumbCache = new Map<string, HTMLCanvasElement>();

function getBossMiniCanvas(bossId: string, accentColor: string, revealed: boolean): HTMLCanvasElement {
  const key = `${bossId}:${revealed ? '1' : '0'}:${accentColor}`;
  const hit = miniThumbCache.get(key);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = MINI_W;
  c.height = MINI_H;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.imageSmoothingEnabled = false;

  const spec = BOSS_SPECS[bossId];
  ctx.fillStyle = revealed ? '#0c1324' : '#060912';
  ctx.fillRect(0, 0, MINI_W, MINI_H);

  if (spec) {
    // Subtle colored horizon wash for revealed bosses
    if (revealed) {
      const [ar, ag, ab] = hexToRgb(accentColor);
      const grad = ctx.createRadialGradient(MINI_W / 2, MINI_H * 0.56, 2, MINI_W / 2, MINI_H * 0.56, 30);
      grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.28)`);
      grad.addColorStop(1, 'rgba(8, 12, 24, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, MINI_W, MINI_H);
    }

    const off = document.createElement('canvas');
    off.width = PORTRAIT_W;
    off.height = PORTRAIT_H;
    const offCtx = off.getContext('2d', { willReadFrequently: true });
    if (offCtx) {
      if (!PixelArt.initialized) {
        PixelArt.initAssets();
      }
      offCtx.imageSmoothingEnabled = false;
      try {
        spec.boss.reset();
        offCtx.save();
        try {
          offCtx.translate(Math.round(PORTRAIT_W / 2), GROUND_Y_IN_PORTRAIT);
          offCtx.scale(spec.scale, spec.scale);
          offCtx.translate(-spec.srcCenterX, -spec.srcGroundY);
          spec.boss.draw(offCtx, 'TITLE', 0);
        } finally {
          offCtx.restore();
        }
      } catch (err) {
        console.warn(`[BossMiniIcon] failed to render ${bossId}:`, err);
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('?', MINI_W / 2, MINI_H / 2 + 6);
        miniThumbCache.set(key, c);
        return c;
      }

      if (!revealed) {
        const img = offCtx.getImageData(0, 0, PORTRAIT_W, PORTRAIT_H);
        const data = img.data;
        const alphaCopy = new Uint8Array(PORTRAIT_W * PORTRAIT_H);
        for (let i = 0; i < PORTRAIT_W * PORTRAIT_H; i++) {
          alphaCopy[i] = data[i * 4 + 3] > 28 ? 1 : 0;
        }
        const [ar, ag, ab] = hexToRgb(accentColor);
        for (let y = 0; y < PORTRAIT_H; y++) {
          for (let x = 0; x < PORTRAIT_W; x++) {
            const p = y * PORTRAIT_W + x;
            const idx = p * 4;
            if (!alphaCopy[p]) {
              data[idx + 3] = 0;
              continue;
            }
            const isEdge =
              x === 0 ||
              x === PORTRAIT_W - 1 ||
              y === 0 ||
              y === PORTRAIT_H - 1 ||
              !alphaCopy[p - 1] ||
              !alphaCopy[p + 1] ||
              !alphaCopy[p - PORTRAIT_W] ||
              !alphaCopy[p + PORTRAIT_W];
            if (isEdge) {
              data[idx] = Math.round(ar * 0.55);
              data[idx + 1] = Math.round(ag * 0.55);
              data[idx + 2] = Math.round(ab * 0.55);
              data[idx + 3] = 190;
            } else {
              data[idx] = 10;
              data[idx + 1] = 13;
              data[idx + 2] = 22;
              data[idx + 3] = 248;
            }
          }
        }
        offCtx.putImageData(img, 0, 0);
      }

      // Draw centered crop covering the upper-center boss silhouette
      ctx.drawImage(off, 16, 4, PORTRAIT_W - 32, PORTRAIT_H - 8, 0, 0, MINI_W, MINI_H);
    }
  } else {
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('?', MINI_W / 2, MINI_H / 2 + 6);
  }

  miniThumbCache.set(key, c);
  return c;
}

const miniQueuedKeys = new Set<string>();
const miniPendingListeners = new Map<string, Set<() => void>>();
const miniWorkQueue: Array<{ key: string; bossId: string; accentColor: string; revealed: boolean }> = [];
let miniPumpTimer: number | null = null;

function pumpMiniQueue() {
  miniPumpTimer = null;
  const job = miniWorkQueue.shift();
  if (!job) return;
  miniQueuedKeys.delete(job.key);

  if (!miniThumbCache.has(job.key)) {
    getBossMiniCanvas(job.bossId, job.accentColor, job.revealed);
  }
  const listeners = miniPendingListeners.get(job.key);
  if (listeners) {
    miniPendingListeners.delete(job.key);
    for (const cb of listeners) {
      cb();
    }
  }

  if (miniWorkQueue.length > 0) {
    miniPumpTimer = window.setTimeout(pumpMiniQueue, 24);
  }
}

function requestBossMiniCanvas(
  bossId: string,
  accentColor: string,
  revealed: boolean,
  onReady: () => void
): (() => void) | null {
  const key = `${bossId}:${revealed ? '1' : '0'}:${accentColor}`;
  if (miniThumbCache.has(key)) return null;

  let set = miniPendingListeners.get(key);
  if (!set) {
    set = new Set();
    miniPendingListeners.set(key, set);
  }
  set.add(onReady);

  if (!miniQueuedKeys.has(key)) {
    miniQueuedKeys.add(key);
    miniWorkQueue.push({ key, bossId, accentColor, revealed });
    if (miniPumpTimer === null) {
      miniPumpTimer = window.setTimeout(pumpMiniQueue, 16);
    }
  }

  return () => {
    const s = miniPendingListeners.get(key);
    if (s) {
      s.delete(onReady);
      if (s.size === 0) miniPendingListeners.delete(key);
    }
  };
}

function drawMiniPlaceholder(
  ctx: CanvasRenderingContext2D,
  accentColor: string,
  revealed: boolean
) {
  ctx.fillStyle = revealed ? '#101622' : '#080b12';
  ctx.fillRect(0, 0, MINI_W, MINI_H);
  const [ar, ag, ab] = hexToRgb(accentColor);
  if (revealed) {
    ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, 0.14)`;
    ctx.fillRect(10, 8, MINI_W - 20, MINI_H - 16);
    ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, 0.25)`;
    ctx.fillRect(24, 14, 16, 20);
  } else {
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('?', MINI_W / 2, MINI_H / 2 + 5);
  }
}

interface BossMiniIconProps {
  bossId: string;
  accentColor: string;
  revealed: boolean;
  className?: string;
  alt?: string;
}

export const BossMiniIcon = memo(function BossMiniIcon({
  bossId,
  accentColor,
  revealed,
  className = '',
  alt,
}: BossMiniIconProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const key = `${bossId}:${revealed ? '1' : '0'}:${accentColor}`;
    const drawCached = () => {
      const hit = miniThumbCache.get(key);
      if (!hit || !ref.current) return;
      const c2 = ref.current.getContext('2d');
      if (!c2) return;
      c2.imageSmoothingEnabled = false;
      c2.clearRect(0, 0, MINI_W, MINI_H);
      c2.drawImage(hit, 0, 0);
    };

    if (miniThumbCache.has(key)) {
      drawCached();
      return;
    }

    drawMiniPlaceholder(ctx, accentColor, revealed);
    const cancel = requestBossMiniCanvas(bossId, accentColor, revealed, drawCached);
    return () => {
      cancel?.();
    };
  }, [bossId, accentColor, revealed]);

  return (
    <canvas
      ref={ref}
      width={MINI_W}
      height={MINI_H}
      aria-label={alt}
      className={`block pixel-canvas ${className}`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
});
