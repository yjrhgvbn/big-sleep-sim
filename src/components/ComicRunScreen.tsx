/**
 * 《大睡理论》V5.0 · 「一格一年 · 一格一画」漫画推演主屏（ComicRunScreen）
 *
 * 交互亮点：
 * 1. 默认「竖滑条漫（strip）」：已翻过的漫画格自然堆叠，可随时上滑回看前格反差名场面；
 * 2. 一键切换「单格翻页（page）」：专注单屏阅读，支持左右滑动选 A/B（带微信 28px 左边缘防误触）；
 * 3. 4:3 手绘原画 100% 不被大面积文字框遮挡（仅角落保留极简格号与拟声词印章），对白/旁白/年账单清晰排在画框下方；
 * 4. 每次推进自动预加载下 1–2 张潜在分支 WebP，翻格零等待。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ComicPanelDef,
  ComicRunState,
  PanelHistoryEntry,
  ReadingMode,
} from '../types/game';
import { PANEL_MAP } from '../data/panels';
import {
  formatWan,
  getBodyForm,
  getLivingTier,
  getWorldDisplay,
} from '../engine/presets';
import {
  predictNextPanelImages,
  resolvePanelPresentation,
} from '../engine/simulator';
import { playSound } from '../utils/soundEngine';

interface ComicRunScreenProps {
  state: ComicRunState;
  readingMode: ReadingMode;
  muted: boolean;
  seenPanelCounts: Readonly<Record<string, number>>;
  discoveredWorlds: readonly string[];
  onAdvanceAuto: () => void;
  onChoose: (choiceIndex: 0 | 1) => void;
  onFinishToResult: () => void;
  onToggleReadingMode: (mode: ReadingMode) => void;
  onToggleMute: () => void;
  onAbortToSetup: () => void;
}

const WECHAT_EDGE_GUARD_PX = 28;
const SWIPE_THRESHOLD_PX = 56;

function AnnualBillStrip({ entry }: { entry: PanelHistoryEntry }) {
  const { breakdown, annualExpenseBefore, annualExpenseAfter, statusChips } = entry;
  const expenseChanged = annualExpenseAfter !== annualExpenseBefore;

  return (
    <div className="space-y-1.5 pt-2 border-t border-dashed border-[#142334]/15">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11.5px] riso-mono tnum">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#344A5E]">
          <span>
            理财{' '}
            <strong
              className={
                breakdown.investCash >= 0 ? 'text-[#168067]' : 'text-[#C93A32]'
              }
            >
              {formatWan(breakdown.investCash, true)}
            </strong>
          </span>
          <span className="text-[#142334]/30">·</span>
          <span>
            生活 <strong className="text-[#43586A]">{formatWan(breakdown.livingCash, true)}</strong>
          </span>
          {breakdown.eventCash !== 0 && (
            <>
              <span className="text-[#142334]/30">·</span>
              <span>
                事件{' '}
                <strong
                  className={
                    breakdown.eventCash > 0 ? 'text-[#168067]' : 'text-[#C93A32]'
                  }
                >
                  {formatWan(breakdown.eventCash, true)}
                </strong>
              </span>
            </>
          )}
        </div>

        <span
          className={`px-1.5 py-0.5 rounded font-bold text-[11px] ${
            breakdown.netCash >= 0
              ? 'bg-[#168067]/12 text-[#168067]'
              : 'bg-[#C93A32]/12 text-[#C93A32]'
          }`}
        >
          净 {formatWan(breakdown.netCash, true)}
        </span>
      </div>

      {(statusChips.length > 0 || expenseChanged) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {statusChips.map((chip, idx) => (
            <span
              key={`${chip}-${idx}`}
              className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#142334]/8 text-[#142334] border border-[#142334]/15"
            >
              {chip}
            </span>
          ))}
          {expenseChanged && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold tnum ${
                annualExpenseAfter < annualExpenseBefore
                  ? 'bg-[#168067]/12 text-[#168067]'
                  : 'bg-[#C98618]/15 text-[#8A5406]'
              }`}
            >
              年耗 {formatWan(annualExpenseBefore)} → {formatWan(annualExpenseAfter)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ResolvedPanelCard({
  entry,
  isLatest,
}: {
  entry: PanelHistoryEntry;
  isLatest: boolean;
}) {
  const isAlert = Boolean(entry.isAlert);

  return (
    <article
      className={`rounded-2xl overflow-hidden bg-[#FAFBF8] riso-comic-frame ${
        isLatest ? 'animate-panel-in' : 'opacity-[0.94]'
      } ${isAlert && isLatest ? 'animate-alert-shake ring-2 ring-[#C93A32]/45' : ''}`}
    >
      {/* 可选跨页大反转横幅 */}
      {entry.splashBanner && (
        <div
          className={`px-3 py-1.5 text-center text-xs font-extrabold tracking-wider text-[#FAFBF8] ${
            isAlert ? 'bg-[#C93A32]' : 'bg-[#142334]'
          }`}
        >
          {entry.splashBanner}
        </div>
      )}

      {/* 4:3 原画舞台：100% 完整展示，仅角落极简格号 + 拟声词印章 */}
      <div className="relative aspect-[4/3] w-full bg-[#F5F1E6] overflow-hidden">
        <img
          src={entry.imagePath}
          alt={`第 ${entry.stepIndex} 格漫画：${entry.caption}`}
          className="w-full h-full object-cover block"
          loading={isLatest ? 'eager' : 'lazy'}
        />
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#FAFBF8]/92 border border-[#142334]/25 text-[11px] font-bold riso-mono tnum text-[#142334]">
          #{entry.stepIndex} · {entry.year}年
        </span>
        <span
          className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#FAFBF8]/94 border-2 text-xs font-black riso-serif tracking-wider shadow-sm"
          style={{
            borderColor: entry.sfxColor,
            color: entry.sfxColor,
            transform: 'rotate(-6deg)',
          }}
        >
          {entry.sfx}
        </span>
      </div>

      {/* 画框下方：对白条 + 旁白 + 抉择反馈 + 年账单 */}
      <div className="p-3.5 space-y-2">
        <div className="rounded-xl bg-[#EAF0E8]/85 border border-[#142334]/12 px-3 py-2 text-[13px] leading-snug text-[#142334]">
          <span className="font-bold text-[#168067] mr-1">【{entry.speaker}】</span>
          <span>{entry.bubble}</span>
        </div>

        <p className="text-[13px] leading-relaxed text-[#2C4154]">{entry.caption}</p>

        {/* 若为抉择格，醒目展示拍板结果与反差台词 */}
        {entry.chosenLabel && (
          <div
            className={`rounded-xl px-3 py-2 border text-[12.5px] space-y-1 ${
              entry.gambleResult === 'lose'
                ? 'bg-[#FDF0ED] border-[#C93A32]/35 text-[#7F231E]'
                : 'bg-[#EEF6F2] border-[#168067]/35 text-[#134D3F]'
            }`}
          >
            <div className="font-bold flex items-center justify-between gap-2">
              <span>👉 你拍板：{entry.chosenLabel}</span>
              {entry.gambleResult && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-[#FAFBF8]/80">
                  {entry.gambleResult === 'win' ? '🎲 赌赢了！' : '💥 翻车了！'}
                </span>
              )}
            </div>
            {entry.outcomeBubble && (
              <p className="font-semibold leading-snug">{entry.outcomeBubble}</p>
            )}
            {entry.outcomeCaption && (
              <p className="text-xs opacity-90 leading-snug">{entry.outcomeCaption}</p>
            )}
          </div>
        )}

        <AnnualBillStrip entry={entry} />
      </div>
    </article>
  );
}

