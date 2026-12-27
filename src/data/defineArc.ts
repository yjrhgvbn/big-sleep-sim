/**
 * 强类型主线与回调链构造器（`defineArc`）
 *
 * 设计目标：
 * 1. 单文件内聚：一条 3–4 幕分支大主线（或 2 步小回调链）集中写在一个 `defineArc(...)` 中；
 * 2. 编译期防错：借助 TypeScript `NoInfer<TNodeKey>` 泛型约束，让 `entry` 与所有 `next.node`
 *    在编写时即严格校验为本主线 `nodes` 的合法键名，拼错直接报红；
 * 3. 统一打平输出：编译生成标准 `GameEvent[]`（节点 ID 统一为 `${arcId}:${nodeKey}`），
 *    让模拟器引擎只需维护一张统一的事件索引表，零双轨查表代码。
 */

import type {
  ActiveBuff,
  ArcTrack,
  ArcUpdateEffect,
  EventCategory,
  EventChoice,
  EventEffects,
  EventPoolBucket,
  EventRiskOutcome,
  GameEvent,
  LockedWorldRegimeId,
  SimState,
  TriggerReason,
  TriggerTier,
} from '../types/game';

/** 主线节点内可直接填写的数值/状态效果（主线流转与预约由 next/endArc/branch 自动合成） */
export type ArcEffectInput = Omit<EventEffects, 'arcUpdate' | 'scheduleNext'>;

/** 预约下一幕节点的跳转声明 */
export interface ArcNextSpec<TNodeKey extends string> {
  /** 下一幕在本主线 `nodes` 中的键名（编译期强校验） */
  node: NoInfer<TNodeKey>;
  /** 延迟触发的季度数（至少 1 季） */
  delay: number;
  /** 可选：进度门控等待期间在舞台角落展示的可读提示文案 */
  gateLabel?: string;
}

/** 主线选项中的风险/彩蛋反转分支声明 */
export interface ArcRiskOutcomeSpec<TNodeKey extends string> {
  /** 触发该分支的概率（0–1 之间） */
  chance: number;
  /** 触发后的叙事结果文案 */
  outcomeText: string;
  /** 触发后的基础数值与 Buff 效果 */
  effects?: ArcEffectInput;
  /**
   * 风险分支独立的下一幕跳转：
   * - 若填写 `next` 或 `endArc`，将覆盖父选项的主线流转；
   * - 若两者均省略，默认继承父选项的 `next` / `endArc`，避免翻车分支意外断链。
   */
  next?: ArcNextSpec<TNodeKey>;
  /** 风险分支独立的主线终结或中途退出声明 */
  endArc?: 'completed' | 'aborted';
  /** 风险分支独立记录的分支标签（省略时继承父选项的 branch） */
  branch?: string;
  /** 风险分支独立写入的立场标签（省略时继承父选项的 stance） */
  stance?: string;
  /** 风险分支独立落定的终章尾声印章 ID（省略时继承父选项的 epilogueId） */
  epilogueId?: string;
}

/** 主线节点的二选一互动选项声明 */
export interface ArcChoiceSpec<TNodeKey extends string> {
  /** 选项按钮主标题 */
  label: string;
  /** 选项按钮副标题 */
  subtext: string;
  /** 常规命中时的叙事结果文案 */
  outcomeText: string;
  /** 常规命中时的基础数值与 Buff 效果 */
  effects?: ArcEffectInput;
  /** 常规命中后预约的下一幕节点 */
  next?: ArcNextSpec<TNodeKey>;
  /** 常规命中后结束或中途退出主线（'aborted' 会自动清理残留预约与关联 Buff） */
  endArc?: 'completed' | 'aborted';
  /** 记录该选项落定的分支标签（供结局规则或跨事件判断读取） */
  branch?: string;
  /** 中段写入的立场标识（供后续幕读取，杜绝合流失忆） */
  stance?: string;
  /** 终章落定的尾声印章 ID */
  epilogueId?: string;
  /** 可选：概率触发的风险/反转分支 */
  riskOutcome?: ArcRiskOutcomeSpec<TNodeKey>;
}

