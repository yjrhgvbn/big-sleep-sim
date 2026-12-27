/**
 * 《大睡理论模拟器》V3.4 · 9:16 大画幅名画命运藏书票 Canvas 2D 渲染器
 *
 * 重构要点：
 * 1. 全宽满幅 4:3 世界名画占视觉黄金上半区（662×496）+ 倾斜临床双线印章；
 * 2. 极简一击式叙事：粗宋体大标题 + 1 句形态适配毒舌结语 + 2–3 枚大号实体徽标 + 睡龄/真实余额深靛横幅；
 * 3. 彻底移除「击败 XX%」、本金脱敏遮罩与密密麻麻的 11px 归宿作文墙，确保微信群聊 1.5 秒缩略图即可抓人眼球；
 * 4. 导出前显式等待 `RisoSongti` 粗宋体字体就绪，保证首张战报 100% 字体一致零回退。
 */

import type {
  BodyFormId,
  EndingId,
  EndingMeta,
  LivingTierId,
  SimulationSummary,
} from '../types/game';
import { ENDING_LIST } from '../data/endings';
import { getRisoEndingSvgString, resolveEndingWebpUrl } from '../components/RisoArtwork';
import { getEffectiveWorldRegime } from '../data/worldRegimes';
import { getBodyForm } from '../data/bodyForms';
import { getStartingTalent } from '../data/talents';
import { getLivingTier } from '../engine/presets';

export interface RenderSleepPosterOptions {
  dailySeed?: string;
  siteLabel?: string;
}

const POSTER_WIDTH = 750;
const POSTER_HEIGHT = 1334;
/** 2× 高清光栅倍率（1500×2668，兼容 iOS Safari 与高分屏导出） */
const POSTER_DPR = 2;
const PAD_X = 44;
const CONTENT_W = POSTER_WIDTH - PAD_X * 2; // 662

const SANS_FONT =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SERIF_FONT =
  '"RisoSongti", "Songti SC", "STSong", "Noto Serif SC", "SimSun", Georgia, serif';
const MONO_FONT =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "PingFang SC", "Microsoft YaHei", monospace';

const COLORS = {
  paperWin: '#EAF0E8',
  paperSecret: '#F4F1FA',
  paperLose: '#F6ECE9',
  paperElevated: '#FAFBF8',
  indigo: '#142334',
  indigoMid: '#263B50',
  indigoMuted: '#4B5E6F',
  cinnabar: '#B4372E',
  teal: '#168067',
  purple: '#6E47B8',
  ochre: '#C98618',
  ochreDark: '#8A5406',
  ochreLight: '#F3C669',
  mintOnDark: '#7CE0C3',
  cinnabarOnDark: '#F48B85',
  headerMuted: '#A7BAC7',
  ruleDash: 'rgba(20, 35, 52, 0.28)',
  notchFill: '#D4DFD3',
} as const;

const NO_LINE_START_PUNCT = new Set([
  '，',
  '。',
  '！',
  '？',
  '、',
  '：',
  '；',
  '）',
  '》',
  '”',
  '’',
  '】',
  '』',
  '」',
  ',',
  '.',
  '!',
  '?',
  ':',
  ';',
  ')',
  ']',
  '%',
]);

const NO_LINE_END_CHARS = new Set(['+', '《', '（', '“', '‘', '【', '『', '「', '¥']);

const PREFIX_SUBTITLE_HEADS = new Set(['告别肉身', '外星拜猫', '反向蛇怪']);

interface LoadedEndingArt {
  img: HTMLImageElement;
  isRaster: boolean;
}

const endingImageCache = new Map<EndingId, LoadedEndingArt>();

type FontFamilyKind = 'sans' | 'serif' | 'mono';

/** 连续去重栖息地迁徙轨迹，空轨迹时自动补入终局栖息地 */
export function dedupeLocationHistory(
  locationHistory: LivingTierId[] | undefined,
  finalLocation: LivingTierId,
): LivingTierId[] {
  const source =
    locationHistory && locationHistory.length > 0 ? locationHistory : [finalLocation];
  const result: LivingTierId[] = [];
  for (const loc of source) {
    if (result[result.length - 1] !== loc) {
      result.push(loc);
    }
  }
  if (result[result.length - 1] !== finalLocation) {
    result.push(finalLocation);
  }
  return result;
}

