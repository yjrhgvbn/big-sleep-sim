import { START_MONTH, formatMonthLabel, getSeasonFromMonth } from '../engine/presets';
import {
  BUREAU_EVIDENCE_RULES,
  STAGE_ASSETS,
  STAGE_SLOT_RULES,
  findRoomDefinition,
} from './registry';
import type {
  BureauEvidenceStamp,
  NormalizedStageInput,
  ResolvedStageScene,
  ResolvedStageSlot,
  SleeperPose,
  StageInput,
  StageSeason,
  StageSlotId,
} from './types';

const SEASON_CN: Record<StageSeason, string> = {
  1: '春',
  2: '夏',
  3: '秋',
  4: '冬',
};

/** 兼容旧调用仅传 quarter 未传 month 时的代表月份映射 */
const FALLBACK_MONTH_BY_SEASON: Record<StageSeason, number> = {
  1: 3,
  2: 6,
  3: 9,
  4: 12,
};

const ERA_CN: Record<0 | 1 | 2 | 3, string> = {
  0: '正常物价期',
  1: '物价降1档·AI起风',
  2: '物价降2档·无人配送',
  3: '物价降3档·AI快接管了',
};

function findActiveArcByTrack(
  arcs: NormalizedStageInput['arcs'],
  track: 'world' | 'personal',
): string | null {
  for (const [arcId, arc] of Object.entries(arcs)) {
    if (arc.track === track && (arc.status === 'active' || arc.status === 'completed')) {
      return arcId;
    }
  }
  return null;
}

export function normalizeStageInput(input: StageInput): NormalizedStageInput {
  const arcs = input.arcs ?? {};
  const cash = input.cash ?? input.initialCash ?? 500_000;
  const initialCash = input.initialCash ?? cash;
  const aiProgress = Math.max(0, Math.min(100, input.aiProgress ?? 12));
  const derivedEra: 0 | 1 | 2 | 3 =
    input.deflationStage ??
    (aiProgress >= 75 ? 3 : aiProgress >= 50 ? 2 : aiProgress >= 25 ? 1 : 0);

  const normalizedMonth =
    input.month !== undefined
      ? Math.max(1, Math.min(12, Math.round(input.month)))
      : input.quarter !== undefined
        ? FALLBACK_MONTH_BY_SEASON[input.quarter]
        : START_MONTH;
  const normalizedSeason: StageSeason =
    input.month !== undefined
      ? getSeasonFromMonth(normalizedMonth)
      : (input.quarter ?? getSeasonFromMonth(normalizedMonth));

  return {
    tier: input.tier,
    variant: input.variant ?? 'ortho_bureau',
    investStyle: input.investStyle ?? 'deposit',
    bodyForm: input.bodyForm ?? 'carbon',
    worldRegime: input.worldRegime ?? 'model_wars',
    visibility: Math.max(0, Math.min(100, input.visibility ?? 40)),
    anomaly: Math.max(0, Math.min(100, input.anomaly ?? 0)),
    compact: input.compact ?? false,
    cash,
    initialCash,
    monthlyExpense: input.monthlyExpense ?? 3200,
    sleepScore: Math.max(0, Math.min(100, input.sleepScore ?? 80)),
    aiProgress,
    deflationStage: derivedEra,
    year: input.year ?? 2026,
    month: normalizedMonth,
    quarter: normalizedSeason,
    mood: input.mood ?? 'calm',
    nightMode: input.nightMode ?? false,
    isCruising: input.isCruising ?? false,
    arcs,
    buffs: input.buffs ?? [],
    flags: input.flags ?? [],
    activeWorldArcId: findActiveArcByTrack(arcs, 'world'),
    activePersonalArcId: findActiveArcByTrack(arcs, 'personal'),
    slotOverrides: input.slotOverrides ?? {},
  };
}

function resolveSleeperPose(s: NormalizedStageInput): SleeperPose {
  if (s.mood === 'choice') return 'choice';
  if (s.mood === 'anxious' || s.mood === 'lose' || s.sleepScore < 35) return 'anxious';
  return 'deep';
}

