import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type {
  GameEvent,
  LivingTierId,
  LockedWorldRegimeId,
  QuietMonthsSummary,
  SimState,
} from '../types/game';
import {
  RELOCATION_COOLDOWN_MONTHS,
  formatDecimalYear,
  formatMonthLabel,
  getInvestStyle,
  getLivingTier,
  getVisibilityMeta,
} from '../engine/presets';
import { RNG_SALT, deriveRandomChoice, deriveStepRng } from '../engine/rng';
import {
  advancePassiveMonth,
  applyActiveRelocation,
  computeEffectiveMonthlyExpense,
  computeStepMonths,
  getActiveBuffFactors,
  getWorldRegimeThreshold,
  pickNextEvent,
  resolveEventOnly,
  resolveTriggerReason,
  type PassiveMonthResult,
} from '../engine/simulator';
import { clearActiveRun, saveActiveRun } from '../engine/storage';
import { playSound } from '../utils/soundEngine';
import { EVENT_MAP, EVENTS } from '../data/events';
import { ENDINGS } from '../data/endings';
import { getBodyForm } from '../data/bodyForms';
import { getStartingTalent } from '../data/talents';
import {
  W_DOUBAO_REVEALED_META,
  getEffectiveWorldRegime,
  getRegimeTicker,
  getWorldRegime,
  isDoubaoUprisingRevealed,
  resolveCosmicBranch,
  type EffectiveRegimeContext,
} from '../data/worldRegimes';
import {
  DreamCardDeck,
  analyzeChoiceImpact,
  formatSleptMonths,
  type PeelingChoiceOverlay,
  type QuarterFeedback,
  type RegimeCardMasthead,
} from './DreamCardDeck';
import {
  buildFeedbackFromHistory,
  createAdvancePressGuard,
  formatDeltaYears,
  formatHudRoutineCashFloat,
  getBuffRemainingMonths,
  prefersReducedMotion,
  type HudCashFloatState,
  type StageMood,
} from './sim/simFormatters';
import { SimHeader } from './sim/SimHeader';
import { SimStageFrame } from './sim/SimStageFrame';
import { SimBottomDock } from './sim/SimBottomDock';
import { SimDossierDrawer } from './sim/SimDossierDrawer';

export interface SimScreenProps {
  initialState: SimState;
  runSeed: number;
  initialPendingChoiceId?: string | null;
  /** 跨周目已体验过的大主线 ID 列表（挂载时快照锁定，仅非每日同题局用于入口降权防连撞） */
  seenArcIds?: string[];
  /** 跨周目各事件累计触发次数表（用于开局新鲜度偏置） */
  seenEventCounts?: Record<string, number>;
  /** 每日同题模式为 true：彻底禁用跨局偏置以保障全网同日 100% 确定性 */
  disableCrossRunBias?: boolean;
  /** 本局首次抽中某条大主线入口时立即回调 */
  onMajorArcEncountered?: (arcId: string) => void;
  /** 临界点正式确立世界霸权时立即回调，同步落盘永久平行世界图鉴 */
  onWorldRegimeLocked?: (regimeId: LockedWorldRegimeId) => void;
  /** 本回合实际经历过事件后立即回调 */
  onEventsEncountered?: (eventIds: string[]) => void;
  /** 本地存档写入异常时触发非阻塞提示回调 */
  onStorageError?: (error: string) => void;
  onComplete: (finalState: SimState) => void;
  onRestart: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const HOLD_THRESHOLD_MS = 280;
const HOLD_BASE_INTERVAL_MS = 460;
const HOLD_MIN_INTERVAL_MS = 320;
const HOLD_CHOICE_GUARD_MS = 320;
const PEEL_DURATION_MS = 380;
const PULSE_DURATION_MS = 650;
const REGIME_PULSE_MS = 1800;
const HUD_CASH_FLOAT_MS = 2200;

const STAGE_CN: Record<0 | 1 | 2 | 3, string> = {
  0: '',
  1: '一',
  2: '二',
  3: '三',
};

export function SimScreen({
  initialState,
  runSeed,
  initialPendingChoiceId,
  seenArcIds = [],
  seenEventCounts = {},
  disableCrossRunBias = false,
  onMajorArcEncountered,
  onWorldRegimeLocked,
  onEventsEncountered,
  onStorageError,
  onComplete,
  onRestart,
  muted,
  onToggleMute,
}: SimScreenProps) {
  const initialSeenArcIdsRef = useRef<string[]>([...seenArcIds]);
  const initialSeenEventCountsRef = useRef<Record<string, number>>({ ...seenEventCounts });
  const seenEventCountsRef = useRef<Record<string, number>>({ ...seenEventCounts });

  const [simState, setSimState] = useState<SimState>(initialState);
  const [pendingChoice, setPendingChoice] = useState<GameEvent | null>(() =>
    initialPendingChoiceId ? (EVENT_MAP.get(initialPendingChoiceId) ?? null) : null,
  );
  const [pendingElapsedMonths, setPendingElapsedMonths] = useState<number>(0);
  const [peelingChoice, setPeelingChoice] = useState<PeelingChoiceOverlay | null>(null);
  const [lockedResultHeight, setLockedResultHeight] = useState<{
    quarterIndex: number;
    height: number;
  } | null>(null);
  const [latestFeedback, setLatestFeedback] = useState<QuarterFeedback | null>(() =>
    buildFeedbackFromHistory(initialState),
  );
  const [autoPick, setAutoPick] = useState(false);
  const [isHoldingSleep, setIsHoldingSleep] = useState(false);
  const [brakeNotice, setBrakeNotice] = useState<{
    text: string;
    kind: 'brake' | 'info';
  } | null>(null);
  const [pulseKind, setPulseKind] = useState<'trauma' | 'positive' | null>(null);
  const [activePreviewChoice, setActivePreviewChoice] = useState<0 | 1 | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);
  const [regimePulse, setRegimePulse] = useState(false);
  const [hudCashFloat, setHudCashFloat] = useState<HudCashFloatState | null>(null);

  // Refs for race-free synchronous reads during hold cruising & peel transitions
  const simStateRef = useRef<SimState>(simState);
  simStateRef.current = simState;

  const autoPickRef = useRef(autoPick);
  autoPickRef.current = autoPick;

  const pendingChoiceRef = useRef<GameEvent | null>(pendingChoice);
  pendingChoiceRef.current = pendingChoice;

  const pendingPassiveSummaryRef = useRef<QuietMonthsSummary | null>(null);
  const pendingRegimeMastheadRef = useRef<RegimeCardMasthead | null>(null);
  const pendingTriggerReasonRef = useRef<string | undefined>(undefined);

  const hudFloatTimerRef = useRef<number | null>(null);
  const hudFloatSeqRef = useRef(0);
  const peelTimerRef = useRef<number | null>(null);
  const peelSeqRef = useRef(0);
  const seqRef = useRef(initialState.quarterIndex);

