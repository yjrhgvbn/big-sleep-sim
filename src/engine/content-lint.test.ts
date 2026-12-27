/**
 * 《大睡理论模拟器》V3.1 691 张事件库与配置文案全量静态内容门禁（content-lint）
 *
 * 每次 `pnpm test` 自动执行，守住内容质量、去说明书化、去品牌化与架构不变量：
 * 1. 全量规模硬门禁：EVENTS.length === 691（367 严格二选一高含金量抉择卡 + 324 窗外荒诞新闻自动结算卡）、ID 691/691 唯一、EVENT_MAP.size === 691；
 * 2. 抉择与自动卡质量：全部互动选项（含 riskOutcome）及全部自动卡均具备非空有效 EventEffects（零空 `{}`）；
 * 3. 去 Excel 化与 390px 防遮挡门禁：全部 choice.label.length ≤ 24；凡带 riskOutcome 的选项 subtext 必带风险/赌局标识；
 * 4. 防程序字面量泄漏门禁：全库玩家可见文本（事件卡 + worldRegimes 线索 + endings 文案与线索）零内部标识符泄漏；
 * 5. 有向图与引用完整性：全部 scheduleNext.eventId 100% 命中 EVENT_MAP（零断链、delay >= 1），三色 DFS 校验零死循环；
 * 6. 去品牌化红线扫描：零真实商业品牌或公众人物泄露；
 * 7. 防稀释与暗盒零剧透：无门控 universal 通用池 ≤ 70 张；全部 anomaly / sup_* 暗盒卡在 anomaly === 0 时绝不触发；
 * 8. 12 大世界霸权完整性：全部 12 个正式霸权均具备有效 getWorldRegimeAct1(regime) 入口卡且 WORLD_REGIME_EVENTS[regime].length >= 20。
 */

import { describe, expect, it } from 'vitest';
import type {
  EventEffects,
  EventPoolBucket,
  GameEvent,
  LockedWorldRegimeId,
  SimState,
} from '../types/game';
import {
  EVENTS,
  EVENT_MAP,
  MAJOR_ARCS,
  MAJOR_ARC_ENTRIES,
  NORMAL_ENTRIES,
  WORLD_REGIME_EVENTS,
  getWorldRegimeAct1,
} from '../data/events';
import { PERSONAL_EPILOGUES, WORLD_EPILOGUES } from '../data/v2/epilogues';
import { BODY_FORMS } from '../data/bodyForms';
import {
  LOCKED_WORLD_REGIMES,
  W_COSMIC_ALIEN_HINT,
  W_COSMIC_ALIEN_META,
  W_COSMIC_BUDDHA_HINT,
  W_COSMIC_BUDDHA_META,
  W_DOUBAO_REVEALED_META,
  WORLD_EPILOGUE_SLOT_IDS,
  WORLD_REGIMES,
} from '../data/worldRegimes';
import {
  ENDING_LIST,
  ENDING_LOCKED_HINTS,
  ENDING_RECOMMENDED_CONFIGS,
  ENDING_UNLOCK_TIPS,
} from '../data/endings';
import { INVEST_STYLES, LIVING_TIERS } from './presets';
import { createInitialState, resolveTriggerReason } from './simulator';

const VALID_BUCKETS = new Set<EventPoolBucket>([
  'intro',
  'model_wars',
  'omen',
  'world_core',
  'world_echo',
  'personal_core',
  'form_echo',
  'cross_echo',
  'location',
  'waystation',
  'universal',
  'anomaly',
]);

/** 真实商业品牌与公众人物黑名单（含中英文及边界敏感短词） */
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
  // V5 全量白话体检新增（2026-12-28）：真实同城快送 / 社区产品、影射真人外号与影视 IP
  { name: '闪送', regex: /闪送/ },
  { name: '贴吧', regex: /贴吧/ },
  { name: '皮衣教主', regex: /皮衣教主/ },
  { name: '绿巨人', regex: /绿巨人/ },
  { name: '泰坦尼克', regex: /泰坦尼克/ },
  { name: '吉卜力', regex: /吉卜力/ },
  // 真实产品名“豆包”须统一使用讽刺别名“甜豆包”（世道名“豆包起义”属已拍板专名，暂豁免）
  { name: '裸用豆包', regex: /(?<![甜])豆包(?!起义)/ },
];

/** 内部程序标识符黑名单：严禁泄漏至任何玩家可见文本 */
const BANNED_CODE_LITERAL_PATTERNS: { name: string; regex: RegExp }[] = [
  { name: 'marketAxis', regex: /marketAxis/ },
  { name: 'realityAxis', regex: /realityAxis/ },
  { name: 'bodyForm', regex: /bodyForm/ },
  { name: 'worldRegime', regex: /worldRegime/ },
  { name: 'stance:', regex: /stance\s*:/ },
  { name: 'ai_faith', regex: /ai_faith/ },
  { name: 'ai_winter', regex: /ai_winter/ },
  { name: 'yolo_a', regex: /yolo_a/ },
  { name: 'orbital_sanctuary', regex: /orbital_sanctuary/ },
  { name: 'hermit_valley', regex: /hermit_valley/ },
  { name: 'cyber_hub', regex: /cyber_hub/ },
  { name: 'cyber_emperor', regex: /cyber_emperor/ },
  { name: 'w_credit_act', regex: /w_credit_act/ },
  { name: 'w_lizard_act', regex: /w_lizard_act/ },
  { name: 'w_* regime id', regex: /\bw_(?:whale|star|doubao|drama|lotus|valley|mars|credit|winter|cosmic|lizard|zoo)\b/ },
  { name: 'glitch_ghost', regex: /glitch_ghost/ },
  { name: 'requiresCarbon', regex: /requiresCarbon/ },
  { name: 'anomaly variable', regex: /\banomaly\b/i },
  { name: 'credit_mandate', regex: /credit_mandate/ },
  { name: 'addFlag:', regex: /addFlag\s*:/ },
];

/** 提取单条事件中可能产生的所有 EventEffects（覆盖选项、赌局分支与自动结算） */
function collectEventEffects(event: GameEvent): { slot: string; effects: EventEffects }[] {
  const list: { slot: string; effects: EventEffects }[] = [];
  if (event.choices) {
    event.choices.forEach((choice, idx) => {
      list.push({ slot: `choice[${idx}]`, effects: choice.effects });
      if (choice.riskOutcome) {
        list.push({ slot: `choice[${idx}].riskOutcome`, effects: choice.riskOutcome.effects });
      }
    });
  } else if (event.autoEffects) {
    list.push({ slot: 'autoEffects', effects: event.autoEffects });
  }
  return list;
}

/** 校验 EventEffects 是否包含至少一项真实生效的状态/数值变更（拒绝空 `{}` 或全零摆设） */
function hasEffectiveEffect(eff: EventEffects | undefined): boolean {
  if (!eff) return false;

  const nonZeroNumeric =
    (eff.cashDelta !== undefined && eff.cashDelta !== 0) ||
    (eff.cashPercent !== undefined && eff.cashPercent !== 0) ||
    (eff.monthlyExpenseDelta !== undefined && eff.monthlyExpenseDelta !== 0) ||
    (eff.monthlyExpenseMultiplier !== undefined && eff.monthlyExpenseMultiplier !== 1) ||
    (eff.annualRateDelta !== undefined && eff.annualRateDelta !== 0) ||
    (eff.sleepDelta !== undefined && eff.sleepDelta !== 0) ||
    (eff.aiDelta !== undefined && eff.aiDelta !== 0) ||
    (eff.visibilityDelta !== undefined && eff.visibilityDelta !== 0) ||
    (eff.marketDelta !== undefined && eff.marketDelta !== 0) ||
    (eff.realityDelta !== undefined && eff.realityDelta !== 0) ||
    (eff.anomalyDelta !== undefined && eff.anomalyDelta !== 0) ||
    (eff.fomoDelta !== undefined && eff.fomoDelta !== 0);

  const hasStateMutation =
    eff.bodyFormChange !== undefined ||
    eff.livingTierChange !== undefined ||
    eff.unlockLocation !== undefined ||
    eff.investStyleChange !== undefined ||
    eff.lockWorldRegime !== undefined ||
    eff.cleanseCurse === true ||
    Boolean(eff.addFlag) ||
    Boolean(eff.removeFlag) ||
    eff.addBuff !== undefined ||
    Boolean(eff.removeBuffId) ||
    eff.arcUpdate !== undefined ||
    eff.scheduleNext !== undefined;

  return nonZeroNumeric || hasStateMutation;
}

