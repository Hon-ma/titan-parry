import { BossRecord, DepthLevel, DepthUnlockRule, MapNodeKind } from './types';

export interface BossCurse {
  name: string;
  effect: string;
  /** Number of flasks sealed during battle (e.g., Ruins depth II: 1, future depth III: 2) */
  flaskPenalty?: number;
}

export interface MapNodeDossier {
  nodeIndex: number;
  parentNodeIndex: number | null;
  kind: MapNodeKind;
  bossIndex: number | null;
  bossId: string | null;
  bossName?: string;
  maxHp?: number;
  nodeName: string;
  shortLabel?: string;
  regionLabel: string;
  englishSub: string;
  accentColor: string;
  p2Color: string;
  loreDesc: string;
  lockedTitle?: string;
  lockedDesc?: string;
  postureValue?: string;
  strategyTip?: string;
  depth?: DepthLevel;
  isBranch?: boolean;
  curse?: BossCurse;
  unlockRule?: DepthUnlockRule;
  /** True while this boss/node is still in development (hidden in normal play, unlocked in Developer Mode). Remove or set false to publish. */
  inDevelopment?: boolean;
}

export const MAP_NODE_DOSSIERS: MapNodeDossier[] = [
  {
    nodeIndex: 0,
    parentNodeIndex: null,
    kind: 'FACILITY',
    bossIndex: null,
    bossId: null,
    nodeName: '討伐団の前線砦',
    shortLabel: '砦',
    regionLabel: '西岸・旅立ちの拠点',
    englishSub: 'VANGUARD OUTPOST',
    accentColor: '#e8b84b',
    p2Color: '#ffe088',
    loreDesc:
      '外縁の荒海を臨む断崖に築かれた、討伐団最古の前線営舎。かつて大陸を蹂躙した五柱の巨像を観測するため、夜を徹して篝火が焚かれ続けている。',
    unlockRule: { type: 'MAIN_PROGRESSION' },
  },
  {
    nodeIndex: 1,
    parentNodeIndex: 0,
    kind: 'BOSS',
    bossIndex: 0,
    bossId: 'volcanos',
    bossName: '深淵の鉄巨人 ヴォルカノス',
    maxHp: 5800,
    nodeName: '古代遺跡',
    shortLabel: '遺跡',
    regionLabel: '蒼焔の石碑群',
    englishSub: 'ANCIENT COLOSSUS',
    accentColor: '#44bbff',
    p2Color: '#ff5533',
    loreDesc:
      '忘却された王国の聖堂跡に佇む、黒鉄と蒼い魔紋で鋳造された巨大兵器。主を失ってなお、侵入者を焼き払う守護の誓約だけを刻み続けている。',
    postureValue: '170 / 210',
    strategyTip:
      '重い振り下ろし（黄）は [C] のジャストパリィで大きく体幹を削れる。赤い衝撃波や連続叩きつけは [Shift] 回避か [X] ワイヤーで背後へ抜け、隙に溜め斬りを狙おう。',
    depth: 1,
    unlockRule: { type: 'MAIN_PROGRESSION' },
  },
  {
    nodeIndex: 2,
    parentNodeIndex: 1,
    kind: 'BOSS',
    bossIndex: 1,
    bossId: 'slime',
    bossName: '崩食の粘液王 ゲル・アビス',
    maxHp: 5400,
    nodeName: '水没の廃都',
    shortLabel: '廃都',
    regionLabel: '崩落した旧市街',
    englishSub: 'GIANT SLIME',
    accentColor: '#33eeaa',
    p2Color: '#55ff66',
    loreDesc:
      '沈みゆく旧都の鉄骨と瓦礫をその身に喰らい、際限なく膨張した深淵の粘液塊。濁った翠の体腔の奥では、奪われた都市の核が冷たく脈動している。',
    postureValue: '125 / 155',
    strategyTip:
      '通常の斬撃は外殻に吸われやすい。溜め斬り（Space長押し）、[C] ジャスガ、分裂個体の弾き返しで体幹を砕き、露出した緑核へ追撃を叩き込もう。',
    depth: 1,
    unlockRule: { type: 'MAIN_PROGRESSION' },
  },
  {
    nodeIndex: 3,
    parentNodeIndex: 2,
    kind: 'BOSS',
    bossIndex: 2,
    bossId: 'sandworm',
    bossName: '砂漠の穿孔王 デザート・イーター',
    maxHp: 8200,
    nodeName: '灼熱砂漠',
    shortLabel: '砂漠',
    regionLabel: '黄金の穿孔峡谷',
    englishSub: 'SANDWORM',
    accentColor: '#eeaa44',
    p2Color: '#ff3322',
    loreDesc:
      '太古より黄金の砂海を穿ち、大顎の響きだけで旅団を飲み込んできた砂漠の覇王。甲殻の隙間から噴き出す灼熱の蒸気は、近づく者の視界すら焼き切る。',
    postureValue: '240 / 220',
    strategyTip:
      '地中潜行からの突進と大顎咬みつきは予兆を見極めてジャストパリィが有効。第2形態の熱暴走中は砂柱と多段強襲が激化するため、空中ワイヤー [X] で高所へ逃がすのも重要。',
    depth: 1,
    unlockRule: { type: 'MAIN_PROGRESSION' },
  },
  {
    nodeIndex: 4,
    parentNodeIndex: 3,
    kind: 'BOSS',
    bossIndex: 3,
    bossId: 'nature',
    bossName: '自然魔導生命体 エルダ・コア',
    maxHp: 10000,
    nodeName: '聖域の森',
    shortLabel: '聖域',
    regionLabel: '世界樹の翠壇',
    englishSub: 'CELESTIAL FLORA',
    accentColor: '#3cf2a6',
    p2Color: '#48ddff',
    loreDesc:
      '聖域の最奥、蒼翠の満月の下で世界樹の魔力を吸い上げて開花した星辰花。優雅に揺らぐ六本の茨蔓と光を宿す結晶核は、触れる命を養分へと還す。',
    postureValue: '210',
    strategyTip:
      '黄色い魔導弾や大メテオは [C] パリィで跳ね返して大ダメージと墜落を奪える。HP45%以下で本体と蒼核が分離した後は2体連携（棘蔓捕縛＋狙撃）に注意し、[Space] 連打で素早く脱出しよう。',
    depth: 1,
    unlockRule: { type: 'MAIN_PROGRESSION' },
  },
  {
    nodeIndex: 5,
    parentNodeIndex: 4,
    kind: 'BOSS',
    bossIndex: 4,
    bossId: 'ashura',
    bossName: '修羅の魔神 ダークアシュラ',
    maxHp: 12000,
    nodeName: '修羅の霊峰',
    shortLabel: '霊峰',
    regionLabel: '紫電の魔境祭壇',
    englishSub: 'DARK ASHURA',
    accentColor: '#cc55ff',
    p2Color: '#ff3388',
    loreDesc:
      '大陸北西の霊峰に封印された、六腕六刀を振るう最強格の修羅。第1形態は13の魔技と離脱連撃で空間を制圧し、血戦の果てには漆黒の八頭身武神へと凝縮して途切れぬ剣戟と達人の見切りを叩き込む。',
    postureValue: '240 / 300',
    strategyTip:
      'P1は懐張り付きに「六臂払い（赤）」が飛ぶため注意。P2の刺さった大太刀（赤爆発）と太雷「紫電天雷（赤）」は即回避、飛来する捕縛腕（黄）は[C]で弾き返せ（捕まると[Space]6回／双腕15回で脱出）。全攻撃の5%で「崩し」→神速居合の切り返しが来るため直後のジャスガに備えよう。',
    unlockRule: { type: 'MAIN_PROGRESSION' },
  },
  {
    nodeIndex: 6,
    parentNodeIndex: 1,
    kind: 'BOSS',
    bossIndex: 5,
    bossId: 'seraphion',
    bossName: '遺構の双刃機神 セラフィオン',
    maxHp: 8500,
    nodeName: '古代遺跡·深層',
    shortLabel: '遺跡·深II',
    regionLabel: '双刃の遺構祭壇',
    englishSub: 'ANCIENT TWIN-BLADE SERAPH',
    accentColor: '#66eeff',
    p2Color: '#ffe078',
    loreDesc:
      '古代遺跡の地下祭壇、ヴォルカノスの奥に封じられていた双晶大剣の守護機神。左右の刃に宿す三色オーラの切り替え、下半身クリスタルを撃ち込む物理壁、順次飛来する回転双刃とファンネル連携で侵入者を試す孤高の決闘機神。',
    lockedTitle: '？？？·深層の守護機神',
    lockedDesc:
      '濃霧の奥に静かな蒼光の気配が揺らいでいる。まだ道は繋がっていないが、自然魔導生命体 エルダ・コアを退けることで封印が解かれるようだ。',
    postureValue: '195 / 240',
    strategyTip:
      '左右の刃は黄（[C]パリィ可）・赤（回避必須）・紫（ガード崩し）の三色に切り替わる。高所照準からの結晶壁落としと床放電（ワイヤー退避）はいずれも赤攻撃のため即回避を。順次投げられるブーメラン刃と第2形態の黄色ファンネルビームはパリィで体幹削り・ファンネル停止の好機になる。',
    depth: 2,
    isBranch: true,
    curse: {
      name: '遺跡の呪い',
      effect: '持てる聖杯瓶 -1',
      flaskPenalty: 1,
    },
    unlockRule: {
      type: 'BOSS_CONDITION',
      prereqBossId: 'nature',
      conditionType: 'CLEARED',
      label: '自然魔導生命体 エルダ・コアの撃破',
    },
  },
  {
    nodeIndex: 7,
    parentNodeIndex: 2,
    kind: 'BOSS',
    bossIndex: 6,
    bossId: 'gar_scheltzer',
    bossName: '重殻の砲戦蝸牛 ガル・シェルツァー',
    maxHp: 8800,
    nodeName: '水没の廃都·深層',
    shortLabel: '廃都·深II',
    regionLabel: '錆鉄の沈没砲壕',
    englishSub: 'IRONCLAD TANK SNAIL',
    accentColor: '#3ee8a8',
    p2Color: '#ffaa44',
    loreDesc:
      '水没した廃都の最奥、沈んだ砲壕の泥濘を這い回る赤錆の戦車殻を背負った巨大蝸牛。暗鉄の履帯と長大な主砲、蒼緑に発光する触角と粘液を纏って進軍する。',
    lockedTitle: '？？？·沈没砲壕の重殻獣',
    lockedDesc:
      '濁った水底から重い履帯の軋みと低い機関音が響いている。まだ道は繋がっていないが、自然魔導生命体 エルダ・コアを退けることで封印が解かれるようだ。',
    postureValue: '185',
    strategyTip:
      '現在は造形と歩行モーションの先行確認フェーズです。攻撃パターンや「廃都の呪い（スタミナ回復速度低下）」、第2形態の総力砲撃戦は次フェーズで実装予定です。',
    depth: 2,
    isBranch: true,
    inDevelopment: true,
    unlockRule: {
      type: 'BOSS_CONDITION',
      prereqBossId: 'nature',
      conditionType: 'CLEARED',
      label: '自然魔導生命体 エルダ・コアの撃破',
    },
  },
];

