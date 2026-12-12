window.TP = window.TP || {};
TP.Bosses = TP.Bosses || {};

TP.BossUtil = {
  lerp(a, b, t) { return a + (b - a) * t; },

  pointToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  },

  // 既存ボス互換用
  drawWindupCross(ctx, x, y, isUnblockable) {
    const col = isUnblockable ? '#ff2222' : '#ffe044';
    const sx = Math.round(x), sy = Math.round(y);
    const len = 15 + (Math.floor(performance.now() / 55) % 5);
    ctx.fillStyle = col;
    ctx.fillRect(sx - len, sy - 1, len * 2, 2);
    ctx.fillRect(sx - 1, sy - len, 2, len * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
  },

  // 無音でもタイミング＆ディレイが視認できる「収束リング予兆」
  // progress: 0.0（開始） -> 1.0（攻撃発生瞬間）
  drawTelegraphRing(ctx, x, y, progress, isUnblockable = false) {
    const p = Math.max(0, Math.min(1, progress));
    const sx = Math.round(x), sy = Math.round(y);
    const outerR = Math.max(4, Math.round(34 * (1 - p) + 4));
    const col = isUnblockable ? '#ff2233' : '#ffe055';

    ctx.save();
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.4 + p * 0.6;
    ctx.lineWidth = p > 0.82 ? 2 : 1;
    ctx.beginPath();
    ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // 芯の収束基準円
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.stroke();

    // 直前フラッシュ（p >= 0.85で弾き・回避の合図）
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

  // 地面・落下攻撃の危険予測エリア（塗りつぶしが満ちた瞬間に着弾）
  drawDangerZone(ctx, x, y, w, h, progress) {
    const p = Math.max(0, Math.min(1, progress));
    const rx = Math.round(x - w / 2), ry = Math.round(y - h);
    ctx.save();
    ctx.fillStyle = 'rgba(255, 35, 35, 0.22)';
    ctx.fillRect(rx, ry, Math.round(w), Math.round(h));
    ctx.fillStyle = 'rgba(255, 50, 35, 0.52)';
    const fillW = Math.round(w * p);
    ctx.fillRect(Math.round(x - fillW / 2), ry, fillW, Math.round(h));
    ctx.strokeStyle = '#ff3333';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx, ry, Math.round(w), Math.round(h));
    ctx.restore();
  },

  // 致命の一撃 受付マーカー
  drawFatalMarker(ctx, x, y) {
    const sx = Math.round(x), sy = Math.round(y);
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

  // 部位破壊マネージャ（Phase 4以降で各ボスに組み込み）
  createPartBreaker(defs) {
    const parts = {};
    for (const key in defs) {
      parts[key] = {
        hp: defs[key].hp,
        maxHp: defs[key].hp,
        broken: false,
        label: defs[key].label || `${key} BREAK!`
      };
    }
    return {
      parts,
      isBroken(key) { return parts[key] ? parts[key].broken : false; },
      damage(key, dmg, hitX, hitY) {
        const pt = parts[key];
        if (!pt || pt.broken) return false;
        pt.hp = Math.max(0, pt.hp - dmg);
        if (pt.hp <= 0) {
          pt.broken = true;
          const E = TP.Effects, S = TP.Sound;
          S.bossSlam();
          E.triggerHitStop(9, 6);
          E.triggerImpactFrame(2);
          E.addShockwave(hitX, hitY, '#ffaa33', 90, 3);
          E.spawnHeavyImpact(hitX, hitY, 1, '#ffaa33');
          E.spawnFloatingText(hitX, hitY - 22, `部位破壊！ ${pt.label}`, '#ffbb33', 26);
          return true;
        }
        return false;
      }
    };
  },

  // --- 体幹ゲージ & 致命の一撃 共通インターフェース（リワーク済み/既存ボス両対応） ---

  isBossStaggered(boss) {
    if (!boss) return false;
    if (boss.state === 'STAGGER') return true;
    if (boss.a && boss.a.state === 'STAGGER') return true;
    return false;
  },

  isFatalReady(boss) {
    if (!boss || boss.isDead()) return false;
    if (boss.isFatalReady) return boss.isFatalReady();
    return this.isBossStaggered(boss) && !boss._fatalTaken;
  },

  getFatalPos(boss) {
    if (!boss) return { x: 480, y: TP.Const.GROUND_Y - 30 };
    if (boss.getFatalPos) return boss.getFatalPos();
    if (boss.corePos && boss.corePos.y > TP.Const.GROUND_Y - 125) return { x: boss.corePos.x, y: boss.corePos.y };
    if (boss.headPos && boss.headPos.y > TP.Const.GROUND_Y - 125) return { x: boss.headPos.x, y: boss.headPos.y };
    if (boss.a) return { x: boss.a.x, y: TP.Const.GROUND_Y - 45 };
    return { x: boss.getFocusX(TP.Player.x), y: TP.Const.GROUND_Y - 32 };
  },

  applyPosture(boss, amount) {
    if (!boss || boss.isDead() || amount <= 0) return;
    if (boss.addPosture) {
      boss.addPosture(amount);
      return;
    }
    // 既存ボス用フォールバック
    if (this.isBossStaggered(boss) || boss.state === 'PHASE_CHANGE') return;
    if (boss._posture === undefined) boss._posture = 0;
    boss._maxPosture = boss._maxPosture || 120;
    boss._postureDelay = 150;
    boss._posture = Math.min(boss._maxPosture, boss._posture + amount);
    if (boss._posture >= boss._maxPosture) {
      boss._posture = 0;
      boss._fatalTaken = false;
      const dir = TP.Player.x < boss.getFocusX(TP.Player.x) ? 1 : -1;
      if (boss.onParried) {
        boss.comboHitsLeft = 0;
        boss.comboLeft = 0;
        boss.onParried(dir);
      }
      const fp = this.getFatalPos(boss);
      TP.Effects.triggerHitStop(8, 6);
      TP.Effects.addShockwave(fp.x, fp.y, '#ffe055', 110, 3);
      TP.Effects.spawnFloatingText(fp.x, fp.y - 38, 'STANCE BROKEN!! 致命チャンス！', '#ffe055', 26);
    }
  },

  updateGenericPosture(boss, dt) {
    if (!boss || boss.updatePosture) {
      if (boss && boss.updatePosture) boss.updatePosture(dt);
      return;
    }
    if (boss._posture === undefined) boss._posture = 0;
    boss._maxPosture = boss._maxPosture || 120;
    if (!this.isBossStaggered(boss)) {
      boss._fatalTaken = false;
      if (boss._postureDelay > 0) boss._postureDelay -= dt;
      else if (boss._posture > 0) boss._posture = Math.max(0, boss._posture - 0.16 * dt);
    }
  },

  onFatalStrike(boss, totalDmg) {
    if (!boss) return;
    boss._fatalTaken = true;
    boss._posture = 0;
    if (boss.onFatalHit) {
      boss.onFatalHit(totalDmg);
    } else {
      // 既存ボス：致命後はダウン終了へ向かわせる
      if (boss.state === 'STAGGER') boss.stateTimer = Math.max(boss.stateTimer, 88);
      if (boss.a && boss.a.state === 'STAGGER') boss.a.timer = Math.max(boss.a.timer, 78);
    }
  }
};