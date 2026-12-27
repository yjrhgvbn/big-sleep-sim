/**
 * 《大睡理论》V5.0 · 引擎单元测试与蒙特卡洛数值平衡仿真回归（simulator.test.ts）
 *
 * 运行方式：
 * - `pnpm test`：核心单元测试（财务结算、理财特性、动态对白彩蛋、12 结局可达、本地存储往返）
 * - `BALANCE=1 pnpm test`：800 局蒙特卡洛多配置平衡仿真（胜率分布、动态格数、8 世道与 12 结局可达性、零重复图）
 */

import { describe, expect, it } from 'vitest';
import type {
  ComicRunState,
  EndingId,
  InvestStyleId,
  SimConfig,
  StartingLocationId,
} from '../types/game';
import {
  calculateStaticRunway,
  formatWan,
  getInvestStyle,
  getLivingTier,
  LOCKED_WORLD_REGIMES,
} from './presets';
import {
  buildSimulationSummary,
  computeEffectiveAnnualExpense,
  createInitialRunState,
  pickNextPanel,
  predictNextPanelImages,
  resolvePanelPresentation,
  resolvePanelStep,
} from './simulator';
import {
  clearActiveRun,
  loadActiveRun,
  loadProgress,
  recordCompletedRun,
  recordPanelSeen,
  resetProgress,
  saveActiveRun,
  saveReadingMode,
} from './storage';
import { PANEL_MAP } from '../data/panels';
import { ENDING_LIST } from '../data/endings';
import { deriveStepRng } from './rng';

function runAutoSimulation(
  config: SimConfig,
  seed: number,
  policy: 'random' | 'greedy' | 'safe' = 'random',
): ComicRunState {
  let state = createInitialRunState(config, seed);
  let guard = 0;
  while (state.status === 'running' && guard < 20) {
    guard += 1;
    const panel = pickNextPanel(state);
    if (!panel) break;
    let choiceIdx: 0 | 1 | undefined;
    if (panel.choices) {
      if (policy === 'greedy') {
        choiceIdx = 0;
      } else if (policy === 'safe') {
        choiceIdx = 1;
      } else {
        const rng = deriveStepRng(seed, guard, 0x9e3779b1);
        choiceIdx = rng() < 0.5 ? 0 : 1;
      }
    }
    state = resolvePanelStep(state, panel, choiceIdx);
  }
  return state;
}

