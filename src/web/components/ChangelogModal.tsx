import { useEffect, useState } from 'react';
import { APP_VERSION, CHANGELOG_RELEASES } from '@shared/changelog';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import { checkForAppUpdate, reloadToLatestVersion } from '@web/lib/appUpdate';
import { markChangelogSeen } from '@web/lib/storage';
import { RefreshCw, Sparkles } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface ChangelogModalProps {
  lang: Lang;
  onClose: () => void;
}

export function ChangelogModal({ lang, onClose }: ChangelogModalProps) {
  const [checking, setChecking] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [foundNew, setFoundNew] = useState<string | null>(null);

  useEffect(() => {
    markChangelogSeen();
  }, []);

  const handleCheck = async () => {
    setChecking(true);
    setStatusText(null);
    const res = await checkForAppUpdate();
    setChecking(false);
    if (res.hasUpdate && res.latestVersion) {
      setFoundNew(res.latestVersion);
      setStatusText(t(lang, `发现新版本 ${res.latestVersion}，点右侧立即刷新`, `New version ${res.latestVersion} available`));
    } else {
      setFoundNew(null);
      setStatusText(!res.latestVersion
        ? t(lang, '暂时无法核实版本，请稍后重试。', 'Could not verify the version. Please retry.')
        : t(lang, `当前已是最新版（${APP_VERSION}）✓`, `You are up to date (${APP_VERSION}) ✓`));
    }
  };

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
        `本机版本 ${APP_VERSION} · 持续打磨温柔又好玩的小细节`,
        `Installed version ${APP_VERSION} · continuously refined with care`
      )}
      maxWidthClass="max-w-md"
      onClose={onClose}
    >
      <div
        className="rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 mb-3"
        style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
      >
        <div className="min-w-0 text-xs" style={{ color: foundNew ? 'var(--terracotta)' : 'var(--ink-soft)' }}>
          {statusText ?? t(lang, `当前版本 ${APP_VERSION}`, `Version ${APP_VERSION}`)}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleCheck()}
            className="min-h-[34px] px-3 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-55"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)', border: '1px solid var(--border-warm)' }}
          >
            {checking ? t(lang, '检查中…', 'Checking...') : t(lang, '检查更新', 'Check updates')}
          </button>
          <button
            type="button"
            onClick={() => void reloadToLatestVersion()}
            className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{foundNew ? t(lang, '立即更新', 'Update now') : t(lang, '刷新页面', 'Reload')}</span>
          </button>
        </div>
      </div>

      <div className="space-y-3 max-h-[58vh] overflow-y-auto pr-0.5">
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
