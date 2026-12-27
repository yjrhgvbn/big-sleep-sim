import type { InvestStyleId, LivingTierId, SimConfig } from '../types/game';

/**
 * 5 套高辨识度「魔性涂鸦」荒诞角色人设 ID（全部支持 deep / anxious / choice 三态动态表情）
 */
export type DoodleCharacterId =
  | 'dropout'
  | 'auntie_rich'
  | 'emperor_cyber'
  | 'hermit_sage'
  | 'gambler_leek';

export interface DoodleCharacterMeta {
  id: DoodleCharacterId;
  label: string;
  tagline: string;
}

export const DOODLE_CHARACTERS: DoodleCharacterMeta[] = [
  { id: 'dropout', label: '炸毛程序员', tagline: '鸡窝头 + 黑眼圈 + 贴「躺」符' },
  { id: 'auntie_rich', label: '卷发筒富婆', tagline: '满头卷发筒 + 敷黄瓜片睡大觉' },
  { id: 'emperor_cyber', label: '赛博雍正', tagline: 'VR算力目镜 + 瓜皮帽批奏折' },
  { id: 'hermit_sage', label: '龟息蚕蛹', tagline: '毛线冷帽 + 裹成低功耗蚕蛹' },
  { id: 'gambler_leek', label: '绿呆毛韭菜', tagline: '「涨」字头带 + 顶着一撮韭菜毛' },
];

/**
 * 根据玩家昵称、居住栖息地、理财流派与初始存款自动推导最贴合的荒诞人物外观
 */
export function resolveDoodleCharacter(params: {
  nickname?: string;
  tier: LivingTierId;
  investStyle: InvestStyleId;
  cash: number;
}): DoodleCharacterId {
  const nick = params.nickname ?? '';
  if (nick.includes('富婆') || (params.tier === 'county' && params.cash >= 1_200_000)) {
    return 'auntie_rich';
  }
  if (nick.includes('韭菜') || params.investStyle === 'yolo_a') {
    return 'gambler_leek';
  }
  if (
    nick.includes('雍正') ||
    nick.includes('算力') ||
    params.tier === 'cyber_hub' ||
    params.tier === 'orbital_sanctuary'
  ) {
    return 'emperor_cyber';
  }
  if (
    nick.includes('硕士') ||
    nick.includes('省钱') ||
    params.tier === 'hometown' ||
    params.tier === 'hermit_valley'
  ) {
    return 'hermit_sage';
  }
  return 'dropout';
}

export function resolveCharacterFromConfig(config: SimConfig): DoodleCharacterId {
  return resolveDoodleCharacter({
    nickname: config.nickname,
    tier: config.livingTier,
    investStyle: config.investStyle,
    cash: config.initialCash,
  });
}
