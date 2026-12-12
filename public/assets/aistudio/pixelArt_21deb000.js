window.TP = window.TP || {};

TP.Const = {
  PW: 480,
  PH: 270,
  WORLD_W: 960,
  GROUND_Y: 238,
  ANCHORS: [
    { x: 130, y: 76 },
    { x: 300, y: 52 },
    { x: 480, y: 68 },
    { x: 660, y: 52 },
    { x: 830, y: 76 }
  ],
  BRAZIERS: [75, 340, 620, 885]
};

TP.PixelArt = {
  BAYER4: [
    [ 0,  8,  2, 10],
    [12,  4, 14,  6],
    [ 3, 11,  1,  9],
    [15,  7, 13,  5]
  ],

  createSprite(rows, palette) {
    const h = rows.length, w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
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

  buildPart(w, h, shapeFn, opts = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    const data = img.data;
    const mask = new Uint8Array(w * h);

    const shades = opts.shades || [ [22, 27, 46], [40, 49, 76], [72, 88, 126], [122, 146, 192] ];
    const goldShades = opts.altShades || [ [92, 68, 26], [148, 110, 42], [212, 164, 62], [255, 224, 115] ];
    const glowCol = opts.glowCol || [76, 212, 255];
    const brightCol = opts.brightCol || [220, 252, 255];
    const outlineCol = opts.outlineCol || [8, 10, 18];

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const info = shapeFn(x, y, w, h);
        if (!info) continue;
        const idx = y * w + x;
        mask[idx] = 1;

        let rgb;
        if (info.type === 'GLOW') {
          rgb = info.bright ? brightCol : glowCol;
        } else {
          const pal = info.type === 'GOLD' ? goldShades : shades;
          const light = (info.shade !== undefined) ? info.shade : (1 - (x / w) * 0.52 - (y / h) * 0.42);
          const scaled = Math.max(0, Math.min(2.99, light * 3.15));
          const baseIdx = Math.floor(scaled);
          const frac = scaled - baseIdx;
          const threshold = this.BAYER4[y & 3][x & 3] / 16;
          const finalIdx = Math.min(3, baseIdx + (frac > threshold ? 1 : 0));
          rgb = pal[finalIdx];
          if (((x * 17 + y * 31) % 29 === 0) && finalIdx > 0 && info.type !== 'GOLD' && !opts.noNoise) {
            rgb = pal[finalIdx - 1];
          }
        }
        const p = idx * 4;
        data[p] = rgb[0]; data[p + 1] = rgb[1]; data[p + 2] = rgb[2];
        data[p + 3] = (info.alpha !== undefined) ? info.alpha : 255;
      }
    }

    if (opts.cracks) {
      for (const cr of opts.cracks) {
        let cx = cr.x, cy = cr.y;
        for (let i = 0; i < cr.len; i++) {
          const ix = Math.round(cx), iy = Math.round(cy);
          if (ix > 1 && ix < w - 1 && iy > 1 && iy < h - 1 && mask[iy * w + ix]) {
            const p = (iy * w + ix) * 4;
            const col = cr.glow ? glowCol : outlineCol;
            data[p] = col[0]; data[p + 1] = col[1]; data[p + 2] = col[2];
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
          const near = (x > 0 && mask[idx - 1]) || (x < w - 1 && mask[idx + 1]) ||
                       (y > 0 && mask[idx - w]) || (y < h - 1 && mask[idx + w]);
          if (near) {
            const p = idx * 4;
            data[p] = outlineCol[0]; data[p + 1] = outlineCol[1]; data[p + 2] = outlineCol[2];
            data[p + 3] = (opts.outlineAlpha !== undefined) ? opts.outlineAlpha : 255;
          }
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  },

  initAssets() {
    const P_PAL = {
      'K': '#090a12', 'D': '#1e2840', 'M': '#384e7a', 'L': '#668cd1',
      'E': '#66ffff', 'R': '#ff3355', 'S': '#d4ebff', 'W': '#ffffff'
    };
    this.playerSprites = {
      idle: this.createSprite([
        '.......KKKK.......', '......KMMMMK......', '.....KMMLLMMK.....', '.....KMKKKEEK.....',
        '.....KDDDDDDK.....', '....KRRDDDDMMK....', '...KRRKMMMMMMMK...', '......KMMLLMMMK...',
        '......KDDDDDDK....', '.....KSDDDDDDSK...', '.....KMMMMMMMMK...', '.....KDDKKKKDDK...',
        '.....KDDK..KDDK...', '.....KDDK..KDDK...', '.....KMMK..KMMK...', '.....KDDK..KDDK...',
        '....KDDDK..KDDDK..', '....KKKKK..KKKKK..'
      ], P_PAL),
      run1: this.createSprite([
        '........KKKK......', '.......KMMMMK.....', '......KMMLLMMK....', '......KMKKKEEK....',
        '......KDDDDDDK....', '....KKRRDDDDMK....', '..KRRRKMMMMMMMK...', '......KMMLLMMK....',
        '.....KSDDDDDDK....', '....KSSMMMMMMK....', '.....KDDDDDDK.....', '....KDDK..KDDK....',
        '...KDDK....KDDK...', '...KMMK.....KMMK..', '..KDDK......KDDDK.', '..KKKK......KKKKK.'
      ], P_PAL),
      run2: this.createSprite([
        '.......KKKK.......', '......KMMMMK......', '.....KMMLLMMK.....', '.....KMKKKEEK.....',
        '.....KDDDDDDK.....', '....KRRDDDDMK.....', '...KRRKMMMMMMK....', '......KMMLLMMK....',
        '......KDDDDDDK....', '.....KSMMMMMMSK...', '......KDDDDDDK....', '......KDDKKDDK....',
        '.....KDDK..KDDK...', '.....KMMK..KMMK...', '.....KDDDK.KDDK...', '.....KKKKKKKKKK...'
      ], P_PAL),
      jump: this.createSprite([
        '.......KKKK.......', '......KMMMMK......', '.....KMMLLMMK.....', '.....KMKKKEEK.....',
        '.....KDDDDDDK.....', '....KRRDDDDMMK....', '...KRRKMMMMMMMK...', '.....KSMMLLMMK....',
        '....KSSDDDDDDK....', '.....KMMMMMMMK....', '.....KDDKKKDDK....', '....KDDK...KDDK...',
        '....KMMK...KMMK...', '...KDDDK....KDDK..', '...KKKKK....KKKK..'
      ], P_PAL),
      attack: this.createSprite([
        '........KKKK......', '.......KMMMMK.....', '......KMMLLMMK....', '......KMKKKEEK....',
        '......KDDDDDDK....', '....KRRDDDDMMKSSWW', '..KRRKMMMMMMKSSSSW', '.....KMMLLMMKSSWW.',
        '.....KDDDDDDK.....', '....KMMMMMMMMK....', '....KDDK..KDDK....', '...KDDK....KDDK...',
        '..KMMK......KMMK..', '..KDDDK.....KDDDK.', '..KKKKK.....KKKKK.'
      ], P_PAL),
      parry: this.createSprite([
        '.......KKKK...WW..', '......KMMMMK..SW..', '.....KMMLLMMK.SW..', '.....KMKKKEEK.SW..',
        '.....KDDDDDDK.SW..', '....KRRDDDDMMKSW..', '...KRRKMMMMMMKSW..', '.....KMMLLMMKKSW..',
        '.....KDDDDDDK.SK..', '....KMMMMMMMMK....', '....KDDK..KDDK....', '....KDDK..KDDK....',
        '...KMMK....KMMK...', '...KDDDK..KDDDK...', '...KKKKK..KKKKK...'
      ], P_PAL),
      plunge: this.createSprite([
        '......KKKK........', '.....KMMMMK.......', '....KMMLLMMK......', '....KMKKKEEK......',
        '....KDDDDDDK......', '...KRRDDDDMMK.....', '..KRRKMMMMMMK.....', '....KMMLLMMK......',
        '....KDDDDDDK......', '....KMMMMMMK......', '....KDDKKDDK......', '.....KDDKDDK......',
        '.....KSSKSSK......', '......KSSSK.......', '......KSWSK.......', '......KSWSK.......',
        '.......KWWK.......', '.......KWK........', '........K.........'
      ], P_PAL)
    };

    const GY = TP.Const.GROUND_Y, PH = TP.Const.PH, WW = TP.Const.WORLD_W;

    // 1. 深淵の古代遺跡
    const sky = document.createElement('canvas');
    sky.width = 640; sky.height = GY;
    const sg = sky.getContext('2d');
    const skyCols = ['#060710', '#090b18', '#0d1022', '#12162e', '#171c38'];
    for (let y = 0; y < GY; y++) {
      sg.fillStyle = skyCols[Math.min(skyCols.length - 1, Math.floor((y / GY) * skyCols.length))];
      sg.fillRect(0, y, sky.width, 1);
    }
    const mx = 220, my = 78, mr = 46;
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
    mid.width = 760; mid.height = GY;
    const mg = mid.getContext('2d');
    const pillars = [
      { x: 35, w: 28, top: 20 }, { x: 140, w: 20, top: 68 },
      { x: 265, w: 26, top: 40 }, { x: 390, w: 22, top: 55 },
      { x: 520, w: 28, top: 28 }, { x: 650, w: 24, top: 48 }
    ];
    for (const p of pillars) {
      mg.fillStyle = '#0a0d1a'; mg.fillRect(p.x, p.top, p.w, GY - p.top);
      mg.fillStyle = '#151c33'; mg.fillRect(p.x + 2, p.top + 4, 3, GY - p.top - 8);
      mg.fillStyle = '#060710'; mg.fillRect(p.x + p.w - 6, p.top, 6, 8);
    }
    this.midCache = mid;

    const fl = document.createElement('canvas');
    fl.width = WW; fl.height = PH - GY;
    const fg = fl.getContext('2d');
    fg.fillStyle = '#121524'; fg.fillRect(0, 0, WW, fl.height);
    for (let y = 0; y < fl.height; y += 8) {
      fg.fillStyle = '#090a12'; fg.fillRect(0, y, WW, 1);
      const off = (y % 16 === 0) ? 0 : 12;
      for (let x = off; x < WW; x += 24) fg.fillRect(x, y, 1, 8);
      fg.fillStyle = '#1f253d'; fg.fillRect(0, y + 1, WW, 1);
    }
    this.floorCache = fl;

    // 2. 快晴の昼 × 植物に覆われた荒廃都市（ゲル・アビス専用）
    const uSky = document.createElement('canvas');
    uSky.width = 640; uSky.height = GY;
    const usg = uSky.getContext('2d');
    const daySkyCols = ['#2e7be0', '#4496eb', '#63b4f5', '#8cd0fa', '#b7e7ff'];
    for (let y = 0; y < GY; y++) {
      usg.fillStyle = daySkyCols[Math.min(daySkyCols.length - 1, Math.floor((y / GY) * daySkyCols.length))];
      usg.fillRect(0, y, uSky.width, 1);
    }
    usg.fillStyle = '#fff9d6';
    usg.beginPath(); usg.arc(95, 42, 16, 0, Math.PI * 2); usg.fill();
    usg.fillStyle = 'rgba(255, 252, 220, 0.35)';
    usg.beginPath(); usg.arc(95, 42, 24, 0, Math.PI * 2); usg.fill();

    const clouds = [
      { x: 180, y: 120, r: 42 }, { x: 220, y: 102, r: 52 }, { x: 265, y: 125, r: 38 },
      { x: 460, y: 130, r: 36 }, { x: 505, y: 108, r: 48 }, { x: 545, y: 128, r: 34 }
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
      { x: 30, w: 46, h: 118, tilt: 0 }, { x: 88, w: 38, h: 148, tilt: 0.06 },
      { x: 150, w: 54, h: 95, tilt: -0.04 }, { x: 310, w: 44, h: 136, tilt: 0.05 },
      { x: 375, w: 60, h: 105, tilt: 0 }, { x: 560, w: 50, h: 142, tilt: -0.05 }
    ];
    for (const fb of farBlds) {
      usg.save(); usg.translate(fb.x, GY); usg.rotate(fb.tilt);
      usg.fillStyle = '#6c92b8'; usg.fillRect(0, -fb.h, fb.w, fb.h + 20);
      usg.fillStyle = '#87accf'; usg.fillRect(0, -fb.h, 5, fb.h);
      usg.restore();
    }
    this.urbanSkyCache = uSky;

    const uMid = document.createElement('canvas');
    uMid.width = 760; uMid.height = GY;
    const umg = uMid.getContext('2d');
    const drawRuinedBuilding = (bx, bw, bh, tilt = 0) => {
      umg.save(); umg.translate(bx, GY); umg.rotate(tilt);
      umg.fillStyle = '#5c6670'; umg.fillRect(0, -bh, bw, bh + 20);
      umg.fillStyle = '#7e8a96'; umg.fillRect(0, -bh, 5, bh);
      umg.fillStyle = '#3e464f'; umg.fillRect(bw - 6, -bh, 6, bh);
      umg.fillStyle = '#4a352e';
      umg.fillRect(6, -bh - 12, 2, 12); umg.fillRect(bw - 12, -bh - 16, 2, 16); umg.fillRect(18, -bh - 8, 12, 2);
      for (let wy = -bh + 12; wy < -16; wy += 16) {
        for (let wx = 7; wx < bw - 10; wx += 12) {
          umg.fillStyle = '#202830'; umg.fillRect(wx, wy, 7, 10);
          if ((wx + wy) % 3 === 0) { umg.fillStyle = '#4e7794'; umg.fillRect(wx + 1, wy + 1, 2, 4); }
        }
      }
      for (let vy = -bh - 2; vy < 0; vy += 5) {
        for (let vx = -2; vx < bw + 2; vx += 6) {
          const n = Math.sin(vx * 0.4 + vy * 0.3 + bx);
          if (n > 0.12 || vy > -22) {
            umg.fillStyle = n > 0.55 ? '#55b848' : (n > 0.3 ? '#388e3c' : '#256129');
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
    uFl.width = WW; uFl.height = PH - GY;
    const ufg = uFl.getContext('2d');
    ufg.fillStyle = '#383d45'; ufg.fillRect(0, 0, WW, uFl.height);
    ufg.fillStyle = '#535a66'; ufg.fillRect(0, 0, WW, 3);
    ufg.fillStyle = '#b9c2cc';
    for (let x = 10; x < WW; x += 44) ufg.fillRect(x, 6, 22, 2);
    for (let x = 0; x < WW; x += 14) {
      if ((x * 13) % 5 === 0) {
        ufg.fillStyle = '#24282e'; ufg.fillRect(x, 2, 2, 10);
        ufg.fillStyle = '#46a642'; ufg.fillRect(x - 3, 0, 8, 3);
        ufg.fillStyle = '#6ad45b'; ufg.fillRect(x - 1, 0, 4, 2);
      }
    }
    this.urbanFloorCache = uFl;
  }
};