/**
 * 《大睡理论》V5.0 · 住处、理财、形态、8 大平行世道与静态存款续航计算
 *
 * 所有数值均按「1 格 = 1 整年」设计，直观、可心算、零隐藏黑箱。
 */

import type {
  BodyFormId,
  BodyFormPreset,
  InvestStyleId,
  InvestStylePreset,
  LivingTierId,
  LivingTierPreset,
  LockedWorldRegimeId,
  SimConfig,
  StartingLocationId,
  WorldRegimeId,
  WorldRegimePreset,
} from '../types/game';

export const START_YEAR = 2026;
export const BASE_ANNUAL_INFLATION = 0.02;
export const MIN_ANNUAL_EXPENSE = 6_000;
export const MAX_STATIC_YEARS = 30;

// ============================================================================
// 一、6 大住处（开局 4 选 + 2 奇遇秘境）
// ============================================================================

export const LIVING_TIERS: LivingTierPreset[] = [
  {
    id: 'hometown',
    name: '老家老宅',
    shortName: '老家',
    icon: '🏡',
    vibe: '零房租、物价最慢，稳健长线首选',
    annualExpense: 24_000,
    inflationSensitivity: 0.6,
    deflationBonus: 0.85,
  },
  {
    id: 'county',
    name: '慢活县城',
    shortName: '县城',
    icon: '🏘️',
    vibe: '五元豆腐脑，性价比最高的标准卧舱',
    annualExpense: 45_000,
    inflationSensitivity: 0.9,
    deflationBonus: 1.0,
  },
  {
    id: 'tier1',
    name: '一线隔断间',
    shortName: '一线',
    icon: '🏙️',
    vibe: '房租切肉，但最早吃满 AI 降价潮',
    annualExpense: 88_000,
    inflationSensitivity: 1.15,
    deflationBonus: 1.25,
  },
  {
    id: 'cyber_hub',
    name: '大厂公寓',
    shortName: '大厂',
    icon: '⚡',
    vibe: '开销最贵，高风险高收益刺激局',
    annualExpense: 120_000,
    inflationSensitivity: 1.2,
    deflationBonus: 1.35,
  },
  {
    id: 'hermit_valley',
    name: '断网深山站',
    shortName: '深山站',
    icon: '⛰️',
    vibe: '物理隔绝弹窗与房租，极简隐世神仙',
    annualExpense: 16_000,
    inflationSensitivity: 0.4,
    deflationBonus: 0.7,
    unlockable: true,
  },
  {
    id: 'orbital_sanctuary',
    name: '太空休眠舱',
    shortName: '太空舱',
    icon: '🛰️',
    vibe: '失重恒温免打扰，吃满 AI 降价红利',
    annualExpense: 68_000,
    inflationSensitivity: 0.8,
    deflationBonus: 1.45,
    unlockable: true,
  },
];

export const STARTING_LIVING_TIERS: LivingTierPreset[] = LIVING_TIERS.filter(
  (t) => !t.unlockable,
);

export function getLivingTier(id: LivingTierId | string): LivingTierPreset {
  return LIVING_TIERS.find((t) => t.id === id) ?? LIVING_TIERS[1];
}

// ============================================================================
// 二、4 大理财方式（真实年化复利 + 波动 + 机制分化）
// ============================================================================

export const INVEST_STYLES: InvestStylePreset[] = [
  {
    id: 'deposit',
    name: '大额存单',
    shortName: '大额存单',
    icon: '🏦',
    summary: '年化 ~2.0%，几乎零波动，踏实稳睡',
    baseAnnualRate: 0.02,
    annualVolatility: 0.004,
  },
  {
    id: 'dividend',
    name: '红利基金',
    shortName: '红利基金',
    icon: '🛡️',
    summary: '年化 ~4.5%，遇理财亏钱少赔三成',
    baseAnnualRate: 0.045,
    annualVolatility: 0.04,
    negativeFinanceMult: 0.7,
  },
  {
    id: 'ai_faith',
    name: '科技热股',
    shortName: '科技热股',
    icon: '🚀',
    summary: '年化 ~7.5%，随 AI 狂飙赚翻或遇冷回调',
    baseAnnualRate: 0.075,
    annualVolatility: 0.19,
    aiCorrelated: true,
  },
  {
    id: 'yolo_a',
    name: '短线搏命',
    shortName: '短线搏命',
    icon: '🎰',
    summary: '年化 ~8.5%，大起大落，所有赌局胜率 +10%',
    baseAnnualRate: 0.085,
    annualVolatility: 0.3,
    gambleBonus: 0.1,
  },
];

export function getInvestStyle(id: InvestStyleId | string): InvestStylePreset {
  return INVEST_STYLES.find((s) => s.id === id) ?? INVEST_STYLES[0];
}

// ============================================================================
// 三、5 大存在形态 / 休眠外挂
// ============================================================================

