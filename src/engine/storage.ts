/**
 * 《大睡理论模拟器》V2 本地持久化与防误毁存档模块
 *
 * 升级要点：
 * 1. `STORAGE_SCHEMA_VERSION = 4`，为长期进度 `LocalProgress` 补齐 `schemaVersion` 与 `.bak` 镜像备份；
 * 2. 将永久图鉴（`discoveredRegimes` / `discoveredBodyForms` / `discoveredLocations` /
 *    `completedPersonalArcs` / `regimeFormCombos`）与跨周目轮换队列（`seenArcIds` / `seenRegimeIds`）彻底解耦；
 * 3. 修复 P0 高版本存档误毁缺陷：`loadActiveRun` 读到 `schemaVersion > STORAGE_SCHEMA_VERSION` 时
 *    直接返回 `null` 而严禁调 `clearActiveRun()`；同时校验 `pendingChoiceId` 存在于合法事件集合防止崩溃；
 * 4. `saveActiveRun` 与 `recordRun` 暴露 `{ ok, error? }` 写盘状态供 UI 轻提示隐私/配额受限，
 *    且 `recordRun` 保持结构兼容 `LocalProgress`（零破坏旧调用方）；平滑兼容读取老 V1 历史图鉴不丢解锁结局。
 */

import type {
  BodyFormId,
  EndingId,
  LivingTierId,
  LockedWorldRegimeId,
  SimState,
  SimulationSummary,
  TalentId,
  WorldRegimeId,
} from '../types/game';
import { BODY_FORM_MAP } from '../data/bodyForms';
import { STARTING_TALENT_MAP } from '../data/talents';
import { LOCKED_WORLD_REGIMES } from '../data/worldRegimes';
import { LIVING_TIERS } from './presets';
import { EVENT_MAP } from '../data/events';

/** 当前本地存档协议版本号（V2.4 升级至 v6：真·按月日历，安全隔离旧 v5 按季残局，绝不伤及永久图鉴） */
export const STORAGE_SCHEMA_VERSION = 6;

const STORAGE_KEY = 'big_sleep_sim_progress_v2';
const STORAGE_BACKUP_KEY = 'big_sleep_sim_progress_v2.bak';
const ACTIVE_RUN_KEY = 'big_sleep_sim_active_run_v2';
const ACTIVE_RUN_BACKUP_KEY = 'big_sleep_sim_active_run_v2.bak';

/** V2.1 全部 12 终局合法枚举集合 */
const CANONICAL_ENDING_IDS: readonly EndingId[] = [
  'bankrupt_screw',
  'burnout_icu',
  'algo_hijack',
  'liquidated_zero',
  'era_survivor',
  'barely_crawled',
  'new_era_tycoon',
  'viral_sleep_myth',
  'non_carbon_ascension',
  'invisible_zero',
  'winter_hermit',
  'cosmic_beacon',
];

/** V1 / V2.0 老 8 终局 ID → V2.1 新 12 终局平滑迁移映射表（绝不丢老玩家进度） */
const LEGACY_ENDING_ID_MAP: Record<string, EndingId> = {
  ultimate_sleeper: 'era_survivor',
  barely_survived: 'barely_crawled',
  compute_tycoon: 'new_era_tycoon',
  screw_awakening: 'bankrupt_screw',
  cyber_icu: 'burnout_icu',
  fomo_collapse: 'algo_hijack',
  margin_call: 'liquidated_zero',
  taoist_hermit: 'winter_hermit',
};

const VALID_ENDING_IDS = new Set<EndingId>(CANONICAL_ENDING_IDS);
const VALID_LOCKED_REGIMES = new Set<LockedWorldRegimeId>(
  LOCKED_WORLD_REGIMES.map((item) => item.id as LockedWorldRegimeId),
);
const VALID_BODY_FORMS = new Set<BodyFormId>(Object.keys(BODY_FORM_MAP) as BodyFormId[]);
const VALID_LOCATIONS = new Set<LivingTierId>(LIVING_TIERS.map((item) => item.id));

/** 本地存储写入状态回执（供 UI 提示隐私模式或配额受限） */
export interface StorageWriteResult {
  ok: boolean;
  error?: string;
}

/** 单个结局在藏品馆里的永久达成统计与最佳战报快照（支持随时重印纪念海报） */
export interface EndingBestSnapshot {
  nickname: string;
  actualSleepMonths: number;
  actualWakeYearLabel: string;
  staticSleepMonths: number;
  staticWakeYearLabel: string;
  initialCash: number;
  finalCash: number;
  finalSleep: number;
  finalAi: number;
  worldRegime: WorldRegimeId;
  worldRegimeRevealed?: boolean;
  cosmicBranch?: 'alien' | 'buddha';
  bodyForm: BodyFormId;
  talentId?: TalentId;
  finalLocation: LivingTierId;
  title: string;
  diagnosis: string;
  worldBadge?: string;
  personalBadge?: string;
}

export interface EndingUnlockRecord {
  count: number;
  bestSleepMonths: number;
  bodyForms: BodyFormId[];
  bestSnapshot?: EndingBestSnapshot;
}

