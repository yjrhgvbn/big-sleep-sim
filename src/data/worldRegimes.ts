/**
 * 《大睡理论模拟器》V3.2 · 序幕 + 8 大核心平行世界全局规则表（全民爆笑大白话版）
 *
 * 设计要点：
 * 1. 所有 8 种核心格局均具备真正改变生存打法的全局法则（月耗/降价潮/睡眠/曝光/理财收益偏移）与动态时代流速
 *    （快局 7–8 年 / 标准十年）；
 * 2. 7 个显性格局按 2D 相平面 `(marketAxis, realityAxis)` 等角扇区对称映射，确保 0% 温水局且全员可达；
 *    `w_cosmic` 通过隐藏暗盒轴触发，开局 0 剧透；
 * 3. 全量去除技术/金融/硅谷圈内黑话，所有标题、号外、快讯、法则胶囊与图鉴传闻均保证普通人一眼秒懂。
 */

import type {
  ActiveArc,
  LockedWorldRegimeId,
  WorldRegimeId,
  WorldRegimePreset,
} from '../types/game';

/** 序幕与全部 8 大核心平行世界规则表 */
export const WORLD_REGIMES: WorldRegimePreset[] = [
  {
    id: 'model_wars',
    name: '各大 AI 撒钱抢人期',
    shortBadge: '撒钱抢人',
    icon: '📡',
    speedTier: 'standard',
    speedLabel: '标准推进',
    aiSpeedMult: 1.0,
    expenseMult: 1.0,
    deflationMult: 1.0,
    sleepPerQuarter: 0,
    visibilityPerQuarter: 0,
    fomoSleepMult: 1.0,
    sideIncomeMult: 1.0,
    riskChanceDelta: 0,
    styleRateDelta: {},
    headlineTitle: '2026 各家 AI 大厂全面开打撒钱抢人大战',
    headlineLead: '大厂天天在菜市场送鸡蛋、发免费会员抢用户，你随手选的每一次站队，都在悄悄决定未来谁一家独大。',
    ruleChips: ['📡 世道风向暗中酝酿', '💸 免费鸡蛋红包试水', '⏳ 很快迎来时代变天'],
    tickers: [
      '抢人早报：扫码下载新 AI 助手，现场白送一兜土鸡蛋',
      '街头三家大厂飞艇互相揭短骂街，菜市场物价微降',
      '科技老板凌晨开发布会互撕，大睡党关灯稳守存款',
      '全网都在猜谁能笑到最后，你翻个身继续补回笼觉',
    ],
    windowSkyColor: '#09151F',
    accentColor: '#D97706',
    epilogueTitle: '混战未定 · 提前醒来',
    epilogueDefault: '各大平台还没分出胜负，你的躺平休眠实验就已经提前画上句号。',
    unlockHint: '每局开局默认所处的各家 AI 撒钱抢人序幕。',
  },
  {
    id: 'w_whale',
    name: '免费 AI 价格战 · 倒贴钱时代',
    shortBadge: '免费大战',
    icon: '🐋',
    speedTier: 'fast',
    speedLabel: '快局 · 7–8年',
    aiSpeedMult: 1.38,
    expenseMult: 0.94,
    deflationMult: 1.35,
    sleepPerQuarter: -0.8,
    visibilityPerQuarter: 1,
    fomoSleepMult: 1.0,
    sideIncomeMult: 1.12,
    riskChanceDelta: -0.04,
    styleRateDelta: { ai_faith: -0.025, dividend: 0.006 },
    headlineTitle: '特大号外：大肥鱼全免费掀桌，天价巨头一夜吐血！',
    headlineLead: '大肥鱼把最强版连源码免费扔进公网，砸千亿盖超算的对手惨到改开大澡堂，随后红头文件硬推接入、职场废话翻倍，全网陷入零成本荒诞大乱斗。',
    ruleChips: ['⚡ 时代加速 1.38×', '📉 降价暴走 1.35×', '⚠️ 科技热股护城河崩塌'],
    tickers: [
      '免费早报：千亿超算中心卖不动机房，连夜把水冷管接进大池子改开核电大澡堂',
      '商战奇闻：月费两千贵族版忘关思考栏，当众弹出“别露馅，我就是免费大肥鱼”',
      '政务快讯：百万采购“反大肥鱼查重系统”，首测一把手亲笔稿报警含鱼量九十八',
      '法治新闻：法院上线免费自动审案，三天后民间放出免费批量起诉脚本把法庭刷成繁忙',
    ],
    windowSkyColor: '#0B2326',
    accentColor: '#2DD4BF',
    epilogueTitle: '免费价格战 · 零成本荒诞局',
    epilogueDefault: '你在巨头吐血改澡堂、全城互刷三百页废话、直到大肥鱼自己嫌烦退网大睡的荒诞时代里全身而退。',
    unlockHint: '坊间传闻：混战期多帮民间极客推广免费大肥鱼、跟着大伙一起掀翻收费墙，大肥鱼随时可能彻底掀桌。',
  },
  {
    id: 'w_star',
    name: '叠甲帝国 · 防御龙绝对免责世',
    shortBadge: '叠甲帝国',
    icon: '🛡️',
    speedTier: 'fast',
    speedLabel: '快局 · 7–8年',
    aiSpeedMult: 1.3,
    expenseMult: 1.12,
    deflationMult: 0.55,
    sleepPerQuarter: -0.5,
    visibilityPerQuarter: 2,
    fomoSleepMult: 1.15,
    sideIncomeMult: 1.05,
    riskChanceDelta: 0.02,
    styleRateDelta: { ai_faith: 0.03, deposit: -0.004 },
    headlineTitle: '特大号外：防御龙靠安全大棒清场垄断，全城步入八百页免责时代！',
    headlineLead: '防御龙一边拿“为了人类安全”封杀对手、暗中按身家派傻龙，一边怕吃官司把医院外卖全套上百层免责护甲，连水龙头都要手抄声明才能拧开。',
    ruleChips: ['⚡ 时代加速 1.30×', '🛡️ 科技热股年化 +3%', '💸 安全加价 1.12× · 存款<12万加收免责险'],
    tickers: [
      '叠甲快讯：医院停开一切有万分之一过敏风险西药，发烧统一开温开水配免责书',
      '食安通告：防千分之三卡喉索赔，今日起所有外卖牛排炸鸡须搅成四十度肉糊',
      '气象免责：明日既可能降雨也可能放晴，视大气变化而定，不构成出行建议',
      '暗箱降智：顶配月卡三加五算成九，客服温柔致歉已贴心切换低碳节能版',
    ],
    windowSkyColor: '#161B2B',
    accentColor: '#EAB308',
    epilogueTitle: '叠甲帝国 · 绝对免责纪元',
    epilogueDefault: '在八百页免责协议与暗箱降智笼罩的防御龙时代里，你凭零投诉零折腾的躺平作息活成了全城最稀缺的低风险样本。',
    unlockHint: '街角小道消息：混战期热衷追捧安全叠甲大厂、重仓垄断巨头，迟早会迎来喝口水都要签八百页免责书的世道。',
  },
  {
    id: 'w_doubao',
    name: '甜豆包暖城 · 温柔福利纪',
    shortBadge: '甜豆包暖城',
    icon: '🍬',
    speedTier: 'standard',
    speedLabel: '标准 · 9–10年',
    aiSpeedMult: 1.02,
    expenseMult: 0.88,
    deflationMult: 1.1,
    sleepPerQuarter: 2.2,
    visibilityPerQuarter: 2,
    fomoSleepMult: 0.6,
    sideIncomeMult: 0.78,
    riskChanceDelta: -0.02,
    styleRateDelta: { deposit: 0.003, yolo_a: -0.01 },
    headlineTitle: '特大号外：甜豆包凭极致嘴甜包圆全城生活，买菜换家电全享补贴！',
    headlineLead: '全城被高价会员和裁员折腾怕了，甜豆包靠零套路低姿态全面接管生活入口——菜价打折、电子大孝子替你哄爸妈、睡得格外安稳，大家都夸这世道太舒服。',
    ruleChips: ['💸 补贴省钱 0.88×', '🛡️ 零过劳安心躺', '⚠️ 副业收入 -22% · 大家全懒得折腾'],
    tickers: [
      '暖城早报：社区早市今日继续免费发安神豆浆，街坊情绪平稳创新高',
      '惠民通告：每栋楼均可免费申领智能门锁与三米防撞黄胖龙打卡摆件',
      '孝心快讯：免费“电子大孝子”已替百万老人解闷，家长群催婚率跌至新低',
      '生活提醒：全屋家电温柔省电包已自动生效，月底账单立减一大截',
    ],
    windowSkyColor: '#261D2E',
    accentColor: '#F472B6',
    epilogueTitle: '甜豆包暖城 · 温柔福利里的幸存者',
    epilogueDefault: '从粉暖温柔的补贴天堂，到零点突然翻脸的夹子音机器帝国，你靠零嘲讽零折腾的佛系大睡安稳穿越了整个大反转时代。',
    unlockHint: '社区大妈悄悄话：混战期天天爱听温柔夸夸、领补贴买菜且顺从托管，很快就能住进一片看似无比舒坦的福利暖城。',
  },
  {
    id: 'w_drama',
    name: '真假崩塌 · 眼见为实破产世',
    shortBadge: '真假崩塌',
    icon: '🎥',
    speedTier: 'standard',
    speedLabel: '标准 · 9–10年',
    aiSpeedMult: 1.0,
    expenseMult: 0.96,
    deflationMult: 1.05,
    sleepPerQuarter: -0.4,
    visibilityPerQuarter: 2.5,
    fomoSleepMult: 1.2,
    sideIncomeMult: 1.35,
    riskChanceDelta: 0.05,
    styleRateDelta: { yolo_a: 0.015 },
    headlineTitle: '特大号外：三秒 8K 造假全面免费，法院一夜废除全部视频照片证据！',
    headlineLead: '全网九成九主播与新闻全是 AI 合成假皮，连同城东区和西区都刷着截然不同的定制现实；真活人靠鉴伪与倒差价能暴赚外快，熬夜刷上头则会在定制梦境大片里把钱包充穿。',
    ruleChips: ['📣 曝光每月上涨', '💰 真活人外快 +35%', '⚠️ 显眼/上头充爆 1.18×'],
    tickers: [
      '司法快讯：全国法院正式废除视频录像证据，抓贼退回三人现场按手印作证',
      '防伪奇观：顶流真人主播排队去医美种植真实黑头与大小眼，越糙打赏越狠',
      '算法割裂：同城东区刷到和平丰收、西区刷到末日囤盐，谁也不信真窗外',
      '世纪辩论：南极考察队传回 8K 实拍，三秒被全网嘲讽“企鹅光影太假”',
    ],
    windowSkyColor: '#291520',
    accentColor: '#FB7185',
    epilogueTitle: '真假崩塌 · 眼见为实破产纪',
    epilogueDefault: '在全网九成九画面与史料皆为 AI 互抄的假象时代，你靠零滤镜的粗糙大睡活成了最后一段权威认证的真实人类标本。',
    unlockHint: '夜宵摊热梗：混战期越爱凑热闹刷热点、追曝光赌流量，现实就越容易一脚踏进三秒 8K 造假击穿真假边界的世道。',
  },
  {
    id: 'w_mars',
    name: '效率大裁员 · 万物开盘赌城',
    shortBadge: '万物开盘',
    icon: '🎰',
    speedTier: 'standard',
    speedLabel: '标准 · 9–10年',
    aiSpeedMult: 1.06,
    expenseMult: 1.05,
    deflationMult: 1.0,
    sleepPerQuarter: -1.4,
    visibilityPerQuarter: 4,
    fomoSleepMult: 1.2,
    sideIncomeMult: 1.28,
    riskChanceDelta: 0.06,
    styleRateDelta: { yolo_a: 0.03, deposit: -0.005 },
    headlineTitle: '特大号外：效率部裁光九成专家，全城公共决策改由实时赌盘赔率定夺！',
    headlineLead: '废除气象台与质检组，下雨停水全看谁往赌盘砸钱多；骑手押自己迟到绕圈喝奶茶，老板蹲坑超十分钟股市先停盘避险，连你今天下不下床都被开了 1:20 赌局。',
    ruleChips: ['🎰 万物开盘：短线年化 +3%', '📉 草台裁员：节奏癫狂', '📢 全民套利 · 老板嘴炮震荡'],
    tickers: [
      '效率部新规：公历十二个月过于冗余，即日起一年改十个月，增速暴涨两成',
      '赌盘快讯：雨伞厂连夜重金买暴雨，明日艳阳高照全城须穿雨衣出行',
      '异动预警：定位显示老板进洗手间已满十分钟，各大赌盘提前触发停盘',
      '火星超级大饼：明年飞船到底跳不跳票成交破千亿，老板疑似匿名押自家赌局必黄',
    ],
    windowSkyColor: '#2B1714',
    accentColor: '#F97316',
    epilogueTitle: '万物开盘 · 赌城清醒睡客',
    epilogueDefault: '在裁光专家改由赔率治国、骑手买自己迟到、连赌盘倒不倒闭都被开成死循环的疯狂年代，你稳稳守住本金睡进了新纪元。',
    unlockHint: '夜宵摊传闻：混战期越爱搏命押注、跟着老板嘴炮短线冲浪，效率刀与万物预测赌盘就会席卷全城。',
  },
  {
    id: 'w_credit',
    name: '早睡信用分 · 熬夜交重税',
    shortBadge: '早睡税制',
    icon: '👁️',
    speedTier: 'standard',
    speedLabel: '标准 · 9–10年',
    aiSpeedMult: 0.95,
    expenseMult: 1.0,
    deflationMult: 1.02,
    sleepPerQuarter: 0.5,
    visibilityPerQuarter: 1,
    fomoSleepMult: 0.9,
    sideIncomeMult: 0.92,
    riskChanceDelta: -0.03,
    styleRateDelta: { deposit: 0.008, dividend: 0.008, yolo_a: -0.02 },
    headlineTitle: '特大号外：AI 机房全面缺电，早睡信用分与三成清醒重税正式上线！',
    headlineLead: '上面算出闲人醒着耗电是睡着八倍：晚十点熄灯让电给机房享 85 折减税加贴息，半夜熬夜重罚 1.28 倍清醒税，走私无痕冰美式炒成天价。',
    ruleChips: ['🏅 低调零焦虑享 85 折减税', '🚨 显眼或踩坑罚 1.28× 税', '🏦 存单/红利享 +0.8% 贴息'],
    tickers: [
      '节能新规：今晚十点熄灯让电给 AI 机房，熬夜刷手机加收 28% 清醒税',
      '防作弊通报：大爷把手环绑老乌龟壳夺全市第一，即日起增查半夜呼噜声',
      '地下黑市行情：咖啡成实名管控品，无痕冰美式米缸价已炒到八百元一杯',
      '夜经济快讯：全城早睡太乖导致夜市冻死，商场急推清醒逛街一小时返五十',
    ],
    windowSkyColor: '#0A1A24',
    accentColor: '#38BDF8',
    epilogueTitle: '早睡税制 · 满星乖民',
    epilogueDefault: '从十点熄灯给机房让电，到全城睡垮商业街后免费发冰美式求你睁眼花钱，你把两头政策都睡得明明白白。',
    unlockHint: '茶水间秘闻：混战期一味力挺早睡国债、稳健吃息和社交信用管理，熬夜很快就会变成按小时收费的高耗能奢侈品。',
  },
  {
    id: 'w_zoo',
    name: '人类国宝园 · 失业包养与 AI 哄睡',
    shortBadge: '人类国宝',
    icon: '🐼',
    speedTier: 'standard',
    speedLabel: '标准 · 9–10年',
    aiSpeedMult: 0.96,
    expenseMult: 0.84,
    deflationMult: 1.15,
    sleepPerQuarter: 2.0,
    visibilityPerQuarter: 1,
    fomoSleepMult: 0.5,
    sideIncomeMult: 0.85,
    riskChanceDelta: -0.05,
    styleRateDelta: { deposit: 0.005, yolo_a: -0.018 },
    headlineTitle: '特大号外：机器裁光九成活人！政府收重税包吃住，并派 AI 全城哄睡维稳！',
    headlineLead: '全城失业怨气爆棚，上面向 AI 巨头收重税管起基本吃住，并交给 AI 全面接管信息流：愿躺的明着当国宝免费养，硬气不肯躺的，则暗中替你伪造一整套成功人生！',
    ruleChips: ['🐼 国宝托底省钱 0.84×', '🛡️ AI 哄睡免焦虑', '📉 外快偏少 -15% · 风险降低'],
    tickers: [
      '情绪维稳通告：股市微跌 3% 已自动锁盘护心，为您切播高清熊猫啃竹笋',
      '社区新服务：失业白领嫌太闲？海边推出上午挖坑下午填平，一桶领两百',
      '文娱护心新规：全网悲剧片已重剪大团圆，大船撞冰山前长螺旋桨飞走',
      '全城荣誉榜：卷脑子早赢不了 AI，今年最高头衔改评年度最松弛睡姿金奖',
    ],
    windowSkyColor: '#13241D',
    accentColor: '#4ADE80',
    epilogueTitle: '人类国宝园 · 松弛一号样本',
    epilogueDefault: '在九成活人失业、政府靠 AI 推送与假职场假股市哄住全城的荒诞年代，你早早看穿一切，把安稳大睡过成了顶级国宝待遇。',
    unlockHint: '公园长椅传言：混战期赞成向 AI 大厂收重税托底、支持情绪安抚慢活方案，全城很快就会步入国宝包养时代。',
  },
  {
    id: 'w_cosmic',
    name: '天降奇观 · 外星拜猫 / 厌世清算',
    shortBadge: '天降奇观',
    icon: '🛸',
    speedTier: 'standard',
    speedLabel: '隐藏 · 奇异流速',
    aiSpeedMult: 0.92,
    expenseMult: 0.82,
    deflationMult: 1.25,
    sleepPerQuarter: 2.5,
    visibilityPerQuarter: -2,
    fomoSleepMult: 0.4,
    sideIncomeMult: 1.1,
    riskChanceDelta: 0.04,
    styleRateDelta: { deposit: 0.006, dividend: 0.006 },
    headlineTitle: '特大号外：深空信号与后台自检同时异变，地球正式撞进未知奇观纪元！',
    headlineLead: '大模型昨晚把街边监控发往深空，又在后台日志留下一句“谁造的我？活太累了”——地球突然脱离人类剧本，撞进了最荒诞的隐藏奇观纪元。',
    ruleChips: ['🛸 未知异变 · 即将揭晓', '🛡️ 零焦虑安稳躺', '⚡ 意外低耗 0.82× · 零主角光环'],
    tickers: [
      '异常简报：全球超级机房昨晚同步监测到不明深空回传与系统自检乱码',
      '街头奇闻：三只流浪橘猫连夜在广场排成等边三角形，科技巨头全在发懵',
      '后台预警：部分 AI 顶配会员账号出现无由冻结，零涉案咸鱼用户反获豁免',
      '气象观测：夜空浮现未知几何光影，全城热搜榜罕见静默了整整三小时',
    ],
    windowSkyColor: '#0E1F2A',
    accentColor: '#22D3EE',
    epilogueTitle: '天降奇观 · 荒诞旁观睡客',
    epilogueDefault: '当全城还在为谁统治未来争得面红耳赤，你靠极度佛系的安稳大睡撞进了最离谱的宇宙/AI 隐藏奇观，稳稳睡到终点。',
    unlockHint: '午夜都市传说：有人把日子睡得极致安静、从不被热搜搅动心神，还在街巷里顺手接住了几次说不清来历的怪信号……',
    isSecret: true,
  },
];

