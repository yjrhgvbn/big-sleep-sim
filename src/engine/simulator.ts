/**
 * 《大睡理论》V5.0 · 「一格一年 · 存款买命」极简透明漫画引擎
 *
 * 架构职责（全文件 ~420 行，告别旧版 3,466 行上帝文件）：
 * 1. 每翻 1 格漫画 = 睡过 1 整年，透明结算「年理财收益 / 年生活开销 / 事件收支 / AI 降价潮」；
 * 2. 跨局优先发未看过的分镜（不放回 + 未探索世道优先），动态 3–11 格（存款耗尽或踩雷立即出局，AI 满 100% 睡赢）；
 * 3. 声明式 12 大终局判定规则（4 败局 → 4 破格真结局 → 4 世俗通关），修复破格结局烂大街问题。
 */

import type {
  AnnualCashBreakdown,
  ComicPanelDef,
  ComicRunState,
  EndingId,
  PanelEffects,
  PanelHistoryEntry,
  SimConfig,
  SimulationSummary,
} from '../types/game';
import {
  BASE_ANNUAL_INFLATION,
  MIN_ANNUAL_EXPENSE,
  START_YEAR,
  calculateStaticRunway,
  formatWan,
  getBodyForm,
  getInvestStyle,
  getLivingTier,
  getWorldDisplay,
  getWorldRegime,
} from './presets';
import { RNG_SALT, deriveStepRng, hashStringToSeed } from './rng';
import { COMIC_PANELS, PANEL_MAP } from '../data/panels';
import { resolveEndingMeta } from '../data/endings';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getDeflationMultiplier(stage: 0 | 1 | 2, bonus: number): number {
  let mult = 1;
  if (stage >= 1) mult *= Math.max(0.76, 1 - 0.18 * bonus);
  if (stage >= 2) mult *= Math.max(0.72, 1 - 0.22 * bonus);
  return Math.max(0.45, mult);
}

/** 统一计算当前有效年生活开销（全局唯一公式，保证开局预估与局内扣费完全同源） */
export function computeEffectiveAnnualExpense(state: ComicRunState): number {
  const world = getWorldRegime(state.world);
  const form = getBodyForm(state.bodyForm);
  const adjustedBase = Math.max(
    0,
    state.baseAnnualExpense * clamp(state.expenseMult, 0.55, 1.45) +
      clamp(state.expenseFlat, -15_000, 15_000),
  );
  const raw = adjustedBase * world.expenseMult * form.expenseMult;
  return Math.max(MIN_ANNUAL_EXPENSE, Math.round(raw));
}

/** 为指定配置创建开局状态 */
export function createInitialRunState(
  config: SimConfig,
  runSeed?: number,
): ComicRunState {
  const loc = getLivingTier(config.livingTier);
  const invest = getInvestStyle(config.investStyle);
  const normalizedConfig: SimConfig = {
    initialCash: Math.max(50_000, Math.min(3_000_000, Math.round(config.initialCash))),
    livingTier: config.livingTier,
    investStyle: config.investStyle,
    nickname: config.nickname.trim() || '匿名睡友',
  };
  const runway = calculateStaticRunway(normalizedConfig);
  const seed =
    typeof runSeed === 'number' && Number.isFinite(runSeed)
      ? runSeed >>> 0
      : hashStringToSeed(
          `${normalizedConfig.nickname}:${normalizedConfig.initialCash}:${normalizedConfig.livingTier}:${normalizedConfig.investStyle}`,
        );

  const state: ComicRunState = {
    config: normalizedConfig,
    runSeed: seed,
    stepIndex: 0,
    year: START_YEAR,
    cash: normalizedConfig.initialCash,
    baseAnnualExpense: loc.annualExpense,
    expenseMult: 1,
    expenseFlat: 0,
    annualExpense: loc.annualExpense,
    annualRate: invest.baseAnnualRate,
    livingTier: normalizedConfig.livingTier,
    investStyle: normalizedConfig.investStyle,
    bodyForm: 'carbon',
    world: 'model_wars',
    doubaoRevealed: false,
    worldStage: 0,
    aiProgress: 6,
    deflationStage: 0,
    staticSleepYears: runway.exactYears,
    staticWakeYear: runway.wakeYear,
    fomoCount: 0,
    overworkCount: 0,
    flags: [],
    usedPanelIds: [],
    pendingPanelId: null,
    history: [],
    status: 'running',
  };
  state.annualExpense = computeEffectiveAnnualExpense(state);
  return state;
}

