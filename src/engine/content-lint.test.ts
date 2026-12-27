/**
 * 《大睡理论》V5.0 · 55 张「一格一画」全量内容与资产静态门禁（content-lint）
 *
 * 每次 `pnpm test` 自动执行，守住质量红线：
 * 1. 全量 55 张原画清单（1 封面 + 54 可玩分镜）ID 唯一、结构完整、对应 8 大平行世道 × 4 幕 + 4 开局 + 4 风口 + 6 奇遇 + 8 共享事件；
 * 2. 全部 55 张 `public/assets/panels/*.webp` 与 12 张 `public/assets/art/ending_*.webp` 磁盘真实存在且非空；
 * 3. 去品牌化红线：严禁真实商业品牌或公众人物姓名泄露；
 * 4. 零内部程序字面量泄露、引号成对、抉择必带有效效果且风险选项必明示提示。
 */

import { describe, expect, it } from 'vitest';
import { ALL_PANEL_IMAGES, COMIC_PANELS, PANEL_MAP } from '../data/panels';
import { ENDING_LIST, getEndingArtPath } from '../data/endings';
import {
  INVEST_STYLES,
  LIVING_TIERS,
  LOCKED_WORLD_REGIMES,
  WORLD_REGIMES,
} from './presets';
import type { PanelEffects } from '../types/game';

const NODE_PROC = (
  globalThis as { process?: { cwd(): string } }
).process;

const BANNED_BRAND_PATTERNS: { name: string; regex: RegExp }[] = [
  { name: 'DeepSeek', regex: /deepseek/i },
  { name: 'OpenAI', regex: /openai/i },
  { name: 'ChatGPT', regex: /chatgpt/i },
  { name: 'Claude', regex: /claude/i },
  { name: 'Anthropic', regex: /anthropic/i },
  { name: 'Gemini', regex: /gemini/i },
  { name: 'Google', regex: /google/i },
  { name: 'Grok', regex: /grok/i },
  { name: 'xAI', regex: /(?:^|[^a-z0-9])xai(?:$|[^a-z0-9])/i },
  { name: 'Meta', regex: /(?:^|[^a-z0-9])meta(?:$|[^a-z0-9])/i },
  { name: 'Llama', regex: /(?:^|[^a-z0-9])llama(?:$|[^a-z0-9])/i },
  { name: 'Manus', regex: /(?:^|[^a-z0-9])manus(?:$|[^a-z0-9])/i },
  { name: 'Cursor', regex: /(?:^|[^a-z0-9])cursor(?:$|[^a-z0-9])/i },
  { name: 'NVIDIA', regex: /nvidia/i },
  { name: 'ByteDance', regex: /bytedance/i },
  { name: 'Tencent', regex: /tencent/i },
  { name: 'Alibaba', regex: /alibaba/i },
  { name: 'WeChat', regex: /wechat/i },
  { name: 'TikTok', regex: /tiktok/i },
  { name: 'Twitter/推特', regex: /twitter|推特/i },
  { name: '马斯克', regex: /马斯克/ },
  { name: '扎克伯格', regex: /扎克伯格/ },
  { name: '微信', regex: /微信/ },
  { name: '字节跳动', regex: /字节跳动/ },
  { name: '抖音', regex: /抖音/ },
  { name: '阿里巴巴', regex: /阿里巴巴/ },
  { name: '淘宝', regex: /淘宝/ },
  { name: '腾讯', regex: /腾讯/ },
  { name: '英伟达', regex: /英伟达/ },
  { name: '宇树', regex: /宇树/ },
  { name: '黄仁勋', regex: /黄仁勋/ },
  { name: '奥特曼', regex: /奥特曼/ },
  { name: '马化腾', regex: /马化腾/ },
  { name: '张一鸣', regex: /张一鸣/ },
  { name: '马云', regex: /马云/ },
  { name: '雷军', regex: /雷军/ },
  { name: '特斯拉', regex: /特斯拉/ },
  { name: '闪送', regex: /闪送/ },
  { name: '贴吧', regex: /贴吧/ },
  { name: '皮衣教主', regex: /皮衣教主/ },
  { name: '绿巨人', regex: /绿巨人/ },
  { name: '泰坦尼克', regex: /泰坦尼克/ },
  { name: '吉卜力', regex: /吉卜力/ },
  { name: '裸用豆包', regex: /(?<![甜])豆包(?!起义)/ },
];

