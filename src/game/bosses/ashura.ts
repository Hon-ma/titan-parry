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
  halo: HTMLCanvasElement;
  giantArm: HTMLCanvasElement;
}

interface P2Sprites {
  stand: HTMLCanvasElement;
  crouch: HTMLCanvasElement;
  leap: HTMLCanvasElement;
  kneel: HTMLCanvasElement;
  katana: HTMLCanvasElement;
  katanaArm: HTMLCanvasElement;
  foldedArms: HTMLCanvasElement;
  openedArms: HTMLCanvasElement;
  restArms: HTMLCanvasElement;
  punchWindArm: HTMLCanvasElement;
  punchThrustArm: HTMLCanvasElement;
  grabArms: HTMLCanvasElement;
  sealArm: HTMLCanvasElement;
}

let p1Spr: P1Sprites | null = null;
let p2Spr: P2Sprites | null = null;

function solveArmIK(
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  l1 = ARM_L1,
  l2 = ARM_L2,
  bendDir = 1
): { ex: number; ey: number } {
  const dx = hx - sx;
  const dy = hy - sy;
  const d = clamp(Math.hypot(dx, dy), 12, l1 + l2 - 0.5);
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
    halo,
    giantArm,
  };

  // =========================================================================
  // PHASE 2: 八頭身・黒き武神「真・修羅アスラ」（既存の裸fillRectを精密ドット腕へ置換）
  // =========================================================================
  const p2Shades = [
    [6, 4, 11],
    [13, 8, 22],
    [25, 16, 42],
    [46, 29, 74],
  ];
  const p2EyeGlow = [255, 55, 130];
  const p2EyeBright = [255, 220, 242];
  const p2Trim = [
    [36, 18, 58],
    [66, 34, 102],
    [110, 58, 166],
    [176, 116, 232],
  ];

  const buildP2Pose = (pose: 'stand' | 'crouch' | 'leap' | 'kneel'): HTMLCanvasElement =>
    PixelArt.buildPart(
      36,
      50,
      (x, y, w) => {
        const cx = x - w / 2;
        if (pose === 'kneel') {
          const headY = 20;
          if (y >= headY - 3 && y <= headY + 3 && Math.abs(cx - 2) <= 2.8) {
            if (y === headY && Math.abs(cx - 3.5) <= 1.1) return { type: 'GLOW', bright: true };
            return { shade: 0.78 };
          }
          if (y > headY + 3 && y <= 38 && Math.abs(cx - 1) <= 5.8) {
            return { shade: 0.68 - Math.abs(cx) / 12 };
          }
          if (y > 36 && y <= 48 && Math.abs(cx) <= 8.5) return { shade: 0.52 };
          return null;
        }

        const lean = pose === 'crouch' ? (y < 26 ? 3.5 : 1.5) : pose === 'leap' ? (y < 22 ? 2.5 : -1) : 0;
        const dropY = pose === 'crouch' ? 7 : pose === 'leap' ? 2 : 0;
        const ly = y - dropY;
        const lx = cx - lean;

        if (ly >= 2 && ly <= 7) {
          const hw = ly <= 3 ? 2.4 : ly <= 6 ? 2.9 : 2.1;
          if (Math.abs(lx) <= hw) {
            if (ly === 5 && lx >= 0.4 && lx <= 2.3) return { type: 'GLOW', bright: lx > 1.2 };
            return { shade: 0.75 - Math.abs(lx) / 6 };
          }
        }
        if (ly >= 8 && ly <= 9 && Math.abs(lx) <= 1.7) return { shade: 0.58 };
        if (ly >= 10 && ly <= 23) {
          const torsoHW = ly <= 13 ? 5.8 : ly <= 18 ? 4.6 : 3.5;
          if (Math.abs(lx) <= torsoHW) {
            if (ly >= 21 && ly <= 23) return { type: 'GOLD', shade: 0.82 };
            return { shade: 0.75 - Math.abs(lx) / 10 - (ly - 10) / 36 };
          }
        }
        if (ly >= 24 && ly <= 47) {
          const stride = pose === 'crouch' ? 3.8 : pose === 'leap' ? 2.2 : 2.5;
          const legGap = ly > 28 ? (ly - 28) * 0.14 : 0;
          const leftLeg = Math.abs(lx + (stride * 0.65 + legGap)) <= (ly > 40 ? 2.1 : 2.8);
          const rightLeg = Math.abs(lx - (stride * 0.65 + legGap)) <= (ly > 40 ? 2.1 : 2.8);
          if (ly <= 29 && Math.abs(lx) <= 4.5) return { shade: 0.65 };
          if (leftLeg || rightLeg) {
            if (ly >= 44) return { shade: 0.48 };
            return { shade: 0.66 - (ly - 24) / 42 };
          }
        }
        return null;
      },
      {
        shades: p2Shades,
        altShades: p2Trim,
        glowCol: p2EyeGlow,
        brightCol: p2EyeBright,
        outlineCol: [4, 2, 7],
        noNoise: true,
      }
    );

  const katana = PixelArt.buildPart(
    8,
    31,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 2 && y <= 7 && Math.abs(cx) <= 1.1) return { type: 'GOLD', shade: 0.82 };
      if (y === 8 && Math.abs(cx) <= 2.5) return { type: 'GOLD', shade: 0.96 };
      if (y >= 9 && y <= 29) {
        const curve = y > 16 ? (y - 16) * 0.08 : 0;
        if (Math.abs(cx - curve) <= (y > 26 ? 0.75 : 1.15)) {
          return cx - curve > 0.2 ? { type: 'GLOW', bright: y > 22 } : { shade: 0.8 };
        }
      }
      return null;
    },
    {
      shades: p2Shades,
      altShades: p2Trim,
      glowCol: [195, 130, 255],
      brightCol: [255, 240, 255],
      outlineCol: [4, 2, 7],
      noNoise: true,
    }
  );

  const p2ArmOpt = {
    shades: p2Shades,
    altShades: p2Trim,
    glowCol: [208, 92, 255],
    brightCol: [255, 224, 255],
    outlineCol: [4, 2, 7],
    noNoise: true,
  };

  const katanaArm = PixelArt.buildPart(
    7,
    13,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 2 && y <= 11 && Math.abs(cx) <= 1.6) {
        if (y >= 9) return { type: 'GOLD', shade: 0.84 };
        return { shade: 0.78 - Math.abs(cx) / 4 };
      }
      return null;
    },
    p2ArmOpt
  );

  const foldedArms = PixelArt.buildPart(
    14,
    8,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 2 && y <= 5 && Math.abs(cx) <= 5.2) {
        if (y === 2 || y === 5) return { type: 'GOLD', shade: 0.78 };
        return { shade: 0.72 - Math.abs(cx) / 14 };
      }
      return null;
    },
    p2ArmOpt
  );

  const openedArms = PixelArt.buildPart(
    30,
    8,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 2 && y <= 5 && Math.abs(cx) >= 3 && Math.abs(cx) <= 13) {
        if (Math.abs(cx) >= 11) return { type: 'GLOW', bright: false };
        return { shade: 0.76 - Math.abs(cx) / 28 };
      }
      return null;
    },
    p2ArmOpt
  );

  const restArms = PixelArt.buildPart(
    18,
    17,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 2 && y <= 14 && (Math.abs(cx + 6) <= 1.6 || Math.abs(cx - 6) <= 1.6)) {
        if (y >= 12) return { type: 'GOLD', shade: 0.78 };
        return { shade: 0.72 };
      }
      return null;
    },
    p2ArmOpt
  );

  const punchWindArm = PixelArt.buildPart(
    13,
    9,
    (x, y, w) => {
      const cx = x - w / 2;
      if (y >= 2 && y <= 6 && Math.abs(cx) <= 4.5) {
        if (cx <= -2.5) return { type: 'GLOW', bright: true };
        return { shade: 0.78 };
      }
      return null;
    },
    p2ArmOpt
  );

  const punchThrustArm = PixelArt.buildPart(
    24,
    9,
    (x, y, w) => {
      if (x >= 2 && x <= 21 && y >= 2 && y <= 6) {
        if (x >= 16) return { type: 'GLOW', bright: true };
        return { shade: 0.82 - (22 - x) / 45 };
      }
      return null;
    },
    p2ArmOpt
  );

  const grabArms = PixelArt.buildPart(
    22,
    12,
    (x, y) => {
      if (x >= 2 && x <= 19 && (Math.abs(y - 3) <= 1.4 || Math.abs(y - 8) <= 1.4)) {
        if (x >= 16) return { type: 'GLOW', bright: true };
        return { shade: 0.78 };
      }
      return null;
    },
    p2ArmOpt
  );

  const sealArm = PixelArt.buildPart(
    11,
    9,
    (x, y) => {
      if (x >= 2 && x <= 8 && y >= 2 && y <= 6) {
        if (x >= 6) return { type: 'GLOW', bright: true };
        return { shade: 0.78 };
      }
      return null;
    },
    p2ArmOpt
  );

  p2Spr = {
    stand: buildP2Pose('stand'),
    crouch: buildP2Pose('crouch'),
    leap: buildP2Pose('leap'),
    kneel: buildP2Pose('kneel'),
    katana,
    katanaArm,
    foldedArms,
    openedArms,
    restArms,
    punchWindArm,
    punchThrustArm,
    grabArms,
    sealArm,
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
  P1_WHIRLWIND_RESET: 'YELLOW',
  P1_BLADE_BARRAGE: 'YELLOW',
  P1_ASHURA_THUNDER: 'RED',
  P1_GRAVITY_PALM: 'RED',
  P1_FLOOR_SPEARS: 'RED',
  P1_CROSS_SEAL: 'RED',
  P1_ROAR_SHOCKWAVE: 'RED',
};

const P2_TONES: TelegraphToneMap = {
  P2_KENJUTSU_SLASH: 'YELLOW',
  P2_KENJUTSU_WAVE: 'YELLOW',
  P2_KENJUTSU_AIR: 'YELLOW',
  P2_FIST_STRAIGHT: 'PURPLE',
  P2_FIST_SLAM: 'PURPLE',
  P2_GENJUTSU: 'RED',
  P2_ZANREI: 'YELLOW',
  P2_ROKUKAI: 'RED',
  P2_SHINSOKU_FWD: 'YELLOW',
  P2_SHINSOKU_BACK: 'YELLOW',
  P2_KUZUSHI: 'PURPLE',
  P2_SHURA_OKURI: 'PURPLE',
  P2_ASHURA_ARMED: 'YELLOW',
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
}

interface FloatingSword {
  x: number;
  y: number;
  vx: number;
  vy: number;
  delay: number;
  launched: boolean;
  reflected: boolean;
  life: number;
  ang: number;
}

interface ThunderPillar {
  x: number;
  timer: number;
  hitDone: boolean;
}

interface FloorSpear {
  x: number;
  timer: number;
  hitCd: number;
}

interface CrossLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  timer: number;
  hitDone: boolean;
}

interface FissureWave {
  x: number;
  vx: number;
  life: number;
  hitCd: number;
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
}

