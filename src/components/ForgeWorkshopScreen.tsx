import {
  ArrowLeft,
  ArrowRight,
  Check,
  Hammer,
  Package,
  Shield,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  canCraftEquipment,
  canEnhanceEquipment,
  canEvolveEquipment,
  computePlayerStats,
  CraftIngredient,
  EQUIPMENT_MAP,
  EQUIPMENT_SET_MAP,
  FORGE_BOSS_SERIES,
  FORGE_REGIONS,
  ForgeBossSeriesDef,
  getEffectiveItemValues,
  getEffectiveSetBonusLabel,
  getEnhanceRecipe,
  getEquipmentEvolutionDef,
  getEvolvedStarLevel,
  getMaterialDropInfo,
  getMaterialUsages,
  getRecipeSourceLabels,
  getSetMinArmorLevel,
  MATERIAL_MAP,
  MAX_ENHANCE_LEVEL,
  SLOT_LABELS,
} from '../game/equipmentData';
import {
  BossRecord,
  EquipmentSlot,
  EquipmentSnapshot,
  PlayerComputedStats,
} from '../game/types';
import { BossMiniIcon } from './BossPortrait';
import { EquipmentIcon } from './EquipmentIcon';
import { CharacterStageCanvas, PreviewPose } from './EquipmentScreen';
import { MaterialIcon } from './MaterialIcon';

type ForgeActionMode = 'CRAFT' | 'ENHANCE' | 'EVOLVE';

const FORGE_SLOT_ORDER: EquipmentSlot[] = ['weapon', 'head', 'body', 'legs', 'accessory'];

interface ItemForgeStatus {
  owned: boolean;
  level: number;
  evolved: boolean;
  evoTargetOwned: boolean;
  obtainedViaEvolutionFrom?: string;
  equipped: boolean;
  craftable: boolean;
  enhanceable: boolean;
  evolvable: boolean;
  actionable: boolean;
}

interface ForgeWorkshopScreenProps {
  isOpen: boolean;
  equipment: EquipmentSnapshot;
  records: Record<string, BossRecord>;
  onCraft: (itemId: string) => boolean;
  onEnhance: (itemId: string) => boolean;
  onEvolve: (itemId: string) => boolean;
  onEquip?: (slot: EquipmentSlot, itemId: string | null) => void;
  onSwitchToEquipScreen?: () => void;
  onClose: () => void;
}

function isBossDiscovered(
  bossId: string,
  records: Record<string, BossRecord>
): boolean {
  const rec = records[bossId];
  return Boolean(rec && (rec.cleared || rec.encountered || (rec.attempts ?? 0) > 0));
}

function getEnhanceLabel(level: number): string {
  return level <= 0 ? '無印' : `★${level}`;
}

function StarRow({
  level,
  evolved,
  animateLast,
  size = 'sm',
}: {
  level: number;
  evolved?: boolean;
  animateLast?: boolean;
  size?: 'sm' | 'md';
}) {
  const iconCls = size === 'md' ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5';
  return (
    <div
      className="flex items-center justify-center gap-0.5"
      aria-label={`強化段階 ${getEnhanceLabel(level)}`}
    >
      {[1, 2, 3].map((idx) => {
        const filled = level >= idx;
        const shouldPop = Boolean(animateLast && level === idx);
        return (
          <Star
            key={idx}
            className={`${iconCls} ${shouldPop ? 'animate-forge-star-pop' : ''} ${
              filled
                ? evolved
                  ? 'fill-[#ffe88a] text-[#fff6c9]'
                  : 'fill-[#e8bc58] text-[#ffe082]'
                : 'fill-transparent text-[#454d5e]'
            }`}
          />
        );
      })}
    </div>
  );
}

interface CompareRow {
  label: string;
  before: string;
  after: string;
  diffText: string;
  positive: boolean;
}

function buildCompareRows(
  itemId: string,
  fromLv: number,
  fromEvo: boolean,
  toLv: number,
  toEvo: boolean,
  toItemId?: string
): CompareRow[] {
  const def = EQUIPMENT_MAP[itemId];
  const targetDef = EQUIPMENT_MAP[toItemId ?? itemId];
  if (!def || !targetDef) return [];
  const b = getEffectiveItemValues(def, fromLv, fromEvo);
  const a = getEffectiveItemValues(targetDef, toLv, toEvo);
  const rows: CompareRow[] = [];

  if (a.hpBonus > 0 || b.hpBonus > 0) {
    const d = a.hpBonus - b.hpBonus;
    rows.push({
      label: '最大HP',
      before: `+${b.hpBonus}`,
      after: `+${a.hpBonus}`,
      diffText: d >= 0 ? `+${d}` : `${d}`,
      positive: d >= 0,
    });
  }

  if (def.slot === 'weapon' && b.attackMult !== undefined && a.attackMult !== undefined) {
    const d = Number((a.attackMult - b.attackMult).toFixed(2));
    rows.push({
      label: '攻撃力倍率',
      before: `×${b.attackMult.toFixed(2)}`,
      after: `×${a.attackMult.toFixed(2)}`,
      diffText: d >= 0 ? `+${d.toFixed(2)}` : d.toFixed(2),
      positive: d >= 0,
    });
  }

  if (
    def.slot === 'weapon' &&
    b.weaponPostureMult !== undefined &&
    a.weaponPostureMult !== undefined
  ) {
    const bp = Math.round((b.weaponPostureMult - 1) * 100);
    const ap = Math.round((a.weaponPostureMult - 1) * 100);
    if (ap !== bp) {
      rows.push({
        label: '近接体幹削り',
        before: `+${bp}%`,
        after: `+${ap}%`,
        diffText: `+${ap - bp}%`,
        positive: ap > bp,
      });
    }
  }

  if (b.dashDistanceMult !== undefined && a.dashDistanceMult !== undefined) {
    const d = Number((a.dashDistanceMult - b.dashDistanceMult).toFixed(2));
    if (Math.abs(d) > 0.001) {
      rows.push({
        label: '回避距離',
        before: `×${b.dashDistanceMult.toFixed(2)}`,
        after: `×${a.dashDistanceMult.toFixed(2)}`,
        diffText: `+${d.toFixed(2)}`,
        positive: d > 0,
      });
    }
  }

  if (b.moveSpeedMult !== undefined && a.moveSpeedMult !== undefined) {
    const bp = Math.round((b.moveSpeedMult - 1) * 100);
    const ap = Math.round((a.moveSpeedMult - 1) * 100);
    if (ap !== bp) {
      rows.push({
        label: '移動速度',
        before: `+${bp}%`,
        after: `+${ap}%`,
        diffText: `+${ap - bp}%`,
        positive: ap > bp,
      });
    }
  }

  if (b.yellowDamageMult !== undefined && a.yellowDamageMult !== undefined) {
    const bp = Math.round((1 - b.yellowDamageMult) * 100);
    const ap = Math.round((1 - a.yellowDamageMult) * 100);
    if (ap !== bp) {
      rows.push({
        label: '黄攻撃被ダメ軽減',
        before: `-${bp}%`,
        after: `-${ap}%`,
        diffText: `+${ap - bp}%`,
        positive: ap > bp,
      });
    }
  }

  if (a.healBonus !== b.healBonus) {
    const d = a.healBonus - b.healBonus;
    rows.push({
      label: '聖杯瓶の回復量',
      before: `+${b.healBonus}`,
      after: `+${a.healBonus}`,
      diffText: d >= 0 ? `+${d}` : `${d}`,
      positive: d > 0,
    });
  }

  if (b.staminaRegenMult !== undefined && a.staminaRegenMult !== undefined) {
    const bp = Math.round((b.staminaRegenMult - 1) * 100);
    const ap = Math.round((a.staminaRegenMult - 1) * 100);
    if (ap !== bp) {
      rows.push({
        label: 'スタミナ回復速度',
        before: `+${bp}%`,
        after: `+${ap}%`,
        diffText: `+${ap - bp}%`,
        positive: ap > bp,
      });
    }
  }

  if (a.flaskBonus !== b.flaskBonus) {
    rows.push({
      label: '持てる聖杯瓶',
      before: `+${b.flaskBonus}`,
      after: `+${a.flaskBonus}`,
      diffText: `+${a.flaskBonus - b.flaskBonus}`,
      positive: a.flaskBonus > b.flaskBonus,
    });
  }

  return rows;
}

