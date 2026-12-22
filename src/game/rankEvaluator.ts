import { BossRank, RankEvaluation } from './types';

export interface BossRankTargetConfig {
  /** Target clear time in seconds required to qualify for S rank & high time score */
  sTimeTarget: number;
  fastTime: number;
  midTime: number;
  slowTime: number;
}

const DEFAULT_RANK_TARGET: BossRankTargetConfig = {
  fastTime: 65,
  midTime: 85,
  sTimeTarget: 105,
  slowTime: 140,
};

const BOSS_RANK_TARGETS: Record<string, BossRankTargetConfig> = {
  volcanos: {
    fastTime: 60,
    midTime: 75,
    sTimeTarget: 95,
    slowTime: 125,
  },
  slime: {
    fastTime: 60,
    midTime: 80,
    sTimeTarget: 100,
    slowTime: 135,
  },
  sandworm: {
    fastTime: 75,
    midTime: 95,
    sTimeTarget: 118,
    slowTime: 155,
  },
  nature: {
    fastTime: 80,
    midTime: 105,
    sTimeTarget: 130,
    slowTime: 170,
  },
  ashura: {
    fastTime: 95,
    midTime: 125,
    sTimeTarget: 155,
    slowTime: 205,
  },
  seraphion: {
    fastTime: 75,
    midTime: 95,
    sTimeTarget: 120,
    slowTime: 160,
  },
};

export interface EvaluateRankInput {
  bossId: string;
  battleTime: number;
  parryCount: number;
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

  // 2. Parry mastery (max 25 pts)
  let parryScore = 0;
  if (input.parryCount >= 6) parryScore = 25;
  else if (input.parryCount >= 4) parryScore = 20;
  else if (input.parryCount >= 2) parryScore = 12;
  else if (input.parryCount >= 1) parryScore = 6;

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
    },
  };
}
