/**
 * 《大睡理论》V5.0 · 单行本结案页（ResultScreen）
 *
 * 设计要点：
 * 1. 全宽 4:3 世界名画终局（`ending_<id>.webp`）+ 倾斜双线实体红章；
 * 2. 战绩透明卡片（实睡年数 / AI 进度 / 存款轨迹），支持 1 键「发朋友圈前打码真实存款」；
 * 3. 提炼本卷 3 条漫画名场面回顾，并一键生成 9:16 高清单行本封面图或换分支重刷。
 */

import type { LocalProgress, SimulationSummary } from '../types/game';
import { ENDING_LIST, getEndingArtPath } from '../data/endings';
import {
  formatWan,
  getBodyForm,
  getInvestStyle,
  getLivingTier,
  getWorldDisplay,
} from '../engine/presets';
import { playSound } from '../utils/soundEngine';

interface ResultScreenProps {
  summary: SimulationSummary;
  newlyUnlocked: string[];
  progress: LocalProgress;
  hideCash: boolean;
  muted: boolean;
  onToggleHideCash: (next: boolean) => void;
  onOpenPoster: () => void;
  onReplaySameConfig: () => void;
  onBackToSetup: () => void;
  onOpenGallery: () => void;
  onToggleMute: () => void;
}

export function ResultScreen({
  summary,
  newlyUnlocked,
  progress,
  hideCash,
  muted,
  onToggleHideCash,
  onOpenPoster,
  onReplaySameConfig,
  onBackToSetup,
  onOpenGallery,
  onToggleMute,
}: ResultScreenProps) {
  const world = getWorldDisplay(summary.world, summary.doubaoRevealed);
  const loc = getLivingTier(summary.finalLocation);
  const invest = getInvestStyle(summary.investStyle);
  const form = getBodyForm(summary.bodyForm);

  const stampClass =
    summary.ending.category === 'secret'
      ? 'riso-stamp-purple'
      : summary.ending.category === 'lose'
        ? 'riso-stamp'
        : 'riso-stamp-teal';

  const paperTone =
    summary.ending.category === 'secret'
      ? 'bg-[#F4F1FA]'
      : summary.ending.category === 'lose'
        ? 'bg-[#F6ECE9]'
        : 'riso-paper';

  const cashGrew = summary.finalCash >= summary.initialCash;

  return (
    <div className={`min-h-dvh ${paperTone} text-[#142334] pt-safe pb-safe`}>
      <div className="mx-auto w-full max-w-[440px] px-3.5 pt-2.5 pb-8 space-y-3.5">
        {/* 顶栏 */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-[#142334] text-[#FAFBF8] text-[11px] font-bold shrink-0">
              {world.volNumber}
            </span>
            <span className="text-xs font-bold text-[#43586A] truncate">
              {world.icon} {world.name} · 终章结案
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('toggle');
                onOpenGallery();
              }}
              className="pressable min-h-[42px] px-2.5 rounded-xl bg-[#FAFBF8] border border-[#142334]/20 text-xs font-semibold flex items-center gap-1"
            >
              <span>🖼️</span>
              <span className="riso-mono font-bold text-[#168067]">
                {progress.unlockedEndings.length}/{ENDING_LIST.length}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="pressable min-h-[42px] min-w-[42px] rounded-xl bg-[#FAFBF8] border border-[#142334]/20 flex items-center justify-center text-base"
              aria-label={muted ? '开启音效' : '静音'}
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        {/* 新解锁喜报 */}
        {newlyUnlocked.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {newlyUnlocked.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-1 rounded-full bg-[#C98618] text-[#FAFBF8] text-xs font-bold riso-shadow-sm"
              >
                ✨ 新收集：{tag}
              </span>
            ))}
          </div>
        )}

        {/* 主终局名画单行本卡 */}
        <article className="rounded-2xl bg-[#FAFBF8] riso-comic-frame overflow-hidden animate-panel-in">
          <div className="relative aspect-[4/3] w-full bg-[#F5F1E6] overflow-hidden">
            <img
              src={getEndingArtPath(summary.ending.id)}
              alt={`终局名画：${summary.ending.title}`}
              className="w-full h-full object-cover block"
            />
            <div
              className={`absolute bottom-3 right-3 px-3 py-1 rounded-lg animate-stamp-slam ${stampClass}`}
            >
              <span className="riso-serif text-base font-bold tracking-wider">
                {summary.ending.badge}
              </span>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div>
              <p className="text-xs font-bold tracking-wide" style={{ color: summary.ending.accentColor }}>
                {summary.ending.volLabel} · 睡友：{summary.nickname}
              </p>
              <h1 className="riso-serif text-2xl font-bold text-[#142334] mt-0.5 leading-snug">
                {summary.ending.title}
              </h1>
              <p className="text-xs font-semibold text-[#4B5E6F] mt-0.5">
                {summary.ending.subtitle}
              </p>
            </div>

            <p className="text-sm leading-relaxed text-[#1E3142] bg-[#EAF0E8]/70 rounded-xl p-3 border border-[#142334]/10">
              {summary.ending.diagnosis}
            </p>

            {/* 战绩三格账单 */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-[#142334] text-[#FAFBF8] p-2.5 text-center">
                <div className="text-[11px] text-[#A7BAC7]">实睡战绩</div>
                <div className="riso-mono text-lg font-extrabold text-[#7CE0C3] mt-0.5 tnum">
                  {summary.sleptYears} 年
                </div>
                <div className="text-[11px] text-[#C8D6DE] tnum">{summary.endYear}年醒</div>
              </div>

              <div className="rounded-xl bg-[#142334] text-[#FAFBF8] p-2.5 text-center">
                <div className="text-[11px] text-[#A7BAC7]">AI 养人进度</div>
                <div className="riso-mono text-lg font-extrabold text-[#F3C669] mt-0.5 tnum">
                  {summary.finalAi}%
                </div>
                <div className="text-[11px] text-[#C8D6DE] tnum">共 {summary.panelCount} 格</div>
              </div>

              <div className="rounded-xl bg-[#142334] text-[#FAFBF8] p-2.5 text-center">
                <div className="text-[11px] text-[#A7BAC7]">存款轨迹</div>
                {hideCash ? (
                  <>
                    <div className="text-sm font-extrabold text-[#EAF0E8] mt-1">
                      本金已打码
                    </div>
                    <div className="text-[11px] text-[#C8D6DE] tnum">
                      理论 {summary.staticSleepYears.toFixed(1)}年
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      className={`riso-mono text-base font-extrabold mt-0.5 tnum ${
                        cashGrew ? 'text-[#7CE0C3]' : 'text-[#F48B85]'
                      }`}
                    >
                      {formatWan(summary.finalCash)}
                    </div>
                    <div className="text-[11px] text-[#C8D6DE] tnum">
                      初 {formatWan(summary.initialCash)}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 隐私打码一键开关 */}
            <button
              type="button"
              onClick={() => {
                playSound('toggle');
                onToggleHideCash(!hideCash);
              }}
              aria-pressed={hideCash}
              className={`pressable w-full min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                hideCash
                  ? 'border-[#168067] bg-[#168067]/10 text-[#168067]'
                  : 'border-[#142334]/20 bg-[#EAF0E8]/60 text-[#344A5E]'
              }`}
            >
              <span>🙈 发朋友圈前打码真实存款（同步海报）</span>
              <span className="riso-mono font-bold">{hideCash ? '已打码' : '未打码'}</span>
            </button>

            {/* 归宿徽章行 */}
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-[#EAF0E8] border border-[#142334]/20 font-semibold">
                {world.icon} {world.name}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#EAF0E8] border border-[#142334]/20 font-semibold">
                {loc.icon} {loc.name}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#EAF0E8] border border-[#142334]/20 font-semibold">
                {invest.icon} {invest.name}
              </span>
              {summary.bodyForm !== 'carbon' && (
                <span className="px-2.5 py-1 rounded-full bg-[#F4F1FA] border border-[#6E47B8]/40 text-[#6E47B8] font-bold">
                  {form.icon} {form.name}
                </span>
              )}
            </div>

            {/* 本卷 3 条名场面回顾 */}
            {summary.highlights.length > 0 && (
              <div className="pt-2 border-t border-dashed border-[#142334]/20 space-y-1.5">
                <h2 className="text-xs font-bold text-[#43586A]">📖 本卷漫画名场面</h2>
                <ul className="space-y-1 text-xs text-[#2B4052]">
                  {summary.highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-[#168067] font-bold shrink-0">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </article>

        {/* 行动区 */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              playSound('paperSlide');
              onOpenPoster();
            }}
            className="pressable w-full min-h-[52px] rounded-2xl bg-[#168067] text-[#FAFBF8] riso-comic-frame text-base font-bold"
          >
            🖨️ 生成 9:16 单行本封面图（发群/朋友圈）
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                playSound('stamp');
                onReplaySameConfig();
              }}
              className="pressable min-h-[48px] rounded-xl bg-[#FAFBF8] riso-ink-border riso-shadow-sm text-sm font-bold text-[#142334]"
            >
              🔄 换条分支再刷
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('toggle');
                onBackToSetup();
              }}
              className="pressable min-h-[48px] rounded-xl bg-[#FAFBF8] riso-ink-border riso-shadow-sm text-sm font-bold text-[#43586A]"
            >
              💰 调存款重来
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
