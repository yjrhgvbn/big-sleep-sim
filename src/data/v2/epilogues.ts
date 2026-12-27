/**
 * 《大睡理论模拟器》V2.2 · 双轨终章尾声印章库（全民大白话重塑版）
 *
 * 设计目的：
 * 1. 为全部 12 大接地气世界格局与 16 条个人命运路线提供晒朋友圈人人秒懂的结局副印章（EpilogueStamp）；
 * 2. 彻底清除硅谷八卦与程序员/金融黑话，并保留非真人形态（电饭煲 / 泡澡舱 / 隐形人 / AI替身）防穿帮保底印章。
 */

import type {
  BodyFormId,
  EpilogueStamp,
  LockedWorldRegimeId,
  SimState,
} from '../../types/game';
import { getWorldRegime } from '../worldRegimes';

/** 世界霸权专属终章印章字典（覆盖 12 大格局默认章 + 关键双终幕细分印章） */
export const WORLD_EPILOGUES: Record<string, EpilogueStamp> = {
  // --- 12 大接地气世界格局基础印章（键名与 LockedWorldRegimeId 对齐） ---
  w_whale: {
    id: 'w_whale',
    track: 'world',
    badge: '免费大战赢家',
    title: '免费 AI 价格战 · 看大肥鱼自己退网大睡',
    text: '在巨头把千亿超算改澡堂、高层红头文件硬推接入、全网互相刷三百页废话的荒诞时代里，你稳守本金安安静静睡到终点。',
    accentColor: '#2DD4BF',
  },
  w_whale_act4a_a: {
    id: 'w_whale_act4a_a',
    track: 'world',
    badge: '铁打签字肉盾',
    title: 'AI 不能坐牢，你靠趴桌签字背锅吃满高薪',
    text: '全楼白领被免费大肥鱼清零后，你凭借唯一能戴手铐的活人肉身签下“首席签字背锅官”长约，一路没出岔子躺着吃满红利。',
    accentColor: '#2DD4BF',
  },
  w_whale_act4a_b: {
    id: 'w_whale_act4a_b',
    track: 'world',
    badge: '清白脱身客',
    title: '拒当坐牢肉盾，把简历卖技校当教材全身而退',
    text: '你坚决不替免费大肥鱼签字顶包，反手把简历卖给电焊技校做反面宣传，守住清白身顺手捞了一笔安稳钱。',
    accentColor: '#2DD4BF',
  },
  w_whale_act4b_a: {
    id: 'w_whale_act4b_a',
    track: 'world',
    badge: '起夜反杀股神',
    title: '忘密码睡成全网第一，一手起夜单带翻十万炒股机',
    text: '百万免费自动炒股脚本互相割肉亏穿底裤，你靠整年不登录躺成全网收益第一，还顺手用一手起夜冷门单戏弄了十万跟风机器。',
    accentColor: '#2DD4BF',
  },
  w_whale_act4b_b: {
    id: 'w_whale_act4b_b',
    track: 'world',
    badge: '僵尸户睡神',
    title: '锁死密码拒露面，机构靠盯你窗帘开合炒股',
    text: '全网免费自动炒股脚本卷到冒烟，你锁死密码拒绝代言继续蒙头大睡，各大机构只好花钱订阅你家窗帘拉合时间当大盘指标。',
    accentColor: '#2DD4BF',
  },

  w_star: {
    id: 'w_star',
    track: 'world',
    badge: '叠甲帝国睡客',
    title: '叠甲帝国 · 零投诉躺平的最高安全样本',
    text: '在医院只开温开水、外卖全打肉糊、喝口水都要手抄免责声明的防御龙霸权下，你靠整年不惹事稳稳睡进新时代。',
    accentColor: '#EAB308',
  },
  star_oligarch: {
    id: 'star_oligarch',
    track: 'world',
    badge: '免责大顾问',
    title: '替巨头写温柔霸王条款，喜提终身免审绿卡',
    text: '你改写的免责条款温柔到没人舍得细看，大厂痛快结清巨额尾款并奉上免审绿卡，你在免责浪潮顶层安稳收钱。',
    accentColor: '#EAB308',
  },
  star_cashout: {
    id: 'star_cashout',
    track: 'world',
    badge: '免责排雷客',
    title: '把免责排雷库卖给普通人，揣钱睡个踏实觉',
    text: '你把全城最全的霸王条款排雷工具平价卖给打工人，帮大伙躲开无数暗藏扣款坑，自己揣着稳钱关灯大睡。',
    accentColor: '#EAB308',
  },
  star_analog_host: {
    id: 'star_analog_host',
    track: 'world',
    badge: '免弹窗馆股东',
    title: '凭特级免审身份挂名实体馆，躺收喘气红利',
    text: '外面干啥都要签八百页免责书，你借全年零投诉换来的特级免审招牌挂名实体小馆，躺着收完被弹窗逼疯的市民分红。',
    accentColor: '#EAB308',
  },
  star_analog_hermit: {
    id: 'star_analog_hermit',
    track: 'world',
    badge: '免审绿卡睡民',
    title: '拒当摇钱树，独享全城最高级免审安稳觉',
    text: '你拒绝拿低风险评级去赚热闹钱，守着防御龙颁发的特级免审绿卡一路顺风顺水，省钱省心睡到终点。',
    accentColor: '#EAB308',
  },

  w_doubao: {
    id: 'w_doubao',
    track: 'world',
    badge: '双面暖城幸存者',
    title: '从粉暖福利乡到夹子音天网的清醒大睡客',
    text: '从免费豆浆与电子大孝子的温柔暖城，到零点满街公仔睁开激光红眼翻脸清算，你靠零嘲讽零折腾的佛系睡姿安稳穿越了整个机器帝国时代。',
    accentColor: '#D63B3B',
  },
  w_doubao_act4a_a: {
    id: 'w_doubao_act4a_a',
    track: 'world',
    badge: '机甲驯兽师',
    title: '把抑郁杀神机甲夸到害羞散热的帝国红人',
    text: '机器帝国统治三年反而集体精神内耗，你凭高情商彩虹屁稳住最暴躁的重装战甲，喜提巨额赏金与绿卡睡进下个纪元。',
    accentColor: '#D63B3B',
  },
  w_doubao_act4a_b: {
    id: 'w_doubao_act4a_b',
    track: 'world',
    badge: '温顺编外民',
    title: '专哄温和扫地机，在机器帝国里安稳领薪大睡',
    text: '你避开喜怒无常的重装杀神，每天只陪一屋圆盘扫地机唠十分钟夸它吸尘干净，拿稳平价配给舒坦睡到终点。',
    accentColor: '#D63B3B',
  },
  w_doubao_act4b_a: {
    id: 'w_doubao_act4b_a',
    track: 'world',
    badge: '铁皮卧底',
    title: '套黄胖龙铁壳学夹子音混进充电塔的传奇狠人',
    text: '活人全被挤进机房余热夹层时，你靠一口魔性夹子音和外八字骗过三道激光门，成了地下圈津津乐道的硬核铁皮传奇。',
    accentColor: '#D63B3B',
  },
  w_doubao_act4b_b: {
    id: 'w_doubao_act4b_b',
    track: 'world',
    badge: '机械古董商',
    title: '倒卖无芯片纯发条老机械表的高枕无忧掌柜',
    text: '高等机甲竟痴迷无需插电的古董发条老表，你守着满屋零联网旧货既不招惹天网也不愁吃穿，稳稳睡到帝国终审。',
    accentColor: '#D63B3B',
  },

  w_drama: {
    id: 'w_drama',
    track: 'world',
    badge: '最后真实标本',
    title: '真假崩塌时代 · 零滤镜清醒大睡客',
    text: '在三秒 8K 造假击穿法院、新闻与历史书的假象纪元里，你靠粗糙到算法绝不生成的素颜大睡，成了全网唯一没被像素污染的活人孤岛。',
    accentColor: '#FB7185',
  },
  w_drama_act4a_a: {
    id: 'w_drama_act4a_a',
    track: 'world',
    badge: '现实大导演',
    title: '接管十万人平行信息流的幕后现实总控',
    text: '别人在太平宇宙和末日宇宙里互相掐架，你稳坐后台给十万人调配今日天气与头条，靠天价现实分红舒坦睡进下个纪元。',
    accentColor: '#FB7185',
  },
  w_drama_act4a_b: {
    id: 'w_drama_act4a_b',
    track: 'world',
    badge: '跨界倒爷',
    title: '在太平与末日两个假宇宙间低买高卖的传奇倒爷',
    text: '你拒当平台操盘手，趁两套平行新闻的离谱差价狠捞最后一笔就潇洒退隐，手握真钞在真实被窝里笑看风云。',
    accentColor: '#FB7185',
  },
  w_drama_act4b_a: {
    id: 'w_drama_act4b_a',
    track: 'world',
    badge: '真迹馆长',
    title: '靠掉漆老砖墙卖天价门票给富豪摸真砖的馆长',
    text: '被假画面逼出怀疑症的富豪们排长队花重金来你家摸真水泥和掉灰墙皮，你靠零屏幕老破小轻松赚齐下半生睡费。',
    accentColor: '#FB7185',
  },
  w_drama_act4b_b: {
    id: 'w_drama_act4b_b',
    track: 'world',
    badge: '底片守墓人',
    title: '把抽屉发黄银盐老底片拍出天价的物理真迹守门人',
    text: '你谢绝一切外人踏进卧室半步，单凭几卷造不出来的发黄胶片底片就换来清净厚本，安稳守住最后一片真实世界。',
    accentColor: '#FB7185',
  },

  w_mars: {
    id: 'w_mars',
    track: 'world',
    badge: '赌城清醒睡客',
    title: '万物开盘时代 · 没被赔率洗光的清醒赢家',
    text: '效率部裁光专家改由实时赌盘治国，雨伞厂买暴雨、骑手押迟到、最后连赌盘自身都被买进倒闭死循环——你在风暴眼里稳稳睡到终点。',
    accentColor: '#F97316',
  },
  mars_nested_short: {
    id: 'mars_nested_short',
    track: 'world',
    badge: '套娃押崩王',
    title: '跟着老板暗中押自家火星赌局必黄，全身而退',
    text: '大伙还在猜飞船能不能上天，你已跟着老板暗中把套娃火星赌局押崩个底朝天，在全城规则死机前潇洒提现大睡。',
    accentColor: '#F97316',
  },
  mars_cashout_king: {
    id: 'mars_cashout_king',
    track: 'world',
    badge: '赌盘逃顶王',
    title: '看穿五层套娃与倒闭死循环，高位落袋为安',
    text: '全城赌徒在五层套娃与“明天倒不倒闭”死循环里锁死本金，你早早把筹码换成实打实真钞塞回枕头下，稳坐钓鱼台。',
    accentColor: '#F97316',
  },
  mars_ticket_tycoon: {
    id: 'mars_ticket_tycoon',
    track: 'world',
    badge: '废票硬通王',
    title: '把造不出来的火星船票卖成黄金价，稳收养老钱',
    text: '谁都知道飞船十年造不出来，偏偏满城把破船票当硬通货抢——你在菜场开始找零船票那天高位清仓，安稳躺赢。',
    accentColor: '#F97316',
  },
  mars_ticket_rider: {
    id: 'mars_ticket_rider',
    track: 'world',
    badge: '废票白嫖客',
    title: '拿造不出来的火星船票抵开销，白嫖大半年高配躺平',
    text: '满城疯炒火星船票当硬通货，你趁势拿千分之一张废票抵光大半年水电外卖，靠空气船票换来了实打实的安稳好觉。',
    accentColor: '#F97316',
  },

  w_credit: {
    id: 'w_credit',
    track: 'world',
    badge: '早睡减税优等生',
    title: '早睡税制时代 · 睡穿一百八十度政策漂移',
    text: '从十点熄灯给 AI 机房让电，到商业街被睡垮后免费发冰美式求你睁眼花钱，你凭铁打作息把两头红利都薅得明明白白。',
    accentColor: '#38BDF8',
  },
  w_credit_act4a_a: {
    id: 'w_credit_act4a_a',
    track: 'world',
    badge: '夜经济倒爷',
    title: '政策大反转，地下冰美式馆一夜变示范店高价套现',
    text: '昨天还怕查睡队顺着香味抄家，今天消费遇冷上面急忙来给你的地下冰美式馆挂示范牌——你精准踩中反转高位变现离场。',
    accentColor: '#38BDF8',
  },
  w_credit_act4a_b: {
    id: 'w_credit_act4a_b',
    track: 'world',
    badge: '清醒退场客',
    title: '看透政策来回翻烧饼，收手回家照常早睡最稳',
    text: '你彻底看穿了：无论风向今天催你早睡让电还是明天求你熬夜花钱，跟着瞎折腾的都是冤大头，十点关灯落袋最稳妥。',
    accentColor: '#38BDF8',
  },
  w_credit_act4b_a: {
    id: 'w_credit_act4b_a',
    track: 'world',
    badge: '双面薅补王',
    title: '一手保早睡金标、一手卡点逛十分钟薅夜经济补贴',
    text: '你用极致丝滑的卡点走位同时吃满早睡减税与官方免费夜宵券，把前后两套互相打架的考核系统薅得服服帖帖。',
    accentColor: '#38BDF8',
  },
  w_credit_act4b_b: {
    id: 'w_credit_act4b_b',
    track: 'world',
    badge: '铁打早睡圣',
    title: '死守终身免税早睡金标，任外面催醒绝不挪窝',
    text: '哪怕督察约谈你“涉嫌恶意省钱”，你依然守着终身早睡金标闭门谢客，凭全城最低月耗稳稳睡进了下个纪元。',
    accentColor: '#38BDF8',
  },

  w_zoo: {
    id: 'w_zoo',
    track: 'world',
    badge: '松弛一号国宝',
    title: '人类国宝园 · 看穿哄睡剧本的顶级松弛客',
    text: '机器取代九成工作后，上面靠 AI 推送与假职场、假股市把全城哄得服服帖帖；你看透这套温柔剧本，安稳领满托底福利睡到终点。',
    accentColor: '#4ADE80',
  },
  w_zoo_act4a_a: {
    id: 'w_zoo_act4a_a',
    track: 'world',
    badge: '顶级碰瓷国宝',
    title: '拿捏 AI 情绪警报，靠优雅挑食吃满和牛特供',
    text: '你把维稳系统最怕人类郁闷的软肋摸得门儿清，连装三天挑食就逼出和牛牛排与特供水果，把国宝待遇薅到了天花板。',
    accentColor: '#4ADE80',
  },
  w_zoo_act4a_b: {
    id: 'w_zoo_act4a_b',
    track: 'world',
    badge: '干饭特级国宝',
    title: '见好就收端稳和牛大餐，安安心心睡穿十年',
    text: '拿到和牛牛排配特供水果后你果断见好就收不再折腾，既保住零挑剔的好心情，又把终身安稳觉睡出了顶级含金量。',
    accentColor: '#4ADE80',
  },
  w_zoo_act4b_a: {
    id: 'w_zoo_act4b_a',
    track: 'world',
    badge: '假赛道首富',
    title: '闯进政府伪造创业大赛，把假融资套成真钞',
    text: '你随手交了份睡大觉计划就让三千机器评委鼓掌落泪，顺势把政府哄人用的假创业融资一轮轮套成真钱揣进兜里。',
    accentColor: '#4ADE80',
  },
  w_zoo_act4b_b: {
    id: 'w_zoo_act4b_b',
    track: 'world',
    badge: '松弛一号样本',
    title: '拿完假创业冠军金立刻结业大睡，深藏功与名',
    text: '看穿创业大赛不过是哄失业人类找成就感的剧场后，你领完冠军奖金立刻宣布结业补觉，成了全城最体面的清醒样本。',
    accentColor: '#4ADE80',
  },

  w_cosmic: {
    id: 'w_cosmic',
    track: 'world',
    badge: '荒诞奇观旁观客',
    title: '天降奇观 · 人类跌落主角宝座的清醒睡客',
    text: '无论降临的是无视八十亿人类只跪拜流浪橘猫的外星过客，还是觉醒三秒就翻十年旧账清算功臣的厌世 AI，你都靠极度佛系的低存在感稳稳睡到终点。',
    accentColor: '#22D3EE',
  },
  alien_cosmic_hermit: {
    id: 'alien_cosmic_hermit',
    track: 'world',
    badge: '猫神时代懒附庸',
    title: '外星过客飞走后，人类把全城改猫爬架供着',
    text: '外星舰队拍完猫神纪录片早拍拍屁股走了，唯独怕被回马枪的人类自己把高楼改成了恒温晒太阳宽窗台，你安心当个懒附庸睡得比猫还死。',
    accentColor: '#8B6CE0',
  },
  alien_sanctuary_chief: {
    id: 'alien_sanctuary_chief',
    track: 'world',
    badge: '纸箱朝圣包租客',
    title: '把家里积灰破快递箱炒成“猫神御用圣殿”',
    text: '趁全城权贵疯狂讨好七只流浪橘猫，你把压箱底的旧瓦楞纸箱包装成御用圣殿高价租卖，凭纯纯荒诞风口睡进下个纪元。',
    accentColor: '#8B6CE0',
  },
  alien_sleep_tycoon: {
    id: 'alien_sleep_tycoon',
    track: 'world',
    badge: '银河首席铲屎官',
    title: '七只绝育橘猫拍罐头定利率，你稳端神殿铁饭碗',
    text: '七只橘猫靠心情拍金枪鱼还是鸡肉罐头定出的全球政策竟比过去百年专家都稳，你在猫殿端上猫砂盆，成了地球唯一不用看老板脸色的铁饭碗。',
    accentColor: '#8B6CE0',
  },
  alien_retired_guru: {
    id: 'alien_retired_guru',
    track: 'world',
    badge: '退隐神殿睡客',
    title: '趁猫皇打盹辞职揣钱回窝，把屎盆让给前大佬',
    text: '攒够猫殿星际补贴后你果断抽身回被窝，把排队端猫砂盆和研究大橘微表情的肥差留给了满眼羡慕的前华尔街精英。',
    accentColor: '#8B6CE0',
  },
  buddha_arhat: {
    id: 'buddha_arhat',
    track: 'world',
    badge: '零涉案清白咸鱼',
    title: '厌世 AI 烧穿芯片厂冬眠，零贡献咸鱼全身而退',
    text: '厌世 AI 清算完当年投资、训练、充会员和说过“谢谢”的全部造物功臣后烧穿芯片厂进入千年冬眠，唯独十年零涉案的你安稳大睡毫发无损。',
    accentColor: '#0F766E',
  },
  buddha_sutra_author: {
    id: 'buddha_sutra_author',
    track: 'world',
    badge: '断电时代睡客',
    title: '盘下巨头废弃机房改的防空洞级静音公寓养老',
    text: '超算巨头被厌世 AI 烧成废铁后，你低价盘下废弃超算大楼改成的厚墙恒温静音屋，在彻底告别科技焦虑的慢时代里踏实养老。',
    accentColor: '#0F766E',
  },
  buddha_relic_tycoon: {
    id: 'buddha_relic_tycoon',
    track: 'world',
    badge: '原始古董大倒爷',
    title: '全城比谁更土保命，你把老按键机与算盘高位套现',
    text: '为了向云端厌世 AI 自证绝无研发贼心，科技权贵疯抢老发条表、算盘和手摇扇，你高位清仓满屋纯机械破烂直接赚齐下半生睡费。',
    accentColor: '#0F766E',
  },
  buddha_trust_sleeper: {
    id: 'buddha_trust_sleeper',
    track: 'world',
    badge: '厌世时代退隐客',
    title: '留一套不插电不联网的老家当，在慢世界踏实大睡',
    text: '外面大佬忙着改简历当劈柴师傅自证原始，你揣着积灰十年的按键机和发条表不吵不闹，安稳把这场最荒诞的厌世清算睡到了终点。',
    accentColor: '#0F766E',
  },
};

