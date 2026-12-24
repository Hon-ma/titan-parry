import {
  AccessoryVisualStyle,
  BossRank,
  EquipmentSlot,
  EquipmentSnapshot,
  LootDropItem,
  MaterialRarity,
  PlayerComputedStats,
  PlayerWeaponVisualPalette,
} from './types';

export interface MaterialDef {
  id: string;
  name: string;
  rarity: MaterialRarity;
  sourceBossId: string;
  sourceLabel: string;
  description: string;
  color: string;
  accentColor: string;
  iconKind: 'shard' | 'flame' | 'core' | 'drop' | 'gel';
}

export interface CraftIngredient {
  materialId: string;
  count: number;
}

export interface EquipmentSetDef {
  id: string;
  name: string;
  armorIds: [string, string, string]; // head, body, legs
  bonusLabel: string;
  hpBonus?: number;
  healBonus?: number;
  gaugeGainBonus?: number; // additive on top of bare 1.00x display baseline
  postureParryBonusMult?: number; // e.g. 0.3 => +30%
  postureChargeBonusMult?: number; // e.g. 0.3 => +30%
  lowHpAttackMult?: number; // e.g. 1.3 => +30% when hp/maxHp <= lowHpThreshold
  lowHpThreshold?: number; // e.g. 0.3
  surviveLethalOnce?: boolean; // e.g. survive fatal blow once per battle at HP 1
  fatalDamageMult?: number; // e.g. 1.5 => fatal strike damage +50%
  accentColor: string;
}

export interface EquipmentDef {
  id: string;
  slot: EquipmentSlot;
  name: string;
  setId: string | null;
  description: string;
  isStarter?: boolean;
  hpBonus?: number;
  // Accessory tuning (additive on top of bare 1.00x display baseline)
  gaugeGainBonus?: number;
  parryGaugeBonus?: number;
  chargeHitGaugeBonus?: number;
  dashDistanceMult?: number;
  moveSpeedMult?: number;
  yellowDamageMult?: number;
  damageTakenMult?: number;
  flaskBonus?: number;
  freeWireStamina?: boolean;
  accessoryVisualStyle?: AccessoryVisualStyle;
  accessoryPrimaryColor?: string;
  accessoryAccentColor?: string;
  // Weapon tuning (extensible for future 5-hit or stretching combo weapons)
  attackMult?: number;
  attackSpeedMult?: number;
  rangedChargeMagic?: boolean;
  comboCount?: number;
  comboReachSteps?: [number, number, number];
  powerLabel?: string;
  intervalLabel?: string;
  comboLabel?: string;
  weaponPalette?: PlayerWeaponVisualPalette;
  // Future material enhancement support
  maxUpgradeLevel?: number;
  // Crafting recipe (empty/undefined means non-craftable starter)
  recipe?: CraftIngredient[];
  accentColor: string;
}

export interface BossDropTableEntry {
  materialId: string;
  min: number;
  max: number;
  chance: number; // 0..1
}

export interface BossDropTable {
  bossId: string;
  common: Record<BossRank, [BossDropTableEntry, BossDropTableEntry]>;
  rare: {
    materialId: string;
    chanceByRank: Record<BossRank, number>;
    pityByRank: Record<BossRank, number>; // guaranteed once misses >= pity - 1
  };
}

export const BARE_BASE_HP = 50;
// 内部計算スケール：裸(表示1.00x)は実戦値0.55、旅人一式(表示1.80x)は実戦値0.99で従来の初期速度とほぼ同一
export const BARE_GAUGE_INTERNAL_SCALE = 0.55;
export const BARE_GAUGE_GAIN_MULT = 1.0;

export const BARE_WEAPON_PALETTE: PlayerWeaponVisualPalette = {
  bladeDark: '#5b534c',
  bladeMid: '#8a8279',
  bladeLight: '#c2bab0',
  edgeGlow: '#d4cdc4',
  hilt: '#4a3525',
  slashLight: '#b9c2cf',
  slashHeavy: '#dde4ed',
  slashUlt: '#f5d27a',
  charge1: '#9bb4c9',
  charge2: '#d9c89a',
  charge3: '#ffe078',
};

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  head: '頭',
  body: '胴',
  legs: '脚',
  accessory: 'アクセサリー',
  weapon: '武器',
};

export const SLOT_ORDER: EquipmentSlot[] = ['head', 'body', 'legs', 'accessory', 'weapon'];