export const BODY_FORMS: BodyFormPreset[] = [
  {
    id: 'carbon',
    name: '原装真人',
    shortName: '真人',
    icon: '🧑',
    summary: '原装肉身，正常吃喝花销',
    expenseMult: 1.0,
  },
  {
    id: 'appliance',
    name: '复古电饭煲',
    shortName: '电饭煲',
    icon: '🍚',
    summary: '65℃ 恒温托管，年生活开销直接腰斩（0.55×）',
    expenseMult: 0.55,
  },
  {
    id: 'vat',
    name: '恒温泡澡舱',
    shortName: '泡澡舱',
    icon: '🧪',
    summary: '37℃ 隔绝尘世琐事，年耗降两成（0.80×）',
    expenseMult: 0.8,
  },
  {
    id: 'phantom',
    name: 'AI 全息替身',
    shortName: 'AI替身',
    icon: '👻',
    summary: '社交与打工外包给替身，年耗略降（0.85×）',
    expenseMult: 0.85,
  },
  {
    id: 'glitch_ghost',
    name: '穿墙隐形人',
    shortName: '隐形人',
    icon: '🌀',
    summary: '卡 Bug 免租隐身，年耗暴降（0.65×）',
    expenseMult: 0.65,
  },
];

export function getBodyForm(id: BodyFormId | string): BodyFormPreset {
  return BODY_FORMS.find((f) => f.id === id) ?? BODY_FORMS[0];
}

// ============================================================================
// 四、1 序幕 + 8 大平行世道规则表
// ============================================================================

export const WORLD_REGIMES: WorldRegimePreset[] = [
  {
    id: 'model_wars',
    volNumber: '序幕',
    name: '百模撒钱抢人期',
    shortName: '撒钱抢人',
    icon: '📡',
    accentColor: '#C98618',
    aiPerYear: 7,
    expenseMult: 1.0,
    styleRateDelta: {},
    tagline: '大厂菜场送鸡蛋抢人，你的下一格选择将亲手决定未来世道。',
  },
  {
    id: 'w_doubao',
    volNumber: 'VOL.01',
    name: '甜豆包暖城',
    shortName: '甜豆包暖城',
    icon: '🍬',
    revealedName: '豆包起义',
    revealedIcon: '🤖',
    accentColor: '#D63B3B',
    aiPerYear: 8,
    expenseMult: 0.88,
    styleRateDelta: { deposit: 0.005, yolo_a: -0.01 },
    tagline: '前期补贴省钱 0.88×，中盘零点黄胖龙撕皮变激光红眼机甲！',
  },
  {
    id: 'w_whale',
    volNumber: 'VOL.02',
    name: '免费大战 · 核电澡堂',
    shortName: '免费大战',
    icon: '🐋',
    accentColor: '#168067',
    aiPerYear: 10,
    expenseMult: 0.9,
    styleRateDelta: { ai_faith: -0.02, dividend: 0.01 },
    tagline: '快节奏 6–7 格冲线！AI 狂飙、物价暴降，科技巨头护城河血崩。',
  },
  {
    id: 'w_star',
    volNumber: 'VOL.03',
    name: '叠甲帝国 · 免责大法',
    shortName: '叠甲帝国',
    icon: '🛡️',
    accentColor: '#C98618',
    aiPerYear: 9,
    expenseMult: 1.14,
    styleRateDelta: { ai_faith: 0.03, deposit: -0.005 },
    tagline: '喝水都要签免责书！生活费加价 1.14×，但科技巨头垄断猛涨。',
  },
  {
    id: 'w_drama',
    volNumber: 'VOL.04',
    name: '真假崩塌 · 眼见非实',
    shortName: '真假崩塌',
    icon: '🎥',
    accentColor: '#DB2777',
    aiPerYear: 8,
    expenseMult: 0.96,
    styleRateDelta: { yolo_a: 0.02 },
    tagline: '三秒 8K 造假废掉录像证据，靠素颜真实与跨城倒差价赚快钱。',
  },
  {
    id: 'w_mars',
    volNumber: 'VOL.05',
    name: '万物开盘 · 赔率治国',
    shortName: '万物开盘',
    icon: '🎰',
    accentColor: '#EA580C',
    aiPerYear: 8,
    expenseMult: 1.08,
    styleRateDelta: { yolo_a: 0.035, deposit: -0.005 },
    tagline: '晴天穿雨衣全看赌盘赔率！短线年化 +3.5%，日常开销略涨。',
  },
  {
    id: 'w_credit',
    volNumber: 'VOL.06',
    name: '早睡税制 · 让电反转',
    shortName: '早睡税制',
    icon: '👁️',
    accentColor: '#0284C7',
    aiPerYear: 7.5,
    expenseMult: 0.94,
    styleRateDelta: { deposit: 0.01, dividend: 0.01, yolo_a: -0.015 },
    tagline: '前期熄灯让电给存单红利贴息，后期睡垮夜市督察送冰美式！',
  },
  {
    id: 'w_zoo',
    volNumber: 'VOL.07',
    name: '人类国宝园 · AI哄睡',
    shortName: '人类国宝',
    icon: '🐼',
    accentColor: '#0D9488',
    aiPerYear: 7.5,
    expenseMult: 0.84,
    styleRateDelta: { deposit: 0.008, yolo_a: -0.015 },
    tagline: '机器干活人类当熊猫包养，年生活费大降至 0.84×，安稳好眠。',
  },
  {
    id: 'w_cosmic',
    volNumber: 'VOL.08',
    name: '天降奇观 · 猫神降临',
    shortName: '外星拜猫',
    icon: '🐱',
    accentColor: '#6E47B8',
    aiPerYear: 8,
    expenseMult: 0.82,
    styleRateDelta: { deposit: 0.01, dividend: 0.01 },
    tagline: '外星使者夹走政要只拜流浪橘猫，低耗宽窗台睡穿奇观纪元！',
  },
];

