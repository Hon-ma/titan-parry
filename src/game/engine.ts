import { AshuraBoss } from './bosses/ashura';
import { BossUtil } from './bosses/baseBoss';
import { NatureBoss } from './bosses/nature';
import { SandwormBoss } from './bosses/sandworm';
import { SlimeBoss } from './bosses/slime';
import { VolcanosBoss } from './bosses/volcanos';
import { Const } from './constants';
import { Effects } from './effects';
import { Input } from './input';
import { PixelArt } from './pixelArt';
import { Player } from './player';
import { Sound } from './sound';
import { BossEntity, BossRecord, GameState, MovieFlags } from './types';

const RECORDS_STORAGE_KEY = 'titan_parry_records';

export class GameEngine {
  private dispCanvas: HTMLCanvasElement;
  private dCtx: CanvasRenderingContext2D;
  private pixCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  state: GameState = 'TITLE';
  bossList: BossEntity[] = [
    VolcanosBoss,
    SlimeBoss,
    SandwormBoss,
    NatureBoss,
    AshuraBoss,
  ];
  selectedIndex = 0;
  boss: BossEntity = VolcanosBoss;
  battleTime = 0;
  movieTimer = 0;
  movieFlags: MovieFlags = { landed: false, roared: false, eyeFlashed: false };
  playerDeathTimer = 0;
  endOverlayTimer = 0;
  records: Record<string, BossRecord> = {};

  private rafId: number | null = null;
  private cleanupInput: (() => void) | null = null;
  private destroyed = false;

  constructor(displayCanvas: HTMLCanvasElement) {
    this.dispCanvas = displayCanvas;
    const dCtx = displayCanvas.getContext('2d');
    if (!dCtx) {
      throw new Error('Failed to acquire 2D context for display canvas');
    }
    this.dCtx = dCtx;

    this.pixCanvas = document.createElement('canvas');
    this.pixCanvas.width = Const.PW;
    this.pixCanvas.height = Const.PH;
    const pCtx = this.pixCanvas.getContext('2d');
    if (!pCtx) {
      throw new Error('Failed to acquire 2D context for pixel canvas');
    }
    pCtx.imageSmoothingEnabled = false;
    this.ctx = pCtx;
  }

