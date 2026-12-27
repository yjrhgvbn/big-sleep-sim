/**
 * 《大睡理论模拟器》方案 F · 布局 1「经典窗边懒人窝」全浅纸护眼等距观察舱舞台（DoodleStage）
 *
 * V3.0 美术架构定版（全浅纸零纯黑 × 45° 等距立体 × 画风 1 软糯绘本团子 + 画风 2 复古机械电饭煲）：
 * 1. 画布比例锁定 `viewBox="0 0 430 320"`（1.34:1 黄金 4:3），严丝合缝匹配方案 F 左侧 67% 观察玻璃，
 *    在 390×660 短屏（2:1）与全面屏/桌面（16:9）下均保持零核心裁切与高清晰度；
 * 2. 彻底告别黑底与刺眼关灯红警：13 大平行世界均以柔和孔版水彩天光与斜射窗光表达，
 *    失眠/重创预警以温暖赤陶纸晕（`#F2E4DF`）与柔和警报标示呈现，全程护眼；
 * 3. 全量要素按真 3/4 等距透视重绘并附柔和接触阴影：
 *    - 6 栖息地专属左墙手办装饰、地毯、棉被与窗外远景地平线；
 *    - 13 平行世界专属窗景奇观与动态天色（含隐藏宇宙低熵柔彩紫霞）；
 *    - 6 存在形态 × 3 姿态（原装真人采用画风 1 软糯麻薯团子 + 5 职业发饰微特征；电饭煲采用画风 2 90 年代复古不锈钢机械拨杆款）；
 *    - 4 理财真 3/4 等距桌面静物、动态液位存款输液袋、3 装扮虎斑橘猫、3/4 快递机器狗 / 成对人字拖泡面山。
 */

import { useId, type JSX } from 'react';
import type {
  BodyFormId,
  InvestStyleId,
  LivingTierId,
  WorldRegimeId,
} from '../types/game';
import { getBodyForm } from '../data/bodyForms';
import {
  getEffectiveWorldRegime,
  isDoubaoUprisingRevealed,
  resolveCosmicBranch,
  type EffectiveRegimeContext,
} from '../data/worldRegimes';
import { formatMonthLabel, getSeasonFromMonth } from '../engine/presets';
import { resolveDoodleCharacter, type DoodleCharacterId } from '../stage/doodleCharacters';
import type { StageInput, StageMood, StageSeason } from '../stage/types';

export interface DoodleStageProps {
  input: StageInput & { nickname?: string };
  /** 可选覆盖：存在形态（优先于 input.bodyForm） */
  bodyForm?: BodyFormId;
  /** 可选覆盖：当前宏观世界霸权（优先于 input.worldRegime） */
  worldRegime?: WorldRegimeId;
  /** 可选覆盖：社会曝光度（0–100，保留对外兼容字段） */
  visibility?: number;
  /** 可选覆盖：隐藏异常暗盒轴（0–100） */
  anomaly?: number;
  /** 可选覆盖：真实日历月份（1–12，用于自动推导真实四季） */
  month?: number;
  /** 紧凑模式标记（保留对外兼容字段） */
  compact?: boolean;
  /** 可选覆盖：动态世道上下文（用于待决变脸/分流卡落地瞬间与舞台同步切换） */
  regimeCtx?: EffectiveRegimeContext;
  /** 事件结算瞬态舞台光效反馈（正向/重创/霸权确立） */
  eventPulse?: 'positive' | 'trauma' | 'regime' | null;
  className?: string;
}

type SleeperPose = 'deep' | 'choice' | 'anxious';

/** 6 大栖息地护眼浅纸专属色表 */
interface TierPalette {
  short: string;
  wall: string;
  wallR: string;
  floor: string;
  rug: string;
  quilt: string;
  quiltShadow: string;
  quiltAccent: string;
}

const TIER_PALETTES: Record<LivingTierId, TierPalette> = {
  hometown: {
    short: '老家',
    wall: '#F2E9D8',
    wallR: '#EAE0CD',
    floor: '#E1D2B7',
    rug: '#DBA483',
    quilt: '#F2D5C7',
    quiltShadow: '#D9B2A0',
    quiltAccent: '#C93A32',
  },
  county: {
    short: '县城',
    wall: '#EEF3EA',
    wallR: '#E4ECE0',
    floor: '#DAE3D3',
    rug: '#C6D7BF',
    quilt: '#D4E6DD',
    quiltShadow: '#B2CFC2',
    quiltAccent: '#168067',
  },
  tier1: {
    short: '一线',
    wall: '#EAEFEF',
    wallR: '#E0E7E8',
    floor: '#D3DDDF',
    rug: '#C2CED4',
    quilt: '#D8DFE6',
    quiltShadow: '#BAC5D0',
    quiltAccent: '#5A7388',
  },
  cyber_hub: {
    short: '公寓',
    wall: '#E5EEF1',
    wallR: '#DCE7EC',
    floor: '#CBDCE2',
    rug: '#B8D4D8',
    quilt: '#CFE3E8',
    quiltShadow: '#ADC9D2',
    quiltAccent: '#1E8A85',
  },
  hermit_valley: {
    short: '深山',
    wall: '#EFEFE1',
    wallR: '#E6E7D6',
    floor: '#D7DFC6',
    rug: '#C4CFAF',
    quilt: '#DAE2C8',
    quiltShadow: '#BCC9A6',
    quiltAccent: '#488255',
  },
  orbital_sanctuary: {
    short: '太空',
    wall: '#E4ECF2',
    wallR: '#DAE5EE',
    floor: '#C9D8E4',
    rug: '#B8D6E8',
    quilt: '#D4E6F0',
    quiltShadow: '#AFCBE0',
    quiltAccent: '#2B8FB5',
  },
};

/** 13 大世道全浅纸柔彩天光映射表（彻底无黑！） */
interface RegimeDaylightMood {
  sky: string;
  wallWash: string | null;
  beam: string;
  moodLabel: string;
}

const REGIME_DAYLIGHT_MOODS: Record<WorldRegimeId, RegimeDaylightMood> = {
  model_wars: { sky: '#CEE8E2', wallWash: null, beam: '#168067', moodLabel: '晴朗午后' },
  w_whale: { sky: '#C5E3F6', wallWash: null, beam: '#2B93D8', moodLabel: '晴空微风' },
  w_star: { sky: '#F6E7BE', wallWash: '#F5EEDB', beam: '#DF9B1A', moodLabel: '浮夸金雾' },
  w_doubao: { sky: '#F8D7E6', wallWash: '#F5E8ED', beam: '#E468A3', moodLabel: '粉暖晚霞' },
  w_drama: { sky: '#D9ECE2', wallWash: '#EBF3EE', beam: '#E1536F', moodLabel: '绿幕假景' },
  w_mars: { sky: '#F8DFCA', wallWash: '#F6ECE4', beam: '#E07530', moodLabel: '赤霞赌城' },
  w_credit: { sky: '#D3E7F2', wallWash: '#E5EFF5', beam: '#388FC4', moodLabel: '早睡晴窗' },
  w_zoo: { sky: '#D6ECD9', wallWash: '#E8F2E9', beam: '#3F9E5D', moodLabel: '竹林暖阳' },
  w_cosmic: { sky: '#D5CCF0', wallWash: '#EBE7F4', beam: '#8B6CE0', moodLabel: '紫霞星云' },
};

const SEASON_CN: Record<StageSeason, string> = {
  1: '春困',
  2: '夏瘫',
  3: '秋乏',
  4: '冬封',
};

const INK = '#2A3844';
const SW_OUT = 2.0;
const SW_IN = 1.15;

function resolvePose(mood: StageMood, _sleepScore: number): SleeperPose {
  if (mood === 'anxious' || mood === 'lose') return 'anxious';
  if (mood === 'choice') return 'choice';
  return 'deep';
}

// ============================================================================
// 1. 13 平行世界窗景奇观（全浅纸柔彩渲染，零黑底）
// ============================================================================

