import { ClothVolcanosBoss } from './bosses/clothVolcanos';
import { AutomatonRule, TrainingAutomaton } from './bosses/trainingAutomaton';
import { Const } from './constants';
import { Effects } from './effects';
import { Player } from './player';
import { Sound } from './sound';
import {
  PlayerTrainingEvent,
  TrainingChecklistItem,
  TrainingMode,
  TrainingSandboxOptions,
  TrainingUISnapshot,
} from './types';

const TRAINING_STORAGE_KEY = 'titan_parry_training_v1';

interface PersistedTrainingState {
  completed: boolean;
  promptDismissed: boolean;
}

interface StepProgressCounters {
  moveFrames: number;
  doubleJumps: number;
  dashes: number;
  wires: number;
  normal3Hits: number;
  chargeHits: number;
  plungeHits: number;
  parries: number;
  counterHits: number;
  avoidedRed: number;
  avoidedPurple: number;
  staggered: number;
  fatalHits: number;
  heals: number;
  ultHits: number;
}

interface GuidedStepDef {
  title: string;
  summary: string;
  keyHints: string[];
  baseTip: string;
  rule: AutomatonRule;
  checklist: (c: StepProgressCounters) => TrainingChecklistItem[];
  isComplete: (c: StepProgressCounters) => boolean;
  onEnter?: () => void;
}

function emptyCounters(): StepProgressCounters {
  return {
    moveFrames: 0,
    doubleJumps: 0,
    dashes: 0,
    wires: 0,
    normal3Hits: 0,
    chargeHits: 0,
    plungeHits: 0,
    parries: 0,
    counterHits: 0,
    avoidedRed: 0,
    avoidedPurple: 0,
    staggered: 0,
    fatalHits: 0,
    heals: 0,
    ultHits: 0,
  };
}