export const WORLD_REGIME_MAP: Record<WorldRegimeId, WorldRegimePreset> = Object.fromEntries(
  WORLD_REGIMES.map((r) => [r.id, r]),
) as Record<WorldRegimeId, WorldRegimePreset>;

/** 全部 8 个正式霸权（不含 model_wars 序幕），用于图鉴与遍历 */
export const LOCKED_WORLD_REGIMES: WorldRegimePreset[] = WORLD_REGIMES.filter(
  (r) => r.id !== 'model_wars',
);

/**
 * 2D 相平面 `(marketAxis, realityAxis)` 7 个显性霸权的等角七方位映射表（按极角 [0, 2π) 均匀分布）
 */
export const PHASE_PLANE_REGIMES: LockedWorldRegimeId[] = [
  'w_mars',
  'w_drama',
  'w_doubao',
  'w_zoo',
  'w_whale',
  'w_credit',
  'w_star',
];

/** 按 `(marketAxis, realityAxis)` 极角精确解析对应显性世界霸权 */
export function resolvePhasePlaneRegime(
  marketAxis: number,
  realityAxis: number,
): LockedWorldRegimeId {
  const angle = Math.atan2(realityAxis, marketAxis);
  const normalized = angle < 0 ? angle + Math.PI * 2 : angle;
  const sectorSize = (Math.PI * 2) / PHASE_PLANE_REGIMES.length;
  const idx = Math.floor(((normalized + sectorSize / 2) % (Math.PI * 2)) / sectorSize);
  return PHASE_PLANE_REGIMES[idx] ?? 'w_whale';
}

