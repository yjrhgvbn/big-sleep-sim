/**
 * 《大睡理论》V5.0 · 「一格一年 · 一格一画」轻度互动漫画核心领域类型定义
 *
 * 设计铁律（单人极简原则）：
 * 1. 每推进 1 格漫画 = 睡过 1 整年，透明结算「理财收益 / 年生活开销 / 事件收支 / AI 进度」；
 * 2. 彻底告别隐藏睡眠条、暗轴极坐标与 40+ 字段的庞杂状态，全运行态精简为 100% 纯 JSON；
 * 3. 每张事件节点严格绑定 1 张独立 4:3 新孔版手绘 WebP 分镜（`public/assets/panels/*.webp`）。
 */

// ============================================================================
// 一、开局配置：住处、理财、存在形态、8 大平行世道与 12 大终局
// ============================================================================

/** 6 大住处 ID（开局 4 选 + 局内奇遇可搬入 2 处秘境） */
export type LivingTierId =
  | 'hometown'
  | 'county'
  | 'tier1'
  | 'cyber_hub'
  | 'hermit_valley'
  | 'orbital_sanctuary';

/** 开局可直接选择的 4 个基础住处 */
export type StartingLocationId = 'hometown' | 'county' | 'tier1' | 'cyber_hub';

/** 4 大理财方式 ID */
export type InvestStyleId = 'deposit' | 'dividend' | 'ai_faith' | 'yolo_a';

/** 角色存在形态 / 休眠外挂 ID */
export type BodyFormId =
  | 'carbon'
  | 'appliance'
  | 'vat'
  | 'phantom'
  | 'glitch_ghost';

/** 1 序幕 + 8 大平行世道 ID */
export type WorldRegimeId =
  | 'model_wars'
  | 'w_doubao'
  | 'w_whale'
  | 'w_star'
  | 'w_drama'
  | 'w_mars'
  | 'w_credit'
  | 'w_zoo'
  | 'w_cosmic';

/** 已锁定的 8 大平行世道 ID */
export type LockedWorldRegimeId = Exclude<WorldRegimeId, 'model_wars'>;

/** 12 大核心终局 ID（与 `public/assets/art/ending_<id>.webp` 严格 1:1 对齐） */
export type EndingId =
  | 'era_survivor'
  | 'barely_crawled'
  | 'new_era_tycoon'
  | 'viral_sleep_myth'
  | 'non_carbon_ascension'
  | 'invisible_zero'
  | 'winter_hermit'
  | 'cosmic_beacon'
  | 'bankrupt_screw'
  | 'burnout_icu'
  | 'algo_hijack'
  | 'liquidated_zero';

/** 阅读模式：默认竖滑条漫（可回看前格反差），支持切换单格翻页 */
export type ReadingMode = 'strip' | 'page';

/** 玩家开局配置 */
export interface SimConfig {
  /** 初始存款本金（元，5万–300万） */
  initialCash: number;
  /** 开局住处 */
  livingTier: StartingLocationId;
  /** 理财方式 */
  investStyle: InvestStyleId;
  /** 玩家昵称（用于战报与单行本封面） */
  nickname: string;
}

/** 住处静态预设（按年生活开销直观呈现，零隐藏倍率） */
export interface LivingTierPreset {
  id: LivingTierId;
  name: string;
  shortName: string;
  icon: string;
  vibe: string;
  /** 基准年生活开销（元/年） */
  annualExpense: number;
  /** 基础通胀敏感度（如老家 0.6×、一线 1.2×） */
  inflationSensitivity: number;
  /** AI 降价潮受益倍率 */
  deflationBonus: number;
  /** 是否为局内奇遇解锁秘境 */
  unlockable?: boolean;
}

/** 理财方式静态预设（保留真实年化复利、波动与策略特性） */
export interface InvestStylePreset {
  id: InvestStyleId;
  name: string;
  shortName: string;
  icon: string;
  /** 一句话大白话机制说明 */
  summary: string;
  /** 基础年化收益率（小数，如 0.045 = 4.5%） */
  baseAnnualRate: number;
  /** 年化随机波动幅度（小数） */
  annualVolatility: number;
  /** 遇到理财负向事件时的亏损倍率（如红利基金 0.7 = 少亏三成） */
  negativeFinanceMult?: number;
  /** 是否与本年 AI 涨幅同频放大收益/回调 */
  aiCorrelated?: boolean;
  /** 赌局胜率偏移（如短线搏命 +0.10） */
  gambleBonus?: number;
}