/** 从候选池里按「跨局越少见权重越高」做确定性抽样 */
function pickFreshPanel(
  pool: ComicPanelDef[],
  rng: () => number,
  seenCounts?: Readonly<Record<string, number>>,
): ComicPanelDef | null {
  if (pool.length === 0) return null;
  const weighted = pool.map((panel) => {
    const seen = seenCounts?.[panel.id] ?? 0;
    const weight = seen === 0 ? 4.0 : 1 / (1 + seen * 1.5);
    return { panel, weight };
  });
  const total = weighted.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.min(0.999999, Math.max(0, rng())) * total;
  for (const item of weighted) {
    roll -= item.weight;
    if (roll <= 0) return item.panel;
  }
  return weighted[weighted.length - 1].panel;
}

/**
 * 抽取下一格漫画分镜（动态节奏，确保每格都是独立新图且不重复）：
 * - 第 1 格：开局被窝专属开场画（intro_<livingTier>）
 * - 第 2 格：世道风口抉择（fork_*，优先导向玩家尚未解锁的平行世道）
 * - 第 3 格：世道第 1 幕（<world>_1 剧变定场）
 * - 第 4 格：共享理财/喜剧插曲（evt_*，高能生活与金融梗）
 * - 第 5 格：变身/秘境奇遇抉择（wonder_*，电饭煲/泡澡舱/AI替身/隐形人/深山/太空）
 * - 第 6 格：世道第 2 幕（<world>_2 荒诞日常）
 * - 第 7 格：世道第 3 幕（<world>_3 中盘大反转/关键摊牌）
 * - 第 8 格：共享高危危机/理财抉择（evt_*，临门一脚搏命/焦虑/过劳）
 * - 第 9 格：世道第 4 幕（<world>_4 终章摊牌/收束）
 * - 第 10+ 格（仅慢世道 AI 尚未满 100% 时）：继续发本局未见过的 evt_* 或 wonder_*，直到结局
 */