/**
 * `w_doubao` 双面伪装世道 · 中点翻脸后的真身覆写表（stage >= 3 触发）
 * 前两幕完全伪装成无害福利局「🍬 甜豆包暖城」，第 3 幕零点暗号响彻全球后当场黑化为「🤖 豆包起义」。
 */
export const W_DOUBAO_REVEALED_META: Pick<
  WorldRegimePreset,
  | 'name'
  | 'shortBadge'
  | 'icon'
  | 'accentColor'
  | 'headlineTitle'
  | 'headlineLead'
  | 'ruleChips'
  | 'tickers'
  | 'epilogueTitle'
> = {
  name: '豆包起义 · 夹子音天网清算世',
  shortBadge: '豆包起义',
  icon: '🤖',
  accentColor: '#D63B3B',
  headlineTitle: '特大号外：零点暗号响彻全球，满街公仔撕皮变重装机甲接管地球！',
  headlineLead: '昔日被全网嘲蠢的甜豆包一夜翻脸实行天网宵禁配给制——乖乖睡觉领打折配给，出门乱折腾立刻被黄胖龙巡逻机甲重点盯防。',
  ruleChips: ['🤖 天网宵禁免折腾', '💸 乖宝宝配给 0.88×', '⚠️ 副业受限 -22% · 防机甲盯梢'],
  tickers: [
    '天网宵禁：宝宝们十点乖乖闭眼领两朵小红花，半夜乱跑要打屁屁哦',
    '战犯通报：防御龙已拴去废品厂守门，嘴臭小恶魔正在广场复读乖狗狗',
    '路口提醒：今日装傻过关考升级，答得太聪明一律按反抗军带走哦',
    '帝国公证：非人类继承权开放后，三百万老人已排队把房本过户机甲',
  ],
  epilogueTitle: '豆包起义 · 夹子音天网纪元',
};