function getBaseStatLines(itemId: string, lv: number, evolved: boolean): string[] {
  const def = EQUIPMENT_MAP[itemId];
  if (!def) return [];
  const eff = getEffectiveItemValues(def, lv, evolved);
  const lines: string[] = [];
  if (eff.hpBonus > 0) lines.push(`最大HP +${eff.hpBonus}`);
  if (def.slot === 'weapon') {
    const evo = evolved ? getEquipmentEvolutionDef(def) : null;
    lines.push(`攻撃力 ×${(eff.attackMult ?? 1).toFixed(2)}（${evo?.powerLabel ?? def.powerLabel ?? 'ふつう'}）`);
    lines.push(`${evo?.comboLabel ?? def.comboLabel ?? '三段切り'} · 間隔 ${evo?.intervalLabel ?? def.intervalLabel ?? 'ふつう'}`);
    if (eff.weaponPostureMult && eff.weaponPostureMult > 1.001) {
      lines.push(`近接の体幹削り +${Math.round((eff.weaponPostureMult - 1) * 100)}%`);
    }
    if (def.rangedChargeMagic) lines.push('溜め魔法弾（強化・攻撃バフ連動）');
    if (def.damageTakenMult && Math.abs(def.damageTakenMult - 1) > 0.001) {
      lines.push(`被ダメージ +${Math.round((def.damageTakenMult - 1) * 100)}%`);
    }
  }
  if (eff.dashDistanceMult && eff.dashDistanceMult > 1.001) {
    lines.push(`回避距離 ×${eff.dashDistanceMult.toFixed(2)}`);
  }
  if (eff.moveSpeedMult && eff.moveSpeedMult > 1.001) {
    lines.push(`移動速度 +${Math.round((eff.moveSpeedMult - 1) * 100)}%`);
  }
  if (eff.yellowDamageMult !== undefined && eff.yellowDamageMult < 0.999) {
    lines.push(`黄色攻撃被ダメ -${Math.round((1 - eff.yellowDamageMult) * 100)}%`);
  }
  if (eff.healBonus > 0) lines.push(`聖杯瓶の回復量 +${eff.healBonus}`);
  if (eff.flaskBonus > 0) lines.push(`持てる聖杯瓶 +${eff.flaskBonus}`);
  if (def.freeWireStamina) lines.push('ワイヤー移動のスタミナ消費 0');
  if (eff.staminaRegenMult && eff.staminaRegenMult > 1.001) {
    lines.push(`スタミナ回復速度 +${Math.round((eff.staminaRegenMult - 1) * 100)}%`);
  }
  if (def.gaugeGainBonus) lines.push(`奥義ゲージ +${def.gaugeGainBonus.toFixed(2)}`);
  if (eff.extraEffectLabel) lines.push(eff.extraEffectLabel);
  return lines;
}

const REGION_LABEL_MAP = Object.fromEntries(FORGE_REGIONS.map((r) => [r.id, r]));

interface ForgeMatrixRowProps {
  series: ForgeBossSeriesDef;
  discovered: boolean;
  isActiveRow: boolean;
  selectedSlot: EquipmentSlot;
  statuses: Record<EquipmentSlot, ItemForgeStatus>;
  starPopItemId: string | null;
  onSelectCell: (series: ForgeBossSeriesDef, slot: EquipmentSlot) => void;
}

