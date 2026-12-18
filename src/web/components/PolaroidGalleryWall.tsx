import { useEffect, useMemo, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomMember, WallNote } from '@shared/protocol';
import {
  generateDoodlePostcard,
  generateGomokuTrophyPolaroid,
  type ExportedPolaroid,
} from '@web/lib/polaroidExport';
import { Award, Download, Loader2, Trash2 } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

interface PolaroidGalleryWallProps {
  lang: Lang;
  isDark: boolean;
  roomId: string;
  selfId: string;
  seatToken?: string;
  wallNotes: WallNote[];
  wallNoteTotalCount?: number;
  wallVersion?: number;
  members: RoomMember[];
  unlockedStageCount: number;
  totalStageCount: number;
  onDeleteNote?: (noteId: string) => void;
  onOpenPolaroid: (card: ExportedPolaroid) => void;
  onOpenKeepsakes: () => void;
  onOpenCanvas: () => void;
}

const GOMOKU_SIZE = 11;

function MiniGomokuBoardSvg({
  board,
  winningLine,
}: {
  board: number[];
  winningLine: number[];
}) {
  const winSet = new Set(winningLine);
  const pad = 10;
  const span = 100;
  const step = span / (GOMOKU_SIZE - 1);
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-full aspect-square rounded-xl"
      style={{ backgroundColor: '#EFE4CE', border: '1px solid rgba(191,143,62,0.35)' }}
      aria-hidden="true"
    >
      {Array.from({ length: GOMOKU_SIZE }, (_, i) => {
        const pos = pad + i * step;
        return (
          <g key={i} stroke="#B8A280" strokeWidth="0.7">
            <line x1={pad} y1={pos} x2={pad + span} y2={pos} />
            <line x1={pos} y1={pad} x2={pos} y2={pad + span} />
          </g>
        );
      })}
      {board.map((cell, idx) => {
        if (cell !== 1 && cell !== 2) return null;
        const r = Math.floor(idx / GOMOKU_SIZE);
        const c = idx % GOMOKU_SIZE;
        const cx = pad + c * step;
        const cy = pad + r * step;
        const isWin = winSet.has(idx);
        return (
          <g key={idx}>
            <circle
              cx={cx}
              cy={cy}
              r={step * 0.4}
              fill={cell === 1 ? '#2C2F2D' : '#FCF9F2'}
              stroke={isWin ? '#D48464' : cell === 1 ? '#1E201F' : '#AFA494'}
              strokeWidth={isWin ? 1.5 : 0.7}
            />
          </g>
        );
      })}
    </svg>
  );
}