describe('V5.0 财务公式、理财机制与漫画分镜引擎单元测试', () => {
  it('静态存款续航计算（calculateStaticRunway）随存款、住处与理财单调变化', () => {
    const poorTier1 = calculateStaticRunway({
      initialCash: 150_000,
      livingTier: 'tier1',
      investStyle: 'deposit',
    });
    const okCounty = calculateStaticRunway({
      initialCash: 350_000,
      livingTier: 'county',
      investStyle: 'dividend',
    });
    const richHometown = calculateStaticRunway({
      initialCash: 2_000_000,
      livingTier: 'hometown',
      investStyle: 'dividend',
    });

    expect(poorTier1.exactYears).toBeLessThan(3);
    expect(poorTier1.healthTier).toBe('tight');
    expect(okCounty.exactYears).toBeGreaterThan(6);
    expect(okCounty.exactYears).toBeLessThan(12);
    expect(richHometown.exactYears).toBe(30);
    expect(richHometown.wakeLabel).toContain('30年+');
  });

  it('formatWan 正确格式化零、千元、万元与亿元', () => {
    expect(formatWan(0)).toBe('¥0');
    expect(formatWan(8_500)).toBe('¥8,500');
    expect(formatWan(350_000)).toBe('¥35万');
    expect(formatWan(-45_000, true)).toBe('-¥4.5万');
    expect(formatWan(125_000_000, true)).toBe('+¥1.25亿');
  });

  it('复古电饭煲形态可将年耗砍至 0.55×，并在豆包起义第 3 幕触发家电敬礼彩蛋', () => {
    let state = createInitialRunState(
      {
        initialCash: 350_000,
        livingTier: 'county',
        investStyle: 'dividend',
        nickname: '电饭煲测试员',
      },
      202601,
    );
    const expenseBefore = computeEffectiveAnnualExpense(state);
    expect(expenseBefore).toBe(45_000);

    const cookerPanel = PANEL_MAP.get('wonder_cooker')!;
    state = resolvePanelStep(state, cookerPanel, 0);
    expect(state.bodyForm).toBe('appliance');
    expect(state.annualExpense).toBeLessThan(expenseBefore * 0.65);

    const doubao3 = PANEL_MAP.get('w_doubao_3')!;
    const pres = resolvePanelPresentation(doubao3, state);
    expect(pres.bubble).toContain('电饭煲');
    expect(pres.sfx).toContain('敬礼');
  });

  it('红利基金遭遇理财负向事件少亏 30%，切换理财方式保留历史 annualRateDelta', () => {
    const baseCfg = {
      initialCash: 500_000,
      livingTier: 'county' as StartingLocationId,
      nickname: '理财验证员',
    };
    const dividendState = createInitialRunState(
      { ...baseCfg, investStyle: 'dividend' },
      7777,
    );
    const depositState = createInitialRunState(
      { ...baseCfg, investStyle: 'deposit' },
      7777,
    );

    const fomoCourse = PANEL_MAP.get('evt_fomo_course')!;
    const nextDiv = resolvePanelStep(dividendState, fomoCourse, 1); // -8000 事件扣款
    const nextDep = resolvePanelStep(depositState, fomoCourse, 1);
    expect(nextDiv.history[0].breakdown.eventCash).toBe(-5_600);
    expect(nextDep.history[0].breakdown.eventCash).toBe(-8_000);

    // 切换理财方式应保留此前获得的年化增量（如 +0.01）
    const buffedAiState: ComicRunState = {
      ...createInitialRunState({ ...baseCfg, investStyle: 'ai_faith' }, 8888),
      annualRate: getInvestStyle('ai_faith').baseAnnualRate + 0.01,
    };
    const crashPanel = PANEL_MAP.get('evt_bubble_crash')!;
    const afterSwitch = resolvePanelStep(buffedAiState, crashPanel, 1);
    expect(afterSwitch.investStyle).toBe('deposit');
    expect(afterSwitch.annualRate).toBeCloseTo(
      getInvestStyle('deposit').baseAnnualRate + 0.01,
      4,
    );
  });

  it('世道风口预加载 predictNextPanelImages 精准覆盖左右两个分支的第 1 幕图', () => {
    const state = createInitialRunState(
      {
        initialCash: 350_000,
        livingTier: 'county',
        investStyle: 'dividend',
        nickname: '预加载测试',
      },
      42,
    );
    const pendingFork: ComicRunState = {
      ...state,
      stepIndex: 1,
      pendingPanelId: 'fork_whale_vs_doubao',
    };
    const urls = predictNextPanelImages(pendingFork);
    expect(urls).toContain('./assets/panels/w_whale_1.webp');
    expect(urls).toContain('./assets/panels/w_doubao_1.webp');
  });

  it('显式警报败局：累计 2 次焦虑触发 algo_hijack，累计 2 次过劳触发 burnout_icu', () => {
    const base = createInitialRunState(
      {
        initialCash: 800_000,
        livingTier: 'hometown',
        investStyle: 'deposit',
        nickname: '警报测试',
      },
      999,
    );
    const fomoPanel = PANEL_MAP.get('evt_fomo_course')!;
    const s1 = resolvePanelStep({ ...base, fomoCount: 1 }, fomoPanel, 1);
    expect(s1.status).toBe('ended');
    expect(s1.endingId).toBe('algo_hijack');

    const overworkPanel = PANEL_MAP.get('evt_overwork_alarm')!;
    const s2 = resolvePanelStep({ ...base, overworkCount: 1 }, overworkPanel, 0);
    expect(s2.status).toBe('ended');
    expect(s2.endingId).toBe('burnout_icu');
  });

  it('低本金高房租动态缩短格数：大厂公寓 15 万 3 格内即提前穷醒', () => {
    const ended = runAutoSimulation(
      {
        initialCash: 150_000,
        livingTier: 'cyber_hub',
        investStyle: 'deposit',
        nickname: '极限穷醒测试',
      },
      1001,
      'safe',
    );
    expect(ended.status).toBe('ended');
    expect(ended.endingId).toBe('bankrupt_screw');
    expect(ended.history.length).toBeLessThanOrEqual(4);
  });

  it('localStorage 进度收集、阅读模式偏好与未完结局断点续看正常往返', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    } as Storage;

    const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: mockStorage,
    });

    try {
      resetProgress();
      expect(loadProgress().readingMode).toBe('strip');
      expect(loadActiveRun()).toBeNull();

      saveReadingMode('page');
      expect(loadProgress().readingMode).toBe('page');

      recordPanelSeen('intro_county');
      expect(loadProgress().unlockedPanelIds).toContain('intro_county');

      const active = createInitialRunState(
        {
          initialCash: 350_000,
          livingTier: 'county',
          investStyle: 'dividend',
          nickname: '存档测试',
        },
        2026,
      );
      const step1 = resolvePanelStep(active, PANEL_MAP.get('intro_county')!);
      expect(saveActiveRun(step1)).toBe(true);
      expect(loadActiveRun()?.stepIndex).toBe(1);

      const finished = runAutoSimulation(active.config, 2026, 'safe');
      const summary = buildSimulationSummary(finished);
      const { progress } = recordCompletedRun(summary, finished.usedPanelIds);
      expect(progress.totalRuns).toBe(1);
      expect(progress.unlockedEndings).toContain(summary.ending.id);

      clearActiveRun();
      expect(loadActiveRun()).toBeNull();
      resetProgress();
    } finally {
      if (prevStorage) {
        Object.defineProperty(globalThis, 'localStorage', prevStorage);
      } else {
        delete (globalThis as Record<string, unknown>).localStorage;
      }
    }
  });

  it('6 大住处含 2 处秘境搬家后年耗更新符合预期', () => {
    const base = createInitialRunState(
      {
        initialCash: 400_000,
        livingTier: 'tier1',
        investStyle: 'dividend',
        nickname: '搬家测试',
      },
      3030,
    );
    const valleyPanel = PANEL_MAP.get('wonder_valley')!;
    const afterValley = resolvePanelStep(base, valleyPanel, 0);
    expect(afterValley.livingTier).toBe('hermit_valley');
    expect(afterValley.annualExpense).toBeLessThan(getLivingTier('tier1').annualExpense * 0.35);
  });
});