export const MATERIALS: MaterialDef[] = [
  {
    id: 'volc_iron_shard',
    name: '黒鉄の破片',
    rarity: 'COMMON',
    sourceBossId: 'volcanos',
    sourceLabel: 'ヴォルカノス',
    description: '古代兵器の重装甲から剥離した黒鉄の破片。硬く、武具の鍛造に重宝する。',
    color: '#4e5d7a',
    accentColor: '#9fb4d8',
    iconKind: 'shard',
  },
  {
    id: 'volc_azure_ember',
    name: '蒼焔の残滓',
    rarity: 'COMMON',
    sourceBossId: 'volcanos',
    sourceLabel: 'ヴォルカノス',
    description: '石碑群に刻まれた魔紋から滲み出た蒼い火種。冷めぬまま淡く脈動する。',
    color: '#2588d8',
    accentColor: '#66e6ff',
    iconKind: 'flame',
  },
  {
    id: 'volc_ancient_core',
    name: '古代機核',
    rarity: 'RARE',
    sourceBossId: 'volcanos',
    sourceLabel: 'ヴォルカノス',
    description: '深淵の鉄巨人の中枢で燃え続けた希少な動力核。武具に蒼焔の力を宿す。',
    color: '#d69d34',
    accentColor: '#ffe078',
    iconKind: 'core',
  },
  {
    id: 'slime_gel_drop',
    name: '深淵の粘液',
    rarity: 'COMMON',
    sourceBossId: 'slime',
    sourceLabel: 'ゲル・アビス',
    description: '深淵に棲む粘体の滴り。透き通る蒼緑の液は冷たく、武具の被膜に弾力を与える。',
    color: '#1a746c',
    accentColor: '#8af8e8',
    iconKind: 'drop',
  },
  {
    id: 'slime_gel_chunk',
    name: '蒼緑のゲル片',
    rarity: 'COMMON',
    sourceBossId: 'slime',
    sourceLabel: 'ゲル・アビス',
    description: 'ほどよい硬度を保ったゲル外皮の欠片。衝撃をしなやかに受け流す。',
    color: '#30baa8',
    accentColor: '#8af8e8',
    iconKind: 'gel',
  },
  {
    id: 'slime_abyss_core',
    name: '深淵の核',
    rarity: 'RARE',
    sourceBossId: 'slime',
    sourceLabel: 'ゲル・アビス',
    description: 'ゲル・アビスの体内で脈打っていた桃紅色の生体核。伸縮と再生の力を秘める。',
    color: '#e13776',
    accentColor: '#ff91b9',
    iconKind: 'core',
  },
  {
    id: 'sand_carapace_shard',
    name: '砂殻の破片',
    rarity: 'COMMON',
    sourceBossId: 'sandworm',
    sourceLabel: 'デザート・イーター',
    description: '灼熱の砂を潜り抜けてきた甲殻の破片。軽く硬質で、砂漠の武具に欠かせない。',
    color: '#6d4235',
    accentColor: '#a3714f',
    iconKind: 'shard',
  },
  {
    id: 'sand_fang_shard',
    name: '穿孔の牙片',
    rarity: 'COMMON',
    sourceBossId: 'sandworm',
    sourceLabel: 'デザート・イーター',
    description: '岩盤すら削り取る暴君の鋸歯片。鋭い象牙色の断面が武器の切れ味を高める。',
    color: '#c4ac88',
    accentColor: '#f4e7c5',
    iconKind: 'shard',
  },
  {
    id: 'sand_scorched_core',
    name: '灼熱の砂核',
    rarity: 'RARE',
    sourceBossId: 'sandworm',
    sourceLabel: 'デザート・イーター',
    description: '砂王の体内で赤熱し続ける琥珀色の生体核。窮地で激しい闘気を呼び覚ます。',
    color: '#fe6521',
    accentColor: '#feb532',
    iconKind: 'core',
  },
  {
    id: 'elder_petal_shard',
    name: '翠殻の花片',
    rarity: 'COMMON',
    sourceBossId: 'nature',
    sourceLabel: 'エルダ・コア',
    description: '世界樹の魔力を帯びた深緑の外殻花片。強靭な繊維が防具に高い耐久をもたらす。',
    color: '#287652',
    accentColor: '#52bc80',
    iconKind: 'shard',
  },
  {
    id: 'elder_gold_vein',
    name: '黄金の葉脈',
    rarity: 'COMMON',
    sourceBossId: 'nature',
    sourceLabel: 'エルダ・コア',
    description: '星辰花の外殻を縁取る黄金の脈。淡い魔光を宿し、武具と杖の触媒となる。',
    color: '#dcba42',
    accentColor: '#fff08c',
    iconKind: 'flame',
  },
  {
    id: 'elder_azure_core',
    name: '霊花の蒼核',
    rarity: 'RARE',
    sourceBossId: 'nature',
    sourceLabel: 'エルダ・コア',
    description: '分離した第2形態の中枢で静かに輝く蒼光結晶。命を繋ぎ止める加護を秘める。',
    color: '#40d6ff',
    accentColor: '#eeffff',
    iconKind: 'core',
  },
  {
    id: 'ashura_obsidian_shard',
    name: '修羅の黒鋼片',
    rarity: 'COMMON',
    sourceBossId: 'ashura',
    sourceLabel: 'ダークアシュラ',
    description: '修羅の魔神の六臂を覆っていた漆黒の甲冑片。硬質で微かな紫の電光を帯びる。',
    color: '#242138',
    accentColor: '#7d85a6',
    iconKind: 'shard',
  },
  {
    id: 'ashura_violet_spark',
    name: '紫電の雷糸',
    rarity: 'COMMON',
    sourceBossId: 'ashura',
    sourceLabel: 'ダークアシュラ',
    description: '魔神の斬撃から散った紫電の残滓。妖刀や魔輪の駆動力を極限まで引き上げる。',
    color: '#b84dff',
    accentColor: '#e3a8ff',
    iconKind: 'flame',
  },
  {
    id: 'ashura_crimson_soul',
    name: '紅蓮の修羅核',
    rarity: 'RARE',
    sourceBossId: 'ashura',
    sourceLabel: 'ダークアシュラ',
    description: 'ダークアシュラの胸奥で紅蓮に燃え続けた戦核。致命の一撃を極限まで鋭利にする。',
    color: '#ff3388',
    accentColor: '#ff99c2',
    iconKind: 'core',
  },
];

export const MATERIAL_MAP: Record<string, MaterialDef> = Object.fromEntries(
  MATERIALS.map((m) => [m.id, m])
);

export const EQUIPMENT_SETS: EquipmentSetDef[] = [
  {
    id: 'traveler',
    name: '旅人一式',
    armorIds: ['trav_head', 'trav_body', 'trav_legs'],
    bonusLabel: '奥義ゲージがとても溜まりやすくなる（×1.80）',
    gaugeGainBonus: 0.8,
    accentColor: '#7ea8e8',
  },
  {
    id: 'volcanos',
    name: '黒鉄一式',
    armorIds: ['volc_head', 'volc_body', 'volc_legs'],
    bonusLabel: 'パリィ・溜め斬りの体幹ダメージ +15%',
    postureParryBonusMult: 0.15,
    postureChargeBonusMult: 0.15,
    accentColor: '#d4a43e',
  },
  {
    id: 'slime',
    name: 'スライム一式',
    armorIds: ['slime_head', 'slime_body', 'slime_legs'],
    bonusLabel: '聖杯瓶の回復量 +10',
    healBonus: 10,
    accentColor: '#3ad4c6',
  },
  {
    id: 'sandworm',
    name: '砂王一式',
    armorIds: ['sand_head', 'sand_body', 'sand_legs'],
    bonusLabel: 'HP30%以下のとき攻撃力 +30%（琥珀オーラ）',
    lowHpAttackMult: 1.3,
    lowHpThreshold: 0.3,
    accentColor: '#e8a84b',
  },
  {
    id: 'elder',
    name: '霊花一式',
    armorIds: ['elder_head', 'elder_body', 'elder_legs'],
    bonusLabel: '致死攻撃を受けても1回だけHP1で耐える',
    surviveLethalOnce: true,
    accentColor: '#3cf2a6',
  },
  {
    id: 'ashura',
    name: '修羅一式',
    armorIds: ['ashura_head', 'ashura_body', 'ashura_legs'],
    bonusLabel: '致命の一撃ダメージ +50%',
    fatalDamageMult: 1.5,
    accentColor: '#cc55ff',
  },
];