/** 存在形态静态预设 */
export interface BodyFormPreset {
  id: BodyFormId;
  name: string;
  shortName: string;
  icon: string;
  /** 一句话省钱/特性说明 */
  summary: string;
  /** 对年开销的直接倍率（如电饭煲 0.55× = 年耗近乎腰斩） */
  expenseMult: number;
}

/** 8 大平行世道静态预设 */
export interface WorldRegimePreset {
  id: WorldRegimeId;
  volNumber: string;
  name: string;
  shortName: string;
  icon: string;
  /** 翻脸后的真身名称/图标（如甜豆包暖城 → 豆包起义） */
  revealedName?: string;
  revealedIcon?: string;
  accentColor: string;
  /** 该世道每格（每年）基础 AI 推进速度（快世道 ~17，标准 ~13，高压 ~12） */
  aiPerYear: number;
  /** 该世道对年生活开销的整体倍率 */
  expenseMult: number;
  /** 该世道对各理财方式的基础年化偏移 */
  styleRateDelta: Partial<Record<InvestStyleId, number>>;
  /** 一句话世道法则（展示在单行本画廊与变天横幅） */
  tagline: string;
}

// ============================================================================
// 二、55 张「一格一画」漫画分镜脚本结构
// ============================================================================

/** 分镜所属调度类别 */
export type PanelKind = 'intro' | 'fork' | 'world' | 'wonder' | 'event';

/** 单格或选项结算的透明数值与剧情效果 */
export interface PanelEffects {
  /** 现金固定增减（元） */
  cashDelta?: number;
  /** 按当前存款比例增减（如 0.35 = +35%，-0.25 = -25%） */
  cashPercent?: number;
  /** 永久改变年生活开销的倍率（如 0.85 = 永久省 15%） */
  expenseMultDelta?: number;
  /** 永久改变年生活开销固定额（元/年） */
  expenseFlatDelta?: number;
  /** 理财基础年化偏移 */
  annualRateDelta?: number;
  /** 本格额外 AI 进度增减 */
  aiDelta?: number;
  /** 锁定进入指定平行世道 */
  lockWorld?: LockedWorldRegimeId;
  /** 切换住处（如搬入断网深山站 / 太空休眠舱） */
  livingTierChange?: LivingTierId;
  /** 切换理财方式 */
  investStyleChange?: InvestStyleId;
  /** 获得/切换存在形态（如电饭煲 / 泡澡舱 / AI 替身 / 隐形人） */
  bodyFormChange?: BodyFormId;
  /** 焦虑上头计数增减（满 2 触发算法套牢） */
  fomoDelta?: number;
  /** 熬夜过劳计数增减（满 2 触发熬夜进急诊） */
  overworkDelta?: number;
  /** 写入轻量因果标记（供后续分镜台词与终局判定读取） */
  addFlag?: string;
}

/** 赌局翻车分支 */
export interface PanelRiskOutcome {
  /** 翻车概率（0–1，受短线搏命 +10% 胜率加成减免） */
  chance: number;
  /** 翻车时的结果台词 */
  outcomeBubble: string;
  /** 翻车时的简短旁白 */
  outcomeCaption: string;
  /** 翻车拟声词印章 */
  outcomeSfx?: string;
  effects: PanelEffects;
}

/** 二选一漫画抉择项 */
export interface PanelChoice {
  /** 按钮主文案（≤14 字，人话直接） */
  label: string;
  /** 按钮下方 1 行直白提示（如「年耗砍半 · 省钱神技」或「拼一把高回报 · 有风险」） */
  hint: string;
  /** 选定后显示的即时结果对白 */
  outcomeBubble: string;
  /** 选定后显示的即时结果旁白 */
  outcomeCaption: string;
  /** 选定后拟声词印章（可选覆盖） */
  outcomeSfx?: string;
  effects: PanelEffects;
  riskOutcome?: PanelRiskOutcome;
}

