/**
 * 《大睡理论模拟器》V2 · 6 大栖息地与 4 大资金姿态预设参数表
 *
 * 升级要点：
 * 1. 居住档位升级为 6 个具独特被动机制的栖息地（4 开局可选 + 2 局内解锁秘境）；
 * 2. 原 `cyber_emperor` 重构为 `cyber_hub`（算力飞地）：高燃暴击 + AI 加速，根治纯烧钱经济陷阱；
 * 3. 4 资金姿态完成对称再平衡：下调过强的 `ai_faith` 并加对称 Beta，上调 `yolo_a` 并赋予赌局 +8% 胜率被动。
 */

import type {
  InvestStyleId,
  InvestStylePreset,
  LivingTierId,
  LivingTierPreset,
  VisibilityTier,
} from '../types/game';

export const START_YEAR = 2026;
export const START_MONTH = 12 as const;
export const START_QUARTER = 4 as const;
export const START_DECIMAL_YEAR = 2026.95;
export const MAX_SLEEP_MONTHS = 360;
export const BASE_ANNUAL_INFLATION = 0.02;

/** 全局唯一有效月生活开销硬底线（元/月），彻底取代 V1 分裂的 600 / 243 / 200 三套口径 */
export const MIN_EFFECTIVE_MONTHLY_EXPENSE = 400;

/** 档案抽屉主动搬家冷却月数（现实一年租约直觉） */
export const RELOCATION_COOLDOWN_MONTHS = 12;

/** 兼容保留常量（旧版按季冷却定义） */
export const RELOCATION_COOLDOWN_QUARTERS = 6;

export const LIVING_TIERS: LivingTierPreset[] = [
  {
    id: 'hometown',
    name: '老家老宅',
    shortName: '老家老宅',
    icon: '🏡',
    tagline: '零房租、物价涨得最慢，偶尔需抵御春节亲戚催婚雷达',
    passiveTitle: '零租省钱 + 低调隐身',
    passiveDesc: '物价涨幅 0.6×、每月存在感 -1、赚外快收益 ×0.75，适合长线稳睡与过冬避险',
    defaultMonthlyExpense: 2000,
    inflationSensitivity: 0.6,
    deflationBonus: 0.8,
    sleepBonusPerQuarter: 0.6,
    visibilityDriftPerQuarter: -3,
    sideIncomeMult: 0.75,
    aiSpeedMult: 0.96,
    affinityHint: '人类国宝园 / 免费大战 / 隐士线',
  },
  {
    id: 'county',
    name: '慢活县城',
    shortName: '慢活县城',
    icon: '🏘️',
    tagline: '五元豆腐脑、节奏极慢，性价比最高的标准十年卧舱',
    passiveTitle: '慢活舒心稳压',
    passiveDesc: '节奏轻松不易过劳、物价均衡，不管世道怎么变容错率都最高',
    defaultMonthlyExpense: 3800,
    inflationSensitivity: 0.9,
    deflationBonus: 1.0,
    sleepBonusPerQuarter: 1.4,
    visibilityDriftPerQuarter: -1,
    sideIncomeMult: 0.95,
    aiSpeedMult: 1.0,
    affinityHint: '县城圣地 / 早睡税制 / 温柔哄睡',
  },
  {
    id: 'tier1',
    name: '一线隔断间',
    shortName: '一线隔断',
    icon: '🏙️',
    tagline: '房租切肉但最早享受 AI 降价红利，搞副业赚外快机会密集',
    passiveTitle: '降价先锋 + 外快 +20%',
    passiveDesc: 'AI 降价幅度 1.3×、正向副业与风口现金 +20%；代价每月存在感上升',
    defaultMonthlyExpense: 7500,
    inflationSensitivity: 1.2,
    deflationBonus: 1.3,
    sleepBonusPerQuarter: -0.8,
    visibilityDriftPerQuarter: 4,
    sideIncomeMult: 1.2,
    aiSpeedMult: 1.04,
    affinityHint: '免费大战 / 机械改造 / 救火大神',
  },
  {
    id: 'cyber_hub',
    name: '科技大厂公寓',
    shortName: '大厂公寓',
    icon: '⚡',
    tagline: '窗外全城科技楼呼吸灯，月租最贵但赚外快更猛、AI 跑得更快',
    passiveTitle: '外快 +35% · AI 加速',
    passiveDesc: 'AI 降价幅度 1.4×、接单/赌局/风口正向收益 +35%、AI 增速 1.12×；房租最贵且高曝光易过劳',
    defaultMonthlyExpense: 10500,
    inflationSensitivity: 1.15,
    deflationBonus: 1.4,
    sleepBonusPerQuarter: -1.5,
    visibilityDriftPerQuarter: 6,
    sideIncomeMult: 1.35,
    aiSpeedMult: 1.12,
    affinityHint: '叠甲帝国 / 万物开盘 / 新纪元包租公',
  },
  {
    id: 'hermit_valley',
    name: '断网深山站',
    shortName: '深山站',
    icon: '⛰️',
    tagline: '无信号深山废弃气象站，物理隔绝弹窗、算法盯梢与深夜焦虑',
    passiveTitle: '绝对静默结界',
    passiveDesc: '月耗 ¥1,400、物价涨幅 0.4×、存在感大降、完全免疫焦虑踩坑与过劳预警',
    unlockable: true,
    unlockHint: '局内长期保持低调少抛头露面，或遇隐居、寒冬、断网奇遇即可解锁搬家',
    defaultMonthlyExpense: 1400,
    inflationSensitivity: 0.4,
    deflationBonus: 0.65,
    sleepBonusPerQuarter: 2.5,
    visibilityDriftPerQuarter: -8,
    sideIncomeMult: 0.65,
    aiSpeedMult: 0.9,
    immuneFomo: true,
    affinityHint: '免费大战 / 天降奇观 / 隐世神仙',
  },
  {
    id: 'orbital_sanctuary',
    name: '太空休眠舱',
    shortName: '太空舱',
    icon: '🛰️',
    tagline: '高空失重恒温休眠泊位，零噪音吃满 AI 降价潮与养老红利',
    passiveTitle: '全自动托管 · 过劳清零',
    passiveDesc: 'AI 降价幅度 1.5×、AI 增速 1.10×、定期自动消除过劳警告；若余额不足 6 月开销礼貌退房',
    unlockable: true,
    unlockHint: '局内攒够宽裕家底、AI 进度过半，或体验告别肉身奇遇后触发内测解锁',
    defaultMonthlyExpense: 6200,
    inflationSensitivity: 0.85,
    deflationBonus: 1.5,
    sleepBonusPerQuarter: 1.8,
    visibilityDriftPerQuarter: 1,
    sideIncomeMult: 1.15,
    aiSpeedMult: 1.1,
    affinityHint: '机械改造 / 天降奇观 / 新纪元包租公',
  },
];

