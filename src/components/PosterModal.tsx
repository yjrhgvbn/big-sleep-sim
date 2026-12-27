/**
 * 《大睡理论》V5.0 · 9:16 单行本封面海报弹窗
 *
 * 支持即时切换「打码真实存款」重绘海报、长按保存（微信 H5 友好）与一键下载 PNG。
 */

import { useEffect, useRef, useState } from 'react';
import type { SimulationSummary } from '../types/game';
import { renderSleepPosterDataUrl } from '../utils/posterCanvas';
import { playSound } from '../utils/soundEngine';

interface PosterModalProps {
  open: boolean;
  summary: SimulationSummary;
  hideCash: boolean;
  onToggleHideCash: (next: boolean) => void;
  onClose: () => void;
}

export function PosterModal({
  open,
  summary,
  hideCash,
  onToggleHideCash,
  onClose,
}: PosterModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      document.body.style.overflow = 'hidden';
    } else if (dialog.open) {
      dialog.close();
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRendering(true);
    setErrorMsg(null);
    renderSleepPosterDataUrl(summary, { hideCash })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setRendering(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('封面生成失败，请重试');
          setRendering(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, summary, hideCash]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    playSound('stamp');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `big-sleep-${summary.ending.id}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <dialog
      ref={dialogRef}
      className="sleep-dialog"
      aria-label="单行本结案封面海报"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
    >
      <div className="flex flex-col max-h-[90dvh] bg-[#EAF0E8] text-[#142334]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#142334]/15 bg-[#FAFBF8]">
          <div>
            <h3 className="riso-serif text-base font-bold text-[#142334]">
              9:16 单行本结案封面
            </h3>
            <p className="text-xs text-[#4B5E6F]">微信内可长按图片直接存相册</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pressable min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#142334]/20 bg-[#EAF0E8] text-sm font-bold text-[#142334]"
            aria-label="关闭海报弹窗"
          >
            ✕
          </button>
        </div>

        {/* Poster preview */}
        <div className="flex-1 overflow-y-auto riso-scroller px-4 py-3 flex flex-col items-center">
          <div className="w-full max-w-[310px] aspect-[750/1334] rounded-xl overflow-hidden riso-ink-border bg-[#FAFBF8] flex items-center justify-center">
            {rendering ? (
              <div className="text-center px-4">
                <div className="text-2xl mb-2">🖨️</div>
                <p className="text-sm font-semibold text-[#142334]">正在印刷高清单行本封面…</p>
              </div>
            ) : errorMsg ? (
              <p className="text-sm text-[#C93A32] px-4 text-center">{errorMsg}</p>
            ) : dataUrl ? (
              <img
                src={dataUrl}
                alt={`《大睡理论》结案封面：${summary.ending.title}`}
                className="w-full h-full object-contain block"
              />
            ) : null}
          </div>
        </div>

        {/* Bottom controls: privacy toggle + download */}
        <div className="px-4 py-3 border-t border-[#142334]/15 bg-[#FAFBF8] space-y-2.5 pb-safe">
          <button
            type="button"
            onClick={() => {
              playSound('toggle');
              onToggleHideCash(!hideCash);
            }}
            className={`pressable w-full min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
              hideCash
                ? 'border-[#168067] bg-[#168067]/10 text-[#168067]'
                : 'border-[#142334]/20 bg-[#EAF0E8] text-[#142334]'
            }`}
          >
            <span>🙈 发朋友圈前打码真实存款</span>
            <span className="font-mono font-bold">{hideCash ? '已打码' : '显示金额'}</span>
          </button>

          <button
            type="button"
            disabled={!dataUrl || rendering}
            onClick={handleDownload}
            className="pressable w-full min-h-[46px] rounded-xl bg-[#168067] text-[#FAFBF8] font-bold text-sm riso-ink-border riso-shadow-sm disabled:opacity-50"
          >
            保存高清 PNG 封面图
          </button>
        </div>
      </div>
    </dialog>
  );
}
