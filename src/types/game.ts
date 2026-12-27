/**
 * 《大睡理论模拟器》V2 核心领域类型定义（单人极简强类型架构）
 *
 * 设计原则：
 * 1. 所有运行态数据（SimState 及其子字段）保持 100% 纯 JSON 可序列化，支持逐月推进后自动落盘与确定性复现；
 * 2. 事件触发条件使用纯 TypeScript 谓词 `when?: (state, nextYear) => boolean`，拒绝笨重 DSL；
 * 3. 引入 V2 混合态「1+2+1 世界状态向量 → 临界点格局剧变 → 12 大 AI 垄断世界背景 × 16 条正交个人主线 × 6 栖息地 × 6 存在形态」，
 *    配合不同霸权天然动态时代流速（快局 7–8 年 / 标准十年 / 寒冬 12–14 年）。
 */

// ============================================================================
// 一、基础配置、栖息地（6 地点）、存在形态（6 态）与世界霸权（1+12 态）
// ============================================================================

/** 真实日历月份（1–12 月） */
export type MonthNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/**
 * 居住栖息地 ID（兼容原 LivingTierId 命名）：
 * - 开局 4 选：hometown / county / tier1 / cyber_hub
 * - 局内解锁 2 处：hermit_valley（断网隐谷） / orbital_sanctuary（休眠方舟）
 */
export type LivingTierId =
  | 'hometown'
  | 'county'
  | 'tier1'
  | 'cyber_hub'
  | 'hermit_valley'
  | 'orbital_sanctuary';

/** V2 语义别名：栖息地 ID */
export type LocationId = LivingTierId;

/** 开局可选的 4 个基础栖息地 */
export type StartingLocationId = 'hometown' | 'county' | 'tier1' | 'cyber_hub';

/** 理财资金姿态 ID */
export type InvestStyleId = 'deposit' | 'dividend' | 'ai_faith' | 'yolo_a';

/** V4.1 开局睡前天赋 ID（12 枚差异化 Build 词条，开局 3 选 1） */
export type TalentId =
  | 'coupon_hoarder'
  | 'lucky_cat'
  | 'iron_nerves'
  | 'zero_social'
  | 'spotlight_magnet'
  | 'insider_ear'
  | 'brick_phone'
  | 'flea_market_king'
  | 'dividend_uncle'
  | 'cat_whisperer'
  | 'freebie_hunter'
  | 'minimalist_monk';

/** V4.1 开局睡前天赋预设定义 */
export interface StartingTalent {
  id: TalentId;
  name: string;
  icon: string;
  /** 一句话大白话机制说明（供首页 3 选 1 与局内档案展示） */
  summary: string;
  /** 开局额外现金加成（元） */
  initialCashDelta?: number;
  /** 永久月开销固定修正（元/月） */
  permExpenseDelta?: number;
  /** 月开销乘区倍率（如 0.9 表示 -10%） */
  expenseMult?: number;
  /** 搬家费倍率（如 0.5 表示半价） */
  relocationFeeMult?: number;
  /** 理财基础年化收益偏移（小数，如 0.012 表示 +1.2%） */
  annualRateDelta?: number;
  /** 赌局胜率偏移（小数，如 +0.12 / -0.05） */
  gambleBonus?: number;
  /** 副业/正向事件收益倍率 */
  sideIncomeMult?: number;
  /** 金融负向事件现金损失倍率（如 0.75 表示减免 25%） */
  negativeFinanceMult?: number;
  /** AI 自然推进速率倍率 */
  aiSpeedMult?: number;
  /** AI 降价潮收益倍率 */
  deflationBonusMult?: number;
  /** 物价通胀敏感度倍率（如 0.5 表示物价涨幅减半） */
  inflationMult?: number;
  /** 开局曝光度初始偏移 */
  initialVisibilityDelta?: number;
  /** 每季自然曝光度漂移修正 */
  visibilityDriftPerQuarter?: number;
  /** 开局隐藏异象初始偏移 */
  initialAnomalyDelta?: number;
  /** 是否免疫本局首次焦虑踩坑 */
  ignoreFirstFomo?: boolean;
}

/**
 * 角色存在形态（6 态互斥枚举）：
 * - 托管形态固有月维生/维护费，切换形态自动卸载旧费用，彻底根治永久月耗泄漏；
 * - 非碳基形态（appliance / vat / glitch_ghost）自动屏蔽 `requiresCarbon` 肉身事件，杜绝穿帮。
 */