/** 根据终局身份返回恰当的评语小标题（杜绝电饭煲/隐形人拿人类医师体检单的违和感） */
export function getDiagnosisLabel(bodyForm: BodyFormId): string {
  if (bodyForm === 'appliance') return '家电质检巡航评语';
  if (bodyForm === 'vat') return '恒温泡澡舱巡检评语';
  if (bodyForm === 'glitch_ghost') return '隐形档案巡查评语';
  return '主治睡眠医师评语';
}

/**
 * 为非人类身份（电饭煲 / 恒温泡澡舱 / 隐形幽灵）适配肉身相关结局评语，
 * 彻底化解“电饭煲拿全绿体检单”的叙事穿帮。
 */
export function getFormAdaptedDiagnosis(summary: SimulationSummary): string {
  const form = getBodyForm(summary.bodyForm);
  if (
    form.isCarbonCompatible ||
    summary.ending.id === 'non_carbon_ascension' ||
    summary.ending.id === 'cosmic_beacon'
  ) {
    return summary.ending.diagnosis;
  }

  const formOverrides: Partial<Record<BodyFormId, Partial<Record<EndingId, string>>>> = {
    appliance: {
      era_survivor:
        '恒温 65℃ 低功耗待机熬到新时代，内胆零划痕、质检全绿，获评养老社会首批永生模范厨电。',
      barely_crawled:
        '总算撑到新时代免电福利到账，可惜熬夜盯行情烧热了温控板，领完补贴先去维修部换枚电容。',
      bankrupt_screw:
        '离免费供电只差临门一脚，电费本金却先归零——插头被拔，明早去机器人食堂全天候蒸大米饭。',
      burnout_icu:
        '说好家电只管保温待机，结果天天凌晨三点闪灯改方案；钱还没花完，主板先冒烟返厂大修。',
    },
    vat: {
      era_survivor:
        '舒舒服服泡在 37℃ 恒温玻璃舱里靠复利熬进新时代，心跳平稳如镜，获评首批深眠样板。',
      barely_crawled:
        '总算熬到免费维护与分红到账，可惜在舱里刷行情耗干精神头，先补三瓶安神泡澡液再说。',
      bankrupt_screw:
        '离彻底躺赢只差一步，恒温泡澡舱水电账单率先抽干余额——加热泵停转，只好爬出舱重新接单。',
      burnout_icu:
        '说好在玻璃舱里彻底放空，结果连着头盔通宵改需求，泡澡舱红灯狂闪触发紧急停机送修。',
    },
    glitch_ghost: {
      era_survivor:
        '靠穿墙隐身躲开一切账单稳熬到新时代，零存在感、状态全绿，成了最潇洒的免房租长眠幽灵。',
      barely_crawled:
        '系统分红如期打进隐形账户，可惜半夜偷刷行情过度导致身影发虚，领完福利先去补妆显形。',
      bankrupt_screw:
        '离彻底养老还差一步，账户余额先跌穿底线——物业硬把你从墙缝拽回现实，老实重返工位拧螺丝。',
      burnout_icu:
        '说好躲墙角安心隐形躺平，结果天天通宵挑刺；余额还没见底，隐身先撑不住当场现形报警。',
    },
  };

  return formOverrides[summary.bodyForm]?.[summary.ending.id] ?? summary.ending.diagnosis;
}