function resolveEvidenceStamps(s: NormalizedStageInput): BureauEvidenceStamp[] {
  const matched: BureauEvidenceStamp[] = [];
  const seen = new Set<string>();

  const sortedRules = [...BUREAU_EVIDENCE_RULES].sort((a, b) => b.priority - a.priority);
  for (const rule of sortedRules) {
    if (!rule.when(s)) continue;
    if (seen.has(rule.stamp.id)) continue;
    seen.add(rule.stamp.id);
    matched.push(rule.stamp);
    if (matched.length >= 2) break;
  }

  // 动态注入运行中未专门配图的 Buff 标签（自动扩展能力：新加 Buff 无需改图也能上观察窗！）
  if (matched.length < 2) {
    for (const buff of s.buffs) {
      const id = `buff_${buff.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const remMonths =
        buff.remainingMonths ??
        (buff.remainingQuarters !== undefined ? buff.remainingQuarters * 3 : undefined);
      matched.push({
        id,
        label: buff.label.slice(0, 8),
        code: remMonths !== undefined ? `${remMonths}月` : '常驻',
        kind: 'tag',
        tone: buff.expenseMult && buff.expenseMult < 1 ? 'teal' : 'ochre',
      });
      if (matched.length >= 2) break;
    }
  }

  return matched;
}

/**
 * 纯函数：根据当前游戏状态、房间变体与双轨规则表，解析完整的分层立体书 + 观察窗场景组合。
 */
export function resolveStageScene(
  rawInput: StageInput,
  options?: {
    skipAssetExistenceCheck?: boolean;
    /** 可选资源存在性校验回调（光栅舞台传入 resolveStageAssetUrl 探测，纯矢量舞台无需绑定光栅清单） */
    assetExists?: (relativePath: string) => boolean;
  },
): ResolvedStageScene {
  const input = normalizeStageInput(rawInput);
  const room = findRoomDefinition(input.tier, input.variant);
  const sleeperPose = resolveSleeperPose(input);
  const seasonLabel = `${formatMonthLabel(input.year, input.month)}(${SEASON_CN[input.quarter]})`;

  // 窗外时代孔版画混合权重：Era 0 -> 0，Era 1 -> 0.55，Era 2/3 -> 1
  const aiHorizonBlend =
    input.deflationStage >= 2
      ? 1
      : input.deflationStage === 1
        ? 0.58
        : input.aiProgress >= 25
          ? 0.55
          : 0;

  const windowScene = {
    season: input.quarter,
    nightMode: input.nightMode,
    era: input.deflationStage,
    worldArcId: input.activeWorldArcId,
    worldRegime: input.worldRegime,
    skyLabel: `${input.nightMode ? '深夜' : '日间'}·${SEASON_CN[input.quarter]}·${ERA_CN[input.deflationStage]}`,
    aiHorizonBlend,
  };

  const evidenceStamps = resolveEvidenceStamps(input);

  if (!room) {
    return {
      room: null,
      input,
      windowScene,
      sleeperPose,
      slots: [],
      evidenceStamps,
      activeTags: [seasonLabel],
      ariaDescription: `休眠舱舞台（${seasonLabel}）`,
    };
  }

  const slotIds = Object.keys(room.anchors) as StageSlotId[];
  const slots: ResolvedStageSlot[] = [];

  for (const slot of slotIds) {
    const anchor = room.anchors[slot];
    if (!anchor) continue;

    // 1. 允许外部/调试器显式覆写或清空（null = 强制留空）
    if (Object.prototype.hasOwnProperty.call(input.slotOverrides, slot)) {
      const overrideId = input.slotOverrides[slot];
      if (!overrideId) continue;
      const asset = STAGE_ASSETS[overrideId];
      if (!asset) continue;
      if (!options?.skipAssetExistenceCheck && options?.assetExists && !options.assetExists(asset.path)) continue;
      slots.push({ slot, asset, anchor, ruleId: 'override' });
      continue;
    }

    // 2. 按规则 priority 从高到低求值，首个命中且资源存在者生效
    const candidates = STAGE_SLOT_RULES.filter(
      (r) => r.slot === slot && (!r.roomKey || r.roomKey === room.key),
    ).sort((a, b) => b.priority - a.priority);

    for (const rule of candidates) {
      if (!rule.when(input)) continue;
      const asset = STAGE_ASSETS[rule.assetId];
      if (!asset) continue;
      if (asset.roomKey && asset.roomKey !== room.key) continue;
      if (!options?.skipAssetExistenceCheck && options?.assetExists && !options.assetExists(asset.path)) continue;
      slots.push({ slot, asset, anchor, ruleId: rule.id });
      break;
    }
  }

  slots.sort((a, b) => a.anchor.zIndex - b.anchor.zIndex);

  const activeTags = [
    room.label,
    seasonLabel,
    ...slots.map((item) => item.asset.label),
    ...evidenceStamps.map((st) => `章:${st.label}`),
  ];

  const ariaDescription = `${room.label}分层实景：${windowScene.skyLabel}，包含${slots.map((s) => s.asset.label).join('、') || '空房陈设'}`;

  return {
    room,
    input,
    windowScene,
    sleeperPose,
    slots,
    evidenceStamps,
    activeTags,
    ariaDescription,
  };
}
