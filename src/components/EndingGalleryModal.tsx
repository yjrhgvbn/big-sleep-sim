/**
 * 《大睡理论》V5.0 · 单行本藏品画廊弹窗（EndingGalleryModal）
 *
 * 采用原生 `<dialog>` + 双标签页：
 * 1. 「12 名画终局」：展示 12 幅世界名画收集进度，点开可查看最佳战绩并一键重印 9:16 单行本封面；
 * 2. 「55 漫画原画」：按开局/风口/8 大世道/奇遇/理财分组展示已翻到的手绘分镜，点开可赏原图与名台词。
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  ComicPanelDef,
  EndingMeta,
  LocalProgress,
  SimulationSummary,
} from '../types/game';
import { ENDING_LIST, getEndingArtPath, resolveEndingMeta } from '../data/endings';
import { COMIC_PANELS, COVER_IMAGE_PATH } from '../data/panels';
import { formatWan, getWorldDisplay } from '../engine/presets';
import { playSound } from '../utils/soundEngine';

interface EndingGalleryModalProps {
  open: boolean;
  progress: LocalProgress;
  onClose: () => void;
  onReprintEndingPoster: (summary: SimulationSummary) => void;
  onResetProgress: () => void;
}

type GalleryTab = 'endings' | 'panels';

interface PanelGroup {
  title: string;
  items: { id: string; title: string; imagePath: string; speaker?: string; bubble?: string; caption: string; unlocked: boolean }[];
}

export function EndingGalleryModal({
  open,
  progress,
  onClose,
  onReprintEndingPoster,
  onResetProgress,
}: EndingGalleryModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<GalleryTab>('endings');
  const [selectedEnding, setSelectedEnding] = useState<EndingMeta | null>(null);
  const [selectedPanel, setSelectedPanel] = useState<{
    title: string;
    imagePath: string;
    speaker?: string;
    bubble?: string;
    caption: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      document.body.style.overflow = 'hidden';
    } else if (dialog.open) {
      dialog.close();
      document.body.style.overflow = '';
      setSelectedEnding(null);
      setSelectedPanel(null);
      setConfirmReset(false);
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const unlockedEndingSet = useMemo(
    () => new Set(progress.unlockedEndings),
    [progress.unlockedEndings],
  );
  const unlockedPanelSet = useMemo(
    () => new Set(progress.unlockedPanelIds),
    [progress.unlockedPanelIds],
  );

  const panelGroups = useMemo<PanelGroup[]>(() => {
    const mapItem = (p: ComicPanelDef) => ({
      id: p.id,
      title: p.galleryTitle,
      imagePath: p.imagePath,
      speaker: p.speaker,
      bubble: p.bubble,
      caption: p.caption,
      unlocked: unlockedPanelSet.has(p.id),
    });

    return [
      {
        title: '封面与开局卧舱（5）',
        items: [
          {
            id: 'cover_sleep',
            title: '单行本封面 · 梦穿十年',
            imagePath: COVER_IMAGE_PATH,
            caption: '填好存款与理财，闭眼睡到 AI 养你那天。',
            unlocked: true,
          },
          ...COMIC_PANELS.filter((p) => p.kind === 'intro').map(mapItem),
        ],
      },
      {
        title: '第 2 格 · 世道风口分叉（4）',
        items: COMIC_PANELS.filter((p) => p.kind === 'fork').map(mapItem),
      },
      {
        title: '8 大平行世道主线（32）',
        items: COMIC_PANELS.filter((p) => p.kind === 'world').map(mapItem),
      },
      {
        title: '奇遇变身与秘境搬家（6）',
        items: COMIC_PANELS.filter((p) => p.kind === 'wonder').map(mapItem),
      },
      {
        title: '荒诞理财与生活插曲（8）',
        items: COMIC_PANELS.filter((p) => p.kind === 'event').map(mapItem),
      },
    ];
  }, [unlockedPanelSet]);

  const totalPanels = COMIC_PANELS.length + 1;
  const unlockedPanelsCount = Math.min(totalPanels, progress.unlockedPanelIds.length + 1);

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    if (selectedEnding) {
      setSelectedEnding(null);
    } else if (selectedPanel) {
      setSelectedPanel(null);
    } else {
      onClose();
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const handleReprint = (ending: EndingMeta) => {
    const stat = progress.endingStats[ending.id];
    const snap = stat?.bestSnapshot;
    const summary: SimulationSummary = snap
      ? {
          ending: resolveEndingMeta(ending.id, snap.world, snap.bodyForm),
          nickname: snap.nickname,
          initialCash: snap.initialCash,
          finalCash: snap.finalCash,
          sleptYears: snap.sleptYears,
          endYear: snap.endYear,
          staticSleepYears: snap.staticSleepYears,
          staticWakeYear: snap.staticWakeYear,
          finalAi: snap.finalAi,
          world: snap.world,
          doubaoRevealed: snap.doubaoRevealed,
          bodyForm: snap.bodyForm,
          finalLocation: snap.finalLocation,
          investStyle: snap.investStyle,
          panelCount: Math.max(3, snap.sleptYears),
          highlights: [],
        }
      : {
          ending,
          nickname: '资深睡友',
          initialCash: 350_000,
          finalCash: 350_000,
          sleptYears: 8,
          endYear: 2034,
          staticSleepYears: 7.5,
          staticWakeYear: 2034,
          finalAi: 100,
          world: 'w_doubao',
          doubaoRevealed: true,
          bodyForm: 'carbon',
          finalLocation: 'county',
          investStyle: 'dividend',
          panelCount: 8,
          highlights: [],
        };
    playSound('paperSlide');
    onReprintEndingPoster(summary);
  };

  return (
    <dialog
      ref={dialogRef}
      className="sleep-dialog sleep-dialog-gallery"
      aria-label="单行本藏品画廊"
      onCancel={handleCancel}
      onClick={handleBackdropClick}
    >
      <div className="flex flex-col h-full bg-[#EAF0E8] text-[#142334] pt-safe pb-safe">
        {/* 顶栏 */}
        <div className="px-4 py-3 bg-[#FAFBF8] border-b border-[#142334]/15 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="riso-serif text-lg font-bold text-[#142334]">
              单行本藏品画廊
            </h2>
            <p className="text-xs text-[#4B5E6F] tnum">
              累计试睡 {progress.totalRuns} 卷 · 探索 {progress.discoveredWorlds.length}/8 个平行宇宙
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pressable min-h-[44px] min-w-[44px] rounded-xl border border-[#142334]/20 bg-[#EAF0E8] font-bold text-sm"
            aria-label="关闭画廊"
          >
            ✕
          </button>
        </div>

        {/* 双标签切换 */}
        <div className="px-4 pt-3 pb-2 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#DCE5DA] border border-[#142334]/15">
            <button
              type="button"
              onClick={() => {
                playSound('toggle');
                setTab('endings');
                setSelectedPanel(null);
              }}
              className={`pressable min-h-[40px] rounded-lg text-xs font-bold tnum ${
                tab === 'endings'
                  ? 'bg-[#142334] text-[#FAFBF8] shadow-sm'
                  : 'text-[#43586A]'
              }`}
            >
              🎨 名画终局 ({progress.unlockedEndings.length}/{ENDING_LIST.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('toggle');
                setTab('panels');
                setSelectedEnding(null);
              }}
              className={`pressable min-h-[40px] rounded-lg text-xs font-bold tnum ${
                tab === 'panels'
                  ? 'bg-[#142334] text-[#FAFBF8] shadow-sm'
                  : 'text-[#43586A]'
              }`}
            >
              🎞️ 漫画原画 ({unlockedPanelsCount}/{totalPanels})
            </button>
          </div>
        </div>

        {/* 主体滚动区 */}
        <div className="flex-1 overflow-y-auto riso-scroller px-4 pb-6">
          {selectedEnding ? (
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => setSelectedEnding(null)}
                className="pressable min-h-[38px] px-3 rounded-lg bg-[#FAFBF8] border border-[#142334]/20 text-xs font-bold"
              >
                ← 返回 12 名画列表
              </button>

              <div className="rounded-2xl bg-[#FAFBF8] riso-comic-frame overflow-hidden">
                <div className="aspect-[4/3] w-full bg-[#F5F1E6]">
                  <img
                    src={getEndingArtPath(selectedEnding.id)}
                    alt={selectedEnding.title}
                    className="w-full h-full object-cover block"
                  />
                </div>
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs font-bold"
                      style={{ color: selectedEnding.accentColor }}
                    >
                      {selectedEnding.volLabel}
                    </span>
                    <span className="riso-mono text-xs text-[#4B5E6F] tnum">
                      达成 {progress.endingStats[selectedEnding.id]?.count ?? 1} 次
                    </span>
                  </div>
                  <h3 className="riso-serif text-xl font-bold">{selectedEnding.title}</h3>
                  <p className="text-sm leading-relaxed text-[#2C4154]">
                    {selectedEnding.diagnosis}
                  </p>

                  {progress.endingStats[selectedEnding.id]?.bestSnapshot && (
                    <div className="rounded-xl bg-[#EAF0E8] p-2.5 text-xs text-[#344A5E] flex flex-wrap gap-x-3 gap-y-1 tnum">
                      <span>
                        最佳实睡{' '}
                        <strong>
                          {progress.endingStats[selectedEnding.id]!.bestSnapshot!.sleptYears} 年
                        </strong>
                      </span>
                      <span>
                        终局余额{' '}
                        <strong>
                          {formatWan(
                            progress.endingStats[selectedEnding.id]!.bestSnapshot!.finalCash,
                          )}
                        </strong>
                      </span>
                      <span>
                        世道{' '}
                        <strong>
                          {
                            getWorldDisplay(
                              progress.endingStats[selectedEnding.id]!.bestSnapshot!.world,
                              progress.endingStats[selectedEnding.id]!.bestSnapshot!
                                .doubaoRevealed,
                            ).name
                          }
                        </strong>
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleReprint(selectedEnding)}
                    className="pressable w-full min-h-[46px] rounded-xl bg-[#168067] text-[#FAFBF8] font-bold text-sm riso-ink-border"
                  >
                    🖨️ 重印这张 9:16 单行本封面
                  </button>
                </div>
              </div>
            </div>
          ) : selectedPanel ? (
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => setSelectedPanel(null)}
                className="pressable min-h-[38px] px-3 rounded-lg bg-[#FAFBF8] border border-[#142334]/20 text-xs font-bold"
              >
                ← 返回 55 原画列表
              </button>

              <div className="rounded-2xl bg-[#FAFBF8] riso-comic-frame overflow-hidden">
                <div className="aspect-[4/3] w-full bg-[#F5F1E6]">
                  <img
                    src={selectedPanel.imagePath}
                    alt={selectedPanel.title}
                    className="w-full h-full object-cover block"
                  />
                </div>
                <div className="p-4 space-y-2">
                  <h3 className="riso-serif text-lg font-bold">{selectedPanel.title}</h3>
                  {selectedPanel.bubble && (
                    <p className="rounded-xl bg-[#EAF0E8] px-3 py-2 text-xs text-[#142334]">
                      {selectedPanel.speaker && (
                        <strong className="text-[#168067] mr-1">
                          【{selectedPanel.speaker}】
                        </strong>
                      )}
                      {selectedPanel.bubble}
                    </p>
                  )}
                  <p className="text-xs leading-relaxed text-[#344A5E]">
                    {selectedPanel.caption}
                  </p>
                </div>
              </div>
            </div>
          ) : tab === 'endings' ? (
            <div className="space-y-4 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                {ENDING_LIST.map((ending) => {
                  const unlocked = unlockedEndingSet.has(ending.id);
                  return (
                    <button
                      key={ending.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        if (!unlocked) return;
                        playSound('cardSwipe');
                        setSelectedEnding(ending);
                      }}
                      className={`pressable rounded-xl overflow-hidden text-left border flex flex-col ${
                        unlocked
                          ? 'bg-[#FAFBF8] border-[#142334] riso-shadow-sm'
                          : 'bg-[#E5ECE4] border-[#142334]/20 cursor-default'
                      }`}
                    >
                      <div className="aspect-[4/3] w-full relative overflow-hidden">
                        {unlocked ? (
                          <>
                            <img
                              src={getEndingArtPath(ending.id)}
                              alt={ending.title}
                              className="w-full h-full object-cover block"
                              loading="lazy"
                            />
                            <span
                              className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#FAFBF8]/92 text-[10px] font-bold border"
                              style={{
                                borderColor: ending.accentColor,
                                color: ending.accentColor,
                              }}
                            >
                              {ending.badge}
                            </span>
                          </>
                        ) : (
                          <div className="w-full h-full riso-halftone-locked flex flex-col items-center justify-center p-2 text-center">
                            <span className="text-xl opacity-50">🔒</span>
                            <span className="text-[10px] font-bold text-[#4B5E6F] mt-1">
                              {ending.volLabel}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="p-2 flex-1 flex flex-col justify-between gap-1">
                        <div className="text-xs font-bold text-[#142334] leading-snug">
                          {unlocked ? ending.title : '？？？'}
                        </div>
                        <p className="text-[10.5px] leading-snug text-[#4B5E6F] line-clamp-2">
                          {unlocked ? ending.subtitle : ending.unlockHint}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 重置收藏 */}
              <div className="pt-2 border-t border-dashed border-[#142334]/20 flex justify-center">
                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#C93A32] font-bold">
                      确认清空全部收集记录？
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playSound('negative');
                        onResetProgress();
                        setConfirmReset(false);
                      }}
                      className="pressable min-h-[36px] px-3 rounded-lg bg-[#C93A32] text-[#FAFBF8] text-xs font-bold"
                    >
                      确认清空
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="pressable min-h-[36px] px-2.5 rounded-lg border border-[#142334]/25 text-xs font-semibold"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="text-xs text-[#5B7083] underline decoration-dotted underline-offset-4 py-1"
                  >
                    清空本地收藏记录
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-1">
              {panelGroups.map((group) => (
                <section key={group.title} className="space-y-2">
                  <h3 className="text-xs font-bold text-[#43586A] px-0.5">
                    {group.title}
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!item.unlocked}
                        onClick={() => {
                          if (!item.unlocked) return;
                          playSound('cardSwipe');
                          setSelectedPanel(item);
                        }}
                        className={`pressable rounded-lg overflow-hidden border text-left ${
                          item.unlocked
                            ? 'bg-[#FAFBF8] border-[#142334]/80'
                            : 'bg-[#DCE5DA] border-[#142334]/15 cursor-default'
                        }`}
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden">
                          {item.unlocked ? (
                            <img
                              src={item.imagePath}
                              alt={item.title}
                              className="w-full h-full object-cover block"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full riso-halftone-locked flex items-center justify-center text-sm opacity-45">
                              🎞️
                            </div>
                          )}
                        </div>
                        <div className="px-1.5 py-1 text-[10px] font-semibold truncate text-[#142334]">
                          {item.unlocked ? item.title : '未翻到'}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