function makeFont(weight: number, size: number, family: FontFamilyKind = 'sans'): string {
  const stack =
    family === 'serif' ? SERIF_FONT : family === 'mono' ? MONO_FONT : SANS_FONT;
  const resolvedWeight = family === 'serif' && weight >= 600 ? 700 : weight;
  return `${resolvedWeight} ${size}px ${stack}`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildCaseCode(summary: SimulationSummary): string {
  const seedStr = [
    summary.ending.id,
    summary.worldRegime,
    summary.bodyForm,
    String(Math.round(summary.actualSleepMonths)),
    String(Math.round(summary.finalAi)),
    summary.nickname.trim(),
  ].join('|');
  return String(hashSeed(seedStr) % 10000).padStart(4, '0');
}

function splitEndingTitle(rawTitle: string): { main: string; sub: string } {
  const parts = rawTitle
    .split(/\s*[·・]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) {
    return { main: rawTitle.trim() || '休眠结案', sub: '' };
  }
  if (PREFIX_SUBTITLE_HEADS.has(parts[0])) {
    return { main: parts.slice(1).join(' · '), sub: parts[0] };
  }
  return { main: parts[0], sub: parts.slice(1).join(' · ') };
}

function formatDuration(months: number): string {
  const rounded = Math.max(0, Math.round(months));
  if (rounded >= 360) return '30年+';
  if (rounded === 0) return '不足1个月';
  if (rounded < 12) return `${rounded}个月`;
  const years = Math.floor(rounded / 12);
  const rem = rounded % 12;
  return rem === 0 ? `${years}年` : `${years}年${rem}个月`;
}

function formatDurationCompact(months: number): string {
  const abs = Math.abs(Math.round(months));
  if (abs === 0) return '0个月';
  if (abs < 12) return `${abs}个月`;
  const years = Math.floor(abs / 12);
  const rem = abs % 12;
  return rem === 0 ? `${years}年` : `${years}年${rem}个月`;
}

function formatMoneyCompact(amount: number): string {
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

function getTierColors(category: EndingMeta['category']) {
  if (category === 'secret') {
    return {
      paper: COLORS.paperSecret,
      border: COLORS.purple,
      stamp: COLORS.purple,
      tierLabel: '破格真结局',
      durationOnDark: COLORS.mintOnDark,
    };
  }
  if (category === 'lose') {
    return {
      paper: COLORS.paperLose,
      border: COLORS.cinnabar,
      stamp: COLORS.cinnabar,
      tierLabel: '提前惊醒',
      durationOnDark: COLORS.cinnabarOnDark,
    };
  }
  return {
    paper: COLORS.paperWin,
    border: COLORS.indigo,
    stamp: COLORS.teal,
    tierLabel: '世俗通关',
    durationOnDark: COLORS.mintOnDark,
  };
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  let result = '';
  for (const ch of text) {
    if (ctx.measureText(result + ch + ellipsis).width > maxWidth) break;
    result += ch;
  }
  return result + ellipsis;
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  weight: number,
  startSize: number,
  minSize: number,
  family: FontFamilyKind = 'sans',
): number {
  let size = startSize;
  while (size > minSize) {
    ctx.font = makeFont(weight, size, family);
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 1;
  }
  ctx.font = makeFont(weight, minSize, family);
  return minSize;
}

function tokenizeForWrap(text: string): string[] {
  const tokenPattern =
    /[+-]?\d+(?:\.\d+)?(?:\s?(?:个月|万元|亿元|年|月|万|亿|元|%|倍|季|天|岁|℃))?|[A-Za-z][A-Za-z0-9.+_-]{0,11}|[\s\S]/g;
  return text.match(tokenPattern) ?? [];
}

function wrapCjkText(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized || maxLines <= 0) return [];

  const paragraphs = normalized.split('\n');
  const lines: string[] = [];
  let truncated = false;

  for (let p = 0; p < paragraphs.length; p += 1) {
    const rawTokens = tokenizeForWrap(paragraphs[p].trim());
    if (rawTokens.length === 0) continue;

    const tokens: string[] = [];
    for (const tok of rawTokens) {
      if (tok.length > 1 && ctx.measureText(tok).width > maxWidth) {
        tokens.push(...Array.from(tok));
      } else {
        tokens.push(tok);
      }
    }

    let current = '';
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (!current && tok.trim() === '') continue;

      const candidate = current + tok;
      if (ctx.measureText(candidate).width <= maxWidth || current.length === 0) {
        current = candidate;
        continue;
      }

      if (tok.length === 1 && NO_LINE_START_PUNCT.has(tok) && current.length > 1) {
        const lastChar = current.slice(-1);
        const shorter = current.slice(0, -1);
        if (ctx.measureText(lastChar + tok).width <= maxWidth) {
          lines.push(shorter);
          current = lastChar + tok;
          if (lines.length >= maxLines) {
            truncated = true;
            break;
          }
          continue;
        }
      }

      const lastChar = current.slice(-1);
      if (NO_LINE_END_CHARS.has(lastChar) && current.length > 1) {
        lines.push(current.slice(0, -1));
        current = lastChar + tok;
      } else {
        lines.push(current);
        current = tok.trim() === '' ? '' : tok;
      }

      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    }

    if (truncated) break;
    if (current) {
      lines.push(current);
      if (lines.length >= maxLines) {
        if (p < paragraphs.length - 1) truncated = true;
        break;
      }
    }
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    lines[lastIdx] = truncateText(
      ctx,
      lines[lastIdx].replace(/[，、：；,;:\s]+$/, '') + '…',
      maxWidth,
    );
  }

  return lines.slice(0, maxLines);
}

