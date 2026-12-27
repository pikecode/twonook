import { requestRecordingStream, releaseRecorder } from '@web/lib/recordingSession';
import { useEffect, useId, useRef, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomSnapshot, SillVoiceMeta } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { reloadToLatestVersion } from '@web/lib/appUpdate';
import {
  classifyMicError,
  detectClientEnv,
  getMicPermissionGuide,
  queryMicPermissionState,
  type MicErrorReason,
} from '@web/lib/mediaPermissions';
import { triggerHaptic } from '@web/lib/storage';
import { Check, Copy, Disc3, HelpCircle, Mic, Pause, Play, RefreshCw, Square, Trash2, Upload, Volume2 } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { ModalDialog } from './ModalDialog';

interface SillVoiceModalProps {
  lang: Lang;
  roomId: string;
  selfId: string;
  seatToken?: string;
  voices: SillVoiceMeta[];
  onUploaded: (snapshot: RoomSnapshot, viewerId: string) => void;
  onMarkListened: (voiceId: string) => void;
  onClose: () => void;
}

const MAX_RECORD_SEC = 15;

function pickRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

function formatAgo(lang: Lang, ts: number): string {
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 2) return t(lang, '刚刚', 'just now');
  if (mins < 60) return lang === 'zh' ? `${mins} 分钟前` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'zh' ? `${hrs} 小时前` : `${hrs}h ago`;
  return new Date(ts).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(blob);
  });
}

