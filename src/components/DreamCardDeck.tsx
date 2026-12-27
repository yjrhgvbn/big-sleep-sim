/**
 * 《大睡理论模拟器》V4.1 · 向上滚动故事流列表与「左右挪开露出结果卡」抉择交互（DreamCardDeck）
 *
 * 架构要点：
 * 1. 卡片精简瘦身：砍掉背面假牌堆、每张卡 32×32 大方图、`日常现实`/`窗外见闻`重复胶囊、`睡眠`标签与底部操作提示行，
 *    单条历史卡仅 ~78–98px 高，微信短屏同屏可见 2.5–3 条，全面屏可见 4–5 条；
 * 2. 顶部吸顶舞台、底部固定操作栏，中间故事流按时间线自然向上滚动，多月流逝以轻量虚线间隔条呈现；
 * 3. 抉择卡（方案 1 · 零赌局原地闪屏）：左右滑动或点 A/B 键时，抉择卡直接向对应方向滑开挪走，
 *    原地丝滑露出底下已经落定的结果卡片（含 `✓ 选了「…」` 印记与 `运气爆棚 / 意外翻车` 印章）。
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Dices } from 'lucide-react';
import type {
  EndingMeta,
  EventCategory,
  EventChoice,
  EventEffects,
  GameEvent,
  TimelineEntry,
} from '../types/game';
import { EVENT_MAP } from '../data/events';

/** 将累计已睡月数格式化为自然易懂的中文时长（如 “5个月” / “2年3个月”） */
export function formatSleptMonths(months: number): string {
  const safe = Math.max(0, Math.round(months));
  if (safe === 0) return '0个月';
  if (safe < 12) return `${safe}个月`;
  const years = Math.floor(safe / 12);
  const rem = safe % 12;
  return rem === 0 ? `${years}年` : `${years}年${rem}个月`;
}

/** 抉择卡片左右划动/悬停时的高亮指标预览 */
export interface ChoiceImpactPreview {
  cash: boolean;
  sleep: boolean;
  expense: boolean;
  ai: boolean;
  followUp: boolean;
  hasRisk: boolean;
  visibility: boolean;
  bodyForm: boolean;
  location: boolean;
  buffChange: boolean;
  fomo: boolean;
  worldShift: boolean;
}

/** 供顶栏预计醒期增减徽章使用的最新轮次摘要 */
export interface QuarterFeedback {
  id: number;
  quarterIndex: number;
  wakeDelta: number;
}

/** 世道首幕 / 中点翻脸卡顶部的无剧透变天通栏元数据 */
export interface RegimeCardMasthead {
  kind: 'debut' | 'twist';
  icon: string;
  shortBadge: string;
  speedLabel: string;
  accentColor: string;
  ruleChips: string[];
}

/** 抉择卡刚刚选定后，向左/右平滑挪走并露出底下结果卡的 230ms 覆盖层快照 */
export interface PeelingChoiceOverlay {
  id: number;
  event: GameEvent;
  choiceIndex: 0 | 1;
  startDragX: number;
  regimeMasthead: RegimeCardMasthead | null;
  triggerReason?: string;
}

export const CATEGORY_META: Record<
  EventCategory,
  {
    label: string;
    inkColor: string;
    paperTagClass: string;
    dotColor: string;
  }
> = {
  finance: {
    label: '理财波动',
    inkColor: '#8F5D0A',
    paperTagClass: 'bg-[#CE8D1C]/14 text-[#8F5D0A] border-[#CE8D1C]/40',
    dotColor: '#CE8D1C',
  },
  life: {
    label: '日常现实',
    inkColor: '#142334',
    paperTagClass: 'bg-[#142334]/10 text-[#142334] border-[#142334]/25',
    dotColor: '#9FB3C4',
  },
  ai_meme: {
    label: 'AI 奇观',
    inkColor: '#126B56',
    paperTagClass: 'bg-[#168067]/12 text-[#126B56] border-[#168067]/35',
    dotColor: '#168067',
  },
  deflation: {
    label: 'AI 降价潮',
    inkColor: '#126B56',
    paperTagClass: 'bg-[#168067]/15 text-[#126B56] border-[#168067]/45',
    dotColor: '#168067',
  },
  fomo: {
    label: '焦虑诱惑',
    inkColor: '#CC342D',
    paperTagClass: 'bg-[#CC342D]/12 text-[#CC342D] border-[#CC342D]/35',
    dotColor: '#CC342D',
  },
};

const STAGE_CN: Record<0 | 1 | 2 | 3, string> = {
  0: '',
  1: '一',
  2: '二',
  3: '三',
};

const SWIPE_COMMIT_PX = 68;
const SWIPE_PREVIEW_PX = 16;
const SWIPE_FLING_MIN_PX = 28;
const SWIPE_FLING_VELOCITY = 0.42;
const WECHAT_LEFT_EDGE_GUARD_PX = 28;

/**
 * 分析某个交互选项可能波及的核心生存指标与 V2 状态（用于划卡或悬停 A/B 时点亮舞台右侧胶囊微光）。
 */
