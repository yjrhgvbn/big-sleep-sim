/**
 * 《大睡理论模拟器》V2.2 · 6 大变身形态大白话规则字典
 *
 * 设计要点：
 * - 互斥单选形态统一托管固有保养费（`upkeepFlat`），切换形态自动清零，根治永久月耗泄漏；
 * - 非真人形态（`appliance` / `vat` / `glitch_ghost`）自动屏蔽 `requiresCarbon` 肉身事件，杜绝穿帮；
 * - 全部命名与被动说明全面采用普通打工人一眼秒懂的大白话，零晦涩科幻或金融黑话。
 */

import type { BodyFormId, BodyFormPreset } from '../types/game';

export const BODY_FORMS: BodyFormPreset[] = [
  {
    id: 'carbon',
    name: '原装真人',
    shortName: '真人',
    icon: '🧑',
    tagline: '吃喝拉撒睡样样齐全的普通活人，偶尔也会腰酸背痛',
    passiveDesc: '普通人基准状态：花销正常、不用交额外保养费，各种生活日常都能遇到',
    expenseMult: 1.0,
    upkeepFlat: 0,
    sleepPerQuarter: 0,
    positiveCashMult: 1.0,
    investSleepPenaltyMult: 1.0,
    fomoSleepMult: 1.0,
    visibilityGainMult: 1.0,
    isCarbonCompatible: true,
    relocationCostMult: 1.0,
  },
  {
    id: 'cyborg',
    name: '机械改装人',
    shortName: '机械人',
    icon: '🦾',
    tagline: '腰腿换上了省力机械件，去巷口五金店打点润滑油就能体检',
    passiveDesc: '过劳抗性拉满、高强度折腾不易透支；每月需交 ¥350 零件保养费',
    expenseMult: 1.0,
    upkeepFlat: 350,
    sleepPerQuarter: 0.5,
    positiveCashMult: 1.05,
    investSleepPenaltyMult: 0.7,
    fomoSleepMult: 0.9,
    visibilityGainMult: 1.1,
    isCarbonCompatible: true,
    relocationCostMult: 1.15,
  },
  {
    id: 'appliance',
    name: '全自动电饭煲',
    shortName: '电饭煲',
    icon: '🍚',
    tagline: '贪便宜上传意识后变身柴火电饭煲，每天恒温 65℃ 睡足 22 小时',
    passiveDesc: '日常花销近乎腰斩、免疫肉身过劳与生病；接零工赚外快少三成半',
    expenseMult: 0.55,
    upkeepFlat: 0,
    sleepPerQuarter: 2.5,
    positiveCashMult: 0.65,
    investSleepPenaltyMult: 0.5,
    fomoSleepMult: 0.45,
    visibilityGainMult: 0.85,
    isCarbonCompatible: false,
    relocationCostMult: 1.5,
  },
  {
    id: 'vat',
    name: '恒温泡澡舱',
    shortName: '泡澡舱',
    icon: '🧪',
    tagline: '常年泡在三十七度恒温玻璃大舱里，隔绝门外一切烦心琐事',
    passiveDesc: '月耗略降、免疫日常琐事与过劳压力；每月需交 ¥600 换水保养费',
    expenseMult: 0.88,
    upkeepFlat: 600,
    sleepPerQuarter: 3.0,
    positiveCashMult: 0.9,
    investSleepPenaltyMult: 0.6,
    fomoSleepMult: 0.5,
    visibilityGainMult: 0.75,
    isCarbonCompatible: false,
    relocationCostMult: 1.5,
  },
  {
    id: 'phantom',
    name: 'AI 替身代打',
    shortName: 'AI替身',
    icon: '👻',
    tagline: '把上班、回消息、应付亲戚全甩给 AI 替身，本人安心在背后收钱',
    passiveDesc: '理财和副业赚得更勤快、省下出门开销；代价是替身太爱出风头，容易全网出名',
    expenseMult: 0.94,
    upkeepFlat: 150,
    sleepPerQuarter: 1.0,
    positiveCashMult: 1.15,
    investSleepPenaltyMult: 0.85,
    fomoSleepMult: 0.85,
    visibilityGainMult: 1.5,
    isCarbonCompatible: true,
    relocationCostMult: 0.8,
  },
  {
    id: 'glitch_ghost',
    name: '穿墙隐形幽灵',
    shortName: '隐形人',
    icon: '🌀',
    tagline: '莫名其妙学会了穿墙隐身，房东敲不着门、楼上电钻吵不着你',
    passiveDesc: '花销大降近三成、无视噪音账单与过劳风险；太高调会惹来神秘排查',
    expenseMult: 0.72,
    upkeepFlat: 0,
    sleepPerQuarter: 2.0,
    positiveCashMult: 1.0,
    investSleepPenaltyMult: 0.7,
    fomoSleepMult: 0.5,
    visibilityGainMult: 0.7,
    isCarbonCompatible: false,
    relocationCostMult: 0.6,
  },
];

export const BODY_FORM_MAP: Record<BodyFormId, BodyFormPreset> = Object.fromEntries(
  BODY_FORMS.map((f) => [f.id, f]),
) as Record<BodyFormId, BodyFormPreset>;

export function getBodyForm(id: BodyFormId): BodyFormPreset {
  return BODY_FORM_MAP[id] ?? BODY_FORM_MAP.carbon;
}
