import { useMemo, useState } from 'react';
import { buildInviteMessage, MOODS, NUDGES, t } from '@shared/i18n';
import { isSession } from '@shared/personalKey';
import type { Lang, RoomMetaResponse } from '@shared/protocol';
import {
  syncCloudVault,
  loadRoomProfile,
  loadRoomSeenState,
  triggerHaptic,
  type RecentRoom,
} from '@web/lib/storage';
import {
  ArrowRight,
  Check,
  Cloud,
  RefreshCw,
  Share2,
  UserPlus,
  X,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

export type NookFilterId = 'all' | 'followup' | 'online' | 'pending';

export interface EvaluatedNook {
  room: RecentRoom;
  meta: RoomMetaResponse | undefined;
  isCurrent: boolean;
  expired: boolean;
  partnerJoined: boolean;
  partnerOnline: boolean;
  partnerJustActive: boolean;
  hasNewWhisper: boolean;
  hasNewVoice: boolean;
  hasNewPhoto: boolean;
  hasNewNudge: boolean;
  promptWaitingOnMe: boolean;
  capsuleNeedsAttention: boolean;
  needsFollowUp: boolean;
  priority: number;
  lastTouchAt: number;
}

export function evaluateNook(
  room: RecentRoom,
  meta: RoomMetaResponse | undefined,
  currentRoomId?: string
): EvaluatedNook {
  const isCurrent = Boolean(currentRoomId && room.roomId === currentRoomId);
  const expired = Boolean(meta && !meta.exists);
  const partnerJoined = Boolean(meta?.exists && (meta.memberCount ?? 0) >= 2);
  const partnerOnline = Boolean(meta?.exists && meta.partnerOnline);
  const now = Date.now();
  const partnerJustActive = Boolean(
    partnerOnline &&
      meta?.partnerSummary?.lastActiveAt &&
      now - meta.partnerSummary.lastActiveAt < 120_000
  );

  const myMemberId = loadRoomProfile(room.roomId)?.memberId;
  const seen = loadRoomSeenState(room.roomId);

  const hasNewWhisper = Boolean(
    !isCurrent &&
      meta?.exists &&
      meta.latestWhisper &&
      meta.latestWhisper.authorId !== myMemberId &&
      meta.latestWhisper.createdAt > (seen.lastWhisperAt ?? 0)
  );

  const hasNewVoice = Boolean(
    !isCurrent &&
      meta?.exists &&
      meta.latestVoice &&
      meta.latestVoice.authorId !== myMemberId &&
      !meta.latestVoice.listened
  );

  const hasNewPhoto = Boolean(
    !isCurrent &&
      meta?.exists &&
      meta.latestPhoto &&
      meta.latestPhoto.authorId !== myMemberId &&
      meta.latestPhoto.createdAt > (seen.lastPhotoAt ?? 0)
  );

  const hasNewNudge = Boolean(
    !isCurrent &&
      meta?.exists &&
      meta.latestNudge &&
      meta.latestNudge.fromId !== myMemberId &&
      now - meta.latestNudge.createdAt < 24 * 3600 * 1000 &&
      meta.latestNudge.id !== seen.lastNudgeId
  );

  const promptWaitingOnMe = Boolean(!isCurrent && meta?.exists && meta.promptWaitingOnMe);
  const capsuleNeedsAttention = Boolean(!isCurrent && meta?.exists && meta.capsuleNeedsAttention);

  const needsFollowUp = Boolean(
    !expired &&
      (hasNewWhisper || hasNewVoice || hasNewPhoto || hasNewNudge || promptWaitingOnMe || capsuleNeedsAttention)
  );

  let priority = 3;
  if (expired) priority = 5;
  else if (needsFollowUp) priority = 0;
  else if (partnerOnline) priority = 1;
  else if (partnerJoined) priority = 2;
  else priority = 4; // waiting for invite

  const lastTouchAt = Math.max(
    meta?.latestWhisper?.createdAt ?? 0,
    meta?.latestVoice?.createdAt ?? 0,
    meta?.latestPhoto?.createdAt ?? 0,
    meta?.latestNudge?.createdAt ?? 0,
    meta?.partnerSummary?.lastSeenAt ?? 0,
    meta?.lastActivityAt ?? 0,
    room.lastVisitedAt
  );

  return {
    room,
    meta,
    isCurrent,
    expired,
    partnerJoined,
    partnerOnline,
    partnerJustActive,
    hasNewWhisper,
    hasNewVoice,
    hasNewPhoto,
    hasNewNudge,
    promptWaitingOnMe,
    capsuleNeedsAttention,
    needsFollowUp,
    priority,
    lastTouchAt,
  };
}

function formatCompactSeen(lang: Lang, lastSeenAt: number | undefined): string {
  if (!lastSeenAt || lastSeenAt <= 0) return t(lang, '已接受邀请', 'Joined');
  const diffSec = Math.max(0, Math.floor((Date.now() - lastSeenAt) / 1000));
  if (diffSec < 120) return t(lang, '刚刚还在', 'Just here');
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return lang === 'zh' ? `${mins} 分钟前来过` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'zh' ? `${hrs} 小时前来过` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return lang === 'zh' ? `${days} 天前来过` : `${days}d ago`;
  return t(lang, '已接受邀请', 'Joined');
}

interface NookListContentProps {
  lang: Lang;
  rooms: RecentRoom[];
  statuses: Record<string, RoomMetaResponse>;
  loading?: boolean;
  currentRoomId?: string;
  compactHeader?: boolean;
  vaultCode?: string | null;
  onOpenVault?: () => void;
  onSelectRoom: (roomId: string) => void;
  onRemoveRoom: (roomId: string) => void;
  onRefresh?: () => void;
}

export function NookListContent({
  lang,
  rooms,
  statuses,
  loading = false,
  currentRoomId,
  compactHeader = false,
  vaultCode = null,
  onOpenVault,
  onSelectRoom,
  onRemoveRoom,
  onRefresh,
}: NookListContentProps) {
  const [filter, setFilter] = useState<NookFilterId>('all');
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const evaluated = useMemo(() => {
    const list = rooms.map((r) => evaluateNook(r, statuses[r.roomId], currentRoomId));
    return list.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return b.lastTouchAt - a.lastTouchAt;
    });
  }, [rooms, statuses, currentRoomId]);

  const counts = useMemo(() => {
    let followup = 0;
    let online = 0;
    let pending = 0;
    for (const item of evaluated) {
      if (item.needsFollowUp) followup++;
      if (item.partnerOnline) online++;
      if (!item.expired && item.meta?.exists && !item.partnerJoined) pending++;
    }
    return { all: evaluated.length, followup, online, pending };
  }, [evaluated]);

  const visibleItems = useMemo(() => {
    if (filter === 'followup') return evaluated.filter((x) => x.needsFollowUp);
    if (filter === 'online') return evaluated.filter((x) => x.partnerOnline);
    if (filter === 'pending') return evaluated.filter((x) => !x.expired && x.meta?.exists && !x.partnerJoined);
    return evaluated;
  }, [evaluated, filter]);

  const handleCopyInvite = async (room: RecentRoom, meta: RoomMetaResponse | undefined, e: React.MouseEvent) => {
    e.stopPropagation();
    const myName = loadRoomProfile(room.roomId)?.nickname || (lang === 'zh' ? '我' : 'Someone');
    const url = `${window.location.origin}/r/${room.roomId}`;
    const text = buildInviteMessage(lang, myName, url, Boolean(meta?.hasPasscode));
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(12);
      setCopiedInviteId(room.roomId);
      window.setTimeout(() => {
        setCopiedInviteId((curr) => (curr === room.roomId ? null : curr));
      }, 2200);
    } catch {
      // Fallback: enter room where full share modal is available
      onSelectRoom(room.roomId);
    }
  };

  const [removing, setRemoving] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);

  const removeEntry = async (roomId: string, cloud: boolean) => {
    setRemoveFailed(false);
    if (cloud && vaultCode) {
      setRemoving(true);
      try {
        const result = await syncCloudVault(vaultCode, { removeRoomId: roomId });
        if (!result.ok) throw new Error('Removal unconfirmed');
      } catch {
        setRemoveFailed(true);
        return;
      } finally {
        setRemoving(false);
      }
    }
    setConfirmDeleteId(null);
    onRemoveRoom(roomId);
  };

  const showFilters = evaluated.length >= 2;

  return (
    <div className="space-y-2.5">
      {/* Header Summary + Refresh */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 min-w-0">
          {!compactHeader && (
            <span className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '我的 1 对 1 角落', 'My 1-on-1 Nooks')}
            </span>
          )}
          {counts.followup > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
            >
              ● {t(lang, `${counts.followup} 个待跟进`, `${counts.followup} to reply`)}
            </span>
          )}
          {counts.online > 0 && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
            >
              {t(lang, `${counts.online} 人在线`, `${counts.online} online`)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenVault && (
            <button
              type="button"
              onClick={onOpenVault}
              className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: vaultCode ? 'var(--sage-soft)' : 'var(--terracotta-soft)',
                color: vaultCode ? 'var(--sage)' : 'var(--terracotta)',
              }}
            >
              <Cloud className="w-3 h-3" />
              <span>{isSession(vaultCode) ? t(lang, '个人钥匙', 'My key') : vaultCode ? t(lang, '云端已绑定', 'Linked') : t(lang, '设置个人钥匙', 'Set up my key')}</span>
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label={t(lang, '刷新全部角落状态', 'Refresh nook statuses')}
              className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-full text-[11px] font-medium cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>{t(lang, '刷新', 'Refresh')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Filter Chips when managing multiple conversations */}
      {showFilters && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', zh: `全部 (${counts.all})`, en: `All (${counts.all})` },
              { id: 'followup', zh: `待跟进 (${counts.followup})`, en: `To reply (${counts.followup})` },
              { id: 'online', zh: `在线 (${counts.online})`, en: `Online (${counts.online})` },
              { id: 'pending', zh: `待接受 (${counts.pending})`, en: `Invited (${counts.pending})` },
            ] as const
          ).map((chip) => {
            const active = filter === chip.id;
            const highlight = chip.id === 'followup' && counts.followup > 0 && !active;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.id)}
                className="min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active
                    ? 'var(--sage-fill)'
                    : highlight
                    ? 'var(--terracotta-soft)'
                    : 'var(--bg-muted)',
                  color: active
                    ? 'var(--on-sage)'
                    : highlight
                    ? 'var(--terracotta)'
                    : 'var(--ink-soft)',
                }}
              >
                {t(lang, chip.zh, chip.en)}
              </button>
            );
          })}
        </div>
      )}

      {/* Filtered Nook Cards */}
      {visibleItems.length === 0 ? (
        <div
          className="rounded-2xl p-4 text-center text-xs"
          style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
        >
          {filter === 'followup'
            ? t(lang, '太棒了，所有角落的新动态都已及时回应 ✓', 'All caught up — no pending replies ✓')
            : filter === 'online'
            ? t(lang, '此刻暂时没有对方在线，留盏灯等 TA 来', 'No one is online right now')
            : t(lang, '没有等待接受邀请的角落', 'No pending invitations')}
        </div>
      ) : (
        <div className="space-y-2">
          {visibleItems.map((item) => {
            const { room, meta, isCurrent, expired, partnerJoined, partnerOnline, needsFollowUp } = item;
            const pSum = meta?.partnerSummary ?? null;
            const partnerName = pSum?.nickname || room.partnerName;
            const displayName =
              room.customLabel ||
              (partnerName
                ? t(lang, `与 ${partnerName}`, `With ${partnerName}`)
                : meta?.memberNames && meta.memberNames.length >= 2
                ? meta.memberNames.join(' & ')
                : t(lang, `角落 #${room.roomId}`, `Nook #${room.roomId}`));

            const moodMeta =
              pSum && pSum.mood !== 'none' ? MOODS.find((m) => m.id === pSum.mood) ?? null : null;
            const nudgeMeta =
              item.hasNewNudge && meta?.latestNudge
                ? NUDGES.find((n) => n.id === meta.latestNudge!.nudgeId) ?? null
                : null;

            // Build the single clearest actionable preview line for quick follow-up
            let contextLine = '';
            let contextUrgent = false;
            if (!meta) {
              contextLine = loading ? t(lang, '正在获取状态…', 'Checking status...') : `#${room.roomId}`;
            } else if (expired) {
              contextLine = t(lang, '已超过 90 天静默期清理', 'Expired after 90 quiet days');
            } else if (item.hasNewWhisper && meta.latestWhisper) {
              const snippet = meta.latestWhisper.text?.trim();
              contextLine = snippet
                ? `💌 "${snippet}"`
                : t(lang, '💌 给你留了张新窗台纸条', '💌 Left you a new sill note');
              contextUrgent = true;
            } else if (item.hasNewVoice && meta.latestVoice) {
              contextLine = t(
                lang,
                `🎙️ 在留声机留了一段 ${meta.latestVoice.durationSec} 秒语音`,
                `🎙️ Left a ${meta.latestVoice.durationSec}s voice vinyl`
              );
              contextUrgent = true;
            } else if (item.hasNewPhoto && meta.latestPhoto) {
              const cap = meta.latestPhoto.caption?.trim();
              contextLine = cap
                ? t(lang, `📷 窗外新照：“${cap}”`, `📷 Window photo: “${cap}”`)
                : t(lang, '📷 把此刻的窗外摆上了相框', '📷 Pinned a new Outside View photo');
              contextUrgent = true;
            } else if (item.promptWaitingOnMe) {
              contextLine = t(lang, '✨ TA 已锁好盲答题，等你翻牌', '✨ Locked a blind prompt — waiting on you');
              contextUrgent = true;
            } else if (item.hasNewNudge && nudgeMeta) {
              contextLine = t(
                lang,
                `🫶 刚刚轻点了「${nudgeMeta.zh}」`,
                `🫶 Sent you “${nudgeMeta.en}”`
              );
              contextUrgent = true;
            } else if (item.capsuleNeedsAttention) {
              contextLine = t(lang, '✉️ 窗台有新来信或回信，点进查看', '✉️ New letter or reply — tap to open');
              contextUrgent = true;
            } else if (!partnerJoined) {
              contextLine = t(lang, '等待对方接受邀请 · 可一键再发链接', 'Waiting for +1 · tap to copy invite');
            } else if (partnerOnline) {
              const parts: string[] = [];
              if (moodMeta) {
                parts.push(`${moodMeta.emoji} ${t(lang, moodMeta.zh, moodMeta.en)}`);
              } else if (item.partnerJustActive) {
                parts.push(t(lang, '刚刚活跃 · 正在窗台', 'Just active by the window'));
              } else {
                parts.push(t(lang, '此刻正在角落里', 'Online in the nook'));
              }
              if (meta.soundscapeActive) {
                parts.push(t(lang, '开着白噪音', 'ambience on'));
              }
              contextLine = parts.join(' · ');
            } else if (meta.hasPendingPrompt) {
              contextLine = t(lang, '你已锁好盲答题 · 等待对方翻牌', 'Your prompt is locked · waiting for +1');
            } else {
              contextLine = formatCompactSeen(lang, pSum?.lastSeenAt);
            }

            const confirmingDel = confirmDeleteId === room.roomId;
            const copiedInvite = copiedInviteId === room.roomId;
            if (confirmingDel) {
              return (
                <div key={room.roomId} className="rounded-2xl p-3 space-y-2 text-xs" style={{ backgroundColor: 'var(--bg-muted)' }}>
                  <p className="leading-relaxed">
                    {t(lang, `从列表移除「${displayName}」？房间和本机座位仍保留。再次进入会重新加入列表。`,
                      `Remove “${displayName}” from the list? Your local seat and room stay intact. Returning adds it back.`)}
                  </p>
                  {isSession(vaultCode) && <p>{t(lang, '同时移除云端备份会让其他设备退出这个角落。', 'Removing the cloud backup also signs other devices out of this nook.')}</p>}
                  {removeFailed && <p role="alert">{t(lang, '云端移除未确认，请重试。', 'Cloud removal unconfirmed. Please retry.')}</p>}
                  <div className="flex gap-2 items-center flex-wrap font-semibold">
                    <button type="button" disabled={removing} className="min-h-[44px] px-2" onClick={() => setConfirmDeleteId(null)}>
                      {t(lang, '取消', 'Cancel')}
                    </button>
                    <button type="button" disabled={removing} className="min-h-[44px] px-2" onClick={() => void removeEntry(room.roomId, false)}>
                      {t(lang, '仅移除本机列表项', 'Remove locally')}
                    </button>
                    {vaultCode && (
                      <button type="button" disabled={removing} className="min-h-[44px] px-2" style={{color:'var(--terracotta)'}}
                        onClick={() => void removeEntry(room.roomId, true)}>
                        {t(lang, '同时移除云端备份', 'Also remove backup')}
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={room.roomId}
                className="flex items-center gap-2 rounded-2xl p-2.5 transition-colors"
                style={{
                  backgroundColor: isCurrent
                    ? 'var(--sage-soft)'
                    : needsFollowUp
                    ? 'var(--terracotta-soft)'
                    : 'var(--bg-muted)',
                  border: `1px solid ${
                    isCurrent
                      ? 'var(--sage)'
                      : needsFollowUp
                      ? 'var(--terracotta)'
                      : 'var(--border-warm)'
                  }`,
                }}
              >
                <button
                  type="button"
                  disabled={expired}
                  onClick={() => onSelectRoom(room.roomId)}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                >
                  {/* Partner Avatar + Live Presence Dot */}
                  <div className="relative shrink-0">
                    {pSum ? (
                      <>
                        <AvatarIcon avatar={pSum.avatar} size={36} />
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2"
                          style={{
                            backgroundColor: partnerOnline ? '#4D8B66' : '#8E8A82',
                            '--tw-ring-color': isCurrent
                              ? 'var(--sage-soft)'
                              : needsFollowUp
                              ? 'var(--terracotta-soft)'
                              : 'var(--bg-muted)',
                          } as React.CSSProperties}
                        />
                      </>
                    ) : (
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          color: expired ? 'var(--ink-faint)' : 'var(--terracotta)',
                          border: '1px dashed var(--border-warm)',
                        }}
                      >
                        <UserPlus className="w-4 h-4" />
                      </div>
                    )}
                  </div>

                  {/* Name + Status Pill + Actionable Context Preview */}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-sm font-semibold truncate">{displayName}</span>
                      {isCurrent && (
                        <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                      )}
                      {!isCurrent && partnerOnline && (
                        <span
                          className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                        >
                          {t(lang, '在线', 'Online')}
                        </span>
                      )}
                      {!partnerJoined && meta?.exists && (
                        <span
                          className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                        >
                          {t(lang, '待接受', 'Invited')}
                        </span>
                      )}
                    </div>

                    <p
                      className="text-xs truncate"
                      style={{
                        color: contextUrgent ? 'var(--terracotta)' : 'var(--ink-soft)',
                        fontWeight: contextUrgent ? 600 : 400,
                      }}
                    >
                      {contextLine}
                    </p>
                  </div>
                </button>

                {/* Right Quick Action: Re-invite (when waiting) / Follow-up Cue / 2-step Remove */}
                <div className="flex items-center gap-1 shrink-0">
                  {!partnerJoined && meta?.exists && !expired ? (
                    <button
                      type="button"
                      onClick={(e) => handleCopyInvite(room, meta, e)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: copiedInvite ? 'var(--sage-fill)' : 'var(--bg-card)',
                        color: copiedInvite ? 'var(--on-sage)' : 'var(--terracotta)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      {copiedInvite ? <Check className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
                      <span>{copiedInvite ? t(lang, '已复制', 'Copied') : t(lang, '发邀请', 'Invite')}</span>
                    </button>
                  ) : needsFollowUp && !isCurrent ? (
                    <button
                      type="button"
                      onClick={() => onSelectRoom(room.roomId)}
                      className="inline-flex items-center gap-0.5 min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--terracotta-fill)',
                        color: 'var(--on-terracotta)',
                      }}
                    >
                      <span>{t(lang, '去回应', 'Reply')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ) : null}

                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => { setRemoveFailed(false); setConfirmDeleteId(room.roomId); }}
                      aria-label={t(lang, `从列表移除 ${displayName}`, `Remove ${displayName}`)}
                      className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] px-1 pt-0.5 leading-relaxed" style={{ color: 'var(--ink-faint)' }}>
        {t(
          lang,
          '列表按当前浏览器保存（最多 100 个）。如在微信或另一台设备建过角落，点开原邀请链接进一次就会自动收进这里。',
          'Saved per browser (up to 100 nooks). Open any older invite link once on this browser to add it back here.'
        )}
      </p>
    </div>
  );
}
