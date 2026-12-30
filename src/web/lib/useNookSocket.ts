import { createPrivateId } from './storage';
import { resolveGomokuReset } from '@shared/gomoku';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AvatarId,
  ClientMessage,
  DoodleBoardId,
  DoodlePoint,
  DoodleStroke,
  FogStrokeEvent,
  FogTouchEvent,
  NudgeEvent,
  RoomSnapshot,
  ServerMessage,
  SillPokeEvent,
} from '@shared/protocol';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface SocketError {
  code: string;
  message: string;
}

export interface ActionFailure {
  msg: ClientMessage;
  code?: string;
  at: number;
}

const EPHEMERAL_ACTIONS = new Set<ClientMessage['type']>([
  'ping',
  'join',
  'presence_state',
  'prompt_typing',
  'sync_hold',
  'stroke_start',
  'stroke_append',
  'stroke_end',
  'fog_touch',
  'fog_stroke',
]);

export interface UseNookSocketOptions {
  roomId: string;
  identity: {
    memberId: string;
    seatToken?: string;
    newSeat?: boolean;
    nickname: string;
    avatar: AvatarId;
    passcode?: string;
    reclaim?: boolean;
    allowDuplicateName?: boolean;
  } | null;
  onNudge?: (event: NudgeEvent) => void;
  onCatPetted?: (info: { byId: string; byName: string; at: number }) => void;
  onSillPoked?: (event: SillPokeEvent) => void;
  onRemoteStrokeStart?: (stroke: DoodleStroke, board: DoodleBoardId) => void;
  onRemoteStrokeAppend?: (strokeId: string, points: DoodlePoint[], board: DoodleBoardId) => void;
  onRemoteStrokeEnd?: (strokeId: string, board: DoodleBoardId) => void;
  onFogTouch?: (event: FogTouchEvent) => void;
  onFogStroke?: (event: FogStrokeEvent) => void;
  onSeatTokenIssued?: (memberId: string, seatToken: string) => void;
}

/**
 * Dual-channel real-time hook:
 * 1. Immediately joins over HTTPS (reusing warm HTTP/2 socket so WeChat/mobile loads in <1s).
 * 2. Upgrades to WebSocket Hibernation (wss://) in parallel for millisecond-level live sync.
 * 3. Transparently falls back to atomic HTTPS actions + 2.4s snapshot polling whenever wss:// is unavailable.
 */