/** 开局可直接选择的 4 个基础栖息地 */
export const STARTING_LIVING_TIERS: LivingTierPreset[] = LIVING_TIERS.filter(
  (t) => !t.unlockable,
);

/** 局内可解锁的 2 个秘境栖息地 */
export const UNLOCKABLE_LIVING_TIERS: LivingTierPreset[] = LIVING_TIERS.filter(
  (t) => Boolean(t.unlockable),
);

export const INVEST_STYLES: InvestStylePreset[] = [
  {
    id: 'deposit',
    name: '大额存单稳睡流',
    tagline: '年化 ~1.8%，几乎零波动、睡得最稳，踏实过冬的稳压器',
    passiveDesc: '被动「铁打稳压器」：几乎零波动，且大幅降低过劳透支风险',
    baseAnnualRate: 0.018,
    annualVolatility: 0.004,
    sleepPenaltyPerQuarter: 0,
    aiCorrelated: false,
    fomoSleepMult: 0.5,
  },
  {
    id: 'dividend',
    name: '红利基金稳健流',
    tagline: '年化 ~4.2%，攻守兼备，行情大跌时更抗造的长青理财',
    passiveDesc: '被动「跌了少亏」：遇到赔钱理财事件，现金损失减免三成',
    baseAnnualRate: 0.042,
    annualVolatility: 0.04,
    sleepPenaltyPerQuarter: 0.4,
    aiCorrelated: false,
    negativeFinanceMult: 0.7,
  },
  {
    id: 'ai_faith',
    name: '科技热股追风流',
    tagline: '年化 ~7.8%，深度绑定 AI 热度：AI 跑得越快赚越狠、遇冷跌越痛',
    passiveDesc: '被动「随 AI 大起大落」：AI 加速时拿超额收益，遇冷倒退吃大跌',
    baseAnnualRate: 0.078,
    annualVolatility: 0.22,
    sleepPenaltyPerQuarter: 1.8,
    aiCorrelated: true,
  },
  {
    id: 'yolo_a',
    name: '短线满仓搏命流',
    tagline: '年化 ~8.5% 最高期望，大起大落玩心跳，高风险高上限',
    passiveDesc: '被动「赌运加成」：所有拼运气事件，中奖胜率天然 +8%',
    baseAnnualRate: 0.085,
    annualVolatility: 0.36,
    sleepPenaltyPerQuarter: 2.6,
    aiCorrelated: false,
    gambleBonus: 0.08,
  },
];

