import type { AvatarId, FestiveThemeId, Lang, MoodId, NudgeId, ReactionId, RelationshipVibe, SoundTrackId } from './protocol';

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
  { id: 'family', zh: '亲子角落', en: 'Parent & Kid', descZh: '每天 15 分钟碎片陪伴，画画下棋说说心里话', descEn: '15-min cozy check-ins, games & heart-to-heart talks' },
  { id: 'icebreaker', zh: '初见破冰', en: 'Icebreaker', descZh: '刚认识不尬聊，30 秒轻松破冰', descEn: 'Zero-awkward 30s icebreakers' },
];

export const MOODS: { id: MoodId; emoji: string; zh: string; en: string }[] = [
  { id: 'rain', emoji: '🌧️', zh: '听雨中', en: 'Rainy' },
  { id: 'slacking', emoji: '☁️', zh: '发呆中', en: 'Chill' },
  { id: 'busy', emoji: '🌿', zh: '正在忙', en: 'Busy' },
  { id: 'sleepy', emoji: '😪', zh: '有点困', en: 'Sleepy' },
  { id: 'home', emoji: '🏠', zh: '刚到家', en: 'Got home' },
  { id: 'commuting', emoji: '🚇', zh: '在路上', en: 'On the way' },
  { id: 'low_battery', emoji: '🪫', zh: '快没电了', en: 'Low battery' },
  { id: 'resting', emoji: '🌙', zh: '准备睡了', en: 'Turning in' },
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
  {
    id: 'kiss',
    zh: '亲一下',
    en: 'Little kiss',
    toastZh: (n) => `${n} 偷偷凑过来，轻轻亲了你一下`,
    toastEn: (n) => `${n} leaned in for a soft little kiss`,
    color: '#C96D5B',
  },
  {
    id: 'massage',
    zh: '揉揉肩',
    en: 'Shoulder rub',
    toastZh: (n) => `${n} 绕到你身后，轻轻帮你揉了揉酸痛的肩膀`,
    toastEn: (n) => `${n} gave your tired shoulders a gentle rub`,
    color: '#B8895A',
  },
  {
    id: 'pat',
    zh: '摸摸头',
    en: 'Head pat',
    toastZh: (n) => `${n} 伸手轻轻揉了揉你的头发：乖啦`,
    toastEn: (n) => `${n} softly patted your head`,
    color: '#C79B66',
  },
  {
    id: 'milktea',
    zh: '递杯奶茶',
    en: 'Boba treat',
    toastZh: (n) => `${n} 隔空投喂了一杯七分糖热奶茶，请你喝！`,
    toastEn: (n) => `${n} slid a warm bubble tea across the sill for you`,
    color: '#B57B52',
  },
  {
    id: 'gossip',
    zh: '有瓜速来',
    en: 'Spill the tea',
    toastZh: (n) => `${n} 疯狂戳你：快来！有好玩的新鲜事要聊`,
    toastEn: (n) => `${n} poked you: urgent tea to spill!`,
    color: '#4F7A65',
  },
  {
    id: 'highfive',
    zh: '击个掌',
    en: 'High five',
    toastZh: (n) => `${n} 伸出手和你响亮地击了个掌：默契满分！`,
    toastEn: (n) => `${n} gave you an energetic high five!`,
    color: '#C78A4A',
  },
  {
    id: 'coffee',
    zh: '递杯咖啡',
    en: 'Warm coffee',
    toastZh: (n) => `${n} 悄悄在你手边放了一杯香浓热咖啡，续点能量`,
    toastEn: (n) => `${n} left a fresh cup of warm coffee by your desk`,
    color: '#8C6244',
  },
  {
    id: 'cheer',
    zh: '加油打气',
    en: 'Cheer you on',
    toastZh: (n) => `${n} 隔空给你比了个大大的赞：稳住，你可以的！`,
    toastEn: (n) => `${n} cheered you on: you’ve got this!`,
    color: '#4D735F',
  },
  {
    id: 'wave',
    zh: '打个招呼',
    en: 'Say hi',
    toastZh: (n) => `${n} 微笑着向你挥了挥手：很高兴认识你 👋`,
    toastEn: (n) => `${n} waved hello: really nice to meet you 👋`,
    color: '#5B7B6B',
  },
  {
    id: 'apple',
    zh: '送个苹果',
    en: 'Peace apple',
    toastZh: (n) => `${n} 隔空送来一颗红彤彤的平安果：圣诞快乐，平平安安 🍎`,
    toastEn: (n) => `${n} sent you a cozy Christmas apple — wishing you peace and joy 🍎`,
    color: '#B85645',
  },
];