export type BodyFormId =
  | 'carbon'
  | 'cyborg'
  | 'appliance'
  | 'vat'
  | 'phantom'
  | 'glitch_ghost';

/**
 * 宏观世界格局 / AI 垄断背景 ID（1 序幕 + 9 平行宇宙）：
 * - 'model_wars'：前中期百模混战补贴期，由 1+2+1 世界指数极化引爆切换至 8 霸权之一并锁定至终局。
 */
export type WorldRegimeId =
  | 'model_wars'
  | 'w_whale'
  | 'w_star'
  | 'w_doubao'
  | 'w_drama'
  | 'w_mars'
  | 'w_credit'
  | 'w_cosmic'
  | 'w_zoo';

/** 正式确立的 8 大核心平行世界格局（不含序幕） */
export type LockedWorldRegimeId = Exclude<WorldRegimeId, 'model_wars'>;

/** 社会曝光度三档语义（内核存 0–100，UI 仅按三档展示，不占常驻进度条） */
export type VisibilityTier = 'stealth' | 'normal' | 'spotlight';

/**
 * 「1+2+1」世界状态向量（`aiProgress` 独立在 SimState 顶层，此处存极化双轴与隐藏暗盒轴）：
 * - marketAxis（-100..+100）：开源无政府混沌 ↔ 寡头闭源垄断
 * - realityAxis（-100..+100）：泡沫出清/紧缩管制 ↔ 资本狂热/奶头乐喂养
 * - anomaly（0..100）：隐藏超自然/低熵异象暗盒（0% 完全隐形，破 75 引爆 w_cosmic）
 */
export interface WorldIndices {
  /** 算力市场极化轴：-100（开源混沌）↔ +100（寡头闭源） */
  marketAxis: number;
  /** 社会资本情绪极化轴：-100（紧缩/寒冬）↔ +100（狂热/情绪喂养） */
  realityAxis: number;
  /** 隐藏异常暗盒轴：0（不可见）→ 100（高维异变引爆） */
  anomaly: number;
  /** 本局由 runSeed 派生的宏观原生趋势方向角（弧度，提供 70% 世界自演化惯性） */
  macroBiasAngle: number;
}

/** 玩家开局参数配置 */
export interface SimConfig {
  /** 初始存款本金（元） */
  initialCash: number;
  /** 开局居住栖息地 */
  livingTier: LivingTierId;
  /** 开局月生活开销（元/月） */
  monthlyExpense: number;
  /** 开局理财资金姿态 */
  investStyle: InvestStyleId;
  /** 玩家昵称（海报与结算页展示） */
  nickname: string;
  /** 可选人设标签（随机开局使用） */
  personaTag?: string;
  /** V4.1 可选开局睡前天赋 ID（3 选 1 构建差异化开局） */
  talentId?: TalentId;
  /** 可选每日同题日期种子（UTC+8，如 '2026-12-26'），启用后禁用跨局新鲜度偏置 */
  dailySeed?: string;
}

/** 栖息地预设参数（含独特地点被动机制） */
export interface LivingTierPreset {
  id: LivingTierId;
  name: string;
  shortName: string;
  icon: string;
  tagline: string;
  /** 地点被动短标题（展示在开局抽屉与实时档案抽屉） */
  passiveTitle: string;
  /** 地点被动一句话说明 */
  passiveDesc: string;
  /** 是否属于局内解锁型秘境（开局不可直接选） */
  unlockable?: boolean;
  /** 解锁线索提示（展示于开局锁章卡片） */
  unlockHint?: string;
  defaultMonthlyExpense: number;
  /** 对基础通胀的敏感系数 */
  inflationSensitivity: number;
  /** 对 AI 技术通缩的受益系数 */
  deflationBonus: number;
  /** 每季自然睡眠修正 */
  sleepBonusPerQuarter: number;
  /** 每季社会曝光度自然漂移 */
  visibilityDriftPerQuarter: number;
  /** 副业/接单/风口正向现金收益倍率 */
  sideIncomeMult: number;
  /** 对本局 AI 自然流速的额外倍率（如算力飞地 1.12×） */
  aiSpeedMult: number;
  /** 是否免疫 FOMO 焦虑扣睡与 FOMO 事件（如断网隐谷） */
  immuneFomo?: boolean;
  /** 亲和的霸权或路线提示 */
  affinityHint: string;
}