export function SillVoiceModal({
  lang,
  roomId,
  selfId,
  seatToken,
  voices,
  onUploaded,
  onMarkListened,
  onClose,
}: SillVoiceModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(voices[0]?.id ?? null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingPlayId, setLoadingPlayId] = useState<string | null>(null);
  const session = useRef<AbortController | null>(null);
  const playback = useRef<AbortController | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [draftBlob, setDraftBlob] = useState<{ blob: Blob; url: string; mime: string; durationSec: number } | null>(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justUploadedId, setJustUploadedId] = useState<string | null>(null);
  const [draftPlaying, setDraftPlaying] = useState(false);
  const [draftProgress, setDraftProgress] = useState(0);
  const [waveLevels, setWaveLevels] = useState<number[]>(() => Array(16).fill(0.22));
  const [micPermState, setMicPermState] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  const [micErrorReason, setMicErrorReason] = useState<MicErrorReason | null>(null);
  const [showPermGuide, setShowPermGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const clientEnv = detectClientEnv();
  const micGuide = getMicPermissionGuide(clientEnv, lang);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const captionId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const draftAudioRef = useRef<HTMLAudioElement | null>(null);
  const turntableRef = useRef<HTMLDivElement | null>(null);
  const recorderCardRef = useRef<HTMLDivElement | null>(null);
  const meterCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const blobUrlCacheRef = useRef<Map<string, string>>(new Map());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const chunksRef = useRef<Blob[]>([]);
  const restoredBgMuteRef = useRef<boolean | null>(null);

  const activeVoice = voices.find((v) => v.id === selectedId) ?? voices[0] ?? null;

  useEffect(() => {
    if (!selectedId && voices[0]) setSelectedId(voices[0].id);
  }, [selectedId, voices]);

  useEffect(() => {
    let cancelled = false;
    void queryMicPermissionState().then((st) => {
      if (cancelled) return;
      setMicPermState(st);
      if (st === 'denied') setShowPermGuide(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const restoreBackgroundAudio = () => {
    if (restoredBgMuteRef.current !== null) {
      audioEngine.setMuted(restoredBgMuteRef.current);
      restoredBgMuteRef.current = null;
    }
  };

  const stopWaveMeter = () => {
    if (meterRafRef.current !== null) {
      window.cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (meterCtxRef.current) {
      try {
        void meterCtxRef.current.close();
      } catch {
        // ignore
      }
      meterCtxRef.current = null;
    }
    setWaveLevels(Array(16).fill(0.22));
  };

  const startWaveMeter = (stream: MediaStream) => {
    stopWaveMeter();
    let analyser: AnalyserNode | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        meterCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        // Connect ONLY to analyser (never destination) to avoid feedback
        src.connect(analyser);
        freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
      }
    } catch {
      analyser = null;
      freqData = null;
    }

    let lastTick = 0;
    const step = (now: number) => {
      if (now - lastTick >= 65) {
        lastTick = now;
        const bars: number[] = [];
        let micEnergy = 0;
        if (analyser && freqData) {
          analyser.getByteFrequencyData(freqData);
          for (let i = 0; i < 16; i++) {
            const idx = Math.min(freqData.length - 1, Math.floor((i * freqData.length) / 18) + 1);
            const norm = freqData[idx] / 255;
            micEnergy += norm;
            const wave = 0.18 + Math.sin(now / 180 + i * 0.55) * 0.08;
            bars.push(Math.min(1, Math.max(0.16, norm * 1.35 + wave)));
          }
        }
        if (bars.length === 0 || micEnergy < 0.08) {
          // Gentle alive breathing bars even when speaking softly or analyser unavailable
          bars.length = 0;
          for (let i = 0; i < 16; i++) {
            const centerWeight = 1 - Math.abs(i - 7.5) / 9;
            const pulse = 0.24 + (0.28 + 0.28 * centerWeight) * (0.5 + 0.5 * Math.sin(now / 170 + i * 0.7));
            bars.push(Math.min(0.95, Math.max(0.18, pulse)));
          }
        }
        setWaveLevels(bars);
      }
      meterRafRef.current = window.requestAnimationFrame(step);
    };
    meterRafRef.current = window.requestAnimationFrame(step);
  };

  const releaseSession = () => {
    if (!session.current) return;
    session.current.abort();
    session.current = null;
    stopWaveMeter();
    if (recordTimerRef.current !== null) window.clearInterval(recordTimerRef.current);
    recordTimerRef.current = null;
    releaseRecorder(recorderRef.current, streamRef.current);
    recorderRef.current = null;
    streamRef.current = null;
    restoreBackgroundAudio();
    audioEngine.setRecordingMode(false);
  };

  const cancelRecording = () => {
    releaseSession();
    setWaiting(false);
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      playback.current?.abort();
      releaseSession();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (draftAudioRef.current) {
        draftAudioRef.current.pause();
        draftAudioRef.current = null;
      }
      for (const u of blobUrlCacheRef.current.values()) {
        URL.revokeObjectURL(u);
      }
      blobUrlCacheRef.current.clear();
      restoreBackgroundAudio();
    };
  }, [roomId, selfId]);

  useEffect(() => {
    setDraftPlaying(false);
    setDraftProgress(0);
    if (draftAudioRef.current) {
      draftAudioRef.current.pause();
      draftAudioRef.current = null;
    }
    if (draftBlob) {
      window.setTimeout(() => {
        recorderCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    }
    return () => {
      if (draftBlob?.url) URL.revokeObjectURL(draftBlob.url);
    };
  }, [draftBlob]);

  const stopPlayback = () => {
    playback.current?.abort();
    playback.current = null;
    setLoadingPlayId(null);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (draftAudioRef.current) {
      draftAudioRef.current.pause();
      draftAudioRef.current.currentTime = 0;
    }
    setPlayingId(null);
    setDraftPlaying(false);
    setDraftProgress(0);
    restoreBackgroundAudio();
  };

  const handleToggleDraftPreview = async () => {
    if (!draftBlob) return;
    setError(null);
    if (draftPlaying && draftAudioRef.current) {
      draftAudioRef.current.pause();
      setDraftPlaying(false);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
    }
    try {
      let audio = draftAudioRef.current;
      if (!audio || audio.src !== draftBlob.url) {
        audio = new Audio(draftBlob.url);
        draftAudioRef.current = audio;
        audio.ontimeupdate = () => {
          const dur = Number.isFinite(audio!.duration) && audio!.duration > 0 ? audio!.duration : draftBlob.durationSec;
          setDraftProgress(Math.min(1, audio!.currentTime / Math.max(0.5, dur)));
        };
        audio.onended = () => {
          setDraftPlaying(false);
          setDraftProgress(0);
        };
        audio.onerror = () => {
          setDraftPlaying(false);
          setError(t(lang, '这段试听暂时无法播放，请重试或重录一段', 'Could not preview this clip, please retake'));
        };
      }
      await audio.play();
      setDraftPlaying(true);
    } catch {
      setDraftPlaying(false);
      setError(t(lang, '试听播放失败，请再点一次试试', 'Could not start preview playback'));
    }
  };

  const handleTogglePlay = async (voice: SillVoiceMeta) => {
    setError(null);
    setSelectedId(voice.id);
    if (playingId === voice.id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    const request = new AbortController();
    playback.current = request;
    setLoadingPlayId(voice.id);
    try {
      let url = blobUrlCacheRef.current.get(voice.id);
      if (!url) {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(roomId)}/media/${encodeURIComponent(voice.id)}?memberId=${encodeURIComponent(selfId)}`,
          { headers: { 'X-Seat-Token': seatToken ?? '' }, signal: request.signal }
        );
        if (!res.ok) throw new Error('FETCH_FAILED');
        const blob = await res.blob();
        if (request.signal.aborted) return;
        url = URL.createObjectURL(blob);
        blobUrlCacheRef.current.set(voice.id, url);
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      if (restoredBgMuteRef.current === null) {
        restoredBgMuteRef.current = audioEngine.getMuted();
        audioEngine.setMuted(true);
      }
      audio.onended = () => {
        if (request.signal.aborted) return;
        setPlayingId(null);
        restoreBackgroundAudio();
      };
      audio.onerror = () => {
        if (request.signal.aborted) return;
        setPlayingId(null);
        restoreBackgroundAudio();
        setError(t(lang, '这段留声暂时无法播放，请稍后重试', 'Could not play this voice note right now'));
      };
      await audio.play();
      if (request.signal.aborted) return;
      setPlayingId(voice.id);
      if (!voice.listenedBy.includes(selfId)) {
        onMarkListened(voice.id);
      }
    } catch {
      if (request.signal.aborted) return;
      restoreBackgroundAudio();
      setError(t(lang, '加载这段留声失败，请检查网络后再试', 'Failed to load voice vinyl, please retry'));
    } finally {
      if (!request.signal.aborted) setLoadingPlayId(null);
    }
  };

  const stopRecording = () => {
    stopWaveMeter();
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        cancelRecording();
        setError(t(lang, '录音中断，请重试。', 'Recording interrupted. Please try again.'));
      }
    }
    setRecording(false);
  };

  const startRecording = async () => {
    if (session.current || draftBlob || loadingPlayId) return;
    setError(null);
    setMicErrorReason(null);
    stopPlayback();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicErrorReason('unsupported');
      setShowPermGuide(true);
      setError(
        t(
          lang,
          '当前浏览器暂不支持直接录音，可按下方提示切到系统浏览器打开，或直接选一段手机语音文件',
          'Direct recording is unavailable in this browser — open in Safari/Chrome or pick an audio clip below'
        )
      );
      return;
    }

    // Switch iOS Safari AudioSession from output-only 'playback' to 'play-and-record'
    // before invoking getUserMedia, otherwise iOS 17+ can reject or mute mic capture.
    const request = new AbortController();
    session.current = request;
    setWaiting(true);
    audioEngine.setRecordingMode(true);

    let stream: MediaStream;
    try {
      const acquired = await requestRecordingStream(request.signal);
      if (!acquired) return;
      if (request.signal.aborted) {
        releaseRecorder(null, acquired);
        return;
      }
      setWaiting(false);
      stream = acquired;
    } catch (err) {
      if (request.signal.aborted) return;
      cancelRecording();
      const reason = classifyMicError(err);
      const errName = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
      const diagTag = errName ? ` (${errName})` : '';
      setMicErrorReason(reason);
      if (reason === 'denied') {
        setMicPermState('denied');
        setShowPermGuide(true);
        setError(
          t(
            lang,
            `网页仍未拿到麦克风权限${diagTag}。若你刚在系统/浏览器里改为允许，请先点下方「刷新当前页」使其生效，或按下方 2 步核对。`,
            `Microphone access is still blocked${diagTag}. If you just allowed it in Settings, tap "Refresh page" below so the browser reloads the permission.`
          )
        );
      } else if (reason === 'not_found') {
        setError(t(lang, `未检测到可用麦克风${diagTag}，请检查耳机或系统声音输入设备`, `No microphone detected${diagTag} — check your headset or audio input`));
      } else if (reason === 'busy') {
        setError(t(lang, `麦克风正被其他通话或应用占用${diagTag}，稍后再试一次吧`, `Microphone is busy in another app${diagTag} — close it and try again`));
      } else {
        setShowPermGuide(true);
        setError(
          t(
            lang,
            `暂时无法访问麦克风${diagTag}，请按下方指引核对或直接导入一段语音文件`,
            `Could not access microphone${diagTag} — check permissions below or upload an audio clip`
          )
        );
      }
      return;
    }

    try {
      setMicPermState('granted');
      setShowPermGuide(false);
      streamRef.current = stream;
      const mimeType = pickRecorderMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 })
          : new MediaRecorder(stream);
      } catch {
        try {
          recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        } catch {
          recorder = new MediaRecorder(stream);
        }
      }
      recorderRef.current = recorder;
      chunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSec(0);
      setDraftBlob(null);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onerror = () => {
        cancelRecording();
        setError(t(lang, '录音中断，请重试。', 'Recording interrupted. Please try again.'));
      };
      recorder.onstop = () => {
        if (request.signal.aborted) return;
        cancelRecording();
        const durationSec = Math.max(
          1,
          Math.min(MAX_RECORD_SEC, Math.round((Date.now() - recordStartRef.current) / 1000))
        );
        const fallbackMime = clientEnv === 'ios_safari' || clientEnv === 'ios_other_browser' ? 'audio/mp4' : 'audio/webm';
        const actualMime = (recorder.mimeType || mimeType || fallbackMime).split(';')[0];
        const blob = new Blob(chunksRef.current, { type: actualMime });
        if (blob.size < 200) {
          setError(t(lang, '录音时间太短啦，多说两秒吧', 'Recording was too short — try speaking for a couple seconds'));
          return;
        }
        const url = URL.createObjectURL(blob);
        setDraftBlob({ blob, url, mime: actualMime, durationSec });
      };

      if (restoredBgMuteRef.current === null) {
        restoredBgMuteRef.current = audioEngine.getMuted();
        audioEngine.setMuted(true);
      }
      recorder.start();
      startWaveMeter(stream);
      triggerHaptic(12);
      setJustUploadedId(null);
      setRecording(true);
      window.setTimeout(() => {
        recorderCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSec(Math.min(MAX_RECORD_SEC, elapsed));
        if (elapsed >= MAX_RECORD_SEC) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      cancelRecording();
      const errName = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
      const diagTag = errName ? ` (${errName})` : '';
      setShowPermGuide(true);
      setError(
        t(
          lang,
          `麦克风已允许，但当前浏览器录音组件启动失败${diagTag}，可点「刷新当前页」重试或直接导入手机短语音`,
          `Microphone was allowed, but the browser recorder failed to start${diagTag} — try refreshing or uploading a short clip`
        )
      );
    }
  };

  const handleAudioFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    if (file.size > 185_000) {
      setError(
        t(
          lang,
          '所选语音文件超过 180 KB，请选一段 15 秒以内的短语音（如 m4a / mp3 / webm）',
          'Audio file is over 180 KB — please pick a short clip under 15 seconds'
        )
      );
      return;
    }
    const url = URL.createObjectURL(file);
    let durationSec = 8;
    try {
      durationSec = await new Promise<number>((resolve) => {
        const probe = new Audio(url);
        probe.onloadedmetadata = () => {
          const d = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 8;
          resolve(Math.max(1, Math.min(18, d)));
        };
        probe.onerror = () => resolve(8);
        window.setTimeout(() => resolve(8), 1500);
      });
    } catch {
      durationSec = 8;
    }
    const mime = (file.type || 'audio/mp4').split(';')[0];
    setDraftBlob({ blob: file, url, mime, durationSec });
  };

  const handleCopyRoomUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split('#')[0]);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleUpload = async () => {
    if (!draftBlob || uploading) return;
    setUploading(true);
    setError(null);
    try {
      const dataBase64 = await blobToBase64(draftBlob.blob);
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/media/voice`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': seatToken ?? '',
        },
        body: JSON.stringify({
          memberId: selfId,
          mimeType: draftBlob.mime,
          dataBase64,
          durationSec: draftBlob.durationSec,
          caption: caption.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        id?: string;
        snapshot?: RoomSnapshot;
        selfId?: string;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.snapshot) {
        throw new Error(data.message || 'UPLOAD_FAILED');
      }
      triggerHaptic([12, 24, 14]);
      audioEngine.playGentleChime('vinyl');
      onUploaded(data.snapshot, data.selfId ?? selfId);
      const uploadedId = data.id ?? data.snapshot.sillVoices?.[0]?.id ?? null;
      setSelectedId(uploadedId);
      setJustUploadedId(uploadedId);
      setDraftBlob(null);
      setCaption('');
      restoreBackgroundAudio();
      window.setTimeout(() => {
        turntableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
    } catch (err) {
      setError(
        err instanceof Error && err.message.includes('large')
          ? t(lang, '这段音频体积略大，录短几秒（10 秒内）试试吧', 'Voice clip is a bit too large — try keeping it under 12s')
          : t(lang, '压制黑胶失败，请检查网络后再试', 'Failed to save voice vinyl, please retry')
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (voiceId: string) => {
    if (deletingId !== voiceId) {
      setDeletingId(voiceId);
      window.setTimeout(() => setDeletingId((c) => (c === voiceId ? null : c)), 2600);
      return;
    }
    setDeletingId(null);
    if (playingId === voiceId) stopPlayback();
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/media/${encodeURIComponent(voiceId)}?memberId=${encodeURIComponent(selfId)}`,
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
      setError(t(lang, '撤下失败，请稍后重试', 'Could not remove voice note, please retry'));
    }
  };

  return (
    <ModalDialog
      lang={lang}
      title={
        <span className="inline-flex items-center gap-2">
          <Disc3 className="w-4 h-4" style={{ color: 'var(--terracotta)' }} />
          {t(lang, '窗台黑胶留声机', 'Windowsill Voice Vinyl')}
        </span>
      }
      subtitle={t(
        lang,
        '留一段 15 秒以内的真实声音：一句晚安、窗外雨声，或刚忙完的一声叹气（自动保留最近 3 张黑胶）。',
        'Leave a 15-second real voice note: a soft goodnight, rain outside, or a warm hello (keeps latest 3 vinyls).'
      )}
      onClose={() => {
        releaseSession();
        stopPlayback();
        onClose();
      }}
    >
      <div className="space-y-4">
        {/* Saved Confirmation Banner (scrolls into view immediately after upload) */}
        {justUploadedId && (
          <div
            role="status"
            className="rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2"
            style={{
              backgroundColor: 'var(--sage-soft)',
              border: '1px solid var(--sage)',
              color: 'var(--ink)',
            }}
          >
            <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--sage)' }} />
            <div className="space-y-0.5">
              <p className="font-semibold" style={{ color: 'var(--sage)' }}>
                {t(lang, '已放到窗台留声机！', 'Placed on the windowsill turntable!')}
              </p>
              <p style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '点下方「放上唱针听听」即可立刻回听；关掉弹窗后，随时点窗台下方的「窗台留声机」就能找到。',
                  'Tap “Spin & Listen” below to replay right away, or open “Voice Vinyl” under the sill anytime.'
                )}
              </p>
            </div>
          </div>
        )}

        {/* Turntable Showcase */}
        <div
          ref={turntableRef}
          className="rounded-2xl p-4 flex items-center gap-4 transition-colors"
          style={{
            backgroundColor: recording ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
            border: `1px solid ${
              recording
                ? 'var(--terracotta)'
                : justUploadedId && activeVoice?.id === justUploadedId
                ? 'var(--sage)'
                : 'var(--border-warm)'
            }`,
          }}
        >
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            {recording && (
              <span
                className="absolute inset-0 rounded-full animate-ping opacity-30"
                style={{ backgroundColor: 'var(--terracotta)' }}
              />
            )}
            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center shadow-md ${
                playingId || recording ? 'animate-spin' : ''
              }`}
              style={{
                background:
                  'radial-gradient(circle at center, #C07A58 0 24%, #262927 25% 44%, #333835 45% 47%, #222523 48% 72%, #353A37 73% 75%, #1D201E 76% 100%)',
                animationDuration: recording ? '3.2s' : '6s',
              }}
            >
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#FCF9F4' }} />
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            {recording ? (
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: '#D94B3D' }} />
                  <span className="text-xs font-semibold" style={{ color: 'var(--terracotta)' }}>
                    {t(lang, `正在刻录新黑胶 · ${recordSec}s / ${MAX_RECORD_SEC}s`, `Recording vinyl · ${recordSec}s / ${MAX_RECORD_SEC}s`)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '对着手机正常说话即可，录完会在下方先给你试听，满意再摆上窗台。', 'Speak naturally — you can preview it right below before placing it on the sill.')}
                </p>
              </div>
            ) : activeVoice ? (
              <>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <AvatarIcon avatar={activeVoice.authorAvatar} size={20} />
                  <span className="text-xs font-semibold truncate">{activeVoice.authorName}</span>
                  <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                    · {activeVoice.durationSec}s · {formatAgo(lang, activeVoice.createdAt)}
                  </span>
                  {justUploadedId === activeVoice.id && (
                    <span
                      className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                    >
                      {t(lang, '刚录好', 'Just saved')}
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium leading-snug break-words">
                  {activeVoice.caption || t(lang, '一段留在窗台上的轻声留声', 'A quiet voice note left on the sill')}
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={loadingPlayId === activeVoice.id || waiting || recording}
                    onClick={() => void handleTogglePlay(activeVoice)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    {playingId === activeVoice.id ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>{t(lang, '暂停', 'Pause')}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>
                          {loadingPlayId === activeVoice.id
                            ? t(lang, '放上唱针…', 'Loading...')
                            : t(lang, '放上唱针听听', 'Spin & Listen')}
                        </span>
                      </>
                    )}
                  </button>
                  {activeVoice.authorId === selfId && activeVoice.listenedBy.some((id) => id !== selfId) && (
                    <span className="text-[11px] font-medium inline-flex items-center gap-1" style={{ color: 'var(--sage)' }}>
                      <Check className="w-3 h-3" />
                      {t(lang, 'TA 已听过', 'Listened')}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <p className="text-sm font-semibold">{t(lang, '唱盘还是空的', 'Turntable is waiting')}</p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '录下你们的第一张窗台黑胶，下次 TA 推门点开唱机就能听见你的声音。', 'Record your first voice vinyl — next time they tap the player, they hear you.')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Voice Vinyl Shelf (up to 3 latest) */}
        {voices.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold px-0.5" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, `最近留声（${voices.length}/3）`, `Recent vinyls (${voices.length}/3)`)}
            </p>
            <div className="space-y-1.5">
              {voices.map((v) => {
                const isSelected = activeVoice?.id === v.id;
                const isUnheard = v.authorId !== selfId && !v.listenedBy.includes(selfId);
                return (
                  <div
                    key={v.id}
                    className="rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: isSelected ? 'var(--sage-soft)' : 'var(--bg-muted)',
                      border: `1px solid ${isSelected ? 'var(--sage)' : 'transparent'}`,
                    }}
                  >
                    <button
                      type="button"
                      disabled={waiting || recording}
                      onClick={() => void handleTogglePlay(v)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer min-h-[36px]"
                    >
                      <Volume2
                        className="w-4 h-4 shrink-0"
                        style={{ color: playingId === v.id ? 'var(--terracotta)' : 'var(--sage)' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold truncate">{v.authorName}</span>
                          <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                            {v.durationSec}s · {formatAgo(lang, v.createdAt)}
                          </span>
                          {isUnheard && (
                            <span
                              className="text-[11px] font-semibold px-1.5 rounded-full"
                              style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                            >
                              {t(lang, '未听', 'New')}
                            </span>
                          )}
                        </div>
                        {v.caption && (
                          <p className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
                            {v.caption}
                          </p>
                        )}
                      </div>
                    </button>
                    {v.authorId === selfId && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(v.id)}
                        className="min-h-[34px] px-2 rounded-lg text-xs cursor-pointer shrink-0 inline-flex items-center gap-1"
                        style={{
                          color: deletingId === v.id ? 'var(--terracotta)' : 'var(--ink-faint)',
                          backgroundColor: deletingId === v.id ? 'var(--terracotta-soft)' : 'transparent',
                        }}
                        aria-label={t(lang, '撤下这段留声', 'Remove this voice note')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {deletingId === v.id && <span>{t(lang, '确认撤下', 'Confirm')}</span>}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Recorder Composer */}
        <div
          ref={recorderCardRef}
          className="rounded-2xl p-3.5 space-y-3 transition-colors"
          style={{
            backgroundColor: recording
              ? 'var(--terracotta-soft)'
              : draftBlob
              ? 'var(--sage-soft)'
              : 'var(--bg-card)',
            border: `1.5px solid ${
              recording
                ? 'var(--terracotta)'
                : draftBlob
                ? 'var(--sage)'
                : 'var(--border-warm)'
            }`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
              {recording ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ backgroundColor: '#D94B3D' }} />
                  <span style={{ color: 'var(--terracotta)' }}>
                    {t(lang, '正在录音中… 请说话', 'Recording live… speak now')}
                  </span>
                </>
              ) : draftBlob ? (
                <>
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
                  <span style={{ color: 'var(--sage)' }}>
                    {t(lang, `刚录好（${draftBlob.durationSec}s）· 试听满意就放上窗台`, `Recorded (${draftBlob.durationSec}s) · Preview & save`)}
                  </span>
                </>
              ) : (
                t(lang, '录一张新黑胶（≤ 15 秒）', 'Record a new vinyl (≤ 15s)')
              )}
            </span>
            {recording && (
              <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--terracotta)' }}>
                {String(recordSec).padStart(2, '0')}s / {MAX_RECORD_SEC}s
              </span>
            )}
          </div>

          <input
            ref={audioFileInputRef}
            type="file"
            accept="audio/*"
            onChange={(e) => void handleAudioFilePick(e)}
            className="hidden"
          />

          {!draftBlob ? (
            <div className="space-y-2.5">
              {recording && (
                <div
                  className="rounded-xl px-3 py-3 space-y-2.5"
                  style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
                >
                  {/* Live reactive voice waveform */}
                  <div
                    className="h-10 flex items-center justify-center gap-1.5"
                    aria-hidden="true"
                  >
                    {waveLevels.map((lvl, idx) => (
                      <span
                        key={idx}
                        className="w-1.5 rounded-full transition-[height] duration-75"
                        style={{
                          height: `${Math.round(8 + lvl * 30)}px`,
                          backgroundColor: idx % 3 === 0 ? 'var(--terracotta)' : 'var(--sage)',
                          opacity: 0.55 + lvl * 0.45,
                        }}
                      />
                    ))}
                  </div>
                  {/* 15s linear progress bar */}
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-muted)' }}>
                    <div
                      className="h-full rounded-full transition-[width] duration-200"
                      style={{
                        width: `${Math.min(100, Math.max(4, (recordSec / MAX_RECORD_SEC) * 100))}%`,
                        backgroundColor: 'var(--terracotta)',
                      }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={Boolean(loadingPlayId)}
                onClick={() => waiting ? cancelRecording() : recording ? stopRecording() : void startRecording()}
                className="w-full min-h-[48px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99]"
                style={{
                  backgroundColor: recording ? 'var(--terracotta-fill)' : 'var(--sage-soft)',
                  color: recording ? 'var(--on-terracotta)' : 'var(--sage)',
                }}
              >
                {waiting ? t(lang, '等待麦克风授权 · 取消', 'Waiting for permission · Cancel') : recording ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>
                      {t(lang, `点击完成录音（已录 ${recordSec} 秒）`, `Tap to finish (${recordSec}s)`)}
                    </span>
                  </>
                ) : micPermState === 'denied' || micErrorReason === 'denied' ? (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>{t(lang, '已开权限？点此重新检测并录音', 'Allowed it? Retry recording')}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>{t(lang, '点击开始轻声录音', 'Tap to start recording')}</span>
                  </>
                )}
              </button>

              {!recording && !waiting && (
                <div className="flex items-center justify-between gap-2 text-xs px-0.5">
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 min-h-[34px] font-medium cursor-pointer"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{t(lang, '或导入手机短语音', 'Or upload a short clip')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPermGuide((v) => !v)}
                    aria-expanded={showPermGuide}
                    className="inline-flex items-center gap-1 min-h-[34px] font-medium cursor-pointer"
                    style={{ color: micPermState === 'denied' ? 'var(--terracotta)' : 'var(--ink-faint)' }}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{t(lang, '开不了麦克风？', 'Mic help?')}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Handcrafted Draft Preview Player */}
              <div
                className="rounded-xl p-2.5 flex items-center gap-3"
                style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
              >
                <button
                  type="button"
                  onClick={() => void handleToggleDraftPreview()}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer transition-transform active:scale-95"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  {draftPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>{t(lang, '暂停试听', 'Pause')}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>{t(lang, '试听这段录音', 'Preview clip')}</span>
                    </>
                  )}
                </button>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-muted)' }}>
                    <div
                      className="h-full rounded-full transition-[width] duration-150"
                      style={{
                        width: `${Math.round(draftProgress * 100)}%`,
                        backgroundColor: 'var(--sage)',
                      }}
                    />
                  </div>
                  <p className="text-[11px] tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                    {draftPlaying
                      ? t(lang, '正在试听刚刚录好的声音…', 'Playing your new voice clip…')
                      : t(lang, `时长 ${draftBlob.durationSec} 秒 · 点下方按钮即可保存到窗台`, `${draftBlob.durationSec}s · Tap save below to put on sill`)}
                  </p>
                </div>
              </div>
              <div>
                <label htmlFor={captionId} className="sr-only">
                  {t(lang, '给这张黑胶写个小标题', 'Optional label for this vinyl')}
                </label>
                <input
                  id={captionId}
                  type="text"
                  maxLength={36}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={t(lang, '加个小标题（选填：晚安啦 / 今晚的雨声）', 'Optional note (e.g. Goodnight / Rain outside)')}
                  className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                />
              </div>
              {voices.length >= 3 && <p role="status" className="text-xs">{t(lang, '保存后，最早的一段留声将被替换。', 'Saving will replace the oldest voice note.')}</p>}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setDraftBlob(null);
                    restoreBackgroundAudio();
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)', border: '1px solid var(--border-warm)' }}
                >
                  {t(lang, '重录', 'Retake')}
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => void handleUpload()}
                  className="flex-1 min-h-[44px] px-4 rounded-xl text-sm font-semibold cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-55"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  {uploading
                    ? t(lang, '正在摆上窗台…', 'Placing on sill...')
                    : t(lang, `放到窗台留声机（${draftBlob.durationSec}s）`, `Place on sill (${draftBlob.durationSec}s)`)}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs px-3 py-2 rounded-xl leading-relaxed"
              style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
            >
              {error}
            </p>
          )}

          {showPermGuide && !waiting && !recording && !draftBlob && (
            <div
              data-testid="mic-permission-guide"
              className="rounded-xl p-3 space-y-2 text-xs leading-relaxed"
              style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
            >
              <p className="font-semibold" style={{ color: 'var(--ink)' }}>
                {micGuide.title}
              </p>
              <ol className="space-y-1 list-decimal pl-4" style={{ color: 'var(--ink-soft)' }}>
                {micGuide.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t(lang, '重新检测并录音', 'Retry recording')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void reloadToLatestVersion()}
                  className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg font-medium cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)', border: '1px solid var(--border-warm)' }}
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t(lang, '刷新当前页使权限生效', 'Refresh page')}</span>
                </button>
                {micGuide.canSuggestExternalBrowser && (
                  <button
                    type="button"
                    onClick={() => void handleCopyRoomUrl()}
                    className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg font-medium cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)', border: '1px solid var(--border-warm)' }}
                  >
                    {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>
                      {copiedUrl
                        ? t(lang, '已复制链接，去浏览器粘贴即可 ✓', 'Link copied ✓')
                        : t(lang, '复制链接去浏览器打开', 'Copy link for browser')}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