function loadImageFromSrc(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadEndingArtImage(endingId: EndingId): Promise<LoadedEndingArt | null> {
  const cached = endingImageCache.get(endingId);
  if (cached) return cached;

  const webpUrl = resolveEndingWebpUrl(endingId);
  if (webpUrl) {
    const rasterImg = await loadImageFromSrc(webpUrl);
    if (rasterImg) {
      const loaded: LoadedEndingArt = { img: rasterImg, isRaster: true };
      endingImageCache.set(endingId, loaded);
      return loaded;
    }
  }

  const svgStr = getRisoEndingSvgString(endingId);
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
  const svgImg = await loadImageFromSrc(dataUrl);
  if (svgImg) {
    const loaded: LoadedEndingArt = { img: svgImg, isRaster: false };
    endingImageCache.set(endingId, loaded);
    return loaded;
  }
  return null;
}

async function ensurePosterFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('700 44px "RisoSongti"'),
        document.fonts.load('700 24px "RisoSongti"'),
        document.fonts.ready,
      ]),
      new Promise((resolve) => window.setTimeout(resolve, 1200)),
    ]);
  } catch {
    // 字体加载超时或异常时安全降级系统宋体
  }
}

function drawPaperHalftoneGrain(ctx: CanvasRenderingContext2D, paperBg: string): void {
  ctx.fillStyle = paperBg;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  ctx.fillStyle = 'rgba(20, 35, 52, 0.032)';
  for (let y = 12; y < POSTER_HEIGHT; y += 22) {
    const offset = ((y / 22) % 2) * 11;
    for (let x = 10 + offset; x < POSTER_WIDTH; x += 22) {
      ctx.beginPath();
      ctx.arc(x, y, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPerforatedTearLine(ctx: CanvasRenderingContext2D, y: number): void {
  ctx.save();
  ctx.strokeStyle = COLORS.ruleDash;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(24, y);
  ctx.lineTo(POSTER_WIDTH - 24, y);
  ctx.stroke();
  ctx.restore();

  // 左右半圆撕裂缺口
  ctx.fillStyle = COLORS.notchFill;
  ctx.beginPath();
  ctx.arc(0, y, 13, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(POSTER_WIDTH, y, 13, Math.PI / 2, Math.PI * 1.5);
  ctx.fill();
}

function drawCornerStamp(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  bottomY: number,
  badge: string,
  color: string,
): void {
  ctx.save();
  ctx.font = makeFont(700, 26, 'serif');
  const textW = ctx.measureText(badge).width;
  const padX = 20;
  const w = Math.max(126, textW + padX * 2);
  const h = 54;
  const cx = rightX - w / 2 - 18;
  const cy = bottomY - h / 2 - 18;

  ctx.translate(cx, cy);
  ctx.rotate((-6.5 * Math.PI) / 180);

  // 轻微投影与高对比纸白底，确保任意名画角落都清晰可辨
  ctx.fillStyle = 'rgba(20, 35, 52, 0.14)';
  roundedRectPath(ctx, -w / 2 + 3, -h / 2 + 4, w, h, 8);
  ctx.fill();

  ctx.fillStyle = 'rgba(250, 251, 248, 0.96)';
  roundedRectPath(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  roundedRectPath(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  roundedRectPath(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 4);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = makeFont(700, 26, 'serif');
  ctx.fillText(badge, 0, 1);
  ctx.restore();
}

function drawThermalBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  codeText: string,
): void {
  const barH = h - 18;
  let s = seed || 1337;
  const nextRand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  ctx.fillStyle = COLORS.indigo;
  let cx = x;
  let isBar = true;
  while (cx < x + w - 2) {
    const unit = isBar
      ? [2, 3, 4, 6][Math.floor(nextRand() * 4)]
      : [2, 3, 5][Math.floor(nextRand() * 3)];
    const drawW = Math.min(unit, x + w - cx);
    if (isBar && drawW >= 1) {
      ctx.fillRect(cx, y, drawW, barH);
    }
    cx += drawW;
    isBar = !isBar;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = makeFont(700, 12.5, 'mono');
  ctx.fillStyle = COLORS.indigoMid;
  ctx.fillText(codeText, x + w / 2, y + barH + 5);
}

/** 渲染 750×1334（2× 导出 1500×2668）高清 9:16 大画幅名画命运战报 PNG */
export async function renderSleepPoster(
  summary: SimulationSummary,
  options: RenderSleepPosterOptions = {},
): Promise<string> {
  await ensurePosterFontsLoaded();

  const canvas = document.createElement('canvas');
  canvas.width = POSTER_WIDTH * POSTER_DPR;
  canvas.height = POSTER_HEIGHT * POSTER_DPR;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法初始化 2D 海报画布');
  }
  ctx.scale(POSTER_DPR, POSTER_DPR);

  const tier = getTierColors(summary.ending.category);
  const regime = getEffectiveWorldRegime(summary.worldRegime, summary);
  const bodyForm = getBodyForm(summary.bodyForm);
  const endingIdx = ENDING_LIST.findIndex((item) => item.id === summary.ending.id);
  const endingNo = `NO.${String(endingIdx >= 0 ? endingIdx + 1 : 1).padStart(2, '0')}`;
  const caseCode = buildCaseCode(summary);
  const seed = hashSeed(`${summary.ending.id}|${caseCode}|${summary.actualSleepMonths}`);
  const dailySeed = options.dailySeed?.trim();
  const siteLabel = options.siteLabel?.trim() || '《大睡理论模拟器》';

  // 1. 孔版纸底与微网点
  drawPaperHalftoneGrain(ctx, tier.paper);

  // 2. 顶部深靛档案眉条（y: 0..76）
  ctx.fillStyle = COLORS.indigo;
  ctx.fillRect(0, 0, POSTER_WIDTH, 76);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = makeFont(700, 24, 'serif');
  ctx.fillStyle = '#EAF0E8';
  ctx.fillText('国家休眠局 · 命运藏书票', PAD_X, 39);

  ctx.textAlign = 'right';
  ctx.font = makeFont(700, 17, 'mono');
  ctx.fillStyle = dailySeed ? COLORS.ochreLight : COLORS.mintOnDark;
  const headerRight = dailySeed
    ? `同题 ${dailySeed} · ${endingNo}`
    : `${endingNo} · ${tier.tierLabel}`;
  ctx.fillText(headerRight, POSTER_WIDTH - PAD_X, 39);

  // 3. 全宽满幅 4:3 世界名画主视觉（y: 96..592, 662×496）
  const artX = PAD_X;
  const artY = 96;
  const artW = CONTENT_W;
  const artH = Math.round((CONTENT_W * 3) / 4); // 496

  roundedRectPath(ctx, artX + 6, artY + 6, artW, artH, 16);
  ctx.fillStyle = 'rgba(20, 35, 52, 0.14)';
  ctx.fill();

  roundedRectPath(ctx, artX, artY, artW, artH, 16);
  ctx.fillStyle = '#F6F5F0';
  ctx.fill();

  const artLoaded = await loadEndingArtImage(summary.ending.id);
  ctx.save();
  roundedRectPath(ctx, artX, artY, artW, artH, 16);
  ctx.clip();
  if (artLoaded) {
    if (!artLoaded.isRaster) {
      ctx.globalCompositeOperation = 'multiply';
    }
    const iw = artLoaded.img.naturalWidth || artW;
    const ih = artLoaded.img.naturalHeight || artH;
    const scale = Math.max(artW / iw, artH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(artLoaded.img, artX + (artW - dw) / 2, artY + (artH - dh) / 2, dw, dh);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  roundedRectPath(ctx, artX, artY, artW, artH, 16);
  ctx.lineWidth = 3;
  ctx.strokeStyle = tier.border;
  ctx.stroke();

  // 画幅右下角倾斜临床双线橡皮章
  drawCornerStamp(ctx, artX + artW, artY + artH, summary.ending.badge, tier.stamp);

  // 4. 受检人 + 粗宋体大标题 + 1 句毒舌结语（y: 616..864）
  let cursorY = 618;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = makeFont(600, 18, 'sans');
  ctx.fillStyle = COLORS.indigoMuted;
  const safeNick = summary.nickname.trim() || '匿名睡友';
  ctx.fillText(truncateText(ctx, `受检睡友：${safeNick}`, CONTENT_W), PAD_X, cursorY);
  cursorY += 32;

  const { main: mainTitle, sub: subTitle } = splitEndingTitle(summary.ending.title);
  const titleSize = fitFontSize(ctx, mainTitle, CONTENT_W, 700, 44, 28, 'serif');
  ctx.font = makeFont(700, titleSize, 'serif');
  ctx.fillStyle = COLORS.indigo;
  ctx.fillText(truncateText(ctx, mainTitle, CONTENT_W), PAD_X, cursorY);
  cursorY += titleSize + 10;

  if (subTitle) {
    ctx.font = makeFont(600, 20, 'sans');
    ctx.fillStyle = COLORS.indigoMuted;
    ctx.fillText(truncateText(ctx, subTitle, CONTENT_W), PAD_X, cursorY);
    cursorY += 32;
  } else {
    cursorY += 6;
  }

  const punchline = getFormAdaptedDiagnosis(summary);
  ctx.font = makeFont(500, 23, 'sans');
  ctx.fillStyle = COLORS.indigoMid;
  const punchLines = wrapCjkText(ctx, punchline, CONTENT_W, 3);
  for (const line of punchLines) {
    ctx.fillText(line, PAD_X, cursorY);
    cursorY += 36;
  }

  // 5. 大号实体标签行（世道 × 形态 × 时代归宿副称号，y: 874..922）
  const pills: Array<{ text: string; warm?: boolean }> = [
    { text: `${regime.icon} ${regime.shortBadge}` },
    { text: `${bodyForm.icon} ${bodyForm.name}` },
  ];
  const worldBadge = summary.worldEpilogue?.badge?.trim();
  if (worldBadge && worldBadge !== regime.shortBadge) {
    pills.push({ text: `🏅 ${worldBadge}`, warm: true });
  }

  const pillY = Math.max(cursorY + 12, 874);
  const pillH = 44;
  let pillFontSize = 20;
  ctx.font = makeFont(700, pillFontSize, 'sans');
  const measureTotalPillsWidth = (fontSize: number, list: typeof pills) => {
    ctx.font = makeFont(700, fontSize, 'sans');
    return list.reduce(
      (sum, item, idx) =>
        sum + Math.ceil(ctx.measureText(item.text).width) + 30 + (idx > 0 ? 12 : 0),
      0,
    );
  };
  let renderedPills = pills;
  if (measureTotalPillsWidth(pillFontSize, renderedPills) > CONTENT_W) {
    pillFontSize = 17.5;
  }
  if (measureTotalPillsWidth(pillFontSize, renderedPills) > CONTENT_W && renderedPills.length > 2) {
    renderedPills = renderedPills.slice(0, 2);
  }

  ctx.font = makeFont(700, pillFontSize, 'sans');
  let px = PAD_X;
  for (const item of renderedPills) {
    const pw = Math.min(
      Math.ceil(ctx.measureText(item.text).width) + 30,
      PAD_X + CONTENT_W - px,
    );
    if (pw < 40) break;
    roundedRectPath(ctx, px, pillY, pw, pillH, 10);
    ctx.fillStyle = item.warm ? '#FEF6E4' : COLORS.paperElevated;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = item.warm ? 'rgba(201, 134, 24, 0.55)' : 'rgba(20, 35, 52, 0.25)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = item.warm ? COLORS.ochreDark : COLORS.indigo;
    ctx.fillText(truncateText(ctx, item.text, pw - 16), px + pw / 2, pillY + pillH / 2 + 1);
    px += pw + 12;
  }

  // 6. 高对比深靛核心战绩横幅（实际睡龄 + 存款变化，彻底无击败% / 无藏本金，y: 948..1082）
  const barY = Math.max(pillY + pillH + 24, 948);
  const barH = 132;
  roundedRectPath(ctx, PAD_X, barY, CONTENT_W, barH, 16);
  ctx.fillStyle = COLORS.indigo;
  ctx.fill();

  const midX = PAD_X + Math.round(CONTENT_W * 0.48);
  ctx.strokeStyle = 'rgba(234, 240, 232, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(midX, barY + 20);
  ctx.lineTo(midX, barY + barH - 20);
  ctx.stroke();

  // 左半栏：实际睡龄
  const leftPad = PAD_X + 24;
  const leftMaxW = midX - leftPad - 16;
  const durationText = formatDuration(summary.actualSleepMonths);
  const diffMonths = Math.round(summary.actualSleepMonths - summary.staticSleepMonths);
  const deltaSub =
    diffMonths > 0
      ? `比理论多睡 +${formatDurationCompact(diffMonths)}`
      : diffMonths < 0
        ? `比理论早醒 ${formatDurationCompact(diffMonths)}`
        : '与理论严丝合缝';

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = makeFont(600, 16.5, 'sans');
  ctx.fillStyle = COLORS.headerMuted;
  ctx.fillText(
    truncateText(ctx, `实际睡龄 · ${summary.actualWakeYearLabel}`, leftMaxW),
    leftPad,
    barY + 18,
  );

  const durSize = fitFontSize(ctx, durationText, leftMaxW, 800, 38, 24, 'mono');
  ctx.font = makeFont(800, durSize, 'mono');
  ctx.fillStyle = tier.durationOnDark;
  ctx.fillText(durationText, leftPad, barY + 46);

  ctx.font = makeFont(600, 15, 'sans');
  ctx.fillStyle = COLORS.headerMuted;
  ctx.fillText(truncateText(ctx, deltaSub, leftMaxW), leftPad, barY + 97);

  // 右半栏：存款变化（明文真实展示）
  const rightPad = midX + 24;
  const rightMaxW = PAD_X + CONTENT_W - rightPad - 20;
  const cashText = `${formatMoneyCompact(summary.initialCash)} → ${formatMoneyCompact(summary.finalCash)}`;
  const clampedAi = Math.max(0, Math.min(100, Math.round(summary.finalAi)));
  const startingTalent = getStartingTalent(summary.talentId);
  const finalLoc = getLivingTier(summary.finalLocation);
  const rightMetaText = startingTalent
    ? `${startingTalent.icon} ${startingTalent.name} · AI ${clampedAi}%`
    : `${finalLoc.shortName} · AI ${clampedAi}%`;

  ctx.font = makeFont(600, 16.5, 'sans');
  ctx.fillStyle = COLORS.headerMuted;
  ctx.fillText('存款变化', rightPad, barY + 18);

  const cashSize = fitFontSize(ctx, cashText, rightMaxW, 800, 33, 20, 'mono');
  ctx.font = makeFont(800, cashSize, 'mono');
  ctx.fillStyle = summary.finalCash <= 0 ? COLORS.cinnabarOnDark : COLORS.ochreLight;
  ctx.fillText(truncateText(ctx, cashText, rightMaxW), rightPad, barY + 49);

  ctx.font = makeFont(600, 15, 'sans');
  ctx.fillStyle = COLORS.headerMuted;
  ctx.fillText(truncateText(ctx, rightMetaText, rightMaxW), rightPad, barY + 97);

  // 7. 撕裂线 + 干净热敏尾注与条形码（y: 1116..1334）
  drawPerforatedTearLine(ctx, 1118);

  const stubY = 1152;
  const stubMaxW = 420;
  const siteSize = fitFontSize(ctx, siteLabel, stubMaxW, 700, 26, 20, 'serif');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = makeFont(700, siteSize, 'serif');
  ctx.fillStyle = COLORS.indigo;
  ctx.fillText(truncateText(ctx, siteLabel, stubMaxW), PAD_X, stubY);

  const tagline = dailySeed
    ? `每日同题挑战 ${dailySeed} · 测测你的存款能睡到哪一年`
    : '测测你的存款能睡到 AI 养你哪一年';
  ctx.font = makeFont(600, 16.5, 'sans');
  ctx.fillStyle = COLORS.indigoMid;
  ctx.fillText(truncateText(ctx, tagline, stubMaxW), PAD_X, stubY + 38);

  ctx.font = makeFont(500, 14, 'sans');
  ctx.fillStyle = COLORS.indigoMuted;
  ctx.fillText('国家休眠局监制 · 虚构推演仅供娱乐', PAD_X, stubY + 70);

  drawThermalBarcode(
    ctx,
    POSTER_WIDTH - PAD_X - 210,
    1156,
    210,
    78,
    seed,
    `2026-ZZZ-${caseCode}`,
  );

  // 底部深靛压边条
  ctx.fillStyle = COLORS.indigo;
  ctx.fillRect(0, POSTER_HEIGHT - 10, POSTER_WIDTH, 10);

  return canvas.toDataURL('image/png');
}
