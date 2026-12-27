import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Dices,
  Lock,
  Minus,
  Play,
  Plus,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { InvestStyleId, LivingTierId, SimConfig, TalentId } from '../types/game';
import {
  BASE_ANNUAL_INFLATION,
  INVEST_STYLES,
  STARTING_LIVING_TIERS,
  START_DECIMAL_YEAR,
  UNLOCKABLE_LIVING_TIERS,
  formatDecimalYear,
  formatMonthLabel,
  getInvestStyle,
  getLivingTier,
} from '../engine/presets';
import { calculateStaticSleep } from '../engine/simulator';
import type { ActiveRunSnapshot } from '../engine/storage';
import {
  generateRandomPersonaDeck,
  type GeneratedSetupPersona,
} from '../data/endings';
import { STARTING_TALENTS, getStartingTalent } from '../data/talents';
import { stageInputFromConfig, type StageInput } from '../stage/types';
import { playSound } from '../utils/soundEngine';
import { DoodleStage } from './DoodleStage';

export interface SetupScreenProps {
  config: SimConfig;
  /** 由外层传入的随机开局人设卡池（缺省时内部自动摇一组） */
  personaDeck?: GeneratedSetupPersona[];
  /** 点击「换一批」刷新整套随机人设回调 */
  onRerollPersonaDeck?: () => void;
  onChange: (next: SimConfig) => void;
  onStart: (config: SimConfig) => void;
  onOpenGallery: () => void;
  unlockedCount: number;
  totalEndings: number;
  /** 本地永久图鉴已探索过的栖息地列表（用于秘境锁章展示已探索勾章） */
  discoveredLocations?: LivingTierId[];
  muted: boolean;
  onToggleMute: () => void;
  savedRun: ActiveRunSnapshot | null;
  onResumeSavedRun: () => void;
  onDiscardSavedRun: () => void;
}

const CASH_PRESETS_WAN = [10, 30, 50, 100, 300] as const;

const INVEST_SHORT_LABEL: Record<InvestStyleId, string> = {
  deposit: '大额存单',
  dividend: '红利基金',
  ai_faith: '科技热股',
  yolo_a: '短线搏命',
};

const INVEST_RISK_BADGE: Record<InvestStyleId, { text: string; colorClass: string }> = {
  deposit: { text: '心态稳', colorClass: 'text-[#168067]' },
  dividend: { text: '跌了少亏', colorClass: 'text-[#142334]' },
  ai_faith: { text: '随AI起落', colorClass: 'text-[#B37610]' },
  yolo_a: { text: '赌运+8%', colorClass: 'text-[#CC342D]' },
};

function formatStampDuration(months: number): string {
  if (months >= 360) return '理论可睡 30+年';
  return `理论可睡 ${(months / 12).toFixed(1)}年`;
}

function formatStampWake(decimalYear: number, months: number): string {
  if (!Number.isFinite(decimalYear) || months >= 360 || decimalYear >= START_DECIMAL_YEAR + 30) {
    return '永续冬眠 30年+';
  }
  const safeYear = Math.max(START_DECIMAL_YEAR, decimalYear);
  const year = Math.floor(safeYear);
  const month = Math.min(12, Math.max(1, Math.floor((safeYear - year) * 12) + 1));
  return `预计 ${year}年${month}月醒`;
}

function formatSavedRunCash(cash: number): string {
  const safe = Math.max(0, Math.round(cash));
  if (safe >= 10_000) {
    const wan = safe / 10_000;
    return `${wan >= 100 ? wan.toFixed(1) : wan.toFixed(1).replace(/\.0$/, '')}万`;
  }
  return `¥${safe.toLocaleString()}`;
}

function isPointOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

