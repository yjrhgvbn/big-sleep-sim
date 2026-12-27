/**
 * 《大睡理论模拟器》V3.4 · 方案 G1「国家休眠局 · 藏品馆」（EndingGalleryModal）
 *
 * 重构要点：
 * 1. 全屏纸面藏品馆（移动端 100dvh，桌面端居中 460px 档案卡），将有效浏览画布大幅释放；
 * 2. 彻底提纯为三大零凑数展厅：
 *    - 展厅 1（默认首屏）：12 名画终局（2 列严格等高藏品墙 + 未启封孔版卡背 + 点击详情鉴赏/折叠提示/重印海报）；
 *    - 展厅 2：9 平行世道窗景馆（7 显性 + 独立拆分的隐藏双璧「外星拜猫 / 厌世清算」，配 9 套孔版窗景小画、
 *      `w_doubao` 零点起义表/里翻面彩蛋，以及每世道 4 枚共 36 枚终章分支邮票槽）；
 *    - 展厅 3：7 奇遇秘境馆（5 大非人变身 + 2 大隐藏秘境，彻底砍掉「真人·未变身」、4 开局城市复读框与孤儿 0/16 进度条，
 *      顶部呈现 4 枚馆长系列里程碑）；
 * 3. 累计战绩与清空存档收入右上角「收集度 ⓘ」馆长履历浮层，主画布零杂音。
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Image as ImageIcon,
  Info,
  Lock,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BodyFormId,
  EndingId,
  EndingMeta,
  LivingTierId,
  LockedWorldRegimeId,
  SimulationSummary,
} from '../types/game';
import type { LocalProgress } from '../engine/storage';
import {
  ENDINGS,
  ENDING_LIST,
  ENDING_LOCKED_HINTS,
  ENDING_UNLOCK_TIPS,
} from '../data/endings';
import {
  type GalleryWorldId,
  W_COSMIC_ALIEN_HINT,
  W_COSMIC_ALIEN_META,
  W_COSMIC_BUDDHA_HINT,
  W_COSMIC_BUDDHA_META,
  W_DOUBAO_REVEALED_META,
  WORLD_EPILOGUE_SLOT_IDS,
  getWorldRegime,
} from '../data/worldRegimes';
import { WORLD_EPILOGUES } from '../data/v2/epilogues';
import { BODY_FORMS, BODY_FORM_MAP } from '../data/bodyForms';
import { LIVING_TIERS } from '../engine/presets';
import { RisoEndingArt } from './RisoArtwork';
import { playSound } from '../utils/soundEngine';

export interface EndingGalleryModalProps {
  open: boolean;
  onClose: () => void;
  progress: LocalProgress;
  onResetProgress: () => void;
  /** 从藏品馆已解锁名画详情直接重印 9:16 纪念海报 */
  onReprintPoster?: (summary: SimulationSummary) => void;
}

type GalleryTab = 'endings' | 'worlds' | 'wonders';

const NON_HUMAN_FORMS = BODY_FORMS.filter((form) => form.id !== 'carbon');
const SECRET_LOCATIONS = LIVING_TIERS.filter((loc) => Boolean(loc.unlockable));

const BODY_FORM_UNLOCK_HINTS: Record<Exclude<BodyFormId, 'carbon'>, string> = {
  cyborg: '在街角改造诊所或机械升级奇遇里，试试机械腰与助眠装置。',
  appliance: '留意特价意识上传或厨电托管传闻，化作恒温待机的小家电。',
  vat: '响应大厂 37℃ 恒温玻璃舱深潜试睡招募，从此隔绝户外琐事。',
  phantom: '把社交与露面彻底外包给 AI 替身，在真假本尊分岔完成脱壳。',
  glitch_ghost: '留心现实里偶尔卡顿的墙缝异象，听说有人成了免租穿墙人。',
};

const ENDING_GROUPS: Array<{
  category: EndingMeta['category'];
  title: string;
  accentColor: string;
}> = [
  { category: 'secret', title: '破格真结局', accentColor: '#6E47B8' },
  { category: 'win', title: '世俗通关', accentColor: '#168067' },
  { category: 'lose', title: '提前惊醒', accentColor: '#B4372E' },
];

