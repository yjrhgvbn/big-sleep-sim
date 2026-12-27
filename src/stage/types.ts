import { START_MONTH, getSeasonFromMonth } from '../engine/presets';
import type {
  ActiveArc,
  ActiveBuff,
  BodyFormId,
  InvestStyleId,
  LivingTierId,
  SimConfig,
  SimState,
  WorldRegimeId,
} from '../types/game';

/**
 * 可扩展的分层立体书 + 休眠局观察窗舞台（A+B Hybrid Layered Diorama Stage）核心类型定义。
 *
 * 双轨扩展设计：
 * - 轨 1（物理实景层）：正交平视空房底图 + 真透明窗外孔版长卷 + 像素锁死人物状态 + 通用家具/伴侣贴纸；
 * - 轨 2（休眠局档案观察层）：光学取景框、打字机时间戳、复古橡皮章/证物便签，支持无限扩展 Buff/主线而不塞爆房间。
 */

/** 舞台可插拔图层槽位 ID（后续可直接扩展新槽位如 'ceiling' | 'desk' | 'windowSill'） */
export type StageSlotId =
  | 'sleeper'
  | 'nightstand'
  | 'floor'
  | 'wall'
  | 'pet';

/** 舞台架构视觉风格变体（支持新旧方案 A/B 实时对比，也可扩展不同主题皮肤） */
export type StageLayoutVariant = 'ortho_bureau' | 'oblique_legacy';

/** 舞台情绪状态 */
export type StageMood = 'calm' | 'anxious' | 'deflation' | 'choice' | 'win' | 'lose';

/** 季节索引：1春 / 2夏 / 3秋 / 4冬 */
export type StageSeason = 1 | 2 | 3 | 4;

/** 人物睡眠表现状态 */
export type SleeperPose = 'deep' | 'anxious' | 'choice';

/** 单个槽位在房间画布（归一化 0–100% 坐标系）中的落位锚点 */
export interface StageAnchorBox {
  /** 左上角或底边中点 X 百分比（0–100） */
  x: number;
  /** 左上角或底边中点 Y 百分比（0–100） */
  y: number;
  /** 宽度百分比（0–100） */
  width: number;
  /** 可选高度百分比（省略则按素材自身纵横比自适应） */
  height?: number;
  /** 锚定方式：'exact' 严格贴合矩形；'bottom-center' 贴地/贴台面摆放；'top-left' 墙面挂件 */
  align: 'exact' | 'bottom-center' | 'top-left';
  /** 图层叠加顺序（建议范围 10–32，留出窗景 L0 与光照/观察窗 L4–L5 空间） */
  zIndex: number;
  /** CSS 混合模式；浅色墙面平面海报可用 'multiply' 实现纸墨套印质感 */
  blend?: 'normal' | 'multiply';
  /** 可选接触阴影（让贴地/贴桌物件自然融入基线） */
  contactShadow?: {
    widthPct: number;
    heightPct: number;
    offsetYPct?: number;
    opacity?: number;
  };
  /** 可选默认微动效类型 */
  motion?: 'none' | 'breathe' | 'pop' | 'hover-bob';
}

/** 窗外时空开口矩形（对齐房间底图抠空的透明窗格区域，归一化 0–100%） */
export interface StageWindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 窗外孔版画长卷资产（支持随 AI 时代从常态无缝演化到通缩/奇点时代） */
export interface StageWindowPanoramas {
  /** 前奇点常态窗景（Era 0） */
  era0Path: string;
  /** AI 通缩/奇点演进窗景（Era 1–3） */
  era2Path: string;
}

/** 墙面实时原生日历锚点（用于旧斜角版，新版正交观察窗改用体制穿孔时间戳） */
export interface StageCalendarAnchor {
  x: number;
  y: number;
  width: number;
  rotateDeg?: number;
}