function MiniDoodleSvg({ note, isDark }: { note: WallNote; isDark: boolean }) {
  const bg = isDark ? '#252926' : '#FCF9F2';
  return (
    <svg
      viewBox="0 0 160 120"
      className="w-full aspect-[4/3] rounded-xl"
      style={{ backgroundColor: bg, border: '1px solid var(--border-warm)' }}
      aria-hidden="true"
    >
      {note.strokes.map((stroke) => {
        if (!stroke.points.length) return null;
        const d = stroke.points
          .map((pt, i) => `${i === 0 ? 'M' : 'L'}${(pt.x * 160).toFixed(1)} ${(pt.y * 120).toFixed(1)}`)
          .join(' ');
        return (
          <path
            key={stroke.id}
            d={d}
            fill="none"
            stroke={stroke.isEraser ? bg : stroke.color}
            strokeWidth={Math.max(1.2, stroke.width * 0.45)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

export function PolaroidGalleryWall({
  lang,
  isDark,
  roomId,
  selfId,
  seatToken,
  wallNotes,
  wallNoteTotalCount,
  wallVersion,
  members,
  unlockedStageCount,
  totalStageCount,
  onDeleteNote,
  onOpenPolaroid,
  onOpenKeepsakes,
  onOpenCanvas,
}: PolaroidGalleryWallProps) {
  const [filter, setFilter] = useState<'all' | 'trophy' | 'doodle'>('all');
  const [archive, setArchive] = useState<{ key: string; notes: WallNote[] }>({ key: '', notes: [] });
  const [depth, setDepth] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const totalSaved = wallNoteTotalCount ?? wallNotes.length;
  const oldest = wallNotes[wallNotes.length - 1];
  const before = oldest?.createdAt;
  const beforeId = oldest?.id;
  const archiveKey = [roomId, selfId, wallVersion, totalSaved, beforeId].join(':');
  const allNotes = useMemo(() => {
    if (archive.key !== archiveKey) return wallNotes;
    const byId = new Map(wallNotes.map((n) => [n.id, n]));
    for (const note of archive.notes) byId.set(note.id, note);
    return Array.from(byId.values());
  }, [archive, archiveKey, wallNotes]);
  const remainingCount = Math.max(0, totalSaved - allNotes.length);
  const hasMore = remainingCount > 0;
  const target = Math.min(depth, Math.max(0, totalSaved - wallNotes.length));

  // Only the archive cursor and version invalidate old pages, never an unrelated snapshot.
  // Append in server order, rebuilding the visible range when the wall changes.
  useEffect(() => {
    const existing = archive.key === archiveKey ? archive.notes : [];
    if (!target || !beforeId || existing.length >= target) {
      setLoadingMore(false);
      setLoadError(false);
      return;
    }
    const controller = new AbortController();
    const cursor = existing[existing.length - 1];
    const qs = new URLSearchParams({
      memberId: selfId,
      limit: String(Math.min(target - existing.length, 20)),
      before: String(cursor?.createdAt ?? before),
      beforeId: cursor?.id ?? beforeId,
    });
    setLoadingMore(true);
    setLoadError(false);
    let stale = false;
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    void (async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/wall-notes?${qs}`, {
          headers: { 'X-Seat-Token': seatToken ?? '' },
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const data = await res.json() as { ok: boolean; notes: WallNote[]; wallVersion?: number };
        if (!data.ok || !Array.isArray(data.notes) || !data.notes.length ||
            data.wallVersion !== wallVersion) throw Error();
        if (!stale) setArchive({ key: archiveKey, notes: [...existing, ...data.notes] });
      } catch {
        if (!stale) {
          setLoadError(true);
          setLoadingMore(false);
        }
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    return () => {
      stale = true;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [archive, archiveKey, target, roomId, selfId, seatToken, before, beforeId, wallVersion, attempt]);

  const trophyCount = allNotes.filter((n) => n.trophy?.kind === 'gomoku').length;
  const doodleCount = allNotes.length - trophyCount;

  const visible = allNotes.filter((n) => {
    if (filter === 'trophy') return n.trophy?.kind === 'gomoku';
    if (filter === 'doodle') return n.trophy?.kind !== 'gomoku';
    return true;
  });

  const handleLoadMore = () => {
    if (loadError) setAttempt((n) => n + 1);
    else setDepth((n) => n + 20);
  };

  const handleConfirmDelete = (noteId: string) => {
    setConfirmDeleteId(null);
    onDeleteNote?.(noteId);
  };

  const exportNote = (note: WallNote) => {
    if (note.trophy?.kind === 'gomoku') {
      const out = generateGomokuTrophyPolaroid({
        lang,
        winnerName: note.trophy.winnerName,
        medalEmoji: note.trophy.medalEmoji,
        prizeTitle: t(lang, note.trophy.prizeZh, note.trophy.prizeEn),
        winNumber: note.trophy.winNumber,
        scoreText: note.trophy.scoreText,
        board: note.trophy.board,
        winningLine: note.trophy.winningLine,
        createdAt: note.createdAt,
      });
      if (out) onOpenPolaroid(out);
      return;
    }
    const coAuthorIds = Array.from(new Set(note.strokes.map((s) => s.authorId)));
    const coAuthors = coAuthorIds
      .map((id) => members.find((m) => m.id === id)?.nickname)
      .filter((name): name is string => Boolean(name));
    const out = generateDoodlePostcard({
      lang,
      strokes: note.strokes,
      template: note.template,
      caption: note.caption,
      authors: coAuthors.length > 0 ? coAuthors : [note.authorName],
      createdAt: note.createdAt,
    });
    if (out) onOpenPolaroid(out);
  };

  return (
    <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 shrink-0" style={{ color: 'var(--terracotta)' }} />
          <div>
            <h3 className="font-serif-editorial text-base font-semibold">
              {t(lang, '拍立得纪念墙 · 奖牌与画作', 'Polaroid Wall · Medals & Sketches')}
            </h3>
            <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                `共保留 ${totalSaved} 件五子棋奖牌与画作（随角落 90 天静默周期保存，点任意一张可导出 3:4 高清原图）`,
                `${totalSaved} saved Gomoku medals & sketches (kept with your nook’s 90-day quiet window — tap any card to export 3:4 PNG)`
              )}
            </p>
          </div>
        </div>
        <span className="text-xs shrink-0" style={{ color: 'var(--ink-faint)' }}>
          {unlockedStageCount}/{totalStageCount} {t(lang, '件窗台小物', 'items')}
        </span>
      </div>

      {(filter !== 'all' || (trophyCount > 0 && doodleCount > 0)) && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', zh: `全部 (${allNotes.length})`, en: `All (${allNotes.length})` },
              { id: 'trophy', zh: `🏅 五子棋奖牌 (${trophyCount})`, en: `🏅 Medals (${trophyCount})` },
              { id: 'doodle', zh: `🎨 涂鸦画作 (${doodleCount})`, en: `🎨 Sketches (${doodleCount})` },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className="min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-muted)',
                  color: active ? 'var(--sage)' : 'var(--ink-soft)',
                }}
              >
                {t(lang, item.zh, item.en)}
              </button>
            );
          })}
        </div>
      )}

      {visible.length > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {visible.map((note) => {
            const isTrophy = note.trophy?.kind === 'gomoku';
            return (
              <article
                key={note.id}
                className="rounded-2xl p-2.5 flex flex-col gap-2"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  border: `1px solid ${isTrophy ? 'rgba(191,143,62,0.45)' : 'var(--border-warm)'}`,
                }}
              >
                <button
                  type="button"
                  onClick={() => exportNote(note)}
                  className="text-left space-y-2 cursor-pointer transition-transform active:scale-[0.98]"
                >
                  {isTrophy && note.trophy ? (
                    <div className="space-y-1.5">
                      <MiniGomokuBoardSvg
                        board={note.trophy.board}
                        winningLine={note.trophy.winningLine}
                      />
                      <div className="text-xs font-semibold leading-snug line-clamp-2">
                        {note.trophy.medalEmoji} {t(lang, note.trophy.prizeZh, note.trophy.prizeEn)}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                        {t(lang, `胜者：${note.trophy.winnerName} · ${note.trophy.scoreText}`, `${note.trophy.winnerName} · ${note.trophy.scoreText}`)}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <MiniDoodleSvg note={note} isDark={isDark} />
                      <div className="text-xs font-medium leading-snug line-clamp-2">
                        {note.caption || t(lang, `${note.authorName} 的画作`, `${note.authorName}'s sketch`)}
                      </div>
                    </div>
                  )}
                </button>

                <div className="mt-auto pt-1 flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <AvatarIcon avatar={note.authorAvatar} size={18} />
                    <span className="text-[11px] truncate" style={{ color: 'var(--ink-faint)' }}>
                      {new Date(note.createdAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onDeleteNote &&
                      (confirmDeleteId === note.id ? (
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(note.id)}
                          className="min-h-[30px] px-2 rounded-lg text-[11px] font-semibold cursor-pointer"
                          style={{ backgroundColor: 'var(--terracotta)', color: '#fff' }}
                        >
                          {t(lang, '确认删', 'Delete')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={t(lang, '删除此纪念作品', 'Delete saved work')}
                          onClick={() => setConfirmDeleteId(note.id)}
                          className="inline-flex items-center justify-center w-[30px] h-[30px] rounded-lg cursor-pointer"
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-faint)' }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      ))}
                    <button
                      type="button"
                      onClick={() => exportNote(note)}
                      className="inline-flex items-center gap-1 min-h-[30px] px-2 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0"
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
                    >
                      <Download className="w-3 h-3" />
                      <span>{t(lang, '拍立得', 'Card')}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
          {t(
            lang,
            `窗台已自然长出 ${unlockedStageCount}/${totalStageCount} 件小物；在「一起玩」钉上画作或赢下五子棋后，奖状与拍立得都会自动珍藏在这里。`,
            `${unlockedStageCount}/${totalStageCount} sill keepsakes grown. Pinned drawings & Gomoku medals will automatically appear here as Polaroids.`
          )}
        </p>
      )}

      {hasMore && (
        <div className="space-y-1.5">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void handleLoadMore()}
            className="w-full min-h-[42px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--bg-muted)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          >
            {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {loadingMore
              ? t(lang, '正在翻找更早的纪念作品…', 'Loading earlier keepsakes…')
              : remainingCount > 0
              ? t(lang, `加载更早的纪念作品（还有 ${remainingCount} 张）`, `Load earlier keepsakes (${remainingCount} more)`)
              : t(lang, '加载更早的纪念作品', 'Load earlier keepsakes')}
          </button>
          {loadError && (
            <p role="alert" className="text-[11px] text-center" style={{ color: 'var(--terracotta)' }}>
              {t(lang, '加载历史作品失败，点击上方按钮可重试。', 'Could not load earlier works — tap above to retry.')}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenKeepsakes}
          className="min-h-[42px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
        >
          {t(lang, '窗台标本馆', 'Sill Keepsakes')}
        </button>
        <button
          type="button"
          onClick={onOpenCanvas}
          className="min-h-[42px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)' }}
        >
          {t(lang, '去画板 / 五子棋', 'Open Canvas & Gomoku')}
        </button>
      </div>
    </section>
  );
}
