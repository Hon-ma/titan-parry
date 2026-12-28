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
  bonusLabelByLevel?: readonly [string, string, string, string];
  hpBonus?: number;
  hpBonusByLevel?: readonly [number, number, number, number];
  healBonus?: number;
  gaugeGainBonus?: number; // additive on top of bare 1.00x display baseline
  gaugeGainBonusByLevel?: readonly [number, number, number, number];
  yellowDamageMult?: number;
  yellowDamageMultByLevel?: readonly [number, number, number, number];
  postureParryBonusMult?: number; // e.g. 0.3 => +30%
  postureChargeBonusMult?: number; // e.g. 0.3 => +30%
  postureBonusMultByLevel?: readonly [number, number, number, number];
  lowHpAttackMult?: number; // e.g. 1.3 => +30% when hp/maxHp <= lowHpThreshold
  lowHpThreshold?: number; // e.g. 0.3
  lowHpAttackMultByLevel?: readonly [number, number, number, number];
  lowHpThresholdByLevel?: readonly [number, number, number, number];
  surviveLethalOnce?: boolean; // e.g. survive fatal blow once per battle
  surviveLethalHpRatioByLevel?: readonly [number, number, number, number]; // 0 => HP 1
  fatalDamageMult?: number; // e.g. 1.5 => fatal strike damage +50%
  fatalDamageMultByLevel?: readonly [number, number, number, number];
  chargeSpeedMult?: number; // e.g. 1.3 => +30% faster charge attack
  chargeSpeedMultByLevel?: readonly [number, number, number, number];
  requiresAllEvolved?: boolean;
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
  dashDistanceMultByLevel?: readonly [number, number, number, number];
  moveSpeedMult?: number;
  moveSpeedMultByLevel?: readonly [number, number, number, number];
  yellowDamageMult?: number;
  damageTakenMult?: number;
  healBonus?: number;
  healBonusByLevel?: readonly [number, number, number, number];
  flaskBonus?: number;
  flaskBonusByLevel?: readonly [number, number, number, number];
  freeWireStamina?: boolean;
  staminaRegenMult?: number;
  staminaRegenMultByLevel?: readonly [number, number, number, number];
  accessoryVisualStyle?: AccessoryVisualStyle;
  accessoryPrimaryColor?: string;
  accessoryAccentColor?: string;
  // Weapon tuning (extensible for future 5-hit or stretching combo weapons)
  attackMult?: number;
  attackMultByLevel?: readonly [number, number, number, number];
  attackSpeedMult?: number;
  weaponPostureMult?: number;
  weaponPostureMultByLevel?: readonly [number, number, number, number];
  rangedChargeMagic?: boolean;
  comboCount?: number;
  comboReachSteps?: [number, number, number];
  powerLabel?: string;
  intervalLabel?: string;
  comboLabel?: string;
  weaponPalette?: PlayerWeaponVisualPalette;
  // Future material enhancement support
  maxUpgradeLevel?: number;
  // Extra passive description shown in UI detail boxes
  extraEffectLabel?: string;
  // If set, this item is exclusively obtained by evolving the referenced base item ID
  obtainedViaEvolutionFrom?: string;
  // Crafting recipe (empty/undefined means non-craftable starter or evolution-only item)
  recipe?: CraftIngredient[];
  accentColor: string;
}

export interface EquipmentEvolutionDef {
  targetItemId: string;
  name: string;
  description: string;
  skillLabel: string;
  starPenalty?: number; // default 1 => Math.max(0, srcLevel - 1)
  hpBonusDelta?: number;
  attackMultDelta?: number;
  attackSpeedMultDelta?: number;
  weaponPostureMultDelta?: number;
  powerLabel?: string;
  intervalLabel?: string;
  comboLabel?: string;
  weaponPalette?: PlayerWeaponVisualPalette;
  dashDistanceMultDelta?: number;
  moveSpeedMultDelta?: number;
  yellowDamageMultDelta?: number;
  damageTakenMultDelta?: number;
  flaskBonusDelta?: number;
  accessoryVisualStyle?: AccessoryVisualStyle;
  accessoryPrimaryColor?: string;
  accessoryAccentColor?: string;
  extraEffectLabel?: string;
  recipe: CraftIngredient[];
  accentColor: string;
}

export interface ForgeRegionDef {
  id: string;
  shortLabel: string;
  areaName: string;
  nodeIndex: number;
  accentColor: string;
}

export interface ForgeSeriesBonusTier {
  count: number;
  label: string;
}

export interface ForgeBossSeriesDef {
  bossId: string;
  regionId: string;
  isSubBoss: boolean;
  isNonBoss?: boolean;
  seriesName: string;
  bossDisplayName: string;
  setId: string | null;
  accentColor: string;
  materialIds: [string, string, string] | null; // [common1, common2, rare]
  customEnhanceRecipes?: [CraftIngredient[], CraftIngredient[], CraftIngredient[]];
  customEnhanceRecipesByItemId?: Record<string, [CraftIngredient[], CraftIngredient[], CraftIngredient[]]>;
  customEnhanceStepOverridesByItemId?: Record<string, Partial<Record<0 | 1 | 2, CraftIngredient[]>>>;
  itemIds: Record<EquipmentSlot, string | null>;
  bonusTiers: ForgeSeriesBonusTier[];
  unimplemented?: boolean;
}

export const MAX_ENHANCE_LEVEL = 3;
export const ENHANCE_HP_MULTS = [1, 1.38, 1.9, 2.6] as const;
export const SERIES_ENHANCE_HP_MULTS: Record<string, readonly [number, number, number, number]> = {
  traveler: [1, 1.7, 2.89, 5.0],
  elder: [1, 1.47, 2.16, 3.2],
  ashura: [1, 1.45, 2.1, 3.05],
  seraphion: [1, 1.36, 1.86, 2.55],
  volcanos: [1, 1.38, 1.9, 2.6],
  slime: [1, 1.36, 1.85, 2.5],
  sandworm: [1, 1.26, 1.59, 2.0],
};
export const ENHANCE_ATK_MULTS = [1, 1.45, 2.1, 3.0] as const;

