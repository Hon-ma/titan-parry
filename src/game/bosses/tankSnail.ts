import { Const } from '../constants';
import { Effects } from '../effects';
import { Sound } from '../sound';
import { BossEntity, HitTarget, PlayerInterface, WireTarget } from '../types';
import { BossUtil } from './baseBoss';
import antennaUrl from '../../assets/tank_snail/antenna.png';
import bodyUrl from '../../assets/tank_snail/body.png';
import cannonUrl from '../../assets/tank_snail/cannon.png';
import stalkBackUrl from '../../assets/tank_snail/stalk_back.png';
import stalkFrontUrl from '../../assets/tank_snail/stalk_front.png';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface ExhaustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  maxSize: number;
  life: number;
  maxLife: number;
  tinted: boolean;
  seed: number;
}

interface SlimeDrop {
  x: number;
  y: number;
  vy: number;
  len: number;
}

interface SlimeTrailNode {
  x: number;
  w: number;
  life: number;
  maxLife: number;
  hasGlint: boolean;
}

interface PartAsset {
  img: HTMLImageElement;
  canvas: HTMLCanvasElement | null;
  ready: boolean;
}

interface TankSnailParts {
  body: PartAsset;
  cannon: PartAsset;
  stalkBack: PartAsset;
  stalkFront: PartAsset;
  antenna: PartAsset;
}

// Source trimmed PNG coordinate system (1245 x 632) derived from image_7df10570_97464f16.png
const SRC = {
  w: 1245,
  h: 632,
  centerX: 622,
  groundY: 626,
  scale: 0.24, // 1245x632 -> ~299x152 logical px on 480x270 canvas

  // Cannon layer (cropped x=680..1110, y=55..232)
  cannon: { ox: 680, oy: 55, w: 430, h: 177, pivotX: 692, pivotY: 188, muzzleX: 1049, muzzleY: 110 },
  // Antenna layer (cropped x=336..376, y=0..58)
  antenna: { ox: 336, oy: 0, w: 40, h: 58, pivotX: 360, pivotY: 52, tipX: 346, tipY: 6 },
  // Back upper eye stalk (cropped x=1060..1180, y=330..490)
  stalkBack: { ox: 1060, oy: 330, w: 120, h: 160, pivotX: 1084, pivotY: 480, orbX: 1144, orbY: 366 },
  // Front upper eye stalk (cropped x=1090..1245, y=330..490)
  stalkFront: { ox: 1090, oy: 330, w: 155, h: 160, pivotX: 1116, pivotY: 480, orbX: 1215, orbY: 385 },

  // Dynamic exhaust pipe mouths (source coords)
  pipeNear: { x: 118, y: 248 },
  pipeFar: { x: 168, y: 196 },

  // Static cyan glowing vents/slits on body (source coords)
  turretVents: { x: 332, y: 197 },
  cupolaSlit: { x: 469, y: 87 },
  driverSlit: { x: 674, y: 297 },

  // Crawl foot slice zone (only animated when actually moving)
  footSliceStartY: 556,
  footSliceCount: 8,
} as const;

const BARREL_AXIS_ANGLE = Math.atan2(
  SRC.cannon.muzzleY - SRC.cannon.pivotY,
  SRC.cannon.muzzleX - SRC.cannon.pivotX
);

const PAL = {
  slimeDark: '#125950',
  slimeLight: '#38c7aa',
  slimeSpec: '#d2fff3',
  glowMid: '#42f2b8',
  glowCore: '#e2fff6',
};

let parts: TankSnailParts | null = null;

/** Pre-bake a crisp alpha-sharpened offscreen canvas from a high-res PNG layer. */
function buildSharpLayerCanvas(img: HTMLImageElement, targetW: number, targetH: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(targetW));
  c.height = Math.max(1, Math.round(targetH));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, c.width, c.height);

  // Gently crisp semi-transparent outline halo while preserving rich anti-aliased interior detail
  const imgData = ctx.getImageData(0, 0, c.width, c.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 55) {
      d[i + 3] = 0;
    } else if (a > 195) {
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return c;
}

