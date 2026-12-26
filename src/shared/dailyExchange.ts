import type {
  DailyExchangeDay,
  DailyExchangeEntry,
  DailyExchangeMoodId,
  Lang,
} from './protocol';

export interface DailyExchangePrompt {
  id: string;
  zh: string;
  en: string;
}

export const DAILY_EXCHANGE_MOODS: {
  id: DailyExchangeMoodId;
  emoji: string;
  zh: string;
  en: string;
}[] = [
  { id: 'warm', emoji: '🌤️', zh: '暖呼呼', en: 'Warm' },
  { id: 'tired', emoji: '🫧', zh: '有点累', en: 'Tired' },
  { id: 'grateful', emoji: '🌿', zh: '很庆幸', en: 'Grateful' },
  { id: 'miss', emoji: '🌙', zh: '想你了', en: 'Missing you' },
  { id: 'proud', emoji: '✨', zh: '小骄傲', en: 'Proud' },
];

export const DAILY_EXCHANGE_PROMPTS: DailyExchangePrompt[] = [
  {
    id: 'dx-1',
    zh: '今天让你稍微松了一口气、或有点累的一件小事是什么？',
    en: 'What was one small moment today that eased your mind—or wore you out?',
  },
  {
    id: 'dx-2',
    zh: '今天有没有哪一瞬间，突然很想顺手发消息告诉我？',
    en: 'Was there a passing moment today when you almost texted me about it?',
  },
  {
    id: 'dx-3',
    zh: '今天吃到的、看到的、或者听到的最舒服的一件小事是？',
    en: 'What was the nicest little thing you ate, saw, or heard today?',
  },
  {
    id: 'dx-4',
    zh: '如果现在能把今天的一件烦心事轻轻放在窗台外，你想放下什么？',
    en: 'If you could leave one tiny worry outside the window tonight, what would it be?',
  },
  {
    id: 'dx-5',
    zh: '今天你悄悄夸奖自己的一件小事是什么？哪怕很小也算。',
    en: 'What is one tiny thing you handled well today—even if no one noticed?',
  },
  {
    id: 'dx-6',
    zh: '此刻窗外的天气，和你今天心里真实的天气像吗？',
    en: 'Does the sky outside right now match how your heart felt today?',
  },
  {
    id: 'dx-7',
    zh: '今天有没有一句没说出口、但想悄悄留在这里的话？',
    en: 'Is there one quiet sentence you did not say aloud today, but want to leave here?',
  },
  {
    id: 'dx-8',
    zh: '今天哪五分钟让你觉得“活着真不错”或者“终于喘口气了”？',
    en: 'Which five minutes today felt like a genuine exhale?',
  },
  {
    id: 'dx-9',
    zh: '如果明天能提前预约一个好心情，你最希望发生什么小事？',
    en: 'If you could gently reserve one small good thing for tomorrow, what would it be?',
  },
  {
    id: 'dx-10',
    zh: '今天有人对你温柔了一秒吗，或者你悄悄对谁温柔了一秒？',
    en: 'Did anyone show you a second of kindness today—or did you offer one?',
  },
  {
    id: 'dx-11',
    zh: '今天最消耗你电量的瞬间，和最帮你充电的瞬间分别是什么？',
    en: 'What drained your battery today, and what gently recharged it?',
  },
  {
    id: 'dx-12',
    zh: '今晚睡前，你最想听对方顺口对你说哪一句话？',
    en: 'Before sleep tonight, what gentle sentence would you love to hear from me?',
  },
  {
    id: 'dx-13',
    zh: '用三样具体的小东西（声音、食物、画面）概括一下你今天的一天。',
    en: 'Sum up your day in three small specifics—a sound, a taste, or a sight.',
  },
  {
    id: 'dx-14',
    zh: '此刻如果咱俩正好坐在这扇窗边，你最想一起发呆还是聊点什么？',
    en: 'If we were sitting by this sill right now, would you rather sit quietly or talk about something?',
  },
];

export function getDailyExchangePrompt(dateKey: string, roomId: string): DailyExchangePrompt {
  let hash = 0;
  const seed = `${dateKey}:dx:${roomId}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return DAILY_EXCHANGE_PROMPTS[hash % DAILY_EXCHANGE_PROMPTS.length];
}

export function getDailyExchangePromptById(id: string | undefined): DailyExchangePrompt | null {
  if (!id) return null;
  return DAILY_EXCHANGE_PROMPTS.find((p) => p.id === id) ?? null;
}

export function getDailyExchangeMoodLabel(id: DailyExchangeMoodId | undefined, lang: Lang): string {
  const m = DAILY_EXCHANGE_MOODS.find((x) => x.id === id);
  if (!m) return '';
  return `${m.emoji} ${lang === 'zh' ? m.zh : m.en}`;
}

/**
 * Strictly masks partner text on unrevealed days before sending snapshots to a viewer.
 * Once both members submit for a dateKey (revealed === true), both entries are visible.
 */
export function maskDailyExchangesForViewer(
  days: DailyExchangeDay[],
  viewerId: string
): DailyExchangeDay[] {
  return days.map((day) => {
    if (day.revealed) return day;
    const maskedEntries: Record<string, DailyExchangeEntry> = {};
    for (const [uid, entry] of Object.entries(day.entries ?? {})) {
      if (uid === viewerId) {
        maskedEntries[uid] = entry;
      } else {
        maskedEntries[uid] = {
          authorId: entry.authorId,
          authorName: entry.authorName,
          authorAvatar: entry.authorAvatar,
          text: '',
          moodTag: entry.moodTag,
          submittedAt: entry.submittedAt,
          masked: true,
        };
      }
    }
    return {
      ...day,
      entries: maskedEntries,
    };
  });
}