export function getItemHpEnhanceMults(def: EquipmentDef): readonly [number, number, number, number] {
  if (def.id.startsWith('trav_') || def.setId === 'traveler') return SERIES_ENHANCE_HP_MULTS.traveler;
  if (def.id.startsWith('elder_') || def.setId === 'elder') return SERIES_ENHANCE_HP_MULTS.elder;
  if (def.id.startsWith('ashura_') || def.setId === 'ashura') return SERIES_ENHANCE_HP_MULTS.ashura;
  if (def.id.startsWith('seraph_') || def.setId === 'seraphion') return SERIES_ENHANCE_HP_MULTS.seraphion;
  if (def.id.startsWith('volc_') || def.setId === 'volcanos') return SERIES_ENHANCE_HP_MULTS.volcanos;
  if (def.id.startsWith('slime_') || def.setId === 'slime') return SERIES_ENHANCE_HP_MULTS.slime;
  if (def.id.startsWith('sand_') || def.setId === 'sandworm') return SERIES_ENHANCE_HP_MULTS.sandworm;
  return ENHANCE_HP_MULTS;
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
    description: '修羅の武神を覆っていた漆黒の甲冑片。硬質な黒鋼に微かな金の縁飾りが残る。',
    color: '#232132',
    accentColor: '#d8a63c',
    iconKind: 'shard',
  },
  {
    id: 'ashura_violet_spark',
    name: '紫電の雷糸',
    rarity: 'COMMON',
    sourceBossId: 'ashura',
    sourceLabel: 'ダークアシュラ',
    description: '魔神の斬撃から散った紫電の残滓。妖刀や光背の駆動力を極限まで引き上げる。',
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
    color: '#ff245b',
    accentColor: '#ff89a8',
    iconKind: 'core',
  },
  {
    id: 'seraph_crystal_shard',
    name: '双晶の欠片',
    rarity: 'COMMON',
    sourceBossId: 'seraphion',
    sourceLabel: 'セラフィオン',
    description: '双刃機神の結晶剣から砕け散った蒼光の晶欠片。澄み切った硬度と魔導伝導性を併せ持つ。',
    color: '#3cc8ff',
    accentColor: '#e0fbff',
    iconKind: 'shard',
  },
  {
    id: 'seraph_alloy_plate',
    name: '機神の装甲片',
    rarity: 'COMMON',
    sourceBossId: 'seraphion',
    sourceLabel: 'セラフィオン',
    description: '黄金の縁取りが残る古代機神の外殻装甲片。黒鉄装備を進化させる際の骨格材となる。',
    color: '#2c3756',
    accentColor: '#ffdc6a',
    iconKind: 'shard',
  },
  {
    id: 'seraph_twin_core',
    name: '双刃機神の核',
    rarity: 'RARE',
    sourceBossId: 'seraphion',
    sourceLabel: 'セラフィオン',
    description: '遺構の奥で双晶大剣を統御し続けた蒼輝の動力核。黒鉄の武具にセラフィオンの力を宿らせる。',
    color: '#4cd5ff',
    accentColor: '#ffe078',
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
    bonusLabel: '奥義ゲージ ×1.80',
    bonusLabelByLevel: [
      '奥義ゲージ ×1.80',
      '奥義ゲージ ×1.80 / 一式HP +30',
      '奥義ゲージ ×1.80 / 一式HP +60',
      '奥義ゲージ ×2.00 / 一式HP +100',
    ],
    gaugeGainBonus: 0.8,
    gaugeGainBonusByLevel: [0.8, 0.8, 0.8, 1.0],
    hpBonusByLevel: [0, 30, 60, 100],
    accentColor: '#7ea8e8',
  },
  {
    id: 'volcanos',
    name: '黒鉄一式',
    armorIds: ['volc_head', 'volc_body', 'volc_legs'],
    bonusLabel: 'パリィ・溜め斬りの体幹ダメージ +15%',
    bonusLabelByLevel: [
      'パリィ・溜め斬りの体幹ダメージ +15%',
      'パリィ・溜め斬りの体幹ダメージ +25%',
      'パリィ・溜め斬りの体幹ダメージ +35%',
      'パリィ・溜め斬りの体幹ダメージ +50%',
    ],
    postureParryBonusMult: 0.15,
    postureChargeBonusMult: 0.15,
    postureBonusMultByLevel: [0.15, 0.25, 0.35, 0.5],
    accentColor: '#d4a43e',
  },
  {
    id: 'seraphion',
    name: '双晶一式',
    armorIds: ['seraph_head', 'seraph_body', 'seraph_legs'],
    bonusLabel: '溜め攻撃のチャージ速度 +30%',
    bonusLabelByLevel: [
      '溜め攻撃のチャージ速度 +30%',
      '溜め攻撃のチャージ速度 +40%',
      '溜め攻撃のチャージ速度 +50%',
      '溜め攻撃のチャージ速度 +65%',
    ],
    chargeSpeedMult: 1.3,
    chargeSpeedMultByLevel: [1.3, 1.4, 1.5, 1.65],
    accentColor: '#66eeff',
  },
  {
    id: 'slime',
    name: 'スライム一式',
    armorIds: ['slime_head', 'slime_body', 'slime_legs'],
    bonusLabel: '黄色攻撃の被ダメージ -40%',
    bonusLabelByLevel: [
      '黄色攻撃の被ダメージ -40%',
      '黄色攻撃の被ダメージ -50%',
      '黄色攻撃の被ダメージ -60%',
      '黄色攻撃の被ダメージ -70%',
    ],
    yellowDamageMult: 0.6,
    yellowDamageMultByLevel: [0.6, 0.5, 0.4, 0.3],
    accentColor: '#3ad4c6',
  },
  {
    id: 'sandworm',
    name: '砂王一式',
    armorIds: ['sand_head', 'sand_body', 'sand_legs'],
    bonusLabel: 'HP30%以下のとき攻撃力 +30%（琥珀オーラ）',
    bonusLabelByLevel: [
      'HP30%以下のとき攻撃力 +30%（琥珀オーラ）',
      'HP30%以下のとき攻撃力 +50%（琥珀オーラ）',
      'HP50%以下のとき攻撃力 +50%（琥珀オーラ）',
      'HP50%以下のとき攻撃力 +80%（琥珀オーラ）',
    ],
    lowHpAttackMult: 1.3,
    lowHpThreshold: 0.3,
    lowHpAttackMultByLevel: [1.3, 1.5, 1.5, 1.8],
    lowHpThresholdByLevel: [0.3, 0.3, 0.5, 0.5],
    accentColor: '#e8a84b',
  },
  {
    id: 'elder',
    name: '霊花一式',
    armorIds: ['elder_head', 'elder_body', 'elder_legs'],
    bonusLabel: '致死攻撃を受けても1回だけHP1で耐える',
    bonusLabelByLevel: [
      '致死攻撃を受けても1回だけHP1で耐える',
      '致死攻撃を受けても1回だけ最大HPの15%で耐える',
      '致死攻撃を受けても1回だけ最大HPの30%で耐える',
      '致死攻撃を受けても1回だけ最大HPの50%で耐える',
    ],
    surviveLethalOnce: true,
    surviveLethalHpRatioByLevel: [0, 0.15, 0.3, 0.5],
    accentColor: '#3cf2a6',
  },
  {
    id: 'ashura',
    name: '修羅一式',
    armorIds: ['ashura_head', 'ashura_body', 'ashura_legs'],
    bonusLabel: '致命の一撃ダメージ +50%',
    bonusLabelByLevel: [
      '致命の一撃ダメージ +50%',
      '致命の一撃ダメージ +65%',
      '致命の一撃ダメージ +80%',
      '致命の一撃ダメージ +100%',
    ],
    fatalDamageMult: 1.5,
    fatalDamageMultByLevel: [1.5, 1.65, 1.8, 2.0],
    accentColor: '#ff245b',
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
    maxUpgradeLevel: 3,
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
    description: '幾多の鍛冶場を渡り歩いてきた鋼の長剣。癖がなく、各ボスの通常素材だけで着実に鍛え上げられる基準の一振り。',
    isStarter: true,
    attackMult: 1.0,
    attackSpeedMult: 1.0,
    comboCount: 3,
    comboReachSteps: [26, 26, 34],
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
    dashDistanceMultByLevel: [1.8, 1.95, 2.1, 2.25],
    maxUpgradeLevel: 3,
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
    description: '黄金の翼鍔と欠け刃を持つ重量級の黒鉄大剣。振りは明確に重いが、広めの間合いと高い体幹削りで強敵を押し崩す。',
    attackMult: 1.2,
    attackSpeedMult: 0.82,
    weaponPostureMult: 1.1,
    weaponPostureMultByLevel: [1.1, 1.18, 1.26, 1.35],
    comboCount: 3,
    comboReachSteps: [32, 34, 42],
    powerLabel: 'とても高め',
    intervalLabel: '重い',
    comboLabel: '重三段切り',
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

  // === セラフィオン装備（双晶シリーズ） ===
  {
    id: 'seraph_head',
    slot: 'head',
    name: '双晶の冠兜',
    setId: 'seraphion',
    description: '黄金の三尖冠を戴いた双刃機神の兜。黒鉄の角兜を双晶の力で鍛え直すことで顕現する。',
    hpBonus: 18,
    maxUpgradeLevel: 3,
    obtainedViaEvolutionFrom: 'volc_head',
    accentColor: '#66eeff',
  },
  {
    id: 'seraph_body',
    slot: 'body',
    name: '双晶の晶鎧',
    setId: 'seraphion',
    description: '両肩に蒼晶の棘を備えた黄金縁の重鎧。胸の結晶炉が溜め斬りの闘気を急速に練り上げる。',
    hpBonus: 22,
    maxUpgradeLevel: 3,
    obtainedViaEvolutionFrom: 'volc_body',
    accentColor: '#66eeff',
  },
  {
    id: 'seraph_legs',
    slot: 'legs',
    name: '双晶の晶具足',
    setId: 'seraphion',
    description: '蒼光の膝晶と黄金の爪先を備えた機神の具足。黒鉄の脛当てより軽く、双剣の連撃を支える。',
    hpBonus: 16,
    maxUpgradeLevel: 3,
    obtainedViaEvolutionFrom: 'volc_legs',
    accentColor: '#66eeff',
  },
  {
    id: 'seraph_sword_left',
    slot: 'accessory',
    name: '結晶の双剣左',
    setId: null,
    description: '左手に携える蒼輝の結晶大剣。回避や回復の利便を割り切る代わりに、右剣と揃えた時だけ真の四段斬りを解き放つ。',
    hpBonus: 8,
    maxUpgradeLevel: 3,
    accessoryVisualStyle: 'seraph_twin_left',
    accessoryPrimaryColor: '#4cd5ff',
    accessoryAccentColor: '#ffdc6a',
    extraEffectLabel: '武器に「結晶の双剣右」を装備している時、攻撃が４段斬りに変化',
    recipe: [
      { materialId: 'seraph_crystal_shard', count: 3 },
      { materialId: 'seraph_alloy_plate', count: 2 },
      { materialId: 'seraph_twin_core', count: 1 },
    ],
    accentColor: '#66eeff',
  },
  {
    id: 'seraph_sword_right',
    slot: 'weapon',
    name: '結晶の双剣右',
    setId: null,
    description: '黄金の鍔と澄んだ氷晶の刃を持つ双刃機神の右剣。単体では軽快だが体幹削りは並み。「結晶の双剣左」と併せ持つと四段斬りへ変化する。',
    attackMult: 1.15,
    attackSpeedMult: 1.15,
    comboCount: 3,
    comboReachSteps: [30, 32, 38],
    powerLabel: '高め',
    intervalLabel: 'やや速い',
    comboLabel: '三段切り（双剣で四段斬り）',
    extraEffectLabel: '装飾に「結晶の双剣左」を装備すると双剣四段斬りに変化',
    maxUpgradeLevel: 3,
    weaponPalette: {
      bladeDark: '#2688c9',
      bladeMid: '#58d2ff',
      bladeLight: '#b8f6ff',
      edgeGlow: '#ffffff',
      hilt: '#e5a93b',
      slashLight: '#66e8ff',
      slashHeavy: '#e0fbff',
      slashUlt: '#ffe073',
      charge1: '#58d2ff',
      charge2: '#c8f8ff',
      charge3: '#ffe073',
    },
    recipe: [
      { materialId: 'seraph_crystal_shard', count: 4 },
      { materialId: 'seraph_alloy_plate', count: 3 },
      { materialId: 'seraph_twin_core', count: 1 },
    ],
    accentColor: '#66eeff',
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
    description: '深淵からついてきた小さなスライム。主人の後ろを地面に沿ってぷよぷよ跳ね、聖杯瓶の回復量を高める。',
    hpBonus: 10,
    healBonus: 10,
    healBonusByLevel: [10, 15, 20, 26],
    maxUpgradeLevel: 3,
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
    description: '澄んだ蒼緑の粘体を刃状に固めた超伸縮剣。単発の威力は控えめだが、速い連撃と三段目の圧倒的なリーチで安全に間合いを制する。',
    attackMult: 0.85,
    attackSpeedMult: 1.3,
    comboCount: 3,
    comboReachSteps: [30, 42, 54],
    powerLabel: '控えめ',
    intervalLabel: '速い',
    comboLabel: '超伸縮三段切り',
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
    moveSpeedMultByLevel: [1.2, 1.32, 1.46, 1.6],
    maxUpgradeLevel: 3,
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
    description: '暴君の牙を研ぎ上げた超短の片刃剣。極めて短いリーチと被ダメージ増の危うさと引き換えに、鍛え上げるほど桁外れの威力を解き放つ。',
    attackMult: 1.35,
    attackMultByLevel: [1.35, 2.15, 3.3, 5.0],
    attackSpeedMult: 1.25,
    damageTakenMult: 1.25,
    comboCount: 3,
    comboReachSteps: [20, 22, 26],
    powerLabel: '桁外れ',
    intervalLabel: '速い',
    comboLabel: '超短三段切り',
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
    flaskBonusByLevel: [1, 1, 1, 2],
    maxUpgradeLevel: 3,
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
    description: '黄金の三日月冠に翠玉核を掲げる魔導杖。近接威力は低く振りもやや重いが、強化と攻撃バフが乗る溜め魔法弾で安全圏から砲撃できる。',
    attackMult: 0.72,
    attackSpeedMult: 0.95,
    rangedChargeMagic: true,
    comboCount: 3,
    comboReachSteps: [26, 28, 32],
    powerLabel: '低め',
    intervalLabel: 'やや重い',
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
    description: '黄金の前立と漆黒の大角を戴く武神兜。闇の奥から紅蓮の隻眼が鋭く睨み据える。',
    hpBonus: 16,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 3 },
      { materialId: 'ashura_violet_spark', count: 2 },
    ],
    accentColor: '#ff245b',
  },
  {
    id: 'ashura_body',
    slot: 'body',
    name: '修羅の黒甲',
    setId: 'ashura',
    description: '黄金の縁取りを施した漆黒の武者鎧。胸元の紅蓮核が闘気に応じて静かに脈打つ。',
    hpBonus: 22,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 4 },
      { materialId: 'ashura_violet_spark', count: 2 },
      { materialId: 'ashura_crimson_soul', count: 1 },
    ],
    accentColor: '#ff245b',
  },
  {
    id: 'ashura_legs',
    slot: 'legs',
    name: '修羅の脛具足',
    setId: 'ashura',
    description: '紅の飾りを配した草摺と漆黒の脛当て。重厚でありながら踏み込みに迷いがない。',
    hpBonus: 14,
    maxUpgradeLevel: 3,
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 2 },
      { materialId: 'ashura_violet_spark', count: 2 },
    ],
    accentColor: '#ff245b',
  },
  {
    id: 'ashura_ring_acc',
    slot: 'accessory',
    name: '紫電の魔輪',
    setId: null,
    description: '背後に回り続ける黄金の棘付き光背。ワイヤー移動でスタミナを消費せず、強化するとスタミナ回復速度が高まる。',
    hpBonus: 8,
    freeWireStamina: true,
    staminaRegenMult: 1.0,
    staminaRegenMultByLevel: [1.0, 1.2, 1.4, 1.65],
    maxUpgradeLevel: 3,
    accessoryVisualStyle: 'ashura_ring',
    accessoryPrimaryColor: '#d4a23a',
    accessoryAccentColor: '#f6d468',
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 2 },
      { materialId: 'ashura_violet_spark', count: 2 },
      { materialId: 'ashura_crimson_soul', count: 1 },
    ],
    accentColor: '#d4a23a',
  },
  {
    id: 'ashura_blade',
    slot: 'weapon',
    name: '紫電妖刀・六臂',
    setId: null,
    description: '漆黒の峰に紅蓮の刃を宿した黄金鍔の妖刀。残像を生む極短間隔の六連斬を繰り出し、最終強化で全五種の核を宿すことで真価を発揮する。',
    attackMult: 1.05,
    attackSpeedMult: 1.7,
    comboCount: 6,
    comboReachSteps: [30, 33, 38],
    powerLabel: 'やや高め',
    intervalLabel: '極短',
    comboLabel: '六連斬',
    maxUpgradeLevel: 3,
    weaponPalette: {
      bladeDark: '#12111a',
      bladeMid: '#232132',
      bladeLight: '#3a374f',
      edgeGlow: '#ff245b',
      hilt: '#d8a63c',
      slashLight: '#ff245b',
      slashHeavy: '#ff7096',
      slashUlt: '#f6d468',
      charge1: '#ff245b',
      charge2: '#d8a63c',
      charge3: '#ffe8a3',
    },
    recipe: [
      { materialId: 'ashura_obsidian_shard', count: 2 },
      { materialId: 'ashura_violet_spark', count: 3 },
      { materialId: 'ashura_crimson_soul', count: 1 },
    ],
    accentColor: '#ff245b',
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
  seraphion: {
    bossId: 'seraphion',
    common: {
      C: [
        { materialId: 'seraph_crystal_shard', min: 2, max: 3, chance: 1 },
        { materialId: 'seraph_alloy_plate', min: 2, max: 2, chance: 1 },
      ],
      B: [
        { materialId: 'seraph_crystal_shard', min: 3, max: 4, chance: 1 },
        { materialId: 'seraph_alloy_plate', min: 2, max: 3, chance: 1 },
      ],
      A: [
        { materialId: 'seraph_crystal_shard', min: 4, max: 5, chance: 1 },
        { materialId: 'seraph_alloy_plate', min: 3, max: 4, chance: 1 },
      ],
      S: [
        { materialId: 'seraph_crystal_shard', min: 5, max: 6, chance: 1 },
        { materialId: 'seraph_alloy_plate', min: 4, max: 5, chance: 1 },
      ],
    },
    rare: {
      materialId: 'seraph_twin_core',
      chanceByRank: { C: 0.35, B: 0.55, A: 0.75, S: 1.0 },
      pityByRank: { C: 3, B: 2, A: 2, S: 1 },
    },
  },
};

