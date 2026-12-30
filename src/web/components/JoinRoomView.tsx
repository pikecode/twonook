import { randomAlias } from '@web/lib/aliases';
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AVATARS, t, VIBES } from '@shared/i18n';
import type { AvatarId, Lang, PartnerRejoinPreviewResponse, RoomMetaResponse, VaultSeatStatus, VaultSyncResponse } from '@shared/protocol';
import { SeatReport } from './SeatReport';
import { isSession, personalSeatStatus } from '@shared/personalKey';
import { loadVaultCode, syncCloudVault, createMemberId, createPrivateId, loadGlobalProfile, loadRoomProfile } from '@web/lib/storage';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Cloud,
  Dices,
  Globe,
  KeyRound,
  Lock,
  Moon,
  Pencil,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import { ModalLoadingFallback } from './ModalLoadingFallback';
import { AvatarIcon } from './AvatarIcon';
import { LandingWindowsillHero } from './LandingWindowsillHero';

const NookVaultModal = lazy(() =>
  import('./NookVaultModal').then((m) => ({ default: m.NookVaultModal }))
);

export interface JoinIdentity {
  memberId: string;
  seatToken?: string;
  newSeat?: boolean;
  nickname: string;
  avatar: AvatarId;
  passcode?: string;
  reclaim?: boolean;
  recovery?: { via: 'key' | 'book'; count?: number };
  allowDuplicateName?: boolean;
}

interface JoinRoomViewProps {
  roomId: string;
  lang: Lang;
  isDark: boolean;
  initialError?: string | null;
  rejoinToken?: string | null;
  onDismissRejoin?: () => void;
  carryToken?: string | null;
  onDismissCarry?: () => void;
  manualSeatCode?: boolean;
  skipAutomaticCheck?: boolean;
  initialShowReclaim?: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onBackHome: () => void;
  onConfirmJoin: (identity: JoinIdentity) => void;
}

