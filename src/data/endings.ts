/**
 * 《大睡理论模拟器》V2.2 · 12 大终局大白话图鉴、都市传说线索与推荐开局配置
 *
 * 体系结构（全部内部 EndingId 严格不变，文案全面大白话化）：
 * - 4 世俗通关（win）：era_survivor / barely_crawled / new_era_tycoon / viral_sleep_myth
 * - 4 破格真结局（secret）：non_carbon_ascension / invisible_zero / winter_hermit / cosmic_beacon
 * - 4 败局（lose）：bankrupt_screw / burnout_icu / algo_hijack / liquidated_zero
 */

import type {
  EndingId,
  EndingMeta,
  InvestStyleId,
  LivingTierId,
  RandomPersona,
  TalentId,
} from '../types/game';
import { drawTalentChoices } from './talents';

export interface EndingRecommendedConfig {
  initialCash: number;
  livingTier: LivingTierId;
  investStyle: InvestStyleId;
  hintLabel: string;
  /** 都市传说口吻的模糊解锁线索（供图鉴未归档卡片展示） */
  unlockHint: string;
}

export const ENDINGS: Record<EndingId, EndingMeta> = {
  // =========================================================================
  // 一、4 世俗通关（category: 'win'）
  // =========================================================================
  era_survivor: {
    id: 'era_survivor',
    category: 'win',
    title: '时代躺赢钉子户 · 满血熬到新时代',
    badge: '满血睡赢',
    diagnosis:
      '外面风口换了三茬、巨头翻车一地，你十点关灯死守存款，手握宽裕余粮稳稳熬进了 AI 养人新时代。',
    shareHook: '我没追任何风口，靠十点关灯守住存款满血熬到了 AI 养人那天，你撑得住吗？',
    accentColor: '#168067',
  },
  barely_crawled: {
    id: 'barely_crawled',
    category: 'win',
    title: '残血卡线过关 · 惊险签收新时代',
    badge: '惊险熬过',
    diagnosis:
      '离余额见底只剩最后几个月生活费，硬是靠一口仙气卡点撑进新时代——领完福利第一站先吃顿热饭！',
    shareHook: '存款见底前卡着最后几个月生活费惊险熬进 AI 养人时代，差点就去拧螺丝了！',
    accentColor: '#0284C7',
  },
  new_era_tycoon: {
    id: 'new_era_tycoon',
    category: 'win',
    title: '新纪元包租公 · 躺着睡成大股东',
    badge: '躺着暴富',
    diagnosis:
      '本来只想躺着等养老，梦里押中的风口股却翻了好几倍——醒来一看余额多出一串零，直接坐上大股东席位。',
    shareHook: '本来只想混吃等养老，睡醒一看卡里多了一串零，这算不算超额完成？',
    accentColor: '#D97706',
  },
  viral_sleep_myth: {
    id: 'viral_sleep_myth',
    category: 'win',
    title: '全网睡神红人 · 靠打呼噜成顶流',
    badge: '全网睡神',
    diagnosis:
      '全城失眠发疯时你高频上热搜却蒙头大睡，呼噜声愣是成了全网减压神曲，直接睡成顶流红人。',
    shareHook: '别人卷流量卷到头秃，我靠盖被子打呼噜直接睡成了全网红人！',
    accentColor: '#DB2777',
  },

  // =========================================================================
  // 二、4 破格真结局（category: 'secret'）
  // =========================================================================
  non_carbon_ascension: {
    id: 'non_carbon_ascension',
    category: 'secret',
    title: '告别肉身 · 奇葩永生',
    badge: '奇葩永生',
    diagnosis:
      '你早早甩掉动不动就腰酸失眠的普通肉身，换了副离谱躯壳优雅躺赢了整个 AI 换代十年。',
    shareHook: '当普通人太累了，我已经换了副奇葩身躯直接躺赢了整个 AI 时代！',
    accentColor: '#0EA5E9',
  },
  invisible_zero: {
    id: 'invisible_zero',
    category: 'secret',
    title: '查无此人 · 彻底隐身',
    badge: '彻底隐身',
    diagnosis:
      '全城大数据翻遍后台都找不到你的影子，花销低到涨价都懒得光顾，不声不响滑进了新时代。',
    shareHook: '全城大数据翻遍后台都没查到我，靠极简隐身静悄悄睡穿了十年！',
    accentColor: '#475569',
  },
  winter_hermit: {
    id: 'winter_hermit',
    category: 'secret',
    title: '熬穿喧嚣 · 隐世神仙',
    badge: '隐世神仙',
    diagnosis:
      '外面风口折腾得鸡飞狗跳，唯有你躲进清净角落低耗好眠，硬生生熬成了不问世事的隐世神仙。',
    shareHook: '外面风口闹翻了天，但我躲进深山靠省钱慢活硬生生熬成了隐世神仙！',
    accentColor: '#0D9488',
  },
  cosmic_beacon: {
    id: 'cosmic_beacon',
    category: 'secret',
    title: '天降奇观 · 旁观众生破防',
    badge: '天降奇观',
    diagnosis:
      '当全城还在为谁统治未来争破头，佛系大睡的你撞进了人类跌落主角位的隐藏奇观，稳稳睡到终点。',
    shareHook: '撞进隐藏奇观发现人类压根不是主角，零存在感咸鱼反倒稳稳睡赢！',
    accentColor: '#0891B2',
  },

  // =========================================================================
  // 三、4 败局（category: 'lose'）
  // =========================================================================
  bankrupt_screw: {
    id: 'bankrupt_screw',
    category: 'lose',
    title: '穷醒拧螺丝 · 重返流水线',
    badge: '余额清零',
    diagnosis:
      '离 AI 养人只差临门一脚，银行卡里最后三块二先一步断气——刺耳闹钟响起，明早回产线给机器擦机油。',
    shareHook: '离 AI 养我只差最后几步却先被穷醒了，谁能借点生活费续个觉？',
    accentColor: '#CC342D',
  },
  burnout_icu: {
    id: 'burnout_icu',
    category: 'lose',
    title: '熬夜进急诊 · 累倒在黎明前',
    badge: '过劳惊醒',
    diagnosis:
      '说好让机器干活、人负责睡觉，结果你一路硬撑连轴透支；钱还没花完，人先被抬进了急诊室。',
    shareHook: '警惕新型熬夜大睡症：机器还没累坏，监工先被抬进了急诊室。',
    accentColor: '#DC2626',
  },
  algo_hijack: {
    id: 'algo_hijack',
    category: 'lose',
    title: '被算法套牢 · 凌晨心态睡崩',
    badge: '心态睡崩',
    diagnosis:
      '钱和命明明都还在，凌晨两点刷完一串焦虑热搜却彻底破防，连买三门高价网课并重装了求职软件。',
    shareHook: '钱和命都在，但心态半夜先被推送干崩了，大睡最难防的是手贱。',
    accentColor: '#7C3AED',
  },
  liquidated_zero: {
    id: 'liquidated_zero',
    category: 'lose',
    title: '炒股爆仓归零 · 一夜回到解放前',
    badge: '爆仓归零',
    diagnosis:
      '嫌吃死利息太慢，梦里伸手去碰大起大落的短线猛股——股市只用一次暴跌就治好了你的嗜睡症。',
    shareHook: '大睡理论第一铁律：千万别扛着高风险股票睡觉，醒来连被子都没了。',
    accentColor: '#EA580C',
  },
};

