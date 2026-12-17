import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomMetaResponse } from '@shared/protocol';
import {
  loadRecentRooms,
  loadRoomMemberIdMap,
  loadSeatTokens,
  loadVaultCode,
  removeRecentRoom,
  syncCloudVault,
  type RecentRoom,
} from '@web/lib/storage';
import { ChevronDown, Plus } from 'lucide-react';
import { ModalLoadingFallback } from './ModalLoadingFallback';
import { ModalDialog } from './ModalDialog';
import { evaluateNook, NookListContent } from './NookListContent';

const NookVaultModal = lazy(() =>
  import('./NookVaultModal').then((m) => ({ default: m.NookVaultModal }))
);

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
  const [showVault, setShowVault] = useState(false);
  const [vaultCode, setVaultCode] = useState<string | null>(() => loadVaultCode());
  const [rooms, setRooms] = useState<RecentRoom[]>(() => loadRecentRooms());
  const [statuses, setStatuses] = useState<Record<string, RoomMetaResponse>>({});
  const [loading, setLoading] = useState(false);

  const fetchStatuses = useCallback(async (showSpinner = true, background = false, includeOlder = false) => {
    const recent = loadRecentRooms();
    setRooms(recent);
    if (recent.length === 0) return;

    if (showSpinner) setLoading(true);
    try {
      const roomIds = recent
        .filter(r => !background || r.roomId !== currentRoomId)
        .slice(0, background && !includeOlder ? 5 : 30)
        .map(r => r.roomId);
      if (!roomIds.length) return;
      const res = await fetch('/api/rooms/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomIds,
          memberIds: loadRoomMemberIdMap(roomIds),
          seatTokens: loadSeatTokens(roomIds),
        }),
      });
      const data = (await res.json()) as { rooms?: RoomMetaResponse[] };
      if (Array.isArray(data.rooms)) {
        const map: Record<string, RoomMetaResponse> = {};
        for (const item of data.rooms) {
          map[item.roomId] = item;
        }
        setStatuses(prev => ({ ...prev, ...map }));
      }
    } catch {
      // ignore transient network errors
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [currentRoomId]);

  // Refresh immediately whenever modal opens (and silently pull Cloud Nook Book if linked)
  useEffect(() => {
    if (open) {
      setVaultCode(loadVaultCode());
      const linked = loadVaultCode();
      if (linked) {
        void syncCloudVault(linked)
          .then(result => { if (!result.ok) void fetchStatuses(true); })
          .catch(() => void fetchStatuses(true));
      } else {
        void fetchStatuses(true);
      }
    }
  }, [open, currentRoomId, fetchStatuses]);

  useEffect(() => {
    const onVaultUpdated = () => {
      setVaultCode(loadVaultCode());
      void fetchStatuses(false, !open);
    };
    window.addEventListener('twonook:vault-updated', onVaultUpdated);
    return () => window.removeEventListener('twonook:vault-updated', onVaultUpdated);
  }, [fetchStatuses, open]);

  // Gentle background check after room settles (4.5s delay, then every 30s) so multi-room status
  // polling never competes with initial room join, WS upgrade, or tab prefetch on mobile networks.
  useEffect(() => {
    const recent = loadRecentRooms();
    setRooms(recent);
    if (recent.length < 2) return;

    let round = 0;
    const initialTimer = window.setTimeout(() => {
      if (!document.hidden) {
        void fetchStatuses(false, true, false);
      }
    }, 4500);
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void fetchStatuses(false, true, ++round % 6 === 0);
      }
    }, 30_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [currentRoomId, fetchStatuses]);

  const otherFollowUpCount = useMemo(() => {
    return rooms.filter((r) => {
      if (r.roomId === currentRoomId) return false;
      const ev = evaluateNook(r, statuses[r.roomId], currentRoomId);
      return ev.needsFollowUp;
    }).length;
  }, [rooms, statuses, currentRoomId]);

  const handleRemove = (roomId: string) => {
    removeRecentRoom(roomId);
    setRooms((prev) => prev.filter((r) => r.roomId !== roomId));
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 min-h-[40px] px-3 rounded-xl text-left cursor-pointer transition-colors min-w-0 flex-1 max-w-[230px] sm:max-w-[280px]"
        style={{
          backgroundColor: 'var(--bg-card)',
          border: `1px solid ${otherFollowUpCount > 0 ? 'var(--terracotta)' : 'var(--border-warm)'}`,
        }}
        title={t(lang, '切换不同人的 1 对 1 角落', 'Switch between your 1-on-1 nooks')}
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={
            !isConnected
              ? { backgroundColor: 'var(--amber)' }
              : partnerOnline === null
              ? { backgroundColor: 'var(--amber-soft)', border: '1.5px solid var(--amber)' }
              : partnerOnline === false
              ? { backgroundColor: '#8E8A82' }
              : { backgroundColor: '#4D8B66' }
          }
        />
        <span className="text-sm font-semibold truncate">{currentTitle}</span>
        {otherFollowUpCount > 0 && (
          <span
            className="min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--terracotta-fill)',
              color: 'var(--on-terracotta)',
            }}
            aria-label={t(
              lang,
              `还有 ${otherFollowUpCount} 个角落有待跟进动态`,
              `${otherFollowUpCount} other nooks have updates`
            )}
          >
            {otherFollowUpCount}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-65 ml-auto" />
      </button>

      {open && (
        <ModalDialog
          lang={lang}
          title={t(lang, '我的 1 对 1 角落', 'My 1-on-1 Nooks')}
          subtitle={t(
            lang,
            '自动把「有新留言 / 等你翻牌 / 在线」的角落排在最前，不错过每个人的回应',
            'Sorted by unread notes, pending flips & live presence so you never miss a reply'
          )}
          onClose={() => setOpen(false)}
        >
          <NookListContent
            lang={lang}
            rooms={rooms}
            statuses={statuses}
            loading={loading}
            currentRoomId={currentRoomId}
            compactHeader
            vaultCode={vaultCode}
            onOpenVault={() => setShowVault(true)}
            onSelectRoom={(id) => {
              setOpen(false);
              if (id !== currentRoomId) onSelectRoom(id);
            }}
            onRemoveRoom={handleRemove}
            onRefresh={() => void fetchStatuses(true)}
          />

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

      {showVault && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <NookVaultModal
            lang={lang}
            targetRoomId={currentRoomId}
            onSynced={() => {
              setVaultCode(loadVaultCode());
              void fetchStatuses(true);
            }}
            onClose={() => {
              setVaultCode(loadVaultCode());
              setShowVault(false);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