export const FORGE_REGIONS: ForgeRegionDef[] = [
  { id: 'region_1', shortLabel: '地方1', areaName: '古代遺跡', nodeIndex: 1, accentColor: '#44bbff' },
  { id: 'region_2', shortLabel: '地方2', areaName: '水没の廃都', nodeIndex: 2, accentColor: '#33eeaa' },
  { id: 'region_3', shortLabel: '地方3', areaName: '灼熱砂漠', nodeIndex: 3, accentColor: '#eeaa44' },
  { id: 'region_4', shortLabel: '地方4', areaName: '聖域の森', nodeIndex: 4, accentColor: '#3cf2a6' },
  { id: 'region_5', shortLabel: '地方5', areaName: '修羅の霊峰', nodeIndex: 5, accentColor: '#cc55ff' },
];

export const FORGE_BOSS_SERIES: ForgeBossSeriesDef[] = [
  {
    bossId: 'traveler',
    regionId: 'starter',
    isSubBoss: false,
    isNonBoss: true,
    seriesName: '旅人シリーズ',
    bossDisplayName: '初期装備（全ボスの核で強化）',
    setId: 'traveler',
    accentColor: '#7ea8e8',
    materialIds: null,
    customEnhanceRecipes: [
      [
        { materialId: 'volc_ancient_core', count: 1 },
        { materialId: 'slime_abyss_core', count: 1 },
      ],
      [
        { materialId: 'sand_scorched_core', count: 1 },
        { materialId: 'elder_azure_core', count: 1 },
        { materialId: 'ashura_crimson_soul', count: 1 },
      ],
      [
        { materialId: 'volc_ancient_core', count: 1 },
        { materialId: 'slime_abyss_core', count: 1 },
        { materialId: 'sand_scorched_core', count: 1 },
        { materialId: 'elder_azure_core', count: 1 },
        { materialId: 'ashura_crimson_soul', count: 1 },
      ],
    ],
    customEnhanceRecipesByItemId: {
      trav_sword: [
        [
          { materialId: 'volc_iron_shard', count: 4 },
          { materialId: 'volc_azure_ember', count: 3 },
          { materialId: 'slime_gel_drop', count: 3 },
        ],
        [
          { materialId: 'slime_gel_chunk', count: 4 },
          { materialId: 'sand_carapace_shard', count: 4 },
          { materialId: 'sand_fang_shard', count: 4 },
          { materialId: 'elder_petal_shard', count: 4 },
        ],
        [
          { materialId: 'volc_iron_shard', count: 5 },
          { materialId: 'slime_gel_drop', count: 5 },
          { materialId: 'sand_fang_shard', count: 5 },
          { materialId: 'elder_gold_vein', count: 5 },
          { materialId: 'ashura_obsidian_shard', count: 5 },
        ],
      ],
    },
    itemIds: {
      weapon: 'trav_sword',
      head: 'trav_head',
      body: 'trav_body',
      legs: 'trav_legs',
      accessory: 'trav_cloak',
    },
    bonusTiers: [
      { count: 3, label: '防具3部位: 奥義ゲージ ×1.80〜×2.00 / 一式HP +0〜+100' },
    ],
  },
  {
    bossId: 'volcanos',
    regionId: 'region_1',
    isSubBoss: false,
    seriesName: '黒鉄シリーズ',
    bossDisplayName: '深淵の鉄巨人 ヴォルカノス',
    setId: 'volcanos',
    accentColor: '#5db8f0',
    materialIds: ['volc_iron_shard', 'volc_azure_ember', 'volc_ancient_core'],
    itemIds: {
      weapon: 'volc_sword',
      head: 'volc_head',
      body: 'volc_body',
      legs: 'volc_legs',
      accessory: 'volc_emblem',
    },
    bonusTiers: [
      { count: 3, label: '防具3部位: パリィ・溜め斬りの体幹削り +15%〜+50%' },
    ],
  },
  {
    bossId: 'seraphion',
    regionId: 'region_1',
    isSubBoss: true,
    seriesName: '双晶シリーズ',
    bossDisplayName: '遺構の双刃機神 セラフィオン',
    setId: 'seraphion',
    accentColor: '#66eeff',
    materialIds: ['seraph_crystal_shard', 'seraph_alloy_plate', 'seraph_twin_core'],
    itemIds: {
      weapon: 'seraph_sword_right',
      head: 'seraph_head',
      body: 'seraph_body',
      legs: 'seraph_legs',
      accessory: 'seraph_sword_left',
    },
    bonusTiers: [
      { count: 3, label: '防具3部位: 溜め攻撃のチャージ速度 +30%〜+65%' },
    ],
  },
  {
    bossId: 'slime',
    regionId: 'region_2',
    isSubBoss: false,
    seriesName: 'スライムシリーズ',
    bossDisplayName: '崩食の粘液王 ゲル・アビス',
    setId: 'slime',
    accentColor: '#30baa8',
    materialIds: ['slime_gel_drop', 'slime_gel_chunk', 'slime_abyss_core'],
    itemIds: {
      weapon: 'slime_sword',
      head: 'slime_head',
      body: 'slime_body',
      legs: 'slime_legs',
      accessory: 'slime_pet',
    },
    bonusTiers: [
      { count: 3, label: '防具3部位: 黄色攻撃の被ダメージ -40%〜-70%' },
    ],
  },
  {
    bossId: 'gar_scheltzer',
    regionId: 'region_2',
    isSubBoss: true,
    seriesName: 'ガル・シェルツァー装備',
    bossDisplayName: '重殻の砲戦蝸牛 ガル・シェルツァー',
    setId: null,
    accentColor: '#3ee8a8',
    materialIds: null,
    itemIds: {
      weapon: null,
      head: null,
      body: null,
      legs: null,
      accessory: null,
    },
    bonusTiers: [],
    unimplemented: true,
  },
  {
    bossId: 'sandworm',
    regionId: 'region_3',
    isSubBoss: false,
    seriesName: '砂王シリーズ',
    bossDisplayName: '砂漠の穿孔王 デザート・イーター',
    setId: 'sandworm',
    accentColor: '#e8a84b',
    materialIds: ['sand_carapace_shard', 'sand_fang_shard', 'sand_scorched_core'],
    itemIds: {
      weapon: 'sand_sword',
      head: 'sand_head',
      body: 'sand_body',
      legs: 'sand_legs',
      accessory: 'sand_tail',
    },
    bonusTiers: [
      { count: 3, label: '防具3部位: HP30〜50%以下で攻撃力 +30%〜+80%' },
    ],
  },
  {
    bossId: 'nature',
    regionId: 'region_4',
    isSubBoss: false,
    seriesName: '霊花シリーズ',
    bossDisplayName: '自然魔導生命体 エルダ・コア',
    setId: 'elder',
    accentColor: '#3cf2a6',
    materialIds: ['elder_petal_shard', 'elder_gold_vein', 'elder_azure_core'],
    itemIds: {
      weapon: 'elder_staff',
      head: 'elder_head',
      body: 'elder_body',
      legs: 'elder_legs',
      accessory: 'elder_core_acc',
    },
    bonusTiers: [
      { count: 3, label: '防具3部位: 致死攻撃を1回HP1〜50%で耐える' },
    ],
  },
  {
    bossId: 'ashura',
    regionId: 'region_5',
    isSubBoss: false,
    seriesName: '修羅シリーズ',
    bossDisplayName: '修羅の魔神 ダークアシュラ',
    setId: 'ashura',
    accentColor: '#ff245b',
    materialIds: ['ashura_obsidian_shard', 'ashura_violet_spark', 'ashura_crimson_soul'],
    customEnhanceStepOverridesByItemId: {
      ashura_blade: {
        2: [
          { materialId: 'volc_ancient_core', count: 1 },
          { materialId: 'slime_abyss_core', count: 1 },
          { materialId: 'sand_scorched_core', count: 1 },
          { materialId: 'elder_azure_core', count: 1 },
          { materialId: 'ashura_crimson_soul', count: 1 },
        ],
      },
    },
    itemIds: {
      weapon: 'ashura_blade',
      head: 'ashura_head',
      body: 'ashura_body',
      legs: 'ashura_legs',
      accessory: 'ashura_ring_acc',
    },
    bonusTiers: [
      { count: 3, label: '防具3部位: 致命の一撃ダメージ +50%〜+100%' },
    ],
  },
];

