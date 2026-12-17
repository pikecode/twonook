import { useState } from 'react';
import { Image, Leaf } from 'lucide-react';
import type { Lang, RoomSnapshot } from '@shared/protocol';
import { t } from '@shared/i18n';
import type { ExportedPolaroid } from '@web/lib/polaroidExport';

interface Props {
  snapshot: RoomSnapshot;
  lang: Lang;
  onPreview: (card: ExportedPolaroid) => void;
}

// Derive everything from the viewer's filtered snapshot. No separate copy of private content.
function eventsFor(room: RoomSnapshot, lang: Lang) {
  const events: { at: number; label: string; detail?: string }[] = [];
  if (room.members.length === 2) {
    events.push({
      at: room.members[1].joinedAt,
      label: t(lang, '我们在这扇窗前相遇', 'We met by this window'),
    });
  }
  for (const quiz of room.quizHistory ?? []) {
    events.push({
      at: quiz.revealedAt,
      label: t(lang, '一起揭晓了默契答案', 'Compared our quiz answers'),
    });
  }
  for (const prompt of room.promptHistory) {
    events.push({
      at: prompt.revealedAt,
      label: t(lang, '一起翻开一张盲答卡', 'Revealed a question together'),
      detail: prompt.customQuestion,
    });
  }
  for (const note of room.wallNotes) {
    events.push({
      at: note.createdAt,
      label: note.trophy
        ? t(lang, '留下了一枚五子棋奖牌', 'Earned a Gomoku medal')
        : t(lang, '把一幅画钉在了墙上', 'Pinned a drawing to the wall'),
      detail: note.caption,
    });
  }
  for (const item of room.bucketList ?? []) {
    if (item.done && item.doneAt)
      events.push({
        at: item.doneAt,
        label: t(lang, '完成了一件想做的小事', 'Made a small wish come true'),
        detail: item.text,
      });
  }
  for (const letter of room.timeCapsules ?? []) {
    if (letter.unlocked)
      events.push({
        at: letter.unlockAt,
        label: t(lang, '一封慢递信到了', 'A slow letter arrived'),
        detail: letter.title,
      });
  }
  return events.sort((a, b) => b.at - a.at);
}

export function MemoryTimeline({ snapshot, lang, onPreview }: Props) {
  const [limit, setLimit] = useState(4);
  const [failed, setFailed] = useState(false);
  const events = eventsFor(snapshot, lang);
  if (!events.length) return null;
  const today = new Date(snapshot.serverNow ?? Date.now());
  const past = events.find((event) => {
    const date = new Date(event.at);
    return (
      date.getFullYear() < today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    );
  });
  const format = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const preview = async () => {
    try {
      const { generateMemoryCard } = await import('@web/lib/polaroidExport');
      const card = generateMemoryCard(
        lang,
        events.slice(0, 6).map(({ at, label }) => ({ date: format.format(at), label }))
      );
      if (!card) throw new Error('Canvas unavailable');
      setFailed(false);
      onPreview(card);
    } catch {
      setFailed(true);
    }
  };
  return (
    <section className="px-2 py-2 space-y-3">
      <h3 className="font-serif-editorial text-lg font-semibold inline-flex items-center gap-2">
        <Leaf aria-hidden="true" size={18} style={{ color: 'var(--sage)' }} />
        {t(lang, '我们的时光', 'Our time together')}
      </h3>
      {past && (
        <p className="text-sm" style={{ color: 'var(--terracotta)' }}>
          {t(lang, '往年的今天', 'On this day')} · {past.label}
        </p>
      )}
      <ol>
        {events.slice(0, limit).map(({ at, label, detail }, i) => (
          <li
            key={at + '-' + i}
            className="grid grid-cols-[6.5rem_1fr] items-baseline gap-3 py-2.5 text-sm border-b"
            style={{ borderColor: 'var(--border-warm)' }}
          >
            <time
              className="text-xs"
              style={{ color: 'var(--ink-soft)' }}
              dateTime={new Date(at).toISOString()}
            >
              {format.format(at)}
            </time>
            <span className="min-w-0 break-words">
              {label}
              {detail && (
                <span className="block text-xs mt-1" style={{ color: 'var(--ink-soft)' }}>
                  {detail}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
        <button
          type="button"
          onClick={() => void preview()}
          className="inline-flex items-center gap-2 rounded-full min-h-[44px] px-4"
          style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
        >
          <Image aria-hidden="true" size={16} />
          {t(lang, '预览时光卡', 'Preview memory card')}
        </button>
        {events.length > 4 && (
          <button
            type="button"
            className="min-h-[44px] px-2"
            onClick={() => setLimit(limit < events.length ? limit + 8 : 4)}
          >
            {limit < events.length ? t(lang, '再往前看看', 'See earlier') : t(lang, '收起', 'Show less')}
          </button>
        )}
      </div>
      <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
        {t(
          lang,
          '卡片只记录最近六件事的日期与类型，不含姓名、答案和正文。',
          'The card includes only dates and events for up to six memories. No names or personal text.'
        )}
      </p>
      {failed && (
        <p role="alert">{t(lang, '生成失败，请重试。', 'Could not create the card. Try again.')}</p>
      )}
    </section>
  );
}