/** 按「4 世俗通关 → 4 破格真结局 → 4 败局」顺序排列的完整 12 终局列表 */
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

/** 12 终局对应的都市传说风格大白话模糊线索（零黑话、零内部变量名，供图鉴统一复用） */
export const ENDING_LOCKED_HINTS: Record<EndingId, string> = {
  era_survivor: '街坊公认最稳的活法：找个慢节奏小城守好余粮，手握宽裕存款安稳熬到 AI 养人那天。',
  barely_crawled: '有人一路跌跌撞撞，卡着最后不到半年的生活费（或带着过劳警告）惊险撞线签收了未来。',
  new_era_tycoon: '茶馆里总流传着狠人故事：敢押热门科技股又熬到终局，一觉醒来存款翻倍变大股东。',
  viral_sleep_myth: '听说在全城聚光灯下混成大红人，居然还能靠存款安稳睡到终点，全网都会把你封神。',
  non_carbon_ascension: '街头怪谈说，如果在奇遇里放弃当普通人——变电饭煲、泡澡舱、找替身或变隐形人——熬到终点就能奇葩永生。',
  invisible_zero: '老宅老人常念叨：少抛头露面、把日子过得极简省钱，连大数据都找不到你就能彻底隐身通关。',
  winter_hermit: '听说搬进断网深山站或在老宅全程零焦虑隐世慢活，就能熬成不问世事的隐世神仙。',
  cosmic_beacon: '都市夜谈最神秘的一条：心如止水地稳睡，多留意街角橘猫与诡异后台怪事，说不定能撞进离经叛道的隐藏奇观。',
  bankrupt_screw: '听楼下中介说，住着高房租又只吃死利息的人，最容易在天亮前被余额清零吵醒。',
  burnout_icu: '听说住大厂公寓反复接高耗折腾、吃满过劳警告，还没等花完钱就会先被急救车接走。',
  algo_hijack: '坊间传闻，总在深夜顺着焦虑弹窗和热搜瞎折腾，早晚会被算法把心态干崩。',
  liquidated_zero: '老股民私下劝人，满仓短线猛股还逢赌必冲，一次大跌就能把美梦砸个稀碎。',
};