export function getLivingTier(id: LivingTierId | string): LivingTierPreset {
  // 兼容极少数外部旧字符串 'cyber_emperor' 映射到重构后的 'cyber_hub'
  const normalized = id === 'cyber_emperor' ? 'cyber_hub' : id;
  return LIVING_TIERS.find((tier) => tier.id === normalized) ?? LIVING_TIERS[1];
}

export function getInvestStyle(id: InvestStyleId): InvestStylePreset {
  return INVEST_STYLES.find((style) => style.id === id) ?? INVEST_STYLES[0];
}

/** 将 0–100 社会曝光度解析为三档语义标签 */
export function getVisibilityTier(visibility: number): VisibilityTier {
  if (visibility <= 25) return 'stealth';
  if (visibility >= 70) return 'spotlight';
  return 'normal';
}

export function getVisibilityMeta(visibility: number): {
  tier: VisibilityTier;
  label: string;
  icon: string;
  desc: string;
} {
  const tier = getVisibilityTier(visibility);
  if (tier === 'stealth') {
    return {
      tier,
      label: '查无此人',
      icon: '🥷',
      desc: '躲开社交内耗与大数据杀熟，外快收益 -20%，容易解锁断网深山站',
    };
  }
  if (tier === 'spotlight') {
    return {
      tier,
      label: '全网显眼包',
      icon: '📣',
      desc: '副业和风口外快 +25%，但更容易被平台算法和早睡重税盯上',
    };
  }
  return {
    tier,
    label: '普通路人',
    icon: '👤',
    desc: '存在感适中，收支与风险均处于基线平衡态',
  };
}

export function getCashTierLabel(cash: number): string {
  if (cash < 100_000) return '极限试睡体验卡';
  if (cash < 300_000) return '青旅微休眠试睡员';
  if (cash < 600_000) return '标准休眠舱舱长';
  if (cash < 1_200_000) return '百万级深度冬眠客';
  if (cash < 2_500_000) return '利息自由准睡神';
  if (cash < 4_500_000) return '顶配恒温冬眠仓';
  return '地球休眠尊享 VIP';
}

/** 格式化真实按月日历标签（如 "2027年3月"） */
export function formatMonthLabel(year: number, month: number): string {
  return `${year}年${month}月`;
}

/** 按真实自然月映射季节码：3–5月→1(春困) / 6–8月→2(夏瘫) / 9–11月→3(秋乏) / 12·1·2月→4(冬封) */
export function getSeasonFromMonth(month: number): 1 | 2 | 3 | 4 {
  if (month >= 3 && month <= 5) return 1;
  if (month >= 6 && month <= 8) return 2;
  if (month >= 9 && month <= 11) return 3;
  return 4;
}

/** 兼容保留：旧版季度标签格式化 */
export function formatQuarterLabel(year: number, quarter: 1 | 2 | 3 | 4): string {
  return `${year} · Q${quarter}`;
}

export function formatDecimalYear(decimalYear: number): string {
  if (!Number.isFinite(decimalYear) || decimalYear >= START_DECIMAL_YEAR + 30) {
    return '永续冬眠(30年+)';
  }
  const safeYear = Math.max(START_DECIMAL_YEAR, decimalYear);
  const year = Math.floor(safeYear);
  const fraction = safeYear - year;
  const month = Math.min(12, Math.max(1, Math.floor(fraction * 12) + 1));
  return `${year}年${month}月`;
}
