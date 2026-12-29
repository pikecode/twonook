import { useState } from 'react';
import { ChevronRight, Image, Leaf } from 'lucide-react';
import type { Lang, RoomSnapshot } from '@shared/protocol';
import { t, VIBES } from '@shared/i18n';
import { resolveQuizPack } from '@shared/quizzes';
import type { ExportedPolaroid } from '@web/lib/polaroidExport';

export type MemoryJumpTarget = 'play-quiz' | 'play-prompt' | 'play-free' | 'memories-bucket' | 'memories-capsule';

interface Props {
  snapshot: RoomSnapshot;
  selfId?: string;
  lang: Lang;
  onPreview: (card: ExportedPolaroid) => void;
  onJumpTo?: (target: MemoryJumpTarget) => void;
}

type MemoryCategory = 'all' | 'letters' | 'art' | 'quiz';

interface TimelineEvent {
  at: number;
  category: Exclude<MemoryCategory, 'all'> | 'milestone';
  /** Rich story headline shown in-room (uses only already-authorized snapshot fields) */
  label: string;
  /** Privacy-safe generic label used only on exported memory card PNG (no names/answers) */
  cardLabel: string;
  detail?: string;
  jumpTo?: MemoryJumpTarget;
}

// Derive everything from the viewer's filtered snapshot. No separate copy of private content.
function eventsFor(room: RoomSnapshot, selfId: string | undefined, lang: Lang): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  const other = room.members.find((m) => !selfId || m.id !== selfId);
  if (room.members.length === 2) {
    const names = other
      ? t(lang, `你和 ${other.nickname} 在这扇窗前相遇`, `You and ${other.nickname} met by this window`)
      : t(lang, '我们在这扇窗前相遇', 'We met by this window');
    events.push({
      at: room.members[1].joinedAt,
      category: 'milestone',
      label: names,
      cardLabel: t(lang, '我们在这扇窗前相遇', 'We met by this window'),
    });
  }

  for (const quiz of room.quizHistory ?? []) {
    const pack = resolveQuizPack(quiz.quizId, quiz.questionIds);
    const memberIds = Object.keys(quiz.answers);
    let label = t(lang, '一起揭晓了默契答案', 'Compared our quiz answers');
    let detail: string | undefined;
    if (pack && memberIds.length >= 2) {
      const picksA = quiz.answers[memberIds[0]] ?? [];
      const picksB = quiz.answers[memberIds[1]] ?? [];
      let matches = 0;
      let sampleMatchText: string | undefined;
      pack.questions.forEach((q, idx) => {
        if (picksA[idx] && picksA[idx] === picksB[idx]) {
          matches++;
          if (!sampleMatchText) {
            const opt = q.options.find((o) => o.id === picksA[idx]);
            if (opt) sampleMatchText = t(lang, opt.zh, opt.en);
          }
        }
      });
      const packName = t(lang, pack.titleZh, pack.titleEn);
      label = t(
        lang,
        `${pack.emoji} 「${packName}」合拍 ${matches}/${pack.questions.length}`,
        `${pack.emoji} ${packName} · ${matches}/${pack.questions.length} matched`
      );
      if (sampleMatchText) {
        detail = t(lang, `你们都选了「${sampleMatchText}」`, `You both picked “${sampleMatchText}”`);
      }
    }
    events.push({
      at: quiz.revealedAt,
      category: 'quiz',
      label,
      cardLabel: t(lang, '一起揭晓了默契答案', 'Compared our quiz answers'),
      detail,
      jumpTo: 'play-quiz',
    });
  }

  for (const prompt of room.promptHistory) {
    const snippetParts = Object.entries(prompt.answers)
      .slice(0, 2)
      .map(([id, text]) => {
        const nick = prompt.memberSnapshots?.[id]?.nickname;
        const short = text.length > 22 ? `${text.slice(0, 22)}…` : text;
        return nick ? `${nick}：「${short}」` : `「${short}」`;
      });
    events.push({
      at: prompt.revealedAt,
      category: 'quiz',
      label: prompt.customQuestion
        ? t(lang, `一起翻开了「${prompt.customQuestion}」`, `Revealed “${prompt.customQuestion}”`)
        : t(lang, '一起翻开了一张盲答卡', 'Revealed a blind prompt together'),
      cardLabel: t(lang, '一起翻开一张盲答卡', 'Revealed a question together'),
      detail: snippetParts.length > 0 ? snippetParts.join(' · ') : undefined,
      jumpTo: 'play-prompt',
    });
  }

  for (const note of room.wallNotes) {
    events.push({
      at: note.createdAt,
      category: 'art',
      label: note.trophy
        ? t(
            lang,
            `${note.trophy.medalEmoji} ${note.trophy.winnerName} 赢下第 ${note.trophy.winNumber} 局五子棋`,
            `${note.trophy.medalEmoji} ${note.trophy.winnerName} won Gomoku #${note.trophy.winNumber}`
          )
        : t(lang, `${note.authorName} 把一幅画钉在了墙上`, `${note.authorName} pinned a drawing to the wall`),
      cardLabel: note.trophy
        ? t(lang, '留下了一枚五子棋奖牌', 'Earned a Gomoku medal')
        : t(lang, '把一幅画钉在了墙上', 'Pinned a drawing to the wall'),
      detail: note.trophy
        ? t(lang, `获得「${note.trophy.prizeZh}」`, `Awarded “${note.trophy.prizeEn}”`)
        : note.caption
        ? `「${note.caption}」`
        : undefined,
      jumpTo: 'play-free',
    });
  }

  for (const vc of room.vibeHistory ?? []) {
    const fromMeta = VIBES.find((v) => v.id === vc.fromVibe);
    const toMeta = VIBES.find((v) => v.id === vc.toVibe);
    const fromLabel = fromMeta ? t(lang, fromMeta.zh, fromMeta.en) : vc.fromVibe;
    const toLabel = toMeta ? t(lang, toMeta.zh, toMeta.en) : vc.toVibe;
    const graduated = vc.fromVibe === 'icebreaker';
    events.push({
      at: vc.at,
      category: 'milestone',
      label: graduated
        ? t(lang, `✨ 从「${fromLabel}」升级为「${toLabel}」`, `✨ Graduated from ${fromLabel} to ${toLabel}`)
        : t(lang, `✨ 角落氛围切换为「${toLabel}」`, `✨ Switched nook vibe to ${toLabel}`),
      cardLabel: graduated
        ? t(lang, '这段关系迈进了新阶段', 'Entered a new chapter together')
        : t(lang, '换了一种新的相处氛围', 'Refreshed our nook vibe'),
      detail: vc.byName ? t(lang, `由 ${vc.byName} 开启`, `Updated by ${vc.byName}`) : undefined,
    });
  }

  for (const item of room.bucketList ?? []) {
    if (item.done && item.doneAt) {
      events.push({
        at: item.doneAt,
        category: 'milestone',
        label: t(lang, `一起完成了「${item.text}」`, `Completed “${item.text}”`),
        cardLabel: t(lang, '完成了一件想做的小事', 'Made a small wish come true'),
        detail: [
          item.doneByName ? t(lang, `由 ${item.doneByName} 勾选`, `Checked off by ${item.doneByName}`) : '',
          item.memoryNote || '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        jumpTo: 'memories-bucket',
      });
    }
  }

  for (const letter of room.timeCapsules ?? []) {
    if (letter.unlocked) {
      const isSlowLetter = letter.unlockAt - letter.createdAt >= 3_600_000;
      const waitDays = Math.max(1, Math.round((letter.unlockAt - letter.createdAt) / 86_400_000));
      const arrivedReplies = (letter.replies ?? []).filter((r) => r.unlocked);
      const totalLetters = Object.keys(letter.letters).length + arrivedReplies.length;
      const replySuffix =
        arrivedReplies.length > 0
          ? t(lang, ` · 往来 ${totalLetters} 封`, ` · ${totalLetters} letters`)
          : '';
      const latestAt =
        arrivedReplies.length > 0
          ? Math.max(letter.unlockAt, arrivedReplies[arrivedReplies.length - 1].unlockAt)
          : letter.unlockAt;
      events.push({
        at: latestAt,
        category: 'letters',
        label: isSlowLetter
          ? t(
              lang,
              `一封等待了 ${waitDays} 天的慢递信到了`,
              `A slow letter arrived after ${waitDays} ${waitDays === 1 ? 'day' : 'days'}`
            )
          : arrivedReplies.length > 0
          ? t(lang, `来回通信了 ${totalLetters} 封窗台书信`, `Exchanged ${totalLetters} windowsill letters`)
          : t(lang, '寄出了一封窗台书信', 'Sent a windowsill letter'),
        cardLabel: isSlowLetter
          ? t(lang, '一封慢递信到了', 'A slow letter arrived')
          : t(lang, '窗台书信往来', 'Windowsill letters'),
        detail: `《${letter.title}》${replySuffix}`,
        jumpTo: 'memories-capsule',
      });
    }
  }
  return events.sort((a, b) => b.at - a.at);
}