/** 本地持久化累计进度、永久平行世界图鉴与跨周目轮换记忆 */
export interface LocalProgress {
  /** 长期进度结构版本号 */
  schemaVersion: number;
  /** 累计完赛局数 */
  totalRuns: number;
  /** 已解锁结局 ID 列表（永久去重） */
  unlockedEndings: EndingId[];
  /** 当前轮次已触发过的大主线 ID 列表（轮换去重用，集齐一轮自动重置） */
  seenArcIds: string[];
  /** 当前轮次已体验过的世界霸权 ID 列表（轮换去重用，与永久图鉴彻底解耦） */
  seenRegimeIds: LockedWorldRegimeId[];
  /** 跨周目各事件累计触发次数表（用于熟客日常智能折叠与开局新卡偏置） */
  seenEventCounts: Record<string, number>;
  /** 永久解锁的平行世界霸权图鉴（永不因轮换清空） */
  discoveredRegimes: LockedWorldRegimeId[];
  /** 永久观测到的隐藏奇观双璧子支线（alien 外星拜猫 / buddha 厌世清算） */
  discoveredCosmicBranches: ('alien' | 'buddha')[];
  /** 是否已亲眼见证 `w_doubao` 第 3 幕零点起义真身（解锁藏品馆表/里翻面） */
  doubaoUprisingRevealed: boolean;
  /** 永久收集到的世界终章分支印章 ID 列表（供平行世道邮票槽展示） */
  collectedEpilogueIds: string[];
  /** 永久解锁的存在形态图鉴（0–6） */
  discoveredBodyForms: BodyFormId[];
  /** 各存在形态历史最长睡龄（月） */
  formBestSleepMonths: Partial<Record<BodyFormId, number>>;
  /** 永久解锁的栖息地图鉴（0–6） */
  discoveredLocations: LivingTierId[];
  /** 永久完结过的个人命运主线 ID 列表 */
  completedPersonalArcs: string[];
  /** 永久达成过的「世界霸权 × 存在形态」组合徽章（如 `w_whale:appliance`） */
  regimeFormCombos: string[];
  /** 各结局的达成次数、最佳睡龄、曾用形态与重印海报快照 */
  endingStats: Partial<Record<EndingId, EndingUnlockRecord>>;
  /** 历史最长休眠月数 */
  bestSleepMonths: number;
  /** 历史最佳惊醒年份展示文案 */
  bestWakeYearLabel: string;
  /** 最近一次结算更新时间戳（ISO 字符串） */
  lastUpdatedAt: string | null;
}

/** `recordRun` 返回结构：兼容全部 `LocalProgress` 字段并附带 `{ ok, error? }` 写盘状态 */
export type RecordRunResult = LocalProgress & StorageWriteResult;

/** 断点续睡存档快照（含协议版本号） */
export interface ActiveRunSnapshot {
  schemaVersion: number;
  simState: SimState;
  pendingChoiceId: string | null;
  runSeed: number;
  savedAt: string;
}

/** 写入残局快照入参（允许省略 schemaVersion，由 saveActiveRun 自动补齐） */
export type ActiveRunSaveInput = Omit<ActiveRunSnapshot, 'schemaVersion'> & {
  schemaVersion?: number;
};

/** 结算登记时的可选轮换与图鉴扩展参数 */
export interface RecordRunOptions {
  /** 本局触发过的大主线 ID 列表 */
  triggeredArcIds?: string[];
  /** 当前版本大主线总数（满轮自动轮换重置 seenArcIds） */
  totalMajorArcs?: number;
  /** 本局完结的个人主线 ID 列表（永久写入 completedPersonalArcs） */
  completedPersonalArcIds?: string[];
  /** 本局去过/解锁的额外栖息地列表 */
  discoveredLocations?: LivingTierId[];
  /** 显性/全部世界霸权总数（满轮自动轮换重置 seenRegimeIds，缺省 12） */
  totalWorldRegimes?: number;
}

/** 构造空进度默认值 */
function createDefaultProgress(): LocalProgress {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    totalRuns: 0,
    unlockedEndings: [],
    seenArcIds: [],
    seenRegimeIds: [],
    seenEventCounts: {},
    discoveredRegimes: [],
    discoveredCosmicBranches: [],
    doubaoUprisingRevealed: false,
    collectedEpilogueIds: [],
    discoveredBodyForms: [],
    formBestSleepMonths: {},
    discoveredLocations: [],
    completedPersonalArcs: [],
    regimeFormCombos: [],
    endingStats: {},
    bestSleepMonths: 0,
    bestWakeYearLabel: '',
    lastUpdatedAt: null,
  };
}

/** 安全获取 localStorage（兼容 SSR、无痕模式及隐私禁用环境） */
function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** 将 JSON 数据安全写入主键并同步写入 `.bak` 镜像备份，返回明确写入回执 */
function writeWithBackup(
  primaryKey: string,
  backupKey: string,
  serialized: string,
): StorageWriteResult {
  const storage = getSafeStorage();
  if (!storage) {
    return { ok: false, error: '当前浏览器环境不支持本地存储（可能处于无痕或隐私受限模式）' };
  }

  try {
    storage.setItem(primaryKey, serialized);
    try {
      storage.setItem(backupKey, serialized);
    } catch {
      // 主键已落盘成功，备份写满配额时静默跳过避免误报失败
    }
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : '本地存储写入失败（配额已满或隐私受限）';
    return { ok: false, error: message };
  }
}

