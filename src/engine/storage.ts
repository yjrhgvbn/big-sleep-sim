/**
 * 《大睡理论》V5.0 · 极简本地持久化模块（~190 行，告别旧版千行历史包袱）
 *
 * 职责：
 * 1. 保存 12 名画终局解锁、8 卷平行世道、55 张已看分镜原画点亮与阅读模式偏好；
 * 2. 自动保存当前未完结漫画进度（刷新无缝续看），无痕模式异常优雅降级不崩页面。
 */

import type {
  ComicRunState,
  EndingBestSnapshot,
  EndingId,
  LocalProgress,
  LockedWorldRegimeId,
  ReadingMode,
  SimulationSummary,
} from '../types/game';
import { ENDINGS } from '../data/endings';
import { LOCKED_WORLD_REGIMES } from './presets';
import { PANEL_MAP } from '../data/panels';

export const STORAGE_SCHEMA_VERSION = 7;

const PROGRESS_KEY = 'big_sleep_comic_progress_v5';
const ACTIVE_RUN_KEY = 'big_sleep_comic_active_run_v5';

const VALID_ENDINGS = new Set<string>(Object.keys(ENDINGS));
const VALID_WORLDS = new Set<string>(LOCKED_WORLD_REGIMES.map((w) => w.id));

function getStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createDefaultProgress(): LocalProgress {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    totalRuns: 0,
    unlockedEndings: [],
    discoveredWorlds: [],
    doubaoRevealed: false,
    unlockedPanelIds: [],
    seenPanelCounts: {},
    endingStats: {},
    bestSleepYears: 0,
    readingMode: 'strip',
  };
}