/** 主线单个剧情节点的完整声明（支持二选一互动节点或自动结算节点） */
export interface ArcNodeSpec<TNodeKey extends string> {
  /** 本节点所属幕次（从 1 开始，如 1/2/3/4/5） */
  stage: number;
  /** 可选卡片标题（局内已采用无标题呈现，可省略） */
  title?: string;
  /** 卡片情境描述 */
  text: string;
  /** 所属事件大类 */
  category: EventCategory;
  /** V2 节点级调度桶覆盖（缺省继承顶层 spec.bucket） */
  bucket?: EventPoolBucket;
  /** V2 节点级归属霸权覆盖（缺省继承顶层 spec.worldRegime） */
  worldRegime?: LockedWorldRegimeId;
  /** 是否限定碳基肉身（屏蔽电饭煲/营养缸/游魂防穿帮） */
  requiresCarbon?: boolean;
  /** 节点级触发特异性层级（入口节点可覆盖顶层 `spec.triggerTier`） */
  triggerTier?: TriggerTier;
  /** 节点级显式因果/前提标签（入口节点显式填写时覆盖 `spec.triggerReason`，后续幕用于点明上幕前因） */
  triggerReason?: TriggerReason;
  /**
   * 节点级前置条件：
   * - 对入口节点：与顶层 `spec.when` 按 AND 合并；
   * - 对后续节点：在 `pendingSteps` 出队前作为二次有效性复检（不满足则跳过）。
   */
  when?: (state: SimState, nextYear: number) => boolean;
  /** 二选一互动选项（填写后按互动事件处理） */
  choices?: [ArcChoiceSpec<TNodeKey>, ArcChoiceSpec<TNodeKey>];
  /** 自动结算节点的效果（无 choices 时生效） */
  autoEffects?: ArcEffectInput;
  /** 自动结算节点的下一幕跳转（无 choices 时生效） */
  next?: ArcNextSpec<TNodeKey>;
  /** 自动结算节点的终结或退线声明（无 choices 时生效） */
  endArc?: 'completed' | 'aborted';
  /** 自动结算节点的分支标签（无 choices 时生效） */
  branch?: string;
  /** 自动结算节点的立场标识 */
  stance?: string;
  /** 自动结算节点的尾声印章 ID */
  epilogueId?: string;
}

/** 传给 `defineArc` 的整条主线声明对象 */
export interface ArcSpec<TNodeKey extends string> {
  /** 主线全局唯一 ID（生成事件 ID 前缀：`${id}:${nodeKey}`） */
  id: string;
  /** 主线中文名（用于 HUD 状态胶囊展示） */
  name: string;
  /**
   * 互斥轨道：
   * - `'world'`：宏观世界观大主线（进入大主线独立入口池，同轨互斥）
   * - `'personal'`：个人异变大主线（进入大主线独立入口池，同轨互斥）
   * - 省略：轻量多步回调链（不占互斥槽，入口直接进入普通事件池）
   */
  track?: ArcTrack;
  /** V2 默认调度桶 */
  bucket?: EventPoolBucket;
  /** V2 归属世界霸权 ID（世界主线必填） */
  worldRegime?: LockedWorldRegimeId;
  /** 是否整条主线默认限定碳基肉身 */
  requiresCarbon?: boolean;
  /** 入口节点的抽卡权重（缺省为 1） */
  weight?: number;
  /**
   * 入口节点的触发特异性层级：
   * - 带 `track` 的大主线入口缺省自动设为 `'causal'`，可由此项覆盖；
   * - 无 `track` 的轻量 2 步回调链入口缺省不强制指定，由引擎或此项决定。
   */
  triggerTier?: TriggerTier;
  /** 入口节点默认的显式因果/前提标签（若入口节点自身也填写了 `triggerReason`，以节点自身为准） */
  triggerReason?: TriggerReason;
  /** 入口前置触发条件谓词（自动绑定到 entry 节点） */
  when?: (state: SimState, nextYear: number) => boolean;
  /** 入口节点在 `nodes` 中的键名（编译期强校验） */
  entry: NoInfer<TNodeKey>;
  /** 本主线全部节点字典 */
  nodes: Record<TNodeKey, ArcNodeSpec<TNodeKey>>;
}

