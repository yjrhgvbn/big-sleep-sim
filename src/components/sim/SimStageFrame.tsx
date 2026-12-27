/**
 * 《大睡理论模拟器》V4.1 · 护眼日间实体仪器休眠舱舞台框架（SimStageFrame）
 *
 * V4.1 视觉与信息架构升级：
 * - 100% 满宽浅纸顶栏时代电报条；
 * - 下方与首页严格同步 `.stage-frame-ratio`，拆分为 `67%` 45° 等轴测绘本观察窗 + `33%` 实体双胶囊仪表台；
 * - 右侧 33% 直接整合「存款胶囊 + 月耗胶囊 + 1 行灵动状态纸条 + >=44px 实体档案按键」，
 *   彻底淘汰独立 `SimVitalStrip` 行与失效心电图，在 `390×660` 竖屏为下方滚动故事流净省 ~58px 黄金阅读区。
 */

import type {
  BodyFormPreset,
  LivingTierPreset,
  SimState,
  StartingTalent,
  WorldRegimePreset,
} from '../../types/game';
import {
  isDoubaoUprisingRevealed,
  type EffectiveRegimeContext,
} from '../../data/worldRegimes';
import { stageInputFromSimState } from '../../stage/types';
import { DoodleStage } from '../DoodleStage';
import type { ChoiceImpactPreview } from '../DreamCardDeck';
import {
  COMPACT_FORM_NAME,
  COMPACT_LOC_NAME,
  formatCashDisplay,
  formatExpenseCompact,
  type HudCashFloatState,
  type StageMood,
} from './simFormatters';

export interface StageStatusPill {
  label: string;
  borderClass: string;
}

export interface StageWorldPill {
  id: string;
  label: string;
  toneClass: string;
}

export interface SimStageFrameProps {
  simState: SimState;
  stageMood: StageMood;
  isCruising: boolean;
  regimePreset: WorldRegimePreset;
  regimeTicker: string;
  regimeCtx?: EffectiveRegimeContext;
  isRegimeImminent: boolean;
  locationPreset: LivingTierPreset;
  bodyFormPreset: BodyFormPreset;
  startingTalent?: StartingTalent;
  cashPercent: number;
  effectiveMonthlyExpense: number;
  deflationStage: 0 | 1 | 2 | 3;
  hasExpenseBuff: boolean;
  expenseBuffPercentDelta: number;
  isExpenseBuffSaving: boolean;
  isExpenseBuffPenalty: boolean;
  activeImpact: ChoiceImpactPreview | null;
  pulseKind: 'trauma' | 'positive' | null;
  stageStatusPill: StageStatusPill | null;
  stageWorldPills: StageWorldPill[];
  hudCashFloat: HudCashFloatState | null;
  stageEventPulse: 'positive' | 'trauma' | 'regime' | null;
  onOpenDossier: () => void;
}

function getTalentExpenseSubLabel(talent?: StartingTalent): string | null {
  if (!talent) return null;
  if (talent.expenseMult !== undefined && Math.abs(talent.expenseMult - 1) >= 0.01) {
    const pct = Math.round((talent.expenseMult - 1) * 100);
    return `天赋${pct > 0 ? `+${pct}%` : `${pct}%`}`;
  }
  if (talent.permExpenseDelta !== undefined && talent.permExpenseDelta !== 0) {
    return `天赋${talent.permExpenseDelta > 0 ? `+¥${talent.permExpenseDelta}` : `-¥${Math.abs(talent.permExpenseDelta)}`}`;
  }
  return null;
}