/** 独立夜景发光热区（渲染在深夜 multiply 压暗层之上，保证手机/显卡/窗光真正发亮） */
export interface StageEmissiveAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 单个可组合房间的完整声明式配置 */
export interface StageRoomDefinition {
  /** 内部唯一键（如 'county' 或 'county_legacy'） */
  key: string;
  /** 归属居住档位 */
  tierId: LivingTierId;
  /** 所属布局变体 */
  variant: StageLayoutVariant;
  label: string;
  /** 规范画布宽高比（默认 16 / 9） */
  aspectRatio: number;
  /** 底图路径（相对 src/，窗户区域需为真 Alpha 透明抠空） */
  baseAssetPath: string;
  /** 可选：窗外真实孔版画全景长卷（缺省时退回代码矢量窗景） */
  windowPanoramas?: StageWindowPanoramas;
  /** 是否开启国家休眠局观察窗取景框 + 证物橡皮章轨 */
  bureauFrame?: boolean;
  /** 推演页紧凑横幅模式下的纵向聚焦裁切位置（0–100） */
  simFocalY: number;
  /** 窗户后方时空层覆盖矩形 */
  windowRect: StageWindowRect;
  /** 动态墙面日历锚点（可选） */
  calendarAnchor?: StageCalendarAnchor;
  /** 人物微特效（Zzz / 失眠手机蓝光 / 抉择光刺）坐标锚点 */
  fxAnchors: {
    zzz: { x: number; y: number; width: number };
    phoneGlow: StageEmissiveAnchor;
    choiceSpark: { x: number; y: number; width: number };
    nightstandGlow: StageEmissiveAnchor;
    windowBeamClip: string;
  };
  /** 房间内各可扩展插槽的锚点坐标表 */
  anchors: Partial<Record<StageSlotId, StageAnchorBox>>;
}

/** 单个精灵贴纸/差分图层素材声明 */
export interface StageAssetDefinition {
  id: string;
  slot: StageSlotId;
  /** 可选：仅绑定特定房间 key（例如像素对齐的床铺人物差分图层）；省略表示跨房间通用贴纸 */
  roomKey?: string;
  /** 相对 src/ 的资源路径 */
  path: string;
  /** 中文语义名称（用于无障碍描述与组合调试标签） */
  label: string;
  /** 可选微调缩放（针对个别物件视觉体量校准，默认 1） */
  scale?: number;
  /** 可选微调纵向偏移百分比（默认 0） */
  offsetYPct?: number;
  /** 可选微调横向偏移百分比（默认 0） */
  offsetXPct?: number;
  /** 可选叠加混合模式覆盖 */
  blend?: 'normal' | 'multiply';
}

/** 声明式槽位选择规则：按 priority 从高到低求值，首个命中生效 */
export interface StageSlotRule {
  id: string;
  slot: StageSlotId;
  /** 规则优先级，越大越优先 */
  priority: number;
  /** 命中的素材 ID */
  assetId: string;
  /** 可选：限定仅某房间 key 生效 */
  roomKey?: string;
  /** 触发条件谓词 */
  when: (input: NormalizedStageInput) => boolean;
}

/** 国家休眠局观察窗边缘证物章/批注签（无限扩展主线/Buff/状态而不塞爆房间内部） */
export interface BureauEvidenceStamp {
  id: string;
  /** 短标签（3–6字，如 'AI寒冬' / '机械飞升' / '通缩降费' / '失眠警戒'） */
  label: string;
  /** 副标/编号（可选，如 'ARC-01' / 'ERA·II'） */
  code?: string;
  /** 视觉样式：双线橡皮章 / 胶带便签 / 档案警报 */
  kind: 'stamp' | 'tag' | 'alert';
  /** 孔版四色语义色 */
  tone: 'teal' | 'ochre' | 'red' | 'ink';
}

/** 声明式证物印章规则（可无限追加新 Buff/主线/彩蛋，自动排布于观察窗边缘） */
export interface BureauEvidenceRule {
  id: string;
  priority: number;
  stamp: BureauEvidenceStamp;
  when: (input: NormalizedStageInput) => boolean;
}

/** 外部传入舞台的统一输入（兼容 SetupScreen 的静态配置与 SimScreen 的实时推演态） */
export interface StageInput {
  tier: LivingTierId;
  /** 可选布局变体（默认 'ortho_bureau'，可在调试器切到 'oblique_legacy' 对比） */
  variant?: StageLayoutVariant;
  investStyle?: InvestStyleId;
  /** V2 角色存在形态（默认 'carbon'） */
  bodyForm?: BodyFormId;
  /** V2 当前宏观世界霸权背景（默认 'model_wars'） */
  worldRegime?: WorldRegimeId;
  /** V2 社会曝光度（0–100） */
  visibility?: number;
  /** V2 隐藏异常暗盒轴（0–100） */
  anomaly?: number;
  /** 是否处于推演页紧凑横幅模式（开启时隐藏顶部脑波条以避让 24px 电报通栏） */
  compact?: boolean;
  cash?: number;
  initialCash?: number;
  monthlyExpense?: number;
  sleepScore?: number;
  aiProgress?: number;
  deflationStage?: 0 | 1 | 2 | 3;
  year?: number;
  /** 真实日历月份 1–12（优先用于展示与推导真实四季） */
  month?: number;
  quarter?: StageSeason;
  mood?: StageMood;
  nightMode?: boolean;
  isCruising?: boolean;
  arcs?: Record<string, ActiveArc>;
  buffs?: ActiveBuff[];
  flags?: string[];
  /** 调试/外部强制覆写某些槽位素材 ID */
  slotOverrides?: Partial<Record<StageSlotId, string | null>>;
}

