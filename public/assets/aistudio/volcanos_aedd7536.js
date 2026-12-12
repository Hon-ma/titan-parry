window.TP = window.TP || {};
TP.Bosses = TP.Bosses || {};

TP.Bosses.volcanos = (function () {
  const GY = () => TP.Const.GROUND_Y;
  const WW = () => TP.Const.WORLD_W;
  const lerp = TP.BossUtil.lerp;
  const pointToSeg = TP.BossUtil.pointToSeg;

  let spritesP1 = null, spritesP2 = null;

  function buildSprites(phase2) {
    const P = TP.PixelArt;
    const shades = phase2
      ? [ [26, 16, 28], [48, 28, 40], [84, 48, 60], [134, 82, 92] ]
      : [ [22, 27, 46], [40, 49, 76], [72, 88, 126], [122, 146, 192] ];
    const glowCol = phase2 ? [255, 76, 36] : [76, 212, 255];
    const brightCol = phase2 ? [255, 228, 145] : [220, 252, 255];
    const opt = (cracks) => ({ shades, glowCol, brightCol, cracks });

    const head = P.buildPart(80, 74, (x, y, w) => {
      const cx = x - w / 2;
      if (y < 38 && Math.abs(cx) > 15 && Math.abs(cx) < 37) {
        const distOut = Math.abs(cx) - 15;
        const hornY = 34 - Math.pow(distOut, 1.15) * 1.15;
        if (y >= hornY - 7 && y <= hornY + 6) {
          if (distOut > 15) return { type: 'GOLD', shade: 0.9 - y / 50 };
          return { shade: 0.88 - y / 40 };
        }
      }
      if (y >= 6 && y <= 24 && Math.abs(cx) <= Math.max(1, (y - 6) * 0.45)) return { type: 'GOLD', shade: 0.9 - Math.abs(cx) / 10 };
      if (y >= 20 && y <= 66) {
        const halfW = y < 40 ? 22 + (y - 20) * 0.25 : 27 - (y - 40) * 0.52;
        if (Math.abs(cx) <= halfW) {
          if (y >= 22 && y <= 26 && Math.abs(cx) > 6 && Math.abs(cx) < 18) return { type: 'GOLD', shade: 0.78 };
          if (y >= 26 && y <= 33 && Math.abs(cx) <= 2) return { type: 'GLOW', bright: true };
          if (y >= 50 && y <= 60 && Math.abs(cx) < 13 && Math.abs(cx) % 4 === 0) return { shade: 0.06 };
          return { shade: 0.92 - Math.abs(cx) / 40 - (y - 20) / 85 };
        }
      }
      return null;
    }, opt([{ x: 28, y: 30, dx: 0.4, dy: 1, len: 16, glow: phase2 }]));

    const torso = P.buildPart(144, 136, (x, y, w) => {
      const cx = x - w / 2, t = Math.max(0, Math.min(1, (y - 12) / 112));
      const halfW = 64 * (1 - t) + 38 * t;
      if (y >= 12 && y <= 126 && Math.abs(cx) <= halfW) {
        const cd = Math.hypot(cx, y - 58);
        if (cd < 16) return { type: 'GLOW', bright: cd < 7 };
        if (cd < 23 && cd >= 18) return { type: 'GOLD', shade: 0.92 - Math.abs(cx) / 40 };
        if (y >= 12 && y <= 22 && Math.abs(cx) < 34) return { type: 'GOLD', shade: 0.85 - Math.abs(cx) / 50 };
        if (Math.abs(Math.abs(cx) - 36) < 2 && y > 26 && y < 80) return { type: 'GLOW', bright: false };
        const rib = (y > 86 && y % 9 < 3) ? -0.18 : 0;
        return { shade: 0.9 - Math.abs(cx) / 92 - t * 0.35 + rib };
      }
      return null;
    }, opt([
      { x: 40, y: 34, dx: 0.6, dy: 0.9, len: 34, glow: true },
      { x: 102, y: 34, dx: -0.6, dy: 0.9, len: 34, glow: true },
      { x: 54, y: 92, dx: 0.7, dy: 0.8, len: 22, glow: phase2 }
    ]));

    const pauldron = P.buildPart(68, 64, (x, y, w) => {
      const cx = x - w / 2;
      if (y < 24 && x > 14 && x < 28 && y > 24 - (x - 14) * 1.6) return { shade: 0.92 - y / 40 };
      if (y < 20 && x > 36 && x < 52 && y > 20 - (52 - x) * 1.4) return { type: 'GOLD', shade: 0.9 };
      if (y >= 18 && y <= 56) {
        const hw = 28 - Math.max(0, y - 34) * 0.45;
        if (Math.abs(cx) <= hw) {
          if (y >= 46 && y <= 51) return { type: 'GOLD', shade: 0.85 };
          if (y >= 30 && y <= 34 && Math.abs(cx) < 16) return { type: 'GLOW', bright: false };
          return { shade: 0.92 - Math.abs(cx) / 42 - (y - 18) / 70 };
        }
      }
      return null;
    }, opt());

    const legs = P.buildPart(124, 90, (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 4 && y <= 25 && Math.abs(cx) <= 46) {
        if (Math.abs(cx) < 8 && y > 8 && y < 20) return { type: 'GOLD', shade: 0.92 };
        return { shade: 0.78 - Math.abs(cx) / 70 };
      }
      if (y > 20 && y <= 86) {
        const inL = x >= 10 && x <= 48, inR = x >= 76 && x <= 114;
        if (inL || inR) {
          const lx = inL ? (x - 29) : (x - 95);
          const knee = (y >= 44 && y <= 54) ? 0.22 : 0;
          if (y >= 47 && y <= 51 && Math.abs(lx) < 8) return { type: 'GLOW', bright: false };
          if (y >= 78) return { type: 'GOLD', shade: 0.8 };
          return { shade: 0.82 - Math.abs(lx) / 30 - (y / 140) + knee };
        }
      }
      return null;
    }, opt());

    const armSeg = P.buildPart(36, 78, (x, y, w) => {
      const cx = Math.abs(x - w / 2);
      if (y >= 4 && y <= 74 && cx <= 13 - Math.abs(y - 39) * 0.08) {
        if (y % 12 === 0 && cx < 8) return { type: 'GLOW', bright: false };
        return { shade: 0.86 - cx / 20 - (y / 130) };
      }
      return null;
    }, opt());

    const fist = P.buildPart(64, 66, (x, y, w) => {
      const dx = x - w / 2, dy = y - 28;
      if (y >= 46 && y <= 62) {
        if (Math.abs(dx + 14) < 4 - (y - 46) * 0.2 || Math.abs(dx) < 4 - (y - 46) * 0.2 || Math.abs(dx - 14) < 4 - (y - 46) * 0.2) {
          return { type: 'GOLD', shade: 0.92 - (y - 46) / 30 };
        }
      }
      if (Math.abs(dx) <= 23 && Math.abs(dy) <= 20) {
        if (Math.abs(dx) < 16 && dy > 8 && dy < 14) return { type: 'GLOW', bright: phase2 };
        return { shade: 0.92 - (dx + 24) / 70 - (dy + 22) / 75 };
      }
      return null;
    }, opt([{ x: 20, y: 18, dx: 0.6, dy: 0.8, len: 18, glow: phase2 }]));

    const greatsword = P.buildPart(46, 172, (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 4 && y <= 24 && Math.abs(cx) <= 4) return { shade: 0.65 };
      if (y >= 4 && y <= 10 && Math.abs(cx) <= 7) return { type: 'GOLD', shade: 0.9 };
      if (y >= 24 && y <= 34 && Math.abs(cx) <= 19 - Math.abs(y - 29) * 0.8) return { type: 'GOLD', shade: 0.92 - Math.abs(cx) / 28 };
      if (y > 34 && y <= 164) {
        let halfW = 13;
        if (y > 134) halfW = Math.max(1, 13 - (y - 134) * 0.44);
        if (y > 46 && y < 130 && (y % 14 < 4) && Math.abs(cx) > 10) return null;
        if (Math.abs(cx) <= halfW) {
          if (Math.abs(cx) <= 2 && y > 40 && y < 144) return { type: 'GLOW', bright: true };
          if (Math.abs(cx) > halfW - 4) return { shade: 0.98 };
          return { shade: 0.78 - Math.abs(cx) / 25 };
        }
      }
      return null;
    }, opt());

    const tablet = P.buildPart(22, 36, (x, y) => {
      if (x >= 3 && x <= 18 && y >= 3 && y <= 32) {
        if (Math.abs(x - 10.5) < 1.5 && y > 8 && y < 27) return { type: 'GLOW', bright: true };
        return { shade: 0.85 - (x / 30) - (y / 50) };
      }
      return null;
    }, opt());

    const boulder = P.buildPart(24, 24, (x, y) => {
      const d = Math.hypot(x - 12, y - 12);
      if (d <= 9.5 + Math.sin(x * 0.7) * 1.2) return { shade: 0.8 - d / 16 };
      return null;
    }, { shades: [ [26, 16, 28], [48, 28, 40], [84, 48, 60], [134, 82, 92] ] });

    return { head, torso, pauldron, legs, armSeg, fist, greatsword, tablet, boulder };
  }

  return {
    id: 'volcanos',
    name: '深淵の鉄巨人 ヴォルカノス',
    subName: 'ANCIENT COLOSSUS',
    stageTheme: 'ruins',
    phase2Label: '第2形態：深淵翼覚醒',
    desc: '明確な構えから重い一撃を繰り出す黒鉄の巨像。懐へ潜り込む回避やパリィで理を読み切り、確反の溜め斬りを叩き込め！',
    color: '#44bbff',
    p2Color: '#ff5533',

    x: 680, y: 238, jumpY: 0, vx: 0, facing: -1,
    hp: 5800, delayedHp: 5800, maxHp: 5800,
    posture: 0, maxPosture: 170, postureDelay: 0, fatalTaken: false,
    partBreaker: null,
    phase: 1, state: 'IDLE', stateTimer: 0,
    windupDur: 30, recoverDur: 20, swordStuck: false,
    currentPattern: '', lastPattern: '',
    isParryable: false, isUnblockable: false, hitPlayerThisAttack: false,
    breathPhase: 0, armAngleFist: 1.9, armAngleSword: 1.25, swordRot: 0.35,
    fistPos: { x: 600, y: 170, r: 24 }, fistShoulderPos: { x: 630, y: 90 },
    swordHandPos: { x: 720, y: 150 }, swordTipPos: { x: 620, y: 210 }, swordMidPos: { x: 670, y: 180 },
    headPos: { x: 680, y: 52, r: 24 }, corePos: { x: 680, y: 122, r: 20 },
    bodyDropY: 0, laserAngle: 0, laserActive: false, meteorTargetX: 480, closeTicks: 0,
    shockProjectiles: [], swordWaves: [], boulders: [], debris: [], swordTrail: [],
    hitFlash: 0, comboHitsLeft: 0,

    initSprites() {
      if (!spritesP1) { spritesP1 = buildSprites(false); spritesP2 = buildSprites(true); }
    },
    localToWorld(lx, ly) { return { x: this.x + lx * (-this.facing), y: ly }; },
    isDead() { return this.state === 'DEAD'; },
    isDeathDone() { return this.state === 'DEAD' && this.stateTimer > 95; },
    getFocusX() { return this.x; },
    getHudInfo() {
      return {
        name: this.name,
        p2Title: this.phase === 2 ? `【${this.phase2Label}】` : '',
        hp: this.hp, delayedHp: this.delayedHp, maxHp: this.maxHp,
        posture: this.posture, maxPosture: this.maxPosture,
        phase: this.phase
      };
    },

    reset() {
      this.initSprites();
      this.x = 680; this.y = GY(); this.jumpY = 0; this.vx = 0; this.facing = -1;
      this.hp = this.maxHp; this.delayedHp = this.maxHp;
      this.posture = 0; this.maxPosture = 170; this.postureDelay = 0; this.fatalTaken = false;
      this.partBreaker = TP.BossUtil.createPartBreaker({
        HEAD: { hp: 520, label: '角破壊（弱点露出＆レーザー短縮）' },
        SWORD: { hp: 620, label: '大剣破損（剣火力ダウン）' }
      });
      this.phase = 1; this.state = 'IDLE'; this.stateTimer = 18;
      this.windupDur = 30; this.recoverDur = 20; this.swordStuck = false;
      this.currentPattern = ''; this.lastPattern = '';
      this.isParryable = false; this.isUnblockable = false;
      this.bodyDropY = 0; this.laserActive = false; this.closeTicks = 0;
      this.shockProjectiles = []; this.swordWaves = []; this.boulders = [];
      this.debris = []; this.swordTrail = [];
      this.hitFlash = 0; this.comboHitsLeft = 0;
      this.updateParts();
    },

    setupMovie() {
      this.reset();
      this.jumpY = 300;
      this.bodyDropY = 30;
      this.updateParts();
    },

    updateMovie(t, flags) {
      const E = TP.Effects, S = TP.Sound;
      this.breathPhase += 0.035;
      if (t < 70) {
        E.camX = lerp(E.camX, 400, 0.045);
      } else if (t < 95) {
        E.camX = lerp(E.camX, 400, 0.1);
        this.jumpY = Math.max(0, this.jumpY - 14);
        if (this.jumpY === 0 && !flags.landed) {
          flags.landed = true; S.bossSlam(); E.shakeMag = 8;
          E.addShockwave(this.x, GY(), '#66ccff', 160, 4);
          E.spawnParticles(this.x, GY(), '#7799bb', 34, 4.5, 2.5, 0.12);
        }
      } else if (t < 145) {
        this.bodyDropY = lerp(this.bodyDropY, 0, 0.06);
        this.armAngleFist = lerp(this.armAngleFist, 1.88, 0.08);
        this.armAngleSword = lerp(this.armAngleSword, 1.24, 0.08);
      } else if (t < 235) {
        if (!flags.eyeFlashed) {
          flags.eyeFlashed = true; S.eyeFlash();
          E.spawnParticles(this.headPos.x, this.headPos.y, '#66ffff', 22, 4.2, 2, 0.02);
        }
        if (t >= 165 && !flags.roared) {
          flags.roared = true; S.bossRoar(); E.shakeMag = 5.5;
          E.addShockwave(this.corePos.x, this.corePos.y, '#44ccff', 190, 3);
        }
        this.bodyDropY = 0;
      } else if (t < 275) {
        const targetCam = Math.max(0, Math.min(WW() - TP.Const.PW, (TP.Player.x * 0.55 + this.x * 0.45) - TP.Const.PW / 2));
        E.camX = lerp(E.camX, targetCam, 0.12);
      } else {
        return true;
      }
      this.updateParts();
      return false;
    },

    updateParts() {
      const b = Math.sin(this.breathPhase) * 3;
      const drop = this.bodyDropY - this.jumpY;
      this.headPos.x = this.x; this.headPos.y = GY() - 186 + b + drop;
      this.corePos.x = this.x; this.corePos.y = GY() - 118 + b * 0.7 + drop;
      const fSX = -52, fSY = GY() - 144 + b + drop;
      const sSX = +50, sSY = GY() - 144 + b + drop;
      if (this.state === 'IDLE' || this.state === 'MOVE') {
        this.armAngleFist = 1.88 + Math.sin(this.breathPhase * 0.8) * 0.1;
        this.armAngleSword = 1.24 - Math.sin(this.breathPhase * 0.8) * 0.1;
        this.swordRot = -0.35 + Math.sin(this.breathPhase * 0.8) * 0.08;
      }
      const armLen = 112;
      const lFistX = fSX + Math.cos(this.armAngleFist) * armLen;
      const lFistY = Math.min(GY() - 10 - this.jumpY, fSY + Math.sin(this.armAngleFist) * armLen);
      this.fistShoulderPos = this.localToWorld(fSX, fSY);
      this.fistPos.x = this.x + lFistX * (-this.facing); this.fistPos.y = lFistY;

      const lSwX = sSX + Math.cos(this.armAngleSword) * armLen;
      const lSwY = Math.min(GY() - 12 - this.jumpY, sSY + Math.sin(this.armAngleSword) * armLen);
      this.swordHandPos = this.localToWorld(lSwX, lSwY);
      const swDirX = -Math.sin(this.swordRot), swDirY = Math.cos(this.swordRot);
      this.swordMidPos = this.localToWorld(lSwX + swDirX * 72, lSwY + swDirY * 72);
      this.swordTipPos = this.localToWorld(lSwX + swDirX * 142, lSwY + swDirY * 142);
    },

    getWireTargets() {
      return [
        { x: this.headPos.x, y: this.headPos.y, type: 'BOSS_HEAD' },
        { x: this.corePos.x, y: this.corePos.y, type: 'BOSS_CORE' },
        { x: this.x - 44 * this.facing, y: this.corePos.y - 26, type: 'BOSS_SHOULDER' }
      ];
    },

    getHitTargets() {
      if (this.jumpY > 80) return [];
      const headBroken = this.partBreaker && this.partBreaker.isBroken('HEAD');
      const list = [
        { id: 'HEAD', x: this.headPos.x, y: this.headPos.y, r: this.headPos.r + 4, mult: headBroken ? 1.9 : 1.7, crit: true },
        { id: 'CORE', x: this.corePos.x, y: this.corePos.y, r: this.corePos.r + 3, mult: 1.55, crit: true }
      ];
      if (this.swordMidPos.y > GY() - 120) {
        list.push({ id: 'SWORD', x: this.swordMidPos.x, y: this.swordMidPos.y, r: 22, mult: 1.0, crit: false });
      }
      list.push(
        { id: 'BODY', x: this.x, y: GY() - 108 + this.bodyDropY, r: 44, mult: 0.72, crit: false },
        { id: 'LOWER', x: this.x, y: GY() - 36, r: 40, mult: 0.42, crit: false, postureMult: 0.35 }
      );
      return list;
    },

    isFatalReady() {
      return this.state === 'STAGGER' && !this.fatalTaken;
    },

    getFatalPos() {
      return { x: this.corePos.x, y: this.corePos.y };
    },

    addPosture(amount) {
      if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'PHASE_CHANGE') return;
      this.postureDelay = 120;
      this.posture = Math.min(this.maxPosture, this.posture + amount);
      if (this.posture >= this.maxPosture) {
        this.posture = 0;
        this.fatalTaken = false;
        this.state = 'STAGGER';
        this.stateTimer = 0;
        this.isParryable = false;
        this.isUnblockable = false;
        this.laserActive = false;
        this.swordStuck = false;
        this.comboHitsLeft = 0;
        TP.Sound.bossSlam();
        TP.Effects.triggerHitStop(9, 6.5);
        TP.Effects.triggerZoom(1.08, 14);
        TP.Effects.addShockwave(this.corePos.x, this.corePos.y, '#ffe055', 135, 3);
        TP.Effects.spawnFloatingText(this.headPos.x, this.headPos.y - 16, 'STANCE BROKEN!! 致命チャンス！', '#ffe055', 28);
      }
    },

    updatePosture(dt) {
      if (this.state !== 'STAGGER' && this.state !== 'DEAD') {
        if (this.postureDelay > 0) this.postureDelay -= dt;
        else if (this.posture > 0) this.posture = Math.max(0, this.posture - 0.22 * dt);
      }
    },

    onFatalHit() {
      this.fatalTaken = true;
      this.posture = 0;
      this.stateTimer = Math.max(this.stateTimer, 118);
    },

    onHeavyFlinch(knockDir) {
      if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'PHASE_CHANGE') return;
      const smallMoves = ['QUICK_FIST', 'SWORD_SWEEP'];
      const interruptibleWindup = (this.state === 'WINDUP' && smallMoves.includes(this.currentPattern) && this.stateTimer < this.windupDur * 0.5);
      if (this.state === 'IDLE' || this.state === 'MOVE' || interruptibleWindup) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.recoverDur = 24;
        this.isParryable = false;
        this.isUnblockable = false;
        this.vx = knockDir * 1.8;
        TP.Effects.spawnFloatingText(this.headPos.x, this.headPos.y - 18, 'FLINCH!!', '#ffdd55', 22);
      }
    },

    onHit(dmg, hitX, hitY, isCrit, label, targetRef, partId) {
      if (this.state === 'DEAD') return;
      const E = TP.Effects, S = TP.Sound;
      if (this.state === 'STAGGER') dmg = Math.round(dmg * 1.45);
      this.hp = Math.max(0, this.hp - dmg);
      this.hitFlash = 5;
      S.hit(isCrit);
      E.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#66e0ff', isCrit ? 16 : 8, isCrit ? 4.2 : 2.8, isCrit ? 2.5 : 1.5);
      E.spawnFloatingText(hitX + (Math.random() - 0.5) * 14, hitY - 8, label || `${dmg}${isCrit ? '!' : ''}`, isCrit ? '#ffdd44' : '#ffffff', isCrit ? 26 : 18);

      if (this.partBreaker && (partId === 'HEAD' || partId === 'SWORD')) {
        const brokenNow = this.partBreaker.damage(partId, dmg, hitX, hitY);
        if (brokenNow && this.state !== 'STAGGER' && this.state !== 'PHASE_CHANGE') {
          this.state = 'RECOVER';
          this.stateTimer = 0;
          this.recoverDur = 48;
          this.isParryable = false;
          this.isUnblockable = false;
          this.laserActive = false;
          this.addPosture(45);
        }
      }

      if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.hp > 0) {
        this.phase = 2; this.state = 'PHASE_CHANGE'; this.stateTimer = 0;
        this.maxPosture = 210; this.posture = 0;
        this.isParryable = false; this.isUnblockable = false; this.laserActive = false; this.jumpY = 0;
        this.swordStuck = false;
        S.bossSlam(); E.triggerHitStop(10, 6); E.triggerFlash(0.5, '#ff3322');
        E.addShockwave(this.corePos.x, this.corePos.y, '#ff4422', 180, 3);
        E.spawnFloatingText(this.x, this.headPos.y - 16, 'PHASE 2: 深淵翼覚醒！', '#ff5533', 32);
      }
      if (this.hp <= 0) {
        this.state = 'DEAD'; this.stateTimer = 0; this.laserActive = false; this.jumpY = 0;
        E.triggerSlowMo(50, 0.25); E.triggerFlash(0.7, '#ffffff');
        E.triggerHitStop(14, 8); S.ultimate(true);
        E.addShockwave(this.corePos.x, this.corePos.y, '#ffaa33', 220, 4);
      }
    },

    onParried(knockDir) {
      this.addPosture(55);
      if (this.state === 'STAGGER') return;

      if ((this.currentPattern === 'CROSS_COMBO' || this.currentPattern === 'TRIPLE_FRENZY') && this.comboHitsLeft > 1) {
        this.hitFlash = 5;
      } else {
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.recoverDur = 32;
        this.isParryable = false;
        this.isUnblockable = false;
        this.vx = knockDir * 1.4;
        TP.Effects.spawnFloatingText(this.headPos.x, this.headPos.y - 12, 'PARRIED! (体幹削り)', '#ffe066', 22);
      }
    },

    isPlayerInFront(player, backMargin = -18) {
      return (player.x - this.x) * this.facing >= backMargin;
    },

    chooseAttack(player) {
      this.facing = player.x < this.x ? -1 : 1;
      this.hitPlayerThisAttack = false;
      this.swordStuck = false;
      this.swordTrail = [];
      const dist = Math.abs(player.x - this.x), p2 = this.phase === 2;
      let pool = [];

      const playerInAir = (player.y < GY() - 38);
      if (playerInAir && dist < 185 && Math.random() < 0.78) {
        pool.push('ANTI_AIR_SLASH', 'ANTI_AIR_PULSE', 'ANTI_AIR_SLASH');
      } else if (dist < 62 && this.closeTicks > 24) {
        pool.push('SHOCK_BURST', 'SHOCK_BURST', 'STOMP');
      } else if (dist <= 190) {
        pool.push('QUICK_FIST', 'SWORD_SWEEP', 'DELAY_SLAM', 'STOMP');
        pool.push(p2 ? 'TRIPLE_FRENZY' : 'CROSS_COMBO');
        if (p2) pool.push('METEOR_DROP', 'LASER', 'DELAY_SLAM');
      } else {
        pool.push('THRUST_CHARGE', 'THRUST_CHARGE', 'SWORD_SWEEP', 'STOMP');
        if (p2) pool.push('LASER', 'METEOR_DROP');
      }

      pool = pool.filter(p => p !== this.lastPattern);
      if (pool.length === 0) pool = [dist <= 190 ? 'DELAY_SLAM' : 'THRUST_CHARGE'];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.currentPattern = pick; this.lastPattern = pick;
      this.state = 'WINDUP'; this.stateTimer = 0;

      this.isUnblockable = ['STOMP', 'LASER', 'METEOR_DROP', 'ANTI_AIR_PULSE', 'SHOCK_BURST'].includes(pick);
      this.isParryable = !this.isUnblockable;
      this.comboHitsLeft = pick === 'CROSS_COMBO' ? 2 : (pick === 'TRIPLE_FRENZY' ? 3 : 1);

      const timingMap = {
        QUICK_FIST:    { w: 25, r: 18 },
        SHOCK_BURST:   { w: 28, r: 24 },
        SWORD_SWEEP:   { w: 30, r: 24 },
        DELAY_SLAM:    { w: 54, r: 46 },
        CROSS_COMBO:   { w: 26, r: 38 },
        TRIPLE_FRENZY: { w: 24, r: 44 },
        THRUST_CHARGE: { w: 36, r: 38 },
        STOMP:         { w: 36, r: 28 },
        LASER:         { w: 46, r: 32 },
        METEOR_DROP:   { w: 34, r: 68 },
        ANTI_AIR_SLASH:{ w: 22, r: 24 },
        ANTI_AIR_PULSE:{ w: 26, r: 24 }
      };
      const tm = timingMap[pick] || { w: 30, r: 24 };
      this.windupDur = p2 ? Math.round(tm.w * 0.9) : tm.w;
      this.recoverDur = tm.r;

      if (pick === 'SHOCK_BURST') this.closeTicks = 0;
      if (pick === 'METEOR_DROP') {
        this.meteorTargetX = Math.max(85, Math.min(WW() - 85, player.x));
      }
      TP.Sound.bossWarn(this.isUnblockable);
    },

    finishCombo(player) {
      if (this.comboHitsLeft > 1) {
        this.comboHitsLeft--; this.hitPlayerThisAttack = false;
        this.facing = player.x < this.x ? -1 : 1;
        this.state = 'WINDUP'; this.stateTimer = 0;
        this.windupDur = (this.currentPattern === 'TRIPLE_FRENZY' && this.comboHitsLeft === 1) ? 26 : 18;
        TP.Sound.bossWarn(false);
      } else {
        this.state = 'RECOVER'; this.stateTimer = 0;
      }
    },

    swordDamageMult() {
      return (this.partBreaker && this.partBreaker.isBroken('SWORD')) ? 0.85 : 1.0;
    },

    update(dt, player) {
      const E = TP.Effects, S = TP.Sound;
      this.breathPhase += 0.045 * dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 5.2 * dt);

      if (Math.abs(player.x - this.x) < 58 && player.y > GY() - 75 && this.state !== 'STAGGER' && this.state !== 'DEAD') this.closeTicks += dt;
      else this.closeTicks = Math.max(0, this.closeTicks - 0.5 * dt);

      const p2 = this.phase === 2, spdScale = p2 ? 1.15 : 1.0;
      const swMult = this.swordDamageMult();

      if (this.state === 'DEAD') {
        this.stateTimer += dt;
        this.bodyDropY = Math.min(82, this.stateTimer * 1.1);
        if (Math.random() < 0.6) E.spawnParticles(this.x + (Math.random() - 0.5) * 80, GY() - 50 - Math.random() * 90, '#ff8833', 5, 3, 2);
        this.updateParts(); return;
      }

      this.stateTimer += dt * spdScale;

      if (this.state === 'IDLE') {
        this.bodyDropY *= 0.88; this.jumpY *= 0.85; this.swordStuck = false;
        this.facing = player.x < this.x ? -1 : 1;
        if (this.stateTimer > (p2 ? 15 : 22)) {
          if (Math.abs(player.x - this.x) > 210 && Math.random() < 0.45) { this.state = 'MOVE'; this.stateTimer = 0; }
          else this.chooseAttack(player);
        }

      } else if (this.state === 'MOVE') {
        const dir = player.x < this.x ? -1 : 1; this.facing = dir;
        this.x = Math.max(85, Math.min(WW() - 85, this.x + dir * (p2 ? 2.5 : 1.9) * dt));
        if (Math.abs(player.x - this.x) < 150 || this.stateTimer > 40) this.chooseAttack(player);

      } else if (this.state === 'PHASE_CHANGE') {
        E.camX = lerp(E.camX, Math.max(0, Math.min(WW() - TP.Const.PW, this.x - TP.Const.PW / 2)), 0.1);
        this.bodyDropY = Math.sin(this.stateTimer * 0.35) * 4;
        this.armAngleSword = lerp(this.armAngleSword, -1.65, 0.12);
        this.swordRot = lerp(this.swordRot, 3.0, 0.12);
        if (this.stateTimer < 18 && Math.abs(player.x - this.x) < 175) player.vx = (player.x < this.x ? -1 : 1) * 4.5;
        if (Math.floor(this.stateTimer) === 48) {
          S.bossRoar(); E.shakeMag = 7;
          E.addShockwave(this.corePos.x, this.corePos.y, '#ff4422', 220, 4);
          E.spawnParticles(this.corePos.x, this.corePos.y, '#ff5522', 36, 5.5, 2.5);
        }
        if (this.stateTimer > 88) { this.bodyDropY = 0; this.state = 'IDLE'; this.stateTimer = 0; }

      } else if (this.state === 'STAGGER') {
        this.bodyDropY = lerp(this.bodyDropY, 72, 0.22);
        this.armAngleFist = lerp(this.armAngleFist, 2.45, 0.2);
        this.armAngleSword = lerp(this.armAngleSword, 0.85, 0.2);
        this.swordRot = lerp(this.swordRot, -0.7, 0.2);
        this.vx *= 0.85; this.x = Math.max(85, Math.min(WW() - 85, this.x + this.vx * dt));
        if (this.stateTimer > 145) {
          this.fatalTaken = false;
          this.state = 'IDLE'; this.stateTimer = 0;
        }

      } else if (this.state === 'WINDUP') {
        const t = this.stateTimer, pat = this.currentPattern, wd = this.windupDur;

        if (pat === 'DELAY_SLAM') {
          this.armAngleSword = lerp(this.armAngleSword, -1.85, 0.18);
          this.swordRot = lerp(this.swordRot, 3.05, 0.18);
          if (t >= wd * 0.42 && t < wd * 0.9) {
            this.bodyDropY = lerp(this.bodyDropY, -10, 0.14);
            if (Math.random() < 0.45) E.spawnParticles(this.swordTipPos.x, this.swordTipPos.y, '#ffe066', 1, 1.8, 1.5);
          }
          if (t >= wd) { this.state = 'ATTACK'; this.stateTimer = 0; S.swordSwing(); }

        } else if (pat === 'SWORD_SWEEP' || (pat === 'CROSS_COMBO' && this.comboHitsLeft === 1) || (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 2)) {
          this.armAngleSword = lerp(this.armAngleSword, -0.35, 0.18);
          this.swordRot = lerp(this.swordRot, -1.7, 0.18);
          if (t >= wd) { this.state = 'ATTACK'; this.stateTimer = 0; S.swordSwing(); }

        } else if (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 1) {
          this.armAngleSword = lerp(this.armAngleSword, -1.78, 0.18);
          this.swordRot = lerp(this.swordRot, 2.85, 0.18);
          if (t >= wd) { this.state = 'ATTACK'; this.stateTimer = 0; S.swordSwing(); }

        } else if (pat === 'QUICK_FIST' || (pat === 'CROSS_COMBO' && this.comboHitsLeft === 2) || (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 3)) {
          this.armAngleFist = lerp(this.armAngleFist, -1.55, 0.22);
          if (t >= wd) { this.state = 'ATTACK'; this.stateTimer = 0; }

        } else if (pat === 'THRUST_CHARGE') {
          this.armAngleSword = lerp(this.armAngleSword, 0.2, 0.18);
          this.swordRot = lerp(this.swordRot, 1.57, 0.2);
          this.bodyDropY = lerp(this.bodyDropY, 16, 0.16);
          if (Math.random() < 0.4) E.spawnParticles(this.swordTipPos.x, GY() - 4, '#ffaa44', 1, 2, 1.5);
          if (t >= wd) { this.state = 'ATTACK'; this.stateTimer = 0; S.swordSwing(); }

        } else if (pat === 'SHOCK_BURST') {
          this.bodyDropY = lerp(this.bodyDropY, 18, 0.2);
          if (t >= wd) {
            this.state = 'ATTACK'; this.stateTimer = 0;
            S.bossSlam(); E.triggerHitStop(7, 8);
            E.addShockwave(this.x, GY() - 24, '#ff3322', 118, 4);
            E.spawnParticles(this.x, GY() - 24, '#ff5533', 28, 5.5, 2.5);
            if (Math.abs(player.x - this.x) < 105 && player.y > GY() - 90) {
              player.receiveAttack(36, player.x < this.x ? -1 : 1, this.x, GY() - 24, false, this);
            }
          }

        } else if (pat === 'STOMP') {
          this.bodyDropY = lerp(this.bodyDropY, -16, 0.16);
          if (t >= wd) {
            this.state = 'ATTACK'; this.stateTimer = 0; S.bossSlam(); E.triggerHitStop(5, 6);
            E.addShockwave(this.x, GY(), '#ff3322', 110, 3);
            if (Math.abs(player.x - this.x) < 92 && player.y > GY() - 32) {
              player.receiveAttack(30, player.x < this.x ? -1 : 1, this.x, GY() - 12, false, this);
            }
            this.shockProjectiles.push({ x: this.x - 16, vx: -5.0, life: 140 });
            this.shockProjectiles.push({ x: this.x + 16, vx: 5.0, life: 140 });
            for (let i = 0; i < 6; i++) this.debris.push({ x: Math.max(40, Math.min(WW() - 40, player.x + (Math.random() - 0.5) * 320)), y: -15 - Math.random() * 45, vy: 2 + Math.random() * 1.5, r: 6 });
          }

        } else if (pat === 'LASER') {
          this.armAngleFist = lerp(this.armAngleFist, -1.1, 0.12); this.armAngleSword = lerp(this.armAngleSword, -1.8, 0.12);
          if (t >= wd) {
            this.state = 'ATTACK'; this.stateTimer = 0; this.laserActive = true;
            this.laserAngle = this.facing < 0 ? Math.PI * 0.65 : Math.PI * 0.35; S.ultimate(false);
          }

        } else if (pat === 'METEOR_DROP') {
          this.jumpY = lerp(this.jumpY, 260, 0.18);
          this.x = lerp(this.x, this.meteorTargetX, 0.14);
          if (t >= wd) { this.state = 'ATTACK'; this.stateTimer = 0; S.bossSlam(); }

        } else if (pat === 'ANTI_AIR_SLASH') {
          this.armAngleSword = lerp(this.armAngleSword, 2.35, 0.22);
          this.swordRot = lerp(this.swordRot, 0.6, 0.22);
          this.bodyDropY = lerp(this.bodyDropY, 10, 0.16);
          if (t >= wd) { this.state = 'ATTACK'; this.stateTimer = 0; S.swordSwing(); }

        } else if (pat === 'ANTI_AIR_PULSE') {
          this.bodyDropY = lerp(this.bodyDropY, 14, 0.16);
          this.armAngleFist = lerp(this.armAngleFist, -1.2, 0.15);
          if (t >= wd) {
            this.state = 'ATTACK'; this.stateTimer = 0;
            S.bossSlam(); E.triggerHitStop(5, 6);
            E.addShockwave(this.headPos.x, this.headPos.y + 15, '#ff3344', 140, 4);
            E.spawnParticles(this.headPos.x, this.headPos.y + 15, '#ff4422', 28, 5.5, 2.5);
            if (player.y < GY() - 32 && Math.hypot(player.x - this.x, (player.y - 10) - (this.headPos.y + 20)) < 145) {
              player.receiveAttack(36, player.x < this.x ? -1 : 1, this.headPos.x, this.headPos.y, false, this);
            }
          }
        }

      } else if (this.state === 'ATTACK') {
        const t = this.stateTimer, pat = this.currentPattern;

        if (pat === 'DELAY_SLAM' || (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 1)) {
          if (t < 8 && Math.abs(player.x - this.x) > 75 && this.isPlayerInFront(player)) {
            this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 2.8 * dt));
          }
          this.armAngleSword = lerp(this.armAngleSword, 2.25, 0.44);
          this.swordRot = lerp(this.swordRot, 1.52, 0.44);
          this.bodyDropY = lerp(this.bodyDropY, 12, 0.25);
          if (t < 12) this.swordTrail.push({ x1: this.swordMidPos.x, y1: this.swordMidPos.y, x2: this.swordTipPos.x, y2: this.swordTipPos.y, life: 9 });
          if (t >= 3 && t <= 14 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -16)) {
            const closeFront = (Math.abs(player.x - this.x) < 52 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48);
            if (closeFront || pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 19) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(40 * swMult), this.facing, this.swordTipPos.x, this.swordTipPos.y, true, this);
            }
          }
          if (Math.floor(t) === 9) {
            S.bossSlam(); E.shakeMag = Math.max(E.shakeMag, 6.5);
            E.addShockwave(this.swordTipPos.x, GY(), p2 ? '#ff5522' : '#ffaa44', 85, 3);
            E.spawnParticles(this.swordTipPos.x, GY() - 2, '#ddbb88', 22, 4, 2);
            if (p2) {
              this.swordWaves.push({ x: this.swordTipPos.x, y: GY() - 14, vx: this.facing * 5.8, reflected: false, life: 130 });
            }
          }
          if (t >= 18) this.finishCombo(player);

        } else if (pat === 'SWORD_SWEEP' || (pat === 'CROSS_COMBO' && this.comboHitsLeft === 1) || (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 2)) {
          if (t < 9 && Math.abs(player.x - this.x) > 75 && this.isPlayerInFront(player)) {
            this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 3.0 * dt));
          }
          this.armAngleSword = lerp(this.armAngleSword, 2.68, 0.34); this.swordRot = lerp(this.swordRot, 1.55, 0.36);
          if (t < 14) this.swordTrail.push({ x1: this.swordMidPos.x, y1: this.swordMidPos.y, x2: this.swordTipPos.x, y2: this.swordTipPos.y, life: 9 });
          if (t >= 4 && t <= 15 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -16)) {
            const closeFront = (Math.abs(player.x - this.x) < 52 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48);
            if (closeFront || pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 20) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(32 * swMult), this.facing, this.swordMidPos.x, this.swordMidPos.y, true, this);
            }
          }
          if (t >= 20) this.finishCombo(player);

        } else if (pat === 'QUICK_FIST' || (pat === 'CROSS_COMBO' && this.comboHitsLeft === 2) || (pat === 'TRIPLE_FRENZY' && this.comboHitsLeft === 3)) {
          const dist = Math.abs(player.x - this.x);
          if (t < 8 && dist > 95 && this.isPlayerInFront(player)) this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 2.8 * dt));
          this.armAngleFist = lerp(this.armAngleFist, dist > 110 ? 2.55 : 1.98, 0.42);
          if (t >= 4 && t <= 14 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -14)) {
            const hitArm = pointToSeg(player.x, player.y - 9, this.fistShoulderPos.x, this.fistShoulderPos.y, this.fistPos.x, this.fistPos.y) < 22;
            const hitSlam = (Math.floor(t) >= 8 && Math.floor(t) <= 12 && Math.hypot(player.x - this.fistPos.x, (player.y - 9) - GY()) < 42);
            const closeFront = (Math.abs(player.x - this.x) < 48 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 44);
            if (hitArm || hitSlam || closeFront) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(26, this.facing, this.fistPos.x, this.fistPos.y, true, this);
            }
          }
          if (Math.floor(t) === 9) {
            S.bossSlam(); E.shakeMag = Math.max(E.shakeMag, 4.5);
            E.addShockwave(this.fistPos.x, GY(), '#ffaa44', 70, 2);
            E.spawnParticles(this.fistPos.x, GY(), '#ddaa77', 14, 3.2, 2);
          }
          if (t >= 18) this.finishCombo(player);

        } else if (pat === 'THRUST_CHARGE') {
          this.x = Math.max(65, Math.min(WW() - 65, this.x + this.facing * 7.8 * dt));
          this.armAngleSword = lerp(this.armAngleSword, 2.55, 0.3); this.swordRot = lerp(this.swordRot, 1.57, 0.3);
          if (t >= 2 && t <= 22 && !this.hitPlayerThisAttack && this.isPlayerInFront(player, -14)) {
            const closeFront = (Math.abs(player.x - this.x) < 52 && (player.x - this.x) * this.facing >= -8 && player.y > GY() - 48);
            if (closeFront || pointToSeg(player.x, player.y - 9, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 19) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(36 * swMult), this.facing, this.swordTipPos.x, this.swordTipPos.y, true, this);
            }
          }
          if (t >= 24) { this.state = 'RECOVER'; this.stateTimer = 0; }

        } else if (pat === 'ANTI_AIR_SLASH') {
          this.armAngleSword = lerp(this.armAngleSword, -1.95, 0.36);
          this.swordRot = lerp(this.swordRot, -2.55, 0.36);
          this.bodyDropY = lerp(this.bodyDropY, -6, 0.22);
          if (t < 12) this.swordTrail.push({ x1: this.swordMidPos.x, y1: this.swordMidPos.y, x2: this.swordTipPos.x, y2: this.swordTipPos.y, life: 9 });
          if (t >= 2 && t <= 14 && !this.hitPlayerThisAttack) {
            const hitSeg = pointToSeg(player.x, player.y - 10, this.swordHandPos.x, this.swordHandPos.y, this.swordTipPos.x, this.swordTipPos.y) < 28;
            const hitTop = (player.y < GY() - 35 && Math.hypot(player.x - this.headPos.x, (player.y - 10) - this.headPos.y) < 92);
            if (hitSeg || hitTop) {
              this.hitPlayerThisAttack = true;
              player.receiveAttack(Math.round(32 * swMult), this.facing, this.headPos.x, this.headPos.y, true, this);
            }
          }
          if (t >= 18) { this.state = 'RECOVER'; this.stateTimer = 0; }

        } else if (pat === 'STOMP' || pat === 'ANTI_AIR_PULSE' || pat === 'SHOCK_BURST') {
          this.bodyDropY = lerp(this.bodyDropY, 0, 0.25);
          if (t >= 18) { this.state = 'RECOVER'; this.stateTimer = 0; }

        } else if (pat === 'LASER') {
          const dur = (this.partBreaker && this.partBreaker.isBroken('HEAD')) ? 36 : 52;
          this.laserAngle += (this.facing < 0 ? -0.017 : 0.017) * dt; E.shakeMag = Math.max(E.shakeMag, 2);
          const lx1 = this.corePos.x, ly1 = this.corePos.y;
          const lx2 = lx1 + Math.cos(this.laserAngle) * 520, ly2 = ly1 + Math.sin(this.laserAngle) * 520;
          if (pointToSeg(player.x, player.y - 10, lx1, ly1, lx2, ly2) < 12) {
            player.receiveAttack(38, this.facing, player.x, player.y - 10, false, this);
          }
          if (t >= dur) { this.laserActive = false; this.state = 'RECOVER'; this.stateTimer = 0; }

        } else if (pat === 'METEOR_DROP') {
          this.jumpY = Math.max(0, this.jumpY - 28 * dt);
          if (this.jumpY === 0 && !this.hitPlayerThisAttack) {
            this.hitPlayerThisAttack = true;
            this.swordStuck = true;
            S.bossSlam(); E.triggerHitStop(9, 8.5);
            E.addShockwave(this.x, GY(), '#ff3322', 150, 4);
            E.spawnParticles(this.x, GY(), '#ff7744', 32, 5.5, 2.5);
            if (Math.abs(player.x - this.x) < 80 && player.y > GY() - 68) {
              player.receiveAttack(44, player.x < this.x ? -1 : 1, this.x, GY() - 20, false, this);
            }
            this.state = 'RECOVER'; this.stateTimer = 0;
          }
        }

      } else if (this.state === 'RECOVER') {
        this.isParryable = false; this.isUnblockable = false;
        this.jumpY *= 0.85;
        this.vx *= 0.85;
        this.x = Math.max(85, Math.min(WW() - 85, this.x + this.vx * dt));

        if (this.recoverDur >= 32 && Math.random() < 0.45) {
          E.spawnParticles(this.corePos.x + (Math.random() - 0.5) * 30, this.corePos.y, '#c8e8ff', 1, 1.4, 1.8, -0.08);
        }

        if (this.swordStuck) {
          this.bodyDropY = lerp(this.bodyDropY, 44, 0.25);
          this.armAngleSword = lerp(this.armAngleSword, 2.1, 0.2);
          this.swordRot = lerp(this.swordRot, 1.5, 0.2);
          if (this.stateTimer > this.recoverDur - 12) {
            this.bodyDropY += Math.sin(this.stateTimer * 0.9) * 2;
          }
        } else if ((this.currentPattern === 'DELAY_SLAM' || this.currentPattern === 'THRUST_CHARGE') && this.recoverDur >= 34) {
          this.bodyDropY = lerp(this.bodyDropY, 46, 0.2);
        } else {
          this.bodyDropY *= 0.85;
        }
        if (this.stateTimer >= this.recoverDur) {
          this.swordStuck = false;
          this.state = 'IDLE'; this.stateTimer = 0;
        }
      }

      for (let i = this.swordTrail.length - 1; i >= 0; i--) {
        this.swordTrail[i].life -= dt; if (this.swordTrail[i].life <= 0) this.swordTrail.splice(i, 1);
      }
      for (let i = this.swordWaves.length - 1; i >= 0; i--) {
        const sw = this.swordWaves[i]; sw.x += sw.vx * dt; sw.life -= dt;
        if (!sw.reflected) {
          if (Math.abs(player.x - sw.x) < 16 && Math.abs((player.y - 10) - sw.y) < 26) {
            player.receiveAttack(28, sw.vx > 0 ? 1 : -1, sw.x, sw.y, true, this, () => {
              sw.reflected = true; sw.vx = -sw.vx * 1.6; sw.life = 100;
              E.spawnFloatingText(player.x, player.y - 36, 'REFLECT!!', '#66ffff', 24);
            });
            if (!sw.reflected) { this.swordWaves.splice(i, 1); continue; }
          }
        } else if (Math.abs(sw.x - this.corePos.x) < 42) {
          player.registerHit(240, true);
          this.onHit(240, sw.x, sw.y, true, '反射斬撃 240!!');
          this.addPosture(45);
          this.swordWaves.splice(i, 1); continue;
        }
        if (sw.life <= 0 || sw.x < -30 || sw.x > WW() + 30) this.swordWaves.splice(i, 1);
      }
      for (let i = this.shockProjectiles.length - 1; i >= 0; i--) {
        const sp = this.shockProjectiles[i]; sp.x += sp.vx * dt; sp.life -= dt;
        if (Math.random() < 0.5) E.spawnParticles(sp.x, GY() - 4, '#ff4422', 2, 1.5, 1.5);
        if (Math.abs(player.x - sp.x) < 11 && player.y > GY() - 24) player.receiveAttack(28, sp.vx > 0 ? 1 : -1, sp.x, GY() - 10, false, this);
        if (sp.life <= 0 || sp.x < -20 || sp.x > WW() + 20) this.shockProjectiles.splice(i, 1);
      }
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const db = this.debris[i]; db.y += db.vy * dt; db.vy += 0.14 * dt;
        if (Math.hypot(player.x - db.x, (player.y - 10) - db.y) < db.r + 7) {
          player.receiveAttack(22, player.x < db.x ? -1 : 1, db.x, db.y, false, this);
          E.spawnParticles(db.x, db.y, '#ff6644', 8, 2.5, 1.5); this.debris.splice(i, 1); continue;
        }
        if (db.y >= GY()) { E.spawnParticles(db.x, GY(), '#aa8866', 6, 2, 1.5); this.debris.splice(i, 1); }
      }

      this.updateParts();
    },

    draw(ctx, gameState, movieTimer) {
      const sp = this.phase === 2 ? spritesP2 : spritesP1;
      const b = Math.round(Math.sin(this.breathPhase) * 3);
      const drop = Math.round(this.bodyDropY - this.jumpY);
      const bx = Math.round(this.x), gy = GY();
      const accent = this.phase === 2 ? '#ff4422' : '#44ccff';
      const headBroken = this.partBreaker && this.partBreaker.isBroken('HEAD');
      const swordBroken = this.partBreaker && this.partBreaker.isBroken('SWORD');

      if (this.currentPattern === 'METEOR_DROP' && (this.state === 'WINDUP' || (this.state === 'ATTACK' && this.jumpY > 20))) {
        const prog = this.state === 'WINDUP' ? Math.min(1, this.stateTimer / this.windupDur) : 1;
        TP.BossUtil.drawDangerZone(ctx, this.meteorTargetX, gy, 148, 12, prog);
      }

      if (this.currentPattern === 'THRUST_CHARGE' && this.state === 'WINDUP') {
        const prog = Math.min(1, this.stateTimer / this.windupDur);
        const lineLen = 195;
        const rx = this.facing > 0 ? bx + lineLen / 2 : bx - lineLen / 2;
        TP.BossUtil.drawDangerZone(ctx, rx, gy, lineLen, 8, prog * 0.85);
      }

      if (this.currentPattern === 'SHOCK_BURST' && this.state === 'WINDUP') {
        const prog = Math.min(1, this.stateTimer / this.windupDur);
        TP.BossUtil.drawDangerZone(ctx, bx, gy, 210, 14, prog);
      }

      if (this.currentPattern === 'ANTI_AIR_PULSE' && this.state === 'WINDUP') {
        const prog = Math.min(1, this.stateTimer / this.windupDur);
        ctx.save();
        ctx.strokeStyle = '#ff3344';
        ctx.globalAlpha = 0.25 + prog * 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(Math.round(this.headPos.x), Math.round(this.headPos.y + 20), Math.round(145 * (1 - prog * 0.25)), Math.PI, 0);
        ctx.stroke();
        ctx.restore();
      }

      for (const tr of this.swordTrail) {
        ctx.save(); ctx.globalAlpha = tr.life / 9;
        ctx.strokeStyle = this.phase === 2 ? '#ff6633' : '#66eeff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke(); ctx.restore();
      }

      const delayShake = (this.state === 'WINDUP' && this.currentPattern === 'DELAY_SLAM' && this.stateTimer >= this.windupDur * 0.42)
        ? Math.round((Math.random() - 0.5) * 3) : 0;

      ctx.save();
      ctx.translate(bx + delayShake, 0); ctx.scale(-this.facing, 1);
      if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';

      const haloY = gy - 146 + drop;
      ctx.save(); ctx.translate(0, haloY);
      const haloAng = performance.now() * 0.0008;
      ctx.strokeStyle = this.phase === 2 ? 'rgba(255, 70, 30, 0.5)' : 'rgba(70, 190, 255, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 88, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 74, haloAng, haloAng + Math.PI * 1.4); ctx.stroke();
      if (this.phase === 2) {
        ctx.fillStyle = 'rgba(255, 55, 25, 0.52)';
        for (const side of [-1, 1]) {
          for (let w = 0; w < 3; w++) {
            const flap = Math.sin(performance.now() * 0.006 + w) * 6;
            ctx.beginPath();
            ctx.moveTo(side * 30, -10 + w * 14);
            ctx.lineTo(side * (128 - w * 16), -62 + w * 22 + flap);
            ctx.lineTo(side * (92 - w * 12), -24 + w * 20 + flap);
            ctx.closePath(); ctx.fill();
          }
        }
      }
      ctx.restore();

      for (let i = 0; i < 4; i++) {
        const ang = performance.now() * 0.001 + i * Math.PI / 2;
        ctx.drawImage(sp.tablet, Math.round(Math.cos(ang) * 90 - 11), Math.round(haloY + Math.sin(ang * 2) * 14 - 18));
      }
      ctx.drawImage(sp.legs, -62, gy - 86 + Math.round(drop * 0.35) - Math.round(this.jumpY * 0.65));

      const sSX = 50, sSY = gy - 144 + b + drop, armLen = 112;
      const swHX = sSX + Math.cos(this.armAngleSword) * armLen;
      const swHY = Math.min(gy - 12 - this.jumpY, sSY + Math.sin(this.armAngleSword) * armLen);
      this.drawArm(ctx, sp, sSX, sSY, swHX, swHY, false);
      ctx.drawImage(sp.pauldron, sSX - 30, sSY - 34);
      ctx.save(); ctx.translate(Math.round(swHX), Math.round(swHY)); ctx.rotate(this.swordRot);
      ctx.drawImage(sp.greatsword, -23, -16);
      if (swordBroken) {
        ctx.fillStyle = '#070810';
        ctx.fillRect(-16, 128, 32, 30);
        ctx.fillStyle = '#ff6622';
        ctx.fillRect(-8, 125, 16, 3);
      }
      ctx.restore();

      ctx.drawImage(sp.torso, -72, gy - 184 + b + drop);
      const hy = gy - 186 + b + drop;
      ctx.drawImage(sp.head, -40, hy - 38);
      if (headBroken) {
        ctx.fillStyle = '#070810';
        ctx.fillRect(-42, hy - 42, 18, 22);
        ctx.fillStyle = '#ff7733';
        ctx.fillRect(-26, hy - 22, 4, 3);
      }

      const eyeCol = this.isUnblockable ? '#ff2222' : (this.isParryable ? '#ffe044' : accent);
      ctx.fillStyle = eyeCol; ctx.fillRect(-14, hy - 3, 24, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-7, hy - 2, 7, 2);

      if (gameState === 'MOVIE' && movieTimer >= 145 && movieTimer <= 178) {
        const len = 36 - Math.abs(movieTimer - 160) * 1.5;
        if (len > 2) { ctx.fillStyle = '#aaffff'; ctx.fillRect(-4 - len, hy - 2, len * 2, 2); ctx.fillRect(-5, hy - 1 - len * 0.6, 2, len * 1.2); }
      }

      const fSX = -52, fSY = gy - 144 + b + drop;
      const fHX = fSX + Math.cos(this.armAngleFist) * armLen;
      const fHY = Math.min(gy - 10 - this.jumpY, fSY + Math.sin(this.armAngleFist) * armLen);
      this.drawArm(ctx, sp, fSX, fSY, fHX, fHY, true);
      ctx.drawImage(sp.fist, Math.round(fHX) - 32, Math.round(fHY) - 30);
      ctx.save(); ctx.translate(fSX, fSY); ctx.scale(-1, 1); ctx.drawImage(sp.pauldron, -36, -34); ctx.restore();
      ctx.restore();

      if (this.state === 'WINDUP' && this.currentPattern !== 'METEOR_DROP') {
        let tp = this.headPos;
        if (this.currentPattern === 'ANTI_AIR_PULSE') tp = this.headPos;
        else if (this.currentPattern === 'SHOCK_BURST') tp = this.corePos;
        else if (!this.isUnblockable) {
          const useSw = ['DELAY_SLAM', 'SWORD_SWEEP', 'THRUST_CHARGE', 'ANTI_AIR_SLASH'].includes(this.currentPattern)
            || (this.currentPattern === 'CROSS_COMBO' && this.comboHitsLeft === 1)
            || (this.currentPattern === 'TRIPLE_FRENZY' && this.comboHitsLeft !== 3);
          tp = useSw ? this.swordHandPos : this.fistPos;
        }
        let prog = Math.min(1, this.stateTimer / this.windupDur);
        if (this.currentPattern === 'DELAY_SLAM') {
          prog = prog < 0.42 ? prog : (prog < 0.86 ? 0.42 + (prog - 0.42) * 0.45 : 0.62 + (prog - 0.86) * 2.7);
        }
        TP.BossUtil.drawTelegraphRing(ctx, tp.x, tp.y, prog, this.isUnblockable);
      }

      if (this.laserActive) {
        const lx1 = Math.round(this.corePos.x), ly1 = Math.round(this.corePos.y);
        const lx2 = Math.round(lx1 + Math.cos(this.laserAngle) * 520), ly2 = Math.round(ly1 + Math.sin(this.laserAngle) * 520);
        ctx.strokeStyle = '#ff3322'; ctx.lineWidth = 14 + (Math.floor(performance.now() / 40) % 4);
        ctx.beginPath(); ctx.moveTo(lx1, ly1); ctx.lineTo(lx2, ly2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(lx1, ly1); ctx.lineTo(lx2, ly2); ctx.stroke();
      }
      for (const sw of this.swordWaves) {
        const wx = Math.round(sw.x), wy = Math.round(sw.y), dir = sw.vx >= 0 ? 1 : -1;
        ctx.fillStyle = sw.reflected ? '#66ffff' : '#ffe055';
        ctx.beginPath(); ctx.moveTo(wx + dir * 10, wy); ctx.lineTo(wx - dir * 8, wy - 20);
        ctx.lineTo(wx, wy); ctx.lineTo(wx - dir * 8, wy + 18); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(wx - 2, wy - 8, 4, 16);
      }
      for (const spj of this.shockProjectiles) {
        const sx = Math.round(spj.x); ctx.fillStyle = '#ff3322';
        ctx.beginPath(); ctx.moveTo(sx - 9, gy); ctx.lineTo(sx, gy - 24); ctx.lineTo(sx + 9, gy); ctx.fill();
        ctx.fillStyle = '#ffe066'; ctx.fillRect(sx - 2, gy - 16, 4, 14);
      }
      for (const db of this.debris) {
        const dx = Math.round(db.x), dy = Math.round(db.y);
        ctx.fillStyle = '#110d14'; ctx.fillRect(dx - 6, dy - 6, 12, 12);
        ctx.fillStyle = '#ff5533'; ctx.fillRect(dx - 4, dy - 4, 8, 8);
        ctx.fillStyle = '#3d2a2a'; ctx.fillRect(dx - 3, dy - 3, 6, 6);
      }
    },

    drawArm(ctx, sp, sx, sy, fx, fy, isFront) {
      const mx = (sx + fx) * 0.5 + (isFront ? -12 : 12), my = (sy + fy) * 0.5 - 6;
      const seg = (x1, y1, x2, y2) => {
        ctx.save(); ctx.translate(Math.round((x1 + x2) * 0.5), Math.round((y1 + y2) * 0.5));
        ctx.rotate(Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2); ctx.drawImage(sp.armSeg, -18, -39); ctx.restore();
      };
      seg(sx, sy, mx, my); seg(mx, my, fx, fy);
    }
  };
})();