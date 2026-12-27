/**
 * 《大睡理论模拟器》单入口实时休眠档案抽屉（SimDossierDrawer）
 *
 * 三段式小白极简信息架构：
 * 1. 外面世道（风向与规则，零机械轴分）
 * 2. 我的状态（身份 / 理财 / 存在感三档 / 焦虑警戒 / 人话生效标签）
 * 3. 搬家换地方（12 个月冷却与费用）
 */

import { useEffect, type RefObject } from 'react';
import { Lock, MapPin, Radar, X } from 'lucide-react';
import type {
  BodyFormPreset,
  GameEvent,
  InvestStylePreset,
  LivingTierId,
  LivingTierPreset,
  SimState,
  StartingTalent,
  WorldRegimePreset,
} from '../../types/game';
import {
  LIVING_TIERS,
  RELOCATION_COOLDOWN_MONTHS,
  type getVisibilityMeta,
} from '../../engine/presets';
import { canRelocate } from '../../engine/simulator';
import {
  describeMarketWind,
  describeRealityMood,
  formatBuffEffectSummary,
  getBuffRemainingMonths,
} from './simFormatters';

type VisibilityMeta = ReturnType<typeof getVisibilityMeta>;

export interface SimDossierDrawerProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  simState: SimState;
  currentMonthLabel: string;
  locationPreset: LivingTierPreset;
  bodyFormPreset: BodyFormPreset;
  investPreset: InvestStylePreset;
  startingTalent?: StartingTalent;
  regimePreset: WorldRegimePreset;
  visibilityMeta: VisibilityMeta;
  isRegimeImminent: boolean;
  polarizationRatio: number;
  relocationCooldownRemaining: number;
  pendingChoice: GameEvent | null;
  onClose: () => void;
  onRelocate: (target: LivingTierId) => void;
}

