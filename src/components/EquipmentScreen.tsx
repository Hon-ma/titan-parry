import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BARE_GAUGE_GAIN_MULT,
  computePlayerStats,
  EQUIPMENT_LIST,
  EQUIPMENT_MAP,
  EQUIPMENT_SET_MAP,
  SLOT_LABELS,
} from '../game/equipmentData';
import { getPlayerSpriteSet, visualSelectionFromEquipped } from '../game/playerSprites';
import { EquipmentSlot, EquipmentSnapshot, PlayerComputedStats } from '../game/types';
import { EquipmentIcon } from './EquipmentIcon';

type PreviewPose = 'IDLE' | 'RUN' | 'ATTACK' | 'PARRY';

interface EquipmentScreenProps {
  isOpen: boolean;
  equipment: EquipmentSnapshot;
  onEquip: (slot: EquipmentSlot, itemId: string | null) => void;
  onClose: () => void;
}

// Left-to-right folder tab order matching the user's sketch: 武器 | アクセ | あし | 胴 | 頭
const TAB_ORDER: Array<{ slot: EquipmentSlot; label: string }> = [
  { slot: 'weapon', label: '武器' },
  { slot: 'accessory', label: 'アクセ' },
  { slot: 'legs', label: 'あし' },
  { slot: 'body', label: '胴' },
  { slot: 'head', label: '頭' },
];

const GRID_COLS = 4;
const MIN_GRID_CELLS = 12; // 4 x 3

const STAGE_W = 84;
const STAGE_H = 60;