interface P1Afterimage {
  x: number;
  facing: number;
  torsoTilt: number;
  bodyDropY: number;
  armHands: Array<{ x: number; y: number }>;
  weaponRots: number[];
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
  // P2 姿勢・連携・トリガー制御
  p2Pose: 'stand' | 'crouch' | 'leap' | 'kneel';
  katanaPose: 'IDLE' | 'SHEATHE' | 'SLASH_R' | 'SLASH_L' | 'OVERHEAD' | 'AIR' | 'PARRY';
  foldOpened: boolean;
  lowerPose: 'REST' | 'PUNCH_WIND' | 'PUNCH_THRUST' | 'GRAB' | 'SEAL';
  p2ChainQueue: string[];
  zanreiDelayMode: boolean;
  windupTargetDur: number;
  shuraOkuriCampTimer: number;
  shuraOkuriCd: number;
  kuzushiCd: number;
  playerCarelessSwingCount: number;
  prevPlayerAttacking: boolean;
  prevPlayerX: number;
  armedWaveTimer: number;
  armedAngle: number;
  waves: WaveProj[];
  floatingSwords: FloatingSword[];
  thunders: ThunderPillar[];
  floorSpears: FloorSpear[];
  crossLines: CrossLine[];
  fissures: FissureWave[];
  roarRings: Array<{ r: number; maxR: number; hitDone: boolean }>;
  clones: AshuraClone[];
  afterimages: AfterimageGhost[];
  chooseAttack(player: PlayerInterface): void;
  startPattern(pick: string, player: PlayerInterface): void;
  triggerKuzushi(player: PlayerInterface): void;
  onEnterAttack(pat: string, player: PlayerInterface): void;
  updateAttack(dt: number, t: number, player: PlayerInterface): void;
  updateSubEntities(dt: number, player: PlayerInterface): void;
  updatePoseAnimation(dt: number): void;
  updateScarf(dt: number): void;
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
    showBlade?: boolean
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
  desc: '修羅の霊峰に君臨する三面六臂の魔神。第1形態は11種の魔技で盤面を支配し、第2形態では漆黒の武神へと凝縮して途切れぬ連撃と達人の見切りで挑む！',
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

  p2Pose: 'stand',
  katanaPose: 'IDLE',
  foldOpened: false,
  lowerPose: 'REST',
  p2ChainQueue: [],
  zanreiDelayMode: false,
  windupTargetDur: 24,
  shuraOkuriCampTimer: 0,
  shuraOkuriCd: 0,
  kuzushiCd: 0,
  playerCarelessSwingCount: 0,
  prevPlayerAttacking: false,
  prevPlayerX: 220,
  armedWaveTimer: 0,
  armedAngle: -1.4,