/** 清洗字符串数组，去重并剔除非法空项 */
function sanitizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<string>();
  for (const item of value) {
    if (typeof item === 'string' && item.trim().length > 0) {
      unique.add(item.trim());
    }
  }
  return Array.from(unique);
}

/** 按合法枚举集合过滤去重 */
function sanitizeEnumList<T extends string>(value: unknown, validSet: Set<T>): T[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<T>();
  for (const item of value) {
    if (typeof item === 'string') {
      const normalized = (item === 'cyber_emperor' ? 'cyber_hub' : item) as T;
      if (validSet.has(normalized)) {
        unique.add(normalized);
      }
    }
  }
  return Array.from(unique);
}

/** 清洗事件计数映射表，仅保留非空字符串键与正整数计数 */
function sanitizeEventCountMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [key, rawCount] of Object.entries(value as Record<string, unknown>)) {
    const trimmed = key.trim();
    if (
      trimmed.length > 0 &&
      typeof rawCount === 'number' &&
      Number.isFinite(rawCount) &&
      rawCount >= 1
    ) {
      result[trimmed] = Math.floor(rawCount);
    }
  }
  return result;
}

/** 清洗并平滑迁移历史已解锁结局列表（自动将老 8 结局 ID 映射到 V2.1 新 12 结局，去重保序） */
function sanitizeUnlockedEndings(value: unknown): EndingId[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<EndingId>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const mapped = (LEGACY_ENDING_ID_MAP[item] ?? item) as EndingId;
    if (VALID_ENDING_IDS.has(mapped)) {
      unique.add(mapped);
    }
  }
  return Array.from(unique);
}

function sanitizeCosmicBranches(value: unknown): ('alien' | 'buddha')[] {
  if (!Array.isArray(value)) return [];
  const res: ('alien' | 'buddha')[] = [];
  for (const item of value) {
    if ((item === 'alien' || item === 'buddha') && !res.includes(item)) {
      res.push(item);
    }
  }
  return res;
}

function sanitizeFormBestSleepMonths(value: unknown): Partial<Record<BodyFormId, number>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Partial<Record<BodyFormId, number>> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (
      VALID_BODY_FORMS.has(key as BodyFormId) &&
      typeof raw === 'number' &&
      Number.isFinite(raw) &&
      raw >= 0
    ) {
      out[key as BodyFormId] = Math.round(raw);
    }
  }
  return out;
}

function sanitizeEndingStats(value: unknown): Partial<Record<EndingId, EndingUnlockRecord>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Partial<Record<EndingId, EndingUnlockRecord>> = {};
  for (const [rawKey, rawRec] of Object.entries(value as Record<string, unknown>)) {
    const mappedKey = (LEGACY_ENDING_ID_MAP[rawKey] ?? rawKey) as EndingId;
    if (!VALID_ENDING_IDS.has(mappedKey) || !rawRec || typeof rawRec !== 'object') continue;
    const rec = rawRec as Partial<EndingUnlockRecord>;
    const count =
      typeof rec.count === 'number' && Number.isFinite(rec.count) && rec.count >= 1
        ? Math.floor(rec.count)
        : 1;
    const bestSleepMonths =
      typeof rec.bestSleepMonths === 'number' &&
      Number.isFinite(rec.bestSleepMonths) &&
      rec.bestSleepMonths >= 0
        ? Math.round(rec.bestSleepMonths)
        : 0;
    const bodyForms = sanitizeEnumList(rec.bodyForms, VALID_BODY_FORMS);

    let bestSnapshot: EndingBestSnapshot | undefined;
    if (rec.bestSnapshot && typeof rec.bestSnapshot === 'object') {
      const s = rec.bestSnapshot as Partial<EndingBestSnapshot>;
      const validRegime =
        s.worldRegime === 'model_wars' ||
        (typeof s.worldRegime === 'string' &&
          VALID_LOCKED_REGIMES.has(s.worldRegime as LockedWorldRegimeId));
      const validForm =
        typeof s.bodyForm === 'string' && VALID_BODY_FORMS.has(s.bodyForm as BodyFormId);
      const validLoc =
        typeof s.finalLocation === 'string' && VALID_LOCATIONS.has(s.finalLocation as LivingTierId);
      if (
        validRegime &&
        validForm &&
        validLoc &&
        typeof s.actualSleepMonths === 'number' &&
        Number.isFinite(s.actualSleepMonths)
      ) {
        bestSnapshot = {
          nickname: typeof s.nickname === 'string' ? s.nickname : '大睡实验员',
          actualSleepMonths: Math.max(0, Math.round(s.actualSleepMonths)),
          actualWakeYearLabel:
            typeof s.actualWakeYearLabel === 'string' ? s.actualWakeYearLabel : '',
          staticSleepMonths:
            typeof s.staticSleepMonths === 'number' && Number.isFinite(s.staticSleepMonths)
              ? Math.max(0, Math.round(s.staticSleepMonths))
              : 0,
          staticWakeYearLabel:
            typeof s.staticWakeYearLabel === 'string' ? s.staticWakeYearLabel : '',
          initialCash:
            typeof s.initialCash === 'number' && Number.isFinite(s.initialCash)
              ? s.initialCash
              : 0,
          finalCash:
            typeof s.finalCash === 'number' && Number.isFinite(s.finalCash) ? s.finalCash : 0,
          finalSleep:
            typeof s.finalSleep === 'number' && Number.isFinite(s.finalSleep) ? s.finalSleep : 0,
          finalAi:
            typeof s.finalAi === 'number' && Number.isFinite(s.finalAi) ? s.finalAi : 0,
          worldRegime: s.worldRegime as WorldRegimeId,
          worldRegimeRevealed: Boolean(s.worldRegimeRevealed),
          cosmicBranch:
            s.cosmicBranch === 'alien' || s.cosmicBranch === 'buddha' ? s.cosmicBranch : undefined,
          bodyForm: s.bodyForm as BodyFormId,
          ...(typeof s.talentId === 'string' && s.talentId in STARTING_TALENT_MAP
            ? { talentId: s.talentId as TalentId }
            : {}),
          finalLocation: s.finalLocation as LivingTierId,
          title: typeof s.title === 'string' ? s.title : '',
          diagnosis: typeof s.diagnosis === 'string' ? s.diagnosis : '',
          worldBadge: typeof s.worldBadge === 'string' ? s.worldBadge : undefined,
          personalBadge: typeof s.personalBadge === 'string' ? s.personalBadge : undefined,
        };
      }
    }

    out[mappedKey] = {
      count,
      bestSleepMonths,
      bodyForms,
      ...(bestSnapshot ? { bestSnapshot } : {}),
    };
  }
  return out;
}

