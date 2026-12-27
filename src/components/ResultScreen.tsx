/**
 * 《大睡理论模拟器》V3.4 · 方案 E2「两步峰终电影揭晓」结算屏（ResultScreen）
 *
 * 设计要点：
 * 1. 第 1 幕（一屏定生死 · 零强制滚动）：聚焦 4:3 世界名画 + 3 拍落印仪式 + 粗宋体大标题 + 1 句毒舌结语
 *    + 极简真实战绩胶囊（睡龄 / 真实余额 / 世道与形态）+ 新入藏品馆捷报 + 底部直达「保存战报图 / 再来一局」；
 * 2. 第 2 幕（按需切入的本局档案）：按需查看时代归宿、奇遇归宿、关键梦境转折与完整数据明细；
 * 3. 彻底移除冗余的「击败 XX%」、本金脱敏开关、模板金句框、三层嵌套抬头与文末重复进度条。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { EndingMeta, SimulationSummary } from '../types/game';
import { ENDING_LIST } from '../data/endings';
import { getEffectiveWorldRegime } from '../data/worldRegimes';
import { getBodyForm } from '../data/bodyForms';
import { getStartingTalent } from '../data/talents';
import { getLivingTier } from '../engine/presets';
import {
  dedupeLocationHistory,
  getFormAdaptedDiagnosis,
} from '../utils/posterCanvas';
import { RisoEndingArt } from './RisoArtwork';
import { playSound } from '../utils/soundEngine';

export interface ResultScreenProps {
  summary: SimulationSummary;
  dailySeed?: string;
  /** 本局首次入库的新藏品名称列表（新结局 / 新世道 / 新变身 / 新秘境） */
  newUnlockLabels?: string[];
  onOpenPoster: () => void;
  onQuickRestartSameConfig: () => void;
  onRestartToSetup: () => void;
  onOpenGallery: () => void;
  unlockedCount: number;
  totalEndings: number;
  muted: boolean;
  onToggleMute: () => void;
}

type RevealPhase = 'paper' | 'rolling' | 'stamped';
type ResultStep = 'reveal' | 'dossier';

/** 这三类动态标题的前半段是主题前缀、后半段是具体人设，作主副反转更醒目 */
const PREFIX_SUBTITLE_HEADS = new Set(['告别肉身', '外星拜猫', '反向蛇怪']);

function splitEndingTitle(rawTitle: string): { main: string; sub: string } {
  const parts = rawTitle
    .split(/\s*[·・]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2) {
    return { main: rawTitle.trim() || '休眠结案', sub: '' };
  }
  if (PREFIX_SUBTITLE_HEADS.has(parts[0])) {
    return { main: parts.slice(1).join(' · '), sub: parts[0] };
  }
  return { main: parts[0], sub: parts.slice(1).join(' · ') };
}

function formatMonthsToYears(months: number): string {
  const safe = Math.max(0, Math.round(months));
  if (safe >= 360) return '30.0+ 年';
  if (safe < 12) return `${safe} 个月`;
  return `${(safe / 12).toFixed(1)} 年`;
}

function formatCashCompact(amount: number): string {
  if (!Number.isFinite(amount)) return '¥0';
  const safe = Math.max(0, Math.round(amount));
  if (safe === 0) return '¥0';
  if (safe < 10_000) return `¥${safe.toLocaleString('zh-CN')}`;
  if (safe < 100_000_000) {
    const wan = safe / 10_000;
    const text = wan >= 100 ? String(Math.round(wan)) : wan.toFixed(1).replace(/\.0$/, '');
    return `¥${text}万`;
  }
  const yi = (safe / 100_000_000).toFixed(2).replace(/\.?0+$/, '');
  return `¥${yi}亿`;
}

