/**
 * 《大睡理论模拟器》V4.0 · 336 张极致轻量互动剧全精品事件库统一聚合与索引模块
 *
 * 汇总 4 大分册共 336 条 100% 无标题 3 秒冷幽默精品事件（51 张重量级命运抉择 + 285 张丝滑故事流自动卡）：
 * - 分册一 `WORLD_REGIME_EVENT_LIST`（173 条：8 大核心平行世界主线与三波次生态，34 命运抉择 + 139 故事流）
 * - 分册二 `PERSONAL_ROUTE_EVENT_LIST`（67 条：7 条 2 幕微型奇遇 21 + 6 形态回响 14 + 8 世道跨轨共振 32，7 变身抉择 + 60 故事流）
 * - 分册三 `PROLOGUE_LOCATION_EVENT_LIST`（53 条：开局定调 12 + 百模序幕 12 + 先兆 4 + 暗盒引信 5 + 六大住处 18 + 秘境邀请 2，4 抉择 + 49 故事流）
 * - 分册四 `CORE_SURVIVAL_EVENT_LIST`（43 条：重磅生存理财博弈 6 抉择 + 37 经典/未来玩梗/怪谈故事流）
 */

import type { GameEvent, LockedWorldRegimeId, SimState } from '../../types/game';
import type { ArcDefinition } from '../defineArc';
import { LOCKED_WORLD_REGIMES } from '../worldRegimes';
import { WORLD_REGIME_EVENT_LIST } from './worldRegimeEvents';
import { PERSONAL_ROUTE_EVENT_LIST } from './personalRouteEvents';
import { PROLOGUE_LOCATION_EVENT_LIST } from './prologueLocationEvents';
import { CORE_SURVIVAL_EVENT_LIST } from './coreSurvivalEvents';
import {
  WORLD_EPILOGUES,
  PERSONAL_EPILOGUES,
  resolveWorldEpilogue,
  resolvePersonalEpilogue,
} from './epilogues';

export {
  WORLD_REGIME_EVENT_LIST,
  PERSONAL_ROUTE_EVENT_LIST,
  PROLOGUE_LOCATION_EVENT_LIST,
  CORE_SURVIVAL_EVENT_LIST,
  WORLD_EPILOGUES,
  PERSONAL_EPILOGUES,
  resolveWorldEpilogue,
  resolvePersonalEpilogue,
};

/** V4 全量事件池（精确 336 条唯一可玩事件） */
export const EVENTS: GameEvent[] = [
  ...WORLD_REGIME_EVENT_LIST,
  ...PERSONAL_ROUTE_EVENT_LIST,
  ...PROLOGUE_LOCATION_EVENT_LIST,
  ...CORE_SURVIVAL_EVENT_LIST,
];

/** 按事件 ID 快速索引的只读 Map（供引擎、UI 残局恢复与静态图校验使用） */
export const EVENT_MAP: Map<string, GameEvent> = new Map(
  EVENTS.map((event) => [event.id, event]),
);

/**
 * 按 8 大核心平行世界霸权分组的事件索引表（每霸权 ≥20 条：核心幕 + 专属生态），
 * 不含 cross_echo 跨轨共振池，方便引擎、图鉴与内容门禁按霸权检索。
 */
export const WORLD_REGIME_EVENTS: Record<LockedWorldRegimeId, GameEvent[]> = Object.fromEntries(
  LOCKED_WORLD_REGIMES.map((regime) => [
    regime.id,
    WORLD_REGIME_EVENT_LIST.filter((ev) => ev.worldRegime === regime.id),
  ]),
) as Record<LockedWorldRegimeId, GameEvent[]>;

/**
 * 自动聚合全部带互斥轨道（`world` 9 条含奇观双璧 + `personal` 7 条 = 16 条）的大主线定义清单，
 * 供跨局轮换、主线图鉴统计与 DFS 全节点可达性校验直接消费。
 */
export const MAJOR_ARCS: ArcDefinition[] = (() => {
  const byArc = new Map<string, GameEvent[]>();
  for (const ev of EVENTS) {
    const am = ev.arcMeta;
    if (!am || !am.track) continue;
    const list = byArc.get(am.arcId) ?? [];
    list.push(ev);
    byArc.set(am.arcId, list);
  }

  const arcs: ArcDefinition[] = [];
  for (const [arcId, list] of byArc.entries()) {
    const entry = list.find((e) => e.arcMeta?.isEntry);
    if (!entry || !entry.arcMeta) continue;
    const ordered = [entry, ...list.filter((e) => e.id !== entry.id)];
    arcs.push({
      id: arcId,
      name: entry.arcMeta.arcName,
      track: entry.arcMeta.track,
      entryEventId: entry.id,
      events: ordered,
    });
  }
  return arcs;
})();

/** 全部大主线入口事件（16 条：9 world + 7 personal） */
export const MAJOR_ARC_ENTRIES: GameEvent[] = EVENTS.filter((event) =>
  Boolean(event.arcMeta?.isEntry && event.arcMeta?.track),
);

/** 全部常规/生态/序幕/无轨回调入口事件 */
export const NORMAL_ENTRIES: GameEvent[] = EVENTS.filter(
  (event) => !event.arcMeta || (event.arcMeta.isEntry && !event.arcMeta.track),
);

/**
 * 获取指定世界霸权锁定后应拉起的首幕核心事件（兼容 `w_cosmic` 双璧入口）：
 * - 常规 7 大显性霸权直接命中 `${regime}_act1`；
 * - 隐藏 `w_cosmic` 依据开局确定性均匀分布的 `state.worldIndices.macroBiasAngle` 奇偶性
 *   在「外星拜猫」与「反向蛇怪厌世清算」之间实现 50/50 均衡分流；
 *   单测夹具 `macroBiasAngle === 0` 时依据焦虑/过劳或市场倾向分流（缺省无 state 时返回 `w_cosmic_alien_act1`）。
 */
export function getWorldRegimeAct1(
  regime: LockedWorldRegimeId,
  state?: SimState,
): GameEvent | undefined {
  if (regime === 'w_cosmic') {
    const preferBuddha =
      state !== undefined &&
      (state.worldIndices.macroBiasAngle !== 0
        ? Math.abs(Math.round(state.worldIndices.macroBiasAngle * 1000)) % 2 === 1
        : state.fomoCount > 0 || (state.overworkCount ?? 0) > 0 || state.worldIndices.marketAxis > 0);
    return (
      EVENT_MAP.get(preferBuddha ? 'w_cosmic_buddha_act1' : 'w_cosmic_alien_act1') ??
      EVENT_MAP.get('w_cosmic_alien_act1')
    );
  }
  return EVENT_MAP.get(`${regime}_act1`);
}