export function analyzeChoiceImpact(
  choice: EventChoice,
  eventsById: Map<string, GameEvent>,
): ChoiceImpactPreview {
  const result: ChoiceImpactPreview = {
    cash: false,
    sleep: false,
    expense: false,
    ai: false,
    followUp: false,
    hasRisk: Boolean(choice.riskOutcome),
    visibility: false,
    bodyForm: false,
    location: false,
    buffChange: false,
    fomo: false,
    worldShift: false,
  };

  const scanEffects = (eff: EventEffects | undefined, includeFollowUp: boolean) => {
    if (!eff) return;
    if (
      eff.cashDelta !== undefined ||
      eff.cashPercent !== undefined ||
      eff.annualRateDelta !== undefined ||
      eff.investStyleChange !== undefined ||
      eff.addBuff?.yieldBonus !== undefined
    ) {
      result.cash = true;
    }
    if (
      eff.monthlyExpenseDelta !== undefined ||
      eff.monthlyExpenseMultiplier !== undefined ||
      eff.livingTierChange !== undefined ||
      eff.bodyFormChange !== undefined ||
      eff.addBuff?.expenseMult !== undefined ||
      eff.removeBuffId !== undefined ||
      eff.cleanseCurse
    ) {
      result.expense = true;
    }
    if (
      eff.sleepDelta !== undefined &&
      (eff.sleepDelta <= -9 || eff.sleepDelta >= 12)
    ) {
      result.sleep = true;
    }
    if (eff.aiDelta !== undefined || eff.addBuff?.aiGainMult !== undefined) {
      result.ai = true;
    }
    if (eff.visibilityDelta !== undefined || eff.addBuff?.visibilityDrift !== undefined) {
      result.visibility = true;
    }
    if (eff.bodyFormChange !== undefined) {
      result.bodyForm = true;
    }
    if (eff.livingTierChange !== undefined || eff.unlockLocation !== undefined) {
      result.location = true;
    }
    if (eff.addBuff !== undefined || eff.removeBuffId !== undefined || eff.cleanseCurse) {
      result.buffChange = true;
    }
    if (eff.fomoDelta !== undefined && eff.fomoDelta !== 0) {
      result.fomo = true;
    }
    if (
      eff.marketDelta !== undefined ||
      eff.realityDelta !== undefined ||
      eff.anomalyDelta !== undefined ||
      eff.lockWorldRegime !== undefined
    ) {
      result.worldShift = true;
    }
    if (eff.scheduleNext) {
      result.followUp = true;
      if (includeFollowUp) {
        const nextEv = eventsById.get(eff.scheduleNext.eventId);
        if (nextEv?.autoEffects) {
          scanEffects(nextEv.autoEffects, false);
        }
      }
    }
  };

  scanEffects(choice.effects, true);
  scanEffects(choice.riskOutcome?.effects, true);
  return result;
}

function formatCashDeltaChip(delta: number): string {
  const abs = Math.abs(Math.round(delta));
  if (abs < 1) return '';
  const sign = delta > 0 ? '+' : '-';
  if (abs >= 10_000) {
    const wan = abs / 10_000;
    const formatted =
      wan >= 10
        ? wan.toFixed(1).replace(/\.0$/, '')
        : wan.toFixed(2).replace(/\.?0+$/, '');
    return `${sign}${formatted}万`;
  }
  return `${sign}¥${abs.toLocaleString()}`;
}