/** 藏品馆未解锁详情内折叠防卡关提示（需玩家主动点击才展开，纯大白话零内部变量） */
export const ENDING_UNLOCK_TIPS: Record<EndingId, string> = {
  era_survivor: '守住宽裕余粮（至少够撑一年且保住四分之一本金，零过劳零焦虑）稳稳熬到 AI 进度 100%。',
  barely_crawled: '抵达 AI 100% 时余粮不足一年开销（或不足开局本金 25%），或带着过劳/焦虑警告惊险卡线过关。',
  new_era_tycoon: '终局余额达到 400 万，或达到 100 万且比初始本金翻到 2.5 倍以上。',
  viral_sleep_myth: '把曝光度拉到全网显眼包档位同时保住存款，一路躺红熬到 AI 100%。',
  non_carbon_ascension: '局内遇上变身奇遇（电饭煲 / 泡澡舱 / AI 替身 / 隐形人）后活到 AI 100%。',
  invisible_zero: '保持极低调隐身（存在感极低）且月开销压到 ¥2,400 以下通关。',
  winter_hermit: '搬进「断网深山站」住满 6 年或通关，或在老家老宅全程低调零焦虑、零过劳熬到终点。',
  cosmic_beacon: '局内遇上怪异信号、流浪橘猫、后台乱码等异常事件别回避（或选猫派顺风耳天赋），撞进隐藏奇观并活到终点。',
  bankrupt_screw: '选偏小本金配高房租，常规把存款花到归零即可归档。',
  burnout_icu: '反复接下透支身体与熬夜硬撑的抉择，或住大厂公寓配高波动短线，累积 4 次过劳警告触发急诊。',
  algo_hijack: '遇到深夜焦虑热搜或高价网课推销时别躲，连续踩坑 3 次就会心态崩溃。',
  liquidated_zero: '选短线满仓搏命流，遇到加杠杆或赌局大胆上头，翻车跌穿底线即可解锁。',
};

export const RANDOM_PERSONAS: RandomPersona[] = [
  {
    nickname: '刚拿N+1的32岁前端',
    personaTag: '慢活县城稳健派',
    initialCash: 650000,
    livingTier: 'county',
    investStyle: 'dividend',
  },
  {
    nickname: '攒下12万的极限试睡员',
    personaTag: '老家老宅特种兵',
    initialCash: 120000,
    livingTier: 'hometown',
    investStyle: 'deposit',
  },
  {
    nickname: '满配会员的熬夜监工',
    personaTag: '大厂公寓顶配户',
    initialCash: 480000,
    livingTier: 'cyber_hub',
    investStyle: 'ai_faith',
  },
  {
    nickname: '县城躺平小富婆',
    personaTag: '低开销吃息天花板',
    initialCash: 1500000,
    livingTier: 'county',
    investStyle: 'deposit',
  },
  {
    nickname: '一线合租画图狗',
    personaTag: '一线隔断求生者',
    initialCash: 260000,
    livingTier: 'tier1',
    investStyle: 'dividend',
  },
  {
    nickname: '全仓追风的科技股信徒',
    personaTag: '不是暴富就是惊醒',
    initialCash: 800000,
    livingTier: 'tier1',
    investStyle: 'ai_faith',
  },
  {
    nickname: '短线满仓老股民',
    personaTag: '靠心跳对抗困意',
    initialCash: 350000,
    livingTier: 'county',
    investStyle: 'yolo_a',
  },
  {
    nickname: '回村啃老的哲学硕士',
    personaTag: '极简省钱睡觉王',
    initialCash: 90000,
    livingTier: 'hometown',
    investStyle: 'deposit',
  },
];

/** 带随机档案编号与 3 枚候选睡前天赋的开局人设卡 */
export interface GeneratedSetupPersona extends RandomPersona {
  archiveCode: string;
  talentChoices: TalentId[];
  defaultTalentId: TalentId;
}