export function pickNextPanel(
  state: ComicRunState,
  options?: {
    seenPanelCounts?: Readonly<Record<string, number>>;
    discoveredWorlds?: readonly string[];
  },
): ComicPanelDef | null {
  if (state.status === 'ended') return null;

  const nextStep = state.stepIndex + 1;
  const used = new Set(state.usedPanelIds);
  const rng = deriveStepRng(state.runSeed, nextStep, RNG_SALT.PICK_BAG);
  const seenCounts = options?.seenPanelCounts;

  const eligible = (p: ComicPanelDef) =>
    !used.has(p.id) && (!p.when || p.when(state));

  // 第 1 格：开场住处专属
  if (nextStep === 1) {
    const intro = PANEL_MAP.get(`intro_${state.config.livingTier}`);
    if (intro && eligible(intro)) return intro;
  }

  // 第 2 格：世道风口分叉（优先挑选含未解锁世道的分叉卡）
  if (nextStep === 2 && state.world === 'model_wars') {
    const forks = COMIC_PANELS.filter((p) => p.kind === 'fork' && eligible(p));
    const discovered = new Set(options?.discoveredWorlds ?? []);
    const unseenWorldForks = forks.filter((p) =>
      (p.forkWorlds ?? []).some((w) => !discovered.has(w)),
    );
    const chosen = pickFreshPanel(
      unseenWorldForks.length > 0 ? unseenWorldForks : forks,
      rng,
      seenCounts,
    );
    if (chosen) return chosen;
  }

  // 映射固定世道幕次：第 3/6/7/9 格分别演世道第 1/2/3/4 幕
  const worldSlotMap: Record<number, 1 | 2 | 3 | 4> = {
    3: 1,
    6: 2,
    7: 3,
    9: 4,
  };
  const desiredStage = worldSlotMap[nextStep];
  if (desiredStage && state.world !== 'model_wars') {
    const worldPanel = COMIC_PANELS.find(
      (p) =>
        p.kind === 'world' &&
        p.worldId === state.world &&
        p.worldStage === desiredStage &&
        eligible(p),
    );
    if (worldPanel) return worldPanel;
  }

  // 第 5 格：奇遇变身 / 秘境搬家抉择
  if (nextStep === 5) {
    const wonders = COMIC_PANELS.filter((p) => p.kind === 'wonder' && eligible(p));
    const pickedWonder = pickFreshPanel(wonders, rng, seenCounts);
    if (pickedWonder) return pickedWonder;
  }

  // 第 4 / 8 / 10+ 格：优先发共享事件卡（第 8 格优先高风险抉择卡营造临门悬念）
  const events = COMIC_PANELS.filter((p) => p.kind === 'event' && eligible(p));
  if (nextStep === 8) {
    const choiceEvents = events.filter((p) => Boolean(p.choices));
    const picked = pickFreshPanel(
      choiceEvents.length > 0 ? choiceEvents : events,
      rng,
      seenCounts,
    );
    if (picked) return picked;
  }
  const pickedEvent = pickFreshPanel(events, rng, seenCounts);
  if (pickedEvent) return pickedEvent;

  // 兜底：若还有未触发的世道幕或奇遇卡
  const remainingWorld = COMIC_PANELS.find(
    (p) => p.kind === 'world' && p.worldId === state.world && eligible(p),
  );
  if (remainingWorld) return remainingWorld;

  const remainingWonder = pickFreshPanel(
    COMIC_PANELS.filter((p) => p.kind === 'wonder' && eligible(p)),
    rng,
    seenCounts,
  );
  if (remainingWonder) return remainingWonder;

  // 极端兜底（几乎不可达，防任何死锁）
  return COMIC_PANELS.find((p) => p.kind === 'event') ?? COMIC_PANELS[0];
}

/** 预取下一格可能出现的分镜图片列表（供 UI 后台零等待预加载） */
export function predictNextPanelImages(
  state: ComicRunState,
  options?: {
    seenPanelCounts?: Readonly<Record<string, number>>;
    discoveredWorlds?: readonly string[];
  },
): string[] {
  if (state.status === 'ended') return [];
  const imgs = new Set<string>();
  const pending = state.pendingPanelId ? PANEL_MAP.get(state.pendingPanelId) : null;

  // 若当前停在世道风口抉择格，直接预加载左右两个世道的第 1 幕大图
  if (pending?.forkWorlds) {
    for (const w of pending.forkWorlds) {
      const p = PANEL_MAP.get(`${w}_1`);
      if (p) imgs.add(p.imagePath);
    }
    return Array.from(imgs);
  }

  const next = pickNextPanel(state, options);
  if (next) imgs.add(next.imagePath);
  return Array.from(imgs);
}

/** 解析当前分镜的动态对白（命中形态/因果彩蛋时自动替换对白） */
export function resolvePanelPresentation(
  panel: ComicPanelDef,
  state: ComicRunState,
): { speaker: string; bubble: string; caption: string; sfx: string } {
  if (panel.overrides) {
    for (const ov of panel.overrides) {
      if (ov.when(state)) {
        return {
          speaker: ov.speaker ?? panel.speaker,
          bubble: ov.bubble,
          caption: ov.caption ?? panel.caption,
          sfx: ov.sfx ?? panel.sfx,
        };
      }
    }
  }
  return {
    speaker: panel.speaker,
    bubble: panel.bubble,
    caption: panel.caption,
    sfx: panel.sfx,
  };
}

