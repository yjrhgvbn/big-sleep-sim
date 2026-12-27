/**
 * 《大睡理论模拟器》V2.1 核心引擎单元测试与 `BALANCE=1` 蒙特卡洛回归套件
 *
 * 覆盖范围：
 * 1. 预设与字典：6 栖息地、4 资金姿态、6 存在形态、1+12 世界霸权与兼容旧值映射；
 * 2. 统一四层月耗纯函数 `computeEffectiveMonthlyExpense`：¥400 全局底线、w_credit / w_star / w_drama 条件倍率、
 *    cyborg(1.10×) vs carbon(1.25×) 低睡惩罚、切换形态自动清零 `upkeepFlat`、与 `estimateRemaining` 同源；
 * 3. 主动迁徙 `canRelocate` / `applyActiveRelocation`：6 季冷却、秘境解锁门控、100% 保留永久月耗修正、
 *    仅清理 `locationBound` 标签、冷链搬家费倍率 `relocationCostMult`；
 * 4. 秘境被动与形态隔离：`orbital_sanctuary` 低睡急救(+8)与 6 月红线温柔退房、`hermit_valley` FOMO 免疫、
 *    非碳基屏蔽 `requiresCarbon`；
 * 5. 四资金姿态再平衡：`yolo_a` 双向 +8% 赌局胜率偏移、`ai_faith` 对称 Beta、`dividend` 负向金融 0.7×、`deposit` FOMO 0.5×；
 * 6. 1+2+1 世界向量极化、临界点剧变、方案 3 动态时代流速与 V2.1 跑局缺陷回归（个人线顺畅触发、
 *    世俗霸权锁定后停止偷涨 anomaly / 世俗异常卡 <=3 张 / omen_polar_* 锁后不出、w_cosmic 严禁双世界主线、
 *    stepBreakdown 拆账精确对账、通缩句号分隔、resolveTriggerReason 去模板过滤）；
 * 7. `rng.ts` UTC+8 日期切分边界、Mulberry32 固定黄金向量与同 seed 整局逐季 100% 复现；
 * 8. `defineArc`、Buff 夹逼与清洗、声明式 `ENDING_RULES` 全 12 终局覆盖与 `buildSimulationSummary` 动态文案适配；
 * 9. `storage v5` 完整契约：高版本(>5)保档禁清、`.bak` 回退恢复、非法 `pendingChoiceId` 清洗、
 *    老 8 结局 ID → 新 12 结局 ID 无损迁移、轮换队列与永久图鉴解耦、异常写入 `{ ok: false, error }`；
 * 10. `BALANCE=1` 蒙特卡洛回归（800 局跨 4 开局地点 × 4 姿态 + 60 局低熵暗盒探针）：
 *     校验并打印 12/12 终局分布、12/12 霸权分布、个人主线入线率(>50%)、非碳基变身率、30 张自动卡触发统计、
 *     方案 3 快/标/寒冬均季数，以及 0 死锁 / 0 NaN / 0 负现金 / 0 温水局。
 */

import { describe, expect, it, vi } from 'vitest';
import type {
  ActiveBuff,
  BodyFormId,
  EndingId,
  EndingMeta,
  GameEvent,
  InvestStyleId,
  LivingTierId,
  LockedWorldRegimeId,
  SimConfig,
  SimState,
  SimulationSummary,
} from '../types/game';
import { defineArc, formatArcEventId } from '../data/defineArc';
import { BODY_FORMS, getBodyForm } from '../data/bodyForms';
import {
  LOCKED_WORLD_REGIMES,
  PHASE_PLANE_REGIMES,
  WORLD_REGIMES,
  resolvePhasePlaneRegime,
} from '../data/worldRegimes';
import { ENDINGS, ENDING_LIST } from '../data/endings';
import { STARTING_TALENTS, drawTalentChoices } from '../data/talents';
import { EVENTS, getWorldRegimeAct1 } from '../data/events';
import {
  INVEST_STYLES,
  LIVING_TIERS,
  MIN_EFFECTIVE_MONTHLY_EXPENSE,
  RELOCATION_COOLDOWN_MONTHS,
  START_MONTH,
  STARTING_LIVING_TIERS,
  UNLOCKABLE_LIVING_TIERS,
  formatDecimalYear,
  formatMonthLabel,
  formatQuarterLabel,
  getCashTierLabel,
  getInvestStyle,
  getLivingTier,
  getSeasonFromMonth,
  getVisibilityMeta,
  getVisibilityTier,
} from './presets';
import {
  ENDING_RULES,
  advancePassiveMonth,
  applyActiveRelocation,
  applyMonthStep,
  applyQuarterStep,
  buildSimulationSummary,
  calculateStaticSleep,
  canRelocate,
  computeEffectiveMonthlyExpense,
  computeStepMonths,
  createInitialState,
  estimateRemaining,
  getActiveBuffFactors,
  getRelocationFee,
  getWorldRegimeThreshold,
  isCalmAutoEventCandidate,
  isCalmDigestStepOutcome,
  isFamiliarRoutineEvent,
  pickAutopilotChoice,
  pickNextEvent,
  resolveEventOnly,
  resolveTriggerReason,
  resolveTriggerTier,
} from './simulator';
import {
  STORAGE_SCHEMA_VERSION,
  clearActiveRun,
  loadActiveRun,
  loadProgress,
  markMajorArcSeen,
  markWorldRegimeSeen,
  recordRun,
  recordSeenEvents,
  resetProgress,
  saveActiveRun,
} from './storage';
import {
  RNG_SALT,
  createSeededRng,
  deriveStepRng,
  getTodaySeedLabel,
  hashStringToSeed,
} from './rng';

const BASE_CONFIG: SimConfig = {
  initialCash: 400_000,
  livingTier: 'county',
  monthlyExpense: 3_800,
  investStyle: 'deposit',
  nickname: '冬眠测试员',
};

const NEUTRAL_EVENT: GameEvent = {
  id: 'mock_neutral',
  title: '平静冬眠',
  text: '无事发生，安心睡觉。',
  category: 'life',
  bucket: 'universal',
  autoEffects: {},
};

const FIXED_MID_RNG = () => 0.5;

/** 构造内存中可控的 localStorage 替身 */
function createMockStorage() {
  const store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
  return { store, storage };
}

/** 构造完整 V2.1 SimulationSummary 测试夹具 */
function makeFakeSummary(overrides?: Partial<SimulationSummary>): SimulationSummary {
  return {
    ending: ENDINGS.era_survivor,
    actualSleepMonths: 96,
    actualWakeYearLabel: '2034年12月',
    staticSleepMonths: 72,
    staticWakeYearLabel: '2032年12月',
    beatPercent: 88,
    topHighlights: ['2028 · Q1：格局剧变！'],
    finalCash: 360_000,
    initialCash: 400_000,
    finalSleep: 86,
    finalAi: 100,
    nickname: '图鉴测试员',
    worldRegime: 'w_whale',
    bodyForm: 'carbon',
    finalLocation: 'county',
    locationHistory: ['county'],
    viralQuote: '我在「开源混沌」纪元的慢活县城靠纯碳基肉身，以满血稳眠睡姿稳稳躺赢时代终章。',
    ...overrides,
  };
}

// ============================================================================
// 一、预设字典、曝光语义与静态跑道基础
// ============================================================================

describe('V2.1 预设字典、曝光度语义与静态跑道推演', () => {
  it('暴露 6 栖息地（4 开局 + 2 秘境）、4 资金姿态、6 存在形态、1+8 核心世界霸权与 12 终局，并兼容旧名 cyber_emperor', () => {
    expect(LIVING_TIERS).toHaveLength(6);
    expect(STARTING_LIVING_TIERS).toHaveLength(4);
    expect(UNLOCKABLE_LIVING_TIERS).toHaveLength(2);
    expect(INVEST_STYLES).toHaveLength(4);
    expect(BODY_FORMS).toHaveLength(6);
    expect(WORLD_REGIMES).toHaveLength(9);
    expect(LOCKED_WORLD_REGIMES).toHaveLength(8);
    expect(PHASE_PLANE_REGIMES).toHaveLength(7);
    expect(ENDING_LIST).toHaveLength(12);

    // 旧版 cyber_emperor 平滑映射至重构后的 cyber_hub
    expect(getLivingTier('cyber_emperor').id).toBe('cyber_hub');
    expect(getLivingTier('hometown').defaultMonthlyExpense).toBe(2_000);
    expect(getInvestStyle('deposit').fomoSleepMult).toBe(0.5);
    expect(getInvestStyle('dividend').negativeFinanceMult).toBe(0.7);
    expect(getInvestStyle('ai_faith').aiCorrelated).toBe(true);
    expect(getInvestStyle('yolo_a').gambleBonus).toBe(0.08);
  });

  it('准确划分社会曝光度三档并格式化时间与现金称谓', () => {
    expect(getVisibilityTier(10)).toBe('stealth');
    expect(getVisibilityTier(25)).toBe('stealth');
    expect(getVisibilityTier(50)).toBe('normal');
    expect(getVisibilityTier(70)).toBe('spotlight');
    expect(getVisibilityMeta(80).label).toBe('全网显眼包');
    expect(getVisibilityMeta(15).label).toBe('查无此人');

    expect(formatQuarterLabel(2028, 2)).toBe('2028 · Q2');
    expect(formatDecimalYear(2026.95)).toBe('2026年12月');
    expect(formatDecimalYear(2056.95)).toBe('永续冬眠(30年+)');
    expect(getCashTierLabel(50_000)).toBeTruthy();
    expect(getCashTierLabel(5_000_000)).toBeTruthy();
  });

  it('calculateStaticSleep 正确处理复利对比、30 年上限与 0 本金，createInitialState 初始化完整 V2 字段', () => {
    const dep = calculateStaticSleep({ ...BASE_CONFIG, initialCash: 300_000, investStyle: 'deposit' });
    const div = calculateStaticSleep({ ...BASE_CONFIG, initialCash: 300_000, investStyle: 'dividend' });
    expect(div.months).toBeGreaterThan(dep.months);

    expect(calculateStaticSleep({ ...BASE_CONFIG, initialCash: 5_000_000, monthlyExpense: 2_000 }).months).toBe(360);
    expect(calculateStaticSleep({ ...BASE_CONFIG, initialCash: 0 }).months).toBe(0);

    const init = createInitialState(BASE_CONFIG, 20261226);
    expect(init.year).toBe(2026);
    expect(init.quarter).toBe(4);
    expect(init.bodyForm).toBe('carbon');
    expect(init.worldRegime).toBe('model_wars');
    expect(init.permExpenseDelta).toBe(0);
    expect(init.permExpenseMult).toBe(1);
    expect(init.year).toBe(2026);
    expect(init.month).toBe(START_MONTH);
    expect(init.monthIndex).toBe(0);
    expect(init.locationHistory).toEqual(['county']);
    expect(init.lastRelocatedMonth).toBe(-RELOCATION_COOLDOWN_MONTHS);
    expect(init.worldIndices.anomaly).toBe(0);
    expect(init.consecutiveNegativeQuarters).toBe(0);
  });
});

// ============================================================================
// 二、统一四层月耗纯函数 computeEffectiveMonthlyExpense
// ============================================================================

describe('统一四层月耗纯函数 computeEffectiveMonthlyExpense', () => {
  it('极端叠折扣下严守全局唯一底线 MIN_EFFECTIVE_MONTHLY_EXPENSE = 400', () => {
    const base = createInitialState({ ...BASE_CONFIG, monthlyExpense: 600 }, 1);
    const extremeLow: SimState = {
      ...base,
      baseLocationMonthly: 500,
      permExpenseMult: 0.65,
      permExpenseDelta: -1200,
      bodyForm: 'appliance', // 0.55×, upkeepFlat 0
      worldRegime: 'w_cosmic', // 0.82×
      sleepScore: 95, // 0.9×
      buffs: [{ id: 'mega_cut', label: '超级折扣', expenseMult: 0.45 }],
    };

    expect(MIN_EFFECTIVE_MONTHLY_EXPENSE).toBe(400);
    expect(computeEffectiveMonthlyExpense(extremeLow, true)).toBe(400);
  });

  it('精准生效 w_credit (0.85/1.28 曝光与焦虑税)、w_star (1.12 穷人安全险) 与 w_drama (1.18 显眼/上头充爆税)', () => {
    const base: SimState = {
      ...createInitialState({ ...BASE_CONFIG, monthlyExpense: 4_000 }, 2),
      baseLocationMonthly: 4_000,
      visibility: 50,
      fomoCount: 0,
      cash: 200_000,
    };

    expect(
      computeEffectiveMonthlyExpense({
        ...base,
        worldRegime: 'w_credit',
        visibility: 40,
        fomoCount: 0,
      }),
    ).toBe(Math.round(4_000 * 0.85));
    expect(
      computeEffectiveMonthlyExpense({
        ...base,
        worldRegime: 'w_credit',
        visibility: 40,
        fomoCount: 2,
      }),
    ).toBe(Math.round(4_000 * 1.28));
    expect(
      computeEffectiveMonthlyExpense({
        ...base,
        worldRegime: 'w_credit',
        visibility: 72,
        fomoCount: 0,
      }),
    ).toBe(Math.round(4_000 * 1.28));
    expect(
      computeEffectiveMonthlyExpense({
        ...base,
        worldRegime: 'w_credit',
        visibility: 55,
        fomoCount: 0,
      }),
    ).toBe(4_000);

    const starRich = computeEffectiveMonthlyExpense({
      ...base,
      worldRegime: 'w_star',
      cash: 150_000,
    });
    const starPoor = computeEffectiveMonthlyExpense({
      ...base,
      worldRegime: 'w_star',
      cash: 90_000,
    });
    expect(starRich).toBe(Math.round(4_000 * 1.12));
    expect(starPoor).toBe(Math.round(4_000 * 1.12 * 1.12));

    const dramaCalm = computeEffectiveMonthlyExpense({
      ...base,
      worldRegime: 'w_drama',
      visibility: 40,
      fomoCount: 0,
    });
    const dramaHyped = computeEffectiveMonthlyExpense({
      ...base,
      worldRegime: 'w_drama',
      visibility: 75,
      fomoCount: 0,
    });
    expect(dramaCalm).toBe(Math.round(4_000 * 0.96));
    expect(dramaHyped).toBe(Math.round(4_000 * 0.96 * 1.18));
  });

  it('去睡眠月耗倍率：月耗仅由地点/形态/世道/天赋/标签决定；切换存在形态自动清零旧 upkeepFlat 零泄漏', () => {
    const base: SimState = {
      ...createInitialState({ ...BASE_CONFIG, monthlyExpense: 4_000 }, 3),
      baseLocationMonthly: 4_000,
    };

    expect(computeEffectiveMonthlyExpense({ ...base, bodyForm: 'carbon' })).toBe(4_000);
    expect(computeEffectiveMonthlyExpense({ ...base, bodyForm: 'cyborg' })).toBe(4_350);

    const toVat: GameEvent = {
      id: 'form_to_vat',
      title: '入住营养液缸',
      text: '漂浮休眠。',
      category: 'ai_meme',
      autoEffects: { bodyFormChange: 'vat' },
    };
    const backCarbon: GameEvent = {
      id: 'form_to_carbon',
      title: '出缸还原碳基',
      text: '卸下液冷维生。',
      category: 'life',
      autoEffects: { bodyFormChange: 'carbon' },
    };

    const afterVat = applyQuarterStep(base, toVat, undefined, FIXED_MID_RNG).nextState;
    expect(afterVat.bodyForm).toBe('vat');
    expect(afterVat.permExpenseDelta).toBe(0);
    expect(afterVat.monthlyExpense).toBe(
      Math.round(afterVat.baseLocationMonthly * getBodyForm('vat').expenseMult + 600),
    );

    const afterCarbon = applyQuarterStep(afterVat, backCarbon, undefined, FIXED_MID_RNG).nextState;
    expect(afterCarbon.bodyForm).toBe('carbon');
    expect(afterCarbon.permExpenseDelta).toBe(0);
    expect(afterCarbon.monthlyExpense).toBe(Math.round(afterCarbon.baseLocationMonthly));
  });

  it('applyMonthStep 扣费与 estimateRemaining 严格同源，且 12 枚开局睡前天赋准确生效', () => {
    const base = createInitialState({ ...BASE_CONFIG, initialCash: 300_000, monthlyExpense: 4_000 }, 4);
    const hoarder = createInitialState(
      { ...BASE_CONFIG, initialCash: 300_000, monthlyExpense: 4_000, talentId: 'coupon_hoarder' },
      4,
    );

    // 拼单囤货王月耗 -10%：4,000 vs 3,600，首回合推进 1 月差额精确等于 400 元
    expect(computeEffectiveMonthlyExpense(base, true)).toBe(4_000);
    expect(computeEffectiveMonthlyExpense(hoarder, true)).toBe(3_600);
    const afterBase1 = applyMonthStep(base, NEUTRAL_EVENT, undefined, FIXED_MID_RNG).nextState;
    const afterHoarder1 = applyMonthStep(hoarder, NEUTRAL_EVENT, undefined, FIXED_MID_RNG).nextState;
    expect(afterHoarder1.cash - afterBase1.cash).toBe(400);

    // 拼单囤货王搬家费半价；老人机防骗王开局多带 2 万；钝感大心脏抵消首次焦虑踩坑
    expect(getRelocationFee(hoarder, 'tier1')).toBe(Math.round(getRelocationFee(base, 'tier1') * 0.5));
    const brickPhone = createInitialState({ ...BASE_CONFIG, initialCash: 200_000, talentId: 'brick_phone' }, 4);
    expect(brickPhone.cash).toBe(220_000);
    const ironNerves = createInitialState({ ...BASE_CONFIG, talentId: 'iron_nerves' }, 4);
    const fomoHit: GameEvent = {
      id: 'test_fomo_hit',
      text: '深夜焦虑热搜。',
      category: 'fomo',
      autoEffects: { fomoDelta: 1 },
    };
    const afterFirstFomo = applyMonthStep(ironNerves, fomoHit, undefined, FIXED_MID_RNG).nextState;
    expect(afterFirstFomo.fomoCount).toBe(0);
    expect(afterFirstFomo.flags).toContain('talent_fomo_shield_used');
    const afterSecondFomo = applyMonthStep(afterFirstFomo, fomoHit, undefined, FIXED_MID_RNG).nextState;
    expect(afterSecondFomo.fomoCount).toBe(1);

    expect(STARTING_TALENTS).toHaveLength(12);
    expect(new Set(drawTalentChoices(3, FIXED_MID_RNG)).size).toBe(3);

    const withTempOnly: SimState = {
      ...base,
      buffs: [{ id: 'temp_spike', label: '临时涨价', remainingMonths: 9, expenseMult: 1.8 }],
    };
    const withPermCut: SimState = {
      ...base,
      buffs: [{ id: 'perm_cut', label: '永久降耗', expenseMult: 0.55 }],
    };
    expect(estimateRemaining(withTempOnly).wakeYear).toBe(estimateRemaining(base).wakeYear);
    expect(estimateRemaining(withPermCut).wakeYear).toBeGreaterThan(estimateRemaining(base).wakeYear);
  });
});