function formatShortDate(year: number, month: number): string {
  return `${year}.${String(month).padStart(2, '0')}`;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export interface DreamCardDeckProps {
  /** 整局按时间正序排列的结算记录列表（列表流直接展示全部历史） */
  history: TimelineEntry[];
  pendingChoice: GameEvent | null;
  /** 唤醒当前待决抉择前刚刚安稳流逝的月数（提前画出分隔线，消除松手瞬间高度突增） */
  pendingElapsedMonths?: number;
  pendingTriggerReason?: string;
  pendingRegimeMasthead?: RegimeCardMasthead | null;
  choiceWillShiftRegime?: [boolean, boolean];
  /** 抉择刚选定后在最新结果卡上方短暂滑走的封面层 */
  peelingChoice?: PeelingChoiceOverlay | null;
  /** 原地结算锁高（将刚落定的结果卡保持与原抉择卡同高，直到下次翻身才自然收紧） */
  lockedResultHeight?: { quarterIndex: number; height: number } | null;
  isEnded: boolean;
  endingMeta?: EndingMeta;
  nickname: string;
  /** 开局所选天赋简介（用于在开局欢迎卡上给一句贴心确认） */
  talentIntroText?: string;
  isCruising?: boolean;
  activePreviewChoice: 0 | 1 | null;
  onPreviewChoiceChange: (choiceIdx: 0 | 1 | null) => void;
  onChooseOption: (choiceIndex: 0 | 1, startDragX?: number, cardHeight?: number) => void;
  onRandomPickChoice?: (cardHeight?: number) => void;
  /** 轻点最底端最新结果卡推进到下一件事 */
  onAdvanceNext?: () => void;
}

export function DreamCardDeck({
  history,
  pendingChoice,
  pendingElapsedMonths = 0,
  pendingTriggerReason,
  pendingRegimeMasthead = null,
  choiceWillShiftRegime,
  peelingChoice = null,
  lockedResultHeight = null,
  isEnded,
  endingMeta,
  nickname,
  talentIntroText,
  isCruising = false,
  activePreviewChoice,
  onPreviewChoiceChange,
  onChooseOption,
  onRandomPickChoice,
  onAdvanceNext,
}: DreamCardDeckProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const choiceCardRef = useRef<HTMLDivElement | null>(null);
  const prevPendingChoiceIdRef = useRef<string | null>(pendingChoice?.id ?? null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Horizontal choice swipe refs（含速度采样支持物理甩卡 + pan-y 不抢占列表纵滚）
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityXRef = useRef(0);
  const axisLockedRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const dragXRef = useRef(0);
  const previewChoiceRef = useRef<0 | 1 | null>(null);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);

  // Tap-vs-scroll guard for tapping latest settled card to advance
  const tapStartRef = useRef<{ x: number; y: number } | null>(null);

  const armSuppressClick = (durationMs = 280) => {
    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
    }
    suppressClickRef.current = true;
    suppressClickTimerRef.current = window.setTimeout(() => {
      suppressClickTimerRef.current = null;
      suppressClickRef.current = false;
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
      }
    };
  }, []);

  // Reset drag state whenever the active choice card changes
  useEffect(() => {
    pointerIdRef.current = null;
    axisLockedRef.current = 'none';
    dragXRef.current = 0;
    previewChoiceRef.current = null;
    setDragX(0);
    setIsDragging(false);
  }, [pendingChoice?.id]);

  // 翻身新增事件或弹出新抉择时滚至最底端；抉择原地落定时仅在结果卡变高超出视口底部时才补滚到底，防止被底栏挡住
  useEffect(() => {
    const prevChoiceId = prevPendingChoiceIdRef.current;
    const curChoiceId = pendingChoice?.id ?? null;
    prevPendingChoiceIdRef.current = curChoiceId;

    const container = scrollContainerRef.current;
    if (!container) return;

    const settledInPlace = prevChoiceId !== null && curChoiceId === null;
    const instant = isCruising || prefersReducedMotion();
    const raf = window.requestAnimationFrame(() => {
      const el = scrollContainerRef.current;
      if (!el) return;
      if (settledInPlace) {
        const overflowBelow = el.scrollHeight - el.clientHeight - el.scrollTop;
        if (overflowBelow <= 2) return;
      }
      el.scrollTo({
        top: el.scrollHeight,
        behavior: instant ? 'auto' : 'smooth',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [history.length, pendingChoice?.id, isCruising]);

  const setDragPreview = (next: 0 | 1 | null) => {
    if (previewChoiceRef.current !== next) {
      previewChoiceRef.current = next;
      onPreviewChoiceChange(next);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pendingChoice) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.clientX < WECHAT_LEFT_EDGE_GUARD_PX) return;
    if ((e.target as HTMLElement).closest('button')) return;

    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    velocityXRef.current = 0;
    axisLockedRef.current = 'none';
    dragXRef.current = 0;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId || !pendingChoice) return;

    const rawDx = e.clientX - startXRef.current;
    const rawDy = e.clientY - startYRef.current;

    if (axisLockedRef.current === 'none') {
      if (Math.abs(rawDx) < 6 && Math.abs(rawDy) < 6) return;
      if (Math.abs(rawDy) > Math.abs(rawDx) * 1.15) {
        axisLockedRef.current = 'vertical';
        pointerIdRef.current = null;
        return;
      }
      axisLockedRef.current = 'horizontal';
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    }

    if (axisLockedRef.current !== 'horizontal') return;

    const now = performance.now();
    const dt = now - lastTimeRef.current;
    if (dt >= 4) {
      const instantV = (e.clientX - lastXRef.current) / dt;
      velocityXRef.current = velocityXRef.current * 0.35 + instantV * 0.65;
      lastXRef.current = e.clientX;
      lastTimeRef.current = now;
    }

    const absDx = Math.abs(rawDx);
    const damped =
      absDx <= 115 ? rawDx : Math.sign(rawDx) * (115 + (absDx - 115) * 0.35);
    const clamped = Math.max(-165, Math.min(165, damped));

    dragXRef.current = clamped;
    setDragX(clamped);

    if (clamped <= -SWIPE_PREVIEW_PX) {
      setDragPreview(0);
    } else if (clamped >= SWIPE_PREVIEW_PX) {
      setDragPreview(1);
    } else {
      setDragPreview(null);
    }
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const wasHorizontal = axisLockedRef.current === 'horizontal';
    const finalDx = dragXRef.current;
    const isStaleVelocity = performance.now() - lastTimeRef.current > 90;
    const finalVx = isStaleVelocity ? 0 : velocityXRef.current;

    pointerIdRef.current = null;
    axisLockedRef.current = 'none';
    dragXRef.current = 0;
    velocityXRef.current = 0;
    setIsDragging(false);

    if (wasHorizontal) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      armSuppressClick(280);
    }

    setDragX(0);
    setDragPreview(null);

    if (!cancelled && wasHorizontal && pendingChoice) {
      const commitLeft =
        finalDx <= -SWIPE_COMMIT_PX ||
        (finalDx <= -SWIPE_FLING_MIN_PX && finalVx <= -SWIPE_FLING_VELOCITY);
      const commitRight =
        finalDx >= SWIPE_COMMIT_PX ||
        (finalDx >= SWIPE_FLING_MIN_PX && finalVx >= SWIPE_FLING_VELOCITY);
      const measuredHeight = choiceCardRef.current?.offsetHeight;

      if (commitLeft) {
        onChooseOption(0, finalDx, measuredHeight);
      } else if (commitRight) {
        onChooseOption(1, finalDx, measuredHeight);
      }
    }
  };

  const handleLatestCardPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    tapStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleLatestCardClick = (e: ReactMouseEvent<HTMLElement>) => {
    if (isEnded || pendingChoice || peelingChoice || suppressClickRef.current || !onAdvanceNext) {
      return;
    }
    if ((e.target as HTMLElement).closest('button, a')) return;
    if (tapStartRef.current) {
      const moved = Math.hypot(
        e.clientX - tapStartRef.current.x,
        e.clientY - tapStartRef.current.y,
      );
      tapStartRef.current = null;
      if (moved > 10) return;
    }
    onAdvanceNext();
  };

  /** 渲染极简纸面“前情回响”微条（仅真实跨季因果回调时出现） */
  const renderTriggerReasonBar = (reason?: string, compact = false) => {
    if (!reason) return null;
    return (
      <p
        className={`rounded-r border-l-2 border-[#CE8D1C] bg-[#142334]/[0.05] px-2 text-[10.5px] leading-snug font-medium text-[#142334]/76 ${
          compact ? 'py-0.5' : 'py-1'
        }`}
      >
        ↳ 前情回响：{reason}
      </p>
    );
  };

  /** 渲染抉择卡滑走覆盖层 + 底层防剧透柔焦蒙版渐退层，原地无缝揭晓底下已落定的结果卡片 */
  const renderPeelingOverlay = (overlay: PeelingChoiceOverlay) => {
    const startRot = Math.max(-5.5, Math.min(5.5, overlay.startDragX * 0.045));
    const chosen = overlay.event.choices?.[overlay.choiceIndex];
    const isLeft = overlay.choiceIndex === 0;
    const bannerBg = isLeft
      ? '#168067'
      : overlay.event.category === 'fomo'
        ? '#CC342D'
        : '#CE8D1C';
    const bannerColor = bannerBg === '#CE8D1C' ? '#142334' : '#EAF0E8';

    return (
      <>
        {/* 底层结果防剧透蒙版：随上层抉择卡滑走同步柔焦淡出，呈现「挪开选项 → 蒙版散去显露结果」 */}
        <div
          key={`veil-${overlay.id}`}
          aria-hidden="true"
          className="animate-result-veil-reveal pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl border border-[#1C2C3B]/15 bg-[#E9EFE7]/92 backdrop-blur-[3px]"
        >
          <span className="riso-serif rounded-md border border-[#1C2C3B]/20 bg-[#FAFBF8]/92 px-2.5 py-1 text-[11px] font-extrabold text-[#1C2C3B]/75 shadow-xs">
            揭晓「{chosen?.label ?? ''}」结果…
          </span>
        </div>

        {/* 顶层正在向左右滑出屏幕的抉择卡片本体 */}
        <div
          key={`peel-${overlay.id}`}
          aria-hidden="true"
          style={
            {
              '--peel-start-x': `${overlay.startDragX}px`,
              '--peel-start-rot': `${startRot}deg`,
            } as CSSProperties
          }
          className={`pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#FAFBF8] shadow-[3px_3px_0_rgba(28,44,59,0.2)] ${
            isLeft ? 'animate-choice-peel-left' : 'animate-choice-peel-right'
          }`}
        >
          <div
            style={{ backgroundColor: bannerBg, color: bannerColor }}
            className="flex min-h-[28px] items-center justify-between gap-2 px-3 py-1 text-[11.5px] font-bold"
          >
            <span className="truncate">
              {isLeft ? '← 选 A' : '→ 选 B'}：{chosen?.label ?? ''}
            </span>
            <span className="shrink-0 rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10px]">
              {isLeft ? 'A' : 'B'}
            </span>
          </div>
          <div className="px-3 py-2.5">
            <p className="line-clamp-3 text-[13.5px] leading-[1.55] font-medium text-[#142334]">
              {overlay.event.text}
            </p>
          </div>
        </div>
      </>
    );
  };

  /** 渲染当前活跃抉择卡（盖在防剧透蒙版结果底托之上，支持自由左右拖拽移动并滑开揭晓） */
  const renderActiveChoiceCard = (choiceEvent: GameEvent) => {
    if (!choiceEvent.choices) return null;
    const [choiceA, choiceB] = choiceEvent.choices;
    const cat = CATEGORY_META[choiceEvent.category];
    const majorArcMeta = choiceEvent.arcMeta?.track ? choiceEvent.arcMeta : null;
    const choiceArcBadge = majorArcMeta
      ? majorArcMeta.track === 'world'
        ? '★ 时代大事'
        : '★ 个人奇遇'
      : null;
    const isFollowUpNode = Boolean(choiceEvent.arcMeta && !choiceEvent.arcMeta.isEntry);
    const isHighlightedChain = Boolean(choiceArcBadge || isFollowUpNode);

    const dragDir: 0 | 1 | null =
      dragX <= -SWIPE_PREVIEW_PX ? 0 : dragX >= SWIPE_PREVIEW_PX ? 1 : null;
    const effectivePreview = dragDir ?? activePreviewChoice;
    const isCommitReady = Math.abs(dragX) >= SWIPE_COMMIT_PX;
    const previewChoice =
      effectivePreview === 0 ? choiceA : effectivePreview === 1 ? choiceB : null;
    const previewWillShift = Boolean(
      effectivePreview !== null && choiceWillShiftRegime?.[effectivePreview],
    );

    const bannerBg =
      effectivePreview === 0
        ? '#168067'
        : effectivePreview === 1
          ? choiceEvent.category === 'fomo'
            ? '#CC342D'
            : '#CE8D1C'
          : 'transparent';
    const bannerTextColor = bannerBg === '#CE8D1C' ? '#142334' : '#EAF0E8';

    const hoverShiftX = !isDragging
      ? activePreviewChoice === 0
        ? -8
        : activePreviewChoice === 1
          ? 8
          : 0
      : 0;
    const translateX = isDragging ? dragX : hoverShiftX;
    // 温和控制倾斜角（≤ 5.5°），配合列表底部余量确保卡片四角永不被视口裁切
    const rotateDeg = Math.max(-5.5, Math.min(5.5, translateX * 0.045));
    const revealRatio = Math.min(1, Math.abs(translateX) / SWIPE_COMMIT_PX);
    const showPendingMonthGap = history.length > 0 && pendingElapsedMonths >= 2;

    return (
      /* 关键：入场 animate-paper-slide 仅作用于外层 li，绝不压在可拖拽内层 div 上以免 fill-mode 锁死 inline transform */
      <li key={`choice-${choiceEvent.id}`} className="animate-paper-slide flex flex-col gap-1.5">
        {/* 预先画出多月间隔线：松手结算时位置纹丝不动，彻底消除凭空插行导致的高度跳动 */}
        {showPendingMonthGap ? (
          <div
            aria-hidden="true"
            className="flex items-center gap-2 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1C2C3B]/48"
          >
            <span className="h-px flex-1 border-t border-dashed border-[#1C2C3B]/20" />
            <span className="tnum shrink-0">
              安稳大睡 {pendingElapsedMonths} 个月
            </span>
            <span className="h-px flex-1 border-t border-dashed border-[#1C2C3B]/20" />
          </div>
        ) : null}

        <div className="relative">
          {/* 底层「防剧透蒙版结果卡片」：选项卡拖开时露出被纸纹涂黑条与磨砂蒙版遮挡的结果卡轮廓 */}
          <div
            aria-hidden="true"
            style={{
              transform: `scale(${0.97 + revealRatio * 0.03})`,
              opacity: 0.72 + revealRatio * 0.28,
              transition: isDragging
                ? 'none'
                : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out',
            }}
            className={`pointer-events-none absolute inset-0 flex flex-col justify-between overflow-hidden rounded-xl border-[1.5px] p-3 ${
              effectivePreview === 0
                ? 'border-[#168067]/75 bg-[#E7F3ED]'
                : effectivePreview === 1
                  ? 'border-[#C98618]/80 bg-[#FBF2DC]'
                  : 'border-[#1C2C3B]/28 bg-[#EEF2EC]'
            }`}
          >
            {/* 模拟被蒙版/涂黑条挡住的结果卡骨架（零剧透） */}
            <div className="space-y-2 opacity-55">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-14 rounded bg-[#1C2C3B]/25" />
                <span className="h-2.5 w-20 rounded bg-[#1C2C3B]/18" />
              </div>
              <div className="space-y-1.5">
                <span className="block h-2.5 w-full rounded bg-[#1C2C3B]/18" />
                <span className="block h-2.5 w-4/5 rounded bg-[#1C2C3B]/15" />
              </div>
            </div>

            {/* 居中的防剧透封条印章 */}
            <div className="absolute inset-0 flex items-center justify-center bg-[#FAFBF8]/35 px-4 text-center backdrop-blur-[1.5px]">
              <span
                className={`riso-serif rounded-lg border-[1.5px] px-3 py-1 text-xs font-extrabold shadow-xs ${
                  effectivePreview === 0
                    ? 'border-[#168067] bg-[#FAFBF8]/95 text-[#0F5C4A]'
                    : effectivePreview === 1
                      ? 'border-[#C98618] bg-[#FAFBF8]/95 text-[#8A5406]'
                      : 'border-[#1C2C3B]/35 bg-[#FAFBF8]/90 text-[#1C2C3B]/75'
                }`}
              >
                {effectivePreview === 0
                  ? isCommitReady
                    ? `← 松手挪开 · 揭晓「${choiceA.label}」`
                    : `← 继续左划 · 选 A「${choiceA.label}」`
                  : effectivePreview === 1
                    ? isCommitReady
                      ? `松手挪开 · 揭晓「${choiceB.label}」 →`
                      : `继续右划 · 选 B「${choiceB.label}」 →`
                    : '待揭晓结果 · 左右挪开选项卡'}
              </span>
            </div>
          </div>

          {/* 顶层可自由左右拖拽倾斜的抉择卡片（去掉底部多余行，瘦身与结果卡高度接近，实时跟手 60fps） */}
          <div
            ref={choiceCardRef}
            data-choice-card="active"
            role="region"
            aria-label={`梦中抉择：${choiceEvent.text.slice(0, 36)}。可左右滑动挪开或点击下方 A、B 按钮决策`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => finishDrag(e, false)}
            onPointerCancel={(e) => finishDrag(e, true)}
            onLostPointerCapture={(e) => finishDrag(e, true)}
            onClickCapture={(e) => {
              if (suppressClickRef.current) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            style={{
              transform: `translate3d(${translateX}px, 0, 0) rotate(${rotateDeg}deg)`,
              transition: isDragging
                ? 'none'
                : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              touchAction: 'pan-y',
              WebkitTouchCallout: 'none',
              WebkitUserSelect: 'none',
              userSelect: 'none',
            }}
            className={`no-callout relative overflow-hidden rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#FAFBF8] shadow-[2.5px_2.5px_0_rgba(28,44,59,0.16)] ${
              isDragging ? 'cursor-grabbing shadow-[5px_6px_0_rgba(28,44,59,0.18)]' : 'cursor-grab'
            } ${
              pendingRegimeMasthead?.kind === 'twist'
                ? 'ring-2 ring-[#C93A32]/75'
                : pendingRegimeMasthead || isHighlightedChain
                  ? 'ring-2 ring-[#CE8D1C]/75'
                  : ''
            }`}
          >
            {/* 顶栏：划卡选向横幅 / 世道变天眉条 / 精简分类条（内嵌帮我选省去底部整行高度） */}
            {effectivePreview !== null && previewChoice ? (
              <div
                style={{ backgroundColor: bannerBg, color: bannerTextColor }}
                className="flex min-h-[28px] items-center justify-between gap-2 px-3 py-1 text-[11.5px] font-bold"
              >
                <span className="min-w-0 flex-1 truncate">
                  {effectivePreview === 0
                    ? `${isCommitReady ? '← 松手揭晓' : '← 选'} A：${previewChoice.label}`
                    : `${isCommitReady ? '→ 松手揭晓' : '→ 选'} B：${previewChoice.label}`}
                </span>
                {previewWillShift ? (
                  <span className="shrink-0 rounded bg-black/22 px-1.5 py-0.5 font-mono text-[10px]">
                    ⚡ 世道将变
                  </span>
                ) : (
                  <span className="tnum shrink-0 rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10.5px]">
                    {effectivePreview === 0 ? 'A' : 'B'}
                  </span>
                )}
              </div>
            ) : pendingRegimeMasthead ? (
              <div
                className={`flex min-h-[28px] items-center justify-between gap-2 px-3 py-1 text-[11px] font-bold text-[#EAF0E8] ${
                  pendingRegimeMasthead.kind === 'twist' ? 'bg-[#6B1A1C]' : 'bg-[#142334]'
                }`}
              >
                <span className="riso-serif inline-flex min-w-0 items-center gap-1 tracking-wide">
                  <span
                    aria-hidden="true"
                    className={
                      pendingRegimeMasthead.kind === 'twist'
                        ? 'text-[#FCA5A5]'
                        : 'text-[#F4CA6C]'
                    }
                  >
                    {pendingRegimeMasthead.kind === 'twist' ? '⚡' : '★'}
                  </span>
                  <span className="truncate">
                    {pendingRegimeMasthead.kind === 'twist' ? '世道剧变' : '世道已定'} ·{' '}
                    {pendingRegimeMasthead.icon} {pendingRegimeMasthead.shortBadge}
                  </span>
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
                      pendingRegimeMasthead.kind === 'twist'
                        ? 'bg-[#FCA5A5]/20 text-[#FFD5D2]'
                        : 'bg-[#CE8D1C]/25 text-[#F4CA6C]'
                    }`}
                  >
                    {pendingRegimeMasthead.speedLabel}
                  </span>
                  {onRandomPickChoice ? (
                    <button
                      type="button"
                      onClick={() => onRandomPickChoice(choiceCardRef.current?.offsetHeight)}
                      className="pressable inline-flex items-center gap-0.5 whitespace-nowrap rounded border border-[#EAF0E8]/35 bg-[#EAF0E8]/14 px-1.5 py-0.5 text-[10px] font-bold text-[#EAF0E8] hover:bg-[#EAF0E8]/24 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F4CA6C]"
                    >
                      <Dices className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>帮我选</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="flex min-h-[28px] items-center justify-between gap-2 border-b border-[#142334]/14 bg-[#E6EDE4] px-3 py-1 text-[10.5px] font-bold text-[#142334]">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: choiceArcBadge ? '#CE8D1C' : cat.inkColor }}
                    aria-hidden="true"
                  />
                  {choiceArcBadge ? (
                    <span className="truncate rounded border border-[#CE8D1C]/75 bg-[#CE8D1C]/22 px-1.5 py-0 text-[10px] font-extrabold text-[#7C4D06]">
                      {choiceArcBadge}
                    </span>
                  ) : (
                    <span className="truncate">⚖️ 抉择 · {cat.label}</span>
                  )}
                  {isFollowUpNode && !choiceArcBadge ? (
                    <span className="shrink-0 rounded border border-[#CE8D1C]/65 bg-[#CE8D1C]/20 px-1 py-0 text-[9.5px] font-extrabold text-[#8A5A08]">
                      前情续章
                    </span>
                  ) : null}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="hidden font-mono text-[9.5px] font-semibold text-[#142334]/50 sm:inline">
                    左右划卡
                  </span>
                  {onRandomPickChoice ? (
                    <button
                      type="button"
                      onClick={() => onRandomPickChoice(choiceCardRef.current?.offsetHeight)}
                      className="pressable inline-flex items-center gap-0.5 whitespace-nowrap rounded border border-[#142334]/22 bg-[#FAFBF8] px-1.5 py-0.5 text-[10px] font-bold text-[#142334] hover:border-[#168067] hover:text-[#126B56] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#168067]"
                    >
                      <Dices className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>帮我选</span>
                    </button>
                  ) : null}
                </div>
              </div>
            )}

            {/* 世道首幕 / 翻脸精简法则胶囊条 */}
            {pendingRegimeMasthead && pendingRegimeMasthead.ruleChips.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1 border-b border-[#142334]/12 bg-[#DDE6DC]/70 px-3 py-1">
                {pendingRegimeMasthead.ruleChips.map((chip) => (
                  <span
                    key={chip}
                    className="whitespace-nowrap rounded border border-[#142334]/18 bg-[#FAFBF8] px-1.5 py-0.5 text-[9.5px] leading-tight font-bold text-[#142334]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="space-y-1.5 px-3 py-2.5">
              {renderTriggerReasonBar(pendingTriggerReason, true)}

              <p className="text-[13.5px] leading-[1.58] font-medium text-[#142334]">
                {choiceEvent.text}
              </p>
            </div>
          </div>
        </div>
      </li>
    );
  };

  const isWinEnding =
    endingMeta &&
    (endingMeta.category === 'win' || endingMeta.category === 'secret');

  return (
    /* -mx-3.5 扩展至全屏宽，内部 px-3.5 保留左右 14px 拖拽与倾斜安全边，杜绝拖拽时卡边被裁切 */
    <section
      aria-label="休眠故事时间流"
      className="relative -mx-3.5 flex min-h-0 flex-1 flex-col overflow-x-clip"
    >
      <div
        ref={scrollContainerRef}
        className="riso-scroller riso-scroll-shadows flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain px-3.5 pt-1.5 pb-4"
      >
        <ol
          role="list"
          className="mt-auto flex flex-col gap-2"
        >
          {/* 开局尚未开启首月时的轻量启封便签 */}
          {history.length === 0 && !pendingChoice ? (
            <li>
              <article className="animate-paper-slide rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#FAFBF8] px-3.5 py-3 shadow-[2.5px_2.5px_0_rgba(28,44,59,0.14)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded border border-[#168067]/35 bg-[#168067]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#126B56]">
                    2026.12 · 档案启封
                  </span>
                  <span className="truncate text-[11px] font-bold text-[#142334]/75">
                    {nickname}
                  </span>
                </div>
                <p className="mt-2 text-[13px] leading-[1.58] font-medium text-[#142334]/88">
                  休眠舱已落锁。点下方「翻身入眠」开启首月，长按可连睡快进；靠存款熬到 AI 进度 100% 就算躺赢。
                </p>
                {talentIntroText ? (
                  <p className="mt-1.5 rounded-md border border-[#168067]/25 bg-[#EAF3EE] px-2 py-1 text-[11px] font-bold text-[#0F5C4A]">
                    睡前天赋已生效：{talentIntroText}
                  </p>
                ) : null}
              </article>
            </li>
          ) : null}

          {/* 历史与当前已落定故事卡片（上淡下亮，完整保留本局轨迹） */}
          {history.map((entry, idx) => {
            const isLastEntry = idx === history.length - 1;
            const isActiveNewest = isLastEntry && !pendingChoice;
            const isEndingCard = isLastEntry && isEnded && Boolean(endingMeta);
            const isPeelingHere = Boolean(isLastEntry && peelingChoice && !pendingChoice);
            const appliedLockedHeight =
              isActiveNewest &&
              lockedResultHeight &&
              lockedResultHeight.quarterIndex === entry.quarterIndex
                ? lockedResultHeight.height
                : undefined;

            const eventDef = EVENT_MAP.get(entry.eventId);
            const arcBadge = eventDef?.arcMeta?.track
              ? eventDef.arcMeta.track === 'world'
                ? '★ 时代大事'
                : '★ 个人奇遇'
              : null;
            const isFollowUp = Boolean(eventDef?.arcMeta && !eventDef.arcMeta.isEntry);
            const cashDelta = entry.eventCashDelta ?? 0;
            const cashChip = formatCashDeltaChip(cashDelta);
            const aiDelta = entry.eventAiDelta ?? 0;
            const deflationStageUnlocked = entry.deflationUnlockedStage;
            const expenseDiff =
              entry.monthlyExpenseBefore !== undefined &&
              entry.monthlyExpenseAfter !== undefined
                ? entry.monthlyExpenseAfter - entry.monthlyExpenseBefore
                : 0;
            const showExpenseChip =
              !deflationStageUnlocked && Math.abs(expenseDiff) >= 50;
            const hasInlineDeltas =
              Boolean(cashChip) ||
              aiDelta !== 0 ||
              showExpenseChip ||
              Boolean(entry.worldChips && entry.worldChips.length > 0);
            const showMonthGap = idx > 0 && entry.monthsElapsed >= 2;
            const catDotColor = CATEGORY_META[entry.category]?.inkColor ?? '#142334';

            return (
              <li key={`${entry.quarterIndex}-${entry.eventId}`} className="flex flex-col gap-1.5">
                {/* 轻量多月时间间隔线（零跳屏、强时间流逝感） */}
                {showMonthGap ? (
                  <div
                    aria-hidden="true"
                    className="flex items-center gap-2 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1C2C3B]/48"
                  >
                    <span className="h-px flex-1 border-t border-dashed border-[#1C2C3B]/20" />
                    <span className="tnum shrink-0">
                      安稳大睡 {entry.monthsElapsed} 个月
                    </span>
                    <span className="h-px flex-1 border-t border-dashed border-[#1C2C3B]/20" />
                  </div>
                ) : null}

                {/* 卡片容器（最新项若有 peelingChoice 则保留横向溢出让抉择卡完整滑出屏幕，外层 section 统一裁切） */}
                <div className="relative rounded-xl">
                  <article
                    aria-live={isActiveNewest ? 'polite' : undefined}
                    onPointerDown={isActiveNewest ? handleLatestCardPointerDown : undefined}
                    onClick={isActiveNewest ? handleLatestCardClick : undefined}
                    style={
                      appliedLockedHeight
                        ? { minHeight: `${appliedLockedHeight}px` }
                        : undefined
                    }
                    className={`relative flex flex-col justify-center overflow-hidden rounded-xl transition-colors ${
                      isActiveNewest && !isPeelingHere && !appliedLockedHeight
                        ? 'animate-paper-slide'
                        : ''
                    } ${
                      isActiveNewest
                        ? `border-[1.5px] border-[#1C2C3B] bg-[#FAFBF8] shadow-[2.5px_2.5px_0_rgba(28,44,59,0.14)] ${
                            !isEnded && onAdvanceNext ? 'cursor-pointer' : ''
                          } ${
                            isEndingCard
                              ? 'ring-2 ring-[#1C2C3B]/45'
                              : deflationStageUnlocked
                                ? 'ring-2 ring-[#168067]/70'
                                : arcBadge || isFollowUp
                                  ? 'ring-2 ring-[#CE8D1C]/65'
                                  : ''
                          }`
                        : 'border border-[#1C2C3B]/18 bg-[#F4F7F1]/88 text-[#1C2C3B]/84'
                    }`}
                  >
                    {/* 仅终局封存与 AI 降价号外保留顶部彩色眉条 */}
                    {isEndingCard && endingMeta ? (
                      <div className="flex items-center justify-between gap-2 bg-[#142334] px-3 py-1 text-[11px] text-[#EAF0E8]">
                        <span className="riso-serif font-bold tracking-wide">
                          休眠终局封存 · {isWinEnding ? '达标签收' : '提前中断'}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            isWinEnding
                              ? 'bg-[#168067] text-[#EAF0E8]'
                              : 'bg-[#CC342D] text-[#EAF0E8]'
                          }`}
                        >
                          {endingMeta.badge}
                        </span>
                      </div>
                    ) : deflationStageUnlocked ? (
                      <div className="flex items-center justify-between gap-2 bg-[#168067] px-3 py-1 text-[11px] font-bold text-[#EAF0E8]">
                        <span className="riso-serif tracking-wide">
                          ★ 第{STAGE_CN[deflationStageUnlocked]}波 AI 降价潮
                        </span>
                        {entry.monthlyExpenseBefore !== undefined &&
                        entry.monthlyExpenseAfter !== undefined ? (
                          <span className="tnum font-mono text-[10px]">
                            月耗 ¥{entry.monthlyExpenseBefore.toLocaleString()} → ¥
                            {entry.monthlyExpenseAfter.toLocaleString()}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    <div className={isActiveNewest ? 'space-y-1.5 px-3 py-2.5' : 'space-y-1 px-2.5 py-2'}>
                      {/* 极简单行元信息头：时间点 + 仅特殊标记 + 赌局印章 */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex min-w-0 flex-wrap items-center gap-1">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: arcBadge ? '#CE8D1C' : catDotColor }}
                            aria-hidden="true"
                          />
                          <span className="tnum shrink-0 font-mono text-[10.5px] font-extrabold text-[#142334]/68">
                            {formatShortDate(entry.year, entry.month)}
                          </span>

                          {arcBadge ? (
                            <span className="rounded border border-[#CE8D1C]/70 bg-[#CE8D1C]/18 px-1.5 py-0 text-[9.5px] font-extrabold text-[#7C4D06]">
                              {arcBadge}
                            </span>
                          ) : isFollowUp ? (
                            <span className="rounded border border-[#CE8D1C]/60 bg-[#CE8D1C]/15 px-1 py-0 text-[9.5px] font-bold text-[#8A5A08]">
                              续章
                            </span>
                          ) : null}

                          {entry.chosenLabel ? (
                            <span className="inline-flex max-w-[170px] items-center gap-0.5 truncate rounded border border-[#168067]/30 bg-[#E8F2EC] px-1.5 py-0 text-[9.5px] font-bold text-[#0F5C4A]">
                              <span>{entry.autoPicked ? '🎲' : '✓'}</span>
                              <span className="truncate">{entry.chosenLabel}</span>
                            </span>
                          ) : null}
                        </div>

                        {entry.gambleTag === 'win' ? (
                          <span
                            className={`riso-stamp-teal riso-serif shrink-0 rounded px-1.5 py-0 text-[10px] font-extrabold ${
                              isActiveNewest ? 'animate-stamp-slam' : ''
                            }`}
                          >
                            运气爆棚
                          </span>
                        ) : entry.gambleTag === 'lose' ? (
                          <span
                            className={`riso-stamp riso-serif shrink-0 rounded px-1.5 py-0 text-[10px] font-extrabold ${
                              isActiveNewest ? 'animate-stamp-slam' : ''
                            }`}
                          >
                            意外翻车
                          </span>
                        ) : null}
                      </div>

                      {renderTriggerReasonBar(entry.triggerReason, true)}

                      {/* 核心荒诞正文（唯一主角，零截断） */}
                      <p
                        className={
                          isActiveNewest
                            ? 'text-[13.5px] leading-[1.58] font-medium text-[#142334]'
                            : 'text-[12.5px] leading-[1.5] font-normal text-[#142334]/82'
                        }
                      >
                        {entry.summary}
                      </p>

                      {/* 精简数值/状态变化徽标（有真实变动才渲染，零睡眠噪音） */}
                      {hasInlineDeltas ? (
                        <div className="tnum flex flex-wrap items-center gap-1 pt-0.5 font-mono text-[10px]">
                          {cashChip ? (
                            <span
                              className={`rounded border px-1.5 py-0 font-bold ${
                                cashDelta > 0
                                  ? 'border-[#168067]/35 bg-[#168067]/12 text-[#126B56]'
                                  : 'border-[#CC342D]/35 bg-[#CC342D]/10 text-[#CC342D]'
                              }`}
                            >
                              存款 {cashChip}
                            </span>
                          ) : null}

                          {showExpenseChip ? (
                            <span
                              className={`rounded border px-1.5 py-0 font-bold ${
                                expenseDiff < 0
                                  ? 'border-[#168067]/35 bg-[#168067]/12 text-[#126B56]'
                                  : 'border-[#CC342D]/35 bg-[#CC342D]/10 text-[#CC342D]'
                              }`}
                            >
                              月耗{' '}
                              {expenseDiff > 0
                                ? `+¥${expenseDiff.toLocaleString()}`
                                : `-¥${Math.abs(expenseDiff).toLocaleString()}`}
                            </span>
                          ) : null}

                          {aiDelta !== 0 ? (
                            <span
                              className={`rounded border px-1.5 py-0 font-bold ${
                                aiDelta > 0
                                  ? 'border-[#142334]/22 bg-[#142334]/7 text-[#142334]'
                                  : 'border-[#CC342D]/35 bg-[#CC342D]/10 text-[#CC342D]'
                              }`}
                            >
                              AI {aiDelta > 0 ? `+${aiDelta}%` : `${aiDelta}%`}
                            </span>
                          ) : null}

                          {entry.worldChips?.slice(0, 2).map((chip) => (
                            <span
                              key={chip}
                              className="whitespace-nowrap rounded border border-[#0B5368]/40 bg-[#0E7490]/12 px-1.5 py-0 font-bold text-[#0B4F64]"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </article>

                  {/* 抉择卡挪开动画覆盖层：直接盖在最新结果卡上方并向左右滑走，无缝揭晓底下结果 */}
                  {isPeelingHere && peelingChoice
                    ? renderPeelingOverlay(peelingChoice)
                    : null}
                </div>
              </li>
            );
          })}

          {/* 当前待决抉择卡片（固定居于故事流最底端） */}
          {pendingChoice ? renderActiveChoiceCard(pendingChoice) : null}
        </ol>
      </div>
    </section>
  );
}