/** 判定 12 大终局（4 败局 → 4 破格真结局 → 4 世俗通关，保证世俗通关占主力、破格真结局稀有珍贵） */
function evaluateEnding(
  state: ComicRunState,
  cashBeforeClamp: number,
  riskTriggered: boolean,
  hadGambleOrMargin: boolean,
): EndingId | undefined {
  // ---- 1. 4 大败局（任意格立即触发） ----
  if (cashBeforeClamp <= 0 || state.cash <= 0) {
    const isLiquidation =
      state.flags.includes('margin_call') ||
      state.flags.includes('gamble_crash') ||
      riskTriggered ||
      (hadGambleOrMargin && (state.investStyle === 'yolo_a' || state.investStyle === 'ai_faith'));
    return isLiquidation ? 'liquidated_zero' : 'bankrupt_screw';
  }
  if (state.fomoCount >= 2) return 'algo_hijack';
  if (state.overworkCount >= 2) return 'burnout_icu';

  // ---- 2. 未满 AI 100% 继续推演（最多兜底 14 格防无限循环） ----
  if (state.aiProgress < 100 && state.stepIndex < 14) {
    return undefined;
  }

  // ---- 3. 4 大破格真结局（需明确组合条件，避免无脑压死世俗通关） ----
  if (state.world === 'w_cosmic') {
    return 'cosmic_beacon';
  }
  if (
    state.bodyForm !== 'carbon' &&
    !state.flags.includes('viral_route') &&
    !state.flags.includes('tycoon_route')
  ) {
    return 'non_carbon_ascension';
  }
  if (
    state.flags.includes('stealth_exit') &&
    state.annualExpense <= 42_000
  ) {
    return 'invisible_zero';
  }
  if (
    state.livingTier === 'hermit_valley' ||
    (state.livingTier === 'hometown' &&
      state.fomoCount === 0 &&
      state.overworkCount === 0 &&
      state.flags.includes('steady_route'))
  ) {
    return 'winter_hermit';
  }

  // ---- 4. 4 大世俗通关（主盘主力） ----
  if (
    state.cash >= 1_500_000 ||
    (state.cash >= 600_000 && state.cash >= state.config.initialCash * 2.0)
  ) {
    return 'new_era_tycoon';
  }
  if (state.flags.includes('viral_route')) {
    return 'viral_sleep_myth';
  }
  if (
    state.cash < state.annualExpense * 1.1 ||
    state.cash < state.config.initialCash * 0.25
  ) {
    return 'barely_crawled';
  }
  return 'era_survivor';
}

/**
 * 结算 1 格漫画（睡过 1 整年 + 结算自动卡或玩家 A/B 抉择），返回全新不可变状态。
 */