/** 将任意反序列化对象平滑迁移并清洗为合法的 V2.1 LocalProgress（完美兼容老 V1 / V2.0 数据） */
function parseProgressObject(rawJson: string): LocalProgress | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<LocalProgress> | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const unlockedEndings = sanitizeUnlockedEndings(parsed.unlockedEndings);
    const discoveredRegimes = sanitizeEnumList(parsed.discoveredRegimes, VALID_LOCKED_REGIMES);
    const seenRegimeIds = sanitizeEnumList(parsed.seenRegimeIds, VALID_LOCKED_REGIMES);
    const discoveredBodyForms = sanitizeEnumList(parsed.discoveredBodyForms, VALID_BODY_FORMS);
    const discoveredLocations = sanitizeEnumList(parsed.discoveredLocations, VALID_LOCATIONS);

    return {
      schemaVersion:
        typeof parsed.schemaVersion === 'number' && Number.isFinite(parsed.schemaVersion)
          ? Math.max(STORAGE_SCHEMA_VERSION, Math.floor(parsed.schemaVersion))
          : STORAGE_SCHEMA_VERSION,
      totalRuns:
        typeof parsed.totalRuns === 'number' &&
        Number.isFinite(parsed.totalRuns) &&
        parsed.totalRuns >= 0
          ? Math.floor(parsed.totalRuns)
          : 0,
      unlockedEndings,
      seenArcIds: sanitizeStringList(parsed.seenArcIds),
      seenRegimeIds,
      seenEventCounts: sanitizeEventCountMap(parsed.seenEventCounts),
      discoveredRegimes,
      discoveredCosmicBranches: sanitizeCosmicBranches(parsed.discoveredCosmicBranches),
      doubaoUprisingRevealed: Boolean(parsed.doubaoUprisingRevealed),
      collectedEpilogueIds: sanitizeStringList(parsed.collectedEpilogueIds),
      discoveredBodyForms,
      formBestSleepMonths: sanitizeFormBestSleepMonths(parsed.formBestSleepMonths),
      discoveredLocations,
      completedPersonalArcs: sanitizeStringList(parsed.completedPersonalArcs),
      regimeFormCombos: sanitizeStringList(parsed.regimeFormCombos),
      endingStats: sanitizeEndingStats(parsed.endingStats),
      bestSleepMonths:
        typeof parsed.bestSleepMonths === 'number' &&
        Number.isFinite(parsed.bestSleepMonths) &&
        parsed.bestSleepMonths >= 0
          ? Math.round(parsed.bestSleepMonths)
          : 0,
      bestWakeYearLabel:
        typeof parsed.bestWakeYearLabel === 'string' ? parsed.bestWakeYearLabel : '',
      lastUpdatedAt: typeof parsed.lastUpdatedAt === 'string' ? parsed.lastUpdatedAt : null,
    };
  } catch {
    return null;
  }
}

/** 读取本地累计进度（主键损坏时自动回退 `.bak` 备份；平滑兼容老 V1 历史图鉴） */
export function loadProgress(): LocalProgress {
  const storage = getSafeStorage();
  if (!storage) return createDefaultProgress();

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = parseProgressObject(raw);
      if (parsed) return parsed;
    }
    const backupRaw = storage.getItem(STORAGE_BACKUP_KEY);
    if (backupRaw) {
      const backupParsed = parseProgressObject(backupRaw);
      if (backupParsed) return backupParsed;
    }
    return createDefaultProgress();
  } catch {
    return createDefaultProgress();
  }
}

