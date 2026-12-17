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
  noDither?: boolean;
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
  groveSkyCache: null as unknown as HTMLCanvasElement,
  groveMidCache: null as unknown as HTMLCanvasElement,
  groveFloorCache: null as unknown as HTMLCanvasElement,
  ashuraSkyCache: null as unknown as HTMLCanvasElement,
  ashuraMidCache: null as unknown as HTMLCanvasElement,
  ashuraFloorCache: null as unknown as HTMLCanvasElement,
  outpostSkyCache: null as unknown as HTMLCanvasElement,
  outpostMidCache: null as unknown as HTMLCanvasElement,
  outpostFloorCache: null as unknown as HTMLCanvasElement,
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
          const light = Math.max(0, Math.min(1, info.shade !== undefined ? info.shade : 1 - (x / w) * 0.52 - (y / h) * 0.42));
          if (opts.noDither) {
            const finalIdx = Math.max(0, Math.min(pal.length - 1, Math.round(light * (pal.length - 1))));
            rgb = pal[finalIdx];
          } else {
            const scaled = Math.max(0, Math.min(pal.length - 1.01, light * (pal.length - 0.85)));
            const baseIdx = Math.floor(scaled);
            const frac = scaled - baseIdx;
            const threshold = this.BAYER4[y & 3][x & 3] / 16;
            const finalIdx = Math.min(pal.length - 1, baseIdx + (frac > threshold ? 1 : 0));
            rgb = pal[finalIdx];
            if ((x * 17 + y * 31) % 29 === 0 && finalIdx > 0 && info.type !== 'GOLD' && !opts.noNoise) {
              rgb = pal[finalIdx - 1];
            }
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

    // 古代精霊樹の聖域ステージ（エルダ・コア専用）
    const gSky = document.createElement('canvas');
    gSky.width = 640;
    gSky.height = GY;
    const gsg = gSky.getContext('2d')!;
    const gSkyCols = ['#040d11', '#07171c', '#0b2226', '#103133', '#16423f', '#1c5249'];
    for (let y = 0; y < GY; y++) {
      const fy = (y / GY) * (gSkyCols.length - 1);
      const i0 = Math.floor(fy);
      const frac = fy - i0;
      for (let x = 0; x < gSky.width; x++) {
        const thresh = this.BAYER4[y & 3][x & 3] / 16;
        const ci = Math.min(gSkyCols.length - 1, i0 + (frac > thresh ? 1 : 0));
        gsg.fillStyle = gSkyCols[ci];
        gsg.fillRect(x, y, 1, 1);
      }
    }
    // 蒼翠の満月と霧のコロナ
    const gmX = 162;
    const gmY = 52;
    const gmR = 24;
    for (let y = gmY - 46; y <= gmY + 46; y++) {
      for (let x = gmX - 46; x <= gmX + 46; x++) {
        if (x < 0 || x >= gSky.width || y < 0 || y >= GY) continue;
        const dist = Math.hypot(x - gmX, y - gmY);
        if (dist <= gmR - 6) {
          gsg.fillStyle = '#e6fff8';
          gsg.fillRect(x, y, 1, 1);
        } else if (dist <= gmR) {
          const t = (dist - (gmR - 6)) / 6;
          gsg.fillStyle = t < this.BAYER4[y & 3][x & 3] / 16 ? '#c4ffee' : '#7ae8cf';
          gsg.fillRect(x, y, 1, 1);
        } else if (dist <= 44) {
          const t = 1 - (dist - gmR) / 20;
          if (t > this.BAYER4[y & 3][x & 3] / 16) {
            gsg.fillStyle = '#24665c';
            gsg.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    // 遠景の巨大世界樹シルエット
    const treeCx = 425;
    for (let y = 0; y < GY; y++) {
      const t = y / GY;
      const trunkHalfW = 24 + Math.pow(t, 1.8) * 34 + Math.sin(y * 0.13) * 3;
      const flare = y < 65 ? (65 - y) * 1.85 : 0;
      const hw = Math.round(trunkHalfW + flare);
      for (let x = treeCx - hw; x <= treeCx + hw; x++) {
        if (x < 0 || x >= gSky.width) continue;
        const edge = Math.abs(x - treeCx) / hw;
        if (y < 70 && edge > 0.72 && (this.BAYER4[y & 3][x & 3] < 6)) continue;
        gsg.fillStyle = x < treeCx - hw * 0.35 ? '#153a36' : '#091f1f';
        gsg.fillRect(x, y, 1, 1);
      }
    }
    // 世界樹の枝葉から垂れる淡い霊光と浮遊ルーン石碑
    const skyShards = [
      { x: 76, y: 68, w: 12, h: 32 },
      { x: 266, y: 46, w: 10, h: 28 },
      { x: 564, y: 62, w: 14, h: 36 },
    ];
    for (const sh of skyShards) {
      gsg.fillStyle = '#0d2626';
      gsg.fillRect(sh.x, sh.y, sh.w, sh.h);
      gsg.fillStyle = '#1f4f4a';
      gsg.fillRect(sh.x + 1, sh.y + 1, 3, sh.h - 2);
      gsg.fillStyle = '#5effcf';
      gsg.fillRect(sh.x + Math.floor(sh.w / 2) - 1, sh.y + 8, 2, 10);
      gsg.fillRect(sh.x + 3, sh.y + 12, sh.w - 6, 2);
    }
    for (let i = 0; i < 42; i++) {
      const sx = (i * 97 + 23) % gSky.width;
      const sy = 14 + ((i * 53 + 11) % (GY - 52));
      gsg.fillStyle = i % 3 === 0 ? '#88ffe0' : '#3eb89a';
      gsg.fillRect(sx, sy, 1, 1);
    }
    this.groveSkyCache = gSky;

    // 中景：苔むした古代石造アーチ＋絡みつく光る霊樹の根＋垂れ下がる光蔓
    const gMid = document.createElement('canvas');
    gMid.width = 760;
    gMid.height = GY;
    const gmg = gMid.getContext('2d')!;
    const drawGroveColumn = (cx: number, w: number, topY: number, brokenTop: boolean) => {
      for (let y = topY; y < GY; y++) {
        const bevel = brokenTop && y < topY + 10 ? Math.round((topY + 10 - y) * 0.4) : 0;
        const lx = cx + bevel;
        const rx = cx + w - (brokenTop ? Math.round(bevel * 0.5) : 0);
        for (let x = lx; x < rx; x++) {
          const lit = 1 - (x - cx) / Math.max(1, w) - (y - topY) / 220;
          const isMoss = Math.sin(x * 0.35 + y * 0.25 + cx) > 0.38 || y < topY + 6;
          if (isMoss) {
            gmg.fillStyle = lit > 0.45 ? '#4ca865' : '#255c3c';
          } else {
            gmg.fillStyle = lit > 0.5 ? '#2b4744' : lit > 0.2 ? '#1a2f2e' : '#101f1f';
          }
          gmg.fillRect(x, y, 1, 1);
        }
      }
      // 柱に刻まれた発光の古代ルーン縦筋
      const midX = cx + Math.floor(w / 2);
      gmg.fillStyle = '#38d9ad';
      for (let ry = topY + 18; ry < GY - 18; ry += 16) {
        gmg.fillRect(midX - 1, ry, 2, 7);
        gmg.fillStyle = '#9effe4';
        gmg.fillRect(midX, ry + 2, 1, 3);
        gmg.fillStyle = '#38d9ad';
      }
    };
    // 古代アーチ門（左右ペア）
    const arches = [
      { x1: 68, x2: 162, top: 44 },
      { x1: 455, x2: 562, top: 34 },
    ];
    for (const ar of arches) {
      drawGroveColumn(ar.x1, 20, ar.top + 16, false);
      drawGroveColumn(ar.x2, 20, ar.top + 16, false);
      const span = ar.x2 + 20 - ar.x1;
      for (let y = ar.top; y < ar.top + 18; y++) {
        for (let x = ar.x1 - 4; x < ar.x1 + span + 4; x++) {
          const distCenter = Math.abs(x - (ar.x1 + span / 2));
          if (y > ar.top + 8 && distCenter < span * 0.32) continue;
          const isMoss = y < ar.top + 5 || Math.sin(x * 0.28 + y * 0.3) > 0.45;
          gmg.fillStyle = isMoss ? '#43995b' : '#203836';
          gmg.fillRect(x, y, 1, 1);
        }
      }
    }
    drawGroveColumn(252, 24, 62, true);
    drawGroveColumn(350, 22, 78, true);
    drawGroveColumn(655, 26, 48, true);

    // 上空から垂れ下がる光る霊蔓カーテン
    for (let vx = 18; vx < gMid.width; vx += 34) {
      const vLen = 22 + ((vx * 17) % 44);
      for (let y = 0; y < vLen; y++) {
        const sx = vx + Math.round(Math.sin(y * 0.16 + vx) * 2.5);
        gmg.fillStyle = y % 7 === 0 ? '#7effd4' : '#256b47';
        gmg.fillRect(sx, y, 2, 1);
      }
    }
    // 地面付近を這う発光霊根と苔丘
    for (let x = 0; x < gMid.width; x++) {
      const moundH = 12 + Math.sin(x * 0.025) * 6 + Math.cos(x * 0.06) * 3;
      for (let y = Math.round(GY - moundH); y < GY; y++) {
        const topRim = y < GY - moundH + 3;
        gmg.fillStyle = topRim ? '#3f8a58' : '#132924';
        gmg.fillRect(x, y, 1, 1);
      }
      if (x % 42 === 12) {
        gmg.fillStyle = '#5cffc8';
        gmg.fillRect(x, GY - 6, 3, 2);
      }
    }
    this.groveMidCache = gMid;

    // 地面：魔導回路の溝と苔が走る古代神殿の石畳テラス
    const gFl = document.createElement('canvas');
    gFl.width = WW;
    gFl.height = PH - GY;
    const gfg = gFl.getContext('2d')!;
    gfg.fillStyle = '#142224';
    gfg.fillRect(0, 0, WW, gFl.height);
    for (let y = 0; y < gFl.height; y += 9) {
      gfg.fillStyle = '#0a1214';
      gfg.fillRect(0, y, WW, 1);
      const off = y % 18 === 0 ? 0 : 14;
      for (let x = off; x < WW; x += 28) {
        gfg.fillRect(x, y, 1, 9);
      }
      gfg.fillStyle = y === 0 ? '#326358' : '#1f3638';
      gfg.fillRect(0, y + 1, WW, 1);
    }
    // 石畳の所々に生えた苔と埋設された蒼翠ルーンライン
    gfg.fillStyle = '#267864';
    gfg.fillRect(0, 3, WW, 2);
    for (let x = 16; x < WW - 16; x += 36) {
      gfg.fillStyle = '#5cffcc';
      gfg.fillRect(x, 3, 12, 2);
      gfg.fillStyle = '#baffea';
      gfg.fillRect(x + 4, 3, 4, 1);
      if ((x * 7) % 5 < 3) {
        gfg.fillStyle = '#38874e';
        gfg.fillRect(x - 6, 0, 10, 2);
        gfg.fillStyle = '#5dc26f';
        gfg.fillRect(x - 4, 0, 5, 1);
      }
    }
    this.groveFloorCache = gFl;

    // 修羅の霊峰ステージ（ダークアシュラ専用）
    const aSky = document.createElement('canvas');
    aSky.width = 640;
    aSky.height = GY;
    const asg = aSky.getContext('2d')!;
    const aSkyCols = ['#06030d', '#0c0619', '#150929', '#200c3b', '#2d104b', '#3b1256'];
    for (let y = 0; y < GY; y++) {
      const fy = (y / GY) * (aSkyCols.length - 1);
      const i0 = Math.floor(fy);
      const frac = fy - i0;
      for (let x = 0; x < aSky.width; x++) {
        const thresh = this.BAYER4[y & 3][x & 3] / 16;
        const ci = Math.min(aSkyCols.length - 1, i0 + (frac > thresh ? 1 : 0));
        asg.fillStyle = aSkyCols[ci];
        asg.fillRect(x, y, 1, 1);
      }
    }
    // 紅紫の満月と霧輪コロナ
    const amX = 438;
    const amY = 58;
    const amR = 30;
    for (let y = amY - 56; y <= amY + 56; y++) {
      for (let x = amX - 56; x <= amX + 56; x++) {
        if (x < 0 || x >= aSky.width || y < 0 || y >= GY) continue;
        const dist = Math.hypot(x - amX, y - amY);
        if (dist <= amR - 5) {
          const lit = 0.9 - (x - (amX - amR)) / (amR * 2.5) - (y - (amY - amR)) / (amR * 2.5);
          const crater = Math.sin(x * 0.25 + y * 0.15) > 0.65 && dist < amR - 8;
          asg.fillStyle = crater ? '#b96be8' : lit > (this.BAYER4[y & 3][x & 3] / 16) * 0.8 ? '#f7d6ff' : '#d68fff';
          asg.fillRect(x, y, 1, 1);
        } else if (dist <= amR) {
          const t = (dist - (amR - 5)) / 5;
          asg.fillStyle = t < this.BAYER4[y & 3][x & 3] / 16 ? '#c864ff' : '#8532bd';
          asg.fillRect(x, y, 1, 1);
        } else if (dist <= 54) {
          const ringBand = Math.abs(dist - 44) < 3 ? 0.45 : 0;
          const t = Math.max(ringBand, (1 - (dist - amR) / 24) * 0.65);
          if (t > this.BAYER4[y & 3][x & 3] / 16) {
            asg.fillStyle = '#4c1873';
            asg.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    // 遠方の険しい霊峰シルエット
    const ashPeaks = [
      { cx: 55, w: 120, h: 92 },
      { cx: 165, w: 135, h: 118 },
      { cx: 290, w: 110, h: 86 },
      { cx: 515, w: 150, h: 128 },
      { cx: 615, w: 100, h: 84 },
    ];
    for (const pk of ashPeaks) {
      for (let y = GY - pk.h; y < GY; y++) {
        const prog = (y - (GY - pk.h)) / pk.h;
        const hw = Math.round(prog * (pk.w * 0.5) + Math.sin(y * 0.19 + pk.cx) * 3);
        const lx = pk.cx - hw;
        const rx = pk.cx + hw;
        for (let x = lx; x <= rx; x++) {
          if (x < 0 || x >= aSky.width) continue;
          const isRim = x - lx <= 2;
          asg.fillStyle = isRim ? '#381554' : '#120820';
          asg.fillRect(x, y, 1, 1);
        }
      }
    }
    // 遠空の微細星屑＆紫電の走る雲裂け
    for (let i = 0; i < 38; i++) {
      const sx = (i * 89 + 17) % aSky.width;
      const sy = 8 + ((i * 47 + 7) % 88);
      asg.fillStyle = i % 4 === 0 ? '#f0b8ff' : '#8a52ba';
      asg.fillRect(sx, sy, 1, 1);
    }
    const skyBolts = [125, 315, 560];
    for (const bx of skyBolts) {
      let cx = bx;
      for (let y = 0; y < 86; y += 3) {
        asg.fillStyle = y % 6 === 0 ? '#e7aaff' : '#9c4ce6';
        asg.fillRect(cx, y, 1, 3);
        cx += ((y * 7 + bx) % 3) - 1;
      }
    }
    this.ashuraSkyCache = aSky;

    // 中景：朽ちた鳥居、石像シルエット、崖際の彼岸花、修羅の石柱
    const aMid = document.createElement('canvas');
    aMid.width = 760;
    aMid.height = GY;
    const amg = aMid.getContext('2d')!;
    const drawTorii = (tx: number, w: number, h: number, tilt = 0) => {
      amg.save();
      amg.translate(tx, GY);
      amg.rotate(tilt);
      // 柱2本
      const pxL = -Math.floor(w * 0.34);
      const pxR = Math.floor(w * 0.34) - 8;
      for (const px of [pxL, pxR]) {
        amg.fillStyle = '#180d29';
        amg.fillRect(px, -h + 14, 9, h - 10);
        amg.fillStyle = '#331c52';
        amg.fillRect(px, -h + 14, 2, h - 10);
        // 封印札の紫光
        amg.fillStyle = '#a855f7';
        amg.fillRect(px + 3, -Math.floor(h * 0.55), 3, 7);
      }
      // 笠木・島木（反り屋根）
      for (let x = -Math.floor(w * 0.54); x <= Math.floor(w * 0.54); x++) {
        const edgeLift = Math.round(Math.pow(Math.abs(x) / (w * 0.54), 2) * 5);
        amg.fillStyle = '#24123b';
        amg.fillRect(x, -h - edgeLift + 4, 1, 7);
        amg.fillStyle = '#472570';
        amg.fillRect(x, -h - edgeLift + 3, 1, 2);
      }
      // 貫（横木）
      amg.fillStyle = '#1d0f30';
      amg.fillRect(-Math.floor(w * 0.44), -h + 22, Math.floor(w * 0.88), 5);
      // 額束の紫印
      amg.fillStyle = '#d946ef';
      amg.fillRect(-3, -h + 11, 6, 11);
      amg.fillStyle = '#fae8ff';
      amg.fillRect(-1, -h + 14, 2, 5);
      amg.restore();
    };
    drawTorii(142, 92, 118, -0.04);
    drawTorii(538, 108, 134, 0.03);

    // 崩壊した修羅の石像・石柱シルエット
    const stoneStatues = [
      { x: 280, w: 34, h: 86 },
      { x: 382, w: 28, h: 68 },
      { x: 678, w: 36, h: 96 },
    ];
    for (const st of stoneStatues) {
      amg.fillStyle = '#120a1f';
      amg.fillRect(st.x, GY - st.h, st.w, st.h);
      amg.fillStyle = '#281742';
      amg.fillRect(st.x, GY - st.h, 4, st.h);
      // 角・欠けた頭頂シルエット
      amg.fillStyle = '#1a0e2e';
      amg.fillRect(st.x + 4, GY - st.h - 14, 4, 14);
      amg.fillRect(st.x + st.w - 8, GY - st.h - 10, 4, 10);
      // わずかに灯る第三の眼の残り火
      amg.fillStyle = '#c026d3';
      amg.fillRect(st.x + Math.floor(st.w / 2) - 1, GY - st.h + 10, 2, 2);
    }

    // 崖と赤い彼岸花の群生
    for (let x = 0; x < aMid.width; x++) {
      const mound = 10 + Math.sin(x * 0.022) * 5 + Math.cos(x * 0.055) * 3;
      for (let y = Math.round(GY - mound); y < GY; y++) {
        amg.fillStyle = y < GY - mound + 2 ? '#291540' : '#0f081a';
        amg.fillRect(x, y, 1, 1);
      }
      if (x % 19 === 6 || x % 29 === 11) {
        const baseY = Math.round(GY - mound);
        amg.fillStyle = '#22442c';
        amg.fillRect(x, baseY - 6, 1, 6);
        amg.fillStyle = '#e11d48';
        amg.fillRect(x - 2, baseY - 8, 5, 2);
        amg.fillRect(x - 1, baseY - 10, 3, 2);
        amg.fillStyle = '#fb7185';
        amg.fillRect(x, baseY - 9, 1, 1);
      }
    }
    this.ashuraMidCache = aMid;

    // 地面：黒曜石の神域石畳＋紫の封印結界ライン
    const aFl = document.createElement('canvas');
    aFl.width = WW;
    aFl.height = PH - GY;
    const afg = aFl.getContext('2d')!;
    afg.fillStyle = '#120b1f';
    afg.fillRect(0, 0, WW, aFl.height);
    for (let y = 0; y < aFl.height; y += 8) {
      afg.fillStyle = '#07040e';
      afg.fillRect(0, y, WW, 1);
      const off = y % 16 === 0 ? 0 : 16;
      for (let x = off; x < WW; x += 32) {
        afg.fillRect(x, y, 1, 8);
      }
      afg.fillStyle = y === 0 ? '#4c2678' : '#211438';
      afg.fillRect(0, y + 1, WW, 1);
    }
    // 封印ラインと魔導菱形ルーン
    afg.fillStyle = '#582296';
    afg.fillRect(0, 3, WW, 2);
    for (let x = 20; x < WW - 20; x += 48) {
      afg.fillStyle = '#a855f7';
      afg.fillRect(x, 3, 14, 2);
      afg.fillStyle = '#f0abfc';
      afg.fillRect(x + 5, 2, 4, 3);
      if ((x * 3) % 4 === 0) {
        afg.fillStyle = '#9f1239';
        afg.fillRect(x - 10, 0, 5, 1);
      }
    }
    this.ashuraFloorCache = aFl;

    // 討伐団の前線砦・訓練場ステージ（vanguard_outpost）
    const oSky = document.createElement('canvas');
    oSky.width = 640;
    oSky.height = GY;
    const osg = oSky.getContext('2d')!;
    const oSkyCols = ['#050814', '#081024', '#0e1b38', '#15274a', '#1d345e'];
    for (let y = 0; y < GY; y++) {
      const fy = (y / GY) * (oSkyCols.length - 1);
      const i0 = Math.floor(fy);
      const frac = fy - i0;
      for (let x = 0; x < oSky.width; x++) {
        const thresh = this.BAYER4[y & 3][x & 3] / 16;
        const ci = Math.min(oSkyCols.length - 1, i0 + (frac > thresh ? 1 : 0));
        osg.fillStyle = oSkyCols[ci];
        osg.fillRect(x, y, 1, 1);
      }
    }
    // 星空＆金色の三日月
    for (let i = 0; i < 48; i++) {
      const sx = (i * 83 + 19) % oSky.width;
      const sy = 10 + ((i * 41 + 7) % 108);
      osg.fillStyle = i % 5 === 0 ? '#ffe89e' : '#89a7d4';
      osg.fillRect(sx, sy, 1, 1);
    }
    const omx = 512;
    const omy = 52;
    for (let y = omy - 18; y <= omy + 18; y++) {
      for (let x = omx - 18; x <= omx + 18; x++) {
        const d1 = Math.hypot(x - omx, y - omy);
        const d2 = Math.hypot(x - (omx - 7), y - (omy - 2));
        if (d1 <= 15 && d2 > 13) {
          osg.fillStyle = d1 > 12 ? '#d9b55b' : '#fff0b8';
          osg.fillRect(x, y, 1, 1);
        }
      }
    }
    // 遠景の荒海と水平線＋西岸の灯台シルエット
    osg.fillStyle = '#091b30';
    osg.fillRect(0, GY - 64, oSky.width, 64);
    osg.fillStyle = '#153659';
    osg.fillRect(0, GY - 64, oSky.width, 3);
    for (let i = 0; i < 42; i++) {
      const wx = (i * 37 + 11) % (oSky.width - 14);
      const wy = GY - 58 + (i % 9) * 5;
      osg.fillStyle = i % 3 === 0 ? '#4e91bd' : '#25567a';
      osg.fillRect(wx, wy, 7 + (i % 5), 1);
    }
    // 左端の断崖灯台と淡い光条
    osg.fillStyle = '#101829';
    osg.fillRect(54, GY - 114, 16, 62);
    osg.fillStyle = '#22304d';
    osg.fillRect(56, GY - 112, 5, 58);
    osg.fillStyle = '#ffe585';
    osg.fillRect(57, GY - 122, 10, 8);
    osg.fillStyle = 'rgba(255, 232, 138, 0.14)';
    osg.beginPath();
    osg.moveTo(67, GY - 118);
    osg.lineTo(195, GY - 145);
    osg.lineTo(195, GY - 92);
    osg.closePath();
    osg.fill();
    this.outpostSkyCache = oSky;

    // 中景：前線砦の石造城壁・見張り塔・黄金軍旗・木製訓練梁・武器架
    const oMid = document.createElement('canvas');
    oMid.width = 760;
    oMid.height = GY;
    const omg = oMid.getContext('2d')!;
    // 低石壁＋銃眼（全幅）
    omg.fillStyle = '#131926';
    omg.fillRect(0, GY - 52, oMid.width, 52);
    omg.fillStyle = '#222b3d';
    omg.fillRect(0, GY - 50, oMid.width, 46);
    omg.fillStyle = '#334059';
    omg.fillRect(0, GY - 52, oMid.width, 3);
    for (let x = 8; x < oMid.width; x += 28) {
      omg.fillStyle = '#141a26';
      omg.fillRect(x, GY - 62, 16, 10);
      omg.fillStyle = '#2a354a';
      omg.fillRect(x + 1, GY - 61, 14, 8);
      omg.fillStyle = '#40506e';
      omg.fillRect(x + 1, GY - 61, 14, 2);
    }
    // 砦の石塔・営舎シルエット（左・中央奥・右）
    const towers = [
      { x: 34, w: 68, h: 138, windowY: GY - 98 },
      { x: 344, w: 86, h: 112, windowY: GY - 82 },
      { x: 642, w: 72, h: 144, windowY: GY - 102 },
    ];
    for (const tw of towers) {
      omg.fillStyle = '#0e131e';
      omg.fillRect(tw.x, GY - tw.h, tw.w, tw.h);
      omg.fillStyle = '#1c2436';
      omg.fillRect(tw.x + 2, GY - tw.h + 2, tw.w - 4, tw.h - 2);
      omg.fillStyle = '#2d3952';
      omg.fillRect(tw.x + 2, GY - tw.h + 2, 6, tw.h - 2);
      // 胸壁と旗竿
      omg.fillStyle = '#2a354a';
      omg.fillRect(tw.x - 4, GY - tw.h - 8, tw.w + 8, 10);
      omg.fillStyle = '#d4a23c';
      omg.fillRect(tw.x + Math.floor(tw.w / 2) - 1, GY - tw.h - 32, 2, 24);
      omg.fillStyle = '#c88928';
      omg.fillRect(tw.x + Math.floor(tw.w / 2) + 1, GY - tw.h - 31, 18, 10);
      omg.fillStyle = '#ffe57f';
      omg.fillRect(tw.x + Math.floor(tw.w / 2) + 1, GY - tw.h - 29, 15, 3);
      // 暖かい松明の灯る窓
      omg.fillStyle = '#090d14';
      omg.fillRect(tw.x + 18, tw.windowY, 10, 16);
      omg.fillRect(tw.x + tw.w - 28, tw.windowY, 10, 16);
      omg.fillStyle = '#ffaa33';
      omg.fillRect(tw.x + 20, tw.windowY + 2, 6, 12);
      omg.fillRect(tw.x + tw.w - 26, tw.windowY + 2, 6, 12);
      omg.fillStyle = '#fff5b8';
      omg.fillRect(tw.x + 22, tw.windowY + 4, 2, 7);
      omg.fillRect(tw.x + tw.w - 24, tw.windowY + 4, 2, 7);
    }
    // 演習場らしい木製武器架と盾・模擬槍
    for (const rx of [164, 520]) {
      omg.fillStyle = '#24160d';
      omg.fillRect(rx, GY - 30, 34, 30);
      omg.fillStyle = '#5c3c22';
      omg.fillRect(rx + 2, GY - 28, 3, 28);
      omg.fillRect(rx + 29, GY - 28, 3, 28);
      omg.fillRect(rx, GY - 22, 34, 3);
      // 立て掛けられた木刀・模擬剣
      for (let s = 0; s < 3; s++) {
        omg.fillStyle = '#7b8aa6';
        omg.fillRect(rx + 8 + s * 8, GY - 36, 2, 34);
        omg.fillStyle = '#d4a23c';
        omg.fillRect(rx + 6 + s * 8, GY - 12, 6, 2);
      }
    }
    this.outpostMidCache = oMid;

    // 地面：鍛錬場の石畳＋中央の木製稽古デッキ＆白線マーキング
    const oFl = document.createElement('canvas');
    oFl.width = WW;
    oFl.height = PH - GY;
    const ofg = oFl.getContext('2d')!;
    ofg.fillStyle = '#141a26';
    ofg.fillRect(0, 0, WW, oFl.height);
    for (let y = 0; y < oFl.height; y += 8) {
      ofg.fillStyle = '#090c14';
      ofg.fillRect(0, y, WW, 1);
      const off = y % 16 === 0 ? 0 : 14;
      for (let x = off; x < WW; x += 28) ofg.fillRect(x, y, 1, 8);
      ofg.fillStyle = y === 0 ? '#495a78' : '#232c3d';
      ofg.fillRect(0, y + 1, WW, 1);
    }
    // 中央訓練エリア（x: 160..800）に木製稽古デッキと黄金の演習境界線
    ofg.fillStyle = '#362316';
    ofg.fillRect(160, 0, 640, 12);
    ofg.fillStyle = '#5c3c24';
    ofg.fillRect(160, 1, 640, 3);
    for (let px = 160; px <= 800; px += 24) {
      ofg.fillStyle = '#1f130c';
      ofg.fillRect(px, 0, 1, 12);
      ofg.fillStyle = '#87603c';
      ofg.fillRect(px + 2, 2, 2, 1);
    }
    ofg.fillStyle = '#e8b84b';
    ofg.fillRect(160, 0, 6, 3);
    ofg.fillRect(794, 0, 6, 3);
    this.outpostFloorCache = oFl;
  },
};
