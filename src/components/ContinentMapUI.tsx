import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Lock,
  Map as MapIcon,
  Move,
  Shield,
  Sliders,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  formatDepthRoman,
  formatUnlockRuleProgress,
  getBossDossierByBossId,
  getChildBranchDossiers,
  getNodeDossier,
  isDepthBossDiscovered,
  MAP_NODE_DOSSIERS,
} from '../game/bossDossierData';
import { Const, DEV_ASHURA_P2_ENABLED } from '../game/constants';
import {
  BRANCH_ROUTES,
  CONTINENT_NODES,
  getContinentMinimapCanvas,
  MAIN_NODE_COUNT,
  MAP_H,
  MAP_W,
  ROUTE_SEGMENTS,
} from '../game/continentMap';
import { EngineUISnapshot } from '../game/types';
import { BossPortrait } from './BossPortrait';

interface ContinentMapUIProps {
  snapshot: EngineUISnapshot;
  skipIntro: boolean;
  onWalkToNode: (nodeIndex: number) => void;
  onLaunchBoss: () => void;
  onUnlockDevBoss: (bossId: string, password: string) => boolean;
  onStartTraining: (mode: 'GUIDED' | 'SANDBOX') => void;
  onDismissTrainingPrompt: () => void;
  onLaunchDevAshuraP2?: (withTransition: boolean) => void;
  onGoTitle: () => void;
  onOpenGuide: () => void;
  onToggleMute: () => void;
  onToggleSkipIntro: (next: boolean) => void;
  onHoverNode: (nodeIndex: number | null) => void;
  registerMapCamSync: (cb: ((camX: number, camY: number) => void) | null) => void;
  onPanMap: (dxPixel: number, dyPixel: number) => void;
  onCenterMap: (worldX: number, worldY: number) => void;
  onResetMapFollow: () => void;
}

const MINIMAP_W = 160;
const MINIMAP_H = 90;