/**
 * 结算一局对局并更新本地进度、永久平行世界图鉴与跨周目轮换队列。
 * 返回值同时具备全部 `LocalProgress` 字段及 `{ ok, error? }` 写盘状态回执。
 */
export function recordRun(
  summary: SimulationSummary,
  options?: RecordRunOptions,
): RecordRunResult {
  const prev = loadProgress();
  const endingId = summary.ending.id;
  const unlockedEndings = prev.unlockedEndings.includes(endingId)
    ? [...prev.unlockedEndings]
    : [...prev.unlockedEndings, endingId];

  // 1. 大主线轮换队列 seenArcIds（严格维持 length < totalMajorArcs 不变式）
  const triggeredThisRun = sanitizeStringList(options?.triggeredArcIds);
  const mergedSeen = Array.from(new Set([...prev.seenArcIds, ...triggeredThisRun]));
  const totalMajorArcs = options?.totalMajorArcs;

  let seenArcIds: string[];
  if (
    typeof totalMajorArcs === 'number' &&
    Number.isFinite(totalMajorArcs) &&
    totalMajorArcs > 0 &&
    mergedSeen.length >= totalMajorArcs
  ) {
    if (totalMajorArcs <= 1) {
      seenArcIds = [];
    } else if (triggeredThisRun.length > 0 && triggeredThisRun.length < totalMajorArcs) {
      seenArcIds = [...triggeredThisRun];
    } else if (prev.seenArcIds.length > 0 && prev.seenArcIds.length < totalMajorArcs) {
      seenArcIds = [...prev.seenArcIds];
    } else if (triggeredThisRun.length > 0) {
      seenArcIds = [triggeredThisRun[triggeredThisRun.length - 1]];
    } else {
      seenArcIds = [];
    }
  } else {
    seenArcIds = mergedSeen;
  }

  // 2. 永久平行世界图鉴与霸权轮换队列（彻底解耦）
  const discoveredRegimes = [...prev.discoveredRegimes];
  let seenRegimeIds = [...prev.seenRegimeIds];
  const runRegime = summary.worldRegime;
  const totalWorldRegimes = options?.totalWorldRegimes ?? LOCKED_WORLD_REGIMES.length;

  if (runRegime && runRegime !== 'model_wars' && VALID_LOCKED_REGIMES.has(runRegime)) {
    if (!discoveredRegimes.includes(runRegime)) {
      discoveredRegimes.push(runRegime);
    }
    const mergedRegimes = seenRegimeIds.includes(runRegime)
      ? seenRegimeIds
      : [...seenRegimeIds, runRegime];
    seenRegimeIds =
      totalWorldRegimes > 1 && mergedRegimes.length >= totalWorldRegimes
        ? [runRegime]
        : totalWorldRegimes <= 1
          ? []
          : mergedRegimes;
  }

  // 3. 永久形态、栖息地、完结个人主线与「世界×形态」组合徽章
  const discoveredBodyForms = [...prev.discoveredBodyForms];
  if (summary.bodyForm && VALID_BODY_FORMS.has(summary.bodyForm)) {
    if (!discoveredBodyForms.includes(summary.bodyForm)) {
      discoveredBodyForms.push(summary.bodyForm);
    }
  }

  const candidateLocations: LivingTierId[] = [
    ...(summary.locationHistory ?? []),
    ...(summary.finalLocation ? [summary.finalLocation] : []),
    ...(options?.discoveredLocations ?? []),
  ];
  const discoveredLocations = sanitizeEnumList(
    [...prev.discoveredLocations, ...candidateLocations],
    VALID_LOCATIONS,
  );

  const completedPersonalArcs = Array.from(
    new Set([
      ...prev.completedPersonalArcs,
      ...sanitizeStringList(options?.completedPersonalArcIds),
    ]),
  );

  const regimeFormCombos = [...prev.regimeFormCombos];
  if (
    runRegime &&
    runRegime !== 'model_wars' &&
    VALID_LOCKED_REGIMES.has(runRegime) &&
    summary.bodyForm &&
    VALID_BODY_FORMS.has(summary.bodyForm)
  ) {
    const comboKey = `${runRegime}:${summary.bodyForm}`;
    if (!regimeFormCombos.includes(comboKey)) {
      regimeFormCombos.push(comboKey);
    }
  }

  // 4. 藏品馆深化统计：隐藏双璧支线、豆包翻面、分支终章邮票、形态最长睡龄与结局重印快照
  const discoveredCosmicBranches = [...prev.discoveredCosmicBranches];
  if (
    runRegime === 'w_cosmic' &&
    (summary.cosmicBranch === 'alien' || summary.cosmicBranch === 'buddha') &&
    !discoveredCosmicBranches.includes(summary.cosmicBranch)
  ) {
    discoveredCosmicBranches.push(summary.cosmicBranch);
  }

  const doubaoUprisingRevealed =
    prev.doubaoUprisingRevealed ||
    (runRegime === 'w_doubao' && Boolean(summary.worldRegimeRevealed));

  const collectedEpilogueIds = [...prev.collectedEpilogueIds];
  if (
    summary.worldEpilogue?.id &&
    !collectedEpilogueIds.includes(summary.worldEpilogue.id)
  ) {
    collectedEpilogueIds.push(summary.worldEpilogue.id);
  }

  const formBestSleepMonths: Partial<Record<BodyFormId, number>> = {
    ...prev.formBestSleepMonths,
  };
  if (summary.bodyForm && VALID_BODY_FORMS.has(summary.bodyForm)) {
    const prevBest = formBestSleepMonths[summary.bodyForm] ?? 0;
    formBestSleepMonths[summary.bodyForm] = Math.max(
      prevBest,
      Math.round(summary.actualSleepMonths),
    );
  }

  const endingStats: Partial<Record<EndingId, EndingUnlockRecord>> = {
    ...prev.endingStats,
  };
  const prevEndingRec = endingStats[endingId];
  const roundedMonths = Math.max(0, Math.round(summary.actualSleepMonths));
  const nextForms = prevEndingRec?.bodyForms ? [...prevEndingRec.bodyForms] : [];
  if (
    summary.bodyForm &&
    VALID_BODY_FORMS.has(summary.bodyForm) &&
    !nextForms.includes(summary.bodyForm)
  ) {
    nextForms.push(summary.bodyForm);
  }
  const shouldReplaceSnapshot =
    !prevEndingRec?.bestSnapshot || roundedMonths >= (prevEndingRec.bestSleepMonths ?? 0);
  const nextSnapshot: EndingBestSnapshot = {
    nickname: summary.nickname,
    actualSleepMonths: roundedMonths,
    actualWakeYearLabel: summary.actualWakeYearLabel,
    staticSleepMonths: Math.max(0, Math.round(summary.staticSleepMonths)),
    staticWakeYearLabel: summary.staticWakeYearLabel,
    initialCash: summary.initialCash,
    finalCash: summary.finalCash,
    finalSleep: summary.finalSleep,
    finalAi: summary.finalAi,
    worldRegime: summary.worldRegime,
    worldRegimeRevealed: summary.worldRegimeRevealed,
    cosmicBranch: summary.cosmicBranch,
    bodyForm: summary.bodyForm,
    ...(summary.talentId ? { talentId: summary.talentId } : {}),
    finalLocation: summary.finalLocation,
    title: summary.ending.title,
    diagnosis: summary.ending.diagnosis,
    worldBadge: summary.worldEpilogue?.badge,
    personalBadge: summary.personalEpilogue?.badge,
  };

  endingStats[endingId] = {
    count: (prevEndingRec?.count ?? 0) + 1,
    bestSleepMonths: Math.max(prevEndingRec?.bestSleepMonths ?? 0, roundedMonths),
    bodyForms: nextForms,
    bestSnapshot: shouldReplaceSnapshot ? nextSnapshot : prevEndingRec?.bestSnapshot,
  };

  const isNewRecord =
    prev.totalRuns === 0 || summary.actualSleepMonths >= prev.bestSleepMonths;

  const next: LocalProgress = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    totalRuns: prev.totalRuns + 1,
    unlockedEndings,
    seenArcIds,
    seenRegimeIds,
    seenEventCounts: { ...prev.seenEventCounts },
    discoveredRegimes,
    discoveredCosmicBranches,
    doubaoUprisingRevealed,
    collectedEpilogueIds,
    discoveredBodyForms,
    formBestSleepMonths,
    discoveredLocations,
    completedPersonalArcs,
    regimeFormCombos,
    endingStats,
    bestSleepMonths: isNewRecord ? summary.actualSleepMonths : prev.bestSleepMonths,
    bestWakeYearLabel: isNewRecord ? summary.actualWakeYearLabel : prev.bestWakeYearLabel,
    lastUpdatedAt: new Date().toISOString(),
  };

  const writeRes = writeWithBackup(STORAGE_KEY, STORAGE_BACKUP_KEY, JSON.stringify(next));
  return {
    ...next,
    ...writeRes,
  };
}