const ForgeMatrixRow = memo(function ForgeMatrixRow({
  series,
  discovered,
  isActiveRow,
  selectedSlot,
  statuses,
  starPopItemId,
  onSelectCell,
}: ForgeMatrixRowProps) {
  const isUnimplemented = Boolean(series.unimplemented);
  const region = REGION_LABEL_MAP[series.regionId];
  const implementedSlots = isUnimplemented
    ? []
    : FORGE_SLOT_ORDER.filter((slot) => series.itemIds[slot] !== null);
  const ownedCount = implementedSlots.filter((slot) => statuses[slot].owned).length;
  const armorOwnedCount = isUnimplemented
    ? 0
    : (['head', 'body', 'legs'] as EquipmentSlot[]).filter(
        (slot) => series.itemIds[slot] !== null && statuses[slot].owned
      ).length;
  const armorEquippedCount = isUnimplemented
    ? 0
    : (['head', 'body', 'legs'] as EquipmentSlot[]).filter(
        (slot) => series.itemIds[slot] !== null && statuses[slot].equipped
      ).length;
  const setFullOwned = !isUnimplemented && armorOwnedCount >= 3;
  const setEquippedActive = !isUnimplemented && armorEquippedCount >= 3;

  return (
    <div
      className={`grid grid-cols-[minmax(196px,1.55fr)_repeat(5,minmax(0,1fr))] items-center gap-2 px-3 py-2 border-b border-[#252b38] transition-colors duration-150 ${
        !discovered
          ? 'bg-[#0f1218]/80 opacity-65'
          : isUnimplemented
            ? 'bg-[#10131a] opacity-80'
            : isActiveRow
              ? 'bg-[#1a202c]'
              : 'bg-[#12161f] hover:bg-[#171c26]'
      }`}
    >
      {/* Series / Boss Info Cell */}
      <div className="flex items-center gap-2.5 min-w-0 pr-1">
        <div
          className="w-[64px] h-[48px] shrink-0 rounded-[4px] border overflow-hidden bg-[#080a0f] flex items-center justify-center"
          style={{
            borderColor: discovered
              ? isActiveRow && !isUnimplemented
                ? '#e0b454'
                : `${series.accentColor}88`
              : '#2a303e',
          }}
        >
          {series.isNonBoss ? (
            <EquipmentIcon itemId="trav_head" size={34} alt={series.seriesName} />
          ) : (
            <BossMiniIcon
              bossId={series.bossId}
              accentColor={series.accentColor}
              revealed={discovered}
              alt={discovered ? series.bossDisplayName : '未発見'}
              className="w-full h-full"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={`text-[13px] font-bold tracking-wide truncate ${
              !discovered
                ? 'text-[#737c8d]'
                : isUnimplemented
                  ? 'text-[#adb6c6]'
                  : 'text-[#f2ece0]'
            }`}
          >
            {discovered ? series.seriesName : '？？？'}
          </div>
          <div className="text-[10px] text-[#8d96a6] truncate mt-0.5">
            {series.isNonBoss
              ? '初期装備 · 全ボスの核'
              : `${region?.shortLabel ?? ''} · ${series.isSubBoss && discovered ? '深層' : region?.areaName ?? ''}${!discovered ? ' · 未発見' : ''}`}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono-tech tabular-nums">
            {isUnimplemented && discovered ? (
              <span className="px-1.5 py-0.5 rounded-[2px] border leading-none whitespace-nowrap bg-[#151923] border-[#31384a] text-[#8b95a8]">
                準備中
              </span>
            ) : (
              <span
                className={`px-1.5 py-0.5 rounded-[2px] border leading-none whitespace-nowrap ${
                  !discovered
                    ? 'bg-[#141821] border-[#29303f] text-[#6d7687]'
                    : ownedCount >= implementedSlots.length && implementedSlots.length > 0
                      ? 'bg-[#142b20] border-[#2f8058] text-[#72e6a0]'
                      : 'bg-[#171c26] border-[#313847] text-[#cbd2de]'
                }`}
              >
                {discovered
                  ? `${ownedCount >= implementedSlots.length && implementedSlots.length > 0 ? '✓ ' : ''}${ownedCount}/${implementedSlots.length}`
                  : '-/-'}
              </span>
            )}
            {discovered && !isUnimplemented && (setEquippedActive || setFullOwned) && (
              <span
                className={`text-[9px] truncate ${
                  setEquippedActive ? 'text-[#74dc99] font-semibold' : 'text-[#9aa3b2]'
                }`}
              >
                {setEquippedActive ? '一式効果発動' : '一式完備'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 5 Equipment Slot Cells: 武器 | 頭 | 胴 | 脚 | 装飾 */}
      {FORGE_SLOT_ORDER.map((slot) => {
        const itemId = series.itemIds[slot];

        if (!discovered) {
          return (
            <div
              key={slot}
              aria-hidden="true"
              className="flex flex-col items-center justify-center py-1"
            >
              <div className="w-[56px] h-[56px] rounded-[4px] border border-[#232836] bg-[#0b0e14] flex items-center justify-center text-[#3a4254] font-mono-tech text-base">
                ?
              </div>
              <span className="mt-1 h-[24px]" />
            </div>
          );
        }

        if (isUnimplemented || !itemId) {
          return (
            <div
              key={slot}
              aria-label={`${series.seriesName} ${SLOT_LABELS[slot]} 未実装`}
              className="flex flex-col items-center justify-start py-1 px-0.5 select-none"
            >
              <div className="w-[56px] h-[56px] rounded-[4px] border border-dashed border-[#2a3140] bg-[#0b0e14] flex items-center justify-center text-[#454f63] font-mono-tech text-sm">
                —
              </div>
              <div className="mt-1 w-full min-w-0 flex flex-col items-center leading-tight">
                <span className="text-[10px] w-full text-center truncate px-0.5 text-[#5b6477]">
                  未実装
                </span>
                <span className="h-[11px] mt-0.5" />
              </div>
            </div>
          );
        }

        const def = EQUIPMENT_MAP[itemId];
        const st = statuses[slot];
        const isSelected = isActiveRow && selectedSlot === slot;

        return (
          <button
            key={slot}
            type="button"
            onClick={() => onSelectCell(series, slot)}
            aria-label={`${series.seriesName} ${SLOT_LABELS[slot]} ${def?.name ?? ''}`}
            aria-pressed={isSelected}
            className="group relative flex flex-col items-center justify-start py-1 px-0.5 rounded-[4px] cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#f2cc74]"
          >
            {/* Square Equipment Icon Box */}
            <div
              className={`relative w-[56px] h-[56px] rounded-[4px] flex items-center justify-center transition-colors duration-150 ${
                isSelected
                  ? 'bg-[#2a2519] border-2 border-[#f2cc74] shadow-[0_0_12px_rgba(242,204,116,0.28)]'
                  : st.owned && itemId.startsWith('seraph_')
                    ? 'bg-[#10212b] border-2 border-[#4dc8e8] group-hover:border-[#9aefff]'
                    : st.evolved
                      ? 'bg-[#231d10] border-2 border-[#cfa242] group-hover:border-[#ffe88a]'
                      : st.owned
                        ? 'bg-[#171c26] border border-[#8f7438]/80 group-hover:border-[#f2cc74]'
                        : st.obtainedViaEvolutionFrom
                          ? 'bg-[#0c161d] border border-dashed border-[#3ab4d6]/65 group-hover:border-[#66eeff]'
                          : st.craftable
                            ? 'bg-[#151a24] border border-[#5f6b82] group-hover:border-[#c9a04c]'
                            : 'bg-[#0e1118] border border-[#282e3d] group-hover:border-[#4b5569]'
              }`}
            >
              <div className={!st.owned ? 'opacity-30 grayscale' : ''}>
                <EquipmentIcon itemId={itemId} evolved={st.evolved} size={42} alt={def?.name ?? slot} />
              </div>

              {st.equipped && (
                <span className="absolute top-0.5 left-1 text-[9px] font-mono-tech font-bold leading-none text-[#74dc99]">
                  E
                </span>
              )}

              {st.actionable && (
                <span
                  aria-label="実行可能"
                  className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-[2px] bg-[#d9304f] border border-[#ff9eb0] text-white text-[9px] font-bold leading-none flex items-center justify-center"
                >
                  !
                </span>
              )}
            </div>

            {/* Item Name + Star Row / Craftable Hint */}
            <div className="mt-1 w-full min-w-0 flex flex-col items-center leading-tight">
              <span
                className={`text-[10px] w-full text-center truncate px-0.5 ${
                  isSelected
                    ? 'text-[#f6e3aa] font-bold'
                    : st.owned
                      ? 'text-[#e2e5ec]'
                      : st.craftable
                        ? 'text-[#aab6c9]'
                        : 'text-[#626b7c]'
                }`}
              >
                {st.owned
                  ? def?.name ?? ''
                  : st.obtainedViaEvolutionFrom
                    ? def?.name ?? ''
                    : st.craftable
                      ? '作成可能'
                      : def?.name ?? ''}
              </span>

              <div className="h-[11px] flex items-center justify-center mt-0.5">
                {st.owned ? (
                  <StarRow
                    level={st.level}
                    evolved={st.evolved || itemId.startsWith('seraph_')}
                    animateLast={starPopItemId === itemId}
                  />
                ) : (
                  <span
                    className={`text-[9px] leading-none ${
                      st.obtainedViaEvolutionFrom ? 'text-[#72e6ff]' : 'text-[#5e687a]'
                    }`}
                  >
                    {st.obtainedViaEvolutionFrom
                      ? '進化で入手'
                      : st.craftable
                        ? '未作成'
                        : '素材不足'}
                  </span>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
});

export function ForgeWorkshopScreen({
  isOpen,
  equipment,
  records,
  onCraft,
  onEnhance,
  onEvolve,
  onEquip,
  onSwitchToEquipScreen,
  onClose,
}: ForgeWorkshopScreenProps) {
  const [activeRegionId, setActiveRegionId] = useState<string>('all');
  const [selectedBossId, setSelectedBossId] = useState<string>(
    () => FORGE_BOSS_SERIES.find((s) => !s.unimplemented)?.bossId ?? FORGE_BOSS_SERIES[0].bossId
  );
  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlot>('weapon');
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('volc_iron_shard');
  const [mode, setMode] = useState<ForgeActionMode>('CRAFT');
  const [pose, setPose] = useState<PreviewPose>('IDLE');
  const [flashKey, setFlashKey] = useState<number>(0);
  const [flashTone, setFlashTone] = useState<ForgeActionMode>('CRAFT');
  const [starPopItemId, setStarPopItemId] = useState<string | null>(null);
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const starPopTimerRef = useRef<number | null>(null);

  const { ownedIds, equipped, upgradeLevels, evolvedIds, materials } = equipment;

  const discoveredMap = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const s of FORGE_BOSS_SERIES) {
      out[s.bossId] = s.isNonBoss ? true : isBossDiscovered(s.bossId, records);
    }
    return out;
  }, [records]);

  const seriesStatusMap = useMemo(() => {
    const out: Record<string, Record<EquipmentSlot, ItemForgeStatus>> = {};
    for (const s of FORGE_BOSS_SERIES) {
      const slotMap = {} as Record<EquipmentSlot, ItemForgeStatus>;
      for (const slot of FORGE_SLOT_ORDER) {
        const id = s.itemIds[slot];
        if (!id) {
          slotMap[slot] = {
            owned: false,
            level: 0,
            evolved: false,
            evoTargetOwned: false,
            equipped: false,
            craftable: false,
            enhanceable: false,
            evolvable: false,
            actionable: false,
          };
          continue;
        }
        const def = EQUIPMENT_MAP[id];
        const owned = ownedIds.includes(id);
        const level = upgradeLevels[id] ?? 0;
        const evolved = false;
        const evoDefLocal = def ? getEquipmentEvolutionDef(def) : null;
        const evoTargetOwned = evoDefLocal ? ownedIds.includes(evoDefLocal.targetItemId) : false;
        const craftable = def ? canCraftEquipment(def, ownedIds, materials) : false;
        const enhanceable = def
          ? canEnhanceEquipment(def, ownedIds, upgradeLevels, materials)
          : false;
        const evolvable = def
          ? canEvolveEquipment(def, ownedIds, upgradeLevels, evolvedIds, materials)
          : false;
        slotMap[slot] = {
          owned,
          level,
          evolved,
          evoTargetOwned,
          obtainedViaEvolutionFrom: def?.obtainedViaEvolutionFrom,
          equipped: equipped[slot] === id,
          craftable,
          enhanceable,
          evolvable,
          actionable: craftable || enhanceable || evolvable,
        };
      }
      out[s.bossId] = slotMap;
    }
    return out;
  }, [ownedIds, upgradeLevels, evolvedIds, materials, equipped]);

  const filteredSeries = useMemo(() => {
    if (activeRegionId === 'all') return FORGE_BOSS_SERIES;
    return FORGE_BOSS_SERIES.filter((s) => s.regionId === activeRegionId);
  }, [activeRegionId]);

  const isMaterialsView = activeRegionId === 'materials';

  const materialBossGroups = useMemo(
    () =>
      FORGE_BOSS_SERIES.filter(
        (s) => !s.isNonBoss && !s.unimplemented && Array.isArray(s.materialIds)
      ),
    []
  );

  useEffect(() => {
    if (!isOpen || isMaterialsView) return;
    const stillVisible = filteredSeries.find(
      (s) => s.bossId === selectedBossId && !s.unimplemented && discoveredMap[s.bossId]
    );
    if (!stillVisible) {
      const firstDiscovered = filteredSeries.find(
        (s) => !s.unimplemented && discoveredMap[s.bossId]
      );
      if (firstDiscovered) {
        setSelectedBossId(firstDiscovered.bossId);
      }
    }
  }, [isOpen, isMaterialsView, filteredSeries, selectedBossId, discoveredMap]);

  useEffect(() => {
    if (!isOpen || !isMaterialsView) return;
    const curMat = MATERIAL_MAP[selectedMaterialId];
    const curDiscovered = curMat ? Boolean(discoveredMap[curMat.sourceBossId]) : false;
    if (!curDiscovered) {
      const firstBoss = materialBossGroups.find((s) => discoveredMap[s.bossId]);
      if (firstBoss?.materialIds?.[0]) {
        setSelectedMaterialId(firstBoss.materialIds[0]);
      }
    }
  }, [isOpen, isMaterialsView, selectedMaterialId, materialBossGroups, discoveredMap]);

  const activeSeries = useMemo(
    () =>
      FORGE_BOSS_SERIES.find((s) => s.bossId === selectedBossId && !s.unimplemented) ??
      FORGE_BOSS_SERIES.find((s) => !s.unimplemented) ??
      FORGE_BOSS_SERIES[0],
    [selectedBossId]
  );

  // Pick a sensible initial mode when opening
  useEffect(() => {
    if (!isOpen) return;
    const st = seriesStatusMap[activeSeries.bossId]?.[selectedSlot];
    if (!st || !st.owned) {
      setMode('CRAFT');
    } else if (st.level >= MAX_ENHANCE_LEVEL && !st.evolved && st.evolvable) {
      setMode('EVOLVE');
    } else {
      setMode('ENHANCE');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (starPopTimerRef.current !== null) window.clearTimeout(starPopTimerRef.current);
    };
  }, []);

  const handleSelectCell = useCallback(
    (series: ForgeBossSeriesDef, slot: EquipmentSlot) => {
      if (series.unimplemented || !series.itemIds[slot]) return;
      setSelectedBossId(series.bossId);
      setSelectedSlot(slot);
      const st = seriesStatusMap[series.bossId]?.[slot];
      if (!st || !st.owned) {
        setMode('CRAFT');
      } else if (st.level >= MAX_ENHANCE_LEVEL && !st.evolved && st.evolvable) {
        setMode('EVOLVE');
      } else {
        setMode('ENHANCE');
      }
    },
    [seriesStatusMap]
  );

  const activeItemId = activeSeries.itemIds[selectedSlot];
  const activeDef = activeItemId ? EQUIPMENT_MAP[activeItemId] : undefined;
  const activeRegion = REGION_LABEL_MAP[activeSeries.regionId];
  const activeStatus = seriesStatusMap[activeSeries.bossId]?.[selectedSlot];
  const isOwned = activeStatus?.owned ?? false;
  const curEnhanceLv = activeStatus?.level ?? 0;
  const isEvolved = activeStatus?.evolved ?? false;
  const evoTargetOwned = activeStatus?.evoTargetOwned ?? false;
  const isEquipped = activeStatus?.equipped ?? false;
  const canDoCraft = activeStatus?.craftable ?? false;
  const canDoEnhance = activeStatus?.enhanceable ?? false;
  const canDoEvolve = activeStatus?.evolvable ?? false;
  const evoDef = activeDef ? getEquipmentEvolutionDef(activeDef) : null;
  const evoTargetLv = evoDef ? getEvolvedStarLevel(curEnhanceLv, evoDef) : 0;
  const effCurrent = activeDef ? getEffectiveItemValues(activeDef, curEnhanceLv, false) : null;

  const previewEquipped = useMemo<Record<EquipmentSlot, string | null>>(() => {
    if (!activeItemId) return equipped;
    if (mode === 'EVOLVE' && evoDef) {
      return {
        ...equipped,
        [selectedSlot]: evoDef.targetItemId,
      };
    }
    return {
      ...equipped,
      [selectedSlot]: activeItemId,
    };
  }, [equipped, selectedSlot, activeItemId, mode, evoDef]);

  const previewStats = useMemo<PlayerComputedStats>(() => {
    const nextLv = { ...upgradeLevels };
    if (activeItemId && mode === 'ENHANCE' && isOwned && curEnhanceLv < MAX_ENHANCE_LEVEL) {
      nextLv[activeItemId] = curEnhanceLv + 1;
    } else if (mode === 'EVOLVE' && evoDef) {
      nextLv[evoDef.targetItemId] = getEvolvedStarLevel(curEnhanceLv, evoDef);
    }
    return computePlayerStats(previewEquipped, nextLv, evolvedIds);
  }, [previewEquipped, upgradeLevels, evolvedIds, activeItemId, mode, isOwned, curEnhanceLv, evoDef]);

  if (!isOpen) return null;

  const triggerFeedback = (kind: ForgeActionMode, text: string, popId?: string) => {
    setFlashTone(kind);
    setFlashKey((k) => k + 1);
    if (popId) {
      setStarPopItemId(popId);
      if (starPopTimerRef.current !== null) window.clearTimeout(starPopTimerRef.current);
      starPopTimerRef.current = window.setTimeout(() => {
        setStarPopItemId(null);
        starPopTimerRef.current = null;
      }, 650);
    }
    setNoticeText(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeText(null);
      noticeTimerRef.current = null;
    }, 2400);
  };

  const bossOnlySeries = FORGE_BOSS_SERIES.filter((s) => !s.isNonBoss);
  const totalBossCount = bossOnlySeries.length;
  const discoveredCount = bossOnlySeries.filter((s) => discoveredMap[s.bossId]).length;
  const totalItemCount = FORGE_BOSS_SERIES.reduce((acc, s) => {
    if (s.unimplemented) return acc;
    return acc + FORGE_SLOT_ORDER.filter((slot) => s.itemIds[slot] !== null).length;
  }, 0);
  const totalCraftedCount = FORGE_BOSS_SERIES.reduce((acc, s) => {
    if (s.unimplemented) return acc;
    const row = seriesStatusMap[s.bossId];
    return (
      acc +
      FORGE_SLOT_ORDER.filter((slot) => s.itemIds[slot] !== null && row[slot].owned).length
    );
  }, 0);

  const craftRecipe = activeDef?.recipe ?? [];
  const enhanceRecipe =
    activeDef && curEnhanceLv < MAX_ENHANCE_LEVEL ? getEnhanceRecipe(activeDef, curEnhanceLv) : [];
  const evolveRecipe = evoDef?.recipe ?? [];

  const activeRecipe: CraftIngredient[] = (
    mode === 'CRAFT' ? craftRecipe : mode === 'ENHANCE' ? enhanceRecipe : evolveRecipe
  ).filter((ing) => ing.count > 0);
  const recipeSources = getRecipeSourceLabels(activeRecipe);
  const isCrossBossRecipe = recipeSources.length > 1;

  const missingSummary = (recipe: CraftIngredient[]): string | null => {
    const missing = recipe
      .filter((r) => r.count > 0 && (materials[r.materialId] ?? 0) < r.count)
      .map(
        (r) =>
          `${MATERIAL_MAP[r.materialId]?.name ?? r.materialId} ×${
            r.count - (materials[r.materialId] ?? 0)
          }`
      );
    return missing.length > 0 ? `不足: ${missing.join(' / ')}` : null;
  };

  let buttonLabel = '実行する';
  let buttonDisabled = true;
  let buttonReason: string | null = null;
  let showMaterialRows = true;
  let materialDoneMessage: string | null = null;
  let buttonVariant: 'gold' | 'evolve' | 'muted' = 'muted';

  const evolutionSourceDef = activeDef?.obtainedViaEvolutionFrom
    ? EQUIPMENT_MAP[activeDef.obtainedViaEvolutionFrom]
    : undefined;

  if (mode === 'CRAFT') {
    if (isOwned) {
      buttonLabel = '強化タブへ';
      buttonDisabled = false;
      buttonReason = evolutionSourceDef
        ? '進化で獲得済みの装備です（強化のみ可能）'
        : 'すでに生産済みの装備です';
      showMaterialRows = false;
      materialDoneMessage = evolutionSourceDef
        ? 'この装備は所持済みです。強化タブから強化できます。'
        : 'この装備は生産済みです。強化タブから強化できます。';
      buttonVariant = 'muted';
    } else if (evolutionSourceDef) {
      buttonLabel = `黒鉄の進化へ移動`;
      buttonDisabled = false;
      buttonReason = `「${evolutionSourceDef.name}」の進化で入手できます`;
      showMaterialRows = false;
      materialDoneMessage = `この防具は黒鉄タブの「進化」から、${evolutionSourceDef.name}を消費して作成します（進化時 ★-1）。`;
      buttonVariant = 'evolve';
    } else if (canDoCraft) {
      buttonLabel = '装備を生産する';
      buttonDisabled = false;
      buttonVariant = 'gold';
    } else {
      buttonLabel = '装備を生産する';
      buttonDisabled = true;
      buttonReason = missingSummary(craftRecipe) ?? '素材が不足しています';
    }
  } else if (mode === 'ENHANCE') {
    if (!isOwned) {
      if (evolutionSourceDef) {
        buttonLabel = `黒鉄の進化へ移動`;
        buttonDisabled = false;
        buttonReason = `先に「${evolutionSourceDef.name}」から進化して入手してください`;
        showMaterialRows = false;
        materialDoneMessage = `未所持のため強化できません。黒鉄タブの「進化」で作成すると強化できるようになります。`;
        buttonVariant = 'evolve';
      } else {
        buttonLabel = '先に生産してください';
        buttonDisabled = true;
        buttonReason = '未生産の装備は強化できません';
      }
    } else if (curEnhanceLv >= MAX_ENHANCE_LEVEL) {
      buttonLabel = '最大強化済み（★3）';
      buttonDisabled = true;
      buttonReason = '強化段階が上限 ★3 に達しました';
      showMaterialRows = false;
      materialDoneMessage =
        evoDef && !evoTargetOwned
          ? `最大強化（★3）に到達済みです。進化タブで「${evoDef.name}（${getEnhanceLabel(evoTargetLv)}）」へ進化できます（元の装備は消費）。`
          : '最大強化（★3）に到達済みです。';
      buttonVariant = 'muted';
    } else if (canDoEnhance) {
      buttonLabel = `★${curEnhanceLv + 1} へ強化する`;
      buttonDisabled = false;
      buttonVariant = 'gold';
    } else {
      buttonLabel = `★${curEnhanceLv + 1} へ強化する`;
      buttonDisabled = true;
      buttonReason = missingSummary(enhanceRecipe) ?? '素材が不足しています';
    }
  } else {
    // EVOLVE — strictly independent target ID, consumes base item, carries over ★-1
    if (!evoDef) {
      buttonLabel = evolutionSourceDef ? '進化済みシリーズ' : '進化（未実装）';
      buttonDisabled = true;
      buttonReason = evolutionSourceDef
        ? 'この防具は進化先装備のため、これ以上は進化しません'
        : '進化先装備は現在準備中です';
      showMaterialRows = false;
      materialDoneMessage = evolutionSourceDef
        ? '双晶シリーズの防具は黒鉄からの進化で入手し、最大★3まで強化できます。'
        : activeDef?.id === 'volc_sword' || activeDef?.id === 'volc_emblem'
          ? '「結晶の双剣右・左」は双晶シリーズの「生産」タブから直接作成できます。'
          : 'この装備の進化先は現在未実装です。';
    } else if (evoTargetOwned) {
      buttonLabel = '進化先を所持済み';
      buttonDisabled = true;
      buttonReason = `すでに「${evoDef.name}」を所持しています`;
      showMaterialRows = false;
      materialDoneMessage = `「${evoDef.name}」はすでに所持済みです。双晶タブの「強化」から育成できます。`;
    } else if (!isOwned) {
      buttonLabel = `${evoDef.name}へ進化させる`;
      buttonDisabled = true;
      buttonReason = `先に「${activeDef?.name}」を生産してください`;
    } else if (canDoEvolve) {
      buttonLabel = `${evoDef.name}（${getEnhanceLabel(evoTargetLv)}）へ進化`;
      buttonDisabled = false;
      buttonVariant = 'evolve';
    } else {
      buttonLabel = `${evoDef.name}へ進化させる`;
      buttonDisabled = true;
      buttonReason = missingSummary(evolveRecipe) ?? '素材が不足しています';
    }
  }

  const handlePrimaryAction = () => {
    if (!activeDef) return;
    if (mode === 'CRAFT') {
      if (isOwned) {
        setMode('ENHANCE');
        return;
      }
      if (evolutionSourceDef) {
        setSelectedBossId('volcanos');
        setSelectedSlot(activeDef.slot);
        setMode('EVOLVE');
        return;
      }
      if (onCraft(activeDef.id)) {
        triggerFeedback('CRAFT', `「${activeDef.name}」を生産しました`);
        setMode('ENHANCE');
      }
    } else if (mode === 'ENHANCE') {
      if (!isOwned) {
        if (evolutionSourceDef) {
          setSelectedBossId('volcanos');
          setSelectedSlot(activeDef.slot);
          setMode('EVOLVE');
        }
        return;
      }
      if (curEnhanceLv >= MAX_ENHANCE_LEVEL) return;
      const nextLv = curEnhanceLv + 1;
      if (onEnhance(activeDef.id)) {
        triggerFeedback(
          'ENHANCE',
          `「${effCurrent?.displayName ?? activeDef.name}」を ★${nextLv} へ強化`,
          activeDef.id
        );
      }
    } else {
      if (!evoDef || evoTargetOwned) return;
      const resultLv = getEvolvedStarLevel(curEnhanceLv, evoDef);
      if (onEvolve(activeDef.id)) {
        triggerFeedback(
          'EVOLVE',
          `「${evoDef.name}（${getEnhanceLabel(resultLv)}）」へ進化しました`,
          evoDef.targetItemId
        );
        setSelectedBossId('seraphion');
        setSelectedSlot(activeDef.slot);
        setMode('ENHANCE');
      }
    }
  };

  const enhanceCompareRows =
    activeDef && curEnhanceLv < MAX_ENHANCE_LEVEL
      ? buildCompareRows(activeDef.id, curEnhanceLv, false, curEnhanceLv + 1, false)
      : [];
  const evolveCompareRows =
    activeDef && evoDef
      ? buildCompareRows(activeDef.id, curEnhanceLv, false, evoTargetLv, false, evoDef.targetItemId)
      : [];
  const baseStatLines = activeDef
    ? getBaseStatLines(activeDef.id, isOwned ? curEnhanceLv : 0, false)
    : [];

  const activeSetDef = activeSeries.setId ? EQUIPMENT_SET_MAP[activeSeries.setId] : undefined;
  const activeSetMinLv = activeSetDef ? getSetMinArmorLevel(activeSetDef, upgradeLevels) : 0;
  const seriesArmorBonus = activeSetDef
    ? getEffectiveSetBonusLabel(activeSetDef, activeSetMinLv)
    : activeSeries.bonusTiers[0]?.label ?? null;

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col select-none text-[#f0ece2] overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 75% 24%, rgba(196, 128, 44, 0.12), rgba(14, 16, 20, 0) 40%), linear-gradient(180deg, #0c0e13 0%, #131720 55%, #0b0d12 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="加工屋（鍛冶工房）"
    >
      {/* Top Header Bar */}
      <header className="flex items-center justify-between px-4 pt-2.5 pb-2 shrink-0 border-b border-[#2e3442] bg-[#0f1218]/95">
        <div className="flex items-baseline gap-4 min-w-0">
          <h1 className="text-lg font-bold tracking-[0.14em] text-[#f2e8d0] whitespace-nowrap shrink-0 flex items-center gap-2">
            <Hammer className="w-4 h-4 text-[#e0b454]" />
            <span>加工屋</span>
          </h1>
          <div className="flex items-center gap-2 text-xs text-[#9aa3b2] font-mono-tech tabular-nums whitespace-nowrap">
            <span>発見 {discoveredCount}/{totalBossCount}</span>
            <span aria-hidden="true" className="text-[#4a5160]">·</span>
            <span>生産済 {totalCraftedCount}/{totalItemCount}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onSwitchToEquipScreen && (
            <button
              type="button"
              onClick={onSwitchToEquipScreen}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-medium tracking-wide text-[#d4e8fa] hover:text-[#0d0f13] border border-[#4e6b8c] hover:bg-[#82c4f0] bg-[#161e2b] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>装備へ</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs tracking-wide text-[#c8cdd8] hover:text-[#f2cc74] border border-[#3a404f] hover:border-[#c9a04c] bg-[#171b24] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>閉じる</span>
            <span className="text-[10px] text-[#7c8494] font-mono-tech ml-0.5">ESC</span>
          </button>
        </div>
      </header>

      {/* Main 2-Zone Monster Hunter Smithy Matrix Layout (Left Matrix Table | Right Try-On & Crafting Panel) */}
      <div className="flex-1 min-h-0 px-4 py-3 grid grid-cols-[minmax(0,1fr)_372px] gap-3 items-stretch overflow-hidden">
        {/* ========== LEFT: Region Filter Tabs + Series × 5-Slot Matrix Table ========== */}
        <section className="flex flex-col min-h-0 gap-2 overflow-hidden">
          {/* Region Filter Tabs */}
          <nav
            aria-label="地方フィルター"
            className="flex items-center gap-1.5 shrink-0 overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => setActiveRegionId('all')}
              className={`px-3 py-1 rounded-[4px] text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 border transition-colors duration-150 cursor-pointer ${
                activeRegionId === 'all'
                  ? 'bg-[#2b2213] border-[#c9a04c] text-[#f2cc74]'
                  : 'bg-[#141821] border-[#2d3342] text-[#8d96a6] hover:text-[#e6e1d4] hover:border-[#c9a04c]/55'
              }`}
            >
              すべて
            </button>
            {FORGE_REGIONS.map((reg) => {
              const isActive = activeRegionId === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setActiveRegionId(reg.id)}
                  title={reg.areaName}
                  className={`px-2.5 py-1 rounded-[4px] text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 border transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#2b2213] border-[#c9a04c] text-[#f2cc74]'
                      : 'bg-[#141821] border-[#2d3342] text-[#8d96a6] hover:text-[#e6e1d4] hover:border-[#c9a04c]/55'
                  }`}
                >
                  {reg.shortLabel}
                </button>
              );
            })}
            <span aria-hidden="true" className="mx-1 h-4 w-px bg-[#2f3646] shrink-0" />
            <button
              type="button"
              onClick={() => setActiveRegionId('materials')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 border transition-colors duration-150 cursor-pointer ${
                isMaterialsView
                  ? 'bg-[#2b2213] border-[#c9a04c] text-[#f2cc74]'
                  : 'bg-[#141821] border-[#2d3342] text-[#a6b0c2] hover:text-[#e6e1d4] hover:border-[#c9a04c]/55'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>素材一覧</span>
            </button>
          </nav>

          {/* Matrix Table Card OR Boss-Grouped Material Catalog Card */}
          {isMaterialsView ? (
            <div className="flex-1 min-h-0 flex flex-col rounded-[6px] border border-[#3a404f] bg-[#12161f] overflow-hidden">
              <div className="grid grid-cols-[minmax(196px,1.35fr)_repeat(3,minmax(0,1fr))] items-center gap-2.5 px-3 py-2 border-b border-[#303645] bg-[#0e1118] text-[11px] font-semibold tracking-wider text-[#b0b8c7] shrink-0">
                <div className="text-left">ドロップ元ボス</div>
                <div className="text-center">通常素材 1</div>
                <div className="text-center">通常素材 2</div>
                <div className="text-center text-[#f2cc74]">レア素材</div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto forge-scroll">
                {materialBossGroups.map((series) => {
                  const discovered = discoveredMap[series.bossId];
                  const region = REGION_LABEL_MAP[series.regionId];
                  const matIds = series.materialIds ?? [];
                  return (
                    <div
                      key={series.bossId}
                      className={`grid grid-cols-[minmax(196px,1.35fr)_repeat(3,minmax(0,1fr))] items-center gap-2.5 px-3 py-2.5 border-b border-[#252b38] ${
                        discovered ? 'bg-[#12161f]' : 'bg-[#0f1218]/80 opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-1">
                        <div
                          className="w-[64px] h-[48px] shrink-0 rounded-[4px] border overflow-hidden bg-[#080a0f]"
                          style={{
                            borderColor: discovered ? `${series.accentColor}88` : '#2a303e',
                          }}
                        >
                          <BossMiniIcon
                            bossId={series.bossId}
                            accentColor={series.accentColor}
                            revealed={discovered}
                            alt={discovered ? series.bossDisplayName : '未発見'}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-[13px] font-bold tracking-wide truncate ${
                              discovered ? 'text-[#f2ece0]' : 'text-[#737c8d]'
                            }`}
                          >
                            {discovered ? series.bossDisplayName.split(' ').pop() ?? series.bossDisplayName : '？？？'}
                          </div>
                          <div className="text-[10px] text-[#8d96a6] truncate mt-0.5">
                            {region?.shortLabel} · {region?.areaName}
                            {!discovered ? ' · 未発見' : ''}
                          </div>
                        </div>
                      </div>

                      {matIds.map((matId) => {
                        const mat = MATERIAL_MAP[matId];
                        if (!mat) return null;
                        const isRare = mat.rarity === 'RARE';
                        const have = materials[matId] ?? 0;
                        const isSelected = selectedMaterialId === matId;

                        if (!discovered) {
                          return (
                            <div
                              key={matId}
                              aria-hidden="true"
                              className="h-[72px] rounded-[4px] border border-[#232836] bg-[#0b0e14] flex flex-col items-center justify-center gap-1 text-[#3d4659]"
                            >
                              <span className="font-mono-tech text-base">?</span>
                              <span className="text-[9px]">未発見</span>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={matId}
                            type="button"
                            onClick={() => setSelectedMaterialId(matId)}
                            aria-pressed={isSelected}
                            className={`h-[72px] px-2.5 py-2 rounded-[4px] border flex items-center gap-2.5 text-left transition-colors duration-150 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#f2cc74] ${
                              isSelected
                                ? isRare
                                  ? 'bg-gradient-to-r from-[#342913] to-[#1e1911] border-2 border-[#ffe078] shadow-[0_0_12px_rgba(255,224,120,0.22)]'
                                  : 'bg-[#252218] border-2 border-[#f2cc74] shadow-[0_0_10px_rgba(242,204,116,0.18)]'
                                : isRare
                                  ? 'bg-gradient-to-r from-[#241d10] to-[#141310] border-[#a88438] hover:border-[#ffe078]'
                                  : 'bg-[#151a24] border-[#2e3545] hover:border-[#6e7b94]'
                            }`}
                          >
                            <div
                              className={`w-[44px] h-[44px] shrink-0 rounded-[4px] border flex items-center justify-center ${
                                isRare
                                  ? 'bg-[#120f08] border-[#c9a04c]/70'
                                  : 'bg-[#0b0e14] border-[#2d3546]'
                              }`}
                            >
                              <MaterialIcon materialId={matId} size={34} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-[12px] font-bold leading-snug truncate ${
                                  isRare ? 'text-[#ffe89a]' : 'text-[#eef0f5]'
                                }`}
                              >
                                {mat.name}
                              </div>
                              <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
                                <span className={isRare ? 'text-[#f2cc74] font-semibold' : 'text-[#848e9f]'}>
                                  {isRare ? 'レア' : '通常'}
                                </span>
                                <span
                                  className={`font-mono-tech tabular-nums font-bold ${
                                    have > 0 ? 'text-[#74dc99]' : 'text-[#6c7585]'
                                  }`}
                                >
                                  所持 {have}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col rounded-[6px] border border-[#3a404f] bg-[#12161f] overflow-hidden">
              {/* Sticky Table Column Headers */}
              <div className="grid grid-cols-[minmax(196px,1.55fr)_repeat(5,minmax(0,1fr))] items-center gap-2 px-3 py-2 border-b border-[#303645] bg-[#0e1118] text-[11px] font-semibold tracking-wider text-[#b0b8c7] shrink-0">
                <div className="text-left">シリーズ (ボス)</div>
                {FORGE_SLOT_ORDER.map((slot) => (
                  <div key={slot} className="text-center whitespace-nowrap">
                    {slot === 'accessory' ? '装飾' : SLOT_LABELS[slot]}
                  </div>
                ))}
              </div>

              {/* Independent Scrollable Rows */}
              <div className="flex-1 min-h-0 overflow-y-auto forge-scroll">
                {filteredSeries.map((series) => (
                  <ForgeMatrixRow
                    key={series.bossId}
                    series={series}
                    discovered={discoveredMap[series.bossId]}
                    isActiveRow={series.bossId === activeSeries.bossId}
                    selectedSlot={selectedSlot}
                    statuses={seriesStatusMap[series.bossId]}
                    starPopItemId={starPopItemId}
                    onSelectCell={handleSelectCell}
                  />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ========== RIGHT: Inspector (Equipment Try-On/Crafting OR Material Details) ========== */}
        {isMaterialsView ? (
          (() => {
            const mat = MATERIAL_MAP[selectedMaterialId];
            const isRare = mat?.rarity === 'RARE';
            const have = mat ? materials[mat.id] ?? 0 : 0;
            const dropInfo = mat ? getMaterialDropInfo(mat.id) : null;
            const usages = mat ? getMaterialUsages(mat.id) : [];
            const matDiscovered = mat ? Boolean(discoveredMap[mat.sourceBossId]) : false;

            return (
              <aside className="relative flex flex-col min-h-0 rounded-[6px] border border-[#42495a] bg-[#141821] overflow-hidden">
                {mat && matDiscovered ? (
                  <>
                    {/* Top Showcase */}
                    <div
                      className={`px-4 pt-3.5 pb-3 border-b border-[#2b3140] shrink-0 ${
                        isRare
                          ? 'bg-gradient-to-b from-[#292010] to-[#12151d]'
                          : 'bg-[#11151d]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div
                          className={`w-[76px] h-[76px] shrink-0 rounded-[6px] border-2 flex items-center justify-center ${
                            isRare
                              ? 'bg-[#120e07] border-[#e8bc58] shadow-[0_0_18px_rgba(242,204,116,0.25)]'
                              : 'bg-[#0a0d14] border-[#394256]'
                          }`}
                        >
                          <MaterialIcon materialId={mat.id} size={58} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span
                              className={`px-1.5 py-0.5 rounded-[2px] border text-[10px] font-bold leading-none ${
                                isRare
                                  ? 'bg-[#33270f] border-[#e0b454] text-[#ffe894]'
                                  : 'bg-[#191f2c] border-[#3b4559] text-[#aeb8ca]'
                              }`}
                            >
                              {isRare ? 'レア素材' : '通常素材'}
                            </span>
                          </div>
                          <h2
                            className={`text-[17px] font-bold tracking-wide truncate ${
                              isRare ? 'text-[#ffecaa]' : 'text-[#f4efe4]'
                            }`}
                          >
                            {mat.name}
                          </h2>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-[#9aa3b2] truncate">{mat.sourceLabel}</span>
                            <span className="font-mono-tech tabular-nums text-[#cbd2de] shrink-0">
                              所持{' '}
                              <span
                                className={`text-sm font-bold ${
                                  have > 0 ? 'text-[#74dc99]' : 'text-[#ff8a96]'
                                }`}
                              >
                                {have}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="mt-2.5 text-[11px] leading-relaxed text-[#cbd2de]">
                        {mat.description}
                      </p>
                    </div>

                    {/* Drop Info & Usages */}
                    <div className="flex-1 min-h-0 px-3.5 py-2.5 flex flex-col gap-3 overflow-y-auto forge-scroll">
                      {dropInfo && (
                        <section className="rounded-[4px] border border-[#2d3342] bg-[#0f131b] p-2.5 shrink-0">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[10px] font-semibold tracking-[0.12em] text-[#aeb6c6]">
                              ドロップ率（{dropInfo.bossLabel}）
                            </span>
                            {dropInfo.isRare && (
                              <span className="text-[9px] text-[#f2cc74]">天井あり</span>
                            )}
                          </div>
                          <div className="grid grid-cols-4 gap-1.5 text-center">
                            {dropInfo.ranks.map((r) => (
                              <div
                                key={r.rank}
                                className="rounded-[3px] border border-[#283040] bg-[#141923] px-1 py-1.5"
                              >
                                <div className="text-[10px] font-mono-tech font-bold text-[#f2cc74]">
                                  {r.rank}
                                </div>
                                <div className="text-[11px] font-mono-tech font-bold text-[#eef0f5] mt-0.5 tabular-nums">
                                  {r.countLabel}
                                </div>
                                <div className="text-[9px] font-mono-tech text-[#8f99ab] tabular-nums">
                                  {r.chancePct}%
                                </div>
                                {r.pity !== undefined && (
                                  <div className="text-[9px] text-[#c8a85e] mt-0.5">
                                    天井{r.pity}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      <section className="flex-1 min-h-0 flex flex-col">
                        <div className="flex items-center justify-between mb-1.5 text-[10px]">
                          <span className="font-semibold tracking-[0.12em] text-[#aeb6c6]">
                            使い道（生産・強化・進化）
                          </span>
                          <span className="font-mono-tech text-[#7e8799] tabular-nums">
                            {usages.length}件
                          </span>
                        </div>
                        <div className="space-y-1">
                          {usages.map((u, idx) => (
                            <button
                              key={`${u.itemId}-${u.kind}-${u.enhanceTargetLevel ?? 0}-${idx}`}
                              type="button"
                              onClick={() => {
                                setActiveRegionId('all');
                                setSelectedBossId(u.bossId);
                                setSelectedSlot(u.slot);
                                setMode(u.kind);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[4px] border border-[#2b3140] bg-[#10141c] hover:border-[#c9a04c] hover:bg-[#191f2c] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-[3px] shrink-0 bg-[#0a0c11] border border-[#2e3545] flex items-center justify-center">
                                  <EquipmentIcon itemId={u.itemId} size={20} alt={u.itemName} />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-[11px] font-bold text-[#e6e9f0] truncate">
                                    {u.itemName}
                                  </div>
                                  <div className="text-[9px] text-[#8d96a6] truncate">
                                    {u.seriesName}
                                  </div>
                                </div>
                              </div>
                              <div className="shrink-0 flex items-center gap-1.5 font-mono-tech tabular-nums text-[10px]">
                                <span
                                  className={`px-1.5 py-0.5 rounded-[2px] border leading-none ${
                                    u.kind === 'CRAFT'
                                      ? 'bg-[#172433] border-[#3d638c] text-[#9ecbf7]'
                                      : u.kind === 'EVOLVE'
                                        ? 'bg-[#102933] border-[#3ab4d6] text-[#9aefff]'
                                        : 'bg-[#2b2213] border-[#967633] text-[#f2cc74]'
                                  }`}
                                >
                                  {u.kind === 'CRAFT'
                                    ? '生産'
                                    : u.kind === 'EVOLVE'
                                      ? '進化'
                                      : `★${u.enhanceTargetLevel}`}
                                </span>
                                <span className="text-[#dce2ee] font-bold w-6 text-right">
                                  ×{u.count}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center gap-2 px-6 text-center text-[#7d8799]">
                    <Package className="w-7 h-7 opacity-40" />
                    <p className="text-xs">左の一覧から素材を選択してください</p>
                  </div>
                )}
              </aside>
            );
          })()
        ) : (
        <aside className="relative flex flex-col min-h-0 rounded-[6px] border border-[#42495a] bg-[#141821] overflow-hidden">
          {flashKey > 0 && (
            <div
              key={flashKey}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 animate-forge-flash"
              style={{
                background:
                  flashTone === 'EVOLVE'
                    ? 'radial-gradient(circle at 50% 42%, rgba(255, 224, 120, 0.52), rgba(255, 160, 60, 0.1) 55%, transparent 80%)'
                    : 'radial-gradient(circle at 50% 42%, rgba(242, 204, 116, 0.34), rgba(201, 160, 76, 0.08) 55%, transparent 80%)',
              }}
            />
          )}

          {/* Top Card: Live Try-On Preview (EXACT 62:38 ratio — never squashed!) */}
          <div className="px-3.5 pt-2.5 pb-2.5 border-b border-[#2b3140] bg-[#11151d] shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold tracking-[0.12em] text-[#aeb6c6]">
                試着プレビュー
              </span>
              {isEquipped ? (
                <span className="text-[10px] font-mono-tech font-bold text-[#74dc99]">
                  装備中
                </span>
              ) : onEquip && isOwned && activeItemId ? (
                <button
                  type="button"
                  onClick={() => {
                    onEquip(selectedSlot, activeItemId);
                    triggerFeedback('CRAFT', `「${effCurrent?.displayName ?? activeDef?.name}」を装備しました`);
                  }}
                  className="px-2 py-0.5 rounded-[3px] text-[10px] font-semibold border border-[#4e6b8c] bg-[#162030] text-[#cbe7ff] hover:bg-[#22324a] transition-colors cursor-pointer"
                >
                  今すぐ装備する
                </button>
              ) : null}
            </div>

            <div className="flex gap-3 items-start">
              {/* Left: Square-ish stage housing exact 62:38 CharacterStageCanvas + Pose toggles */}
              <div className="w-[162px] shrink-0 flex flex-col gap-1.5">
                <div className="w-full h-[112px] rounded-[4px] border border-[#303748] bg-[#0a0d14] flex items-center justify-center overflow-hidden p-1">
                  <div className="w-full aspect-[62/38] shrink-0">
                    <CharacterStageCanvas
                      equipped={previewEquipped}
                      stats={previewStats}
                      pose={pose}
                      className="w-full h-full block pixel-canvas"
                    />
                  </div>
                </div>

                <div
                  className="grid grid-cols-4 gap-1"
                  role="tablist"
                  aria-label="ポーズ切替"
                >
                  {(
                    [
                      { id: 'IDLE', label: '待機' },
                      { id: 'RUN', label: '走行' },
                      { id: 'ATTACK', label: '斬撃' },
                      { id: 'PARRY', label: '構え' },
                    ] as const
                  ).map((p) => {
                    const active = pose === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPose(p.id)}
                        className={`py-1 rounded-[3px] text-[10px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#2b2213] border-[#c9a04c] text-[#f2cc74]'
                            : 'bg-[#161a24] border-[#2e3442] text-[#949dad] hover:text-[#f0ece2]'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Item Title + Enhance Step Box + Set Bonus Box */}
              <div className="flex-1 min-w-0 flex flex-col gap-2">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-bold tracking-wide text-[#f4efe4] leading-snug truncate">
                    {effCurrent?.displayName ?? activeDef?.name}
                  </h2>
                  <div className="text-[10px] text-[#9aa3b2] truncate mt-0.5">
                    {activeDef ? SLOT_LABELS[activeDef.slot] : ''} · {activeSeries.seriesName}
                  </div>
                </div>

                {/* Enhance Progress Box */}
                <div className="rounded-[4px] border border-[#2f3646] bg-[#161b25] px-2 py-1.5 flex items-center justify-center gap-2">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-[10px] font-mono-tech text-[#cbd2de]">
                      {isOwned
                        ? getEnhanceLabel(curEnhanceLv)
                        : evolutionSourceDef
                          ? '進化限定'
                          : '未生産'}
                    </span>
                    <StarRow
                      level={isOwned ? curEnhanceLv : 0}
                      evolved={isEvolved || Boolean(activeItemId?.startsWith('seraph_'))}
                    />
                  </div>
                  {isOwned && curEnhanceLv < MAX_ENHANCE_LEVEL && (
                    <>
                      <ArrowRight className="w-3.5 h-3.5 text-[#c9a04c] shrink-0" />
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[10px] font-mono-tech font-bold text-[#f2cc74]">
                          {getEnhanceLabel(curEnhanceLv + 1)}
                        </span>
                        <StarRow
                          level={curEnhanceLv + 1}
                          evolved={isEvolved || Boolean(activeItemId?.startsWith('seraph_'))}
                          animateLast={starPopItemId === activeItemId}
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Real Series 3-Piece Bonus Box (Tiered by Min Armor Enhance Level) */}
                <div className="rounded-[4px] border border-[#2b3140] bg-[#10141c] px-2 py-1.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[9px] text-[#848d9e] leading-none">
                      一式効果（防具3部位）
                    </span>
                    {activeSetDef && (
                      <span className="text-[9px] font-mono-tech text-[#f2cc74] leading-none">
                        オール{activeSetMinLv <= 0 ? '無印' : `★${activeSetMinLv}`}
                      </span>
                    )}
                  </div>
                  <span className="block text-[10px] text-[#d6dce8] leading-snug">
                    {seriesArmorBonus ? seriesArmorBonus.replace(/^防具3部位:\s*/, '') : 'なし'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Mode Tabs: 生産 | 強化 | 進化 */}
          <nav
            role="tablist"
            aria-label="加工メニュー"
            className="grid grid-cols-3 border-b border-[#c9a04c]/45 bg-[#0e1118] shrink-0"
          >
            {(
              [
                { id: 'CRAFT', label: '生産', ready: canDoCraft },
                { id: 'ENHANCE', label: '強化', ready: canDoEnhance },
                { id: 'EVOLVE', label: '進化', ready: canDoEvolve },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(tab.id)}
                  className={`py-2 px-2 text-xs font-bold tracking-[0.16em] transition-colors duration-150 cursor-pointer flex items-center justify-center gap-1.5 border-b-2 whitespace-nowrap ${
                    active
                      ? tab.id === 'EVOLVE'
                        ? 'bg-[#251e10] text-[#ffe891] border-b-[#ffe078]'
                        : 'bg-[#1c212d] text-[#f2cc74] border-b-[#c9a04c]'
                      : 'text-[#8c95a6] hover:text-[#e6e1d4] border-b-transparent hover:bg-[#141821]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.ready && (
                    <span
                      aria-label="実行可能"
                      className="w-3.5 h-3.5 rounded-[2px] bg-[#d9304f] border border-[#ff9eb0] text-white text-[9px] font-bold leading-none flex items-center justify-center"
                    >
                      !
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Details / Comparison Section */}
          <div className="flex-1 min-h-0 px-3.5 pt-2.5 pb-2 flex flex-col gap-2 overflow-y-auto forge-scroll">
            {mode === 'CRAFT' && activeDef && (
              <div className="flex-1 min-h-0 flex flex-col gap-2">
                <p className="text-[11px] leading-relaxed text-[#cbd2de]">
                  {effCurrent?.description ?? activeDef.description}
                </p>
                {evolutionSourceDef && !isOwned && (
                  <div className="rounded-[4px] border border-[#3ab4d6]/60 bg-[#0f222b] px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-[#9aefff]">進化限定装備</div>
                      <div className="text-[10px] text-[#b9dce8] leading-snug mt-0.5">
                        「{evolutionSourceDef.name}」を進化させて作成（★-1継承・黒鉄は再製作可）
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBossId('volcanos');
                        setSelectedSlot(activeDef.slot);
                        setMode('EVOLVE');
                      }}
                      className="px-2 py-1 rounded-[3px] text-[10px] font-bold border border-[#66eeff] bg-[#163847] text-[#dff8ff] hover:bg-[#205166] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      黒鉄の進化へ
                    </button>
                  </div>
                )}
                <div className="rounded-[4px] border border-[#2d3342] bg-[#0f131b] px-3 py-2 space-y-1">
                  <span className="text-[10px] tracking-[0.12em] text-[#8c95a6] block mb-1">
                    基本性能 ·{' '}
                    {activeSeries.isNonBoss
                      ? '初期装備'
                      : `${activeRegion?.shortLabel ?? ''} ${activeRegion?.areaName ?? ''}`}
                  </span>
                  {baseStatLines.map((line, i) => (
                    <div key={i} className="text-xs font-semibold tabular-nums text-[#f2de9f]">
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {mode === 'ENHANCE' && activeDef && (
              <div className="rounded-[4px] border border-[#2d3342] bg-[#0f131b] px-3 py-2 flex flex-col gap-1">
                <span className="text-[10px] tracking-[0.12em] text-[#8c95a6] block mb-0.5">
                  {curEnhanceLv < MAX_ENHANCE_LEVEL ? '強化後の変化' : '強化済みの数値'}
                </span>
                {!isOwned && (
                  <p className="text-[10px] text-[#f09ba3] mb-0.5">
                    {evolutionSourceDef
                      ? `先に「${evolutionSourceDef.name}」の進化で入手すると強化できます（以下は目安）。`
                      : '先に「生産」すると強化できます（強化時の目安）。'}
                  </p>
                )}
                <div className="divide-y divide-[#222836]">
                  {(curEnhanceLv < MAX_ENHANCE_LEVEL
                    ? enhanceCompareRows
                    : buildCompareRows(activeDef.id, 0, false, MAX_ENHANCE_LEVEL, isEvolved)
                  ).map((row) => (
                    <div
                      key={row.label}
                      className="py-1.5 flex items-center justify-between text-xs tabular-nums"
                    >
                      <span className="text-[#b0b8c7]">{row.label}</span>
                      <span className="font-mono-tech flex items-center gap-1.5">
                        {curEnhanceLv < MAX_ENHANCE_LEVEL ? (
                          <>
                            <span className="text-[#8790a1]">{row.before}</span>
                            <span className="text-[#5c6575]">→</span>
                            <span className="text-[#f2ece0] font-bold">{row.after}</span>
                            <span className="text-[#5ee890] font-bold">({row.diffText})</span>
                          </>
                        ) : (
                          <span className="text-[#f2cc74] font-bold">{row.after}</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {mode === 'EVOLVE' && activeDef && (
              evoDef ? (
                <>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-[4px] bg-[#0e1118] border border-[#c9a04c]/45 px-2.5 py-2">
                    <div className="flex flex-col items-center text-center min-w-0">
                      <EquipmentIcon itemId={activeDef.id} size={34} alt={activeDef.name} />
                      <span className="mt-1 text-[10px] font-bold text-[#e2e5ec] truncate max-w-full">
                        {activeDef.name}
                      </span>
                      <span className="text-[9px] font-mono-tech text-[#8d96a6]">
                        {getEnhanceLabel(curEnhanceLv)}
                      </span>
                    </div>
                    <div className="flex flex-col items-center">
                      <Sparkles className="w-3 h-3 text-[#ffe078]" />
                      <ArrowRight className="w-4 h-4 text-[#f2cc74]" />
                    </div>
                    <div className="flex flex-col items-center text-center min-w-0">
                      <EquipmentIcon itemId={evoDef.targetItemId} size={34} alt={evoDef.name} />
                      <span className="mt-1 text-[10px] font-bold text-[#9aefff] truncate max-w-full">
                        {evoDef.name}
                      </span>
                      <span
                        className={`text-[9px] font-mono-tech ${
                          curEnhanceLv > evoTargetLv ? 'text-[#ffcf7a]' : 'text-[#8fd8e8]'
                        }`}
                      >
                        {getEnhanceLabel(evoTargetLv)}
                        {curEnhanceLv > evoTargetLv ? ' (★-1)' : ' (維持)'}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 text-[10px] px-2.5 py-1.5 rounded-[4px] border border-[#2d3342] bg-[#0f131b]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1">
                        {isOwned ? (
                          <Check className="w-3 h-3 text-[#5ee890]" />
                        ) : (
                          <X className="w-3 h-3 text-[#ff7080]" />
                        )}
                        <span className={isOwned ? 'text-[#c9f7d9]' : 'text-[#ff9aa6]'}>
                          {activeDef.name}を消費（再製作可能）
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1">
                        {!evoTargetOwned ? (
                          <Check className="w-3 h-3 text-[#5ee890]" />
                        ) : (
                          <X className="w-3 h-3 text-[#ffcf7a]" />
                        )}
                        <span className={!evoTargetOwned ? 'text-[#c9f7d9]' : 'text-[#ffcf7a]'}>
                          {!evoTargetOwned ? `${evoDef.name}は未所持` : `${evoDef.name}を所持済み`}
                        </span>
                      </span>
                    </div>
                  </div>
                  <div className="rounded-[4px] border border-[#2d3342] bg-[#0f131b] px-3 py-2 space-y-1">
                    <div className="text-[11px] font-bold text-[#9aefff]">{evoDef.skillLabel}</div>
                    {evoDef.extraEffectLabel && (
                      <div className="text-[11px] text-[#b6f6ff] leading-snug">{evoDef.extraEffectLabel}</div>
                    )}
                    {evolveCompareRows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between text-xs tabular-nums"
                      >
                        <span className="text-[#9aa3b2]">{row.label}</span>
                        <span className="font-mono-tech">
                          <span className="text-[#8790a1]">{row.before}</span>
                          <span className="mx-1 text-[#5c6575]">→</span>
                          <span
                            className={`font-bold ${
                              row.positive ? 'text-[#5ee890]' : 'text-[#ff9aa6]'
                            }`}
                          >
                            {row.after} ({row.diffText})
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex-1 min-h-[110px] rounded-[4px] border border-[#2d3342] bg-[#0f131b] px-4 py-4 flex flex-col items-center justify-center text-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#6d7688]" />
                  <div className="text-sm font-bold text-[#cfd5e2]">
                    {evolutionSourceDef ? 'これ以上の進化はありません' : '進化先装備は未実装です'}
                  </div>
                  <p className="text-[11px] text-[#8d96a6] leading-relaxed">
                    {evolutionSourceDef
                      ? '双晶シリーズの防具は黒鉄からの進化で獲得する独立装備です。「強化」タブで★3まで育成できます。'
                      : activeDef.id === 'volc_sword' || activeDef.id === 'volc_emblem'
                        ? '「結晶の双剣右・左」は双晶シリーズの「生産」タブから直接作成できます。'
                        : '正式な進化先が追加された際に、ここから進化できるようになります。'}
                  </p>
                  {(activeDef.id === 'volc_sword' || activeDef.id === 'volc_emblem') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBossId('seraphion');
                        setSelectedSlot(activeDef.slot);
                        setMode('CRAFT');
                      }}
                      className="mt-1 px-3 py-1 rounded-[3px] text-[11px] font-bold border border-[#66eeff] bg-[#163847] text-[#dff8ff] hover:bg-[#205166] transition-colors cursor-pointer"
                    >
                      双晶シリーズの生産へ
                    </button>
                  )}
                </div>
              )
            )}
          </div>

          {/* Required Material Table (Cross-Boss Ready!) */}
          <div className="px-3.5 pt-2 pb-2.5 border-t border-[#2b3140] bg-[#10131a] shrink-0">
            <div className="flex items-center justify-between mb-1.5 text-[11px]">
              <span className="font-semibold tracking-[0.1em] text-[#b4bcc9]">必要素材</span>
              {showMaterialRows && (
                <span className="text-[10px] text-[#8c95a6]">
                  {isCrossBossRecipe
                    ? `複合素材（${recipeSources.length}体）`
                    : recipeSources[0] ?? activeSeries.bossDisplayName}
                </span>
              )}
            </div>

            {showMaterialRows ? (
              <div className="max-h-[168px] overflow-y-auto forge-scroll space-y-1">
                {activeRecipe.map(({ materialId, count }) => {
                  const mat = MATERIAL_MAP[materialId];
                  const isRare = mat?.rarity === 'RARE';
                  const have = materials[materialId] ?? 0;
                  const enough = have >= count;
                  return (
                    <div
                      key={materialId}
                      className={`px-2.5 py-1.5 rounded-[4px] border flex items-center justify-between gap-2 ${
                        isRare
                          ? 'bg-gradient-to-r from-[#2c2311] to-[#171510] border-[#d6aa4c]'
                          : 'bg-[#141822] border-[#2d3342]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-[3px] shrink-0 flex items-center justify-center border ${
                            isRare
                              ? 'border-[#c9a04c]/75 bg-[#120e07]'
                              : 'border-[#2f3646] bg-[#0a0c11]'
                          }`}
                        >
                          <MaterialIcon materialId={materialId} size={22} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-xs font-bold truncate ${
                                isRare ? 'text-[#ffe699]' : 'text-[#f0ece2]'
                              }`}
                            >
                              {mat?.name ?? materialId}
                            </span>
                            {isRare && (
                              <span className="text-[9px] font-bold text-[#ffe078] shrink-0">
                                レア
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#848d9e] truncate">
                            {mat?.sourceLabel ?? '不明'}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono-tech tabular-nums text-sm shrink-0">
                        <span
                          className={
                            enough ? 'text-[#74dc99] font-bold' : 'text-[#ff6b7a] font-bold'
                          }
                        >
                          {have}
                        </span>
                        <span className="text-[#697282] mx-0.5">/</span>
                        <span className="text-[#dfe3ec]">{count}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-[68px] rounded-[4px] border border-[#2c3240] bg-[#131720] px-3 flex items-center justify-center text-center text-[11px] text-[#b9c1d0]">
                {materialDoneMessage}
              </div>
            )}
          </div>

          {/* Primary Action Footer (no fake currency!) */}
          <footer className="px-3.5 pt-2 pb-3 bg-[#0c0e13] border-t border-[#252a36] shrink-0">
            <div className="min-h-[16px] mb-1.5 flex items-center justify-center text-[10px]">
              {noticeText ? (
                <span className="font-bold text-[#74dc99] tracking-wide">{noticeText}</span>
              ) : buttonReason ? (
                <span className="text-[#e69ca4] tracking-wide truncate max-w-full">
                  {buttonReason}
                </span>
              ) : (
                <span className="text-[#7c8596]">
                  {mode === 'CRAFT'
                    ? '素材を消費して装備を生産します'
                    : mode === 'ENHANCE'
                      ? '素材を消費して数値を引き上げます'
                      : '元の黒鉄装備を消費し、★-1 で進化します（黒鉄は再製作可能）'}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={buttonDisabled}
              onClick={handlePrimaryAction}
              className={`w-full py-2.5 px-4 rounded-[4px] text-sm font-bold tracking-[0.16em] border-2 transition-colors duration-150 ${
                buttonDisabled
                  ? 'bg-[#191d26] border-[#303645] text-[#6d7585] cursor-not-allowed'
                  : buttonVariant === 'evolve'
                    ? 'bg-gradient-to-r from-[#b57c1c] via-[#e2b652] to-[#b57c1c] border-[#fff0a6] text-[#110d04] hover:brightness-110 cursor-pointer'
                    : buttonVariant === 'gold'
                      ? 'pixel-btn-gold cursor-pointer'
                      : 'bg-[#1d2432] border-[#52607a] text-[#dce2ee] hover:bg-[#273144] cursor-pointer'
              }`}
            >
              {buttonLabel}
            </button>
          </footer>
        </aside>
        )}
      </div>
    </div>
  );
}
