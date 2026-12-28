import { Const } from '../constants';
import { Effects } from '../effects';
import { Sound } from '../sound';
import { BossEntity, PlayerInterface, TelegraphTone } from '../types';

export interface PartDef {
  hp: number;
  label?: string;
}

export interface PartState {
  hp: number;
  maxHp: number;
  broken: boolean;
  label: string;
}

export interface PartBreaker {
  parts: Record<string, PartState>;
  isBroken(key: string): boolean;
  damage(key: string, dmg: number, hitX: number, hitY: number): boolean;
}

export const BossUtil = {
  lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  },

  pointToSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  },

  drawWindupCross(ctx: CanvasRenderingContext2D, x: number, y: number, tone: boolean | TelegraphTone) {
    const t: TelegraphTone = tone === true ? 'RED' : tone === false ? 'YELLOW' : tone;
    const col = t === 'PURPLE' ? '#c855ff' : t === 'RED' ? '#ff2222' : '#ffe044';
    const sx = Math.round(x);
    const sy = Math.round(y);
    const len = 15 + (Math.floor(performance.now() / 55) % 5);
    ctx.fillStyle = col;
    ctx.fillRect(sx - len, sy - 1, len * 2, 2);
    ctx.fillRect(sx - 1, sy - len, 2, len * 2);
    ctx.fillStyle = t === 'PURPLE' ? '#f5d0ff' : '#ffffff';
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
  },

  drawTelegraphRing(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    progress: number,
    tone: boolean | TelegraphTone = false
  ) {
    const p = Math.max(0, Math.min(1, progress));
    const sx = Math.round(x);
    const sy = Math.round(y);
    const outerR = Math.max(4, Math.round(34 * (1 - p) + 4));
    const t: TelegraphTone = tone === true ? 'RED' : tone === false ? 'YELLOW' : tone;
    const col = t === 'PURPLE' ? '#c855ff' : t === 'RED' ? '#ff2233' : '#ffe055';

    ctx.save();
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.4 + p * 0.6;
    ctx.lineWidth = p > 0.82 ? 2 : 1;
    ctx.beginPath();
    ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = t === 'PURPLE' ? '#f5d0ff' : '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.stroke();

    if (p >= 0.85) {
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = col;
      ctx.fillRect(sx - 12, sy - 1, 24, 2);
      ctx.fillRect(sx - 1, sy - 12, 2, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }
    ctx.restore();
  },

  drawDangerZone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    progress: number,
    tone: boolean | TelegraphTone = true
  ) {
    const p = Math.max(0, Math.min(1, progress));
    const rx = Math.round(x - w / 2);
    const ry = Math.round(y - h);
    const t: TelegraphTone = tone === true ? 'RED' : tone === false ? 'YELLOW' : tone;
    const bgFill =
      t === 'PURPLE'
        ? 'rgba(186, 60, 255, 0.22)'
        : t === 'RED'
          ? 'rgba(255, 35, 35, 0.22)'
          : 'rgba(255, 224, 85, 0.20)';
    const progFill =
      t === 'PURPLE'
        ? 'rgba(205, 85, 255, 0.54)'
        : t === 'RED'
          ? 'rgba(255, 50, 35, 0.52)'
          : 'rgba(255, 224, 85, 0.50)';
    const strokeCol = t === 'PURPLE' ? '#d466ff' : t === 'RED' ? '#ff3333' : '#ffe055';
    ctx.save();
    ctx.fillStyle = bgFill;
    ctx.fillRect(rx, ry, Math.round(w), Math.round(h));
    ctx.fillStyle = progFill;
    const fillW = Math.round(w * p);
    ctx.fillRect(Math.round(x - fillW / 2), ry, fillW, Math.round(h));
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1;
    ctx.strokeRect(rx, ry, Math.round(w), Math.round(h));
    ctx.restore();
  },

  drawFatalMarker(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const sx = Math.round(x);
    const sy = Math.round(y);
    const pulse = Math.sin(performance.now() * 0.016) * 2;
    const r = Math.round(8 + pulse);
    ctx.save();
    ctx.strokeStyle = '#ffaa22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - r, sy);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx - 2, sy - 2, 4, 4);
    ctx.restore();
  },

  createPartBreaker(defs: Record<string, PartDef>): PartBreaker {
    const parts: Record<string, PartState> = {};
    for (const key in defs) {
      parts[key] = {
        hp: defs[key].hp,
        maxHp: defs[key].hp,
        broken: false,
        label: defs[key].label || `${key} BREAK!`,
      };
    }
    return {
      parts,
      isBroken(key: string) {
        return parts[key] ? parts[key].broken : false;
      },
      damage(key: string, dmg: number, hitX: number, hitY: number) {
        const pt = parts[key];
        if (!pt || pt.broken) return false;
        pt.hp = Math.max(0, pt.hp - dmg);
        if (pt.hp <= 0) {
          pt.broken = true;
          Sound.bossSlam();
          Effects.triggerHitStop(9, 6);
          Effects.triggerImpactFrame(2);
          Effects.addShockwave(hitX, hitY, '#ffaa33', 90, 3);
          Effects.spawnHeavyImpact(hitX, hitY, 1, '#ffaa33');
          Effects.spawnFloatingText(hitX, hitY - 22, `部位破壊！ ${pt.label}`, '#ffbb33', 26);
          return true;
        }
        return false;
      },
    };
  },

  isBossStaggered(boss: BossEntity | null): boolean {
    if (!boss) return false;
    if (boss.state === 'STAGGER') return true;
    if (boss.a && boss.a.state === 'STAGGER') return true;
    return false;
  },

  getStaggerRatio(boss: BossEntity | null): number {
    if (!boss || !this.isBossStaggered(boss)) return 0;
    if (boss.getStaggerRatio) {
      const r = boss.getStaggerRatio();
      return Number.isFinite(r) ? Math.max(0, Math.min(1, r)) : 0;
    }
    return 1;
  },

  isFatalReady(boss: BossEntity | null): boolean {
    if (!boss || boss.isDead()) return false;
    if (boss.isFatalReady) return boss.isFatalReady();
    return this.isBossStaggered(boss) && !boss._fatalTaken;
  },

  getFatalPos(boss: BossEntity | null, player?: PlayerInterface): { x: number; y: number } {
    if (!boss) return { x: 480, y: Const.GROUND_Y - 30 };
    if (boss.getFatalPos) return boss.getFatalPos();
    if (boss.corePos && boss.corePos.y > Const.GROUND_Y - 125) return { x: boss.corePos.x, y: boss.corePos.y };
    if (boss.headPos && boss.headPos.y > Const.GROUND_Y - 125) return { x: boss.headPos.x, y: boss.headPos.y };
    if (boss.a) return { x: boss.a.x, y: Const.GROUND_Y - 45 };
    return { x: boss.getFocusX(player ? player.x : 480), y: Const.GROUND_Y - 32 };
  },

  applyPosture(boss: BossEntity | null, amount: number, player?: PlayerInterface) {
    if (!boss || boss.isDead() || amount <= 0) return;
    if (boss.addPosture) {
      boss.addPosture(amount);
      return;
    }
    if (this.isBossStaggered(boss) || boss.state === 'PHASE_CHANGE') return;
    if (boss._posture === undefined) boss._posture = 0;
    boss._maxPosture = boss._maxPosture || 120;
    boss._postureDelay = boss._postureDelayTarget ?? 150;
    boss._posture = Math.min(boss._maxPosture, boss._posture + amount);
    if (boss._posture >= boss._maxPosture) {
      boss._posture = 0;
      boss._fatalTaken = false;
      const px = player ? player.x : 480;
      const dir = px < boss.getFocusX(px) ? 1 : -1;
      if (boss.onParried) {
        boss.comboHitsLeft = 0;
        boss.comboLeft = 0;
        boss.onParried(dir);
      }
      const fp = this.getFatalPos(boss, player);
      Effects.triggerHitStop(8, 6);
      Effects.addShockwave(fp.x, fp.y, '#ffe055', 110, 3);
      Effects.spawnFloatingText(fp.x, fp.y - 38, 'STANCE BROKEN!! 致命チャンス！', '#ffe055', 26);
    }
  },

  updateGenericPosture(boss: BossEntity | null, dt: number) {
    if (!boss) return;
    if (boss.updatePosture) {
      boss.updatePosture(dt);
      return;
    }
    if (boss._posture === undefined) boss._posture = 0;
    boss._maxPosture = boss._maxPosture || 120;
    if (!this.isBossStaggered(boss)) {
      boss._fatalTaken = false;
      if ((boss._postureDelay ?? 0) > 0) boss._postureDelay = (boss._postureDelay ?? 0) - dt;
      else if (boss._posture > 0) boss._posture = Math.max(0, boss._posture - 0.16 * dt);
    }
  },

  onFatalStrike(boss: BossEntity | null, totalDmg: number) {
    if (!boss) return;
    boss._fatalTaken = true;
    boss._posture = 0;
    if (boss.onFatalHit) {
      boss.onFatalHit(totalDmg);
    } else {
      if (boss.state === 'STAGGER') boss.stateTimer = Math.max(boss.stateTimer ?? 0, 88);
      if (boss.a && boss.a.state === 'STAGGER') boss.a.timer = Math.max(boss.a.timer, 78);
    }
  },

  _yellowAttackCount: 0,

  resetYellowAttacks() {
    this._yellowAttackCount = 0;
  },

  recordYellowAttack(count = 1) {
    if (count > 0) this._yellowAttackCount += count;
  },

  getYellowAttacks(): number {
    return this._yellowAttackCount;
  },

  /**
   * Returns a cached offscreen tinted/flashed copy of a sprite canvas using source-atop
   * compositing so hit flashes & status tints avoid costly per-frame ctx.filter passes.
   */
  getTintedSprite(
    src: HTMLCanvasElement,
    key: string,
    overlayColor: string,
    overlayAlpha: number,
    baseAlpha = 1.0
  ): HTMLCanvasElement {
    let bucket = tintedSpriteCache.get(src);
    if (!bucket) {
      bucket = new Map<string, HTMLCanvasElement>();
      tintedSpriteCache.set(src, bucket);
    }
    const existing = bucket.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      g.globalAlpha = baseAlpha;
      g.drawImage(src, 0, 0);
      if (overlayAlpha > 0) {
        g.globalCompositeOperation = 'source-atop';
        g.globalAlpha = overlayAlpha;
        g.fillStyle = overlayColor;
        g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = 'source-over';
      }
      g.globalAlpha = 1;
    }
    bucket.set(key, c);
    return c;
  },

  /**
   * Renders a multi-part draw callback into a reusable offscreen layer matching the
   * active canvas transform/dimensions, tints non-transparent pixels with source-atop,
   * and blits the result back (preserving any active clip path on ctx).
   */
  drawFlashed(
    ctx: CanvasRenderingContext2D,
    overlayColor: string,
    overlayAlpha: number,
    drawFn: (c: CanvasRenderingContext2D) => void
  ) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    if (w <= 0 || h <= 0) return;

    if (!flashCanvas) {
      flashCanvas = document.createElement('canvas');
    }
    if (flashCanvas.width !== w || flashCanvas.height !== h) {
      flashCanvas.width = w;
      flashCanvas.height = h;
      flashCtx = flashCanvas.getContext('2d');
    }
    const g = flashCtx ?? (flashCtx = flashCanvas.getContext('2d'));
    if (!g) {
      drawFn(ctx);
      return;
    }

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);

    g.save();
    g.setTransform(ctx.getTransform());
    g.imageSmoothingEnabled = ctx.imageSmoothingEnabled;
    g.globalAlpha = ctx.globalAlpha;
    drawFn(g);
    g.restore();

    if (overlayAlpha > 0) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = overlayAlpha;
      g.fillStyle = overlayColor;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(flashCanvas, 0, 0);
    ctx.restore();
  },
};

const tintedSpriteCache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();
let flashCanvas: HTMLCanvasElement | null = null;
let flashCtx: CanvasRenderingContext2D | null = null;