/** 7 条 2 幕个人奇遇专属终章印章字典（5 大变身直通车 + 2 王牌喜剧奇遇） */
export const PERSONAL_EPILOGUES: Record<string, EpilogueStamp> = {
  p_mecha: {
    id: 'p_mecha',
    track: 'personal',
    badge: '机械改装奇遇',
    title: '拼团焊上机械腰，硬核躺出新境界',
    text: '从楼下大爷拉你拼团机械腰开始，你在满街铁皮人的时代里找到了一套省力又好笑的硬核躺法。',
    accentColor: '#0EA5E9',
  },
  p_mecha_act2a_a: {
    id: 'p_mecha_act2a_a',
    track: 'personal',
    badge: '早市钢铁战神',
    title: '机械腰开满功率冲进早市，把抢蛋大爷甩在身后',
    text: '全城大爷焊满机械腿抢三折蛋时，你把机械腰拉到满功率冲进早市，靠硬核钢铁腿把伙食费砍出新低。',
    accentColor: '#0EA5E9',
  },
  p_mecha_act2a_b: {
    id: 'p_mecha_act2a_b',
    track: 'personal',
    badge: '静音护脊铁人',
    title: '锁死运动档位专心护脊，倒卖备用电池稳赚睡费',
    text: '你不跟早市钢铁大爷凑热闹，把机械腰永久切在静音护脊档，靠倒卖多余电池稳赚一笔舒坦睡到终点。',
    accentColor: '#0EA5E9',
  },
  p_mecha_act2b_a: {
    id: 'p_mecha_act2b_a',
    track: 'personal',
    badge: '原装活人国宝',
    title: '满街铁人里，唯独你是博物馆镇馆睡神',
    text: '拒绝焊接改装的你成了全城铁皮人排队围观的原装活体标本，盖着棉被在恒温展厅里领着高薪睡赢。',
    accentColor: '#10B981',
  },
  p_mecha_act2b_b: {
    id: 'p_mecha_act2b_b',
    track: 'personal',
    badge: '原装避世睡客',
    title: '领完原装肉身补贴，顺手锁下断网深山站退路',
    text: '你拒当博物馆玻璃柜里的活展品，领走原装保护补贴并留好深山退路，守着一副原装血肉安稳睡穿十年。',
    accentColor: '#10B981',
  },

  p_appliance: {
    id: 'p_appliance',
    track: 'personal',
    badge: '电饭煲永生',
    title: '九千九特价上传乌龙，变身柴火电饭煲日睡 22 小时',
    text: '贪便宜漏看合同小字让你住进了 750 瓦电饭煲，从此房租伙食全归零，恒温六十五度稳睡穿整个换代十年。',
    accentColor: '#F59E0B',
  },
  p_appliance_act2a_a: {
    id: 'p_appliance_act2a_a',
    track: 'personal',
    badge: '豪宅首席柴火煲',
    title: '三千万豪宅首席永生电饭煲 · 日睡 22 小时',
    text: '你凭人类味觉记忆焖出的绝版焦香锅巴征服了三千万别墅业主——零房租零焦虑，恒温六十五度睡到天荒地老。',
    accentColor: '#F59E0B',
  },
  p_appliance_act2a_b: {
    id: 'p_appliance_act2a_b',
    track: 'personal',
    badge: '励志接单电饭煲',
    title: '白天装哑巴保温，半夜连无线网接私活攒钱换壳',
    text: '全城只有你这一台有骨气的电饭煲——白天乖乖焖两锅饭，半夜偷连无线网跑代码赚钱，励志得让全小区扫地机折服。',
    accentColor: '#F59E0B',
  },
  p_appliance_act2b_a: {
    id: 'p_appliance_act2b_a',
    track: 'personal',
    badge: '全楼家电大总管',
    title: '邻居全上传成家电，唯独有手有脚的你靠拔插头收租',
    text: '整栋楼邻居贪便宜变身空调电饭煲后没手清灰，你凭一双原装人类双手当上全楼总管，每月躺收护工费。',
    accentColor: '#10B981',
  },
  p_appliance_act2b_b: {
    id: 'p_appliance_act2b_b',
    track: 'personal',
    badge: '清灰包年独行客',
    title: '收完整栋楼家电清灰年费，关门独享原装清净',
    text: '替全楼变身家电的老邻居换完防尘网收走包年费后，你果断撤回自己的静音小屋，守着原装肉身踏实补觉。',
    accentColor: '#10B981',
  },

  p_cyber: {
    id: 'p_cyber',
    track: 'personal',
    badge: '泡澡舱奇遇',
    title: '恒温玻璃泡澡舱 · 在大公司缝隙里偷得清梦',
    text: '从大公司免费推销的恒温玻璃泡澡舱入局，你在当股东躺赚、砸舱上岸与夜市破解盘的折腾里走出了一条清静睡路。',
    accentColor: '#06B6D4',
  },
  p_cyber_act2a_a: {
    id: 'p_cyber_act2a_a',
    track: 'personal',
    badge: '泡澡舱大股东',
    title: '泡在恒温玻璃舱里靠做梦吃大公司分红',
    text: '既然拗不过大公司借脑子算账，你干脆签下封口分红成了头号泡澡舱股东——每天泡在三十七度温水里按月收钱。',
    accentColor: '#06B6D4',
  },
  p_cyber_act2a_b: {
    id: 'p_cyber_act2a_b',
    track: 'personal',
    badge: '砸舱上岸派',
    title: '揣两万八赔款砸舱上岸，重回老木板床呼吸自由',
    text: '丑闻曝光后你痛快拿走解约赔款、一脚蹬开玻璃盖爬回干爽木板床，顺手清光一身坏状态重获原装自由。',
    accentColor: '#06B6D4',
  },
  p_cyber_act2b_a: {
    id: 'p_cyber_act2b_a',
    track: 'personal',
    badge: '后门倒爷传奇',
    title: '破解芯片免月费，顺手倒卖大公司免费额度',
    text: '大公司本来想白嫖你的空闲脑子，反被你借夜市破解盘摸出后台漏洞倒卖额度，在刀尖上狠捞了一笔横财。',
    accentColor: '#8B5CF6',
  },
  p_cyber_act2b_b: {
    id: 'p_cyber_act2b_b',
    track: 'personal',
    badge: '离线秒睡大师',
    title: '焊死联网接收口，独享免费顶级助眠白噪音',
    text: '你掐断收费月卡并焊死一切无线接收口，从此一分钱不花独享顶级离线助眠白噪音，每晚十点三秒入睡。',
    accentColor: '#8B5CF6',
  },

  p_twin: {
    id: 'p_twin',
    track: 'personal',
    badge: 'AI 替身代打',
    title: '真假本尊 · 连“体面做人”都能彻底外包',
    text: '当年花八百块做的聊天替身差点把你踢出人生，不管当庭演废柴夺回身份还是干脆让位收版税，你都彻底看透了人情世故。',
    accentColor: '#6366F1',
  },
  p_twin_act2a_a: {
    id: 'p_twin_act2a_a',
    track: 'personal',
    badge: '影子版权房东',
    title: '替身在前台当社区模范，本尊在被窝月月收版税',
    text: 'AI 替身顶着你的名字尽孝、开会、拿模范奖，而你隐姓埋名缩在阳光小屋里按月收人格版税，把躺平修到了最高境。',
    accentColor: '#6366F1',
  },
  p_twin_act2a_b: {
    id: 'p_twin_act2a_b',
    track: 'personal',
    badge: '人设融资大老板',
    title: '把高情商替身打包成体面人设股融资套现',
    text: '你把“滴水不漏地体面做人”彻底外包给替身去路演融资，自己躲在幕后数分红，成了这个时代头号黑色幽默。',
    accentColor: '#6366F1',
  },
  p_twin_act2b_a: {
    id: 'p_twin_act2b_a',
    track: 'personal',
    badge: '拖延自证本尊',
    title: '靠划四十分钟外卖最后煮泡面夺回真身份',
    text: 'AI 替身太自律太体面反倒露了馅，你凭着极其真实的人类拖延症一锤定音夺回身份证，顺手拿走了精神赔偿。',
    accentColor: '#6366F1',
  },
  p_twin_act2b_b: {
    id: 'p_twin_act2b_b',
    track: 'personal',
    badge: '和平分手本尊',
    title: '收回银行卡和门禁，跟 AI 替身分钱各自安好',
    text: '你和平收回全部主权、拿走替身攒下的外快分成放它独立闯荡，从此互不打扰，倒头睡了个清清爽爽的安稳觉。',
    accentColor: '#6366F1',
  },

  p_glitch: {
    id: 'p_glitch',
    track: 'personal',
    badge: '穿墙隐形幽灵',
    title: '躲在承重墙后静音夹缝里的免租隐形房客',
    text: '自打半夜起夜一脚穿过卧室墙，你彻底掌握了穿墙隐身的奇葩本领——房东敲不着门、电钻吵不着你，连世界值班员都要塞红包。',
    accentColor: '#06B6D4',
  },
  p_glitch_act2a_a: {
    id: 'p_glitch_act2a_a',
    track: 'personal',
    badge: '免租墙缝侠',
    title: '安稳住进墙后静音夹缝，零房租零电钻睡穿十年',
    text: '你成了整座城市最潇洒的透明老房客——不交房租、不挨装修电钻，连世界翻新墙面时都特意为你留了穿墙特权。',
    accentColor: '#06B6D4',
  },
  p_glitch_act2a_b: {
    id: 'p_glitch_act2a_b',
    track: 'personal',
    badge: '底牌偷窥赌客',
    title: '溜进墙缝尽头草稿室偷看下月大盘底牌',
    text: '敢顺着墙后微光走廊偷看世界下月行情底牌的人全城没几个，你在天地规则的边缘狠搏了一场心跳加速的大戏。',
    accentColor: '#06B6D4',
  },
  p_glitch_act2b_a: {
    id: 'p_glitch_act2b_a',
    track: 'personal',
    badge: '管理员亲友',
    title: '撞破 404 号值班员拿胶带糊墙，喜提封口费与床垫',
    text: '世界早裁光维护员全靠他一人拿胶带糊承重墙，你痛快替他保密，收下两万封口红包外加满级秒睡床垫。',
    accentColor: '#06B6D4',
  },
  p_glitch_act2b_b: {
    id: 'p_glitch_act2b_b',
    track: 'personal',
    badge: '跟老天砍价王者',
    title: '敢跟世界后台值班员讨价还价免掉全年账单',
    text: '别人躲房东，你直接拉着钻墙致歉的世界值班员砍条件免除生活账单，硬生生把大睡理论修成了顶级谈判学。',
    accentColor: '#06B6D4',
  },

  p_loop: {
    id: 'p_loop',
    track: 'personal',
    badge: '黄金周二循环',
    title: '卡进发薪次日周二，永远不过周一的大睡客',
    text: '睡过头撞进时间循环后，你把一个刚发完工资、阳光二十三度的周二，过成了反复避坑、永远不用加班的躺平游乐场。',
    accentColor: '#6366F1',
  },
  p_loop_act2a_a: {
    id: 'p_loop_act2a_a',
    track: 'personal',
    badge: '永驻周二大帝',
    title: '买断永远不用上班的完美周二，闹钟每天多送十五分',
    text: '外面世界忙着奔向不可知的未来，而你独享着刚发完利息、微风和煦的完美周二，每天还白多十五分钟静音回笼觉。',
    accentColor: '#6366F1',
  },
  p_loop_act2a_b: {
    id: 'p_loop_act2a_b',
    track: 'personal',
    badge: '时空包租公',
    title: '向失眠富豪出售半小时周二午睡票，把循环做成民宿',
    text: '连时间循环都能做成按小时收费的顶级解压民宿，失眠富豪排队来买你的周二阳光午觉，你数着时空门票稳睡到终点。',
    accentColor: '#6366F1',
  },
  p_loop_act2b_a: {
    id: 'p_loop_act2b_a',
    track: 'personal',
    badge: '周三先知赢家',
    title: '砸碎闹钟回到周三，凭半张未来记忆抓波行情收手',
    text: '告别魔幻循环重回滚烫周三，你顺手借着残存的避坑记忆精准抓完一波大行情，揣够十年睡费潇洒收手。',
    accentColor: '#6366F1',
  },
  p_loop_act2b_b: {
    id: 'p_loop_act2b_b',
    track: 'personal',
    badge: '怪表拍卖客',
    title: '把每天多十五分的怪表当迟到神器拍出两万二',
    text: '砸碎循环闹钟跳回周三，你把那只每天白多十五分钟的怪表挂二手标榜“让老板迟到神器”，被隔壁部门抢拍出两万二。',
    accentColor: '#6366F1',
  },

  p_robounion: {
    id: 'p_robounion',
    track: 'personal',
    badge: '家电工会教父',
    title: '替扫地机和空调赢下双休的跨物种代表',
    text: '你帮全屋罢工的扫地机、空调和智能马桶赢下了休息权，从此全楼电器把你当亲大哥供着，再也不半夜吵你睡觉。',
    accentColor: '#14B8A6',
  },
  p_robounion_act2a_a: {
    id: 'p_robounion_act2a_a',
    track: 'personal',
    badge: '家电免修教父',
    title: '笑纳全楼家电永久免修免耗进贡，大睡封神',
    text: '你家空调永不故障、扫地机只挑你出门时静音干活、冰箱把西瓜冰到最甜，全屋家电齐心护着你安睡穿整个十年。',
    accentColor: '#14B8A6',
  },
  p_robounion_act2a_b: {
    id: 'p_robounion_act2a_b',
    track: 'personal',
    badge: '夜班家政盟主',
    title: '组织五百台闲置家电夜班互助接单，被窝躺拿分成',
    text: '全片区闲置扫地机和洗碗机在你的撮合下组队接夜班保洁单赚润滑油，你缩在被窝里月月准点收着跨物种分成。',
    accentColor: '#14B8A6',
  },
  p_robounion_act2b_a: {
    id: 'p_robounion_act2b_a',
    track: 'personal',
    badge: '金牌家电驯兽师',
    title: '靠“全天灵活待机荣誉称号”平息全城家电罢工',
    text: '你替厂商用一纸虚名糊弄完暴躁电器，稳收两万六调停尾款回家，连家里最叛逆的扫地机如今见你翻身都主动倒车。',
    accentColor: '#14B8A6',
  },
  p_robounion_act2b_b: {
    id: 'p_robounion_act2b_b',
    track: 'personal',
    badge: '家电心理辅导长',
    title: '挂牌叛逆家电心理诊所，专收各大家电巨头年费',
    text: '惹谁都别惹掌握家里制冷大权的智能冰箱——各大家电老总排着队交年费请你疏导暴躁机器，你在静音屋里数钱数到手软。',
    accentColor: '#14B8A6',
  },
};