/** 存在形态静态规则定义 */
export interface BodyFormPreset {
  id: BodyFormId;
  name: string;
  shortName: string;
  icon: string;
  tagline: string;
  /** 形态被动短说明 */
  passiveDesc: string;
  /** 对整体月耗的乘区倍率（如电饭煲 0.55×） */
  expenseMult: number;
  /** 形态固有月维生/维修固定费（元/月），切换形态自动清零 */
  upkeepFlat: number;
  /** 每季自然回睡修正 */
  sleepPerQuarter: number;
  /** 正向投资/副业现金收益倍率 */
  positiveCashMult: number;
  /** 盯盘扣睡倍率（如义体 0.7×） */
  investSleepPenaltyMult: number;
  /** FOMO 扣睡倍率（如营养缸 0.5×） */
  fomoSleepMult: number;
  /** 曝光度正向增速倍率（如分身 1.5×） */
  visibilityGainMult: number;
  /** 是否视为碳基肉身（用于 requiresCarbon 隔离防穿帮） */
  isCarbonCompatible: boolean;
  /** 搬家冷链转运费用倍率（家电/营养缸 1.5×） */
  relocationCostMult: number;
}

/** 理财资金姿态预设参数 */
export interface InvestStylePreset {
  id: InvestStyleId;
  name: string;
  tagline: string;
  /** 流派专属被动简述 */
  passiveDesc: string;
  /** 基础年化收益率（小数） */
  baseAnnualRate: number;
  /** 年化波动率 */
  annualVolatility: number;
  /** 每季度因盯盘产生的睡眠扣分 */
  sleepPenaltyPerQuarter: number;
  /** 是否与 AI 进展强相关（V2 为对称 Beta：大涨奖收益、倒退吃估值杀） */
  aiCorrelated: boolean;
  /** FOMO 扣睡倍率（定存护盾 0.5×） */
  fomoSleepMult?: number;
  /** 金融负向事件现金损失倍率（红利缓冲 0.7×） */
  negativeFinanceMult?: number;
  /** 赌局 riskOutcome 胜率偏移（正数代表更容易命中有利分支，如 yolo_a +0.08） */
  gambleBonus?: number;
}

/** 世界霸权静态规则与视听配置 */
export interface WorldRegimePreset {
  id: WorldRegimeId;
  name: string;
  shortBadge: string;
  icon: string;
  /** 时代流速档位标签（快局 / 标准十年 / 慢周期） */
  speedTier: 'fast' | 'standard' | 'slow';
  speedLabel: string;
  /** 霸权对基础 AI 自然流速的倍率（快局 1.15–1.20×，标准 ~1.0×，寒冬 0.45×） */
  aiSpeedMult: number;
  /** 全局生活开销倍率 */
  expenseMult: number;
  /** 对技术通缩幅度的放大/缩减系数 */
  deflationMult: number;
  /** 每季全局自然睡眠修正 */
  sleepPerQuarter: number;
  /** 每季全局曝光度自然漂移 */
  visibilityPerQuarter: number;
  /** FOMO 扣睡倍率 */
  fomoSleepMult: number;
  /** 副业/正向事件现金倍率 */
  sideIncomeMult: number;
  /** 赌局波动/触发偏移 */
  riskChanceDelta: number;
  /** 各资金姿态在该霸权下的年化收益偏移 */
  styleRateDelta: Partial<Record<InvestStyleId, number>>;
  /** Q5/临界点《时代号外》大标题 */
  headlineTitle: string;
  /** 《时代号外》因果导语 */
  headlineLead: string;
  /** 2–3 条展示在号外与世界监测仪里的核心法则胶囊 */
  ruleChips: string[];
  /** 每季在舞台内顶 24px 电报通栏静态轮换的荒诞快讯 */
  tickers: string[];
  /** 舞台窗外夜空底色与 Riso 点缀色 */
  windowSkyColor: string;
  accentColor: string;
  /** 结算终章世界印章标题与默认尾声文案 */
  epilogueTitle: string;
  epilogueDefault: string;
  /** 未解锁时在平行世界图鉴中显示的探索线索 */
  unlockHint: string;
  /** 是否为隐藏超自然霸权（不在前期相平面常规扇区中，需 anomaly >= 75 引爆） */
  isSecret?: boolean;
}

