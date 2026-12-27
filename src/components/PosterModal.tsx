/**
 * 《大睡理论模拟器》V3.4 · 9:16 名画命运战报预览与导出弹窗（PosterModal）
 *
 * 极简要点：
 * 1. 彻底移除「隐藏具体本金」开关与状态标，释放大幅预览空间；
 * 2. 顶部微信长按引导 + 无遮挡高清 `<img>`（2× 1500×2668）+ 底部下载高清 PNG 与返回。
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Download, Smartphone, X } from 'lucide-react';
import type { SimulationSummary } from '../types/game';
import { getEffectiveWorldRegime } from '../data/worldRegimes';
import { getBodyForm } from '../data/bodyForms';
import { renderSleepPoster } from '../utils/posterCanvas';
import { playSound } from '../utils/soundEngine';

export interface PosterModalProps {
  open: boolean;
  onClose: () => void;
  summary: SimulationSummary;
  dailySeed?: string;
}

function isPointOutsideDialog(
  e: PointerEvent,
  dialog: HTMLDialogElement,
): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  );
}

export function PosterModal({
  open,
  onClose,
  summary,
  dailySeed,
}: PosterModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const regime = useMemo(
    () => getEffectiveWorldRegime(summary.worldRegime, summary),
    [summary],
  );
  const bodyForm = useMemo(() => getBodyForm(summary.bodyForm), [summary.bodyForm]);

  const [posterUrl, setPosterUrl] = useState<string>('');
  const [isRendering, setIsRendering] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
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

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setIsRendering(true);

    renderSleepPoster(summary, { dailySeed })
      .then((dataUrl) => {
        if (!cancelled) {
          setPosterUrl(dataUrl);
          setIsRendering(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsRendering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, summary, dailySeed]);

  useEffect(() => {
    if (!downloaded) return undefined;
    const timer = window.setTimeout(() => setDownloaded(false), 2200);
    return () => window.clearTimeout(timer);
  }, [downloaded]);

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (open) {
      onClose();
    }
  };

  const handleCloseClick = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      onClose();
    }
  };

  const handleDownload = () => {
    if (!posterUrl) return;
    playSound('paperSlide');
    const safeEndingSlug = summary.ending.id.replace(/_/g, '-');
    const safeRegimeSlug = summary.worldRegime.replace(/_/g, '-');
    const datePart = dailySeed?.trim() ? `-${dailySeed.trim()}` : '';
    const link = document.createElement('a');
    link.href = posterUrl;
    link.download = `big-sleep-${safeRegimeSlug}-${safeEndingSlug}${datePart}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloaded(true);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={[
        'm-auto w-[min(94vw,430px)] max-h-[94dvh] flex-col overflow-clip rounded-2xl',
        'border-[1.5px] border-[#1C2C3B] bg-[#EAF0E8] p-0 text-[#1C2C3B] shadow-[0_24px_64px_rgba(28,44,59,0.34),4px_4px_0_rgba(28,44,59,0.18)]',
        'open:flex overscroll-contain',
        '[&::backdrop]:bg-[#1C2C3B]/45 [&::backdrop]:backdrop-blur-sm [&::backdrop]:overflow-hidden [&::backdrop]:overscroll-contain',
      ].join(' ')}
    >
      {/* 顶部清爽标题栏 */}
      <header className="pt-safe flex items-center justify-between gap-2 border-b border-[#1C2C3B]/15 bg-[#DDE6DC] px-4 pt-[max(10px,env(safe-area-inset-top))] pb-2">
        <div className="min-w-0">
          <h1
            id={titleId}
            className="riso-serif truncate text-[15px] font-bold tracking-wide text-[#1C2C3B]"
          >
            命运战报图
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#1C2C3B]/76">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span aria-hidden="true">{regime.icon}</span>
              <span>{regime.shortBadge}</span>
            </span>
            <span className="text-[#1C2C3B]/30" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span aria-hidden="true">{bodyForm.icon}</span>
              <span>{bodyForm.shortName}</span>
            </span>
            {dailySeed ? (
              <>
                <span className="text-[#1C2C3B]/30" aria-hidden="true">
                  ·
                </span>
                <span className="tnum whitespace-nowrap font-mono text-[10.5px] font-bold text-[#8A5406]">
                  同题 {dailySeed.trim()}
                </span>
              </>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCloseClick}
          aria-label="关闭战报预览"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-[#1C2C3B]/20 bg-[#FAFBF8] text-[#1C2C3B]/75 transition-colors hover:bg-white hover:text-[#1C2C3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* 顶部微信长按引导微条 */}
      <div className="flex shrink-0 items-center justify-center gap-1.5 border-b border-[#168067]/20 bg-[#DCEBE4] px-3 py-1.5 text-[11.5px] font-bold text-[#0F5C4A]">
        <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>微信长按下方图片即可保存转发</span>
      </div>

      {/* 无遮挡 9:16 战报预览区 */}
      <div className="riso-scroller riso-scroll-shadows min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#D8E2D6] px-4 py-3">
        <div className="mx-auto w-full max-w-[300px]">
          <div className="overflow-hidden rounded-xl border-[1.5px] border-[#1C2C3B]/30 bg-[#EAF0E8] shadow-[4px_4px_0_rgba(28,44,59,0.18)]">
            {posterUrl ? (
              <img
                src={posterUrl}
                alt={`大睡理论命运战报：${regime.shortBadge} · ${summary.ending.title}`}
                width={750}
                height={1334}
                draggable={false}
                style={{ WebkitTouchCallout: 'default' }}
                className={[
                  'block h-auto w-full select-auto transition-opacity duration-150',
                  isRendering ? 'opacity-70' : 'opacity-100',
                ].join(' ')}
              />
            ) : (
              <div
                className="flex aspect-[750/1334] w-full flex-col items-center justify-center gap-2 bg-[#EAF0E8] px-4 text-center text-sm font-medium text-[#1C2C3B]/75"
                role="status"
              >
                <span className="riso-serif text-base font-bold text-[#1C2C3B]">
                  正在印制高清命运战报…
                </span>
                <span className="font-mono text-xs text-[#168067]">1500 × 2668 (2×)</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 底部清爽操作栏 */}
      <footer className="pb-safe flex items-center gap-2.5 border-t border-[#1C2C3B]/15 bg-[#DDE6DC] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={handleDownload}
          disabled={!posterUrl || isRendering}
          className="pressable inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#168067] px-4 py-2.5 text-[14px] font-bold text-[#FAFBF8] shadow-[2px_2px_0_rgba(28,44,59,0.18)] transition-colors hover:bg-[#13725B] active:bg-[#0F5C4A] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2C3B]"
        >
          {downloaded ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>已开始下载高清 PNG</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>下载高清 PNG 战报</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleCloseClick}
          className="pressable inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#1C2C3B]/28 bg-[#FAFBF8] px-4 py-2.5 text-[14px] font-bold text-[#1C2C3B] transition-colors hover:border-[#1C2C3B] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C98618]"
        >
          返回
        </button>

        <span className="sr-only" role="status" aria-live="polite">
          {downloaded ? '高清战报图片已开始下载' : ''}
        </span>
      </footer>
    </dialog>
  );
}