/** `defineArc` 的标准编译产物 */
export interface ArcDefinition {
  /** 主线唯一 ID */
  id: string;
  /** 主线中文名 */
  name: string;
  /** 所属互斥轨道（缺省为轻量回调链） */
  track?: ArcTrack;
  /** 入口节点的统一事件 ID（格式为 `${id}:${entry}`） */
  entryEventId: string;
  /** 全部节点打平后的标准 GameEvent 数组（入口节点固定排在首位） */
  events: GameEvent[];
}

/** 统一拼接主线节点事件 ID，供引擎或静态测试引用 */
export function formatArcEventId(arcId: string, nodeKey: string): string {
  return `${arcId}:${nodeKey}`;
}

/** 内部：合并入口顶层 when 与节点自身 when（均无则返回 undefined） */
function combineWhen(
  a?: (state: SimState, nextYear: number) => boolean,
  b?: (state: SimState, nextYear: number) => boolean,
): ((state: SimState, nextYear: number) => boolean) | undefined {
  if (a && b) {
    return (state, nextYear) => a(state, nextYear) && b(state, nextYear);
  }
  return a ?? b;
}

/** 内部：为未显式填写 arcId 的新增 Buff 自动绑定当前主线 ID，便于退线一键清理 */
function normalizeBuffForArc(buff: ActiveBuff, arcId: string): ActiveBuff {
  if (buff.arcId !== undefined) return buff;
  return { ...buff, arcId };
}

/** 内部：将基础效果与主线流转声明（next / endArc / branch / stance / epilogueId）编译为标准 EventEffects */
function buildArcEventEffects<TNodeKey extends string>(params: {
  arcId: string;
  arcName: string;
  track?: ArcTrack;
  stage: number;
  totalStages: number;
  baseEffects?: ArcEffectInput;
  next?: ArcNextSpec<TNodeKey>;
  endArc?: 'completed' | 'aborted';
  branch?: string;
  stance?: string;
  epilogueId?: string;
}): EventEffects {
  const {
    arcId,
    arcName,
    track,
    stage,
    totalStages,
    baseEffects,
    next,
    endArc,
    branch,
    stance,
    epilogueId,
  } = params;

  const result: EventEffects = baseEffects ? { ...baseEffects } : {};

  // 自动为主线内新增的 Buff 归属 arcId，确保中途退线（clearBuffs）能彻底回收
  if (result.addBuff) {
    result.addBuff = normalizeBuffForArc(result.addBuff, arcId);
  }

  // 合成主线状态迁移与下一幕预约
  const arcUpdate: ArcUpdateEffect = {
    arcId,
    name: arcName,
    stage,
    totalStages,
  };
  if (track !== undefined) {
    arcUpdate.track = track;
  }
  if (branch !== undefined) {
    arcUpdate.branch = branch;
  }
  if (stance !== undefined) {
    arcUpdate.stance = stance;
  }
  if (epilogueId !== undefined) {
    arcUpdate.epilogueId = epilogueId;
  }

  if (endArc === 'aborted') {
    // 中途退出主线：标记 aborted，同时清理残留队列与归属本主线的临时 Buff，释放互斥轨道
    arcUpdate.status = 'aborted';
    arcUpdate.clearPending = true;
    arcUpdate.clearBuffs = true;
  } else if (endArc === 'completed') {
    // 正常完结主线：标记 completed 并清理冗余待办，但保留永久奖励 Buff（如电饭煲永生）
    arcUpdate.status = 'completed';
    arcUpdate.clearPending = true;
  } else if (next) {
    // 预约下一幕：保持 active 并自动拼接统一事件 ID（透传可读门控文案 gateLabel）
    arcUpdate.status = 'active';
    result.scheduleNext = {
      eventId: formatArcEventId(arcId, next.node),
      delayQuarters: Math.max(1, Math.round(next.delay)),
      arcId,
      ...(next.gateLabel ? { gateLabel: next.gateLabel } : {}),
    };
  } else {
    // 兜底保护：若节点/选项既未预约下一幕也未声明 endArc，默认按正常完结收口，防止永久空占轨道
    arcUpdate.status = 'completed';
    arcUpdate.clearPending = true;
  }

  result.arcUpdate = arcUpdate;
  return result;
}

