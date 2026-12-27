/**
 * 《大睡理论》V5.0 · 12 大世界名画终局字典与随机开局人设
 *
 * 100% 复用 `public/assets/art/ending_<id>.webp` 全部 12 幅高清名画：
 * - 4 世俗通关（win）：era_survivor / barely_crawled / new_era_tycoon / viral_sleep_myth
 * - 4 破格真结局（secret）：non_carbon_ascension / invisible_zero / winter_hermit / cosmic_beacon
 * - 4 提前惊醒（lose）：bankrupt_screw / burnout_icu / algo_hijack / liquidated_zero
 */

import type {
  BodyFormId,
  EndingId,
  EndingMeta,
  RandomPersona,
  WorldRegimeId,
} from '../types/game';

export const ENDINGS: Record<EndingId, EndingMeta> = {
  // ---- 4 世俗通关 ----
  era_survivor: {
    id: 'era_survivor',
    category: 'win',
    volLabel: 'NO.01 · 世俗通关',
    title: '时代躺赢钉子户',
    subtitle: '满血熬到 AI 养人新时代',
    badge: '满血睡赢',
    diagnosis:
      '外面风口换了三茬、巨头翻车一地，你十点关灯死守存款，手握宽裕余粮稳稳熬进了 AI 接管一切的新时代。',
    unlockHint: '守住宽裕余粮，以原装真人稳妥熬到 AI 进度 100%。',
    accentColor: '#168067',
  },
  barely_crawled: {
    id: 'barely_crawled',
    category: 'win',
    volLabel: 'NO.02 · 世俗通关',
    title: '残血卡线过关',
    subtitle: '兜里只剩最后几万块惊险撞线',
    badge: '惊险熬过',
    diagnosis:
      '离余额见底只剩最后几个月生活费，硬是靠一口仙气卡点撑进新时代——领完福利第一站先吃顿热饭！',
    unlockHint: '抵达 AI 100% 时余额不足一年开销（或不足初始本金 25%）惊险撞线。',
    accentColor: '#0284C7',
  },
  new_era_tycoon: {
    id: 'new_era_tycoon',
    category: 'win',
    volLabel: 'NO.03 · 世俗通关',
    title: '新纪元包租公',
    subtitle: '本来只想养老 · 醒来多出一串零',
    badge: '躺着暴富',
    diagnosis:
      '本来只想躺着等养老，梦里押中的风口与套利却翻了好几倍——醒来一看余额多出一串零，直接坐上大股东席位。',
    unlockHint: '抵达 AI 100% 时余额达到 150 万，或比初始本金翻到 2 倍以上。',
    accentColor: '#C98618',
  },
  viral_sleep_myth: {
    id: 'viral_sleep_myth',
    category: 'win',
    volLabel: 'NO.04 · 世俗通关',
    title: '全网睡神红人',
    subtitle: '靠打呼噜与彩虹屁睡成顶流',
    badge: '全网睡神',
    diagnosis:
      '全城失眠发疯时你靠顶级松弛感睡成现象级红人，连暴躁机甲和失眠网友都蹲你直播间听呼噜解压。',
    unlockHint: '在世道摊牌或奇遇中走红出圈路线（哄机甲 / 睡姿金奖 / 真人直播），守住存款通关。',
    accentColor: '#DB2777',
  },

  // ---- 4 破格真结局 ----
  non_carbon_ascension: {
    id: 'non_carbon_ascension',
    category: 'secret',
    volLabel: 'NO.05 · 破格真结局',
    title: '告别肉身 · 奇葩永生',
    subtitle: '甩掉腰酸失眠肉身，优雅躺穿十年',
    badge: '奇葩永生',
    diagnosis:
      '你早早告别动不动就腰酸失眠的普通肉身，换了副离谱躯壳把生活费打穿地板，优雅睡赢了整个 AI 换代十年。',
    unlockHint: '在奇遇中接受变身外挂（电饭煲 / 泡澡舱 / AI 替身 / 隐形人）并顺应新躯壳熬到 AI 100%。',
    accentColor: '#6E47B8',
  },
  invisible_zero: {
    id: 'invisible_zero',
    category: 'secret',
    volLabel: 'NO.06 · 破格真结局',
    title: '查无此人 · 彻底隐身',
    subtitle: '大数据翻遍后台都没找到你',
    badge: '彻底隐身',
    diagnosis:
      '全城大数据翻遍后台都找不到你的影子，花销低到涨价潮都懒得敲你的门，不声不响滑进了新时代。',
    unlockHint: '选择拔表隐身或穿墙隐形路线，保持极低年耗熬到 AI 100%。',
    accentColor: '#475569',
  },
  winter_hermit: {
    id: 'winter_hermit',
    category: 'secret',
    volLabel: 'NO.07 · 破格真结局',
    title: '熬穿喧嚣 · 隐世神仙',
    subtitle: '躲进深山老宅听雨喝茶熬成仙',
    badge: '隐世神仙',
    diagnosis:
      '外面风口折腾得鸡飞狗跳，唯有你躲进清净角落低耗好眠，硬生生把自己熬成了不问世事的隐世神仙。',
    unlockHint: '搬进「断网深山站」通关，或在老家全程稳健零上头、零透支熬到终点。',
    accentColor: '#0D9488',
  },
  cosmic_beacon: {
    id: 'cosmic_beacon',
    category: 'secret',
    volLabel: 'NO.08 · 破格真结局',
    title: '天降奇观 · 猫神附庸',
    subtitle: '人类跌落主角位，你睡得比猫还死',
    badge: '天降奇观',
    diagnosis:
      '外星过客无视人类只认七只流浪橘猫签和约，各国自发把高楼改成猫爬架，佛系大睡的你当懒附庸稳稳睡到终点。',
    unlockHint: '拐进《外星拜猫》平行宇宙并稳稳熬到 AI 进度 100%。',
    accentColor: '#6E47B8',
  },

  // ---- 4 提前惊醒（败局） ----
  bankrupt_screw: {
    id: 'bankrupt_screw',
    category: 'lose',
    volLabel: 'NO.09 · 提前惊醒',
    title: '穷醒拧螺丝',
    subtitle: '银行卡先一步断气，重返流水线',
    badge: '余额清零',
    diagnosis:
      '离 AI 养人只差临门一脚，银行卡里最后三块二先一步断气——刺耳闹钟响起，明早回产线给机器人擦机油。',
    unlockHint: '高房租低本金硬扛，存款在抵达 AI 100% 前被生活费耗尽。',
    accentColor: '#C93A32',
  },
  burnout_icu: {
    id: 'burnout_icu',
    category: 'lose',
    volLabel: 'NO.10 · 提前惊醒',
    title: '熬夜进急诊',
    subtitle: '钱还没花完，监工先累倒在黎明前',
    badge: '过劳惊醒',
    diagnosis:
      '说好让机器干活、人负责睡觉，结果你一路硬撑连轴透支；银行卡还鼓着，人先被急救车抬进了医院。',
    unlockHint: '反复接下通宵熬夜、硬卷透支的高耗选项，累计 2 次过劳预警触发。',
    accentColor: '#DC2626',
  },
  algo_hijack: {
    id: 'algo_hijack',
    category: 'lose',
    volLabel: 'NO.11 · 提前惊醒',
    title: '被算法套牢',
    subtitle: '凌晨两点心态睡崩，连买三门网课',
    badge: '心态睡崩',
    diagnosis:
      '钱和命明明都还在，凌晨两点刷完一串焦虑热搜却彻底破防，连买三门高价网课并重装了求职软件。',
    unlockHint: '遇到深夜焦虑热搜与恐慌抛售时连续上头，累计 2 次焦虑破防触发。',
    accentColor: '#7C3AED',
  },
  liquidated_zero: {
    id: 'liquidated_zero',
    category: 'lose',
    volLabel: 'NO.12 · 提前惊醒',
    title: '炒股爆仓归零',
    subtitle: '梦里碰了高风险猛股，一夜回到解放前',
    badge: '爆仓归零',
    diagnosis:
      '嫌吃死利息太慢，梦里伸手去借钱满仓追热股——股市只用一次暴跌就彻底治好了你的嗜睡症。',
    unlockHint: '在借钱满仓、赌局梭哈或科技股大跌中翻车导致资金归零。',
    accentColor: '#EA580C',
  },
};

