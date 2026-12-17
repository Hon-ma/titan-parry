import { Const } from '../constants';
import { Effects } from '../effects';
import { PixelArt } from '../pixelArt';
import { Sound } from '../sound';
import { BossEntity, HitTarget, PlayerInterface, TelegraphTone } from '../types';
import { BossUtil } from './baseBoss';

const GY = () => Const.GROUND_Y;
const WW = () => Const.WORLD_W;
const lerp = BossUtil.lerp;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const REST_HIP_H = 66;
const ARM_L1 = 38;
const ARM_L2 = 38;

// ---------------------------------------------------------------------------
// Pixel Sprite Caches (P1 三面六臂・重装阿修羅 / P2 八頭身・黒き武神)
// ---------------------------------------------------------------------------
interface P1Sprites {
  head: HTMLCanvasElement;
  torso: HTMLCanvasElement;
  hoverSkirt: HTMLCanvasElement;
  pauldron: HTMLCanvasElement;
  midCap: HTMLCanvasElement;
  upperArm: HTMLCanvasElement;
  foreArm: HTMLCanvasElement;
  gauntlet: HTMLCanvasElement;
  greatBlade: HTMLCanvasElement;
  curvedBlade: HTMLCanvasElement;
  vajraBlade: HTMLCanvasElement;
  summonedBlade: HTMLCanvasElement;
  summonedBladeCyan: HTMLCanvasElement;
  halo: HTMLCanvasElement;
  giantArm: HTMLCanvasElement;
}

interface P2Sprites {
  head: HTMLCanvasElement;
  torso: HTMLCanvasElement;
  foldedArms: HTMLCanvasElement;
  legsStand: HTMLCanvasElement;
  legsWalkA: HTMLCanvasElement;
  legsWalkB: HTMLCanvasElement;
  legsCrouch: HTMLCanvasElement;
  legsLeap: HTMLCanvasElement;
  legsKneel: HTMLCanvasElement;
  pauldron: HTMLCanvasElement;
  upperArm: HTMLCanvasElement;
  foreArm: HTMLCanvasElement;
  clawHand: HTMLCanvasElement;
  fistHand: HTMLCanvasElement;
  heavyFistHand: HTMLCanvasElement;
  sorceryHand: HTMLCanvasElement;
  katanaGreat: HTMLCanvasElement;
  katanaLong: HTMLCanvasElement;
  katanaShort: HTMLCanvasElement;
  halo: HTMLCanvasElement;
  auraMist: HTMLCanvasElement;
  afterStand: HTMLCanvasElement;
  afterCrouch: HTMLCanvasElement;
  afterLeap: HTMLCanvasElement;
}

const P2_ARM_L1 = 17;
const P2_ARM_L2 = 17;

let p1Spr: P1Sprites | null = null;
let p2Spr: P2Sprites | null = null;
let p2ScratchCanvas: HTMLCanvasElement | null = null;
let p2ScratchCtx: CanvasRenderingContext2D | null = null;

function getP2Scratch(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!p2ScratchCanvas || !p2ScratchCtx) {
    p2ScratchCanvas = document.createElement('canvas');
    p2ScratchCanvas.width = 260;
    p2ScratchCanvas.height = 200;
    p2ScratchCtx = p2ScratchCanvas.getContext('2d')!;
    p2ScratchCtx.imageSmoothingEnabled = false;
  }
  return { canvas: p2ScratchCanvas, ctx: p2ScratchCtx };
}

function solveArmIK(
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  l1 = ARM_L1,
  l2 = ARM_L2,
  bendDir = 1,
  minDist = 12
): { ex: number; ey: number } {
  const dx = hx - sx;
  const dy = hy - sy;
  const d = clamp(Math.hypot(dx, dy), minDist, l1 + l2 - 0.5);
  const baseAng = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const elbowAng = baseAng + bendDir * Math.acos(cosA);
  return {
    ex: sx + Math.cos(elbowAng) * l1,
    ey: sy + Math.sin(elbowAng) * l1,
  };
}

function ensureSprites() {
  if (p1Spr && p2Spr) return;

  // =========================================================================
  // PHASE 1: 三面六臂・修羅鬼神（逆三角形の重装武神シルエット＋鋭利な陰影造形）
  // =========================================================================
  // ベイヤーディザのザラつきを排し、くっきりとした立体装甲階調を出すヘルパー
  const snapShade = (v: number) => {
    const c = clamp(v, 0, 1);
    if (c < 0.24) return 0.04;
    if (c < 0.50) return 0.34;
    if (c < 0.78) return 0.66;
    return 0.96;
  };

  const p1Shades = [
    [10, 11, 19],
    [24, 28, 46],
    [46, 55, 86],
    [92, 108, 152],
  ];
  const p1SkinShades = [
    [16, 7, 15],
    [36, 13, 27],
    [66, 22, 42],
    [110, 40, 68],
  ];
  const p1Gold = [
    [72, 48, 20],
    [118, 80, 32],
    [168, 120, 48],
    [224, 178, 84],
  ];
  const p1Glow = [255, 48, 108];
  const p1Bright = [255, 214, 232];
  const p1Opt = () => ({
    shades: p1Shades,
    altShades: p1Gold,
    glowCol: p1Glow,
    brightCol: p1Bright,
    noNoise: true,
  });

  // 1. 鬼神兜・三面仮面（92x78：大角鍬形・錣・鋭利な細目スリット・側面の暗銅鬼面）
  const head = PixelArt.buildPart(
    92,
    78,
    (x, y, w) => {
      const cx = x - w / 2;

      // 鋭く張り出す一対の鬼角・鍬形（左右に大きく湾曲）
      if (y >= 4 && y <= 34 && Math.abs(cx) >= 9 && Math.abs(cx) <= 39) {
        const dOut = Math.abs(cx) - 9;
        const hornY = 30 - Math.pow(dOut, 0.96) * 0.92;
        const thickness = 3.6 - dOut * 0.075;
        if (Math.abs(y - hornY) <= Math.max(0.85, thickness)) {
          if (Math.abs(y - hornY) > Math.max(0.5, thickness - 1.2) && y < hornY) {
            return { type: 'GOLD', shade: 0.96 };
          }
          return dOut > 12 ? { type: 'GOLD', shade: snapShade(0.75 - dOut / 60) } : { shade: 0.66 };
        }
      }

      // 兜中央の鋭い前立剣
      if (y >= 6 && y <= 28 && Math.abs(cx) <= Math.max(0.8, 3.8 - (28 - y) * 0.14)) {
        return cx < 0 ? { type: 'GOLD', shade: 0.96 } : { type: 'GOLD', shade: 0.55 };
      }

      // 兜鉢（丸みと稜線を持つ重厚な鉄兜）
      if (y >= 20 && y <= 39) {
        const domeHW = 20 - Math.pow(Math.max(0, 32 - y) / 12, 1.8) * 10;
        if (Math.abs(cx) <= domeHW) {
          if (y >= 27 && y <= 31 && Math.abs(cx) <= 17) {
            if (Math.abs(cx) <= 1.6) return { type: 'GLOW', bright: true };
            return { type: 'GOLD', shade: Math.abs(cx) < 10 ? 0.68 : 0.42 };
          }
          if (y >= 38) return { type: 'GOLD', shade: 0.72 }; // 眉庇の金縁（2px）
          return { shade: snapShade(0.84 - Math.abs(cx) / 28 - (y - 20) / 45) };
        }
      }

      // 中央鬼面（眉庇の深い影＋吊り上がった鋭い紅蓮眼＋鉄製面頬）※錣より手前
      const faceHW = y < 52 ? 15.5 : Math.max(5.5, 15.5 - (y - 52) * 0.56);
      if (y >= 40 && y <= 71 && Math.abs(cx) <= faceHW) {
        // 眉庇直下の深い陰影
        if (y <= 43) return { shade: 0.04 };
        // 吊り上がった鋭利な双眸（外上がり・細目2px）
        const eyeLineY = 46 + (6 - Math.min(6, Math.abs(cx))) * 0.25;
        if (Math.abs(cx) >= 3.2 && Math.abs(cx) <= 10.5 && Math.abs(y - eyeLineY) <= 1.25) {
          return { type: 'GLOW', bright: Math.abs(cx) >= 5 && Math.abs(cx) <= 8 };
        }
        // 面頬（頬から顎への鋭角装甲＋鼻梁ハイライト）
        if (y >= 54 && Math.abs(cx) <= faceHW - 1) {
          if (Math.abs(cx) <= 1.3 && y <= 63) return { shade: 0.96 };
          if (y >= 68) return { type: 'GOLD', shade: 0.62 };
          return { shade: snapShade(0.76 - Math.abs(cx) / 22 - (y - 54) / 36) };
        }
        return { shade: snapShade(0.45 - Math.abs(cx) / 26) };
      }

      // 左右に広がる錣（しころ：段状の首鎧＋側面に刻まれた二面鬼面）
      if (y >= 39 && y <= 68 && Math.abs(cx) >= 7 && Math.abs(cx) <= 32) {
        const sy = y - 39;
        const outerHW = 19 + sy * 0.42;
        if (Math.abs(cx) <= outerHW) {
          // 側面側の細目スリット（三面の意匠を兜側面に彫刻）
          if (y === 47 && Math.abs(cx) >= 19 && Math.abs(cx) <= 23) {
            return { type: 'GLOW', bright: false };
          }
          // 錣の段差影
          if (sy % 7 === 0) return { shade: 0.04 };
          if (y >= 66) return { type: 'GOLD', shade: 0.52 };
          return { shade: snapShade(0.54 - (Math.abs(cx) - 10) * 0.025) };
        }
      }

      return null;
    },
    {
      shades: p1Shades,
      altShades: p1Gold,
      glowCol: p1Glow,
      brightCol: p1Bright,
      noNoise: true,
    }
  );

  // 2. 逆三角形の重装胴鎧（134x104：広い胸郭から引き締まった腰帯へ鋭く絞る）
  const torso = PixelArt.buildPart(
    134,
    104,
    (x, y, w) => {
      const cx = x - w / 2;
      const t = clamp((y - 8) / 88, 0, 1);
      // 胸部は広く(54)、腹部・腰に向かって強く絞る(24)
      const halfW = y < 44 ? 53 - Math.max(0, y - 22) * 0.48 : 42.5 - ((y - 44) / 52) * 18.5;
      if (y >= 8 && y <= 96 && Math.abs(cx) <= halfW) {
        // 首元〜鎖骨の深いV字襟＆金縁
        const collarY = 12 + Math.max(0, 22 - Math.abs(cx)) * 0.45;
        if (y < collarY && Math.abs(cx) <= 18) return null;
        if (Math.abs(y - collarY) <= 2.2 && Math.abs(cx) <= 26) {
          return { type: 'GOLD', shade: 0.72 - Math.abs(cx) / 60 };
        }

        // 中央の鋭利な修羅宝玉スリット（縦長の菱形結晶）
        const gemDist = Math.abs(cx) * 1.45 + Math.abs(y - 36) * 0.72;
        if (gemDist < 9.5) return { type: 'GLOW', bright: gemDist < 4.5 };
        if (gemDist < 12.5) return { type: 'GOLD', shade: 0.78 };

        // 胸甲の左右立体プレート（中心の縦割り影と上部エッジハイライト）
        if (y >= 16 && y <= 54) {
          if (Math.abs(cx) <= 2.2 && y > 47) return { shade: 0.04 };
          if (y === 53 || y === 54) return { shade: 0.04 };
          const bevel = y < 23 ? 0.94 : 0.72 - Math.abs(cx) / 68 - (y - 16) / 70;
          return { shade: snapShade(bevel) };
        }

        // 腹部の段状板金（細く引き締まった蛇腹プレート）
        if (y > 54 && y <= 82) {
          const seg = (y - 54) % 9;
          if (seg === 0) return { shade: 0.04 };
          if (seg <= 2 && Math.abs(cx) < halfW - 4) return { shade: 0.94 };
          return { shade: snapShade(0.66 - Math.abs(cx) / 48) };
        }

        // 腰の戦帯（暗紅色の厚い帯＋中央小金具のみ、派手な黄帯にしない）
        if (y > 82 && y <= 96) {
          if (Math.abs(cx) <= 6 && y >= 85 && y <= 93) return { type: 'GOLD', shade: 0.76 };
          return { shade: snapShade(0.32 - Math.abs(cx) / 42) };
        }

        return { shade: snapShade(0.62 - t * 0.25) };
      }
      return null;
    },
    p1Opt()
  );

  // 3. 低空浮遊・修羅陣羽織＆裂け袴テール（116x64：脚を排し、地面から浮かぶ装甲草摺＋揺らぐ魔気裾）
  const hoverSkirt = PixelArt.buildPart(
    116,
    64,
    (x, y, w) => {
      const cx = x - w / 2;
      // 帯下部ベース
      if (y >= 3 && y <= 13 && Math.abs(cx) <= 27 + (y - 3) * 0.45) {
        if (Math.abs(cx) <= 6 && y <= 11) return { type: 'GOLD', shade: 0.8 };
        return { shade: snapShade(0.45 - Math.abs(cx) / 48) };
      }
      // 上段の武者草摺（y = 12..30）
      if (y > 12 && y <= 31) {
        const inCenter = Math.abs(cx) <= 8 - (y - 12) * 0.1;
        const inSide = Math.abs(cx) >= 10 && Math.abs(cx) <= 33 + (y - 12) * 0.52;
        if (inCenter || inSide) {
          const band = (y - 12) % 7;
          if (band === 0) return { shade: 0.04 };
          if (y >= 29) return { type: 'GOLD', shade: 0.72 };
          return { shade: snapShade(0.7 - Math.abs(cx) / 62) };
        }
      }
      // 下段の浮遊する裂け魔袴テール（y = 30..60：5本の尖った暗紅・黒鉄の尾が中空へ消える）
      if (y > 30 && y <= 60) {
        const ty = y - 30; // 0..30
        const drift = Math.pow(ty / 30, 1.35) * 8; // 後方(+x)へ軽くたなびく
        const rx = cx - drift;
        const tails = [-30, -14, 0, 14, 30];
        for (let i = 0; i < tails.length; i++) {
          const len = i === 2 ? 29 : i === 1 || i === 3 ? 25 : 21;
          if (ty > len) continue;
          const tailW = Math.max(1.2, (i === 2 ? 7.5 : 8.5) * (1 - ty / (len + 2)));
          if (Math.abs(rx - tails[i]) <= tailW) {
            if (ty >= len - 4) return { type: 'GLOW', bright: false, alpha: 215 };
            if (Math.abs(rx - tails[i]) < tailW * 0.45) return { shade: snapShade(0.35 - ty / 45) };
            return { shade: 0.04 };
          }
        }
      }
      return null;
    },
    p1Opt()
  );

  // 5. 段状大袖・鬼角肩当て（54x52：侍大鎧の威厳ある多段大袖）
  const pauldron = PixelArt.buildPart(
    54,
    52,
    (x, y, w) => {
      const cx = x - w / 2;
      // 肩上の鋭い鬼棘
      if (y >= 3 && y <= 18 && x >= 13 && x <= 27 && y >= 18 - (x - 13) * 1.15) {
        return x < 19 ? { type: 'GOLD', shade: 0.92 } : { shade: 0.66 };
      }
      // 4段重ねの大袖板金
      if (y >= 15 && y <= 46) {
        const hw = 23 - Math.max(0, y - 26) * 0.36;
        if (Math.abs(cx) <= hw) {
          const plate = (y - 15) % 8;
          if (plate === 0) return { shade: 0.04 };
          if (plate <= 2) return { shade: 0.94 };
          if (y >= 43) return { type: 'GOLD', shade: 0.68 };
          return { shade: snapShade(0.74 - Math.abs(cx) / 34) };
        }
      }
      return null;
    },
    p1Opt()
  );

  const midCap = PixelArt.buildPart(
    28,
    24,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 3 && y <= 20 && Math.abs(cx) <= 11 - Math.abs(y - 11) * 0.35) {
        if (y <= 6) return { shade: 0.94 };
        if (y >= 18) return { type: 'GOLD', shade: 0.62 };
        return { shade: snapShade(0.72 - Math.abs(cx) / 18) };
      }
      return null;
    },
    p1Opt()
  );

  // 6. 重厚な腕装甲（28x48 / 26x48 / 22x22：棒切れ感を排した立体篭手）
  const upperArm = PixelArt.buildPart(
    28,
    48,
    (x, y, w) => {
      const cx = x - w / 2;
      const hw = y < 16 ? 8.8 : 7.4 - (y - 16) * 0.05;
      if (y >= 4 && y <= 44 && Math.abs(cx) <= hw) {
        if (cx <= -hw + 2.5) return { shade: 0.94 };
        if (y >= 38 && y <= 40) return { shade: 0.04 };
        return { shade: snapShade(0.68 - Math.max(0, cx) / 12 - y / 110) };
      }
      return null;
    },
    p1Opt()
  );

  const foreArm = PixelArt.buildPart(
    26,
    48,
    (x, y, w) => {
      const cx = x - w / 2;
      const hw = y < 14 ? 8.0 : 6.8 - Math.max(0, y - 22) * 0.08;
      if (y >= 3 && y <= 44 && Math.abs(cx) <= hw) {
        if (cx <= -hw + 2.4) return { shade: 0.95 }; // 外側稜線ハイライト
        if (y === 12 || y === 36) return { type: 'GOLD', shade: 0.68 };
        return { shade: snapShade(0.74 - Math.max(0, cx) / 12 - y / 100) };
      }
      return null;
    },
    p1Opt()
  );

  const gauntlet = PixelArt.buildPart(
    22,
    22,
    (x, y, w, h) => {
      const dx = x - w / 2;
      const dy = y - h / 2;
      if (Math.abs(dx) <= 7.2 && Math.abs(dy) <= 7.2) {
        if (dy <= -4.5) return { shade: 0.95 };
        if (Math.abs(dy) <= 1.2) return { type: 'GOLD', shade: 0.68 };
        return { shade: snapShade(0.72 - Math.abs(dx) / 14 - Math.abs(dy) / 18) };
      }
      return null;
    },
    p1Opt()
  );

  // 7. 圧倒的な迫力の大太刀・魔剣群（巨大化＋広刃＋輝く切先）
  const greatBlade = PixelArt.buildPart(
    36,
    148,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 3 && y <= 20 && Math.abs(cx) <= 2.6) return { shade: 0.34 };
      if (y > 20 && y <= 27 && Math.abs(cx) <= 11.5) return { type: 'GOLD', shade: 0.88 };
      if (y > 27 && y <= 144) {
        const curve = y > 48 ? Math.pow((y - 48) / 92, 1.55) * 6.8 : 0;
        const bx = cx - curve;
        const flare = y > 96 && y <= 122 ? 1.4 : 0;
        const hw = y > 120 ? Math.max(1.0, 7.6 - (y - 120) * 0.28) : 7.0 + flare;
        if (Math.abs(bx) <= hw) {
          if (bx > hw - 2.3) return { type: 'GLOW', bright: y > 106 };
          if (bx < -hw + 2.0) return { shade: 0.04 };
          if (Math.abs(bx) <= 1.2 && y < 118) return { shade: 0.96 };
          return { shade: snapShade(0.72 - Math.abs(bx) / 13) };
        }
      }
      return null;
    },
    p1Opt()
  );

  const curvedBlade = PixelArt.buildPart(
    32,
    124,
    (x, y, w) => {
      const cx = x - w / 2;
      const bend = y > 24 ? Math.pow((y - 24) / 92, 1.5) * 7.2 : 0;
      const bx = cx - bend;
      if (y >= 4 && y <= 18 && Math.abs(cx) <= 2.4) return { shade: 0.34 };
      if (y > 18 && y <= 24 && Math.abs(cx) <= 9.5) return { type: 'GOLD', shade: 0.86 };
      if (y > 24 && y <= 120) {
        const hw = y > 100 ? Math.max(1.0, 6.2 - (y - 100) * 0.27) : 5.8;
        if (Math.abs(bx) <= hw) {
          if (bx > hw - 2.0) return { type: 'GLOW', bright: y > 88 };
          if (bx < -hw + 1.6) return { shade: 0.04 };
          return { shade: snapShade(0.74 - Math.abs(bx) / 10) };
        }
      }
      return null;
    },
    p1Opt()
  );

  const vajraBlade = PixelArt.buildPart(
    28,
    96,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 4 && y <= 17 && Math.abs(cx) <= 2.1) return { shade: 0.34 };
      if (y > 17 && y <= 23 && Math.abs(cx) <= 7.8) return { type: 'GOLD', shade: 0.86 };
      if (y > 23 && y <= 92) {
        const sori = y > 34 ? Math.pow((y - 34) / 58, 1.55) * 5.2 : 0;
        const bx = cx - sori;
        const hw = y > 74 ? Math.max(0.9, 4.6 - (y - 74) * 0.2) : 4.6;
        if (Math.abs(bx) <= hw) {
          if (bx > hw - 1.6) return { type: 'GLOW', bright: y > 70 };
          if (bx < -hw + 1.4) return { shade: 0.04 };
          return { shade: snapShade(0.74 - Math.abs(bx) / 9) };
        }
      }
      return null;
    },
    p1Opt()
  );

  // 8. 威圧感抜群の修羅大光背（156x156：シャープな12本の炎剣棘＋太い金銅主輪＋6宝珠＋紅蓮内輪）
  const halo = PixelArt.buildPart(
    156,
    156,
    (x, y, w, h) => {
      const dx = x - w / 2;
      const dy = y - h / 2;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      // 12本の鋭利な炎剣棘（r: 58..76：隙間をしっかり残した細い刃棘）
      const sector12 = Math.abs(((ang + Math.PI) % (Math.PI / 6)) - Math.PI / 12);
      const spikeHalfW = Math.max(0.014, (76 - r) * 0.0038);
      if (r >= 58 && r <= 76 && sector12 < spikeHalfW) {
        if (r >= 68) return { type: 'GLOW', bright: r > 72, alpha: 240 };
        if (sector12 > spikeHalfW * 0.62) return { shade: 0.04, alpha: 235 };
        return { type: 'GOLD', shade: snapShade(0.84 - (r - 58) / 28), alpha: 238 };
      }
      // 主輪（r: 49..58：金銅の重厚リング＋黒縁でくっきり分離＋60度ごとの紅蓮宝珠）
      if (r >= 49 && r <= 58) {
        const sector6 = Math.abs(((ang + Math.PI) % (Math.PI / 3)) - Math.PI / 6);
        if (sector6 < 0.065 && Math.abs(r - 53.5) <= 2.8) {
          return { type: 'GLOW', bright: Math.abs(r - 53.5) <= 1.2 && sector6 < 0.032, alpha: 255 };
        }
        if (r >= 56.8 || r <= 50.2) return { shade: 0.04, alpha: 235 };
        if (r >= 54.8) return { type: 'GOLD', shade: 0.86, alpha: 242 };
        return { type: 'GOLD', shade: 0.52, alpha: 236 };
      }
      // 内側の発光紅蓮リング（r: 39..42）
      if (r >= 39 && r <= 42) {
        return { type: 'GLOW', bright: r >= 40 && r <= 41, alpha: 205 };
      }
      return null;
    },
    {
      shades: p1Shades,
      altShades: p1Gold,
      glowCol: p1Glow,
      brightCol: p1Bright,
      noOutline: true,
      noNoise: true,
    }
  );

  // アシュラアームド用・召喚巨腕＋大剣
  const giantArm = PixelArt.buildPart(
    46,
    146,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 6 && y <= 46 && Math.abs(cx) <= 13) {
        if (y >= 36) return { type: 'GOLD', shade: 0.92 };
        return { shade: 0.82 - Math.abs(cx) / 18 };
      }
      if (y > 46 && y <= 54 && Math.abs(cx) <= 16) return { type: 'GOLD', shade: 0.96 };
      if (y > 54 && y <= 140) {
        const hw = y > 118 ? Math.max(1, 9.5 - (y - 118) * 0.42) : 9.5;
        if (Math.abs(cx) <= hw) {
          if (Math.abs(cx) <= 2) return { type: 'GLOW', bright: true };
          return { shade: 0.9 - Math.abs(cx) / 14 };
        }
      }
      return null;
    },
    p1Opt()
  );

  // 召喚魔刀（ボス日本刀と同シルエット・3周り巨大化 52x210・紫半透明 / パリィ反射シアン半透明）
  const buildSummonedKatana = (
    shades: number[][],
    guardShades: number[][],
    glowRgb: [number, number, number],
    brightRgb: [number, number, number]
  ) =>
    PixelArt.buildPart(
      52,
      210,
      (x, y, w) => {
        const cx = x - w / 2;
        const sy = y / 1.42;
        const scx = cx / 1.42;
        if (sy >= 3 && sy <= 20 && Math.abs(scx) <= 2.6) return { shade: 0.36, alpha: 185 };
        if (sy > 20 && sy <= 27 && Math.abs(scx) <= 11.5) return { type: 'GOLD', shade: 0.88, alpha: 200 };
        if (sy > 27 && sy <= 145) {
          const curve = sy > 48 ? Math.pow((sy - 48) / 92, 1.55) * 6.8 : 0;
          const bx = scx - curve;
          const flare = sy > 96 && sy <= 122 ? 1.4 : 0;
          const hw = sy > 120 ? Math.max(0.8, 7.6 - (sy - 120) * 0.28) : 7.0 + flare;
          if (Math.abs(bx) <= hw) {
            if (bx > hw - 2.3) return { type: 'GLOW', bright: sy > 104, alpha: 225 };
            if (bx < -hw + 1.9) return { shade: 0.08, alpha: 170 };
            if (Math.abs(bx) <= 1.1 && sy < 118) return { shade: 0.96, alpha: 195 };
            return { shade: snapShade(0.72 - Math.abs(bx) / 13), alpha: 165 };
          }
        }
        return null;
      },
      {
        shades,
        altShades: guardShades,
        glowCol: glowRgb,
        brightCol: brightRgb,
        noOutline: true,
        noNoise: true,
      }
    );

  const summonedBlade = buildSummonedKatana(
    [
      [64, 20, 118],
      [104, 34, 174],
      [150, 68, 224],
      [204, 134, 255],
    ],
    [
      [96, 42, 148],
      [136, 76, 198],
      [182, 126, 236],
      [226, 192, 255],
    ],
    [224, 102, 255],
    [252, 224, 255]
  );
  const summonedBladeCyan = buildSummonedKatana(
    [
      [18, 74, 124],
      [34, 124, 184],
      [74, 184, 236],
      [168, 238, 255],
    ],
    [
      [34, 96, 146],
      [64, 152, 204],
      [118, 206, 246],
      [212, 250, 255],
    ],
    [76, 236, 255],
    [242, 255, 255]
  );

  p1Spr = {
    head,
    torso,
    hoverSkirt,
    pauldron,
    midCap,
    upperArm,
    foreArm,
    gauntlet,
    greatBlade,
    curvedBlade,
    vajraBlade,
    summonedBlade,
    summonedBladeCyan,
    halo,
    giantArm,
  };

  // =========================================================================
  // PHASE 2: 約122px 純漆黒の修羅武神「真・修羅アスラ」（100%ドット統一・逆光リムライト造形）
  // =========================================================================
  const p2Shades = [
    [7, 7, 12],       // 0.00: 深淵黒影
    [17, 16, 27],     // 0.25: 漆黒甲冑本体
    [35, 34, 54],     // 0.50: 黒鉄の面造形
    [82, 88, 122],    // 0.75: 冷たい鋼エッジ
    [172, 184, 222],  // 1.00: 月光の白銀リム
  ];
  const p2Gold = [
    [82, 54, 20],
    [130, 88, 34],
    [186, 134, 54],
    [238, 194, 96],
  ];
  const p2Glow = [255, 36, 92];
  const p2Bright = [255, 218, 232];
  const p2Opt = () => ({
    shades: p2Shades,
    altShades: p2Gold,
    glowCol: p2Glow,
    brightCol: p2Bright,
    outlineCol: [2, 2, 5],
    noNoise: true,
    noDither: true,
  });

  // 1. 引き締まった小顔・横斜め(3/4)向き漆黒鬼兜（56x46, pivot: (26, 39)）：頭身を約7.5〜8頭身に補正
  const p2Head = PixelArt.buildPart(
    56,
    46,
    (x, y) => {
      // ピボット (26, 39)、+x方向（プレイヤー側）を3/4斜め向きに睨む
      // 前側(+x)から斜め後ろ(-x)へ流れる細身の鍬形双角（頭部が膨張して見えないシャープな輪郭）
      if (y >= 4 && y <= 24) {
        const t = clamp((24 - y) / 20, 0, 1);
        // 後ろ側大角: (22, 24) -> 外後(10, 14) -> 鋭先(15, 4)
        const rearX = t < 0.48 ? 22 - Math.sin((t / 0.48) * (Math.PI / 2)) * 11.5 : 10.5 + Math.pow((t - 0.48) / 0.52, 1.15) * 4.8;
        const rearHW = t < 0.35 ? 1.65 : Math.max(0.6, 1.65 - (t - 0.35) * 1.55);
        if (Math.abs(x - rearX) <= rearHW) {
          if (t > 0.52 && x <= rearX - rearHW + 1.0) return { type: 'GOLD', shade: 0.92 };
          if (x <= rearX - rearHW + 0.9 && t > 0.15) return { shade: 1.0 };
          return { shade: t < 0.4 ? 0.5 : 0.25 };
        }
        // 前側大角: (28, 24) -> 外前(36, 14) -> 鋭先(31, 5)
        if (y >= 5) {
          const tf = clamp((24 - y) / 19, 0, 1);
          const frontX = tf < 0.48 ? 28 + Math.sin((tf / 0.48) * (Math.PI / 2)) * 8.2 : 36.2 - Math.pow((tf - 0.48) / 0.52, 1.15) * 5.0;
          const frontHW = tf < 0.35 ? 1.5 : Math.max(0.55, 1.5 - (tf - 0.35) * 1.45);
          if (Math.abs(x - frontX) <= frontHW) {
            if (tf > 0.52 && x >= frontX + frontHW - 1.0) return { type: 'GOLD', shade: 0.92 };
            if (x >= frontX + frontHW - 0.9 && tf > 0.15) return { shade: 1.0 };
            return { shade: tf < 0.4 ? 0.5 : 0.25 };
          }
        }
        // 眉間の中央小剣角（第1形態寄せの古金前立剣）
        if (y >= 14 && y <= 24) {
          const mt = (24 - y) / 10;
          const mx = 28.5 + mt * 1.2;
          if (Math.abs(x - mx) <= Math.max(0.6, 1.25 - mt * 0.6)) {
            return { type: 'GOLD', shade: mt > 0.45 ? 0.95 : 0.72 };
          }
        }
      }

      // コンパクトな兜鉢（y = 21..29、眉庇に第1形態寄せの金縁）
      if (y >= 21 && y <= 29) {
        const dt = (y - 21) / 8;
        const leftB = 22.0 - Math.sin(dt * (Math.PI / 2)) * 4.5;
        const rightB = 27.5 + Math.sin(dt * (Math.PI / 2)) * 4.2;
        if (x >= leftB && x <= rightB) {
          if (y === 29 && x >= 21) return { type: 'GOLD', shade: 0.78 }; // 眉庇の金縁
          if (y === 21 || x <= leftB + 1.1 || x >= rightB - 1.1) return { shade: 0.75 };
          return { shade: x > 25 ? 0.5 : 0.25 };
        }
      }

      // 3/4斜め向きの精悍な顔・面頬とプレイヤーを射抜く真紅の眼光（y = 28..37、幅約10px）
      if (y >= 28 && y <= 37) {
        const ft = clamp((y - 28) / 9, 0, 1);
        const fLeft = 20.5 + Math.pow(ft, 1.2) * 3.8;
        const fRight = y <= 32 ? 30.8 : 30.8 - (y - 32) * 0.48;
        if (x >= fLeft && x <= fRight) {
          // 手前側の鋭い真紅の眼（斜め下前方へ吊り上がる）
          const eyeY = 31.1 + Math.max(0, x - 25.0) * 0.28;
          const inNearEye = x >= 25.0 && x <= 28.2 && Math.abs(y - eyeY) <= 0.8;
          // 奥側の切れ長眼光スリット（輪郭際）
          const inFarEye = x >= 29.6 && x <= 30.6 && Math.abs(y - 31.3) <= 0.7;
          if (inNearEye || inFarEye) {
            const brightCore = (inNearEye && x >= 26.8 && x <= 27.9) || (inFarEye && x >= 29.8);
            return { type: 'GLOW', bright: brightCore };
          }
          if (y <= 32) return { shade: 0.0 };
          if (y >= 36) return { type: 'GOLD', shade: 0.68 }; // 面頬顎の金縁
          if (x >= fRight - 1.1) return { shade: 0.75 };
          return { shade: y === 33 ? 0.5 : 0.25 };
        }
      }

      // 後ろ(-x)方向へ流麗に流れる3段の錣（下端に第1形態寄せの金縁）
      if (y >= 27 && y <= 39) {
        const dy = y - 27;
        const sLeft = 17.5 - dy * 0.48;
        const sRight = 23.0 - dy * 0.12;
        if (x >= sLeft && x <= sRight) {
          if (y >= 38) return { type: 'GOLD', shade: 0.66 };
          if (dy % 4 === 3) return { shade: 0.0 };
          if (dy % 4 === 0 || x <= sLeft + 1.1) return { shade: 0.75 };
          return { shade: x < sLeft + 2.8 ? 0.5 : 0.25 };
        }
      }

      // 引き締まった首元（y = 37..42）
      if (y >= 37 && y <= 42 && x >= 22.5 && x <= 28.5) {
        return { shade: x > 26.5 ? 0.5 : 0.25 };
      }
      return null;
    },
    p2Opt()
  );

  // 2. 3/4斜め向き逆三角形・短胴細腰漆黒胴鎧（44x31, pivot: (22, 28)）
  const p2Torso = PixelArt.buildPart(
    44,
    31,
    (x, y, w) => {
      const cx = x - w / 2;

      // 引き締まった立ち襟（y = 2..5）
      if (y >= 2 && y <= 5 && cx >= -4.8 && cx <= 5.8) {
        if (cx >= 4.2 || cx <= -3.8 || y === 2) return { shade: 0.75 };
        return { shade: 0.25 };
      }

      // 逆三角形胸郭(-13.5..+12.5) → どっしりした腰回り(-6.8..+6.3) → 帯（y = 5..29）
      if (y >= 5 && y <= 29) {
        const leftE =
          y <= 14 ? -13.5 + (y - 5) * 0.38 : y <= 23 ? -10.08 + (y - 14) * 0.36 : -6.84 - (y - 23) * 0.32;
        const rightE =
          y <= 14 ? 12.5 - (y - 5) * 0.34 : y <= 23 ? 9.44 - (y - 14) * 0.35 : 6.29 + (y - 23) * 0.35;
        if (cx >= leftE && cx <= rightE) {
          // 第1形態寄せのV字鎖骨金縁
          const vCollarY = 5.4 + Math.max(0, 5.5 - Math.abs(cx - 2.2)) * 0.38;
          if (y >= 5 && y <= 9 && Math.abs(cx - 2.2) <= 7.2 && Math.abs(y - vCollarY) <= 0.9) {
            return { type: 'GOLD', shade: 0.8 };
          }
          // 中央の菱形修羅宝玉スリット（第1形態の胸宝玉の直系）
          const gemDist = Math.abs(cx - 2.8) * 1.45 + Math.abs(y - 11.0) * 0.85;
          if (gemDist < 2.2) return { type: 'GLOW', bright: gemDist < 1.1 };
          if (gemDist < 3.3) return { type: 'GOLD', shade: 0.82 };

          // 胸甲（中央線を+x寄り cx=+2.8 に配置）
          if (y <= 15) {
            if (y === 15 || (Math.abs(cx - 2.8) <= 0.65 && y >= 7)) return { shade: 0.0 };
            if (cx >= rightE - 1.2 || cx <= leftE + 1.1) return { shade: 0.75 };
            if (y <= 12 && cx >= -7.5 && cx <= 8.5 && Math.abs(cx - 2.8) > 1.4) return { shade: 0.5 };
            return { shade: 0.25 };
          }
          // 第1形態風の段状腹甲蛇腹プレート
          if (y <= 23) {
            const seg = (y - 15) % 4;
            if (seg === 0) return { shade: 0.0 };
            if (seg === 1 || cx >= rightE - 1.0) return { shade: 0.75 };
            return { shade: cx > 0 ? 0.5 : 0.25 };
          }
          // 帯＆3/4位置の古金帯留め
          if (y >= 24 && y <= 29) {
            const buckleD = Math.hypot(cx - 2.5, y - 26.5);
            if (buckleD >= 1.4 && buckleD <= 2.9) return { type: 'GOLD', shade: 0.92 };
            if (buckleD < 1.4) return { shade: 0.0 };
            if (y === 24 || y === 28) return { shade: 0.75 };
            return { shade: 0.25 };
          }
        }
      }
      return null;
    },
    p2Opt()
  );

  // 3. 3本目・4本目の腕（主肩の下・脇腹から生えて胸前で力強く組む腕：36x18, pivot: (18, 17)）
  const p2FoldedArms = PixelArt.buildPart(
    36,
    18,
    (x, y) => {
      const cx = x - 18;

      // 3・4本目の付け根（主腕より一段下の肋骨脇・小肩当てキャップ）
      for (const [capX, capY, sign] of [
        [-10.5, 2.8, -1],
        [9.8, 2.8, 1],
      ] as const) {
        const dx = (cx - capX) * sign;
        const dy = y - capY;
        if (dx >= -2.2 && dx <= 2.8 && dy >= -2.2 && dy <= 2.4 && Math.hypot(dx * 0.85, dy) <= 2.8) {
          if (dy <= -1.2 || dx >= 1.7) return { shade: 0.75 };
          if (dy >= 1.5) return { shade: 0.0 };
          return { shade: 0.5 };
        }
      }

      // 3・4本目の上腕（付け根から脇下へ降りて肘へ繋がる）
      for (const [bx1, by1, bx2, by2, rad] of [
        [-10.4, 3.2, -11.6, 10.6, 3.1],
        [9.6, 3.2, 10.8, 10.0, 2.9],
      ]) {
        const vx = bx2 - bx1;
        const vy = by2 - by1;
        const t = clamp(((cx - bx1) * vx + (y - by1) * vy) / (vx * vx + vy * vy), 0, 1);
        const px = bx1 + vx * t;
        const py = by1 + vy * t;
        const d = Math.hypot(cx - px, y - py);
        if (d <= rad) {
          if (bx1 < 0 ? cx <= px - rad + 1.0 : cx >= px + rad - 1.0) return { shade: 0.75 };
          return { shade: d <= 1.6 ? 0.5 : 0.25 };
        }
      }

      // 4本目・奥側前腕（右肘→左腕裏へ差し込む籠手）
      {
        const ax1 = 10.8;
        const ay1 = 10.0;
        const ax2 = -6.2;
        const ay2 = 10.6;
        const vx = ax2 - ax1;
        const vy = ay2 - ay1;
        const t = clamp(((cx - ax1) * vx + (y - ay1) * vy) / (vx * vx + vy * vy), 0, 1);
        const px = ax1 + vx * t;
        const py = ay1 + vy * t;
        const rad = 3.0 - t * 0.45;
        const d = Math.hypot(cx - px, y - py);
        if (d <= rad) {
          if (y <= py - rad + 0.95) return { shade: 0.75 };
          if (t > 0.72 && t < 0.86) return { type: 'GOLD', shade: 0.85 };
          return { shade: y < py + 0.5 ? 0.5 : 0.25 };
        }
      }

      // 3本目・手前前腕（左肘→右腕前に重ねる重厚な籠手＋握り手）
      {
        const ax1 = -11.6;
        const ay1 = 10.6;
        const ax2 = 9.0;
        const ay2 = 6.6;
        const vx = ax2 - ax1;
        const vy = ay2 - ay1;
        const t = clamp(((cx - ax1) * vx + (y - ay1) * vy) / (vx * vx + vy * vy), 0, 1);
        const px = ax1 + vx * t;
        const py = ay1 + vy * t;
        const rad = 3.35 - t * 0.45;
        const d = Math.hypot(cx - px, y - py);
        if (d <= rad) {
          if (y >= py + rad - 0.95) return { shade: 0.0 };
          if (y <= py - rad + 1.1) return { shade: 1.0 };
          if (t > 0.72 && t < 0.86) return { type: 'GOLD', shade: 0.92 };
          return { shade: y < py ? 0.5 : 0.25 };
        }
      }
      return null;
    },
    p2Opt()
  );

  // 4. 鋭く反り上がる洗練翼状肩当て（30x22, pivot: (22, 15)）
  const p2Pauldron = PixelArt.buildPart(
    30,
    22,
    (x, y) => {
      const dx = x - 22;
      const dy = y - 15;

      if (dx >= -20 && dx <= 4) {
        const t = clamp((-dx + 4) / 24, 0, 1);
        const topEdge = -2.5 - Math.pow(t, 1.25) * 10.0;
        const botEdge = 4.0 - Math.pow(t, 0.94) * 13.0;
        if (dy >= topEdge && dy <= botEdge) {
          if (dy <= topEdge + 1.1) return { shade: 1.0 };
          if (dy >= botEdge - 1.0 && t < 0.85) return { shade: 0.0 };
          if (Math.abs(dy - (topEdge + 3.4)) <= 0.7 && t < 0.8) return { shade: 0.75 };
          return { shade: t < 0.55 ? 0.5 : 0.25 };
        }
      }
      if (dx >= -14 && dx <= 3) {
        const t = clamp((-dx + 3) / 17, 0, 1);
        const top2 = 2.0 - t * 5.0;
        const bot2 = 6.2 - t * 6.2;
        if (dy >= top2 && dy <= bot2) {
          if (dy >= bot2 - 0.9) return { shade: 0.75 };
          return { shade: 0.25 };
        }
      }
      return null;
    },
    p2Opt()
  );

  // 5. 3/4斜め武人構え（低重心・広足立ちの多段草摺＆破れ黒袴＋具足）
  const buildP2Legs = (pose: 'stand' | 'walkA' | 'walkB' | 'crouch' | 'leap' | 'kneel'): HTMLCanvasElement => {
    const w = pose === 'crouch' ? 88 : pose === 'kneel' ? 80 : pose === 'leap' ? 80 : 86;
    const h = pose === 'crouch' ? 55 : pose === 'kneel' ? 44 : pose === 'leap' ? 59 : 64;
    return PixelArt.buildPart(
      w,
      h,
      (x, y, pw) => {
        const cx = x - pw / 2;

        if (pose === 'kneel') {
          if (y >= 2 && y <= 30) {
            const leftE = -9.5 - (y - 2) * 0.95;
            const rightE = 9.0 + (y - 2) * 0.68;
            const hemCut = 30 - Math.abs(Math.sin(cx * 0.52) * 3.8);
            if (cx >= leftE && cx <= rightE && y <= hemCut) {
              if (cx <= leftE + 7.5 || cx >= rightE - 6.0) {
                if (y >= 25 && y <= 27) return { type: 'GOLD', shade: 0.78 };
                if (y % 6 === 5) return { shade: 0.0 };
                if (y % 6 === 0 || cx >= rightE - 1.2) return { shade: 0.75 };
                return { shade: 0.5 };
              }
              return { shade: Math.sin(cx * 0.8) > 0.65 ? 0.5 : 0.25 };
            }
          }
          if (y >= 20 && y <= 41) {
            if (Math.abs(cx - 12) <= (y > 35 ? 5.4 : 3.8)) return { shade: cx > 13 ? 0.75 : 0.5 };
            if (Math.abs(cx + 12) <= (y > 34 ? 5.2 : 3.8)) return { shade: cx < -13 ? 0.75 : 0.25 };
          }
          return null;
        }

        const isCrouch = pose === 'crouch';
        const isLeap = pose === 'leap';
        const isWalkA = pose === 'walkA';
        const isWalkB = pose === 'walkB';
        const maxY = isCrouch ? 52 : isLeap ? 56 : 61;
        const skirtBot = isCrouch ? 44 : isLeap ? 45 : 51;

        // 3/4踏み込み構えの黒具足・ブーツ（歩行時は前足と後足が交互に踏み出す）
        let onFoot = false;
        let footShade = 0.25;
        if (y >= 20 && y <= maxY) {
          const lt = clamp((y - 20) / Math.max(1, maxY - 20), 0, 1);
          const legBack = isCrouch
            ? -10.5 - lt * 15.5
            : isLeap
              ? -9.5 - lt * 8.5
              : isWalkA
                ? -10.0 - lt * 16.5
                : isWalkB
                  ? -4.0 + lt * 14.5
                  : -9.0 - lt * 13.5;
          const legFront = isCrouch
            ? 8.0 + lt * 13.5
            : isLeap
              ? 8.0 + Math.sin(lt * Math.PI) * 5.0
              : isWalkA
                ? 8.5 + lt * 16.0
                : isWalkB
                  ? 4.0 - lt * 14.5
                  : 7.0 + lt * 12.5;
          const backMaxY = isWalkB ? maxY - 3 : maxY;
          const frontMaxY = isWalkA ? maxY - 2 : maxY;
          const lwB = y >= backMaxY - 4 ? 5.4 : 4.0;
          const lwF = y >= frontMaxY - 4 ? 5.8 : 4.2;
          const inBack = cx >= legBack - lwB && cx <= legBack + lwB && y <= backMaxY && (!isLeap || y <= maxY - 1);
          const inFront =
            cx >= legFront - lwF + (y >= frontMaxY - 4 ? 1.0 : 0) &&
            cx <= legFront + lwF + (y >= frontMaxY - 4 ? 2.4 : 0) &&
            y <= frontMaxY &&
            (!isLeap || y <= maxY - 4);
          if (inBack || inFront) {
            onFoot = true;
            const dFromCenter = Math.abs(cx - (inFront ? legFront : legBack));
            if (y >= (inFront ? frontMaxY : backMaxY) - 3) {
              footShade = inFront && cx > legFront + 2 ? 0.75 : dFromCenter < 2.2 ? 0.5 : 0.25;
            } else {
              footShade = inFront ? (cx > legFront + 1.5 ? 0.75 : 0.5) : cx < legBack - 1.5 ? 0.75 : 0.25;
            }
          }
        }

        // 腰帯からどっしりAラインに広がる多段草摺（第1形態寄せの金縁付き）＆破れ黒袴
        const skirtSway = isWalkA ? -2.2 : isWalkB ? 2.2 : 0;
        if (y >= 2 && y <= skirtBot) {
          const st = (y - 2) / Math.max(1, skirtBot - 2);
          const leftE = (isCrouch ? -10.5 : -8.8) - Math.pow(st, 0.94) * (isCrouch ? 28.5 : 26.5) + skirtSway * st;
          const rightE = (isCrouch ? 9.0 : 7.8) + Math.pow(st, 0.9) * (isCrouch ? 21.0 : 18.5) + skirtSway * st;
          const ragRip =
            st > 0.72
              ? Math.sin(cx * 0.65) * 3.0 +
                Math.cos(cx * 1.35) * 2.4 +
                (Math.abs(cx - 2.5) < 5.4 ? 7.2 : 0)
              : 0;
          const maxSkirtY = skirtBot - Math.max(0, ragRip);
          if (cx >= leftE && cx <= rightE && y <= maxSkirtY) {
            if ((cx <= leftE + 8.5 || cx >= rightE - 7.0) && st < 0.76) {
              if (st >= 0.71) return { type: 'GOLD', shade: 0.76 }; // 草摺下端の古金縁
              const plateY = y - 2;
              if (plateY % 7 === 6) return { shade: 0.0 };
              if (plateY % 7 === 0 || cx >= rightE - 1.2 || cx <= leftE + 1.2) return { shade: 0.75 };
              return { shade: cx >= rightE - 4.2 || cx <= leftE + 4.8 ? 0.5 : 0.25 };
            }
            if (st >= 0.45 && st <= 0.74 && (Math.abs(cx - (leftE + 10.0)) <= 1.1 || Math.abs(cx - (rightE - 8.5)) <= 1.1)) {
              return { shade: st > 0.66 ? 0.75 : 0.5 };
            }
            const pleat = Math.sin((cx - 2 - skirtSway * 0.4) * 0.78);
            if (pleat < -0.58) return { shade: 0.0 };
            if (pleat > 0.68) return { shade: 0.5 };
            if (y >= maxSkirtY - 1.1) {
              return st > 0.86 ? { type: 'GLOW', bright: false, alpha: 185 } : { shade: 0.75 };
            }
            return { shade: 0.25 };
          }
        }

        return onFoot ? { shade: footShade } : null;
      },
      p2Opt()
    );
  };

  // 6. 剛健・重厚な武神上腕（筋肉＋肘環）＆籠手前腕（厚い甲冑プレート）＆大鉤爪・大拳
  const p2UpperArm = PixelArt.buildPart(
    22,
    14,
    (x, y, w, h) => {
      if (x < 2 || x > w - 3) return null;
      const t = (x - 2) / (w - 5);
      const cy = Math.floor(h / 2);
      // 根元(三角筋)〜中腹(上腕二頭筋)をしっかり太く造形し、肘関節で僅かに絞る
      const rad = 3.0 + Math.sin(Math.pow(t, 0.85) * Math.PI) * 1.3 - (t > 0.78 ? (t - 0.78) * 2.4 : 0);
      const dy = y - cy;
      if (Math.abs(dy) <= rad) {
        if (t >= 0.42 && t <= 0.52) return { shade: dy < 0 ? 0.75 : 0.0 }; // 腕帯の節
        if (dy <= -rad + 1.15) return { shade: 0.75 };
        if (dy >= rad - 1.0) return { shade: 0.0 };
        return { shade: dy < 0.2 ? 0.5 : 0.25 };
      }
      return null;
    },
    p2Opt()
  );

  const p2ForeArm = PixelArt.buildPart(
    22,
    15,
    (x, y, w, h) => {
      const cy = Math.floor(h / 2);
      // 肘を守る重厚な小鰭（ひじがね）突起
      if (x >= 1 && x <= 5 && y <= cy && y >= cy - 4.6 + (x - 1) * 0.4) {
        return { shade: y <= cy - 3.6 + (x - 1) * 0.4 ? 1.0 : 0.5 };
      }
      if (x < 2 || x > w - 3) return null;
      const t = (x - 2) / (w - 5);
      // 太く頼もしい籠手（肘側〜中腹が厚く、手首側へ武骨な袖口フレア）
      const cuffFlare = t >= 0.72 && t <= 0.88 ? 0.65 : 0;
      const rad = 3.55 - t * 1.1 + Math.sin(t * Math.PI) * 0.65 + cuffFlare;
      const dy = y - cy;
      if (Math.abs(dy) <= rad) {
        if ((t >= 0.16 && t <= 0.25) || (t >= 0.8 && t <= 0.9)) return { type: 'GOLD', shade: 0.86 }; // 第1形態寄せの二連古金腕輪
        if (Math.abs(t - 0.46) < 0.05) return { shade: 0.0 }; // 籠手甲の段差
        if (dy <= -rad + 1.15) return { shade: 1.0 };
        if (dy >= rad - 1.0) return { shade: 0.0 };
        return { shade: dy < 0.3 ? 0.5 : 0.25 };
      }
      return null;
    },
    p2Opt()
  );

  const p2ClawHand = PixelArt.buildPart(
    13,
    13,
    (x, y) => {
      const dx = x - 3;
      const dy = y - 6;
      if (dx >= -1 && dx <= 4.2 && Math.abs(dy) <= 2.9) {
        return { shade: dy < -0.9 ? 0.75 : 0.25 };
      }
      for (const ang of [-0.54, -0.16, 0.2, 0.56]) {
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const proj = (dx - 3.2) * ux + dy * uy;
        const perp = Math.abs((dx - 3.2) * -uy + dy * ux);
        if (proj >= 0 && proj <= 5.8 && perp <= Math.max(0.48, 0.9 - proj * 0.08)) {
          return { shade: proj > 3.3 ? 1.0 : 0.5 };
        }
      }
      return null;
    },
    p2Opt()
  );

  const p2FistHand = PixelArt.buildPart(
    11,
    11,
    (x, y) => {
      const dx = x - 5;
      const dy = y - 5;
      if (Math.hypot(dx, dy) <= 3.6) {
        if (dy < -1.1) return { shade: 0.75 };
        return { shade: dx > 0 ? 0.5 : 0.25 };
      }
      return null;
    },
    p2Opt()
  );

  // 拳腕用の無骨で重厚な鉄拳スプライト（14x13, pivot: (5, 6)）
  const p2HeavyFistHand = PixelArt.buildPart(
    14,
    13,
    (x, y) => {
      const dx = x - 5;
      const dy = y - 6;
      if (dx >= -2.5 && dx <= 5.2 && Math.abs(dy) <= 3.6) {
        const corner = Math.abs(dx - 1.5) > 2.8 && Math.abs(dy) > 2.4;
        if (corner) return null;
        if (dx >= 3.8 && Math.abs(dy) <= 2.6) return { shade: dy < 0 ? 1.0 : 0.75 }; // 拳頭ナックル鋼エッジ
        if (dy <= -2.4) return { shade: 0.75 };
        if (dy >= 2.3) return { shade: 0.0 };
        if (Math.abs(dy) <= 0.6 && dx >= 1.5) return { shade: 0.0 }; // 指節スリット
        return { shade: dx > 1 ? 0.5 : 0.25 };
      }
      return null;
    },
    p2Opt()
  );

  // 妖術上げ腕（ウデ5・6）用の開いた妖術掌スプライト（14x14, pivot: (3, 7)）
  const p2SorceryHand = PixelArt.buildPart(
    14,
    14,
    (x, y) => {
      const dx = x - 3;
      const dy = y - 7;
      // 引き締まった手首・掌
      if (dx >= -1 && dx <= 4.2 && Math.abs(dy) <= 2.3) {
        if (dx <= 0.6) return { shade: 0.75 }; // 手首縁取り
        if (dy <= -1.4) return { shade: 0.75 };
        if (dy >= 1.4) return { shade: 0.0 };
        return { shade: dx > 2 ? 0.5 : 0.25 };
      }
      // 妖術印を象るように開いた4指＋親指（物理装甲のシャープな指先）
      for (const [ang, len] of [
        [-0.58, 5.2],
        [-0.2, 6.2],
        [0.18, 6.0],
        [0.54, 5.0],
      ] as const) {
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const proj = (dx - 3.4) * ux + dy * uy;
        const perp = Math.abs((dx - 3.4) * -uy + dy * ux);
        if (proj >= 0 && proj <= len && perp <= Math.max(0.45, 0.85 - proj * 0.07)) {
          return { shade: proj > len * 0.55 ? 1.0 : dy < 0 ? 0.75 : 0.5 };
        }
      }
      return null;
    },
    p2Opt()
  );

  // 7. 第1形態直系・黒鋼＆紅蓮魔刃閃 日本刀（大太刀・太刀・脇差）
  const buildP2KatanaSpr = (len: number, hiltLen: number, h: number): HTMLCanvasElement => {
    const w = hiltLen + len + 10;
    const pivotY = Math.floor(h * 0.42);
    return PixelArt.buildPart(
      w,
      h,
      (x, y) => {
        const gripX = hiltLen + 2;
        // 漆黒の柄（tsuka）＋第1形態風の古金柄頭
        if (x >= 2 && x <= gripX) {
          if (x <= 4 && Math.abs(y - pivotY) <= 1.95) return { type: 'GOLD', shade: 0.86 };
          if (Math.abs(y - pivotY) <= 1.45) {
            return { shade: x % 3 === 0 ? 0.75 : 0.25 };
          }
          return null;
        }
        // 第1形態寄せの厚め古金鍔（tsuba）
        if (x >= gripX + 1 && x <= gripX + 3 && Math.abs(y - pivotY) <= 4.1) {
          return { type: 'GOLD', shade: x === gripX + 2 ? 0.94 : 0.72 };
        }
        // +y側へ反り、中央鎬と紅蓮刃閃が走る黒鉄魔日本刀
        const bx = x - (gripX + 3);
        if (bx >= 0 && bx <= len) {
          const t = bx / len;
          const curveY = pivotY + Math.pow(t, 1.55) * (len * 0.14);
          const baseW = len >= 44 ? 2.45 : len >= 36 ? 2.15 : 1.85;
          const width = t < 0.86 ? baseW : Math.max(0.75, baseW - ((t - 0.86) / 0.14) * (baseW - 0.75));
          const dy = y - curveY;
          if (dy >= -width * 0.82 && dy <= width * 1.15) {
            // 外側(+y)刃先＆切先を第1形態と同系の紅蓮発光刃に
            if (dy >= width * 0.28 || t > 0.87) {
              return { type: 'GLOW', bright: t > 0.62 };
            }
            // 中央鎬の白銀稜線
            if (Math.abs(dy + width * 0.08) <= 0.42 && t < 0.82) {
              return { shade: 1.0 };
            }
            // 背側（黒鋼）
            return { shade: dy < 0 ? 0.25 : 0.5 };
          }
        }
        return null;
      },
      {
        ...p2Opt(),
        glowCol: [255, 48, 108],
        brightCol: [255, 224, 236],
      }
    );
  };

  // 8. 豪華16条光芒・宝珠付き黄金月光大光背（132x132）＆ 背後の淡い月光霧オーラ（136x156）
  const p2Halo = PixelArt.buildPart(
    132,
    132,
    (x, y, w, h) => {
      const dx = x - w / 2;
      const dy = y - h / 2;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);

      // 8方位の宝珠（主輪 r=44.2 上に輝く真紅×白熱の光玉）
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const ox = Math.cos(a) * 44.2;
        const oy = Math.sin(a) * 44.2;
        const od = Math.hypot(dx - ox, dy - oy);
        if (od <= 2.35) {
          if (od <= 1.25) return { type: 'GLOW', bright: true, alpha: 255 };
          return { type: 'GOLD', shade: 0.85, alpha: 245 };
        }
      }

      // 16条の光芒（主剣光8本 r:45..63 ＋ 副星針8本 r:45..53）
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8;
        const isMajor = k % 2 === 0;
        const maxR = isMajor ? 63 : 53;
        const ux = Math.cos(a);
        const uy = Math.sin(a);
        const proj = dx * ux + dy * uy;
        const perp = Math.abs(dx * -uy + dy * ux);
        if (proj >= 45 && proj <= maxR) {
          const halfW = isMajor
            ? Math.max(0.55, 2.15 * (1 - (proj - 45) / 19))
            : Math.max(0.45, 1.15 * (1 - (proj - 45) / 9));
          if (perp <= halfW) {
            if (perp <= halfW * 0.45 || proj > maxR - 4) {
              return { type: 'GLOW', bright: true, alpha: isMajor ? 240 : 205 };
            }
            return { type: 'GOLD', shade: isMajor ? 0.9 : 0.72, alpha: isMajor ? 225 : 185 };
          }
        }
      }

      // 太めの二重黄金主輪（r: 42.2..46.0）＋ 繊細な内輪（r: 35.8..37.2）
      if (r >= 42.2 && r <= 46.0) {
        if (Math.abs(r - 44.1) <= 0.95) return { type: 'GLOW', bright: true, alpha: 245 };
        return { type: 'GOLD', shade: r > 44.5 ? 0.88 : 0.62, alpha: 225 };
      }
      if (r >= 35.8 && r <= 37.3) {
        const bead = Math.abs(((ang + Math.PI * 2) % (Math.PI / 8)) - Math.PI / 16);
        if (bead < 0.045) return { type: 'GLOW', bright: true, alpha: 195 };
        return { type: 'GLOW', bright: false, alpha: 145 };
      }

      // 主輪周囲の淡い黄金発光ハロー
      if (r >= 38 && r <= 50) {
        const glowA = Math.round((1 - Math.abs(r - 44) / 6.5) * 68);
        if (glowA > 8) return { type: 'GLOW', bright: false, alpha: glowA };
      }
      return null;
    },
    {
      altShades: [
        [118, 82, 28],
        [168, 122, 46],
        [218, 174, 78],
        [252, 224, 134],
      ],
      glowCol: [255, 206, 98],
      brightCol: [255, 250, 224],
      noOutline: true,
      noNoise: true,
      noDither: true,
    }
  );

  const p2AuraMist = PixelArt.buildPart(
    136,
    156,
    (x, y, w, h) => {
      const dx = (x - w / 2) / 58;
      const dy = (y - h * 0.52) / 70;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.0) return null;
      const falloff = Math.pow(1 - dist, 1.45);
      const bayer = PixelArt.BAYER4[y & 3][x & 3] / 16;
      if (falloff * 1.15 < bayer) return null;
      return {
        type: 'GLOW',
        bright: dist < 0.45,
        alpha: Math.round(falloff * 52),
      };
    },
    {
      glowCol: [146, 152, 198],
      brightCol: [204, 212, 244],
      noOutline: true,
      noNoise: true,
      noDither: true,
    }
  );

  // 9. 残像用・単一ドローコール用プリベイク漆黒紫影シルエット（110x128, 短胴長脚3/4小頭身）
  const buildP2Afterimage = (pose: 'stand' | 'crouch' | 'leap'): HTMLCanvasElement => {
    const w = 110;
    const h = 128;
    return PixelArt.buildPart(
      w,
      h,
      (x, y, pw) => {
        const cx = x - pw / 2;
        const crouchOff = pose === 'crouch' ? 11 : pose === 'leap' ? 6 : 0;
        const py = y - 8 - crouchOff;

        // 細身の3/4大角シルエット
        if (py >= 0 && py <= 18) {
          const t = (18 - py) / 18;
          const rX = -2 - (t < 0.5 ? (t / 0.5) * 11 : 11 - ((t - 0.5) / 0.5) * 5);
          const fX = 4 + (t < 0.5 ? (t / 0.5) * 8 : 8 - ((t - 0.5) / 0.5) * 4);
          if (Math.abs(cx - rX) <= 1.5 || Math.abs(cx - fX) <= 1.4) return { shade: 0.75, alpha: 195 };
        }
        // コンパクト兜＆広い肩シルエット
        if (py >= 16 && py <= 39) {
          if (py < 28 && cx >= -7 && cx <= 6) return { shade: 0.65, alpha: 205 };
          if (py >= 28 && cx >= -24 && cx <= 18 - (py - 28) * 0.7) return { shade: 0.65, alpha: 205 };
        }
        // 短い細腰胴
        if (py > 39 && py <= 54) {
          const t = (py - 39) / 15;
          if (cx >= -12 + t * 6 && cx <= 11 - t * 5.5) return { shade: 0.52, alpha: 195 };
        }
        // 長く広がる袴シルエット
        if (py > 54 && py <= 114 - crouchOff) {
          const t = (py - 54) / Math.max(1, 60 - crouchOff);
          if (cx >= -8 - t * 25 && cx <= 7 + t * 17 && (t < 0.85 || Math.abs(cx - 2) > 4)) {
            return { shade: 0.38, alpha: 175 };
          }
        }
        return null;
      },
      {
        shades: [
          [26, 20, 42],
          [46, 36, 74],
          [72, 56, 114],
          [124, 102, 180],
        ],
        noOutline: true,
        noNoise: true,
        noDither: true,
      }
    );
  };

  p2Spr = {
    head: p2Head,
    torso: p2Torso,
    foldedArms: p2FoldedArms,
    legsStand: buildP2Legs('stand'),
    legsWalkA: buildP2Legs('walkA'),
    legsWalkB: buildP2Legs('walkB'),
    legsCrouch: buildP2Legs('crouch'),
    legsLeap: buildP2Legs('leap'),
    legsKneel: buildP2Legs('kneel'),
    pauldron: p2Pauldron,
    upperArm: p2UpperArm,
    foreArm: p2ForeArm,
    clawHand: p2ClawHand,
    fistHand: p2FistHand,
    heavyFistHand: p2HeavyFistHand,
    sorceryHand: p2SorceryHand,
    katanaGreat: buildP2KatanaSpr(48, 10, 22),
    katanaLong: buildP2KatanaSpr(40, 8, 19),
    katanaShort: buildP2KatanaSpr(30, 7, 15),
    halo: p2Halo,
    auraMist: p2AuraMist,
    afterStand: buildP2Afterimage('stand'),
    afterCrouch: buildP2Afterimage('crouch'),
    afterLeap: buildP2Afterimage('leap'),
  };
}

// ---------------------------------------------------------------------------
// Attack & Sub-entity Types
// ---------------------------------------------------------------------------
type TelegraphToneMap = Record<string, TelegraphTone>;

const P1_TONES: TelegraphToneMap = {
  P1_SIX_ARM_FLURRY: 'YELLOW',
  P1_GROUND_WAVE: 'YELLOW',
  P1_ANTI_AIR_SWEEP: 'YELLOW',
  P1_HEAVEN_SLAM: 'YELLOW',
  P1_DEMON_RUSH: 'YELLOW',
  P1_BLADE_BARRAGE: 'YELLOW',
  P1_ASHURA_THUNDER: 'RED',
  P1_GRAVITY_PALM: 'RED',
  P1_FLOOR_SPEARS: 'RED',
  P1_CROSS_SEAL: 'RED',
  P1_ROAR_SHOCKWAVE: 'RED',
  P1_CLOSE_PUNISH: 'RED',
  P1_RETREAT_LEAP: 'YELLOW',
};

const P1_SWORD_SKILLS = new Set([
  'P1_SIX_ARM_FLURRY',
  'P1_GROUND_WAVE',
  'P1_ANTI_AIR_SWEEP',
  'P1_HEAVEN_SLAM',
  'P1_DEMON_RUSH',
  'P1_CROSS_SEAL',
  'P1_RETREAT_LEAP',
]);

const P2_TONES: TelegraphToneMap = {
  P2_SHINSOKU_IAI: 'YELLOW',
  P2_ROKUKAI_DANCE: 'YELLOW',
  P2_SORCERY_BARRAGE: 'YELLOW',
  P2_SPACE_REND: 'YELLOW',
  P2_GOUKEN_BREAKER: 'PURPLE',
  P2_KONGOU_SHATTER: 'RED',
  P2_HALO_SHOCK: 'RED',
  P2_SHIDEN_TENRAI: 'RED',
  P2_SHURA_EXECUTION: 'YELLOW',
  P2_KUZUSHI: 'PURPLE',
};

interface WaveProj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  reflected: boolean;
  life: number;
  tone: TelegraphTone;
  isCloneShot?: boolean;
  isFlameAura?: boolean;
}

interface FloatingSword {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg?: number;
  delay: number;
  launched: boolean;
  reflected: boolean;
  life: number;
  ang: number;
  armIdx?: number;
  isRed?: boolean;
  stuck?: boolean;
  stuckTimer?: number;
  stuckMax?: number;
  groundX?: number;
}

interface ThunderPillar {
  x: number;
  dmg?: number;
  timer: number;
  hitDone: boolean;
  isP2Thick?: boolean;
}

interface CaptureArmProj {
  armIdx: 1 | 4;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ang: number;
  delay: number;
  state: 'FLYING' | 'LATCHED' | 'RETURNING';
  life: number;
  grabOffsetX: number;
  grabOffsetY: number;
}

interface FloorSpear {
  x: number;
  dmg?: number;
  timer: number;
  hitCd: number;
  idx?: number;
}

interface CrossLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  timer: number;
  hitDone: boolean;
  dmg?: number;
  isFlameAura?: boolean;
}

interface FissureWave {
  x: number;
  vx: number;
  life: number;
  hitCd: number;
}

interface HeavenBlastZone {
  x: number;
  timer: number;
  dmg: number;
  isFlameAura?: boolean;
  hitDone: boolean;
}

interface StaggerSword {
  armIdx: number;
  row: 0 | 1 | 2;
  x: number;
  y: number;
  rot: number;
  originX: number;
  originY: number;
  originRot: number;
  startX: number;
  startY: number;
  startRot: number;
  landT: number;
  arcH: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  equipped: boolean;
  recallStart: number;
  recallEnd: number;
}

interface AshuraClone {
  id: number;
  x: number;
  y: number;
  vx: number;
  facing: number;
  hp: number;
  maxHp: number;
  life: number;
  state: 'IDLE' | 'WINDUP' | 'ATTACK';
  timer: number;
  hitFlash: number;
  hitDone: boolean;
}

interface AfterimageGhost {
  x: number;
  y: number;
  facing: number;
  alpha: number;
  pose: 'stand' | 'crouch' | 'leap';
  katanaPose?: 'IDLE' | 'SHEATHE' | 'SLASH_R' | 'SLASH_L' | 'OVERHEAD' | 'AIR' | 'PARRY';
  foldOpened?: boolean;
  lowerPose?: 'REST' | 'PUNCH_WIND' | 'PUNCH_THRUST' | 'GRAB' | 'SEAL';
}

interface P1Afterimage {
  x: number;
  facing: number;
  torsoTilt: number;
  bodyDropY: number;
  armHands: Array<{ x: number; y: number }>;
  weaponRots: number[];
  bladeFlips: boolean[];
  alpha: number;
}

interface BladeRibbonSample {
  hx: number;
  hy: number;
  mx: number;
  my: number;
  tx: number;
  ty: number;
  life: number;
}

interface FloorCrack {
  branches: Array<{ x1: number; y1: number; x2: number; y2: number; w: number }>;
  life: number;
  maxLife: number;
  glowCol: string;
}

interface GroundChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface CageShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  w: number;
  h: number;
  kind: 'ARMOR' | 'HORN' | 'MASK' | 'PAULDRON' | 'BLADE' | 'CORE_SEAL';
  color: string;
  edgeColor: string;
  bounces: number;
  life: number;
  maxLife: number;
}

export const AshuraBoss: BossEntity & {
  x: number;
  y: number;
  vx: number;
  vy: number;
  jumpY: number;
  facing: number;
  currentPattern: string;
  lastPattern: string;
  currentTone: TelegraphTone;
  unblockableStreak: number;
  hitPlayerThisAttack: boolean;
  hitFlash: number;
  haloAngle: number;
  haloScale: number;
  haloAlpha: number;
  movieAlpha: number;
  movieDormantCore: boolean;
  movieDormantEyes: boolean;
  movieEquipped: boolean[];
  movieGroundSwords: Array<{
    armIdx: number;
    row: 0 | 1 | 2;
    x: number;
    y: number;
    rot: number;
    startX: number;
    startY: number;
    startRot: number;
    liftT: number;
    equipT: number;
  }>;
  // P1 関節・姿勢・物理鎖リグ
  armHands: Array<{ x: number; y: number }>;
  weaponRots: number[];
  bladeFlips: boolean[];
  swordCmdArm: number;
  swordCmdTimer: number;
  thunderCmdSide: number;
  thunderCmdTimer: number;
  recentPatterns: string[];
  comboTotal: number;
  flameSwordAura: boolean;
  auraChargeTimer: number;
  auraChargeMax: number;
  chippedSwords: boolean[];
  staggerSwords: StaggerSword[];
  torsoTilt: number;
  headPitch: number;
  bodyDropY: number;
  bodyScaleX: number;
  bodyScaleY: number;
  walkCycle: number;
  walkStepFlag: number;
  frontFootX: number;
  frontFootLift: number;
  backFootX: number;
  backFootLift: number;
  scarfLeft: Array<{ x: number; y: number }>;
  scarfRight: Array<{ x: number; y: number }>;
  bladeRibbons: BladeRibbonSample[][];
  p1Afterimages: P1Afterimage[];
  floorCracks: FloorCrack[];
  groundChunks: GroundChunk[];
  cageShards: CageShard[];
  // P2 姿勢・連携・トリガー制御 + 6腕IKリグ＆羽衣マント
  p2Pose: 'stand' | 'crouch' | 'leap' | 'kneel';
  katanaPose: 'IDLE' | 'SHEATHE' | 'SLASH_R' | 'SLASH_L' | 'OVERHEAD' | 'AIR' | 'PARRY';
  foldOpened: boolean;
  lowerPose: 'REST' | 'PUNCH_WIND' | 'PUNCH_THRUST' | 'GRAB' | 'SEAL';
  p2ArmHands: Array<{ x: number; y: number }>;
  p2WeaponRots: number[];
  p2WeaponVisible: boolean[];
  p2ArmWeapons: Array<'great' | 'long' | 'wakizashi'>;
  p2SoriFlips: number[];
  p2AuraFists: boolean[];
  p2TorsoTilt: number;
  p2HeadPitch: number;
  p2HipY: number;
  p2Ribbons: Array<Array<{ x: number; y: number }>>;
  p2Scarf: Array<{ x: number; y: number }>;
  p2ChainQueue: string[];
  p2Hidden: boolean;
  p2BlinkTargetX: number;
  p2IaDelayedFired: boolean;
  p2Enraged: boolean;
  p2IaEnragedDelay: boolean;
  p2IaHoldDur: number;
  p2GoukenEnraged: boolean;
  zanreiDelayMode: boolean;
  windupTargetDur: number;
  p2StaggerEngaged: boolean;
  p2StaggerEngageTimer: number;
  shuraOkuriCampTimer: number;
  shuraOkuriCd: number;
  p1CloseTimer: number;
  kuzushiCd: number;
  playerCarelessSwingCount: number;
  prevPlayerAttacking: boolean;
  prevPlayerX: number;
  armedWaveTimer: number;
  armedAngle: number;
  _lastPlayer: PlayerInterface | null;
  shuraExecPhase: 'NONE' | 'LAUNCH' | 'APPROACH' | 'COMBO';
  bindAnchorX: number;
  bindAnchorY: number;
  captureArms: CaptureArmProj[];
  waves: WaveProj[];
  floatingSwords: FloatingSword[];
  thunders: ThunderPillar[];
  floorSpears: FloorSpear[];
  crossLines: CrossLine[];
  fissures: FissureWave[];
  heavenBlasts: HeavenBlastZone[];
  roarRings: Array<{ r: number; maxR: number; hitDone: boolean }>;
  clones: AshuraClone[];
  afterimages: AfterimageGhost[];
  getP1DamageMult(): number;
  setupPhase2?(withTransition: boolean): void;
  chooseAttack(player: PlayerInterface): void;
  startPattern(pick: string, player: PlayerInterface): void;
  triggerKuzushi(player: PlayerInterface): void;
  onEnterAttack(pat: string, player: PlayerInterface): void;
  updateAttack(dt: number, t: number, player: PlayerInterface): void;
  updateSubEntities(dt: number, player: PlayerInterface): void;
  updatePoseAnimation(dt: number): void;
  updateScarf(dt: number): void;
  updateP2Mantle(dt: number): void;
  snapP2Rig(): void;
  computeP2Rig(
    pose: 'stand' | 'crouch' | 'leap' | 'kneel',
    katanaPose: string,
    foldOpened: boolean,
    lowerPose: string,
    breathVal: number,
    motion?: {
      state: string;
      pattern: string;
      stateTimer: number;
      windupDur: number;
      comboLeft: number;
      zanreiDelay: boolean;
      hitDone: boolean;
      armedAngle: number;
      vy: number;
    }
  ): {
    hipY: number;
    torsoTilt: number;
    headPitch: number;
    hands: Array<{ x: number; y: number }>;
    rots: number[];
    visible: boolean[];
    weapons: Array<'great' | 'long' | 'wakizashi'>;
    auraFists: boolean[];
    soriFlips: number[];
    snap?: boolean;
  };
  upperToLocal(lx: number, ly: number): { lx: number; ly: number };
  spawnFloorImpact(impX: number, strength: number, glowCol?: string): void;
  drawArm(
    ctx: CanvasRenderingContext2D,
    sp: P1Sprites,
    idx: number,
    sx: number,
    sy: number,
    hx: number,
    hy: number,
    wRot: number,
    recordRibbon: boolean,
    showBlade?: boolean,
    flipBlade?: boolean
  ): void;
  drawP2Sovereign(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    facing: number,
    pose: 'stand' | 'crouch' | 'leap' | 'kneel',
    katanaPose: string,
    foldOpened: boolean,
    lowerPose: string,
    flash: boolean,
    alpha: number,
    auraColor?: string
  ): void;
} = {
  id: 'ashura',
  name: '修羅の魔神 ダークアシュラ',
  subName: 'DARK ASHURA',
  stageTheme: 'ashura_peak',
  phase2Label: '第2形態：黒き武神「真・修羅アスラ」',
  desc: '修羅の霊峰に君臨する三面六臂の魔神。第1形態は13種の魔技と離脱連撃で空間を支配し、第2形態では漆黒の武神へと凝縮して途切れぬ剣戟と5%見切り「崩し」で挑む！',
  color: '#cc55ff',
  p2Color: '#ff3388',

  x: 680,
  y: 238,
  vx: 0,
  vy: 0,
  jumpY: 0,
  facing: -1,
  hp: 12000,
  delayedHp: 12000,
  maxHp: 12000,
  phase: 1,
  state: 'IDLE',
  stateTimer: 0,
  breathPhase: 0,
  currentPattern: '',
  lastPattern: '',
  currentTone: 'YELLOW',
  unblockableStreak: 0,
  hitPlayerThisAttack: false,
  comboLeft: 0,
  hitFlash: 0,
  haloAngle: 0,
  haloScale: 1,
  haloAlpha: 1,
  movieAlpha: 1,
  movieDormantCore: false,
  movieDormantEyes: false,
  movieEquipped: [true, true, true, true, true, true],
  movieGroundSwords: [],

  armHands: [
    { x: -76, y: 148 },
    { x: -92, y: 116 },
    { x: -72, y: 170 },
    { x: 76, y: 148 },
    { x: 92, y: 116 },
    { x: 72, y: 170 },
  ],
  weaponRots: [3.04, 2.36, 0.78, -3.04, -2.36, -0.78],
  bladeFlips: [false, false, false, false, false, false],
  swordCmdArm: -1,
  swordCmdTimer: 0,
  thunderCmdSide: 0,
  thunderCmdTimer: 0,
  recentPatterns: [],
  comboTotal: 4,
  flameSwordAura: false,
  auraChargeTimer: 0,
  auraChargeMax: 30,
  chippedSwords: [false, false, false, false, false, false],
  staggerSwords: [],
  torsoTilt: 0,
  headPitch: 0,
  bodyDropY: 0,
  bodyScaleX: 1,
  bodyScaleY: 1,
  walkCycle: 0,
  walkStepFlag: 0,
  frontFootX: 0,
  frontFootLift: 0,
  backFootX: 0,
  backFootLift: 0,
  scarfLeft: [],
  scarfRight: [],
  bladeRibbons: [[], [], [], [], [], []],
  p1Afterimages: [],
  floorCracks: [],
  groundChunks: [],
  cageShards: [],

  p2Pose: 'stand',
  katanaPose: 'IDLE',
  foldOpened: false,
  lowerPose: 'REST',
  p2ArmHands: Array.from({ length: 6 }, () => ({ x: 0, y: -40 })),
  p2WeaponRots: [0.68, -2.2, 0.85, -2.4, 2.2, -0.72],
  p2WeaponVisible: [true, false, false, true, false, false],
  p2ArmWeapons: ['great', 'long', 'wakizashi', 'long', 'long', 'wakizashi'],
  p2SoriFlips: [1, 1, 1, 1, 1, 1],
  p2AuraFists: [false, false, false, false, false, false],
  p2TorsoTilt: 0,
  p2HeadPitch: 0,
  p2HipY: -60,
  p2Ribbons: [
    Array.from({ length: 7 }, (_, i) => ({ x: -10 - i * 5.2, y: -40 + i * 3.8 })),
    Array.from({ length: 7 }, (_, i) => ({ x: -12 - i * 4.6, y: -36 + i * 4.6 })),
  ],
  p2Scarf: Array.from({ length: 10 }, (_, i) => ({ x: -5 - i * 7.6, y: -82 + Math.sin(i * 0.5) * 1.5 })),
  p2ChainQueue: [],
  p2Hidden: false,
  p2BlinkTargetX: 680,
  p2IaDelayedFired: false,
  p2Enraged: false,
  p2IaEnragedDelay: false,
  p2IaHoldDur: 0,
  p2GoukenEnraged: false,
  zanreiDelayMode: false,
  windupTargetDur: 24,
  p2StaggerEngaged: false,
  p2StaggerEngageTimer: 0,
  shuraOkuriCampTimer: 0,
  shuraOkuriCd: 0,
  p1CloseTimer: 0,
  kuzushiCd: 0,
  playerCarelessSwingCount: 0,
  prevPlayerAttacking: false,
  prevPlayerX: 220,
  armedWaveTimer: 0,
  armedAngle: -1.4,
  _lastPlayer: null,
  shuraExecPhase: 'NONE',
  bindAnchorX: 220,
  bindAnchorY: 230,
  captureArms: [],

  waves: [],
  floatingSwords: [],
  thunders: [],
  floorSpears: [],
  crossLines: [],
  fissures: [],
  heavenBlasts: [],
  roarRings: [],
  clones: [],
  afterimages: [],

  _posture: 0,
  _maxPosture: 240,
  _postureDelay: 0,
  _postureDelayTarget: 240,
  _fatalTaken: false,

  isDead() {
    return this.state === 'DEAD';
  },
  isDeathDone() {
    return this.state === 'DEAD' && (this.stateTimer ?? 0) > 140;
  },
  skipPhaseChange() {
    this.phase = 2;
    this.y = GY();
    this.jumpY = 0;
    this.vx = 0;
    this.vy = 0;
    this.p2Pose = 'stand';
    this.katanaPose = 'IDLE';
    this.foldOpened = false;
    this.lowerPose = 'REST';
    this.p2Hidden = false;
    this.haloAlpha = 1;
    this.haloScale = 1;
    this.cageShards = [];
    this.snapP2Rig();
    this.state = 'IDLE';
    this.stateTimer = 0;
  },
  // DEV_ONLY: Direct Phase 2 initialization helper for balance tuning
  setupPhase2(withTransition: boolean) {
    this.reset();
    const gy = GY();
    this.x = 680;
    this.y = gy;
    this.jumpY = 0;
    this.facing = -1;
    this.hp = Math.round(this.maxHp * 0.52);
    this.delayedHp = this.hp;
    this.vx = 0;
    this.vy = 0;
    this.p2Pose = 'stand';
    this.katanaPose = 'IDLE';
    this.foldOpened = false;
    this.lowerPose = 'REST';
    this.p2Hidden = false;
    this.p2BlinkTargetX = this.x;
    this.p2IaDelayedFired = false;
    this.p2Enraged = false;
    this.p2IaEnragedDelay = false;
    this.p2IaHoldDur = 0;
    this.p2GoukenEnraged = false;
    this._posture = 0;
    this._maxPosture = 300;
    this._postureDelay = 240;
    this.p2StaggerEngaged = false;
    this.p2StaggerEngageTimer = 0;
    this.movieAlpha = 1;
    this.haloAlpha = 1;
    this.haloScale = 1;
    this.shuraExecPhase = 'NONE';
    this.captureArms = [];
    this.cageShards = [];

    if (withTransition) {
      // 第1形態という「檻」が内側から割れて第2形態が現れる演出を最初から再生
      this.phase = 1;
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      Sound.guard();
      Sound.bossSlam();
      Effects.triggerHitStop(8, 7);
      Effects.triggerFlash(0.32, '#c084fc');
      Effects.addShockwave(this.x, gy - 96, '#a855f7', 120, 2.5);
      Effects.spawnParticles(this.x, gy - 96, '#d946ef', 22, 4.2, 2.0);
    } else {
      this.phase = 2;
      this.snapP2Rig();
      this.state = 'IDLE';
      this.stateTimer = 0;
    }
  },
  isP2Enraged() {
    return this.phase === 2 && this.p2Enraged;
  },
  getEngulfTarget() {
    return { x: this.bindAnchorX, y: this.bindAnchorY };
  },
  onEngulfDrainTick(dmg) {
    if (this.state === 'DEAD' || this.hp <= 0) return;
    const heal = Math.max(40, dmg * 25);
    this.hp = Math.min(this.maxHp, this.hp + heal);
    this.delayedHp = Math.max(this.delayedHp, this.hp);
    Sound.magicCast();
    Effects.spawnParticles(this.x, GY() - 54, '#ff3388', 8, 3.2, 1.8, -0.04);
    Effects.spawnFloatingText(this.x, GY() - 80, `+${heal} HP吸収`, '#ff66bb', 17);
  },
  onEngulfEscape(brokeOut) {
    for (const ca of this.captureArms) {
      ca.state = 'RETURNING';
    }
    this.shuraExecPhase = 'NONE';
    if (brokeOut && this.state === 'ATTACK' && this.currentPattern === 'P2_SHURA_EXECUTION') {
      this.state = 'RECOVER';
      this.stateTimer = 0;
    }
  },
  getFocusX() {
    return this.x;
  },
  getP1DamageMult() {
    if (this.phase !== 1) return 1;
    const chippedCount = this.chippedSwords.filter(Boolean).length;
    return Math.pow(0.95, chippedCount);
  },
  getFatalPos() {
    if (this.phase === 2) {
      return { x: this.x, y: this.y - (this.p2Pose === 'kneel' ? 42 : 62) };
    }
    const gy = GY();
    const hipY = gy - REST_HIP_H + (this.bodyDropY - this.jumpY);
    const coreLoc = this.upperToLocal(0, hipY - 56);
    return {
      x: this.x - this.facing * coreLoc.lx,
      y: coreLoc.ly,
    };
  },
  getHudInfo() {
    return {
      name: this.name,
      p2Title: this.phase === 2 ? `【${this.phase2Label}】` : '',
      hp: this.hp,
      delayedHp: this.delayedHp,
      maxHp: this.maxHp,
      phase: this.phase,
      posture: this._posture ?? 0,
      maxPosture: this._maxPosture ?? 240,
    };
  },

  upperToLocal(lx, ly) {
    const gy = GY();
    const hipY = gy - REST_HIP_H + (this.bodyDropY - this.jumpY);
    const sx = lx * this.bodyScaleX;
    const sy = (ly - hipY) * this.bodyScaleY;
    const c = Math.cos(this.torsoTilt);
    const s = Math.sin(this.torsoTilt);
    return {
      lx: sx * c - sy * s,
      ly: hipY + sx * s + sy * c,
    };
  },

  spawnFloorImpact(impX, strength, glowCol = '#d946ef') {
    const gy = GY();
    const branches: Array<{ x1: number; y1: number; x2: number; y2: number; w: number }> = [];
    const count = strength >= 2 ? 7 : 4;
    for (let i = 0; i < count; i++) {
      const ang = (Math.random() - 0.5) * 1.45;
      const len = (18 + Math.random() * 24) * (strength >= 2 ? 1.25 : 0.9);
      const sx = impX + (Math.random() - 0.5) * 16;
      const sy = gy + 1;
      const ex = sx + Math.sin(ang) * len;
      const ey = sy + Math.abs(Math.cos(ang)) * (5 + Math.random() * 7);
      branches.push({ x1: sx, y1: sy, x2: ex, y2: ey, w: strength >= 2 ? 2.2 : 1.5 });
    }
    this.floorCracks.push({ branches, life: 0, maxLife: 110, glowCol });
    if (this.floorCracks.length > 6) this.floorCracks.shift();

    const chunkCount = strength >= 2 ? 10 : 5;
    for (let i = 0; i < chunkCount; i++) {
      this.groundChunks.push({
        x: impX + (Math.random() - 0.5) * 28,
        y: gy - 1,
        vx: (Math.random() - 0.5) * 4.2,
        vy: -(2.5 + Math.random() * 3.8),
        size: 2 + Math.floor(Math.random() * 3),
        color: Math.random() < 0.35 ? glowCol : '#3a2b52',
        life: 0,
        maxLife: 28 + Math.random() * 14,
      });
    }
  },

  reset() {
    ensureSprites();
    const gy = GY();
    this.x = 680;
    this.y = gy;
    this.vx = 0;
    this.vy = 0;
    this.jumpY = 0;
    this.facing = -1;
    this.hp = this.maxHp;
    this.delayedHp = this.maxHp;
    this.phase = 1;
    this.state = 'IDLE';
    this.stateTimer = 18;
    this.breathPhase = 0;
    this.currentPattern = '';
    this.lastPattern = '';
    this.currentTone = 'YELLOW';
    this.unblockableStreak = 0;
    this.hitPlayerThisAttack = false;
    this.comboLeft = 0;
    this.hitFlash = 0;
    this.haloAngle = 0;
    this.haloScale = 1;
    this.haloAlpha = 1;
    this.movieAlpha = 1;
    this.movieDormantCore = false;
    this.movieDormantEyes = false;
    this.movieEquipped = [true, true, true, true, true, true];
    this.movieGroundSwords = [];

    const hipY = gy - REST_HIP_H;
    this.armHands = [
      { x: -76, y: hipY - 24 },
      { x: -92, y: hipY - 56 },
      { x: -72, y: hipY - 2 },
      { x: 76, y: hipY - 24 },
      { x: 92, y: hipY - 56 },
      { x: 72, y: hipY - 2 },
    ];
    this.weaponRots = [3.04, 2.36, 0.78, -3.04, -2.36, -0.78];
    this.bladeFlips = [false, false, false, false, false, false];
    this.swordCmdArm = -1;
    this.swordCmdTimer = 0;
    this.thunderCmdSide = 0;
    this.thunderCmdTimer = 0;
    this.recentPatterns = [];
    this.comboTotal = 4;
    this.flameSwordAura = false;
    this.auraChargeTimer = 0;
    this.auraChargeMax = 30;
    this.chippedSwords = [false, false, false, false, false, false];
    this.staggerSwords = [];
    this.torsoTilt = 0;
    this.headPitch = 0;
    this.bodyDropY = 0;
    this.bodyScaleX = 1;
    this.bodyScaleY = 1;
    this.walkCycle = 0;
    this.walkStepFlag = 0;
    this.frontFootX = 0;
    this.frontFootLift = 0;
    this.backFootX = 0;
    this.backFootLift = 0;

    this.scarfLeft = Array.from({ length: 8 }, (_, i) => ({
      x: -24 - i * 8,
      y: hipY - 96 - Math.sin((i / 7) * Math.PI) * 32 + i * 7,
    }));
    this.scarfRight = Array.from({ length: 8 }, (_, i) => ({
      x: 24 + i * 8,
      y: hipY - 96 - Math.sin((i / 7) * Math.PI) * 32 + i * 7,
    }));
    this.bladeRibbons = [[], [], [], [], [], []];
    this.p1Afterimages = [];
    this.floorCracks = [];
    this.groundChunks = [];
    this.cageShards = [];

    this.p2Pose = 'stand';
    this.katanaPose = 'IDLE';
    this.foldOpened = false;
    this.lowerPose = 'REST';
    this.snapP2Rig();
    this.p2ChainQueue = [];
    this.p2Hidden = false;
    this.p2BlinkTargetX = 680;
    this.p2IaDelayedFired = false;
    this.p2Enraged = false;
    this.p2IaEnragedDelay = false;
    this.p2IaHoldDur = 0;
    this.p2GoukenEnraged = false;
    this.zanreiDelayMode = false;
    this.windupTargetDur = 24;
    this.p2StaggerEngaged = false;
    this.p2StaggerEngageTimer = 0;
    this.shuraOkuriCampTimer = 0;
    this.shuraOkuriCd = 0;
    this.p1CloseTimer = 0;
    this.kuzushiCd = 0;
    this.playerCarelessSwingCount = 0;
    this.prevPlayerAttacking = false;
    this.prevPlayerX = 220;
    this.armedWaveTimer = 0;
    this.armedAngle = -1.4;
    this._lastPlayer = null;
    this.shuraExecPhase = 'NONE';
    this.bindAnchorX = 220;
    this.bindAnchorY = gy - 8;
    this.captureArms = [];

    this.waves = [];
    this.floatingSwords = [];
    this.thunders = [];
    this.floorSpears = [];
    this.crossLines = [];
    this.fissures = [];
    this.heavenBlasts = [];
    this.roarRings = [];
    this.clones = [];
    this.afterimages = [];

    this._posture = 0;
    this._maxPosture = 240;
    this._postureDelay = 0;
    this._postureDelayTarget = 240;
    this._fatalTaken = false;
  },

  setupMovie() {
    this.reset();
    const gy = GY();
    const hipBase = gy - REST_HIP_H;
    this.x = 700;
    this.jumpY = 0;
    this.movieAlpha = 0;
    this.haloScale = 0.2;
    this.haloAlpha = 0;
    this.movieDormantCore = true;
    this.movieDormantEyes = true;
    this.movieEquipped = [false, false, false, false, false, false];
    this.bodyDropY = 6;
    this.torsoTilt = 0;
    this.headPitch = 0.08;
    this.armHands = [
      { x: -76, y: hipBase - 24 },
      { x: -92, y: hipBase - 56 },
      { x: -72, y: hipBase - 2 },
      { x: 76, y: hipBase - 24 },
      { x: 92, y: hipBase - 56 },
      { x: 72, y: hipBase - 2 },
    ];
    this.weaponRots = [3.04, 2.36, 0.78, -3.04, -2.36, -0.78];

    // 地面に乱雑に突き刺さった6本の日本刀
    this.movieGroundSwords = [
      { armIdx: 1, row: 1, x: 636, y: gy - 64, rot: -0.26, startX: 636, startY: gy - 64, startRot: -0.26, liftT: 124, equipT: 164 },
      { armIdx: 0, row: 0, x: 658, y: gy - 84, rot: 0.14, startX: 658, startY: gy - 84, startRot: 0.14, liftT: 136, equipT: 184 },
      { armIdx: 2, row: 2, x: 682, y: gy - 46, rot: -0.18, startX: 682, startY: gy - 46, startRot: -0.18, liftT: 112, equipT: 148 },
      { armIdx: 5, row: 2, x: 716, y: gy - 48, rot: 0.24, startX: 716, startY: gy - 48, startRot: 0.24, liftT: 112, equipT: 148 },
      { armIdx: 3, row: 0, x: 740, y: gy - 80, rot: -0.11, startX: 740, startY: gy - 80, startRot: -0.11, liftT: 136, equipT: 184 },
      { armIdx: 4, row: 1, x: 764, y: gy - 62, rot: 0.29, startX: 764, startY: gy - 62, startRot: 0.29, liftT: 124, equipT: 164 },
    ];
  },

  updateMovie(t, flags) {
    const gy = GY();
    const hipBase = gy - REST_HIP_H;
    this.breathPhase = (this.breathPhase ?? 0) + 0.055;

    for (let i = this.p1Afterimages.length - 1; i >= 0; i--) {
      this.p1Afterimages[i].alpha -= 0.065;
      if (this.p1Afterimages[i].alpha <= 0) this.p1Afterimages.splice(i, 1);
    }
    for (let a = 0; a < 6; a++) {
      const rib = this.bladeRibbons[a];
      for (let i = rib.length - 1; i >= 0; i--) {
        rib[i].life -= 1;
        if (rib[i].life <= 0) rib.splice(i, 1);
      }
    }
    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      this.floorCracks[i].life += 1;
      if (this.floorCracks[i].life >= this.floorCracks[i].maxLife) this.floorCracks.splice(i, 1);
    }
    for (let i = this.groundChunks.length - 1; i >= 0; i--) {
      const gc = this.groundChunks[i];
      gc.x += gc.vx;
      gc.y += gc.vy;
      gc.vy += 0.25;
      gc.life += 1;
      if (gc.y > gy + 4 || gc.life >= gc.maxLife) this.groundChunks.splice(i, 1);
    }

    // 第1幕 (0..48): 6本の刀が地面に乱雑に突き刺さった静寂の祭壇
    if (t < 48) {
      this.movieAlpha = 0;
      this.haloAlpha = 0;
      Effects.camX = lerp(Effects.camX, 424, 0.065);
      this.updateScarf(1);
      return false;
    }

    // 第2幕 (48..104): 落雷と同時に魔法陣出現＋刀が共振して震える
    if (t < 104) {
      this.movieAlpha = 0;
      this.haloAlpha = 0;
      Effects.camX = lerp(Effects.camX, 424, 0.09);
      if (t === 48) {
        Sound.bossSlam();
        Sound.bossWarn(true);
        Effects.shakeMag = 10;
        Effects.triggerFlash(0.42, '#d8b4fe');
        Effects.triggerZoom(1.06, 16);
        this.spawnFloorImpact(this.x, 3, '#c084fc');
        Effects.addShockwave(this.x, gy, '#a855f7', 190, 3.5);
        Effects.addShockwave(this.x, gy, '#ff3388', 110, 2.5);
      }
      if (t === 74) {
        Sound.magicCast();
        Effects.addShockwave(this.x, gy, '#c084fc', 150, 2);
      }
      for (const ms of this.movieGroundSwords) {
        ms.rot = ms.startRot + Math.sin(t * 1.15 + ms.startX) * 0.028;
      }
      if (Math.random() < 0.85) {
        Effects.spawnParticles(
          this.x + (Math.random() - 0.5) * 130,
          gy - 4 - Math.random() * 18,
          Math.random() < 0.45 ? '#ff3388' : '#a855f7',
          1,
          2.6,
          1.6,
          -0.06
        );
      }
      this.updateScarf(1);
      return false;
    }

    // 第3幕 (104..198): ボス出現と同時に地面から刀が浮かび上がり6本装備（目・胸・後輪はまだ闇）
    if (t < 198) {
      this.movieAlpha = Math.min(1, (t - 104) / 16);
      this.haloAlpha = 0;
      this.haloScale = 0.2;
      this.movieDormantCore = true;
      this.movieDormantEyes = true;
      this.bodyDropY = lerp(this.bodyDropY, Math.sin(t * 0.09) * 3, 0.14);

      if (t === 104) {
        Sound.magicCast();
        Effects.triggerFlash(0.32, '#aa44ff');
        Effects.shakeMag = 6;
        Effects.addShockwave(this.x, gy - 60, '#a855f7', 180, 3);
      }

      // 浮かび上がった6本の刀が順番に6本の手へ吸い込まれて装備される
      for (const ms of this.movieGroundSwords) {
        if (this.movieEquipped[ms.armIdx]) continue;
        if (t < ms.liftT) {
          ms.rot = ms.startRot + Math.sin(t * 1.2 + ms.startX) * 0.035;
        } else if (t < ms.equipT) {
          if (t === ms.liftT) {
            Effects.spawnParticles(ms.startX, gy - 4, '#c084fc', 8, 2.8, 1.5, 0.04);
          }
          const p = clamp((t - ms.liftT) / (ms.equipT - ms.liftT), 0, 1);
          const ease = 1 - Math.pow(1 - p, 2.2);
          const hx = this.x - this.facing * this.armHands[ms.armIdx].x;
          const hy = this.armHands[ms.armIdx].y + Math.round(this.bodyDropY);
          ms.x = lerp(ms.startX, hx, ease);
          ms.y = lerp(ms.startY, hy, ease) - Math.sin(p * Math.PI) * 26;
          ms.rot = lerp(ms.startRot, this.weaponRots[ms.armIdx], ease);
        } else {
          this.movieEquipped[ms.armIdx] = true;
        }
      }

      if (t === 148 || t === 164 || t === 184) {
        Sound.swordSwing();
        Effects.shakeMag = Math.max(Effects.shakeMag, t === 184 ? 4.8 : 2.6);
        const pairY = t === 148 ? hipBase - 2 : t === 164 ? hipBase - 56 : hipBase - 24;
        const pairX = t === 148 ? 72 : t === 164 ? 92 : 76;
        Effects.addSparkLine(this.x - pairX, pairY, -0.5, 26, '#e879f9');
        Effects.addSparkLine(this.x + pairX, pairY, 0.5, 26, '#e879f9');
      }
      if (t >= 184 && t <= 196) {
        for (const idx of [0, 3]) {
          const wRot = this.weaponRots[idx];
          const h = this.armHands[idx];
          this.bladeRibbons[idx].push({
            hx: this.x - this.facing * h.x,
            hy: h.y + Math.round(this.bodyDropY),
            mx: this.x - this.facing * (h.x - Math.sin(wRot) * 56),
            my: h.y + Math.round(this.bodyDropY) + Math.cos(wRot) * 56,
            tx: this.x - this.facing * (h.x - Math.sin(wRot) * 124),
            ty: h.y + Math.round(this.bodyDropY) + Math.cos(wRot) * 124,
            life: 9,
          });
          if (this.bladeRibbons[idx].length > 7) this.bladeRibbons[idx].shift();
        }
      }
      this.updateScarf(1);
      return false;
    }

    // 第4幕 (198..252): 真っ黒だった胸コア→両目が順に光る
    if (t < 252) {
      this.movieAlpha = 1;
      this.haloAlpha = 0;
      this.torsoTilt = lerp(this.torsoTilt, 0, 0.14);
      this.headPitch = lerp(this.headPitch, 0.04, 0.14);
      this.bodyDropY = lerp(this.bodyDropY, 0, 0.14);

      if (t === 204) {
        this.movieDormantCore = false;
        Sound.magicCast();
        Effects.addShockwave(this.x, gy - 122, '#ff3388', 95, 2.2);
        Effects.spawnParticles(this.x, gy - 122, '#ff3388', 18, 3.6, 1.8, -0.02);
      }
      if (t === 218) {
        this.movieDormantEyes = false;
        Sound.eyeFlash();
        Effects.triggerZoom(1.16, 32);
        Effects.addSparkLine(this.x - 10, gy - 172, -0.25, 44, '#ff3388');
        Effects.addSparkLine(this.x + 10, gy - 172, 0.25, 44, '#ffe055');
      }
      this.updateScarf(1);
      return false;
    }

    // 第5幕 (252..340): 咆哮と同時に後輪が高速回転しながら出現（バナー同期）
    if (t < 340) {
      this.movieDormantCore = false;
      this.movieDormantEyes = false;
      const haloSpinSpd = t < 292 ? 0.19 : lerp(0.19, 0.025, (t - 292) / 48);
      this.haloAngle += haloSpinSpd;
      this.haloAlpha = Math.min(1, (t - 252) / 10);

      if (t === 252 && !flags.roared) {
        flags.roared = true;
        Sound.bossRoar();
        Sound.ultimate(false);
        Effects.shakeMag = 10.5;
        Effects.triggerZoom(1.13, 28);
        Effects.triggerFlash(0.3, '#ff3388');
        this.spawnFloorImpact(this.x, 2, '#d946ef');
        Effects.addShockwave(this.x, gy - 128, '#ffe055', 220, 3.5);
        Effects.addShockwave(this.x, gy - 105, '#ff3388', 250, 4);
        this.bodyScaleX = 1.1;
        this.bodyScaleY = 0.92;
      }

      if (t < 300) {
        this.torsoTilt = lerp(this.torsoTilt, 0.19, 0.14);
        this.headPitch = lerp(this.headPitch, -0.25, 0.14);
        this.bodyDropY = lerp(this.bodyDropY, -8, 0.14);
        this.haloScale = lerp(this.haloScale, t < 274 ? 1.24 : 1.04, 0.18);
        if (Math.random() < 0.8) {
          Effects.spawnParticles(
            this.x + (Math.random() - 0.5) * 96,
            gy - 95 + (Math.random() - 0.5) * 76,
            Math.random() < 0.5 ? '#ff3388' : '#ffe055',
            2,
            3.6,
            1.8,
            -0.06
          );
        }
      } else {
        const glideP = Math.min(1, (t - 300) / 36);
        this.x = lerp(700, 680, glideP);
        this.haloScale = lerp(this.haloScale, 1.0, 0.14);
        this.torsoTilt = lerp(this.torsoTilt, -0.05, 0.12);
        this.headPitch = lerp(this.headPitch, 0.02, 0.12);
        this.bodyDropY = lerp(this.bodyDropY, 0, 0.14);
        if (t % 3 === 0) {
          this.p1Afterimages.push({
            x: this.x,
            facing: this.facing,
            torsoTilt: this.torsoTilt,
            bodyDropY: this.bodyDropY,
            armHands: this.armHands.map((h) => ({ ...h })),
            weaponRots: [...this.weaponRots],
            bladeFlips: [...this.bladeFlips],
            alpha: 0.45,
          });
        }
      }
      this.bodyScaleX = lerp(this.bodyScaleX, 1, 0.14);
      this.bodyScaleY = lerp(this.bodyScaleY, 1, 0.14);
      this.updateScarf(1);
      return false;
    }

    // 第6幕 (340..380): 戦闘待機姿勢へ収束＆カメラ復帰
    if (t < 380) {
      this.x = 680;
      this.haloAlpha = 1;
      this.haloAngle += 0.02;
      this.haloScale = lerp(this.haloScale, 1.0, 0.14);
      const targetCam = Math.max(0, Math.min(WW() - Const.PW, 220 * 0.65 + this.x * 0.35 - Const.PW / 2));
      Effects.camX = lerp(Effects.camX, targetCam, 0.09);
      this.updatePoseAnimation(1);
      this.updateScarf(1);
      return false;
    }

    this.jumpY = 0;
    this.y = gy;
    this.x = 680;
    this.movieAlpha = 1;
    this.haloAlpha = 1;
    this.haloScale = 1;
    this.movieDormantCore = false;
    this.movieDormantEyes = false;
    this.movieEquipped = [true, true, true, true, true, true];
    return true;
  },

  getWireTargets() {
    if (this.phase === 2) return [{ x: this.x, y: this.y - 86, type: 'BOSS_HEAD' }];
    return [
      { x: this.x, y: GY() - this.jumpY - 165, type: 'BOSS_HEAD' },
      { x: this.x, y: GY() - this.jumpY - 105, type: 'BOSS_CORE' },
    ];
  },

  getHitTargets(): HitTarget[] {
    if (this.phase === 2) {
      const list: HitTarget[] = this.p2Hidden
        ? []
        : [{ id: 'SMALL', x: this.x, y: this.y - 52, r: 38, mult: 1.25, crit: true }];
      for (const cl of this.clones) {
        if (cl.hp > 0) {
          list.push({
            id: `CLONE_${cl.id}`,
            x: cl.x,
            y: cl.y - 40,
            r: 28,
            mult: 1.5,
            crit: true,
            postureMult: 0.2,
            targetRef: cl,
          });
        }
      }
      return list;
    }
    const offY = this.bodyDropY - this.jumpY;
    const targets: HitTarget[] = [
      { id: 'HEAD', x: this.x, y: GY() - 165 + offY, r: 26, mult: 1.45, crit: true },
      { id: 'CORE', x: this.x, y: GY() - 105 + offY, r: 28, mult: 1.35, crit: true },
      { id: 'BODY', x: this.x, y: GY() - 45 + offY, r: 36, mult: 0.78, crit: false },
    ];
    if (this.state === 'STAGGER' && this.staggerSwords.length > 0) {
      for (const sw of this.staggerSwords) {
        if (!sw.equipped && !this.chippedSwords[sw.armIdx] && (this.stateTimer ?? 0) < sw.recallStart) {
          targets.push({
            id: `SWORD_${sw.armIdx}`,
            x: sw.startX,
            y: GY() - 18,
            r: 22,
            mult: 1.48,
            crit: false,
            postureMult: 0,
            targetRef: sw,
          });
        }
      }
    }
    return targets;
  },

  addPosture(amount) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'PHASE_CHANGE' || amount <= 0) return;
    this._maxPosture = this.phase === 2 ? 300 : 240;
    this._postureDelay = 240;
    this._posture = Math.min(this._maxPosture, (this._posture ?? 0) + amount);
    if (this._posture >= this._maxPosture) {
      this._posture = 0;
      this._fatalTaken = false;
      this.comboLeft = 0;
      this.flameSwordAura = false;
      this.auraChargeTimer = 0;
      this.p2ChainQueue = [];
      this.p2Hidden = false;
      this.armedWaveTimer = 0;
      this.shuraExecPhase = 'NONE';
      this.p2StaggerEngaged = false;
      this.p2StaggerEngageTimer = 0;
      for (const ca of this.captureArms) ca.state = 'RETURNING';
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.vx = -this.facing * (this.phase === 2 ? 2.4 : 1.1);
      if (this.phase === 1) {
        const gy = GY();
        const drop = Math.round(this.bodyDropY - this.jumpY);
        const slotBands: Array<[number, number]> = [
          [-230, -172],
          [-168, -112],
          [-108, -50],
          [50, 108],
          [112, 168],
          [172, 230],
        ];
        // ランダムに1本だけ反対側へ寄せて左右非対称の自然な散らばりを作る
        if (Math.random() < 0.72) {
          const flipIdx = Math.random() < 0.5 ? 2 : 3;
          slotBands[flipIdx] = flipIdx === 2 ? [48, 128] : [-128, -48];
        }
        const armOrder = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);
        const placedX: number[] = [];
        this.staggerSwords = armOrder.map((armIdx, idx) => {
          const row = (armIdx % 3) as 0 | 1 | 2;
          const [lo, hi] = slotBands[idx];
          const rawOff = lo + Math.random() * (hi - lo);
          let targetX = this.x + rawOff;
          if (targetX < 44) targetX = this.x + Math.abs(rawOff) + 32;
          else if (targetX > WW() - 44) targetX = this.x - Math.abs(rawOff) - 32;
          targetX = clamp(targetX, 42, WW() - 42);
          for (let tries = 0; tries < 10; tries++) {
            const blocker = placedX.find((px) => Math.abs(px - targetX) < 34);
            if (blocker === undefined) break;
            const pushDir = targetX >= blocker ? 1 : -1;
            const shifted = targetX + pushDir * (36 - Math.abs(targetX - blocker));
            if (shifted >= 42 && shifted <= WW() - 42) targetX = shifted;
            else targetX = clamp(blocker - pushDir * 36, 42, WW() - 42);
          }
          placedX.push(targetX);
          const startY =
            gy -
            (row === 0
              ? 60 + Math.random() * 28
              : row === 1
                ? 46 + Math.random() * 24
                : 34 + Math.random() * 22);
          const tiltMag = 0.1 + Math.random() * 0.42;
          const tiltDir = Math.random() < 0.65 ? (targetX < this.x ? -1 : 1) : targetX < this.x ? 1 : -1;
          const startRot = tiltDir * tiltMag;
          const ox = this.x - this.facing * this.armHands[armIdx].x;
          const oy = this.armHands[armIdx].y + drop;
          const landT = 10 + Math.floor(Math.random() * 8);
          const recallStart = 292 + row * 6 + Math.floor(Math.random() * 5);
          return {
            armIdx,
            row,
            x: ox,
            y: oy,
            rot: this.weaponRots[armIdx],
            originX: ox,
            originY: oy,
            originRot: this.weaponRots[armIdx],
            startX: targetX,
            startY,
            startRot,
            landT,
            arcH: 24 + Math.random() * 26,
            hp: 210,
            maxHp: 210,
            hitFlash: 0,
            equipped: false,
            recallStart,
            recallEnd: recallStart + 20,
          };
        });
      }
      Sound.bossSlam();
      Effects.triggerHitStop(10, 7);
      const fp = this.getFatalPos ? this.getFatalPos() : { x: this.x, y: this.y - (this.phase === 2 ? 26 : 100) };
      Effects.addShockwave(fp.x, fp.y, '#ffe055', 130, 3);
      Effects.spawnFloatingText(
        fp.x,
        fp.y - 38,
        'STANCE BROKEN!! 致命チャンス！',
        '#ffe055',
        26
      );
    }
  },

  updatePosture(dt) {
    this._maxPosture = this.phase === 2 ? 300 : 240;
    if (this.state !== 'STAGGER') {
      this._fatalTaken = false;
      if ((this._postureDelay ?? 0) > 0) {
        this._postureDelay = Math.max(0, (this._postureDelay ?? 0) - dt);
      } else if ((this._posture ?? 0) > 0) {
        this._posture = Math.max(0, (this._posture ?? 0) - 0.16 * dt);
      }
    }
  },

  onHeavyFlinch(knockDir) {
    if (this.state === 'IDLE' || this.state === 'RECOVER' || this.state === 'MOVE') {
      this.vx = knockDir * (this.phase === 2 ? 2.0 : 0.8);
      this.hitFlash = 6;
    }
  },

  onFatalHit() {
    this._fatalTaken = true;
    this._posture = 0;
    if (this.phase === 2) {
      this.p2StaggerEngaged = true;
      this.p2StaggerEngageTimer = Math.max(this.p2StaggerEngageTimer, 225);
      this.stateTimer = Math.min(this.stateTimer ?? 0, 445);
    } else {
      this.stateTimer = Math.max(this.stateTimer ?? 0, 255);
    }
  },

  onHit(dmg, hitX, hitY, isCrit, label, targetRef, partId) {
    if (this.state === 'DEAD') return;

    if (partId && partId.startsWith('SWORD_') && targetRef && typeof targetRef === 'object') {
      const sw = targetRef as StaggerSword;
      if (!this.chippedSwords[sw.armIdx]) {
        sw.hp = Math.max(0, sw.hp - dmg);
        sw.hitFlash = 6;
        Sound.parry();
        if (sw.hp <= 0) Sound.hit(true);
        Effects.spawnParticles(sw.startX, GY() - 18, sw.hp <= 0 ? '#fbbf24' : '#e2e8f0', sw.hp <= 0 ? 18 : 8, 4.2, 2);
        Effects.addSparkLine(sw.startX, GY() - 18, (Math.random() - 0.5) * 1.4, 24, '#ffffff');
        if (sw.hp <= 0) {
          this.chippedSwords[sw.armIdx] = true;
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
          Effects.addShockwave(sw.startX, GY() - 16, '#fbbf24', 44, 2.5);
          Effects.spawnFloatingText(sw.startX, GY() - 36, '刃毀れ!! 攻撃-5%', '#fbbf24', 22);
        } else {
          Effects.spawnFloatingText(sw.startX, GY() - 28, `刀損傷 ${dmg}`, '#cbd5e1', 16);
        }
      }
      return;
    }

    if (partId && partId.startsWith('CLONE_') && targetRef && typeof targetRef === 'object') {
      const cl = targetRef as AshuraClone;
      cl.hp = Math.max(0, cl.hp - dmg);
      cl.hitFlash = 5;
      Sound.hit(isCrit);
      Effects.spawnParticles(hitX, hitY, '#d966ff', 10, 3.6, 2);
      Effects.spawnFloatingText(hitX, hitY - 8, cl.hp <= 0 ? '幻影消滅!' : `${dmg}`, '#e888ff', 18);
      if (cl.hp <= 0) {
        Effects.addShockwave(cl.x, cl.y - 42, '#c044ff', 38, 2);
      }
      return;
    }

    const isShinsokuDash =
      this.phase === 2 &&
      this.state === 'ATTACK' &&
      this.currentPattern === 'P2_SHINSOKU_IAI';
    if (isShinsokuDash) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
    }

    if (
      this.phase === 2 &&
      this.state !== 'STAGGER' &&
      this.state !== 'DEAD' &&
      this.state !== 'PHASE_CHANGE' &&
      this.kuzushiCd <= 0 &&
      this._lastPlayer &&
      this._lastPlayer.state !== 'ENGULFED' &&
      Math.random() < 0.05
    ) {
      this.triggerKuzushi(this._lastPlayer);
      return;
    }

    if (this.state === 'STAGGER') dmg = Math.round(dmg * 1.55);
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 5;
    Sound.hit(isCrit);
    Effects.spawnParticles(hitX, hitY, isCrit ? '#ffe066' : '#dd66ff', isCrit ? 14 : 8, 4, 2);
    Effects.spawnFloatingText(
      hitX + (Math.random() - 0.5) * 14,
      hitY - 8,
      label || (isShinsokuDash ? `${dmg} (軽減)` : `${dmg}${isCrit ? '!' : ''}`),
      isCrit ? '#ffdd44' : isShinsokuDash ? '#c4b5fd' : '#ffffff',
      isCrit ? 24 : 18
    );

    if (this.phase === 1 && this.hp <= this.maxHp * 0.52 && this.hp > 0) {
      // 第1形態という「檻」を保ったまま亀裂・崩壊シネマティックへ突入（156FでP2へ移行）
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      this.y = GY();
      this.jumpY = 0;
      this.vx = 0;
      this.vy = 0;
      this.comboLeft = 0;
      this.flameSwordAura = false;
      this.auraChargeTimer = 0;
      this.staggerSwords = [];
      this.unblockableStreak = 0;
      this.p2ChainQueue = [];
      this.p2Enraged = false;
      this.p2IaEnragedDelay = false;
      this.p2IaHoldDur = 0;
      this.p2GoukenEnraged = false;
      this.p2Pose = 'stand';
      this.katanaPose = 'IDLE';
      this.foldOpened = false;
      this.lowerPose = 'REST';
      this.waves = [];
      this.floatingSwords = [];
      this.thunders = [];
      this.floorSpears = [];
      this.crossLines = [];
      this.fissures = [];
      this.heavenBlasts = [];
      this.roarRings = [];
      this.bladeRibbons = [[], [], [], [], [], []];
      this.p1Afterimages = [];
      this.recentPatterns = [];
      this.armedWaveTimer = 0;
      this.shuraExecPhase = 'NONE';
      this.captureArms = [];
      this.cageShards = [];
      this._posture = 0;
      this._maxPosture = 300;
      this._postureDelay = 240;
      this.p2StaggerEngaged = false;
      this.p2StaggerEngageTimer = 0;

      Sound.guard();
      Sound.bossSlam();
      Effects.triggerHitStop(8, 7);
      Effects.triggerFlash(0.32, '#c084fc');
      Effects.addShockwave(this.x, GY() - 96, '#a855f7', 120, 2.5);
      Effects.spawnParticles(this.x, GY() - 96, '#d946ef', 22, 4.2, 2.0);
    }

    if (this.phase === 2 && !this.p2Enraged && this.hp <= this.maxHp * 0.25 && this.hp > 0) {
      this.p2Enraged = true;
      Sound.bossRoar();
      Sound.eyeFlash();
      Effects.triggerHitStop(10, 6);
      Effects.triggerFlash(0.38, '#f97316');
      Effects.addShockwave(this.x, GY() - 48, '#f97316', 180, 3.6);
      Effects.addShockwave(this.x, GY() - 48, '#fef08a', 120, 2.8);
      Effects.spawnParticles(this.x, GY() - 48, '#f97316', 32, 5.4, 2.2, -0.06);
      Effects.spawnParticles(this.x, GY() - 48, '#fde047', 20, 4.6, 1.9, -0.07);
      Effects.spawnFloatingText(this.x, GY() - 108, '修羅覚醒・紅蓮炎剣!!', '#fb923c', 26);
    }

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      this.flameSwordAura = false;
      this.staggerSwords = [];
      this.clones = [];
      this.captureArms = [];
      this.cageShards = [];
      this.shuraExecPhase = 'NONE';
      this.armedWaveTimer = 0;
      Effects.triggerSlowMo(50, 0.25);
      Effects.triggerFlash(0.7, '#ffffff');
      Effects.triggerHitStop(14, 8);
      Sound.ultimate(true);
      Effects.addShockwave(this.x, GY() - 44, '#ff66ff', 220, 4);
    }
  },

  onParried() {
    this.hitFlash = 5;
    let gain = 40;
    if (this.currentPattern === 'P1_SIX_ARM_FLURRY') gain = 36;
    else if (this.currentPattern === 'P1_HEAVEN_SLAM') gain = 46;
    else if (this.currentPattern === 'P1_DEMON_RUSH') {
      gain = 42;
      this.vx = -this.facing * 2.4;
    } else if (this.currentPattern === 'P2_SHINSOKU_IAI') {
      gain = 48;
      if (!this.p2IaDelayedFired) {
        this.p2IaDelayedFired = true;
        Effects.spawnFloatingText(this.x, this.y - 84, '瞬歩見切り!! +48', '#ffe055', 22);
      }
    } else if (this.currentPattern === 'P2_ROKUKAI_DANCE') {
      gain = (this.comboLeft ?? 1) === 1 ? 38 : 24;
    } else if (this.currentPattern === 'P2_SPACE_REND') {
      gain = 48;
    } else if (this.currentPattern === 'P2_SHURA_EXECUTION') {
      gain = 40;
    }
    this.addPosture!(gain);
  },

  chooseAttack(player) {
    this.facing = player.x < this.x ? -1 : 1;
    this.hitPlayerThisAttack = false;
    const dist = Math.abs(player.x - this.x);
    const inAir = player.y < GY() - 36;
    const forceYellow = this.unblockableStreak >= 2;

    if (this.phase === 1) {
      if (this.p1CloseTimer >= 72 && !forceYellow && this.lastPattern !== 'P1_CLOSE_PUNISH') {
        this.p1CloseTimer = 0;
        this.startPattern('P1_CLOSE_PUNISH', player);
        return;
      }

      let pool: string[] = [];
      if (inAir && Math.random() < 0.72) {
        pool = ['P1_ANTI_AIR_SWEEP', 'P1_BLADE_BARRAGE', 'P1_CROSS_SEAL'];
      } else if (dist < 130) {
        pool = [
          'P1_SIX_ARM_FLURRY',
          'P1_HEAVEN_SLAM',
          'P1_FLOOR_SPEARS',
          'P1_ROAR_SHOCKWAVE',
          'P1_ASHURA_THUNDER',
          'P1_CLOSE_PUNISH',
          'P1_RETREAT_LEAP',
        ];
      } else if (dist < 220) {
        pool = [
          'P1_HEAVEN_SLAM',
          'P1_GROUND_WAVE',
          'P1_DEMON_RUSH',
          'P1_BLADE_BARRAGE',
          'P1_ASHURA_THUNDER',
          'P1_FLOOR_SPEARS',
          'P1_CROSS_SEAL',
          'P1_RETREAT_LEAP',
        ];
      } else {
        pool = [
          'P1_DEMON_RUSH',
          'P1_GROUND_WAVE',
          'P1_BLADE_BARRAGE',
          'P1_GRAVITY_PALM',
          'P1_ASHURA_THUNDER',
          'P1_CROSS_SEAL',
        ];
      }

      if (forceYellow) {
        pool = pool.filter((p) => P1_TONES[p] === 'YELLOW');
        if (pool.length === 0) {
          pool = ['P1_SIX_ARM_FLURRY', 'P1_GROUND_WAVE', 'P1_DEMON_RUSH', 'P1_BLADE_BARRAGE', 'P1_RETREAT_LEAP'];
        }
      }
      // 直近3つの技を除外（候補が空になる場合のみ直近2→直近1へ段階緩和）
      let filtered = pool.filter((p) => !this.recentPatterns.includes(p));
      if (filtered.length === 0) filtered = pool.filter((p) => !this.recentPatterns.slice(-2).includes(p));
      if (filtered.length === 0) filtered = pool.filter((p) => p !== this.lastPattern);
      if (filtered.length === 0) filtered = pool;

      // 同条件内では剣技の抽選重みをやや高くする（剣技: 1.55 / 非剣技: 1.0）
      const totalWeight = filtered.reduce((sum, p) => sum + (P1_SWORD_SKILLS.has(p) ? 1.55 : 1.0), 0);
      let roll = Math.random() * totalWeight;
      let pick = filtered[filtered.length - 1] || 'P1_SIX_ARM_FLURRY';
      for (const p of filtered) {
        roll -= P1_SWORD_SKILLS.has(p) ? 1.55 : 1.0;
        if (roll <= 0) {
          pick = p;
          break;
        }
      }
      this.startPattern(pick, player);
      return;
    }

    // --------------------- PHASE 2: 万能武神AI（選りすぐり7大技） ---------------------
    const canSorcery = dist > 145;
    const recent2 = this.recentPatterns.slice(-2);
    const pickFromPool = (candidates: string[], fallback: string) => {
      let pool = candidates;
      if (forceYellow) pool = pool.filter((p) => P2_TONES[p] === 'YELLOW');
      let filtered = pool.filter((p) => !recent2.includes(p));
      if (filtered.length === 0) filtered = pool.filter((p) => p !== this.lastPattern);
      if (filtered.length === 0) filtered = pool;
      return filtered[Math.floor(Math.random() * filtered.length)] || fallback;
    };

    let pick = '';
    if (this.p2ChainQueue.length > 0) {
      pick = this.p2ChainQueue.shift()!;
      if (pick === 'P2_SORCERY_BARRAGE' && !canSorcery) {
        pick = 'P2_SPACE_REND';
      }
      if (forceYellow && P2_TONES[pick] !== 'YELLOW') {
        pick = 'P2_ROKUKAI_DANCE';
      }
    } else {
      if (
        this.shuraOkuriCd <= 0 &&
        this.captureArms.length === 0 &&
        dist >= 235 &&
        dist <= 520 &&
        !recent2.includes('P2_SHURA_EXECUTION') &&
        Math.random() < 0.34
      ) {
        pick = 'P2_SHURA_EXECUTION';
        this.shuraOkuriCd = 440;
      } else if (inAir) {
        const airPool = ['P2_SPACE_REND', 'P2_SHINSOKU_IAI'];
        if (canSorcery && !recent2.includes('P2_SORCERY_BARRAGE') && Math.random() < 0.6) {
          pick = 'P2_SORCERY_BARRAGE';
        } else {
          pick = pickFromPool(airPool, 'P2_SPACE_REND');
        }
      } else if (dist <= 132) {
        if (!forceYellow && player.state === 'PARRY' && !recent2.includes('P2_GOUKEN_BREAKER') && Math.random() < 0.36) {
          pick = 'P2_GOUKEN_BREAKER';
        } else {
          const pool = ['P2_ROKUKAI_DANCE', 'P2_SHINSOKU_IAI', 'P2_SPACE_REND'];
          if (!forceYellow) {
            pool.push('P2_HALO_SHOCK', 'P2_HALO_SHOCK', 'P2_KONGOU_SHATTER', 'P2_KONGOU_SHATTER', 'P2_GOUKEN_BREAKER');
            if (Math.random() < 0.45) pool.push('P2_SHIDEN_TENRAI');
          }
          pick = pickFromPool(pool, 'P2_ROKUKAI_DANCE');
        }
      } else {
        const pool = ['P2_SHINSOKU_IAI', 'P2_SPACE_REND'];
        if (canSorcery) pool.push('P2_SORCERY_BARRAGE');
        if (!forceYellow) pool.push('P2_SHIDEN_TENRAI');
        pick = pickFromPool(pool, 'P2_SHINSOKU_IAI');
      }
    }

    // 追撃連携抽選（追撃連携で出た神速居合からもさらに追撃が発生し得る）
    if (this.p2ChainQueue.length === 0) {
      if (pick === 'P2_SORCERY_BARRAGE' && Math.random() < 0.5) {
        this.p2ChainQueue = [Math.random() < 0.5 ? 'P2_SHINSOKU_IAI' : 'P2_SPACE_REND'];
      } else if (pick === 'P2_SHIDEN_TENRAI' && Math.random() < 0.5) {
        this.p2ChainQueue = [Math.random() < 0.5 ? 'P2_ROKUKAI_DANCE' : 'P2_SHINSOKU_IAI'];
      } else if (pick === 'P2_SHINSOKU_IAI' && Math.random() < 0.5) {
        this.p2ChainQueue = ['P2_GOUKEN_BREAKER'];
      } else if (pick === 'P2_ROKUKAI_DANCE' && Math.random() < 0.5) {
        this.p2ChainQueue = ['P2_HALO_SHOCK'];
      } else if (pick === 'P2_GOUKEN_BREAKER' && Math.random() < 0.5) {
        this.p2ChainQueue = ['P2_KONGOU_SHATTER'];
      } else if (pick === 'P2_HALO_SHOCK' && Math.random() < 0.3) {
        const r = Math.random();
        this.p2ChainQueue = [r < 0.4 ? 'P2_SORCERY_BARRAGE' : r < 0.8 ? 'P2_SHIDEN_TENRAI' : 'P2_SPACE_REND'];
      }
    }

    this.startPattern(pick, player);
  },

  startPattern(pick, player) {
    this.facing = player.x < this.x ? -1 : 1;
    this.hitPlayerThisAttack = false;
    this.p2Hidden = false;
    this.p2IaDelayedFired = false;
    this.p2IaEnragedDelay = false;
    this.p2IaHoldDur = 0;
    this.p2GoukenEnraged = false;
    this.currentPattern = pick;
    this.lastPattern = pick;
    this.recentPatterns = [...this.recentPatterns, pick].slice(-3);
    this.state = 'WINDUP';
    this.stateTimer = 0;

    const tone = (this.phase === 1 ? P1_TONES[pick] : P2_TONES[pick]) ?? 'YELLOW';
    this.currentTone = tone;
    if (tone === 'YELLOW') this.unblockableStreak = 0;
    else this.unblockableStreak++;

    this.zanreiDelayMode = false;

    if (pick === 'P1_SIX_ARM_FLURRY') {
      const count = 3 + Math.floor(Math.random() * 4);
      this.comboTotal = count;
      this.comboLeft = count;
    } else if (pick === 'P2_ROKUKAI_DANCE') {
      this.comboTotal = 6;
      this.comboLeft = 6;
    } else {
      this.comboTotal = 1;
      this.comboLeft = 1;
    }

    this.flameSwordAura =
      this.phase === 1 && P1_SWORD_SKILLS.has(pick) && Math.random() < 0.24;
    if (this.flameSwordAura) {
      this.auraChargeTimer = 30;
      this.auraChargeMax = 30;
      Sound.magicCast();
      Sound.eyeFlash();
      Effects.addShockwave(this.x, GY() - 96, '#f97316', 120, 3);
      Effects.spawnParticles(this.x, GY() - 92, '#f97316', 24, 4.6, 2.4, -0.06);
      Effects.spawnParticles(this.x, GY() - 92, '#fde047', 16, 4.0, 2.1, -0.07);
      Effects.spawnFloatingText(this.x, GY() - 168, '紅蓮炎纏!!', '#fb923c', 22);
    } else {
      this.auraChargeTimer = 0;
    }

    const chipMult = this.getP1DamageMult();

    const durMap: Record<string, number> = {
      P1_SIX_ARM_FLURRY: 24,
      P1_GROUND_WAVE: 26,
      P1_ANTI_AIR_SWEEP: 24,
      P1_HEAVEN_SLAM: 52,
      P1_DEMON_RUSH: 24,
      P1_BLADE_BARRAGE: 24,
      P1_ASHURA_THUNDER: 22,
      P1_GRAVITY_PALM: 28,
      P1_FLOOR_SPEARS: 26,
      P1_CROSS_SEAL: 30,
      P1_ROAR_SHOCKWAVE: 28,
      P1_CLOSE_PUNISH: 28,
      P1_RETREAT_LEAP: 22,
      P2_SHINSOKU_IAI: 21,
      P2_ROKUKAI_DANCE: 24,
      P2_HALO_SHOCK: 22,
      P2_SORCERY_BARRAGE: 24,
      P2_SPACE_REND: 22,
      P2_GOUKEN_BREAKER: 29,
      P2_KONGOU_SHATTER: 30,
      P2_SHIDEN_TENRAI: 20,
      P2_SHURA_EXECUTION: 22,
      P2_KUZUSHI: 4,
    };
    this.windupTargetDur = durMap[pick] ?? 20;

    if (pick === 'P2_SHINSOKU_IAI') {
      const closePass = Math.abs(player.x - this.x) < 115;
      const destSide = closePass ? this.facing : -this.facing;
      this.p2BlinkTargetX = clamp(player.x + destSide * 44, 54, WW() - 54);
      if (this.phase === 2 && this.p2Enraged) {
        this.p2IaEnragedDelay = true;
        this.p2IaHoldDur = Math.floor(Math.random() * 181);
        this.windupTargetDur = 18 + this.p2IaHoldDur + 16;
      }
    } else if (pick === 'P2_GOUKEN_BREAKER' && this.phase === 2 && this.p2Enraged) {
      this.p2GoukenEnraged = true;
    }

    if (pick === 'P1_BLADE_BARRAGE') {
      this.floatingSwords = [];
      const cmdArms = [0, 1, 4];
      const spawnAngs = [-1.08, -0.52, 0.04];
      const fsDmg = Math.max(1, Math.round(30 * chipMult));
      for (let i = 0; i < 3; i++) {
        const ang = spawnAngs[i];
        this.floatingSwords.push({
          x: clamp(this.x - this.facing * 52 + Math.cos(ang) * 58, 70, WW() - 70),
          y: GY() - 160 + Math.sin(ang) * 56,
          vx: 0,
          vy: 0,
          dmg: fsDmg,
          delay: 24 + i * 18,
          launched: false,
          reflected: false,
          life: 200,
          ang: 0,
          armIdx: cmdArms[i],
        });
      }
      this.swordCmdArm = -1;
      this.swordCmdTimer = 0;
    } else if (pick === 'P2_SORCERY_BARRAGE') {
      this.floatingSwords = [];
      const offsets = [
        { ox: -56, oy: -124, delay: 38, arm: 4 },
        { ox: 52, oy: -136, delay: 50, arm: 1 },
        { ox: -82, oy: -94, delay: 62, arm: 4 },
      ];
      offsets.forEach((cfg, idx) => {
        this.floatingSwords.push({
          x: clamp(this.x + cfg.ox, 44, WW() - 44),
          y: GY() + cfg.oy,
          vx: 0,
          vy: 0,
          dmg: 26,
          delay: cfg.delay,
          launched: false,
          reflected: false,
          life: 240,
          ang: 0,
          armIdx: cfg.arm,
          isRed: this.p2Enraged && idx === 0,
        });
      });
      Sound.magicCast();
    } else if (pick === 'P2_SPACE_REND') {
      const cx1 = clamp(player.x, 120, WW() - 120);
      this.crossLines = [
        { x1: cx1 - 170, y1: GY() - 195, x2: cx1 + 170, y2: GY() + 10, timer: -4, hitDone: false, dmg: 24, isFlameAura: true },
        { x1: cx1 + 170, y1: GY() - 195, x2: cx1 - 170, y2: GY() + 10, timer: -4, hitDone: false, dmg: 24, isFlameAura: false },
      ];
      if (this.p2Enraged) {
        let cx2 = clamp(player.x - 108, 85, WW() - 85);
        let cx3 = clamp(player.x + 108, 85, WW() - 85);
        if (Math.abs(cx2 - cx1) < 55) cx2 = clamp(cx1 + 195, 85, WW() - 85);
        if (Math.abs(cx3 - cx1) < 55) cx3 = clamp(cx1 - 195, 85, WW() - 85);
        this.crossLines.push(
          { x1: cx2 - 140, y1: GY() - 195, x2: cx2 + 140, y2: GY() + 10, timer: -10, hitDone: false, dmg: 24, isFlameAura: true },
          { x1: cx2 + 140, y1: GY() - 195, x2: cx2 - 140, y2: GY() + 10, timer: -10, hitDone: false, dmg: 24, isFlameAura: false },
          { x1: cx3 - 140, y1: GY() - 195, x2: cx3 + 140, y2: GY() + 10, timer: -16, hitDone: false, dmg: 24, isFlameAura: true },
          { x1: cx3 + 140, y1: GY() - 195, x2: cx3 - 140, y2: GY() + 10, timer: -16, hitDone: false, dmg: 24, isFlameAura: false }
        );
      }
      Sound.magicCast();
    } else if (pick === 'P1_ASHURA_THUNDER') {
      this.thunders = [];
      const thDmg = Math.max(1, Math.round(30 * chipMult));
      const strikes: Array<{ off: number; delay: number }> = [
        { off: -152, delay: 0 },
        { off: 152, delay: 4 },
        { off: -76, delay: 13 },
        { off: 76, delay: 17 },
        { off: 0, delay: 27 },
      ];
      for (const st of strikes) {
        const tx = Math.max(40, Math.min(WW() - 40, player.x + st.off));
        this.thunders.push({ x: tx, dmg: thDmg, timer: -st.delay, hitDone: false });
      }
      this.thunderCmdTimer = 0;
    } else if (pick === 'P1_FLOOR_SPEARS') {
      const spDmg = Math.max(1, Math.round(20 * chipMult));
      for (let i = -2; i <= 2; i++) {
        const sx = Math.max(48, Math.min(WW() - 48, player.x + i * 68));
        this.floorSpears.push({ x: sx, dmg: spDmg, timer: -Math.abs(i) * 4, hitCd: 0, idx: i });
      }
    } else if (pick === 'P1_CROSS_SEAL') {
      const cx = Math.max(120, Math.min(WW() - 120, player.x));
      const clDmg = Math.max(1, Math.round(32 * (this.flameSwordAura ? 1.5 : 1) * chipMult));
      this.crossLines = [
        { x1: cx - 180, y1: GY() - 190, x2: cx + 180, y2: GY() + 10, timer: -2, hitDone: false, dmg: clDmg, isFlameAura: this.flameSwordAura },
        { x1: cx + 180, y1: GY() - 190, x2: cx - 180, y2: GY() + 10, timer: -2, hitDone: false, dmg: clDmg, isFlameAura: this.flameSwordAura },
        { x1: Math.max(20, cx - 220), y1: GY() - 32, x2: Math.min(WW() - 20, cx + 220), y2: GY() - 32, timer: -14, hitDone: false, dmg: clDmg, isFlameAura: this.flameSwordAura },
      ];
    } else if (pick === 'P1_ROAR_SHOCKWAVE') {
      this.roarRings = [];
    }

    if (!this.flameSwordAura && !this.p2IaEnragedDelay) {
      if (pick === 'P2_SHURA_EXECUTION') {
        Sound.bossRoar();
      } else {
        Sound.bossWarn(tone !== 'YELLOW');
      }
    }
  },

  triggerKuzushi(player) {
    this.kuzushiCd = 165;
    this.playerCarelessSwingCount = 0;
    this.facing = player.x < this.x ? -1 : 1;
    this.p2ChainQueue = [];
    this.p2Hidden = false;
    this.shuraExecPhase = 'NONE';
    for (const ca of this.captureArms) ca.state = 'RETURNING';
    this.state = 'WINDUP';
    this.currentPattern = 'P2_KUZUSHI';
    this.currentTone = 'PURPLE';
    this.windupTargetDur = 4;
    this.stateTimer = 0;
    this.katanaPose = 'PARRY';
    this.vx = 0;

    if (player.forceGuardBreak) {
      player.forceGuardBreak(-this.facing, 13, '見切り・崩し！！', 0);
    }
    const cx = this.x + this.facing * 14;
    const cy = GY() - 48;
    Sound.parry();
    Sound.eyeFlash();
    Effects.triggerZoom(1.26, 38);
    Effects.triggerHitStop(16, 10);
    Effects.triggerImpactFrame(2);
    Effects.triggerSlowMo(34, 0.34);
    Effects.triggerFlash(0.42, '#eab308');
    Effects.addShockwave(cx, cy, '#ffe055', 112, 3.5);
    Effects.addShockwave(cx, cy, '#d946ef', 82, 3);
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2 + 0.2;
      Effects.addSparkLine(cx, cy, ang, 34 + Math.random() * 18, k % 2 === 0 ? '#ffe055' : '#e879f9');
    }
  },

  update(dt, player) {
    this._lastPlayer = player;
    this.breathPhase = (this.breathPhase ?? 0) + 0.06 * dt;
    const isRitualFastSpin =
      this.phase === 1 &&
      (this.state === 'WINDUP' || this.state === 'ATTACK') &&
      (this.currentPattern === 'P1_ASHURA_THUNDER' || this.currentPattern === 'P1_ROAR_SHOCKWAVE');
    const isShinsokuHaloSpin =
      this.phase === 2 &&
      this.state === 'WINDUP' &&
      (this.currentPattern === 'P2_SHINSOKU_IAI' || this.currentPattern === 'P2_HALO_SHOCK');
    const isPhaseSpin =
      this.state === 'PHASE_CHANGE' &&
      this.phase === 1 &&
      (this.stateTimer ?? 0) >= 84 &&
      (this.stateTimer ?? 0) < 134;
    this.haloAngle +=
      (isShinsokuHaloSpin
        ? 1.15
        : isPhaseSpin
          ? 0.24
          : isRitualFastSpin
            ? 0.11
            : this.state === 'ATTACK'
              ? 0.055
              : this.state === 'STAGGER'
                ? 0.008
                : 0.018) * dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 6.5 * dt);
    if (this.shuraOkuriCd > 0) this.shuraOkuriCd = Math.max(0, this.shuraOkuriCd - dt);
    if (this.kuzushiCd > 0) this.kuzushiCd = Math.max(0, this.kuzushiCd - dt);
    if (this.armedWaveTimer > 0) this.armedWaveTimer = Math.max(0, this.armedWaveTimer - dt);
    if (this.swordCmdTimer > 0) this.swordCmdTimer = Math.max(0, this.swordCmdTimer - dt);
    if (this.thunderCmdTimer > 0) this.thunderCmdTimer = Math.max(0, this.thunderCmdTimer - dt);
    if (
      this.phase === 1 &&
      this.flameSwordAura &&
      (this.state === 'WINDUP' || this.state === 'ATTACK') &&
      Math.random() < 0.72 * dt
    ) {
      const fx = this.x + (Math.random() - 0.5) * 140;
      const fy = GY() - 45 - Math.random() * 115;
      Effects.spawnParticles(fx, fy, Math.random() < 0.55 ? '#f97316' : '#fde047', 1, 1.9, 1.6, -0.07);
    } else if (
      this.phase === 2 &&
      this.p2Enraged &&
      !this.p2Hidden &&
      this.state !== 'DEAD' &&
      this.state !== 'PHASE_CHANGE' &&
      Math.random() < 0.52 * dt
    ) {
      const fx = this.x + (Math.random() - 0.5) * 64;
      const fy = this.y - 24 - Math.random() * 68;
      Effects.spawnParticles(fx, fy, Math.random() < 0.58 ? '#f97316' : '#fde047', 1, 1.6, 1.4, -0.06);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= 0.075 * dt;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.p1Afterimages.length - 1; i >= 0; i--) {
      this.p1Afterimages[i].alpha -= 0.072 * dt;
      if (this.p1Afterimages[i].alpha <= 0) this.p1Afterimages.splice(i, 1);
    }
    for (let a = 0; a < 6; a++) {
      const rib = this.bladeRibbons[a];
      for (let i = rib.length - 1; i >= 0; i--) {
        rib[i].life -= dt;
        if (rib[i].life <= 0) rib.splice(i, 1);
      }
    }
    for (let i = this.floorCracks.length - 1; i >= 0; i--) {
      this.floorCracks[i].life += dt;
      if (this.floorCracks[i].life >= this.floorCracks[i].maxLife) this.floorCracks.splice(i, 1);
    }
    for (let i = this.groundChunks.length - 1; i >= 0; i--) {
      const gc = this.groundChunks[i];
      gc.x += gc.vx * dt;
      gc.y += gc.vy * dt;
      gc.vy += 0.25 * dt;
      gc.life += dt;
      if (gc.y > GY() + 4 || gc.life >= gc.maxLife) this.groundChunks.splice(i, 1);
    }
    for (let i = this.cageShards.length - 1; i >= 0; i--) {
      const cs = this.cageShards[i];
      cs.x += cs.vx * dt;
      cs.y += cs.vy * dt;
      cs.vy += 0.23 * dt;
      cs.rot += cs.vrot * dt;
      cs.life += dt;
      if (cs.y >= GY() - 2) {
        if (cs.bounces < 2 && Math.abs(cs.vy) > 1.2) {
          cs.y = GY() - 2;
          cs.vy = -Math.abs(cs.vy) * 0.34;
          cs.vx *= 0.68;
          cs.vrot *= 0.55;
          cs.bounces++;
          Effects.spawnParticles(cs.x, GY() - 2, '#94a3b8', 2, 1.8, 1.2, 0.08);
        } else {
          cs.y = GY() - 2;
          cs.vy = 0;
          cs.vx *= Math.pow(0.78, dt);
          cs.vrot *= Math.pow(0.6, dt);
        }
      }
      if (cs.life >= cs.maxLife) this.cageShards.splice(i, 1);
    }

    // 死亡演出
    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.y = Math.min(GY(), this.y + 1.5 * dt);
      const deadY = this.phase === 2 ? GY() - 44 : GY() - 28;
      if (Math.random() < 0.72) Effects.spawnParticles(this.x + (Math.random() - 0.5) * 54, deadY, '#dd55ff', 5, 3.4, 2);
      if ((prevT < 40 && curT >= 40) || (prevT < 80 && curT >= 80) || (prevT < 118 && curT >= 118)) {
        const isFinal = curT >= 118;
        Sound.ultimate(isFinal);
        Effects.shakeMag = Math.max(Effects.shakeMag, isFinal ? 10 : 5);
        Effects.addShockwave(this.x, deadY, isFinal ? '#ffffff' : '#ff3388', isFinal ? 230 : 120, isFinal ? 4 : 2.5);
        Effects.spawnParticles(this.x, deadY, isFinal ? '#ffe0ff' : '#cc44ff', isFinal ? 42 : 18, 5.2, 2.4);
        if (isFinal) {
          Effects.triggerFlash(0.48, '#ee88ff');
          Effects.triggerZoom(1.12, 18);
        }
      }
      return;
    }

    const p2 = this.phase === 2;
    const isAuraCharging = this.state === 'WINDUP' && this.auraChargeTimer > 0;
    if (isAuraCharging) {
      const prevCharge = this.auraChargeTimer;
      this.auraChargeTimer = Math.max(0, this.auraChargeTimer - dt);
      this.stateTimer = 0;
      if (Math.random() < 0.9 * dt) {
        for (let armI = 0; armI < 6; armI++) {
          if (Math.random() < 0.45) {
            const hx = this.x - this.facing * this.armHands[armI].x;
            const hy = this.armHands[armI].y + Math.round(this.bodyDropY - this.jumpY);
            Effects.spawnParticles(hx, hy, Math.random() < 0.5 ? '#ef4444' : '#fde047', 1, 2.8, 1.8, -0.07);
          }
        }
      }
      if (prevCharge > 0 && this.auraChargeTimer <= 0) {
        Sound.bossWarn(this.currentTone !== 'YELLOW');
      }
    } else {
      this.stateTimer = (this.stateTimer ?? 0) + dt;
    }
    const t = this.stateTimer;

    // P1 / P2 リアルタイム検知フック
    if (!p2 && this.state !== 'PHASE_CHANGE' && this.state !== 'STAGGER') {
      const distP1 = Math.abs(player.x - this.x);
      if (distP1 < 105 && player.y >= GY() - 75) {
        this.p1CloseTimer += dt;
      } else {
        this.p1CloseTimer = Math.max(0, this.p1CloseTimer - dt * 1.2);
      }
      this.prevPlayerAttacking = player.state === 'ATTACK';
    } else if (p2 && this.state !== 'PHASE_CHANGE' && this.state !== 'STAGGER') {
      const dist = Math.abs(player.x - this.x);
      if (dist <= 48 && Math.abs(player.y - GY()) < 26 && this.shuraOkuriCd <= 0) {
        this.shuraOkuriCampTimer += dt;
      } else {
        this.shuraOkuriCampTimer = Math.max(0, this.shuraOkuriCampTimer - dt * 1.4);
      }

      const inGrabHeight = player.y >= GY() - 46;
      const crossedHorizontal =
        (this.prevPlayerX - this.x) * (player.x - this.x) < 0 && Math.abs(player.x - this.x) < 56;
      const dashPassThrough = player.state === 'DASH' && inGrabHeight && crossedHorizontal;
      const wireRushIntoBody =
        player.state === 'WIRE' &&
        Math.hypot(player.x - this.x, player.y - 12 - (this.y - 34)) < 50 &&
        Math.abs(player.vx) + Math.abs(player.vy) > 4;

      if (
        (dashPassThrough || wireRushIntoBody) &&
        (this.state === 'IDLE' || this.state === 'MOVE' || this.state === 'RECOVER') &&
        this.unblockableStreak < 2
      ) {
        this.p2ChainQueue = [];
        this.startPattern('P2_GOUKEN_BREAKER', player);
      }

      this.prevPlayerAttacking = player.state === 'ATTACK';
    } else {
      this.prevPlayerAttacking = player.state === 'ATTACK';
    }
    this.prevPlayerX = player.x;

    // ステートマシン
    if (this.state === 'IDLE') {
      this.flameSwordAura = false;
      this.auraChargeTimer = 0;
      this.p2Hidden = false;
      this.facing = player.x < this.x ? -1 : 1;
      this.y = lerp(this.y, GY(), 0.2);
      this.vx *= 0.8;
      this.p2Pose = 'stand';
      this.katanaPose = 'IDLE';
      this.foldOpened = false;
      this.lowerPose = 'REST';
      const waitDur = p2 ? (this.p2ChainQueue.length > 0 ? 2 : 34) : 26;
      if (t > waitDur) {
        if (p2 && this.p2ChainQueue.length === 0 && Math.abs(player.x - this.x) > 155 && Math.random() < 0.52) {
          // 強者感ある堂々とした歩き移動
          this.state = 'MOVE';
          this.stateTimer = 0;
        } else if (!p2 && Math.abs(player.x - this.x) > 210 && Math.random() < 0.45) {
          this.state = 'MOVE';
          this.stateTimer = 0;
        } else {
          this.chooseAttack(player);
        }
      }
    } else if (this.state === 'MOVE') {
      const dir = player.x < this.x ? -1 : 1;
      this.facing = dir;
      this.x = Math.max(50, Math.min(WW() - 50, this.x + dir * (p2 ? 1.3 : 2.1) * dt));
      if (!p2) {
        this.walkCycle += 0.14 * dt;
        if (Math.random() < 0.35 * dt) {
          Effects.spawnParticles(this.x - this.facing * 12 + (Math.random() - 0.5) * 38, GY() - 8, '#a855f7', 1, 1.4, 1.2, -0.02);
        }
      } else {
        this.walkCycle += 0.085 * dt;
      }
      if (Math.abs(player.x - this.x) < (p2 ? 124 : 155) || t > (p2 ? 48 : 34)) {
        this.chooseAttack(player);
      }
    } else if (this.state === 'PHASE_CHANGE') {
      const prevT = t - dt;
      const gy = GY();
      this.y = gy;
      this.jumpY = 0;
      this.vx = 0;
      this.vy = 0;

      // 第1幕 (0..84F): 檻の亀裂・内圧漏れ
      if (t < 84) {
        Effects.targetZoom = lerp(1.04, 1.15, t / 84);
        Effects.zoomTimer = 4;
        Effects.zoomAnchorY = 0.62;
        this.haloScale = 1.0 + Math.sin(t * 0.55) * 0.035;
        this.haloAlpha = 1;

        if ((prevT < 18 && t >= 18) || (prevT < 44 && t >= 44) || (prevT < 70 && t >= 70)) {
          const heavy = t >= 44;
          Sound.hit(heavy);
          Sound.guard();
          if (t >= 70) {
            Sound.bossWarn(true);
            Effects.triggerFlash(0.18, '#ff2266');
          }
          Effects.shakeMag = Math.max(Effects.shakeMag, t >= 70 ? 6.5 : t >= 44 ? 5.2 : 4);
          const cy = t >= 44 && t < 70 ? gy - 148 : gy - 96;
          Effects.addShockwave(this.x, cy, t >= 70 ? '#ff2266' : '#d946ef', t >= 70 ? 120 : 88, 2.2);
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + t * 0.17;
            Effects.addSparkLine(this.x, cy, ang, 18 + Math.random() * 14, t >= 70 ? '#ffe055' : '#e879f9');
          }
          Effects.spawnParticles(this.x, cy, t >= 70 ? '#ff3388' : '#c084fc', 14, 3.8, 1.9, -0.03);
        }

        if (Math.random() < 0.72 * dt) {
          Effects.spawnParticles(
            this.x + (Math.random() - 0.5) * 68,
            gy - 75 - Math.random() * 82,
            Math.random() < 0.45 ? '#ff3388' : '#a855f7',
            1,
            2.2,
            1.6,
            -0.06
          );
        }
      } else if (t < 156) {
        // 第2幕 (84..156F): 臨界膨張 → 内圧収束の静寂
        if (t < 134) {
          const p = (t - 84) / 50;
          Effects.targetZoom = lerp(1.15, 1.24, p);
          Effects.zoomTimer = 4;
          Effects.zoomAnchorY = 0.64;
          this.haloScale = 1.02 + Math.sin(t * 0.9) * 0.1;

          if ((prevT < 96 && t >= 96) || (prevT < 116 && t >= 116)) {
            Sound.hit(true);
            Sound.guard();
            Effects.shakeMag = Math.max(Effects.shakeMag, 7.5);
            Effects.addShockwave(this.x, gy - 98, '#ff2266', 148, 2.8);
            Effects.spawnParticles(this.x, gy - 98, '#ffffff', 16, 4.6, 2.0, -0.02);
            for (let k = 0; k < 8; k++) {
              const ang = (k / 8) * Math.PI * 2 + 0.25;
              Effects.addSparkLine(this.x, gy - 98, ang, 24 + Math.random() * 18, k % 2 === 0 ? '#ffffff' : '#ff3388');
            }
          }
          if (Math.random() < 0.88 * dt) {
            Effects.spawnParticles(
              this.x + (Math.random() - 0.5) * 86,
              gy - 60 - Math.random() * 98,
              Math.random() < 0.4 ? '#ffffff' : '#ff2266',
              1,
              3.4,
              1.8,
              -0.05
            );
          }
        } else {
          // 134..156F: 破砕直前、すべてが中心へ凝縮するタメ
          const ip = clamp((t - 134) / 22, 0, 1);
          Effects.targetZoom = lerp(1.24, 1.27, ip);
          Effects.zoomTimer = 4;
          Effects.zoomAnchorY = 0.65;
          this.haloScale = lerp(1.06, 0.5, ip);
          this.haloAngle -= 0.12 * dt;
          if (prevT < 134 && t >= 134) {
            Sound.magicCast();
          }
          if (Math.random() < 0.9 * dt) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 92 * (1 - ip * 0.78) + 10;
            Effects.spawnParticles(
              this.x + Math.cos(ang) * rad,
              gy - 96 + Math.sin(ang) * rad * 0.85,
              Math.random() < 0.5 ? '#ff3388' : '#e879f9',
              2,
              1.4,
              1.7,
              0
            );
          }
        }
      } else if (t < 198) {
        // 第3幕 (156..198F): 檻の完全崩壊＋白黒反転インパクト＋第2形態出現
        if (prevT < 156 && t >= 156) {
          this.phase = 2;
          this.p2Pose = 'kneel';
          this.katanaPose = 'IDLE';
          this.foldOpened = false;
          this.lowerPose = 'REST';
          this.p2Hidden = false;
          this.snapP2Rig();
          this.haloAlpha = 0.25;
          this.haloScale = 0.68;
          for (let i = 0; i < this.p2Scarf.length; i++) {
            this.p2Scarf[i].x -= i * 1.4;
            this.p2Scarf[i].y -= 6 + i * 1.5;
          }

          Effects.triggerImpactFrame(4);
          Effects.triggerHitStop(5, 13);
          Effects.triggerFlash(0.78, '#ffffff');
          Sound.bossSlam();
          Sound.ultimate(true);
          Sound.parry();

          Effects.addShockwave(this.x, gy - 82, '#ffffff', 280, 4.5);
          Effects.addShockwave(this.x, gy - 82, '#ff2266', 210, 3.5);
          Effects.spawnParticles(this.x, gy - 82, '#ff3388', 36, 6.2, 2.4, 0.04);
          Effects.spawnParticles(this.x, gy - 82, '#1e1b4b', 24, 5.2, 2.6, 0.06);
          for (let k = 0; k < 18; k++) {
            const ang = (k / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
            Effects.addSparkLine(this.x, gy - 86, ang, 34 + Math.random() * 28, k % 2 === 0 ? '#ffffff' : '#ff3388');
          }

          // 第1形態「檻」の装甲・兜・角・大太刀破片を生成して爆散させる
          const shards: CageShard[] = [];
          const pushShard = (
            kind: CageShard['kind'],
            ox: number,
            oy: number,
            vx: number,
            vy: number,
            w: number,
            h: number,
            color: string,
            edgeColor: string
          ) => {
            shards.push({
              x: this.x + ox,
              y: gy + oy,
              vx,
              vy,
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 0.38,
              w,
              h,
              kind,
              color,
              edgeColor,
              bounces: 0,
              life: 0,
              maxLife: 105 + Math.random() * 30,
            });
          };
          // 兜・角・仮面片
          pushShard('HORN', -14, -152, -3.6, -6.2, 12, 4, '#f5d061', '#78350f');
          pushShard('HORN', 14, -152, 3.8, -6.4, 12, 4, '#f5d061', '#78350f');
          pushShard('MASK', -6, -140, -2.5, -5.2, 9, 7, '#2d164a', '#e879f9');
          pushShard('MASK', 8, -138, 2.7, -4.8, 9, 7, '#1c1033', '#ff3388');
          pushShard('MASK', -2, -134, -1.2, -5.8, 7, 5, '#e879f9', '#ffffff');
          pushShard('MASK', 4, -130, 1.5, -4.6, 8, 5, '#2d164a', '#a855f7');
          // 巨大大袖・胴鎧片
          pushShard('PAULDRON', -42, -112, -5.8, -4.2, 15, 9, '#1c1033', '#a855f7');
          pushShard('PAULDRON', 42, -112, 5.8, -4.4, 15, 9, '#1c1033', '#a855f7');
          pushShard('PAULDRON', -36, -90, -4.5, -2.8, 12, 8, '#2e1065', '#c084fc');
          pushShard('PAULDRON', 36, -90, 4.6, -3.0, 12, 8, '#2e1065', '#c084fc');
          for (let k = 0; k < 8; k++) {
            const side = k % 2 === 0 ? -1 : 1;
            pushShard(
              'ARMOR',
              side * (12 + Math.random() * 24),
              -62 - Math.random() * 52,
              side * (2.2 + Math.random() * 4.4),
              -2.2 - Math.random() * 4.2,
              7 + Math.round(Math.random() * 5),
              5 + Math.round(Math.random() * 4),
              k % 3 === 0 ? '#241442' : '#110a24',
              k % 2 === 0 ? '#9333ea' : '#581c87'
            );
          }
          // 封印コア破片
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + 0.4;
            pushShard('CORE_SEAL', Math.cos(a) * 10, -96 + Math.sin(a) * 10, Math.cos(a) * 4.2, Math.sin(a) * 3.5 - 2.6, 6, 6, '#ff2266', '#ffffff');
          }
          // 6本の巨大日本刀の砕けた刀身片
          for (let k = 0; k < 12; k++) {
            const side = k < 6 ? -1 : 1;
            pushShard(
              'BLADE',
              side * (42 + (k % 3) * 18),
              -42 - (k % 3) * 32,
              side * (3.4 + Math.random() * 4.8),
              -2.6 - Math.random() * 4.5,
              14 + Math.round(Math.random() * 6),
              3,
              '#cbd5e1',
              k % 2 === 0 ? '#e879f9' : '#64748b'
            );
          }
          this.cageShards = shards;
        }

        Effects.targetZoom = 1.22;
        Effects.zoomTimer = 6;
        Effects.zoomAnchorY = 0.69;
        this.haloAlpha = lerp(this.haloAlpha, 0.9, 0.12 * dt);
        this.haloScale = lerp(this.haloScale, 1.0, 0.14 * dt);
        if (Math.random() < 0.35 * dt) {
          Effects.spawnParticles(
            this.x + (Math.random() - 0.5) * 68,
            gy - 12 - Math.random() * 54,
            Math.random() < 0.4 ? '#ff3388' : '#312e81',
            1,
            1.4,
            1.5,
            -0.04
          );
        }
      } else if (t < 300) {
        // 第4幕 (198..300F): 強者の余裕（咆哮なし・静かな立ち上がりと眼光一閃）
        this.haloAlpha = 1;
        this.haloScale = lerp(this.haloScale, 1.0, 0.15 * dt);
        if (t >= 204) {
          this.p2Pose = 'stand';
        }
        if (prevT < 226 && t >= 226) {
          Sound.eyeFlash();
          const ex = this.x + this.facing * 2;
          const ey = gy - 88;
          Effects.addSparkLine(ex, ey, 0, 26, '#ffe055');
          Effects.addSparkLine(ex, ey, Math.PI, 26, '#ff3388');
        }
        if (t < 266) {
          Effects.targetZoom = 1.2;
          Effects.zoomTimer = 4;
          Effects.zoomAnchorY = 0.7;
        } else {
          Effects.targetZoom = 1.0;
          Effects.zoomTimer = 0;
        }
      } else {
        this.phase = 2;
        this.p2Pose = 'stand';
        this.katanaPose = 'IDLE';
        this.foldOpened = false;
        this.lowerPose = 'REST';
        this.cageShards = [];
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'STAGGER') {
      const prevT = t - dt;
      this.x = Math.max(40, Math.min(WW() - 40, this.x + this.vx * dt));
      this.y = lerp(this.y, GY(), 0.25);
      this.jumpY = lerp(this.jumpY, 0, 0.28);
      this.vx *= 0.85;
      this.p2Pose = 'kneel';
      this.foldOpened = true;
      if (!p2 && this.staggerSwords.length > 0) {
        for (const sw of this.staggerSwords) {
          if (sw.hitFlash > 0) sw.hitFlash = Math.max(0, sw.hitFlash - dt);
          if (t < sw.landT) {
            const fp = clamp(t / sw.landT, 0, 1);
            const fe = 1 - Math.pow(1 - fp, 2);
            sw.x = lerp(sw.originX, sw.startX, fe);
            sw.y = lerp(sw.originY, sw.startY, fe) - Math.sin(fp * Math.PI) * sw.arcH;
            sw.rot = lerp(sw.originRot, sw.startRot, fe);
          } else if (prevT < sw.landT && t >= sw.landT) {
            sw.x = sw.startX;
            sw.y = sw.startY;
            sw.rot = sw.startRot;
            Effects.spawnParticles(sw.startX, GY() - 3, '#a855f7', 6, 2.8, 1.6, 0.05);
          } else if (t < sw.recallStart) {
            sw.x = sw.startX;
            sw.y = sw.startY;
            sw.rot = sw.startRot;
          } else if (!sw.equipped) {
            if (prevT < sw.recallStart && t >= sw.recallStart) {
              Effects.spawnParticles(sw.startX, GY() - 4, '#c084fc', 8, 2.8, 1.6, 0.04);
            }
            const rp = clamp((t - sw.recallStart) / (sw.recallEnd - sw.recallStart), 0, 1);
            const re = 1 - Math.pow(1 - rp, 2.2);
            const hx = this.x - this.facing * this.armHands[sw.armIdx].x;
            const hy = this.armHands[sw.armIdx].y + Math.round(this.bodyDropY);
            sw.x = lerp(sw.startX, hx, re);
            sw.y = lerp(sw.startY, hy, re) - Math.sin(rp * Math.PI) * 28;
            sw.rot = lerp(sw.startRot, this.weaponRots[sw.armIdx], re);
            if (t >= sw.recallEnd) {
              sw.equipped = true;
              Sound.swordSwing();
              Effects.spawnParticles(hx, hy, '#e879f9', 6, 2.4, 1.5);
            }
          }
        }
      }
      if (p2) {
        if (!this.p2StaggerEngaged && Math.abs(player.x - this.x) <= 135) {
          this.p2StaggerEngaged = true;
        }
        if (this.p2StaggerEngaged) {
          this.p2StaggerEngageTimer += dt;
        }
      }
      if (p2 ? this.p2StaggerEngageTimer >= 300 || t >= 520 : t > 330) {
        this.staggerSwords = [];
        this.p2StaggerEngaged = false;
        this.p2StaggerEngageTimer = 0;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      if (this.auraChargeTimer > 0) {
        this.p2Pose = 'stand';
      } else {
        const pat = this.currentPattern;
        if (pat === 'P2_SHINSOKU_IAI') {
          this.p2Pose = 'crouch';
          this.katanaPose = 'SHEATHE';
          if (this.p2IaEnragedDelay) {
            const prevT = t - dt;
            const teleStart = 18 + this.p2IaHoldDur;
            if (t >= 18 && t < teleStart && Math.random() < 0.45 * dt) {
              Effects.spawnParticles(this.x + (Math.random() - 0.5) * 32, GY() - 28 - Math.random() * 24, '#f97316', 1, 1.6, 1.4, -0.05);
            }
            if (prevT < teleStart && t >= teleStart) {
              this.facing = player.x < this.x ? -1 : 1;
              const closePass = Math.abs(player.x - this.x) < 115;
              const destSide = closePass ? this.facing : -this.facing;
              this.p2BlinkTargetX = clamp(player.x + destSide * 44, 54, WW() - 54);
              Sound.bossWarn(false);
              Sound.eyeFlash();
              Effects.addShockwave(this.x, GY() - 46, '#ffe055', 60, 2.6);
              Effects.addShockwave(this.p2BlinkTargetX, GY() - 42, '#ffe055', 52, 2.4);
              Effects.addSparkLine(this.p2BlinkTargetX, GY() - 42, -Math.PI * 0.5, 22, '#ffe055');
            }
          }
        } else if (pat === 'P2_ROKUKAI_DANCE') {
          this.p2Pose = 'crouch';
          this.katanaPose = 'OVERHEAD';
        } else if (pat === 'P2_HALO_SHOCK') {
          this.p2Pose = 'stand';
          this.katanaPose = 'IDLE';
          this.foldOpened = true;
          this.lowerPose = 'SEAL';
        } else if (pat === 'P2_SPACE_REND') {
          this.p2Pose = 'stand';
          this.katanaPose = 'OVERHEAD';
        } else if (pat === 'P2_GOUKEN_BREAKER' || pat === 'P2_KONGOU_SHATTER') {
          this.p2Pose = 'crouch';
          this.lowerPose = 'PUNCH_WIND';
        } else if (pat === 'P2_SHURA_EXECUTION') {
          this.p2Pose = 'crouch';
          this.foldOpened = true;
          this.lowerPose = 'SEAL';
        } else if (pat === 'P2_SORCERY_BARRAGE' || pat === 'P2_SHIDEN_TENRAI') {
          this.p2Pose = 'stand';
          this.lowerPose = 'SEAL';
        } else if (pat === 'P2_KUZUSHI') {
          this.p2Pose = 'crouch';
          this.katanaPose = 'PARRY';
        }

        if (t >= this.windupTargetDur) {
          if (
            this.phase === 1 &&
            pat === 'P1_SIX_ARM_FLURRY' &&
            (this.comboLeft ?? 0) < (this.comboTotal ?? 1) &&
            (Math.abs(player.x - this.x) > 175 || player.y < GY() - 130)
          ) {
            this.comboLeft = 0;
            this.state = 'RECOVER';
            this.stateTimer = 0;
            return;
          }
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.hitPlayerThisAttack = false;
          this.onEnterAttack(pat, player);
        }
      }
    } else if (this.state === 'ATTACK') {
      this.updateAttack(dt, t, player);
    } else if (this.state === 'RECOVER') {
      this.flameSwordAura = false;
      this.auraChargeTimer = 0;
      this.p2Hidden = false;
      this.y = lerp(this.y, GY(), 0.22);
      this.vx *= 0.82;
      this.p2Pose = 'stand';
      this.katanaPose = 'IDLE';
      this.foldOpened = false;
      this.lowerPose = 'REST';
      const recDur = p2 ? (this.p2ChainQueue.length > 0 ? 4 : 20) : 22;
      if (t >= recDur) {
        if (p2 && this.p2ChainQueue.length > 0) {
          this.chooseAttack(player);
        } else {
          this.state = 'IDLE';
          this.stateTimer = 0;
        }
      }
    }

    this.updateSubEntities(dt, player);
    this.updatePoseAnimation(dt);
    if (this.phase === 2) this.updateP2Mantle(dt);
    else this.updateScarf(dt);
  },

  onEnterAttack(pat, player) {
    if (pat === 'P1_SIX_ARM_FLURRY') {
      // 斬撃音＆三日月斬撃VFXは腕が振り切る t=3 で同期発火
    } else if (pat === 'P1_ANTI_AIR_SWEEP') {
      // 斬撃音＆上昇三日月VFXは腕が斬り上げる t=3 で同期発火
    } else if (pat === 'P1_DEMON_RUSH') {
      Sound.dash();
      Sound.eyeFlash();
      this.vx = this.facing * 15.9;
      Effects.addShockwave(this.x, GY() - 78, this.flameSwordAura ? '#f97316' : '#c084fc', 76, 2.5);
    } else if (pat === 'P1_GROUND_WAVE') {
      // 腕の振り下ろし完了 t=5 で地面抉り＋剣波生成を同期発火
      Sound.swordSwing();
    } else if (pat === 'P1_HEAVEN_SLAM') {
      Sound.swordSwing();
    } else if (pat === 'P1_FLOOR_SPEARS') {
      Sound.bossSlam();
      this.spawnFloorImpact(this.x, 1, '#ff3388');
    } else if (pat === 'P1_GRAVITY_PALM') {
      Sound.magicCast();
    } else if (pat === 'P1_ROAR_SHOCKWAVE') {
      Sound.bossRoar();
      Effects.shakeMag = Math.max(Effects.shakeMag, 7);
      this.roarRings = [{ r: 0, maxR: 235, hitDone: false }];
      this.spawnFloorImpact(this.x, 2, '#ff44aa');
      Effects.spawnParticles(this.x, GY() - 12, '#aa88bb', 18, 4.8, 2.2, 0.05);
      for (let i = 0; i < 10; i++) {
        Effects.addSparkLine(this.x, GY() - 88, (i / 10) * Math.PI * 2, 26 + Math.random() * 14, i % 2 === 0 ? '#ffe055' : '#ff3388');
      }
    } else if (pat === 'P1_CLOSE_PUNISH') {
      this.p1CloseTimer = 0;
      Sound.magicCast();
    } else if (pat === 'P1_RETREAT_LEAP') {
      Sound.dash();
      let awayDir = player.x < this.x ? 1 : -1;
      if ((awayDir > 0 && this.x > WW() - 190) || (awayDir < 0 && this.x < 190)) {
        awayDir = -awayDir;
      }
      this.vx = awayDir * 8.4;
      Effects.addShockwave(this.x, GY() - 24, '#e879f9', 64, 2.4);
      Effects.spawnParticles(this.x, GY() - 12, '#c084fc', 12, 3.6, 1.8, 0.05);
    } else if (pat === 'P2_KUZUSHI') {
      this.facing = player.x < this.x ? -1 : 1;
      this.startPattern('P2_SHINSOKU_IAI', player);
      this.p2IaEnragedDelay = false;
      this.p2IaHoldDur = 0;
      this.windupTargetDur = 10;
      Sound.bossWarn(false);
      return;
    } else if (pat === 'P2_SHINSOKU_IAI') {
      // 一瞬の完全消失 → 漆黒霧＆紫電を残して予兆済み出現地点へ瞬歩
      Sound.dash();
      Sound.eyeFlash();
      this.p2Hidden = true;
      this.p2IaDelayedFired = false;
      for (let i = 0; i < 2; i++) {
        this.afterimages.push({
          x: this.x + i * this.facing * 8,
          y: this.y,
          facing: this.facing,
          alpha: 0.72 - i * 0.2,
          pose: 'crouch',
        });
      }
      if (this.afterimages.length > 6) this.afterimages.splice(0, this.afterimages.length - 6);
      Effects.addShockwave(this.x, GY() - 42, '#d946ef', 58, 2.5);
      Effects.spawnParticles(this.x, GY() - 44, '#ff2266', 18, 4.8, 2.0, -0.04);
      for (let k = 0; k < 5; k++) {
        Effects.addSparkLine(this.x, GY() - 42, (Math.random() - 0.5) * 0.8 + (this.facing > 0 ? 0 : Math.PI), 28 + Math.random() * 16, k % 2 === 0 ? '#ffe055' : '#d946ef');
      }
    } else if (pat === 'P2_ROKUKAI_DANCE') {
      this.katanaPose = 'OVERHEAD';
      this.p2Pose = 'crouch';
    } else if (pat === 'P2_HALO_SHOCK') {
      this.p2Pose = 'stand';
      this.katanaPose = 'IDLE';
      this.foldOpened = true;
      this.lowerPose = 'SEAL';
      this.vx = 0;
    } else if (pat === 'P2_SORCERY_BARRAGE') {
      Sound.magicCast();
      Effects.addShockwave(this.x, GY() - 88, '#d946ef', 80, 2.5);
    } else if (pat === 'P2_SPACE_REND') {
      Sound.eyeFlash();
      Sound.swordSwing();
      this.katanaPose = 'OVERHEAD';
    } else if (pat === 'P2_GOUKEN_BREAKER') {
      this.facing = player.x < this.x ? -1 : 1;
      Sound.dash();
      this.p2Pose = 'crouch';
      this.lowerPose = 'PUNCH_THRUST';
      this.vx = this.facing * 14.5;
    } else if (pat === 'P2_KONGOU_SHATTER') {
      this.facing = player.x < this.x ? -1 : 1;
      this.p2Pose = 'crouch';
      this.lowerPose = 'PUNCH_WIND';
      this.vx = 0;
      Sound.swordSwing();
    } else if (pat === 'P2_SHIDEN_TENRAI') {
      Sound.magicCast();
      Sound.bossSlam();
      Effects.addShockwave(this.x, GY() - 56, '#ff3388', 92, 3);
      Effects.spawnParticles(this.x, GY() - 62, '#d946ef', 24, 4.6, 2.2, -0.05);
      const tx1 = clamp(player.x, 56, WW() - 56);
      const leadDir = player.vx !== 0 ? (player.vx > 0 ? 1 : -1) : (player.x < this.x ? -1 : 1);
      const gap = this.p2Enraged ? 88 : 96;
      let tx2 = clamp(tx1 + leadDir * gap, 56, WW() - 56);
      if (Math.abs(tx2 - tx1) < 56) tx2 = clamp(tx1 - leadDir * gap, 56, WW() - 56);
      this.thunders.push(
        { x: tx1, dmg: 28, timer: 0, hitDone: false, isP2Thick: true },
        { x: tx2, dmg: 28, timer: this.p2Enraged ? -12 : -16, hitDone: false, isP2Thick: true }
      );
      if (this.p2Enraged) {
        let tx3 = clamp(tx1 - leadDir * gap, 56, WW() - 56);
        if (Math.abs(tx3 - tx1) < 52 || Math.abs(tx3 - tx2) < 52) {
          tx3 = clamp(tx1 + leadDir * (gap * 2), 56, WW() - 56);
        }
        this.thunders.push({ x: tx3, dmg: 28, timer: -24, hitDone: false, isP2Thick: true });
      }
    } else if (pat === 'P2_SHURA_EXECUTION') {
      Sound.magicCast();
      this.shuraExecPhase = 'LAUNCH';
      this.p2Pose = 'crouch';
      this.lowerPose = 'SEAL';
      this.vx = 0;
      const launchY = this.y + (this.p2HipY ?? -50) - 36;
      const sx4 = this.x - this.facing * 25;
      const sx1 = this.x + this.facing * 17;
      this.captureArms = [
        {
          armIdx: 4,
          x: sx4,
          y: launchY,
          vx: this.facing * 5.2,
          vy: -1.6,
          ang: Math.atan2(player.y - 16 - launchY, player.x - sx4),
          delay: 0,
          state: 'FLYING',
          life: 240,
          grabOffsetX: -12,
          grabOffsetY: -22,
        },
        {
          armIdx: 1,
          x: sx1,
          y: launchY,
          vx: this.facing * 4.4,
          vy: -2.4,
          ang: Math.atan2(player.y - 16 - launchY, player.x - sx1),
          delay: 12,
          state: 'FLYING',
          life: 255,
          grabOffsetX: 12,
          grabOffsetY: -22,
        },
      ];
      Effects.addShockwave(this.x, launchY, '#ffe055', 74, 2.8);
      Effects.spawnParticles(this.x, launchY, '#d946ef', 18, 4.2, 2.0, -0.04);
    } else {
      Sound.swordSwing();
    }
  },

  updateAttack(dt, t, player) {
    const pat = this.currentPattern;

    const chipMult = this.getP1DamageMult();
    const swordMult = (this.flameSwordAura ? 1.5 : 1) * chipMult;

    // ---------------------- PHASE 1 ATTACKS (11種) ----------------------
    if (pat === 'P1_SIX_ARM_FLURRY') {
      const total = this.comboTotal ?? 4;
      const left = this.comboLeft ?? 1;
      const step = Math.min(5, Math.max(0, total - left));
      if (t < 7) {
        this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 2.8 * dt));
        if (Math.random() < 0.78) {
          this.p1Afterimages.push({
            x: this.x,
            facing: this.facing,
            torsoTilt: this.torsoTilt,
            bodyDropY: this.bodyDropY,
            armHands: this.armHands.map((h) => ({ ...h })),
            weaponRots: [...this.weaponRots],
            bladeFlips: [...this.bladeFlips],
            alpha: 0.62,
          });
        }
      }
      if (t - dt < 3 && t >= 3) {
        Sound.swordSwing();
        const sx = this.x + this.facing * 54;
        const baseA = this.facing > 0 ? 0 : Math.PI;
        if (step === 0) {
          // 1段目：前主腕(0)斜め袈裟斬り落とし
          Effects.addSlash(sx, GY() - 84, baseA + (this.facing > 0 ? 0.36 : -0.36), 84, 2.35, this.flameSwordAura ? '#f97316' : '#d946ef', true, 'CRESCENT', 15);
        } else if (step === 1) {
          // 2段目：前中腕(1)下からの逆袈裟斬り上げ
          Effects.addSlash(sx, GY() - 96, baseA + (this.facing > 0 ? -0.58 : 0.58), 86, 2.3, this.flameSwordAura ? '#ef4444' : '#ff3388', true, 'CRESCENT', 15);
        } else if (step === 2) {
          // 3段目：下段二腕の水平横一閃薙ぎ払い
          Effects.addSlash(sx + this.facing * 6, GY() - 62, baseA, 92, 1.9, this.flameSwordAura ? '#f97316' : '#e879f9', true, 'CRESCENT', 14);
        } else if (step === 3) {
          // 4段目：奥腕(3,4)の突き刺し＆裏交差連斬
          Effects.addSlash(sx + this.facing * 8, GY() - 78, baseA + (this.facing > 0 ? 0.16 : -0.16), 80, 1.7, this.flameSwordAura ? '#ef4444' : '#c084fc', true, 'CRESCENT', 14);
          Effects.addSlash(sx + this.facing * 4, GY() - 96, baseA + (this.facing > 0 ? -0.22 : 0.22), 78, 1.9, this.flameSwordAura ? '#f97316' : '#ff3388', true, 'CRESCENT', 14);
        } else if (step === 4) {
          // 5段目：前上・中腕(0,1)の双刀交差挟み斬り
          Effects.addSlash(sx + this.facing * 6, GY() - 82, baseA + 0.42, 88, 2.25, this.flameSwordAura ? '#f97316' : '#d946ef', true, 'CRESCENT', 15);
          Effects.addSlash(sx + this.facing * 6, GY() - 82, baseA - 0.42, 88, 2.25, this.flameSwordAura ? '#ef4444' : '#ff3388', true, 'CRESCENT', 15);
        } else {
          // 6段目：全6腕総動員フィニッシュ
          Effects.addSlash(sx + this.facing * 10, GY() - 86, baseA + 0.36, 98, 2.45, this.flameSwordAura ? '#ef4444' : '#ff3388', true, 'CRESCENT', 16);
          Effects.addSlash(sx + this.facing * 10, GY() - 86, baseA - 0.36, 98, 2.45, this.flameSwordAura ? '#f97316' : '#d946ef', true, 'CRESCENT', 16);
          Effects.addSlash(sx + this.facing * 12, GY() - 68, baseA, 96, 1.9, '#ffe055', true, 'CRESCENT', 14);
        }
        if (this.flameSwordAura) {
          Effects.addSlash(sx, GY() - 84, baseA, 88, 2.45, '#fde047', true, 'CRESCENT', 15);
        }
        for (let k = 0; k < 5; k++) {
          const spA = baseA + (Math.random() - 0.5) * 1.4;
          Effects.addSparkLine(sx, GY() - 80, spA, 20 + Math.random() * 18, k % 2 === 0 ? '#ffffff' : this.flameSwordAura ? '#fb923c' : '#ff66cc');
        }
      }
      if (t >= 3 && t <= 12 && !this.hitPlayerThisAttack) {
        if (Math.abs(player.x - (this.x + this.facing * 60)) < 85 && player.y > GY() - 105) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.max(1, Math.round(24 * swordMult)), this.facing, this.x + this.facing * 55, GY() - 25, true, this);
        }
      }
      if (t >= 16) {
        const outOfRange = Math.abs(player.x - this.x) > 175 || player.y < GY() - 130;
        if ((this.comboLeft ?? 0) > 1 && !outOfRange) {
          this.comboLeft!--;
          this.hitPlayerThisAttack = false;
          this.facing = player.x < this.x ? -1 : 1;
          this.state = 'WINDUP';
          this.stateTimer = 10;
          this.windupTargetDur = 22;
          Sound.bossWarn(false);
        } else {
          this.comboLeft = 0;
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (pat === 'P1_GROUND_WAVE') {
      if (t - dt < 5 && t >= 5) {
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, 5.5);
        const impX = this.x + this.facing * 54;
        this.spawnFloorImpact(impX, 1, this.flameSwordAura ? '#f97316' : '#e879f9');
        Effects.addSlash(impX, GY() - 32, this.facing > 0 ? 0.28 : Math.PI - 0.28, 56, 1.65, this.flameSwordAura ? '#f97316' : '#e879f9', true, 'CRESCENT', 14);
        if (this.flameSwordAura) {
          Effects.addSlash(impX, GY() - 32, this.facing > 0 ? 0.28 : Math.PI - 0.28, 60, 1.85, '#fde047', true, 'CRESCENT', 14);
        }
        const count = this.hp < this.maxHp * 0.78 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          this.waves.push({
            x: impX,
            y: GY() - (i === 0 ? 18 : 42),
            vx: this.facing * (6.1 + i * 0.6),
            vy: 0,
            dmg: Math.max(1, Math.round(26 * swordMult)),
            reflected: false,
            life: 140,
            tone: 'YELLOW',
            isFlameAura: this.flameSwordAura,
          });
        }
      }
      if (t >= 25) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_ANTI_AIR_SWEEP') {
      if (t - dt < 3 && t >= 3) {
        Sound.swordSwing();
        const sx = this.x + this.facing * 42;
        const sy = GY() - 92;
        const upA = this.facing > 0 ? -0.68 : Math.PI + 0.68;
        Effects.addSlash(sx, sy, upA, 92, 2.35, this.flameSwordAura ? '#f97316' : '#e879f9', true, 'CRESCENT', 16);
        if (this.flameSwordAura) {
          Effects.addSlash(sx, sy, upA, 96, 2.5, '#fde047', true, 'CRESCENT', 15);
        }
        for (let k = 0; k < 6; k++) {
          Effects.addSparkLine(sx, sy, upA + (Math.random() - 0.5) * 1.1, 22 + Math.random() * 18, k % 2 === 0 ? '#ffffff' : this.flameSwordAura ? '#fb923c' : '#ffe066');
        }
      }
      if (t - dt < 7 && t >= 7) {
        const upA = this.facing > 0 ? -0.82 : Math.PI + 0.82;
        Effects.addSlash(this.x + this.facing * 46, GY() - 112, upA, 102, 1.95, this.flameSwordAura ? '#ef4444' : '#ff3388', true, 'CRESCENT', 12);
      }
      if (t >= 3 && t <= 14 && !this.hitPlayerThisAttack) {
        const hitDist = Math.hypot(player.x - (this.x + this.facing * 50), player.y - (GY() - 110));
        if (hitDist < 95) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.max(1, Math.round(28 * swordMult)), this.facing, this.x + this.facing * 50, GY() - 110, true, this);
        }
      }
      if (t >= 22) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_HEAVEN_SLAM') {
      if (t < 4 && Math.random() < 0.9) {
        this.p1Afterimages.push({
          x: this.x,
          facing: this.facing,
          torsoTilt: this.torsoTilt,
          bodyDropY: this.bodyDropY,
          armHands: this.armHands.map((h) => ({ ...h })),
          weaponRots: [...this.weaponRots],
          bladeFlips: [...this.bladeFlips],
          alpha: 0.65,
        });
      }
      if (t >= 3 && t <= 8 && !this.hitPlayerThisAttack) {
        if (Math.abs(player.x - this.x) < 76 && player.y > GY() - 92) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.max(1, Math.round(28 * swordMult)), player.x < this.x ? -1 : 1, this.x, GY() - 28, true, this);
        }
      }
      if (t - dt < 4 && t >= 4) {
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, 8.6);
        this.spawnFloorImpact(this.x, 2, this.flameSwordAura ? '#f97316' : '#d946ef');
        Effects.addShockwave(this.x, GY(), this.flameSwordAura ? '#f97316' : '#d946ef', 112, 3.2);
        Effects.spawnParticles(this.x, GY() - 6, this.flameSwordAura ? '#fde047' : '#e879f9', 18, 4.6, 2.2, 0.06);
        this.heavenBlasts.push({
          x: this.x,
          timer: 0,
          dmg: Math.max(1, Math.round(30 * swordMult)),
          isFlameAura: this.flameSwordAura,
          hitDone: false,
        });
      }
      if (t >= 40) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_DEMON_RUSH') {
      if (t < 13) {
        this.x = clamp(this.x + this.vx * dt, 65, WW() - 65);
        this.vx *= Math.pow(0.95, dt);
        if (Math.random() < 0.85) {
          this.p1Afterimages.push({
            x: this.x,
            facing: this.facing,
            torsoTilt: this.torsoTilt,
            bodyDropY: this.bodyDropY,
            armHands: this.armHands.map((h) => ({ ...h })),
            weaponRots: [...this.weaponRots],
            bladeFlips: [...this.bladeFlips],
            alpha: 0.68,
          });
        }
        if (Math.random() < 0.65) {
          Effects.spawnParticles(this.x - this.facing * 26, GY() - 6, this.flameSwordAura ? '#f97316' : '#c084fc', 1, 2.2, 1.5, -0.02);
        }
      } else {
        this.vx *= Math.pow(0.74, dt);
      }
      if ((t - dt < 4 && t >= 4) || (t - dt < 9 && t >= 9)) {
        Sound.swordSwing();
        const sx = this.x + this.facing * 48;
        const baseA = this.facing > 0 ? 0 : Math.PI;
        Effects.addSlash(sx, GY() - 84, baseA + (this.facing > 0 ? 0.24 : -0.24), 86, 2.35, this.flameSwordAura ? '#f97316' : t < 7 ? '#e879f9' : '#ff3388', true, 'CRESCENT', 15);
        if (this.flameSwordAura) {
          Effects.addSlash(sx, GY() - 84, baseA + (this.facing > 0 ? 0.24 : -0.24), 90, 2.5, '#fde047', true, 'CRESCENT', 15);
        }
        for (let k = 0; k < 5; k++) {
          Effects.addSparkLine(sx, GY() - 78, baseA + (Math.random() - 0.5) * 1.2, 22 + Math.random() * 16, k % 2 === 0 ? '#ffffff' : this.flameSwordAura ? '#fb923c' : '#d946ef');
        }
      }
      if (t >= 3 && t <= 13 && !this.hitPlayerThisAttack) {
        if (Math.abs(player.x - (this.x + this.facing * 46)) < 78 && player.y > GY() - 96) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.max(1, Math.round(26 * swordMult)), this.facing, this.x + this.facing * 44, GY() - 25, true, this);
        }
      }
      if (t >= 22) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_BLADE_BARRAGE') {
      if (t >= 48) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_ASHURA_THUNDER') {
      if (t >= 36) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_GRAVITY_PALM') {
      if (t >= 4 && t <= 22) {
        if (t < 18 && Math.random() < 0.85) {
          const sx = this.x + this.facing * (95 + Math.random() * 190);
          const sy = GY() - 6 - Math.random() * 38;
          Effects.spawnParticles(sx, sy, Math.random() < 0.5 ? '#c084fc' : '#a1a1aa', 1, 1.4, 1.6, -0.04);
        }
        if (t - dt < 18 && t >= 18) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 8.0);
          const burstX = this.x + this.facing * 36;
          Effects.addShockwave(burstX, GY() - 88, '#1b072e', 140, 6);
          Effects.addShockwave(burstX, GY() - 88, '#ff2266', 118, 3.5);
          Effects.spawnHeavyImpact(burstX, GY() - 88, this.facing, '#ff3388');
        }
        if (Math.abs(player.x - this.x) > 85 && Math.abs(player.x - this.x) < 420 && player.state !== 'DASH') {
          const pullDir = player.x > this.x ? -1 : 1;
          player.x = Math.max(24, Math.min(WW() - 24, player.x + pullDir * 3.8 * dt));
        }
        if (t >= 18 && !this.hitPlayerThisAttack && Math.abs(player.x - this.x) <= 95 && player.y > GY() - 60) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(Math.max(1, Math.round(24 * chipMult)), this.facing, this.x, GY() - 20, false, this);
        }
      }
      if (t >= 26) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_FLOOR_SPEARS') {
      if (t >= 24) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_CROSS_SEAL') {
      if (t >= 40) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_ROAR_SHOCKWAVE') {
      if (t < 24 && Math.random() < 0.75) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        Effects.spawnParticles(this.x + dir * (25 + Math.random() * 65), GY() - 3, '#c4b5fd', 1, 2.8, 1.8, 0.03);
      }
      for (const rr of this.roarRings) {
        rr.r += 6.2 * dt;
        const distToRoar = Math.hypot(player.x - this.x, player.y - 10 - (GY() - 40));
        const underBossCore = Math.abs(player.x - this.x) < 64 && player.y >= GY() - 120 && rr.r <= 85;
        if (!rr.hitDone && (Math.abs(distToRoar - rr.r) < 20 || underBossCore)) {
          rr.hitDone = true;
          const kDir = Math.abs(player.x - this.x) < 4 ? this.facing : player.x < this.x ? -1 : 1;
          player.receiveAttack(Math.max(1, Math.round(10 * chipMult)), kDir, this.x, GY() - 40, false, this);
          if (player.state === 'HURT') {
            player.x = clamp(player.x + kDir * 12, 24, WW() - 24);
            player.vx = kDir * 12.5;
            player.vy = -4.2;
            Effects.spawnParticles(player.x, player.y - 10, '#e879f9', 14, 4.4, 2.2, 0.04);
          }
        }
      }
      if (t >= 36) {
        this.roarRings = [];
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_CLOSE_PUNISH') {
      const prevT = t - dt;
      if (prevT < 3 && t >= 3) {
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, 8.2);
        Effects.addShockwave(this.x, GY() - 56, '#ff2244', 130, 4);
        Effects.addShockwave(this.x, GY() - 56, '#1b052b', 112, 6);
        Effects.addSlash(this.x + this.facing * 42, GY() - 78, this.facing > 0 ? 0.2 : Math.PI - 0.2, 98, 2.4, '#ff2244', true, 'CRESCENT', 14);
        Effects.addSlash(this.x - this.facing * 42, GY() - 78, this.facing > 0 ? Math.PI - 0.2 : 0.2, 98, 2.4, '#d946ef', true, 'CRESCENT', 14);
        this.spawnFloorImpact(this.x, 2, '#ff2244');
        for (let k = 0; k < 10; k++) {
          Effects.addSparkLine(this.x, GY() - 62, (k / 10) * Math.PI * 2, 26 + Math.random() * 14, k % 2 === 0 ? '#ff2244' : '#ffe055');
        }
      }
      if (t >= 3 && t <= 10 && !this.hitPlayerThisAttack) {
        if (Math.hypot(player.x - this.x, player.y - 14 - (GY() - 48)) < 122) {
          this.hitPlayerThisAttack = true;
          const kDir = Math.abs(player.x - this.x) < 4 ? this.facing : player.x < this.x ? -1 : 1;
          player.receiveAttack(Math.max(1, Math.round(24 * chipMult)), kDir, this.x, GY() - 48, false, this);
          if (player.state === 'HURT') {
            player.x = clamp(player.x + kDir * 14, 24, WW() - 24);
            player.vx = kDir * 12.8;
            player.vy = -4.6;
            Effects.spawnParticles(player.x, player.y - 12, '#ff3366', 14, 4.4, 2.2, 0.04);
          }
        }
      }
      if (t >= 22) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_RETREAT_LEAP') {
      const prevT = t - dt;
      this.facing = player.x < this.x ? -1 : 1;
      if (t < 18) {
        this.x = clamp(this.x + this.vx * dt, 58, WW() - 58);
        this.jumpY = Math.sin(clamp(t / 18, 0, 1) * Math.PI) * 78;
        if (Math.random() < 0.65) {
          this.p1Afterimages.push({
            x: this.x,
            facing: this.facing,
            torsoTilt: this.torsoTilt,
            bodyDropY: this.bodyDropY - this.jumpY,
            armHands: this.armHands.map((h) => ({ ...h })),
            weaponRots: [...this.weaponRots],
            bladeFlips: [...this.bladeFlips],
            alpha: 0.52,
          });
        }
      } else {
        this.jumpY = 0;
        this.vx *= Math.pow(0.72, dt);
        if (prevT < 18) {
          Effects.spawnParticles(this.x, GY() - 6, '#a855f7', 10, 3.2, 1.6, 0.05);
        }
      }
      if ((prevT < 6 && t >= 6) || (prevT < 11 && t >= 11)) {
        const isSecond = t >= 11;
        Sound.swordSwing();
        const sx = this.x + this.facing * 38;
        const sy = GY() - this.jumpY - 64;
        const ang = Math.atan2(player.y - 14 - sy, player.x - sx);
        const spd = isSecond ? 8.0 : 7.3;
        Effects.addSlash(sx, sy, ang, 66, 2.2, this.flameSwordAura ? '#f97316' : '#e879f9', true, 'CRESCENT', 12);
        this.waves.push({
          x: sx,
          y: sy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          dmg: Math.max(1, Math.round(20 * swordMult)),
          reflected: false,
          life: 130,
          tone: 'YELLOW',
          isFlameAura: this.flameSwordAura,
        });
      }
      if (t >= 24) {
        this.jumpY = 0;
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }

      // ---------------------- PHASE 2: 選りすぐり7大技 ----------------------
    } else if (pat === 'P2_SHINSOKU_IAI') {
      const prevT = t - dt;
      if (t < 4.5) {
        this.p2Hidden = true;
      } else {
        if (prevT < 4.5) {
          this.p2Hidden = false;
          this.x = this.p2BlinkTargetX;
          this.facing = player.x < this.x ? -1 : 1;
          this.p2Pose = 'crouch';
          this.katanaPose = 'SLASH_R';
          Sound.swordSwing();
          Sound.eyeFlash();
          Effects.shakeMag = Math.max(Effects.shakeMag, 7.5);
          Effects.triggerImpactFrame(1);
          Effects.addShockwave(this.x + this.facing * 18, GY() - 36, '#ffe055', 78, 3);
          Effects.addSlash(
            this.x + this.facing * 28,
            GY() - 34,
            this.facing > 0 ? 0.24 : Math.PI - 0.24,
            58,
            2.25,
            '#ff2266',
            true,
            'CRESCENT',
            13
          );
          for (let k = 0; k < 6; k++) {
            Effects.addSparkLine(
              this.x + this.facing * 24,
              GY() - 36,
              (this.facing > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.85,
              32 + Math.random() * 18,
              k % 2 === 0 ? '#ffffff' : '#ffe055'
            );
          }
        }
        if (t >= 4.5 && t <= 9.5 && !this.hitPlayerThisAttack) {
          if (Math.hypot(player.x - (this.x + this.facing * 24), player.y - 12 - (GY() - 32)) < 56) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(30, this.facing, this.x + this.facing * 24, GY() - 28, true, this);
          }
        }
        // 遅効の真空斬撃波（初撃をジャスパリィされていれば消滅！）
        if (prevT < 10.5 && t >= 10.5 && !this.p2IaDelayedFired) {
          this.p2IaDelayedFired = true;
          Sound.swordSwing();
          const cutX = this.x + this.facing * 36;
          Effects.addSlash(cutX, GY() - 30, this.facing > 0 ? 0.34 : Math.PI - 0.34, 66, 2.3, '#d946ef', true, 'CRESCENT', 11);
          Effects.addShockwave(cutX, GY() - 30, '#ff2266', 64, 2.5);
          this.waves.push({
            x: cutX,
            y: GY() - 22,
            vx: this.facing * 6.8,
            vy: 0,
            dmg: 18,
            reflected: false,
            life: 90,
            tone: 'YELLOW',
          });
        }
      }
      if (t >= 18) {
        this.p2Hidden = false;
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_ROKUKAI_DANCE') {
      const prevT = t - dt;
      const hitIdx = 7 - (this.comboLeft ?? 1);
      const isFinal = hitIdx === 6;
      this.currentTone = 'YELLOW';
      this.foldOpened = true;
      this.katanaPose = hitIdx % 2 === 1 ? 'SLASH_R' : 'SLASH_L';
      this.p2Pose = isFinal && t < 9 ? 'leap' : 'crouch';

      if (isFinal) {
        this.y = t < 9 ? GY() - Math.sin((t / 9) * Math.PI) * 16 : GY();
        if (prevT < 4 && t >= 4) {
          Sound.bossSlam();
          Effects.triggerImpactFrame(1);
          Effects.shakeMag = Math.max(Effects.shakeMag, 8.2);
          Effects.addShockwave(this.x + this.facing * 40, GY(), '#ffe055', 96, 3.2);
          Effects.addSlash(this.x + this.facing * 44, GY() - 34, this.facing > 0 ? 0.32 : Math.PI - 0.32, 82, 2.4, '#ff2266', true, 'CRESCENT', 16);
          for (let k = 0; k < 6; k++) {
            Effects.addSparkLine(this.x + this.facing * 38, GY() - 32, (this.facing > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.1, 28 + Math.random() * 16, k % 2 === 0 ? '#ffffff' : '#ffe055');
          }
        }
      } else if (prevT < 3 && t >= 3) {
        Sound.swordSwing();
        const angOff = hitIdx % 2 === 0 ? 0.26 : 0.36;
        Effects.addSlash(
          this.x + this.facing * 40,
          GY() - 36,
          this.facing > 0 ? angOff : Math.PI - angOff,
          68,
          2.25,
          hitIdx === 5 ? '#ffe055' : '#ff2266',
          true,
          'CRESCENT',
          14
        );
        Effects.addSparkLine(this.x + this.facing * 36, GY() - 36, (this.facing > 0 ? 0 : Math.PI) + angOff, 28, '#ffffff');
      }

      if (t < 6.5) {
        this.x = Math.max(36, Math.min(WW() - 36, this.x + this.facing * (isFinal ? 6.6 : 4.2) * dt));
        const lastAi = this.afterimages[this.afterimages.length - 1];
        if (!lastAi || Math.hypot(this.x - lastAi.x, this.y - lastAi.y) >= 9) {
          this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.56, pose: 'crouch' });
          if (this.afterimages.length > 5) this.afterimages.shift();
        }
      }

      const activeStart = isFinal ? 4 : 3;
      const activeEnd = isFinal ? 11 : 10;
      if (t >= activeStart && t <= activeEnd && !this.hitPlayerThisAttack) {
        const hitX = this.x + this.facing * (isFinal ? 42 : 38);
        const hitRad = isFinal ? 92 : 76;
        if (Math.hypot(player.x - hitX, player.y - 10 - (GY() - 30)) < hitRad) {
          this.hitPlayerThisAttack = true;
          const danceDmg = isFinal ? (this.p2Enraged ? 52 : 26) : (this.p2Enraged ? 18 : 12);
          player.receiveAttack(danceDmg, this.facing, hitX, GY() - 26, true, this);
          if (isFinal) player.vx = this.facing * 6.5;
        }
      }

      // 1〜5段目はP1_SIX_ARM_FLURRYと同じ拍子(攻撃16F+予備12F) → 6段目は低確率でディレイ溜め
      const segDur = isFinal ? 20 : 16;
      if (t >= segDur) {
        if ((this.comboLeft ?? 0) > 1) {
          this.comboLeft!--;
          this.hitPlayerThisAttack = false;
          this.facing = player.x < this.x ? -1 : 1;
          const nextHitIdx = 7 - (this.comboLeft ?? 1);
          if (nextHitIdx === 6) {
            this.currentTone = 'YELLOW';
            this.state = 'WINDUP';
            this.stateTimer = 0;
            this.zanreiDelayMode = Math.random() < 0.25;
            this.windupTargetDur = this.zanreiDelayMode ? 34 : 18;
            Sound.bossWarn(false);
          } else {
            this.state = 'WINDUP';
            this.stateTimer = 10;
            this.windupTargetDur = 22;
            Sound.bossWarn(false);
          }
        } else {
          this.y = GY();
          this.zanreiDelayMode = false;
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (pat === 'P2_SORCERY_BARRAGE') {
      this.p2Pose = 'stand';
      this.lowerPose = 'SEAL';
      if (t >= 34) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_SPACE_REND') {
      const prevT = t - dt;
      this.katanaPose = t < 4 ? 'OVERHEAD' : 'SLASH_L';
      this.p2Pose = t >= 4 ? 'crouch' : 'stand';
      if (t < 6) this.x = Math.max(36, Math.min(WW() - 36, this.x + this.facing * 2.2 * dt));
      if (prevT < 4 && t >= 4) {
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, 10.5);
        Effects.triggerImpactFrame(2);
        Effects.triggerZoom(1.08, 14);
        const impX = this.x + this.facing * 34;
        Effects.addShockwave(impX, GY(), '#ffe055', 120, 3.8);
        Effects.addSlash(impX, GY() - 38, this.facing > 0 ? 0.35 : Math.PI - 0.35, 78, 2.4, '#ff2266', true, 'CRESCENT', 16);
        this.spawnFloorImpact(impX, 2, '#ff2266');
        this.fissures.push({
          x: impX,
          vx: this.facing * 6.0,
          life: 54,
          hitCd: 0,
        });
        if (!this.hitPlayerThisAttack && Math.hypot(player.x - impX, player.y - 10 - (GY() - 26)) < 68) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(32, this.facing, impX, GY() - 24, true, this);
        }
      }
      if (t >= 22) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_GOUKEN_BREAKER') {
      const prevT = t - dt;
      this.p2Pose = 'crouch';
      this.lowerPose = this.p2GoukenEnraged && t >= 10 && t < 12.5 ? 'PUNCH_WIND' : 'PUNCH_THRUST';
      if (t < 7 || (this.p2GoukenEnraged && t >= 12.5 && t < 19.5)) {
        const dxBefore = (player.x - this.x) * this.facing;
        let nextX = Math.max(36, Math.min(WW() - 36, this.x + this.vx * dt));
        if (player.state !== 'DASH' && dxBefore >= -12) {
          const stopX = clamp(player.x - this.facing * 14, 36, WW() - 36);
          if (this.facing > 0 && nextX > stopX) {
            nextX = Math.max(this.x, stopX);
            this.vx *= 0.35;
          } else if (this.facing < 0 && nextX < stopX) {
            nextX = Math.min(this.x, stopX);
            this.vx *= 0.35;
          }
        }
        this.x = nextX;
        this.vx *= Math.pow(0.86, dt);
        const lastAi = this.afterimages[this.afterimages.length - 1];
        if (!lastAi || Math.hypot(this.x - lastAi.x, this.y - lastAi.y) >= 8) {
          this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.58, pose: 'crouch' });
          if (this.afterimages.length > 5) this.afterimages.shift();
        }
      } else {
        this.vx = 0;
      }
      if (prevT < 2 && t >= 2) {
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, 9.0);
        const px = this.x + this.facing * 42;
        const py = GY() - 38;
        Effects.addShockwave(px, py, '#c044ff', 88, 3.4);
        Effects.addShockwave(px, py, '#ff1e38', 62, 2.8);
        Effects.addSlash(px + this.facing * 12, py, this.facing > 0 ? 0 : Math.PI, 52, 1.55, '#c044ff', true, 'CRESCENT', 14);
        for (let k = 0; k < 8; k++) {
          Effects.addSparkLine(
            px,
            py,
            (this.facing > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.72,
            30 + Math.random() * 24,
            k % 2 === 0 ? '#ff3388' : '#e879f9'
          );
        }
      }
      if (t >= 1 && t <= 9 && !this.hitPlayerThisAttack) {
        const hitFist = Math.hypot(player.x - (this.x + this.facing * 38), player.y - 12 - (GY() - 34)) < 58;
        const hitFeetSweep = Math.hypot(player.x - (this.x + this.facing * 8), player.y - 12 - (GY() - 30)) < 46;
        if (hitFist || hitFeetSweep) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(30, this.facing, this.x + this.facing * 34, GY() - 32, false, this, null, {
            purpleGuardBreak: true,
            stunFrames: 28,
          });
        }
      }
      if (this.p2GoukenEnraged) {
        if (prevT < 10 && t >= 10) {
          this.hitPlayerThisAttack = false;
          this.facing = player.x < this.x ? -1 : 1;
          Sound.dash();
          Sound.bossWarn(true);
          this.vx = this.facing * 12.2;
          Effects.addSparkLine(this.x + this.facing * 10, GY() - 52, -Math.PI * 0.5, 22, '#c044ff');
        }
        if (prevT < 13.5 && t >= 13.5) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 9.5);
          const px = this.x + this.facing * 42;
          const py = GY() - 38;
          Effects.addShockwave(px, py, '#c044ff', 92, 3.6);
          Effects.addShockwave(px, py, '#ff1e38', 68, 3.0);
          Effects.addSlash(px + this.facing * 12, py, this.facing > 0 ? 0 : Math.PI, 56, 1.65, '#c044ff', true, 'CRESCENT', 14);
          for (let k = 0; k < 8; k++) {
            Effects.addSparkLine(
              px,
              py,
              (this.facing > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.72,
              30 + Math.random() * 24,
              k % 2 === 0 ? '#ff3388' : '#e879f9'
            );
          }
        }
        if (t >= 12.5 && t <= 20.5 && !this.hitPlayerThisAttack) {
          const hitFist2 = Math.hypot(player.x - (this.x + this.facing * 38), player.y - 12 - (GY() - 34)) < 58;
          const hitFeetSweep2 = Math.hypot(player.x - (this.x + this.facing * 8), player.y - 12 - (GY() - 30)) < 46;
          if (hitFist2 || hitFeetSweep2) {
            this.hitPlayerThisAttack = true;
            player.receiveAttack(30, this.facing, this.x + this.facing * 34, GY() - 32, false, this, null, {
              purpleGuardBreak: true,
              stunFrames: 28,
            });
          }
        }
      }
      if (t >= (this.p2GoukenEnraged ? 30 : 20)) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_HALO_SHOCK') {
      const prevT = t - dt;
      this.p2Pose = 'stand';
      this.katanaPose = 'IDLE';
      this.foldOpened = true;
      this.lowerPose = 'SEAL';
      this.vx = 0;
      if (prevT < 3 && t >= 3) {
        Sound.bossRoar();
        Sound.bossSlam();
        Effects.triggerImpactFrame(2);
        Effects.triggerFlash(0.28, '#ffe055');
        Effects.shakeMag = Math.max(Effects.shakeMag, 9.6);
        const hx = this.x - this.facing * 5;
        const hy = GY() - 78;
        Effects.addShockwave(hx, hy, '#ffe055', 190, 4.2);
        Effects.addShockwave(hx, hy, '#ff2244', 155, 3.4);
        Effects.addShockwave(hx, hy, '#ffffff', 110, 2.8);
        Effects.spawnParticles(hx, hy, '#ffe055', 24, 6.0, 2.4, 0);
        Effects.spawnParticles(hx, hy, '#ff2244', 18, 5.2, 2.0, 0);
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * Math.PI * 2;
          Effects.addSparkLine(hx, hy, ang, 38 + Math.random() * 20, k % 2 === 0 ? '#ffe055' : '#ff2244');
        }
      }
      if (t >= 3 && t <= 9 && !this.hitPlayerThisAttack) {
        if (Math.hypot(player.x - this.x, player.y - 12 - (GY() - 52)) < 155) {
          this.hitPlayerThisAttack = true;
          const kDir = Math.abs(player.x - this.x) < 4 ? (player.x < WW() * 0.5 ? 1 : -1) : player.x < this.x ? -1 : 1;
          player.receiveAttack(0, kDir, this.x, GY() - 52, false, this, null, {
            knockSpeedX: 11.8,
            knockSpeedY: -4.2,
          });
        }
      }
      if (t >= 20) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_KONGOU_SHATTER') {
      const prevT = t - dt;
      this.p2Pose = 'crouch';
      this.lowerPose = t < 3 ? 'PUNCH_WIND' : 'PUNCH_THRUST';
      const big = this.p2Enraged;
      if (prevT < 3 && t >= 3) {
        Sound.bossSlam();
        Effects.triggerImpactFrame(2);
        Effects.shakeMag = Math.max(Effects.shakeMag, big ? 11.4 : 10.2);
        const impX = this.x + this.facing * 18;
        this.spawnFloorImpact(impX, 2, '#ff2244');
        Effects.addShockwave(impX, GY() - 6, '#ff2244', big ? 148 : 112, 3.8);
        Effects.addShockwave(impX, GY() - 6, '#d946ef', big ? 112 : 84, 3.0);
        Effects.spawnParticles(impX, GY() - 8, '#ff3366', big ? 28 : 22, 5.4, 2.2, -0.06);
        for (let k = 0; k < (big ? 14 : 10); k++) {
          Effects.addSparkLine(
            impX + (Math.random() - 0.5) * (big ? 78 : 48),
            GY() - 8,
            -Math.PI * 0.15 - Math.random() * Math.PI * 0.7,
            (big ? 34 : 28) + Math.random() * 18,
            k % 2 === 0 ? '#ffffff' : '#ff2244'
          );
        }
      }
      if (t >= 3 && t <= 8 && !this.hitPlayerThisAttack) {
        const halfW = big ? 126 : 90;
        const minY = GY() - (big ? 72 : 56);
        if (Math.abs(player.x - (this.x + this.facing * 12)) < halfW && player.y >= minY) {
          this.hitPlayerThisAttack = true;
          const kDir = Math.abs(player.x - this.x) < 4 ? this.facing : player.x < this.x ? -1 : 1;
          player.receiveAttack(28, kDir, this.x + this.facing * 18, GY() - 22, false, this);
          if (player.state === 'HURT') {
            player.vx = kDir * 7.5;
            player.vy = -3.6;
          }
        }
      }
      if (t >= 22) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_SHIDEN_TENRAI') {
      this.p2Pose = 'stand';
      this.lowerPose = 'SEAL';
      if (t >= 20) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_SHURA_EXECUTION') {
      const prevT = t - dt;
      this.foldOpened = true;
      if (this.shuraExecPhase === 'LAUNCH') {
        this.vx = 0;
        this.p2Pose = 'crouch';
        this.lowerPose = 'SEAL';
        if (player.state === 'ENGULFED' && player.engulfMode === 'ASHURA_BIND') {
          this.shuraExecPhase = 'APPROACH';
          this.stateTimer = 0;
        } else if (!this.captureArms.some((a) => a.state === 'FLYING' || a.state === 'LATCHED')) {
          this.shuraExecPhase = 'NONE';
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else if (this.shuraExecPhase === 'APPROACH') {
        if (player.state !== 'ENGULFED' || player.engulfMode !== 'ASHURA_BIND') {
          for (const ca of this.captureArms) ca.state = 'RETURNING';
          this.shuraExecPhase = 'NONE';
          this.state = 'RECOVER';
          this.stateTimer = 0;
          return;
        }
        const dir = this.bindAnchorX < this.x ? -1 : 1;
        this.facing = dir;
        this.p2Pose = 'stand';
        this.katanaPose = 'IDLE';
        this.lowerPose = 'REST';
        this.walkCycle += 0.085 * dt;
        this.x = clamp(this.x + dir * 1.3 * dt, 36, WW() - 36);
        if (Math.abs(this.bindAnchorX - this.x) <= 44 || t >= 330) {
          this.shuraExecPhase = 'COMBO';
          this.stateTimer = 0;
          this.currentTone = 'RED';
          this.katanaPose = 'OVERHEAD';
          this.p2Pose = 'crouch';
          Sound.bossWarn(true);
          Sound.eyeFlash();
          Effects.addShockwave(this.x, GY() - 50, '#ff2244', 82, 3.0);
          Effects.spawnFloatingText(this.x, GY() - 82, '奥義・修羅天地両断!!', '#ff3366', 25);
        }
      } else if (this.shuraExecPhase === 'COMBO') {
        if (player.state !== 'ENGULFED' && t < 18) {
          for (const ca of this.captureArms) ca.state = 'RETURNING';
          this.shuraExecPhase = 'NONE';
          this.state = 'RECOVER';
          this.stateTimer = 0;
          return;
        }
        this.vx = 0;
        this.p2Pose = 'crouch';
        if (t < 18 && Math.random() < 0.75) {
          Effects.spawnParticles(this.x - this.facing * 8, GY() - 86, Math.random() < 0.5 ? '#ff2244' : '#ffe055', 1, 2.2, 1.8, -0.05);
        }
        if (prevT < 18 && t >= 18) {
          Sound.bossSlam();
          Sound.ultimate(false);
          Effects.triggerImpactFrame(3);
          Effects.triggerFlash(0.55, '#ff1155');
          Effects.triggerZoom(1.14, 16);
          Effects.shakeMag = Math.max(Effects.shakeMag, 12.0);
          const gx = this.x + this.facing * 36;
          this.spawnFloorImpact(gx, 2, '#ff2266');
          Effects.addShockwave(gx, GY() - 24, '#ffe055', 145, 3.8);
          Effects.addShockwave(gx, GY() - 24, '#ff2266', 105, 3.0);
          Effects.addSlash(gx, GY() - 36, this.facing > 0 ? 0.36 : Math.PI - 0.36, 94, 2.5, '#ffe055', true, 'CRESCENT', 20);
          Effects.addSlash(gx, GY() - 36, this.facing > 0 ? 0.36 : Math.PI - 0.36, 86, 2.4, '#ff2266', true, 'CRESCENT', 15);
          for (let k = 0; k < 10; k++) {
            Effects.addSparkLine(gx, GY() - 28, -Math.PI * 0.15 - Math.random() * Math.PI * 0.7, 30 + Math.random() * 20, k % 2 === 0 ? '#ffffff' : '#ffe055');
          }
          for (const ca of this.captureArms) ca.state = 'RETURNING';
          player.receiveAttack(48, this.facing, gx, GY() - 24, false, this, null, {
            hitEngulfed: true,
            releaseEngulf: true,
          });
        }
        if (t >= 30) {
          this.shuraExecPhase = 'NONE';
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      } else {
        this.shuraExecPhase = 'NONE';
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else {
      if (t >= 14) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    }
  },

  updateSubEntities(dt, player) {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w: WaveProj = this.waves[i];
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.life -= dt;
      if (!w.reflected) {
        if (Math.abs(player.x - w.x) < 18 && Math.abs(player.y - 10 - w.y) < 26) {
          player.receiveAttack(w.dmg, w.vx > 0 ? 1 : -1, w.x, w.y, true, this, () => {
            w.reflected = true;
            const bossCy = this.phase === 2 ? this.y - 48 : this.y - 85;
            const angBack = Math.atan2(bossCy - w.y, this.x - w.x);
            const refSpd = Math.max(11, Math.hypot(w.vx, w.vy) * 1.7);
            w.vx = Math.cos(angBack) * refSpd;
            w.vy = Math.sin(angBack) * refSpd;
            w.life = 100;
            this.addPosture!(24);
            Effects.spawnFloatingText(player.x, player.y - 32, '紫電返し!!', '#66ffff', 22);
          });
          if (!w.reflected) {
            this.waves.splice(i, 1);
            continue;
          }
        }
      } else {
        const bossCy = this.phase === 2 ? this.y - 48 : this.y - 85;
        if (Math.hypot(w.x - this.x, w.y - bossCy) < 52) {
          const refDmg = w.isCloneShot ? 95 : 220;
          player.registerHit(refDmg, true);
          this.onHit(refDmg, w.x, w.y, true, `反射 ${refDmg}!`);
          this.addPosture!(42);
          this.waves.splice(i, 1);
          continue;
        }
      }
      if (w.life <= 0 || w.x < -30 || w.x > WW() + 30 || w.y > GY() + 40) this.waves.splice(i, 1);
    }

    for (let i = this.floatingSwords.length - 1; i >= 0; i--) {
      const fs: FloatingSword = this.floatingSwords[i];
      if (fs.stuck) {
        fs.stuckTimer = (fs.stuckTimer ?? 0) + dt;
        const maxS = fs.stuckMax ?? 50;
        const gx = fs.groundX ?? fs.x;
        if (fs.stuckTimer > maxS * 0.45 && Math.random() < 0.55) {
          Effects.spawnParticles(gx + (Math.random() - 0.5) * 18, GY() - 8 - Math.random() * 22, Math.random() < 0.5 ? '#ff2244' : '#e879f9', 1, 2.2, 1.6, -0.04);
        }
        if (fs.stuckTimer >= maxS) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 6.2);
          Effects.addShockwave(gx, GY() - 10, '#ff2244', 72, 3.2);
          Effects.addShockwave(gx, GY() - 10, '#c084fc', 54, 2.5);
          Effects.spawnParticles(gx, GY() - 14, '#ff3366', 18, 4.4, 2.0, -0.06);
          for (let k = 0; k < 6; k++) {
            Effects.addSparkLine(gx, GY() - 12, -Math.PI * 0.1 - Math.random() * Math.PI * 0.8, 24 + Math.random() * 14, k % 2 === 0 ? '#ff2244' : '#ffe055');
          }
          if (Math.abs(player.x - gx) < 46 && player.y >= GY() - 78) {
            player.receiveAttack(24, player.x < gx ? -1 : 1, gx, GY() - 18, false, this);
          }
          this.floatingSwords.splice(i, 1);
        }
        continue;
      }

      fs.life -= dt;
      if (!fs.launched) {
        fs.delay -= dt;
        if (fs.delay > 9) {
          fs.ang = Math.atan2(player.y - 12 - fs.y, player.x - fs.x);
        }
        if (fs.delay <= 0) {
          fs.launched = true;
          const spd = this.phase === 2 ? 9.0 : 7.2;
          fs.vx = Math.cos(fs.ang) * spd;
          fs.vy = Math.sin(fs.ang) * spd;
          this.swordCmdArm = fs.armIdx ?? 0;
          this.swordCmdTimer = 12;
          Sound.swordSwing();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
          Effects.addShockwave(fs.x, fs.y, '#c084fc', 56, 2.8);
          Effects.spawnParticles(fs.x, fs.y, '#e879f9', 18, 4.2, 2.0, 0.04);
        }
      } else {
        fs.x += fs.vx * dt;
        fs.y += fs.vy * dt;
        if (Math.random() < 0.72) {
          Effects.spawnParticles(fs.x - Math.cos(fs.ang) * 48, fs.y - Math.sin(fs.ang) * 48, fs.reflected ? '#66ffff' : '#c084fc', 2, 1.5, 1.7, 0);
        }
        if (!fs.reflected) {
          const tipX = fs.x + Math.cos(fs.ang) * 72;
          const tipY = fs.y + Math.sin(fs.ang) * 72;
          const midX = fs.x + Math.cos(fs.ang) * 24;
          const midY = fs.y + Math.sin(fs.ang) * 24;
          const baseX = fs.x - Math.cos(fs.ang) * 24;
          const baseY = fs.y - Math.sin(fs.ang) * 24;
          const isParryReady = player.state === 'PARRY' && (player.parryWindow ?? 0) > 0;
          const hitRad = isParryReady ? 32 : 20;
          const hitBlade =
            Math.hypot(player.x - tipX, player.y - 10 - tipY) < hitRad ||
            Math.hypot(player.x - midX, player.y - 10 - midY) < hitRad ||
            Math.hypot(player.x - baseX, player.y - 10 - baseY) < hitRad;
          if (hitBlade) {
            player.receiveAttack(fs.dmg ?? 30, fs.vx > 0 ? 1 : -1, tipX, tipY, !fs.isRed, this, () => {
              fs.reflected = true;
              const angBack = Math.atan2(this.y - 105 - fs.y, this.x - fs.x);
              fs.vx = Math.cos(angBack) * 12.2;
              fs.vy = Math.sin(angBack) * 12.2;
              fs.ang = angBack;
              fs.life = 90;
              this.addPosture!(30);
              Effects.spawnFloatingText(player.x, player.y - 28, '巨刀弾き返し!', '#66ffff', 22);
            });
            if (!fs.reflected) {
              this.floatingSwords.splice(i, 1);
              continue;
            }
          } else if (tipY >= GY() - 2 || fs.y >= GY() + 18) {
            if (this.phase === 2) {
              const impX = clamp(tipY >= GY() - 2 ? tipX : fs.x, 36, WW() - 36);
              fs.stuck = true;
              fs.stuckTimer = 0;
              fs.stuckMax = 50;
              fs.groundX = impX;
              fs.ang = Math.atan2(Math.max(0.35, Math.sin(fs.ang)), Math.cos(fs.ang));
              fs.x = impX - Math.cos(fs.ang) * 46;
              fs.y = GY() - Math.sin(fs.ang) * 46;
              fs.vx = 0;
              fs.vy = 0;
              fs.life = 90;
              Sound.swordSwing();
              this.spawnFloorImpact(impX, 2, '#c084fc');
              Effects.addShockwave(impX, GY(), '#ff2244', 46, 2.2);
              Effects.shakeMag = Math.max(Effects.shakeMag, 4.2);
              continue;
            }
            const impX = tipY >= GY() - 2 ? tipX : fs.x;
            this.spawnFloorImpact(impX, 2, '#c084fc');
            Effects.addShockwave(impX, GY(), '#c084fc', 54, 2.5);
            Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
            this.floatingSwords.splice(i, 1);
            continue;
          }
        } else if (Math.hypot(fs.x - this.x, fs.y - (this.y - 105)) < 54) {
          player.registerHit(180, true);
          this.onHit(180, fs.x, fs.y, true, '大妖刀返し 180!');
          this.addPosture!(42);
          Effects.addShockwave(fs.x, fs.y, '#66ffff', 82, 3.5);
          this.floatingSwords.splice(i, 1);
          continue;
        }
      }
      if (fs.life <= 0 || fs.y > GY() + 72 || fs.x < -90 || fs.x > WW() + 90) this.floatingSwords.splice(i, 1);
    }

    for (let i = this.thunders.length - 1; i >= 0; i--) {
      const th: ThunderPillar = this.thunders[i];
      th.timer += dt;
      const strikeT = th.isP2Thick ? 26 : 24;
      const endHitT = th.isP2Thick ? 34 : 30;
      const hitW = th.isP2Thick ? 32 : 18;
      const endLifeT = th.isP2Thick ? 42 : 36;
      if (th.timer >= strikeT && th.timer < endHitT) {
        if (!th.hitDone && Math.abs(player.x - th.x) < hitW) {
          th.hitDone = true;
          player.receiveAttack(th.dmg ?? 30, player.x < th.x ? -1 : 1, th.x, player.y - 10, false, this);
        }
        if (th.timer - dt < strikeT) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, th.isP2Thick ? 8.0 : 4.8);
          this.thunderCmdSide = 1 - this.thunderCmdSide;
          this.thunderCmdTimer = 8;
          this.spawnFloorImpact(th.x, th.isP2Thick ? 2 : 1, th.isP2Thick ? '#ff3388' : '#e879f9');
          Effects.addShockwave(th.x, GY(), th.isP2Thick ? '#ff3388' : '#e879f9', th.isP2Thick ? 92 : 54, th.isP2Thick ? 3.4 : 2.5);
          if (th.isP2Thick) {
            Effects.addShockwave(th.x, GY(), '#c084fc', 68, 2.5);
            Effects.spawnParticles(th.x, GY() - 8, '#ff3388', 16, 4.8, 2.2, -0.06);
          }
          for (let k = 0; k < (th.isP2Thick ? 10 : 6); k++) {
            Effects.addSparkLine(th.x, GY() - 6, -Math.PI * 0.15 - Math.random() * Math.PI * 0.7, (th.isP2Thick ? 26 : 18) + Math.random() * 14, k % 2 === 0 ? '#ffffff' : th.isP2Thick ? '#ff3388' : '#d946ef');
          }
        }
      }
      if (th.timer >= endLifeT) this.thunders.splice(i, 1);
    }

    for (let i = this.fissures.length - 1; i >= 0; i--) {
      const fw: FissureWave = this.fissures[i];
      fw.x += fw.vx * dt;
      fw.life -= dt;
      if (Math.random() < 0.85) {
        Effects.spawnParticles(fw.x + (Math.random() - 0.5) * 26, GY() - 6 - Math.random() * 24, Math.random() < 0.5 ? '#ff2266' : '#e879f9', 2, 3.2, 2.1, -0.07);
      }
      if (Math.random() < 0.25) {
        Effects.addShockwave(fw.x, GY() - 10, '#ff2266', 44, 2);
      }
      if (fw.hitCd > 0) fw.hitCd -= dt;
      if (fw.hitCd <= 0 && Math.abs(player.x - fw.x) < 28 && player.y >= GY() - 62) {
        fw.hitCd = 20;
        player.receiveAttack(24, fw.vx > 0 ? 1 : -1, fw.x, GY() - 16, false, this);
      }
      if (fw.life <= 0 || fw.x < 10 || fw.x > WW() - 10) this.fissures.splice(i, 1);
    }

    for (let i = this.heavenBlasts.length - 1; i >= 0; i--) {
      const hb: HeavenBlastZone = this.heavenBlasts[i];
      hb.timer += dt;
      if (hb.timer - dt < 20 && hb.timer >= 20) {
        Sound.bossSlam();
        Sound.ultimate(false);
        Effects.shakeMag = Math.max(Effects.shakeMag, 12.5);
        Effects.triggerFlash(0.28, hb.isFlameAura ? '#f97316' : '#d946ef');
        Effects.addShockwave(hb.x, GY() - 10, hb.isFlameAura ? '#f97316' : '#ff3388', 185, 4);
        Effects.addShockwave(hb.x, GY() - 10, hb.isFlameAura ? '#fde047' : '#d946ef', 155, 3);
        this.spawnFloorImpact(hb.x - 105, 2, hb.isFlameAura ? '#f97316' : '#ff3388');
        this.spawnFloorImpact(hb.x + 105, 2, hb.isFlameAura ? '#f97316' : '#ff3388');
        for (let k = -5; k <= 5; k++) {
          const px = clamp(hb.x + k * 32, 30, WW() - 30);
          Effects.spawnParticles(px, GY() - 6, hb.isFlameAura ? '#fb923c' : '#e879f9', 6, 5.2, 2.2, -0.09);
          Effects.addSparkLine(px, GY() - 10, -Math.PI * 0.5 + (Math.random() - 0.5) * 0.75, 30 + Math.random() * 20, hb.isFlameAura ? '#fde047' : '#ff3388');
          this.groundChunks.push({
            x: px,
            y: GY() - 4,
            vx: k * 0.55 + (Math.random() - 0.5) * 2.4,
            vy: -4.2 - Math.random() * 3.8,
            size: 3 + Math.floor(Math.random() * 4),
            color: hb.isFlameAura ? (Math.random() < 0.5 ? '#7c2d12' : '#f97316') : Math.random() < 0.5 ? '#2e1065' : '#9333ea',
            life: 0,
            maxLife: 24 + Math.random() * 14,
          });
        }
      }
      if (hb.timer >= 20 && hb.timer <= 25 && !hb.hitDone) {
        if (Math.abs(player.x - hb.x) < 175 && player.y > GY() - 92) {
          hb.hitDone = true;
          player.receiveAttack(hb.dmg, player.x < hb.x ? -1 : 1, hb.x, GY() - 26, true, this);
        }
      }
      if (hb.timer >= 42) this.heavenBlasts.splice(i, 1);
    }

    for (let i = this.floorSpears.length - 1; i >= 0; i--) {
      const sp: FloorSpear = this.floorSpears[i];
      sp.timer += dt;
      if (sp.timer - dt < 26 && sp.timer >= 26) {
        Effects.addShockwave(sp.x, GY(), '#ff3388', 36, 2);
        Effects.spawnParticles(sp.x, GY() - 4, '#ff4488', 10, 3.2, 2, 0.08);
      }
      if (sp.hitCd > 0) sp.hitCd -= dt;
      if (sp.timer >= 28 && sp.timer <= 76 && sp.hitCd <= 0) {
        const sIdx = Math.abs(sp.idx ?? 0);
        const hitH = sIdx === 0 ? 44 : sIdx === 1 ? 38 : 30;
        if (Math.abs(player.x - sp.x) < 8 && player.y >= GY() - hitH) {
          sp.hitCd = 24;
          player.receiveAttack(sp.dmg ?? 20, player.x < sp.x ? -1 : 1, sp.x, GY() - 16, false, this);
        }
      }
      if (sp.timer >= 86) this.floorSpears.splice(i, 1);
    }

    for (let i = this.crossLines.length - 1; i >= 0; i--) {
      const cl: CrossLine = this.crossLines[i];
      cl.timer += dt;
      if (cl.timer >= 28 && cl.timer < 35 && !cl.hitDone) {
        if (cl.timer - dt < 28) {
          Sound.swordSwing();
          Effects.shakeMag = Math.max(Effects.shakeMag, 5.5);
          const mx = (cl.x1 + cl.x2) * 0.5;
          const my = (cl.y1 + cl.y2) * 0.5;
          const cutA = Math.atan2(cl.y2 - cl.y1, cl.x2 - cl.x1);
          for (let k = -2; k <= 2; k++) {
            const px = mx + Math.cos(cutA) * k * 42;
            const py = my + Math.sin(cutA) * k * 42;
            Effects.addSparkLine(px, py, cutA + (Math.random() - 0.5) * 0.6, 22 + Math.random() * 14, k === 0 ? '#ffffff' : cl.isFlameAura ? '#fb923c' : '#ff3388');
          }
        }
        const d = BossUtil.pointToSeg(player.x, player.y - 10, cl.x1, cl.y1, cl.x2, cl.y2);
        if (d < 14) {
          cl.hitDone = true;
          player.receiveAttack(cl.dmg ?? 32, player.x < this.x ? -1 : 1, player.x, player.y - 10, false, this);
        }
      }
      if (cl.timer >= 42) this.crossLines.splice(i, 1);
    }

    const hipYNow = this.p2HipY ?? -50;
    const tiltSin = Math.sin(this.p2TorsoTilt ?? 0);
    const tiltCos = Math.cos(this.p2TorsoTilt ?? 0);
    for (let i = this.captureArms.length - 1; i >= 0; i--) {
      const ca: CaptureArmProj = this.captureArms[i];
      const lx = ca.armIdx === 4 ? -25 : 17;
      const ly = -36;
      const shX = this.x + this.facing * (lx * tiltCos - ly * tiltSin);
      const shY = this.y + hipYNow + lx * tiltSin + ly * tiltCos;

      if (ca.state === 'FLYING') {
        if (ca.delay > 0) {
          ca.delay -= dt;
          ca.x = lerp(ca.x, shX + this.facing * (ca.armIdx === 4 ? -12 : 12), 0.25 * dt);
          ca.y = lerp(ca.y, shY - 12, 0.25 * dt);
          ca.ang = Math.atan2(player.y - 16 - ca.y, player.x - ca.x);
          continue;
        }
        ca.life -= dt;
        const alreadyBound = player.state === 'ENGULFED' && player.engulfMode === 'ASHURA_BIND';
        const tgtX = alreadyBound ? this.bindAnchorX : player.x;
        const tgtY = alreadyBound ? this.bindAnchorY - 16 : player.y - 16;
        const dx = tgtX - ca.x;
        const dy = tgtY - ca.y;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = 6.4;
        ca.vx = lerp(ca.vx, (dx / dist) * speed, 0.14 * dt);
        ca.vy = lerp(ca.vy, (dy / dist) * speed, 0.14 * dt);
        const curSpd = Math.hypot(ca.vx, ca.vy) || 1;
        ca.vx = (ca.vx / curSpd) * speed;
        ca.vy = (ca.vy / curSpd) * speed;
        ca.x += ca.vx * dt;
        ca.y += ca.vy * dt;
        ca.ang = Math.atan2(ca.vy, ca.vx);
        if (Math.random() < 0.65) {
          Effects.spawnParticles(ca.x, ca.y, '#ffe055', 1, 1.5, 1.5, 0);
        }

        const hitDist = Math.hypot(tgtX - ca.x, tgtY - ca.y);
        if (hitDist < 28) {
          if (alreadyBound) {
            ca.state = 'LATCHED';
            player.engulfStruggleMax = 15;
            Sound.bossSlam();
            Effects.addShockwave(this.bindAnchorX, this.bindAnchorY - 14, '#d946ef', 58, 3);
            Effects.spawnFloatingText(this.bindAnchorX, this.bindAnchorY - 48, '双腕拘束強化!!', '#ff4488', 22);
            continue;
          } else {
            let wasParried = false;
            player.receiveAttack(10, ca.vx >= 0 ? 1 : -1, ca.x, ca.y, true, this, () => {
              wasParried = true;
              ca.state = 'RETURNING';
              this.addPosture!(45);
              Effects.addShockwave(ca.x, ca.y, '#66ffff', 64, 3);
              Effects.spawnFloatingText(ca.x, ca.y - 30, '修羅腕弾き返し!! +45', '#66ffff', 22);
            });
            if (wasParried) continue;
            if (player.state === 'HURT') {
              ca.state = 'LATCHED';
              this.bindAnchorX = clamp(player.x, 42, WW() - 42);
              this.bindAnchorY = Math.min(GY(), player.y);
              player.startEngulfed?.(this, 'ASHURA_BIND', 6);
              Sound.bossSlam();
              Effects.addShockwave(this.bindAnchorX, this.bindAnchorY - 14, '#cc44ff', 54, 2.8);
              continue;
            }
          }
        }
        if (ca.life <= 0) {
          ca.state = 'RETURNING';
        }
      } else if (ca.state === 'LATCHED') {
        if (player.state !== 'ENGULFED' || player.engulfMode !== 'ASHURA_BIND') {
          ca.state = 'RETURNING';
        } else {
          ca.x = lerp(ca.x, this.bindAnchorX + ca.grabOffsetX, 0.45 * dt);
          ca.y = lerp(ca.y, this.bindAnchorY + ca.grabOffsetY, 0.45 * dt);
          ca.ang = Math.atan2(this.bindAnchorY - 14 - ca.y, this.bindAnchorX - ca.x);
        }
      } else {
        const dx = shX - ca.x;
        const dy = shY - ca.y;
        const d = Math.hypot(dx, dy);
        if (d < 16) {
          this.captureArms.splice(i, 1);
          continue;
        }
        ca.x += (dx / d) * 14 * dt;
        ca.y += (dy / d) * 14 * dt;
        ca.ang = Math.atan2(dy, dx);
      }
    }
  },

  updateScarf(dt) {
    const gy = GY();
    const hipY = gy - REST_HIP_H + (this.bodyDropY - this.jumpY);
    const shL = this.upperToLocal(-34, hipY - 96);
    const shR = this.upperToLocal(34, hipY - 96);
    const isRoarGale = this.phase === 1 && this.state === 'ATTACK' && this.currentPattern === 'P1_ROAR_SHOCKWAVE';
    const updateSide = (nodes: Array<{ x: number; y: number }>, ax: number, ay: number, dir: number) => {
      if (nodes.length === 0) return;
      nodes[0].x = ax;
      nodes[0].y = ay;
      const wind = (isRoarGale ? 6.4 : this.state === 'ATTACK' ? 3.4 : 1.1) * dir;
      const flutter = Math.sin((this.breathPhase ?? 0) * (isRoarGale ? 4.2 : 1.9) + dir) * (isRoarGale ? 2.8 : 1.4);
      for (let i = 1; i < nodes.length; i++) {
        const p = nodes[i - 1];
        const c = nodes[i];
        const archY = i <= 4 ? -12 + i * 2.5 : 8;
        c.x = lerp(c.x, p.x + dir * (11 - i * 0.6) + wind, 0.24 * dt);
        c.y = lerp(c.y, p.y + archY * 0.35 + flutter * (i * 0.22), 0.24 * dt);
        const dx = c.x - p.x;
        const dy = c.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 13) {
          c.x = p.x + (dx / dist) * 13;
          c.y = p.y + (dy / dist) * 13;
        }
      }
    };
    updateSide(this.scarfLeft, shL.lx, shL.ly, -1);
    updateSide(this.scarfRight, shR.lx, shR.ly, 1);
  },

  updateP2Mantle(dt) {
    const hipY = this.p2HipY;
    const tiltSin = Math.sin(this.p2TorsoTilt);
    const tiltCos = Math.cos(this.p2TorsoTilt);
    const relVx = clamp(-this.vx * this.facing * 0.9, -7.5, 7.5);
    const phaseT = this.breathPhase ?? 0;
    const isAttacking = this.state === 'ATTACK' || this.state === 'MOVE';

    // 1. 首元から後ろへ長くたなびく漆黒マフラー（体に対して長め・10節）
    if (this.p2Scarf && this.p2Scarf.length > 0) {
      const sx = -5;
      const sy = -24;
      this.p2Scarf[0].x = sx * tiltCos - sy * tiltSin;
      this.p2Scarf[0].y = hipY + sx * tiltSin + sy * tiltCos;
      const windX = (isAttacking ? -9.2 : -7.6) + relVx * 1.15;
      for (let i = 1; i < this.p2Scarf.length; i++) {
        const prev = this.p2Scarf[i - 1];
        const cur = this.p2Scarf[i];
        const wave = Math.sin(phaseT * 2.4 - i * 0.65) * (0.9 + i * 0.28);
        const targetDy = 0.25 + wave + clamp(this.vy * 0.22, -2.5, 2.5);
        cur.x = lerp(cur.x, prev.x + windX, 0.28 * dt);
        cur.y = lerp(cur.y, prev.y + targetDy, 0.28 * dt);
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 7.6) {
          cur.x = prev.x + (dx / dist) * 7.6;
          cur.y = prev.y + (dy / dist) * 7.6;
        }
      }
    }

    // 2. 袴の下部後方へ流す千切れ黒帯2本（斜め下の拳腕と重ならない位置）
    const configs = [
      { ax: -10, ay: 18, dir: -1, yBias: 4.0, seg: 5.8, phaseOff: 0.0, reach: 5.2 },
      { ax: -12, ay: 22, dir: -1, yBias: 4.8, seg: 5.4, phaseOff: 1.8, reach: 4.6 },
    ];

    for (let r = 0; r < configs.length; r++) {
      const nodes = this.p2Ribbons[r];
      if (!nodes || nodes.length === 0) continue;
      const cfg = configs[r];
      nodes[0].x = cfg.ax * tiltCos - cfg.ay * tiltSin;
      nodes[0].y = hipY + cfg.ax * tiltSin + cfg.ay * tiltCos;

      const spreadWind =
        (isAttacking ? -7.0 : -cfg.reach) + Math.sin(phaseT * 1.4 + cfg.phaseOff) * 0.7;
      for (let i = 1; i < nodes.length; i++) {
        const prev = nodes[i - 1];
        const cur = nodes[i];
        const flutter = Math.sin(phaseT * 2.2 + i * 0.85 + cfg.phaseOff) * (1.1 + i * 0.28);
        const targetDx = spreadWind + relVx * 0.85;
        const targetDy = (i <= 2 ? cfg.yBias * 0.45 : cfg.yBias) + flutter * 0.4 + clamp(this.vy * 0.25, -2.5, 2.5);
        cur.x = lerp(cur.x, prev.x + targetDx, 0.26 * dt);
        cur.y = lerp(cur.y, prev.y + targetDy, 0.26 * dt);
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const dist = Math.hypot(dx, dy);
        if (dist > cfg.seg) {
          cur.x = prev.x + (dx / dist) * cfg.seg;
          cur.y = prev.y + (dy / dist) * cfg.seg;
        }
      }
    }
  },

  computeP2Rig(pose, katanaPose, _foldOpened, lowerPose, breathVal, motion) {
    let hipY =
      pose === 'crouch'
        ? -48
        : pose === 'leap'
          ? -53
          : pose === 'kneel'
            ? -38
            : -58 + breathVal * 0.55;
    let torsoTilt = pose === 'crouch' ? 0.16 : pose === 'leap' ? 0.14 : pose === 'kneel' ? 0.22 : 0.05;
    let headPitch = pose === 'crouch' ? -0.04 : pose === 'kneel' ? 0.18 : 0.04;

    // 3段6臂レイアウト：
    // ・ウデ1・2（0: 奥側、3: 手前側）：斬撃用（大太刀＋太刀）
    // ・ウデ3・4（2: 奥側、5: 手前側）：打撃用（重装拳）
    // ・ウデ5・6（1: 奥上、4: 手前上）：妖術用（浮遊印腕）
    const sorceryHover = breathVal * 0.25;
    const hands: Array<{ x: number; y: number }> = [
      { x: 13.5, y: hipY + 14.5 + breathVal * 0.35 },
      { x: 28, y: hipY - 72 + sorceryHover },
      { x: 24, y: hipY + 9 + breathVal * 0.3 },
      { x: -11, y: hipY + 14.0 + breathVal * 0.35 },
      { x: -34, y: hipY - 72 + sorceryHover },
      { x: -23, y: hipY + 9 + breathVal * 0.3 },
    ];
    const rots = [0.24, -1.55, 0, 0.42, -1.6, 0];
    const visible = [true, false, false, true, false, false];
    const weapons: Array<'great' | 'long' | 'wakizashi'> = ['great', 'long', 'wakizashi', 'long', 'long', 'wakizashi'];
    const auraFists = [false, false, false, false, false, false];
    const soriFlips = [1, 1, 1, 1, 1, 1];

    if (pose === 'kneel') {
      hands[0] = { x: 14.5, y: hipY + 12 };
      hands[1] = { x: 28, y: hipY - 68 + sorceryHover };
      hands[2] = { x: 23, y: hipY + 8 };
      hands[3] = { x: -11, y: hipY + 12 };
      hands[4] = { x: -34, y: hipY - 68 + sorceryHover };
      hands[5] = { x: -22, y: hipY + 8 };
      rots[0] = 0.36;
      rots[3] = 0.48;
      return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
    }

    const setHand = (idx: number, x: number, y: number, rot?: number, soriFlip = 1) => {
      hands[idx].x = x;
      hands[idx].y = y;
      if (rot !== undefined) rots[idx] = rot;
      soriFlips[idx] = soriFlip;
    };
    const lerpHand = (idx: number, x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, p: number, soriFlip = 1) => {
      hands[idx].x = lerp(x0, x1, p);
      hands[idx].y = lerp(y0, y1, p);
      let dr = r1 - r0;
      while (dr > Math.PI) dr -= Math.PI * 2;
      while (dr < -Math.PI) dr += Math.PI * 2;
      rots[idx] = r0 + dr * p;
      soriFlips[idx] = soriFlip;
    };
    const easeOut = (v: number) => 1 - Math.pow(1 - clamp(v, 0, 1), 2.4);
    const easeInOut = (v: number) => {
      const c = clamp(v, 0, 1);
      return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
    };

    // 緩急のある堂々とした歩行モーション（ゆっくりだが重圧感ある歩み）
    if (
      motion &&
      (motion.state === 'MOVE' ||
        (motion.state === 'ATTACK' && motion.pattern === 'P2_SHURA_EXECUTION' && this.shuraExecPhase === 'APPROACH'))
    ) {
      const step = Math.sin(this.walkCycle ?? 0);
      hipY = -58 + Math.abs(step) * 1.6;
      torsoTilt = 0.08 + step * 0.02;
      headPitch = 0.03;
      hands[0] = { x: 12.5 - step * 1.2, y: hipY + 14.5 + step * 1.0 };
      rots[0] = 0.26 + step * 0.04;
      hands[3] = { x: -11.5 + step * 1.0, y: hipY + 14.0 - step * 0.9 };
      rots[3] = 0.44 - step * 0.04;
      hands[2] = { x: 23.5 + step * 0.8, y: hipY + 9 + step * 0.6 };
      hands[5] = { x: -22.5 - step * 0.8, y: hipY + 9 - step * 0.6 };
      return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
    }

    // ---------------- 進行度連動・役割別6本腕モーションソルバー（緩急・1Fスナップ・残心・全刀上から振り下ろし） ----------------
    if (motion && (motion.state === 'WINDUP' || motion.state === 'ATTACK')) {
      const pat = motion.pattern;
      const st = motion.state;
      const t = Math.max(0, motion.stateTimer);
      const wp = clamp(t / Math.max(1, motion.windupDur), 0, 1);

      if (pat === 'P2_SHINSOKU_IAI') {
        if (st === 'WINDUP') {
          const chargeWp = this.p2IaEnragedDelay ? clamp(t / 18, 0, 1) : wp;
          const e = easeOut(chargeWp);
          const teleStart = 18 + this.p2IaHoldDur;
          const inHold = this.p2IaEnragedDelay && t >= 18 && t < teleStart;
          const inTele = this.p2IaEnragedDelay && t >= teleStart;
          const tremble = inHold ? Math.sin(t * 1.8) * 0.9 : 0;
          hipY = lerp(-58, -44, e);
          torsoTilt = lerp(0.05, 0.28, e);
          headPitch = -0.06;
          lerpHand(0, 13.5, hipY + 14, 0.24, -16 + tremble, hipY + 7, 2.82, e);
          lerpHand(3, -11, hipY + 14, 0.42, -14 + tremble, hipY + 9, 2.94, e);
          setHand(2, lerp(24, -12, e), hipY + 9);
          setHand(5, lerp(-23, -20, e), hipY + 9);
          setHand(1, lerp(28, 20, e), hipY - lerp(72, 76, e));
          setHand(4, lerp(-34, -24, e), hipY - lerp(72, 76, e));
          auraFists[1] = this.p2IaEnragedDelay ? inTele : wp > 0.35;
          auraFists[4] = this.p2IaEnragedDelay ? inTele : wp > 0.35;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        if (t < 4.5) {
          // 消失中：出現後の上から下への一閃へ繋ぐ上段発射構え
          hipY = -44;
          torsoTilt = -0.08;
          headPitch = -0.08;
          setHand(0, -10, hipY - 36, -2.28, 1);
          setHand(3, -12, hipY - 32, -2.08, 1);
          setHand(2, -14, hipY + 10);
          setHand(5, -22, hipY + 10);
          setHand(1, 18, hipY - 76);
          setHand(4, -22, hipY - 76);
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: true };
        }
        if (t < 10.5) {
          // 出現1Fスナップ：必ず上から下へ振り抜く一閃！
          const p = easeOut((t - 4.5) / 2.2);
          hipY = -46;
          torsoTilt = lerp(-0.08, 0.38, p);
          headPitch = -0.06;
          lerpHand(0, -10, hipY - 36, -2.28, 38, hipY + 8, 0.48, p, 1);
          lerpHand(3, -12, hipY - 32, -2.08, 28, hipY + 12, 0.58, p, 1);
          setHand(2, lerp(-14, -18, p), hipY + 10);
          setHand(5, lerp(-22, -28, p), hipY + 10);
          setHand(1, lerp(18, 40, p), hipY - 70);
          setHand(4, lerp(-22, -44, p), hipY - 70);
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 7.2 };
        }
        // t >= 10.5：遅効真空斬撃波放ち＆低く構えた残心ホールド
        const p2 = easeOut((t - 10.5) / 2.4);
        hipY = lerp(-46, -50, p2);
        torsoTilt = lerp(0.38, 0.22, p2);
        headPitch = -0.04;
        setHand(0, 38, hipY + 10, 0.52, 1);
        setHand(3, 28, hipY + 12, 0.58, 1);
        setHand(2, -16, hipY + 10);
        setHand(5, -26, hipY + 10);
        setHand(1, 42, hipY - 72);
        setHand(4, -46, hipY - 72);
        auraFists[1] = t < 13.5;
        auraFists[4] = t < 13.5;
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 12.2 };
      }

      if (pat === 'P2_ROKUKAI_DANCE') {
        if (st === 'WINDUP') {
          const e = easeOut(motion.zanreiDelay ? clamp(wp * 1.45, 0, 1) : wp);
          if (motion.comboLeft === 1) {
            // 6拍目フィニッシュ前タメ（ディレイ版なら高上段で一瞬溜め保持）
            const tremble = motion.zanreiDelay && wp > 0.55 ? Math.sin(t * 1.9) * 1.4 : 0;
            hipY = lerp(-48, -55, e);
            torsoTilt = lerp(0.16, -0.20, e);
            headPitch = -0.06;
            lerpHand(0, 38, hipY + 9, 0.56, 14 + tremble, hipY - 46, -2.18, e, 1);
            lerpHand(3, 30, hipY + 10, 0.52, -8, hipY - 42, -1.88, e, 1);
            setHand(2, 22, hipY + 4);
            setHand(5, -20, hipY + 4);
            auraFists[2] = true;
            auraFists[5] = true;
            setHand(1, lerp(24, 18, e), hipY - 84);
            setHand(4, lerp(-28, -22, e), hipY - 84);
            auraFists[1] = true;
            auraFists[4] = true;
          } else {
            // 初撃・各段間の構え（必ず両刀を上段へ構えて上から振り下ろす）
            hipY = lerp(-58, -47, e);
            torsoTilt = lerp(0.05, 0.14, e);
            lerpHand(0, 13.5, hipY + 14, 0.24, 14, hipY - 40, -2.18, e, 1);
            lerpHand(3, -11, hipY + 14, 0.42, -10, hipY - 38, -2.02, e, 1);
            setHand(2, 18, hipY + 7);
            setHand(5, -18, hipY + 7);
            setHand(1, 26, hipY - 72);
            setHand(4, -32, hipY - 72);
          }
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        const hitIdx = clamp(7 - motion.comboLeft, 1, 6);
        const strikeStart = hitIdx === 6 ? 3.5 : 2.0;
        const p = easeOut((t - strikeStart) / (hitIdx === 6 ? 2.4 : 2.2));
        const liftP = easeOut((t - 5.0) / 7.5);
        hipY = hitIdx % 2 === 1 ? -46 : -49;
        torsoTilt = hitIdx === 6 ? lerp(-0.18, 0.36, p) : hitIdx % 2 === 1 ? 0.26 : 0.18;
        headPitch = -0.05;

        if (hitIdx === 1) {
          if (t < strikeStart) {
            setHand(0, 14, hipY - 40, -2.18, 1);
          } else {
            lerpHand(0, 14, hipY - 40, -2.18, 38, hipY + 6, 0.48, p, 1);
          }
          setHand(3, -10, hipY - 38, -2.02, 1);
          setHand(2, 10, hipY + 8);
          setHand(5, -24, hipY + 6);
        } else if (hitIdx === 2) {
          if (t < strikeStart) {
            setHand(3, -10, hipY - 38, -2.02, 1);
          } else {
            lerpHand(3, -10, hipY - 38, -2.02, 36, hipY + 8, 0.52, p, 1);
          }
          if (t < 5.0) setHand(0, 38, hipY + 6, 0.48, 1);
          else lerpHand(0, 38, hipY + 6, 0.48, 12, hipY - 40, -2.16, liftP, 1);
          setHand(2, -12, hipY + 8);
          setHand(5, 16, hipY + 6);
        } else if (hitIdx === 3) {
          if (t < strikeStart) {
            setHand(0, 12, hipY - 40, -2.16, 1);
          } else {
            lerpHand(0, 12, hipY - 40, -2.16, 39, hipY + 5, 0.46, p, 1);
          }
          if (t < 5.0) setHand(3, 36, hipY + 8, 0.52, 1);
          else lerpHand(3, 36, hipY + 8, 0.52, -8, hipY - 38, -1.96, liftP, 1);
          setHand(2, 16, hipY + 8);
          setHand(5, -22, hipY + 8);
        } else if (hitIdx === 4) {
          if (t < strikeStart) {
            setHand(3, -8, hipY - 38, -1.96, 1);
          } else {
            lerpHand(3, -8, hipY - 38, -1.96, 37, hipY + 10, 0.54, p, 1);
          }
          if (t < 5.0) setHand(0, 39, hipY + 5, 0.46, 1);
          else lerpHand(0, 39, hipY + 5, 0.46, 10, hipY - 42, -2.18, liftP, 1);
          setHand(2, -14, hipY + 8);
          setHand(5, 18, hipY + 8);
        } else if (hitIdx === 5) {
          if (t < strikeStart) {
            setHand(0, 10, hipY - 42, -2.18, 1);
          } else {
            lerpHand(0, 10, hipY - 42, -2.18, 40, hipY + 9, 0.56, p, 1);
          }
          setHand(3, 30, hipY + 10, 0.52, 1);
          setHand(2, 20, hipY + 5);
          setHand(5, -20, hipY + 5);
        } else {
          // 6打目：小跳躍タメ(t<3.5)→t=3.5で天地両断スナップ（必ず上から下）！
          if (t < 3.5) {
            hipY = -54;
            torsoTilt = -0.18;
            setHand(0, 14, hipY - 45, -2.14, 1);
            setHand(3, -8, hipY - 42, -1.88, 1);
            setHand(2, 22, hipY + 4);
            setHand(5, -20, hipY + 4);
            auraFists[2] = true;
            auraFists[5] = true;
            setHand(1, 18, hipY - 84);
            setHand(4, -22, hipY - 84);
            auraFists[1] = true;
            auraFists[4] = true;
            return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
          }
          const fp = easeOut((t - 3.5) / 2.2);
          hipY = lerp(-54, -46, fp);
          torsoTilt = lerp(-0.18, 0.36, fp);
          lerpHand(0, 14, hipY - 45, -2.14, 39, hipY + 10, 0.52, fp, 1);
          lerpHand(3, -8, hipY - 42, -1.88, 30, hipY + 14, 0.62, fp, 1);
          setHand(2, lerp(22, -14, fp), hipY + 9);
          setHand(5, lerp(-20, -26, fp), hipY + 9);
          auraFists[2] = t < 9;
          auraFists[5] = t < 9;
        }
        if (hitIdx < 6) {
          const gather = hitIdx / 5;
          setHand(1, lerp(28, 20, gather), hipY - 72 - gather * 6);
          setHand(4, lerp(-34, -24, gather), hipY - 72 - gather * 6);
        } else {
          setHand(1, 42, hipY - 74);
          setHand(4, -46, hipY - 74);
        }
        const snapStrike = hitIdx === 6 ? t >= 3.5 && t < 5.8 : t >= strikeStart && t < strikeStart + 2.2;
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: snapStrike };
      }

      if (pat === 'P2_SORCERY_BARRAGE') {
        if (st === 'WINDUP') {
          const e = easeInOut(wp);
          hipY = lerp(-58, -62, e);
          torsoTilt = lerp(0.05, -0.02, e);
          headPitch = -0.03;
          lerpHand(0, 13.5, hipY + 14, 0.24, 12, hipY + 15, 0.88, e);
          lerpHand(3, -11, hipY + 14, 0.42, -10, hipY + 15, 2.24, e);
          setHand(2, lerp(24, 18, e), lerp(hipY + 9, hipY + 1, e));
          setHand(5, lerp(-23, -18, e), lerp(hipY + 9, hipY + 1, e));
          const arcLift = Math.sin(e * Math.PI) * 9;
          setHand(1, lerp(28, 12, e), hipY - 72 - arcLift - e * 10);
          setHand(4, lerp(-34, -14, e), hipY - 72 - arcLift - e * 10);
          auraFists[1] = true;
          auraFists[4] = true;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        const p = easeOut(t / 3.5);
        hipY = lerp(-62, -59, p);
        torsoTilt = 0.04;
        setHand(0, 12, hipY + 15, 0.88);
        setHand(3, -10, hipY + 15, 2.24);
        setHand(2, 19, hipY + 2);
        setHand(5, -19, hipY + 2);
        setHand(1, lerp(12, 40, p), lerp(hipY - 82, hipY - 68, p));
        setHand(4, lerp(-14, -44, p), lerp(hipY - 82, hipY - 68, p));
        auraFists[1] = t < 12;
        auraFists[4] = t < 12;
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 2.2 };
      }

      if (pat === 'P2_SPACE_REND') {
        if (st === 'WINDUP') {
          const e = easeOut(wp);
          hipY = lerp(-58, -56, e);
          torsoTilt = lerp(0.05, -0.18, e);
          headPitch = -0.06;
          // 刀腕：頭上大上段へ垂直引き上げ ／ 妖術腕：空間裂斬の十字印を頭上に展開
          lerpHand(0, 13.5, hipY + 14, 0.24, 14, hipY - 46, -2.06, e);
          lerpHand(3, -11, hipY + 14, 0.42, -10, hipY - 44, -1.78, e);
          setHand(2, 22, hipY + 5);
          setHand(5, -22, hipY + 5);
          setHand(1, lerp(28, 16, e), hipY - lerp(72, 86, e));
          setHand(4, lerp(-34, -18, e), hipY - lerp(72, 86, e));
          auraFists[1] = wp > 0.35;
          auraFists[4] = wp > 0.35;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        if (t < 3.8) {
          // 振り下ろし直前の極限溜め
          hipY = -57;
          torsoTilt = -0.20;
          headPitch = -0.08;
          setHand(0, 15, hipY - 48, -2.04);
          setHand(3, -10, hipY - 46, -1.74);
          setHand(2, 22, hipY + 5);
          setHand(5, -22, hipY + 5);
          setHand(1, 15, hipY - 87);
          setHand(4, -17, hipY - 87);
          auraFists[1] = true;
          auraFists[4] = true;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        // t >= 3.8：地上両断＋空間十字裂き 1Fスナップ振り下ろし！
        const p = easeOut((t - 3.8) / 2.2);
        hipY = lerp(-57, -44, p);
        torsoTilt = lerp(-0.20, 0.38, p);
        headPitch = lerp(-0.08, 0.12, p);
        lerpHand(0, 15, hipY - 48, -2.04, 38, hipY + 14, 0.68, p, 1);
        lerpHand(3, -10, hipY - 46, -1.74, 28, hipY + 17, 0.78, p, 1);
        setHand(2, lerp(22, -14, p), hipY + 9);
        setHand(5, lerp(-22, -26, p), hipY + 9);
        setHand(1, lerp(15, 44, p), lerp(hipY - 87, hipY - 68, p));
        setHand(4, lerp(-17, -48, p), lerp(hipY - 87, hipY - 68, p));
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 5.8 };
      }

      if (pat === 'P2_GOUKEN_BREAKER') {
        if (st === 'WINDUP') {
          const e = easeOut(wp);
          hipY = lerp(-58, -46, e);
          torsoTilt = lerp(0.05, -0.20, e);
          headPitch = -0.04;
          lerpHand(0, 13.5, hipY + 14, 0.24, -16, hipY + 12, 2.80, e);
          lerpHand(3, -11, hipY + 14, 0.42, -21, hipY + 12, 2.62, e);
          setHand(5, lerp(-23, -29, e), lerp(hipY + 9, hipY - 4, e));
          setHand(2, lerp(24, 28, e), lerp(hipY + 9, hipY - 12, e));
          auraFists[5] = true;
          setHand(1, lerp(28, 24, e), hipY - 70);
          setHand(4, lerp(-34, -36, e), hipY - 70);
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        if (this.p2GoukenEnraged && t >= 10) {
          if (t < 13) {
            const w2 = easeOut((t - 10) / 2.6);
            hipY = -46;
            torsoTilt = lerp(0.42, -0.22, w2);
            headPitch = -0.04;
            setHand(0, -18, hipY + 12, 2.84);
            setHand(3, -24, hipY + 11, 2.68);
            setHand(5, lerp(46, -18, w2), lerp(hipY - 12, hipY + 6, w2));
            setHand(2, lerp(-20, -28, w2), lerp(hipY + 4, hipY - 6, w2));
            auraFists[2] = true;
            setHand(1, 22, hipY - 70);
            setHand(4, -38, hipY - 71);
            return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
          }
          const p2g = easeOut((t - 13) / 2.6);
          hipY = -46;
          torsoTilt = lerp(-0.22, 0.42, p2g);
          headPitch = -0.06;
          setHand(0, -18, hipY + 12, 2.84);
          setHand(3, -24, hipY + 11, 2.68);
          setHand(2, lerp(-28, 46, p2g), lerp(hipY - 6, hipY - 12, p2g));
          setHand(5, lerp(-18, -24, p2g), lerp(hipY + 6, hipY + 4, p2g));
          auraFists[2] = t < 22;
          setHand(1, lerp(22, 24, p2g), hipY - 70);
          setHand(4, lerp(-38, -44, p2g), hipY - 71);
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 15.2 };
        }
        const p = easeOut(t / 2.8);
        hipY = -46;
        torsoTilt = lerp(-0.20, 0.42, p);
        headPitch = -0.06;
        setHand(0, -18, hipY + 12, 2.84);
        setHand(3, -24, hipY + 11, 2.68);
        setHand(5, lerp(-29, 46, p), lerp(hipY - 4, hipY - 12, p));
        setHand(2, lerp(28, -20, p), lerp(hipY - 12, hipY + 4, p));
        auraFists[5] = t < 11;
        setHand(1, lerp(24, 22, p), hipY - 70);
        setHand(4, lerp(-36, -42, p), hipY - 71);
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 3.6 };
      }

      if (pat === 'P2_SHIDEN_TENRAI') {
        if (st === 'WINDUP') {
          const e = easeInOut(wp);
          hipY = lerp(-58, -62, e);
          torsoTilt = 0.0;
          headPitch = -0.06;
          lerpHand(0, 13.5, hipY + 14, 0.24, 12, hipY + 15, 0.88, e);
          lerpHand(3, -11, hipY + 14, 0.42, -10, hipY + 15, 2.24, e);
          setHand(2, lerp(24, 19, e), lerp(hipY + 9, hipY - 2, e));
          setHand(5, lerp(-23, -18, e), lerp(hipY + 9, hipY - 2, e));
          const arcLift = Math.sin(e * Math.PI) * 9;
          setHand(1, lerp(28, 7, e), hipY - 74 - arcLift - e * 12);
          setHand(4, lerp(-34, -9, e), hipY - 74 - arcLift - e * 12);
          auraFists[1] = true;
          auraFists[4] = true;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        const p = easeOut(t / 3.5);
        hipY = lerp(-62, -59, p);
        torsoTilt = 0.02;
        headPitch = -0.02;
        setHand(0, 12, hipY + 15, 0.88);
        setHand(3, -10, hipY + 15, 2.24);
        setHand(2, 20, hipY + 1);
        setHand(5, -19, hipY + 1);
        setHand(1, lerp(7, 42, p), lerp(hipY - 86, hipY - 74, p));
        setHand(4, lerp(-9, -46, p), lerp(hipY - 86, hipY - 74, p));
        auraFists[1] = t < 14;
        auraFists[4] = t < 14;
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 2.2 };
      }

      if (pat === 'P2_SHURA_EXECUTION') {
        if (st === 'WINDUP') {
          const e = easeOut(wp);
          hipY = lerp(-58, -46, e);
          torsoTilt = lerp(0.05, 0.14, e);
          headPitch = -0.06;
          lerpHand(0, 13.5, hipY + 14, 0.24, 14, hipY + 12, 0.44, e, 1);
          lerpHand(3, -11, hipY + 14, 0.42, -12, hipY + 12, 0.52, e, 1);
          setHand(2, lerp(24, 22, e), lerp(hipY + 9, hipY - 2, e));
          setHand(5, lerp(-23, -20, e), lerp(hipY + 9, hipY - 2, e));
          setHand(1, lerp(28, 12, e), lerp(hipY - 72, hipY - 82, e));
          setHand(4, lerp(-34, -14, e), lerp(hipY - 72, hipY - 82, e));
          auraFists[1] = true;
          auraFists[4] = true;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        if (this.shuraExecPhase !== 'COMBO') {
          // 射出待機（APPROACHは上部で処理済）：威圧的印構えで待ち受け
          hipY = -48;
          torsoTilt = 0.08;
          headPitch = -0.04;
          setHand(0, 14, hipY + 12, 0.36, 1);
          setHand(3, -12, hipY + 12, 0.48, 1);
          setHand(2, 22, hipY + 2);
          setHand(5, -20, hipY + 2);
          setHand(1, 24, hipY - 74);
          setHand(4, -26, hipY - 74);
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        // COMBO：大太刀を極限まで頭上に振りかぶってから渾身の天地両断一撃（必ず上から下）
        if (t < 18.0) {
          const p = easeOut(t / 10.0);
          const tremble = t > 10 ? Math.sin(t * 2.2) * 1.4 : 0;
          hipY = lerp(-48, -56, p);
          torsoTilt = lerp(0.08, -0.26, p);
          headPitch = -0.08;
          lerpHand(0, 14, hipY + 12, 0.36, 14 + tremble, hipY - 50, -2.28, p, 1);
          lerpHand(3, -12, hipY + 12, 0.48, -12, hipY - 44, -1.96, p, 1);
          setHand(2, 26, hipY - 6);
          setHand(5, 18, hipY + 2);
          auraFists[2] = true;
          auraFists[5] = true;
          setHand(1, 22, hipY - 84);
          setHand(4, -24, hipY - 84);
          auraFists[1] = true;
          auraFists[4] = true;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        const execP = easeOut((t - 18.0) / 2.2);
        hipY = lerp(-56, -44, execP);
        torsoTilt = lerp(-0.26, 0.40, execP);
        headPitch = lerp(-0.08, 0.12, execP);
        lerpHand(0, 14, hipY - 50, -2.28, 42, hipY + 12, 0.68, execP, 1);
        lerpHand(3, -12, hipY - 44, -1.96, 30, hipY + 15, 0.78, execP, 1);
        setHand(2, lerp(26, -14, execP), hipY + 8);
        setHand(5, lerp(18, -24, execP), hipY + 8);
        auraFists[2] = t < 23;
        auraFists[5] = t < 23;
        setHand(1, lerp(22, 46, execP), hipY - 74);
        setHand(4, lerp(-24, -48, execP), hipY - 74);
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 20.5 };
      }

      if (pat === 'P2_HALO_SHOCK') {
        if (st === 'WINDUP') {
          const e = easeOut(wp);
          hipY = lerp(-58, -56, e);
          torsoTilt = lerp(0.05, -0.18, e);
          headPitch = -0.06;
          lerpHand(0, 13.5, hipY + 14, 0.24, 14, hipY + 12, 0.62, e, 1);
          lerpHand(3, -11, hipY + 14, 0.42, -12, hipY + 12, 0.72, e, 1);
          setHand(2, lerp(24, 18, e), hipY + 4);
          setHand(5, lerp(-23, -18, e), hipY + 4);
          setHand(1, lerp(28, 34, e), lerp(hipY - 72, hipY - 82, e));
          setHand(4, lerp(-34, -38, e), lerp(hipY - 72, hipY - 82, e));
          auraFists[1] = true;
          auraFists[4] = true;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        if (t < 3) {
          hipY = -56;
          torsoTilt = -0.20;
          headPitch = -0.08;
          setHand(0, 14, hipY + 12, 0.64, 1);
          setHand(3, -12, hipY + 12, 0.74, 1);
          setHand(2, 16, hipY + 2);
          setHand(5, -16, hipY + 2);
          setHand(1, 32, hipY - 84);
          setHand(4, -36, hipY - 84);
          auraFists[1] = true;
          auraFists[4] = true;
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        const p = easeOut((t - 3) / 2.6);
        hipY = lerp(-56, -52, p);
        torsoTilt = lerp(-0.20, 0.24, p);
        headPitch = 0.04;
        setHand(0, lerp(14, 24, p), hipY + 10, 0.42, 1);
        setHand(3, lerp(-12, -20, p), hipY + 10, 0.56, 1);
        setHand(2, lerp(16, 36, p), hipY + 2);
        setHand(5, lerp(-16, -34, p), hipY + 2);
        setHand(1, lerp(32, 46, p), hipY - 72);
        setHand(4, lerp(-36, -50, p), hipY - 72);
        auraFists[1] = t < 12;
        auraFists[4] = t < 12;
        auraFists[2] = t < 12;
        auraFists[5] = t < 12;
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 5.2 };
      }

      if (pat === 'P2_KONGOU_SHATTER') {
        if (st === 'WINDUP') {
          const e = easeOut(wp);
          hipY = lerp(-58, -50, e);
          torsoTilt = lerp(0.05, -0.24, e);
          headPitch = -0.06;
          lerpHand(0, 13.5, hipY + 14, 0.24, -18, hipY + 10, 2.75, e, 1);
          lerpHand(3, -11, hipY + 14, 0.42, -22, hipY + 12, 2.65, e, 1);
          setHand(2, lerp(24, 24, e), lerp(hipY + 9, hipY - 34, e));
          setHand(5, lerp(-23, -22, e), lerp(hipY + 9, hipY - 32, e));
          auraFists[2] = true;
          auraFists[5] = true;
          setHand(1, lerp(28, 22, e), hipY - 76);
          setHand(4, lerp(-34, -30, e), hipY - 76);
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        if (t < 3) {
          hipY = -52;
          torsoTilt = -0.26;
          headPitch = -0.06;
          setHand(0, -18, hipY + 10, 2.75);
          setHand(3, -22, hipY + 12, 2.65);
          setHand(2, 24, hipY - 35);
          setHand(5, -22, hipY - 33);
          auraFists[2] = true;
          auraFists[5] = true;
          setHand(1, 22, hipY - 78);
          setHand(4, -30, hipY - 78);
          return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
        }
        const p = easeOut((t - 3) / 2.2);
        hipY = lerp(-52, -40, p);
        torsoTilt = lerp(-0.26, 0.46, p);
        headPitch = 0.08;
        setHand(0, -18, hipY + 8, 2.82);
        setHand(3, -22, hipY + 10, 2.72);
        setHand(2, lerp(24, 30, p), lerp(hipY - 35, hipY + 34, p));
        setHand(5, lerp(-22, 18, p), lerp(hipY - 33, hipY + 36, p));
        auraFists[2] = t < 12;
        auraFists[5] = t < 12;
        setHand(1, 36, hipY - 70);
        setHand(4, -40, hipY - 70);
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: t < 5.5 };
      }

      if (pat === 'P2_KUZUSHI') {
        hipY = -49;
        torsoTilt = 0.14;
        headPitch = -0.02;
        setHand(0, 22, hipY - 22, -1.25);
        setHand(3, 16, hipY - 10, 0.65);
        setHand(2, 32, hipY - 4);
        setHand(5, 24, hipY + 4);
        auraFists[2] = true;
        auraFists[5] = true;
        setHand(1, 30, hipY - 78);
        setHand(4, -36, hipY - 78);
        return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips, snap: true };
      }
    }

    // ---------------- フォールバック用ポーズ定義 ----------------
    if (katanaPose === 'SHEATHE') {
      torsoTilt = 0.2;
      headPitch = -0.04;
      hands[0] = { x: -12, y: hipY + 10 };
      rots[0] = 2.75;
      hands[3] = { x: -14, y: hipY + 12 };
      rots[3] = 2.65;
    } else if (katanaPose === 'OVERHEAD') {
      torsoTilt = -0.08;
      headPitch = -0.04;
      hands[0] = { x: 14, y: hipY - 42 };
      rots[0] = -2.12;
      hands[3] = { x: -10, y: hipY - 38 };
      rots[3] = -1.75;
    } else if (katanaPose === 'SLASH_R') {
      torsoTilt = 0.24;
      headPitch = -0.06;
      hands[0] = { x: 34, y: hipY - 4 };
      rots[0] = 0.42;
      hands[3] = { x: 22, y: hipY + 6 };
      rots[3] = 0.34;
    } else if (katanaPose === 'SLASH_L') {
      torsoTilt = 0.20;
      headPitch = -0.04;
      hands[0] = { x: 32, y: hipY + 4 };
      rots[0] = 0.52;
      soriFlips[0] = 1;
      hands[3] = { x: 24, y: hipY + 8 };
      rots[3] = 0.48;
    } else if (katanaPose === 'AIR') {
      torsoTilt = 0.18;
      hands[0] = { x: 30, y: hipY - 12 };
      rots[0] = 0.45;
      hands[3] = { x: 18, y: hipY + 4 };
      rots[3] = 0.62;
    } else if (katanaPose === 'PARRY') {
      torsoTilt = 0.08;
      hands[0] = { x: 22, y: hipY - 20 };
      rots[0] = -1.35;
      hands[3] = { x: 14, y: hipY - 8 };
      rots[3] = 0.58;
    }

    if (lowerPose === 'PUNCH_WIND') {
      torsoTilt = -0.14;
      hands[2] = { x: 24, y: hipY - 10 };
      hands[5] = { x: -24, y: hipY - 2 };
      auraFists[5] = true;
    } else if (lowerPose === 'PUNCH_THRUST') {
      torsoTilt = 0.26;
      headPitch = -0.06;
      hands[2] = { x: -14, y: hipY + 4 };
      hands[5] = { x: 34, y: hipY - 10 };
      auraFists[5] = true;
    } else if (lowerPose === 'GRAB') {
      torsoTilt = 0.22;
      hands[2] = { x: 34, y: hipY - 6 };
      hands[5] = { x: 28, y: hipY - 1 };
      hands[1] = { x: 34, y: hipY - 52 };
      hands[4] = { x: 24, y: hipY - 54 };
      auraFists[2] = true;
      auraFists[5] = true;
    } else if (lowerPose === 'SEAL') {
      torsoTilt = 0.02;
      hands[2] = { x: 20, y: hipY + 2 };
      hands[5] = { x: -19, y: hipY + 2 };
      hands[1] = { x: 14, y: hipY - 78 };
      hands[4] = { x: -18, y: hipY - 78 };
      auraFists[1] = true;
      auraFists[4] = true;
    }

    return { hipY, torsoTilt, headPitch, hands, rots, visible, weapons, auraFists, soriFlips };
  },

  snapP2Rig() {
    const rig = this.computeP2Rig(this.p2Pose, this.katanaPose, this.foldOpened, this.lowerPose, 0);
    this.p2HipY = rig.hipY;
    this.p2TorsoTilt = rig.torsoTilt;
    this.p2HeadPitch = rig.headPitch;
    this.p2ArmHands = rig.hands.map((h) => ({ ...h }));
    this.p2WeaponRots = [...rig.rots];
    this.p2WeaponVisible = [...rig.visible];
    this.p2ArmWeapons = [...rig.weapons];
    this.p2SoriFlips = [...rig.soriFlips];
    this.p2AuraFists = [...rig.auraFists];
    const hy = rig.hipY;
    this.p2Scarf = Array.from({ length: 10 }, (_, i) => ({ x: -5 - i * 7.6, y: hy - 24 + i * 0.25 }));
    this.p2Ribbons = [
      Array.from({ length: 7 }, (_, i) => ({ x: -10 - i * 5.2, y: hy + 18 + i * 4.0 })),
      Array.from({ length: 7 }, (_, i) => ({ x: -12 - i * 4.6, y: hy + 22 + i * 4.8 })),
    ];
  },

  updatePoseAnimation(dt) {
    const b = Math.sin(this.breathPhase ?? 0);
    if (this.phase === 2) {
      const rig = this.computeP2Rig(this.p2Pose, this.katanaPose, this.foldOpened, this.lowerPose, b, {
        state: this.state,
        pattern: this.currentPattern,
        stateTimer: this.stateTimer ?? 0,
        windupDur: this.windupTargetDur ?? 24,
        comboLeft: this.comboLeft ?? 1,
        zanreiDelay: this.zanreiDelayMode,
        hitDone: this.hitPlayerThisAttack,
        armedAngle: this.armedAngle ?? 0,
        vy: this.vy ?? 0,
      });
      const baseRate = rig.snap
        ? 0.96
        : this.state === 'PHASE_CHANGE'
          ? 0.12
          : this.state === 'ATTACK'
            ? 0.84
            : this.state === 'MOVE'
              ? 0.45
              : this.state === 'WINDUP'
                ? 0.42
                : 0.28;
      const rate = Math.min(1, baseRate * dt);
      this.p2HipY = lerp(this.p2HipY, rig.hipY, rate);
      this.p2TorsoTilt = lerp(this.p2TorsoTilt, rig.torsoTilt, rate);
      this.p2HeadPitch = lerp(this.p2HeadPitch, rig.headPitch, rate);
      for (let i = 0; i < 6; i++) {
        this.p2ArmHands[i].x = lerp(this.p2ArmHands[i].x, rig.hands[i].x, rate);
        this.p2ArmHands[i].y = lerp(this.p2ArmHands[i].y, rig.hands[i].y, rate);
        let dr = rig.rots[i] - this.p2WeaponRots[i];
        while (dr > Math.PI) dr -= Math.PI * 2;
        while (dr < -Math.PI) dr += Math.PI * 2;
        this.p2WeaponRots[i] += dr * rate;
        this.p2WeaponVisible[i] = rig.visible[i];
        this.p2ArmWeapons[i] = rig.weapons[i];
        this.p2SoriFlips[i] = rig.soriFlips[i];
        this.p2AuraFists[i] = rig.auraFists[i];
      }
      return;
    }
    if (this.phase !== 1) return;
    const gy = GY();
    const pat = this.currentPattern;
    const hipBase = gy - REST_HIP_H;
    const t = this.stateTimer ?? 0;

    // デフォルト（低空浮遊の威圧的構え：上2本は縦、残り4本は上下45°の斜め構え）
    // index 0..2: 前側(-x), index 3..5: 後側(+x)
    let tgtHands: Array<{ x: number; y: number }> = [
      { x: -76, y: hipBase - 24 + b * 3.5 },
      { x: -92, y: hipBase - 56 + b * 3.5 },
      { x: -72, y: hipBase - 2 + b * 3 },
      { x: 76, y: hipBase - 24 + b * 3.5 },
      { x: 92, y: hipBase - 56 + b * 3.5 },
      { x: 72, y: hipBase - 2 + b * 3 },
    ];
    let tgtRots = [3.04, 2.36, 0.78, -3.04, -2.36, -0.78];
    let tgtFlips = [false, false, false, false, false, false];
    let tgtTilt = Math.cos((this.breathPhase ?? 0) * 0.5) * 0.03;
    let tgtPitch = 0;
    let tgtDrop = b * 5.0;
    let tgtSX = 1;
    let tgtSY = 1;
    let snapScale = 0.28;

    if (this.state === 'MOVE') {
      const glide = Math.sin(this.walkCycle * 0.7);
      tgtDrop = -4 + glide * 3;
      tgtTilt = -0.15;
      tgtPitch = 0.08;
      tgtHands = [
        { x: -72, y: hipBase - 26 + glide * 3 },
        { x: -88, y: hipBase - 56 + glide * 2 },
        { x: -68, y: hipBase - 2 + glide * 2 },
        { x: 78, y: hipBase - 22 - glide * 2 },
        { x: 94, y: hipBase - 54 - glide * 2 },
        { x: 74, y: hipBase - 2 - glide * 2 },
      ];
      tgtRots = [2.98, 2.3, 0.82, -2.98, -2.3, -0.82];
    } else if (this.state === 'STAGGER') {
      const recovering = t >= 234;
      snapScale = recovering ? 0.24 : 0.36;
      tgtDrop = recovering ? 6 : 36;
      tgtTilt = recovering ? -0.06 : -0.32;
      tgtPitch = recovering ? 0.06 : 0.34;
      tgtSX = recovering ? 1.0 : 1.08;
      tgtSY = recovering ? 1.0 : 0.92;
      tgtHands = recovering
        ? [
            { x: -76, y: hipBase - 24 },
            { x: -92, y: hipBase - 56 },
            { x: -72, y: hipBase - 2 },
            { x: 76, y: hipBase - 24 },
            { x: 92, y: hipBase - 56 },
            { x: 72, y: hipBase - 2 },
          ]
        : [
            { x: -64, y: hipBase + 12 },
            { x: -76, y: hipBase + 22 },
            { x: -56, y: hipBase + 28 },
            { x: 64, y: hipBase + 12 },
            { x: 76, y: hipBase + 22 },
            { x: 56, y: hipBase + 28 },
          ];
      tgtRots = recovering ? [3.04, 2.36, 0.78, -3.04, -2.36, -0.78] : [2.35, 1.65, 0.95, -2.35, -1.65, -0.95];
    } else if (this.state === 'PHASE_CHANGE') {
      if (t < 84) {
        const vib = Math.sin(t * 1.45) * (t / 84) * 2.2;
        snapScale = 0.24;
        tgtDrop = 16 + vib * 0.6;
        tgtTilt = -0.14 + vib * 0.015;
        tgtPitch = 0.22;
        tgtSX = 1.04;
        tgtSY = 0.96;
        tgtHands = [
          { x: -58 + vib, y: hipBase - 12 },
          { x: -74 - vib, y: hipBase - 32 },
          { x: -56 + vib, y: hipBase + 14 },
          { x: 58 - vib, y: hipBase - 12 },
          { x: 74 + vib, y: hipBase - 32 },
          { x: 56 - vib, y: hipBase + 14 },
        ];
        tgtRots = [2.65, 2.05, 1.05, -2.65, -2.05, -1.05];
      } else if (t < 134) {
        const vib = Math.sin(t * 2.1) * 3.4;
        snapScale = 0.36;
        tgtDrop = 6 + vib * 0.8;
        tgtTilt = 0.08 + Math.sin(t * 1.7) * 0.09;
        tgtPitch = -0.2;
        tgtSX = 1.08 + Math.sin(t * 1.9) * 0.05;
        tgtSY = 0.93 - Math.sin(t * 1.9) * 0.04;
        tgtHands = [
          { x: -88 + vib, y: hipBase - 42 },
          { x: -102 - vib, y: hipBase - 68 },
          { x: -78 + vib, y: hipBase + 4 },
          { x: 88 - vib, y: hipBase - 42 },
          { x: 102 + vib, y: hipBase - 68 },
          { x: 78 - vib, y: hipBase + 4 },
        ];
        tgtRots = [2.95, 2.15, 0.95, -2.95, -2.15, -0.95];
      } else {
        snapScale = 0.42;
        tgtDrop = 14;
        tgtTilt = -0.08;
        tgtPitch = 0.14;
        tgtSX = 0.92;
        tgtSY = 1.06;
        tgtHands = [
          { x: -46, y: hipBase - 22 },
          { x: -62, y: hipBase - 38 },
          { x: -48, y: hipBase + 8 },
          { x: 46, y: hipBase - 22 },
          { x: 62, y: hipBase - 38 },
          { x: 48, y: hipBase + 8 },
        ];
        tgtRots = [2.5, 1.95, 1.15, -2.5, -1.95, -1.15];
      }
    } else if (this.state === 'WINDUP') {
      if (this.auraChargeTimer > 0) {
        // 紅蓮炎纏専用モーション：全剣を引き絞って燃え上がらせる
        const cProg = 1 - this.auraChargeTimer / Math.max(1, this.auraChargeMax);
        if (cProg < 0.45) {
          snapScale = 0.38;
          tgtDrop = 12;
          tgtTilt = -0.14;
          tgtPitch = 0.16;
          tgtSX = 1.07;
          tgtSY = 0.93;
          tgtHands = [
            { x: -46, y: hipBase - 52 },
            { x: -58, y: hipBase - 36 },
            { x: -44, y: hipBase - 14 },
            { x: 46, y: hipBase - 52 },
            { x: 58, y: hipBase - 36 },
            { x: 44, y: hipBase - 14 },
          ];
          tgtRots = [2.75, 2.35, 1.85, -2.75, -2.35, -1.85];
        } else {
          snapScale = 0.56;
          tgtDrop = -10;
          tgtTilt = 0.14;
          tgtPitch = -0.18;
          tgtSX = 0.94;
          tgtSY = 1.07;
          tgtHands = [
            { x: -78, y: hipBase - 96 },
            { x: -108, y: hipBase - 58 },
            { x: -84, y: hipBase - 8 },
            { x: 78, y: hipBase - 96 },
            { x: 108, y: hipBase - 58 },
            { x: 84, y: hipBase - 8 },
          ];
          tgtRots = [2.85, 2.22, 1.18, -2.85, -2.22, -1.18];
        }
      } else if (pat === 'P1_SIX_ARM_FLURRY') {
        // 狂乱系溜め：次の段数(1〜6段目)に合わせた個別の予備構えをとり、連撃の流れを自然に見せる
        const total = this.comboTotal ?? 4;
        const left = this.comboLeft ?? 1;
        const step = Math.min(5, Math.max(0, total - left));
        snapScale = 0.38;
        if (step === 0) {
          // 1段目構え：前主腕(0)を上段に大きく振りかぶる
          tgtDrop = -2;
          tgtTilt = 0.18;
          tgtHands = [
            { x: -28, y: hipBase - 122 },
            { x: -64, y: hipBase - 36 },
            { x: -58, y: hipBase + 6 },
            { x: 64, y: hipBase - 42 },
            { x: 82, y: hipBase - 54 },
            { x: 68, y: hipBase + 4 },
          ];
          tgtRots = [3.55, 1.95, 0.85, -2.95, -2.35, -0.82];
          tgtFlips = [false, true, false, false, false, false];
        } else if (step === 1) {
          // 2段目構え：1段目を振り抜いた前主腕を残しつつ、前中腕(1)を地面低く引き絞る
          tgtDrop = 14;
          tgtTilt = -0.18;
          tgtHands = [
            { x: -86, y: hipBase + 10 },
            { x: -38, y: hipBase + 22 },
            { x: -62, y: hipBase + 14 },
            { x: 68, y: hipBase - 38 },
            { x: 84, y: hipBase - 52 },
            { x: 70, y: hipBase + 2 },
          ];
          tgtRots = [0.86, 0.62, 0.92, -2.85, -2.35, -0.85];
          tgtFlips = [false, true, true, false, false, false];
        } else if (step === 2) {
          // 3段目構え：前下腕(2)・奥下腕(5)を腰脇へ水平に引く横薙ぎ構え
          tgtDrop = 12;
          tgtTilt = -0.10;
          tgtHands = [
            { x: 46, y: hipBase - 76 },
            { x: -62, y: hipBase - 90 },
            { x: 18, y: hipBase + 10 },
            { x: 62, y: hipBase - 44 },
            { x: 80, y: hipBase - 54 },
            { x: 64, y: hipBase + 8 },
          ];
          tgtRots = [2.65, 2.45, 1.56, -2.95, -2.35, 1.56];
          tgtFlips = [false, false, false, false, false, false];
        } else if (step === 3) {
          // 4段目構え：奥主腕(3)・奥中腕(4)を肩後へ引き絞る奥腕連突構え
          tgtDrop = 6;
          tgtTilt = 0.14;
          tgtHands = [
            { x: -64, y: hipBase - 14 },
            { x: -78, y: hipBase - 38 },
            { x: -60, y: hipBase + 12 },
            { x: 68, y: hipBase - 88 },
            { x: 84, y: hipBase - 52 },
            { x: 66, y: hipBase + 8 },
          ];
          tgtRots = [2.15, 1.85, 0.85, -2.65, -1.85, -0.92];
          tgtFlips = [false, false, false, false, false, false];
        } else if (step === 4) {
          // 5段目構え：前主腕(0)を斜め上・前中腕(1)を斜め下に開く双刀挟撃構え
          tgtDrop = 2;
          tgtTilt = 0.12;
          tgtHands = [
            { x: -34, y: hipBase - 112 },
            { x: -42, y: hipBase + 16 },
            { x: -58, y: hipBase + 8 },
            { x: 66, y: hipBase - 44 },
            { x: 84, y: hipBase - 56 },
            { x: 70, y: hipBase + 6 },
          ];
          tgtRots = [2.95, 0.55, 0.88, -2.95, -2.35, -0.85];
          tgtFlips = [false, true, false, false, false, false];
        } else {
          // 6段目構え：全6腕を後方翼状に開く総動員フィニッシュ構え
          tgtDrop = -6;
          tgtTilt = 0.22;
          tgtHands = [
            { x: 46, y: hipBase - 108 },
            { x: 58, y: hipBase - 68 },
            { x: 48, y: hipBase - 16 },
            { x: 64, y: hipBase - 98 },
            { x: 78, y: hipBase - 56 },
            { x: 64, y: hipBase - 8 },
          ];
          tgtRots = [3.45, 3.65, 3.85, -3.35, -2.85, -2.45];
          tgtFlips = [false, false, false, false, false, false];
        }
      } else if (pat === 'P1_DEMON_RUSH') {
        // 移動斬り溜め：深く前傾し6本すべての刀を後方翼状に大きく引く
        snapScale = 0.34;
        tgtDrop = 10;
        tgtTilt = -0.26;
        tgtPitch = 0.14;
        tgtSX = 1.08;
        tgtSY = 0.92;
        tgtHands = [
          { x: 48, y: hipBase - 78 },
          { x: 64, y: hipBase - 54 },
          { x: 52, y: hipBase - 24 },
          { x: 60, y: hipBase - 72 },
          { x: 76, y: hipBase - 46 },
          { x: 64, y: hipBase - 18 },
        ];
        tgtRots = [3.55, 3.85, 4.15, 3.45, 3.75, 4.05];
      } else if (pat === 'P1_BLADE_BARRAGE') {
        // 魔剣召喚：6腕を大きく扇状に広げる
        tgtDrop = -4;
        tgtTilt = 0.06;
        tgtHands = [
          { x: -74, y: hipBase - 96 },
          { x: -96, y: hipBase - 54 },
          { x: -76, y: hipBase - 4 },
          { x: 74, y: hipBase - 96 },
          { x: 96, y: hipBase - 54 },
          { x: 76, y: hipBase - 4 },
        ];
        tgtRots = [2.85, 2.15, 1.05, -2.85, -2.15, -1.05];
      } else if (pat === 'P1_CROSS_SEAL') {
        // 十字・水平三連絶：斜めX字2本（上・中段）＋水平1本（下段）へ振り分け構え
        snapScale = 0.36;
        if (t >= 27) {
          tgtDrop = 6;
          tgtTilt = -0.14;
          tgtHands = [
            { x: -92, y: hipBase - 18 },
            { x: -92, y: hipBase - 98 },
            { x: -60, y: hipBase + 10 },
            { x: -16, y: hipBase - 22 },
            { x: -12, y: hipBase - 92 },
            { x: 64, y: hipBase + 10 },
          ];
          tgtRots = [1.18, 2.35, 1.45, 1.25, 2.25, -1.45];
          tgtFlips = [false, true, false, false, true, true];
        } else {
          tgtDrop = 2;
          tgtTilt = 0.08;
          tgtHands = [
            { x: -58, y: hipBase - 108 },
            { x: -76, y: hipBase + 4 },
            { x: -64, y: hipBase + 14 },
            { x: 56, y: hipBase - 108 },
            { x: 74, y: hipBase + 4 },
            { x: 64, y: hipBase + 14 },
          ];
          tgtRots = [3.35, 0.92, 1.25, 2.95, 1.05, -1.25];
          tgtFlips = [false, true, false, false, true, true];
        }
      } else if (pat === 'P1_GROUND_WAVE') {
        // 重厚縦一文字溜め：主腕・中段腕を肩の後ろへ大きく担ぐ
        tgtDrop = 2;
        tgtTilt = 0.18;
        tgtPitch = 0.08;
        tgtHands = [
          { x: -24, y: hipBase - 118 },
          { x: -34, y: hipBase - 104 },
          { x: -68, y: hipBase - 4 },
          { x: 76, y: hipBase - 26 },
          { x: 90, y: hipBase - 54 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [3.55, 3.3, 0.85, -3.04, -2.36, -0.78];
      } else if (pat === 'P1_ANTI_AIR_SWEEP') {
        // 対空斬り上げ溜め：低く沈み前3腕を床スレスレまで引き下げる（刃は上向き！）
        tgtDrop = 14;
        tgtTilt = -0.16;
        tgtPitch = -0.1;
        tgtSX = 1.07;
        tgtSY = 0.93;
        tgtHands = [
          { x: -64, y: hipBase + 8 },
          { x: -78, y: hipBase + 18 },
          { x: -62, y: hipBase + 24 },
          { x: 76, y: hipBase - 24 },
          { x: 92, y: hipBase - 56 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [0.85, 0.72, 0.58, -3.04, -2.36, -0.78];
        tgtFlips = [true, true, true, false, false, false];
        if (t > 12 && Math.random() < 0.45) {
          Effects.addSparkLine(
            this.x + this.facing * 78,
            gy - 3,
            (this.facing > 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.45,
            12 + Math.random() * 8,
            '#ffe066'
          );
        }
      } else if (pat === 'P1_HEAVEN_SLAM') {
        // 大上段溜め：ゆっくり大きく上へ溜めてから(t<34)、素早く剣先を真下へ向け(t>=34)狙いを定める
        if (t < 34) {
          snapScale = 0.16;
          tgtDrop = -28;
          tgtTilt = 0.24;
          tgtPitch = -0.24;
          tgtSX = 0.93;
          tgtSY = 1.08;
          tgtHands = [
            { x: -34, y: hipBase - 154 },
            { x: -54, y: hipBase - 130 },
            { x: -46, y: hipBase - 102 },
            { x: 34, y: hipBase - 154 },
            { x: 54, y: hipBase - 130 },
            { x: 46, y: hipBase - 102 },
          ];
          tgtRots = [3.15, 2.95, 2.75, -3.15, -2.95, -2.75];
          tgtFlips = [false, false, false, true, true, true];
        } else {
          snapScale = 0.58;
          const jitter = Math.sin(t * 2.1) * 1.4;
          tgtDrop = -26 + jitter;
          tgtTilt = 0.06;
          tgtPitch = 0.1;
          tgtSX = 0.96;
          tgtSY = 1.04;
          tgtHands = [
            { x: -54, y: hipBase - 118 },
            { x: -68, y: hipBase - 102 },
            { x: -48, y: hipBase - 84 },
            { x: 54, y: hipBase - 118 },
            { x: 68, y: hipBase - 102 },
            { x: 48, y: hipBase - 84 },
          ];
          tgtRots = [0.05, 0.03, 0.02, -0.05, -0.03, -0.02];
          tgtFlips = [false, false, false, true, true, true];
          if (Math.random() < 0.6) {
            Effects.addSparkLine(this.x + (Math.random() - 0.5) * 90, gy - 140, Math.PI * 0.5, 14, '#ff3388');
          }
        }
      } else if (pat === 'P1_FLOOR_SPEARS') {
        // 地獄槍溜め：中段・下段4腕を水平脇構えへ引き絞る
        tgtDrop = 4;
        tgtTilt = 0.08;
        tgtHands = [
          { x: -64, y: hipBase - 86 },
          { x: -84, y: hipBase - 34 },
          { x: -72, y: hipBase - 12 },
          { x: 64, y: hipBase - 86 },
          { x: 84, y: hipBase - 34 },
          { x: 72, y: hipBase - 12 },
        ];
        tgtRots = [3.0, 0.72, 0.55, -3.0, -0.72, -0.55];
      } else if (pat === 'P1_ASHURA_THUNDER') {
        // 落雷儀式：上段2腕を天へ真っ直ぐ突き上げて避雷針とする
        tgtDrop = -6;
        tgtTilt = 0.12;
        tgtPitch = -0.22;
        tgtHands = [
          { x: -48, y: hipBase - 144 },
          { x: -90, y: hipBase - 54 },
          { x: -70, y: hipBase - 4 },
          { x: 48, y: hipBase - 144 },
          { x: 90, y: hipBase - 54 },
          { x: 70, y: hipBase - 4 },
        ];
        tgtRots = [3.14, 2.45, 0.85, -3.14, -2.45, -0.85];
        if (Math.random() < 0.5) {
          Effects.addSparkLine(this.x - this.facing * 48, gy - 210, -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4, 16, '#e879f9');
        }
      } else if (pat === 'P1_GRAVITY_PALM') {
        // 重力掌溜め：前主腕を胸前へ引き闇重力球を凝縮
        tgtDrop = 4;
        tgtTilt = 0.1;
        tgtHands = [
          { x: -42, y: hipBase - 62 },
          { x: -78, y: hipBase - 42 },
          { x: -62, y: hipBase + 2 },
          { x: 82, y: hipBase - 34 },
          { x: 94, y: hipBase - 58 },
          { x: 76, y: hipBase - 4 },
        ];
        tgtRots = [-1.85, 2.35, 0.85, -3.04, -2.36, -0.78];
      } else if (pat === 'P1_ROAR_SHOCKWAVE') {
        // 魔神咆哮溜め：6腕を胸前で交差し首と胴体を丸めて圧縮
        tgtDrop = 10;
        tgtTilt = -0.22;
        tgtPitch = 0.26;
        tgtSX = 0.94;
        tgtSY = 0.94;
        tgtHands = [
          { x: -24, y: hipBase - 56 },
          { x: -32, y: hipBase - 42 },
          { x: -26, y: hipBase - 24 },
          { x: 24, y: hipBase - 56 },
          { x: 32, y: hipBase - 42 },
          { x: 26, y: hipBase - 24 },
        ];
        tgtRots = [2.45, 1.95, 1.35, -2.45, -1.95, -1.35];
      } else if (pat === 'P1_CLOSE_PUNISH') {
        // 張り付き罰技溜め：6腕を胴回りへぎゅっと引き絞り紅蓮エネルギーを圧縮
        snapScale = 0.36;
        tgtDrop = 14;
        tgtTilt = -0.18;
        tgtPitch = 0.18;
        tgtSX = 1.08;
        tgtSY = 0.92;
        tgtHands = [
          { x: -34, y: hipBase - 42 },
          { x: -42, y: hipBase - 26 },
          { x: -30, y: hipBase - 8 },
          { x: 34, y: hipBase - 42 },
          { x: 42, y: hipBase - 26 },
          { x: 30, y: hipBase - 8 },
        ];
        tgtRots = [2.65, 2.25, 1.65, -2.65, -2.25, -1.65];
      } else if (pat === 'P1_RETREAT_LEAP') {
        // 離脱跳躍溜め：腰を深く落として刀を後方へ構える
        snapScale = 0.36;
        tgtDrop = 16;
        tgtTilt = -0.22;
        tgtPitch = 0.1;
        tgtSX = 1.08;
        tgtSY = 0.92;
        tgtHands = [
          { x: 42, y: hipBase - 68 },
          { x: 56, y: hipBase - 42 },
          { x: 48, y: hipBase - 14 },
          { x: 54, y: hipBase - 62 },
          { x: 68, y: hipBase - 36 },
          { x: 58, y: hipBase - 10 },
        ];
        tgtRots = [3.45, 3.75, 4.0, 3.35, 3.65, 3.9];
      }
    } else if (this.state === 'ATTACK') {
      if (pat === 'P1_SIX_ARM_FLURRY') {
        // 狂乱連撃：1〜5段目＋6段目フィニッシュまで全段それぞれ異なる斬撃動作・腕・軌道
        const total = this.comboTotal ?? 4;
        const left = this.comboLeft ?? 1;
        const step = Math.min(5, Math.max(0, total - left));
        snapScale = 0.48;
        if (step === 0) {
          // 1段目：前主腕(0)が大きく斜め袈裟斬り落とし
          tgtDrop = 8;
          tgtTilt = -0.24;
          tgtHands = [
            { x: -102, y: hipBase + 6 },
            { x: -62, y: hipBase - 54 },
            { x: -58, y: hipBase + 8 },
            { x: 62, y: hipBase - 44 },
            { x: 80, y: hipBase - 54 },
            { x: 68, y: hipBase + 4 },
          ];
          tgtRots = [0.92, 2.05, 0.85, -2.95, -2.35, -0.82];
          tgtFlips = [false, true, false, false, false, false];
        } else if (step === 1) {
          // 2段目：前中腕(1)が地面から天へ逆袈裟斬り上げ＋体伸び上がり
          tgtDrop = -10;
          tgtTilt = 0.16;
          tgtHands = [
            { x: 38, y: hipBase - 44 },
            { x: -96, y: hipBase - 114 },
            { x: -60, y: hipBase - 8 },
            { x: 68, y: hipBase - 42 },
            { x: 84, y: hipBase - 54 },
            { x: 70, y: hipBase + 2 },
          ];
          tgtRots = [2.25, 2.68, 1.35, -2.85, -2.35, -0.85];
          tgtFlips = [false, true, true, false, false, false];
        } else if (step === 2) {
          // 3段目：前下腕(2)＋奥下腕(5)が腰の高さで水平横一閃薙ぎ払い
          tgtDrop = 10;
          tgtTilt = -0.22;
          tgtHands = [
            { x: 52, y: hipBase - 80 },
            { x: -56, y: hipBase - 90 },
            { x: -106, y: hipBase + 2 },
            { x: 62, y: hipBase - 46 },
            { x: 78, y: hipBase - 54 },
            { x: -34, y: hipBase + 8 },
          ];
          tgtRots = [2.75, 2.5, 1.56, -2.95, -2.35, 1.58];
          tgtFlips = [false, false, false, false, false, false];
        } else if (step === 3) {
          // 4段目：奥主腕(3)＋奥中腕(4)が踏み込んで前方連突・裏交差斬り
          tgtDrop = 4;
          tgtTilt = -0.20;
          tgtHands = [
            { x: 42, y: hipBase - 18 },
            { x: 48, y: hipBase - 46 },
            { x: 38, y: hipBase + 14 },
            { x: -28, y: hipBase - 40 },
            { x: -24, y: hipBase - 82 },
            { x: 66, y: hipBase + 6 },
          ];
          tgtRots = [2.5, 2.1, 0.9, 1.48, 2.05, -0.92];
          tgtFlips = [false, false, false, false, true, false];
        } else if (step === 4) {
          // 5段目：前主腕(0)上から＆前中腕(1)下から同時に前方へ挟み斬り
          tgtDrop = 6;
          tgtTilt = -0.18;
          tgtHands = [
            { x: -102, y: hipBase - 24 },
            { x: -96, y: hipBase - 58 },
            { x: -64, y: hipBase + 8 },
            { x: 64, y: hipBase - 46 },
            { x: 82, y: hipBase - 56 },
            { x: 70, y: hipBase + 6 },
          ];
          tgtRots = [1.34, 1.94, 0.92, -2.95, -2.35, -0.85];
          tgtFlips = [false, true, false, false, false, false];
        } else {
          // 6段目フィニッシュ：全6腕が前方へ一斉殺到する修羅絶衝
          tgtDrop = 8;
          tgtTilt = -0.26;
          tgtHands = [
            { x: -102, y: hipBase - 18 },
            { x: -98, y: hipBase - 92 },
            { x: -82, y: hipBase + 8 },
            { x: -20, y: hipBase - 24 },
            { x: -18, y: hipBase - 88 },
            { x: -14, y: hipBase + 10 },
          ];
          tgtRots = [1.22, 2.22, 1.15, 1.32, 2.15, 1.05];
          tgtFlips = [false, true, false, false, true, false];
        }
      } else if (pat === 'P1_GROUND_WAVE') {
        // 重厚縦一文字振り下ろし
        snapScale = t <= 8 ? 0.46 : 0.24;
        tgtDrop = t >= 4 ? 10 : 2;
        tgtTilt = -0.26;
        tgtPitch = 0.14;
        tgtSX = t >= 5 && t < 12 ? 1.07 : 1;
        tgtSY = t >= 5 && t < 12 ? 0.93 : 1;
        tgtHands = [
          { x: -88, y: hipBase + 2 },
          { x: -92, y: hipBase + 10 },
          { x: -68, y: hipBase + 14 },
          { x: 74, y: hipBase - 26 },
          { x: 88, y: hipBase - 54 },
          { x: 70, y: hipBase - 2 },
        ];
        tgtRots = [1.05, 1.25, 0.95, -3.04, -2.36, -0.78];
      } else if (pat === 'P1_ANTI_AIR_SWEEP') {
        // 対空斬り上げ：伸び上がり＋前3腕＆奥上腕が刃を上へ向けて高々と斬り上げ
        snapScale = 0.42;
        tgtDrop = -14;
        tgtTilt = 0.2;
        tgtPitch = -0.26;
        tgtSX = 0.92;
        tgtSY = 1.09;
        tgtHands = [
          { x: -76, y: hipBase - 128 },
          { x: -94, y: hipBase - 102 },
          { x: -78, y: hipBase - 54 },
          { x: -16, y: hipBase - 122 },
          { x: 88, y: hipBase - 54 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [2.65, 2.48, 2.25, 2.75, -2.36, -0.78];
        tgtFlips = [true, true, true, true, false, false];
      } else if (pat === 'P1_HEAVEN_SLAM') {
        // 素早く一気に地面へ突き刺す！(t<=28) → 引き抜き(t>28)
        if (t <= 28) {
          snapScale = t <= 5 ? 0.88 : 0.34;
          tgtDrop = t >= 3 ? 18 : 10;
          tgtTilt = -0.18;
          tgtPitch = 0.18;
          tgtSX = t >= 4 && t < 11 ? 1.14 : 1.02;
          tgtSY = t >= 4 && t < 11 ? 0.86 : 0.98;
          tgtHands = [
            { x: -58, y: hipBase + 6 },
            { x: -42, y: hipBase + 16 },
            { x: -26, y: hipBase + 24 },
            { x: 26, y: hipBase + 24 },
            { x: 42, y: hipBase + 16 },
            { x: 58, y: hipBase + 6 },
          ];
          tgtRots = [0, 0, 0, 0, 0, 0];
          tgtFlips = [false, false, false, true, true, true];
        } else {
          snapScale = 0.36;
          tgtDrop = 2;
          tgtTilt = 0.08;
          tgtPitch = -0.06;
          tgtHands = [
            { x: -76, y: hipBase - 36 },
            { x: -92, y: hipBase - 58 },
            { x: -72, y: hipBase - 6 },
            { x: 76, y: hipBase - 36 },
            { x: 92, y: hipBase - 58 },
            { x: 72, y: hipBase - 6 },
          ];
          tgtRots = [2.6, 2.15, 0.85, -2.6, -2.15, -0.85];
        }
      } else if (pat === 'P1_DEMON_RUSH') {
        // 修羅・六刀瞬進斬：高速突進しながら6腕を前方へ一斉薙ぎ払い→制動残心
        snapScale = t < 12 ? 0.52 : 0.28;
        if (t < 13) {
          tgtDrop = 8;
          tgtTilt = -0.3;
          tgtPitch = 0.08;
          tgtSX = 1.1;
          tgtSY = 0.9;
          tgtHands = [
            { x: -96, y: hipBase - 14 },
            { x: -92, y: hipBase - 58 },
            { x: -80, y: hipBase + 10 },
            { x: -18, y: hipBase - 22 },
            { x: -22, y: hipBase - 52 },
            { x: -16, y: hipBase + 12 },
          ];
          tgtRots = [1.22, 1.48, 1.05, 1.28, 1.54, 1.1];
        } else {
          tgtDrop = 4;
          tgtTilt = 0.1;
          tgtHands = [
            { x: -78, y: hipBase - 26 },
            { x: -90, y: hipBase - 58 },
            { x: -68, y: hipBase + 2 },
            { x: 76, y: hipBase - 24 },
            { x: 90, y: hipBase - 56 },
            { x: 70, y: hipBase - 2 },
          ];
          tgtRots = [2.88, 2.24, 0.88, -2.96, -2.32, -0.82];
        }
      } else if (pat === 'P1_BLADE_BARRAGE') {
        // 浮遊魔剣指揮：遊休腕が射出ごとに鋭く突き刺す指揮モーション
        snapScale = 0.42;
        tgtDrop = -2;
        tgtTilt = -0.06;
        tgtHands = [
          { x: -74, y: hipBase - 96 },
          { x: -96, y: hipBase - 54 },
          { x: -76, y: hipBase - 4 },
          { x: 74, y: hipBase - 96 },
          { x: 96, y: hipBase - 54 },
          { x: 76, y: hipBase - 4 },
        ];
        tgtRots = [2.85, 2.15, 1.05, -2.85, -2.15, -1.05];
        if (this.swordCmdTimer > 0 && this.swordCmdArm >= 0 && this.swordCmdArm < 6) {
          const idx = this.swordCmdArm;
          if (idx < 3) {
            tgtHands[idx] = { x: -104, y: hipBase - 48 };
            tgtRots[idx] = 1.57;
          } else {
            tgtHands[idx] = { x: -20, y: hipBase - 50 };
            tgtRots[idx] = 1.57;
          }
          tgtTilt = -0.14;
        }
      } else if (pat === 'P1_CROSS_SEAL') {
        // 十字・水平三連絶：t<11はX字交差維持、t>=11は下段2腕が横一文字に薙ぎ払う
        snapScale = 0.44;
        if (t < 11) {
          tgtDrop = 6;
          tgtTilt = -0.14;
          tgtHands = [
            { x: -92, y: hipBase - 18 },
            { x: -92, y: hipBase - 98 },
            { x: -60, y: hipBase + 10 },
            { x: -16, y: hipBase - 22 },
            { x: -12, y: hipBase - 92 },
            { x: 64, y: hipBase + 10 },
          ];
          tgtRots = [1.18, 2.35, 1.45, 1.25, 2.25, -1.45];
          tgtFlips = [false, true, false, false, true, true];
        } else {
          tgtDrop = 8;
          tgtTilt = -0.2;
          tgtHands = [
            { x: -82, y: hipBase - 42 },
            { x: -86, y: hipBase - 78 },
            { x: -94, y: hipBase + 14 },
            { x: 74, y: hipBase - 32 },
            { x: 84, y: hipBase - 64 },
            { x: -24, y: hipBase + 16 },
          ];
          tgtRots = [2.4, 2.1, 1.52, -2.8, -2.2, 1.52];
          tgtFlips = [false, true, false, false, false, false];
        }
      } else if (pat === 'P1_FLOOR_SPEARS') {
        // 地獄槍突き上げ：中段・下段4腕を真下へ鋭く突き刺す
        snapScale = 0.45;
        tgtDrop = 10;
        tgtTilt = -0.14;
        tgtPitch = 0.14;
        tgtHands = [
          { x: -68, y: hipBase - 84 },
          { x: -62, y: hipBase + 22 },
          { x: -46, y: hipBase + 28 },
          { x: 68, y: hipBase - 84 },
          { x: 62, y: hipBase + 22 },
          { x: 46, y: hipBase + 28 },
        ];
        tgtRots = [2.95, 0, 0, -2.95, 0, 0];
      } else if (pat === 'P1_ASHURA_THUNDER') {
        // 阿修羅落雷：各落雷瞬間に上段腕を天から地面へ振り下ろす
        snapScale = 0.44;
        tgtDrop = -4;
        tgtTilt = this.thunderCmdTimer > 0 ? -0.14 : 0.1;
        tgtPitch = this.thunderCmdTimer > 0 ? 0.06 : -0.18;
        tgtHands = [
          { x: -48, y: hipBase - 142 },
          { x: -90, y: hipBase - 54 },
          { x: -70, y: hipBase - 4 },
          { x: 48, y: hipBase - 142 },
          { x: 90, y: hipBase - 54 },
          { x: 70, y: hipBase - 4 },
        ];
        tgtRots = [3.14, 2.45, 0.85, -3.14, -2.45, -0.85];
        if (this.thunderCmdTimer > 0) {
          if (this.thunderCmdSide === 0) {
            tgtHands[0] = { x: -88, y: hipBase - 14 };
            tgtRots[0] = 1.25;
          } else {
            tgtHands[3] = { x: -16, y: hipBase - 18 };
            tgtRots[3] = 1.25;
          }
        }
      } else if (pat === 'P1_GRAVITY_PALM') {
        // 重力掌・吸引破：t<18は前主腕の掌底突き出し、t>=18で全6腕を一斉に弾き開く
        snapScale = 0.44;
        if (t < 18) {
          tgtDrop = 4;
          tgtTilt = -0.14;
          tgtHands = [
            { x: -88, y: hipBase - 58 },
            { x: -64, y: hipBase - 18 },
            { x: -58, y: hipBase + 10 },
            { x: 82, y: hipBase - 34 },
            { x: 94, y: hipBase - 58 },
            { x: 76, y: hipBase - 4 },
          ];
          tgtRots = [-1.78, 2.35, 0.85, -3.04, -2.36, -0.78];
        } else {
          tgtDrop = 10;
          tgtTilt = 0.16;
          tgtPitch = -0.18;
          tgtSX = 1.12;
          tgtSY = 0.9;
          tgtHands = [
            { x: -98, y: hipBase - 40 },
            { x: -104, y: hipBase - 68 },
            { x: -84, y: hipBase + 6 },
            { x: 98, y: hipBase - 40 },
            { x: 104, y: hipBase - 68 },
            { x: 84, y: hipBase + 6 },
          ];
          tgtRots = [2.85, 2.05, 0.95, -2.85, -2.05, -0.95];
        }
      } else if (pat === 'P1_ROAR_SHOCKWAVE') {
        // 魔神咆哮波：天へ反り返り6腕を限界まで外へ解放
        snapScale = 0.46;
        tgtDrop = -6;
        tgtTilt = 0.24;
        tgtPitch = -0.34;
        tgtSX = 1.1;
        tgtSY = 0.94;
        tgtHands = [
          { x: -102, y: hipBase - 44 },
          { x: -110, y: hipBase - 72 },
          { x: -92, y: hipBase + 4 },
          { x: 102, y: hipBase - 44 },
          { x: 110, y: hipBase - 72 },
          { x: 92, y: hipBase + 4 },
        ];
        tgtRots = [2.75, 1.95, 0.95, -2.75, -1.95, -0.95];
      } else if (pat === 'P1_CLOSE_PUNISH') {
        // 6腕全方位薙ぎ払い解放：左右全開＋衝撃波放出
        snapScale = 0.48;
        tgtDrop = 2;
        tgtTilt = 0.18;
        tgtPitch = -0.24;
        tgtSX = 1.14;
        tgtSY = 0.90;
        tgtHands = [
          { x: -106, y: hipBase - 42 },
          { x: -112, y: hipBase - 70 },
          { x: -94, y: hipBase + 6 },
          { x: 106, y: hipBase - 42 },
          { x: 112, y: hipBase - 70 },
          { x: 94, y: hipBase + 6 },
        ];
        tgtRots = [1.55, 2.05, 1.05, -1.55, -2.05, -1.05];
      } else if (pat === 'P1_RETREAT_LEAP') {
        // 後方跳躍斬波：空中姿勢で前腕を振り下ろして2連波射出
        snapScale = 0.44;
        tgtDrop = -10;
        tgtTilt = -0.18;
        tgtPitch = 0.08;
        tgtSX = 0.95;
        tgtSY = 1.06;
        tgtHands = [
          { x: -92, y: hipBase - 14 },
          { x: -98, y: hipBase - 48 },
          { x: -74, y: hipBase + 6 },
          { x: 76, y: hipBase - 32 },
          { x: 88, y: hipBase - 58 },
          { x: 70, y: hipBase - 4 },
        ];
        tgtRots = [1.18, 1.48, 0.92, -2.95, -2.25, -0.82];
      }
    }

    const rate = Math.min(1, snapScale * dt);
    for (let i = 0; i < 6; i++) {
      this.armHands[i].x = lerp(this.armHands[i].x, tgtHands[i].x, rate);
      this.armHands[i].y = lerp(this.armHands[i].y, tgtHands[i].y, rate);
      this.weaponRots[i] = lerp(this.weaponRots[i], tgtRots[i], rate);
      this.bladeFlips[i] = tgtFlips[i];
    }
    this.torsoTilt = lerp(this.torsoTilt, tgtTilt, rate);
    this.headPitch = lerp(this.headPitch, tgtPitch, rate);
    this.bodyDropY = lerp(this.bodyDropY, tgtDrop, rate);
    this.bodyScaleX = lerp(this.bodyScaleX, tgtSX, rate);
    this.bodyScaleY = lerp(this.bodyScaleY, tgtSY, rate);
  },

  drawArm(ctx, sp, idx, sx, sy, hx, hy, wRot, recordRibbon, showBlade = true, flipBlade = false) {
    const side = idx < 3 ? -1 : 1;
    const row = idx % 3;
    // 自然な肘屈曲（下外側へ張り出し、前腕が外上方へ伸びる向き）
    const bendDir = side < 0 ? -1 : 1;
    const { ex, ey } = solveArmIK(sx, sy, hx, hy, ARM_L1, ARM_L2, bendDir);

    // 上腕（28x48 pivot: 14, 6）
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    ctx.rotate(Math.atan2(ey - sy, ex - sx) - Math.PI / 2);
    ctx.drawImage(sp.upperArm, -14, -6);
    ctx.restore();

    // 前腕（26x48 pivot: 13, 6）
    ctx.save();
    ctx.translate(Math.round(ex), Math.round(ey));
    ctx.rotate(Math.atan2(hy - ey, hx - ex) - Math.PI / 2);
    ctx.drawImage(sp.foreArm, -13, -6);
    ctx.restore();

    // 巨大武器＋篭手（手首座標 hx, hy）
    const blades = [sp.greatBlade, sp.curvedBlade, sp.vajraBlade];
    const bLengths = [124, 102, 76];
    const bSpr = blades[row];
    const bLen = bLengths[row];
    const gy = GY();
    const isStabbingFloor =
      this.phase === 1 &&
      this.state === 'ATTACK' &&
      this.currentPattern === 'P1_HEAVEN_SLAM' &&
      (this.stateTimer ?? 0) >= 3 &&
      (this.stateTimer ?? 0) <= 30;
    const isChipped = this.phase === 1 && this.chippedSwords[idx];

    ctx.save();
    if (isStabbingFloor) {
      ctx.beginPath();
      ctx.rect(-340, 0, 680, gy);
      ctx.clip();
    }
    ctx.translate(Math.round(hx), Math.round(hy));
    ctx.rotate(wRot);
    if (showBlade) {
      const hasFlameAura = this.phase === 1 && this.flameSwordAura;
      const tick = (this.breathPhase ?? 0) * 5.2 + idx * 1.1;
      if (hasFlameAura) {
        ctx.save();
        for (let k = 0; k < 7; k++) {
          const yOff = 10 + k * ((bLen - 14) / 6);
          const sway = Math.round(Math.sin(tick + k * 1.35) * 4.5);
          const wOut = Math.round(13 - k * 0.75);
          const hFlame = Math.round(24 - k * 1.4);
          ctx.fillStyle = 'rgba(220, 38, 38, 0.78)';
          ctx.fillRect(-wOut + sway, yOff - 4, wOut * 2, hFlame);
          ctx.fillStyle = 'rgba(249, 115, 22, 0.92)';
          ctx.fillRect(-wOut + 3 + sway, yOff - 1, Math.max(6, wOut * 2 - 6), Math.max(10, hFlame - 4));
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(-Math.max(2, wOut - 6) + sway, yOff + 2, Math.max(4, (wOut - 6) * 2), Math.max(6, hFlame - 8));
        }
        ctx.restore();
      }
      ctx.save();
      if (flipBlade) ctx.scale(-1, 1);
      if (isChipped) ctx.globalAlpha *= 0.8;
      ctx.drawImage(bSpr, -Math.floor(bSpr.width / 2), -17);
      if (isChipped) {
        ctx.fillStyle = '#07040e';
        for (let c = 0; c < 4; c++) {
          const cy = 24 + c * Math.round((bLen - 34) / 4);
          ctx.fillRect(-3, cy, 4, 3);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(1, cy + 1, 2, 2);
          ctx.fillStyle = '#07040e';
        }
      }
      ctx.restore();
      if (hasFlameAura) {
        ctx.save();
        for (let k = 0; k < 5; k++) {
          const yOff = 16 + k * ((bLen - 22) / 4);
          const lick = Math.round(Math.sin(tick * 1.3 + k * 1.7) * 4);
          ctx.fillStyle = 'rgba(251, 146, 60, 0.78)';
          ctx.fillRect(-5 + lick, yOff, 10, 12);
          ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
          ctx.fillRect(-2 + lick, yOff + 2, 4, 8);
        }
        ctx.restore();
      }
    }
    ctx.drawImage(sp.gauntlet, -11, -11);
    ctx.restore();

    if (recordRibbon) {
      const lMidX = hx - Math.sin(wRot) * (bLen * 0.45);
      const lMidY = hy + Math.cos(wRot) * (bLen * 0.45);
      const lTipX = hx - Math.sin(wRot) * bLen;
      const lTipY = hy + Math.cos(wRot) * bLen;
      this.bladeRibbons[idx].push({
        hx: this.x - this.facing * hx,
        hy,
        mx: this.x - this.facing * lMidX,
        my: lMidY,
        tx: this.x - this.facing * lTipX,
        ty: lTipY,
        life: 8,
      });
      if (this.bladeRibbons[idx].length > 7) this.bladeRibbons[idx].shift();
    }
  },

  draw(ctx, gameState, movieTimer = 0) {
    ensureSprites();
    const sp = p1Spr!;
    const gy = GY();
    const bx = Math.round(this.x);
    const p2 = this.phase === 2;

    // 1. 地面亀裂・破片・サブ攻撃領域
    for (const fc of this.floorCracks) {
      const fade = 1 - Math.pow(fc.life / fc.maxLife, 1.6);
      const glowFade = Math.max(0, 1 - fc.life / 55);
      ctx.save();
      ctx.globalAlpha = fade;
      for (const br of fc.branches) {
        ctx.strokeStyle = '#07040e';
        ctx.lineWidth = br.w + 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(br.x1), Math.round(br.y1));
        ctx.lineTo(Math.round(br.x2), Math.round(br.y2));
        ctx.stroke();
        if (glowFade > 0.05) {
          ctx.globalAlpha = fade * glowFade * 0.85;
          ctx.strokeStyle = fc.glowCol;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.globalAlpha = fade;
        }
      }
      ctx.restore();
    }

    for (const gc of this.groundChunks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - gc.life / gc.maxLife);
      ctx.fillStyle = gc.color;
      ctx.fillRect(Math.round(gc.x - gc.size / 2), Math.round(gc.y - gc.size), gc.size, gc.size);
      ctx.restore();
    }

    // 1b. 巨大地割れ・紫紅蓮覇気刃柱（fissures）
    for (const fw of this.fissures) {
      const fx = Math.round(fw.x);
      const pulse = 0.75 + 0.25 * Math.sin(fw.life * 0.65);
      const mainH = Math.round(68 + 14 * Math.sin(fw.life * 0.48));
      const sideH1 = Math.round(mainH * 0.74);
      const sideH2 = Math.round(mainH * 0.66);
      ctx.save();
      // 広域の地面亀裂クレーター＆発光帯
      ctx.fillStyle = '#0c0518';
      ctx.fillRect(fx - 30, gy - 6, 60, 8);
      ctx.fillStyle = '#a21caf';
      ctx.fillRect(fx - 26, gy - 4, 52, 4);
      ctx.fillStyle = '#ff2266';
      ctx.fillRect(fx - 18, gy - 3, 36, 2);

      // 外殻：5連の巨大な暗紫クリスタル刃柱
      ctx.fillStyle = '#1b072e';
      ctx.beginPath();
      ctx.moveTo(fx - 26, gy);
      ctx.lineTo(fx - 18, gy - sideH2);
      ctx.lineTo(fx - 10, gy - Math.round(mainH * 0.48));
      ctx.lineTo(fx - 6, gy - Math.round(mainH * 0.88));
      ctx.lineTo(fx, gy - mainH - 8);
      ctx.lineTo(fx + 7, gy - Math.round(mainH * 0.84));
      ctx.lineTo(fx + 12, gy - Math.round(mainH * 0.45));
      ctx.lineTo(fx + 19, gy - sideH1);
      ctx.lineTo(fx + 26, gy);
      ctx.closePath();
      ctx.fill();

      // 中層：鮮烈な紅紫エネルギー刃柱
      ctx.fillStyle = '#c026d3';
      ctx.beginPath();
      ctx.moveTo(fx - 20, gy);
      ctx.lineTo(fx - 15, gy - Math.round(sideH2 * 0.84));
      ctx.lineTo(fx - 7, gy - Math.round(mainH * 0.78));
      ctx.lineTo(fx, gy - mainH - 2);
      ctx.lineTo(fx + 7, gy - Math.round(mainH * 0.74));
      ctx.lineTo(fx + 15, gy - Math.round(sideH1 * 0.84));
      ctx.lineTo(fx + 20, gy);
      ctx.closePath();
      ctx.fill();

      // 内層：紅蓮クリムゾン炎刃
      ctx.fillStyle = '#ff2266';
      ctx.beginPath();
      ctx.moveTo(fx - 11, gy);
      ctx.lineTo(fx - 5, gy - Math.round(mainH * 0.68));
      ctx.lineTo(fx, gy - Math.round(mainH * 0.94));
      ctx.lineTo(fx + 5, gy - Math.round(mainH * 0.66));
      ctx.lineTo(fx + 11, gy);
      ctx.closePath();
      ctx.fill();

      // 中心コア＆走る稲妻閃光
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = pulse;
      ctx.fillRect(fx - 2, gy - mainH + 4, 4, mainH - 6);
      ctx.fillRect(fx - 16, gy - Math.round(sideH2 * 0.65), 2, Math.round(sideH2 * 0.65) - 2);
      ctx.fillRect(fx + 14, gy - Math.round(sideH1 * 0.65), 2, Math.round(sideH1 * 0.65) - 2);

      // 地面からの衝撃リング
      ctx.strokeStyle = '#ff3388';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55 * pulse;
      ctx.beginPath();
      ctx.ellipse(fx, gy - 2, 28, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 1b-2. 六刀地面突き刺し後の周囲地面大爆破（heavenBlasts）
    for (const hb of this.heavenBlasts) {
      const hbx = Math.round(hb.x);
      ctx.save();
      const colDark = hb.isFlameAura ? '#450a0a' : '#160426';
      const colMid = hb.isFlameAura ? '#ef4444' : '#c026d3';
      const colBright = hb.isFlameAura ? '#f97316' : '#ff3388';
      const colCore = hb.isFlameAura ? '#fef08a' : '#ffffff';
      if (hb.timer < 20) {
        const prog = clamp(hb.timer / 20, 0, 1);
        const blink = 0.45 + 0.5 * Math.sin(hb.timer * 0.85);
        BossUtil.drawDangerZone(ctx, hbx, gy, 350, 92, prog, hb.isFlameAura ? 'YELLOW' : 'RED');
        // 当たり判定全体の地割れエネルギー蓄積と両端境界マーカ（±175px）
        ctx.fillStyle = hb.isFlameAura
          ? `rgba(249, 115, 22, ${(0.25 + prog * 0.5).toFixed(2)})`
          : `rgba(255, 51, 136, ${(0.22 + prog * 0.48).toFixed(2)})`;
        ctx.fillRect(hbx - 175, gy - 5, 350, 5);
        ctx.fillStyle = colCore;
        ctx.globalAlpha = 0.55 * prog;
        ctx.fillRect(hbx - 175, gy - 2, 350, 2);
        // 両端境界ラインと昇り立つ圧力の揺らぎ
        ctx.globalAlpha = 0.5 + prog * 0.45;
        ctx.fillStyle = colBright;
        ctx.fillRect(hbx - 175, gy - Math.round(16 + prog * 76), 2, Math.round(16 + prog * 76));
        ctx.fillRect(hbx + 173, gy - Math.round(16 + prog * 76), 2, Math.round(16 + prog * 76));
        for (let k = -6; k <= 6; k++) {
          const rx = hbx + k * 27;
          const streakH = Math.round((8 + prog * 56) * (0.75 + 0.25 * Math.sin(hb.timer * 0.9 + k * 1.4)));
          ctx.fillStyle = prog > 0.72 ? colCore : colBright;
          ctx.globalAlpha = blink * (0.28 + prog * 0.42);
          ctx.fillRect(rx - 2, gy - streakH, 4, streakH);
        }
      } else {
        const p = clamp((hb.timer - 20) / 22, 0, 1);
        const expand = Math.min(1, (hb.timer - 20) / 4);
        const alpha = 1 - Math.pow(p, 1.45);
        const halfSpan = Math.round(175 * (0.86 + 0.14 * expand));
        const maxH = Math.round((102 - p * 34) * (0.78 + 0.22 * expand));
        ctx.globalAlpha = alpha;

        // 1) 一体化した巨大な爆破ドームシルエット（隙間なく±175px×約92pxを覆う）
        const segCount = 15;
        for (let layer = 0; layer < 3; layer++) {
          ctx.fillStyle = layer === 0 ? colDark : layer === 1 ? colMid : colBright;
          ctx.beginPath();
          ctx.moveTo(hbx - halfSpan, gy + 2);
          for (let s = 0; s <= segCount; s++) {
            const frac = s / segCount;
            const norm = frac * 2 - 1; // -1 .. +1
            const dome = Math.sqrt(Math.max(0.18, 1 - norm * norm * 0.68));
            const jag = Math.sin(s * 2.7 + hb.timer * 0.55) * 9 + Math.cos(s * 4.1) * 5;
            const px = Math.round(hbx + norm * halfSpan);
            const hScale = layer === 0 ? 1.0 : layer === 1 ? 0.86 : 0.64;
            const py = Math.round(gy - Math.max(16, (maxH * dome + jag) * hScale));
            ctx.lineTo(px, py);
          }
          ctx.lineTo(hbx + halfSpan, gy + 2);
          ctx.closePath();
          ctx.fill();
        }

        // 2) 中央から全幅へ走る白熱爆心コア＆衝撃噴煙アーチ
        ctx.fillStyle = colCore;
        ctx.fillRect(hbx - Math.round(halfSpan * 0.88), gy - Math.round(maxH * 0.28), Math.round(halfSpan * 1.76), Math.round(maxH * 0.28));
        ctx.fillRect(hbx - 22, gy - Math.round(maxH * 0.82), 44, Math.round(maxH * 0.82));

        // 3) 爆破境界壁＆上空へ噴き上がる閃光・砕石シルエット
        ctx.strokeStyle = colCore;
        ctx.lineWidth = Math.max(1.5, 4 - p * 2.5);
        ctx.beginPath();
        ctx.ellipse(hbx, gy - 4, halfSpan, Math.round(14 + p * 12), 0, Math.PI, Math.PI * 2);
        ctx.stroke();

        for (let k = -4; k <= 4; k++) {
          const sx = hbx + k * 38;
          const plumeY = gy - Math.round(maxH * (0.75 + 0.25 * Math.cos(k * 0.7)) + p * 24);
          ctx.fillStyle = k % 2 === 0 ? colCore : colBright;
          ctx.fillRect(sx - 4, plumeY, 8, 12);
        }
      }
      ctx.restore();
    }

    // 1c. 地面から突き出す地獄の大日本刀群（floorSpears）
    for (const spj of this.floorSpears) {
      const sx = Math.round(spj.x);
      if (spj.timer < 26) {
        const prog = Math.max(0, spj.timer / 26);
        BossUtil.drawDangerZone(ctx, sx, gy, 24, 16, prog, 'RED');
        if (spj.timer > 14) {
          const peek = Math.round(((spj.timer - 14) / 12) * 7);
          ctx.fillStyle = '#e879f9';
          ctx.fillRect(sx - 1, gy - peek, 2, peek);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx, gy - peek, 1, Math.max(1, peek - 2));
        }
      } else {
        const pop = Math.min(1, (spj.timer - 26) / 5);
        const fade = spj.timer > 76 ? Math.max(0, 1 - (spj.timer - 76) / 10) : 1;
        const sIdx = spj.idx ?? 0;
        const bSpr = sIdx === 0 ? sp.greatBlade : Math.abs(sIdx) === 1 ? sp.curvedBlade : sp.vajraBlade;
        const fullTipY = sIdx === 0 ? 144 : Math.abs(sIdx) === 1 ? 120 : 92;
        const targetRise = sIdx === 0 ? 74 : Math.abs(sIdx) === 1 ? 62 : 52;
        const riseH = Math.round(targetRise * pop);
        const tilt = sIdx * 0.085;
        const flipX = sIdx < 0 ? -1 : 1;

        ctx.save();
        ctx.globalAlpha = fade;

        // 地面から切り裂いた紫紅蓮オーラ筋（噴出直後）
        if (spj.timer < 42) {
          const flashP = 1 - (spj.timer - 26) / 16;
          ctx.fillStyle = `rgba(255, 51, 136, ${(flashP * 0.45).toFixed(2)})`;
          ctx.fillRect(sx - 3, gy - riseH - 12, 6, riseH + 12);
        }

        // 地面(gy)より上だけ日本刀の刃を突き出させる
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, WW(), gy);
        ctx.clip();
        ctx.translate(sx, gy + fullTipY - riseH);
        ctx.rotate(Math.PI + tilt);
        ctx.scale(flipX, 1);
        ctx.drawImage(bSpr, -Math.floor(bSpr.width / 2), 0);
        ctx.restore();

        // 根元の砕け散った岩塊＆噴出リング
        ctx.fillStyle = '#0d0418';
        ctx.fillRect(sx - 10, gy - 4, 5, 4);
        ctx.fillRect(sx + 5, gy - 3, 5, 3);
        ctx.fillStyle = '#581c87';
        ctx.fillRect(sx - 7, gy - 3, 4, 3);
        ctx.fillRect(sx + 3, gy - 2, 4, 2);
        if (spj.timer < 36) {
          const rp = (spj.timer - 26) / 10;
          ctx.strokeStyle = '#ff3388';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(sx, gy - 1, Math.round(10 + rp * 16), Math.round(3 + rp * 3), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 1d. ルーン節点付き十字・水平空間切断（crossLines）
    for (const cl of this.crossLines) {
      ctx.save();
      const dx = cl.x2 - cl.x1;
      const dy = cl.y2 - cl.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      if (cl.timer < 28) {
        const prog = Math.max(0, cl.timer / 28);
        const blink = 0.45 + 0.5 * Math.sin(cl.timer * 0.65);
        ctx.globalAlpha = 0.55 + prog * 0.45;
        ctx.strokeStyle = `rgba(255, 45, 78, ${blink.toFixed(2)})`;
        ctx.lineWidth = prog > 0.75 ? 2.5 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(cl.x1, cl.y1);
        ctx.lineTo(cl.x2, cl.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        // ルーン節点（両端＆中央＆四分点）
        for (const frac of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          const rx = cl.x1 + dx * frac;
          const ry = cl.y1 + dy * frac;
          const sz = frac === 0.5 ? 4 : 3;
          ctx.fillStyle = prog > 0.75 ? '#ffffff' : '#ff3366';
          ctx.beginPath();
          ctx.moveTo(rx, ry - sz);
          ctx.lineTo(rx + sz, ry);
          ctx.lineTo(rx, ry + sz);
          ctx.lineTo(rx - sz, ry);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        const lifeP = clamp((cl.timer - 28) / 14, 0, 1);
        const alpha = 1 - Math.pow(lifeP, 1.5);
        const midX = (cl.x1 + cl.x2) * 0.5;
        const midY = (cl.y1 + cl.y2) * 0.5;
        const halfW = (1 - lifeP * 0.5) * 9;
        ctx.globalAlpha = alpha;
        const drawBeam = (w: number, col: string) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(cl.x1, cl.y1);
          ctx.lineTo(midX + nx * w, midY + ny * w);
          ctx.lineTo(cl.x2, cl.y2);
          ctx.lineTo(midX - nx * w, midY - ny * w);
          ctx.closePath();
          ctx.fill();
        };
        drawBeam(halfW + 3, cl.isFlameAura ? '#7c2d12' : '#1e052b');
        drawBeam(halfW, cl.isFlameAura ? '#f97316' : '#ff2266');
        drawBeam(halfW * 0.42, '#ffffff');
        // 中央の菱形閃光
        const starR = Math.round((1 - lifeP) * 20);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(midX, midY - starR);
        ctx.lineTo(midX + Math.round(starR * 0.4), midY);
        ctx.lineTo(midX, midY + starR);
        ctx.lineTo(midX - Math.round(starR * 0.4), midY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 1e. 分岐ギザギザピクセル落雷（thunders：P1通常＆P2太雷）
    for (const th of this.thunders) {
      if (th.timer < 0) continue;
      const strikeT = th.isP2Thick ? 26 : 24;
      const fadeDur = th.isP2Thick ? 16 : 12;
      if (th.timer < strikeT) {
        BossUtil.drawDangerZone(ctx, th.x, gy, th.isP2Thick ? 56 : 24, th.isP2Thick ? 195 : 175, th.timer / strikeT, 'RED');
        if (th.isP2Thick && th.timer > 10 && Math.random() < 0.65) {
          Effects.addSparkLine(th.x + (Math.random() - 0.5) * 32, gy - 4, -Math.PI * 0.5 + (Math.random() - 0.5) * 0.8, 14, '#ff3388');
        }
      } else {
        const fade = clamp(1 - (th.timer - strikeT) / fadeDur, 0, 1);
        const step = Math.floor(th.timer / 2);
        const segs = th.isP2Thick ? 13 : 11;
        const pts: Array<{ x: number; y: number }> = [];
        for (let s = 0; s <= segs; s++) {
          const frac = s / segs;
          const jitterAmp = th.isP2Thick ? 18 : 14;
          const jitter =
            s === 0 || s === segs
              ? 0
              : Math.sin(th.x * 0.37 + s * 2.9 + step * 3.1) * jitterAmp + Math.cos(s * 5.3 + step * 1.7) * 6;
          pts.push({ x: Math.round(th.x + jitter), y: Math.round(frac * gy) });
        }
        ctx.save();
        ctx.globalAlpha = fade;
        const strokeBolt = (w: number, col: string) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
        };
        if (th.isP2Thick) {
          strokeBolt(26, '#2e054e');
          strokeBolt(16, '#c026d3');
          strokeBolt(9, '#ff3388');
          strokeBolt(4, '#ffffff');
        } else {
          strokeBolt(12, '#3b0764');
          strokeBolt(7, '#d946ef');
          strokeBolt(3, '#ffffff');
        }
        // 分岐稲妻枝
        for (const bIdx of th.isP2Thick ? [2, 4, 7, 10] : [2, 5, 8]) {
          const bp = pts[bIdx];
          if (!bp) continue;
          const bDir = bIdx % 2 === 0 ? 1 : -1;
          ctx.strokeStyle = th.isP2Thick ? '#ff3388' : '#e879f9';
          ctx.lineWidth = th.isP2Thick ? 3.5 : 2;
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y);
          ctx.lineTo(bp.x + bDir * (th.isP2Thick ? 22 : 16), bp.y + 18);
          ctx.lineTo(bp.x + bDir * (th.isP2Thick ? 34 : 24), bp.y + 36);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = th.isP2Thick ? 1.5 : 1;
          ctx.stroke();
        }
        // 落雷点の焦げ衝撃輪＆電撃クラウン
        ctx.fillStyle = '#ffffff';
        const cw = th.isP2Thick ? 19 : 10;
        ctx.fillRect(Math.round(th.x - cw), gy - 4, cw * 2, 4);
        ctx.strokeStyle = th.isP2Thick ? '#ff3388' : '#e879f9';
        ctx.lineWidth = th.isP2Thick ? 3 : 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(th.x), gy - 1, Math.round((th.isP2Thick ? 24 : 14) + (1 - fade) * (th.isP2Thick ? 22 : 14)), th.isP2Thick ? 6 : 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 1f. 棘状圧力波紋付き咆哮衝撃波（roarRings）
    for (const rr of this.roarRings) {
      const alpha = clamp(1 - rr.r / rr.maxR, 0, 1);
      const spikes = 20;
      ctx.save();
      ctx.globalAlpha = alpha;
      const cy = gy - 72;
      const drawThorny = (rad: number, spAmp: number, w: number, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        for (let k = 0; k <= spikes * 2; k++) {
          const a = (k / (spikes * 2)) * Math.PI * 2 + rr.r * 0.015;
          const rCur = rad + (k % 2 === 0 ? spAmp : -spAmp * 0.45);
          const px = bx + Math.cos(a) * rCur;
          const py = cy + Math.sin(a) * rCur;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      };
      drawThorny(rr.r, 8, 5, '#7e22ce');
      drawThorny(rr.r * 0.94, 5, 3, '#ff2266');
      drawThorny(rr.r * 0.9, 2, 1.5, '#ffffff');
      // 放射ソニックライン
      ctx.strokeStyle = '#ffe055';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + rr.r * 0.02;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(a) * Math.max(8, rr.r - 18), cy + Math.sin(a) * Math.max(8, rr.r - 18));
        ctx.lineTo(bx + Math.cos(a) * (rr.r + 10), cy + Math.sin(a) * (rr.r + 10));
        ctx.stroke();
      }
      ctx.restore();
    }

    if (p2 && this.state === 'ATTACK' && this.currentPattern === 'P2_SHURA_EXECUTION' && this.shuraExecPhase === 'COMBO') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / 18);
      BossUtil.drawDangerZone(ctx, bx + this.facing * 32, gy, 96, 62, prog, 'RED');
    }

    // --------------------- P1 本体描画（三面六臂・低空浮遊・光背・厳密レイヤー順） ---------------------
    if (!p2) {
      // 登場演出：第2幕以降の落雷＆魔法陣（地面から立ち昇る結界）
      if (gameState === 'MOVIE' && movieTimer >= 48 && movieTimer < 260) {
        const sealProg = Math.min(1, (movieTimer - 48) / 14);
        const sealFade = movieTimer < 210 ? 1 : Math.max(0, 1 - (movieTimer - 210) / 50);
        const sw = Math.round(82 * sealProg);
        ctx.save();
        ctx.globalAlpha = sealFade * 0.9;
        ctx.fillStyle = '#581c87';
        ctx.fillRect(bx - sw - 6, gy - 2, (sw + 6) * 2, 2);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(bx - sw, gy - 4, sw * 2, 3);
        ctx.fillStyle = '#ff3388';
        ctx.fillRect(bx - Math.round(sw * 0.65), gy - 6, Math.round(sw * 1.3), 2);
        for (let k = -3; k <= 3; k++) {
          const px = bx + k * Math.round(sw * 0.28);
          const ph = Math.round(10 + Math.sin(movieTimer * 0.35 + k * 1.2) * 7);
          ctx.fillStyle = k === 0 ? '#ffe055' : '#e879f9';
          ctx.fillRect(px - 1, gy - ph - 4, 2, ph);
        }
        // 落雷柱（t = 48..62）＆降臨フラッシュ柱（t = 104..122）
        if (movieTimer >= 48 && movieTimer < 62) {
          ctx.globalAlpha = (1 - (movieTimer - 48) / 14) * 0.95;
          ctx.fillStyle = '#c084fc';
          ctx.fillRect(bx - 14, 0, 28, gy);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bx - 4, 0, 8, gy);
        } else if (movieTimer >= 104 && movieTimer < 124) {
          ctx.globalAlpha = (1 - (movieTimer - 104) / 20) * 0.85;
          ctx.fillStyle = '#ff3388';
          ctx.fillRect(bx - 22, 0, 44, gy);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bx - 5, 0, 10, gy);
        }
        ctx.restore();
      }

      // 多層斬撃リボン（世界座標・全6腕対応）
      for (let a = 0; a < 6; a++) {
        const rib = this.bladeRibbons[a];
        if (rib.length < 2) continue;
        for (let i = 1; i < rib.length; i++) {
          const prev = rib[i - 1];
          const cur = rib[i];
          const alpha = clamp(cur.life / 10, 0, 1);
          ctx.save();
          ctx.globalAlpha = alpha * 0.48;
          ctx.fillStyle = a % 3 === 1 ? '#ff3388' : a % 3 === 2 ? '#a855f7' : '#d946ef';
          ctx.beginPath();
          ctx.moveTo(prev.mx, prev.my);
          ctx.lineTo(prev.tx, prev.ty);
          ctx.lineTo(cur.tx, cur.ty);
          ctx.lineTo(cur.mx, cur.my);
          ctx.closePath();
          ctx.fill();

          ctx.globalAlpha = alpha * 0.88;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = a % 3 === 0 ? 1.8 : 1.3;
          ctx.beginPath();
          ctx.moveTo(prev.tx, prev.ty);
          ctx.lineTo(cur.tx, cur.ty);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 剛体残像（全6腕シルエット）
      for (const ai of this.p1Afterimages) {
        ctx.save();
        ctx.globalAlpha = ai.alpha * 0.25;
        ctx.translate(Math.round(ai.x), 0);
        ctx.scale(-ai.facing, 1);
        const aHipY = gy - REST_HIP_H + ai.bodyDropY;
        ctx.save();
        ctx.translate(0, aHipY);
        ctx.rotate(ai.torsoTilt);
        ctx.drawImage(sp.hoverSkirt, -58, -12);
        ctx.drawImage(sp.torso, -67, -92);
        ctx.drawImage(sp.head, -46, -154);
        ctx.restore();
        const aiBlades = [sp.greatBlade, sp.curvedBlade, sp.vajraBlade];
        for (let i = 0; i < 6; i++) {
          const bSpr = aiBlades[i % 3];
          ctx.save();
          ctx.translate(Math.round(ai.armHands[i].x), Math.round(ai.armHands[i].y));
          ctx.rotate(ai.weaponRots[i]);
          if (ai.bladeFlips?.[i]) ctx.scale(-1, 1);
          ctx.drawImage(bSpr, -Math.floor(bSpr.width / 2), -17);
          ctx.restore();
        }
        ctx.restore();
      }

      if (gameState !== 'MOVIE' || this.movieAlpha > 0.02) {
        const drop = Math.round(this.bodyDropY - this.jumpY);
        const hipY = gy - REST_HIP_H + drop;
        const hipShiftX = Math.round(Math.sin(this.torsoTilt) * 6);
        const ribbonCheck = (idx: number): boolean => {
          if (this.state !== 'ATTACK') return false;
          if (
            this.currentPattern === 'P1_SIX_ARM_FLURRY' ||
            this.currentPattern === 'P1_CROSS_SEAL'
          ) {
            return true;
          }
          if (this.currentPattern === 'P1_HEAVEN_SLAM') return (this.stateTimer ?? 0) <= 8;
          if (this.currentPattern === 'P1_DEMON_RUSH') return (this.stateTimer ?? 0) <= 14;
          if (this.currentPattern === 'P1_ANTI_AIR_SWEEP') return idx <= 3;
          if (this.currentPattern === 'P1_GROUND_WAVE') return idx < 2 && (this.stateTimer ?? 0) <= 10;
          return false;
        };

        // 低空浮遊の地面シャドウ＆魔気リップル
        const floatPulse = 0.5 + 0.5 * Math.sin((this.breathPhase ?? 0) * 1.4);
        const shadowFade = (gameState === 'MOVIE' ? this.movieAlpha : 1) * clamp(1 - this.jumpY / 260, 0.25, 1);
        ctx.save();
        ctx.globalAlpha = shadowFade;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
        ctx.fillRect(bx - 38, gy - 2, 76, 4);
        ctx.fillStyle = `rgba(255, 48, 108, ${(0.18 + floatPulse * 0.14).toFixed(2)})`;
        ctx.fillRect(bx - 26, gy - 4, 52, 2);
        ctx.restore();

        ctx.save();
        if (gameState === 'MOVIE') ctx.globalAlpha = this.movieAlpha;
        ctx.translate(bx, 0);
        ctx.scale(-this.facing, 1);
        if (this.hitFlash > 0) ctx.filter = 'brightness(1.85)';

        // 1. 威圧感抜群の修羅大光背（156x156：最奥背景レイヤー・咆哮と同時に回転出現）
        const hAlpha = gameState === 'MOVIE' ? this.haloAlpha : 1;
        if (hAlpha > 0.02) {
          const haloLoc = this.upperToLocal(0, hipY - 64);
          const baseHaloScale =
            this.state === 'STAGGER'
              ? 0.82
              : (this.state === 'WINDUP' || this.state === 'ATTACK') &&
                  this.currentPattern === 'P1_ROAR_SHOCKWAVE'
                ? this.state === 'WINDUP'
                  ? 0.78
                  : 1.28
                : this.state === 'ATTACK' &&
                    (this.currentPattern === 'P1_HEAVEN_SLAM' || this.currentPattern === 'P1_ASHURA_THUNDER')
                  ? 1.15
                  : 1.0;
          const haloScale = gameState === 'MOVIE' ? this.haloScale : baseHaloScale;
          ctx.save();
          ctx.globalAlpha *= hAlpha;
          ctx.translate(Math.round(haloLoc.lx), Math.round(haloLoc.ly));
          ctx.scale(haloScale, haloScale);
          ctx.rotate(this.haloAngle);
          ctx.drawImage(sp.halo, -78, -78);
          ctx.restore();
        }

        // 2. 奥側・手前側の副腕（下・中段腕：idx 5, 4 および idx 2, 1）は胴体脇の裏側から生やす
        const backShoulders = [
          this.upperToLocal(44, hipY - 78),
          this.upperToLocal(42, hipY - 54),
          this.upperToLocal(34, hipY - 34),
        ];
        const frontShoulders = [
          this.upperToLocal(-44, hipY - 78),
          this.upperToLocal(-42, hipY - 54),
          this.upperToLocal(-34, hipY - 34),
        ];
        for (let i = 2; i >= 1; i--) {
          const swBack = this.staggerSwords.find((s) => s.armIdx === i + 3);
          const showBackBlade =
            (gameState !== 'MOVIE' || this.movieEquipped[i + 3]) &&
            (this.state !== 'STAGGER' || !swBack || swBack.equipped);
          this.drawArm(
            ctx,
            sp,
            i + 3,
            backShoulders[i].lx,
            backShoulders[i].ly,
            this.armHands[i + 3].x,
            this.armHands[i + 3].y,
            this.weaponRots[i + 3],
            ribbonCheck(i + 3),
            showBackBlade,
            this.bladeFlips[i + 3]
          );
          if (i === 1) {
            ctx.save();
            ctx.translate(Math.round(backShoulders[1].lx + 3), Math.round(backShoulders[1].ly));
            ctx.rotate(this.torsoTilt);
            ctx.scale(-1, 1);
            ctx.drawImage(sp.midCap, -14, -12);
            ctx.restore();
          }
        }
        for (let i = 2; i >= 1; i--) {
          const swFront = this.staggerSwords.find((s) => s.armIdx === i);
          const showFrontBlade =
            (gameState !== 'MOVIE' || this.movieEquipped[i]) &&
            (this.state !== 'STAGGER' || !swFront || swFront.equipped);
          this.drawArm(
            ctx,
            sp,
            i,
            frontShoulders[i].lx,
            frontShoulders[i].ly,
            this.armHands[i].x,
            this.armHands[i].y,
            this.weaponRots[i],
            ribbonCheck(i),
            showFrontBlade,
            this.bladeFlips[i]
          );
        }

        // 3. 低空浮遊の陣羽織草摺＆裂け魔袴テール（116x64）
        ctx.save();
        ctx.translate(hipShiftX, hipY);
        ctx.rotate(this.torsoTilt * 0.5 + Math.sin((this.breathPhase ?? 0) * 1.2) * 0.035);
        ctx.drawImage(sp.hoverSkirt, -58, -12);
        ctx.restore();

        // 4. 逆三角形の胴体・鬼神兜頭部（134x104 / 92x78）
        ctx.save();
        ctx.translate(0, hipY);
        ctx.rotate(this.torsoTilt);
        ctx.scale(this.bodyScaleX, this.bodyScaleY);
        ctx.drawImage(sp.torso, -67, -92);

        // 檻崩壊演出中：胴体と大袖へ走る亀裂発光
        if (this.state === 'PHASE_CHANGE') {
          const tNow = this.stateTimer ?? 0;
          const crackP = clamp(tNow / 134, 0.08, 1);
          const hot = tNow >= 84;
          const flick = 0.65 + 0.35 * Math.sin(tNow * (hot ? 1.5 : 0.7));
          ctx.save();
          ctx.globalAlpha = clamp(crackP * 1.1 * flick, 0, 1);
          ctx.strokeStyle = hot ? '#ffffff' : '#ff2266';
          ctx.lineWidth = hot ? 2.4 : 1.6;
          ctx.beginPath();
          // 胸コアから放射する亀裂線
          ctx.moveTo(0, -56);
          ctx.lineTo(-14, -72);
          ctx.lineTo(-28, -82);
          ctx.moveTo(0, -56);
          ctx.lineTo(15, -70);
          ctx.lineTo(31, -80);
          if (tNow >= 28) {
            ctx.moveTo(0, -56);
            ctx.lineTo(-18, -40);
            ctx.lineTo(-24, -18);
            ctx.moveTo(0, -56);
            ctx.lineTo(19, -38);
            ctx.lineTo(25, -16);
          }
          if (tNow >= 62) {
            ctx.moveTo(-14, -72);
            ctx.lineTo(-42, -76);
            ctx.moveTo(15, -70);
            ctx.lineTo(44, -74);
            ctx.moveTo(0, -56);
            ctx.lineTo(2, -90);
          }
          ctx.stroke();
          // コア内圧の脈動核
          ctx.fillStyle = hot ? '#ffffff' : '#ff3388';
          ctx.beginPath();
          ctx.arc(0, -56, 3 + crackP * 5 + (hot ? Math.sin(tNow * 1.2) * 1.5 : 0), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 登場演出中：胸のコアがまだ光を失って真っ黒な状態
        if (gameState === 'MOVIE' && this.movieDormantCore) {
          ctx.fillStyle = '#0c0f1d';
          ctx.beginPath();
          ctx.moveTo(0, -68);
          ctx.lineTo(7, -56);
          ctx.lineTo(0, -44);
          ctx.lineTo(-7, -56);
          ctx.closePath();
          ctx.fill();
        }

        ctx.save();
        ctx.translate(0, -90);
        ctx.rotate(this.headPitch);
        ctx.drawImage(sp.head, -46, -62);

        // 檻崩壊演出中：兜・仮面の亀裂と眼光漏れ
        if (this.state === 'PHASE_CHANGE') {
          const tNow = this.stateTimer ?? 0;
          if (tNow >= 36) {
            const hp = clamp((tNow - 36) / 96, 0, 1);
            ctx.save();
            ctx.globalAlpha = clamp(hp * 1.15, 0, 1);
            ctx.strokeStyle = tNow >= 92 ? '#ffffff' : '#ff3388';
            ctx.lineWidth = tNow >= 92 ? 2 : 1.4;
            ctx.beginPath();
            ctx.moveTo(-2, -14);
            ctx.lineTo(-10, -28);
            ctx.lineTo(-14, -40);
            ctx.moveTo(4, -14);
            ctx.lineTo(13, -26);
            if (tNow >= 74) {
              ctx.moveTo(-10, -16);
              ctx.lineTo(-22, -10);
              ctx.moveTo(10, -16);
              ctx.lineTo(22, -10);
            }
            ctx.stroke();
            ctx.fillStyle = '#ff2266';
            ctx.fillRect(-10, -17, 6, 2);
            ctx.fillRect(4, -17, 6, 2);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-8, -17, 2, 1);
            ctx.fillRect(6, -17, 2, 1);
            ctx.restore();
          }
        }

        // 登場演出中：目がまだ光を失って真っ黒な状態
        if (gameState === 'MOVIE' && this.movieDormantEyes) {
          ctx.fillStyle = '#070912';
          ctx.fillRect(-11, -18, 9, 4);
          ctx.fillRect(2, -18, 9, 4);
          ctx.fillRect(-24, -16, 6, 2);
          ctx.fillRect(18, -16, 6, 2);
        }

        // 登場開眼・予兆に応じた鋭利な細目バイザーフラッシュ
        if (
          (gameState === 'BATTLE' && this.state === 'WINDUP') ||
          (gameState === 'MOVIE' && !this.movieDormantEyes && movieTimer >= 218 && movieTimer <= 296)
        ) {
          const eyeC =
            gameState === 'MOVIE'
              ? '#ff3388'
              : this.currentTone === 'RED'
                ? '#ff2244'
                : this.currentTone === 'PURPLE'
                  ? '#d946ef'
                  : '#ffe055';
          ctx.fillStyle = eyeC;
          ctx.fillRect(-10, -16, 6, 2);
          ctx.fillRect(4, -16, 6, 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-8, -16, 3, 1);
          ctx.fillRect(5, -16, 3, 1);

          // 登場開眼時の十字閃光グレア（t = 218..252）
          if (gameState === 'MOVIE' && movieTimer >= 218 && movieTimer <= 252) {
            const gProg = 1 - Math.abs(movieTimer - 228) / 24;
            const gLen = Math.max(2, Math.round(18 * Math.max(0, gProg)));
            ctx.fillStyle = '#ff44aa';
            ctx.fillRect(-7 - gLen, -16, gLen * 2, 1);
            ctx.fillRect(7 - gLen, -16, gLen * 2, 1);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-7 - Math.round(gLen * 0.5), -16, gLen, 1);
            ctx.fillRect(7 - Math.round(gLen * 0.5), -16, gLen, 1);
            ctx.fillRect(-7, -16 - Math.round(gLen * 0.45), 1, Math.round(gLen * 0.9));
            ctx.fillRect(7, -16 - Math.round(gLen * 0.45), 1, Math.round(gLen * 0.9));
          }
        }
        ctx.restore();
        ctx.restore();

        // 5. 奥側の主腕（idx 3）＋奥側大袖肩当て（胴体より手前レイヤーに配置し肩切れ違和感を解消）
        const swArm3 = this.staggerSwords.find((s) => s.armIdx === 3);
        this.drawArm(
          ctx,
          sp,
          3,
          backShoulders[0].lx,
          backShoulders[0].ly,
          this.armHands[3].x,
          this.armHands[3].y,
          this.weaponRots[3],
          ribbonCheck(3),
          (gameState !== 'MOVIE' || this.movieEquipped[3]) && (this.state !== 'STAGGER' || !swArm3 || swArm3.equipped),
          this.bladeFlips[3]
        );
        ctx.save();
        ctx.translate(Math.round(backShoulders[0].lx), Math.round(backShoulders[0].ly));
        ctx.rotate(this.torsoTilt);
        ctx.scale(-this.bodyScaleX, this.bodyScaleY);
        ctx.drawImage(sp.pauldron, -27, -24);
        ctx.restore();

        // 6. 正面副肩ガード（脇下に配置）
        ctx.save();
        ctx.translate(Math.round(frontShoulders[1].lx - 3), Math.round(frontShoulders[1].ly));
        ctx.rotate(this.torsoTilt);
        ctx.drawImage(sp.midCap, -14, -12);
        ctx.restore();

        // 7. 最前面の主力腕（idx 0：大太刀）＋正面大袖肩当て
        const swArm0 = this.staggerSwords.find((s) => s.armIdx === 0);
        this.drawArm(
          ctx,
          sp,
          0,
          frontShoulders[0].lx,
          frontShoulders[0].ly,
          this.armHands[0].x,
          this.armHands[0].y,
          this.weaponRots[0],
          ribbonCheck(0),
          (gameState !== 'MOVIE' || this.movieEquipped[0]) && (this.state !== 'STAGGER' || !swArm0 || swArm0.equipped),
          this.bladeFlips[0]
        );
        ctx.save();
        ctx.translate(Math.round(frontShoulders[0].lx), Math.round(frontShoulders[0].ly));
        ctx.rotate(this.torsoTilt);
        ctx.scale(this.bodyScaleX, this.bodyScaleY);
        ctx.drawImage(sp.pauldron, -27, -24);
        ctx.restore();

        ctx.restore();

        // 檻崩壊演出：内側から突き抜ける光芒スリット＆直前収束リング
        if (this.state === 'PHASE_CHANGE') {
          const tNow = this.stateTimer ?? 0;
          const coreLoc = this.upperToLocal(0, hipY - 56);
          const coreX = bx - this.facing * coreLoc.lx;
          const coreY = coreLoc.ly;
          if (tNow >= 68 && tNow < 134) {
            const p = (tNow - 68) / 66;
            ctx.save();
            ctx.globalAlpha = 0.28 + p * 0.55;
            const rays = [
              { ang: -0.35, len: 52 + p * 75 },
              { ang: 0.42, len: 46 + p * 68 },
              { ang: Math.PI - 0.3, len: 50 + p * 70 },
              { ang: Math.PI + 0.38, len: 44 + p * 64 },
              { ang: -Math.PI / 2 + 0.14, len: 55 + p * 85 },
            ];
            for (const r of rays) {
              ctx.strokeStyle = '#ff2266';
              ctx.lineWidth = 3 + p * 2.5;
              ctx.beginPath();
              ctx.moveTo(coreX, coreY);
              ctx.lineTo(coreX + Math.cos(r.ang) * r.len, coreY + Math.sin(r.ang) * r.len);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.2;
              ctx.stroke();
            }
            ctx.restore();
          } else if (tNow >= 134 && tNow < 156) {
            const ip = clamp((tNow - 134) / 22, 0, 1);
            const rr = Math.round(76 * (1 - ip) + 6);
            ctx.save();
            ctx.globalAlpha = 0.55 + ip * 0.45;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(coreX, coreY, rr, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(coreX, coreY, 4 + ip * 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // 重力掌・吸引破専用VFX（闇重力球・収束歪みリング・吸込速度線）
        if (gameState === 'BATTLE' && this.currentPattern === 'P1_GRAVITY_PALM') {
          const tNow = this.stateTimer ?? 0;
          const palmX = this.x - this.facing * this.armHands[0].x + this.facing * 10;
          const palmY = this.armHands[0].y + drop;
          if (this.state === 'WINDUP') {
            const p = clamp(tNow / Math.max(1, this.windupTargetDur), 0, 1);
            ctx.save();
            ctx.fillStyle = '#090212';
            ctx.beginPath();
            ctx.arc(Math.round(palmX), Math.round(palmY), Math.round(5 + p * 7), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ff2266';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          } else if (this.state === 'ATTACK' && tNow >= 2 && tNow < 18) {
            ctx.save();
            // 闇重力核
            ctx.fillStyle = '#07020e';
            ctx.beginPath();
            ctx.arc(Math.round(palmX), Math.round(palmY), 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ff3388';
            ctx.lineWidth = 2;
            ctx.stroke();
            // 内側へ収束する歪みリング（3重）
            for (let k = 0; k < 3; k++) {
              const phase = ((tNow * 0.14 + k * 0.33) % 1);
              const rr = Math.round((1 - phase) * 58 + 12);
              ctx.globalAlpha = phase * 0.78;
              ctx.strokeStyle = k === 0 ? '#a855f7' : '#ff2266';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(Math.round(palmX), Math.round(palmY), rr, 0, Math.PI * 2);
              ctx.stroke();
            }
            // プレイヤー側から掌へ吸い込まれる速度線
            ctx.globalAlpha = 0.7;
            ctx.strokeStyle = '#e879f9';
            ctx.lineWidth = 1.5;
            for (let k = 0; k < 7; k++) {
              const frac = ((tNow * 0.18 + k * 0.14) % 1);
              const baseAng = (k - 3) * 0.16;
              const dir = this.facing;
              const startD = 220 * (1 - frac) + 28;
              const endD = startD - 28;
              ctx.beginPath();
              ctx.moveTo(palmX + dir * Math.cos(baseAng) * startD, palmY + Math.sin(baseAng) * startD * 0.65);
              ctx.lineTo(palmX + dir * Math.cos(baseAng) * endD, palmY + Math.sin(baseAng) * endD * 0.65);
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        if (gameState === 'BATTLE' && this.state === 'WINDUP') {
          if (this.auraChargeTimer > 0) {
            const cProg = 1 - this.auraChargeTimer / Math.max(1, this.auraChargeMax);
            const ringR = Math.round(28 + (1 - cProg) * 56);
            ctx.save();
            ctx.globalAlpha = 0.55 + Math.sin(cProg * Math.PI) * 0.4;
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(bx, gy - 96 + drop, ringR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(bx, gy - 96 + drop, Math.max(10, ringR - 12), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else {
            const prog = Math.min(1, (this.stateTimer ?? 0) / Math.max(1, this.windupTargetDur));
            const tx = this.x + this.facing * 48;
            const ty = gy - 110 + drop;
            BossUtil.drawTelegraphRing(ctx, tx, ty, prog, this.currentTone);
            BossUtil.drawWindupCross(ctx, tx, ty, this.currentTone);
          }
        }
      }

      // 登場演出：地面に突き刺さった6本の日本刀＆ボスへ飛翔装備される刀群（最前面クリップ）
      if (gameState === 'MOVIE' && this.movieGroundSwords.length > 0) {
        const blades = [sp.greatBlade, sp.curvedBlade, sp.vajraBlade];
        for (const ms of this.movieGroundSwords) {
          if (this.movieEquipped[ms.armIdx]) continue;
          const bSpr = blades[ms.row];
          ctx.save();
          if (movieTimer < ms.liftT + 10) {
            // 地面に刺さっている間は床面(gy)より下をクリッピング
            ctx.beginPath();
            ctx.rect(0, 0, WW(), gy);
            ctx.clip();
          }
          ctx.translate(Math.round(ms.x), Math.round(ms.y));
          ctx.rotate(ms.rot);
          ctx.drawImage(bSpr, -Math.floor(bSpr.width / 2), -17);
          ctx.restore();

          if (movieTimer < ms.liftT + 3) {
            // 刀が刺さっている地面の根元影
            ctx.fillStyle = '#07040e';
            ctx.fillRect(Math.round(ms.startX - 5), gy - 1, 10, 2);
          }
        }
      }

      // 体幹ダウン中に周囲の地面に突き刺さった6本の刀＆刃毀れ状態
      if (this.state === 'STAGGER' && this.staggerSwords.length > 0) {
        const blades = [sp.greatBlade, sp.curvedBlade, sp.vajraBlade];
        const tNow = this.stateTimer ?? 0;
        for (const sw of this.staggerSwords) {
          if (sw.equipped) continue;
          const bSpr = blades[sw.row];
          const isChipped = this.chippedSwords[sw.armIdx];
          const isStuck = tNow >= sw.landT - 1 && tNow < sw.recallStart + 8;
          ctx.save();
          if (isStuck) {
            ctx.beginPath();
            ctx.rect(0, 0, WW(), gy);
            ctx.clip();
          }
          if (isChipped) ctx.globalAlpha = 0.72;
          ctx.translate(Math.round(sw.x), Math.round(sw.y));
          ctx.rotate(sw.rot);
          ctx.drawImage(bSpr, -Math.floor(bSpr.width / 2), -17);
          if (sw.hitFlash > 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.fillRect(-3, -6, 6, 68);
          }
          if (isChipped) {
            ctx.fillStyle = '#07040e';
            ctx.fillRect(-3, 18, 4, 3);
            ctx.fillRect(-2, 34, 4, 3);
            ctx.fillRect(-3, 50, 4, 3);
            ctx.fillStyle = '#64748b';
            ctx.fillRect(1, 19, 2, 2);
            ctx.fillRect(2, 35, 2, 2);
          }
          ctx.restore();

          if (tNow >= sw.landT && tNow < sw.recallStart) {
            const sx = Math.round(sw.startX);
            ctx.fillStyle = '#07040e';
            ctx.fillRect(sx - 6, gy - 1, 12, 2);
            if (!isChipped) {
              const pulse = 0.45 + 0.45 * Math.sin(tNow * 0.25 + sw.armIdx);
              ctx.save();
              ctx.globalAlpha = pulse;
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.ellipse(sx, gy - 2, 13, 4, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
              if (sw.hp < sw.maxHp) {
                const bw = 20;
                const fill = Math.max(1, Math.round((sw.hp / sw.maxHp) * bw));
                ctx.fillStyle = '#090512';
                ctx.fillRect(sx - 10, Math.round(sw.startY) - 18, bw, 4);
                ctx.fillStyle = '#fbbf24';
                ctx.fillRect(sx - 9, Math.round(sw.startY) - 17, Math.max(1, fill - 2), 2);
              }
            }
          }
        }
      }
    } else {
      // --------------------- P2 本体描画（100%ドット絵統一・月光逆光漆黒武神） ---------------------
      const s2 = p2Spr!;

      // 残像：単一プリベイク漆黒影スプライトで1ドローコール描画
      for (const ai of this.afterimages) {
        const gSpr = ai.pose === 'crouch' ? s2.afterCrouch : ai.pose === 'leap' ? s2.afterLeap : s2.afterStand;
        ctx.save();
        ctx.globalAlpha = ai.alpha * 0.36;
        ctx.translate(Math.round(ai.x), Math.round(ai.y));
        ctx.scale(ai.facing, 1);
        ctx.drawImage(gSpr, -55, -124);
        ctx.restore();
      }

      if (this.armedWaveTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.armedWaveTimer / 8) * 0.92;
        ctx.translate(bx - this.facing * 14, Math.round(this.y) - 82);
        ctx.scale(this.facing, 1);
        ctx.rotate(this.armedAngle);
        ctx.drawImage(sp.giantArm, -23, -16);
        ctx.restore();
      }

      if (this.p2Hidden) {
        // 神速居合・出現先の紅蓮紫電クロス照準（パリィ読み用）
        const tNow = this.stateTimer ?? 0;
        const p = clamp(tNow / 4.5, 0, 1);
        const ax = Math.round(this.p2BlinkTargetX);
        const ay = Math.round(this.y) - 42;
        const r = Math.round(32 * (1 - p) + 8);
        ctx.save();
        ctx.globalAlpha = 0.45 + p * 0.55;
        ctx.strokeStyle = '#ff2266';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ax, ay, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffe055';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax - r - 8, ay);
        ctx.lineTo(ax + r + 8, ay);
        ctx.moveTo(ax, ay - r * 0.65);
        ctx.lineTo(ax, ay + r * 0.65);
        ctx.stroke();
        ctx.restore();
      } else {
        this.drawP2Sovereign(
          ctx,
          bx,
          Math.round(this.y),
          this.facing,
          this.p2Pose,
          this.katanaPose,
          this.foldOpened,
          this.lowerPose,
          this.hitFlash > 0,
          1.0
        );

        if (gameState === 'BATTLE' && this.state === 'WINDUP') {
          const tNow = this.stateTimer ?? 0;
          const isIaDelayed = this.currentPattern === 'P2_SHINSOKU_IAI' && this.p2IaEnragedDelay;
          const iaTeleStart = 18 + this.p2IaHoldDur;
          const prog = isIaDelayed
            ? clamp((tNow - iaTeleStart) / 16, 0, 1)
            : Math.min(1, tNow / Math.max(1, this.windupTargetDur));
          const isIa = this.currentPattern === 'P2_SHINSOKU_IAI';
          const tx = isIa ? this.p2BlinkTargetX : this.x + this.facing * 24;
          const ty = this.y - 86;
          if (!isIaDelayed || tNow >= iaTeleStart) {
            BossUtil.drawTelegraphRing(ctx, tx, ty, prog, this.currentTone);
            BossUtil.drawWindupCross(ctx, tx, ty, this.currentTone);
          }

          // 神速居合・剛拳破・後輪衝撃 溜め視認性強化
          if (this.currentPattern === 'P2_SHINSOKU_IAI') {
            ctx.save();
            if (isIaDelayed && tNow < iaTeleStart) {
              const pulse = 0.5 + 0.35 * Math.sin(tNow * 0.28);
              const rr1 = Math.round(28 + Math.sin(tNow * 0.18) * 6);
              ctx.globalAlpha = pulse;
              ctx.strokeStyle = '#d946ef';
              ctx.lineWidth = 2.0;
              ctx.beginPath();
              ctx.arc(bx, Math.round(this.y) - 42, rr1, 0, Math.PI * 2);
              ctx.stroke();
              ctx.strokeStyle = '#f97316';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.arc(bx, Math.round(this.y) - 42, Math.max(10, rr1 - 10), 0, Math.PI * 2);
              ctx.stroke();
            } else {
              const ax = Math.round(this.p2BlinkTargetX);
              const ay = Math.round(this.y) - 42;
              const rrDest = Math.round(10 + (1 - prog) * 32);
              ctx.globalAlpha = 0.45 + prog * 0.5;
              ctx.strokeStyle = '#ffe055';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.arc(ax, ay, rrDest, 0, Math.PI * 2);
              ctx.stroke();
              ctx.strokeStyle = '#ff2266';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(ax - rrDest - 6, ay);
              ctx.lineTo(ax + rrDest + 6, ay);
              ctx.moveTo(ax, ay - rrDest * 0.65);
              ctx.lineTo(ax, ay + rrDest * 0.65);
              ctx.stroke();

              const rr1 = Math.round(14 + (1 - prog) * 42);
              ctx.globalAlpha = 0.35 + prog * 0.45;
              ctx.strokeStyle = prog > 0.72 || isIaDelayed ? '#ffe055' : '#d946ef';
              ctx.lineWidth = 2.0;
              ctx.beginPath();
              ctx.arc(bx, ay, rr1, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          } else if (this.currentPattern === 'P2_HALO_SHOCK') {
            ctx.save();
            const pulse = 0.45 + 0.45 * Math.sin(tNow * 0.65);
            const rRing = Math.round(36 + prog * 119);
            ctx.globalAlpha = 0.35 + prog * 0.45;
            ctx.strokeStyle = '#ff2244';
            ctx.lineWidth = 2.2;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(bx, gy - 52, 155, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.globalAlpha = pulse;
            ctx.strokeStyle = '#ffe055';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(bx, gy - 52, rRing, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (this.currentPattern === 'P2_GOUKEN_BREAKER') {
            const fx = Math.round(bx - this.facing * 24);
            const fy = Math.round(this.y) - 52;
            const rr2 = Math.round(10 + (1 - prog) * 38);
            ctx.save();
            ctx.globalAlpha = 0.45 + prog * 0.5;
            ctx.strokeStyle = '#c044ff';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(fx, fy, rr2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#ff2266';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(fx, fy, Math.max(6, rr2 - 9), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (this.currentPattern === 'P2_KONGOU_SHATTER') {
            const dzW = this.p2Enraged ? 252 : 180;
            const dzH = this.p2Enraged ? 72 : 56;
            BossUtil.drawDangerZone(ctx, bx + this.facing * 12, gy, dzW, dzH, prog, 'RED');
            const fy = Math.round(this.y) - 78;
            const rr2 = Math.round(8 + (1 - prog) * 32);
            ctx.save();
            ctx.globalAlpha = 0.5 + prog * 0.45;
            ctx.strokeStyle = '#ff2244';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(bx, fy, rr2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 分離飛翔・捕縛ウデ5・6描画（世界座標）
      for (const ca of this.captureArms) {
        const ax = Math.round(ca.x);
        const ay = Math.round(ca.y);
        ctx.save();
        if (ca.state === 'FLYING' && ca.delay <= 0) {
          const pulse = 0.55 + 0.45 * Math.sin((this.breathPhase ?? 0) * 6);
          ctx.strokeStyle = '#ffe055';
          ctx.lineWidth = 2.2;
          ctx.globalAlpha = pulse;
          ctx.beginPath();
          ctx.arc(ax, ay, 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(ax - 1, ay - 6, 2, 12);
          ctx.fillRect(ax - 6, ay - 1, 12, 2);
          ctx.globalAlpha = 1;
        } else if (ca.state === 'LATCHED') {
          ctx.strokeStyle = '#cc44ff';
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(Math.round(this.bindAnchorX), Math.round(this.bindAnchorY - 14), 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.translate(ax, ay);
        ctx.rotate(ca.ang);
        ctx.drawImage(s2.upperArm, -30, -7);
        ctx.drawImage(s2.foreArm, -16, -7);
        ctx.drawImage(s2.clawHand, -2, -6);
        if (ca.state === 'FLYING' || ca.state === 'LATCHED') {
          ctx.fillStyle = ca.state === 'LATCHED' ? '#ff3388' : '#ffe055';
          ctx.fillRect(2, -2, 4, 4);
        }
        ctx.restore();
      }
    }

    // 檻崩壊で飛散したP1装甲・兜・角・大太刀の物理破片（世界座標）
    if (this.cageShards.length > 0) {
      for (const cs of this.cageShards) {
        const fade = cs.life > cs.maxLife - 24 ? Math.max(0, (cs.maxLife - cs.life) / 24) : 1;
        if (fade <= 0.02) continue;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(Math.round(cs.x), Math.round(cs.y));
        ctx.rotate(cs.rot);
        ctx.fillStyle = cs.edgeColor;
        ctx.fillRect(-Math.floor(cs.w / 2) - 1, -Math.floor(cs.h / 2) - 1, cs.w + 2, cs.h + 2);
        ctx.fillStyle = cs.color;
        ctx.fillRect(-Math.floor(cs.w / 2), -Math.floor(cs.h / 2), cs.w, cs.h);
        if (cs.kind === 'BLADE') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-Math.floor(cs.w / 2), -Math.floor(cs.h / 2), cs.w, 1);
        }
        ctx.restore();
      }
    }

    // 2. 紫半透明の巨大召喚日本刀（地面突き刺さり残留爆破含む）＆巨大三日月剣波描画
    for (const fs of this.floatingSwords) {
      const sx = Math.round(fs.x);
      const sy = Math.round(fs.y);
      ctx.save();
      if (fs.stuck) {
        const gx = Math.round(fs.groundX ?? sx);
        const prog = clamp((fs.stuckTimer ?? 0) / (fs.stuckMax ?? 50), 0, 1);
        BossUtil.drawDangerZone(ctx, gx, gy, 88, 72, prog, 'RED');

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, WW(), gy);
        ctx.clip();
        ctx.translate(sx, sy);
        ctx.rotate(fs.ang - Math.PI / 2);
        ctx.globalAlpha = 0.88;
        ctx.drawImage(sp.summonedBlade, -26, -105);
        if (prog > 0.4 && Math.sin(prog * Math.PI * 12) > 0) {
          ctx.globalAlpha = 0.45 + prog * 0.45;
          ctx.fillStyle = '#ff2244';
          ctx.fillRect(-5, -66, 10, 130);
        }
        ctx.restore();

        ctx.fillStyle = '#07040e';
        ctx.fillRect(gx - 8, gy - 2, 16, 3);
        ctx.restore();
        continue;
      }

      if (!fs.launched) {
        // 召喚魔法陣＋発射直前ロックオン閃光（ジャスガ視認用／紅蓮覚醒1本目は赤予兆）
        const rot = (this.breathPhase ?? 0) * 1.4 + sx * 0.05;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.strokeStyle = fs.isRed ? '#ff2244' : fs.delay <= 9 ? '#ffe055' : '#c084fc';
        ctx.lineWidth = fs.isRed || fs.delay <= 9 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(-18, -18, 36, 36);
        ctx.restore();
        if (fs.delay <= 10) {
          const p = 1 - Math.max(0, fs.delay) / 10;
          const rRing = Math.round(44 - p * 30);
          ctx.strokeStyle = fs.isRed ? '#ff2244' : '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(sx, sy, rRing, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // 飛翔中の重厚な紫気流残像（赤攻撃は紅蓮残像）
        ctx.save();
        ctx.globalAlpha = 0.58;
        ctx.strokeStyle = fs.reflected ? '#66ffff' : fs.isRed ? '#ff2244' : '#a855f7';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(sx - Math.cos(fs.ang) * 76, sy - Math.sin(fs.ang) * 76);
        ctx.lineTo(sx + Math.cos(fs.ang) * 12, sy + Math.sin(fs.ang) * 12);
        ctx.stroke();
        ctx.strokeStyle = fs.isRed && !fs.reflected ? '#ff99aa' : '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // 巨大召喚日本刀（52x210：紫半透明霊刀 / 弾き返し時シアン半透明）
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(fs.ang - Math.PI / 2);
      const bSpr = fs.reflected ? sp.summonedBladeCyan : sp.summonedBlade;
      // 淡い発光オーラ層
      ctx.globalAlpha = fs.isRed && !fs.reflected ? 0.42 : 0.24;
      ctx.fillStyle = fs.reflected ? '#66ffff' : fs.isRed ? '#ff2244' : '#a855f7';
      ctx.fillRect(-7, -72, 14, 156);
      // 紫半透明本体
      ctx.globalAlpha = 0.82;
      ctx.drawImage(bSpr, -26, -105);
      ctx.restore();

      // 飛翔中の切先ジャスガ閃光リング（赤攻撃はパリィ不可の赤×警告）
      if (fs.launched && !fs.reflected) {
        const tipX = Math.round(fs.x + Math.cos(fs.ang) * 76);
        const tipY = Math.round(fs.y + Math.sin(fs.ang) * 76);
        ctx.strokeStyle = fs.isRed ? '#ff2244' : '#ffe055';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 9, 0, Math.PI * 2);
        ctx.stroke();
        if (fs.isRed) {
          ctx.beginPath();
          ctx.moveTo(tipX - 5, tipY - 5);
          ctx.lineTo(tipX + 5, tipY + 5);
          ctx.moveTo(tipX + 5, tipY - 5);
          ctx.lineTo(tipX - 5, tipY + 5);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(tipX - 1, tipY - 5, 2, 10);
          ctx.fillRect(tipX - 5, tipY - 1, 10, 2);
        }
      }
      ctx.restore();
    }

    for (const w of this.waves) {
      const wx = Math.round(w.x);
      const wy = Math.round(w.y);
      const dir = w.vx >= 0 ? 1 : -1;
      const baseAngle = dir > 0 ? 0 : Math.PI;
      if (w.isCloneShot) {
        Effects.drawCrescentArc(ctx, wx - dir * 10, wy, baseAngle, 18, 1.9, 6, '#140522', '#a855f7', '#ffffff');
      } else {
        // 地面を削りながら迫る巨大三日月魔剣波（反射時は青白の逆向き三日月波）
        const rad = 26;
        const bodyCol = w.reflected ? '#38bdf8' : w.isFlameAura ? '#f97316' : '#e879f9';
        const outCol = w.reflected ? '#082f49' : w.isFlameAura ? '#7c2d12' : '#1b052b';
        Effects.drawCrescentArc(ctx, wx - dir * 16, wy, baseAngle, rad, 2.05, 11, outCol, bodyCol, '#ffffff');
        // 背後の砕け散る土煙・紫炎粒子（地面接地面付近）
        if (Math.abs(w.y - gy) < 48) {
          ctx.save();
          ctx.fillStyle = w.reflected ? '#bae6fd' : w.isFlameAura ? '#fde047' : '#ff3388';
          ctx.fillRect(wx - dir * 18, gy - 4, 6, 3);
          ctx.fillStyle = w.isFlameAura ? '#ea580c' : '#2e1065';
          ctx.fillRect(wx - dir * 24, gy - 3, 5, 3);
          ctx.restore();
        }
      }
    }
  },

  drawP2Sovereign(
    ctx,
    px,
    py,
    facing,
    pose,
    katanaPose,
    foldOpened,
    lowerPose,
    flash,
    alpha,
    auraColor
  ) {
    const s2 = p2Spr!;
    const isMain = !auraColor;
    const rig = isMain
      ? {
          hipY: this.p2HipY,
          torsoTilt: this.p2TorsoTilt,
          headPitch: this.p2HeadPitch,
          hands: this.p2ArmHands,
          rots: this.p2WeaponRots,
          visible: this.p2WeaponVisible,
          weapons: this.p2ArmWeapons,
          auraFists: this.p2AuraFists,
          soriFlips: this.p2SoriFlips,
        }
      : this.computeP2Rig(pose, katanaPose, foldOpened, lowerPose, 0);

    const useScratch = flash || !!auraColor;
    const scratch = useScratch ? getP2Scratch() : null;
    const rCtx = scratch ? scratch.ctx : ctx;
    if (scratch) {
      scratch.ctx.clearRect(0, 0, scratch.canvas.width, scratch.canvas.height);
    }

    const hipY = rig.hipY;
    const tiltSin = Math.sin(rig.torsoTilt);
    const tiltCos = Math.cos(rig.torsoTilt);
    const toTorso = (lx: number, ly: number) => ({
      x: lx * tiltCos - ly * tiltSin,
      y: hipY + lx * tiltSin + ly * tiltCos,
    });

    const backShoulders = [toTorso(-10.5, -19), toTorso(-25, -36), toTorso(-8.5, -18.5)];
    const frontShoulders = [toTorso(10.5, -19), toTorso(17, -36), toTorso(8.5, -18.5)];

    const drawP2KatanaSpr = (
      hx: number,
      hy: number,
      rot: number,
      weaponType: 'great' | 'long' | 'wakizashi',
      soriFlip: number
    ) => {
      const kSpr = weaponType === 'great' ? s2.katanaGreat : weaponType === 'long' ? s2.katanaLong : s2.katanaShort;
      const bLen = weaponType === 'great' ? 48 : weaponType === 'long' ? 40 : 30;
      const gripX = weaponType === 'great' ? 10 : weaponType === 'long' ? 8 : 7;
      const pivotY = Math.floor(kSpr.height * 0.42);
      const hasEnrageFlame = isMain && this.p2Enraged;
      const tick = (this.breathPhase ?? 0) * 5.4 + (weaponType === 'great' ? 0 : 1.7);
      rCtx.save();
      rCtx.translate(Math.round(hx), Math.round(hy));
      rCtx.rotate(rot);
      rCtx.scale(1, soriFlip);
      if (hasEnrageFlame) {
        for (let k = 0; k < 6; k++) {
          const frac = k / 5;
          const bxOff = 5 + Math.round(frac * (bLen - 6));
          const cy = Math.round(Math.pow(frac, 1.55) * (bLen * 0.14));
          const sway = Math.round(Math.sin(tick + k * 1.4) * 2.5);
          const halfH = Math.max(3, Math.round(7 - k * 0.45));
          const lenSeg = Math.max(6, Math.round(13 - k * 0.8));
          rCtx.fillStyle = 'rgba(220, 38, 38, 0.78)';
          rCtx.fillRect(bxOff - 2, cy - halfH + sway, lenSeg, halfH * 2);
          rCtx.fillStyle = 'rgba(249, 115, 22, 0.92)';
          rCtx.fillRect(bxOff, cy - halfH + 2 + sway, Math.max(4, lenSeg - 3), Math.max(4, halfH * 2 - 4));
          rCtx.fillStyle = '#fef08a';
          rCtx.fillRect(bxOff + 2, cy - Math.max(1, halfH - 4) + sway, Math.max(3, lenSeg - 6), Math.max(2, (halfH - 4) * 2));
        }
      }
      rCtx.drawImage(kSpr, -gripX, -pivotY);
      if (hasEnrageFlame) {
        for (let k = 0; k < 4; k++) {
          const frac = (k + 0.5) / 4;
          const bxOff = 8 + Math.round(frac * (bLen - 10));
          const cy = Math.round(Math.pow(frac, 1.55) * (bLen * 0.14));
          const lick = Math.round(Math.sin(tick * 1.35 + k * 1.8) * 2.5);
          rCtx.fillStyle = 'rgba(251, 146, 60, 0.78)';
          rCtx.fillRect(bxOff, cy - 3 + lick, 8, 6);
          rCtx.fillStyle = 'rgba(254, 240, 138, 0.92)';
          rCtx.fillRect(bxOff + 1, cy - 1 + lick, 5, 3);
        }
      }
      rCtx.restore();
    };

    const drawP2Arm = (
      idx: number,
      sx: number,
      sy: number,
      hx: number,
      hy: number,
      wRot: number,
      showBlade: boolean,
      weaponType: 'great' | 'long' | 'wakizashi',
      hasFistGlow: boolean
    ) => {
      const isLeftSide = idx >= 3;
      const isSorceryArm = idx === 1 || idx === 4;
      const isFistArm = idx === 2 || idx === 5;
      const l1 = isSorceryArm ? 20 : P2_ARM_L1;
      const l2 = isSorceryArm ? 21 : P2_ARM_L2;
      const minD = 9;
      let bendDir = 1;
      if (isSorceryArm) {
        // ウデ5・6（妖術浮遊腕）：頭の斜め上（10時・2時方向）から光輪外周へ向かい逆ハの字に曲がる
        bendDir = idx === 1 ? 1 : -1;
      } else if (isFistArm) {
        // ウデ3・4（拳腕）：通常時は外側へ張り出し、前方突き出し・頭上振り上げ時は解剖学的に自然な肘向きへ切替
        if (hx > sx + 14 && hy > sy - 10) bendDir = 1;
        else if (hy < sy - 10) bendDir = idx === 2 ? 1 : -1;
        else bendDir = idx === 5 ? 1 : -1;
      } else {
        // ウデ1・2（刀持ち主腕）：上段振り上げ・後ろ引き時は自然な肩〜肘の抜け角度に切替
        if (hy <= sy - 6) bendDir = isLeftSide ? -1 : 1;
        else if (hx < sx - 8) bendDir = 1;
        else bendDir = 1;
      }
      const { ex, ey } = solveArmIK(sx, sy, hx, hy, l1, l2, bendDir, minD);

      const len1 = Math.hypot(ex - sx, ey - sy);
      const ang1 = Math.atan2(ey - sy, ex - sx);
      const len2 = Math.hypot(hx - ex, hy - ey);
      const ang2 = Math.atan2(hy - ey, hx - ex);

      const midX = (sx + hx) * 0.5;
      const midY = (sy + hy) * 0.5;
      const outDot1 = (ex - midX) * Math.sin(ang1) + (ey - midY) * -Math.cos(ang1);
      const outDot2 = (ex - midX) * Math.sin(ang2) + (ey - midY) * -Math.cos(ang2);
      const flip1 = outDot1 < 0 ? -1 : 1;
      const flip2 = outDot2 < 0 ? -1 : 1;
      const widthScale = isSorceryArm ? 0.72 : 1.0;

      // 浮遊腕（ウデ5・6）の付け根に空中切断面の暗輪キャップを描画
      if (isSorceryArm) {
        rCtx.save();
        rCtx.translate(Math.round(sx), Math.round(sy));
        rCtx.rotate(ang1);
        rCtx.fillStyle = '#020205';
        rCtx.fillRect(-2, -4, 3, 8);
        rCtx.fillStyle = '#4a5074';
        rCtx.fillRect(-1, -3, 2, 6);
        rCtx.fillStyle = '#181628';
        rCtx.fillRect(-1, -2, 1, 4);
        rCtx.restore();
      }

      rCtx.save();
      if (isSorceryArm) rCtx.globalAlpha *= 0.92;
      rCtx.translate(sx, sy);
      rCtx.rotate(ang1);
      rCtx.scale(Math.max(0.55, len1 / 16), flip1 * widthScale);
      rCtx.drawImage(s2.upperArm, -3, -7);
      rCtx.restore();

      rCtx.save();
      if (isSorceryArm) rCtx.globalAlpha *= 0.92;
      rCtx.translate(ex, ey);
      rCtx.rotate(ang2);
      rCtx.scale(Math.max(0.55, len2 / 16), flip2 * widthScale);
      rCtx.drawImage(s2.foreArm, -3, -7);
      rCtx.restore();

      if (showBlade) {
        drawP2KatanaSpr(hx, hy, wRot, weaponType, rig.soriFlips?.[idx] ?? 1);
      }

      if (hasFistGlow && isMain) {
        const pulse = 0.65 + 0.35 * Math.sin((this.breathPhase ?? 0) * 4.5 + idx);
        rCtx.save();
        rCtx.globalAlpha *= pulse;
        if (isSorceryArm) {
          rCtx.fillStyle = '#d946ef';
          rCtx.fillRect(Math.round(hx) - 5, Math.round(hy) - 5, 10, 10);
          rCtx.fillStyle = '#ff3388';
          rCtx.fillRect(Math.round(hx) - 3, Math.round(hy) - 3, 6, 6);
          rCtx.fillStyle = '#ffe6f4';
          rCtx.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2);
        } else {
          rCtx.fillStyle = '#ff1e38';
          rCtx.fillRect(Math.round(hx) - 6, Math.round(hy) - 6, 12, 12);
          rCtx.fillStyle = '#ffd6dc';
          rCtx.fillRect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4);
        }
        rCtx.restore();
      }

      if (isSorceryArm) {
        rCtx.save();
        rCtx.translate(Math.round(hx), Math.round(hy));
        rCtx.rotate(ang2);
        rCtx.scale(1, flip2);
        rCtx.drawImage(s2.sorceryHand, -3, -7);
        rCtx.restore();
      } else if (isFistArm) {
        rCtx.save();
        rCtx.translate(Math.round(hx), Math.round(hy));
        rCtx.rotate(ang2);
        rCtx.scale(1, flip2);
        rCtx.drawImage(s2.heavyFistHand, -5, -6);
        rCtx.restore();
      } else if (!showBlade) {
        rCtx.save();
        rCtx.translate(Math.round(hx), Math.round(hy));
        rCtx.rotate(ang2);
        rCtx.scale(1, flip2);
        rCtx.drawImage(s2.clawHand, -3, -6);
        rCtx.restore();
      } else {
        rCtx.drawImage(s2.fistHand, Math.round(hx) - 5, Math.round(hy) - 5);
      }
    };

    // 長尺の漆黒首マフラー（プレイヤーと同等の対体高比で後方へなびく）
    const drawLongScarf = (nodes: Array<{ x: number; y: number }>) => {
      if (!nodes || nodes.length < 2) return;
      const n = nodes.length;
      for (let i = 0; i < n - 1; i++) {
        const p0 = nodes[i];
        const p1 = nodes[i + 1];
        const segLen = Math.max(1, Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y)));
        for (let s = 0; s <= segLen; s++) {
          const st = s / segLen;
          const gt = (i + st) / (n - 1);
          const rx = Math.round(lerp(p0.x, p1.x, st));
          const ry = Math.round(lerp(p0.y, p1.y, st));
          // 首元(hw=2)から中腹(hw=4〜5)へ膨らみ、先端へ細く絞る
          const hw = Math.max(1, Math.round(2.0 + Math.sin(Math.pow(gt, 0.85) * Math.PI) * 2.8 - (gt > 0.82 ? (gt - 0.82) * 8 : 0)));
          rCtx.fillStyle = '#020205';
          rCtx.fillRect(rx - 1, ry - hw - 1, 3, hw * 2 + 2);
          rCtx.fillStyle = '#0f0e1a';
          rCtx.fillRect(rx, ry - hw, 2, hw * 2);
          rCtx.fillStyle = '#4a5074';
          rCtx.fillRect(rx, ry - hw, 2, 1);
        }
      }
      const tail = nodes[n - 1];
      const prevT = nodes[n - 2];
      const ang = Math.atan2(tail.y - prevT.y, tail.x - prevT.x);
      for (const fork of [-0.22, 0.24]) {
        const fa = ang + fork;
        for (let k = 1; k <= 5; k++) {
          const fx = Math.round(tail.x + Math.cos(fa) * k);
          const fy = Math.round(tail.y + Math.sin(fa) * k);
          rCtx.fillStyle = k > 3 ? '#4a5074' : '#0f0e1a';
          rCtx.fillRect(fx, fy, 1, 1);
        }
      }
    };

    // 細身のピクセルスナップ千切れ黒帯（腕や胸を隠さないすっきりした流線）
    const drawPixelRibbon = (nodes: Array<{ x: number; y: number }>) => {
      if (!nodes || nodes.length < 2) return;
      const n = nodes.length;
      for (let i = 0; i < n - 1; i++) {
        const p0 = nodes[i];
        const p1 = nodes[i + 1];
        const segLen = Math.max(1, Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y)));
        for (let s = 0; s <= segLen; s++) {
          const st = s / segLen;
          const gt = (i + st) / (n - 1);
          const rx = Math.round(lerp(p0.x, p1.x, st));
          const ry = Math.round(lerp(p0.y, p1.y, st));
          const hw = gt < 0.55 ? 2 : 1;
          rCtx.fillStyle = '#020205';
          rCtx.fillRect(rx - hw - 1, ry - 1, hw * 2 + 2, 3);
          rCtx.fillStyle = '#11101b';
          rCtx.fillRect(rx - hw, ry, hw * 2, 1);
          rCtx.fillStyle = '#52587a';
          rCtx.fillRect(rx - hw, ry - 1, hw * 2, 1);
        }
      }
      const tail = nodes[n - 1];
      const prevT = nodes[n - 2];
      const ang = Math.atan2(tail.y - prevT.y, tail.x - prevT.x);
      for (const fork of [-0.26, 0.32]) {
        const fa = ang + fork;
        for (let k = 1; k <= 4; k++) {
          const fx = Math.round(tail.x + Math.cos(fa) * k);
          const fy = Math.round(tail.y + Math.sin(fa) * k);
          rCtx.fillStyle = k > 2 ? '#52587a' : '#11101b';
          rCtx.fillRect(fx, fy, 1, 1);
        }
      }
    };

    // 地面の漆黒シャドウ（本体のみ）
    if (isMain) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(px), Math.round(py));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.fillRect(-30, -2, 60, 4);
      ctx.restore();
    }

    rCtx.save();
    if (scratch) {
      rCtx.translate(130, 176);
    } else {
      rCtx.globalAlpha = alpha;
      rCtx.translate(Math.round(px), Math.round(py));
      rCtx.scale(facing, 1);
    }

    // 1. 背後の淡い月光霧オーラ（背中側へ微調整）
    const mistCenter = toTorso(-4, -20);
    if (!flash && !auraColor) {
      rCtx.drawImage(s2.auraMist, Math.round(mistCenter.x) - 68, Math.round(mistCenter.y) - 82);
    }

    // 2. 頭〜肩の背中寄り中心に配置した豪華16条光芒・宝珠付き大光背
    const haloCenter = toTorso(-5, -39);
    const isHaloShockGlow =
      isMain &&
      this.currentPattern === 'P2_HALO_SHOCK' &&
      (this.state === 'WINDUP' || (this.state === 'ATTACK' && (this.stateTimer ?? 0) < 12));
    rCtx.save();
    rCtx.translate(Math.round(haloCenter.x), Math.round(haloCenter.y));
    if (isHaloShockGlow) {
      const flare = 0.55 + 0.45 * Math.sin((this.breathPhase ?? 0) * 14);
      rCtx.save();
      rCtx.globalAlpha = flare * 0.85;
      rCtx.strokeStyle = '#ffe055';
      rCtx.lineWidth = 4;
      rCtx.beginPath();
      rCtx.arc(0, 0, 50, 0, Math.PI * 2);
      rCtx.stroke();
      rCtx.strokeStyle = '#ff2244';
      rCtx.lineWidth = 2.5;
      rCtx.beginPath();
      rCtx.arc(0, 0, 58, 0, Math.PI * 2);
      rCtx.stroke();
      rCtx.restore();
    }
    rCtx.rotate(this.haloAngle * 0.22);
    if (isMain && this.state === 'PHASE_CHANGE') {
      rCtx.globalAlpha *= clamp(this.haloAlpha ?? 1, 0, 1);
      const hs = this.haloScale ?? 1;
      if (Math.abs(hs - 1) > 0.01) rCtx.scale(hs, hs);
    }
    if (auraColor) rCtx.globalAlpha *= 0.55;
    rCtx.drawImage(s2.halo, -66, -66);
    rCtx.restore();

    // 3. 背後の長尺黒マフラー＆腰の千切れ黒帯2本
    if (isMain) {
      drawLongScarf(this.p2Scarf);
      if (this.p2Ribbons.length >= 2) {
        drawPixelRibbon(this.p2Ribbons[0]);
        drawPixelRibbon(this.p2Ribbons[1]);
      }
    }

    const arm1Detached = isMain && this.captureArms.some((ca) => ca.armIdx === 1);
    const arm4Detached = isMain && this.captureArms.some((ca) => ca.armIdx === 4);

    // 4. 奥側(+x)の妖術上げ腕(1) → 拳腕(2) → 主刀腕(0) ※肩甲冑なし
    if (!arm1Detached) {
      drawP2Arm(
        1,
        frontShoulders[1].x,
        frontShoulders[1].y,
        rig.hands[1].x,
        rig.hands[1].y,
        rig.rots[1],
        rig.visible[1],
        rig.weapons[1],
        rig.auraFists[1]
      );
    }

    drawP2Arm(
      2,
      frontShoulders[2].x,
      frontShoulders[2].y,
      rig.hands[2].x,
      rig.hands[2].y,
      rig.rots[2],
      rig.visible[2],
      rig.weapons[2],
      rig.auraFists[2]
    );

    drawP2Arm(
      0,
      frontShoulders[0].x,
      frontShoulders[0].y,
      rig.hands[0].x,
      rig.hands[0].y,
      rig.rots[0],
      rig.visible[0],
      rig.weapons[0],
      rig.auraFists[0]
    );

    // 5. 3/4踏み込み構えの多段草摺・破れ黒袴＋重装具足（歩行時は専用脚アニメ）
    const isP2Walking =
      isMain &&
      (this.state === 'MOVE' ||
        (this.state === 'ATTACK' && this.currentPattern === 'P2_SHURA_EXECUTION' && this.shuraExecPhase === 'APPROACH'));
    let legSpr =
      pose === 'crouch' ? s2.legsCrouch : pose === 'leap' ? s2.legsLeap : pose === 'kneel' ? s2.legsKneel : s2.legsStand;
    if (isP2Walking) {
      const stride = Math.sin(this.walkCycle ?? 0);
      legSpr = stride > 0.25 ? s2.legsWalkA : stride < -0.25 ? s2.legsWalkB : s2.legsStand;
    }
    rCtx.drawImage(legSpr, -Math.floor(legSpr.width / 2), Math.round(hipY - 4));

    // 6. 3/4逆三角形胴鎧＋首巻き黒マフラー＋小頭身鬼兜
    rCtx.save();
    rCtx.translate(0, Math.round(hipY));
    rCtx.rotate(rig.torsoTilt);
    rCtx.drawImage(s2.torso, -22, -28);

    // 首元の黒マフラー巻き布
    rCtx.fillStyle = '#020205';
    rCtx.fillRect(-7, -27, 15, 6);
    rCtx.fillStyle = '#11101d';
    rCtx.fillRect(-6, -26, 13, 4);
    rCtx.fillStyle = '#4a5074';
    rCtx.fillRect(-5, -26, 11, 1);

    rCtx.save();
    rCtx.translate(1, -24);
    rCtx.rotate(rig.headPitch);
    rCtx.drawImage(s2.head, -26, -39);

    if (isMain && (this.state === 'WINDUP' || (this.state === 'PHASE_CHANGE' && (this.stateTimer ?? 0) >= 224 && (this.stateTimer ?? 0) <= 272))) {
      const eyeCol =
        this.state === 'PHASE_CHANGE'
          ? '#ff3388'
          : this.currentTone === 'RED'
            ? '#ff2244'
            : this.currentTone === 'PURPLE'
              ? '#d946ef'
              : '#ffe055';
      rCtx.fillStyle = eyeCol;
      rCtx.fillRect(-1, -9, 3, 2);
      rCtx.fillRect(3, -9, 2, 2);
      rCtx.fillStyle = '#ffffff';
      rCtx.fillRect(1, -9, 1, 1);
      rCtx.fillRect(4, -9, 1, 1);

      if (this.state === 'PHASE_CHANGE') {
        const pt = this.stateTimer ?? 0;
        const gProg = 1 - Math.abs(pt - 236) / 28;
        if (gProg > 0) {
          const gLen = Math.max(2, Math.round(16 * gProg));
          rCtx.fillStyle = '#ff3388';
          rCtx.fillRect(2 - gLen, -9, gLen * 2, 1);
          rCtx.fillStyle = '#ffe055';
          rCtx.fillRect(2 - Math.round(gLen * 0.55), -9, Math.round(gLen * 1.1), 1);
          rCtx.fillStyle = '#ffffff';
          rCtx.fillRect(2, -9 - Math.round(gLen * 0.45), 1, Math.round(gLen * 0.9));
        }
      }
    }
    rCtx.restore();
    rCtx.restore();

    // 7. 手前側(-x)の妖術上げ腕(4) → 拳腕(5) → 主刀腕(3) ※肩甲冑なし
    if (!arm4Detached) {
      drawP2Arm(
        4,
        backShoulders[1].x,
        backShoulders[1].y,
        rig.hands[4].x,
        rig.hands[4].y,
        rig.rots[4],
        rig.visible[4],
        rig.weapons[4],
        rig.auraFists[4]
      );
    }

    drawP2Arm(
      5,
      backShoulders[2].x,
      backShoulders[2].y,
      rig.hands[5].x,
      rig.hands[5].y,
      rig.rots[5],
      rig.visible[5],
      rig.weapons[5],
      rig.auraFists[5]
    );

    drawP2Arm(
      3,
      backShoulders[0].x,
      backShoulders[0].y,
      rig.hands[3].x,
      rig.hands[3].y,
      rig.rots[3],
      rig.visible[3],
      rig.weapons[3],
      rig.auraFists[3]
    );

    rCtx.restore();

    // 単一スクラッチで白フラッシュ／幻影紫ティントを高速合成
    if (scratch) {
      scratch.ctx.save();
      scratch.ctx.globalCompositeOperation = 'source-atop';
      if (flash) {
        scratch.ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        scratch.ctx.fillRect(0, 0, scratch.canvas.width, scratch.canvas.height);
      } else if (auraColor) {
        scratch.ctx.fillStyle = 'rgba(147, 51, 234, 0.45)';
        scratch.ctx.fillRect(0, 0, scratch.canvas.width, scratch.canvas.height);
      }
      scratch.ctx.restore();

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(px), Math.round(py));
      ctx.scale(facing, 1);
      ctx.drawImage(scratch.canvas, -130, -176);
      ctx.restore();
    }
  },
};