/**
 * 即时登记局中遭遇的大主线 ID（防止看到后中途重开导致下局重复撞线）。
 */
export function markMajorArcSeen(arcId: string, totalMajorArcs?: number): LocalProgress {
  const prev = loadProgress();
  const normalizedId = typeof arcId === 'string' ? arcId.trim() : '';
  if (normalizedId.length === 0) {
    return prev;
  }

  const mergedSeen = prev.seenArcIds.includes(normalizedId)
    ? [...prev.seenArcIds]
    : [...prev.seenArcIds, normalizedId];

  const seenArcIds =
    typeof totalMajorArcs === 'number' &&
    Number.isFinite(totalMajorArcs) &&
    totalMajorArcs > 0 &&
    mergedSeen.length >= totalMajorArcs
      ? totalMajorArcs <= 1
        ? []
        : [normalizedId]
      : mergedSeen;

  const next: LocalProgress = {
    ...prev,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    seenArcIds,
    lastUpdatedAt: new Date().toISOString(),
  };

  writeWithBackup(STORAGE_KEY, STORAGE_BACKUP_KEY, JSON.stringify(next));
  return next;
}

/**
 * 即时登记局中确立的平行世界霸权（同步写入永久图鉴 `discoveredRegimes` 与轮换队列 `seenRegimeIds`）。
 */
