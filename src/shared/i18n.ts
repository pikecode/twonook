import type { AvatarId, Lang, MoodId, NudgeId, ReactionId, RelationshipVibe, SoundTrackId } from './protocol';

export const AVATARS: { id: AvatarId; zh: string; en: string }[] = [
  { id: 'cat', zh: '小猫', en: 'Cat' },
  { id: 'rabbit', zh: '小兔', en: 'Rabbit' },
  { id: 'bear', zh: '小熊', en: 'Bear' },
  { id: 'cloud', zh: '云朵', en: 'Cloud' },
  { id: 'star', zh: '星星', en: 'Star' },
  { id: 'teacup', zh: '茶杯', en: 'Teacup' },
];

export const VIBES: { id: RelationshipVibe; zh: string; en: string; descZh: string; descEn: string }[] = [
  { id: 'justus', zh: '自由角落', en: 'Just Us', descZh: '不设标签，纯粹待一会儿', descEn: 'No labels, just easy company' },
  { id: 'couple', zh: '情侣日常', en: 'Couple', descZh: '温柔日常与心动默契', descEn: 'Warm rituals & quiet fondness' },
  { id: 'besties', zh: '闺蜜死党', en: 'Besties', descZh: '隔空摸鱼与爆笑翻牌', descEn: 'Cozy chaos & inside jokes' },
  { id: 'study', zh: '陪伴搭子', en: 'Study Buddies', descZh: '同听细雨、一起安静专注', descEn: 'Rain sounds & calm co-focus' },
];

export const MOODS: { id: MoodId; emoji: string; zh: string; en: string }[] = [
  { id: 'rain', emoji: '🌧️', zh: '听雨中', en: 'Rainy' },
  { id: 'slacking', emoji: '☁️', zh: '发呆中', en: 'Chill' },
  { id: 'busy', emoji: '🌿', zh: '正在忙', en: 'Busy' },
  { id: 'sleepy', emoji: '🌙', zh: '有点困', en: 'Sleepy' },
];

export const NUDGES: {
  id: NudgeId;
  zh: string;
  en: string;
  toastZh: (name: string) => string;
  toastEn: (name: string) => string;
  color: string;
}[] = [
  {
    id: 'missing',
    zh: '想你了',
    en: 'Thinking of you',
    toastZh: (n) => `${n} 轻轻碰了碰你的指尖：想你了`,
    toastEn: (n) => `${n} sent a soft ripple: thinking of you`,
    color: '#C07A58',
  },
  {
    id: 'hug',
    zh: '抱抱',
    en: 'Warm hug',
    toastZh: (n) => `${n} 隔着屏幕递来一个安静的抱抱`,
    toastEn: (n) => `${n} sent a quiet, warm hug`,
    color: '#B5895A',
  },
  {
    id: 'water',
    zh: '喝口水',
    en: 'Sip water',
    toastZh: (n) => `${n} 提醒你顺手喝一口温水`,
    toastEn: (n) => `${n} reminds you to take a sip of water`,
    color: '#4D6D5E',
  },
  {
    id: 'breath',
    zh: '辛苦啦',
    en: 'Take a breath',
    toastZh: (n) => `${n} 拍拍你肩膀：辛苦啦，歇一分钟吧`,
    toastEn: (n) => `${n} says: you did well — take a slow breath`,
    color: '#6C7D8C',
  },
];

export const SOUND_TRACKS: {
  id: SoundTrackId;
  zh: string;
  en: string;
  descZh: string;
  descEn: string;
}[] = [
  { id: 'rain', zh: '窗外细雨', en: 'Window Rain', descZh: '轻柔雨丝敲打窗檐', descEn: 'Soft rain tapping the glass' },
  { id: 'fireplace', zh: '暖炉柴火', en: 'Hearth Fire', descZh: '微弱木柴噼啪暖意', descEn: 'Gentle embers & warm crackle' },
  { id: 'wind', zh: '夜晚林风', en: 'Night Breeze', descZh: '穿过树叶的柔和晚风', descEn: 'Slow wind through night pines' },
  { id: 'pink', zh: '柔和粉噪', en: 'Warm Pink Noise', descZh: '包裹感白噪音，助眠专注', descEn: 'Velvety pink noise for calm focus' },
];

export const REACTIONS: { id: ReactionId; emoji: string; zh: string; en: string }[] = [
  { id: 'heart', emoji: '🤎', zh: '心动', en: 'Warm' },
  { id: 'leaf', emoji: '🌿', zh: '治愈', en: 'Cozy' },
  { id: 'sparkle', emoji: '✨', zh: '默契', en: 'In sync' },
  { id: 'laugh', emoji: '🤭', zh: '偷笑', en: 'Giggle' },
];

export const DOODLE_COLORS = [
  { hex: '#2D2F2D', zh: '柔炭黑', en: 'Charcoal' },
  { hex: '#C07A58', zh: '暖陶土', en: 'Terracotta' },
  { hex: '#4D6D5E', zh: '鼠尾草', en: 'Sage' },
  { hex: '#D49B54', zh: '琥珀黄', en: 'Amber' },
  { hex: '#6E7F91', zh: '雾霾蓝', en: 'Slate' },
];

export function t(lang: Lang, zh: string, en: string): string {
  return lang === 'zh' ? zh : en;
}

export function buildInviteMessage(lang: Lang, nickname: string, url: string, hasPasscode: boolean): string {
  if (lang === 'zh') {
    return `我在 TwoNook 留了一个安静角落，不用下载，点进来一起听会儿雨、翻两张默契卡吧 → ${url}${hasPasscode ? '（已设4位角落口令，记得问我要哦）' : ''}`;
  }
  return `${nickname} opened a quiet nook for two on TwoNook — no download needed. Come listen to rain or flip a blind prompt together → ${url}${hasPasscode ? ' (4-digit passcode protected)' : ''}`;
}