const GUIDED_STEPS: GuidedStepDef[] = [
  {
    title: '基本機動とスタミナ管理',
    summary: '左右移動・2段ジャンプ・回避ステップで動きとスタミナ消費を体感せよ',
    keyHints: ['A/D (←→) 移動', 'W/↑×2 2段ジャンプ', 'Shift 回避'],
    baseTip:
      '回避や攻撃は左上の黄ゲージ「スタミナ」を消費する。0になると疲労状態になり一時回避不能になるぞ！',
    rule: 'IDLE',
    checklist: (c) => [
      { label: '移動と2段ジャンプ（空中で再ジャンプ）', done: c.moveFrames >= 12 && c.doubleJumps >= 1 },
      {
        label: '回避ステップ [Shift / 方向2回]',
        done: c.dashes >= 2,
        progressText: `${Math.min(2, c.dashes)}/2`,
      },
    ],
    isComplete: (c) => c.moveFrames >= 12 && c.doubleJumps >= 1 && c.dashes >= 2,
  },
  {
    title: '鉤縄ワイヤーと立体機動',
    summary: '上空アンカーやカラクリ兵の頭部結晶へワイヤー移動を行え',
    keyHints: ['X ワイヤー', 'A/D/W/S 狙い方向'],
    baseTip:
      '地上でも空中でも [X] で高所や敵へ高速移動！ 滞空中の緊急離脱は着地するまで1回使えるぞ。',
    rule: 'IDLE',
    checklist: (c) => [
      {
        label: '[X] ワイヤーで高速移動',
        done: c.wires >= 2,
        progressText: `${Math.min(2, c.wires)}/2`,
      },
    ],
    isComplete: (c) => c.wires >= 2,
  },
  {
    title: '斬撃コンボ・溜め重撃・兜割り',
    summary: '3段斬り・溜め斬り・空中兜割りをカラクリ兵へ叩き込め',
    keyHints: ['Space×3 連撃', 'Space長押し(or↓+Space) 溜め', '空中↓+Space 兜割り'],
    baseTip:
      '溜め斬りと兜割りはHPだけでなく体幹ゲージ(黄)を大きく削れる！ 頭部の結晶を狙うと会心ダメージだ。',
    rule: 'IDLE',
    checklist: (c) => [
      { label: '3段斬りフィニッシュ命中', done: c.normal3Hits >= 1 },
      { label: '溜め斬り命中（長押し解放）', done: c.chargeHits >= 1 },
      { label: '落下兜割り命中（空中↓+Space）', done: c.plungeHits >= 1 },
    ],
    isComplete: (c) => c.normal3Hits >= 1 && c.chargeHits >= 1 && c.plungeHits >= 1,
  },
  {
    title: '黄の閃光：ジャストパリィ',
    summary: '黄色の予兆に合わせて [C] で弾き、直後の隙に [Space] 反撃一閃を決めろ',
    keyHints: ['C ジャストパリィ', '成功後 Space 反撃一閃'],
    baseTip:
      '黄の十字閃光が収束する瞬間に [C]！ 早押し連打は受付が縮むぞ。成功時は無傷＋スタミナ＆奥義回復！',
    rule: 'YELLOW_DRILL',
    checklist: (c) => [
      {
        label: '黄閃光に [C] ジャストパリィ',
        done: c.parries >= 2,
        progressText: `${Math.min(2, c.parries)}/2`,
      },
      { label: 'パリィ直後に [Space] 反撃一閃', done: c.counterHits >= 1 },
    ],
    isComplete: (c) => c.parries >= 2 && c.counterHits >= 1,
  },
  {
    title: '赤・紫の閃光：回避と離脱',
    summary: 'ガード不可の「赤」とガード崩壊の「紫」を回避またはワイヤーでやり過ごせ',
    keyHints: ['Shift 無敵回避', 'X ワイヤー離脱', '※Cガード厳禁'],
    baseTip:
      '赤はガード不能、紫はガード一撃で体勢崩壊！ 黄以外の予兆が見えたら迷わず [Shift] か [X] で避けろ！',
    rule: 'MIXED_DRILL',
    checklist: (c) => [
      { label: '赤閃光（ガード不能）を回避 / 離脱', done: c.avoidedRed >= 1 },
      { label: '紫閃光（ガード崩壊）を回避 / 離脱', done: c.avoidedPurple >= 1 },
    ],
    isComplete: (c) => c.avoidedRed >= 1 && c.avoidedPurple >= 1,
  },
  {
    title: '体幹ブレイクと致命の一撃',
    summary: 'パリィや溜め斬りで体幹を砕き、膝をついた敵へ致命の一撃を叩き込め',
    keyHints: ['C パリィ / Space長押し', '膝つき中に接近 + Space 致命'],
    baseTip:
      '体幹ゲージが満タンになると膝をつき◆マーカーが出る！ 回復する前に近づいて [Space] で致命の一撃だ！',
    rule: 'YELLOW_POSTURE_DRILL',
    checklist: (c) => [
      { label: 'カラクリ兵の体幹をブレイクさせる', done: c.staggered >= 1 },
      { label: '接近して [Space] 致命の一撃', done: c.fatalHits >= 1 },
    ],
    isComplete: (c) => c.staggered >= 1 && c.fatalHits >= 1,
    onEnter: () => {
      TrainingAutomaton.hp = TrainingAutomaton.maxHp;
      TrainingAutomaton.delayedHp = TrainingAutomaton.maxHp;
      TrainingAutomaton._fatalTaken = false;
      TrainingAutomaton._posture = 50;
      TrainingAutomaton._postureDelay = 260;
      if (Math.abs(TrainingAutomaton.x - Player.x) > 200) {
        TrainingAutomaton.x = Math.min(Const.WORLD_W - 120, Math.max(240, Player.x + 115));
      }
    },
  },
  {
    title: '聖杯瓶の回復と奥義・蒼閃',
    summary: '模擬ダメージを聖杯瓶 [E] で回復し、満タンの奥義ゲージで必殺技を放て',
    keyHints: ['E 聖杯瓶(HP+スタミナ全快)', 'Space+C 奥義', '↓↘→+Space 真・奥義'],
    baseTip:
      '聖杯瓶 [E] はHPとスタミナを即全快する(1戦3回)！ 続いて蒼い奥義ゲージで [Space+C] か [↓↘→+Space] だ！',
    rule: 'IDLE',
    checklist: (c) => [
      { label: '[E] 聖杯瓶でHP・スタミナを回復', done: c.heals >= 1 },
      { label: '奥義 [Space+C]（または真・奥義）を命中', done: c.ultHits >= 1 },
    ],
    isComplete: (c) => c.heals >= 1 && c.ultHits >= 1,
    onEnter: () => {
      Player.hp = Math.min(Player.hp, 55);
      Player.flasks = Math.max(1, Player.flasks);
      Player.gauge = Player.maxGauge;
      Effects.spawnFloatingText(Player.x, Player.y - 30, '模擬負傷！[E]で回復せよ', '#ff9966', 18);
    },
  },
];

