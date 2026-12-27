/**
 * 《大睡理论》V5.0 · 9:16 漫画单行本封面 Canvas 2D 渲染器
 *
 * 特点：
 * 1. 全宽满幅 4:3 世界名画终局（`ending_<id>.webp`）+ 倾斜双线实体红章；
 * 2. 显式等待 `RisoSongti` 粗宋体就绪，避免首次导出回退黑体；
 * 3. 支持 1 键「隐私打码模式（hideCash）」：开启后将真实存款替换为「本金已打码 · 睡穿 X 年」，放心发朋友圈。
 */

import type { EndingMeta, SimulationSummary } from '../types/game';
import { getEndingArtPath } from '../data/endings';
import {
  formatWan,
  getBodyForm,
  getInvestStyle,
  getLivingTier,
  getWorldDisplay,
} from '../engine/presets';

export interface RenderPosterOptions {
  /** 是否在海报上打码真实存款本金 */
  hideCash?: boolean;
}

const POSTER_W = 750;
const POSTER_H = 1334;
const POSTER_DPR = 2;
const PAD_X = 44;
const CONTENT_W = POSTER_W - PAD_X * 2; // 662

const SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const SERIF =
  '"RisoSongti", "Songti SC", "STSong", "Noto Serif SC", "SimSun", Georgia, serif';
const MONO =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "PingFang SC", sans-serif';

const NO_LINE_START = new Set([
  '，', '。', '！', '？', '、', '：', '；', '）', '》', '”', '’', '】', '』', '」', ',', '.', '!', '?',
]);

const imageCache = new Map<string, HTMLImageElement>();

function getCategoryPalette(category: EndingMeta['category']) {
  if (category === 'secret') {
    return {
      paper: '#F4F1FA',
      accent: '#6E47B8',
      tierLabel: '破格真结局',
      bannerHighlight: '#7CE0C3',
    };
  }
  if (category === 'lose') {
    return {
      paper: '#F6ECE9',
      accent: '#C93A32',
      tierLabel: '提前惊醒',
      bannerHighlight: '#F48B85',
    };
  }
  return {
    paper: '#EAF0E8',
    accent: '#168067',
    tierLabel: '世俗通关',
    bannerHighlight: '#7CE0C3',
  };
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of Array.from(text)) {
    const candidate = current + ch;
    if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
      if (NO_LINE_START.has(ch) && current.length > 1) {
        const last = current.slice(-1);
        lines.push(current.slice(0, -1));
        current = last + ch;
      } else {
        lines.push(current);
        current = ch;
      }
      if (lines.length >= maxLines) break;
    } else {
      current = candidate;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

async function ensureFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('700 44px "RisoSongti"'),
        document.fonts.ready,
      ]),
      new Promise<void>((resolve) => setTimeout(resolve, 1600)),
    ]);
  } catch {
    // Fallback to system serif gracefully
  }
}

async function loadArtImage(src: string): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return cached;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawPaperTexture(ctx: CanvasRenderingContext2D, baseColor: string): void {
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);

  // Subtle archival dot-grid grain
  ctx.fillStyle = 'rgba(20, 35, 52, 0.032)';
  for (let y = 14; y < POSTER_H; y += 22) {
    for (let x = 14; x < POSTER_W; x += 22) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Outer comic tankobon double frame
  ctx.strokeStyle = '#142334';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, POSTER_W - 40, POSTER_H - 40);
  ctx.strokeStyle = 'rgba(20, 35, 52, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(28, 28, POSTER_W - 56, POSTER_H - 56);
}

