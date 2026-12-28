import { BossRank, RankEvaluation } from './types';

export interface BossRankTargetConfig {
  /** Target clear time in seconds required to qualify for S rank & high time score */
  sTimeTarget: number;
  fastTime: number;
  midTime: number;
  slowTime: number;
}

const DEFAULT_RANK_TARGET: BossRankTargetConfig = {
  fastTime: 32.5,
  midTime: 42.5,
  sTimeTarget: 52.5,
  slowTime: 70,
};

const BOSS_RANK_TARGETS: Record<string, BossRankTargetConfig> = {
  volcanos: {
    fastTime: 30,
    midTime: 37.5,
    sTimeTarget: 47.5,
    slowTime: 62.5,
  },
  slime: {
    fastTime: 30,
    midTime: 40,
    sTimeTarget: 50,
    slowTime: 67.5,
  },
  sandworm: {
    fastTime: 37.5,
    midTime: 47.5,
    sTimeTarget: 59,
    slowTime: 77.5,
  },
  nature: {
    fastTime: 40,
    midTime: 52.5,
    sTimeTarget: 65,
    slowTime: 85,
  },
  ashura: {
    fastTime: 47.5,
    midTime: 62.5,
    sTimeTarget: 77.5,
    slowTime: 102.5,
  },
  seraphion: {
    fastTime: 37.5,
    midTime: 47.5,
    sTimeTarget: 60,
    slowTime: 80,
  },
};

export interface EvaluateRankInput {
  bossId: string;
  battleTime: number;
  parryCount: number;
  yellowAttackCount: number;
  maxCombo: number;
  hpLeft: number;
  maxHp: number;
  flasksLeft: number;
  noDamage: boolean;
}

export function evaluateBossRank(input: EvaluateRankInput): RankEvaluation {
  const cfg = BOSS_RANK_TARGETS[input.bossId] ?? DEFAULT_RANK_TARGET;

  // 1. Time (max 35 pts)
  let timeScore = 5;
  if (input.battleTime <= cfg.fastTime) timeScore = 35;
  else if (input.battleTime <= cfg.midTime) timeScore = 28;
  else if (input.battleTime <= cfg.sTimeTarget) timeScore = 20;
  else if (input.battleTime <= cfg.slowTime) timeScore = 12;

  // 2. Parry accuracy (max 25 pts) — parries relative to yellow/parryable attacks launched
  const yellowCount = Math.max(0, Math.floor(input.yellowAttackCount));
  const parryAccuracy =
    yellowCount > 0 ? Math.min(100, Math.round((Math.max(0, input.parryCount) / yellowCount) * 100)) : null;
  let parryScore = 0;
  if (parryAccuracy === null) {
    parryScore = 25;
  } else if (parryAccuracy >= 80) {
    parryScore = 25;
  } else if (parryAccuracy >= 60) {
    parryScore = 20;
  } else if (parryAccuracy >= 40) {
    parryScore = 14;
  } else if (parryAccuracy >= 20) {
    parryScore = 8;
  } else if (parryAccuracy > 0) {
    parryScore = 4;
  }

  // 3. Survival & flask discipline (max 25 pts)
  const hpRatio = Math.max(0, Math.min(1, input.maxHp > 0 ? input.hpLeft / input.maxHp : 0));
  const survivalScore = input.noDamage
    ? 25
    : Math.min(25, Math.min(3, Math.max(0, input.flasksLeft)) * 5 + Math.round(hpRatio * 10));

  // 4. Sustained combo aggression (max 15 pts)
  let comboScore = 0;
  if (input.maxCombo >= 10) comboScore = 15;
  else if (input.maxCombo >= 6) comboScore = 10;
  else if (input.maxCombo >= 3) comboScore = 5;

  const score = timeScore + parryScore + survivalScore + comboScore;
  const withinTimeTarget = input.battleTime <= cfg.sTimeTarget;

  // S rank demands veteran-level execution across time + multiple axes (HP alone cannot reach S)
  let rank: BossRank = 'C';
  if (score >= 82 && withinTimeTarget) rank = 'S';
  else if (score >= 62) rank = 'A';
  else if (score >= 40) rank = 'B';

  return {
    rank,
    score,
    breakdown: {
      timeScore,
      timeMax: 35,
      parryScore,
      parryMax: 25,
      survivalScore,
      survivalMax: 25,
      comboScore,
      comboMax: 15,
      timeTarget: cfg.sTimeTarget,
      withinTimeTarget,
      noDamage: input.noDamage,
      parryAccuracy,
      yellowAttackCount: yellowCount,
    },
  };
}
