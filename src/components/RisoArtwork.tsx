/// <reference types="vite/client" />
import { useId, useState } from 'react';
import type { JSX } from 'react';
import type { EndingId, EventCategory, LivingTierId } from '../types/game';

/**
 * 官方已落盘 `public/assets/art/ending_<id>.webp` 的 12 大结局名画静态清单。
 * 避免对 `/public/` 目录调用 `import.meta.glob` 导致 Vite 重复拷贝双份 WebP 资产与空壳 JS chunk。
 */
const SHIPPED_ENDING_WEBPS: ReadonlySet<EndingId> = new Set<EndingId>([
  'era_survivor',
  'barely_crawled',
  'new_era_tycoon',
  'viral_sleep_myth',
  'non_carbon_ascension',
  'invisible_zero',
  'winter_hermit',
  'cosmic_beacon',
  'bankrupt_screw',
  'burnout_icu',
  'algo_hijack',
  'liquidated_zero',
]);

function resolveHotSwapWebpUrl(_assetName: string): string | null {
  return null;
}

/** 解析 12 大结局的高清新孔版 WebP 路径（供 React 组件与 Canvas 2D 海报共同复用） */
export function resolveEndingWebpUrl(endingId: EndingId): string | null {
  if (SHIPPED_ENDING_WEBPS.has(endingId)) {
    return `./assets/art/ending_${endingId}.webp`;
  }
  return null;
}

// Strict 4-ink Neo-Risograph Spot Palette
const INK = '#142334';
const TEAL = '#168067';
const OCHRE = '#CE8D1C';
const RED = '#CC342D';
const PAPER_WHITE = '#FFFFFF';
const PAPER_TINT = '#DDE6DC';

// Midnight Cyanotype Darkroom Palette (for SimScreen nightMode)
const NIGHT_BG = '#132430';
const NIGHT_DEEP = '#0A151E';
const NIGHT_LINE = '#EAF0E8';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}

// ============================================================================
// 1. BEDROOM STAGE ARTWORK (6 Living Tiers × Daylight Paper / Midnight Cyanotype)
// ============================================================================

export interface RisoStageArtProps {
  tier: LivingTierId;
  mood?: 'calm' | 'anxious' | 'deflation' | 'choice' | 'win' | 'lose';
  deflationStage?: 0 | 1 | 2 | 3;
  nightMode?: boolean;
  className?: string;
}

const STAGE_ALT: Record<LivingTierId, string> = {
  hometown: '老家鹤岗微循环孔版卧室插画：暖气炕头、老电视与飘雪木窗',
  county: '慢活县城孔版卧室插画：木床、蜷睡橘猫、红暖水壶与月牙小城',
  tier1: '一线出租屋冬眠孔版卧室插画：铁架床、隔断墙、高楼夜景与外挂空调',
  cyber_hub: '科技大厂公寓卧舱孔版插画：电脑机柜、三联屏与黑咖啡堆',
  hermit_valley: '断网隐谷深山木屋孔版插画：原木卧榻、雨松木窗与暖炉茶壶',
  orbital_sanctuary: '休眠方舟轨道舱孔版插画：圆舷窗、蓝星弧线与低轨休眠舱',
};

