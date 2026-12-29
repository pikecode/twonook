import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import { Home } from 'lucide-react';

interface RoomClosedScreenProps {
  lang: Lang;
  onBackHome: () => void;
}

export function RoomClosedScreen({ lang, onBackHome }: RoomClosedScreenProps) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-5 py-8 text-center">
      <div className="nook-card rounded-[24px] p-6 sm:p-8 max-w-md w-full space-y-4">
        <img src="/icon.svg" alt="TwoNook" className="w-12 h-12 rounded-2xl mx-auto opacity-85" />
        <h1 className="font-serif-editorial text-2xl font-semibold">
          {t(lang, '这次相遇已安静结束', 'This encounter has gently ended')}
        </h1>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
          {t(
            lang,
            '这个角落已经关闭，不会再收到新的消息或互动。房间记录将在 7 天后自动彻底清理。',
            'This nook is now closed and will no longer receive messages or interactions. Room data will be cleared automatically after 7 days.'
          )}
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-6 rounded-2xl text-sm font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
        >
          <Home className="w-4 h-4" />
          {t(lang, '回到首页', 'Back to Home')}
        </button>
      </div>
    </div>
  );
}