  const pressGuardRef = useRef(createAdvancePressGuard(HOLD_CHOICE_GUARD_MS));
  const isHoldingRef = useRef(false);
  const holdThresholdTimerRef = useRef<number | null>(null);
  const holdCruiseTimerRef = useRef<number | null>(null);
  const holdStepCountRef = useRef(0);
  const ignoreClickTimerRef = useRef<number | null>(null);

  const pulseTimerRef = useRef<number | null>(null);
  const pulseRafRef = useRef<number | null>(null);
  const regimePulseTimerRef = useRef<number | null>(null);
  const regimePulseRafRef = useRef<number | null>(null);
  const brakeTimerRef = useRef<number | null>(null);
  const dossierDialogRef = useRef<HTMLDialogElement | null>(null);

  const markEventsEncountered = useCallback(
    (eventIds: string[]) => {
      if (eventIds.length === 0) return;
      for (const id of eventIds) {
        seenEventCountsRef.current[id] = (seenEventCountsRef.current[id] ?? 0) + 1;
      }
      onEventsEncountered?.(eventIds);
    },
    [onEventsEncountered],
  );

  const showHudCashFloat = useCallback(
    (livingCash: number, investCash: number, months = 1) => {
      if (hudFloatTimerRef.current !== null) {
        window.clearTimeout(hudFloatTimerRef.current);
        hudFloatTimerRef.current = null;
      }
      hudFloatSeqRef.current += 1;
      const formatted = formatHudRoutineCashFloat(livingCash, investCash, months);
      setHudCashFloat({
        id: hudFloatSeqRef.current,
        text: formatted.text,
        tone: formatted.tone,
      });
      hudFloatTimerRef.current = window.setTimeout(() => {
        hudFloatTimerRef.current = null;
        setHudCashFloat(null);
      }, HUD_CASH_FLOAT_MS);
    },
    [],
  );

