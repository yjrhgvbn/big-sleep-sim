/**
 * 《大睡理论模拟器》对局顶部机械日历栏与单行 AI 奇点赛道（SimHeader）
 *
 * V3.0 护眼日间纸面风格：磨砂档案纸顶栏 + 高对比深墨字 + 松绿/赭石进度轨。
 */

import { CalendarCheck2, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { QuarterFeedback } from '../DreamCardDeck';

export interface SimHeaderProps {
  currentMonthLabel: string;
  isSleepingTick: boolean;
  wakeHeadline: string;
  latestFeedback: QuarterFeedback | null;
  latestWakeDeltaText: string;
  aiProgress: number;
  isAiImpacted: boolean;
  dailySeed?: string;
  muted: boolean;
  confirmExit: boolean;
  onToggleMute: () => void;
  onExitClick: () => void;
}

export function SimHeader({
  currentMonthLabel,
  isSleepingTick,
  wakeHeadline,
  latestFeedback,
  latestWakeDeltaText,
  aiProgress,
  isAiImpacted,
  dailySeed,
  muted,
  confirmExit,
  onToggleMute,
  onExitClick,
}: SimHeaderProps) {
  return (
    <header className="pt-safe z-20 shrink-0 border-b-[1.5px] border-[#1C2C3B]/18 bg-[#EAF0E8]/94 pt-[max(4px,env(safe-area-inset-top))] text-[#1C2C3B] backdrop-blur-sm">
      <div className="flex min-h-[46px] items-center justify-between gap-1.5 px-3 py-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`tnum shrink-0 rounded border-[1.5px] px-1.5 py-0.5 font-mono text-[11px] font-extrabold transition-colors duration-150 ${
              isSleepingTick
                ? 'border-[#168067] bg-[#168067]/15 text-[#0F5C4A]'
                : 'border-[#1C2C3B]/35 bg-[#FAFBF8] text-[#1C2C3B]'
            }`}
          >
            {currentMonthLabel}
          </span>

          <div className="flex min-w-0 items-baseline gap-1">
            <span className="tnum truncate whitespace-nowrap font-mono text-xs font-extrabold text-[#9A6208]">
              {wakeHeadline}
            </span>
            {latestFeedback && latestWakeDeltaText ? (
              <span
                key={latestFeedback.id}
                className={`wake-delta-badge tnum shrink-0 font-mono text-[11px] font-extrabold ${
                  latestFeedback.wakeDelta > 0 ? 'text-[#126B56]' : 'text-[#C93A32]'
                }`}
              >
                {latestWakeDeltaText}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? '开启监护仪音效' : '静音监护仪音效'}
            title={muted ? '开启音效 (M)' : '静音 (M)'}
            className="pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border-[1.5px] border-[#1C2C3B]/25 bg-[#FAFBF8] text-[#1C2C3B]/80 hover:border-[#1C2C3B]/55 hover:text-[#1C2C3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#1C2C3B]/45" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#168067]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onExitClick}
            className={`pressable inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border-[1.5px] px-2.5 py-1 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C93A32] ${
              confirmExit
                ? 'border-[#C93A32] bg-[#C93A32] text-[#FAFBF8]'
                : 'border-[#1C2C3B]/25 bg-[#FAFBF8] text-[#1C2C3B]/82 hover:border-[#1C2C3B]/55 hover:text-[#1C2C3B]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{confirmExit ? '确认?' : '重开'}</span>
          </button>
        </div>
      </div>

      {/* 单行 AI 养人进度赛道 */}
      <div
        aria-label={`AI 养人进度 ${aiProgress}%`}
        className="flex h-[24px] items-center gap-2 px-3 pb-1.5 font-mono text-[11px]"
      >
        <span className="inline-flex shrink-0 items-center gap-1 font-extrabold text-[#1C2C3B]/78">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full transition-transform duration-150 ${
              isAiImpacted
                ? 'scale-125 bg-[#C98618] shadow-[0_0_8px_#C98618]'
                : 'bg-[#1C2C3B]/25'
            }`}
          />
          AI
        </span>

        <div
          className={`relative h-2 flex-1 rounded-full border bg-[#D5E0D3] transition-colors ${
            isAiImpacted ? 'border-[#C98618]' : 'border-[#1C2C3B]/22'
          }`}
        >
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${aiProgress}%`,
              background: 'linear-gradient(90deg, #168067 0%, #C98618 100%)',
            }}
          />
          {[25, 50, 75].map((mark) => {
            const reached = aiProgress >= mark;
            return (
              <span
                key={mark}
                aria-hidden="true"
                style={{ left: `${mark}%` }}
                className={`pointer-events-none absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border transition-colors ${
                  reached
                    ? 'border-[#1C2C3B] bg-[#168067]'
                    : 'border-[#1C2C3B]/45 bg-[#FAFBF8]'
                }`}
              />
            );
          })}
        </div>

        <span className="tnum shrink-0 font-extrabold text-[#1C2C3B]">{aiProgress}%</span>

        {dailySeed ? (
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#C98618]/65 bg-[#FBF2DC] px-1.5 py-0 text-[10px] leading-4 font-extrabold text-[#8A5406]">
            <CalendarCheck2 className="h-2.5 w-2.5" aria-hidden="true" />
            同题
          </span>
        ) : null}
      </div>
    </header>
  );
}