// ============================================================================
// 二-B、V2.4 真·按月日历、平淡月快进、平淡月早停与 Buff 逐月衰减契约
// ============================================================================

describe('V2.4 真·按月日历、平淡月自动快进与逐月原子结算', () => {
  it('formatMonthLabel 与 getSeasonFromMonth 准确映射 12 个自然月到四季', () => {
    expect(formatMonthLabel(2026, START_MONTH)).toBe('2026年12月');
    expect(formatMonthLabel(2027, 4)).toBe('2027年4月');
    // 冬封(4): 12, 1, 2
    expect([getSeasonFromMonth(12), getSeasonFromMonth(1), getSeasonFromMonth(2)]).toEqual([4, 4, 4]);
    // 春困(1): 3, 4, 5
    expect([getSeasonFromMonth(3), getSeasonFromMonth(4), getSeasonFromMonth(5)]).toEqual([1, 1, 1]);
    // 夏瘫(2): 6, 7, 8
    expect([getSeasonFromMonth(6), getSeasonFromMonth(7), getSeasonFromMonth(8)]).toEqual([2, 2, 2]);
    // 秋乏(3): 9, 10, 11
    expect([getSeasonFromMonth(9), getSeasonFromMonth(10), getSeasonFromMonth(11)]).toEqual([3, 3, 3]);
  });

  it('computeStepMonths 确定性规则：首回合/霸权首幕/way_early 固定 1 月，V3.1 序幕 2–3 月、巡航 3–5 月、寒冬 4–6 月', () => {
    const start = createInitialState(BASE_CONFIG, 2401);
    expect(start.year).toBe(2026);
    expect(start.month).toBe(12);
    expect(start.monthIndex).toBe(0);
    expect(computeStepMonths(start, NEUTRAL_EVENT, () => 0.99)).toBe(1);

    const prologueMid: SimState = { ...start, monthIndex: 5, quarterIndex: 3, year: 2027, month: 5, worldRegime: 'model_wars' };
    const lockedMid: SimState = {
      ...prologueMid,
      worldRegime: 'w_doubao',
      arcs: { w_doubao: { track: 'world', name: '甜豆包', stage: 1, totalStages: 5, status: 'active', enteredQuarter: 5 } },
      usedEventIds: ['way_early_lease'],
    };
    const regimeAct1: GameEvent = {
      id: 'w_whale_act1',
      title: '首幕',
      text: '首幕。',
      category: 'deflation',
      bucket: 'world_core',
      arcMeta: { arcId: 'w_whale', arcName: '免费大战', track: 'world', stage: 1, totalStages: 5, isEntry: true },
    };
    const earlyWay: GameEvent = {
      id: 'way_early_lease',
      title: '换季谈租',
      text: '换季谈租。',
      category: 'life',
      bucket: 'waystation',
    };
    // 关键节点仍锁 1 月
    expect(computeStepMonths(lockedMid, regimeAct1, () => 0.99)).toBe(1);
    expect(computeStepMonths(lockedMid, earlyWay, () => 0.99)).toBe(1);
    // 序幕期 model_wars：25% 2月 / 75% 3月
    expect(computeStepMonths(prologueMid, NEUTRAL_EVENT, () => 0.05)).toBe(2);
    expect(computeStepMonths(prologueMid, NEUTRAL_EVENT, () => 0.24)).toBe(2);
    expect(computeStepMonths(prologueMid, NEUTRAL_EVENT, () => 0.25)).toBe(3);
    expect(computeStepMonths(prologueMid, NEUTRAL_EVENT, () => 0.99)).toBe(3);
    // 锁世道后大睡巡航：30% 4月 / 50% 5月 / 20% 6月
    expect(computeStepMonths(lockedMid, NEUTRAL_EVENT, () => 0.05)).toBe(4);
    expect(computeStepMonths(lockedMid, NEUTRAL_EVENT, () => 0.29)).toBe(4);
    expect(computeStepMonths(lockedMid, NEUTRAL_EVENT, () => 0.3)).toBe(5);
    expect(computeStepMonths(lockedMid, NEUTRAL_EVENT, () => 0.79)).toBe(5);
    expect(computeStepMonths(lockedMid, NEUTRAL_EVENT, () => 0.8)).toBe(6);
    expect(computeStepMonths(lockedMid, NEUTRAL_EVENT, () => 0.99)).toBe(6);
  });

  it('精确 1 月 / 3 月原子推演：monthsElapsed=1 扣恰好 1 个月开销；monthsElapsed=3 逐月扣 3 个月并生成准确 quietMonthsSummary', () => {
    const start = createInitialState(
      { ...BASE_CONFIG, initialCash: 500_000, monthlyExpense: 4_000, investStyle: 'deposit' },
      2402,
    );
    // 1 个月推演（2026年12月 -> 2027年1月），无平淡月
    const expectedMonthly = computeEffectiveMonthlyExpense(start, true);
    const step1 = applyMonthStep(start, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, {
      monthsElapsed: 1,
    });
    expect(step1.nextState.year).toBe(2027);
    expect(step1.nextState.month).toBe(1);
    expect(step1.nextState.monthIndex).toBe(1);
    expect(step1.entry.monthsElapsed).toBe(1);
    expect(step1.entry.quietMonthsSkipped).toBe(0);
    expect(step1.entry.quietMonthsSummary).toBeUndefined();
    expect(step1.entry.stepBreakdown?.livingCash).toBe(-expectedMonthly);
    expect(step1.entry.stepBreakdown?.monthsElapsed).toBe(1);
    expect(
      (step1.entry.stepBreakdown?.eventCash ?? 0) +
        (step1.entry.stepBreakdown?.investCash ?? 0) +
        (step1.entry.stepBreakdown?.livingCash ?? 0),
    ).toBe(step1.nextState.cash - start.cash);

    // 3 个月推演（2027年1月 -> 2027年4月），跳过 2 月与 3 月共 2 个平淡月
    const step3 = applyMonthStep(step1.nextState, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, {
      monthsElapsed: 3,
    });
    expect(step3.nextState.year).toBe(2027);
    expect(step3.nextState.month).toBe(4);
    expect(step3.nextState.quarter).toBe(1);
    expect(step3.nextState.monthIndex).toBe(4);
    expect(step3.entry.monthsElapsed).toBe(3);
    expect(step3.entry.quietMonthsSkipped).toBe(2);
    expect(step3.entry.quietMonthsSummary).toBeDefined();
    expect(step3.entry.quietMonthsSummary?.count).toBe(2);
    expect(step3.entry.quietMonthsSummary?.fromLabel).toBe('2027年2月');
    expect(step3.entry.quietMonthsSummary?.toLabel).toBe('2027年3月');
    expect(step3.entry.quietMonthsSummary?.livingCash).toBeLessThan(0);
    expect(step3.entry.stepBreakdown?.monthsElapsed).toBe(3);
    expect(
      (step3.entry.stepBreakdown?.eventCash ?? 0) +
        (step3.entry.stepBreakdown?.investCash ?? 0) +
        (step3.entry.stepBreakdown?.livingCash ?? 0),
    ).toBe(step3.nextState.cash - step1.nextState.cash);
  });

  it('平淡月提前截停：现金只够撑 1 个月却计划跑 3 个月时，在第 1 个月立即结案 bankrupt_screw，绝不透支后 2 个假月', () => {
    const lowCash: SimState = {
      ...createInitialState(
        { ...BASE_CONFIG, initialCash: 2_000, monthlyExpense: 4_000, investStyle: 'deposit' },
        2403,
      ),
      year: 2027,
      month: 2,
      monthIndex: 2,
      quarterIndex: 2,
      cash: 2_000,
    };
    const bigWindfall: GameEvent = {
      id: 'unreached_windfall',
      title: '天降十万彩蛋',
      text: '不该在破产后触发。',
      category: 'finance',
      autoEffects: { cashDelta: 100_000 },
    };
    const res = applyMonthStep(lowCash, bigWindfall, undefined, FIXED_MID_RNG, {
      monthsElapsed: 3,
    });
    expect(res.nextState.status).toBe('ended');
    expect(res.nextState.endingId).toBe('bankrupt_screw');
    // 严格截停在 2027年3月（仅走 1 个月），绝不推进到 5 月，也不触发未到来的十万彩蛋
    expect(res.nextState.year).toBe(2027);
    expect(res.nextState.month).toBe(3);
    expect(res.nextState.monthIndex).toBe(3);
    expect(res.entry.monthsElapsed).toBe(1);
    expect(res.entry.quietMonthsSkipped).toBe(0);
    expect(res.nextState.usedEventIds).not.toContain('unreached_windfall');
  });

  it('remainingMonths 逐月倒计时到期卸载（兼容事件卡 remainingQuarters 自动 ×3 折算）', () => {
    const start = createInitialState(BASE_CONFIG, 2404);
    const grantBuffEv: GameEvent = {
      id: 'grant_q1_buff',
      title: '送一张季卡折扣',
      text: '连续三个月省钱。',
      category: 'deflation',
      autoEffects: {
        addBuff: { id: 'q1_discount', label: '三个月省钱卡', remainingQuarters: 1, expenseMult: 0.9 },
      },
    };
    const afterGrant = applyMonthStep(start, grantBuffEv, undefined, FIXED_MID_RNG, {
      monthsElapsed: 1,
    }).nextState;
    const buff = afterGrant.buffs.find((b) => b.id === 'q1_discount');
    expect(buff?.remainingMonths).toBe(3);

    // 推进 2 个月后还剩 1 个月
    const after2 = applyMonthStep(afterGrant, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, {
      monthsElapsed: 2,
    }).nextState;
    expect(after2.buffs.find((b) => b.id === 'q1_discount')?.remainingMonths).toBe(1);

    // 再推进 1 个月后正好归零卸载
    const after3 = applyMonthStep(after2, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, {
      monthsElapsed: 1,
    }).nextState;
    expect(after3.buffs.find((b) => b.id === 'q1_discount')).toBeUndefined();
  });

  it('V2.6 advancePassiveMonth：精确扣 1 个月月耗与计息、不增 quarterIndex，平淡月破产或 AI 满 100% 当月即停', () => {
    const start: SimState = {
      ...createInitialState(
        { ...BASE_CONFIG, initialCash: 400_000, monthlyExpense: 4_000, investStyle: 'deposit' },
        2601,
      ),
      buffs: [{ id: 'temp_m2', label: '两月折上折', remainingMonths: 2, expenseMult: 0.9 }],
    };
    const expectedMonthly = computeEffectiveMonthlyExpense(start, true);
    const pm = advancePassiveMonth(start, FIXED_MID_RNG, { runSeed: 2601 });

    expect(pm.ended).toBe(false);
    expect(pm.year).toBe(2027);
    expect(pm.month).toBe(1);
    expect(pm.label).toBe('2027年1月');
    expect(pm.livingCash).toBe(-expectedMonthly);
    expect(pm.livingCash + pm.investCash).toBe(pm.netCash);
    expect(pm.nextState.cash - start.cash).toBe(pm.netCash);
    expect(pm.nextState.monthIndex).toBe(1);
    expect(pm.nextState.quarterIndex).toBe(0);
    expect(pm.nextState.history).toHaveLength(0);
    expect(pm.nextState.buffs.find((b) => b.id === 'temp_m2')?.remainingMonths).toBe(1);

    // 平淡月余额归零：当月立即截停结案 bankrupt_screw 并补写 1 条终局时间线
    const poor: SimState = { ...start, cash: 1_500, buffs: [] };
    const pmBroke = advancePassiveMonth(poor, FIXED_MID_RNG, { runSeed: 2601 });
    expect(pmBroke.ended).toBe(true);
    expect(pmBroke.nextState.status).toBe('ended');
    expect(pmBroke.nextState.endingId).toBe('bankrupt_screw');
    expect(pmBroke.nextState.history).toHaveLength(1);
    expect(pmBroke.nextState.history[0].eventId).toBe('quiet_month_end');

    // 平淡月 AI 自然跨过 100%：当月立即截停通关
    const nearAgi: SimState = { ...start, aiProgress: 100, worldRegime: 'w_whale', buffs: [] };
    const pmAgi = advancePassiveMonth(nearAgi, FIXED_MID_RNG, { runSeed: 2601 });
    expect(pmAgi.ended).toBe(true);
    expect(pmAgi.nextState.status).toBe('ended');
    expect(pmAgi.nextState.endingId).toBeDefined();
    expect(ENDINGS[pmAgi.nextState.endingId!].category).not.toBe('lose');
  });

  it('V2.6 resolveEventOnly：绝不扣月租/不计常规利息（¥0 事件分文不动，-¥20,000 事件精确 -20,000）', () => {
    const start: SimState = {
      ...createInitialState(
        { ...BASE_CONFIG, initialCash: 350_000, monthlyExpense: 4_000, investStyle: 'deposit' },
        2602,
      ),
      year: 2027,
      month: 5,
      monthIndex: 5,
      quarterIndex: 3,
      quarter: 1,
    };

    // 1) ¥0 中性事件：存款分文不动、日历月份不变、仅 quarterIndex +1
    const zeroEv: GameEvent = {
      id: 'pure_zero_ev',
      title: '窗外下小雨',
      text: '听雨发呆一下午。',
      category: 'life',
      autoEffects: { sleepDelta: 4 },
    };
    const resZero = resolveEventOnly(start, zeroEv, undefined, FIXED_MID_RNG, {
      runSeed: 2602,
      passiveSummary: {
        count: 2,
        fromLabel: '2027年4月',
        toLabel: '2027年5月',
        livingCash: -7_200,
        investCash: 1_050,
      },
    });
    expect(resZero.nextState.cash).toBe(start.cash);
    expect(resZero.eventCashDelta).toBe(0);
    expect(resZero.eventSleepDelta).toBe(4);
    expect(resZero.eventAiDelta).toBe(0);
    expect(resZero.nextState.year).toBe(2027);
    expect(resZero.nextState.month).toBe(5);
    expect(resZero.nextState.monthIndex).toBe(5);
    expect(resZero.nextState.quarterIndex).toBe(4);
    expect(resZero.entry.stepBreakdown?.livingCash).toBe(0);
    expect(resZero.entry.eventCashDelta).toBe(0);
    expect(resZero.entry.quietMonthsSummary?.count).toBe(2);

    // 2) -¥20,000 现金事件：精确扣 -20,000（零月租混入）
    const costEv: GameEvent = {
      id: 'pure_cost_20k',
      title: '给老屋换防潮门窗',
      text: '一次性付清工钱材料费。',
      category: 'life',
      autoEffects: { cashDelta: -20_000, sleepDelta: 6 },
    };
    const resCost = resolveEventOnly(start, costEv, undefined, FIXED_MID_RNG, { runSeed: 2602 });
    expect(resCost.nextState.cash).toBe(start.cash - 20_000);
    expect(resCost.eventCashDelta).toBe(-20_000);
    expect(resCost.entry.eventCashDelta).toBe(-20_000);
    expect(resCost.entry.eventSleepDelta).toBe(6);
    expect(resCost.entry.stepBreakdown?.livingCash).toBe(0);
  });

  it('V2.6 组合等价性：N × advancePassiveMonth + resolveEventOnly 与 applyQuarterStep 数值 100% 一致，且 computeStepMonths 支持 null 预判', () => {
    const start: SimState = {
      ...createInitialState(
        { ...BASE_CONFIG, initialCash: 600_000, monthlyExpense: 3_800, investStyle: 'dividend' },
        2603,
      ),
      year: 2027,
      month: 3,
      monthIndex: 3,
      quarterIndex: 2,
      quarter: 1,
    };

    // computeStepMonths(state, null) 在刚锁世道未开首幕时必返回 1
    const justLocked: SimState = {
      ...start,
      worldRegime: 'w_whale',
      regimeLockedQuarter: 5,
      quarterIndex: 5,
    };
    expect(computeStepMonths(justLocked, null, () => 0.99)).toBe(1);

    const sampleChoiceEv: GameEvent = {
      id: 'v26_equiv_choice',
      title: '社区团购拼大米',
      text: '邻里拼团打折。',
      category: 'life',
      choices: [
        {
          label: '出钱囤一袋好米',
          subtext: '💰↓ 💤↑',
          outcomeText: '吃得踏实睡得香。',
          effects: { cashDelta: -3_000, sleepDelta: 5, aiDelta: 2 },
        },
        {
          label: '按原价随吃随买',
          subtext: '💤↑',
          outcomeText: '省心不囤货。',
          effects: { sleepDelta: 2 },
        },
      ],
    };

    for (const n of [1, 2, 3, 4] as const) {
      const seed = 26000 + n;
      // 路径 A：分离式 N × advancePassiveMonth + resolveEventOnly
      let cur = start;
      for (let i = 0; i < n; i++) {
        cur = advancePassiveMonth(cur, FIXED_MID_RNG, { runSeed: seed }).nextState;
      }
      const splitRes = resolveEventOnly(cur, sampleChoiceEv, 0, FIXED_MID_RNG, { runSeed: seed });

      // 路径 B：组合式 applyQuarterStep(..., { runSeed, monthsElapsed: n })
      const combinedRes = applyQuarterStep(start, sampleChoiceEv, 0, FIXED_MID_RNG, {
        runSeed: seed,
        monthsElapsed: n,
      });

      expect(splitRes.nextState.year).toBe(combinedRes.nextState.year);
      expect(splitRes.nextState.month).toBe(combinedRes.nextState.month);
      expect(splitRes.nextState.monthIndex).toBe(combinedRes.nextState.monthIndex);
      expect(splitRes.nextState.quarter).toBe(combinedRes.nextState.quarter);
      expect(splitRes.nextState.quarterIndex).toBe(combinedRes.nextState.quarterIndex);
      expect(splitRes.nextState.cash).toBe(combinedRes.nextState.cash);
      expect(splitRes.nextState.monthlyExpense).toBe(combinedRes.nextState.monthlyExpense);
      expect(splitRes.nextState.baseLocationMonthly).toBe(combinedRes.nextState.baseLocationMonthly);
      expect(splitRes.nextState.sleepScore).toBe(combinedRes.nextState.sleepScore);
      expect(splitRes.nextState.aiProgress).toBe(combinedRes.nextState.aiProgress);
      expect(splitRes.nextState.visibility).toBe(combinedRes.nextState.visibility);
      expect(splitRes.nextState.worldRegime).toBe(combinedRes.nextState.worldRegime);
      expect(splitRes.nextState.worldIndices).toEqual(combinedRes.nextState.worldIndices);
      expect(splitRes.nextState.deflationStage).toBe(combinedRes.nextState.deflationStage);
      expect(splitRes.nextState.buffs).toEqual(combinedRes.nextState.buffs);
      expect(splitRes.nextState.consecutiveNegativeQuarters).toBe(
        combinedRes.nextState.consecutiveNegativeQuarters,
      );
      expect(splitRes.nextState.status).toBe(combinedRes.nextState.status);
      expect(splitRes.nextState.endingId).toBe(combinedRes.nextState.endingId);
      expect(splitRes.eventCashDelta).toBe(combinedRes.entry.eventCashDelta);
      expect(splitRes.eventSleepDelta).toBe(combinedRes.entry.eventSleepDelta);
      expect(splitRes.eventAiDelta).toBe(combinedRes.entry.eventAiDelta);
    }
  });
});