function getShortCardTitle(rawTitle: string): string {
  const parts = rawTitle
    .split(/\s*[·・]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts[0] ?? rawTitle;
}

function isPointOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

function formatDurationShort(months: number): string {
  if (!Number.isFinite(months) || months <= 0) return '暂无';
  if (months >= 360) return '30.0+ 年';
  if (months < 12) return `${Math.round(months)} 个月`;
  return `${(months / 12).toFixed(1)} 年`;
}

function getCategoryStyle(category: EndingMeta['category']) {
  if (category === 'secret') {
    return {
      label: '破格',
      frame: 'border-[#6E47B8] bg-[#FBF9FF]',
      stamp: 'border-[#6E47B8] text-[#6E47B8]',
      pill: 'bg-[#F3EEFC] text-[#543299]',
    };
  }
  if (category === 'lose') {
    return {
      label: '惊醒',
      frame: 'border-[#B4372E] bg-[#FDF9F7]',
      stamp: 'border-[#B4372E] text-[#B4372E]',
      pill: 'bg-[#FCEEEA] text-[#A62922]',
    };
  }
  return {
    label: '睡赢',
    frame: 'border-[#1C2C3B] bg-[#FAFBF8]',
    stamp: 'border-[#168067] text-[#168067]',
    pill: 'bg-[#E3F1EC] text-[#0F5C4A]',
  };
}

function parseRegimeFormCombos(combos: string[]): Map<LockedWorldRegimeId, BodyFormId[]> {
  const map = new Map<LockedWorldRegimeId, BodyFormId[]>();
  for (const entry of combos) {
    if (typeof entry !== 'string') continue;
    const parts = entry.includes('::') ? entry.split('::') : entry.split(':');
    if (parts.length !== 2) continue;
    const regimeId = parts[0].trim() as LockedWorldRegimeId;
    const formId = parts[1].trim() as BodyFormId;
    if (!regimeId || !(formId in BODY_FORM_MAP)) continue;
    const list = map.get(regimeId) ?? [];
    if (!list.includes(formId)) {
      list.push(formId);
      map.set(regimeId, list);
    }
  }
  return map;
}

/** 9 大平行宇宙迷你窗景 SVG（与 DoodleStage 窗外奇观一脉相承的新孔版缩略画） */
function WorldWindowThumb({
  worldId,
  doubaoShowFront = false,
}: {
  worldId: GalleryWorldId;
  doubaoShowFront?: boolean;
}) {
  const frameClass =
    'block h-[56px] w-[88px] shrink-0 rounded-lg border-[1.5px] border-[#1C2C3B] shadow-[1.5px_1.5px_0_rgba(28,44,59,0.14)]';

  if (worldId === 'w_doubao') {
    if (doubaoShowFront) {
      return (
        <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
          <rect width="120" height="76" fill="#FBE8EF" />
          <circle cx="60" cy="40" r="21" fill="#FDE68A" stroke="#1C2C3B" strokeWidth="2.2" />
          <path
            d="M49 36 Q53 32 57 36 M63 36 Q67 32 71 36"
            fill="none"
            stroke="#1C2C3B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M53 46 Q60 52 67 46"
            fill="none"
            stroke="#1C2C3B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="44" cy="42" r="3.5" fill="#F472B6" opacity="0.55" />
          <circle cx="76" cy="42" r="3.5" fill="#F472B6" opacity="0.55" />
          <rect x="6" y="6" width="52" height="14" rx="4" fill="#FAFBF8" stroke="#BE185D" strokeWidth="1" />
          <text x="32" y="16" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#BE185D">
            福利暖城
          </text>
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
        <rect width="120" height="76" fill="#F4CECE" />
        <polygon points="52,38 8,76 34,76" fill="#DC2626" opacity="0.32" />
        <polygon points="68,38 112,76 86,76" fill="#DC2626" opacity="0.32" />
        <circle cx="60" cy="36" r="20" fill="#FDE68A" stroke="#1C2C3B" strokeWidth="2.2" />
        <circle cx="52" cy="35" r="4" fill="#DC2626" />
        <circle cx="68" cy="35" r="4" fill="#DC2626" />
        <path d="M47 28 L57 32 M73 28 L63 32" stroke="#1C2C3B" strokeWidth="2.2" />
        <rect x="6" y="6" width="52" height="14" rx="4" fill="#1C2C3B" />
        <text x="32" y="16" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#FCA5A5">
          零点戒严
        </text>
      </svg>
    );
  }

  if (worldId === 'w_whale') {
    return (
      <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
        <rect width="120" height="76" fill="#D4ECE6" />
        <ellipse cx="64" cy="46" rx="34" ry="18" fill="#168067" stroke="#1C2C3B" strokeWidth="2.2" />
        <polygon points="30,46 12,33 17,56" fill="#168067" stroke="#1C2C3B" strokeWidth="2.2" />
        <circle cx="80" cy="42" r="3.2" fill="#FAFBF8" />
        <path
          d="M64 28 Q63 14 52 12 M64 28 Q68 14 78 12"
          fill="none"
          stroke="#0F766E"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect x="6" y="6" width="46" height="14" rx="4" fill="#FAFBF8" stroke="#168067" strokeWidth="1" />
        <text x="29" y="16" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#0F5C4A">
          ¥0 掀桌
        </text>
      </svg>
    );
  }

  if (worldId === 'w_star') {
    return (
      <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
        <rect width="120" height="76" fill="#F4EEDB" />
        <path
          d="M60 14 L84 22 L82 46 C80 58 69 65 60 69 C51 65 40 58 38 46 L36 22 Z"
          fill="#EAB308"
          stroke="#1C2C3B"
          strokeWidth="2.2"
        />
        <path
          d="M50 40 L57 47 L72 32"
          fill="none"
          stroke="#FAFBF8"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="6" y="6" width="54" height="14" rx="4" fill="#FAFBF8" stroke="#9A6208" strokeWidth="1" />
        <text x="33" y="16" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#8A5406">
          免责800页
        </text>
      </svg>
    );
  }

  if (worldId === 'w_drama') {
    return (
      <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
        <rect width="120" height="76" fill="#DCEFE2" />
        <g fill="#B7DFC5">
          <rect x="0" y="0" width="20" height="19" />
          <rect x="40" y="0" width="20" height="19" />
          <rect x="80" y="0" width="20" height="19" />
          <rect x="20" y="19" width="20" height="19" />
          <rect x="60" y="19" width="20" height="19" />
          <rect x="100" y="19" width="20" height="19" />
          <rect x="0" y="38" width="20" height="19" />
          <rect x="40" y="38" width="20" height="19" />
          <rect x="80" y="38" width="20" height="19" />
          <rect x="20" y="57" width="20" height="19" />
          <rect x="60" y="57" width="20" height="19" />
          <rect x="100" y="57" width="20" height="19" />
        </g>
        <rect x="10" y="10" width="100" height="56" rx="4" fill="none" stroke="#1C2C3B" strokeWidth="1.8" strokeDasharray="6 4" />
        <circle cx="22" cy="21" r="4" fill="#E11D48" />
        <text x="30" y="24" fontSize="9.5" fontWeight="900" fill="#1C2C3B">
          REC 8K
        </text>
        <text x="60" y="51" textAnchor="middle" fontSize="13" fontWeight="900" fill="#BE123C">
          真？假？
        </text>
      </svg>
    );
  }

  if (worldId === 'w_mars') {
    return (
      <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
        <rect width="120" height="76" fill="#FBE7DB" />
        <rect x="10" y="12" width="66" height="52" rx="6" fill="#1C2C3B" />
        <text x="17" y="26" fontSize="8.5" fontWeight="800" fill="#F3C669">
          开盘 · LIVE
        </text>
        <text x="17" y="42" fontSize="12" fontWeight="900" fill="#4ADE80">
          1:20 必崩↑
        </text>
        <path d="M17 55 L32 49 L44 57 L66 44" fill="none" stroke="#F87171" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M98 18 L106 38 L90 38 Z" fill="#F97316" stroke="#1C2C3B" strokeWidth="1.8" />
        <rect x="92" y="38" width="12" height="16" fill="#FAFBF8" stroke="#1C2C3B" strokeWidth="1.8" />
        <circle cx="98" cy="61" r="5" fill="#CBD5E1" />
      </svg>
    );
  }

  if (worldId === 'w_credit') {
    return (
      <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
        <rect width="120" height="76" fill="#DCECF5" />
        <ellipse cx="60" cy="40" rx="36" ry="18" fill="#FAFBF8" stroke="#1C2C3B" strokeWidth="2.2" />
        <circle cx="60" cy="40" r="10" fill="#0284C7" stroke="#1C2C3B" strokeWidth="2" />
        <circle cx="60" cy="40" r="4" fill="#1C2C3B" />
        <rect x="20" y="18" width="80" height="14" fill="#DCECF5" />
        <line x1="24" y1="32" x2="96" y2="32" stroke="#1C2C3B" strokeWidth="2.2" />
        <rect x="6" y="6" width="52" height="14" rx="4" fill="#1C2C3B" />
        <text x="32" y="16" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#7DD3FC">
          22:00 让电
        </text>
      </svg>
    );
  }

  if (worldId === 'w_zoo') {
    return (
      <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
        <rect width="120" height="76" fill="#DCF1E1" />
        <line x1="18" y1="76" x2="18" y2="12" stroke="#168067" strokeWidth="4" />
        <line x1="102" y1="76" x2="102" y2="16" stroke="#168067" strokeWidth="4" />
        <circle cx="46" cy="28" r="8" fill="#1C2C3B" />
        <circle cx="74" cy="28" r="8" fill="#1C2C3B" />
        <circle cx="60" cy="44" r="20" fill="#FAFBF8" stroke="#1C2C3B" strokeWidth="2.2" />
        <ellipse cx="52" cy="42" rx="5" ry="4" fill="#1C2C3B" />
        <ellipse cx="68" cy="42" rx="5" ry="4" fill="#1C2C3B" />
        <circle cx="52" cy="41.5" r="1.5" fill="#FAFBF8" />
        <circle cx="68" cy="41.5" r="1.5" fill="#FAFBF8" />
        <ellipse cx="60" cy="49" rx="3.5" ry="2.2" fill="#1C2C3B" />
      </svg>
    );
  }

  if (worldId === 'w_cosmic_alien') {
    return (
      <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
        <rect width="120" height="76" fill="#ECE6FA" />
        <polygon points="60,20 30,76 90,76" fill="#C4B5FD" opacity="0.52" />
        <ellipse cx="60" cy="18" rx="24" ry="7" fill="#6E47B8" stroke="#1C2C3B" strokeWidth="1.8" />
        <path d="M50 16 C52 8 68 8 70 16" fill="#DDD6FE" stroke="#1C2C3B" strokeWidth="1.6" />
        <circle cx="60" cy="56" r="12" fill="#F59E0B" stroke="#1C2C3B" strokeWidth="2" />
        <polygon points="51,48 55,40 60,47" fill="#F59E0B" stroke="#1C2C3B" strokeWidth="1.5" />
        <polygon points="69,48 65,40 60,47" fill="#F59E0B" stroke="#1C2C3B" strokeWidth="1.5" />
        <polygon points="54,37 57,31 60,36 63,31 66,37" fill="#FACC15" stroke="#1C2C3B" strokeWidth="1.3" />
      </svg>
    );
  }

  // w_cosmic_buddha：反向蛇怪青警雷达
  return (
    <svg viewBox="0 0 120 76" className={frameClass} aria-hidden="true">
      <rect width="120" height="76" fill="#D5ECE8" />
      <circle cx="60" cy="40" r="24" fill="#FAFBF8" stroke="#0F766E" strokeWidth="2" strokeDasharray="5 3" />
      <ellipse cx="60" cy="40" rx="18" ry="10" fill="#14B8A6" stroke="#1C2C3B" strokeWidth="2" />
      <rect x="58" y="31" width="4" height="18" rx="2" fill="#1C2C3B" />
      <rect x="6" y="6" width="54" height="14" rx="4" fill="#1C2C3B" />
      <text x="33" y="16" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#5EEAD4">
        勿说谢谢
      </text>
    </svg>
  );
}

interface WorldMuseumItem {
  id: GalleryWorldId;
  regimeId: LockedWorldRegimeId;
  name: string;
  altName?: string;
  icon: string;
  altIcon?: string;
  speedLabel: string;
  accentColor: string;
  altAccentColor?: string;
  lead: string;
  altLead?: string;
  unlockHint: string;
  isSecret?: boolean;
  secretLabel?: string;
  unlocked: boolean;
  canFlipDoubao?: boolean;
  epilogueIds: readonly [string, string, string, string];
  achievedForms: BodyFormId[];
}

export function EndingGalleryModal({
  open,
  onClose,
  progress,
  onResetProgress,
  onReprintPoster,
}: EndingGalleryModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const [activeTab, setActiveTab] = useState<GalleryTab>('endings');
  const [selectedEnding, setSelectedEnding] = useState<EndingMeta | null>(null);
  const [showSpoilerTip, setShowSpoilerTip] = useState(false);
  const [doubaoShowFront, setDoubaoShowFront] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const unlockedEndingSet = useMemo(
    () => new Set<EndingId>(progress.unlockedEndings),
    [progress.unlockedEndings],
  );
  const discoveredRegimeSet = useMemo(
    () => new Set<LockedWorldRegimeId>(progress.discoveredRegimes),
    [progress.discoveredRegimes],
  );
  const cosmicBranchSet = useMemo(
    () => new Set<'alien' | 'buddha'>(progress.discoveredCosmicBranches ?? []),
    [progress.discoveredCosmicBranches],
  );
  const collectedEpilogueSet = useMemo(
    () => new Set<string>(progress.collectedEpilogueIds ?? []),
    [progress.collectedEpilogueIds],
  );
  const discoveredFormSet = useMemo(
    () => new Set<BodyFormId>(progress.discoveredBodyForms),
    [progress.discoveredBodyForms],
  );
  const discoveredLocationSet = useMemo(
    () => new Set<LivingTierId>(progress.discoveredLocations),
    [progress.discoveredLocations],
  );
  const regimeCombosMap = useMemo(
    () => parseRegimeFormCombos(progress.regimeFormCombos),
    [progress.regimeFormCombos],
  );

  // 组装 9 个平行宇宙展项（7 显性 + 隐藏双璧 A/B），已解锁项自动排在上方
  const worldMuseumItems = useMemo<WorldMuseumItem[]>(() => {
    const explicitIds: Array<Exclude<LockedWorldRegimeId, 'w_cosmic'>> = [
      'w_whale',
      'w_star',
      'w_doubao',
      'w_drama',
      'w_mars',
      'w_credit',
      'w_zoo',
    ];

    const items: WorldMuseumItem[] = explicitIds.map((id) => {
      const base = getWorldRegime(id);
      const unlocked = discoveredRegimeSet.has(id);
      const isDoubao = id === 'w_doubao';
      const revealed = isDoubao && Boolean(progress.doubaoUprisingRevealed);

      return {
        id,
        regimeId: id,
        name: revealed ? W_DOUBAO_REVEALED_META.shortBadge : base.shortBadge,
        altName: isDoubao ? base.shortBadge : undefined,
        icon: revealed ? W_DOUBAO_REVEALED_META.icon : base.icon,
        altIcon: isDoubao ? base.icon : undefined,
        speedLabel: base.speedLabel,
        accentColor: revealed ? W_DOUBAO_REVEALED_META.accentColor : base.accentColor,
        altAccentColor: isDoubao ? base.accentColor : undefined,
        lead: revealed ? W_DOUBAO_REVEALED_META.headlineLead : base.headlineLead,
        altLead: isDoubao ? base.headlineLead : undefined,
        unlockHint: base.unlockHint,
        unlocked,
        canFlipDoubao: unlocked && revealed,
        epilogueIds: WORLD_EPILOGUE_SLOT_IDS[id],
        achievedForms: regimeCombosMap.get(id) ?? [],
      };
    });

    // 兼容老存档：若老进度仅记录了 discoveredRegimes:['w_cosmic'] 而无新支线字段，默认点亮 A 面不丢旧进展
    const legacyCosmicUnlocked =
      discoveredRegimeSet.has('w_cosmic') && cosmicBranchSet.size === 0;
    const alienUnlocked = cosmicBranchSet.has('alien') || legacyCosmicUnlocked;
    const buddhaUnlocked = cosmicBranchSet.has('buddha');
    const cosmicForms = regimeCombosMap.get('w_cosmic') ?? [];

    items.push(
      {
        id: 'w_cosmic_alien',
        regimeId: 'w_cosmic',
        name: W_COSMIC_ALIEN_META.shortBadge,
        icon: W_COSMIC_ALIEN_META.icon,
        speedLabel: '隐藏 · 奇观 A',
        accentColor: W_COSMIC_ALIEN_META.accentColor,
        lead: W_COSMIC_ALIEN_META.headlineLead,
        unlockHint: W_COSMIC_ALIEN_HINT,
        isSecret: true,
        secretLabel: '？？？ · 隐藏奇观 A',
        unlocked: alienUnlocked,
        epilogueIds: WORLD_EPILOGUE_SLOT_IDS.w_cosmic_alien,
        achievedForms: cosmicForms,
      },
      {
        id: 'w_cosmic_buddha',
        regimeId: 'w_cosmic',
        name: W_COSMIC_BUDDHA_META.shortBadge,
        icon: W_COSMIC_BUDDHA_META.icon,
        speedLabel: '隐藏 · 奇观 B',
        accentColor: W_COSMIC_BUDDHA_META.accentColor,
        lead: W_COSMIC_BUDDHA_META.headlineLead,
        unlockHint: W_COSMIC_BUDDHA_HINT,
        isSecret: true,
        secretLabel: '？？？ · 隐藏奇观 B',
        unlocked: buddhaUnlocked,
        epilogueIds: WORLD_EPILOGUE_SLOT_IDS.w_cosmic_buddha,
        achievedForms: cosmicForms,
      },
    );

    return [
      ...items.filter((item) => item.unlocked),
      ...items.filter((item) => !item.unlocked),
    ];
  }, [
    cosmicBranchSet,
    discoveredRegimeSet,
    progress.doubaoUprisingRevealed,
    regimeCombosMap,
  ]);

  const unlockedWorldCount = useMemo(
    () => worldMuseumItems.filter((w) => w.unlocked).length,
    [worldMuseumItems],
  );

  const totalWorldStampSlots = worldMuseumItems.length * 4;
  const collectedWorldStampCount = useMemo(() => {
    let count = 0;
    for (const item of worldMuseumItems) {
      for (const epId of item.epilogueIds) {
        if (collectedEpilogueSet.has(epId)) count += 1;
      }
    }
    return count;
  }, [collectedEpilogueSet, worldMuseumItems]);

  const unlockedNonHumanFormCount = useMemo(
    () => NON_HUMAN_FORMS.filter((f) => discoveredFormSet.has(f.id)).length,
    [discoveredFormSet],
  );
  const unlockedSecretLocCount = useMemo(
    () => SECRET_LOCATIONS.filter((l) => discoveredLocationSet.has(l.id)).length,
    [discoveredLocationSet],
  );
  const unlockedWondersCount = unlockedNonHumanFormCount + unlockedSecretLocCount;
  const totalWondersCount = NON_HUMAN_FORMS.length + SECRET_LOCATIONS.length; // 7

  const unlockedLoseCount = useMemo(
    () =>
      ENDING_LIST.filter((e) => e.category === 'lose' && unlockedEndingSet.has(e.id)).length,
    [unlockedEndingSet],
  );

  const milestones = useMemo(
    () => [
      {
        id: 'lose_all',
        title: '花式早醒体验官',
        progressText: `${unlockedLoseCount}/4 败局`,
        done: unlockedLoseCount >= 4,
      },
      {
        id: 'forms_all',
        title: '坚决不当人',
        progressText: `${unlockedNonHumanFormCount}/5 变身`,
        done: unlockedNonHumanFormCount >= NON_HUMAN_FORMS.length,
      },
      {
        id: 'worlds_all',
        title: '多元宇宙观察员',
        progressText: `${unlockedWorldCount}/9 世道`,
        done: unlockedWorldCount >= worldMuseumItems.length,
      },
      {
        id: 'endings_all',
        title: '休眠局终身院士',
        progressText: `${unlockedEndingSet.size}/12 名画`,
        done: unlockedEndingSet.size >= ENDING_LIST.length,
      },
    ],
    [
      unlockedEndingSet.size,
      unlockedLoseCount,
      unlockedNonHumanFormCount,
      unlockedWorldCount,
      worldMuseumItems.length,
    ],
  );
  const achievedMilestoneCount = milestones.filter((m) => m.done).length;

  const totalMuseumItems = ENDING_LIST.length + worldMuseumItems.length + totalWondersCount; // 28
  const unlockedMuseumItems = unlockedEndingSet.size + unlockedWorldCount + unlockedWondersCount;
  const overallPercent = Math.round((unlockedMuseumItems / totalMuseumItems) * 100);

  // 每次打开藏品馆时同步原生顶层 <dialog> 并重置到默认首屏「名画终局」
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setActiveTab('endings');
      setSelectedEnding(null);
      setShowSpoilerTip(false);
      setStatsOpen(false);
      setConfirmReset(false);
      dialog.showModal();
      dialog.focus({ preventScroll: true });
      scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // 兼容无原生 closedby="any" 浏览器的外部点击关闭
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
    if (!confirmReset) return undefined;
    const timer = window.setTimeout(() => setConfirmReset(false), 5000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    setSelectedEnding(null);
    setShowSpoilerTip(false);
    setStatsOpen(false);
    setConfirmReset(false);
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

  const handleTabChange = (tab: GalleryTab) => {
    if (tab === activeTab) return;
    playSound('toggle');
    setActiveTab(tab);
    scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      playSound('toggle');
      setConfirmReset(true);
      return;
    }
    playSound('negative');
    onResetProgress();
    setConfirmReset(false);
    setStatsOpen(false);
  };

  const handleReprintClick = (ending: EndingMeta) => {
    if (!onReprintPoster) return;
    playSound('toggle');
    const rec = progress.endingStats?.[ending.id];
    const snap = rec?.bestSnapshot;
    const fallbackMonths = Math.max(12, rec?.bestSleepMonths || progress.bestSleepMonths || 96);
    const summaryForPoster: SimulationSummary = snap
      ? {
          ending: {
            ...ENDINGS[ending.id],
            title: snap.title || ending.title,
            diagnosis: snap.diagnosis || ending.diagnosis,
          },
          actualSleepMonths: snap.actualSleepMonths,
          actualWakeYearLabel: snap.actualWakeYearLabel || '归档纪念版',
          staticSleepMonths: snap.staticSleepMonths || snap.actualSleepMonths,
          staticWakeYearLabel: snap.staticWakeYearLabel || '',
          beatPercent: 80,
          topHighlights: [],
          finalCash: snap.finalCash,
          initialCash: snap.initialCash,
          finalSleep: snap.finalSleep,
          finalAi: snap.finalAi,
          nickname: snap.nickname || '国家休眠局馆长',
          worldRegime: snap.worldRegime,
          worldRegimeRevealed: snap.worldRegimeRevealed,
          cosmicBranch: snap.cosmicBranch,
          bodyForm: snap.bodyForm,
          ...(snap.talentId ? { talentId: snap.talentId } : {}),
          finalLocation: snap.finalLocation,
          locationHistory: [snap.finalLocation],
          worldEpilogue: snap.worldBadge
            ? {
                id: 'reprint_world',
                track: 'world',
                badge: snap.worldBadge,
                title: snap.worldBadge,
                text: '',
              }
            : undefined,
          viralQuote: ending.shareHook,
        }
      : {
          ending,
          actualSleepMonths: fallbackMonths,
          actualWakeYearLabel: progress.bestWakeYearLabel || '馆藏纪念',
          staticSleepMonths: fallbackMonths,
          staticWakeYearLabel: '',
          beatPercent: 80,
          topHighlights: [],
          finalCash: 500_000,
          initialCash: 500_000,
          finalSleep: 80,
          finalAi: ending.category === 'lose' ? 60 : 100,
          nickname: '国家休眠局馆长',
          worldRegime: progress.discoveredRegimes[0] ?? 'model_wars',
          worldRegimeRevealed: progress.doubaoUprisingRevealed,
          cosmicBranch: progress.discoveredCosmicBranches[0],
          bodyForm: rec?.bodyForms[0] ?? 'carbon',
          finalLocation: 'county',
          locationHistory: ['county'],
          viralQuote: ending.shareHook,
        };

    setSelectedEnding(null);
    handleCloseClick();
    onReprintPoster(summaryForPoster);
  };

  const tabs: Array<{
    id: GalleryTab;
    label: string;
    counter: string;
    icon: typeof ImageIcon;
  }> = [
    {
      id: 'endings',
      label: '名画终局',
      counter: `${unlockedEndingSet.size}/${ENDING_LIST.length}`,
      icon: ImageIcon,
    },
    {
      id: 'worlds',
      label: '平行世道',
      counter: `${unlockedWorldCount}/${worldMuseumItems.length}`,
      icon: Globe,
    },
    {
      id: 'wonders',
      label: '奇遇秘境',
      counter: `${unlockedWondersCount}/${totalWondersCount}`,
      icon: Sparkles,
    },
  ];

  const selectedRecord = selectedEnding ? progress.endingStats?.[selectedEnding.id] : undefined;
  const selectedUnlocked = selectedEnding ? unlockedEndingSet.has(selectedEnding.id) : false;
  const dismissSubOverlay = () => {
    setSelectedEnding(null);
    setShowSpoilerTip(false);
    setStatsOpen(false);
    setConfirmReset(false);
  };

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      onCancel={(e) => {
        if (selectedEnding || statsOpen) {
          e.preventDefault();
          dismissSubOverlay();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && (selectedEnding || statsOpen)) {
          e.preventDefault();
          e.stopPropagation();
          dismissSubOverlay();
        }
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="sleep-dialog sleep-dialog-gallery riso-paper outline-none"
    >
      {/* 极简 1 行全屏藏品馆顶栏 */}
      <header className="pt-safe flex shrink-0 items-center justify-between gap-2 border-b border-[#1C2C3B]/14 bg-[#EAF0E8] px-3 pt-[max(10px,env(safe-area-inset-top))] pb-2">
        <button
          type="button"
          onClick={handleCloseClick}
          className="pressable inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border-[1.5px] border-[#1C2C3B]/24 bg-[#FAFBF8] px-2.5 text-xs font-bold text-[#1C2C3B] hover:border-[#1C2C3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>返回</span>
        </button>

        <h1
          id={titleId}
          className="riso-serif truncate text-[15.5px] font-bold tracking-wide text-[#142334]"
        >
          国家休眠局 · 藏品馆
        </h1>

        <button
          type="button"
          onClick={() => {
            playSound('toggle');
            setStatsOpen(true);
          }}
          aria-label={`馆长履历与存档管理，当前总收集度 ${overallPercent}%`}
          className="pressable inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border-[1.5px] border-[#1C2C3B]/24 bg-[#FAFBF8] px-2.5 text-xs font-bold text-[#1C2C3B] hover:border-[#168067] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
        >
          <span className="tnum font-mono font-extrabold text-[#168067]">
            {overallPercent}%
          </span>
          <Info className="h-3.5 w-3.5 text-[#1C2C3B]/55" aria-hidden="true" />
        </button>
      </header>

      {/* 三展厅切换条（默认名画终局） */}
      <nav
        role="tablist"
        aria-label="藏品馆展厅"
        className="grid shrink-0 grid-cols-3 gap-1.5 border-b border-[#1C2C3B]/14 bg-[#EAF0E8] px-3 py-2"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => handleTabChange(tab.id)}
              className={[
                'pressable flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1.5 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]',
                selected
                  ? 'border-[#142334] bg-[#142334] text-[#FAFBF8] shadow-[1.5px_1.5px_0_rgba(20,35,52,0.18)]'
                  : 'border-[#1C2C3B]/20 bg-[#FAFBF8] text-[#1C2C3B]/80 hover:border-[#1C2C3B]/45 hover:text-[#1C2C3B]',
              ].join(' ')}
            >
              <span className="inline-flex items-center gap-1 text-[11.5px] leading-none font-bold">
                <Icon
                  className={`h-3 w-3 shrink-0 ${selected ? 'text-[#F3C669]' : 'text-[#168067]'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{tab.label}</span>
              </span>
              <span
                className={`tnum mt-1 font-mono text-[10px] leading-none font-bold ${
                  selected ? 'text-[#7CE0C3]' : 'text-[#1C2C3B]/55'
                }`}
              >
                {tab.counter}
              </span>
            </button>
          );
        })}
      </nav>

      {/* 主展厅滚动区（超大可视画布） */}
      <div
        ref={scrollBodyRef}
        role="tabpanel"
        className="riso-scroller riso-scroll-shadows pb-safe min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#E6EDE4] px-3 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]"
      >
        {/* ================================================================
         * 展厅 1 · 12 名画终局（2 列严格等高视觉墙，无大白洞）
         * ================================================================ */}
        {activeTab === 'endings' ? (
          <div className="space-y-4">
            {ENDING_GROUPS.map((group) => {
              const items = ENDING_LIST.filter((e) => e.category === group.category);
              const got = items.filter((e) => unlockedEndingSet.has(e.id)).length;
              return (
                <section key={group.category} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <h2 className="riso-serif text-[14px] font-bold text-[#142334]">
                      {group.title}
                    </h2>
                    <span
                      className="tnum font-mono text-[11px] font-extrabold"
                      style={{ color: group.accentColor }}
                    >
                      {got} / {items.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {items.map((ending) => {
                      const unlocked = unlockedEndingSet.has(ending.id);
                      const catStyle = getCategoryStyle(ending.category);
                      const serialNo = `NO.${String(
                        ENDING_LIST.findIndex((i) => i.id === ending.id) + 1,
                      ).padStart(2, '0')}`;
                      const rec = progress.endingStats?.[ending.id];

                      if (unlocked) {
                        return (
                          <button
                            key={ending.id}
                            type="button"
                            onClick={() => {
                              playSound('toggle');
                              setSelectedEnding(ending);
                              setShowSpoilerTip(false);
                            }}
                            className={`pressable group flex flex-col overflow-hidden rounded-xl border-[1.5px] text-left shadow-[2px_2px_0_rgba(20,35,52,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067] ${catStyle.frame}`}
                          >
                            <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#1C2C3B]/12 bg-[#F6F5F0]">
                              <RisoEndingArt
                                endingId={ending.id}
                                className="block h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                              />
                              <span className="tnum absolute top-1.5 left-1.5 rounded bg-[#142334]/82 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#FAFBF8]">
                                {serialNo}
                              </span>
                              <span
                                className={`riso-serif absolute right-1.5 bottom-1.5 -rotate-3 rounded border-[1.5px] border-double bg-[#FAFBF8]/95 px-1.5 py-0.5 text-[9.5px] font-bold shadow-xs ${catStyle.stamp}`}
                              >
                                {ending.badge}
                              </span>
                            </div>

                            <div className="flex min-h-[42px] w-full items-center justify-between gap-1.5 px-2.5 py-2">
                              <span className="riso-serif min-w-0 truncate text-[12.5px] font-bold text-[#142334]">
                                {getShortCardTitle(ending.title)}
                              </span>
                              {rec && rec.count > 0 ? (
                                <span className="tnum shrink-0 font-mono text-[10px] font-bold text-[#1C2C3B]/52">
                                  ×{rec.count}
                                </span>
                              ) : null}
                            </div>
                          </button>
                        );
                      }

                      return (
                        <button
                          key={ending.id}
                          type="button"
                          onClick={() => {
                            playSound('toggle');
                            setSelectedEnding(ending);
                            setShowSpoilerTip(false);
                          }}
                          className="pressable flex flex-col overflow-hidden rounded-xl border-[1.5px] border-dashed border-[#1C2C3B]/32 bg-[#DCE5DA] text-left transition-colors hover:border-[#1C2C3B]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#168067]"
                        >
                          <div
                            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 border-b border-dashed border-[#1C2C3B]/18"
                            style={{
                              backgroundColor: '#D8E3D6',
                              backgroundImage:
                                'radial-gradient(rgba(28,44,59,0.11) 1px, transparent 0)',
                              backgroundSize: '10px 10px',
                            }}
                          >
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-[1.6px] border-dashed border-[#1C2C3B]/40 bg-[#FAFBF8]/80 text-[#1C2C3B]/60">
                              <Lock className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="tnum font-mono text-[10px] font-bold text-[#1C2C3B]/58">
                              {serialNo} · 未启封
                            </span>
                          </div>

                          <div className="flex min-h-[42px] w-full items-center justify-between gap-1.5 px-2.5 py-2">
                            <span className="truncate text-[11px] font-bold text-[#1C2C3B]/62">
                              点开听传闻
                            </span>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-bold ${catStyle.pill}`}
                            >
                              {catStyle.label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : null}

        {/* ================================================================
         * 展厅 2 · 9 平行世道窗景馆（双璧独立 + 豆包翻面 + 36 枚终章邮票槽）
         * ================================================================ */}
        {activeTab === 'worlds' ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1C2C3B]/16 bg-[#FAFBF8] px-3 py-2 text-xs">
              <span className="font-bold text-[#1C2C3B]">
                已观测{' '}
                <span className="tnum font-mono text-[#168067]">
                  {unlockedWorldCount}/{worldMuseumItems.length}
                </span>{' '}
                个宇宙
              </span>
              <span className="tnum font-mono text-[11px] font-bold text-[#1C2C3B]/68">
                终章邮票 {collectedWorldStampCount}/{totalWorldStampSlots}
              </span>
            </div>

            {worldMuseumItems.map((world) => {
              if (!world.unlocked) {
                return (
                  <article
                    key={world.id}
                    className={[
                      'rounded-xl border-[1.5px] border-dashed p-3',
                      world.isSecret
                        ? 'border-[#1C2C3B]/42 bg-[#1C2C3B]/[0.06]'
                        : 'border-[#1C2C3B]/28 bg-[#DCE5DA]/85',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={[
                            'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-black',
                            world.isSecret
                              ? 'border-[#142334]/45 bg-[#142334] text-[#F3C669]'
                              : 'border-[#1C2C3B]/20 bg-[#FAFBF8]/75 text-[#1C2C3B]/50',
                          ].join(' ')}
                          aria-hidden="true"
                        >
                          {world.isSecret ? '？' : world.icon}
                        </span>
                        <div className="min-w-0">
                          <h2 className="riso-serif truncate text-[13.5px] font-bold text-[#142334]/78">
                            {world.isSecret
                              ? world.secretLabel
                              : `${world.name} · 未观测`}
                          </h2>
                          <span className="tnum font-mono text-[10px] font-semibold text-[#1C2C3B]/52">
                            {world.speedLabel}
                          </span>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#1C2C3B]/10 px-2 py-0.5 text-[10px] font-bold text-[#1C2C3B]/62">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        未观测
                      </span>
                    </div>

                    <p className="mt-2 text-[11.5px] leading-relaxed text-[#1C2C3B]/74">
                      {world.unlockHint}
                    </p>
                  </article>
                );
              }

              const showingFront = Boolean(world.canFlipDoubao && doubaoShowFront);
              const displayIcon = showingFront && world.altIcon ? world.altIcon : world.icon;
              const displayName = showingFront && world.altName ? world.altName : world.name;
              const displayLead = showingFront && world.altLead ? world.altLead : world.lead;

              return (
                <article
                  key={world.id}
                  className="rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#FAFBF8] p-3 shadow-[2px_2px_0_rgba(20,35,52,0.12)]"
                >
                  <div className="flex items-start gap-2.5">
                    <WorldWindowThumb worldId={world.id} doubaoShowFront={showingFront} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <h2 className="riso-serif flex items-center gap-1 truncate text-[14px] leading-snug font-bold text-[#142334]">
                            <span aria-hidden="true">{displayIcon}</span>
                            <span className="truncate">{displayName}</span>
                          </h2>
                          <span className="tnum font-mono text-[10px] font-semibold text-[#1C2C3B]/55">
                            {world.speedLabel}
                          </span>
                        </div>

                        {world.canFlipDoubao ? (
                          <button
                            type="button"
                            onClick={() => {
                              playSound('toggle');
                              setDoubaoShowFront((prev) => !prev);
                            }}
                            className="pressable inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-lg border border-[#C93A32]/45 bg-[#FCEEEA] px-2 py-0.5 text-[10px] font-extrabold text-[#A62922] hover:bg-[#F9DDD5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C93A32]"
                          >
                            <RefreshCw className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            <span>{showingFront ? '看真身' : '看表象'}</span>
                          </button>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#E3F1EC] px-1.5 py-0.5 text-[10px] font-bold text-[#0F5C4A]">
                            <Check className="h-2.5 w-2.5" aria-hidden="true" />
                            已观测
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#1C2C3B]/82">
                        {displayLead}
                      </p>
                    </div>
                  </div>

                  {/* 4 枚分支终章邮票槽 + 曾穿越形态图标 */}
                  <div className="mt-2.5 space-y-1.5 border-t border-dashed border-[#1C2C3B]/16 pt-2">
                    <div className="flex flex-wrap gap-1.5">
                      {world.epilogueIds.map((epId) => {
                        const collected = collectedEpilogueSet.has(epId);
                        const stamp = WORLD_EPILOGUES[epId];
                        return collected && stamp ? (
                          <span
                            key={epId}
                            className="inline-flex items-center gap-1 rounded-md border border-[#168067]/35 bg-[#E3F1EC] px-1.5 py-0.5 text-[10.5px] font-bold text-[#0F5C4A]"
                          >
                            <Check className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            <span>{stamp.badge}</span>
                          </span>
                        ) : (
                          <span
                            key={epId}
                            className="inline-flex items-center rounded-md border border-dashed border-[#1C2C3B]/24 bg-[#EEF3EC]/60 px-1.5 py-0.5 text-[10px] font-medium text-[#1C2C3B]/45"
                          >
                            ？ 未盖章
                          </span>
                        );
                      })}
                    </div>

                    {world.achievedForms.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1 text-[10.5px] text-[#1C2C3B]/62">
                        <span>穿越形态：</span>
                        {world.achievedForms.map((formId) => {
                          const form = BODY_FORM_MAP[formId];
                          return (
                            <span
                              key={formId}
                              className="inline-flex items-center gap-0.5 rounded bg-[#EAF0E8] px-1.5 py-0.5 font-semibold text-[#1C2C3B]"
                            >
                              <span aria-hidden="true">{form.icon}</span>
                              <span>{form.shortName}</span>
                            </span>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}

        {/* ================================================================
         * 展厅 3 · 7 奇遇秘境（馆长里程碑 + 5 非人变身 + 2 隐藏秘境）
         * ================================================================ */}
        {activeTab === 'wonders' ? (
          <div className="space-y-4">
            {/* 馆长系列里程碑 */}
            <section
              aria-label="馆长系列里程碑"
              className="rounded-xl border border-[#C98618]/40 bg-[#FEF9EC] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="riso-serif inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#8A5406]">
                  <Award className="h-4 w-4 text-[#C98618]" aria-hidden="true" />
                  <span>馆长系列里程碑</span>
                </h2>
                <span className="tnum font-mono text-[11px] font-extrabold text-[#8A5406]">
                  {achievedMilestoneCount}/{milestones.length}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {milestones.map((m) => (
                  <div
                    key={m.id}
                    className={[
                      'rounded-lg border px-2.5 py-1.5',
                      m.done
                        ? 'border-[#C98618]/65 bg-[#FAFBF8] text-[#142334]'
                        : 'border-[#C98618]/22 bg-[#FAFBF8]/65 text-[#1C2C3B]/68',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-extrabold">{m.title}</span>
                      {m.done ? (
                        <Check className="h-3 w-3 shrink-0 text-[#168067]" aria-hidden="true" />
                      ) : null}
                    </div>
                    <p className="tnum mt-0.5 font-mono text-[10px] font-semibold text-[#8A5406]/85">
                      {m.done ? '已授勋' : m.progressText}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* 5 大非人变身奇遇 */}
            <section aria-label="5 大非人变身奇遇" className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="riso-serif text-[14px] font-bold text-[#142334]">
                  非人变身奇遇
                </h2>
                <span className="tnum font-mono text-[11px] font-extrabold text-[#168067]">
                  {unlockedNonHumanFormCount} / {NON_HUMAN_FORMS.length}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {NON_HUMAN_FORMS.map((form) => {
                  const unlocked = discoveredFormSet.has(form.id);
                  const bestMonths = progress.formBestSleepMonths?.[form.id] ?? 0;

                  if (unlocked) {
                    return (
                      <article
                        key={form.id}
                        className="flex flex-col rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#FAFBF8] p-2.5 shadow-[2px_2px_0_rgba(20,35,52,0.1)]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xl leading-none" aria-hidden="true">
                            {form.icon}
                          </span>
                          <span className="tnum shrink-0 rounded-md bg-[#E3F1EC] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#0F5C4A]">
                            {bestMonths > 0 ? `最长 ${formatDurationShort(bestMonths)}` : '已变身'}
                          </span>
                        </div>
                        <h3 className="riso-serif mt-2 truncate text-[13px] font-bold text-[#142334]">
                          {form.name}
                        </h3>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#1C2C3B]/78">
                          {form.passiveDesc}
                        </p>
                      </article>
                    );
                  }

                  return (
                    <article
                      key={form.id}
                      className="flex flex-col rounded-xl border-[1.5px] border-dashed border-[#1C2C3B]/30 bg-[#DCE5DA]/85 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-lg leading-none opacity-45 grayscale" aria-hidden="true">
                          {form.icon}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-[9.5px] font-bold text-[#1C2C3B]/55">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          未触发
                        </span>
                      </div>
                      <h3 className="riso-serif mt-2 truncate text-[12.5px] font-bold text-[#142334]/70">
                        {form.name}
                      </h3>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-[#1C2C3B]/68">
                        {BODY_FORM_UNLOCK_HINTS[form.id as Exclude<BodyFormId, 'carbon'>]}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* 2 大隐藏秘境 */}
            <section aria-label="2 大隐藏秘境" className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="riso-serif text-[14px] font-bold text-[#142334]">
                  局内隐藏秘境
                </h2>
                <span className="tnum font-mono text-[11px] font-extrabold text-[#168067]">
                  {unlockedSecretLocCount} / {SECRET_LOCATIONS.length}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {SECRET_LOCATIONS.map((loc) => {
                  const unlocked = discoveredLocationSet.has(loc.id);
                  if (unlocked) {
                    return (
                      <article
                        key={loc.id}
                        className="flex flex-col rounded-xl border-[1.5px] border-[#168067] bg-[#FAFBF8] p-2.5 shadow-[2px_2px_0_rgba(20,35,52,0.1)]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xl leading-none" aria-hidden="true">
                            {loc.icon}
                          </span>
                          <span className="shrink-0 rounded-md bg-[#E3F1EC] px-1.5 py-0.5 text-[9.5px] font-bold text-[#0F5C4A]">
                            已抵达
                          </span>
                        </div>
                        <h3 className="riso-serif mt-2 truncate text-[13px] font-bold text-[#142334]">
                          {loc.shortName}
                        </h3>
                        <p className="mt-0.5 text-[10.5px] font-bold text-[#168067]">
                          {loc.passiveTitle}
                        </p>
                        <p className="mt-1 text-[10.5px] leading-relaxed text-[#1C2C3B]/76">
                          {loc.passiveDesc}
                        </p>
                      </article>
                    );
                  }

                  return (
                    <article
                      key={loc.id}
                      className="flex flex-col rounded-xl border-[1.5px] border-dashed border-[#1C2C3B]/30 bg-[#DCE5DA]/85 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-lg leading-none opacity-45 grayscale" aria-hidden="true">
                          {loc.icon}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-[9.5px] font-bold text-[#1C2C3B]/55">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          秘境
                        </span>
                      </div>
                      <h3 className="riso-serif mt-2 truncate text-[12.5px] font-bold text-[#142334]/70">
                        {loc.shortName}
                      </h3>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-[#1C2C3B]/68">
                        {loc.unlockHint}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        ) : null}
      </div>

      {/* 名画藏品鉴赏浮层（已解锁：大图 + 战绩 + 重印海报；未解锁：都市传说 + 折叠防卡关提示） */}
      {selectedEnding ? (
        <div
          role="region"
          aria-label={selectedUnlocked ? `${selectedEnding.title} 名画赏析` : '未启封档案线索'}
          onClick={() => setSelectedEnding(null)}
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#142334]/68 p-3.5 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86dvh] w-full max-w-[366px] overflow-y-auto rounded-2xl border-2 border-[#142334] bg-[#FAFBF8] shadow-[0_18px_44px_rgba(20,35,52,0.45)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#1C2C3B]/14 bg-[#EAF0E8] px-3.5 py-2.5">
              <p className="riso-serif min-w-0 truncate text-[14.5px] font-bold text-[#142334]">
                {selectedUnlocked
                  ? selectedEnding.title
                  : `NO.${String(ENDING_LIST.findIndex((i) => i.id === selectedEnding.id) + 1).padStart(2, '0')} · 未启封档案`}
              </p>
              <button
                type="button"
                onClick={() => setSelectedEnding(null)}
                aria-label="关闭详情"
                className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-[#1C2C3B]/25 bg-[#FAFBF8] text-[#1C2C3B] hover:bg-[#DDE6DC]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {selectedUnlocked ? (
              <>
                <div className="relative border-b border-[#1C2C3B]/14 bg-[#F6F5F0]">
                  <RisoEndingArt
                    endingId={selectedEnding.id}
                    eager
                    className="block aspect-[4/3] w-full object-cover"
                  />
                  <span
                    className={`riso-serif absolute right-2.5 bottom-2.5 -rotate-6 rounded border-2 border-double bg-[#FAFBF8]/95 px-2 py-0.5 text-[11px] font-bold shadow-xs ${getCategoryStyle(selectedEnding.category).stamp}`}
                  >
                    {selectedEnding.badge}
                  </span>
                </div>

                <div className="space-y-3 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                    <span className="tnum font-mono font-bold text-[#168067]">
                      {selectedRecord
                        ? `达成 ${selectedRecord.count} 次 · 最长 ${formatDurationShort(selectedRecord.bestSleepMonths)}`
                        : '已入库珍藏'}
                    </span>
                    {selectedRecord && selectedRecord.bodyForms.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[#1C2C3B]/72">
                        <span>曾用形态：</span>
                        {selectedRecord.bodyForms.map((fid) => (
                          <span key={fid} title={BODY_FORM_MAP[fid].name}>
                            {BODY_FORM_MAP[fid].icon}
                          </span>
                        ))}
                      </span>
                    ) : null}
                  </div>

                  <p className="text-[12.5px] leading-relaxed text-[#1C2C3B]/88">
                    {selectedEnding.diagnosis}
                  </p>

                  {onReprintPoster ? (
                    <button
                      type="button"
                      onClick={() => handleReprintClick(selectedEnding)}
                      className="pressable inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#1C2C3B] bg-[#168067] px-3 text-[13px] font-bold text-[#FAFBF8] shadow-[2px_2px_0_rgba(28,44,59,0.16)] hover:bg-[#13725B]"
                    >
                      <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>重印这张纪念海报</span>
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="space-y-3 p-4">
                <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-[#1C2C3B]/28 bg-[#E4ECE2] py-6 text-center">
                  <Lock className="h-7 w-7 text-[#1C2C3B]/52" aria-hidden="true" />
                  <p className="riso-serif text-[13.5px] font-bold text-[#1C2C3B]/75">
                    尚未点亮这幅传世名画
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-extrabold text-[#8A5406]">街坊都市传说</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#1C2C3B]/88">
                    {ENDING_LOCKED_HINTS[selectedEnding.id]}
                  </p>
                </div>

                <div className="border-t border-dashed border-[#1C2C3B]/18 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('toggle');
                      setShowSpoilerTip((prev) => !prev);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 text-xs font-bold text-[#168067] hover:underline"
                  >
                    <span>
                      {showSpoilerTip ? '收起防卡关提示' : '偷看一点防卡关提示（轻剧透）'}
                    </span>
                    {showSpoilerTip ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>

                  {showSpoilerTip ? (
                    <p className="mt-1.5 rounded-xl border border-[#168067]/25 bg-[#EAF0E8] px-3 py-2 text-[12px] leading-relaxed text-[#1C2C3B]/88">
                      {ENDING_UNLOCK_TIPS[selectedEnding.id]}
                    </p>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* 馆长履历与本地存档管理浮层（由右上角 XX% ⓘ 唤起） */}
      {statsOpen ? (
        <div
          role="region"
          aria-label="馆长履历与存档管理"
          onClick={() => {
            setStatsOpen(false);
            setConfirmReset(false);
          }}
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#142334]/64 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[336px] rounded-2xl border-2 border-[#142334] bg-[#EAF0E8] p-4 shadow-[0_18px_44px_rgba(20,35,52,0.42)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="riso-serif text-[15px] font-bold text-[#142334]">
                休眠局馆长履历
              </h2>
              <button
                type="button"
                onClick={() => {
                  setStatsOpen(false);
                  setConfirmReset(false);
                }}
                aria-label="关闭馆长履历"
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[#1C2C3B]/22 bg-[#FAFBF8] text-[#1C2C3B]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-[#1C2C3B]/16 bg-[#FAFBF8] px-2 py-2.5">
                <p className="text-[10.5px] text-[#1C2C3B]/60">累计试睡</p>
                <p className="tnum mt-0.5 font-mono text-[14px] font-extrabold text-[#142334]">
                  {progress.totalRuns} 局
                </p>
              </div>
              <div className="rounded-xl border border-[#1C2C3B]/16 bg-[#FAFBF8] px-2 py-2.5">
                <p className="text-[10.5px] text-[#1C2C3B]/60">最长睡龄</p>
                <p className="tnum mt-0.5 font-mono text-[14px] font-extrabold text-[#168067]">
                  {formatDurationShort(progress.bestSleepMonths)}
                </p>
              </div>
              <div className="rounded-xl border border-[#1C2C3B]/16 bg-[#FAFBF8] px-2 py-2.5">
                <p className="text-[10.5px] text-[#1C2C3B]/60">总收集</p>
                <p className="tnum mt-0.5 font-mono text-[14px] font-extrabold text-[#6E47B8]">
                  {unlockedMuseumItems}/{totalMuseumItems}
                </p>
              </div>
            </div>

            <p className="mt-2.5 text-center text-[11.5px] text-[#1C2C3B]/68">
              最远睡至：{progress.bestWakeYearLabel || '暂无记录'}
            </p>

            <div className="mt-4 border-t border-dashed border-[#1C2C3B]/20 pt-3">
              {progress.totalRuns > 0 || unlockedMuseumItems > 0 ? (
                <button
                  type="button"
                  onClick={handleResetClick}
                  className={[
                    'pressable inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors',
                    confirmReset
                      ? 'border-[#B4372E] bg-[#B4372E] text-[#FAFBF8]'
                      : 'border-[#B4372E]/40 bg-[#FCEEEA] text-[#A62922] hover:bg-[#F9DDD5]',
                  ].join(' ')}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{confirmReset ? '再点一次确认清空所有藏品记录' : '清空本地藏品记录'}</span>
                </button>
              ) : (
                <p className="text-center text-xs text-[#1C2C3B]/58">
                  完成任意一局即可点亮藏品馆
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
