/**
 * 《大睡理论模拟器》对局主屏纯格式化与状态文案辅助函数
 *
 * 将与 React 生命周期无关的展示格式化、自然语言风向仪、主线保护判定与 Buff 翻译
 * 从 SimScreen.tsx 抽离为纯函数模块，提升可读性与单测可复用性。
 */

import type {
  ActiveBuff,
  BodyFormId,
  EventChoice,
  GameEvent,
  LivingTierId,
  SimState,
} from '../../types/game';
import { getInvestStyle, getLivingTier } from '../../engine/presets';
import type { QuarterFeedback } from '../DreamCardDeck';

export type StageMood = 'calm' | 'anxious' | 'deflation' | 'choice' | 'win' | 'lose';

/** 顶栏常规收支微浮标状态 */
export interface HudCashFloatState {
  id: number;
  text: string;
  tone: 'positive' | 'negative' | 'neutral';
}

/** 24px 舞台顶栏超紧凑地点简称（2 字缩写，为左侧时代快讯留足空间） */
export const COMPACT_LOC_NAME: Record<LivingTierId, string> = {
  hometown: '老家',
  county: '县城',
  tier1: '一线',
  cyber_hub: '大厂',
  hermit_valley: '深山',
  orbital_sanctuary: '太空',
};

/** 24px 舞台顶栏超紧凑身份简称 */
export const COMPACT_FORM_NAME: Record<BodyFormId, string> = {
  carbon: '真人',
  cyborg: '机械人',
  appliance: '电饭煲',
  vat: '泡澡舱',
  phantom: 'AI替身',
  glitch_ghost: '隐形人',
};

/** 读取单条 Buff 剩余月数（优先 remainingMonths，兼容旧版 remainingQuarters * 3） */
export function getBuffRemainingMonths(buff: ActiveBuff): number | undefined {
  if (buff.remainingMonths !== undefined) return buff.remainingMonths;
  if (buff.remainingQuarters !== undefined) return buff.remainingQuarters * 3;
  return undefined;
}

/** 紧凑格式化带符号金额（专用于顶栏常规收支微浮标） */
export function formatCompactFloatYuan(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const sign = rounded >= 0 ? '+' : '-';
  if (abs >= 10_000) {
    const wan = abs / 10_000;
    const formatted =
      wan >= 10
        ? wan.toFixed(1).replace(/\.0$/, '')
        : wan.toFixed(2).replace(/\.?0+$/, '');
    return `${sign}${formatted}万`;
  }
  if (abs >= 1000) {
    const k = (abs / 1000).toFixed(1).replace(/\.0$/, '');
    return `${sign}¥${k}k`;
  }
  return `${sign}¥${abs.toLocaleString()}`;
}

/** 格式化直白常规收支浮标（明确拆出理财与生活，如 “1个月 · 理财-¥2.9k · 生活-¥3.8k”） */
export function formatHudRoutineCashFloat(
  livingCash: number,
  investCash: number,
  months = 1,
): {
  text: string;
  tone: 'positive' | 'negative' | 'neutral';
} {
  const roundedLiving = Math.round(livingCash);
  const roundedInvest = Math.round(investCash);
  const net = roundedLiving + roundedInvest;
  const tone: 'positive' | 'negative' | 'neutral' =
    net > 0 ? 'positive' : net < 0 ? 'negative' : 'neutral';
  const monthPrefix = `${Math.max(1, months)}个月`;
  const parts: string[] = [];
  if (roundedInvest !== 0) {
    parts.push(`理财${formatCompactFloatYuan(roundedInvest)}`);
  }
  if (roundedLiving !== 0 || parts.length === 0) {
    parts.push(`生活${formatCompactFloatYuan(roundedLiving)}`);
  }
  return {
    text: `${monthPrefix} · ${parts.join(' · ')}`,
    tone,
  };
}

