/**
 * 《大睡理论模拟器》V2 确定性 PRNG 工具模块（Mulberry32 + FNV-1a）
 *
 * 工程规范：
 * 1. 严禁在模拟推演路径中使用裸 `Math.random()`；
 * 2. 每日同题日期标签显式锁定 UTC+8（北京时间），保证全球中文玩家同日零点同步换题；
 * 3. 为不同子系统分配独立盐值（SALT_*），任何单子系统改动绝不串扰其他子流的随机序列。
 */

/** 各推演子系统的独立随机子流盐值（严禁跨用途混用） */
export const RNG_SALT = {
  /** 市场收益率季度波动 */
  MARKET: 11,
  /** AI 自然流速微抖动 */
  AI_DRIFT: 17,
  /** 选项赌局 riskOutcome 掷骰 */
  RISK: 23,
  /** 事件选池 / 洗牌袋抽牌 */
  PICK_BAG: 31,
  /** 临界点格局剧变 / 扇区决胜 */
  REGIME_RESOLVE: 43,
  /** 开局宏观原生趋势方向角派生 */
  MACRO_BIAS: 59,
  /** 平淡月自动快进跨度抽取（1 / 2 / 3 个月） */
  MONTH_SPAN: 71,
  /** 随机自动选卡 50/50 掷骰 */
  AUTO_PICK: 83,
} as const;

/**
 * 获取 UTC+8（北京时间）当日日期字符串（格式 `YYYY-MM-DD`），
 * 避免跨时区玩家同日拿到不同每日同题种子，且保证北京时间零点准时刷新。
 */
export function getTodaySeedLabel(now: Date = new Date()): string {
  const utc8Ms = now.getTime() + 8 * 60 * 60 * 1000;
  const d = new Date(utc8Ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** FNV-1a 32-bit 字符串哈希，用于将日期/文本稳定映射为无符号 32 位种子 */
export function hashStringToSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Mulberry32 确定性伪随机数发生器，输出区间 [0, 1) */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 仅在开启全新随机对局时生成初始种子（不参与推演过程） */
export function createRandomRunSeed(): number {
  return (Math.floor(Math.random() * 0xffffffff) ^ Date.now()) >>> 0;
}

/**
 * 为指定季度与子系统派生完全隔离的子随机流，
 * 确保中途存档/读档 100% 复现完全一致的结果，且各子系统互不串扰。
 */
export function deriveStepRng(
  runSeed: number,
  quarterIndex: number,
  salt: number,
): () => number {
  const mixed =
    (Math.imul(runSeed ^ 0x9e3779b9, 2654435761) ^
      Math.imul((quarterIndex + 1) * 31 + salt, 2246822519)) >>>
    0;
  return createSeededRng(mixed);
}

/**
 * 在二选一事件中派生完全公平的 50/50 确定性随机抉择（0=A，1=B），
 * 使用独立盐值 `RNG_SALT.AUTO_PICK`，绝不串扰市场、抽卡或赌局随机流。
 */
export function deriveRandomChoice(
  runSeed: number,
  quarterIndex: number,
): 0 | 1 {
  const rng = deriveStepRng(runSeed, quarterIndex, RNG_SALT.AUTO_PICK);
  return rng() < 0.5 ? 0 : 1;
}