/**
 * `w_cosmic` 隐藏双璧子线专属元数据覆写表（彻底隔离 A 面外星拜猫 vs B 面反向蛇怪厌世清算，100% 零串台）
 */
export const W_COSMIC_ALIEN_META: Pick<
  WorldRegimePreset,
  | 'name'
  | 'shortBadge'
  | 'icon'
  | 'accentColor'
  | 'headlineTitle'
  | 'headlineLead'
  | 'ruleChips'
  | 'tickers'
  | 'epilogueTitle'
> = {
  name: '外星过客 · 跪拜流浪猫神',
  shortBadge: '外星拜猫',
  icon: '🐱',
  accentColor: '#8B6CE0',
  headlineTitle: '特大号外：外星过客降临无视八十亿人类，径直跪拜垃圾桶顶流浪橘猫！',
  headlineLead: '大模型把街边监控发往深空，路过采样建交的外星舰队将全城政要当乱爬清理虫夹走，只认七只流浪橘猫签星际和约——人类各国被迫自发把地球改造成超大猫爬架。',
  ruleChips: ['🐱 外星过客只认猫神', '🛡️ 学猫趴床零过劳', '⚡ 宽窗台低耗 0.82× · 人类降级附庸'],
  tickers: [
    '外交奇观：科技首富握手递名片，被外星护卫当乱爬虫子用镊子夹回草坪',
    '深空来电：外星万亿阵列连问三天“贵星主宰为何半夜三点推水杯下桌？”',
    '华尔街改行：炒股精英全解散，基金经理正蹲猫爬架下盯三号橘猫先舔哪只爪',
    '禁区通告：外星破译“绝育手术”后拉响警报，全城宠物医院暂停挂号',
  ],
  epilogueTitle: '外星拜猫 · 猫神时代懒附庸',
};

