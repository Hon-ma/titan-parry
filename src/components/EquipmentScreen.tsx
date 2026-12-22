import { ArrowLeft, Hammer } from 'lucide-react';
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
  onReturnToForge?: () => void;
  onClose: () => void;
}

// Left-to-right folder tab order matching the sketch, with unified exact slot labels (no abbreviations)
const TAB_ORDER: Array<{ slot: EquipmentSlot; label: string }> = [
  { slot: 'weapon', label: '武器' },
  { slot: 'accessory', label: 'アクセサリー' },
  { slot: 'legs', label: '脚' },
  { slot: 'body', label: '胴' },
  { slot: 'head', label: '頭' },
];

const GRID_COLS = 5;
const MIN_GRID_CELLS = 15; // 5 x 3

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

      const glow = ctx.createRadialGradient(footX, footY - 14, 3, footX, footY - 14, 34);
      glow.addColorStop(0, 'rgba(219, 176, 84, 0.14)');
      glow.addColorStop(0.6, 'rgba(38, 56, 92, 0.12)');
      glow.addColorStop(1, 'rgba(11, 15, 26, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Clean horizontal ground line
      ctx.fillStyle = 'rgba(219, 176, 84, 0.55)';
      ctx.fillRect(8, footY, STAGE_W - 16, 1);
      ctx.fillStyle = 'rgba(32, 46, 74, 0.7)';
      ctx.fillRect(12, footY + 1, STAGE_W - 24, 1);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(footX - 8, footY - 1, 16, 1);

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

function getEffectLines(slot: EquipmentSlot, itemId: string | null): string[] {
  if (itemId === null) {
    if (slot === 'accessory') return ['なし'];
    if (slot === 'weapon') return ['攻撃力 ×0.90（低め）', '三段切り · 間隔 ふつう'];
    return ['最大HP +0'];
  }
  const def = EQUIPMENT_MAP[itemId];
  if (!def) return ['なし'];

  const lines: string[] = [];
  if (def.hpBonus) {
    lines.push(`最大HP +${def.hpBonus}`);
  }
  if (def.gaugeGainBonus) {
    lines.push(`奥義ゲージ倍率 +${def.gaugeGainBonus.toFixed(2)}`);
  }
  if (def.parryGaugeBonus || def.chargeHitGaugeBonus) {
    lines.push(
      `受け流し +${def.parryGaugeBonus ?? 0} / 溜め斬り +${def.chargeHitGaugeBonus ?? 0}`
    );
  }
  if (def.slot === 'weapon') {
    lines.push(`攻撃力 ×${(def.attackMult ?? 1).toFixed(2)}（${def.powerLabel ?? 'ふつう'}）`);
    lines.push(`${def.comboLabel ?? '三段切り'} · 間隔 ${def.intervalLabel ?? 'ふつう'}`);
  }
  if (def.setId) {
    const setDef = EQUIPMENT_SET_MAP[def.setId];
    if (setDef) {
      lines.push(`一式：${setDef.name}`);
    }
  }
  return lines.length > 0 ? lines : ['なし'];
}

function getDiffLabel(
  slot: EquipmentSlot,
  currentStats: PlayerComputedStats,
  previewStats: PlayerComputedStats,
  isSameAsEquipped: boolean
): { text: string; tone: 'neutral' | 'up' | 'down' } | null {
  if (isSameAsEquipped) return null;

  if (slot === 'head' || slot === 'body' || slot === 'legs') {
    const parts: string[] = [];
    const hpDiff = previewStats.maxHp - currentStats.maxHp;
    const gaugeDiff = previewStats.gaugeGainMult - currentStats.gaugeGainMult;
    const setChanged = previewStats.activeSetId !== currentStats.activeSetId;

    if (hpDiff !== 0) {
      parts.push(`HP ${currentStats.maxHp} → ${previewStats.maxHp}`);
    }
    if (Math.abs(gaugeDiff) > 0.001) {
      parts.push(
        `ゲージ ×${currentStats.gaugeGainMult.toFixed(2)} → ×${previewStats.gaugeGainMult.toFixed(2)}`
      );
    }
    if (setChanged) {
      parts.push(previewStats.activeSetName ? `${previewStats.activeSetName} 発動` : '一式 解除');
    }
    const isUp = hpDiff > 0 || gaugeDiff > 0 || (setChanged && Boolean(previewStats.activeSetId));
    return {
      text: parts.length > 0 ? parts.join(' · ') : '変化なし',
      tone: parts.length === 0 ? 'neutral' : isUp ? 'up' : 'down',
    };
  }

  if (slot === 'accessory') {
    const parts: string[] = [];
    const hpDiff = previewStats.maxHp - currentStats.maxHp;
    const gaugeDiff = previewStats.gaugeGainMult - currentStats.gaugeGainMult;
    const parryDiff = previewStats.parryGaugeBonus - currentStats.parryGaugeBonus;

    if (hpDiff !== 0) {
      parts.push(`HP ${currentStats.maxHp} → ${previewStats.maxHp}`);
    }
    if (Math.abs(gaugeDiff) > 0.001) {
      parts.push(
        `ゲージ ×${currentStats.gaugeGainMult.toFixed(2)} → ×${previewStats.gaugeGainMult.toFixed(2)}`
      );
    }
    if (parryDiff !== 0) {
      parts.push(`受け流し ${parryDiff > 0 ? '+' : ''}${parryDiff}`);
    }
    return {
      text: parts.length > 0 ? parts.join(' · ') : '変化なし',
      tone: parts.length === 0 ? 'neutral' : hpDiff > 0 || gaugeDiff > 0 ? 'up' : 'down',
    };
  }

  const atkDiff = previewStats.attackMult - currentStats.attackMult;
  if (Math.abs(atkDiff) > 0.001) {
    return {
      text: `攻撃力 ×${currentStats.attackMult.toFixed(2)} → ×${previewStats.attackMult.toFixed(2)}`,
      tone: atkDiff > 0 ? 'up' : 'down',
    };
  }
  return { text: '変化なし', tone: 'neutral' };
}

function getUnequipLore(slot: EquipmentSlot): string {
  if (slot === 'weapon') return '武器を収め、錆びた短剣だけで戦う。';
  if (slot === 'accessory') return '飾りを外し、素のままの姿に戻る。';
  if (slot === 'head') return '頭部の装備を外し、素顔のまま戦場に立つ。';
  if (slot === 'body') return '上着や鎧を脱ぎ、身軽な姿に戻る。';
  return '脚の装備を外し、素足で大地を踏みしめる。';
}

export function EquipmentScreen({
  isOpen,
  equipment,
  onEquip,
  onReturnToForge,
  onClose,
}: EquipmentScreenProps) {
  const [activeSlot, setActiveSlot] = useState<EquipmentSlot>('head');
  const [cursorIndex, setCursorIndex] = useState<number>(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pose, setPose] = useState<PreviewPose>('IDLE');

  const { equipped, ownedIds, upgradeLevels, stats: currentStats } = equipment;

  // Grid tiles: index 0 is ALWAYS null ("外す"), followed by owned items
  const gridItems = useMemo<Array<string | null>>(() => {
    const ownedInSlot = EQUIPMENT_LIST.filter(
      (def) => def.slot === activeSlot && ownedIds.includes(def.id)
    ).map((def) => def.id);
    return [null, ...ownedInSlot];
  }, [activeSlot, ownedIds]);

  const totalCells = useMemo(() => {
    return Math.max(MIN_GRID_CELLS, Math.ceil(gridItems.length / GRID_COLS) * GRID_COLS);
  }, [gridItems.length]);

  const hasOverflow = gridItems.length > MIN_GRID_CELLS;

  useEffect(() => {
    if (!isOpen) return;
    const eqId = equipped[activeSlot];
    const idx = gridItems.indexOf(eqId);
    setCursorIndex(idx >= 0 ? idx : 0);
    setHoveredIndex(null);
  }, [isOpen, activeSlot, gridItems, equipped]);

  const activeIndex = hoveredIndex !== null && hoveredIndex < gridItems.length ? hoveredIndex : cursorIndex;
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
        setCursorIndex((prev) => Math.min(maxIdx, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        setHoveredIndex(null);
        setCursorIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setHoveredIndex(null);
        setCursorIndex((prev) => (prev + GRID_COLS <= maxIdx ? prev + GRID_COLS : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setHoveredIndex(null);
        setCursorIndex((prev) => (prev - GRID_COLS >= 0 ? prev - GRID_COLS : prev));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        const targetId = gridItems[cursorIndex] ?? null;
        if (targetId !== equipped[activeSlot]) {
          onEquip(activeSlot, targetId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, activeSlot, gridItems, cursorIndex, equipped, onEquip, onClose]);

  if (!isOpen) return null;

  const hpChanged = previewStats.maxHp !== currentStats.maxHp;
  const gaugeChanged = Math.abs(previewStats.gaugeGainMult - currentStats.gaugeGainMult) > 0.001;
  const specialGaugeChanged =
    previewStats.parryGaugeBonus !== currentStats.parryGaugeBonus ||
    previewStats.chargeHitGaugeBonus !== currentStats.chargeHitGaugeBonus;
  const atkChanged = Math.abs(previewStats.attackMult - currentStats.attackMult) > 0.001;
  const postureChanged = Math.abs(previewStats.postureParryMult - currentStats.postureParryMult) > 0.001;
  const setChanged = previewStats.activeSetId !== currentStats.activeSetId;

  const previewEquipHpBonus = previewStats.maxHp - previewStats.baseHp;
  const isVolcanos = activeDef?.id.startsWith('volc_');
  const effectLines = getEffectLines(activeSlot, activeItemId);

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col select-none text-[#f2ede0]"
      style={{
        background:
          'radial-gradient(circle at 72% 28%, rgba(36, 52, 86, 0.45), rgba(11, 15, 26, 0) 56%), linear-gradient(180deg, #0b0f1a 0%, #101729 55%, #0a0e19 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="装備"
    >
      {/* Clean Minimal Header */}
      <header className="flex items-center justify-between px-7 pt-4 pb-2.5 shrink-0">
        <h1 className="text-xl font-bold tracking-[0.14em] text-[#f2ede0]">装備</h1>

        <div className="flex items-center gap-2.5 shrink-0">
          {onReturnToForge && (
            <button
              type="button"
              onClick={onReturnToForge}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium tracking-wide text-[#f5d88a] hover:text-[#111520] border border-[#dbb054]/70 hover:bg-[#dbb054] bg-[#2a2315]/70 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>鍛冶場へ</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs tracking-wide text-[#c8d0df] hover:text-[#f5d88a] border border-[#2d3b59] hover:border-[#dbb054]/70 bg-[#12192b]/80 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>閉じる</span>
            <span className="text-[10px] text-[#7c889f] font-mono-tech ml-0.5">Esc</span>
          </button>
        </div>
      </header>

      {/* Main 2-Column Body */}
      <div className="flex-1 min-h-0 px-7 pb-5 grid grid-cols-[minmax(0,1.22fr)_minmax(0,0.88fr)] gap-6 items-stretch">
        {/* LEFT COLUMN: Connected Folder Tabs + 5-Col Icon Grid + Detail/Effect Panel */}
        <section className="flex flex-col min-h-0">
          {/* Folder Tabs: 武器 | アクセサリー | 脚 | 胴 | 頭 */}
          <nav aria-label="装備部位" className="flex items-end gap-1.5 pl-0.5 shrink-0">
            {TAB_ORDER.map((tab) => {
              const isActive = tab.slot === activeSlot;
              return (
                <button
                  key={tab.slot}
                  type="button"
                  onClick={() => setActiveSlot(tab.slot)}
                  aria-selected={isActive}
                  role="tab"
                  className={`relative px-4 text-sm font-semibold tracking-wider whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'z-10 -mb-px pt-2.5 pb-2 bg-[#141d31] text-[#f5d88a] border-t-2 border-l border-r border-t-[#dbb054] border-l-[#dbb054]/70 border-r-[#dbb054]/70'
                      : 'pt-2 pb-1.5 bg-[#0d1424] text-[#8b97ae] hover:text-[#e6dfc8] border-t border-l border-r border-[#25314b] hover:border-[#dbb054]/40'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Inventory Grid Panel merged with active tab */}
          <div className="relative flex-1 min-h-0 flex flex-col border border-[#dbb054]/65 bg-[#141d31] p-4">
            <div className="flex items-center justify-between mb-2.5 shrink-0">
              <span className="text-xs font-medium tracking-[0.12em] text-[#b4bfd2]">
                {SLOT_LABELS[activeSlot]}
              </span>
              <span className="text-xs font-mono-tech tabular-nums text-[#8b97ae]">
                {gridItems.length - 1} 点所持
              </span>
            </div>

            {/* 5-column Icon Tile Grid (3 balanced rows fit crisply with zero scrollbar) */}
            <div
              className={`grid grid-cols-5 auto-rows-fr gap-2.5 flex-1 min-h-0 ${
                hasOverflow ? 'overflow-y-auto pr-1' : 'overflow-hidden'
              }`}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {Array.from({ length: totalCells }).map((_, idx) => {
                const isOccupied = idx < gridItems.length;
                if (!isOccupied) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      aria-hidden="true"
                      className="bg-[#0c1322]/75 border border-[#222e47]/70"
                    />
                  );
                }

                const itemId = gridItems[idx];
                const isUnequip = itemId === null;
                const def = itemId ? EQUIPMENT_MAP[itemId] : null;
                const isEquippedHere = itemId !== null && itemId === equipped[activeSlot];
                const isBareEquipped = isUnequip && equipped[activeSlot] === null;
                const isSelected = idx === cursorIndex;
                const isHovered = idx === hoveredIndex;
                const itemIsVolc = Boolean(itemId?.startsWith('volc_'));

                return (
                  <button
                    key={itemId ?? '__unequip__'}
                    type="button"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onClick={() => {
                      setCursorIndex(idx);
                      if (itemId !== equipped[activeSlot]) {
                        onEquip(activeSlot, itemId);
                      }
                    }}
                    aria-label={isUnequip ? '外す' : def?.name}
                    aria-pressed={isEquippedHere || isBareEquipped}
                    className={`relative flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#f5d88a] ${
                      isSelected
                        ? 'p-[3px] bg-[#0b0f1a] border-2 border-[#f5d88a]'
                        : isHovered
                          ? 'bg-[#1b2742] border border-[#dbb054]/80'
                          : 'bg-[#0f1729] border border-[#2b3957] hover:border-[#dbb054]/60'
                    }`}
                  >
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center relative ${
                        isSelected ? 'bg-[#1b2742] border border-[#dbb054]' : ''
                      }`}
                    >
                      <EquipmentIcon
                        itemId={itemId}
                        size={64}
                        alt={isUnequip ? '外す' : def?.name}
                      />

                      {isUnequip && (
                        <span className="mt-1 text-xs tracking-wider text-[#aeb8cc] leading-none">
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
                        <span className="absolute top-1.5 right-2 text-[11px] font-mono-tech font-bold leading-none text-[#f5d88a]">
                          E
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom-Left Panel: Fixed height so box NEVER jumps across items */}
          <div className="mt-3.5 h-[176px] shrink-0 border border-[#dbb054]/55 bg-[#141d31] px-5 py-4 grid grid-cols-[minmax(0,1.18fr)_minmax(0,0.92fr)] gap-5 items-stretch overflow-hidden">
            {/* Left: Name + World-Lore Description (top-aligned for zero vertical wobble) */}
            <div className="flex flex-col justify-start min-w-0 overflow-hidden pt-1">
              <div className="flex items-center gap-3 shrink-0">
                <div
                  className={`w-12 h-12 shrink-0 flex items-center justify-center border bg-[#0e1526] ${
                    isVolcanos ? 'border-[#5db8f0]/60' : 'border-[#dbb054]/45'
                  }`}
                >
                  <EquipmentIcon
                    itemId={activeItemId}
                    size={38}
                    alt={activeDef ? activeDef.name : '外す'}
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    className={`text-2xl font-bold tracking-wide leading-tight truncate ${
                      isVolcanos ? 'text-[#c9ecff]' : 'text-[#f2ede0]'
                    }`}
                  >
                    {activeDef ? activeDef.name : '外す'}
                  </h2>
                  <span className="text-xs text-[#8b97ae] tracking-wider">
                    {SLOT_LABELS[activeSlot]}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-[15px] leading-[1.6] text-[#d7ddea] overflow-hidden">
                {activeDef ? activeDef.description : getUnequipLore(activeSlot)}
              </p>
            </div>

            {/* Right: Fixed-size Effect Box (no button, zero height jitter) */}
            <div className="h-full border border-[#2f3f60] bg-[#0e1526] px-4 py-3 flex flex-col justify-between overflow-hidden">
              <div>
                <span className="block text-xs tracking-[0.16em] text-[#8b97ae] mb-1.5">効果</span>
                <div className="space-y-1">
                  {effectLines.map((line, i) => (
                    <div
                      key={i}
                      className="text-[14px] font-medium text-[#f2ede0] leading-snug tabular-nums"
                    >
                      {line}
                    </div>
                  ))}
                </div>
              </div>

              {/* Reserved fixed single-line slot for hover comparison diff */}
              <div className="h-[26px] pt-1.5 border-t border-[#202c44] flex items-center shrink-0">
                {diffInfo ? (
                  <span
                    className={`text-xs font-mono-tech tabular-nums truncate ${
                      diffInfo.tone === 'up'
                        ? 'text-[#7fdca0]'
                        : diffInfo.tone === 'down'
                          ? 'text-[#ee8a92]'
                          : 'text-[#8b97ae]'
                    }`}
                  >
                    {diffInfo.text}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#606e87]">現在装備中</span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Character Stage + Clear Pose Controls + Separate Status & Set Bonus Panels */}
        <aside className="flex flex-col min-h-0 justify-end">
          {/* Top-right: Crisp 3x integer-scaled character preview + clear button bar */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center pb-3">
            <div className="w-[252px] h-[180px] shrink-0">
              <CharacterStageCanvas
                equipped={previewEquipped}
                stats={previewStats}
                pose={pose}
              />
            </div>

            <div
              className="mt-2.5 flex items-center gap-2 shrink-0"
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
                    className={`px-3.5 py-1.5 text-xs font-medium tracking-wider transition-colors duration-150 cursor-pointer border whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#282215] border-[#dbb054] text-[#f5d88a]'
                        : 'bg-[#0f1729] border-[#2b3957] text-[#aeb8cc] hover:text-[#f2ede0] hover:border-[#dbb054]/55'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fixed-height Status Panel (separated from Set Bonus) */}
          <div className="h-[272px] shrink-0 border border-[#dbb054]/55 bg-[#141d31] px-5 py-4 flex flex-col overflow-hidden">
            <h2 className="text-sm font-semibold tracking-[0.16em] text-[#f2ede0] pb-2 mb-1 border-b border-[#283550] shrink-0">
              ステータス
            </h2>

            <dl className="flex-1 divide-y divide-[#232f48] text-sm flex flex-col justify-between">
              {/* Max HP */}
              <div className="h-[38px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">最大HP</dt>
                <dd className="text-right font-mono-tech tabular-nums leading-tight">
                  {hpChanged ? (
                    <span className="flex items-baseline justify-end gap-1.5">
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
                  <span className="block text-[10px] text-[#7c889f]">
                    素体 {previewStats.baseHp} / 装備 +{previewEquipHpBonus}
                  </span>
                </dd>
              </div>

              {/* Attack Power */}
              <div className="h-[33px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">攻撃力</dt>
                <dd className="text-right tabular-nums whitespace-nowrap">
                  <span className="text-xs text-[#d7ddea] mr-2">
                    {previewStats.weaponPowerLabel}
                  </span>
                  {atkChanged ? (
                    <span className="font-mono-tech text-xs">
                      <span className="text-[#7c889f]">×{currentStats.attackMult.toFixed(2)}</span>
                      <span className="text-[#7c889f] mx-1">→</span>
                      <span
                        className={
                          previewStats.attackMult > currentStats.attackMult
                            ? 'text-[#7fdca0] font-semibold'
                            : 'text-[#ee8a92] font-semibold'
                        }
                      >
                        ×{previewStats.attackMult.toFixed(2)}
                      </span>
                    </span>
                  ) : (
                    <span className="font-mono-tech font-semibold text-[#f2ede0]">
                      ×{currentStats.attackMult.toFixed(2)}
                    </span>
                  )}
                </dd>
              </div>

              {/* Attack Style */}
              <div className="h-[33px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">攻撃仕様</dt>
                <dd className="text-right text-xs text-[#e6dfc8] whitespace-nowrap">
                  {previewStats.weaponComboLabel} · 間隔 {previewStats.weaponIntervalLabel}
                </dd>
              </div>

              {/* Ultimate Gauge Rate (bare = x1.00) */}
              <div className="h-[33px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">奥義ゲージ</dt>
                <dd className="text-right font-mono-tech tabular-nums whitespace-nowrap">
                  {gaugeChanged ? (
                    <span className="flex items-baseline justify-end gap-1.5">
                      <span className="text-[#7c889f]">
                        ×{currentStats.gaugeGainMult.toFixed(2)}
                      </span>
                      <span className="text-[#7c889f]">→</span>
                      <span
                        className={
                          previewStats.gaugeGainMult > currentStats.gaugeGainMult
                            ? 'text-[#7fdca0] font-semibold'
                            : 'text-[#ee8a92] font-semibold'
                        }
                      >
                        ×{previewStats.gaugeGainMult.toFixed(2)}
                      </span>
                    </span>
                  ) : (
                    <span
                      className={`font-semibold ${
                        previewStats.gaugeGainMult > BARE_GAUGE_GAIN_MULT + 0.001
                          ? 'text-[#f5d88a]'
                          : 'text-[#f2ede0]'
                      }`}
                    >
                      ×{previewStats.gaugeGainMult.toFixed(2)}
                    </span>
                  )}
                </dd>
              </div>

              {/* Special Flat Gauge Bonuses */}
              <div className="h-[33px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">特殊ゲージ</dt>
                <dd
                  className={`text-right text-xs font-mono-tech tabular-nums whitespace-nowrap ${
                    specialGaugeChanged
                      ? 'text-[#f5d88a] font-semibold'
                      : previewStats.parryGaugeBonus > 0 || previewStats.chargeHitGaugeBonus > 0
                        ? 'text-[#7cc8f5]'
                        : 'text-[#7c889f]'
                  }`}
                >
                  受け流し +{previewStats.parryGaugeBonus} / 溜め斬り +
                  {previewStats.chargeHitGaugeBonus}
                </dd>
              </div>

              {/* Posture Damage Multiplier */}
              <div className="h-[33px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">体幹削り</dt>
                <dd
                  className={`text-right text-xs font-mono-tech tabular-nums whitespace-nowrap ${
                    postureChanged
                      ? previewStats.postureParryMult > currentStats.postureParryMult
                        ? 'text-[#7fdca0] font-semibold'
                        : 'text-[#ee8a92] font-semibold'
                      : previewStats.postureParryMult > 1.001
                        ? 'text-[#7cc8f5] font-semibold'
                        : 'text-[#e6dfc8]'
                  }`}
                >
                  ×{previewStats.postureParryMult.toFixed(2)}
                  {previewStats.postureParryMult > 1.001 && (
                    <span className="ml-1.5 text-[11px]">
                      (+{Math.round((previewStats.postureParryMult - 1) * 100)}%)
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Separate Fixed-height Armor Set Bonus Box */}
          <div className="mt-3 h-[92px] shrink-0 border border-[#dbb054]/55 bg-[#141d31] px-5 py-3 flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-[0.16em] text-[#9aa6bc]">
                一式効果
              </h2>
              {previewStats.activeSetName && (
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
                </span>
              )}
            </div>

            <div className="flex-1 flex items-center overflow-hidden">
              {previewStats.activeSetBonusLabel ? (
                <p
                  className={`text-[13px] font-medium leading-snug ${
                    setChanged
                      ? 'text-[#7fdca0]'
                      : previewStats.activeSetId === 'volcanos'
                        ? 'text-[#d8f1ff]'
                        : 'text-[#f2ede0]'
                  }`}
                >
                  {previewStats.activeSetBonusLabel}
                </p>
              ) : (
                <p className={`text-sm ${setChanged ? 'text-[#ee8a92]' : 'text-[#707d96]'}`}>
                  {setChanged ? '発動解除' : 'なし'}
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
