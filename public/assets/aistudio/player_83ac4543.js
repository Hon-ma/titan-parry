window.TP = window.TP || {};

TP.Player = {
  x: 240, y: 238, vx: 0, vy: 0, facing: 1,
  hp: 100, maxHp: 100,
  stamina: 100, maxStamina: 100, staminaRegenDelay: 0, staminaExhausted: false,
  flasks: 3, maxFlasks: 3, healedThisUse: false,
  gauge: 25, maxGauge: 100,
  grounded: true, jumpsLeft: 2, wireLeft: 1, airSlashCount: 0,
  state: 'IDLE', stateTimer: 0, invulnTimer: 0,
  parryWindow: 0, parryCooldown: 0, parryPenaltyCount: 0, parryPenaltyTimer: 0, guardedThisParry: false,
  counterWindow: 0, plungeCooldown: 0, dashCooldown: 0, wireCooldown: 0, slowTimer: 0,
  justDodgedThisDash: false, quickChargeTimer: 0,
  comboStep: 0, comboResetTimer: 0, attackType: 'NORMAL1',
  chargeTime: 0, chargeLevel: 1, releasedChargeLevel: 1, chargePeakFlash: 0,
  multiHitStep: 0, fatalTargetPos: null,
  attackHitIds: new Set(), plungeStartY: 0, wireTarget: null,
  afterimages: [],
  scarf: [],
  lastSkillLabel: '', lastSkillTimer: 0,
  parryCount: 0, maxCombo: 0, currentHitCombo: 0, hitComboTimer: 0,

  reset() {
    const GY = TP.Const.GROUND_Y;
    this.x = 220; this.y = GY; this.vx = 0; this.vy = 0; this.facing = 1;
    this.hp = this.maxHp;
    this.stamina = this.maxStamina; this.staminaRegenDelay = 0; this.staminaExhausted = false;
    this.flasks = this.maxFlasks; this.healedThisUse = false;
    this.gauge = 25;
    this.grounded = true; this.jumpsLeft = 2; this.wireLeft = 1; this.airSlashCount = 0;
    this.state = 'IDLE'; this.stateTimer = 0; this.invulnTimer = 0;
    this.parryWindow = 0; this.parryCooldown = 0; this.parryPenaltyCount = 0; this.parryPenaltyTimer = 0; this.guardedThisParry = false; this.counterWindow = 0;
    this.plungeCooldown = 0; this.dashCooldown = 0; this.wireCooldown = 0; this.slowTimer = 0;
    this.justDodgedThisDash = false; this.quickChargeTimer = 0;
    this.comboStep = 0; this.comboResetTimer = 0; this.attackType = 'NORMAL1';
    this.chargeTime = 0; this.chargeLevel = 1; this.releasedChargeLevel = 1; this.chargePeakFlash = 0;
    this.multiHitStep = 0; this.fatalTargetPos = null;
    this.afterimages = [];
    this.scarf = Array.from({ length: 7 }, () => ({ x: this.x, y: GY - 13 }));
    this.lastSkillLabel = ''; this.lastSkillTimer = 0;
    this.parryCount = 0; this.maxCombo = 0; this.currentHitCombo = 0; this.hitComboTimer = 0;
  },

  canUseStamina() {
    return !this.staminaExhausted && this.stamina > 0;
  },

  consumeStamina(cost) {
    this.stamina = Math.max(0, this.stamina - cost);
    if (this.stamina <= 0) {
      this.staminaExhausted = true;
      this.staminaRegenDelay = 45;
    } else {
      this.staminaRegenDelay = Math.max(this.staminaRegenDelay, 24);
    }
  },

  canPerformFatal(boss) {
    if (!boss || !TP.BossUtil.isFatalReady(boss)) return false;
    const fp = TP.BossUtil.getFatalPos(boss);
    return Math.abs(this.x - fp.x) <= 58 && this.grounded;
  },

  getBestWireTarget(boss) {
    const candidates = TP.Const.ANCHORS.map(a => ({ x: a.x, y: a.y, type: 'ANCHOR' }));
    if (boss && boss.getWireTargets) {
      candidates.push(...boss.getWireTargets());
    }
    const I = TP.Input;
    let aimDx = (I.isDown('right') ? 1 : 0) - (I.isDown('left') ? 1 : 0);
    let aimDy = (I.isDown('down') ? 1 : 0) - (I.isDown('up') ? 1 : 0);
    const hasDirInput = (aimDx !== 0 || aimDy !== 0);
    if (!hasDirInput) { aimDx = this.facing * 0.65; aimDy = -0.75; }
    const aimLen = Math.hypot(aimDx, aimDy) || 1;
    aimDx /= aimLen; aimDy /= aimLen;

    let best = null, bestScore = -Infinity;
    for (const c of candidates) {
      const dx = c.x - this.x, dy = c.y - (this.y - 12);
      const dist = Math.hypot(dx, dy);
      if (dist < 22 || dist > 360) continue;
      const dot = (dx / dist) * aimDx + (dy / dist) * aimDy;
      if (dot < (hasDirInput ? -0.15 : -0.35)) continue;
      const distScore = 1 - Math.abs(dist - 150) / 360;
      const bossBonus = c.type && c.type.startsWith('BOSS') ? 0.25 : 0;
      const score = dot * 2.2 + distScore + bossBonus;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    return best;
  },

  startCharge(bonusTime = 0) {
    this.state = 'CHARGE';
    this.stateTimer = 0;
    this.chargeTime = bonusTime;
    this.chargeLevel = 1;
    this.chargePeakFlash = 0;
    this.vx *= 0.25;
    this.lastSkillLabel = '大剣構え（Space離して解放）';
    this.lastSkillTimer = 70;
  },

  startAttack(type, boss) {
    this.state = 'ATTACK';
    this.attackType = type;
    this.attackHitIds.clear();
    this.stateTimer = 0;
    this.multiHitStep = 0;
    const E = TP.Effects, S = TP.Sound;

    if (type === 'NORMAL1') {
      this.consumeStamina(10);
      this.vx = this.facing * 1.8; S.slash(1);
      E.addSlash(this.x + this.facing * 10, this.y - 10, this.facing > 0 ? -0.2 : Math.PI + 0.2, 24, 1.8, '#66e0ff');
      this.lastSkillLabel = '斬撃 I (長押しで溜めへ)';
    } else if (type === 'NORMAL2') {
      this.consumeStamina(12);
      this.vx = this.facing * 2.4; S.slash(2);
      E.addSlash(this.x + this.facing * 11, this.y - 11, this.facing > 0 ? 0.2 : Math.PI - 0.2, 27, 2.0, '#88f0ff');
      this.lastSkillLabel = '斬撃 II';
    } else if (type === 'NORMAL3') {
      this.consumeStamina(16);
      this.vx = this.facing * 3.8; S.slash(3);
      E.addSlash(this.x + this.facing * 12, this.y - 11, this.facing > 0 ? 0 : Math.PI, 34, 2.4, '#ffd866', true);
      this.lastSkillLabel = '重撃フィニッシュ';
    } else if (type === 'AIR_SLASH') {
      this.consumeStamina(10);
      this.airSlashCount++;
      this.vx = this.facing * 2.8;
      this.vy = Math.min(this.vy, 1.2);
      S.slash(2);
      E.addSlash(this.x + this.facing * 12, this.y - 12, this.facing > 0 ? 0.1 : Math.PI - 0.1, 30, 2.2, '#66ffff', true);
      this.lastSkillLabel = '空中回転斬り';
    } else if (type === 'CHARGE_SLASH') {
      this.quickChargeTimer = 0;
      const lv = this.releasedChargeLevel;
      this.consumeStamina(lv === 3 ? 22 : 14);
      this.vx = this.facing * (lv === 3 ? 5.2 : (lv === 2 ? 3.8 : 2.6));
      S.slash(lv + 1);
      if (lv === 3) {
        S.swordSwing();
        E.addSlash(this.x + this.facing * 18, this.y - 12, this.facing > 0 ? -0.1 : Math.PI + 0.1, 56, 2.8, '#ffe066', true);
        E.addShockwave(this.x + this.facing * 24, TP.Const.GROUND_Y - 2, '#ffaa33', 64, 3);
        E.spawnHeavyImpact(this.x + this.facing * 26, this.y - 10, this.facing, '#ffe066');
        this.lastSkillLabel = '★ 真・溜め斬り！！';
      } else if (lv === 2) {
        E.addSlash(this.x + this.facing * 15, this.y - 12, this.facing > 0 ? 0 : Math.PI, 44, 2.5, '#ffbb44', true);
        this.lastSkillLabel = '強・溜め斬り！';
      } else {
        E.addSlash(this.x + this.facing * 13, this.y - 11, this.facing > 0 ? 0 : Math.PI, 34, 2.2, '#88eeff', true);
        this.lastSkillLabel = '溜め斬り';
      }
    } else if (type === 'FATAL') {
      const fp = TP.BossUtil.getFatalPos(boss);
      this.fatalTargetPos = fp;
      this.facing = fp.x >= this.x ? 1 : -1;
      this.x = fp.x - this.facing * 22;
      this.vx = 0; this.vy = 0;
      this.invulnTimer = 42;
      this.counterWindow = 0;
      this.stamina = this.maxStamina;
      this.staminaExhausted = false;
      S.ultimate(true);
      E.triggerSlowMo(18, 0.35);
      E.triggerZoom(1.16, 26);
      E.addShockwave(fp.x, fp.y, '#ffaa33', 70, 3);
      E.spawnFloatingText(this.x, this.y - 34, 'FATAL STRIKE!!', '#ffbb33', 28);
      this.lastSkillLabel = '★ 致命の一撃！！';
    } else if (type === 'UPPER') {
      this.consumeStamina(15);
      this.vy = -5.9; this.vx = this.facing * 1.2; this.grounded = false; S.slash(3);
      E.addSlash(this.x + this.facing * 7, this.y - 16, this.facing > 0 ? -Math.PI * 0.4 : -Math.PI * 0.6, 30, 2.2, '#70ffda', true);
      this.lastSkillLabel = 'コマンド: 昇竜斬り (↑+Space)';
    } else if (type === 'PLUNGE') {
      this.consumeStamina(14);
      this.vx = this.facing * 0.8; this.vy = 8.6; this.plungeStartY = this.y;
      this.plungeCooldown = 20; S.slash(2);
      this.lastSkillLabel = 'コマンド: 兜割り (空中↓+Space)';
    } else if (type === 'STINGER') {
      this.consumeStamina(14);
      this.vx = this.facing * 7.4; this.vy = Math.min(0, this.vy);
      S.slash(3); S.dash();
      E.addSlash(this.x + this.facing * 16, this.y - 10, this.facing > 0 ? 0 : Math.PI, 34, 0.8, '#ffaa44', true);
      this.lastSkillLabel = 'コマンド: 疾風突き (回避+Space)';
    } else if (type === 'COUNTER') {
      this.vx = this.facing * 5.2; this.invulnTimer = 20; S.slash(4);
      E.addSlash(this.x + this.facing * 13, this.y - 11, this.facing > 0 ? -0.1 : Math.PI + 0.1, 46, 2.6, '#ffe066', true);
      E.addShockwave(this.x, this.y - 11, '#ffe066', 44, 2);
      this.lastSkillLabel = 'カウンター: 一閃！';
    } else if (type === 'ULT' || type === 'TRUE_ULT') {
      const isTrue = type === 'TRUE_ULT';
      this.gauge = 0; this.invulnTimer = 48;
      this.vx = this.facing * (isTrue ? 6.6 : 4.8); this.vy = -0.8;
      S.ultimate(isTrue);
      E.triggerFlash(isTrue ? 0.5 : 0.32, isTrue ? '#ffaa33' : '#66ddff');
      E.triggerSlowMo(isTrue ? 24 : 14, 0.35);
      E.addShockwave(this.x, this.y - 11, isTrue ? '#ff9922' : '#44ddff', isTrue ? 105 : 72, 3);
      E.addSlash(this.x + this.facing * 20, this.y - 12, this.facing > 0 ? 0 : Math.PI, isTrue ? 68 : 50, 3.0, isTrue ? '#ff7722' : '#44eeff', true);
      this.lastSkillLabel = isTrue ? '★コマンド奥義: 真・蒼炎乱舞！' : '奥義: 蒼炎連閃';
      E.spawnFloatingText(this.x, this.y - 32, isTrue ? 'COMMAND BONUS! 真・奥義' : '奥義発動！', isTrue ? '#ffcc33' : '#66eeff', isTrue ? 26 : 22);
    }
    this.lastSkillTimer = 95;
  },

  update(dt, now, boss) {
    const I = TP.Input, E = TP.Effects, S = TP.Sound;
    const GY = TP.Const.GROUND_Y, WW = TP.Const.WORLD_W;

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.parryWindow > 0) this.parryWindow -= dt;
    if (this.parryCooldown > 0) this.parryCooldown -= dt;
    if (this.parryPenaltyTimer > 0) { this.parryPenaltyTimer -= dt; if (this.parryPenaltyTimer <= 0) this.parryPenaltyCount = 0; }
    if (this.counterWindow > 0) this.counterWindow -= dt;
    if (this.plungeCooldown > 0) this.plungeCooldown -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.wireCooldown > 0) this.wireCooldown -= dt;
    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.quickChargeTimer > 0) this.quickChargeTimer -= dt;
    if (this.staminaRegenDelay > 0) this.staminaRegenDelay -= dt;
    if (this.chargePeakFlash > 0) this.chargePeakFlash -= dt;
    if (this.comboResetTimer > 0) { this.comboResetTimer -= dt; if (this.comboResetTimer <= 0) this.comboStep = 0; }
    if (this.lastSkillTimer > 0) this.lastSkillTimer -= dt;
    if (this.hitComboTimer > 0) { this.hitComboTimer -= dt; if (this.hitComboTimer <= 0) this.currentHitCombo = 0; }

    if (this.staminaRegenDelay <= 0 && !['DASH', 'HEAL', 'ATTACK', 'CHARGE', 'GUARD_BREAK', 'HURT'].includes(this.state)) {
      const regenRate = (this.state === 'PARRY') ? 0.14 : 0.78;
      this.stamina = Math.min(this.maxStamina, this.stamina + regenRate * dt);
      if (this.staminaExhausted && this.stamina >= 22) {
        this.staminaExhausted = false;
      }
    }

    this.gauge = Math.min(this.maxGauge, this.gauge + 0.022 * dt);
    const moveDir = (I.isDown('right') ? 1 : 0) - (I.isDown('left') ? 1 : 0);

    const canAct = (this.state === 'IDLE' || this.state === 'RUN' || this.state === 'JUMP');
    const isLightAttack = (this.state === 'ATTACK' && (this.attackType === 'NORMAL1' || this.attackType === 'NORMAL2'));
    const isCancelableAir = (this.state === 'ATTACK' && this.attackType === 'AIR_SLASH');
    const canLightCancel = ((isLightAttack || isCancelableAir) && (this.stateTimer >= 3 || this.attackHitIds.size > 0));
    const canComboChain = (isLightAttack && this.stateTimer >= 9);
    const canExitParry = (this.state === 'PARRY' && (this.guardedThisParry || this.stateTimer >= 8));
    const isCharging = (this.state === 'CHARGE');

    const bossFocusX = boss ? boss.getFocusX(this.x) : this.x + this.facing;

    if ((canAct || canLightCancel || this.state === 'PARRY') && this.gauge >= this.maxGauge) {
      const hadou = I.checkHadouken(now);
      if (I.wasBuffered('attack') && (I.isDown('parry') || hadou)) {
        I.consumeBuffer('attack');
        if (bossFocusX !== this.x) this.facing = bossFocusX > this.x ? 1 : -1;
        this.startAttack(hadou ? 'TRUE_ULT' : 'ULT', boss);
      } else if (I.wasBuffered('parry') && I.isDown('attack')) {
        I.consumeBuffer('parry');
        if (bossFocusX !== this.x) this.facing = bossFocusX > this.x ? 1 : -1;
        this.startAttack('ULT', boss);
      }
    }

    if ((canAct || canLightCancel || canExitParry) && I.wasBuffered('heal') && this.flasks > 0 && this.hp < this.maxHp) {
      I.consumeBuffer('heal');
      this.state = 'HEAL';
      this.stateTimer = 0;
      this.healedThisUse = false;
      this.vx *= 0.35;
      this.lastSkillLabel = `聖杯瓶 (残${this.flasks - 1})`;
      this.lastSkillTimer = 60;
    }

    if ((canAct || canLightCancel || isCharging || (this.state === 'DASH' && this.stateTimer >= 15) || this.state === 'WIRE') && I.wasBuffered('parry') && this.parryCooldown <= 0) {
      I.consumeBuffer('parry');
      this.consumeStamina(8);
      this.state = 'PARRY'; this.stateTimer = 0;
      this.guardedThisParry = false;
      const winTable = [10, 5, 0];
      const baseWin = winTable[Math.min(2, this.parryPenaltyCount)];
      this.parryWindow = this.staminaExhausted ? 0 : baseWin;
      this.parryPenaltyCount = Math.min(3, this.parryPenaltyCount + 1);
      this.parryPenaltyTimer = 44;
      this.vx *= 0.25;
      if (moveDir !== 0) this.facing = moveDir;
    }

    if ((canAct || canLightCancel || isCharging || canExitParry || this.state === 'WIRE') && I.wasBuffered('dash') && this.dashCooldown <= 0 && this.canUseStamina()) {
      I.consumeBuffer('dash');
      this.consumeStamina(26);
      this.state = 'DASH'; this.stateTimer = 0;
      this.justDodgedThisDash = false;
      this.dashCooldown = 22;
      this.invulnTimer = 10;
      if (moveDir !== 0) this.facing = moveDir;
      this.vx = this.facing * 6.3;
      this.vy = Math.min(0, this.vy);
      S.dash();
      E.spawnParticles(this.x, this.y - 6, '#aaccff', 8, 2.2, 1.5);
    }

    if ((canAct || canLightCancel || canExitParry || (this.state === 'DASH' && this.stateTimer >= 12)) && I.wasBuffered('wire') && this.wireCooldown <= 0 && (this.grounded || this.wireLeft > 0) && this.canUseStamina()) {
      const target = this.getBestWireTarget(boss);
      if (target) {
        I.consumeBuffer('wire');
        this.consumeStamina(22);
        if (!this.grounded) this.wireLeft = Math.max(0, this.wireLeft - 1);
        this.wireCooldown = 26;
        this.state = 'WIRE'; this.stateTimer = 0; this.wireTarget = target;
        this.grounded = false;
        this.invulnTimer = Math.max(this.invulnTimer, 5);
        this.facing = target.x >= this.x ? 1 : -1;
        S.wire();
        E.spawnParticles(this.x, this.y - 12, '#55eeff', 8, 2.5, 1.5);
      }
    }

    if (I.wasBuffered('attack')) {
      const rollChargeWindow = (this.state === 'DASH' && this.stateTimer >= 10 && this.grounded && this.justDodgedThisDash);
      const dashAttackWindow = (this.state === 'DASH' && this.stateTimer >= 4 && this.stateTimer <= 13 && !rollChargeWindow);
      if (canAct || canExitParry || this.state === 'WIRE' || dashAttackWindow || rollChargeWindow) {
        I.consumeBuffer('attack');
        if (this.canPerformFatal(boss)) {
          this.startAttack('FATAL', boss);
        } else if (this.counterWindow > 0) {
          this.counterWindow = 0;
          if (bossFocusX !== this.x) this.facing = bossFocusX > this.x ? 1 : -1;
          this.startAttack('COUNTER', boss);
        } else if (rollChargeWindow && this.canUseStamina()) {
          if (moveDir !== 0) this.facing = moveDir;
          this.startCharge(16);
        } else if (!this.canUseStamina()) {
          // スタミナ枯渇時は通常攻撃が出せない
        } else if (dashAttackWindow) {
          this.startAttack('STINGER', boss);
        } else if (!this.grounded && I.isDown('down') && this.y < GY - 18 && this.plungeCooldown <= 0) {
          this.startAttack('PLUNGE', boss);
        } else if (!this.grounded && this.airSlashCount < 1) {
          if (moveDir !== 0) this.facing = moveDir;
          this.startAttack('AIR_SLASH', boss);
        } else if (this.grounded && I.isDown('down')) {
          if (moveDir !== 0) this.facing = moveDir;
          this.startCharge(8);
        } else if (this.grounded && I.isDown('up')) {
          if (moveDir !== 0) this.facing = moveDir;
          this.startAttack('UPPER', boss);
        } else {
          if (moveDir !== 0) this.facing = moveDir;
          this.comboStep = (this.comboStep % 3) + 1;
          this.comboResetTimer = 34;
          this.startAttack('NORMAL' + this.comboStep, boss);
        }
      } else if (canComboChain && this.canUseStamina()) {
        I.consumeBuffer('attack');
        if (moveDir !== 0) this.facing = moveDir;
        this.comboStep = (this.comboStep % 3) + 1;
        this.comboResetTimer = 34;
        this.startAttack('NORMAL' + this.comboStep, boss);
      }
    }

    if (I.wasBuffered('jump') && (canAct || canExitParry || this.state === 'WIRE') && this.jumpsLeft > 0) {
      I.consumeBuffer('jump');
      this.vy = -5.4; this.grounded = false; this.jumpsLeft--;
      this.state = 'JUMP';
      E.spawnParticles(this.x, this.y, '#aaddff', 6, 1.8, 1.5);
    }

    this.stateTimer += dt;
    const slowMult = this.slowTimer > 0 ? 0.52 : 1.0;

    if (this.state === 'IDLE' || this.state === 'RUN' || this.state === 'JUMP') {
      const accel = (this.grounded ? 0.65 : 0.42) * slowMult;
      const maxSpd = 3.05 * slowMult;
      if (moveDir !== 0) {
        this.facing = moveDir;
        this.vx = Math.max(-maxSpd, Math.min(maxSpd, this.vx + moveDir * accel * dt));
      } else this.vx *= Math.pow(this.grounded ? 0.72 : 0.9, dt);
      this.vy += 0.27 * dt;
      if (this.grounded) this.state = Math.abs(this.vx) > 0.25 ? 'RUN' : 'IDLE';
      else this.state = 'JUMP';

    } else if (this.state === 'CHARGE') {
      this.vx *= 0.72;
      this.vy += 0.27 * dt;
      if (moveDir !== 0) this.facing = moveDir;
      const cMult = this.quickChargeTimer > 0 ? 1.65 : 1.0;
      this.chargeTime += dt * cMult;

      const prevLv = this.chargeLevel;
      if (this.chargeTime >= 76) this.chargeLevel = 2;
      else if (this.chargeTime >= 44) this.chargeLevel = 3;
      else if (this.chargeTime >= 20) this.chargeLevel = 2;
      else this.chargeLevel = 1;

      if (this.chargeLevel > prevLv) {
        this.chargePeakFlash = 10;
        const col = this.chargeLevel === 3 ? '#ffe066' : '#66eeff';
        E.addShockwave(this.x, this.y - 10, col, this.chargeLevel === 3 ? 34 : 22, 2);
        E.spawnParticles(this.x, this.y - 10, col, this.chargeLevel === 3 ? 14 : 8, 2.5, 2);
        S.select();
      }
      if (this.chargeLevel === 3 && Math.random() < 0.45) {
        E.spawnParticles(this.x - this.facing * 4, this.y - 12, '#ffe066', 1, 1.5, 1.5, -0.04);
      }

      if ((!I.isDown('attack') && this.stateTimer >= 4) || this.chargeTime >= 88) {
        this.releasedChargeLevel = this.chargeLevel;
        this.startAttack('CHARGE_SLASH', boss);
      }

    } else if (this.state === 'DASH') {
      if (this.stateTimer < 11) {
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6 });
      } else {
        this.vx *= Math.pow(0.7, dt);
      }
      this.vy += 0.24 * dt;
      if (this.stateTimer >= 20) {
        this.vx *= 0.4;
        this.state = this.grounded ? 'IDLE' : 'JUMP';
      }

    } else if (this.state === 'HEAL') {
      const walkSpd = 1.05 * slowMult;
      if (moveDir !== 0) this.vx = moveDir * walkSpd;
      else this.vx *= 0.75;
      this.vy += 0.27 * dt;
      if (this.stateTimer >= 15 && !this.healedThisUse) {
        this.healedThisUse = true;
        this.flasks = Math.max(0, this.flasks - 1);
        const healAmt = 50;
        this.hp = Math.min(this.maxHp, this.hp + healAmt);
        S.confirm();
        E.spawnParticles(this.x, this.y - 10, '#55ff99', 18, 2.8, 2, -0.05);
        E.addShockwave(this.x, this.y - 10, '#55ff99', 36, 2);
        E.spawnFloatingText(this.x, this.y - 26, `HEAL +${healAmt}`, '#55ff99', 22);
      }
      if (this.stateTimer >= 32) {
        this.state = this.grounded ? 'IDLE' : 'JUMP';
      }

    } else if (this.state === 'WIRE') {
      const t = this.wireTarget, dx = t.x - this.x, dy = t.y - (this.y - 10), dist = Math.hypot(dx, dy);
      if (dist < 20 || this.stateTimer > 22) {
        this.vx = (dx / (dist || 1)) * 2.8;
        this.vy = -2.8;
        this.state = 'JUMP';
      } else {
        this.vx = (dx / dist) * 9.4; this.vy = (dy / dist) * 9.4;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.55 });
      }

    } else if (this.state === 'PARRY') {
      this.vx *= 0.8; this.vy += 0.27 * dt;
      if (moveDir !== 0) this.facing = moveDir;
      if (!I.isDown('parry') && this.stateTimer >= 13) {
        if (!this.guardedThisParry) this.parryCooldown = 12;
        this.state = this.grounded ? 'IDLE' : 'JUMP';
      }

    } else if (this.state === 'GUARD_BREAK') {
      this.vx *= 0.86; this.vy += 0.27 * dt;
      if (this.stateTimer >= 30) {
        this.state = this.grounded ? 'IDLE' : 'JUMP';
      }

    } else if (this.state === 'ATTACK') {
      if (this.attackType === 'FATAL') {
        const fp = this.fatalTargetPos || TP.BossUtil.getFatalPos(boss);
        if (this.multiHitStep === 0 && this.stateTimer >= 4) {
          this.multiHitStep = 1;
          S.hit(true);
          E.addSlash(fp.x, fp.y, this.facing > 0 ? 0 : Math.PI, 36, 1.2, '#66eeff', true);
          E.triggerHitStop(7, 4.5);
          if (boss && !boss.isDead()) {
            this.registerHit(120, true);
            boss.onHit(120, fp.x, fp.y, true, '120!');
          }
        } else if (this.multiHitStep === 1 && this.stateTimer >= 16) {
          this.multiHitStep = 2;
          this.vx = -this.facing * 3.8;
          S.swordSwing(); S.bossSlam();
          E.triggerHitStop(15, 9.5);
          E.triggerImpactFrame(3);
          E.triggerFlash(0.45, '#ffaa33');
          E.addSlash(fp.x, fp.y, this.facing > 0 ? -0.3 : Math.PI + 0.3, 64, 2.8, '#ffe066', true);
          E.spawnHeavyImpact(fp.x, fp.y, this.facing, '#ffaa33');
          if (boss && !boss.isDead()) {
            this.registerHit(260, true);
            boss.onHit(260, fp.x, fp.y - 8, true, '致命 260!!');
            TP.BossUtil.onFatalStrike(boss, 380);
          }
        }
        this.vx *= Math.pow(0.85, dt);
        if (this.stateTimer >= 32) {
          this.state = this.grounded ? 'IDLE' : 'JUMP';
        }
      } else if (this.attackType === 'NORMAL1' && this.stateTimer >= 10 && I.isDown('attack') && this.grounded && this.canUseStamina()) {
        this.startCharge(0);
      } else if (this.attackType === 'PLUNGE') {
        this.vy = 8.8;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6 });
        this.checkAttackHit(boss);
        if (this.y >= GY) {
          const dropDist = Math.max(15, GY - this.plungeStartY);
          const isHighDrop = dropDist >= 55;
          S.bossSlam();
          E.triggerHitStop(isHighDrop ? 8 : 5, isHighDrop ? 6 : 3.5);
          if (isHighDrop) E.triggerZoom(1.07, 10);
          E.addShockwave(this.x, GY, isHighDrop ? '#ffe066' : '#66eeff', 44 + dropDist * 0.25, isHighDrop ? 3 : 2);
          E.spawnParticles(this.x, GY, isHighDrop ? '#ffe066' : '#88eeff', isHighDrop ? 24 : 14, 3.8, 2.2);

          if (dropDist >= 40 && !this.attackHitIds.has('HIT') && boss && !boss.isDead()) {
            const targets = boss.getHitTargets();
            for (const t of targets) {
              if (Math.hypot(this.x - t.x, (GY - 8) - t.y) <= 44 + t.r) {
                this.attackHitIds.add('HIT');
                const waveDmg = Math.round((45 + Math.min(40, dropDist * 0.35)) * t.mult);
                this.registerHit(waveDmg, t.crit);
                boss.onHit(waveDmg, t.x, t.y, t.crit, `衝撃波 ${waveDmg}`, t.targetRef);
                TP.BossUtil.applyPosture(boss, 14);
                break;
              }
            }
          }
          this.state = 'IDLE';
        }
      } else {
        this.vx *= Math.pow(0.84, dt);
        if (this.attackType !== 'STINGER' && this.attackType !== 'ULT' && this.attackType !== 'TRUE_ULT') this.vy += 0.22 * dt;

        if (this.attackType === 'CHARGE_SLASH' && this.releasedChargeLevel === 3) {
          if (this.multiHitStep === 0 && this.stateTimer >= 2) {
            this.multiHitStep = 1;
            this.attackHitIds.clear();
          } else if (this.multiHitStep === 1 && this.stateTimer >= 8) {
            this.multiHitStep = 2;
            this.attackHitIds.clear();
          }
          if (this.stateTimer >= 2 && this.stateTimer <= 18) this.checkAttackHit(boss);
        } else if (this.attackType === 'ULT') {
          const thr = [3, 9, 16];
          if (this.multiHitStep < thr.length && this.stateTimer >= thr[this.multiHitStep]) {
            this.multiHitStep++;
            this.attackHitIds.clear();
            E.addSlash(this.x + this.facing * 20, this.y - 12, (Math.random() - 0.5) * 1.4 + (this.facing > 0 ? 0 : Math.PI), 48, 2.5, '#66eeff', true);
          }
          if (this.stateTimer >= 2 && this.stateTimer <= 24) this.checkAttackHit(boss);
        } else if (this.attackType === 'TRUE_ULT') {
          const thr = [2, 6, 10, 14, 20];
          if (this.multiHitStep < thr.length && this.stateTimer >= thr[this.multiHitStep]) {
            this.multiHitStep++;
            this.attackHitIds.clear();
            E.addSlash(this.x + this.facing * 24, this.y - 12, (Math.random() - 0.5) * 2.0 + (this.facing > 0 ? 0 : Math.PI), 62, 2.8, this.multiHitStep === 5 ? '#ffe066' : '#ff7722', true);
          }
          if (this.stateTimer >= 2 && this.stateTimer <= 26) this.checkAttackHit(boss);
        } else {
          if (this.stateTimer >= 2 && this.stateTimer <= 14) this.checkAttackHit(boss);
        }

        const endDur = (this.attackType === 'ULT' || this.attackType === 'TRUE_ULT') ? 28
          : (this.attackType === 'CHARGE_SLASH' ? (this.releasedChargeLevel === 3 ? 28 : 22)
          : (this.attackType === 'NORMAL3' ? 24
          : (this.attackType === 'UPPER' || this.attackType === 'STINGER' || this.attackType === 'COUNTER' || this.attackType === 'AIR_SLASH' ? 17 : 14)));
        if (this.stateTimer >= endDur) this.state = this.grounded ? 'IDLE' : 'JUMP';
      }

    } else if (this.state === 'HURT') {
      this.vx *= 0.92; this.vy += 0.27 * dt;
      if (this.stateTimer > 20) this.state = this.grounded ? 'IDLE' : 'JUMP';
    }

    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.y >= GY) {
      this.y = GY; this.vy = 0; this.grounded = true; this.jumpsLeft = 2; this.wireLeft = 1; this.airSlashCount = 0;
    } else this.grounded = false;
    this.x = Math.max(18, Math.min(WW - 18, this.x));

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= 0.08 * dt;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    let prevX = this.x - this.facing * 2, prevY = this.y - 13;
    for (let i = 0; i < this.scarf.length; i++) {
      const s = this.scarf[i];
      s.x += -this.facing * 0.85 - this.vx * 0.15;
      s.y += Math.sin(performance.now() * 0.015 + i * 0.8) * 0.45 + 0.2;
      const dx = s.x - prevX, dy = s.y - prevY, d = Math.hypot(dx, dy) || 1;
      if (d > 2.6) { s.x = prevX + (dx / d) * 2.6; s.y = prevY + (dy / d) * 2.6; }
      prevX = s.x; prevY = s.y;
    }
  },

  checkAttackHit(boss) {
    if (!boss || boss.isDead()) return;
    let hx = this.x + this.facing * 18, hy = this.y - 12, reach = 26, baseDmg = 26, postureDmg = 8;

    if (this.attackType === 'NORMAL2') { baseDmg = 32; postureDmg = 10; }
    else if (this.attackType === 'NORMAL3') { baseDmg = 60; reach = 34; postureDmg = 20; }
    else if (this.attackType === 'AIR_SLASH') { baseDmg = 28; reach = 28; postureDmg = 6; }
    else if (this.attackType === 'CHARGE_SLASH') {
      const lv = this.releasedChargeLevel;
      if (lv === 1) { baseDmg = 95; reach = 38; postureDmg = 26; }
      else if (lv === 2) { baseDmg = 165; reach = 46; postureDmg = 46; }
      else {
        baseDmg = this.multiHitStep <= 1 ? 195 : 90;
        reach = this.multiHitStep <= 1 ? 54 : 60;
        postureDmg = this.multiHitStep <= 1 ? 52 : 28;
        hx = this.x + this.facing * 24;
        hy = this.y - 24;
      }
    }
    else if (this.attackType === 'UPPER') { baseDmg = 52; hy -= 8; reach = 32; postureDmg = 18; }
    else if (this.attackType === 'PLUNGE') {
      const dropBonus = Math.min(1.45, 1 + Math.max(0, this.y - this.plungeStartY) / 180);
      baseDmg = Math.round(72 * dropBonus); hx = this.x; hy = this.y - 6; reach = 28;
      postureDmg = Math.round(16 * dropBonus);
    }
    else if (this.attackType === 'STINGER') { baseDmg = 56; reach = 34; postureDmg = 18; }
    else if (this.attackType === 'COUNTER') { baseDmg = 190; reach = 46; postureDmg = 32; }
    else if (this.attackType === 'ULT') {
      baseDmg = this.multiHitStep >= 3 ? 160 : 90;
      reach = 68; postureDmg = 18;
    }
    else if (this.attackType === 'TRUE_ULT') {
      baseDmg = this.multiHitStep >= 5 ? 210 : 80;
      reach = 86; postureDmg = 15;
    }

    if (this.attackHitIds.has('HIT')) return;
    const targets = boss.getHitTargets();
    let bestT = null, bestScore = -1, bestDist = Infinity;
    for (const t of targets) {
      const d = Math.hypot(hx - t.x, hy - t.y);
      if (d <= reach + t.r) {
        if (t.mult > bestScore || (t.mult === bestScore && d < bestDist)) {
          bestT = t; bestScore = t.mult; bestDist = d;
        }
      }
    }
    if (bestT) {
      const t = bestT;
      this.attackHitIds.add('HIT');
      const dmg = Math.round(baseDmg * t.mult);
      this.registerHit(dmg, t.crit);
      boss.onHit(dmg, (hx + t.x) * 0.5, (hy + t.y) * 0.5, t.crit, null, t.targetRef, t.id);
      const pMult = (t.postureMult !== undefined) ? t.postureMult : (t.crit ? 1.15 : 1.0);
      TP.BossUtil.applyPosture(boss, postureDmg * pMult);

      const E = TP.Effects;
      const hitX = (hx + t.x) * 0.5, hitY = (hy + t.y) * 0.5;

      if (this.attackType === 'CHARGE_SLASH') {
        if (this.releasedChargeLevel === 3) {
          E.triggerHitStop(this.multiHitStep <= 1 ? 12 : 7, 8);
          if (this.multiHitStep <= 1) {
            E.triggerImpactFrame(2);
            E.triggerZoom(1.12, 16);
            if (boss.onHeavyFlinch) boss.onHeavyFlinch(this.facing);
          }
          E.spawnHeavyImpact(hitX, hitY, this.facing, '#ffe066');
        } else if (this.releasedChargeLevel === 2) {
          E.triggerHitStop(7, 4.5);
          E.triggerZoom(1.06, 10);
          E.spawnHeavyImpact(hitX, hitY, this.facing, '#ffaa44');
        } else {
          E.triggerHitStop(4, 2.5);
        }
      } else if (this.attackType === 'COUNTER') {
        E.triggerHitStop(10, 5.5);
        E.triggerZoom(1.08, 12);
        E.spawnHeavyImpact(hitX, hitY, this.facing, '#ffe066');
      } else if (this.attackType === 'ULT' || this.attackType === 'TRUE_ULT') {
        const isFinal = (this.attackType === 'ULT' && this.multiHitStep >= 3) || (this.attackType === 'TRUE_ULT' && this.multiHitStep >= 5);
        E.triggerHitStop(isFinal ? 12 : 3, isFinal ? 7 : 2.5);
        if (isFinal) {
          E.triggerImpactFrame(2);
          E.triggerZoom(this.attackType === 'TRUE_ULT' ? 1.14 : 1.09, 16);
          E.spawnHeavyImpact(hitX, hitY, this.facing, '#ffaa33');
        }
      } else if (this.attackType === 'NORMAL3') {
        E.triggerHitStop(6, 3.5);
      } else if (this.attackType === 'PLUNGE') {
        const dropDist = Math.max(0, this.y - this.plungeStartY);
        const isHigh = dropDist >= 55;
        E.triggerHitStop(isHigh ? 10 : 6, isHigh ? 6.5 : 3.5);
        if (isHigh) {
          E.triggerImpactFrame(2);
          E.triggerZoom(1.10, 14);
          E.spawnHeavyImpact(hitX, hitY, this.facing, '#66ffff');
          if (t.crit && boss.onHeavyFlinch) boss.onHeavyFlinch(this.facing);
        }
        const fx = boss.getFocusX(this.x);
        this.vy = -3.4;
        this.vx = (this.x < fx ? -1 : 1) * 3.2;
        this.state = 'JUMP';
        if (t.crit) E.spawnFloatingText(this.x, this.y - 22, 'WEAKPOINT CRUSH!', '#ffe066', 22);
      } else if (this.attackType === 'AIR_SLASH') {
        E.triggerHitStop(3, 2);
        this.vy = -2.2;
      } else {
        E.triggerHitStop(2, 1.5);
      }
    }
  },

  registerHit(dmg, isCrit) {
    this.currentHitCombo++;
    this.hitComboTimer = 140;
    if (this.currentHitCombo > this.maxCombo) this.maxCombo = this.currentHitCombo;
    this.gauge = Math.min(this.maxGauge, this.gauge + (isCrit ? 8 : 4));
  },

  receiveAttack(rawDmg, knockDir, ax, ay, canParry, boss, onParryCallback = null) {
    if (TP.Game.state !== 'BATTLE') return;
    if (this.invulnTimer > 0) {
      if (this.state === 'DASH' && !this.justDodgedThisDash) {
        this.justDodgedThisDash = true;
        this.stamina = Math.min(this.maxStamina, this.stamina + 18);
        this.staminaExhausted = false;
        this.quickChargeTimer = 75;
        this.gauge = Math.min(this.maxGauge, this.gauge + 10);
        TP.Sound.dash();
        TP.Effects.triggerSlowMo(6, 0.45);
        TP.Effects.addShockwave(this.x, this.y - 10, '#66eeff', 38, 2);
        TP.Effects.spawnParticles(this.x, this.y - 10, '#88ffff', 16, 3.8, 2);
        TP.Effects.spawnFloatingText(this.x, this.y - 26, 'JUST DODGE! (高速溜め)', '#66eeff', 22);
      }
      return;
    }
    const E = TP.Effects, S = TP.Sound;

    if (canParry && this.state === 'PARRY' && this.parryWindow > 0) {
      this.parryCount++;
      this.parryCooldown = 0;
      this.parryPenaltyCount = 0;
      this.parryPenaltyTimer = 0;
      this.guardedThisParry = true;
      this.invulnTimer = 22;
      this.counterWindow = 48;
      this.plungeCooldown = 0;
      this.stamina = Math.min(this.maxStamina, this.stamina + 25);
      this.staminaExhausted = false;
      this.gauge = Math.min(this.maxGauge, this.gauge + 25);
      this.state = 'IDLE';
      this.vx = -knockDir * 1.4;

      S.parry();
      E.triggerHitStop(10, 5.5);
      E.triggerZoom(1.09, 13);
      E.triggerSlowMo(14, 0.3);
      E.triggerFlash(0.35, '#ffe877');

      const px = (this.x + ax) * 0.5, py = this.y - 12;
      E.addShockwave(px, py, '#ffe055', 75, 3);
      E.spawnParticles(px, py, '#ffee77', 30, 5.2, 2, 0.08);
      for (let i = 0; i < 6; i++) E.addSparkLine(px, py, Math.random() * Math.PI * 2, 22, '#ffe877');
      E.spawnFloatingText(this.x, this.y - 26, 'JUST PARRY!', '#ffe055', 26);

      if (onParryCallback) {
        onParryCallback();
      } else if (boss && boss.onParried) {
        boss.onParried(knockDir);
      }
      return;
    }

    if (canParry && this.state === 'PARRY') {
      this.guardedThisParry = true;
      const chip = Math.max(1, Math.round(rawDmg * 0.25));
      this.hp = Math.max(0, this.hp - chip);
      this.consumeStamina(36);

      if (this.stamina <= 0) {
        this.invulnTimer = 18;
        this.state = 'GUARD_BREAK';
        this.stateTimer = 0;
        this.vx = knockDir * 4.2;
        S.damage();
        E.triggerHitStop(7, 5);
        E.triggerFlash(0.28, '#ff5522');
        E.spawnParticles(this.x, this.y - 10, '#ff8844', 16, 3.5, 2);
        E.spawnFloatingText(this.x, this.y - 26, `GUARD BREAK! -${chip}`, '#ff6644', 24);
      } else {
        this.invulnTimer = 24;
        this.vx = knockDir * 3.4;
        S.guard();
        E.triggerHitStop(4, 2.5);
        E.spawnParticles(this.x, this.y - 10, '#aaaaff', 10, 2.8, 1.5);
        E.spawnFloatingText(this.x, this.y - 24, `GUARD -${chip}`, '#aaccff', 18);
      }
    } else {
      this.hp = Math.max(0, this.hp - rawDmg);
      this.invulnTimer = 26;
      this.state = 'HURT';
      this.stateTimer = 0;
      this.vx = knockDir * 4.5;
      this.vy = -2.6;
      this.grounded = false;
      this.currentHitCombo = 0;
      S.damage();
      E.triggerHitStop(8, 5.5);
      E.triggerFlash(0.35, '#ff2222');
      E.spawnParticles(this.x, this.y - 10, '#ff4444', 18, 3.8, 2);
      E.spawnFloatingText(this.x, this.y - 24, `-${rawDmg}`, '#ff5555', 24);
    }

    if (this.hp <= 0) {
      TP.Game.onPlayerDied();
    }
  },

  draw(ctx) {
    if (this.state === 'WIRE' && this.wireTarget) {
      ctx.strokeStyle = '#66ffff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(Math.round(this.x), Math.round(this.y - 12));
      ctx.lineTo(Math.round(this.wireTarget.x), Math.round(this.wireTarget.y)); ctx.stroke();
    }
    for (const ai of this.afterimages) {
      ctx.save(); ctx.globalAlpha = ai.alpha * 0.55; ctx.fillStyle = '#44ddff';
      ctx.fillRect(Math.round(ai.x - 4), Math.round(ai.y - 17), 8, 17); ctx.restore();
    }
    ctx.fillStyle = this.counterWindow > 0 ? '#ffe055' : (this.quickChargeTimer > 0 ? '#66eeff' : (this.state === 'HEAL' ? '#55ff99' : (this.slowTimer > 0 ? '#44ffaa' : '#ff3355')));
    for (let i = 0; i < this.scarf.length; i++) {
      const sz = i < 3 ? 2 : 1;
      ctx.fillRect(Math.round(this.scarf[i].x), Math.round(this.scarf[i].y), sz, sz);
    }

    if (this.state === 'CHARGE') {
      const col = this.chargeLevel === 3 ? '#ffe066' : (this.chargeLevel === 2 ? '#ffaa44' : '#66eeff');
      ctx.save();
      ctx.globalAlpha = this.chargeLevel === 3 ? 0.55 : 0.32;
      ctx.strokeStyle = col;
      ctx.lineWidth = this.chargeLevel === 3 ? 2 : 1;
      const rad = 11 + Math.sin(performance.now() * 0.03) * 2;
      ctx.beginPath(); ctx.arc(Math.round(this.x), Math.round(this.y - 10), rad, 0, Math.PI * 2); ctx.stroke();

      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#090b12';
      ctx.fillRect(Math.round(this.x - 12), Math.round(this.y + 3), 24, 3);
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(this.x - 11), Math.round(this.y + 4), Math.round(22 * Math.min(1, this.chargeTime / 45)), 1);
      ctx.restore();
    }

    const sp = TP.PixelArt.playerSprites;
    let spr = sp.idle;
    if (this.state === 'RUN' || this.state === 'HEAL') spr = (Math.floor(performance.now() / 110) % 2 === 0) ? sp.run1 : sp.run2;
    else if (this.state === 'JUMP' || this.state === 'WIRE') spr = sp.jump;
    else if (this.state === 'PARRY' || this.state === 'CHARGE') spr = sp.parry;
    else if (this.state === 'ATTACK') spr = this.attackType === 'PLUNGE' ? sp.plunge : sp.attack;

    ctx.save();
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer / 3) % 2 === 0 && this.state !== 'DASH') {
      ctx.globalAlpha = 0.45;
    }
    if (this.state === 'GUARD_BREAK') {
      ctx.filter = 'brightness(0.75) sepia(1) hue-rotate(-30deg)';
    } else if (this.state === 'HEAL' || this.chargePeakFlash > 0 || (this.state === 'PARRY' && this.parryWindow > 0)) {
      ctx.filter = 'brightness(1.5)';
    }

    const jitterX = (this.state === 'CHARGE' && this.chargeLevel === 3) ? (Math.random() - 0.5) * 1.6 : 0;
    ctx.translate(Math.round(this.x + jitterX), Math.round(this.y));
    ctx.scale(this.facing, 1);

    if (this.state === 'DASH' && this.stateTimer < 12) {
      ctx.translate(0, -8);
      ctx.rotate((this.stateTimer / 12) * Math.PI * 2);
      ctx.drawImage(sp.jump, -Math.floor(sp.jump.width / 2), -Math.floor(sp.jump.height / 2));
    } else {
      ctx.drawImage(spr, -Math.floor(spr.width / 2), -spr.height);
    }
    ctx.restore();
  }
};