export const EQUIPMENT_SET_MAP: Record<string, EquipmentSetDef> = Object.fromEntries(
  EQUIPMENT_SETS.map((s) => [s.id, s])
);

export const EQUIPMENT_LIST: EquipmentDef[] = [
  // === 初期装備（旅人シリーズ） ===
  {
    id: 'trav_head',
    slot: 'head',
    name: '旅人の頭巾',
    setId: 'traveler',
    description: '長旅の風雨をしのぐ藍灰の頭巾。飾り気はなく、誰の身にもよく馴染む。',
    isStarter: true,
    hpBonus: 10,
    maxUpgradeLevel: 3,
    accentColor: '#7ea8e8',
  },
  {
    id: 'trav_body',
    slot: 'body',
    name: '旅人の外套',
    setId: 'traveler',
    description: '革帯で仕立てられた動きやすい外套。擦り切れた縫い目に幾度の旅路が刻まれている。',
    isStarter: true,
    hpBonus: 10,
    maxUpgradeLevel: 3,
    accentColor: '#7ea8e8',
  },
  {
    id: 'trav_legs',
    slot: 'legs',
    name: '旅人の脚当て',
    setId: 'traveler',
    description: '土と雨に馴染んだ丈夫な革靴。荒れた地を踏みしめても歩幅が乱れない。',
    isStarter: true,
    hpBonus: 10,
    maxUpgradeLevel: 3,
    accentColor: '#7ea8e8',
  },
  {
    id: 'trav_cloak',
    slot: 'accessory',
    name: '旅人のマント',
    setId: null,
    description: '風を受けてたなびく深紅の布。戦いの高鳴りに応えるように静かに揺れる。',
    isStarter: true,
    hpBonus: 20,
    accessoryVisualStyle: 'cloak',
    accessoryPrimaryColor: '#ff3355',
    accessoryAccentColor: '#ff7799',
    accentColor: '#ff4466',
  },
  {
    id: 'trav_sword',
    slot: 'weapon',
    name: '旅人の剣',
    setId: null,
    description: '幾多の鍛冶場を渡り歩いてきた鋼の長剣。癖がなく、攻防の基準となる一振り。',
    isStarter: true,
    attackMult: 1.0,
    comboCount: 3,
    powerLabel: 'ふつう',
    intervalLabel: 'ふつう',
    comboLabel: '三段切り',
    maxUpgradeLevel: 3,
    weaponPalette: {
      bladeDark: '#6983ab',
      bladeMid: '#a9c6ee',
      bladeLight: '#e8f3ff',
      edgeGlow: '#ffffff',
      hilt: '#6e583d',
      slashLight: '#66e0ff',
      slashHeavy: '#ffd866',
      slashUlt: '#ff7722',
      charge1: '#66eeff',
      charge2: '#ffaa44',
      charge3: '#ffe066',
    },
    accentColor: '#7ecbff',
  },

  // === ヴォルカノス装備（黒鉄・蒼焔シリーズ） ===
  {
    id: 'volc_head',
    slot: 'head',
    name: '黒鉄の角兜',
    setId: 'volcanos',
    description: '鉄巨人の面影を宿す金縁の角兜。額の縦裂から蒼い機光が鋭く覗く。',
    hpBonus: 16,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'volc_iron_shard', count: 3 },
      { materialId: 'volc_azure_ember', count: 2 },
    ],
    accentColor: '#d4a43e',
  },
  {
    id: 'volc_body',
    slot: 'body',
    name: '黒鉄の重鎧',
    setId: 'volcanos',
    description: '金装飾の肩甲を備えた古代兵器の重鎧。胸の円環炉心に蒼焔が静かに脈打つ。',
    hpBonus: 20,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'volc_iron_shard', count: 4 },
      { materialId: 'volc_azure_ember', count: 2 },
      { materialId: 'volc_ancient_core', count: 1 },
    ],
    accentColor: '#d4a43e',
  },
  {
    id: 'volc_legs',
    slot: 'legs',
    name: '黒鉄の脛当て',
    setId: 'volcanos',
    description: '黄金の鉄底と蒼い膝炉を備えた重装具足。大地を踏み抜くような重みを持つ。',
    hpBonus: 14,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'volc_iron_shard', count: 2 },
      { materialId: 'volc_azure_ember', count: 2 },
    ],
    accentColor: '#d4a43e',
  },
  {
    id: 'volc_emblem',
    slot: 'accessory',
    name: '太古のマント',
    setId: null,
    description: '鉄巨人が纏っていた金縁の深淵色のマント。重厚な布が踏み込みを軽く押し出す。',
    hpBonus: 10,
    dashDistanceMult: 1.8,
    accessoryVisualStyle: 'abyss_cloak',
    accessoryPrimaryColor: '#232952',
    accessoryAccentColor: '#d4a43e',
    recipe: [
      { materialId: 'volc_iron_shard', count: 1 },
      { materialId: 'volc_azure_ember', count: 2 },
    ],
    accentColor: '#5b86c7',
  },
  {
    id: 'volc_sword',
    slot: 'weapon',
    name: '蒼焔の大剣',
    setId: null,
    description: '黄金の翼鍔と欠け刃を持つ黒鉄の大剣。刀身の溝に封じた蒼焔が軌跡を裂く。',
    attackMult: 1.12,
    comboCount: 3,
    powerLabel: 'やや高め',
    intervalLabel: 'ふつう',
    comboLabel: '三段切り',
    maxUpgradeLevel: 3,
    weaponPalette: {
      bladeDark: '#161b2e',
      bladeMid: '#28314c',
      bladeLight: '#48587e',
      edgeGlow: '#dcfcfe',
      hilt: '#d4a43e',
      slashLight: '#4cd4ff',
      slashHeavy: '#a6eeff',
      slashUlt: '#ffe073',
      charge1: '#4cd4ff',
      charge2: '#9ceeff',
      charge3: '#ffe073',
    },
    recipe: [
      { materialId: 'volc_iron_shard', count: 2 },
      { materialId: 'volc_azure_ember', count: 2 },
      { materialId: 'volc_ancient_core', count: 1 },
    ],
    accentColor: '#4cd4ff',
  },

  // === ゲル・アビス装備（スライムシリーズ） ===
  {
    id: 'slime_head',
    slot: 'head',
    name: 'スライムの兜',
    setId: 'slime',
    description: '透き通った蒼緑のスライムを丸く固めた兜。ぷるぷるとした艶やかな曲線が頭部をすっぽりと覆う。',
    hpBonus: 13,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'slime_gel_drop', count: 3 },
      { materialId: 'slime_gel_chunk', count: 2 },
    ],
    accentColor: '#3ad4c6',
  },
  {
    id: 'slime_body',
    slot: 'body',
    name: 'スライムの鎧',
    setId: 'slime',
    description: '蒼緑の粘体を全身に纏う柔らかな鎧。胸元には小さく輝く紅の核をひとつ宿している。',
    hpBonus: 16,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'slime_gel_drop', count: 3 },
      { materialId: 'slime_gel_chunk', count: 3 },
      { materialId: 'slime_abyss_core', count: 1 },
    ],
    accentColor: '#3ad4c6',
  },
  {
    id: 'slime_legs',
    slot: 'legs',
    name: 'スライムの脚当て',
    setId: 'slime',
    description: '艶やかな蒼緑のスライムで脚をすっぽり覆う具足。丸く滑らかなつま先が軽やかな足運びを生む。',
    hpBonus: 11,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'slime_gel_drop', count: 2 },
      { materialId: 'slime_gel_chunk', count: 2 },
    ],
    accentColor: '#3ad4c6',
  },
  {
    id: 'slime_pet',
    slot: 'accessory',
    name: 'ちびスライム',
    setId: null,
    description: '深淵からついてきた小さなスライム。主人の後ろを地面に沿ってぷよぷよ跳ね、受け流せる一撃を和らげる。',
    hpBonus: 10,
    yellowDamageMult: 0.8,
    accessoryVisualStyle: 'slime_pet',
    accessoryPrimaryColor: '#3ad4c6',
    accessoryAccentColor: '#b8fff6',
    recipe: [
      { materialId: 'slime_gel_drop', count: 2 },
      { materialId: 'slime_gel_chunk', count: 2 },
    ],
    accentColor: '#3ad4c6',
  },
  {
    id: 'slime_sword',
    slot: 'weapon',
    name: 'スライムの剣',
    setId: null,
    description: '澄んだ蒼緑の粘体を刃状に固めた伸縮自在の長剣。鍔に宿る紅の核とともに連撃の間合いが伸びる。',
    attackMult: 0.85,
    attackSpeedMult: 1.22,
    comboCount: 3,
    comboReachSteps: [28, 36, 46],
    powerLabel: '控えめ',
    intervalLabel: '速い',
    comboLabel: '伸縮三段切り',
    maxUpgradeLevel: 3,
    weaponPalette: {
      bladeDark: '#126361',
      bladeMid: '#2cb3a8',
      bladeLight: '#6eeede',
      edgeGlow: '#e8ffff',
      hilt: '#145a5a',
      slashLight: '#4fe6d8',
      slashHeavy: '#a4fff4',
      slashUlt: '#e8ffff',
      charge1: '#3ad4c6',
      charge2: '#98fff2',
      charge3: '#e8ffff',
    },
    recipe: [
      { materialId: 'slime_gel_drop', count: 2 },
      { materialId: 'slime_gel_chunk', count: 3 },
      { materialId: 'slime_abyss_core', count: 1 },
    ],
    accentColor: '#3ad4c6',
  },

  // === デザート・イーター装備（砂王シリーズ） ===
  {
    id: 'sand_head',
    slot: 'head',
    name: '砂王の角兜',
    setId: 'sandworm',
    description: '象牙の二本角を掲げた焦げ茶の甲殻兜。縦裂の奥で琥珀色の眼光が鋭く煌めく。',
    hpBonus: 10,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'sand_carapace_shard', count: 3 },
      { materialId: 'sand_fang_shard', count: 2 },
    ],
    accentColor: '#e8a84b',
  },
  {
    id: 'sand_body',
    slot: 'body',
    name: '砂王の重殻',
    setId: 'sandworm',
    description: '重ね合わせた砂色の外殻で仕立てた胸鎧。中央の琥珀核が主人の逆境に応えて熱を帯びる。',
    hpBonus: 12,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'sand_carapace_shard', count: 4 },
      { materialId: 'sand_fang_shard', count: 2 },
      { materialId: 'sand_scorched_core', count: 1 },
    ],
    accentColor: '#e8a84b',
  },
  {
    id: 'sand_legs',
    slot: 'legs',
    name: '砂王の脛甲',
    setId: 'sandworm',
    description: '象牙の膝甲とつま先を備えた焦げ茶の具足。軽快な踏み込みで砂嵐の只中を駆け抜ける。',
    hpBonus: 8,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'sand_carapace_shard', count: 2 },
      { materialId: 'sand_fang_shard', count: 2 },
    ],
    accentColor: '#e8a84b',
  },
  {
    id: 'sand_tail',
    slot: 'accessory',
    name: '暴君の尾鰭',
    setId: null,
    description: '砂王のしなやかな尾鰭を模した装備。走るたびに大きくうねり、地上の足取りを一段と加速させる。',
    hpBonus: 10,
    moveSpeedMult: 1.2,
    accessoryVisualStyle: 'tail',
    accessoryPrimaryColor: '#6d4235',
    accessoryAccentColor: '#f4e7c5',
    recipe: [
      { materialId: 'sand_carapace_shard', count: 2 },
      { materialId: 'sand_fang_shard', count: 2 },
    ],
    accentColor: '#a3714f',
  },
  {
    id: 'sand_sword',
    slot: 'weapon',
    name: '砂王の牙刃',
    setId: null,
    description: '暴君の牙を研ぎ上げた分厚い片刃剣。守りを薄くする危うさと引き換えに、鋭く重い連撃を叩き込む。',
    attackMult: 1.25,
    attackSpeedMult: 1.16,
    damageTakenMult: 1.2,
    comboCount: 3,
    comboReachSteps: [23, 25, 29],
    powerLabel: 'とても高め',
    intervalLabel: '速い',
    comboLabel: '短三段切り',
    maxUpgradeLevel: 3,
    weaponPalette: {
      bladeDark: '#442723',
      bladeMid: '#6d4235',
      bladeLight: '#a3714f',
      edgeGlow: '#f4e7c5',
      hilt: '#0b0c10',
      slashLight: '#f4e7c5',
      slashHeavy: '#feb532',
      slashUlt: '#fe6521',
      charge1: '#a3714f',
      charge2: '#feb532',
      charge3: '#fe6521',
    },
    recipe: [
      { materialId: 'sand_carapace_shard', count: 2 },
      { materialId: 'sand_fang_shard', count: 3 },
      { materialId: 'sand_scorched_core', count: 1 },
    ],
    accentColor: '#ffaa44',
  },

  // === エルダ・コア装備（霊花シリーズ） ===
  {
    id: 'elder_head',
    slot: 'head',
    name: '霊花の三尖冠',
    setId: 'elder',
    description: '黄金の縁取りと翠玉の中央尖峰を戴く霊花の兜。聖域の加護が着用者の生命力を大きく引き上げる。',
    hpBonus: 22,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'elder_petal_shard', count: 3 },
      { materialId: 'elder_gold_vein', count: 2 },
    ],
    accentColor: '#3cf2a6',
  },
  {
    id: 'elder_body',
    slot: 'body',
    name: '霊花の金脈鎧',
    setId: 'elder',
    description: '深緑の花殻に黄金の葉脈を走らせた守護鎧。胸に埋め込まれた縦菱形の翠玉核が絶えず脈打つ。',
    hpBonus: 28,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'elder_petal_shard', count: 4 },
      { materialId: 'elder_gold_vein', count: 2 },
      { materialId: 'elder_azure_core', count: 1 },
    ],
    accentColor: '#3cf2a6',
  },
  {
    id: 'elder_legs',
    slot: 'legs',
    name: '霊花の具足',
    setId: 'elder',
    description: '尖り花萼を模した金縁の深緑具足。大地と繋がる強固な踏み込みで激しい連撃にも揺らがない。',
    hpBonus: 20,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'elder_petal_shard', count: 2 },
      { materialId: 'elder_gold_vein', count: 2 },
    ],
    accentColor: '#3cf2a6',
  },
  {
    id: 'elder_core_acc',
    slot: 'accessory',
    name: '蒼光の霊核',
    setId: null,
    description: '第2形態で分離した蒼光の結晶核。背後に静かに浮遊し、持ち運べる聖杯瓶を1本増やす。',
    hpBonus: 10,
    flaskBonus: 1,
    accessoryVisualStyle: 'elder_core',
    accessoryPrimaryColor: '#40d6ff',
    accessoryAccentColor: '#fff08c',
    recipe: [
      { materialId: 'elder_petal_shard', count: 2 },
      { materialId: 'elder_gold_vein', count: 2 },
      { materialId: 'elder_azure_core', count: 1 },
    ],
    accentColor: '#40d6ff',
  },
  {
    id: 'elder_staff',
    slot: 'weapon',
    name: '霊花の聖杖',
    setId: null,
    description: '黄金の三日月冠に翠玉核を掲げる魔導杖。攻撃力は低く、溜め魔法弾もスタミナ消費が激しいうえ体幹削りは控えめだが、安全圏から遠距離攻撃できる。',
    attackMult: 0.72,
    attackSpeedMult: 1.0,
    rangedChargeMagic: true,
    comboCount: 3,
    comboReachSteps: [26, 28, 32],
    powerLabel: '低め',
    intervalLabel: 'ふつう',
    comboLabel: '三段払い・遠距離魔法',
    maxUpgradeLevel: 3,
    weaponPalette: {
      bladeDark: '#164232',
      bladeMid: '#287652',
      bladeLight: '#52bc80',
      edgeGlow: '#dcfff4',
      hilt: '#dcba42',
      slashLight: '#50ffc4',
      slashHeavy: '#a6ffde',
      slashUlt: '#fff08c',
      charge1: '#50ffc4',
      charge2: '#40d6ff',
      charge3: '#fff08c',
    },
    recipe: [
      { materialId: 'elder_petal_shard', count: 2 },
      { materialId: 'elder_gold_vein', count: 3 },
      { materialId: 'elder_azure_core', count: 1 },
    ],
    accentColor: '#50ffc4',
  },

  // === ダークアシュラ装備（修羅シリーズ） ===
  {
    id: 'ashura_head',
    slot: 'head',
    name: '修羅の鬼兜',
    setId: 'ashura',
    description: '紫電の角を戴く漆黒の武神兜。紅蓮の眼光が獲物の隙を見抜く。',
    hpBonus: 16,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 3 },
      { materialId: 'ashura_violet_spark', count: 2 },
    ],
    accentColor: '#cc55ff',
  },
  {
    id: 'ashura_body',
    slot: 'body',
    name: '修羅の黒甲',
    setId: 'ashura',
    description: '紫電の縁取りを施した幾重もの黒鋼鎧。胸の紅蓮印が闘気に応じて明滅する。',
    hpBonus: 22,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 4 },
      { materialId: 'ashura_violet_spark', count: 2 },
      { materialId: 'ashura_crimson_soul', count: 1 },
    ],
    accentColor: '#cc55ff',
  },
  {
    id: 'ashura_legs',
    slot: 'legs',
    name: '修羅の脛具足',
    setId: 'ashura',
    description: '紫の膝飾り黒鋼と紅の緒で締め上げた武神の具足。踏み込みに無駄がない。',
    hpBonus: 14,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 2 },
      { materialId: 'ashura_violet_spark', count: 2 },
    ],
    accentColor: '#cc55ff',
  },
  {
    id: 'ashura_ring_acc',
    slot: 'accessory',
    name: '紫電の魔輪',
    setId: null,
    description: '背後に浮遊する六星の細輪。紫電の引力を借り、ワイヤー移動にスタミナを消費しなくなる。',
    hpBonus: 8,
    freeWireStamina: true,
    accessoryVisualStyle: 'ashura_ring',
    accessoryPrimaryColor: '#cc55ff',
    accessoryAccentColor: '#ff3388',
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 2 },
      { materialId: 'ashura_violet_spark', count: 2 },
      { materialId: 'ashura_crimson_soul', count: 1 },
    ],
    accentColor: '#cc55ff',
  },
  {
    id: 'ashura_blade',
    slot: 'weapon',
    name: '紫電妖刀・六臂',
    setId: null,
    description: '漆黒の刃に紫電と紅蓮を纏う長大な妖刀。リーチがやや長く、超短間隔の六連斬を繰り出す。',
    attackMult: 0.96,
    attackSpeedMult: 1.5,
    comboCount: 6,
    comboReachSteps: [30, 33, 38],
    powerLabel: 'ふつう',
    intervalLabel: '超短い',
    comboLabel: '六連斬',
    maxUpgradeLevel: 3,
    weaponPalette: {
      bladeDark: '#141320',
      bladeMid: '#242138',
      bladeLight: '#7d85a6',
      edgeGlow: '#e3a8ff',
      hilt: '#8a2248',
      slashLight: '#cc55ff',
      slashHeavy: '#ff3388',
      slashUlt: '#ff99c2',
      charge1: '#cc55ff',
      charge2: '#ff3388',
      charge3: '#ffe8ff',
    },
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 2 },
      { materialId: 'ashura_violet_spark', count: 3 },
      { materialId: 'ashura_crimson_soul', count: 1 },
    ],
    accentColor: '#ff3388',
  },
];