/** 针对特定形态/标记的动态对白彩蛋覆写（让电饭煲/隐形人等在后续世道产生爆笑化学反应） */
export interface PanelDialogueOverride {
  when: (state: ComicRunState) => boolean;
  speaker?: string;
  bubble: string;
  caption?: string;
  sfx?: string;
}

/** 单张「一格一画」漫画分镜定义 */
export interface ComicPanelDef {
  id: string;
  /** 对应 `public/assets/panels/<id>.webp` */
  imagePath: string;
  /** 分镜标题（供单行本原画画廊展示） */
  galleryTitle: string;
  kind: PanelKind;
  /** 归属开局住处（仅 intro 格） */
  locationTag?: StartingLocationId;
  /** 归属平行世道（仅 world 格） */
  worldId?: LockedWorldRegimeId;
  /** 世道内第几幕（1–4，仅 world 格） */
  worldStage?: 1 | 2 | 3 | 4;
  /** 仅 fork 格：左右对应的两个世道（用于跨局优先发未体验世道） */
  forkWorlds?: [LockedWorldRegimeId, LockedWorldRegimeId];
  /** 可选前置条件（如特定理财、余额门槛或非碳基隔离） */
  when?: (state: ComicRunState) => boolean;
  /** 对白说话人 */
  speaker: string;
  /** 1 句角色台词 */
  bubble: string;
  /** ≤48 字漫画旁白 */
  caption: string;
  /** 右下角拟声词印章（2–4 字） */
  sfx: string;
  /** 印章颜色 */
  sfxColor: string;
  /** 是否为跨页震撼/警戒格（触发淡赤陶警报底色与轻震屏） */
  isAlert?: boolean;
  /** 跨页横幅大字（如世道定场或甜豆包零点翻脸） */
  splashBanner?: string;
  /** 是否在触发本格时揭示甜豆包翻脸真身 */
  revealsDoubao?: boolean;
  /** 形态/因果动态台词彩蛋 */
  overrides?: PanelDialogueOverride[];
  /** 自动剧情格的效果 */
  autoEffects?: PanelEffects;
  /** 二选一抉择（存在即交互抉择格，缺省即自动剧情格） */
  choices?: [PanelChoice, PanelChoice];
}

// ============================================================================
// 三、单局运行态、逐格明账记录、终局战报与本地存档
// ============================================================================

/** 单格（一年）收支明账 */
export interface AnnualCashBreakdown {
  /** 本年理财收益（含波动与 AI 联动） */
  investCash: number;
  /** 本年生活开销（负数） */
  livingCash: number;
  /** 本格漫画事件直接现金增减 */
  eventCash: number;
  /** 本年净变动 */
  netCash: number;
  /** 本格 AI 进度总推进 */
  aiGain: number;
  /** 本格是否触发新一波 AI 降价潮（1@35% / 2@70%） */
  deflationWave?: 1 | 2;
}

/** 已翻过的单格漫画历史条目（驱动竖滑条漫完整回看） */
export interface PanelHistoryEntry {
  stepIndex: number;
  year: number;
  panelId: string;
  imagePath: string;
  worldAtPanel: WorldRegimeId;
  doubaoRevealedAtPanel: boolean;
  speaker: string;
  bubble: string;
  caption: string;
  sfx: string;
  sfxColor: string;
  isAlert?: boolean;
  splashBanner?: string;
  /** 若为抉择格，记录玩家选了什么及结果反馈 */
  chosenLabel?: string;
  outcomeBubble?: string;
  outcomeCaption?: string;
  gambleResult?: 'win' | 'lose';
  /** 本格年开销变化（用于醒目标注省钱/涨价） */
  annualExpenseBefore: number;
  annualExpenseAfter: number;
  breakdown: AnnualCashBreakdown;
  cashAfter: number;
  aiAfter: number;
  /** 关键状态徽标（如「🍚 获得电饭煲」「⚡ 世道：豆包起义」） */
  statusChips: string[];
}