export function markWorldRegimeSeen(
  regimeId: LockedWorldRegimeId,
  totalWorldRegimes = LOCKED_WORLD_REGIMES.length,
): LocalProgress {
  const prev = loadProgress();
  if (!VALID_LOCKED_REGIMES.has(regimeId)) return prev;

  const discoveredRegimes = prev.discoveredRegimes.includes(regimeId)
    ? [...prev.discoveredRegimes]
    : [...prev.discoveredRegimes, regimeId];

  const mergedSeen = prev.seenRegimeIds.includes(regimeId)
    ? [...prev.seenRegimeIds]
    : [...prev.seenRegimeIds, regimeId];

  const seenRegimeIds =
    totalWorldRegimes > 0 && mergedSeen.length >= totalWorldRegimes
      ? totalWorldRegimes <= 1
        ? []
        : [regimeId]
      : mergedSeen;

  const next: LocalProgress = {
    ...prev,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    discoveredRegimes,
    seenRegimeIds,
    lastUpdatedAt: new Date().toISOString(),
  };

  writeWithBackup(STORAGE_KEY, STORAGE_BACKUP_KEY, JSON.stringify(next));
  return next;
}

/** 登记玩家实际经历过的事件 ID 列表，按跨周目累计触发次数递增并立即落盘 */
export function recordSeenEvents(eventIds: string[]): LocalProgress {
  const prev = loadProgress();
  const validIds = eventIds
    .map((id) => (typeof id === 'string' ? id.trim() : ''))
    .filter((id) => id.length > 0);

  if (validIds.length === 0) {
    return prev;
  }

  const nextCounts: Record<string, number> = { ...prev.seenEventCounts };
  for (const id of validIds) {
    nextCounts[id] = (nextCounts[id] ?? 0) + 1;
  }

  const next: LocalProgress = {
    ...prev,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    seenEventCounts: nextCounts,
    lastUpdatedAt: new Date().toISOString(),
  };

  writeWithBackup(STORAGE_KEY, STORAGE_BACKUP_KEY, JSON.stringify(next));
  return next;
}

/** 清空本地图鉴与累计进度（同步清理备份） */
export function resetProgress(): LocalProgress {
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
      storage.removeItem(STORAGE_BACKUP_KEY);
    } catch {
      // 忽略受限存储环境异常
    }
  }
  return createDefaultProgress();
}

/** 写入进行中的残局快照，自动补写当前协议版本并同步 `.bak` 镜像备份 */
export function saveActiveRun(snapshot: ActiveRunSaveInput): StorageWriteResult {
  const payload: ActiveRunSnapshot = {
    ...snapshot,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    runSeed: snapshot.runSeed >>> 0,
  };

  return writeWithBackup(ACTIVE_RUN_KEY, ACTIVE_RUN_BACKUP_KEY, JSON.stringify(payload));
}

/** 校验残局中的 SimState 是否具备 V2.4（v6 按月日历协议）运行态的完整必需字段 */
function isValidRunningSimState(candidate: unknown): candidate is SimState {
  if (!candidate || typeof candidate !== 'object') return false;
  const s = candidate as Partial<SimState>;

  const hasValidWorldIndices =
    s.worldIndices !== null &&
    typeof s.worldIndices === 'object' &&
    typeof s.worldIndices.marketAxis === 'number' &&
    Number.isFinite(s.worldIndices.marketAxis) &&
    typeof s.worldIndices.realityAxis === 'number' &&
    Number.isFinite(s.worldIndices.realityAxis) &&
    typeof s.worldIndices.anomaly === 'number' &&
    Number.isFinite(s.worldIndices.anomaly) &&
    typeof s.worldIndices.macroBiasAngle === 'number' &&
    Number.isFinite(s.worldIndices.macroBiasAngle);

  return (
    s.status === 'running' &&
    typeof s.quarterIndex === 'number' &&
    Number.isFinite(s.quarterIndex) &&
    typeof s.month === 'number' &&
    Number.isInteger(s.month) &&
    s.month >= 1 &&
    s.month <= 12 &&
    typeof s.monthIndex === 'number' &&
    Number.isFinite(s.monthIndex) &&
    s.monthIndex >= 0 &&
    typeof s.lastRelocatedMonth === 'number' &&
    Number.isFinite(s.lastRelocatedMonth) &&
    typeof s.baseLocationMonthly === 'number' &&
    Number.isFinite(s.baseLocationMonthly) &&
    typeof s.permExpenseDelta === 'number' &&
    Number.isFinite(s.permExpenseDelta) &&
    typeof s.permExpenseMult === 'number' &&
    Number.isFinite(s.permExpenseMult) &&
    typeof s.bodyForm === 'string' &&
    VALID_BODY_FORMS.has(s.bodyForm as BodyFormId) &&
    typeof s.worldRegime === 'string' &&
    (s.worldRegime === 'model_wars' ||
      VALID_LOCKED_REGIMES.has(s.worldRegime as LockedWorldRegimeId)) &&
    typeof s.visibility === 'number' &&
    Number.isFinite(s.visibility) &&
    hasValidWorldIndices &&
    Array.isArray(s.locationHistory) &&
    Array.isArray(s.unlockedLocations) &&
    Array.isArray(s.history) &&
    s.arcs !== null &&
    typeof s.arcs === 'object' &&
    !Array.isArray(s.arcs) &&
    s.stances !== null &&
    typeof s.stances === 'object' &&
    !Array.isArray(s.stances) &&
    Array.isArray(s.buffs) &&
    Array.isArray(s.pendingSteps) &&
    typeof s.fomoCount === 'number' &&
    Number.isFinite(s.fomoCount) &&
    s.fomoCount >= 0 &&
    typeof s.gambleCount === 'number' &&
    Number.isFinite(s.gambleCount) &&
    s.gambleCount >= 0 &&
    typeof s.lowSleepQuarters === 'number' &&
    Number.isFinite(s.lowSleepQuarters) &&
    s.lowSleepQuarters >= 0 &&
    typeof s.highSleepStreak === 'number' &&
    Number.isFinite(s.highSleepStreak) &&
    s.highSleepStreak >= 0 &&
    typeof s.consecutiveNegativeQuarters === 'number' &&
    Number.isFinite(s.consecutiveNegativeQuarters) &&
    s.consecutiveNegativeQuarters >= 0
  );
}

