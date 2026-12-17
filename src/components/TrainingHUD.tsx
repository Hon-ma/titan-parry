import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shield,
  Sliders,
  Swords,
} from 'lucide-react';
import {
  TrainingAutomatonBehavior,
  TrainingSandboxOptions,
  TrainingUISnapshot,
} from '../game/types';

interface TrainingHUDProps {
  training: TrainingUISnapshot;
  trainingCompleted: boolean;
  onSelectStep: (stepIndex: number) => void;
  onSwitchToSandbox: () => void;
  onStartBossMockBattle: () => void;
  onUpdateSandbox: (patch: Partial<TrainingSandboxOptions>) => void;
  onExit: () => void;
}

const BEHAVIOR_OPTIONS: { id: TrainingAutomatonBehavior; label: string; desc: string }[] = [
  { id: 'IDLE', label: '待機', desc: '攻撃せず構えのみ' },
  { id: 'YELLOW_PARRY', label: '黄パリィ', desc: '黄色連撃のみ繰出す' },
  { id: 'MIXED_EVADE', label: '三色見極め', desc: '黄・赤・紫を混合' },
  { id: 'SPARRING', label: '模擬実戦AI', desc: '全技＋エネルギー弾' },
];

export function TrainingHUD({
  training,
  trainingCompleted,
  onSelectStep,
  onSwitchToSandbox,
  onStartBossMockBattle,
  onUpdateSandbox,
  onExit,
}: TrainingHUDProps) {
  const isGuided = training.mode === 'GUIDED';
  const canOpenSandbox = trainingCompleted || training.allStepsCompleted;

  return (
    <aside
      aria-label="模擬訓練場ガイド"
      className="absolute right-3 top-3 z-20 w-[min(420px,34.5%)] pointer-events-auto select-none"
    >
      <div className="pixel-panel overflow-hidden">
        {/* Top accent line matching 16-bit dark-fantasy HUD */}
        <div
          className="h-[3px] w-full"
          style={{
            backgroundColor: isGuided ? '#ffe066' : '#66ccff',
          }}
        />

        {/* Header bar */}
        <div className="px-3 py-2 bg-[#070b16] border-b-2 border-[#25314d] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {isGuided ? (
              <Swords className="w-3.5 h-3.5 text-[#ffe066] shrink-0" />
            ) : (
              <Sliders className="w-3.5 h-3.5 text-[#66ccff] shrink-0" />
            )}
            <span className="font-mono-tech text-[11px] font-bold tracking-wider text-[#f7f4eb] truncate">
              {isGuided
                ? `模擬訓練 · STEP 0${training.stepIndex + 1}/0${training.totalSteps}`
                : '自由練習 · FREE PRACTICE'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isGuided && canOpenSandbox && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSwitchToSandbox();
                }}
                className="pixel-btn px-2 py-0.5 text-[10px] font-bold text-[#66ccff] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                自由練習へ
              </button>
            )}

            {!isGuided && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectStep(0);
                }}
                className="pixel-btn flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold text-[#ffe066] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>段階訓練へ</span>
              </button>
            )}

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                onExit();
              }}
              className="pixel-btn flex items-center gap-1 px-2 py-0.5 text-[10px] text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-2.5 h-2.5" />
              <span>砦へ帰還</span>
              <span className="font-mono-tech text-[9px] text-slate-400">ESC</span>
            </button>
          </div>
        </div>

        {/* Main body */}
        <div className="p-2.5 space-y-2 text-xs">
          {isGuided ? (
            <>
              {/* Step title & summary */}
              <div>
                <h2 className="text-sm font-bold tracking-wide text-[#ffe066] pixel-shadow-text leading-snug">
                  {training.stepTitle}
                </h2>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-200">
                  {training.stepSummary}
                </p>
              </div>

              {/* Completion banner */}
              {training.justCompletedBanner && (
                <div className="border-2 border-[#ffe066] bg-[#1e1808] px-2.5 py-1.5 text-[11px] font-bold text-[#ffea88] flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#ffe066] shrink-0" />
                  <span>{training.justCompletedBanner}</span>
                </div>
              )}

              {/* Checklist */}
              <div className="pixel-inset p-2 space-y-1.5">
                {training.checklist.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-3.5 h-3.5 flex items-center justify-center border shrink-0 ${
                          item.done
                            ? 'bg-[#1a3a28] border-[#4ade80] text-[#4ade80]'
                            : 'bg-[#080c16] border-[#364463] text-transparent'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5" />
                      </span>
                      <span
                        className={`truncate ${
                          item.done ? 'text-emerald-300 line-through' : 'text-slate-100'
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                    {item.progressText && (
                      <span
                        className={`font-mono-tech text-[10px] shrink-0 ${
                          item.done ? 'text-emerald-300' : 'text-[#ffe066]'
                        }`}
                      >
                        {item.progressText}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Key hints */}
              <div className="flex flex-wrap gap-1">
                {training.keyHints.map((hint) => (
                  <span
                    key={hint}
                    className="pixel-inset px-1.5 py-0.5 font-mono-tech text-[10px] text-[#7dd3fc] border-[#263554]"
                  >
                    {hint}
                  </span>
                ))}
              </div>

              {/* Instructor tip */}
              <div
                className={`p-2 border-2 text-[11px] leading-snug ${
                  training.tipAlert
                    ? 'bg-[#210b0e] border-[#ff6b57] text-[#ffd4cc]'
                    : 'bg-[#070b15] border-[#243454] text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1 font-bold text-[10px] tracking-wider mb-0.5">
                  {training.tipAlert ? (
                    <>
                      <AlertTriangle className="w-3 h-3 text-[#ff7a66] shrink-0" />
                      <span className="text-[#ff9282]">教官の注意</span>
                    </>
                  ) : (
                    <>
                      <Shield className="w-3 h-3 text-[#e8b84b] shrink-0" />
                      <span className="text-[#e8b84b]">教官の助言</span>
                    </>
                  )}
                </div>
                <p>{training.instructorTip}</p>
              </div>

              {/* Post-graduation action panel */}
              {training.allStepsCompleted ? (
                <div className="pt-0.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSwitchToSandbox();
                    }}
                    className="pixel-btn-gold py-1.5 px-2 text-[11px] font-bold tracking-wide whitespace-nowrap cursor-pointer"
                  >
                    ▶ 自由練習へ進む
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onExit();
                    }}
                    className="pixel-btn py-1.5 px-2 text-[11px] font-bold text-slate-100 whitespace-nowrap cursor-pointer"
                  >
                    前線砦へ戻る
                  </button>
                </div>
              ) : (
                /* Step selector footer */
                <div className="pt-0.5 flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    disabled={training.stepIndex === 0}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectStep(training.stepIndex - 1);
                    }}
                    className="pixel-btn flex items-center gap-0.5 px-1.5 py-1 text-[10px] text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ChevronLeft className="w-3 h-3" />
                    <span>前へ</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: training.totalSteps }).map((_, idx) => {
                      const active = idx === training.stepIndex;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectStep(idx);
                          }}
                          aria-label={`STEP ${idx + 1}へ移動`}
                          className={`w-5 h-5 font-mono-tech text-[10px] font-bold border cursor-pointer ${
                            active
                              ? 'bg-[#d69d34] border-[#ffe078] text-[#070a11]'
                              : 'bg-[#090e1a] border-[#2c3957] text-slate-400 hover:border-[#6684bf] hover:text-white'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={training.stepIndex >= training.totalSteps - 1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectStep(training.stepIndex + 1);
                    }}
                    className="pixel-btn flex items-center gap-0.5 px-1.5 py-1 text-[10px] text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>次へ</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </>
          ) : (
            /* SANDBOX MODE */
            <>
              <div>
                <div className="text-[10px] font-mono-tech tracking-wider text-[#ffe066] mb-1">
                  OPPONENT · 対戦相手を選択
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onUpdateSandbox({ opponent: 'AUTOMATON' });
                    }}
                    className={`px-2 py-1.5 text-left border-2 cursor-pointer transition-colors ${
                      training.sandbox.opponent === 'AUTOMATON'
                        ? 'bg-[#122645] border-[#66ccff] text-white'
                        : 'bg-[#070b15] border-[#263350] text-slate-300 hover:border-[#536c9e]'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-tight whitespace-nowrap">
                      訓練カラクリ兵器
                    </div>
                    <div className="text-[9px] text-slate-400 leading-tight mt-0.5">
                      基本・三色見極め稽古
                    </div>
                  </button>

                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onStartBossMockBattle();
                    }}
                    className={`px-2 py-1.5 text-left border-2 cursor-pointer transition-colors ${
                      training.sandbox.opponent === 'CLOTH_VOLCANOS'
                        ? 'bg-[#2a1710] border-[#e8b84b] text-[#ffe9b3]'
                        : 'bg-[#070b15] border-[#423222] text-amber-200 hover:border-[#e8b84b]'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-tight whitespace-nowrap">
                      ボス模擬戦闘
                    </div>
                    <div className="text-[9px] text-amber-300/80 leading-tight mt-0.5">
                      布巨人 ゔぉるかのす
                    </div>
                  </button>
                </div>
              </div>

              {training.sandbox.opponent === 'AUTOMATON' ? (
                <div>
                  <div className="text-[10px] font-mono-tech tracking-wider text-[#66ccff] mb-1">
                    AUTOMATON AI · カラクリ兵の行動
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BEHAVIOR_OPTIONS.map((opt) => {
                      const selected = training.sandbox.behavior === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onUpdateSandbox({ behavior: opt.id });
                          }}
                          className={`px-2 py-1.5 text-left border-2 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#122645] border-[#66ccff] text-white'
                              : 'bg-[#070b15] border-[#263350] text-slate-300 hover:border-[#536c9e]'
                          }`}
                        >
                          <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                          <div className="text-[9px] text-slate-400 leading-tight mt-0.5">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="pixel-inset p-2 space-y-1.5 border-[#473422]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#ffe066]">
                      訓練の布巨人 ゔぉるかのす
                    </span>
                    <span className="font-mono-tech text-[9px] text-amber-300 shrink-0">
                      補助機能無効 · 本番形式
                    </span>
                  </div>
                  {training.clothVolcanosDefeated && (
                    <div className="space-y-1.5">
                      <div className="border-2 border-[#ffe066] bg-[#1e1808] px-2 py-1.5 text-[11px] font-bold text-[#ffea88] flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-[#ffe066] shrink-0" />
                        <span>教官「見事な撃破だ！ 再入場で復活するぞ」</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onStartBossMockBattle();
                          }}
                          className="pixel-btn-gold py-1.5 px-2 text-[10px] font-bold whitespace-nowrap cursor-pointer"
                        >
                          ▶ 再入場して再戦
                        </button>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onUpdateSandbox({ opponent: 'AUTOMATON' });
                          }}
                          className="pixel-btn py-1.5 px-2 text-[10px] font-bold text-slate-200 hover:text-white whitespace-nowrap cursor-pointer"
                        >
                          カラクリ稽古へ戻る
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {training.sandbox.opponent === 'AUTOMATON' && (
                <div>
                  <div className="text-[10px] font-mono-tech tracking-wider text-[#ffe066] mb-1">
                    PRACTICE ASSISTS · 訓練補助設定
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <div className="px-1.5 py-1 text-[10px] font-bold border-2 bg-[#113122] border-[#4ade80] text-[#86efac] text-center whitespace-nowrap">
                      HP自動復帰 常時ON
                    </div>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onUpdateSandbox({ infiniteGauge: !training.sandbox.infiniteGauge });
                      }}
                      className={`px-1.5 py-1 text-[10px] font-bold border-2 cursor-pointer whitespace-nowrap ${
                        training.sandbox.infiniteGauge
                          ? 'bg-[#10293e] border-[#38bdf8] text-[#7dd3fc]'
                          : 'bg-[#070b15] border-[#263350] text-slate-400'
                      }`}
                    >
                      奥義MAX {training.sandbox.infiniteGauge ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onUpdateSandbox({ infiniteFlasks: !training.sandbox.infiniteFlasks });
                      }}
                      className={`px-1.5 py-1 text-[10px] font-bold border-2 cursor-pointer whitespace-nowrap ${
                        training.sandbox.infiniteFlasks
                          ? 'bg-[#2a210c] border-[#facc15] text-[#fde047]'
                          : 'bg-[#070b15] border-[#263350] text-slate-400'
                      }`}
                    >
                      聖杯瓶∞ {training.sandbox.infiniteFlasks ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              )}

              {/* Instructor tip in sandbox (shows dynamic error alerts too!) */}
              <div
                className={`p-2 border-2 text-[11px] leading-snug ${
                  training.tipAlert
                    ? 'bg-[#210b0e] border-[#ff6b57] text-[#ffd4cc]'
                    : 'bg-[#070b15] border-[#243454] text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1 font-bold text-[10px] tracking-wider mb-0.5">
                  {training.tipAlert ? (
                    <>
                      <AlertTriangle className="w-3 h-3 text-[#ff7a66] shrink-0" />
                      <span className="text-[#ff9282]">教官の注意</span>
                    </>
                  ) : (
                    <>
                      <Shield className="w-3 h-3 text-[#66ccff] shrink-0" />
                      <span className="text-[#66ccff]">教官の助言</span>
                    </>
                  )}
                </div>
                <p>{training.instructorTip}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