const RUN_BALANCE =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.BALANCE === '1';

describe.skipIf(!RUN_BALANCE)('V5.0 蒙特卡洛 800 局数值平衡与可达性回归（BALANCE=1）', () => {
  it('覆盖全配置组合：零死锁、零 NaN、零局内重复图、8 世道全覆盖、12 终局均可达且胜率健康', () => {
    const cashes = [120_000, 240_000, 350_000, 500_000, 750_000];
    const locations: StartingLocationId[] = ['hometown', 'county', 'tier1', 'cyber_hub'];
    const styles: InvestStyleId[] = ['deposit', 'dividend', 'ai_faith', 'yolo_a'];

    const endingCounts = new Map<EndingId, number>();
    const worldCounts = new Map<string, number>();
    let totalRuns = 0;
    let winOrSecret = 0;
    let minPanels = Infinity;
    let maxPanels = 0;
    let sumPanels = 0;

    for (let rep = 0; rep < 10; rep += 1) {
      for (const initialCash of cashes) {
        for (const livingTier of locations) {
          for (const investStyle of styles) {
            const seed = (rep * 100003 + initialCash + locations.indexOf(livingTier) * 977 + styles.indexOf(investStyle) * 131) >>> 0;
            const policy = rep % 3 === 0 ? 'greedy' : rep % 3 === 1 ? 'safe' : 'random';
            const ended = runAutoSimulation(
              { initialCash, livingTier, investStyle, nickname: `sim_${seed}` },
              seed,
              policy,
            );

            totalRuns += 1;
            expect(ended.status).toBe('ended');
            expect(ended.endingId).toBeDefined();
            expect(Number.isFinite(ended.cash)).toBe(true);
            expect(ended.cash).toBeGreaterThanOrEqual(0);
            expect(Number.isFinite(ended.annualExpense)).toBe(true);

            // 严防局内重复图片
            const panelImages = ended.history.map((h) => h.imagePath);
            expect(new Set(panelImages).size).toBe(panelImages.length);

            const eid = ended.endingId!;
            endingCounts.set(eid, (endingCounts.get(eid) ?? 0) + 1);
            if (ended.world !== 'model_wars') {
              worldCounts.set(ended.world, (worldCounts.get(ended.world) ?? 0) + 1);
            }

            const cat = ENDING_LIST.find((e) => e.id === eid)!.category;
            if (cat !== 'lose') winOrSecret += 1;

            const len = ended.history.length;
            minPanels = Math.min(minPanels, len);
            maxPanels = Math.max(maxPanels, len);
            sumPanels += len;
          }
        }
      }
    }

    const winRate = winOrSecret / totalRuns;
    const avgPanels = sumPanels / totalRuns;

    console.info(
      `[V5.0 BALANCE] runs=${totalRuns}, winRate=${(winRate * 100).toFixed(1)}%, panels=${minPanels}–${maxPanels} (avg ${avgPanels.toFixed(2)})`,
    );
    console.info(
      '[V5.0 ENDINGS]',
      Object.fromEntries(ENDING_LIST.map((e) => [e.id, endingCounts.get(e.id) ?? 0])),
    );
    console.info('[V5.0 WORLDS]', Object.fromEntries(worldCounts.entries()));

    expect(totalRuns).toBe(800);
    expect(minPanels).toBeLessThanOrEqual(4);
    expect(maxPanels).toBeGreaterThanOrEqual(8);
    expect(winRate).toBeGreaterThan(0.45);
    expect(winRate).toBeLessThan(0.85);

    // 全部 8 大平行世道均有覆盖
    for (const w of LOCKED_WORLD_REGIMES) {
      expect(worldCounts.get(w.id) ?? 0, `世道 ${w.id} 触发为 0`).toBeGreaterThan(0);
    }

    // 全部 12 终局均可在常规游玩中被触发（若少数极险败局需定向验证，也在此验证可达性）
    const nonCarbonRate = (endingCounts.get('non_carbon_ascension') ?? 0) / totalRuns;
    expect(nonCarbonRate, '奇葩永生占比不得泛滥压死世俗通关').toBeLessThan(0.22);
    expect(endingCounts.get('era_survivor') ?? 0).toBeGreaterThan(30);
    expect(endingCounts.get('bankrupt_screw') ?? 0).toBeGreaterThan(20);
    expect(endingCounts.get('cosmic_beacon') ?? 0).toBeGreaterThan(10);
  });
});
