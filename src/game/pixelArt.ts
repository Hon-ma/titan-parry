import { Const } from './constants';

export interface PixelShapeInfo {
  type?: 'GLOW' | 'GOLD' | 'ARMOR';
  bright?: boolean;
  shade?: number;
  alpha?: number;
}

export interface BuildPartCrack {
  x: number;
  y: number;
  dx: number;
  dy: number;
  len: number;
  glow?: boolean;
}

export interface BuildPartOptions {
  shades?: number[][];
  altShades?: number[][];
  glowCol?: number[];
  brightCol?: number[];
  outlineCol?: number[];
  outlineAlpha?: number;
  noNoise?: boolean;
  noOutline?: boolean;
  cracks?: BuildPartCrack[];
}

export interface PlayerSprites {
  idle: HTMLCanvasElement;
  run1: HTMLCanvasElement;
  run2: HTMLCanvasElement;
  jump: HTMLCanvasElement;
  attack: HTMLCanvasElement;
  parry: HTMLCanvasElement;
  plunge: HTMLCanvasElement;
}

export const PixelArt = {
  BAYER4: [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ],
  playerSprites: null as unknown as PlayerSprites,
  skyCache: null as unknown as HTMLCanvasElement,
  midCache: null as unknown as HTMLCanvasElement,
  floorCache: null as unknown as HTMLCanvasElement,
  urbanSkyCache: null as unknown as HTMLCanvasElement,
  urbanMidCache: null as unknown as HTMLCanvasElement,
  urbanFloorCache: null as unknown as HTMLCanvasElement,
  desertSkyCache: null as unknown as HTMLCanvasElement,
  desertMidCache: null as unknown as HTMLCanvasElement,
  desertFloorCache: null as unknown as HTMLCanvasElement,
  initialized: false,

  createSprite(rows: string[], palette: Record<string, string>): HTMLCanvasElement {
    const h = rows.length;
    const w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch !== '.' && palette[ch]) {
          g.fillStyle = palette[ch];
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    return c;
  },

  buildPart(
    w: number,
    h: number,
    shapeFn: (x: number, y: number, w: number, h: number) => PixelShapeInfo | null,
    opts: BuildPartOptions = {}
  ): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(w, h);
    const data = img.data;
    const mask = new Uint8Array(w * h);

    const shades = opts.shades || [
      [22, 27, 46],
      [40, 49, 76],
      [72, 88, 126],
      [122, 146, 192],
    ];
    const goldShades = opts.altShades || [
      [92, 68, 26],
      [148, 110, 42],
      [212, 164, 62],
      [255, 224, 115],
    ];
    const glowCol = opts.glowCol || [76, 212, 255];
    const brightCol = opts.brightCol || [220, 252, 255];
    const outlineCol = opts.outlineCol || [8, 10, 18];

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const info = shapeFn(x, y, w, h);
        if (!info) continue;
        const idx = y * w + x;
        mask[idx] = 1;

        let rgb: number[];
        if (info.type === 'GLOW') {
          rgb = info.bright ? brightCol : glowCol;
        } else {
          const pal = info.type === 'GOLD' ? goldShades : shades;
          const light = info.shade !== undefined ? info.shade : 1 - (x / w) * 0.52 - (y / h) * 0.42;
          const scaled = Math.max(0, Math.min(2.99, light * 3.15));
          const baseIdx = Math.floor(scaled);
          const frac = scaled - baseIdx;
          const threshold = this.BAYER4[y & 3][x & 3] / 16;
          const finalIdx = Math.min(3, baseIdx + (frac > threshold ? 1 : 0));
          rgb = pal[finalIdx];
          if ((x * 17 + y * 31) % 29 === 0 && finalIdx > 0 && info.type !== 'GOLD' && !opts.noNoise) {
            rgb = pal[finalIdx - 1];
          }
        }
        const p = idx * 4;
        data[p] = rgb[0];
        data[p + 1] = rgb[1];
        data[p + 2] = rgb[2];
        data[p + 3] = info.alpha !== undefined ? info.alpha : 255;
      }
    }

    if (opts.cracks) {
      for (const cr of opts.cracks) {
        let cx = cr.x;
        let cy = cr.y;
        for (let i = 0; i < cr.len; i++) {
          const ix = Math.round(cx);
          const iy = Math.round(cy);
          if (ix > 1 && ix < w - 1 && iy > 1 && iy < h - 1 && mask[iy * w + ix]) {
            const p = (iy * w + ix) * 4;
            const col = cr.glow ? glowCol : outlineCol;
            data[p] = col[0];
            data[p + 1] = col[1];
            data[p + 2] = col[2];
          }
          cx += cr.dx + Math.sin(i * 0.7) * 0.6;
          cy += cr.dy;
        }
      }
    }

    if (!opts.noOutline) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (mask[idx]) continue;
          const near =
            (x > 0 && mask[idx - 1]) ||
            (x < w - 1 && mask[idx + 1]) ||
            (y > 0 && mask[idx - w]) ||
            (y < h - 1 && mask[idx + w]);
          if (near) {
            const p = idx * 4;
            data[p] = outlineCol[0];
            data[p + 1] = outlineCol[1];
            data[p + 2] = outlineCol[2];
            data[p + 3] = opts.outlineAlpha !== undefined ? opts.outlineAlpha : 255;
          }
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  },

  initAssets() {
    if (this.initialized) return;
    this.initialized = true;

    const P_PAL: Record<string, string> = {
      K: '#090a12',
      D: '#1e2840',
      M: '#384e7a',
      L: '#668cd1',
      E: '#66ffff',
      R: '#ff3355',
      S: '#d4ebff',
      W: '#ffffff',
    };
    this.playerSprites = {
      idle: this.createSprite(
        [
          '.......KKKK.......',
          '......KMMMMK......',
          '.....KMMLLMMK.....',
          '.....KMKKKEEK.....',
          '.....KDDDDDDK.....',
          '....KRRDDDDMMK....',
          '...KRRKMMMMMMMK...',
          '......KMMLLMMMK...',
          '......KDDDDDDK....',
          '.....KSDDDDDDSK...',
          '.....KMMMMMMMMK...',
          '.....KDDKKKKDDK...',
          '.....KDDK..KDDK...',
          '.....KDDK..KDDK...',
          '.....KMMK..KMMK...',
          '.....KDDK..KDDK...',
          '....KDDDK..KDDDK..',
          '....KKKKK..KKKKK..',
        ],
        P_PAL
      ),
      run1: this.createSprite(
        [
          '........KKKK......',
          '.......KMMMMK.....',
          '......KMMLLMMK....',
          '......KMKKKEEK....',
          '......KDDDDDDK....',
          '....KKRRDDDDMK....',
          '..KRRRKMMMMMMMK...',
          '......KMMLLMMK....',
          '.....KSDDDDDDK....',
          '....KSSMMMMMMK....',
          '.....KDDDDDDK.....',
          '....KDDK..KDDK....',
          '...KDDK....KDDK...',
          '...KMMK.....KMMK..',
          '..KDDK......KDDDK.',
          '..KKKK......KKKKK.',
        ],
        P_PAL
      ),
      run2: this.createSprite(
        [
          '.......KKKK.......',
          '......KMMMMK......',
          '.....KMMLLMMK.....',
          '.....KMKKKEEK.....',
          '.....KDDDDDDK.....',
          '....KRRDDDDMK.....',
          '...KRRKMMMMMMK....',
          '......KMMLLMMK....',
          '......KDDDDDDK....',
          '.....KSMMMMMMSK...',
          '......KDDDDDDK....',
          '......KDDKKDDK....',
          '.....KDDK..KDDK...',
          '.....KMMK..KMMK...',
          '.....KDDDK.KDDK...',
          '.....KKKKKKKKKK...',
        ],
        P_PAL
      ),
      jump: this.createSprite(
        [
          '.......KKKK.......',
          '......KMMMMK......',
          '.....KMMLLMMK.....',
          '.....KMKKKEEK.....',
          '.....KDDDDDDK.....',
          '....KRRDDDDMMK....',
          '...KRRKMMMMMMMK...',
          '.....KSMMLLMMK....',
          '....KSSDDDDDDK....',
          '.....KMMMMMMMK....',
          '.....KDDKKKDDK....',
          '....KDDK...KDDK...',
          '....KMMK...KMMK...',
          '...KDDDK....KDDK..',
          '...KKKKK....KKKK..',
        ],
        P_PAL
      ),
      attack: this.createSprite(
        [
          '........KKKK......',
          '.......KMMMMK.....',
          '......KMMLLMMK....',
          '......KMKKKEEK....',
          '......KDDDDDDK....',
          '....KRRDDDDMMKSSWW',
          '..KRRKMMMMMMKSSSSW',
          '.....KMMLLMMKSSWW.',
          '.....KDDDDDDK.....',
          '....KMMMMMMMMK....',
          '....KDDK..KDDK....',
          '...KDDK....KDDK...',
          '..KMMK......KMMK..',
          '..KDDDK.....KDDDK.',
          '..KKKKK.....KKKKK.',
        ],
        P_PAL
      ),
      parry: this.createSprite(
        [
          '.......KKKK...WW..',
          '......KMMMMK..SW..',
          '.....KMMLLMMK.SW..',
          '.....KMKKKEEK.SW..',
          '.....KDDDDDDK.SW..',
          '....KRRDDDDMMKSW..',
          '...KRRKMMMMMMKSW..',
          '.....KMMLLMMKKSW..',
          '.....KDDDDDDK.SK..',
          '....KMMMMMMMMK....',
          '....KDDK..KDDK....',
          '....KDDK..KDDK....',
          '...KMMK....KMMK...',
          '...KDDDK..KDDDK...',
          '...KKKKK..KKKKK...',
        ],
        P_PAL
      ),
      plunge: this.createSprite(
        [
          '......KKKK........',
          '.....KMMMMK.......',
          '....KMMLLMMK......',
          '....KMKKKEEK......',
          '....KDDDDDDK......',
          '...KRRDDDDMMK.....',
          '..KRRKMMMMMMK.....',
          '....KMMLLMMK......',
          '....KDDDDDDK......',
          '....KMMMMMMK......',
          '....KDDKKDDK......',
          '.....KDDKDDK......',
          '.....KSSKSSK......',
          '......KSSSK.......',
          '......KSWSK.......',
          '......KSWSK.......',
          '.......KWWK.......',
          '.......KWK........',
          '........K.........',
        ],
        P_PAL
      ),
    };

    const GY = Const.GROUND_Y;
    const PH = Const.PH;
    const WW = Const.WORLD_W;

    const sky = document.createElement('canvas');
    sky.width = 640;
    sky.height = GY;
    const sg = sky.getContext('2d')!;
    const skyCols = ['#060710', '#090b18', '#0d1022', '#12162e', '#171c38'];
    for (let y = 0; y < GY; y++) {
      sg.fillStyle = skyCols[Math.min(skyCols.length - 1, Math.floor((y / GY) * skyCols.length))];
      sg.fillRect(0, y, sky.width, 1);
    }
    const mx = 220;
    const my = 78;
    const mr = 46;
    for (let y = my - mr; y <= my + mr; y++) {
      for (let x = mx - mr; x <= mx + mr; x++) {
        if (Math.hypot(x - mx, y - my) <= mr) {
          if (Math.abs((x - mx) * 0.7 - (y - my) * 0.4 + Math.sin(y * 0.2) * 3) < 1.8 && y > my - 25) continue;
          const lit = 1 - (x - (mx - mr)) / (mr * 2.2) - (y - (my - mr)) / (mr * 2.4);
          sg.fillStyle = lit > (this.BAYER4[y & 3][x & 3] / 16) * 0.9 ? '#364575' : '#202848';
          sg.fillRect(x, y, 1, 1);
        }
      }
    }
    this.skyCache = sky;

    const mid = document.createElement('canvas');
    mid.width = 760;
    mid.height = GY;
    const mg = mid.getContext('2d')!;
    const pillars = [
      { x: 35, w: 28, top: 20 },
      { x: 140, w: 20, top: 68 },
      { x: 265, w: 26, top: 40 },
      { x: 390, w: 22, top: 55 },
      { x: 520, w: 28, top: 28 },
      { x: 650, w: 24, top: 48 },
    ];
    for (const p of pillars) {
      mg.fillStyle = '#0a0d1a';
      mg.fillRect(p.x, p.top, p.w, GY - p.top);
      mg.fillStyle = '#151c33';
      mg.fillRect(p.x + 2, p.top + 4, 3, GY - p.top - 8);
      mg.fillStyle = '#060710';
      mg.fillRect(p.x + p.w - 6, p.top, 6, 8);
    }
    this.midCache = mid;

    const fl = document.createElement('canvas');
    fl.width = WW;
    fl.height = PH - GY;
    const fg = fl.getContext('2d')!;
    fg.fillStyle = '#121524';
    fg.fillRect(0, 0, WW, fl.height);
    for (let y = 0; y < fl.height; y += 8) {
      fg.fillStyle = '#090a12';
      fg.fillRect(0, y, WW, 1);
      const off = y % 16 === 0 ? 0 : 12;
      for (let x = off; x < WW; x += 24) fg.fillRect(x, y, 1, 8);
      fg.fillStyle = '#1f253d';
      fg.fillRect(0, y + 1, WW, 1);
    }
    this.floorCache = fl;

    const uSky = document.createElement('canvas');
    uSky.width = 640;
    uSky.height = GY;
    const usg = uSky.getContext('2d')!;
    const daySkyCols = ['#2e7be0', '#4496eb', '#63b4f5', '#8cd0fa', '#b7e7ff'];
    for (let y = 0; y < GY; y++) {
      usg.fillStyle = daySkyCols[Math.min(daySkyCols.length - 1, Math.floor((y / GY) * daySkyCols.length))];
      usg.fillRect(0, y, uSky.width, 1);
    }
    usg.fillStyle = '#fff9d6';
    usg.beginPath();
    usg.arc(95, 42, 16, 0, Math.PI * 2);
    usg.fill();
    usg.fillStyle = 'rgba(255, 252, 220, 0.35)';
    usg.beginPath();
    usg.arc(95, 42, 24, 0, Math.PI * 2);
    usg.fill();

    const clouds = [
      { x: 180, y: 120, r: 42 },
      { x: 220, y: 102, r: 52 },
      { x: 265, y: 125, r: 38 },
      { x: 460, y: 130, r: 36 },
      { x: 505, y: 108, r: 48 },
      { x: 545, y: 128, r: 34 },
    ];
    for (const cl of clouds) {
      for (let y = cl.y - cl.r; y <= cl.y + 18; y++) {
        for (let x = cl.x - cl.r; x <= cl.x + cl.r; x++) {
          if (x < 0 || x >= uSky.width || y < 0 || y >= GY) continue;
          if (Math.hypot(x - cl.x, y - cl.y) <= cl.r) {
            const shade = 1 - (y - (cl.y - cl.r)) / (cl.r * 1.3);
            usg.fillStyle = shade > (this.BAYER4[y & 3][x & 3] / 16) * 0.85 ? '#ffffff' : '#cbe4f8';
            usg.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    const farBlds = [
      { x: 30, w: 46, h: 118, tilt: 0 },
      { x: 88, w: 38, h: 148, tilt: 0.06 },
      { x: 150, w: 54, h: 95, tilt: -0.04 },
      { x: 310, w: 44, h: 136, tilt: 0.05 },
      { x: 375, w: 60, h: 105, tilt: 0 },
      { x: 560, w: 50, h: 142, tilt: -0.05 },
    ];
    for (const fb of farBlds) {
      usg.save();
      usg.translate(fb.x, GY);
      usg.rotate(fb.tilt);
      usg.fillStyle = '#6c92b8';
      usg.fillRect(0, -fb.h, fb.w, fb.h + 20);
      usg.fillStyle = '#87accf';
      usg.fillRect(0, -fb.h, 5, fb.h);
      usg.restore();
    }
    this.urbanSkyCache = uSky;

    const uMid = document.createElement('canvas');
    uMid.width = 760;
    uMid.height = GY;
    const umg = uMid.getContext('2d')!;
    const drawRuinedBuilding = (bx: number, bw: number, bh: number, tilt = 0) => {
      umg.save();
      umg.translate(bx, GY);
      umg.rotate(tilt);
      umg.fillStyle = '#5c6670';
      umg.fillRect(0, -bh, bw, bh + 20);
      umg.fillStyle = '#7e8a96';
      umg.fillRect(0, -bh, 5, bh);
      umg.fillStyle = '#3e464f';
      umg.fillRect(bw - 6, -bh, 6, bh);
      umg.fillStyle = '#4a352e';
      umg.fillRect(6, -bh - 12, 2, 12);
      umg.fillRect(bw - 12, -bh - 16, 2, 16);
      umg.fillRect(18, -bh - 8, 12, 2);
      for (let wy = -bh + 12; wy < -16; wy += 16) {
        for (let wx = 7; wx < bw - 10; wx += 12) {
          umg.fillStyle = '#202830';
          umg.fillRect(wx, wy, 7, 10);
          if ((wx + wy) % 3 === 0) {
            umg.fillStyle = '#4e7794';
            umg.fillRect(wx + 1, wy + 1, 2, 4);
          }
        }
      }
      for (let vy = -bh - 2; vy < 0; vy += 5) {
        for (let vx = -2; vx < bw + 2; vx += 6) {
          const n = Math.sin(vx * 0.4 + vy * 0.3 + bx);
          if (n > 0.12 || vy > -22) {
            umg.fillStyle = n > 0.55 ? '#55b848' : n > 0.3 ? '#388e3c' : '#256129';
            umg.fillRect(vx, vy, 6, 5);
          }
        }
      }
      umg.restore();
    };
    drawRuinedBuilding(24, 62, 138, 0.08);
    drawRuinedBuilding(140, 74, 112, 0);
    drawRuinedBuilding(255, 86, 46, -0.22);
    drawRuinedBuilding(395, 68, 152, -0.06);
    drawRuinedBuilding(535, 76, 122, 0.05);
    drawRuinedBuilding(645, 58, 92, -0.18);
    this.urbanMidCache = uMid;

    const uFl = document.createElement('canvas');
    uFl.width = WW;
    uFl.height = PH - GY;
    const ufg = uFl.getContext('2d')!;
    ufg.fillStyle = '#383d45';
    ufg.fillRect(0, 0, WW, uFl.height);
    ufg.fillStyle = '#535a66';
    ufg.fillRect(0, 0, WW, 3);
    ufg.fillStyle = '#b9c2cc';
    for (let x = 10; x < WW; x += 44) ufg.fillRect(x, 6, 22, 2);
    for (let x = 0; x < WW; x += 14) {
      if ((x * 13) % 5 === 0) {
        ufg.fillStyle = '#24282e';
        ufg.fillRect(x, 2, 2, 10);
        ufg.fillStyle = '#46a642';
        ufg.fillRect(x - 3, 0, 8, 3);
        ufg.fillStyle = '#6ad45b';
        ufg.fillRect(x - 1, 0, 4, 2);
      }
    }
    this.urbanFloorCache = uFl;

    // 灼熱砂漠ステージ（サンドワーム専用）
    const dSky = document.createElement('canvas');
    dSky.width = 640;
    dSky.height = GY;
    const dsg = dSky.getContext('2d')!;
    const dSkyCols = [
      '#240a0c',
      '#3a1111',
      '#581a14',
      '#7d2817',
      '#a63d1b',
      '#c85821',
      '#df782a',
    ];
    for (let y = 0; y < GY; y++) {
      const fy = (y / GY) * (dSkyCols.length - 1);
      const i0 = Math.floor(fy);
      const frac = fy - i0;
      for (let x = 0; x < dSky.width; x++) {
        const thresh = this.BAYER4[y & 3][x & 3] / 16;
        const ci = Math.min(dSkyCols.length - 1, i0 + (frac > thresh ? 1 : 0));
        dsg.fillStyle = dSkyCols[ci];
        dsg.fillRect(x, y, 1, 1);
      }
    }
    // 巨大な白熱の太陽とディザリングコロナ
    const sunX = 470;
    const sunY = 58;
    const sunR = 32;
    for (let y = sunY - 56; y <= sunY + 56; y++) {
      for (let x = sunX - 56; x <= sunX + 56; x++) {
        if (x < 0 || x >= dSky.width || y < 0 || y >= GY) continue;
        const dist = Math.hypot(x - sunX, y - sunY);
        if (dist <= sunR - 10) {
          dsg.fillStyle = '#fff9dc';
          dsg.fillRect(x, y, 1, 1);
        } else if (dist <= sunR) {
          const t = (dist - (sunR - 10)) / 10;
          dsg.fillStyle = t < this.BAYER4[y & 3][x & 3] / 16 ? '#ffe484' : '#ffb84d';
          dsg.fillRect(x, y, 1, 1);
        } else if (dist <= 54) {
          const t = 1 - (dist - sunR) / 22;
          if (t > this.BAYER4[y & 3][x & 3] / 16) {
            dsg.fillStyle = '#eb882c';
            dsg.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    // 遠景の砂丘と灼熱メサ（岩山）シルエット
    const mesas = [
      { x: 40, w: 72, h: 66 },
      { x: 185, w: 92, h: 84 },
      { x: 350, w: 68, h: 58 },
      { x: 525, w: 86, h: 76 },
    ];
    for (const ms of mesas) {
      for (let y = GY - ms.h; y < GY; y++) {
        const prog = (y - (GY - ms.h)) / ms.h;
        const lx = Math.round(ms.x + (1 - prog) * 14);
        const rx = Math.round(ms.x + ms.w - (1 - prog) * 12);
        dsg.fillStyle = '#4a1b14';
        dsg.fillRect(lx, y, rx - lx, 1);
        dsg.fillStyle = '#752e19';
        dsg.fillRect(lx, y, Math.min(8, rx - lx), 1);
      }
    }
    for (let x = 0; x < dSky.width; x++) {
      const duneTop = GY - 24 - Math.round(Math.sin(x * 0.015) * 12 + Math.cos(x * 0.032) * 5);
      for (let y = duneTop; y < GY; y++) {
        const slopeLit = Math.cos(x * 0.015) > 0;
        const dither = (y - duneTop) < 4 && slopeLit && (this.BAYER4[y & 3][x & 3] < 8);
        dsg.fillStyle = dither ? '#8c3b1d' : '#582215';
        dsg.fillRect(x, y, 1, 1);
      }
    }
    this.desertSkyCache = dSky;

    // 中景：砂丘＋砂に埋もれた巨獣の白骨（頭蓋骨・肋骨アーチ・脊椎）
    const dMid = document.createElement('canvas');
    dMid.width = 760;
    dMid.height = GY;
    const dmg = dMid.getContext('2d')!;
    const boneCols = ['#524236', '#7d6c5a', '#b5a38b', '#e5d8c0'];
    const drawDitherPixel = (cx: number, cy: number, shade: number, cols: string[]) => {
      if (cx < 0 || cx >= dMid.width || cy < 0 || cy >= GY) return;
      const sc = Math.max(0, Math.min(2.99, shade * 3.1));
      const bi = Math.floor(sc);
      const fr = sc - bi;
      const idx = Math.min(3, bi + (fr > this.BAYER4[cy & 3][cx & 3] / 16 ? 1 : 0));
      dmg.fillStyle = cols[idx];
      dmg.fillRect(cx, cy, 1, 1);
    };

    // 中景の巨獣肋骨アーチ（x: 270..430）
    const ribBases = [278, 306, 336, 366, 396];
    for (let r = 0; r < ribBases.length; r++) {
      const bx = ribBases[r];
      const ribH = 68 + Math.sin(r * 0.75) * 20;
      const lean = (r - 2) * 7;
      for (let t = 0; t <= 1; t += 0.014) {
        const rx = bx + lean * t + Math.sin(t * Math.PI * 0.78) * 18;
        const ry = GY - 12 - Math.sin(t * Math.PI * 0.65) * ribH;
        const thick = 5.5 - t * 3.2;
        for (let oy = -Math.ceil(thick); oy <= Math.ceil(thick); oy++) {
          for (let ox = -Math.ceil(thick); ox <= Math.ceil(thick); ox++) {
            if (Math.hypot(ox, oy) <= thick) {
              const shade = 0.85 - ox * 0.08 - oy * 0.08 - t * 0.2;
              drawDitherPixel(Math.round(rx + ox), Math.round(ry + oy), shade, boneCols);
            }
          }
        }
      }
    }

    // 砂に半ば埋もれた巨大獣の頭蓋骨（x: 110..215）
    const skullCx = 148;
    const skullCy = GY - 34;
    for (let y = skullCy - 42; y <= GY - 4; y++) {
      for (let x = skullCx - 48; x <= skullCx + 58; x++) {
        const dx = x - skullCx;
        const dy = y - skullCy;
        // 頭頂〜鼻先にかけての細長い獣頭シルエット
        const inCranium = dx >= -42 && dx <= 10 && Math.hypot(dx + 14, dy * 1.15) <= 28;
        const snoutW = 19 - Math.max(0, dx - 6) * 0.28;
        const inSnout = dx > 6 && dx <= 52 && Math.abs(dy - 4) <= snoutW;
        // 大きく湾曲した角
        const hornDist = Math.abs(dy - (-18 - Math.pow(Math.max(0, -dx - 16), 0.85) * 1.15));
        const inHorn = dx <= -14 && dx >= -46 && hornDist <= 4.5 - (-dx - 14) * 0.08;
        if (inCranium || inSnout || inHorn) {
          // 暗く落ちくぼんだ眼窩＆鼻孔
          const eyeHole = Math.hypot(dx - 2, dy + 3) <= 7.5;
          const noseHole = Math.hypot(dx - 38, dy - 1) <= 3.5;
          if (eyeHole || noseHole) {
            dmg.fillStyle = '#1b0f0e';
            dmg.fillRect(x, y, 1, 1);
            continue;
          }
          // 上顎の歯列シルエット
          if (dx > 16 && dx < 48 && dy > snoutW - 4 && (dx % 6 < 2)) {
            dmg.fillStyle = '#291512';
            dmg.fillRect(x, y, 1, 1);
            continue;
          }
          const shade = inHorn
            ? 0.72 - Math.abs(dy + 22) * 0.02
            : 0.9 - dx / 130 - (dy + 30) / 80;
          drawDitherPixel(x, y, shade, boneCols);
        }
      }
    }

    // 連なる巨大脊椎と半埋没の顎骨・石柱（x: 485..710）
    for (let v = 0; v < 7; v++) {
      const vx = 492 + v * 19;
      const vy = GY - 18 - Math.sin(v * 0.55) * 14;
      for (let oy = -10; oy <= 8; oy++) {
        for (let ox = -7; ox <= 7; ox++) {
          const inDisc = Math.hypot(ox * 1.1, oy * 0.9) <= 7;
          const inSpike = Math.abs(ox) <= 2.2 && oy < -4 && oy >= -16;
          if (inDisc || inSpike) {
            drawDitherPixel(vx + ox, Math.round(vy + oy), 0.86 - ox * 0.07 - oy * 0.05, boneCols);
          }
        }
      }
    }
    // 風化した古代砂岩オベリスク断片
    const dPillars = [
      { x: 54, w: 22, top: GY - 68, broken: -1 },
      { x: 668, w: 26, top: GY - 86, broken: 1 },
    ];
    for (const dp of dPillars) {
      for (let y = dp.top; y < GY; y++) {
        const skew = y < dp.top + 10 ? (y - dp.top) * dp.broken * 0.7 : 0;
        const lx = Math.round(dp.x + Math.max(0, skew));
        const rx = Math.round(dp.x + dp.w + Math.min(0, skew));
        for (let x = lx; x < rx; x++) {
          const shade = 0.8 - (x - dp.x) / 30 - (y - dp.top) / 140;
          drawDitherPixel(x, y, shade, ['#421f14', '#69321b', '#964e24', '#bd6d30']);
        }
      }
    }

    // 手前のうねる砂丘で骨の根元を半分埋める
    const sandCols = ['#5c2814', '#853c1b', '#b55e25', '#db8334'];
    for (let x = 0; x < dMid.width; x++) {
      const duneH = 14 + Math.sin(x * 0.019 + 0.8) * 8 + Math.cos(x * 0.043) * 3;
      const topY = Math.round(GY - duneH);
      for (let y = topY; y < GY; y++) {
        const shade = 0.88 - (y - topY) / 18 + Math.cos(x * 0.019 + 0.8) * 0.16;
        drawDitherPixel(x, y, shade, sandCols);
      }
    }
    this.desertMidCache = dMid;

    // 地面：石ブロックを完全に廃止した厚い黄金色の純砂層断面（風紋＋ディザ砂層＋砂中の小骨）
    const dFl = document.createElement('canvas');
    dFl.width = WW;
    dFl.height = PH - GY;
    const dfg = dFl.getContext('2d')!;
    const floorSandPalette = ['#f2b552', '#d48932', '#a85d20', '#7a3c15', '#522410', '#38160b'];
    const fh = dFl.height;
    for (let y = 0; y < fh; y++) {
      for (let x = 0; x < WW; x++) {
        const ripple = Math.sin(x * 0.11 + y * 0.35) * 0.65 + Math.cos(x * 0.045) * 0.35;
        // 上層は風紋のある明るい砂、下層にかけて柔らかい波打ちディザで深い砂へ
        const depth = (y + ripple * 1.4) / fh;
        const scaled = Math.max(0, Math.min(floorSandPalette.length - 1.01, depth * (floorSandPalette.length - 1)));
        const i0 = Math.floor(scaled);
        const frac = scaled - i0;
        const thresh = this.BAYER4[y & 3][x & 3] / 16;
        let ci = Math.min(floorSandPalette.length - 1, i0 + (frac > thresh ? 1 : 0));
        // 最上層2pxに風紋の明るいハイライト砂
        if (y <= 1 && Math.sin(x * 0.16) > 0.15) ci = 0;
        // ランダム風の細かい砂粒テクスチャ
        if ((x * 29 + y * 53) % 41 === 0 && ci > 0) ci--;
        else if ((x * 17 + y * 37) % 47 === 0 && ci < floorSandPalette.length - 1) ci++;
        dfg.fillStyle = floorSandPalette[ci];
        dfg.fillRect(x, y, 1, 1);
      }
    }
    // 砂の中に埋まった小さな獣の骨や砂貝の破片
    for (let x = 26; x < WW - 24; x += 54) {
      const by = 11 + ((x * 7) % 14);
      if ((x * 5) % 3 === 0) {
        dfg.fillStyle = '#d4c3a8';
        dfg.fillRect(x, by, 7, 2);
        dfg.fillStyle = '#9e8b72';
        dfg.fillRect(x - 1, by - 1, 2, 4);
        dfg.fillRect(x + 6, by - 1, 2, 4);
      } else {
        dfg.fillStyle = '#f5c76e';
        dfg.fillRect(x, Math.max(3, by - 4), 2, 1);
        dfg.fillStyle = '#632e12';
        dfg.fillRect(x + 6, by + 2, 3, 2);
      }
    }
    this.desertFloorCache = dFl;
  },
};