export function JoinRoomView({
  roomId,
  lang,
  isDark,
  initialError,
  rejoinToken = null,
  onDismissRejoin,
  carryToken = null,
  onDismissCarry,
  manualSeatCode = false,
  skipAutomaticCheck = false,
  initialShowReclaim = false,
  onToggleLang,
  onToggleTheme,
  onBackHome,
  onConfirmJoin,
}: JoinRoomViewProps) {
  const saved = useMemo(() => loadGlobalProfile(), []);
  const [meta, setMeta] = useState<RoomMetaResponse | null>(null);
  const [retry, setRetry] = useState(0);
  const [networkError, setNetworkError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [nickname, setNickname] = useState(saved?.nickname ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(saved?.avatar ?? 'rabbit');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [formError, setFormError] = useState<string | null>(initialError ?? null);
  const [duplicateHostGuard, setDuplicateHostGuard] = useState(false);

  // Strict Verified Seat Reclaim State (4-digit personal seat code OR Cloud Nook Book)
  const [showReclaim, setShowReclaim] = useState(initialShowReclaim);
  const [seatCodeInput, setSeatCodeInput] = useState('');
  const [reclaimPasscode, setReclaimPasscode] = useState('');
  const [reclaiming, setReclaiming] = useState(false);
  const [reclaimError, setReclaimError] = useState<string | null>(null);
  const [restoredBook, setRestoredBook] = useState<{ count: number; status: VaultSeatStatus; states?: VaultSyncResponse['seatStates'] } | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [emergency, setEmergency] = useState(manualSeatCode);
  const checkId = useRef(0);
  const [showVaultModal, setShowVaultModal] = useState(false);

  // Partner 7-day one-time seat-return invite preview & acceptance/approval state
  const [rejoinPreview, setRejoinPreview] = useState<PartnerRejoinPreviewResponse | null>(null);
  const [rejoinLoading, setRejoinLoading] = useState<boolean>(Boolean(rejoinToken));
  const [rejoinAccepting, setRejoinAccepting] = useState(false);
  const [rejoinAcceptError, setRejoinAcceptError] = useState<string | null>(null);
  const [rejoinPendingRequestId, setRejoinPendingRequestId] = useState<string | null>(null);
  const [rejoinRejected, setRejoinRejected] = useState(false);

  // Self cross-browser carry-link auto-exchange state
  const [carryLoading, setCarryLoading] = useState<boolean>(Boolean(carryToken));
  const [carryError, setCarryError] = useState<string | null>(null);

  // Reverse knock-to-rejoin state (partner outside knocks -> member inside approves in 1 tap)
  const [knockNote, setKnockNote] = useState('');
  const [knockSending, setKnockSending] = useState(false);
  const [knockError, setKnockError] = useState<string | null>(null);
  const [knockRejected, setKnockRejected] = useState(false);
  const [knockPending, setKnockPending] = useState<{
    knockId: string;
    secret: string;
    expiresAt: number;
  } | null>(null);

  // Layer 3: Auto-exchange self-carry token (#carry=...) on arrival with 0 extra clicks
  useEffect(() => {
    if (!carryToken) {
      setCarryLoading(false);
      setCarryError(null);
      return;
    }
    let active = true;
    setCarryLoading(true);
    setCarryError(null);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    fetch(`/api/rooms/${encodeURIComponent(roomId)}/carry-accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ token: carryToken }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          code?: string;
          memberId?: string;
          seatToken?: string;
          nickname?: string;
          avatar?: AvatarId;
        };
        if (!active) return;
        if (res.ok && data.ok && data.memberId && data.seatToken && data.nickname) {
          onConfirmJoin({
            memberId: data.memberId,
            seatToken: data.seatToken,
            nickname: data.nickname,
            avatar: data.avatar ?? 'cat',
            reclaim: true,
          });
          return;
        }
        setCarryError(
          data.code === 'RATE_LIMITED'
            ? t(lang, '验证尝试次数过多，请 15 分钟后再试。', 'Too many attempts — please wait 15 minutes.')
            : t(
                lang,
                '这条跨端直达链接已过期或已被使用（5 分钟有效、仅限用一次）。请回到原浏览器重新生成，或直接敲门请房内 TA 放行。',
                'This 5-minute transfer link expired or was already used. Generate a fresh one on your original browser, or knock below.'
              )
        );
        setCarryLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setCarryError(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
        setCarryLoading(false);
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [roomId, carryToken, lang, onConfirmJoin]);

  // Layer 2: Poll every 2s while waiting for the partner inside to approve our knock
  useEffect(() => {
    if (!knockPending) return;
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/knock-poll`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ knockId: knockPending.knockId, secret: knockPending.secret }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          status?: 'pending' | 'approved';
          code?: string;
          memberId?: string;
          seatToken?: string;
          nickname?: string;
          avatar?: AvatarId;
        };
        if (!active) return;
        if (res.ok && data.ok && data.status === 'approved' && data.memberId && data.seatToken && data.nickname) {
          setKnockPending(null);
          onConfirmJoin({
            memberId: data.memberId,
            seatToken: data.seatToken,
            nickname: data.nickname,
            avatar: data.avatar ?? 'rabbit',
            reclaim: true,
          });
          return;
        }
        if (data.code === 'KNOCK_REJECTED') {
          setKnockPending(null);
          setKnockRejected(true);
          return;
        }
        if (data.code === 'KNOCK_EXPIRED' || data.code === 'ROOM_LOCKED') {
          setKnockPending(null);
          setKnockError(
            t(lang, '本次敲门已超时，如果对方刚看到消息，可以再点一次重新敲门。', 'Knock timed out — tap again whenever your partner is ready.')
          );
        }
      } catch {
        // Keep waiting quietly on transient network hiccup
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(() => void poll(), 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [roomId, knockPending, lang, onConfirmJoin]);

  const handleSendKnock = async () => {
    if (knockSending) return;
    setKnockSending(true);
    setKnockError(null);
    setKnockRejected(false);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/knock-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ note: knockNote.trim() || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        knockId?: string;
        secret?: string;
        expiresAt?: number;
      };
      if (!res.ok || !data.ok || !data.knockId || !data.secret) {
        setKnockError(
          data.code === 'RATE_LIMITED'
            ? t(lang, '敲门太频繁啦，请过几分钟再试，或用其他方式找回。', 'Too many knocks — wait a few minutes or use another option below.')
            : t(lang, '暂时无法敲门，请检查网络或换用下方找回方式。', 'Could not knock right now — try again or verify below.')
        );
        return;
      }
      setKnockPending({
        knockId: data.knockId,
        secret: data.secret,
        expiresAt: data.expiresAt ?? Date.now() + 5 * 60 * 1000,
      });
    } catch {
      setKnockError(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
    } finally {
      window.clearTimeout(timer);
      setKnockSending(false);
    }
  };

  useEffect(() => {
    if (!rejoinToken) {
      setRejoinPreview(null);
      setRejoinLoading(false);
      setRejoinAcceptError(null);
      setRejoinPendingRequestId(null);
      setRejoinRejected(false);
      return;
    }
    let active = true;
    setRejoinLoading(true);
    setRejoinAcceptError(null);
    setRejoinPendingRequestId(null);
    setRejoinRejected(false);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    fetch(`/api/rooms/${encodeURIComponent(roomId)}/rejoin-preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ token: rejoinToken }),
    })
      .then((r) => r.json() as Promise<PartnerRejoinPreviewResponse>)
      .then((data) => {
        if (!active) return;
        setRejoinPreview(data);
        setRejoinLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setRejoinPreview({ ok: false, code: 'NETWORK_ERROR' });
        setRejoinLoading(false);
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [roomId, rejoinToken]);

  // Auto-poll every 2s while waiting for the issuer to approve entry
  useEffect(() => {
    if (!rejoinToken || !rejoinPendingRequestId) return;
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/rejoin-accept`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: rejoinToken, requestId: rejoinPendingRequestId }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          status?: 'accepted' | 'pending_approval';
          code?: string;
          memberId?: string;
          seatToken?: string;
          nickname?: string;
          avatar?: AvatarId;
        };
        if (!active) return;
        if (res.ok && data.ok && data.status === 'accepted' && data.memberId && data.seatToken && data.nickname) {
          setRejoinPendingRequestId(null);
          onConfirmJoin({
            memberId: data.memberId,
            seatToken: data.seatToken,
            nickname: data.nickname,
            avatar: data.avatar ?? 'rabbit',
            reclaim: true,
          });
          return;
        }
        if (data.code === 'REJOIN_REJECTED') {
          setRejoinPendingRequestId(null);
          setRejoinRejected(true);
          return;
        }
        if (data.code === 'REJOIN_EXPIRED' || data.code === 'REJOIN_INVALID' || data.code === 'ROOM_LOCKED') {
          setRejoinPendingRequestId(null);
          setRejoinAcceptError(
            t(lang, '这条回座链接已过期或被撤销，请让对方重新发一条新的。', 'This return link expired or was revoked. Ask your partner for a fresh one.')
          );
        }
      } catch {
        // Keep waiting quietly on transient network hiccup
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(() => void poll(), 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [roomId, rejoinToken, rejoinPendingRequestId, lang, onConfirmJoin]);

  const handleAcceptPartnerRejoin = async () => {
    if (!rejoinToken || rejoinAccepting) return;
    setRejoinAccepting(true);
    setRejoinAcceptError(null);
    setRejoinRejected(false);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/rejoin-accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ token: rejoinToken }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: 'accepted' | 'pending_approval';
        requestId?: string;
        code?: string;
        memberId?: string;
        seatToken?: string;
        nickname?: string;
        avatar?: AvatarId;
      };
      if (res.status === 202 && data.ok && data.status === 'pending_approval' && data.requestId) {
        setRejoinPendingRequestId(data.requestId);
        return;
      }
      if (!res.ok || !data.ok || !data.memberId || !data.seatToken || !data.nickname) {
        setRejoinAcceptError(
          data.code === 'REJOIN_REJECTED'
            ? t(lang, '对方未通过本次回座申请，链接已撤销。', 'Your partner declined this request and revoked the link.')
            : data.code === 'REJOIN_EXPIRED'
            ? t(lang, '这条回座链接已过期或已被使用，请让对方重新发一条新的。', 'This return link has expired or was already used. Ask your partner for a fresh one.')
            : data.code === 'RATE_LIMITED'
            ? t(lang, '尝试次数过多，请 15 分钟后再试。', 'Too many attempts — please wait 15 minutes.')
            : t(lang, '回座验证未通过，请让对方重新生成回座链接。', 'Could not verify this return link — please ask for a fresh one.')
        );
        return;
      }
      onConfirmJoin({
        memberId: data.memberId,
        seatToken: data.seatToken,
        nickname: data.nickname,
        avatar: data.avatar ?? 'rabbit',
        reclaim: true,
      });
    } catch {
      setRejoinAcceptError(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
    } finally {
      window.clearTimeout(timer);
      setRejoinAccepting(false);
    }
  };

  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const nicknameId = useId();
  const passcodeId = useId();
  const reclaimPassId = useId();
  const seatCodeId = useId();
  useEffect(() => {
    if (emergency && !manualSeatCode) document.getElementById(seatCodeId)?.focus();
  }, [emergency, manualSeatCode, seatCodeId]);

  useEffect(() => {
    setFormError(initialError ?? null);
  }, [initialError]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNetworkError(false);
    const win = window as unknown as {
      __TWONOOK_PRELOAD__?: {
        kind: 'meta' | 'join';
        roomId: string;
        promise: Promise<Response>;
      };
    };
    let reqPromise: Promise<Response>;
    let controller: AbortController | null = null;
    let timeoutId: number | null = null;
    if (
      win.__TWONOOK_PRELOAD__?.kind === 'meta' &&
      win.__TWONOOK_PRELOAD__.roomId === roomId.toLowerCase()
    ) {
      reqPromise = win.__TWONOOK_PRELOAD__.promise;
      delete win.__TWONOOK_PRELOAD__;
    } else {
      controller = new AbortController();
      reqPromise = fetch(`/api/rooms/${encodeURIComponent(roomId)}`, { signal: controller.signal });
    }
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = window.setTimeout(() => {
        controller?.abort();
        reject(new Error('Room lookup timed out'));
      }, 12000);
    });
    Promise.race([reqPromise, timeoutPromise])
      .then(async (r) => {
        if (!r.ok && r.status !== 404) throw new Error('Room lookup failed');
        const data = await r.json() as RoomMetaResponse;
        if (typeof data.exists !== 'boolean') throw new Error('Invalid room metadata');
        return data;
      })
      .then((data) => {
        if (!active) return;
        setMeta(data);
        setLoading(false);
        // Prevent a host opening their own 1-person invite link on another browser
        // from accidentally pre-filling their own nickname and occupying Seat 2!
        if (
          data.exists &&
          (data.memberCount ?? 0) === 1 &&
          data.memberNames?.[0] &&
          saved?.nickname &&
          saved.nickname.trim().toLowerCase() === data.memberNames[0].trim().toLowerCase()
        ) {
          setNickname('');
          setDuplicateHostGuard(true);
        }
      })
      .catch(() => {
        if (active) {
          setNetworkError(true);
          setLoading(false);
        }
      })
      .finally(() => {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
      });
    return () => {
      active = false;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      controller?.abort();
    };
  }, [roomId, saved?.nickname, retry]);

  const hostName = meta?.memberNames?.[0] ?? '';

  const submitNewJoin = (allowDuplicateName = false) => {
    const clean = nickname.trim();
    if (!clean) {
      setFormError(t(lang, '请先填一个属于你的昵称', 'Please enter your own nickname'));
      return;
    }
    if (meta?.hasPasscode && !/^\d{4}$/.test(passcode.trim())) {
      setFormError(t(lang, '请输入 4 位数字口令', 'Please enter the 4-digit passcode'));
      return;
    }

    // Guard: On a 1-person room, intercept identical nickname as host to prevent self-occupying Seat 2
    if (
      !allowDuplicateName &&
      (meta?.memberCount ?? 0) === 1 &&
      hostName &&
      clean.toLowerCase() === hostName.trim().toLowerCase()
    ) {
      setDuplicateHostGuard(true);
      setFormError(null);
      return;
    }

    // Always generate a fresh per-room memberId so identities never bleed across rooms
    onConfirmJoin({
      memberId: createMemberId(),
      seatToken: createPrivateId(),
      newSeat: true,
      nickname: clean,
      avatar,
      passcode: passcode.trim() || undefined,
      allowDuplicateName,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitNewJoin(false);
  };

  const handleReclaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = seatCodeInput.trim();
    if (!/^\d{4}$/.test(cleanCode)) {
      setReclaimError(t(lang, '请输入你的 4 位个人座位码', 'Enter your 4-digit personal seat code'));
      return;
    }
    if (meta?.hasPasscode && !/^\d{4}$/.test(reclaimPasscode.trim())) {
      setReclaimError(t(lang, '请输入 4 位角落口令进行验证', 'Enter the 4-digit room passcode to verify'));
      return;
    }

    setReclaiming(true);
    setReclaimError(null);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/reclaim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          seatCode: cleanCode,
          passcode: reclaimPasscode.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        memberId?: string;
        seatToken?: string;
        nickname?: string;
        avatar?: AvatarId;
        code?: string;
      };
      if (!res.ok || !data.ok || !data.memberId || !data.seatToken || !data.nickname) {
        setReclaimError(
          data.code === 'PASSCODE_INVALID'
            ? t(lang, '4 位角落口令不正确，请再确认一下', 'Incorrect 4-digit room passcode')
            : data.code === 'RATE_LIMITED'
            ? t(
                lang,
                '连续输错次数较多，请 15 分钟后再试，或恢复已备份的角落簿。',
                'Too many failed attempts — locked for 15 minutes (or restore a current backup)'
              )
            : data.code === 'SEAT_CODE_INVALID'
            ? t(
                lang,
                '4 位个人座位码不匹配（可在已入座设备的「设置 → 我的与外观」查看）',
                'Personal 4-digit seat code did not match (check Settings → Me & Display in your original browser)'
              )
            : t(lang, '验证未通过，请确认座位码后重试', 'Verification failed — please check your seat code')
        );
        return;
      }
      onConfirmJoin({
        memberId: data.memberId,
        seatToken: data.seatToken,
        nickname: data.nickname,
        avatar: data.avatar ?? 'cat',
        passcode: reclaimPasscode.trim() || undefined,
        reclaim: true,
        recovery: { via: 'key', count: restoredBook?.count },
      });
    } catch {
      setReclaimError(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
    } finally {
      window.clearTimeout(timer);
      setReclaiming(false);
    }
  };

  const handleVaultSynced = (result: VaultSyncResponse, status?: VaultSeatStatus) => {
    setShowVaultModal(false);
    setCheckError('');
    setReclaimError(null);
    const count = result.count ?? result.rooms?.length ?? 0;
    const target = result.rooms?.find((entry) => entry.roomId === roomId);
    const restored = loadRoomProfile(roomId);
    // A merged list can contain this device’s own records, including a different seat.
    if ((!status || status === 'verified') &&
        target?.seatToken && restored?.seatToken === target.seatToken && restored.memberId === target.memberId) {
      onConfirmJoin({
        memberId: restored.memberId,
        seatToken: restored.seatToken,
        nickname: restored.nickname,
        avatar: restored.avatar,
        reclaim: true,
        recovery: { via: 'book', count },
      });
      return;
    }
    const conflict = target && restored && target.memberId && restored.memberId !== target.memberId;
    setRestoredBook({ count, states: result.seatStates, status: conflict ? 'conflict' : status ?? 'unchecked' });
    setEmergency(false);
  };

  const checkSeat = async () => {
    const code = loadVaultCode();
    if (!code) return;
    const attempt = ++checkId.current;
    setChecking(true);
    setRestoredBook(null);
    setCheckError('');
    setEmergency(false);
    try {
      if (isSession(code)) {
        const {syncPersonal} = await import('@web/lib/personalSync');
        const data = await syncPersonal(code, {restore:true,check:roomId});
        if (checkId.current !== attempt || loadVaultCode() !== code) return;
        handleVaultSynced(data, personalSeatStatus(data, roomId));
      } else {
        const result = await syncCloudVault(code, {checkSeats:true, targetRoomId:roomId});
        if (checkId.current !== attempt || loadVaultCode() !== code) return;
        if (!result.ok || !result.seatStates) throw Error('RETRY');
        handleVaultSynced(result, result.seatStates[roomId] ?? (Array.isArray(result.rooms) && !result.rooms.some(r => r.roomId === roomId) ? 'missing' : 'unchecked'));
      }
    } catch (error) {
      if (checkId.current === attempt) setCheckError(error instanceof Error && error.message === 'SESSION'
        ? t(lang,'本机授权已失效，请用个人钥匙重新找回。','This device was signed out. Recover with your personal key.')
        : t(lang,'暂时无法检查座位，请稍后重试。','Unable to check your seat. Please retry.'));
    } finally {
      if (checkId.current === attempt) setChecking(false);
    }
  };

  useEffect(() => {
    if (showReclaim && !loading && meta?.exists && !manualSeatCode && !skipAutomaticCheck && loadVaultCode()) void checkSeat();
    return () => { checkId.current++; };
  }, [showReclaim, loading, meta?.exists, roomId, manualSeatCode, skipAutomaticCheck]);

  // Layer 4: If this browser already signed in with a Personal Key, silently check if it owns a seat
  // in this room and enter with 0 clicks — never disrupts new-invite joins if the room isn't in the key!
  const silentCheckDoneRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      rejoinToken ||
      carryToken ||
      showReclaim ||
      loading ||
      !meta?.exists ||
      meta.closed ||
      manualSeatCode ||
      skipAutomaticCheck ||
      initialError
    ) {
      return;
    }
    const code = loadVaultCode();
    if (!isSession(code)) return;
    if (silentCheckDoneRef.current === `${roomId}:${code}`) return;
    silentCheckDoneRef.current = `${roomId}:${code}`;
    let active = true;
    void (async () => {
      try {
        const { syncPersonal } = await import('@web/lib/personalSync');
        const data = await syncPersonal(code, { restore: true, check: roomId });
        if (!active || loadVaultCode() !== code) return;
        const status = personalSeatStatus(data, roomId);
        if (status !== 'verified') return;
        const target = data.rooms?.find((entry) => entry.roomId === roomId);
        const restored = loadRoomProfile(roomId);
        if (
          target?.seatToken &&
          restored?.seatToken === target.seatToken &&
          restored.memberId === target.memberId
        ) {
          onConfirmJoin({
            memberId: restored.memberId,
            seatToken: restored.seatToken,
            nickname: restored.nickname,
            avatar: restored.avatar,
            reclaim: true,
            recovery: { via: 'book', count: data.count ?? data.rooms?.length ?? 0 },
          });
        }
      } catch {
        // Stay silent — never block manual join or knock flows
      }
    })();
    return () => {
      active = false;
    };
  }, [
    rejoinToken,
    carryToken,
    showReclaim,
    loading,
    meta?.exists,
    meta?.closed,
    manualSeatCode,
    skipAutomaticCheck,
    initialError,
    roomId,
    onConfirmJoin,
  ]);

  const vibeMeta = meta?.vibe ? VIBES.find((v) => v.id === meta.vibe) : null;
  const currentAvatarLabel = AVATARS.find((a) => a.id === avatar);
  const hostWaiting = Boolean(meta?.exists && (meta.onlineCount ?? 0) >= 1 && hostName);

  const renderVerifiedReclaimForm = () => (
    <div
      className="rounded-2xl p-4 space-y-3.5 text-left"
      style={{
        backgroundColor: 'var(--bg-muted)',
        border: '1px solid var(--border-warm)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
          {t(lang, '房号', 'Room code')}
          <span className="font-mono tracking-wider text-sm">{roomId.toUpperCase()}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setChecking(false);
            setEmergency(false);
            setCheckError('');
            setShowReclaim(false);
            setRestoredBook(null);
            setSeatCodeInput('');
            setReclaimPasscode('');
            setReclaimError(null);
          }}
          className="text-xs min-h-[40px] px-2 font-medium cursor-pointer"
          style={{ color: 'var(--ink-soft)' }}
        >
          {t(lang, '取消', 'Cancel')}
        </button>
      </div>

      {restoredBook && !checking && !checkError && (
        <div role="status" className="rounded-xl px-3 py-2 text-sm leading-relaxed" style={{ backgroundColor: 'var(--sage-soft)' }}>
          {restoredBook.states
            ? <SeatReport lang={lang} states={restoredBook.states} current={roomId}/>
            : <p className="font-semibold">{t(lang, `已关联 ${restoredBook.count} 个角落。`, `${restoredBook.count} nooks linked.`)}</p>}
          <p>{restoredBook.status === 'conflict'
            ? t(lang, '本机是另一个成员，已保留本机座位。', 'This device belongs to a different member. Its seat was kept.')
            : restoredBook.status === 'missing'
            ? t(lang, '备份里没有这个角落。请核对房号或使用原设备关联。', 'This nook is missing. Check its code or link it on the original device.')
            : restoredBook.status === 'expired'
            ? t(lang, '原座位凭据已失效。请在仍能入座的设备上打开首页，再重新检查。', 'The saved seat expired. Open Home on a device that still has access, then check again.')
            : restoredBook.status === 'needs_key'
            ? t(lang, '这个角落只备份了房间记录。请用绑定同一本角落簿的原设备打开首页，再重新检查座位。', 'Only the room was backed up. Open Home on the original device linked to this book, then check again.')
            : t(lang, '暂时未能核验这个座位，请重试。', 'Unable to verify this seat. Please try again.')}</p>
          <a href="/" className="inline-flex min-h-11 items-center underline">
            {t(lang, '查看已找回的角落', 'View recovered nooks')}
          </a>
        </div>
      )}
      {checkError && <p role="alert" className="text-xs">{checkError}</p>}
      {!checking && !restoredBook && !checkError && initialError && initialShowReclaim &&
        <p role="status" className="text-sm leading-relaxed">{initialError}</p>}
      {loadVaultCode() && !emergency &&
        <button type="button" disabled={checking} onClick={()=>void checkSeat()}
          className="w-full min-h-11 rounded-xl text-sm font-semibold disabled:opacity-60"
          style={{backgroundColor:'var(--sage-fill)',color:'var(--on-sage)'}}>
          {checking ? t(lang,'正在检查座位…','Checking seat…') : t(lang,'重新检查座位','Check seat again')}
        </button>}
      {!checking && <>
      <button type="button" onClick={() => { setCheckError(''); setShowVaultModal(true); }}
        className="w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        style={{ color: 'var(--sage)', backgroundColor: 'var(--bg-card)' }}>
        <Cloud aria-hidden="true" size={16} />
        {t(lang, '用个人钥匙找回所有角落', 'Recover all my nooks')}
      </button>
      <p
        className="rounded-xl px-3 py-2 text-xs leading-relaxed"
        style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--ink-soft)' }}
      >
        {t(
          lang,
          '💡 没存过座位码或个人钥匙？直接让还在角落里的 TA 点右上角「分享」，发你一条 7 天有效的一次性回座链接，点一下确认就能直接回到原座位。',
          '💡 Don’t have your 4-digit seat code or personal key? Ask your partner inside the nook to tap “Share” and send you a 7-day one-time return link.'
        )}
      </p>
      {!emergency ?
        <button type="button" onClick={()=>setEmergency(true)} className="w-full min-h-11 text-xs font-semibold">
          {t(lang,'单房应急验证','Verify just this seat')}
        </button> : <>
      <p className="text-xs leading-relaxed">
        {t(lang, '用座位码回座后，之前的设备需要重新验证。', 'Using your key will sign your previous devices out of this nook.')}
      </p>
      <form onSubmit={handleReclaimSubmit} className="pt-3 space-y-2.5" style={{ borderTop: '1px solid var(--border-warm)' }}>
        <div className="space-y-1.5">
          <label htmlFor={seatCodeId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '本房的 4 位座位码', 'Your 4-digit seat code')}
          </label>
          <input
            id={seatCodeId}
            type="text"
            autoComplete="off"
            inputMode="numeric"
            maxLength={4}
            value={seatCodeInput}
            onChange={(e) => {
              setSeatCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4));
              if (reclaimError) setReclaimError(null);
            }}
            placeholder={t(lang, '输入 4 位数字（如 4829）', 'Enter 4 digits (e.g. 4829)')}
            className={`w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm text-center ${
              seatCodeInput ? 'font-mono tracking-[0.35em]' : ''
            }`}
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          />
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '查看单房恢复卡，或在仍能进房的设备上打开「设置 → 我的与外观」。连错 5 次需等 15 分钟。',
              'Check your recovery card or Settings → Me & Display on a signed-in device. Five failed attempts lock recovery for 15 minutes.'
            )}
          </p>
        </div>

        {meta?.hasPasscode && (
          <div className="space-y-1.5">
            <label
              htmlFor={reclaimPassId}
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--ink-soft)' }}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {t(lang, '同时输入 4 位角落口令', 'Plus 4-digit room passcode')}
            </label>
            <input
              id={reclaimPassId}
              type="text"
              autoComplete="off"
              inputMode="numeric"
              maxLength={4}
              value={reclaimPasscode}
              onChange={(e) => {
                setReclaimPasscode(e.target.value.replace(/\D/g, '').slice(0, 4));
                if (reclaimError) setReclaimError(null);
              }}
              placeholder={t(lang, '输入 4 位角落口令', '4-digit room passcode')}
              className={`w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm ${
                reclaimPasscode ? 'font-mono tracking-widest' : ''
              }`}
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>
        )}

        {reclaimError && (
          <p role="alert" className="text-xs leading-relaxed" style={{ color: 'var(--terracotta)' }}>
            {reclaimError}
          </p>
        )}

        <button
          type="submit"
          disabled={reclaiming || seatCodeInput.trim().length !== 4 || Boolean(meta?.hasPasscode && reclaimPasscode.length !== 4)}
          className="w-full min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
          style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
        >
          {reclaiming
            ? t(lang, '正在验证座位码…', 'Verifying key...')
            : t(lang, '凭 4 位座位码回到座位', 'Reclaim seat with key')}
        </button>
      </form>
      </>}
      </>}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-6">
      <div className="w-full max-w-md space-y-3.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--ink-soft)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t(lang, '返回 TwoNook 首页', 'Back to TwoNook')}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                color: 'var(--ink-soft)',
              }}
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={t(lang, '切换昼夜氛围', 'Toggle day and night theme')}
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                color: 'var(--ink-soft)',
              }}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="nook-stage rounded-[24px] p-5 sm:p-7 space-y-5">
          {carryToken ? (
            carryLoading ? (
              <div data-testid="carry-seat-loading" className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                  {t(lang, '正在把你的座位带到这个浏览器…', 'Bringing your seat into this browser…')}
                </p>
                <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '原浏览器也会保持登录，以后两边都能直接进房', 'Your original browser stays signed in too')}
                </p>
              </div>
            ) : (
              <div className="py-5 text-center space-y-4">
                <div
                  className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                  style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                >
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="font-serif-editorial text-xl font-semibold">
                  {t(lang, '这条跨端直达链接已失效', 'This transfer link is no longer active')}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {carryError}
                </p>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => onDismissCarry?.()}
                    className="w-full min-h-[46px] px-4 rounded-2xl text-sm font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    {t(lang, '去敲门或换其他方式回座', 'Knock or use another recovery option')}
                  </button>
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="w-full min-h-[40px] text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    {t(lang, '返回首页', 'Back to Home')}
                  </button>
                </div>
              </div>
            )
          ) : rejoinToken ? (
            rejoinLoading ? (
              <div className="py-10 text-center text-sm" style={{ color: 'var(--ink-soft)' }}>
                {t(lang, '正在核验专属回座链接…', 'Verifying your one-time return link...')}
              </div>
            ) : rejoinPreview?.ok && rejoinPreview.targetNickname ? (
              (() => {
                const localSeat = loadRoomProfile(roomId);
                const isSelfIssuer = Boolean(localSeat && localSeat.memberId === rejoinPreview.issuedById);
                if (isSelfIssuer) {
                  return (
                    <div className="py-4 text-center space-y-4">
                      <div
                        className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                        style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                      >
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <h2 className="font-serif-editorial text-xl font-semibold text-balance">
                        {t(
                          lang,
                          `这是你发给「${rejoinPreview.targetNickname}」的回座链接`,
                          `This is the return link you created for ${rejoinPreview.targetNickname}`
                        )}
                      </h2>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                        {t(
                          lang,
                          '直接转发给对方本人点开确认即可，你本机的座位不会被覆盖。',
                          'Forward this link to your partner so they can confirm on their device. Your own seat stays untouched.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => onDismissRejoin?.()}
                        className="w-full min-h-[46px] px-4 rounded-2xl text-sm font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                      >
                        {t(lang, '回到我的角落', 'Return to my nook')}
                      </button>
                    </div>
                  );
                }
                return (
                  <div data-testid="partner-rejoin-confirm" className="py-3 text-center space-y-4">
                    <div
                      className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center"
                      style={{ backgroundColor: 'var(--sage-soft)' }}
                    >
                      <AvatarIcon avatar={rejoinPreview.targetAvatar ?? 'rabbit'} size={42} />
                    </div>
                    <div className="space-y-1.5">
                      <div
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                        style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {t(
                          lang,
                          `${rejoinPreview.issuedByName ?? '对方'} 邀你回到原来的座位`,
                          `${rejoinPreview.issuedByName ?? 'Your partner'} invited you back to your seat`
                        )}
                      </div>
                      <h1 className="font-serif-editorial text-2xl font-semibold">
                        {t(lang, `欢迎回来，${rejoinPreview.targetNickname}`, `Welcome back, ${rejoinPreview.targetNickname}`)}
                      </h1>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                        {rejoinPreview.requireApproval
                          ? t(
                              lang,
                              `房号 ${roomId.toUpperCase()} · ${rejoinPreview.issuedByName ?? '对方'} 开启了进房前二次确认，点下方提交申请后，等 TA 在角落里点一下「同意回座」就能立刻回到原座位。`,
                              `Room ${roomId.toUpperCase()} · ${rejoinPreview.issuedByName ?? 'Your partner'} enabled two-step approval. Tap below to request entry, then enter automatically once they approve.`
                            )
                          : t(
                              lang,
                              `房号 ${roomId.toUpperCase()} · 角落里的画作、留言、慢递信和窗台小猫都在原地等你。确认后本浏览器会永久记住你的座位，原浏览器也不会掉线。`,
                              `Room ${roomId.toUpperCase()} · All drawings, notes, letters, and windowsill growth are waiting for you. This browser will remember your seat without signing out your other browser.`
                            )}
                      </p>
                    </div>

                    {rejoinRejected && (
                      <div
                        role="alert"
                        className="rounded-2xl px-3.5 py-3 text-xs leading-relaxed"
                        style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                      >
                        {t(
                          lang,
                          '对方未通过本次回座申请，这条回座链接已同步撤销。如是误操作，请让对方重新生成一条链接。',
                          'This return request was declined and the link was revoked. Ask your partner to generate a fresh one if needed.'
                        )}
                      </div>
                    )}

                    {rejoinAcceptError && (
                      <p role="alert" className="text-xs font-medium" style={{ color: 'var(--terracotta)' }}>
                        {rejoinAcceptError}
                      </p>
                    )}

                    {rejoinPendingRequestId ? (
                      <div data-testid="partner-rejoin-waiting" className="space-y-3 pt-1">
                        <div
                          role="status"
                          className="rounded-2xl px-4 py-3.5 text-xs leading-relaxed space-y-1"
                          style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--sage)' }}
                        >
                          <p className="font-semibold" style={{ color: 'var(--sage)' }}>
                            {t(
                              lang,
                              `已向 ${rejoinPreview.issuedByName ?? '对方'} 发送回座申请，等待对方点同意…`,
                              `Request sent to ${rejoinPreview.issuedByName ?? 'your partner'} — waiting for approval…`
                            )}
                          </p>
                          <p style={{ color: 'var(--ink-soft)' }}>
                            {t(
                              lang,
                              '保持此页面打开，对方在角落里点「同意回座」后会自动带你进房。',
                              'Keep this page open — you will enter automatically as soon as they tap Approve.'
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setRejoinPendingRequestId(null);
                            onDismissRejoin?.();
                          }}
                          className="w-full min-h-[40px] rounded-xl text-xs font-medium cursor-pointer"
                          style={{ color: 'var(--ink-soft)' }}
                        >
                          {t(lang, '先不等待，返回', 'Stop waiting')}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 pt-1">
                        {!rejoinRejected && (
                          <button
                            type="button"
                            disabled={rejoinAccepting}
                            onClick={() => void handleAcceptPartnerRejoin()}
                            className="w-full min-h-[48px] px-4 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
                            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                          >
                            <UserCheck className="w-4 h-4" />
                            {rejoinAccepting
                              ? t(lang, '正在处理…', 'Submitting…')
                              : rejoinPreview.requireApproval
                              ? t(
                                  lang,
                                  `向 ${rejoinPreview.issuedByName ?? '对方'} 申请回到我的座位（${rejoinPreview.targetNickname}）`,
                                  `Request to return as ${rejoinPreview.targetNickname}`
                                )
                              : t(lang, `确认回到我的座位（${rejoinPreview.targetNickname}）`, `Confirm & return as ${rejoinPreview.targetNickname}`)}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDismissRejoin?.()}
                          className="w-full min-h-[40px] rounded-xl text-xs font-medium cursor-pointer"
                          style={{ color: 'var(--ink-soft)' }}
                        >
                          {rejoinRejected ? t(lang, '查看其他找回方式', 'Other recovery options') : t(lang, '不是我，取消', 'Not me, cancel')}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="py-5 text-center space-y-4">
                <div
                  className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                  style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                >
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="font-serif-editorial text-xl font-semibold">
                  {t(lang, '这条回座链接已失效', 'This return link is no longer active')}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {rejoinPreview?.code === 'RATE_LIMITED'
                    ? t(lang, '验证尝试次数过多，请 15 分钟后再试。', 'Too many failed attempts — please wait 15 minutes.')
                    : t(
                        lang,
                        '回座链接 7 天内有效且仅限使用一次，可能已过期、被撤销或已使用。请让角落里的 TA 点右上角「分享」再发一条新的，或者用个人钥匙 / 4 位座位码找回。',
                        'Return links expire after 7 days and work once. Ask your partner to tap Share for a fresh link, or recover with your personal key / 4-digit seat code.'
                      )}
                </p>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDismissRejoin?.();
                      setShowReclaim(true);
                    }}
                    className="w-full min-h-[46px] px-4 rounded-2xl text-sm font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    {t(lang, '查看其他找回方式', 'Try other recovery options')}
                  </button>
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="w-full min-h-[40px] text-xs font-medium cursor-pointer"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    {t(lang, '返回首页', 'Back to Home')}
                  </button>
                </div>
              </div>
            )
          ) : loading ? (
            <div className="py-10 text-center text-sm" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '正在推开窗台的门…', 'Opening the nook door...')}
            </div>
          ) : networkError ? (
            <div className="space-y-4 py-6 text-center">
              <p role="alert">{t(lang, '暂时连不上角落，请检查网络再试一次。', 'Cannot connect yet. Check your network and try again.')}</p>
              <button type="button" className="rounded-full min-h-[44px] px-6 text-sm font-semibold"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                onClick={() => setRetry(n => n + 1)}>{t(lang, '重新连接', 'Retry')}</button>
            </div>
          ) : !meta?.exists ? (
            <div className="py-6 text-center space-y-4">
              <h2 className="font-serif-editorial text-2xl font-semibold">
                {t(lang, '没有找到这个角落', 'Nook not found')}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  `房号 ${roomId} 似乎不存在，你可以直接留一个新的两人角落。`,
                  `Room "${roomId}" doesn’t exist yet. You can create a fresh nook in 3 seconds.`
                )}
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[44px] px-6 rounded-full text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {t(lang, '去留一个新角落', 'Create a new nook')}
              </button>
            </div>
          ) : meta.closed ? (
            <div className="py-6 text-center space-y-4">
              <h2 className="font-serif-editorial text-2xl font-semibold">
                {t(lang, '这次相遇已安静结束', 'This encounter has gently ended')}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '这个角落已被关闭，不再接收新的消息或互动。你可以随时回到首页点亮一扇新的窗台。',
                  'This nook has been closed and no longer accepts new interactions. You can open a fresh nook anytime.'
                )}
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[44px] px-6 rounded-full text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {t(lang, '返回首页', 'Back to Home')}
              </button>
            </div>
          ) : showReclaim ? (
            <div className="space-y-4">
              <h1 className="font-serif-editorial text-xl font-semibold">
                {t(lang, '回到原来的座位', 'Return to your seat')}
              </h1>
              {renderVerifiedReclaimForm()}
            </div>
          ) : meta.locked || (meta.memberCount ?? 0) >= 2 ? (
            <div className="py-4 text-center space-y-4">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
              >
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="font-serif-editorial text-2xl font-semibold text-balance">
                {meta.locked
                  ? t(lang, '这扇两人窗台已锁定', 'This nook is locked')
                  : t(lang, '这扇两人窗台已坐满', 'This nook is full')}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '仅限里面的两位成员进入。换了微信或新浏览器回不去了？直接点下方「敲门」，让房里的 TA 点一下同意即可 1 秒回到原座位（以后两边都能直接进）。',
                  'Private to its two members. Switched browsers or apps? Knock below so your partner inside can let you right back into your seat.'
                )}
              </p>

              {/* Layer 2: One-Tap Reverse Knock-to-Rejoin (Zero memory cost!) */}
              {(meta.memberCount ?? 0) >= 2 && (
                <div
                  data-testid="knock-rejoin-card"
                  className="rounded-2xl p-3.5 text-left space-y-2.5"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    border: '1.5px solid var(--sage)',
                  }}
                >
                  <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--sage)' }}>
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(lang, '最省心：敲门请房内的 TA 放我回座', 'Fastest: Knock to ask your partner to let you in')}</span>
                  </div>

                  {knockPending ? (
                    <div data-testid="knock-rejoin-waiting" className="space-y-2.5">
                      <div
                        role="status"
                        className="rounded-xl px-3 py-2.5 text-xs leading-relaxed space-y-1"
                        style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
                      >
                        <p className="font-semibold" style={{ color: 'var(--sage)' }}>
                          {t(lang, '已向角落里敲门！等待里面的 TA 点「同意放行」…', 'Knocked! Waiting for your partner inside to tap Approve…')}
                        </p>
                        <p style={{ color: 'var(--ink-soft)' }}>
                          {t(
                            lang,
                            '保持此页面打开（或在微信里提醒 TA 打开角落点一下），放行后会自动带你回到原座位。',
                            'Keep this page open — you will enter your seat automatically as soon as they approve.'
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setKnockPending(null)}
                        className="w-full min-h-[38px] rounded-xl text-xs font-medium cursor-pointer"
                        style={{ color: 'var(--ink-soft)' }}
                      >
                        {t(lang, '先不等了，换其他方式', 'Stop waiting')}
                      </button>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        maxLength={40}
                        value={knockNote}
                        onChange={(e) => {
                          setKnockNote(e.target.value);
                          if (knockError) setKnockError(null);
                          if (knockRejected) setKnockRejected(false);
                        }}
                        placeholder={t(lang, '可附一句给 TA（如：是我，刚切到 Safari）', 'Optional note (e.g. It’s me on Safari)')}
                        className="w-full min-h-[42px] px-3 rounded-xl text-base sm:text-xs"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--ink)',
                          border: '1px solid var(--border-warm)',
                        }}
                      />
                      {knockRejected && (
                        <p role="alert" className="text-xs leading-relaxed" style={{ color: 'var(--terracotta)' }}>
                          {t(lang, '对方没有放行本次敲门，请确认房号无误或先和 TA 说一声再敲。', 'Your partner declined this knock. Double-check the room code or let them know first.')}
                        </p>
                      )}
                      {knockError && (
                        <p role="alert" className="text-xs leading-relaxed" style={{ color: 'var(--terracotta)' }}>
                          {knockError}
                        </p>
                      )}
                      <button
                        type="button"
                        disabled={knockSending}
                        onClick={() => void handleSendKnock()}
                        className="w-full min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
                        style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                      >
                        <UserCheck className="w-4 h-4" />
                        {knockSending
                          ? t(lang, '正在敲门…', 'Knocking…')
                          : t(lang, '敲门请房内 TA 放我回座', 'Knock to return to my seat')}
                      </button>
                    </>
                  )}
                </div>
              )}

              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowReclaim(true)}
                  className="w-full min-h-[44px] px-4 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--sage)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {t(lang, '用个人钥匙（邮箱/暗号）或 4 位座位码自主找回', 'Recover with Personal Key or 4-digit seat code')}
                </button>
              </div>

              <button
                type="button"
                onClick={onBackHome}
                className="w-full min-h-[46px] px-6 rounded-2xl text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                {t(lang, '留一个属于我们的新角落', 'Create your own nook')}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <LandingWindowsillHero
                lang={lang}
                isDark={isDark}
                initialRain={Boolean(meta.soundscapeActive && meta.soundscapeTrack === 'rain')}
                compact
                frameless
                showRainToggle={false}
              />

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  {vibeMeta && (
                    <span
                      className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                    >
                      {t(lang, vibeMeta.zh, vibeMeta.en)}
                    </span>
                  )}
                  {hostWaiting && (
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                      {t(
                        lang,
                        `${hostName} 此刻正在窗台等你`,
                        `${hostName} is waiting by the window`
                      )}
                    </span>
                  )}
                </div>
                <h1 className="font-serif-editorial text-2xl font-semibold">
                  {meta.vibe === 'icebreaker'
                    ? hostName
                      ? t(lang, `${hostName} 邀你 30 秒破冰不尬聊`, `${hostName} invited you to a 30s icebreaker`)
                      : t(lang, '30 秒破冰小角落', '30s Icebreaker Nook')
                    : hostName
                    ? t(lang, `${hostName} 在角落里等你`, `${hostName} invited you in`)
                    : t(lang, '欢迎来到两人角落', 'Step into the nook')}
                </h1>
                {meta.activeChallenge === 'quiz' ? (
                  <div
                    className="rounded-xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed"
                    style={{
                      backgroundColor: 'var(--terracotta-soft)',
                      color: 'var(--terracotta)',
                      border: '1px solid var(--terracotta)',
                    }}
                  >
                    {meta.vibe === 'icebreaker'
                      ? t(
                          lang,
                          `✨ ${hostName || '对方'} 已封存好 5 道破冰题，选完就能看到彼此的答案。`,
                          `✨ ${hostName || 'They'} sealed 5 icebreaker picks — jump in with any alias to unlock your match score!`
                        )
                      : t(
                          lang,
                          `⚡ ${hostName || '对方'} 已答好 5 道默契题，选完就能看到彼此的答案。`,
                          `⚡ ${hostName || 'Your friend'} already sealed a 5-Q sync quiz — jump in to unlock your score!`
                        )}
                  </div>
                ) : meta.activeChallenge === 'pictionary' ? (
                  <div
                    className="rounded-xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      color: 'var(--sage)',
                      border: '1px solid var(--sage)',
                    }}
                  >
                    {t(
                      lang,
                      `🎨 ${hostName || '对方'} 刚画了一幅灵魂画作，填昵称马上来猜 TA 画了啥！`,
                      `🎨 ${hostName || 'Your friend'} just sketched a mystery word — jump in and guess it!`
                    )}
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {meta.vibe === 'icebreaker'
                      ? t(
                          lang,
                          '不用下载、不查户口，填个昵称就能一起测合拍度、抽救场话题或玩小游戏',
                          'No app, no awkward small talk — pick a nickname to play a 5-Q sync test or draw rescue topics'
                        )
                      : t(
                          lang,
                          '填一个属于【你自己】的昵称，3 秒就能同屏听雨聊天',
                          'Pick YOUR OWN nickname & avatar — 3 seconds to join live'
                        )}
                  </p>
                )}
              </div>

              {/* Duplicate Name / Returning Host Guard — stops host from self-occupying Seat 2! */}
              {duplicateHostGuard && hostName && (
                <div
                  role="alert"
                  className="rounded-2xl p-3.5 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--terracotta-soft)',
                    border: '1px solid var(--terracotta)',
                  }}
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--terracotta)' }} />
                    <div className="text-xs leading-relaxed space-y-1" style={{ color: 'var(--ink)' }}>
                      <div className="font-semibold">
                        {t(
                          lang,
                          `角落里已经有一位「${hostName}」啦，你是谁呢？`,
                          `“${hostName}” is already sitting here — who are you?`
                        )}
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                        {t(
                          lang,
                          '如果你就是房主本人换了手机/浏览器，请点「验证回到原座位」，否则会把自己占成第 2 个位置哦！',
                          'If you are the host on another browser, verify to reclaim your original seat so Seat 2 stays open!'
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicateHostGuard(false);
                        setShowReclaim(true);
                      }}
                      className="flex-1 min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      {t(lang, `我是房主 ${hostName}，验证回原座位`, `I’m ${hostName} — verify seat`)}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicateHostGuard(false);
                        setNickname('');
                        window.setTimeout(() => nicknameInputRef.current?.focus(), 30);
                      }}
                      className="flex-1 min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      {t(lang, '我是新朋友，填我的昵称', 'I’m a friend — type my name')}
                    </button>
                  </div>
                  {nickname.trim().toLowerCase() === hostName.trim().toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => submitNewJoin(true)}
                      className="w-full text-[11px] underline cursor-pointer text-center pt-0.5"
                      style={{ color: 'var(--ink-soft)' }}
                    >
                      {t(lang, '我们俩真的刚好同名，仍以第 2 人身份进入', 'We truly share the same name — join as Seat 2 anyway')}
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={nicknameId} className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    {meta.vibe === 'icebreaker'
                      ? t(lang, '你的代号或昵称（随便起一个）', 'Pick any alias or nickname')
                      : t(lang, '你的昵称与头像（请填自己的名字）', 'Your nickname & avatar (your own name)')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const pick = randomAlias(lang, nickname, hostName);
                      setNickname(pick.name);
                      setAvatar(pick.avatar);
                      setFormError(null);
                      setDuplicateHostGuard(false);
                    }}
                    className="inline-flex items-center gap-1 px-3 min-h-[40px] rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95 shrink-0"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  >
                    <Dices className="w-3 h-3" />
                    <span>{t(lang, '随个代号', 'Random alias')}</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker((v) => !v)}
                    aria-expanded={showAvatarPicker}
                    aria-label={t(
                      lang,
                      `切换头像（当前：${currentAvatarLabel?.zh ?? '小兔'}）`,
                      `Change avatar (current: ${currentAvatarLabel?.en ?? 'Bunny'})`
                    )}
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 relative"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      border: '1.5px solid var(--sage)',
                    }}
                  >
                    <AvatarIcon avatar={avatar} size={36} />
                    <span
                      aria-hidden="true"
                      className="w-[18px] h-[18px] rounded-full flex items-center justify-center absolute -bottom-1 -right-1 shadow-sm"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-warm)',
                        color: 'var(--ink-soft)',
                      }}
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </span>
                  </button>

                  <input
                    ref={nicknameInputRef}
                    id={nicknameId}
                    type="text"
                    maxLength={24}
                    value={nickname}
                    onChange={(e) => {
                      setNickname(e.target.value);
                      if (formError) setFormError(null);
                      if (duplicateHostGuard) setDuplicateHostGuard(false);
                    }}
                    placeholder={t(lang, '输入你自己的名字或昵称', 'Your own name or nickname')}
                    className="flex-1 min-w-0 min-h-[48px] px-3.5 rounded-2xl text-base sm:text-sm"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                </div>

                {showAvatarPicker && (
                  <div className="grid grid-cols-6 gap-1.5 pt-1.5">
                    {AVATARS.map((a) => {
                      const selected = avatar === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setAvatar(a.id);
                            setShowAvatarPicker(false);
                          }}
                          aria-label={t(lang, a.zh, a.en)}
                          aria-pressed={selected}
                          className="min-h-[48px] p-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all"
                          style={{
                            backgroundColor: selected ? 'var(--sage-soft)' : 'var(--bg-muted)',
                            border: `1.5px solid ${selected ? 'var(--sage)' : 'transparent'}`,
                          }}
                        >
                          <AvatarIcon avatar={a.id} size={28} />
                          <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                            {t(lang, a.zh, a.en)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {meta.hasPasscode && (
                <div className="space-y-1.5">
                  <label htmlFor={passcodeId} className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink-soft)' }}>
                    <KeyRound className="w-3.5 h-3.5" />
                    {t(lang, '4 位角落口令', '4-digit passcode')}
                  </label>
                  <input
                    id={passcodeId}
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value.replace(/\D/g, '').slice(0, 4));
                      if (formError) setFormError(null);
                    }}
                    placeholder={t(lang, '输入对方告诉你的 4 位数字', 'Enter 4-digit passcode')}
                    className="w-full min-h-[48px] px-4 rounded-2xl text-base sm:text-sm tracking-widest"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                </div>
              )}

              {formError && (
                <p
                  role="alert"
                  className="text-xs font-medium px-3 py-2 rounded-xl"
                  style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                >
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99]"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                <span>
                  {meta.vibe === 'icebreaker' && meta.activeChallenge === 'quiz'
                    ? t(lang, '答 5 题，看我们的选择', 'Answer 5 & compare')
                    : meta.vibe === 'icebreaker'
                    ? t(lang, '推门开始破冰', 'Start Icebreaker')
                    : t(lang, '推门进入角落', 'Enter the Nook')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {meta.vibe === 'icebreaker' && (
                <div
                  className="flex items-center justify-center gap-1.5 text-xs text-center leading-relaxed px-2"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                  <span>
                    {t(
                      lang,
                      '纯网页小游戏 · 免注册不留手机号 · 仅对这一扇破冰页可见',
                      'Browser mini-game · No signup or phone · Private to this single page'
                    )}
                  </span>
                </div>
              )}
            </form>
          )}
        </div>

        {!loading && meta?.exists && !meta.locked && (meta.memberCount ?? 0) < 2 && !showReclaim && hostName && (
          <button
            type="button"
            onClick={() => setShowReclaim(true)}
            className="w-full min-h-[38px] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ color: 'var(--ink-faint)' }}
          >
            <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
            {t(lang, `我就是房主「${hostName}」换了浏览器回来？验证回原座位`, `Are you ${hostName} on a new browser? Verify seat`)}
          </button>
        )}
      </div>

      {showVaultModal && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <NookVaultModal
            lang={lang}
            initialRestore
            targetRoomId={roomId}
            onRestored={handleVaultSynced}
            onClose={() => setShowVaultModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
