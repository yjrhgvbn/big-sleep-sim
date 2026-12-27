/**
 * 《大睡理论》V5.0 · 顶层应用路由与状态编排（App.tsx）
 *
 * 状态流转极简清晰：
 * SetupScreen（扉页设存款与理财） -> ComicRunScreen（一格一年条漫/翻页） -> ResultScreen（名画单行本结案）
 * 结案页、藏品画廊与 9:16 海报弹窗按需 React.lazy 懒加载，保障微信 H5 首屏秒开。
 */

import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import type {
  ComicRunState,
  LocalProgress,
  ReadingMode,
  SimConfig,
  SimulationSummary,
} from './types/game';
import { PANEL_MAP } from './data/panels';
import {
  buildSimulationSummary,
  createInitialRunState,
  pickNextPanel,
  resolvePanelStep,
} from './engine/simulator';
import {
  clearActiveRun,
  loadActiveRun,
  loadProgress,
  recordCompletedRun,
  recordPanelSeen,
  resetProgress,
  saveActiveRun,
  saveReadingMode,
} from './engine/storage';
import { SetupScreen } from './components/SetupScreen';
import { ComicRunScreen } from './components/ComicRunScreen';
import { isSoundMuted, playSound, setSoundMuted } from './utils/soundEngine';

const ResultScreen = lazy(() =>
  import('./components/ResultScreen').then((m) => ({ default: m.ResultScreen })),
);
const EndingGalleryModal = lazy(() =>
  import('./components/EndingGalleryModal').then((m) => ({
    default: m.EndingGalleryModal,
  })),
);
const PosterModal = lazy(() =>
  import('./components/PosterModal').then((m) => ({ default: m.PosterModal })),
);

type ScreenPhase = 'setup' | 'comic' | 'result';

const DEFAULT_CONFIG: SimConfig = {
  initialCash: 350_000,
  livingTier: 'county',
  investStyle: 'dividend',
  nickname: '匿名睡友',
};

function playResolutionSound(prev: ComicRunState, next: ComicRunState): void {
  const latest = next.history[next.history.length - 1];
  if (!latest) return;

  if (next.world !== prev.world || (next.doubaoRevealed && !prev.doubaoRevealed)) {
    playSound('regimeShift');
  } else if (next.bodyForm !== prev.bodyForm) {
    playSound('morph');
  } else if (next.livingTier !== prev.livingTier) {
    playSound('relocate');
  } else if (latest.gambleResult === 'win') {
    playSound('gambleWin');
  } else if (latest.gambleResult === 'lose') {
    playSound('gambleLose');
  } else if (latest.isAlert || latest.breakdown.netCash < -prev.annualExpense * 1.1) {
    playSound('negative');
  } else if (latest.breakdown.eventCash >= 12_000 || latest.breakdown.deflationWave) {
    playSound('positive');
  } else {
    playSound('cardSwipe');
  }
}