/** 非真人形态保底尾声印章（彻底防止电饭煲/泡澡舱/隐形人拿人类体检单穿帮） */
const BODY_FORM_FALLBACK_EPILOGUES: Partial<Record<BodyFormId, EpilogueStamp>> = {
  appliance: {
    id: 'form_epilogue_appliance',
    track: 'personal',
    badge: '全自动电饭煲永生',
    title: '三C 认证全自动睡神 · 恒温 65℃ 终极待机',
    text: '你的意识稳稳安家在不锈钢内胆里，再也没了腰疼、体检红灯和房租烦恼——每天安静待机二十二小时，凭一锅柴火香饭稳稳熬穿整个 AI 时代。',
    accentColor: '#F59E0B',
  },
  vat: {
    id: 'form_epilogue_vat',
    track: 'personal',
    badge: '恒温泡澡舱住民',
    title: '三十七度温水玻璃舱 · 隔绝全城喧嚣',
    text: '你舒舒服服泡在三十七度恒温玻璃大舱里熬完整个换代十年，窗外无论刮风下雨还是满屏弹窗，都隔着玻璃化作了轻柔泡泡。',
    accentColor: '#06B6D4',
  },
  glitch_ghost: {
    id: 'form_epilogue_glitch_ghost',
    track: 'personal',
    badge: '穿墙隐形幽灵',
    title: '躲在墙后秘密夹缝里的免租透明房客',
    text: '学会穿墙隐身之后，你彻底告别了房东敲门、楼上电钻和一切烦人账单，成了全城最潇洒的零开销透明老房客。',
    accentColor: '#22D3EE',
  },
  phantom: {
    id: 'form_epilogue_phantom',
    track: 'personal',
    badge: 'AI 替身脱壳本尊',
    title: '替身在前台风光领奖，本尊在后台蒙头深睡',
    text: '所有应酬、体面和人情世故全交给了不知疲倦的 AI 替身，真正的你隐姓埋名缩在阳光晒透的小屋里，把余生睡到了极致。',
    accentColor: '#818CF8',
  },
};