  waves: [],
  floatingSwords: [],
  thunders: [],
  floorSpears: [],
  crossLines: [],
  fissures: [],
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
    this.y = GY();
    this.jumpY = 0;
    this.state = 'IDLE';
    this.stateTimer = 0;
  },
  getFocusX() {
    return this.x;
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

    this.p2Pose = 'stand';
    this.katanaPose = 'IDLE';
    this.foldOpened = false;
    this.lowerPose = 'REST';
    this.p2ChainQueue = [];
    this.zanreiDelayMode = false;
    this.windupTargetDur = 24;
    this.shuraOkuriCampTimer = 0;
    this.shuraOkuriCd = 0;
    this.kuzushiCd = 0;
    this.playerCarelessSwingCount = 0;
    this.prevPlayerAttacking = false;
    this.prevPlayerX = 220;
    this.armedWaveTimer = 0;
    this.armedAngle = -1.4;

    this.waves = [];
    this.floatingSwords = [];
    this.thunders = [];
    this.floorSpears = [];
    this.crossLines = [];
    this.fissures = [];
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
    if (this.phase === 2) return [{ x: this.x, y: this.y - 26, type: 'BOSS_HEAD' }];
    return [
      { x: this.x, y: GY() - this.jumpY - 165, type: 'BOSS_HEAD' },
      { x: this.x, y: GY() - this.jumpY - 105, type: 'BOSS_CORE' },
    ];
  },

  getHitTargets(): HitTarget[] {
    if (this.phase === 2) {
      const list: HitTarget[] = [{ id: 'SMALL', x: this.x, y: this.y - 24, r: 22, mult: 1.25, crit: true }];
      for (const cl of this.clones) {
        if (cl.hp > 0) {
          list.push({
            id: `CLONE_${cl.id}`,
            x: cl.x,
            y: cl.y - 24,
            r: 20,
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
    return [
      { id: 'HEAD', x: this.x, y: GY() - 165 + offY, r: 26, mult: 1.45, crit: true },
      { id: 'CORE', x: this.x, y: GY() - 105 + offY, r: 28, mult: 1.35, crit: true },
      { id: 'BODY', x: this.x, y: GY() - 45 + offY, r: 36, mult: 0.78, crit: false },
    ];
  },

  addPosture(amount) {
    if (this.state === 'DEAD' || this.state === 'STAGGER' || this.state === 'PHASE_CHANGE' || amount <= 0) return;
    this._maxPosture = this.phase === 2 ? 280 : 240;
    this._postureDelay = 240;
    this._posture = Math.min(this._maxPosture, (this._posture ?? 0) + amount);
    if (this._posture >= this._maxPosture) {
      this._posture = 0;
      this._fatalTaken = false;
      this.comboLeft = 0;
      this.p2ChainQueue = [];
      this.armedWaveTimer = 0;
      this.state = 'STAGGER';
      this.stateTimer = 0;
      this.vx = -this.facing * (this.phase === 2 ? 2.4 : 1.1);
      Sound.bossSlam();
      Effects.triggerHitStop(10, 7);
      Effects.addShockwave(this.x, this.y - (this.phase === 2 ? 26 : 100), '#ffe055', 130, 3);
      Effects.spawnFloatingText(
        this.x,
        this.y - (this.phase === 2 ? 56 : 145),
        'STANCE BROKEN!! 致命チャンス！',
        '#ffe055',
        26
      );
    }
  },

  updatePosture(dt) {
    this._maxPosture = this.phase === 2 ? 280 : 240;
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
    this.stateTimer = Math.max(this.stateTimer ?? 0, this.phase === 2 ? 78 : 96);
  },

  onHit(dmg, hitX, hitY, isCrit, label, targetRef, partId) {
    if (this.state === 'DEAD') return;

    if (partId && partId.startsWith('CLONE_') && targetRef && typeof targetRef === 'object') {
      const cl = targetRef as AshuraClone;
      cl.hp = Math.max(0, cl.hp - dmg);
      cl.hitFlash = 5;
      Sound.hit(isCrit);
      Effects.spawnParticles(hitX, hitY, '#d966ff', 10, 3.6, 2);
      Effects.spawnFloatingText(hitX, hitY - 8, cl.hp <= 0 ? '幻影消滅!' : `${dmg}`, '#e888ff', 18);
      if (cl.hp <= 0) {
        Effects.addShockwave(cl.x, cl.y - 24, '#c044ff', 38, 2);
      }
      return;
    }

    const isShinsokuDash =
      this.phase === 2 &&
      this.state === 'ATTACK' &&
      (this.currentPattern === 'P2_SHINSOKU_FWD' || this.currentPattern === 'P2_SHINSOKU_BACK');
    if (isShinsokuDash) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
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
      this.phase = 2;
      this.state = 'PHASE_CHANGE';
      this.stateTimer = 0;
      this.y = GY();
      this.jumpY = 0;
      this.vx = 0;
      this.vy = 0;
      this.comboLeft = 0;
      this.unblockableStreak = 0;
      this.p2ChainQueue = [];
      this.waves = [];
      this.floatingSwords = [];
      this.thunders = [];
      this.floorSpears = [];
      this.crossLines = [];
      this.fissures = [];
      this.roarRings = [];
      this.bladeRibbons = [[], [], [], [], [], []];
      this.p1Afterimages = [];
      this.armedWaveTimer = 0;
      this._posture = 0;
      this._maxPosture = 280;
      this._postureDelay = 240;

      Sound.bossRoar();
      Sound.ultimate(true);
      Effects.triggerHitStop(12, 8);
      Effects.triggerFlash(0.65, '#dd55ff');
      Effects.addShockwave(this.x, GY() - 90, '#ff3388', 240, 4);
      Effects.spawnParticles(this.x, GY() - 90, '#aa44ff', 44, 6.2, 2.5);
      Effects.spawnFloatingText(this.x, GY() - 125, 'PHASE 2: 黒き武神・修羅凝縮！', '#ff66bb', 30);
    }

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      this.clones = [];
      this.armedWaveTimer = 0;
      Effects.triggerSlowMo(50, 0.25);
      Effects.triggerFlash(0.7, '#ffffff');
      Effects.triggerHitStop(14, 8);
      Sound.ultimate(true);
      Effects.addShockwave(this.x, GY() - 28, '#ff66ff', 220, 4);
    }
  },

  onParried() {
    this.hitFlash = 5;
    let gain = 40;
    if (this.currentPattern === 'P1_SIX_ARM_FLURRY') gain = 36;
    else if (this.currentPattern === 'P1_HEAVEN_SLAM' || this.currentPattern === 'P1_WHIRLWIND_RESET') gain = 46;
    else if (this.currentPattern === 'P2_ZANREI') gain = 58;
    else if (this.currentPattern === 'P2_ROKUKAI') gain = 56;
    else if (this.currentPattern === 'P2_SHINSOKU_FWD') gain = 38;
    else if (this.currentPattern === 'P2_ASHURA_ARMED') {
      gain = 14;
      Effects.spawnFloatingText(this.x, this.y - 52, '小体幹 +14', '#c4b5fd', 16);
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
      let pool: string[] = [];
      if (inAir && Math.random() < 0.72) {
        pool = ['P1_ANTI_AIR_SWEEP', 'P1_BLADE_BARRAGE', 'P1_CROSS_SEAL'];
      } else if (dist < 130) {
        pool = [
          'P1_SIX_ARM_FLURRY',
          'P1_HEAVEN_SLAM',
          'P1_WHIRLWIND_RESET',
          'P1_FLOOR_SPEARS',
          'P1_ROAR_SHOCKWAVE',
          'P1_ASHURA_THUNDER',
        ];
      } else if (dist < 220) {
        pool = [
          'P1_HEAVEN_SLAM',
          'P1_GROUND_WAVE',
          'P1_BLADE_BARRAGE',
          'P1_ASHURA_THUNDER',
          'P1_FLOOR_SPEARS',
          'P1_CROSS_SEAL',
        ];
      } else {
        pool = [
          'P1_GROUND_WAVE',
          'P1_BLADE_BARRAGE',
          'P1_GRAVITY_PALM',
          'P1_ASHURA_THUNDER',
          'P1_CROSS_SEAL',
        ];
      }

      if (forceYellow) {
        pool = pool.filter((p) => P1_TONES[p] === 'YELLOW');
        if (pool.length === 0) pool = ['P1_SIX_ARM_FLURRY', 'P1_GROUND_WAVE', 'P1_BLADE_BARRAGE'];
      }
      pool = pool.filter((p) => p !== this.lastPattern);
      const pick = pool[Math.floor(Math.random() * pool.length)] || 'P1_SIX_ARM_FLURRY';
      this.startPattern(pick, player);
      return;
    }

    // --------------------- PHASE 2: 武の達人コンボAI ---------------------
    let pick = '';
    if (this.p2ChainQueue.length > 0) {
      pick = this.p2ChainQueue.shift()!;
      if (forceYellow && P2_TONES[pick] !== 'YELLOW') {
        pick = 'P2_KENJUTSU_SLASH';
      }
    } else {
      if (this.shuraOkuriCampTimer >= 120 && this.shuraOkuriCd <= 0 && !forceYellow) {
        pick = 'P2_SHURA_OKURI';
        this.shuraOkuriCampTimer = 0;
        this.shuraOkuriCd = 900;
      } else if (inAir) {
        pick = Math.random() < 0.72 ? 'P2_KENJUTSU_AIR' : 'P2_ASHURA_ARMED';
      } else if (dist <= 118) {
        if (!forceYellow && player.state === 'PARRY' && Math.random() < 0.42) {
          pick = 'P2_FIST_STRAIGHT';
        } else {
          let pool = ['P2_KENJUTSU_SLASH', 'P2_ROKUKAI', 'P2_ZANREI', 'P2_SHINSOKU_BACK', 'P2_ASHURA_ARMED'];
          if (!forceYellow && this.clones.length === 0 && Math.random() < 0.28) {
            pool.push('P2_GENJUTSU');
          }
          if (forceYellow) pool = pool.filter((p) => P2_TONES[p] === 'YELLOW');
          pool = pool.filter((p) => p !== this.lastPattern);
          pick = pool[Math.floor(Math.random() * pool.length)] || 'P2_KENJUTSU_SLASH';
        }
      } else {
        let pool = ['P2_SHINSOKU_FWD', 'P2_KENJUTSU_WAVE', 'P2_ASHURA_ARMED', 'P2_ZANREI'];
        if (!forceYellow && this.clones.length === 0 && Math.random() < 0.34) {
          pool.push('P2_GENJUTSU');
        }
        if (forceYellow) pool = pool.filter((p) => P2_TONES[p] === 'YELLOW');
        pool = pool.filter((p) => p !== this.lastPattern);
        pick = pool[Math.floor(Math.random() * pool.length)] || 'P2_SHINSOKU_FWD';
      }

      if (pick === 'P2_SHINSOKU_FWD') {
        const nextMoves = forceYellow
          ? ['P2_KENJUTSU_SLASH', 'P2_ZANREI']
          : ['P2_KENJUTSU_SLASH', 'P2_ROKUKAI', 'P2_ZANREI'];
        this.p2ChainQueue = [nextMoves[Math.floor(Math.random() * nextMoves.length)]];
      } else if (pick === 'P2_KENJUTSU_SLASH' && Math.random() < 0.72) {
        this.p2ChainQueue = [
          Math.random() < 0.5 ? 'P2_ROKUKAI' : Math.random() < 0.55 ? 'P2_ZANREI' : 'P2_ASHURA_ARMED',
        ];
      } else if (pick === 'P2_SHINSOKU_BACK') {
        this.p2ChainQueue = [Math.random() < 0.6 ? 'P2_KENJUTSU_WAVE' : 'P2_ASHURA_ARMED'];
      }
    }

    this.startPattern(pick, player);
  },

  startPattern(pick, player) {
    this.facing = player.x < this.x ? -1 : 1;
    this.hitPlayerThisAttack = false;
    this.currentPattern = pick;
    this.lastPattern = pick;
    this.state = 'WINDUP';
    this.stateTimer = 0;

    const tone = (this.phase === 1 ? P1_TONES[pick] : P2_TONES[pick]) ?? 'YELLOW';
    this.currentTone = tone;
    if (tone === 'YELLOW') this.unblockableStreak = 0;
    else this.unblockableStreak++;

    this.zanreiDelayMode = pick === 'P2_ZANREI' && Math.random() < 0.42;

    if (pick === 'P1_SIX_ARM_FLURRY') this.comboLeft = 4;
    else if (pick === 'P2_ROKUKAI') this.comboLeft = 6;
    else this.comboLeft = 1;

    const durMap: Record<string, number> = {
      P1_SIX_ARM_FLURRY: 24,
      P1_GROUND_WAVE: 26,
      P1_ANTI_AIR_SWEEP: 24,
      P1_HEAVEN_SLAM: 32,
      P1_WHIRLWIND_RESET: 26,
      P1_BLADE_BARRAGE: 24,
      P1_ASHURA_THUNDER: 22,
      P1_GRAVITY_PALM: 28,
      P1_FLOOR_SPEARS: 26,
      P1_CROSS_SEAL: 30,
      P1_ROAR_SHOCKWAVE: 28,
      P2_KENJUTSU_SLASH: 16,
      P2_KENJUTSU_WAVE: 20,
      P2_KENJUTSU_AIR: 16,
      P2_FIST_STRAIGHT: 24,
      P2_FIST_SLAM: 14,
      P2_GENJUTSU: 22,
      P2_ZANREI: this.zanreiDelayMode ? 50 : 34,
      P2_ROKUKAI: 16,
      P2_SHINSOKU_FWD: 12,
      P2_SHINSOKU_BACK: 10,
      P2_KUZUSHI: 6,
      P2_SHURA_OKURI: 38,
      P2_ASHURA_ARMED: 26,
    };
    this.windupTargetDur = durMap[pick] ?? 24;

    if (pick === 'P1_BLADE_BARRAGE') {
      this.floatingSwords = [];
      for (let i = 0; i < 5; i++) {
        const ang = -0.9 + i * 0.45;
        this.floatingSwords.push({
          x: this.x - this.facing * 26 + Math.cos(ang) * 32,
          y: GY() - 125 + Math.sin(ang) * 48,
          vx: 0,
          vy: 0,
          delay: 14 + i * 11,
          launched: false,
          reflected: false,
          life: 165,
          ang: 0,
        });
      }
    } else if (pick === 'P1_ASHURA_THUNDER') {
      this.thunders = [];
      const offsets = [0, -76, 76, -152, 152];
      offsets.forEach((off, idx) => {
        const tx = Math.max(40, Math.min(WW() - 40, player.x + off));
        this.thunders.push({ x: tx, timer: -idx * 7, hitDone: false });
      });
    } else if (pick === 'P1_FLOOR_SPEARS') {
      for (let i = -2; i <= 2; i++) {
        const sx = Math.max(48, Math.min(WW() - 48, player.x + i * 68));
        this.floorSpears.push({ x: sx, timer: -Math.abs(i) * 4, hitCd: 0 });
      }
    } else if (pick === 'P1_CROSS_SEAL') {
      const cx = Math.max(120, Math.min(WW() - 120, player.x));
      this.crossLines = [
        { x1: cx - 180, y1: GY() - 190, x2: cx + 180, y2: GY() + 10, timer: 0, hitDone: false },
        { x1: cx + 180, y1: GY() - 190, x2: cx - 180, y2: GY() + 10, timer: 0, hitDone: false },
        { x1: Math.max(20, cx - 220), y1: GY() - 32, x2: Math.min(WW() - 20, cx + 220), y2: GY() - 32, timer: -8, hitDone: false },
      ];
    } else if (pick === 'P1_ROAR_SHOCKWAVE') {
      this.roarRings = [{ r: 16, maxR: 235, hitDone: false }];
    }

    if (pick === 'P2_SHURA_OKURI') {
      Sound.bossRoar();
    } else {
      Sound.bossWarn(tone !== 'YELLOW');
    }
  },

  triggerKuzushi(player) {
    this.kuzushiCd = 165;
    this.playerCarelessSwingCount = 0;
    this.facing = player.x < this.x ? -1 : 1;
    this.p2ChainQueue = [];
    this.state = 'WINDUP';
    this.currentPattern = 'P2_KUZUSHI';
    this.currentTone = 'PURPLE';
    this.windupTargetDur = 2;
    this.stateTimer = 0;
    this.katanaPose = 'PARRY';
    this.vx = 0;

    if (player.forceGuardBreak) {
      player.forceGuardBreak(-this.facing, 24, '崩し！！', 0);
    }
    Effects.addSparkLine(this.x + this.facing * 14, GY() - 26, -Math.PI * 0.35, 32, '#f5d0ff');
    Effects.addSparkLine(this.x + this.facing * 14, GY() - 26, Math.PI * 0.35, 32, '#ffe055');
  },

  update(dt, player) {
    this.breathPhase = (this.breathPhase ?? 0) + 0.06 * dt;
    this.haloAngle += (this.state === 'ATTACK' ? 0.055 : this.state === 'STAGGER' ? 0.008 : 0.018) * dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.delayedHp > this.hp) this.delayedHp = Math.max(this.hp, this.delayedHp - 6.5 * dt);
    if (this.shuraOkuriCd > 0) this.shuraOkuriCd = Math.max(0, this.shuraOkuriCd - dt);
    if (this.kuzushiCd > 0) this.kuzushiCd = Math.max(0, this.kuzushiCd - dt);
    if (this.armedWaveTimer > 0) this.armedWaveTimer = Math.max(0, this.armedWaveTimer - dt);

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

    // 死亡演出
    if (this.state === 'DEAD') {
      const prevT = this.stateTimer ?? 0;
      this.stateTimer = prevT + dt;
      const curT = this.stateTimer;
      this.y = Math.min(GY(), this.y + 1.5 * dt);
      if (Math.random() < 0.72) Effects.spawnParticles(this.x + (Math.random() - 0.5) * 54, GY() - 28, '#dd55ff', 5, 3.4, 2);
      if ((prevT < 40 && curT >= 40) || (prevT < 80 && curT >= 80) || (prevT < 118 && curT >= 118)) {
        const isFinal = curT >= 118;
        Sound.ultimate(isFinal);
        Effects.shakeMag = Math.max(Effects.shakeMag, isFinal ? 10 : 5);
        Effects.addShockwave(this.x, GY() - 28, isFinal ? '#ffffff' : '#ff3388', isFinal ? 230 : 120, isFinal ? 4 : 2.5);
        Effects.spawnParticles(this.x, GY() - 28, isFinal ? '#ffe0ff' : '#cc44ff', isFinal ? 42 : 18, 5.2, 2.4);
        if (isFinal) {
          Effects.triggerFlash(0.48, '#ee88ff');
          Effects.triggerZoom(1.12, 18);
        }
      }
      return;
    }

    const p2 = this.phase === 2;
    this.stateTimer = (this.stateTimer ?? 0) + dt;
    const t = this.stateTimer;

    // P2リアルタイム検知フック
    if (p2 && this.state !== 'PHASE_CHANGE' && this.state !== 'STAGGER') {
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
        Math.hypot(player.x - this.x, player.y - 12 - (this.y - 24)) < 50 &&
        Math.abs(player.vx) + Math.abs(player.vy) > 4;

      if (
        (dashPassThrough || wireRushIntoBody) &&
        (this.state === 'IDLE' || this.state === 'MOVE' || this.state === 'RECOVER') &&
        this.unblockableStreak < 2
      ) {
        this.p2ChainQueue = [];
        this.startPattern('P2_FIST_SLAM', player);
      }

      const isPlayerAttacking = player.state === 'ATTACK';
      const justStartedCareless =
        isPlayerAttacking &&
        !this.prevPlayerAttacking &&
        ['NORMAL1', 'NORMAL2', 'NORMAL3', 'STINGER'].includes(player.attackType || '');

      if (justStartedCareless && dist < 96 && Math.abs(player.y - GY()) < 34) {
        if (this.state === 'IDLE' || this.state === 'MOVE') {
          this.playerCarelessSwingCount++;
          const shouldKuzushi = this.kuzushiCd <= 0 && (this.playerCarelessSwingCount >= 2 || Math.random() < 0.6);
          if (shouldKuzushi) {
            this.triggerKuzushi(player);
          }
        }
      }
      this.prevPlayerAttacking = isPlayerAttacking;
    } else {
      this.prevPlayerAttacking = player.state === 'ATTACK';
    }
    this.prevPlayerX = player.x;

    // ステートマシン
    if (this.state === 'IDLE') {
      this.facing = player.x < this.x ? -1 : 1;
      this.y = lerp(this.y, GY(), 0.2);
      this.vx *= 0.8;
      this.p2Pose = 'stand';
      this.katanaPose = 'IDLE';
      this.foldOpened = false;
      this.lowerPose = 'REST';
      const waitDur = p2 ? (this.p2ChainQueue.length > 0 ? 4 : 12) : 20;
      if (t > waitDur) {
        if (p2 && this.p2ChainQueue.length === 0 && Math.abs(player.x - this.x) > 195 && Math.random() < 0.45) {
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
      this.x = Math.max(50, Math.min(WW() - 50, this.x + dir * (p2 ? 4.8 : 2.1) * dt));
      if (!p2) {
        this.walkCycle += 0.14 * dt;
        if (Math.random() < 0.35 * dt) {
          Effects.spawnParticles(this.x - this.facing * 12 + (Math.random() - 0.5) * 38, GY() - 8, '#a855f7', 1, 1.4, 1.2, -0.02);
        }
      } else if (Math.random() < 0.35) {
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.45, pose: 'stand' });
      }
      if (Math.abs(player.x - this.x) < (p2 ? 108 : 155) || t > 34) {
        this.chooseAttack(player);
      }
    } else if (this.state === 'PHASE_CHANGE') {
      const prevT = t - dt;
      if (t < 64 && Math.random() < 0.85) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 75 - (t / 64) * 58;
        Effects.spawnParticles(this.x + Math.cos(ang) * rad, GY() - 32 + Math.sin(ang) * rad, '#dd55ff', 2, 2.4, 2, -0.02);
      }
      if (prevT < 62 && t >= 62) {
        Sound.eyeFlash();
        Sound.bossRoar();
        Effects.triggerZoom(1.15, 24);
        Effects.shakeMag = 8;
        Effects.addShockwave(this.x, GY() - 28, '#ff3388', 210, 4);
        Effects.spawnParticles(this.x, GY() - 28, '#ffffff', 30, 5.4, 2.4);
      }
      if (t > 128) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'STAGGER') {
      this.x = Math.max(40, Math.min(WW() - 40, this.x + this.vx * dt));
      this.y = lerp(this.y, GY(), 0.25);
      this.vx *= 0.85;
      this.p2Pose = 'kneel';
      this.foldOpened = true;
      if (t > (p2 ? 88 : 108)) {
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      const pat = this.currentPattern;
      if (pat === 'P2_ZANREI' || pat === 'P2_SHINSOKU_FWD' || pat === 'P2_SHINSOKU_BACK') {
        this.p2Pose = 'crouch';
        this.katanaPose = 'SHEATHE';
      } else if (pat === 'P2_KENJUTSU_AIR') {
        this.p2Pose = 'crouch';
        this.katanaPose = 'AIR';
      } else if (pat === 'P2_FIST_STRAIGHT' || pat === 'P2_FIST_SLAM') {
        this.p2Pose = 'crouch';
        this.lowerPose = 'PUNCH_WIND';
      } else if (pat === 'P2_SHURA_OKURI') {
        this.p2Pose = 'crouch';
        this.foldOpened = true;
        this.lowerPose = 'GRAB';
      } else if (pat === 'P2_GENJUTSU') {
        this.p2Pose = 'stand';
        this.lowerPose = 'SEAL';
      }

      if (t >= this.windupTargetDur) {
        this.state = 'ATTACK';
        this.stateTimer = 0;
        this.hitPlayerThisAttack = false;
        this.onEnterAttack(pat, player);
      }
    } else if (this.state === 'ATTACK') {
      this.updateAttack(dt, t, player);
    } else if (this.state === 'RECOVER') {
      this.y = lerp(this.y, GY(), 0.22);
      this.vx *= 0.82;
      this.p2Pose = 'stand';
      this.katanaPose = 'IDLE';
      this.foldOpened = false;
      this.lowerPose = 'REST';
      const recDur = p2 ? (this.p2ChainQueue.length > 0 ? 5 : 15) : 18;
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
    if (!p2) this.updateScarf(dt);
  },

  onEnterAttack(pat, player) {
    if (pat === 'P1_SIX_ARM_FLURRY') {
      Sound.swordSwing();
      Effects.addSlash(this.x + this.facing * 52, GY() - 82, this.facing > 0 ? 0.1 : Math.PI - 0.1, 72, 2.2, '#d946ef', true);
    } else if (pat === 'P1_ANTI_AIR_SWEEP') {
      Sound.swordSwing();
      Effects.addSlash(this.x + this.facing * 44, GY() - 116, this.facing > 0 ? -0.7 : Math.PI + 0.7, 88, 2.4, '#e879f9', true);
    } else if (pat === 'P1_WHIRLWIND_RESET') {
      Sound.swordSwing();
      Effects.addSlash(this.x, GY() - 78, 0, 112, Math.PI * 1.9, '#c044ff', true);
    } else if (pat === 'P1_GROUND_WAVE') {
      Sound.swordSwing();
      const count = this.hp < this.maxHp * 0.78 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        this.waves.push({
          x: this.x + this.facing * 52,
          y: GY() - (i === 0 ? 18 : 42),
          vx: this.facing * (5.8 + i * 0.6),
          vy: 0,
          dmg: 26,
          reflected: false,
          life: 140,
          tone: 'YELLOW',
        });
      }
    } else if (pat === 'P1_HEAVEN_SLAM') {
      Sound.swordSwing();
    } else if (pat === 'P1_GRAVITY_PALM') {
      Sound.magicCast();
      Effects.addShockwave(this.x + this.facing * 42, GY() - 95, '#c855ff', 95, 3);
    } else if (pat === 'P1_ROAR_SHOCKWAVE') {
      Sound.bossRoar();
      Effects.shakeMag = Math.max(Effects.shakeMag, 6);
      this.spawnFloorImpact(this.x, 2, '#ff44aa');
    } else if (pat === 'P2_KUZUSHI') {
      this.facing = player.x < this.x ? -1 : 1;
      this.startPattern('P2_ZANREI', player);
      this.zanreiDelayMode = false;
      this.windupTargetDur = 20;
      this.currentTone = 'YELLOW';
      return;
    } else if (pat === 'P2_KENJUTSU_SLASH') {
      Sound.swordSwing();
      Effects.addSlash(this.x + this.facing * 24, GY() - 24, this.facing > 0 ? 0.1 : Math.PI - 0.1, 38, 2.0, '#e879f9', true);
    } else if (pat === 'P2_KENJUTSU_WAVE') {
      Sound.swordSwing();
      this.katanaPose = 'SLASH_R';
      this.waves.push({
        x: this.x + this.facing * 24,
        y: GY() - 22,
        vx: this.facing * 3.8,
        vy: 0,
        dmg: 24,
        reflected: false,
        life: 140,
        tone: 'YELLOW',
      });
    } else if (pat === 'P2_KENJUTSU_AIR') {
      Sound.dash();
      this.p2Pose = 'leap';
      this.katanaPose = 'AIR';
      const dx = Math.max(-180, Math.min(180, player.x - this.x));
      this.vx = dx / 22;
      this.vy = -6.8;
    } else if (pat === 'P2_SHINSOKU_FWD') {
      Sound.dash();
      Sound.eyeFlash();
      this.p2Pose = 'crouch';
      this.katanaPose = 'SLASH_R';
      this.vx = this.facing * 14.5;
    } else if (pat === 'P2_SHINSOKU_BACK') {
      Sound.dash();
      this.p2Pose = 'leap';
      this.vx = -this.facing * 10.2;
      this.vy = -2.4;
    } else if (pat === 'P2_GENJUTSU') {
      Sound.magicCast();
      Effects.addShockwave(this.x, GY() - 24, '#c044ff', 85, 2);
      const offsets = [-85, 85];
      this.clones = offsets.map((off, i) => ({
        id: i,
        x: Math.max(45, Math.min(WW() - 45, this.x + off)),
        y: GY(),
        vx: 0,
        facing: player.x < this.x + off ? -1 : 1,
        hp: Math.round(this.maxHp / 30),
        maxHp: Math.round(this.maxHp / 30),
        life: 420,
        state: 'IDLE',
        timer: -i * 15,
        hitFlash: 0,
        hitDone: false,
      }));
    } else if (pat === 'P2_ZANREI') {
      Sound.eyeFlash();
      Sound.swordSwing();
      this.katanaPose = 'OVERHEAD';
      this.vx = this.facing * 2.5;
    } else if (pat === 'P2_ROKUKAI') {
      Sound.swordSwing();
      Effects.addSlash(this.x + this.facing * 24, GY() - 24, this.facing > 0 ? -0.2 : Math.PI + 0.2, 36, 2.0, '#ff3388', true);
    } else if (pat === 'P2_ASHURA_ARMED') {
      Sound.bossSlam();
      Effects.addSlash(this.x + this.facing * 85, GY() - 36, this.facing > 0 ? 0.1 : Math.PI - 0.1, 95, 2.2, '#c084fc', true);
      this.armedWaveTimer = 26;
      this.armedAngle = -1.6;
    } else {
      Sound.swordSwing();
    }
  },

  updateAttack(dt, t, player) {
    const pat = this.currentPattern;

    // ---------------------- PHASE 1 ATTACKS (11種) ----------------------
    if (pat === 'P1_SIX_ARM_FLURRY') {
      if (t < 6) {
        this.x = Math.max(70, Math.min(WW() - 70, this.x + this.facing * 2.8 * dt));
        if (Math.random() < 0.7) {
          this.p1Afterimages.push({
            x: this.x,
            facing: this.facing,
            torsoTilt: this.torsoTilt,
            bodyDropY: this.bodyDropY,
            armHands: this.armHands.map((h) => ({ ...h })),
            weaponRots: [...this.weaponRots],
            alpha: 0.55,
          });
        }
      }
      if (t >= 3 && t <= 12 && !this.hitPlayerThisAttack) {
        if (Math.abs(player.x - (this.x + this.facing * 60)) < 85 && player.y > GY() - 105) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(24, this.facing, this.x + this.facing * 55, GY() - 25, true, this);
        }
      }
      if (t >= 16) {
        if ((this.comboLeft ?? 0) > 1) {
          this.comboLeft!--;
          this.hitPlayerThisAttack = false;
          this.facing = player.x < this.x ? -1 : 1;
          this.state = 'WINDUP';
          this.stateTimer = 10;
          this.windupTargetDur = 22;
          Sound.bossWarn(false);
        } else {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (pat === 'P1_GROUND_WAVE') {
      if (t >= 20) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_ANTI_AIR_SWEEP') {
      if (t >= 3 && t <= 14 && !this.hitPlayerThisAttack) {
        const hitDist = Math.hypot(player.x - (this.x + this.facing * 50), player.y - (GY() - 110));
        if (hitDist < 95) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(28, this.facing, this.x + this.facing * 50, GY() - 110, true, this);
        }
      }
      if (t >= 22) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_HEAVEN_SLAM') {
      if (t >= 6 && t <= 12 && !this.hitPlayerThisAttack) {
        if (Math.abs(player.x - (this.x + this.facing * 68)) < 82 && player.y > GY() - 88) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(34, this.facing, this.x + this.facing * 68, GY() - 25, true, this);
        }
      }
      if (t - dt < 10 && t >= 10) {
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, 8.5);
        const impX = this.x + this.facing * 72;
        this.spawnFloorImpact(impX, 2, '#d946ef');
        Effects.addShockwave(impX, GY(), '#d946ef', 92, 3);
        this.fissures.push({ x: impX - 18, vx: -5.2, life: 70, hitCd: 0 });
        this.fissures.push({ x: impX + 18, vx: 5.2, life: 70, hitCd: 0 });
      }
      if (t >= 26) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_WHIRLWIND_RESET') {
      if (t <= 16 && Math.random() < 0.72) {
        this.p1Afterimages.push({
          x: this.x,
          facing: this.facing,
          torsoTilt: this.torsoTilt,
          bodyDropY: this.bodyDropY,
          armHands: this.armHands.map((h) => ({ ...h })),
          weaponRots: [...this.weaponRots],
          alpha: 0.5,
        });
      }
      if (t >= 4 && t <= 18 && !this.hitPlayerThisAttack) {
        if (Math.abs(player.x - this.x) < 118 && player.y > GY() - 95) {
          this.hitPlayerThisAttack = true;
          const kDir = player.x < this.x ? -1 : 1;
          player.receiveAttack(26, kDir, this.x, GY() - 35, true, this);
          player.vx = kDir * 6.5;
        }
      }
      if (t >= 24) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_BLADE_BARRAGE') {
      if (t >= 44) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_ASHURA_THUNDER') {
      if (t >= 34) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P1_GRAVITY_PALM') {
      if (t >= 4 && t <= 22) {
        if (Math.abs(player.x - this.x) > 85 && Math.abs(player.x - this.x) < 420 && player.state !== 'DASH') {
          const pullDir = player.x > this.x ? -1 : 1;
          player.x = Math.max(24, Math.min(WW() - 24, player.x + pullDir * 3.8 * dt));
        }
        if (t >= 18 && !this.hitPlayerThisAttack && Math.abs(player.x - this.x) <= 95 && player.y > GY() - 60) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(24, this.facing, this.x, GY() - 20, false, this);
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
      for (const rr of this.roarRings) {
        rr.r += 6.2 * dt;
        if (!rr.hitDone && Math.abs(Math.hypot(player.x - this.x, player.y - (GY() - 40)) - rr.r) < 18) {
          rr.hitDone = true;
          player.receiveAttack(28, player.x < this.x ? -1 : 1, this.x, GY() - 40, false, this);
        }
      }
      if (t >= 36) {
        this.roarRings = [];
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }

      // ---------------------- PHASE 2 ATTACKS (9種) ----------------------
    } else if (pat === 'P2_KENJUTSU_SLASH') {
      this.katanaPose = 'SLASH_R';
      if (t < 6) this.x = Math.max(36, Math.min(WW() - 36, this.x + this.facing * 4.5 * dt));
      if (t >= 2 && t <= 9 && !this.hitPlayerThisAttack) {
        if (Math.hypot(player.x - (this.x + this.facing * 26), player.y - 10 - (GY() - 24)) < 46) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(28, this.facing, this.x + this.facing * 24, GY() - 20, true, this);
        }
      }
      if (t >= 13) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_KENJUTSU_WAVE') {
      this.katanaPose = 'SLASH_R';
      if (t >= 14) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_KENJUTSU_AIR') {
      this.p2Pose = 'leap';
      this.katanaPose = 'AIR';
      this.x = Math.max(36, Math.min(WW() - 36, this.x + this.vx * dt));
      this.y += this.vy * dt;
      this.vy += 0.42 * dt;
      this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.55, pose: 'leap' });
      if (!this.hitPlayerThisAttack && Math.hypot(player.x - this.x, player.y - 10 - (this.y - 24)) < 38) {
        this.hitPlayerThisAttack = true;
        player.receiveAttack(30, this.facing, this.x, this.y - 20, true, this);
      }
      if (this.y >= GY()) {
        this.y = GY();
        this.vx = 0;
        this.vy = 0;
        Sound.bossSlam();
        Effects.addShockwave(this.x, GY(), '#d946ef', 55, 2);
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_FIST_STRAIGHT') {
      this.p2Pose = 'crouch';
      this.lowerPose = 'PUNCH_THRUST';
      if (t < 7) this.x = Math.max(36, Math.min(WW() - 36, this.x + this.facing * 5.8 * dt));
      if (t >= 3 && t <= 10 && !this.hitPlayerThisAttack) {
        if (Math.hypot(player.x - (this.x + this.facing * 26), player.y - 10 - (GY() - 22)) < 42) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(34, this.facing, this.x + this.facing * 24, GY() - 20, false, this, null, {
            purpleGuardBreak: true,
            stunFrames: 32,
          });
        }
      }
      if (t >= 16) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_FIST_SLAM') {
      this.p2Pose = 'crouch';
      this.lowerPose = 'GRAB';
      if (t >= 2 && t <= 9 && !this.hitPlayerThisAttack) {
        if (Math.hypot(player.x - this.x, player.y - 10 - (GY() - 24)) < 54 && player.y >= GY() - 48) {
          this.hitPlayerThisAttack = true;
          Sound.bossSlam();
          Effects.addShockwave(player.x, GY(), '#c855ff', 64, 3);
          player.receiveAttack(16, this.facing, this.x, GY() - 18, false, this, null, {
            purpleGuardBreak: true,
            stunFrames: 22,
          });
        }
      }
      if (t >= 16) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_GENJUTSU') {
      this.lowerPose = 'SEAL';
      if (t >= 16) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_ZANREI') {
      this.katanaPose = t < 13 ? 'OVERHEAD' : 'SLASH_L';
      this.p2Pose = t >= 13 ? 'crouch' : 'stand';
      this.x = Math.max(36, Math.min(WW() - 36, this.x + (t < 8 ? this.facing * 2.0 * dt : 0)));
      if (t - dt < 14 && t >= 14) {
        Sound.bossSlam();
        Effects.shakeMag = Math.max(Effects.shakeMag, 8.5);
        Effects.triggerImpactFrame(1);
        const impX = this.x + this.facing * 32;
        Effects.addShockwave(impX, GY(), '#ffe055', 85, 3);
        Effects.addSlash(impX, GY() - 18, this.facing > 0 ? -0.35 : Math.PI + 0.35, 48, 2.4, '#ff44aa', true);
        if (Math.hypot(player.x - impX, player.y - 10 - (GY() - 20)) < 58 && !this.hitPlayerThisAttack) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(44, this.facing, impX, GY() - 18, true, this);
        }
        this.waves.push({
          x: impX,
          y: GY() - 12,
          vx: this.facing * 6.2,
          vy: 0,
          dmg: 26,
          reflected: false,
          life: 110,
          tone: 'YELLOW',
        });
      }
      if (t >= 26) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_ROKUKAI') {
      const hitIdx = 7 - (this.comboLeft ?? 1);
      const isFinal = hitIdx === 6;
      this.currentTone = isFinal ? 'YELLOW' : 'RED';
      this.katanaPose = hitIdx % 2 === 1 ? 'SLASH_R' : 'SLASH_L';
      this.p2Pose = 'crouch';
      this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6, pose: 'crouch' });

      if (t < 5) this.x = Math.max(36, Math.min(WW() - 36, this.x + this.facing * (isFinal ? 5.2 : 3.2) * dt));
      if (t >= 2 && t <= 7 && !this.hitPlayerThisAttack) {
        if (Math.hypot(player.x - (this.x + this.facing * 26), player.y - 10 - (GY() - 22)) < (isFinal ? 50 : 40)) {
          this.hitPlayerThisAttack = true;
          const kDir = this.facing;
          player.receiveAttack(isFinal ? 36 : 12, kDir, this.x + this.facing * 24, GY() - 20, isFinal, this);
          if (isFinal) player.vx = kDir * 7.8;
        }
      }
      const segDur = isFinal ? 16 : 9;
      if (t >= segDur) {
        if ((this.comboLeft ?? 0) > 1) {
          this.comboLeft!--;
          this.hitPlayerThisAttack = false;
          this.facing = player.x < this.x ? -1 : 1;
          const nextFinal = this.comboLeft === 1;
          if (nextFinal) {
            this.currentTone = 'YELLOW';
            this.state = 'WINDUP';
            this.stateTimer = 0;
            this.windupTargetDur = 14;
            Sound.bossWarn(false);
          } else {
            this.stateTimer = 0;
            Sound.swordSwing();
            const angOff = (this.comboLeft ?? 1) % 2 === 0 ? 0.3 : -0.35;
            Effects.addSlash(
              this.x + this.facing * 26,
              GY() - 24,
              (this.facing > 0 ? 0 : Math.PI) + angOff,
              36,
              2.0,
              '#ff3388',
              true
            );
          }
        } else {
          this.state = 'RECOVER';
          this.stateTimer = 0;
        }
      }
    } else if (pat === 'P2_SHINSOKU_FWD') {
      this.p2Pose = 'crouch';
      this.katanaPose = 'SLASH_R';
      this.x = Math.max(36, Math.min(WW() - 36, this.x + this.vx * dt));
      this.vx *= 0.92;
      this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.78, pose: 'crouch' });
      if (!this.hitPlayerThisAttack && Math.hypot(player.x - this.x, player.y - 10 - (GY() - 24)) < 34) {
        this.hitPlayerThisAttack = true;
        player.receiveAttack(24, this.facing, this.x, GY() - 20, true, this);
      }
      if (t >= 13) {
        this.vx = 0;
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_SHINSOKU_BACK') {
      this.p2Pose = 'leap';
      this.x = Math.max(36, Math.min(WW() - 36, this.x + this.vx * dt));
      this.y = Math.min(GY(), this.y + this.vy * dt);
      this.vy += 0.35 * dt;
      this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.7, pose: 'leap' });
      if (this.y >= GY() && t >= 12) {
        this.y = GY();
        this.vx = 0;
        this.vy = 0;
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_SHURA_OKURI') {
      this.foldOpened = true;
      this.lowerPose = 'GRAB';
      this.p2Pose = 'crouch';
      if (t < 6) this.x = Math.max(36, Math.min(WW() - 36, this.x + this.facing * 3.8 * dt));
      if (t >= 3 && t <= 8 && !this.hitPlayerThisAttack) {
        const grabX = this.x + this.facing * 20;
        if (Math.abs(player.x - grabX) <= 22 && player.y >= GY() - 28) {
          this.hitPlayerThisAttack = true;
          this.katanaPose = 'OVERHEAD';
          Sound.bossSlam();
          Sound.eyeFlash();
          Effects.triggerHitStop(14, 9);
          Effects.triggerImpactFrame(3);
          Effects.triggerFlash(0.65, '#ff1155');
          Effects.addShockwave(grabX, GY() - 22, '#ff1155', 95, 3);
          Effects.spawnFloatingText(grabX, GY() - 48, '奥義・修羅送り 99!!', '#ff3366', 28);
          player.receiveAttack(99, this.facing, grabX, GY() - 20, false, this, null, {
            purpleGuardBreak: true,
            stunFrames: 26,
          });
        }
      }
      if (t >= 20) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else if (pat === 'P2_ASHURA_ARMED') {
      this.armedAngle = lerp(-1.8, 1.4, Math.min(1, t / 14));
      if (t >= 4 && t <= 13 && !this.hitPlayerThisAttack) {
        const reachX = this.x + this.facing * 105;
        if (Math.abs(player.x - reachX) < 110 && player.y > GY() - 115) {
          this.hitPlayerThisAttack = true;
          player.receiveAttack(24, this.facing, reachX, GY() - 30, true, this);
        }
      }
      if (t >= 22) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
      }
    } else {
      if (t >= 18) {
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
            w.vx = -w.vx * 1.75;
            w.life = 100;
            this.addPosture!(24);
            Effects.spawnFloatingText(player.x, player.y - 32, '紫電返し!!', '#66ffff', 22);
          });
          if (!w.reflected) {
            this.waves.splice(i, 1);
            continue;
          }
        }
      } else if (Math.abs(w.x - this.x) < 42) {
        const refDmg = w.isCloneShot ? 95 : 220;
        player.registerHit(refDmg, true);
        this.onHit(refDmg, w.x, w.y, true, `反射 ${refDmg}!`);
        this.addPosture!(42);
        this.waves.splice(i, 1);
        continue;
      }
      if (w.life <= 0 || w.x < -30 || w.x > WW() + 30) this.waves.splice(i, 1);
    }

    for (let i = this.floatingSwords.length - 1; i >= 0; i--) {
      const fs: FloatingSword = this.floatingSwords[i];
      fs.life -= dt;
      if (!fs.launched) {
        fs.delay -= dt;
        fs.ang = Math.atan2(player.y - 14 - fs.y, player.x - fs.x);
        if (fs.delay <= 0) {
          fs.launched = true;
          const spd = 7.4;
          fs.vx = Math.cos(fs.ang) * spd;
          fs.vy = Math.sin(fs.ang) * spd;
          Sound.swordSwing();
        }
      } else {
        fs.x += fs.vx * dt;
        fs.y += fs.vy * dt;
        if (!fs.reflected) {
          if (Math.hypot(player.x - fs.x, player.y - 10 - fs.y) < 18) {
            player.receiveAttack(22, fs.vx > 0 ? 1 : -1, fs.x, fs.y, true, this, () => {
              fs.reflected = true;
              const angBack = Math.atan2(this.y - 105 - fs.y, this.x - fs.x);
              fs.vx = Math.cos(angBack) * 11;
              fs.vy = Math.sin(angBack) * 11;
              fs.ang = angBack;
              fs.life = 90;
              this.addPosture!(28);
              Effects.spawnFloatingText(player.x, player.y - 28, '弾き返し!', '#ffe055', 20);
            });
            if (!fs.reflected) {
              this.floatingSwords.splice(i, 1);
              continue;
            }
          }
        } else if (Math.hypot(fs.x - this.x, fs.y - (this.y - 105)) < 46) {
          player.registerHit(140, true);
          this.onHit(140, fs.x, fs.y, true, '剣陣返し 140!');
          this.addPosture!(34);
          this.floatingSwords.splice(i, 1);
          continue;
        }
      }
      if (fs.life <= 0 || fs.y > GY() + 10 || fs.x < -30 || fs.x > WW() + 30) this.floatingSwords.splice(i, 1);
    }

    for (let i = this.thunders.length - 1; i >= 0; i--) {
      const th: ThunderPillar = this.thunders[i];
      th.timer += dt;
      if (th.timer >= 24 && th.timer < 30) {
        if (!th.hitDone && Math.abs(player.x - th.x) < 18) {
          th.hitDone = true;
          player.receiveAttack(30, player.x < th.x ? -1 : 1, th.x, player.y - 10, false, this);
        }
        if (th.timer - dt < 24) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.5);
        }
      }
      if (th.timer >= 36) this.thunders.splice(i, 1);
    }

    for (let i = this.fissures.length - 1; i >= 0; i--) {
      const fw: FissureWave = this.fissures[i];
      fw.x += fw.vx * dt;
      fw.life -= dt;
      if (fw.hitCd > 0) fw.hitCd -= dt;
      if (fw.hitCd <= 0 && Math.abs(player.x - fw.x) < 18 && player.y >= GY() - 24) {
        fw.hitCd = 20;
        player.receiveAttack(24, fw.vx > 0 ? 1 : -1, fw.x, GY() - 10, false, this);
      }
      if (fw.life <= 0 || fw.x < 10 || fw.x > WW() - 10) this.fissures.splice(i, 1);
    }

    for (let i = this.floorSpears.length - 1; i >= 0; i--) {
      const sp: FloorSpear = this.floorSpears[i];
      sp.timer += dt;
      if (sp.hitCd > 0) sp.hitCd -= dt;
      if (sp.timer >= 26 && sp.timer <= 105 && sp.hitCd <= 0) {
        if (Math.abs(player.x - sp.x) < 14 && player.y >= GY() - 36) {
          sp.hitCd = 24;
          player.receiveAttack(20, player.x < sp.x ? -1 : 1, sp.x, GY() - 16, false, this);
        }
      }
      if (sp.timer >= 112) this.floorSpears.splice(i, 1);
    }

    for (let i = this.crossLines.length - 1; i >= 0; i--) {
      const cl: CrossLine = this.crossLines[i];
      cl.timer += dt;
      if (cl.timer >= 28 && cl.timer < 35 && !cl.hitDone) {
        if (cl.timer - dt < 28) {
          Sound.swordSwing();
          Effects.shakeMag = Math.max(Effects.shakeMag, 5);
        }
        const d = BossUtil.pointToSeg(player.x, player.y - 10, cl.x1, cl.y1, cl.x2, cl.y2);
        if (d < 14) {
          cl.hitDone = true;
          player.receiveAttack(32, player.x < this.x ? -1 : 1, player.x, player.y - 10, false, this);
        }
      }
      if (cl.timer >= 42) this.crossLines.splice(i, 1);
    }

    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c: AshuraClone = this.clones[i];
      c.life -= dt;
      if (c.hitFlash > 0) c.hitFlash -= dt;
      if (c.hp <= 0 || c.life <= 0) {
        Effects.spawnParticles(c.x, c.y - 24, '#a855f7', 12, 3, 2);
        this.clones.splice(i, 1);
        continue;
      }
      c.timer += dt;
      if (c.state === 'IDLE') {
        c.facing = player.x < c.x ? -1 : 1;
        c.x = Math.max(40, Math.min(WW() - 40, c.x + c.facing * 2.2 * dt));
        if (c.timer >= 34) {
          c.state = 'WINDUP';
          c.timer = 0;
          c.hitDone = false;
        }
      } else if (c.state === 'WINDUP') {
        if (c.timer >= 18) {
          c.state = 'ATTACK';
          c.timer = 0;
          if (Math.abs(player.x - c.x) > 90) {
            this.waves.push({
              x: c.x + c.facing * 18,
              y: GY() - 20,
              vx: c.facing * 4.2,
              vy: 0,
              dmg: 10,
              reflected: false,
              life: 95,
              tone: 'YELLOW',
              isCloneShot: true,
            });
          } else {
            c.vx = c.facing * 5.2;
          }
        }
      } else if (c.state === 'ATTACK') {
        c.x = Math.max(40, Math.min(WW() - 40, c.x + c.vx * dt));
        c.vx *= 0.86;
        if (!c.hitDone && c.timer >= 2 && c.timer <= 9 && Math.hypot(player.x - (c.x + c.facing * 20), player.y - 10 - (GY() - 22)) < 36) {
          c.hitDone = true;
          player.receiveAttack(10, c.facing, c.x, GY() - 20, true, this);
        }
        if (c.timer >= 14) {
          c.state = 'IDLE';
          c.timer = 0;
        }
      }
    }
  },

  updateScarf(dt) {
    const gy = GY();
    const hipY = gy - REST_HIP_H + (this.bodyDropY - this.jumpY);
    const shL = this.upperToLocal(-34, hipY - 96);
    const shR = this.upperToLocal(34, hipY - 96);
    const updateSide = (nodes: Array<{ x: number; y: number }>, ax: number, ay: number, dir: number) => {
      if (nodes.length === 0) return;
      nodes[0].x = ax;
      nodes[0].y = ay;
      const wind = (this.state === 'ATTACK' ? 3.2 : 1.1) * dir;
      const flutter = Math.sin((this.breathPhase ?? 0) * 1.9 + dir) * 1.4;
      for (let i = 1; i < nodes.length; i++) {
        const p = nodes[i - 1];
        const c = nodes[i];
        // 天衣特有の「肩から大きくアーチ状に頭上へ膨らんで流れる」形状目標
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

  updatePoseAnimation(dt) {
    if (this.phase !== 1) return;
    const gy = GY();
    const pat = this.currentPattern;
    const b = Math.sin(this.breathPhase ?? 0);
    const hipBase = gy - REST_HIP_H;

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
    let tgtTilt = Math.cos((this.breathPhase ?? 0) * 0.5) * 0.03;
    let tgtPitch = 0;
    let tgtDrop = b * 5.0;
    let tgtSX = 1;
    let tgtSY = 1;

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
      tgtDrop = 16;
      tgtTilt = -0.18;
      tgtPitch = 0.24;
      tgtSX = 1.06;
      tgtSY = 0.94;
      tgtHands = [
        { x: -74, y: hipBase - 14 },
        { x: -84, y: hipBase + 10 },
        { x: -64, y: hipBase + 20 },
        { x: 74, y: hipBase - 14 },
        { x: 84, y: hipBase + 10 },
        { x: 64, y: hipBase + 20 },
      ];
      tgtRots = [2.35, 1.65, 0.95, -2.35, -1.65, -0.95];
    } else if (this.state === 'WINDUP') {
      if (pat === 'P1_HEAVEN_SLAM') {
        tgtDrop = -10;
        tgtTilt = 0.16;
        tgtPitch = -0.15;
        tgtSX = 0.95;
        tgtSY = 1.06;
        tgtHands = [
          { x: -48, y: hipBase - 138 },
          { x: -72, y: hipBase - 110 },
          { x: -58, y: hipBase - 76 },
          { x: 48, y: hipBase - 138 },
          { x: 72, y: hipBase - 110 },
          { x: 58, y: hipBase - 76 },
        ];
        tgtRots = [2.75, 2.38, 1.95, -2.75, -2.38, -1.95];
      } else if (pat === 'P1_ANTI_AIR_SWEEP') {
        tgtDrop = 10;
        tgtTilt = -0.14;
        tgtPitch = -0.1;
        tgtHands = [
          { x: -68, y: hipBase - 16 },
          { x: -82, y: hipBase + 10 },
          { x: -62, y: hipBase + 22 },
          { x: 76, y: hipBase - 24 },
          { x: 92, y: hipBase - 56 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [1.22, 1.05, 0.88, -3.04, -2.36, -0.78];
      } else if (pat === 'P1_WHIRLWIND_RESET') {
        tgtDrop = 6;
        tgtSX = 1.05;
        tgtSY = 0.95;
        tgtHands = [
          { x: -86, y: hipBase - 26 },
          { x: -96, y: hipBase - 52 },
          { x: -80, y: hipBase - 4 },
          { x: 86, y: hipBase - 26 },
          { x: 96, y: hipBase - 52 },
          { x: 80, y: hipBase - 4 },
        ];
        tgtRots = [2.95, 2.25, 0.85, -2.95, -2.25, -0.85];
      } else if (pat === 'P1_BLADE_BARRAGE' || pat === 'P1_CROSS_SEAL') {
        tgtDrop = 2;
        tgtTilt = -0.05;
        tgtHands = [
          { x: -76, y: hipBase - 24 },
          { x: -94, y: hipBase - 58 },
          { x: -74, y: hipBase - 2 },
          { x: 76, y: hipBase - 24 },
          { x: 94, y: hipBase - 58 },
          { x: 74, y: hipBase - 2 },
        ];
        tgtRots = [3.08, 2.42, 0.74, -3.08, -2.42, -0.74];
      } else if (pat === 'P1_ASHURA_THUNDER' || pat === 'P1_ROAR_SHOCKWAVE') {
        tgtDrop = -6;
        tgtTilt = 0.14;
        tgtPitch = -0.22;
        tgtHands = [
          { x: -74, y: hipBase - 32 },
          { x: -94, y: hipBase - 72 },
          { x: -74, y: hipBase - 14 },
          { x: 74, y: hipBase - 32 },
          { x: 94, y: hipBase - 72 },
          { x: 74, y: hipBase - 14 },
        ];
        tgtRots = [3.12, 2.48, 0.88, -3.12, -2.48, -0.88];
      } else if (pat === 'P1_GRAVITY_PALM') {
        tgtDrop = 4;
        tgtTilt = 0.08;
        tgtHands = [
          { x: -70, y: hipBase - 26 },
          { x: -84, y: hipBase - 54 },
          { x: -66, y: hipBase - 6 },
          { x: 76, y: hipBase - 24 },
          { x: 92, y: hipBase - 56 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [2.9, 2.25, 0.9, -3.04, -2.36, -0.78];
      } else {
        tgtDrop = 2;
        tgtTilt = 0.12;
        tgtHands = [
          { x: -68, y: hipBase - 30 },
          { x: -82, y: hipBase - 64 },
          { x: -66, y: hipBase - 10 },
          { x: 76, y: hipBase - 24 },
          { x: 92, y: hipBase - 56 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [2.85, 2.35, 0.95, -3.04, -2.36, -0.78];
      }
    } else if (this.state === 'ATTACK') {
      if (pat === 'P1_SIX_ARM_FLURRY') {
        const beat = (4 - (this.comboLeft ?? 1)) % 4;
        tgtDrop = 4;
        tgtTilt = -0.18;
        if (beat === 0) {
          tgtHands = [
            { x: -94, y: hipBase - 28 },
            { x: -84, y: hipBase - 76 },
            { x: -68, y: hipBase - 4 },
            { x: 76, y: hipBase - 24 },
            { x: 92, y: hipBase - 56 },
            { x: 72, y: hipBase - 2 },
          ];
          tgtRots = [1.45, 2.36, 0.78, -3.04, -2.36, -0.78];
        } else if (beat === 1) {
          tgtHands = [
            { x: -76, y: hipBase - 24 },
            { x: -98, y: hipBase - 24 },
            { x: -72, y: hipBase + 4 },
            { x: 76, y: hipBase - 24 },
            { x: 92, y: hipBase - 56 },
            { x: 72, y: hipBase - 2 },
          ];
          tgtRots = [3.04, 1.48, 0.85, -3.04, -2.36, -0.78];
        } else if (beat === 2) {
          tgtHands = [
            { x: -92, y: hipBase - 52 },
            { x: -80, y: hipBase - 52 },
            { x: -86, y: hipBase + 4 },
            { x: 76, y: hipBase - 24 },
            { x: 92, y: hipBase - 56 },
            { x: 72, y: hipBase - 2 },
          ];
          tgtRots = [1.85, 2.25, 1.15, -3.04, -2.36, -0.78];
        } else {
          tgtHands = [
            { x: -96, y: hipBase - 38 },
            { x: -96, y: hipBase - 24 },
            { x: -82, y: hipBase + 6 },
            { x: 76, y: hipBase - 24 },
            { x: 92, y: hipBase - 56 },
            { x: 72, y: hipBase - 2 },
          ];
          tgtRots = [1.65, 1.5, 1.1, -3.04, -2.36, -0.78];
        }
      } else if (pat === 'P1_HEAVEN_SLAM') {
        tgtDrop = 14;
        tgtTilt = -0.22;
        tgtPitch = 0.16;
        tgtSX = 1.08;
        tgtSY = 0.92;
        tgtHands = [
          { x: -82, y: hipBase - 10 },
          { x: -92, y: hipBase + 4 },
          { x: -74, y: hipBase + 16 },
          { x: 76, y: hipBase - 24 },
          { x: 92, y: hipBase - 56 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [1.28, 1.38, 1.45, -3.04, -2.36, -0.78];
      } else if (pat === 'P1_ANTI_AIR_SWEEP') {
        tgtDrop = -10;
        tgtTilt = 0.16;
        tgtPitch = -0.22;
        tgtSX = 0.94;
        tgtSY = 1.07;
        tgtHands = [
          { x: -78, y: hipBase - 120 },
          { x: -96, y: hipBase - 90 },
          { x: -78, y: hipBase - 34 },
          { x: 76, y: hipBase - 24 },
          { x: 92, y: hipBase - 56 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [2.35, 2.0, 1.45, -3.04, -2.36, -0.78];
      } else if (pat === 'P1_WHIRLWIND_RESET') {
        const spn = Math.sin((this.stateTimer ?? 0) * 0.72);
        tgtDrop = 4;
        tgtTilt = spn * 0.14;
        tgtHands = [
          { x: -86, y: hipBase - 26 },
          { x: -96, y: hipBase - 52 },
          { x: -80, y: hipBase - 4 },
          { x: 86, y: hipBase - 26 },
          { x: 96, y: hipBase - 52 },
          { x: 80, y: hipBase - 4 },
        ];
        tgtRots = [2.95 + spn * 0.25, 2.25, 0.85, -2.95 + spn * 0.25, -2.25, -0.85];
      } else if (pat === 'P1_GRAVITY_PALM' || pat === 'P1_ROAR_SHOCKWAVE') {
        tgtDrop = 8;
        tgtTilt = pat === 'P1_ROAR_SHOCKWAVE' ? 0.18 : -0.14;
        tgtPitch = pat === 'P1_ROAR_SHOCKWAVE' ? -0.26 : 0;
        tgtSX = 1.08;
        tgtSY = 0.92;
        tgtHands = [
          { x: -80, y: hipBase - 26 },
          { x: -96, y: hipBase - 54 },
          { x: -78, y: hipBase - 2 },
          { x: 80, y: hipBase - 26 },
          { x: 96, y: hipBase - 54 },
          { x: 78, y: hipBase - 2 },
        ];
        tgtRots = [3.04, 2.36, 0.78, -3.04, -2.36, -0.78];
      } else {
        tgtDrop = 4;
        tgtTilt = -0.14;
        tgtHands = [
          { x: -92, y: hipBase - 34 },
          { x: -96, y: hipBase - 28 },
          { x: -74, y: hipBase + 2 },
          { x: 76, y: hipBase - 24 },
          { x: 92, y: hipBase - 56 },
          { x: 72, y: hipBase - 2 },
        ];
        tgtRots = [1.65, 2.15, 0.85, -3.04, -2.36, -0.78];
      }
    }

    const rate = Math.min(1, 0.28 * dt);
    for (let i = 0; i < 6; i++) {
      this.armHands[i].x = lerp(this.armHands[i].x, tgtHands[i].x, rate);
      this.armHands[i].y = lerp(this.armHands[i].y, tgtHands[i].y, rate);
      this.weaponRots[i] = lerp(this.weaponRots[i], tgtRots[i], rate);
    }
    this.torsoTilt = lerp(this.torsoTilt, tgtTilt, rate);
    this.headPitch = lerp(this.headPitch, tgtPitch, rate);
    this.bodyDropY = lerp(this.bodyDropY, tgtDrop, rate);
    this.bodyScaleX = lerp(this.bodyScaleX, tgtSX, rate);
    this.bodyScaleY = lerp(this.bodyScaleY, tgtSY, rate);
  },

  drawArm(ctx, sp, idx, sx, sy, hx, hy, wRot, recordRibbon, showBlade = true) {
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

    ctx.save();
    ctx.translate(Math.round(hx), Math.round(hy));
    ctx.rotate(wRot);
    if (showBlade) ctx.drawImage(bSpr, -Math.floor(bSpr.width / 2), -17);
    ctx.drawImage(sp.gauntlet, -11, -11);
    ctx.restore();

    if (recordRibbon && idx < 2) {
      // 主力前面腕のみすっきり刃跡リボンを記録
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

    for (const fw of this.fissures) {
      const fx = Math.round(fw.x);
      ctx.fillStyle = '#c026d3';
      ctx.fillRect(fx - 10, gy - 14, 20, 14);
      ctx.fillStyle = '#fdf4ff';
      ctx.fillRect(fx - 4, gy - 18, 8, 18);
    }

    for (const spj of this.floorSpears) {
      const sx = Math.round(spj.x);
      if (spj.timer < 26) {
        BossUtil.drawDangerZone(ctx, sx, gy, 24, 14, Math.max(0, spj.timer / 26), 'RED');
      } else {
        const pop = Math.min(1, (spj.timer - 26) / 6);
        const h = Math.round(38 * pop);
        ctx.fillStyle = '#4c1d95';
        ctx.fillRect(sx - 5, gy - h, 10, h);
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(sx - 2, gy - h - 4, 4, h + 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 1, gy - h - 2, 2, Math.max(2, h - 6));
      }
    }

    for (const cl of this.crossLines) {
      ctx.save();
      if (cl.timer < 28) {
        ctx.strokeStyle = 'rgba(255, 45, 55, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
      } else {
        ctx.strokeStyle = '#ff2266';
        ctx.lineWidth = 10;
      }
      ctx.beginPath();
      ctx.moveTo(cl.x1, cl.y1);
      ctx.lineTo(cl.x2, cl.y2);
      ctx.stroke();
      if (cl.timer >= 28) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const th of this.thunders) {
      if (th.timer < 0) continue;
      if (th.timer < 24) {
        BossUtil.drawDangerZone(ctx, th.x, gy, 24, 175, th.timer / 24, 'RED');
      } else {
        ctx.fillStyle = '#d946ef';
        ctx.fillRect(Math.round(th.x - 13), 0, 26, gy);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(th.x - 4), 0, 8, gy);
      }
    }

    for (const rr of this.roarRings) {
      ctx.save();
      ctx.strokeStyle = '#ff3366';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(bx, gy - 42, Math.round(rr.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    if (p2 && this.state === 'WINDUP' && this.currentPattern === 'P2_SHURA_OKURI') {
      const prog = Math.min(1, (this.stateTimer ?? 0) / this.windupTargetDur);
      BossUtil.drawDangerZone(ctx, bx + this.facing * 20, gy, 40, 32, prog, 'PURPLE');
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

      // 多層斬撃リボン（世界座標）
      for (let a = 0; a < 6; a++) {
        const rib = this.bladeRibbons[a];
        if (rib.length < 2) continue;
        for (let i = 1; i < rib.length; i++) {
          const prev = rib[i - 1];
          const cur = rib[i];
          const alpha = clamp(cur.life / 10, 0, 1);
          ctx.save();
          ctx.globalAlpha = alpha * 0.44;
          ctx.fillStyle = a % 3 === 1 ? '#ff3388' : '#d946ef';
          ctx.beginPath();
          ctx.moveTo(prev.mx, prev.my);
          ctx.lineTo(prev.tx, prev.ty);
          ctx.lineTo(cur.tx, cur.ty);
          ctx.lineTo(cur.mx, cur.my);
          ctx.closePath();
          ctx.fill();

          ctx.globalAlpha = alpha * 0.85;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(prev.tx, prev.ty);
          ctx.lineTo(cur.tx, cur.ty);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 剛体残像（控えめにシルエットのみ）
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
        for (let i = 0; i < 2; i++) {
          const bSpr = [sp.greatBlade, sp.curvedBlade][i];
          ctx.save();
          ctx.translate(Math.round(ai.armHands[i].x), Math.round(ai.armHands[i].y));
          ctx.rotate(ai.weaponRots[i]);
          ctx.drawImage(bSpr, -Math.floor(bSpr.width / 2), -17);
          ctx.restore();
        }
        ctx.restore();
      }

      if (gameState !== 'MOVIE' || this.movieAlpha > 0.02) {
        const drop = Math.round(this.bodyDropY - this.jumpY);
        const hipY = gy - REST_HIP_H + drop;
        const hipShiftX = Math.round(Math.sin(this.torsoTilt) * 6);
        const recordRibbon =
          this.state === 'ATTACK' &&
          ['P1_SIX_ARM_FLURRY', 'P1_ANTI_AIR_SWEEP', 'P1_HEAVEN_SLAM', 'P1_WHIRLWIND_RESET'].includes(this.currentPattern);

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
              : this.state === 'ATTACK' && (this.currentPattern === 'P1_ROAR_SHOCKWAVE' || this.currentPattern === 'P1_HEAVEN_SLAM')
                ? 1.1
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
          const showBackBlade = gameState !== 'MOVIE' || this.movieEquipped[i + 3];
          this.drawArm(
            ctx,
            sp,
            i + 3,
            backShoulders[i].lx,
            backShoulders[i].ly,
            this.armHands[i + 3].x,
            this.armHands[i + 3].y,
            this.weaponRots[i + 3],
            recordRibbon,
            showBackBlade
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
          const showFrontBlade = gameState !== 'MOVIE' || this.movieEquipped[i];
          this.drawArm(
            ctx,
            sp,
            i,
            frontShoulders[i].lx,
            frontShoulders[i].ly,
            this.armHands[i].x,
            this.armHands[i].y,
            this.weaponRots[i],
            recordRibbon,
            showFrontBlade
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
        this.drawArm(
          ctx,
          sp,
          3,
          backShoulders[0].lx,
          backShoulders[0].ly,
          this.armHands[3].x,
          this.armHands[3].y,
          this.weaponRots[3],
          recordRibbon,
          gameState !== 'MOVIE' || this.movieEquipped[3]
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
        this.drawArm(
          ctx,
          sp,
          0,
          frontShoulders[0].lx,
          frontShoulders[0].ly,
          this.armHands[0].x,
          this.armHands[0].y,
          this.weaponRots[0],
          recordRibbon,
          gameState !== 'MOVIE' || this.movieEquipped[0]
        );
        ctx.save();
        ctx.translate(Math.round(frontShoulders[0].lx), Math.round(frontShoulders[0].ly));
        ctx.rotate(this.torsoTilt);
        ctx.scale(this.bodyScaleX, this.bodyScaleY);
        ctx.drawImage(sp.pauldron, -27, -24);
        ctx.restore();

        ctx.restore();

        if (gameState === 'BATTLE' && this.state === 'WINDUP') {
          const prog = Math.min(1, (this.stateTimer ?? 0) / Math.max(1, this.windupTargetDur));
          const tx = this.x + this.facing * 48;
          const ty = gy - 110 + drop;
          BossUtil.drawTelegraphRing(ctx, tx, ty, prog, this.currentTone);
          BossUtil.drawWindupCross(ctx, tx, ty, this.currentTone);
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
    } else {
      // --------------------- P2 本体描画（八頭身・6腕の黒き武神） ---------------------
      for (const cl of this.clones) {
        this.drawP2Sovereign(ctx, cl.x, cl.y, cl.facing, 'stand', 'SLASH_R', false, 'REST', cl.hitFlash > 0, 0.72, '#a855f7');
        const cw = 26;
        ctx.fillStyle = '#120820';
        ctx.fillRect(Math.round(cl.x - cw / 2), Math.round(cl.y - 54), cw, 3);
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(Math.round(cl.x - cw / 2), Math.round(cl.y - 54), Math.round(cw * (cl.hp / cl.maxHp)), 3);
      }

      for (const ai of this.afterimages) {
        this.drawP2Sovereign(ctx, ai.x, ai.y, ai.facing, ai.pose, this.katanaPose, this.foldOpened, this.lowerPose, false, ai.alpha * 0.45, '#9333ea');
      }

      if (this.armedWaveTimer > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.armedWaveTimer / 8) * 0.92;
        ctx.translate(bx - this.facing * 12, Math.round(this.y) - 48);
        ctx.scale(this.facing, 1);
        ctx.rotate(this.armedAngle);
        ctx.drawImage(sp.giantArm, -23, -16);
        ctx.restore();
      }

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
        const prog = Math.min(1, (this.stateTimer ?? 0) / Math.max(1, this.windupTargetDur));
        const tx = this.x + this.facing * 16;
        const ty = this.y - 34;
        BossUtil.drawTelegraphRing(ctx, tx, ty, prog, this.currentTone);
        BossUtil.drawWindupCross(ctx, tx, ty, this.currentTone);
      }
    }

    // 2. 浮遊剣＆剣波描画
    for (const fs of this.floatingSwords) {
      ctx.save();
      ctx.translate(Math.round(fs.x), Math.round(fs.y));
      ctx.rotate(fs.ang + Math.PI / 2);
      ctx.fillStyle = fs.reflected ? '#66ffff' : '#d946ef';
      ctx.fillRect(-2, -12, 4, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -10, 2, 18);
      ctx.restore();
    }

    for (const w of this.waves) {
      const wx = Math.round(w.x);
      const wy = Math.round(w.y);
      const dir = w.vx >= 0 ? 1 : -1;
      ctx.fillStyle = w.reflected ? '#66ffff' : w.isCloneShot ? '#a855f7' : '#e879f9';
      ctx.beginPath();
      ctx.moveTo(wx + dir * 10, wy);
      ctx.lineTo(wx - dir * 8, wy - 19);
      ctx.lineTo(wx, wy);
      ctx.lineTo(wx - dir * 8, wy + 17);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wx - 2, wy - 7, 4, 14);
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
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(px), Math.round(py));
    ctx.scale(facing, 1);
    if (flash) ctx.filter = 'brightness(1.9)';

    const baseSpr =
      pose === 'crouch' ? s2.crouch : pose === 'leap' ? s2.leap : pose === 'kneel' ? s2.kneel : s2.stand;
    const yDrop = pose === 'crouch' ? 6 : pose === 'kneel' ? 14 : 0;
    const breathOff = pose === 'stand' ? Math.sin((this.breathPhase ?? 0) * 1.4) * 1 : 0;

    if (!auraColor) {
      ctx.fillStyle = 'rgba(147, 51, 234, 0.25)';
      ctx.fillRect(-12, -3, 24, 3);
    }

    // 1. 奥側の日本刀腕（ドット腕パーツ＋日本刀）
    ctx.save();
    const kBackRot =
      katanaPose === 'SHEATHE'
        ? -2.1
        : katanaPose === 'OVERHEAD'
          ? -2.7
          : katanaPose === 'SLASH_L'
            ? 1.5
            : katanaPose === 'SLASH_R'
              ? -0.9
              : katanaPose === 'PARRY'
                ? 0.45
                : 2.3;
    ctx.translate(-3, Math.round(-36 + yDrop + breathOff));
    ctx.drawImage(s2.katanaArm, -3, -1);
    ctx.translate(1, 10);
    ctx.rotate(kBackRot);
    ctx.drawImage(s2.katana, -4, -24);
    ctx.restore();

    // 2. 下腕2本（すべて精密ドットパーツ）
    ctx.save();
    const dyL = Math.round(-29 + yDrop + breathOff);
    if (lowerPose === 'REST') {
      ctx.drawImage(s2.restArms, -9, dyL - 2);
    } else if (lowerPose === 'PUNCH_WIND') {
      ctx.drawImage(s2.punchWindArm, -10, dyL - 3);
    } else if (lowerPose === 'PUNCH_THRUST') {
      ctx.drawImage(s2.punchThrustArm, 2, dyL - 4);
    } else if (lowerPose === 'GRAB') {
      ctx.drawImage(s2.grabArms, 2, dyL - 5);
    } else if (lowerPose === 'SEAL') {
      ctx.drawImage(s2.sealArm, 1, dyL - 5);
    }
    ctx.restore();

    // 3. 八頭身メインシルエット
    ctx.drawImage(baseSpr, -Math.floor(baseSpr.width / 2), -baseSpr.height);

    // 4. 胸前の腕組み腕2本（ドットパーツ）
    if (!foldOpened && pose !== 'kneel') {
      ctx.drawImage(s2.foldedArms, -7, Math.round(-35 + yDrop + breathOff));
    } else if (foldOpened) {
      ctx.drawImage(s2.openedArms, -15, Math.round(-36 + yDrop + breathOff));
    }

    // 5. 手前側の日本刀腕（ドット腕パーツ＋日本刀）
    ctx.save();
    const kFrontRot =
      katanaPose === 'SHEATHE'
        ? -2.35
        : katanaPose === 'OVERHEAD'
          ? -2.9
          : katanaPose === 'SLASH_R'
            ? 1.65
            : katanaPose === 'SLASH_L'
              ? -0.75
              : katanaPose === 'AIR'
                ? 1.9
                : katanaPose === 'PARRY'
                  ? 0.25
                  : 2.55;
    ctx.translate(4, Math.round(-35 + yDrop + breathOff));
    ctx.drawImage(s2.katanaArm, -3, -1);
    ctx.translate(0, 10);
    ctx.rotate(kFrontRot);
    ctx.drawImage(s2.katana, -4, -24);
    ctx.restore();

    ctx.restore();
  },
};
