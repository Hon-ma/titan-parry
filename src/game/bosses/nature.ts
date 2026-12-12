import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, HitTarget, PlayerInterface } from '../types';
import { BossUtil } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const pointToSeg = BossUtil.pointToSeg;

let sprMain: HTMLCanvasElement | null = null;
let sprGreen: HTMLCanvasElement | null = null;
let sprBlue: HTMLCanvasElement | null = null;

function ensureSprites() {
  if (sprMain) return;
  const makeTreeBody = (w: number, h: number, shades: number[][], glow: number[]) =>
    PixelArt.buildPart(
      w,
      h,
      (x, y) => {
        const cx = x - w / 2;
        if (y < h * 0.28 && Math.abs(cx) > w * 0.16 && Math.abs(cx) < w * 0.44) {
          if (Math.abs(y - (h * 0.28 - (Math.abs(cx) - w * 0.16) * 0.9)) < 6) return { shade: 0.72 };
        }
        const hw = w * 0.34 - Math.abs(y - h * 0.55) * 0.12;
        if (y >= h * 0.2 && y <= h * 0.94 && Math.abs(cx) <= hw) {
          const d = Math.hypot(cx, y - h * 0.52);
          if (d < w * 0.14) return { type: 'GLOW', bright: d < w * 0.06 };
          if (Math.abs(cx) % 9 < 2) return { shade: 0.22 };
          return { shade: 0.85 - Math.abs(cx) / (w * 0.55) - y / (h * 2.2) };
        }
        return null;
      },
      { shades, glowCol: glow, brightCol: [230, 255, 240] }
    );

  sprMain = makeTreeBody(
    120,
    168,
    [
      [18, 34, 24],
      [32, 62, 42],
      [54, 98, 66],
      [88, 146, 102],
    ],
    [60, 255, 160]
  );
  sprGreen = makeTreeBody(
    86,
    126,
    [
      [18, 38, 22],
      [32, 72, 38],
      [56, 118, 64],
      [96, 172, 102],
    ],
    [90, 255, 120]
  );
  sprBlue = makeTreeBody(
    80,
    118,
    [
      [18, 28, 48],
      [32, 54, 92],
      [54, 94, 148],
      [94, 152, 214],
    ],
    [90, 215, 255]
  );
}

interface EntityA {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  state: string;
  timer: number;
  pat: string;
  armX: number;
  armY: number;
  hitFlash: number;
  isParryable: boolean;
  isUnblockable: boolean;
  hitDone: boolean;
}

interface EntityB {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  state: string;
  timer: number;
  pat: string;
  hitFlash: number;
  isParryable: boolean;
  isUnblockable: boolean;
  hitDone: boolean;
  active: boolean;
}

