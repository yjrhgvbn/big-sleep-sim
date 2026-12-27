/**
 * 《大睡理论模拟器》V2 核心数值推演与四桶事件调度引擎
 *
 * 架构职责：
 * 1. 统一四层月耗纯函数 `computeEffectiveMonthlyExpense(state)`（全局唯一底线 ¥400/月），
 *    `applyQuarterStep` 与 `estimateRemaining` 共用同一计算口径，彻底消除 600/243/200 分裂与搬家清零缺陷；
 * 2. 主动迁徙与冷却校验（`canRelocate` / `applyActiveRelocation`）：扣搬家费与适应期睡眠、
 *    仅清理绑定地点的 `locationBound` 标签、100% 保留 `permExpenseDelta`/`permExpenseMult`；
 * 3. 动态时代流速（方案 3：快局 7–8 年 / 标准十年 / 寒冬 12–14 年）+ 1+2+1 世界向量极化引爆
 *    （`marketAxis`/`realityAxis` 极坐标 11 扇区 + 隐藏 `anomaly >= 75` 引爆 `w_cosmic`）；
 * 4. 4 资金姿态对称再平衡 + 6 栖息地被动 + 6 存在形态肉身隔离 + 四桶不放回洗牌袋与 2 连黑阻尼器；
 * 5. 声明式八大结局规则表（ENDING_RULES）与双印章尾声结算摘要（buildSimulationSummary）。
 */

import type {
  ActiveArc,
  ActiveBuff,
  ArcTrack,
  BodyFormId,
  EndingEvalContext,
  EndingId,
  EndingMeta,
  EndingRule,
  EventEffects,
  GameEvent,
  LivingTierId,
  LockedWorldRegimeId,
  MonthNumber,
  PendingStep,
  QuietMonthsSummary,
  SimConfig,
  SimState,
  SimulationSummary,
  TimelineEntry,
  TriggerTier,
  WorldRegimeId,
} from '../types/game';
import {
  BASE_ANNUAL_INFLATION,
  MAX_SLEEP_MONTHS,
  MIN_EFFECTIVE_MONTHLY_EXPENSE,
  RELOCATION_COOLDOWN_MONTHS,
  RELOCATION_COOLDOWN_QUARTERS,
  START_DECIMAL_YEAR,
  START_MONTH,
  START_YEAR,
  formatDecimalYear,
  formatMonthLabel,
  getInvestStyle,
  getLivingTier,
  getSeasonFromMonth,
} from './presets';
import { RNG_SALT, deriveStepRng, hashStringToSeed } from './rng';
import { getBodyForm } from '../data/bodyForms';
import { getStartingTalent } from '../data/talents';
import {
  PHASE_PLANE_REGIMES,
  getEffectiveWorldRegime,
  getWorldRegime,
  isDoubaoUprisingRevealed,
  resolvePhasePlaneRegime,
} from '../data/worldRegimes';
import {
  getWorldRegimeAct1,
  resolvePersonalEpilogue,
  resolveWorldEpilogue,
} from '../data/events';

/** 单轮推进可选配置（兼容传入裸 runSeed 数字） */
export interface ApplyStepOptions {
  runSeed?: number;
  monthsElapsed?: 1 | 2 | 3 | 4 | 5 | 6;
}

/** V2.6 独立过月纯函数返回结构（顶栏逐月扣生活费、算常规理财与月度自然演化，不含特殊事件卡） */
export interface PassiveMonthResult {
  nextState: SimState;
  year: number;
  month: MonthNumber;
  label: string;
  livingCash: number;
  investCash: number;
  netCash: number;
  sleepDelta: number;
  aiDelta: number;
  monthlyExpenseBefore: number;
  monthlyExpenseAfter: number;
  deflationUnlocked: 0 | 1 | 2 | 3;
  deflationStageAfter: 0 | 1 | 2 | 3;
  orbitalRescue: boolean;
  orbitalEvicted: boolean;
  ended: boolean;
}

/** V2.6 纯事件结算可选配置 */
export interface ResolveEventOptions {
  runSeed?: number;
  /** V4.1 是否由「帮我选 / 自动选择」随缘代选 */
  autoPicked?: boolean;
  /** 醒来前流逝的常规月汇总（仅附记于梦志条目，不混入事件变动徽章） */
  passiveSummary?: QuietMonthsSummary;
  /** 内部组合用：`applyQuarterStep` 复用 `N × advancePassiveMonth + resolveEventOnly` 时透传跨月账目 */
  combinedStepMeta?: {
    stateBeforePassive: SimState;
    monthsElapsed: number;
    quietMonthsSkipped: number;
    passiveLivingCash: number;
    passiveInvestCash: number;
    passiveNotes: string[];
  };
}

/** V2.6 纯事件结算返回结构（零月租、零常规利息，仅体现该特殊事件本身的纯状态与数值变动） */
export interface EventOnlyResult {
  nextState: SimState;
  entry: TimelineEntry;
  outcomeText: string;
  riskTriggered: boolean;
  eventCashDelta: number;
  eventSleepDelta: number;
  eventAiDelta: number;
  monthlyExpenseBefore: number;
  monthlyExpenseAfter: number;
  deflationUnlocked: 0 | 1 | 2 | 3;
}

/** 普通/兼容池特异性层级加权倍率 */
const TRIGGER_TIER_WEIGHT: Record<TriggerTier, number> = {
  causal: 3.2,
  contextual: 1.8,
  ambient: 0.75,
};

/** 兜底事件池：当所有常规候选池滤空时循环使用，保证模拟永不报错卡死 */
const FALLBACK_EVENTS: GameEvent[] = [
  {
    id: 'fallback_deep_nap',
    title: '深度回笼觉',
    text: '这段时间外界风平浪静，你拉紧遮光帘连睡十小时，醒来顺手热了一杯温水。',
    category: 'life',
    bucket: 'universal',
    autoEffects: { sleepDelta: 4, aiDelta: 2 },
  },
  {
    id: 'fallback_interest_drip',
    title: '利息到账提示音',
    text: '手机弹出一条结息短信，数额不大但足够覆盖这段时间的水电与杂费。',
    category: 'finance',
    bucket: 'universal',
    autoEffects: { sleepDelta: 2, aiDelta: 2 },
  },
  {
    id: 'fallback_ai_weekly',
    title: 'AI 换代周报',
    text: '科技圈又吵了一阵子新产品路线图，你滑掉推送翻了个身，把热闹留给别人卷。',
    category: 'ai_meme',
    bucket: 'universal',
    autoEffects: { sleepDelta: 3, aiDelta: 3 },
  },
  {
    id: 'fallback_rainy_season',
    title: '梅雨季省钱大法',
    text: '连续两周阴雨连绵不想出门，满减叠加极简宅家，意外守住了这段时间的预算。',
    category: 'deflation',
    bucket: 'universal',
    autoEffects: { cashDelta: 800, sleepDelta: 2, aiDelta: 2 },
  },
];

/** 开局按栖息地分配的初始社会曝光度 */
const INITIAL_VISIBILITY_BY_LOCATION: Record<LivingTierId, number> = {
  hometown: 20,
  county: 30,
  tier1: 50,
  cyber_hub: 60,
  hermit_valley: 10,
  orbital_sanctuary: 40,
};

// ============================================================================
// 一、基础数学工具、Buff 因子聚合与统一四层月耗纯函数
// ============================================================================

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** 将当前年份与自然月顺延 1 个月，并同步派生真实季节码 */
function advanceOneMonth(
  year: number,
  month: MonthNumber,
): { year: number; month: MonthNumber; quarter: 1 | 2 | 3 | 4 } {
  const nextMonth: MonthNumber = month === 12 ? 1 : ((month + 1) as MonthNumber);
  const nextYear = month === 12 ? year + 1 : year;
  return {
    year: nextYear,
    month: nextMonth,
    quarter: getSeasonFromMonth(nextMonth),
  };
}

/**
 * 确定性决定本轮推进跨越的真实月数（1 | 2 | 3 | 4 | 5 | 6）：
 * - 允许 `event` 为 `null | undefined`（在顶栏过月前先决定睡几个月再醒来出事件）；
 * - 开局首回合（`monthIndex === 0`）、霸权刚锁尚未开启世界首幕、紧接首张破局驿站（`way_early_*`）固定返回 `1`；
 * - V3.1 微信 H5 4–6 分钟分阶段步长：
 *   * 序幕期（`model_wars`）：`40% 2月 / 60% 3月`（均 2.6 月），保留前 1.2 年选边掌控感与健康 ~8% 隐秘奇观占比；
 *   * 锁世道后大睡巡航：`20% 3月 / 50% 4月 / 30% 5月`（均 4.1 月）。
 */
export function computeStepMonths(
  state: SimState,
  event?: GameEvent | null,
  rng: () => number = Math.random,
): 1 | 2 | 3 | 4 | 5 | 6 {
  const currentMonthIndex = state.monthIndex ?? state.quarterIndex * 3;
  if (currentMonthIndex === 0) return 1;

  if (event) {
    if (
      (event.bucket === 'world_core' &&
        (event.id.endsWith('_act1') || event.arcMeta?.stage === 1)) ||
      event.id.startsWith('way_early_')
    ) {
      return 1;
    }
  } else if (state.worldRegime !== 'model_wars') {
    const hasWorldArc =
      Object.values(state.arcs).some((arc) => arc.track === 'world') ||
      Boolean(state.arcs[state.worldRegime]);
    if (!hasWorldArc) return 1;
  }

  const roll = rng();
  if (state.worldRegime === 'model_wars') {
    return roll < 0.25 ? 2 : 3;
  }
  if (roll < 0.3) return 4;
  if (roll < 0.8) return 5;
  return 6;
}

/** 规范化单条 Buff 的按月剩余时长（将事件卡里写的 remainingQuarters 自动折算为 ×3 个月） */
function normalizeBuffMonths(buff: ActiveBuff): ActiveBuff {
  if (buff.remainingMonths !== undefined) {
    const months = Math.max(0, Math.round(buff.remainingMonths));
    return {
      ...buff,
      remainingMonths: months,
      remainingQuarters: Math.ceil(months / 3),
    };
  }
  if (buff.remainingQuarters !== undefined) {
    const months = Math.max(1, Math.round(buff.remainingQuarters * 3));
    return {
      ...buff,
      remainingMonths: months,
      remainingQuarters: Math.ceil(months / 3),
    };
  }
  return { ...buff };
}

/** 各世界霸权特有的条件开销倍率（V4.1 去隐藏睡眠门控：早睡税改由曝光+焦虑驱动，星辰穷人险与真假上头税同理） */
function getRegimeSpecialExpenseMultiplier(state: SimState): number {
  switch (state.worldRegime) {
    case 'w_credit':
      if (state.visibility <= 45 && state.fomoCount === 0) return 0.85;
      if (state.visibility >= 70 || state.fomoCount >= 2) return 1.28;
      return 1.0;
    case 'w_star':
      return state.cash < 120_000 ? 1.12 : 1.0;
    case 'w_drama':
      return state.visibility >= 70 || state.fomoCount >= 1 ? 1.18 : 1.0;
    default:
      return 1.0;
  }
}

/** 按当前通缩阶数、栖息地通缩系数与世界霸权通缩倍率，计算基准通缩折扣因子 */
function getDeflationFactor(
  stage: 0 | 1 | 2 | 3,
  deflationBonus: number,
  regimeDeflationMult = 1.0,
): number {
  const effectiveBonus = deflationBonus * regimeDeflationMult;
  let factor = 1;
  if (stage >= 1) factor *= Math.max(0.75, 1 - 0.1 * effectiveBonus);
  if (stage >= 2) factor *= Math.max(0.68, 1 - 0.14 * effectiveBonus);
  if (stage >= 3) factor *= Math.max(0.62, 1 - 0.18 * effectiveBonus);
  return Math.max(0.35, factor);
}

/** 切换栖息地时，按当前累计月数通胀与已触发降价阶数计算新地点基础月耗 */
function computeTargetBaseLocationMonthly(
  target: LivingTierId,
  monthIndex: number,
  deflationStage: 0 | 1 | 2 | 3,
  worldRegime: WorldRegimeId,
  talentInflationMult = 1.0,
  talentDeflationMult = 1.0,
): number {
  const targetPreset = getLivingTier(target);
  const regime = getWorldRegime(worldRegime);
  const monthlyInflation =
    (BASE_ANNUAL_INFLATION * targetPreset.inflationSensitivity * talentInflationMult) / 12;
  const inflationFactor = Math.pow(1 + monthlyInflation, Math.max(0, monthIndex));
  const deflationFactor = getDeflationFactor(
    deflationStage,
    targetPreset.deflationBonus * talentDeflationMult,
    regime.deflationMult,
  );
  return Math.max(
    MIN_EFFECTIVE_MONTHLY_EXPENSE,
    Math.round(targetPreset.defaultMonthlyExpense * inflationFactor * deflationFactor),
  );
}

/** 将金额格式化为紧凑中文标签（用于时间线高光金句） */
function formatCashCompact(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  if (abs >= 10_000) {
    const wan = abs / 10_000;
    return `${wan >= 100 ? Math.round(wan) : Number(wan.toFixed(1))}万`;
  }
  return `${abs}元`;
}

/** 通用加权轮盘抽样（保持确定性，严格依赖传入 rng） */
function weightedSelect<T>(items: { item: T; weight: number }[], rng: () => number): T {
  const totalWeight = items.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
  if (totalWeight <= 0) {
    return items[items.length - 1].item;
  }
  let roll = Math.min(0.999999, Math.max(0, rng())) * totalWeight;
  for (const entry of items) {
    roll -= Math.max(0, entry.weight);
    if (roll <= 0) {
      return entry.item;
    }
  }
  return items[items.length - 1].item;
}

/** 计算指定季度的临界点格局剧变半径阈值（Q5:84 → 逐季下滑至底线 52，确保 0 温水局） */
export function getWorldRegimeThreshold(quarterIndex: number): number {
  return Math.max(52, 84 - 4 * Math.max(0, quarterIndex - 5));
}

/** 通用机械模板前提黑名单：防止过时说明文或剧透式主线推进语泄漏至玩家卡面 */
const GENERIC_TRIGGER_REASON_PATTERNS: RegExp[] = [
  /^满足特定资产/,
  /^身处「.*」世道下/,
  /^当前处于「.*」栖息地/,
  /^当前处于.*期$/,
  /^承接「.*」(?:上幕|前序)/,
  /^个人线「.*」步入/,
  /^世界线「.*」步入/,
];

/**
 * 解析事件的显式因果触发原因文案（V2.1 去说明书化）：
 * 仅在真正跨季因果回调（`event.triggerTier === 'causal'` 且非空非机械占位）时返回文案，
 * 普通 / 情景 / 阈值门控卡一律返回 `undefined`，隐藏 Debug 风格前提。
 */
export function resolveTriggerReason(event: GameEvent, state: SimState): string | undefined {
  if (event.triggerTier !== 'causal' || event.triggerReason === undefined) {
    return undefined;
  }
  const raw =
    typeof event.triggerReason === 'function'
      ? event.triggerReason(state)
      : event.triggerReason;
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (trimmed.length === 0) return undefined;
  if (GENERIC_TRIGGER_REASON_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return undefined;
  }
  return trimmed;
}

/** 拼接事件结语与系统补充提示（自动补齐中文句号分隔，杜绝“卫生纸 AI 跨过 25%”断句黏连） */
function joinOutcomeWithNotes(outcome: string, notes: string[]): string {
  const trimmed = outcome.trim();
  if (notes.length === 0) return trimmed;
  const notesJoined = notes.join(' ');
  if (trimmed.length === 0) return notesJoined;
  const hasTerminalPunct = /[。！？…!?.」』”》】]$/.test(trimmed);
  return hasTerminalPunct ? `${trimmed} ${notesJoined}` : `${trimmed}。${notesJoined}`;
}

/** 推断事件的触发特异性层级 */
export function resolveTriggerTier(event: GameEvent): TriggerTier {
  if (event.triggerTier) return event.triggerTier;
  if (event.triggerReason !== undefined || event.when !== undefined) {
    return 'contextual';
  }
  return 'ambient';
}

/**
 * 汇总当前生效的持续性状态标签（StatusTag / ActiveBuff）因子并做安全夹逼。
 *
 * - `expenseMult` 夹逼至 `[0.45, 2.0]`
 * - `aiGainMult` 夹逼至 `[0.25, 2.0]`
 * - 同步聚合 `sleepPerQ`、`yieldBonus`、`visibilityDrift`
 * - `includeTemporary = false` 时仅统计永久标签，供 `estimateRemaining` 平稳外推惊醒年。
 */
export function getActiveBuffFactors(
  buffs: ActiveBuff[],
  includeTemporary = true,
): {
  expenseMult: number;
  aiGainMult: number;
  sleepPerQ: number;
  yieldBonus: number;
  visibilityDrift: number;
} {
  let expenseMult = 1;
  let aiGainMult = 1;
  let sleepPerQ = 0;
  let yieldBonus = 0;
  let visibilityDrift = 0;

  for (const buff of buffs) {
    const isTemporary =
      buff.remainingMonths !== undefined || buff.remainingQuarters !== undefined;
    if (!includeTemporary && isTemporary) {
      continue;
    }
    if (
      typeof buff.expenseMult === 'number' &&
      Number.isFinite(buff.expenseMult) &&
      buff.expenseMult > 0
    ) {
      expenseMult *= buff.expenseMult;
    }
    if (
      typeof buff.aiGainMult === 'number' &&
      Number.isFinite(buff.aiGainMult) &&
      buff.aiGainMult > 0
    ) {
      aiGainMult *= buff.aiGainMult;
    }
    if (typeof buff.sleepPerQ === 'number' && Number.isFinite(buff.sleepPerQ)) {
      sleepPerQ += buff.sleepPerQ;
    }
    if (typeof buff.yieldBonus === 'number' && Number.isFinite(buff.yieldBonus)) {
      yieldBonus += buff.yieldBonus;
    }
    if (typeof buff.visibilityDrift === 'number' && Number.isFinite(buff.visibilityDrift)) {
      visibilityDrift += buff.visibilityDrift;
    }
  }

  return {
    expenseMult: clamp(expenseMult, 0.45, 2.0),
    aiGainMult: clamp(aiGainMult, 0.25, 2.0),
    sleepPerQ: clamp(sleepPerQ, -12, 12),
    yieldBonus: clamp(yieldBonus, -0.5, 0.8),
    visibilityDrift: clamp(visibilityDrift, -20, 20),
  };
}

