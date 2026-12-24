import { Const } from './constants';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface SlashArc {
  x: number;
  y: number;
  angle: number;
  radius: number;
  arcSpan: number;
  color: string;
  isHeavy: boolean;
  life: number;
  maxLife: number;
  style?: 'ARC' | 'CRESCENT';
  thickness?: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  lineWidth: number;
  alpha: number;
}

interface SparkLine {
  x: number;
  y: number;
  angle: number;
  len: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  wx: number;
  wy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  vy: number;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
}

export const Effects = {
  particles: [] as Particle[],
  slashes: [] as SlashArc[],
  shockwaves: [] as Shockwave[],
  sparkLines: [] as SparkLine[],
  floatingTexts: [] as FloatingText[],
  embers: [] as Ember[],
  hitStop: 0,
  slowMoTimer: 0,
  timeScale: 1.0,
  shakeMag: 0,
  flashAlpha: 0,
  flashColor: '#ffffff',
  impactFrames: 0,
  zoom: 1.0,
  targetZoom: 1.0,
  zoomTimer: 0,
  zoomAnchorY: 0.5,
  camX: 120,

  init() {
    this.embers = Array.from({ length: 65 }, () => ({
      x: Math.random() * Const.WORLD_W,
      y: Math.random() * Const.PH,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.18 - Math.random() * 0.4,
      alpha: 0.3 + Math.random() * 0.6,
    }));
  },

  clear() {
    this.particles.length = 0;
    this.slashes.length = 0;
    this.shockwaves.length = 0;
    this.sparkLines.length = 0;
    this.floatingTexts.length = 0;
    this.hitStop = 0;
    this.slowMoTimer = 0;
    this.timeScale = 1.0;
    this.shakeMag = 0;
    this.flashAlpha = 0;
    this.impactFrames = 0;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.zoomTimer = 0;
    this.zoomAnchorY = 0.5;
  },

  spawnParticles(x: number, y: number, color: string, count: number, speed = 3.2, size = 2, gravity = 0.1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.25 + Math.random() * 0.75) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 0.6,
        size: Math.max(1, Math.round(size * (0.6 + Math.random() * 0.7))),
        color,
        life: 0,
        maxLife: 16 + Math.random() * 20,
        gravity,
      });
    }
    if (this.particles.length > 220) {
      this.particles.splice(0, this.particles.length - 220);
    }
  },

  addSparkLine(x: number, y: number, angle: number, len: number, color = '#ffffff') {
    this.sparkLines.push({
      x,
      y,
      angle,
      len,
      color,
      life: 0,
      maxLife: 8 + Math.random() * 5,
    });
    if (this.sparkLines.length > 80) {
      this.sparkLines.splice(0, this.sparkLines.length - 80);
    }
  },

  spawnHeavyImpact(x: number, y: number, dir = 1, color = '#ffe066') {
    this.addShockwave(x, y, color, 74, 3);
    this.spawnParticles(x, y, color, 24, 5.4, 2.4, 0.12);
    this.spawnParticles(x, Const.GROUND_Y - 2, '#ccbb99', 14, 3.6, 2.2, 0.06);
    for (let i = 0; i < 8; i++) {
      const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 2.2;
      this.addSparkLine(x, y, ang, 24 + Math.random() * 26, i % 2 === 0 ? '#ffffff' : color);
    }
  },

  spawnFloatingText(wx: number, wy: number, text: string, color = '#fff', size = 22) {
    this.floatingTexts.push({ wx, wy, text, color, size, life: 0, maxLife: 44, vy: -0.65 });
    if (this.floatingTexts.length > 30) {
      this.floatingTexts.splice(0, this.floatingTexts.length - 30);
    }
  },

  addShockwave(x: number, y: number, color: string, maxRadius = 60, lineWidth = 2) {
    this.shockwaves.push({ x, y, r: 4, maxR: maxRadius, color, lineWidth, alpha: 1 });
    if (this.shockwaves.length > 24) {
      this.shockwaves.splice(0, this.shockwaves.length - 24);
    }
  },

  addSlash(
    x: number,
    y: number,
    angle: number,
    radius: number,
    arcSpan: number,
    color: string,
    isHeavy = false,
    style: 'ARC' | 'CRESCENT' = 'ARC',
    thickness?: number
  ) {
    this.slashes.push({
      x,
      y,
      angle,
      radius,
      arcSpan,
      color,
      isHeavy,
      life: 0,
      maxLife: isHeavy ? (style === 'CRESCENT' ? 16 : 14) : 9,
      style,
      thickness,
    });
    if (this.slashes.length > 24) {
      this.slashes.splice(0, this.slashes.length - 24);
    }
  },

  drawCrescentArc(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    radius: number,
    arcSpan: number,
    thickness: number,
    outlineCol: string,
    bodyCol: string,
    coreCol = '#ffffff'
  ) {
    const segs = 14;
    const startA = angle - arcSpan / 2;
    const drawBand = (thick: number, rShift: number, fill: string) => {
      if (thick <= 0.4) return;
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = startA + t * arcSpan;
        const env = Math.pow(Math.sin(t * Math.PI), 0.72);
        const rOut = radius + rShift + thick * 0.48 * env;
        const px = x + Math.cos(a) * rOut;
        const py = y + Math.sin(a) * rOut;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = segs; i >= 0; i--) {
        const t = i / segs;
        const a = startA + t * arcSpan;
        const env = Math.pow(Math.sin(t * Math.PI), 0.72);
        const rIn = Math.max(2, radius + rShift - thick * 0.52 * env);
        ctx.lineTo(x + Math.cos(a) * rIn, y + Math.sin(a) * rIn);
      }
      ctx.closePath();
      ctx.fill();
    };
    drawBand(thickness + 4, 0, outlineCol);
    drawBand(thickness, 0, bodyCol);
    drawBand(thickness * 0.38, thickness * 0.14, coreCol);
  },

  triggerHitStop(frames: number, shake = 2.5) {
    this.hitStop = Math.max(this.hitStop, frames);
    this.shakeMag = Math.max(this.shakeMag, shake);
  },

  triggerImpactFrame(frames = 2) {
    this.impactFrames = Math.max(this.impactFrames, frames);
  },

  triggerZoom(scale = 1.1, frames = 14) {
    this.targetZoom = Math.max(this.targetZoom, scale);
    this.zoomTimer = Math.max(this.zoomTimer, frames);
  },

  triggerSlowMo(frames: number, scale = 0.3) {
    this.slowMoTimer = Math.max(this.slowMoTimer, frames);
    this.timeScale = scale;
  },

  triggerFlash(alpha: number, color = '#ffffff') {
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
    this.flashColor = color;
  },

  updateZoom() {
    if (this.zoomTimer > 0) {
      this.zoomTimer--;
      if (this.zoomTimer <= 0) this.targetZoom = 1.0;
    } else {
      this.zoomAnchorY += (0.5 - this.zoomAnchorY) * 0.16;
    }
    this.zoom += (this.targetZoom - this.zoom) * 0.22;
    if (Math.abs(this.zoom - 1.0) < 0.002 && this.targetZoom === 1.0) {
      this.zoom = 1.0;
      this.zoomAnchorY = 0.5;
    }
  },

  updateAmbient() {
    const WW = Const.WORLD_W;
    const PH = Const.PH;
    for (const e of this.embers) {
      e.x += e.vx + Math.sin(performance.now() * 0.001 + e.y * 0.04) * 0.1;
      e.y += e.vy;
      if (e.y < -4) {
        e.y = PH + 4;
        e.x = Math.random() * WW;
      }
      if (e.x < -4) e.x = WW + 4;
      if (e.x > WW + 4) e.x = -4;
    }
  },

  update(dt: number) {
    this.shakeMag *= 0.86;
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - 0.025);
    this.updateZoom();

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life += dt;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life += dt;
      if (this.slashes[i].life >= this.slashes[i].maxLife) this.slashes.splice(i, 1);
    }
    for (let i = this.sparkLines.length - 1; i >= 0; i--) {
      this.sparkLines[i].life += dt;
      if (this.sparkLines[i].life >= this.sparkLines[i].maxLife) this.sparkLines.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += (sw.maxR - sw.r) * 0.22 * dt;
      sw.alpha -= 0.055 * dt;
      if (sw.alpha <= 0.02) this.shockwaves.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.wy += ft.vy * dt;
      ft.life += dt;
      if (ft.life >= ft.maxLife) this.floatingTexts.splice(i, 1);
    }
  },

  draw(ctx: CanvasRenderingContext2D) {
    for (const s of this.slashes) {
      const p = s.life / s.maxLife;
      ctx.save();
      if (s.style === 'CRESCENT') {
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(p, 1.35));
        const baseThick = s.thickness ?? (s.isHeavy ? 14 : 8);
        const curThick = Math.max(2, baseThick * (1 - p * 0.62));
        const radGrow = s.radius + p * (s.isHeavy ? 8 : 4);
        this.drawCrescentArc(ctx, Math.round(s.x), Math.round(s.y), s.angle, radGrow, s.arcSpan, curThick, '#160524', s.color, '#ffffff');
      } else {
        ctx.translate(Math.round(s.x), Math.round(s.y));
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = Math.max(1, Math.round((s.isHeavy ? 7 : 3.5) * (1 - p * 0.5)));
        ctx.beginPath();
        ctx.arc(0, 0, Math.round(s.radius), s.angle - s.arcSpan / 2, s.angle + s.arcSpan / 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = s.isHeavy ? 2 : 1;
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.sparkLines.length > 0) {
      ctx.save();
      for (const sl of this.sparkLines) {
        const p = sl.life / sl.maxLife;
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = p < 0.35 ? 2 : 1;
        const dist = p * sl.len * 0.6;
        const curLen = sl.len * (1 - p * 0.7);
        const ca = Math.cos(sl.angle);
        const sa = Math.sin(sl.angle);
        ctx.beginPath();
        ctx.moveTo(Math.round(sl.x + ca * dist), Math.round(sl.y + sa * dist));
        ctx.lineTo(Math.round(sl.x + ca * (dist + curLen)), Math.round(sl.y + sa * (dist + curLen)));
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.shockwaves.length > 0) {
      ctx.save();
      for (const sw of this.shockwaves) {
        ctx.globalAlpha = sw.alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = sw.lineWidth;
        ctx.beginPath();
        ctx.arc(Math.round(sw.x), Math.round(sw.y), Math.round(sw.r), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.particles.length > 0) {
      ctx.save();
      for (const p of this.particles) {
        ctx.globalAlpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      ctx.restore();
    }
  },

  drawFloatingTextsHD(dCtx: CanvasRenderingContext2D, scaleX: number, scaleY: number) {
    if (this.floatingTexts.length === 0) return;
    const cx = Math.round(this.camX);
    let lastSize = -1;
    dCtx.save();
    dCtx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const a = 1 - Math.pow(ft.life / ft.maxLife, 2);
      const sx = (ft.wx - cx) * scaleX;
      const sy = ft.wy * scaleY;
      dCtx.globalAlpha = a;
      if (ft.size !== lastSize) {
        lastSize = ft.size;
        dCtx.font = `bold ${ft.size}px sans-serif`;
      }
      dCtx.fillStyle = '#000';
      dCtx.fillText(ft.text, sx + 2, sy + 2);
      dCtx.fillStyle = ft.color;
      dCtx.fillText(ft.text, sx, sy);
    }
    dCtx.restore();
  },
};
