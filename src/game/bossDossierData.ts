import ashuraPortrait from '../assets/images/boss_ashura_portrait_1797305127187.jpg';
import naturePortrait from '../assets/images/boss_nature_portrait_1797305123649.jpg';
import sandwormPortrait from '../assets/images/boss_sandworm_portrait_1797305125214.jpg';
import slimePortrait from '../assets/images/boss_slime_portrait_1797305123498.jpg';
import volcanosPortrait from '../assets/images/boss_volcanos_portrait_1797305123789.jpg';
import { MapNodeKind } from './types';

export interface MapNodeDossier {
  nodeIndex: number;
  kind: MapNodeKind;
  bossIndex: number | null;
  bossId: string | null;
  bossName?: string;
  maxHp?: number;
  nodeName: string;
  regionLabel: string;
  englishSub: string;
  accentColor: string;
  p2Color: string;
  portraitSrc?: string;
  loreDesc: string;
  postureValue?: string;
  strategyTip?: string;
}

export const MAP_NODE_DOSSIERS: MapNodeDossier[] = [
  {
    nodeIndex: 0,
    kind: 'FACILITY',
    bossIndex: null,
    bossId: null,
    nodeName: '討伐団の前線砦',
    regionLabel: '西岸・旅立ちの拠点',
    englishSub: 'VANGUARD OUTPOST',
    accentColor: '#e8b84b',
    p2Color: '#ffe088',
    loreDesc:
      '外縁の荒海を臨む断崖に築かれた、討伐団最古の前線営舎。かつて大陸を蹂躙した五柱の巨像を観測するため、夜を徹して篝火が焚かれ続けている。',
  },
  {
    nodeIndex: 1,
    kind: 'BOSS',
    bossIndex: 0,
    bossId: 'volcanos',
    bossName: '深淵の鉄巨人 ヴォルカノス',
    maxHp: 5800,
    nodeName: '古代遺跡',
    regionLabel: '蒼焔の石碑群',
    englishSub: 'ANCIENT COLOSSUS',
    accentColor: '#44bbff',
    p2Color: '#ff5533',
    portraitSrc: volcanosPortrait,
    loreDesc:
      '忘却された王国の聖堂跡に佇む、黒鉄と蒼い魔紋で鋳造された巨大兵器。主を失ってなお、侵入者を焼き払う守護の誓約だけを刻み続けている。',
    postureValue: '170 / 210',
    strategyTip:
      '重い振り下ろし（黄）は [C] のジャストパリィで大きく体幹を削れる。赤い衝撃波や連続叩きつけは [Shift] 回避か [X] ワイヤーで背後へ抜け、隙に溜め斬りを狙おう。',
  },
  {
    nodeIndex: 2,
    kind: 'BOSS',
    bossIndex: 1,
    bossId: 'slime',
    bossName: '崩食の粘液王 ゲル・アビス',
    maxHp: 5400,
    nodeName: '水没の廃都',
    regionLabel: '崩落した旧市街',
    englishSub: 'GIANT SLIME',
    accentColor: '#33eeaa',
    p2Color: '#55ff66',
    portraitSrc: slimePortrait,
    loreDesc:
      '沈みゆく旧都の鉄骨と瓦礫をその身に喰らい、際限なく膨張した深淵の粘液塊。濁った翠の体腔の奥では、奪われた都市の核が冷たく脈動している。',
    postureValue: '125 / 155',
    strategyTip:
      '通常の斬撃は外殻に吸われやすい。溜め斬り（Space長押し）、[C] ジャスガ、分裂個体の弾き返しで体幹を砕き、露出した緑核へ追撃を叩き込もう。',
  },
  {
    nodeIndex: 3,
    kind: 'BOSS',
    bossIndex: 2,
    bossId: 'sandworm',
    bossName: '砂漠の穿孔王 デザート・イーター',
    maxHp: 8200,
    nodeName: '灼熱砂漠',
    regionLabel: '黄金の穿孔峡谷',
    englishSub: 'SANDWORM',
    accentColor: '#eeaa44',
    p2Color: '#ff3322',
    portraitSrc: sandwormPortrait,
    loreDesc:
      '太古より黄金の砂海を穿ち、大顎の響きだけで旅団を飲み込んできた砂漠の覇王。甲殻の隙間から噴き出す灼熱の蒸気は、近づく者の視界すら焼き切る。',
    postureValue: '240 / 220',
    strategyTip:
      '地中潜行からの突進と大顎咬みつきは予兆を見極めてジャストパリィが有効。第2形態の熱暴走中は砂柱と多段強襲が激化するため、空中ワイヤー [X] で高所へ逃がすのも重要。',
  },
  {
    nodeIndex: 4,
    kind: 'BOSS',
    bossIndex: 3,
    bossId: 'nature',
    bossName: '自然魔導生命体 エルダ・コア',
    maxHp: 10000,
    nodeName: '聖域の森',
    regionLabel: '世界樹の翠壇',
    englishSub: 'CELESTIAL FLORA',
    accentColor: '#3cf2a6',
    p2Color: '#48ddff',
    portraitSrc: naturePortrait,
    loreDesc:
      '聖域の最奥、蒼翠の満月の下で世界樹の魔力を吸い上げて開花した星辰花。優雅に揺らぐ六本の茨蔓と光を宿す結晶核は、触れる命を養分へと還す。',
    postureValue: '210',
    strategyTip:
      '黄色い魔導弾や大メテオは [C] パリィで跳ね返して大ダメージと墜落を奪える。HP45%以下で本体と蒼核が分離した後は2体連携（棘蔓捕縛＋狙撃）に注意し、[Space] 連打で素早く脱出しよう。',
  },
  {
    nodeIndex: 5,
    kind: 'BOSS',
    bossIndex: 4,
    bossId: 'ashura',
    bossName: '修羅の魔神 ダークアシュラ',
    maxHp: 4000,
    nodeName: '修羅の霊峰',
    regionLabel: '紫電の魔境祭壇',
    englishSub: 'DARK ASHURA',
    accentColor: '#cc55ff',
    p2Color: '#ff33cc',
    portraitSrc: ashuraPortrait,
    loreDesc:
      '大陸北西の霊峰に封印された、六腕六刀を振るう修羅の魔神。その太刀筋は音速すら置き去りにし、血戦の果てには己の巨躯をも凝縮して純粋な剣鬼へと化す。',
    postureValue: '120',
    strategyTip:
      '体幹上限が低いため、怒涛の連続斬撃を連続パリィできれば一気に体幹ブレイクできる。第2形態は小型化・超高速居合へ変化するため、動き出しと赤予兆の回避タイミングを徹底しよう。',
  },
];

export function getBossDossierByBossIndex(bossIndex: number): MapNodeDossier {
  return MAP_NODE_DOSSIERS[bossIndex + 1] ?? MAP_NODE_DOSSIERS[1];
}