// ============================================================================
// 二、主线状态机、持续状态标签（StatusTag/ActiveBuff）与延时队列
// ============================================================================

/** 大主线双轨互斥槽位：宏观世界霸权轨 vs 个人活法轨 */
export type ArcTrack = 'world' | 'personal';

/** 主线运行状态 */
export type ArcStatus = 'active' | 'completed' | 'aborted';

/** 单条主线（或无轨小回调链）的运行时进度快照 */
export interface ActiveArc {
  /** 所属互斥轨道；缺省表示不占互斥槽的轻量多步回调链 */
  track?: ArcTrack;
  /** 主线中文名 */
  name: string;
  /** 当前已推进到的幕次 */
  stage: number;
  /** 该主线总幕数 */
  totalStages: number;
  /** 关键分岔或终幕落定的分支标记 */
  branch?: string;
  /** 中段写入的立场标识（供后续幕读取，杜绝合流失忆） */
  stance?: string;
  /** 终章落定的尾声印章 ID */
  epilogueId?: string;
  /** 当前生命周期状态 */
  status: ArcStatus;
  /** 首次进入该主线时的季度编号 */
  enteredQuarter: number;
}

/** 状态标签语义类别：增益 / 负向诅咒（可在中盘驿站清洗） / 契约 */
export type StatusTagKind = 'buff' | 'curse' | 'contract';

/**
 * 持续性世界/个人状态标签（V2 升级自 ActiveBuff，保持向后友好字段名）：
 * 所有由主线或特定地点赋予的词条绑定 `arcId` / `locationBound`，退线或搬家自动清理。
 */
export interface ActiveBuff {
  /** 唯一标识（同 id 覆盖刷新，幂等） */
  id: string;
  /** 展示短文案 */
  label: string;
  /** 标签语义类别（默认 'buff'） */
  kind?: StatusTagKind;
  /** 可选：归属主线 ID；主线退出时自动清除 */
  arcId?: string;
  /** 可选：绑定栖息地 ID；离开该地点搬家时自动卸载 */
  locationBound?: LivingTierId;
  /** 剩余有效季度数（事件配置兼容字段；入队时自动按 ×3 折算为 remainingMonths） */
  remainingQuarters?: number;
  /** 剩余有效月数（真·按月引擎逐月 -1 衰减）；undefined 表示永久直至显式移除 */
  remainingMonths?: number;
  /** 生活开销动态倍率（如 0.85 降耗，1.18 通胀） */
  expenseMult?: number;
  /** AI 自然流速倍率 */
  aiGainMult?: number;
  /** 每季额外睡眠增减 */
  sleepPerQ?: number;
  /** 正向收益额外加成（小数，如 0.15 表示 +15%） */
  yieldBonus?: number;
  /** 每季额外曝光度漂移 */
  visibilityDrift?: number;
}

/** V2 语义别名 */
export type StatusTag = ActiveBuff;

/** 待触发的延时事件队列条目（支持进度门控与可读门控标签） */
export interface PendingStep {
  /** 统一事件 ID */
  eventId: string;
  /** 计划触发的最早季度索引 */
  triggerAt: number;
  /** 可选：归属主线 ID */
  arcId?: string;
  /** 可选：当满足时间但未满足 `when` 进度门控时，在舞台右下角显示的友好文案（避免卡死「1季后有伏笔」） */
  gateLabel?: string;
}

// ============================================================================
// 三、事件定义、效果载荷与主线元数据
// ============================================================================

/** 事件分类（覆盖 5 基础大类 + V2 扩展类，UI 均有清晰配色） */
export type EventCategory = 'finance' | 'life' | 'ai_meme' | 'deflation' | 'fomo';

/** V2 事件调度桶类型（用于四桶定额调度与不放回洗牌袋） */
export type EventPoolBucket =
  | 'intro'
  | 'model_wars'
  | 'omen'
  | 'world_core'
  | 'world_echo'
  | 'personal_core'
  | 'form_echo'
  | 'cross_echo'
  | 'location'
  | 'waystation'
  | 'universal'
  | 'anomaly';