export const EQUIPMENT_MAP: Record<string, EquipmentDef> = Object.fromEntries(
  EQUIPMENT_LIST.map((e) => [e.id, e])
);

export const STARTER_EQUIPPED: Record<EquipmentSlot, string | null> = {
  head: 'trav_head',
  body: 'trav_body',
  legs: 'trav_legs',
  accessory: 'trav_cloak',
  weapon: 'trav_sword',
};

export const STARTER_OWNED_IDS: string[] = [
  'trav_head',
  'trav_body',
  'trav_legs',
  'trav_cloak',
  'trav_sword',
];

export const BOSS_DROP_TABLES: Record<string, BossDropTable> = {
  volcanos: {
    bossId: 'volcanos',
    common: {
      C: [
        { materialId: 'volc_iron_shard', min: 2, max: 3, chance: 1 },
        { materialId: 'volc_azure_ember', min: 2, max: 2, chance: 1 },
      ],
      B: [
        { materialId: 'volc_iron_shard', min: 3, max: 4, chance: 1 },
        { materialId: 'volc_azure_ember', min: 2, max: 3, chance: 1 },
      ],
      A: [
        { materialId: 'volc_iron_shard', min: 4, max: 5, chance: 1 },
        { materialId: 'volc_azure_ember', min: 3, max: 4, chance: 1 },
      ],
      S: [
        { materialId: 'volc_iron_shard', min: 5, max: 6, chance: 1 },
        { materialId: 'volc_azure_ember', min: 4, max: 5, chance: 1 },
      ],
    },
    rare: {
      materialId: 'volc_ancient_core',
      chanceByRank: { C: 0.3, B: 0.5, A: 0.7, S: 0.95 },
      pityByRank: { C: 4, B: 3, A: 2, S: 1 },
    },
  },
  slime: {
    bossId: 'slime',
    common: {
      C: [
        { materialId: 'slime_gel_drop', min: 2, max: 3, chance: 1 },
        { materialId: 'slime_gel_chunk', min: 2, max: 2, chance: 1 },
      ],
      B: [
        { materialId: 'slime_gel_drop', min: 3, max: 4, chance: 1 },
        { materialId: 'slime_gel_chunk', min: 2, max: 3, chance: 1 },
      ],
      A: [
        { materialId: 'slime_gel_drop', min: 4, max: 5, chance: 1 },
        { materialId: 'slime_gel_chunk', min: 3, max: 4, chance: 1 },
      ],
      S: [
        { materialId: 'slime_gel_drop', min: 5, max: 6, chance: 1 },
        { materialId: 'slime_gel_chunk', min: 4, max: 5, chance: 1 },
      ],
    },
    rare: {
      materialId: 'slime_abyss_core',
      chanceByRank: { C: 0.3, B: 0.5, A: 0.7, S: 0.95 },
      pityByRank: { C: 4, B: 3, A: 2, S: 1 },
    },
  },
  sandworm: {
    bossId: 'sandworm',
    common: {
      C: [
        { materialId: 'sand_carapace_shard', min: 2, max: 3, chance: 1 },
        { materialId: 'sand_fang_shard', min: 2, max: 2, chance: 1 },
      ],
      B: [
        { materialId: 'sand_carapace_shard', min: 3, max: 4, chance: 1 },
        { materialId: 'sand_fang_shard', min: 2, max: 3, chance: 1 },
      ],
      A: [
        { materialId: 'sand_carapace_shard', min: 4, max: 5, chance: 1 },
        { materialId: 'sand_fang_shard', min: 3, max: 4, chance: 1 },
      ],
      S: [
        { materialId: 'sand_carapace_shard', min: 5, max: 6, chance: 1 },
        { materialId: 'sand_fang_shard', min: 4, max: 5, chance: 1 },
      ],
    },
    rare: {
      materialId: 'sand_scorched_core',
      chanceByRank: { C: 0.3, B: 0.5, A: 0.7, S: 0.95 },
      pityByRank: { C: 4, B: 3, A: 2, S: 1 },
    },
  },
  nature: {
    bossId: 'nature',
    common: {
      C: [
        { materialId: 'elder_petal_shard', min: 2, max: 3, chance: 1 },
        { materialId: 'elder_gold_vein', min: 2, max: 2, chance: 1 },
      ],
      B: [
        { materialId: 'elder_petal_shard', min: 3, max: 4, chance: 1 },
        { materialId: 'elder_gold_vein', min: 2, max: 3, chance: 1 },
      ],
      A: [
        { materialId: 'elder_petal_shard', min: 4, max: 5, chance: 1 },
        { materialId: 'elder_gold_vein', min: 3, max: 4, chance: 1 },
      ],
      S: [
        { materialId: 'elder_petal_shard', min: 5, max: 6, chance: 1 },
        { materialId: 'elder_gold_vein', min: 4, max: 5, chance: 1 },
      ],
    },
    rare: {
      materialId: 'elder_azure_core',
      chanceByRank: { C: 0.3, B: 0.5, A: 0.7, S: 0.95 },
      pityByRank: { C: 4, B: 3, A: 2, S: 1 },
    },
  },
  ashura: {
    bossId: 'ashura',
    common: {
      C: [
        { materialId: 'ashura_obsidian_shard', min: 2, max: 3, chance: 1 },
        { materialId: 'ashura_violet_spark', min: 2, max: 2, chance: 1 },
      ],
      B: [
        { materialId: 'ashura_obsidian_shard', min: 3, max: 4, chance: 1 },
        { materialId: 'ashura_violet_spark', min: 2, max: 3, chance: 1 },
      ],
      A: [
        { materialId: 'ashura_obsidian_shard', min: 4, max: 5, chance: 1 },
        { materialId: 'ashura_violet_spark', min: 3, max: 4, chance: 1 },
      ],
      S: [
        { materialId: 'ashura_obsidian_shard', min: 5, max: 6, chance: 1 },
        { materialId: 'ashura_violet_spark', min: 4, max: 5, chance: 1 },
      ],
    },
    rare: {
      materialId: 'ashura_crimson_soul',
      chanceByRank: { C: 0.3, B: 0.5, A: 0.7, S: 0.95 },
      pityByRank: { C: 4, B: 3, A: 2, S: 1 },
    },
  },
};