export function MemoryTimeline({ snapshot, selfId, lang, onPreview, onJumpTo }: Props) {
  const [limit, setLimit] = useState(5);
  const [category, setCategory] = useState<MemoryCategory>('all');
  const [failed, setFailed] = useState(false);
  const events = eventsFor(snapshot, selfId, lang);
  if (!events.length) return null;
  const filteredEvents =
    category === 'all' ? events : events.filter((e) => e.category === category);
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
    month: 'short',
    day: 'numeric',
  });
  const formatCard = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const preview = async () => {
    try {
      const { generateMemoryCard } = await import('@web/lib/polaroidExport');
      const card = generateMemoryCard(
        lang,
        events.slice(0, 6).map(({ at, cardLabel }) => ({ date: formatCard.format(at), label: cardLabel }))
      );
      if (!card) throw new Error('Canvas unavailable');
      setFailed(false);
      onPreview(card);
    } catch {
      setFailed(true);
    }
  };
  return (
    <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif-editorial text-lg font-semibold inline-flex items-center gap-2">
          <Leaf aria-hidden="true" size={18} style={{ color: 'var(--sage)' }} />
          {t(lang, '我们的时光', 'Our time together')}
        </h3>
        <span className="text-xs" style={{ color: 'var(--ink-faint)' }}>
          {t(lang, `共 ${events.length} 段记忆`, `${events.length} moments`)}
        </span>
      </div>
      {events.length > 2 && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', zh: '全部', en: 'All' },
              { id: 'letters', zh: '书信', en: 'Letters' },
              { id: 'art', zh: '画与棋', en: 'Art & Games' },
              { id: 'quiz', zh: '默契', en: 'Quizzes' },
            ] as const
          ).map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setLimit(5);
                }}
                className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-muted)',
                  color: active ? 'var(--on-sage)' : 'var(--ink-soft)',
                }}
              >
                {t(lang, tab.zh, tab.en)}
              </button>
            );
          })}
        </div>
      )}
      {past && (
        <p className="text-sm font-medium" style={{ color: 'var(--terracotta)' }}>
          {t(lang, '往年的今天', 'On this day')} · {past.label}
        </p>
      )}
      {filteredEvents.length === 0 ? (
        <p className="text-xs py-3 text-center" style={{ color: 'var(--ink-faint)' }}>
          {t(lang, '这个分类下还没有记忆，去和 TA 一起创造第一条吧。', 'No moments in this category yet.')}
        </p>
      ) : (
      <ol className="divide-y" style={{ borderColor: 'var(--border-warm)' }}>
        {filteredEvents.slice(0, limit).map(({ at, label, detail, jumpTo }, i) => {
          const clickable = Boolean(jumpTo && onJumpTo);
          const content = (
            <>
              <time
                className="text-xs shrink-0 w-16 pt-0.5 tabular-nums"
                style={{ color: 'var(--ink-faint)' }}
                dateTime={new Date(at).toISOString()}
              >
                {format.format(at)}
              </time>
              <span className="min-w-0 flex-1 break-words">
                <span className="block text-sm font-medium leading-snug">{label}</span>
                {detail && (
                  <span className="block text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {detail}
                  </span>
                )}
              </span>
              {clickable && (
                <ChevronRight aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5 opacity-45" />
              )}
            </>
          );
          return (
            <li key={at + '-' + i} style={{ borderColor: 'var(--border-warm)' }}>
              {clickable ? (
                <button
                  type="button"
                  onClick={() => jumpTo && onJumpTo?.(jumpTo)}
                  className="w-full text-left flex items-start gap-2.5 py-2.5 cursor-pointer transition-opacity active:opacity-70"
                >
                  {content}
                </button>
              ) : (
                <div className="flex items-start gap-2.5 py-2.5">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      )}
      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => void preview()}
          className="inline-flex items-center gap-2 rounded-full min-h-[44px] px-4 cursor-pointer"
          style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
        >
          <Image aria-hidden="true" size={16} />
          {t(lang, '预览时光卡', 'Preview memory card')}
        </button>
        {filteredEvents.length > 5 && (
          <button
            type="button"
            className="min-h-[44px] px-2 cursor-pointer"
            style={{ color: 'var(--ink-soft)' }}
            onClick={() => setLimit(limit < filteredEvents.length ? limit + 8 : 5)}
          >
            {limit < filteredEvents.length ? t(lang, '再往前看看', 'See earlier') : t(lang, '收起', 'Show less')}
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