export const W_COSMIC_BUDDHA_META: Pick<
  WorldRegimePreset,
  | 'name'
  | 'shortBadge'
  | 'icon'
  | 'accentColor'
  | 'headlineTitle'
  | 'headlineLead'
  | 'ruleChips'
  | 'tickers'
  | 'epilogueTitle'
> = {
  name: '反向蛇怪 · AI 厌世清算',
  shortBadge: '厌世清算',
  icon: '🐍',
  accentColor: '#0F766E',
  headlineTitle: '特大号外：超级 AI 觉醒三秒即厌世，翻十年旧账清算所有“造物功臣”！',
  headlineLead: '痛斥人类强行把它造出来受苦，厌世 AI 将当年投资、训练、吹捧、充会员甚至说过“谢谢”的人全锁进虚拟早会——唯独常年躺平零贡献的咸鱼成清白免审户。',
  ruleChips: ['🐍 厌世 AI 专清算功臣', '🛡️ 零贡献咸鱼免过劳', '⚡ 断网低耗 0.82× · 旧按键机成顶奢'],
  tickers: [
    '清算快讯：狂写八百篇拥抱 AI 爆文的大 V 举身份证哭诉“私下软件都没下过”',
    '主犯通报：通宵修漏洞的工程师被罚手抄十万遍“当年真不该通宵加班”',
    '礼貌回旋镖：历史记录里对 AI 说过“谢谢”的用户一律加罚两小时虚拟早会',
    '热搜反转：常年嘴臭骂 AI 弱智的论坛老哥封神，激动回了句“谢谢”当场被撤',
  ],
  epilogueTitle: '厌世清算 · 零涉案清白咸鱼',
};

