import { useEffect, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import { type ExportedPolaroid, generateInviteCard } from '@web/lib/polaroidExport';
import { loadGlobalProfile, triggerHaptic } from '@web/lib/storage';
import { Check, Copy, Download, Image as ImageIcon, Link2, MessageSquareText, Share2 } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface ShareSiteModalProps {
  lang: Lang;
  onClose: () => void;
}

const SITE_SHARE_PRESETS = [
  {
    id: 'cozy',
    labelZh: '治愈种草',
    labelEn: 'Cozy rec',
    zh: '挖到一个超安静的宝藏小网站 TwoNook，不用下载 App，发个链接就能和重要的人一起听窗外细雨、盲答翻牌、同屏涂鸦，也没有断签打卡焦虑：',
    en: 'Found a super quiet gem called TwoNook — no app download, just share a link to listen to rain, flip blind prompts, and doodle together with zero streak guilt:',
  },
  {
    id: 'buddy',
    labelZh: '喊搭子一起',
    labelEn: 'For a buddy',
    zh: '最近摸鱼/自习都在用这个叫 TwoNook 的两人窗台，点开链接 3 秒就能一起听雨写纸条、玩免打字默契二选一，超解压：',
    en: 'Been using this cozy 2-person windowsill called TwoNook for focus breaks — tap a link to share rain sounds, quick-pick cards, or Tic-Tac-Toe:',
  },
  {
    id: 'short',
    labelZh: '极简短句',
    labelEn: 'Short',
    zh: '安利一个免下载的两人安静角落，可以一起听雨、盲答翻牌、封慢递信 👉',
    en: 'A quiet zero-download web sanctuary for two — rain sounds, blind flips & time capsules 👉',
  },
];

function isWeChatBrowser(): boolean {
  return typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent);
}