/** 内部：将单个主线互动选项（含可选 riskOutcome）编译为标准 EventChoice */
function buildArcChoice<TNodeKey extends string>(params: {
  arcId: string;
  arcName: string;
  track?: ArcTrack;
  stage: number;
  totalStages: number;
  choice: ArcChoiceSpec<TNodeKey>;
}): EventChoice {
  const { arcId, arcName, track, stage, totalStages, choice } = params;

  const compiledEffects = buildArcEventEffects({
    arcId,
    arcName,
    track,
    stage,
    totalStages,
    baseEffects: choice.effects,
    next: choice.next,
    endArc: choice.endArc,
    branch: choice.branch,
    stance: choice.stance,
    epilogueId: choice.epilogueId,
  });

  const compiled: EventChoice = {
    label: choice.label,
    subtext: choice.subtext,
    outcomeText: choice.outcomeText,
    effects: compiledEffects,
  };

  if (choice.riskOutcome) {
    const risk = choice.riskOutcome;
    // 若风险分支显式指定了 next 或 endArc，则完全以风险分支为准；否则继承父选项流转防断链
    const hasExplicitRiskFlow = risk.next !== undefined || risk.endArc !== undefined;
    const riskNext = hasExplicitRiskFlow ? risk.next : choice.next;
    const riskEndArc = hasExplicitRiskFlow ? risk.endArc : choice.endArc;
    const riskBranch = risk.branch !== undefined ? risk.branch : choice.branch;
    const riskStance = risk.stance !== undefined ? risk.stance : choice.stance;
    const riskEpilogueId = risk.epilogueId !== undefined ? risk.epilogueId : choice.epilogueId;

    const compiledRisk: EventRiskOutcome = {
      chance: risk.chance,
      outcomeText: risk.outcomeText,
      effects: buildArcEventEffects({
        arcId,
        arcName,
        track,
        stage,
        totalStages,
        baseEffects: risk.effects,
        next: riskNext,
        endArc: riskEndArc,
        branch: riskBranch,
        stance: riskStance,
        epilogueId: riskEpilogueId,
      }),
    };
    compiled.riskOutcome = compiledRisk;
  }

  return compiled;
}

/**
 * 定义一条多幕分支大主线或轻量多步回调链，并编译为标准 `GameEvent[]`。
 *
 * 使用示例：
 * ```ts
 * export const mechaArc = defineArc({
 *   id: 'mecha',
 *   name: '机械飞升',
 *   track: 'personal',
 *   when: (s) => s.aiProgress >= 30 && s.aiProgress <= 60,
 *   entry: 'act1',
 *   nodes: {
 *     act1: { stage: 1, ..., choices: [{ ..., next: { node: 'act2', delay: 2 } }, { ..., endArc: 'aborted' }] },
 *     act2: { stage: 2, ..., endArc: 'completed', branch: 'rice_cooker' },
 *   },
 * });
 * ```
 */