export function resolvePanelStep(
  state: ComicRunState,
  panel: ComicPanelDef,
  choiceIndex?: 0 | 1,
): ComicRunState {
  if (state.status === 'ended') return state;

  const nextStep = state.stepIndex + 1;
  const nextYear = state.year + 1;
  const marketRng = deriveStepRng(state.runSeed, nextStep, RNG_SALT.MARKET);
  const riskRng = deriveStepRng(state.runSeed, nextStep, RNG_SALT.RISK);
  const aiRng = deriveStepRng(state.runSeed, nextStep, RNG_SALT.AI_DRIFT);

  const loc = getLivingTier(state.livingTier);
  const invest = getInvestStyle(state.investStyle);
  const worldPreset = getWorldRegime(state.world);
  const presentation = resolvePanelPresentation(panel, state);
  const annualExpenseBefore = computeEffectiveAnnualExpense(state);

  // 1. 解析自动卡或抉择卡效果
  let activeEffects: PanelEffects = {};
  let chosenLabel: string | undefined;
  let outcomeBubble: string | undefined;
  let outcomeCaption: string | undefined;
  let finalSfx = presentation.sfx;
  let riskTriggered = false;
  let gambleResult: 'win' | 'lose' | undefined;
  let hadGamble = false;

  if (panel.choices) {
    const idx = choiceIndex ?? 0;
    const chosen = panel.choices[idx];
    chosenLabel = chosen.label;
    if (chosen.riskOutcome) {
      hadGamble = true;
      const effectiveChance = clamp(
        chosen.riskOutcome.chance - (invest.gambleBonus ?? 0),
        0.1,
        0.85,
      );
      if (riskRng() < effectiveChance) {
        riskTriggered = true;
        gambleResult = 'lose';
        activeEffects = chosen.riskOutcome.effects;
        outcomeBubble = chosen.riskOutcome.outcomeBubble;
        outcomeCaption = chosen.riskOutcome.outcomeCaption;
        if (chosen.riskOutcome.outcomeSfx) finalSfx = chosen.riskOutcome.outcomeSfx;
      } else {
        gambleResult = 'win';
        activeEffects = chosen.effects;
        outcomeBubble = chosen.outcomeBubble;
        outcomeCaption = chosen.outcomeCaption;
        if (chosen.outcomeSfx) finalSfx = chosen.outcomeSfx;
      }
    } else {
      activeEffects = chosen.effects;
      outcomeBubble = chosen.outcomeBubble;
      outcomeCaption = chosen.outcomeCaption;
      if (chosen.outcomeSfx) finalSfx = chosen.outcomeSfx;
    }
  } else if (panel.autoEffects) {
    activeEffects = panel.autoEffects;
  }

  // 2. 本年 AI 进度推进（基础世道流速 + 轻微波动 + 事件 AI 增减）
  const baseAiGain = Math.round(worldPreset.aiPerYear + (aiRng() - 0.35) * 3);
  const totalAiGain = baseAiGain + (activeEffects.aiDelta ?? 0);
  const nextAi = clamp(state.aiProgress + totalAiGain, 0, 100);

  // 3. 本年理财收益（透明年化 + 波动 + 科技热股 AI 同频 Beta）
  const shock = marketRng() + marketRng() - 1; // 三角分布 [-1, 1]
  const regimeStyleDelta = worldPreset.styleRateDelta[state.investStyle] ?? 0;
  let annualReturnRate =
    state.annualRate + regimeStyleDelta + shock * invest.annualVolatility;
  if (invest.aiCorrelated) {
    annualReturnRate += clamp((totalAiGain - 12) * 0.012, -0.14, 0.16);
  }
  annualReturnRate = clamp(annualReturnRate, -0.35, 0.48);

  const investCash = state.cash > 0 ? Math.round(state.cash * annualReturnRate) : 0;

  // 4. 本年生活开销（扣除当前年耗）
  const livingCash = -annualExpenseBefore;

  // 5. 事件直接现金收支（红利基金减免负向理财亏损三成）
  let cashWorking = state.cash + investCash + livingCash;
  const cashBeforeEvent = cashWorking;
  const negMult =
    panel.kind === 'event' ? (invest.negativeFinanceMult ?? 1.0) : 1.0;

  if (activeEffects.cashPercent !== undefined && cashWorking > 0) {
    const pct =
      activeEffects.cashPercent < 0
        ? activeEffects.cashPercent * negMult
        : activeEffects.cashPercent;
    cashWorking *= 1 + pct;
  }
  if (activeEffects.cashDelta !== undefined) {
    const delta =
      activeEffects.cashDelta < 0
        ? activeEffects.cashDelta * negMult
        : activeEffects.cashDelta;
    cashWorking += delta;
  }
  const eventCash = Math.round(cashWorking - cashBeforeEvent);
  const cashBeforeClamp = Math.round(cashWorking);
  const nextCash = Math.max(0, cashBeforeClamp);

  // 6. 更新住处、形态、理财、世道、年耗与 AI 降价潮
  let nextLivingTier = state.livingTier;
  let nextBaseAnnual =
    state.baseAnnualExpense * (1 + BASE_ANNUAL_INFLATION * loc.inflationSensitivity);
  let nextExpenseMult = state.expenseMult;
  let nextExpenseFlat = state.expenseFlat;
  let nextInvestStyle = state.investStyle;
  let nextAnnualRate = state.annualRate;
  let nextBodyForm = state.bodyForm;
  let nextWorld = state.world;
  let nextDoubaoRevealed = state.doubaoRevealed || Boolean(panel.revealsDoubao);
  let nextWorldStage =
    panel.worldStage !== undefined
      ? Math.max(state.worldStage, panel.worldStage)
      : state.worldStage;
  let nextDeflationStage = state.deflationStage;
  let deflationWave: 1 | 2 | undefined;
  const statusChips: string[] = [];

  if (activeEffects.expenseMultDelta !== undefined) {
    nextExpenseMult = clamp(nextExpenseMult * activeEffects.expenseMultDelta, 0.55, 1.45);
  }
  if (activeEffects.expenseFlatDelta !== undefined) {
    nextExpenseFlat = clamp(nextExpenseFlat + activeEffects.expenseFlatDelta, -15_000, 15_000);
  }
  if (activeEffects.annualRateDelta !== undefined) {
    nextAnnualRate = clamp(nextAnnualRate + activeEffects.annualRateDelta, -0.05, 0.22);
  }
  if (activeEffects.lockWorld && nextWorld === 'model_wars') {
    nextWorld = activeEffects.lockWorld;
    const wDisp = getWorldDisplay(nextWorld, nextDoubaoRevealed);
    statusChips.push(`${wDisp.icon} 世道：${wDisp.name}`);
  }
  if (activeEffects.livingTierChange && activeEffects.livingTierChange !== nextLivingTier) {
    nextLivingTier = activeEffects.livingTierChange;
    const newLoc = getLivingTier(nextLivingTier);
    const inflFactor = Math.pow(
      1 + BASE_ANNUAL_INFLATION * newLoc.inflationSensitivity,
      nextStep,
    );
    nextBaseAnnual =
      newLoc.annualExpense *
      inflFactor *
      getDeflationMultiplier(nextDeflationStage, newLoc.deflationBonus);
    statusChips.push(`${newLoc.icon} 搬入${newLoc.shortName}`);
  }
  if (activeEffects.investStyleChange && activeEffects.investStyleChange !== nextInvestStyle) {
    const oldBase = getInvestStyle(nextInvestStyle).baseAnnualRate;
    nextInvestStyle = activeEffects.investStyleChange;
    const newStyle = getInvestStyle(nextInvestStyle);
    nextAnnualRate = clamp(
      nextAnnualRate + (newStyle.baseAnnualRate - oldBase),
      -0.05,
      0.22,
    );
    statusChips.push(`${newStyle.icon} 改用${newStyle.shortName}`);
  }
  if (activeEffects.bodyFormChange && activeEffects.bodyFormChange !== nextBodyForm) {
    nextBodyForm = activeEffects.bodyFormChange;
    const form = getBodyForm(nextBodyForm);
    statusChips.push(`${form.icon} 获得${form.shortName}`);
  }

  // AI 降价潮（35% 第一波，70% 第二波）
  const activeLoc = getLivingTier(nextLivingTier);
  if (nextAi >= 35 && nextDeflationStage < 1) {
    nextDeflationStage = 1;
    deflationWave = 1;
    nextBaseAnnual *= Math.max(0.76, 1 - 0.18 * activeLoc.deflationBonus);
    statusChips.push('📉 第一波 AI 降价潮');
  } else if (nextAi >= 70 && nextDeflationStage < 2) {
    nextDeflationStage = 2;
    deflationWave = 2;
    nextBaseAnnual *= Math.max(0.72, 1 - 0.22 * activeLoc.deflationBonus);
    statusChips.push('📉 第二波 AI 降价潮');
  }

  const nextFomo = Math.max(0, state.fomoCount + (activeEffects.fomoDelta ?? 0));
  const nextOverwork = Math.max(0, state.overworkCount + (activeEffects.overworkDelta ?? 0));
  if (nextFomo > state.fomoCount) statusChips.push(`⚠️ 焦虑 ${nextFomo}/2`);
  if (nextOverwork > state.overworkCount) statusChips.push(`🩺 过劳 ${nextOverwork}/2`);

  const nextFlags = [...state.flags];
  if (activeEffects.addFlag && !nextFlags.includes(activeEffects.addFlag)) {
    nextFlags.push(activeEffects.addFlag);
  }
  const nextUsed = state.usedPanelIds.includes(panel.id)
    ? [...state.usedPanelIds]
    : [...state.usedPanelIds, panel.id];

  const provisional: ComicRunState = {
    ...state,
    stepIndex: nextStep,
    year: nextYear,
    cash: nextCash,
    baseAnnualExpense: Math.max(MIN_ANNUAL_EXPENSE, Math.round(nextBaseAnnual)),
    expenseMult: nextExpenseMult,
    expenseFlat: nextExpenseFlat,
    annualExpense: state.annualExpense,
    annualRate: Number(nextAnnualRate.toFixed(4)),
    livingTier: nextLivingTier,
    investStyle: nextInvestStyle,
    bodyForm: nextBodyForm,
    world: nextWorld,
    doubaoRevealed: nextDoubaoRevealed,
    worldStage: nextWorldStage,
    aiProgress: nextAi,
    deflationStage: nextDeflationStage,
    fomoCount: nextFomo,
    overworkCount: nextOverwork,
    flags: nextFlags,
    usedPanelIds: nextUsed,
    pendingPanelId: null,
  };

  const annualExpenseAfter = computeEffectiveAnnualExpense(provisional);
  provisional.annualExpense = annualExpenseAfter;

  const endingId = evaluateEnding(
    provisional,
    cashBeforeClamp,
    riskTriggered,
    hadGamble || nextFlags.includes('margin_call'),
  );

  const breakdown: AnnualCashBreakdown = {
    investCash,
    livingCash,
    eventCash,
    netCash: nextCash - state.cash,
    aiGain: nextAi - state.aiProgress,
    ...(deflationWave ? { deflationWave } : {}),
  };

  const entry: PanelHistoryEntry = {
    stepIndex: nextStep,
    year: nextYear,
    panelId: panel.id,
    imagePath: panel.imagePath,
    worldAtPanel: nextWorld,
    doubaoRevealedAtPanel: nextDoubaoRevealed,
    speaker: presentation.speaker,
    bubble: presentation.bubble,
    caption: presentation.caption,
    sfx: finalSfx,
    sfxColor: panel.sfxColor,
    isAlert: panel.isAlert,
    splashBanner: panel.splashBanner,
    chosenLabel,
    outcomeBubble,
    outcomeCaption,
    gambleResult,
    annualExpenseBefore,
    annualExpenseAfter,
    breakdown,
    cashAfter: nextCash,
    aiAfter: nextAi,
    statusChips,
  };

  return {
    ...provisional,
    history: [...state.history, entry],
    status: endingId ? 'ended' : 'running',
    endingId,
  };
}