  mount(): () => void {
    this.destroyed = false;
    this.cleanupInput = Input.init();
    PixelArt.initAssets();
    Effects.init();
    Player.setCallbacks({
      isBattleActive: () => this.state === 'BATTLE',
      onDied: () => this.onPlayerDied(),
    });

    this.boss = this.bossList[0];
    this.boss.reset();

    try {
      const saved = localStorage.getItem(RECORDS_STORAGE_KEY);
      if (saved) {
        this.records = JSON.parse(saved) as Record<string, BossRecord>;
      }
    } catch {
      // Ignore storage errors
    }

    const tick = () => {
      if (this.destroyed) return;
      this.update();
      this.draw();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);

    return () => this.destroy();
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.cleanupInput) {
      this.cleanupInput();
      this.cleanupInput = null;
    }
  }

  startBossBattle(playMovie: boolean) {
    const b = this.bossList[this.selectedIndex];
    this.boss = b;
    Player.reset();
    Effects.clear();
    Input.clearAll();
    this.battleTime = 0;
    this.playerDeathTimer = 0;
    this.endOverlayTimer = 0;

    if (playMovie && b.setupMovie) {
      this.state = 'MOVIE';
      this.movieTimer = 0;
      this.movieFlags = { landed: false, roared: false, eyeFlashed: false };
      Effects.camX = 0;
      b.setupMovie();
    } else {
      this.state = 'BATTLE';
      b.reset();
      Effects.camX = Math.max(
        0,
        Math.min(
          Const.WORLD_W - Const.PW,
          Player.x * 0.55 + b.getFocusX(Player.x) * 0.45 - Const.PW / 2
        )
      );
    }
  }

  onPlayerDied() {
    if (this.state !== 'BATTLE') return;
    this.state = 'PLAYER_DYING';
    this.playerDeathTimer = 0;
    this.endOverlayTimer = 0;
    Player.state = 'DEAD';
    Player.stateTimer = 0;
    Player.invulnTimer = 999;
    if (Player.grounded) {
      Player.vy = -2.2;
      Player.grounded = false;
    }
    Input.clearAll();
    Effects.triggerSlowMo(92, 0.24);
    Effects.triggerZoom(1.1, 88);
    Effects.triggerFlash(0.42, '#bb1122');
    Sound.damage();
  }

  saveRecord(rank: 'S' | 'A' | 'B') {
    const id = this.boss.id;
    const prev = this.records[id];
    const isBetter = !prev || this.battleTime < prev.time;
    this.records[id] = {
      cleared: true,
      time: isBetter ? this.battleTime : prev.time,
      rank: prev && prev.rank === 'S' ? 'S' : rank,
    };
    try {
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(this.records));
    } catch {
      // Ignore storage errors
    }
  }

  updateCamera(dt: number) {
    const PW = Const.PW;
    const WW = Const.WORLD_W;
    const px = Player.x;
    const bx = this.boss.getFocusX(px);
    const bossBusy = this.boss.state === 'WINDUP' || this.boss.state === 'ATTACK';
    const bWeight = bossBusy ? 0.48 : 0.42;
    let targetCam = px * (1 - bWeight) + bx * bWeight - PW / 2;
    targetCam = Math.max(px - PW + 58, Math.min(px - 58, targetCam));
    targetCam = Math.max(0, Math.min(WW - PW, targetCam));
    Effects.camX = BossUtil.lerp(Effects.camX, targetCam, 0.13 * dt);
  }

  update() {
    const I = Input;
    const E = Effects;
    const S = Sound;

    if (this.state === 'TITLE') {
      E.updateAmbient();
      E.camX = 320;
      if (this.boss.breathPhase !== undefined) this.boss.breathPhase += 0.03;
      if (I.anyPressed()) {
        S.confirm();
        this.state = 'SELECT';
      }
      I.endFrame();
      return;
    }

    if (this.state === 'SELECT') {
      E.updateAmbient();
      if (I.wasPressed('left') || I.wasPressed('up')) {
        this.selectedIndex = (this.selectedIndex - 1 + this.bossList.length) % this.bossList.length;
        this.boss = this.bossList[this.selectedIndex];
        this.boss.reset();
        S.select();
      } else if (I.wasPressed('right') || I.wasPressed('down')) {
        this.selectedIndex = (this.selectedIndex + 1) % this.bossList.length;
        this.boss = this.bossList[this.selectedIndex];
        this.boss.reset();
        S.select();
      } else if (I.wasPressed('selectConfirm')) {
        S.confirm();
        this.startBossBattle(true);
      } else if (I.wasPressed('back')) {
        this.state = 'TITLE';
      }
      I.endFrame();
      return;
    }

    if (this.state === 'MOVIE') {
      this.movieTimer++;
      E.updateAmbient();
      E.update(1.0);
      const done = this.boss.updateMovie(this.movieTimer, this.movieFlags);
      if (done || (this.movieTimer > 15 && I.wasPressed('skip'))) {
        if (!done) {
          this.boss.reset();
          E.camX = Math.max(
            0,
            Math.min(
              Const.WORLD_W - Const.PW,
              Player.x * 0.55 + this.boss.getFocusX(Player.x) * 0.45 - Const.PW / 2
            )
          );
        }
        I.clearAll();
        this.state = 'BATTLE';
      }
      I.endFrame();
      return;
    }

    if (this.state === 'PHASE_MOVIE') {
      if (E.impactFrames > 0) E.impactFrames--;
      if (E.hitStop > 0) {
        E.hitStop--;
        E.shakeMag *= 0.88;
        E.updateZoom();
        I.endFrame();
        return;
      }
      if (E.slowMoTimer > 0) {
        E.slowMoTimer--;
        if (E.slowMoTimer === 0) E.timeScale = 1.0;
      }

      const dt = E.timeScale;
      const now = performance.now();
      this.movieTimer++;
      I.recordDirection(Player.facing, now);
      Player.invulnTimer = 999;
      Player.slowTimer = 0;
      Player.update(dt, now, this.boss, { allowAttack: false });
      this.boss.update(dt, Player);
      BossUtil.updateGenericPosture(this.boss, dt);
      const bossFocus = this.boss.getFocusX(Player.x);
      let targetCam = Math.max(
        0,
        Math.min(Const.WORLD_W - Const.PW, bossFocus * 0.72 + Player.x * 0.28 - Const.PW / 2)
      );
      const minCamForPlayer = Math.max(0, Player.x - Const.PW + 58);
      const maxCamForPlayer = Math.max(0, Math.min(Const.WORLD_W - Const.PW, Player.x - 58));
      if (minCamForPlayer <= maxCamForPlayer) {
        targetCam = Math.max(minCamForPlayer, Math.min(maxCamForPlayer, targetCam));
      }
      E.camX = BossUtil.lerp(E.camX, targetCam, 0.14 * dt);
      E.updateAmbient();
      E.update(dt);
      I.updateBuffer(dt);

      const phaseEnded = this.boss.state !== 'PHASE_CHANGE' && this.boss.state !== 'SPLITTING';
      if (phaseEnded || (this.movieTimer > 15 && I.wasPressed('skip'))) {
        if (!phaseEnded) {
          this.boss.skipPhaseChange?.();
        }
        Player.invulnTimer = 35;
        E.zoom = 1.0;
        E.targetZoom = 1.0;
        I.clearAll();
        this.state = 'BATTLE';
      }
      I.endFrame();
      return;
    }

    if (this.state === 'DEATH_MOVIE') {
      if (E.impactFrames > 0) E.impactFrames--;
      if (E.hitStop > 0) {
        E.hitStop--;
        E.shakeMag *= 0.88;
        E.updateZoom();
        I.endFrame();
        return;
      }
      if (E.slowMoTimer > 0) {
        E.slowMoTimer--;
        if (E.slowMoTimer === 0) E.timeScale = 1.0;
      }

      const dt = E.timeScale;
      this.movieTimer++;
      this.settlePlayerForMovie(dt);
      this.boss.update(dt, Player);
      const targetCam = Math.max(0, Math.min(Const.WORLD_W - Const.PW, this.boss.getFocusX(Player.x) - Const.PW / 2));
      E.camX = BossUtil.lerp(E.camX, targetCam, 0.09 * Math.max(0.45, dt));
      E.updateAmbient();
      E.update(dt);

      if (this.boss.isDeathDone() || (this.movieTimer > 20 && I.wasPressed('skip'))) {
        E.timeScale = 1.0;
        E.slowMoTimer = 0;
        E.zoom = 1.0;
        E.targetZoom = 1.0;
        let rank: 'S' | 'A' | 'B' = 'B';
        if (this.battleTime < 90 && Player.hp >= 60) rank = 'S';
        else if (this.battleTime < 130) rank = 'A';
        this.saveRecord(rank);
        I.clearAll();
        this.endOverlayTimer = 0;
        this.state = 'VICTORY';
      }
      I.endFrame();
      return;
    }

    if (this.state === 'PLAYER_DYING') {
      if (E.impactFrames > 0) E.impactFrames--;
      if (E.hitStop > 0) {
        E.hitStop--;
        E.shakeMag *= 0.88;
        E.updateZoom();
        I.endFrame();
        return;
      }
      if (E.slowMoTimer > 0) {
        E.slowMoTimer--;
        if (E.slowMoTimer === 0) E.timeScale = 1.0;
      }

      const dt = Math.min(0.32, E.timeScale);
      const now = performance.now();
      this.playerDeathTimer++;

      Player.update(dt, now, this.boss);
      this.boss.update(dt, Player);
      BossUtil.updateGenericPosture(this.boss, dt);
      this.updateCamera(dt);
      E.updateAmbient();
      E.update(dt);

      if (this.playerDeathTimer >= 88) {
        E.timeScale = 1.0;
        E.slowMoTimer = 0;
        I.clearAll();
        this.endOverlayTimer = 0;
        this.state = 'GAMEOVER';
        S.playTone(130, 52, 0.75, 'triangle', 0.22);
      }

      I.endFrame();
      return;
    }

    if (this.state === 'VICTORY' || this.state === 'GAMEOVER') {
      this.endOverlayTimer++;
      E.update(0.4);
      const unlockDelay = this.state === 'GAMEOVER' ? 45 : 30;
      if (this.endOverlayTimer >= unlockDelay) {
        if (I.wasPressed('confirm')) {
          S.confirm();
          this.startBossBattle(false);
        } else if (I.wasPressed('back') || I.wasPressed('wire')) {
          S.select();
          this.state = 'SELECT';
        }
      }
      I.endFrame();
      return;
    }

    // BATTLE：ヒットストップ中は入力を捨てずに保持する
    if (E.impactFrames > 0) E.impactFrames--;
    if (E.hitStop > 0) {
      E.hitStop--;
      E.shakeMag *= 0.88;
      E.updateZoom();
      return;
    }
    if (E.slowMoTimer > 0) {
      E.slowMoTimer--;
      if (E.slowMoTimer === 0) E.timeScale = 1.0;
    }

    const dt = E.timeScale;
    this.battleTime += dt / 60;

    const now = performance.now();
    I.recordDirection(Player.facing, now);

    Player.update(dt, now, this.boss);
    this.boss.update(dt, Player);
    BossUtil.updateGenericPosture(this.boss, dt);
    this.updateCamera(dt);
    E.updateAmbient();
    E.update(dt);
    I.updateBuffer(dt);

    if (this.boss.isDead()) {
      this.state = 'DEATH_MOVIE';
      this.movieTimer = 0;
      Player.invulnTimer = 999;
      if (Player.state === 'ENGULFED') Player.state = Player.grounded ? 'IDLE' : 'JUMP';
      I.clearAll();
    } else if (this.boss.state === 'PHASE_CHANGE' || this.boss.state === 'SPLITTING') {
      this.state = 'PHASE_MOVIE';
      this.movieTimer = 0;
      Player.invulnTimer = 999;
      if (Player.state === 'ENGULFED' || Player.state === 'ATTACK' || Player.state === 'CHARGE' || Player.state === 'PARRY') {
        Player.state = Player.grounded ? 'IDLE' : 'JUMP';
        Player.stateTimer = 0;
        Player.chargeTime = 0;
        Player.chargeLevel = 1;
      }
      I.clearAll();
    }

    I.endFrame();
  }

  private settlePlayerForMovie(dt: number) {
    Player.invulnTimer = 999;
    Player.slowTimer = 0;
    Player.vx *= Math.pow(0.75, dt);
    if (!Player.grounded) {
      Player.vy += 0.27 * dt;
      Player.y += Player.vy * dt;
      if (Player.y >= Const.GROUND_Y) {
        Player.y = Const.GROUND_Y;
        Player.vy = 0;
        Player.grounded = true;
        Player.state = 'IDLE';
      }
    } else {
      Player.state = 'IDLE';
    }
    Player.x = Math.max(18, Math.min(Const.WORLD_W - 18, Player.x + Player.vx * dt));
    for (let i = Player.afterimages.length - 1; i >= 0; i--) {
      Player.afterimages[i].alpha -= 0.1 * dt;
      if (Player.afterimages[i].alpha <= 0) Player.afterimages.splice(i, 1);
    }
    let prevX = Player.x - Player.facing * 2;
    let prevY = Player.y - 13;
    for (let i = 0; i < Player.scarf.length; i++) {
      const s = Player.scarf[i];
      s.x += -Player.facing * 0.65;
      s.y += Math.sin(performance.now() * 0.015 + i * 0.8) * 0.35 + 0.15;
      const dx = s.x - prevX;
      const dy = s.y - prevY;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 2.6) {
        s.x = prevX + (dx / d) * 2.6;
        s.y = prevY + (dy / d) * 2.6;
      }
      prevX = s.x;
      prevY = s.y;
    }
  }

  draw() {
    const ctx = this.ctx;
    const dCtx = this.dCtx;
    const E = Effects;
    const C = Const;
    const cx = Math.round(E.camX);
    const sx = E.shakeMag > 0.2 ? Math.round((Math.random() - 0.5) * E.shakeMag * 2) : 0;
    const sy = E.shakeMag > 0.2 ? Math.round((Math.random() - 0.5) * E.shakeMag * 2) : 0;

    ctx.save();
    ctx.translate(sx, sy);

    const theme = this.boss && this.boss.stageTheme ? this.boss.stageTheme : 'ruins';
    const isUrban = theme === 'urban_ruins';
    const isDesert = theme === 'scorching_desert';
    const isGrove = theme === 'sacred_grove';

    const skyImg = isUrban
      ? PixelArt.urbanSkyCache
      : isDesert
        ? PixelArt.desertSkyCache
        : isGrove
          ? PixelArt.groveSkyCache
          : PixelArt.skyCache;
    const midImg = isUrban
      ? PixelArt.urbanMidCache
      : isDesert
        ? PixelArt.desertMidCache
        : isGrove
          ? PixelArt.groveMidCache
          : PixelArt.midCache;
    const floorImg = isUrban
      ? PixelArt.urbanFloorCache
      : isDesert
        ? PixelArt.desertFloorCache
        : isGrove
          ? PixelArt.groveFloorCache
          : PixelArt.floorCache;

    ctx.drawImage(skyImg, Math.round(-cx * 0.18), 0);
    ctx.drawImage(midImg, Math.round(-cx * 0.48), 0);
    if (!isUrban && this.boss && this.boss.phase === 2) {
      ctx.fillStyle = isDesert
        ? 'rgba(165, 28, 10, 0.24)'
        : isGrove
          ? 'rgba(10, 48, 66, 0.26)'
          : 'rgba(110, 18, 24, 0.22)';
      ctx.fillRect(0, 0, C.PW, C.GROUND_Y);
    }

    ctx.save();
    ctx.translate(-cx, 0);
    ctx.drawImage(floorImg, 0, C.GROUND_Y);
    if (isGrove && this.boss && this.boss.phase === 2) {
      const pulse = 0.35 + Math.sin(performance.now() * 0.008) * 0.2;
      ctx.fillStyle = `rgba(72, 235, 255, ${pulse})`;
      ctx.fillRect(0, C.GROUND_Y + 3, C.WORLD_W, 2);
    }
    ctx.fillStyle = isUrban ? '#48b848' : isDesert ? '#ffaa33' : isGrove ? (this.boss?.phase === 2 ? '#55ddff' : '#44ffaa') : '#4488ff';
    ctx.fillRect(0, 0, 3, C.GROUND_Y);
    ctx.fillRect(C.WORLD_W - 3, 0, 3, C.GROUND_Y);

    for (const bx of C.BRAZIERS) {
      if (isUrban) this.drawStreetLamp(ctx, bx, C.GROUND_Y);
      else if (isDesert) this.drawDesertObelisk(ctx, bx, C.GROUND_Y);
      else if (isGrove) this.drawGroveLantern(ctx, bx, C.GROUND_Y);
      else this.drawBrazier(ctx, bx, C.GROUND_Y);
    }
    for (const e of E.embers) {
      if (isUrban) {
        ctx.fillStyle =
          Math.floor(e.x) % 2 === 0 ? `rgba(120, 230, 100, ${e.alpha})` : `rgba(255, 255, 255, ${e.alpha})`;
        ctx.fillRect(Math.round(e.x), Math.round(e.y), 2, 1);
      } else if (isDesert) {
        const isDust = Math.floor(e.x) % 3 !== 0;
        ctx.fillStyle =
          this.boss && this.boss.phase === 2
            ? isDust
              ? `rgba(255, 165, 65, ${e.alpha * 0.85})`
              : `rgba(255, 85, 30, ${e.alpha})`
            : isDust
              ? `rgba(235, 185, 95, ${e.alpha * 0.75})`
              : `rgba(255, 225, 120, ${e.alpha * 0.9})`;
        ctx.fillRect(Math.round(e.x), Math.round(e.y), isDust ? 2 : 1, 1);
      } else if (isGrove) {
        const isAzure = Math.floor(e.x) % 2 === 0;
        ctx.fillStyle =
          this.boss && this.boss.phase === 2
            ? isAzure
              ? `rgba(90, 220, 255, ${e.alpha * 0.9})`
              : `rgba(115, 255, 175, ${e.alpha * 0.85})`
            : isAzure
              ? `rgba(120, 255, 200, ${e.alpha * 0.85})`
              : `rgba(195, 255, 145, ${e.alpha * 0.75})`;
        ctx.fillRect(Math.round(e.x), Math.round(e.y), isAzure ? 2 : 1, 1);
      } else {
        ctx.fillStyle =
          this.boss && this.boss.phase === 2
            ? `rgba(255, 110, 50, ${e.alpha})`
            : `rgba(90, 190, 255, ${e.alpha})`;
        ctx.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
      }
    }

    if (
      this.state === 'BATTLE' ||
      this.state === 'MOVIE' ||
      this.state === 'PHASE_MOVIE' ||
      this.state === 'DEATH_MOVIE' ||
      this.state === 'PLAYER_DYING'
    ) {
      this.drawAnchors(ctx);
      this.boss.draw(ctx, this.state, this.movieTimer);
      if (this.state === 'BATTLE' && BossUtil.isFatalReady(this.boss)) {
        const fp = BossUtil.getFatalPos(this.boss, Player);
        BossUtil.drawFatalMarker(ctx, fp.x, fp.y);
      }
      Player.draw(ctx);
      E.draw(ctx);
    } else if (this.state === 'TITLE') {
      this.boss.draw(ctx, this.state, 0);
    } else if (this.state === 'VICTORY' || this.state === 'GAMEOVER') {
      this.boss.draw(ctx, this.state, 0);
      Player.draw(ctx);
      E.draw(ctx);
    }
    ctx.restore();

    if (E.flashAlpha > 0.01) {
      ctx.fillStyle = E.flashColor;
      ctx.globalAlpha = E.flashAlpha;
      ctx.fillRect(0, 0, C.PW, C.PH);
      ctx.globalAlpha = 1;
    }

    if (E.impactFrames > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, C.PW, C.PH);
      ctx.restore();
    }
    ctx.restore();

    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    dCtx.imageSmoothingEnabled = false;
    dCtx.clearRect(0, 0, W, H);

    dCtx.save();
    if (E.zoom !== 1.0) {
      dCtx.translate(W / 2, H / 2);
      dCtx.scale(E.zoom, E.zoom);
      dCtx.translate(-W / 2, -H / 2);
    }
    dCtx.drawImage(this.pixCanvas, 0, 0, W, H);
    E.drawFloatingTextsHD(dCtx, W / C.PW, H / C.PH);
    dCtx.restore();

    if (this.state === 'TITLE') this.drawTitleOverlay();
    else if (this.state === 'SELECT') this.drawSelectOverlay();
    else if (this.state === 'MOVIE') this.drawMovieOverlay('INTRO');
    else if (this.state === 'PHASE_MOVIE') this.drawMovieOverlay('PHASE2');
    else if (this.state === 'DEATH_MOVIE') this.drawMovieOverlay('DEATH');
    else {
      this.drawHUD(cx);
      if (this.state === 'PLAYER_DYING') {
        const prog = Math.min(1, this.playerDeathTimer / 88);
        dCtx.fillStyle = `rgba(18, 2, 6, ${prog * 0.42})`;
        dCtx.fillRect(0, 0, W, H);
      } else if (this.state === 'VICTORY') this.drawEndOverlay(true);
      else if (this.state === 'GAMEOVER') this.drawEndOverlay(false);
    }
  }

  private drawStreetLamp(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#3c424a';
    ctx.fillRect(bx - 2, by - 36, 4, 36);
    ctx.fillRect(bx - 2, by - 36, 12, 3);
    ctx.fillStyle = '#388e3c';
    ctx.fillRect(bx - 4, by - 12, 8, 12);
    ctx.fillRect(bx - 3, by - 28, 6, 8);
  }

  private drawBrazier(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#191d2e';
    ctx.fillRect(bx - 5, by - 12, 10, 12);
    ctx.fillStyle = '#2d3552';
    ctx.fillRect(bx - 7, by - 14, 14, 3);
    const f = Math.floor(performance.now() / 110 + bx) % 3;
    ctx.fillStyle = this.boss && this.boss.phase === 2 ? '#ff5522' : '#44bbff';
    ctx.fillRect(bx - 3, by - 18 - f, 6, 4 + f);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - 1, by - 16 - (f % 2), 2, 2);
  }

  private drawDesertObelisk(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#4e2715';
    ctx.fillRect(bx - 5, by - 16, 10, 16);
    ctx.fillStyle = '#8b4d22';
    ctx.fillRect(bx - 4, by - 16, 4, 16);
    ctx.fillStyle = '#c47b35';
    ctx.fillRect(bx - 7, by - 18, 14, 3);
    const f = Math.floor(performance.now() / 100 + bx) % 3;
    ctx.fillStyle = this.boss && this.boss.phase === 2 ? '#ff4411' : '#ffaa22';
    ctx.fillRect(bx - 3, by - 22 - f, 6, 4 + f);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(bx - 1, by - 20 - (f % 2), 2, 2);
  }

  private drawGroveLantern(ctx: CanvasRenderingContext2D, bx: number, by: number) {
    ctx.fillStyle = '#182b2b';
    ctx.fillRect(bx - 5, by - 14, 10, 14);
    ctx.fillStyle = '#336954';
    ctx.fillRect(bx - 4, by - 10, 8, 4);
    ctx.fillStyle = '#254242';
    ctx.fillRect(bx - 6, by - 16, 12, 3);
    const bob = Math.round(Math.sin(performance.now() * 0.006 + bx) * 1.5);
    const isP2 = this.boss && this.boss.phase === 2;
    ctx.fillStyle = isP2 ? '#44ddff' : '#44ffaa';
    ctx.fillRect(bx - 3, by - 25 + bob, 6, 6);
    ctx.fillStyle = '#eafffa';
    ctx.fillRect(bx - 1, by - 23 + bob, 2, 2);
  }

  private drawAnchors(ctx: CanvasRenderingContext2D) {
    const best = this.state === 'BATTLE' || this.state === 'PHASE_MOVIE' ? Player.getBestWireTarget(this.boss) : null;
    const theme = this.boss && this.boss.stageTheme ? this.boss.stageTheme : 'ruins';
    const isUrban = theme === 'urban_ruins';
    const isDesert = theme === 'scorching_desert';
    const isGrove = theme === 'sacred_grove';
    for (const a of Const.ANCHORS) {
      const isBest = best && best.type === 'ANCHOR' && best.x === a.x && best.y === a.y;
      const ax = Math.round(a.x);
      const ay = Math.round(a.y);
      if (isUrban) {
        ctx.fillStyle = '#2b3038';
        ctx.fillRect(ax - 1, 0, 2, ay);
        ctx.fillStyle = '#1b1f26';
        ctx.fillRect(ax - 6, ay - 4, 12, 8);
        ctx.fillStyle = isBest ? '#66ffff' : '#55cc66';
        ctx.fillRect(ax - 4, ay - 2, 8, 4);
      } else if (isDesert) {
        ctx.fillStyle = '#3b1c12';
        ctx.fillRect(ax - 6, ay - 6, 12, 12);
        ctx.fillStyle = isBest ? '#66ffff' : '#c97b32';
        ctx.fillRect(ax - 4, ay - 4, 8, 8);
        ctx.fillStyle = isBest ? '#ffffff' : '#ffdd66';
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      } else if (isGrove) {
        ctx.fillStyle = '#1e4d33';
        ctx.fillRect(ax - 1, 0, 2, ay);
        ctx.fillStyle = '#142a28';
        ctx.fillRect(ax - 6, ay - 6, 12, 12);
        ctx.fillStyle = isBest ? '#66ffff' : '#35b887';
        ctx.fillRect(ax - 4, ay - 4, 8, 8);
        ctx.fillStyle = isBest ? '#ffffff' : '#9effdf';
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      } else {
        ctx.fillStyle = '#090b12';
        ctx.fillRect(ax - 5, ay - 5, 10, 10);
        ctx.fillStyle = isBest ? '#66ffff' : '#336699';
        ctx.fillRect(ax - 4, ay - 4, 8, 8);
        ctx.fillStyle = isBest ? '#ffffff' : '#66aadd';
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      }
    }
    if (best) {
      const bx = Math.round(best.x);
      const by = Math.round(best.y);
      const r = 9 + (Math.floor(performance.now() / 180) % 2);
      ctx.fillStyle = '#55ffff';
      ctx.fillRect(bx - r, by - r, 4, 1);
      ctx.fillRect(bx - r, by - r, 1, 4);
      ctx.fillRect(bx + r - 3, by - r, 4, 1);
      ctx.fillRect(bx + r, by - r, 1, 4);
      ctx.fillRect(bx - r, by + r, 4, 1);
      ctx.fillRect(bx - r, by + r - 3, 1, 4);
      ctx.fillRect(bx + r - 3, by + r, 4, 1);
      ctx.fillRect(bx + r, by + r - 3, 1, 4);
    }
  }

  private drawTitleOverlay() {
    const dCtx = this.dCtx;
    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    dCtx.fillStyle = 'rgba(4, 5, 12, 0.56)';
    dCtx.fillRect(0, 0, W, H);
    dCtx.textAlign = 'center';
    dCtx.fillStyle = '#66eeff';
    dCtx.font = 'bold 18px sans-serif';
    dCtx.fillText('2D 立体機動 × パリィ剣戟ボスラッシュ', W / 2, 215);
    dCtx.fillStyle = '#ffffff';
    dCtx.font = 'bold 74px sans-serif';
    dCtx.fillText('TITAN PARRY', W / 2, 295);
    dCtx.fillStyle = '#ff6644';
    dCtx.font = 'bold 22px sans-serif';
    dCtx.fillText('― 全5体 巨大ボス・スレイヤーズ ―', W / 2, 345);
    dCtx.fillStyle = '#dddddd';
    dCtx.font = '16px sans-serif';
    dCtx.fillText(
      '攻撃/溜め:Space(長押し)  |  ガード/パリィ:C  |  回避:Shift  |  回復:E  |  ワイヤー:X  |  ジャンプ:W/↑',
      W / 2,
      415
    );
    if (Math.floor(performance.now() / 500) % 2 === 0) {
      dCtx.fillStyle = '#ffe055';
      dCtx.font = 'bold 26px sans-serif';
      dCtx.fillText('PRESS ANY KEY TO SELECT BOSS', W / 2, 505);
    }
  }

  private drawSelectOverlay() {
    const dCtx = this.dCtx;
    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    dCtx.fillStyle = 'rgba(5, 6, 14, 0.88)';
    dCtx.fillRect(0, 0, W, H);
    dCtx.textAlign = 'center';
    dCtx.fillStyle = '#66eeff';
    dCtx.font = 'bold 16px sans-serif';
    dCtx.fillText('SELECT YOUR COLOSSUS', W / 2, 66);
    dCtx.fillStyle = '#ffffff';
    dCtx.font = 'bold 38px sans-serif';
    dCtx.fillText('討伐対象を選択', W / 2, 114);

    const cardW = 216;
    const cardH = 310;
    const gap = 22;
    const totalW = this.bossList.length * cardW + (this.bossList.length - 1) * gap;
    const startX = (W - totalW) / 2;
    const y = 165;

    for (let i = 0; i < this.bossList.length; i++) {
      const b = this.bossList[i];
      const sel = i === this.selectedIndex;
      const x = startX + i * (cardW + gap);
      const rec = this.records[b.id];

      dCtx.fillStyle = sel ? 'rgba(30, 42, 74, 0.95)' : 'rgba(14, 17, 30, 0.85)';
      dCtx.fillRect(x, y, cardW, cardH);
      dCtx.strokeStyle = sel ? b.color : '#2c344f';
      dCtx.lineWidth = sel ? 4 : 2;
      dCtx.strokeRect(x, y, cardW, cardH);

      dCtx.fillStyle = b.color;
      dCtx.beginPath();
      dCtx.arc(x + cardW / 2, y + 85, 36, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.fillStyle = '#090b12';
      dCtx.beginPath();
      dCtx.arc(x + cardW / 2, y + 85, 24, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.fillStyle = b.p2Color;
      dCtx.beginPath();
      dCtx.arc(x + cardW / 2, y + 85, 11, 0, Math.PI * 2);
      dCtx.fill();

      dCtx.fillStyle = '#99aacc';
      dCtx.font = 'bold 12px sans-serif';
      dCtx.fillText(b.subName, x + cardW / 2, y + 148);
      dCtx.fillStyle = '#ffffff';
      dCtx.font = 'bold 16px sans-serif';
      const parts = b.name.split(' ');
      dCtx.fillText(parts[0], x + cardW / 2, y + 178);
      if (parts[1]) dCtx.fillText(parts[1], x + cardW / 2, y + 202);

      if (rec && rec.cleared) {
        dCtx.fillStyle = '#ffe055';
        dCtx.font = 'bold 15px sans-serif';
        dCtx.fillText(`★ CLEARED (${rec.rank})`, x + cardW / 2, y + 254);
        dCtx.fillStyle = '#aaddff';
        dCtx.font = '13px sans-serif';
        dCtx.fillText(`BEST: ${rec.time.toFixed(1)}s`, x + cardW / 2, y + 278);
      } else {
        dCtx.fillStyle = '#667799';
        dCtx.font = '14px sans-serif';
        dCtx.fillText('NOT CLEARED', x + cardW / 2, y + 266);
      }
    }

    const cur = this.bossList[this.selectedIndex];
    dCtx.fillStyle = 'rgba(10, 14, 26, 0.9)';
    dCtx.fillRect(W / 2 - 460, 515, 920, 86);
    dCtx.strokeStyle = cur.color;
    dCtx.lineWidth = 2;
    dCtx.strokeRect(W / 2 - 460, 515, 920, 86);
    dCtx.fillStyle = cur.color;
    dCtx.font = 'bold 18px sans-serif';
    dCtx.fillText(`${cur.name}   (HP: ${cur.maxHp})`, W / 2, 546);
    dCtx.fillStyle = '#e0e6f5';
    dCtx.font = '15px sans-serif';
    dCtx.fillText(cur.desc, W / 2, 578);

    dCtx.fillStyle = '#ffe055';
    dCtx.font = 'bold 20px sans-serif';
    dCtx.fillText('← / → で選択   |   [SPACE] または [ENTER] で出撃！   |   [ESC] でタイトルへ', W / 2, 658);
  }

  private drawMovieOverlay(mode: 'INTRO' | 'PHASE2' | 'DEATH') {
    const dCtx = this.dCtx;
    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    const mt = this.movieTimer;
    let barH = 88;
    if (mode === 'INTRO') {
      if (mt < 20) barH = (mt / 20) * 88;
      else if (mt > 220) barH = Math.max(0, (1 - (mt - 220) / 30) * 88);
    } else {
      if (mt < 14) barH = (mt / 14) * 88;
    }
    dCtx.fillStyle = '#000000';
    dCtx.fillRect(0, 0, W, barH);
    dCtx.fillRect(0, H - barH, W, barH);

    const showBanner =
      mode === 'INTRO'
        ? mt >= 135 && mt <= 220
        : mode === 'PHASE2'
          ? mt >= 24 && mt <= 112
          : false;

    if (showBanner) {
      const alpha =
        mode === 'INTRO'
          ? mt < 150
            ? (mt - 135) / 15
            : mt > 200
              ? (220 - mt) / 20
              : 1
          : mode === 'PHASE2'
            ? mt < 36
              ? (mt - 24) / 12
              : mt > 96
                ? (112 - mt) / 16
                : 1
            : mt < 56
              ? (mt - 42) / 14
              : mt > 116
                ? (132 - mt) / 16
                : 1;

      const accent =
        mode === 'INTRO' ? this.boss.color : mode === 'PHASE2' ? this.boss.p2Color : '#ffe055';
      const subText =
        mode === 'INTRO'
          ? `${this.boss.subName} AWAKENED`
          : mode === 'PHASE2'
            ? 'PHASE 2 : AWAKENING'
            : 'COLOSSUS FALLEN';
      const mainText =
        mode === 'PHASE2' ? this.boss.phase2Label || `${this.boss.name} 第2形態` : this.boss.name;

      dCtx.save();
      dCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
      dCtx.textAlign = 'center';
      dCtx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      dCtx.fillRect(0, H / 2 - 64, W, 128);
      dCtx.strokeStyle = accent;
      dCtx.lineWidth = 2;
      dCtx.beginPath();
      dCtx.moveTo(W * 0.25, H / 2 - 64);
      dCtx.lineTo(W * 0.75, H / 2 - 64);
      dCtx.moveTo(W * 0.25, H / 2 + 64);
      dCtx.lineTo(W * 0.75, H / 2 + 64);
      dCtx.stroke();

      dCtx.fillStyle = accent;
      dCtx.font = 'bold 18px sans-serif';
      dCtx.fillText(subText, W / 2, H / 2 - 22);
      dCtx.fillStyle = '#ffffff';
      dCtx.font = 'bold 40px sans-serif';
      dCtx.fillText(mainText, W / 2, H / 2 + 30);
      dCtx.restore();
    }
    dCtx.fillStyle = 'rgba(255,255,255,0.55)';
    dCtx.font = '14px sans-serif';
    dCtx.textAlign = 'right';
    dCtx.fillText('PRESS [ENTER] TO SKIP', W - 24, H - 24);
  }

  private drawHUD(cx: number) {
    const dCtx = this.dCtx;
    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    const P = Player;
    const info = this.boss.getHudInfo();

    // 瀕死時（HP 35以下）の赤い脈動ビネット
    if (this.state === 'BATTLE' && P.hp > 0 && P.hp <= 35) {
      const pulse = 0.14 + Math.sin(performance.now() * 0.01) * 0.08;
      dCtx.save();
      dCtx.strokeStyle = `rgba(255, 30, 40, ${pulse + 0.15})`;
      dCtx.lineWidth = 22;
      dCtx.strokeRect(0, 0, W, H);
      dCtx.restore();
    }

    // ボスHPバー＋体幹（ブレイク）ゲージ
    const bw = 720;
    const bx = (W - bw) / 2;
    const by = 32;
    dCtx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    dCtx.fillRect(bx - 4, by - 4, bw + 8, 30);
    dCtx.fillStyle = '#442222';
    dCtx.fillRect(bx, by, bw * (info.delayedHp / info.maxHp), 14);
    const hpGrad = dCtx.createLinearGradient(bx, 0, bx + bw, 0);
    hpGrad.addColorStop(0, info.phase === 2 ? '#ff2244' : '#cc2233');
    hpGrad.addColorStop(1, info.phase === 2 ? '#ff8833' : '#ff5544');
    dCtx.fillStyle = hpGrad;
    dCtx.fillRect(bx, by, bw * (info.hp / info.maxHp), 14);

    // 体幹ゲージ
    const pCur = info.posture !== undefined ? info.posture : this.boss._posture || 0;
    const pMax = info.maxPosture !== undefined ? info.maxPosture : this.boss._maxPosture || 120;
    const isBroken = BossUtil.isBossStaggered(this.boss);
    dCtx.fillStyle = '#1b160a';
    dCtx.fillRect(bx, by + 17, bw, 6);
    if (isBroken) {
      dCtx.fillStyle = Math.floor(performance.now() / 80) % 2 === 0 ? '#ffe055' : '#ff8822';
      dCtx.fillRect(bx, by + 17, bw, 6);
    } else {
      dCtx.fillStyle = pCur / pMax > 0.75 ? '#ffaa22' : '#e6b830';
      dCtx.fillRect(bx, by + 17, bw * Math.min(1, pCur / pMax), 6);
    }

    dCtx.font = 'bold 16px sans-serif';
    dCtx.textAlign = 'center';
    dCtx.fillStyle = '#eee';
    dCtx.fillText(`${info.name}  ${info.p2Title}`, W / 2, by - 10);

    // 致命の一撃 / 呑み込み脱出プロンプト
    if (this.state === 'BATTLE' && P.state === 'ENGULFED') {
      const sx = (P.x - cx) * (W / Const.PW);
      const sy = (P.y - 42) * (H / Const.PH);
      const prompt = P.engulfMode === 'VINE_DRAIN' ? '🌿 [Space] 連打で蔓を切り裂け！' : '⚡ [Space] 連打で切り裂け！';
      dCtx.save();
      dCtx.textAlign = 'center';
      dCtx.font = 'bold 21px sans-serif';
      dCtx.fillStyle = '#000';
      dCtx.fillText(prompt, sx + 2, sy + 2);
      dCtx.fillStyle = Math.floor(performance.now() / 80) % 2 === 0 ? '#ffe055' : '#ffffff';
      dCtx.fillText(prompt, sx, sy);
      dCtx.restore();
    } else if (this.state === 'BATTLE' && P.canPerformFatal(this.boss)) {
      const fp = BossUtil.getFatalPos(this.boss, P);
      const sx = (fp.x - cx) * (W / Const.PW);
      const sy = (fp.y - 26) * (H / Const.PH);
      dCtx.save();
      dCtx.textAlign = 'center';
      dCtx.font = 'bold 20px sans-serif';
      dCtx.fillStyle = '#000';
      dCtx.fillText('★ 致命の一撃 [Space]', sx + 2, sy + 2);
      dCtx.fillStyle = '#ffdd44';
      dCtx.fillText('★ 致命の一撃 [Space]', sx, sy);
      dCtx.restore();
    }

    if (this.state === 'BATTLE') {
      const bossScreenX = this.boss.getFocusX(P.x) - cx;
      if (bossScreenX < -20) {
        dCtx.fillStyle = '#ff6644';
        dCtx.font = 'bold 20px sans-serif';
        dCtx.textAlign = 'left';
        dCtx.fillText('◀ BOSS', 20, H / 2);
      } else if (bossScreenX > Const.PW + 20) {
        dCtx.fillStyle = '#ff6644';
        dCtx.font = 'bold 20px sans-serif';
        dCtx.textAlign = 'right';
        dCtx.fillText('BOSS ▶', W - 20, H / 2);
      }
    }

    dCtx.textAlign = 'left';
    dCtx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    dCtx.fillRect(28, 28, 268, 60);

    dCtx.fillStyle = '#331118';
    dCtx.fillRect(34, 34, 256, 15);
    dCtx.fillStyle = P.hp > 30 ? '#33ee88' : '#ff3344';
    dCtx.fillRect(34, 34, 256 * (P.hp / P.maxHp), 15);

    dCtx.fillStyle = '#262210';
    dCtx.fillRect(34, 53, 256, 11);
    const stamCol = P.staminaExhausted
      ? Math.floor(performance.now() / 100) % 2 === 0
        ? '#ff4433'
        : '#882211'
      : '#e6c235';
    dCtx.fillStyle = stamCol;
    dCtx.fillRect(34, 53, 256 * (P.stamina / P.maxStamina), 11);

    dCtx.fillStyle = '#112233';
    dCtx.fillRect(34, 68, 256, 9);
    dCtx.fillStyle = P.gauge >= P.maxGauge ? '#ffdd44' : '#44ccff';
    dCtx.fillRect(34, 68, 256 * (P.gauge / P.maxGauge), 9);

    dCtx.font = 'bold 12px sans-serif';
    dCtx.fillStyle = '#fff';
    dCtx.fillText(`HP ${P.hp}/${P.maxHp}`, 38, 46);
    dCtx.fillStyle = '#1a1400';
    dCtx.fillText(`STAMINA ${Math.round(P.stamina)}`, 38, 63);

    dCtx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    dCtx.fillRect(28, 92, 162, 28);
    dCtx.font = 'bold 13px sans-serif';
    dCtx.fillStyle = P.flasks > 0 ? '#55ff99' : '#667777';
    dCtx.fillText('[E] 聖杯瓶', 36, 111);
    for (let i = 0; i < P.maxFlasks; i++) {
      const fx = 118 + i * 22;
      const fy = 98;
      dCtx.fillStyle = i < P.flasks ? '#55ff99' : '#2a3333';
      dCtx.fillRect(fx + 2, fy, 6, 3);
      dCtx.fillRect(fx, fy + 3, 10, 12);
      if (i < P.flasks) {
        dCtx.fillStyle = '#ccffdd';
        dCtx.fillRect(fx + 2, fy + 5, 3, 7);
      }
    }

    if (P.gauge >= P.maxGauge) {
      dCtx.fillStyle = '#ffe055';
      dCtx.font = 'bold 13px sans-serif';
      dCtx.fillText('★ 奥義READY! (Space+C / ↓↘→+Spaceで真・奥義)', 28, 140);
    }

    if (P.currentHitCombo > 1) {
      dCtx.font = 'bold 28px sans-serif';
      dCtx.fillStyle = '#66eeff';
      dCtx.fillText(`${P.currentHitCombo} HITS!`, 34, 178);
    }
    if (P.lastSkillTimer > 0) {
      dCtx.font = 'bold 15px sans-serif';
      dCtx.fillStyle = '#ffdd77';
      dCtx.fillText(P.lastSkillLabel, 34, H - 54);
    }

    dCtx.fillStyle = 'rgba(0,0,0,0.6)';
    dCtx.fillRect(0, H - 32, W, 32);
    dCtx.font = '13px sans-serif';
    dCtx.fillStyle = '#ccc';
    dCtx.textAlign = 'center';
    dCtx.fillText(
      '移動:A/D(←→)  回避:Shift  ジャンプ:W/↑  攻撃:Space(長押し/↓+Space長押し:溜め斬り)  ガード/パリィ:C  ワイヤー:X  回復:E',
      W / 2,
      H - 11
    );
  }

  private drawEndOverlay(isVictory: boolean) {
    const dCtx = this.dCtx;
    const W = this.dispCanvas.width;
    const H = this.dispCanvas.height;
    const P = Player;
    const fade = Math.min(1, this.endOverlayTimer / 26);
    const unlockDelay = isVictory ? 30 : 45;
    const promptAlpha = this.endOverlayTimer >= unlockDelay ? Math.min(1, (this.endOverlayTimer - unlockDelay) / 14) : 0;

    dCtx.save();
    dCtx.fillStyle = isVictory ? `rgba(4, 4, 10, ${0.78 * fade})` : `rgba(8, 2, 6, ${0.42 + 0.38 * fade})`;
    dCtx.fillRect(0, 0, W, H);
    dCtx.globalAlpha = fade;
    dCtx.textAlign = 'center';
    if (isVictory) {
      dCtx.fillStyle = '#ffe055';
      dCtx.font = 'bold 64px sans-serif';
      dCtx.fillText('COLOSSUS SLAIN!', W / 2, 240);
      let rank: 'S' | 'A' | 'B' = 'B';
      if (this.battleTime < 90 && P.hp >= 60) rank = 'S';
      else if (this.battleTime < 130) rank = 'A';
      dCtx.fillStyle = '#ffffff';
      dCtx.font = '24px sans-serif';
      dCtx.fillText(
        `討伐タイム: ${this.battleTime.toFixed(1)}秒   |   パリィ成功: ${P.parryCount}回   |   最大コンボ: ${P.maxCombo}`,
        W / 2,
        320
      );
      dCtx.fillStyle = rank === 'S' ? '#ffdd44' : '#66eeff';
      dCtx.font = 'bold 44px sans-serif';
      dCtx.fillText(`RANK : ${rank}`, W / 2, 395);
    } else {
      dCtx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      dCtx.fillRect(0, 212, W, 110);
      dCtx.strokeStyle = 'rgba(255, 50, 68, 0.55)';
      dCtx.lineWidth = 2;
      dCtx.beginPath();
      dCtx.moveTo(W * 0.22, 212);
      dCtx.lineTo(W * 0.78, 212);
      dCtx.moveTo(W * 0.22, 322);
      dCtx.lineTo(W * 0.78, 322);
      dCtx.stroke();

      dCtx.fillStyle = '#ff3344';
      dCtx.font = 'bold 68px sans-serif';
      dCtx.fillText('YOU DIED', W / 2, 290);
      dCtx.fillStyle = '#ccc';
      dCtx.font = '20px sans-serif';
      dCtx.fillText(
        'スタミナ管理と Shift回避・ワイヤー(X) で見極め、隙に溜め斬り(Space長押し)や回復(E)を！',
        W / 2,
        375
      );
    }
    if (promptAlpha > 0) {
      dCtx.globalAlpha = promptAlpha;
      dCtx.fillStyle = '#ffe055';
      dCtx.font = 'bold 24px sans-serif';
      dCtx.fillText('[ENTER] / [R] で即リトライ   |   [X] / [ESC] でボス選択へ戻る', W / 2, 485);
    }
    dCtx.restore();
  }
}