// ============================================================================
// 三、主动迁徙规则（canRelocate / applyActiveRelocation）
// ============================================================================

describe('主动迁徙 canRelocate 与 applyActiveRelocation', () => {
  it('校验 12 个月冷却、秘境解锁门控、冷链搬家费倍率、永久月耗 100% 保留与仅清 locationBound 标签', () => {
    const base: SimState = {
      ...createInitialState({ ...BASE_CONFIG, initialCash: 500_000, livingTier: 'tier1' }, 10),
      quarterIndex: 4,
      monthIndex: 8,
      year: 2027,
      month: 8,
      permExpenseDelta: -500,
      permExpenseMult: 0.85,
      buffs: [
        { id: 'loc_only', label: '一线通勤地铁卡', locationBound: 'tier1', expenseMult: 0.95 },
        { id: 'global_perm', label: '极简生活习惯', expenseMult: 0.9 },
        { id: 'arc_tag', label: '个人主线护体', arcId: 'p_demo', sleepPerQ: 1 },
      ],
    };

    expect(canRelocate(base, 'hermit_valley').ok).toBe(false);
    expect(canRelocate(base, 'orbital_sanctuary').ok).toBe(false);

    const carbonFee = getRelocationFee(base, 'county');
    const applianceFee = getRelocationFee({ ...base, bodyForm: 'appliance' }, 'county');
    expect(applianceFee).toBe(Math.round(carbonFee * 1.5));

    const res = applyActiveRelocation(base, 'county');
    expect(res.relocated).toBe(true);
    expect(res.fee).toBe(carbonFee);
    expect(res.nextState.livingTier).toBe('county');
    expect(res.nextState.cash).toBe(base.cash - carbonFee);
    expect(res.nextState.permExpenseDelta).toBe(-500);
    expect(res.nextState.permExpenseMult).toBe(0.85);
    expect(res.nextState.locationHistory).toEqual(['tier1', 'county']);
    expect(res.nextState.lastRelocatedMonth).toBe(8);
    expect(res.nextState.buffs.map((b) => b.id)).toEqual(['global_perm', 'arc_tag']);

    const coolNow = canRelocate(res.nextState, 'hometown');
    expect(coolNow.ok).toBe(false);
    expect(coolNow.cooldownMonthsLeft).toBe(RELOCATION_COOLDOWN_MONTHS);
    expect(coolNow.cooldownLeft).toBe(RELOCATION_COOLDOWN_MONTHS);

    const after11M = canRelocate({ ...res.nextState, monthIndex: 19 }, 'hometown');
    expect(after11M.ok).toBe(false);
    expect(after11M.cooldownMonthsLeft).toBe(1);

    const after12MUnlocked: SimState = {
      ...res.nextState,
      monthIndex: 20,
      unlockedLocations: ['hermit_valley'],
    };
    expect(canRelocate(after12MUnlocked, 'hermit_valley').ok).toBe(true);
    const toHermit = applyActiveRelocation(after12MUnlocked, 'hermit_valley');
    expect(toHermit.relocated).toBe(true);
    expect(toHermit.nextState.livingTier).toBe('hermit_valley');
    expect(toHermit.nextState.permExpenseDelta).toBe(-500);
    expect(toHermit.nextState.permExpenseMult).toBe(0.85);
  });
});

// ============================================================================
// 四、特殊秘境被动（休眠方舟 / 断网隐谷）与非碳基肉身隔离
// ============================================================================

describe('休眠方舟 / 断网隐谷被动与非碳基形态隔离', () => {
  it('orbital_sanctuary：满 6 月定期消除过劳警告 -1；流动现金 < 6 月有效开销触发温柔退房至 county', () => {
    const arkStart: SimState = {
      ...createInitialState(
        { ...BASE_CONFIG, initialCash: 400_000, livingTier: 'orbital_sanctuary', monthlyExpense: 6_200 },
        20,
      ),
      monthIndex: 5,
      overworkCount: 2,
    };

    const healRes = applyMonthStep(arkStart, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, {
      monthsElapsed: 1,
    });
    expect(healRes.nextState.overworkCount).toBe(1);
    expect(healRes.outcomeText).toContain('过劳警告 -1');

    const poorArk: SimState = { ...arkStart, cash: 40_000 };
    const evictRes = applyMonthStep(poorArk, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, {
      monthsElapsed: 1,
    });
    expect(evictRes.nextState.livingTier).toBe('county');
    expect(evictRes.nextState.locationHistory[evictRes.nextState.locationHistory.length - 1]).toBe('county');
    expect(evictRes.outcomeText).toContain('退房');
  });

  it('hermit_valley：完全免疫 FOMO 扣睡与 fomoDelta，且调度器屏蔽非主线 fomo 事件', () => {
    const hermitState = createInitialState(
      { ...BASE_CONFIG, livingTier: 'hermit_valley', monthlyExpense: 1_400 },
      21,
    );
    const fomoAttack: GameEvent = {
      id: 'mock_fomo_attack',
      title: '深夜暴富焦虑帖',
      text: '刷屏贩卖焦虑。',
      category: 'fomo',
      bucket: 'universal',
      autoEffects: { sleepDelta: -18, fomoDelta: 2 },
    };

    const afterFomo = applyQuarterStep(hermitState, fomoAttack, undefined, FIXED_MID_RNG).nextState;
    expect(afterFomo.fomoCount).toBe(0);
    expect(afterFomo.sleepScore).toBeGreaterThanOrEqual(hermitState.sleepScore);

    const picked = pickNextEvent(hermitState, [fomoAttack, NEUTRAL_EVENT], FIXED_MID_RNG);
    expect(picked?.id).toBe('mock_neutral');
  });

  it('非碳基存在形态（appliance / vat / glitch_ghost）硬屏蔽 requiresCarbon 肉身卡', () => {
    const carbonOnlyCard: GameEvent = {
      id: 'toothache_carbon',
      title: '深夜智齿发炎',
      text: '疼到怀疑人生。',
      category: 'life',
      bucket: 'universal',
      requiresCarbon: true,
      autoEffects: { sleepDelta: -8 },
    };

    for (const form of ['appliance', 'vat', 'glitch_ghost'] as BodyFormId[]) {
      const state: SimState = {
        ...createInitialState(BASE_CONFIG, 22),
        quarterIndex: 3,
        bodyForm: form,
      };
      const picked = pickNextEvent(state, [carbonOnlyCard, NEUTRAL_EVENT], () => 0.01);
      expect(picked?.id).toBe('mock_neutral');
    }

    const carbonState: SimState = {
      ...createInitialState(BASE_CONFIG, 22),
      quarterIndex: 3,
      bodyForm: 'carbon',
    };
    const pickedCarbon = pickNextEvent(carbonState, [carbonOnlyCard], () => 0.5);
    expect(pickedCarbon?.id).toBe('toothache_carbon');
  });

  it('断网隐谷（hermit_valley）与太空休眠舱（orbital_sanctuary）硬屏蔽 requiresUrban 都市环境卡，城居地点正常触发', () => {
    const urbanOnlyCard: GameEvent = {
      id: 'urban_elevator_jam',
      title: '小区电梯突然跳闸',
      text: '被物业机器人劝说爬楼梯锻炼。',
      category: 'life',
      bucket: 'universal',
      requiresUrban: true,
      autoEffects: { sleepDelta: -4 },
    };

    for (const remoteTier of ['hermit_valley', 'orbital_sanctuary'] as LivingTierId[]) {
      const state: SimState = {
        ...createInitialState({ ...BASE_CONFIG, livingTier: remoteTier }, 23),
        quarterIndex: 4,
      };
      for (const roll of [0.01, 0.35, 0.5, 0.99]) {
        const picked = pickNextEvent(state, [urbanOnlyCard, NEUTRAL_EVENT], () => roll);
        expect(picked?.id).toBe('mock_neutral');
      }
    }

    for (const urbanTier of ['hometown', 'county', 'tier1', 'cyber_hub'] as LivingTierId[]) {
      const state: SimState = {
        ...createInitialState({ ...BASE_CONFIG, livingTier: urbanTier }, 23),
        quarterIndex: 4,
      };
      const picked = pickNextEvent(state, [urbanOnlyCard], () => 0.5);
      expect(picked?.id).toBe('urban_elevator_jam');
    }
  });
});

// ============================================================================
// 五、四资金姿态再平衡校验
// ============================================================================

describe('四资金姿态对称再平衡校验', () => {
  it('yolo_a 赌局 +8% 胜率偏移在「翻车分支」与「暴击分支」双方向均精准生效', () => {
    const depState = createInitialState({ ...BASE_CONFIG, investStyle: 'deposit' }, 30);
    const yoloState = createInitialState({ ...BASE_CONFIG, investStyle: 'yolo_a' }, 30);

    const badRiskEvent: GameEvent = {
      id: 'gamble_bad_risk',
      title: '高波套利',
      text: '成则大赚，败则爆亏。',
      category: 'finance',
      choices: [
        {
          label: '冲一把',
          subtext: '🎲 博一把 · 有风险',
          outcomeText: '成功套利',
          effects: { cashDelta: 30_000, sleepDelta: 2 },
          riskOutcome: {
            chance: 0.4,
            outcomeText: '翻车大亏',
            effects: { cashDelta: -30_000, sleepDelta: -8 },
          },
        },
        { label: '观望', subtext: '💤↑', outcomeText: '观望', effects: { sleepDelta: 1 } },
      ],
    };

    expect(applyQuarterStep(depState, badRiskEvent, 0, () => 0.35).riskTriggered).toBe(true);
    expect(applyQuarterStep(yoloState, badRiskEvent, 0, () => 0.35).riskTriggered).toBe(false);

    const luckyRiskEvent: GameEvent = {
      id: 'gamble_lucky_risk',
      title: '盲盒抽签',
      text: '40% 中大奖。',
      category: 'finance',
      choices: [
        {
          label: '抽一发',
          subtext: '🎲 博一把 · 有风险',
          outcomeText: '谢谢惠顾',
          effects: { cashDelta: -2_000 },
          riskOutcome: {
            chance: 0.4,
            outcomeText: '喜提大奖',
            effects: { cashDelta: 50_000, sleepDelta: 5 },
          },
        },
        { label: '不抽', subtext: '💤↑', outcomeText: '省下门票', effects: { sleepDelta: 1 } },
      ],
    };

    expect(applyQuarterStep(depState, luckyRiskEvent, 0, () => 0.44).riskTriggered).toBe(false);
    expect(applyQuarterStep(yoloState, luckyRiskEvent, 0, () => 0.44).riskTriggered).toBe(true);
  });

  it('ai_faith 对称 Beta：AI 大涨吃超额收益，AI 寒冬倒退吃估值杀回撤', () => {
    const faithBase: SimState = {
      ...createInitialState({ ...BASE_CONFIG, initialCash: 500_000, investStyle: 'ai_faith' }, 31),
      aiProgress: 40,
    };
    const boomEv: GameEvent = {
      id: 'ai_boom',
      title: '模型大跃迁',
      text: 'AI 暴涨。',
      category: 'ai_meme',
      autoEffects: { aiDelta: 10 },
    };
    const bustEv: GameEvent = {
      id: 'ai_bust',
      title: '泡沫估值回调',
      text: 'AI 倒退。',
      category: 'ai_meme',
      autoEffects: { aiDelta: -8 },
    };

    const afterNeutral = applyQuarterStep(faithBase, NEUTRAL_EVENT, undefined, FIXED_MID_RNG).nextState;
    const afterBoom = applyQuarterStep(faithBase, boomEv, undefined, FIXED_MID_RNG).nextState;
    const afterBust = applyQuarterStep(faithBase, bustEv, undefined, FIXED_MID_RNG).nextState;

    expect(afterBoom.cash).toBeGreaterThan(afterNeutral.cash + 50_000);
    expect(afterBust.cash).toBeLessThan(afterNeutral.cash - 40_000);
  });

  it('dividend 负向金融损失 ×0.7 缓冲；deposit FOMO 扣睡 ×0.5 护盾', () => {
    const depState = createInitialState({ ...BASE_CONFIG, initialCash: 400_000, investStyle: 'deposit' }, 32);
    const divState = createInitialState({ ...BASE_CONFIG, initialCash: 400_000, investStyle: 'dividend' }, 32);
    const faithState = createInitialState({ ...BASE_CONFIG, initialCash: 400_000, investStyle: 'ai_faith' }, 32);

    const finCrash: GameEvent = {
      id: 'fin_shock',
      title: '黑天鹅回撤',
      text: '金融负向事件。',
      category: 'finance',
      autoEffects: { cashDelta: -50_000 },
    };

    const divNeutral = applyQuarterStep(divState, NEUTRAL_EVENT, undefined, FIXED_MID_RNG).nextState;
    const divCrash = applyQuarterStep(divState, finCrash, undefined, FIXED_MID_RNG).nextState;
    expect(divNeutral.cash - divCrash.cash).toBe(35_000);

    const fomoHit: GameEvent = {
      id: 'fomo_hit',
      title: '焦虑热搜',
      text: '睡不着。',
      category: 'fomo',
      autoEffects: { sleepDelta: -16 },
    };
    const depFomo = applyQuarterStep(depState, fomoHit, undefined, FIXED_MID_RNG).nextState;
    const faithFomo = applyQuarterStep(faithState, fomoHit, undefined, FIXED_MID_RNG).nextState;
    expect(depFomo.sleepScore - faithFomo.sleepScore).toBeGreaterThanOrEqual(8);
  });
});

