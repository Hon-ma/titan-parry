import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Crosshair,
  Lock,
  Move,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MAP_NODE_DOSSIERS } from '../game/bossDossierData';
import { Const } from '../game/constants';
import { CONTINENT_NODES, MAP_H, MAP_W } from '../game/continentMap';
import { EngineUISnapshot } from '../game/types';
import { BossPortrait } from './BossPortrait';

interface ContinentMapUIProps {
  snapshot: EngineUISnapshot;
  skipIntro: boolean;
  onWalkToNode: (nodeIndex: number) => void;
  onLaunchBoss: () => void;
  onGoTitle: () => void;
  onOpenGuide: () => void;
  onToggleMute: () => void;
  onToggleSkipIntro: (next: boolean) => void;
  onHoverNode: (nodeIndex: number | null) => void;
  registerMapCamSync: (cb: ((camX: number, camY: number) => void) | null) => void;
  onPanMap: (dxPixel: number, dyPixel: number) => void;
  onResetMapFollow: () => void;
}

const SHORT_NODE_LABELS = ['砦', '遺跡', '廃都', '砂漠', '聖域', '霊峰'];

export function ContinentMapUI({
  snapshot,
  skipIntro,
  onWalkToNode,
  onLaunchBoss,
  onGoTitle,
  onOpenGuide,
  onToggleMute,
  onToggleSkipIntro,
  onHoverNode,
  registerMapCamSync,
  onPanMap,
  onResetMapFollow,
}: ContinentMapUIProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pinLayerRef = useRef<HTMLDivElement | null>(null);
  const pinItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragStateRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    totalDist: number;
  }>({ active: false, lastX: 0, lastY: 0, totalDist: 0 });
  const suppressClickRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [manualPan, setManualPan] = useState(false);

  const bossDossiers = MAP_NODE_DOSSIERS.filter((d) => d.kind === 'BOSS');
  const clearedCount = bossDossiers.filter(
    (d) => d.bossId && snapshot.records[d.bossId]?.cleared
  ).length;

  const activeDossier = MAP_NODE_DOSSIERS[snapshot.currentMapNode] ?? MAP_NODE_DOSSIERS[0];
  const hideDossier = snapshot.isMoving || snapshot.isUnlockAnimating;

  const activeRecord = activeDossier.bossId
    ? snapshot.records[activeDossier.bossId]
    : undefined;
  const attempts = activeRecord?.attempts ?? (activeRecord?.cleared ? 4 : 0);

  const revealedVisual = attempts >= 1;
  const revealedHp = attempts >= 2;
  const revealedPosture = attempts >= 3;
  const revealedStrategy = attempts >= 4 || Boolean(activeRecord?.cleared);

  const nextUnlockLabel =
    attempts === 0
      ? '巨像の姿（視覚記録）'
      : attempts === 1
        ? '最大HP'
        : attempts === 2
          ? '体幹値'
          : '詳細攻略メモ';

  // Reset manualPan hint when walking starts or active node changes
  useEffect(() => {
    if (snapshot.isMoving) {
      setManualPan(false);
    }
  }, [snapshot.isMoving]);

  // 60fps zero-rerender DOM sync between 960x540 map camera & interactive map pin layer
  useEffect(() => {
    const syncPins = (camX: number, camY: number) => {
      const layer = pinLayerRef.current;
      if (!layer) return;
      const rx = -(camX / MAP_W) * 100;
      const ry = -(camY / MAP_H) * 100;
      layer.style.transform = `translate3d(${rx}%, ${ry}%, 0)`;

      // Hide pins that slide under the right dossier or top header cleanly
      for (let i = 0; i < CONTINENT_NODES.length; i++) {
        const el = pinItemRefs.current[i];
        if (!el) continue;
        const geo = CONTINENT_NODES[i];
        const vx = geo.x - camX;
        const vy = geo.y - camY;
        const behindDossier = !hideDossier && vx > 304 && vy > 20;
        const outOfView = vx < -18 || vx > Const.PW + 18 || vy < 10 || vy > Const.PH + 16;
        const occluded = behindDossier || outOfView;
        el.style.opacity = occluded ? '0' : '1';
        el.style.pointerEvents = occluded ? 'none' : 'auto';
      }
    };

    registerMapCamSync(syncPins);
    return () => registerMapCamSync(null);
  }, [registerMapCamSync, hideDossier]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      lastX: e.clientX,
      lastY: e.clientY,
      totalDist: 0,
    };
    suppressClickRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active) return;
    const dx = e.clientX - ds.lastX;
    const dy = e.clientY - ds.lastY;
    ds.lastX = e.clientX;
    ds.lastY = e.clientY;
    ds.totalDist += Math.hypot(dx, dy);

    if (ds.totalDist >= 6) {
      suppressClickRef.current = true;
      setManualPan(true);
    }

    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const dxPixel = -(dx / rect.width) * Const.PW;
    const dyPixel = -(dy / rect.height) * Const.PH;
    onPanMap(dxPixel, dyPixel);
  };

  const endDrag = () => {
    dragStateRef.current.active = false;
    setIsDragging(false);
  };

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={`absolute inset-0 z-20 overflow-hidden select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* 200% x 200% interactive pin overlay translated 1:1 with the 960x540 continent map */}
      <div
        ref={pinLayerRef}
        className="absolute left-0 top-0 pointer-events-none will-change-transform"
        style={{ width: '200%', height: '200%' }}
      >
        {CONTINENT_NODES.map((geo, idx) => {
          const dossier = MAP_NODE_DOSSIERS[geo.nodeIndex];
          const isUnlockingHidden =
            snapshot.isUnlockAnimating && snapshot.unlockTargetNode === geo.nodeIndex;
          const isUnlocked = geo.nodeIndex <= snapshot.unlockedMaxNode && !isUnlockingHidden;
          const isCurrent = !snapshot.isMoving && snapshot.currentMapNode === geo.nodeIndex;
          const isCleared = Boolean(
            dossier.bossId && snapshot.records[dossier.bossId]?.cleared
          );
          const labelAbove = geo.nodeIndex >= 4;

          return (
            <div
              key={geo.nodeIndex}
              ref={(el) => {
                pinItemRefs.current[idx] = el;
              }}
              style={{ left: `${geo.pctX}%`, top: `${geo.pctY}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto transition-opacity duration-100"
            >
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => onHoverNode(isUnlocked ? geo.nodeIndex : null)}
                onMouseLeave={() => onHoverNode(null)}
                onClick={() => {
                  if (suppressClickRef.current) return;
                  if (isUnlocked && !snapshot.isUnlockAnimating) {
                    setManualPan(false);
                    onWalkToNode(geo.nodeIndex);
                  }
                }}
                disabled={!isUnlocked || snapshot.isUnlockAnimating}
                aria-label={
                  isUnlocked
                    ? `${dossier.nodeName}へ移動`
                    : `${dossier.nodeName}（未解放）`
                }
                className={`group relative w-11 h-11 flex items-center justify-center focus:outline-none ${
                  isUnlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                }`}
              >
                <span
                  className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 text-[11px] font-bold tracking-wide border-2 flex items-center gap-1 pixel-shadow-text ${
                    labelAbove ? '-top-6' : 'top-9'
                  } ${
                    !isUnlocked
                      ? 'bg-[#070a13] border-[#242c42] text-slate-500'
                      : isCurrent
                        ? 'bg-[#0b1120] text-white shadow-[2px_2px_0_#04060b]'
                        : 'bg-[#090d18] border-[#394869] text-slate-200 group-hover:border-[#8fa8db] group-hover:text-white shadow-[2px_2px_0_#04060b]'
                  }`}
                  style={
                    isUnlocked && isCurrent
                      ? { borderColor: dossier.accentColor }
                      : undefined
                  }
                >
                  {!isUnlocked && <Lock className="w-2.5 h-2.5 text-slate-500 shrink-0" />}
                  <span>{isUnlocked ? dossier.nodeName : '未踏の領域'}</span>
                  {isUnlocked && isCleared && (
                    <Check className="w-3 h-3 text-[#ffe066] shrink-0" />
                  )}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Top expedition pixel HUD strip */}
      <header
        onPointerDown={(e) => e.stopPropagation()}
        className="relative z-10 h-11 px-3.5 bg-[#070a14] border-b-2 border-[#2a3550] flex items-center justify-between shadow-[0_2px_0_#04060b]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onGoTitle}
            className="pixel-btn flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>タイトル</span>
            <span className="font-mono-tech text-[10px] text-slate-400">ESC</span>
          </button>

          <div className="h-5 w-0.5 bg-[#26314a] shrink-0" />

          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-[#e8b84b] shrink-0" />
            <span className="font-display text-xs sm:text-sm tracking-[0.12em] text-[#f7f4eb] truncate pixel-shadow-text">
              WORLD MAP · 大陸討伐地図
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1.5 px-2 py-0.5 pixel-inset text-[11px] font-mono-tech text-slate-300 shrink-0">
            <span>CLEARED</span>
            <strong className="text-[#ffe066]">
              {clearedCount}/{bossDossiers.length}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1">
            <Move className="w-3 h-3 text-[#66ccff]" />
            <span>ドラッグで地図探索</span>
          </span>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onOpenGuide}
            className="pixel-btn flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#66ccff]" />
            <span>操作ガイド</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleMute}
            aria-label={snapshot.muted ? '音声をオンにする' : '音声をミュートする'}
            className="pixel-btn flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {snapshot.muted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            )}
            <span className="font-mono-tech text-[11px]">M</span>
          </button>
        </div>
      </header>

      {/* Bottom-left Quick-Select Waypoint Strip + Camera Recenter + Status Banner */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute left-3.5 bottom-3 z-10 flex flex-col items-start gap-2 max-w-[calc(100%-390px)]"
      >
        {snapshot.isUnlockAnimating ? (
          <div className="pixel-panel px-3 py-1.5 border-[#e8b84b] text-xs text-[#ffe088] font-bold tracking-wider">
            ▶ 新ルート開通 — 未知の領域が大陸地図に刻まれた
          </div>
        ) : snapshot.isMoving ? (
          <div className="pixel-panel-dark px-3 py-1.5 text-xs text-slate-200 tracking-wider">
            ▶ 街道を移動中…
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="pixel-panel-dark p-1 flex items-center gap-1">
              {CONTINENT_NODES.map((geo, idx) => {
                const dossier = MAP_NODE_DOSSIERS[idx];
                const isUnlocked = idx <= snapshot.unlockedMaxNode;
                const isCurrent = snapshot.currentMapNode === idx;
                const isCleared = Boolean(
                  dossier.bossId && snapshot.records[dossier.bossId]?.cleared
                );
                return (
                  <button
                    key={geo.nodeIndex}
                    type="button"
                    disabled={!isUnlocked || snapshot.isUnlockAnimating}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setManualPan(false);
                      onWalkToNode(idx);
                    }}
                    className={`px-2 py-1 text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                      !isUnlocked
                        ? 'bg-[#070910] border-[#1c2336] text-slate-600 cursor-not-allowed'
                        : isCurrent
                          ? 'bg-[#172138] text-white cursor-pointer'
                          : 'bg-[#0c1220] border-[#2c3854] text-slate-300 hover:border-[#6f89bd] hover:text-white cursor-pointer'
                    }`}
                    style={
                      isUnlocked && isCurrent
                        ? { borderColor: dossier.accentColor }
                        : undefined
                    }
                  >
                    {!isUnlocked && <Lock className="w-2.5 h-2.5" />}
                    <span>{isUnlocked ? SHORT_NODE_LABELS[idx] : '???'}</span>
                    {isCleared && <Check className="w-2.5 h-2.5 text-[#ffe066]" />}
                  </button>
                );
              })}
            </div>

            {manualPan && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setManualPan(false);
                  onResetMapFollow();
                }}
                className="pixel-btn flex items-center gap-1 px-2.5 py-1.5 text-[11px] text-[#ffe066] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crosshair className="w-3 h-3" />
                <span>視点復帰</span>
              </button>
            )}
          </div>
        )}

        <div className="pixel-panel-dark px-2.5 py-1 text-[11px] text-slate-300">
          <span className="font-mono-tech text-[#e8b84b]">←/→</span> 拠点移動 ·{' '}
          <span className="font-mono-tech text-[#e8b84b]">ドラッグ</span> 地図探索 ·{' '}
          <span className="font-mono-tech text-[#e8b84b]">ENTER</span> 出撃 ·{' '}
          <span className="font-mono-tech text-slate-400">ESC</span> 戻る
        </div>
      </div>

      {/* Right-corner Pixel Dossier Panel */}
      {!hideDossier && (
        <aside
          key={activeDossier.nodeIndex}
          onPointerDown={(e) => e.stopPropagation()}
          className="animate-panel-reveal pixel-panel absolute right-3.5 top-14 bottom-3.5 w-[332px] md:w-[356px] flex flex-col overflow-hidden pointer-events-auto z-10"
        >
          {/* Accent stripe */}
          <div
            className="h-[3px] w-full shrink-0"
            style={{ backgroundColor: activeDossier.accentColor }}
          />

          {activeDossier.kind === 'FACILITY' ? (
            <div className="flex-1 flex flex-col p-3.5 overflow-y-auto">
              <div>
                <p
                  className="text-[10px] font-mono-tech tracking-[0.14em] uppercase"
                  style={{ color: activeDossier.accentColor }}
                >
                  {activeDossier.regionLabel} · {activeDossier.englishSub}
                </p>
                <h2 className="mt-0.5 text-lg font-bold tracking-wide text-[#f7f4eb] pixel-shadow-text">
                  {activeDossier.nodeName}
                </h2>
              </div>

              {/* Crisp pixel-art Outpost diorama (no AI images) */}
              <div className="mt-2.5">
                <BossPortrait
                  kind="FACILITY"
                  bossId={null}
                  alt={activeDossier.nodeName}
                  accentColor={activeDossier.accentColor}
                  revealed={true}
                />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-200">
                {activeDossier.loreDesc}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2 pixel-inset p-2.5 text-xs">
                <div>
                  <span className="block text-[10px] text-slate-400">討伐進捗</span>
                  <span className="font-mono-tech font-bold text-[#ffe066]">
                    {clearedCount} / {bossDossiers.length} 巨像
                  </span>
                </div>
                <div className="border-l-2 border-[#1e273d] pl-2.5">
                  <span className="block text-[10px] text-slate-400">直近の目標</span>
                  <span className="font-bold text-slate-100">古代遺跡（南東）</span>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onOpenGuide}
                  className="pixel-btn w-full flex items-center justify-between px-3 py-2 text-xs text-slate-200 hover:text-white cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-[#66ccff]" />
                    <span>基本操作・戦闘ガイドを確認</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <div
                  aria-disabled="true"
                  className="pixel-inset w-full flex items-center justify-between px-3 py-2 text-xs text-slate-500"
                >
                  <span className="flex items-center gap-2">
                    <Swords className="w-3.5 h-3.5 text-slate-500" />
                    <span>模擬訓練場（チュートリアル）</span>
                  </span>
                  <span className="font-mono-tech text-[10px] text-slate-500">
                    今後実装予定
                  </span>
                </div>
              </div>

              <div className="mt-auto pt-3">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onWalkToNode(1)}
                  className="pixel-btn-gold w-full flex items-center justify-center gap-2 py-2.5 px-4 font-bold text-xs tracking-[0.12em] whitespace-nowrap cursor-pointer"
                >
                  <span>▶ 古代遺跡へ出発</span>
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 bg-black/20">
                    ENTER / →
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col p-3.5 overflow-y-auto">
              {/* Boss Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p
                    className="text-[10px] font-mono-tech tracking-[0.12em] uppercase truncate"
                    style={{ color: activeDossier.accentColor }}
                  >
                    {activeDossier.nodeName} · {activeDossier.regionLabel}
                  </p>
                  <h2 className="mt-0.5 text-base font-bold tracking-wide text-[#f7f4eb] leading-snug pixel-shadow-text">
                    {activeDossier.bossName}
                  </h2>
                  <p className="text-[10px] font-mono-tech tracking-[0.14em] text-slate-400">
                    {activeDossier.englishSub}
                  </p>
                </div>

                {activeRecord?.cleared && (
                  <div className="text-right shrink-0 border-2 border-[#e8b84b] bg-[#1a150a] px-2 py-1">
                    <div className="font-mono-tech text-[11px] font-bold text-[#ffe066]">
                      RANK {activeRecord.rank}
                    </div>
                    <div className="font-mono-tech text-[10px] text-slate-200">
                      {activeRecord.time.toFixed(1)}s
                    </div>
                  </div>
                )}
              </div>

              {/* Live Pixel-Art Boss Portrait (1px-rimmed silhouette -> full pixel boss on attempt >= 1) */}
              <div className="mt-2.5 flex flex-col items-center">
                <BossPortrait
                  kind="BOSS"
                  bossId={activeDossier.bossId}
                  alt={activeDossier.bossName ?? activeDossier.nodeName}
                  accentColor={activeDossier.accentColor}
                  revealed={revealedVisual}
                />
                {!revealedVisual && (
                  <p className="mt-1 text-[10px] text-slate-400 tracking-wide">
                    未遭遇 — 1度の挑戦で巨像の姿が記録される
                  </p>
                )}
              </div>

              {/* Worldbuilding Lore */}
              <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
                {activeDossier.loreDesc}
              </p>

              {/* Progressive Investigation Stats Matrix */}
              <div className="mt-2.5 grid grid-cols-3 gap-1 pixel-inset p-2 text-center">
                <div>
                  <span className="block text-[10px] text-slate-400">挑戦回数</span>
                  <span className="font-mono-tech text-xs font-bold text-slate-100">
                    {attempts} 回
                  </span>
                </div>
                <div className="border-x-2 border-[#1e273d]">
                  <span className="block text-[10px] text-slate-400">最大HP</span>
                  <span
                    className={`font-mono-tech text-xs font-bold ${
                      revealedHp ? 'text-rose-300' : 'text-slate-500'
                    }`}
                  >
                    {revealedHp ? activeDossier.maxHp?.toLocaleString() : '???'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">体幹値</span>
                  <span
                    className={`font-mono-tech text-xs font-bold ${
                      revealedPosture ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {revealedPosture ? activeDossier.postureValue : '???'}
                  </span>
                </div>
              </div>

              {/* Strategy Tip (unlocked at 4 attempts or clear) */}
              <div className="mt-2.5 pixel-inset p-2.5">
                {revealedStrategy ? (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold tracking-wider text-[#66ccff]">
                      ▶ 討伐記録・攻略メモ
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-300">
                      {activeDossier.strategyTip}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>
                      次の挑戦（第{attempts + 1}戦）で
                      <strong className="text-slate-200 font-bold"> {nextUnlockLabel} </strong>
                      が判明
                    </span>
                  </div>
                )}
              </div>

              {/* Launch Controls */}
              <div className="mt-auto pt-2.5 space-y-2">
                <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                  <span>登場演出をスキップ</span>
                  <input
                    type="checkbox"
                    checked={skipIntro}
                    onChange={(e) => onToggleSkipIntro(e.target.checked)}
                    className="accent-[#e8b84b] w-3.5 h-3.5 cursor-pointer"
                  />
                </label>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onLaunchBoss}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-[#070a11] font-bold text-xs tracking-[0.12em] border-2 border-white/75 shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.3),inset_2px_2px_0_rgba(255,255,255,0.45),3px_3px_0_#04060b] hover:brightness-110 active:translate-x-[1px] active:translate-y-[1px] whitespace-nowrap cursor-pointer"
                  style={{ backgroundColor: activeDossier.accentColor }}
                >
                  <span>▶ この巨像に挑む</span>
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 bg-black/20">
                    ENTER / SPACE
                  </span>
                </button>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
