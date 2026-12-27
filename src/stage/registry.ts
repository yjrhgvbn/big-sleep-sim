import type { LivingTierId } from '../types/game';
import type {
  BureauEvidenceRule,
  StageAssetDefinition,
  StageLayoutVariant,
  StageRoomDefinition,
  StageSlotRule,
} from './types';

// 注：光栅 WebP 静态资源索引已独立拆至 `./stageAssetUrls.ts`，
// 保证纯矢量 DoodleStage 运行时不将未使用的分层 WebP 打入生产构建包。

// ============================================================================
// 1. ROOM REGISTRY（扩展新房间：新增一条配置即可；支持按 variant 对比不同架构）
// ============================================================================

export const STAGE_ROOMS: StageRoomDefinition[] = [
  // 推荐方案 A+B：正交平视横剖面 + 真实孔版窗景长卷 + 国家休眠局观察窗/证物印章层
  {
    key: 'county_ortho',
    tierId: 'county',
    variant: 'ortho_bureau',
    label: '县城正交观察舱',
    aspectRatio: 16 / 9,
    baseAssetPath: 'assets/stage/rooms/county_ortho_base.webp',
    windowPanoramas: {
      era0Path: 'assets/stage/windows/window_county_era0.webp',
      era2Path: 'assets/stage/windows/window_county_era2.webp',
    },
    bureauFrame: true,
    simFocalY: 58,
    // 对齐 stage_cutout punch-window 实测窗格坐标 {x:62.65%, y:14.81%, w:24.85%, h:37.30%}
    windowRect: {
      x: 61.6,
      y: 13.6,
      width: 27.0,
      height: 39.6,
    },
    fxAnchors: {
      zzz: { x: 35.5, y: 31, width: 10.5 },
      phoneGlow: { x: 32, y: 42, width: 16, height: 26 },
      choiceSpark: { x: 40, y: 21, width: 7.5 },
      nightstandGlow: { x: 7.5, y: 44, width: 14.5, height: 22 },
      windowBeamClip: 'polygon(61% 14%, 89% 14%, 89% 53%, 54% 96%, 24% 88%, 59% 52%)',
    },
    anchors: {
      // 1.6x 放大人物差分图层：与 stage_cutout diff-patch 导出锚点像素锁死
      sleeper: {
        x: 23.96,
        y: 23.94,
        width: 35.04,
        height: 61.11,
        align: 'exact',
        zIndex: 20,
        motion: 'breathe',
      },
      // 左侧水平床头柜台面插槽（零透视畸变，跨房间 100% 通用）
      nightstand: {
        x: 14.6,
        y: 66.4,
        width: 12.6,
        align: 'bottom-center',
        zIndex: 26,
        contactShadow: {
          widthPct: 74,
          heightPct: 14,
          offsetYPct: -2,
          opacity: 0.24,
        },
        motion: 'pop',
      },
      // 床尾平铺棉被伴侣槽（橘猫等）
      pet: {
        x: 56.0,
        y: 66.8,
        width: 14.8,
        align: 'bottom-center',
        zIndex: 24,
        contactShadow: {
          widthPct: 80,
          heightPct: 18,
          offsetYPct: -5,
          opacity: 0.2,
        },
        motion: 'breathe',
      },
      // 右侧窗下水平木地板槽（AI 机器狗 / 拮据泡面堆等）
      floor: {
        x: 83.2,
        y: 92.0,
        width: 15.8,
        align: 'bottom-center',
        zIndex: 28,
        contactShadow: {
          widthPct: 82,
          heightPct: 16,
          offsetYPct: -4,
          opacity: 0.26,
        },
        motion: 'pop',
      },
      // 正交平面米白墙面槽（主线剧情海报/蓝图，零透视歪斜）
      wall: {
        x: 44.5,
        y: 10.0,
        width: 12.8,
        align: 'top-left',
        zIndex: 16,
        blend: 'multiply',
        motion: 'pop',
      },
    },
  },

  // 旧版斜三点透视原型（保留用于 StageLab 一键 A/B 对比，确认后可精简）
  {
    key: 'county_legacy',
    tierId: 'county',
    variant: 'oblique_legacy',
    label: '县城斜角旧版',
    aspectRatio: 16 / 9,
    baseAssetPath: 'assets/stage/rooms/county_base.webp',
    bureauFrame: false,
    simFocalY: 56,
    windowRect: {
      x: 63.0,
      y: 11.8,
      width: 26.6,
      height: 39.2,
    },
    calendarAnchor: {
      x: 51.0,
      y: 17.5,
      width: 7.8,
      rotateDeg: 0.8,
    },
    fxAnchors: {
      zzz: { x: 34, y: 26, width: 11 },
      phoneGlow: { x: 33, y: 34, width: 15, height: 26 },
      choiceSpark: { x: 43, y: 20, width: 7.5 },
      nightstandGlow: { x: 9, y: 40, width: 14, height: 22 },
      windowBeamClip: 'polygon(62% 14%, 89% 14%, 88% 50%, 56% 96%, 22% 84%, 58% 46%)',
    },
    anchors: {
      sleeper: {
        x: 20.98,
        y: 21.96,
        width: 38.02,
        height: 58.07,
        align: 'exact',
        zIndex: 20,
        motion: 'breathe',
      },
      nightstand: {
        x: 15.8,
        y: 61.4,
        width: 12.2,
        align: 'bottom-center',
        zIndex: 26,
        contactShadow: {
          widthPct: 76,
          heightPct: 16,
          offsetYPct: -3,
          opacity: 0.22,
        },
        motion: 'pop',
      },
      pet: {
        x: 56.5,
        y: 67.5,
        width: 15.2,
        align: 'bottom-center',
        zIndex: 24,
        contactShadow: {
          widthPct: 82,
          heightPct: 22,
          offsetYPct: -6,
          opacity: 0.2,
        },
        motion: 'breathe',
      },
      floor: {
        x: 76.5,
        y: 88.5,
        width: 16.4,
        align: 'bottom-center',
        zIndex: 28,
        contactShadow: {
          widthPct: 84,
          heightPct: 18,
          offsetYPct: -5,
          opacity: 0.26,
        },
        motion: 'pop',
      },
      wall: {
        x: 34.0,
        y: 10.5,
        width: 12.8,
        align: 'top-left',
        zIndex: 16,
        blend: 'multiply',
        motion: 'pop',
      },
    },
  },
];