// ============================================================================
// 六、1+2+1 极化临界点、方案 3 动态流速与 V2.1 跑局缺陷回归
// ============================================================================

describe('1+2+1 世界极化临界点、方案 3 流速与 V2.1 跑局缺陷回归', () => {
  it('resolvePhasePlaneRegime 按等角扇区 100% 精准覆盖全部 7 个显性霸权', () => {
    const resolved = new Set<LockedWorldRegimeId>();
    const total = PHASE_PLANE_REGIMES.length;
    expect(total).toBe(7);

    for (let i = 0; i < total; i++) {
      const angle = (i * 2 * Math.PI) / total;
      const m = Math.cos(angle) * 80;
      const r = Math.sin(angle) * 80;
      const regime = resolvePhasePlaneRegime(m, r);
      expect(regime).toBe(PHASE_PLANE_REGIMES[i]);
      resolved.add(regime);
    }
    expect(resolved.size).toBe(7);
  });

  it('临界点引爆（常规极化 + 隐藏 anomaly >= 75 → w_cosmic + Q11 兜底零温水局）并预约 Act 1', () => {
    expect(getWorldRegimeThreshold(5)).toBe(84);
    expect(getWorldRegimeThreshold(13)).toBe(52);

    const preWhale: SimState = {
      ...createInitialState(BASE_CONFIG, 40),
      quarterIndex: 4,
      worldIndices: { marketAxis: -82, realityAxis: -28, anomaly: 0, macroBiasAngle: Math.PI },
    };
    const pushOpenSource: GameEvent = {
      id: 'push_open',
      title: '开源核弹',
      text: '开源狂飙。',
      category: 'ai_meme',
      autoEffects: { marketDelta: -15 },
    };
    const whaleStep = applyQuarterStep(preWhale, pushOpenSource, undefined, FIXED_MID_RNG);
    expect(whaleStep.nextState.worldRegime).toBe('w_whale');
    expect(whaleStep.nextState.regimeLockedQuarter).toBe(5);
    expect(whaleStep.entry.regimeShiftTo).toBe('w_whale');
    const whaleAct1 = getWorldRegimeAct1('w_whale', whaleStep.nextState);
    expect(whaleAct1).toBeDefined();
    expect(whaleStep.nextState.pendingSteps.some((s) => s.eventId === whaleAct1!.id)).toBe(true);

    const preCosmic: SimState = {
      ...createInitialState(BASE_CONFIG, 41),
      quarterIndex: 5,
      worldIndices: { marketAxis: 40, realityAxis: -40, anomaly: 72, macroBiasAngle: 0.5 },
    };
    const anomalySpike: GameEvent = {
      id: 'anomaly_spike',
      title: '低熵共振信号',
      text: '宇宙监听上线。',
      category: 'ai_meme',
      autoEffects: { anomalyDelta: 8 },
    };
    const cosmicStep = applyQuarterStep(preCosmic, anomalySpike, undefined, FIXED_MID_RNG);
    expect(cosmicStep.nextState.worldRegime).toBe('w_cosmic');
    expect(cosmicStep.entry.regimeShiftTo).toBe('w_cosmic');
    const cosmicAct1 = getWorldRegimeAct1('w_cosmic', cosmicStep.nextState);
    expect(cosmicAct1).toBeDefined();
    expect(cosmicStep.nextState.pendingSteps.some((s) => s.eventId === cosmicAct1!.id)).toBe(true);

    // 0% 温水局保证
    let flipFlopState = createInitialState({ ...BASE_CONFIG, initialCash: 1_000_000 }, 42);
    for (let q = 0; q < 11; q++) {
      const counterEv: GameEvent = {
        id: `counter_${q}`,
        title: `摇摆${q}`,
        text: '中庸观望。',
        category: 'life',
        autoEffects: {
          marketDelta: flipFlopState.worldIndices.marketAxis > 0 ? -4 : 4,
          realityDelta: flipFlopState.worldIndices.realityAxis > 0 ? -4 : 4,
        },
      };
      flipFlopState = applyQuarterStep(flipFlopState, counterEv, undefined, FIXED_MID_RNG).nextState;
    }
    expect(flipFlopState.worldRegime).not.toBe('model_wars');
  });

  it('方案 3 动态时代流速：w_whale / w_star 显著快于标准格局', () => {
    const runQuartersToAi = (regime: LockedWorldRegimeId, quarters: number): number => {
      let state: SimState = {
        ...createInitialState({ ...BASE_CONFIG, initialCash: 5_000_000 }, 50),
        worldRegime: regime,
        aiProgress: 12,
      };
      for (let i = 0; i < quarters; i++) {
        state = applyQuarterStep(state, NEUTRAL_EVENT, undefined, FIXED_MID_RNG).nextState;
      }
      return state.aiProgress;
    };

    const whaleAi = runQuartersToAi('w_whale', 20);
    const starAi = runQuartersToAi('w_star', 20);
    const stdAi = runQuartersToAi('w_drama', 20);

    expect(whaleAi).toBeGreaterThan(stdAi + 6);
    expect(starAi).toBeGreaterThan(stdAi + 4);
  });

  it('V2.1 P0 回归：连续互动卡后个人主线仍顺畅触发（不再被 quartersSinceChoice >= 1 阻塞）', () => {
    const prevChoiceCard: GameEvent = {
      id: 'prev_choice',
      title: '普通抉择卡',
      text: '上一季刚选完互动卡。',
      category: 'life',
      bucket: 'universal',
      choices: [
        { label: '选A', subtext: '💤↑', outcomeText: 'A', effects: { sleepDelta: 1 } },
        { label: '选B', subtext: '💰↑', outcomeText: 'B', effects: { cashDelta: 500 } },
      ],
    };
    const personalArc = defineArc({
      id: 'p_morph_test',
      name: '非碳基蜕变测试线',
      track: 'personal',
      bucket: 'personal_core',
      entry: 'act1',
      nodes: {
        act1: {
          stage: 1,
          title: '上传电饭煲体验',
          text: '一键脱离血肉。',
          category: 'ai_meme',
          choices: [
            {
              label: '立刻上传',
              subtext: '🦾 形态异变',
              outcomeText: '成功变身电饭煲',
              effects: { bodyFormChange: 'appliance' },
              endArc: 'completed',
            },
            { label: '谢绝', subtext: '💤↑', outcomeText: '保留肉身', effects: { sleepDelta: 1 }, endArc: 'aborted' },
          ],
        },
      },
    });

    // 连续打了 4 季互动卡（quartersSinceChoice === 0，且上季并非主线节点）
    let st = createInitialState(BASE_CONFIG, 51);
    for (let i = 0; i < 4; i++) {
      st = applyQuarterStep(st, prevChoiceCard, 0, FIXED_MID_RNG).nextState;
    }
    const picked = pickNextEvent(st, [prevChoiceCard, ...personalArc.events], () => 0.01);
    expect(picked?.id).toBe('p_morph_test:act1');

    // 选择上传后立刻进入非碳基形态
    const afterMorph = applyQuarterStep(st, picked!, 0, FIXED_MID_RNG).nextState;
    expect(afterMorph.bodyForm).toBe('appliance');
  });

  it('V2.1 P0 回归：世俗霸权锁定后停止偷涨 anomaly、单局异常卡封顶 <= 3、omen_polar_* 锁后不出', () => {
    // 1) 锁定非 w_cosmic 霸权后，高睡低曝零 FOMO 不再自动偷涨 anomaly
    const lockedSecular: SimState = {
      ...createInitialState(BASE_CONFIG, 52),
      quarterIndex: 8,
      worldRegime: 'w_whale',
      sleepScore: 90,
      fomoCount: 0,
      visibility: 10,
      worldIndices: { marketAxis: -80, realityAxis: 10, anomaly: 20, macroBiasAngle: Math.PI },
    };
    const afterSecularStep = applyQuarterStep(lockedSecular, NEUTRAL_EVENT, undefined, FIXED_MID_RNG).nextState;
    expect(afterSecularStep.worldIndices.anomaly).toBe(20);

    // 而在 model_wars 或 w_cosmic 期间，低调零焦虑零过劳仍按月正常微涨 anomaly（单月 +1.0）
    const inModelWars: SimState = { ...lockedSecular, worldRegime: 'model_wars', quarterIndex: 2 };
    expect(
      applyMonthStep(inModelWars, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, { monthsElapsed: 1 })
        .nextState.worldIndices.anomaly,
    ).toBe(21);
    const inCosmic: SimState = { ...lockedSecular, worldRegime: 'w_cosmic' };
    expect(
      applyMonthStep(inCosmic, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, { monthsElapsed: 1 })
        .nextState.worldIndices.anomaly,
    ).toBe(21);

    // 2) 世俗霸权下已出满 3 张异常卡后，第 4 张 anomaly 绝不再被抽中；omen_polar_* 锁后绝不出现
    const anom4: GameEvent = {
      id: 'sup_extra_4',
      title: '第四张异常卡',
      text: '异象。',
      category: 'ai_meme',
      bucket: 'anomaly',
      when: (s) => s.worldIndices.anomaly >= 12,
      autoEffects: { anomalyDelta: 5 },
    };
    const omenPolar: GameEvent = {
      id: 'omen_polar_late_leak',
      title: '序幕极化前兆',
      text: '只该在序幕出现。',
      category: 'ai_meme',
      bucket: 'omen',
      autoEffects: { marketDelta: 10 },
    };
    const cappedState: SimState = {
      ...lockedSecular,
      usedEventIds: ['sup_a1', 'sup_a2', 'sup_a3'],
    };
    const picked = pickNextEvent(cappedState, [anom4, omenPolar, NEUTRAL_EVENT], () => 0.01);
    expect(picked?.id).toBe('mock_neutral');
  });

  it('V2.1 P1 回归：w_cosmic 绝不在同一局拉起第二条世界主线', () => {
    const alienAct1 = getWorldRegimeAct1('w_cosmic', {
      ...createInitialState(BASE_CONFIG, 53),
      worldRegime: 'w_cosmic',
      sleepScore: 92,
      highSleepStreak: 5,
      fomoCount: 0,
      worldIndices: { marketAxis: 0, realityAxis: 0, anomaly: 85, macroBiasAngle: 0 },
    })!;
    const buddhaAct1 = getWorldRegimeAct1('w_cosmic', {
      ...createInitialState(BASE_CONFIG, 53),
      worldRegime: 'w_cosmic',
      sleepScore: 55,
      fomoCount: 2,
      aiProgress: 60,
      worldIndices: { marketAxis: 20, realityAxis: 35, anomaly: 85, macroBiasAngle: 0 },
    })!;

    // 已有 1 条 track='world' 的宇宙主线（即便 key 不是字面量 'w_cosmic'），阶段 2 绝不得再拉起另一条世界首幕
    const hasOneWorldArc: SimState = {
      ...createInitialState(BASE_CONFIG, 53),
      quarterIndex: 9,
      worldRegime: 'w_cosmic',
      sleepScore: 55,
      fomoCount: 2,
      aiProgress: 60,
      worldIndices: { marketAxis: 20, realityAxis: 35, anomaly: 85, macroBiasAngle: 0 },
      arcs: {
        [alienAct1.arcMeta?.arcId ?? 'w_cosmic_alien']: {
          track: 'world',
          name: '外星低熵托管',
          stage: 1,
          totalStages: 4,
          status: 'active',
          enteredQuarter: 7,
        },
      },
      usedEventIds: [alienAct1.id],
    };
    const picked = pickNextEvent(hasOneWorldArc, [alienAct1, buddhaAct1, NEUTRAL_EVENT], () => 0.01);
    expect(picked?.id).toBe('mock_neutral');
  });

  it('V2.1 P1 回归：entry.stepBreakdown 精确拆账、通缩补句号分隔、resolveTriggerReason 屏蔽非因果与机械模板', () => {
    const base: SimState = {
      ...createInitialState({ ...BASE_CONFIG, initialCash: 400_000, monthlyExpense: 4_000 }, 54),
      aiProgress: 23,
    };
    const noPunctEv: GameEvent = {
      id: 'no_punct_deflation',
      title: '囤日用品',
      text: '顺手省下一提卫生纸',
      category: 'deflation',
      autoEffects: { cashDelta: 1_500, aiDelta: 4 },
    };

    const step = applyQuarterStep(base, noPunctEv, undefined, FIXED_MID_RNG);
    expect(step.nextState.deflationStage).toBe(1);
    // 绝不出现「卫生纸 AI 跨过 25%」断句黏连，必须有中文句号分隔
    expect(step.entry.summary).toContain('卫生纸。AI 跨过 25%');

    // stepBreakdown 三项收支之和与实际现金变动精准吻合
    expect(step.entry.stepBreakdown).toBeDefined();
    const bd = step.entry.stepBreakdown!;
    expect(bd.livingCash).toBeLessThan(0);
    expect(bd.eventCash).toBeGreaterThan(0);
    expect(Math.abs(base.cash + bd.eventCash + bd.investCash + bd.livingCash - step.nextState.cash)).toBeLessThanOrEqual(2);

    // resolveTriggerReason：非 causal 与通用机械模板一律返回 undefined；真跨季因果回调正常返回
    expect(
      resolveTriggerReason(
        { id: 'ctx', title: 't', text: 't', category: 'life', triggerTier: 'contextual', triggerReason: '当前处于「县城」栖息地' },
        base,
      ),
    ).toBeUndefined();
    expect(
      resolveTriggerReason(
        { id: 'tmpl', title: 't', text: 't', category: 'life', triggerTier: 'causal', triggerReason: '满足特定资产、流派或时代进度前提' },
        base,
      ),
    ).toBeUndefined();
    expect(
      resolveTriggerReason(
        { id: 'real_causal', title: 't', text: 't', category: 'life', triggerTier: 'causal', triggerReason: '因你此前立下了稳睡契约' },
        base,
      ),
    ).toBe('因你此前立下了稳睡契约');
  });

  it('Wave 1 调度与平衡回归：personal_side 专属桶救活个人支线卡、cross_echo 桶内高倍率提权且纯碳基压低 form_cross、w_drama 不再 22 睡误杀', () => {
    // 1) 活跃个人线期间，无 arcMeta 的 personal_core 支线卡（p_*_act2b）进入 personal_side 专属桶（36 配额），不被 30 张通用卡稀释
    const sideCard: GameEvent = {
      id: 'p_demo_act2b',
      title: '个人线支线彩蛋',
      text: '活跃个人线专属支线回响。',
      category: 'ai_meme',
      bucket: 'personal_core',
      once: true,
      when: (s) => s.arcs.p_demo?.status === 'active' && (s.arcs.p_demo?.stage ?? 0) <= 3,
      choices: [
        { label: '接下彩蛋', subtext: '💰↑', outcomeText: '支线生效', effects: { cashDelta: 3_000 } },
        { label: '安稳睡觉', subtext: '💤↑', outcomeText: '安稳回睡', effects: { sleepDelta: 4 } },
      ],
    };
    const universalFiller: GameEvent[] = Array.from({ length: 30 }, (_, idx) => ({
      id: `uni_filler_${idx}`,
      title: `日常卡${idx}`,
      text: '普通日常。',
      category: 'life',
      bucket: 'universal',
      choices: [
        { label: '选A', subtext: '💤↑', outcomeText: 'A', effects: { sleepDelta: 1 } },
        { label: '选B', subtext: '💰↑', outcomeText: 'B', effects: { cashDelta: 100 } },
      ],
    }));
    const activePersonalState: SimState = {
      ...createInitialState(BASE_CONFIG, 55),
      quarterIndex: 8,
      worldRegime: 'w_whale',
      arcs: {
        w_whale: {
          track: 'world',
          name: '免费大战',
          stage: 1,
          totalStages: 5,
          status: 'active',
          enteredQuarter: 6,
        },
        p_demo: {
          track: 'personal',
          name: '个人测试线',
          stage: 2,
          totalStages: 4,
          status: 'active',
          enteredQuarter: 5,
        },
      },
      usedEventIds: ['w_whale_act1', 'way_early_1'],
    };

    let sideHits = 0;
    const trials = 200;
    for (let i = 0; i < trials; i++) {
      const picked = pickNextEvent(
        activePersonalState,
        [sideCard, ...universalFiller],
        createSeededRng(10_000 + i),
      );
      if (picked?.id === 'p_demo_act2b') sideHits += 1;
    }
    // personal_side(36) vs universal(22) 理论命中约 62%，显著压过原通用池稀释（~3%）
    expect(sideHits).toBeGreaterThanOrEqual(80);

    // 2) 锁霸权后未见 cross_echo 享有 ×8 桶内提权压过 form_echo；跨轨用完后纯碳基 form_cross 配额降至 5% 防刷屏
    const crossCard: GameEvent = {
      id: 'cross_demo_rare',
      title: '罕见跨轨共振',
      text: '双轨组合触发。',
      category: 'ai_meme',
      bucket: 'cross_echo',
      once: true,
      autoEffects: { sleepDelta: 5 },
    };
    const formCards: GameEvent[] = Array.from({ length: 4 }, (_, idx) => ({
      id: `form_carbon_mock_${idx}`,
      title: `碳基日常${idx}`,
      text: '碳基形态卡。',
      category: 'life',
      bucket: 'form_echo',
      bodyFormTag: 'carbon',
      autoEffects: { sleepDelta: 1 },
    }));
    let crossHits = 0;
    let formHitsWithCross = 0;
    for (let i = 0; i < 300; i++) {
      const picked = pickNextEvent(
        activePersonalState,
        [crossCard, ...formCards, ...universalFiller.slice(0, 10)],
        createSeededRng(20_000 + i),
      );
      if (picked?.id === 'cross_demo_rare') crossHits += 1;
      else if (picked?.bucket === 'form_echo') formHitsWithCross += 1;
    }
    expect(crossHits).toBeGreaterThan(formHitsWithCross);

    const noCrossState: SimState = {
      ...activePersonalState,
      usedEventIds: [...activePersonalState.usedEventIds, 'cross_demo_rare'],
    };
    let formHitsAfterCross = 0;
    for (let i = 0; i < 300; i++) {
      const picked = pickNextEvent(
        noCrossState,
        [crossCard, ...formCards, ...universalFiller.slice(0, 10)],
        createSeededRng(30_000 + i),
      );
      if (picked?.bucket === 'form_echo') formHitsAfterCross += 1;
    }
    // 无未见跨轨时纯碳基 form_cross(5) vs universal(22) 理论仅 ~18.5%（300 次约 55 次，远低于原 22/44 = 150 次）
    expect(formHitsAfterCross).toBeLessThan(95);

    // 3) algo_hijack 防误杀：w_drama 有钱人 20 睡且 0 焦虑在普通 ai_meme 卡下不再被瞬杀；14 睡 + 2 焦虑仍正常触发
    const richDrama20Sleep: SimState = {
      ...createInitialState({ ...BASE_CONFIG, initialCash: 600_000 }, 56),
      quarterIndex: 12,
      worldRegime: 'w_drama',
      visibility: 90,
      sleepScore: 20,
      fomoCount: 0,
    };
    const mildMemeEv: GameEvent = {
      id: 'mild_drama_meme',
      title: '片场路过',
      text: '随手围观。',
      category: 'ai_meme',
      autoEffects: { cashDelta: 500 },
    };
    const safeRes = applyMonthStep(richDrama20Sleep, mildMemeEv, undefined, FIXED_MID_RNG, {
      monthsElapsed: 1,
    });
    expect(safeRes.nextState.status).toBe('running');
    expect(safeRes.nextState.endingId).toBeUndefined();

    const hijackState: SimState = {
      ...richDrama20Sleep,
      sleepScore: 14,
      fomoCount: 2,
    };
    const hijackRes = applyMonthStep(hijackState, mildMemeEv, undefined, FIXED_MID_RNG, {
      monthsElapsed: 1,
    });
    expect(hijackRes.nextState.status).toBe('ended');
    expect(hijackRes.nextState.endingId).toBe('algo_hijack');
  });

  it('V3.0 张弛节拍器回归：连选 2 次互动卡后窗外新闻卡显著提权，连看 2 张新闻卡后互动抉择卡强力叫醒', () => {
    const pastChoice1: GameEvent = {
      id: 'past_choice_1',
      title: '历史抉择1',
      text: '已选。',
      category: 'finance',
      bucket: 'universal',
      choices: [
        { label: '选A', subtext: '💤↑', outcomeText: 'A', effects: { sleepDelta: 1 } },
        { label: '选B', subtext: '💰↑', outcomeText: 'B', effects: { cashDelta: 100 } },
      ],
    };
    const pastChoice2: GameEvent = { ...pastChoice1, id: 'past_choice_2', title: '历史抉择2' };
    const pastAuto1: GameEvent = {
      id: 'past_auto_1',
      title: '历史新闻1',
      text: '窗外见闻。',
      category: 'finance',
      bucket: 'universal',
      autoEffects: { sleepDelta: 1 },
    };
    const pastAuto2: GameEvent = { ...pastAuto1, id: 'past_auto_2', title: '历史新闻2' };

    // 候选池：5 张等权互动卡 + 5 张等权自动新闻卡（同属 universal/life，彻底隔离桶与分类干扰）
    const choiceCards: GameEvent[] = Array.from({ length: 5 }, (_, idx) => ({
      id: `pace_choice_${idx}`,
      title: `抉择卡${idx}`,
      text: '二选一。',
      category: 'life',
      bucket: 'universal',
      choices: [
        { label: '稳睡', subtext: '💤↑', outcomeText: '稳睡', effects: { sleepDelta: 2 } },
        { label: '进账', subtext: '💰↑', outcomeText: '进账', effects: { cashDelta: 500 } },
      ],
    }));
    const autoCards: GameEvent[] = Array.from({ length: 5 }, (_, idx) => ({
      id: `pace_auto_${idx}`,
      title: `窗外新闻${idx}`,
      text: '荒诞新闻。',
      category: 'life',
      bucket: 'universal',
      autoEffects: { sleepDelta: 2 },
    }));
    const fullDeck = [pastChoice1, pastChoice2, pastAuto1, pastAuto2, ...choiceCards, ...autoCards];

    const makeHistoryEntry = (ev: GameEvent, qIdx: number) => ({
      quarterIndex: qIdx,
      year: 2027,
      month: (qIdx as 1 | 2 | 3),
      monthIndex: qIdx * 2,
      quarter: 1 as const,
      monthsElapsed: 2,
      quietMonthsSkipped: 1,
      eventId: ev.id,
      category: ev.category,
      title: ev.title ?? ev.text.slice(0, 18),
      summary: ev.text,
      cashAfter: 400_000,
      sleepAfter: 80,
      aiAfter: 30,
      wakeYearBefore: 2033,
      wakeYearAfter: 2033,
    });

    const baseLocked: SimState = {
      ...createInitialState(BASE_CONFIG, 3001),
      quarterIndex: 8,
      worldRegime: 'w_whale',
      arcs: {
        w_whale: {
          track: 'world',
          name: '免费大战',
          stage: 1,
          totalStages: 5,
          status: 'active',
          enteredQuarter: 6,
        },
      },
      usedEventIds: ['w_whale_act1', 'way_early_1', pastChoice1.id, pastChoice2.id, pastAuto1.id, pastAuto2.id],
    };

    const trials = 400;

    // 场景 A：刚连选 2 次互动卡（consecutiveChoices === 2）→ 自动新闻卡应主导（理论 ~80.4%）
    const afterTwoChoices: SimState = {
      ...baseLocked,
      history: [makeHistoryEntry(pastChoice1, 1), makeHistoryEntry(pastChoice2, 2)],
    };
    let autoAfterTwoChoices = 0;
    for (let i = 0; i < trials; i++) {
      const picked = pickNextEvent(afterTwoChoices, fullDeck, createSeededRng(40_000 + i));
      if (picked && !picked.choices) autoAfterTwoChoices += 1;
    }
    expect(autoAfterTwoChoices).toBeGreaterThanOrEqual(270);

    // 场景 B：刚连看 2 张自动新闻卡（quartersSinceChoice === 2）→ 互动抉择卡应强力叫醒（理论 ~88.9%）
    const afterTwoAutos: SimState = {
      ...baseLocked,
      history: [makeHistoryEntry(pastAuto1, 1), makeHistoryEntry(pastAuto2, 2)],
    };
    let choiceAfterTwoAutos = 0;
    for (let i = 0; i < trials; i++) {
      const picked = pickNextEvent(afterTwoAutos, fullDeck, createSeededRng(50_000 + i));
      if (picked?.choices) choiceAfterTwoAutos += 1;
    }
    expect(choiceAfterTwoAutos).toBeGreaterThanOrEqual(310);

    // 场景 C：刚看 1 张自动新闻卡（quartersSinceChoice === 1）→ 互动抉择卡温和抬头（介于场景 A 与 B 之间）
    const afterOneAuto: SimState = {
      ...baseLocked,
      history: [makeHistoryEntry(pastChoice1, 1), makeHistoryEntry(pastAuto1, 2)],
    };
    let choiceAfterOneAuto = 0;
    for (let i = 0; i < trials; i++) {
      const picked = pickNextEvent(afterOneAuto, fullDeck, createSeededRng(60_000 + i));
      if (picked?.choices) choiceAfterOneAuto += 1;
    }
    expect(choiceAfterOneAuto).toBeGreaterThan(trials - autoAfterTwoChoices);
    expect(choiceAfterOneAuto).toBeLessThan(choiceAfterTwoAutos);
  });

  it('V3.1 短局主线完赛保护与防连考软顺延：带 arcId 回调延迟封顶 <= 2，连选 2 次时按时到期节点顺延 1 卡、超期节点立即触发', () => {
    const base = createInitialState(BASE_CONFIG, 3101);
    const arcStarter: GameEvent = {
      id: 'mock_arc_step1',
      title: '主线一',
      text: '主线一。',
      category: 'life',
      bucket: 'world_core',
      choices: [
        {
          label: '推进',
          subtext: '',
          outcomeText: '推进。',
          effects: {
            sleepDelta: 1,
            scheduleNext: { eventId: 'mock_arc_step2', delayQuarters: 3, arcId: 'mock_arc' },
          },
        },
        {
          label: '留步',
          subtext: '',
          outcomeText: '留步。',
          effects: {
            sleepDelta: 1,
            scheduleNext: { eventId: 'mock_free_step2', delayQuarters: 4 },
          },
        },
      ],
    };

    // 带 arcId 的回调延迟 3 压缩至 2；无 arcId 的普通回调保留 4
    const resArc = resolveEventOnly(base, arcStarter, 0, FIXED_MID_RNG);
    expect(resArc.nextState.pendingSteps[0].triggerAt).toBe(resArc.nextState.quarterIndex + 2);
    const resFree = resolveEventOnly(base, arcStarter, 1, FIXED_MID_RNG);
    expect(resFree.nextState.pendingSteps[0].triggerAt).toBe(resFree.nextState.quarterIndex + 4);

    // 连选 2 次后：刚到期（triggerAt === nextQuarterIndex）的非首幕主线节点顺延 1 卡给窗外新闻；超期（triggerAt < nextQuarterIndex）立即触发
    const pastC1: GameEvent = {
      id: 'v31_past_c1',
      title: 'C1',
      text: 'C1',
      category: 'life',
      bucket: 'universal',
      choices: [
        { label: 'A', subtext: '', outcomeText: 'A', effects: { sleepDelta: 1 } },
        { label: 'B', subtext: '', outcomeText: 'B', effects: { sleepDelta: 1 } },
      ],
    };
    const pastC2: GameEvent = { ...pastC1, id: 'v31_past_c2', title: 'C2' };
    const autoBreath: GameEvent = {
      id: 'v31_auto_breath',
      title: '窗外见闻',
      text: '窗外见闻。',
      category: 'ai_meme',
      bucket: 'universal',
      autoEffects: { sleepDelta: 2 },
    };
    const dueArcNode: GameEvent = {
      ...pastC1,
      id: 'mock_arc_step2',
      title: '主线二',
      bucket: 'world_core',
      arcMeta: { arcId: 'mock_arc', arcName: '测试主线', track: 'world', stage: 2, totalStages: 5, isEntry: false },
    };
    const deck = [pastC1, pastC2, autoBreath, dueArcNode];

    const mkHist = (ev: GameEvent, q: number) => ({
      quarterIndex: q,
      year: 2028,
      month: 3 as const,
      monthIndex: q * 3,
      quarter: 1 as const,
      monthsElapsed: 3,
      quietMonthsSkipped: 2,
      eventId: ev.id,
      category: ev.category,
      title: ev.title ?? ev.text.slice(0, 18),
      summary: ev.text,
      cashAfter: 400_000,
      sleepAfter: 80,
      aiAfter: 30,
      wakeYearBefore: 2033,
      wakeYearAfter: 2033,
    });

    const onTimeState: SimState = {
      ...base,
      quarterIndex: 8,
      worldRegime: 'w_whale',
      arcs: {
        mock_arc: { track: 'world', name: '测试主线', stage: 1, totalStages: 5, status: 'active', enteredQuarter: 6 },
      },
      usedEventIds: ['w_whale_act1', 'way_early_lease', 'v31_past_c1', 'v31_past_c2'],
      history: [mkHist(pastC1, 7), mkHist(pastC2, 8)],
      pendingSteps: [{ eventId: 'mock_arc_step2', triggerAt: 9, arcId: 'mock_arc' }],
    };
    expect(pickNextEvent(onTimeState, deck, FIXED_MID_RNG)?.id).toBe('v31_auto_breath');

    const overdueState: SimState = {
      ...onTimeState,
      pendingSteps: [{ eventId: 'mock_arc_step2', triggerAt: 8, arcId: 'mock_arc' }],
    };
    expect(pickNextEvent(overdueState, deck, FIXED_MID_RNG)?.id).toBe('mock_arc_step2');
  });
});