export const ENDING_LIST: EndingMeta[] = [
  ENDINGS.era_survivor,
  ENDINGS.barely_crawled,
  ENDINGS.new_era_tycoon,
  ENDINGS.viral_sleep_myth,
  ENDINGS.non_carbon_ascension,
  ENDINGS.invisible_zero,
  ENDINGS.winter_hermit,
  ENDINGS.cosmic_beacon,
  ENDINGS.bankrupt_screw,
  ENDINGS.burnout_icu,
  ENDINGS.algo_hijack,
  ENDINGS.liquidated_zero,
];

/** 按终局形态/世道动态定制标题与判词，消除“电饭煲拿碳基体检单”穿帮 */
export function resolveEndingMeta(
  endingId: EndingId,
  world: WorldRegimeId,
  bodyForm: BodyFormId,
): EndingMeta {
  const base = { ...ENDINGS[endingId] };

  if (endingId === 'non_carbon_ascension') {
    const map: Partial<Record<BodyFormId, { title: string; subtitle: string; diagnosis: string }>> = {
      appliance: {
        title: '恒温电饭煲之神',
        subtitle: '告别肉身 · 65℃ 待机睡穿十年',
        diagnosis:
          '你以 90 年代复古电饭煲之躯稳稳睡穿整个时代：房租归零、零失眠零内耗，档案被挪进了小家电终身延保部。',
      },
      vat: {
        title: '恒温泡澡舱缸中脑',
        subtitle: '告别肉身 · 37℃ 隔绝尘世琐事',
        diagnosis:
          '你漂浮在零重力恒温玻璃泡澡舱里免受俗世叨扰，睡到新时代揭幕时精神满格，顺手获颁恒温永生通行证。',
      },
      phantom: {
        title: '永动 AI 全息分身',
        subtitle: '告别肉身 · 体面做人全部外包',
        diagnosis:
          '你把上班、回消息、应付亲戚全甩给 AI 替身营业，本体躲在幕后安心收租大睡到时代终点。',
      },
      glitch_ghost: {
        title: '穿墙隐形游魂',
        subtitle: '告别肉身 · 房东账单全穿身而过',
        diagnosis:
          '你顺着卧室墙缝卡成穿墙隐形人，无视噪音与房租一路飘到新时代，物业和中介至今没找到你在哪。',
      },
    };
    const override = map[bodyForm];
    if (override) {
      base.title = override.title;
      base.subtitle = override.subtitle;
      base.diagnosis = override.diagnosis;
    }
  } else if (endingId === 'era_survivor') {
    const worldNotes: Partial<Record<WorldRegimeId, string>> = {
      w_doubao: '从粉暖豆浆暖城到零点激光红眼机甲天网，你靠佛系大睡零折腾安稳熬到新时代落幕。',
      w_whale: '在大肥鱼免费掀桌、千亿超算改开核电澡堂的荒诞岁月里，你守住本金稳稳睡到终点。',
      w_star: '在医院只开温开水、喝水都要签免责书的叠甲时代，你靠零投诉躺平活成最高合规典范。',
      w_drama: '在三秒 8K 造假击穿现实的荒诞时代，你靠零滤镜素颜大睡活成了最后一段真实人类标本。',
      w_mars: '在晴天穿雨衣全看赌盘赔率的疯癫赌城里，你没被套娃赌局洗光，稳稳守住存款睡到终点。',
      w_credit: '从十点熄灯让电到夜市睡垮免费发冰美式，你凭铁打作息把两头红利都稳稳睡到了手。',
      w_zoo: '在机器干活、人类当熊猫包养的国宝时代里，你早早看穿温柔剧本，靠顶级松弛感睡进新纪元。',
    };
    if (worldNotes[world]) {
      base.diagnosis = worldNotes[world]!;
    }
  }

  return base;
}

