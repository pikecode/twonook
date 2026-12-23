import { getTodayKey } from './dailyContent';
import type { AnniversaryItem } from './protocol';

const DAY_MS = 86_400_000;

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function dayKeyToUtcDayIndex(dayKey: string): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

/**
 * Returns the gentle, never-resetting count of days together (>= 1).
 * Prefers the couple's real `metDate` if set (so existing couples unlock corresponding
 * milestones right away), otherwise falls back to room `createdAt` in UTC+8.
 */
export function computeDaysTogether(
  createdAt: number,
  metDate?: string | null,
  nowMs = Date.now()
): number {
  const todayKey = getTodayKey(nowMs);
  const startKey = isValidIsoDate(metDate) ? metDate : getTodayKey(createdAt);
  const diff = dayKeyToUtcDayIndex(todayKey) - dayKeyToUtcDayIndex(startKey);
  return Math.max(1, diff + 1);
}

export interface NextMilestoneInfo {
  targetDays: 7 | 30 | 90;
  remainingDays: number;
  titleZh: string;
  titleEn: string;
  perkZh: string;
  perkEn: string;
}

export interface CompanionMilestoneStatus {
  daysTogether: number;
  giftsUnlocked: boolean;
  exchangeUnlocked: boolean;
  deepKeepsakeUnlocked: boolean;
  love36UnlockedStage: 1 | 2 | 3;
  nextMilestone: NextMilestoneInfo | null;
}

export function computeCompanionMilestones(params: {
  createdAt: number;
  metDate?: string | null;
  nowMs?: number;
  answered36Count?: number;
}): CompanionMilestoneStatus {
  const daysTogether = computeDaysTogether(params.createdAt, params.metDate, params.nowMs ?? Date.now());
  const answered36 = params.answered36Count ?? 0;

  const giftsUnlocked = daysTogether >= 7;
  const exchangeUnlocked = daysTogether >= 30;
  const deepKeepsakeUnlocked = daysTogether >= 90;
  const love36UnlockedStage: 1 | 2 | 3 =
    daysTogether >= 30 || answered36 >= 24
      ? 3
      : daysTogether >= 7 || answered36 >= 12
      ? 2
      : 1;

  let nextMilestone: NextMilestoneInfo | null = null;
  if (daysTogether < 7) {
    nextMilestone = {
      targetDays: 7,
      remainingDays: 7 - daysTogether,
      titleZh: '相伴满 1 周惊喜',
      titleEn: '1-Week Surprise',
      perkZh: '解锁「秘密礼物清单 & 小事清单盲抽」与《36 问》第二阶',
      perkEn: 'Unlocks Secret Gift Wishlist, Bucket-List Gift Draw & 36-Q Stage 2',
    };
  } else if (daysTogether < 30) {
    nextMilestone = {
      targetDays: 30,
      remainingDays: 30 - daysTogether,
      titleZh: '相伴满 1 个月 · 满月庆典',
      titleEn: '1-Month Milestone Celebration',
      perkZh: '解锁「见面交换礼物揭晓仪式」与《36 问》第三阶',
      perkEn: 'Unlocks In-Person Gift Exchange Reveal & 36-Q Stage 3',
    };
  } else if (daysTogether < 90) {
    nextMilestone = {
      targetDays: 90,
      remainingDays: 90 - daysTogether,
      titleZh: '相伴满 3 个月 · 长情礼遇',
      titleEn: '3-Month Deep Bond Keepsake',
      perkZh: '解锁专属三月长情徽章与深度回忆礼遇',
      perkEn: 'Unlocks the 3-Month Deep Bond Emblem & Keepsake Tribute',
    };
  }

  return {
    daysTogether,
    giftsUnlocked,
    exchangeUnlocked,
    deepKeepsakeUnlocked,
    love36UnlockedStage,
    nextMilestone,
  };
}

export interface ActiveCelebration {
  id: string;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  date: string;
  daysUntil: number; // 0 means today!
}

/**
 * Finds today's active celebrations (daysUntil === 0) and the nearest upcoming celebration
 * within 30 days, automatically deriving 1-month (30d), 100-day, and yearly met anniversaries.
 */