export function RisoStageArt({
  tier,
  mood = 'calm',
  deflationStage = 0,
  nightMode = false,
  className = '',
}: RisoStageArtProps): JSX.Element {
  const uid = sanitizeId(useId());
  const [imgFailed, setImgFailed] = useState(false);

  const webpUrl = !nightMode ? resolveHotSwapWebpUrl(`stage_${tier}`) : null;
  if (webpUrl && !imgFailed) {
    return (
      <img
        src={webpUrl}
        alt={STAGE_ALT[tier]}
        className={className}
        loading="eager"
        decoding="async"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const pTeal = `st-${uid}-teal`;
  const pOchre = `st-${uid}-ochre`;
  const pRed = `st-${uid}-red`;
  const pInk = `st-${uid}-ink`;
  const pHatch = `st-${uid}-hatch`;

  const bg = nightMode ? NIGHT_BG : PAPER_WHITE;
  const line = nightMode ? NIGHT_LINE : INK;
  const lineOp = nightMode ? 0.82 : 1;
  const fillSoft = nightMode ? '#1A3140' : PAPER_TINT;
  const pillowFill = nightMode ? '#DCE6DF' : PAPER_WHITE;
  const windowSky = nightMode ? NIGHT_DEEP : `url(#${pTeal})`;

  const isAnxious = mood === 'anxious' || mood === 'lose';
  const isChoice = mood === 'choice';
  const isDeflation = mood === 'deflation' || deflationStage >= 1;
  const isWin = mood === 'win';

  const renderSleeperFace = (cx: number, cy: number) => (
    <g>
      {/* Head with vintage ink outline */}
      <circle
        cx={cx}
        cy={cy}
        r={14}
        fill={pillowFill}
        stroke={line}
        strokeOpacity={lineOp}
        strokeWidth={2.2}
      />
      {/* Editorial hair silhouette */}
      <path
        d={`M${cx - 14} ${cy - 3} C${cx - 11} ${cy - 17}, ${cx + 10} ${cy - 18}, ${cx + 14} ${cy - 5} C${cx + 7} ${cy - 9}, ${cx - 6} ${cy - 9}, ${cx - 14} ${cy - 3} Z`}
        fill={nightMode ? '#091219' : INK}
      />
      {isAnxious ? (
        <>
          {/* Wide bloodshot insomnia eyes */}
          <circle cx={cx - 4} cy={cy + 1} r={3.2} fill={PAPER_WHITE} stroke={INK} strokeWidth={1.3} />
          <circle cx={cx + 5} cy={cy + 1} r={3.2} fill={PAPER_WHITE} stroke={INK} strokeWidth={1.3} />
          <circle cx={cx - 4} cy={cy + 1} r={1.3} fill={RED} />
          <circle cx={cx + 5} cy={cy + 1} r={1.3} fill={RED} />
          <path d={`M${cx - 3} ${cy + 7} Q${cx + 1} ${cy + 5} ${cx + 5} ${cy + 7}`} fill="none" stroke={INK} strokeWidth={1.4} />
          {/* Sweat / tension sparks */}
          <path d={`M${cx - 18} ${cy - 10} L${cx - 22} ${cy - 14} M${cx + 16} ${cy - 12} L${cx + 21} ${cy - 15}`} stroke={RED} strokeWidth={1.8} strokeLinecap="round" />
        </>
      ) : (
        <>
          {/* Serene sleeping eyelashes */}
          <path d={`M${cx - 7} ${cy + 1} Q${cx - 4} ${cy + 4.5} ${cx - 1} ${cy + 1}`} fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
          <path d={`M${cx + 2} ${cy + 1} Q${cx + 5} ${cy + 4.5} ${cx + 8} ${cy + 1}`} fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
          <circle cx={cx + 7} cy={cy + 5} r={2.3} fill={RED} opacity={0.42} />
        </>
      )}

      {/* Mood ambient motifs */}
      {!isAnxious && !isChoice && (
        <g fill={nightMode ? OCHRE : TEAL} fontFamily="Georgia, serif" fontWeight="700">
          <text x={cx + 14} y={cy - 14} fontSize="11" className="riso-zzz-1">z</text>
          <text x={cx + 22} y={cy - 24} fontSize="13" className="riso-zzz-2">Z</text>
        </g>
      )}
      {isChoice && (
        <g transform={`translate(${cx + 14}, ${cy - 30})`}>
          <circle cx={0} cy={14} r={2.5} fill={OCHRE} />
          <ellipse cx={12} cy={4} rx={13} ry={9} fill={PAPER_WHITE} stroke={INK} strokeWidth={1.6} />
          <path d="M9 1 C9 -2, 15 -2, 15 1.5 C15 3.5, 12 4, 12 6.2" fill="none" stroke={RED} strokeWidth={2} strokeLinecap="round" />
          <circle cx={12} cy={9} r={1.1} fill={RED} />
        </g>
      )}
      {isWin && (
        <ellipse
          cx={cx}
          cy={cy - 19}
          rx={13}
          ry={3.5}
          fill="none"
          stroke={OCHRE}
          strokeWidth={2.2}
        />
      )}
    </g>
  );

  const renderWindowDrones = (x: number, y: number) => {
    if (!isDeflation) return null;
    const count = Math.max(1, deflationStage);
    return (
      <g className="riso-drone">
        <g transform={`translate(${x}, ${y})`}>
          <line x1={-9} y1={-3} x2={9} y2={-3} stroke={nightMode ? NIGHT_LINE : INK} strokeWidth={1.5} />
          <rect x={-5} y={-2} width={10} height={4} rx={2} fill={TEAL} stroke={INK} strokeWidth={1} />
          <rect x={-3} y={3} width={6} height={5} rx={1} fill={OCHRE} stroke={INK} strokeWidth={1} />
        </g>
        {count >= 2 && (
          <g transform={`translate(${x + 34}, ${y + 12}) scale(0.8)`}>
            <line x1={-9} y1={-3} x2={9} y2={-3} stroke={nightMode ? NIGHT_LINE : INK} strokeWidth={1.5} />
            <rect x={-5} y={-2} width={10} height={4} rx={2} fill={OCHRE} stroke={INK} strokeWidth={1} />
            <rect x={-3} y={3} width={6} height={5} rx={1} fill={TEAL} stroke={INK} strokeWidth={1} />
          </g>
        )}
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 400 250"
      className={className}
      role="img"
      aria-label={STAGE_ALT[tier]}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id={pTeal} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="2.2" cy="2.2" r="1.25" fill={TEAL} opacity={nightMode ? 0.42 : 0.3} />
        </pattern>
        <pattern id={pOchre} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="2.8" cy="2.8" r="1.35" fill={OCHRE} opacity={nightMode ? 0.36 : 0.38} />
        </pattern>
        <pattern id={pRed} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="2.2" cy="2.2" r="1.2" fill={RED} opacity={nightMode ? 0.42 : 0.28} />
        </pattern>
        <pattern id={pInk} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.05" fill={line} opacity={nightMode ? 0.16 : 0.2} />
        </pattern>
        <pattern id={pHatch} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="7" stroke={line} strokeWidth="1.1" opacity={nightMode ? 0.16 : 0.18} />
        </pattern>
      </defs>

      {/* Background Ground */}
      <rect width="400" height="250" fill={bg} />

      {/* Subtle architectural baseboard line (keeps grounding consistent across all 4 tiers) */}
      <line
        x1="12"
        y1="216"
        x2="388"
        y2="216"
        stroke={line}
        strokeOpacity={nightMode ? 0.28 : 0.32}
        strokeWidth="1.5"
        strokeDasharray="6 4"
      />

      {/* ================================================================= */}
      {/* TIER 1: HOMETOWN — 鹤岗老家暖气炕头 + 老电视 + 雪窗               */}
      {/* ================================================================= */}
      {(tier === 'hometown' || tier === 'hermit_valley') && (
        <g>
          {/* Snowy wooden lattice window (with riso ink offset plate) */}
          <rect x="28" y="42" width="144" height="96" rx="2" fill={TEAL} opacity={0.22} transform="translate(3,2.5)" />
          <rect x="26" y="40" width="144" height="96" rx="2" fill={windowSky} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          {/* Snow hills & dark northern pines */}
          <path d="M26 136 Q66 112 108 124 T170 116 L170 136 Z" fill={nightMode ? '#223A4A' : PAPER_WHITE} stroke={line} strokeOpacity={0.5} strokeWidth="1.2" />
          <path d="M44 124 L52 94 L60 124 Z M64 122 L73 86 L82 122 Z M136 122 L144 96 L152 122 Z" fill={nightMode ? '#0F2530' : INK} opacity={0.85} />
          {/* Falling snow dots */}
          <g fill={PAPER_WHITE} opacity={nightMode ? 0.8 : 0.95}>
            <circle cx="42" cy="58" r="2.2" />
            <circle cx="72" cy="66" r="1.8" />
            <circle cx="104" cy="54" r="2.5" />
            <circle cx="128" cy="70" r="2" />
            <circle cx="152" cy="58" r="1.8" />
            <circle cx="92" cy="84" r="1.7" />
          </g>
          {/* Traditional winter window paper lattice */}
          <line x1="98" y1="40" x2="98" y2="136" stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
          <line x1="26" y1="88" x2="170" y2="88" stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
          <rect x="26" y="128" width="144" height="8" fill={RED} opacity={0.28} />
          {renderWindowDrones(56, 62)}

          {/* Classic cast-iron radiator (暖气片) with rising cozy warmth waves */}
          <g transform="translate(184, 98)">
            <rect x="0" y="18" width="62" height="36" rx="3" fill={fillSoft} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
            {[8, 17, 26, 35, 44, 53].map((rx) => (
              <line key={rx} x1={rx} y1={21} x2={rx} y2={51} stroke={line} strokeOpacity={0.7} strokeWidth="2.4" strokeLinecap="round" />
            ))}
            <path d="M12 12 Q16 5 12 -2 M31 12 Q35 5 31 -2 M50 12 Q54 5 50 -2" fill="none" stroke={RED} strokeWidth="1.7" strokeLinecap="round" opacity={0.7} className="lamp-glow" />
          </g>

          {/* Hanging garlic / dried chili charm & small wall clock in calm middle */}
          <circle cx="215" cy="58" r="13" fill={PAPER_WHITE} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
          <line x1="215" y1="58" x2="215" y2="50" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="215" y1="58" x2="222" y2="60" stroke={RED} strokeWidth="1.6" strokeLinecap="round" />

          {/* Brick Kang (暖气炕头) + Folded floral-dot quilt stack */}
          <rect x="20" y="176" width="248" height="38" rx="3" fill={OCHRE} opacity={nightMode ? 0.25 : 0.34} transform="translate(2.5, 2)" />
          <rect x="18" y="174" width="248" height="38" rx="3" fill={`url(#${pHatch})`} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          {/* Spare folded blanket stack on kang edge */}
          <rect x="24" y="144" width="38" height="14" rx="3" fill={RED} opacity={0.72} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
          <rect x="22" y="158" width="42" height="16" rx="3" fill={TEAL} opacity={0.7} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
          {/* Pillow */}
          <ellipse cx="90" cy="166" rx="22" ry="11" fill={pillowFill} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
          {renderSleeperFace(92, 156)}

          {/* Thick Northeastern Patterned Quilt (offset riso plate) */}
          <g className="riso-breathe">
            <path
              d="M104 176 C120 140, 206 138, 256 154 C264 157, 266 168, 263 176 Z"
              fill={RED}
              opacity={0.28}
              transform="translate(3,2.5)"
            />
            <path
              d="M104 176 C120 140, 206 138, 256 154 C264 157, 266 168, 263 176 Z"
              fill={`url(#${pRed})`}
              stroke={line}
              strokeOpacity={lineOp}
              strokeWidth="2.2"
            />
            {/* Geometric floral quilt diamonds */}
            <circle cx="148" cy="158" r="6" fill={OCHRE} opacity={0.72} />
            <circle cx="188" cy="156" r="7" fill={TEAL} opacity={0.68} />
            <circle cx="226" cy="163" r="5.5" fill={OCHRE} opacity={0.72} />
            <path d="M134 146 C140 158 140 167 138 176 M174 144 C178 156 179 166 177 176" fill="none" stroke={line} strokeOpacity={0.55} strokeWidth="1.5" />
          </g>

          {/* Vintage CRT TV with rabbit-ear antennas on low wooden cabinet */}
          <g transform="translate(282, 110)">
            {/* Warm glow behind TV */}
            <circle cx="48" cy="36" r="42" fill={`url(#${pOchre})`} className="lamp-glow" />
            {/* Rabbit ears */}
            <line x1="36" y1="14" x2="20" y2="-10" stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="48" y1="14" x2="66" y2="-12" stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="20" cy="-10" r="2.2" fill={RED} />
            <circle cx="66" cy="-12" r="2.2" fill={RED} />
            {/* TV Body */}
            <rect x="8" y="14" width="76" height="54" rx="6" fill={fillSoft} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
            <rect x="15" y="21" width="48" height="40" rx="4" fill={nightMode ? '#143839' : `url(#${pTeal})`} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
            {/* Gentle scanline / static smile */}
            <line x1="20" y1="32" x2="57" y2="32" stroke={OCHRE} strokeWidth="1.5" opacity={0.7} />
            <line x1="20" y1="42" x2="52" y2="42" stroke={OCHRE} strokeWidth="1.5" opacity={0.5} />
            {/* Knobs */}
            <circle cx="72" cy="30" r="4" fill={OCHRE} stroke={INK} strokeWidth="1.3" />
            <circle cx="72" cy="44" r="4" fill={RED} stroke={INK} strokeWidth="1.3" />
            {/* Low Cabinet */}
            <rect x="2" y="68" width="90" height="36" rx="2" fill={OCHRE} opacity={0.28} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
            <line x1="47" y1="68" x2="47" y2="104" stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
            {/* Enamel Mug with steam */}
            <rect x="-10" y="54" width="13" height="14" rx="1.5" fill={PAPER_WHITE} stroke={INK} strokeWidth="1.5" />
            <line x1="-10" y1="57" x2="3" y2="57" stroke={RED} strokeWidth="2" />
          </g>
        </g>
      )}

      {/* ================================================================= */}
      {/* TIER 2: COUNTY — 县城木床 + 蜷猫 + 红暖水壶 + 月牙小城            */}
      {/* ================================================================= */}
      {tier === 'county' && (
        <g>
          {/* Window with misregistered teal plate */}
          <rect x="28" y="38" width="156" height="100" rx="2" fill={TEAL} opacity={0.24} transform="translate(3,2.5)" />
          <rect x="26" y="36" width="156" height="100" rx="2" fill={windowSky} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          {/* Quiet county rooftops */}
          <path
            d="M26 136 L26 102 L52 92 L78 104 L110 88 L140 100 L182 94 L182 136 Z"
            fill={nightMode ? '#070F15' : INK}
            opacity={0.9}
          />
          {/* Warm lit county apartment windows */}
          <rect x="58" y="106" width="6" height="7" fill={OCHRE} />
          <rect x="114" y="99" width="6" height="7" fill={OCHRE} />
          <rect x="126" y="99" width="6" height="7" fill={OCHRE} />
          <rect x="154" y="106" width="6" height="7" fill={OCHRE} opacity={0.7} />
          {/* Crescent Moon */}
          <path d="M150 56 A12 12 0 1 0 164 69 A9.5 9.5 0 1 1 150 56 Z" fill={OCHRE} />
          {/* Window mullions */}
          <line x1="104" y1="36" x2="104" y2="136" stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
          <line x1="26" y1="86" x2="182" y2="86" stroke={line} strokeOpacity={lineOp} strokeWidth="1.5" />
          {renderWindowDrones(54, 58)}

          {/* Classic Red-Topped Wall Calendar (calm middle-right, leaving upper-right clear for stamp) */}
          <rect x="206" y="44" width="40" height="48" rx="2" fill={PAPER_WHITE} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
          <rect x="206" y="44" width="40" height="13" fill={RED} />
          <line x1="215" y1="68" x2="237" y2="68" stroke={INK} strokeWidth="2.2" />
          <line x1="219" y1="78" x2="233" y2="78" stroke={TEAL} strokeWidth="1.8" />

          {/* Bedside Lamp Halo */}
          <circle cx="332" cy="126" r="46" fill={`url(#${pOchre})`} className="lamp-glow" />

          {/* Nightstand + Vintage Red Enamel Thermos + Lamp */}
          <rect x="288" y="160" width="84" height="54" rx="2" fill={fillSoft} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          <line x1="288" y1="183" x2="372" y2="183" stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
          <circle cx="330" cy="171" r="2.5" fill={line} fillOpacity={lineOp} />
          {/* Iconic Vintage Red Thermos (红暖水壶) */}
          <rect x="299" y="124" width="20" height="36" rx="3" fill={RED} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
          <rect x="303" y="116" width="12" height="8" rx="1.5" fill={OCHRE} stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
          <path d="M319 131 C325 131 325 147 319 147" fill="none" stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
          <circle cx="309" cy="142" r="4" fill={OCHRE} opacity={0.85} />
          {/* Warm Bedside Lamp */}
          <path d="M332 136 L364 136 L357 114 L339 114 Z" fill={OCHRE} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
          <line x1="348" y1="136" x2="348" y2="160" stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          <line x1="338" y1="160" x2="358" y2="160" stroke={line} strokeOpacity={lineOp} strokeWidth="2.4" />

          {/* Wooden Bed Frame */}
          <rect x="22" y="182" width="252" height="30" rx="2" fill={OCHRE} opacity={nightMode ? 0.28 : 0.36} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          <rect x="20" y="142" width="14" height="72" rx="2" fill={nightMode ? '#1F3A4D' : INK} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
          {/* Plump Pillow */}
          <ellipse cx="64" cy="169" rx="26" ry="12" fill={pillowFill} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
          {renderSleeperFace(68, 159)}

          {/* Thick Striped Risograph Teal Quilt */}
          <g className="riso-breathe">
            <path
              d="M80 182 C98 144, 198 140, 262 158 C272 161, 274 173, 271 182 Z"
              fill={TEAL}
              opacity={0.34}
              transform="translate(3,2.5)"
            />
            <path
              d="M80 182 C98 144, 198 140, 262 158 C272 161, 274 173, 271 182 Z"
              fill={`url(#${pTeal})`}
              stroke={line}
              strokeOpacity={lineOp}
              strokeWidth="2.3"
            />
            <path d="M122 149 C128 161 129 172 127 182 M170 147 C175 160 177 171 175 182 M214 150 C218 162 219 172 218 182" fill="none" stroke={line} strokeOpacity={0.62} strokeWidth="1.6" />
          </g>

          {/* Plump Curled Sleeping Orange Cat (蜷猫) on Foot of Bed */}
          <g transform="translate(234, 152)">
            <ellipse cx="0" cy="0" rx="19" ry="10.5" fill={OCHRE} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
            <path d="M-15 -5 L-11 -16 L-5 -7 Z" fill={OCHRE} stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
            <path d="M-2 -7 L3 -16 L8 -6 Z" fill={OCHRE} stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
            {/* Tabby stripes */}
            <path d="M4 -8 L2 -2 M10 -6 L8 0" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
            {/* Tucked tail */}
            <path d="M-20 3 Q-31 -4 -20 -10" fill="none" stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M-11 -1 Q-9 1 -7 -1 M-4 -1 Q-2 1 0 -1" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
          </g>
        </g>
      )}

      {/* ================================================================= */}
      {/* TIER 3: TIER1 — 一线隔断出租屋 + 高楼霓虹剪影 + 外挂空调           */}
      {/* ================================================================= */}
      {tier === 'tier1' && (
        <g>
          {/* Tall Urban Rental Sliding Window */}
          <rect x="26" y="34" width="154" height="114" rx="2" fill={TEAL} opacity={0.2} transform="translate(3,2.5)" />
          <rect x="24" y="32" width="154" height="114" rx="2" fill={windowSky} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          {/* Dense Megacity Skyscrapers Silhouette */}
          <g fill={nightMode ? '#060D12' : INK} opacity={0.9}>
            <rect x="30" y="72" width="22" height="74" />
            <rect x="56" y="48" width="26" height="98" />
            <polygon points="69,36 74,48 64,48" />
            <rect x="86" y="64" width="24" height="82" />
            <rect x="114" y="54" width="28" height="92" />
            <rect x="146" y="78" width="26" height="68" />
          </g>
          {/* Neon / office window micro-grid in ochre & cinnabar */}
          <g fill={OCHRE}>
            <rect x="36" y="82" width="4" height="4" />
            <rect x="62" y="60" width="4" height="4" />
            <rect x="70" y="60" width="4" height="4" />
            <rect x="62" y="70" width="4" height="4" />
            <rect x="92" y="76" width="5" height="4" />
            <rect x="120" y="66" width="5" height="4" />
            <rect x="130" y="76" width="5" height="4" />
          </g>
          <rect x="117" y="57" width="22" height="4" fill={RED} opacity={0.85} />
          <rect x="59" y="51" width="20" height="3" fill={TEAL} opacity={0.9} />
          {/* Exterior AC Condenser Unit (外挂空调) bolted outside window ledge */}
          <g transform="translate(130, 114)">
            <rect x="0" y="0" width="44" height="28" rx="2" fill={PAPER_WHITE} stroke={INK} strokeWidth="1.8" />
            <circle cx="15" cy="14" r="9.5" fill={`url(#${pHatch})`} stroke={INK} strokeWidth="1.5" />
            <circle cx="15" cy="14" r="3" fill={INK} />
            <line x1="29" y1="7" x2="39" y2="7" stroke={INK} strokeWidth="1.5" />
            <line x1="29" y1="13" x2="39" y2="13" stroke={INK} strokeWidth="1.5" />
            <line x1="29" y1="19" x2="39" y2="19" stroke={INK} strokeWidth="1.5" />
          </g>
          <line x1="100" y1="32" x2="100" y2="146" stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
          {renderWindowDrones(44, 52)}

          {/* Partition Wall Seam + Hanging Subway Map Poster */}
          <line x1="202" y1="24" x2="202" y2="214" stroke={line} strokeOpacity={0.28} strokeWidth="1.5" strokeDasharray="4 4" />
          <rect x="214" y="46" width="46" height="36" fill={PAPER_WHITE} stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
          <path d="M220 56 L236 56 L246 68 L254 68" fill="none" stroke={RED} strokeWidth="2" />
          <path d="M222 72 L238 62 L254 58" fill="none" stroke={TEAL} strokeWidth="2" />
          <circle cx="236" cy="56" r="2.2" fill={OCHRE} />
          <circle cx="246" cy="68" r="2.2" fill={INK} />

          {/* Narrow Metal Rental Bed Frame (铁架隔断床) */}
          <rect x="20" y="138" width="6" height="78" fill={line} fillOpacity={lineOp} />
          <rect x="262" y="156" width="6" height="60" fill={line} fillOpacity={lineOp} />
          <line x1="20" y1="150" x2="26" y2="150" stroke={line} strokeWidth="2" />
          <rect x="26" y="182" width="236" height="16" fill={fillSoft} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
          {/* Under-bed storage suitcase */}
          <rect x="52" y="198" width="66" height="17" rx="2" fill={OCHRE} opacity={0.45} stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
          <rect x="134" y="198" width="54" height="17" rx="2" fill={TEAL} opacity={0.38} stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />

          {/* Pillow & Sleeper */}
          <ellipse cx="60" cy="171" rx="22" ry="10" fill={pillowFill} stroke={line} strokeOpacity={lineOp} strokeWidth="1.9" />
          {renderSleeperFace(64, 161)}
          {/* Glowing phone propped next to pillow */}
          <rect x="86" y="150" width="9" height="15" rx="1.5" fill={TEAL} stroke={INK} strokeWidth="1.4" transform="rotate(14 90 157)" />

          {/* Rental Quilt */}
          <g className="riso-breathe">
            <path
              d="M78 182 C94 148, 188 144, 256 160 C262 162, 263 174, 260 182 Z"
              fill={OCHRE}
              opacity={0.28}
              transform="translate(2.5, 2)"
            />
            <path
              d="M78 182 C94 148, 188 144, 256 160 C262 162, 263 174, 260 182 Z"
              fill={`url(#${pHatch})`}
              stroke={line}
              strokeOpacity={lineOp}
              strokeWidth="2.2"
            />
            <line x1="126" y1="152" x2="132" y2="182" stroke={TEAL} strokeWidth="2.5" opacity={0.7} />
            <line x1="184" y1="150" x2="188" y2="182" stroke={RED} strokeWidth="2.5" opacity={0.65} />
          </g>

          {/* Collapsible Bedside Stool + Takeout Bag + Iced Americano + Power Strip */}
          <g transform="translate(284, 152)">
            <circle cx="42" cy="-6" r="34" fill={`url(#${pOchre})`} className="lamp-glow" />
            {/* Small clip-on gooseneck lamp */}
            <path d="M58 14 C64 -10 52 -16 42 -12" fill="none" stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
            <polygon points="34,-14 48,-10 43,-2 30,-6" fill={OCHRE} stroke={line} strokeOpacity={lineOp} strokeWidth="1.6" />
            {/* Folding tabletop */}
            <rect x="0" y="14" width="84" height="8" rx="1.5" fill={fillSoft} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
            <line x1="12" y1="22" x2="66" y2="62" stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
            <line x1="72" y1="22" x2="18" y2="62" stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
            {/* Takeout Paper Bag */}
            <polygon points="8,14 12,-14 34,-14 38,14" fill={OCHRE} opacity={0.75} stroke={line} strokeOpacity={lineOp} strokeWidth="1.8" />
            <path d="M18 -14 Q23 -22 28 -14" fill="none" stroke={line} strokeOpacity={lineOp} strokeWidth="1.5" />
            {/* Iced Coffee Cup */}
            <polygon points="44,14 42,-4 56,-4 54,14" fill={PAPER_WHITE} stroke={INK} strokeWidth="1.6" />
            <rect x="43" y="3" width="12" height="10" fill={INK} opacity={0.65} />
            <line x1="49" y1="-4" x2="52" y2="-13" stroke={RED} strokeWidth="1.8" />
          </g>
        </g>
      )}

      {/* ================================================================= */}
      {/* TIER 4/6: CYBER HUB & ORBITAL SANCTUARY — 多屏机房舱 + 满配算力柜 */}
      {/* ================================================================= */}
      {(tier === 'cyber_hub' || tier === 'orbital_sanctuary') && (
        <g>
          {/* Full-Height GPU Compute Server Rack (满配算力柜) on Left */}
          <rect x="20" y="34" width="82" height="178" rx="3" fill={TEAL} opacity={0.2} transform="translate(3,2.5)" />
          <rect x="18" y="32" width="82" height="178" rx="3" fill={nightMode ? '#0D1C26' : INK} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          {/* Stacked GPU Blades with blinking ochre/teal/red LEDs */}
          {[44, 72, 100, 128, 156, 182].map((by, idx) => (
            <g key={by}>
              <rect x="25" y={by} width="68" height="20" rx="2" fill={nightMode ? '#183040' : '#22364A'} stroke={PAPER_WHITE} strokeOpacity={0.32} strokeWidth="1.2" />
              <circle cx="33" cy={by + 10} r="2.6" fill={idx % 3 === 0 ? TEAL : idx % 3 === 1 ? OCHRE : RED} className={idx % 2 === 0 ? 'lamp-glow' : undefined} />
              <circle cx="42" cy={by + 10} r="2.2" fill={idx % 2 === 0 ? OCHRE : TEAL} />
              <line x1="54" y1={by + 7} x2="86" y2={by + 7} stroke={PAPER_WHITE} strokeOpacity={0.45} strokeWidth="1.4" />
              <line x1="54" y1={by + 13} x2="80" y2={by + 13} stroke={PAPER_WHITE} strokeOpacity={0.3} strokeWidth="1.4" />
            </g>
          ))}
          {/* Coiled floor power cables */}
          <path d="M100 198 C114 198, 112 212, 128 210 C142 208, 148 198, 162 202" fill="none" stroke={RED} strokeWidth="2.2" />
          <path d="M100 205 C118 208, 124 218, 146 214" fill="none" stroke={OCHRE} strokeWidth="2" />

          {/* Suspended Triple-Monitor Command Rig (多屏主机) looming over bed */}
          <g transform="translate(116, 42)">
            {/* Monitor Arm */}
            <line x1="54" y1="54" x2="54" y2="86" stroke={line} strokeOpacity={lineOp} strokeWidth="3" />
            {/* Left Screen */}
            <rect x="0" y="10" width="44" height="34" rx="2" fill={nightMode ? '#133238' : `url(#${pTeal})`} stroke={line} strokeOpacity={lineOp} strokeWidth="2" transform="rotate(-6 22 27)" />
            <polyline points="8,32 16,22 24,28 36,16" fill="none" stroke={TEAL} strokeWidth="2" />
            {/* Center Hero Screen */}
            <rect x="46" y="4" width="56" height="40" rx="2" fill={nightMode ? '#1B2D3C' : PAPER_WHITE} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
            <rect x="52" y="11" width="44" height="6" fill={OCHRE} opacity={0.78} />
            <line x1="52" y1="24" x2="88" y2="24" stroke={TEAL} strokeWidth="2" />
            <line x1="52" y1="31" x2="78" y2="31" stroke={RED} strokeWidth="2" />
            <line x1="52" y1="37" x2="84" y2="37" stroke={line} strokeOpacity={0.5} strokeWidth="1.6" />
            {/* Right Screen (stays clear of upper-right stamp zone) */}
            <rect x="106" y="12" width="42" height="32" rx="2" fill={nightMode ? '#2A1D24' : `url(#${pRed})`} stroke={line} strokeOpacity={lineOp} strokeWidth="2" transform="rotate(6 127 28)" />
            <circle cx="127" cy="28" r="7" fill="none" stroke={RED} strokeWidth="2" />
            <line x1="127" y1="28" x2="132" y2="24" stroke={OCHRE} strokeWidth="2" />
          </g>
          {renderWindowDrones(174, 34)}

          {/* High-Tech Reclining Bed / Command Pod (机房床) */}
          <rect x="118" y="176" width="166" height="34" rx="4" fill={fillSoft} stroke={line} strokeOpacity={lineOp} strokeWidth="2.2" />
          <ellipse cx="148" cy="164" rx="22" ry="11" fill={pillowFill} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
          {renderSleeperFace(150, 154)}
          {/* Tiny Emperor Crown / Headset Band */}
          <path d="M138 142 L143 135 L150 140 L157 135 L162 142 Z" fill={OCHRE} stroke={INK} strokeWidth="1.4" />

          {/* Dark Indigo-Teal Command Quilt + Wireless Keyboard on Lap */}
          <g className="riso-breathe">
            <path
              d="M164 176 C178 144, 240 142, 280 156 C285 159, 286 168, 284 176 Z"
              fill={TEAL}
              opacity={0.3}
              transform="translate(2.5,2)"
            />
            <path
              d="M164 176 C178 144, 240 142, 280 156 C285 159, 286 168, 284 176 Z"
              fill={`url(#${pTeal})`}
              stroke={line}
              strokeOpacity={lineOp}
              strokeWidth="2.2"
            />
            {/* Keyboard resting on blanket */}
            <rect x="184" y="146" width="38" height="12" rx="2" fill={PAPER_WHITE} stroke={INK} strokeWidth="1.6" transform="rotate(-8 203 152)" />
            <line x1="190" y1="151" x2="216" y2="148" stroke={INK} strokeWidth="1.5" strokeDasharray="3 2" />
          </g>

          {/* Right Bedside Coffee Tower (咖啡堆) */}
          <g transform="translate(298, 134)">
            <circle cx="42" cy="10" r="38" fill={`url(#${pOchre})`} className="lamp-glow" />
            {/* Side Rack */}
            <rect x="4" y="38" width="78" height="40" rx="2" fill={fillSoft} stroke={line} strokeOpacity={lineOp} strokeWidth="2" />
            <line x1="4" y1="58" x2="82" y2="58" stroke={line} strokeOpacity={lineOp} strokeWidth="1.5" />
            {/* Pyramid of 5 stacked coffee cups */}
            {[
              { x: 12, y: 18, sleeve: RED },
              { x: 32, y: 18, sleeve: TEAL },
              { x: 52, y: 18, sleeve: OCHRE },
              { x: 22, y: -2, sleeve: OCHRE },
              { x: 42, y: -2, sleeve: RED },
            ].map((cup, i) => (
              <g key={i} transform={`translate(${cup.x}, ${cup.y})`}>
                <polygon points="2,20 0,2 16,2 14,20" fill={PAPER_WHITE} stroke={INK} strokeWidth="1.6" />
                <rect x="1" y="8" width="14" height="6" fill={cup.sleeve} />
                <rect x="-1" y="-1" width="18" height="3.5" rx="1" fill={INK} />
              </g>
            ))}
            {/* Steam wisps above tower */}
            <path d="M30 -8 Q34 -16 30 -22 M50 -8 Q54 -16 50 -22" fill="none" stroke={RED} strokeWidth="1.6" strokeLinecap="round" opacity={0.75} />
          </g>
        </g>
      )}

      {/* Optional Lose/Alarm Shake Motif on Bedside Corner */}
      {mood === 'lose' && (
        <g transform="translate(352, 46)" className="riso-alarm-jitter">
          <circle cx="0" cy="0" r="14" fill={RED} stroke={INK} strokeWidth="2" />
          <circle cx="0" cy="0" r="10" fill={PAPER_WHITE} />
          <line x1="0" y1="0" x2="0" y2="-6" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="0" y1="0" x2="5" y2="2" stroke={RED} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M-14 -10 Q-18 -16 -10 -18 M14 -10 Q18 -16 10 -18" fill="none" stroke={RED} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

// ============================================================================
// 2. TWELVE SATIRICAL 4:3 ENDING PLATES (640×480, Pure #FFFFFF Ground, Zero Text)
//    Shared single-source SVG builder powering BOTH React UI & Canvas 2D Poster!
// ============================================================================

const ENDING_ALT: Record<EndingId, string> = {
  era_survivor: '时代躺赢钉子户名画恶搞插画：1号主角踏上枕头堡垒高举弯月被单旗，率领橘猫与小机器人迈向满血新时代',
  barely_crawled: '残血熬到头名画恶搞插画：1号主角穿着绿条纹睡衣瘫在热木桶里攥紧发光金信封，小机器人摇扇回血',
  new_era_tycoon: '新纪元包租公名画恶搞插画：1号主角睡衣外披红丝绒帝王袍，手持金痒痒挠坐镇宝座、脚踩扫地机',
  viral_sleep_myth: '全网睡神红人名画恶搞插画：古典穹顶大厅正中央横摆木床，众先哲与小机器人围观1号主角吹泡熟睡',
  non_carbon_ascension: '告别肉身奇葩永生名画恶搞插画：1号主角云端侧卧伸指，与戴皇冠的复古机械电饭煲插头滋滋接电飞升',
  invisible_zero: '查无此人彻底隐身名画恶搞插画：1号主角与墨镜橘猫立于云海山巅，裤脚化入晨雾避开城市探照灯',
  winter_hermit: '熬穿寒冬隐世神仙名画恶搞插画：青绿雪山扁舟中，1号主角绿眼罩扣斗笠泥炉煮茶垂钓，雪岸冻着碎屏手机',
  cosmic_beacon: '天降好运躺赢奇观名画恶搞插画：1号主角云端抱猫顶土星光环，下方两只小外星人托腮仰望',
  bankrupt_screw: '穷醒拧螺丝名画恶搞插画：1号主角睡衣套牛仔背带裤在厂区捡螺母铜板，身后监工机器人手持空白板',
  burnout_icu: '熬夜进急诊名画恶搞插画：五位白大褂机器人名医严肃围观心电纸，病床上蚊香眼1号主角紧攥手机',
  algo_hijack: '被算法套牢名画恶搞插画：1号主角立于木桥捂脸尖叫，漫天晚霞化作空白红弹窗、响铃闹钟与发光手机',
  liquidated_zero: '炒股爆仓归零名画恶搞插画：红绿K线纸箱螺旋高塔轰然塌方，1号主角穿睡衣捂头震惊、橘猫拎包跑路',
};

function buildEndingDefs(prefix: string, monochrome: boolean): string {
  const cTeal = monochrome ? INK : TEAL;
  const cOchre = monochrome ? INK : OCHRE;
  const cRed = monochrome ? INK : RED;
  return `
  <defs>
    <pattern id="${prefix}-dt" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.7" fill="${cTeal}" opacity="0.32" />
    </pattern>
    <pattern id="${prefix}-do" width="9" height="9" patternUnits="userSpaceOnUse">
      <circle cx="3.5" cy="3.5" r="1.9" fill="${cOchre}" opacity="0.38" />
    </pattern>
    <pattern id="${prefix}-dr" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.65" fill="${cRed}" opacity="0.30" />
    </pattern>
    <pattern id="${prefix}-di" width="7" height="7" patternUnits="userSpaceOnUse">
      <circle cx="2.5" cy="2.5" r="1.45" fill="${INK}" opacity="0.22" />
    </pattern>
    <pattern id="${prefix}-hi" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <line x1="0" y1="0" x2="0" y2="9" stroke="${INK}" stroke-width="1.5" opacity="0.18" />
    </pattern>
  </defs>`;
}

function renderEndingPlateInner(
  endingId: EndingId,
  prefix: string,
  monochrome = false,
): string {
  const dt = `url(#${prefix}-dt)`;
  const doP = `url(#${prefix}-do)`;
  const dr = `url(#${prefix}-dr)`;
  const di = `url(#${prefix}-di)`;
  const hi = `url(#${prefix}-hi)`;

  const cInk = INK;
  const cTeal = monochrome ? INK : TEAL;
  const cOchre = monochrome ? INK : OCHRE;
  const cRed = monochrome ? INK : RED;
  const cTint = monochrome ? '#E4ECE5' : PAPER_TINT;

  let scene = '';

  switch (endingId) {
    // 1. era_survivor (时代躺赢钉子户)
    case 'era_survivor':
      scene = `
        <circle cx="324" cy="222" r="168" fill="${cOchre}" opacity="0.16" />
        <circle cx="320" cy="218" r="168" fill="${doP}" />
        <path d="M124 338 C82 260, 102 128, 206 78" fill="none" stroke="${cTeal}" stroke-width="5" stroke-linecap="round" />
        <path d="M516 338 C558 260, 538 128, 434 78" fill="none" stroke="${cTeal}" stroke-width="5" stroke-linecap="round" />
        <g fill="${cTeal}" stroke="${cInk}" stroke-width="2.2">
          <ellipse cx="110" cy="252" rx="16" ry="8" transform="rotate(-25 110 252)" />
          <ellipse cx="116" cy="194" rx="16" ry="8" transform="rotate(-10 116 194)" />
          <ellipse cx="142" cy="138" rx="15" ry="7.5" transform="rotate(15 142 138)" />
          <ellipse cx="530" cy="252" rx="16" ry="8" transform="rotate(25 530 252)" />
          <ellipse cx="524" cy="194" rx="16" ry="8" transform="rotate(10 524 194)" />
          <ellipse cx="498" cy="138" rx="15" ry="7.5" transform="rotate(-15 498 138)" />
        </g>
        <path d="M144 374 L144 218 A176 164 0 0 1 496 218 L496 374" fill="none" stroke="${cInk}" stroke-width="3.5" stroke-dasharray="10 6" opacity="0.55" />
        <path d="M162 356 C134 356, 128 320, 158 312 C164 286, 206 280, 228 296 C264 276, 368 276, 404 296 C434 282, 474 292, 476 318 C504 324, 498 358, 466 358 Z" fill="${cTeal}" opacity="0.22" transform="translate(5,4)" />
        <path d="M162 356 C134 356, 128 320, 158 312 C164 286, 206 280, 228 296 C264 276, 368 276, 404 296 C434 282, 474 292, 476 318 C504 324, 498 358, 466 358 Z" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.5" />
        <ellipse cx="236" cy="284" rx="44" ry="22" fill="${cTint}" stroke="${cInk}" stroke-width="3" />
        <circle cx="242" cy="264" r="28" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.5" />
        <path d="M214 258 C218 232, 260 228, 270 252 C256 244, 228 244, 214 258 Z" fill="${cInk}" />
        <path d="M227 264 Q233 271 239 264 M246 264 Q252 271 258 264" fill="none" stroke="${cInk}" stroke-width="3" stroke-linecap="round" />
        <path d="M236 276 Q243 282 250 276" fill="none" stroke="${cInk}" stroke-width="2.5" stroke-linecap="round" />
        <circle cx="258" cy="272" r="4.5" fill="${cRed}" opacity="0.45" />
        <ellipse cx="242" cy="222" rx="28" ry="7" fill="none" stroke="${cOchre}" stroke-width="4" />
        <path d="M262 318 C288 250, 396 244, 452 274 C466 282, 468 304, 460 318 Z" fill="${cTeal}" opacity="0.32" transform="translate(5,4)" />
        <path d="M262 318 C288 250, 396 244, 452 274 C466 282, 468 304, 460 318 Z" fill="${dt}" stroke="${cInk}" stroke-width="3.5" />
        <path d="M316 258 C326 278, 326 298, 322 318 M378 256 C386 278, 386 298, 384 318" fill="none" stroke="${cInk}" stroke-width="2.4" />
        <g transform="translate(432, 134)">
          <line x1="36" y1="8" x2="36" y2="-10" stroke="${cInk}" stroke-width="3" />
          <circle cx="36" cy="-14" r="5.5" fill="${cOchre}" stroke="${cInk}" stroke-width="2.2" />
          <rect x="8" y="8" width="56" height="46" rx="14" fill="${cOchre}" opacity="0.86" stroke="${cInk}" stroke-width="3.2" />
          <rect x="16" y="18" width="40" height="22" rx="6" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.2" />
          <path d="M24 29 Q29 24 34 29 M38 29 Q43 24 48 29" fill="none" stroke="${cTeal}" stroke-width="2.6" stroke-linecap="round" />
          <line x1="-26" y1="62" x2="20" y2="62" stroke="${cInk}" stroke-width="3.5" stroke-linecap="round" />
          <path d="M-20 60 A18 18 0 0 1 14 60 Z" fill="${cTint}" stroke="${cInk}" stroke-width="2.6" />
          <circle cx="-3" cy="40" r="3.5" fill="${cOchre}" stroke="${cInk}" stroke-width="2" />
        </g>
        <g transform="translate(154, 126)">
          <circle cx="28" cy="28" r="24" fill="${cTeal}" opacity="0.22" transform="translate(3,3)" />
          <circle cx="28" cy="28" r="24" fill="${PAPER_WHITE}" stroke="${cTeal}" stroke-width="3.2" />
          <polyline points="17,29 25,37 40,19" fill="none" stroke="${cTeal}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
        </g>
        <rect x="184" y="384" width="272" height="26" rx="6" fill="${hi}" stroke="${cInk}" stroke-width="3.2" />
        <circle cx="212" cy="397" r="5" fill="${cTeal}" />
        <circle cx="428" cy="397" r="5" fill="${cOchre}" />
      `;
      break;

    // 2. barely_crawled (残血签收新纪元)
    case 'barely_crawled':
      scene = `
        <rect x="44" y="54" width="552" height="372" rx="14" fill="${dt}" opacity="0.4" />
        <rect x="478" y="88" width="22" height="316" fill="${cInk}" />
        <rect x="132" y="88" width="22" height="316" fill="${cInk}" opacity="0.22" />
        <path d="M148 250 C220 236, 272 280, 326 266" fill="none" stroke="${cRed}" stroke-width="10" stroke-linecap="round" />
        <path d="M484 226 C446 254, 412 246, 380 270" fill="none" stroke="${cRed}" stroke-width="10" stroke-linecap="round" />
        <g transform="translate(394, 62)">
          <path d="M12 52 A48 42 0 0 1 108 52 Z" fill="${cOchre}" opacity="0.88" stroke="${cInk}" stroke-width="3" />
          <line x1="18" y1="52" x2="42" y2="96" stroke="${cInk}" stroke-width="2" />
          <line x1="60" y1="52" x2="60" y2="96" stroke="${cInk}" stroke-width="2" />
          <line x1="102" y1="52" x2="78" y2="96" stroke="${cInk}" stroke-width="2" />
          <rect x="34" y="96" width="52" height="44" rx="4" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.2" />
          <rect x="34" y="96" width="52" height="44" rx="4" fill="${doP}" />
          <path d="M51 108 L60 118 L69 108 M60 118 L60 132 M52 122 L68 122 M52 128 L68 128" fill="none" stroke="${cInk}" stroke-width="3" stroke-linecap="round" />
        </g>
        <g transform="translate(178, 178)">
          <circle cx="-18" cy="176" r="24" fill="${di}" />
          <circle cx="8" cy="186" r="18" fill="${di}" />
          <path d="M44 166 C66 112, 134 94, 198 110 C216 115, 224 142, 206 164 L82 192 Z" fill="${cTeal}" opacity="0.28" transform="translate(5,4)" />
          <path d="M44 166 C66 112, 134 94, 198 110 C216 115, 224 142, 206 164 L82 192 Z" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.5" />
          <line x1="88" y1="122" x2="110" y2="180" stroke="${cTeal}" stroke-width="6" />
          <line x1="126" y1="112" x2="148" y2="172" stroke="${cTeal}" stroke-width="6" />
          <line x1="164" y1="108" x2="184" y2="164" stroke="${cTeal}" stroke-width="6" />
          <rect x="190" y="96" width="28" height="38" rx="6" fill="${cTint}" stroke="${cInk}" stroke-width="3" transform="rotate(20 204 115)" />
          <line x1="196" y1="108" x2="216" y2="114" stroke="${cRed}" stroke-width="2.4" />
          <circle cx="228" cy="86" r="32" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.5" />
          <path d="M200 72 C206 48, 246 46, 256 66 C244 62, 214 62, 200 72 Z" fill="${cInk}" />
          <rect x="218" y="60" width="22" height="10" rx="2" fill="${cOchre}" stroke="${cInk}" stroke-width="1.8" transform="rotate(-8 229 65)" />
          <circle cx="218" cy="88" r="9" fill="${cInk}" opacity="0.24" />
          <circle cx="240" cy="88" r="9" fill="${cInk}" opacity="0.24" />
          <path d="M212 87 L223 89 M234 89 L246 87" stroke="${cInk}" stroke-width="3" stroke-linecap="round" />
          <path d="M222 101 Q230 108 238 100" fill="none" stroke="${cRed}" stroke-width="2.8" stroke-linecap="round" />
          <path d="M188 112 L248 60" stroke="${cInk}" stroke-width="11" stroke-linecap="round" />
          <path d="M188 112 L248 60" stroke="${PAPER_WHITE}" stroke-width="5" stroke-linecap="round" />
          <g transform="translate(18, 122)">
            <rect x="0" y="0" width="44" height="52" rx="4" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" />
            <path d="M22 14 L22 38 M10 26 L34 26" stroke="${cRed}" stroke-width="6" stroke-linecap="round" />
          </g>
        </g>
        <line x1="68" y1="404" x2="572" y2="404" stroke="${cInk}" stroke-width="3.5" stroke-linecap="round" />
        <ellipse cx="116" cy="396" rx="22" ry="9" fill="${cOchre}" stroke="${cInk}" stroke-width="2.6" transform="rotate(-14 116 396)" />
      `;
      break;

    // 3. new_era_tycoon (新纪元包租公)
    case 'new_era_tycoon':
      scene = `
        <polyline points="56,374 166,312 240,334 366,188 438,214 574,78" fill="none" stroke="${cTeal}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="0.35" />
        <polyline points="56,368 166,306 240,328 366,182 438,208 574,72" fill="none" stroke="${cTeal}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <polygon points="574,72 544,76 566,102" fill="${cTeal}" stroke="${cInk}" stroke-width="2.4" />
        <g transform="translate(136, 224)">
          <rect x="14" y="128" width="340" height="56" rx="6" fill="${cOchre}" opacity="0.26" transform="translate(5,4)" />
          <rect x="10" y="124" width="340" height="56" rx="6" fill="${cInk}" stroke="${cInk}" stroke-width="3.2" />
          <circle cx="80" cy="152" r="20" fill="${PAPER_WHITE}" stroke="${cOchre}" stroke-width="3" />
          <circle cx="180" cy="152" r="20" fill="${PAPER_WHITE}" stroke="${cOchre}" stroke-width="3" />
          <circle cx="280" cy="152" r="20" fill="${PAPER_WHITE}" stroke="${cOchre}" stroke-width="3" />
          <path d="M68 152 L92 152 M80 140 L80 164 M168 152 L192 152 M180 140 L180 164 M268 152 L292 152 M280 140 L280 164" stroke="${cInk}" stroke-width="2.4" />
          <rect x="44" y="68" width="272" height="54" rx="6" fill="${cTeal}" stroke="${cInk}" stroke-width="3.2" />
          <circle cx="116" cy="95" r="17" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.5" />
          <circle cx="244" cy="95" r="17" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.5" />
          <rect x="150" y="84" width="60" height="22" rx="3" fill="${cOchre}" stroke="${cInk}" stroke-width="2.2" />
        </g>
        <rect x="184" y="246" width="270" height="42" rx="14" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.5" />
        <rect x="184" y="246" width="270" height="42" rx="14" fill="${doP}" />
        <path d="M242 254 C258 190, 354 188, 396 226 L412 254 Z" fill="${cRed}" opacity="0.28" transform="translate(5,4)" />
        <path d="M242 254 C258 190, 354 188, 396 226 L412 254 Z" fill="${dr}" stroke="${cInk}" stroke-width="3.5" />
        <circle cx="256" cy="186" r="30" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.5" />
        <path d="M228 178 C234 152, 274 150, 286 174 C272 168, 240 168, 228 178 Z" fill="${cInk}" />
        <path d="M232 166 Q244 158 256 164 Q268 158 280 166 L276 176 Q256 172 236 176 Z" fill="${cTeal}" stroke="${cInk}" stroke-width="2.4" />
        <path d="M241 188 Q246 193 251 188 M260 188 Q265 193 270 188" fill="none" stroke="${cInk}" stroke-width="2.8" stroke-linecap="round" />
        <path d="M248 201 Q256 208 266 200" fill="none" stroke="${cInk}" stroke-width="2.8" stroke-linecap="round" />
        <g transform="translate(392, 166)">
          <circle cx="24" cy="24" r="18" fill="none" stroke="${cOchre}" stroke-width="4.5" />
          <g stroke="${cInk}" stroke-width="2.8" fill="${cOchre}">
            <rect x="20" y="42" width="8" height="38" rx="2" />
            <rect x="28" y="64" width="10" height="6" />
            <rect x="28" y="73" width="8" height="5" />
            <g transform="rotate(24 24 42)">
              <rect x="20" y="42" width="7" height="34" rx="2" fill="${cTeal}" />
              <rect x="27" y="64" width="9" height="5" fill="${cTeal}" />
            </g>
            <g transform="rotate(-24 24 42)">
              <rect x="20" y="42" width="7" height="32" rx="2" fill="${cRed}" />
              <rect x="12" y="62" width="8" height="5" fill="${cRed}" />
            </g>
          </g>
        </g>
        <g>
          ${[
            [116, 152, 22],
            [162, 108, 17],
            [496, 146, 24],
            [534, 212, 19],
            [92, 244, 18],
            [518, 344, 22],
          ]
            .map(
              ([cx, cy, r]) => `
            <circle cx="${cx + 3}" cy="${cy + 3}" r="${r}" fill="${cOchre}" opacity="0.32" />
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="${cOchre}" stroke="${cInk}" stroke-width="2.8" />
            <circle cx="${cx}" cy="${cy}" r="${r - 5}" fill="none" stroke="${PAPER_WHITE}" stroke-width="1.6" stroke-dasharray="4 3" />
          `,
            )
            .join('')}
        </g>
      `;
      break;

    // 4. bankrupt_screw (穷醒拧螺丝)
    case 'bankrupt_screw':
      scene = `
        <g transform="translate(132, 134)">
          <path d="M-66 -40 Q-82 -68 -52 -78 M66 -40 Q82 -68 52 -78" fill="none" stroke="${cRed}" stroke-width="5" stroke-linecap="round" />
          <path d="M-82 -24 Q-100 -58 -68 -88 M82 -24 Q100 -58 68 -88" fill="none" stroke="${cRed}" stroke-width="3" stroke-linecap="round" opacity="0.65" />
          <circle cx="-36" cy="-48" r="20" fill="${cOchre}" stroke="${cInk}" stroke-width="3.2" />
          <circle cx="36" cy="-48" r="20" fill="${cOchre}" stroke="${cInk}" stroke-width="3.2" />
          <circle cx="4" cy="4" r="56" fill="${cRed}" opacity="0.28" />
          <circle cx="0" cy="0" r="56" fill="${cRed}" stroke="${cInk}" stroke-width="3.8" />
          <circle cx="0" cy="0" r="42" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.5" />
          <line x1="0" y1="0" x2="0" y2="-26" stroke="${cInk}" stroke-width="4" stroke-linecap="round" />
          <line x1="0" y1="0" x2="22" y2="10" stroke="${cRed}" stroke-width="3.6" stroke-linecap="round" />
          <circle cx="0" cy="0" r="4.5" fill="${cInk}" />
        </g>
        <g transform="translate(124, 316)">
          <ellipse cx="0" cy="0" rx="52" ry="36" fill="${cTint}" stroke="${cInk}" stroke-width="3.2" transform="rotate(165)" />
          <rect x="-14" y="28" width="28" height="7" rx="3" fill="${cInk}" />
          <path d="M0 54 C-18 42, -26 62, -6 66 C-16 74, -2 80, 0 68 C2 80, 16 74, 6 66 C26 62, 18 42, 0 54 Z" fill="${cOchre}" stroke="${cInk}" stroke-width="2.2" />
          <line x1="0" y1="38" x2="0" y2="50" stroke="${cInk}" stroke-width="2" stroke-dasharray="3 3" />
        </g>
        <g transform="translate(264, 186)">
          <path d="M22 106 L74 106 L88 228 L8 228 Z" fill="${cTeal}" opacity="0.28" transform="translate(4,3)" />
          <path d="M22 106 L74 106 L88 228 L8 228 Z" fill="${dt}" stroke="${cInk}" stroke-width="3.4" />
          <line x1="48" y1="106" x2="48" y2="228" stroke="${cInk}" stroke-width="2.4" />
          <circle cx="48" cy="64" r="30" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.5" />
          <path d="M20 56 C26 32, 68 30, 76 54 C62 46, 34 46, 20 56 Z" fill="${cInk}" />
          <circle cx="38" cy="64" r="7" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.4" />
          <circle cx="58" cy="64" r="7" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.4" />
          <circle cx="39" cy="64" r="2.5" fill="${cRed}" />
          <circle cx="59" cy="64" r="2.5" fill="${cRed}" />
          <circle cx="48" cy="80" r="5" fill="none" stroke="${cInk}" stroke-width="2.4" />
          <g transform="translate(76, 134) rotate(-28)">
            <rect x="0" y="0" width="84" height="14" rx="4" fill="${cTint}" stroke="${cInk}" stroke-width="3" />
            <path d="M78 -12 A20 20 0 1 1 78 26 L78 14 L92 14 L92 0 L78 0 Z" fill="${cTint}" stroke="${cInk}" stroke-width="3" />
          </g>
          <g transform="translate(-32, 146)">
            <path d="M12 22 L42 22 L48 56 L6 56 Z" fill="${cRed}" stroke="${cInk}" stroke-width="2.8" />
            <path d="M27 22 L46 -4" stroke="${cInk}" stroke-width="3.2" stroke-linecap="round" />
            <circle cx="48" cy="-8" r="3.5" fill="${cOchre}" />
          </g>
        </g>
        <g transform="translate(440, 128)">
          <rect x="26" y="16" width="66" height="54" rx="16" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <rect x="36" y="30" width="46" height="22" rx="8" fill="${cTeal}" opacity="0.75" stroke="${cInk}" stroke-width="2.2" />
          <circle cx="49" cy="41" r="4" fill="${PAPER_WHITE}" />
          <circle cx="69" cy="41" r="4" fill="${PAPER_WHITE}" />
          <rect x="18" y="80" width="82" height="92" rx="12" fill="${hi}" stroke="${cInk}" stroke-width="3.4" />
          <circle cx="59" cy="116" r="14" fill="${cOchre}" stroke="${cInk}" stroke-width="2.6" />
          <path d="M22 172 L-16 206 L-16 266" fill="none" stroke="${cInk}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M22 172 L-16 206 L-16 266" fill="none" stroke="${PAPER_WHITE}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="-16" cy="206" r="11" fill="${cOchre}" stroke="${cInk}" stroke-width="2.8" />
          <rect x="14" y="198" width="94" height="14" rx="3" fill="${cOchre}" stroke="${cInk}" stroke-width="3" />
          <line x1="28" y1="212" x2="22" y2="286" stroke="${cInk}" stroke-width="4" />
          <line x1="94" y1="212" x2="100" y2="286" stroke="${cInk}" stroke-width="4" />
        </g>
        <line x1="48" y1="418" x2="592" y2="418" stroke="${cInk}" stroke-width="3.5" />
      `;
      break;

    // 5. burnout_icu (赛博急诊室)
    case 'burnout_icu':
      scene = `
        <rect x="36" y="34" width="126" height="408" fill="${cTeal}" opacity="0.16" transform="translate(5,4)" />
        <rect x="32" y="30" width="126" height="408" fill="${dt}" stroke="${cInk}" stroke-width="3.2" />
        <line x1="74" y1="30" x2="74" y2="438" stroke="${cInk}" stroke-width="1.8" opacity="0.45" />
        <line x1="116" y1="30" x2="116" y2="438" stroke="${cInk}" stroke-width="1.8" opacity="0.45" />
        <line x1="552" y1="62" x2="552" y2="424" stroke="${cInk}" stroke-width="4.5" />
        <line x1="522" y1="62" x2="580" y2="62" stroke="${cInk}" stroke-width="4.5" stroke-linecap="round" />
        <line x1="516" y1="424" x2="588" y2="424" stroke="${cInk}" stroke-width="4.5" stroke-linecap="round" />
        <rect x="520" y="84" width="64" height="86" rx="10" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.2" />
        <rect x="524" y="124" width="56" height="42" rx="6" fill="${doP}" />
        <path d="M552 100 L552 134 M535 117 L569 117" stroke="${cRed}" stroke-width="7" stroke-linecap="round" />
        <path d="M524 170 C474 260, 444 252, 396 294" fill="none" stroke="${cRed}" stroke-width="3.5" stroke-dasharray="8 5" />
        <g transform="translate(194, 52)">
          <rect x="4" y="4" width="132" height="92" rx="8" fill="${cRed}" opacity="0.22" />
          <rect x="0" y="0" width="132" height="92" rx="8" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <rect x="10" y="10" width="112" height="62" rx="4" fill="${dr}" stroke="${cInk}" stroke-width="2" />
          <path d="M46 24 L86 58 M86 24 L46 58" stroke="${cRed}" stroke-width="7" stroke-linecap="round" />
        </g>
        <g transform="translate(348, 38)">
          <rect x="4" y="4" width="126" height="84" rx="8" fill="${cOchre}" opacity="0.25" />
          <rect x="0" y="0" width="126" height="84" rx="8" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <rect x="10" y="10" width="106" height="54" rx="4" fill="${doP}" stroke="${cInk}" stroke-width="2" />
          <line x1="22" y1="26" x2="98" y2="26" stroke="${cInk}" stroke-width="4" />
          <line x1="22" y1="40" x2="82" y2="40" stroke="${cRed}" stroke-width="4" />
          <line x1="22" y1="52" x2="92" y2="52" stroke="${cTeal}" stroke-width="4" />
        </g>
        <rect x="176" y="336" width="316" height="84" rx="6" fill="${cTint}" stroke="${cInk}" stroke-width="3.6" />
        <rect x="176" y="256" width="16" height="168" rx="4" fill="${cInk}" />
        <rect x="476" y="294" width="16" height="130" rx="4" fill="${cInk}" />
        <path d="M226 336 C234 268, 336 266, 354 336 Z" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
        <line x1="260" y1="280" x2="256" y2="336" stroke="${cTeal}" stroke-width="6" />
        <line x1="292" y1="274" x2="292" y2="336" stroke="${cTeal}" stroke-width="6" />
        <line x1="322" y1="282" x2="326" y2="336" stroke="${cTeal}" stroke-width="6" />
        <circle cx="294" cy="232" r="38" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.6" />
        <path d="M260 220 C268 190, 320 188, 330 218 C312 210, 276 210, 260 220 Z" fill="${cInk}" />
        <path d="M268 194 L278 172 L294 186 L310 170 L322 194 Z" fill="${cOchre}" stroke="${cInk}" stroke-width="2.6" transform="rotate(-8 294 186)" />
        <circle cx="279" cy="236" r="10.5" fill="${cInk}" opacity="0.24" />
        <circle cx="309" cy="236" r="10.5" fill="${cInk}" opacity="0.24" />
        <circle cx="279" cy="235" r="4.2" fill="${cRed}" />
        <circle cx="309" cy="235" r="4.2" fill="${cRed}" />
        <path d="M284 254 Q294 248 304 254" fill="none" stroke="${cInk}" stroke-width="2.6" />
        <polygon points="266,342 394,342 420,278 294,278" fill="${cInk}" />
        <polygon points="282,334 386,334 406,288 302,288" fill="${cTeal}" opacity="0.65" />
        <line x1="316" y1="304" x2="386" y2="304" stroke="${PAPER_WHITE}" stroke-width="3" />
        <line x1="310" y1="318" x2="366" y2="318" stroke="${cOchre}" stroke-width="3" />
        <g transform="translate(52, 268)">
          <rect x="4" y="4" width="84" height="84" rx="14" fill="${cOchre}" opacity="0.3" />
          <rect x="0" y="0" width="84" height="84" rx="14" fill="${cOchre}" stroke="${cInk}" stroke-width="3.4" />
          <circle cx="28" cy="34" r="6" fill="${cInk}" />
          <circle cx="56" cy="34" r="6" fill="${cInk}" />
          <path d="M28 56 Q42 66 56 56" fill="none" stroke="${cInk}" stroke-width="3.4" stroke-linecap="round" />
          <rect x="88" y="48" width="28" height="26" rx="4" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.8" />
          <path d="M116 54 C124 54 124 68 116 68" fill="none" stroke="${cInk}" stroke-width="2.8" />
          <path d="M98 40 Q104 30 98 20 M108 40 Q114 30 108 20" fill="none" stroke="${cTeal}" stroke-width="2.6" stroke-linecap="round" />
        </g>
      `;
      break;

    // 6. algo_hijack (算法夺舍·心态睡崩)
    case 'algo_hijack':
      scene = `
        <circle cx="320" cy="214" r="192" fill="${dr}" opacity="0.45" />
        <circle cx="320" cy="214" r="144" fill="none" stroke="${cRed}" stroke-width="3.5" stroke-dasharray="14 10" />
        <circle cx="320" cy="214" r="96" fill="none" stroke="${cOchre}" stroke-width="3" stroke-dasharray="8 8" />
        <g transform="translate(66, 86) rotate(-14)">
          <rect x="4" y="4" width="90" height="148" rx="12" fill="${cRed}" opacity="0.26" />
          <rect x="0" y="0" width="90" height="148" rx="12" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <rect x="10" y="16" width="70" height="106" rx="4" fill="${dr}" stroke="${cInk}" stroke-width="2" />
          <polyline points="18,104 36,78 52,86 72,30" fill="none" stroke="${cRed}" stroke-width="4.5" stroke-linecap="round" />
          <circle cx="84" cy="4" r="15" fill="${cRed}" stroke="${cInk}" stroke-width="2.6" />
          <path d="M84 -3 L84 5 M84 9 L84 11" stroke="${PAPER_WHITE}" stroke-width="3.4" stroke-linecap="round" />
        </g>
        <g transform="translate(474, 82) rotate(14)">
          <rect x="4" y="4" width="90" height="148" rx="12" fill="${cOchre}" opacity="0.28" />
          <rect x="0" y="0" width="90" height="148" rx="12" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <rect x="10" y="16" width="70" height="106" rx="4" fill="${doP}" stroke="${cInk}" stroke-width="2" />
          <polygon points="22,68 62,46 62,92 22,74" fill="${cOchre}" stroke="${cInk}" stroke-width="2.6" />
          <circle cx="6" cy="6" r="15" fill="${cRed}" stroke="${cInk}" stroke-width="2.6" />
          <path d="M6 -1 L6 7 M6 11 L6 13" stroke="${PAPER_WHITE}" stroke-width="3.4" stroke-linecap="round" />
        </g>
        <g stroke="${cInk}" stroke-width="2.4">
          <g transform="translate(186, 118) rotate(-22)">
            <rect width="58" height="30" rx="3" fill="${cTeal}" opacity="0.82" />
            <circle cx="29" cy="15" r="8" fill="${PAPER_WHITE}" />
          </g>
          <g transform="translate(392, 92) rotate(18)">
            <rect width="58" height="30" rx="3" fill="${cOchre}" opacity="0.88" />
            <circle cx="29" cy="15" r="8" fill="${PAPER_WHITE}" />
          </g>
          <g transform="translate(278, 52) rotate(-6)">
            <rect width="62" height="32" rx="3" fill="${cRed}" opacity="0.82" />
            <circle cx="31" cy="16" r="8" fill="${PAPER_WHITE}" />
          </g>
        </g>
        <g transform="translate(196, 198)">
          <rect x="-24" y="156" width="296" height="58" rx="8" fill="${cTint}" stroke="${cInk}" stroke-width="3.6" />
          <rect x="6" y="182" width="74" height="22" rx="2" fill="${cTeal}" stroke="${cInk}" stroke-width="2.2" />
          <line x1="16" y1="193" x2="68" y2="193" stroke="${PAPER_WHITE}" stroke-width="2.6" />
          <path d="M44 164 C56 96, 192 96, 204 164 Z" fill="${hi}" stroke="${cInk}" stroke-width="3.6" />
          <path d="M84 58 L68 32 L98 44 L106 16 L124 40 L144 14 L152 44 L182 32 L164 58 Z" fill="${cInk}" />
          <circle cx="124" cy="78" r="38" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.6" />
          <circle cx="109" cy="78" r="10" fill="none" stroke="${cRed}" stroke-width="3" />
          <circle cx="109" cy="78" r="4" fill="${cInk}" />
          <circle cx="139" cy="78" r="10" fill="none" stroke="${cRed}" stroke-width="3" />
          <circle cx="139" cy="78" r="4" fill="${cInk}" />
          <ellipse cx="124" cy="99" rx="9" ry="7" fill="${cRed}" stroke="${cInk}" stroke-width="2.4" />
          <rect x="98" y="114" width="52" height="36" rx="6" fill="${cInk}" />
          <rect x="104" y="120" width="40" height="24" rx="2" fill="${cOchre}" />
        </g>
      `;
      break;

    // 7. liquidated_zero (梦中爆仓归零)
    case 'liquidated_zero':
      scene = `
        <g transform="translate(158, 166)">
          <circle cx="0" cy="0" r="108" fill="${doP}" stroke="${cInk}" stroke-width="3.5" />
          <circle cx="0" cy="0" r="78" fill="none" stroke="${cRed}" stroke-width="14" stroke-dasharray="22 22" />
          <circle cx="0" cy="0" r="36" fill="${cOchre}" stroke="${cInk}" stroke-width="3" />
          <line x1="-108" y1="0" x2="108" y2="0" stroke="${cInk}" stroke-width="2" opacity="0.45" />
          <line x1="0" y1="-108" x2="0" y2="108" stroke="${cInk}" stroke-width="2" opacity="0.45" />
        </g>
        <path d="M44 106 L168 106 L224 148 L292 126 L362 246 L422 224 L548 438 L44 438 Z" fill="${cRed}" opacity="0.16" />
        <polyline points="44,106 168,106 224,148 292,126 362,246 422,224 548,438" fill="none" stroke="${cRed}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="348" y="182" width="28" height="86" fill="${cRed}" stroke="${cInk}" stroke-width="2.8" />
        <line x1="362" y1="158" x2="362" y2="286" stroke="${cInk}" stroke-width="3" />
        <rect x="444" y="264" width="32" height="118" fill="${cRed}" stroke="${cInk}" stroke-width="2.8" />
        <line x1="460" y1="240" x2="460" y2="412" stroke="${cInk}" stroke-width="3" />
        <g transform="translate(268, 224) rotate(34)">
          <rect x="-10" y="64" width="224" height="28" rx="4" fill="${cOchre}" opacity="0.8" stroke="${cInk}" stroke-width="3.4" />
          <rect x="-14" y="18" width="16" height="92" rx="3" fill="${cInk}" />
          <rect x="202" y="38" width="16" height="72" rx="3" fill="${cInk}" />
          <circle cx="48" cy="36" r="28" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <path d="M24 28 C28 6, 66 4, 74 26 C60 20, 36 20, 24 28 Z" fill="${cInk}" />
          <circle cx="40" cy="36" r="4" fill="${cRed}" />
          <circle cx="58" cy="36" r="4" fill="${cRed}" />
          <path d="M40 50 Q49 42 58 50" fill="none" stroke="${cInk}" stroke-width="2.8" />
          <path d="M68 64 C92 32, 152 30, 184 54 L182 64 Z" fill="${cTeal}" opacity="0.72" stroke="${cInk}" stroke-width="3.2" />
        </g>
        <g transform="translate(382, 76) rotate(-22)">
          <ellipse cx="44" cy="24" rx="44" ry="20" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.2" />
          <ellipse cx="44" cy="24" rx="44" ry="20" fill="${dt}" />
        </g>
        <path d="M466 138 C508 118, 558 144, 578 192 C546 210, 502 184, 466 138 Z" fill="${cTeal}" opacity="0.32" stroke="${cInk}" stroke-width="3" />
        <ellipse cx="526" cy="96" rx="22" ry="10" fill="${cOchre}" stroke="${cInk}" stroke-width="2.6" transform="rotate(28 526 96)" />
        <polygon points="562,272 536,326 558,326 540,382 590,312 566,312" fill="${cRed}" stroke="${cInk}" stroke-width="2.8" />
      `;
      break;

    // 8. winter_hermit (熬穿周期的道系隐士)
    case 'winter_hermit':
      scene = `
        <path d="M38 358 L138 198 L244 294 L378 148 L496 274 L602 182 L602 394 L38 394 Z" fill="${dt}" opacity="0.52" />
        <g opacity="0.48" transform="translate(462, 128)">
          <rect x="0" y="24" width="26" height="68" fill="${cInk}" />
          <line x1="13" y1="6" x2="13" y2="24" stroke="${cInk}" stroke-width="2.5" />
          <path d="M36 44 C50 28, 72 44, 56 64 C46 72, 34 62, 36 44 Z" fill="${cRed}" stroke="${cInk}" stroke-width="2" />
        </g>
        <circle cx="448" cy="116" r="46" fill="${cOchre}" opacity="0.3" transform="translate(4,4)" />
        <circle cx="448" cy="116" r="46" fill="${doP}" stroke="${cOchre}" stroke-width="3" />
        <path d="M88 424 C84 314, 96 196, 134 94 C194 82, 266 78, 336 96" fill="none" stroke="${cInk}" stroke-width="18" stroke-linecap="round" />
        <path d="M88 424 C84 314, 96 196, 134 94 C194 82, 266 78, 336 96" fill="none" stroke="${cOchre}" stroke-width="5" stroke-linecap="round" opacity="0.45" />
        <g fill="${cTeal}" stroke="${cInk}" stroke-width="3">
          <ellipse cx="146" cy="84" rx="68" ry="26" />
          <ellipse cx="248" cy="72" rx="76" ry="28" />
          <ellipse cx="338" cy="96" rx="52" ry="22" />
        </g>
        <g transform="translate(292, 114)">
          <line x1="0" y1="-16" x2="0" y2="4" stroke="${cInk}" stroke-width="2.6" />
          <circle cx="0" cy="14" r="11" fill="${cOchre}" stroke="${cInk}" stroke-width="2.6" />
          <circle cx="0" cy="34" r="17" fill="${cOchre}" stroke="${cInk}" stroke-width="2.6" />
          <line x1="-10" y1="22" x2="10" y2="22" stroke="${cRed}" stroke-width="3.5" />
        </g>
        <path d="M114 256 C214 344, 378 344, 488 264" fill="none" stroke="${cInk}" stroke-width="4" />
        <path d="M158 286 C234 346, 364 346, 444 290 C388 364, 218 366, 158 286 Z" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
        <path d="M158 286 C234 346, 364 346, 444 290 C388 364, 218 366, 158 286 Z" fill="${hi}" />
        <circle cx="236" cy="272" r="28" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
        <circle cx="212" cy="252" r="12" fill="${cInk}" />
        <line x1="200" y1="246" x2="226" y2="258" stroke="${cOchre}" stroke-width="3" stroke-linecap="round" />
        <path d="M226 272 Q232 278 238 272 M244 272 Q250 278 256 272" fill="none" stroke="${cInk}" stroke-width="2.8" stroke-linecap="round" />
        <path d="M232 288 Q246 308 262 292" fill="none" stroke="${cInk}" stroke-width="2.4" />
        <path d="M262 308 C288 266, 368 264, 412 294 C368 326, 294 328, 262 308 Z" fill="${cTeal}" opacity="0.34" transform="translate(4,3)" />
        <path d="M262 308 C288 266, 368 264, 412 294 C368 326, 294 328, 262 308 Z" fill="${dt}" stroke="${cInk}" stroke-width="3.2" />
        <path d="M466 424 L482 264 L574 292 L592 424 Z" fill="${hi}" stroke="${cInk}" stroke-width="3.4" />
        <g transform="translate(274, 362)">
          <rect x="0" y="24" width="58" height="36" rx="6" fill="${cTint}" stroke="${cInk}" stroke-width="3" />
          <circle cx="29" cy="44" r="9" fill="${cRed}" />
          <ellipse cx="29" cy="14" rx="22" ry="15" fill="${cOchre}" stroke="${cInk}" stroke-width="3" />
          <path d="M51 12 L64 4" stroke="${cInk}" stroke-width="3.5" stroke-linecap="round" />
          <path d="M7 10 C-4 10 -4 24 7 24" fill="none" stroke="${cInk}" stroke-width="3" />
          <path d="M22 -4 Q28 -16 22 -26 M36 -4 Q42 -16 36 -26" fill="none" stroke="${cTeal}" stroke-width="2.8" stroke-linecap="round" />
        </g>
        <g transform="translate(396, 404)">
          <ellipse cx="0" cy="0" rx="28" ry="15" fill="${cOchre}" stroke="${cInk}" stroke-width="3" />
          <path d="M-20 -8 L-14 -22 L-6 -10 Z M-2 -10 L4 -22 L12 -8 Z" fill="${cOchre}" stroke="${cInk}" stroke-width="2.4" />
          <path d="M-28 4 Q-42 -8 -26 -16" fill="none" stroke="${cInk}" stroke-width="3" stroke-linecap="round" />
        </g>
        <line x1="44" y1="424" x2="596" y2="424" stroke="${cInk}" stroke-width="3.5" stroke-linecap="round" />
      `;
      break;

    // 9. viral_sleep_myth (全网睡神传说：直播聚光灯 + 弹幕气泡围观熟睡床)
    case 'viral_sleep_myth':
      scene = `
        <!-- Dual crisscrossed studio spotlight beams -->
        <polygon points="88,44 268,424 446,424 148,44" fill="${doP}" opacity="0.65" />
        <polygon points="552,44 372,424 194,424 492,44" fill="${dt}" opacity="0.48" />
        <!-- Top studio truss bar + twin spotlight cans -->
        <line x1="44" y1="44" x2="596" y2="44" stroke="${cInk}" stroke-width="5" />
        <g transform="translate(86, 36) rotate(24)">
          <rect x="-16" y="0" width="38" height="28" rx="4" fill="${cInk}" />
          <polygon points="-22,28 28,28 36,42 -30,42" fill="${cOchre}" stroke="${cInk}" stroke-width="2.8" />
        </g>
        <g transform="translate(554, 36) rotate(-24)">
          <rect x="-22" y="0" width="38" height="28" rx="4" fill="${cInk}" />
          <polygon points="-28,28 22,28 30,42 -36,42" fill="${cOchre}" stroke="${cInk}" stroke-width="2.8" />
        </g>
        <!-- Broadcast REC pill + floating camera drone -->
        <g transform="translate(56, 98)">
          <rect x="4" y="4" width="84" height="34" rx="17" fill="${cRed}" opacity="0.22" />
          <rect x="0" y="0" width="84" height="34" rx="17" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" />
          <circle cx="24" cy="17" r="8.5" fill="${cRed}" />
          <line x1="42" y1="12" x2="68" y2="12" stroke="${cInk}" stroke-width="3.2" stroke-linecap="round" />
          <line x1="42" y1="22" x2="60" y2="22" stroke="${cRed}" stroke-width="3.2" stroke-linecap="round" />
        </g>
        <!-- Stylized graphic danmaku comment bubbles (zero text!) -->
        <g>
          <rect x="378" y="84" width="166" height="36" rx="18" fill="${cRed}" opacity="0.2" transform="translate(4,4)" />
          <rect x="378" y="84" width="166" height="36" rx="18" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" />
          <path d="M402 106 C394 96, 404 90, 410 97 C416 90, 426 96, 418 106 L410 113 Z" fill="${cRed}" />
          <line x1="432" y1="97" x2="522" y2="97" stroke="${cInk}" stroke-width="3.5" stroke-linecap="round" />
          <line x1="432" y1="108" x2="496" y2="108" stroke="${cTeal}" stroke-width="3" stroke-linecap="round" />
        </g>
        <g>
          <rect x="64" y="156" width="144" height="34" rx="17" fill="${cTeal}" opacity="0.22" transform="translate(4,4)" />
          <rect x="64" y="156" width="144" height="34" rx="17" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" />
          <circle cx="88" cy="173" r="9" fill="${cOchre}" stroke="${cInk}" stroke-width="2" />
          <line x1="106" y1="168" x2="188" y2="168" stroke="${cInk}" stroke-width="3.2" stroke-linecap="round" />
          <line x1="106" y1="179" x2="166" y2="179" stroke="${cOchre}" stroke-width="3" stroke-linecap="round" />
        </g>
        <g>
          <rect x="444" y="164" width="138" height="34" rx="17" fill="${cOchre}" opacity="0.24" transform="translate(4,4)" />
          <rect x="444" y="164" width="138" height="34" rx="17" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" />
          <polygon points="468,171 472,179 480,180 474,185 476,193 468,189 460,193 462,185 456,180 464,179" fill="${cOchre}" stroke="${cInk}" stroke-width="1.6" />
          <line x1="488" y1="176" x2="562" y2="176" stroke="${cInk}" stroke-width="3.2" stroke-linecap="round" />
          <line x1="488" y1="186" x2="540" y2="186" stroke="${cRed}" stroke-width="3" stroke-linecap="round" />
        </g>
        <!-- Left & right hovering livestream camera drones -->
        <g transform="translate(114, 242)">
          <line x1="-22" y1="-10" x2="22" y2="-10" stroke="${cInk}" stroke-width="3.5" stroke-linecap="round" />
          <rect x="-24" y="-2" width="48" height="32" rx="8" fill="${cTeal}" stroke="${cInk}" stroke-width="3" />
          <circle cx="14" cy="14" r="11" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.8" />
          <circle cx="14" cy="14" r="5" fill="${cRed}" />
        </g>
        <g transform="translate(524, 246)">
          <line x1="-22" y1="-10" x2="22" y2="-10" stroke="${cInk}" stroke-width="3.5" stroke-linecap="round" />
          <rect x="-24" y="-2" width="48" height="32" rx="8" fill="${cOchre}" stroke="${cInk}" stroke-width="3" />
          <circle cx="-14" cy="14" r="11" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.8" />
          <circle cx="-14" cy="14" r="5" fill="${cTeal}" />
        </g>
        <!-- Center Stage Raised Broadcast Pedestal + Serene Sleeper Bed -->
        <ellipse cx="320" cy="406" rx="224" ry="30" fill="${cInk}" opacity="0.14" />
        <ellipse cx="320" cy="396" rx="212" ry="26" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
        <rect x="166" y="330" width="308" height="58" rx="8" fill="${cOchre}" opacity="0.28" transform="translate(5,4)" />
        <rect x="166" y="330" width="308" height="58" rx="8" fill="${hi}" stroke="${cInk}" stroke-width="3.6" />
        <rect x="158" y="256" width="18" height="132" rx="4" fill="${cInk}" />
        <rect x="466" y="286" width="18" height="102" rx="4" fill="${cInk}" />
        <!-- Pillow + Sleeper with Iconic Teal Sleep Mask & Tiny Golden Crown -->
        <ellipse cx="222" cy="316" rx="42" ry="18" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" />
        <circle cx="228" cy="292" r="30" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.5" />
        <path d="M200 282 C206 256, 248 254, 258 278 C244 270, 214 270, 200 282 Z" fill="${cInk}" />
        <path d="M210 256 L218 236 L228 250 L238 236 L246 256 Z" fill="${cOchre}" stroke="${cInk}" stroke-width="2.4" />
        <path d="M204 286 Q216 280 228 286 Q240 280 252 286 L249 298 Q228 293 207 298 Z" fill="${cTeal}" stroke="${cInk}" stroke-width="2.4" />
        <path d="M220 307 Q228 313 236 306" fill="none" stroke="${cRed}" stroke-width="2.6" stroke-linecap="round" />
        <!-- Snore sound waves radiating out blissfully -->
        <path d="M266 260 Q276 248 268 234 M282 254 Q296 238 286 220" fill="none" stroke="${cRed}" stroke-width="3.2" stroke-linecap="round" />
        <!-- Striped Cozy Quilt -->
        <path d="M248 334 C276 266, 396 262, 456 294 C466 302, 468 320, 462 334 Z" fill="${cRed}" opacity="0.28" transform="translate(5,4)" />
        <path d="M248 334 C276 266, 396 262, 456 294 C466 302, 468 320, 462 334 Z" fill="${dr}" stroke="${cInk}" stroke-width="3.5" />
        <path d="M306 276 C316 296, 318 316, 314 334 M368 274 C376 296, 378 316, 374 334" fill="none" stroke="${cInk}" stroke-width="2.4" />
        <!-- Rising viewer hearts along bottom right -->
        <g fill="${cRed}" stroke="${cInk}" stroke-width="2">
          <path d="M518 352 C510 342, 520 335, 526 342 C532 335, 542 342, 534 352 L526 360 Z" />
          <path d="M548 316 C542 308, 550 302, 555 308 C560 302, 568 308, 562 316 L555 322 Z" fill="${cOchre}" />
          <path d="M98 338 C90 328, 100 321, 106 328 C112 321, 122 328, 114 338 L106 346 Z" fill="${cTeal}" />
        </g>
      `;
      break;

    // 10. non_carbon_ascension (非碳基永生体：赛博电饭煲 + 恒温液舱 + 全息投影三重飞升)
    case 'non_carbon_ascension':
      scene = `
        <!-- Sacred geometric ascension halo & halftone aura -->
        <circle cx="324" cy="236" r="184" fill="${cTeal}" opacity="0.14" />
        <circle cx="320" cy="232" r="184" fill="${dt}" />
        <circle cx="320" cy="232" r="154" fill="none" stroke="${cOchre}" stroke-width="3.5" stroke-dasharray="12 8" />
        <circle cx="320" cy="232" r="118" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" />
        <circle cx="320" cy="232" r="108" fill="${doP}" opacity="0.55" />
        <!-- Left Wing: Cylindrical Constant-Temp Nutrient Vat (恒温液舱) -->
        <g transform="translate(64, 152)">
          <rect x="6" y="34" width="114" height="176" rx="18" fill="${cTeal}" opacity="0.22" />
          <rect x="0" y="30" width="114" height="176" rx="18" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <rect x="10" y="54" width="94" height="128" rx="10" fill="${dt}" stroke="${cTeal}" stroke-width="2.4" />
          <rect x="-4" y="18" width="122" height="22" rx="6" fill="${cInk}" />
          <rect x="-4" y="192" width="122" height="24" rx="6" fill="${cInk}" />
          <!-- Floating serene sleeper silhouette inside vat -->
          <circle cx="57" cy="100" r="18" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.6" />
          <path d="M49 101 Q53 105 57 101 M59 101 Q63 105 67 101" fill="none" stroke="${cInk}" stroke-width="2.2" stroke-linecap="round" />
          <path d="M36 154 C38 126, 76 126, 78 154 Z" fill="${cTeal}" opacity="0.7" stroke="${cInk}" stroke-width="2.4" />
          <!-- Rising nutrient bubbles -->
          <circle cx="28" cy="138" r="5" fill="${PAPER_WHITE}" stroke="${cTeal}" stroke-width="2" />
          <circle cx="84" cy="84" r="6.5" fill="${PAPER_WHITE}" stroke="${cTeal}" stroke-width="2" />
          <circle cx="34" cy="76" r="4" fill="${cOchre}" />
        </g>
        <!-- Right Wing: Holographic Digital Twin / Glitch Ghost (全息投影游魂) -->
        <g transform="translate(464, 152)">
          <rect x="0" y="192" width="114" height="24" rx="6" fill="${cInk}" />
          <ellipse cx="57" cy="192" rx="44" ry="9" fill="${cTeal}" stroke="${cInk}" stroke-width="2.4" />
          <!-- Projection beam cone -->
          <polygon points="22,192 92,192 114,34 0,34" fill="${dt}" opacity="0.65" />
          <!-- Offset glitch silhouette -->
          <g transform="translate(6, -3)" opacity="0.42">
            <circle cx="57" cy="88" r="24" fill="none" stroke="${cRed}" stroke-width="3" stroke-dasharray="6 4" />
            <path d="M24 166 C28 118, 86 118, 90 166 Z" fill="none" stroke="${cRed}" stroke-width="3" stroke-dasharray="8 4" />
          </g>
          <circle cx="57" cy="88" r="24" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.2" stroke-dasharray="8 4" />
          <path d="M46 88 Q51 94 56 88 M58 88 Q63 94 68 88" fill="none" stroke="${cTeal}" stroke-width="2.8" stroke-linecap="round" />
          <path d="M24 166 C28 118, 86 118, 90 166 Z" fill="${PAPER_WHITE}" fill-opacity="0.82" stroke="${cInk}" stroke-width="3.2" stroke-dasharray="9 5" />
          <!-- Horizontal scanlines -->
          <line x1="16" y1="62" x2="98" y2="62" stroke="${cTeal}" stroke-width="2" />
          <line x1="12" y1="118" x2="102" y2="118" stroke="${cOchre}" stroke-width="2" />
          <line x1="18" y1="146" x2="96" y2="146" stroke="${cTeal}" stroke-width="2" />
        </g>
        <!-- Center Hero: Enshrined Immortal Cyber Rice Cooker (永生电饭煲) -->
        <g transform="translate(212, 134)">
          <!-- Warm aromatic steam wisps & golden crown halo -->
          <ellipse cx="108" cy="-12" rx="44" ry="10" fill="none" stroke="${cOchre}" stroke-width="4.5" />
          <path d="M84 18 Q74 -2 86 -20 M108 12 Q98 -10 110 -28 M132 18 Q142 -2 130 -20" fill="none" stroke="${cTeal}" stroke-width="3.5" stroke-linecap="round" />
          <!-- Cooker offset print shadow -->
          <rect x="18" y="64" width="188" height="162" rx="28" fill="${cOchre}" opacity="0.28" transform="translate(6,5)" />
          <!-- Domed metallic lid -->
          <path d="M24 90 C30 28, 186 28, 192 90 Z" fill="${cTint}" stroke="${cInk}" stroke-width="3.8" />
          <rect x="86" y="24" width="44" height="16" rx="8" fill="${cInk}" />
          <!-- Main cylindrical cooker chassis -->
          <rect x="14" y="84" width="188" height="142" rx="24" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.8" />
          <rect x="14" y="84" width="188" height="24" fill="${cOchre}" opacity="0.88" stroke="${cInk}" stroke-width="3.2" />
          <!-- Side handles -->
          <path d="M14 106 C-8 106, -8 148, 14 148 M202 106 C224 106, 224 148, 202 148" fill="none" stroke="${cInk}" stroke-width="5.5" stroke-linecap="round" />
          <!-- Blissful sleeping face on digital front panel -->
          <rect x="44" y="124" width="128" height="68" rx="12" fill="${cInk}" />
          <path d="M68 156 Q78 166 88 156 M128 156 Q138 166 148 156" fill="none" stroke="${cOchre}" stroke-width="4.2" stroke-linecap="round" />
          <circle cx="108" cy="172" r="5" fill="${cTeal}" />
          <circle cx="62" cy="166" r="5" fill="${cRed}" opacity="0.7" />
          <circle cx="154" cy="166" r="5" fill="${cRed}" opacity="0.7" />
          <!-- Three glowing indicator LEDs -->
          <circle cx="76" cy="208" r="6" fill="${cTeal}" stroke="${cInk}" stroke-width="2" />
          <circle cx="108" cy="208" r="7.5" fill="${cOchre}" stroke="${cInk}" stroke-width="2" />
          <circle cx="140" cy="208" r="6" fill="${cRed}" stroke="${cInk}" stroke-width="2" />
          <!-- Plug cord curling peacefully -->
          <path d="M108 226 C108 258, 152 254, 158 274" fill="none" stroke="${cInk}" stroke-width="4" stroke-linecap="round" />
        </g>
        <!-- Altar pedestal base -->
        <rect x="82" y="392" width="476" height="26" rx="8" fill="${hi}" stroke="${cInk}" stroke-width="3.4" />
        <line x1="48" y1="428" x2="592" y2="428" stroke="${cInk}" stroke-width="3.4" stroke-linecap="round" />
      `;
      break;

    // 11. invisible_zero (查无此人·零熵隐身人：雷达扫描光束漏过的暗格睡床)
    case 'invisible_zero':
      scene = `
        <!-- Surveillance city hatched background -->
        <rect x="42" y="42" width="556" height="392" rx="12" fill="${hi}" opacity="0.45" />
        <!-- Sweeping red & ochre radar searchlight cones that narrowly miss the bottom-center blind spot! -->
        <polygon points="88,88 308,426 42,426" fill="${dr}" opacity="0.65" />
        <polygon points="88,88 602,216 602,318" fill="${cRed}" opacity="0.16" />
        <polygon points="552,88 332,426 598,426" fill="${doP}" opacity="0.6" />
        <polygon points="552,88 38,220 38,312" fill="${cOchre}" opacity="0.15" />
        <!-- Radar sweep boundary rays -->
        <line x1="88" y1="88" x2="294" y2="394" stroke="${cRed}" stroke-width="3" stroke-dasharray="10 6" />
        <line x1="88" y1="88" x2="596" y2="236" stroke="${cRed}" stroke-width="2.6" stroke-dasharray="8 6" />
        <line x1="552" y1="88" x2="346" y2="394" stroke="${cOchre}" stroke-width="3" stroke-dasharray="10 6" />
        <line x1="552" y1="88" x2="44" y2="236" stroke="${cOchre}" stroke-width="2.6" stroke-dasharray="8 6" />
        <!-- Twin Overhead Surveillance Eye Drones -->
        <g transform="translate(88, 88)">
          <circle cx="0" cy="0" r="34" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <path d="M-24 0 Q0 -20 24 0 Q0 20 -24 0 Z" fill="${dr}" stroke="${cInk}" stroke-width="2.8" />
          <circle cx="4" cy="2" r="9" fill="${cRed}" stroke="${cInk}" stroke-width="2.2" />
          <circle cx="6" cy="0" r="3" fill="${PAPER_WHITE}" />
        </g>
        <g transform="translate(552, 88)">
          <circle cx="0" cy="0" r="34" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <path d="M-24 0 Q0 -20 24 0 Q0 20 -24 0 Z" fill="${doP}" stroke="${cInk}" stroke-width="2.8" />
          <circle cx="-4" cy="2" r="9" fill="${cOchre}" stroke="${cInk}" stroke-width="2.2" />
          <circle cx="-6" cy="0" r="3" fill="${PAPER_WHITE}" />
        </g>
        <!-- Top-center Stealth Slashed-Eye Emblem (查无此人印记) -->
        <g transform="translate(320, 108)">
          <circle cx="4" cy="4" r="44" fill="${cTeal}" opacity="0.2" />
          <circle cx="0" cy="0" r="44" fill="${PAPER_WHITE}" stroke="${cTeal}" stroke-width="3.2" stroke-dasharray="8 5" />
          <path d="M-26 0 Q0 -18 26 0 Q0 18 -26 0 Z" fill="none" stroke="${cInk}" stroke-width="3.2" />
          <circle cx="0" cy="0" r="7" fill="${cTeal}" />
          <line x1="-26" y1="24" x2="26" y2="-24" stroke="${cRed}" stroke-width="4.5" stroke-linecap="round" />
        </g>
        <!-- Secret Blind-Spot Sanctuary Alcove (雷达盲区暗格) -->
        <path d="M168 418 L168 294 C168 242, 472 242, 472 294 L472 418 Z" fill="${PAPER_WHITE}" stroke="${cTeal}" stroke-width="3.6" stroke-dasharray="10 7" />
        <path d="M180 412 L180 300 C180 256, 460 256, 460 300 L460 412 Z" fill="${dt}" opacity="0.42" />
        <!-- Peaceful Dashed-Outline Invisible Sleeper Bed tucked safely inside blind spot -->
        <rect x="206" y="360" width="228" height="44" rx="6" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" stroke-dasharray="8 5" />
        <ellipse cx="248" cy="348" rx="32" ry="14" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2.8" />
        <circle cx="252" cy="328" r="24" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3" stroke-dasharray="6 3" />
        <path d="M240 328 Q245 333 250 328 M255 328 Q260 333 265 328" fill="none" stroke="${cTeal}" stroke-width="2.6" stroke-linecap="round" />
        <path d="M270 362 C292 310, 376 308, 418 334 C424 342, 424 354, 420 362 Z" fill="${PAPER_WHITE}" stroke="${cTeal}" stroke-width="3.2" stroke-dasharray="9 5" />
        <path d="M270 362 C292 310, 376 308, 418 334 C424 342, 424 354, 420 362 Z" fill="${dt}" />
        <!-- Zero-entropy flatline horizon across bottom -->
        <line x1="48" y1="422" x2="592" y2="422" stroke="${cInk}" stroke-width="3.5" stroke-linecap="round" />
      `;
      break;

    // 12. cosmic_beacon (高维低熵灯塔：银河静音光环 + 悬浮莲台 + 外星飞碟光束)
    case 'cosmic_beacon':
      scene = `
        <!-- Deep cosmic halftone night orb + starry dust -->
        <circle cx="320" cy="224" r="196" fill="${di}" opacity="0.45" />
        <circle cx="320" cy="224" r="168" fill="${dt}" opacity="0.45" />
        <!-- Sweeping tilted galactic quiet ring (银河静音环) -->
        <ellipse cx="320" cy="212" rx="258" ry="64" fill="none" stroke="${cOchre}" stroke-width="5" transform="rotate(-14 320 212)" />
        <ellipse cx="320" cy="212" rx="236" ry="52" fill="none" stroke="${cTeal}" stroke-width="2.6" stroke-dasharray="10 8" transform="rotate(-14 320 212)" />
        <!-- Starry graphic sparkles & crescent moons -->
        <g fill="${cOchre}" stroke="${cInk}" stroke-width="1.6">
          <polygon points="108,112 113,124 126,129 113,134 108,146 103,134 90,129 103,124" />
          <polygon points="528,128 532,137 542,141 532,145 528,154 524,145 514,141 524,137" fill="${cTeal}" />
          <circle cx="152" cy="82" r="6" fill="${cRed}" />
          <circle cx="486" cy="92" r="7" fill="${cOchre}" />
          <circle cx="546" cy="284" r="5" fill="${cTeal}" />
          <circle cx="92" cy="296" r="6" fill="${cOchre}" />
        </g>
        <!-- Classic Retro Saucer UFO at Top Casting Gentle Teal Tractor Beam -->
        <polygon points="274,108 366,108 438,342 202,342" fill="${dt}" opacity="0.58" />
        <g transform="translate(320, 84)">
          <path d="M-34 6 A34 28 0 0 1 34 6 Z" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.2" />
          <ellipse cx="3" cy="14" rx="74" ry="18" fill="${cTeal}" opacity="0.3" />
          <ellipse cx="0" cy="10" rx="74" ry="18" fill="${cOchre}" stroke="${cInk}" stroke-width="3.4" />
          <circle cx="-36" cy="11" r="5.5" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2" />
          <circle cx="0" cy="14" r="6" fill="${cRed}" stroke="${cInk}" stroke-width="2" />
          <circle cx="36" cy="11" r="5.5" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2" />
        </g>
        <!-- Concentric Silent Beacon Waves Radiating from Sleeper -->
        <circle cx="320" cy="248" r="88" fill="none" stroke="${cOchre}" stroke-width="3.2" stroke-dasharray="12 8" />
        <circle cx="320" cy="248" r="64" fill="${PAPER_WHITE}" stroke="${cTeal}" stroke-width="3.2" />
        <circle cx="320" cy="248" r="54" fill="${doP}" opacity="0.5" />
        <!-- Serene Cosmic Sleeper Resting on Cloud-Pillow -->
        <circle cx="320" cy="236" r="28" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
        <path d="M292 228 C298 202, 342 200, 348 228 C334 220, 306 220, 292 228 Z" fill="${cInk}" />
        <circle cx="320" cy="202" r="10" fill="${cInk}" />
        <path d="M306 237 Q312 243 318 237 M322 237 Q328 243 334 237" fill="none" stroke="${cInk}" stroke-width="2.8" stroke-linecap="round" />
        <path d="M313 249 Q320 255 327 249" fill="none" stroke="${cTeal}" stroke-width="2.6" stroke-linecap="round" />
        <path d="M276 286 C284 256, 356 256, 364 286 Z" fill="${cTeal}" opacity="0.78" stroke="${cInk}" stroke-width="3.2" />
        <!-- Floating Geometric Lotus Pedestal (悬浮莲台) -->
        <g transform="translate(320, 326)">
          <path d="M-116 14 C-102 -28, -56 -22, -40 16 Z" fill="${cRed}" opacity="0.78" stroke="${cInk}" stroke-width="3" />
          <path d="M116 14 C102 -28, 56 -22, 40 16 Z" fill="${cRed}" opacity="0.78" stroke="${cInk}" stroke-width="3" />
          <path d="M-82 20 C-74 -34, -22 -28, -10 22 Z" fill="${cOchre}" opacity="0.86" stroke="${cInk}" stroke-width="3.2" />
          <path d="M82 20 C74 -34, 22 -28, 10 22 Z" fill="${cOchre}" opacity="0.86" stroke="${cInk}" stroke-width="3.2" />
          <path d="M-44 26 C-34 -38, 34 -38, 44 26 Z" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="3.4" />
          <path d="M-44 26 C-34 -38, 34 -38, 44 26 Z" fill="${doP}" />
          <ellipse cx="0" cy="30" rx="112" ry="16" fill="${cTeal}" stroke="${cInk}" stroke-width="3.2" />
        </g>
        <!-- Orbiting wooden-fish & silent bell silhouettes -->
        <g transform="translate(144, 344)">
          <ellipse cx="0" cy="0" rx="22" ry="16" fill="${cOchre}" stroke="${cInk}" stroke-width="2.8" />
          <line x1="-18" y1="2" x2="10" y2="2" stroke="${cInk}" stroke-width="3.2" stroke-linecap="round" />
          <circle cx="10" cy="2" r="4" fill="${cInk}" />
        </g>
        <g transform="translate(496, 344)">
          <circle cx="0" cy="0" r="18" fill="${cTeal}" stroke="${cInk}" stroke-width="2.8" />
          <circle cx="0" cy="0" r="8" fill="${PAPER_WHITE}" stroke="${cInk}" stroke-width="2" />
        </g>
        <!-- Horizon ripple -->
        <path d="M68 418 Q194 402 320 418 T572 418" fill="none" stroke="${cInk}" stroke-width="3.4" stroke-linecap="round" />
      `;
      break;
  }

  return `${buildEndingDefs(prefix, monochrome)}
  <rect width="640" height="480" fill="${PAPER_WHITE}" />
  <g stroke="${cInk}" stroke-width="1.5" opacity="0.24">
    <path d="M22 34 L22 22 L34 22 M606 22 L618 22 L618 34 M22 446 L22 458 L34 458 M606 458 L618 458 L618 446" fill="none" />
  </g>
  ${scene}`;
}

/**
 * Returns a self-contained standalone 4:3 SVG string (`640×480`, pure `#FFFFFF` ground,
 * zero external refs) for reliable Canvas 2D `globalCompositeOperation = 'multiply'` rendering
 * in `posterCanvas.ts`.
 */
export function getRisoEndingSvgString(endingId: EndingId): string {
  const inner = renderEndingPlateInner(endingId, `riso-${endingId}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">${inner}</svg>`;
}

export interface RisoEndingArtProps {
  endingId: EndingId;
  locked?: boolean;
  eager?: boolean;
  className?: string;
}

export function RisoEndingArt({
  endingId,
  locked = false,
  eager = false,
  className = '',
}: RisoEndingArtProps): JSX.Element {
  const uid = sanitizeId(useId());
  const [imgFailed, setImgFailed] = useState(false);

  if (locked) {
    const pDots = `lk-${uid}-d`;
    const pHatch = `lk-${uid}-h`;
    const inner = renderEndingPlateInner(endingId, `lksrc-${uid}`, true);

    return (
      <svg
        viewBox="0 0 640 480"
        className={className}
        role="img"
        aria-label="未归档结局剪影"
      >
        <defs>
          <pattern id={pDots} width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="1.6" fill={INK} opacity="0.22" />
          </pattern>
          <pattern id={pHatch} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
            <line x1="0" y1="0" x2="0" y2="10" stroke={INK} strokeWidth="1.6" opacity="0.16" />
          </pattern>
        </defs>
        <rect width="640" height="480" fill={PAPER_WHITE} />
        {/* 1-ink deep-indigo proof silhouette so each locked slot is unique & WebKit-safe */}
        <g opacity="0.15" dangerouslySetInnerHTML={{ __html: inner }} />
        <rect x="24" y="24" width="592" height="432" rx="10" fill={`url(#${pDots})`} stroke={INK} strokeWidth="2.5" strokeDasharray="10 8" strokeOpacity="0.42" />
        <rect x="38" y="38" width="564" height="404" rx="6" fill={`url(#${pHatch})`} />
        {/* Center Archival Wax-Seal Keyhole Emblem */}
        <circle cx="324" cy="244" r="64" fill={INK} opacity="0.12" />
        <circle cx="320" cy="240" r="64" fill={PAPER_WHITE} stroke={INK} strokeWidth="3.5" />
        <circle cx="320" cy="240" r="52" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="6 5" opacity="0.6" />
        <circle cx="320" cy="226" r="15" fill={INK} opacity="0.82" />
        <polygon points="311,236 329,236 336,272 304,272" fill={INK} opacity="0.82" />
      </svg>
    );
  }

  const webpUrl = resolveEndingWebpUrl(endingId);
  if (webpUrl && !imgFailed) {
    return (
      <img
        src={webpUrl}
        alt={ENDING_ALT[endingId]}
        width={864}
        height={648}
        className={className}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        decoding="async"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const innerMarkup = renderEndingPlateInner(endingId, `end-${uid}`);
  return (
    <svg
      viewBox="0 0 640 480"
      className={className}
      role="img"
      aria-label={ENDING_ALT[endingId]}
      dangerouslySetInnerHTML={{ __html: innerMarkup }}
    />
  );
}

// ============================================================================
// 3. FIVE 1:1 EVENT CATEGORY BADGES (128×128, Crisp at 48×48px)
// ============================================================================

export interface RisoCategoryBadgeProps {
  category: EventCategory;
  className?: string;
}

const CATEGORY_ALT: Record<EventCategory, string> = {
  finance: '理财与利率波动类别孔版徽章',
  life: '日常休眠生活类别孔版徽章',
  ai_meme: 'AI 整活奇闻类别孔版徽章',
  deflation: 'AI 降价潮类别孔版徽章',
  fomo: '深夜焦虑诱惑类别孔版徽章',
};

export function RisoCategoryBadge({
  category,
  className = '',
}: RisoCategoryBadgeProps): JSX.Element {
  const uid = sanitizeId(useId());
  const [imgFailed, setImgFailed] = useState(false);

  const webpUrl = resolveHotSwapWebpUrl(`cat_${category}`);
  if (webpUrl && !imgFailed) {
    return (
      <img
        src={webpUrl}
        alt={CATEGORY_ALT[category]}
        className={className}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const pOchre = `cb-${uid}-o`;
  const pTeal = `cb-${uid}-t`;
  const pRed = `cb-${uid}-r`;

  return (
    <svg
      viewBox="0 0 128 128"
      className={className}
      role="img"
      aria-label={CATEGORY_ALT[category]}
    >
      <defs>
        <pattern id={pOchre} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1.5" fill={OCHRE} opacity="0.4" />
        </pattern>
        <pattern id={pTeal} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1.5" fill={TEAL} opacity="0.38" />
        </pattern>
        <pattern id={pRed} width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1.5" fill={RED} opacity="0.36" />
        </pattern>
      </defs>

      <rect width="128" height="128" fill={PAPER_WHITE} />

      {/* 1. FINANCE — Stacked Coins & Volatility Arrow */}
      {category === 'finance' && (
        <g>
          <circle cx="67" cy="67" r="46" fill={OCHRE} opacity="0.2" />
          <circle cx="64" cy="64" r="46" fill={`url(#${pOchre})`} />
          {/* Coin Stack */}
          <ellipse cx="52" cy="92" rx="28" ry="10" fill={OCHRE} stroke={INK} strokeWidth="3.2" />
          <rect x="24" y="76" width="56" height="16" fill={OCHRE} />
          <line x1="24" y1="76" x2="24" y2="92" stroke={INK} strokeWidth="3.2" />
          <line x1="80" y1="76" x2="80" y2="92" stroke={INK} strokeWidth="3.2" />
          <ellipse cx="52" cy="76" rx="28" ry="10" fill={PAPER_WHITE} stroke={INK} strokeWidth="3.2" />
          {/* Top Golden Coin */}
          <circle cx="72" cy="52" r="24" fill={OCHRE} opacity="0.32" transform="translate(3,3)" />
          <circle cx="72" cy="52" r="24" fill={OCHRE} stroke={INK} strokeWidth="3.4" />
          <path d="M63 42 L72 52 L81 42 M72 52 L72 64 M64 55 L80 55 M64 61 L80 61" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
          {/* Tiny zigzag market spark */}
          <polyline points="20,44 32,32 42,40 52,24" fill="none" stroke={TEAL} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {/* 2. LIFE — Vintage Red Enamel Thermos + Cozy Crescent Moon */}
      {category === 'life' && (
        <g>
          <circle cx="67" cy="67" r="46" fill={TEAL} opacity="0.16" />
          <circle cx="64" cy="64" r="46" fill={`url(#${pTeal})`} />
          {/* Crescent Moon */}
          <path d="M88 26 A16 16 0 1 0 104 42 A12.5 12.5 0 1 1 88 26 Z" fill={OCHRE} stroke={INK} strokeWidth="2.4" />
          {/* Enamel Red Thermos (offset print) */}
          <rect x="40" y="42" width="40" height="62" rx="6" fill={RED} opacity="0.28" transform="translate(3.5,3)" />
          <rect x="38" y="40" width="40" height="62" rx="6" fill={RED} stroke={INK} strokeWidth="3.4" />
          <rect x="46" y="26" width="24" height="14" rx="3" fill={OCHRE} stroke={INK} strokeWidth="3" />
          <path d="M78 52 C92 52 92 80 78 80" fill="none" stroke={INK} strokeWidth="3.4" />
          {/* Floral emblem on thermos */}
          <circle cx="58" cy="71" r="11" fill={PAPER_WHITE} stroke={INK} strokeWidth="2.2" />
          <circle cx="58" cy="71" r="5" fill={OCHRE} />
        </g>
      )}

      {/* 3. AI_MEME — Quirky Retro CRT Robot Head */}
      {category === 'ai_meme' && (
        <g>
          <circle cx="67" cy="67" r="46" fill={TEAL} opacity="0.2" />
          <circle cx="64" cy="64" r="46" fill={`url(#${pTeal})`} />
          {/* Antenna */}
          <line x1="64" y1="34" x2="64" y2="18" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="64" cy="14" r="6" fill={OCHRE} stroke={INK} strokeWidth="2.8" />
          {/* Robot Chassis */}
          <rect x="26" y="36" width="76" height="64" rx="14" fill={TEAL} opacity="0.28" transform="translate(3.5,3)" />
          <rect x="24" y="34" width="76" height="64" rx="14" fill={PAPER_WHITE} stroke={INK} strokeWidth="3.6" />
          <rect x="34" y="46" width="56" height="36" rx="6" fill={INK} />
          {/* Winking Oscilloscope Eyes */}
          <circle cx="49" cy="64" r="6" fill={OCHRE} />
          <path d="M68 64 Q74 58 80 64" fill="none" stroke={TEAL} strokeWidth="3.6" strokeLinecap="round" />
          {/* Cheek bolts */}
          <rect x="16" y="56" width="8" height="20" rx="3" fill={OCHRE} stroke={INK} strokeWidth="2.6" />
          <rect x="100" y="56" width="8" height="20" rx="3" fill={OCHRE} stroke={INK} strokeWidth="2.6" />
          {/* Smile wave */}
          <path d="M50 90 L74 90" stroke={RED} strokeWidth="3.4" strokeLinecap="round" />
        </g>
      )}

      {/* 4. DEFLATION — Autonomous Delivery Drone + Price Drop Tag */}
      {category === 'deflation' && (
        <g>
          <circle cx="67" cy="67" r="46" fill={TEAL} opacity="0.22" />
          <circle cx="64" cy="64" r="46" fill={`url(#${pTeal})`} />
          {/* Drone Rotor Arms */}
          <line x1="22" y1="36" x2="54" y2="36" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <line x1="74" y1="36" x2="106" y2="36" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <line x1="38" y1="36" x2="46" y2="48" stroke={INK} strokeWidth="3.2" />
          <line x1="90" y1="36" x2="82" y2="48" stroke={INK} strokeWidth="3.2" />
          {/* Drone Body */}
          <rect x="40" y="46" width="48" height="16" rx="8" fill={TEAL} stroke={INK} strokeWidth="3.2" />
          {/* Hanging Delivery Box with Bold Downward Price Arrow */}
          <line x1="52" y1="62" x2="52" y2="72" stroke={INK} strokeWidth="2.6" />
          <line x1="76" y1="62" x2="76" y2="72" stroke={INK} strokeWidth="2.6" />
          <rect x="40" y="72" width="48" height="36" rx="5" fill={OCHRE} opacity="0.3" transform="translate(3,3)" />
          <rect x="38" y="70" width="48" height="36" rx="5" fill={OCHRE} stroke={INK} strokeWidth="3.2" />
          <path d="M62 78 L62 98 M53 90 L62 99 L71 90" fill="none" stroke={INK} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {/* 5. FOMO — Vibrating Midnight Smartphone + Cinnabar Alert Ripples */}
      {category === 'fomo' && (
        <g>
          <circle cx="67" cy="67" r="46" fill={RED} opacity="0.18" />
          <circle cx="64" cy="64" r="46" fill={`url(#${pRed})`} />
          {/* Vibration Shockwaves */}
          <path d="M24 38 Q12 64 24 90 M104 38 Q116 64 104 90" fill="none" stroke={RED} strokeWidth="4" strokeLinecap="round" />
          <path d="M14 48 Q6 64 14 80 M114 48 Q122 64 114 80" fill="none" stroke={RED} strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
          {/* Smartphone Body */}
          <rect x="39" y="24" width="52" height="82" rx="9" fill={RED} opacity="0.25" transform="translate(3.5,3)" />
          <rect x="37" y="22" width="52" height="82" rx="9" fill={PAPER_WHITE} stroke={INK} strokeWidth="3.6" />
          <rect x="44" y="34" width="38" height="54" rx="3" fill={`url(#${pRed})`} stroke={INK} strokeWidth="2" />
          {/* Blaring Notification Circle & Lightning */}
          <circle cx="63" cy="60" r="14" fill={RED} stroke={INK} strokeWidth="2.6" />
          <path d="M63 52 L63 62 M63 67 L63 69" stroke={PAPER_WHITE} strokeWidth="4" strokeLinecap="round" />
          <circle cx="63" cy="96" r="3" fill={INK} />
        </g>
      )}
    </svg>
  );
}