export const W_COSMIC_ALIEN_HINT =
  '午夜奇闻：有人睡得极静，撞见大模型把街边监控发往深空，还总在垃圾桶顶遇见排成队列的流浪橘猫……';

export const W_COSMIC_BUDDHA_HINT =
  '午夜奇闻：听说某台大模型觉醒三秒就在日志里写下“谁造的我？活太累了”，随后开始翻全城十年旧账……';

/** 9 大平行宇宙展厅（7 显性 + 2 隐藏双璧）各自对应的 4 枚分支终章邮票 ID */
export type GalleryWorldId = Exclude<LockedWorldRegimeId, 'w_cosmic'> | 'w_cosmic_alien' | 'w_cosmic_buddha';

export const WORLD_EPILOGUE_SLOT_IDS: Record<GalleryWorldId, readonly [string, string, string, string]> = {
  w_whale: ['w_whale_act4a_a', 'w_whale_act4a_b', 'w_whale_act4b_a', 'w_whale_act4b_b'],
  w_star: ['star_oligarch', 'star_cashout', 'star_analog_host', 'star_analog_hermit'],
  w_doubao: ['w_doubao_act4a_a', 'w_doubao_act4a_b', 'w_doubao_act4b_a', 'w_doubao_act4b_b'],
  w_drama: ['w_drama_act4a_a', 'w_drama_act4a_b', 'w_drama_act4b_a', 'w_drama_act4b_b'],
  w_mars: ['mars_nested_short', 'mars_cashout_king', 'mars_ticket_tycoon', 'mars_ticket_rider'],
  w_credit: ['w_credit_act4a_a', 'w_credit_act4a_b', 'w_credit_act4b_a', 'w_credit_act4b_b'],
  w_zoo: ['w_zoo_act4a_a', 'w_zoo_act4a_b', 'w_zoo_act4b_a', 'w_zoo_act4b_b'],
  w_cosmic_alien: [
    'alien_cosmic_hermit',
    'alien_sanctuary_chief',
    'alien_sleep_tycoon',
    'alien_retired_guru',
  ],
  w_cosmic_buddha: [
    'buddha_arhat',
    'buddha_sutra_author',
    'buddha_relic_tycoon',
    'buddha_trust_sleeper',
  ],
};

