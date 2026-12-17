import { useMemo, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import type { ExportedPolaroid } from '@web/lib/polaroidExport';
import { Check, Download, Share2 } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface PolaroidPreviewModalProps {
  lang: Lang;
  polaroid: ExportedPolaroid;
  onClose: () => void;
}

export function PolaroidPreviewModal({ lang, polaroid, onClose }: PolaroidPreviewModalProps) {
  const [downloaded, setDownloaded] = useState(false);
  const [sharing, setSharing] = useState(false);

  const isWeChat = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /MicroMessenger/i.test(navigator.userAgent);
  }, []);

  const canNativeShare = useMemo(() => {
    if (polaroid.privateSaveOnly || isWeChat || typeof navigator === 'undefined') return false;
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const probe = new File([''], 'probe.png', { type: 'image/png' });
      return navigator.canShare({ files: [probe] });
    } catch {
      return false;
    }
  }, [isWeChat, polaroid.privateSaveOnly]);

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = polaroid.dataUrl;
    a.download = polaroid.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2000);
  };

  const handleNativeShare = async () => {
    if (polaroid.privateSaveOnly) return;
    setSharing(true);
    try {
      const res = await fetch(polaroid.dataUrl);
      const blob = await res.blob();
      const file = new File([blob], polaroid.filename, { type: 'image/png' });
      await navigator.share({
        title: polaroid.title,
        text: t(lang, '来自我们的 TwoNook 安静角落 · twonook.com', 'From our TwoNook · twonook.com'),
        files: [file],
      });
    } catch {
      // User cancelled share sheet
    } finally {
      setSharing(false);
    }
  };

  return (
    <ModalDialog
      lang={lang}
      title={polaroid.title}
      subtitle={
        polaroid.privateSaveOnly
          ? t(lang, '这张卡能用来找回座位。请长按图片保存到私人相册，切勿转发。', 'This card can restore access. Long-press to save it privately. Do not share it.')
          : isWeChat
          ? t(lang, '长按下方拍立得即可保存到相册，或直接转发微信好友', 'Long-press the image below to save to Photos or forward in WeChat')
          : t(lang, '手机可直接长按图片保存，或点击下方按钮保存分享', 'Long-press on mobile or use the buttons below to save & share')
      }
      maxWidthClass="max-w-sm"
      onClose={onClose}
    >
      <div
        className="rounded-2xl overflow-hidden shadow-md"
        style={{ border: '1px solid var(--border-warm)' }}
      >
        <img
          src={polaroid.dataUrl}
          alt={polaroid.title}
          className="w-full h-auto block select-auto"
        />
      </div>

      {isWeChat ? (
        <div
          className="rounded-2xl px-4 py-3 text-center text-xs font-semibold"
          style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
        >
          {polaroid.privateSaveOnly ? t(lang, '长按图片，选择「保存到手机」', 'Long-press and choose Save Image') : t(lang, '↑ 长按上方图片「保存到手机」或「发送给朋友」', '↑ Long-press the image above to save or forward')}
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          {canNativeShare && (
            <button
              type="button"
              disabled={sharing}
              onClick={handleNativeShare}
              className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full text-sm font-semibold cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
            >
              <Share2 className="w-4 h-4" />
              {t(lang, '分享图片', 'Share')}
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full text-sm font-semibold cursor-pointer transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            {downloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            {downloaded ? t(lang, '已请求下载', 'Download requested') : t(lang, '保存原图', 'Save image')}
          </button>
        </div>
      )}
    </ModalDialog>
  );
}
