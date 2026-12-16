import { useEffect } from 'react';
import { APP_VERSION, CHANGELOG_RELEASES } from '@shared/changelog';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import { markChangelogSeen } from '@web/lib/storage';
import { Sparkles } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface ChangelogModalProps {
  lang: Lang;
  onClose: () => void;
}

export function ChangelogModal({ lang, onClose }: ChangelogModalProps) {
  useEffect(() => {
    markChangelogSeen();
  }, []);

  return (
    <ModalDialog
      lang={lang}
      title={
        <span className="inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--terracotta)' }} />
          <span>{t(lang, 'TwoNook 最近更新', 'What’s New in TwoNook')}</span>
        </span>
      }
      subtitle={t(
        lang,
        `当前线上版本 ${APP_VERSION} · 持续打磨温柔又好玩的小细节`,
        `Live version ${APP_VERSION} · continuously refined with care`
      )}
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <div className="space-y-3 max-h-[64vh] overflow-y-auto pr-0.5">
        {CHANGELOG_RELEASES.map((rel, idx) => {
          const isLatest = idx === 0;
          const items = lang === 'zh' ? rel.itemsZh : rel.itemsEn;
          return (
            <article
              key={rel.version}
              className="rounded-2xl p-3.5 space-y-2"
              style={{
                backgroundColor: isLatest ? 'var(--sage-soft)' : 'var(--bg-muted)',
                border: `1px solid ${isLatest ? 'var(--sage)' : 'var(--border-warm)'}`,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: isLatest ? 'var(--sage-fill)' : 'var(--bg-card)',
                      color: isLatest ? 'var(--on-sage)' : 'var(--terracotta)',
                    }}
                  >
                    {rel.version}
                  </span>
                  <h3 className="text-xs sm:text-sm font-semibold truncate">
                    {t(lang, rel.titleZh, rel.titleEn)}
                  </h3>
                </div>
                <span className="text-[11px] tabular-nums shrink-0" style={{ color: 'var(--ink-faint)' }}>
                  {rel.date}
                </span>
              </div>
              <ul className="space-y-1.5 pl-3.5 list-disc text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {items.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </ModalDialog>
  );
}
