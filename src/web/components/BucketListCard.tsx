import { useId, useState } from 'react';
import { t } from '@shared/i18n';
import type { BucketItem, Lang } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { triggerHaptic } from '@web/lib/storage';
import { Check, ChevronDown, ChevronUp, Gift, ListChecks, Plus, Sparkles, Trash2 } from 'lucide-react';

interface BucketListCardProps {
  lang: Lang;
  items: BucketItem[];
  onAdd: (text: string) => void;
  onToggle: (itemId: string, memoryNote?: string) => void;
  onDelete: (itemId: string) => void;
  canDrawGift?: boolean;
  partnerHiddenGiftCount?: number;
  onDrawGiftForBucket?: (bucketItemId: string) => void;
}

const CURATED_IDEAS: { zh: string; en: string }[] = [
  { zh: '下雪天或冷风夜吃一顿热气腾腾的火锅', en: 'Share a steaming hotpot on a chilly night' },
  { zh: '挑一个周末关掉手机去公园发呆半天', en: 'Unplug phones and daydream in a park' },
  { zh: '一起看一场午夜场电影或在家通宵老片', en: 'Watch a midnight movie marathon together' },
  { zh: '去海边看一次日出或等一场粉紫色晚霞', en: 'Catch a sunrise or pink sunset by the sea' },
  { zh: '互相给对方挑一本最喜欢的书交换着看', en: 'Swap our favorite books to read' },
  { zh: '一起亲手做一顿不用多精致但很香的晚饭', en: 'Cook a cozy homemade dinner from scratch' },
  { zh: '坐一趟没有目的地的傍晚公交车看城市亮灯', en: 'Ride an evening bus just to watch city lights' },
  { zh: '各自买一份小惊喜，约定某天同时拆开', en: 'Trade small surprise gifts on a chosen day' },
  { zh: '在安静的咖啡馆各自做手头的事坐一下午', en: 'Co-work quietly at a warm cafe all afternoon' },
  { zh: '去逛一次深夜书店或早起逛菜市场买花', en: 'Visit a late-night bookshop or morning flower market' },
];