export function evaluateAnniversaries(
  anniversaries: AnniversaryItem[],
  metDate?: string | null,
  nowMs = Date.now()
): { today: ActiveCelebration[]; upcoming: ActiveCelebration | null } {
  const todayKey = getTodayKey(nowMs);
  const todayIdx = dayKeyToUtcDayIndex(todayKey);
  const [ty, tm, td] = todayKey.split('-').map(Number);

  const candidates: ActiveCelebration[] = [];

  // Automatic met-date milestones: 1-month (30 days), 100 days, and yearly anniversaries
  if (isValidIsoDate(metDate)) {
    const metIdx = dayKeyToUtcDayIndex(metDate);
    const daysSince = todayIdx - metIdx + 1;
    const [my, mm, md] = metDate.split('-').map(Number);

    for (const special of [
      { day: 30, zh: '相识满 1 个月', en: '1 Month Together' },
      { day: 100, zh: '相识 100 天', en: '100 Days Together' },
    ]) {
      const targetIdx = metIdx + special.day - 1;
      const diff = targetIdx - todayIdx;
      if (diff >= 0 && diff <= 30) {
        const dt = new Date(targetIdx * DAY_MS);
        const dateStr = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
        candidates.push({
          id: `auto-met-${special.day}`,
          titleZh: special.zh,
          titleEn: special.en,
          subtitleZh: '适合放一场全屏烟花、揭晓礼物清单并见面交换小惊喜',
          subtitleEn: 'A lovely day for fireworks and an in-person gift exchange',
          date: dateStr,
          daysUntil: diff,
        });
      }
    }

    if (daysSince >= 300) {
      let nextYear = ty;
      let targetIdx = dayKeyToUtcDayIndex(
        `${nextYear}-${String(mm).padStart(2, '0')}-${String(md).padStart(2, '0')}`
      );
      if (targetIdx < todayIdx) {
        nextYear += 1;
        targetIdx = dayKeyToUtcDayIndex(
          `${nextYear}-${String(mm).padStart(2, '0')}-${String(md).padStart(2, '0')}`
        );
      }
      const years = nextYear - my;
      const diff = targetIdx - todayIdx;
      if (years >= 1 && diff >= 0 && diff <= 30) {
        candidates.push({
          id: `auto-met-y${years}`,
          titleZh: `相识 ${years} 周年纪念日`,
          titleEn: `${years}-Year Anniversary`,
          subtitleZh: '又一起走过一整年，打开礼物清单准备见面交换吧',
          subtitleEn: 'Another full year side by side — ready to reveal gift lists',
          date: `${nextYear}-${String(mm).padStart(2, '0')}-${String(md).padStart(2, '0')}`,
          daysUntil: diff,
        });
      }
    }
  }

  for (const item of anniversaries) {
    if (!isValidIsoDate(item.date)) continue;
    const [, m, d] = item.date.split('-').map(Number);
    let targetYear = ty;
    let targetIdx = dayKeyToUtcDayIndex(
      `${targetYear}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    );
    if (targetIdx < todayIdx) {
      targetYear += 1;
      targetIdx = dayKeyToUtcDayIndex(
        `${targetYear}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      );
    }
    const diff = targetIdx - todayIdx;
    if (diff >= 0 && diff <= 30) {
      candidates.push({
        id: item.id,
        titleZh: item.title,
        titleEn: item.title,
        subtitleZh:
          item.kind === 'birthday'
            ? '生日快乐！可以揭晓心愿礼物清单，留一个见面交换仪式'
            : item.kind === 'valentine'
            ? '情人节快乐！一起揭晓秘密礼物清单准备小惊喜吧'
            : '特别的日子到了，一起庆祝并开启礼物交换环节吧',
        subtitleEn:
          item.kind === 'birthday'
            ? 'Happy Birthday! Reveal your secret gift wishlist for an in-person exchange'
            : 'A special day to celebrate together and reveal your secret gift lists',
        date: `${targetYear}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        daysUntil: diff,
      });
    }
  }

  // Also gently recognize Valentine's Day (02-14) automatically if within window and not already listed
  const hasValentine = candidates.some((c) => c.date.endsWith('-02-14'));
  if (!hasValentine) {
    let vYear = ty;
    let vIdx = dayKeyToUtcDayIndex(`${vYear}-02-14`);
    if (vIdx < todayIdx) {
      vYear += 1;
      vIdx = dayKeyToUtcDayIndex(`${vYear}-02-14`);
    }
    const diff = vIdx - todayIdx;
    if (diff >= 0 && diff <= 14) {
      candidates.push({
        id: `auto-valentine-${vYear}`,
        titleZh: '情人节 · 礼物交换日',
        titleEn: 'Valentine’s Day',
        subtitleZh: '可以开启见面交换礼物仪式，揭晓彼此藏好的心愿清单',
        subtitleEn: 'A sweet occasion to reveal gift wishlists and swap surprises in person',
        date: `${vYear}-02-14`,
        daysUntil: diff,
      });
    }
  }

  // Suppress unused warning on tm/td while keeping exact calendar clarity
  void tm;
  void td;

  candidates.sort((a, b) => a.daysUntil - b.daysUntil);
  const today = candidates.filter((c) => c.daysUntil === 0);
  const upcoming = candidates.find((c) => c.daysUntil > 0) ?? null;
  return { today, upcoming };
}
