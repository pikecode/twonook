import { useEffect, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import { reloadToLatestVersion } from '@web/lib/appUpdate';

export function PageLoading({ lang, onBackHome }: { lang: Lang; onBackHome?: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 6500);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-5 text-center">
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center animate-pulse"
        style={{ backgroundColor: 'var(--sage-soft)' }}
      >
        <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M7 25V14C7 9.03 11.03 5 16 5C20.97 5 25 9.03 25 14V25" stroke="var(--sage)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M5 25H27" stroke="var(--terracotta)" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 5V25M7 15H25" stroke="var(--sage)" strokeWidth="1.6" opacity="0.5" />
        </svg>
      </div>
      <p role="status" className="text-sm" style={{ color: 'var(--ink-soft)' }}>
        {slow
          ? t(lang, '加载比平时慢，可以继续等待，也可以重试。', 'This is taking longer than usual. You can wait or try again.')
          : t(lang, '正在打开角落…', 'Opening your nook…')}
      </p>
      {slow && (
        <div className="flex items-center gap-3">
          <button type="button" className="min-h-[44px] px-5 rounded-full text-sm cursor-pointer"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            onClick={() => void reloadToLatestVersion(undefined, { preserveCache: true })}>
            {t(lang, '重试加载', 'Try again')}
          </button>
          {onBackHome && (
            <button type="button" onClick={onBackHome} className="min-h-[44px] px-3 text-sm cursor-pointer">
              {t(lang, '返回首页', 'Back home')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