export interface PersistedEquipmentState {
  equipped: Record<EquipmentSlot, string | null>;
  ownedIds: string[];
  upgradeLevels: Record<string, number>;
  materials: Record<string, number>;
  rarePity: Record<string, number>;
}

export function createStarterEquipmentState(): PersistedEquipmentState {
  return {
    equipped: { ...STARTER_EQUIPPED },
    ownedIds: [...STARTER_OWNED_IDS],
    upgradeLevels: {},
    materials: {},
    rarePity: {},
  };
}

export function createDevCompleteEquipmentState(): PersistedEquipmentState {
  const materials: Record<string, number> = {};
  for (const m of MATERIALS) {
    materials[m.id] = 99;
  }
  return {
    equipped: { ...STARTER_EQUIPPED },
    ownedIds: EQUIPMENT_LIST.map((e) => e.id),
    upgradeLevels: {},
    materials,
    rarePity: {},
  };
}

export function sanitizeEquipmentState(raw: unknown): PersistedEquipmentState {
  const base = createStarterEquipmentState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<PersistedEquipmentState>;

  const ownedSet = new Set<string>(STARTER_OWNED_IDS);
  if (Array.isArray(obj.ownedIds)) {
    for (const id of obj.ownedIds) {
      if (typeof id === 'string' && EQUIPMENT_MAP[id]) {
        ownedSet.add(id);
      }
    }
  }

  const equipped: Record<EquipmentSlot, string | null> = { ...STARTER_EQUIPPED };
  if (obj.equipped && typeof obj.equipped === 'object') {
    for (const slot of SLOT_ORDER) {
      const val = (obj.equipped as Record<string, unknown>)[slot];
      if (val === null) {
        equipped[slot] = null;
      } else if (typeof val === 'string' && ownedSet.has(val) && EQUIPMENT_MAP[val]?.slot === slot) {
        equipped[slot] = val;
      }
    }
  }

  const upgradeLevels: Record<string, number> = {};
  if (obj.upgradeLevels && typeof obj.upgradeLevels === 'object') {
    for (const [k, v] of Object.entries(obj.upgradeLevels)) {
      if (EQUIPMENT_MAP[k] && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        upgradeLevels[k] = Math.floor(v);
      }
    }
  }

  const materials: Record<string, number> = {};
  if (obj.materials && typeof obj.materials === 'object') {
    for (const [k, v] of Object.entries(obj.materials)) {
      if (MATERIAL_MAP[k] && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        materials[k] = Math.floor(v);
      }
    }
  }

  const rarePity: Record<string, number> = {};
  if (obj.rarePity && typeof obj.rarePity === 'object') {
    for (const [k, v] of Object.entries(obj.rarePity)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        rarePity[k] = Math.floor(v);
      }
    }
  }

  return {
    equipped,
    ownedIds: Array.from(ownedSet),
    upgradeLevels,
    materials,
    rarePity,
  };
}