export function ContinentMapUI({
  snapshot,
  skipIntro,
  onWalkToNode,
  onLaunchBoss,
  onUnlockDevBoss,
  onStartTraining,
  onDismissTrainingPrompt,
  onLaunchDevAshuraP2,
  onGoTitle,
  onOpenGuide,
  onToggleMute,
  onToggleSkipIntro,
  onHoverNode,
  registerMapCamSync,
  onPanMap,
  onCenterMap,
  onResetMapFollow,
}: ContinentMapUIProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pinLayerRef = useRef<HTMLDivElement | null>(null);
  const pinItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapViewportRef = useRef<HTMLDivElement | null>(null);
  const coordsRef = useRef<HTMLSpanElement | null>(null);
  const minimapDragRef = useRef(false);

  const dragStateRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    totalDist: number;
  }>({ active: false, lastX: 0, lastY: 0, totalDist: 0 });
  const suppressClickRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [manualPan, setManualPan] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(true);
  const [devP2Transition, setDevP2Transition] = useState(true);
  const [inspectedLockedNode, setInspectedLockedNode] = useState<number | null>(null);
  const [devPwOpen, setDevPwOpen] = useState(false);
  const [devPwInput, setDevPwInput] = useState('');
  const [devPwError, setDevPwError] = useState(false);

  const isNodeUnlocked = useCallback(
    (nodeIdx: number) =>
      nodeIdx < MAIN_NODE_COUNT
        ? nodeIdx <= snapshot.unlockedMaxNode
        : snapshot.unlockedBranchNodes.includes(nodeIdx),
    [snapshot.unlockedMaxNode, snapshot.unlockedBranchNodes]
  );

  const bossDossiers = MAP_NODE_DOSSIERS.filter((d) => d.kind === 'BOSS');
  const mainBossDossiers = bossDossiers.filter((d) => !d.isBranch);
  const branchBossDossiers = bossDossiers.filter(
    (d) => d.isBranch && isDepthBossDiscovered(d, snapshot.records)
  );
  const mainClearedCount = mainBossDossiers.filter(
    (d) => d.bossId && snapshot.records[d.bossId]?.cleared
  ).length;
  const branchClearedCount = branchBossDossiers.filter(
    (d) => d.bossId && snapshot.records[d.bossId]?.cleared
  ).length;

  const displayedNodeIndex =
    inspectedLockedNode !== null &&
    !isNodeUnlocked(inspectedLockedNode) &&
    isDepthBossDiscovered(getNodeDossier(inspectedLockedNode), snapshot.records)
      ? inspectedLockedNode
      : snapshot.currentMapNode;
  const activeDossier = getNodeDossier(displayedNodeIndex);
  const activeIsUnlocked = isNodeUnlocked(activeDossier.nodeIndex);
  const isActiveDevLocked = Boolean(
    activeDossier.devLockPassword &&
      activeDossier.bossId &&
      !snapshot.devUnlockedBossIds.includes(activeDossier.bossId)
  );
  const hideDossier = snapshot.isMoving || snapshot.isUnlockAnimating;

  const activeRecord = activeDossier.bossId
    ? snapshot.records[activeDossier.bossId]
    : undefined;
  const attempts = activeRecord?.attempts ?? (activeRecord?.cleared ? 4 : 0);

  const revealedVisual = activeIsUnlocked && attempts >= 1;
  const revealedHp = activeIsUnlocked && attempts >= 2;
  const revealedPosture = activeIsUnlocked && attempts >= 3;
  const revealedStrategy = activeIsUnlocked && (attempts >= 4 || Boolean(activeRecord?.cleared));

  const nextUnlockLabel =
    attempts === 0
      ? '巨像の姿（視覚記録）'
      : attempts === 1
        ? '最大HP'
        : attempts === 2
          ? '体幹値'
          : '詳細攻略メモ';

  // Reset manualPan hint & locked preview when walking starts or player lands on another node
  useEffect(() => {
    if (snapshot.isMoving) {
      setManualPan(false);
      setInspectedLockedNode(null);
      setDevPwOpen(false);
      setDevPwInput('');
      setDevPwError(false);
    }
  }, [snapshot.isMoving]);

  useEffect(() => {
    setInspectedLockedNode(null);
    setDevPwOpen(false);
    setDevPwInput('');
    setDevPwError(false);
  }, [snapshot.currentMapNode]);

  // Paint crisp pixel minimap canvas whenever progression or selected node changes
  useEffect(() => {
    if (!minimapOpen) return;
    const mc = minimapCanvasRef.current;
    if (!mc) return;
    const ctx = mc.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const base = getContinentMinimapCanvas();
    ctx.clearRect(0, 0, MINIMAP_W, MINIMAP_H);
    ctx.drawImage(base, 0, 0, MINIMAP_W, MINIMAP_H);

    // Soft radial mist shroud over locked regions on minimap (skip undiscovered branches)
    for (let i = 0; i < CONTINENT_NODES.length; i++) {
      if (CONTINENT_NODES[i].isBranch && !isDepthBossDiscovered(getNodeDossier(i), snapshot.records)) {
        continue;
      }
      if (!isNodeUnlocked(i)) {
        const nx = Math.round((CONTINENT_NODES[i].x / MAP_W) * MINIMAP_W);
        const ny = Math.round((CONTINENT_NODES[i].y / MAP_H) * MINIMAP_H);
        const isBranch = Boolean(CONTINENT_NODES[i].isBranch);
        const grad = ctx.createRadialGradient(nx, ny, 2, nx, ny, isBranch ? 14 : 22);
        grad.addColorStop(0, isBranch ? 'rgba(13, 27, 48, 0.65)' : 'rgba(7, 10, 19, 0.85)');
        grad.addColorStop(0.6, isBranch ? 'rgba(13, 27, 48, 0.35)' : 'rgba(7, 10, 19, 0.55)');
        grad.addColorStop(1, 'rgba(7, 10, 19, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(nx, ny, isBranch ? 14 : 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw unlocked main route lines cleanly
    for (let r = 0; r < ROUTE_SEGMENTS.length; r++) {
      if (r + 1 > snapshot.unlockedMaxNode) continue;
      const pts = ROUTE_SEGMENTS[r];
      ctx.strokeStyle = 'rgba(232, 184, 75, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let p = 0; p < pts.length; p++) {
        const sx = (pts[p].x / MAP_W) * MINIMAP_W;
        const sy = (pts[p].y / MAP_H) * MINIMAP_H;
        if (p === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Draw discovered branch route lines cleanly
    for (const edge of BRANCH_ROUTES) {
      const edgeDossier = getNodeDossier(edge.toNode);
      if (!isDepthBossDiscovered(edgeDossier, snapshot.records)) continue;
      const unlockedBranch = isNodeUnlocked(edge.toNode);
      ctx.save();
      ctx.globalAlpha = unlockedBranch ? 0.85 : 0.32;
      ctx.strokeStyle = edge.accentColor || edgeDossier.accentColor || '#66eeff';
      ctx.setLineDash(unlockedBranch ? [] : [2, 2]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let p = 0; p < edge.points.length; p++) {
        const sx = (edge.points[p].x / MAP_W) * MINIMAP_W;
        const sy = (edge.points[p].y / MAP_H) * MINIMAP_H;
        if (p === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw crisp node beacons on minimap
    for (let i = 0; i < CONTINENT_NODES.length; i++) {
      const geo = CONTINENT_NODES[i];
      const dossier = getNodeDossier(geo.nodeIndex);
      if (geo.isBranch && !isDepthBossDiscovered(dossier, snapshot.records)) continue;
      const isUnlocked = isNodeUnlocked(geo.nodeIndex);
      const isCurrent = displayedNodeIndex === geo.nodeIndex;
      const isCleared = Boolean(dossier.bossId && snapshot.records[dossier.bossId]?.cleared);
      const nx = Math.round((geo.x / MAP_W) * MINIMAP_W);
      const ny = Math.round((geo.y / MAP_H) * MINIMAP_H);

      if (isCurrent) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(nx - 3, ny - 3, 6, 6);
      } else {
        ctx.fillStyle = '#05070d';
        ctx.fillRect(nx - 2, ny - 2, 5, 5);
      }

      ctx.fillStyle = !isUnlocked
        ? geo.isBranch
          ? '#4b86a6'
          : '#3b4663'
        : isCleared
          ? '#ffe066'
          : dossier.accentColor;
      ctx.fillRect(nx - 1, ny - 1, 3, 3);
    }
  }, [minimapOpen, isNodeUnlocked, displayedNodeIndex, snapshot.unlockedMaxNode, snapshot.records]);

  // 60fps zero-rerender DOM sync between 960x540 map camera, pins, minimap frame, & coordinates
  useEffect(() => {
    const syncPins = (camX: number, camY: number) => {
      const layer = pinLayerRef.current;
      if (layer) {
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
      }

      const mmBox = minimapViewportRef.current;
      if (mmBox) {
        const leftPct = (camX / MAP_W) * 100;
        const topPct = (camY / MAP_H) * 100;
        mmBox.style.left = `${leftPct}%`;
        mmBox.style.top = `${topPct}%`;
      }

      if (coordsRef.current) {
        const centerX = Math.round(camX + Const.PW * 0.5)
          .toString()
          .padStart(3, '0');
        const centerY = Math.round(camY + Const.PH * 0.5)
          .toString()
          .padStart(3, '0');
        coordsRef.current.textContent = `POS ${centerX}·${centerY}`;
      }
    };

    registerMapCamSync(syncPins);
    return () => registerMapCamSync(null);
  }, [registerMapCamSync, hideDossier, minimapOpen]);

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

  const panFromMinimapPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const fracX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const fracY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setManualPan(true);
    onCenterMap(fracX * MAP_W, fracY * MAP_H);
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
      {/* Subtle non-blocking cartographic atlas edge frame & corner brackets */}
      <div className="pointer-events-none absolute inset-x-2 top-13 bottom-2 z-0 border border-[#243659]/55">
        <div className="absolute -top-px -left-px w-3 h-3 border-t-2 border-l-2 border-[#e8b84b]/65" />
        <div className="absolute -top-px -right-px w-3 h-3 border-t-2 border-r-2 border-[#e8b84b]/65" />
        <div className="absolute -bottom-px -left-px w-3 h-3 border-b-2 border-l-2 border-[#e8b84b]/65" />
        <div className="absolute -bottom-px -right-px w-3 h-3 border-b-2 border-r-2 border-[#e8b84b]/65" />
      </div>

      {/* 200% x 200% interactive pin overlay translated 1:1 with the 960x540 continent map */}
      <div
        ref={pinLayerRef}
        className="absolute left-0 top-0 pointer-events-none will-change-transform"
        style={{ width: '200%', height: '200%' }}
      >
        {CONTINENT_NODES.map((geo, idx) => {
          const dossier = getNodeDossier(geo.nodeIndex);
          if (geo.isBranch && !isDepthBossDiscovered(dossier, snapshot.records)) {
            return null;
          }
          const isUnlockingHidden =
            snapshot.isUnlockAnimating && snapshot.unlockTargetNode === geo.nodeIndex;
          const isUnlocked = isNodeUnlocked(geo.nodeIndex) && !isUnlockingHidden;
          const isInspectableLocked = Boolean(geo.isBranch && !isUnlocked && !isUnlockingHidden);
          const isCurrent =
            !snapshot.isMoving && displayedNodeIndex === geo.nodeIndex;
          const rec = dossier.bossId ? snapshot.records[dossier.bossId] : undefined;
          const isCleared = Boolean(rec?.cleared);
          const labelAbove = Boolean(geo.labelAbove);
          const nodeTag =
            geo.nodeIndex === 0
              ? 'BASE'
              : dossier.depth && dossier.depth > 1
                ? `深${formatDepthRoman(dossier.depth)}`
                : `0${geo.nodeIndex}`;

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
                onMouseEnter={() =>
                  onHoverNode(isUnlocked || isInspectableLocked ? geo.nodeIndex : null)
                }
                onMouseLeave={() => onHoverNode(null)}
                onClick={() => {
                  if (suppressClickRef.current || snapshot.isUnlockAnimating) return;
                  if (isUnlocked) {
                    setManualPan(false);
                    setInspectedLockedNode(null);
                    onWalkToNode(geo.nodeIndex);
                  } else if (isInspectableLocked) {
                    setInspectedLockedNode(geo.nodeIndex);
                    setManualPan(true);
                    onCenterMap(geo.x, geo.y);
                  }
                }}
                disabled={(!isUnlocked && !isInspectableLocked) || snapshot.isUnlockAnimating}
                aria-label={
                  isUnlocked
                    ? `${dossier.nodeName}へ移動`
                    : isInspectableLocked
                      ? `${dossier.nodeName}の解放条件を確認`
                      : `${dossier.nodeName}（未解放）`
                }
                className={`group relative w-12 h-12 flex items-center justify-center focus:outline-none ${
                  isUnlocked || isInspectableLocked ? 'cursor-pointer' : 'cursor-not-allowed'
                }`}
              >
                {/* Cartographic Node Plaque with pointer stem */}
                <span
                  className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 text-[11px] font-bold tracking-wide border-2 flex items-center gap-1.5 pixel-shadow-text transition-colors ${
                    labelAbove ? '-top-7' : 'top-10'
                  } ${
                    isInspectableLocked
                      ? isCurrent
                        ? 'bg-[#081322]/90 text-[#9ceeff] border-[#66eeff]'
                        : 'bg-[#08111f]/80 border-[#346888]/80 text-[#7fc4db] hover:border-[#66eeff] hover:text-white'
                      : !isUnlocked
                        ? 'bg-[#070a13]/95 border-[#252e47] text-slate-500'
                        : isCurrent
                          ? 'bg-[#0c1324] text-white shadow-[3px_3px_0_#04060b]'
                          : 'bg-[#090e1a]/95 border-[#394869] text-slate-200 group-hover:border-[#8fa8db] group-hover:text-white shadow-[2px_2px_0_#04060b]'
                  }`}
                  style={
                    isUnlocked && isCurrent
                      ? { borderColor: dossier.accentColor }
                      : isInspectableLocked && isCurrent
                        ? { borderColor: dossier.accentColor, color: dossier.accentColor }
                        : undefined
                  }
                >
                  {/* Tiny pointer stem connecting plaque to landmark */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-1/2 -translate-x-1/2 w-[2px] h-[6px] ${
                      labelAbove ? '-bottom-[6px]' : '-top-[6px]'
                    }`}
                    style={{
                      backgroundColor: isInspectableLocked
                        ? isCurrent
                          ? dossier.accentColor
                          : '#346888'
                        : !isUnlocked
                          ? '#252e47'
                          : isCurrent
                            ? dossier.accentColor
                            : '#394869',
                    }}
                  />

                  {isInspectableLocked ? (
                    <>
                      <Lock className="w-2.5 h-2.5 shrink-0" style={{ color: dossier.accentColor }} />
                      <span className="font-mono-tech text-[9px]" style={{ color: dossier.accentColor }}>
                        {nodeTag}
                      </span>
                      <span className="text-[10px]">霧封印</span>
                    </>
                  ) : !isUnlocked ? (
                    <>
                      <Lock className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                      <span className="text-[10px] tracking-wider">封印領域</span>
                    </>
                  ) : (
                    <>
                      <span
                        className="font-mono-tech text-[9px] px-1 py-0 leading-tight bg-black/40 border border-white/10"
                        style={{ color: dossier.accentColor }}
                      >
                        {nodeTag}
                      </span>
                      <span>{dossier.nodeName}</span>
                      {isCleared && rec && (
                        <span className="font-mono-tech text-[10px] text-[#ffe066] flex items-center gap-0.5">
                          <Check className="w-2.5 h-2.5 shrink-0" />
                          <span>{rec.rank}</span>
                        </span>
                      )}
                    </>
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
              {mainClearedCount}/{mainBossDossiers.length}
            </strong>
            {branchBossDossiers.length > 0 && (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-[#66eeff]">
                  深層 {branchClearedCount}/{branchBossDossiers.length}
                </span>
              </>
            )}
          </div>

          <span
            ref={coordsRef}
            className="hidden xl:inline-block font-mono-tech text-[10px] text-[#7ea1d6] tracking-wider shrink-0"
          >
            POS 000·198
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1">
            <Move className="w-3 h-3 text-[#66ccff]" />
            <span>ドラッグで地図探索</span>
          </span>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setMinimapOpen((v) => !v)}
            className="pixel-btn flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {minimapOpen ? (
              <EyeOff className="w-3.5 h-3.5 text-[#e8b84b]" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-[#e8b84b]" />
            )}
            <span className="hidden sm:inline">{minimapOpen ? '広域図OFF' : '広域図ON'}</span>
          </button>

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

      {/* First-time non-blocking inline training prompt at Frontline Fortress */}
      {!snapshot.trainingCompleted && !snapshot.trainingPromptDismissed && !hideDossier && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="animate-panel-reveal pixel-panel absolute left-3.5 top-14 z-10 max-w-[356px] overflow-hidden pointer-events-auto"
        >
          <div className="h-[3px] w-full bg-[#e8b84b]" />
          <div className="p-2.5 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#ffe066] shrink-0" />
                <span className="text-xs font-bold tracking-wide text-[#ffe066] pixel-shadow-text">
                  討伐団教官からの案内
                </span>
              </div>
              <button
                type="button"
                aria-label="案内を閉じる"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onDismissTrainingPrompt}
                className="text-slate-400 hover:text-white cursor-pointer p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-200">
              巨像へ挑む前に、模擬訓練場でジャストパリィ・三色予兆の見極め・立体機動を教官と稽古できます。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onStartTraining('GUIDED')}
                className="pixel-btn-gold flex-1 py-1.5 px-2.5 text-[11px] font-bold tracking-wide whitespace-nowrap cursor-pointer"
              >
                ▶ 模擬訓練場へ進む
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onDismissTrainingPrompt}
                className="pixel-btn py-1.5 px-2.5 text-[11px] text-slate-300 hover:text-white whitespace-nowrap cursor-pointer"
              >
                今はスキップ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-left Interactive Minimap + Quick-Select Waypoint Strip + Camera Recenter */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute left-3.5 bottom-3 z-10 flex flex-col items-start gap-2 max-w-[calc(100%-390px)]"
      >
        {minimapOpen && !hideDossier && (
          <div className="pixel-panel-dark p-1.5 hidden sm:flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="flex items-center gap-1 font-mono-tech text-[9px] tracking-[0.12em] text-[#e8b84b]">
                <MapIcon className="w-2.5 h-2.5" />
                <span>ATLAS RADAR</span>
              </span>
              <span className="text-[9px] text-slate-400">クリックで移動</span>
            </div>
            <div className="relative w-[160px] h-[90px] border border-[#2d3b5c] bg-[#050914] overflow-hidden">
              <canvas
                ref={minimapCanvasRef}
                width={MINIMAP_W}
                height={MINIMAP_H}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  minimapDragRef.current = true;
                  panFromMinimapPointer(e);
                }}
                onPointerMove={(e) => {
                  if (!minimapDragRef.current) return;
                  panFromMinimapPointer(e);
                }}
                onPointerUp={() => {
                  minimapDragRef.current = false;
                }}
                onPointerCancel={() => {
                  minimapDragRef.current = false;
                }}
                className="w-full h-full block pixel-canvas cursor-crosshair"
              />
              {/* Real-time 50%x50% camera viewport frame */}
              <div
                ref={minimapViewportRef}
                className="pointer-events-none absolute border border-[#ffe066] bg-[#ffe066]/10 shadow-[0_0_0_1px_rgba(4,6,12,0.85)]"
                style={{
                  width: `${(Const.PW / MAP_W) * 100}%`,
                  height: `${(Const.PH / MAP_H) * 100}%`,
                  left: '0%',
                  top: '36%',
                }}
              />
            </div>
          </div>
        )}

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
            <div className="pixel-panel-dark p-1 flex flex-wrap items-center gap-1">
              {CONTINENT_NODES.slice(0, MAIN_NODE_COUNT).map((geo, idx) => {
                const dossier = getNodeDossier(geo.nodeIndex);
                const isUnlocked = isNodeUnlocked(idx);
                const isCurrent = displayedNodeIndex === idx;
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
                      setInspectedLockedNode(null);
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
                    <span>{isUnlocked ? (dossier.shortLabel ?? dossier.nodeName) : '???'}</span>
                    {isCleared && <Check className="w-2.5 h-2.5 text-[#ffe066]" />}
                  </button>
                );
              })}

              {/* Depth branch quick chips (hidden until Elder Core cleared) */}
              {CONTINENT_NODES.slice(MAIN_NODE_COUNT).map((geo) => {
                const dossier = getNodeDossier(geo.nodeIndex);
                if (!isDepthBossDiscovered(dossier, snapshot.records)) {
                  return null;
                }
                const isUnlocked = isNodeUnlocked(geo.nodeIndex);
                const parentUnlocked =
                  geo.parentNodeIndex !== undefined ? isNodeUnlocked(geo.parentNodeIndex) : true;
                const isCurrent = displayedNodeIndex === geo.nodeIndex;
                const isCleared = Boolean(
                  dossier.bossId && snapshot.records[dossier.bossId]?.cleared
                );
                return (
                  <button
                    key={geo.nodeIndex}
                    type="button"
                    disabled={snapshot.isUnlockAnimating}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (isUnlocked) {
                        setManualPan(false);
                        setInspectedLockedNode(null);
                        onWalkToNode(geo.nodeIndex);
                      } else {
                        setInspectedLockedNode(geo.nodeIndex);
                        setManualPan(true);
                        onCenterMap(geo.x, geo.y);
                      }
                    }}
                    className={`px-2 py-1 text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                      !isUnlocked
                        ? isCurrent
                          ? 'bg-[#0b1726] text-white'
                          : 'bg-[#08101c] border-[#2a4d69] text-[#6aaac4] hover:border-[#66eeff] hover:text-white'
                        : isCurrent
                          ? 'bg-[#12263a] text-white'
                          : 'bg-[#0b1826] border-[#2b5876] text-[#9ceeff] hover:border-[#66eeff] hover:text-white'
                    }`}
                    style={
                      isCurrent
                        ? { borderColor: dossier.accentColor }
                        : isUnlocked
                          ? { color: dossier.accentColor }
                          : undefined
                    }
                  >
                    {!isUnlocked && <Lock className="w-2.5 h-2.5" />}
                    <span>
                      {isUnlocked || parentUnlocked
                        ? (dossier.shortLabel ?? `${dossier.nodeName}·深${formatDepthRoman(dossier.depth)}`)
                        : `深${formatDepthRoman(dossier.depth)}·???`}
                    </span>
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
                  setInspectedLockedNode(null);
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

              <div className="mt-3 grid grid-cols-2 gap-3 pixel-inset p-2.5 text-xs">
                <div>
                  <span className="block text-[10px] text-slate-400">討伐進捗</span>
                  <span className="font-mono-tech font-bold text-[#ffe066]">
                    {mainClearedCount} / {mainBossDossiers.length} 巨像
                  </span>
                  {branchBossDossiers.length > 0 && (
                    <span className="block font-mono-tech text-[10px] text-[#66eeff]">
                      深層 {branchClearedCount} / {branchBossDossiers.length}
                    </span>
                  )}
                </div>
                <div>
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

                {snapshot.trainingCompleted ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] text-emerald-300 px-0.5">
                      <span className="flex items-center gap-1 font-bold">
                        <Check className="w-3 h-3 shrink-0" />
                        <span>模擬訓練 修了済み · 自由練習開放</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onStartTraining('GUIDED')}
                        className="pixel-btn flex items-center justify-center gap-1.5 px-2 py-2 text-[11px] font-bold text-slate-200 hover:text-white whitespace-nowrap cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5 text-[#ffe066] shrink-0" />
                        <span>段階訓練 (7課題)</span>
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onStartTraining('SANDBOX')}
                        className="pixel-btn flex items-center justify-center gap-1.5 px-2 py-2 text-[11px] font-bold text-[#66ccff] border-[#4b8ec2] hover:text-white whitespace-nowrap cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5 text-[#66ccff] shrink-0" />
                        <span>▶ 自由練習モード</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onStartTraining('GUIDED')}
                    className="pixel-btn w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-[#ffe066] border-[#a88232] hover:border-[#ffe066] hover:text-white cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Swords className="w-3.5 h-3.5 text-[#ffe066]" />
                      <span>▶ 模擬訓練場に入る（全7課題）</span>
                    </span>
                    <span className="font-mono-tech text-[10px] text-slate-300">
                      基礎〜奥義
                    </span>
                  </button>
                )}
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
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p
                      className="text-[10px] font-mono-tech tracking-[0.12em] uppercase truncate"
                      style={{ color: activeDossier.accentColor }}
                    >
                      {activeDossier.nodeName} · {activeDossier.regionLabel}
                    </p>
                    {activeDossier.depth && (
                      <span
                        className="px-1.5 py-0 text-[9px] font-bold border bg-black/50 shrink-0"
                        style={{
                          borderColor: activeDossier.accentColor,
                          color: activeDossier.accentColor,
                        }}
                      >
                        深度{formatDepthRoman(activeDossier.depth)}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-0.5 text-base font-bold tracking-wide text-[#f7f4eb] leading-snug pixel-shadow-text">
                    {activeIsUnlocked
                      ? activeDossier.bossName
                      : (activeDossier.lockedTitle ?? `？？？·深度${formatDepthRoman(activeDossier.depth)}の巨像`)}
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
                {!activeIsUnlocked ? (
                  <p className="mt-1 text-[10px] text-[#7fc4db] tracking-wide">
                    霧に閉ざされた深層領域 — 解放条件の達成で道が開通
                  </p>
                ) : !revealedVisual ? (
                  <p className="mt-1 text-[10px] text-slate-400 tracking-wide">
                    未遭遇 — 1度の挑戦で巨像の姿が記録される
                  </p>
                ) : null}
              </div>

              {!activeIsUnlocked && activeDossier.unlockRule?.type === 'BOSS_CONDITION' ? (
                (() => {
                  const prereq = getBossDossierByBossId(activeDossier.unlockRule.prereqBossId);
                  const prereqNode = prereq?.nodeIndex ?? activeDossier.parentNodeIndex ?? 1;
                  const prereqDepthRoman = formatDepthRoman(prereq?.depth);
                  const prereqProgress = formatUnlockRuleProgress(activeDossier.unlockRule, snapshot.records);
                  return (
                    <div className="mt-2.5 space-y-2.5 flex-1 flex flex-col">
                      <p className="text-xs leading-relaxed text-slate-300">
                        {activeDossier.lockedDesc ??
                          `濃霧の奥に未知の巨像の気配が揺らいでいる。まだ道は繋がっていないが、${prereq ? `${prereq.nodeName}（深度${prereqDepthRoman}）` : `深度${prereqDepthRoman}`}での解放条件を満たすことで封印が解かれるようだ。`}
                      </p>

                      <div className="pixel-inset border border-[#346888] bg-[#07111e]/90 p-2.5 space-y-1.5">
                        <div
                          className="flex items-center gap-1.5 text-[11px] font-bold"
                          style={{ color: activeDossier.accentColor }}
                        >
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>解放条件</span>
                        </div>
                        <p className="text-xs font-bold text-white leading-snug">
                          {activeDossier.unlockRule.label}
                        </p>
                        <div className="text-[11px] text-slate-300 pt-1 border-t border-[#1e2d44] flex items-center justify-between gap-2">
                          <span className="truncate">
                            現在の{prereq?.nodeName ?? `深度${prereqDepthRoman}`}戦績
                          </span>
                          <span className="font-mono-tech font-bold text-[#ffe066] shrink-0">
                            {prereqProgress}
                          </span>
                        </div>
                      </div>

                      <div className="mt-auto pt-2.5 space-y-2">
                        {snapshot.currentMapNode !== prereqNode ? (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setManualPan(false);
                              setInspectedLockedNode(null);
                              onWalkToNode(prereqNode);
                            }}
                            className="pixel-btn-gold w-full flex items-center justify-center gap-2 py-2.5 px-4 font-bold text-xs tracking-[0.1em] whitespace-nowrap cursor-pointer"
                          >
                            <span>
                              ▶ {prereq?.nodeName ?? '前提領域'}（深度{prereqDepthRoman}）へ移動
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setInspectedLockedNode(null);
                              onResetMapFollow();
                            }}
                            className="pixel-btn w-full flex items-center justify-center gap-2 py-2 px-4 text-xs font-bold border-[#346888] cursor-pointer"
                            style={{ color: activeDossier.accentColor }}
                          >
                            <span>深度{prereqDepthRoman}の戦備に戻る</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <>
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
                    <div className="border-x border-[#1e273d]">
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

                  {/* Shortcut to child Depth branches / parent Depth node */}
                  {getChildBranchDossiers(activeDossier.nodeIndex)
                    .filter((branch) => isDepthBossDiscovered(branch, snapshot.records))
                    .map((branch) => {
                      const branchUnlocked = isNodeUnlocked(branch.nodeIndex);
                    const branchDepthRoman = formatDepthRoman(branch.depth);
                    return (
                      <button
                        key={branch.nodeIndex}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          if (branchUnlocked) {
                            setManualPan(false);
                            onWalkToNode(branch.nodeIndex);
                          } else {
                            const branchGeo = CONTINENT_NODES[branch.nodeIndex];
                            setInspectedLockedNode(branch.nodeIndex);
                            setManualPan(true);
                            if (branchGeo) onCenterMap(branchGeo.x, branchGeo.y);
                          }
                        }}
                        className="mt-2 w-full pixel-btn flex items-center justify-between px-2.5 py-1.5 text-[11px] border-[#346888] hover:text-white cursor-pointer"
                        style={{ color: branch.accentColor }}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          {!branchUnlocked && (
                            <Lock className="w-3 h-3 shrink-0" style={{ color: branch.accentColor }} />
                          )}
                          <span className="truncate">
                            {branchUnlocked
                              ? `▶ 深度${branchDepthRoman}：${branch.nodeName}へ進む`
                              : `深度${branchDepthRoman}：${branch.nodeName}の解放条件を確認`}
                          </span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    );
                  })}

                  {activeDossier.isBranch && activeDossier.parentNodeIndex !== null && (() => {
                    const parentDossier = getNodeDossier(activeDossier.parentNodeIndex);
                    return (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setManualPan(false);
                          onWalkToNode(activeDossier.parentNodeIndex!);
                        }}
                        className="mt-2 w-full pixel-btn flex items-center justify-between px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                      >
                        <span>
                          ◀{' '}
                          {parentDossier.depth
                            ? `深度${formatDepthRoman(parentDossier.depth)}（${parentDossier.nodeName}）`
                            : parentDossier.nodeName}
                          へ戻る
                        </span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    );
                  })()}

                  {/* Launch Controls */}
                  <div className="mt-auto pt-2.5 space-y-2">
                    {/* DEV_ONLY: Removable Phase 2 test box for Dark Ashura balance tuning */}
                    {DEV_ASHURA_P2_ENABLED && activeDossier.bossId === 'ashura' && onLaunchDevAshuraP2 && (
                      <div className="pixel-inset border border-dashed border-[#ff3388]/65 bg-[#15081d]/90 p-2 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tech text-[10px] font-bold tracking-wider text-[#ff77bb]">
                            [DEV] 第2形態テスト
                          </span>
                          <span className="text-[10px] text-slate-400">記録保存なし</span>
                        </div>
                        <label className="flex items-center justify-between text-[11px] text-slate-200 cursor-pointer">
                          <span>第2形態 変身演出を再生</span>
                          <input
                            type="checkbox"
                            checked={devP2Transition}
                            onChange={(e) => setDevP2Transition(e.target.checked)}
                            className="accent-[#ff3388] w-3.5 h-3.5 cursor-pointer"
                          />
                        </label>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => onLaunchDevAshuraP2(devP2Transition)}
                          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 bg-[#7c1d52] hover:bg-[#9d2468] text-white font-bold text-[11px] tracking-[0.08em] border border-[#ff77bb]/80 shadow-[2px_2px_0_#04060b] active:translate-x-[1px] active:translate-y-[1px] whitespace-nowrap cursor-pointer"
                        >
                          <span>▶ P2直行テスト開始</span>
                          <span className="font-mono-tech text-[9px] px-1 py-0.5 bg-black/30 text-[#ffd1e8]">
                            {devP2Transition ? '演出あり' : '即戦闘'}
                          </span>
                        </button>
                      </div>
                    )}

                    {isActiveDevLocked && activeDossier.bossId ? (
                      <div className="space-y-2">
                        {devPwOpen && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!activeDossier.bossId) return;
                              const ok = onUnlockDevBoss(activeDossier.bossId, devPwInput);
                              if (ok) {
                                setDevPwOpen(false);
                                setDevPwInput('');
                                setDevPwError(false);
                              } else {
                                setDevPwError(true);
                              }
                            }}
                            className="pixel-inset border border-[#346888] bg-[#07111e]/95 p-2 space-y-1.5"
                          >
                            <div className="flex items-center justify-between text-[10px] text-slate-300">
                              <span className="flex items-center gap-1 font-bold text-[#9ceeff]">
                                <Lock className="w-3 h-3" />
                                <span>開発者パスワード入力</span>
                              </span>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setDevPwOpen(false);
                                  setDevPwInput('');
                                  setDevPwError(false);
                                }}
                                className="text-slate-400 hover:text-white cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="password"
                                inputMode="numeric"
                                autoFocus
                                value={devPwInput}
                                onChange={(e) => {
                                  setDevPwInput(e.target.value);
                                  if (devPwError) setDevPwError(false);
                                }}
                                onKeyDown={(e) => e.stopPropagation()}
                                placeholder="パスワードを入力"
                                className="flex-1 min-w-0 bg-[#050a14] border border-[#2d4666] focus:border-[#66eeff] px-2 py-1 text-xs font-mono-tech text-white outline-none"
                              />
                              <button
                                type="submit"
                                className="pixel-btn px-2.5 py-1 text-[11px] font-bold text-[#66eeff] border-[#346888] hover:text-white shrink-0 cursor-pointer"
                              >
                                解除
                              </button>
                            </div>
                            {devPwError && (
                              <p className="text-[10px] text-rose-400">
                                パスワードが違います
                              </p>
                            )}
                          </form>
                        )}

                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setDevPwOpen((v) => !v);
                            setDevPwError(false);
                          }}
                          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#101829] hover:bg-[#162238] text-slate-300 font-bold text-xs tracking-[0.12em] border-2 border-[#344666] shadow-[3px_3px_0_#04060b] active:translate-x-[1px] active:translate-y-[1px] whitespace-nowrap cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5 text-[#7fc4db]" />
                          <span>開発中 未解放</span>
                          <span className="font-mono-tech text-[10px] px-1.5 py-0.5 bg-black/40 text-[#7fc4db]">
                            PASS
                          </span>
                        </button>
                      </div>
                    ) : (
                      <>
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
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