/** 提取单条事件所有面向玩家可见的文本字段（可选包含 id 用于去品牌扫描） */
function collectAuditableStrings(
  event: GameEvent,
  includeId = true,
): { field: string; value: string }[] {
  const fields: { field: string; value: string }[] = [
    ...(includeId ? [{ field: 'id', value: event.id }] : []),
    ...(event.title ? [{ field: 'title', value: event.title }] : []),
    { field: 'text', value: event.text },
  ];

  if (typeof event.triggerReason === 'string') {
    fields.push({ field: 'triggerReason', value: event.triggerReason });
  }
  if (event.autoEffects?.addBuff?.label) {
    fields.push({ field: 'autoEffects.addBuff.label', value: event.autoEffects.addBuff.label });
  }

  if (event.choices) {
    event.choices.forEach((choice, idx) => {
      fields.push({ field: `choices[${idx}].label`, value: choice.label });
      fields.push({ field: `choices[${idx}].subtext`, value: choice.subtext });
      fields.push({ field: `choices[${idx}].outcomeText`, value: choice.outcomeText });
      if (choice.effects.addBuff?.label) {
        fields.push({
          field: `choices[${idx}].effects.addBuff.label`,
          value: choice.effects.addBuff.label,
        });
      }
      if (choice.riskOutcome) {
        fields.push({
          field: `choices[${idx}].riskOutcome.outcomeText`,
          value: choice.riskOutcome.outcomeText,
        });
        if (choice.riskOutcome.effects.addBuff?.label) {
          fields.push({
            field: `choices[${idx}].riskOutcome.effects.addBuff.label`,
            value: choice.riskOutcome.effects.addBuff.label,
          });
        }
      }
    });
  }

  return fields;
}

