import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type {
  LivingTierId,
  LockedWorldRegimeId,
  SimConfig,
  SimState,
  SimulationSummary,
} from './types/game';
import { buildSimulationSummary, createInitialState } from './engine/simulator';
import { createRandomRunSeed, hashStringToSeed } from './engine/rng';
import { formatMonthLabel, getLivingTier } from './engine/presets';
import {
  type ActiveRunSnapshot,
  type LocalProgress,
  clearActiveRun,
  loadActiveRun,
  loadProgress,
  markMajorArcSeen,
  markWorldRegimeSeen,
  recordRun,
  recordSeenEvents,
  resetProgress,
} from './engine/storage';
import { isSoundMuted, playSound, setSoundMuted } from './utils/soundEngine';
import {
  ENDINGS,
  ENDING_LIST,
  generateRandomPersonaDeck,
  type GeneratedSetupPersona,
} from './data/endings';
import { EVENT_MAP, MAJOR_ARCS } from './data/events';
import { LOCKED_WORLD_REGIMES, getEffectiveWorldRegime } from './data/worldRegimes';
import { getBodyForm } from './data/bodyForms';
import { SetupScreen } from './components/SetupScreen';
import { SimScreen } from './components/SimScreen';
import { ResultScreen } from './components/ResultScreen';
import { EndingGalleryModal } from './components/EndingGalleryModal';
import { PosterModal } from './components/PosterModal';

type AppPhase = 'setup' | 'sim' | 'result';
type CurtainPhase = 'idle' | 'entering' | 'holding' | 'exiting';

function configFromPersona(persona: GeneratedSetupPersona): SimConfig {
  const tier = getLivingTier(persona.livingTier);
  return {
    initialCash: persona.initialCash,
    livingTier: tier.id,
    monthlyExpense: tier.defaultMonthlyExpense,
    investStyle: persona.investStyle,
    nickname: persona.nickname,
    personaTag: persona.personaTag,
    talentId: persona.defaultTalentId,
  };
}

/** 常规遮光帘入眠过场时长 */
const CURTAIN_DROP_MS = 320;
const CURTAIN_HOLD_MS = 140;
const CURTAIN_LIFT_MS = 320;

/** 快速重开同配置过场总时长（严格压至 220ms 以内，尊重 prefers-reduced-motion） */
const FAST_CURTAIN_DROP_MS = 100;
const FAST_CURTAIN_HOLD_MS = 20;
const FAST_CURTAIN_LIFT_MS = 100;

