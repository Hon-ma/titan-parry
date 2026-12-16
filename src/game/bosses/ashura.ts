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
  P1_DEMON_RUSH: 'YELLOW',
  P1_BLADE_BARRAGE: 'YELLOW',
  P1_ASHURA_THUNDER: 'RED',
  P1_GRAVITY_PALM: 'RED',
  P1_FLOOR_SPEARS: 'RED',
  P1_CROSS_SEAL: 'RED',
  P1_ROAR_SHOCKWAVE: 'RED',
};

const P1_SWORD_SKILLS = new Set([
  'P1_SIX_ARM_FLURRY',
  'P1_GROUND_WAVE',
  'P1_ANTI_AIR_SWEEP',
  'P1_HEAVEN_SLAM',
  'P1_DEMON_RUSH',
  'P1_CROSS_SEAL',
]);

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
}

interface ThunderPillar {
  x: number;
  dmg?: number;
  timer: number;
  hitDone: boolean;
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
  heavenBlasts: HeavenBlastZone[];
  roarRings: Array<{ r: number; maxR: number; hitDone: boolean }>;
  clones: AshuraClone[];
  afterimages: AfterimageGhost[];
  getP1DamageMult(): number;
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
    this.y = GY();
    this.jumpY = 0;
    this.state = 'IDLE';
    this.stateTimer = 0;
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
      return { x: this.x, y: this.y - 24 };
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
    this._maxPosture = this.phase === 2 ? 280 : 240;
    this._postureDelay = 240;
    this._posture = Math.min(this._maxPosture, (this._posture ?? 0) + amount);
    if (this._posture >= this._maxPosture) {
      this._posture = 0;
      this._fatalTaken = false;
      this.comboLeft = 0;
      this.flameSwordAura = false;
      this.auraChargeTimer = 0;
      this.p2ChainQueue = [];
      this.armedWaveTimer = 0;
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
          const recallStart = 234 + row * 6 + Math.floor(Math.random() * 5);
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
    this.stateTimer = Math.max(this.stateTimer ?? 0, this.phase === 2 ? 78 : 232);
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
      this.flameSwordAura = false;
      this.auraChargeTimer = 0;
      this.staggerSwords = [];
      this.unblockableStreak = 0;
      this.p2ChainQueue = [];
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
      this.flameSwordAura = false;
      this.staggerSwords = [];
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
    else if (this.currentPattern === 'P1_HEAVEN_SLAM') gain = 46;
    else if (this.currentPattern === 'P1_DEMON_RUSH') {
      gain = 42;
      this.vx = -this.facing * 2.4;
    } else if (this.currentPattern === 'P2_ZANREI') gain = 58;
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
          'P1_FLOOR_SPEARS',
          'P1_ROAR_SHOCKWAVE',
          'P1_ASHURA_THUNDER',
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
        if (pool.length === 0) pool = ['P1_SIX_ARM_FLURRY', 'P1_GROUND_WAVE', 'P1_DEMON_RUSH', 'P1_BLADE_BARRAGE'];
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
    this.recentPatterns = [...this.recentPatterns, pick].slice(-3);
    this.state = 'WINDUP';
    this.stateTimer = 0;

    const tone = (this.phase === 1 ? P1_TONES[pick] : P2_TONES[pick]) ?? 'YELLOW';
    this.currentTone = tone;
    if (tone === 'YELLOW') this.unblockableStreak = 0;
    else this.unblockableStreak++;

    this.zanreiDelayMode = pick === 'P2_ZANREI' && Math.random() < 0.42;

    if (pick === 'P1_SIX_ARM_FLURRY') {
      const count = 3 + Math.floor(Math.random() * 4);
      this.comboTotal = count;
      this.comboLeft = count;
    } else if (pick === 'P2_ROKUKAI') {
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

    if (!this.flameSwordAura) {
      if (pick === 'P2_SHURA_OKURI') {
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
    const isRitualFastSpin =
      this.phase === 1 &&
      (this.state === 'WINDUP' || this.state === 'ATTACK') &&
      (this.currentPattern === 'P1_ASHURA_THUNDER' || this.currentPattern === 'P1_ROAR_SHOCKWAVE');
    this.haloAngle +=
      (isRitualFastSpin ? 0.11 : this.state === 'ATTACK' ? 0.055 : this.state === 'STAGGER' ? 0.008 : 0.018) * dt;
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
      this.flameSwordAura = false;
      this.auraChargeTimer = 0;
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
      if (t > (p2 ? 88 : 272)) {
        this.staggerSwords = [];
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'WINDUP') {
      if (this.auraChargeTimer > 0) {
        this.p2Pose = 'stand';
      } else {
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
      }
    } else if (this.state === 'ATTACK') {
      this.updateAttack(dt, t, player);
    } else if (this.state === 'RECOVER') {
      this.flameSwordAura = false;
      this.auraChargeTimer = 0;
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

    const chipMult = this.getP1DamageMult();
    const swordMult = (this.flameSwordAura ? 1.5 : 1) * chipMult;

    // ---------------------- PHASE 1 ATTACKS (11種) ----------------------
    if (pat === 'P1_SIX_ARM_FLURRY') {
      const total = this.comboTotal ?? 4;
      const left = this.comboLeft ?? 1;
      const beat = left === 1 ? 3 : (total - left) % 3;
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
        if (beat === 0) {
          Effects.addSlash(sx, GY() - 82, baseA + (this.facing > 0 ? 0.18 : -0.18), 80, 2.3, this.flameSwordAura ? '#f97316' : '#d946ef', true, 'CRESCENT', 15);
        } else if (beat === 1) {
          Effects.addSlash(sx, GY() - 94, baseA + (this.facing > 0 ? -0.26 : 0.26), 84, 2.35, this.flameSwordAura ? '#ef4444' : '#ff3388', true, 'CRESCENT', 15);
        } else if (beat === 2) {
          Effects.addSlash(sx, GY() - 74, baseA + (this.facing > 0 ? -0.42 : 0.42), 78, 2.2, this.flameSwordAura ? '#f97316' : '#e879f9', true, 'CRESCENT', 14);
        } else {
          Effects.addSlash(sx + this.facing * 8, GY() - 86, baseA + 0.36, 92, 2.45, this.flameSwordAura ? '#ef4444' : '#ff3388', true, 'CRESCENT', 16);
          Effects.addSlash(sx + this.facing * 8, GY() - 86, baseA - 0.36, 92, 2.45, this.flameSwordAura ? '#f97316' : '#d946ef', true, 'CRESCENT', 16);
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
        if (fs.delay > 9) {
          fs.ang = Math.atan2(player.y - 12 - fs.y, player.x - fs.x);
        }
        if (fs.delay <= 0) {
          fs.launched = true;
          const spd = 7.2;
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
            player.receiveAttack(fs.dmg ?? 30, fs.vx > 0 ? 1 : -1, tipX, tipY, true, this, () => {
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
      if (th.timer >= 24 && th.timer < 30) {
        if (!th.hitDone && Math.abs(player.x - th.x) < 18) {
          th.hitDone = true;
          player.receiveAttack(th.dmg ?? 30, player.x < th.x ? -1 : 1, th.x, player.y - 10, false, this);
        }
        if (th.timer - dt < 24) {
          Sound.bossSlam();
          Effects.shakeMag = Math.max(Effects.shakeMag, 4.8);
          this.thunderCmdSide = 1 - this.thunderCmdSide;
          this.thunderCmdTimer = 8;
          this.spawnFloorImpact(th.x, 1, '#e879f9');
          Effects.addShockwave(th.x, GY(), '#e879f9', 54, 2.5);
          for (let k = 0; k < 6; k++) {
            Effects.addSparkLine(th.x, GY() - 6, -Math.PI * 0.15 - Math.random() * Math.PI * 0.7, 18 + Math.random() * 14, k % 2 === 0 ? '#ffffff' : '#d946ef');
          }
        }
      }
      if (th.timer >= 36) this.thunders.splice(i, 1);
    }

    for (let i = this.fissures.length - 1; i >= 0; i--) {
      const fw: FissureWave = this.fissures[i];
      fw.x += fw.vx * dt;
      fw.life -= dt;
      if (Math.random() < 0.6) {
        Effects.spawnParticles(fw.x + (Math.random() - 0.5) * 14, GY() - 4, Math.random() < 0.5 ? '#ff3388' : '#e879f9', 1, 2.4, 1.8, -0.05);
      }
      if (fw.hitCd > 0) fw.hitCd -= dt;
      if (fw.hitCd <= 0 && Math.abs(player.x - fw.x) < 18 && player.y >= GY() - 24) {
        fw.hitCd = 20;
        player.receiveAttack(24, fw.vx > 0 ? 1 : -1, fw.x, GY() - 10, false, this);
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
        // 狂乱系溜め：6腕を左右非対称に後方へ巻き込む
        snapScale = 0.34;
        tgtDrop = 4;
        tgtTilt = 0.14;
        tgtHands = [
          { x: -48, y: hipBase - 98 },
          { x: -62, y: hipBase - 18 },
          { x: -54, y: hipBase + 12 },
          { x: 62, y: hipBase - 102 },
          { x: 74, y: hipBase - 46 },
          { x: 66, y: hipBase + 8 },
        ];
        tgtRots = [3.35, 1.05, 0.82, -3.25, -2.5, -0.9];
        tgtFlips = [false, true, true, false, false, false];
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
      }
    } else if (this.state === 'ATTACK') {
      if (pat === 'P1_SIX_ARM_FLURRY') {
        // 狂乱連撃：奥側3腕も含む全6腕が毎段非対称・斬撃方向に刃を合わせて襲う（3〜6段）
        const total = this.comboTotal ?? 4;
        const left = this.comboLeft ?? 1;
        const beat = left === 1 ? 3 : (total - left) % 3;
        snapScale = 0.44;
        tgtDrop = 4;
        tgtTilt = -0.2;
        if (beat === 0) {
          // 1段目：前主腕(0)袈裟斬り下げ＋奥下腕(5)低位なぎ払い
          tgtHands = [
            { x: -96, y: hipBase - 14 },
            { x: -74, y: hipBase - 96 },
            { x: -64, y: hipBase + 8 },
            { x: 56, y: hipBase - 96 },
            { x: 72, y: hipBase - 46 },
            { x: -12, y: hipBase + 14 },
          ];
          tgtRots = [1.18, 2.6, 0.82, -2.85, -2.35, 1.38];
          tgtFlips = [false, true, true, false, false, false];
        } else if (beat === 1) {
          // 2段目：前中腕(1)逆袈裟斬り上げ＋奥上腕(3)頭上振り下ろし
          tgtHands = [
            { x: -58, y: hipBase - 98 },
            { x: -96, y: hipBase - 96 },
            { x: -68, y: hipBase + 6 },
            { x: -18, y: hipBase - 92 },
            { x: 78, y: hipBase - 48 },
            { x: 68, y: hipBase + 4 },
          ];
          tgtRots = [3.12, 2.38, 0.9, 1.32, -2.25, -0.95];
          tgtFlips = [false, true, true, false, false, false];
        } else if (beat === 2) {
          // 3段目：前下腕(2)斬り上げ＋奥中腕(4)高速突き切り
          tgtHands = [
            { x: -82, y: hipBase - 78 },
            { x: -72, y: hipBase - 14 },
            { x: -88, y: hipBase - 46 },
            { x: 64, y: hipBase - 84 },
            { x: -16, y: hipBase - 44 },
            { x: 70, y: hipBase + 4 },
          ];
          tgtRots = [2.85, 0.95, 2.22, -2.85, 1.55, -0.9];
          tgtFlips = [false, true, true, false, false, false];
        } else {
          // フィニッシュ段：前上・中＋奥上・中の4腕交差挟み撃ちフィニッシュ
          tgtHands = [
            { x: -98, y: hipBase - 18 },
            { x: -94, y: hipBase - 96 },
            { x: -78, y: hipBase + 8 },
            { x: -16, y: hipBase - 24 },
            { x: -14, y: hipBase - 92 },
            { x: 66, y: hipBase + 6 },
          ];
          tgtRots = [1.22, 2.25, 1.15, 1.3, 2.15, -0.88];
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

    // 1b. 地割れマグマ刃柱（fissures）
    for (const fw of this.fissures) {
      const fx = Math.round(fw.x);
      const pulse = 0.75 + 0.25 * Math.sin(fw.life * 0.65);
      const spireH = Math.round(24 + 8 * Math.sin(fw.life * 0.45));
      ctx.save();
      ctx.fillStyle = '#0c0518';
      ctx.fillRect(fx - 13, gy - 4, 26, 6);
      ctx.fillStyle = '#9333ea';
      ctx.fillRect(fx - 10, gy - 3, 20, 3);
      // 3本の鋭利な紫電マグマ刃柱
      ctx.fillStyle = '#1b072e';
      ctx.beginPath();
      ctx.moveTo(fx - 10, gy);
      ctx.lineTo(fx - 5, gy - Math.round(spireH * 0.72));
      ctx.lineTo(fx - 1, gy - spireH - 4);
      ctx.lineTo(fx + 5, gy - Math.round(spireH * 0.78));
      ctx.lineTo(fx + 10, gy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.moveTo(fx - 7, gy);
      ctx.lineTo(fx - 4, gy - Math.round(spireH * 0.62));
      ctx.lineTo(fx, gy - spireH);
      ctx.lineTo(fx + 4, gy - Math.round(spireH * 0.66));
      ctx.lineTo(fx + 7, gy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = pulse;
      ctx.fillRect(fx - 1, gy - spireH + 2, 2, spireH - 4);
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

    // 1e. 分岐ギザギザピクセル落雷（thunders）
    for (const th of this.thunders) {
      if (th.timer < 0) continue;
      if (th.timer < 24) {
        BossUtil.drawDangerZone(ctx, th.x, gy, 24, 175, th.timer / 24, 'RED');
      } else {
        const fade = clamp(1 - (th.timer - 24) / 12, 0, 1);
        const step = Math.floor(th.timer / 2);
        const segs = 11;
        const pts: Array<{ x: number; y: number }> = [];
        for (let s = 0; s <= segs; s++) {
          const frac = s / segs;
          const jitter =
            s === 0 || s === segs
              ? 0
              : Math.sin(th.x * 0.37 + s * 2.9 + step * 3.1) * 14 + Math.cos(s * 5.3 + step * 1.7) * 5;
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
        strokeBolt(12, '#3b0764');
        strokeBolt(7, '#d946ef');
        strokeBolt(3, '#ffffff');
        // 分岐稲妻枝（3本）
        for (const bIdx of [2, 5, 8]) {
          const bp = pts[bIdx];
          const bDir = bIdx % 2 === 0 ? 1 : -1;
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y);
          ctx.lineTo(bp.x + bDir * 16, bp.y + 18);
          ctx.lineTo(bp.x + bDir * 24, bp.y + 34);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        // 落雷点の焦げ衝撃輪＆電撃クラウン
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(th.x - 10), gy - 3, 20, 3);
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(th.x), gy - 1, Math.round(14 + (1 - fade) * 14), 4, 0, 0, Math.PI * 2);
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
          if (sw.hitFlash > 0) ctx.filter = 'brightness(2.0)';
          if (isChipped) ctx.globalAlpha = 0.72;
          ctx.translate(Math.round(sw.x), Math.round(sw.y));
          ctx.rotate(sw.rot);
          ctx.drawImage(bSpr, -Math.floor(bSpr.width / 2), -17);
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

    // 2. 紫半透明の巨大召喚日本刀（3本）＆巨大三日月剣波描画
    for (const fs of this.floatingSwords) {
      const sx = Math.round(fs.x);
      const sy = Math.round(fs.y);
      ctx.save();
      if (!fs.launched) {
        // 召喚魔法陣＋発射直前ロックオン閃光（ジャスガ視認用）
        const rot = (this.breathPhase ?? 0) * 1.4 + sx * 0.05;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.strokeStyle = fs.delay <= 9 ? '#ffe055' : '#c084fc';
        ctx.lineWidth = fs.delay <= 9 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(-18, -18, 36, 36);
        ctx.restore();
        if (fs.delay <= 10) {
          const p = 1 - Math.max(0, fs.delay) / 10;
          const rRing = Math.round(44 - p * 30);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(sx, sy, rRing, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // 飛翔中の重厚な紫気流残像
        ctx.save();
        ctx.globalAlpha = 0.58;
        ctx.strokeStyle = fs.reflected ? '#66ffff' : '#a855f7';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(sx - Math.cos(fs.ang) * 76, sy - Math.sin(fs.ang) * 76);
        ctx.lineTo(sx + Math.cos(fs.ang) * 12, sy + Math.sin(fs.ang) * 12);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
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
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = fs.reflected ? '#66ffff' : '#a855f7';
      ctx.fillRect(-7, -72, 14, 156);
      // 紫半透明本体
      ctx.globalAlpha = 0.82;
      ctx.drawImage(bSpr, -26, -105);
      ctx.restore();

      // 飛翔中の切先ジャスガ閃光リング
      if (fs.launched && !fs.reflected) {
        const tipX = Math.round(fs.x + Math.cos(fs.ang) * 76);
        const tipY = Math.round(fs.y + Math.sin(fs.ang) * 76);
        ctx.strokeStyle = '#ffe055';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(tipX - 1, tipY - 5, 2, 10);
        ctx.fillRect(tipX - 5, tipY - 1, 10, 2);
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