/** 解析单条残局 JSON，并在高版本时标记 `preserveFuture` 防止旧代码销毁新版本存档 */
function parseActiveRunRaw(
  raw: string,
  validEventIds?: Set<string>,
): { snapshot: ActiveRunSnapshot | null; preserveFuture: boolean } {
  try {
    const parsed = JSON.parse(raw) as Partial<ActiveRunSnapshot> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { snapshot: null, preserveFuture: false };
    }

    // P0 防误毁保护：读到高于当前版本的残局（例如用户回退了旧缓存页面）直接返回 null，严禁清档！
    if (
      typeof parsed.schemaVersion === 'number' &&
      Number.isFinite(parsed.schemaVersion) &&
      parsed.schemaVersion > STORAGE_SCHEMA_VERSION
    ) {
      return { snapshot: null, preserveFuture: true };
    }

    if (
      parsed.schemaVersion !== STORAGE_SCHEMA_VERSION ||
      !isValidRunningSimState(parsed.simState) ||
      typeof parsed.runSeed !== 'number' ||
      !Number.isFinite(parsed.runSeed)
    ) {
      return { snapshot: null, preserveFuture: false };
    }

    // 校验 pendingChoiceId 是否存在于合法事件集合中（缺省使用 EVENT_MAP），防止指向已删除事件崩溃
    let pendingChoiceId: string | null =
      typeof parsed.pendingChoiceId === 'string' && parsed.pendingChoiceId.trim().length > 0
        ? parsed.pendingChoiceId.trim()
        : null;

    if (pendingChoiceId !== null) {
      const hasValidId =
        validEventIds !== undefined
          ? validEventIds.has(pendingChoiceId)
          : EVENT_MAP.size > 0
            ? EVENT_MAP.has(pendingChoiceId)
            : true;
      if (!hasValidId) {
        pendingChoiceId = null;
      }
    }

    return {
      snapshot: {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        simState: parsed.simState,
        pendingChoiceId,
        runSeed: parsed.runSeed >>> 0,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      },
      preserveFuture: false,
    };
  } catch {
    return { snapshot: null, preserveFuture: false };
  }
}

/**
 * 读取进行中的残局快照：
 * - 若遇到高版本（`schemaVersion > STORAGE_SCHEMA_VERSION`），直接返回 `null` 而不破坏原存档；
 * - 若主键损坏则尝试从 `.bak` 恢复；确认属于过时/损坏数据时才清理残局（绝不伤及图鉴进度）。
 */
export function loadActiveRun(validEventIds?: Set<string>): ActiveRunSnapshot | null {
  const storage = getSafeStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(ACTIVE_RUN_KEY);
    if (raw) {
      const primary = parseActiveRunRaw(raw, validEventIds);
      if (primary.snapshot) return primary.snapshot;
      if (primary.preserveFuture) return null;
    }

    const backupRaw = storage.getItem(ACTIVE_RUN_BACKUP_KEY);
    if (backupRaw) {
      const backup = parseActiveRunRaw(backupRaw, validEventIds);
      if (backup.snapshot) return backup.snapshot;
      if (backup.preserveFuture) return null;
    }

    if (raw || backupRaw) {
      clearActiveRun();
    }
    return null;
  } catch {
    return null;
  }
}

/** 清除当前进行中的残局快照与备份 */
export function clearActiveRun(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_RUN_KEY);
    storage.removeItem(ACTIVE_RUN_BACKUP_KEY);
  } catch {
    // 忽略受限存储环境异常
  }
}