const BANNED_CODE_LITERALS: { name: string; regex: RegExp }[] = [
  { name: 'ai_faith', regex: /ai_faith/ },
  { name: 'yolo_a', regex: /yolo_a/ },
  { name: 'hermit_valley', regex: /hermit_valley/ },
  { name: 'orbital_sanctuary', regex: /orbital_sanctuary/ },
  { name: 'glitch_ghost', regex: /glitch_ghost/ },
  { name: 'w_* id', regex: /\bw_(?:whale|star|doubao|drama|mars|credit|zoo|cosmic)\b/ },
];

function hasAnyEffect(eff?: PanelEffects): boolean {
  if (!eff) return false;
  return Boolean(
    eff.cashDelta !== undefined ||
      eff.cashPercent !== undefined ||
      eff.expenseMultDelta !== undefined ||
      eff.expenseFlatDelta !== undefined ||
      eff.annualRateDelta !== undefined ||
      eff.aiDelta !== undefined ||
      eff.lockWorld !== undefined ||
      eff.livingTierChange !== undefined ||
      eff.investStyleChange !== undefined ||
      eff.bodyFormChange !== undefined ||
      eff.fomoDelta !== undefined ||
      eff.overworkDelta !== undefined ||
      eff.addFlag !== undefined,
  );
}