export default function App() {
  const [phase, setPhase] = useState<AppPhase>('setup');
  const [personaDeck, setPersonaDeck] = useState<GeneratedSetupPersona[]>(() =>
    generateRandomPersonaDeck(),
  );
  const [config, setConfig] = useState<SimConfig>(() =>
    configFromPersona(personaDeck[0]),
  );
  const [activeSimState, setActiveSimState] = useState<SimState | null>(null);
  const [activeRunSeed, setActiveRunSeed] = useState<number>(() => createRandomRunSeed());
  const [initialPendingChoiceId, setInitialPendingChoiceId] = useState<string | null>(null);
  const [savedRun, setSavedRun] = useState<ActiveRunSnapshot | null>(() =>
    loadActiveRun(new Set(EVENT_MAP.keys())),
  );
  const [runKey, setRunKey] = useState(0);
  const [summary, setSummary] = useState<SimulationSummary | null>(null);
  const [newUnlockLabels, setNewUnlockLabels] = useState<string[]>([]);
  const [progress, setProgress] = useState<LocalProgress>(() => loadProgress());
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [posterSummary, setPosterSummary] = useState<SimulationSummary | null>(null);
  const [posterDailySeed, setPosterDailySeed] = useState<string | undefined>(undefined);
  const [posterOpen, setPosterOpen] = useState(false);

  // 非阻塞本地存储写入异常轻提示（修复 P0 隐私模式/配额满静默吞错）
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const storageToastTimerRef = useRef<number | null>(null);
  const lastStorageToastAtRef = useRef<number>(0);
  const runNewlyLockedRegimeRef = useRef<LockedWorldRegimeId | null>(null);

  // 遮光帘转场状态
  const [curtainPhase, setCurtainPhase] = useState<CurtainPhase>('idle');
  const [curtainSubtitle, setCurtainSubtitle] = useState('2026年12月 正式入眠…');
  const [curtainFast, setCurtainFast] = useState(false);
  const curtainTimersRef = useRef<number[]>([]);

  const showStorageWarning = useCallback((reason?: string) => {
    const now = Date.now();
    // 10 秒内防重复刷屏，确保单次轻提示不打断操作
    if (now - lastStorageToastAtRef.current < 10_000) return;
    lastStorageToastAtRef.current = now;

    const message = reason
      ? `本地存档暂不可用（${reason}），本次进度仅保留在当前页面。`
      : '本地存档写入受限（可能为无痕模式或空间不足），进度仅保留在当前页面。';
    setStorageWarning(message);

    if (storageToastTimerRef.current !== null) {
      window.clearTimeout(storageToastTimerRef.current);
    }
    storageToastTimerRef.current = window.setTimeout(() => {
      storageToastTimerRef.current = null;
      setStorageWarning(null);
    }, 4800);
  }, []);

  const clearCurtainTimers = useCallback(() => {
    for (const timer of curtainTimersRef.current) {
      window.clearTimeout(timer);
    }
    curtainTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearCurtainTimers();
      if (storageToastTimerRef.current !== null) {
        window.clearTimeout(storageToastTimerRef.current);
      }
    };
  }, [clearCurtainTimers]);

  // 同步移动端状态栏主题色（全站护眼日间档案纸）
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', phase === 'setup' ? '#EAF0E8' : '#E1E9DF');
    }
  }, [phase]);

  const scrollToTop = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const runWithCurtain = useCallback(
    (subtitle: string, commitTransition: () => void, options?: { fast?: boolean }) => {
      clearCurtainTimers();
      playSound('curtain');

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion) {
        setCurtainFast(false);
        setCurtainPhase('idle');
        commitTransition();
        return;
      }

      const fast = Boolean(options?.fast);
      const dropMs = fast ? FAST_CURTAIN_DROP_MS : CURTAIN_DROP_MS;
      const holdMs = fast ? FAST_CURTAIN_HOLD_MS : CURTAIN_HOLD_MS;
      const liftMs = fast ? FAST_CURTAIN_LIFT_MS : CURTAIN_LIFT_MS;

      setCurtainFast(fast);
      setCurtainSubtitle(subtitle);
      setCurtainPhase('entering');

      const swapTimer = window.setTimeout(() => {
        commitTransition();
        setCurtainPhase('holding');

        const liftTimer = window.setTimeout(() => {
          setCurtainPhase('exiting');

          const idleTimer = window.setTimeout(() => {
            setCurtainPhase('idle');
            setCurtainFast(false);
          }, liftMs);
          curtainTimersRef.current.push(idleTimer);
        }, holdMs);
        curtainTimersRef.current.push(liftTimer);
      }, dropMs);

      curtainTimersRef.current.push(swapTimer);
    },
    [clearCurtainTimers],
  );

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      if (!next) {
        playSound('toggle');
      }
      return next;
    });
  }, []);

  const launchFreshSim = useCallback(
    (nextConfig: SimConfig, options?: { fast?: boolean }) => {
      const isDaily = Boolean(nextConfig.dailySeed);
      const nextSeed = nextConfig.dailySeed
        ? hashStringToSeed(`big-sleep-daily:${nextConfig.dailySeed}`)
        : createRandomRunSeed();

      // 每日同题严格禁用跨局偏置（disableCrossRunBias: true），保障全网同日 100% 确定性一致
      const initialState = createInitialState(nextConfig, nextSeed, {
        seenRegimeIds: isDaily ? [] : progress.seenRegimeIds,
        disableCrossRunBias: isDaily,
      });

      const subtitle = nextConfig.dailySeed
        ? `同题 ${nextConfig.dailySeed} · 正式入眠…`
        : `${formatMonthLabel(initialState.year, initialState.month)} 正式入眠…`;

      runWithCurtain(
        subtitle,
        () => {
          clearActiveRun();
          setSavedRun(null);
          runNewlyLockedRegimeRef.current = null;
          setConfig(nextConfig);
          setActiveSimState(initialState);
          setActiveRunSeed(nextSeed);
          setInitialPendingChoiceId(null);
          setSummary(null);
          setNewUnlockLabels([]);
          setPosterOpen(false);
          setGalleryOpen(false);
          setRunKey((prev) => prev + 1);
          setPhase('sim');
          scrollToTop();
        },
        options,
      );
    },
    [progress.seenRegimeIds, runWithCurtain, scrollToTop],
  );

  const handleStartSim = useCallback(
    (nextConfig: SimConfig) => {
      launchFreshSim(nextConfig);
    },
    [launchFreshSim],
  );

  const handleQuickRestartSameConfig = useCallback(() => {
    launchFreshSim(config, { fast: true });
  }, [config, launchFreshSim]);

  const handleResumeSavedRun = useCallback(() => {
    if (!savedRun) return;
    const snapshot = savedRun;
    const subtitle = `续梦 ${formatMonthLabel(snapshot.simState.year, snapshot.simState.month)}…`;

    runWithCurtain(subtitle, () => {
      runNewlyLockedRegimeRef.current = null;
      setConfig(snapshot.simState.config);
      setActiveSimState(snapshot.simState);
      setActiveRunSeed(snapshot.runSeed);
      setInitialPendingChoiceId(snapshot.pendingChoiceId);
      setSummary(null);
      setNewUnlockLabels([]);
      setPosterOpen(false);
      setGalleryOpen(false);
      setRunKey((prev) => prev + 1);
      setPhase('sim');
      scrollToTop();
    });
  }, [runWithCurtain, savedRun, scrollToTop]);

  const handleDiscardSavedRun = useCallback(() => {
    clearActiveRun();
    setSavedRun(null);
  }, []);

  // 本局一旦抽中大主线入口立即记录到已见列表，防止中途重开后次局撞见同一条主线
  const handleMajorArcEncountered = useCallback((arcId: string) => {
    const nextProgress = markMajorArcSeen(arcId, MAJOR_ARCS.length);
    setProgress(nextProgress);
  }, []);

  // 本局临界点确立新世界霸权时立即写入永久平行世界图鉴与轮换队列
  const handleWorldRegimeLocked = useCallback((regimeId: LockedWorldRegimeId) => {
    const before = loadProgress();
    if (!before.discoveredRegimes.includes(regimeId)) {
      runNewlyLockedRegimeRef.current = regimeId;
    }
    const nextProgress = markWorldRegimeSeen(regimeId, LOCKED_WORLD_REGIMES.length);
    setProgress(nextProgress);
  }, []);

  // 记录本回合实际经历过的事件 ID 次数（跨周目累计，用于熟客日常智能折叠）
  const handleEventsEncountered = useCallback((eventIds: string[]) => {
    if (eventIds.length === 0) return;
    const nextProgress = recordSeenEvents(eventIds);
    setProgress(nextProgress);
  }, []);

  const handleCompleteSim = useCallback(
    (finalState: SimState) => {
      clearActiveRun();
      setSavedRun(null);
      const nextSummary = buildSimulationSummary(finalState, ENDINGS);
      const prevSnapshot = loadProgress();

      // 每日同题（dailySeed）不污染普通局 seenArcIds 轮换记忆，但永久图鉴正常登记
      const triggeredArcIds = finalState.config.dailySeed
        ? []
        : Object.entries(finalState.arcs)
            .filter(([, arc]) => Boolean(arc.track))
            .map(([id]) => id);

      const completedPersonalArcIds = Object.entries(finalState.arcs)
        .filter(([, arc]) => arc.track === 'personal' && arc.status === 'completed')
        .map(([id]) => id);

      const discoveredLocations = Array.from(
        new Set<LivingTierId>([
          ...finalState.locationHistory,
          ...finalState.unlockedLocations,
          finalState.livingTier,
        ]),
      );

      const recordResult = recordRun(nextSummary, {
        triggeredArcIds,
        totalMajorArcs: MAJOR_ARCS.length,
        completedPersonalArcIds,
        discoveredLocations,
        totalWorldRegimes: LOCKED_WORLD_REGIMES.length,
      });

      if (!recordResult.ok) {
        showStorageWarning(recordResult.error);
      }

      // 汇总本局首次入库的新藏品标签，供结算页 1 行捷报引导进藏品馆
      const unlockedList: string[] = [];
      if (
        !prevSnapshot.unlockedEndings.includes(nextSummary.ending.id) &&
        recordResult.unlockedEndings.includes(nextSummary.ending.id)
      ) {
        unlockedList.push(nextSummary.ending.badge);
      }
      if (nextSummary.worldRegime === 'w_cosmic' && nextSummary.cosmicBranch) {
        const hadBranch = prevSnapshot.discoveredCosmicBranches.includes(
          nextSummary.cosmicBranch,
        );
        if (!hadBranch) {
          unlockedList.push(getEffectiveWorldRegime('w_cosmic', nextSummary).shortBadge);
        }
      } else if (
        nextSummary.worldRegime !== 'model_wars' &&
        (runNewlyLockedRegimeRef.current === nextSummary.worldRegime ||
          !prevSnapshot.discoveredRegimes.includes(nextSummary.worldRegime))
      ) {
        unlockedList.push(getEffectiveWorldRegime(nextSummary.worldRegime, nextSummary).shortBadge);
      }
      if (
        nextSummary.bodyForm !== 'carbon' &&
        !prevSnapshot.discoveredBodyForms.includes(nextSummary.bodyForm)
      ) {
        unlockedList.push(getBodyForm(nextSummary.bodyForm).shortName);
      }
      for (const locId of discoveredLocations) {
        const loc = getLivingTier(locId);
        if (loc.unlockable && !prevSnapshot.discoveredLocations.includes(locId)) {
          unlockedList.push(loc.shortName);
        }
      }

      setNewUnlockLabels(unlockedList);
      setSummary(nextSummary);
      setProgress(recordResult);
      setPhase('result');
      scrollToTop();
    },
    [scrollToTop, showStorageWarning],
  );

  const handleRerollPersonaDeck = useCallback(() => {
    const freshDeck = generateRandomPersonaDeck();
    setPersonaDeck(freshDeck);
    setConfig(configFromPersona(freshDeck[0]));
  }, []);

  const handleRestartToSetup = useCallback(() => {
    clearCurtainTimers();
    setCurtainPhase('idle');
    setCurtainFast(false);
    clearActiveRun();
    setSavedRun(null);
    setPosterOpen(false);
    const freshDeck = generateRandomPersonaDeck();
    setPersonaDeck(freshDeck);
    setConfig(configFromPersona(freshDeck[0]));
    setPhase('setup');
    scrollToTop();
  }, [clearCurtainTimers, scrollToTop]);

  const handleResetProgress = useCallback(() => {
    const cleared = resetProgress();
    setProgress(cleared);
    setNewUnlockLabels([]);
  }, []);

  const handleOpenResultPoster = useCallback(() => {
    if (!summary) return;
    setPosterSummary(summary);
    setPosterDailySeed(config.dailySeed);
    setPosterOpen(true);
  }, [config.dailySeed, summary]);

  const handleReprintGalleryPoster = useCallback((reprintSummary: SimulationSummary) => {
    setPosterSummary(reprintSummary);
    setPosterDailySeed(undefined);
    setPosterOpen(true);
  }, []);

  const isLightStage = phase === 'setup';
  const isCurtainCovered = curtainPhase === 'entering' || curtainPhase === 'holding';
  const isCurtainVisible = curtainPhase !== 'idle';

  return (
    <div className="min-h-dvh w-full bg-[#D5E0D3] transition-colors duration-300">
      <div
        className={`relative mx-auto flex min-h-dvh w-full max-w-[460px] flex-col ${
          isLightStage
            ? 'riso-paper sm:border-x sm:border-[#1C2C3B]/20 sm:shadow-[0_12px_48px_rgba(28,44,59,0.16)]'
            : 'riso-sim-paper sm:border-x sm:border-[#1C2C3B]/20 sm:shadow-[0_12px_48px_rgba(28,44,59,0.16)]'
        }`}
      >
        {/* 非阻塞本地存储异常轻提示 Toast（无痕模式/配额满时友好提示，绝不卡死对局） */}
        {storageWarning ? (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto fixed inset-x-3 top-[max(10px,env(safe-area-inset-top))] z-50 mx-auto flex max-w-[436px] items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#C98618] bg-[#FAFBF8]/96 px-3 py-2 text-xs text-[#1C2C3B] shadow-[3px_3px_0_rgba(28,44,59,0.16)]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#C98618]" aria-hidden="true" />
              <span className="leading-snug">{storageWarning}</span>
            </span>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              aria-label="关闭存档提示"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#1C2C3B]/65 hover:bg-[#1C2C3B]/10 hover:text-[#1C2C3B]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {phase === 'setup' ? (
          <SetupScreen
            config={config}
            personaDeck={personaDeck}
            onRerollPersonaDeck={handleRerollPersonaDeck}
            onChange={setConfig}
            onStart={handleStartSim}
            onOpenGallery={() => setGalleryOpen(true)}
            unlockedCount={progress.unlockedEndings.length}
            totalEndings={ENDING_LIST.length}
            discoveredLocations={progress.discoveredLocations}
            muted={muted}
            onToggleMute={handleToggleMute}
            savedRun={savedRun}
            onResumeSavedRun={handleResumeSavedRun}
            onDiscardSavedRun={handleDiscardSavedRun}
          />
        ) : phase === 'sim' && activeSimState ? (
          <SimScreen
            key={runKey}
            initialState={activeSimState}
            runSeed={activeRunSeed}
            initialPendingChoiceId={initialPendingChoiceId}
            seenArcIds={progress.seenArcIds}
            seenEventCounts={progress.seenEventCounts}
            disableCrossRunBias={Boolean(activeSimState.config.dailySeed)}
            onMajorArcEncountered={handleMajorArcEncountered}
            onWorldRegimeLocked={handleWorldRegimeLocked}
            onEventsEncountered={handleEventsEncountered}
            onStorageError={showStorageWarning}
            onComplete={handleCompleteSim}
            onRestart={handleRestartToSetup}
            muted={muted}
            onToggleMute={handleToggleMute}
          />
        ) : phase === 'result' && summary ? (
          <ResultScreen
            summary={summary}
            dailySeed={config.dailySeed}
            newUnlockLabels={newUnlockLabels}
            onOpenPoster={handleOpenResultPoster}
            onQuickRestartSameConfig={handleQuickRestartSameConfig}
            onRestartToSetup={handleRestartToSetup}
            onOpenGallery={() => setGalleryOpen(true)}
            unlockedCount={progress.unlockedEndings.length}
            totalEndings={ENDING_LIST.length}
            muted={muted}
            onToggleMute={handleToggleMute}
          />
        ) : null}

        {/* 遮光帘转场层移至最外层兄弟容器，z-[60] 彻底盖住底部主按钮与粘性顶栏 */}
      </div>

      <div
        aria-hidden={!isCurtainVisible}
        data-active={isCurtainCovered ? 'true' : 'false'}
        style={{
          zIndex: 90,
          ...(curtainFast ? { transitionDuration: `${FAST_CURTAIN_DROP_MS}ms` } : {}),
        }}
        className={`riso-curtain${isCurtainCovered ? ' active' : ''}`}
      >
        <div className="space-y-1.5 rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#FAFBF8] px-7 py-4 text-center shadow-[3px_3px_0_rgba(28,44,59,0.16)]">
          <div className="riso-serif text-lg font-extrabold tracking-widest text-[#1C2C3B]">
            休眠舱帘已拉合
          </div>
          <div className="tnum font-mono text-xs font-bold text-[#168067]">
            {curtainSubtitle}
          </div>
        </div>
      </div>

      <EndingGalleryModal
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        progress={progress}
        onResetProgress={handleResetProgress}
        onReprintPoster={handleReprintGalleryPoster}
      />

      {posterSummary ? (
        <PosterModal
          open={posterOpen}
          onClose={() => setPosterOpen(false)}
          summary={posterSummary}
          dailySeed={posterDailySeed}
        />
      ) : null}
    </div>
  );
}