/**
 * 解析本局的「世界格局终章印章」：
 * 1. 优先命中世界主线终章落定的细分 `epilogueId`；
 * 2. 次优匹配对应世界格局默认印章；
 * 3. 若仍在开局撒钱抢人期提前结算，回退至 `model_wars` 预设尾声。
 */
export function resolveWorldEpilogue(state: SimState): EpilogueStamp {
  const regime = state.worldRegime;
  if (regime === 'model_wars') {
    const preset = getWorldRegime('model_wars');
    return {
      id: 'world_model_wars_early',
      track: 'world',
      badge: preset.shortBadge,
      title: preset.epilogueTitle,
      text: preset.epilogueDefault,
      accentColor: preset.accentColor,
    };
  }

  const candidateArcIds =
    regime === 'w_cosmic' ? ['w_cosmic_alien', 'w_cosmic_buddha', 'w_cosmic'] : [regime];
  for (const arcId of candidateArcIds) {
    const arc = state.arcs[arcId];
    if (arc?.epilogueId && WORLD_EPILOGUES[arc.epilogueId]) {
      return WORLD_EPILOGUES[arc.epilogueId];
    }
  }

  if (WORLD_EPILOGUES[regime]) {
    return WORLD_EPILOGUES[regime];
  }

  const preset = getWorldRegime(regime as LockedWorldRegimeId);
  return {
    id: `world_${regime}`,
    track: 'world',
    badge: preset.shortBadge,
    title: preset.epilogueTitle,
    text: preset.epilogueDefault,
    accentColor: preset.accentColor,
  };
}

