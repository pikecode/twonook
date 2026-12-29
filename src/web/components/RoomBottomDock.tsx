import { memo, type ComponentType } from 'react';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';

export type RoomNavTabId = 'home' | 'play' | 'routine' | 'memories';

export interface RoomNavTabItem {
  id: RoomNavTabId;
  icon: ComponentType<{ className?: string }>;
  zh: string;
  en: string;
  dot: boolean;
}

interface RoomBottomDockProps {
  lang: Lang;
  isDark: boolean;
  tabs: RoomNavTabItem[];
  activeTab: RoomNavTabId;
  onSelectTab: (tabId: RoomNavTabId) => void;
}

export const RoomBottomDock = memo(function RoomBottomDock({
  lang,
  isDark,
  tabs,
  activeTab,
  onSelectTab,
}: RoomBottomDockProps) {
  return (
    <nav
      aria-label={t(lang, '底部模块导航', 'Bottom navigation')}
      className="sm:hidden fixed bottom-0 inset-x-0 z-30 backdrop-blur-md px-3 pt-2 safe-pb-dock"
      style={{
        backgroundColor: isDark ? 'rgba(28,31,29,0.92)' : 'rgba(253,251,247,0.92)',
        borderTop: '1px solid var(--border-warm)',
      }}
    >
      <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectTab(tab.id)}
              className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-2xl text-xs font-semibold transition-all cursor-pointer active:scale-95"
              style={{
                backgroundColor: active ? 'var(--sage-soft)' : 'transparent',
                color: active ? 'var(--sage)' : 'var(--ink-soft)',
              }}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {tab.dot && (
                  <span
                    className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full"
                    style={{ backgroundColor: 'var(--terracotta-fill)' }}
                  />
                )}
              </div>
              <span className="text-[11px]">{t(lang, tab.zh, tab.en)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
});
