import { BossRank, VictorySummary } from '../game/types';
import { MaterialIcon } from './MaterialIcon';

interface VictoryOverlayProps {
  summary: VictorySummary;
  newlyUnlockedBranchNotice: string | null;
  onRetry: () => void;
  onReturn: () => void;
}

const RANK_STYLE: Record<BossRank, { text: string; border: string; bg: string; label: string }> = {
  S: {
    text: '#ffe066',
    border: '#e8b84b',
    bg: '#1c1608',
    label: '卓越討伐',
  },
  A: {
    text: '#66eeff',
    border: '#3ca8d8',
    bg: '#0c1c29',
    label: '優良討伐',
  },
  B: {
    text: '#7ef2a6',
    border: '#3c9e6c',
    bg: '#0c1f16',
    label: '堅実討伐',
  },
  C: {
    text: '#cbd5e1',
    border: '#5a6882',
    bg: '#121826',
    label: '辛勝討伐',
  },
};

export function VictoryOverlay({
  summary,
  newlyUnlockedBranchNotice,
  onRetry,
  onReturn,
}: VictoryOverlayProps) {
  const { rankEval, drops } = summary;
  const { breakdown } = rankEval;
  const st = RANK_STYLE[rankEval.rank];

  const rows = [
    {
      label: '討伐タイム',
      detail: `${summary.battleTime.toFixed(1)}秒 (S基準 ${breakdown.timeTarget}秒以内)`,
      score: breakdown.timeScore,
      max: breakdown.timeMax,
      warn: !breakdown.withinTimeTarget && rankEval.score >= 82,
    },
    {
      label: 'パリィ精度',
      detail:
        breakdown.parryAccuracy === null
          ? '黄色攻撃なし'
          : `${summary.parryCount}/${summary.yellowAttackCount}回 (${breakdown.parryAccuracy}%)`,
      score: breakdown.parryScore,
      max: breakdown.parryMax,
      warn: false,
    },
    {
      label: '生存・聖杯瓶',
      detail: summary.noDamage
        ? 'ノーダメージ達成'
        : `残HP ${summary.hpLeft}/${summary.maxHp} · 残瓶 ${summary.flasksLeft}/${summary.maxFlasks}`,
      score: breakdown.survivalScore,
      max: breakdown.survivalMax,
      warn: false,
    },
    {
      label: '最大コンボ',
      detail: `${summary.maxCombo} HITS`,
      score: breakdown.comboScore,
      max: breakdown.comboMax,
      warn: false,
    },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04050c]/80 p-4">
      <div className="pixel-panel w-full max-w-[660px] overflow-hidden animate-panel-reveal">
        <div className="h-[3px] w-full" style={{ backgroundColor: st.border }} />
        <div className="p-5 space-y-4">
          {summary.isDevTest && (
            <div className="px-2.5 py-1 border border-[#ff3388] bg-[#1a0a16] text-[11px] font-mono-tech text-[#ff88bb] text-center">
              DEV TEST · 討伐記録・素材ドロップは保存されません
            </div>
          )}

          {/* Header & Rank badge */}
          <div className="flex items-center justify-between gap-4 border-b-2 border-[#232f48] pb-3">
            <div>
              <p className="font-mono-tech text-[11px] tracking-[0.18em] text-[#ffe066]">
                COLOSSUS SLAIN
              </p>
              <h2 className="text-xl font-bold text-[#f7f4eb] pixel-shadow-text">
                {summary.bossName}
              </h2>
            </div>

            <div
              className="border-2 px-4 py-1.5 text-center shrink-0"
              style={{ borderColor: st.border, backgroundColor: st.bg }}
            >
              <div className="text-[10px] font-mono-tech tracking-widest" style={{ color: st.text }}>
                RANK · {st.label}
              </div>
              <div className="flex items-baseline justify-center gap-2">
                <span className="font-display text-3xl font-bold" style={{ color: st.text }}>
                  {rankEval.rank}
                </span>
                <span className="font-mono-tech text-xs text-slate-300 tabular-nums">
                  {rankEval.score}/100
                </span>
              </div>
            </div>
          </div>

          {/* 4-axis score breakdown */}
          <div className="pixel-inset p-3 space-y-2">
            {rows.map((r) => {
              const pct = Math.round((r.score / r.max) * 100);
              return (
                <div key={r.label} className="space-y-0.5">
                  <div className="flex items-baseline justify-between text-xs gap-2">
                    <span className="font-bold text-slate-200">{r.label}</span>
                    <span className="text-[11px] text-slate-400 truncate flex-1 text-right">
                      {r.detail}
                    </span>
                    <span
                      className={`font-mono-tech font-bold tabular-nums w-12 text-right ${
                        r.warn ? 'text-rose-300' : 'text-[#ffe066]'
                      }`}
                    >
                      {r.score}/{r.max}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#090d18] border border-[#1f2940]">
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: r.warn ? '#fb7185' : pct >= 80 ? '#ffe066' : '#44bbff',
                      }}
                    />
                  </div>
                </div>
              );
            })}
            <p className="text-[10px] text-slate-400 pt-1">
              Sランク条件：合計82点以上 かつ 基準タイム内討伐（A:62 / B:40 / C:39以下）
            </p>
          </div>

          {/* Loot Drops */}
          <div className="pixel-inset p-3">
            <div className="text-xs font-bold text-[#ffe066] mb-2">獲得素材</div>
            {drops.length === 0 ? (
              <p className="text-xs text-slate-400">
                {summary.isDevTest
                  ? 'テスト戦闘のためドロップなし'
                  : 'このボスの素材ドロップは今後のアップデートで追加予定です'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {drops.map((d) => {
                  const isRare = d.rarity === 'RARE';
                  return (
                    <div
                      key={d.materialId}
                      className={`p-2 border-2 flex items-center gap-2 ${
                        isRare
                          ? 'bg-[#1c1608] border-[#e8b84b]'
                          : 'bg-[#0b1120] border-[#2e3d5c]'
                      }`}
                    >
                      <MaterialIcon materialId={d.materialId} size={22} />
                      <div className="min-w-0 flex-1">
                        <div
                          className="text-xs font-bold truncate"
                          style={{ color: isRare ? '#ffe078' : '#eef2fa' }}
                        >
                          {d.name}
                        </div>
                        <div className="text-[10px] font-mono-tech text-slate-400">
                          {isRare ? (d.isPity ? 'RARE · 確定' : 'RARE') : '通常素材'}
                        </div>
                      </div>
                      <span className="font-mono-tech text-sm font-bold text-white tabular-nums">
                        ×{d.count}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {newlyUnlockedBranchNotice && (
            <div className="px-3 py-1.5 border border-[#44bbff] bg-[#0b1e2e] text-xs font-bold text-[#66eeff] text-center">
              深層ルート解放：{newlyUnlockedBranchNotice}
            </div>
          )}

          {/* Actions */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onRetry}
              className="pixel-btn-gold py-2.5 px-4 text-xs font-bold tracking-wider cursor-pointer"
            >
              ▶ もう一度挑む [ENTER]
            </button>
            <button
              type="button"
              onClick={onReturn}
              className="pixel-btn py-2.5 px-4 text-xs font-bold text-slate-200 hover:text-white tracking-wider cursor-pointer"
            >
              大陸地図へ戻る [ESC]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