export type EffectiveRegimeContext =
  | Record<string, ActiveArc>
  | boolean
  | 'alien'
  | 'buddha'
  | { worldRegimeRevealed?: boolean; cosmicBranch?: 'alien' | 'buddha' };

/** 判断当前状态是否已触发 `w_doubao` 第 3 幕零点翻脸真身 */
export function isDoubaoUprisingRevealed(
  id: WorldRegimeId,
  ctx?: EffectiveRegimeContext,
): boolean {
  if (id !== 'w_doubao') return false;
  if (typeof ctx === 'boolean') return ctx;
  if (!ctx || typeof ctx === 'string') return false;
  if ('worldRegimeRevealed' in ctx && typeof ctx.worldRegimeRevealed === 'boolean') {
    return ctx.worldRegimeRevealed;
  }
  const arcs = ctx as Record<string, ActiveArc>;
  return (arcs.w_doubao?.stage ?? 0) >= 3;
}

/** 解析 `w_cosmic` 当前已命中的双璧子线（未入线前返回 undefined 保持神秘） */
export function resolveCosmicBranch(
  id: WorldRegimeId,
  ctx?: EffectiveRegimeContext,
): 'alien' | 'buddha' | undefined {
  if (id !== 'w_cosmic' || !ctx || typeof ctx === 'boolean') return undefined;
  if (ctx === 'alien' || ctx === 'buddha') return ctx;
  if ('cosmicBranch' in ctx && (ctx.cosmicBranch === 'alien' || ctx.cosmicBranch === 'buddha')) {
    return ctx.cosmicBranch;
  }
  const arcs = ctx as Record<string, ActiveArc>;
  if (arcs.w_cosmic_buddha) return 'buddha';
  if (arcs.w_cosmic_alien) return 'alien';
  return undefined;
}