export function computePlayerStats(
  equipped: Record<EquipmentSlot, string | null>,
  _upgradeLevels: Record<string, number> = {}
): PlayerComputedStats {
  const head = equipped.head ? EQUIPMENT_MAP[equipped.head] : null;
  const body = equipped.body ? EQUIPMENT_MAP[equipped.body] : null;
  const legs = equipped.legs ? EQUIPMENT_MAP[equipped.legs] : null;
  const accessory = equipped.accessory ? EQUIPMENT_MAP[equipped.accessory] : null;
  const weapon = equipped.weapon ? EQUIPMENT_MAP[equipped.weapon] : null;

  const armorHpBonus = (head?.hpBonus ?? 0) + (body?.hpBonus ?? 0) + (legs?.hpBonus ?? 0);
  const accessoryHpBonus = accessory?.hpBonus ?? 0;

  // Detect active 3-piece armor set bonus (strictly one bonus effect per set)
  let activeSet: EquipmentSetDef | null = null;
  for (const s of EQUIPMENT_SETS) {
    if (
      equipped.head === s.armorIds[0] &&
      equipped.body === s.armorIds[1] &&
      equipped.legs === s.armorIds[2]
    ) {
      activeSet = s;
      break;
    }
  }

  const setHpBonus = activeSet?.hpBonus ?? 0;
  const maxHp = BARE_BASE_HP + armorHpBonus + accessoryHpBonus + setHpBonus;

  const gaugeGainMult = Number(
    (BARE_GAUGE_GAIN_MULT + (activeSet?.gaugeGainBonus ?? 0) + (accessory?.gaugeGainBonus ?? 0)).toFixed(2)
  );
  const parryGaugeBonus = accessory?.parryGaugeBonus ?? 0;
  const chargeHitGaugeBonus = accessory?.chargeHitGaugeBonus ?? 0;

  const postureParryMult = 1 + (activeSet?.postureParryBonusMult ?? 0);
  const postureChargeMult = 1 + (activeSet?.postureChargeBonusMult ?? 0);
  const dashDistanceMult = accessory?.dashDistanceMult ?? 1.0;
  const healBonus = activeSet?.healBonus ?? 0;
  const yellowDamageMult = accessory?.yellowDamageMult ?? 1.0;
  const damageTakenMult = weapon?.damageTakenMult ?? 1.0;
  const moveSpeedMult = accessory?.moveSpeedMult ?? 1.0;
  const lowHpAttackMult = activeSet?.lowHpAttackMult ?? 1.0;
  const lowHpThreshold = activeSet?.lowHpThreshold ?? 0;
  const flaskBonus = accessory?.flaskBonus ?? 0;
  const surviveLethalOnce = Boolean(activeSet?.surviveLethalOnce);
  const fatalDamageMult = activeSet?.fatalDamageMult ?? 1.0;
  const freeWireStamina = Boolean(accessory?.freeWireStamina);
  const rangedChargeMagic = Boolean(weapon?.rangedChargeMagic);
  const attackSpeedMult = weapon?.attackSpeedMult ?? 1.0;

  return {
    baseHp: BARE_BASE_HP,
    armorHpBonus,
    setHpBonus,
    maxHp,
    activeSetId: activeSet?.id ?? null,
    activeSetName: activeSet?.name ?? null,
    activeSetBonusLabel: activeSet?.bonusLabel ?? null,
    gaugeGainMult,
    parryGaugeBonus,
    chargeHitGaugeBonus,
    attackMult: weapon?.attackMult ?? 0.9, // bare rusty shortblade is slightly weaker than traveler sword
    attackSpeedMult,
    comboReachSteps: weapon?.comboReachSteps,
    healBonus,
    yellowDamageMult,
    damageTakenMult,
    moveSpeedMult,
    lowHpAttackMult,
    lowHpThreshold,
    flaskBonus,
    surviveLethalOnce,
    fatalDamageMult,
    freeWireStamina,
    rangedChargeMagic,
    dashDistanceMult,
    postureParryMult,
    postureChargeMult,
    comboCount: weapon?.comboCount ?? 3,
    weaponName: weapon?.name ?? '錆びた短剣（未装備）',
    weaponPowerLabel: weapon?.powerLabel ?? '低め',
    weaponIntervalLabel: weapon?.intervalLabel ?? 'ふつう',
    weaponComboLabel: weapon?.comboLabel ?? '三段切り',
    weaponPalette: weapon?.weaponPalette ?? BARE_WEAPON_PALETTE,
    accessoryVisualStyle: accessory?.accessoryVisualStyle ?? 'none',
    accessoryPrimaryColor: accessory?.accessoryPrimaryColor ?? '#ff3355',
    accessoryAccentColor: accessory?.accessoryAccentColor ?? '#ff7799',
    equippedHeadId: equipped.head,
    equippedBodyId: equipped.body,
    equippedLegsId: equipped.legs,
    equippedAccessoryId: equipped.accessory,
    equippedWeaponId: equipped.weapon,
  };
}

