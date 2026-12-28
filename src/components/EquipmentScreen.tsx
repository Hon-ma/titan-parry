import { ArrowLeft, Hammer } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BARE_GAUGE_GAIN_MULT,
  computePlayerStats,
  EQUIPMENT_LIST,
  EQUIPMENT_MAP,
  EQUIPMENT_SET_MAP,
  getEffectiveItemValues,
  getEquipmentEvolutionDef,
  SLOT_LABELS,
} from '../game/equipmentData';
import {
  drawAbyssCloakPreview,
  drawChibiSlime,
  drawFloatingAshuraRing,
  drawFloatingElderCore,
  drawFloatingRuneTablet,
  drawStaticScarfTail,
  drawTyrantTail,
  getPlayerSpriteSet,
  visualSelectionFromEquipped,
} from '../game/playerSprites';
import { EquipmentSlot, EquipmentSnapshot, PlayerComputedStats } from '../game/types';
import { EquipmentIcon } from './EquipmentIcon';

export type PreviewPose = 'IDLE' | 'RUN' | 'ATTACK' | 'PARRY';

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

const STAGE_W = 62;
const STAGE_H = 38;

export function CharacterStageCanvas({
  equipped,
  stats,
  pose,
  className,
}: {
  equipped: Record<EquipmentSlot, string | null>;
  stats: PlayerComputedStats;
  pose: PreviewPose;
  className?: string;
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
        stats.accessoryAccentColor,
        stats.evolvedIds
      )
    );

    let rafId = 0;
    const footX = 31;
    const footY = 34;

    const render = (now: number) => {
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      const glow = ctx.createRadialGradient(footX, footY - 11, 2, footX, footY - 11, 22);
      glow.addColorStop(0, 'rgba(219, 176, 84, 0.16)');
      glow.addColorStop(0.6, 'rgba(38, 56, 92, 0.14)');
      glow.addColorStop(1, 'rgba(11, 15, 26, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Clean horizontal ground line
      ctx.fillStyle = 'rgba(219, 176, 84, 0.6)';
      ctx.fillRect(4, footY, STAGE_W - 8, 1);
      ctx.fillStyle = 'rgba(32, 46, 74, 0.72)';
      ctx.fillRect(8, footY + 1, STAGE_W - 16, 1);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(footX - 8, footY - 1, 16, 1);

      const spritePose =
        pose === 'RUN' ? 'run1' : pose === 'ATTACK' ? 'attack' : pose === 'PARRY' ? 'parry' : 'idle';

      if (stats.accessoryVisualStyle === 'cloak') {
        drawStaticScarfTail(
          ctx,
          footX,
          footY,
          1,
          now,
          stats.equippedBodyId,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          pose === 'RUN',
          stats.equippedLegsId,
          spritePose
        );
      } else if (stats.accessoryVisualStyle === 'abyss_cloak') {
        drawAbyssCloakPreview(
          ctx,
          footX,
          footY,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'emblem') {
        drawFloatingRuneTablet(
          ctx,
          footX,
          footY,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'slime_pet') {
        drawChibiSlime(
          ctx,
          footX - 13,
          footY,
          1,
          now,
          pose === 'RUN',
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'tail') {
        drawTyrantTail(
          ctx,
          footX,
          footY,
          1,
          now,
          pose === 'RUN',
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          stats.equippedBodyId,
          stats.equippedLegsId,
          spritePose
        );
      } else if (stats.accessoryVisualStyle === 'elder_core') {
        drawFloatingElderCore(
          ctx,
          footX,
          footY,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'ashura_ring') {
        drawFloatingAshuraRing(
          ctx,
          footX,
          footY,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          stats.equippedBodyId,
          stats.equippedLegsId,
          spritePose
        );
      }

      let spr = sprites.idle;
      if (pose === 'RUN') {
        const runFrames = [sprites.run1, sprites.run2, sprites.run3, sprites.run4];
        spr = runFrames[Math.floor(now / 115) % 4];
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
      className={className ?? 'h-full max-w-full max-h-full w-auto aspect-[62/38] block pixel-canvas'}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

function getEffectLines(
  slot: EquipmentSlot,
  itemId: string | null,
  upgradeLevel = 0,
  evolved = false
): string[] {
  if (itemId === null) {
    if (slot === 'accessory') return ['なし'];
    if (slot === 'weapon') return ['攻撃力 ×0.90（低め）', '三段切り · 間隔 ふつう'];
    return ['最大HP +0'];
  }
  const def = EQUIPMENT_MAP[itemId];
  if (!def) return ['なし'];
  const eff = getEffectiveItemValues(def, upgradeLevel, evolved);

  const lines: string[] = [];
  if (eff.hpBonus) {
    lines.push(`最大HP +${eff.hpBonus}`);
  }
  if (eff.dashDistanceMult && Math.abs(eff.dashDistanceMult - 1) > 0.001) {
    lines.push(`回避距離 ×${eff.dashDistanceMult.toFixed(2)}`);
  }
  if (eff.moveSpeedMult && Math.abs(eff.moveSpeedMult - 1) > 0.001) {
    const pct = Math.round((eff.moveSpeedMult - 1) * 100);
    lines.push(`移動速度 ${pct >= 0 ? '+' : ''}${pct}%`);
  }
  if (eff.yellowDamageMult !== undefined && eff.yellowDamageMult < 0.999) {
    lines.push(`黄色攻撃被ダメ -${Math.round((1 - eff.yellowDamageMult) * 100)}%`);
  }
  if (eff.healBonus > 0) {
    lines.push(`聖杯瓶の回復量 +${eff.healBonus}`);
  }
  if (eff.flaskBonus) {
    lines.push(`持てる聖杯瓶 +${eff.flaskBonus}`);
  }
  if (def.freeWireStamina) {
    lines.push('ワイヤー移動のスタミナ消費 0');
  }
  if (eff.staminaRegenMult && eff.staminaRegenMult > 1.001) {
    lines.push(`スタミナ回復速度 +${Math.round((eff.staminaRegenMult - 1) * 100)}%`);
  }
  if (def.gaugeGainBonus) {
    lines.push(`奥義ゲージ +${def.gaugeGainBonus.toFixed(2)}`);
  }
  if (def.parryGaugeBonus || def.chargeHitGaugeBonus) {
    lines.push(
      `受け流し +${def.parryGaugeBonus ?? 0} / 溜め斬り +${def.chargeHitGaugeBonus ?? 0}`
    );
  }
  if (def.slot === 'weapon') {
    const evo = evolved ? getEquipmentEvolutionDef(def) : null;
    lines.push(`攻撃力 ×${(eff.attackMult ?? 1).toFixed(2)}（${evo?.powerLabel ?? def.powerLabel ?? 'ふつう'}）`);
    lines.push(`${evo?.comboLabel ?? def.comboLabel ?? '三段切り'} · 間隔 ${evo?.intervalLabel ?? def.intervalLabel ?? 'ふつう'}`);
    if (eff.weaponPostureMult && eff.weaponPostureMult > 1.001) {
      lines.push(`近接の体幹削り +${Math.round((eff.weaponPostureMult - 1) * 100)}%`);
    }
    if (def.rangedChargeMagic) {
      lines.push('溜め魔法弾（強化・攻撃バフ連動）');
    }
    if (def.damageTakenMult && Math.abs(def.damageTakenMult - 1) > 0.001) {
      const pct = Math.round((def.damageTakenMult - 1) * 100);
      lines.push(`被ダメージ ${pct >= 0 ? '+' : ''}${pct}%`);
    }
  }
  if (eff.extraEffectLabel) {
    lines.push(eff.extraEffectLabel);
  }
  return lines.length > 0 ? lines : ['なし'];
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

  const { equipped, ownedIds, upgradeLevels, evolvedIds, stats: currentStats } = equipment;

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

  const previewEquipped = useMemo<Record<EquipmentSlot, string | null>>(() => {
    return {
      ...equipped,
      [activeSlot]: activeItemId,
    };
  }, [equipped, activeSlot, activeItemId]);

  const previewStats = useMemo<PlayerComputedStats>(() => {
    return computePlayerStats(previewEquipped, upgradeLevels, evolvedIds);
  }, [previewEquipped, upgradeLevels, evolvedIds]);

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
  const dashChanged = Math.abs(previewStats.dashDistanceMult - currentStats.dashDistanceMult) > 0.001;
  const moveSpeedChanged = Math.abs(previewStats.moveSpeedMult - currentStats.moveSpeedMult) > 0.001;
  const atkChanged = Math.abs(previewStats.attackMult - currentStats.attackMult) > 0.001;
  const postureChanged =
    Math.abs(previewStats.postureParryMult - currentStats.postureParryMult) > 0.001 ||
    Math.abs(previewStats.weaponPostureMult - currentStats.weaponPostureMult) > 0.001;
  const yellowDefChanged =
    Math.abs(previewStats.yellowDamageMult - currentStats.yellowDamageMult) > 0.001;
  const takenDefChanged =
    Math.abs(previewStats.damageTakenMult - currentStats.damageTakenMult) > 0.001;
  const healChanged = previewStats.healBonus !== currentStats.healBonus;
  const flaskChanged = previewStats.flaskBonus !== currentStats.flaskBonus;
  const setChanged =
    previewStats.activeSetId !== currentStats.activeSetId ||
    previewStats.activeSetMinLevel !== currentStats.activeSetMinLevel;

  const previewEquipHpBonus = previewStats.maxHp - previewStats.baseHp;
  const isVolcanos = activeDef?.id.startsWith('volc_');
  const isSeraph = activeDef?.id.startsWith('seraph_') || activeDef?.setId === 'seraphion';
  const isSlime = activeDef?.id.startsWith('slime_');
  const isSand = activeDef?.id.startsWith('sand_');
  const isElder = activeDef?.id.startsWith('elder_');
  const isAshura = activeDef?.id.startsWith('ashura_');
  const activeLevel = activeItemId ? upgradeLevels[activeItemId] ?? 0 : 0;
  const activeEvolved = activeItemId ? evolvedIds.includes(activeItemId) : false;
  const activeEff = activeDef
    ? getEffectiveItemValues(activeDef, activeLevel, activeEvolved)
    : null;
  const effectLines = getEffectLines(activeSlot, activeItemId, activeLevel, activeEvolved);
  const seriesLabel = activeDef?.setId
    ? `${EQUIPMENT_SET_MAP[activeDef.setId]?.name.replace(/一式$/, '') ?? ''}シリーズ`
    : isSeraph
      ? '双晶シリーズ'
      : null;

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
      <div className="flex-1 min-h-0 px-7 pb-5 grid grid-cols-[minmax(0,1.18fr)_minmax(0,0.92fr)] gap-6 items-stretch">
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
                const itemIsSeraph = Boolean(itemId?.startsWith('seraph_'));
                const itemIsSlime = Boolean(itemId?.startsWith('slime_'));
                const itemIsSand = Boolean(itemId?.startsWith('sand_'));
                const itemIsElder = Boolean(itemId?.startsWith('elder_'));
                const itemIsAshura = Boolean(itemId?.startsWith('ashura_'));
                const itemLv = itemId ? upgradeLevels[itemId] ?? 0 : 0;
                const itemEvolved = itemId ? evolvedIds.includes(itemId) : false;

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
                          : itemEvolved
                            ? 'bg-[#1f1a0d] border border-[#e0b248] hover:border-[#fff0a6]'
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
                        evolved={itemEvolved}
                        size={64}
                        alt={isUnequip ? '外す' : def?.name}
                      />

                      {isUnequip && (
                        <span className="mt-1 text-xs tracking-wider text-[#aeb8cc] leading-none">
                          外す
                        </span>
                      )}

                      {!isUnequip &&
                        (itemIsVolc ||
                          itemIsSeraph ||
                          itemIsSlime ||
                          itemIsSand ||
                          itemIsElder ||
                          itemIsAshura) && (
                          <span
                            aria-hidden="true"
                            className={`absolute bottom-1.5 left-1.5 w-1.5 h-1.5 ${
                              itemIsSeraph
                                ? 'bg-[#66eeff]'
                                : itemIsSlime
                                  ? 'bg-[#30baa8]'
                                  : itemIsSand
                                    ? 'bg-[#e8a84b]'
                                    : itemIsElder
                                      ? 'bg-[#3cf2a6]'
                                      : itemIsAshura
                                        ? 'bg-[#ff245b]'
                                        : 'bg-[#5db8f0]'
                            }`}
                          />
                        )}

                      {!isUnequip && itemLv > 0 && (
                        <span
                          className={`absolute bottom-1 right-1.5 text-[10px] font-mono-tech leading-none ${
                            itemEvolved ? 'text-[#fff0a6] font-bold' : 'text-[#f5c85b]'
                          }`}
                        >
                          {'★'.repeat(itemLv)}
                        </span>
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
                    isSeraph
                      ? 'border-[#66eeff]/75'
                      : isVolcanos
                        ? 'border-[#5db8f0]/60'
                        : isSlime
                          ? 'border-[#30baa8]/60'
                          : isSand
                            ? 'border-[#e8a84b]/65'
                            : isElder
                              ? 'border-[#3cf2a6]/65'
                              : isAshura
                                ? 'border-[#ff245b]/70'
                                : 'border-[#dbb054]/45'
                  }`}
                >
                  <EquipmentIcon
                    itemId={activeItemId}
                    evolved={activeEvolved}
                    size={38}
                    alt={activeDef ? activeDef.name : '外す'}
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    className={`text-2xl font-bold tracking-wide leading-tight truncate ${
                      isSeraph
                        ? 'text-[#dff8ff]'
                        : isVolcanos
                          ? 'text-[#c9ecff]'
                          : isSlime
                            ? 'text-[#b5fff4]'
                            : isSand
                              ? 'text-[#ffdca0]'
                              : isElder
                                ? 'text-[#dcfff4]'
                                : isAshura
                                  ? 'text-[#ffd9e3]'
                                  : 'text-[#f2ede0]'
                    }`}
                  >
                    {activeEff
                      ? `${activeEff.displayName}${activeLevel > 0 ? ` ★${activeLevel}` : ''}`
                      : '外す'}
                  </h2>
                  <div className="mt-0.5 flex items-center gap-2.5 text-xs tracking-wider whitespace-nowrap">
                    <span className="text-[#8b97ae]">{SLOT_LABELS[activeSlot]}</span>
                    {seriesLabel && (
                      <span
                        className={`font-semibold ${
                          isSeraph
                            ? 'text-[#66eeff]'
                            : isVolcanos
                              ? 'text-[#7cc8f5]'
                              : isSlime
                                ? 'text-[#6ce8d6]'
                                : isSand
                                  ? 'text-[#f2b85e]'
                                  : isElder
                                    ? 'text-[#50ffc4]'
                                    : isAshura
                                      ? 'text-[#ff5c87]'
                                      : 'text-[#f5d88a]'
                        }`}
                      >
                        {seriesLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-[15px] leading-[1.6] text-[#d7ddea] overflow-hidden">
                {activeEff ? activeEff.description : getUnequipLore(activeSlot)}
              </p>
            </div>

            {/* Right: Clean, bold Effect Box (NO set name, NO bottom diff line) */}
            <div className="h-full border border-[#2f3f60] bg-[#0e1526] px-5 py-3.5 flex flex-col justify-between overflow-hidden">
              <span className="block text-xs tracking-[0.16em] text-[#8b97ae] shrink-0">効果</span>
              <div className="flex-1 flex flex-col justify-center gap-1 overflow-hidden">
                {effectLines.map((line, i) => {
                  const isDrawback = line.startsWith('被ダメージ +');
                  return (
                    <div
                      key={i}
                      className={`font-bold leading-tight tabular-nums ${
                        effectLines.length === 1
                          ? 'text-[23px] tracking-wide'
                          : effectLines.length >= 3
                            ? 'text-[15px]'
                            : 'text-[17px]'
                      } ${
                        isDrawback
                          ? 'text-[#ff8b8b]'
                          : isSeraph
                            ? 'text-[#b6f6ff]'
                            : isVolcanos
                              ? 'text-[#e0f4ff]'
                              : isSlime
                                ? 'text-[#8af8e8]'
                                : isSand
                                  ? 'text-[#ffcf7a]'
                                  : isElder
                                    ? 'text-[#6cf8c8]'
                                    : isAshura
                                      ? 'text-[#ff89a8]'
                                      : 'text-[#f5d88a]'
                      }`}
                    >
                      {line}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Large Character Stage + Clear Pose Controls + Separate Status & Set Bonus Panels */}
        <aside className="flex flex-col min-h-0 justify-end">
          {/* Top-right: Large responsive dot-art character preview */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-end pb-2.5">
            <div className="w-full flex-1 min-h-[150px] flex items-end justify-center overflow-hidden">
              <CharacterStageCanvas
                equipped={previewEquipped}
                stats={previewStats}
                pose={pose}
              />
            </div>

            <div
              className="mt-2 flex items-center gap-2 shrink-0"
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
                    className={`px-3.5 py-1 text-xs font-medium tracking-wider transition-colors duration-150 cursor-pointer border whitespace-nowrap shrink-0 ${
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

          {/* Fixed-height Status Panel (separated from Set Bonus, compact spacing to maximize hero preview) */}
          <div className="h-[246px] shrink-0 border border-[#dbb054]/55 bg-[#141d31] px-5 py-2.5 flex flex-col overflow-hidden">
            <h2 className="text-sm font-semibold tracking-[0.16em] text-[#f2ede0] pb-1 mb-0.5 border-b border-[#283550] shrink-0">
              ステータス
            </h2>

            <dl className="flex-1 divide-y divide-[#232f48] text-sm flex flex-col justify-between">
              {/* Max HP */}
              <div className="h-[32px] flex items-center justify-between gap-3">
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
              <div className="h-[25px] flex items-center justify-between gap-3">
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
              <div className="h-[25px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">攻撃仕様</dt>
                <dd className="text-right text-xs text-[#e6dfc8] whitespace-nowrap">
                  {previewStats.weaponComboLabel} · 間隔 {previewStats.weaponIntervalLabel}
                </dd>
              </div>

              {/* Ultimate Gauge Rate (bare = x1.00) */}
              <div className="h-[25px] flex items-center justify-between gap-3">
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

              {/* Evade Dash Step Distance & Move Speed */}
              <div className="h-[25px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">移動 / 回避</dt>
                <dd className="text-right text-xs font-mono-tech tabular-nums whitespace-nowrap flex items-center gap-2">
                  <span
                    className={
                      moveSpeedChanged
                        ? previewStats.moveSpeedMult > currentStats.moveSpeedMult
                          ? 'text-[#7fdca0] font-semibold'
                          : 'text-[#ee8a92] font-semibold'
                        : previewStats.moveSpeedMult > 1.001
                          ? 'text-[#ffcf7a] font-semibold'
                          : 'text-[#e6dfc8]'
                    }
                  >
                    速度 ×{previewStats.moveSpeedMult.toFixed(2)}
                  </span>
                  <span className="text-[#3a4866]">·</span>
                  <span
                    className={
                      dashChanged
                        ? previewStats.dashDistanceMult > currentStats.dashDistanceMult
                          ? 'text-[#7fdca0] font-semibold'
                          : 'text-[#ee8a92] font-semibold'
                        : previewStats.dashDistanceMult > 1.001
                          ? 'text-[#7cc8f5] font-semibold'
                          : 'text-[#e6dfc8]'
                    }
                  >
                    回避 ×{previewStats.dashDistanceMult.toFixed(2)}
                  </span>
                </dd>
              </div>

              {/* Posture Damage Multiplier */}
              <div className="h-[25px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">体幹削り</dt>
                <dd
                  className={`text-right text-xs font-mono-tech tabular-nums whitespace-nowrap ${
                    postureChanged
                      ? previewStats.postureParryMult * previewStats.weaponPostureMult >
                        currentStats.postureParryMult * currentStats.weaponPostureMult
                        ? 'text-[#7fdca0] font-semibold'
                        : 'text-[#ee8a92] font-semibold'
                      : previewStats.postureParryMult > 1.001 ||
                          previewStats.weaponPostureMult > 1.001
                        ? 'text-[#7cc8f5] font-semibold'
                        : 'text-[#e6dfc8]'
                  }`}
                >
                  {(() => {
                    const setPct = Math.round((previewStats.postureParryMult - 1) * 100);
                    const wepPct = Math.round((previewStats.weaponPostureMult - 1) * 100);
                    if (setPct > 0 && wepPct > 0) {
                      return `一式+${setPct}% · 近接+${wepPct}%`;
                    }
                    if (wepPct > 0) {
                      return (
                        <>
                          近接 ×{previewStats.weaponPostureMult.toFixed(2)}
                          <span className="ml-1.5 text-[11px]">(+{wepPct}%)</span>
                        </>
                      );
                    }
                    return (
                      <>
                        ×{previewStats.postureParryMult.toFixed(2)}
                        {setPct > 0 && <span className="ml-1.5 text-[11px]">(+{setPct}%)</span>}
                      </>
                    );
                  })()}
                </dd>
              </div>

              {/* Damage Taken, Yellow Attack Mitigation & Flask Heal Amount */}
              <div className="h-[26px] flex items-center justify-between gap-3">
                <dt className="text-xs text-[#9aa6bc] shrink-0">防御 / 回復</dt>
                <dd className="text-right text-xs font-mono-tech tabular-nums whitespace-nowrap flex items-center gap-1.5">
                  <span
                    className={
                      takenDefChanged
                        ? previewStats.damageTakenMult < currentStats.damageTakenMult
                          ? 'text-[#7fdca0] font-semibold'
                          : 'text-[#ee8a92] font-semibold'
                        : previewStats.damageTakenMult > 1.001
                          ? 'text-[#ff8b8b] font-semibold'
                          : 'text-[#9aa6bc]'
                    }
                  >
                    被ダメ ×{previewStats.damageTakenMult.toFixed(2)}
                  </span>
                  <span className="text-[#3a4866]">·</span>
                  <span
                    className={
                      yellowDefChanged
                        ? previewStats.yellowDamageMult < currentStats.yellowDamageMult
                          ? 'text-[#7fdca0] font-semibold'
                          : 'text-[#ee8a92] font-semibold'
                        : previewStats.yellowDamageMult < 0.999
                          ? 'text-[#8af8e8] font-semibold'
                          : 'text-[#9aa6bc]'
                    }
                  >
                    黄{previewStats.yellowDamageMult < 0.999
                      ? `-${Math.round((1 - previewStats.yellowDamageMult) * 100)}%`
                      : '0%'}
                  </span>
                  <span className="text-[#3a4866]">·</span>
                  <span
                    className={
                      healChanged
                        ? previewStats.healBonus > currentStats.healBonus
                          ? 'text-[#7fdca0] font-semibold'
                          : 'text-[#ee8a92] font-semibold'
                        : previewStats.healBonus > 0
                          ? 'text-[#8af8e8] font-semibold'
                          : 'text-[#e6dfc8]'
                    }
                  >
                    回{50 + previewStats.healBonus}
                  </span>
                  <span className="text-[#3a4866]">·</span>
                  <span
                    className={
                      flaskChanged
                        ? previewStats.flaskBonus > currentStats.flaskBonus
                          ? 'text-[#7fdca0] font-semibold'
                          : 'text-[#ee8a92] font-semibold'
                        : previewStats.flaskBonus > 0
                          ? 'text-[#50ffc4] font-semibold'
                          : 'text-[#e6dfc8]'
                    }
                  >
                    瓶{3 + previewStats.flaskBonus}
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          {/* Separate Fixed-height Armor Set Bonus Box */}
          <div className="mt-2.5 h-[76px] shrink-0 border border-[#dbb054]/55 bg-[#141d31] px-5 py-2.5 flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-[0.16em] text-[#9aa6bc]">
                一式効果
              </h2>
              {previewStats.activeSetName && (
                <span
                  className={`text-xs font-semibold ${
                    setChanged
                      ? 'text-[#7fdca0]'
                      : previewStats.activeSetId === 'seraphion'
                        ? 'text-[#66eeff]'
                        : previewStats.activeSetId === 'volcanos'
                          ? 'text-[#7cc8f5]'
                          : previewStats.activeSetId === 'slime'
                            ? 'text-[#6ce8d6]'
                            : previewStats.activeSetId === 'sandworm'
                              ? 'text-[#f2b85e]'
                              : 'text-[#f5d88a]'
                  }`}
                >
                  {previewStats.activeSetName}
                  <span className="ml-1.5 text-[10px] font-mono-tech opacity-85">
                    （オール{previewStats.activeSetMinLevel <= 0 ? '無印' : `★${previewStats.activeSetMinLevel}`}）
                  </span>
                </span>
              )}
            </div>

            <div className="flex-1 flex items-center overflow-hidden">
              {previewStats.activeSetBonusLabel ? (
                <p
                  className={`text-[13px] font-medium leading-snug ${
                    setChanged
                      ? 'text-[#7fdca0]'
                      : previewStats.activeSetId === 'seraphion'
                        ? 'text-[#dff8ff]'
                        : previewStats.activeSetId === 'volcanos'
                          ? 'text-[#d8f1ff]'
                          : previewStats.activeSetId === 'slime'
                            ? 'text-[#d8fff8]'
                            : previewStats.activeSetId === 'sandworm'
                              ? 'text-[#ffe4b5]'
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
