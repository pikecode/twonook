import type { Lang } from '@shared/protocol';

export interface CapsuleCalendarInput {
  id: string;
  title: string;
  unlockAt: number;
  roomUrl: string;
  lang: Lang;
}

function formatIcsUtc(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Generates an RFC 5545 compliant .ics calendar reminder for a sealed Time Capsule.
 * Works natively on iOS, Android, and macOS without push permission prompts or server cost.
 */
export function buildCapsuleIcsContent(input: CapsuleCalendarInput, nowMs = Date.now()): string {
  const start = Math.max(input.unlockAt, nowMs + 60_000);
  const end = start + 30 * 60_000;
  const summary =
    input.lang === 'zh'
      ? `拆封 TwoNook 慢递信：${input.title}`
      : `Open TwoNook Time Capsule: ${input.title}`;
  const description =
    input.lang === 'zh'
      ? `慢递信「${input.title}」到点啦，点开链接一起拆封彼此写下的话：${input.roomUrl}`
      : `Your sealed letter “${input.title}” is ready to open together: ${input.roomUrl}`;
  const alarmDesc =
    input.lang === 'zh' ? 'TwoNook 慢递信即将到点拆封' : 'Your TwoNook Time Capsule opens soon';
  const uid = `twonook-capsule-${input.id.replace(/[^a-z0-9-]/gi, '')}@twonook.com`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TwoNook//Time Capsule Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatIcsUtc(nowMs)}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${input.roomUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(alarmDesc)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n') + '\r\n';
}

export function downloadCapsuleIcs(input: CapsuleCalendarInput): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const ics = buildCapsuleIcsContent(input);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `twonook-capsule-${input.id.slice(0, 8)}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch {
    return false;
  }
}

export interface AnniversaryCalendarInput {
  id: string;
  title: string;
  /** ISO date YYYY-MM-DD */
  date: string;
  repeatYearly?: boolean;
  roomUrl: string;
  lang: Lang;
}

/**
 * Generates an RFC 5545 all-day (or morning 09:00 local-ish UTC+8 -> 01:00Z) reminder
 * for an upcoming anniversary or milestone so the system calendar brings both partners back.
 */
export function buildAnniversaryIcsContent(input: AnniversaryCalendarInput, nowMs = Date.now()): string {
  const [y, m, d] = input.date.split('-').map(Number);
  // 09:00 Asia/Shanghai == 01:00 UTC
  const startMs = Date.UTC(y, m - 1, d, 1, 0, 0);
  const endMs = startMs + 30 * 60_000;
  const summary =
    input.lang === 'zh'
      ? `TwoNook 特别日子：${input.title}`
      : `TwoNook Special Day: ${input.title}`;
  const description =
    input.lang === 'zh'
      ? `今天是「${input.title}」，回角落看看今天窗台的烟花与小惊喜吧：${input.roomUrl}`
      : `Today is “${input.title}” — drop back into your nook for a quiet celebration: ${input.roomUrl}`;
  const alarmDesc =
    input.lang === 'zh' ? `别忘了今天是「${input.title}」` : `Reminder: ${input.title}`;
  const uid = `twonook-anniv-${input.id.replace(/[^a-z0-9-]/gi, '')}@twonook.com`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TwoNook//Anniversary Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatIcsUtc(nowMs)}`,
    `DTSTART:${formatIcsUtc(startMs)}`,
    `DTEND:${formatIcsUtc(endMs)}`,
    ...(input.repeatYearly ? ['RRULE:FREQ=YEARLY'] : []),
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${input.roomUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(alarmDesc)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n') + '\r\n';
}

export function downloadAnniversaryIcs(input: AnniversaryCalendarInput): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const ics = buildAnniversaryIcsContent(input);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `twonook-day-${input.date}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch {
    return false;
  }
}
