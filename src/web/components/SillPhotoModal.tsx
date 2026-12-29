import { useEffect, useId, useRef, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomSnapshot, SillPhotoMeta } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { detectClientEnv, getCameraPermissionGuide } from '@web/lib/mediaPermissions';
import { triggerHaptic } from '@web/lib/storage';
import { Camera, Heart, HelpCircle, ImagePlus, Trash2 } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { ModalDialog } from './ModalDialog';

interface SillPhotoModalProps {
  lang: Lang;
  roomId: string;
  selfId: string;
  seatToken?: string;
  photos: SillPhotoMeta[];
  onUploaded: (snapshot: RoomSnapshot, viewerId: string) => void;
  onToggleLike: (photoId: string, active: boolean) => void;
  onClose: () => void;
}

function formatPhotoDate(lang: Lang, ts: number): string {
  return new Date(ts).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Pure client-side Canvas center-crop (4:3 cozy Polaroid aspect) & compression
 * so real-world sky/coffee/street snapshots stay crisp yet tiny (~45-85 KB).
 */
async function compressImageToPolaroid(file: File): Promise<{ dataBase64: string; mimeType: string; previewUrl: string }> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
      el.src = bitmapUrl;
    });
    const targetW = 640;
    const targetH = 480;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('NO_CANVAS');

    const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const dstRatio = targetW / targetH;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = Math.round(img.naturalHeight * dstRatio);
      sx = Math.round((img.naturalWidth - sw) / 2);
    } else {
      sh = Math.round(img.naturalWidth / dstRatio);
      sy = Math.round((img.naturalHeight - sh) / 2);
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

    // Subtle warm editorial film wash (very gentle)
    ctx.fillStyle = 'rgba(245, 224, 196, 0.06)';
    ctx.fillRect(0, 0, targetW, targetH);

    const mimeType = 'image/jpeg';
    let quality = 0.8;
    let dataUrl = canvas.toDataURL(mimeType, quality);
    while (dataUrl.length > 225_000 && quality > 0.45) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL(mimeType, quality);
    }
    const comma = dataUrl.indexOf(',');
    return {
      dataBase64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
      mimeType,
      previewUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function SillPhotoModal({
  lang,
  roomId,
  selfId,
  seatToken,
  photos,
  onUploaded,
  onToggleLike,
  onClose,
}: SillPhotoModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(photos[0]?.id ?? null);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [retryTick, setRetryTick] = useState(0);
  const [draft, setDraft] = useState<{ dataBase64: string; mimeType: string; previewUrl: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCameraGuide, setShowCameraGuide] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);
  const fetchedIdsRef = useRef<Set<string>>(new Set());
  const createdUrlsRef = useRef<string[]>([]);
  const captionId = useId();
  const cameraGuide = getCameraPermissionGuide(detectClientEnv(), lang);

  const activePhoto = photos.find((p) => p.id === selectedId) ?? photos[0] ?? null;

  useEffect(() => {
    if (!selectedId && photos[0]) setSelectedId(photos[0].id);
  }, [selectedId, photos]);

  // Lazily fetch authenticated photo blobs for displayed Polaroids (never leaks seatToken in URL!)
  useEffect(() => {
    let cancelled = false;
    for (const p of photos) {
      if (fetchedIdsRef.current.has(p.id) || photoUrls[p.id]) continue;
      fetchedIdsRef.current.add(p.id);
      void (async () => {
        try {
          const res = await fetch(
            `/api/rooms/${encodeURIComponent(roomId)}/media/${encodeURIComponent(p.id)}?memberId=${encodeURIComponent(selfId)}`,
            { headers: { 'X-Seat-Token': seatToken ?? '' } }
          );
          if (!res.ok) {
            fetchedIdsRef.current.delete(p.id);
            if (!cancelled) setFailedIds((prev) => ({ ...prev, [p.id]: true }));
            return;
          }
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          if (cancelled) {
            URL.revokeObjectURL(url);
            fetchedIdsRef.current.delete(p.id);
            return;
          }
          createdUrlsRef.current.push(url);
          setFailedIds((prev) => {
            if (!prev[p.id]) return prev;
            const next = { ...prev };
            delete next[p.id];
            return next;
          });
          setPhotoUrls((prev) => ({ ...prev, [p.id]: url }));
        } catch {
          fetchedIdsRef.current.delete(p.id);
          if (!cancelled) setFailedIds((prev) => ({ ...prev, [p.id]: true }));
        }
      })();
    }
    return () => {
      cancelled = true;
    };
  }, [photos, roomId, selfId, seatToken, retryTick]);

  const handleRetryPhoto = (photoId: string) => {
    fetchedIdsRef.current.delete(photoId);
    setFailedIds((prev) => {
      if (!prev[photoId]) return prev;
      const next = { ...prev };
      delete next[photoId];
      return next;
    });
    setRetryTick((n) => n + 1);
  };

  useEffect(() => {
    return () => {
      for (const u of createdUrlsRef.current) URL.revokeObjectURL(u);
      createdUrlsRef.current = [];
    };
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageToPolaroid(file);
      setDraft(compressed);
    } catch {
      setError(t(lang, '这张图片暂时读取失败，换一张照片试试吧', 'Could not read that image — try another photo'));
    }
  };

  const handleUpload = async () => {
    if (!draft || uploading) return;
    setUploading(true);
    setError(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/media/photo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': seatToken ?? '',
        },
        body: JSON.stringify({
          memberId: selfId,
          mimeType: draft.mimeType,
          dataBase64: draft.dataBase64,
          caption: caption.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        id?: string;
        snapshot?: RoomSnapshot;
        selfId?: string;
      };
      if (!res.ok || !data.ok || !data.snapshot) throw new Error('UPLOAD_FAILED');
      triggerHaptic([12, 24, 14]);
      audioEngine.playGentleChime('reveal');
      if (data.id) {
        setPhotoUrls((prev) => ({ ...prev, [data.id!]: draft.previewUrl }));
        fetchedIdsRef.current.add(data.id);
        setSelectedId(data.id);
      }
      onUploaded(data.snapshot, data.selfId ?? selfId);
      setDraft(null);
      setCaption('');
    } catch {
      setError(t(lang, '贴上窗台失败，请检查网络后再试', 'Failed to pin photo to the sill, please retry'));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (photoId: string) => {
    if (deletingId !== photoId) {
      setDeletingId(photoId);
      window.setTimeout(() => setDeletingId((c) => (c === photoId ? null : c)), 2600);
      return;
    }
    setDeletingId(null);
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/media/${encodeURIComponent(photoId)}?memberId=${encodeURIComponent(selfId)}`,
        {
          method: 'DELETE',
          headers: { 'X-Seat-Token': seatToken ?? '' },
        }
      );
      const data = (await res.json()) as { ok?: boolean; snapshot?: RoomSnapshot; selfId?: string };
      if (res.ok && data.ok && data.snapshot) {
        onUploaded(data.snapshot, data.selfId ?? selfId);
      }
    } catch {
      setError(t(lang, '撤下失败，请稍后重试', 'Could not remove photo, please retry'));
    }
  };

  return (
    <ModalDialog
      lang={lang}
      title={
        <span className="inline-flex items-center gap-2">
          <Camera className="w-4 h-4" style={{ color: 'var(--sage)' }} />
          {t(lang, '此刻的窗外 · 实景拍立得', 'Outside My Window · Live Polaroid')}
        </span>
      }
      subtitle={t(
        lang,
        '不发朋友圈，只把眼前的一片天空、一杯热茶或一盏路灯摆在咱俩的窗台上（自动保留最近 4 张）。',
        'Skip social feeds — pin a quiet glimpse of your sky, tea, or streetlamp just for the two of you (keeps latest 4).'
      )}
      onClose={onClose}
    >
      <div className="space-y-4">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
        <input
          ref={albumInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        {/* Draft Upload Preview */}
        {draft ? (
          <div
            className="rounded-2xl p-3.5 space-y-3"
            style={{
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <div className="rounded-xl p-2.5 shadow-sm" style={{ backgroundColor: '#FCF9F4' }}>
              <img
                src={draft.previewUrl}
                alt={t(lang, '待摆上窗台的实景预览', 'Polaroid preview')}
                className="w-full aspect-[4/3] object-cover rounded-lg"
              />
              <p className="text-xs text-center pt-2 font-serif-editorial" style={{ color: '#4A4640' }}>
                {caption.trim() || t(lang, '此刻的窗外', 'Outside my window')}
              </p>
            </div>
            <div>
              <label htmlFor={captionId} className="sr-only">
                {t(lang, '写一句拍立得注脚', 'Polaroid handwritten caption')}
              </label>
              <input
                id={captionId}
                type="text"
                maxLength={48}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={t(lang, '写一句手写注脚（选填：今晚七点的晚霞）', 'Add a tiny caption (e.g. Sunset at 7pm)')}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border-warm)',
                }}
              />
            </div>
            {photos.length >= 4 && <p role="status" className="text-xs">{t(lang, '保存后，最早的一张照片将被替换。', 'Saving will replace the oldest photo.')}</p>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => setDraft(null)}
                className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
              >
                {t(lang, '取消', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => void handleUpload()}
                className="flex-1 min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-55"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {uploading ? t(lang, '正在放进相框…', 'Framing photo...') : t(lang, '摆上窗台相框', 'Pin to Sill Frame')}
              </button>
            </div>
          </div>
        ) : activePhoto ? (
          <div className="space-y-3">
            {/* Polaroid Card Showcase */}
            <div
              className="rounded-2xl p-3 shadow-sm space-y-2.5"
              style={{
                backgroundColor: '#FCF9F4',
                border: '1px solid var(--border-warm)',
              }}
            >
              <div
                className="w-full aspect-[4/3] rounded-xl overflow-hidden flex items-center justify-center"
                style={{ backgroundColor: '#ECE5D8' }}
              >
                {photoUrls[activePhoto.id] ? (
                  <img
                    src={photoUrls[activePhoto.id]}
                    alt={activePhoto.caption || t(lang, '窗台实景拍立得', 'Windowsill Polaroid')}
                    className="w-full h-full object-cover"
                  />
                ) : failedIds[activePhoto.id] ? (
                  <div className="flex flex-col items-center gap-2 px-4 text-center">
                    <span className="text-xs" style={{ color: '#7A7267' }}>
                      {t(lang, '这张照片暂时没加载出来', 'Could not load this photo')}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRetryPhoto(activePhoto.id)}
                      className="min-h-[36px] px-3.5 rounded-full text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                    >
                      {t(lang, '点击重试', 'Retry')}
                    </button>
                  </div>
                ) : (
                  <span className="text-xs" style={{ color: '#7A7267' }}>
                    {t(lang, '正在显影…', 'Developing photo...')}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="min-w-0 flex-1">
                  <p className="font-serif-editorial text-sm font-semibold truncate" style={{ color: '#2B2926' }}>
                    {activePhoto.caption || t(lang, '此刻的窗外', 'Outside my window')}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <AvatarIcon avatar={activePhoto.authorAvatar} size={18} />
                    <span className="text-[11px] font-medium" style={{ color: '#6E685F' }}>
                      {activePhoto.authorName} · {formatPhotoDate(lang, activePhoto.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {activePhoto.authorId !== selfId ? (
                    <button
                      type="button"
                      onClick={() => {
                        const liked = activePhoto.likedBy.includes(selfId);
                        triggerHaptic(10);
                        onToggleLike(activePhoto.id, !liked);
                      }}
                      className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: activePhoto.likedBy.includes(selfId)
                          ? 'rgba(192,122,88,0.16)'
                          : 'rgba(43,41,38,0.06)',
                        color: activePhoto.likedBy.includes(selfId) ? '#C07A58' : '#6E685F',
                      }}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${activePhoto.likedBy.includes(selfId) ? 'fill-current' : ''}`}
                      />
                      <span>
                        {activePhoto.likedBy.includes(selfId)
                          ? t(lang, '已收藏', 'Loved')
                          : t(lang, '喜欢', 'Love')}
                      </span>
                    </button>
                  ) : (
                    <>
                      {activePhoto.likedBy.some((id) => id !== selfId) && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium"
                          style={{ backgroundColor: 'rgba(192,122,88,0.14)', color: '#C07A58' }}
                        >
                          <Heart className="w-3 h-3 fill-current" />
                          {t(lang, 'TA 喜欢', 'Loved')}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDelete(activePhoto.id)}
                        className="min-h-[34px] px-2 rounded-lg text-xs cursor-pointer inline-flex items-center gap-1"
                        style={{
                          color: deletingId === activePhoto.id ? '#C07A58' : '#8A837A',
                        }}
                        aria-label={t(lang, '撤下这张照片', 'Remove this photo')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {deletingId === activePhoto.id && <span>{t(lang, '确认', 'Confirm')}</span>}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Thumbnail Strip (up to 4) */}
            {photos.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {photos.map((p) => {
                  const selected = p.id === activePhoto.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedId(p.id)}
                      className="rounded-xl overflow-hidden aspect-[4/3] cursor-pointer relative transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        border: `2px solid ${selected ? 'var(--sage)' : 'transparent'}`,
                      }}
                    >
                      {photoUrls[p.id] ? (
                        <img src={photoUrls[p.id]} alt={p.caption || p.authorName} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                          {p.authorName.slice(0, 2)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div
            className="rounded-2xl p-6 text-center space-y-2"
            style={{ backgroundColor: 'var(--bg-muted)', border: '1px dashed var(--border-warm)' }}
          >
            <Camera className="w-7 h-7 mx-auto opacity-60" style={{ color: 'var(--sage)' }} />
            <p className="text-sm font-semibold">{t(lang, '相框还是空的', 'The sill frame is empty')}</p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '拍一张此刻窗外的天空、手边的热饮或路边小花，让 TA 看见你眼前的世界。', 'Share a snapshot of your real sky, desk, or evening walk so they see your world right now.')}
            </p>
          </div>
        )}

        {!draft && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[46px] px-3 rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.99]"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span>{t(lang, '直接拍一张', 'Take Photo')}</span>
              </button>
              <button
                type="button"
                onClick={() => albumInputRef.current?.click()}
                className="min-h-[46px] px-3 rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.99]"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <ImagePlus className="w-4 h-4 shrink-0" style={{ color: 'var(--sage)' }} />
                <span>{t(lang, '从相册选一张', 'From Album')}</span>
              </button>
            </div>
            <div className="flex justify-end px-0.5">
              <button
                type="button"
                onClick={() => setShowCameraGuide((v) => !v)}
                aria-expanded={showCameraGuide}
                className="inline-flex items-center gap-1 min-h-[32px] text-xs font-medium cursor-pointer"
                style={{ color: 'var(--ink-faint)' }}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{t(lang, '打不开相机或没权限？', 'Camera permission help?')}</span>
              </button>
            </div>
            {showCameraGuide && (
              <div
                data-testid="camera-permission-guide"
                className="rounded-xl p-3 space-y-1.5 text-xs leading-relaxed"
                style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
              >
                <p className="font-semibold" style={{ color: 'var(--ink)' }}>
                  {cameraGuide.title}
                </p>
                <ol className="space-y-1 list-decimal pl-4" style={{ color: 'var(--ink-soft)' }}>
                  {cameraGuide.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="text-xs px-3 py-2 rounded-xl"
            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
          >
            {error}
          </p>
        )}
      </div>
    </ModalDialog>
  );
}
