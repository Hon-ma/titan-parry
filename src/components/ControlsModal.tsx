import { Keyboard, Shield, Sparkles, Swords, X } from 'lucide-react';
import { useEffect } from 'react';

interface ControlsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ControlEntry {
  keys: string;
  label: string;
  detail: string;
}

const MOVE_CONTROLS: ControlEntry[] = [
  { keys: 'A / D  または  ← / →', label: '左右移動・マップ経路移動', detail: '大陸マップでは隣接する解放済み拠点へ歩きます' },
  { keys: 'W / ↑', label: 'ジャンプ', detail: '滞空中に再度押すと2段ジャンプ（最大2回）' },
  { keys: 'Shift  または  方向2回押し', label: '回避ステップ', detail: '短時間の無敵判定つき高速ステップ' },
  { keys: 'X', label: '鉤縄ワイヤー', detail: '巨像の弱点・鎖ポイントへ立体的に高速接近' },
];

const COMBAT_CONTROLS: ControlEntry[] = [
  { keys: 'Space', label: '斬撃コンボ / 脱出連打', detail: '連続押しで3段斬り。捕縛時は連打で振り解けます' },
  { keys: 'Space 長押し', label: '溜め重撃（ブレイク）', detail: 'ガードを貫く一撃。高い体幹ダメージを与えます' },
  { keys: '空中で ↓ + Space', label: '落下兜割り', detail: '空中から急降下し、着地と同時に高威力の衝撃斬り' },
  { keys: 'C', label: 'ガード / ジャストパリィ', detail: '敵攻撃の直前に合わせて押すと無傷で弾き、体幹を大幅に削る' },
];

const SPECIAL_CONTROLS: ControlEntry[] = [
  { keys: 'Space + C', label: 'パリィ奥義・蒼閃', detail: 'HP消耗時や好機に放つ全周囲・高火力カウンター奥義' },
  { keys: '↓ ↘ → + Space', label: '蒼穹波動斬', detail: 'コマンド入力で前方を貫く遠距離の剣気波を放つ' },
  { keys: '体幹ブレイク時に接近 + Space', label: '致命の一撃', detail: '体幹が砕け膝をついた巨像の急所に特大ダメージ' },
  { keys: 'E  /  M', label: '霊薬回復  /  音声切替', detail: 'EでHP回復（残数制）。Mキーで効果音・BGMをミュート' },
];

export function ControlsModal({ isOpen, onClose }: ControlsModalProps) {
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

  return (
    <div
      className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="操作ガイド"
    >
      <div
        className="animate-panel-reveal w-full max-w-[780px] max-h-[90%] overflow-y-auto bg-[#080d18]/95 border border-white/15 rounded-sm shadow-2xl text-[#f4f6fb]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-[#e8b84b]" />
            <h2 className="font-display text-base tracking-[0.14em] text-[#f4f6fb]">
              操作ガイド · CONTROLS
            </h2>
          </div>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white border border-white/15 hover:border-white/35 rounded-sm transition-colors cursor-pointer"
          >
            <span>閉じる</span>
            <span className="font-mono-tech text-[10px] text-slate-400">ESC</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="border border-white/10 bg-white/[0.02] rounded-sm p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#66ccff] border-b border-white/10 pb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>移動・立体機動</span>
            </div>
            <div className="space-y-2.5">
              {MOVE_CONTROLS.map((c) => (
                <div key={c.label} className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">{c.label}</span>
                    <kbd className="font-mono-tech text-[11px] px-1.5 py-0.5 bg-[#0f1729] border border-white/15 rounded-sm text-[#e8b84b] shrink-0">
                      {c.keys}
                    </kbd>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">{c.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="border border-white/10 bg-white/[0.02] rounded-sm p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#e8b84b] border-b border-white/10 pb-2">
              <Swords className="w-3.5 h-3.5" />
              <span>斬撃・パリィ</span>
            </div>
            <div className="space-y-2.5">
              {COMBAT_CONTROLS.map((c) => (
                <div key={c.label} className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">{c.label}</span>
                    <kbd className="font-mono-tech text-[11px] px-1.5 py-0.5 bg-[#0f1729] border border-white/15 rounded-sm text-[#e8b84b] shrink-0">
                      {c.keys}
                    </kbd>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">{c.detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="md:col-span-2 border border-white/10 bg-white/[0.02] rounded-sm p-3.5 space-y-2.5">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-emerald-300">
                <Shield className="w-3.5 h-3.5" />
                <span>奥義・致命・戦闘のコツ</span>
              </div>
              <span className="text-[11px] text-slate-400">
                黄色の閃光 ＝ パリィ可能 / 赤色の閃光 ＝ 回避・ワイヤー必須
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-2.5">
              {SPECIAL_CONTROLS.map((c) => (
                <div key={c.label} className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">{c.label}</span>
                    <kbd className="font-mono-tech text-[11px] px-1.5 py-0.5 bg-[#0f1729] border border-white/15 rounded-sm text-emerald-300 shrink-0">
                      {c.keys}
                    </kbd>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">{c.detail}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