export function isDossierVisible(dossier: MapNodeDossier | undefined, devMode: boolean): boolean {
  if (!dossier) return false;
  return devMode || !dossier.inDevelopment;
}

export function getVisibleNodeDossiers(devMode: boolean): MapNodeDossier[] {
  return MAP_NODE_DOSSIERS.filter((d) => isDossierVisible(d, devMode));
}

export function getNodeDossier(nodeIndex: number): MapNodeDossier {
  return MAP_NODE_DOSSIERS.find((d) => d.nodeIndex === nodeIndex) ?? MAP_NODE_DOSSIERS[0];
}

export function getBossDossierByBossIndex(bossIndex: number): MapNodeDossier {
  return MAP_NODE_DOSSIERS.find((d) => d.bossIndex === bossIndex) ?? MAP_NODE_DOSSIERS[1];
}

export function getBossDossierByBossId(bossId: string): MapNodeDossier | undefined {
  return MAP_NODE_DOSSIERS.find((d) => d.bossId === bossId);
}

export function formatDepthRoman(depth?: DepthLevel): string {
  if (depth === 3) return 'III';
  if (depth === 2) return 'II';
  return 'I';
}

export function getChildBranchDossiers(parentNodeIndex: number): MapNodeDossier[] {
  return MAP_NODE_DOSSIERS.filter((d) => d.isBranch && d.parentNodeIndex === parentNodeIndex);
}

