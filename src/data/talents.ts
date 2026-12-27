/**
 * 《大睡理论模拟器》V4.1 · 12 枚开局睡前天赋（3 选 1 构建差异化 Build）
 *
 * 设计原则：
 * 1. 每枚天赋均为零品牌、大白话、一眼看懂的真实数值/机制词条；
 * 2. 开局摇人设时随机抽 3 枚供玩家 1 键切换，直接作用于静态续航预估与整局推演；
 * 3. `talentId` 为可选字段，缺省时完全等价于无天赋基线，保证老存档与历史单测兼容。
 */

import type { StartingTalent, TalentId } from '../types/game';

export const STARTING_TALENTS: StartingTalent[] = [
  {
    id: 'coupon_hoarder',
    name: '拼单囤货王',
    icon: '🛒',
    summary: '月耗 -10%，搬家费半价',
    expenseMult: 0.9,
    relocationFeeMult: 0.5,
  },
  {
    id: 'lucky_cat',
    name: '锦鲤体质',
    icon: '🍀',
    summary: '拼运气胜率 +15%，外快收益 +6%',
    gambleBonus: 0.15,
    sideIncomeMult: 1.06,
  },
  {
    id: 'iron_nerves',
    name: '钝感大心脏',
    icon: '🪨',
    summary: '抵消首次焦虑踩坑，外快 -10%',
    ignoreFirstFomo: true,
    sideIncomeMult: 0.9,
  },
  {
    id: 'zero_social',
    name: '社恐隐形人',
    icon: '🥷',
    summary: '开局极低调，每月存在感持续下降',
    initialVisibilityDelta: -20,
    visibilityDriftPerQuarter: -3,
  },
  {
    id: 'spotlight_magnet',
    name: '热搜显眼包',
    icon: '📣',
    summary: '开局高曝光，风口与外快 +20%',
    initialVisibilityDelta: 25,
    sideIncomeMult: 1.2,
  },
  {
    id: 'insider_ear',
    name: '圈内顺风耳',
    icon: '📡',
    summary: 'AI 进度加快 12%，外快收益 +12%',
    aiSpeedMult: 1.12,
    sideIncomeMult: 1.12,
  },
  {
    id: 'brick_phone',
    name: '老人机防骗王',
    icon: '📟',
    summary: '开局多带 2 万，金融赔钱减免 25%',
    initialCashDelta: 20_000,
    negativeFinanceMult: 0.75,
  },
  {
    id: 'flea_market_king',
    name: '二手淘货王',
    icon: '📦',
    summary: '月开销固定 -¥400，零工外快 +8%',
    permExpenseDelta: -400,
    sideIncomeMult: 1.08,
  },
  {
    id: 'dividend_uncle',
    name: '吃息老克勒',
    icon: '🏦',
    summary: '理财基础年化 +1.2%，拼运气 -5%',
    annualRateDelta: 0.012,
    gambleBonus: -0.05,
  },
  {
    id: 'cat_whisperer',
    name: '猫派顺风耳',
    icon: '🐱',
    summary: '月耗 -4%，更容易撞进隐藏奇观',
    initialAnomalyDelta: 18,
    expenseMult: 0.96,
  },
  {
    id: 'freebie_hunter',
    name: '薅羊毛宗师',
    icon: '🥚',
    summary: '开局多带 3 万，降价潮多省 15%',
    initialCashDelta: 30_000,
    deflationBonusMult: 1.15,
  },
  {
    id: 'minimalist_monk',
    name: '断舍离大师',
    icon: '🧘',
    summary: '物价涨幅减半、月耗 -8%，外快 -15%',
    inflationMult: 0.5,
    expenseMult: 0.92,
    sideIncomeMult: 0.85,
  },
];

export const STARTING_TALENT_MAP: Record<TalentId, StartingTalent> = Object.fromEntries(
  STARTING_TALENTS.map((talent) => [talent.id, talent]),
) as Record<TalentId, StartingTalent>;

export function getStartingTalent(id?: TalentId): StartingTalent | undefined {
  if (!id) return undefined;
  return STARTING_TALENT_MAP[id];
}

/** 随机不放回抽取 3 枚开局候选天赋（供首页 3 选 1 切换） */
export function drawTalentChoices(
  count = 3,
  rng: () => number = Math.random,
): TalentId[] {
  const pool = STARTING_TALENTS.map((t) => t.id);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, Math.min(count, pool.length));
}