// ============================================================================
// 七、确定性 PRNG（UTC+8 边界、Mulberry32 黄金向量与整局复现）
// ============================================================================

describe('rng.ts 确定性 PRNG、UTC+8 切日与同 seed 整局逐季复现', () => {
  it('getTodaySeedLabel 严格按 UTC+8（北京时间）零点切分日期', () => {
    expect(getTodaySeedLabel(new Date('2026-12-25T15:59:59Z'))).toBe('2026-12-25');
    expect(getTodaySeedLabel(new Date('2026-12-25T16:00:00Z'))).toBe('2026-12-26');
    expect(getTodaySeedLabel(new Date('2026-12-25T16:30:00Z'))).toBe('2026-12-26');
    expect(getTodaySeedLabel(new Date('2026-12-31T16:00:00Z'))).toBe('2027-01-01');
  });

  it('Mulberry32(0) 严格命中固定黄金向量，且子系统盐值流互不串扰', () => {
    const r0 = createSeededRng(0);
    expect([r0(), r0(), r0(), r0()]).toEqual([
      0.26642920868471265,
      0.0003297457005828619,
      0.2232720274478197,
      0.1462021479383111,
    ]);

    const seed = hashStringToSeed('big-sleep-daily:2026-12-26');
    expect(seed).toBe(hashStringToSeed('big-sleep-daily:2026-12-26'));
    expect(deriveStepRng(seed, 3, RNG_SALT.MARKET)()).toBe(
      deriveStepRng(seed, 3, RNG_SALT.MARKET)(),
    );
    expect(deriveStepRng(seed, 3, RNG_SALT.MARKET)()).not.toBe(
      deriveStepRng(seed, 3, RNG_SALT.RISK)(),
    );
  });

  it('相同 runSeed 跑满整局 650 卡池，逐季状态与最终战报 100% 字节级一致', () => {
    const runFullGame = (runSeed: number) => {
      let state = createInitialState(
        {
          initialCash: 600_000,
          livingTier: 'county',
          monthlyExpense: 3_800,
          investStyle: 'dividend',
          nickname: '确定性复现员',
          dailySeed: '2026-12-26',
        },
        runSeed,
      );

      let guard = 0;
      while (state.status === 'running' && guard < 125) {
        guard += 1;
        const pickRng = deriveStepRng(runSeed, state.quarterIndex, RNG_SALT.PICK_BAG);
        const ev = pickNextEvent(state, EVENTS, pickRng);
        if (!ev) break;
        const choiceIdx = ev.choices ? pickAutopilotChoice(state, ev) : undefined;
        state = applyQuarterStep(state, ev, choiceIdx, pickRng, runSeed).nextState;
      }

      return {
        state,
        summary: buildSimulationSummary(state, ENDINGS),
      };
    };

    const runA = runFullGame(20261226);
    const runB = runFullGame(20261226);

    expect(runA.state.status).toBe('ended');
    expect(runA.state.quarterIndex).toBeGreaterThan(5);
    expect(runA.state).toEqual(runB.state);
    expect(runA.summary).toEqual(runB.summary);
  });
});

