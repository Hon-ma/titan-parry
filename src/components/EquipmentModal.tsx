import { Hammer, Shield, Swords, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  BARE_GAUGE_GAIN_MULT,
  canCraftEquipment,
  EQUIPMENT_LIST,
  EQUIPMENT_MAP,
  MATERIAL_MAP,
  MATERIALS,
  SLOT_LABELS,
  SLOT_ORDER,
} from '../game/equipmentData';
import { EquipmentSlot, EquipmentSnapshot } from '../game/types';
import { MaterialIcon } from './MaterialIcon';
import { PlayerPreviewCanvas, PreviewPose } from './PlayerPreviewCanvas';

export type EquipmentModalMode = 'EQUIP_ONLY' | 'FORGE';

interface EquipmentModalProps {
  isOpen: boolean;
  mode: EquipmentModalMode;
  initialTab?: 'EQUIP' | 'CRAFT';
  equipment: EquipmentSnapshot;
  devMode: boolean;
  onEquip: (slot: EquipmentSlot, itemId: string | null) => void;
  onCraft: (itemId: string) => boolean;
  onSwitchToEquipScreen?: () => void;
  onClose: () => void;
}

export function EquipmentModal({
  isOpen,
  mode,
  initialTab = 'EQUIP',
  equipment,
  devMode,
  onEquip,
  onCraft,
  onSwitchToEquipScreen,
  onClose,
}: EquipmentModalProps) {
  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlot>('head');
  const [activeTab, setActiveTab] = useState<'EQUIP' | 'CRAFT'>(
    mode === 'FORGE' ? initialTab : 'EQUIP'
  );
  const [pose, setPose] = useState<PreviewPose>('IDLE');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(mode === 'FORGE' ? initialTab : 'EQUIP');
  }, [isOpen, mode, initialTab]);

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

  if (!isOpen) return null;

  const { stats, equipped, ownedIds, materials } = equipment;
  const allowForge = mode === 'FORGE';

  const ownedInSlot = EQUIPMENT_LIST.filter(
    (def) => def.slot === selectedSlot && ownedIds.includes(def.id)
  );
  const craftableAll = EQUIPMENT_LIST.filter((def) => def.recipe && def.recipe.length > 0);

  const gaugePct = Math.round(stats.gaugeGainMult * 100);
  const bareRefPct = Math.round(BARE_GAUGE_GAIN_MULT * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pixel-panel w-full max-w-[980px] max-h-[640px] h-[92%] flex flex-col overflow-hidden">
        <div
          className="h-[3px] w-full shrink-0"
          style={{ backgroundColor: allowForge ? '#e8b84b' : '#44bbff' }}
        />

        {/* Header */}
        <header className="px-4 py-2.5 bg-[#080d1a] border-b-2 border-[#2a3550] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {allowForge ? (
              <Hammer className="w-4 h-4 text-[#ffe066]" />
            ) : (
              <Shield className="w-4 h-4 text-[#66ccff]" />
            )}
            <h2 className="text-sm sm:text-base font-bold tracking-wider text-[#f7f4eb] pixel-shadow-text">
              {allowForge ? '前線砦の鍛冶場 · 装備作成と着脱' : '装備編成'}
            </h2>
            {devMode && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono-tech font-bold border border-[#e8b84b] bg-[#1a150a] text-[#ffe066]">
                DEV
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {allowForge ? (
              <div className="flex items-center gap-1 pixel-inset p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    if (onSwitchToEquipScreen) {
                      onSwitchToEquipScreen();
                    } else {
                      setActiveTab('EQUIP');
                    }
                  }}
                  className={`px-3 py-1 text-xs font-bold cursor-pointer transition-colors ${
                    activeTab === 'EQUIP'
                      ? 'bg-[#1f2e4d] text-[#66eeff] border border-[#44bbff]'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  装備変更
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('CRAFT')}
                  className={`px-3 py-1 text-xs font-bold cursor-pointer transition-colors ${
                    activeTab === 'CRAFT'
                      ? 'bg-[#2e2410] text-[#ffe066] border border-[#e8b84b]'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  鍛冶（作成）
                </button>
              </div>
            ) : (
              <span className="hidden sm:inline text-[11px] text-slate-400">
                ※ 装備の作成は「討伐団の前線砦」の鍛冶場で行えます
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="pixel-btn p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body: 3 columns */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 overflow-hidden">
          {/* Left column: Live preview + computed stats */}
          <div className="md:col-span-4 flex flex-col gap-2.5 min-h-0 overflow-y-auto">
            <div className="pixel-inset p-2 flex flex-col gap-2">
              <div className="w-full h-[172px] border border-[#25324e] bg-[#070c18] overflow-hidden">
                <PlayerPreviewCanvas equipped={equipped} stats={stats} pose={pose} />
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['IDLE', 'RUN', 'ATTACK', 'PARRY'] as PreviewPose[]).map((p) => {
                  const label = p === 'IDLE' ? '待機' : p === 'RUN' ? '走行' : p === 'ATTACK' ? '斬撃' : '構え';
                  const active = pose === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPose(p)}
                      className={`py-1 text-[11px] font-bold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1a2844] border-[#66ccff] text-[#66eeff]'
                          : 'bg-[#0b1120] border-[#26324d] text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stats summary */}
            <div className="pixel-inset p-3 space-y-2.5 text-xs">
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-slate-400">最大HP</span>
                  <span className="font-mono-tech text-base font-bold text-emerald-300 tabular-nums">
                    {stats.maxHp}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 font-mono-tech tabular-nums text-right">
                  素体{stats.baseHp} + 防具{stats.armorHpBonus} + 一式{stats.setHpBonus}
                </div>
              </div>

              <div className="border-t border-[#1e273d] pt-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-slate-400">奥義ゲージ獲得</span>
                  <span className="font-mono-tech font-bold text-[#66ddff] tabular-nums">
                    {stats.gaugeGainMult.toFixed(2)}× ({gaugePct}%)
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 text-right tabular-nums">
                  {stats.flaskBonus > 0
                    ? `持てる聖杯瓶 +${stats.flaskBonus}（合計${3 + stats.flaskBonus}本）`
                    : stats.freeWireStamina
                      ? 'ワイヤー移動のスタミナ消費 0'
                      : stats.yellowDamageMult < 0.999
                      ? `黄色攻撃被ダメ -${Math.round((1 - stats.yellowDamageMult) * 100)}%`
                      : stats.moveSpeedMult > 1.001
                        ? `移動速度 +${Math.round((stats.moveSpeedMult - 1) * 100)}%`
                        : stats.dashDistanceMult > 1.001
                          ? `回避ステップ距離 ×${stats.dashDistanceMult.toFixed(2)}`
                          : stats.gaugeGainMult <= BARE_GAUGE_GAIN_MULT + 0.001
                            ? `素体基準 (${bareRefPct}%) · 0→100に約137秒`
                            : `裸の約${stats.gaugeGainMult.toFixed(1)}倍 · 0→100に約77秒`}
                </div>
              </div>

              <div className="border-t border-[#1e273d] pt-2 space-y-1">
                <div className="flex items-baseline justify-between">
                  <span className="text-slate-400">武器</span>
                  <span className="font-bold text-slate-100 truncate ml-2">{stats.weaponName}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-300 tabular-nums">
                  <span>攻撃力: {stats.weaponPowerLabel} ({stats.attackMult.toFixed(2)}×)</span>
                  <span>{stats.weaponComboLabel}</span>
                </div>
                <div className="text-[10px] text-slate-400 flex items-center justify-between">
                  <span>攻撃間隔: {stats.weaponIntervalLabel}</span>
                  {stats.damageTakenMult > 1.001 && (
                    <span className="text-rose-300 font-bold">
                      被ダメ +{Math.round((stats.damageTakenMult - 1) * 100)}%
                    </span>
                  )}
                </div>
              </div>

              <div className="border-t border-[#1e273d] pt-2">
                <span className="block text-[10px] text-slate-400 mb-0.5">防具一式ボーナス</span>
                {stats.activeSetName && stats.activeSetBonusLabel ? (
                  <div className="text-[11px] font-bold text-[#ffe066]">
                    [{stats.activeSetName}] {stats.activeSetBonusLabel}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500">なし（頭・胴・脚を同シリーズで発動）</div>
                )}
              </div>
            </div>
          </div>

          {/* Center column: 5 equipment slots */}
          <div className="md:col-span-4 flex flex-col gap-1.5 min-h-0 overflow-y-auto">
            <div className="text-[11px] font-bold text-slate-300 px-0.5 mb-0.5 flex items-center justify-between">
              <span>装備スロット（5部位）</span>
              <span className="text-[10px] text-slate-500 font-normal">クリックで切替</span>
            </div>
            {SLOT_ORDER.map((slot) => {
              const id = equipped[slot];
              const def = id ? EQUIPMENT_MAP[id] : null;
              const isSelected = selectedSlot === slot;
              return (
                <div
                  key={slot}
                  onClick={() => {
                    setSelectedSlot(slot);
                    if (allowForge && activeTab === 'CRAFT') {
                      // stay in craft tab if user wants, or keep easy scanning
                    }
                  }}
                  className={`p-2.5 border-2 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#152038] border-[#66ccff]'
                      : 'bg-[#0b1020] border-[#26324d] hover:border-[#4c6494]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-mono-tech text-slate-400">
                        {SLOT_LABELS[slot]}
                      </span>
                      <span
                        className="block text-xs font-bold truncate"
                        style={{ color: def ? '#f7f4eb' : '#64748b' }}
                      >
                        {def ? def.name : '未装備（裸）'}
                      </span>
                    </div>
                    {def && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEquip(slot, null);
                        }}
                        className="px-2 py-0.5 text-[10px] border border-[#3a4a6b] bg-[#080c17] text-slate-300 hover:border-rose-400 hover:text-rose-300 shrink-0 cursor-pointer"
                      >
                        外す
                      </button>
                    )}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400 truncate">
                    {def
                      ? [
                          def.hpBonus ? `HP +${def.hpBonus}` : '',
                          def.slot === 'weapon'
                            ? `${def.powerLabel} / ${def.intervalLabel} / ${def.comboLabel}`
                            : '',
                          def.damageTakenMult && def.damageTakenMult > 1.001
                            ? `被ダメ +${Math.round((def.damageTakenMult - 1) * 100)}%`
                            : '',
                          def.flaskBonus ? `聖杯瓶 +${def.flaskBonus}` : '',
                          def.freeWireStamina ? 'ワイヤー消費0' : '',
                          def.rangedChargeMagic ? '溜め魔法弾（消費大・体幹削り低）' : '',
                          def.moveSpeedMult && def.moveSpeedMult > 1.001
                            ? `移動 +${Math.round((def.moveSpeedMult - 1) * 100)}%`
                            : '',
                          def.yellowDamageMult !== undefined && def.yellowDamageMult < 0.999
                            ? `黄被ダメ -${Math.round((1 - def.yellowDamageMult) * 100)}%`
                            : '',
                          def.dashDistanceMult !== undefined && def.dashDistanceMult > 1.001
                            ? `回避 ×${def.dashDistanceMult.toFixed(2)}`
                            : '',
                          def.gaugeGainBonus !== undefined
                            ? `ゲージ +${def.gaugeGainBonus.toFixed(2)}×${def.parryGaugeBonus ? ` · パリィ+${def.parryGaugeBonus}` : ''}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ') || def.description
                      : slot === 'weapon'
                        ? '錆びた短剣（0.90× / 三段切り）'
                        : slot === 'accessory'
                          ? `ゲージ獲得 ${BARE_GAUGE_GAIN_MULT.toFixed(2)}×（基準）`
                          : 'HP +0（白パンツ素体）'}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => {
                for (const s of SLOT_ORDER) {
                  if (equipped[s] !== null) onEquip(s, null);
                }
              }}
              className="mt-1 pixel-btn py-1.5 px-2 text-[11px] text-slate-300 hover:text-rose-300 cursor-pointer"
            >
              すべて外す（裸状態を確認）
            </button>
          </div>

          {/* Right column: Owned gear OR Forge crafting */}
          <div className="md:col-span-4 flex flex-col min-h-0 overflow-hidden">
            {activeTab === 'EQUIP' || !allowForge ? (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="text-[11px] font-bold text-[#66eeff] px-0.5 mb-1.5 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  <span>{SLOT_LABELS[selectedSlot]}の所持装備</span>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
                  {ownedInSlot.map((def) => {
                    const isEquipped = equipped[selectedSlot] === def.id;
                    return (
                      <div
                        key={def.id}
                        className={`p-2.5 border-2 ${
                          isEquipped
                            ? 'bg-[#122036] border-[#ffe066]'
                            : 'bg-[#0a0f1d] border-[#293654]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f7f4eb]">{def.name}</div>
                            {def.setId && (
                              <span
                                className="text-[10px] font-mono-tech"
                                style={{ color: def.accentColor }}
                              >
                                {def.setId === 'traveler'
                                  ? '旅人シリーズ'
                                  : def.setId === 'slime'
                                    ? 'スライムシリーズ'
                                    : def.setId === 'sandworm'
                                      ? '砂王シリーズ'
                                      : def.setId === 'elder'
                                        ? '霊花シリーズ'
                                        : def.setId === 'ashura'
                                          ? '修羅シリーズ'
                                          : '黒鉄シリーズ'}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={isEquipped}
                            onClick={() => onEquip(selectedSlot, def.id)}
                            className={`px-2.5 py-1 text-[11px] font-bold border shrink-0 ${
                              isEquipped
                                ? 'border-[#e8b84b] bg-[#2a220e] text-[#ffe066] cursor-default'
                                : 'pixel-btn-gold cursor-pointer'
                            }`}
                          >
                            {isEquipped ? '装備中' : '装備'}
                          </button>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
                          {def.description}
                        </p>
                        <div className="mt-1.5 text-[10px] font-mono-tech text-[#9ed8ff] tabular-nums flex flex-wrap gap-x-2 gap-y-0.5">
                          {def.hpBonus ? <span>最大HP +{def.hpBonus}</span> : null}
                          {def.flaskBonus ? (
                            <span className="text-[#50ffc4]">持てる聖杯瓶 +{def.flaskBonus}</span>
                          ) : null}
                          {def.freeWireStamina ? (
                            <span className="text-[#e3a8ff]">ワイヤー移動のスタミナ消費 0</span>
                          ) : null}
                          {def.rangedChargeMagic ? (
                            <span className="text-[#fff08c]">溜め魔法弾（スタミナ消費大・体幹削り低）</span>
                          ) : null}
                          {def.moveSpeedMult && def.moveSpeedMult > 1.001 ? (
                            <span className="text-[#ffcf7a]">
                              移動速度 +{Math.round((def.moveSpeedMult - 1) * 100)}%
                            </span>
                          ) : null}
                          {def.dashDistanceMult && def.dashDistanceMult > 1.001 ? (
                            <span>回避距離 ×{def.dashDistanceMult.toFixed(2)}</span>
                          ) : null}
                          {def.yellowDamageMult !== undefined && def.yellowDamageMult < 0.999 ? (
                            <span>黄色攻撃被ダメ -{Math.round((1 - def.yellowDamageMult) * 100)}%</span>
                          ) : null}
                          {def.slot === 'weapon' ? (
                            <span>
                              攻撃力:{def.powerLabel}({def.attackMult?.toFixed(2)}×) / 間隔:{def.intervalLabel} / {def.comboLabel}
                            </span>
                          ) : null}
                          {def.damageTakenMult && def.damageTakenMult > 1.001 ? (
                            <span className="text-rose-300">
                              被ダメ +{Math.round((def.damageTakenMult - 1) * 100)}%
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}

                  {/* Option to unequip cleanly */}
                  <div
                    className={`p-2.5 border-2 ${
                      equipped[selectedSlot] === null
                        ? 'bg-[#122036] border-[#66ccff]'
                        : 'bg-[#090d18] border-[#222c44]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-200">外す（未装備）</div>
                        <div className="text-[10px] text-slate-400">
                          {selectedSlot === 'weapon'
                            ? '錆びた短剣を使用'
                            : selectedSlot === 'accessory'
                              ? `ゲージ獲得 ${BARE_GAUGE_GAIN_MULT.toFixed(2)}×`
                              : '素体（白パンツ）を表示'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={equipped[selectedSlot] === null}
                        onClick={() => onEquip(selectedSlot, null)}
                        className={`px-2.5 py-1 text-[11px] font-bold border shrink-0 ${
                          equipped[selectedSlot] === null
                            ? 'border-[#44bbff] bg-[#102033] text-[#66eeff] cursor-default'
                            : 'pixel-btn text-slate-200 hover:text-white cursor-pointer'
                        }`}
                      >
                        {equipped[selectedSlot] === null ? '適用中' : '外す'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="text-[11px] font-bold text-[#ffe066] px-0.5 mb-1.5 flex items-center gap-1.5">
                  <Hammer className="w-3.5 h-3.5" />
                  <span>討伐装備の鍛造</span>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
                  {craftableAll.map((def) => {
                    const owned = ownedIds.includes(def.id);
                    const craftable = canCraftEquipment(def, ownedIds, materials);
                    return (
                      <div
                        key={def.id}
                        className={`p-2.5 border-2 ${
                          owned
                            ? 'bg-[#0b1220] border-[#263852] opacity-85'
                            : craftable
                              ? 'bg-[#1a180e] border-[#e8b84b]'
                              : 'bg-[#0a0f1d] border-[#26324d]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-mono-tech text-[#44bbff]">
                              {SLOT_LABELS[def.slot]}
                            </span>
                            <div className="text-xs font-bold text-[#f7f4eb]">{def.name}</div>
                          </div>
                          {owned ? (
                            <span className="px-2 py-1 text-[10px] font-bold border border-emerald-500/60 bg-emerald-950/50 text-emerald-300 shrink-0">
                              作成済
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!craftable}
                              onClick={() => onCraft(def.id)}
                              className={`px-2.5 py-1 text-[11px] font-bold shrink-0 ${
                                craftable
                                  ? 'pixel-btn-gold cursor-pointer'
                                  : 'bg-[#111626] border-2 border-[#232c42] text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              作成する
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-[10px] leading-snug text-slate-300">
                          {def.description}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(def.recipe ?? []).map((ing) => {
                            const mat = MATERIAL_MAP[ing.materialId];
                            const have = materials[ing.materialId] ?? 0;
                            const ok = have >= ing.count;
                            return (
                              <div
                                key={ing.materialId}
                                className={`flex items-center gap-1 px-1.5 py-0.5 border text-[10px] font-mono-tech tabular-nums ${
                                  ok
                                    ? 'bg-[#0e1928] border-[#355278] text-slate-100'
                                    : 'bg-[#130e14] border-[#422832] text-rose-300'
                                }`}
                              >
                                <MaterialIcon materialId={ing.materialId} size={13} />
                                <span>{mat?.name ?? ing.materialId}</span>
                                <span>
                                  {have}/{ing.count}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Owned Material Tray */}
        <footer className="px-4 py-2 bg-[#070b16] border-t-2 border-[#26324d] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-mono-tech tracking-wider text-slate-400">所持素材</span>
            {MATERIALS.map((mat) => {
              const count = materials[mat.id] ?? 0;
              return (
                <div
                  key={mat.id}
                  className={`flex items-center gap-1.5 px-2 py-0.5 border text-[11px] font-mono-tech tabular-nums ${
                    mat.rarity === 'RARE'
                      ? 'bg-[#1a1509] border-[#b8862e] text-[#ffe078]'
                      : 'bg-[#0c1222] border-[#2c3a57] text-slate-200'
                  }`}
                >
                  <MaterialIcon materialId={mat.id} size={14} />
                  <span>{mat.name}</span>
                  <strong className={count > 0 ? 'text-white' : 'text-slate-500'}>×{count}</strong>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="pixel-btn px-3 py-1 text-xs text-slate-200 hover:text-white cursor-pointer"
          >
            閉じる [ESC]
          </button>
        </footer>
      </div>
    </div>
  );
}
