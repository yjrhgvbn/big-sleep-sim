/**
 * 《大睡理论》V5.0 · 扉页开局配置屏（SetupScreen）
 *
 * 设计要点：
 * 1. 全宽手绘单行本封面图 + 实时联动「理论可睡 X.X 年 · 预计 20XX 年醒」斜盖红章；
 * 2. 一屏直达全部核心财务参数（5万–300万存款滑条 + 4 大住处 + 4 大理财方式），零折叠抽屉；
 * 3. 保留「手气随机」一键人设、「继续未完卷」无缝续看与「藏品画廊（12 名画 + 55 原画）」入口。
 */

import { useMemo, useState } from 'react';
import type {
  ComicRunState,
  InvestStyleId,
  LocalProgress,
  SimConfig,
  StartingLocationId,
} from '../types/game';
import {
  INVEST_STYLES,
  STARTING_LIVING_TIERS,
  calculateStaticRunway,
  formatWan,
  getInvestStyle,
} from '../engine/presets';
import { COVER_IMAGE_PATH, COMIC_PANELS } from '../data/panels';
import { ENDING_LIST, RANDOM_PERSONAS } from '../data/endings';
import { playSound } from '../utils/soundEngine';

interface SetupScreenProps {
  config: SimConfig;
  progress: LocalProgress;
  savedRun: ComicRunState | null;
  muted: boolean;
  onChangeConfig: (next: SimConfig) => void;
  onStart: () => void;
  onResumeSavedRun: () => void;
  onDiscardSavedRun: () => void;
  onOpenGallery: () => void;
  onToggleMute: () => void;
}

const CASH_PRESETS_WAN = [15, 35, 60, 120] as const;

