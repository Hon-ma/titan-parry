import { Sound } from './sound';

export type InputAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'attack'
  | 'parry'
  | 'wire'
  | 'dash'
  | 'heal'
  | 'confirm'
  | 'selectConfirm'
  | 'back'
  | 'skip';

export const Input = {
  keys: {} as Record<string, boolean>,
  justPressed: {} as Record<string, boolean>,
  buffer: {} as Record<string, number>,
  history: [] as Array<{ dir: number; time: number }>,
  lastDirTap: { dir: 0, time: 0 },

  init(): () => void {
    const isTextField = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLElement && target.isContentEditable);

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTextField(e.target)) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      Sound.init();
      if (e.repeat) return;

      if (!this.keys[e.code]) {
        this.justPressed[e.code] = true;
        if (e.code === 'KeyM') Sound.muted = !Sound.muted;
        this.recordBuffer(e.code);
      }
      this.keys[e.code] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isTextField(e.target)) return;
      this.keys[e.code] = false;
    };

    const onBlur = () => {
      this.keys = {};
      this.clearAll();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  },

  recordBuffer(code: string) {
    const BF = 9;
    const now = performance.now();
    if (code === 'Space') this.buffer.attack = BF;
    else if (code === 'KeyC') this.buffer.parry = BF;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') this.buffer.dash = BF;
    else if (code === 'KeyX') this.buffer.wire = BF;
    else if (code === 'KeyE') this.buffer.heal = BF;
    else if (code === 'KeyW' || code === 'ArrowUp') this.buffer.jump = 8;

    const tapDir = code === 'KeyA' || code === 'ArrowLeft' ? -1 : code === 'KeyD' || code === 'ArrowRight' ? 1 : 0;
    if (tapDir !== 0) {
      if (this.lastDirTap.dir === tapDir && now - this.lastDirTap.time <= 220) {
        this.buffer.dash = BF;
        this.lastDirTap.time = 0;
      } else {
        this.lastDirTap = { dir: tapDir, time: now };
      }
    }
  },

  updateBuffer(dt: number) {
    for (const act in this.buffer) {
      if (this.buffer[act] > 0) {
        this.buffer[act] = Math.max(0, this.buffer[act] - dt);
      }
    }
  },

  clearAll() {
    this.justPressed = {};
    this.buffer = {};
    this.history = [];
  },

  isDown(action: InputAction): boolean {
    const k = this.keys;
    switch (action) {
      case 'left':
        return Boolean(k['KeyA'] || k['ArrowLeft']);
      case 'right':
        return Boolean(k['KeyD'] || k['ArrowRight']);
      case 'up':
        return Boolean(k['KeyW'] || k['ArrowUp']);
      case 'down':
        return Boolean(k['KeyS'] || k['ArrowDown']);
      case 'jump':
        return Boolean(k['KeyW'] || k['ArrowUp']);
      case 'attack':
        return Boolean(k['Space']);
      case 'parry':
        return Boolean(k['KeyC']);
      case 'wire':
        return Boolean(k['KeyX']);
      case 'dash':
        return Boolean(k['ShiftLeft'] || k['ShiftRight']);
      case 'heal':
        return Boolean(k['KeyE']);
      default:
        return false;
    }
  },

  wasPressed(action: InputAction): boolean {
    const jp = this.justPressed;
    switch (action) {
      case 'left':
        return Boolean(jp['KeyA'] || jp['ArrowLeft']);
      case 'right':
        return Boolean(jp['KeyD'] || jp['ArrowRight']);
      case 'up':
        return Boolean(jp['KeyW'] || jp['ArrowUp']);
      case 'down':
        return Boolean(jp['KeyS'] || jp['ArrowDown']);
      case 'jump':
        return Boolean(jp['KeyW'] || jp['ArrowUp']);
      case 'attack':
        return Boolean(jp['Space']);
      case 'parry':
        return Boolean(jp['KeyC']);
      case 'wire':
        return Boolean(jp['KeyX']);
      case 'dash':
        return Boolean(jp['ShiftLeft'] || jp['ShiftRight']);
      case 'heal':
        return Boolean(jp['KeyE']);
      case 'confirm':
        return Boolean(jp['Enter'] || jp['KeyR']);
      case 'selectConfirm':
        return Boolean(jp['Enter'] || jp['Space']);
      case 'back':
        return Boolean(jp['Escape']);
      case 'skip':
        return Boolean(jp['Enter']);
      default:
        return false;
    }
  },

  wasBuffered(action: InputAction): boolean {
    return this.wasPressed(action) || (this.buffer[action] ?? 0) > 0;
  },

  consumeBuffer(action: InputAction) {
    this.buffer[action] = 0;
    const jp = this.justPressed;
    if (action === 'attack') jp['Space'] = false;
    else if (action === 'parry') jp['KeyC'] = false;
    else if (action === 'wire') jp['KeyX'] = false;
    else if (action === 'heal') jp['KeyE'] = false;
    else if (action === 'dash') {
      jp['ShiftLeft'] = false;
      jp['ShiftRight'] = false;
    } else if (action === 'jump') {
      jp['KeyW'] = false;
      jp['ArrowUp'] = false;
    }
  },

  anyPressed(): boolean {
    return Object.values(this.justPressed).some(Boolean);
  },

  recordDirection(facing: number, now: number) {
    const l = this.isDown('left');
    const r = this.isDown('right');
    const u = this.isDown('up');
    const d = this.isDown('down');
    let hx = (r ? 1 : 0) - (l ? 1 : 0);
    if (facing < 0) hx = -hx;
    const vy = (u ? 1 : 0) - (d ? 1 : 0);
    let dir = 5;
    if (vy < 0) dir = hx === 0 ? 2 : hx > 0 ? 3 : 1;
    else if (vy > 0) dir = hx === 0 ? 8 : hx > 0 ? 9 : 7;
    else dir = hx === 0 ? 5 : hx > 0 ? 6 : 4;

    if (this.history.length === 0 || this.history[this.history.length - 1].dir !== dir) {
      this.history.push({ dir, time: now });
      if (this.history.length > 20) this.history.shift();
    }
  },

  checkHadouken(now: number): boolean {
    const recent = this.history.filter((h) => now - h.time <= 380).map((h) => h.dir);
    let step = 0;
    for (const d of recent) {
      if (step === 0 && d === 2) step = 1;
      else if (step === 1 && (d === 3 || d === 6)) step = d === 3 ? 2 : 3;
      else if (step === 2 && d === 6) step = 3;
    }
    return step === 3;
  },

  endFrame() {
    for (const k in this.justPressed) this.justPressed[k] = false;
  },
};