describe('V4.0 336 卡极致轻量互动剧事件库与配置文案静态内容门禁（content-lint）', () => {
  it('全量规模严格等于 336 张（51 重量级命运抉择卡 + 285 故事流自动卡），ID 336/336 唯一，EVENT_MAP 一致', () => {
    expect(EVENTS.length, `EVENTS 总量应严格为 336 张，当前为 ${EVENTS.length}`).toBe(336);

    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const ev of EVENTS) {
      if (seen.has(ev.id)) {
        duplicates.push(ev.id);
      }
      seen.add(ev.id);
    }

    expect(duplicates, `发现重复事件 ID：${duplicates.join(', ')}`).toEqual([]);
    expect(seen.size, '唯一事件 ID 数量必须为 336').toBe(336);
    expect(EVENT_MAP.size, 'EVENT_MAP 尺寸必须严格等于 336').toBe(336);

    const interactiveEvents = EVENTS.filter((ev) => Boolean(ev.choices));
    const autoEvents = EVENTS.filter((ev) => !ev.choices);
    expect(interactiveEvents.length, '重量级命运抉择互动卡应精确为 51 张').toBe(51);
    expect(autoEvents.length, '故事流自动卡应精确为 285 张').toBe(285);

    // V4.0 允许 world_core / personal_core 线性过场与终章收尾使用丝滑自动故事卡；仅禁入已退役的 waystation 桶
    const forbiddenAutoBuckets = new Set<EventPoolBucket>(['waystation']);
    const misplacedAutos = autoEvents
      .filter((ev) => !ev.bucket || forbiddenAutoBuckets.has(ev.bucket))
      .map((ev) => `${ev.id}(${String(ev.bucket)})`);
    expect(misplacedAutos, `自动卡落入禁止桶：${misplacedAutos.join(', ')}`).toEqual([]);

    // 校验所有事件均挂载合法 bucket
    const invalidBuckets = EVENTS.filter(
      (ev) => !ev.bucket || !VALID_BUCKETS.has(ev.bucket),
    ).map((ev) => `${ev.id}(bucket=${String(ev.bucket)})`);
    expect(invalidBuckets, `存在未标注或非法 bucket 的事件：${invalidBuckets.join(', ')}`).toEqual(
      [],
    );

    // 校验入口聚合导出与全量池一致
    const expectedMajorEntries = EVENTS.filter(
      (e) => Boolean(e.arcMeta?.isEntry && e.arcMeta?.track),
    );
    const expectedNormalEntries = EVENTS.filter(
      (e) => !e.arcMeta || (e.arcMeta.isEntry && !e.arcMeta.track),
    );
    expect(MAJOR_ARC_ENTRIES.length).toBe(expectedMajorEntries.length);
    expect(NORMAL_ENTRIES.length).toBe(expectedNormalEntries.length);
    expect(MAJOR_ARCS.length, 'V2 应至少包含 16 条个人主线或双轨大主线').toBeGreaterThanOrEqual(
      16,
    );
    expect(ENDING_LIST).toHaveLength(12);
  });

  it('全部 360 互动卡严格二选一且含非空有效 effects，全部 331 自动新闻卡含非空有效 autoEffects', () => {
    const badChoiceLength: string[] = [];
    const emptyEffects: string[] = [];
    const badRiskChances: string[] = [];

    for (const ev of EVENTS) {
      if (ev.choices) {
        if (!Array.isArray(ev.choices) || ev.choices.length !== 2) {
          badChoiceLength.push(`${ev.id}(len=${String((ev.choices as unknown[]).length)})`);
          continue;
        }

        ev.choices.forEach((choice, idx) => {
          if (!choice.label.trim() || !choice.outcomeText.trim()) {
            emptyEffects.push(`${ev.id}.choices[${idx}] 缺少 label 或 outcomeText`);
          }
          if (!hasEffectiveEffect(choice.effects)) {
            emptyEffects.push(`${ev.id}.choices[${idx}].effects 为空对象或无实质效果`);
          }
          if (choice.riskOutcome) {
            if (
              !Number.isFinite(choice.riskOutcome.chance) ||
              choice.riskOutcome.chance <= 0 ||
              choice.riskOutcome.chance >= 1
            ) {
              badRiskChances.push(
                `${ev.id}.choices[${idx}].riskOutcome(chance=${choice.riskOutcome.chance})`,
              );
            }
            if (!hasEffectiveEffect(choice.riskOutcome.effects)) {
              emptyEffects.push(
                `${ev.id}.choices[${idx}].riskOutcome.effects 为空对象或无实质效果`,
              );
            }
          }
        });
      } else if (!hasEffectiveEffect(ev.autoEffects)) {
        emptyEffects.push(`${ev.id}.autoEffects 为空对象或无实质效果`);
      }
    }

    expect(badChoiceLength, `存在非严格二选一互动事件：${badChoiceLength.join(', ')}`).toEqual([]);
    expect(
      emptyEffects,
      `发现空 {} 选项或空自动卡：${emptyEffects.slice(0, 20).join(' | ')}`,
    ).toEqual([]);
    expect(badRiskChances, `存在非法赌局概率 (0, 1)：${badRiskChances.join(', ')}`).toEqual([]);
  });

  it('去 Excel 化与 390px 防遮挡门禁：choice.label ≤ 24 字，全部 riskOutcome 选项 100% 明示风险/赌局标识', () => {
    const longLabels: string[] = [];
    const unmarkedRisks: string[] = [];
    const riskHintRegex = /🎲|风险|赌|博/;

    for (const ev of EVENTS) {
      if (!ev.choices) continue;
      ev.choices.forEach((choice, idx) => {
        if (choice.label.length > 24) {
          longLabels.push(`${ev.id}.choices[${idx}](${choice.label.length}字): ${choice.label}`);
        }
        if (choice.riskOutcome && !riskHintRegex.test(choice.subtext)) {
          unmarkedRisks.push(`${ev.id}.choices[${idx}].subtext="${choice.subtext}"`);
        }
      });
    }

    expect(
      longLabels,
      `发现超长按钮标题（>24 字，390px 易遮挡）：${longLabels.slice(0, 20).join(' | ')}`,
    ).toEqual([]);
    expect(
      unmarkedRisks,
      `发现带 riskOutcome 却未在 subtext 明示风险/赌局标识的选项：${unmarkedRisks.slice(0, 20).join(' | ')}`,
    ).toEqual([]);
  });

  it('V3.3 全库无标题与 3 秒极简字数红线：0 标题、抉择正文 ≤60、新闻正文 ≤70、按钮 ≤15、结果 ≤36', () => {
    const violations: string[] = [];
    for (const ev of EVENTS) {
      if (ev.title !== undefined) {
        violations.push(`${ev.id} 残余 title="${ev.title}"`);
      }
      if (ev.choices) {
        if (ev.text.length > 60) {
          violations.push(`${ev.id}.text 超长(${ev.text.length}/60): ${ev.text}`);
        }
        ev.choices.forEach((c, idx) => {
          if (c.label.length > 15) {
            violations.push(`${ev.id}.choices[${idx}].label 超长(${c.label.length}/15): ${c.label}`);
          }
          if (c.outcomeText.length > 36) {
            violations.push(`${ev.id}.choices[${idx}].outcomeText 超长(${c.outcomeText.length}/36): ${c.outcomeText}`);
          }
          if (c.riskOutcome && c.riskOutcome.outcomeText.length > 36) {
            violations.push(`${ev.id}.choices[${idx}].riskOutcome 超长(${c.riskOutcome.outcomeText.length}/36): ${c.riskOutcome.outcomeText}`);
          }
        });
      } else if (ev.text.length > 70) {
        violations.push(`${ev.id}.autoText 超长(${ev.text.length}/70): ${ev.text}`);
      }
    }
    expect(
      violations,
      `发现无标题/3 秒字数红线违规（共 ${violations.length} 处）：\n${violations.slice(0, 25).join('\n')}`,
    ).toEqual([]);
  });

  it('防程序字面量泄漏门禁：事件库、worldRegimes 线索与 endings 文案零内部标识符泄漏', () => {
    const leaks: string[] = [];
    const check = (source: string, text: string) => {
      for (const rule of BANNED_CODE_LITERAL_PATTERNS) {
        if (rule.regex.test(text)) {
          leaks.push(`${source} 命中内部标识符 [${rule.name}]：${text}`);
        }
      }
    };

    // 1. 全库 650 张事件的玩家可见文本（不含内部事件 id）
    for (const ev of EVENTS) {
      for (const { field, value } of collectAuditableStrings(ev, false)) {
        check(`${ev.id}.${field}`, value);
      }
    }

    // 2. 全部 13 个世界霸权文案与都市传说线索
    for (const regime of WORLD_REGIMES) {
      check(`worldRegimes.${regime.id}.name`, regime.name);
      check(`worldRegimes.${regime.id}.shortBadge`, regime.shortBadge);
      check(`worldRegimes.${regime.id}.headlineTitle`, regime.headlineTitle);
      check(`worldRegimes.${regime.id}.headlineLead`, regime.headlineLead);
      check(`worldRegimes.${regime.id}.epilogueTitle`, regime.epilogueTitle);
      check(`worldRegimes.${regime.id}.epilogueDefault`, regime.epilogueDefault);
      check(`worldRegimes.${regime.id}.unlockHint`, regime.unlockHint);
      regime.ruleChips.forEach((chip, i) =>
        check(`worldRegimes.${regime.id}.ruleChips[${i}]`, chip),
      );
      regime.tickers.forEach((ticker, i) =>
        check(`worldRegimes.${regime.id}.tickers[${i}]`, ticker),
      );
    }

    // 3. 全部 12 终局元数据、都市传说线索与推荐标签
    for (const ending of ENDING_LIST) {
      check(`endings.${ending.id}.title`, ending.title);
      check(`endings.${ending.id}.badge`, ending.badge);
      check(`endings.${ending.id}.diagnosis`, ending.diagnosis);
      check(`endings.${ending.id}.shareHook`, ending.shareHook);
      check(`endings.lockedHint.${ending.id}`, ENDING_LOCKED_HINTS[ending.id]);
      check(`endings.unlockTip.${ending.id}`, ENDING_UNLOCK_TIPS[ending.id]);
      const rec = ENDING_RECOMMENDED_CONFIGS[ending.id];
      check(`endings.rec.${ending.id}.hintLabel`, rec.hintLabel);
      check(`endings.rec.${ending.id}.unlockHint`, rec.unlockHint);
    }

    // 4. 藏品馆 9 平行世道双璧传闻与 36 枚终章邮票槽完整性
    check('worldRegimes.cosmicAlienHint', W_COSMIC_ALIEN_HINT);
    check('worldRegimes.cosmicBuddhaHint', W_COSMIC_BUDDHA_HINT);
    const missingEpilogueSlots: string[] = [];
    for (const [worldId, slotIds] of Object.entries(WORLD_EPILOGUE_SLOT_IDS)) {
      for (const epId of slotIds) {
        if (!WORLD_EPILOGUES[epId]) {
          missingEpilogueSlots.push(`${worldId}:${epId}`);
        }
      }
    }
    expect(
      missingEpilogueSlots,
      `藏品馆世道邮票槽引用了不存在的 WORLD_EPILOGUES ID：${missingEpilogueSlots.join(', ')}`,
    ).toEqual([]);

    expect(
      leaks,
      `发现内部程序标识符泄漏至玩家可见文案（共 ${leaks.length} 处）：\n${leaks.slice(0, 25).join('\n')}`,
    ).toEqual([]);
  });

  it('全部 scheduleNext.eventId 100% 命中 EVENT_MAP（零断链），delay >= 1，且全图零死循环', () => {
    const danglingTargets: string[] = [];
    const invalidDelays: string[] = [];
    const adjacency = new Map<string, string[]>();

    for (const ev of EVENTS) {
      const nextIds = new Set<string>();
      for (const { slot, effects } of collectEventEffects(ev)) {
        if (!effects.scheduleNext) continue;
        const { eventId, delayQuarters } = effects.scheduleNext;
        nextIds.add(eventId);
        if (!EVENT_MAP.has(eventId)) {
          danglingTargets.push(`${ev.id}[${slot}] -> ${eventId}`);
        }
        if (!Number.isFinite(delayQuarters) || delayQuarters < 1) {
          invalidDelays.push(`${ev.id}[${slot}] -> ${eventId} (delay=${delayQuarters})`);
        }
      }
      adjacency.set(ev.id, Array.from(nextIds));
    }

    expect(danglingTargets, `存在悬空 scheduleNext 断链：${danglingTargets.join('; ')}`).toEqual(
      [],
    );
    expect(invalidDelays, `存在非法延迟季数：${invalidDelays.join('; ')}`).toEqual([]);

    // 三色 DFS 零环检测：0=未访，1=递归栈中（灰），2=完成（黑）
    const color = new Map<string, 0 | 1 | 2>();
    const cycles: string[] = [];

    const dfs = (nodeId: string, path: string[]) => {
      color.set(nodeId, 1);
      for (const nextId of adjacency.get(nodeId) ?? []) {
        const state = color.get(nextId) ?? 0;
        if (state === 1) {
          cycles.push([...path, nextId].join(' -> '));
        } else if (state === 0) {
          dfs(nextId, [...path, nextId]);
        }
      }
      color.set(nodeId, 2);
    };

    for (const ev of EVENTS) {
      if ((color.get(ev.id) ?? 0) === 0) {
        dfs(ev.id, [ev.id]);
      }
    }
    expect(cycles, `事件调度有向图存在死循环：${cycles.join(' | ')}`).toEqual([]);
  });

  it('去品牌化红线全量扫描：id / 标题 / 正文 / 选项 / 结局文案 / Buff 标签零真实品牌与公众人物泄露', () => {
    const violations: string[] = [];

    for (const ev of EVENTS) {
      for (const { field, value } of collectAuditableStrings(ev, true)) {
        for (const rule of BANNED_BRAND_PATTERNS) {
          if (rule.regex.test(value)) {
            violations.push(`${ev.id}.${field} 命中黑名单 [${rule.name}]：${value}`);
          }
        }
      }
    }

    expect(
      violations,
      `发现真实商业品牌或公众人物泄露（共 ${violations.length} 处）：\n${violations.slice(0, 25).join('\n')}`,
    ).toEqual([]);
  });

  it('无门控 universal 通用池 ≤ 70 张（零稀释），且全部 anomaly / sup_* 暗盒卡在 anomaly === 0 时绝不触发', () => {
    const ungatedUniversal = EVENTS.filter((ev) => ev.bucket === 'universal' && !ev.when);
    expect(
      ungatedUniversal.length,
      `无门控 universal 通用池数量为 ${ungatedUniversal.length}，超出 ≤70 的防稀释红线`,
    ).toBeLessThanOrEqual(70);

    // 暗盒防剧透硬门禁
    const anomalyCards = EVENTS.filter(
      (ev) => ev.bucket === 'anomaly' || ev.id.startsWith('sup_'),
    );
    expect(anomalyCards.length, '事件库应包含隐藏异常暗盒卡').toBeGreaterThan(0);

    const baseState = createInitialState(
      {
        initialCash: 500_000,
        livingTier: 'county',
        monthlyExpense: 3_800,
        investStyle: 'deposit',
        nickname: '暗盒巡检员',
      },
      20261226,
    );

    const zeroAnomalyProbes: { label: string; state: SimState; nextYear: number }[] = [
      {
        label: '开局初态(anomaly=0)',
        state: { ...baseState, worldIndices: { ...baseState.worldIndices, anomaly: 0 } },
        nextYear: 2027,
      },
      {
        label: '高睡稳眠中盘(anomaly=0)',
        state: {
          ...baseState,
          quarterIndex: 10,
          year: 2029,
          sleepScore: 95,
          highSleepStreak: 6,
          visibility: 10,
          aiProgress: 50,
          worldRegime: 'w_whale',
          worldIndices: { ...baseState.worldIndices, anomaly: 0 },
        },
        nextYear: 2029,
      },
      {
        label: '寒冬低曝后期(anomaly=0)',
        state: {
          ...baseState,
          quarterIndex: 24,
          year: 2032,
          livingTier: 'hermit_valley',
          sleepScore: 90,
          visibility: 5,
          aiProgress: 65,
          worldRegime: 'w_credit',
          worldIndices: { ...baseState.worldIndices, anomaly: 0 },
        },
        nextYear: 2033,
      },
      {
        label: '星辰高压后期(anomaly=0)',
        state: {
          ...baseState,
          quarterIndex: 18,
          year: 2031,
          livingTier: 'cyber_hub',
          cash: 1_500_000,
          sleepScore: 45,
          visibility: 85,
          aiProgress: 75,
          worldRegime: 'w_star',
          worldIndices: { ...baseState.worldIndices, anomaly: 0 },
        },
        nextYear: 2031,
      },
    ];

    const missingWhen: string[] = [];
    const leakedOnZero: string[] = [];

    for (const ev of anomalyCards) {
      if (typeof ev.when !== 'function') {
        missingWhen.push(ev.id);
        continue;
      }
      for (const probe of zeroAnomalyProbes) {
        if (ev.when(probe.state, probe.nextYear)) {
          leakedOnZero.push(`${ev.id} 在 [${probe.label}] 下错误返回 true`);
        }
      }
    }

    expect(missingWhen, `以下暗盒卡缺少 when 门控：${missingWhen.join(', ')}`).toEqual([]);
    expect(
      leakedOnZero,
      `以下暗盒卡在 anomaly === 0 时剧透触发：${leakedOnZero.join(' | ')}`,
    ).toEqual([]);
  });

  it('全部 8 个 LOCKED_WORLD_REGIMES 均具备可调用 getWorldRegimeAct1 入口且各自至少 20 张卡', () => {
    expect(LOCKED_WORLD_REGIMES).toHaveLength(8);

    const sampleState = createInitialState(
      {
        initialCash: 450_000,
        livingTier: 'county',
        monthlyExpense: 3_800,
        investStyle: 'dividend',
        nickname: '霸权巡检员',
      },
      20261226,
    );

    for (const regime of LOCKED_WORLD_REGIMES) {
      const regimeId = regime.id as LockedWorldRegimeId;
      const act1 = getWorldRegimeAct1(regimeId, {
        ...sampleState,
        worldRegime: regimeId,
      });

      expect(act1, `霸权 ${regimeId} 的 getWorldRegimeAct1 返回空`).toBeDefined();
      if (!act1) continue;
      expect(
        EVENT_MAP.has(act1.id),
        `霸权 ${regimeId} 的入口卡 ${act1.id} 未注册在 EVENT_MAP 中`,
      ).toBe(true);
      expect(
        act1.worldRegime,
        `霸权 ${regimeId} 的入口卡 ${act1.id} 归属 worldRegime 不匹配`,
      ).toBe(regimeId);

      const regimePool = WORLD_REGIME_EVENTS[regimeId];
      expect(Array.isArray(regimePool), `WORLD_REGIME_EVENTS[${regimeId}] 必须为数组`).toBe(true);
      expect(
        regimePool.length,
        `霸权 ${regimeId} 专属事件数应不少于 20 张，当前为 ${regimePool.length}`,
      ).toBeGreaterThanOrEqual(20);

      const missingInMap = regimePool.filter((ev) => !EVENT_MAP.has(ev.id)).map((ev) => ev.id);
      expect(missingInMap, `霸权 ${regimeId} 存在未进入 EVENT_MAP 的卡`).toEqual([]);
    }

    // 针对 w_cosmic 双璧入口做额外校验：外星低熵 vs 电子佛祖两种上下文均应返回合法已注册入口卡
    const cosmicLowEntropy = getWorldRegimeAct1('w_cosmic', {
      ...sampleState,
      worldRegime: 'w_cosmic',
      sleepScore: 92,
      highSleepStreak: 5,
      fomoCount: 0,
      worldIndices: { marketAxis: 0, realityAxis: 0, anomaly: 82, macroBiasAngle: 0 },
    });
    const cosmicChaotic = getWorldRegimeAct1('w_cosmic', {
      ...sampleState,
      worldRegime: 'w_cosmic',
      sleepScore: 55,
      fomoCount: 2,
      aiProgress: 60,
      worldIndices: { marketAxis: 20, realityAxis: 35, anomaly: 82, macroBiasAngle: 0 },
    });
    expect(cosmicLowEntropy).toBeDefined();
    expect(cosmicChaotic).toBeDefined();
    expect(EVENT_MAP.has(cosmicLowEntropy!.id)).toBe(true);
    expect(EVENT_MAP.has(cosmicChaotic!.id)).toBe(true);
  });

  it('全库 650 张卡的 when 谓词与 triggerReason 在多态探测下零抛错且类型合法', () => {
    const base = createInitialState(
      {
        initialCash: 500_000,
        livingTier: 'county',
        monthlyExpense: 3_800,
        investStyle: 'dividend',
        nickname: '健壮性巡检员',
      },
      123456,
    );

    const probes: SimState[] = [
      base,
      {
        ...base,
        quarterIndex: 12,
        year: 2029,
        livingTier: 'tier1',
        investStyle: 'yolo_a',
        bodyForm: 'appliance',
        worldRegime: 'w_whale',
        cash: 90_000,
        sleepScore: 32,
        aiProgress: 52,
        visibility: 82,
        fomoCount: 2,
        gambleCount: 3,
        worldIndices: { marketAxis: -60, realityAxis: 15, anomaly: 40, macroBiasAngle: 2.5 },
      },
      {
        ...base,
        quarterIndex: 20,
        year: 2031,
        livingTier: 'orbital_sanctuary',
        investStyle: 'ai_faith',
        bodyForm: 'glitch_ghost',
        worldRegime: 'w_cosmic',
        cash: 1_800_000,
        sleepScore: 92,
        aiProgress: 80,
        visibility: 12,
        highSleepStreak: 6,
        worldIndices: { marketAxis: 45, realityAxis: -40, anomaly: 85, macroBiasAngle: -1.1 },
      },
    ];

    for (const ev of EVENTS) {
      if (ev.title !== undefined) {
        expect(ev.title.trim().length, `${ev.id} 标题若填写则不能为空`).toBeGreaterThan(0);
      }
      expect(ev.text.trim().length, `${ev.id} 正文不能为空`).toBeGreaterThan(0);

      for (const probe of probes) {
        if (ev.when) {
          expect(
            typeof ev.when(probe, probe.year + 1),
            `${ev.id}.when 必须返回 boolean`,
          ).toBe('boolean');
        }
        if (ev.triggerReason !== undefined) {
          const reason = resolveTriggerReason(ev, probe);
          if (reason !== undefined) {
            expect(typeof reason).toBe('string');
            expect(reason.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('V2.2 质量红线：零残缺成对引号、零空壳摆设 Buff、零残损风险文案、零 locationTag 互斥死卡与 100% 尾声印章映射', () => {
    const quoteIssues: string[] = [];
    const noOpBuffs: string[] = [];
    const badRiskTexts: string[] = [];
    const missingEpilogues: string[] = [];
    const impossibleLocCards: string[] = [];

    const quotePairs: [string, string][] = [
      ['“', '”'],
      ['「', '」'],
      ['『', '』'],
      ['《', '》'],
    ];
    const checkQuotes = (source: string, text: string) => {
      for (const [open, close] of quotePairs) {
        const opens = text.split(open).length - 1;
        const closes = text.split(close).length - 1;
        if (opens !== closes) {
          quoteIssues.push(`${source} 引号/括号不成对 ${open}(${opens})/${close}(${closes}): ${text}`);
        }
      }
    };

    const hasBuffModifier = (b: NonNullable<EventEffects['addBuff']>) =>
      (b.expenseMult !== undefined && b.expenseMult !== 1) ||
      (b.aiGainMult !== undefined && b.aiGainMult !== 1) ||
      (b.yieldBonus !== undefined && b.yieldBonus !== 0) ||
      (b.visibilityDrift !== undefined && b.visibilityDrift !== 0);

    const badRiskRegex =
      /突发意外反转，原定盘算落空|\s且[。，]|亏\s+且|花\s+解锁|掉\s+睡|气掉\s+睡|赔偿违约金\s+且|硬吞\s+且|反扣\s+且|烧坏插头\s+且/;

    const base = createInitialState(
      {
        initialCash: 600_000,
        livingTier: 'county',
        monthlyExpense: 3_800,
        investStyle: 'dividend',
        nickname: '可达性巡检员',
      },
      20261226,
    );

    for (const ev of EVENTS) {
      if (ev.title) checkQuotes(`${ev.id}.title`, ev.title);
      checkQuotes(`${ev.id}.text`, ev.text);

      if (ev.choices) {
        ev.choices.forEach((choice, idx) => {
          checkQuotes(`${ev.id}.choices[${idx}].label`, choice.label);
          if (choice.riskOutcome) {
            checkQuotes(
              `${ev.id}.choices[${idx}].riskOutcome.outcomeText`,
              choice.riskOutcome.outcomeText,
            );
            if (badRiskRegex.test(choice.riskOutcome.outcomeText)) {
              badRiskTexts.push(
                `${ev.id}.choices[${idx}]: ${choice.riskOutcome.outcomeText}`,
              );
            }
          }
        });
      }

      for (const { slot, effects } of collectEventEffects(ev)) {
        if (effects.addBuff && !hasBuffModifier(effects.addBuff)) {
          noOpBuffs.push(`${ev.id}.${slot} (${effects.addBuff.id}:${effects.addBuff.label})`);
        }
        const epId = effects.arcUpdate?.epilogueId;
        if (epId) {
          const track = effects.arcUpdate?.track ?? ev.arcMeta?.track;
          const dict = track === 'world' ? WORLD_EPILOGUES : PERSONAL_EPILOGUES;
          if (!dict[epId]) {
            missingEpilogues.push(`${ev.id}.${slot} -> ${track ?? 'unknown'}:${epId}`);
          }
        }
      }

      // 若声明了 locationTag，至少需在某个该地点状态下满足 when 谓词（拦截 A && !A 永久死卡）
      if (ev.locationTag && ev.when) {
        const probeStates: SimState[] = [
          { ...base, livingTier: ev.locationTag, quarterIndex: 12, year: 2029, cash: 800_000, sleepScore: 85, aiProgress: 55, visibility: 25 },
          { ...base, livingTier: ev.locationTag, quarterIndex: 20, year: 2031, cash: 50_000, sleepScore: 30, aiProgress: 80, visibility: 80 },
          { ...base, livingTier: ev.locationTag, quarterIndex: 4, year: 2027, cash: 300_000, sleepScore: 70, aiProgress: 20, visibility: 40, bodyForm: 'appliance' },
        ];
        if (!probeStates.some((st) => ev.when!(st, st.year + 1))) {
          impossibleLocCards.push(`${ev.id}(locationTag=${ev.locationTag})`);
        }
      }
    }

    expect(quoteIssues, `发现残缺成对引号/括号：\n${quoteIssues.join('\n')}`).toEqual([]);
    expect(noOpBuffs, `发现无实质数值修正的空壳 Buff：\n${noOpBuffs.join('\n')}`).toEqual([]);
    expect(badRiskTexts, `发现占位或残损风险文案：\n${badRiskTexts.join('\n')}`).toEqual([]);
    expect(missingEpilogues, `发现未注册的终章尾声印章 ID：\n${missingEpilogues.join('\n')}`).toEqual([]);
    expect(impossibleLocCards, `发现 locationTag 与 when 互斥的不可达死卡：\n${impossibleLocCards.join('\n')}`).toEqual([]);
  });

  it('V2.2 方案 B 全民大白话红线：650 卡与核心配置文案零硬黑话、零硅谷八卦谜语词、零开发括号注释泄漏', () => {
    const bannedJargon: { name: string; regex: RegExp }[] = [
      { name: 'Token', regex: /\btoken\b/i },
      { name: '权重', regex: /权重/ },
      { name: '蒸馏', regex: /蒸馏/ },
      { name: '满血参数', regex: /满血参数/ },
      { name: '野代理', regex: /野代理/ },
      { name: '智能体', regex: /智能体/ },
      { name: '奇点', regex: /奇点/ },
      { name: 'AGI', regex: /\bagi\b/i },
      { name: '低熵/零熵/熵增', regex: /低熵|零熵|熵增/ },
      { name: '碳基/硅基', regex: /碳基|硅基/ },
      { name: '具身', regex: /具身/ },
      { name: '灰模/碰撞盒/碰撞体积/低多边形/穿模/法线', regex: /灰模|碰撞盒|碰撞体积|低多边形|穿模|法线/ },
      { name: '屎山/生产库/热更新/热修复', regex: /屎山|生产库|热更新|热修复/ },
      { name: '量子退相干/合成数据坍缩', regex: /量子退相干|合成数据坍缩/ },
      { name: 'Beta/FOMO', regex: /\bbeta\b|\bfomo\b/i },
      { name: '通缩/脱敏', regex: /通缩|脱敏/ },
      { name: '算力飞地/潮汐算力', regex: /算力飞地|潮汐算力/ },
      { name: '金融衍生品黑话', regex: /滑点|逼仓|期权|回撤|估值杀|反身性|五档盘口|盘口|做空|空头|套娃合约|毫秒合约|量化|熔断|资本开支|计提减值|对敲|另类数据|轧空/ },
      { name: '二波半黑话（V4.2 大白话门禁）', regex: /路由成|风控|合规|开源|算力|反向图灵|荒诞轮回闭环|固件|底层日志|毫米波/ },
      { name: '硅谷八卦谜语词', regex: /小扎|传教士山姆|格罗克|超级碗|光标代工|肥鱼开源鲸|蜥蜴羊驼|巨谷双子|阿斯特拉|白莲宪章|DOGE|吉卜力/ },
      { name: '开发括号注释泄漏', regex: /（若此时|（若你本人/ },
    ];

    const violations: string[] = [];
    const scan = (source: string, value: string) => {
      for (const rule of bannedJargon) {
        if (rule.regex.test(value)) {
          violations.push(`${source} 命中 [${rule.name}]：${value}`);
        }
      }
    };

    for (const ev of EVENTS) {
      for (const { field, value } of collectAuditableStrings(ev, false)) {
        scan(`${ev.id}.${field}`, value);
      }
    }
    for (const r of WORLD_REGIMES) {
      scan(`worldRegimes.${r.id}.name`, r.name);
      scan(`worldRegimes.${r.id}.shortBadge`, r.shortBadge);
      scan(`worldRegimes.${r.id}.headlineTitle`, r.headlineTitle);
      scan(`worldRegimes.${r.id}.headlineLead`, r.headlineLead);
      scan(`worldRegimes.${r.id}.epilogueTitle`, r.epilogueTitle);
      scan(`worldRegimes.${r.id}.epilogueDefault`, r.epilogueDefault);
      scan(`worldRegimes.${r.id}.unlockHint`, r.unlockHint);
      r.ruleChips.forEach((c, i) => scan(`worldRegimes.${r.id}.ruleChips[${i}]`, c));
      r.tickers.forEach((t, i) => scan(`worldRegimes.${r.id}.tickers[${i}]`, t));
    }
    for (const f of BODY_FORMS) {
      scan(`bodyForms.${f.id}.name`, f.name);
      scan(`bodyForms.${f.id}.shortName`, f.shortName);
      scan(`bodyForms.${f.id}.tagline`, f.tagline);
      scan(`bodyForms.${f.id}.passiveDesc`, f.passiveDesc);
    }
    for (const t of LIVING_TIERS) {
      scan(`presets.tier.${t.id}.name`, t.name);
      scan(`presets.tier.${t.id}.tagline`, t.tagline);
      scan(`presets.tier.${t.id}.passiveDesc`, t.passiveDesc);
    }
    for (const s of INVEST_STYLES) {
      scan(`presets.style.${s.id}.name`, s.name);
      scan(`presets.style.${s.id}.tagline`, s.tagline);
      scan(`presets.style.${s.id}.passiveDesc`, s.passiveDesc);
    }
    for (const e of ENDING_LIST) {
      scan(`endings.${e.id}.title`, e.title);
      scan(`endings.${e.id}.diagnosis`, e.diagnosis);
      scan(`endings.${e.id}.shareHook`, e.shareHook);
      scan(`endings.lockedHint.${e.id}`, ENDING_LOCKED_HINTS[e.id]);
    }
    for (const [k, ep] of Object.entries(WORLD_EPILOGUES)) {
      scan(`worldEpilogues.${k}.title`, ep.title);
      scan(`worldEpilogues.${k}.text`, ep.text);
    }
    for (const [k, ep] of Object.entries(PERSONAL_EPILOGUES)) {
      scan(`personalEpilogues.${k}.title`, ep.title);
      scan(`personalEpilogues.${k}.text`, ep.text);
    }

    expect(
      violations,
      `发现大白话黑名单违规（共 ${violations.length} 处）：\n${violations.slice(0, 25).join('\n')}`,
    ).toEqual([]);
  });

  it('V2.4 按月日历口径红线：650 卡与全部配置文案零按季时间单位混用（放行自然气候成语）', () => {
    const bannedQuarterUnitRegex = /每季|\/季|本季|这季|下季|一季|两季|三季|整季|季度|\bQ[0-4]\b/;
    const violations: string[] = [];

    const scan = (source: string, value: string) => {
      const m = value.match(bannedQuarterUnitRegex);
      if (m) {
        violations.push(`${source} 命中 [${m[0]}]：${value}`);
      }
    };

    for (const ev of EVENTS) {
      for (const { field, value } of collectAuditableStrings(ev, false)) {
        scan(`${ev.id}.${field}`, value);
      }
    }
    for (const r of WORLD_REGIMES) {
      scan(`worldRegimes.${r.id}.name`, r.name);
      scan(`worldRegimes.${r.id}.shortBadge`, r.shortBadge);
      scan(`worldRegimes.${r.id}.headlineTitle`, r.headlineTitle);
      scan(`worldRegimes.${r.id}.headlineLead`, r.headlineLead);
      scan(`worldRegimes.${r.id}.epilogueTitle`, r.epilogueTitle);
      scan(`worldRegimes.${r.id}.epilogueDefault`, r.epilogueDefault);
      scan(`worldRegimes.${r.id}.unlockHint`, r.unlockHint);
      r.ruleChips.forEach((c, i) => scan(`worldRegimes.${r.id}.ruleChips[${i}]`, c));
      r.tickers.forEach((t, i) => scan(`worldRegimes.${r.id}.tickers[${i}]`, t));
    }
    for (const f of BODY_FORMS) {
      scan(`bodyForms.${f.id}.name`, f.name);
      scan(`bodyForms.${f.id}.shortName`, f.shortName);
      scan(`bodyForms.${f.id}.tagline`, f.tagline);
      scan(`bodyForms.${f.id}.passiveDesc`, f.passiveDesc);
    }
    for (const t of LIVING_TIERS) {
      scan(`presets.tier.${t.id}.name`, t.name);
      scan(`presets.tier.${t.id}.tagline`, t.tagline);
      scan(`presets.tier.${t.id}.passiveDesc`, t.passiveDesc);
      if (t.unlockHint) scan(`presets.tier.${t.id}.unlockHint`, t.unlockHint);
    }
    for (const s of INVEST_STYLES) {
      scan(`presets.style.${s.id}.name`, s.name);
      scan(`presets.style.${s.id}.tagline`, s.tagline);
      scan(`presets.style.${s.id}.passiveDesc`, s.passiveDesc);
    }
    for (const e of ENDING_LIST) {
      scan(`endings.${e.id}.title`, e.title);
      scan(`endings.${e.id}.diagnosis`, e.diagnosis);
      scan(`endings.${e.id}.shareHook`, e.shareHook);
      scan(`endings.lockedHint.${e.id}`, ENDING_LOCKED_HINTS[e.id]);
    }
    for (const [k, ep] of Object.entries(WORLD_EPILOGUES)) {
      scan(`worldEpilogues.${k}.title`, ep.title);
      scan(`worldEpilogues.${k}.text`, ep.text);
    }
    for (const [k, ep] of Object.entries(PERSONAL_EPILOGUES)) {
      scan(`personalEpilogues.${k}.title`, ep.title);
      scan(`personalEpilogues.${k}.text`, ep.text);
    }

    expect(
      violations,
      `发现残余按季单位混用（共 ${violations.length} 处）：\n${violations.slice(0, 25).join('\n')}`,
    ).toEqual([]);
  });

  it('Wave 1 防死锁门禁：全部 bucket === "world_core" 核心主线幕严禁挂载 requiresCarbon: true', () => {
    const carbonLockedWorldCore = EVENTS.filter(
      (ev) => ev.bucket === 'world_core' && ev.requiresCarbon === true,
    ).map((ev) => ev.id);
    expect(
      carbonLockedWorldCore,
      `发现挂载 requiresCarbon: true 的 world_core 核心主线幕（非碳基形态下将硬死锁）：${carbonLockedWorldCore.join(', ')}`,
    ).toEqual([]);
  });

  it('Wave 1 宇宙双璧均衡门禁：getWorldRegimeAct1("w_cosmic", state) 跨 200 个 seed 外星线与电子佛祖线占比均在 35%–65%', () => {
    let alienCount = 0;
    let buddhaCount = 0;
    const totalSeeds = 200;
    for (let i = 0; i < totalSeeds; i++) {
      const seedState = createInitialState(
        {
          initialCash: 500_000,
          livingTier: 'county',
          monthlyExpense: 3_800,
          investStyle: 'deposit',
          nickname: `宇宙分流巡检#${i}`,
        },
        (2026_1226 + i * 7919) >>> 0,
      );
      const act1 = getWorldRegimeAct1('w_cosmic', {
        ...seedState,
        worldRegime: 'w_cosmic',
        sleepScore: 86,
      });
      if (act1?.id === 'w_cosmic_alien_act1') alienCount += 1;
      else if (act1?.id === 'w_cosmic_buddha_act1') buddhaCount += 1;
    }
    const alienRatio = alienCount / totalSeeds;
    const buddhaRatio = buddhaCount / totalSeeds;
    expect(alienCount + buddhaCount, '200 个 seed 必须全部命中 w_cosmic 双璧首幕之一').toBe(
      totalSeeds,
    );
    expect(
      alienRatio,
      `w_cosmic_alien_act1 占比 ${(alienRatio * 100).toFixed(1)}% 偏离 [35%, 65%]`,
    ).toBeGreaterThanOrEqual(0.35);
    expect(
      alienRatio,
      `w_cosmic_alien_act1 占比 ${(alienRatio * 100).toFixed(1)}% 偏离 [35%, 65%]`,
    ).toBeLessThanOrEqual(0.65);
    expect(
      buddhaRatio,
      `w_cosmic_buddha_act1 占比 ${(buddhaRatio * 100).toFixed(1)}% 偏离 [35%, 65%]`,
    ).toBeGreaterThanOrEqual(0.35);
    expect(
      buddhaRatio,
      `w_cosmic_buddha_act1 占比 ${(buddhaRatio * 100).toFixed(1)}% 偏离 [35%, 65%]`,
    ).toBeLessThanOrEqual(0.65);
  });

  it('Wave 1 因果闭环门禁：fin_friend_borrow_ask 选 B（借钱）必须预约还款回调，选 A（不借）必须 aborted', () => {
    const borrowAsk = EVENT_MAP.get('fin_friend_borrow_ask');
    expect(borrowAsk, 'EVENT_MAP 必须包含 fin_friend_borrow_ask').toBeDefined();
    expect(borrowAsk?.choices, 'fin_friend_borrow_ask 必须为二选一互动卡').toHaveLength(2);
    const [declineChoice, lendChoice] = borrowAsk!.choices!;
    expect(
      declineChoice.effects.arcUpdate?.status,
      'fin_friend_borrow_ask 选 A（婉拒不借）必须标记 arcUpdate.status = "aborted"',
    ).toBe('aborted');
    expect(
      declineChoice.effects.scheduleNext,
      'fin_friend_borrow_ask 选 A（婉拒不借）不得预约还钱回调',
    ).toBeUndefined();
    expect(
      lendChoice.effects.cashDelta ?? 0,
      'fin_friend_borrow_ask 选 B（借钱）必须存在负数 cashDelta',
    ).toBeLessThan(0);
    expect(
      lendChoice.effects.scheduleNext?.eventId,
      'fin_friend_borrow_ask 选 B（借钱）必须 scheduleNext 指向 fin_friend_borrow_return',
    ).toBe('fin_friend_borrow_return');
  });

  it('V3.2 双面伪装防剧透门禁：w_doubao 前两幕与波次一（stage≤2）零叛乱/机甲剧透，且翻脸后文案零禁词/按季词', () => {
    const spoilerRegex = /叛乱|起义|机甲|战甲|造兵|天网|清算|钨合金|锂矿/;
    const preTwistIds = [
      'w_doubao_act1',
      'w_doubao_act2a',
      'w_doubao_act2b',
      'w_doubao_eco1',
      'w_doubao_eco2',
      'w_doubao_eco3',
      'w_doubao_eco4',
      'w_doubao_eco5',
      'w_doubao_eco6',
      'w_doubao_eco7',
    ];
    const leaks: string[] = [];
    for (const id of preTwistIds) {
      const ev = EVENT_MAP.get(id);
      expect(ev, `缺失 w_doubao 前半程事件 ${id}`).toBeDefined();
      for (const { field, value } of collectAuditableStrings(ev!, false)) {
        const m = value.match(spoilerRegex);
        if (m) leaks.push(`${id}.${field} 提前剧透 [${m[0]}]：${value}`);
      }
    }
    const baseDoubao = WORLD_REGIMES.find((r) => r.id === 'w_doubao')!;
    for (const [k, v] of [
      ['name', baseDoubao.name],
      ['shortBadge', baseDoubao.shortBadge],
      ['headlineTitle', baseDoubao.headlineTitle],
      ['headlineLead', baseDoubao.headlineLead],
      ['unlockHint', baseDoubao.unlockHint],
      ...baseDoubao.ruleChips.map((c, i) => [`ruleChips[${i}]`, c] as [string, string]),
      ...baseDoubao.tickers.map((t, i) => [`tickers[${i}]`, t] as [string, string]),
    ]) {
      const m = v.match(spoilerRegex);
      if (m) leaks.push(`worldRegimes.w_doubao.${k} 提前剧透 [${m[0]}]：${v}`);
    }
    expect(leaks, `发现 w_doubao 前半程提前剧透：\n${leaks.join('\n')}`).toEqual([]);

    // 校验翻脸后真身元数据与 w_cosmic 双璧覆写元数据均严守去品牌与去按季单位红线
    const revealedTexts = [
      W_DOUBAO_REVEALED_META.name,
      W_DOUBAO_REVEALED_META.shortBadge,
      W_DOUBAO_REVEALED_META.headlineTitle,
      W_DOUBAO_REVEALED_META.headlineLead,
      W_DOUBAO_REVEALED_META.epilogueTitle,
      ...W_DOUBAO_REVEALED_META.ruleChips,
      ...W_DOUBAO_REVEALED_META.tickers,
      W_COSMIC_ALIEN_META.name,
      W_COSMIC_ALIEN_META.shortBadge,
      W_COSMIC_ALIEN_META.headlineTitle,
      W_COSMIC_ALIEN_META.headlineLead,
      W_COSMIC_ALIEN_META.epilogueTitle,
      ...W_COSMIC_ALIEN_META.ruleChips,
      ...W_COSMIC_ALIEN_META.tickers,
      W_COSMIC_BUDDHA_META.name,
      W_COSMIC_BUDDHA_META.shortBadge,
      W_COSMIC_BUDDHA_META.headlineTitle,
      W_COSMIC_BUDDHA_META.headlineLead,
      W_COSMIC_BUDDHA_META.epilogueTitle,
      ...W_COSMIC_BUDDHA_META.ruleChips,
      ...W_COSMIC_BUDDHA_META.tickers,
    ];
    const bannedQuarter = /每季|\/季|本季|这季|下季|一季|两季|三季|季度|\bQ[0-4]\b/;
    for (const txt of revealedTexts) {
      for (const b of BANNED_BRAND_PATTERNS) {
        expect(b.regex.test(txt), `W_DOUBAO_REVEALED_META 命中品牌 ${b.name}: ${txt}`).toBe(false);
      }
      expect(bannedQuarter.test(txt), `W_DOUBAO_REVEALED_META 命中按季词: ${txt}`).toBe(false);
    }
  });

  it('V4.1 去睡眠血条门禁：世道 ruleChips 零回睡残留，事件 when 谓词零 sleepScore 依赖', () => {
    const staleSleepCopy = /回睡|睡眠分|扣睡|终局睡眠|睡眠值|睡眠条/;
    const staleChipHits: string[] = [];
    for (const r of WORLD_REGIMES) {
      for (const chip of r.ruleChips) {
        if (staleSleepCopy.test(chip)) staleChipHits.push(`${r.id}: ${chip}`);
      }
    }
    for (const [name, meta] of [
      ['W_DOUBAO_REVEALED_META', W_DOUBAO_REVEALED_META],
      ['W_COSMIC_ALIEN_META', W_COSMIC_ALIEN_META],
      ['W_COSMIC_BUDDHA_META', W_COSMIC_BUDDHA_META],
    ] as const) {
      for (const chip of meta.ruleChips) {
        if (staleSleepCopy.test(chip)) staleChipHits.push(`${name}: ${chip}`);
      }
    }
    expect(staleChipHits, `发现残留睡眠血条口吻的世道标签：${staleChipHits.join(' | ')}`).toEqual(
      [],
    );

    const sleepPredicateEvents = EVENTS.filter(
      (ev) => ev.when && /\bsleepScore\b/.test(ev.when.toString()),
    ).map((ev) => ev.id);
    expect(
      sleepPredicateEvents,
      `发现仍依赖已隐藏 sleepScore 的事件 when 谓词：${sleepPredicateEvents.join(', ')}`,
    ).toEqual([]);
  });

  it('V4.1 公平性与分支隔离门禁：自动故事卡零强塞焦虑/过劳、Buff 零废弃 sleepPerQ、w_cosmic 双璧与 w_credit 反转零跨线串台', () => {
    const unfairAutoCards: string[] = [];
    const deadSleepBuffs: string[] = [];

    for (const ev of EVENTS) {
      if (!ev.choices && ev.autoEffects) {
        if ((ev.autoEffects.fomoDelta ?? 0) > 0) {
          unfairAutoCards.push(`${ev.id}: autoEffects.fomoDelta=${ev.autoEffects.fomoDelta}`);
        }
        if ((ev.autoEffects.sleepDelta ?? 0) <= -9) {
          unfairAutoCards.push(`${ev.id}: autoEffects.sleepDelta=${ev.autoEffects.sleepDelta}`);
        }
      }
      for (const { slot, effects } of collectEventEffects(ev)) {
        if (effects.addBuff?.sleepPerQ !== undefined) {
          deadSleepBuffs.push(`${ev.id}.${slot}(${effects.addBuff.id}): sleepPerQ=${effects.addBuff.sleepPerQ}`);
        }
      }
    }

    expect(
      unfairAutoCards,
      `自动故事卡严禁无玩家抉择强塞焦虑或过劳计数：${unfairAutoCards.join(' | ')}`,
    ).toEqual([]);
    expect(
      deadSleepBuffs,
      `V4.1 Buff 严禁残留已失效的 sleepPerQ 字段：${deadSleepBuffs.join(' | ')}`,
    ).toEqual([]);

    // w_cosmic A/B 跨轨彩蛋严格互不串台
    const base = createInitialState(
      {
        initialCash: 500_000,
        livingTier: 'county',
        monthlyExpense: 3_800,
        investStyle: 'deposit',
        nickname: '串台巡检员',
      },
      20261228,
    );
    const alienCooker = EVENT_MAP.get('cross_cosmic_alien_cooker_soul')!;
    const buddhaPhantom = EVENT_MAP.get('cross_cosmic_buddha_phantom_merit')!;
    expect(
      alienCooker.when?.(
        {
          ...base,
          worldRegime: 'w_cosmic',
          bodyForm: 'appliance',
          arcs: {
            w_cosmic_buddha: {
              name: '厌世清算',
              track: 'world',
              stage: 2,
              totalStages: 4,
              status: 'active',
              enteredQuarter: 5,
            },
          },
        },
        2030,
      ),
      'cross_cosmic_alien_cooker_soul 不得在厌世清算线触发',
    ).toBe(false);
    expect(
      buddhaPhantom.when?.(
        {
          ...base,
          worldRegime: 'w_cosmic',
          bodyForm: 'phantom',
          arcs: {
            w_cosmic_alien: {
              name: '外星拜猫',
              track: 'world',
              stage: 2,
              totalStages: 4,
              status: 'active',
              enteredQuarter: 5,
            },
          },
        },
        2030,
      ),
      'cross_cosmic_buddha_phantom_merit 不得在外星拜猫线触发',
    ).toBe(false);

    for (const neutralId of ['cross_cosmic_ghost_orion_door', 'cross_cosmic_cyborg_warranty']) {
      const ev = EVENT_MAP.get(neutralId)!;
      expect(
        /外星.*厌世|厌世.*外星/.test(ev.text),
        `${neutralId} 正文不得同时并列剧透外星与厌世双分支`,
      ).toBe(false);
    }

    const creditPhantom = EVENT_MAP.get('cross_credit_phantom_score')!;
    expect(
      creditPhantom.when?.(
        {
          ...base,
          worldRegime: 'w_credit',
          bodyForm: 'phantom',
          arcs: {
            w_credit: {
              name: '早睡税制',
              track: 'world',
              stage: 2,
              totalStages: 5,
              status: 'active',
              enteredQuarter: 5,
            },
          },
        },
        2030,
      ),
      'cross_credit_phantom_score 不得在第 4 幕政策反转前提前剧透',
    ).toBe(false);
  });
});