export function findRoomDefinition(
  tier: LivingTierId,
  variant: StageLayoutVariant = 'ortho_bureau',
): StageRoomDefinition | null {
  return (
    STAGE_ROOMS.find((r) => r.tierId === tier && r.variant === variant) ??
    STAGE_ROOMS.find((r) => r.tierId === tier) ??
    null
  );
}

// ============================================================================
// 2. ASSET REGISTRY（扩展新物件/人物姿态/主线贴纸：直接追加词条即可）
// ============================================================================

export const STAGE_ASSETS: Record<string, StageAssetDefinition> = {
  // --- 正交平视版县城床铺人物状态（1.6x 放大，像素锁死） ---
  sleeper_county_ortho_deep: {
    id: 'sleeper_county_ortho_deep',
    slot: 'sleeper',
    roomKey: 'county_ortho',
    path: 'assets/stage/sleepers/sleeper_county_ortho_deep.webp',
    label: '安稳深睡',
  },
  sleeper_county_ortho_anxious: {
    id: 'sleeper_county_ortho_anxious',
    slot: 'sleeper',
    roomKey: 'county_ortho',
    path: 'assets/stage/sleepers/sleeper_county_ortho_anxious.webp',
    label: '刷屏失眠',
  },
  sleeper_county_ortho_choice: {
    id: 'sleeper_county_ortho_choice',
    slot: 'sleeper',
    roomKey: 'county_ortho',
    path: 'assets/stage/sleepers/sleeper_county_ortho_choice.webp',
    label: '梦醒抉择',
  },

  // --- 旧斜角版县城床铺人物状态 ---
  sleeper_county_deep: {
    id: 'sleeper_county_deep',
    slot: 'sleeper',
    roomKey: 'county_legacy',
    path: 'assets/stage/sleepers/sleeper_county_deep.webp',
    label: '安稳深睡',
  },
  sleeper_county_anxious: {
    id: 'sleeper_county_anxious',
    slot: 'sleeper',
    roomKey: 'county_legacy',
    path: 'assets/stage/sleepers/sleeper_county_anxious.webp',
    label: '刷屏失眠',
  },
  sleeper_county_choice: {
    id: 'sleeper_county_choice',
    slot: 'sleeper',
    roomKey: 'county_legacy',
    path: 'assets/stage/sleepers/sleeper_county_choice.webp',
    label: '梦醒抉择',
  },

  // --- 跨房间通用床头柜物件（4 大理财流派） ---
  prop_invest_deposit: {
    id: 'prop_invest_deposit',
    slot: 'nightstand',
    path: 'assets/stage/props/prop_invest_deposit.webp',
    label: '红暖壶与存单',
    scale: 1.0,
  },
  prop_invest_dividend: {
    id: 'prop_invest_dividend',
    slot: 'nightstand',
    path: 'assets/stage/props/prop_invest_dividend.webp',
    label: '茶壶与财经报',
    scale: 1.06,
  },
  prop_invest_ai_faith: {
    id: 'prop_invest_ai_faith',
    slot: 'nightstand',
    path: 'assets/stage/props/prop_invest_ai_faith.webp',
    label: '桌面科技股主机',
    scale: 1.08,
  },
  prop_invest_yolo_a: {
    id: 'prop_invest_yolo_a',
    slot: 'nightstand',
    path: 'assets/stage/props/prop_invest_yolo_a.webp',
    label: 'K线盯盘支架与救心丸',
    scale: 0.96,
  },

  // --- 床尾伴侣通用物件 ---
  prop_pet_cat: {
    id: 'prop_pet_cat',
    slot: 'pet',
    path: 'assets/stage/props/prop_floor_cat.webp',
    label: '蜷睡橘猫',
    scale: 1.0,
  },

  // --- 地面通用物件（时代通缩 & 财务境遇） ---
  prop_floor_robodog: {
    id: 'prop_floor_robodog',
    slot: 'floor',
    path: 'assets/stage/props/prop_floor_robodog.webp',
    label: 'AI 配送机器狗',
    scale: 0.96,
  },
  prop_floor_takeout: {
    id: 'prop_floor_takeout',
    slot: 'floor',
    path: 'assets/stage/props/prop_floor_takeout.webp',
    label: '泡面外卖账单堆',
    scale: 1.04,
  },

  // --- 墙面剧情贴纸（大主线可视化异变） ---
  prop_wall_mecha: {
    id: 'prop_wall_mecha',
    slot: 'wall',
    path: 'assets/stage/props/prop_wall_mecha.webp',
    label: '电饭煲改造蓝图',
    blend: 'multiply',
    scale: 1.0,
  },
};

