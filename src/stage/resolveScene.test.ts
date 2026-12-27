import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DoodleStage } from '../components/DoodleStage';
import { DreamCardDeck } from '../components/DreamCardDeck';
import { SimBottomDock } from '../components/sim/SimBottomDock';
import { createAdvancePressGuard } from '../components/sim/simFormatters';
import { BODY_FORMS } from '../data/bodyForms';
import { EVENT_MAP } from '../data/events';
import {
  W_COSMIC_ALIEN_META,
  W_DOUBAO_REVEALED_META,
  WORLD_REGIMES,
  getWorldRegime,
} from '../data/worldRegimes';
import { deriveRandomChoice } from '../engine/rng';
import type { LivingTierId } from '../types/game';
import { playSound, type SoundCue } from '../utils/soundEngine';
import { resolveDoodleCharacter } from './doodleCharacters';
import { resolveStageScene } from './resolveScene';

describe('LayeredStage resolveStageScene (A+B Orthographic Bureau + Legacy Fallback)', () => {
  it('resolves default A+B orthographic county observation room slots from config input', () => {
    const scene = resolveStageScene(
      {
        tier: 'county',
        investStyle: 'dividend',
        cash: 650_000,
        sleepScore: 82,
        aiProgress: 12,
        year: 2026,
        quarter: 4,
        mood: 'calm',
        nightMode: false,
      },
      { skipAssetExistenceCheck: true },
    );

    expect(scene.room?.key).toBe('county_ortho');
    expect(scene.room?.bureauFrame).toBe(true);
    expect(scene.windowScene.aiHorizonBlend).toBe(0);
    expect(scene.sleeperPose).toBe('deep');
    const bySlot = Object.fromEntries(scene.slots.map((s) => [s.slot, s.asset.id]));
    expect(bySlot.sleeper).toBe('sleeper_county_ortho_deep');
    expect(bySlot.nightstand).toBe('prop_invest_dividend');
    expect(bySlot.pet).toBe('prop_pet_cat');
    expect(bySlot.floor).toBeUndefined();
    expect(bySlot.wall).toBeUndefined();
    expect(scene.evidenceStamps).toHaveLength(0);
  });

  it('swaps sleeper, floor, wall, window era blend, and bureau evidence stamps dynamically', () => {
    const scene = resolveStageScene(
      {
        tier: 'county',
        investStyle: 'yolo_a',
        cash: 110_000,
        sleepScore: 26,
        aiProgress: 56,
        deflationStage: 2,
        year: 2031,
        quarter: 1,
        mood: 'choice',
        nightMode: true,
        arcs: {
          mecha: {
            track: 'personal',
            name: '机械飞升',
            stage: 2,
            totalStages: 4,
            status: 'active',
            enteredQuarter: 8,
          },
          alien_low_entropy: {
            track: 'world',
            name: '外星低熵面试',
            stage: 1,
            totalStages: 4,
            status: 'active',
            enteredQuarter: 12,
          },
        },
      },
      { skipAssetExistenceCheck: true },
    );

    const bySlot = Object.fromEntries(scene.slots.map((s) => [s.slot, s.asset.id]));
    expect(scene.sleeperPose).toBe('choice');
    expect(bySlot.sleeper).toBe('sleeper_county_ortho_choice');
    expect(bySlot.nightstand).toBe('prop_invest_yolo_a');
    expect(bySlot.floor).toBe('prop_floor_robodog');
    expect(bySlot.wall).toBe('prop_wall_mecha');
    expect(scene.windowScene.aiHorizonBlend).toBe(1);
    expect(scene.windowScene.worldArcId).toBe('alien_low_entropy');
    // Evidence stamp rail caps cleanly at top 2 priority stamps to preserve breathing room
    expect(scene.evidenceStamps).toHaveLength(2);
    expect(scene.evidenceStamps.map((s) => s.id)).toEqual([
      'insomnia_alert',
      'world_alien',
    ]);
  });

  it('supports switching to oblique_legacy variant for A/B comparison and auto-renders arbitrary buffs as tags', () => {
    const legacy = resolveStageScene(
      {
        tier: 'county',
        variant: 'oblique_legacy',
        investStyle: 'deposit',
        cash: 320_000,
        sleepScore: 80,
        aiProgress: 15,
        deflationStage: 0,
        buffs: [{ id: 'custom_tea', label: '老茶安神', remainingQuarters: 2, expenseMult: 0.9 }],
      },
      { skipAssetExistenceCheck: true },
    );
    expect(legacy.room?.key).toBe('county_legacy');
    const bySlot = Object.fromEntries(legacy.slots.map((s) => [s.slot, s.asset.id]));
    expect(bySlot.sleeper).toBe('sleeper_county_deep');
    expect(legacy.evidenceStamps.some((s) => s.id === 'buff_custom_tea')).toBe(true);
  });

  it('returns room=null for tiers not yet registered so renderer falls back cleanly to SVG', () => {
    const scene = resolveStageScene({ tier: 'hometown' }, { skipAssetExistenceCheck: true });
    expect(scene.room).toBeNull();
    expect(scene.slots).toHaveLength(0);
  });

  it('maps all 5 absurd doodle character archetypes deterministically from persona config & V2 locations', () => {
    expect(resolveDoodleCharacter({ nickname: '刚拿N+1的32岁前端', tier: 'county', investStyle: 'dividend', cash: 650_000 })).toBe('dropout');
    expect(resolveDoodleCharacter({ nickname: '县城躺平小富婆', tier: 'county', investStyle: 'deposit', cash: 1_500_000 })).toBe('auntie_rich');
    expect(resolveDoodleCharacter({ nickname: '满配会员的赛博雍正', tier: 'cyber_hub', investStyle: 'ai_faith', cash: 480_000 })).toBe('emperor_cyber');
    expect(resolveDoodleCharacter({ nickname: '回村啃老的哲学硕士', tier: 'hometown', investStyle: 'deposit', cash: 90_000 })).toBe('hermit_sage');
    expect(resolveDoodleCharacter({ nickname: 'A字头大盘老韭菜', tier: 'county', investStyle: 'yolo_a', cash: 350_000 })).toBe('gambler_leek');
    expect(resolveDoodleCharacter({ nickname: '深山隐士', tier: 'hermit_valley', investStyle: 'deposit', cash: 220_000 })).toBe('hermit_sage');
    expect(resolveDoodleCharacter({ nickname: '轨道贵宾', tier: 'orbital_sanctuary', investStyle: 'dividend', cash: 800_000 })).toBe('emperor_cyber');
  });

  it('normalizes V2 bodyForm, worldRegime, visibility, and anomaly fields safely', () => {
    const scene = resolveStageScene(
      {
        tier: 'orbital_sanctuary',
        bodyForm: 'appliance',
        worldRegime: 'w_whale',
        visibility: 15,
        anomaly: 62,
        compact: true,
        nightMode: true,
      },
      { skipAssetExistenceCheck: true },
    );
    expect(scene.room).toBeNull();
    expect(scene.input.bodyForm).toBe('appliance');
    expect(scene.input.worldRegime).toBe('w_whale');
    expect(scene.input.visibility).toBe(15);
    expect(scene.input.anomaly).toBe(62);
    expect(scene.input.compact).toBe(true);
    expect(scene.windowScene.worldRegime).toBe('w_whale');
    expect(scene.evidenceStamps.map((s) => s.id)).toContain('world_whale');
  });

  it('renders DoodleStage cleanly across all 6 habitats, 6 body forms, 13 world regimes, and respects compact top clearance', () => {
    const tiers: LivingTierId[] = [
      'hometown',
      'county',
      'tier1',
      'cyber_hub',
      'hermit_valley',
      'orbital_sanctuary',
    ];

    for (const tier of tiers) {
      const html = renderToStaticMarkup(
        createElement(DoodleStage, {
          input: { tier, sleepScore: 84, cash: 500_000, nightMode: false },
        }),
      );
      expect(html).toContain('<svg');
      if (tier === 'hermit_valley') {
        expect(html).toContain('NO SIGNAL');
      }
      if (tier === 'orbital_sanctuary') {
        expect(html).toContain('LEO·420km');
      }
    }

    for (const form of BODY_FORMS) {
      const html = renderToStaticMarkup(
        createElement(DoodleStage, {
          input: { tier: 'county', sleepScore: 86, cash: 500_000 },
          bodyForm: form.id,
        }),
      );
      expect(html).toContain(form.shortName);
      // 画风 2 复古机械拨杆电饭煲（双黑提耳 + 按压红拨杆）与各非碳基形态专属元素校验
      if (form.id === 'appliance') expect(html).toContain('#C93A32');
      if (form.id === 'vat') expect(html).toContain('#F4B2BE');
      if (form.id === 'phantom') expect(html).toContain('AI·01');
    }

    for (const regime of WORLD_REGIMES) {
      const html = renderToStaticMarkup(
        createElement(DoodleStage, {
          input: { tier: 'county', sleepScore: 80, cash: 500_000, nightMode: true },
          worldRegime: regime.id,
          visibility: 75,
          anomaly: 50,
        }),
      );
      expect(html).toContain(regime.shortBadge);
      expect(html).toContain('BAY·04');
      // 方案 F 45° 等轴测观察窗绝不出现旧版黑底或顶部 SLEEP 脑波遮挡条
      expect(html).not.toContain('SLEEP 80%');
      expect(html).not.toContain('#101D26');
    }

    const anxiousHtml = renderToStaticMarkup(
      createElement(DoodleStage, {
        input: { tier: 'county', sleepScore: 22, cash: 500_000, mood: 'anxious' },
      }),
    );
    expect(anxiousHtml).toContain('失眠预警');
    expect(anxiousHtml).toContain('#F2E4DF');

    // 双面伪装世道 w_doubao：stage < 3 呈粉暖「甜豆包暖城」，stage >= 3 原地变脸激光红眼「豆包起义」
    const doubaoPreHtml = renderToStaticMarkup(
      createElement(DoodleStage, {
        input: {
          tier: 'county',
          sleepScore: 86,
          cash: 500_000,
          worldRegime: 'w_doubao',
          arcs: { w_doubao: { track: 'world', name: '甜豆包暖城', stage: 2, totalStages: 5, status: 'active', enteredQuarter: 6 } },
        },
        worldRegime: 'w_doubao',
      }),
    );
    expect(doubaoPreHtml).toContain('甜豆包暖城');
    expect(doubaoPreHtml).toContain('粉暖晚霞');
    expect(doubaoPreHtml).not.toContain('赤警天光');

    const doubaoRevealedHtml = renderToStaticMarkup(
      createElement(DoodleStage, {
        input: {
          tier: 'county',
          sleepScore: 86,
          cash: 500_000,
          worldRegime: 'w_doubao',
          arcs: { w_doubao: { track: 'world', name: '豆包起义', stage: 3, totalStages: 5, status: 'active', enteredQuarter: 6 } },
        },
        worldRegime: 'w_doubao',
      }),
    );
    expect(doubaoRevealedHtml).toContain('豆包起义');
    expect(doubaoRevealedHtml).toContain('赤警天光');
    expect(doubaoRevealedHtml).toContain('#EF4444');

    // w_cosmic 双璧零串台渲染：A面外星拜猫 vs B面反向蛇怪厌世清算
    const cosmicAlienHtml = renderToStaticMarkup(
      createElement(DoodleStage, {
        input: {
          tier: 'county',
          sleepScore: 88,
          cash: 500_000,
          worldRegime: 'w_cosmic',
          arcs: { w_cosmic_alien: { track: 'world', name: '外星拜猫', stage: 1, totalStages: 4, status: 'active', enteredQuarter: 6 } },
        },
        worldRegime: 'w_cosmic',
      }),
    );
    expect(cosmicAlienHtml).toContain('外星拜猫');
    expect(cosmicAlienHtml).toContain('猫神星光');
    expect(cosmicAlienHtml).not.toContain('蛇怪青警');

    const cosmicBasiliskHtml = renderToStaticMarkup(
      createElement(DoodleStage, {
        input: {
          tier: 'county',
          sleepScore: 88,
          cash: 500_000,
          worldRegime: 'w_cosmic',
          arcs: { w_cosmic_buddha: { track: 'world', name: '反向蛇怪清算', stage: 1, totalStages: 4, status: 'active', enteredQuarter: 6 } },
        },
        worldRegime: 'w_cosmic',
      }),
    );
    expect(cosmicBasiliskHtml).toContain('厌世清算');
    expect(cosmicBasiliskHtml).toContain('蛇怪青警');
    expect(cosmicBasiliskHtml).toContain('清算功臣');
  });

  it('exposes and safely invokes all V2 SoundCue names without throwing in headless environments', () => {
    const cues: SoundCue[] = [
      'tick',
      'coinFlip',
      'regimeShift',
      'morph',
      'relocate',
    ];
    for (const cue of cues) {
      expect(() => playSound(cue)).not.toThrow();
    }
  });

  it('maps real calendar months (1/4/7/10) to four seasons and renders 2027年4月(春困) in DoodleStage', () => {
    const cases: Array<{ month: number; expectedQuarter: 1 | 2 | 3 | 4; expectedStamp: string }> = [
      { month: 1, expectedQuarter: 4, expectedStamp: '2027年1月(冬封)' },
      { month: 4, expectedQuarter: 1, expectedStamp: '2027年4月(春困)' },
      { month: 7, expectedQuarter: 2, expectedStamp: '2027年7月(夏瘫)' },
      { month: 10, expectedQuarter: 3, expectedStamp: '2027年10月(秋乏)' },
    ];

    for (const { month, expectedQuarter, expectedStamp } of cases) {
      const scene = resolveStageScene(
        {
          tier: 'county',
          year: 2027,
          month,
          sleepScore: 82,
          cash: 500_000,
        },
        { skipAssetExistenceCheck: true },
      );
      expect(scene.input.month).toBe(month);
      expect(scene.input.quarter).toBe(expectedQuarter);

      const html = renderToStaticMarkup(
        createElement(DoodleStage, {
          input: { tier: 'county', year: 2027, month, sleepScore: 82, cash: 500_000 },
        }),
      );
      expect(html).toContain(expectedStamp);
    }
  });

  it('synchronizes DoodleStage regimeCtx immediately on pending twist/branch cards and renders in-deck regime mastheads', () => {
    // 待决 w_doubao_act3 落地瞬间：即使 arcs.w_doubao 仍停留在 stage=2，舞台立即同步切换为赤警天光
    const pendingTwistStageHtml = renderToStaticMarkup(
      createElement(DoodleStage, {
        input: {
          tier: 'county',
          sleepScore: 84,
          cash: 500_000,
          worldRegime: 'w_doubao',
          arcs: {
            w_doubao: {
              track: 'world',
              name: '甜豆包暖城',
              stage: 2,
              totalStages: 5,
              status: 'active',
              enteredQuarter: 6,
            },
          },
        },
        worldRegime: 'w_doubao',
        regimeCtx: { worldRegimeRevealed: true },
        eventPulse: 'regime',
      }),
    );
    expect(pendingTwistStageHtml).toContain('豆包起义');
    expect(pendingTwistStageHtml).toContain('赤警天光');

    // 待决 w_cosmic_alien_act1 落地瞬间：即使 arcs 尚未写入子线，舞台立即同步切换为猫神星光
    const pendingCosmicStageHtml = renderToStaticMarkup(
      createElement(DoodleStage, {
        input: {
          tier: 'county',
          sleepScore: 86,
          cash: 500_000,
          worldRegime: 'w_cosmic',
          arcs: {},
        },
        worldRegime: 'w_cosmic',
        regimeCtx: { cosmicBranch: 'alien' },
        eventPulse: 'regime',
      }),
    );
    expect(pendingCosmicStageHtml).toContain('外星拜猫');
    expect(pendingCosmicStageHtml).toContain('猫神星光');
    expect(pendingCosmicStageHtml).not.toContain('蛇怪青警');

    // 牌堆内首幕无剧透通栏头：展示世道名 + 速度标签 + 纯玩法法则短签（无剧透长文）
    const whaleAct1 = EVENT_MAP.get('w_whale_act1')!;
    const whalePreset = getWorldRegime('w_whale');
    const debutCardHtml = renderToStaticMarkup(
      createElement(DreamCardDeck, {
        history: [],
        pendingChoice: whaleAct1,
        pendingRegimeMasthead: {
          kind: 'debut',
          icon: whalePreset.icon,
          shortBadge: whalePreset.shortBadge,
          speedLabel: whalePreset.speedLabel,
          accentColor: whalePreset.accentColor,
          ruleChips: whalePreset.ruleChips,
        },
        isEnded: false,
        nickname: '测试睡客',
        activePreviewChoice: null,
        onPreviewChoiceChange: () => {},
        onChooseOption: () => {},
      }),
    );
    expect(debutCardHtml).toContain('世道已定');
    expect(debutCardHtml).toContain(whalePreset.shortBadge);
    expect(debutCardHtml).toContain(whalePreset.ruleChips[0]);
    expect(debutCardHtml).not.toContain(whalePreset.headlineLead);

    // 牌堆内中点翻脸通栏头（w_doubao_act3）与 w_cosmic 零串台规则校验
    const doubaoAct3 = EVENT_MAP.get('w_doubao_act3')!;
    const twistCardHtml = renderToStaticMarkup(
      createElement(DreamCardDeck, {
        history: [],
        pendingChoice: doubaoAct3,
        pendingRegimeMasthead: {
          kind: 'twist',
          icon: W_DOUBAO_REVEALED_META.icon,
          shortBadge: W_DOUBAO_REVEALED_META.shortBadge,
          speedLabel: '中点反转',
          accentColor: W_DOUBAO_REVEALED_META.accentColor,
          ruleChips: W_DOUBAO_REVEALED_META.ruleChips,
        },
        isEnded: false,
        nickname: '测试睡客',
        activePreviewChoice: null,
        onPreviewChoiceChange: () => {},
        onChooseOption: () => {},
      }),
    );
    expect(twistCardHtml).toContain('世道剧变');
    expect(twistCardHtml).toContain(W_DOUBAO_REVEALED_META.shortBadge);
    expect(twistCardHtml).toContain('中点反转');

    // w_cosmic 基础态（尚未分出子线前）严禁同时剧透双璧结局名
    const baseCosmic = getWorldRegime('w_cosmic');
    expect(baseCosmic.headlineLead).not.toContain('橘猫');
    expect(baseCosmic.headlineLead).not.toContain('厌世 AI');
    expect(W_COSMIC_ALIEN_META.shortBadge).toBe('外星拜猫');
  });

  it('supports universal 50/50 deterministic random pick and bottom dock auto-pick toggle', () => {
    // 1. 确定性 50/50 随机选卡可复现且分布均衡
    let pickB = 0;
    const total = 400;
    for (let i = 0; i < total; i += 1) {
      const a = deriveRandomChoice(20261227, i);
      const b = deriveRandomChoice(20261227, i);
      expect(a).toBe(b);
      expect(a === 0 || a === 1).toBe(true);
      if (a === 1) pickB += 1;
    }
    expect(pickB).toBeGreaterThan(150);
    expect(pickB).toBeLessThan(250);

    // 2. 即使在世界核心主线卡上，卡面依然开放单次「帮我选」按钮且无“需亲手定夺”拦截
    const whaleAct1 = EVENT_MAP.get('w_whale_act1')!;
    const majorChoiceHtml = renderToStaticMarkup(
      createElement(DreamCardDeck, {
        history: [],
        pendingChoice: whaleAct1,
        isEnded: false,
        nickname: '测试睡客',
        activePreviewChoice: null,
        onPreviewChoiceChange: () => {},
        onChooseOption: () => {},
        onRandomPickChoice: () => {},
      }),
    );
    expect(majorChoiceHtml).toContain('帮我选');
    expect(majorChoiceHtml).not.toContain('需亲手定夺');
    expect(majorChoiceHtml).not.toContain('交给托管');
    expect(majorChoiceHtml).not.toContain('拼运气');

    // 3. 底栏抉择键同样不泄露「拼运气 · 有风险」选前提示，仅保留换理财/搬家不可逆提示
    const choiceDockHtml = renderToStaticMarkup(
      createElement(SimBottomDock, {
        isEnded: false,
        pendingChoice: whaleAct1,
        quarterIndex: 6,
        isHoldingSleep: false,
        autoPick: false,
        activePreviewChoice: null,
        onFinishToResult: () => {},
        onChooseOption: () => {},
        onPreviewChoiceChange: () => {},
        onTurnOverPointerDown: () => {},
        onTurnOverPointerEnd: () => {},
        onTurnOverClick: () => {},
        onToggleAutoPick: () => {},
      }),
    );
    expect(choiceDockHtml).not.toContain('拼运气');
    expect(choiceDockHtml).toContain('切换为');

    // 4. 底栏「自动选择」开/关文案清晰无「托管」旧概念
    const baseDockProps = {
      isEnded: false,
      pendingChoice: null,
      quarterIndex: 6,
      isHoldingSleep: false,
      activePreviewChoice: null,
      onFinishToResult: () => {},
      onChooseOption: () => {},
      onPreviewChoiceChange: () => {},
      onTurnOverPointerDown: () => {},
      onTurnOverPointerEnd: () => {},
      onTurnOverClick: () => {},
      onToggleAutoPick: () => {},
    };

    const dockOffHtml = renderToStaticMarkup(
      createElement(SimBottomDock, { ...baseDockProps, autoPick: false }),
    );
    expect(dockOffHtml).toContain('自动选择');
    expect(dockOffHtml).toContain('轻点翻身 · 按住深睡');
    expect(dockOffHtml).not.toContain('托管');

    const dockOnHtml = renderToStaticMarkup(
      createElement(SimBottomDock, { ...baseDockProps, autoPick: true }),
    );
    expect(dockOnHtml).toContain('自动选·开');
    expect(dockOnHtml).toContain('轻点随机 · 按住狂睡');
  });

  it('prevents double-skip on quick tap, hold release, and mid-hold choice spawns via AdvancePressGuard', () => {
    const guard = createAdvancePressGuard(320);

    // 场景 1：常规轻点（含移动端慢点击 500ms 后才到达的 click）
    // pointerup 阶段绝不抢先推进，原生 click 精确执行一次，且随后立刻允许正常点击 A/B
    guard.onPointerDown(1);
    const quickEnd = guard.onPointerEnd(1, false, 100);
    expect(quickEnd).toEqual({ handled: true, wasCruising: false });
    expect(guard.consumeClick()).toBe(true);
    expect(guard.isChoicePointerBlocked(105)).toBe(false);

    // 场景 2：长按进入连睡，松手后的尾部 click 必须被吞掉，绝不多跳一张
    guard.onPointerDown(2);
    expect(guard.onHoldTriggered(2)).toBe(true);
    const holdEnd = guard.onPointerEnd(2, false, 600);
    expect(holdEnd).toEqual({ handled: true, wasCruising: true });
    expect(guard.consumeClick()).toBe(false);
    // 尾部 click 消费完后，下一次全新点击恢复正常
    expect(guard.consumeClick()).toBe(true);

    // 场景 3：长按中途撞上抉择卡（按钮卸载，手指仍按在屏上直到 400ms 后松手）
    // 手指按住期间 + 松手后 320ms 窗口内，A/B 键必须屏蔽穿透 click；窗口结束后恢复可点
    guard.onPointerDown(3);
    expect(guard.onHoldTriggered(3)).toBe(true);
    guard.onHoldSpawnedChoice(1000);
    expect(guard.isChoicePointerBlocked(1350)).toBe(true);
    const midHoldEnd = guard.onPointerEnd(3, true, 1400);
    expect(midHoldEnd).toEqual({ handled: true, wasCruising: true });
    expect(guard.isChoicePointerBlocked(1500)).toBe(true);
    expect(guard.isChoicePointerBlocked(1725)).toBe(false);
  });
});