interface PersonaArchetypeTemplate {
  nicknames: string[];
  tags: string[];
  tiers: ('hometown' | 'county' | 'tier1' | 'cyber_hub')[];
  styles: InvestStyleId[];
  /** 存款范围（万元），按 stepWan 步进随机 */
  minCashWan: number;
  maxCashWan: number;
  stepWan: number;
}

/** 六大紧平衡随机档位模板（V4.1 收紧至 12万–75万 张力带，让每次选路与存款续航都有真实生死悬念） */
const PERSONA_ARCHETYPE_TEMPLATES: PersonaArchetypeTemplate[] = [
  {
    nicknames: [
      '刚拿赔偿金的32岁前端',
      '辞职回县城的前运营',
      '攒够首付不买房的狠人',
      '带猫回老家的剪辑师',
      '退出内卷的资深测试',
    ],
    tags: ['慢活县城稳健派', '中产紧平衡续航', '够用就好不贪心'],
    tiers: ['county', 'hometown'],
    styles: ['dividend', 'deposit'],
    minCashWan: 24,
    maxCashWan: 40,
    stepWan: 2,
  },
  {
    nicknames: [
      '攒下十来万的极限试睡员',
      '回村省钱的哲学硕士',
      '告别合租的省电特种兵',
      '拎三箱泡面回家的打工人',
      '月花两千的硬核省钱侠',
    ],
    tags: ['低本金硬核试睡', '极简省钱睡觉王', '老家老宅特种兵'],
    tiers: ['hometown', 'county'],
    styles: ['deposit', 'dividend'],
    minCashWan: 12,
    maxCashWan: 20,
    stepWan: 1,
  },
  {
    nicknames: [
      '一线合租画图狗',
      '城中村深夜摸鱼师',
      '隔断间里的自由插画师',
      '受够通勤辞职的文案',
      '一线拼单吃外卖的卷王',
    ],
    tags: ['一线隔断求生者', '高房租副业达人', '城里蹭降价红利'],
    tiers: ['tier1'],
    styles: ['dividend', 'ai_faith'],
    minCashWan: 26,
    maxCashWan: 46,
    stepWan: 2,
  },
  {
    nicknames: [
      '满配会员的熬夜监工',
      '刚被优化笑醒的前主管',
      '住科技公寓的追风程序员',
      '把年终奖全买热股的老哥',
      '自带咖啡机的大厂离职客',
    ],
    tags: ['大厂公寓冲刺户', '高花销高回报', '不是暴富就是惊醒'],
    tiers: ['cyber_hub'],
    styles: ['ai_faith', 'yolo_a'],
    minCashWan: 42,
    maxCashWan: 68,
    stepWan: 2,
  },
  {
    nicknames: [
      '县城躺平小富婆',
      '卖掉老破小的收息青年',
      '早年买金条发财的退休族',
      '靠副业攒出本金的斜杠人',
      '早早看透上班的包租弟',
    ],
    tags: ['稳健缓冲吃息派', '从容慢慢熬', '低开销安稳卧舱'],
    tiers: ['county', 'hometown'],
    styles: ['deposit', 'dividend'],
    minCashWan: 48,
    maxCashWan: 72,
    stepWan: 3,
  },
  {
    nicknames: [
      '短线满仓老股民',
      '靠心跳对抗困意的搏命客',
      '盲盒开局的冒险睡友',
      '凭直觉乱买基金的锦鲤',
      '不信邪的激进试睡员',
    ],
    tags: ['全随机盲盒身份', '大起大落刺激局', '搏一搏单车变摩托'],
    tiers: ['hometown', 'county', 'tier1', 'cyber_hub'],
    styles: ['deposit', 'dividend', 'ai_faith', 'yolo_a'],
    minCashWan: 18,
    maxCashWan: 54,
    stepWan: 2,
  },
];

function pickOne<T>(list: readonly T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length) % list.length];
}

