/**
 * 《大睡理论模拟器》V4.1 · 底部大拇指操作栏（SimBottomDock）
 *
 * V4.1 极简重构：
 * - 配合 `h-dvh flex flex-col` 滚动故事流，改为常规 `shrink-0` 吸底栏（彻底免除 `pb-[104px]` 像素估算）；
 * - 移除冗余的「梦志弹窗按钮」与「下滑回看三键模式」：整局事件直接在中栏向上滚动浏览，主按钮更宽敞好按。
 */

import type { PointerEvent as ReactPointerEvent } from 'react';
import { Dices, FileText } from 'lucide-react';
import type { GameEvent } from '../../types/game';
import { getPlanAChoiceHint } from './simFormatters';

export interface SimBottomDockProps {
  isEnded: boolean;
  pendingChoice: GameEvent | null;
  quarterIndex: number;
  isHoldingSleep: boolean;
  /** 是否开启「自动选择」（开启后遇任何抉择自动 50/50 随缘选，按住可一路快进不停） */
  autoPick: boolean;
  activePreviewChoice: 0 | 1 | null;
  onFinishToResult: () => void;
  onChooseOption: (choiceIndex: 0 | 1) => void;
  onPreviewChoiceChange: (choiceIndex: 0 | 1 | null) => void;
  onTurnOverPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onTurnOverPointerEnd: (
    e: ReactPointerEvent<HTMLButtonElement>,
    cancelled: boolean,
  ) => void;
  onTurnOverClick: () => void;
  onToggleAutoPick: () => void;
}

