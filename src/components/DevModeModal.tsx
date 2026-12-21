import { Check, Lock, LogOut, Wrench, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

interface DevModeModalProps {
  isOpen: boolean;
  devMode: boolean;
  onActivate: (password: string) => boolean;
  onDeactivate: () => void;
  onClose: () => void;
}

export function DevModeModal({
  isOpen,
  devMode,
  onActivate,
  onDeactivate,
  onClose,
}: DevModeModalProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setError(false);
      return;
    }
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const ok = onActivate(password);
    if (ok) {
      setPassword('');
      setError(false);
      onClose();
    } else {
      setError(true);
    }
  };

  return (
    <div
      className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-4 pointer-events-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="開発者モード"
    >
      <div
        className="animate-panel-reveal pixel-panel w-full max-w-[420px] overflow-hidden text-[#f4f6fb]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="h-[3px] w-full"
          style={{ backgroundColor: devMode ? '#e8b84b' : '#4b8ec2' }}
        />
        <div className="flex items-center justify-between px-4 py-3 border-b-2 border-[#26314a] bg-[#070a13]">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#e8b84b]" />
            <h2 className="font-display text-sm tracking-[0.12em] text-[#f4f6fb] pixel-shadow-text">
              開発者モード · DEV MODE
            </h2>
          </div>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="pixel-btn flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>閉じる</span>
            <span className="font-mono-tech text-[10px] text-slate-400">ESC</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {devMode ? (
            <>
              <div className="pixel-inset border border-[#a88232] bg-[#1a150a]/90 p-3 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#ffe066]">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>開発者モード有効（コンプリートデータ）</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-200">
                  開発中のボス・深層ルート・全図鑑データ・模擬訓練の自由練習・各種テスト機能がすべて解禁されています。
                </p>
                <p className="text-[10px] leading-relaxed text-slate-400">
                  ※ 開発者モード中の討伐記録や解放状態は、通常のセーブデータには保存されません。
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onDeactivate();
                    onClose();
                  }}
                  className="pixel-btn flex-1 flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold text-rose-200 border-[#8f3848] hover:text-white cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>通常モードに戻す</span>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onClose}
                  className="pixel-btn-gold flex-1 py-2 px-3 text-xs font-bold cursor-pointer"
                >
                  このまま続ける
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="pixel-inset p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#9ceeff]">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>パスワード認証</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  パスワードを入力すると、開発中のボスや仕様を含めすべてが解禁されたコンプリートデータで遊べます。通常セーブデータは保護されます。
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dev-mode-password"
                  className="block text-[11px] text-slate-300"
                >
                  開発者パスワード
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="dev-mode-password"
                    type="password"
                    inputMode="numeric"
                    autoFocus
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(false);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                    placeholder="パスワードを入力"
                    className="flex-1 min-w-0 bg-[#050a14] border-2 border-[#2d4666] focus:border-[#e8b84b] px-3 py-2 text-sm font-mono-tech tracking-widest text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="pixel-btn-gold px-4 py-2 text-xs font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    解禁
                  </button>
                </div>
                {error && (
                  <p className="text-[11px] text-rose-400">
                    パスワードが違います
                  </p>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
