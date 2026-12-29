import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { t } from '@shared/i18n';
import type { HallwayIntent, HallwayWindow, Lang } from '@shared/protocol';
import { loadRoomProfile } from '@web/lib/storage';
import { ArrowRight, CloudRain, Lamp, Palette, RefreshCw, Sparkles, Wind } from 'lucide-react';
import { ModalLoadingFallback } from './ModalLoadingFallback';
import { AvatarIcon } from './AvatarIcon';

const LightWindowModal = lazy(() =>
  import('./LightWindowModal').then((m) => ({ default: m.LightWindowModal }))
);

interface HallwaySectionProps {
  lang: Lang;
  onEnterRoom: (roomId: string) => void;
}

const INTENT_BADGES: Record<
  HallwayIntent,
  { icon: typeof Sparkles; zh: string; en: string; tint: string; fg: string }
> = {
  prompt: {
    icon: Sparkles,
    zh: '盲答破冰',
    en: 'Blind Prompt',
    tint: 'var(--terracotta-soft)',
    fg: 'var(--terracotta)',
  },
  rain: {
    icon: CloudRain,
    zh: '听雨自习',
    en: 'Rain & Focus',
    tint: 'var(--sage-soft)',
    fg: 'var(--sage)',
  },
  doodle: {
    icon: Palette,
    zh: '接力涂鸦',
    en: 'Co-op Doodle',
    tint: 'var(--amber-soft)',
    fg: 'var(--amber)',
  },
  quiet: {
    icon: Wind,
    zh: '安静待会',
    en: 'Quiet Pause',
    tint: 'var(--sage-soft)',
    fg: 'var(--sage)',
  },
};

function formatTimeAgo(lang: Lang, createdAt: number): string {
  const mins = Math.max(0, Math.floor((Date.now() - createdAt) / 60000));
  if (mins < 2) return t(lang, '刚刚点亮', 'Just lit');
  if (mins < 60) return lang === 'zh' ? `${mins} 分钟前` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return lang === 'zh' ? `${hrs} 小时前` : `${hrs}h ago`;
}

export function HallwaySection({ lang, onEnterRoom }: HallwaySectionProps) {
  const [windows, setWindows] = useState<HallwayWindow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLightModal, setShowLightModal] = useState(false);

  const loadHallway = useCallback(async () => {
    setLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch('/api/hallway', { signal: controller.signal });
      const data = (await res.json()) as { windows?: HallwayWindow[] };
      setWindows(Array.isArray(data.windows) ? data.windows : []);
    } catch {
      // keep existing
    } finally {
      window.clearTimeout(timer);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHallway();
  }, [loadHallway]);

  return (
    <section
      aria-label={t(lang, '亮灯窗台走廊', 'Lit Windows Hallway')}
      className="pt-8 mt-4 space-y-4"
      style={{ borderTop: '1px solid var(--border-warm)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Lamp className="w-4 h-4 shrink-0" style={{ color: 'var(--amber)' }} />
            <h2 className="font-serif-editorial text-lg sm:text-xl font-semibold">
              {t(lang, '一个人来？逛逛亮灯窗台走廊', 'Here solo? Drift into a Lit Window')}
            </h2>
          </div>
          <p className="text-xs leading-relaxed max-w-2xl" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '随时推开一扇陌生人点亮的窗，接上 TA 的盲答题或一起听雨；第 2 人推门即自动从走廊收起，转为仅限两人的私密角落。',
              'Step into any lit window to flip a blind prompt or listen to rain together. Once two are inside, it automatically turns private.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadHallway()}
            disabled={loading}
            aria-label={t(lang, '刷新亮灯窗台', 'Refresh lit windows')}
            className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              color: 'var(--ink-soft)',
            }}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {windows.length > 0 && (
            <button
              type="button"
              onClick={() => setShowLightModal(true)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <Lamp className="w-3.5 h-3.5" style={{ color: 'var(--amber)' }} />
              <span>{t(lang, '点亮一扇窗', 'Light a window')}</span>
            </button>
          )}
        </div>
      </div>

      {loading && windows.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="nook-card rounded-[20px] p-4 h-[132px] animate-pulse"
              style={{ opacity: 0.6 }}
            />
          ))}
        </div>
      ) : windows.length === 0 ? (
        <div
          className="rounded-[20px] p-6 text-center space-y-3"
          style={{
            backgroundColor: 'var(--bg-muted)',
            border: '1px dashed var(--border-warm)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '此刻走廊安安静静的，点亮第一扇暖灯窗台，留一道题或一场雨等有缘人路过吧',
              'The hallway is quiet right now — be the first to light a window with a prompt or rain'
            )}
          </p>
          <button
            type="button"
            onClick={() => setShowLightModal(true)}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-full text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)', border: '1px solid var(--border-warm)' }}
          >
            <Lamp className="w-3.5 h-3.5" style={{ color: 'var(--amber)' }} />
            {t(lang, '点亮今晚第一扇窗', 'Light the first window')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {windows.map((win) => {
            const badge = INTENT_BADGES[win.intent] ?? INTENT_BADGES.quiet;
            const BadgeIcon = badge.icon;
            const isOwn = Boolean(loadRoomProfile(win.roomId));

            return (
              <button
                key={win.roomId}
                type="button"
                onClick={() => onEnterRoom(win.roomId)}
                className="nook-card rounded-[20px] p-4 text-left flex flex-col justify-between gap-3 cursor-pointer transition-all hover:-translate-y-0.5 active:scale-[0.99]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                      style={{ backgroundColor: badge.tint, color: badge.fg }}
                    >
                      <BadgeIcon className="w-3 h-3" />
                      {t(lang, badge.zh, badge.en)}
                    </span>
                    <span className="text-[11px] inline-flex items-center gap-1" style={{ color: 'var(--ink-faint)' }}>
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: 'var(--amber)' }}
                        aria-hidden="true"
                      />
                      {formatTimeAgo(lang, win.createdAt)}
                    </span>
                  </div>

                  <p className="text-sm font-medium leading-relaxed line-clamp-2">
                    {win.intent === 'prompt' && win.promptQuestion
                      ? `「${win.promptQuestion}」`
                      : win.teaser}
                  </p>
                </div>

                <div
                  className="flex items-center justify-between gap-2 pt-2"
                  style={{ borderTop: '1px solid var(--border-warm)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AvatarIcon avatar={win.hostAvatar} size={26} />
                    <span className="text-xs font-semibold truncate" style={{ color: 'var(--ink-soft)' }}>
                      {win.hostName}
                    </span>
                  </div>

                  <span
                    className="inline-flex items-center gap-1 text-xs font-semibold shrink-0"
                    style={{ color: isOwn ? 'var(--sage)' : 'var(--terracotta)' }}
                  >
                    {isOwn ? t(lang, '回到我的窗', 'My window') : t(lang, '推门偶遇', 'Step in')}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {showLightModal && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <LightWindowModal
            lang={lang}
            onEnterRoom={onEnterRoom}
            onClose={() => setShowLightModal(false)}
          />
        </Suspense>
      )}
    </section>
  );
}
