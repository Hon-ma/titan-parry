import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Lock,
  Shield,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MAP_NODE_DOSSIERS } from '../game/bossDossierData';
import { CONTINENT_NODES } from '../game/continentMap';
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
}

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
}: ContinentMapUIProps) {
  const bossDossiers = MAP_NODE_DOSSIERS.filter((d) => d.kind === 'BOSS');
  const clearedCount = bossDossiers.filter(
    (d) => d.bossId && snapshot.records[d.bossId]?.cleared
  ).length;

  const activeDossier = MAP_NODE_DOSSIERS[snapshot.currentMapNode] ?? MAP_NODE_DOSSIERS[0];
  const hideDossier = snapshot.isMoving || snapshot.isUnlockAnimating;

  const activeRecord = activeDossier.bossId
    ? snapshot.records[activeDossier.bossId]
    : undefined;
  const attempts =
    activeRecord?.attempts ?? (activeRecord?.cleared ? 4 : 0);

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

  return (
    <div className="absolute inset-0 z-20 pointer-events-none select-none">
      {/* Top expedition HUD strip */}
      <header className="h-11 px-4 bg-[#060912]/80 backdrop-blur-sm border-b border-white/10 flex items-center justify-between pointer-events-auto">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onGoTitle}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white border border-white/15 hover:border-white/35 rounded-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>タイトル</span>
            <span className="font-mono-tech text-[10px] text-slate-400">ESC</span>
          </button>

          <div className="h-4 w-px bg-white/15" />

          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#e8b84b]" />
            <span className="font-display text-xs sm:text-sm tracking-[0.14em] text-[#f4f6fb]">
              大陸討伐地図
            </span>
          </div>

          <span className="hidden sm:inline text-xs font-mono-tech text-slate-400">
            · 撃破 <strong className="text-[#e8b84b]">{clearedCount}</strong> / {bossDossiers.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onOpenGuide}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-200 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/15 rounded-sm transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#66ccff]" />
            <span>操作ガイド</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleMute}
            aria-label={snapshot.muted ? '音声をオンにする' : '音声をミュートする'}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-200 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/15 rounded-sm transition-colors cursor-pointer"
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

      {/* Interactive map node pins & crisp labels aligned over pixel landmarks */}
      <div className="absolute inset-0 pointer-events-none">
        {CONTINENT_NODES.map((geo) => {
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
              style={{ left: `${geo.pctX}%`, top: `${geo.pctY}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
            >
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => onHoverNode(isUnlocked ? geo.nodeIndex : null)}
                onMouseLeave={() => onHoverNode(null)}
                onClick={() => {
                  if (isUnlocked && !snapshot.isUnlockAnimating) {
                    onWalkToNode(geo.nodeIndex);
                  }
                }}
                disabled={!isUnlocked || snapshot.isUnlockAnimating}
                aria-label={
                  isUnlocked
                    ? `${dossier.nodeName}へ移動`
                    : `${dossier.nodeName}（未解放）`
                }
                className={`group relative w-12 h-12 flex items-center justify-center focus:outline-none ${
                  isUnlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                }`}
              >
                <span
                  className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 text-[10px] sm:text-[11px] font-medium tracking-wide rounded-sm border transition-all flex items-center gap-1 ${
                    labelAbove ? '-top-5' : 'top-9'
                  } ${
                    !isUnlocked
                      ? 'bg-[#070a13]/75 border-white/10 text-slate-500'
                      : isCurrent
                        ? 'bg-[#070b14]/95 text-white shadow-lg'
                        : 'bg-[#070b14]/85 border-white/20 text-slate-200 group-hover:border-white/50 group-hover:text-white'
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
                    <Check className="w-3 h-3 text-[#e8b84b] shrink-0" />
                  )}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom-left travel/unlock status or navigation cue (clear of right dossier) */}
      <div className="absolute left-4 bottom-3 z-10 pointer-events-none">
        {snapshot.isUnlockAnimating ? (
          <div className="px-3.5 py-2 bg-[#080d18]/90 border border-[#e8b84b]/60 rounded-sm text-xs text-[#ffe088] font-medium tracking-wider shadow-lg">
            新ルート開通 — 未知の領域が大陸地図に刻まれた
          </div>
        ) : snapshot.isMoving ? (
          <div className="px-3.5 py-2 bg-[#080d18]/85 border border-white/15 rounded-sm text-xs text-slate-200 tracking-wider">
            街道を移動中…
          </div>
        ) : (
          <div className="px-3 py-1.5 bg-[#060912]/75 border border-white/10 rounded-sm text-[11px] text-slate-300/90 backdrop-blur-sm">
            <kbd className="font-mono-tech text-[#e8b84b]">← / →</kbd> または拠点クリックで移動 ·{' '}
            <kbd className="font-mono-tech text-[#e8b84b]">Enter</kbd> 決定 ·{' '}
            <kbd className="font-mono-tech text-slate-400">Esc</kbd> 戻る
          </div>
        )}
      </div>

      {/* Right-corner Dossier Panel (slides/fades out while walking or unlocking) */}
      {!hideDossier && (
        <aside
          key={activeDossier.nodeIndex}
          className="animate-panel-reveal absolute right-3.5 top-14 bottom-3.5 w-[330px] md:w-[352px] bg-[#080c17]/92 backdrop-blur-md border border-white/15 rounded-sm shadow-2xl flex flex-col overflow-hidden pointer-events-auto"
        >
          {/* Thin accent hairline at top */}
          <div
            className="h-[2px] w-full shrink-0"
            style={{ backgroundColor: activeDossier.accentColor }}
          />

          {activeDossier.kind === 'FACILITY' ? (
            <div className="flex-1 flex flex-col p-4 overflow-y-auto">
              <div>
                <p
                  className="text-[10px] font-mono-tech tracking-[0.18em] uppercase"
                  style={{ color: activeDossier.accentColor }}
                >
                  {activeDossier.regionLabel} · {activeDossier.englishSub}
                </p>
                <h2 className="mt-0.5 text-lg font-bold tracking-wide text-[#f7f4eb]">
                  {activeDossier.nodeName}
                </h2>
              </div>

              {/* Stylized Vanguard Outpost emblem frame */}
              <div
                className="mt-3 relative h-[128px] rounded-sm border border-white/15 bg-[#060912] flex flex-col items-center justify-center overflow-hidden shrink-0"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 50% 60%, rgba(232, 184, 75, 0.22) 0%, #060912 72%)',
                }}
              >
                <Shield className="w-10 h-10 text-[#e8b84b] opacity-90" />
                <span className="mt-2 font-display text-xs tracking-[0.22em] text-amber-200/80">
                  EXPEDITION BASE
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-200/90">
                {activeDossier.loreDesc}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2 border-y border-white/10 py-2.5 text-xs">
                <div>
                  <span className="block text-[10px] text-slate-400">討伐進捗</span>
                  <span className="font-mono-tech font-semibold text-[#e8b84b]">
                    {clearedCount} / {bossDossiers.length} 巨像
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">直近の目標</span>
                  <span className="font-medium text-slate-100">古代遺跡（東）</span>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onOpenGuide}
                  className="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-200 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 rounded-sm transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-[#66ccff]" />
                    <span>基本操作・戦闘ガイドを確認</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                <div
                  aria-disabled="true"
                  className="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-500 bg-white/[0.015] border border-white/10 rounded-sm"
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
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#e8b84b] hover:bg-[#f4c965] text-[#080b12] font-bold text-xs tracking-[0.14em] rounded-sm transition-colors cursor-pointer"
                >
                  <span>古代遺跡へ出発</span>
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 bg-black/15 rounded-sm">
                    ENTER / →
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col p-4 overflow-y-auto">
              {/* Boss Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p
                    className="text-[10px] font-mono-tech tracking-[0.14em] uppercase truncate"
                    style={{ color: activeDossier.accentColor }}
                  >
                    {activeDossier.nodeName} · {activeDossier.regionLabel}
                  </p>
                  <h2 className="mt-0.5 text-base font-bold tracking-wide text-[#f7f4eb] leading-snug">
                    {activeDossier.bossName}
                  </h2>
                  <p className="text-[10px] font-mono-tech tracking-[0.16em] text-slate-400">
                    {activeDossier.englishSub}
                  </p>
                </div>

                {activeRecord?.cleared && (
                  <div className="text-right shrink-0 border border-[#e8b84b]/40 bg-[#e8b84b]/10 px-2 py-1 rounded-sm">
                    <div className="font-mono-tech text-[11px] font-bold text-[#ffe066]">
                      RANK {activeRecord.rank}
                    </div>
                    <div className="font-mono-tech text-[10px] text-slate-200">
                      {activeRecord.time.toFixed(1)}s
                    </div>
                  </div>
                )}
              </div>

              {/* Boss Portrait (Black Silhouette at 0 attempts -> Color Reveal at >= 1 attempt) */}
              <div className="mt-2.5 flex flex-col items-center">
                <BossPortrait
                  src={activeDossier.portraitSrc}
                  alt={activeDossier.bossName ?? activeDossier.nodeName}
                  accentColor={activeDossier.accentColor}
                  revealed={revealedVisual}
                />
                {!revealedVisual && (
                  <p className="mt-1.5 text-[10px] text-slate-400 tracking-wide">
                    未遭遇 — 1度の挑戦で巨像の姿が記録される
                  </p>
                )}
              </div>

              {/* Worldbuilding Lore (always visible) */}
              <p className="mt-2.5 text-xs leading-relaxed text-slate-200/90">
                {activeDossier.loreDesc}
              </p>

              {/* Progressive Investigation Stats Matrix */}
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 border border-white/10 bg-white/[0.025] rounded-sm p-2 text-center">
                <div>
                  <span className="block text-[10px] text-slate-400">挑戦回数</span>
                  <span className="font-mono-tech text-xs font-semibold text-slate-100">
                    {attempts} 回
                  </span>
                </div>
                <div className="border-x border-white/10">
                  <span className="block text-[10px] text-slate-400">最大HP</span>
                  <span
                    className={`font-mono-tech text-xs font-semibold ${
                      revealedHp ? 'text-rose-300' : 'text-slate-500'
                    }`}
                  >
                    {revealedHp ? activeDossier.maxHp?.toLocaleString() : '???'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">体幹値</span>
                  <span
                    className={`font-mono-tech text-xs font-semibold ${
                      revealedPosture ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {revealedPosture ? activeDossier.postureValue : '???'}
                  </span>
                </div>
              </div>

              {/* Strategy Tip (unlocked at 4 attempts or clear) */}
              <div className="mt-2.5 border border-white/10 bg-[#050811]/75 rounded-sm p-2.5">
                {revealedStrategy ? (
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold tracking-wider text-[#66ccff]">
                      討伐記録・攻略メモ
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
                      <strong className="text-slate-200 font-medium"> {nextUnlockLabel} </strong>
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
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-[#070a11] font-bold text-xs tracking-[0.14em] rounded-sm transition-all hover:brightness-110 cursor-pointer"
                  style={{ backgroundColor: activeDossier.accentColor }}
                >
                  <span>この巨像に挑む</span>
                  <span className="font-mono-tech text-[10px] px-1.5 py-0.5 bg-black/20 rounded-sm">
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