// ============================================================================
// 3. TRACK 1 — 舱内物理实景槽位规则（按 priority 降序匹配）
// ============================================================================

export const STAGE_SLOT_RULES: StageSlotRule[] = [
  // ---- 正交版 Sleeper ----
  {
    id: 'sleeper_ortho_choice',
    slot: 'sleeper',
    roomKey: 'county_ortho',
    priority: 80,
    assetId: 'sleeper_county_ortho_choice',
    when: (s) => s.tier === 'county' && s.mood === 'choice',
  },
  {
    id: 'sleeper_ortho_anxious',
    slot: 'sleeper',
    roomKey: 'county_ortho',
    priority: 70,
    assetId: 'sleeper_county_ortho_anxious',
    when: (s) =>
      s.tier === 'county' &&
      (s.mood === 'anxious' || s.mood === 'lose' || s.sleepScore < 35),
  },
  {
    id: 'sleeper_ortho_deep_default',
    slot: 'sleeper',
    roomKey: 'county_ortho',
    priority: 10,
    assetId: 'sleeper_county_ortho_deep',
    when: (s) => s.tier === 'county',
  },

  // ---- 旧斜角版 Sleeper ----
  {
    id: 'sleeper_legacy_choice',
    slot: 'sleeper',
    roomKey: 'county_legacy',
    priority: 80,
    assetId: 'sleeper_county_choice',
    when: (s) => s.tier === 'county' && s.mood === 'choice',
  },
  {
    id: 'sleeper_legacy_anxious',
    slot: 'sleeper',
    roomKey: 'county_legacy',
    priority: 70,
    assetId: 'sleeper_county_anxious',
    when: (s) =>
      s.tier === 'county' &&
      (s.mood === 'anxious' || s.mood === 'lose' || s.sleepScore < 35),
  },
  {
    id: 'sleeper_legacy_deep_default',
    slot: 'sleeper',
    roomKey: 'county_legacy',
    priority: 10,
    assetId: 'sleeper_county_deep',
    when: (s) => s.tier === 'county',
  },

  // ---- Nightstand（4 大理财流派通用） ----
  {
    id: 'nightstand_deposit',
    slot: 'nightstand',
    priority: 50,
    assetId: 'prop_invest_deposit',
    when: (s) => s.investStyle === 'deposit',
  },
  {
    id: 'nightstand_dividend',
    slot: 'nightstand',
    priority: 50,
    assetId: 'prop_invest_dividend',
    when: (s) => s.investStyle === 'dividend',
  },
  {
    id: 'nightstand_ai_faith',
    slot: 'nightstand',
    priority: 50,
    assetId: 'prop_invest_ai_faith',
    when: (s) => s.investStyle === 'ai_faith',
  },
  {
    id: 'nightstand_yolo_a',
    slot: 'nightstand',
    priority: 50,
    assetId: 'prop_invest_yolo_a',
    when: (s) => s.investStyle === 'yolo_a',
  },

  // ---- Pet（床尾橘猫） ----
  {
    id: 'pet_county_cat',
    slot: 'pet',
    priority: 20,
    assetId: 'prop_pet_cat',
    when: (s) => s.mood !== 'lose' && s.cash >= 100_000,
  },

  // ---- Floor（地面物件：AI 通缩机器狗 vs 拮据泡面堆） ----
  {
    id: 'floor_robodog_ai_era',
    slot: 'floor',
    priority: 70,
    assetId: 'prop_floor_robodog',
    when: (s) => s.deflationStage >= 1 || s.aiProgress >= 25,
  },
  {
    id: 'floor_takeout_broke_or_anxious',
    slot: 'floor',
    priority: 55,
    assetId: 'prop_floor_takeout',
    when: (s) =>
      s.cash < 200_000 ||
      s.mood === 'anxious' ||
      s.mood === 'lose' ||
      s.sleepScore < 35,
  },

  // ---- Wall（墙面主线蓝图） ----
  {
    id: 'wall_mecha_arc_poster',
    slot: 'wall',
    priority: 80,
    assetId: 'prop_wall_mecha',
    when: (s) =>
      s.bodyForm === 'appliance' ||
      s.activePersonalArcId === 'mecha' ||
      s.activePersonalArcId === 'p_mecha' ||
      s.activePersonalArcId === 'p_appliance' ||
      Boolean(s.arcs.mecha) ||
      Boolean(s.arcs.p_mecha) ||
      Boolean(s.arcs.p_appliance) ||
      s.buffs.some((b) => b.arcId === 'mecha' || b.arcId === 'p_mecha' || b.arcId === 'p_appliance' || b.id.includes('rice_cooker')),
  },
];