export function getEndingArtPath(endingId: EndingId): string {
  return `./assets/art/ending_${endingId}.webp`;
}

/** 6 套紧平衡随机试睡人设（点击「手气随机」一键填入存款+住处+理财） */
export const RANDOM_PERSONAS: RandomPersona[] = [
  {
    nickname: '刚拿赔偿金的前端',
    tag: '县城稳健紧平衡',
    initialCash: 350_000,
    livingTier: 'county',
    investStyle: 'dividend',
  },
  {
    nickname: '攒下15万极限试睡员',
    tag: '老家零租特种兵',
    initialCash: 150_000,
    livingTier: 'hometown',
    investStyle: 'deposit',
  },
  {
    nickname: '一线合租画图狗',
    tag: '高房租搏风口',
    initialCash: 420_000,
    livingTier: 'tier1',
    investStyle: 'ai_faith',
  },
  {
    nickname: '刚被优化笑醒的主管',
    tag: '大厂公寓高能局',
    initialCash: 680_000,
    livingTier: 'cyber_hub',
    investStyle: 'yolo_a',
  },
  {
    nickname: '县城收息小富婆',
    tag: '从容吃息慢活派',
    initialCash: 600_000,
    livingTier: 'county',
    investStyle: 'deposit',
  },
  {
    nickname: '带猫回村的剪辑师',
    tag: '老家追风科技股',
    initialCash: 240_000,
    livingTier: 'hometown',
    investStyle: 'ai_faith',
  },
];