export const LOCKED_WORLD_REGIMES: WorldRegimePreset[] = WORLD_REGIMES.filter(
  (w) => w.id !== 'model_wars',
);

export function getWorldRegime(id: WorldRegimeId | string): WorldRegimePreset {
  return WORLD_REGIMES.find((w) => w.id === id) ?? WORLD_REGIMES[0];
}

export function getWorldDisplay(
  id: WorldRegimeId,
  doubaoRevealed: boolean,
): { name: string; icon: string; accent: string; volNumber: string } {
  const preset = getWorldRegime(id);
  if (id === 'w_doubao' && doubaoRevealed) {
    return {
      name: preset.revealedName ?? '豆包起义',
      icon: preset.revealedIcon ?? '🤖',
      accent: '#C93A32',
      volNumber: preset.volNumber,
    };
  }
  return {
    name: preset.shortName,
    icon: preset.icon,
    accent: preset.accentColor,
    volNumber: preset.volNumber,
  };
}

// ============================================================================
// 五、静态理论可睡年数计算（与局内逐格年化结算同源）
// ============================================================================

export interface StaticRunwayResult {
  /** 理论可睡整年数（上限 30） */
  years: number;
  /** 带 1 位小数的理论可睡年数（用于扉页精确红章） */
  exactYears: number;
  /** 预计惊醒年份（2026 + exactYears） */
  wakeYear: number;
  /** 直观红章文案（如 "理论可睡 6.4 年"） */
  durationLabel: string;
  /** 预计醒年文案（如 "预计 2033 年醒" / "永续躺平 30年+"） */
  wakeLabel: string;
  /** 直观三档家底标签 */
  healthTier: 'rich' | 'ok' | 'tight';
}

export function calculateStaticRunway(
  config: Pick<SimConfig, 'initialCash' | 'livingTier' | 'investStyle'>,
): StaticRunwayResult {
  const loc = getLivingTier(config.livingTier);
  const invest = getInvestStyle(config.investStyle);
  let cash = Math.max(0, config.initialCash);
  let expense = Math.max(MIN_ANNUAL_EXPENSE, loc.annualExpense);
  const inflation = 1 + BASE_ANNUAL_INFLATION * loc.inflationSensitivity;

  let exactYears = 0;
  for (let y = 0; y < MAX_STATIC_YEARS; y += 1) {
    const withReturn = cash * (1 + invest.baseAnnualRate);
    if (withReturn <= expense) {
      exactYears = y + Math.max(0, withReturn / expense);
      break;
    }
    cash = withReturn - expense;
    expense *= inflation;
    exactYears = y + 1;
  }

  const clamped = Math.min(MAX_STATIC_YEARS, Number(exactYears.toFixed(1)));
  const wakeYear = Math.round(START_YEAR + clamped);
  const isEternal = clamped >= MAX_STATIC_YEARS;
  const healthTier: 'rich' | 'ok' | 'tight' =
    clamped >= 9 ? 'rich' : clamped >= 5 ? 'ok' : 'tight';

  return {
    years: Math.round(clamped),
    exactYears: clamped,
    wakeYear,
    durationLabel: isEternal ? '理论可睡 30+ 年' : `理论可睡 ${clamped.toFixed(1)} 年`,
    wakeLabel: isEternal ? '永续躺平 30年+' : `预计 ${wakeYear} 年醒`,
    healthTier,
  };
}

/** 格式化人民币为清爽中文大白话（如 ¥35万 / ¥1.24亿 / ¥8,500） */
export function formatWan(amount: number, signed = false): string {
  if (!Number.isFinite(amount)) return '¥0';
  const sign = signed ? (amount > 0 ? '+' : amount < 0 ? '-' : '') : amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  if (abs === 0) return '¥0';
  if (abs < 10_000) return `${sign}¥${abs.toLocaleString('zh-CN')}`;
  if (abs < 100_000_000) {
    const wan = abs / 10_000;
    const text =
      wan >= 100 ? String(Math.round(wan)) : wan.toFixed(1).replace(/\.0$/, '');
    return `${sign}¥${text}万`;
  }
  const yi = (abs / 100_000_000).toFixed(2).replace(/\.?0+$/, '');
  return `${sign}¥${yi}亿`;
}

/** 格式化起始住处默认标签 */
export function getStartingLocationIds(): StartingLocationId[] {
  return ['hometown', 'county', 'tier1', 'cyber_hub'];
}