export function SetupScreen({
  config,
  personaDeck: externalDeck,
  onRerollPersonaDeck,
  onChange,
  onStart,
  onOpenGallery,
  unlockedCount,
  totalEndings,
  discoveredLocations = [],
  muted,
  onToggleMute,
  savedRun,
  onResumeSavedRun,
  onDiscardSavedRun,
}: SetupScreenProps) {
  const cashSliderId = useId();
  const expenseInputId = useId();
  const nicknameId = useId();
  const drawerTitleId = useId();
  const drawerDialogRef = useRef<HTMLDialogElement>(null);

  const [fallbackDeck, setFallbackDeck] = useState<GeneratedSetupPersona[]>(() =>
    generateRandomPersonaDeck(),
  );
  const personaDeck = externalDeck && externalDeck.length > 0 ? externalDeck : fallbackDeck;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expenseDraft, setExpenseDraft] = useState(() => String(config.monthlyExpense));
  const [lastPersonaIndex, setLastPersonaIndex] = useState(0);

  // Horizontal swipe state for the randomized persona archive card (含轻甩速度判定 + 微信左边缘保护)
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    vx: number;
    locked: 'x' | 'y' | null;
  } | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingCard, setIsDraggingCard] = useState(false);

  useEffect(() => {
    setExpenseDraft(String(config.monthlyExpense));
  }, [config.monthlyExpense]);

  // Sync native <dialog> with drawerOpen state
  useEffect(() => {
    const dialog = drawerDialogRef.current;
    if (!dialog) return;

    if (drawerOpen && !dialog.open) {
      dialog.showModal();
    } else if (!drawerOpen && dialog.open) {
      dialog.close();
    }
  }, [drawerOpen]);

  // Safari light-dismiss fallback for <dialog closedby="any">
  useEffect(() => {
    const dialog = drawerDialogRef.current;
    if (!dialog || typeof HTMLDialogElement === 'undefined') return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isPointOutsideDialog(event, dialog);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isPointOutsideDialog(event, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const matchedPersonaIndex = useMemo(() => {
    return personaDeck.findIndex((persona) => {
      const tier = getLivingTier(persona.livingTier);
      return (
        persona.initialCash === config.initialCash &&
        persona.livingTier === config.livingTier &&
        persona.investStyle === config.investStyle &&
        tier.defaultMonthlyExpense === config.monthlyExpense &&
        persona.nickname === config.nickname
      );
    });
  }, [config, personaDeck]);

  useEffect(() => {
    if (matchedPersonaIndex >= 0) {
      setLastPersonaIndex(matchedPersonaIndex);
    }
  }, [matchedPersonaIndex]);

  // 桌面端快捷键盘：抽屉关闭时直接 ← / → 切换随机档案，Enter 盖章开睡
  useEffect(() => {
    if (drawerOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (document.querySelector('dialog[open]')) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const base = matchedPersonaIndex >= 0 ? matchedPersonaIndex : lastPersonaIndex;
        const idx = ((base - 1) % personaDeck.length + personaDeck.length) % personaDeck.length;
        const picked = personaDeck[idx];
        if (!picked) return;
        const tier = getLivingTier(picked.livingTier);
        setLastPersonaIndex(idx);
        onChange({
          initialCash: picked.initialCash,
          livingTier: picked.livingTier,
          monthlyExpense: tier.defaultMonthlyExpense,
          investStyle: picked.investStyle,
          nickname: picked.nickname,
          personaTag: picked.personaTag,
          talentId: picked.defaultTalentId,
        });
        playSound('toggle');
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        const base = matchedPersonaIndex >= 0 ? matchedPersonaIndex : lastPersonaIndex;
        const idx = (base + 1) % personaDeck.length;
        const picked = personaDeck[idx];
        if (!picked) return;
        const tier = getLivingTier(picked.livingTier);
        setLastPersonaIndex(idx);
        onChange({
          initialCash: picked.initialCash,
          livingTier: picked.livingTier,
          monthlyExpense: tier.defaultMonthlyExpense,
          investStyle: picked.investStyle,
          nickname: picked.nickname,
          personaTag: picked.personaTag,
          talentId: picked.defaultTalentId,
        });
        playSound('toggle');
      } else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        onStart(config);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, matchedPersonaIndex, lastPersonaIndex, personaDeck, onChange, onStart, config]);

  const isCustomConfig = matchedPersonaIndex === -1;
  const activePersona = matchedPersonaIndex >= 0 ? personaDeck[matchedPersonaIndex] : null;
  const archiveCode = activePersona ? activePersona.archiveCode : '2026-自定';
  const selectedTalent = useMemo(
    () => getStartingTalent(config.talentId),
    [config.talentId],
  );
  // 首页人设卡展示的 3 枚候选睡前天赋（若玩家在抽屉选了其他天赋，自动置顶保留）
  const cardTalentChoices = useMemo<TalentId[]>(() => {
    const base =
      activePersona?.talentChoices ??
      personaDeck[lastPersonaIndex]?.talentChoices ??
      (['coupon_hoarder', 'lucky_cat', 'iron_nerves'] as TalentId[]);
    if (config.talentId && !base.includes(config.talentId)) {
      return [config.talentId, base[0], base[1]];
    }
    return base;
  }, [activePersona, personaDeck, lastPersonaIndex, config.talentId]);

  const cashWan = Math.max(5, Math.min(500, Math.round(config.initialCash / 10_000)));
  const selectedTier = useMemo(() => getLivingTier(config.livingTier), [config.livingTier]);
  const selectedInvest = useMemo(() => getInvestStyle(config.investStyle), [config.investStyle]);
  const effectiveInflationPct = useMemo(
    () =>
      (
        BASE_ANNUAL_INFLATION *
        selectedTier.inflationSensitivity *
        (selectedTalent?.inflationMult ?? 1.0) *
        100
      ).toFixed(1),
    [selectedTier.inflationSensitivity, selectedTalent],
  );
  const effectiveAnnualRatePct = useMemo(
    () =>
      (
        (selectedInvest.baseAnnualRate + (selectedTalent?.annualRateDelta ?? 0)) *
        100
      ).toFixed(1),
    [selectedInvest.baseAnnualRate, selectedTalent],
  );

  const staticResult = useMemo(() => calculateStaticSleep(config), [config]);
  const stampDurationText = useMemo(
    () => formatStampDuration(staticResult.months),
    [staticResult.months],
  );
  const stampWakeText = useMemo(
    () => formatStampWake(staticResult.wakeYear, staticResult.months),
    [staticResult.wakeYear, staticResult.months],
  );
  const wakeYearLabel = useMemo(
    () => formatDecimalYear(staticResult.wakeYear),
    [staticResult.wakeYear],
  );

  const hasCustomExpense = config.monthlyExpense !== selectedTier.defaultMonthlyExpense;
  const displayTitle = config.nickname.trim() || activePersona?.nickname || '自定义试睡档案';
  const displayTag = config.personaTag || activePersona?.personaTag || '自定义家底';
  const stageInput = useMemo<StageInput & { nickname?: string }>(
    () => ({
      ...stageInputFromConfig(config),
      nickname: config.nickname,
    }),
    [config],
  );

  const applyPersonaByIndex = (index: number, deck: GeneratedSetupPersona[] = personaDeck) => {
    if (deck.length === 0) return;
    const normalized = ((index % deck.length) + deck.length) % deck.length;
    const picked = deck[normalized];
    const tier = getLivingTier(picked.livingTier);
    setLastPersonaIndex(normalized);
    onChange({
      initialCash: picked.initialCash,
      livingTier: picked.livingTier,
      monthlyExpense: tier.defaultMonthlyExpense,
      investStyle: picked.investStyle,
      nickname: picked.nickname,
      personaTag: picked.personaTag,
      talentId: picked.defaultTalentId,
    });
    playSound('toggle');
  };

  const handleSelectTalent = (talentId: TalentId) => {
    onChange({
      ...config,
      talentId,
    });
    playSound('toggle');
  };

  const handleStepPersona = (delta: -1 | 1) => {
    const base = matchedPersonaIndex >= 0 ? matchedPersonaIndex : lastPersonaIndex;
    applyPersonaByIndex(base + delta);
  };

  const handleRerollDeck = () => {
    if (onRerollPersonaDeck) {
      onRerollPersonaDeck();
      setLastPersonaIndex(0);
      playSound('toggle');
      return;
    }
    const fresh = generateRandomPersonaDeck();
    setFallbackDeck(fresh);
    applyPersonaByIndex(0, fresh);
  };

  const handleRandomPersona = () => {
    handleRerollDeck();
  };

  const handleCashWanChange = (wan: number) => {
    const clamped = Math.max(5, Math.min(500, Math.round(wan)));
    onChange({
      ...config,
      initialCash: clamped * 10_000,
      personaTag: undefined,
    });
  };

  const handleSelectLivingTier = (tierId: LivingTierId) => {
    const tier = getLivingTier(tierId);
    onChange({
      ...config,
      livingTier: tier.id,
      monthlyExpense: tier.defaultMonthlyExpense,
      personaTag: undefined,
    });
  };

  const handleExpenseAdjust = (delta: number) => {
    const nextExpense = Math.max(600, Math.min(50_000, Math.round(config.monthlyExpense + delta)));
    onChange({
      ...config,
      monthlyExpense: nextExpense,
      personaTag: undefined,
    });
  };

  const handleSelectInvestStyle = (styleId: InvestStyleId) => {
    onChange({
      ...config,
      investStyle: styleId,
      personaTag: undefined,
    });
  };

  const handleCardPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // Preserve WeChat / iOS left-edge back swipe gesture
    if (event.clientX < 28) return;

    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastTime: performance.now(),
      vx: 0,
      locked: null,
    };
  };

  const handleCardPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.locked) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        drag.locked = 'y';
        return;
      }
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        drag.locked = 'x';
        setIsDraggingCard(true);
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore if synthetic event cannot capture
        }
      } else {
        return;
      }
    }

    if (drag.locked === 'x') {
      const now = performance.now();
      const dt = now - drag.lastTime;
      if (dt >= 4) {
        drag.vx = drag.vx * 0.35 + ((event.clientX - drag.lastX) / dt) * 0.65;
        drag.lastX = event.clientX;
        drag.lastTime = now;
      }
      const clamped = Math.max(-72, Math.min(72, dx * 0.65));
      setDragOffsetX(clamped);
    }
  };

  const finishCardDrag = (event: React.PointerEvent<HTMLElement>, cancelled = false) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const dx = event.clientX - drag.startX;
    const wasHorizontal = drag.locked === 'x';
    const isStale = performance.now() - drag.lastTime > 90;
    const vx = isStale ? 0 : drag.vx;

    dragStateRef.current = null;
    setIsDraggingCard(false);
    setDragOffsetX(0);

    if (!cancelled && wasHorizontal) {
      const stepNext = dx <= -44 || (dx <= -20 && vx <= -0.4);
      const stepPrev = dx >= 44 || (dx >= 20 && vx >= 0.4);
      if (stepNext) {
        handleStepPersona(1);
      } else if (stepPrev) {
        handleStepPersona(-1);
      }
    }
  };

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      handleStepPersona(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      handleStepPersona(1);
    }
  };

  const handleCloseDrawer = () => {
    const dialog = drawerDialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      setDrawerOpen(false);
    }
  };

  const handleDrawerDialogClose = () => {
    const dialog = drawerDialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (drawerOpen) {
      setDrawerOpen(false);
    }
  };

  const cardTiltDeg = Math.max(-3.5, Math.min(3.5, dragOffsetX * 0.045));

  return (
    <div className="riso-paper flex flex-1 flex-col text-[#142334]">
      {/* Slim Clinic Registration Header (pt-safe + 44px+ touch targets, 360px 零截断) */}
      <header className="pt-safe flex items-center justify-between gap-1.5 border-b-[1.5px] border-[#142334]/20 px-3 pt-[max(6px,env(safe-area-inset-top))] pb-1.5 sm:gap-2 sm:px-3.5">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span
            aria-hidden="true"
            className="riso-serif flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-[#142334] text-xs font-extrabold text-[#EAF0E8]"
          >
            眠
          </span>
          <h1 className="riso-serif truncate text-[14px] font-extrabold tracking-normal text-[#142334] min-[380px]:text-[15px] min-[380px]:tracking-wide">
            国家休眠局 · 登记
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? '开启监护仪音效' : '静音监护仪音效'}
            title={muted ? '开启音效' : '静音'}
            className="pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border-[1.5px] border-[#142334]/30 bg-[#F4F7F2] text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#142334]/45" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#168067]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenGallery}
            className="pressable tnum inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#142334]/30 bg-[#F4F7F2] px-2.5 font-mono text-xs font-bold text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            <Trophy className="h-3.5 w-3.5 text-[#CE8D1C]" aria-hidden="true" />
            <span>
              藏品馆 {unlockedCount}/{totalEndings}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Area — 居中凝聚，彻底消除 390×660 与桌面端中下部空洞断层 */}
      <main className="flex flex-1 flex-col justify-center gap-3.5 px-3.5 py-3 pb-safe">
        <div className="space-y-2.5">
          {/* Optional Compact Auto-Save Resume Banner */}
          {savedRun ? (
            <section
              aria-label="未完成休眠存档"
              className="theme-control-btn flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#168067] bg-[#F4F7F2] pl-2.5 pr-1 py-1 shadow-[2px_2px_0_rgba(22,128,103,0.2)]"
            >
              <button
                type="button"
                onClick={onResumeSavedRun}
                className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#168067] text-[#EAF0E8]">
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold">
                    继续上次休眠 ·{' '}
                    {formatMonthLabel(savedRun.simState.year, savedRun.simState.month)}
                  </span>
                  <span className="tnum block truncate font-mono text-[11px] opacity-75">
                    {savedRun.simState.config.nickname} · 存 {formatSavedRunCash(savedRun.simState.cash)} · AI{' '}
                    {savedRun.simState.aiProgress}%
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={onDiscardSavedRun}
                aria-label="放弃未完成休眠存档"
                className="pressable inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg opacity-65 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CC342D]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </section>
          ) : null}

          {/* Center Hero Swipeable 8-Persona Archive Card */}
          <section
            role="region"
            aria-roledescription="人设档案卡片"
            aria-label="受试人设档案，可左右滑动或点击左右箭头切换"
            tabIndex={0}
            onKeyDown={handleCardKeyDown}
            onPointerDown={handleCardPointerDown}
            onPointerMove={handleCardPointerMove}
            onPointerUp={(e) => finishCardDrag(e, false)}
            onPointerCancel={(e) => finishCardDrag(e, true)}
            style={{
              touchAction: 'pan-y',
              WebkitTouchCallout: 'none',
              transform:
                dragOffsetX !== 0
                  ? `translateX(${dragOffsetX}px) rotate(${cardTiltDeg}deg)`
                  : undefined,
              transition: isDraggingCard
                ? 'none'
                : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="riso-ink-border no-callout overflow-hidden rounded-2xl bg-[#F4F7F2] shadow-[3px_3px_0_rgba(20,35,52,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            {/* 方案 F · 67% 45° 等轴测绘本窗 + 33% 国家休眠局纸质核准栏（与局内共享同源画幅，印章零遮挡画面） */}
            <div className="p-2 pb-0">
              <div className="stage-frame-ratio grid w-full grid-cols-[67%_33%] overflow-hidden rounded-[8px] border-[1.5px] border-[#1C2C3B] bg-[#EEF1E8]">
                {/* 左 67%：纯净无遮挡 45° 等轴测绘本舱 */}
                <div className="relative h-full w-full overflow-hidden border-r-[1.5px] border-[#1C2C3B] bg-[#EBF1E8]">
                  <DoodleStage input={stageInput} className="h-full w-full" />
                </div>

                {/* 右 33%：国家休眠局 · 纸质核准栏 */}
                <div className="riso-panel-lined flex h-full min-w-0 flex-col justify-between gap-1 p-1.5 sm:p-2">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[8.5px] leading-tight font-extrabold tracking-tight text-[#1C2C3B]/65">
                      国家休眠局·核准
                    </div>
                    <div className="mt-0.5 truncate text-[10px] leading-tight font-extrabold text-[#168067]">
                      {selectedTier.shortName}·{INVEST_SHORT_LABEL[config.investStyle].slice(0, 2)}
                    </div>
                  </div>

                  {/* 独立专属印章位，绝不压在房间家具上（360px 下紧凑防单字折行） */}
                  <div
                    className="riso-stamp mx-auto w-full rounded px-0.5 py-1 text-center min-[380px]:px-1"
                    style={{
                      backgroundColor: 'rgba(250, 251, 248, 0.92)',
                      transform: 'rotate(-4deg)',
                    }}
                    aria-label={`${stampDurationText}，${wakeYearLabel}`}
                  >
                    <div className="tnum whitespace-nowrap font-mono text-[9px] leading-tight font-extrabold tracking-tight min-[380px]:text-[10.5px]">
                      {stampDurationText}
                    </div>
                    <div className="riso-serif mt-0.5 whitespace-nowrap text-[9px] leading-tight font-extrabold tracking-tight min-[380px]:text-[10.5px]">
                      {stampWakeText}
                    </div>
                  </div>

                  {/* 续航刻度条 */}
                  <div className="space-y-0.5">
                    <div className="tnum flex items-center justify-between gap-1 font-mono text-[8.5px] font-bold text-[#1C2C3B]/72">
                      <span>静态续航</span>
                      <span>
                        {Number.isFinite(staticResult.months)
                          ? `${Math.max(1, Math.round(staticResult.months))}月`
                          : '永续'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full border border-[#1C2C3B]/20 bg-[#D7E2D4]">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${
                            Number.isFinite(staticResult.months)
                              ? Math.min(100, Math.max(8, Math.round((staticResult.months / 120) * 100)))
                              : 100
                          }%`,
                          backgroundColor:
                            !Number.isFinite(staticResult.months) || staticResult.months >= 48
                              ? '#168067'
                              : staticResult.months >= 24
                                ? '#C98618'
                                : '#C93A32',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Persona Archive Details */}
            <div className="space-y-2 px-3 pt-2.5 pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="tnum font-mono text-xs font-bold text-[#168067]">
                  档案 {archiveCode}
                </span>
                <span className="theme-sub-pill max-w-[58%] truncate rounded bg-[#DDE6DC] px-2 py-0.5 text-[11px] font-semibold text-[#142334]">
                  {displayTag}
                </span>
              </div>

              <h2 className="riso-serif truncate text-[18px] font-extrabold leading-snug text-[#142334]">
                {displayTitle}
              </h2>

              <div className="tnum flex flex-wrap items-center gap-1.5 font-mono text-[11.5px] font-medium text-[#142334]">
                <span className="theme-sub-pill whitespace-nowrap rounded border border-[#142334]/25 bg-[#EAF0E8] px-2 py-0.5">
                  存款 {cashWan}万
                </span>
                <span className="theme-sub-pill whitespace-nowrap rounded border border-[#142334]/25 bg-[#EAF0E8] px-2 py-0.5">
                  {selectedTier.shortName}
                </span>
                <span className="theme-sub-pill whitespace-nowrap rounded border border-[#142334]/25 bg-[#EAF0E8] px-2 py-0.5">
                  {INVEST_SHORT_LABEL[config.investStyle]}
                </span>
                {hasCustomExpense ? (
                  <span className="theme-sub-pill whitespace-nowrap rounded border border-[#168067]/40 bg-[#168067]/10 px-2 py-0.5 text-[#168067]">
                    月耗 ¥{config.monthlyExpense.toLocaleString()}
                  </span>
                ) : null}
              </div>

              {/* V4.1 睡前天赋 3 选 1（零垂直增高：替换原静态说明行，点选实时重算静态续航） */}
              <fieldset
                className="border-t border-dashed border-current/20 pt-2"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <legend className="sr-only">选择开局睡前天赋（3选1）</legend>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[#142334]/75">睡前天赋 · 3选1</span>
                  <span className="min-w-0 truncate font-semibold text-[#168067]">
                    {selectedTalent ? selectedTalent.summary : '点选激活开局特质'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {cardTalentChoices.map((tid) => {
                    const talent = getStartingTalent(tid);
                    if (!talent) return null;
                    const active = config.talentId === tid;
                    return (
                      <label
                        key={tid}
                        className={`pressable flex min-h-[36px] cursor-pointer items-center justify-center gap-0.5 rounded-lg border-[1.5px] px-1 py-1 text-[10px] font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-[#168067] min-[380px]:gap-1 min-[380px]:px-1.5 min-[380px]:text-[11px] ${
                          active
                            ? 'border-[#168067] bg-[#168067]/14 text-[#0F5C4A] shadow-[1.5px_1.5px_0_rgba(22,128,103,0.22)]'
                            : 'border-[#142334]/22 bg-[#EAF0E8]/75 text-[#142334]/82 hover:border-[#142334]/55'
                        }`}
                      >
                        <input
                          type="radio"
                          name="setup-card-talent"
                          value={tid}
                          checked={active}
                          onChange={() => handleSelectTalent(tid)}
                          className="sr-only"
                        />
                        <span aria-hidden="true" className="shrink-0 text-[12px]">
                          {talent.icon}
                        </span>
                        <span className="truncate">{talent.name}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          </section>

          {/* Persona Carousel Navigation + Customize Drawer Trigger（360px 窄屏严控总宽 ≤ 332px 零横向溢出） */}
          <div className="flex items-center justify-between gap-1.5 min-[380px]:gap-2">
            <div className="flex min-w-0 items-center gap-0.5 min-[380px]:gap-1">
              <button
                type="button"
                onClick={() => handleStepPersona(-1)}
                aria-label="上一套受试人设"
                className="theme-control-btn pressable inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#142334]/35 bg-[#F4F7F2] text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
              >
                <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
              </button>

              <div
                className="flex items-center gap-0.5 px-0.5 min-[380px]:gap-1 min-[380px]:px-1"
                aria-hidden="true"
                title={
                  isCustomConfig
                    ? '自定义档案'
                    : `第 ${matchedPersonaIndex + 1} / ${personaDeck.length} 套随机人设`
                }
              >
                {personaDeck.map((persona, idx) => {
                  const active = idx === matchedPersonaIndex;
                  return (
                    <span
                      key={persona.archiveCode}
                      className={`h-1.5 rounded-full transition-all ${
                        active
                          ? 'w-2.5 bg-current min-[380px]:w-3.5'
                          : 'w-1 bg-current opacity-25 min-[380px]:w-1.5'
                      }`}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => handleStepPersona(1)}
                aria-label="下一套受试人设"
                className="theme-control-btn pressable inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#142334]/35 bg-[#F4F7F2] text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
              >
                <ChevronRight className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1 min-[380px]:gap-1.5">
              <button
                type="button"
                onClick={handleRerollDeck}
                aria-label="重新随机摇一批开局人设"
                className="theme-control-btn pressable inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-[#142334]/35 bg-[#F4F7F2] px-2 text-xs font-bold text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067] min-[380px]:px-2.5"
              >
                <Dices className="h-3.5 w-3.5 text-[#168067]" aria-hidden="true" />
                <span>换一批</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(true);
                  playSound('toggle');
                }}
                className={`theme-control-btn pressable inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border-[1.5px] px-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067] min-[380px]:gap-1.5 min-[380px]:px-2.5 ${
                  isCustomConfig
                    ? 'border-[#168067] bg-[#168067]/10 text-[#168067]'
                    : 'border-[#142334]/40 bg-[#F4F7F2] text-[#142334] hover:border-[#142334]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>自定义家底</span>
              </button>
            </div>
          </div>
          <span className="sr-only" role="status" aria-live="polite">
            当前档案：{displayTitle}，存款 {cashWan} 万，{selectedTier.name}，{stampDurationText}
          </span>
        </div>

        {/* Clean Bottom Action Area: 1-Tap Stamp CTA */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => onStart(config)}
            className="theme-cta-primary pressable riso-serif flex min-h-[50px] w-full items-center justify-center rounded-xl border-[1.5px] border-[#142334] bg-[#168067] px-4 py-3 text-[15px] font-extrabold tracking-wider text-[#EAF0E8] shadow-[2px_3px_0_#142334] hover:bg-[#13725C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#142334]"
          >
            盖章批准开睡 · 熬到 AI 养我那天
          </button>

          <p className="desktop-kbd-hint items-center justify-center gap-2 font-mono text-[11px] text-[#142334]/50">
            <span>← / → 切换档案</span>
            <span aria-hidden="true">·</span>
            <span>Enter 盖章开睡</span>
          </p>
        </div>
      </main>

      {/* Slide-Up Archival Custom Configuration Sheet (<dialog>) */}
      <dialog
        ref={drawerDialogRef}
        aria-labelledby={drawerTitleId}
        onClose={handleDrawerDialogClose}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="sleep-dialog riso-paper"
      >
        {/* Sheet Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b-[1.5px] border-[#142334]/20 bg-[#DDE6DC] px-4 py-2.5">
          <div className="min-w-0">
            <h2 id={drawerTitleId} className="riso-serif text-[15px] font-extrabold text-[#142334]">
              自定义家底 · 休眠参数表
            </h2>
            <p className="tnum font-mono text-[11px] font-semibold text-[#168067]">
              {stampDurationText} · {stampWakeText}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="关闭自定义家底面板"
            className="pressable inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#142334]/25 bg-[#F4F7F2] text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Archival Form Body (细窄孔版滚动条 + 边缘滚动投影提示) */}
        <div className="riso-scroller riso-scroll-shadows min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3.5">
          {/* 1. Initial Cash Slider + 5 Presets */}
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={cashSliderId} className="text-xs font-bold text-[#142334]">
                初始存款
              </label>
              <div className="tnum font-mono">
                <span className="text-lg font-extrabold text-[#B37610]">{cashWan}</span>
                <span className="ml-0.5 text-xs font-semibold text-[#142334]/70">万</span>
              </div>
            </div>

            <input
              id={cashSliderId}
              type="range"
              min={5}
              max={500}
              step={1}
              value={cashWan}
              aria-valuetext={`${cashWan}万元`}
              onChange={(e) => handleCashWanChange(Number(e.target.value))}
              className="sleep-slider mt-0.5"
              style={
                {
                  '--attr-min': 5,
                  '--attr-max': 500,
                  '--control-value': cashWan,
                } as React.CSSProperties
              }
            />

            <div className="mt-1 grid grid-cols-5 gap-1.5" role="group" aria-label="快捷存款档位">
              {CASH_PRESETS_WAN.map((preset) => {
                const active = cashWan === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleCashWanChange(preset)}
                    className={`pressable tnum min-h-[44px] rounded-lg border-[1.5px] font-mono text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067] ${
                      active
                        ? 'border-[#142334] bg-[#CE8D1C] text-[#142334] shadow-[1px_2px_0_#142334]'
                        : 'border-[#142334]/25 bg-[#F4F7F2] text-[#142334]/80 hover:border-[#142334]'
                    }`}
                  >
                    {preset}万
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Starting Living Tiers (4 选) + 2 Secret Unlockable Previews */}
          <fieldset className="border-t border-dashed border-[#142334]/20 pt-3.5">
            <legend className="sr-only">选择开局住处</legend>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-[#142334]">开局住哪</span>
              <span className="tnum font-mono text-[11px] font-bold text-[#168067]">
                月耗 ¥{config.monthlyExpense.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {STARTING_LIVING_TIERS.map((tier) => {
                const selected = config.livingTier === tier.id;
                return (
                  <label
                    key={tier.id}
                    className={`pressable flex min-h-[58px] cursor-pointer flex-col justify-between gap-1 rounded-xl border-[1.5px] px-2.5 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#168067] ${
                      selected
                        ? 'border-[#168067] bg-[#168067]/12 shadow-[2px_2px_0_rgba(22,128,103,0.22)]'
                        : 'border-[#142334]/25 bg-[#F4F7F2] hover:border-[#142334]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="living-tier"
                      value={tier.id}
                      checked={selected}
                      onChange={() => handleSelectLivingTier(tier.id)}
                      className="sr-only"
                    />
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`truncate text-[12px] font-bold ${
                          selected ? 'text-[#168067]' : 'text-[#142334]'
                        }`}
                      >
                        {tier.icon} {tier.shortName}
                      </span>
                      <span className="tnum shrink-0 font-mono text-[10.5px] font-semibold text-[#142334]/70">
                        ¥{(tier.defaultMonthlyExpense / 1000).toFixed(1)}k
                      </span>
                    </div>
                    <span className="truncate text-[10.5px] font-semibold text-[#142334]/72">
                      {tier.passiveTitle}
                    </span>
                  </label>
                );
              })}
            </div>

            {/* 选中地点的完整被动说明 */}
            <div className="mt-2 rounded-lg border border-[#168067]/30 bg-[#168067]/8 px-2.5 py-1.5 text-[11px] leading-snug text-[#142334]">
              <span className="font-bold text-[#126B56]">
                {selectedTier.icon} {selectedTier.passiveTitle}：
              </span>
              <span className="text-[#142334]/82">{selectedTier.passiveDesc}</span>
            </div>

            {/* 2 处局内解锁秘境锁章预览（不可开局直接选，显示探索勾章与线索） */}
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {UNLOCKABLE_LIVING_TIERS.map((secretTier) => {
                const isDiscovered = discoveredLocations.includes(secretTier.id);
                return (
                  <div
                    key={secretTier.id}
                    className={`rounded-lg border border-dashed px-2 py-1.5 text-[10.5px] ${
                      isDiscovered
                        ? 'border-[#168067]/45 bg-[#EAF0E8]/90 text-[#142334]'
                        : 'border-[#142334]/25 bg-[#DDE6DC]/55 text-[#142334]/72'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-bold">
                        {secretTier.icon} {secretTier.shortName}
                      </span>
                      {isDiscovered ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#168067]/15 px-1 py-0 text-[9.5px] font-bold text-[#126B56]">
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                          已探索
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#142334]/10 px-1 py-0 text-[9.5px] font-bold text-[#142334]/65">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          局内解锁
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-tight text-[#142334]/68">
                      {secretTier.unlockHint}
                    </p>
                  </div>
                );
              })}
            </div>
          </fieldset>

          {/* 3. Invest Style 2x2 Radio Grid */}
          <fieldset className="border-t border-dashed border-[#142334]/20 pt-3.5">
            <legend className="sr-only">选择理财风格</legend>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-[#142334]">理财方式</span>
              <span className="tnum font-mono text-[11px] font-bold text-[#142334]">
                净年化 ~{effectiveAnnualRatePct}%
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {INVEST_STYLES.map((style) => {
                const selected = config.investStyle === style.id;
                const badge = INVEST_RISK_BADGE[style.id];
                return (
                  <label
                    key={style.id}
                    className={`pressable flex min-h-[54px] cursor-pointer flex-col justify-center gap-0.5 rounded-xl border-[1.5px] px-2.5 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#168067] ${
                      selected
                        ? 'border-[#142334] bg-[#DDE6DC] shadow-[2px_2px_0_rgba(20,35,52,0.2)]'
                        : 'border-[#142334]/25 bg-[#F4F7F2] hover:border-[#142334]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="invest-style"
                      value={style.id}
                      checked={selected}
                      onChange={() => handleSelectInvestStyle(style.id)}
                      className="sr-only"
                    />
                    <span className="truncate whitespace-nowrap text-[11.5px] font-bold text-[#142334]">
                      {style.name}
                    </span>
                    <div className="tnum flex items-center justify-between gap-1 font-mono text-[10.5px]">
                      <span className="whitespace-nowrap text-[#142334]/70">
                        ~{(style.baseAnnualRate * 100).toFixed(1)}%
                      </span>
                      <span className={`whitespace-nowrap font-bold ${badge.colorClass}`}>
                        {badge.text}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="mt-2 rounded-lg border border-[#CE8D1C]/35 bg-[#CE8D1C]/10 px-2.5 py-1.5 text-[11px] leading-snug text-[#142334]">
              <p className="font-bold text-[#8F5D0A]">{selectedInvest.passiveDesc}</p>
              <p className="mt-0.5 text-[#142334]/75">{selectedInvest.tagline}</p>
            </div>
          </fieldset>

          {/* 3.5 Starting Talent 12-Pick Grid */}
          <fieldset className="border-t border-dashed border-[#142334]/20 pt-3.5">
            <legend className="sr-only">自选开局睡前天赋</legend>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#142334]">睡前天赋（12选1）</span>
              <span className="truncate text-[11px] font-bold text-[#168067]">
                {selectedTalent ? `${selectedTalent.icon} ${selectedTalent.name}` : '未选'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {STARTING_TALENTS.map((talent) => {
                const selected = config.talentId === talent.id;
                return (
                  <label
                    key={talent.id}
                    className={`pressable flex min-h-[42px] cursor-pointer items-center justify-center gap-0.5 rounded-xl border-[1.5px] px-1 py-1.5 text-[10px] font-bold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#168067] min-[380px]:gap-1 min-[380px]:px-1.5 min-[380px]:text-[11px] ${
                      selected
                        ? 'border-[#168067] bg-[#168067]/14 text-[#0F5C4A] shadow-[1.5px_1.5px_0_rgba(22,128,103,0.22)]'
                        : 'border-[#142334]/22 bg-[#F4F7F2] text-[#142334]/85 hover:border-[#142334]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="drawer-talent"
                      value={talent.id}
                      checked={selected}
                      onChange={() => handleSelectTalent(talent.id)}
                      className="sr-only"
                    />
                    <span aria-hidden="true">{talent.icon}</span>
                    <span className="truncate">{talent.name}</span>
                  </label>
                );
              })}
            </div>
            {selectedTalent ? (
              <p className="mt-1.5 rounded-lg border border-[#168067]/30 bg-[#168067]/8 px-2.5 py-1.5 text-[11px] leading-snug text-[#142334]">
                <span className="font-bold text-[#126B56]">
                  {selectedTalent.icon} {selectedTalent.name}：
                </span>
                <span className="text-[#142334]/82">{selectedTalent.summary}</span>
              </p>
            ) : null}
          </fieldset>

          {/* 4. Monthly Expense Stepper & Nickname Input (visible focus-within rings) */}
          <div className="space-y-2.5 border-t border-dashed border-[#142334]/20 pt-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#142334]/25 bg-[#F4F7F2] px-3 py-1.5">
                <label htmlFor={expenseInputId} className="text-xs font-bold text-[#142334]">
                  自定义月开销
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="减少 500 元月开销"
                    onClick={() => handleExpenseAdjust(-500)}
                    className="pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border-[1.5px] border-[#142334]/30 bg-[#EAF0E8] text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <div className="flex min-h-[44px] items-center rounded-lg border-[1.5px] border-[#142334]/30 bg-white px-2.5 focus-within:border-[#168067] focus-within:ring-2 focus-within:ring-[#168067]/35">
                    <span className="text-xs font-bold text-[#142334]/60">¥</span>
                    <input
                      id={expenseInputId}
                      name="monthlyExpense"
                      type="number"
                      inputMode="numeric"
                      autoComplete="off"
                      enterKeyHint="done"
                      min={600}
                      max={50000}
                      step={100}
                      value={expenseDraft}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setExpenseDraft(raw);
                        const parsed = Number(raw);
                        if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= 600) {
                          onChange({
                            ...config,
                            monthlyExpense: Math.min(50_000, Math.round(parsed)),
                            personaTag: undefined,
                          });
                        }
                      }}
                      onBlur={() => {
                        const parsed = Number(expenseDraft);
                        const clamped = Number.isFinite(parsed)
                          ? Math.max(600, Math.min(50_000, Math.round(parsed)))
                          : config.monthlyExpense;
                        setExpenseDraft(String(clamped));
                        if (clamped !== config.monthlyExpense) {
                          onChange({ ...config, monthlyExpense: clamped, personaTag: undefined });
                        }
                      }}
                      className="tnum w-[4.5rem] bg-transparent text-right font-mono text-sm font-bold text-[#142334] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label="增加 500 元月开销"
                    onClick={() => handleExpenseAdjust(500)}
                    className="pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border-[1.5px] border-[#142334]/30 bg-[#EAF0E8] text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p className="tnum mt-1.5 px-1 text-[11px] leading-snug text-[#142334]/72">
                已按当前住处年通胀约 {effectiveInflationPct}% 与所选理财净年化估算，局内波动与 AI 降价潮另算
              </p>
            </div>

            <div className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl border-[1.5px] border-[#142334]/25 bg-white px-3 py-1.5 focus-within:border-[#168067] focus-within:ring-2 focus-within:ring-[#168067]/35">
              <label htmlFor={nicknameId} className="shrink-0 text-xs font-bold text-[#142334]">
                睡友代号
              </label>
              <input
                id={nicknameId}
                name="nickname"
                type="text"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                maxLength={18}
                value={config.nickname}
                onChange={(e) =>
                  onChange({ ...config, nickname: e.target.value, personaTag: undefined })
                }
                placeholder="匿名睡友（印在结案单上）…"
                className="min-h-[36px] w-full bg-transparent text-right text-xs font-semibold text-[#142334] placeholder:text-[#142334]/45 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Sheet Footer（紧贴圆角底边，杜绝底部空心绿块） */}
        <footer className="flex shrink-0 items-center gap-2 border-t-[1.5px] border-[#142334]/20 bg-[#DDE6DC] px-4 py-2.5">
          <button
            type="button"
            onClick={handleRandomPersona}
            className="pressable inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#142334]/40 bg-[#F4F7F2] px-3 text-xs font-bold text-[#142334] hover:border-[#142334] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            <Dices className="h-4 w-4 text-[#168067]" aria-hidden="true" />
            <span>换套人设</span>
          </button>

          <button
            type="button"
            onClick={handleCloseDrawer}
            className="pressable riso-serif inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border-[1.5px] border-[#142334] bg-[#168067] px-4 text-sm font-extrabold text-[#EAF0E8] shadow-[2px_2px_0_#142334] hover:bg-[#13725C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#142334]"
          >
            保存档案并返回
          </button>
        </footer>
      </dialog>
    </div>
  );
}