function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getTierTheme(category: EndingMeta['category']) {
  if (category === 'secret') {
    return {
      tierLabel: '破格真结局',
      accent: '#6E47B8',
      borderClass: 'border-[#6E47B8]',
      stampClass:
        'border-[2.5px] border-double border-[#6E47B8] text-[#6E47B8] bg-[#FAFBF8]/96 -rotate-6',
      pillClass: 'border-[#6E47B8]/30 bg-[#F3EEFC] text-[#543299]',
    };
  }
  if (category === 'lose') {
    return {
      tierLabel: '提前惊醒',
      accent: '#B4372E',
      borderClass: 'border-[#B4372E]',
      stampClass:
        'border-[2.5px] border-double border-[#B4372E] text-[#B4372E] bg-[#FAFBF8]/96 -rotate-6',
      pillClass: 'border-[#B4372E]/30 bg-[#FCEEEA] text-[#A62922]',
    };
  }
  return {
    tierLabel: '世俗通关',
    accent: '#168067',
    borderClass: 'border-[#1C2C3B]',
    stampClass:
      'border-[2.5px] border-double border-[#168067] text-[#168067] bg-[#FAFBF8]/96 -rotate-6',
    pillClass: 'border-[#168067]/30 bg-[#E3F1EC] text-[#0F5C4A]',
  };
}