function CharacterStageCanvas({
  equipped,
  stats,
  pose,
}: {
  equipped: Record<EquipmentSlot, string | null>;
  stats: PlayerComputedStats;
  pose: PreviewPose;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const sprites = getPlayerSpriteSet(
      visualSelectionFromEquipped(
        equipped,
        stats.weaponPalette,
        stats.accessoryVisualStyle,
        stats.accessoryPrimaryColor,
        stats.accessoryAccentColor
      )
    );

    let rafId = 0;
    const footX = 42;
    const footY = 47;

    const render = (now: number) => {
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      // Quiet twilight glow behind the standing warrior
      const glow = ctx.createRadialGradient(footX, footY - 14, 3, footX, footY - 14, 34);
      glow.addColorStop(0, 'rgba(219, 176, 84, 0.14)');
      glow.addColorStop(0.6, 'rgba(38, 56, 92, 0.12)');
      glow.addColorStop(1, 'rgba(11, 15, 26, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Crisp horizontal ground line matching the sketch
      ctx.fillStyle = 'rgba(219, 176, 84, 0.55)';
      ctx.fillRect(10, footY, STAGE_W - 20, 1);
      ctx.fillStyle = 'rgba(32, 46, 74, 0.7)';
      ctx.fillRect(14, footY + 1, STAGE_W - 28, 1);

      // Soft contact shadow directly under feet
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(footX - 8, footY - 1, 16, 1);

      // Dynamic accessory trail (cloak scarf or floating rune embers)
      if (stats.accessoryVisualStyle === 'cloak') {
        ctx.fillStyle = stats.accessoryPrimaryColor;
        for (let i = 0; i < 6; i++) {
          const sx = footX - 4 - i * 2;
          const sy = footY - 13 + Math.round(Math.sin(now * 0.008 + i * 0.7) * 1.4 + i * 0.35);
          const sz = i < 3 ? 2 : 1;
          ctx.fillRect(sx, sy, sz, sz);
        }
      } else if (stats.accessoryVisualStyle === 'emblem') {
        for (let i = 0; i < 2; i++) {
          const ang = now * 0.004 + i * Math.PI;
          const ex = Math.round(footX - 5 + Math.cos(ang) * 3.5);
          const ey = Math.round(footY - 10 + Math.sin(ang * 1.4) * 2.8);
          ctx.fillStyle = i === 0 ? stats.accessoryAccentColor : stats.accessoryPrimaryColor;
          ctx.fillRect(ex, ey, 1, 1);
        }
      }

      let spr = sprites.idle;
      if (pose === 'RUN') {
        spr = Math.floor(now / 140) % 2 === 0 ? sprites.run1 : sprites.run2;
      } else if (pose === 'ATTACK') {
        spr = sprites.attack;
      } else if (pose === 'PARRY') {
        spr = sprites.parry;
      }

      ctx.drawImage(spr, footX - sprites.anchorX, footY - sprites.anchorY);

      if (pose === 'ATTACK') {
        ctx.fillStyle = stats.weaponPalette.slashLight;
        if (Math.sin(now * 0.01) > -0.2) {
          ctx.fillRect(footX + 14, footY - 14, 2, 1);
          ctx.fillRect(footX + 16, footY - 13, 1, 3);
          ctx.fillRect(footX + 15, footY - 10, 2, 1);
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [equipped, stats, pose]);

  return (
    <canvas
      ref={canvasRef}
      width={STAGE_W}
      height={STAGE_H}
      className="w-full h-full block pixel-canvas"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

function getEffectSummary(slot: EquipmentSlot, itemId: string | null): string {
  if (itemId === null) {
    if (slot === 'accessory') return `ゲージ効率 ×${BARE_GAUGE_GAIN_MULT.toFixed(2)}`;
    if (slot === 'weapon') return '威力 低め · 三段切り';
    return '最大HP +0';
  }
  const def = EQUIPMENT_MAP[itemId];
  if (!def) return '';
  if (def.hpBonus) return `最大HP +${def.hpBonus}`;
  if (def.slot === 'accessory') {
    const mult = (def.gaugeGainMult ?? BARE_GAUGE_GAIN_MULT).toFixed(2);
    const extras: string[] = [];
    if (def.parryGaugeBonus) extras.push(`受け流し +${def.parryGaugeBonus}`);
    if (def.chargeHitGaugeBonus) extras.push(`溜め斬り +${def.chargeHitGaugeBonus}`);
    return extras.length > 0 ? `効率 ×${mult} · ${extras.join(' / ')}` : `ゲージ効率 ×${mult}`;
  }
  if (def.slot === 'weapon') {
    return `威力 ${def.powerLabel ?? 'ふつう'} · ${def.comboLabel ?? '三段切り'}`;
  }
  return '';
}

function getDiffLabel(
  slot: EquipmentSlot,
  currentStats: PlayerComputedStats,
  previewStats: PlayerComputedStats,
  isSameAsEquipped: boolean
): { text: string; tone: 'neutral' | 'up' | 'down' } {
  if (isSameAsEquipped) {
    return { text: '現在装備中', tone: 'neutral' };
  }

  if (slot === 'head' || slot === 'body' || slot === 'legs') {
    const diff = previewStats.maxHp - currentStats.maxHp;
    const setChanged = previewStats.activeSetId !== currentStats.activeSetId;
    if (diff !== 0) {
      const sign = diff > 0 ? '+' : '';
      const base = `HP ${currentStats.maxHp} → ${previewStats.maxHp} (${sign}${diff})`;
      return {
        text: setChanged && previewStats.activeSetName ? `${base} · 一式発動` : base,
        tone: diff > 0 ? 'up' : 'down',
      };
    }
    if (setChanged) {
      return {
        text: previewStats.activeSetName ? `${previewStats.activeSetName} 発動` : '一式効果 解除',
        tone: previewStats.activeSetName ? 'up' : 'down',
      };
    }
    return { text: `HP ${currentStats.maxHp}（変化なし）`, tone: 'neutral' };
  }

  if (slot === 'accessory') {
    const multDiff = previewStats.gaugeGainMult - currentStats.gaugeGainMult;
    const parryDiff = previewStats.parryGaugeBonus - currentStats.parryGaugeBonus;
    const parts: string[] = [];
    if (Math.abs(multDiff) > 0.001) {
      parts.push(`効率 ×${currentStats.gaugeGainMult.toFixed(2)} → ×${previewStats.gaugeGainMult.toFixed(2)}`);
    }
    if (parryDiff !== 0) {
      parts.push(`受け流し ${parryDiff > 0 ? '+' : ''}${parryDiff}`);
    }
    return {
      text: parts.length > 0 ? parts.join(' / ') : 'ゲージ効率 変化なし',
      tone: parryDiff > 0 || multDiff > 0 ? 'up' : 'down',
    };
  }

  const atkDiff = previewStats.attackMult - currentStats.attackMult;
  if (Math.abs(atkDiff) > 0.001) {
    const pct = Math.round(atkDiff * 100);
    return {
      text: `攻撃 ×${currentStats.attackMult.toFixed(2)} → ×${previewStats.attackMult.toFixed(2)} (${pct > 0 ? '+' : ''}${pct}%)`,
      tone: atkDiff > 0 ? 'up' : 'down',
    };
  }
  return { text: `攻撃 ×${currentStats.attackMult.toFixed(2)}（変化なし）`, tone: 'neutral' };
}

function getUnequipLore(slot: EquipmentSlot): string {
  if (slot === 'weapon') return '手持ちの武器を収め、錆びた短剣だけを残す。';
  if (slot === 'accessory') return '飾りをすべて外し、身軽な素のままの姿に戻る。';
  if (slot === 'head') return '頭部の装備を外し、素顔のまま戦場に立つ。';
  if (slot === 'body') return '上着や鎧を脱ぎ、身軽な素体に戻る。';
  return '脚の装備を外し、素足で大地を踏みしめる。';
}

export function EquipmentScreen({
  isOpen,
  equipment,
  onEquip,
  onClose,
}: EquipmentScreenProps) {
  const [activeSlot, setActiveSlot] = useState<EquipmentSlot>('head');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pose, setPose] = useState<PreviewPose>('IDLE');

  const { equipped, ownedIds, upgradeLevels, stats: currentStats } = equipment;

  // Grid tiles for active slot: index 0 is ALWAYS null ("外す"), followed by owned items
  const gridItems = useMemo<Array<string | null>>(() => {
    const ownedInSlot = EQUIPMENT_LIST.filter(
      (def) => def.slot === activeSlot && ownedIds.includes(def.id)
    ).map((def) => def.id);
    return [null, ...ownedInSlot];
  }, [activeSlot, ownedIds]);

  const totalCells = useMemo(() => {
    return Math.max(MIN_GRID_CELLS, Math.ceil(gridItems.length / GRID_COLS) * GRID_COLS);
  }, [gridItems.length]);

  // Snap selected index to currently equipped item whenever slot changes or screen opens
  useEffect(() => {
    if (!isOpen) return;
    const eqId = equipped[activeSlot];
    const idx = gridItems.indexOf(eqId);
    setSelectedIndex(idx >= 0 ? idx : 0);
    setHoveredIndex(null);
  }, [isOpen, activeSlot, gridItems, equipped]);

  const activeIndex = hoveredIndex !== null && hoveredIndex < gridItems.length ? hoveredIndex : selectedIndex;
  const activeItemId = gridItems[activeIndex] ?? null;
  const activeDef = activeItemId ? EQUIPMENT_MAP[activeItemId] : null;
  const isCurrentEquipped = activeItemId === equipped[activeSlot];

  const previewEquipped = useMemo<Record<EquipmentSlot, string | null>>(() => {
    return {
      ...equipped,
      [activeSlot]: activeItemId,
    };
  }, [equipped, activeSlot, activeItemId]);

  const previewStats = useMemo<PlayerComputedStats>(() => {
    return computePlayerStats(previewEquipped, upgradeLevels);
  }, [previewEquipped, upgradeLevels]);

  const diffInfo = useMemo(
    () => getDiffLabel(activeSlot, currentStats, previewStats, isCurrentEquipped),
    [activeSlot, currentStats, previewStats, isCurrentEquipped]
  );

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const switchTabByDelta = (delta: number) => {
      const curIdx = TAB_ORDER.findIndex((t) => t.slot === activeSlot);
      const nextIdx = (curIdx + delta + TAB_ORDER.length) % TAB_ORDER.length;
      setActiveSlot(TAB_ORDER[nextIdx].slot);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'q' || e.key === 'Q' || e.key === '[') {
        e.preventDefault();
        e.stopPropagation();
        switchTabByDelta(-1);
        return;
      }
      if (e.key === 'e' || e.key === 'E' || e.key === ']') {
        e.preventDefault();
        e.stopPropagation();
        switchTabByDelta(1);
        return;
      }

      const maxIdx = gridItems.length - 1;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        setHoveredIndex(null);
        setSelectedIndex((prev) => Math.min(maxIdx, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        setHoveredIndex(null);
        setSelectedIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setHoveredIndex(null);
        setSelectedIndex((prev) => (prev + GRID_COLS <= maxIdx ? prev + GRID_COLS : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setHoveredIndex(null);
        setSelectedIndex((prev) => (prev - GRID_COLS >= 0 ? prev - GRID_COLS : prev));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        const targetId = gridItems[selectedIndex] ?? null;
        if (targetId !== equipped[activeSlot]) {
          onEquip(activeSlot, targetId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, activeSlot, gridItems, selectedIndex, equipped, onEquip, onClose]);

  if (!isOpen) return null;

  const hpChanged = previewStats.maxHp !== currentStats.maxHp;
  const gaugeChanged =
    Math.abs(previewStats.gaugeGainMult - currentStats.gaugeGainMult) > 0.001 ||
    previewStats.parryGaugeBonus !== currentStats.parryGaugeBonus ||
    previewStats.chargeHitGaugeBonus !== currentStats.chargeHitGaugeBonus;
  const atkChanged = Math.abs(previewStats.attackMult - currentStats.attackMult) > 0.001;
  const setChanged = previewStats.activeSetId !== currentStats.activeSetId;

  const actionButtonLabel =
    activeItemId === null
      ? isCurrentEquipped
        ? '未装備'
        : '外す'
      : isCurrentEquipped
        ? '装備中'
        : '装備する';

  const activeSetMeta = activeDef?.setId ? EQUIPMENT_SET_MAP[activeDef.setId] : null;
  const isVolcanos = activeDef?.id.startsWith('volc_');

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col select-none text-[#f2ede0]"
      style={{
        background:
          'radial-gradient(circle at 72% 30%, rgba(36, 52, 86, 0.45), rgba(11, 15, 26, 0) 56%), linear-gradient(180deg, #0b0f1a 0%, #101729 55%, #0a0e19 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="装備"
    >
      {/* Minimal Header */}
      <header className="flex items-center justify-between px-8 pt-5 pb-3 shrink-0">
        <div className="flex items-baseline gap-4">
          <h1 className="text-xl font-bold tracking-[0.14em] text-[#f2ede0]">装備</h1>
          <span className="text-xs text-[#8b97ae] whitespace-nowrap">
            Q / E 部位切替 · 矢印で選択 · Enter 着脱
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs tracking-wide text-[#c8d0df] hover:text-[#f5d88a] border border-[#2d3b59] hover:border-[#dbb054]/70 bg-[#12192b]/80 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>閉じる</span>
          <span className="text-[10px] text-[#7c889f] font-mono-tech ml-0.5">Esc</span>
        </button>
      </header>

      {/* Main Sketch-Faithful 2-Column Body */}
      <div className="flex-1 min-h-0 px-8 pb-6 grid grid-cols-[minmax(0,1.22fr)_minmax(0,0.88fr)] gap-7 items-stretch">
        {/* LEFT COLUMN: Connected Folder Tabs + 4-Col Icon Grid + Description Panel */}
        <section className="flex flex-col min-h-0">
          {/* Folder Tabs: 武器 | アクセ | あし | 胴 | 頭 */}
          <nav
            aria-label="装備部位"
            className="flex items-end gap-1.5 pl-0.5 shrink-0"
          >
            {TAB_ORDER.map((tab) => {
              const isActive = tab.slot === activeSlot;
              return (
                <button
                  key={tab.slot}
                  type="button"
                  onClick={() => setActiveSlot(tab.slot)}
                  aria-selected={isActive}
                  role="tab"
                  className={`relative px-5 text-sm font-semibold tracking-wider whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'z-10 -mb-px pt-3 pb-2.5 bg-[#141d31] text-[#f5d88a] border-t-2 border-l border-r border-t-[#dbb054] border-l-[#dbb054]/70 border-r-[#dbb054]/70'
                      : 'pt-2 pb-2 bg-[#0d1424] text-[#8b97ae] hover:text-[#e6dfc8] border-t border-l border-r border-[#25314b] hover:border-[#dbb054]/40'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Main Inventory Panel merged with active folder tab */}
          <div className="relative flex-1 min-h-0 flex flex-col border border-[#dbb054]/65 bg-[#141d31] p-5">
            <div className="flex items-center justify-between mb-3.5 shrink-0">
              <span className="text-xs tracking-[0.12em] text-[#b4bfd2]">
                {SLOT_LABELS[activeSlot]}の所持品
              </span>
              <span className="text-xs font-mono-tech tabular-nums text-[#8b97ae]">
                {gridItems.length - 1} 点所持
              </span>
            </div>

            {/* 4-column Icon Tile Grid */}
            <div
              className="grid grid-cols-4 gap-3 content-start overflow-y-auto pr-1 flex-1 min-h-0"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {Array.from({ length: totalCells }).map((_, idx) => {
                const isOccupied = idx < gridItems.length;
                if (!isOccupied) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      aria-hidden="true"
                      className="aspect-square bg-[#0c1322]/75 border border-[#222e47]/70"
                    />
                  );
                }

                const itemId = gridItems[idx];
                const isUnequip = itemId === null;
                const def = itemId ? EQUIPMENT_MAP[itemId] : null;
                const isSelected = idx === selectedIndex;
                const isHovered = idx === hoveredIndex;
                const isEquippedHere = itemId !== null && itemId === equipped[activeSlot];
                const isBareEquipped = isUnequip && equipped[activeSlot] === null;
                const itemIsVolc = Boolean(itemId?.startsWith('volc_'));

                return (
                  <button
                    key={itemId ?? '__unequip__'}
                    type="button"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onClick={() => setSelectedIndex(idx)}
                    onDoubleClick={() => {
                      setSelectedIndex(idx);
                      if (itemId !== equipped[activeSlot]) {
                        onEquip(activeSlot, itemId);
                      }
                    }}
                    aria-label={isUnequip ? '外す' : def?.name}
                    aria-pressed={isSelected}
                    className={`relative aspect-square flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#f5d88a] ${
                      isSelected
                        ? 'p-[3px] bg-[#0b0f1a] border-2 border-[#f5d88a]'
                        : isHovered
                          ? 'bg-[#1b2742] border border-[#dbb054]/75'
                          : 'bg-[#0f1729] border border-[#2b3957] hover:border-[#dbb054]/55'
                    }`}
                  >
                    {/* Inner frame when selected creates the sketch's unmistakable double border (二重枠) */}
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center relative ${
                        isSelected ? 'bg-[#1b2742] border border-[#dbb054]' : ''
                      }`}
                    >
                      <EquipmentIcon
                        itemId={itemId}
                        size={46}
                        alt={isUnequip ? '外す' : def?.name}
                      />

                      {isUnequip && (
                        <span className="mt-1 text-[11px] tracking-wider text-[#aeb8cc] leading-none">
                          外す
                        </span>
                      )}

                      {!isUnequip && itemIsVolc && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1.5 left-1.5 w-1.5 h-1.5 bg-[#5db8f0]"
                        />
                      )}

                      {(isEquippedHere || isBareEquipped) && (
                        <span className="absolute top-1 right-1.5 text-[10px] font-mono-tech font-bold leading-none text-[#f5d88a]">
                          E
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom-Left Panel: Selected Item Lore + Inner Effect/Diff/Action Box */}
          <div className="mt-4 border border-[#dbb054]/55 bg-[#141d31] p-4 min-h-[156px] shrink-0 flex flex-col justify-between">
            {/* Header line: icon + item name */}
            <div className="flex items-start gap-3.5">
              <div
                className={`w-12 h-12 shrink-0 flex items-center justify-center border bg-[#0e1526] ${
                  isVolcanos ? 'border-[#5db8f0]/60' : 'border-[#dbb054]/45'
                }`}
              >
                <EquipmentIcon
                  itemId={activeItemId}
                  size={36}
                  alt={activeDef ? activeDef.name : '外す'}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h2
                    className={`text-lg font-bold tracking-wide leading-tight ${
                      isVolcanos ? 'text-[#c9ecff]' : 'text-[#f2ede0]'
                    }`}
                  >
                    {activeDef ? activeDef.name : '外す（未装備）'}
                  </h2>
                  <span className="text-xs text-[#8b97ae]">
                    {SLOT_LABELS[activeSlot]}
                    {activeSetMeta ? ` · ${activeSetMeta.name}` : ''}
                  </span>
                </div>

                {/* World-lore flavor description (no raw numbers) */}
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#cfd6e4] max-w-[46ch]">
                  {activeDef ? activeDef.description : getUnequipLore(activeSlot)}
                </p>
              </div>
            </div>

            {/* Inner bottom-right box: Effect + Diff + Equip/Unequip Button */}
            <div className="mt-3 flex justify-end">
              <div className="w-full sm:w-auto sm:min-w-[330px] border border-[#2f3f60] bg-[#0e1526] px-3.5 py-2.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#f2ede0] tabular-nums whitespace-nowrap">
                    {getEffectSummary(activeSlot, activeItemId)}
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] font-mono-tech tabular-nums whitespace-nowrap ${
                      diffInfo.tone === 'up'
                        ? 'text-[#7fdca0]'
                        : diffInfo.tone === 'down'
                          ? 'text-[#ee8a92]'
                          : 'text-[#8b97ae]'
                    }`}
                  >
                    {diffInfo.text}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isCurrentEquipped}
                  onClick={() => onEquip(activeSlot, activeItemId)}
                  className={`px-4 py-1.5 text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    isCurrentEquipped
                      ? 'border border-[#2b3752] bg-[#141d31] text-[#6d7a94] cursor-default'
                      : 'border border-[#dbb054] bg-[#2a2315] text-[#f5d88a] hover:bg-[#dbb054] hover:text-[#111520] cursor-pointer'
                  }`}
                >
                  {actionButtonLabel}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Character Preview ("見た目") + Status Box ("ステータス") */}
        <aside className="flex flex-col min-h-0 justify-between">
          {/* Top-right: Open Character Stage */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center pt-1 pb-4">
            <h2 className="text-sm font-semibold tracking-[0.2em] text-[#d6dce8] mb-2">
              見た目
            </h2>

            <div className="w-full max-w-[440px] aspect-[84/60]">
              <CharacterStageCanvas
                equipped={previewEquipped}
                stats={previewStats}
                pose={pose}
              />
            </div>

            {/* Quiet Pose Underline Tabs */}
            <div className="mt-2 flex items-center gap-6" role="tablist" aria-label="プレビューポーズ">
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
                    className={`pb-1 text-xs tracking-wider transition-colors duration-150 cursor-pointer border-b-2 whitespace-nowrap ${
                      active
                        ? 'text-[#f5d88a] border-[#dbb054]'
                        : 'text-[#8b97ae] border-transparent hover:text-[#e6dfc8]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom-right: Status Panel (including Set Bonus) */}
          <div className="border border-[#dbb054]/55 bg-[#141d31] p-5 shrink-0">
            <div className="flex items-baseline justify-between mb-3 pb-2 border-b border-[#283550]">
              <h2 className="text-sm font-semibold tracking-[0.16em] text-[#f2ede0]">
                ステータス
              </h2>
              <span className="text-[11px] text-[#8b97ae]">一式ボーナス込み</span>
            </div>

            <dl className="divide-y divide-[#232f48] text-sm">
              {/* Max HP */}
              <div className="flex items-baseline justify-between py-2.5">
                <dt className="text-xs text-[#9aa6bc]">最大HP</dt>
                <dd className="font-mono-tech tabular-nums">
                  {hpChanged ? (
                    <span className="flex items-baseline gap-2">
                      <span className="text-[#7c889f]">{currentStats.maxHp}</span>
                      <span className="text-[#7c889f]">→</span>
                      <span
                        className={
                          previewStats.maxHp > currentStats.maxHp
                            ? 'text-[#7fdca0] font-semibold'
                            : 'text-[#ee8a92] font-semibold'
                        }
                      >
                        {previewStats.maxHp}
                      </span>
                    </span>
                  ) : (
                    <span className="text-[#f2ede0] font-semibold">{currentStats.maxHp}</span>
                  )}
                </dd>
              </div>

              {/* Ultimate Gauge */}
              <div className="flex items-baseline justify-between py-2.5 gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">奥義ゲージ</dt>
                <dd className="font-mono-tech tabular-nums text-right">
                  {gaugeChanged ? (
                    <span className="flex items-baseline justify-end gap-2 flex-wrap">
                      <span className="text-[#7c889f]">×{currentStats.gaugeGainMult.toFixed(2)}</span>
                      <span className="text-[#7c889f]">→</span>
                      <span className="text-[#f5d88a] font-semibold">
                        ×{previewStats.gaugeGainMult.toFixed(2)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-[#f2ede0] font-semibold">
                      ×{currentStats.gaugeGainMult.toFixed(2)}
                    </span>
                  )}
                  {(previewStats.parryGaugeBonus > 0 || previewStats.chargeHitGaugeBonus > 0) && (
                    <span className="block text-[11px] text-[#7cc8f5] mt-0.5">
                      受け流し +{previewStats.parryGaugeBonus} / 溜め斬り +{previewStats.chargeHitGaugeBonus}
                    </span>
                  )}
                </dd>
              </div>

              {/* Weapon */}
              <div className="flex items-baseline justify-between py-2.5 gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">武器</dt>
                <dd className="text-right">
                  <span
                    className={`text-xs font-medium ${
                      atkChanged ? 'text-[#f5d88a]' : 'text-[#f2ede0]'
                    }`}
                  >
                    {previewStats.weaponName}
                  </span>
                  <span className="block text-[11px] text-[#8b97ae] mt-0.5">
                    威力 {previewStats.weaponPowerLabel} · {previewStats.weaponComboLabel}
                    {atkChanged && (
                      <span
                        className={`ml-2 font-mono-tech tabular-nums ${
                          previewStats.attackMult > currentStats.attackMult
                            ? 'text-[#7fdca0]'
                            : 'text-[#ee8a92]'
                        }`}
                      >
                        ×{previewStats.attackMult.toFixed(2)}
                      </span>
                    )}
                  </span>
                </dd>
              </div>

              {/* Armor Set Bonus */}
              <div className="flex items-baseline justify-between pt-2.5 gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">一式効果</dt>
                <dd className="text-right">
                  {previewStats.activeSetName ? (
                    <span
                      className={`text-xs font-semibold ${
                        setChanged
                          ? 'text-[#7fdca0]'
                          : previewStats.activeSetId === 'volcanos'
                            ? 'text-[#7cc8f5]'
                            : 'text-[#f5d88a]'
                      }`}
                    >
                      {previewStats.activeSetName}
                      <span className="block text-[11px] font-normal text-[#cfd6e4] mt-0.5">
                        {previewStats.activeSetBonusLabel}
                      </span>
                    </span>
                  ) : (
                    <span className={`text-xs ${setChanged ? 'text-[#ee8a92]' : 'text-[#707d96]'}`}>
                      {setChanged ? '発動解除' : 'なし'}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