function loadPartAsset(url: string, targetW: number, targetH: number): PartAsset {
  const img = new Image();
  const asset: PartAsset = {
    img,
    canvas: null,
    ready: false,
  };
  const finalize = () => {
    if (asset.ready || img.naturalWidth === 0) return;
    try {
      asset.canvas = buildSharpLayerCanvas(img, targetW, targetH);
    } catch {
      asset.canvas = null;
    }
    asset.ready = true;
  };
  img.onload = finalize;
  img.onerror = (err) => {
    console.error('[TankSnail] Failed to load sprite part:', url, err);
  };
  img.src = url;
  if (img.complete && img.naturalWidth > 0) {
    finalize();
  }
  return asset;
}

function ensureParts(): TankSnailParts | null {
  if (typeof Image === 'undefined') return null;
  if (!parts) {
    const s = SRC.scale;
    // Pre-bake at 2x supersampled pixel dimensions so slight rotation/scaling stays razor sharp
    const bakeScale = s * 2;
    parts = {
      body: loadPartAsset(bodyUrl, SRC.w * bakeScale, SRC.h * bakeScale),
      cannon: loadPartAsset(cannonUrl, SRC.cannon.w * bakeScale, SRC.cannon.h * bakeScale),
      stalkBack: loadPartAsset(
        stalkBackUrl,
        SRC.stalkBack.w * bakeScale,
        SRC.stalkBack.h * bakeScale
      ),
      stalkFront: loadPartAsset(
        stalkFrontUrl,
        SRC.stalkFront.w * bakeScale,
        SRC.stalkFront.h * bakeScale
      ),
      antenna: loadPartAsset(
        antennaUrl,
        SRC.antenna.w * bakeScale,
        SRC.antenna.h * bakeScale
      ),
    };
  }
  return parts;
}

// Eagerly begin loading local PNG sprites as soon as module initializes in browser
ensureParts();

/** Crisp cel-shaded multi-lobe stepped pixel-art smoke puffs. */
function drawPixelSmoke(ctx: CanvasRenderingContext2D, p: ExhaustPuff) {
  const t = p.life / p.maxLife;
  const alpha = (1 - Math.pow(t, 1.6)) * (p.tinted ? 0.78 : 0.88);
  const sz = Math.max(4, Math.round(p.size / 2) * 2);
  const x = Math.round(p.x);
  const y = Math.round(p.y);

  const rimCol = p.tinted ? '#0f3630' : '#14171d';
  const darkCol = p.tinted ? '#175e50' : '#252a34';
  const midCol = p.tinted ? '#2eb38f' : '#3d4452';
  const hiCol = p.tinted ? '#7ef0ce' : '#657082';

  const drawLobe = (cx: number, cy: number, s: number) => {
    const h = Math.floor(s / 2);
    ctx.fillStyle = rimCol;
    ctx.fillRect(cx - h + 2, cy - h, Math.max(2, s - 4), s);
    ctx.fillRect(cx - h, cy - h + 2, s, Math.max(2, s - 4));
    ctx.fillStyle = darkCol;
    ctx.fillRect(cx - h + 2, cy - h + 1, Math.max(2, s - 4), Math.max(2, s - 2));
    ctx.fillRect(cx - h + 1, cy - h + 2, Math.max(2, s - 2), Math.max(2, s - 4));
    if (s >= 6) {
      ctx.fillStyle = midCol;
      ctx.fillRect(cx - h + 2, cy - h + 1, Math.max(2, s - 5), Math.max(2, s - 4));
      ctx.fillStyle = hiCol;
      ctx.fillRect(
        cx - h + 2,
        cy - h + 1,
        Math.max(2, Math.floor(s * 0.42)),
        Math.max(1, Math.floor(s * 0.24))
      );
    }
  };

  ctx.save();
  ctx.globalAlpha = alpha;
  const dir = p.seed > 5 ? 1 : -1;
  drawLobe(x, y, sz);
  if (sz >= 8) {
    drawLobe(x + dir * Math.round(sz * 0.42), y + Math.round(sz * 0.14), Math.round(sz * 0.72));
    drawLobe(x - dir * Math.round(sz * 0.34), y - Math.round(sz * 0.18), Math.round(sz * 0.64));
  }
  ctx.restore();
}

function drawGlowDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  color = 'rgba(66, 242, 184,'
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gx = Math.round(x);
  const gy = Math.round(y);
  const d = Math.max(2, Math.round(r * 2));
  const h = Math.floor(d / 2);
  ctx.fillStyle = `${color} ${alpha.toFixed(2)})`;
  ctx.fillRect(gx - h, gy - h + 1, d, Math.max(1, d - 2));
  ctx.fillRect(gx - h + 1, gy - h, Math.max(1, d - 2), d);
  ctx.fillStyle = `rgba(210, 255, 243, ${(alpha * 0.65).toFixed(2)})`;
  ctx.fillRect(gx - Math.max(1, Math.floor(h * 0.45)), gy - Math.max(1, Math.floor(h * 0.45)), Math.max(2, Math.floor(d * 0.45)), Math.max(2, Math.floor(d * 0.45)));
  ctx.restore();
}

