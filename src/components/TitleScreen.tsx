import { BookOpen, ChevronRight, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  clearedCount: number;
  totalBosses: number;
  muted: boolean;
  onEnterMap: () => void;
  onOpenGuide: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  clearedCount,
  totalBosses,
  muted,
  onEnterMap,
  onOpenGuide,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Edge vignettes leaving center-top ruins & Volcanos silhouette clearly visible */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(5, 8, 16, 0.14) 0%, rgba(5, 8, 16, 0.56) 62%, rgba(4, 6, 12, 0.90) 100%)',
        }}
      />

      {/* Top utility strip */}
      <header className="relative z-10 flex items-center justify-between px-5 pt-4">
        <div className="text-[11px] tracking-[0.22em] text-slate-300/80 font-mono-tech">
          CONTINENT EXPEDITION · <span className="text-[#e8b84b]">討伐進捗 {clearedCount} / {totalBosses}</span>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onOpenGuide}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-200 hover:text-white bg-[#090e1a]/75 hover:bg-[#11192d]/90 border border-white/15 hover:border-white/35 rounded-sm backdrop-blur-sm transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#e8b84b]" />
            <span>操作ガイド</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleMute}
            aria-label={muted ? '音声をオンにする' : '音声をミュートする'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-200 hover:text-white bg-[#090e1a]/75 hover:bg-[#11192d]/90 border border-white/15 hover:border-white/35 rounded-sm backdrop-blur-sm transition-colors cursor-pointer"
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

      {/* Monumental title focal block positioned in lower-center to frame the pixel-art giant */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 mt-auto mb-5">
        <p className="text-[11px] md:text-xs tracking-[0.34em] text-[#e8b84b]/90 font-semibold uppercase mb-1.5">
          巨像弾剣アクション · BOSS RUSH PARRY
        </p>

        <h1
          className="font-display text-4xl sm:text-5xl md:text-[58px] font-bold tracking-[0.14em] text-[#f7f4eb] leading-none"
          style={{
            textShadow: '0 4px 28px rgba(0, 0, 0, 0.95), 0 0 36px rgba(68, 187, 255, 0.25)',
          }}
        >
          TITAN PARRY
        </h1>

        <p className="mt-2.5 text-xs md:text-sm text-slate-200/90 max-w-lg leading-relaxed">
          古の五柱が支配する大陸を巡り、見切りと弾きの一閃で巨像を討ち果たせ。
        </p>

        <div className="mt-5 flex items-center gap-3 pointer-events-auto">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onEnterMap}
            className="group flex items-center gap-2.5 px-7 py-2.5 bg-[#e8b84b] hover:bg-[#f4c965] text-[#080b12] font-bold text-sm tracking-[0.14em] rounded-sm shadow-[0_8px_28px_rgba(232,184,75,0.28)] transition-all cursor-pointer"
          >
            <span>討伐マップへ</span>
            <span className="font-mono-tech text-[11px] px-1.5 py-0.5 bg-black/15 rounded-sm">
              ENTER / SPACE
            </span>
            <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onOpenGuide}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#090e1a]/85 hover:bg-[#11192d]/95 text-slate-100 border border-white/20 hover:border-white/40 text-sm tracking-wider rounded-sm backdrop-blur-sm transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#66ccff]" />
            <span>基本操作</span>
          </button>
        </div>
      </div>

      {/* Bottom keycap legend */}
      <footer className="relative z-10 px-5 pb-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-slate-300/80 border-t border-white/10 bg-[#050811]/65 backdrop-blur-sm pt-2">
        <span>
          <kbd className="font-mono-tech text-[#e8b84b]">A / D</kbd> 移動
        </span>
        <span>
          <kbd className="font-mono-tech text-[#e8b84b]">W</kbd> 跳躍
        </span>
        <span>
          <kbd className="font-mono-tech text-[#e8b84b]">Shift</kbd> 回避
        </span>
        <span>
          <kbd className="font-mono-tech text-[#e8b84b]">Space</kbd> 斬撃 / 溜め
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