export const FORGE_BOSS_SERIES_BY_ITEM_ID: Record<string, ForgeBossSeriesDef> = (() => {
  const out: Record<string, ForgeBossSeriesDef> = {};
  for (const s of FORGE_BOSS_SERIES) {
    for (const id of Object.values(s.itemIds)) {
      if (id && !out[id]) out[id] = s;
    }
  }
  return out;
})();

/**
 * 実装済みの進化先装備のみを登録するレジストリ。
 * 現在まだ正式な進化装備は未実装のため空にしておき、勝手な仮装備は生成しない。
 * （将来的に異種ボス素材の複合レシピも含め、実装時にここへ追加可能）
 */
export const IMPLEMENTED_EVOLUTIONS: Record<string, EquipmentEvolutionDef> = {
  volc_head: {
    targetItemId: 'seraph_head',
    name: '双晶の冠兜',
    description: '黄金の三尖冠を戴いた双刃機神の兜。黒鉄の角兜を双晶の力で鍛え直すことで顕現する。',
    skillLabel: '双晶シリーズ進化（★-1継承）',
    starPenalty: 1,
    recipe: [
      { materialId: 'seraph_crystal_shard', count: 3 },
      { materialId: 'seraph_alloy_plate', count: 2 },
    ],
    accentColor: '#66eeff',
  },
  volc_body: {
    targetItemId: 'seraph_body',
    name: '双晶の晶鎧',
    description: '両肩に蒼晶の棘を備えた黄金縁の重鎧。胸の結晶炉が溜め斬りの闘気を急速に練り上げる。',
    skillLabel: '双晶シリーズ進化（★-1継承）',
    starPenalty: 1,
    recipe: [
      { materialId: 'seraph_crystal_shard', count: 4 },
      { materialId: 'seraph_alloy_plate', count: 3 },
      { materialId: 'seraph_twin_core', count: 1 },
    ],
    accentColor: '#66eeff',
  },
  volc_legs: {
    targetItemId: 'seraph_legs',
    name: '双晶の晶具足',
    description: '蒼光の膝晶と黄金の爪先を備えた機神の具足。黒鉄の脛当てより軽く、双剣の連撃を支える。',
    skillLabel: '双晶シリーズ進化（★-1継承）',
    starPenalty: 1,
    recipe: [
      { materialId: 'seraph_crystal_shard', count: 2 },
      { materialId: 'seraph_alloy_plate', count: 2 },
    ],
    accentColor: '#66eeff',
  },
};