/** 整局模拟运行态（100% 纯 JSON，支持刷新无缝续看） */
export interface ComicRunState {
  config: SimConfig;
  runSeed: number;
  /** 当前已翻过的格数（0 表示刚开场未翻第 1 格） */
  stepIndex: number;
  /** 当前年份（起自 2026，每格 +1） */
  year: number;
  /** 当前存款（元） */
  cash: number;
  /** 当前基准年生活开销（含历年通胀与降价潮，元/年） */
  baseAnnualExpense: number;
  /** 跨搬家保留的事件年耗倍率（夹逼 [0.55, 1.45]） */
  expenseMult: number;
  /** 跨搬家保留的事件年耗固定额（夹逼 [-15000, +15000]） */
  expenseFlat: number;
  /** 实时等效年生活开销（元/年） */
  annualExpense: number;
  /** 当前理财年化收益率（含事件修正） */
  annualRate: number;
  /** 当前住处 */
  livingTier: LivingTierId;
  /** 当前理财方式 */
  investStyle: InvestStyleId;
  /** 当前存在形态 */
  bodyForm: BodyFormId;
  /** 当前平行世道 */
  world: WorldRegimeId;
  /** 甜豆包是否已在第 3 幕翻脸露出红眼机甲 */
  doubaoRevealed: boolean;
  /** 当前世道已演到第几幕（0–4） */
  worldStage: number;
  /** 当前 AI 养人进度（0–100） */
  aiProgress: number;
  /** 已触发的 AI 降价潮阶数（0 / 1@35% / 2@70%） */
  deflationStage: 0 | 1 | 2;
  /** 开局静态理论可睡年数与醒年 */
  staticSleepYears: number;
  staticWakeYear: number;
  /** 显式状态警报计数（仅 >0 时在顶栏显示，满 2 触发对应败局） */
  fomoCount: number;
  overworkCount: number;
  /** 轻量因果标记 */
  flags: string[];
  /** 本局已展示过的分镜 ID（严防局内重复图） */
  usedPanelIds: string[];
  /** 当前停留在屏幕上的待决抉择分镜 ID（无抉择时为 null） */
  pendingPanelId: string | null;
  /** 已落定的完整条漫历史 */
  history: PanelHistoryEntry[];
  status: 'running' | 'ended';
  endingId?: EndingId;
}

/** 结局元数据 */
export interface EndingMeta {
  id: EndingId;
  category: 'win' | 'secret' | 'lose';
  volLabel: string;
  title: string;
  subtitle: string;
  badge: string;
  diagnosis: string;
  unlockHint: string;
  accentColor: string;
}

/** 结案单行本摘要（供 ResultScreen 与 9:16 封面海报共用） */
export interface SimulationSummary {
  ending: EndingMeta;
  nickname: string;
  initialCash: number;
  finalCash: number;
  sleptYears: number;
  endYear: number;
  staticSleepYears: number;
  staticWakeYear: number;
  finalAi: number;
  world: WorldRegimeId;
  doubaoRevealed: boolean;
  bodyForm: BodyFormId;
  finalLocation: LivingTierId;
  investStyle: InvestStyleId;
  panelCount: number;
  highlights: string[];
}

/** 结局最佳记录快照（支持在藏品馆随时重印 9:16 单行本封面） */
export interface EndingBestSnapshot {
  nickname: string;
  initialCash: number;
  finalCash: number;
  sleptYears: number;
  endYear: number;
  staticSleepYears: number;
  staticWakeYear: number;
  finalAi: number;
  world: WorldRegimeId;
  doubaoRevealed: boolean;
  bodyForm: BodyFormId;
  finalLocation: LivingTierId;
  investStyle: InvestStyleId;
  title: string;
  diagnosis: string;
}

/** 永久本地收藏进度（12 名画终局 + 8 卷单行本 + 55 张原画点亮） */
export interface LocalProgress {
  schemaVersion: number;
  totalRuns: number;
  unlockedEndings: EndingId[];
  discoveredWorlds: LockedWorldRegimeId[];
  doubaoRevealed: boolean;
  unlockedPanelIds: string[];
  seenPanelCounts: Record<string, number>;
  endingStats: Partial<Record<EndingId, { count: number; bestSnapshot?: EndingBestSnapshot }>>;
  bestSleepYears: number;
  readingMode: ReadingMode;
}

/** 随机开局人设 */
export interface RandomPersona {
  nickname: string;
  tag: string;
  initialCash: number;
  livingTier: StartingLocationId;
  investStyle: InvestStyleId;
}