/** 按 6 大平衡区间随机摇出一批全新的开局人设卡（带随机顺序与随机档案号） */
export function generateRandomPersonaDeck(
  rng: () => number = Math.random,
): GeneratedSetupPersona[] {
  const usedNames = new Set<string>();
  const deck: GeneratedSetupPersona[] = PERSONA_ARCHETYPE_TEMPLATES.map((tpl) => {
    const steps = Math.max(1, Math.floor((tpl.maxCashWan - tpl.minCashWan) / tpl.stepWan) + 1);
    const cashWan = tpl.minCashWan + Math.floor(rng() * steps) * tpl.stepWan;
    const livingTier = pickOne(tpl.tiers, rng);
    const investStyle = pickOne(tpl.styles, rng);

    const freshNames = tpl.nicknames.filter((n) => !usedNames.has(n));
    const nickname = pickOne(freshNames.length > 0 ? freshNames : tpl.nicknames, rng);
    usedNames.add(nickname);

    const personaTag = pickOne(tpl.tags, rng);
    const serial = 1000 + Math.floor(rng() * 8999);
    const talentChoices = drawTalentChoices(3, rng);
    return {
      nickname,
      personaTag,
      initialCash: cashWan * 10_000,
      livingTier,
      investStyle,
      archiveCode: `2026-${serial}`,
      talentChoices,
      defaultTalentId: talentChoices[0],
    };
  });

  // Fisher-Yates 随机打乱，保证每次打开首张人设卡也各不相同
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }

  return deck;
}

/** 全部采用 V2.2 统一大白话栖息地与理财流派名称的推荐试睡配置 */
export const ENDING_RECOMMENDED_CONFIGS: Record<EndingId, EndingRecommendedConfig> = {
  era_survivor: {
    initialCash: 1_200_000,
    livingTier: 'county',
    investStyle: 'dividend',
    hintLabel: '120万 · 慢活县城 · 红利基金稳健流',
    unlockHint: ENDING_LOCKED_HINTS.era_survivor,
  },
  barely_crawled: {
    initialCash: 800_000,
    livingTier: 'tier1',
    investStyle: 'ai_faith',
    hintLabel: '80万 · 一线隔断间 · 科技热股追风流',
    unlockHint: ENDING_LOCKED_HINTS.barely_crawled,
  },
  new_era_tycoon: {
    initialCash: 1_500_000,
    livingTier: 'county',
    investStyle: 'ai_faith',
    hintLabel: '150万 · 慢活县城 · 科技热股追风流',
    unlockHint: ENDING_LOCKED_HINTS.new_era_tycoon,
  },
  viral_sleep_myth: {
    initialCash: 900_000,
    livingTier: 'cyber_hub',
    investStyle: 'dividend',
    hintLabel: '90万 · 科技大厂公寓 · 红利基金稳健流',
    unlockHint: ENDING_LOCKED_HINTS.viral_sleep_myth,
  },
  non_carbon_ascension: {
    initialCash: 700_000,
    livingTier: 'tier1',
    investStyle: 'dividend',
    hintLabel: '70万 · 一线隔断间 · 红利基金稳健流',
    unlockHint: ENDING_LOCKED_HINTS.non_carbon_ascension,
  },
  invisible_zero: {
    initialCash: 600_000,
    livingTier: 'hometown',
    investStyle: 'deposit',
    hintLabel: '60万 · 老家老宅 · 大额存单稳睡流',
    unlockHint: ENDING_LOCKED_HINTS.invisible_zero,
  },
  winter_hermit: {
    initialCash: 1_800_000,
    livingTier: 'hometown',
    investStyle: 'deposit',
    hintLabel: '180万 · 老家老宅 · 大额存单稳睡流',
    unlockHint: ENDING_LOCKED_HINTS.winter_hermit,
  },
  cosmic_beacon: {
    initialCash: 1_000_000,
    livingTier: 'county',
    investStyle: 'deposit',
    hintLabel: '100万 · 慢活县城 · 大额存单稳睡流',
    unlockHint: ENDING_LOCKED_HINTS.cosmic_beacon,
  },
  bankrupt_screw: {
    initialCash: 120_000,
    livingTier: 'tier1',
    investStyle: 'deposit',
    hintLabel: '12万 · 一线隔断间 · 大额存单稳睡流',
    unlockHint: ENDING_LOCKED_HINTS.bankrupt_screw,
  },
  burnout_icu: {
    initialCash: 480_000,
    livingTier: 'cyber_hub',
    investStyle: 'yolo_a',
    hintLabel: '48万 · 科技大厂公寓 · 短线满仓搏命流',
    unlockHint: ENDING_LOCKED_HINTS.burnout_icu,
  },
  algo_hijack: {
    initialCash: 600_000,
    livingTier: 'tier1',
    investStyle: 'dividend',
    hintLabel: '60万 · 一线隔断间 · 红利基金稳健流',
    unlockHint: ENDING_LOCKED_HINTS.algo_hijack,
  },
  liquidated_zero: {
    initialCash: 350_000,
    livingTier: 'county',
    investStyle: 'yolo_a',
    hintLabel: '35万 · 慢活县城 · 短线满仓搏命流',
    unlockHint: ENDING_LOCKED_HINTS.liquidated_zero,
  },
};
