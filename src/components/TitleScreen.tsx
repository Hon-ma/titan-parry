import { BookOpen, Volume2, VolumeX, Wrench } from 'lucide-react';

interface TitleScreenProps {
  clearedCount: number;
  totalBosses: number;
  depthClearedCount?: number;
  depthTotalBosses?: number;
  muted: boolean;
  devMode: boolean;
  onEnterMap: () => void;
  onOpenGuide: () => void;
  onOpenDevMode: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  clearedCount,
  totalBosses,
  depthClearedCount = 0,
  depthTotalBosses = 0,
  muted,
  devMode,
  onEnterMap,
  onOpenGuide,
  onOpenDevMode,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none select-none">
      {/* Subtle dark pixel vignette framing the Hunter + Volcanos standoff without blurring the sprite art */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(4, 6, 12, 0.84) 0%, rgba(4, 6, 12, 0.42) 48%, rgba(4, 6, 12, 0.14) 100%)',
        }}
      />

      {/* Top utility pixel bar */}
      <header className="relative z-10 flex items-center justify-between px-4 py-2.5 bg-[#070a14]/90 border-b-2 border-[#27324d]">
        <div className="flex items-center gap-2.5 text-xs font-mono-tech text-slate-300">
          <span className="inline-block w-2 h-2 bg-[#e8b84b]" />
          <span>16-BIT BOSS RUSH</span>
          <span className="text-slate-500">·</span>
          <span className="text-[#ffe066]">
            討伐記録 {clearedCount} / {totalBosses}
          </span>
          {depthTotalBosses > 0 && (
            <>
              <span className="text-slate-500">·</span>
              <span className="text-[#66eeff]">
                深層 {depthClearedCount} / {depthTotalBosses}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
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
            onClick={onOpenDevMode}
            className={`pixel-btn flex items-center gap-1.5 px-2.5 py-1 text-xs whitespace-nowrap shrink-0 cursor-pointer ${
              devMode
                ? 'border-[#e8b84b] text-[#ffe066] hover:text-white'
                : 'text-slate-200 hover:text-white'
            }`}
          >
            <Wrench className={`w-3.5 h-3.5 ${devMode ? 'text-[#ffe066]' : 'text-[#e8b84b]'}`} />
            <span>{devMode ? '開発者モード ON' : '開発者モード'}</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleMute}
            aria-label={muted ? '音声をオンにする' : '音声をミュートする'}
            className="pixel-btn flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            )}
            <span className="font-mono-tech text-[11px]">M</span>
          </button>
        </div>
      </header>

      {/* Pixel-art Hero Lockup anchored on the left so the Hunter & Volcanos duel commands the right stage */}
      <div className="relative z-10 my-auto px-6 md:px-10 max-w-[560px]">
        <div className="flex items-center gap-3 mb-3">
          {/* Handcrafted pixel-grid crossed-sword crest */}
          <svg
            viewBox="0 0 16 16"
            className="w-7 h-7 shrink-0"
            shapeRendering="crispEdges"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="2" height="2" fill="#66ccff" />
            <rect x="4" y="4" width="2" height="2" fill="#66ccff" />
            <rect x="6" y="6" width="2" height="2" fill="#ffffff" />
            <rect x="8" y="8" width="2" height="2" fill="#ffffff" />
            <rect x="12" y="2" width="2" height="2" fill="#e8b84b" />
            <rect x="10" y="4" width="2" height="2" fill="#e8b84b" />
            <rect x="4" y="10" width="2" height="2" fill="#e8b84b" />
            <rect x="10" y="10" width="2" height="2" fill="#66ccff" />
            <rect x="2" y="12" width="2" height="2" fill="#946519" />
            <rect x="12" y="12" width="2" height="2" fill="#3a4c6e" />
          </svg>
          <span className="font-mono-tech text-[11px] tracking-[0.2em] text-[#ffe066] pixel-shadow-text">
            巨像弾剣アクション · PARRY QUEST
          </span>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl md:text-[54px] font-bold tracking-[0.06em] text-[#f7f4eb] leading-[1.02] pixel-title-shadow">
          TITAN PARRY
        </h1>

        {/* Crisp 2px pixel divider */}
        <div className="mt-3 flex items-center gap-1.5">
          <span className="h-[3px] w-16 bg-[#e8b84b]" />
          <span className="h-[3px] w-6 bg-[#44bbff]" />
          <span className="h-[3px] w-2 bg-[#ffffff]" />
        </div>

        <p className="mt-3.5 text-xs sm:text-sm text-slate-200 leading-relaxed max-w-[430px] pixel-shadow-text">
          古の五柱が支配する大陸を巡り、見切りと弾きの一閃で巨像を討ち果たせ。
        </p>

        {/* Retro RPG command box */}
        <div className="mt-6 flex flex-wrap items-center gap-3 pointer-events-auto">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onEnterMap}
            className="pixel-btn-gold flex items-center gap-2.5 px-6 py-3 font-bold text-sm tracking-[0.1em] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="animate-pixel-blink text-xs">▶</span>
            <span>討伐マップへ</span>
            <span className="font-mono-tech text-[10px] px-1.5 py-0.5 bg-black/20">
              ENTER
            </span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onOpenGuide}
            className="pixel-btn flex items-center gap-2 px-4 py-3 text-slate-100 text-sm tracking-wider whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#66ccff]" />
            <span>基本操作</span>
          </button>
        </div>
      </div>

      {/* Bottom crisp pixel keybind strip */}
      <footer className="relative z-10 px-4 py-2 bg-[#070a14]/95 border-t-2 border-[#27324d] flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-slate-300">
        <span>
          <kbd className="font-mono-tech text-[#ffe066]">A/D</kbd> 移動
        </span>
        <span>
          <kbd className="font-mono-tech text-[#ffe066]">W</kbd> 跳躍
        </span>
        <span>
          <kbd className="font-mono-tech text-[#ffe066]">Shift</kbd> 回避
        </span>
        <span>
          <kbd className="font-mono-tech text-[#ffe066]">Space</kbd> 斬撃・溜め
        </span>
        <span>
          <kbd className="font-mono-tech text-[#66ccff]">C</kbd> ジャストパリィ
        </span>
        <span>
          <kbd className="font-mono-tech text-[#33eeaa]">X</kbd> ワイヤー
        </span>
      </footer>
    </div>
  );
}