/** 渲染 9:16 漫画单行本结案封面图，返回 PNG Data URL */
export async function renderSleepPosterDataUrl(
  summary: SimulationSummary,
  options: RenderPosterOptions = {},
): Promise<string> {
  await ensureFontsReady();

  const canvas = document.createElement('canvas');
  canvas.width = POSTER_W * POSTER_DPR;
  canvas.height = POSTER_H * POSTER_DPR;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(POSTER_DPR, POSTER_DPR);

  const palette = getCategoryPalette(summary.ending.category);
  const world = getWorldDisplay(summary.world, summary.doubaoRevealed);
  const loc = getLivingTier(summary.finalLocation);
  const invest = getInvestStyle(summary.investStyle);
  const form = getBodyForm(summary.bodyForm);

  // 1. Background paper & comic border
  drawPaperTexture(ctx, palette.paper);

  // 2. Top editorial comic masthead strip
  let y = 46;
  ctx.fillStyle = '#142334';
  ctx.font = `700 22px ${SERIF}`;
  ctx.textBaseline = 'top';
  ctx.fillText('《大睡理论》单行本结案', PAD_X, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.accent;
  ctx.font = `700 18px ${MONO}`;
  ctx.fillText(`${world.volNumber} · ${world.name}`, POSTER_W - PAD_X, y + 3);
  ctx.textAlign = 'left';

  y += 38;
  ctx.strokeStyle = '#142334';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y);
  ctx.lineTo(POSTER_W - PAD_X, y);
  ctx.stroke();

  // 3. Full-width 4:3 Ending Masterpiece Illustration
  y += 18;
  const artW = CONTENT_W;
  const artH = Math.round((CONTENT_W * 3) / 4); // 496px

  // Hard offset ink shadow
  ctx.fillStyle = 'rgba(20, 35, 52, 0.16)';
  roundedRect(ctx, PAD_X + 6, y + 6, artW, artH, 14);
  ctx.fill();

  const artImg = await loadArtImage(getEndingArtPath(summary.ending.id));
  ctx.save();
  roundedRect(ctx, PAD_X, y, artW, artH, 14);
  ctx.clip();
  ctx.fillStyle = '#FAFBF8';
  ctx.fillRect(PAD_X, y, artW, artH);
  if (artImg) {
    // Object-cover crop centered cleanly
    const imgRatio = artImg.naturalWidth / artImg.naturalHeight;
    const boxRatio = artW / artH;
    let dw = artW;
    let dh = artH;
    let dx = PAD_X;
    let dy = y;
    if (imgRatio > boxRatio) {
      dw = artH * imgRatio;
      dx = PAD_X - (dw - artW) / 2;
    } else {
      dh = artW / imgRatio;
      dy = y - (dh - artH) / 2;
    }
    ctx.drawImage(artImg, dx, dy, dw, dh);
  }
  ctx.restore();

  ctx.strokeStyle = '#142334';
  ctx.lineWidth = 3;
  roundedRect(ctx, PAD_X, y, artW, artH, 14);
  ctx.stroke();

  // Tilted double-border rubber stamp at bottom-right of artwork
  ctx.save();
  const stampX = PAD_X + artW - 118;
  const stampY = y + artH - 54;
  ctx.translate(stampX, stampY);
  ctx.rotate((-7 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(250, 251, 248, 0.94)';
  roundedRect(ctx, -92, -30, 184, 60, 10);
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3.5;
  roundedRect(ctx, -92, -30, 184, 60, 10);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  roundedRect(ctx, -85, -23, 170, 46, 6);
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.font = `700 24px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(summary.ending.badge, 0, 1);
  ctx.restore();

  // 4. Headline & Verdict Section
  y += artH + 28;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Category tag + Nickname
  ctx.fillStyle = palette.accent;
  ctx.font = `700 18px ${SANS}`;
  ctx.fillText(`${summary.ending.volLabel} · 睡友：${summary.nickname}`, PAD_X, y);

  y += 30;
  ctx.fillStyle = '#142334';
  ctx.font = `700 44px ${SERIF}`;
  const titleLines = wrapText(ctx, summary.ending.title, CONTENT_W, 2);
  for (const line of titleLines) {
    ctx.fillText(line, PAD_X, y);
    y += 52;
  }

  ctx.fillStyle = '#43586A';
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText(summary.ending.subtitle, PAD_X, y + 2);
  y += 40;

  // Verdict card
  const diagnosisLines = wrapText(ctx, summary.ending.diagnosis, CONTENT_W - 44, 3);
  const diagBoxH = 34 + diagnosisLines.length * 32;
  ctx.fillStyle = '#FAFBF8';
  roundedRect(ctx, PAD_X, y, CONTENT_W, diagBoxH, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 35, 52, 0.25)';
  ctx.lineWidth = 1.5;
  roundedRect(ctx, PAD_X, y, CONTENT_W, diagBoxH, 12);
  ctx.stroke();

  ctx.fillStyle = '#1E3142';
  ctx.font = `500 21px ${SANS}`;
  diagnosisLines.forEach((line, idx) => {
    ctx.fillText(line, PAD_X + 22, y + 18 + idx * 32);
  });

  y += diagBoxH + 22;

  // 5. Deep Indigo Scoreboard Banner (with 1-tap Privacy Mask support!)
  const bannerH = 128;
  ctx.fillStyle = '#142334';
  roundedRect(ctx, PAD_X, y, CONTENT_W, bannerH, 14);
  ctx.fill();

  const colW = CONTENT_W / 3;
  const stats = [
    {
      label: '实睡战绩',
      value: `${summary.sleptYears} 年`,
      sub: `${summary.endYear} 年终章`,
      color: palette.bannerHighlight,
    },
    {
      label: 'AI 养人进度',
      value: `${summary.finalAi}%`,
      sub: `共翻 ${summary.panelCount} 格漫画`,
      color: '#F3C669',
    },
    options.hideCash
      ? {
          label: '存款轨迹',
          value: '本金已打码',
          sub: `理论可睡 ${summary.staticSleepYears.toFixed(1)} 年`,
          color: '#EAF0E8',
        }
      : {
          label: '存款轨迹',
          value: formatWan(summary.finalCash),
          sub: `开局 ${formatWan(summary.initialCash)}`,
          color: summary.finalCash >= summary.initialCash ? '#7CE0C3' : '#F48B85',
        },
  ];

  stats.forEach((st, idx) => {
    const cx = PAD_X + colW * idx + colW / 2;
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(234, 240, 232, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PAD_X + colW * idx, y + 22);
      ctx.lineTo(PAD_X + colW * idx, y + bannerH - 22);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#A7BAC7';
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText(st.label, cx, y + 20);

    ctx.fillStyle = st.color;
    ctx.font = `700 ${st.value.length > 5 ? 25 : 30}px ${MONO}`;
    ctx.fillText(st.value, cx, y + 50);

    ctx.fillStyle = '#C8D6DE';
    ctx.font = `500 16px ${SANS}`;
    ctx.fillText(st.sub, cx, y + 92);
  });

  y += bannerH + 22;
  ctx.textAlign = 'left';

  // 6. Metadata Badges Row (World + Location + Invest Style + BodyForm)
  const badges = [
    `${world.icon} ${world.name}`,
    `${loc.icon} ${loc.shortName}`,
    `${invest.icon} ${invest.shortName}`,
    ...(summary.bodyForm !== 'carbon' ? [`${form.icon} ${form.shortName}`] : []),
  ];

  let bx = PAD_X;
  ctx.font = `600 18px ${SANS}`;
  for (const label of badges) {
    const tw = ctx.measureText(label).width;
    const bw = tw + 26;
    if (bx + bw > POSTER_W - PAD_X) break;
    ctx.fillStyle = '#FAFBF8';
    roundedRect(ctx, bx, y, bw, 38, 999);
    ctx.fill();
    ctx.strokeStyle = '#142334';
    ctx.lineWidth = 1.5;
    roundedRect(ctx, bx, y, bw, 38, 999);
    ctx.stroke();

    ctx.fillStyle = '#142334';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + 13, y + 20);
    bx += bw + 10;
  }

  // 7. Footer Colophon
  const footerY = POSTER_H - 96;
  ctx.textBaseline = 'top';
  ctx.strokeStyle = 'rgba(20, 35, 52, 0.22)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, footerY - 16);
  ctx.lineTo(POSTER_W - PAD_X, footerY - 16);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#142334';
  ctx.font = `700 22px ${SERIF}`;
  ctx.fillText('大睡理论 · 一格一年互动漫画', PAD_X, footerY);

  ctx.fillStyle = '#4B5E6F';
  ctx.font = `500 17px ${SANS}`;
  ctx.fillText('测测你的存款够不够睡到 AI 养你那天？', PAD_X, footerY + 32);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#168067';
  ctx.font = `700 16px ${MONO}`;
  ctx.fillText('BIG SLEEP V5 · 55 PANELS', POSTER_W - PAD_X, footerY + 6);
  ctx.fillStyle = '#4B5E6F';
  ctx.font = `500 15px ${SANS}`;
  ctx.fillText('长按保存单行本封面', POSTER_W - PAD_X, footerY + 32);

  return canvas.toDataURL('image/png');
}