export function SimStageFrame({
  simState,
  stageMood,
  isCruising,
  regimePreset,
  regimeTicker,
  regimeCtx,
  isRegimeImminent,
  locationPreset,
  bodyFormPreset,
  startingTalent,
  cashPercent,
  effectiveMonthlyExpense,
  deflationStage,
  hasExpenseBuff,
  expenseBuffPercentDelta,
  isExpenseBuffSaving,
  isExpenseBuffPenalty,
  activeImpact,
  pulseKind,
  stageStatusPill,
  stageWorldPills,
  hudCashFloat,
  stageEventPulse,
  onOpenDossier,
}: SimStageFrameProps) {
  const isCashLow =
    simState.status === 'running' &&
    simState.cash > 0 &&
    simState.cash <= effectiveMonthlyExpense * 6;
  const overworkCount = simState.overworkCount ?? 0;
  const hasRiskAlert =
    isCashLow || simState.fomoCount >= 2 || overworkCount >= 3;
  const isAlert = hasRiskAlert || stageEventPulse === 'trauma';
  const isRegimeTwistPulse =
    stageEventPulse === 'regime' &&
    isDoubaoUprisingRevealed(simState.worldRegime, regimeCtx ?? simState.arcs);

  // 压缩常规收支浮标为 33% 窄栏免截断格式（如 “理+1.1k 耗-2k”）
  const compactCashText = hudCashFloat
    ? hudCashFloat.text
        .replace(/^1个月 · /, '')
        .replace(/^(\d+)个月 · /, '$1月 ')
        .replace(/理财/g, '理')
        .replace(/生活/g, '耗')
        .replace(/¥/g, '')
        .replace(/ · /g, ' ')
    : '';

  const talentExpenseLabel = getTalentExpenseSubLabel(startingTalent);
  const expenseSubText = hasExpenseBuff
    ? `标签${expenseBuffPercentDelta > 0 ? `+${expenseBuffPercentDelta}%` : `${expenseBuffPercentDelta}%`}`
    : deflationStage > 0
      ? `物价降${deflationStage}档`
      : talentExpenseLabel ?? '常规速率';

  const warningCount =
    (simState.fomoCount > 0 ? 1 : 0) + (overworkCount > 0 ? 1 : 0);
  const dossierBadgeCount = simState.buffs.length + warningCount;

  // 单行灵动纸条优先级：刹停/警报 > 过月收支拆账 > 首个生效 Buff > 睡前天赋 > 地点被动
  const renderDynamicTickerStrip = () => {
    if (stageStatusPill) {
      return (
        <span
          title={stageStatusPill.label}
          className={`inline-flex h-[22px] w-full items-center gap-1 truncate rounded border px-1.5 font-mono text-[8.5px] leading-none font-bold ${stageStatusPill.borderClass}`}
        >
          {isCruising ? (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#168067]"
            />
          ) : null}
          <span className="truncate">{stageStatusPill.label}</span>
        </span>
      );
    }

    if (hudCashFloat) {
      return (
        <span
          key={hudCashFloat.id}
          title={hudCashFloat.text}
          aria-hidden="true"
          className={`wake-delta-badge tnum inline-flex h-[22px] w-full items-center truncate rounded border px-1.5 font-mono text-[8.5px] leading-none font-extrabold ${
            hudCashFloat.tone === 'positive'
              ? 'border-[#168067]/50 bg-[#E1F1EB] text-[#0F5C4A]'
              : hudCashFloat.tone === 'negative'
                ? 'border-[#C93A32]/45 bg-[#F8E4E1] text-[#A8241C]'
                : 'border-[#1C2C3B]/20 bg-[#FAFBF8] text-[#1C2C3B]/80'
          }`}
        >
          <span className="truncate">{compactCashText}</span>
        </span>
      );
    }

    if (simState.fomoCount >= 2) {
      return (
        <span
          title={`焦虑踩坑 ${simState.fomoCount}/3，满 3 次会心态崩盘`}
          className="inline-flex h-[22px] w-full items-center truncate rounded border border-[#C93A32]/60 bg-[#FBE7E4] px-1.5 font-mono text-[8.5px] leading-none font-extrabold text-[#A8241C]"
        >
          ⚠️ 焦虑 {simState.fomoCount}/3
        </span>
      );
    }

    if (overworkCount >= 2) {
      return (
        <span
          title={`过劳预警 ${overworkCount}/4，满 4 次会熬夜进急诊`}
          className="inline-flex h-[22px] w-full items-center truncate rounded border border-[#C93A32]/60 bg-[#FBE7E4] px-1.5 font-mono text-[8.5px] leading-none font-extrabold text-[#A8241C]"
        >
          🩺 过劳 {overworkCount}/4
        </span>
      );
    }

    if (stageWorldPills[0]) {
      return (
        <span
          title={stageWorldPills[0].label}
          className={`inline-flex h-[22px] w-full items-center truncate rounded border bg-[#FAFBF8]/92 px-1.5 font-mono text-[8.5px] leading-none font-bold ${stageWorldPills[0].toneClass}`}
        >
          <span className="truncate">{stageWorldPills[0].label}</span>
        </span>
      );
    }

    if (startingTalent) {
      return (
        <span
          title={`${startingTalent.name}：${startingTalent.summary}`}
          className="inline-flex h-[22px] w-full items-center gap-1 truncate rounded border border-[#168067]/30 bg-[#E8F2EC]/85 px-1.5 font-mono text-[8.5px] leading-none font-bold text-[#0F5C4A]"
        >
          <span aria-hidden="true" className="shrink-0">
            {startingTalent.icon}
          </span>
          <span className="truncate">{startingTalent.name}</span>
        </span>
      );
    }

    return (
      <span
        title={`${locationPreset.shortName}：${locationPreset.passiveTitle}`}
        className="inline-flex h-[22px] w-full items-center truncate rounded border border-[#1C2C3B]/15 bg-[#FAFBF8]/78 px-1.5 font-mono text-[8.5px] leading-none font-semibold text-[#1C2C3B]/72"
      >
        <span className="truncate">{locationPreset.passiveTitle}</span>
      </span>
    );
  };

  return (
    <section
      aria-label="休眠舱实景舞台与核心生存仪表"
      className={`relative flex w-full shrink-0 flex-col rounded-xl border-[1.5px] bg-[#EEF1E8] shadow-[2.5px_2.5px_0_rgba(28,44,59,0.13)] transition-colors ${
        isAlert || isRegimeTwistPulse
          ? 'border-[#C93A32]'
          : stageEventPulse === 'regime'
            ? 'border-[#C98618]'
            : stageEventPulse === 'positive'
              ? 'border-[#168067]'
              : 'border-[#1C2C3B]'
      }`}
    >
      {/* 1. 100% 满宽护眼档案纸电报条（点击直达休眠档案看世道规则） */}
      <button
        type="button"
        onClick={onOpenDossier}
        aria-label={`${regimePreset.shortBadge}，${regimeTicker}，查看外面世道规则与休眠档案`}
        title="查看外面世道规则与休眠档案 (D)"
        className={`relative z-10 flex h-[26px] w-full shrink-0 cursor-pointer items-center gap-1.5 rounded-t-[10.5px] border-b-[1.5px] px-2 text-left text-[10.5px] transition-colors [@media(pointer:coarse)]:before:pointer-events-auto [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:inset-x-0 [@media(pointer:coarse)]:before:top-0 [@media(pointer:coarse)]:before:-bottom-4 [@media(pointer:coarse)]:before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#168067] ${
          isAlert || isRegimeTwistPulse
            ? 'border-[#C93A32] bg-[#F5E0DA] text-[#6B1A16]'
            : stageEventPulse === 'regime' || activeImpact?.worldShift
              ? 'border-[#C98618] bg-[#FBF2DC] text-[#1C2C3B]'
              : 'border-[#1C2C3B] bg-[#E9EFE6] text-[#1C2C3B] hover:bg-[#E1EAE0]'
        }`}
      >
        <span
          key={
            stageEventPulse === 'regime'
              ? `pop-${regimePreset.shortBadge}`
              : regimePreset.shortBadge
          }
          className={`inline-flex shrink-0 items-center gap-0.5 rounded border px-1.5 py-0 font-bold ${
            stageEventPulse === 'regime' ? 'animate-regime-pop' : ''
          }`}
          style={{
            backgroundColor: `${regimePreset.accentColor}22`,
            borderColor: `${regimePreset.accentColor}66`,
            color: isAlert ? '#6B1A16' : '#1C2C3B',
          }}
        >
          <span aria-hidden="true">{regimePreset.icon}</span>
          <span>{regimePreset.shortBadge}</span>
        </span>

        {isRegimeImminent ? (
          <span className="inline-flex shrink-0 animate-pulse items-center rounded border border-[#C98618]/80 bg-[#C98618]/20 px-1 py-0 font-mono text-[9.5px] font-extrabold text-[#7C4B04]">
            ⚡世道将变
          </span>
        ) : null}

        <span className="min-w-0 flex-1 truncate font-medium opacity-90">
          {regimeTicker}
        </span>

        <span
          aria-hidden="true"
          className="shrink-0 font-mono text-[10.5px] font-bold opacity-55"
        >
          ›
        </span>
      </button>

      {/* 2. 主观察框：67% 45° 等轴测绘本观察窗 + 33% 存款/月耗实体仪表盘 */}
      <div className="stage-frame-ratio grid w-full grid-cols-[67%_33%] overflow-hidden rounded-b-[10.5px]">
        {/* 左 67%：100% 零遮挡 45° 等轴测绘本舞台 */}
        <div
          className={`relative h-full w-full overflow-hidden border-r-[1.5px] bg-[#EBF1E8] ${
            isAlert ? 'border-[#C93A32]' : 'border-[#1C2C3B]'
          }`}
        >
          <DoodleStage
            input={{
              ...stageInputFromSimState(simState, {
                year: simState.year,
                month: simState.month,
                mood: stageMood,
                nightMode: false,
                isCruising,
                compact: true,
              }),
              nickname: simState.config.nickname,
            }}
            bodyForm={simState.bodyForm}
            worldRegime={simState.worldRegime}
            visibility={simState.visibility}
            anomaly={simState.worldIndices.anomaly}
            month={simState.month}
            compact={true}
            regimeCtx={regimeCtx}
            eventPulse={stageEventPulse}
            className="h-full w-full"
          />
        </div>

        {/* 右 33%：存款胶囊 + 月耗胶囊 + 1 行灵动状态纸条 + 档案按钮 */}
        <div className="riso-panel-lined flex h-full min-w-0 flex-col justify-between gap-1 p-1.5">
          {/* 2A. 存款胶囊 */}
          <div
            aria-label={`当前存款 ${formatCashDisplay(simState.cash)}`}
            className={`rounded-md border-[1.5px] px-1.5 py-1 shadow-[1px_1px_0_rgba(28,44,59,0.08)] transition-colors ${
              pulseKind === 'trauma'
                ? 'hud-trauma-shake'
                : pulseKind === 'positive'
                  ? 'hud-positive-pulse'
                  : ''
            } ${
              activeImpact?.cash
                ? 'border-[#C98618] bg-[#FBF4E2]'
                : isCashLow || pulseKind === 'trauma'
                  ? 'border-[#C93A32]/80 bg-[#FFF4F2]'
                  : 'border-[#1C2C3B]/28 bg-[#FAFBF8]'
            }`}
          >
            <div className="flex items-center justify-between gap-0.5 font-mono text-[10px] leading-tight">
              <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#1C2C3B]/72">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full transition-transform duration-150 ${
                    activeImpact?.cash
                      ? 'scale-125 bg-[#C98618] shadow-[0_0_6px_#C98618]'
                      : isCashLow
                        ? 'bg-[#C93A32]'
                        : 'bg-[#C98618]/55'
                  }`}
                />
                存款
              </span>
              <span
                className={`tnum truncate font-extrabold ${
                  isCashLow ? 'text-[#C93A32]' : 'text-[#9A6208]'
                }`}
              >
                {formatCashDisplay(simState.cash)}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE6DA]">
              <div
                className="h-full rounded-full transition-[width,background-color] duration-300"
                style={{
                  width: `${cashPercent}%`,
                  backgroundColor: isCashLow ? '#C93A32' : '#C98618',
                }}
              />
            </div>
          </div>

          {/* 2B. 月耗胶囊 */}
          <div
            aria-label={`当前月耗 ${formatExpenseCompact(effectiveMonthlyExpense)}，${expenseSubText}`}
            className={`rounded-md border-[1.5px] px-1.5 py-1 shadow-[1px_1px_0_rgba(28,44,59,0.08)] transition-colors ${
              activeImpact?.expense
                ? 'border-[#C98618] bg-[#FBF4E2]'
                : isExpenseBuffPenalty
                  ? 'border-[#C93A32]/75 bg-[#FFF4F2]'
                  : isExpenseBuffSaving || deflationStage > 0
                    ? 'border-[#168067]/65 bg-[#F2FAF6]'
                    : 'border-[#1C2C3B]/28 bg-[#FAFBF8]'
            }`}
          >
            <div className="flex items-center justify-between gap-0.5 font-mono text-[10px] leading-tight">
              <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#1C2C3B]/72">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full transition-transform duration-150 ${
                    activeImpact?.expense
                      ? 'scale-125 bg-[#C98618] shadow-[0_0_6px_#C98618]'
                      : isExpenseBuffPenalty
                        ? 'bg-[#C93A32]'
                        : isExpenseBuffSaving || deflationStage > 0
                          ? 'bg-[#168067]'
                          : 'bg-[#1C2C3B]/25'
                  }`}
                />
                月耗
              </span>
              <span
                className={`tnum truncate font-extrabold ${
                  isExpenseBuffPenalty
                    ? 'text-[#C93A32]'
                    : isExpenseBuffSaving || deflationStage > 0
                      ? 'text-[#126B56]'
                      : 'text-[#1C2C3B]'
                }`}
              >
                {formatExpenseCompact(effectiveMonthlyExpense)}
              </span>
            </div>
            <div className="mt-0.5 truncate font-mono text-[8.5px] leading-tight font-bold">
              <span
                className={
                  isExpenseBuffPenalty
                    ? 'text-[#B5271F]'
                    : isExpenseBuffSaving || deflationStage > 0 || Boolean(talentExpenseLabel)
                      ? 'text-[#126B56]'
                      : 'text-[#1C2C3B]/60'
                }
              >
                {expenseSubText}
              </span>
            </div>
          </div>

          {/* 2C. 1 行灵动状态 / 收支拆账 / 睡前天赋纸条 */}
          <div className="shrink-0">{renderDynamicTickerStrip()}</div>

          {/* 2D. 实体休眠档案抽屉按键（外延 44px 透明触控热区，视觉紧致） */}
          <button
            type="button"
            onClick={onOpenDossier}
            aria-label={`打开实时休眠档案抽屉：当前${locationPreset.shortName}，${bodyFormPreset.name}`}
            title="查看实时休眠档案抽屉 (D)"
            className="relative -my-2 inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#168067]"
          >
            <span
              className={`pressable inline-flex h-[24px] w-full items-center justify-center gap-0.5 truncate rounded-md border-[1.5px] bg-[#274052] px-1 font-mono text-[9.5px] font-extrabold text-[#F4F7F2] shadow-[0_2px_0_rgba(22,128,103,0.55)] hover:bg-[#1E3546] ${
                activeImpact?.bodyForm ||
                activeImpact?.location ||
                activeImpact?.buffChange ||
                activeImpact?.fomo ||
                activeImpact?.visibility ||
                activeImpact?.sleep
                  ? 'border-[#F3C669] ring-1 ring-[#C98618]/75'
                  : 'border-[#1C2C3B]'
              }`}
            >
              <span aria-hidden="true">📂</span>
              <span className="truncate">
                {COMPACT_LOC_NAME[simState.livingTier]}·{COMPACT_FORM_NAME[simState.bodyForm]}
              </span>
              {dossierBadgeCount > 0 ? (
                <span
                  className={`tnum shrink-0 rounded px-1 py-0 text-[8.5px] font-black ${
                    warningCount > 0
                      ? 'bg-[#C93A32] text-[#FAFBF8]'
                      : 'bg-[#7CE0C3] text-[#142334]'
                  }`}
                >
                  {dossierBadgeCount}
                </span>
              ) : (
                <span aria-hidden="true" className="text-[8.5px] text-[#7CE0C3]">
                  ▾
                </span>
              )}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