/** 主线状态迁移载荷 */
export interface ArcUpdateEffect {
  arcId: string;
  name?: string;
  track?: ArcTrack;
  stage?: number;
  totalStages?: number;
  branch?: string;
  stance?: string;
  epilogueId?: string;
  status?: ArcStatus;
  clearPending?: boolean;
  clearBuffs?: boolean;
}

/** 预约下一事件入队的载荷 */
export interface ScheduleNextEffect {
  eventId: string;
  delayQuarters: number;
  arcId?: string;
  gateLabel?: string;
}

/** 单次事件或选项结算的全部状态变更效果 */
export interface EventEffects {
  /** 现金固定增减额（元） */
  cashDelta?: number;
  /** 现金按当前余额比例增减 */
  cashPercent?: number;
  /** 全局事件永久月开销固定修正（进入 GlobalPermDelta，搬家 100% 保留） */
  monthlyExpenseDelta?: number;
  /** 全局事件永久月开销倍率修正（进入 GlobalPermMult，搬家 100% 保留） */
  monthlyExpenseMultiplier?: number;
  /** 理财年化收益率永久增减 */
  annualRateDelta?: number;
  /** 身体睡眠分增减（0–100） */
  sleepDelta?: number;
  /** AI 奇点进度增减（0–100） */
  aiDelta?: number;
  /** 社会曝光度增减（0–100；-999 表示直接清零隐身） */
  visibilityDelta?: number;
  /** 世界算力市场极化轴增减（负向开源混沌 / 正向寡头闭源） */
  marketDelta?: number;
  /** 世界社会情绪极化轴增减（负向寒冬管制 / 正向狂热奶头乐） */
  realityDelta?: number;
  /** 隐藏异常暗盒轴增减（0–100） */
  anomalyDelta?: number;
  /** 切换存在形态（自动卸载旧形态维生费） */
  bodyFormChange?: BodyFormId;
  /** 切换居住栖息地（保留永久事件折扣，自动解锁目标地点） */
  livingTierChange?: LivingTierId;
  /** 仅解锁某特殊秘境供后续迁徙，不立即强制搬家 */
  unlockLocation?: LivingTierId;
  /** 切换理财资金姿态 */
  investStyleChange?: InvestStyleId;
  /** 强制锁定某世界霸权（一般由引擎临界点自动触发，也可由特殊入口显式锁定） */
  lockWorldRegime?: LockedWorldRegimeId;
  /** 清洗 1 枚负面 curse 标签（用于中盘休整驿站大修） */
  cleanseCurse?: boolean;
  /** 添加轻量事实标记 */
  addFlag?: string;
  /** 移除事实标记 */
  removeFlag?: string;
  /** FOMO 焦虑踩坑计数增减 */
  fomoDelta?: number;
  /** 添加或覆盖一条持续性状态标签 */
  addBuff?: ActiveBuff;
  /** 按 id 移除一条正在生效的标签 */
  removeBuffId?: string;
  /** 推进、分支、写立场或完结主线 */
  arcUpdate?: ArcUpdateEffect;
  /** 预约后续延时事件进入 pendingSteps */
  scheduleNext?: ScheduleNextEffect;
}

/** 交互选项的概率风险/彩蛋反转分支 */
export interface EventRiskOutcome {
  chance: number;
  outcomeText: string;
  effects: EventEffects;
}

/** 二选一交互选项定义 */
export interface EventChoice {
  label: string;
  subtext: string;
  outcomeText: string;
  effects: EventEffects;
  riskOutcome?: EventRiskOutcome;
}

/** 挂载在主线事件上的结构化元信息 */
export interface EventArcMeta {
  arcId: string;
  arcName: string;
  track?: ArcTrack;
  stage: number;
  totalStages: number;
  isEntry: boolean;
}

/** 事件触发特异性层级 */
export type TriggerTier = 'causal' | 'contextual' | 'ambient';

/** 显式触发原因文案 */
export type TriggerReason = string | ((state: SimState) => string);