function PendingChoicePanelCard({
  panel,
  state,
  enableSwipe,
  onChoose,
}: {
  panel: ComicPanelDef;
  state: ComicRunState;
  enableSwipe: boolean;
  onChoose: (idx: 0 | 1) => void;
}) {
  const presentation = useMemo(
    () => resolvePanelPresentation(panel, state),
    [panel, state],
  );
  const nextStep = state.stepIndex + 1;
  const nextYear = state.year + 1;

  // 单格翻页模式下支持左右轻划抉择（严格避开微信 28px 左边缘返回手势）
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [dragX, setDragX] = useState(0);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!enableSwipe || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX <= WECHAT_EDGE_GUARD_PX) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!enableSwipe || !touchStartRef.current || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) {
      setDragX(Math.max(-90, Math.min(90, dx)));
    }
  };

  const handleTouchEnd = () => {
    if (!enableSwipe || !touchStartRef.current) return;
    const finalDx = dragX;
    touchStartRef.current = null;
    setDragX(0);
    if (finalDx <= -SWIPE_THRESHOLD_PX) {
      onChoose(0);
    } else if (finalDx >= SWIPE_THRESHOLD_PX) {
      onChoose(1);
    }
  };

  const choices = panel.choices!;
  const isAlert = Boolean(panel.isAlert);

  return (
    <article
      className={`rounded-2xl overflow-hidden bg-[#FAFBF8] riso-comic-frame animate-panel-in ${
        isAlert ? 'ring-2 ring-[#C93A32]/50' : ''
      }`}
      style={
        dragX !== 0
          ? {
              transform: `translateX(${dragX * 0.45}px) rotate(${dragX * 0.04}deg)`,
              transition: 'none',
            }
          : undefined
      }
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {panel.splashBanner && (
        <div
          className={`px-3 py-1.5 text-center text-xs font-extrabold tracking-wider text-[#FAFBF8] ${
            isAlert ? 'bg-[#C93A32]' : 'bg-[#142334]'
          }`}
        >
          {panel.splashBanner}
        </div>
      )}

      {/* 4:3 原画舞台 */}
      <div className="relative aspect-[4/3] w-full bg-[#F5F1E6] overflow-hidden">
        <img
          src={panel.imagePath}
          alt={`第 ${nextStep} 格抉择漫画：${presentation.caption}`}
          className="w-full h-full object-cover block"
          fetchPriority="high"
        />
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#C98618] text-[#FAFBF8] text-[11px] font-bold riso-mono tnum shadow-sm">
          #{nextStep} · {nextYear}年 · 抉择
        </span>
        <span
          className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#FAFBF8]/94 border-2 text-xs font-black riso-serif tracking-wider shadow-sm"
          style={{
            borderColor: panel.sfxColor,
            color: panel.sfxColor,
            transform: 'rotate(-6deg)',
          }}
        >
          {presentation.sfx}
        </span>

        {enableSwipe && Math.abs(dragX) > 22 && (
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 flex justify-center pointer-events-none">
            <span className="px-3 py-1.5 rounded-xl bg-[#142334]/90 text-[#FAFBF8] text-xs font-bold shadow-lg">
              {dragX < 0 ? `← 选 A：${choices[0].label}` : `选 B：${choices[1].label} →`}
            </span>
          </div>
        )}
      </div>

      {/* 对白 + 旁白 + 两大触控抉择按钮 */}
      <div className="p-3.5 space-y-2.5">
        <div className="rounded-xl bg-[#EAF0E8]/90 border border-[#142334]/15 px-3 py-2 text-[13px] leading-snug text-[#142334]">
          <span className="font-bold text-[#168067] mr-1">【{presentation.speaker}】</span>
          <span>{presentation.bubble}</span>
        </div>

        <p className="text-[13px] leading-relaxed text-[#2C4154]">{presentation.caption}</p>

        <div className="space-y-2 pt-1">
          {choices.map((choice, idx) => {
            const isPrimary = idx === 0;
            const hasRisk = Boolean(choice.riskOutcome);
            return (
              <button
                key={choice.label}
                type="button"
                onClick={() => onChoose(idx as 0 | 1)}
                className={`pressable w-full min-h-[58px] px-3.5 py-2.5 rounded-xl border-2 text-left transition-colors ${
                  isPrimary
                    ? 'bg-[#142334] text-[#FAFBF8] border-[#142334] riso-shadow-sm'
                    : 'bg-[#FAFBF8] text-[#142334] border-[#142334] riso-shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold leading-snug">
                    <span
                      className={`inline-block mr-1.5 px-1.5 py-0.2 rounded text-[11px] font-mono ${
                        isPrimary
                          ? 'bg-[#FAFBF8]/20 text-[#FAFBF8]'
                          : 'bg-[#142334]/10 text-[#142334]'
                      }`}
                    >
                      {idx === 0 ? 'A' : 'B'}
                    </span>
                    {choice.label}
                  </span>
                  {hasRisk && (
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        isPrimary
                          ? 'bg-[#C93A32] text-[#FAFBF8]'
                          : 'bg-[#C93A32]/12 text-[#C93A32]'
                      }`}
                    >
                      🎲 赌局
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs mt-1 leading-snug ${
                    isPrimary ? 'text-[#C8D6DE]' : 'text-[#4B5E6F]'
                  }`}
                >
                  {choice.hint}
                </p>
              </button>
            );
          })}
        </div>

        {enableSwipe && (
          <p className="text-center text-[11px] text-[#5B7083]">
            点选按钮，或在画框上左滑选 A / 右滑选 B
          </p>
        )}
      </div>
    </article>
  );
}

export function ComicRunScreen({
  state,
  readingMode,
  muted,
  seenPanelCounts,
  discoveredWorlds,
  onAdvanceAuto,
  onChoose,
  onFinishToResult,
  onToggleReadingMode,
  onToggleMute,
  onAbortToSetup,
}: ComicRunScreenProps) {
  const [confirmExit, setConfirmExit] = useState(false);
  const [pageCursor, setPageCursor] = useState<number | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);

  const pendingPanel = state.pendingPanelId
    ? (PANEL_MAP.get(state.pendingPanelId) ?? null)
    : null;
  const latestEntry = state.history[state.history.length - 1] ?? null;
  const world = getWorldDisplay(state.world, state.doubaoRevealed);
  const loc = getLivingTier(state.livingTier);
  const form = getBodyForm(state.bodyForm);

  // 每次翻新格时重置单页浏览游标到最新格
  useEffect(() => {
    setPageCursor(null);
  }, [state.history.length, state.pendingPanelId]);

  // 切换阅读模式至单格翻页或翻页回看时，立即回到顶部确保翻页导航与画框完整露面
  useEffect(() => {
    if (readingMode === 'page') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [readingMode, pageCursor, state.history.length, state.pendingPanelId]);

  // 竖滑条漫模式下，新格出现自动平滑滚入视口底部
  useEffect(() => {
    if (readingMode !== 'strip') return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      bottomAnchorRef.current?.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'end',
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [readingMode, state.history.length, state.pendingPanelId]);

  // 后台预加载下一张潜在分镜 WebP（翻格零白屏等待）
  useEffect(() => {
    const urls = predictNextPanelImages(state, {
      seenPanelCounts,
      discoveredWorlds,
    });
    for (const url of urls) {
      const img = new Image();
      img.src = url;
    }
  }, [state, seenPanelCounts, discoveredWorlds]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (pendingPanel?.choices) {
        if (e.key === 'a' || e.key === 'A' || e.key === '1' || e.key === 'ArrowLeft') {
          e.preventDefault();
          onChoose(0);
        } else if (e.key === 'b' || e.key === 'B' || e.key === '2' || e.key === 'ArrowRight') {
          e.preventDefault();
          onChoose(1);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (state.status === 'ended') {
          onFinishToResult();
        } else {
          onAdvanceAuto();
        }
      }
    },
    [pendingPanel, state.status, onChoose, onAdvanceAuto, onFinishToResult],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const isAlertSurface =
    Boolean(pendingPanel?.isAlert) ||
    Boolean(latestEntry?.isAlert && !pendingPanel) ||
    state.cash < state.annualExpense;

  // 单格翻页模式下判断当前展示的是哪一格
  const viewingHistoryIndex =
    pageCursor !== null
      ? Math.max(0, Math.min(state.history.length - 1, pageCursor))
      : state.history.length - 1;
  const isPeekingOlderInPageMode =
    readingMode === 'page' &&
    pageCursor !== null &&
    (Boolean(pendingPanel) || pageCursor < state.history.length - 1);

  return (
    <div
      className={`min-h-dvh riso-comic-paper ${
        isAlertSurface ? 'riso-comic-paper-alert' : ''
      } flex flex-col`}
    >
      {/* 吸顶 2 行漫画仪表栏（精简、一眼看懂家底与 AI 进度） */}
      <header className="sticky top-0 z-30 pt-safe bg-[#EAF0E8]/94 backdrop-blur-md border-b-2 border-[#142334]/20">
        <div className="mx-auto w-full max-w-[440px] px-3 py-2 space-y-1.5">
          {/* 第 1 行：年份 + 世道卷号 + 阅读模式切换 + 静音 + 返回 */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="riso-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-[#142334] text-[#FAFBF8] tnum shrink-0">
                {state.year}
              </span>
              <span
                className="text-xs font-bold truncate"
                style={{ color: world.accent }}
              >
                {world.icon} {world.name}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playSound('toggle');
                  onToggleReadingMode(readingMode === 'strip' ? 'page' : 'strip');
                }}
                className="pressable min-h-[34px] px-2 rounded-lg bg-[#FAFBF8] border border-[#142334]/25 text-[11px] font-bold text-[#142334]"
                title="切换竖滑条漫或单格翻页阅读模式"
              >
                {readingMode === 'strip' ? '📜 条漫' : '📖 翻页'}
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className="pressable min-h-[34px] min-w-[34px] rounded-lg bg-[#FAFBF8] border border-[#142334]/25 text-xs flex items-center justify-center"
                aria-label={muted ? '开启音效' : '静音'}
              >
                {muted ? '🔇' : '🔊'}
              </button>

              {confirmExit ? (
                <button
                  type="button"
                  onClick={() => {
                    playSound('toggle');
                    onAbortToSetup();
                  }}
                  className="pressable min-h-[34px] px-2 rounded-lg bg-[#C93A32] text-[#FAFBF8] text-[11px] font-bold"
                >
                  确认重来
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmExit(true)}
                  onBlur={() => setConfirmExit(false)}
                  className="pressable min-h-[34px] px-2 rounded-lg bg-[#FAFBF8] border border-[#142334]/25 text-[11px] font-bold text-[#4B5E6F]"
                >
                  首页
                </button>
              )}
            </div>
          </div>

          {/* 第 2 行：存款 + 年耗 + AI 进度条 + 条件预警徽标 */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`riso-mono font-extrabold tnum ${
                  state.cash < state.annualExpense ? 'text-[#C93A32]' : 'text-[#142334]'
                }`}
              >
                💰 {formatWan(state.cash)}
              </span>
              <span className="riso-mono text-[11px] text-[#4B5E6F] tnum truncate">
                年耗 {formatWan(state.annualExpense)}
                {state.bodyForm !== 'carbon' ? ` · ${form.icon}` : ` · ${loc.icon}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {state.fomoCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#7C3AED]/15 text-[#6E47B8] text-[10.5px] font-bold">
                  ⚠️焦虑{state.fomoCount}/2
                </span>
              )}
              {state.overworkCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#C93A32]/15 text-[#C93A32] text-[10.5px] font-bold">
                  🩺过劳{state.overworkCount}/2
                </span>
              )}
              <div className="flex items-center gap-1">
                <span className="riso-mono text-[11px] font-bold text-[#168067] tnum">
                  AI {state.aiProgress}%
                </span>
                <div className="w-12 h-2 rounded-full bg-[#142334]/12 overflow-hidden border border-[#142334]/15">
                  <div
                    className="h-full bg-[#168067] transition-all duration-300"
                    style={{ width: `${Math.min(100, state.aiProgress)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* 主漫画画布区 */}
      <main className="flex-1 mx-auto w-full max-w-[440px] px-3.5 pt-3.5 pb-6 space-y-4">
        {readingMode === 'strip' ? (
          <>
            {state.history.map((entry, idx) => (
              <ResolvedPanelCard
                key={`${entry.panelId}-${entry.stepIndex}`}
                entry={entry}
                isLatest={!pendingPanel && idx === state.history.length - 1}
              />
            ))}

            {pendingPanel && (
              <PendingChoicePanelCard
                panel={pendingPanel}
                state={state}
                enableSwipe={false}
                onChoose={onChoose}
              />
            )}
          </>
        ) : (
          <div className="space-y-3">
            {/* 单格翻页模式顶部轻巧翻回栏 */}
            {state.history.length > 0 && (
              <div className="flex items-center justify-between text-xs text-[#4B5E6F]">
                <button
                  type="button"
                  disabled={viewingHistoryIndex <= 0 && !(!isPeekingOlderInPageMode && Boolean(pendingPanel))}
                  onClick={() => {
                    playSound('tick');
                    if (pageCursor === null) {
                      setPageCursor(
                        pendingPanel
                          ? state.history.length - 1
                          : Math.max(0, state.history.length - 2),
                      );
                    } else {
                      setPageCursor(Math.max(0, pageCursor - 1));
                    }
                  }}
                  className="pressable min-h-[36px] px-2.5 rounded-lg bg-[#FAFBF8] border border-[#142334]/20 font-semibold disabled:opacity-40"
                >
                  ← 回看上格
                </button>

                <span className="riso-mono text-[11px] font-bold tnum">
                  {isPeekingOlderInPageMode
                    ? `回看第 ${viewingHistoryIndex + 1} / ${state.history.length} 格`
                    : `当前第 ${pendingPanel ? state.stepIndex + 1 : state.stepIndex} 格`}
                </span>

                <button
                  type="button"
                  disabled={!isPeekingOlderInPageMode}
                  onClick={() => {
                    playSound('tick');
                    if (
                      pageCursor !== null &&
                      pageCursor < state.history.length - 1
                    ) {
                      setPageCursor(pageCursor + 1);
                    } else {
                      setPageCursor(null);
                    }
                  }}
                  className="pressable min-h-[36px] px-2.5 rounded-lg bg-[#FAFBF8] border border-[#142334]/20 font-semibold disabled:opacity-40"
                >
                  回最新 →
                </button>
              </div>
            )}

            {isPeekingOlderInPageMode ? (
              state.history[viewingHistoryIndex] && (
                <ResolvedPanelCard
                  entry={state.history[viewingHistoryIndex]}
                  isLatest={true}
                />
              )
            ) : pendingPanel ? (
              <PendingChoicePanelCard
                panel={pendingPanel}
                state={state}
                enableSwipe={true}
                onChoose={onChoose}
              />
            ) : latestEntry ? (
              <ResolvedPanelCard entry={latestEntry} isLatest={true} />
            ) : null}
          </div>
        )}

        {/* 底部翻格 / 终局 CTA（仅当非待决抉择态时显示） */}
        {!pendingPanel && !isPeekingOlderInPageMode && (
          <div className="pt-1 pb-safe">
            {state.status === 'ended' ? (
              <button
                type="button"
                onClick={() => {
                  playSound('stamp');
                  onFinishToResult();
                }}
                className="pressable w-full min-h-[54px] rounded-2xl bg-[#C93A32] text-[#FAFBF8] riso-comic-frame text-base font-bold tracking-wide"
              >
                🎨 揭晓终局名画 · 领取单行本封面 →
              </button>
            ) : (
              <button
                type="button"
                onClick={onAdvanceAuto}
                className="pressable w-full min-h-[54px] rounded-2xl bg-[#168067] text-[#FAFBF8] riso-comic-frame text-base font-bold tracking-wide flex items-center justify-center gap-2"
              >
                <span>翻开第 {state.stepIndex + 1} 格 · 睡到 {state.year + 1} 年</span>
                <span aria-hidden="true">→</span>
              </button>
            )}
          </div>
        )}

        <div ref={bottomAnchorRef} />
      </main>
    </div>
  );
}