/**
 * 将来的に「黒鉄装備＋デザート・イーター素材」のような異種ボス複合レシピを追加する際はこちらへ登録。
 */
export const EVOLUTION_RECIPE_OVERRIDES: Record<string, CraftIngredient[]> = {};

export function getEquipmentEvolutionDef(def: EquipmentDef): EquipmentEvolutionDef | null {
  const evo = IMPLEMENTED_EVOLUTIONS[def.id];
  if (!evo) return null;
  const overrideRecipe = EVOLUTION_RECIPE_OVERRIDES[def.id];
  return overrideRecipe ? { ...evo, recipe: overrideRecipe } : evo;
}

export function getEvolvedStarLevel(sourceLevel: number, evo: EquipmentEvolutionDef): number {
  const penalty = evo.starPenalty ?? 1;
  return Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(sourceLevel) - penalty));
}

export function getEnhanceRecipe(def: EquipmentDef, currentLevel: number): CraftIngredient[] {
  const series = FORGE_BOSS_SERIES_BY_ITEM_ID[def.id];
  if (!series || currentLevel < 0 || currentLevel >= MAX_ENHANCE_LEVEL) return [];
  const stepOverride = series.customEnhanceStepOverridesByItemId?.[def.id]?.[currentLevel as 0 | 1 | 2];
  if (stepOverride) return stepOverride;
  const itemRecipes = series.customEnhanceRecipesByItemId?.[def.id];
  if (itemRecipes) return itemRecipes[currentLevel] ?? [];
  if (series.customEnhanceRecipes) {
    return series.customEnhanceRecipes[currentLevel] ?? [];
  }
  if (!series.materialIds) return [];
  const [c1, c2, rare] = series.materialIds;
  if (currentLevel === 0) {
    return [
      { materialId: c1, count: 4 },
      { materialId: c2, count: 3 },
      { materialId: rare, count: 1 },
    ];
  }
  if (currentLevel === 1) {
    return [
      { materialId: c1, count: 6 },
      { materialId: c2, count: 5 },
      { materialId: rare, count: 2 },
    ];
  }
  return [
    { materialId: c1, count: 9 },
    { materialId: c2, count: 7 },
    { materialId: rare, count: 3 },
  ];
}