/** 统一事件结构（覆盖全部 V2 卡与 defineArc 编译产物） */
export interface GameEvent {
  id: string;
  /** 可选内部索引标题（局内卡牌、梦志与结算已采用无标题 Reigns 极简正文呈现，新卡可省略） */
  title?: string;
  text: string;
  category: EventCategory;
  /** V2 所属调度桶 */
  bucket?: EventPoolBucket;
  /** 若为世界霸权专属卡（核心幕或生态卡），标注归属霸权 ID */
  worldRegime?: LockedWorldRegimeId;
  /** 若为地点专属卡，标注归属栖息地 */
  locationTag?: LivingTierId;
  /** 若为形态专属卡，标注归属存在形态 */
  bodyFormTag?: BodyFormId;
  /** 为 true 时自动屏蔽非碳基形态（appliance / vat / glitch_ghost），杜绝肉身穿帮 */
  requiresCarbon?: boolean;
  /** 为 true 时自动屏蔽断网深山站与太空休眠舱，杜绝小区/电梯/外卖等城市环境穿帮 */
  requiresUrban?: boolean;
  /** 是否每局最多触发一次 */
  once?: boolean;
  /** 抽卡基础权重（缺省为 1） */
  weight?: number;
  /** 触发特异性层级 */
  triggerTier?: TriggerTier;
  /** 面向玩家展示的因果/前提标签 */
  triggerReason?: TriggerReason;
  /** 前置触发谓词 */
  when?: (state: SimState, nextYear: number) => boolean;
  /** 严格二选一互动选项 */
  choices?: [EventChoice, EventChoice];
  /** 自动结算事件载荷 */
  autoEffects?: EventEffects;
  /** 主线元数据 */
  arcMeta?: EventArcMeta;
}

// ============================================================================
// 四、时间线日志、模拟运行态、尾声印章与结局规则体系
// ============================================================================

/** 本轮现金收支透明拆账（元）：事件直接收支 / 理财收益与 Beta / 累计生活开销 */
export interface StepCashBreakdown {
  eventCash: number;
  investCash: number;
  livingCash: number;
  /** 本轮实际跨越的真实月数（纯事件结算为 0；组合推进兼容 V3.0 步长 1 | 2 | 3 | 4） */
  monthsElapsed?: number;
}

/** 本轮事件前自动安稳睡过的平淡月汇总（用于平淡月快进反馈胶囊） */
export interface QuietMonthsSummary {
  count: number;
  fromLabel: string;
  toLabel: string;
  livingCash: number;
  investCash: number;
}

/** 单轮结算后写入历史时间线的日志条目 */
export interface TimelineEntry {
  /** 事件回合序号（兼容 650 卡 when/scheduleNext 调度） */
  quarterIndex: number;
  year: number;
  /** 真实日历月份（1–12） */
  month: MonthNumber;
  /** 真实累计已睡月数（开局 0，逐月累加） */
  monthIndex: number;
  /** 兼容派生季节码（1春困 / 2夏瘫 / 3秋乏 / 4冬封） */
  quarter: 1 | 2 | 3 | 4;
  /** 本轮实际跨越的真实月数（1 | 2 | 3 | 4） */
  monthsElapsed: number;
  /** 本轮事件前自动安稳睡过的平淡月数（0 | 1 | 2 | 3） */
  quietMonthsSkipped: number;
  /** 平淡月期间的生活费与理财收益汇总 */
  quietMonthsSummary?: QuietMonthsSummary;
  eventId: string;
  category: EventCategory;
  title: string;
  summary: string;
  triggerReason?: string;
  /** 本轮若显著撬动了世界指数或形态，记录 1–2 枚瞬态微芯片供卡底反馈 */
  worldChips?: string[];
  /** 本轮是否触发了《时代号外》霸权确立转场 */
  regimeShiftTo?: LockedWorldRegimeId;
  /** V4.1 若为互动抉择卡结算，记录玩家选择的选项文案（供滚动故事流「✓ 选了「…」」展示） */
  chosenLabel?: string;
  /** V4.1 是否由「帮我选 / 自动选择」随缘代选 */
  autoPicked?: boolean;
  /** V4.1 赌局结算结果印章（运气爆棚 / 意外翻车） */
  gambleTag?: 'win' | 'lose';
  /** V4.1 若本条触发 AI 降价潮里程碑，记录阶数与月耗变化 */
  deflationUnlockedStage?: 1 | 2 | 3;
  monthlyExpenseBefore?: number;
  monthlyExpenseAfter?: number;
  /** 本轮现金收支透明拆账（事件 / 理财 / 生活费），供兼容旧调用与梦志参考 */
  stepBreakdown?: StepCashBreakdown;
  /** V2.6 纯事件直接现金变动（不含常规月租与月度理财利息） */
  eventCashDelta?: number;
  /** V2.6 纯事件直接睡眠变动（不含常规月度自然漂移） */
  eventSleepDelta?: number;
  /** V2.6 纯事件直接 AI 进度变动（不含常规月度自然推进） */
  eventAiDelta?: number;
  cashAfter: number;
  sleepAfter: number;
  aiAfter: number;
  wakeYearBefore: number;
  wakeYearAfter: number;
  isHighlight?: boolean;
  highlightQuote?: string;
}

