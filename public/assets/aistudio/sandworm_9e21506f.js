window.TP = window.TP || {};
TP.Bosses = TP.Bosses || {};

TP.Bosses.sandworm = (function () {
  const GY = () => TP.Const.GROUND_Y;
  const WW = () => TP.Const.WORLD_W;
  const lerp = TP.BossUtil.lerp;

  let headSprP1 = null, segSprP1 = null, headSprP2 = null, segSprP2 = null;

  function ensureSprites() {
    if (headSprP1) return;
    const P = TP.PixelArt;
    const makePair = (p2) => {
      const shades = p2
        ? [ [45, 16, 14], [85, 28, 22], [140, 48, 32], [205, 88, 52] ]
        : [ [42, 32, 20], [74, 56, 34], [118, 90, 56], [168, 134, 88] ];
      const glow = p2 ? [255, 210, 80] : [255, 120, 50];
      const bright = [255, 248, 190];

      const head = P.buildPart(64, 56, (x, y, w, h) => {
        const cy = y - h / 2;
        if (x >= 38) {
          const jx = x - 38;
          if (Math.abs(cy + 14) < 5 - jx * 0.18 || Math.abs(cy - 14) < 5 - jx * 0.18) {
            return { type: 'GOLD', shade: 0.9 - jx / 30 };
          }
          if (Math.abs(cy) < 7 && x < 48) return { type: 'GLOW', bright: true };
          return null;
        }
        if (Math.abs(cy) <= 22 - (x < 14 ? (14 - x) * 0.4 : 0)) {
          if (x > 16 && x < 24 && Math.abs(cy) > 10 && Math.abs(cy) < 16) return { type: 'GLOW', bright: false };
          if (x % 10 < 2) return { shade: 0.25 };
          return { shade: 0.85 - Math.abs(cy) / 30 };
        }
        return null;
      }, { shades, glowCol: glow, brightCol: bright, altShades: [ [130, 120, 95], [175, 165, 135], [220, 210, 175], [255, 248, 225] ] });

      const seg = P.buildPart(46, 46, (x, y) => {
        const d = Math.hypot(x - 23, y - 23);
        if (d <= 19) {
          if (d > 14 && (x + y) % 7 === 0) return { type: 'GLOW', bright: p2 };
          return { shade: 0.9 - (y - 6) / 36 - Math.abs(x - 23) / 48 };
        }
        return null;
      }, { shades, glowCol: glow, brightCol: bright });

      return { head, seg };
    };
    const a = makePair(false), b = makePair(true);
    headSprP1 = a.head; segSprP1 = a.seg;
    headSprP2 = b.head; segSprP2 = b.seg;
  }

  return {
    id: 'sandworm',
    name: '砂漠の穿孔王 デザート・イーター',
    subName: 'SANDWORM',
    phase2Label: '第2形態：赤熱暴走（速度・火力急増）',
    desc: '地中から奇襲しアーチ状に飛び出す巨大砂虫。第2形態では赤熱暴走し、攻撃速度とダメージが跳ね上がる！',
    color: '#eeaa44',
    p2Color: '#ff3322',

    x: 680, y: 238, vx: 0, vy: 0, angle: Math.PI,
    hp: 3800, delayedHp: 3800, maxHp: 3800,
    phase: 1, state: 'IDLE', stateTimer: 0,
    currentPattern: '', lastPattern: '',
    isParryable: false, isUnblockable: false, hitPlayerThisAttack: false,
    underground: false, warnX: 480,
    segments: [],
    spits: [],
    hitFlash: 0, comboCount: 0,
    headPos: { x: 680, y: 180, r: 24 },

    isDead() { return this.state === 'DEAD'; },
    isDeathDone() { return this.state === 'DEAD' && this.stateTimer > 95; },
    getFocusX() { return this.segments[0] ? this.segments[0].x : this.x; },
    getHudInfo() { return { name: this.name, p2Title: this.phase === 2 ? `【${this.phase2Label}】` : '', hp: this.hp, delayedHp: this.delayedHp, maxHp: this.maxHp, phase: this.phase }; },

    reset() {
      ensureSprites();
      this.x = 680; this.y = GY() - 28; this.vx = 0; this.vy = 0; this.angle = Math.PI;
      this.hp = this.maxHp; this.delayedHp = this.maxHp;
      this.phase = 1; this.state = 'IDLE'; this.stateTimer = 18;
      this.currentPattern = ''; this.lastPattern = '';
      this.isParryable = false; this.isUnblockable = false;
      this.underground = false; this.hitFlash = 0; this.comboCount = 0;
      this.spits = [];
      this.segments = Array.from({ length: 13 }, (_, i) => ({
        x: this.x + i * 20, y: this.y + Math.sin(i * 0.5) * 10, ang: Math.PI
      }));
      this.syncHead();
    },

    setupMovie() {
      this.reset();
      this.underground = true;
      for (const s of this.segments) { s.x = 680; s.y = GY() + 60; }
      this.syncHead();
    },

    updateMovie(t, flags) {
      const E = TP.Effects, S = TP.Sound;
      if (t < 75) {
        E.camX = lerp(E.camX, 380, 0.05);
        if (t > 40 && Math.random() < 0.7) {
          E.spawnParticles(680 + (Math.random() - 0.5) * 40, GY() - 2, '#ddaa55', 3, 2.5, 2);
          E.shakeMag = 2.5;
        }
      } else if (t < 150) {
        this.underground = false;
        const p = (t - 75) / 75;
        const hx = 680 - Math.sin(p * Math.PI * 0.5) * 30;
        const hy = GY() + 40 - Math.sin(p * Math.PI) * 175;
        this.moveSegmentsTo(hx, Math.min(GY() - 24, hy), 1);
        if (!flags.landed) {
          flags.landed = true; S.bossSlam(); S.bossRoar(); E.shakeMag = 7;
          E.addShockwave(680, GY(), '#eeaa44', 150, 3);
        }
      } else if (t < 220) {
        const targetCam = Math.max(0, Math.min(WW() - TP.Const.PW, (TP.Player.x * 0.65 + this.headPos.x * 0.35) - TP.Const.PW / 2));
        E.camX = lerp(E.camX, targetCam, 0.1);
      } else {
        return true;
      }
      this.syncHead();
      return false;
    },

    moveSegmentsTo(hx, hy, dt) {
      const head = this.segments[0];
      const dx = hx - head.x, dy = hy - head.y;
      if (Math.hypot(dx, dy) > 0.2) head.ang = Math.atan2(dy, dx);
      head.x = hx; head.y = hy;
      for (let i = 1; i < this.segments.length; i++) {
        const prev = this.segments[i - 1], cur = this.segments[i];
        const sx = cur.x - prev.x, sy = cur.y - prev.y, d = Math.hypot(sx, sy) || 1;
        const spacing = 19;
        cur.x = prev.x + (sx / d) * spacing;
        cur.y = prev.y + (sy / d) * spacing;
        cur.ang = Math.atan2(prev.y - cur.y, prev.x - cur.x);
      }
      this.x = head.x; this.y = head.y;
    },

    syncHead() {
      if (this.segments[0]) {
        this.headPos.x = this.segments[0].x;
        this.headPos.y = this.segments[0].y;
      }
    },

    getWireTargets() {
      if (this.underground) return [];
      const list = [{ x: this.headPos.x, y: this.headPos.y, type: 'BOSS_HEAD' }];
      if (this.segments[4]) list.push({ x: this.segments[4].x, y: this.segments[4].y, type: 'BOSS_BODY' });
      return list;
    },

    getHitTargets() {
      if (this.underground) return [];
      const targets = [{ id: 'HEAD', x: this.headPos.x, y: this.headPos.y, r: 26, mult: 1.75, crit: true }];
      for (let i = 2; i < this.segments.length; i += 2) {
        const s = this.segments[i];
        if (s.y <= GY() + 10) targets.push({ id: 'SEG' + i, x: s.x, y: s.y, r: 20, mult: 0.9, crit: false });
      }
      return targets;
    },

    onHit(dmg, hitX, hitY, isCrit, label) {
      if (this.state === 'DEAD') return;
      const E = TP.Effects, S = TP.Sound;
      if (this.state === 'STAGGER') dmg = Math.round(dmg * 1.55);
      this.hp = Math.max(0, this.hp - dmg);
      this.hitFlash = 5;
      S.hit(isCrit);
      E.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#ffaa44', isCrit ? 16 : 8, 4, 2);
      E.spawnFloatingText(hitX + (Math.random() - 0.5) * 14, hitY - 8, label || `${dmg}${isCrit ? '!' : ''}`, isCrit ? '#ffdd44' : '#ffffff', isCrit ? 26 : 18);

      if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
        this.phase = 2; this.state = 'PHASE_CHANGE'; this.stateTimer = 0;
        this.underground = false; this.isParryable = false; this.isUnblockable = false;
        S.bossRoar(); E.triggerHitStop(10, 7); E.triggerFlash(0.55, '#ff3311');
        E.addShockwave(this.headPos.x, this.headPos.y, '#ff4422', 190, 4);
        E.spawnFloatingText(this.headPos.x, this.headPos.y - 26, 'PHASE 2: 赤熱暴走（速度＆火力激増）！', '#ff4422', 28);
      }
      if (this.hp <= 0) {
        this.state = 'DEAD'; this.stateTimer = 0; this.underground = false;
        E.triggerSlowMo(50, 0.25); E.triggerFlash(0.7, '#ffffff');
        E.triggerHitStop(14, 8); S.ultimate(true);
        E.addShockwave(this.headPos.x, this.headPos.y, '#ffaa33', 210, 4);
      }
    },

    onParried(knockDir) {
      this.state = 'STAGGER'; this.stateTimer = 0;
      this.underground = false; this.isParryable = false; this.isUnblockable = false;
      this.vx = knockDir * 1.5;
      this.segments[0].y = Math.min(GY() - 18, this.segments[0].y);
      TP.Effects.spawnFloatingText(this.headPos.x, this.headPos.y - 22, 'JAW SHATTERED!! 頭を狙え！', '#66eeff', 26);
    },

    chooseAttack(player) {
      this.hitPlayerThisAttack = false;
      const p2 = this.phase === 2;
      let pool = ['ARCH_DIVE', 'ERUPT_THRUST', 'SAND_SPIT', 'GROUND_CHARGE'];
      if (p2) pool.push('ARCH_DIVE', 'GROUND_CHARGE', 'ERUPT_THRUST');
      pool = pool.filter(p => p !== this.lastPattern);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.currentPattern = pick; this.lastPattern = pick;
      this.state = 'WINDUP'; this.stateTimer = 0;
      this.comboCount = (p2 && pick === 'ARCH_DIVE') ? 2 : 1;

      this.isUnblockable = (pick === 'ERUPT_THRUST');
      this.isParryable = !this.isUnblockable;
      if (pick === 'ERUPT_THRUST') {
        this.warnX = Math.max(45, Math.min(WW() - 45, player.x));
      }
      TP.Sound.bossWarn(this.isUnblockable);
    },

    update(dt, player) {
      const E = TP.Effects, S = TP.Sound;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.2 * dt);

      const p2 = this.phase === 2;
      const spd = p2 ? 1.58 : 1.0;
      const dmgMult = p2 ? 1.48 : 1.0;

      if (this.state === 'DEAD') {
        this.stateTimer += dt;
        this.moveSegmentsTo(this.headPos.x, Math.min(GY() - 10, this.headPos.y + 1.5 * dt), dt);
        if (Math.random() < 0.6) E.spawnParticles(this.headPos.x + (Math.random() - 0.5) * 60, GY() - 20, '#ff6622', 5, 3, 2);
        this.syncHead(); return;
      }

      this.stateTimer += dt * spd;

      if (this.state === 'IDLE') {
        this.underground = false;
        const targetX = this.headPos.x + Math.sin(performance.now() * 0.002) * 1.2;
        const targetY = GY() - 42 + Math.sin(performance.now() * 0.005) * 14;
        this.moveSegmentsTo(Math.max(70, Math.min(WW() - 70, targetX)), targetY, dt);
        if (this.stateTimer > (p2 ? 10 : 24)) this.chooseAttack(player);

      } else if (this.state === 'PHASE_CHANGE') {
        this.moveSegmentsTo(this.headPos.x, lerp(this.headPos.y, GY() - 95, 0.08 * dt), dt);
        if (Math.random() < 0.7) E.spawnParticles(this.headPos.x + (Math.random() - 0.5) * 40, this.headPos.y, '#ff4422', 4, 4, 2);
        if (this.stateTimer > 75) { this.state = 'IDLE'; this.stateTimer = 0; }

      } else if (this.state === 'STAGGER') {
        this.moveSegmentsTo(this.headPos.x + this.vx * dt, lerp(this.headPos.y, GY() - 18, 0.15), dt);
        this.vx *= 0.85;
        if (this.stateTimer > (p2 ? 95 : 120)) { this.state = 'IDLE'; this.stateTimer = 0; }

      } else if (this.state === 'WINDUP') {
        const t = this.stateTimer, pat = this.currentPattern;
        if (pat === 'ERUPT_THRUST') {
          this.underground = true;
          this.moveSegmentsTo(this.warnX, GY() + 70, dt);
          if (Math.random() < 0.65) E.spawnParticles(this.warnX + (Math.random() - 0.5) * 24, GY() - 2, '#ff4422', 3, 2.5, 2);
          if (t >= 34) {
            this.state = 'ATTACK'; this.stateTimer = 0; this.underground = false;
            this.vy = -12.5; this.vx = 0; S.bossSlam(); E.shakeMag = 6;
            E.addShockwave(this.warnX, GY(), '#ff3322', 90, 3);
          }
        } else if (pat === 'ARCH_DIVE') {
          const dir = player.x < this.headPos.x ? -1 : 1;
          this.moveSegmentsTo(this.headPos.x - dir * 1.2 * dt, lerp(this.headPos.y, GY() - 60, 0.1), dt);
          if (t >= 28) {
            this.state = 'ATTACK'; this.stateTimer = 0;
            this.vx = dir * (p2 ? 7.2 : 5.2);
            this.vy = -6.8;
            S.swordSwing();
          }
        } else if (pat === 'GROUND_CHARGE') {
          const dir = player.x < this.headPos.x ? -1 : 1;
          this.moveSegmentsTo(this.headPos.x - dir * 1.0 * dt, lerp(this.headPos.y, GY() - 22, 0.15), dt);
          if (t >= 28) {
            this.state = 'ATTACK'; this.stateTimer = 0;
            this.vx = dir * (p2 ? 8.6 : 6.0);
            S.bossRoar();
          }
        } else if (pat === 'SAND_SPIT') {
          this.moveSegmentsTo(this.headPos.x, lerp(this.headPos.y, GY() - 88, 0.12), dt);
          if (t >= 28) {
            this.state = 'ATTACK'; this.stateTimer = 0; S.bossSlam();
            const cnt = p2 ? 4 : 3;
            for (let k = 0; k < cnt; k++) {
              const ang = Math.atan2((player.y - 10) - this.headPos.y, player.x - this.headPos.x) + (k - 1) * 0.13;
              const spdB = p2 ? 5.6 : 4.3;
              this.spits.push({ x: this.headPos.x, y: this.headPos.y, vx: Math.cos(ang) * spdB, vy: Math.sin(ang) * spdB - 0.5, reflected: false, life: 150 });
            }
          }
        }

      } else if (this.state === 'ATTACK') {
        const t = this.stateTimer, pat = this.currentPattern;
        if (pat === 'ERUPT_THRUST') {
          this.vy += 0.36 * dt;
          const nx = this.headPos.x, ny = this.headPos.y + this.vy * dt;
          this.moveSegmentsTo(nx, ny, dt);
          if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, (player.y - 10) - ny) < 28) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(32 * dmgMult), player.x < nx ? -1 : 1, nx, ny, false, this);
          }
          if (this.vy > 0 && ny >= GY() - 18) {
            this.state = 'RECOVER'; this.stateTimer = 0;
          }
        } else if (pat === 'ARCH_DIVE') {
          this.vy += 0.25 * dt;
          const nx = Math.max(40, Math.min(WW() - 40, this.headPos.x + this.vx * dt));
          const ny = this.headPos.y + this.vy * dt;
          this.moveSegmentsTo(nx, ny, dt);
          if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, (player.y - 10) - ny) < 26) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(28 * dmgMult), this.vx >= 0 ? 1 : -1, nx, ny, true, this);
          }
          if (ny >= GY() - 18 && this.vy > 0) {
            S.bossSlam(); E.addShockwave(nx, GY(), p2 ? '#ff4422' : '#eeaa44', 65, 2);
            if (this.comboCount > 1) {
              this.comboCount--; this.hitPlayerThisAttack = false;
              this.state = 'WINDUP'; this.stateTimer = 14;
              TP.Sound.bossWarn(false);
            } else {
              this.state = 'RECOVER'; this.stateTimer = 0;
            }
          }
        } else if (pat === 'GROUND_CHARGE') {
          const nx = Math.max(35, Math.min(WW() - 35, this.headPos.x + this.vx * dt));
          const ny = GY() - 20 + Math.sin(t * 0.5) * 10;
          this.moveSegmentsTo(nx, ny, dt);
          if (Math.random() < 0.7) E.spawnParticles(nx, GY() - 4, p2 ? '#ff4422' : '#ddaa55', 2, 2.5, 2);
          if (!this.hitPlayerThisAttack && Math.hypot(player.x - nx, (player.y - 10) - ny) < 26) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(Math.round(30 * dmgMult), this.vx >= 0 ? 1 : -1, nx, ny, true, this);
          }
          if (t >= 34 || nx <= 40 || nx >= WW() - 40) {
            this.state = 'RECOVER'; this.stateTimer = 0;
          }
        } else {
          if (t >= 18) { this.state = 'RECOVER'; this.stateTimer = 0; }
        }
      } else if (this.state === 'RECOVER') {
        this.isParryable = false; this.isUnblockable = false;
        this.moveSegmentsTo(this.headPos.x, lerp(this.headPos.y, GY() - 36, 0.12), dt);
        if (this.stateTimer > (p2 ? 12 : 24)) { this.state = 'IDLE'; this.stateTimer = 0; }
      }

      for (let i = this.spits.length - 1; i >= 0; i--) {
        const sp = this.spits[i];
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 0.04 * dt; sp.life -= dt;
        if (!sp.reflected) {
          if (Math.hypot(player.x - sp.x, (player.y - 10) - sp.y) < 13) {
            player.receiveAttack(Math.round(24 * dmgMult), sp.vx > 0 ? 1 : -1, sp.x, sp.y, true, this, () => {
              sp.reflected = true;
              const dx = this.headPos.x - sp.x, dy = this.headPos.y - sp.y, d = Math.hypot(dx, dy) || 1;
              sp.vx = (dx / d) * 8; sp.vy = (dy / d) * 8;
              E.spawnFloatingText(player.x, player.y - 30, 'REFLECT!!', '#ffe055', 22);
            });
            if (!sp.reflected) { this.spits.splice(i, 1); continue; }
          }
        } else if (Math.hypot(sp.x - this.headPos.x, sp.y - this.headPos.y) < 34) {
          player.registerHit(210, true);
          this.onHit(210, sp.x, sp.y, true, '砂礫返し 210!!');
          this.spits.splice(i, 1); continue;
        }
        if (sp.y >= GY() || sp.life <= 0) { E.spawnParticles(sp.x, Math.min(GY(), sp.y), '#ddaa55', 6, 2, 2); this.spits.splice(i, 1); }
      }

      this.syncHead();
    },

    draw(ctx) {
      const p2 = this.phase === 2;
      const headSpr = p2 ? headSprP2 : headSprP1;
      const segSpr = p2 ? segSprP2 : segSprP1;
      const gy = GY();

      if (this.underground && this.state === 'WINDUP') {
        const w = 14 + (Math.floor(performance.now() / 50) % 6);
        ctx.fillStyle = 'rgba(255, 50, 20, 0.55)';
        ctx.fillRect(Math.round(this.warnX - w), 0, w * 2, gy);
        ctx.fillStyle = '#ff2222';
        ctx.fillRect(Math.round(this.warnX - 22), gy - 5, 44, 5);
      }

      if (!this.underground) {
        ctx.save();
        if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';
        for (let i = this.segments.length - 1; i >= 1; i--) {
          const s = this.segments[i];
          if (s.y > gy + 24) continue;
          const sc = Math.max(0.55, 1 - i * 0.035);
          ctx.save();
          ctx.translate(Math.round(s.x), Math.round(s.y));
          ctx.scale(sc, sc);
          ctx.drawImage(segSpr, -23, -23);
          ctx.restore();
        }
        const h = this.segments[0];
        ctx.save();
        ctx.translate(Math.round(h.x), Math.round(h.y));
        ctx.rotate(h.ang);
        ctx.drawImage(headSpr, -32, -28);
        ctx.restore();
        ctx.restore();
      }

      if (this.state === 'WINDUP' && !this.underground) {
        TP.BossUtil.drawWindupCross(ctx, this.headPos.x, this.headPos.y, this.isUnblockable);
      }

      for (const sp of this.spits) {
        ctx.fillStyle = sp.reflected ? '#66ffff' : (p2 ? '#ff6622' : '#ffe055');
        ctx.beginPath(); ctx.arc(Math.round(sp.x), Math.round(sp.y), 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(sp.x - 2), Math.round(sp.y - 2), 4, 4);
      }
    }
  };
})();