function IsoWindowSky({
  regime,
  tier,
  anomaly,
  clipId,
  doubaoRevealed = false,
  cosmicBranch,
}: {
  regime: WorldRegimeId;
  tier: LivingTierId;
  anomaly: number;
  clipId: string;
  doubaoRevealed?: boolean;
  cosmicBranch?: 'alien' | 'buddha';
}): JSX.Element {
  const mood =
    regime === 'w_doubao' && doubaoRevealed
      ? { sky: '#F4CECE', wallWash: '#F5E5E5', beam: '#D63B3B', moodLabel: '赤警天光' }
      : regime === 'w_cosmic' && cosmicBranch === 'buddha'
        ? { sky: '#D2E5E2', wallWash: '#E6F0EE', beam: '#0F766E', moodLabel: '蛇怪青警' }
        : regime === 'w_cosmic' && cosmicBranch === 'alien'
          ? { sky: '#D8D0F2', wallWash: '#ECE8F5', beam: '#8B6CE0', moodLabel: '猫神星光' }
          : (REGIME_DAYLIGHT_MOODS[regime] ?? REGIME_DAYLIGHT_MOODS.model_wars);
  const x = 232;
  const y = 42;
  const w = 150;
  const h = 144;
  const cx = x + w * 0.5;

  const renderHorizon = () => {
    if (tier === 'orbital_sanctuary') {
      return (
        <>
          <ellipse
            cx={cx}
            cy={y + h * 1.18}
            rx={w * 0.74}
            ry={h * 0.55}
            fill="#8BC9E4"
            stroke="#3F6E88"
            strokeWidth="1.4"
          />
          <path
            d={`M${x + w * 0.18} ${y + h * 0.88} Q${cx} ${y + h * 0.72} ${x + w * 0.85} ${y + h * 0.92}`}
            fill="none"
            stroke="#168067"
            strokeWidth="1.8"
            opacity="0.55"
          />
        </>
      );
    }
    if (tier === 'hermit_valley') {
      return (
        <path
          d={`M${x} ${y + h} L${x + w * 0.22} ${y + h * 0.62} L${x + w * 0.44} ${y + h * 0.82} L${x + w * 0.7} ${y + h * 0.54} L${x + w} ${y + h * 0.72} L${x + w} ${y + h} Z`}
          fill="#A1C7AC"
        />
      );
    }
    if (tier === 'tier1' || tier === 'cyber_hub') {
      return (
        <>
          <rect x={x + w * 0.08} y={y + h * 0.54} width={w * 0.19} height={h * 0.5} fill="#B3C6CF" />
          <rect x={x + w * 0.66} y={y + h * 0.46} width={w * 0.21} height={h * 0.58} fill="#A7BCC7" />
          <g fill="#FAFBF8" opacity="0.72">
            <rect x={x + w * 0.12} y={y + h * 0.62} width="5" height="4" />
            <rect x={x + w * 0.7} y={y + h * 0.56} width="5" height="4" />
            <rect x={x + w * 0.78} y={y + h * 0.56} width="5" height="4" />
          </g>
        </>
      );
    }
    return (
      <path
        d={`M${x} ${y + h} L${x + w * 0.3} ${y + h * 0.7} L${x + w * 0.56} ${y + h * 0.82} L${x + w * 0.82} ${y + h * 0.68} L${x + w} ${y + h * 0.78} L${x + w} ${y + h} Z`}
        fill="#BACCC0"
      />
    );
  };

  const renderMotif = () => {
    switch (regime) {
      case 'w_whale':
        return (
          <g transform={`translate(${cx}, ${y + h * 0.44}) scale(0.76)`}>
            <g className="riso-float-gentle">
              <path
                d="M-74 6 C-60 -26, 12 -30, 52 -6 C66 2, 72 -8, 84 -18 C80 -2, 80 10, 90 20 C74 16, 64 12, 50 16 C12 26, -54 24, -74 6 Z"
                fill="#2A8AC7"
                stroke={INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path d="M-54 13 C-22 22, 18 20, 44 13" fill="none" stroke="#E9F7FF" strokeWidth="2.8" />
              <circle cx="-44" cy="2" r="3.2" fill={INK} />
              <circle cx="-45" cy="1" r="1.2" fill="#FFF" />
              <path
                d="M-24 -23 Q-28 -39 -39 -37 M-24 -23 Q-16 -39 -7 -35"
                fill="none"
                stroke="#53B2E8"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <text x="-8" y="5" fill="#FFF" fontSize="11.5" fontWeight="900" fontFamily="monospace">
                FREE
              </text>
            </g>
          </g>
        );

      case 'w_star':
        return (
          <g transform={`translate(${cx}, ${y + h * 0.45}) scale(0.74)`}>
            <path
              d="M-46 16 L-54 -18 L-22 0 L0 -28 L22 0 L54 -18 L46 16 Z"
              fill="#E8B422"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect x="-46" y="16" width="92" height="12" rx="3" fill="#CE8D1C" stroke={INK} strokeWidth="2.2" />
            <rect x="-34" y="-3" width="68" height="16" rx="4" fill="#274052" />
            <text x="0" y="9" textAnchor="middle" fill="#F8DE8F" fontSize="9.5" fontWeight="900" fontFamily="sans-serif">
              免责·800页
            </text>
          </g>
        );

      case 'w_doubao':
        if (doubaoRevealed) {
          // 中点翻脸态：黄胖龙重装机甲睁开激光红眼 + 双道赤红探照扫描光束（全浅纸赤警）
          return (
            <g>
              {/* 扫射全城的赤红激光束 */}
              <polygon
                points={`${cx - 10},${y + h * 0.42} ${x + 4},${y + h * 0.92} ${x + 34},${y + h * 0.96}`}
                fill="#E11D48"
                opacity="0.24"
              />
              <polygon
                points={`${cx + 10},${y + h * 0.42} ${x + w - 4},${y + h * 0.92} ${x + w - 34},${y + h * 0.96}`}
                fill="#E11D48"
                opacity="0.24"
              />
              {/* 机甲外圈赤红警光晕 */}
              <circle cx={cx} cy={y + h * 0.44} r="44" fill="#E11D48" opacity="0.16" />
              {/* 黄胖龙重装机甲头盔与双短角 */}
              <path
                d={`M${cx - 22} ${y + h * 0.25} L${cx - 14} ${y + h * 0.14} L${cx - 7} ${y + h * 0.24}`}
                fill="#F6C945"
                stroke={INK}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d={`M${cx + 22} ${y + h * 0.25} L${cx + 14} ${y + h * 0.14} L${cx + 7} ${y + h * 0.24}`}
                fill="#F6C945"
                stroke={INK}
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <circle cx={cx} cy={y + h * 0.44} r="31" fill="#F6C945" stroke={INK} strokeWidth="2.2" />
              {/* 暗铁护目槽 + 一对刺眼激光红眼 */}
              <rect
                x={cx - 21}
                y={y + h * 0.36}
                width="42"
                height="13"
                rx="6"
                fill="#1E293B"
                stroke={INK}
                strokeWidth="1.8"
              />
              <circle cx={cx - 10} cy={y + h * 0.425} r="4.2" fill="#EF4444" />
              <circle cx={cx - 10} cy={y + h * 0.425} r="1.8" fill="#FFF1F2" />
              <circle cx={cx + 10} cy={y + h * 0.425} r="4.2" fill="#EF4444" />
              <circle cx={cx + 10} cy={y + h * 0.425} r="1.8" fill="#FFF1F2" />
              {/* 危险又甜腻的咧嘴机械笑 */}
              <path
                d={`M${cx - 11} ${y + h * 0.54} Q${cx} ${y + h * 0.63} ${cx + 11} ${y + h * 0.54}`}
                fill="#FAFBF8"
                stroke={INK}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <text x={x + 25} y={y + 44} fill="#D63B3B" fontSize="13" fontWeight="900">
                !
              </text>
            </g>
          );
        }
        return (
          <>
            <circle cx={cx} cy={y + h * 0.44} r="44" fill="#F472B6" opacity="0.16" />
            <circle cx={cx} cy={y + h * 0.44} r="32" fill="#F9B0D4" stroke={INK} strokeWidth="2.1" />
            <path
              d={`M${cx - 12} ${y + h * 0.41} Q${cx - 7} ${y + h * 0.34} ${cx - 3} ${y + h * 0.41}`}
              fill="none"
              stroke={INK}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d={`M${cx + 3} ${y + h * 0.41} Q${cx + 7} ${y + h * 0.34} ${cx + 12} ${y + h * 0.41}`}
              fill="none"
              stroke={INK}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d={`M${cx - 8} ${y + h * 0.53} Q${cx} ${y + h * 0.64} ${cx + 8} ${y + h * 0.53}`}
              fill="none"
              stroke={INK}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <text x={x + 28} y={y + 44} fill="#D94E8F" fontSize="11">
              ♥
            </text>
          </>
        );

      case 'w_drama':
        // 真假崩塌：绿幕棋盘格假景 + 8K REC 红色取景框与「真? 假?」裂变信号
        return (
          <g transform={`translate(${cx}, ${y + h * 0.45}) scale(0.76)`}>
            {/* 背后淡绿幕与像素网格 */}
            <rect x="-44" y="-24" width="88" height="48" rx="4" fill="#BCE3CD" stroke={INK} strokeWidth="2.2" />
            <line x1="-22" y1="-24" x2="-22" y2="24" stroke="#6BB08C" strokeWidth="1.2" opacity="0.55" />
            <line x1="0" y1="-24" x2="0" y2="24" stroke="#6BB08C" strokeWidth="1.2" opacity="0.55" />
            <line x1="22" y1="-24" x2="22" y2="24" stroke="#6BB08C" strokeWidth="1.2" opacity="0.55" />
            <line x1="-44" y1="0" x2="44" y2="0" stroke="#6BB08C" strokeWidth="1.2" opacity="0.55" />
            {/* 四角 8K 取景框折角 */}
            <path d="M-38,-12 L-38,-18 L-30,-18 M30,-18 L38,-18 L38,-12 M-38,12 L-38,18 L-30,18 M30,18 L38,18 L38,12" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
            {/* 录制红点 + 8K 标识 */}
            <circle cx="-26" cy="-10" r="3.2" fill="#E11D48" />
            <text x="-18" y="-7" fill={INK} fontSize="8.5" fontWeight="900" fontFamily="monospace">
              REC 8K
            </text>
            {/* 中心真假裂变字样 */}
            <rect x="-26" y="1" width="52" height="16" rx="3" fill="#FAFBF8" stroke={INK} strokeWidth="1.6" />
            <text x="0" y="13" textAnchor="middle" fill="#C93A32" fontSize="10.5" fontWeight="900">
              真? 假?
            </text>
          </g>
        );

      case 'w_mars':
        // 万物开盘：红绿狂跳的巨型全城赔率大屏 + 一枚斜插冒烟的草台画饼小火箭
        return (
          <g transform={`translate(${cx}, ${y + h * 0.46}) scale(0.76)`}>
            {/* 赔率大屏底座与主体框 */}
            <rect x="-44" y="-26" width="76" height="50" rx="5" fill="#1D2B38" stroke={INK} strokeWidth="2.3" />
            <rect x="-39" y="-21" width="66" height="40" rx="2.5" fill="#FAFBF8" stroke={INK} strokeWidth="1.5" />
            {/* 顶行赔率标题条 */}
            <rect x="-39" y="-21" width="66" height="12" rx="2" fill="#E07530" />
            <text x="-6" y="-12" textAnchor="middle" fill="#FAFBF8" fontSize="8.5" fontWeight="900">
              开盘中 · LIVE
            </text>
            {/* 红绿飙升赔率折线与数字 */}
            <polyline
              points="-34,6 -22,-2 -12,4 2,-5 16,2 23,-6"
              fill="none"
              stroke="#C93A32"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x="-34" y="15" fill="#1B7F5C" fontSize="9.5" fontWeight="900" fontFamily="monospace">
              1:20
            </text>
            <text x="23" y="15" textAnchor="end" fill="#C93A32" fontSize="8.5" fontWeight="900">
              必崩↑
            </text>
            {/* 右上角斜插一枚冒烟的草台画饼小火箭（外层固定 SVG 坐标变换，内层独立承载 CSS 浮动动画防覆盖） */}
            <g transform="translate(32, -14) rotate(26) scale(0.42)">
              <g className="riso-float-gentle">
                <path d="M0 -30 C13 -14, 13 8, 9 20 L-9 20 C-13 8, -13 -14, 0 -30 Z" fill="#FAFBF8" stroke={INK} strokeWidth="3.2" />
                <path d="M0 -30 C7 -20, 9 -10, 10 -5 L-10 -5 C-9 -10, -7 -20, 0 -30 Z" fill="#C93A32" stroke={INK} strokeWidth="2.8" />
                <path d="M-4 22 Q0 36 4 22" fill="#F2B134" stroke="#E07530" strokeWidth="2.4" />
              </g>
            </g>
          </g>
        );

      case 'w_credit':
        // 早睡税制：远方灯火通明的 AI 超算机房 + 上空半眯查睡大眼 + 「22:00 熄灯让电」警示牌
        return (
          <g transform={`translate(${cx}, ${y + h * 0.48}) scale(0.78)`}>
            {/* 远方灯火通明消耗巨电的 AI 机房剪影 */}
            <rect x="-44" y="2" width="24" height="24" rx="2" fill="#2A4458" stroke={INK} strokeWidth="1.8" />
            <rect x="20" y="-2" width="24" height="28" rx="2" fill="#2A4458" stroke={INK} strokeWidth="1.8" />
            <rect x="-39" y="7" width="5" height="3" fill="#F2B134" />
            <rect x="-31" y="7" width="5" height="3" fill="#7AC5EA" />
            <rect x="-39" y="14" width="5" height="3" fill="#7AC5EA" />
            <rect x="-31" y="14" width="5" height="3" fill="#F2B134" />
            <rect x="25" y="4" width="5" height="3" fill="#F2B134" />
            <rect x="34" y="4" width="5" height="3" fill="#7AC5EA" />
            <rect x="25" y="11" width="5" height="3" fill="#7AC5EA" />
            <rect x="34" y="11" width="5" height="3" fill="#F2B134" />
            {/* 上空半眯查睡监督大眼 */}
            <g transform="translate(0, -14)">
              <path d="M-28 0 Q0 -18 28 0 Q0 18 -28 0 Z" fill="#FAFBF8" stroke={INK} strokeWidth="2.2" />
              <circle cx="0" cy="0" r="8.5" fill="#5CA8D6" stroke={INK} strokeWidth="1.8" />
              <circle cx="0" cy="0" r="3.6" fill={INK} />
              <circle cx="-2.2" cy="-2.2" r="1.4" fill="#FFF" />
              {/* 上眼睑半眯查睡线 */}
              <path d="M-24 -3 Q0 -11 24 -3" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
            </g>
            {/* 底部「22:00 熄灯让电」标牌 */}
            <rect x="-32" y="10" width="64" height="15" rx="3" fill="#FAFBF8" stroke={INK} strokeWidth="1.8" />
            <text x="0" y="20.5" textAnchor="middle" fill="#1D5C87" fontSize="8.5" fontWeight="900" fontFamily="monospace">
              22:00 让电
            </text>
          </g>
        );

      case 'w_zoo':
        return (
          <g transform={`translate(${cx}, ${y + h * 0.5}) scale(0.78)`}>
            <circle cx="-18" cy="-18" r="9" fill="#2A3844" />
            <circle cx="18" cy="-18" r="9" fill="#2A3844" />
            <ellipse cx="0" cy="0" rx="26" ry="22" fill="#FAFBF8" stroke={INK} strokeWidth="2.3" />
            <ellipse cx="-10" cy="-2" rx="7" ry="8.5" transform="rotate(-14 -10 -2)" fill="#2A3844" />
            <ellipse cx="10" cy="-2" rx="7" ry="8.5" transform="rotate(14 10 -2)" fill="#2A3844" />
            <circle cx="-9" cy="-3" r="2.2" fill="#FFF" />
            <circle cx="9" cy="-3" r="2.2" fill="#FFF" />
            <ellipse cx="0" cy="6" rx="4.5" ry="3" fill="#2A3844" />
          </g>
        );

      case 'w_cosmic':
        if (cosmicBranch === 'buddha') {
          return (
            <g transform={`translate(${cx}, ${y + h * 0.48}) scale(0.76)`}>
              {/* 反向蛇怪厌世清算：冷峻青碧竖瞳雷达 + 清算警告牌 */}
              <ellipse cx="0" cy="-14" rx="44" ry="22" fill="#E6F4F1" stroke={INK} strokeWidth="2.3" />
              <circle cx="0" cy="-14" r="15" fill="#0F766E" stroke={INK} strokeWidth="2" />
              <ellipse cx="0" cy="-14" rx="4.2" ry="13.5" fill="#132229" />
              <circle cx="-4" cy="-19" r="2.6" fill="#FFFFFF" />
              <rect x="-50" y="16" width="100" height="22" rx="4" fill="#FAFBF8" stroke={INK} strokeWidth="2" />
              <text x="0" y="30" textAnchor="middle" fill="#B91C1C" fontSize="10.5" fontWeight="900">
                清算功臣 · 勿说谢谢
              </text>
            </g>
          );
        }
        return (
          <>
            <polygon
              points={`${cx},${y + h * 0.44} ${cx - 38},${y + h} ${cx + 38},${y + h}`}
              fill="#8B6CE0"
              opacity="0.22"
            />
            <g transform={`translate(${cx}, ${y + h * 0.36}) scale(0.74)`}>
              <g className="riso-float-gentle">
                <ellipse cx="0" cy="-9" rx="28" ry="15" fill="#EDE9FE" stroke={INK} strokeWidth="2.2" />
                <ellipse cx="0" cy="4" rx="54" ry="14" fill="#8163CF" stroke={INK} strokeWidth="2.3" />
                <circle cx="-26" cy="4" r="3.4" fill="#6FE2C5" />
                <circle cx="0" cy="7" r="3.4" fill="#F8DE8F" />
                <circle cx="26" cy="4" r="3.4" fill="#6FE2C5" />
              </g>
            </g>
            {/* 光束底部的戴皇冠胖橘猫剪影 */}
            <g transform={`translate(${cx}, ${y + h * 0.84}) scale(0.68)`}>
              <polygon points="-9,-28 -5,-19 0,-26 5,-19 9,-28 8,-16 -8,-16" fill="#F2B134" stroke={INK} strokeWidth="1.8" />
              <polygon points="-14,-10 -9,-19 -3,-11" fill="#E8934A" stroke={INK} strokeWidth="1.8" />
              <polygon points="14,-10 9,-19 3,-11" fill="#E8934A" stroke={INK} strokeWidth="1.8" />
              <ellipse cx="0" cy="-3" rx="16" ry="12" fill="#F2A45A" stroke={INK} strokeWidth="2" />
              <circle cx="-5.5" cy="-4" r="1.8" fill={INK} />
              <circle cx="5.5" cy="-4" r="1.8" fill={INK} />
              <path d="M -2.5 1 Q 0 3.2 2.5 1" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </>
        );

      case 'model_wars':
      default:
        return (
          <>
            <circle cx={x + w * 0.78} cy={y + h * 0.28} r="18" fill="#F2B134" opacity="0.88" />
            <g transform={`translate(${cx + 12}, ${y + h * 0.46}) scale(0.72)`}>
              <g className="riso-float-gentle">
                <rect x="-12" y="-8" width="24" height="12" rx="4" fill="#168067" stroke={INK} strokeWidth="2.1" />
                <line x1="-22" y1="-12" x2="-6" y2="-12" stroke={INK} strokeWidth="2.2" />
                <line x1="6" y1="-12" x2="22" y2="-12" stroke={INK} strokeWidth="2.2" />
                <line x1="-12" y1="0" x2="-28" y2="2" stroke={INK} strokeWidth="1.6" />
                <rect x="-92" y="-8" width="64" height="20" rx="3" fill="#FAFBF8" stroke={INK} strokeWidth="2" />
                <text x="-60" y="6" textAnchor="middle" fill="#C93A32" fontSize="10" fontWeight="900">
                  下载送米
                </text>
              </g>
            </g>
          </>
        );
    }
  };

  return (
    <>
      <defs>
        <clipPath id={clipId}>
          <rect x={x} y={y} width={w} height={h} rx="4" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x={x} y={y} width={w} height={h} fill={mood.sky} />
        {renderHorizon()}
        {renderMotif()}
        {/* 隐藏异象渐进微光点（anomaly >= 40 出现极淡紫青微光） */}
        {anomaly >= 40 && regime !== 'w_cosmic' ? (
          <g fill="#7C5CD6" opacity="0.55">
            <circle cx={x + 28} cy={y + 28} r="2.2" />
            <circle cx={x + 124} cy={y + 34} r="2.4" />
            <circle cx={x + 70} cy={y + 22} r="1.8" />
          </g>
        ) : null}
      </g>
    </>
  );
}

// ============================================================================
// 2. 主角绘制（画风 1 软糯绘本团子风 + 画风 2 90年代复古机械拨杆电饭煲！）
// ============================================================================

function IsoSleeperHero({
  character,
  bodyForm,
  pose,
}: {
  character: DoodleCharacterId;
  bodyForm: BodyFormId;
  pose: SleeperPose;
}): JSX.Element {
  const isAnxious = pose === 'anxious';
  const isChoice = pose === 'choice';
  const poseY = isAnxious ? -7 : isChoice ? -3 : 0;

  const renderMoodFx = () => {
    if (pose === 'deep') {
      return (
        <>
          <text
            x="24"
            y="-26"
            fill="#168067"
            fontSize="12.5"
            fontWeight="900"
            fontFamily="monospace"
            className="riso-zzz-1"
          >
            Z
          </text>
          <text
            x="36"
            y="-37"
            fill="#C98618"
            fontSize="9.5"
            fontWeight="900"
            fontFamily="monospace"
            className="riso-zzz-2"
          >
            z
          </text>
        </>
      );
    }
    if (isAnxious) {
      return (
        <g className="riso-alarm-jitter">
          <path
            d="M-36 -30 L-29 -24 M-39 -21 L-32 -19 M-32 -37 L-28 -30"
            stroke="#C93A32"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="33" cy="-35" r="9" fill="#F4C7BD" stroke="#C93A32" strokeWidth="1.9" />
          <text x="33" y="-31" textAnchor="middle" fill="#A8241C" fontSize="11.5" fontWeight="900">
            !
          </text>
        </g>
      );
    }
    return (
      <g className="riso-float-gentle">
        <path
          d="M18 -38 C18 -46, 46 -46, 46 -35 C46 -26, 36 -25, 29 -25 L23 -20 L25 -26 C20 -27, 18 -32, 18 -38 Z"
          fill="#F8DE94"
          stroke={INK}
          strokeWidth="1.65"
        />
        <text x="32" y="-31.5" textAnchor="middle" fill={INK} fontSize="11.5" fontWeight="900">
          ?!
        </text>
      </g>
    );
  };

  const renderBody = () => {
    // 电饭煲：按用户拍板采用画风 2 —— 90 年代复古不锈钢机械拨杆老电饭煲（双黑提耳 + 指示灯 + 按压红开关）
    if (bodyForm === 'appliance') {
      return (
        <g transform={`translate(0, ${poseY}) rotate(-6)`}>
          <g className="riso-steam">
            <path d="M-7 -35 Q-12 -45 -4 -51 M5 -36 Q11 -46 3 -53" fill="none" stroke="#6E8799" strokeWidth="1.8" strokeLinecap="round" />
          </g>
          <ellipse cx="2" cy="18" rx="25" ry="10" fill="rgba(28,44,59,0.14)" />
          {/* 两侧防烫黑提耳 */}
          <rect x="-29" y="-12" width="7" height="10" rx="2" fill="#324656" stroke={INK} strokeWidth="1.5" />
          <rect x="22" y="-12" width="7" height="10" rx="2" fill="#324656" stroke={INK} strokeWidth="1.5" />
          {/* 3/4 复古拉丝锅身 */}
          <path d="M-24 -15 L-23 12 C-23 22, 23 22, 23 12 L24 -15 Z" fill="#E6ECEB" stroke={INK} strokeWidth={SW_OUT} />
          <path d="M9 -14 L24 -15 L23 12 C23 18, 14 20, 7 20 Z" fill="rgba(28,44,59,0.1)" />
          {/* 穹顶锅盖与黑圆钮 */}
          <ellipse cx="0" cy="-15" rx="24" ry="9.5" fill="#D2DCDD" stroke={INK} strokeWidth={SW_OUT} />
          <ellipse cx="0" cy="-21" rx="7" ry="3.2" fill="#324656" stroke={INK} strokeWidth="1.5" />
          {/* 复古机械按键盒（橙/绿灯 + 红色按压拨杆开关） */}
          <rect x="-14" y="-2" width="28" height="17" rx="3" fill="#FAFBF8" stroke={INK} strokeWidth="1.5" />
          <circle cx="-7" cy="4" r="2.4" fill={isAnxious ? '#C93A32' : '#E0A12B'} />
          <circle cx="7" cy="4" r="2.4" fill="#168067" />
          <rect
            x="-5"
            y={isChoice ? '7.5' : '9'}
            width="10"
            height="4.5"
            rx="1.5"
            fill="#C93A32"
            stroke={INK}
            strokeWidth="1.2"
          />
        </g>
      );
    }

    if (bodyForm === 'cyborg') {
      const visorTxt = isAnxious ? 'ERR!' : isChoice ? 'o_O?' : '^_^';
      return (
        <g transform={`translate(0, ${poseY}) rotate(-8)`}>
          <line x1="0" y1="-34" x2="0" y2="-45" stroke={INK} strokeWidth={SW_OUT} />
          <circle cx="0" cy="-47" r="3.8" fill={isAnxious ? '#C93A32' : '#168067'} stroke={INK} strokeWidth="1.6" />
          <path d="M16 -30 L24 -24 L24 8 L16 14 Z" fill="#9BB0BE" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
          <rect x="-22" y="-32" width="38" height="44" rx="12" fill="#D6E2E8" stroke={INK} strokeWidth={SW_OUT} />
          <rect x="-17" y="-21" width="28" height="14" rx="4.5" fill={isAnxious ? '#F4CFC8' : '#CFE2CA'} stroke={INK} strokeWidth="1.65" />
          <text x="-3" y="-11" textAnchor="middle" fill={isAnxious ? '#B3241D' : INK} fontSize="9.5" fontWeight="900" fontFamily="monospace">
            {visorTxt}
          </text>
          <line x1="-10" y1="2" x2="4" y2="2" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <path d="M-12 12 L-12 20 L8 20 L8 12" fill="#A5B8C4" stroke={INK} strokeWidth="1.6" />
          <circle cx="20" cy="-8" r="3.2" fill="#E0A12B" stroke={INK} strokeWidth="1.4" />
        </g>
      );
    }

    if (bodyForm === 'vat') {
      return (
        <g transform={`translate(0, ${poseY - 5}) rotate(-4)`}>
          <ellipse cx="0" cy="24" rx="25" ry="9" fill="#D5B885" stroke={INK} strokeWidth={SW_OUT} />
          <path d="M-23 -32 L-23 20 C-23 27, 23 27, 23 20 L23 -32 Z" fill="#D9F0EA" stroke={INK} strokeWidth={SW_OUT} />
          <path
            d="M-21 -14 C-10 -8, 10 -8, 21 -14 L21 19 C21 24, -21 24, -21 19 Z"
            fill={isAnxious ? '#F3D2CB' : '#A9DDD0'}
            opacity="0.68"
          />
          <ellipse cx="0" cy="-14" rx="21" ry="6" fill="#C4ECE1" stroke="#168067" strokeWidth="1.2" opacity="0.8" />
          <ellipse cx="0" cy="-32" rx="25" ry="9" fill="#DFC391" stroke={INK} strokeWidth={SW_OUT} />
          <ellipse cx="0" cy="-33" rx="16" ry="5" fill="#F2E2BE" stroke={INK} strokeWidth="1.2" />
          {/* 戴小圆眼镜的软萌粉嫩大脑 */}
          <path
            d="M-11 -2 C-17 -11, -3 -19, 3 -11 C13 -18, 19 -4, 11 4 C16 11, 4 17, -4 11 C-14 16, -18 5, -11 -2 Z"
            fill="#F4B2BE"
            stroke={INK}
            strokeWidth="1.75"
          />
          <circle cx="-5" cy="0" r="4.2" fill="rgba(255,255,255,0.75)" stroke={INK} strokeWidth="1.5" />
          <circle cx="5.5" cy="0" r="4.2" fill="rgba(255,255,255,0.75)" stroke={INK} strokeWidth="1.5" />
          <line x1="-0.8" y1="0" x2="1.3" y2="0" stroke={INK} strokeWidth="1.5" />
          <line x1="-16" y1="-20" x2="-16" y2="12" stroke="#FFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
          <circle cx="13" cy="-8" r="2.2" fill="#FFF" />
        </g>
      );
    }

    if (bodyForm === 'phantom') {
      return (
        <g transform={`translate(0, ${poseY}) rotate(-6)`}>
          <polygon points="-16,15 16,15 24,-34 -24,-34" fill="#168067" opacity="0.14" />
          <ellipse cx="0" cy="17" rx="19" ry="7.5" fill="#324B5E" stroke={INK} strokeWidth={SW_OUT} />
          <ellipse cx="0" cy="14" rx="11" ry="4" fill="#70E0C3" />
          <g opacity="0.92">
            <path
              d="M-16 -12 C-16 -28, 16 -28, 16 -12 C16 -1, 9 4, 0 4 C-9 4, -16 -1, -16 -12 Z"
              fill="rgba(92,209,178,0.28)"
              stroke="#168067"
              strokeWidth="2"
              strokeDasharray="5 2.5"
            />
            <line x1="-15" y1="-16" x2="15" y2="-16" stroke="#168067" strokeWidth="1" opacity="0.55" />
            <line x1="-14" y1="-9" x2="14" y2="-9" stroke="#168067" strokeWidth="1" opacity="0.55" />
            <text x="0" y="-9" textAnchor="middle" fill={INK} fontSize="9" fontWeight="900" fontFamily="monospace">
              {isAnxious ? '404' : 'AI·01'}
            </text>
          </g>
        </g>
      );
    }

    if (bodyForm === 'glitch_ghost') {
      return (
        <g transform={`translate(0, ${poseY}) rotate(-10)`}>
          <path
            d="M-18 -11 C-18 -31, 18 -31, 18 -11 L18 13 L10 8 L2 13 L-4 8 L-11 13 L-18 8 Z"
            fill="none"
            stroke="#C93A32"
            strokeWidth="1.6"
            strokeDasharray="4 3"
            transform="translate(3, -1)"
            opacity="0.6"
          />
          <path
            d="M-18 -11 C-18 -31, 18 -31, 18 -11 L18 13 L10 8 L2 13 L-4 8 L-11 13 L-18 8 Z"
            fill="rgba(255,255,255,0.42)"
            stroke={INK}
            strokeWidth="1.9"
            strokeDasharray="5 3"
          />
          <circle cx="-7.5" cy="-14" r="5.5" fill="rgba(255,255,255,0.72)" stroke={INK} strokeWidth={SW_OUT} />
          <circle cx="7.5" cy="-14" r="5.5" fill="rgba(255,255,255,0.72)" stroke={INK} strokeWidth={SW_OUT} />
          <line x1="-2" y1="-14" x2="2" y2="-14" stroke={INK} strokeWidth={SW_OUT} />
          <path d="M-14 11 L-5 16 L0 11 L5 16 L14 11" fill="#D4E4DC" stroke={INK} strokeWidth="1.7" />
        </g>
      );
    }

    // 原装真人（统一升级为 1 号原创表情包主角：墨蓝乱发呆毛 · 额头闭眼绣花绿眼罩 · 绿条纹弯月扣睡衣 · 扁宽软颊琥珀半睁死鱼眼）
    const maskFill =
      character === 'gambler_leek'
        ? '#559D84'
        : character === 'auntie_rich'
          ? '#5AA78B'
          : '#56A488';

    return (
      <g transform={`translate(0, ${poseY}) rotate(-10)`}>
        {/* 宽大绿条纹法兰绒睡衣肩领 + 小弯月纽扣 */}
        <path d="M-22 9 C-23 1, 22 -2, 24 8 L25 21 L-23 22 Z" fill="#89BF9F" stroke={INK} strokeWidth={SW_OUT} />
        <g stroke="#EAF4EE" strokeWidth="2.1" opacity="0.92">
          <line x1="-15" y1="5" x2="-15" y2="21" />
          <line x1="-7" y1="4" x2="-7" y2="21" />
          <line x1="2" y1="4" x2="2" y2="21" />
          <line x1="11" y1="4" x2="11" y2="21" />
          <line x1="19" y1="5" x2="19" y2="20" />
        </g>
        {/* 睡衣翻领与小弯月扣 */}
        <path d="M-9 5 L0 12 L9 4" fill="#A5D2B7" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M2 14.5 A2.6 2.6 0 1 0 4.8 17.3 A2.1 2.1 0 1 1 2 14.5 Z" fill="#F2C85B" stroke={INK} strokeWidth="0.9" />

        {/* 墨蓝波波头后发外扩轮廓（双侧翘尾，形成 1 号主角鲜明轮廓） */}
        <path
          d="M-26 -10 C-29 -28, -14 -39, 1 -38 C17 -38, 29 -26, 26 -8 C28 -1, 26 5, 22 7 C18 9, -18 9, -22 7 C-27 5, -28 -2, -26 -10 Z"
          fill="#2F3B4A"
          stroke={INK}
          strokeWidth={SW_OUT}
          strokeLinejoin="round"
        />

        {/* 表情包风扁宽软颊大脸（更饱满宽颊比例） */}
        <path
          d="M-22 -8 C-23 -24, -12 -31, 0 -31 C13 -31, 23 -23, 22 -8 C23 4, 14 10.5, 0 10.5 C-14 10.5, -23 4, -22 -8 Z"
          fill="#FFF0E3"
          stroke={INK}
          strokeWidth={SW_OUT}
        />
        <ellipse cx="-14.5" cy="-1.5" rx="4.2" ry="2.2" fill="#F29F97" opacity="0.52" />
        <ellipse cx="14.5" cy="-2" rx="4.2" ry="2.2" fill="#F29F97" opacity="0.52" />

        {/* 墨蓝碎发刘海 + 标志性垂翘呆毛 */}
        <path
          d="M-24 -12 C-22 -26, -11 -35, 1 -35 C14 -35, 24 -25, 24 -12 C19 -17, 14 -19, 9 -14 C7 -19, 2 -21, -2 -14 C-6 -20, -12 -19, -15 -14 C-18 -17, -21 -16, -24 -12 Z"
          fill="#354354"
          stroke={INK}
          strokeWidth={SW_OUT}
          strokeLinejoin="round"
        />
        {character === 'hermit_sage' ? (
          <path d="M-2 -35 C2 -44, 13 -45, 10 -36 C6 -37, 2 -39, -2 -35 Z" fill="#354354" stroke={INK} strokeWidth="1.8" />
        ) : (
          <path d="M-1 -35 C-4 -45, 8 -47, 12 -39 C8 -42, 2 -40, 2 -35" fill="none" stroke="#2F3B4A" strokeWidth="2.8" strokeLinecap="round" />
        )}

        {/* 额头斜扣松绿眼罩（带闭眼睫毛刺绣，1 号主角灵魂锚点） */}
        <path
          d="M-15 -26 C-15 -31, -5 -32, 0 -30 C5 -32, 15 -31, 15 -26 C15 -20.5, 6 -20, 0 -22 C-6 -20, -15 -20.5, -15 -26 Z"
          fill={maskFill}
          stroke={INK}
          strokeWidth="1.65"
        />
        <path d="M-11 -26 Q-8 -23.5 -5 -26 M5 -26 Q8 -23.5 11 -26" fill="none" stroke={INK} strokeWidth="1.45" strokeLinecap="round" />

        {/* 1 号表情包三大核心情绪（惊恐大白眼 / 半睁琥珀死鱼眼 :3 / 吹睡泡安眠） */}
        {isAnxious ? (
          <>
            <ellipse cx="-8.5" cy="-7.5" rx="4.8" ry="5.2" fill="#FFF" stroke={INK} strokeWidth="1.65" />
            <circle cx="-8" cy="-7.5" r="1.7" fill={INK} />
            <ellipse cx="8.5" cy="-8" rx="4.8" ry="5.2" fill="#FFF" stroke={INK} strokeWidth="1.65" />
            <circle cx="9" cy="-8" r="1.7" fill={INK} />
            <path d="M-13 -2 Q-8.5 0 -4 -2 M4 -2.5 Q8.5 -0.5 13 -2.5" fill="none" stroke="#9D7A84" strokeWidth="1.35" opacity="0.7" />
            <path d="M-4.5 2.5 Q-1.5 -0.5 0 2 Q1.5 -0.5 4.5 2.5" fill="none" stroke={INK} strokeWidth="1.65" strokeLinecap="round" />
            <path d="M22 -16 Q26 -10 22 -7 Q18 -10 22 -16 Z" fill="#8CCCEF" stroke={INK} strokeWidth="1.1" />
          </>
        ) : isChoice ? (
          <>
            {/* 标志性半睁琥珀死鱼眼 + :3 猫嘴 */}
            <rect x="-13.5" y="-11.5" width="9.5" height="7" rx="3.4" fill="#C98A2E" stroke={INK} strokeWidth="1.5" />
            <rect x="-12.5" y="-8.5" width="7.5" height="3.2" rx="1.6" fill="#F2C864" />
            <line x1="-14.5" y1="-11.5" x2="-3" y2="-11.5" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />

            <rect x="4" y="-12" width="9.5" height="7" rx="3.4" fill="#C98A2E" stroke={INK} strokeWidth="1.5" />
            <rect x="5" y="-9" width="7.5" height="3.2" rx="1.6" fill="#F2C864" />
            <line x1="3" y1="-12" x2="14.5" y2="-12" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />

            <path d="M-3.5 1 Q-1.5 3.5 0 1 Q1.5 3.5 3.5 1" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="-11" cy="7" rx="6" ry="4.8" fill="#89BF9F" stroke={INK} strokeWidth={SW_OUT} />
          </>
        ) : (
          <>
            {/* 深度安睡：弯月闭眼 + :3 浅笑 + 标志性半透明大睡泡 */}
            <path d="M-12.5 -8 Q-8.5 -5 -4.5 -8" fill="none" stroke={INK} strokeWidth="1.85" strokeLinecap="round" />
            <path d="M4.5 -8.5 Q8.5 -5.5 12.5 -8.5" fill="none" stroke={INK} strokeWidth="1.85" strokeLinecap="round" />
            <path d="M-3.2 0.8 Q-1.4 3 0 0.8 Q1.4 3 3.2 0.8" fill="none" stroke={INK} strokeWidth="1.55" strokeLinecap="round" />
            <circle cx="-11" cy="1.5" r="7.5" fill="rgba(182, 232, 245, 0.56)" stroke="#498AA6" strokeWidth="1.45" />
            <path d="M-14.5 -2 A3.8 3.8 0 0 1 -9.5 -3.5" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}

        {/* 程序员专属细圆眼镜微点缀 */}
        {character === 'dropout' ? (
          <g stroke={INK} strokeWidth="1.25" fill="none" opacity="0.78">
            <circle cx="-8.5" cy="-8" r="5.2" />
            <circle cx="8.5" cy="-8.5" r="5.2" />
            <line x1="-3.3" y1="-8.2" x2="3.3" y2="-8.2" />
          </g>
        ) : null}

        {/* 宽大绿条纹睡衣袖口小手搭在被沿 */}
        <ellipse cx="16.5" cy="14.5" rx="6.8" ry="4.8" fill="#89BF9F" stroke={INK} strokeWidth={SW_OUT} />
      </g>
    );
  };

  return (
    <g transform="scale(1.1)">
      <g className={pose === 'deep' ? 'riso-breathe' : undefined}>
        {renderBody()}
        {renderMoodFx()}
      </g>
    </g>
  );
}

// ============================================================================
// 3. 真 3/4 等距理财静物、动态输液袋、3 装扮橘猫与地面吉祥物
// ============================================================================

function IsoInvestProp({ investStyle }: { investStyle: InvestStyleId }): JSX.Element {
  if (investStyle === 'dividend') {
    return (
      <g transform="scale(0.96)">
        <ellipse cx="-13" cy="1" rx="13" ry="6" fill="rgba(28,44,59,0.15)" />
        <polygon points="0,3 22,-8 36,-1 14,10" fill="rgba(28,44,59,0.14)" />
        <path d="M-23 -22 L-23 -1 C-23 5, -3 5, -3 -1 L-3 -22 Z" fill="#FAFBF8" stroke={INK} strokeWidth={SW_OUT} />
        <path d="M-3 -17 C4 -17, 4 -7, -3 -7" fill="none" stroke={INK} strokeWidth={SW_OUT} />
        <ellipse cx="-13" cy="-22" rx="10" ry="4.5" fill="#D5E4DC" stroke={INK} strokeWidth="1.65" />
        <line x1="-18" y1="-21" x2="-18" y2="-11" stroke={INK} strokeWidth="1.2" />
        <rect x="-21" y="-11" width="6" height="5.5" rx="1" fill="#E3A735" stroke={INK} strokeWidth="1.1" />
        <polygon points="1,-11 20,-21 35,-13 16,-3" fill="#7AC8A8" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
        <polygon points="1,-11 16,-3 16,4 1,-4" fill="#5EA88A" stroke={INK} strokeWidth="1.6" />
        <polygon points="16,-3 35,-13 35,-6 16,4" fill="#E6F2EB" stroke={INK} strokeWidth="1.6" />
        <polygon points="10,-16 16,-19 31,-11 25,-8" fill="#E3A735" stroke={INK} strokeWidth="1.2" />
      </g>
    );
  }

  if (investStyle === 'ai_faith') {
    return (
      <g transform="scale(0.96)">
        <polygon points="-24,4 16,-16 30,-9 -10,11" fill="rgba(28,44,59,0.16)" />
        <polygon points="-25,-12 15,-32 23,-28 -17,-8" fill="#516A7C" stroke={INK} strokeWidth="1.65" strokeLinejoin="round" />
        <polygon points="-25,-12 -17,-8 -17,8 -25,4" fill="#2A4052" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
        <polygon points="-17,-8 23,-28 23,-12 -17,8" fill="#3B556A" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
        <path d="M-17,-15 L14,-30.5" fill="none" stroke="#E0944B" strokeWidth="2.6" strokeLinecap="round" />
        {/* 同心斜切 3/4 涡轮双风扇 */}
        <g transform="translate(-6, -5) skewY(-26)">
          <ellipse cx="0" cy="0" rx="6.5" ry="7.2" fill="#DCE7EB" stroke={INK} strokeWidth="1.5" />
          <line x1="-5.2" y1="0" x2="5.2" y2="0" stroke="#3B556A" strokeWidth="1.6" />
          <line x1="0" y1="-5.8" x2="0" y2="5.8" stroke="#3B556A" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="2.2" fill="#168067" />
        </g>
        <g transform="translate(11, -13.5) skewY(-26)">
          <ellipse cx="0" cy="0" rx="6.5" ry="7.2" fill="#DCE7EB" stroke={INK} strokeWidth="1.5" />
          <line x1="-5.2" y1="0" x2="5.2" y2="0" stroke="#3B556A" strokeWidth="1.6" />
          <line x1="0" y1="-5.8" x2="0" y2="5.8" stroke="#3B556A" strokeWidth="1.6" />
          <circle cx="0" cy="0" r="2.2" fill="#168067" />
        </g>
        <circle cx="-12" cy="-2" r="1.6" fill="#6FE2C5" />
      </g>
    );
  }

  if (investStyle === 'yolo_a') {
    return (
      <g transform="scale(0.96)">
        <ellipse cx="-10" cy="2" rx="15" ry="6" fill="rgba(28,44,59,0.14)" />
        <ellipse cx="16" cy="2" rx="14" ry="5.5" fill="rgba(28,44,59,0.14)" />
        {/* 金属支架底脚 + 3/4 立体手机 */}
        <polygon points="-24,1 -10,-6 -4,-3 -18,4" fill="#8C9FA9" stroke={INK} strokeWidth="1.4" />
        <polygon points="-24,-29 -20,-31 -20,-3 -24,-1" fill="#4C6373" stroke={INK} strokeWidth="1.4" />
        <polygon points="-20,-31 -2,-40 -2,-11 -20,-2" fill="#274052" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
        <polygon points="-18,-28 -4,-35 -4,-14 -18,-7" fill="#EEF4EC" />
        <polyline points="-16,-14 -13,-22 -10,-16 -6,-29" fill="none" stroke="#C93A32" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {/* 3/4 药瓶 + 两粒双色立体胶囊 */}
        <path d="M5,-20 L5,-1 C5,4 20,4 20,-1 L20,-20 Z" fill="#FAFBF8" stroke={INK} strokeWidth={SW_OUT} />
        <ellipse cx="12.5" cy="-20" rx="7.5" ry="3.5" fill="#C93A32" stroke={INK} strokeWidth="1.65" />
        <rect x="7" y="-14" width="11" height="9" rx="1.5" fill="#F8E2DC" />
        <line x1="9" y1="-10" x2="16" y2="-10" stroke="#C93A32" strokeWidth="1.6" />
        <g transform="translate(26, 1) rotate(-22)">
          <rect x="-4.5" y="-2.2" width="9" height="4.4" rx="2.2" fill="#FAFBF8" stroke={INK} strokeWidth="1.2" />
          <path d="M0 -2.2 L2.3 -2.2 A2.2 2.2 0 0 1 2.3 2.2 L0 2.2 Z" fill="#C93A32" />
        </g>
        <g transform="translate(31, -4) rotate(24)">
          <rect x="-4.2" y="-2" width="8.4" height="4" rx="2" fill="#FAFBF8" stroke={INK} strokeWidth="1.2" />
          <path d="M0 -2 L2.2 -2 A2 2 0 0 1 2.2 2 L0 2 Z" fill="#E3A735" />
        </g>
      </g>
    );
  }

  // deposit：真 3/4 圆柱枸杞保温杯 + 叠放斜角红皮定期存折
  return (
    <g transform="scale(0.96)">
      <ellipse cx="-12" cy="1" rx="13" ry="6" fill="rgba(28,44,59,0.16)" />
      <polygon points="-2,2 20,-9 36,-1 14,10" fill="rgba(28,44,59,0.15)" />
      <g className="riso-steam">
        <path d="M-14 -39 Q-17 -47 -11 -51" fill="none" stroke="#7A94A3" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <path d="M-22 -32 L-22 -1 C-22 5, -4 5, -4 -1 L-4 -32 Z" fill="#1E836A" stroke={INK} strokeWidth={SW_OUT} />
      <path d="M-11 -32 L-4 -32 L-4 -1 C-4 3, -8 4, -11 4 Z" fill="rgba(20,35,52,0.14)" />
      <ellipse cx="-13" cy="-32" rx="9" ry="4" fill="#E3A735" stroke={INK} strokeWidth="1.65" />
      <ellipse cx="-13" cy="-36" rx="7.5" ry="3.2" fill="#F0C25B" stroke={INK} strokeWidth="1.55" />
      <polygon points="0,-6 19,-16 33,-9 14,1" fill="#F7F3E8" stroke={INK} strokeWidth="1.5" />
      <polygon points="0,-10 19,-20 33,-13 14,-3" fill="#C93A32" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
      <polygon points="0,-10 14,-3 14,1 0,-6" fill="#A22620" stroke={INK} strokeWidth="1.5" />
      <polygon points="14,-3 33,-13 33,-9 14,1" fill="#F3ECE0" stroke={INK} strokeWidth="1.5" />
      <line x1="9" y1="-11" x2="21" y2="-17" stroke="#F7DC94" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

/** 动态液位存款续命输液袋 */
function IsoSavingsIV({ cashRatio }: { cashRatio: number }): JSX.Element {
  const clamped = Math.max(0.15, Math.min(1, cashRatio));
  const liquidTopY = 13 - Math.round(clamped * 24);
  const liquidFill = clamped < 0.3 ? '#F2B8B0' : '#A9DDD0';

  return (
    <g transform="scale(0.84)">
      <path d="M-5 -21 C-5 -27, 5 -27, 5 -21" fill="none" stroke={INK} strokeWidth="1.8" />
      <rect x="-12" y="-21" width="24" height="38" rx="6" fill="#F6FBF8" stroke={INK} strokeWidth={SW_OUT} />
      <path
        d={`M-10 ${liquidTopY} Q0 ${liquidTopY + 3} 10 ${liquidTopY - 1} L10 13 C10 15, -10 15, -10 13 Z`}
        fill={liquidFill}
      />
      <text x="0" y="9" textAnchor="middle" fill={INK} fontSize="11" fontWeight="900">
        ¥
      </text>
      <rect x="-3" y="17" width="6" height="11" rx="2.5" fill="#FAFBF8" stroke={INK} strokeWidth="1.4" />
      <circle cx="0" cy="22" r="1.7" fill={clamped < 0.3 ? '#C93A32' : '#168067'} className="riso-drop" />
    </g>
  );
}

/** 3 装扮虎斑伴睡橘猫 */
function IsoTabbyCat({ tier, pose }: { tier: LivingTierId; pose: SleeperPose }): JSX.Element {
  const visor = tier === 'cyber_hub';
  const helmet = tier === 'orbital_sanctuary';
  const startled = pose === 'anxious';

  return (
    <g transform="scale(0.84)">
      <ellipse cx="0" cy="12" rx="23" ry="9" fill="rgba(28,44,59,0.16)" />
      <path d="M16 4 C29 -2, 31 -14, 21 -17" fill="none" stroke="#EDA04D" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M16 4 C29 -2, 31 -14, 21 -17" fill="none" stroke={INK} strokeWidth={SW_OUT} strokeLinecap="round" />
      <path d="M-21 5 C-22 -7, -6 -12, 6 -10 C19 -8, 24 2, 20 10 C15 17, -14 17, -21 5 Z" fill="#EDA04D" stroke={INK} strokeWidth={SW_OUT} />
      <path d="M-1 -9 Q3 -2 1 5 M7 -8 Q11 -1 9 6" fill="none" stroke="#BC6A1E" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="-12" cy="13" rx="5.2" ry="3" fill="#FAF6EE" stroke={INK} strokeWidth="1.5" />
      <ellipse cx="-1" cy="14" rx="5.2" ry="3" fill="#FAF6EE" stroke={INK} strokeWidth="1.5" />
      <path d="M-24 -6 C-25 -17, -18 -21, -11 -21 C-3 -21, 1 -15, 0 -6 C-1 2, -8 5, -13 5 C-20 5, -24 1, -24 -6 Z" fill="#EDA04D" stroke={INK} strokeWidth={SW_OUT} />
      <polygon points="-23,-15 -20,-26 -13,-18" fill="#EDA04D" stroke={INK} strokeWidth={SW_OUT} />
      <polygon points="-11,-18 -4,-26 -1,-15" fill="#EDA04D" stroke={INK} strokeWidth={SW_OUT} />
      <polygon points="-20,-18 -18,-22 -15,-18" fill="#F5B8AF" />
      {visor ? (
        <rect x="-23" y="-12" width="21" height="6.5" rx="2.5" fill="#7DE3C8" stroke={INK} strokeWidth="1.6" />
      ) : (
        <g>
          <rect x="-23" y="-12" width="9" height="6" rx="2.2" fill="#233647" />
          <rect x="-12" y="-12" width="9" height="6" rx="2.2" fill="#233647" />
          <line x1="-14" y1="-9" x2="-12" y2="-9" stroke="#233647" strokeWidth="1.8" />
          <line x1="-21" y1="-10.5" x2="-18" y2="-10.5" stroke="#FFF" strokeWidth="1" opacity="0.7" />
        </g>
      )}
      <path d="M-15 -3 Q-13 -1 -11 -3" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
      {helmet ? (
        <circle cx="-12" cy="-8" r="18.5" fill="rgba(186,230,253,0.28)" stroke="#4DA5D1" strokeWidth="1.8" />
      ) : null}
      {startled ? (
        <text x="-28" y="-22" fill="#C93A32" fontSize="11" fontWeight="900">
          !
        </text>
      ) : (
        <text x="5" y="-16" fill="#168067" fontSize="9.5" fontWeight="900" opacity="0.8">
          ♪
        </text>
      )}
    </g>
  );
}

/** 3/4 等距地面吉祥物（AI 时代为快递机器狗，低现金/序幕为成对人字拖 + 泡面 + 红章催缴单） */
function IsoFloorMascot({ isAiEra }: { isAiEra: boolean }): JSX.Element {
  if (!isAiEra) {
    return (
      <g transform="scale(0.94)">
        <ellipse cx="2" cy="2" rx="30" ry="11" fill="rgba(28,44,59,0.14)" />
        {/* 成对斜放绿人字居家拖鞋 */}
        <g transform="translate(-22, 3) rotate(-26)">
          <ellipse cx="0" cy="0" rx="9" ry="4.4" fill="#6BB69C" stroke={INK} strokeWidth="1.65" />
          <path d="M-3 -3.5 Q2 0 -3 3.5" fill="none" stroke="#FAFBF8" strokeWidth="2.2" strokeLinecap="round" />
        </g>
        <g transform="translate(-14, 9) rotate(-18)">
          <ellipse cx="0" cy="0" rx="8.5" ry="4.2" fill="#6BB69C" stroke={INK} strokeWidth="1.65" />
          <path d="M-3 -3.2 Q2 0 -3 3.2" fill="none" stroke="#FAFBF8" strokeWidth="2.2" strokeLinecap="round" />
        </g>
        {/* 3/4 圆柱泡面桶 + 木筷 + 红边催缴账单 */}
        <path d="M-8 -22 L-5 0 C-5 4, 11 4, 11 0 L14 -22 Z" fill="#C93A32" stroke={INK} strokeWidth={SW_OUT} />
        <ellipse cx="3" cy="-22" rx="11" ry="4.5" fill="#FAFBF8" stroke={INK} strokeWidth="1.65" />
        <line x1="-1" y1="-23" x2="12" y2="-36" stroke="#C89E68" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="5" y1="-23" x2="17" y2="-34" stroke="#C89E68" strokeWidth="2.2" strokeLinecap="round" />
        <polygon points="12,-5 27,-12 36,-6 21,1" fill="#FAFBF8" stroke="#C93A32" strokeWidth="1.5" />
        <line x1="17" y1="-5" x2="27" y2="-9" stroke="#C93A32" strokeWidth="1.4" />
        <line x1="19" y1="-2" x2="28" y2="-6" stroke="#7A8E9C" strokeWidth="1.2" />
      </g>
    );
  }

  return (
    <g transform="scale(0.94)">
      <ellipse cx="2" cy="3" rx="24" ry="10" fill="rgba(28,44,59,0.15)" />
      <path d="M-12 -14 L-16 -5 L-13 2 M6 -20 L10 -12 L8 -5" fill="none" stroke="#4D6272" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <polygon points="-20,-24 4,-36 22,-27 -2,-15" fill="#F0BD4F" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
      <polygon points="-20,-24 -2,-15 -2,-4 -20,-13" fill="#DE9D24" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
      <polygon points="-2,-15 22,-27 22,-16 -2,-4" fill="#C98618" stroke={INK} strokeWidth={SW_OUT} strokeLinejoin="round" />
      <polygon points="-14,-31 0,-38 11,-32 -3,-25" fill="#E4CCA6" stroke={INK} strokeWidth="1.65" strokeLinejoin="round" />
      <polygon points="-14,-31 -3,-25 -3,-18 -14,-24" fill="#D2B284" stroke={INK} strokeWidth="1.65" />
      <polygon points="-3,-25 11,-32 11,-25 -3,-18" fill="#BD9B6B" stroke={INK} strokeWidth="1.65" />
      <path d="M-6 -10 L-10 -1 L-7 6 M14 -16 L18 -7 L16 0" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <polygon points="14,-33 26,-39 32,-35 20,-29" fill="#324B5E" stroke={INK} strokeWidth="1.65" />
      <polygon points="14,-33 20,-29 20,-19 14,-23" fill="#233746" stroke={INK} strokeWidth="1.65" />
      <polygon points="20,-29 32,-35 32,-25 20,-19" fill="#2A4254" stroke={INK} strokeWidth="1.65" />
      <ellipse cx="26" cy="-27" rx="3.2" ry="2.2" fill="#6FE2C5" />
    </g>
  );
}

/** 6 栖息地左斜墙专属装饰（含老宅红砖辣椒 / 县城宜睡撕历 / 一线空调 / 大厂双屏 / 深山草药无信号 / 太空 LEO·420km） */
function IsoTierWallDecor({
  tier,
  hasMechaArc,
}: {
  tier: LivingTierId;
  hasMechaArc: boolean;
}): JSX.Element {
  return (
    <>
      {tier === 'hometown' ? (
        <>
          <line x1="56" y1="126" x2="196" y2="56" stroke="#8C6D52" strokeWidth="1.15" strokeDasharray="14 6" opacity="0.45" />
          <line x1="56" y1="148" x2="196" y2="78" stroke="#8C6D52" strokeWidth="1.15" strokeDasharray="10 8" opacity="0.45" />
          <g transform="translate(152, 76)">
            <line x1="0" y1="-6" x2="0" y2="26" stroke={INK} strokeWidth="1.4" />
            <ellipse cx="-4" cy="4" rx="3.8" ry="7.8" transform="rotate(-18 -4 4)" fill="#C93A32" stroke={INK} strokeWidth="1.3" />
            <ellipse cx="4" cy="13" rx="3.8" ry="7.8" transform="rotate(18 4 13)" fill="#C93A32" stroke={INK} strokeWidth="1.3" />
            <ellipse cx="-2" cy="21" rx="3.4" ry="6.8" fill="#DE5448" stroke={INK} strokeWidth="1.3" />
          </g>
        </>
      ) : tier === 'tier1' ? (
        <g transform="translate(122, 72) skewY(-26)">
          <rect x="0" y="0" width="56" height="20" rx="4" fill="#FAFBF8" stroke={INK} strokeWidth="1.7" />
          <line x1="6" y1="13" x2="50" y2="13" stroke="#5D7485" strokeWidth="1.8" />
          <circle cx="48" cy="6" r="2.2" fill="#168067" />
          <path d="M14 23 Q18 28 14 32 M32 23 Q36 28 32 32" fill="none" stroke="#68AEC9" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      ) : tier === 'cyber_hub' ? (
        <g transform="translate(122, 76) skewY(-26)">
          <rect x="0" y="0" width="29" height="21" rx="2.5" fill="#D5E4DC" stroke={INK} strokeWidth="1.65" />
          <polyline points="4,14 10,8 17,12 25,6" fill="none" stroke="#168067" strokeWidth="1.7" />
          <rect x="33" y="0" width="26" height="21" rx="2.5" fill="#F2E7CE" stroke={INK} strokeWidth="1.65" />
          <line x1="38" y1="8" x2="54" y2="8" stroke="#C98618" strokeWidth="1.8" />
          <line x1="38" y1="14" x2="50" y2="14" stroke={INK} strokeWidth="1.6" />
        </g>
      ) : tier === 'hermit_valley' ? (
        <>
          <line x1="46" y1="136" x2="210" y2="54" stroke="#85785B" strokeWidth="1.3" opacity="0.38" />
          <line x1="46" y1="166" x2="210" y2="84" stroke="#85785B" strokeWidth="1.3" opacity="0.38" />
          <g transform="translate(120, 76) skewY(-26)">
            <rect x="0" y="0" width="54" height="20" rx="3" fill="#EAE5D3" stroke="#5A5342" strokeWidth="1.5" />
            <text x="27" y="13" textAnchor="middle" fill="#463E2E" fontSize="8" fontWeight="900" fontFamily="monospace">
              NO SIGNAL
            </text>
          </g>
          <g transform="translate(184, 62)">
            <path d="M0 -4 L-6 14 M0 -4 L0 17 M0 -4 L7 13" stroke="#3B8253" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="-5" y1="1" x2="5" y2="1" stroke="#C98618" strokeWidth="2.2" />
          </g>
        </>
      ) : tier === 'orbital_sanctuary' ? (
        <g transform="translate(118, 76) skewY(-26)">
          <rect x="0" y="0" width="64" height="22" rx="4" fill="#D8ECF4" stroke="#2B8FB5" strokeWidth="1.7" />
          <text x="32" y="14" textAnchor="middle" fill={INK} fontSize="8.5" fontWeight="900" fontFamily="monospace">
            LEO·420km
          </text>
        </g>
      ) : (
        <g transform="translate(138, 74) skewY(-26)">
          <rect x="0" y="0" width="34" height="30" rx="3" fill="#FAFBF8" stroke={INK} strokeWidth="1.65" />
          <rect x="0" y="0" width="34" height="8.5" rx="2" fill="#C93A32" />
          <text x="17" y="23" textAnchor="middle" fill={INK} fontSize="10.5" fontWeight="900">
            宜睡
          </text>
        </g>
      )}

      {/* 机械改造个人线彩蛋小蓝图贴纸 */}
      {hasMechaArc ? (
        <g transform="translate(178, 56) skewY(-26)">
          <rect x="0" y="0" width="24" height="24" rx="2" fill="#D4E8F2" stroke="#1E668A" strokeWidth="1.3" />
          <circle cx="12" cy="12" r="6" fill="none" stroke="#1E668A" strokeWidth="1.3" />
          <line x1="12" y1="4" x2="12" y2="20" stroke="#1E668A" strokeWidth="1" />
        </g>
      ) : null}
    </>
  );
}

// ============================================================================
// 4. 主组件导出：方案 F · 布局 1 经典窗边懒人窝
// ============================================================================

export function DoodleStage({
  input,
  bodyForm,
  worldRegime,
  anomaly,
  month,
  regimeCtx,
  eventPulse = null,
  className = '',
}: DoodleStageProps): JSX.Element {
  const uid = useId().replace(/:/g, '');
  const tier = input.tier;
  const investStyle = input.investStyle ?? 'deposit';
  const effectiveBodyForm: BodyFormId = bodyForm ?? input.bodyForm ?? 'carbon';
  const effectiveRegime: WorldRegimeId = worldRegime ?? input.worldRegime ?? 'model_wars';
  const effectiveAnomaly = anomaly ?? input.anomaly ?? 0;
  const sleepScore = input.sleepScore ?? 82;
  const cash = input.cash ?? 500_000;
  const initialCash = Math.max(1, input.initialCash ?? 500_000);
  const aiProgress = input.aiProgress ?? 12;
  const mood: StageMood = input.mood ?? 'calm';
  const year = input.year ?? 2026;
  const effectiveMonth = month ?? input.month ?? 12;
  const season = getSeasonFromMonth(effectiveMonth);

  const pose = resolvePose(mood, sleepScore);
  const isAnxious = pose === 'anxious' || eventPulse === 'trauma';
  const isAiEra = effectiveRegime !== 'model_wars' || aiProgress >= 45;
  const showCat = mood !== 'lose' && cash >= 100_000;
  const hasMechaArc = Boolean(
    input.arcs?.mecha ||
      input.arcs?.p_mecha ||
      input.arcs?.p_appliance ||
      effectiveBodyForm === 'cyborg' ||
      effectiveBodyForm === 'appliance',
  );

  const character = resolveDoodleCharacter({
    nickname: input.nickname,
    tier,
    investStyle,
    cash,
  });

  const tp = TIER_PALETTES[tier] ?? TIER_PALETTES.county;
  const effectiveCtx = regimeCtx ?? input.arcs;
  const doubaoRevealed = isDoubaoUprisingRevealed(effectiveRegime, effectiveCtx);
  const cosmicBranch = resolveCosmicBranch(effectiveRegime, effectiveCtx);
  const rm = doubaoRevealed
    ? { sky: '#F4CECE', wallWash: '#F5E5E5', beam: '#D63B3B', moodLabel: '赤警天光' }
    : effectiveRegime === 'w_cosmic' && cosmicBranch === 'buddha'
      ? { sky: '#D2E5E2', wallWash: '#E6F0EE', beam: '#0F766E', moodLabel: '蛇怪青警' }
      : effectiveRegime === 'w_cosmic' && cosmicBranch === 'alien'
        ? { sky: '#D8D0F2', wallWash: '#ECE8F5', beam: '#8B6CE0', moodLabel: '猫神星光' }
        : (REGIME_DAYLIGHT_MOODS[effectiveRegime] ?? REGIME_DAYLIGHT_MOODS.model_wars);
  const formPreset = getBodyForm(effectiveBodyForm);
  const regimePreset = getEffectiveWorldRegime(effectiveRegime, effectiveCtx);

  // 100% 护眼浅纸柔彩（失眠/重创采用温暖赤陶纸晕，绝不拉黑伤眼！）
  const bgOuter = isAnxious ? '#F2E4DF' : '#E3EBE0';
  const wallL = isAnxious ? '#F7EAE5' : (rm.wallWash ?? tp.wall);
  const wallR = isAnxious ? '#F2E0DA' : (rm.wallWash ?? tp.wallR);
  const floorCol = isAnxious ? '#E8D2CA' : tp.floor;
  const beamCol = isAnxious ? '#D4645C' : rm.beam;
  const moodBadgeText = isAnxious ? '● 失眠预警' : `● ${rm.moodLabel}`;

  const dateSeasonStamp = `${formatMonthLabel(year, effectiveMonth)}(${SEASON_CN[season]})`;
  const ariaLabel = `休眠舱等距实景：${tp.short} · ${formPreset.shortName} · ${regimePreset.shortBadge} · ${dateSeasonStamp}`;

  return (
    <div
      className={`relative h-full w-full overflow-hidden select-none ${className}`}
      style={{
        backgroundColor: bgOuter,
        backgroundImage: 'radial-gradient(rgba(76, 99, 115, 0.17) 1.05px, transparent 0)',
        backgroundSize: '11px 11px',
        backgroundPosition: '3px 3px',
      }}
    >
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox="0 0 430 320"
        preserveAspectRatio="xMidYMid meet"
        className="block h-full w-full"
      >
        <defs>
          <clipPath id={`win-${uid}`}>
            <polygon points="236,44 378,115 378,184 236,113" />
          </clipPath>
        </defs>

        {/* 1. 瞬态事件柔光脉冲（外层 div 已满幅铺设护眼孔版网点底纸，确保 2:1 与 16:9 均无缝衔接） */}
        {eventPulse === 'positive' || mood === 'deflation' ? (
          <circle cx="215" cy="160" r="175" fill="#168067" opacity="0.1" />
        ) : eventPulse === 'regime' ? (
          <circle
            cx="215"
            cy="160"
            r="175"
            fill={doubaoRevealed ? '#C93A32' : '#C98618'}
            opacity="0.14"
          />
        ) : null}

        {/* 2. 孔版 4px 专色错位底影（方案 E 灵魂印艺） */}
        <polygon
          points="38,218 215,306 392,218 215,130"
          fill={isAnxious ? '#C93A32' : '#168067'}
          opacity="0.16"
          transform="translate(5, 6)"
        />

        {/* 3. 等距剖面厚边与三面壳体（柔和 1.9px 建筑线，让人物与道具稳居焦点） */}
        <polygon points="38,206 215,294 215,306 38,218" fill="#5D7484" stroke={INK} strokeWidth="1.9" />
        <polygon points="215,294 392,206 392,218 215,306" fill="#889CA9" stroke={INK} strokeWidth="1.9" />
        <polygon points="215,22 38,110 38,206 215,118" fill={wallL} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="215,22 392,110 392,206 215,118" fill={wallR} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="215,118 392,206 215,294 38,206" fill={floorCol} stroke={INK} strokeWidth="2" strokeLinejoin="round" />

        {/* 4. 右斜墙 13 世道巨幅投影窗 + 动态斜射柔光束 */}
        <polygon points="239,47 381,118 381,187 239,116" fill={beamCol} opacity="0.2" />
        <g clipPath={`url(#win-${uid})`}>
          <IsoWindowSky
            regime={effectiveRegime}
            tier={tier}
            anomaly={effectiveAnomaly}
            clipId={`sky-${uid}`}
            doubaoRevealed={doubaoRevealed}
            cosmicBranch={cosmicBranch}
          />
        </g>
        <polygon points="236,44 378,115 378,184 236,113" fill="none" stroke={INK} strokeWidth="2.4" />
        <line x1="307" y1="80" x2="307" y2="149" stroke={INK} strokeWidth="1.6" opacity="0.65" />
        <polygon points="236,113 378,184 248,256 106,185" fill={beamCol} opacity="0.12" />

        {/* 5. 前景孔版编织地毯 */}
        <polygon
          points="104,230 186,189 256,224 174,265"
          fill={tp.rug}
          opacity="0.56"
          stroke="#536875"
          strokeWidth="1.4"
          strokeDasharray="5 3"
        />

        {/* 6. 左墙 6 栖息地装饰 + 动态液位存款输液袋 */}
        <IsoTierWallDecor tier={tier} hasMechaArc={hasMechaArc} />
        <g transform="translate(92, 118)">
          <IsoSavingsIV cashRatio={cash / initialCash} />
        </g>
        <path
          d="M92 142 C92 160, 152 158, 184 154"
          fill="none"
          stroke={cash / initialCash < 0.3 ? '#C93A32' : '#168067'}
          strokeWidth="1.6"
          strokeDasharray="4 3"
        />

        {/* 7. 左侧等距木床头柜 + 4 套真 3/4 理财静物 */}
        <polygon points="72,188 118,165 156,184 110,207" fill="#D5BC94" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
        <polygon points="72,188 110,207 110,232 72,213" fill="#E3CEAA" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
        <polygon points="110,207 156,184 156,209 110,232" fill="#C4A97E" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <line x1="82" y1="205" x2="100" y2="214" stroke={INK} strokeWidth="1.3" opacity="0.6" />
        <circle cx="91" cy="214" r="1.8" fill={INK} />
        <g transform="translate(115, 184)">
          <IsoInvestProp investStyle={investStyle} />
        </g>

        {/* 8. 后右贴墙等距大床（太空舱带青色磁浮光晕）+ 软枕头 + 主角 + 蓬松翻折棉被 + 橘猫 */}
        {tier === 'orbital_sanctuary' ? (
          <ellipse cx="256" cy="214" rx="74" ry="22" fill="#38BDF8" opacity="0.2" />
        ) : null}
        <polygon points="168,154 248,114 346,163 266,203" fill="#E3D2B8" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        <polygon points="168,154 266,203 266,230 168,181" fill="#E3D2B8" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        <polygon points="266,203 346,163 346,190 266,230" fill="#CEB997" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        {tier === 'orbital_sanctuary' ? (
          <line x1="178" y1="172" x2="258" y2="212" stroke="#4DA5D1" strokeWidth="2.2" strokeDasharray="8 5" />
        ) : null}

        {/* 带凹陷阴影的蓬松软枕（泡澡舱直立不绘布枕） */}
        {effectiveBodyForm !== 'vat' ? (
          <>
            <ellipse cx="221" cy="149" rx="35" ry="17" transform="rotate(-25 221 149)" fill="#FFFDF9" stroke={INK} strokeWidth="2" />
            <ellipse cx="222" cy="151" rx="22" ry="9" transform="rotate(-25 222 151)" fill="#E6E1D5" opacity="0.65" />
          </>
        ) : null}

        {/* 常规形态主角绘于被沿内侧，泡澡舱与隐形人绘于上方 */}
        {effectiveBodyForm !== 'vat' && effectiveBodyForm !== 'glitch_ghost' ? (
          <g transform="translate(226, 146)">
            <IsoSleeperHero character={character} bodyForm={effectiveBodyForm} pose={pose} />
          </g>
        ) : null}

        {/* 蓬松柔弧叠皱棉被（带 4px 孔版错位色影 + 翻折白被边） */}
        <path
          d="M196,177 Q234,152 266,142 Q308,158 344,180 Q314,206 276,218 Q232,202 196,177 Z"
          fill={tp.quiltAccent}
          opacity="0.25"
          transform="translate(4, 3)"
        />
        <path
          d="M196,177 Q234,152 266,142 Q308,158 344,180 Q314,206 276,218 Q232,202 196,177 Z"
          fill={tp.quilt}
          stroke={INK}
          strokeWidth={SW_OUT + 0.4}
          strokeLinejoin="round"
        />
        <path
          d="M214,178 Q248,162 278,166 M246,196 Q278,182 312,188"
          fill="none"
          stroke={tp.quiltShadow}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M196,177 Q234,152 266,142 L273,150 Q242,160 205,183 Z"
          fill="#FAFBF8"
          stroke={INK}
          strokeWidth="1.5"
        />

        {effectiveBodyForm === 'vat' || effectiveBodyForm === 'glitch_ghost' ? (
          <g transform="translate(226, 144)">
            <IsoSleeperHero character={character} bodyForm={effectiveBodyForm} pose={pose} />
          </g>
        ) : null}

        {/* 床尾虎斑伴睡橘猫 */}
        {showCat ? (
          <g transform="translate(298, 187)">
            <IsoTabbyCat tier={tier} pose={pose} />
          </g>
        ) : null}

        {/* 9. 前景地毯真 3/4 地面吉祥物 */}
        <g transform="translate(178, 250)">
          <IsoFloorMascot isAiEra={isAiEra} />
        </g>

        {/* 10. 观察窗玻璃斜高光 + 四角光学准星 + 仓号与柔彩气氛徽章 */}
        <polygon points="14,0 50,0 18,320 0,320" fill="#FFF" opacity="0.14" />
        <g stroke="#4C6373" strokeWidth="1.5" fill="none" opacity="0.5">
          <polyline points="12,24 12,12 24,12" />
          <polyline points="406,12 418,12 418,24" />
          <polyline points="12,296 12,308 24,308" />
          <polyline points="406,308 418,308 418,296" />
        </g>
        <rect
          x="18"
          y="15"
          width="66"
          height="23"
          rx="4.5"
          fill="rgba(250,251,248,0.92)"
          stroke="#3A5163"
          strokeWidth="1.3"
        />
        <text x="51" y="30" textAnchor="middle" fill={INK} fontSize="11" fontWeight="900" fontFamily="monospace">
          BAY·04
        </text>
        <rect
          x="320"
          y="15"
          width="94"
          height="23"
          rx="4.5"
          fill={isAnxious ? '#F8DFD9' : 'rgba(250,251,248,0.92)'}
          stroke={isAnxious ? '#C93A32' : '#3A5163'}
          strokeWidth="1.3"
        />
        <text
          x="367"
          y="30"
          textAnchor="middle"
          fill={isAnxious ? '#B3241D' : INK}
          fontSize="10.5"
          fontWeight="900"
        >
          {moodBadgeText}
        </text>
      </svg>
    </div>
  );
}
