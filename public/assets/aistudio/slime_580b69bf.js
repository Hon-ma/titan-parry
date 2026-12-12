window.TP = window.TP || {};
TP.Bosses = TP.Bosses || {};

TP.Bosses.slime = (function () {
  const GY = () => TP.Const.GROUND_Y;
  const WW = () => TP.Const.WORLD_W;
  const lerp = TP.BossUtil.lerp;
  const pointToSeg = TP.BossUtil.pointToSeg;

  let domesP1 = null, domesP2 = null, coreSpr = null;
  let bldPillar = null, bldWall = null, bldSign = null, miniSpr = null;

  function ensureSprites() {
    if (domesP1) return;
    const P = TP.PixelArt;

    const makeDome = (w, h, p2, frame) => {
      const shades = p2
        ? [ [14, 62, 42], [28, 128, 76], [54, 198, 112], [135, 245, 175] ]
        : [ [14, 58, 56], [26, 116, 108], [48, 186, 168], [138, 248, 232] ];
      return P.buildPart(w, h, (x, y) => {
        const cx = x - w / 2;
        const rx = w * 0.46, ry = h * 0.9;
        const nx = cx / rx;
        const ny = (h - 3 - y) / ry;
        if (ny < 0) return null;
        const wob = Math.sin((nx * 5) + frame * Math.PI * 0.5) * 0.045;
        const d = Math.hypot(nx, ny);
        if (d <= 1.0 + wob) {
          const b1 = Math.hypot(cx + w * 0.18, y - h * 0.45);
          const b2 = Math.hypot(cx - w * 0.22, y - h * 0.58);
          if ((b1 > 4 && b1 < 7) || (b2 > 3 && b2 < 6)) return { shade: 0.98, alpha: 225 };
          const shade = 0.88 - (nx + 0.5) * 0.35 - (1 - ny) * 0.35;
          return { shade: Math.max(0.08, shade), alpha: 188 };
        }
        return null;
      }, { shades, outlineCol: [6, 30, 22], outlineAlpha: 235, noNoise: true });
    };

    domesP1 = [0, 1, 2, 3].map(f => makeDome(230, 132, false, f));
    domesP2 = [0, 1, 2, 3].map(f => makeDome(386, 204, true, f));

    coreSpr = P.buildPart(44, 44, (x, y) => {
      const cx = Math.abs(x - 22), cy = Math.abs(y - 22);
      if (cx * 0.9 + cy * 1.1 <= 17) {
        if (cx + cy < 7) return { type: 'GLOW', bright: true };
        return { shade: 0.95 - (cx + cy) / 24 };
      }
      return null;
    }, {
      shades: [ [95, 16, 48], [156, 28, 78], [225, 55, 118], [255, 145, 185] ],
      glowCol: [255, 90, 150], brightCol: [255, 235, 245]
    });

    bldPillar = P.buildPart(30, 74, (x, y) => {
      if (x >= 3 && x <= 26 && y >= 4 && y <= 69) {
        if ((x + y) % 13 < 3 && y > 18) return { type: 'GOLD', shade: 0.75 };
        if (y % 18 < 2) return { shade: 0.25 };
        return { shade: 0.8 - x / 38 };
      }
      return null;
    }, {
      shades: [ [48, 54, 62], [74, 82, 92], [108, 118, 130], [148, 160, 174] ],
      altShades: [ [28, 72, 32], [44, 112, 48], [68, 156, 66], [105, 198, 92] ]
    });

    bldWall = P.buildPart(86, 66, (x, y) => {
      if (x >= 4 && x <= 81 && y >= 6 && y <= 61) {
        if ((x % 18 >= 7 && x % 18 <= 14) && (y % 20 >= 8 && y % 20 <= 16)) return { shade: 0.08 };
        if (Math.sin(x * 0.35 + y * 0.3) > 0.45) return { type: 'GOLD', shade: 0.78 };
        return { shade: 0.84 - x / 120 - y / 140 };
      }
      return null;
    }, {
      shades: [ [50, 56, 64], [78, 86, 96], [112, 122, 134], [150, 162, 176] ],
      altShades: [ [28, 72, 32], [44, 112, 48], [68, 156, 66], [105, 198, 92] ]
    });

    bldSign = P.buildPart(34, 34, (x, y) => {
      if (x >= 4 && x <= 29 && y >= 6 && y <= 26) {
        if (x > 8 && x < 25 && y > 10 && y < 22) return { type: 'GLOW', bright: true };
        return { shade: 0.8 - y / 35 };
      }
      return null;
    }, { shades: [ [40, 44, 52], [68, 74, 84], [100, 108, 120], [140, 148, 160] ], glowCol: [230, 80, 70], brightCol: [255, 220, 140] });

    miniSpr = P.buildPart(20, 16, (x, y) => {
      const nx = (x - 10) / 8, ny = (14 - y) / 11;
      if (ny >= 0 && Math.hypot(nx, ny) <= 1) {
        if (Math.abs(x - 7) <= 1 && y >= 6 && y <= 8) return { type: 'GLOW', bright: true };
        return { shade: 0.85 - Math.abs(nx) * 0.4 };
      }
      return null;
    }, { shades: [ [14, 62, 42], [28, 128, 76], [54, 198, 112], [135, 245, 175] ], brightCol: [255, 240, 120] });
  }

  return {
    id: 'slime',
    name: '崩食の粘液王 ゲル・アビス',
    subName: 'GIANT SLIME',
    stageTheme: 'urban_ruins',
    phase2Label: '第2形態：廃墟吸収・超巨大化',
    desc: '通常攻撃は1ダメしか通らない粘液王！ジャスガ(C)でダウンさせ露出したコアに大ダメージを叩き込め！',
    color: '#33eeaa',
    p2Color: '#55ff66',

    x: 660, y: 238, jumpY: 0, vx: 0, vy: 0, facing: -1,
    hp: 3300, delayedHp: 3300, maxHp: 3300,
    phase: 1, state: 'IDLE', stateTimer: 0,
    currentPattern: '', lastPattern: '',
    isParryable: false, isUnblockable: false, hitPlayerThisAttack: false,
    radiusX: 108, radiusY: 118,
    squashX: 1.0, squashY: 1.0,
    corePos: { x: 660, y: 170, r: 22 },
    whipEnd: { x: 520, y: 220 },
    absorbedBuildings: [],
    absorbAnimItems: [],
    projectiles: [],
    miniSlimes: [],
    rainDrops: [],
    fallingWalls: [],
    puddles: [],
    hitFlash: 0, wobblePhase: 0, comboHitsLeft: 0,

    isDead() { return this.state === 'DEAD'; },
    isDeathDone() { return this.state === 'DEAD' && this.stateTimer > 95; },
    getFocusX() { return this.x; },
    getHudInfo() { return { name: this.name, p2Title: this.phase === 2 ? `【${this.phase2Label}】` : '', hp: this.hp, delayedHp: this.delayedHp, maxHp: this.maxHp, phase: this.phase }; },

    reset() {
      ensureSprites();
      this.x = 660; this.y = GY(); this.jumpY = 0; this.vx = 0; this.vy = 0; this.facing = -1;
      this.hp = this.maxHp; this.delayedHp = this.maxHp;
      this.phase = 1; this.state = 'IDLE'; this.stateTimer = 18;
      this.currentPattern = ''; this.lastPattern = '';
      this.isParryable = false; this.isUnblockable = false;
      this.radiusX = 108; this.radiusY = 118;
      this.squashX = 1; this.squashY = 1;
      this.absorbedBuildings = []; this.absorbAnimItems = [];
      this.projectiles = []; this.miniSlimes = []; this.rainDrops = [];
      this.fallingWalls = []; this.puddles = [];
      this.hitFlash = 0; this.wobblePhase = 0; this.comboHitsLeft = 0;
      this.updateCore();
    },

    setupMovie() {
      this.reset();
      this.radiusX = 34; this.radiusY = 32;
      this.jumpY = 240;
      this.updateCore();
    },

    updateMovie(t, flags) {
      const E = TP.Effects, S = TP.Sound;
      this.wobblePhase += 0.08;
      if (t < 65) E.camX = lerp(E.camX, 380, 0.05);
      else if (t < 95) {
        E.camX = lerp(E.camX, 380, 0.1);
        this.jumpY = Math.max(0, this.jumpY - 12);
        if (this.jumpY === 0 && !flags.landed) {
          flags.landed = true; S.slimeSquish(); S.bossSlam(); E.shakeMag = 6;
          E.addShockwave(this.x, GY(), '#33eeaa', 140, 3);
          E.spawnParticles(this.x, GY() - 10, '#44ffbb', 28, 4.5, 2);
        }
      } else if (t < 175) {
        this.radiusX = lerp(this.radiusX, 108, 0.08);
        this.radiusY = lerp(this.radiusY, 118, 0.08);
        if (t === 150 && !flags.roared) {
          flags.roared = true; S.slimeSquish(); S.bossRoar(); E.shakeMag = 5;
          E.addShockwave(this.corePos.x, this.corePos.y, '#33eeaa', 175, 3);
        }
      } else if (t < 245) {
        const targetCam = Math.max(0, Math.min(WW() - TP.Const.PW, (TP.Player.x * 0.65 + this.x * 0.35) - TP.Const.PW / 2));
        E.camX = lerp(E.camX, targetCam, 0.1);
      } else {
        this.radiusX = 108; this.radiusY = 118;
        return true;
      }
      this.updateCore();
      return false;
    },

    updateCore() {
      const curH = this.radiusY * this.squashY;
      this.corePos.x = this.x + Math.sin(this.wobblePhase * 0.6) * 6;
      this.corePos.y = GY() - this.jumpY - curH * 0.48 + Math.cos(this.wobblePhase) * 4;
      this.corePos.r = this.phase === 2 ? 26 : 22;
    },

    getWireTargets() {
      return [
        { x: this.corePos.x, y: this.corePos.y, type: 'BOSS_CORE' },
        { x: this.x, y: GY() - this.jumpY - this.radiusY * this.squashY + 12, type: 'BOSS_HEAD' }
      ];
    },

    getHitTargets() {
      if (this.jumpY > 95) return [];
      const curH = this.radiusY * this.squashY;
      if (this.state === 'STAGGER') {
        return [{ id: 'CORE', x: this.corePos.x, y: this.corePos.y, r: this.corePos.r + 14, mult: 1.85, crit: true }];
      }
      return [
        { id: 'CORE', x: this.corePos.x, y: this.corePos.y, r: this.corePos.r + 4, mult: 1.2, crit: false },
        { id: 'BODY_L', x: this.x - this.radiusX * 0.42, y: GY() - this.jumpY - curH * 0.35, r: this.radiusX * 0.45, mult: 1.0, crit: false },
        { id: 'BODY_R', x: this.x + this.radiusX * 0.42, y: GY() - this.jumpY - curH * 0.35, r: this.radiusX * 0.45, mult: 1.0, crit: false }
      ];
    },

    onHit(dmg, hitX, hitY, isCrit, label) {
      if (this.state === 'DEAD') return;
      const E = TP.Effects, S = TP.Sound;

      let actualDmg = dmg;
      let text = label;

      if (this.state !== 'STAGGER' && dmg < 220 && !label) {
        actualDmg = 1;
        text = '1 (RESIST)';
        S.slimeSquish();
        E.spawnParticles(hitX, hitY, '#44ffbb', 5, 2.5, 1.5);
        E.spawnFloatingText(hitX + (Math.random() - 0.5) * 14, hitY - 8, text, '#88ddbb', 15);
      } else {
        if (this.state !== 'STAGGER' && dmg >= 220 && !label) {
          this.state = 'STAGGER'; this.stateTimer = 0;
          this.isParryable = false; this.isUnblockable = false;
          E.spawnFloatingText(this.corePos.x, this.corePos.y - 36, 'CORE EXPOSED!!', '#ffe055', 26);
        }
        this.hitFlash = 5;
        S.hit(true);
        E.spawnParticles(hitX, hitY, '#ffe066', 18, 4.5, 2.2);
        E.spawnFloatingText(hitX + (Math.random() - 0.5) * 14, hitY - 10, text || `${actualDmg}!!`, '#ffdd44', 28);
      }

      this.hp = Math.max(0, this.hp - actualDmg);

      if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
        this.phase = 2; this.state = 'PHASE_CHANGE'; this.stateTimer = 0;
        this.isParryable = false; this.isUnblockable = false; this.jumpY = 0;
        this.miniSlimes = []; this.rainDrops = [];
        S.bossRoar(); S.slimeSquish();
        E.triggerHitStop(10, 6); E.triggerFlash(0.45, '#33ffaa');
        this.absorbAnimItems = [
          { x: 60, y: 110, rot: 0, type: 'wall' },
          { x: 220, y: 120, rot: 0.4, type: 'pillar' },
          { x: 460, y: 90, rot: -0.3, type: 'sign' },
          { x: 740, y: 115, rot: 0.2, type: 'wall' },
          { x: 890, y: 105, rot: -0.5, type: 'pillar' },
          { x: 350, y: 80, rot: 0.5, type: 'sign' }
        ];
      }
      if (this.hp <= 0) {
        this.state = 'DEAD'; this.stateTimer = 0; this.jumpY = 0;
        E.triggerSlowMo(50, 0.25); E.triggerFlash(0.7, '#ffffff');
        E.triggerHitStop(14, 8); S.ultimate(true);
        E.addShockwave(this.corePos.x, this.corePos.y, '#55ffaa', 230, 4);
      }
    },

    onParried(knockDir) {
      if (this.currentPattern === 'DEBRIS_MAELSTROM' && this.comboHitsLeft > 1) {
        this.hitFlash = 5;
      } else {
        this.state = 'STAGGER'; this.stateTimer = 0;
        this.isParryable = false; this.isUnblockable = false;
        this.squashX = 1.24; this.squashY = 0.72;
        this.vx = knockDir * 1.4;
        TP.Effects.spawnFloatingText(this.corePos.x, this.corePos.y - 34, 'CORE EXPOSED!! 今が好機！', '#ffe055', 26);
      }
    },

    chooseAttack(player) {
      this.facing = player.x < this.x ? -1 : 1;
      this.hitPlayerThisAttack = false;
      const dist = Math.abs(player.x - this.x), p2 = this.phase === 2;
      let pool = [];

      if (dist <= 165) {
        pool.push('WHIP_SWEEP', 'JELLY_HAMMER', 'ACID_EXPLOSION');
      } else if (dist <= 325) {
        pool.push('MINI_GEL_RUSH', 'BOUND_PRESS', 'ACID_BOMBS');
      } else {
        pool.push('LONG_TENTACLE', 'RUBBLE_CATAPULT', 'ACID_RAIN');
      }

      if (p2) {
        pool.push('BUILDING_LAUNCHER', 'BUILDING_CRASH', 'DEBRIS_MAELSTROM');
      }

      pool = pool.filter(p => p !== this.lastPattern);
      const pick = pool[Math.floor(Math.random() * pool.length)] || 'ACID_BOMBS';
      this.currentPattern = pick; this.lastPattern = pick;
      this.state = 'WINDUP'; this.stateTimer = 0;

      this.isUnblockable = ['ACID_EXPLOSION', 'BOUND_PRESS', 'ACID_RAIN', 'BUILDING_CRASH'].includes(pick);
      this.isParryable = !this.isUnblockable;
      this.comboHitsLeft = (pick === 'DEBRIS_MAELSTROM') ? 2 : 1;

      TP.Sound.bossWarn(this.isUnblockable);
    },

    update(dt, player) {
      const E = TP.Effects, S = TP.Sound;
      this.wobblePhase += 0.08 * dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.2 * dt);

      const p2 = this.phase === 2, spd = p2 ? 1.22 : 1.0;

      if (this.state === 'DEAD') {
        this.stateTimer += dt;
        this.squashX = lerp(this.squashX, 1.8, 0.05); this.squashY = lerp(this.squashY, 0.2, 0.05);
        if (Math.random() < 0.6) E.spawnParticles(this.x + (Math.random() - 0.5) * 140, GY() - 30 - Math.random() * 80, '#44ffaa', 5, 3, 2);
        this.updateCore(); return;
      }

      this.stateTimer += dt * spd;

      if (this.state === 'IDLE') {
        this.squashX = lerp(this.squashX, 1 + Math.sin(this.wobblePhase) * 0.04, 0.15);
        this.squashY = lerp(this.squashY, 1 - Math.sin(this.wobblePhase) * 0.04, 0.15);
        this.jumpY *= 0.85;
        if (this.stateTimer > (p2 ? 14 : 22)) {
          if (Math.abs(player.x - this.x) > 360 && Math.random() < 0.35) { this.state = 'MOVE'; this.stateTimer = 0; }
          else this.chooseAttack(player);
        }
      } else if (this.state === 'MOVE') {
        const dir = player.x < this.x ? -1 : 1; this.facing = dir;
        const hop = Math.abs(Math.sin(this.stateTimer * 0.15));
        this.jumpY = hop * 24;
        this.squashY = 0.85 + hop * 0.25; this.squashX = 1.15 - hop * 0.2;
        this.x = Math.max(150, Math.min(WW() - 150, this.x + dir * (p2 ? 2.4 : 1.8) * dt));
        if (Math.abs(player.x - this.x) < 220 || this.stateTimer > 45) { this.jumpY = 0; this.chooseAttack(player); }

      } else if (this.state === 'PHASE_CHANGE') {
        E.camX = lerp(E.camX, Math.max(0, Math.min(WW() - TP.Const.PW, this.x - TP.Const.PW / 2)), 0.1);
        E.shakeMag = Math.max(E.shakeMag, 3.2);
        if (this.stateTimer < 16 && Math.abs(player.x - this.x) < 210) {
          player.vx = (player.x < this.x ? -1 : 1) * 4.8;
        }
        for (let i = this.absorbAnimItems.length - 1; i >= 0; i--) {
          const item = this.absorbAnimItems[i];
          item.x = lerp(item.x, this.x, 0.075 * dt);
          item.y = lerp(item.y, this.corePos.y, 0.075 * dt);
          item.rot += 0.12 * dt;
          if (Math.hypot(item.x - this.x, item.y - this.corePos.y) < 30) {
            this.absorbedBuildings.push({
              ox: (Math.random() - 0.5) * 145,
              oy: -42 - Math.random() * 110,
              rot: item.rot, type: item.type, phase: Math.random() * 6
            });
            this.absorbAnimItems.splice(i, 1);
            S.slimeSquish(); E.shakeMag = 6;
            this.squashX = 1.18; this.squashY = 0.86;
          }
        }
        this.radiusX = lerp(this.radiusX, 186, 0.045 * dt);
        this.radiusY = lerp(this.radiusY, 188, 0.045 * dt);
        this.squashX = lerp(this.squashX, 1, 0.1); this.squashY = lerp(this.squashY, 1, 0.1);

        if (Math.floor(this.stateTimer) === 90) {
          S.bossRoar(); E.addShockwave(this.corePos.x, this.corePos.y, '#55ff88', 220, 4);
          E.spawnFloatingText(this.x, GY() - 210, 'PHASE 2: 廃墟吸収・超巨大化！！', '#66ff88', 32);
        }
        if (this.stateTimer > 118) {
          this.radiusX = 186; this.radiusY = 188;
          this.state = 'IDLE'; this.stateTimer = 0;
        }

      } else if (this.state === 'STAGGER') {
        this.squashX = lerp(this.squashX, 1.28, 0.15); this.squashY = lerp(this.squashY, 0.65, 0.15);
        this.vx *= 0.85; this.x = Math.max(145, Math.min(WW() - 145, this.x + this.vx * dt));
        if (this.stateTimer > 135) { this.state = 'IDLE'; this.stateTimer = 0; }

      } else if (this.state === 'WINDUP') {
        const t = this.stateTimer, pat = this.currentPattern;
        this.squashX = lerp(this.squashX, 1.16, 0.1); this.squashY = lerp(this.squashY, 0.85, 0.1);

        if (pat === 'WHIP_SWEEP' || pat === 'LONG_TENTACLE') {
          this.whipEnd = { x: this.x - this.facing * 60, y: GY() - 80 };
          if (t >= 28) { this.state = 'ATTACK'; this.stateTimer = 0; S.slimeSquish(); }
        } else if (pat === 'JELLY_HAMMER') {
          if (t >= 34) { this.state = 'ATTACK'; this.stateTimer = 0; S.swordSwing(); }
        } else if (pat === 'ACID_EXPLOSION') {
          this.squashX = lerp(this.squashX, 0.78, 0.15); this.squashY = lerp(this.squashY, 1.25, 0.15);
          if (t >= 34) {
            this.state = 'ATTACK'; this.stateTimer = 0; S.bossSlam(); E.triggerHitStop(6, 7);
            const r = this.radiusX + 55;
            E.addShockwave(this.x, GY() - 16, '#55ff66', r, 4);
            E.spawnParticles(this.x, GY() - 25, '#55ff66', 28, 5, 2.5);
            if (Math.abs(player.x - this.x) < r && player.y > GY() - 110) {
              player.receiveAttack(34, player.x < this.x ? -1 : 1, this.x, GY() - 30, false, this);
            }
            for (let k = -1; k <= 1; k += 2) {
              this.puddles.push({ x: Math.max(40, Math.min(WW() - 40, this.x + k * (this.radiusX + 24))), life: 260 });
            }
          }
        } else if (pat === 'MINI_GEL_RUSH') {
          if (t >= 28) {
            this.state = 'ATTACK'; this.stateTimer = 0; S.slimeSquish();
            const cnt = p2 ? 3 : 2;
            for (let k = 0; k < cnt; k++) {
              this.miniSlimes.push({
                x: this.x + this.facing * (this.radiusX * 0.6),
                y: GY() - 28 - k * 14,
                vx: this.facing * (4.2 + k * 0.6),
                vy: -2.4 - k * 0.7,
                reflected: false, life: 160
              });
            }
          }
        } else if (pat === 'BOUND_PRESS') {
          if (t >= 34) {
            this.state = 'ATTACK'; this.stateTimer = 0; S.slimeSquish();
            this.vy = 7.4; this.vx = (player.x - this.x) * 0.032;
          }
        } else if (pat === 'ACID_BOMBS' || pat === 'RUBBLE_CATAPULT' || pat === 'BUILDING_LAUNCHER') {
          if (t >= 30) {
            this.state = 'ATTACK'; this.stateTimer = 0; S.slimeSquish();
            if (pat === 'ACID_BOMBS') {
              for (let k = -1; k <= 1; k++) {
                const ang = Math.atan2((player.y - 12) - this.corePos.y, player.x - this.corePos.x) + k * 0.16;
                this.projectiles.push({ x: this.corePos.x, y: this.corePos.y, vx: Math.cos(ang) * 4.4, vy: Math.sin(ang) * 4.4 - 0.5, kind: 'acid', reflected: false, life: 160, rot: 0 });
              }
            } else if (pat === 'RUBBLE_CATAPULT') {
              const dx = player.x - this.corePos.x, dy = (player.y - 12) - this.corePos.y;
              const d = Math.hypot(dx, dy) || 1;
              this.projectiles.push({ x: this.corePos.x, y: this.corePos.y - 20, vx: (dx / d) * 5.6, vy: -3.2, kind: 'sign', reflected: false, life: 160, rot: 0 });
            } else {
              for (let k = 0; k < 2; k++) {
                const ang = Math.atan2((player.y - 12) - this.corePos.y, player.x - this.corePos.x) + (k - 0.5) * 0.15;
                this.projectiles.push({ x: this.corePos.x, y: this.corePos.y, vx: Math.cos(ang) * 4.8, vy: Math.sin(ang) * 4.8 - 0.6, kind: 'pillar', reflected: false, life: 160, rot: ang });
              }
            }
          }
        } else if (pat === 'ACID_RAIN') {
          if (t >= 32) {
            this.state = 'ATTACK'; this.stateTimer = 0; S.slimeSquish();
            for (let k = 0; k < 6; k++) {
              this.rainDrops.push({
                x: Math.max(40, Math.min(WW() - 40, player.x + (k - 2.5) * 56 + (Math.random() - 0.5) * 20)),
                y: -20 - k * 24, vy: 3.6, warnTimer: 20 + k * 5
              });
            }
          }
        } else if (pat === 'BUILDING_CRASH') {
          if (t >= 34) {
            this.state = 'ATTACK'; this.stateTimer = 0; S.bossSlam();
            this.fallingWalls.push({ x: Math.max(60, Math.min(WW() - 60, player.x)), y: -90, vy: 0, timer: 0, hitDone: false });
          }
        } else if (pat === 'DEBRIS_MAELSTROM') {
          if (t >= 28) { this.state = 'ATTACK'; this.stateTimer = 0; S.swordSwing(); }
        }

      } else if (this.state === 'ATTACK') {
        const t = this.stateTimer, pat = this.currentPattern;

        if (pat === 'WHIP_SWEEP' || pat === 'LONG_TENTACLE') {
          const reach = pat === 'LONG_TENTACLE' ? 350 : (this.radiusX + 95);
          const p = Math.min(1, t / 11);
          this.whipEnd = {
            x: lerp(this.x - this.facing * 30, this.x + this.facing * reach, p),
            y: GY() - 12 - (pat === 'WHIP_SWEEP' ? Math.sin(p * Math.PI) * 26 : 0)
          };
          if (t >= 3 && t <= 14 && !this.hitPlayerThisAttack) {
            if (pointToSeg(player.x, player.y - 9, this.x, GY() - 42, this.whipEnd.x, this.whipEnd.y) < 16) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(30, this.facing, this.whipEnd.x, this.whipEnd.y, true, this);
            }
          }
          if (t >= 20) { this.state = 'RECOVER'; this.stateTimer = 0; }

        } else if (pat === 'JELLY_HAMMER') {
          const targetX = this.x + this.facing * (this.radiusX + 46);
          const p = Math.min(1, t / 10);
          this.whipEnd = { x: targetX, y: lerp(GY() - this.radiusY - 30, GY() - 10, p * p) };
          if (t >= 6 && t <= 14 && !this.hitPlayerThisAttack) {
            if (Math.hypot(player.x - this.whipEnd.x, (player.y - 10) - this.whipEnd.y) < 34) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(32, this.facing, this.whipEnd.x, this.whipEnd.y, true, this);
            }
          }
          if (Math.floor(t) === 10) { S.bossSlam(); E.addShockwave(this.whipEnd.x, GY(), '#55ffaa', 60, 2); }
          if (t >= 20) { this.state = 'RECOVER'; this.stateTimer = 0; }

        } else if (pat === 'BOUND_PRESS') {
          this.x = Math.max(130, Math.min(WW() - 130, this.x + this.vx * dt));
          this.jumpY += this.vy * dt; this.vy -= 0.28 * dt;
          this.squashX = 0.86; this.squashY = 1.18;
          if (this.jumpY <= 0) {
            this.jumpY = 0; this.squashX = 1.32; this.squashY = 0.68;
            S.bossSlam(); E.triggerHitStop(6, 7);
            const hitR = this.radiusX + 30;
            E.addShockwave(this.x, GY(), '#44ffaa', hitR, 3);
            if (!this.hitPlayerThisAttack && Math.abs(player.x - this.x) < hitR && player.y > GY() - 38) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(36, player.x < this.x ? -1 : 1, this.x, GY() - 20, false, this);
            }
            this.state = 'RECOVER'; this.stateTimer = 0;
          }

        } else if (pat === 'DEBRIS_MAELSTROM') {
          this.squashX = 1.15; this.squashY = 0.9;
          if (t >= 4 && t <= 16 && !this.hitPlayerThisAttack) {
            if (Math.abs(player.x - this.x) < this.radiusX + 52 && player.y > GY() - 140) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(32, player.x < this.x ? -1 : 1, this.x, this.corePos.y, true, this);
            }
          }
          if (t >= 20) {
            if (this.comboHitsLeft > 1) {
              this.comboHitsLeft--; this.hitPlayerThisAttack = false;
              this.state = 'WINDUP'; this.stateTimer = 12; S.bossWarn(false);
            } else { this.state = 'RECOVER'; this.stateTimer = 0; }
          }
        } else {
          if (t >= 18) { this.state = 'RECOVER'; this.stateTimer = 0; }
        }
      } else if (this.state === 'RECOVER') {
        this.isParryable = false; this.isUnblockable = false;
        this.squashX = lerp(this.squashX, 1, 0.14); this.squashY = lerp(this.squashY, 1, 0.14);
        if (this.stateTimer > (p2 ? 12 : 18)) { this.state = 'IDLE'; this.stateTimer = 0; }
      }

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const b = this.projectiles[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.vy += (b.kind === 'sign' ? 0.09 : 0.04) * dt; b.life -= dt; b.rot += 0.1 * dt;
        const r = b.kind === 'pillar' ? 18 : 13;
        if (!b.reflected) {
          if (Math.hypot(player.x - b.x, (player.y - 10) - b.y) < r) {
            player.receiveAttack(b.kind === 'pillar' ? 32 : 24, b.vx > 0 ? 1 : -1, b.x, b.y, true, this, () => {
              b.reflected = true;
              const dx = this.corePos.x - b.x, dy = this.corePos.y - b.y, d = Math.hypot(dx, dy) || 1;
              b.vx = (dx / d) * 8.2; b.vy = (dy / d) * 8.2;
              E.spawnFloatingText(player.x, player.y - 32, 'PARRY RETURN!!', '#55ffaa', 22);
            });
            if (!b.reflected) { E.spawnParticles(b.x, b.y, '#44ffaa', 10, 3, 2); this.projectiles.splice(i, 1); continue; }
          }
        } else if (Math.hypot(b.x - this.corePos.x, b.y - this.corePos.y) < this.corePos.r + 28) {
          const d = b.kind === 'pillar' ? 320 : 240;
          player.registerHit(d, true);
          this.onHit(d, b.x, b.y, true, `コア貫通 ${d}!!`);
          this.projectiles.splice(i, 1); continue;
        }
        if (b.y >= GY() || b.life <= 0) { E.spawnParticles(b.x, Math.min(GY(), b.y), '#44ffaa', 8, 2.5, 2); this.projectiles.splice(i, 1); }
      }

      for (let i = this.miniSlimes.length - 1; i >= 0; i--) {
        const m = this.miniSlimes[i];
        m.x += m.vx * dt; m.y += m.vy * dt; m.vy += 0.22 * dt; m.life -= dt;
        if (m.y >= GY()) { m.y = GY(); m.vy = -3.4; }
        if (!m.reflected) {
          if (Math.hypot(player.x - m.x, (player.y - 10) - (m.y - 7)) < 14) {
            player.receiveAttack(24, m.vx > 0 ? 1 : -1, m.x, m.y - 6, true, this, () => {
              m.reflected = true;
              const dx = this.corePos.x - m.x, dy = this.corePos.y - m.y, d = Math.hypot(dx, dy) || 1;
              m.vx = (dx / d) * 8.5; m.vy = (dy / d) * 8.5;
              E.spawnFloatingText(player.x, player.y - 28, 'SMASH BACK!!', '#ffe055', 22);
            });
            if (!m.reflected) { this.miniSlimes.splice(i, 1); continue; }
          }
        } else if (Math.hypot(m.x - this.corePos.x, m.y - this.corePos.y) < this.corePos.r + 24) {
          player.registerHit(240, true);
          this.onHit(240, m.x, m.y, true, '分裂逆撃 240!!');
          this.miniSlimes.splice(i, 1); continue;
        }
        if (m.life <= 0 || m.x < 0 || m.x > WW()) this.miniSlimes.splice(i, 1);
      }

      for (let i = this.rainDrops.length - 1; i >= 0; i--) {
        const rd = this.rainDrops[i];
        if (rd.warnTimer > 0) rd.warnTimer -= dt;
        else {
          rd.y += rd.vy * dt; rd.vy += 0.16 * dt;
          if (Math.hypot(player.x - rd.x, (player.y - 10) - rd.y) < 12) {
            player.receiveAttack(26, player.x < rd.x ? -1 : 1, rd.x, rd.y, false, this);
            this.rainDrops.splice(i, 1); continue;
          }
          if (rd.y >= GY()) { E.spawnParticles(rd.x, GY(), '#55ff66', 6, 2.5, 1.5); this.rainDrops.splice(i, 1); }
        }
      }

      for (let i = this.fallingWalls.length - 1; i >= 0; i--) {
        const fw = this.fallingWalls[i]; fw.timer += dt;
        if (fw.timer > 26) {
          fw.y += fw.vy * dt; fw.vy += 0.7 * dt;
          if (fw.y >= GY()) {
            fw.y = GY();
            if (!fw.hitDone) {
              fw.hitDone = true; S.bossSlam(); E.triggerHitStop(7, 8);
              E.addShockwave(fw.x, GY(), '#ff4433', 95, 3);
              E.spawnParticles(fw.x, GY() - 8, '#8899aa', 26, 4.5, 2.5);
              if (Math.abs(player.x - fw.x) < 46 && player.y > GY() - 62) {
                player.receiveAttack(38, player.x < fw.x ? -1 : 1, fw.x, GY() - 25, false, this);
              }
            }
            if (fw.timer > 56) this.fallingWalls.splice(i, 1);
          }
        }
      }

      for (let i = this.puddles.length - 1; i >= 0; i--) {
        const pd = this.puddles[i]; pd.life -= dt;
        if (Math.abs(player.x - pd.x) < 24 && player.y >= GY() - 4) player.slowTimer = 18;
        if (pd.life <= 0) this.puddles.splice(i, 1);
      }

      this.updateCore();
    },

    draw(ctx) {
      const gy = GY(), p2 = this.phase === 2;
      const frameIdx = Math.floor(this.wobblePhase * 1.4) & 3;
      const domeSpr = p2 ? domesP2[frameIdx] : domesP1[frameIdx];
      const by = gy - this.jumpY;

      for (const pd of this.puddles) {
        ctx.fillStyle = 'rgba(40, 230, 140, 0.72)'; ctx.fillRect(Math.round(pd.x - 22), gy - 3, 44, 3);
        ctx.fillStyle = '#bbffdd'; ctx.fillRect(Math.round(pd.x - 10), gy - 3, 8, 1);
      }

      for (const fw of this.fallingWalls) {
        if (fw.timer <= 26) {
          const w = 36 + (Math.floor(performance.now() / 50) % 6);
          ctx.fillStyle = 'rgba(255, 45, 30, 0.45)'; ctx.fillRect(Math.round(fw.x - w), 0, w * 2, gy);
          ctx.fillStyle = '#ff2222'; ctx.fillRect(Math.round(fw.x - 42), gy - 4, 84, 4);
        } else {
          ctx.drawImage(bldWall, Math.round(fw.x - 43), Math.round(fw.y - 64));
        }
      }

      for (const rd of this.rainDrops) {
        if (rd.warnTimer > 0) {
          ctx.fillStyle = 'rgba(255, 45, 30, 0.55)'; ctx.fillRect(Math.round(rd.x - 6), 0, 12, gy);
        } else {
          ctx.fillStyle = '#ff3344'; ctx.fillRect(Math.round(rd.x - 4), Math.round(rd.y - 6), 8, 10);
          ctx.fillStyle = '#ffcc88'; ctx.fillRect(Math.round(rd.x - 2), Math.round(rd.y - 4), 4, 6);
        }
      }

      for (const item of this.absorbAnimItems) {
        const s = item.type === 'wall' ? bldWall : (item.type === 'pillar' ? bldPillar : bldSign);
        ctx.save(); ctx.translate(Math.round(item.x), Math.round(item.y)); ctx.rotate(item.rot);
        ctx.drawImage(s, -Math.floor(s.width / 2), -Math.floor(s.height / 2));
        ctx.restore();
      }

      if (this.state === 'ATTACK' && (this.currentPattern === 'WHIP_SWEEP' || this.currentPattern === 'LONG_TENTACLE')) {
        ctx.strokeStyle = '#0c4430'; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(this.x, gy - 42); ctx.lineTo(this.whipEnd.x, this.whipEnd.y); ctx.stroke();
        ctx.strokeStyle = '#55ffbb'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(this.x, gy - 42); ctx.lineTo(this.whipEnd.x, this.whipEnd.y); ctx.stroke();
      } else if (this.state === 'ATTACK' && this.currentPattern === 'JELLY_HAMMER') {
        ctx.fillStyle = '#156644';
        ctx.fillRect(Math.round(this.whipEnd.x - 18), Math.round(this.whipEnd.y - 26), 36, 26);
        ctx.fillStyle = '#66ffbb';
        ctx.fillRect(Math.round(this.whipEnd.x - 15), Math.round(this.whipEnd.y - 23), 30, 20);
      }

      for (const ab of this.absorbedBuildings) {
        const storm = (this.state === 'ATTACK' && this.currentPattern === 'DEBRIS_MAELSTROM') ? 1.55 : 1.0;
        const rot = ab.rot + performance.now() * (storm > 1 ? 0.012 : 0.0012);
        const ax = this.x + ab.ox * storm + Math.sin(performance.now() * 0.002 + ab.phase) * 8;
        const ay = by + ab.oy * storm + Math.cos(performance.now() * 0.0025 + ab.phase) * 6;
        const s = ab.type === 'wall' ? bldWall : (ab.type === 'pillar' ? bldPillar : bldSign);
        ctx.save(); ctx.translate(Math.round(ax), Math.round(ay)); ctx.rotate(rot);
        ctx.drawImage(s, -Math.floor(s.width / 2), -Math.floor(s.height / 2));
        ctx.restore();
      }

      ctx.save();
      if (this.state === 'STAGGER') ctx.filter = 'brightness(1.4)';
      ctx.drawImage(coreSpr, Math.round(this.corePos.x - 22), Math.round(this.corePos.y - 22));
      ctx.restore();

      ctx.save();
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.8)';
      const drawW = Math.round(domeSpr.width * this.squashX);
      const drawH = Math.round(domeSpr.height * this.squashY);
      if (this.state === 'STAGGER') {
        const hw = Math.floor(domeSpr.width / 2);
        const splitGap = 24;
        ctx.globalAlpha = 0.72;
        ctx.drawImage(domeSpr, 0, 0, hw, domeSpr.height, Math.round(this.x - drawW / 2 - splitGap), Math.round(by - drawH), Math.floor(drawW / 2), drawH);
        ctx.drawImage(domeSpr, hw, 0, hw, domeSpr.height, Math.round(this.x + splitGap), Math.round(by - drawH), Math.floor(drawW / 2), drawH);
      } else {
        ctx.drawImage(domeSpr, Math.round(this.x - drawW / 2), Math.round(by - drawH), drawW, drawH);
      }
      ctx.restore();

      if (this.state === 'WINDUP') {
        const tp = ['WHIP_SWEEP', 'LONG_TENTACLE'].includes(this.currentPattern) ? this.whipEnd : this.corePos;
        TP.BossUtil.drawWindupCross(ctx, tp.x, tp.y, this.isUnblockable);
      }

      for (const b of this.projectiles) {
        if (b.kind === 'pillar' || b.kind === 'sign') {
          const s = b.kind === 'pillar' ? bldPillar : bldSign;
          ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y)); ctx.rotate(b.rot);
          ctx.drawImage(s, -Math.floor(s.width / 2), -Math.floor(s.height / 2));
          ctx.strokeStyle = b.reflected ? '#66ffff' : '#ffe044'; ctx.lineWidth = 1.5;
          ctx.strokeRect(-Math.floor(s.width / 2), -Math.floor(s.height / 2), s.width, s.height);
          ctx.restore();
        } else {
          ctx.fillStyle = b.reflected ? '#66ffff' : '#ffe044';
          ctx.beginPath(); ctx.arc(Math.round(b.x), Math.round(b.y), 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.x - 2), Math.round(b.y - 2), 4, 4);
        }
      }

      for (const m of this.miniSlimes) {
        ctx.save();
        ctx.translate(Math.round(m.x), Math.round(m.y));
        ctx.scale(m.vx >= 0 ? 1 : -1, 1);
        ctx.drawImage(miniSpr, -10, -16);
        ctx.strokeStyle = m.reflected ? '#66ffff' : '#ffe044'; ctx.lineWidth = 1;
        ctx.strokeRect(-10, -15, 20, 15);
        ctx.restore();
      }
    }
  };
})();