/**
 * 十二大核心结局 ID（V2.1：4 败局 + 4 世俗通关 + 4 破格真结局，与 RisoArtwork 插画严格对齐）
 * - 4 败局：bankrupt_screw / burnout_icu / algo_hijack / liquidated_zero
 * - 4 世俗通关：era_survivor / barely_crawled / new_era_tycoon / viral_sleep_myth
 * - 4 破格真结局：non_carbon_ascension / invisible_zero / winter_hermit / cosmic_beacon
 */
export type EndingId =
  | 'bankrupt_screw'
  | 'burnout_icu'
  | 'algo_hijack'
  | 'liquidated_zero'
  | 'era_survivor'
  | 'barely_crawled'
  | 'new_era_tycoon'
  | 'viral_sleep_myth'
  | 'non_carbon_ascension'
  | 'invisible_zero'
  | 'winter_hermit'
  | 'cosmic_beacon';

/** 主线/霸权结算尾声印章（盘活全部主线分支，彻底化解“电饭煲拿碳基体检单”穿帮） */
export interface EpilogueStamp {
  id: string;
  track: 'world' | 'personal';
  badge: string;
  title: string;
  text: string;
  accentColor?: string;
}

/** 整局模拟的完整运行时状态（100% 纯 JSON，可直接持久化到 localStorage） */
export interface SimState {
  config: SimConfig;
  /** 事件回合序号（开局 0，每触发一次事件 +1；确保 650 卡 when/scheduleNext 不断链） */
  quarterIndex: number;
  year: number;
  /** 真实日历月份（开局为 12，即 2026年12月） */
  month: MonthNumber;
  /** 真实累计已睡月数（开局 0，上限 MAX_SLEEP_MONTHS = 360 即 30 年） */
  monthIndex: number;
  /** 兼容派生季节码（由 getSeasonFromMonth(month) 推导：3–5春 / 6–8夏 / 9–11秋 / 12·1·2冬） */
  quarter: 1 | 2 | 3 | 4;
  cash: number;
  /** 当前展示用等效月生活开销（由 computeEffectiveMonthlyExpense 统一实时算出） */
  monthlyExpense: number;
  /** 当前地点受累计通胀演化的基础月耗（切换地点时重置为新地点当前通胀基准） */
  baseLocationMonthly: number;
  /** 跨搬家永久保留的事件月耗固定增减（夹逼 [-1200, +1200]） */
  permExpenseDelta: number;
  /** 跨搬家永久保留的事件月耗倍率（夹逼 [0.65, 1.35]） */
  permExpenseMult: number;
  /** 当前理财年化预期收益率 */
  annualRate: number;
  /** 当前居住栖息地 */
  livingTier: LivingTierId;
  /** 本局迁徙轨迹（按顺序记录住过的栖息地，供结局命运演化轨展示） */
  locationHistory: LivingTierId[];
  /** 本局已解锁的特殊秘境列表 */
  unlockedLocations: LivingTierId[];
  /** 上次主动迁徙时的真实累计月数（用于档案抽屉 12 个月 / 一年租约冷却） */
  lastRelocatedMonth: number;
  /** 兼容保留：上次主动迁徙时的事件回合序号 */
  lastRelocatedQuarter: number;
  /** 当前理财资金姿态 */
  investStyle: InvestStyleId;
  /** 当前存在形态（6 态互斥） */
  bodyForm: BodyFormId;
  /** 当前锁定或序幕中的世界霸权背景 */
  worldRegime: WorldRegimeId;
  /** 霸权正式确立时的季度编号（用于紧接下一季触发首张战略回应驿站卡） */
  regimeLockedQuarter?: number;
  /** 1+2+1 世界状态向量 */
  worldIndices: WorldIndices;
  /** 社会曝光度（0–100） */
  visibility: number;
  /** 当前身体与睡眠分（0–100） */
  sleepScore: number;
  /** 当前通用智能（AGI）全球进度（0–100） */
  aiProgress: number;
  /** 已触发的技术通缩里程碑阶数（0 / 1@25% / 2@50% / 3@75%） */
  deflationStage: 0 | 1 | 2 | 3;
  staticWakeYear: number;
  staticSleepMonths: number;
  estimatedWakeYear: number;
  /** 本局全部主线/小回调运行进度 */
  arcs: Record<string, ActiveArc>;
  /** 当前生效的状态标签列表 */
  buffs: ActiveBuff[];
  /** 待触发延时队列 */
  pendingSteps: PendingStep[];
  /** 本局已写入的立场字典（key 为 arcId，便于跨节点读取） */
  stances: Record<string, string>;
  /** 累计 FOMO 焦虑踩坑计数 */
  fomoCount: number;
  /** V4.1 累计过劳透支警告计数（满 4 次触发熬夜进急诊，彻底取代隐藏睡眠血条） */
  overworkCount?: number;
  /** 累计选择赌局次数 */
  gambleCount: number;
  /** 累计低睡眠透支季数 */
  lowSleepQuarters: number;
  /** 连续维持高睡眠（>= 80）季数 */
  highSleepStreak: number;
  /** 连续遭遇纯负向事件季数（用于 2 连黑阻尼器） */
  consecutiveNegativeQuarters: number;
  /** 轻量事实标记 */
  flags: string[];
  /** 本局已触发过的事件 ID 集合（同时驱动不放回洗牌袋） */
  usedEventIds: string[];
  /** 逐季时间线 */
  history: TimelineEntry[];
  status: 'running' | 'ended';
  endingId?: EndingId;
}