/** 归一化后的内部求值上下文 */
export interface NormalizedStageInput {
  tier: LivingTierId;
  variant: StageLayoutVariant;
  investStyle: InvestStyleId;
  bodyForm: BodyFormId;
  worldRegime: WorldRegimeId;
  visibility: number;
  anomaly: number;
  compact: boolean;
  cash: number;
  initialCash: number;
  monthlyExpense: number;
  sleepScore: number;
  aiProgress: number;
  deflationStage: 0 | 1 | 2 | 3;
  year: number;
  /** 归一化后的真实日历月份（1–12） */
  month: number;
  quarter: StageSeason;
  mood: StageMood;
  nightMode: boolean;
  isCruising: boolean;
  arcs: Record<string, ActiveArc>;
  buffs: ActiveBuff[];
  flags: string[];
  activeWorldArcId: string | null;
  activePersonalArcId: string | null;
  slotOverrides: Partial<Record<StageSlotId, string | null>>;
}

/** 解析后可直接渲染的单个槽位图层实例 */
export interface ResolvedStageSlot {
  slot: StageSlotId;
  asset: StageAssetDefinition;
  anchor: StageAnchorBox;
  ruleId: string;
}

/** 窗外时空层解析结果 */
export interface ResolvedWindowScene {
  season: StageSeason;
  nightMode: boolean;
  era: 0 | 1 | 2 | 3;
  worldArcId: string | null;
  worldRegime: WorldRegimeId;
  skyLabel: string;
  /** 若房间配置了真实孔版画窗景长卷，解析当前时代权重 (0=纯Era0, 1=纯Era2) */
  aiHorizonBlend: number;
}

/** 最终解析产物：直接驱动 LayeredStage 渲染，且 100% 纯数据可单测 */
export interface ResolvedStageScene {
  room: StageRoomDefinition | null;
  input: NormalizedStageInput;
  windowScene: ResolvedWindowScene;
  sleeperPose: SleeperPose;
  slots: ResolvedStageSlot[];
  /** 国家休眠局观察窗动态证物章/签条（按优先级取最核心的至多 3 枚，保持画面克制） */
  evidenceStamps: BureauEvidenceStamp[];
  /** 人类可读的组合标签列表 */
  activeTags: string[];
  ariaDescription: string;
}

/** 辅助适配器：直接从 SimConfig 构造 StageInput */
export function stageInputFromConfig(
  config: SimConfig,
  extra?: Partial<StageInput>,
): StageInput {
  const defaultVisibility =
    config.livingTier === 'hometown'
      ? 20
      : config.livingTier === 'county'
        ? 30
        : config.livingTier === 'tier1'
          ? 50
          : config.livingTier === 'cyber_hub'
            ? 60
            : config.livingTier === 'hermit_valley'
              ? 10
              : 45;

  return {
    tier: config.livingTier,
    variant: 'ortho_bureau',
    investStyle: config.investStyle,
    bodyForm: 'carbon',
    worldRegime: 'model_wars',
    visibility: defaultVisibility,
    anomaly: 0,
    compact: false,
    cash: config.initialCash,
    initialCash: config.initialCash,
    monthlyExpense: config.monthlyExpense,
    sleepScore: 82,
    aiProgress: 12,
    deflationStage: 0,
    year: 2026,
    month: START_MONTH,
    quarter: getSeasonFromMonth(START_MONTH),
    mood: 'calm',
    nightMode: false,
    ...extra,
  };
}

/** 辅助适配器：直接从 SimState 构造 StageInput */
export function stageInputFromSimState(
  state: SimState,
  extra?: Partial<StageInput>,
): StageInput {
  return {
    tier: state.livingTier,
    variant: 'ortho_bureau',
    investStyle: state.investStyle,
    bodyForm: state.bodyForm,
    worldRegime: state.worldRegime,
    visibility: state.visibility,
    anomaly: state.worldIndices.anomaly,
    compact: true,
    cash: state.cash,
    initialCash: state.config.initialCash,
    monthlyExpense: state.monthlyExpense,
    sleepScore: state.sleepScore,
    aiProgress: state.aiProgress,
    deflationStage: state.deflationStage,
    year: state.year,
    month: state.month,
    quarter: getSeasonFromMonth(state.month),
    arcs: state.arcs,
    buffs: state.buffs,
    flags: state.flags,
    nightMode: true,
    ...extra,
  };
}
