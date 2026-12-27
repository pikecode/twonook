import type { FestiveThemeId } from './protocol';
import { seasonFor } from './season';

export interface PictionaryWord {
  id: string;
  zh: string;
  en: string;
  categoryZh: string;
  categoryEn: string;
  season?: FestiveThemeId;
  /** Acceptable loose aliases when guessing */
  aliases?: string[];
}

export const PICTIONARY_WORDS: PictionaryWord[] = [
  { id: 'ny01', zh: '烟花', en: 'Fireworks', season: 'newyear', categoryZh: '迎新年', categoryEn: 'New Year', aliases: ['焰火', 'firework'] },
  { id: 'ny02', zh: '日历', en: 'Calendar', season: 'newyear', categoryZh: '迎新年', categoryEn: 'New Year', aliases: ['台历', '挂历'] },
  { id: 'ny03', zh: '倒计时', en: 'Countdown', season: 'newyear', categoryZh: '迎新年', categoryEn: 'New Year', aliases: ['倒数'] },
  { id: 'ny04', zh: '日出', en: 'Sunrise', season: 'newyear', categoryZh: '迎新年', categoryEn: 'New Year', aliases: ['朝阳'] },
  // Holiday / Cozy Winter
  { id: 'w01', zh: '圣诞树', en: 'Christmas tree', season: 'christmas', categoryZh: '圣诞限定', categoryEn: 'Holiday', aliases: ['christmas', 'tree'] },
  { id: 'w02', zh: '雪人', en: 'Snowman', categoryZh: '冬日', categoryEn: 'Winter', aliases: ['堆雪人'] },
  { id: 'w03', zh: '圣诞袜', en: 'Stocking', season: 'christmas', categoryZh: '圣诞限定', categoryEn: 'Holiday', aliases: ['袜子'] },
  { id: 'w04', zh: '姜饼人', en: 'Gingerbread', season: 'christmas', categoryZh: '圣诞限定', categoryEn: 'Holiday', aliases: ['姜饼'] },
  { id: 'w05', zh: '麋鹿', en: 'Reindeer', season: 'christmas', categoryZh: '圣诞限定', categoryEn: 'Holiday', aliases: ['驯鹿', '小鹿'] },
  { id: 'w06', zh: '圣诞老人', en: 'Santa Claus', season: 'christmas', categoryZh: '圣诞限定', categoryEn: 'Holiday', aliases: ['santa', '圣诞爷爷'] },
  { id: 'w07', zh: '热可可', en: 'Hot cocoa', categoryZh: '冬日热饮', categoryEn: 'Drink', aliases: ['热巧克力', 'cocoa'] },
  { id: 'w08', zh: '围巾', en: 'Scarf', categoryZh: '冬日穿搭', categoryEn: 'Winter' },

  // Food & Drinks (super fun to draw!)
  { id: 'w09', zh: '珍珠奶茶', en: 'Bubble tea', categoryZh: '快乐饮品', categoryEn: 'Drink', aliases: ['奶茶', 'boba'] },
  { id: 'w10', zh: '火锅', en: 'Hotpot', categoryZh: '深夜美食', categoryEn: 'Food', aliases: ['麻辣火锅'] },
  { id: 'w11', zh: '泡面', en: 'Instant noodles', categoryZh: '深夜美食', categoryEn: 'Food', aliases: ['方便面', '拉面', 'ramen'] },
  { id: 'w12', zh: '荷包蛋', en: 'Fried egg', categoryZh: '早餐', categoryEn: 'Food', aliases: ['煎蛋', '太阳蛋', 'egg'] },
  { id: 'w13', zh: '草莓蛋糕', en: 'Strawberry cake', categoryZh: '甜品', categoryEn: 'Dessert', aliases: ['蛋糕', 'cake'] },
  { id: 'w14', zh: '西瓜', en: 'Watermelon', categoryZh: '水果', categoryEn: 'Fruit' },
  { id: 'w15', zh: '冰激凌', en: 'Ice cream', categoryZh: '甜品', categoryEn: 'Dessert', aliases: ['冰淇淋', '雪糕'] },
  { id: 'w16', zh: '烤串', en: 'BBQ skewer', categoryZh: '宵夜', categoryEn: 'Food', aliases: ['烧烤', '羊肉串', 'bbq'] },
  { id: 'w17', zh: '寿司', en: 'Sushi', categoryZh: '美食', categoryEn: 'Food' },
  { id: 'w18', zh: '汉堡', en: 'Burger', categoryZh: '美食', categoryEn: 'Food', aliases: ['汉堡包'] },

  // Cute Animals
  { id: 'w19', zh: '打盹小猫', en: 'Napping cat', categoryZh: '小动物', categoryEn: 'Animal', aliases: ['小猫', '猫咪', 'cat'] },
  { id: 'w20', zh: '柴犬', en: 'Shiba Inu', categoryZh: '小动物', categoryEn: 'Animal', aliases: ['小狗', '修勾', 'dog'] },
  { id: 'w21', zh: '企鹅', en: 'Penguin', categoryZh: '小动物', categoryEn: 'Animal' },
  { id: 'w22', zh: '大熊猫', en: 'Panda', categoryZh: '小动物', categoryEn: 'Animal', aliases: ['熊猫'] },
  { id: 'w23', zh: '水豚', en: 'Capybara', categoryZh: '小动物', categoryEn: 'Animal', aliases: ['卡皮巴拉'] },
  { id: 'w24', zh: '小兔子', en: 'Bunny', categoryZh: '小动物', categoryEn: 'Animal', aliases: ['兔子', 'rabbit'] },
  { id: 'w25', zh: '长颈鹿', en: 'Giraffe', categoryZh: '小动物', categoryEn: 'Animal' },
  { id: 'w26', zh: '章鱼', en: 'Octopus', categoryZh: '海洋生物', categoryEn: 'Sea', aliases: ['八爪鱼'] },

  // Daily Objects & Cozy Vibes
  { id: 'w27', zh: '雨伞', en: 'Umbrella', categoryZh: '日常小物', categoryEn: 'Object', aliases: ['打伞', '伞'] },
  { id: 'w28', zh: '拍立得', en: 'Polaroid', categoryZh: '日常小物', categoryEn: 'Object', aliases: ['相机', '照相机', 'camera'] },
  { id: 'w29', zh: '台灯', en: 'Lamp', categoryZh: '居家小物', categoryEn: 'Cozy' },
  { id: 'w30', zh: '耳机', en: 'Headphones', categoryZh: '日常小物', categoryEn: 'Object' },
  { id: 'w31', zh: '热气球', en: 'Hot air balloon', categoryZh: '浪漫风景', categoryEn: 'Scene', aliases: ['气球'] },
  { id: 'w32', zh: '摩天轮', en: 'Ferris wheel', categoryZh: '约会地标', categoryEn: 'Scene' },
  { id: 'w33', zh: '彩虹', en: 'Rainbow', categoryZh: '自然天气', categoryEn: 'Nature' },
  { id: 'w34', zh: '流星', en: 'Shooting star', categoryZh: '夜空', categoryEn: 'Nature', aliases: ['星星'] },
  { id: 'w35', zh: '露营帐篷', en: 'Camping tent', categoryZh: '户外', categoryEn: 'Outdoor', aliases: ['帐篷', '露营', 'tent'] },
  { id: 'w36', zh: '黑胶唱片', en: 'Vinyl record', categoryZh: '音乐', categoryEn: 'Music', aliases: ['唱片', '黑胶', 'vinyl'] },

  // Funny Moods & Actions
  { id: 'w37', zh: '上班摸鱼', en: 'Slacking off', categoryZh: '生活日常', categoryEn: 'Mood', aliases: ['摸鱼'] },
  { id: 'w38', zh: '熬夜看手机', en: 'Late phone scroll', categoryZh: '生活日常', categoryEn: 'Mood', aliases: ['熬夜', '玩手机'] },
  { id: 'w39', zh: '抱抱', en: 'Big hug', categoryZh: '温柔动作', categoryEn: 'Action', aliases: ['拥抱', 'hug'] },
  { id: 'w40', zh: '仙人掌', en: 'Cactus', categoryZh: '窗台植物', categoryEn: 'Plant' },
  { id: 'w41', zh: '向日葵', en: 'Sunflower', categoryZh: '花朵', categoryEn: 'Plant' },
  { id: 'w42', zh: '纸飞机', en: 'Paper plane', categoryZh: '童年记忆', categoryEn: 'Object', aliases: ['飞机'] },
  { id: 'w43', zh: '火山爆发', en: 'Volcano', categoryZh: '自然奇观', categoryEn: 'Nature', aliases: ['火山'] },
  { id: 'w44', zh: '宇航员', en: 'Astronaut', categoryZh: '宇宙', categoryEn: 'Space', aliases: ['太空人'] },
];

export function availableWords(season: FestiveThemeId) {
  return PICTIONARY_WORDS.filter((w) => !w.season || w.season === season);
}

export function pickRandomPictionaryWord(excludeId?: string, season = seasonFor().season): PictionaryWord {
  const pool = availableWords(season).filter((w) => w.id !== excludeId);
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx]!;
}

export function getPictionaryWordById(id: string): PictionaryWord | undefined {
  return PICTIONARY_WORDS.find((w) => w.id === id);
}

export function normalizeGuessText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

export function isGuessCorrect(guess: string, word: PictionaryWord): boolean {
  const g = normalizeGuessText(guess);
  if (!g) return false;
  const targets = [word.zh, word.en, ...(word.aliases ?? [])].map(normalizeGuessText);
  return targets.some((t) => t && (g === t || (t.length >= 2 && g.includes(t))));
}