export function SimDossierDrawer({
  dialogRef,
  simState,
  currentMonthLabel,
  locationPreset,
  bodyFormPreset,
  investPreset,
  startingTalent,
  regimePreset,
  visibilityMeta,
  isRegimeImminent,
  polarizationRatio,
  relocationCooldownRemaining,
  pendingChoice,
  onClose,
  onRelocate,
}: SimDossierDrawerProps) {
  const overworkCount = simState.overworkCount ?? 0;

  // 兼容尚不支持原生 <dialog closedby="any"> 的浏览器：严格校验点击坐标在对话框内容框外才触发轻触关闭，防止内侧滚动拖出误关
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof HTMLDialogElement === 'undefined') return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const handleLightDismiss = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const insideContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!insideContent) {
        dialog.close();
      }
    };

    dialog.addEventListener('click', handleLightDismiss);
    return () => {
      dialog.removeEventListener('click', handleLightDismiss);
    };
  }, [dialogRef]);

  const handleCloseClick = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    } else {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="实时休眠档案抽屉"
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="sleep-dialog riso-paper riso-ink-border text-[#142334]"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b-[1.5px] border-[#142334]/20 bg-[#DDE6DC] px-4 py-2.5">
        <div className="min-w-0">
          <h2 className="riso-serif flex items-center gap-1.5 text-[15px] font-extrabold text-[#142334]">
            <Radar className="h-4 w-4 shrink-0 text-[#168067]" aria-hidden="true" />
            <span>实时休眠档案</span>
          </h2>
          <p className="tnum truncate font-mono text-[11px] text-[#142334]/70">
            {currentMonthLabel} · {locationPreset.shortName} · {bodyFormPreset.name} ·{' '}
            {regimePreset.shortBadge}
          </p>
        </div>
        <button
          type="button"
          onClick={handleCloseClick}
          aria-label="关闭实时休眠档案抽屉"
          className="pressable inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#142334]/25 bg-[#EAF0E8] text-[#142334] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* 纵向滚动区（使用定制细窄滚动条 + 滚动投影提示） */}
      <div className="riso-scroller riso-scroll-shadows min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
        {/* 1. 外面世道 */}
        <section className="space-y-2 rounded-xl border border-[#142334]/20 bg-[#F4F7F2] p-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h3 className="riso-serif whitespace-nowrap text-xs font-extrabold text-[#142334]">
              外面世道
            </h3>
            <span className="tnum whitespace-nowrap rounded border border-[#142334]/20 bg-[#DDE6DC] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#142334]">
              {regimePreset.icon} {regimePreset.shortBadge}
            </span>
          </div>

          {simState.worldRegime === 'model_wars' ? (
            (() => {
              const marketWind = describeMarketWind(simState.worldIndices.marketAxis);
              const realityMood = describeRealityMood(simState.worldIndices.realityAxis);
              return (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1.5 text-[10.5px]">
                    <span className={`rounded border px-2 py-0.5 font-bold ${marketWind.toneClass}`}>
                      AI风向：{marketWind.label}
                    </span>
                    <span className={`rounded border px-2 py-0.5 font-bold ${realityMood.toneClass}`}>
                      街面气氛：{realityMood.label}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] leading-snug font-medium ${
                      isRegimeImminent ? 'font-bold text-[#A91F19]' : 'text-[#142334]/72'
                    }`}
                  >
                    {isRegimeImminent
                      ? '⚡ 世道随时可能大变天，马上见分晓。'
                      : polarizationRatio >= 0.4
                        ? '街面风声已经开始倾斜，你的选择正悄悄决定未来。'
                        : '各大厂还在撒钱抢人，你每次站队都在悄悄影响以后谁一家独大。'}
                  </p>
                </div>
              );
            })()
          ) : (
            <div className="space-y-1.5">
              <p className="text-[11.5px] leading-relaxed text-[#142334]/82">
                {regimePreset.headlineLead}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {regimePreset.ruleChips.map((chip) => (
                  <span
                    key={chip}
                    className="whitespace-nowrap rounded border border-[#142334]/18 bg-[#EAF0E8] px-1.5 py-0.5 text-[10.5px] font-bold text-[#142334]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 隐藏街巷异象诗意显影（<15 严格 0 DOM 剧透） */}
          {simState.worldIndices.anomaly >= 65 ? (
            <div className="rounded-lg border border-[#694BB8]/55 bg-[#EAE4F7] px-2.5 py-1.5 text-[11px] leading-snug font-bold text-[#4C348F]">
              ✦ 窗外万籁俱寂，仿佛有地球之外的目光落了下来
            </div>
          ) : simState.worldIndices.anomaly >= 40 ? (
            <div className="rounded-lg border border-[#0B5368]/45 bg-[#0E7490]/14 px-2.5 py-1.5 text-[10.5px] leading-snug font-bold text-[#0B4F64]">
              窗外夜空偶现极淡的青色光痕，钟表似慢了半拍
            </div>
          ) : simState.worldIndices.anomaly >= 15 ? (
            <p className="text-center text-[10.5px] tracking-wide text-[#142334]/50">
              ··· 深夜偶有说不清来处的微弱嗡鸣 ···
            </p>
          ) : null}
        </section>

        {/* 2. 我的状态 */}
        <section className="space-y-2 rounded-xl border border-[#142334]/20 bg-[#F4F7F2] p-3">
          <h3 className="riso-serif text-xs font-extrabold text-[#142334]">我的状态</h3>

          <div className="space-y-1.5 text-[11px]">
            {startingTalent ? (
              <div className="rounded-lg border border-[#168067]/38 bg-[#E4F2EC] px-2.5 py-1.5">
                <span className="font-extrabold text-[#0F5C4A]">
                  睡前天赋：{startingTalent.icon} {startingTalent.name}
                </span>
                <p className="mt-0.5 text-[10.5px] leading-snug text-[#142334]/80">
                  {startingTalent.summary}
                </p>
              </div>
            ) : null}

            <div className="rounded-lg border border-[#168067]/30 bg-[#168067]/8 px-2.5 py-1.5">
              <span className="font-extrabold text-[#126B56]">
                {bodyFormPreset.icon} {bodyFormPreset.name}
              </span>
              <p className="mt-0.5 text-[10.5px] leading-snug text-[#142334]/78">
                {bodyFormPreset.passiveDesc}
              </p>
            </div>

            <div className="rounded-lg border border-[#CE8D1C]/35 bg-[#CE8D1C]/10 px-2.5 py-1.5">
              <span className="font-bold text-[#8F5D0A]">{investPreset.name}</span>
              <p className="mt-0.5 text-[10.5px] leading-snug text-[#142334]/78">
                {investPreset.passiveDesc}
              </p>
            </div>

            <div className="rounded-lg border border-[#142334]/15 bg-[#EAF0E8] px-2.5 py-1.5">
              <span className="font-bold text-[#142334]">
                存在感：{visibilityMeta.icon} {visibilityMeta.label}
              </span>
              <p className="mt-0.5 text-[10.5px] leading-snug text-[#142334]/72">
                {visibilityMeta.desc}
              </p>
            </div>

            {simState.fomoCount > 0 ? (
              <div className="rounded-lg border border-[#CC342D]/45 bg-[#CC342D]/10 px-2.5 py-1.5 text-[10.5px] font-bold text-[#B4251E]">
                ⚠️ 焦虑踩坑 {simState.fomoCount}/3 · 满 3 次会心态崩盘提前出局
              </div>
            ) : null}

            {overworkCount > 0 ? (
              <div className="rounded-lg border border-[#CC342D]/45 bg-[#CC342D]/10 px-2.5 py-1.5 text-[10.5px] font-bold text-[#B4251E]">
                🩺 过劳预警 {overworkCount}/4 · 满 4 次会熬夜进急诊提前出局
              </div>
            ) : null}
          </div>

          {simState.buffs.length > 0 ? (
            <div className="space-y-1.5 border-t border-dashed border-[#142334]/15 pt-2">
              <div className="text-[10.5px] font-bold text-[#142334]/70">当前生效状态</div>
              <div className="space-y-1">
                {simState.buffs.map((buff) => {
                  const kind = buff.kind ?? 'buff';
                  const isCurse =
                    kind === 'curse' ||
                    (buff.expenseMult !== undefined && buff.expenseMult > 1.02) ||
                    (buff.aiGainMult !== undefined && buff.aiGainMult < 0.7);
                  const tone = isCurse
                    ? 'border-[#CC342D]/45 bg-[#CC342D]/10 text-[#B4251E]'
                    : kind === 'contract'
                      ? 'border-[#CE8D1C]/50 bg-[#CE8D1C]/12 text-[#8F5D0A]'
                      : 'border-[#168067]/40 bg-[#168067]/10 text-[#126B56]';
                  const effectText = formatBuffEffectSummary(buff);
                  const remMonths = getBuffRemainingMonths(buff);
                  return (
                    <div
                      key={buff.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1 text-[10.5px] ${tone}`}
                    >
                      <span className="font-bold">
                        {buff.label}
                        {remMonths !== undefined ? `（剩 ${remMonths} 个月）` : ''}
                      </span>
                      {effectText ? (
                        <span className="tnum shrink-0 font-mono text-[10px] font-semibold opacity-90">
                          {effectText}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>

        {/* 3. 搬家换地方 */}
        <section className="space-y-2 rounded-xl border border-[#142334]/20 bg-[#F4F7F2] p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="riso-serif flex items-center gap-1 text-xs font-extrabold text-[#142334]">
              <MapPin className="h-3.5 w-3.5 text-[#168067]" aria-hidden="true" />
              <span>搬家换地方</span>
            </h3>
            <span className="tnum font-mono text-[10.5px] font-bold text-[#142334]/65">
              {relocationCooldownRemaining > 0
                ? `冷却 ${RELOCATION_COOLDOWN_MONTHS} 个月 · 还差 ${relocationCooldownRemaining} 个月`
                : `冷却 ${RELOCATION_COOLDOWN_MONTHS} 个月 · 可搬家`}
            </span>
          </div>

          {pendingChoice ? (
            <p className="rounded bg-[#CE8D1C]/15 px-2 py-1 text-[11px] font-semibold text-[#8F5D0A]">
              当前存在待决梦境卡，请先完成抉择后再办理搬家。
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            {LIVING_TIERS.map((loc) => {
              const isCurrent = simState.livingTier === loc.id;
              const check = canRelocate(simState, loc.id);
              const isLockedSecret =
                Boolean(loc.unlockable) && !simState.unlockedLocations.includes(loc.id);
              const disabled =
                isCurrent ||
                !check.ok ||
                Boolean(pendingChoice) ||
                simState.status !== 'running';

              return (
                <button
                  key={loc.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onRelocate(loc.id)}
                  className={`pressable flex min-h-[76px] flex-col justify-between rounded-xl border p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067] ${
                    isCurrent
                      ? 'border-[#168067] bg-[#168067]/12 text-[#142334]'
                      : disabled
                        ? 'border-[#142334]/15 bg-[#DDE6DC]/65 text-[#142334]/55'
                        : 'cursor-pointer border-[#142334]/30 bg-white text-[#142334] hover:border-[#168067]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11.5px] font-extrabold">
                      {loc.icon} {loc.shortName}
                    </span>
                    {isCurrent ? (
                      <span className="shrink-0 rounded bg-[#168067] px-1 py-0 text-[9.5px] font-bold text-white">
                        当前
                      </span>
                    ) : isLockedSecret ? (
                      <Lock className="h-3 w-3 shrink-0 opacity-65" aria-hidden="true" />
                    ) : (
                      <span className="tnum shrink-0 font-mono text-[10px] font-bold text-[#142334]/70">
                        ¥{(loc.defaultMonthlyExpense / 1000).toFixed(1)}k
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-1 text-[10px] font-semibold text-[#142334]/75">
                    {loc.passiveTitle}
                  </p>

                  <span
                    className={`tnum line-clamp-1 font-mono text-[10px] font-bold ${
                      isCurrent
                        ? 'text-[#126B56]'
                        : check.ok && !pendingChoice
                          ? 'text-[#168067]'
                          : 'text-[#142334]/55'
                    }`}
                  >
                    {isCurrent
                      ? '当前住处'
                      : check.ok
                        ? `搬家 ¥${check.fee.toLocaleString()}`
                        : check.reason}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </dialog>
  );
}
