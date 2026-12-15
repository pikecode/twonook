import { useId, useState } from 'react';
import { t } from '@shared/i18n';
import type { FeedbackCategory, Lang } from '@shared/protocol';
import { Check, MessageSquareHeart, Send } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface FeedbackModalProps {
  lang: Lang;
  page: 'home' | 'room';
  onClose: () => void;
}

const CATEGORIES: { id: FeedbackCategory; emoji: string; zh: string; en: string }[] = [
  { id: 'idea', emoji: '💡', zh: '想要新功能', en: 'Idea' },
  { id: 'bug', emoji: '🐛', zh: '遇到小问题', en: 'Bug' },
  { id: 'love', emoji: '🌿', zh: '随便聊聊', en: 'Say hi' },
];

export function FeedbackModal({ lang, page, onClose }: FeedbackModalProps) {
  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [content, setContent] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const contentId = useId();
  const contactId = useId();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = content.trim();
    if (clean.length < 2) {
      setError(t(lang, '再多写几个字吧，方便我们理解你的想法', 'Please write at least a few words'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          content: clean,
          contact: contact.trim() || undefined,
          page,
          lang,
        }),
      });
      if (!res.ok) {
        throw new Error('Failed');
      }
      setSubmitted(true);
    } catch {
      setError(t(lang, '发送遇到一点小波动，请稍后再试一次', 'Could not send right now — please try again'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      lang={lang}
      title={
        <span className="inline-flex items-center gap-2">
          <MessageSquareHeart className="w-4 h-4" style={{ color: 'var(--terracotta)' }} />
          {t(lang, '给 TwoNook 提点建议', 'Note to TwoNook')}
        </span>
      }
      subtitle={t(
        lang,
        '每一条建议、问题或吐槽都会直接送到作者桌前',
        'Every idea or bug report goes straight to the maker'
      )}
      onClose={onClose}
    >
      {submitted ? (
        <div className="py-6 text-center space-y-4">
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
          >
            <Check className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="font-serif-editorial text-lg font-semibold">
              {t(lang, '收到啦，谢谢你的认真反馈 🌿', 'Thank you — note received 🌿')}
            </p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '我们会认真看每一条纸条，让这个安静角落越变越好。',
                'We read every note carefully to keep making this quiet corner better.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-7 rounded-full text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            {t(lang, '回到角落', 'Back to nook')}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(c.id)}
                  className="min-h-[42px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                    color: active ? 'var(--terracotta)' : 'var(--ink-soft)',
                    border: `1.5px solid ${active ? 'var(--terracotta)' : 'transparent'}`,
                  }}
                >
                  <span aria-hidden="true">{c.emoji}</span>
                  <span>{t(lang, c.zh, c.en)}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label htmlFor={contentId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '想说的话', 'Your feedback')}
            </label>
            <textarea
              id={contentId}
              rows={4}
              maxLength={600}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                category === 'bug'
                  ? t(lang, '比如：在微信里点哪里没反应、或者画面哪里怪怪的…', 'e.g. What happened, which screen, and what you expected...')
                  : category === 'idea'
                  ? t(lang, '比如：希望增加什么新互动、新白噪音或窗台小物件…', 'e.g. A new ritual, soundscape, or windowsill keepsake you’d love...')
                  : t(lang, '随便写点使用感受都可以，都很欢迎…', 'Share anything on your mind...')
              }
              className="w-full p-3.5 rounded-2xl text-base sm:text-sm resize-none leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
            <div className="text-right text-[11px] tabular-nums" style={{ color: 'var(--ink-faint)' }}>
              {content.length}/600
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={contactId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '联系方式（选填）', 'Contact (optional)')}
            </label>
            <input
              id={contactId}
              type="text"
              maxLength={80}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={t(lang, '微信号或邮箱，方便上线后告诉你', 'Email or handle if you’d like a reply')}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>

          {error && (
            <p role="alert" className="text-xs px-1" style={{ color: 'var(--terracotta)' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || content.trim().length < 2}
            className="w-full min-h-[48px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-50"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting ? t(lang, '正在递给作者…', 'Sending...') : t(lang, '递给作者', 'Send note')}
            </span>
          </button>
        </form>
      )}
    </ModalDialog>
  );
}