export function defineArc<TNodeKey extends string>(
  spec: ArcSpec<TNodeKey>,
): ArcDefinition {
  if (!Object.prototype.hasOwnProperty.call(spec.nodes, spec.entry)) {
    throw new Error(`defineArc("${spec.id}"): 入口节点 "${spec.entry}" 不存在于 nodes 中`);
  }

  const nodeKeys = Object.keys(spec.nodes) as TNodeKey[];

  // 自动计算本主线总幕数（取所有节点中最大的 stage，至少为 1）
  let totalStages = 1;
  for (const key of nodeKeys) {
    const stage = spec.nodes[key].stage;
    if (stage > totalStages) {
      totalStages = stage;
    }
  }

  // 入口节点排在首位，其余节点保持声明顺序，便于调试与测试遍历
  const orderedKeys: TNodeKey[] = [
    spec.entry,
    ...nodeKeys.filter((key) => key !== spec.entry),
  ];

  const events: GameEvent[] = orderedKeys.map((nodeKey) => {
    const node = spec.nodes[nodeKey];
    const isEntry = nodeKey === spec.entry;
    const eventId = formatArcEventId(spec.id, nodeKey);

    const gameEvent: GameEvent = {
      id: eventId,
      title: node.title,
      text: node.text,
      category: node.category,
      // 主线及回调链的每个节点在单局内最多触发一次
      once: true,
      ...(node.bucket ?? spec.bucket ? { bucket: node.bucket ?? spec.bucket } : {}),
      ...(node.worldRegime ?? spec.worldRegime
        ? { worldRegime: node.worldRegime ?? spec.worldRegime }
        : {}),
      ...(node.requiresCarbon ?? spec.requiresCarbon ? { requiresCarbon: true } : {}),
      arcMeta: {
        arcId: spec.id,
        arcName: spec.name,
        ...(spec.track !== undefined ? { track: spec.track } : {}),
        stage: node.stage,
        totalStages,
        isEntry,
      },
    };

    if (isEntry && spec.weight !== undefined) {
      gameEvent.weight = spec.weight;
    }

    // 触发特异性层级：入口优先取节点覆盖 → 顶层 spec.triggerTier → 大主线默认 'causal'
    const resolvedTriggerTier = isEntry
      ? (node.triggerTier ?? spec.triggerTier ?? (spec.track !== undefined ? 'causal' : undefined))
      : node.triggerTier;
    if (resolvedTriggerTier !== undefined) {
      gameEvent.triggerTier = resolvedTriggerTier;
    }

    // 显式触发前提文案：入口自动继承 spec.triggerReason，若节点自身填写了则覆盖
    const resolvedTriggerReason = isEntry
      ? (node.triggerReason ?? spec.triggerReason)
      : node.triggerReason;
    if (resolvedTriggerReason !== undefined) {
      gameEvent.triggerReason = resolvedTriggerReason;
    }

    const mergedWhen = isEntry ? combineWhen(spec.when, node.when) : node.when;
    if (mergedWhen) {
      gameEvent.when = mergedWhen;
    }

    if (node.choices) {
      const [choiceA, choiceB] = node.choices;
      gameEvent.choices = [
        buildArcChoice({
          arcId: spec.id,
          arcName: spec.name,
          track: spec.track,
          stage: node.stage,
          totalStages,
          choice: choiceA,
        }),
        buildArcChoice({
          arcId: spec.id,
          arcName: spec.name,
          track: spec.track,
          stage: node.stage,
          totalStages,
          choice: choiceB,
        }),
      ];
    } else {
      gameEvent.autoEffects = buildArcEventEffects({
        arcId: spec.id,
        arcName: spec.name,
        track: spec.track,
        stage: node.stage,
        totalStages,
        baseEffects: node.autoEffects,
        next: node.next,
        endArc: node.endArc,
        branch: node.branch,
        stance: node.stance,
        epilogueId: node.epilogueId,
      });
    }

    return gameEvent;
  });

  return {
    id: spec.id,
    name: spec.name,
    ...(spec.track !== undefined ? { track: spec.track } : {}),
    entryEventId: formatArcEventId(spec.id, spec.entry),
    events,
  };
}