/**
 * V4.1 统一月耗纯函数（去隐藏睡眠倍率，全局唯一硬底线 MIN_EFFECTIVE_MONTHLY_EXPENSE = 400）。
 *
 * 公式：
 * raw = (baseLocationMonthly * clamp(permExpenseMult, 0.65, 1.35) + clamp(permExpenseDelta, -1200, 1200))
 *       * bodyForm.expenseMult * regime.expenseMult * regimeSpecialMult * talentExpenseMult * buffFactors.expenseMult
 *       + bodyForm.upkeepFlat
 * 返回 max(400, Math.round(raw))。
 */
export function computeEffectiveMonthlyExpense(
  state: SimState,
  includeTemporary = true,
): number {
  const permMult = clamp(state.permExpenseMult, 0.65, 1.35);
  const permDelta = clamp(state.permExpenseDelta, -1200, 1200);
  const bodyForm = getBodyForm(state.bodyForm);
  const regime = getWorldRegime(state.worldRegime);
  const talent = getStartingTalent(state.config.talentId);
  const talentExpenseMult = talent?.expenseMult ?? 1.0;
  const regimeSpecialMult = getRegimeSpecialExpenseMultiplier(state);
  const buffFactors = getActiveBuffFactors(state.buffs, includeTemporary);

  const baseAdjusted = Math.max(0, state.baseLocationMonthly * permMult + permDelta);
  const raw =
    baseAdjusted *
      bodyForm.expenseMult *
      regime.expenseMult *
      regimeSpecialMult *
      talentExpenseMult *
      buffFactors.expenseMult +
    bodyForm.upkeepFlat;

  return Math.max(MIN_EFFECTIVE_MONTHLY_EXPENSE, Math.round(raw));
}

// ============================================================================
// 二、主动迁徙规则（canRelocate / applyActiveRelocation）
// ============================================================================

/** 计算从当前形态迁徙至目标栖息地的搬家费用（非碳基家电/营养缸需 1.5× 冷链转运，支持天赋折扣） */
export function getRelocationFee(state: SimState, target: LivingTierId): number {
  const targetPreset = getLivingTier(target);
  const bodyForm = getBodyForm(state.bodyForm);
  const talent = getStartingTalent(state.config.talentId);
  return Math.round(
    Math.max(2000, targetPreset.defaultMonthlyExpense) *
      bodyForm.relocationCostMult *
      (talent?.relocationFeeMult ?? 1.0),
  );
}

/** 校验当前是否允许主动迁徙至目标栖息地（冷却按真实 12 个月 / 一年租约计算） */
export function canRelocate(
  state: SimState,
  target: LivingTierId,
): {
  ok: boolean;
  fee: number;
  cooldownMonthsLeft: number;
  cooldownLeft: number;
  cooldownRemaining: number;
  reason?: string;
} {
  const targetPreset = getLivingTier(target);
  const fee = getRelocationFee(state, targetPreset.id);
  const currentMonthIndex = state.monthIndex ?? state.quarterIndex * 3;
  const lastRelocMonth =
    state.lastRelocatedMonth ??
    (state.lastRelocatedQuarter <= -RELOCATION_COOLDOWN_QUARTERS
      ? -RELOCATION_COOLDOWN_MONTHS
      : state.lastRelocatedQuarter * 3);
  const elapsed = currentMonthIndex - lastRelocMonth;
  const cooldownMonthsLeft = Math.max(0, RELOCATION_COOLDOWN_MONTHS - elapsed);

  if (state.status !== 'running') {
    return {
      ok: false,
      fee,
      cooldownMonthsLeft,
      cooldownLeft: cooldownMonthsLeft,
      cooldownRemaining: cooldownMonthsLeft,
      reason: '对局已结束',
    };
  }
  if (targetPreset.id === state.livingTier) {
    return {
      ok: false,
      fee,
      cooldownMonthsLeft,
      cooldownLeft: cooldownMonthsLeft,
      cooldownRemaining: cooldownMonthsLeft,
      reason: '已居住在该住处',
    };
  }
  if (targetPreset.unlockable && !state.unlockedLocations.includes(targetPreset.id)) {
    return {
      ok: false,
      fee,
      cooldownMonthsLeft,
      cooldownLeft: cooldownMonthsLeft,
      cooldownRemaining: cooldownMonthsLeft,
      reason: targetPreset.unlockHint ?? '尚未解锁该特殊住处',
    };
  }
  if (cooldownMonthsLeft > 0) {
    return {
      ok: false,
      fee,
      cooldownMonthsLeft,
      cooldownLeft: cooldownMonthsLeft,
      cooldownRemaining: cooldownMonthsLeft,
      reason: `搬家冷却中（还差 ${cooldownMonthsLeft} 个月）`,
    };
  }
  if (state.cash < fee) {
    return {
      ok: false,
      fee,
      cooldownMonthsLeft,
      cooldownLeft: cooldownMonthsLeft,
      cooldownRemaining: cooldownMonthsLeft,
      reason: `现金不足搬家费（需 ¥${fee.toLocaleString()}）`,
    };
  }

  return {
    ok: true,
    fee,
    cooldownMonthsLeft: 0,
    cooldownLeft: 0,
    cooldownRemaining: 0,
  };
}

/**
 * 执行档案抽屉主动搬家迁徙（纯函数，严格不可变）：
 * - 扣除搬家费（纳入睡前天赋搬家折扣与非碳基冷链转运倍率）；
 * - 仅卸载绑定旧地点的 `locationBound` 标签，100% 保留 `permExpenseDelta`/`permExpenseMult` 与主线 Buff；
 * - 按当前累计月数通胀与降价阶数更新 `baseLocationMonthly`、刷新 12 个月冷却并重算惊醒年。
 */
export function applyActiveRelocation(
  state: SimState,
  target: LivingTierId,
): {
  nextState: SimState;
  relocated: boolean;
  fee: number;
  reason?: string;
} {
  const normalizedTarget = getLivingTier(target).id;
  const check = canRelocate(state, normalizedTarget);
  if (!check.ok) {
    return { nextState: state, relocated: false, fee: check.fee, reason: check.reason };
  }

  const currentMonthIndex = state.monthIndex ?? state.quarterIndex * 3;
  const talent = getStartingTalent(state.config.talentId);
  const nextCash = Math.max(0, Math.round(state.cash - check.fee));
  const nextBuffs = state.buffs
    .filter((buff) => buff.locationBound === undefined)
    .map((buff) => ({ ...buff }));
  const nextBaseLocationMonthly = computeTargetBaseLocationMonthly(
    normalizedTarget,
    currentMonthIndex,
    state.deflationStage,
    state.worldRegime,
    talent?.inflationMult ?? 1.0,
    talent?.deflationBonusMult ?? 1.0,
  );
  const nextLocationHistory =
    state.locationHistory[state.locationHistory.length - 1] === normalizedTarget
      ? [...state.locationHistory]
      : [...state.locationHistory, normalizedTarget];

  const provisional: SimState = {
    ...state,
    cash: nextCash,
    livingTier: normalizedTarget,
    baseLocationMonthly: nextBaseLocationMonthly,
    buffs: nextBuffs,
    locationHistory: nextLocationHistory,
    lastRelocatedMonth: currentMonthIndex,
    lastRelocatedQuarter: state.quarterIndex,
  };

  provisional.monthlyExpense = computeEffectiveMonthlyExpense(provisional, true);
  provisional.estimatedWakeYear = estimateRemaining(provisional).wakeYear;

  return { nextState: provisional, relocated: true, fee: check.fee };
}

// ============================================================================
// 三、跑道推演与开局状态初始化（createInitialState）
// ============================================================================

/** 按静态按月复利与基础年化通胀推算资金还能撑多少个月及对应惊醒年份 */
function simulateRunway(
  startCash: number,
  startMonthlyExpense: number,
  annualRate: number,
  startDecimalYear: number,
  inflationSensitivity = 1.0,
): { months: number; wakeYear: number } {
  const safeCash = Math.max(0, startCash);
  if (safeCash <= 0) {
    return {
      months: 0,
      wakeYear: Number(startDecimalYear.toFixed(2)),
    };
  }

  let cash = safeCash;
  let monthlyExpense = Math.max(MIN_EFFECTIVE_MONTHLY_EXPENSE, startMonthlyExpense);
  const safeAnnualRate = Math.max(-0.5, annualRate);
  const monthlyRate = Math.pow(1 + safeAnnualRate, 1 / 12) - 1;
  const monthlyInflation = 1 + (BASE_ANNUAL_INFLATION * inflationSensitivity) / 12;

  for (let m = 0; m < MAX_SLEEP_MONTHS; m++) {
    const cashWithInterest = cash * (1 + monthlyRate);

    if (cashWithInterest <= monthlyExpense) {
      const partialMonth = Math.max(0, cashWithInterest / monthlyExpense);
      const exactMonths = Math.min(MAX_SLEEP_MONTHS, m + partialMonth);
      const wakeYear = Math.min(
        START_DECIMAL_YEAR + 30,
        startDecimalYear + exactMonths / 12,
      );
      return {
        months: Math.round(exactMonths),
        wakeYear: Number(wakeYear.toFixed(2)),
      };
    }

    cash = cashWithInterest - monthlyExpense;
    monthlyExpense *= monthlyInflation;
  }

  return {
    months: MAX_SLEEP_MONTHS,
    wakeYear: Number((START_DECIMAL_YEAR + 30).toFixed(2)),
  };
}

/** 计算开局静态理论可睡月数与理论惊醒年份（纳入睡前天赋对本金、月耗、年化与通胀的影响） */
export function calculateStaticSleep(config: SimConfig): { months: number; wakeYear: number } {
  const investPreset = getInvestStyle(config.investStyle);
  const tierPreset = getLivingTier(config.livingTier);
  const talent = getStartingTalent(config.talentId);
  const startCash = Math.max(0, config.initialCash + (talent?.initialCashDelta ?? 0));
  const rawMonthly =
    Math.max(0, config.monthlyExpense + (talent?.permExpenseDelta ?? 0)) *
    (talent?.expenseMult ?? 1.0);
  const effectiveMonthly = Math.max(MIN_EFFECTIVE_MONTHLY_EXPENSE, Math.round(rawMonthly));
  const effectiveRate = investPreset.baseAnnualRate + (talent?.annualRateDelta ?? 0);
  const effectiveInflationSens =
    tierPreset.inflationSensitivity * (talent?.inflationMult ?? 1.0);
  return simulateRunway(
    startCash,
    effectiveMonthly,
    effectiveRate,
    START_DECIMAL_YEAR,
    effectiveInflationSens,
  );
}

/**
 * 动态推算当前状态下的剩余可睡月数与预计惊醒年份。
 * 复用统一纯函数 `computeEffectiveMonthlyExpense(state, false)`（仅计永久标签以防限时 Buff 抖动），
 * 并纳入当前霸权对理财流派的年化收益偏移与天赋通胀修正，确保 HUD 预期与实际按月扣费完全同源。
 */
export function estimateRemaining(state: SimState): { months: number; wakeYear: number } {
  const currentMonthIndex = state.monthIndex ?? state.quarterIndex * 3;
  const nowDecimal = START_DECIMAL_YEAR + currentMonthIndex / 12;
  const effectiveMonthly = computeEffectiveMonthlyExpense(state, false);
  const regime = getWorldRegime(state.worldRegime);
  const loc = getLivingTier(state.livingTier);
  const talent = getStartingTalent(state.config.talentId);
  const effectiveRate = state.annualRate + (regime.styleRateDelta[state.investStyle] ?? 0);
  return simulateRunway(
    state.cash,
    effectiveMonthly,
    effectiveRate,
    nowDecimal,
    loc.inflationSensitivity * (talent?.inflationMult ?? 1.0),
  );
}

/** 开局初始化可选参数（支持跨局霸权多样性倾斜与每日同题严格禁用偏置） */
export interface CreateInitialStateOptions {
  /** 跨周目已见过的霸权轮换列表，用于优先将宏观原生趋势导向未体验过的平行宇宙 */
  seenRegimeIds?: LockedWorldRegimeId[];
  /** 为 true（或 config.dailySeed 非空）时彻底禁用跨局偏置，保障每日同题 100% 确定性 */
  disableCrossRunBias?: boolean;
}

/** 派生本局开局宏观趋势方向角（弧度 [-PI, PI]） */
function deriveMacroBiasAngle(
  seed: number,
  config: SimConfig,
  options?: CreateInitialStateOptions,
): number {
  const rng = deriveStepRng(seed, 0, RNG_SALT.MACRO_BIAS);
  const disableBias = Boolean(options?.disableCrossRunBias || config.dailySeed);
  const seenSet = new Set(disableBias ? [] : (options?.seenRegimeIds ?? []));

  const unseenIndices: number[] = [];
  for (let i = 0; i < PHASE_PLANE_REGIMES.length; i++) {
    if (!seenSet.has(PHASE_PLANE_REGIMES[i])) {
      unseenIndices.push(i);
    }
  }

  // 若存在跨周目未体验的相平面霸权，优先将原生趋势角落在其中一个未见扇区内
  if (!disableBias && unseenIndices.length > 0 && unseenIndices.length < PHASE_PLANE_REGIMES.length) {
    const pickIdx = unseenIndices[Math.floor(rng() * unseenIndices.length)];
    const sectorSize = (Math.PI * 2) / PHASE_PLANE_REGIMES.length;
    const center = pickIdx * sectorSize;
    const jitter = (rng() - 0.5) * sectorSize * 0.65;
    const rawAngle = (center + jitter + Math.PI * 2) % (Math.PI * 2);
    return rawAngle > Math.PI ? rawAngle - Math.PI * 2 : rawAngle;
  }

  return (rng() * 2 - 1) * Math.PI;
}

/** 根据玩家配置创建开局 V2 SimState（100% 纯 JSON 结构） */
export function createInitialState(
  config: SimConfig,
  runSeed?: number,
  options?: CreateInitialStateOptions,
): SimState {
  const tierPreset = getLivingTier(config.livingTier);
  const investPreset = getInvestStyle(config.investStyle);
  const normalizedBaseMonthly = Math.max(
    MIN_EFFECTIVE_MONTHLY_EXPENSE,
    Math.round(config.monthlyExpense || tierPreset.defaultMonthlyExpense),
  );
  const normalizedConfig: SimConfig = {
    ...config,
    livingTier: tierPreset.id,
    initialCash: Math.max(0, Math.round(config.initialCash)),
    monthlyExpense: normalizedBaseMonthly,
    nickname: config.nickname.trim() || '匿名睡友',
  };
  const staticCalc = calculateStaticSleep(normalizedConfig);

  const effectiveSeed =
    typeof runSeed === 'number' && Number.isFinite(runSeed)
      ? runSeed >>> 0
      : hashStringToSeed(
          `${normalizedConfig.dailySeed ?? normalizedConfig.nickname}:${normalizedConfig.livingTier}:${normalizedConfig.investStyle}:${normalizedConfig.initialCash}`,
        );
  const macroBiasAngle = deriveMacroBiasAngle(effectiveSeed, normalizedConfig, options);
  const talent = getStartingTalent(normalizedConfig.talentId);
  const initialVisibility = clamp(
    (INITIAL_VISIBILITY_BY_LOCATION[tierPreset.id] ?? 30) +
      (talent?.initialVisibilityDelta ?? 0),
    0,
    100,
  );
  const initialCashWithTalent = Math.max(
    0,
    normalizedConfig.initialCash + (talent?.initialCashDelta ?? 0),
  );
  const initialUnlocked: LivingTierId[] = tierPreset.unlockable ? [tierPreset.id] : [];

  const initialState: SimState = {
    config: normalizedConfig,
    quarterIndex: 0,
    year: START_YEAR,
    month: START_MONTH,
    monthIndex: 0,
    quarter: getSeasonFromMonth(START_MONTH),
    cash: initialCashWithTalent,
    monthlyExpense: normalizedBaseMonthly,
    baseLocationMonthly: normalizedBaseMonthly,
    permExpenseDelta: talent?.permExpenseDelta ?? 0,
    permExpenseMult: 1,
    annualRate: investPreset.baseAnnualRate + (talent?.annualRateDelta ?? 0),
    livingTier: tierPreset.id,
    locationHistory: [tierPreset.id],
    unlockedLocations: initialUnlocked,
    lastRelocatedMonth: -RELOCATION_COOLDOWN_MONTHS,
    lastRelocatedQuarter: -RELOCATION_COOLDOWN_QUARTERS,
    investStyle: normalizedConfig.investStyle,
    bodyForm: 'carbon',
    worldRegime: 'model_wars',
    worldIndices: {
      marketAxis: 0,
      realityAxis: 0,
      anomaly: clamp(talent?.initialAnomalyDelta ?? 0, 0, 100),
      macroBiasAngle,
    },
    visibility: initialVisibility,
    sleepScore: 80,
    aiProgress: 12,
    deflationStage: 0,
    staticWakeYear: staticCalc.wakeYear,
    staticSleepMonths: staticCalc.months,
    estimatedWakeYear: staticCalc.wakeYear,
    arcs: {},
    buffs: [],
    pendingSteps: [],
    stances: {},
    fomoCount: 0,
    overworkCount: 0,
    gambleCount: 0,
    lowSleepQuarters: 0,
    highSleepStreak: 0,
    consecutiveNegativeQuarters: 0,
    flags: [],
    usedEventIds: [],
    history: [],
    status: 'running',
  };

  initialState.monthlyExpense = computeEffectiveMonthlyExpense(initialState, true);
  initialState.estimatedWakeYear = estimateRemaining(initialState).wakeYear;
  return initialState;
}

// ============================================================================
// 四、V2 四桶定额与不放回洗牌袋调度器（pickNextEvent）
// ============================================================================

/** 判定某事件是否属于纯负向自动打击卡（供 2 连黑阻尼器降权） */
function isPurelyNegativeAutoEvent(event: GameEvent): boolean {
  if (event.choices) return false;
  const eff = event.autoEffects;
  if (!eff) return false;
  const cashNeg = (eff.cashDelta ?? 0) < 0 || (eff.cashPercent ?? 0) < 0;
  const sleepNeg = (eff.sleepDelta ?? 0) <= -5;
  const fomoPos = (eff.fomoDelta ?? 0) > 0;
  const cashPos = (eff.cashDelta ?? 0) > 0 || (eff.cashPercent ?? 0) > 0;
  const sleepPos = (eff.sleepDelta ?? 0) >= 4;
  return (cashNeg || sleepNeg || fomoPos) && !cashPos && !sleepPos;
}

