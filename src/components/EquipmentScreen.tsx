import { ArrowLeft, Footprints, Gem, Shield, Shirt, Swords } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BARE_GAUGE_GAIN_MULT,
  computePlayerStats,
  EQUIPMENT_LIST,
  EQUIPMENT_MAP,
  SLOT_LABELS,
  SLOT_ORDER,
} from '../game/equipmentData';
import { getPlayerSpriteSet, visualSelectionFromEquipped } from '../game/playerSprites';
import { EquipmentSlot, EquipmentSnapshot, PlayerComputedStats } from '../game/types';

type PreviewPose = 'IDLE' | 'RUN' | 'ATTACK' | 'PARRY';
type FocusZone = 'SLOTS' | 'ITEMS';

interface EquipmentScreenProps {
  isOpen: boolean;
  equipment: EquipmentSnapshot;
  onEquip: (slot: EquipmentSlot, itemId: string | null) => void;
  onClose: () => void;
}

const STAGE_W = 84;
const STAGE_H = 60;

function SlotIcon({ slot, active }: { slot: EquipmentSlot; active: boolean }) {
  const cls = active ? 'w-3.5 h-3.5 text-[#f5d88a] shrink-0' : 'w-3.5 h-3.5 text-[#7f8ca4] shrink-0';
  if (slot === 'head') return <Shield className={cls} />;
  if (slot === 'body') return <Shirt className={cls} />;
  if (slot === 'legs') return <Footprints className={cls} />;
  if (slot === 'accessory') return <Gem className={cls} />;
  return <Swords className={cls} />;
}