export function BucketListCard({
  lang,
  items,
  onAdd,
  onToggle,
  onDelete,
  canDrawGift = false,
  partnerHiddenGiftCount = 0,
  onDrawGiftForBucket,
}: BucketListCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const inputId = useId();

  const doneCount = items.filter((i) => i.done).length;
  const existingTexts = new Set(items.map((i) => i.text.trim().toLowerCase()));
  const suggestedIdeas = CURATED_IDEAS.filter(
    (idea) =>
      !existingTexts.has(idea.zh.toLowerCase()) && !existingTexts.has(idea.en.toLowerCase())
  ).slice(0, 4);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || items.length >= 30) return;
    triggerHaptic(10);
    onAdd(clean);
    setDraft('');
  };

  const handleToggle = (item: BucketItem) => {
    triggerHaptic(item.done ? 8 : 16);
    if (!item.done) {
      audioEngine.playGentleChime('reveal');
    }
    onToggle(item.id);
  };

  const handleDelete = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      window.setTimeout(() => setConfirmDeleteId((cur) => (cur === id ? null : cur)), 2800);
      return;
    }
    setConfirmDeleteId(null);
    onDelete(id);
  };

  return (
    <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-2 text-left min-h-[36px] cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <ListChecks className="w-4 h-4 shrink-0" style={{ color: 'var(--sage)' }} />
          <div className="min-w-0">
            <div className="font-serif-editorial text-base font-semibold flex items-center gap-1.5">
              <span>{t(lang, '一起想做的小事清单', 'Our Little Bucket List')}</span>
              {items.length > 0 && (
                <span
                  className="text-[11px] font-sans font-semibold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                >
                  {doneCount}/{items.length}
                </span>
              )}
            </div>
            <p className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
              {items.length === 0
                ? t(lang, '存下只属于你们的长期小愿望，不设期限，慢慢勾掉', 'Save tiny shared wishes — no deadlines, just memories')
                : t(
                    lang,
                    `已一起实现 ${doneCount} 件 · 还有 ${items.length - doneCount} 件留给以后`,
                    `${doneCount} done together · ${items.length - doneCount} waiting for someday`
                  )}
            </p>
          </div>
        </div>
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="space-y-3 pt-1">
          {/* Add custom wish form */}
          <form onSubmit={handleSubmit} className="flex gap-2">
            <label htmlFor={inputId} className="sr-only">
              {t(lang, '写一件想一起做的小事', 'Add a small thing to do together')}
            </label>
            <input
              id={inputId}
              type="text"
              maxLength={60}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t(lang, '写一件想一起做的小事…', 'Add a small thing to do together...')}
              className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl text-base sm:text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
            <button
              type="submit"
              disabled={!draft.trim() || items.length >= 30}
              className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              {t(lang, '加入', 'Add')}
            </button>
          </form>

          {/* Existing items */}
          {items.length > 0 && (
            <ul className="space-y-1.5">
              {items.map((item) => {
                const confirming = confirmDeleteId === item.id;
                return (
                  <li
                    key={item.id}
                    className="rounded-xl px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors"
                    style={{
                      backgroundColor: item.done ? 'var(--sage-soft)' : 'var(--bg-muted)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className="mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors"
                        style={{
                          backgroundColor: item.done ? 'var(--sage-fill)' : 'var(--bg-card)',
                          color: 'var(--on-sage)',
                          border: item.done ? 'none' : '1.5px solid var(--border-warm)',
                        }}
                      >
                        {item.done && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-xs sm:text-sm leading-snug ${
                            item.done ? 'line-through opacity-75' : 'font-medium'
                          }`}
                          style={{ color: 'var(--ink)' }}
                        >
                          {item.text}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                          {item.done
                            ? t(
                                lang,
                                `✨ 已实现 · ${item.doneByName ?? item.createdByName} 勾掉`,
                                `✨ Done · checked off by ${item.doneByName ?? item.createdByName}`
                              )
                            : t(lang, `${item.createdByName} 写下`, `Added by ${item.createdByName}`)}
                        </div>
                        {item.done && item.drawnGiftTitle && (
                          <div
                            className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                            style={{
                              backgroundColor: 'var(--terracotta-soft)',
                              color: 'var(--terracotta)',
                            }}
                          >
                            <Gift className="w-3 h-3 shrink-0" />
                            <span>
                              {t(
                                lang,
                                `已盲抽心愿礼物：${item.drawnGiftTitle}`,
                                `Drawn gift: ${item.drawnGiftTitle}`
                              )}
                            </span>
                          </div>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.done &&
                        !item.drawnGiftId &&
                        canDrawGift &&
                        partnerHiddenGiftCount > 0 &&
                        onDrawGiftForBucket && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic(18);
                              audioEngine.playGentleChime('reveal');
                              onDrawGiftForBucket(item.id);
                            }}
                            className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
                            style={{
                              backgroundColor: 'var(--terracotta-fill)',
                              color: 'var(--on-terracotta)',
                            }}
                          >
                            <Gift className="w-3 h-3 shrink-0" />
                            <span>{t(lang, '盲抽 TA 礼物', 'Draw 1 gift')}</span>
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label={t(lang, '删除这条清单', 'Remove item')}
                        className="min-w-[32px] h-8 px-1.5 rounded-lg flex items-center justify-center text-[11px] font-semibold cursor-pointer shrink-0"
                        style={{
                          backgroundColor: confirming ? 'var(--terracotta-fill)' : 'transparent',
                          color: confirming ? 'var(--on-terracotta)' : 'var(--ink-faint)',
                        }}
                      >
                        {confirming ? t(lang, '删?', 'Del?') : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* 1-tap curated inspiration pills */}
          {suggestedIdeas.length > 0 && items.length < 30 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-1 text-[11px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
                <Sparkles className="w-3 h-3" style={{ color: 'var(--terracotta)' }} />
                <span>{t(lang, '点一下直接加入你们的清单：', 'Tap an idea to add:')}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestedIdeas.map((idea) => {
                  const text = t(lang, idea.zh, idea.en);
                  return (
                    <button
                      key={idea.zh}
                      type="button"
                      onClick={() => {
                        triggerHaptic(10);
                        onAdd(text);
                      }}
                      className="px-2.5 py-1.5 rounded-full text-[11px] text-left cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--ink-soft)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      + {text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