export function useNookSocket({
  roomId,
  identity,
  onNudge,
  onCatPetted,
  onSillPoked,
  onRemoteStrokeStart,
  onRemoteStrokeAppend,
  onRemoteStrokeEnd,
  onFogTouch,
  onFogStroke,
  onSeatTokenIssued,
}: UseNookSocketOptions) {
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [error, setError] = useState<SocketError | null>(null);
  const [actionError, setActionError] = useState<ActionFailure | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const wsReadyRef = useRef(false);
  const httpHealthyRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const pongTimerRef = useRef<number | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const attemptsRef = useRef(0);
  const fatalErrorRef = useRef(false);
  const lastNudgeIdRef = useRef<string | null>(null);
  const lastCatPetAtRef = useRef<number | null>(null);
  const lastSillPokeIdRef = useRef<string | null>(null);
  const revisionRef = useRef(-1);
  const connectionRef = useRef(0);
  const lastRevRef = useRef<string | null>(null);
  const lastConfirmedSnapshotRef = useRef<RoomSnapshot | null>(null);
  const inFlightHttpActionsRef = useRef(0);
  const strokeTransportRef = useRef<Map<string, 'ws' | 'http'>>(new Map());
  const pendingHttpStrokesRef = useRef<Map<string, { board: DoodleBoardId; stroke: DoodleStroke }>>(
    new Map()
  );

  const callbacksRef = useRef({
    onNudge,
    onCatPetted,
    onSillPoked,
    onRemoteStrokeStart,
    onRemoteStrokeAppend,
    onRemoteStrokeEnd,
    onFogTouch,
    onFogStroke,
    onSeatTokenIssued,
  });
  callbacksRef.current = {
    onNudge,
    onCatPetted,
    onSillPoked,
    onRemoteStrokeStart,
    onRemoteStrokeAppend,
    onRemoteStrokeEnd,
    onFogTouch,
    onFogStroke,
    onSeatTokenIssued,
  };

  const identityRef = useRef(identity);
  identityRef.current = identity;

  const applySnapshot = useCallback((next: RoomSnapshot, viewerId: string, fromPoll = false) => {
    if (next.revision < revisionRef.current) return;
    // Preserve valid composite `rev` changes (partner online/offline, focus expiry, capsule unlock, syncHold)
    // even when numeric `revision` did not increment; only skip when both revision and rev are unchanged,
    // or when a poll races an in-flight HTTP optimistic write at the exact same revision.
    if (fromPoll && next.revision === revisionRef.current) {
      if (next.rev && next.rev === lastRevRef.current) return;
      if (inFlightHttpActionsRef.current > 0) return;
    }
    revisionRef.current = next.revision;
    lastRevRef.current = next.rev ?? null;
    lastConfirmedSnapshotRef.current = next;
    if (next.closed) {
      // Keep the final snapshot visible without polling or reconnecting.
      fatalErrorRef.current = true;
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    }
    setSelfId(viewerId);
    setSnapshot(next);
    setError(null);
    setStatus('connected');

    const latestNudge = next.recentNudge;
    if (latestNudge) {
      if (lastNudgeIdRef.current === null) {
        lastNudgeIdRef.current = latestNudge.id;
      } else if (fromPoll && lastNudgeIdRef.current !== latestNudge.id) {
        lastNudgeIdRef.current = latestNudge.id;
        if (Date.now() - latestNudge.createdAt < 12_000) {
          callbacksRef.current.onNudge?.(latestNudge);
        }
      }
    }

    const latestCat = next.recentCatPet;
    if (latestCat) {
      if (lastCatPetAtRef.current === null) {
        lastCatPetAtRef.current = latestCat.at;
      } else if (fromPoll && latestCat.at > lastCatPetAtRef.current) {
        lastCatPetAtRef.current = latestCat.at;
        if (Date.now() - latestCat.at < 10_000) {
          callbacksRef.current.onCatPetted?.(latestCat);
        }
      }
    }

    const latestPoke = next.recentSillPoke;
    if (latestPoke) {
      if (lastSillPokeIdRef.current === null) {
        lastSillPokeIdRef.current = latestPoke.id;
      } else if (fromPoll && lastSillPokeIdRef.current !== latestPoke.id) {
        lastSillPokeIdRef.current = latestPoke.id;
        if (Date.now() - latestPoke.at < 10_000) {
          callbacksRef.current.onSillPoked?.(latestPoke);
        }
      }
    }
  }, []);

  const postActionOverHttp = useCallback(
    async (msg: ClientMessage) => {
      const id = identityRef.current;
      if (!roomId || !id) return;
      const connection = connectionRef.current;
      const isPersistent = !EPHEMERAL_ACTIONS.has(msg.type);
      if (isPersistent) inFlightHttpActionsRef.current += 1;
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 12_000);
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Seat-Token': id.seatToken ?? '' },
          body: JSON.stringify({ memberId: id.memberId, message: msg }),
          signal: controller.signal,
        });
        if (!res.ok) {
          if (connection === connectionRef.current && isPersistent && !fatalErrorRef.current) {
            if (lastConfirmedSnapshotRef.current) {
              setSnapshot(lastConfirmedSnapshotRef.current);
            }
            setActionError({ msg, code: `HTTP_${res.status}`, at: Date.now() });
          }
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          snapshot?: RoomSnapshot;
          selfId?: string;
          nudgeEvent?: NudgeEvent | null;
          catPetted?: { byId: string; byName: string; at: number } | null;
          sillPoked?: SillPokeEvent | null;
        };
        if (connection !== connectionRef.current || fatalErrorRef.current) return;
        if (!data.ok) {
          if (isPersistent) {
            if (lastConfirmedSnapshotRef.current) {
              setSnapshot(lastConfirmedSnapshotRef.current);
            }
            setActionError({ msg, code: 'ACTION_REJECTED', at: Date.now() });
          }
          return;
        }
        if (isPersistent) setActionError((prev) => prev?.msg === msg ? null : prev);
        if (wsReadyRef.current) return;
        if (data.snapshot && data.selfId) {
          httpHealthyRef.current = true;
          if (data.nudgeEvent) {
            lastNudgeIdRef.current = data.nudgeEvent.id;
            callbacksRef.current.onNudge?.(data.nudgeEvent);
          }
          if (data.catPetted) {
            lastCatPetAtRef.current = data.catPetted.at;
            callbacksRef.current.onCatPetted?.(data.catPetted);
          }
          if (data.sillPoked) {
            lastSillPokeIdRef.current = data.sillPoked.id;
            callbacksRef.current.onSillPoked?.(data.sillPoked);
          }
          applySnapshot(data.snapshot, data.selfId, false);
        }
      } catch {
        if (connection === connectionRef.current && isPersistent && !fatalErrorRef.current) {
          if (lastConfirmedSnapshotRef.current) {
            setSnapshot(lastConfirmedSnapshotRef.current);
          }
          setActionError({ msg, code: 'NETWORK_ERROR', at: Date.now() });
        }
      } finally {
        window.clearTimeout(timeout);
        if (isPersistent) {
          inFlightHttpActionsRef.current = Math.max(0, inFlightHttpActionsRef.current - 1);
        }
      }
    },
    [roomId, applySnapshot]
  );

  const applyOptimistic = useCallback((msg: ClientMessage) => {
    const me = identityRef.current?.memberId;
    if (!me) return;
    setSnapshot((prev) => {
      if (!prev) return prev;
      switch (msg.type) {
        case 'set_mood':
          return {
            ...prev,
            members: prev.members.map((m) => (m.id === me ? { ...m, mood: msg.mood } : m)),
          };
        case 'poke_sill':
          if (msg.target !== 'lamp') return prev;
          return { ...prev, lampOn: !(prev.lampOn ?? true) };
        case 'set_window_scene':
          return { ...prev, windowScene: msg.scene };
        case 'set_festive_theme':
          return { ...prev, festiveTheme: msg.festiveTheme };
        case 'set_soundscape':
          return {
            ...prev,
            soundscape: {
              active: Boolean(msg.active),
              track: msg.track,
              secondaryTrack: msg.active ? (msg.secondaryTrack ?? null) : null,
              startedBy: msg.active ? me : null,
              startedAt: msg.active ? Date.now() : null,
            },
          };
        case 'toggle_whisper_like':
          return {
            ...prev,
            whispers: (prev.whispers ?? []).map((w) => {
              if (w.id !== msg.whisperId) return w;
              const liked = new Set(w.likedBy ?? []);
              if (msg.active === false || (msg.active === undefined && liked.has(me))) liked.delete(me);
              else liked.add(me);
              return { ...w, likedBy: [...liked] };
            }),
          };
        case 'delete_whisper':
          return {
            ...prev,
            whispers: (prev.whispers ?? []).filter((w) => w.id !== msg.whisperId),
          };
        case 'bucket_toggle':
          return {
            ...prev,
            bucketList: (prev.bucketList ?? []).map((item) =>
              item.id === msg.itemId ? { ...item, done: msg.done ?? !item.done } : item
            ),
          };
        case 'bucket_delete':
          return {
            ...prev,
            bucketList: (prev.bucketList ?? []).filter((item) => item.id !== msg.itemId),
          };
        case 'workout_cheer':
          return {
            ...prev,
            workoutLogs: (prev.workoutLogs ?? []).map((log) => {
              if (log.id !== msg.logId) return log;
              const cheered = new Set(log.cheeredBy ?? []);
              if (msg.active === false || (msg.active === undefined && cheered.has(me))) cheered.delete(me);
              else cheered.add(me);
              return { ...log, cheeredBy: [...cheered] };
            }),
          };
        case 'meal_cheer':
          return {
            ...prev,
            mealLogs: (prev.mealLogs ?? []).map((meal) => {
              if (meal.id !== msg.mealId) return meal;
              const cheers = { ...(meal.cheers ?? {}) };
              if (msg.active === false || (msg.active === undefined && cheers[me] === msg.cheer)) delete cheers[me];
              else cheers[me] = msg.cheer;
              return { ...meal, cheers };
            }),
          };
        case 'meal_delete':
          return {
            ...prev,
            mealLogs: (prev.mealLogs ?? []).filter((meal) => meal.id !== msg.mealId),
          };
        case 'set_doodle_template':
          return { ...prev, doodleTemplate: msg.template };
        // Keep saved works visible until a server snapshot confirms deletion.
        case 'update_room_settings':
          return {
            ...prev,
            ...(typeof msg.locked === 'boolean' ? { locked: msg.locked } : {}),
            ...(msg.vibe ? { vibe: msg.vibe } : {}),
          };
        case 'gomoku_move': {
          const idx = msg.index;
          if (!Number.isInteger(idx) || idx < 0 || idx >= 121) return prev;
          const existing = prev.gomoku;
          if (existing && existing.winner !== 0) return prev;
          const isOpening = !existing || existing.moveCount === 0;
          const p1Id = isOpening ? me : existing.player1Id;
          const p2Id = isOpening
            ? prev.members.find((m) => m.id !== me)?.id ?? null
            : existing.player2Id ??
              (p1Id === me ? prev.members.find((m) => m.id !== me)?.id ?? null : me);
          const myStone: 1 | 2 = p1Id === me ? 1 : 2;
          const curBoard = existing?.board ? [...existing.board] : Array<number>(121).fill(0);
          if (!isOpening && existing.turn !== myStone) return prev;
          if (curBoard[idx] !== 0) return prev;
          curBoard[idx] = myStone;
          return {
            ...prev,
            gomoku: {
              gameId: existing?.gameId ?? `opt-${Date.now()}`,
              board: curBoard,
              player1Id: p1Id,
              player2Id: p2Id,
              turn: myStone === 1 ? 2 : 1,
              lastMove: idx,
              winner: 0,
              winningLine: [],
              moveCount: (existing?.moveCount ?? 0) + 1,
              scores: existing?.scores ?? {},
              lastPrize: existing?.lastPrize,
              resetProposal: null,
              updatedAt: Date.now(),
            },
          };
        }
        case 'gomoku_reset': {
          const existing = prev.gomoku;
          if (!existing) return prev;
          const selfMember = prev.members.find((m) => m.id === me);
          const result = resolveGomokuReset({
            prev: existing,
            memberId: me,
            memberName: selfMember?.nickname ?? '',
            memberIds: prev.members.map((m) => m.id),
            swapFirst: msg.swapFirst,
            action: msg.action,
            now: Date.now(),
            nextGameId: existing.gameId,
          });
          if (result.kind === 'noop') return prev;
          return {
            ...prev,
            gomoku: result.next,
          };
        }
        case 'set_focus': {
          if (msg.action === 'start') {
            const dur = Math.min(Math.max(Number(msg.durationSec) || 1500, 60), 7200);
            const now = Date.now();
            return {
              ...prev,
              focus: {
                active: true,
                durationSec: dur,
                startedAt: now,
                endsAt: now + dur * 1000,
                startedBy: me,
                label: msg.label ?? '',
              },
            };
          }
          return {
            ...prev,
            focus: {
              ...prev.focus,
              active: false,
              startedAt: null,
              endsAt: null,
            },
          };
        }
        case 'workout_action': {
          if (msg.action === 'start') {
            const dur = Math.min(Math.max(Number(msg.durationSec) || 900, 300), 10800);
            const now = Date.now();
            return {
              ...prev,
              workoutSession: {
                active: true,
                activity: msg.activity ?? 'run',
                customLabel: msg.customLabel?.trim().slice(0, 24) || undefined,
                durationSec: dur,
                startedAt: now,
                endsAt: now + dur * 1000,
                startedBy: me,
              },
            };
          }
          if (msg.action === 'stop' || msg.action === 'complete') {
            return {
              ...prev,
              workoutSession: prev.workoutSession
                ? { ...prev.workoutSession, active: false, startedAt: null, endsAt: null }
                : null,
            };
          }
          return prev;
        }
        case 'doodle_undo': {
          const isPic = msg.board === 'pictionary';
          const list = isPic ? [...(prev.pictionaryStrokes ?? [])] : [...prev.doodleStrokes];
          for (let i = list.length - 1; i >= 0; i--) {
            if (list[i].authorId === me) {
              list.splice(i, 1);
              break;
            }
          }
          return isPic ? { ...prev, pictionaryStrokes: list } : { ...prev, doodleStrokes: list };
        }
        case 'doodle_clear':
          return msg.board === 'pictionary'
            ? { ...prev, pictionaryStrokes: [] }
            : { ...prev, doodleStrokes: [] };
        case 'cat_interact': {
          const selfName = prev.members.find((m) => m.id === me)?.nickname ?? '';
          const cur = prev.catCompanion ?? { name: '橘团', accessory: 'none', treatCount: 0 };
          return {
            ...prev,
            catCompanion: {
              ...cur,
              ...(msg.action === 'feed' ? { treatCount: cur.treatCount + 1 } : {}),
              ...(msg.action === 'dress' && msg.accessory ? { accessory: msg.accessory } : {}),
              ...(msg.action === 'rename' && msg.name?.trim() ? { name: msg.name.trim().slice(0, 14) } : {}),
              lastAction: {
                type: msg.action,
                byId: me,
                byName: selfName,
                at: Date.now(),
              },
            },
          };
        }
        case 'draw_daily_fortune': {
          const cur = prev.dailyFortune;
          if (!cur || cur.drawnByIds.includes(me)) return prev;
          return {
            ...prev,
            dailyFortune: { ...cur, drawnByIds: [...cur.drawnByIds, me] },
          };
        }
        case 'react_prompt': {
          if (!prev.promptRound || prev.promptRound.roundId !== msg.roundId) return prev;
          return {
            ...prev,
            promptRound: {
              ...prev.promptRound,
              reactions: {
                ...prev.promptRound.reactions,
                [`${me}:${msg.targetMemberId}`]: msg.reaction,
              },
            },
          };
        }
        case 'pictionary_stop':
          return { ...prev, pictionary: null };
        case 'bucket_add': {
          const clean = msg.text.trim();
          if (!clean) return prev;
          const selfName = prev.members.find((m) => m.id === me)?.nickname ?? '';
          return {
            ...prev,
            bucketList: [
              {
                id: `opt-bucket-${Date.now()}`,
                text: clean,
                createdBy: me,
                createdByName: selfName,
                createdAt: Date.now(),
                done: false,
              },
              ...(prev.bucketList ?? []),
            ],
          };
        }
        case 'meal_add': {
          const clean = msg.text.trim();
          if (!clean) return prev;
          const selfMember = prev.members.find((m) => m.id === me);
          return {
            ...prev,
            mealLogs: [
              {
                id: `opt-meal-${Date.now()}`,
                authorId: me,
                authorName: selfMember?.nickname ?? '',
                authorAvatar: selfMember?.avatar ?? 'cat',
                mealType: msg.mealType,
                tag: msg.tag,
                text: clean,
                createdAt: Date.now(),
                cheers: {},
              },
              ...(prev.mealLogs ?? []),
            ],
          };
        }
        default:
          return prev;
      }
    });
  }, []);

  const send = useCallback(
    (rawMsg: ClientMessage) => {
      if (rawMsg.type === 'ping' || rawMsg.type === 'join') return;
      // Attach stable client requestId to idempotent list-creation actions so retries never duplicate rows.
      let msg: ClientMessage = rawMsg;
      if (
        (rawMsg.type === 'bucket_add' ||
          rawMsg.type === 'bucket_toggle' ||
          rawMsg.type === 'pin_note' ||
          rawMsg.type === 'toggle_whisper_like' ||
          rawMsg.type === 'workout_cheer' ||
          rawMsg.type === 'meal_cheer' ||
          rawMsg.type === 'meal_add' ||
          rawMsg.type === 'create_capsule' ||
          rawMsg.type === 'reply_capsule' ||
          (rawMsg.type === 'workout_action' &&
            (rawMsg.action === 'log' || rawMsg.action === 'complete'))) &&
        !rawMsg.requestId
      ) {
        msg = { ...rawMsg, requestId: createPrivateId() } as ClientMessage;
      }
      applyOptimistic(msg);

      const ws = wsRef.current;
      const wsOpen = Boolean(ws && ws.readyState === WebSocket.OPEN && wsReadyRef.current);

      // Keep each stroke sticky to one transport so mid-stroke WS transitions never drop strokes!
      if (msg.type === 'stroke_start') {
        const board: DoodleBoardId = msg.board === 'pictionary' ? 'pictionary' : 'free';
        if (wsOpen && ws) {
          strokeTransportRef.current.set(msg.stroke.id, 'ws');
          ws.send(JSON.stringify(msg));
        } else {
          strokeTransportRef.current.set(msg.stroke.id, 'http');
          pendingHttpStrokesRef.current.set(msg.stroke.id, {
            board,
            stroke: {
              ...msg.stroke,
              points: [...msg.stroke.points],
            },
          });
        }
        return;
      }

      if (msg.type === 'stroke_append') {
        const mode = strokeTransportRef.current.get(msg.strokeId) ?? (wsOpen ? 'ws' : 'http');
        if (mode === 'ws' && wsOpen && ws) {
          ws.send(JSON.stringify(msg));
        } else {
          const existing = pendingHttpStrokesRef.current.get(msg.strokeId);
          if (existing) {
            existing.stroke.points.push(...msg.points);
          }
        }
        return;
      }

      if (msg.type === 'stroke_end') {
        const mode = strokeTransportRef.current.get(msg.strokeId) ?? (wsOpen ? 'ws' : 'http');
        strokeTransportRef.current.delete(msg.strokeId);
        if (mode === 'ws' && wsOpen && ws) {
          ws.send(JSON.stringify(msg));
        } else {
          const finished = pendingHttpStrokesRef.current.get(msg.strokeId);
          pendingHttpStrokesRef.current.delete(msg.strokeId);
          if (finished) {
            // Single atomic commit over HTTP/2!
            void postActionOverHttp({
              type: 'stroke_commit',
              board: finished.board,
              stroke: finished.stroke,
            });
          }
        }
        return;
      }

      if (wsOpen && ws) {
        try {
          ws.send(JSON.stringify(msg));
          return;
        } catch {
          wsReadyRef.current = false;
        }
      }

      void postActionOverHttp(msg);
    },
    [applyOptimistic, postActionOverHttp]
  );

  const retryLastAction = useCallback(() => {
    if (!actionError) return;
    setActionError(null);
    send(actionError.msg);
  }, [actionError, send]);

  const clearActionError = useCallback(() => setActionError(null), []);

  useEffect(() => {
    if (!roomId || !identity) {
      setStatus('idle');
      setSnapshot(null);
      setSelfId(null);
      return;
    }

    let cancelled = false;
    let legacyRetryTimer: number | null = null;
    revisionRef.current = -1;
    fatalErrorRef.current = false;
    wsReadyRef.current = false;
    httpHealthyRef.current = false;
    attemptsRef.current = 0;
    lastNudgeIdRef.current = null;
    lastCatPetAtRef.current = null;
    lastSillPokeIdRef.current = null;
    lastRevRef.current = null;
    lastConfirmedSnapshotRef.current = null;
    inFlightHttpActionsRef.current = 0;
    setActionError(null);
    setSnapshot(null);
    setSelfId(null);
    setStatus('connecting');
    setError(null);

    const handleFatalCode = (code: string, message: string) => {
      setError({ code, message });
      if (
        code === 'PASSCODE_REQUIRED' ||
        code === 'PASSCODE_INVALID' ||
        code === 'RATE_LIMITED' ||
        code === 'ROOM_LOCKED' ||
        code === 'ROOM_FULL' ||
        code === 'SEAT_REQUIRED' ||
        code === 'ROOM_NOT_FOUND' ||
        code === 'DUPLICATE_NICKNAME'
      ) {
        fatalErrorRef.current = true;
        setStatus('error');
        if (pollTimerRef.current) {
          window.clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        if (wsRef.current) {
          wsRef.current.close();
        }
      }
    };

    let bootstrapRetryCount = 0;
    let pollInFlight = false;

    const scheduleBootstrapRetry = () => {
      if (cancelled || wsReadyRef.current || httpHealthyRef.current || fatalErrorRef.current) return;
      if (bootstrapRetryCount >= 6) return;
      bootstrapRetryCount += 1;
      const delay = Math.min(1500 * bootstrapRetryCount, 5000);
      if (legacyRetryTimer) window.clearTimeout(legacyRetryTimer);
      legacyRetryTimer = window.setTimeout(() => {
        legacyRetryTimer = null;
        void bootstrapOverHttp();
      }, delay);
    };

    const bootstrapOverHttp = async () => {
      const id = identityRef.current;
      if (!id || cancelled || fatalErrorRef.current) return;
      let controller: AbortController | null = null;
      let timeoutId: number | null = null;
      try {
        const win = window as unknown as {
          __TWONOOK_PRELOAD__?: {
            kind: 'meta' | 'join';
            roomId: string;
            memberId?: string;
            promise: Promise<Response>;
          };
        };
        let reqPromise: Promise<Response>;
        if (
          win.__TWONOOK_PRELOAD__?.kind === 'join' &&
          win.__TWONOOK_PRELOAD__.roomId === roomId.toLowerCase() &&
          win.__TWONOOK_PRELOAD__.memberId === id.memberId &&
          !id.passcode &&
          !id.reclaim &&
          !id.allowDuplicateName
        ) {
          reqPromise = win.__TWONOOK_PRELOAD__.promise;
          delete win.__TWONOOK_PRELOAD__;
        } else {
          controller = new AbortController();
          reqPromise = fetch(`/api/rooms/${encodeURIComponent(roomId)}/join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              type: 'join',
              memberId: id.memberId,
              seatToken: id.seatToken,
              newSeat: id.newSeat,
              nickname: id.nickname,
              avatar: id.avatar,
              passcode: id.passcode,
              reclaim: id.reclaim,
              allowDuplicateName: id.allowDuplicateName,
            } satisfies ClientMessage),
          });
        }
        const timeoutPromise = new Promise<never>((_, reject) => {
          timeoutId = window.setTimeout(() => {
            controller?.abort();
            reject(new Error('Join bootstrap timed out'));
          }, 10_000);
        });
        const res = await Promise.race([reqPromise, timeoutPromise]);
        if (cancelled) return;
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          snapshot?: RoomSnapshot;
          selfId?: string;
          migratedSeatToken?: string;
          code?: string;
          message?: string;
        };
        if (cancelled || wsReadyRef.current || fatalErrorRef.current) return;
        if (res.status === 404 || data.code === 'ROOM_NOT_FOUND') {
          handleFatalCode('ROOM_NOT_FOUND', data.message || 'Room not found');
          return;
        }
        if (data.ok && data.snapshot && data.selfId) {
          httpHealthyRef.current = true;
          bootstrapRetryCount = 0;
          if (data.migratedSeatToken && identityRef.current?.memberId === data.selfId) {
            identityRef.current = { ...identityRef.current, seatToken: data.migratedSeatToken };
            callbacksRef.current.onSeatTokenIssued?.(data.selfId, data.migratedSeatToken);
          }
          applySnapshot(data.snapshot, data.selfId, false);
        } else if (data.code) {
          handleFatalCode(data.code, data.message || 'Could not join nook');
        } else {
          scheduleBootstrapRetry();
        }
      } catch {
        scheduleBootstrapRetry();
      } finally {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
      }
    };

    void bootstrapOverHttp();

    const pollOnce = async () => {
      const id = identityRef.current;
      if (cancelled || fatalErrorRef.current || wsReadyRef.current || !id || document.hidden || pollInFlight) return;
      pollInFlight = true;
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 9000);
      try {
        const since = lastRevRef.current;
        const sinceQuery = since ? `&since=${encodeURIComponent(since)}` : '';
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(roomId)}/snapshot?memberId=${encodeURIComponent(id.memberId)}${sinceQuery}`,
          { headers: { 'X-Seat-Token': id.seatToken ?? '' }, signal: controller.signal }
        );
        if (cancelled || wsReadyRef.current || fatalErrorRef.current) return;
        if (res.status === 404) {
          handleFatalCode('ROOM_NOT_FOUND', 'Room not found');
          return;
        }
        if (res.status === 403) {
          await bootstrapOverHttp();
          return;
        }
        if (!res.ok) throw new Error('Poll failed');
        const data = (await res.json()) as {
          ok?: boolean;
          unchanged?: boolean;
          rev?: string;
          snapshot?: RoomSnapshot;
          selfId?: string;
        };
        if (cancelled || wsReadyRef.current || fatalErrorRef.current || lastRevRef.current !== since) return;
        if (data.ok && data.unchanged) {
          httpHealthyRef.current = true;
          if (data.rev) lastRevRef.current = data.rev;
          setStatus('connected');
          return;
        }
        if (data.ok && data.snapshot && data.selfId) {
          httpHealthyRef.current = true;
          applySnapshot(data.snapshot, data.selfId, true);
        }
      } catch {
        httpHealthyRef.current = false;
        if (!wsReadyRef.current && !cancelled && !fatalErrorRef.current) {
          setStatus('reconnecting');
        }
      } finally {
        window.clearTimeout(timeout);
        pollInFlight = false;
      }
    };

    if (identity.seatToken) {
      pollTimerRef.current = window.setInterval(() => {
        void pollOnce();
      }, 2400);
    }

    const sendPingWithTimeout = (ws: WebSocket) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      try {
        ws.send(JSON.stringify({ type: 'ping' } satisfies ClientMessage));
      } catch {
        wsReadyRef.current = false;
        ws.close();
        return;
      }
      if (pongTimerRef.current) window.clearTimeout(pongTimerRef.current);
      pongTimerRef.current = window.setTimeout(() => {
        pongTimerRef.current = null;
        if (wsRef.current === ws && !cancelled) {
          wsReadyRef.current = false;
          try {
            ws.close();
          } catch {
            // ignore
          }
        }
      }, 8000);
    };

    let lastReportedPresence: 'active' | 'idle' | null = null;
    let lastPresenceSentAt = 0;
    let idleTimer: number | null = null;

    const sendPresence = (state: 'active' | 'idle', force = false) => {
      if (cancelled || fatalErrorRef.current || !identityRef.current?.seatToken) return;
      const now = Date.now();
      if (!force && lastReportedPresence === state && now - lastPresenceSentAt < 60_000) return;
      lastReportedPresence = state;
      lastPresenceSentAt = now;
      const payload: ClientMessage = { type: 'presence_state', state };
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && wsReadyRef.current) {
        try {
          ws.send(JSON.stringify(payload));
          return;
        } catch {
          // Fall through to HTTP below
        }
      }
      if (httpHealthyRef.current) {
        void postActionOverHttp(payload);
      }
    };

    const armIdleTimer = () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        sendPresence('idle', true);
      }, 180_000);
    };

    const markUserActive = () => {
      if (document.hidden || cancelled || fatalErrorRef.current) return;
      armIdleTimer();
      sendPresence('active');
    };

    const wakeConnection = () => {
      if (fatalErrorRef.current || cancelled) return;
      armIdleTimer();
      sendPresence('active', true);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && wsReadyRef.current) {
        // Immediately probe WS liveness after returning from iOS/WeChat background
        sendPingWithTimeout(ws);
        return;
      }
      // If WS already closed and is sitting in exponential backoff, reconnect right away
      if (
        identityRef.current?.seatToken &&
        (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING)
      ) {
        if (reconnectTimerRef.current) {
          window.clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        attemptsRef.current = 0;
        connectWs();
      }
      if (!wsReadyRef.current) {
        void pollOnce();
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (idleTimer) {
          window.clearTimeout(idleTimer);
          idleTimer = null;
        }
        sendPresence('idle', true);
        return;
      }
      wakeConnection();
    };
    const onOnline = () => {
      wakeConnection();
    };
    if (!document.hidden) armIdleTimer();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    window.addEventListener('pointerdown', markUserActive, { passive: true });
    window.addEventListener('keydown', markUserActive, { passive: true });

    const connectWs = () => {
      if (cancelled || fatalErrorRef.current) return;
      if (!httpHealthyRef.current) {
        setStatus(attemptsRef.current === 0 ? 'connecting' : 'reconnecting');
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/${encodeURIComponent(roomId)}`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        attemptsRef.current = 0;
        const id = identityRef.current;
        if (id) {
          ws.send(
            JSON.stringify({
              type: 'join',
              memberId: id.memberId,
              seatToken: id.seatToken,
              newSeat: id.newSeat,
              nickname: id.nickname,
              avatar: id.avatar,
              passcode: id.passcode,
              reclaim: id.reclaim,
              allowDuplicateName: id.allowDuplicateName,
            } satisfies ClientMessage)
          );
        }

        if (pingTimerRef.current) window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = window.setInterval(() => {
          sendPingWithTimeout(ws);
        }, 25000);
      };

      ws.onmessage = (ev) => {
        if (cancelled || wsRef.current !== ws) return;
        if (typeof ev.data !== 'string') return;
        let msg: ServerMessage;
        try {
          msg = JSON.parse(ev.data) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'snapshot':
            wsReadyRef.current = true;
            applySnapshot(msg.snapshot, msg.selfId, false);
            break;

          case 'error':
            handleFatalCode(msg.code, msg.message);
            break;

          case 'nudge':
            lastNudgeIdRef.current = msg.event.id;
            setSnapshot((prev) =>
              prev ? { ...prev, warmthPoints: msg.warmthPoints, recentNudge: msg.event } : prev
            );
            callbacksRef.current.onNudge?.(msg.event);
            break;

          case 'cat_petted':
            lastCatPetAtRef.current = msg.at;
            callbacksRef.current.onCatPetted?.({
              byId: msg.byId,
              byName: msg.byName,
              at: msg.at,
            });
            break;

          case 'sill_poked':
            lastSillPokeIdRef.current = msg.event.id;
            setSnapshot((prev) =>
              prev
                ? {
                    ...prev,
                    lampOn:
                      typeof msg.event.lampOn === 'boolean' ? msg.event.lampOn : prev.lampOn,
                    recentSillPoke: msg.event,
                  }
                : prev
            );
            callbacksRef.current.onSillPoked?.(msg.event);
            break;

          case 'fog_touch':
            callbacksRef.current.onFogTouch?.(msg.event);
            break;

          case 'fog_stroke':
            callbacksRef.current.onFogStroke?.(msg.event);
            break;

          case 'stroke_start': {
            const board: DoodleBoardId = msg.board === 'pictionary' ? 'pictionary' : 'free';
            setSnapshot((prev) => {
              if (!prev) return prev;
              if (board === 'pictionary') {
                return {
                  ...prev,
                  pictionaryStrokes: [...(prev.pictionaryStrokes ?? []), msg.stroke],
                };
              }
              return { ...prev, doodleStrokes: [...prev.doodleStrokes, msg.stroke] };
            });
            callbacksRef.current.onRemoteStrokeStart?.(msg.stroke, board);
            break;
          }

          case 'stroke_append': {
            const board: DoodleBoardId = msg.board === 'pictionary' ? 'pictionary' : 'free';
            setSnapshot((prev) => {
              if (!prev) return prev;
              if (board === 'pictionary') {
                const list = prev.pictionaryStrokes ?? [];
                return {
                  ...prev,
                  pictionaryStrokes: list.map((s) =>
                    s.id === msg.strokeId ? { ...s, points: [...s.points, ...msg.points] } : s
                  ),
                };
              }
              const nextStrokes = prev.doodleStrokes.map((s) =>
                s.id === msg.strokeId ? { ...s, points: [...s.points, ...msg.points] } : s
              );
              return { ...prev, doodleStrokes: nextStrokes };
            });
            callbacksRef.current.onRemoteStrokeAppend?.(msg.strokeId, msg.points, board);
            break;
          }

          case 'stroke_end': {
            const board: DoodleBoardId = msg.board === 'pictionary' ? 'pictionary' : 'free';
            callbacksRef.current.onRemoteStrokeEnd?.(msg.strokeId, board);
            break;
          }

          case 'sync_hold':
            setSnapshot((prev) => (prev ? { ...prev, syncHold: msg.state } : prev));
            break;

          case 'pong':
            if (pongTimerRef.current) {
              window.clearTimeout(pongTimerRef.current);
              pongTimerRef.current = null;
            }
            break;
        }
      };

      ws.onclose = (event) => {
        wsReadyRef.current = false;
        if (pingTimerRef.current) {
          window.clearInterval(pingTimerRef.current);
          pingTimerRef.current = null;
        }
        if (pongTimerRef.current) {
          window.clearTimeout(pongTimerRef.current);
          pongTimerRef.current = null;
        }
        if (cancelled || fatalErrorRef.current) return;
        if (event.code === 4001) {
          handleFatalCode('SEAT_REQUIRED', 'Verify your seat again');
          return;
        }
        attemptsRef.current += 1;
        const delay = Math.min(2000 * Math.pow(1.7, attemptsRef.current - 1), 15000);
        if (!httpHealthyRef.current) {
          setStatus('reconnecting');
        }
        reconnectTimerRef.current = window.setTimeout(connectWs, delay);
      };

      ws.onerror = () => {
        // onclose handles fallback & backoff
      };
    };

    if (identity.seatToken) {
      connectWs();
    }

    return () => {
      cancelled = true;
      connectionRef.current++;
      wsReadyRef.current = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pointerdown', markUserActive);
      window.removeEventListener('keydown', markUserActive);
      if (idleTimer) window.clearTimeout(idleTimer);
      if (legacyRetryTimer) window.clearTimeout(legacyRetryTimer);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (pingTimerRef.current) window.clearInterval(pingTimerRef.current);
      if (pongTimerRef.current) window.clearTimeout(pongTimerRef.current);
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onmessage = null;
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomId, identity?.memberId, identity?.seatToken, identity?.passcode, applySnapshot]);

  const applyExternalSnapshot = useCallback(
    (next: RoomSnapshot, viewerId: string) => {
      applySnapshot(next, viewerId, false);
    },
    [applySnapshot]
  );

  return {
    status,
    snapshot,
    selfId,
    error,
    actionError,
    retryLastAction,
    clearActionError,
    applyExternalSnapshot,
    send,
  };
}