function formatSlotShortValue(slot: EquipmentSlot, itemId: string | null): string {
  if (!itemId) {
    if (slot === 'accessory') return `${BARE_GAUGE_GAIN_MULT.toFixed(2)}×`;
    if (slot === 'weapon') return '0.90×';
    return '+0';
  }
  const def = EQUIPMENT_MAP[itemId];
  if (!def) return '';
  if (def.hpBonus) return `+${def.hpBonus}`;
  if (def.slot === 'accessory') {
    const mult = def.gaugeGainMult ?? BARE_GAUGE_GAIN_MULT;
    return `${mult.toFixed(2)}×`;
  }
  if (def.slot === 'weapon') {
    return `${(def.attackMult ?? 1).toFixed(2)}×`;
  }
  return '';
}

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
    const footX = 41;
    const footY = 47;

    const render = (now: number) => {
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);

      // Quiet twilight dot-art altar backdrop (no harsh box borders)
      const glow = ctx.createRadialGradient(footX, footY - 14, 3, footX, footY - 14, 32);
      glow.addColorStop(0, 'rgba(219, 176, 84, 0.13)');
      glow.addColorStop(0.55, 'rgba(42, 60, 94, 0.12)');
      glow.addColorStop(1, 'rgba(11, 15, 26, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Minimal pixel stone dais beneath feet
      ctx.fillStyle = '#141c2e';
      ctx.fillRect(footX - 20, footY, 40, 4);
      ctx.fillStyle = '#25324c';
      ctx.fillRect(footX - 18, footY, 36, 1);
      ctx.fillStyle = '#dbb054';
      ctx.globalAlpha = 0.45;
      ctx.fillRect(footX - 14, footY, 28, 1);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0d1322';
      ctx.fillRect(footX - 24, footY + 4, 48, 3);

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.fillRect(footX - 8, footY - 1, 16, 2);

      // Dynamic accessory trail behind sprite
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

export function EquipmentScreen({
  isOpen,
  equipment,
  onEquip,
  onClose,
}: EquipmentScreenProps) {
  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlot>('head');
  const [focusZone, setFocusZone] = useState<FocusZone>('SLOTS');
  const [itemCursor, setItemCursor] = useState<number>(0);
  const [hoveredItemId, setHoveredItemId] = useState<string | null | undefined>(undefined);
  const [pose, setPose] = useState<PreviewPose>('IDLE');

  const { equipped, ownedIds, upgradeLevels, stats: currentStats } = equipment;

  const candidates = useMemo(() => {
    const ownedInSlot = EQUIPMENT_LIST.filter(
      (def) => def.slot === selectedSlot && ownedIds.includes(def.id)
    ).map((def) => def.id as string | null);
    return [...ownedInSlot, null];
  }, [selectedSlot, ownedIds]);

  useEffect(() => {
    if (!isOpen) return;
    const eqId = equipped[selectedSlot];
    const idx = candidates.indexOf(eqId);
    setItemCursor(idx >= 0 ? idx : 0);
    setHoveredItemId(undefined);
  }, [isOpen, selectedSlot, candidates, equipped]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (focusZone === 'ITEMS') {
          setFocusZone('SLOTS');
          setHoveredItemId(undefined);
        } else {
          onClose();
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        if (focusZone === 'ITEMS') {
          e.preventDefault();
          e.stopPropagation();
          setFocusZone('SLOTS');
          setHoveredItemId(undefined);
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        if (focusZone === 'SLOTS') {
          e.preventDefault();
          e.stopPropagation();
          setFocusZone('ITEMS');
        }
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        const dir = e.key === 'ArrowDown' ? 1 : -1;
        if (focusZone === 'SLOTS') {
          const curIdx = SLOT_ORDER.indexOf(selectedSlot);
          const nextIdx = (curIdx + dir + SLOT_ORDER.length) % SLOT_ORDER.length;
          setSelectedSlot(SLOT_ORDER[nextIdx]);
        } else {
          setItemCursor((prev) => {
            const next = (prev + dir + candidates.length) % candidates.length;
            setHoveredItemId(candidates[next]);
            return next;
          });
        }
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        if (focusZone === 'SLOTS') {
          setFocusZone('ITEMS');
          setHoveredItemId(candidates[itemCursor] ?? null);
        } else {
          const targetId = candidates[itemCursor] ?? null;
          onEquip(selectedSlot, targetId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, focusZone, selectedSlot, candidates, itemCursor, onEquip, onClose]);

  if (!isOpen) return null;

  const previewItemId =
    hoveredItemId !== undefined
      ? hoveredItemId
      : focusZone === 'ITEMS'
        ? (candidates[itemCursor] ?? null)
        : equipped[selectedSlot];

  const previewEquipped: Record<EquipmentSlot, string | null> = {
    ...equipped,
    [selectedSlot]: previewItemId,
  };
  const previewStats = computePlayerStats(previewEquipped, upgradeLevels);

  const hpChanged = previewStats.maxHp !== currentStats.maxHp;
  const gaugeChanged = Math.abs(previewStats.gaugeGainMult - currentStats.gaugeGainMult) > 0.001;
  const atkChanged = Math.abs(previewStats.attackMult - currentStats.attackMult) > 0.001;
  const setChanged = previewStats.activeSetId !== currentStats.activeSetId;

  const focusedDef = previewItemId ? EQUIPMENT_MAP[previewItemId] : null;
  const isAllBare = SLOT_ORDER.every((s) => equipped[s] === null);

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col select-none animate-panel-reveal"
      style={{
        background:
          'radial-gradient(circle at 24% 38%, rgba(28, 39, 64, 0.96) 0%, rgba(11, 15, 26, 0.99) 62%, #080b14 100%)',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Top Bar — minimal, airy, single hairline divider */}
      <header className="h-14 px-8 flex items-center justify-between border-b border-[#253047] shrink-0">
        <div className="flex items-baseline gap-3">
          <h2 className="text-xl font-bold tracking-[0.22em] text-[#f2ede0] pixel-shadow-text">
            装備
          </h2>
          <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[#8b97ae]">
            EQUIPMENT
          </span>
          <span className="font-mono-tech text-[10px] tracking-wider text-[#dbb054]/90 border-b border-[#dbb054]/60 pb-0.5">
            DEV
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 text-xs text-[#c9d2e0] hover:text-[#f5d88a] transition-colors cursor-pointer py-1.5 px-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="tracking-wider">戻る</span>
          <span className="font-mono-tech text-[10px] text-[#7f8ca4]">ESC</span>
        </button>
      </header>

      {/* Main 2-Zone Classic RPG Composition */}
      <div className="flex-1 min-h-0 grid grid-cols-12 px-8 py-6 gap-10 overflow-hidden">
        {/* LEFT ZONE (42%): Open Character Pedestal + 4-Line Stat Sheet */}
        <section className="col-span-5 flex flex-col justify-between min-h-0">
          {/* Open Sprite Stage */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center">
            <div className="w-full max-w-[360px] aspect-[84/60]">
              <CharacterStageCanvas
                equipped={previewEquipped}
                stats={previewStats}
                pose={pose}
              />
            </div>

            {/* Subtle text-only pose switch */}
            <div className="mt-2 flex items-center gap-5">
              {(['IDLE', 'RUN', 'ATTACK', 'PARRY'] as PreviewPose[]).map((p) => {
                const label = p === 'IDLE' ? '待機' : p === 'RUN' ? '走行' : p === 'ATTACK' ? '斬撃' : '構え';
                const active = pose === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPose(p)}
                    className={`pb-0.5 text-xs tracking-wider cursor-pointer transition-colors border-b ${
                      active
                        ? 'text-[#f5d88a] border-[#dbb054]'
                        : 'text-[#7f8ca4] border-transparent hover:text-[#d9e1ee]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clean 4-Row Borderless Stat Sheet */}
          <div className="pt-4 border-t border-[#253047] space-y-2.5 text-xs shrink-0">
            <div className="flex items-baseline justify-between">
              <span className="text-[#8b97ae] tracking-wide">最大HP</span>
              <span className="font-mono-tech tabular-nums text-sm">
                <span className="text-[#d9e1ee]">{currentStats.maxHp}</span>
                {hpChanged && (
                  <>
                    <span className="mx-1.5 text-[#7f8ca4]">→</span>
                    <span
                      className={
                        previewStats.maxHp > currentStats.maxHp
                          ? 'text-[#f5d88a] font-bold'
                          : 'text-[#c98b8b]'
                      }
                    >
                      {previewStats.maxHp}
                    </span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-[#8b97ae] tracking-wide">ゲージ倍率</span>
              <span className="font-mono-tech tabular-nums text-sm">
                <span className="text-[#d9e1ee]">{currentStats.gaugeGainMult.toFixed(2)}×</span>
                {gaugeChanged && (
                  <>
                    <span className="mx-1.5 text-[#7f8ca4]">→</span>
                    <span
                      className={
                        previewStats.gaugeGainMult > currentStats.gaugeGainMult
                          ? 'text-[#f5d88a] font-bold'
                          : 'text-[#c98b8b]'
                      }
                    >
                      {previewStats.gaugeGainMult.toFixed(2)}×
                    </span>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[#8b97ae] tracking-wide shrink-0">武器</span>
              <div className="text-right min-w-0">
                <span className="text-[#f2ede0] font-bold">{previewStats.weaponName}</span>
                <span className="block text-[11px] text-[#8b97ae] font-mono-tech tabular-nums">
                  {previewStats.weaponPowerLabel}
                  {atkChanged
                    ? ` (${currentStats.attackMult.toFixed(2)}→${previewStats.attackMult.toFixed(2)}×)`
                    : ` (${previewStats.attackMult.toFixed(2)}×)`}{' '}
                  · {previewStats.weaponIntervalLabel} · {previewStats.weaponComboLabel}
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[#8b97ae] tracking-wide shrink-0">一式効果</span>
              <span
                className={`text-right truncate ${
                  setChanged
                    ? previewStats.activeSetId
                      ? 'text-[#f5d88a]'
                      : 'text-[#7f8ca4]'
                    : currentStats.activeSetId
                      ? 'text-[#d8c088]'
                      : 'text-[#616e85]'
                }`}
              >
                {previewStats.activeSetName && previewStats.activeSetBonusLabel
                  ? `${previewStats.activeSetName}：${previewStats.activeSetBonusLabel}`
                  : 'なし'}
              </span>
            </div>
          </div>
        </section>

        {/* RIGHT ZONE (58%): Stacked RPG Slots List + Candidate List + Quiet Detail */}
        <section className="col-span-7 flex flex-col min-h-0">
          {/* 5 Equipment Slots — hairline-separated clean rows */}
          <div className="shrink-0">
            <div className="flex items-baseline justify-between pb-2 border-b border-[#253047]">
              <span className="text-[11px] tracking-[0.16em] text-[#8b97ae]">装着部位</span>
              {!isAllBare && (
                <button
                  type="button"
                  onClick={() => {
                    for (const s of SLOT_ORDER) {
                      if (equipped[s] !== null) onEquip(s, null);
                    }
                  }}
                  className="text-[11px] text-[#7f8ca4] hover:text-[#f2ede0] transition-colors cursor-pointer"
                >
                  すべて外す
                </button>
              )}
            </div>

            <ul className="divide-y divide-[#1b2438]">
              {SLOT_ORDER.map((slot) => {
                const eqId = equipped[slot];
                const eqDef = eqId ? EQUIPMENT_MAP[eqId] : null;
                const isSelected = selectedSlot === slot;
                return (
                  <li key={slot}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSlot(slot);
                        setFocusZone('ITEMS');
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#dbb054]/14 via-[#dbb054]/5 to-transparent text-[#f2ede0]'
                          : 'text-[#c9d2e0] hover:bg-white/[0.03]'
                      }`}
                    >
                      <span
                        className={`w-3 text-xs font-bold shrink-0 ${
                          isSelected ? 'text-[#f5d88a]' : 'text-transparent'
                        }`}
                        aria-hidden="true"
                      >
                        ▶
                      </span>
                      <SlotIcon slot={slot} active={isSelected} />
                      <span className="w-24 text-xs text-[#8b97ae] shrink-0">
                        {SLOT_LABELS[slot]}
                      </span>
                      <span
                        className={`flex-1 text-sm truncate ${
                          eqDef ? (isSelected ? 'text-[#f2ede0] font-bold' : 'text-[#dce2ed]') : 'text-[#616e85]'
                        }`}
                      >
                        {eqDef ? eqDef.name : 'なし'}
                      </span>
                      <span className="font-mono-tech text-xs text-[#9aa8c0] tabular-nums shrink-0">
                        {formatSlotShortValue(slot, eqId)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Candidate Items List for Selected Slot */}
          <div className="flex-1 min-h-0 flex flex-col mt-5">
            <div className="flex items-baseline justify-between pb-2 border-b border-[#253047] shrink-0">
              <span className="text-[11px] tracking-[0.16em] text-[#f5d88a]">
                {SLOT_LABELS[selectedSlot]} を変更
              </span>
              <span className="text-[10px] text-[#6d7a92]">
                カーソルで試着 · クリックで装着
              </span>
            </div>

            <ul
              className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#182033]"
              onMouseLeave={() => setHoveredItemId(undefined)}
            >
              {candidates.map((candId, idx) => {
                const def = candId ? EQUIPMENT_MAP[candId] : null;
                const isEquipped = equipped[selectedSlot] === candId;
                const isHighlighted =
                  hoveredItemId !== undefined
                    ? hoveredItemId === candId
                    : focusZone === 'ITEMS' && itemCursor === idx;

                return (
                  <li key={candId ?? '__none__'}>
                    <button
                      type="button"
                      onMouseEnter={() => {
                        setItemCursor(idx);
                        setHoveredItemId(candId);
                      }}
                      onFocus={() => {
                        setFocusZone('ITEMS');
                        setItemCursor(idx);
                        setHoveredItemId(candId);
                      }}
                      onClick={() => {
                        setFocusZone('ITEMS');
                        setItemCursor(idx);
                        onEquip(selectedSlot, candId);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-gradient-to-r from-[#dbb054]/14 via-[#dbb054]/5 to-transparent'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <span
                        className={`w-3 text-xs font-bold shrink-0 ${
                          isHighlighted ? 'text-[#f5d88a]' : 'text-transparent'
                        }`}
                        aria-hidden="true"
                      >
                        ▶
                      </span>
                      <span
                        className={`flex-1 text-sm truncate ${
                          def ? (isHighlighted ? 'text-[#f2ede0] font-bold' : 'text-[#d9e1ee]') : 'text-[#8b97ae]'
                        }`}
                        style={def && def.setId === 'volcanos' && !isHighlighted ? { color: '#6cb6e8' } : undefined}
                      >
                        {def ? def.name : '外す（未装備）'}
                      </span>
                      <span className="font-mono-tech text-xs text-[#9aa8c0] tabular-nums shrink-0">
                        {formatSlotShortValue(selectedSlot, candId)}
                      </span>
                      <span
                        className={`w-5 text-center font-mono-tech text-xs font-bold shrink-0 ${
                          isEquipped ? 'text-[#f5d88a]' : 'text-transparent'
                        }`}
                        aria-label={isEquipped ? '装備中' : undefined}
                      >
                        E
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Quiet Single-Item Detail Footer */}
          <div className="pt-3.5 mt-2 border-t border-[#253047] min-h-[68px] shrink-0">
            {focusedDef ? (
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-sm font-bold text-[#f2ede0]">{focusedDef.name}</span>
                  {focusedDef.setId && (
                    <span
                      className="text-[11px] font-mono-tech"
                      style={{ color: focusedDef.setId === 'volcanos' ? '#6cb6e8' : '#b7a98c' }}
                    >
                      {focusedDef.setId === 'volcanos' ? '黒鉄シリーズ' : '旅人シリーズ'}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#9aa8c0]">
                  {focusedDef.description}
                </p>
              </div>
            ) : (
              <div>
                <span className="text-sm text-[#8b97ae]">未装備（素体）</span>
                <p className="mt-1 text-xs leading-relaxed text-[#6d7a92]">
                  {selectedSlot === 'weapon'
                    ? '錆びた短剣を握った基準状態。攻撃力0.90×・三段切り。'
                    : selectedSlot === 'accessory'
                      ? '装飾なし。奥義ゲージ獲得量は0.55×（0→100に約137秒）。'
                      : '防具を外した状態。白のパンツのみを身につける。'}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Minimal Bottom Key Hint */}
      <footer className="h-9 px-8 border-t border-[#1c2538] flex items-center justify-end gap-5 text-[11px] text-[#6d7a92] shrink-0">
        <span>
          <span className="font-mono-tech text-[#dbb054]">↑↓</span> 選択
        </span>
        <span>
          <span className="font-mono-tech text-[#dbb054]">ENTER</span> 決定・装着
        </span>
        <span>
          <span className="font-mono-tech text-[#dbb054]">ESC</span> 戻る
        </span>
      </footer>
    </div>
  );
}