export const NatureBoss: BossEntity & {
  a: EntityA;
  b: EntityB;
  thorns: Array<{ x: number; timer: number; active: boolean }>;
  orbs: Array<{ x: number; y: number; vx: number; vy: number; reflected: boolean; life: number }>;
  beams: Array<{ x: number; timer: number }>;
  splitTimer: number;
  updateEntityA(dt: number, player: PlayerInterface): void;
  updateEntityB(dt: number, player: PlayerInterface): void;
} = {
  id: 'nature',
  name: '自然魔導生命体 エルダ・コア',
  subName: 'NATURE ARCANA',
  phase2Label: '第2形態：二体自己分裂',
  desc: '樹霊と魔導結晶の複合体。第2形態で近接の翠本体と浮遊する蒼魔導体の2体に自己分裂し連携攻撃を仕掛ける！',
  color: '#44ee77',
  p2Color: '#55ddff',

  hp: 4000,
  delayedHp: 4000,
  maxHp: 4000,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  a: {
    x: 660,
    y: 238,
    vx: 0,
    vy: 0,
    facing: -1,
    state: 'IDLE',
    timer: 0,
    pat: '',
    armX: 580,
    armY: 180,
    hitFlash: 0,
    isParryable: false,
    isUnblockable: false,
    hitDone: false,
  },
  b: {
    x: 320,
    y: 120,
    vx: 0,
    vy: 0,
    facing: 1,
    state: 'IDLE',
    timer: 0,
    pat: '',
    hitFlash: 0,
    isParryable: false,
    isUnblockable: false,
    hitDone: false,
    active: false,
  },
  thorns: [],
  orbs: [],
  beams: [],
  splitTimer: 0,

  isDead() {
    return this.state === 'DEAD';
  },
  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 135;
  },
  skipPhaseChange() {
    this.a.x = Math.min(WW() - 120, this.a.x + 60);
    this.b.x = Math.max(120, this.a.x - 240);
    this.b.y = 115;
    this.state = 'BATTLE';
    this.a.state = 'IDLE';
    this.a.timer = 15;
    this.b.state = 'IDLE';
    this.b.timer = 30;
  },
  getFocusX(px) {
    if (!this.b.active) return this.a.x;
    return Math.abs(px - this.a.x) <= Math.abs(px - this.b.x) ? this.a.x : this.b.x;
  },
  getHudInfo() {
    return {
      name: this.name,
      p2Title: this.phase === 2 ? `【${this.phase2Label}】` : '',
      hp: this.hp,
      delayedHp: this.delayedHp,
      maxHp: this.maxHp,
      phase: this.phase,
    };
  },

  reset() {
    ensureSprites();
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 0;
    this.splitTimer = 0;
    this._posture = 0;
    this._maxPosture = 120;
    this._fatalTaken = false;
    this.a = {
      x: 660,
      y: GY(),
      vx: 0,
      vy: 0,
      facing: -1,
      state: 'IDLE',
      timer: 18,
      pat: '',
      armX: 590,
      armY: 190,
      hitFlash: 0,
      isParryable: false,
      isUnblockable: false,
      hitDone: false,
    };
    this.b = {
      x: 660,
      y: GY() - 105,
      vx: 0,
      vy: 0,
      facing: 1,
      state: 'IDLE',
      timer: 25,
      pat: '',
      hitFlash: 0,
      isParryable: false,
      isUnblockable: false,
      hitDone: false,
      active: false,
    };
    this.thorns = [];
    this.orbs = [];
    this.beams = [];
  },

  setupMovie() {
    this.reset();
    this.a.y = GY() + 140;
  },

  updateMovie(t, flags) {
    if (t < 65) Effects.camX = lerp(Effects.camX, 380, 0.05);
    else if (t < 155) {
      this.a.y = lerp(this.a.y, GY(), 0.06);
      if (t > 80 && !flags.landed) {
        flags.landed = true;
        Sound.magicCast();
        Sound.bossSlam();
        Effects.shakeMag = 5;
        Effects.addShockwave(this.a.x, GY(), '#44ee77', 160, 3);
      }
      if (t > 130 && !flags.roared) {
        flags.roared = true;
        Sound.bossRoar();
        Effects.spawnParticles(this.a.x, GY() - 80, '#66ffaa', 28, 4.5, 2);
      }
    } else if (t < 235) {
      const targetCam = Math.max(0, Math.min(WW() - Const.PW, 220 * 0.65 + this.a.x * 0.35 - Const.PW / 2));
      Effects.camX = lerp(Effects.camX, targetCam, 0.1);
    } else {
      this.a.y = GY();
      return true;
    }
    return false;
  },

  getWireTargets() {
    const list = [{ x: this.a.x, y: this.a.y - (this.phase === 2 ? 65 : 85), type: 'BOSS_CORE' }];
    if (this.b.active) list.push({ x: this.b.x, y: this.b.y, type: 'BOSS_B' });
    return list;
  },

  getHitTargets() {
    const hA = this.phase === 2 ? 120 : 160;
    const list: HitTarget[] = [
      { id: 'A_CORE', x: this.a.x, y: this.a.y - hA * 0.52, r: this.phase === 2 ? 24 : 30, mult: 1.65, crit: true, targetRef: this.a },
      { id: 'A_LOW', x: this.a.x, y: this.a.y - 34, r: 34, mult: 0.85, crit: false, targetRef: this.a },
    ];
    if (this.b.active) {
      list.push({ id: 'B_CORE', x: this.b.x, y: this.b.y, r: 28, mult: 1.65, crit: true, targetRef: this.b });
    }
    return list;
  },

  onHit(dmg, hitX, hitY, isCrit, label, targetRef) {
    if (this.state === 'DEAD') return;
    const ref = targetRef as EntityA | EntityB | undefined;
    if (ref && ref.state === 'STAGGER') dmg = Math.round(dmg * 1.55);
    this.hp = Math.max(0, this.hp - dmg);
    if (ref) ref.hitFlash = 5;
    else this.a.hitFlash = 5;
    Sound.hit(isCrit);
    Effects.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#55ff99', isCrit ? 16 : 8, 4, 2);
    Effects.spawnFloatingText(
      hitX + (Math.random() - 0.5) * 14,
      hitY - 8,
      label || `${dmg}${isCrit ? '!' : ''}`,
      isCrit ? '#ffdd44' : '#ffffff',
      isCrit ? 26 : 18
    );

    if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
      this.phase = 2;
      this.state = 'SPLITTING';
      this.splitTimer = 0;
      this.a.isParryable = false;
      this.a.isUnblockable = false;
      this.b.active = true;
      this.b.x = this.a.x;
      this.b.y = GY() - 105;
      Sound.magicCast();
      Sound.bossRoar();
      Effects.triggerHitStop(10, 6);
      Effects.triggerFlash(0.5, '#55ffaa');
      Effects.addShockwave(this.a.x, GY() - 80, '#55ffaa', 180, 4);
      Effects.spawnFloatingText(this.a.x, GY() - 160, 'PHASE 2: 二体自己分裂！！', '#66ffaa', 30);
    }
    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      Effects.triggerSlowMo(50, 0.25);
      Effects.triggerFlash(0.7, '#ffffff');
      Effects.triggerHitStop(14, 8);
      Sound.ultimate(true);
      Effects.addShockwave(this.a.x, GY() - 60, '#55ffaa', 210, 4);
    }
  },

  onParried(knockDir) {
    this.a.state = 'STAGGER';
    this.a.timer = 0;
    this.a.isParryable = false;
    this.a.isUnblockable = false;
    this.a.vx = knockDir * 1.5;
    Effects.spawnFloatingText(this.a.x, this.a.y - 110, 'STAGGERED!!', '#66eeff', 24);
  },

  update(dt, player) {
    if (this.a.hitFlash > 0) this.a.hitFlash -= dt;
    if (this.b.hitFlash > 0) this.b.hitFlash -= dt;
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.2 * dt);

    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.a.y = Math.min(GY() + 48, this.a.y + 0.55 * dt);
      if (this.b.active) this.b.y = Math.min(GY() - 8, this.b.y + 1.35 * dt);
      if (Math.random() < 0.75) Effects.spawnParticles(this.a.x + (Math.random() - 0.5) * 70, GY() - 40, '#66ffaa', 5, 3.2, 2);
      if ((prevT < 42 && curT >= 42) || (prevT < 82 && curT >= 82) || (prevT < 114 && curT >= 114)) {
        const isFinal = curT >= 114;
        Sound.magicCast();
        Effects.shakeMag = Math.max(Effects.shakeMag, isFinal ? 9 : 4.5);
        Effects.addShockwave(this.a.x, GY() - 56, isFinal ? '#ffe066' : '#55ffaa', isFinal ? 210 : 120, isFinal ? 4 : 2.5);
        Effects.spawnParticles(this.a.x, GY() - 56, isFinal ? '#ffe066' : '#66ffaa', isFinal ? 36 : 16, 4.8, 2.4);
        if (isFinal) {
          Effects.triggerFlash(0.4, '#88ffbb');
          Effects.triggerZoom(1.1, 18);
        }
      }
      return;
    }

    if (this.state === 'SPLITTING') {
      const prevS = this.splitTimer;
      this.splitTimer += dt;
      this.a.x = lerp(this.a.x, Math.min(WW() - 120, this.a.x + 2.2), 0.08 * dt);
      this.b.x = lerp(this.b.x, Math.max(120, this.a.x - 240), 0.08 * dt);
      this.b.y = lerp(this.b.y, 115, 0.1 * dt);
      if (Math.random() < 0.65) {
        Effects.spawnParticles(this.b.x + (Math.random() - 0.5) * 40, this.b.y + (Math.random() - 0.5) * 40, '#55eeff', 2, 2.8, 2);
      }
      if (prevS < 44 && this.splitTimer >= 44) {
        Sound.bossRoar();
        Sound.magicCast();
        Effects.triggerZoom(1.1, 22);
        Effects.shakeMag = 6.5;
        Effects.addShockwave(this.b.x, this.b.y, '#55eeff', 155, 3);
        Effects.addShockwave(this.a.x, GY() - 60, '#55ff99', 165, 3);
      }
      if (this.splitTimer > 105) {
        this.state = 'BATTLE';
        this.a.state = 'IDLE';
        this.a.timer = 15;
        this.b.state = 'IDLE';
        this.b.timer = 30;
      }
      return;
    }

    this.updateEntityA(dt, player);
    if (this.b.active) this.updateEntityB(dt, player);

    for (let i = this.thorns.length - 1; i >= 0; i--) {
      const th = this.thorns[i];
      th.timer += dt;
      if (th.timer >= 24 && !th.active) {
        th.active = true;
        Sound.bossSlam();
        Effects.spawnParticles(th.x, GY() - 8, '#44ee77', 8, 3, 2);
      }
      if (th.active && th.timer < 46 && Math.abs(player.x - th.x) < 12 && player.y > GY() - 46) {
        player.receiveAttack(24, player.x < th.x ? -1 : 1, th.x, GY() - 20, false, this);
      }
      if (th.timer >= 52) this.thorns.splice(i, 1);
    }

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (!o.reflected) {
        const ang = Math.atan2(player.y - 12 - o.y, player.x - o.x);
        o.vx = lerp(o.vx, Math.cos(ang) * 3.6, 0.03 * dt);
        o.vy = lerp(o.vy, Math.sin(ang) * 3.6, 0.03 * dt);
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.life -= dt;
      if (!o.reflected) {
        if (Math.hypot(player.x - o.x, player.y - 10 - o.y) < 13) {
          player.receiveAttack(22, o.vx > 0 ? 1 : -1, o.x, o.y, true, this, () => {
            o.reflected = true;
            const tx = this.b.active ? this.b.x : this.a.x;
            const ty = this.b.active ? this.b.y : this.a.y - 80;
            const d = Math.hypot(tx - o.x, ty - o.y) || 1;
            o.vx = ((tx - o.x) / d) * 7.8;
            o.vy = ((ty - o.y) / d) * 7.8;
            Effects.spawnFloatingText(player.x, player.y - 30, 'MAGIC REFLECT!!', '#66ffff', 22);
          });
          if (!o.reflected) {
            this.orbs.splice(i, 1);
            continue;
          }
        }
      } else {
        const hitA = Math.hypot(o.x - this.a.x, o.y - (this.a.y - 70)) < 36;
        const hitB = this.b.active && Math.hypot(o.x - this.b.x, o.y - this.b.y) < 34;
        if (hitA || hitB) {
          player.registerHit(210, true);
          this.onHit(210, o.x, o.y, true, '魔弾返し 210!!', hitB ? this.b : this.a);
          this.orbs.splice(i, 1);
          continue;
        }
      }
      if (o.life <= 0 || o.y > GY() + 10) this.orbs.splice(i, 1);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const bm = this.beams[i];
      bm.timer += dt;
      if (bm.timer >= 32 && bm.timer < 52) {
        if (Math.abs(player.x - bm.x) < 16) player.receiveAttack(30, player.x < bm.x ? -1 : 1, bm.x, player.y - 10, false, this);
      }
      if (bm.timer >= 56) this.beams.splice(i, 1);
    }
  },

  updateEntityA(dt, player) {
    const A = this.a;
    const p2 = this.phase === 2;
    A.timer += dt;
    if (A.state === 'IDLE') {
      A.facing = player.x < A.x ? -1 : 1;
      A.armX = A.x + A.facing * 44;
      A.armY = GY() - 55 + Math.sin(performance.now() * 0.004) * 6;
      if (A.timer > (p2 ? 28 : 22)) {
        const dist = Math.abs(player.x - A.x);
        if (dist > 175 && Math.random() < 0.55) {
          A.state = 'MOVE';
          A.timer = 0;
        } else {
          const opts = p2
            ? ['ROOT_SWEEP', 'THORN_TRAIL', 'BRANCH_CHARGE']
            : ['ROOT_SWEEP', 'THORN_TRAIL', 'SPIRIT_ORBS', 'HOLY_PILLAR'];
          A.pat = opts[Math.floor(Math.random() * opts.length)];
          A.state = 'WINDUP';
          A.timer = 0;
          A.hitDone = false;
          A.isUnblockable = A.pat === 'THORN_TRAIL' || A.pat === 'HOLY_PILLAR';
          A.isParryable = !A.isUnblockable;
          Sound.bossWarn(A.isUnblockable);
        }
      }
    } else if (A.state === 'MOVE') {
      const dir = player.x < A.x ? -1 : 1;
      A.facing = dir;
      A.x = Math.max(70, Math.min(WW() - 70, A.x + dir * (p2 ? 2.1 : 1.5) * dt));
      A.armX = A.x + dir * 44;
      A.armY = GY() - 55;
      if (Math.abs(player.x - A.x) < 135 || A.timer > 42) {
        A.state = 'IDLE';
        A.timer = 20;
      }
    } else if (A.state === 'STAGGER') {
      A.x = Math.max(70, Math.min(WW() - 70, A.x + A.vx * dt));
      A.vx *= 0.85;
      if (A.timer > 95) {
        A.state = 'IDLE';
        A.timer = 0;
      }
    } else if (A.state === 'WINDUP') {
      if (A.pat === 'ROOT_SWEEP') {
        A.armX = lerp(A.armX, A.x - A.facing * 50, 0.15);
        A.armY = lerp(A.armY, GY() - 95, 0.15);
        if (A.timer >= 32) {
          A.state = 'ATTACK';
          A.timer = 0;
          Sound.swordSwing();
        }
      } else if (A.pat === 'BRANCH_CHARGE') {
        A.armX = A.x + A.facing * 55;
        A.armY = GY() - 25;
        if (A.timer >= 34) {
          A.state = 'ATTACK';
          A.timer = 0;
          Sound.bossRoar();
        }
      } else if (A.pat === 'THORN_TRAIL') {
        if (A.timer >= 30) {
          A.state = 'ATTACK';
          A.timer = 0;
          Sound.magicCast();
          const dir = player.x >= A.x ? 1 : -1;
          for (let k = 0; k < 4; k++) {
            this.thorns.push({
              x: Math.max(30, Math.min(WW() - 30, player.x + (k - 1) * 44 * dir)),
              timer: -k * 7,
              active: false,
            });
          }
        }
      } else if (A.pat === 'SPIRIT_ORBS') {
        if (A.timer >= 30) {
          A.state = 'ATTACK';
          A.timer = 0;
          Sound.magicCast();
          for (let k = -1; k <= 1; k += 2) {
            this.orbs.push({ x: A.x, y: GY() - 95, vx: k * 2.5, vy: -2.2, reflected: false, life: 210 });
          }
        }
      } else if (A.pat === 'HOLY_PILLAR') {
        if (A.timer >= 32) {
          A.state = 'ATTACK';
          A.timer = 0;
          Sound.magicCast();
          this.beams.push({ x: player.x, timer: 0 });
          this.beams.push({ x: Math.max(40, player.x - 90), timer: 0 });
          this.beams.push({ x: Math.min(WW() - 40, player.x + 90), timer: 0 });
        }
      }
    } else if (A.state === 'ATTACK') {
      if (A.pat === 'ROOT_SWEEP') {
        A.armX = lerp(A.armX, A.x + A.facing * 135, 0.3);
        A.armY = lerp(A.armY, GY() - 14, 0.3);
        if (A.timer >= 3 && A.timer <= 15 && !A.hitDone) {
          if (pointToSeg(player.x, player.y - 9, A.x, GY() - 65, A.armX, A.armY) < 18) {
            A.hitDone = true;
            player.receiveAttack(28, A.facing, A.armX, A.armY, true, this);
          }
        }
        if (A.timer >= 20) {
          A.isParryable = false;
          A.state = 'IDLE';
          A.timer = 0;
        }
      } else if (A.pat === 'BRANCH_CHARGE') {
        A.x = Math.max(60, Math.min(WW() - 60, A.x + A.facing * 5.8 * dt));
        A.armX = A.x + A.facing * 50;
        A.armY = GY() - 25;
        if (!A.hitDone && Math.abs(player.x - A.x) < 44 && player.y > GY() - 70) {
          A.hitDone = true;
          player.receiveAttack(28, A.facing, A.x, GY() - 35, true, this);
        }
        if (A.timer >= 22) {
          A.isParryable = false;
          A.state = 'IDLE';
          A.timer = 0;
        }
      } else {
        if (A.timer >= 18) {
          A.isParryable = false;
          A.isUnblockable = false;
          A.state = 'IDLE';
          A.timer = 0;
        }
      }
    }
  },

  updateEntityB(dt, player) {
    const B = this.b;
    B.timer += dt;
    const targetX = Math.max(80, Math.min(WW() - 80, player.x + (player.x > this.a.x ? -150 : 150)));
    const targetY = 92 + Math.sin(performance.now() * 0.003) * 16;
    B.x = lerp(B.x, targetX, 0.025 * dt);
    B.y = lerp(B.y, targetY, 0.04 * dt);

    if (B.state === 'IDLE') {
      if (B.timer > 68) {
        B.pat = Math.random() < 0.58 ? 'ORBS' : 'BEAM';
        B.state = 'WINDUP';
        B.timer = 0;
        B.isUnblockable = B.pat === 'BEAM';
        B.isParryable = !B.isUnblockable;
        Sound.bossWarn(B.isUnblockable);
      }
    } else if (B.state === 'WINDUP') {
      if (B.timer >= 36) {
        B.state = 'IDLE';
        B.timer = 0;
        B.isParryable = false;
        B.isUnblockable = false;
        Sound.magicCast();
        if (B.pat === 'ORBS') {
          this.orbs.push({ x: B.x, y: B.y, vx: 0, vy: 1.5, reflected: false, life: 220 });
        } else {
          this.beams.push({ x: player.x, timer: 0 });
        }
      }
    }
  },

  draw(ctx) {
    const A = this.a;
    const B = this.b;
    const gy = GY();
    const p2 = this.phase === 2;

    for (const th of this.thorns) {
      if (!th.active) {
        ctx.fillStyle = 'rgba(255, 50, 30, 0.6)';
        ctx.fillRect(Math.round(th.x - 10), gy - 4, 20, 4);
      } else {
        ctx.fillStyle = '#1d552e';
        ctx.beginPath();
        ctx.moveTo(th.x - 10, gy);
        ctx.lineTo(th.x, gy - 48);
        ctx.lineTo(th.x + 10, gy);
        ctx.fill();
        ctx.fillStyle = '#55ff88';
        ctx.fillRect(Math.round(th.x - 1), gy - 44, 2, 40);
      }
    }

    for (const bm of this.beams) {
      if (bm.timer < 32) {
        ctx.fillStyle = 'rgba(255, 50, 40, 0.4)';
        ctx.fillRect(Math.round(bm.x - 10), 0, 20, gy);
      } else {
        ctx.fillStyle = '#55ddff';
        ctx.fillRect(Math.round(bm.x - 15), 0, 30, gy);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(bm.x - 6), 0, 12, gy);
      }
    }

    ctx.save();
    if (A.hitFlash > 0) ctx.filter = 'brightness(1.85)';
    ctx.strokeStyle = p2 ? 'rgba(90, 255, 140, 0.45)' : 'rgba(60, 230, 150, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(A.x), Math.round(A.y - 80), p2 ? 52 : 70, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#1b3a25';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y - 68);
    ctx.lineTo(A.armX, A.armY);
    ctx.stroke();
    ctx.strokeStyle = '#55ff88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y - 68);
    ctx.lineTo(A.armX, A.armY);
    ctx.stroke();

    const sprA = p2 ? sprGreen! : sprMain!;
    ctx.drawImage(sprA, Math.round(A.x - sprA.width / 2), Math.round(A.y - sprA.height));
    ctx.restore();

    if (A.state === 'WINDUP') {
      const tpX = A.pat === 'ROOT_SWEEP' ? A.armX : A.x;
      const tpY = A.pat === 'ROOT_SWEEP' ? A.armY : A.y - 70;
      BossUtil.drawWindupCross(ctx, tpX, tpY, A.isUnblockable);
    }

    if (B.active) {
      ctx.save();
      if (B.hitFlash > 0) ctx.filter = 'brightness(1.85)';
      ctx.strokeStyle = 'rgba(85, 220, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(B.x), Math.round(B.y), 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.drawImage(sprBlue!, Math.round(B.x - sprBlue!.width / 2), Math.round(B.y - sprBlue!.height / 2));
      ctx.restore();
      if (B.state === 'WINDUP') BossUtil.drawWindupCross(ctx, B.x, B.y, B.isUnblockable);
    }

    for (const o of this.orbs) {
      ctx.fillStyle = o.reflected ? '#ffffff' : '#ffe055';
      ctx.beginPath();
      ctx.arc(Math.round(o.x), Math.round(o.y), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = o.reflected ? '#66ffff' : '#55ffaa';
      ctx.beginPath();
      ctx.arc(Math.round(o.x), Math.round(o.y), 4, 0, Math.PI * 2);
      ctx.fill();
    }
  },
};