// ============================================================================
// 八、defineArc、Buff 清洗、声明式 ENDING_RULES 全 12 终局与动态结语适配
// ============================================================================

describe('defineArc、ActiveBuff、ENDING_RULES 全 12 终局与动态结语适配', () => {
  it('defineArc 正确透传 stance / epilogueId / gateLabel / requiresCarbon 与退线清队清 Buff', () => {
    const demoArc = defineArc({
      id: 'v2_demo',
      name: 'V2 示范个人线',
      track: 'personal',
      bucket: 'personal_core',
      requiresCarbon: true,
      entry: 'act1',
      nodes: {
        act1: {
          stage: 1,
          title: '入口',
          text: '表态入线。',
          category: 'life',
          choices: [
            {
              label: '立誓稳睡',
              subtext: '💤↑',
              outcomeText: '已立誓',
              stance: 'steady_vow',
              effects: {
                addBuff: { id: 'demo_temp', label: '线内Buff', remainingQuarters: 3, expenseMult: 0.9 },
              },
              next: { node: 'act2', delay: 2, gateLabel: '等待 AI ≥ 30%' },
            },
            {
              label: '礼貌退线',
              subtext: '💤↑',
              outcomeText: '退线',
              endArc: 'aborted',
            },
          ],
        },
        act2: {
          stage: 2,
          title: '终章',
          text: '落定尾声印章。',
          category: 'deflation',
          autoEffects: { sleepDelta: 4 },
          endArc: 'completed',
          branch: 'vow_kept',
          epilogueId: 'ep_vow_kept',
        },
      },
    });

    expect(demoArc.entryEventId).toBe(formatArcEventId('v2_demo', 'act1'));
    expect(demoArc.events[0].requiresCarbon).toBe(true);
    expect(demoArc.events[0].choices![0].effects.scheduleNext?.gateLabel).toBe('等待 AI ≥ 30%');

    const start = createInitialState(BASE_CONFIG, 60);
    const afterAct1 = applyQuarterStep(start, demoArc.events[0], 0, FIXED_MID_RNG).nextState;
    expect(afterAct1.stances.v2_demo).toBe('steady_vow');
    expect(afterAct1.arcs.v2_demo?.stance).toBe('steady_vow');
    expect(afterAct1.buffs).toHaveLength(1);
    expect(afterAct1.pendingSteps[0].gateLabel).toBe('等待 AI ≥ 30%');

    const afterAct2 = applyQuarterStep(afterAct1, demoArc.events[1], undefined, FIXED_MID_RNG).nextState;
    expect(afterAct2.arcs.v2_demo?.status).toBe('completed');
    expect(afterAct2.arcs.v2_demo?.epilogueId).toBe('ep_vow_kept');

    const afterAbort = applyQuarterStep(afterAct1, demoArc.events[0], 1, FIXED_MID_RNG).nextState;
    expect(afterAbort.arcs.v2_demo?.status).toBe('aborted');
    expect(afterAbort.buffs).toHaveLength(0);
    expect(afterAbort.pendingSteps).toHaveLength(0);
  });

  it('ActiveBuff 因子夹逼、cleanseCurse 清洗与大睡简报准入/刹停保持健壮', () => {
    const buffs: ActiveBuff[] = [
      { id: 'c1', label: '焦虑诅咒', kind: 'curse', remainingQuarters: 2, expenseMult: 1.5, aiGainMult: 0.1 },
      { id: 'b1', label: '永久折扣', expenseMult: 0.2, aiGainMult: 5.0 },
    ];
    expect(getActiveBuffFactors(buffs, true).expenseMult).toBe(0.45);
    expect(getActiveBuffFactors(buffs, false).aiGainMult).toBe(2.0);

    const cleanseEv: GameEvent = {
      id: 'way_cleanse',
      title: '休眠大修驿站',
      text: '清洗一枚负面诅咒。',
      category: 'life',
      autoEffects: { cleanseCurse: true },
    };
    const withCurse: SimState = {
      ...createInitialState(BASE_CONFIG, 61),
      buffs: [
        { id: 'bad_curse', label: '债务阴影', kind: 'curse', expenseMult: 1.2 },
        { id: 'good_buff', label: '恒温舱', kind: 'buff', expenseMult: 0.9 },
      ],
    };
    const afterCleanse = applyQuarterStep(withCurse, cleanseEv, undefined, FIXED_MID_RNG).nextState;
    expect(afterCleanse.buffs.map((b) => b.id)).toEqual(['good_buff']);

    const calmEv: GameEvent = {
      id: 'calm_nap',
      title: '午后晒太阳',
      text: '平静一季。',
      category: 'life',
      bucket: 'universal',
      autoEffects: { sleepDelta: 2, aiDelta: 2 },
    };
    expect(isCalmAutoEventCandidate(calmEv)).toBe(true);
    expect(isCalmAutoEventCandidate({ ...calmEv, bucket: 'anomaly' })).toBe(false);
    const healthy = createInitialState({ ...BASE_CONFIG, initialCash: 400_000 }, 62);
    const step = applyQuarterStep(healthy, calmEv, undefined, FIXED_MID_RNG);
    expect(isCalmDigestStepOutcome(healthy, step.nextState, calmEv, step.entry)).toBe(true);
    expect(isFamiliarRoutineEvent('calm_nap', {})).toBe(false);
    expect(isFamiliarRoutineEvent('calm_nap', { calm_nap: 1 })).toBe(true);
    expect(resolveTriggerTier(calmEv)).toBe('ambient');
  });

  it('ENDING_RULES 全 12 终局优先级精确匹配，且 buildSimulationSummary 动态适配形态/霸权/宇宙分支结语', () => {
    expect(ENDING_RULES.map((r) => r.id)).toEqual([
      'liquidated_zero',
      'algo_hijack',
      'burnout_icu',
      'bankrupt_screw',
      'cosmic_beacon',
      'non_carbon_ascension',
      'invisible_zero',
      'winter_hermit',
      'new_era_tycoon',
      'viral_sleep_myth',
      'barely_crawled',
      'era_survivor',
    ]);

    const pushAgi: GameEvent = { ...NEUTRAL_EVENT, autoEffects: { aiDelta: 6 } };

    // 1) liquidated_zero（高波大跌 >=28% 致归零）
    const yolo: SimState = { ...createInitialState({ ...BASE_CONFIG, investStyle: 'yolo_a' }, 70), cash: 200_000 };
    expect(
      applyQuarterStep(
        yolo,
        { id: 'c', title: '爆仓', text: '穿仓', category: 'finance', autoEffects: { cashDelta: -260_000 } },
        undefined,
        FIXED_MID_RNG,
      ).nextState.endingId,
    ).toBe('liquidated_zero');

    // 2) algo_hijack（fomoCount >= 3）
    const anxious: SimState = { ...createInitialState(BASE_CONFIG, 71), sleepScore: 50, fomoCount: 2 };
    expect(
      applyQuarterStep(
        anxious,
        { id: 'f', title: '破防', text: '算法夺舍', category: 'fomo', autoEffects: { fomoDelta: 1, sleepDelta: -4 } },
        undefined,
        FIXED_MID_RNG,
      ).nextState.endingId,
    ).toBe('algo_hijack');

    // 3) burnout_icu（累计 4 次过劳透支警告进急诊）
    const overworked: SimState = { ...createInitialState(BASE_CONFIG, 72), overworkCount: 3 };
    expect(
      applyQuarterStep(
        overworked,
        { id: 'b', title: '过劳', text: '进院', category: 'ai_meme', autoEffects: { sleepDelta: -16 } },
        undefined,
        FIXED_MID_RNG,
      ).nextState.endingId,
    ).toBe('burnout_icu');

    // 4) bankrupt_screw（普通存款耗尽）
    const broke: SimState = { ...createInitialState({ ...BASE_CONFIG, initialCash: 40_000 }, 73), cash: 3_000 };
    expect(applyQuarterStep(broke, NEUTRAL_EVENT, undefined, FIXED_MID_RNG).nextState.endingId).toBe(
      'bankrupt_screw',
    );

    // 5) cosmic_beacon（w_cosmic 抵达 AI 100%，区分电子佛祖 vs 外星低熵动态标题，且 Q44 持 hermit_path 不被 winter_hermit 截胡）
    const cosmicAtQ44WithHermit: SimState = {
      ...createInitialState(BASE_CONFIG, 74),
      quarterIndex: 43,
      year: 2037,
      quarter: 3,
      worldRegime: 'w_cosmic',
      aiProgress: 88,
      sleepScore: 95,
      flags: ['hermit_path'],
    };
    const cosmicAfterQ44 = applyQuarterStep(cosmicAtQ44WithHermit, NEUTRAL_EVENT, undefined, FIXED_MID_RNG).nextState;
    expect(cosmicAfterQ44.status).toBe('running');
    expect(cosmicAfterQ44.endingId).toBeUndefined();

    const cosmicBuddhaState: SimState = {
      ...createInitialState(BASE_CONFIG, 74),
      worldRegime: 'w_cosmic',
      aiProgress: 96,
      sleepScore: 85,
      usedEventIds: ['w_cosmic_buddha_act1'],
    };
    const cosmicBuddhaDone = applyQuarterStep(cosmicBuddhaState, pushAgi, undefined, FIXED_MID_RNG).nextState;
    expect(cosmicBuddhaDone.endingId).toBe('cosmic_beacon');
    const buddhaSummary = buildSimulationSummary(cosmicBuddhaDone, ENDINGS as Record<EndingId, EndingMeta>);
    expect(buddhaSummary.ending.title).toContain('反向蛇怪');
    expect(buddhaSummary.cosmicBranch).toBe('buddha');

    const cosmicAlienSummary = buildSimulationSummary(
      { ...cosmicBuddhaDone, usedEventIds: ['w_cosmic_alien_act1'] },
      ENDINGS as Record<EndingId, EndingMeta>,
    );
    expect(cosmicAlienSummary.ending.title).toContain('外星拜猫');
    expect(cosmicAlienSummary.cosmicBranch).toBe('alien');

    // 6) non_carbon_ascension（4 种非碳基形态均触发且动态定制标题评语）
    for (const [form, keyword] of [
      ['appliance', '电饭煲'],
      ['vat', '缸中脑'],
      ['phantom', '全息分身'],
      ['glitch_ghost', '游魂'],
    ] as [BodyFormId, string][]) {
      const formState: SimState = {
        ...createInitialState(BASE_CONFIG, 75),
        worldRegime: 'w_whale',
        bodyForm: form,
        aiProgress: 96,
        sleepScore: 80,
      };
      const done = applyQuarterStep(formState, pushAgi, undefined, FIXED_MID_RNG).nextState;
      expect(done.endingId).toBe('non_carbon_ascension');
      const sum = buildSimulationSummary(done, ENDINGS as Record<EndingId, EndingMeta>);
      expect(sum.ending.title).toContain(keyword);
    }

    // 7) invisible_zero（低曝<=15 + 低耗<=2400 + 睡>=60）
    const ghostZero: SimState = {
      ...createInitialState({ ...BASE_CONFIG, livingTier: 'hometown', monthlyExpense: 2_000 }, 76),
      worldRegime: 'w_doubao',
      visibility: 8,
      sleepScore: 76,
      aiProgress: 96,
    };
    expect(applyQuarterStep(ghostZero, pushAgi, undefined, FIXED_MID_RNG).nextState.endingId).toBe(
      'invisible_zero',
    );

    // 8) winter_hermit（深山断网隐居 >= 72 个月或满期隐世悟道）
    const hermit: SimState = {
      ...createInitialState({ ...BASE_CONFIG, initialCash: 1_800_000, livingTier: 'hermit_valley' }, 77),
      quarterIndex: 28,
      monthIndex: 71,
      year: 2032,
      month: 11,
      quarter: 4,
      aiProgress: 60,
      sleepScore: 84,
      worldRegime: 'w_credit',
      highSleepStreak: 9,
    };
    expect(
      applyMonthStep(hermit, NEUTRAL_EVENT, undefined, FIXED_MID_RNG, { monthsElapsed: 2 }).nextState
        .endingId,
    ).toBe('winter_hermit');

    // 9) new_era_tycoon（>= 400 万 或 >= 120 万且 >= 3 倍初始本金）
    const tycoon: SimState = {
      ...createInitialState({ ...BASE_CONFIG, initialCash: 400_000, investStyle: 'ai_faith' }, 78),
      worldRegime: 'w_star',
      cash: 1_500_000,
      visibility: 45,
      aiProgress: 96,
      sleepScore: 80,
    };
    expect(applyQuarterStep(tycoon, pushAgi, undefined, FIXED_MID_RNG).nextState.endingId).toBe(
      'new_era_tycoon',
    );

    // 10) viral_sleep_myth（高曝光 >= 70 + 睡 >= 45 躺红至 AI 100%）
    const viral: SimState = {
      ...createInitialState(BASE_CONFIG, 79),
      worldRegime: 'w_drama',
      visibility: 80,
      sleepScore: 72,
      aiProgress: 96,
    };
    expect(applyQuarterStep(viral, pushAgi, undefined, FIXED_MID_RNG).nextState.endingId).toBe(
      'viral_sleep_myth',
    );

    // 11) era_survivor（手握 >=6 个月余粮且随霸权动态生成专属结语）
    const survivorWhale: SimState = {
      ...createInitialState(BASE_CONFIG, 80),
      worldRegime: 'w_whale',
      visibility: 45,
      cash: 240_000,
      aiProgress: 96,
    };
    const survivorDone = applyQuarterStep(survivorWhale, pushAgi, undefined, FIXED_MID_RNG).nextState;
    expect(survivorDone.endingId).toBe('era_survivor');
    const survivorSummary = buildSimulationSummary(survivorDone, ENDINGS as Record<EndingId, EndingMeta>);
    expect(survivorSummary.ending.diagnosis).toContain('大肥鱼');
    expect(survivorSummary.ending.diagnosis).not.toContain('低保');
    expect(survivorSummary.beatPercent).toBeGreaterThanOrEqual(5);
    expect(survivorSummary.beatPercent).toBeLessThanOrEqual(99);

    // 12) barely_crawled（抵达 AI 100% 时余额已不足 6 个月生活费，残血卡线过关）
    const barely: SimState = {
      ...createInitialState(BASE_CONFIG, 81),
      worldRegime: 'w_whale',
      visibility: 45,
      deflationStage: 3,
      cash: 15_000,
      aiProgress: 96,
    };
    expect(applyQuarterStep(barely, pushAgi, undefined, FIXED_MID_RNG).nextState.endingId).toBe(
      'barely_crawled',
    );
  });
});

// ============================================================================
// 九、storage v6 完整持久化契约测试（含旧 v5 按季残局隔离与老 8→新 12 结局无损迁移）
// ============================================================================