  const triggerVitalPulse = useCallback((kind: 'trauma' | 'positive') => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    if (pulseRafRef.current !== null) {
      window.cancelAnimationFrame(pulseRafRef.current);
      pulseRafRef.current = null;
    }
    setPulseKind(null);
    pulseRafRef.current = window.requestAnimationFrame(() => {
      pulseRafRef.current = null;
      setPulseKind(kind);
      pulseTimerRef.current = window.setTimeout(() => {
        pulseTimerRef.current = null;
        setPulseKind(null);
      }, PULSE_DURATION_MS);
    });
  }, []);

  const triggerRegimePulse = useCallback(() => {
    if (regimePulseTimerRef.current !== null) {
      window.clearTimeout(regimePulseTimerRef.current);
      regimePulseTimerRef.current = null;
    }
    if (regimePulseRafRef.current !== null) {
      window.cancelAnimationFrame(regimePulseRafRef.current);
      regimePulseRafRef.current = null;
    }
    setRegimePulse(false);
    regimePulseRafRef.current = window.requestAnimationFrame(() => {
      regimePulseRafRef.current = null;
      setRegimePulse(true);
      regimePulseTimerRef.current = window.setTimeout(() => {
        regimePulseTimerRef.current = null;
        setRegimePulse(false);
      }, REGIME_PULSE_MS);
    });
  }, []);

  const flashBrakeNotice = useCallback(
    (msg: string, kind: 'brake' | 'info' = 'brake') => {
      if (brakeTimerRef.current !== null) {
        window.clearTimeout(brakeTimerRef.current);
      }
      setBrakeNotice({ text: msg, kind });
      brakeTimerRef.current = window.setTimeout(() => {
        brakeTimerRef.current = null;
        setBrakeNotice(null);
      }, 2400);
    },
    [],
  );

  const stopHoldCruise = useCallback(() => {
    if (holdThresholdTimerRef.current !== null) {
      window.clearTimeout(holdThresholdTimerRef.current);
      holdThresholdTimerRef.current = null;
    }
    if (holdCruiseTimerRef.current !== null) {
      window.clearTimeout(holdCruiseTimerRef.current);
      holdCruiseTimerRef.current = null;
    }
    isHoldingRef.current = false;
    holdStepCountRef.current = 0;
    setIsHoldingSleep(false);
  }, []);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      stopHoldCruise();
      if (hudFloatTimerRef.current !== null) window.clearTimeout(hudFloatTimerRef.current);
      if (peelTimerRef.current !== null) window.clearTimeout(peelTimerRef.current);
      if (ignoreClickTimerRef.current !== null) window.clearTimeout(ignoreClickTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      if (pulseRafRef.current !== null) window.cancelAnimationFrame(pulseRafRef.current);
      if (regimePulseTimerRef.current !== null) window.clearTimeout(regimePulseTimerRef.current);
      if (regimePulseRafRef.current !== null) window.cancelAnimationFrame(regimePulseRafRef.current);
      if (brakeTimerRef.current !== null) window.clearTimeout(brakeTimerRef.current);
    };
  }, [stopHoldCruise]);

  // Stop hold cruising if window loses focus, or if a held pointer lifts after button unmounts
  useEffect(() => {
    const onBlur = () => {
      if (isHoldingRef.current || holdThresholdTimerRef.current !== null) {
        pressGuardRef.current.reset();
        stopHoldCruise();
      }
    };
    const onGlobalPointerEnd = (e: PointerEvent) => {
      const { handled, wasCruising } = pressGuardRef.current.onPointerEnd(
        e.pointerId,
        Boolean(pendingChoiceRef.current),
        performance.now(),
      );
      if (!handled) return;
      stopHoldCruise();
      if (wasCruising) {
        if (ignoreClickTimerRef.current !== null) {
          window.clearTimeout(ignoreClickTimerRef.current);
        }
        ignoreClickTimerRef.current = window.setTimeout(() => {
          ignoreClickTimerRef.current = null;
          pressGuardRef.current.clearIgnoreClick();
        }, 400);
      }
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerup', onGlobalPointerEnd);
    window.addEventListener('pointercancel', onGlobalPointerEnd);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerup', onGlobalPointerEnd);
      window.removeEventListener('pointercancel', onGlobalPointerEnd);
    };
  }, [stopHoldCruise]);

  // Native <dialog> sync for Single-Entry Dossier Drawer
  useEffect(() => {
    const dialog = dossierDialogRef.current;
    if (!dialog) return;
    if (dossierOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [dossierOpen]);

  // Persist active run after every event or pending choice
  useEffect(() => {
    if (simState.status === 'ended') {
      clearActiveRun();
      return;
    }
    const activeChoiceId = pendingChoice?.id ?? null;
    if (simState.quarterIndex === 0 && simState.monthIndex === 0 && !activeChoiceId) return;
    const writeRes = saveActiveRun({
      simState,
      pendingChoiceId: activeChoiceId,
      runSeed,
      savedAt: new Date().toISOString(),
    });
    if (!writeRes.ok && writeRes.error) {
      onStorageError?.(writeRes.error);
    }
  }, [simState, pendingChoice, runSeed, onStorageError]);

  // Reset exit confirmation after 3s
  useEffect(() => {
    if (!confirmExit) return;
    const timer = window.setTimeout(() => setConfirmExit(false), 3000);
    return () => window.clearTimeout(timer);
  }, [confirmExit]);

  const getPickOptions = useCallback(
    (state: SimState) => {
      const noBias = Boolean(disableCrossRunBias || state.config.dailySeed);
      return {
        seenArcIds: noBias ? [] : initialSeenArcIdsRef.current,
        seenEventCounts: noBias ? {} : initialSeenEventCountsRef.current,
      };
    },
    [disableCrossRunBias],
  );

  const commitPureEvent = useCallback(
    (
      state: SimState,
      event: GameEvent,
      options?: {
        choiceIndex?: 0 | 1;
        autoPicked?: boolean;
        silentSwipe?: boolean;
        fromHold?: boolean;
        passiveSummary?: QuietMonthsSummary;
        passiveDeflationStage?: 0 | 1 | 2 | 3;
        passiveOrbitalEvicted?: boolean;
        stateBeforePassive?: SimState;
      },
    ): { nextState: SimState; braked: boolean; brakeReason?: string } => {
      const choiceIndex = options?.choiceIndex;
      const chosen = choiceIndex !== undefined ? event.choices?.[choiceIndex] : undefined;
      const hadGamble = Boolean(chosen?.riskOutcome);
      const stepRng = deriveStepRng(
        runSeed,
        state.quarterIndex,
        choiceIndex !== undefined ? 97 + choiceIndex * 13 : 53,
      );
      const {
        nextState,
        entry,
        riskTriggered,
        eventCashDelta,
        deflationUnlocked: eventDeflationStage,
      } = resolveEventOnly(state, event, choiceIndex, stepRng, {
        runSeed,
        autoPicked: options?.autoPicked,
        passiveSummary: options?.passiveSummary,
      });

      const wakeDelta = entry.wakeYearAfter - entry.wakeYearBefore;
      const deflationUnlocked = eventDeflationStage > 0;

      const refState = options?.stateBeforePassive ?? state;
      const regimeShiftedTo = entry.regimeShiftTo;
      const doubaoJustRevealed =
        !isDoubaoUprisingRevealed(refState.worldRegime, refState.arcs) &&
        isDoubaoUprisingRevealed(nextState.worldRegime, nextState.arcs);
      const cosmicJustRevealed =
        !resolveCosmicBranch(refState.worldRegime, refState.arcs) &&
        resolveCosmicBranch(nextState.worldRegime, nextState.arcs);
      const autoRevealedTwist = Boolean(
        options?.autoPicked && (doubaoJustRevealed || cosmicJustRevealed),
      );
      const bodyFormChanged = nextState.bodyForm !== refState.bodyForm;
      const locationChanged = nextState.livingTier !== refState.livingTier;
      const prevBuffSig = refState.buffs
        .map((b) => b.id)
        .sort()
        .join('|');
      const nextBuffSig = nextState.buffs
        .map((b) => b.id)
        .sort()
        .join('|');
      const buffChanged = prevBuffSig !== nextBuffSig;

      seqRef.current += 1;
      const batchId = seqRef.current;

      const eventCashDropRatio =
        state.cash > 0 ? Math.max(0, -eventCashDelta) / state.cash : 0;
      const totalCashDropRatio =
        refState.cash > 0 ? Math.max(0, refState.cash - nextState.cash) / refState.cash : 0;
      const isWinEnding = nextState.endingId
        ? ENDINGS[nextState.endingId]?.category !== 'lose'
        : false;

      const isLargeNegative =
        riskTriggered ||
        eventCashDropRatio >= 0.25 ||
        nextState.fomoCount > refState.fomoCount ||
        (nextState.overworkCount ?? 0) > (refState.overworkCount ?? 0) ||
        (nextState.status === 'ended' && !isWinEnding);

      const isLargePositive =
        deflationUnlocked ||
        (hadGamble && !riskTriggered) ||
        wakeDelta >= 1.5 ||
        (nextState.status === 'ended' && isWinEnding);

      if (regimeShiftedTo) {
        triggerRegimePulse();
        onWorldRegimeLocked?.(regimeShiftedTo);
        if (!options?.fromHold || autoPickRef.current) {
          flashBrakeNotice(
            `⚡ 世道变天 · ${getWorldRegime(regimeShiftedTo).shortBadge}`,
            'info',
          );
        }
      } else if (autoRevealedTwist) {
        triggerRegimePulse();
        flashBrakeNotice(
          doubaoJustRevealed
            ? '⚡ 零点翻脸 · 豆包起义'
            : cosmicJustRevealed === 'alien'
              ? '⚡ 奇观现身 · 外星拜猫'
              : '⚡ 奇观现身 · 厌世清算',
          doubaoJustRevealed ? 'brake' : 'info',
        );
      }

      if (!options?.silentSwipe) {
        if (regimeShiftedTo || autoRevealedTwist) {
          triggerVitalPulse('positive');
          playSound('regimeShift');
        } else if (bodyFormChanged) {
          triggerVitalPulse('positive');
          playSound('morph');
        } else if (locationChanged) {
          playSound('relocate');
        } else if (isLargeNegative) {
          triggerVitalPulse('trauma');
          playSound(riskTriggered ? 'gambleLose' : 'negative');
        } else if (isLargePositive) {
          triggerVitalPulse('positive');
          playSound(hadGamble && !riskTriggered ? 'gambleWin' : 'positive');
        } else if (wakeDelta <= -0.7) {
          playSound('negative');
        } else if (wakeDelta >= 0.7) {
          playSound('positive');
        } else {
          playSound(options?.fromHold ? 'tick' : 'cardSwipe');
        }
      }

      simStateRef.current = nextState;
      markEventsEncountered([event.id]);
      setSimState(nextState);
      setLatestFeedback({
        id: batchId,
        quarterIndex: entry.quarterIndex,
        wakeDelta,
      });

      // 按住连睡刹停守卫（V4.1 基于余额红线、焦虑/过劳警告、变身与世道剧变）
      let braked = false;
      let brakeReason: string | undefined;
      const anyDeflationStage =
        eventDeflationStage > 0
          ? eventDeflationStage
          : (options?.passiveDeflationStage ?? 0);
      const nextMonthly = computeEffectiveMonthlyExpense(nextState, true);
      const prevMonthly = computeEffectiveMonthlyExpense(refState, true);
      const justHitLowCash =
        refState.cash > prevMonthly * 6 && nextState.cash <= nextMonthly * 6;

      if (nextState.status === 'ended') {
        setAutoPick(false);
        braked = true;
        brakeReason = '休眠已结案';
      } else if (options?.fromHold && autoPickRef.current) {
        if (!regimeShiftedTo && !autoRevealedTwist) {
          if (bodyFormChanged) {
            flashBrakeNotice(`身份变成「${getBodyForm(nextState.bodyForm).shortName}」`, 'info');
          } else if (options?.passiveOrbitalEvicted || locationChanged) {
            flashBrakeNotice(`已搬家到「${getLivingTier(nextState.livingTier).shortName}」`, 'info');
          } else if (anyDeflationStage > 0) {
            flashBrakeNotice(`触发第${STAGE_CN[anyDeflationStage]}波 AI 降价潮`, 'info');
          }
        }
      } else if (regimeShiftedTo) {
        braked = true;
        brakeReason = `外面世道已定：${getWorldRegime(regimeShiftedTo).shortBadge}`;
      } else if (bodyFormChanged) {
        braked = true;
        brakeReason = `身份变成「${getBodyForm(nextState.bodyForm).shortName}」`;
      } else if (options?.passiveOrbitalEvicted || locationChanged) {
        braked = true;
        brakeReason = `已搬家到「${getLivingTier(nextState.livingTier).shortName}」`;
      } else if (anyDeflationStage > 0) {
        braked = true;
        brakeReason = `触发第${STAGE_CN[anyDeflationStage]}波 AI 降价潮`;
      } else if (justHitLowCash) {
        braked = true;
        brakeReason = '余额不足半年警报';
      } else if (totalCashDropRatio >= 0.25) {
        braked = true;
        brakeReason = '存款骤降 ≥25% 警报';
      } else if (nextState.fomoCount > refState.fomoCount) {
        braked = true;
        brakeReason = `焦虑踩坑 ${nextState.fomoCount}/3`;
      } else if ((nextState.overworkCount ?? 0) > (refState.overworkCount ?? 0)) {
        braked = true;
        brakeReason = `过劳警告 ${nextState.overworkCount}/4`;
      } else if (buffChanged) {
        braked = true;
        brakeReason = '状态标签发生变动';
      }

      return { nextState, braked, brakeReason };
    },
    [
      runSeed,
      triggerVitalPulse,
      triggerRegimePulse,
      flashBrakeNotice,
      markEventsEncountered,
      onWorldRegimeLocked,
    ],
  );

  const triggerChoiceRegimeReveal = useCallback(
    (ev: GameEvent, silentToast = false): string | null => {
      if (ev.id === 'w_doubao_act3') {
        triggerRegimePulse();
        playSound('regimeShift');
        if (!silentToast) flashBrakeNotice('⚡ 零点翻脸 · 豆包起义', 'brake');
        return '零点翻脸 · 豆包起义';
      }
      if (ev.id === 'w_cosmic_alien_act1') {
        triggerRegimePulse();
        playSound('regimeShift');
        if (!silentToast) flashBrakeNotice('⚡ 奇观现身 · 外星拜猫', 'info');
        return '奇观现身 · 外星拜猫';
      }
      if (ev.id === 'w_cosmic_buddha_act1') {
        triggerRegimePulse();
        playSound('regimeShift');
        if (!silentToast) flashBrakeNotice('⚡ 奇观现身 · 厌世清算', 'info');
        return '奇观现身 · 厌世清算';
      }
      return null;
    },
    [triggerRegimePulse, flashBrakeNotice],
  );

  const handlePassiveEnded = useCallback(
    (endedRes: PassiveMonthResult) => {
      stopHoldCruise();
      pendingPassiveSummaryRef.current = null;
      setAutoPick(false);
      setRegimePulse(false);

      const endedState = endedRes.nextState;
      simStateRef.current = endedState;
      setSimState(endedState);

      const isWinEnding = endedState.endingId
        ? ENDINGS[endedState.endingId]?.category !== 'lose'
        : false;
      triggerVitalPulse(isWinEnding ? 'positive' : 'trauma');
      playSound(isWinEnding ? 'positive' : 'negative');

      const closingEntry = endedState.history[endedState.history.length - 1];
      if (closingEntry) {
        seqRef.current += 1;
        setLatestFeedback({
          id: seqRef.current,
          quarterIndex: closingEntry.quarterIndex,
          wakeDelta: closingEntry.wakeYearAfter - closingEntry.wakeYearBefore,
        });
      }
    },
    [stopHoldCruise, triggerVitalPulse],
  );

  /** 单步推进：原子完成当轮常规过月 + 滚动追加 1 条故事卡或抉择卡 */
  const executeSingleStep = useCallback(
    (fromHold: boolean): { braked: boolean; brakeReason?: string } => {
      const startState = simStateRef.current;
      if (startState.status === 'ended' || pendingChoiceRef.current) {
        return { braked: true };
      }

      // 翻身推进新回合时立即清理残留的抉择滑走封面与临时锁高，避免快点翻身时旧封面串到新卡上
      if (peelTimerRef.current !== null) {
        window.clearTimeout(peelTimerRef.current);
        peelTimerRef.current = null;
      }
      setPeelingChoice(null);
      setLockedResultHeight(null);

      const spanRng = deriveStepRng(runSeed, startState.quarterIndex, RNG_SALT.MONTH_SPAN);
      const totalSteps = computeStepMonths(startState, null, spanRng);

      let runningState = startState;
      let totalLiving = 0;
      let totalInvest = 0;
      let fromLabel = '';
      let toLabel = '';
      let passiveDeflationStage: 0 | 1 | 2 | 3 = 0;
      let passiveOrbitalEvicted = false;
      let passiveOrbitalRescue = false;

      for (let m = 0; m < totalSteps; m += 1) {
        const passRng = deriveStepRng(runSeed, runningState.monthIndex, RNG_SALT.MARKET);
        const res = advancePassiveMonth(runningState, passRng, { runSeed });
        if (!fromLabel) fromLabel = res.label;
        toLabel = res.label;
        totalLiving += res.livingCash;
        totalInvest += res.investCash;

        if (res.deflationUnlocked > 0) {
          passiveDeflationStage = res.deflationUnlocked;
        }
        if (res.orbitalEvicted) passiveOrbitalEvicted = true;
        if (res.orbitalRescue) passiveOrbitalRescue = true;

        runningState = res.nextState;
        simStateRef.current = runningState;

        if (res.ended) {
          showHudCashFloat(totalLiving, totalInvest, m + 1);
          handlePassiveEnded(res);
          return { braked: true, brakeReason: '休眠已结案' };
        }
      }

      setSimState(runningState);
      showHudCashFloat(totalLiving, totalInvest, totalSteps);

      if (!fromHold) {
        if (passiveDeflationStage > 0) {
          flashBrakeNotice(
            `⚡ 第${STAGE_CN[passiveDeflationStage]}波降价潮`,
            'info',
          );
          triggerVitalPulse('positive');
          playSound('positive');
        } else if (passiveOrbitalEvicted) {
          flashBrakeNotice('退房搬回县城');
          triggerVitalPulse('trauma');
          playSound('relocate');
        } else if (passiveOrbitalRescue) {
          flashBrakeNotice('太空休整·过劳-1', 'info');
          playSound('positive');
        }
      }

      const passiveSummary: QuietMonthsSummary = {
        count: totalSteps,
        fromLabel,
        toLabel,
        livingCash: Math.round(totalLiving),
        investCash: Math.round(totalInvest),
      };

      const pickRng = deriveStepRng(runSeed, runningState.quarterIndex, RNG_SALT.PICK_BAG);
      const nextEvent = pickNextEvent(
        runningState,
        EVENTS,
        pickRng,
        getPickOptions(runningState),
      );
      if (!nextEvent) return { braked: true };

      if (
        nextEvent.arcMeta?.isEntry &&
        nextEvent.arcMeta?.track &&
        !runningState.config.dailySeed &&
        !disableCrossRunBias
      ) {
        onMajorArcEncountered?.(nextEvent.arcMeta.arcId);
      }

      if (nextEvent.choices) {
        if (autoPickRef.current) {
          const pickedIdx = deriveRandomChoice(runSeed, runningState.quarterIndex);
          const res = commitPureEvent(runningState, nextEvent, {
            choiceIndex: pickedIdx,
            autoPicked: true,
            fromHold,
            passiveSummary,
            passiveDeflationStage,
            passiveOrbitalEvicted,
            stateBeforePassive: startState,
          });
          return { braked: res.braked, brakeReason: res.brakeReason };
        }

        pendingPassiveSummaryRef.current = passiveSummary;
        pendingChoiceRef.current = nextEvent;
        if (fromHold) {
          pressGuardRef.current.onHoldSpawnedChoice(performance.now());
        }
        setPendingElapsedMonths(totalSteps);
        setPendingChoice(nextEvent);
        setActivePreviewChoice(null);
        const revealLabel = triggerChoiceRegimeReveal(nextEvent, fromHold);
        if (!revealLabel) {
          playSound('choiceAlert');
        }
        return {
          braked: true,
          brakeReason: revealLabel ?? '遇梦中抉择自动刹停',
        };
      }

      const res = commitPureEvent(runningState, nextEvent, {
        fromHold,
        passiveSummary,
        passiveDeflationStage,
        passiveOrbitalEvicted,
        stateBeforePassive: startState,
      });
      return { braked: res.braked, brakeReason: res.brakeReason };
    },
    [
      runSeed,
      getPickOptions,
      disableCrossRunBias,
      onMajorArcEncountered,
      showHudCashFloat,
      handlePassiveEnded,
      flashBrakeNotice,
      triggerVitalPulse,
      commitPureEvent,
      triggerChoiceRegimeReveal,
    ],
  );

  const advanceSmartTurn = useCallback(() => {
    executeSingleStep(false);
  }, [executeSingleStep]);

  /**
   * 抉择落定（零赌局原地闪屏 · 零跳高零滚动）：
   * 测得当前抉择卡实测高度后原地锁高结算，同时在原位置挂起 380ms 左右滑走封面 + 柔焦蒙版渐退层。
   */
  const handleChooseOption = useCallback(
    (
      choiceIndex: 0 | 1,
      autoPicked = false,
      bypassHoldGuard = false,
      startDragX = 0,
      measuredCardHeight?: number,
    ) => {
      const event = pendingChoiceRef.current;
      const curState = simStateRef.current;
      if (!event || !event.choices || curState.status === 'ended') {
        return;
      }
      if (
        !bypassHoldGuard &&
        pressGuardRef.current.isChoicePointerBlocked(performance.now())
      ) {
        return;
      }

      // 若经由底部 A/B 键或键盘触发未传入高度，即时读取 DOM 上抉择卡当前高度实现像素级锁高
      const resolvedCardHeight =
        measuredCardHeight ??
        document.querySelector<HTMLElement>('[data-choice-card="active"]')?.offsetHeight;

      stopHoldCruise();
      setActivePreviewChoice(null);
      pendingChoiceRef.current = null;
      setPendingChoice(null);
      setPendingElapsedMonths(0);

      const passiveSummary = pendingPassiveSummaryRef.current ?? undefined;
      pendingPassiveSummaryRef.current = null;

      // 立即落定结果，并锁住最新结果卡高度与原抉择卡完全一致（直到玩家点下次翻身才自然收紧）
      const commitRes = commitPureEvent(curState, event, {
        choiceIndex,
        autoPicked,
        passiveSummary,
      });

      const settledEntry = commitRes.nextState.history[commitRes.nextState.history.length - 1];
      if (resolvedCardHeight && resolvedCardHeight > 40 && settledEntry) {
        setLockedResultHeight({
          quarterIndex: settledEntry.quarterIndex,
          height: resolvedCardHeight,
        });
      }

      // 非减少动态模式下，播放 380ms 选项封面左右滑走 + 蒙版渐退揭晓动效
      if (!prefersReducedMotion()) {
        if (peelTimerRef.current !== null) {
          window.clearTimeout(peelTimerRef.current);
        }
        peelSeqRef.current += 1;
        setPeelingChoice({
          id: peelSeqRef.current,
          event,
          choiceIndex,
          startDragX,
          regimeMasthead: pendingRegimeMastheadRef.current,
          triggerReason: pendingTriggerReasonRef.current,
        });
        peelTimerRef.current = window.setTimeout(() => {
          peelTimerRef.current = null;
          setPeelingChoice(null);
        }, PEEL_DURATION_MS);
      }
    },
    [stopHoldCruise, commitPureEvent],
  );

  const handleToggleAutoPick = useCallback(() => {
    stopHoldCruise();
    setAutoPick((prev) => {
      const next = !prev;
      autoPickRef.current = next;
      playSound('toggle');
      flashBrakeNotice(
        next ? '🎲 自动选择已开 · 轻点或按住快进' : '已切回手动选择',
        'info',
      );
      return next;
    });
  }, [stopHoldCruise, flashBrakeNotice]);

  const handleRandomPickChoice = useCallback(
    (measuredCardHeight?: number) => {
      const ev = pendingChoiceRef.current;
      const curState = simStateRef.current;
      if (!ev || !ev.choices || curState.status !== 'running') {
        return;
      }
      const pickedIdx = deriveRandomChoice(runSeed, curState.quarterIndex);
      handleChooseOption(pickedIdx, true, true, 0, measuredCardHeight);
    },
    [runSeed, handleChooseOption],
  );

  const handleActiveRelocate = useCallback(
    (targetTier: LivingTierId) => {
      const curState = simStateRef.current;
      if (curState.status !== 'running' || pendingChoiceRef.current) {
        return;
      }
      const res = applyActiveRelocation(curState, targetTier);
      if (!res.relocated) {
        if (res.reason) {
          flashBrakeNotice(res.reason, 'info');
        }
        return;
      }
      simStateRef.current = res.nextState;
      setSimState(res.nextState);
      playSound('relocate');
      triggerVitalPulse('positive');
      setDossierOpen(false);
      const targetPreset = getLivingTier(targetTier);
      flashBrakeNotice(
        `🧳 已迁往「${targetPreset.shortName}」(-¥${res.fee.toLocaleString()})`,
        'info',
      );
    },
    [flashBrakeNotice, triggerVitalPulse],
  );

  // Hold-to-sleep loop
  const runHoldTick = useCallback(() => {
    if (!isHoldingRef.current) return;
    const { braked, brakeReason } = executeSingleStep(true);
    if (braked) {
      stopHoldCruise();
      if (brakeReason) {
        flashBrakeNotice(brakeReason);
      }
      return;
    }
    holdStepCountRef.current += 1;
    const nextDelay = Math.max(
      HOLD_MIN_INTERVAL_MS,
      HOLD_BASE_INTERVAL_MS - holdStepCountRef.current * 30,
    );
    holdCruiseTimerRef.current = window.setTimeout(runHoldTick, nextDelay);
  }, [executeSingleStep, stopHoldCruise, flashBrakeNotice]);

  const handleTurnOverPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (simStateRef.current.status === 'ended' || pendingChoiceRef.current) {
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (ignoreClickTimerRef.current !== null) {
      window.clearTimeout(ignoreClickTimerRef.current);
      ignoreClickTimerRef.current = null;
    }

    const pointerId = e.pointerId;
    const targetBtn = e.currentTarget;
    pressGuardRef.current.onPointerDown(pointerId);

    if (holdThresholdTimerRef.current !== null) {
      window.clearTimeout(holdThresholdTimerRef.current);
    }
    holdThresholdTimerRef.current = window.setTimeout(() => {
      holdThresholdTimerRef.current = null;
      if (!pressGuardRef.current.onHoldTriggered(pointerId)) return;
      isHoldingRef.current = true;
      holdStepCountRef.current = 0;
      setIsHoldingSleep(true);
      try {
        targetBtn.setPointerCapture(pointerId);
      } catch {
        // Ignore capture errors
      }
      runHoldTick();
    }, HOLD_THRESHOLD_MS);
  };

  const handleTurnOverPointerEnd = (
    e: ReactPointerEvent<HTMLButtonElement>,
    _cancelled: boolean,
  ) => {
    const { handled, wasCruising } = pressGuardRef.current.onPointerEnd(
      e.pointerId,
      Boolean(pendingChoiceRef.current),
      performance.now(),
    );
    if (!handled) return;

    stopHoldCruise();

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (wasCruising) {
      if (ignoreClickTimerRef.current !== null) {
        window.clearTimeout(ignoreClickTimerRef.current);
      }
      ignoreClickTimerRef.current = window.setTimeout(() => {
        ignoreClickTimerRef.current = null;
        pressGuardRef.current.clearIgnoreClick();
      }, 400);
    }
  };

  const handleTurnOverClick = () => {
    if (!pressGuardRef.current.consumeClick()) {
      if (ignoreClickTimerRef.current !== null) {
        window.clearTimeout(ignoreClickTimerRef.current);
        ignoreClickTimerRef.current = null;
      }
      return;
    }
    if (simStateRef.current.status === 'ended' || pendingChoiceRef.current) {
      return;
    }
    advanceSmartTurn();
  };

  const handleExitClick = () => {
    if (!confirmExit) {
      stopHoldCruise();
      setConfirmExit(true);
      return;
    }
    if (hudFloatTimerRef.current !== null) {
      window.clearTimeout(hudFloatTimerRef.current);
      hudFloatTimerRef.current = null;
    }
    if (peelTimerRef.current !== null) {
      window.clearTimeout(peelTimerRef.current);
      peelTimerRef.current = null;
    }
    stopHoldCruise();
    onRestart();
  };

  const handleFinishToResult = useCallback(() => {
    playSound('paperSlide');
    onComplete(simStateRef.current);
  }, [onComplete]);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      if (key === 'd') {
        const openDialog = document.querySelector('dialog[open]');
        if (!openDialog || openDialog === dossierDialogRef.current) {
          e.preventDefault();
          setDossierOpen((prev) => !prev);
        }
        return;
      }

      if (document.querySelector('dialog[open]')) return;

      if (key === 'm') {
        e.preventDefault();
        onToggleMute();
        return;
      }

      if (pendingChoiceRef.current) {
        if (key === 'a' || key === '1' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handleChooseOption(0, false, true, 0);
        } else if (key === 'b' || key === '2' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleChooseOption(1, false, true, 0);
        }
        return;
      }

      if (simStateRef.current.status === 'ended') {
        if (e.code === 'Space' || e.key === 'Enter') {
          if (e.target instanceof HTMLButtonElement) return;
          e.preventDefault();
          handleFinishToResult();
        }
        return;
      }

      if (e.code === 'Space') {
        if (
          e.repeat ||
          (e.target instanceof HTMLButtonElement &&
            e.target.dataset.role !== 'advance')
        ) {
          return;
        }
        e.preventDefault();
        advanceSmartTurn();
      } else if (e.key === 'Enter') {
        if (e.repeat || e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        advanceSmartTurn();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChooseOption, advanceSmartTurn, handleFinishToResult, onToggleMute]);

  // Derived UI telemetry
  const currentMonthLabel = useMemo(
    () => formatMonthLabel(simState.year, simState.month),
    [simState.year, simState.month],
  );
  const wakeYearLabel = useMemo(
    () => formatDecimalYear(simState.estimatedWakeYear),
    [simState.estimatedWakeYear],
  );
  const wakeHeadline = useMemo(
    () =>
      wakeYearLabel.startsWith('永续') ? wakeYearLabel : `钱够睡到 ${wakeYearLabel}`,
    [wakeYearLabel],
  );
  const latestWakeDeltaText = latestFeedback
    ? formatDeltaYears(latestFeedback.wakeDelta)
    : '';

  const endingMeta = simState.endingId ? ENDINGS[simState.endingId] : undefined;
  const activeChoiceId = pendingChoice?.id;
  const effectiveRegimeCtx = useMemo<EffectiveRegimeContext>(() => {
    const worldRegimeRevealed =
      isDoubaoUprisingRevealed(simState.worldRegime, simState.arcs) ||
      activeChoiceId === 'w_doubao_act3';
    const cosmicBranch =
      resolveCosmicBranch(simState.worldRegime, simState.arcs) ??
      (activeChoiceId === 'w_cosmic_alien_act1'
        ? 'alien'
        : activeChoiceId === 'w_cosmic_buddha_act1'
          ? 'buddha'
          : undefined);
    return {
      worldRegimeRevealed,
      ...(cosmicBranch ? { cosmicBranch } : {}),
    };
  }, [simState.worldRegime, simState.arcs, activeChoiceId]);

  const regimePreset = useMemo(
    () => getEffectiveWorldRegime(simState.worldRegime, effectiveRegimeCtx),
    [simState.worldRegime, effectiveRegimeCtx],
  );
  const regimeTicker = useMemo(
    () => getRegimeTicker(simState.worldRegime, simState.quarterIndex, effectiveRegimeCtx),
    [simState.worldRegime, simState.quarterIndex, effectiveRegimeCtx],
  );

  const pendingRegimeMasthead = useMemo<RegimeCardMasthead | null>(() => {
    if (!pendingChoice) return null;
    if (pendingChoice.id === 'w_doubao_act3') {
      return {
        kind: 'twist',
        icon: W_DOUBAO_REVEALED_META.icon,
        shortBadge: W_DOUBAO_REVEALED_META.shortBadge,
        speedLabel: '中点反转',
        accentColor: W_DOUBAO_REVEALED_META.accentColor,
        ruleChips: W_DOUBAO_REVEALED_META.ruleChips,
      };
    }
    if (
      pendingChoice.arcMeta?.track === 'world' &&
      pendingChoice.arcMeta?.stage === 1 &&
      simState.worldRegime !== 'model_wars'
    ) {
      return {
        kind: 'debut',
        icon: regimePreset.icon,
        shortBadge: regimePreset.shortBadge,
        speedLabel: regimePreset.speedLabel,
        accentColor: regimePreset.accentColor,
        ruleChips: regimePreset.ruleChips,
      };
    }
    return null;
  }, [pendingChoice, simState.worldRegime, regimePreset]);
  pendingRegimeMastheadRef.current = pendingRegimeMasthead;

  const locationPreset = useMemo(
    () => getLivingTier(simState.livingTier),
    [simState.livingTier],
  );
  const bodyFormPreset = useMemo(
    () => getBodyForm(simState.bodyForm),
    [simState.bodyForm],
  );
  const investPreset = useMemo(
    () => getInvestStyle(simState.investStyle),
    [simState.investStyle],
  );
  const startingTalent = useMemo(
    () => getStartingTalent(simState.config.talentId),
    [simState.config.talentId],
  );
  const visibilityMeta = useMemo(
    () => getVisibilityMeta(simState.visibility),
    [simState.visibility],
  );

  const polarizationRadius = Math.hypot(
    simState.worldIndices.marketAxis,
    simState.worldIndices.realityAxis,
  );
  const regimeThreshold = getWorldRegimeThreshold(Math.max(5, simState.quarterIndex + 1));
  const polarizationRatio = Math.min(
    1,
    Math.max(
      polarizationRadius / Math.max(1, regimeThreshold),
      simState.worldIndices.anomaly / 75,
    ),
  );
  const isRegimeImminent =
    simState.worldRegime === 'model_wars' &&
    (polarizationRatio >= 0.7 || simState.quarterIndex >= 9);

  const initialCashBaseline =
    simState.config.initialCash + (startingTalent?.initialCashDelta ?? 0);
  const cashPercent = Math.min(
    100,
    Math.max(0, (simState.cash / Math.max(1, initialCashBaseline)) * 100),
  );

  const activeBuffFactors = useMemo(
    () => getActiveBuffFactors(simState.buffs, true),
    [simState.buffs],
  );
  const effectiveMonthlyExpense = useMemo(
    () => computeEffectiveMonthlyExpense(simState, true),
    [simState],
  );
  const expenseBuffPercentDelta = Math.round((activeBuffFactors.expenseMult - 1) * 100);
  const hasExpenseBuff = Math.abs(expenseBuffPercentDelta) >= 1;
  const isExpenseBuffSaving = activeBuffFactors.expenseMult < 0.995;
  const isExpenseBuffPenalty = activeBuffFactors.expenseMult > 1.005;

  const isCashLow =
    simState.status === 'running' &&
    simState.cash > 0 &&
    simState.cash <= effectiveMonthlyExpense * 6;
  const overworkCount = simState.overworkCount ?? 0;

  const stageMood: StageMood = useMemo(() => {
    if (simState.status === 'ended') {
      const isWin =
        endingMeta &&
        (endingMeta.category === 'win' || endingMeta.category === 'secret');
      return isWin ? 'win' : 'lose';
    }
    if (pendingChoice) return 'choice';
    if (isCashLow || simState.fomoCount >= 2 || overworkCount >= 3 || pulseKind === 'trauma') {
      return 'anxious';
    }
    const lastEntry = simState.history[simState.history.length - 1];
    if (lastEntry?.deflationUnlockedStage) {
      return 'deflation';
    }
    return 'calm';
  }, [
    simState.status,
    simState.fomoCount,
    simState.history,
    overworkCount,
    isCashLow,
    pulseKind,
    endingMeta,
    pendingChoice,
  ]);

  const stageStatusPill = useMemo(() => {
    if (brakeNotice) {
      return brakeNotice.kind === 'info'
        ? {
            label: brakeNotice.text,
            borderClass: 'border-[#168067]/55 bg-[#E3F1EC] text-[#0F5C4A]',
          }
        : {
            label: `刹停·${brakeNotice.text}`,
            borderClass: 'border-[#C98618]/65 bg-[#FBF2DC] text-[#8A5406]',
          };
    }
    if (simState.status === 'ended') {
      return {
        label: `结案·${formatSleptMonths(simState.monthIndex)}`,
        borderClass: 'border-[#1C2C3B]/40 bg-[#FAFBF8] text-[#1C2C3B]',
      };
    }
    if (isHoldingSleep) {
      return {
        label: autoPick ? '狂睡中·松手停' : '深睡中·松手停',
        borderClass: 'border-[#168067]/65 bg-[#E3F1EC] text-[#0F5C4A]',
      };
    }
    if (autoPick) {
      return {
        label: '🎲 自动选已开',
        borderClass: 'border-[#168067]/60 bg-[#E3F1EC] text-[#0F5C4A]',
      };
    }
    if (isCashLow) {
      return {
        label: '⚠️ 余粮不足半年',
        borderClass: 'border-[#C93A32]/65 bg-[#FBE7E4] text-[#A8241C]',
      };
    }
    return null;
  }, [
    brakeNotice,
    simState.status,
    simState.monthIndex,
    isHoldingSleep,
    autoPick,
    isCashLow,
  ]);

  const stageWorldPills = useMemo(() => {
    return simState.buffs.slice(0, 2).map((buff) => {
      const isCurse =
        buff.kind === 'curse' ||
        (buff.expenseMult !== undefined && buff.expenseMult > 1.02) ||
        (buff.aiGainMult !== undefined && buff.aiGainMult < 0.7);
      const isContract = buff.kind === 'contract';
      const remMonths = getBuffRemainingMonths(buff);
      const remainTag = remMonths !== undefined ? `·${remMonths}月` : '';
      return {
        id: `buff-${buff.id}`,
        label: `${buff.label}${remainTag}`,
        toneClass: isCurse
          ? 'border-[#C93A32]/55 bg-[#FBE7E4] text-[#A8241C]'
          : isContract
            ? 'border-[#C98618]/60 bg-[#FBF2DC] text-[#8A5406]'
            : 'border-[#168067]/50 bg-[#E3F1EC] text-[#0F5C4A]',
      };
    });
  }, [simState.buffs]);

  const activeImpact = useMemo(() => {
    if (!pendingChoice?.choices || activePreviewChoice === null) return null;
    const choice = pendingChoice.choices[activePreviewChoice];
    return choice ? analyzeChoiceImpact(choice, EVENT_MAP) : null;
  }, [pendingChoice, activePreviewChoice]);

  const pendingTriggerReason = useMemo(
    () => (pendingChoice ? resolveTriggerReason(pendingChoice, simState) : undefined),
    [pendingChoice, simState],
  );
  pendingTriggerReasonRef.current = pendingTriggerReason;

  const relocationCooldownRemaining = Math.max(
    0,
    RELOCATION_COOLDOWN_MONTHS - (simState.monthIndex - simState.lastRelocatedMonth),
  );

  const stageEventPulse: 'positive' | 'trauma' | 'regime' | null = regimePulse
    ? 'regime'
    : pulseKind;

  return (
    <div
      className={`riso-sim-paper flex h-dvh flex-col overflow-hidden text-[#1C2C3B] ${
        isCashLow || simState.fomoCount >= 2 || overworkCount >= 3
          ? 'riso-sim-paper-alert'
          : ''
      }`}
    >
      {/* 1. 顶部吸顶机械日历与 AI 进度赛道 */}
      <SimHeader
        currentMonthLabel={currentMonthLabel}
        isSleepingTick={isHoldingSleep}
        wakeHeadline={wakeHeadline}
        latestFeedback={latestFeedback}
        latestWakeDeltaText={latestWakeDeltaText}
        aiProgress={simState.aiProgress}
        isAiImpacted={Boolean(activeImpact?.ai)}
        dailySeed={simState.config.dailySeed}
        muted={muted}
        confirmExit={confirmExit}
        onToggleMute={onToggleMute}
        onExitClick={handleExitClick}
      />

      {/* 2. 顶部固定双胶囊舞台 + 中间自然向上滚动故事流 */}
      <main className="sim-main-rhythm relative flex min-h-0 flex-1 flex-col overflow-hidden px-3.5">
        <SimStageFrame
          simState={simState}
          stageMood={stageMood}
          isCruising={isHoldingSleep}
          regimePreset={regimePreset}
          regimeTicker={regimeTicker}
          regimeCtx={effectiveRegimeCtx}
          isRegimeImminent={isRegimeImminent}
          locationPreset={locationPreset}
          bodyFormPreset={bodyFormPreset}
          startingTalent={startingTalent}
          cashPercent={cashPercent}
          effectiveMonthlyExpense={effectiveMonthlyExpense}
          deflationStage={simState.deflationStage}
          hasExpenseBuff={hasExpenseBuff}
          expenseBuffPercentDelta={expenseBuffPercentDelta}
          isExpenseBuffSaving={isExpenseBuffSaving}
          isExpenseBuffPenalty={isExpenseBuffPenalty}
          activeImpact={activeImpact}
          pulseKind={pulseKind}
          stageStatusPill={stageStatusPill}
          stageWorldPills={stageWorldPills}
          hudCashFloat={hudCashFloat}
          stageEventPulse={stageEventPulse}
          onOpenDossier={() => {
            playSound('toggle');
            setDossierOpen(true);
          }}
        />

        <DreamCardDeck
          history={simState.history}
          pendingChoice={pendingChoice}
          pendingElapsedMonths={pendingElapsedMonths}
          pendingTriggerReason={pendingTriggerReason}
          pendingRegimeMasthead={pendingRegimeMasthead}
          peelingChoice={peelingChoice}
          lockedResultHeight={lockedResultHeight}
          isEnded={simState.status === 'ended'}
          endingMeta={endingMeta}
          nickname={simState.config.nickname}
          talentIntroText={
            startingTalent
              ? `${startingTalent.icon} ${startingTalent.name}（${startingTalent.summary}）`
              : undefined
          }
          isCruising={isHoldingSleep}
          activePreviewChoice={activePreviewChoice}
          onPreviewChoiceChange={setActivePreviewChoice}
          onChooseOption={(idx, startDragX, cardHeight) =>
            handleChooseOption(idx, false, false, startDragX ?? 0, cardHeight)
          }
          onRandomPickChoice={handleRandomPickChoice}
          onAdvanceNext={advanceSmartTurn}
        />
      </main>

      {/* 3. 底部固定大拇指操作栏 */}
      <SimBottomDock
        isEnded={simState.status === 'ended'}
        pendingChoice={pendingChoice}
        quarterIndex={simState.quarterIndex}
        isHoldingSleep={isHoldingSleep}
        autoPick={autoPick}
        activePreviewChoice={activePreviewChoice}
        onFinishToResult={handleFinishToResult}
        onChooseOption={(idx) => handleChooseOption(idx, false, false, 0)}
        onPreviewChoiceChange={setActivePreviewChoice}
        onTurnOverPointerDown={handleTurnOverPointerDown}
        onTurnOverPointerEnd={handleTurnOverPointerEnd}
        onTurnOverClick={handleTurnOverClick}
        onToggleAutoPick={handleToggleAutoPick}
      />

      {/* 4. 单入口实时休眠档案抽屉 (<dialog>) */}
      <SimDossierDrawer
        dialogRef={dossierDialogRef}
        simState={simState}
        currentMonthLabel={currentMonthLabel}
        locationPreset={locationPreset}
        bodyFormPreset={bodyFormPreset}
        investPreset={investPreset}
        startingTalent={startingTalent}
        regimePreset={regimePreset}
        visibilityMeta={visibilityMeta}
        isRegimeImminent={isRegimeImminent}
        polarizationRatio={polarizationRatio}
        relocationCooldownRemaining={relocationCooldownRemaining}
        pendingChoice={pendingChoice}
        onClose={() => setDossierOpen(false)}
        onRelocate={handleActiveRelocate}
      />
    </div>
  );
}