export function buildEquipmentSnapshot(state: PersistedEquipmentState): EquipmentSnapshot {
  return {
    equipped: { ...state.equipped },
    ownedIds: [...state.ownedIds],
    upgradeLevels: { ...state.upgradeLevels },
    materials: { ...state.materials },
    rarePity: { ...state.rarePity },
    stats: computePlayerStats(state.equipped, state.upgradeLevels),
  };
}

export function canCraftEquipment(
  def: EquipmentDef,
  ownedIds: string[],
  materials: Record<string, number>
): boolean {
  if (!def.recipe || def.recipe.length === 0) return false;
  if (ownedIds.includes(def.id)) return false;
  return def.recipe.every((ing) => (materials[ing.materialId] ?? 0) >= ing.count);
}

export function rollBossDrops(
  bossId: string,
  rank: BossRank,
  rarePityMap: Record<string, number>
): { drops: LootDropItem[]; nextPity: number } {
  const table = BOSS_DROP_TABLES[bossId];
  if (!table) {
    return { drops: [], nextPity: rarePityMap[bossId] ?? 0 };
  }

  const drops: LootDropItem[] = [];
  for (const entry of table.common[rank]) {
    const def = MATERIAL_MAP[entry.materialId];
    if (!def) continue;
    if (Math.random() > entry.chance) continue;
    const count =
      entry.min >= entry.max
        ? entry.min
        : entry.min + Math.floor(Math.random() * (entry.max - entry.min + 1));
    if (count > 0) {
      drops.push({
        materialId: def.id,
        name: def.name,
        rarity: def.rarity,
        count,
        color: def.color,
        accentColor: def.accentColor,
      });
    }
  }

  const currentMisses = rarePityMap[bossId] ?? 0;
  const rareDef = MATERIAL_MAP[table.rare.materialId];
  const pityThreshold = table.rare.pityByRank[rank];
  const isPityGuaranteed = currentMisses + 1 >= pityThreshold;
  const rareChance = table.rare.chanceByRank[rank];

  let nextPity = currentMisses + 1;
  if (rareDef && (isPityGuaranteed || Math.random() < rareChance)) {
    nextPity = 0;
    drops.push({
      materialId: rareDef.id,
      name: rareDef.name,
      rarity: rareDef.rarity,
      count: 1,
      color: rareDef.color,
      accentColor: rareDef.accentColor,
      isPity: isPityGuaranteed,
    });
  }

  return { drops, nextPity };
}

export function compareBossRank(a: BossRank, b: BossRank): number {
  const order: Record<BossRank, number> = { S: 4, A: 3, B: 2, C: 1 };
  return order[a] - order[b];
}