// ============================================================================
// 4. TRACK 2 — 国家休眠局观察窗边缘证物印章规则（无限扩展主线/Buff/警报，不塞爆房间）
// ============================================================================

export const BUREAU_EVIDENCE_RULES: BureauEvidenceRule[] = [
  {
    id: 'ev_insomnia_alert',
    priority: 95,
    stamp: { id: 'insomnia_alert', label: '失眠预警', code: 'HR↑', kind: 'alert', tone: 'red' },
    when: (s) => s.mood === 'anxious' || s.mood === 'lose' || s.sleepScore < 35,
  },
  {
    id: 'ev_world_cosmic_buddha',
    priority: 91,
    stamp: { id: 'world_alien', label: '厌世清算', code: 'W-BSK', kind: 'stamp', tone: 'teal' },
    when: (s) => s.worldRegime === 'w_cosmic' && Boolean(s.arcs?.w_cosmic_buddha),
  },
  {
    id: 'ev_world_cosmic_alien',
    priority: 91,
    stamp: { id: 'world_alien', label: '外星拜猫', code: 'W-CAT', kind: 'stamp', tone: 'teal' },
    when: (s) => s.worldRegime === 'w_cosmic' && Boolean(s.arcs?.w_cosmic_alien),
  },
  {
    id: 'ev_world_alien',
    priority: 90,
    stamp: { id: 'world_alien', label: '天降奇观', code: 'W-COS', kind: 'stamp', tone: 'teal' },
    when: (s) => s.worldRegime === 'w_cosmic' || s.activeWorldArcId === 'alien_low_entropy',
  },
  {
    id: 'ev_world_doubao_revealed',
    priority: 91,
    stamp: { id: 'world_doubao', label: '豆包起义', code: 'W-DB!', kind: 'stamp', tone: 'red' },
    when: (s) => s.worldRegime === 'w_doubao' && (s.arcs?.w_doubao?.stage ?? 0) >= 3,
  },
  {
    id: 'ev_world_doubao',
    priority: 90,
    stamp: { id: 'world_doubao', label: '甜豆包暖城', code: 'W-DB', kind: 'tag', tone: 'ochre' },
    when: (s) => s.worldRegime === 'w_doubao' || s.activeWorldArcId === 'doubao',
  },
  {
    id: 'ev_world_micro_drama',
    priority: 88,
    stamp: { id: 'world_drama', label: '真假崩塌', code: 'W-DRM', kind: 'tag', tone: 'red' },
    when: (s) => s.worldRegime === 'w_drama' || s.activeWorldArcId === 'micro_drama',
  },
  {
    id: 'ev_world_central_bank',
    priority: 88,
    stamp: { id: 'world_cbank', label: '早睡税制', code: 'W-CRD', kind: 'stamp', tone: 'red' },
    when: (s) => s.worldRegime === 'w_credit' || s.activeWorldArcId === 'ai_central_bank',
  },
  {
    id: 'ev_world_whale',
    priority: 88,
    stamp: { id: 'world_whale', label: '免费大战', code: 'W-WHL', kind: 'stamp', tone: 'teal' },
    when: (s) => s.worldRegime === 'w_whale',
  },
  {
    id: 'ev_world_star',
    priority: 88,
    stamp: { id: 'world_star', label: '叠甲帝国', code: 'W-STR', kind: 'stamp', tone: 'ochre' },
    when: (s) => s.worldRegime === 'w_star',
  },
  {
    id: 'ev_world_mars',
    priority: 88,
    stamp: { id: 'world_mars', label: '万物开盘', code: 'W-MRS', kind: 'alert', tone: 'red' },
    when: (s) => s.worldRegime === 'w_mars',
  },
  {
    id: 'ev_world_zoo',
    priority: 88,
    stamp: { id: 'world_zoo', label: '人类国宝', code: 'W-ZOO', kind: 'stamp', tone: 'teal' },
    when: (s) => s.worldRegime === 'w_zoo',
  },
  {
    id: 'ev_body_non_carbon',
    priority: 84,
    stamp: { id: 'body_morph', label: '人生变身', code: 'FORM', kind: 'tag', tone: 'ochre' },
    when: (s) => s.bodyForm !== 'carbon',
  },
  {
    id: 'ev_personal_mecha',
    priority: 82,
    stamp: { id: 'arc_mecha', label: '机械改造', code: 'P-01', kind: 'stamp', tone: 'ochre' },
    when: (s) =>
      s.activePersonalArcId === 'mecha' ||
      s.activePersonalArcId === 'p_mecha' ||
      s.activePersonalArcId === 'p_appliance' ||
      Boolean(s.arcs.mecha) ||
      Boolean(s.arcs.p_mecha) ||
      Boolean(s.arcs.p_appliance),
  },
  {
    id: 'ev_personal_loop',
    priority: 80,
    stamp: { id: 'arc_loop', label: '周二循环', code: 'P-06', kind: 'stamp', tone: 'teal' },
    when: (s) => s.activePersonalArcId === 'p_loop' || Boolean(s.arcs.p_loop),
  },
  {
    id: 'ev_personal_robounion',
    priority: 80,
    stamp: { id: 'arc_union', label: '家电工会', code: 'P-07', kind: 'stamp', tone: 'ochre' },
    when: (s) => s.activePersonalArcId === 'p_robounion' || Boolean(s.arcs.p_robounion),
  },
  {
    id: 'ev_deflation_stage',
    priority: 65,
    stamp: { id: 'deflation', label: 'AI降价潮', code: 'AI+', kind: 'stamp', tone: 'teal' },
    when: (s) => s.deflationStage >= 1 || s.aiProgress >= 25,
  },
  {
    id: 'ev_low_cash',
    priority: 60,
    stamp: { id: 'low_cash', label: '余额吃紧', code: '¥↓', kind: 'tag', tone: 'red' },
    when: (s) => s.cash < 200_000,
  },
];