export const TankSnailBoss: BossEntity & {
  x: number;
  y: number;
  vx: number;
  facing: number;
  breathPhase: number;
  treadPhase: number;
  bodyBounce: number;
  bodyPitch: number;
  cannonAngle: number;
  cannonSpringVel: number;
  cannonRecoil: number;
  cannonRecoilVel: number;
  antennaAngle: number;
  antennaVel: number;
  crawlSpeed: number;
  stalkLookAngle: number;
  stalkWavePhase: number;
  slimeWavePhase: number;
  glowBoost: number;
  moveMode: 'PAUSE' | 'ADVANCE' | 'RETREAT';
  modeTimer: number;
  turnCooldown: number;
  puffTimer: number;
  dropTimer: number;
  trailTimer: number;
  hitFlash: number;
  posture: number;
  maxPosture: number;
  exhaustPuffs: ExhaustPuff[];
  slimeDrops: SlimeDrop[];
  slimeTrail: SlimeTrailNode[];
  initSprites(): void;
  updateVisuals(dt: number): void;
} = {
  id: 'gar_scheltzer',
  name: '重殻の砲戦蝸牛 ガル・シェルツァー',
  subName: 'IRONCLAD TANK SNAIL',
  stageTheme: 'urban_ruins',
  phase2Label: '第2形態：全開砲塔・総力戦',
  desc: '水没した廃都の底を這い回る、赤錆の鉄甲戦車を背負う巨大蝸牛。蒼緑に発光する触角と主砲を備えた重装甲殻で泥濘を進む（現在は造形・歩行モーションの先行公開中）。',
  color: '#3ee8a8',
  p2Color: '#ffaa44',

  maxHp: 8800,
  hp: 8800,
  delayedHp: 8800,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  corePos: { x: 654, y: 154, r: 36 },
  headPos: { x: 578, y: 218, r: 28 },

  x: 690,
  y: 238,
  vx: 0,
  facing: -1,
  treadPhase: 0,
  bodyBounce: 0,
  bodyPitch: 0,
  cannonAngle: 0,
  cannonSpringVel: 0,
  cannonRecoil: 0,
  cannonRecoilVel: 0,
  antennaAngle: 0,
  antennaVel: 0,
  crawlSpeed: 0,
  stalkLookAngle: 0,
  stalkWavePhase: 0,
  slimeWavePhase: 0,
  glowBoost: 0,
  moveMode: 'PAUSE',
  modeTimer: 55,
  turnCooldown: 0,
  puffTimer: 0,
  dropTimer: 0,
  trailTimer: 0,
  hitFlash: 0,
  posture: 0,
  maxPosture: 185,
  exhaustPuffs: [],
  slimeDrops: [],
  slimeTrail: [],

  initSprites() {
    ensureParts();
  },

  reset() {
    this.initSprites();
    this.x = 690;
    this.y = GY();
    this.vx = 0;
    this.facing = -1;
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.breathPhase = 0;
    this.treadPhase = 0;
    this.bodyBounce = 0;
    this.bodyPitch = 0;
    this.cannonAngle = 0;
    this.cannonSpringVel = 0;
    this.cannonRecoil = 0;
    this.cannonRecoilVel = 0;
    this.antennaAngle = 0;
    this.antennaVel = 0;
    this.crawlSpeed = 0;
    this.stalkLookAngle = 0;
    this.stalkWavePhase = 0;
    this.slimeWavePhase = 0;
    this.glowBoost = 0;
    this.moveMode = 'PAUSE';
    this.modeTimer = 48;
    this.turnCooldown = 0;
    this.puffTimer = 0;
    this.dropTimer = 0;
    this.trailTimer = 0;
    this.hitFlash = 0;
    this.posture = 0;
    this.exhaustPuffs = [];
    this.slimeDrops = [];
    this.slimeTrail = [];
    this.corePos = { x: this.x - this.facing * 36, y: GY() - 84, r: 36 };
    this.headPos = { x: this.x + this.facing * 112, y: GY() - 20, r: 28 };
  },

  updateMovie() {
    return true;
  },

  isDead() {
    return this.state === 'DEAD';
  },

  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 60;
  },

  getFocusX() {
    return this.x;
  },

  getHudInfo() {
    return {
      name: this.name,
      subName: this.subName,
      hp: this.hp,
      delayedHp: this.delayedHp,
      maxHp: this.maxHp,
      phase: this.phase,
      p2Title: this.phase === 2 ? `【${this.phase2Label}】` : '',
      posture: this.posture,
      maxPosture: this.maxPosture,
    };
  },

  getWireTargets(): WireTarget[] {
    return [{ x: this.x - this.facing * 36, y: GY() - 128, type: 'BOSS' }];
  },

  getHitTargets(): HitTarget[] {
    return [
      { id: 'HEAD', x: this.headPos!.x, y: this.headPos!.y, r: 28, mult: 1.0, crit: true },
      { id: 'SHELL', x: this.x - this.facing * 36, y: GY() - 84, r: 64, mult: 0.4, crit: false },
    ];
  },

  onHit(dmg, hitX, hitY) {
    if (this.state === 'DEAD') return;
    this.hitFlash = 4;
    this.antennaVel += 0.14;
    this.cannonSpringVel += 0.015;
    this.glowBoost = Math.max(this.glowBoost, 0.35);
    Effects.spawnParticles(hitX, hitY, '#3ee8a8', 4, 2.2, 1.4);
    Effects.spawnFloatingText(hitX, hitY - 14, `${dmg}`, '#a8f6db', 15);
    Sound.hit(false);
  },

  updateVisuals(dt: number) {
    this.breathPhase += 0.036 * dt;
    this.stalkWavePhase += 0.048 * dt;
    this.slimeWavePhase += 0.056 * dt;
    if (this.glowBoost > 0) this.glowBoost = Math.max(0, this.glowBoost - 0.02 * dt);

    for (let i = this.exhaustPuffs.length - 1; i >= 0; i--) {
      const p = this.exhaustPuffs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.97, dt);
      p.size = lerp(p.size, p.maxSize, 0.05 * dt);
      p.life += dt;
      if (p.life >= p.maxLife) this.exhaustPuffs.splice(i, 1);
    }

    for (let i = this.slimeDrops.length - 1; i >= 0; i--) {
      const d = this.slimeDrops[i];
      d.vy += 0.28 * dt;
      d.y += d.vy * dt;
      if (d.y >= GY()) {
        Effects.spawnParticles(d.x, GY() - 2, '#3ee8a8', 2, 1.2, 0.9, 0.05);
        this.slimeDrops.splice(i, 1);
      }
    }

    for (let i = this.slimeTrail.length - 1; i >= 0; i--) {
      const tr = this.slimeTrail[i];
      tr.life += dt;
      if (tr.life >= tr.maxLife) this.slimeTrail.splice(i, 1);
    }
  },

  update(dt: number, player: PlayerInterface) {
    this.initSprites();
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.turnCooldown > 0) this.turnCooldown = Math.max(0, this.turnCooldown - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5 * dt);

    const dx = player.x - this.x;
    const absDx = Math.abs(dx);
    const gy = GY();

    if (this.turnCooldown <= 0 && absDx > 105) {
      const desiredDir = dx >= 0 ? 1 : -1;
      if (desiredDir !== this.facing) {
        this.facing = desiredDir;
        this.turnCooldown = 72;
        this.cannonSpringVel += 0.025;
        this.antennaVel -= 0.16;
      }
    }

    this.modeTimer -= dt;
    if (this.modeTimer <= 0) {
      if (absDx > 250) {
        this.moveMode = 'ADVANCE';
        this.modeTimer = 85 + Math.random() * 55;
      } else if (absDx < 120) {
        this.moveMode = 'RETREAT';
        this.modeTimer = 50 + Math.random() * 35;
      } else if (this.moveMode === 'PAUSE') {
        this.moveMode = Math.random() < 0.72 ? 'ADVANCE' : 'RETREAT';
        this.modeTimer = 60 + Math.random() * 50;
      } else {
        this.moveMode = 'PAUSE';
        this.modeTimer = 55 + Math.random() * 45;
      }
    }

    let targetVx = 0;
    if (this.moveMode === 'ADVANCE' && absDx > 142) {
      targetVx = this.facing * 1.1;
    } else if (this.moveMode === 'RETREAT') {
      targetVx = -this.facing * 0.68;
    }
    const prevVx = this.vx;
    this.vx = lerp(this.vx, targetVx, Math.min(1, 0.08 * dt));
    const prevX = this.x;
    this.x = clamp(this.x + this.vx * dt, 175, WW() - 175);
    const movedDx = this.x - prevX;
    const isMoving = Math.abs(movedDx) > 0.05;
    this.state = isMoving ? 'MOVE' : 'IDLE';

    // Crawling muscular foot wave strictly driven by real movement (freezes cleanly when idle)
    const speedRatio = clamp(Math.abs(this.vx) / 1.1, 0, 1);
    this.crawlSpeed = lerp(this.crawlSpeed, isMoving ? speedRatio : 0, Math.min(1, 0.14 * dt));
    this.treadPhase += movedDx * this.facing * 0.18;

    // Weighty slow rocking & breathing squash
    const targetBounce = isMoving
      ? Math.sin(this.slimeWavePhase * 0.9) * 1.5 * speedRatio
      : Math.sin(this.breathPhase) * 0.7;
    this.bodyBounce = lerp(this.bodyBounce, targetBounce, Math.min(1, 0.22 * dt));

    const targetPitch =
      -this.vx * this.facing * 0.012 +
      (isMoving
        ? Math.cos(this.slimeWavePhase * 0.45) * 0.012
        : Math.sin(this.breathPhase * 0.7) * 0.004);
    const prevPitch = this.bodyPitch;
    this.bodyPitch = lerp(this.bodyPitch, targetPitch, Math.min(1, 0.12 * dt));

    // Main cannon independent suspension & attack recoil spring (0 = resting natural PNG pose)
    const pitchImpulse = (this.bodyPitch - prevPitch) * 0.85;
    const restCannon =
      (isMoving
        ? Math.sin(this.slimeWavePhase * 0.9 - 0.8) * 0.022 * speedRatio
        : Math.sin(this.breathPhase * 0.8) * 0.007);
    const springForce =
      (restCannon - this.cannonAngle) * 0.08 - this.cannonSpringVel * 0.24 - pitchImpulse;
    this.cannonSpringVel += springForce * dt;
    this.cannonAngle = clamp(this.cannonAngle + this.cannonSpringVel * dt, -0.14, 0.12);

    this.cannonRecoilVel += (-this.cannonRecoil * 0.16 - this.cannonRecoilVel * 0.28) * dt;
    this.cannonRecoil = clamp(this.cannonRecoil + this.cannonRecoilVel * dt, 0, 12);

    // Whip antenna spring sway with acceleration & wind
    const accelKick = (this.vx - prevVx) * this.facing * -0.55;
    const antRest = Math.sin(this.breathPhase * 1.4) * 0.045;
    this.antennaVel += ((antRest - this.antennaAngle) * 0.11 - this.antennaVel * 0.18 + accelKick) * dt;
    this.antennaAngle = clamp(this.antennaAngle + this.antennaVel * dt, -0.45, 0.45);

    // Subtle directional lean of the upper eyeless glowing eye stalks
    const s = SRC.scale;
    const eyeBaseX = this.x + this.facing * (SRC.stalkFront.pivotX - SRC.centerX) * s;
    const eyeBaseY = gy + (SRC.stalkFront.pivotY - SRC.groundY) * s;
    const targetLookDy = player.y - 16 - eyeBaseY;
    const targetLookDx = Math.max(54, Math.abs(player.x - eyeBaseX));
    const targetStalkAngle = clamp(Math.atan2(targetLookDy, targetLookDx) * 0.18, -0.14, 0.12);
    this.stalkLookAngle = lerp(this.stalkLookAngle, targetStalkAngle, Math.min(1, 0.08 * dt));

    // Exhaust smoke puffs spawned cleanly from the EXACT two exhaust pipe mouths (not baked in!)
    this.puffTimer += dt;
    const puffInterval = isMoving ? 10 : 22;
    if (this.puffTimer >= puffInterval) {
      this.puffTimer = 0;
      const rearDir = -this.facing;
      const pSrc = Math.random() < 0.55 ? SRC.pipeNear : SRC.pipeFar;
      const ox = this.facing * (pSrc.x - SRC.centerX) * s;
      const oy = (pSrc.y - SRC.groundY) * s;
      this.exhaustPuffs.push({
        x: this.x + ox,
        y: gy + oy + this.bodyBounce,
        vx: rearDir * (0.45 + Math.random() * 0.28) - this.vx * 0.2,
        vy: -(0.7 + Math.random() * 0.42),
        size: isMoving ? 9 : 6,
        maxSize: isMoving ? 20 + Math.random() * 6 : 13 + Math.random() * 4,
        life: 0,
        maxLife: isMoving ? 54 + Math.random() * 20 : 44 + Math.random() * 18,
        tinted: Math.random() < 0.42,
        seed: Math.random() * 10,
      });
    }

    // Restrained emerald slime drops falling from front fender & rear skirt rims
    this.dropTimer += dt;
    if (this.dropTimer >= (isMoving ? 34 : 58)) {
      this.dropTimer = 0;
      const isFront = Math.random() < 0.65;
      this.slimeDrops.push({
        x: this.x + this.facing * (isFront ? 22 + Math.random() * 8 : -(104 + Math.random() * 8)),
        y: gy + (isFront ? -40 : -28) + this.bodyBounce,
        vy: 0.18,
        len: 4 + Math.random() * 2,
      });
    }

    // Wet glistening slime trail spawned right at the sharp rear tail tip
    this.trailTimer += dt;
    if (isMoving && this.trailTimer >= 6) {
      this.trailTimer = 0;
      this.slimeTrail.push({
        x: this.x - this.facing * (142 + Math.random() * 8),
        w: 14 + Math.random() * 10,
        life: 0,
        maxLife: 165,
        hasGlint: Math.random() < 0.55,
      });
    }

    this.corePos!.x = this.x - this.facing * 36;
    this.corePos!.y = gy - 84 + this.bodyBounce;
    this.headPos!.x = this.x + this.facing * 112;
    this.headPos!.y = gy - 20 + this.bodyBounce * 0.15;

    this.updateVisuals(dt);
  },

  draw(ctx: CanvasRenderingContext2D) {
    const p = ensureParts();
    const gy = GY();
    const dir = this.facing;
    const bounce = this.bodyBounce;
    const pitch = this.bodyPitch;
    const s = SRC.scale;

    const toLocalX = (srcX: number) => (srcX - SRC.centerX) * s;
    const toLocalY = (srcY: number) => (srcY - SRC.groundY) * s;

    // 1. Fading wet slime trail on road behind tail
    for (const tr of this.slimeTrail) {
      const a = clamp(1 - tr.life / tr.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.72;
      ctx.fillStyle = PAL.slimeDark;
      ctx.fillRect(Math.round(tr.x - tr.w / 2), gy - 2, Math.round(tr.w), 3);
      ctx.fillStyle = PAL.slimeLight;
      ctx.fillRect(Math.round(tr.x - tr.w * 0.35), gy - 2, Math.round(tr.w * 0.7), 1);
      if (tr.hasGlint) {
        ctx.fillStyle = PAL.slimeSpec;
        ctx.fillRect(Math.round(tr.x - 1), gy - 2, 3, 1);
      }
      ctx.restore();
    }

    // 2. Grounded contact shadow spanning full sharp tail tip to throat arch
    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 16, 0.56)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -148 : -94)), gy - 2, 242, 4);
    ctx.fillStyle = 'rgba(18, 92, 76, 0.28)';
    ctx.fillRect(Math.round(this.x + (dir === 1 ? -136 : -84)), gy - 1, 220, 2);
    ctx.restore();

    // 3. Billowy pixel-art exhaust smoke clouds spawned from the two exhaust pipe mouths
    for (const puff of this.exhaustPuffs) {
      drawPixelSmoke(ctx, puff);
    }

    if (!p || !p.body.ready) {
      return;
    }

    const bodySrc = p.body.canvas ?? p.body.img;
    const bodySrcW = bodySrc.width;
    const bodySrcH = bodySrc.height;
    const dstW = SRC.w * s;
    const dstH = SRC.h * s;
    const dstX0 = toLocalX(0);
    const dstY0 = toLocalY(0);

    // Body local transform: +X is forward, y=0 is GROUND
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(gy));
    ctx.scale(dir, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const hitBright = this.hitFlash > 0 ? 'brightness(1.42)' : 'none';
    const breathScaleY = 1 + (bounce / 150) * -0.45;
    const breathScaleX = 1 + (bounce / 150) * 0.22;
    const glowPulse = 0.2 + Math.sin(this.breathPhase * 1.65) * 0.08 + this.glowBoost;

    // Animated group pivot grounded firmly at sole center so bottom edge never detaches from road
    ctx.save();
    ctx.scale(breathScaleX, breathScaleY);

    // --- 4. BASE BODY: split into steady upper body + moving-only slice-rippled foot sole ---
    const splitRatio = SRC.footSliceStartY / SRC.h;
    const upperSrcH = Math.round(bodySrcH * splitRatio);
    const upperDstH = dstH * splitRatio;

    // Upper body rocks subtly with weight/pitch
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(pitch);
    ctx.translate(0, 14);
    if (hitBright !== 'none') ctx.filter = hitBright;

    // 4a. Radio Whip Antenna (springy physics pivot behind cupola)
    if (p.antenna.ready) {
      const antSrc = p.antenna.canvas ?? p.antenna.img;
      const apx = toLocalX(SRC.antenna.pivotX);
      const apy = toLocalY(SRC.antenna.pivotY);
      ctx.save();
      ctx.translate(apx, apy);
      ctx.rotate(this.antennaAngle);
      ctx.drawImage(
        antSrc,
        (SRC.antenna.ox - SRC.antenna.pivotX) * s,
        (SRC.antenna.oy - SRC.antenna.pivotY) * s,
        SRC.antenna.w * s,
        SRC.antenna.h * s
      );
      if (hitBright !== 'none') ctx.filter = 'none';
      drawGlowDot(
        ctx,
        (SRC.antenna.tipX - SRC.antenna.pivotX) * s,
        (SRC.antenna.tipY - SRC.antenna.pivotY) * s,
        3.2,
        0.24 + glowPulse * 0.55
      );
      ctx.restore();
    }

    // 4b. Back Upper Eye-Stalk (independent sway + subtle look tracking + glowing orb)
    if (p.stalkBack.ready) {
      const sbSrc = p.stalkBack.canvas ?? p.stalkBack.img;
      const wave = Math.sin(this.stalkWavePhase * 0.72 + 1.4) * 0.045;
      const spx = toLocalX(SRC.stalkBack.pivotX);
      const spy = toLocalY(SRC.stalkBack.pivotY);
      ctx.save();
      if (hitBright !== 'none') ctx.filter = hitBright;
      ctx.translate(spx, spy);
      ctx.rotate(this.stalkLookAngle * 0.45 + wave);
      ctx.drawImage(
        sbSrc,
        (SRC.stalkBack.ox - SRC.stalkBack.pivotX) * s,
        (SRC.stalkBack.oy - SRC.stalkBack.pivotY) * s,
        SRC.stalkBack.w * s,
        SRC.stalkBack.h * s
      );
      if (hitBright !== 'none') ctx.filter = 'none';
      drawGlowDot(
        ctx,
        (SRC.stalkBack.orbX - SRC.stalkBack.pivotX) * s,
        (SRC.stalkBack.orbY - SRC.stalkBack.pivotY) * s,
        6.5,
        glowPulse * 0.78
      );
      ctx.restore();
    }

    // 4c. Main Cannon (independent aim angle & barrel-axis recoil kickback!)
    if (p.cannon.ready) {
      const cSrc = p.cannon.canvas ?? p.cannon.img;
      const cpx = toLocalX(SRC.cannon.pivotX);
      const cpy = toLocalY(SRC.cannon.pivotY);
      const recX = -Math.cos(BARREL_AXIS_ANGLE) * this.cannonRecoil;
      const recY = -Math.sin(BARREL_AXIS_ANGLE) * this.cannonRecoil;
      ctx.save();
      if (hitBright !== 'none') ctx.filter = hitBright;
      ctx.translate(cpx + recX, cpy + recY);
      ctx.rotate(this.cannonAngle);
      ctx.drawImage(
        cSrc,
        (SRC.cannon.ox - SRC.cannon.pivotX) * s,
        (SRC.cannon.oy - SRC.cannon.pivotY) * s,
        SRC.cannon.w * s,
        SRC.cannon.h * s
      );
      if (hitBright !== 'none') ctx.filter = 'none';
      // Dynamic glow pulse on the two muzzle-brake cyan ports
      drawGlowDot(
        ctx,
        (SRC.cannon.muzzleX - SRC.cannon.pivotX) * s - 2,
        (SRC.cannon.muzzleY - SRC.cannon.pivotY) * s,
        4.6,
        glowPulse * 0.7
      );
      drawGlowDot(
        ctx,
        (SRC.cannon.muzzleX - SRC.cannon.pivotX) * s + 5,
        (SRC.cannon.muzzleY - SRC.cannon.pivotY) * s - 1,
        4.2,
        glowPulse * 0.65
      );
      ctx.restore();
    }

    // 4d. Upper Main Body (exact PNG pixels — tank hull, turret, 5 wheels, exhaust pipes, snail back & head)
    if (hitBright !== 'none') ctx.filter = hitBright;
    ctx.drawImage(bodySrc, 0, 0, bodySrcW, upperSrcH, dstX0, dstY0, dstW, upperDstH);
    if (hitBright !== 'none') ctx.filter = 'none';

    // 4e. Front Upper Eye-Stalk (independent sway out of phase with back stalk + glowing orb)
    if (p.stalkFront.ready) {
      const sfSrc = p.stalkFront.canvas ?? p.stalkFront.img;
      const wave = Math.sin(this.stalkWavePhase * 0.72) * 0.045;
      const spx = toLocalX(SRC.stalkFront.pivotX);
      const spy = toLocalY(SRC.stalkFront.pivotY);
      ctx.save();
      if (hitBright !== 'none') ctx.filter = hitBright;
      ctx.translate(spx, spy);
      ctx.rotate(this.stalkLookAngle * 0.48 + wave);
      ctx.drawImage(
        sfSrc,
        (SRC.stalkFront.ox - SRC.stalkFront.pivotX) * s,
        (SRC.stalkFront.oy - SRC.stalkFront.pivotY) * s,
        SRC.stalkFront.w * s,
        SRC.stalkFront.h * s
      );
      if (hitBright !== 'none') ctx.filter = 'none';
      drawGlowDot(
        ctx,
        (SRC.stalkFront.orbX - SRC.stalkFront.pivotX) * s,
        (SRC.stalkFront.orbY - SRC.stalkFront.pivotY) * s,
        7.0,
        glowPulse * 0.88
      );
      ctx.restore();
    }

    // 4f. Dynamic breathing glow accents on tank cyan vents/slits
    drawGlowDot(ctx, toLocalX(SRC.turretVents.x), toLocalY(SRC.turretVents.y), 6.5, glowPulse * 0.42);
    drawGlowDot(ctx, toLocalX(SRC.cupolaSlit.x), toLocalY(SRC.cupolaSlit.y), 4.2, glowPulse * 0.55);
    drawGlowDot(ctx, toLocalX(SRC.driverSlit.x), toLocalY(SRC.driverSlit.y), 4.5, glowPulse * 0.52);

    ctx.restore(); // end upper pitch transform

    // 5. Lower Foot Sole Strip (smoothly frozen when idle; muscular horizontal crawl wave when moving!)
    if (hitBright !== 'none') ctx.filter = hitBright;
    if (this.crawlSpeed <= 0.08) {
      ctx.drawImage(
        bodySrc,
        0,
        upperSrcH,
        bodySrcW,
        bodySrcH - upperSrcH,
        dstX0,
        dstY0 + upperDstH,
        dstW,
        dstH - upperDstH
      );
    } else {
      const slices = SRC.footSliceCount;
      const sliceSrcH = (bodySrcH - upperSrcH) / slices;
      const sliceDstH = (dstH - upperDstH) / slices;
      for (let i = 0; i < slices; i++) {
        const sy = upperSrcH + i * sliceSrcH;
        const dy = dstY0 + upperDstH + i * sliceDstH;
        const phase = this.treadPhase * 1.4 - i * 0.65;
        const env = Math.sin(((i + 0.5) / slices) * Math.PI);
        const shiftX = Math.sin(phase) * 1.45 * this.crawlSpeed * env;
        // Slight overlap (+0.35px) prevents hairline gaps between slices
        ctx.drawImage(
          bodySrc,
          0,
          sy,
          bodySrcW,
          sliceSrcH,
          dstX0 + shiftX,
          dy,
          dstW,
          sliceDstH + 0.35
        );
      }
    }
    if (hitBright !== 'none') ctx.filter = 'none';

    ctx.restore(); // end breath scale
    ctx.restore(); // end body facing transform

    // 6. Falling emerald slime drops
    for (const d of this.slimeDrops) {
      ctx.fillStyle = PAL.slimeLight;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - d.len), 1, Math.round(d.len));
      ctx.fillStyle = PAL.slimeSpec;
      ctx.fillRect(Math.round(d.x), Math.round(d.y - 1), 1, 2);
    }
  },
};