export default function App() {
  const [phase, setPhase] = useState<ScreenPhase>('setup');
  const [config, setConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const [progress, setProgress] = useState<LocalProgress>(() => loadProgress());
  const [savedRun, setSavedRun] = useState<ComicRunState | null>(() => loadActiveRun());
  const [runState, setRunState] = useState<ComicRunState | null>(null);
  const [summary, setSummary] = useState<SimulationSummary | null>(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[]>([]);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [hideCash, setHideCash] = useState<boolean>(false);
  const [galleryOpen, setGalleryOpen] = useState<boolean>(false);
  const [posterSummary, setPosterSummary] = useState<SimulationSummary | null>(null);

  // 未完结局自动持久化（支持微信 H5 切后台/刷新续看）
  useEffect(() => {
    if (phase === 'comic' && runState && runState.status === 'running') {
      saveActiveRun(runState);
      setSavedRun(runState);
    }
  }, [phase, runState]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      if (!next) playSound('toggle');
      return next;
    });
  }, []);

  const handleToggleReadingMode = useCallback((mode: ReadingMode) => {
    const updated = saveReadingMode(mode);
    setProgress(updated);
  }, []);

  const startFreshRun = useCallback(
    (targetConfig: SimConfig) => {
      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      const initial = createInitialRunState(targetConfig, seed);
      const firstPanel = pickNextPanel(initial, {
        seenPanelCounts: progress.seenPanelCounts,
        discoveredWorlds: progress.discoveredWorlds,
      });

      let nextState = initial;
      if (firstPanel) {
        if (firstPanel.choices) {
          nextState = { ...initial, pendingPanelId: firstPanel.id };
        } else {
          nextState = resolvePanelStep(initial, firstPanel);
        }
        setProgress(recordPanelSeen(firstPanel.id));
      }

      setRunState(nextState);
      setSummary(null);
      setNewlyUnlocked([]);
      setPhase('comic');
      saveActiveRun(nextState);
      setSavedRun(nextState);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [progress.seenPanelCounts, progress.discoveredWorlds],
  );

  const handleAdvanceAuto = useCallback(() => {
    if (!runState || runState.status === 'ended' || runState.pendingPanelId) return;

    const nextPanel = pickNextPanel(runState, {
      seenPanelCounts: progress.seenPanelCounts,
      discoveredWorlds: progress.discoveredWorlds,
    });
    if (!nextPanel) return;

    setProgress(recordPanelSeen(nextPanel.id));

    if (nextPanel.choices) {
      playSound('choiceAlert');
      setRunState({ ...runState, pendingPanelId: nextPanel.id });
    } else {
      const resolved = resolvePanelStep(runState, nextPanel);
      playResolutionSound(runState, resolved);
      setRunState(resolved);
      if (resolved.status === 'ended') {
        clearActiveRun();
        setSavedRun(null);
      }
    }
  }, [runState, progress.seenPanelCounts, progress.discoveredWorlds]);

  const handleChoose = useCallback(
    (choiceIndex: 0 | 1) => {
      if (!runState || !runState.pendingPanelId) return;
      const panel = PANEL_MAP.get(runState.pendingPanelId);
      if (!panel) return;

      const resolved = resolvePanelStep(runState, panel, choiceIndex);
      playResolutionSound(runState, resolved);
      setRunState(resolved);
      if (resolved.status === 'ended') {
        clearActiveRun();
        setSavedRun(null);
      }
    },
    [runState],
  );

  const handleFinishToResult = useCallback(() => {
    if (!runState) return;
    const finalSummary = buildSimulationSummary(runState);
    const { progress: nextProgress, newlyUnlocked: unlockedTags } =
      recordCompletedRun(finalSummary, runState.usedPanelIds);
    clearActiveRun();
    setSavedRun(null);
    setProgress(nextProgress);
    setSummary(finalSummary);
    setNewlyUnlocked(unlockedTags);
    setPhase('result');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [runState]);

  const handleResumeSavedRun = useCallback(() => {
    if (!savedRun) return;
    setConfig(savedRun.config);
    setRunState(savedRun);
    setPhase('comic');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [savedRun]);

  const handleDiscardSavedRun = useCallback(() => {
    clearActiveRun();
    setSavedRun(null);
  }, []);

  const handleAbortToSetup = useCallback(() => {
    clearActiveRun();
    setSavedRun(null);
    setRunState(null);
    setPhase('setup');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleResetProgress = useCallback(() => {
    const empty = resetProgress();
    setProgress(empty);
    setSavedRun(null);
  }, []);

  return (
    <>
      {phase === 'setup' && (
        <SetupScreen
          config={config}
          progress={progress}
          savedRun={savedRun}
          muted={muted}
          onChangeConfig={setConfig}
          onStart={() => startFreshRun(config)}
          onResumeSavedRun={handleResumeSavedRun}
          onDiscardSavedRun={handleDiscardSavedRun}
          onOpenGallery={() => setGalleryOpen(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {phase === 'comic' && runState && (
        <ComicRunScreen
          state={runState}
          readingMode={progress.readingMode}
          muted={muted}
          seenPanelCounts={progress.seenPanelCounts}
          discoveredWorlds={progress.discoveredWorlds}
          onAdvanceAuto={handleAdvanceAuto}
          onChoose={handleChoose}
          onFinishToResult={handleFinishToResult}
          onToggleReadingMode={handleToggleReadingMode}
          onToggleMute={handleToggleMute}
          onAbortToSetup={handleAbortToSetup}
        />
      )}

      {phase === 'result' && summary && (
        <Suspense
          fallback={
            <div className="min-h-dvh riso-paper flex items-center justify-center text-sm font-bold text-[#142334]">
              正在装订单行本终局…
            </div>
          }
        >
          <ResultScreen
            summary={summary}
            newlyUnlocked={newlyUnlocked}
            progress={progress}
            hideCash={hideCash}
            muted={muted}
            onToggleHideCash={setHideCash}
            onOpenPoster={() => setPosterSummary(summary)}
            onReplaySameConfig={() => startFreshRun(config)}
            onBackToSetup={() => {
              setPhase('setup');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onOpenGallery={() => setGalleryOpen(true)}
            onToggleMute={handleToggleMute}
          />
        </Suspense>
      )}

      {galleryOpen && (
        <Suspense fallback={null}>
          <EndingGalleryModal
            open={galleryOpen}
            progress={progress}
            onClose={() => setGalleryOpen(false)}
            onReprintEndingPoster={(reprintSummary) => {
              setGalleryOpen(false);
              setPosterSummary(reprintSummary);
            }}
            onResetProgress={handleResetProgress}
          />
        </Suspense>
      )}

      {posterSummary && (
        <Suspense fallback={null}>
          <PosterModal
            open={Boolean(posterSummary)}
            summary={posterSummary}
            hideCash={hideCash}
            onToggleHideCash={setHideCash}
            onClose={() => setPosterSummary(null)}
          />
        </Suspense>
      )}
    </>
  );
}