export function ResultScreen({
  summary,
  dailySeed,
  newUnlockLabels = [],
  onOpenPoster,
  onQuickRestartSameConfig,
  onRestartToSetup,
  onOpenGallery,
  unlockedCount,
  totalEndings,
  muted,
  onToggleMute,
}: ResultScreenProps) {
  const { ending } = summary;
  const regime = useMemo(
    () => getEffectiveWorldRegime(summary.worldRegime, summary),
    [summary],
  );
  const bodyForm = useMemo(() => getBodyForm(summary.bodyForm), [summary.bodyForm]);
  const startingTalent = useMemo(
    () => getStartingTalent(summary.talentId),
    [summary.talentId],
  );
  const locationTrail = useMemo(
    () => dedupeLocationHistory(summary.locationHistory, summary.finalLocation),
    [summary.locationHistory, summary.finalLocation],
  );

  const isEternal = summary.actualSleepMonths >= 360;
  const isSubYear = summary.actualSleepMonths < 12;
  const targetYears = isEternal
    ? 30.0
    : Number((Math.max(0, summary.actualSleepMonths) / 12).toFixed(1));

  const [step, setStep] = useState<ResultStep>('reveal');
  const [revealPhase, setRevealPhase] = useState<RevealPhase>(() =>
    getPrefersReducedMotion() ? 'stamped' : 'paper',
  );
  const [skippedCeremony, setSkippedCeremony] = useState<boolean>(() =>
    getPrefersReducedMotion(),
  );
  const [displayYears, setDisplayYears] = useState<number>(() =>
    getPrefersReducedMotion() ? targetYears : 0,
  );

  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const stampSoundPlayedRef = useRef(false);

  const clearCeremonyHandles = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const triggerStampSoundOnce = useCallback(() => {
    if (stampSoundPlayedRef.current) return;
    stampSoundPlayedRef.current = true;
    playSound('stamp');
  }, []);

  const skipRevealImmediately = useCallback(() => {
    if (revealPhase === 'stamped') return;
    clearCeremonyHandles();
    setSkippedCeremony(true);
    setDisplayYears(targetYears);
    setRevealPhase('stamped');
    triggerStampSoundOnce();
  }, [clearCeremonyHandles, revealPhase, targetYears, triggerStampSoundOnce]);

  // 3 拍峰终揭晓仪式：名画入场 -> 睡龄滚动 -> 印章落印
  useEffect(() => {
    clearCeremonyHandles();
    stampSoundPlayedRef.current = false;
    setStep('reveal');

    if (getPrefersReducedMotion()) {
      setSkippedCeremony(true);
      setDisplayYears(targetYears);
      setRevealPhase('stamped');
      triggerStampSoundOnce();
      return undefined;
    }

    setSkippedCeremony(false);
    setDisplayYears(0);
    setRevealPhase('paper');
    playSound('paperSlide');

    const rollStartTimer = window.setTimeout(() => {
      setRevealPhase('rolling');
      const rollDurationMs = 460;
      const startTime = performance.now();

      const stepFrame = (now: number) => {
        const progress = Math.min(1, (now - startTime) / rollDurationMs);
        const eased = 1 - (1 - progress) ** 3;
        setDisplayYears(Number((targetYears * eased).toFixed(1)));

        if (progress < 1) {
          rafRef.current = window.requestAnimationFrame(stepFrame);
        } else {
          rafRef.current = null;
          setDisplayYears(targetYears);
          const stampTimer = window.setTimeout(() => {
            setRevealPhase('stamped');
            triggerStampSoundOnce();
          }, 70);
          timersRef.current.push(stampTimer);
        }
      };

      rafRef.current = window.requestAnimationFrame(stepFrame);
    }, 180);

    timersRef.current.push(rollStartTimer);

    return () => {
      clearCeremonyHandles();
    };
  }, [clearCeremonyHandles, summary, targetYears, triggerStampSoundOnce]);

  const endingNo = useMemo(() => {
    const idx = ENDING_LIST.findIndex((item) => item.id === ending.id);
    return `NO.${String(idx >= 0 ? idx + 1 : 1).padStart(2, '0')}`;
  }, [ending.id]);

  const tierTheme = getTierTheme(ending.category);
  const { main: mainTitle, sub: subTitle } = useMemo(
    () => splitEndingTitle(ending.title),
    [ending.title],
  );
  const adaptedDiagnosis = useMemo(() => getFormAdaptedDiagnosis(summary), [summary]);

  const formattedDisplayDuration = useMemo(() => {
    if (isEternal && revealPhase === 'stamped') return '30.0+ 年';
    if (isSubYear && revealPhase === 'stamped') {
      return `${Math.max(1, Math.round(summary.actualSleepMonths))} 个月`;
    }
    return `${displayYears.toFixed(1)} 年`;
  }, [displayYears, isEternal, isSubYear, revealPhase, summary.actualSleepMonths]);

  const diffMonths = Math.round(summary.actualSleepMonths - summary.staticSleepMonths);
  const diffYears = Number((Math.abs(diffMonths) / 12).toFixed(1));
  const deltaLabel =
    diffMonths > 0
      ? `比理论多睡 +${diffYears} 年`
      : diffMonths < 0
        ? `比理论早醒 ${diffYears} 年`
        : '与理论严丝合缝';

  const cashToneClass =
    summary.finalCash <= 0
      ? 'text-[#B4372E]'
      : summary.finalCash >= summary.initialCash * 1.2
        ? 'text-[#168067]'
        : 'text-[#1C2C3B]';

  const displayedHighlights = useMemo(
    () =>
      summary.topHighlights
        .map((quote) => quote.trim())
        .filter(Boolean)
        .slice(0, 3),
    [summary.topHighlights],
  );

  const worldEpilogue = summary.worldEpilogue ?? {
    id: `world_${regime.id}`,
    track: 'world' as const,
    badge: regime.shortBadge,
    title: regime.epilogueTitle,
    text: regime.epilogueDefault,
    accentColor: regime.accentColor,
  };

  const hasDossierDetails =
    Boolean(summary.personalEpilogue) ||
    displayedHighlights.length > 0 ||
    summary.worldRegime !== 'model_wars' ||
    locationTrail.length > 1;

  const handleOpenDossier = () => {
    playSound('toggle');
    setStep('dossier');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleBackToReveal = () => {
    playSound('toggle');
    setStep('reveal');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  // =========================================================================
  // 第 2 幕：本局归宿与转折档案（按需切入）
  // =========================================================================
  if (step === 'dossier') {
    return (
      <div className="riso-sim-paper pb-safe flex min-h-dvh flex-col text-[#1C2C3B]">
        <header className="pt-safe sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[#1C2C3B]/15 bg-[#E1E9DF]/95 px-3.5 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 backdrop-blur-xs">
          <button
            type="button"
            onClick={handleBackToReveal}
            className="pressable inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border-[1.5px] border-[#1C2C3B]/28 bg-[#FAFBF8] px-3 py-1.5 text-xs font-bold text-[#1C2C3B] hover:border-[#1C2C3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>回到名画</span>
          </button>

          <div className="min-w-0 flex-1 text-right">
            <p className="riso-serif truncate text-[14px] font-bold text-[#142334]">
              本局归宿档案
            </p>
            <p className="truncate text-[11px] text-[#1C2C3B]/65">
              受检睡友：{summary.nickname}
            </p>
          </div>
        </header>

        <main className="flex-1 space-y-3 px-3.5 pt-3 pb-4">
          {/* 1. 紧凑结算数据卡（供想细看数字的玩家查验） */}
          <section
            aria-label="本局结算数据"
            className="rounded-2xl border-[1.5px] border-[#1C2C3B]/25 bg-[#FAFBF8] p-3 shadow-[2px_2px_0_rgba(28,44,59,0.08)]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <div>
                <p className="text-[11px] font-semibold text-[#1C2C3B]/62">实际睡龄</p>
                <p
                  className="tnum font-mono text-[22px] leading-tight font-extrabold"
                  style={{ color: ending.category === 'lose' ? '#B4372E' : '#168067' }}
                >
                  {formatMonthsToYears(summary.actualSleepMonths)}
                </p>
              </div>
              <div className="text-right">
                <span
                  className={[
                    'tnum inline-block rounded-md px-2 py-0.5 font-mono text-[11px] font-bold',
                    diffMonths >= 0
                      ? 'bg-[#168067]/12 text-[#0F5C4A]'
                      : 'bg-[#C93A32]/12 text-[#A62922]',
                  ].join(' ')}
                >
                  {deltaLabel}
                </span>
                <p className="tnum mt-1 text-[11px] text-[#1C2C3B]/65">
                  理论 {formatMonthsToYears(summary.staticSleepMonths)} · {summary.actualWakeYearLabel}
                </p>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] divide-x divide-[#1C2C3B]/12 rounded-xl border border-[#1C2C3B]/14 bg-[#EEF3EC] py-2 text-center">
              <div className="px-1">
                <p className="text-[10.5px] text-[#1C2C3B]/62">存款变化</p>
                <p className={`tnum mt-0.5 whitespace-nowrap font-mono text-[11px] font-extrabold ${cashToneClass}`}>
                  {formatCashCompact(summary.initialCash)}→{formatCashCompact(summary.finalCash)}
                </p>
              </div>
              <div className="px-1">
                <p className="text-[10.5px] text-[#1C2C3B]/62">
                  {startingTalent ? '睡前天赋' : '终局形态'}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] font-extrabold text-[#1C2C3B]">
                  {startingTalent
                    ? `${startingTalent.icon} ${startingTalent.name}`
                    : `${bodyForm.icon} ${bodyForm.shortName}`}
                </p>
              </div>
              <div className="px-1">
                <p className="text-[10.5px] text-[#1C2C3B]/62">AI 进度</p>
                <p className="tnum mt-0.5 font-mono text-[12px] font-extrabold text-[#1C2C3B]">
                  <span className={summary.finalAi >= 100 ? 'text-[#168067]' : undefined}>
                    {summary.finalAi}%
                  </span>
                  {summary.finalAi < 100 && ending.category !== 'lose' ? (
                    <span className="ml-0.5 text-[9.5px] font-bold text-[#8A5406]">封存</span>
                  ) : null}
                </p>
              </div>
            </div>

            {locationTrail.length > 1 ? (
              <p className="mt-2 text-[11.5px] font-medium text-[#1C2C3B]/72">
                搬家足迹：
                {locationTrail.map((locId) => getLivingTier(locId).shortName).join(' → ')}
              </p>
            ) : null}
          </section>

          {/* 2. 时代归宿 */}
          <section
            aria-label="时代归宿"
            className="rounded-2xl border-[1.5px] border-[#1C2C3B]/22 bg-[#FAFBF8] p-3.5 shadow-[2px_2px_0_rgba(28,44,59,0.08)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-md border border-[#1C2C3B]/18 bg-[#EAF0E8] px-2 py-0.5 text-[11px] font-bold text-[#1C2C3B]">
                <span aria-hidden="true">{regime.icon}</span>
                <span>时代归宿 · {worldEpilogue.badge}</span>
              </span>
              <span className="text-[11px] font-semibold text-[#1C2C3B]/58">
                {regime.shortBadge}
              </span>
            </div>
            <h2 className="riso-serif mt-2 text-[14.5px] leading-snug font-bold text-[#142334]">
              {worldEpilogue.title}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#1C2C3B]/82">
              {worldEpilogue.text}
            </p>
          </section>

          {/* 3. 奇遇 / 形态归宿（有则展示，零空壳占位） */}
          {summary.personalEpilogue ? (
            <section
              aria-label="奇遇归宿"
              className="rounded-2xl border-[1.5px] border-[#C98618]/45 bg-[#FCFBF6] p-3.5 shadow-[2px_2px_0_rgba(28,44,59,0.08)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md border border-[#C98618]/35 bg-[#FEF6E4] px-2 py-0.5 text-[11px] font-bold text-[#8A5406]">
                  <span aria-hidden="true">{bodyForm.icon}</span>
                  <span>奇遇归宿 · {summary.personalEpilogue.badge}</span>
                </span>
                <span className="text-[11px] font-semibold text-[#8A5406]/80">
                  {bodyForm.name}
                </span>
              </div>
              <h2 className="riso-serif mt-2 text-[14.5px] leading-snug font-bold text-[#142334]">
                {summary.personalEpilogue.title}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#1C2C3B]/82">
                {summary.personalEpilogue.text}
              </p>
            </section>
          ) : null}

          {/* 4. 关键梦境转折 */}
          {displayedHighlights.length > 0 ? (
            <section
              aria-label="本局关键转折"
              className="rounded-2xl border-[1.5px] border-[#1C2C3B]/20 bg-[#FAFBF8] p-3.5 shadow-[2px_2px_0_rgba(28,44,59,0.08)]"
            >
              <h2 className="riso-serif text-[13.5px] font-bold text-[#142334]">
                本局关键转折
              </h2>
              <ol className="mt-2 space-y-2">
                {displayedHighlights.map((quote, idx) => (
                  <li
                    key={`${idx}-${quote}`}
                    className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#1C2C3B]/88"
                  >
                    <span
                      className="tnum mt-0.5 inline-flex h-4 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-bold text-[#FAFBF8]"
                      style={{
                        backgroundColor: idx === 0 ? tierTheme.accent : '#1C2C3B',
                      }}
                    >
                      0{idx + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-words">{quote}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </main>

        {/* 第 2 幕底栏：随时存图或重开，绝不困住用户 */}
        <footer className="border-t border-[#1C2C3B]/15 bg-[#E1E9DF]/96 px-3.5 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenPoster}
              className="pressable flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#168067] px-3 text-[13.5px] font-bold text-[#FAFBF8] shadow-[2px_2px_0_rgba(28,44,59,0.18)] hover:bg-[#13725B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2C3B]"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>保存战报图</span>
            </button>

            <button
              type="button"
              onClick={onQuickRestartSameConfig}
              className="pressable flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1C2C3B]/32 bg-[#FAFBF8] px-3 text-[13.5px] font-bold text-[#1C2C3B] shadow-[2px_2px_0_rgba(28,44,59,0.1)] hover:border-[#1C2C3B] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C98618]"
            >
              <RotateCcw className="h-4 w-4 shrink-0 text-[#C98618]" aria-hidden="true" />
              <span>再来一局</span>
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // 第 1 幕：方案 E2 电影峰终揭晓（一屏定生死，零强制滚动）
  // =========================================================================
  return (
    <div
      className="riso-sim-paper pb-safe flex min-h-dvh flex-col text-[#1C2C3B]"
      onClick={() => {
        if (revealPhase !== 'stamped') {
          skipRevealImmediately();
        }
      }}
    >
      {/* 极简单行顶栏：编号与层级 + 音效 + 藏品馆（360px 绝不挤压撞车） */}
      <header className="pt-safe flex shrink-0 items-center justify-between gap-2 px-3.5 pt-[max(8px,env(safe-area-inset-top))] pb-1">
        <span
          className={`tnum inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-extrabold ${tierTheme.pillClass}`}
        >
          {endingNo} · {tierTheme.tierLabel}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={muted ? '开启监护仪音效' : '静音监护仪音效'}
            className="pressable inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border-[1.5px] border-[#1C2C3B]/24 bg-[#FAFBF8] text-[#1C2C3B]/80 hover:border-[#1C2C3B]/55 hover:text-[#1C2C3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#1C2C3B]/45" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#168067]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenGallery();
            }}
            className="pressable inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border-[1.5px] border-[#1C2C3B]/24 bg-[#FAFBF8] px-2.5 text-xs font-bold text-[#1C2C3B] hover:border-[#C98618] hover:text-[#8A5406] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C98618]"
          >
            <Trophy className="h-3.5 w-3.5 text-[#C98618]" aria-hidden="true" />
            <span className="tnum font-mono">
              藏品馆 {unlockedCount}/{totalEndings}
            </span>
          </button>
        </div>
      </header>

      {/* C 位居中电影揭晓舞台（严格控高，360×640 & 390×660 一屏全显零溢出） */}
      <main
        aria-label="结案名画揭晓"
        className={[
          'flex flex-1 flex-col justify-center gap-2.5 px-4 py-1',
          !skippedCeremony ? 'animate-paper-slide' : '',
        ].join(' ')}
      >
        {/* 1. 大画幅 4:3 新孔版名画 + 可选每日同题角标 + 倾斜双线落印 */}
        <div
          className={[
            'relative mx-auto w-full max-w-[362px] overflow-hidden rounded-2xl border-2 bg-[#F6F5F0] shadow-[4px_4px_0_rgba(28,44,59,0.16)]',
            tierTheme.borderClass,
          ].join(' ')}
        >
          <RisoEndingArt
            endingId={ending.id}
            eager
            className="block aspect-[4/3] max-h-[31dvh] min-h-[168px] w-full object-cover"
          />

          {dailySeed ? (
            <span className="tnum pointer-events-none absolute top-2 left-2 rounded-md border border-[#C98618]/55 bg-[#FEF6E4]/95 px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-[#8A5406] shadow-xs">
              同题 {dailySeed.trim()}
            </span>
          ) : null}

          <div
            className={[
              tierTheme.stampClass,
              'riso-serif pointer-events-none absolute right-2.5 bottom-2.5 rounded px-2.5 py-1 text-[12.5px] font-bold tracking-wider shadow-[0_3px_10px_rgba(20,35,52,0.16)] select-none',
              revealPhase === 'stamped'
                ? skippedCeremony
                  ? 'opacity-100'
                  : 'animate-stamp-slam opacity-100'
                : 'opacity-0',
            ].join(' ')}
          >
            {ending.badge}
          </div>
        </div>

        {/* 2. 粗宋体主标题 + 极简 1 句毒舌结语 */}
        <section className="mx-auto w-full max-w-[356px] text-center">
          <h1 className="riso-serif text-[21px] leading-[1.2] font-bold tracking-tight text-[#142334] sm:text-[24px]">
            {mainTitle}
          </h1>
          {subTitle ? (
            <p className="mt-0.5 text-[11.5px] font-semibold text-[#1C2C3B]/62">
              {subTitle}
            </p>
          ) : null}

          <p className="mt-1.5 text-[12.5px] leading-[1.52] text-[#1C2C3B]/90 sm:text-[13px]">
            {adaptedDiagnosis}
          </p>
        </section>

        {/* 3. 清爽战绩微章组（换行零悬空竖线，无击败%、无隐藏本金） */}
        <div
          aria-label="本局战绩摘要"
          className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 text-[12px] font-bold text-[#1C2C3B]"
        >
          <span
            className="tnum whitespace-nowrap rounded-lg border border-[#1C2C3B]/18 bg-[#FAFBF8] px-2.5 py-1 font-mono font-extrabold shadow-[1.5px_1.5px_0_rgba(28,44,59,0.07)]"
            style={{ color: ending.category === 'lose' ? '#B4372E' : '#168067' }}
          >
            睡龄 {formattedDisplayDuration}
          </span>
          <span
            className={`tnum whitespace-nowrap rounded-lg border border-[#1C2C3B]/18 bg-[#FAFBF8] px-2.5 py-1 font-mono font-extrabold shadow-[1.5px_1.5px_0_rgba(28,44,59,0.07)] ${cashToneClass}`}
          >
            {formatCashCompact(summary.initialCash)} → {formatCashCompact(summary.finalCash)}
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#1C2C3B]/18 bg-[#FAFBF8] px-2.5 py-1 shadow-[1.5px_1.5px_0_rgba(28,44,59,0.07)]">
            <span aria-hidden="true">{regime.icon}</span>
            <span>{regime.shortBadge}</span>
          </span>
          {summary.bodyForm !== 'carbon' ? (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#C98618]/38 bg-[#FEF8E7] px-2.5 py-1 text-[#8A5406] shadow-[1.5px_1.5px_0_rgba(28,44,59,0.07)]">
              <span aria-hidden="true">{bodyForm.icon}</span>
              <span>{bodyForm.shortName}</span>
            </span>
          ) : null}
        </div>

        {/* 4. 新入藏品馆多巴胺捷报（仅本局首次解锁新藏品时浮现 1 行） */}
        {newUnlockLabels.length > 0 ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenGallery();
            }}
            className={[
              'pressable mx-auto flex min-h-[36px] w-full max-w-[366px] items-center justify-between gap-2 rounded-xl border border-[#C98618]/50 bg-[#FEF8E7] px-3 py-1.5 text-left text-[11.5px] font-bold text-[#8A5406] transition-opacity duration-200 hover:border-[#C98618] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C98618]',
              revealPhase === 'stamped' ? 'opacity-100' : 'opacity-0',
            ].join(' ')}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#C98618]" aria-hidden="true" />
              <span className="truncate">
                新入藏品馆：{newUnlockLabels.join(' · ')}
              </span>
            </span>
            <span className="shrink-0 font-extrabold">查看 →</span>
          </button>
        ) : null}
      </main>

      {/* 首屏底部拇指操作区（0 滚动直达存图 / 重开 / 第 2 幕详单） */}
      <footer
        className="shrink-0 space-y-2 px-4 pt-1 pb-[max(12px,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenPoster}
            className="pressable flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#168067] px-3 text-[14px] font-bold text-[#FAFBF8] shadow-[2.5px_2.5px_0_rgba(28,44,59,0.18)] hover:bg-[#13725B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2C3B]"
          >
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>保存战报图</span>
          </button>

          <button
            type="button"
            onClick={onQuickRestartSameConfig}
            className="pressable flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1C2C3B]/32 bg-[#FAFBF8] px-3 text-[14px] font-bold text-[#1C2C3B] shadow-[2px_2px_0_rgba(28,44,59,0.1)] hover:border-[#1C2C3B] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C98618]"
          >
            <RotateCcw className="h-4 w-4 shrink-0 text-[#C98618]" aria-hidden="true" />
            <span>再来一局</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          {hasDossierDetails ? (
            <button
              type="button"
              onClick={handleOpenDossier}
              className="pressable inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl border border-dashed border-[#1C2C3B]/32 bg-[#FAFBF8]/75 px-3 text-xs font-bold text-[#1C2C3B]/85 hover:border-[#1C2C3B] hover:bg-[#FAFBF8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
            >
              <span>本局归宿与转折</span>
              <ArrowDown className="h-3.5 w-3.5 shrink-0 text-[#168067]" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-[11px] text-[#1C2C3B]/52">国家休眠局 · 虚构推演仅供娱乐</span>
          )}

          <button
            type="button"
            onClick={onRestartToSetup}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg px-2.5 text-xs font-bold text-[#1C2C3B]/70 underline decoration-[#1C2C3B]/35 underline-offset-4 transition-colors hover:text-[#1C2C3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
          >
            换身份重选
          </button>
        </div>
      </footer>
    </div>
  );
}
