/**
 * 《大睡理论模拟器》事件库统一聚合导出入口（V3.2 · 8 大核心平行世界精炼大库）
 *
 * 统一对外暴露全量 600 条事件、ID 索引 Map、25 条大主线定义、8 大世界霸权索引表、
 * 霸权首幕解析器与双轨终章尾声解析器，供模拟器引擎、UI 与自动化测试直接消费。
 */

export {
  EVENTS,
  EVENT_MAP,
  MAJOR_ARCS,
  MAJOR_ARC_ENTRIES,
  NORMAL_ENTRIES,
  WORLD_REGIME_EVENTS,
  WORLD_REGIME_EVENT_LIST,
  PERSONAL_ROUTE_EVENT_LIST,
  PROLOGUE_LOCATION_EVENT_LIST,
  CORE_SURVIVAL_EVENT_LIST,
  WORLD_EPILOGUES,
  PERSONAL_EPILOGUES,
  getWorldRegimeAct1,
  resolveWorldEpilogue,
  resolvePersonalEpilogue,
} from './v2/index';