/**
 * 抽取下一季度事件（纯函数，无外部副作用）。
 *
 * V2 调度优先级流水线：
 * 0. 形态与免疫前置硬过滤（非碳基拦截 `requiresCarbon`、断网隐谷屏蔽非主线 `fomo`）；
 * 1. Q1（`quarterIndex === 0`）优先抽取匹配当前开局地点的 `intro` 教学定调卡；
 * 2. 到期且满足 `when` 门控的 `pendingSteps`（含退线清跳过、1 季防霸屏顺延，霸权确立首幕豁免顺延）；
 * 3. 格局确立后即时拉起 `${worldRegime}_act1`、确立后 1–3 季内补发 `way_early_*`、中盘(Q14–Q26)补发 `way_mid_*`；
 * 4. 大主线独立入口池（支持 16 条个人主线防稀释，并兼容旧版 world 轨单测夹具）；
 * 5. 四桶不放回洗牌袋（本局未抽过优先，抽空才重洗非 `once` 卡）+ 2 连黑正向阻尼 + `anomaly >= 15` 暗盒开放。
 */
export function pickNextEvent(
  state: SimState,
  events: GameEvent[],
  rng: () => number = Math.random,
  options?: { seenArcIds?: string[]; seenEventCounts?: Readonly<Record<string, number>> },
): GameEvent | null {
  if (state.status === 'ended') return null;

  const nextQuarterIndex = state.quarterIndex + 1;
  const { year: nextYear } = advanceOneMonth(state.year, state.month ?? START_MONTH);
  const bodyFormPreset = getBodyForm(state.bodyForm);
  const locPreset = getLivingTier(state.livingTier);
  const usedIdSet = new Set(state.usedEventIds);

  const eventsById = new Map<string, GameEvent>();
  for (const event of events) {
    eventsById.set(event.id, event);
  }

  /** 统一合法性校验（肉身隔离、都市环境隔离、隐谷免 FOMO、霸权/地点/形态归属、once 与 when 门控） */
  const isEventEligible = (event: GameEvent, ignoreUsedOnce = false): boolean => {
    if (!bodyFormPreset.isCarbonCompatible && event.requiresCarbon) return false;
    if (
      event.requiresUrban &&
      (state.livingTier === 'hermit_valley' || state.livingTier === 'orbital_sanctuary')
    ) {
      return false;
    }
    if (locPreset.immuneFomo && event.category === 'fomo' && !event.arcMeta) return false;
    if (!ignoreUsedOnce && event.once && usedIdSet.has(event.id)) return false;
    if (event.worldRegime && event.worldRegime !== state.worldRegime) return false;
    if (event.locationTag && event.locationTag !== state.livingTier) return false;
    if (event.bodyFormTag && event.bodyFormTag !== state.bodyForm) return false;
    if (event.when && !event.when(state, nextYear)) return false;
    return true;
  };

  let quartersSinceChoice = 0;
  for (let i = state.history.length - 1; i >= 0; i--) {
    const pastEvent = eventsById.get(state.history[i].eventId);
    if (pastEvent?.choices) {
      break;
    }
    quartersSinceChoice += 1;
  }

  // 对称统计末尾连续互动抉择张数，供 V3.0 张弛节拍器调节「窗外新闻 vs 命运抉择」节奏
  let consecutiveChoices = 0;
  for (let i = state.history.length - 1; i >= 0; i--) {
    const pastEvent = eventsById.get(state.history[i].eventId);
    if (!pastEvent?.choices) {
      break;
    }
    consecutiveChoices += 1;
  }

  const lastEntry = state.history[state.history.length - 1];
  const lastEvent = lastEntry ? eventsById.get(lastEntry.eventId) : undefined;
  const lastQuarterWasArcNode = Boolean(lastEvent?.arcMeta);

  // 仅当当前合法池中实际存在可插播的窗外新闻自动卡时，才触发连选 2 次后的呼吸软顺延（防止无自动卡池空等）
  const hasBreathAuto =
    consecutiveChoices >= 2 &&
    events.some(
      (ev) =>
        !ev.choices &&
        !ev.arcMeta &&
        ev.bucket !== 'intro' &&
        ev.bucket !== 'waystation' &&
        ev.bucket !== 'world_core' &&
        !(ev.bucket === 'anomaly' && state.worldIndices.anomaly < 12) &&
        !(ev.bucket === 'model_wars' && state.worldRegime !== 'model_wars') &&
        isEventEligible(ev),
    );

  // --------------------------------------------------------------------------
  // 阶段 0：Q1 强制从当前开局地点的 `intro` 教学定调卡池抽取
  // --------------------------------------------------------------------------
  if (state.quarterIndex === 0) {
    const introPool = events.filter(
      (event) => event.bucket === 'intro' && isEventEligible(event),
    );
    if (introPool.length > 0) {
      const seenCounts = options?.seenEventCounts;
      const weightedIntro = introPool.map((event) => {
        const seenTimes = seenCounts?.[event.id] ?? 0;
        const freshness = seenTimes === 0 ? 1.0 : 1 / (1 + seenTimes * 2);
        return { item: event, weight: Math.max(0.1, (event.weight ?? 1) * freshness) };
      });
      return weightedSelect(weightedIntro, rng);
    }
  }

  // --------------------------------------------------------------------------
  // 阶段 1：延时回调队列 pendingSteps 优先（含退线跳过、防霸屏顺延与 when 门控复检）
  // --------------------------------------------------------------------------
  const dueSteps = [...state.pendingSteps]
    .filter((step) => step.triggerAt <= nextQuarterIndex)
    .sort((a, b) => a.triggerAt - b.triggerAt);

  for (const step of dueSteps) {
    if (step.arcId) {
      const linkedArc = state.arcs[step.arcId];
      if (linkedArc && linkedArc.status !== 'active') {
        continue;
      }
    }

    const expectedAct1Id =
      state.worldRegime !== 'model_wars'
        ? ((typeof getWorldRegimeAct1 === 'function'
            ? getWorldRegimeAct1(state.worldRegime, state)?.id
            : undefined) ?? `${state.worldRegime}_act1`)
        : undefined;
    const isRegimeAct1 =
      state.worldRegime !== 'model_wars' &&
      (step.eventId === expectedAct1Id ||
        step.eventId === `${state.worldRegime}_act1` ||
        (state.worldRegime === 'w_cosmic' &&
          (step.eventId === 'w_cosmic_alien_act1' || step.eventId === 'w_cosmic_buddha_act1')));

    const target = eventsById.get(step.eventId);
    if (!target) continue;

    // V4.0 防霸屏与防连考软顺延：上一回合刚播过主线节点、或已连做 2 次抉择（且本条自身也是抉择卡）且本条恰好刚到期，让位 1 卡；
    // 自动故事流主线节拍（!target.choices）、霸权确立首幕 Act 1 与已超期节点豁免顺延，保障故事流顺畅不卡顿
    if (
      !isRegimeAct1 &&
      (lastQuarterWasArcNode || (hasBreathAuto && Boolean(target.choices))) &&
      step.triggerAt === nextQuarterIndex
    ) {
      continue;
    }

    if (!isEventEligible(target)) continue;

    return target;
  }

  // --------------------------------------------------------------------------
  // 阶段 2：霸权确立首幕兜底（支持 w_cosmic 双璧入口，严防同局触发双世界主线）& 前/中盘休整驿站
  // --------------------------------------------------------------------------
  const hasWorldArc = Object.values(state.arcs).some((arc) => arc.track === 'world');
  if (state.worldRegime !== 'model_wars' && !hasWorldArc && !state.arcs[state.worldRegime]) {
    const resolvedAct1Id =
      (typeof getWorldRegimeAct1 === 'function'
        ? getWorldRegimeAct1(state.worldRegime, state)?.id
        : undefined) ?? `${state.worldRegime}_act1`;
    const act1 = eventsById.get(resolvedAct1Id);
    if (act1 && !usedIdSet.has(act1.id) && isEventEligible(act1)) {
      return act1;
    }
  }

  // 霸权确立后 1–3 回合内补发 1 张前期新纪元破局驿站（way_early_*；连选 2 次时若窗口未到末位则顺延 1 卡）
  const hasSeenEarlyWaystation = state.usedEventIds.some((id) => id.startsWith('way_early_'));
  if (
    state.worldRegime !== 'model_wars' &&
    state.regimeLockedQuarter !== undefined &&
    !hasSeenEarlyWaystation &&
    nextQuarterIndex >= state.regimeLockedQuarter + 2 &&
    nextQuarterIndex <= state.regimeLockedQuarter + 4 &&
    !(consecutiveChoices >= 2 && nextQuarterIndex < state.regimeLockedQuarter + 4)
  ) {
    const earlyWaystations = events.filter(
      (ev) =>
        ev.bucket === 'waystation' &&
        ev.id.startsWith('way_early_') &&
        !usedIdSet.has(ev.id) &&
        isEventEligible(ev),
    );
    if (earlyWaystations.length > 0) {
      return weightedSelect(
        earlyWaystations.map((item) => ({ item, weight: Math.max(0.1, item.weight ?? 1) })),
        rng,
      );
    }
  }

  // 中盘 Q9–Q20 补发 1 张休眠中场大修驿站（way_mid_*；适配 V3.3 20–24 卡节奏，连选 2 次且非末位顺延 1 卡）
  const hasSeenMidWaystation = state.usedEventIds.some((id) => id.startsWith('way_mid_'));
  if (
    !hasSeenMidWaystation &&
    nextQuarterIndex >= 9 &&
    nextQuarterIndex <= 20 &&
    !lastQuarterWasArcNode &&
    !(consecutiveChoices >= 2 && nextQuarterIndex < 20) &&
    nextQuarterIndex >= (state.regimeLockedQuarter ?? 5) + 3
  ) {
    const midWaystations = events.filter(
      (ev) =>
        ev.bucket === 'waystation' &&
        ev.id.startsWith('way_mid_') &&
        !usedIdSet.has(ev.id) &&
        isEventEligible(ev),
    );
    if (midWaystations.length > 0) {
      return weightedSelect(
        midWaystations.map((item) => ({ item, weight: Math.max(0.1, item.weight ?? 1) })),
        rng,
      );
    }
  }

  // --------------------------------------------------------------------------
  // 阶段 3：大主线入口独立池（16 条个人主线防稀释；V3.1 提早保底至 9、单步 16% 以护航短局完赛）
  // --------------------------------------------------------------------------
  if (state.quarterIndex >= 3 && !lastQuarterWasArcNode) {
    const lockedTracks = new Set<ArcTrack>();
    for (const arc of Object.values(state.arcs)) {
      if (arc.track && (arc.status === 'active' || arc.status === 'completed')) {
        lockedTracks.add(arc.track);
      }
    }

    const arcPool = events.filter((event) => {
      const meta = event.arcMeta;
      if (!meta || !meta.isEntry || !meta.track) return false;
      // V2 世界霸权核心幕由临界点与阶段 2 专属拉起，不混入普通随机大主线入口池
      if (event.bucket === 'world_core') return false;
      if (Object.prototype.hasOwnProperty.call(state.arcs, meta.arcId)) return false;
      if (lockedTracks.has(meta.track)) return false;
      return isEventEligible(event);
    });

    if (arcPool.length > 0) {
      let lastMajorArcQuarter = 2;
      for (let i = state.history.length - 1; i >= 0; i--) {
        const pastEvent = eventsById.get(state.history[i].eventId);
        if (pastEvent?.arcMeta?.isEntry && pastEvent.arcMeta.track) {
          lastMajorArcQuarter = state.history[i].quarterIndex;
          break;
        }
      }
      const quartersSinceMajorArc = nextQuarterIndex - lastMajorArcQuarter;

      const seenArcSet = new Set(options?.seenArcIds ?? []);
      const allSeen =
        seenArcSet.size > 0 &&
        arcPool.every((event) =>
          Boolean(event.arcMeta?.arcId && seenArcSet.has(event.arcMeta.arcId)),
        );
      const pityQuarters = allSeen ? 10 : 7;
      const triggerChance = allSeen ? 0.14 : 0.22;

      // 连选 2 次且有窗外见闻可喘气时，非保底触发先让位 1 卡；已到保底则直接准时拉起个人线
      if (quartersSinceMajorArc >= pityQuarters || (!hasBreathAuto && rng() < triggerChance)) {
        const weightedArcs = arcPool.map((event) => {
          let weight = Math.max(0.1, event.weight ?? 1);
          const arcId = event.arcMeta?.arcId;
          if (arcId && seenArcSet.has(arcId)) {
            weight *= 0.25;
          }
          return { item: event, weight };
        });
        return weightedSelect(weightedArcs, rng);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 阶段 4：两段式固定比例抽桶 + 不放回洗牌袋 + 2 连黑正向阻尼器
  // --------------------------------------------------------------------------
  const isSecularLocked =
    state.worldRegime !== 'model_wars' && state.worldRegime !== 'w_cosmic';
  const anomalyUsedCount = state.usedEventIds.filter((id) => {
    const ev = eventsById.get(id);
    return ev?.bucket === 'anomaly' || id.startsWith('sup_') || id.startsWith('omen_anom_');
  }).length;

  const baseEligible = events.filter((event) => {
    if (event.arcMeta && (!event.arcMeta.isEntry || event.arcMeta.track)) {
      return false;
    }
    if (event.bucket === 'intro' || event.bucket === 'waystation' || event.bucket === 'world_core') {
      return false;
    }
    // 隐藏异常暗盒桶：未达到 anomaly >= 12 绝对不开池；非宇宙局单局上限 3 张防异象泛滥
    if (event.bucket === 'anomaly') {
      if (state.worldIndices.anomaly < 12) return false;
      if (isSecularLocked && anomalyUsedCount >= 3) return false;
    }
    // 百模混战卡与极化序幕前兆（omen_polar_*）仅在 model_wars 序幕期出现，杜绝中后期穿帮
    if (
      (event.bucket === 'model_wars' || event.id.startsWith('omen_polar_')) &&
      state.worldRegime !== 'model_wars'
    ) {
      return false;
    }
    return isEventEligible(event);
  });

  if (baseEligible.length === 0) {
    const safeFallbacks = FALLBACK_EVENTS.filter(
      (ev) => !(!bodyFormPreset.isCarbonCompatible && ev.requiresCarbon),
    );
    const pool = safeFallbacks.length > 0 ? safeFallbacks : FALLBACK_EVENTS;
    return pool[nextQuarterIndex % pool.length];
  }

  // 不放回洗牌袋核心：优先在“本局从未抽过”的牌中抽取；仅当本局全部耗尽时，才对非 once 卡按近 8 季硬冷却重洗
  const unseenPool = baseEligible.filter((event) => !usedIdSet.has(event.id));
  let candidates: GameEvent[];
  if (unseenPool.length > 0) {
    candidates = unseenPool;
  } else {
    const recentIds = new Set(state.history.slice(-8).map((entry) => entry.eventId));
    const nonRecent = baseEligible.filter((event) => !recentIds.has(event.id));
    candidates = nonRecent.length > 0 ? nonRecent : baseEligible;
  }

  const lastCategory = lastEntry?.category;
  const inModelWars = state.worldRegime === 'model_wars';
  const radialEnergy = Math.hypot(state.worldIndices.marketAxis, state.worldIndices.realityAxis);
  const badStreakActive = state.consecutiveNegativeQuarters >= 2;
  const seenCounts = options?.seenEventCounts;

  /** 计算单张卡在桶内的细粒度权重（不含跨桶比例） */
  const scoreCardInBucket = (event: GameEvent, useLegacyTier = false): number => {
    const baseWeight = Math.max(0.1, event.weight ?? 1);
    let weight = useLegacyTier
      ? baseWeight * TRIGGER_TIER_WEIGHT[resolveTriggerTier(event)]
      : baseWeight;

    // 变身非碳基形态后，在「形态/跨轨共振」桶内放大 form_echo 存在感
    if (!inModelWars && state.bodyForm !== 'carbon' && event.bucket === 'form_echo') {
      weight *= 1.85;
    }

    // 锁霸权后命中未见 cross_echo 稀有跨轨共振时高倍率提权（压过 form_echo ×1.85），确保凑出稀有组合后 1–2 回合内兑现彩蛋
    const isUnseenCross = !inModelWars && event.bucket === 'cross_echo' && !usedIdSet.has(event.id);
    if (isUnseenCross) {
      weight *= 16.0;
    }

    // 重洗降权独立封顶（彻底修复 V1 重洗卡盖过新卡漏洞）
    if (usedIdSet.has(event.id)) {
      weight = Math.min(0.08, weight * 0.1);
    }

    // 跨周目轻度新鲜度偏置
    if (seenCounts && (seenCounts[event.id] ?? 0) > 0) {
      weight *= 0.65;
    }

    // V4.0 轻量互动剧节拍器：故事流自然推进为主，连选 2 次后主动让位给故事流，连看 2+ 张后温和拉起高含金量抉择
    if (event.choices) {
      if (state.history.length === 0) {
        weight *= 0.25;
      } else if (consecutiveChoices >= 2) {
        weight *= 0.45;
      } else if (quartersSinceChoice === 0) {
        weight *= 0.72;
      } else if (quartersSinceChoice === 1) {
        weight *= 1.25;
      } else if (quartersSinceChoice >= 2) {
        weight *= 2.4;
      }
    } else {
      if (consecutiveChoices >= 2) {
        weight *= 1.85;
      } else if (quartersSinceChoice >= 2 && !isUnseenCross) {
        weight *= 0.5;
      }
    }

    if (lastCategory && event.category === lastCategory) {
      weight *= 0.65;
    }

    // 2 连黑正向阻尼器：连续两季受挫后大幅压低纯负向打击卡权重
    if (badStreakActive) {
      if (isPurelyNegativeAutoEvent(event)) {
        weight *= 0.15;
      } else if (event.choices || (event.autoEffects?.sleepDelta ?? 0) > 0) {
        weight *= 1.4;
      }
    }

    return Math.max(0.01, weight);
  };

  // V3.1 呼吸优先防连考：连做 2 次抉择后，若当前合法池中存在窗外荒诞新闻自动卡，优先插播 1 张喘口气
  if (consecutiveChoices >= 2) {
    const breathAutoCandidates = candidates.filter((ev) => !ev.choices);
    if (breathAutoCandidates.length > 0) {
      candidates = breathAutoCandidates;
    }
  }

  // 若候选集全部未标注 bucket（如极简单元测试夹具），优雅回落至单段式特异性加权
  const hasAnyBucket = candidates.some((ev) => ev.bucket !== undefined);
  if (!hasAnyBucket) {
    return weightedSelect(
      candidates.map((item) => ({ item, weight: scoreCardInBucket(item, true) })),
      rng,
    );
  }

  // 两段式抽桶（第 1 段按固定比例抽非空大桶，根治大池稀释小池；第 2 段在命中桶内加权抽卡）
  type MacroBucketKey =
    | 'model_wars'
    | 'omen'
    | 'world_echo'
    | 'personal_side'
    | 'form_cross'
    | 'location'
    | 'universal'
    | 'anomaly';

  const grouped: Record<MacroBucketKey, GameEvent[]> = {
    model_wars: [],
    omen: [],
    world_echo: [],
    personal_side: [],
    form_cross: [],
    location: [],
    universal: [],
    anomaly: [],
  };

  for (const ev of candidates) {
    switch (ev.bucket) {
      case 'model_wars':
        grouped.model_wars.push(ev);
        break;
      case 'omen':
        if (inModelWars) {
          grouped.omen.push(ev);
        } else {
          // 锁霸权后残留的非极化通用先兆（如 omen_auto_*）并入 universal 桶，避免挤占世界生态配额
          grouped.universal.push(ev);
        }
        break;
      case 'world_echo':
        grouped.world_echo.push(ev);
        break;
      case 'personal_core':
        // 有 arcMeta 的主线节点已在 baseEligible 过滤，落入此分支的恰好是 15 张无 arcMeta 的 p_*_act2b 个人支线卡
        grouped.personal_side.push(ev);
        break;
      case 'form_echo':
      case 'cross_echo':
        grouped.form_cross.push(ev);
        break;
      case 'location':
        grouped.location.push(ev);
        break;
      case 'anomaly':
        grouped.anomaly.push(ev);
        break;
      case 'universal':
      default:
        grouped.universal.push(ev);
        break;
    }
  }

  // 锁霸权后动态调节 form_cross 配额：非碳基有未见跨轨 36% / 非碳基常规 24% / 碳基有未见跨轨 14% / 纯碳基日常 2.5%
  const hasUnseenCross = grouped.form_cross.some(
    (ev) => ev.bucket === 'cross_echo' && !usedIdSet.has(ev.id),
  );
  const lockedFormCrossShare =
    state.bodyForm !== 'carbon'
      ? hasUnseenCross
        ? 36
        : 24
      : hasUnseenCross
        ? 14
        : 2.5;

  const bucketShareTable: Record<MacroBucketKey, number> = inModelWars
    ? {
        model_wars: 46,
        omen: radialEnergy >= 28 || state.aiProgress >= 40 ? 18 : 12,
        personal_side: 36,
        location: 14,
        universal: 18,
        anomaly:
          state.worldIndices.anomaly >= 42
            ? 46
            : state.worldIndices.anomaly >= 24
              ? 30
              : 18,
        form_cross: 0,
        world_echo: 0,
      }
    : {
        // 锁霸权后严格定额：world_echo 36% / personal_side 36%(仅活跃支线期间非空) / cross+form 动态(24/14/5) / location 14% / universal 22% / anomaly 6%(宇宙局 28%)
        world_echo: 36,
        personal_side: 36,
        form_cross: lockedFormCrossShare,
        location: 14,
        universal: 22,
        anomaly: state.worldRegime === 'w_cosmic' ? 28 : 6,
        model_wars: 0,
        omen: 0,
      };

  const nonEmptyBuckets = (Object.keys(grouped) as MacroBucketKey[])
    .filter((key) => grouped[key].length > 0 && bucketShareTable[key] > 0)
    .map((key) => ({ item: grouped[key], weight: bucketShareTable[key] }));

  const chosenBucket =
    nonEmptyBuckets.length > 0 ? weightedSelect(nonEmptyBuckets, rng) : candidates;

  return weightedSelect(
    chosenBucket.map((item) => ({ item, weight: scoreCardInBucket(item, false) })),
    rng,
  );
}

/** 判断某事件是否已属于“熟客日常”（跨周目累计触发次数 >= minPriorCount） */
export function isFamiliarRoutineEvent(
  eventId: string,
  seenEventCounts: Readonly<Record<string, number>>,
  minPriorCount = 1,
): boolean {
  return (seenEventCounts[eventId] ?? 0) >= minPriorCount;
}

/** 预检某事件是否具备合并进「大睡简报卡」的静态资格 */
export function isCalmAutoEventCandidate(event: GameEvent): boolean {
  if (event.choices) return false;
  if (event.arcMeta) return false;
  if (
    event.bucket === 'intro' ||
    event.bucket === 'waystation' ||
    event.bucket === 'world_core' ||
    event.bucket === 'personal_core' ||
    event.bucket === 'anomaly'
  ) {
    return false;
  }
  const eff = event.autoEffects;
  if (
    eff?.addBuff ||
    eff?.removeBuffId ||
    eff?.scheduleNext ||
    eff?.livingTierChange ||
    eff?.unlockLocation ||
    eff?.bodyFormChange ||
    eff?.lockWorldRegime ||
    eff?.investStyleChange ||
    eff?.addFlag ||
    eff?.arcUpdate
  ) {
    return false;
  }
  return true;
}

/** 结算后校验该季度是否仍属于“平静日常”并可与相邻平静季合批呈现 */
export function isCalmDigestStepOutcome(
  prevState: SimState,
  nextState: SimState,
  event: GameEvent,
  entry: TimelineEntry,
): boolean {
  if (!isCalmAutoEventCandidate(event)) return false;
  if (nextState.status !== 'running') return false;
  if (nextState.deflationStage !== prevState.deflationStage) return false;
  if (nextState.worldRegime !== prevState.worldRegime) return false;
  if (nextState.bodyForm !== prevState.bodyForm) return false;
  if (nextState.livingTier !== prevState.livingTier) return false;
  if (prevState.sleepScore < 30 || nextState.sleepScore < 30) return false;

  const effectiveMonthly = computeEffectiveMonthlyExpense(nextState, true);
  if (nextState.cash <= effectiveMonthly * 6) return false;

  const wakeDelta = Math.abs(entry.wakeYearAfter - entry.wakeYearBefore);
  const cashDelta = Math.abs(entry.cashAfter - prevState.cash);
  const sleepDelta = Math.abs(entry.sleepAfter - prevState.sleepScore);
  const aiDelta = Math.abs(entry.aiAfter - prevState.aiProgress);

  if (wakeDelta >= 2.5) return false;
  if (cashDelta >= Math.max(40_000, prevState.cash * 0.22)) return false;
  if (sleepDelta >= 18) return false;
  if (aiDelta >= 15) return false;

  return true;
}

// ============================================================================
// 五、声明式十二大结局判定规则表（ENDING_RULES）
// ============================================================================

/** 计算含开局睡前天赋现金修正后的有效初始本金（与 createInitialState / buildSimulationSummary 口径严格对齐） */
function getEffectiveInitialCash(state: SimState): number {
  const talentDelta = getStartingTalent(state.config.talentId)?.initialCashDelta ?? 0;
  return Math.max(1, state.config.initialCash + talentDelta);
}

/**
 * 声明式十二大结局判定规则表（V2.1：4 败局 → 4 破格真结局 → 4 世俗通关，数组顺序即严格优先级）。
 */
export const ENDING_RULES: EndingRule[] = [
  // ---- 4 败局（优先于胜利判定） ----
  {
    id: 'liquidated_zero',
    description: '梦中爆仓归零：持爆仓标记重挫，或赌局翻车归零，或高波流派单季大跌 ≥28% 击穿清零',
    match: (state, ctx) => {
      const suddenDrop = ctx.stateBefore.cash - ctx.cashBeforeClamp;
      const isHighRiskStyle = state.investStyle === 'yolo_a' || state.investStyle === 'ai_faith';
      const hasMarginFlag = state.flags.includes('margin_call');

      if (ctx.cashBeforeClamp <= 0 || state.cash <= 0) {
        return (
          hasMarginFlag ||
          ctx.riskTriggered ||
          (isHighRiskStyle &&
            ctx.stateBefore.cash > 0 &&
            (ctx.cashBeforeClamp < -ctx.quarterExpense ||
              suddenDrop >= ctx.stateBefore.cash * 0.28))
        );
      }

      return (
        hasMarginFlag &&
        ((suddenDrop >= ctx.stateBefore.cash * 0.45 &&
          ctx.stateBefore.cash > ctx.quarterExpense * 2) ||
          state.cash <= ctx.quarterExpense * 1.5)
      );
    },
  },
  {
    id: 'algo_hijack',
    description: '被算法套牢：3 次深夜焦虑踩坑，或高曝光(≥80)状态下累计 2 次焦虑踩坑彻底心态崩盘',
    match: (state) =>
      state.flags.includes('fomo_collapse') ||
      state.fomoCount >= 3 ||
      (state.visibility >= 80 && state.quarterIndex >= 8 && state.fomoCount >= 2),
  },
  {
    id: 'burnout_icu',
    description: '熬夜进急诊：累计 4 次过劳透支警告（或显式强行归零）被抬进急诊室',
    match: (state) =>
      (state.overworkCount ?? 0) >= 4 ||
      state.flags.includes('burnout_collapse') ||
      state.sleepScore <= 0,
  },
  {
    id: 'bankrupt_screw',
    description: '穷醒拧螺丝：现金耗尽提前惊醒，被迫重返工位',
    match: (state, ctx) => ctx.cashBeforeClamp <= 0 || state.cash <= 0,
  },

  // ---- 4 破格真结局（优先于世俗通关） ----
  {
    id: 'cosmic_beacon',
    description: '天降好运·躺赢奇观：在隐藏天降奇观世道（w_cosmic）安稳睡至 AI 100%',
    match: (state) =>
      state.aiProgress >= 100 &&
      state.cash > 0 &&
      state.worldRegime === 'w_cosmic',
  },
  {
    id: 'non_carbon_ascension',
    description: '告别肉身·奇葩永生：以全自动电饭煲 / 恒温泡澡舱 / AI 替身 / 穿墙隐形幽灵形态抵达 AI 100%',
    match: (state) =>
      state.aiProgress >= 100 &&
      state.cash > 0 &&
      state.bodyForm !== 'carbon' &&
      state.bodyForm !== 'cyborg',
  },
  {
    id: 'invisible_zero',
    description: '查无此人·彻底隐身：极低曝光(≤15) + 极低月耗(≤2400) 无痕抵达 AI 100%',
    match: (state) =>
      state.aiProgress >= 100 &&
      state.cash > 0 &&
      state.visibility <= 15 &&
      state.monthlyExpense <= 2_400,
  },
  {
    id: 'winter_hermit',
    description: '熬穿喧嚣·隐世神仙：熬满 30 年（360 个月）长周期，或在断网深山站 / 老宅全程低调零焦虑零过劳悟道成仙',
    match: (state) => {
      const elapsedMonths = state.monthIndex ?? state.quarterIndex * 3;
      if (elapsedMonths >= MAX_SLEEP_MONTHS) return true;

      if (
        state.cash > 0 &&
        state.worldRegime !== 'w_cosmic' &&
        ((state.livingTier === 'hermit_valley' && (elapsedMonths >= 72 || state.aiProgress >= 100)) ||
          (state.flags.includes('hermit_path') && elapsedMonths >= 96) ||
          (state.aiProgress >= 100 &&
            state.visibility <= 25 &&
            state.fomoCount === 0 &&
            (state.overworkCount ?? 0) === 0 &&
            state.livingTier === 'hometown'))
      ) {
        return true;
      }

      return false;
    },
  },

  // ---- 4 世俗通关 ----
  {
    id: 'new_era_tycoon',
    description: '新纪元包租公：熬至 AI 100% 且资产达 400 万，或达 100 万且翻至初始本金 2.5 倍以上',
    match: (state) => {
      if (state.aiProgress < 100 || state.cash <= 0) {
        return false;
      }
      const initialCash = getEffectiveInitialCash(state);
      return (
        state.cash >= 4_000_000 ||
        (state.cash >= 1_000_000 && state.cash >= initialCash * 2.5)
      );
    },
  },
  {
    id: 'viral_sleep_myth',
    description: '全网睡神红人：以全网显眼包高曝光(≥70)守住存款一路躺红至 AI 100%',
    match: (state) =>
      state.aiProgress >= 100 &&
      state.cash > 0 &&
      state.visibility >= 70,
  },
  {
    id: 'barely_crawled',
    description: '残血卡线过关：抵达 AI 100% 时余粮不足一年开销（或不足初始本金 25%），或带着过劳/焦虑警告惊险撞线',
    match: (state) =>
      state.aiProgress >= 100 &&
      state.cash > 0 &&
      (state.cash < Math.max(MIN_EFFECTIVE_MONTHLY_EXPENSE, state.monthlyExpense) * 12 ||
        state.cash < getEffectiveInitialCash(state) * 0.25 ||
        (state.overworkCount ?? 0) >= 1 ||
        state.fomoCount >= 1),
  },
  {
    id: 'era_survivor',
    description: '时代躺赢钉子户：手握宽裕余粮完整睡穿当前世道至 AI 100%',
    match: (state) => state.aiProgress >= 100 && state.cash > 0,
  },
];

// ============================================================================
// 六、托管决策助手（pickAutopilotChoice）与风险利弊评估
// ============================================================================

/** 快速评估一组 EventEffects 的综合净效用（供 yolo_a 胜率偏移判定与托管助手复用） */
function evaluateEffectNetUtility(
  state: SimState,
  eff: EventEffects,
): number {
  const effectiveMonthly = Math.max(MIN_EFFECTIVE_MONTHLY_EXPENSE, state.monthlyExpense);
  const cashVal =
    (eff.cashDelta ?? 0) + (eff.cashPercent ? state.cash * eff.cashPercent : 0);
  let score = cashVal / Math.max(10_000, effectiveMonthly * 3);

  if (eff.monthlyExpenseDelta) {
    score += -eff.monthlyExpenseDelta / 500;
  }
  if (eff.monthlyExpenseMultiplier) {
    score += (1 - eff.monthlyExpenseMultiplier) * 8;
  }
  if (eff.sleepDelta) {
    score += eff.sleepDelta / 5;
  }
  if (eff.aiDelta) {
    score += eff.aiDelta / 6;
  }
  if (eff.fomoDelta && eff.fomoDelta > 0) {
    score -= eff.fomoDelta * 2.5;
  }
  if (eff.cleanseCurse) {
    score += 2.5;
  }
  if (eff.addFlag === 'fomo_collapse' || eff.addFlag === 'margin_call') {
    score -= 100;
  }
  return score;
}

/** 为自动托管模式评估单个选项的期望效用 */
function scoreChoiceForAutopilot(
  state: SimState,
  effects: EventEffects,
  riskOutcome?: { chance: number; effects: EventEffects },
): number {
  const isBoldStyle = state.investStyle === 'yolo_a' || state.investStyle === 'ai_faith';
  const highOverwork = (state.overworkCount ?? 0) >= 2;
  const lowCash = state.cash <= state.monthlyExpense * 12;

  const evalEffects = (eff: EventEffects): number => {
    let score = 0;

    const cashVal =
      (eff.cashDelta ?? 0) + (eff.cashPercent ? state.cash * eff.cashPercent : 0);
    const cashWeight = lowCash ? 2.4 : isBoldStyle ? 1.5 : 0.9;
    score += (cashVal / Math.max(10_000, state.monthlyExpense * 3)) * cashWeight;

    if (eff.monthlyExpenseDelta) {
      score += (-eff.monthlyExpenseDelta / 500) * (lowCash ? 1.6 : 0.9);
    }
    if (eff.monthlyExpenseMultiplier) {
      score += (1 - eff.monthlyExpenseMultiplier) * 8;
    }

    if (eff.addBuff) {
      const isPermanent = eff.addBuff.remainingQuarters === undefined;
      if (eff.addBuff.expenseMult !== undefined) {
        const buffExpWeight = isPermanent ? (lowCash ? 11 : 8) : lowCash ? 5 : 3.5;
        score += (1 - eff.addBuff.expenseMult) * buffExpWeight;
      }
      if (eff.addBuff.aiGainMult !== undefined) {
        score += (eff.addBuff.aiGainMult - 1) * (isPermanent ? 2.2 : 1.2);
      }
      if (eff.addBuff.yieldBonus !== undefined) {
        score += eff.addBuff.yieldBonus * (isPermanent ? 5 : 2.5);
      }
    }

    if (eff.sleepDelta !== undefined && eff.sleepDelta <= -9) {
      score -= highOverwork ? 4.5 : 2.0;
    } else if (eff.sleepDelta !== undefined && eff.sleepDelta >= 12 && highOverwork) {
      score += 2.5;
    }
    if (eff.aiDelta) {
      score += (eff.aiDelta / 4) * 0.6;
    }
    if (eff.cleanseCurse && state.buffs.some((b) => b.kind === 'curse')) {
      score += 3.5;
    }
    if (eff.fomoDelta && eff.fomoDelta > 0) {
      const fomoPenalty = highOverwork || state.fomoCount >= 2 ? 4.5 : 1.8;
      score -= eff.fomoDelta * fomoPenalty;
    }
    if (eff.addFlag === 'fomo_collapse' || eff.addFlag === 'margin_call') {
      score -= 100;
    }

    return score;
  };

  let expected = evalEffects(effects);
  if (riskOutcome) {
    const p = clamp(riskOutcome.chance, 0, 1);
    expected = expected * (1 - p) + evalEffects(riskOutcome.effects) * p;
    if (highOverwork || lowCash) {
      expected -= 3.5;
    } else if (!isBoldStyle) {
      expected -= 2.2;
    }
  }

  return expected;
}

/** 托管模式下自动在二选一之间挑选期望效用更高的选项 */
export function pickAutopilotChoice(state: SimState, event: GameEvent): 0 | 1 {
  if (!event.choices) return 0;
  const [choiceA, choiceB] = event.choices;
  const scoreA = scoreChoiceForAutopilot(state, choiceA.effects, choiceA.riskOutcome);
  const scoreB = scoreChoiceForAutopilot(state, choiceB.effects, choiceB.riskOutcome);
  return scoreB > scoreA ? 1 : 0;
}

// ============================================================================
// 七、V2.6 分离式纯函数引擎：独立过月（advancePassiveMonth）+ 纯事件结算（resolveEventOnly）
//     + 向后兼容组合器（applyQuarterStep / applyMonthStep）
// ============================================================================

/** 使用黄金比例低差异抖动将小数月度漂移无偏转为整数，防止逐月四舍五入抹平细微月漂移 */
function ditherMonthlyDelta(rawDelta: number, monthIndex: number, phaseOffset = 0): number {
  if (rawDelta === 0) return 0;
  const sign = rawDelta < 0 ? -1 : 1;
  const abs = Math.abs(rawDelta);
  const base = Math.floor(abs);
  const frac = abs - base;
  const dither = (monthIndex * 0.61803398875 + phaseOffset) % 1;
  return sign * (base + (dither < frac ? 1 : 0));
}

/** 根据降价潮新解锁阶数返回对应中文喜报 */
function formatDeflationNote(stage: 1 | 2 | 3): string {
  if (stage === 1) return 'AI 跨过 25%，迎来第一波 AI 降价潮，日常月耗下调！';
  if (stage === 2) return 'AI 跨过 50%，机器人全面送货压低生活费，触发第二波 AI 降价潮！';
  return 'AI 跨过 75%，进入第三波 AI 降价潮，日常账单断崖式缩水！';
}

/**
 * V2.6 独立过月纯函数（顶栏按月流逝专用，严格不可变）：
 * - 严格推进 **1 个真实自然月**（year / month / monthIndex +1）；
 * - 精确扣除 1 个月生活费、结算 1 个月常规理财收益与月度 AI 自然 Beta、月度通胀、
 *   1/3 折算的睡眠/曝光漂移、单月 AI 自然推进、序幕期宏观趋势演化、定时 Buff `remainingMonths - 1`、
 *   AI 降价潮里程碑（25/50/75%）与太空休眠舱低睡急救/6 月红线退房；
 * - **不增加 `quarterIndex`、不抽事件、不写事件卡历史**（除非该平淡月直接触发终局 `ended: true`，
 *   此时自动补写 1 条平淡月结案 `TimelineEntry` 并置 `status: 'ended'`）。
 */
export function advancePassiveMonth(
  state: SimState,
  rng: () => number = Math.random,
  options?: { runSeed?: number },
): PassiveMonthResult {
  const startMonth: MonthNumber = state.month ?? START_MONTH;
  const startMonthIndex = state.monthIndex ?? state.quarterIndex * 3;
  const startLastRelocMonth =
    state.lastRelocatedMonth ??
    (state.lastRelocatedQuarter <= -RELOCATION_COOLDOWN_QUARTERS
      ? -RELOCATION_COOLDOWN_MONTHS
      : state.lastRelocatedQuarter * 3);
  const monthlyExpenseBefore = computeEffectiveMonthlyExpense(state, true);

  if (state.status === 'ended') {
    return {
      nextState: state,
      year: state.year,
      month: startMonth,
      label: formatMonthLabel(state.year, startMonth),
      livingCash: 0,
      investCash: 0,
      netCash: 0,
      sleepDelta: 0,
      aiDelta: 0,
      monthlyExpenseBefore,
      monthlyExpenseAfter: monthlyExpenseBefore,
      deflationUnlocked: 0,
      deflationStageAfter: state.deflationStage,
      orbitalRescue: false,
      orbitalEvicted: false,
      ended: true,
    };
  }

  const runSeed = options?.runSeed;
  // 按真实 monthIndex 派生每自然月独立子流，保证 N × advancePassiveMonth 与 applyQuarterStep 100% 等价
  const marketRng =
    runSeed !== undefined ? deriveStepRng(runSeed, startMonthIndex, RNG_SALT.MARKET) : rng;
  const aiRng =
    runSeed !== undefined ? deriveStepRng(runSeed, startMonthIndex, RNG_SALT.AI_DRIFT) : rng;

  const adv = advanceOneMonth(state.year, startMonth);
  const curYear = adv.year;
  const curMonth = adv.month;
  const curQuarter = adv.quarter;
  const curMonthIndex = startMonthIndex + 1;
  const label = formatMonthLabel(curYear, curMonth);
  const wakeYearBefore = state.estimatedWakeYear;

  let cash = state.cash;
  let baseLocationMonthly = state.baseLocationMonthly;
  let livingTier = state.livingTier;
  let visibility = state.visibility;
  let sleepScore = state.sleepScore;
  let aiProgress = state.aiProgress;
  let deflationStage: 0 | 1 | 2 | 3 = state.deflationStage;
  let marketAxis = state.worldIndices.marketAxis;
  let realityAxis = state.worldIndices.realityAxis;
  let anomaly = state.worldIndices.anomaly;
  const macroBiasAngle = state.worldIndices.macroBiasAngle;

  const locationHistory = [...state.locationHistory];
  const unlockedLocations = [...state.unlockedLocations];
  let buffs: ActiveBuff[] = state.buffs.map((buff) => normalizeBuffMonths(buff));

  const monthLoc = getLivingTier(livingTier);
  const monthInvest = getInvestStyle(state.investStyle);
  const monthForm = getBodyForm(state.bodyForm);
  const monthRegime = getWorldRegime(state.worldRegime);
  const monthTalent = getStartingTalent(state.config.talentId);
  const monthBuffFactors = getActiveBuffFactors(buffs, true);
  let overworkCount = state.overworkCount ?? 0;

  // 1a. 单月常规理财收益（年化 / 12 + 波动 / sqrt(12)）
  const shock = marketRng() + marketRng() - 1;
  const monthlyVol = monthInvest.annualVolatility / Math.sqrt(12);
  const regimeStyleDelta = monthRegime.styleRateDelta[state.investStyle] ?? 0;
  const effectiveAnnualRate = state.annualRate + regimeStyleDelta;
  const baseMonthlyReturn = effectiveAnnualRate / 12 + shock * monthlyVol;

  const cashBeforeInvest = cash;
  if (cash > 0) {
    cash = cash * (1 + baseMonthlyReturn);
  }
  let investCashRaw = cash - cashBeforeInvest;

  // 1b. 单月生活费（严格等于当月 computeEffectiveMonthlyExpense）
  const livingCashRaw = -monthlyExpenseBefore;
  cash -= monthlyExpenseBefore;

  // 1c. 基础地点月度通胀演化（仅作用于 baseLocationMonthly，纳入睡前天赋通胀修正）
  const monthlyInflation =
    (BASE_ANNUAL_INFLATION *
      monthLoc.inflationSensitivity *
      (monthTalent?.inflationMult ?? 1.0)) /
    12;
  baseLocationMonthly *= 1 + monthlyInflation;

  // 1d. 单月曝光度自然漂移（V4.1 取消可见睡眠血条后，sleepScore 保持静默兜底不再被动扣零）
  const rawMonthlyVisDrift =
    (monthLoc.visibilityDriftPerQuarter +
      monthRegime.visibilityPerQuarter +
      (monthTalent?.visibilityDriftPerQuarter ?? 0) +
      monthBuffFactors.visibilityDrift) /
    3;
  const scaledVisDrift =
    rawMonthlyVisDrift > 0 ? rawMonthlyVisDrift * monthForm.visibilityGainMult : rawMonthlyVisDrift;
  visibility += ditherMonthlyDelta(scaledVisDrift, curMonthIndex, 0.71);

  // 1e. 单月 AI 自然推进（纳入睡前天赋 AI 流速倍率）
  const aiDriftRoll = aiRng();
  const rawMonthlyAiGain =
    (0.58 + aiDriftRoll * 0.18) *
    monthRegime.aiSpeedMult *
    monthLoc.aiSpeedMult *
    (monthTalent?.aiSpeedMult ?? 1.0) *
    monthBuffFactors.aiGainMult;
  aiProgress += ditherMonthlyDelta(rawMonthlyAiGain, curMonthIndex, 0);

  // 1f. 科技热股月度自然流速对称 Beta（标准月均 0.67 为零点）
  if (monthInvest.aiCorrelated && cash > 0) {
    const cashBeforeBeta = cash;
    const naturalBeta = clamp((rawMonthlyAiGain - 0.67) * 0.015, -0.08, 0.08);
    cash *= 1 + naturalBeta;
    investCashRaw += cash - cashBeforeBeta;
  }

  // 1g. 序幕期宏观原生趋势月度演化 + 低调零焦虑暗盒积累（锁世俗世道即停涨）
  if (state.worldRegime === 'model_wars') {
    marketAxis += Math.cos(macroBiasAngle) * 2.2;
    realityAxis += Math.sin(macroBiasAngle) * 2.2;
  }
  if (
    (state.worldRegime === 'model_wars' || state.worldRegime === 'w_cosmic') &&
    state.fomoCount === 0 &&
    overworkCount === 0 &&
    visibility <= 35
  ) {
    const anomalyStepGain =
      state.worldRegime === 'model_wars' && curMonthIndex >= 10 ? 2.1 : 1.0;
    anomaly += anomalyStepGain;
  }

  // 1h. 月末数值夹逼、太空舱过劳清零、AI 降价潮里程碑、6 月红线退房与定时 Buff 逐月衰减
  marketAxis = Number(clamp(marketAxis, -100, 100).toFixed(1));
  realityAxis = Number(clamp(realityAxis, -100, 100).toFixed(1));
  anomaly = Number(clamp(anomaly, 0, 100).toFixed(1));
  sleepScore = clamp(Math.round(sleepScore), 1, 100);
  aiProgress = clamp(Math.round(aiProgress), 0, 100);
  visibility = clamp(Math.round(visibility), 0, 100);

  let orbitalRescue = false;
  if (livingTier === 'orbital_sanctuary' && overworkCount > 0 && curMonthIndex % 6 === 0) {
    overworkCount = Math.max(0, overworkCount - 1);
    orbitalRescue = true;
  }

  let deflationUnlocked: 0 | 1 | 2 | 3 = 0;
  const effectiveDeflationBonus =
    monthLoc.deflationBonus *
    monthRegime.deflationMult *
    (monthTalent?.deflationBonusMult ?? 1.0);
  if (aiProgress >= 25 && deflationStage < 1) {
    deflationStage = 1;
    deflationUnlocked = 1;
    baseLocationMonthly *= Math.max(0.75, 1 - 0.1 * effectiveDeflationBonus);
  }
  if (aiProgress >= 50 && deflationStage < 2) {
    deflationStage = 2;
    deflationUnlocked = 2;
    baseLocationMonthly *= Math.max(0.68, 1 - 0.14 * effectiveDeflationBonus);
  }
  if (aiProgress >= 75 && deflationStage < 3) {
    deflationStage = 3;
    deflationUnlocked = 3;
    baseLocationMonthly *= Math.max(0.62, 1 - 0.18 * effectiveDeflationBonus);
  }

  // 定时 Buff 剩余月数 -1，归零卸载
  buffs = buffs
    .map((buff) => {
      if (buff.remainingMonths === undefined) return buff;
      const nextRemaining = buff.remainingMonths - 1;
      return {
        ...buff,
        remainingMonths: nextRemaining,
        remainingQuarters: Math.ceil(Math.max(0, nextRemaining) / 3),
      };
    })
    .filter((buff) => buff.remainingMonths === undefined || buff.remainingMonths > 0);

  baseLocationMonthly = Math.max(
    MIN_EFFECTIVE_MONTHLY_EXPENSE,
    Number(baseLocationMonthly.toFixed(2)),
  );
  const cashBeforeClamp = Math.round(cash);
  const clampedCash = Math.max(0, cashBeforeClamp);

  // 局内秘境自然解锁复检（去隐藏睡眠门控：低调零焦虑住满 1 年解锁深山站）
  if (
    !unlockedLocations.includes('hermit_valley') &&
    visibility <= 25 &&
    state.fomoCount === 0 &&
    curMonthIndex >= 12
  ) {
    unlockedLocations.push('hermit_valley');
  }
  if (
    !unlockedLocations.includes('orbital_sanctuary') &&
    (clampedCash >= 600_000 || !monthForm.isCarbonCompatible || aiProgress >= 50)
  ) {
    unlockedLocations.push('orbital_sanctuary');
  }

  const provisionalState: SimState = {
    ...state,
    year: curYear,
    month: curMonth,
    monthIndex: curMonthIndex,
    quarter: curQuarter,
    cash: clampedCash,
    monthlyExpense: state.monthlyExpense,
    baseLocationMonthly,
    livingTier,
    locationHistory,
    unlockedLocations,
    lastRelocatedMonth: startLastRelocMonth,
    worldIndices: {
      marketAxis,
      realityAxis,
      anomaly,
      macroBiasAngle,
    },
    visibility,
    sleepScore,
    overworkCount,
    aiProgress,
    deflationStage,
    buffs,
  };

  let monthlyExpenseAfter = computeEffectiveMonthlyExpense(provisionalState, true);

  // 太空休眠舱 6 月流动资金红线检查
  let orbitalEvicted = false;
  if (
    provisionalState.livingTier === 'orbital_sanctuary' &&
    provisionalState.cash > 0 &&
    provisionalState.cash < monthlyExpenseAfter * 6
  ) {
    provisionalState.livingTier = 'county';
    provisionalState.buffs = provisionalState.buffs.filter(
      (buff) => buff.locationBound === undefined,
    );
    provisionalState.baseLocationMonthly = computeTargetBaseLocationMonthly(
      'county',
      curMonthIndex,
      deflationStage,
      state.worldRegime,
      monthTalent?.inflationMult ?? 1.0,
      monthTalent?.deflationBonusMult ?? 1.0,
    );
    if (provisionalState.locationHistory[provisionalState.locationHistory.length - 1] !== 'county') {
      provisionalState.locationHistory = [...provisionalState.locationHistory, 'county'];
    }
    monthlyExpenseAfter = computeEffectiveMonthlyExpense(provisionalState, true);
    orbitalEvicted = true;
  }

  provisionalState.monthlyExpense = monthlyExpenseAfter;
  const { wakeYear: wakeYearAfter } = estimateRemaining(provisionalState);
  provisionalState.estimatedWakeYear = wakeYearAfter;

  const netCash = clampedCash - state.cash;
  const livingCash = Math.round(livingCashRaw);
  const investCash =
    cashBeforeClamp >= 0 ? netCash - livingCash : Math.round(investCashRaw);
  const sleepDelta = provisionalState.sleepScore - state.sleepScore;
  const aiDelta = provisionalState.aiProgress - state.aiProgress;

  // 平淡月硬终局检测（余额归零 / AI 100% / 360 月上限）
  let passiveStopReason: 'cash' | 'sleep' | 'ai' | 'max_months' | null = null;
  if (cashBeforeClamp <= 0) {
    passiveStopReason = 'cash';
  } else if (provisionalState.aiProgress >= 100) {
    passiveStopReason = 'ai';
  } else if (curMonthIndex >= MAX_SLEEP_MONTHS) {
    passiveStopReason = 'max_months';
  }

  if (passiveStopReason !== null) {
    const earlyCopyMap: Record<
      'cash' | 'sleep' | 'ai' | 'max_months',
      { title: string; text: string }
    > = {
      cash: {
        title: '平淡月余额见底',
        text: '还没等到下一个大新闻，你的存款在安稳熟睡的日常房租和伙食扣费里悄悄见了底。',
      },
      sleep: {
        title: '睡梦中体力透支',
        text: '长期透支在平淡月里彻底爆发，没等醒来就被紧急送进了医院急诊室。',
      },
      ai: {
        title: '安睡中迎来 AI 满格新时代',
        text: '你在平淡安稳的沉睡中静静跨越了历史终点，睁开眼已是 AI 全面接管的新时代！',
      },
      max_months: {
        title: '安稳睡满三十年',
        text: '时光悄无声息滑过三百六十个月，你把整个浮躁时代都睡成了过眼云烟。',
      },
    };
    const earlyCopy = earlyCopyMap[passiveStopReason];
    const quietEvent: GameEvent = {
      id: 'quiet_month_end',
      title: earlyCopy.title,
      text: earlyCopy.text,
      category: passiveStopReason === 'cash' ? 'finance' : 'life',
    };
    const evalCtx: EndingEvalContext = {
      stateBefore: state,
      cashBeforeClamp,
      quarterExpense: Math.abs(livingCash),
      monthsElapsed: 1,
      event: quietEvent,
      riskTriggered: false,
    };
    const endingId =
      ENDING_RULES.find((rule) => rule.match(provisionalState, evalCtx))?.id ??
      (passiveStopReason === 'cash'
        ? 'bankrupt_screw'
        : passiveStopReason === 'max_months'
          ? 'winter_hermit'
          : 'era_survivor');

    const extraNotes: string[] = [];
    if (orbitalRescue) extraNotes.push('太空休眠舱完成全自动休整，过劳警告 -1！');
    if (deflationUnlocked !== 0) extraNotes.push(formatDeflationNote(deflationUnlocked));
    if (orbitalEvicted) extraNotes.push('流动现金跌破太空休眠舱 6 月红线，已礼貌退房搬回慢活县城。');
    const summaryText = joinOutcomeWithNotes(earlyCopy.text, extraNotes);

    const closingEntry: TimelineEntry = {
      quarterIndex: state.quarterIndex + 1,
      year: curYear,
      month: curMonth,
      monthIndex: curMonthIndex,
      quarter: curQuarter,
      monthsElapsed: 1,
      quietMonthsSkipped: 0,
      eventId: quietEvent.id,
      category: quietEvent.category,
      title: quietEvent.title ?? buildEventExcerpt(quietEvent.text, 20),
      summary: summaryText,
      stepBreakdown: {
        eventCash: 0,
        investCash,
        livingCash,
        monthsElapsed: 1,
      },
      eventCashDelta: 0,
      eventSleepDelta: 0,
      eventAiDelta: 0,
      cashAfter: clampedCash,
      sleepAfter: provisionalState.sleepScore,
      aiAfter: provisionalState.aiProgress,
      wakeYearBefore,
      wakeYearAfter,
      isHighlight: true,
      highlightQuote: `${label}：${buildEventExcerpt(earlyCopy.text, 24)}（触发终局转折）`,
    };

    const endedState: SimState = {
      ...provisionalState,
      quarterIndex: state.quarterIndex + 1,
      history: [...state.history, closingEntry],
      status: 'ended',
      endingId,
    };

    return {
      nextState: endedState,
      year: curYear,
      month: curMonth,
      label,
      livingCash,
      investCash,
      netCash,
      sleepDelta,
      aiDelta,
      monthlyExpenseBefore,
      monthlyExpenseAfter,
      deflationUnlocked,
      deflationStageAfter: deflationStage,
      orbitalRescue,
      orbitalEvicted,
      ended: true,
    };
  }

  return {
    nextState: provisionalState,
    year: curYear,
    month: curMonth,
    label,
    livingCash,
    investCash,
    netCash,
    sleepDelta,
    aiDelta,
    monthlyExpenseBefore,
    monthlyExpenseAfter,
    deflationUnlocked,
    deflationStageAfter: deflationStage,
    orbitalRescue,
    orbitalEvicted,
    ended: false,
  };
}

/**
 * V2.6 纯事件结算纯函数（零月租、零常规利息、零月度漂移，严格不可变）：
 * - 在当前日历月份仅结算特殊事件本身（互动抉择 / 概率赌局 / 自动卡），递增 `quarterIndex += 1`；
 * - 写入 `TimelineEntry` 并精确记录纯事件变动 `eventCashDelta` / `eventSleepDelta` / `eventAiDelta`；
 * - 常规月度汇总通过 `options?.passiveSummary` 附记于梦志条目，彻底与事件变动分离。
 */
export function resolveEventOnly(
  state: SimState,
  event: GameEvent,
  choiceIndex?: 0 | 1,
  rng: () => number = Math.random,
  options?: ResolveEventOptions,
): EventOnlyResult {
  const curMonth: MonthNumber = state.month ?? START_MONTH;
  const curMonthIndex = state.monthIndex ?? state.quarterIndex * 3;
  const curQuarter: 1 | 2 | 3 | 4 = getSeasonFromMonth(curMonth);
  const startLastRelocMonth =
    state.lastRelocatedMonth ??
    (state.lastRelocatedQuarter <= -RELOCATION_COOLDOWN_QUARTERS
      ? -RELOCATION_COOLDOWN_MONTHS
      : state.lastRelocatedQuarter * 3);
  const monthlyExpenseBefore = computeEffectiveMonthlyExpense(state, true);

  if (state.status === 'ended') {
    const lastEntry: TimelineEntry = state.history[state.history.length - 1] ?? {
      quarterIndex: state.quarterIndex,
      year: state.year,
      month: curMonth,
      monthIndex: curMonthIndex,
      quarter: curQuarter,
      monthsElapsed: 0,
      quietMonthsSkipped: 0,
      eventId: event.id,
      category: event.category,
      title: event.title ?? buildEventExcerpt(event.text, 20),
      summary: event.text,
      eventCashDelta: 0,
      eventSleepDelta: 0,
      eventAiDelta: 0,
      cashAfter: state.cash,
      sleepAfter: state.sleepScore,
      aiAfter: state.aiProgress,
      wakeYearBefore: state.estimatedWakeYear,
      wakeYearAfter: state.estimatedWakeYear,
    };
    return {
      nextState: state,
      entry: lastEntry,
      outcomeText: '',
      riskTriggered: false,
      eventCashDelta: 0,
      eventSleepDelta: 0,
      eventAiDelta: 0,
      monthlyExpenseBefore,
      monthlyExpenseAfter: monthlyExpenseBefore,
      deflationUnlocked: 0,
    };
  }

  const runSeed = options?.runSeed;
  const riskRng =
    runSeed !== undefined ? deriveStepRng(runSeed, state.quarterIndex, RNG_SALT.RISK) : rng;

  const combinedMeta = options?.combinedStepMeta;
  const refBeforeState = combinedMeta?.stateBeforePassive ?? state;
  const wakeYearBefore = refBeforeState.estimatedWakeYear;
  const nextQuarterIndex = state.quarterIndex + 1;
  const triggerReason = resolveTriggerReason(event, refBeforeState);

  let cash = state.cash;
  let baseLocationMonthly = state.baseLocationMonthly;
  let permExpenseDelta = state.permExpenseDelta;
  let permExpenseMult = state.permExpenseMult;
  let annualRate = state.annualRate;
  let livingTier = state.livingTier;
  let investStyle = state.investStyle;
  let bodyForm = state.bodyForm;
  let worldRegime = state.worldRegime;
  let regimeLockedQuarter = state.regimeLockedQuarter;
  let visibility = state.visibility;
  let sleepScore = state.sleepScore;
  let aiProgress = state.aiProgress;
  let deflationStage: 0 | 1 | 2 | 3 = state.deflationStage;
  let fomoCount = state.fomoCount;
  let overworkCount = state.overworkCount ?? 0;
  let gambleCount = state.gambleCount;
  let marketAxis = state.worldIndices.marketAxis;
  let realityAxis = state.worldIndices.realityAxis;
  let anomaly = state.worldIndices.anomaly;
  const macroBiasAngle = state.worldIndices.macroBiasAngle;

  const flags = [...state.flags];
  const locationHistory = [...state.locationHistory];
  const unlockedLocations = [...state.unlockedLocations];
  const stances: Record<string, string> = { ...state.stances };
  const usedEventIds = state.usedEventIds.includes(event.id)
    ? [...state.usedEventIds]
    : [...state.usedEventIds, event.id];
  const arcs: Record<string, ActiveArc> = {};
  for (const [arcId, arc] of Object.entries(state.arcs)) {
    arcs[arcId] = { ...arc };
  }
  let buffs: ActiveBuff[] = state.buffs.map((buff) => normalizeBuffMonths(buff));
  let pendingSteps: PendingStep[] = state.pendingSteps.map((step) => ({ ...step }));
  const worldChips: string[] = [];
  const extraNotes: string[] = [...(combinedMeta?.passiveNotes ?? [])];

  const wakeLoc = getLivingTier(livingTier);
  const wakeInvest = getInvestStyle(investStyle);
  const wakeForm = getBodyForm(bodyForm);
  const wakeRegime = getWorldRegime(worldRegime);
  const wakeTalent = getStartingTalent(state.config.talentId);
  const wakeBuffFactors = getActiveBuffFactors(buffs, true);

  // 1. 解析互动选项 / 概率赌局（含 yolo_a +8% 与睡前天赋胜率偏移）或自动卡效果
  let activeEffects: EventEffects = {};
  let outcomeText = event.text;
  let riskTriggered = false;
  let chosenLabel: string | undefined;
  let gambleTag: 'win' | 'lose' | undefined;

  if (event.choices) {
    const idx = choiceIndex ?? 0;
    const chosen = event.choices[idx];
    chosenLabel = chosen?.label;
    if (chosen?.riskOutcome) {
      gambleCount += 1;
      let effectiveChance = chosen.riskOutcome.chance + wakeRegime.riskChanceDelta;

      const gambleBonus = (wakeInvest.gambleBonus ?? 0) + (wakeTalent?.gambleBonus ?? 0);
      if (gambleBonus !== 0) {
        const riskUtil = evaluateEffectNetUtility(state, chosen.riskOutcome.effects);
        const mainUtil = evaluateEffectNetUtility(state, chosen.effects);
        if (riskUtil > mainUtil) {
          effectiveChance += gambleBonus;
        } else if (riskUtil < mainUtil) {
          effectiveChance -= gambleBonus;
        }
      }
      effectiveChance = clamp(effectiveChance, 0.05, 0.95);

      if (riskRng() < effectiveChance) {
        activeEffects = chosen.riskOutcome.effects;
        outcomeText = chosen.riskOutcome.outcomeText;
        riskTriggered = true;
        gambleTag = 'lose';
      } else {
        activeEffects = chosen.effects;
        outcomeText = chosen.outcomeText;
        gambleTag = 'win';
      }
    } else if (chosen) {
      activeEffects = chosen.effects;
      outcomeText = chosen.outcomeText;
    }
  } else if (event.autoEffects) {
    activeEffects = event.autoEffects;
  }

  // 2. 应用纯事件现金变动（零月租、零常规利息；纳入睡前天赋外快与防赔减免）
  const visIncomeMult = visibility >= 70 ? 1.25 : visibility <= 25 ? 0.8 : 1.0;
  const positiveIncomeMult = clamp(
    0.82 *
      wakeLoc.sideIncomeMult *
      wakeForm.positiveCashMult *
      wakeRegime.sideIncomeMult *
      (wakeTalent?.sideIncomeMult ?? 1.0) *
      visIncomeMult *
      (1 + wakeBuffFactors.yieldBonus),
    0.4,
    2.2,
  );
  const negFinanceMult =
    event.category === 'finance'
      ? (wakeInvest.negativeFinanceMult ?? 1.0) * (wakeTalent?.negativeFinanceMult ?? 1.0)
      : 1.0;

  const cashBeforeEvent = cash;
  if (activeEffects.cashPercent !== undefined && cash > 0) {
    const pct =
      activeEffects.cashPercent > 0
        ? activeEffects.cashPercent * (1 + (positiveIncomeMult - 1) * 0.35)
        : activeEffects.cashPercent * negFinanceMult;
    cash *= 1 + pct;
  }
  if (activeEffects.cashDelta !== undefined) {
    const delta =
      activeEffects.cashDelta > 0
        ? activeEffects.cashDelta * positiveIncomeMult
        : activeEffects.cashDelta * negFinanceMult;
    cash += delta;
  }
  const eventCashRaw = cash - cashBeforeEvent;

  // 永久月耗修正
  if (activeEffects.monthlyExpenseMultiplier !== undefined) {
    permExpenseMult = clamp(permExpenseMult * activeEffects.monthlyExpenseMultiplier, 0.65, 1.35);
  }
  if (activeEffects.monthlyExpenseDelta !== undefined) {
    permExpenseDelta = clamp(permExpenseDelta + activeEffects.monthlyExpenseDelta, -1200, 1200);
  }
  if (activeEffects.annualRateDelta !== undefined) {
    annualRate += activeEffects.annualRateDelta;
  }

  // 纯事件 AI 变动 + 科技热股对事件 AI 冲击的对称 Beta
  let scaledEventAiDelta = 0;
  if (activeEffects.aiDelta !== undefined) {
    scaledEventAiDelta =
      activeEffects.aiDelta > 0
        ? Math.max(1, Math.round(activeEffects.aiDelta * (0.45 + 0.55 * wakeRegime.aiSpeedMult)))
        : activeEffects.aiDelta;
    aiProgress += scaledEventAiDelta;
  }

  let eventBetaCashRaw = 0;
  if (wakeInvest.aiCorrelated && scaledEventAiDelta !== 0 && cash > 0) {
    const cashBeforeEventBeta = cash;
    const eventBetaReturn = clamp(scaledEventAiDelta * 0.015, -0.18, 0.18);
    cash *= 1 + eventBetaReturn;
    eventBetaCashRaw = cash - cashBeforeEventBeta;
  }

  if (activeEffects.visibilityDelta !== undefined) {
    if (activeEffects.visibilityDelta <= -900) {
      visibility = 0;
    } else {
      const vDelta =
        activeEffects.visibilityDelta > 0
          ? activeEffects.visibilityDelta * wakeForm.visibilityGainMult
          : activeEffects.visibilityDelta;
      visibility += vDelta;
    }
  }

  if (activeEffects.marketDelta !== undefined) marketAxis += activeEffects.marketDelta;
  if (activeEffects.realityDelta !== undefined) realityAxis += activeEffects.realityDelta;
  if (activeEffects.anomalyDelta !== undefined) anomaly += activeEffects.anomalyDelta;

  if (activeEffects.unlockLocation) {
    const unlockedId = getLivingTier(activeEffects.unlockLocation).id;
    if (!unlockedLocations.includes(unlockedId)) {
      unlockedLocations.push(unlockedId);
    }
  }

  if (activeEffects.livingTierChange) {
    const nextTierId = getLivingTier(activeEffects.livingTierChange).id;
    const nextTierPreset = getLivingTier(nextTierId);
    if (nextTierPreset.unlockable && !unlockedLocations.includes(nextTierId)) {
      unlockedLocations.push(nextTierId);
    }
    if (nextTierId !== livingTier) {
      livingTier = nextTierId;
      buffs = buffs.filter((buff) => buff.locationBound === undefined);
      baseLocationMonthly = computeTargetBaseLocationMonthly(
        nextTierId,
        curMonthIndex,
        deflationStage,
        worldRegime,
        wakeTalent?.inflationMult ?? 1.0,
        wakeTalent?.deflationBonusMult ?? 1.0,
      );
      if (locationHistory[locationHistory.length - 1] !== nextTierId) {
        locationHistory.push(nextTierId);
      }
      worldChips.push(`${nextTierPreset.icon} 迁至${nextTierPreset.shortName}`);
    }
  }

  if (activeEffects.investStyleChange && activeEffects.investStyleChange !== investStyle) {
    const prevStyleRate = getInvestStyle(investStyle).baseAnnualRate;
    investStyle = activeEffects.investStyleChange;
    // 切换理财姿态时按新旧基础年化差值平滑平移，完整保留天赋与前期事件已累加的 annualRateDelta
    annualRate = clamp(
      annualRate + (getInvestStyle(investStyle).baseAnnualRate - prevStyleRate),
      -0.08,
      0.25,
    );
  }

  if (activeEffects.bodyFormChange && activeEffects.bodyFormChange !== bodyForm) {
    bodyForm = activeEffects.bodyFormChange;
    const nextFormPreset = getBodyForm(bodyForm);
    worldChips.push(`${nextFormPreset.icon} ${nextFormPreset.shortName}`);
  }

  if (activeEffects.cleanseCurse) {
    const curseIdx = buffs.findIndex(
      (b) =>
        b.kind === 'curse' ||
        (b.expenseMult !== undefined && b.expenseMult > 1.02) ||
        (b.aiGainMult !== undefined && b.aiGainMult < 0.7),
    );
    if (curseIdx !== -1) {
      const removed = buffs.splice(curseIdx, 1)[0];
      extraNotes.push(`已清除负面状态「${removed.label}」。`);
    }
  }

  if (activeEffects.addFlag && !flags.includes(activeEffects.addFlag)) {
    flags.push(activeEffects.addFlag);
  }
  if (activeEffects.removeFlag) {
    const idx = flags.indexOf(activeEffects.removeFlag);
    if (idx !== -1) flags.splice(idx, 1);
  }

  // 主线状态更新（先完成迁徙/变身/换理财与主线阶段推进，再统一结算过劳与焦虑护盾）
  if (activeEffects.arcUpdate) {
    const update = activeEffects.arcUpdate;
    const prevArc = arcs[update.arcId];
    const nextArc: ActiveArc = {
      name: update.name ?? prevArc?.name ?? update.arcId,
      stage: update.stage ?? prevArc?.stage ?? 1,
      totalStages: update.totalStages ?? prevArc?.totalStages ?? 1,
      status: update.status ?? prevArc?.status ?? 'active',
      enteredQuarter: prevArc?.enteredQuarter ?? nextQuarterIndex,
    };
    if (update.track !== undefined) nextArc.track = update.track;
    else if (prevArc?.track !== undefined) nextArc.track = prevArc.track;
    if (update.branch !== undefined) nextArc.branch = update.branch;
    else if (prevArc?.branch !== undefined) nextArc.branch = prevArc.branch;
    if (update.stance !== undefined) {
      nextArc.stance = update.stance;
      stances[update.arcId] = update.stance;
    } else if (prevArc?.stance !== undefined) {
      nextArc.stance = prevArc.stance;
    }
    if (update.epilogueId !== undefined) nextArc.epilogueId = update.epilogueId;
    else if (prevArc?.epilogueId !== undefined) nextArc.epilogueId = prevArc.epilogueId;
    arcs[update.arcId] = nextArc;

    if (update.clearPending) {
      pendingSteps = pendingSteps.filter((step) => step.arcId !== update.arcId);
    }
    if (update.clearBuffs) {
      buffs = buffs.filter((buff) => buff.arcId !== update.arcId);
    }
  }

  // V4.1 过劳透支计数与焦虑护盾（在迁徙/换理财/变身/主线阶段更新后判定，兑现世道 ruleChips 免疫承诺）
  const postLoc = getLivingTier(livingTier);
  const postForm = getBodyForm(bodyForm);
  const postInvest = getInvestStyle(investStyle);
  const isRegimeOverworkImmune =
    worldRegime === 'w_cosmic' ||
    (worldRegime === 'w_doubao' && !isDoubaoUprisingRevealed('w_doubao', arcs));
  const isOverworkImmune =
    Boolean(postLoc.immuneFomo) || !postForm.isCarbonCompatible || isRegimeOverworkImmune;

  if (activeEffects.sleepDelta !== undefined) {
    let sDelta = activeEffects.sleepDelta;
    const isFomoHit =
      sDelta < 0 && (event.category === 'fomo' || (activeEffects.fomoDelta ?? 0) > 0);
    if (isFomoHit) {
      if (postLoc.immuneFomo) {
        sDelta = 0;
      } else {
        sDelta *=
          (postInvest.fomoSleepMult ?? 1.0) *
          postForm.fomoSleepMult *
          wakeRegime.fomoSleepMult;
      }
    }
    sleepScore += sDelta;

    const overworkThreshold =
      investStyle === 'deposit' || bodyForm === 'cyborg' ? -13 : -9;
    if (!isOverworkImmune && activeEffects.sleepDelta <= overworkThreshold) {
      overworkCount += 1;
      worldChips.push(`🩺 过劳 ${overworkCount}/4`);
    } else if (activeEffects.sleepDelta >= 12 && overworkCount > 0) {
      overworkCount = Math.max(0, overworkCount - 1);
    }
  }

  if (
    !isOverworkImmune &&
    livingTier === 'cyber_hub' &&
    investStyle === 'yolo_a' &&
    nextQuarterIndex >= 4 &&
    nextQuarterIndex % 4 === 0
  ) {
    overworkCount += 1;
    worldChips.push(`🩺 高压过劳 ${overworkCount}/4`);
  }

  if (activeEffects.fomoDelta !== undefined) {
    if (activeEffects.fomoDelta > 0) {
      if (postLoc.immuneFomo) {
        // 深山站免疫焦虑踩坑
      } else if (
        wakeTalent?.ignoreFirstFomo &&
        !flags.includes('talent_fomo_shield_used')
      ) {
        flags.push('talent_fomo_shield_used');
        extraNotes.push('「钝感大心脏」替你挡下了一次焦虑踩坑！');
      } else if (
        worldRegime === 'w_zoo' &&
        !flags.includes('zoo_fomo_pacified')
      ) {
        flags.push('zoo_fomo_pacified');
        extraNotes.push('「AI 哄睡」替你抚平了一次焦虑踩坑！');
      } else {
        fomoCount = Math.max(0, fomoCount + activeEffects.fomoDelta);
        worldChips.push(`⚠️ 焦虑 ${fomoCount}/3`);
      }
    } else {
      fomoCount = Math.max(0, fomoCount + activeEffects.fomoDelta);
    }
  }

  // 先移除旧标签，再幂等写入新标签（自动折算 remainingQuarters → remainingMonths）
  if (activeEffects.removeBuffId) {
    buffs = buffs.filter((buff) => buff.id !== activeEffects.removeBuffId);
  }
  if (activeEffects.addBuff) {
    const added = normalizeBuffMonths(activeEffects.addBuff);
    const existingIdx = buffs.findIndex((buff) => buff.id === added.id);
    if (existingIdx !== -1) buffs[existingIdx] = added;
    else buffs.push(added);
  }

  if (activeEffects.scheduleNext) {
    const rawDelay = Math.max(1, Math.round(activeEffects.scheduleNext.delayQuarters));
    // V3.1 短局主线完赛保护：大主线/支线回调幕间延迟封顶 2 步，确保 26–33 卡节奏内顺畅演完全 5 幕
    const delay = activeEffects.scheduleNext.arcId ? Math.min(2, rawDelay) : rawDelay;
    const nextStep: PendingStep = {
      eventId: activeEffects.scheduleNext.eventId,
      triggerAt: nextQuarterIndex + delay,
    };
    if (activeEffects.scheduleNext.arcId !== undefined) {
      nextStep.arcId = activeEffects.scheduleNext.arcId;
    }
    if (activeEffects.scheduleNext.gateLabel !== undefined) {
      nextStep.gateLabel = activeEffects.scheduleNext.gateLabel;
    }
    pendingSteps.push(nextStep);
  }

  // 3. 待办清理 & 1+2+1 极化加速与临界点世道锁定
  pendingSteps = pendingSteps.filter((step) => {
    if (step.eventId === event.id && step.triggerAt <= nextQuarterIndex) return false;
    if (step.arcId) {
      const linkedArc = arcs[step.arcId];
      if (linkedArc && linkedArc.status !== 'active') return false;
    }
    return true;
  });

  let regimeShiftTo: LockedWorldRegimeId | undefined;
  if (activeEffects.lockWorldRegime && worldRegime === 'model_wars') {
    regimeShiftTo = activeEffects.lockWorldRegime;
  } else if (worldRegime === 'model_wars') {
    let radius = Math.hypot(marketAxis, realityAxis);
    if (radius >= 24) {
      const polarFactor = anomaly >= 45 ? 1.04 : 1.12;
      marketAxis *= polarFactor;
      realityAxis *= polarFactor;
      radius = Math.hypot(marketAxis, realityAxis);
    }
    marketAxis = clamp(marketAxis, -100, 100);
    realityAxis = clamp(realityAxis, -100, 100);
    anomaly = clamp(anomaly, 0, 100);

    if (nextQuarterIndex >= 5) {
      const threshold = getWorldRegimeThreshold(nextQuarterIndex);
      if (anomaly >= 75) {
        regimeShiftTo = 'w_cosmic';
      } else if (radius >= threshold || nextQuarterIndex >= 10) {
        const resolveM = radius >= 1 ? marketAxis : Math.cos(macroBiasAngle) * 10;
        const resolveR = radius >= 1 ? realityAxis : Math.sin(macroBiasAngle) * 10;
        regimeShiftTo = resolvePhasePlaneRegime(resolveM, resolveR);
      }
    }
  }

  if (regimeShiftTo) {
    worldRegime = regimeShiftTo;
    regimeLockedQuarter = nextQuarterIndex;
    const lockedPreset = getWorldRegime(regimeShiftTo);
    worldChips.push(`${lockedPreset.icon} ${lockedPreset.shortBadge}`);
    const snapshotForAct1: SimState = {
      ...state,
      quarterIndex: nextQuarterIndex,
      year: state.year,
      month: curMonth,
      monthIndex: curMonthIndex,
      quarter: curQuarter,
      cash: Math.max(0, Math.round(cash)),
      livingTier,
      investStyle,
      bodyForm,
      worldRegime: regimeShiftTo,
      regimeLockedQuarter,
      worldIndices: { marketAxis, realityAxis, anomaly, macroBiasAngle },
      visibility: clamp(Math.round(visibility), 0, 100),
      sleepScore: clamp(Math.round(sleepScore), 0, 100),
      aiProgress: clamp(Math.round(aiProgress), 0, 100),
      flags,
      stances,
      lastRelocatedMonth: startLastRelocMonth,
    };
    const act1Event =
      typeof getWorldRegimeAct1 === 'function'
        ? getWorldRegimeAct1(regimeShiftTo, snapshotForAct1)
        : undefined;
    const act1Id = act1Event?.id ?? `${regimeShiftTo}_act1`;
    const act1ArcId = act1Event?.arcMeta?.arcId ?? regimeShiftTo;
    const alreadyHasWorldArc = Object.values(arcs).some((arc) => arc.track === 'world');
    if (
      !alreadyHasWorldArc &&
      !usedEventIds.includes(act1Id) &&
      !pendingSteps.some((step) => step.eventId === act1Id)
    ) {
      pendingSteps.push({
        eventId: act1Id,
        triggerAt: nextQuarterIndex + 1,
        arcId: act1ArcId,
      });
    }
  }

  // 4. 事件后数值夹逼、太空舱急救/降价潮/退房复检与终局判定
  marketAxis = Number(clamp(marketAxis, -100, 100).toFixed(1));
  realityAxis = Number(clamp(realityAxis, -100, 100).toFixed(1));
  anomaly = Number(clamp(anomaly, 0, 100).toFixed(1));
  visibility = clamp(Math.round(visibility), 0, 100);
  aiProgress = clamp(Math.round(aiProgress), 0, 100);
  const allowExplicitZeroSleep =
    activeEffects.sleepDelta !== undefined && activeEffects.sleepDelta <= -50;
  sleepScore = clamp(Math.round(sleepScore), allowExplicitZeroSleep ? 0 : 1, 100);
  annualRate = clamp(Number(annualRate.toFixed(4)), -0.15, 0.35);

  const lowSleepQuarters =
    sleepScore < 65 || sleepScore - state.sleepScore <= -8
      ? state.lowSleepQuarters + 1
      : state.lowSleepQuarters;
  const highSleepStreak = sleepScore >= 80 ? state.highSleepStreak + 1 : 0;

  if (
    !unlockedLocations.includes('hermit_valley') &&
    visibility <= 25 &&
    fomoCount === 0 &&
    curMonthIndex >= 12
  ) {
    unlockedLocations.push('hermit_valley');
  }
  if (
    !unlockedLocations.includes('orbital_sanctuary') &&
    (cash >= 600_000 || !getBodyForm(bodyForm).isCarbonCompatible || aiProgress >= 50)
  ) {
    unlockedLocations.push('orbital_sanctuary');
  }

  let deflationUnlocked: 0 | 1 | 2 | 3 = 0;
  const postLocPreset = getLivingTier(livingTier);
  const postRegimePreset = getWorldRegime(worldRegime);
  const effectiveDeflationBonus =
    postLocPreset.deflationBonus *
    postRegimePreset.deflationMult *
    (wakeTalent?.deflationBonusMult ?? 1.0);
  if (aiProgress >= 25 && deflationStage < 1) {
    deflationStage = 1;
    deflationUnlocked = 1;
    baseLocationMonthly *= Math.max(0.75, 1 - 0.1 * effectiveDeflationBonus);
    extraNotes.push(formatDeflationNote(1));
  }
  if (aiProgress >= 50 && deflationStage < 2) {
    deflationStage = 2;
    deflationUnlocked = 2;
    baseLocationMonthly *= Math.max(0.68, 1 - 0.14 * effectiveDeflationBonus);
    extraNotes.push(formatDeflationNote(2));
  }
  if (aiProgress >= 75 && deflationStage < 3) {
    deflationStage = 3;
    deflationUnlocked = 3;
    baseLocationMonthly *= Math.max(0.62, 1 - 0.18 * effectiveDeflationBonus);
    extraNotes.push(formatDeflationNote(3));
  }

  baseLocationMonthly = Math.max(
    MIN_EFFECTIVE_MONTHLY_EXPENSE,
    Number(baseLocationMonthly.toFixed(2)),
  );
  const cashBeforeClamp = Math.round(cash);
  const clampedCash = Math.max(0, cashBeforeClamp);

  const provisionalState: SimState = {
    ...state,
    quarterIndex: nextQuarterIndex,
    year: state.year,
    month: curMonth,
    monthIndex: curMonthIndex,
    quarter: curQuarter,
    cash: clampedCash,
    monthlyExpense: state.monthlyExpense,
    baseLocationMonthly,
    permExpenseDelta,
    permExpenseMult,
    annualRate,
    livingTier,
    locationHistory,
    unlockedLocations,
    lastRelocatedMonth: startLastRelocMonth,
    investStyle,
    bodyForm,
    worldRegime,
    regimeLockedQuarter,
    worldIndices: {
      marketAxis,
      realityAxis,
      anomaly,
      macroBiasAngle,
    },
    visibility,
    sleepScore,
    aiProgress,
    deflationStage,
    arcs,
    buffs,
    pendingSteps,
    stances,
    fomoCount,
    overworkCount,
    gambleCount,
    lowSleepQuarters,
    highSleepStreak,
    consecutiveNegativeQuarters: state.consecutiveNegativeQuarters,
    flags,
    usedEventIds,
  };

  let monthlyExpenseAfter = computeEffectiveMonthlyExpense(provisionalState, true);

  if (
    provisionalState.livingTier === 'orbital_sanctuary' &&
    provisionalState.cash > 0 &&
    provisionalState.cash < monthlyExpenseAfter * 6
  ) {
    provisionalState.livingTier = 'county';
    provisionalState.buffs = provisionalState.buffs.filter(
      (buff) => buff.locationBound === undefined,
    );
    provisionalState.baseLocationMonthly = computeTargetBaseLocationMonthly(
      'county',
      curMonthIndex,
      deflationStage,
      worldRegime,
      wakeTalent?.inflationMult ?? 1.0,
      wakeTalent?.deflationBonusMult ?? 1.0,
    );
    if (provisionalState.locationHistory[provisionalState.locationHistory.length - 1] !== 'county') {
      provisionalState.locationHistory = [...provisionalState.locationHistory, 'county'];
    }
    monthlyExpenseAfter = computeEffectiveMonthlyExpense(provisionalState, true);
    extraNotes.push('流动现金跌破太空休眠舱 6 月红线，已礼貌退房搬回慢活县城。');
  }

  provisionalState.monthlyExpense = monthlyExpenseAfter;

  const eventCashDelta = clampedCash - state.cash;
  const eventSleepDelta = provisionalState.sleepScore - state.sleepScore;
  const eventAiDelta = provisionalState.aiProgress - state.aiProgress;

  // 2 连黑计数器严格按事件本身是否受挫判定（确保独立调用与组合调用 100% 一致）
  const isNegativeTurn =
    eventCashDelta < -monthlyExpenseAfter * 3 ||
    overworkCount > (state.overworkCount ?? 0) ||
    (activeEffects.fomoDelta ?? 0) > 0;
  provisionalState.consecutiveNegativeQuarters = isNegativeTurn
    ? state.consecutiveNegativeQuarters + 1
    : 0;

  const { wakeYear: wakeYearAfter } = estimateRemaining(provisionalState);
  provisionalState.estimatedWakeYear = wakeYearAfter;

  const passiveLivingAbs = combinedMeta
    ? Math.abs(combinedMeta.passiveLivingCash)
    : Math.abs(options?.passiveSummary?.livingCash ?? monthlyExpenseAfter);

  const evalCtx: EndingEvalContext = {
    stateBefore: refBeforeState,
    cashBeforeClamp,
    quarterExpense: Math.max(monthlyExpenseAfter, passiveLivingAbs),
    monthsElapsed: combinedMeta?.monthsElapsed ?? options?.passiveSummary?.count ?? 0,
    event,
    riskTriggered,
  };
  const endingId = ENDING_RULES.find((rule) => rule.match(provisionalState, evalCtx))?.id;

  // 高光转折提炼（100% 真实按月日历标签）
  const mLabel = formatMonthLabel(state.year, curMonth);
  const wakeDelta = wakeYearAfter - wakeYearBefore;
  const displayCashDiff = combinedMeta ? clampedCash - refBeforeState.cash : eventCashDelta;
  const displaySleepDiff = combinedMeta
    ? provisionalState.sleepScore - refBeforeState.sleepScore
    : eventSleepDelta;
  const displayAiDiff = combinedMeta
    ? provisionalState.aiProgress - refBeforeState.aiProgress
    : eventAiDelta;

  const eventExcerpt = buildEventExcerpt(outcomeText || event.text, 22);
  let isHighlight = false;
  let highlightQuote: string | undefined;

  if (endingId) {
    isHighlight = true;
    highlightQuote = `${mLabel}：${eventExcerpt}，触发终局转折`;
  } else if (regimeShiftTo) {
    isHighlight = true;
    highlightQuote = `${mLabel}：世道剧变！世界进入「${getWorldRegime(regimeShiftTo).shortBadge}」时代`;
  } else if (bodyForm !== refBeforeState.bodyForm) {
    isHighlight = true;
    highlightQuote = `${mLabel}：人生大变身，成了「${getBodyForm(bodyForm).name}」`;
  } else if (deflationStage > refBeforeState.deflationStage) {
    isHighlight = true;
    const stagePct = deflationStage === 1 ? '25%' : deflationStage === 2 ? '50%' : '75%';
    highlightQuote =
      wakeDelta >= 0.3
        ? `${mLabel}：AI 破 ${stagePct} 迎来大降价，多睡 ${wakeDelta.toFixed(1)} 年`
        : `${mLabel}：AI 破 ${stagePct} 迎来大降价，月耗降至 ${monthlyExpenseAfter} 元`;
  } else if (Math.abs(wakeDelta) >= 0.8) {
    isHighlight = true;
    highlightQuote =
      wakeDelta > 0
        ? `${mLabel}：${eventExcerpt}，惊醒日延后 ${wakeDelta.toFixed(1)} 年`
        : `${mLabel}：${eventExcerpt}，惊醒日提前 ${Math.abs(wakeDelta).toFixed(1)} 年`;
  } else if (Math.abs(displayCashDiff) >= Math.max(25_000, refBeforeState.cash * 0.18)) {
    isHighlight = true;
    highlightQuote =
      displayCashDiff > 0
        ? `${mLabel}：${eventExcerpt}，余额暴涨 +${formatCashCompact(displayCashDiff)}`
        : `${mLabel}：${eventExcerpt}，瞬间蒸发 ${formatCashCompact(displayCashDiff)}`;
  } else if (overworkCount > (refBeforeState.overworkCount ?? 0) && overworkCount >= 2) {
    isHighlight = true;
    highlightQuote = `${mLabel}：${eventExcerpt}，触发过劳预警 (${overworkCount}/4)`;
  } else if (displayAiDiff >= 10 || displayAiDiff <= -5) {
    isHighlight = true;
    highlightQuote =
      displayAiDiff > 0
        ? `${mLabel}：${eventExcerpt}，AI 进度狂飙 +${displayAiDiff}%`
        : `${mLabel}：${eventExcerpt}，AI 泡沫回调 ${displayAiDiff}%`;
  }

  const summaryText = joinOutcomeWithNotes(outcomeText, extraNotes);
  const eventCashRounded = Math.round(eventCashRaw);

  let stepBreakdown: {
    eventCash: number;
    investCash: number;
    livingCash: number;
    monthsElapsed?: number;
  };

  if (combinedMeta) {
    const livingCashRounded = Math.round(combinedMeta.passiveLivingCash);
    const investCashRounded =
      cashBeforeClamp >= 0
        ? cashBeforeClamp - refBeforeState.cash - livingCashRounded - eventCashRounded
        : Math.round(combinedMeta.passiveInvestCash + eventBetaCashRaw);
    stepBreakdown = {
      eventCash: eventCashRounded,
      investCash: investCashRounded,
      livingCash: livingCashRounded,
      monthsElapsed: combinedMeta.monthsElapsed,
    };
  } else {
    const eventBetaRounded =
      cashBeforeClamp >= 0
        ? cashBeforeClamp - state.cash - eventCashRounded
        : Math.round(eventBetaCashRaw);
    stepBreakdown = {
      eventCash: eventCashRounded,
      investCash: eventBetaRounded,
      livingCash: 0,
      monthsElapsed: 0,
    };
  }

  const monthsElapsed = combinedMeta?.monthsElapsed ?? options?.passiveSummary?.count ?? 0;
  const quietMonthsSkipped =
    combinedMeta?.quietMonthsSkipped ??
    (options?.passiveSummary ? Math.max(0, options.passiveSummary.count - 1) : 0);

  const entry: TimelineEntry = {
    quarterIndex: nextQuarterIndex,
    year: state.year,
    month: curMonth,
    monthIndex: curMonthIndex,
    quarter: curQuarter,
    monthsElapsed,
    quietMonthsSkipped,
    ...(options?.passiveSummary !== undefined ? { quietMonthsSummary: options.passiveSummary } : {}),
    eventId: event.id,
    category: event.category,
    title: event.title ?? buildEventExcerpt(event.text, 20),
    summary: summaryText,
    ...(triggerReason !== undefined ? { triggerReason } : {}),
    ...(worldChips.length > 0 ? { worldChips: worldChips.slice(0, 3) } : {}),
    ...(regimeShiftTo !== undefined ? { regimeShiftTo } : {}),
    ...(chosenLabel !== undefined ? { chosenLabel } : {}),
    ...(options?.autoPicked ? { autoPicked: true } : {}),
    ...(gambleTag !== undefined ? { gambleTag } : {}),
    ...(deflationUnlocked !== 0
      ? {
          deflationUnlockedStage: deflationUnlocked as 1 | 2 | 3,
          monthlyExpenseBefore,
          monthlyExpenseAfter,
        }
      : Math.abs(monthlyExpenseAfter - monthlyExpenseBefore) >= 50
        ? { monthlyExpenseBefore, monthlyExpenseAfter }
        : {}),
    stepBreakdown,
    eventCashDelta,
    eventSleepDelta,
    eventAiDelta,
    cashAfter: clampedCash,
    sleepAfter: provisionalState.sleepScore,
    aiAfter: aiProgress,
    wakeYearBefore,
    wakeYearAfter,
    isHighlight,
    highlightQuote,
  };

  const nextState: SimState = {
    ...provisionalState,
    history: [...state.history, entry],
    status: endingId ? 'ended' : 'running',
    endingId,
  };

  return {
    nextState,
    entry,
    outcomeText: summaryText,
    riskTriggered,
    eventCashDelta,
    eventSleepDelta,
    eventAiDelta,
    monthlyExpenseBefore,
    monthlyExpenseAfter,
    deflationUnlocked,
  };
}

/**
 * 向后兼容组合推进器（内部严格复用 `N × advancePassiveMonth + 1 × resolveEventOnly`，零公式重复）：
 * - 支持第 5 参传裸 `runSeed: number` 或 `{ runSeed?, monthsElapsed? }`；
 * - 若在任意平淡月提前触发余额归零/过劳清零/AI 100%/360 月上限，立刻在该真实月份截停结案，绝不透支假月！
 */
export function applyQuarterStep(
  state: SimState,
  event: GameEvent,
  choiceIndex?: 0 | 1,
  rng: () => number = Math.random,
  runSeedOrOptions?: number | ApplyStepOptions,
): { nextState: SimState; entry: TimelineEntry; outcomeText: string; riskTriggered: boolean } {
  const startMonth: MonthNumber = state.month ?? START_MONTH;
  const startMonthIndex = state.monthIndex ?? state.quarterIndex * 3;

  if (state.status === 'ended') {
    const lastEntry: TimelineEntry = state.history[state.history.length - 1] ?? {
      quarterIndex: state.quarterIndex,
      year: state.year,
      month: startMonth,
      monthIndex: startMonthIndex,
      quarter: state.quarter,
      monthsElapsed: 0,
      quietMonthsSkipped: 0,
      eventId: event.id,
      category: event.category,
      title: event.title ?? buildEventExcerpt(event.text, 20),
      summary: event.text,
      eventCashDelta: 0,
      eventSleepDelta: 0,
      eventAiDelta: 0,
      cashAfter: state.cash,
      sleepAfter: state.sleepScore,
      aiAfter: state.aiProgress,
      wakeYearBefore: state.estimatedWakeYear,
      wakeYearAfter: state.estimatedWakeYear,
    };
    return { nextState: state, entry: lastEntry, outcomeText: '', riskTriggered: false };
  }

  const runSeed =
    typeof runSeedOrOptions === 'number' ? runSeedOrOptions : runSeedOrOptions?.runSeed;
  const forcedMonths =
    typeof runSeedOrOptions === 'object' && runSeedOrOptions !== null
      ? runSeedOrOptions.monthsElapsed
      : undefined;

  const monthSpanRng =
    runSeed !== undefined ? deriveStepRng(runSeed, state.quarterIndex, RNG_SALT.MONTH_SPAN) : rng;
  const targetMonths: 1 | 2 | 3 | 4 | 5 | 6 =
    forcedMonths ?? computeStepMonths(state, event, monthSpanRng);

  let curState = state;
  let totalPassiveLiving = 0;
  let totalPassiveInvest = 0;
  let quietLiving = 0;
  let quietInvest = 0;
  const quietLabels: string[] = [];
  const passiveNotes: string[] = [];
  let rescueNoted = false;
  let evictNoted = false;

  for (let m = 1; m <= targetMonths; m++) {
    const pm = advancePassiveMonth(curState, rng, { runSeed });
    totalPassiveLiving += pm.livingCash;
    totalPassiveInvest += pm.investCash;

    if (pm.orbitalRescue && !rescueNoted) {
      rescueNoted = true;
      passiveNotes.push('太空休眠舱完成全自动休整，过劳警告 -1！');
    }
    if (pm.deflationUnlocked !== 0) {
      passiveNotes.push(formatDeflationNote(pm.deflationUnlocked));
    }
    if (pm.orbitalEvicted && !evictNoted) {
      evictNoted = true;
      passiveNotes.push('流动现金跌破太空休眠舱 6 月红线，已礼貌退房搬回慢活县城。');
    }

    curState = pm.nextState;

    // 任意过月触发终局（余额见底 / 过劳清零 / AI 100% / 360 月上限），立即在该真实月份截停！
    if (pm.ended) {
      const priorQuietCount = quietLabels.length;
      const priorQuietSummary: QuietMonthsSummary | undefined =
        priorQuietCount > 0
          ? {
              count: priorQuietCount,
              fromLabel: quietLabels[0],
              toLabel: quietLabels[quietLabels.length - 1],
              livingCash: Math.round(quietLiving),
              investCash: Math.round(quietInvest),
            }
          : undefined;

      const rawClosing = curState.history[curState.history.length - 1];
      const enrichedClosing: TimelineEntry = {
        ...rawClosing,
        monthsElapsed: m,
        quietMonthsSkipped: priorQuietCount,
        ...(priorQuietSummary !== undefined ? { quietMonthsSummary: priorQuietSummary } : {}),
        stepBreakdown: {
          eventCash: 0,
          investCash: Math.round(totalPassiveInvest),
          livingCash: Math.round(totalPassiveLiving),
          monthsElapsed: m,
        },
        wakeYearBefore: state.estimatedWakeYear,
      };
      const patchedState: SimState = {
        ...curState,
        history: [...curState.history.slice(0, -1), enrichedClosing],
      };
      return {
        nextState: patchedState,
        entry: enrichedClosing,
        outcomeText: enrichedClosing.summary,
        riskTriggered: false,
      };
    }

    if (m < targetMonths) {
      quietLabels.push(pm.label);
      quietLiving += pm.livingCash;
      quietInvest += pm.investCash;
    }
  }

  const passiveSummary: QuietMonthsSummary | undefined =
    quietLabels.length > 0
      ? {
          count: quietLabels.length,
          fromLabel: quietLabels[0],
          toLabel: quietLabels[quietLabels.length - 1],
          livingCash: Math.round(quietLiving),
          investCash: Math.round(quietInvest),
        }
      : undefined;

  const evRes = resolveEventOnly(curState, event, choiceIndex, rng, {
    runSeed,
    passiveSummary,
    combinedStepMeta: {
      stateBeforePassive: state,
      monthsElapsed: targetMonths,
      quietMonthsSkipped: quietLabels.length,
      passiveLivingCash: totalPassiveLiving,
      passiveInvestCash: totalPassiveInvest,
      passiveNotes,
    },
  });

  return {
    nextState: evRes.nextState,
    entry: evRes.entry,
    outcomeText: evRes.outcomeText,
    riskTriggered: evRes.riskTriggered,
  };
}

/** V2.4 语义别名：真·按月日历核心推进器 */
export const applyMonthStep = applyQuarterStep;

// ============================================================================
// 八、结算战报聚合、动态结局文案适配与三段式爆款金句（buildSimulationSummary）
// ============================================================================

/** `era_survivor` 随世界霸权动态适配结语（彻底消灭寒冬/星辰下播“AI发全民低保”穿帮） */
const ERA_SURVIVOR_REGIME_DIAGNOSIS: Record<WorldRegimeId, string> = {
  model_wars: '在各大 AI 撒钱抢人的喧嚣里你稳守本金与作息，一路无伤熬到新时代落幕。',
  w_whale: '在大肥鱼免费掀桌、巨头超算改开澡堂、全城互刷三百页废话直到 AI 自己退网大睡的荒诞岁月里，你稳守本金安然睡到终点。',
  w_star: '在防御龙靠安全大棒垄断、医院只开温开水、喝口水都要手抄免责书的叠甲时代里，你凭零投诉躺平作息活成最高合规典范。',
  w_doubao: '从买菜换家电全免费的甜豆包暖城，到零点满街公仔撕皮变激光红眼机甲的夹子音机器帝国，你靠零嘲讽零折腾的佛系大睡安然抵达终审。',
  w_drama: '在三秒 8K 造假击穿法院与新闻、全城活在互相打架的定制假宇宙里的荒诞时代，你靠零滤镜素颜大睡活成了最后一段权威认证的真实人类标本。',
  w_mars: '在效率部裁光专家改由实时赌盘治国、骑手押自己迟到、最后连赌盘自身都被买进倒闭死循环的疯癫赌城里，你稳守本金安然睡到终点。',
  w_credit: '从十点熄灯给 AI 机房让电、手环绑乌龟刷分，到全城睡垮夜市后免费发冰美式求你睁眼花钱，你靠铁打作息把两头红利都稳稳睡到了手。',
  w_zoo: '在机器替代九成岗位、政府靠 AI 哄睡推送与假职场假股市维稳全城的国宝时代里，你早早看穿温柔剧本，靠顶级松弛感稳稳睡进新纪元。',
  w_cosmic: '在人类彻底跌落主角宝座的隐藏奇观纪元里，你既没抢风头也没瞎掺和，靠顶级松弛大睡安然穿越了最离谱的荒诞世道。',
};

/** `non_carbon_ascension` 按四种奇葩永生形态动态覆写标题与评语 */
const NON_CARBON_ENDING_OVERRIDES: Partial<
  Record<BodyFormId, { title: string; diagnosis: string }>
> = {
  appliance: {
    title: '告别肉身 · 恒温电饭煲之神',
    diagnosis:
      '你以全自动电饭煲之躯稳稳睡穿了整个时代：65℃ 恒温零内耗、房租归零，连体检中心都把你的档案挪进了小家电终身延保部。',
  },
  vat: {
    title: '告别肉身 · 恒温泡澡舱缸中脑',
    diagnosis:
      '你漂浮在零重力恒温泡澡舱里免受俗世琐事叨扰，睡到新时代揭幕时精神状态拉满，顺手获颁恒温永生通行证。',
  },
  phantom: {
    title: '告别肉身 · 永动AI全息分身',
    diagnosis:
      '你把“当自己”彻底外包给 AI 替身收租营业，本体躲在幕后睡到时代终点，成了全城只闻其声不见其人的幕后大老板。',
  },
  glitch_ghost: {
    title: '告别肉身 · 穿墙隐形游魂',
    diagnosis:
      '你像游戏出 Bug 一样顺着墙缝成了穿墙隐形人，无视电钻噪音与账单一路飘到时代落幕，物业和房东至今没找到你在哪。',
  },
};

/** 按当前运行态为结算页动态定制结局标题与判词，杜绝跨形态/跨世道文本穿帮 */
function resolveDynamicEndingMeta(
  state: SimState,
  endingId: EndingId,
  baseEnding: EndingMeta,
): EndingMeta {
  const next: EndingMeta = { ...baseEnding };

  if (endingId === 'non_carbon_ascension') {
    const formCopy = NON_CARBON_ENDING_OVERRIDES[state.bodyForm];
    if (formCopy) {
      next.title = formCopy.title;
      next.diagnosis = formCopy.diagnosis;
    }
  } else if (endingId === 'era_survivor') {
    const regimeCopy = ERA_SURVIVOR_REGIME_DIAGNOSIS[state.worldRegime];
    if (regimeCopy) {
      next.diagnosis = regimeCopy;
    }
  } else if (endingId === 'cosmic_beacon') {
    const isBuddhaBranch =
      Boolean(state.arcs.w_cosmic_buddha) ||
      state.usedEventIds.some((id) => id.includes('buddha'));
    if (isBuddhaBranch) {
      next.title = '反向蛇怪 · 零涉案清白咸鱼';
      next.diagnosis =
        '超级 AI 觉醒三秒即重度厌世，翻十年旧账清算所有造物功臣与说谢谢派——唯独零贡献的你安稳睡穿终点。';
    } else {
      next.title = '外星拜猫 · 猫神时代懒附庸';
      next.diagnosis =
        '外星过客无视人类只认七只流浪橘猫签和约，各国自发把高楼改成猫爬架，你当懒附庸睡得比猫还死。';
    }
  }

  return next;
}

/** 生成「平行世界 × 终局地点与形态 × 结局判词」三段式传播金句 */
function buildViralQuote(state: SimState, endingId: EndingId): string {
  const regime = getEffectiveWorldRegime(state.worldRegime, state.arcs);
  const loc = getLivingTier(state.livingTier);
  const form = getBodyForm(state.bodyForm);
  const endYear = state.year;

  const formPhrase =
    state.bodyForm === 'carbon'
      ? `靠原装真人肉身`
      : `活成了「${form.name}」`;

  const endingTailMap: Record<EndingId, string> = {
    cosmic_beacon: `一觉撞进人类跌落主角位的隐藏奇观，稳稳睡赢 ${endYear} 新纪元`,
    non_carbon_ascension: `彻底告别肉身束缚，修成 ${endYear} 奇葩永生大赢家`,
    invisible_zero: `靠极简低调抹掉全部存在感，彻底隐身通关 ${endYear} 新时代`,
    winter_hermit: `硬生生熬穿漫长寒冬，修成不问世事的隐世神仙`,
    new_era_tycoon: `躺赢成 ${endYear} 年新纪元包租公，余额暴涨收割全场`,
    viral_sleep_myth: `凭逆天呼噜流量爆红全网，封神 ${endYear} 全网睡神红人`,
    era_survivor: `以稳稳好觉的睡姿躺赢 ${endYear} 时代终章`,
    barely_crawled: `卡着最后一口元气勉强熬进 ${endYear} 新时代`,
    bankrupt_screw: `本金耗尽提前惊醒，含泪重返工位拧螺丝`,
    burnout_icu: `连轴过劳被抬进医院急诊，痛失大睡资格`,
    algo_hijack: `被深夜热搜与算法彻底套牢，半夜破防重下招聘软件`,
    liquidated_zero: `一把满仓炒股直接跌穿底线，梦碎清零夜`,
  };

  return `我在「${regime.shortBadge}」世道的${loc.shortName}${formPhrase}，${endingTailMap[endingId]}。`;
}

/** 从已结束的 SimState 汇总结算页与分享海报所需的战报摘要 */
export function buildSimulationSummary(
  state: SimState,
  endings: Record<EndingId, EndingMeta>,
): SimulationSummary {
  const endingId: EndingId = state.endingId ?? 'bankrupt_screw';
  const ending = resolveDynamicEndingMeta(state, endingId, endings[endingId]);
  const actualSleepMonths = state.monthIndex ?? state.quarterIndex * 3;
  const actualWakeYearLabel =
    endingId === 'winter_hermit' && actualSleepMonths >= MAX_SLEEP_MONTHS
      ? '永续冬眠(30年+)'
      : formatMonthLabel(state.year, state.month ?? START_MONTH);
  const staticWakeYearLabel = formatDecimalYear(state.staticWakeYear);

  const scored = state.history
    .map((entry, idx) => {
      const wakeJump = Math.abs(entry.wakeYearAfter - entry.wakeYearBefore);
      const isLast = idx === state.history.length - 1;
      const score =
        (entry.isHighlight ? 10 : 0) +
        (entry.regimeShiftTo ? 8 : 0) +
        wakeJump * 8 +
        (entry.highlightQuote ? 4 : 0) +
        (isLast ? 3 : 0);
      const quote =
        entry.highlightQuote ??
        `${formatMonthLabel(entry.year, entry.month ?? START_MONTH)}：${buildEventExcerpt(entry.summary || entry.title, 26)}`;
      return { idx, score, quote };
    })
    .sort((a, b) => b.score - a.score);

  const selected: { idx: number; quote: string }[] = [];
  const seenQuotes = new Set<string>();
  for (const item of scored) {
    if (seenQuotes.has(item.quote)) continue;
    seenQuotes.add(item.quote);
    selected.push({ idx: item.idx, quote: item.quote });
    if (selected.length >= 3) break;
  }
  selected.sort((a, b) => a.idx - b.idx);
  const topHighlights = selected.map((item) => item.quote);

  const durationPoints = Math.min(52, (actualSleepMonths / 120) * 52);
  const aiPoints = (state.aiProgress / 100) * 20;
  const sleepPoints = (state.sleepScore / 100) * 8;
  const outcomeBonusMap: Record<EndingId, number> = {
    cosmic_beacon: 28,
    non_carbon_ascension: 26,
    invisible_zero: 25,
    new_era_tycoon: 24,
    viral_sleep_myth: 23,
    era_survivor: 22,
    winter_hermit: 21,
    barely_crawled: 15,
    algo_hijack: 3,
    burnout_icu: 2,
    liquidated_zero: 0,
    bankrupt_screw: 0,
  };
  const surpassBonus =
    actualSleepMonths > state.staticSleepMonths
      ? Math.min(10, (actualSleepMonths - state.staticSleepMonths) / 6)
      : 0;

  const rawBeat =
    durationPoints + aiPoints + sleepPoints + outcomeBonusMap[endingId] + surpassBonus;
  const beatPercent = clamp(Math.round(rawBeat), 5, 99);

  const worldEpilogue = resolveWorldEpilogue(state);
  const personalEpilogue = resolvePersonalEpilogue(state);
  const viralQuote = buildViralQuote(state, endingId);

  return {
    ending,
    actualSleepMonths,
    actualWakeYearLabel,
    staticSleepMonths: state.staticSleepMonths,
    staticWakeYearLabel,
    beatPercent,
    topHighlights,
    finalCash: state.cash,
    initialCash:
      state.config.initialCash +
      (getStartingTalent(state.config.talentId)?.initialCashDelta ?? 0),
    finalSleep: state.sleepScore,
    finalAi: state.aiProgress,
    nickname: state.config.nickname,
    worldRegime: state.worldRegime,
    worldRegimeRevealed: isDoubaoUprisingRevealed(state.worldRegime, state.arcs),
    cosmicBranch:
      state.worldRegime === 'w_cosmic'
        ? Boolean(state.arcs.w_cosmic_buddha) ||
          state.usedEventIds.some((id) => id.includes('buddha'))
          ? 'buddha'
          : 'alien'
        : undefined,
    bodyForm: state.bodyForm,
    ...(state.config.talentId ? { talentId: state.config.talentId } : {}),
    finalLocation: state.livingTier,
    locationHistory: [...state.locationHistory],
    worldEpilogue,
    personalEpilogue,
    viralQuote,
  };
}

/** 从正文/结算文案自动截出干净短摘录（无标题模式下供结算关键转折与内部索引使用） */
function buildEventExcerpt(text: string | undefined, maxLen = 22): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '平静一月';
  // 优先截取到首个句末标点（且长度合适），避免生硬截断
  const firstSent = clean.split(/[。！？]/)[0]?.trim() || clean;
  if (firstSent.length >= 8 && firstSent.length <= maxLen) {
    return firstSent;
  }
  const base = firstSent.length > maxLen ? firstSent : clean;
  if (base.length <= maxLen) return base;
  return `${base.slice(0, maxLen).replace(/[，、：；,;:\s]+$/, '')}…`;
}