const VIBE_NUDGE_ORDER: Record<RelationshipVibe, NudgeId[]> = {
  couple: ['kiss', 'hug', 'massage', 'missing', 'pat', 'water'],
  besties: ['milktea', 'gossip', 'massage', 'hug', 'highfive', 'breath'],
  study: ['coffee', 'massage', 'water', 'cheer', 'highfive', 'breath'],
  justus: ['missing', 'hug', 'massage', 'milktea', 'pat', 'breath'],
  family: ['hug', 'pat', 'cheer', 'water', 'breath', 'missing'],
  icebreaker: ['wave', 'coffee', 'milktea', 'highfive', 'cheer', 'breath'],
};

export function getNudgesForVibe(vibe: RelationshipVibe, festiveTheme?: FestiveThemeId) {
  const baseIds = VIBE_NUDGE_ORDER[vibe] ?? VIBE_NUDGE_ORDER.justus;
  const ids: NudgeId[] =
    festiveTheme === 'christmas' ? ['apple', ...baseIds.slice(0, 5)] : baseIds;
  return ids
    .map((id) => NUDGES.find((n) => n.id === id))
    .filter((item): item is (typeof NUDGES)[number] => Boolean(item));
}

export const SOUND_TRACKS: {
  id: SoundTrackId;
  zh: string;
  en: string;
  descZh: string;
  descEn: string;
}[] = [
  { id: 'rain', zh: '窗外细雨', en: 'Window Rain', descZh: '绵密雨丝轻敲窗檐', descEn: 'Soft rain tapping the glass' },
  { id: 'ocean', zh: '海浪拍岸', en: 'Ocean Waves', descZh: '轻柔潮汐涨落与白沫退潮', descEn: 'Gentle rolling surf & receding foam' },
  { id: 'fireplace', zh: '暖炉柴火', en: 'Hearth Fire', descZh: '干脆木柴噼啪爆裂', descEn: 'Dry wood pops & warm hearth' },
  { id: 'christmas', zh: '铃儿响叮当', en: 'Jingle Bells', descZh: '温暖八音盒圣诞旋律', descEn: 'Cozy music-box Jingle Bells' },
  { id: 'stream', zh: '泉水叮咚', en: 'Spring Brook', descZh: '清澈山泉冒泡叮咚', descEn: 'Clear bubbling mountain stream' },
  { id: 'bowl', zh: '治愈颂钵', en: 'Singing Bowl', descZh: '空灵泛音与长尾共振', descEn: 'Resonant Tibetan bowl overtones' },
  { id: 'wind', zh: '夜晚林风', en: 'Night Breeze', descZh: '起伏松林呼啸晚风', descEn: 'Sweeping gusts through night pines' },
  { id: 'pink', zh: '柔和粉噪', en: 'Warm Pink Noise', descZh: '均匀丝滑的助眠底噪', descEn: 'Velvety pink noise cocoon' },
  { id: 'jog_beat', zh: '轻跑韵律', en: 'Jog Groove', descZh: '128 BPM 轻松慢跑/散步/骑行律动', descEn: '128 BPM uplifting jog & cycling groove' },
  { id: 'cardio_rhythm', zh: '跳操节拍', en: 'Cardio Beat', descZh: '136 BPM 活力健身/跳操踩点节奏', descEn: '136 BPM upbeat aerobics & workout beat' },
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

export type InviteToneId = 'context' | 'casual' | 'warm' | 'bestie' | 'focus';

export interface InviteContext {
  vibe?: RelationshipVibe;
  hasPendingQuiz?: boolean;
  hasPendingPrompt?: boolean;
  hasStrokes?: boolean;
  soundscapeActive?: boolean;
  hasWhisper?: boolean;
}

export const INVITE_TONES: {
  id: Exclude<InviteToneId, 'context'>;
  emoji: string;
  zh: string;
  en: string;
  bodyZh: string;
  bodyEn: string;
}[] = [
  {
    id: 'casual',
    emoji: '🌿',
    zh: '自然随性',
    en: 'Casual',
    bodyZh: '发现一扇很安静的小窗台，不用下 App，点进来一起待一会儿吧',
    bodyEn: 'Found a quiet little windowsill for two — no app needed, come hang out for a bit',
  },
  {
    id: 'warm',
    emoji: '💌',
    zh: '温柔偏爱',
    en: 'Warm',
    bodyZh: '留了一扇只属于我们俩的窗台，想我了或累了就随时推门进来',
    bodyEn: 'Kept a quiet window just for the two of us — step in whenever you want a breather',
  },
  {
    id: 'bestie',
    emoji: '🤭',
    zh: '闺蜜摸鱼',
    en: 'Besties',
    bodyZh: '快进来一起隔空摸鱼！还能盲答翻牌和接力涂鸦，3 秒就能进',
    bodyEn: 'Come slack off with me here! We can flip blind prompts and doodle together — 3 seconds in',
  },
  {
    id: 'focus',
    emoji: '📚',
    zh: '一起专注',
    en: 'Co-Focus',
    bodyZh: '开了一间同屏听雨自习窗台，点进来一起安安静静做手头小事吧',
    bodyEn: 'Opened a quiet rain-sounds study nook — hop in and focus together',
  },
];

export function getContextInviteHook(
  lang: Lang,
  ctx: InviteContext
): { label: string; body: string } | null {
  if (ctx.hasPendingQuiz) {
    return {
      label:
        ctx.vibe === 'icebreaker'
          ? lang === 'zh'
            ? '✨ 已封存 5 道破冰题（高回复推荐）'
            : '✨ 5 icebreaker picks sealed'
          : lang === 'zh'
          ? '✨ 已答好 5 题等 TA 揭晓'
          : '✨ 5-Q Sync waiting',
      body:
        ctx.vibe === 'icebreaker'
          ? lang === 'zh'
            ? '刚答完 5 道初见破冰题，花 20 秒选完就能立刻看咱俩合拍度 + 我选了啥'
            : 'I just locked in 5 quick icebreaker picks — answer yours in 20s to unlock our match score'
          : lang === 'zh'
          ? '我刚答完 5 道默契题并封存好啦！点开 20 秒选完就能立刻看到咱俩有多同频'
          : 'I locked in 5 sync quiz answers for us — tap in and pick yours in 20s to reveal our score',
    };
  }
  if (ctx.hasPendingPrompt) {
    return {
      label: lang === 'zh' ? '✨ 刚锁好盲答题' : '✨ Prompt waiting',
      body:
        lang === 'zh'
          ? '我刚偷偷写完一道盲盒题，你点进来写完就能同时翻开彼此的答案'
          : 'I just locked in a blind prompt answer — step in to flip both cards together',
    };
  }
  if (ctx.hasStrokes) {
    return {
      label: lang === 'zh' ? '🎨 刚画了涂鸦' : '🎨 Sketch waiting',
      body:
        lang === 'zh'
          ? '我刚在画板上留了点东西，点进来接着画两笔吧'
          : 'I left a little sketch on our canvas — come add a stroke',
    };
  }
  if (ctx.soundscapeActive) {
    return {
      label: lang === 'zh' ? '🌧️ 正在听雨' : '🌧️ Rain is on',
      body:
        lang === 'zh'
          ? '点开了窗外雨声，进来一起安安静静听会儿雨吧'
          : 'I turned on the window rain — come sit and listen together',
    };
  }
  if (ctx.hasWhisper) {
    return {
      label: lang === 'zh' ? '📝 留了小纸条' : '📝 Note waiting',
      body:
        lang === 'zh'
          ? '在窗台给你留了张小纸条，推门进来就能看到'
          : 'I left a tiny note on our windowsill for you',
    };
  }
  if (ctx.vibe === 'icebreaker') {
    return {
      label: lang === 'zh' ? '👋 30 秒初见破冰（自然不突兀）' : '👋 30s Icebreaker',
      body:
        lang === 'zh'
          ? '刚发现个挺有意思的 30 秒破冰小测，免下载免注册，来测下咱俩合不合拍哈哈'
          : 'Found a fun 30s icebreaker quiz — no download or signup, wanna see how well we vibe?',
    };
  }
  return null;
}

export function formatInviteClipboardText(
  lang: Lang,
  body: string,
  url: string,
  hasPasscode: boolean
): string {
  const cleanBody = body.trim();
  const passSuffix = hasPasscode
    ? lang === 'zh'
      ? '（设了 4 位小口令，进来前问我要）'
      : ' (4-digit passcode — ask me for it)'
    : '';
  return `${cleanBody} → ${url}${passSuffix}`;
}

export function formatNoLinkInviteText(
  lang: Lang,
  body: string,
  roomId: string,
  hasPasscode: boolean
): string {
  const cleanBody = body.trim();
  const code = roomId.toUpperCase();
  const passSuffix = hasPasscode
    ? lang === 'zh'
      ? '（设了 4 位口令，进来前问我要）'
      : ' (4-digit passcode — ask me for it)'
    : '';
  return lang === 'zh'
    ? `${cleanBody}｜浏览器打开 twonook.com 点「输房号进入」，填 #${code} 就能进（免下载免注册）${passSuffix}`
    : `${cleanBody} | Open twonook.com, tap "Enter Room Code", and type #${code} (no app or signup)${passSuffix}`;
}

export function buildInviteMessage(
  lang: Lang,
  nickname: string,
  url: string,
  hasPasscode: boolean,
  ctx?: InviteContext
): string {
  const hook = ctx ? getContextInviteHook(lang, ctx) : null;
  if (hook) {
    return formatInviteClipboardText(lang, hook.body, url, hasPasscode);
  }
  const fallback =
    lang === 'zh'
      ? INVITE_TONES[0].bodyZh
      : `${nickname} saved a quiet nook for two — no download needed, step in anytime`;
  return formatInviteClipboardText(lang, fallback, url, hasPasscode);
}
