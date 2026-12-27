import { useState } from 'react';
import { t } from '@shared/i18n';
import type { ClientMessage, Lang, RoomMember } from '@shared/protocol';
import type { CareState } from '@shared/care';
import { createPrivateId } from '@web/lib/storage';

export function CareCorner({
  lang,
  selfId,
  state,
  members,
  onAction,
  onChess,
}: {
  lang: Lang;
  selfId: string;
  state?: CareState;
  members: RoomMember[];
  onAction: (msg: ClientMessage) => void;
  onChess: () => void;
}) {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'save' | 'idea' | 'praise' | 'wish'>('save');
  const [picked, setPicked] = useState<string | null>(null);
  const both = state?.joined.length === 2;
  const praised = !!state?.praise.some((e) => e.authorId === selfId);
  const bothPraised = both && state!.joined.every((id) => state!.praise.some((e) => e.authorId === id));
  const send = (action: 'save' | 'idea' | 'praise' | 'wish' | 'join' | 'pause', value = '') =>
    onAction({ type: 'care_action', action, text: value, requestId: createPrivateId() });
  const name = (id: string) => members.find((m) => m.id === id)?.nickname ?? t(lang, '搭档', 'Partner');
  return (
    <section className="nook-card rounded-[20px] px-4 py-1 space-y-2">
      {state?.joined.some((id) => id !== selfId) && !state.joined.includes(selfId) && (
        <p role="status" className="text-sm">
          {t(
            lang,
            '对方想和你一起缓一缓，愿意时再加入。',
            'Your partner would like to reconnect. Join when you feel ready.'
          )}
        </p>
      )}
      <details className="space-y-3 open:pb-3">
        <summary className="min-h-11 py-3 text-sm font-semibold cursor-pointer">
          {t(lang, '开心储蓄罐 · 一起想和好的办法', 'Happy jar · Ideas for reconnecting')}
        </summary>
        <p className="text-sm">
          {t(
            lang,
            '先存一点开心。想和好时，两个人愿意了再加入，各分享一句欣赏，再各说一个希望改变的小事。随时可以暂停。',
            'Save a happy moment. Join only when both feel ready, share appreciation, then one change you would like. Pause anytime.'
          )}
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            className="min-h-11 px-3 rounded-xl bg-[var(--sage-soft)]"
            onClick={() =>
              send(
                'idea',
                t(
                  lang,
                  '愿意的话，过来抱一抱。不想抱也可以一起坐一会儿。',
                  'If you feel like it, a hug or simply sitting together.'
                )
              )
            }
          >
            {t(lang, '提议抱一抱', 'Suggest a hug')}
          </button>
          <button
            type="button"
            className="min-h-11 px-3 rounded-xl bg-[var(--sage-soft)]"
            onClick={() => {
              send('idea', t(lang, '要不要一起下盘棋，慢慢聊？', 'Would you like a quiet game of Gomoku?'));
              onChess();
            }}
          >
            {t(lang, '一起下个棋', 'Play Gomoku together')}
          </button>
          <button
            type="button"
            className="min-h-11 px-3 rounded-xl bg-[var(--sage-soft)]"
            disabled={state?.joined.includes(selfId)}
            onClick={() => send('join')}
          >
            {t(
              lang,
              state?.joined.includes(selfId) ? '我已准备好' : '我愿意一起聊聊',
              state?.joined.includes(selfId) ? 'I am ready' : 'I am ready to talk'
            )}
          </button>
          <button
            type="button"
            className="min-h-11 px-3 rounded-xl bg-[var(--sage-soft)]"
            disabled={!state?.joined.length}
            onClick={() => send('pause')}
          >
            {t(lang, '先暂停一下', 'Pause for now')}
          </button>
        </div>
        <p role="status" className="text-sm">
          {t(
            lang,
            bothPraised
              ? '现在可以各说一个想改变的小事。'
              : both
                ? '两人都愿意了，先说欣赏。'
                : state?.joined.length
                  ? '等对方愿意再开始。'
                  : '不用急着解决，随时可以先休息。',
            bothPraised
              ? 'Each of you can now share one change.'
              : both
                ? 'Both ready. Start with appreciation.'
                : state?.joined.length
                  ? 'Waiting for your partner to feel ready.'
                  : 'There is no rush. Rest whenever you need.'
          )}
        </p>
        <label className="block text-sm">
          {t(lang, '想放进角落的话', 'What would you like to share?')}
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
            className="block mt-1 w-full p-2 text-base rounded-xl bg-[var(--bg-muted)]"
          >
            <option value="save">{t(lang, '存一件开心的事', 'Save a happy moment')}</option>
            <option value="idea">{t(lang, '加一个奇思妙想', 'Add an idea')}</option>
            <option value="praise" disabled={!both || praised}>
              {t(lang, '分享一句欣赏', 'Share appreciation')}
            </option>
            <option value="wish" disabled={!bothPraised || state?.wishes.some((e) => e.authorId === selfId)}>
              {t(lang, '说一个希望改变的点', 'One thing I would like to change')}
            </option>
          </select>
        </label>
        <textarea
          aria-label={t(lang, '开心、提议或想说的话', 'Your moment, idea or message')}
          value={text}
          maxLength={240}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-xl p-3 text-base bg-[var(--bg-muted)]"
        />
        <button
          type="button"
          disabled={
            !text.trim() ||
            (kind === 'praise' && (!both || praised)) ||
            (kind === 'wish' && (!bothPraised || !!state?.wishes.some((e) => e.authorId === selfId)))
          }
          onClick={() => {
            send(kind, text);
            setText('');
          }}
          className="min-h-11 w-full px-4 rounded-xl text-sm font-semibold disabled:opacity-50"
          style={{ background: 'var(--sage-fill)', color: 'var(--on-sage)' }}
        >
          {t(lang, '放进角落', 'Share')}
        </button>
        <div className="space-y-2">
          <button
            type="button"
            className="min-h-11 px-3 rounded-xl bg-[var(--sage-soft)]"
            disabled={!state?.happy.length}
            onClick={() => {
              const entries = state?.happy ?? [];
              const chosen = entries[Math.floor(Math.random() * entries.length)]?.text ?? null;
              setPicked(chosen);
              if (both && !praised && chosen && !text.trim()) {
                setKind('praise');
                setText(chosen);
              }
            }}
          >
            {t(lang, '从开心罐抽一件小事', 'Draw a happy memory')}
          </button>
          {picked && <p className="text-sm break-words">{picked}</p>}
          <p className="text-xs">
            {t(
              lang,
              '开心罐保留最近 100 条，提议保留最近 40 条，取出不会删除。',
              'Keeps the latest 100 moments and 40 ideas. Drawing keeps the original.'
            )}
          </p>
          {[
            ...(state?.praise ?? []),
            ...(state?.wishes ?? []),
            ...(state?.ideas ?? []).slice(0, 8),
            ...(state?.happy ?? []).slice(0, 5),
          ].map((e) => (
            <p key={e.id} className="text-sm break-words">
              {name(e.authorId)} · {e.text}
            </p>
          ))}
        </div>
      </details>
    </section>
  );
}