export function getSetMinArmorLevel(
  setDef: EquipmentSetDef,
  upgradeLevels: Record<string, number>
): number {
  const lvH = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(upgradeLevels[setDef.armorIds[0]] ?? 0)));
  const lvB = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(upgradeLevels[setDef.armorIds[1]] ?? 0)));
  const lvL = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(upgradeLevels[setDef.armorIds[2]] ?? 0)));
  return Math.min(lvH, lvB, lvL);
}

export function getEffectiveSetBonusLabel(setDef: EquipmentSetDef, minLevel: number): string {
  const lv = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(minLevel)));
  return setDef.bonusLabelByLevel?.[lv] ?? setDef.bonusLabel;
}

export function getRecipeSourceLabels(recipe: CraftIngredient[]): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const ing of recipe) {
    if (ing.count <= 0) continue;
    const mat = MATERIAL_MAP[ing.materialId];
    if (!mat) continue;
    if (!seen.has(mat.sourceLabel)) {
      seen.add(mat.sourceLabel);
      labels.push(mat.sourceLabel);
    }
  }
  return labels;
}

export function getEffectiveItemValues(
  def: EquipmentDef,
  enhanceLevel = 0,
  evolved = false
) {
  const lv = Math.max(0, Math.min(MAX_ENHANCE_LEVEL, Math.floor(enhanceLevel)));
  const evo = evolved ? getEquipmentEvolutionDef(def) : null;
  const hpMults = getItemHpEnhanceMults(def);
  const hpBase = def.hpBonus ?? 0;
  const hpBonus =
    hpBase > 0
      ? Math.round(hpBase * hpMults[lv]) + (evo?.hpBonusDelta ?? 0)
      : evo?.hpBonusDelta ?? 0;
  const attackMult =
    def.slot === 'weapon'
      ? Number(
          (
            (def.attackMultByLevel
              ? def.attackMultByLevel[lv]
              : (def.attackMult ?? 1) * ENHANCE_ATK_MULTS[lv]) + (evo?.attackMultDelta ?? 0)
          ).toFixed(2)
        )
      : undefined;
  const weaponPostureMult =
    def.slot === 'weapon'
      ? Number(
          (
            (def.weaponPostureMultByLevel
              ? def.weaponPostureMultByLevel[lv]
              : (def.weaponPostureMult ?? 1)) + (evo?.weaponPostureMultDelta ?? 0)
          ).toFixed(2)
        )
      : undefined;
  const dashBase = def.dashDistanceMultByLevel ? def.dashDistanceMultByLevel[lv] : def.dashDistanceMult;
  const dashDistanceMult =
    dashBase !== undefined
      ? Number((dashBase + (evo?.dashDistanceMultDelta ?? 0)).toFixed(2))
      : undefined;
  const moveBase = def.moveSpeedMultByLevel ? def.moveSpeedMultByLevel[lv] : def.moveSpeedMult;
  const moveSpeedMult =
    moveBase !== undefined
      ? Number((moveBase + (evo?.moveSpeedMultDelta ?? 0)).toFixed(2))
      : undefined;
  const yellowDamageMult =
    def.yellowDamageMult !== undefined
      ? Number(
          Math.max(0.5, def.yellowDamageMult + (evo?.yellowDamageMultDelta ?? 0)).toFixed(2)
        )
      : undefined;
  const healBonus = def.healBonusByLevel ? def.healBonusByLevel[lv] : (def.healBonus ?? 0);
  const flaskBase = def.flaskBonusByLevel ? def.flaskBonusByLevel[lv] : (def.flaskBonus ?? 0);
  const flaskBonus = flaskBase + (evo?.flaskBonusDelta ?? 0);
  const staminaRegenMult = def.staminaRegenMultByLevel
    ? def.staminaRegenMultByLevel[lv]
    : def.staminaRegenMult;
  const displayName = evo ? evo.name : def.name;
  const description = evo ? evo.description : def.description;
  return {
    displayName,
    description,
    hpBonus,
    attackMult,
    weaponPostureMult,
    dashDistanceMult,
    moveSpeedMult,
    yellowDamageMult,
    healBonus,
    flaskBonus,
    staminaRegenMult,
    extraEffectLabel: def.extraEffectLabel ?? evo?.extraEffectLabel,
  };
}

export interface PersistedEquipmentState {
  equipped: Record<EquipmentSlot, string | null>;
  ownedIds: string[];
  upgradeLevels: Record<string, number>;
  evolvedIds: string[];
  materials: Record<string, number>;
  rarePity: Record<string, number>;
}

export function createStarterEquipmentState(): PersistedEquipmentState {
  return {
    equipped: { ...STARTER_EQUIPPED },
    ownedIds: [...STARTER_OWNED_IDS],
    upgradeLevels: {},
    evolvedIds: [],
    materials: {},
    rarePity: {},
  };
}

export function createDevCompleteEquipmentState(): PersistedEquipmentState {
  const materials: Record<string, number> = {};
  for (const m of MATERIALS) {
    materials[m.id] = 99;
  }

  // Include all craftable & starter items; leave evolution-only Seraphion armor unowned
  // so players can immediately test Volcanos -> Seraphion evolution (with -1 star carryover).
  const ownedIds = EQUIPMENT_LIST.filter((e) => !e.obtainedViaEvolutionFrom).map((e) => e.id);

  return {
    equipped: { ...STARTER_EQUIPPED },
    ownedIds,
    upgradeLevels: {
      volc_head: 3,
      volc_body: 2,
      volc_legs: 1,
      slime_sword: 1,
    },
    evolvedIds: [],
    materials,
    rarePity: {},
  };
}