export function getMainRouteAncestorNodeIndex(nodeIndex: number): number {
  let cur = getNodeDossier(nodeIndex);
  let guard = 0;
  while (cur.isBranch && cur.parentNodeIndex !== null && guard < 8) {
    cur = getNodeDossier(cur.parentNodeIndex);
    guard++;
  }
  return cur.nodeIndex;
}

export function evaluateDepthUnlock(
  rule: DepthUnlockRule | undefined,
  records: Record<string, BossRecord>
): boolean {
  if (!rule || rule.type === 'MAIN_PROGRESSION') return true;
  const rec = records[rule.prereqBossId];
  if (!rec || !rec.cleared) return false;
  switch (rule.conditionType) {
    case 'CLEARED':
      return true;
    case 'RANK_S':
      return rec.rank === 'S';
    case 'MIN_FLASKS':
      return (rec.bestFlasksLeft ?? 0) >= (rule.threshold ?? 1);
    case 'MIN_PARRIES':
      return (rec.bestParries ?? 0) >= (rule.threshold ?? 1);
    case 'NO_DAMAGE':
      return Boolean(rec.noDamageCleared);
    default:
      return false;
  }
}

export function formatUnlockRuleProgress(
  rule: DepthUnlockRule,
  records: Record<string, BossRecord>
): string {
  if (rule.type !== 'BOSS_CONDITION') return '解放済み';
  const rec = records[rule.prereqBossId];
  if (!rec || !rec.cleared) return '未討伐';
  switch (rule.conditionType) {
    case 'MIN_PARRIES':
      return `最多パリィ ${rec.bestParries ?? 0}回 / ${rule.threshold ?? 1}回`;
    case 'MIN_FLASKS':
      return `最多残瓶 ${rec.bestFlasksLeft ?? 0}個 / ${rule.threshold ?? 1}個`;
    case 'NO_DAMAGE':
      return rec.noDamageCleared ? '無傷討伐 達成' : `RANK ${rec.rank}（未達）`;
    case 'CLEARED':
    case 'RANK_S':
    default:
      return `RANK ${rec.rank} (${rec.time.toFixed(1)}s)`;
  }
}
