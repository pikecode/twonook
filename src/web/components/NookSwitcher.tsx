import { useEffect, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomMetaResponse } from '@shared/protocol';
import {
  loadRecentRooms,
  loadRoomMemberIdMap,
  loadRoomProfile,
  loadRoomSeenState,
  removeRecentRoom,
  type RecentRoom,
} from '@web/lib/storage';
import { Check, ChevronDown, Plus, Sparkles, X } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface NookSwitcherProps {
  lang: Lang;
  currentRoomId: string;
  currentTitle: string;
  isConnected: boolean;
  /** When a 2nd member exists in the room, reflects whether that partner is currently online */
  partnerOnline?: boolean | null;
  onSelectRoom: (roomId: string) => void;
  onCreateNew: () => void;
}

export function NookSwitcher({
  lang,
  currentRoomId,
  currentTitle,
  isConnected,
  partnerOnline = null,
  onSelectRoom,
  onCreateNew,
}: NookSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [rooms, setRooms] = useState<RecentRoom[]>([]);
  const [statuses, setStatuses] = useState<Record<string, RoomMetaResponse>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const recent = loadRecentRooms();
    setRooms(recent);
    if (recent.length === 0) return;

    let active = true;
    setLoading(true);
    const roomIds = recent.map((r) => r.roomId);
    fetch('/api/rooms/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomIds,
        memberIds: loadRoomMemberIdMap(roomIds),
      }),
    })
      .then((r) => r.json() as Promise<{ rooms?: RoomMetaResponse[] }>)
      .then((data) => {
        if (!active || !Array.isArray(data.rooms)) return;
        const map: Record<string, RoomMetaResponse> = {};
        for (const item of data.rooms) {
          map[item.roomId] = item;
        }
        setStatuses(map);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, currentRoomId]);

  const handleRemove = (roomId: string) => {
    removeRecentRoom(roomId);
    setRooms((prev) => prev.filter((r) => r.roomId !== roomId));
  };

  const renderStatusBadge = (room: RecentRoom) => {
    const meta = statuses[room.roomId];
    if (!meta) {
      return (
        <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
          {loading ? '…' : `#${room.roomId}`}
        </span>
      );
    }
    if (!meta.exists) {
      return (
        <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
          {t(lang, '已过期清理', 'Expired')}
        </span>
      );
    }

    const partnerOnline = Boolean(meta.partnerOnline);
    const partnerJoined = (meta.memberCount ?? 1) >= 2;

    if (partnerOnline) {
      return (
        <span
          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
          style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#4D8B66]" />
          {t(lang, '对方在线', 'Online now')}
        </span>
      );
    }

    if (partnerJoined) {
      return (
        <span
          className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
        >
          ✓ {t(lang, '已接受邀请', 'Joined')}
        </span>
      );
    }

    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
        style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
      >
        {t(lang, '等待接受邀请', 'Waiting for invite')}
      </span>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 min-h-[40px] px-3 rounded-xl text-left cursor-pointer transition-colors min-w-0 flex-1 max-w-[230px] sm:max-w-[280px]"
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-warm)',
        }}
        title={t(lang, '切换不同人的 1 对 1 角落', 'Switch between your 1-on-1 nooks')}
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{
            backgroundColor: !isConnected
              ? 'var(--amber)'
              : partnerOnline === false
              ? '#8E8A82'
              : '#4D8B66',
          }}
        />
        <span className="text-sm font-semibold truncate">{currentTitle}</span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-65 ml-auto" />
      </button>

      {open && (
        <ModalDialog
          lang={lang}
          title={t(lang, '我的 1 对 1 角落', 'My 1-on-1 Nooks')}
          subtitle={t(
            lang,
            '每个角落独立陪伴一个人，实时查看对方是否已接受邀请',
            'Each nook is private to one pair — check live invite & online status'
          )}
          onClose={() => setOpen(false)}
        >
          <div className="space-y-2">
            {rooms.map((room) => {
              const isCurrent = room.roomId === currentRoomId;
              const meta = statuses[room.roomId];
              const expired = meta && !meta.exists;
              const myMemberId = loadRoomProfile(room.roomId)?.memberId;
              const seenState = loadRoomSeenState(room.roomId);
              const hasNewWhisper = Boolean(
                !isCurrent &&
                  meta?.exists &&
                  meta.latestWhisper &&
                  meta.latestWhisper.authorId !== myMemberId &&
                  meta.latestWhisper.createdAt > (seenState.lastWhisperAt ?? 0)
              );
              const displayName =
                room.customLabel ||
                (room.partnerName
                  ? t(lang, `与 ${room.partnerName}`, `With ${room.partnerName}`)
                  : meta?.memberNames && meta.memberNames.length >= 2
                  ? meta.memberNames.join(' & ')
                  : t(lang, `角落 #${room.roomId}`, `Nook #${room.roomId}`));

              return (
                <div
                  key={room.roomId}
                  className="flex items-center gap-1.5 rounded-2xl p-2"
                  style={{
                    backgroundColor: isCurrent ? 'var(--sage-soft)' : 'var(--bg-muted)',
                    border: `1px solid ${isCurrent ? 'var(--sage)' : 'var(--border-warm)'}`,
                  }}
                >
                  <button
                    type="button"
                    disabled={Boolean(expired)}
                    onClick={() => {
                      setOpen(false);
                      if (!isCurrent) onSelectRoom(room.roomId);
                    }}
                    className="flex-1 min-w-0 flex items-center justify-between gap-2 px-1.5 py-1 text-left cursor-pointer disabled:opacity-60"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold truncate">{displayName}</span>
                        {isCurrent && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {renderStatusBadge(room)}
                        {meta?.exists && meta.hasPendingPrompt && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            {t(lang, '有待翻牌', 'Prompt waiting')}
                          </span>
                        )}
                        {hasNewWhisper && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                          >
                            ● {t(lang, '有新留言', 'New note')}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRemove(room.roomId)}
                      aria-label={t(lang, `移除 ${displayName}`, `Remove ${displayName}`)}
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onCreateNew();
            }}
            className="w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.99]"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            <Plus className="w-4 h-4" />
            {t(lang, '和另一位朋友新留一个角落', 'Open a new nook for someone else')}
          </button>
        </ModalDialog>
      )}
    </>
  );
}