export function SetupScreen({
  config,
  progress,
  savedRun,
  muted,
  onChangeConfig,
  onStart,
  onResumeSavedRun,
  onDiscardSavedRun,
  onOpenGallery,
  onToggleMute,
}: SetupScreenProps) {
  const [personaCursor, setPersonaCursor] = useState(0);
  const [editingName, setEditingName] = useState(false);

  const cashWan = Math.round(config.initialCash / 10_000);
  const runway = useMemo(
    () =>
      calculateStaticRunway({
        initialCash: config.initialCash,
        livingTier: config.livingTier,
        investStyle: config.investStyle,
      }),
    [config.initialCash, config.livingTier, config.investStyle],
  );

  const selectedInvest = getInvestStyle(config.investStyle);
  const totalGalleryPanels = COMIC_PANELS.length + 1; // 55（含封面）
  const unlockedPanelCount = Math.min(totalGalleryPanels, progress.unlockedPanelIds.length + 1);

  const stampClass =
    runway.healthTier === 'rich'
      ? 'riso-stamp-teal'
      : runway.healthTier === 'ok'
        ? 'riso-stamp-ochre'
        : 'riso-stamp';

  const handleCashWanChange = (nextWan: number) => {
    const clamped = Math.max(5, Math.min(300, Math.round(nextWan)));
    onChangeConfig({ ...config, initialCash: clamped * 10_000 });
  };

  const handleLocationSelect = (id: StartingLocationId) => {
    playSound('toggle');
    onChangeConfig({ ...config, livingTier: id });
  };

  const handleInvestSelect = (id: InvestStyleId) => {
    playSound('toggle');
    onChangeConfig({ ...config, investStyle: id });
  };

  const handleRandomPersona = () => {
    playSound('cardSwipe');
    const persona = RANDOM_PERSONAS[personaCursor % RANDOM_PERSONAS.length];
    setPersonaCursor((c) => c + 1);
    onChangeConfig({
      initialCash: persona.initialCash,
      livingTier: persona.livingTier,
      investStyle: persona.investStyle,
      nickname: persona.nickname,
    });
  };

  return (
    <div className="min-h-dvh riso-paper text-[#142334] pt-safe pb-safe">
      <div className="mx-auto w-full max-w-[440px] px-3.5 pt-2.5 pb-6 space-y-3">
        {/* 顶栏：刊头 + 画廊入口 + 静音键 */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#142334] text-[#FAFBF8] text-[11px] font-bold tracking-wider">
              漫画版
            </span>
            <h1 className="riso-serif text-lg font-bold text-[#142334] truncate">
              大睡理论
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('toggle');
                onOpenGallery();
              }}
              className="pressable min-h-[44px] px-2.5 rounded-xl bg-[#FAFBF8] border border-[#142334]/25 riso-shadow-sm text-xs font-semibold text-[#142334] flex items-center gap-1.5"
            >
              <span>🖼️ 画廊</span>
              <span className="riso-mono text-[11px] text-[#168067] font-bold">
                {progress.unlockedEndings.length}/{ENDING_LIST.length}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="pressable min-h-[44px] min-w-[44px] rounded-xl bg-[#FAFBF8] border border-[#142334]/25 riso-shadow-sm flex items-center justify-center text-base"
              aria-label={muted ? '开启音效' : '静音'}
              title={muted ? '开启音效' : '静音'}
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        {/* 全宽单行本封面图 + 实时存款可睡年数红章 */}
        <section className="relative rounded-2xl overflow-hidden riso-comic-frame bg-[#FAFBF8]">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F5F1E6]">
            <img
              src={COVER_IMAGE_PATH}
              alt="《大睡理论》单行本手绘封面"
              className="w-full h-full object-cover block"
              fetchPriority="high"
            />
            {/* 左上轻质副标角标（绝不遮挡人物脸部） */}
            <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#FAFBF8]/92 border border-[#142334]/25 backdrop-blur-[2px]">
              <p className="text-[11px] font-bold text-[#142334] tracking-wide">
                一格一年 · 55 幅原创手绘分镜
              </p>
            </div>

            {/* 右下实时红章：滑条/住处/理财任一变化瞬间重算 */}
            <div
              className={`absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-lg text-right ${stampClass}`}
              aria-live="polite"
            >
              <div className="riso-serif text-sm font-bold leading-tight tnum">
                {runway.durationLabel}
              </div>
              <div className="text-[11px] font-semibold leading-tight mt-0.5 tnum">
                {runway.wakeLabel}
              </div>
            </div>
          </div>

          <div className="px-3.5 py-2 bg-[#FAFBF8] border-t border-[#142334]/15 flex items-center justify-between gap-2 text-xs text-[#43586A]">
            <span className="truncate">测测你的存款够不够撑到 AI 养你那天</span>
            <span className="riso-mono text-[11px] font-semibold text-[#168067] shrink-0">
              原画 {unlockedPanelCount}/{totalGalleryPanels}
            </span>
          </div>
        </section>

        {/* 若有未完结的漫画卷，提供无缝续看条 */}
        {savedRun && (
          <section className="rounded-xl bg-[#FDF7E7] border border-[#C98618]/50 px-3 py-2.5 flex items-center justify-between gap-2 riso-shadow-sm">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#8A5406] truncate">
                🔖 上卷睡到第 {savedRun.stepIndex} 格（{savedRun.year}年 · {formatWan(savedRun.cash)}）
              </p>
              <p className="text-[11px] text-[#7A6132] truncate">
                刷新进度已保存，可接着翻看或重开新卷
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playSound('paperSlide');
                  onResumeSavedRun();
                }}
                className="pressable min-h-[40px] px-3 rounded-lg bg-[#C98618] text-[#FAFBF8] text-xs font-bold"
              >
                继续翻
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('toggle');
                  onDiscardSavedRun();
                }}
                className="pressable min-h-[40px] min-w-[36px] rounded-lg border border-[#C98618]/40 text-[#8A5406] text-xs font-bold"
                aria-label="放弃上次进度"
                title="放弃上次进度"
              >
                ✕
              </button>
            </div>
          </section>
        )}

        {/* 核心财务配置卡：存款本金 + 落脚住处 + 理财方式（一屏全览，零隐藏抽屉） */}
        <section className="rounded-2xl bg-[#FAFBF8] riso-ink-border riso-shadow p-3.5 space-y-3.5">
          {/* 1. 存款本金滑条 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <label
                  htmlFor="cash-slider"
                  className="text-xs font-bold text-[#43586A]"
                >
                  现有存款
                </label>
                <span className="riso-mono text-2xl font-extrabold text-[#142334] tnum">
                  ¥{cashWan}
                  <span className="text-sm font-bold ml-0.5">万</span>
                </span>
              </div>

              <button
                type="button"
                onClick={handleRandomPersona}
                className="pressable min-h-[36px] px-2.5 rounded-lg bg-[#EAF0E8] border border-[#142334]/20 text-xs font-semibold text-[#142334]"
              >
                🎲 手气随机
              </button>
            </div>

            <input
              id="cash-slider"
              type="range"
              min={5}
              max={300}
              step={5}
              value={cashWan}
              style={{ '--control-value': cashWan } as React.CSSProperties}
              onChange={(e) => handleCashWanChange(Number(e.target.value))}
              className="sleep-slider"
              aria-label="初始存款金额（万元）"
            />

            <div className="grid grid-cols-4 gap-1.5">
              {CASH_PRESETS_WAN.map((preset) => {
                const active = cashWan === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      playSound('tick');
                      handleCashWanChange(preset);
                    }}
                    className={`pressable min-h-[34px] rounded-lg text-xs font-bold tnum border ${
                      active
                        ? 'bg-[#142334] text-[#FAFBF8] border-[#142334]'
                        : 'bg-[#EAF0E8]/70 text-[#43586A] border-[#142334]/15'
                    }`}
                  >
                    {preset}万
                  </button>
                );
              })}
            </div>
          </div>

          <div className="riso-dashed-rule" />

          {/* 2. 开局住处 4 选 1 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#43586A]">落脚住处（决定年生活费）</span>
              <span className="text-[11px] text-[#5B7083]">开局专属漫画第 1 格</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {STARTING_LIVING_TIERS.map((tier) => {
                const active = config.livingTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => handleLocationSelect(tier.id as StartingLocationId)}
                    aria-pressed={active}
                    className={`pressable min-h-[58px] px-1 py-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-0.5 ${
                      active
                        ? 'bg-[#168067]/12 border-[#168067] ring-1 ring-[#168067] text-[#142334]'
                        : 'bg-[#EAF0E8]/60 border-[#142334]/15 text-[#43586A]'
                    }`}
                  >
                    <span className="text-sm leading-none">
                      {tier.icon} <strong className="text-xs">{tier.shortName}</strong>
                    </span>
                    <span className="riso-mono text-[11px] font-semibold tnum text-[#168067]">
                      {formatWan(tier.annualExpense)}/年
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. 理财方式 4 选 1 + 1 行大白话效果说明 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#43586A]">理财方式（每年复利结算）</span>
              {editingName ? (
                <input
                  type="text"
                  maxLength={12}
                  value={config.nickname}
                  onChange={(e) => onChangeConfig({ ...config, nickname: e.target.value })}
                  onBlur={() => setEditingName(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setEditingName(false);
                  }}
                  autoFocus
                  placeholder="匿名睡友"
                  className="w-28 px-2 py-0.5 rounded border border-[#168067] bg-[#FAFBF8] text-xs text-right text-[#142334]"
                  aria-label="睡友昵称"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  className="text-[11px] text-[#5B7083] underline decoration-dotted underline-offset-2"
                >
                  代号：{config.nickname || '匿名睡友'} ✎
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {INVEST_STYLES.map((style) => {
                const active = config.investStyle === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => handleInvestSelect(style.id)}
                    aria-pressed={active}
                    className={`pressable min-h-[52px] px-1 py-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-0.5 ${
                      active
                        ? 'bg-[#142334] border-[#142334] text-[#FAFBF8]'
                        : 'bg-[#EAF0E8]/60 border-[#142334]/15 text-[#43586A]'
                    }`}
                  >
                    <span className="text-sm leading-none">{style.icon}</span>
                    <span className="text-[11px] font-bold leading-tight">{style.shortName}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#344A5E] bg-[#EAF0E8]/80 rounded-lg px-2.5 py-1.5 border border-[#142334]/10">
              <strong className="text-[#168067]">{selectedInvest.name}：</strong>
              {selectedInvest.summary}
            </p>
          </div>
        </section>

        {/* 主行动 CTA */}
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              playSound('stamp');
              onStart();
            }}
            className="pressable w-full min-h-[54px] rounded-2xl bg-[#C93A32] text-[#FAFBF8] riso-comic-frame flex items-center justify-center gap-2 text-base font-bold tracking-wide"
          >
            <span>翻开第 1 格 · 闭眼开睡</span>
            <span aria-hidden="true">→</span>
          </button>
          <p className="text-center text-[11px] text-[#5B7083]">
            每格 = 睡过 1 整年 · 默认竖滑条漫，局内可随时切单格翻页
          </p>
        </div>
      </div>
    </div>
  );
}