const LEGACY_VOLC_TO_SERAPH_MAP: Record<string, { targetId: string; consumesBase: boolean; slot: EquipmentSlot }> = {
  volc_head: { targetId: 'seraph_head', consumesBase: true, slot: 'head' },
  volc_body: { targetId: 'seraph_body', consumesBase: true, slot: 'body' },
  volc_legs: { targetId: 'seraph_legs', consumesBase: true, slot: 'legs' },
  volc_emblem: { targetId: 'seraph_sword_left', consumesBase: false, slot: 'accessory' },
  volc_sword: { targetId: 'seraph_sword_right', consumesBase: false, slot: 'weapon' },
};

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
        upgradeLevels[k] = Math.min(MAX_ENHANCE_LEVEL, Math.floor(v));
      }
    }
  }

  // Safely migrate legacy evolvedIds onto independent Seraphion item IDs
  const evolvedSet = new Set<string>();
  if (Array.isArray(obj.evolvedIds)) {
    for (const id of obj.evolvedIds) {
      if (typeof id !== 'string') continue;
      const legacy = LEGACY_VOLC_TO_SERAPH_MAP[id];
      if (legacy && EQUIPMENT_MAP[legacy.targetId]) {
        const srcLv = upgradeLevels[id] ?? 0;
        ownedSet.add(legacy.targetId);
        if (legacy.consumesBase) {
          const nextLv = Math.max(0, srcLv - 1);
          if (nextLv > 0) upgradeLevels[legacy.targetId] = nextLv;
          ownedSet.delete(id);
          delete upgradeLevels[id];
          if (equipped[legacy.slot] === id) equipped[legacy.slot] = legacy.targetId;
        } else {
          if (srcLv > 0 && !upgradeLevels[legacy.targetId]) {
            upgradeLevels[legacy.targetId] = srcLv;
          }
          if (equipped[legacy.slot] === id) equipped[legacy.slot] = legacy.targetId;
        }
        continue;
      }
      if (ownedSet.has(id) && EQUIPMENT_MAP[id]) {
        evolvedSet.add(id);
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
    evolvedIds: Array.from(evolvedSet),
    materials,
    rarePity,
  };
}

export function computePlayerStats(
  equipped: Record<EquipmentSlot, string | null>,
  upgradeLevels: Record<string, number> = {},
  evolvedIds: string[] = []
): PlayerComputedStats {
  const evolvedSet = new Set(evolvedIds);
  const head = equipped.head ? EQUIPMENT_MAP[equipped.head] : null;
  const body = equipped.body ? EQUIPMENT_MAP[equipped.body] : null;
  const legs = equipped.legs ? EQUIPMENT_MAP[equipped.legs] : null;
  const accessory = equipped.accessory ? EQUIPMENT_MAP[equipped.accessory] : null;
  const weapon = equipped.weapon ? EQUIPMENT_MAP[equipped.weapon] : null;

  const headEff = head ? getEffectiveItemValues(head, upgradeLevels[head.id] ?? 0, evolvedSet.has(head.id)) : null;
  const bodyEff = body ? getEffectiveItemValues(body, upgradeLevels[body.id] ?? 0, evolvedSet.has(body.id)) : null;
  const legsEff = legs ? getEffectiveItemValues(legs, upgradeLevels[legs.id] ?? 0, evolvedSet.has(legs.id)) : null;
  const accEff = accessory ? getEffectiveItemValues(accessory, upgradeLevels[accessory.id] ?? 0, evolvedSet.has(accessory.id)) : null;
  const wepEff = weapon ? getEffectiveItemValues(weapon, upgradeLevels[weapon.id] ?? 0, evolvedSet.has(weapon.id)) : null;

  const armorHpBonus = (headEff?.hpBonus ?? 0) + (bodyEff?.hpBonus ?? 0) + (legsEff?.hpBonus ?? 0);
  const accessoryHpBonus = accEff?.hpBonus ?? 0;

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

  const activeSetMinLevel = activeSet ? getSetMinArmorLevel(activeSet, upgradeLevels) : 0;
  const activeSetBonusLabel = activeSet ? getEffectiveSetBonusLabel(activeSet, activeSetMinLevel) : null;

  const setHpBonus = activeSet
    ? activeSet.hpBonusByLevel
      ? activeSet.hpBonusByLevel[activeSetMinLevel]
      : (activeSet.hpBonus ?? 0)
    : 0;
  const maxHp = BARE_BASE_HP + armorHpBonus + accessoryHpBonus + setHpBonus;

  const setGaugeBonus = activeSet
    ? activeSet.gaugeGainBonusByLevel
      ? activeSet.gaugeGainBonusByLevel[activeSetMinLevel]
      : (activeSet.gaugeGainBonus ?? 0)
    : 0;
  const gaugeGainMult = Number(
    (BARE_GAUGE_GAIN_MULT + setGaugeBonus + (accessory?.gaugeGainBonus ?? 0)).toFixed(2)
  );
  const parryGaugeBonus = accessory?.parryGaugeBonus ?? 0;
  const chargeHitGaugeBonus = accessory?.chargeHitGaugeBonus ?? 0;

  const setPostureBonus = activeSet
    ? activeSet.postureBonusMultByLevel
      ? activeSet.postureBonusMultByLevel[activeSetMinLevel]
      : (activeSet.postureParryBonusMult ?? 0)
    : 0;
  const postureParryMult = 1 + (activeSet?.postureBonusMultByLevel ? setPostureBonus : (activeSet?.postureParryBonusMult ?? 0));
  const postureChargeMult = 1 + (activeSet?.postureBonusMultByLevel ? setPostureBonus : (activeSet?.postureChargeBonusMult ?? 0));
  const dashDistanceMult = accEff?.dashDistanceMult ?? 1.0;
  const healBonus = (activeSet?.healBonus ?? 0) + (accEff?.healBonus ?? 0);
  const setYellowMult = activeSet
    ? activeSet.yellowDamageMultByLevel
      ? activeSet.yellowDamageMultByLevel[activeSetMinLevel]
      : (activeSet.yellowDamageMult ?? 1.0)
    : 1.0;
  const yellowDamageMult = Number(((accEff?.yellowDamageMult ?? 1.0) * setYellowMult).toFixed(2));
  const damageTakenMult = weapon?.damageTakenMult ?? 1.0;
  const moveSpeedMult = accEff?.moveSpeedMult ?? 1.0;
  const lowHpAttackMult = activeSet
    ? activeSet.lowHpAttackMultByLevel
      ? activeSet.lowHpAttackMultByLevel[activeSetMinLevel]
      : (activeSet.lowHpAttackMult ?? 1.0)
    : 1.0;
  const lowHpThreshold = activeSet
    ? activeSet.lowHpThresholdByLevel
      ? activeSet.lowHpThresholdByLevel[activeSetMinLevel]
      : (activeSet.lowHpThreshold ?? 0)
    : 0;
  const flaskBonus = accEff?.flaskBonus ?? 0;
  const surviveLethalOnce = Boolean(activeSet?.surviveLethalOnce);
  const surviveLethalHpRatio = activeSet?.surviveLethalHpRatioByLevel
    ? activeSet.surviveLethalHpRatioByLevel[activeSetMinLevel]
    : 0;
  const fatalDamageMult = activeSet
    ? activeSet.fatalDamageMultByLevel
      ? activeSet.fatalDamageMultByLevel[activeSetMinLevel]
      : (activeSet.fatalDamageMult ?? 1.0)
    : 1.0;
  const freeWireStamina = Boolean(accessory?.freeWireStamina);
  const staminaRegenMult = accEff?.staminaRegenMult ?? 1.0;
  const rangedChargeMagic = Boolean(weapon?.rangedChargeMagic);
  const attackSpeedMult = Number((weapon?.attackSpeedMult ?? 1.0).toFixed(2));
  const chargeSpeedMult = activeSet
    ? activeSet.chargeSpeedMultByLevel
      ? activeSet.chargeSpeedMultByLevel[activeSetMinLevel]
      : (activeSet.chargeSpeedMult ?? 1.0)
    : 1.0;
  const dualBladeCombo4 =
    equipped.weapon === 'seraph_sword_right' &&
    equipped.accessory === 'seraph_sword_left';
  const comboCount = dualBladeCombo4 ? 4 : (weapon?.comboCount ?? 3);
  const comboReachSteps = dualBladeCombo4
    ? ([34, 36, 40, 46] as unknown as [number, number, number])
    : weapon?.comboReachSteps;

  return {
    baseHp: BARE_BASE_HP,
    armorHpBonus,
    setHpBonus,
    maxHp,
    activeSetId: activeSet?.id ?? null,
    activeSetName: activeSet?.name ?? null,
    activeSetBonusLabel,
    activeSetMinLevel,
    gaugeGainMult,
    parryGaugeBonus,
    chargeHitGaugeBonus,
    attackMult: wepEff?.attackMult ?? 0.9, // bare rusty shortblade is slightly weaker than traveler sword
    attackSpeedMult,
    comboReachSteps,
    healBonus,
    yellowDamageMult,
    damageTakenMult,
    moveSpeedMult,
    lowHpAttackMult,
    lowHpThreshold,
    flaskBonus,
    surviveLethalOnce,
    surviveLethalHpRatio,
    fatalDamageMult,
    freeWireStamina,
    staminaRegenMult,
    rangedChargeMagic,
    dashDistanceMult,
    postureParryMult,
    postureChargeMult,
    weaponPostureMult: wepEff?.weaponPostureMult ?? 1.0,
    comboCount,
    chargeSpeedMult,
    dualBladeCombo4,
    evolvedIds: [...evolvedIds],
    weaponName: wepEff?.displayName ?? '錆びた短剣（未装備）',
    weaponPowerLabel: weapon?.powerLabel ?? '低め',
    weaponIntervalLabel: weapon?.intervalLabel ?? 'ふつう',
    weaponComboLabel: dualBladeCombo4
      ? '双剣四段斬り'
      : (weapon?.comboLabel ?? '三段切り'),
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
    evolvedIds: [...state.evolvedIds],
    materials: { ...state.materials },
    rarePity: { ...state.rarePity },
    stats: computePlayerStats(state.equipped, state.upgradeLevels, state.evolvedIds),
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

export function canEnhanceEquipment(
  def: EquipmentDef,
  ownedIds: string[],
  upgradeLevels: Record<string, number>,
  materials: Record<string, number>
): boolean {
  if (!ownedIds.includes(def.id)) return false;
  const lv = upgradeLevels[def.id] ?? 0;
  if (lv >= MAX_ENHANCE_LEVEL) return false;
  const recipe = getEnhanceRecipe(def, lv);
  if (recipe.length === 0) return false;
  return recipe.every((ing) => ing.count <= 0 || (materials[ing.materialId] ?? 0) >= ing.count);
}

export function canEvolveEquipment(
  def: EquipmentDef,
  ownedIds: string[],
  _upgradeLevels: Record<string, number>,
  _evolvedIds: string[],
  materials: Record<string, number>
): boolean {
  if (!ownedIds.includes(def.id)) return false;
  const evo = getEquipmentEvolutionDef(def);
  if (!evo) return false;
  if (ownedIds.includes(evo.targetItemId)) return false;
  return evo.recipe.every((ing) => ing.count <= 0 || (materials[ing.materialId] ?? 0) >= ing.count);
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

export interface MaterialRankDropRow {
  rank: BossRank;
  countLabel: string;
  chancePct: number;
  pity?: number;
}

export interface MaterialDropInfo {
  bossId: string;
  bossLabel: string;
  isRare: boolean;
  ranks: MaterialRankDropRow[];
}

export function getMaterialDropInfo(materialId: string): MaterialDropInfo | null {
  const mat = MATERIAL_MAP[materialId];
  if (!mat) return null;
  const table = BOSS_DROP_TABLES[mat.sourceBossId];
  if (!table) return null;
  const ranksOrder: BossRank[] = ['C', 'B', 'A', 'S'];

  if (table.rare.materialId === materialId) {
    return {
      bossId: mat.sourceBossId,
      bossLabel: mat.sourceLabel,
      isRare: true,
      ranks: ranksOrder.map((rank) => ({
        rank,
        countLabel: '×1',
        chancePct: Math.round(table.rare.chanceByRank[rank] * 100),
        pity: table.rare.pityByRank[rank],
      })),
    };
  }

  return {
    bossId: mat.sourceBossId,
    bossLabel: mat.sourceLabel,
    isRare: false,
    ranks: ranksOrder.map((rank) => {
      const found = table.common[rank].find((e) => e.materialId === materialId);
      if (!found) {
        return { rank, countLabel: '—', chancePct: 0 };
      }
      return {
        rank,
        countLabel: found.min === found.max ? `×${found.min}` : `×${found.min}〜${found.max}`,
        chancePct: Math.round(found.chance * 100),
      };
    }),
  };
}

export interface MaterialUsageEntry {
  itemId: string;
  itemName: string;
  slot: EquipmentSlot;
  bossId: string;
  seriesName: string;
  kind: 'CRAFT' | 'ENHANCE' | 'EVOLVE';
  enhanceTargetLevel?: number; // 1 | 2 | 3
  count: number;
}

export function getMaterialUsages(materialId: string): MaterialUsageEntry[] {
  const out: MaterialUsageEntry[] = [];
  const slotOrder: EquipmentSlot[] = ['weapon', 'head', 'body', 'legs', 'accessory'];
  for (const series of FORGE_BOSS_SERIES) {
    if (series.unimplemented) continue;
    for (const slot of slotOrder) {
      const itemId = series.itemIds[slot];
      if (!itemId) continue;
      const def = EQUIPMENT_MAP[itemId];
      if (!def) continue;

      if (def.recipe) {
        const match = def.recipe.find((r) => r.materialId === materialId && r.count > 0);
        if (match) {
          out.push({
            itemId,
            itemName: def.name,
            slot,
            bossId: series.bossId,
            seriesName: series.seriesName,
            kind: 'CRAFT',
            count: match.count,
          });
        }
      }

      const evo = getEquipmentEvolutionDef(def);
      if (evo) {
        const match = evo.recipe.find((r) => r.materialId === materialId && r.count > 0);
        if (match) {
          out.push({
            itemId,
            itemName: `${def.name}→${evo.name}`,
            slot,
            bossId: series.bossId,
            seriesName: series.seriesName,
            kind: 'EVOLVE',
            count: match.count,
          });
        }
      }

      for (let lv = 0; lv < MAX_ENHANCE_LEVEL; lv++) {
        const rec = getEnhanceRecipe(def, lv);
        const match = rec.find((r) => r.materialId === materialId && r.count > 0);
        if (match) {
          out.push({
            itemId,
            itemName: def.name,
            slot,
            bossId: series.bossId,
            seriesName: series.seriesName,
            kind: 'ENHANCE',
            enhanceTargetLevel: lv + 1,
            count: match.count,
          });
        }
      }
    }
  }
  return out;
}