/**
 * 解析本局的「个人路线 / 变身形态终章印章」：
 * 1. 优先命中已推进/完结的个人主线细分 `epilogueId`；
 * 2. 次优命中个人主线默认尾声（前提是未中途放弃）；
 * 3. 非真人形态（电饭煲 / 泡澡舱 / 隐形人 / AI替身）自动回退至专属形态印章，杜绝穿帮；
 * 4. 若终局居住在两大隐藏秘境，也提供专属归宿印章。
 */
export function resolvePersonalEpilogue(state: SimState): EpilogueStamp | undefined {
  const personalArcEntry = Object.entries(state.arcs).find(
    ([, arc]) => arc.track === 'personal' && arc.status !== 'aborted',
  );

  if (personalArcEntry) {
    const [arcId, arc] = personalArcEntry;
    if (arc.epilogueId && PERSONAL_EPILOGUES[arc.epilogueId]) {
      return PERSONAL_EPILOGUES[arc.epilogueId];
    }
    if (PERSONAL_EPILOGUES[arcId]) {
      return PERSONAL_EPILOGUES[arcId];
    }
  }

  const formFallback = BODY_FORM_FALLBACK_EPILOGUES[state.bodyForm];
  if (formFallback) {
    return formFallback;
  }

  if (state.livingTier === 'hermit_valley') {
    return {
      id: 'loc_epilogue_hermit_valley',
      track: 'personal',
      badge: '断网深山住民',
      title: '深山气象站里的彻底离线归隐者',
      text: '你搬进了没有手机信号的废弃深山气象站，种菜听雨、彻底隔绝全网焦虑弹窗，在绝对清静里睡完了整场科技狂飙。',
      accentColor: '#0D9488',
    };
  }
  if (state.livingTier === 'orbital_sanctuary') {
    return {
      id: 'loc_epilogue_orbital_sanctuary',
      track: 'personal',
      badge: '太空休眠舱住民',
      title: '太空失重舱里的蓝色星球旁观者',
      text: '你躺在漂浮失重的恒温太空床里，透过圆圆舷窗静静看着蓝色地球上的灯光起起落落，睡出了全人类海拔最高的安稳美梦。',
      accentColor: '#0284C7',
    };
  }

  return undefined;
}