export class TrainingManager {
  active = false;
  mode: TrainingMode = 'NONE';
  stepIndex = 0;
  counters: StepProgressCounters = emptyCounters();
  persisted: PersistedTrainingState = { completed: false, promptDismissed: false };
  allStepsCompleted = false;
  clothVolcanosDefeated = false;
  instructorTip = '';
  tipAlert = false;
  tipAlertTimer = 0;
  stepTransitionTimer = 0;
  justCompletedBanner: string | null = null;
  private onDirty: (() => void) | null = null;

  sandbox: TrainingSandboxOptions = {
    opponent: 'AUTOMATON',
    behavior: 'IDLE',
    immortal: true,
    infiniteGauge: false,
    infiniteFlasks: true,
  };

  constructor(onDirty?: () => void) {
    this.onDirty = onDirty ?? null;
    this.loadPersisted();
  }

  private loadPersisted() {
    try {
      const raw = localStorage.getItem(TRAINING_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedTrainingState>;
        this.persisted = {
          completed: Boolean(parsed.completed),
          promptDismissed: Boolean(parsed.promptDismissed),
        };
      }
    } catch {
      // Ignore storage errors
    }
  }

  private readOnly = false;

  setReadOnly(readOnly: boolean) {
    this.readOnly = readOnly;
  }