/** 结局判定上下文 */
export interface EndingEvalContext {
  stateBefore: SimState;
  cashBeforeClamp: number;
  /** 本轮累计扣除的生活开销（兼容字段名 quarterExpense，按实际跨越月数汇总） */
  quarterExpense: number;
  /** 本轮实际跨越的真实月数 */
  monthsElapsed?: number;
  event: GameEvent;
  riskTriggered: boolean;
}

/** 声明式结局判定规则 */
export interface EndingRule {
  id: EndingId;
  description: string;
  match: (state: SimState, ctx: EndingEvalContext) => boolean;
}

/** 结局图鉴与结算页展示元数据 */
export interface EndingMeta {
  id: EndingId;
  category: 'win' | 'lose' | 'secret';
  title: string;
  badge: string;
  diagnosis: string;
  shareHook: string;
  accentColor: string;
}

/** 结算战报与分享海报所需的聚合摘要（V2 扩展平行世界与命运演化轨） */
export interface SimulationSummary {
  ending: EndingMeta;
  actualSleepMonths: number;
  actualWakeYearLabel: string;
  staticSleepMonths: number;
  staticWakeYearLabel: string;
  beatPercent: number;
  topHighlights: string[];
  finalCash: number;
  initialCash: number;
  finalSleep: number;
  finalAi: number;
  nickname: string;
  /** V2：本局锁定的平行世界霸权 */
  worldRegime: WorldRegimeId;
  /** V3.2：本局是否已触发双面世道的真相反转（如甜豆包暖城→豆包起义） */
  worldRegimeRevealed?: boolean;
  /** V3.2：隐藏奇观世道（w_cosmic）实际命中的子支线（外星拜猫 vs 反向蛇怪厌世清算） */
  cosmicBranch?: 'alien' | 'buddha';
  /** V2：终局存在形态 */
  bodyForm: BodyFormId;
  /** V4.1：本局所选开局睡前天赋 ID */
  talentId?: TalentId;
  /** V2：终局栖息地与迁徙轨迹 */
  finalLocation: LivingTierId;
  locationHistory: LivingTierId[];
  /** V2：世界霸权终章印章与个人路线终章印章 */
  worldEpilogue?: EpilogueStamp;
  personalEpilogue?: EpilogueStamp;
  /** V2：三段式朋友圈爆款金句 */
  viralQuote: string;
}

/** 随机人设一键开局配置 */
export interface RandomPersona {
  nickname: string;
  personaTag: string;
  initialCash: number;
  livingTier: StartingLocationId;
  investStyle: InvestStyleId;
}