export function loadProgress(): LocalProgress {
  const storage = getStorage();
  if (!storage) return createDefaultProgress();
  try {
    const raw = storage.getItem(PROGRESS_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<LocalProgress>;
    if (!parsed || typeof parsed !== 'object') return createDefaultProgress();

    const base = createDefaultProgress();
    const unlockedEndings = Array.isArray(parsed.unlockedEndings)
      ? Array.from(new Set(parsed.unlockedEndings.filter((id) => VALID_ENDINGS.has(id)))) as EndingId[]
      : [];
    const discoveredWorlds = Array.isArray(parsed.discoveredWorlds)
      ? Array.from(new Set(parsed.discoveredWorlds.filter((id) => VALID_WORLDS.has(id)))) as LockedWorldRegimeId[]
      : [];
    const unlockedPanelIds = Array.isArray(parsed.unlockedPanelIds)
      ? Array.from(new Set(parsed.unlockedPanelIds.filter((id) => PANEL_MAP.has(id))))
      : [];
    const seenPanelCounts: Record<string, number> = {};
    if (parsed.seenPanelCounts && typeof parsed.seenPanelCounts === 'object') {
      for (const [k, v] of Object.entries(parsed.seenPanelCounts)) {
        if (PANEL_MAP.has(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
          seenPanelCounts[k] = Math.floor(v);
        }
      }
    }

    return {
      ...base,
      totalRuns: typeof parsed.totalRuns === 'number' ? Math.max(0, Math.floor(parsed.totalRuns)) : 0,
      unlockedEndings,
      discoveredWorlds,
      doubaoRevealed: Boolean(parsed.doubaoRevealed),
      unlockedPanelIds,
      seenPanelCounts,
      endingStats:
        parsed.endingStats && typeof parsed.endingStats === 'object'
          ? parsed.endingStats
          : {},
      bestSleepYears:
        typeof parsed.bestSleepYears === 'number' ? Math.max(0, parsed.bestSleepYears) : 0,
      readingMode: parsed.readingMode === 'page' ? 'page' : 'strip',
    };
  } catch {
    return createDefaultProgress();
  }
}

function writeProgress(progress: LocalProgress): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function saveReadingMode(mode: ReadingMode): LocalProgress {
  const cur = loadProgress();
  const next: LocalProgress = { ...cur, readingMode: mode };
  writeProgress(next);
  return next;
}

export function recordPanelSeen(panelId: string): LocalProgress {
  const cur = loadProgress();
  if (!PANEL_MAP.has(panelId)) return cur;
  const unlockedPanelIds = cur.unlockedPanelIds.includes(panelId)
    ? cur.unlockedPanelIds
    : [...cur.unlockedPanelIds, panelId];
  const next: LocalProgress = {
    ...cur,
    unlockedPanelIds,
    seenPanelCounts: {
      ...cur.seenPanelCounts,
      [panelId]: (cur.seenPanelCounts[panelId] ?? 0) + 1,
    },
  };
  writeProgress(next);
  return next;
}

export function recordCompletedRun(
  summary: SimulationSummary,
  usedPanelIds: string[],
): { progress: LocalProgress; newlyUnlocked: string[] } {
  const cur = loadProgress();
  const newlyUnlocked: string[] = [];

  const unlockedEndings = [...cur.unlockedEndings];
  if (!unlockedEndings.includes(summary.ending.id)) {
    unlockedEndings.push(summary.ending.id);
    newlyUnlocked.push(`名画·${summary.ending.badge}`);
  }

  const discoveredWorlds = [...cur.discoveredWorlds];
  if (
    summary.world !== 'model_wars' &&
    !discoveredWorlds.includes(summary.world)
  ) {
    discoveredWorlds.push(summary.world);
    newlyUnlocked.push('新平行宇宙');
  }

  const unlockedPanelIds = Array.from(
    new Set([...cur.unlockedPanelIds, ...usedPanelIds.filter((id) => PANEL_MAP.has(id))]),
  );

  const prevStat = cur.endingStats[summary.ending.id];
  const snapshot: EndingBestSnapshot = {
    nickname: summary.nickname,
    initialCash: summary.initialCash,
    finalCash: summary.finalCash,
    sleptYears: summary.sleptYears,
    endYear: summary.endYear,
    staticSleepYears: summary.staticSleepYears,
    staticWakeYear: summary.staticWakeYear,
    finalAi: summary.finalAi,
    world: summary.world,
    doubaoRevealed: summary.doubaoRevealed,
    bodyForm: summary.bodyForm,
    finalLocation: summary.finalLocation,
    investStyle: summary.investStyle,
    title: summary.ending.title,
    diagnosis: summary.ending.diagnosis,
  };

  const shouldReplaceSnap =
    !prevStat?.bestSnapshot || summary.sleptYears >= prevStat.bestSnapshot.sleptYears;

  const next: LocalProgress = {
    ...cur,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    totalRuns: cur.totalRuns + 1,
    unlockedEndings,
    discoveredWorlds,
    doubaoRevealed: cur.doubaoRevealed || summary.doubaoRevealed,
    unlockedPanelIds,
    endingStats: {
      ...cur.endingStats,
      [summary.ending.id]: {
        count: (prevStat?.count ?? 0) + 1,
        bestSnapshot: shouldReplaceSnap ? snapshot : prevStat.bestSnapshot,
      },
    },
    bestSleepYears: Math.max(cur.bestSleepYears, summary.sleptYears),
  };

  writeProgress(next);
  return { progress: next, newlyUnlocked };
}

export function resetProgress(): LocalProgress {
  const empty = createDefaultProgress();
  writeProgress(empty);
  clearActiveRun();
  return empty;
}

export function saveActiveRun(state: ComicRunState): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(
      ACTIVE_RUN_KEY,
      JSON.stringify({ schemaVersion: STORAGE_SCHEMA_VERSION, state }),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadActiveRun(): ComicRunState | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(ACTIVE_RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { schemaVersion?: number; state?: ComicRunState };
    if (
      !parsed ||
      parsed.schemaVersion !== STORAGE_SCHEMA_VERSION ||
      !parsed.state ||
      parsed.state.status !== 'running'
    ) {
      return null;
    }
    if (parsed.state.pendingPanelId && !PANEL_MAP.has(parsed.state.pendingPanelId)) {
      parsed.state.pendingPanelId = null;
    }
    return parsed.state;
  } catch {
    return null;
  }
}

export function clearActiveRun(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_RUN_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