  private savePersisted() {
    if (this.readOnly) return;
    try {
      localStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(this.persisted));
    } catch {
      // Ignore storage errors
    }
  }

  dismissPrompt() {
    if (this.persisted.promptDismissed) return;
    if (this.readOnly) {
      this.onDirty?.();
      return;
    }
    this.persisted.promptDismissed = true;
    this.savePersisted();
    this.onDirty?.();
  }

  start(mode: 'GUIDED' | 'SANDBOX') {
    this.active = true;
    this.mode = mode;
    this.allStepsCompleted = mode === 'SANDBOX' ? (this.readOnly || this.persisted.completed) : false;
    this.clothVolcanosDefeated = false;
    this.justCompletedBanner = null;
    this.stepTransitionTimer = 0;
    this.tipAlert = false;
    this.tipAlertTimer = 0;

    if (!this.persisted.promptDismissed) {
      this.persisted.promptDismissed = true;
      this.savePersisted();
    }

    TrainingAutomaton.setTrainingCallbacks({
      onParried: () => this.handleAutomatonParried(),
      onAttackAvoided: (tone, usedEvade) => this.handleAutomatonAvoided(tone, usedEvade),
      onStaggered: () => this.handleAutomatonStaggered(),
    });
    ClothVolcanosBoss.setDefeatedCallback(() => this.handleClothVolcanosDefeated());

    if (mode === 'GUIDED') {
      this.sandbox.opponent = 'AUTOMATON';
      this.enterStep(0);
    } else {
      this.applySandboxRule();
      this.instructorTip =
        this.sandbox.opponent === 'CLOTH_VOLCANOS'
          ? 'ボス模擬戦闘：布巨人 ゔぉるかのす（第1形態のみ・攻撃力1/5）！ 本番の型を見極めろ！'
          : '自由練習モード：右上の設定でカラクリ兵の動きやボス模擬戦闘をいつでも切り替えられるぞ。';
    }
    this.onDirty?.();
  }

  stop() {
    this.active = false;
    this.mode = 'NONE';
    this.sandbox.opponent = 'AUTOMATON';
    this.clothVolcanosDefeated = false;
    this.justCompletedBanner = null;
    this.stepTransitionTimer = 0;
    TrainingAutomaton.setTrainingCallbacks({});
    ClothVolcanosBoss.setDefeatedCallback(null);
    this.onDirty?.();
  }

  enterStep(idx: number) {
    const clamped = Math.max(0, Math.min(GUIDED_STEPS.length - 1, idx));
    this.mode = 'GUIDED';
    this.sandbox.opponent = 'AUTOMATON';
    this.clothVolcanosDefeated = false;
    this.stepIndex = clamped;
    this.counters = emptyCounters();
    this.allStepsCompleted = false;
    this.justCompletedBanner = null;
    this.stepTransitionTimer = 0;
    this.tipAlert = false;
    this.tipAlertTimer = 0;

    const def = GUIDED_STEPS[clamped];
    this.instructorTip = def.baseTip;
    TrainingAutomaton.hp = TrainingAutomaton.maxHp;
    TrainingAutomaton.delayedHp = TrainingAutomaton.maxHp;
    TrainingAutomaton._fatalTaken = false;
    TrainingAutomaton.setRule(def.rule);
    if (TrainingAutomaton.state === 'STAGGER') {
      TrainingAutomaton.state = 'IDLE';
      TrainingAutomaton.stateTimer = 0;
      TrainingAutomaton._posture = 0;
    }
    def.onEnter?.();
    this.onDirty?.();
  }

  switchToSandbox() {
    this.mode = 'SANDBOX';
    this.clothVolcanosDefeated = false;
    this.justCompletedBanner = null;
    this.stepTransitionTimer = 0;
    this.tipAlert = false;
    this.tipAlertTimer = 0;
    this.applySandboxRule();
    this.instructorTip =
      this.sandbox.opponent === 'CLOTH_VOLCANOS'
        ? 'ボス模擬戦闘：布巨人 ゔぉるかのす（第1形態のみ・攻撃力1/5）！ 本番の型を見極めろ！'
        : '自由練習モード起動！ カラクリ稽古や「ボス模擬戦闘」を好きなだけ試そう。';
    this.onDirty?.();
  }

  setSandboxOptions(patch: Partial<TrainingSandboxOptions>) {
    const prevOpponent = this.sandbox.opponent;
    this.sandbox = { ...this.sandbox, ...patch, immortal: true };
    if (patch.opponent && patch.opponent !== prevOpponent) {
      this.clothVolcanosDefeated = false;
      this.tipAlert = false;
      this.tipAlertTimer = 0;
      this.instructorTip =
        this.sandbox.opponent === 'CLOTH_VOLCANOS'
          ? 'ボス模擬戦闘：布巨人 ゔぉるかのす（第1形態・攻撃力1/5）！ 本番さながらの戦いで型を見極めろ！'
          : '自由練習モード：右上の設定でカラクリ兵の動きやボス模擬戦闘をいつでも切り替えられるぞ。';
    }
    if (this.mode === 'SANDBOX') {
      this.applySandboxRule();
    }
    this.onDirty?.();
  }

  markClothVolcanosReset() {
    this.clothVolcanosDefeated = false;
    this.tipAlert = false;
    this.tipAlertTimer = 0;
    this.instructorTip = 'ボス模擬戦闘：布巨人 ゔぉるかのす（第1形態・攻撃力1/5）！ 本番さながらの戦いで型を見極めろ！';
    this.onDirty?.();
  }

  handleClothVolcanosPlayerDefeated() {
    if (!this.active) return;
    this.mode = 'SANDBOX';
    this.sandbox.opponent = 'AUTOMATON';
    this.clothVolcanosDefeated = false;
    this.tipAlert = false;
    this.tipAlertTimer = 0;
    this.applySandboxRule();
    this.instructorTip =
      '惜しかったな、大丈夫か？ あの布人形でも実戦並みの手強さだ。落ち込む必要はない、ここで間合いを整えて再挑戦だ！';
    Effects.spawnFloatingText(Player.x, Player.y - 34, '教官「大丈夫か！ ここで立て直そう！」', '#ffe066', 18);
    this.onDirty?.();
  }

  handleClothVolcanosReturned() {
    if (!this.active) return;
    this.mode = 'SANDBOX';
    this.sandbox.opponent = 'AUTOMATON';
    this.clothVolcanosDefeated = false;
    this.tipAlert = false;
    this.tipAlertTimer = 0;
    this.applySandboxRule();
    this.instructorTip =
      'カラクリ稽古場に戻ったぞ。準備が整ったら「ボス模擬戦闘」から再挑戦しよう！';
    this.onDirty?.();
  }

  private handleClothVolcanosDefeated() {
    if (!this.active || this.mode !== 'SANDBOX') return;
    this.clothVolcanosDefeated = true;
    this.tipAlert = false;
    this.tipAlertTimer = 0;
    this.instructorTip =
      '見事だ！ 巨像の動きを完全に捌ききったな！ 古代遺跡の本物・ヴォルカノス戦でもその腕前を存分に振るえ！（※再入場で復活するぞ）';
    Effects.spawnFloatingText(Player.x, Player.y - 40, '教官「見事な勝利だ！！」', '#ffe066', 22);
    this.onDirty?.();
  }

  private applySandboxRule() {
    if (this.sandbox.opponent === 'CLOTH_VOLCANOS') {
      TrainingAutomaton.setRule('IDLE');
      return;
    }
    const b = this.sandbox.behavior;
    const rule: AutomatonRule =
      b === 'IDLE'
        ? 'IDLE'
        : b === 'YELLOW_PARRY'
          ? 'SANDBOX_YELLOW'
          : b === 'MIXED_EVADE'
            ? 'SANDBOX_MIXED'
            : 'SANDBOX_SPARRING';
    TrainingAutomaton.setRule(rule);
  }

  private setAlertTip(msg: string, duration = 180) {
    this.instructorTip = msg;
    this.tipAlert = true;
    this.tipAlertTimer = duration;
    this.onDirty?.();
  }

  update(dt: number) {
    if (!this.active) return;

    // Protect player from dying in all Automaton training (disabled in Cloth Volcanos Boss Mock Battle)
    const isAutomatonTraining =
      this.mode === 'GUIDED' || (this.mode === 'SANDBOX' && this.sandbox.opponent === 'AUTOMATON');
    if (isAutomatonTraining) {
      if (Player.hp <= 15 && Player.state !== 'DEAD') {
        Player.hp = Player.maxHp;
        Sound.confirm();
        Effects.spawnParticles(Player.x, Player.y - 12, '#55ff99', 14, 2.5, 2);
        Effects.spawnFloatingText(Player.x, Player.y - 28, '教官の応急処置！ HP全快', '#55ff99', 18);
      }
    }

    if (this.mode === 'GUIDED') {
      if (this.stepIndex === 6 && Player.gauge < Player.maxGauge && this.counters.ultHits === 0) {
        Player.gauge = Math.min(Player.maxGauge, Player.gauge + 1.8 * dt);
      }
      if (Player.flasks === 0 && this.stepIndex === 6 && this.counters.heals === 0) {
        Player.flasks = 1;
      }
    } else if (this.mode === 'SANDBOX' && this.sandbox.opponent === 'AUTOMATON') {
      if (this.sandbox.infiniteGauge && Player.gauge < Player.maxGauge) {
        Player.gauge = Player.maxGauge;
      }
      if (this.sandbox.infiniteFlasks && Player.flasks < Player.maxFlasks) {
        Player.flasks = Player.maxFlasks;
      }
    }

    if (this.tipAlertTimer > 0) {
      this.tipAlertTimer -= dt;
      if (this.tipAlertTimer <= 0) {
        this.tipAlert = false;
        this.instructorTip =
          this.mode === 'GUIDED'
            ? GUIDED_STEPS[this.stepIndex].baseTip
            : this.sandbox.opponent === 'CLOTH_VOLCANOS'
              ? this.clothVolcanosDefeated
                ? '見事だ！ 巨像の動きを完全に捌ききったな！ 古代遺跡の本物・ヴォルカノス戦でもその腕前を存分に振るえ！（※再入場で復活するぞ）'
                : 'ボス模擬戦闘：布巨人 ゔぉるかのす（第1形態のみ・攻撃力1/5）！ 本番の型を見極めろ！'
              : '自由練習モード：右上の設定でカラクリ兵の動きやボス模擬戦闘をいつでも切り替えられるぞ。';
        this.onDirty?.();
      }
    }

    if (this.stepTransitionTimer > 0) {
      this.stepTransitionTimer -= dt;
      if (this.stepTransitionTimer <= 0) {
        if (this.stepIndex < GUIDED_STEPS.length - 1) {
          this.enterStep(this.stepIndex + 1);
        } else {
          this.justCompletedBanner = '全7段階の模擬訓練を修了！ 自由練習モードが開放されました！';
          this.allStepsCompleted = true;
          this.onDirty?.();
        }
      }
    }
  }

  handlePlayerEvent(ev: PlayerTrainingEvent) {
    if (!this.active) return;

    if (ev.type === 'STAMINA_EXHAUSTED') {
      this.setAlertTip(
        'スタミナ切れ（赤点滅）だ！ 回復が始まるまで回避とパリィが機能しないので無理に連打するな！',
        210
      );
    } else if (ev.type === 'PARRY_PENALTY' && this.mode === 'GUIDED' && this.stepIndex === 3) {
      this.setAlertTip('[C]の連打は禁物だ！ 連打ペナルティでジャストパリィ受付時間が縮んでしまうぞ！', 180);
    } else if (ev.type === 'GUARD_EARLY' && this.mode === 'GUIDED' && this.stepIndex === 3) {
      this.setAlertTip(
        '惜しい、早押しガードだ！ 通常ガードはスタミナと小ダメージを負う。黄閃光が収束する瞬間に [C]！',
        190
      );
    } else if (ev.type === 'GUARD_CRUSH') {
      this.setAlertTip(
        '紫閃光をガードしたな！ 紫攻撃はガードを一発で砕き無防備にする。必ず [Shift] か [X] で避けろ！',
        210
      );
    } else if (ev.type === 'HIT_UNPARRYABLE') {
      this.setAlertTip(
        '赤・紫の閃光はパリィ不可だ！ 予兆の色を見て [Shift] 無敵回避か [X] ワイヤーで離脱せよ！',
        200
      );
    }

    if (this.mode !== 'GUIDED' || this.stepTransitionTimer > 0 || this.allStepsCompleted) return;

    let changed = false;
    switch (ev.type) {
      case 'MOVE':
        if (this.stepIndex === 0 && this.counters.moveFrames < 12) {
          this.counters.moveFrames++;
          if (this.counters.moveFrames === 12) changed = true;
        }
        break;
      case 'DOUBLE_JUMP':
        if (this.stepIndex === 0) {
          this.counters.doubleJumps++;
          changed = true;
        }
        break;
      case 'DASH':
        if (this.stepIndex === 0) {
          this.counters.dashes++;
          changed = true;
        }
        break;
      case 'WIRE':
        if (this.stepIndex === 1) {
          this.counters.wires++;
          changed = true;
        }
        break;
      case 'JUST_PARRY':
        if (this.stepIndex === 3) {
          this.counters.parries++;
          changed = true;
        }
        break;
      case 'HEAL':
        if (this.stepIndex === 6) {
          this.counters.heals++;
          changed = true;
        }
        break;
      case 'ATTACK_HIT':
        if (this.stepIndex === 2) {
          if (ev.attackType === 'NORMAL3') {
            this.counters.normal3Hits++;
            changed = true;
          } else if (ev.attackType === 'CHARGE_SLASH') {
            this.counters.chargeHits++;
            changed = true;
          } else if (ev.attackType === 'PLUNGE') {
            this.counters.plungeHits++;
            changed = true;
          }
        } else if (this.stepIndex === 3 && ev.attackType === 'COUNTER') {
          this.counters.counterHits++;
          changed = true;
        } else if (this.stepIndex === 5 && ev.attackType === 'FATAL') {
          this.counters.fatalHits++;
          changed = true;
        } else if (
          this.stepIndex === 6 &&
          (ev.attackType === 'ULT' || ev.attackType === 'TRUE_ULT')
        ) {
          this.counters.ultHits++;
          changed = true;
        }
        break;
    }

    if (changed) {
      this.checkStepCompletion();
      this.onDirty?.();
    }
  }

  private handleAutomatonParried() {
    if (!this.active || this.mode !== 'GUIDED' || this.stepTransitionTimer > 0) return;
    // Also handled via JUST_PARRY player event, no double increment needed
  }

  private handleAutomatonAvoided(tone: 'RED' | 'PURPLE', usedEvade: boolean) {
    if (!this.active || this.mode !== 'GUIDED' || this.stepIndex !== 4 || this.stepTransitionTimer > 0) return;
    const farOrAir = Math.abs(Player.x - TrainingAutomaton.x) > 84 || !Player.grounded;
    if (!usedEvade && !farOrAir) return;

    if (tone === 'RED' && this.counters.avoidedRed === 0) {
      this.counters.avoidedRed = 1;
      Effects.spawnFloatingText(Player.x, Player.y - 28, '赤閃光 回避成功!', '#ff8866', 18);
      Sound.select();
    } else if (tone === 'PURPLE' && this.counters.avoidedPurple === 0) {
      this.counters.avoidedPurple = 1;
      Effects.spawnFloatingText(Player.x, Player.y - 28, '紫閃光 回避成功!', '#e599ff', 18);
      Sound.select();
    }
    this.checkStepCompletion();
    this.onDirty?.();
  }

  private handleAutomatonStaggered() {
    if (!this.active || this.mode !== 'GUIDED' || this.stepIndex !== 5 || this.stepTransitionTimer > 0) return;
    this.counters.staggered++;
    this.checkStepCompletion();
    this.onDirty?.();
  }

  private checkStepCompletion() {
    const def = GUIDED_STEPS[this.stepIndex];
    if (!def.isComplete(this.counters)) return;

    Sound.confirm();
    Effects.triggerFlash(0.22, '#ffe066');
    const isFinal = this.stepIndex === GUIDED_STEPS.length - 1;
    if (isFinal) {
      this.persisted.completed = true;
      this.persisted.promptDismissed = true;
      this.savePersisted();
      this.justCompletedBanner = '★ 全課題クリア！ 訓練修了おめでとう！';
      Effects.spawnFloatingText(Player.x, Player.y - 36, '模擬訓練 修了！！', '#ffe066', 26);
      this.stepTransitionTimer = 68;
    } else {
      this.justCompletedBanner = `課題 0${this.stepIndex + 1} 達成！`;
      Effects.spawnFloatingText(Player.x, Player.y - 34, 'CHECK CLEAR!', '#ffe066', 22);
      this.stepTransitionTimer = 54;
    }
  }

  getSnapshot(): TrainingUISnapshot | null {
    if (!this.active) return null;
    const def = GUIDED_STEPS[this.stepIndex];
    return {
      active: true,
      mode: this.mode,
      stepIndex: this.stepIndex,
      totalSteps: GUIDED_STEPS.length,
      stepTitle: def.title,
      stepSummary: def.summary,
      keyHints: def.keyHints,
      instructorTip: this.instructorTip,
      tipAlert: this.tipAlert,
      checklist: def.checklist(this.counters),
      justCompletedBanner: this.justCompletedBanner,
      allStepsCompleted: this.allStepsCompleted,
      clothVolcanosDefeated: this.clothVolcanosDefeated,
      sandbox: { ...this.sandbox },
    };
  }
}