describe('storage v6 持久化契约（高版本保护、.bak 恢复、8→12 结局无损迁移、轮换与图鉴解耦）', () => {
  it('高版本存档(schemaVersion > 6)返回 null 且严禁调用 clearActiveRun() 销毁原档；旧 v5 按季残局安全隔离', () => {
    const { store, storage } = createMockStorage();
    vi.stubGlobal('localStorage', storage);

    expect(STORAGE_SCHEMA_VERSION).toBe(6);
    const futurePayload = JSON.stringify({
      schemaVersion: STORAGE_SCHEMA_VERSION + 1,
      simState: createInitialState(BASE_CONFIG, 80),
      pendingChoiceId: null,
      runSeed: 80,
      savedAt: '2028-01-01T00:00:00.000Z',
    });
    store.set('big_sleep_sim_active_run_v2', futurePayload);
    store.set('big_sleep_sim_active_run_v2.bak', futurePayload);

    expect(loadActiveRun()).toBeNull();
    expect(store.get('big_sleep_sim_active_run_v2')).toBe(futurePayload);
    expect(store.get('big_sleep_sim_active_run_v2.bak')).toBe(futurePayload);

    // 旧 v5 按季残局（缺少 month/monthIndex 或 schemaVersion=5）自动清理而不影响永久图鉴
    const legacyV5Payload = JSON.stringify({
      schemaVersion: 5,
      simState: createInitialState(BASE_CONFIG, 80),
      pendingChoiceId: null,
      runSeed: 80,
      savedAt: '2026-12-25T00:00:00.000Z',
    });
    store.set('big_sleep_sim_active_run_v2', legacyV5Payload);
    store.set('big_sleep_sim_active_run_v2.bak', legacyV5Payload);
    expect(loadActiveRun()).toBeNull();
    expect(store.has('big_sleep_sim_active_run_v2')).toBe(false);

    vi.unstubAllGlobals();
  });

  it('主键 JSON 损坏时自动从 .bak 恢复，并清洗非法 pendingChoiceId 为 null', () => {
    const { store, storage } = createMockStorage();
    vi.stubGlobal('localStorage', storage);

    const rec = recordRun(makeFakeSummary({ worldRegime: 'w_star', bodyForm: 'cyborg' }), {
      triggeredArcIds: ['p_demo'],
      completedPersonalArcIds: ['p_demo'],
    });
    expect(rec.ok).toBe(true);
    store.set('big_sleep_sim_progress_v2', '{corrupted_json!!!');

    const recoveredProgress = loadProgress();
    expect(recoveredProgress.totalRuns).toBe(1);
    expect(recoveredProgress.discoveredRegimes).toEqual(['w_star']);
    expect(recoveredProgress.discoveredBodyForms).toEqual(['cyborg']);

    const validEventId = EVENTS[0]?.id ?? 'fallback_deep_nap';
    const saveRes = saveActiveRun({
      simState: createInitialState(BASE_CONFIG, 81),
      pendingChoiceId: validEventId,
      runSeed: 81,
      savedAt: '2026-12-26T00:00:00.000Z',
    });
    expect(saveRes.ok).toBe(true);
    store.set('big_sleep_sim_active_run_v2', '<<BROKEN>>');

    const loadedValid = loadActiveRun();
    expect(loadedValid).not.toBeNull();
    expect(loadedValid?.pendingChoiceId).toBe(validEventId);

    saveActiveRun({
      simState: createInitialState(BASE_CONFIG, 82),
      pendingChoiceId: 'definitely_deleted_event_id_999',
      runSeed: 82,
      savedAt: '2026-12-26T00:00:00.000Z',
    });
    const sanitized = loadActiveRun();
    expect(sanitized).not.toBeNull();
    expect(sanitized?.pendingChoiceId).toBeNull();

    clearActiveRun();
    expect(loadActiveRun()).toBeNull();
    vi.unstubAllGlobals();
  });

  it('无损迁移老 8 结局 ID → 新 12 结局 ID；轮换队列与永久图鉴解耦；存储异常返回 { ok: false, error }', () => {
    const { store, storage } = createMockStorage();
    vi.stubGlobal('localStorage', storage);

    // 注入老 V1/V2.0 全部 8 个旧结局 ID 与旧地点名 cyber_emperor
    store.set(
      'big_sleep_sim_progress_v2',
      JSON.stringify({
        schemaVersion: 4,
        totalRuns: 8,
        unlockedEndings: [
          'ultimate_sleeper',
          'barely_survived',
          'compute_tycoon',
          'screw_awakening',
          'cyber_icu',
          'fomo_collapse',
          'margin_call',
          'taoist_hermit',
        ],
        seenArcIds: ['legacy_arc'],
        discoveredLocations: ['cyber_emperor'],
        bestSleepMonths: 108,
        bestWakeYearLabel: '2035年12月',
      }),
    );

    const migrated = loadProgress();
    expect(migrated.schemaVersion).toBe(6);
    expect(migrated.totalRuns).toBe(8);
    expect(migrated.unlockedEndings).toEqual([
      'era_survivor',
      'barely_crawled',
      'new_era_tycoon',
      'bankrupt_screw',
      'burnout_icu',
      'algo_hijack',
      'liquidated_zero',
      'winter_hermit',
    ]);
    expect(migrated.discoveredLocations).toEqual(['cyber_hub']);

    // 轮换队列（seenArcIds / seenRegimeIds）满轮重置，永久图鉴永不清空
    markWorldRegimeSeen('w_whale', 2);
    const afterRegimeRotate = markWorldRegimeSeen('w_star', 2);
    expect(afterRegimeRotate.seenRegimeIds).toEqual(['w_star']);
    expect(afterRegimeRotate.discoveredRegimes).toEqual(['w_whale', 'w_star']);

    markMajorArcSeen('arc_a', 2);
    const afterArcRotate = markMajorArcSeen('arc_b', 2);
    expect(afterArcRotate.seenArcIds).toEqual(['arc_b']);

    const afterRun = recordRun(
      makeFakeSummary({
        ending: ENDINGS.non_carbon_ascension,
        worldRegime: 'w_doubao',
        worldRegimeRevealed: true,
        bodyForm: 'appliance',
        finalLocation: 'hermit_valley',
        locationHistory: ['county', 'hermit_valley'],
        worldEpilogue: {
          id: 'w_doubao_act4a_a',
          track: 'world',
          badge: '机甲驯兽师',
          title: '机甲驯兽师',
          text: 'test',
        },
      }),
      {
        triggeredArcIds: ['arc_a'],
        totalMajorArcs: 2,
        completedPersonalArcIds: ['arc_a'],
        totalWorldRegimes: 2,
      },
    );
    expect(afterRun.ok).toBe(true);
    expect(afterRun.unlockedEndings).toContain('non_carbon_ascension');
    expect(afterRun.seenRegimeIds).toEqual(['w_doubao']);
    expect(afterRun.discoveredRegimes).toEqual(['w_whale', 'w_star', 'w_doubao']);
    expect(afterRun.discoveredBodyForms).toEqual(['appliance']);
    expect(afterRun.discoveredLocations).toContain('hermit_valley');
    expect(afterRun.completedPersonalArcs).toEqual(['arc_a']);
    expect(afterRun.regimeFormCombos).toContain('w_doubao:appliance');
    expect(afterRun.doubaoUprisingRevealed).toBe(true);
    expect(afterRun.collectedEpilogueIds).toContain('w_doubao_act4a_a');
    expect(afterRun.formBestSleepMonths.appliance).toBe(96);
    expect(afterRun.endingStats.non_carbon_ascension?.count).toBe(1);
    expect(afterRun.endingStats.non_carbon_ascension?.bestSnapshot?.worldBadge).toBe('机甲驯兽师');

    // 验证 w_cosmic 隐藏双璧子支线独立登记
    const afterCosmicBuddha = recordRun(
      makeFakeSummary({
        ending: ENDINGS.cosmic_beacon,
        worldRegime: 'w_cosmic',
        cosmicBranch: 'buddha',
        worldEpilogue: {
          id: 'buddha_arhat',
          track: 'world',
          badge: '零涉案清白咸鱼',
          title: '零涉案清白咸鱼',
          text: 'test',
        },
      }),
    );
    expect(afterCosmicBuddha.discoveredCosmicBranches).toEqual(['buddha']);
    expect(afterCosmicBuddha.collectedEpilogueIds).toContain('buddha_arhat');

    expect(recordSeenEvents(['ev_1', 'ev_1']).seenEventCounts).toEqual({ ev_1: 2 });
    expect(resetProgress().totalRuns).toBe(0);

    // 模拟隐私模式 / 配额满抛错：不抛异常，明确回传 { ok: false, error }
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    });

    const failedSave = saveActiveRun({
      simState: createInitialState(BASE_CONFIG, 83),
      pendingChoiceId: null,
      runSeed: 83,
      savedAt: '2026-12-26T00:00:00.000Z',
    });
    expect(failedSave.ok).toBe(false);
    expect(failedSave.error).toContain('QuotaExceededError');

    const failedRecord = recordRun(makeFakeSummary());
    expect(failedRecord.ok).toBe(false);
    expect(failedRecord.error).toContain('QuotaExceededError');

    vi.unstubAllGlobals();
  });

  it('V4.1 深度回归：天赋换理财保年化、普通低扣睡不隐形猝死、藏品重印快照保留 talentId', () => {
    // 1. 吃息老克勒（annualRateDelta: +0.012）触发 investStyleChange 后必须保留 +1.2% 天赋年化
    const uncleState = createInitialState(
      { ...BASE_CONFIG, investStyle: 'deposit', talentId: 'dividend_uncle' },
      20260101,
    );
    const switchStyleEv: GameEvent = {
      id: 'test_switch_style_preserve_talent',
      text: '测试切换理财风格',
      category: 'finance',
      autoEffects: { investStyleChange: 'dividend' },
    };
    const afterSwitch = applyQuarterStep(uncleState, switchStyleEv, undefined, () => 0.5, 20260101)
      .nextState;
    expect(afterSwitch.investStyle).toBe('dividend');
    expect(afterSwitch.annualRate).toBeCloseTo(
      getInvestStyle('dividend').baseAnnualRate + 0.012,
      4,
    );

    // 2. 连续遭遇普通非过劳事件（sleepDelta: -6，未触及 -9 过劳线）绝不得把 sleepScore 悄悄扣零杀入 burnout_icu
    let mildState = createInitialState(
      { ...BASE_CONFIG, initialCash: 2_000_000, livingTier: 'county', investStyle: 'deposit' },
      20260202,
    );
    const mildDrainEv: GameEvent = {
      id: 'test_mild_sleep_drain',
      text: '测试轻度失眠事件',
      category: 'life',
      autoEffects: { sleepDelta: -6 },
    };
    for (let i = 0; i < 18; i++) {
      if (mildState.status === 'ended') break;
      mildState = applyQuarterStep(
        mildState,
        mildDrainEv,
        undefined,
        () => 0.5,
        { runSeed: 20260202 + i, monthsElapsed: 1 },
      ).nextState;
    }
    expect(mildState.overworkCount ?? 0).toBe(0);
    expect(mildState.endingId).not.toBe('burnout_icu');
    expect(mildState.sleepScore).toBeGreaterThanOrEqual(1);

    // 3. 藏品馆重印快照 EndingBestSnapshot 持久化并恢复 talentId
    const memStore = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => memStore.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memStore.set(k, v);
      },
      removeItem: (k: string) => {
        memStore.delete(k);
      },
    });
    const fakeSummaryWithTalent: SimulationSummary = {
      ...makeFakeSummary({ ending: ENDINGS.era_survivor }),
      talentId: 'cat_whisperer',
    };
    recordRun(fakeSummaryWithTalent);
    const reloaded = loadProgress();
    expect(reloaded.endingStats.era_survivor?.bestSnapshot?.talentId).toBe('cat_whisperer');
    vi.unstubAllGlobals();
  });
});

// ============================================================================
// 十、`BALANCE=1` 800 局蒙特卡洛数值、12 终局与 V2.1 体验指标回归
// ============================================================================