export function SimBottomDock({
  isEnded,
  pendingChoice,
  quarterIndex,
  isHoldingSleep,
  autoPick,
  activePreviewChoice,
  onFinishToResult,
  onChooseOption,
  onPreviewChoiceChange,
  onTurnOverPointerDown,
  onTurnOverPointerEnd,
  onTurnOverClick,
  onToggleAutoPick,
}: SimBottomDockProps) {
  const getChoiceButtonStyle = (idx: 0 | 1) => {
    const isActive = activePreviewChoice === idx;
    if (!isActive) {
      return 'border-[#1C2C3B]/32 bg-[#FAFBF8] text-[#1C2C3B] shadow-[2px_2px_0_rgba(28,44,59,0.1)] hover:border-[#1C2C3B]';
    }
    if (idx === 0) {
      return 'border-[#168067] bg-[#E3F1EC] text-[#1C2C3B] shadow-[2px_2px_0_rgba(22,128,103,0.22)]';
    }
    return pendingChoice?.category === 'fomo'
      ? 'border-[#C93A32] bg-[#FBE7E4] text-[#1C2C3B] shadow-[2px_2px_0_rgba(201,58,50,0.22)]'
      : 'border-[#C98618] bg-[#FBF2DC] text-[#1C2C3B] shadow-[2px_2px_0_rgba(201,134,24,0.22)]';
  };

  return (
    <footer className="z-30 shrink-0 border-t-[1.5px] border-[#1C2C3B]/18 bg-[#EAF0E8]/96 text-[#1C2C3B] backdrop-blur-sm">
      <div className="mx-auto max-w-[460px] px-3.5 pt-2 pb-safe">
        {isEnded ? (
          <button
            type="button"
            onClick={onFinishToResult}
            className="pressable riso-serif flex h-[56px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#22384A] px-4 py-2 text-[15px] font-extrabold text-[#FAFBF8] shadow-[3px_3px_0_rgba(28,44,59,0.22)] hover:bg-[#192B3A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            <FileText className="h-4.5 w-4.5" aria-hidden="true" />
            <span>打印休眠体检结案书 →</span>
          </button>
        ) : pendingChoice && pendingChoice.choices ? (
          <div
            role="group"
            aria-label="选择梦境决策"
            className="grid grid-cols-2 gap-2"
          >
            {pendingChoice.choices.map((choice, idx) => {
              const choiceIdx = idx as 0 | 1;
              const hint = getPlanAChoiceHint(choice);
              return (
                <button
                  key={choice.label}
                  type="button"
                  onClick={() => onChooseOption(choiceIdx)}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'touch') {
                      onPreviewChoiceChange(choiceIdx);
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== 'touch') {
                      onPreviewChoiceChange(
                        activePreviewChoice === choiceIdx ? null : activePreviewChoice,
                      );
                    }
                  }}
                  onFocus={() => onPreviewChoiceChange(choiceIdx)}
                  onBlur={() =>
                    onPreviewChoiceChange(
                      activePreviewChoice === choiceIdx ? null : activePreviewChoice,
                    )
                  }
                  className={`pressable flex h-[56px] flex-col justify-center rounded-xl border-[1.5px] px-2.5 py-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C98618] ${getChoiceButtonStyle(
                    choiceIdx,
                  )}`}
                >
                  <div className="flex items-start gap-1 text-[11.5px] leading-[1.3] font-bold text-[#1C2C3B]">
                    <span className="shrink-0 font-mono font-extrabold text-[#9A6208]">
                      {choiceIdx === 0 ? '← A' : 'B →'}
                    </span>
                    <span className="line-clamp-2 min-w-0 flex-1">{choice.label}</span>
                  </div>
                  {hint ? (
                    <p
                      className={`mt-0.5 truncate text-[10px] leading-tight font-bold ${hint.toneClass}`}
                    >
                      {hint.text}
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-role="advance"
              onPointerDown={onTurnOverPointerDown}
              onPointerUp={(e) => onTurnOverPointerEnd(e, false)}
              onPointerCancel={(e) => onTurnOverPointerEnd(e, true)}
              onLostPointerCapture={(e) => onTurnOverPointerEnd(e, true)}
              onClick={onTurnOverClick}
              onContextMenu={(e) => e.preventDefault()}
              style={{
                touchAction: 'manipulation',
                WebkitTouchCallout: 'none',
                WebkitUserSelect: 'none',
                userSelect: 'none',
              }}
              className={`no-callout pressable relative flex h-[56px] flex-1 items-center justify-center overflow-hidden rounded-xl border-[1.5px] px-3 py-2 text-sm font-extrabold shadow-[2.5px_2.5px_0_rgba(28,44,59,0.18)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2C3B] ${
                isHoldingSleep
                  ? 'border-[#1C2C3B] bg-[#E5A73B] text-[#1C2C3B]'
                  : 'border-[#1C2C3B] bg-[#168067] text-[#FAFBF8] hover:bg-[#13725B]'
              }`}
            >
              {isHoldingSleep ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 animate-pulse bg-[#FAFBF8]/25"
                />
              ) : null}
              <span className="riso-serif relative z-10 whitespace-nowrap tracking-wide">
                {isHoldingSleep
                  ? autoPick
                    ? '随缘狂睡中 · 松手停'
                    : '深度蓄力中 · 松手停'
                  : quarterIndex === 0
                    ? '翻身入眠 · 开启首月'
                    : autoPick
                      ? '轻点随机 · 按住狂睡'
                      : '轻点翻身 · 按住深睡'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleAutoPick}
              aria-pressed={autoPick}
              title={
                autoPick
                  ? '自动选择已开启：遇抉择随机替你选，按住可一路快进不停'
                  : '开启自动选择：遇抉择随机替你选，按住可一路快进不停'
              }
              className={`pressable inline-flex h-[56px] shrink-0 items-center justify-center gap-1 rounded-xl border-[1.5px] px-3 py-2 text-xs font-bold shadow-[1.5px_1.5px_0_rgba(28,44,59,0.08)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067] ${
                autoPick
                  ? 'border-[#168067] bg-[#E3F1EC] text-[#0F5C4A]'
                  : 'border-[#1C2C3B]/28 bg-[#FAFBF8] text-[#1C2C3B]/80 hover:border-[#1C2C3B] hover:text-[#1C2C3B]'
              }`}
            >
              <Dices className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{autoPick ? '自动选·开' : '自动选择'}</span>
            </button>
          </div>
        )}

        {/* 桌面端轻量快捷键提示条（手机端严格隐藏，零竖屏高度开销） */}
        <p className="desktop-kbd-hint mt-1.5 items-center justify-center gap-2 font-mono text-[10.5px] text-[#1C2C3B]/55">
          {pendingChoice ? (
            <>
              <span>← / A 左选</span>
              <span aria-hidden="true">·</span>
              <span>→ / B 右选</span>
              <span aria-hidden="true">·</span>
              <span>D 档案</span>
            </>
          ) : isEnded ? (
            <>
              <span>空格 / Enter 打印结案书</span>
              <span aria-hidden="true">·</span>
              <span>向上滚可重温整局</span>
            </>
          ) : (
            <>
              <span>空格 翻身</span>
              <span aria-hidden="true">·</span>
              <span>D 档案</span>
              <span aria-hidden="true">·</span>
              <span>M 静音</span>
            </>
          )}
        </p>
      </div>
    </footer>
  );
}