describe('V5.0 漫画分镜剧本与原画资产静态门禁（content-lint）', () => {
  it('分镜结构完整：共 54 张可玩分镜 + 1 封面 = 55 张独立原画，ID 100% 唯一', () => {
    expect(COMIC_PANELS).toHaveLength(54);
    expect(ALL_PANEL_IMAGES).toHaveLength(55);
    expect(PANEL_MAP.size).toBe(54);
    expect(new Set(ALL_PANEL_IMAGES).size).toBe(55);

    const intros = COMIC_PANELS.filter((p) => p.kind === 'intro');
    const forks = COMIC_PANELS.filter((p) => p.kind === 'fork');
    const worlds = COMIC_PANELS.filter((p) => p.kind === 'world');
    const wonders = COMIC_PANELS.filter((p) => p.kind === 'wonder');
    const events = COMIC_PANELS.filter((p) => p.kind === 'event');

    expect(intros).toHaveLength(4);
    expect(forks).toHaveLength(4);
    expect(worlds).toHaveLength(32);
    expect(wonders).toHaveLength(6);
    expect(events).toHaveLength(8);

    // 全部 8 大平行世道必须各自具备完整 1–4 幕
    for (const world of LOCKED_WORLD_REGIMES) {
      for (const stage of [1, 2, 3, 4] as const) {
        const found = worlds.find(
          (p) => p.worldId === world.id && p.worldStage === stage,
        );
        expect(found, `缺少世道 ${world.id} 第 ${stage} 幕分镜`).toBeDefined();
      }
    }

    // 4 张风口抉择卡必须完整覆盖 8 大平行世道
    const coveredWorlds = new Set(forks.flatMap((f) => f.forkWorlds ?? []));
    expect(coveredWorlds.size).toBe(8);
  });

  it('磁盘资产实检：全部 55 张漫画分镜 WebP 与 12 张终局名画 WebP 100% 存在且非空', async () => {
    const fsModuleName = 'node:fs';
    const pathModuleName = 'node:path';
    const fs = (await import(/* @vite-ignore */ fsModuleName)) as {
      existsSync(p: string): boolean;
      statSync(p: string): { size: number };
    };
    const path = (await import(/* @vite-ignore */ pathModuleName)) as {
      resolve(...parts: string[]): string;
      join(...parts: string[]): string;
    };
    const publicDir = path.resolve(NODE_PROC ? NODE_PROC.cwd() : '.', 'public');

    const missing: string[] = [];
    for (const relPath of ALL_PANEL_IMAGES) {
      const abs = path.join(publicDir, relPath.replace(/^\.\//, ''));
      if (!fs.existsSync(abs) || fs.statSync(abs).size < 2_000) {
        missing.push(relPath);
      }
    }
    for (const ending of ENDING_LIST) {
      const relPath = getEndingArtPath(ending.id);
      const abs = path.join(publicDir, relPath.replace(/^\.\//, ''));
      if (!fs.existsSync(abs) || fs.statSync(abs).size < 2_000) {
        missing.push(relPath);
      }
    }
    expect(missing, `缺少或损坏以下 WebP 原画资源：\n${missing.join('\n')}`).toEqual([]);
  });

  it('去品牌化红线与程序字面量隔离：全剧本、世道与终局文案零泄露', () => {
    const violations: string[] = [];

    const scan = (source: string, text: string, checkCode = true) => {
      for (const rule of BANNED_BRAND_PATTERNS) {
        if (rule.regex.test(text)) {
          violations.push(`[品牌] ${source} 命中 ${rule.name}: ${text}`);
        }
      }
      if (checkCode) {
        for (const rule of BANNED_CODE_LITERALS) {
          if (rule.regex.test(text)) {
            violations.push(`[代码字面量] ${source} 命中 ${rule.name}: ${text}`);
          }
        }
      }
    };

    for (const panel of COMIC_PANELS) {
      scan(`${panel.id}.id`, panel.id, false);
      scan(`${panel.id}.galleryTitle`, panel.galleryTitle);
      scan(`${panel.id}.speaker`, panel.speaker);
      scan(`${panel.id}.bubble`, panel.bubble);
      scan(`${panel.id}.caption`, panel.caption);
      scan(`${panel.id}.sfx`, panel.sfx);
      if (panel.splashBanner) scan(`${panel.id}.splashBanner`, panel.splashBanner);
      panel.overrides?.forEach((ov, i) => {
        if (ov.speaker) scan(`${panel.id}.ov[${i}].speaker`, ov.speaker);
        scan(`${panel.id}.ov[${i}].bubble`, ov.bubble);
        if (ov.caption) scan(`${panel.id}.ov[${i}].caption`, ov.caption);
      });
      panel.choices?.forEach((c, i) => {
        scan(`${panel.id}.c[${i}].label`, c.label);
        scan(`${panel.id}.c[${i}].hint`, c.hint);
        scan(`${panel.id}.c[${i}].outcomeBubble`, c.outcomeBubble);
        scan(`${panel.id}.c[${i}].outcomeCaption`, c.outcomeCaption);
        if (c.riskOutcome) {
          scan(`${panel.id}.c[${i}].risk.bubble`, c.riskOutcome.outcomeBubble);
          scan(`${panel.id}.c[${i}].risk.caption`, c.riskOutcome.outcomeCaption);
        }
      });
    }

    for (const w of WORLD_REGIMES) {
      scan(`world.${w.id}.name`, w.name);
      scan(`world.${w.id}.tagline`, w.tagline);
    }
    for (const e of ENDING_LIST) {
      scan(`ending.${e.id}.title`, e.title);
      scan(`ending.${e.id}.diagnosis`, e.diagnosis);
      scan(`ending.${e.id}.unlockHint`, e.unlockHint);
    }
    for (const loc of LIVING_TIERS) {
      scan(`loc.${loc.id}.vibe`, loc.vibe);
    }
    for (const inv of INVEST_STYLES) {
      scan(`invest.${inv.id}.summary`, inv.summary);
    }

    expect(violations, violations.join('\n')).toEqual([]);
  });

  it('抉择格质量红线：每项抉择非空有效、带风险必有提示、引号成对、文案精简不超屏', () => {
    const issues: string[] = [];
    const riskHintRegex = /风险|概率|爆仓|预警|赔|砸|跑路|过劳|透支|拉爆/;
    const pairs: [string, string][] = [
      ['“', '”'],
      ['「', '」'],
      ['『', '』'],
      ['《', '》'],
    ];

    const checkQuotes = (src: string, text: string) => {
      for (const [o, c] of pairs) {
        if (text.split(o).length !== text.split(c).length) {
          issues.push(`${src} 成对标点不闭合: ${text}`);
        }
      }
    };

    for (const panel of COMIC_PANELS) {
      checkQuotes(`${panel.id}.bubble`, panel.bubble);
      checkQuotes(`${panel.id}.caption`, panel.caption);
      if (panel.caption.length > 68) {
        issues.push(`${panel.id}.caption 偏长(${panel.caption.length}字)`);
      }

      if (panel.choices) {
        panel.choices.forEach((choice, idx) => {
          if (!hasAnyEffect(choice.effects)) {
            issues.push(`${panel.id}.choices[${idx}] 缺少有效 effects`);
          }
          if (choice.label.length > 22) {
            issues.push(`${panel.id}.choices[${idx}].label 超长(${choice.label.length}字)`);
          }
          checkQuotes(`${panel.id}.c[${idx}].outcomeBubble`, choice.outcomeBubble);
          if (choice.riskOutcome) {
            if (!riskHintRegex.test(choice.hint)) {
              issues.push(`${panel.id}.choices[${idx}] 带翻车风险但 hint 未提示: ${choice.hint}`);
            }
            if (!hasAnyEffect(choice.riskOutcome.effects)) {
              issues.push(`${panel.id}.choices[${idx}].riskOutcome 缺少有效 effects`);
            }
          }
        });
      } else if (!hasAnyEffect(panel.autoEffects)) {
        issues.push(`${panel.id} 自动格缺少 autoEffects`);
      }
    }

    expect(issues, issues.join('\n')).toEqual([]);
  });
});