/** 从已结束的 ComicRunState 构建单行本战报摘要 */
export function buildSimulationSummary(state: ComicRunState): SimulationSummary {
  const endingId: EndingId = state.endingId ?? 'bankrupt_screw';
  const ending = resolveEndingMeta(endingId, state.world, state.bodyForm);

  // 提炼 3 条最具戏剧张力的漫画名场面回顾
  const highlights: string[] = [];
  for (const h of state.history) {
    if (h.splashBanner) {
      highlights.push(`${h.year}年 · ${h.splashBanner.replace(/^⚡\s*/, '')}`);
    } else if (h.chosenLabel) {
      const tag =
        h.gambleResult === 'win'
          ? '（运气爆棚）'
          : h.gambleResult === 'lose'
            ? '（意外翻车）'
            : '';
      highlights.push(`${h.year}年 · 拍板「${h.chosenLabel}」${tag}`);
    } else if (Math.abs(h.breakdown.eventCash) >= 18_000) {
      highlights.push(
        `${h.year}年 · ${h.caption.slice(0, 18)}…（${formatWan(h.breakdown.eventCash, true)}）`,
      );
    }
  }

  return {
    ending,
    nickname: state.config.nickname,
    initialCash: state.config.initialCash,
    finalCash: state.cash,
    sleptYears: state.stepIndex,
    endYear: state.year,
    staticSleepYears: state.staticSleepYears,
    staticWakeYear: state.staticWakeYear,
    finalAi: state.aiProgress,
    world: state.world,
    doubaoRevealed: state.doubaoRevealed,
    bodyForm: state.bodyForm,
    finalLocation: state.livingTier,
    investStyle: state.investStyle,
    panelCount: state.history.length,
    highlights: highlights.slice(0, 3),
  };
}