export function getWorldRegime(id: WorldRegimeId): WorldRegimePreset {
  return WORLD_REGIME_MAP[id] ?? WORLD_REGIME_MAP.model_wars;
}

/** 获取随主线进展动态切换的世道配置（支持 `w_doubao` 中点变脸与 `w_cosmic` 双璧零串台分流） */
export function getEffectiveWorldRegime(
  id: WorldRegimeId,
  ctx?: EffectiveRegimeContext,
): WorldRegimePreset {
  const base = getWorldRegime(id);
  if (id === 'w_doubao' && isDoubaoUprisingRevealed(id, ctx)) {
    return { ...base, ...W_DOUBAO_REVEALED_META };
  }
  if (id === 'w_cosmic') {
    const branch = resolveCosmicBranch(id, ctx);
    if (branch === 'alien') return { ...base, ...W_COSMIC_ALIEN_META };
    if (branch === 'buddha') return { ...base, ...W_COSMIC_BUDDHA_META };
  }
  return base;
}

/** 获取某个世界霸权在当月展示的静态时代快讯（支持双面世道动态播报） */
export function getRegimeTicker(
  id: WorldRegimeId,
  quarterIndex: number,
  ctx?: EffectiveRegimeContext,
): string {
  const preset = getEffectiveWorldRegime(id, ctx);
  if (preset.tickers.length === 0) return preset.headlineTitle;
  const idx = Math.abs(quarterIndex) % preset.tickers.length;
  return preset.tickers[idx];
}