/** 格式化档志内紧凑收支数值（自动去除冗余尾零） */
export function formatLogBreakdownCash(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const sign = rounded >= 0 ? '+' : '-';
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

/** 自然语言风向仪：将 AI 行业市场走向翻译为大白话街头风声（隐藏 -100..+100 数字） */
export function describeMarketWind(axis: number): {
  label: string;
  desc: string;
  toneClass: string;
} {
  if (axis <= -45) {
    return {
      label: '免费大战白热化',
      desc: '大厂卷到倒贴撒钱，各路 AI 软件快要全免费',
      toneClass: 'border-[#116450]/45 bg-[#168067]/14 text-[#0E5E4B]',
    };
  }
  if (axis <= -15) {
    return {
      label: '平价 AI 抬头',
      desc: '便宜好用的平替满天飞，高价会员渐渐卖不动',
      toneClass: 'border-[#116450]/35 bg-[#168067]/10 text-[#126B56]',
    };
  }
  if (axis >= 45) {
    return {
      label: '巨头垄断提价',
      desc: '大公司联手设卡收月费，不充会员步步受限',
      toneClass: 'border-[#9A650B]/55 bg-[#CE8D1C]/18 text-[#7A4E06]',
    };
  }
  if (axis >= 15) {
    return {
      label: '会员涨价试探',
      desc: '收费套餐悄悄提价，免费额度开始限流排队',
      toneClass: 'border-[#9A650B]/40 bg-[#CE8D1C]/12 text-[#8F5D0A]',
    };
  }
  return {
    label: '大厂补贴混战',
    desc: '各家撒钱红包满天飞，谁能笑到最后还没定',
    toneClass: 'border-[#142334]/22 bg-[#EAF0E8] text-[#142334]',
  };
}

/** 自然语言风向仪：将社会情绪轴翻译为街巷氛围 */
export function describeRealityMood(axis: number): {
  label: string;
  desc: string;
  toneClass: string;
} {
  if (axis <= -45) {
    return {
      label: '全城勒紧裤腰带',
      desc: '热钱退潮、花钱谨慎，手里攥现金比啥都安心',
      toneClass: 'border-[#0B5368]/50 bg-[#0E7490]/14 text-[#0B4F64]',
    };
  }
  if (axis <= -15) {
    return {
      label: '街面渐渐冷静',
      desc: '风口热潮略有降温，精打细算成了街谈巷议',
      toneClass: 'border-[#0B5368]/35 bg-[#0E7490]/10 text-[#0B5368]',
    };
  }
  if (axis >= 45) {
    return {
      label: '全网极度狂热',
      desc: '情绪喂养与流量狂潮席卷街头，人人难逃聚光灯',
      toneClass: 'border-[#B4251E]/45 bg-[#CC342D]/14 text-[#A91F19]',
    };
  }
  if (axis >= 15) {
    return {
      label: '热钱暗暗躁动',
      desc: '短剧、哄睡与暴富故事轮番上热搜，气氛越发浮躁',
      toneClass: 'border-[#9A650B]/45 bg-[#CE8D1C]/14 text-[#7A4E06]',
    };
  }
  return {
    label: '冷热拉锯试探',
    desc: '街面风声一日三变，焦虑与松弛在暗处反复角力',
    toneClass: 'border-[#142334]/22 bg-[#EAF0E8] text-[#142334]',
  };
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * 底部「轻点翻身 / 按住深睡」按钮防连跳状态机（纯逻辑工厂，便于单测全路径校验）：
 * - 轻点：绝不在 pointerup 阶段触发推进（避免按钮立即卸载导致尾部 click 穿透新挂载的 A/B 键或双触发），统一留给原生 click 精确执行一次；
 * - 长按：达到阈值进入连睡并抑止松手后的尾部 click；若长按中途弹出抉择卡，额外挂上短时防穿透护盾。
 */
export interface AdvancePressGuard {
  onPointerDown: (pointerId: number) => void;
  onHoldTriggered: (pointerId: number) => boolean;
  onHoldSpawnedChoice: (nowMs: number) => void;
  onPointerEnd: (
    pointerId: number,
    hasPendingChoice: boolean,
    nowMs: number,
  ) => { handled: boolean; wasCruising: boolean };
  consumeClick: () => boolean;
  isChoicePointerBlocked: (nowMs: number) => boolean;
  clearIgnoreClick: () => void;
  reset: () => void;
}

export function createAdvancePressGuard(choiceGuardMs = 320): AdvancePressGuard {
  let activePointerId: number | null = null;
  let didHoldCruise = false;
  let ignoreNextClick = false;
  let choiceGuardUntil = 0;

  return {
    onPointerDown(pointerId) {
      activePointerId = pointerId;
      didHoldCruise = false;
      ignoreNextClick = false;
    },
    onHoldTriggered(pointerId) {
      if (activePointerId !== pointerId) return false;
      didHoldCruise = true;
      ignoreNextClick = true;
      return true;
    },
    onHoldSpawnedChoice(nowMs) {
      choiceGuardUntil = Math.max(choiceGuardUntil, nowMs + choiceGuardMs);
    },
    onPointerEnd(pointerId, hasPendingChoice, nowMs) {
      if (activePointerId !== pointerId) {
        return { handled: false, wasCruising: false };
      }
      const wasCruising = didHoldCruise;
      activePointerId = null;
      didHoldCruise = false;
      if (wasCruising) {
        ignoreNextClick = true;
        if (hasPendingChoice) {
          choiceGuardUntil = Math.max(choiceGuardUntil, nowMs + choiceGuardMs);
        }
      }
      return { handled: true, wasCruising };
    },
    consumeClick() {
      if (ignoreNextClick) {
        ignoreNextClick = false;
        return false;
      }
      return true;
    },
    isChoicePointerBlocked(nowMs) {
      return activePointerId !== null || nowMs < choiceGuardUntil;
    },
    clearIgnoreClick() {
      ignoreNextClick = false;
    },
    reset() {
      activePointerId = null;
      didHoldCruise = false;
      ignoreNextClick = false;
      choiceGuardUntil = 0;
    },
  };
}

/**
 * 方案 A 极简抉择软提示：
 * 不铺陈涨跌图标或拼运气剧透，仅对「不可逆搬家 / 换理财」提供一句极简提示。
 */
export function getPlanAChoiceHint(
  choice: EventChoice,
): { text: string; toneClass: string } | null {
  if (choice.effects.livingTierChange) {
    const loc = getLivingTier(choice.effects.livingTierChange);
    return { text: `🏠 会搬去「${loc.shortName}」`, toneClass: 'text-[#126B56]' };
  }
  if (choice.effects.investStyleChange) {
    const style = getInvestStyle(choice.effects.investStyleChange);
    return { text: `🔄 切换为「${style.name}」`, toneClass: 'text-[#126B56]' };
  }
  return null;
}

/** 把生效状态标签翻译为小白一眼看懂的大白话效果（V4.1 去除睡眠分条目） */
export function formatBuffEffectSummary(buff: ActiveBuff): string {
  const parts: string[] = [];
  if (buff.expenseMult !== undefined && Math.abs(buff.expenseMult - 1) >= 0.01) {
    const pct = Math.round((buff.expenseMult - 1) * 100);
    parts.push(pct < 0 ? `月耗${pct}%` : `月耗+${pct}%`);
  }
  if (buff.yieldBonus !== undefined && Math.abs(buff.yieldBonus) >= 0.01) {
    const pct = Math.round(buff.yieldBonus * 100);
    parts.push(pct > 0 ? `外快+${pct}%` : `外快${pct}%`);
  }
  if (buff.visibilityDrift !== undefined && buff.visibilityDrift !== 0) {
    parts.push(buff.visibilityDrift < 0 ? '更低调' : '更招摇');
  }
  if (buff.aiGainMult !== undefined && Math.abs(buff.aiGainMult - 1) >= 0.02) {
    parts.push(buff.aiGainMult > 1 ? 'AI略快' : 'AI略慢');
  }
  return parts.join(' · ');
}

export function formatCashDisplay(cash: number): string {
  const safe = Math.max(0, Math.round(cash));
  if (safe >= 10_000) {
    const wan = safe / 10_000;
    return `${wan >= 100 ? wan.toFixed(1) : wan.toFixed(2)}万`;
  }
  return `¥${safe.toLocaleString()}`;
}

export function formatExpenseCompact(expense: number): string {
  const safe = Math.max(0, Math.round(expense));
  if (safe >= 1000) {
    return `¥${(safe / 1000).toFixed(1)}k`;
  }
  return `¥${safe}`;
}

export function formatDeltaYears(delta: number): string {
  const rounded = Number(delta.toFixed(1));
  if (rounded > 0) return `+${rounded.toFixed(1)}年`;
  if (rounded < 0) return `${rounded.toFixed(1)}年`;
  return '';
}

/** 方案 A 去剧透：重要主线仅给无剧透仪式感分类 */
export function formatMajorArcBadge(event?: GameEvent): string | undefined {
  if (!event?.arcMeta?.track) return undefined;
  return event.arcMeta.track === 'world' ? '时代大事' : '个人奇遇';
}

export function buildFeedbackFromHistory(state: SimState): QuarterFeedback | null {
  if (state.history.length === 0) return null;
  const last = state.history[state.history.length - 1];
  return {
    id: last.quarterIndex,
    quarterIndex: last.quarterIndex,
    wakeDelta: last.wakeYearAfter - last.wakeYearBefore,
  };
}