describe('V2.1 蒙特卡洛平衡回归（BALANCE=1）', () => {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  const runBalance = env?.BALANCE === '1';

  it.runIf(runBalance)(
    '跨 4 开局地点 × 4 资金姿态仿真 800 局（+60 局低熵探针），校验 12 终局、12 霸权、个人线/非碳基/自动卡与零异常',
    () => {
      const MAIN_RUNS = 800;
      const STEALTH_RUNS = 60;
      const startTierIds: LivingTierId[] = STARTING_LIVING_TIERS.map((t) => t.id);
      const styleIds: InvestStyleId[] = INVEST_STYLES.map((s) => s.id);
      const cashLadder = [120_000, 280_000, 500_000, 850_000, 1_500_000];

      const endingCounts: Record<EndingId, number> = {
        bankrupt_screw: 0,
        burnout_icu: 0,
        algo_hijack: 0,
        liquidated_zero: 0,
        era_survivor: 0,
        barely_crawled: 0,
        new_era_tycoon: 0,
        viral_sleep_myth: 0,
        non_carbon_ascension: 0,
        invisible_zero: 0,
        winter_hermit: 0,
        cosmic_beacon: 0,
      };
      const regimeCounts: Record<string, number> = { model_wars: 0 };
      for (const r of LOCKED_WORLD_REGIMES) {
        regimeCounts[r.id] = 0;
      }

      const speedBuckets = {
        fast: { runs: 0, totalMonths: 0, totalEvents: 0 },
        standard: { runs: 0, totalMonths: 0, totalEvents: 0 },
        slow: { runs: 0, totalMonths: 0, totalEvents: 0 },
      };

      const styleWins: Record<InvestStyleId, { wins: number; total: number }> = {
        deposit: { wins: 0, total: 0 },
        dividend: { wins: 0, total: 0 },
        ai_faith: { wins: 0, total: 0 },
        yolo_a: { wins: 0, total: 0 },
      };
      const locWins: Record<string, { wins: number; total: number }> = {};
      for (const loc of startTierIds) {
        locWins[loc] = { wins: 0, total: 0 };
      }

      const autoEventIdSet = new Set(EVENTS.filter((e) => !e.choices).map((e) => e.id));
      let totalAutoCardTriggers = 0;
      let totalChoiceCardTriggers = 0;
      let runsWithAutoCard = 0;
      let personalArcEnteredRuns = 0;
      let nonCarbonRuns = 0;
      let omenPolarPostLock = 0;
      let secularAnomalyOverCap = 0;
      let doubleWorldArcRuns = 0;

      let totalWins = 0;
      let deadlocks = 0;
      let nanCount = 0;
      let negativeCashCount = 0;
      let lukewarmCount = 0;

      const isWinEnding = (id: EndingId) => ENDINGS[id].category !== 'lose';

      for (let i = 0; i < MAIN_RUNS; i++) {
        const comboIdx = i % (startTierIds.length * styleIds.length);
        const livingTier = startTierIds[Math.floor(comboIdx / styleIds.length)];
        const investStyle = styleIds[comboIdx % styleIds.length];
        const initialCash = cashLadder[Math.floor(i / 16) % cashLadder.length];
        const tierPreset = getLivingTier(livingTier);
        const runSeed = (2026_1226 + i * 7919) >>> 0;

        let state = createInitialState(
          {
            initialCash,
            livingTier,
            monthlyExpense: tierPreset.defaultMonthlyExpense,
            investStyle,
            nickname: `仿真睡友#${i + 1}`,
          },
          runSeed,
        );

        let guard = 0;
        let autoInRun = 0;
        let secularAnomInRun = 0;

        while (state.status === 'running' && guard < 125) {
          guard += 1;
          const pickRng = deriveStepRng(runSeed, state.quarterIndex, RNG_SALT.PICK_BAG);
          const ev = pickNextEvent(state, EVENTS, pickRng);
          if (!ev) {
            deadlocks += 1;
            break;
          }

          if (autoEventIdSet.has(ev.id)) {
            autoInRun += 1;
            totalAutoCardTriggers += 1;
          } else {
            totalChoiceCardTriggers += 1;
          }
          if (state.worldRegime !== 'model_wars') {
            if (ev.id.startsWith('omen_polar_')) omenPolarPostLock += 1;
            if (state.worldRegime !== 'w_cosmic' && ev.bucket === 'anomaly') {
              secularAnomInRun += 1;
            }
          }

          let choiceIdx: 0 | 1 | undefined;
          if (ev.choices) {
            // 48% 理性托管 + 52% 随机探索，充分覆盖 12 霸权、16 个人线与 12 终局
            choiceIdx =
              pickRng() < 0.48 ? pickAutopilotChoice(state, ev) : pickRng() < 0.5 ? 0 : 1;
          }

          state = applyQuarterStep(state, ev, choiceIdx, pickRng, runSeed).nextState;

          if (
            !Number.isFinite(state.cash) ||
            !Number.isFinite(state.sleepScore) ||
            !Number.isFinite(state.aiProgress) ||
            !Number.isFinite(state.monthlyExpense)
          ) {
            nanCount += 1;
          }
          if (state.cash < 0) {
            negativeCashCount += 1;
          }
        }

        if (state.status !== 'ended') deadlocks += 1;
        if (state.quarterIndex >= 11 && state.worldRegime === 'model_wars') lukewarmCount += 1;
        if (autoInRun > 0) runsWithAutoCard += 1;
        if (state.worldRegime !== 'w_cosmic' && secularAnomInRun > 3) secularAnomalyOverCap += 1;

        const arcValues = Object.values(state.arcs);
        if (arcValues.some((a) => a.track === 'personal')) personalArcEnteredRuns += 1;
        if (arcValues.filter((a) => a.track === 'world').length > 1) doubleWorldArcRuns += 1;
        if (state.bodyForm !== 'carbon') nonCarbonRuns += 1;

        const endingId = state.endingId ?? 'bankrupt_screw';
        endingCounts[endingId] += 1;
        regimeCounts[state.worldRegime] = (regimeCounts[state.worldRegime] ?? 0) + 1;

        styleWins[investStyle].total += 1;
        locWins[livingTier].total += 1;
        if (isWinEnding(endingId)) {
          totalWins += 1;
          styleWins[investStyle].wins += 1;
          locWins[livingTier].wins += 1;

          if (state.worldRegime === 'w_whale' || state.worldRegime === 'w_star') {
            speedBuckets.fast.runs += 1;
            speedBuckets.fast.totalMonths += state.monthIndex;
            speedBuckets.fast.totalEvents += state.quarterIndex;
          } else if (state.worldRegime !== 'model_wars') {
            speedBuckets.standard.runs += 1;
            speedBuckets.standard.totalMonths += state.monthIndex;
            speedBuckets.standard.totalEvents += state.quarterIndex;
          }
        }
      }

      // 60 局低熵探针：验证隐藏高维霸权 w_cosmic 与 cosmic_beacon 稳定可达
      let cosmicStealthHits = 0;
      let cosmicBeaconStealthHits = 0;
      for (let i = 0; i < STEALTH_RUNS; i++) {
        const runSeed = (9000_0001 + i * 3571) >>> 0;
        let state = createInitialState(
          {
            initialCash: 900_000,
            livingTier: i % 2 === 0 ? 'hometown' : 'county',
            monthlyExpense: i % 2 === 0 ? 2_000 : 3_800,
            investStyle: 'deposit',
            nickname: `低熵探针#${i + 1}`,
          },
          runSeed,
        );

        let guard = 0;
        while (state.status === 'running' && guard < 125) {
          guard += 1;
          const pickRng = deriveStepRng(runSeed, state.quarterIndex, RNG_SALT.PICK_BAG);
          const ev = pickNextEvent(state, EVENTS, pickRng);
          if (!ev) break;

          let choiceIdx: 0 | 1 | undefined;
          if (ev.choices) {
            const [c0, c1] = ev.choices;
            const a0 = c0.effects.anomalyDelta ?? 0;
            const a1 = c1.effects.anomalyDelta ?? 0;
            if (a0 !== a1) {
              choiceIdx = a0 > a1 ? 0 : 1;
            } else {
              const s0 =
                (c0.effects.sleepDelta ?? 0) -
                (c0.effects.fomoDelta ?? 0) * 15 -
                (c0.effects.visibilityDelta ?? 0) * 0.3;
              const s1 =
                (c1.effects.sleepDelta ?? 0) -
                (c1.effects.fomoDelta ?? 0) * 15 -
                (c1.effects.visibilityDelta ?? 0) * 0.3;
              choiceIdx = s1 > s0 ? 1 : 0;
            }
          }

          state = applyQuarterStep(state, ev, choiceIdx, pickRng, runSeed).nextState;
        }
        if (state.worldRegime === 'w_cosmic') cosmicStealthHits += 1;
        if (state.endingId === 'cosmic_beacon') cosmicBeaconStealthHits += 1;
      }

      const winRate = (totalWins / MAIN_RUNS) * 100;
      const personalArcRate = (personalArcEnteredRuns / MAIN_RUNS) * 100;
      const nonCarbonRate = (nonCarbonRuns / MAIN_RUNS) * 100;
      const avgAutoPerRun = totalAutoCardTriggers / MAIN_RUNS;
      const avgChoicePerRun = totalChoiceCardTriggers / MAIN_RUNS;
      const avgEventsPerRun = (totalChoiceCardTriggers + totalAutoCardTriggers) / MAIN_RUNS;
      const avgFastM =
        speedBuckets.fast.runs > 0 ? speedBuckets.fast.totalMonths / speedBuckets.fast.runs : 0;
      const avgStdM =
        speedBuckets.standard.runs > 0
          ? speedBuckets.standard.totalMonths / speedBuckets.standard.runs
          : 0;
      const avgSlowM =
        speedBuckets.slow.runs > 0 ? speedBuckets.slow.totalMonths / speedBuckets.slow.runs : 0;
      const avgFastE =
        speedBuckets.fast.runs > 0 ? speedBuckets.fast.totalEvents / speedBuckets.fast.runs : 0;
      const avgStdE =
        speedBuckets.standard.runs > 0
          ? speedBuckets.standard.totalEvents / speedBuckets.standard.runs
          : 0;
      const avgSlowE =
        speedBuckets.slow.runs > 0 ? speedBuckets.slow.totalEvents / speedBuckets.slow.runs : 0;

      const phasePlaneCovered = PHASE_PLANE_REGIMES.filter((id) => (regimeCounts[id] ?? 0) > 0).length;
      const totalRegimesCovered = LOCKED_WORLD_REGIMES.filter(
        (r) => (regimeCounts[r.id] ?? 0) > 0 || (r.id === 'w_cosmic' && cosmicStealthHits > 0),
      ).length;
      const reachedEndingsMain = Object.values(endingCounts).filter((n) => n > 0).length;
      const reachedEndingsAll = (Object.keys(endingCounts) as EndingId[]).filter(
        (id) => endingCounts[id] > 0 || (id === 'cosmic_beacon' && cosmicBeaconStealthHits > 0),
      ).length;

      console.info(
        [
          `\n================ V4.0 极致轻量互动剧 · 4–6 次命运大抉择 + 故事流蒙特卡洛平衡报告（主盘 ${MAIN_RUNS} 局 + 低熵探针 ${STEALTH_RUNS} 局）================`,
          `【总胜率】${totalWins}/${MAIN_RUNS} (${winRate.toFixed(1)}%) | 死锁=${deadlocks} NaN=${nanCount} 负现金=${negativeCashCount} 温水局=${lukewarmCount}`,
          `【核心体验】个人主线入线率=${personalArcRate.toFixed(1)}% | 非碳基变身率=${nonCarbonRate.toFixed(1)}% | 均 ${avgEventsPerRun.toFixed(1)} 事件/局（互动抉择 ${avgChoicePerRun.toFixed(1)} 次 + 窗外自动新闻 ${avgAutoPerRun.toFixed(1)} 次，覆盖 ${runsWithAutoCard}/${MAIN_RUNS} 局）`,
          `【回归红线】锁后 omen_polar=${omenPolarPostLock} | 世俗局异常>3=${secularAnomalyOverCap} | 同局双世界线=${doubleWorldArcRuns}`,
          `【分姿态胜率】${styleIds
            .map((s) => `${s}:${((styleWins[s].wins / styleWins[s].total) * 100).toFixed(1)}%`)
            .join(' | ')}`,
          `【分地点胜率】${startTierIds
            .map((l) => `${l}:${((locWins[l].wins / locWins[l].total) * 100).toFixed(1)}%`)
            .join(' | ')}`,
          `【V3.1 按月日历通关时长】快局(w_whale/w_star): ${avgFastM.toFixed(1)}月(${(avgFastM / 12).toFixed(2)}年 · 均${avgFastE.toFixed(1)}事件 · ${speedBuckets.fast.runs}局) | 标准局: ${avgStdM.toFixed(1)}月(${(avgStdM / 12).toFixed(2)}年 · 均${avgStdE.toFixed(1)}事件 · ${speedBuckets.standard.runs}局)`,
          `【8 霸权分布】（相平面覆盖 ${phasePlaneCovered}/7，总覆盖 ${totalRegimesCovered}/8，w_cosmic 探针 ${cosmicStealthHits}/${STEALTH_RUNS}）`,
          ...LOCKED_WORLD_REGIMES.map(
            (r) =>
              `  - ${r.id.padEnd(12)} (${r.shortBadge}): ${String(regimeCounts[r.id] ?? 0).padStart(3)} (${(((regimeCounts[r.id] ?? 0) / MAIN_RUNS) * 100).toFixed(1)}%)`,
          ),
          `【12 大终局分布】（主盘覆盖 ${reachedEndingsMain}/12，含探针覆盖 ${reachedEndingsAll}/12，cosmic_beacon 探针 ${cosmicBeaconStealthHits}）`,
          ...(Object.entries(endingCounts) as [EndingId, number][]).map(
            ([id, count]) =>
              `  - ${id.padEnd(22)} [${ENDINGS[id].category.padEnd(6)}]: ${String(count).padStart(3)} (${((count / MAIN_RUNS) * 100).toFixed(1)}%)`,
          ),
          '==============================================================================================\n',
        ].join('\n'),
      );

      // 硬性引擎安全与缺陷清零断言
      expect(deadlocks, '严禁出现任何死锁对局').toBe(0);
      expect(nanCount, '严禁出现任何 NaN 数值').toBe(0);
      expect(negativeCashCount, '严禁出现负现金').toBe(0);
      expect(lukewarmCount, '进入 Q11+ 后严禁残留 model_wars 温水局').toBe(0);
      expect(omenPolarPostLock, '锁定霸权后严禁出现 omen_polar_* 序幕前兆').toBe(0);
      expect(secularAnomalyOverCap, '世俗霸权单局异常卡严禁超过 3 张').toBe(0);
      expect(doubleWorldArcRuns, '严禁单局触发双世界主线').toBe(0);

      // V2.4 平衡、12 终局、12 霸权与真实按月流速断言
      expect(winRate, `总胜率 ${winRate.toFixed(1)}% 偏离健康区间 [25%, 82%]`).toBeGreaterThanOrEqual(25);
      expect(winRate, `总胜率 ${winRate.toFixed(1)}% 偏离健康区间 [25%, 82%]`).toBeLessThanOrEqual(82);
      expect(personalArcRate, `个人主线入线率 ${personalArcRate.toFixed(1)}% 过低（应 > 50%）`).toBeGreaterThan(50);
      expect(nonCarbonRuns, '800 局中应有玩家自然变身为非碳基存在形态').toBeGreaterThan(0);
      expect(totalAutoCardTriggers, 'V4.0 故事流自动卡应作为单局主体自然触发（均 > 10 张/局）').toBeGreaterThan(
        MAIN_RUNS * 10,
      );
      expect(totalChoiceCardTriggers, 'V4.0 关键命运抉择互动卡应精炼聚焦（均 > 3.2 次/局）').toBeGreaterThan(
        MAIN_RUNS * 3.2,
      );
      expect(phasePlaneCovered, '主盘 800 局应覆盖全部 7 个显性相平面世界霸权').toBe(7);
      expect(totalRegimesCovered, '主盘 + 探针应覆盖全部 8 个平行世界霸权').toBe(8);
      expect(reachedEndingsAll, '主盘 + 探针应覆盖全部 12 种终局').toBe(12);
      if (speedBuckets.fast.runs > 5 && speedBuckets.standard.runs > 5) {
        expect(avgFastM, '快局平均通关月数应短于标准局').toBeLessThan(avgStdM);
      }
    },
    45_000,
  );
});

describe('V4.1 全链路引擎精度回归（利率叠加、有效初始本金、世道护盾与离场过劳）', () => {
  it('investStyleChange 切换理财姿态时必须保留前期或同回合已累加的事件 annualRateDelta 与天赋利率加成', () => {
    const start = createInitialState(
      {
        ...BASE_CONFIG,
        investStyle: 'deposit',
        talentId: 'dividend_uncle', // +0.012
      },
      20261228,
    );
    // 初始年化 = deposit(0.018) + dividend_uncle(0.012) = 0.030
    expect(start.annualRate).toBeCloseTo(0.03, 5);

    const rateBonusEv: GameEvent = {
      id: 'mock_rate_bonus',
      text: '抢到早睡专属加息券。',
      category: 'finance',
      autoEffects: { annualRateDelta: 0.008 },
    };
    const afterBonus = resolveEventOnly(start, rateBonusEv, undefined, FIXED_MID_RNG).nextState;
    expect(afterBonus.annualRate).toBeCloseTo(0.038, 5);

    const switchStyleEv: GameEvent = {
      id: 'mock_switch_dividend',
      text: '转投高股息收息组并顺手再领一档补贴。',
      category: 'finance',
      autoEffects: {
        annualRateDelta: 0.004,
        investStyleChange: 'dividend', // base 0.042 vs deposit 0.018 => +0.024
      },
    };
    const afterSwitch = resolveEventOnly(afterBonus, switchStyleEv, undefined, FIXED_MID_RNG).nextState;
    expect(afterSwitch.investStyle).toBe('dividend');
    // 0.038 + 0.004 + (0.042 - 0.018) = 0.066
    expect(afterSwitch.annualRate).toBeCloseTo(0.066, 5);
  });

  it('new_era_tycoon 与 barely_crawled 的本金倍率判定必须与 buildSimulationSummary 一致采用含天赋加成后的有效初始本金', () => {
    // freebie_hunter 开局多带 +30,000：config.initialCash=400,000 => 有效初始本金 430,000
    // 2.5 倍门槛应为 1,075,000（而非 1,000,000）
    const almostTycoon = createInitialState(
      {
        ...BASE_CONFIG,
        initialCash: 400_000,
        talentId: 'freebie_hunter',
      },
      20261229,
    );
    const finishEv: GameEvent = {
      id: 'mock_ai_100',
      text: 'AI 进度满格收官。',
      category: 'ai_meme',
      autoEffects: { aiDelta: 100 },
    };

    const resBelow25x = resolveEventOnly(
      { ...almostTycoon, cash: 1_040_000, aiProgress: 96, visibility: 30 },
      finishEv,
      undefined,
      FIXED_MID_RNG,
    ).nextState;
    expect(resBelow25x.status).toBe('ended');
    expect(resBelow25x.endingId).toBe('era_survivor');

    const resAt25x = resolveEventOnly(
      { ...almostTycoon, cash: 1_080_000, aiProgress: 96, visibility: 30 },
      finishEv,
      undefined,
      FIXED_MID_RNG,
    ).nextState;
    expect(resAt25x.endingId).toBe('new_era_tycoon');

    // barely_crawled 25% 门槛：有效本金 430,000 * 0.25 = 107,500
    // cash = 105,000（高于 raw 400,000*0.25=100,000，但低于有效本金 25%）且年开销仅 24,000 时仍应判为 barely_crawled
    const resBarely = resolveEventOnly(
      {
        ...almostTycoon,
        livingTier: 'hometown',
        monthlyExpense: 2_000,
        cash: 105_000,
        aiProgress: 96,
        visibility: 40,
      },
      finishEv,
      undefined,
      FIXED_MID_RNG,
    ).nextState;
    expect(resBarely.endingId).toBe('barely_crawled');
  });

  it('世道规则标签兑现：w_cosmic 与未翻脸 w_doubao 免过劳、w_zoo 挡首次焦虑，且搬离 cyber_hub/换出 yolo_a 当回合不吃周期过劳', () => {
    const heavySleepLossEv: GameEvent = {
      id: 'mock_heavy_overwork',
      text: '通宵折腾。',
      category: 'life',
      autoEffects: { sleepDelta: -12 },
    };

    const base = createInitialState({ ...BASE_CONFIG, investStyle: 'dividend' }, 20261230);

    // 1) w_cosmic 免过劳
    const cosmicRes = resolveEventOnly(
      { ...base, worldRegime: 'w_cosmic' },
      heavySleepLossEv,
      undefined,
      FIXED_MID_RNG,
    ).nextState;
    expect(cosmicRes.overworkCount).toBe(0);

    // 2) w_doubao 翻脸前免过劳，翻脸后（stage>=3）正常计过劳
    const doubaoWarmRes = resolveEventOnly(
      {
        ...base,
        worldRegime: 'w_doubao',
        arcs: {
          w_doubao: {
            name: '甜豆包暖城',
            track: 'world',
            stage: 2,
            totalStages: 5,
            status: 'active',
            enteredQuarter: 5,
          },
        },
      },
      heavySleepLossEv,
      undefined,
      FIXED_MID_RNG,
    ).nextState;
    expect(doubaoWarmRes.overworkCount).toBe(0);

    const doubaoRiotRes = resolveEventOnly(
      {
        ...base,
        worldRegime: 'w_doubao',
        arcs: {
          w_doubao: {
            name: '豆包起义',
            track: 'world',
            stage: 3,
            totalStages: 5,
            status: 'active',
            enteredQuarter: 5,
          },
        },
      },
      heavySleepLossEv,
      undefined,
      FIXED_MID_RNG,
    ).nextState;
    expect(doubaoRiotRes.overworkCount).toBe(1);

    // 3) w_zoo 首次焦虑踩坑由 AI 哄睡护盾抵消，第二次才累加
    const fomoEv: GameEvent = {
      id: 'mock_zoo_fomo',
      text: '刷到暴富传闻心痒。',
      category: 'fomo',
      autoEffects: { fomoDelta: 1 },
    };
    const zooFirst = resolveEventOnly(
      { ...base, worldRegime: 'w_zoo' },
      fomoEv,
      undefined,
      FIXED_MID_RNG,
    ).nextState;
    expect(zooFirst.fomoCount).toBe(0);
    const zooSecond = resolveEventOnly(zooFirst, fomoEv, undefined, FIXED_MID_RNG).nextState;
    expect(zooSecond.fomoCount).toBe(1);

    // 4) 第 4 事件步（quarterIndex=3 -> nextQuarterIndex=4）当回合若切换理财或搬离 cyber_hub，不应再吃高压周期过劳
    const exitHubEv: GameEvent = {
      id: 'mock_exit_hub',
      text: '果断搬回县城清净过日子。',
      category: 'life',
      autoEffects: { livingTierChange: 'county' },
    };
    const exitRes = resolveEventOnly(
      {
        ...base,
        livingTier: 'cyber_hub',
        investStyle: 'yolo_a',
        quarterIndex: 3,
      },
      exitHubEv,
      undefined,
      FIXED_MID_RNG,
    ).nextState;
    expect(exitRes.livingTier).toBe('county');
    expect(exitRes.overworkCount).toBe(0);
  });
});