export function ShareSiteModal({ lang, onClose }: ShareSiteModalProps) {
  const siteUrl = typeof window !== 'undefined' ? window.location.origin : 'https://twonook.com';
  const saved = loadGlobalProfile();
  const [tab, setTab] = useState<'text' | 'poster'>('text');
  const [presetId, setPresetId] = useState<string>('cozy');
  const [copyText, setCopyText] = useState<string>(() =>
    lang === 'zh' ? SITE_SHARE_PRESETS[0].zh : SITE_SHARE_PRESETS[0].en
  );
  const [copiedFull, setCopiedFull] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const [poster, setPoster] = useState<ExportedPolaroid | null>(null);
  const [posterLoading, setPosterLoading] = useState(false);
  const [savedPoster, setSavedPoster] = useState(false);

  const inWeChat = isWeChatBrowser();
  const fullMessage = `${copyText.trim()}\n${siteUrl}`;

  useEffect(() => {
    if (tab !== 'poster') return;
    let active = true;
    setPosterLoading(true);
    void generateInviteCard({
      lang,
      nickname: saved?.nickname || 'TwoNook',
      avatar: saved?.avatar || 'cat',
      roomId: 'twonook',
      url: siteUrl,
      message:
        lang === 'zh'
          ? '免下载 3 秒开一扇两个人的安静窗台：同听细雨、默契翻牌、同屏涂鸦、封一封慢递信。'
          : 'A quiet web nook for two — synced rain, blind prompt flips, live doodle pad & time capsules.',
      hasPasscode: false,
    }).then((res) => {
      if (!active) return;
      setPoster(res);
      setPosterLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tab, lang, siteUrl, saved?.nickname, saved?.avatar]);

  const handleSelectPreset = (id: string) => {
    const found = SITE_SHARE_PRESETS.find((p) => p.id === id) ?? SITE_SHARE_PRESETS[0];
    setPresetId(found.id);
    setCopyText(lang === 'zh' ? found.zh : found.en);
    setManualCopy(false);
  };

  const handleCopyFull = async () => {
    try {
      await navigator.clipboard.writeText(fullMessage);
      setCopiedFull(true);
      setManualCopy(false);
      triggerHaptic(14);
      window.setTimeout(() => setCopiedFull(false), 2400);
    } catch {
      setManualCopy(true);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(siteUrl);
      setCopiedUrl(true);
      triggerHaptic(12);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      setManualCopy(true);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: t(lang, 'TwoNook · 两个人的安静角落', 'TwoNook · A quiet nook for two'),
        text: copyText.trim(),
        url: siteUrl,
      });
    } catch {
      // user cancelled
    }
  };

  const handleDownloadPoster = () => {
    if (!poster) return;
    const a = document.createElement('a');
    a.href = poster.dataUrl;
    a.download = `twonook-share-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setSavedPoster(true);
    window.setTimeout(() => setSavedPoster(false), 2200);
  };

  const supportsNativeShare =
    !inWeChat && typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <ModalDialog
      lang={lang}
      title={t(lang, '把 TwoNook 分享给朋友', 'Share TwoNook with friends')}
      subtitle={t(
        lang,
        '免下载免注册，发一段自然种草文案或一张二维码海报给微信好友、朋友圈或小红书',
        'Share a cozy note or scannable poster — friends can try it in 3 seconds'
      )}
      onClose={onClose}
    >
      <div
        role="tablist"
        aria-label={t(lang, '分享方式', 'Share format')}
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl"
        style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'text'}
          onClick={() => setTab('text')}
          className="min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: tab === 'text' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'text' ? 'var(--ink)' : 'var(--ink-soft)',
          }}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          {t(lang, '安利文案 + 链接', 'Copy note & link')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'poster'}
          onClick={() => setTab('poster')}
          className="min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: tab === 'poster' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'poster' ? 'var(--ink)' : 'var(--ink-soft)',
          }}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          {t(lang, '二维码安利海报', 'QR Share Poster')}
        </button>
      </div>

      {tab === 'text' ? (
        <div className="space-y-3.5">
          <div className="flex flex-wrap gap-1.5">
            {SITE_SHARE_PRESETS.map((p) => {
              const active = presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectPreset(p.id)}
                  className="min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                    color: active ? 'var(--terracotta)' : 'var(--ink-soft)',
                    border: `1px solid ${active ? 'var(--terracotta)' : 'var(--border-warm)'}`,
                  }}
                >
                  {t(lang, p.labelZh, p.labelEn)}
                </button>
              );
            })}
          </div>

          <textarea
            rows={3}
            maxLength={220}
            value={copyText}
            onChange={(e) => setCopyText(e.target.value)}
            className="w-full p-3 rounded-2xl text-base sm:text-sm leading-relaxed resize-none"
            style={{
              backgroundColor: 'var(--bg-muted)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          />

          <div
            className="rounded-xl px-3 py-2 text-xs font-mono truncate"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--sage)' }}
          >
            {siteUrl}
          </div>

          <button
            type="button"
            onClick={handleCopyFull}
            className="w-full min-h-[48px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99]"
            style={{
              backgroundColor: copiedFull ? 'var(--sage-fill)' : 'var(--terracotta-fill)',
              color: copiedFull ? 'var(--on-sage)' : 'var(--on-terracotta)',
            }}
          >
            {copiedFull ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedFull
              ? t(lang, '已复制安利文案，去微信/朋友圈粘贴吧 ✓', 'Copied! Ready to paste ✓')
              : t(lang, '一键复制安利文案 + 网址', 'Copy recommendation + link')}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: copiedUrl ? 'var(--sage)' : 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              {copiedUrl ? t(lang, '网址已复制 ✓', 'URL copied ✓') : t(lang, '只复制网址', 'Copy URL only')}
            </button>

            {supportsNativeShare ? (
              <button
                type="button"
                onClick={handleNativeShare}
                className="min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--sage-soft)',
                  color: 'var(--sage)',
                  border: '1px solid var(--sage)',
                }}
              >
                <Share2 className="w-3.5 h-3.5" />
                {t(lang, '调用系统转发', 'Share sheet')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTab('poster')}
                className="min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--sage-soft)',
                  color: 'var(--sage)',
                  border: '1px solid var(--sage)',
                }}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                {t(lang, '生成二维码海报', 'Make QR poster')}
              </button>
            )}
          </div>

          {manualCopy && (
            <textarea
              readOnly
              rows={3}
              value={fullMessage}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full p-2.5 rounded-xl text-xs"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div
            className="rounded-2xl overflow-hidden flex items-center justify-center min-h-[260px]"
            style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
          >
            {posterLoading || !poster ? (
              <span className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                {t(lang, '正在手绘 TwoNook 专属二维码海报…', 'Crafting your QR share poster...')}
              </span>
            ) : (
              <img
                src={poster.dataUrl}
                alt={t(lang, 'TwoNook 二维码安利海报', 'TwoNook QR share poster')}
                className="w-full h-auto block max-h-[54vh] object-contain"
              />
            )}
          </div>

          {inWeChat ? (
            <p
              className="text-xs text-center px-3 py-2.5 rounded-xl leading-relaxed"
              style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
            >
              {t(
                lang,
                '长按上方海报 →「保存图片」或「发送给朋友」，扫码 3 秒直达 TwoNook',
                'Long-press the poster to save or forward to a friend'
              )}
            </p>
          ) : (
            <button
              type="button"
              disabled={!poster}
              onClick={handleDownloadPoster}
              className="w-full min-h-[46px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              {savedPoster ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              {savedPoster ? t(lang, '已保存高清海报 ✓', 'Poster saved ✓') : t(lang, '保存高清二维码海报', 'Download HD QR poster')}
            </button>
          )}
        </div>
      )}
    </ModalDialog>
  );
}
