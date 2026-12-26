import type { SoundTrackId } from '@shared/protocol';

/**
 * TwoNook Hybrid Audio Engine (v2.1 — On-Demand PCM Synthesizer + Mobile Lock-Screen Resilient):
 *
 * - Lightweight shell bundled with LandingView / RoomView (zero DSP bloat on initial paint).
 * - Heavy 32 kHz stereo PCM track synthesizer (`./audioTracks`) is dynamically imported only when
 *   ambient audio playback is requested, keeping initial JS lean while preserving 100% offline
 *   WAV Blob + persistent HTML5 `<audio loop playsinline>` + MediaSession lock-screen resilience.
 * - Bounded LRU cache (max 3 Blob URLs) revokes evicted object URLs to keep mobile memory low.
 * - Micro-SFX chimes stay on Web Audio API with DynamicsCompressorNode limiting.
 */

const TRACK_LABELS_ZH: Record<SoundTrackId, string> = {
  rain: '窗外细雨',
  ocean: '海浪拍岸',
  fireplace: '暖炉柴火',
  christmas: '铃儿响叮当 · 圣诞八音盒',
  stream: '泉水叮咚',
  bowl: '治愈颂钵',
  wind: '夜晚林风',
  pink: '柔和粉噪',
  jog_beat: '轻跑韵律 · 128 BPM',
  cardio_rhythm: '跳操节拍 · 136 BPM',
};

// Minimal valid 1-sample silent PCM WAV data URI used to synchronously bless <audio>
// inside an iOS Safari / WeChat user gesture before async chunk loading finishes.
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const MAX_CACHED_TRACK_URLS = 3;

type AudioTracksModule = typeof import('./audioTracks');

class TwoNookAudioEngine {
  private audioEl: HTMLAudioElement | null = null;
  private audioBlessed = false;
  private tracksModulePromise: Promise<AudioTracksModule> | null = null;
  private wavUrlCache = new Map<string, string>();

  // Separate lightweight Web Audio context exclusively for zero-latency micro-SFX chimes
  private sfxCtx: AudioContext | null = null;
  private sfxComp: DynamicsCompressorNode | null = null;

  private currentTrack: SoundTrackId | null = null;
  private currentSecondaryTrack: SoundTrackId | null = null;
  private isPlaying = false;
  private volume = 0.72;
  private muted = false;
  private playSeq = 0;
  private stateListeners = new Set<(running: boolean) => void>();
  private visibilityBound = false;
  private recordingMode = false;
  private pausedForRecording = false;

  public onStateChange(listener: (running: boolean) => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private notifyState(running: boolean): void {
    for (const fn of this.stateListeners) {
      fn(running);
    }
  }

  public isRunning(): boolean {
    return Boolean(this.audioEl && !this.audioEl.paused && this.isPlaying);
  }

  private assertPlaybackAudioSession(): void {
    if (this.recordingMode) return;
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Unsupported browser
    }
  }

  /**
   * Switches iOS Safari AudioSession between 'play-and-record' and 'playback'
   * and pauses background <audio> while recording so getUserMedia({ audio: true })
   * is never blocked by output-only AVAudioSession mode on iOS 17+.
   */
  public setRecordingMode(active: boolean): void {
    this.recordingMode = active;
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) {
        nav.audioSession.type = active ? 'play-and-record' : 'playback';
      }
    } catch {
      // Unsupported browser
    }
    if (active) {
      if (this.audioEl && !this.audioEl.paused) {
        this.pausedForRecording = true;
        this.audioEl.pause();
      }
    } else if (this.pausedForRecording) {
      this.pausedForRecording = false;
      if (this.isPlaying && !this.muted && this.audioEl && this.audioEl.paused) {
        void this.audioEl.play().catch(() => {});
      }
    }
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audioEl) {
      this.assertPlaybackAudioSession();
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      el.volume = this.volume;
      el.muted = this.muted;

      el.addEventListener('playing', () => {
        if (this.isPlaying) {
          this.notifyState(true);
        }
      });
      el.addEventListener('pause', () => {
        if (!this.isPlaying) {
          this.notifyState(false);
        }
      });

      this.audioEl = el;
    }

    if (!this.visibilityBound && typeof document !== 'undefined') {
      this.visibilityBound = true;
      const tryResume = () => {
        if (this.isPlaying && !this.muted && this.audioEl && this.audioEl.paused) {
          this.assertPlaybackAudioSession();
          void this.audioEl.play().catch(() => {});
        }
      };
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) tryResume();
      });
      window.addEventListener('pageshow', tryResume);
    }

    return this.audioEl;
  }

  private blessAudioElementSynchronously(el: HTMLAudioElement): void {
    if (this.audioBlessed) return;
    try {
      el.src = SILENT_WAV_DATA_URI;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        void p
          .then(() => {
            this.audioBlessed = true;
          })
          .catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  private loadTracksModule(): Promise<AudioTracksModule> {
    if (!this.tracksModulePromise) {
      this.tracksModulePromise = import('./audioTracks').catch((err) => {
        this.tracksModulePromise = null;
        throw err;
      });
    }
    return this.tracksModulePromise;
  }

  private async getOrBuildWavUrl(
    track: SoundTrackId,
    secondaryTrack: SoundTrackId | null
  ): Promise<string> {
    const key = `${track}|${secondaryTrack ?? ''}`;
    const existing = this.wavUrlCache.get(key);
    if (existing) {
      // Refresh LRU recency
      this.wavUrlCache.delete(key);
      this.wavUrlCache.set(key, existing);
      return existing;
    }

    const mod = await this.loadTracksModule();
    // Re-check cache in case a concurrent call built the same key while awaiting import
    const raced = this.wavUrlCache.get(key);
    if (raced) return raced;

    const blob = mod.buildTrackWavBlob(track, secondaryTrack);
    const url = URL.createObjectURL(blob);
    this.wavUrlCache.set(key, url);

    while (this.wavUrlCache.size > MAX_CACHED_TRACK_URLS) {
      const oldest = this.wavUrlCache.entries().next().value as [string, string] | undefined;
      if (!oldest) break;
      const [oldKey, oldUrl] = oldest;
      // Never revoke the URL currently loaded in <audio>
      if (this.audioEl?.src === oldUrl) break;
      this.wavUrlCache.delete(oldKey);
      try {
        URL.revokeObjectURL(oldUrl);
      } catch {
        // ignore
      }
    }

    return url;
  }

  private updateMediaSession(
    track: SoundTrackId,
    secondaryTrack: SoundTrackId | null,
    playing: boolean
  ): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const label = secondaryTrack
        ? `${TRACK_LABELS_ZH[track]} + ${TRACK_LABELS_ZH[secondaryTrack]}`
        : TRACK_LABELS_ZH[track];
      const origin = window.location.origin;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: label,
        artist: 'TwoNook · 两个人的安静角落',
        album: 'Quiet Sanctuary',
        artwork: [
          { src: `${origin}/icon-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${origin}/icon-512.png`, sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => {
        if (this.currentTrack) {
          void this.playTrack(this.currentTrack, true, this.currentSecondaryTrack);
        }
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        this.audioEl?.pause();
        this.isPlaying = false;
        this.notifyState(false);
        if ('mediaSession' in navigator) {
          navigator.mediaSession.playbackState = 'paused';
        }
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        this.stop();
      });
    } catch {
      // Ignore MediaSession errors on older browsers
    }
  }

  private ensureSfxContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.sfxCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.assertPlaybackAudioSession();
      this.sfxCtx = new AudioCtx();
      this.sfxComp = this.sfxCtx.createDynamicsCompressor();
      this.sfxComp.threshold.value = -6;
      this.sfxComp.ratio.value = 6;
      this.sfxComp.connect(this.sfxCtx.destination);
    }
    return this.sfxCtx;
  }

  /** Call synchronously inside user gestures to wake audio session on iOS Safari & WeChat */
  public unlock(): void {
    this.assertPlaybackAudioSession();
    const ctx = this.ensureSfxContext();
    if (ctx && ctx.state !== 'running') {
      try {
        const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // ignore
      }
      void ctx.resume().catch(() => {});
    }
    const el = this.ensureAudioElement();
    if (el && !this.audioBlessed && !this.isPlaying) {
      this.blessAudioElementSynchronously(el);
    } else if (this.isPlaying && !this.muted && el && el.paused) {
      void el.play().catch(() => {});
    }
  }

  public async playTrack(
    track: SoundTrackId,
    fromUserGesture = false,
    secondaryTrack: SoundTrackId | null = null
  ): Promise<boolean> {
    const el = this.ensureAudioElement();
    if (!el) return false;

    const mySeq = ++this.playSeq;
    const cleanSecondary = secondaryTrack && secondaryTrack !== track ? secondaryTrack : null;
    const key = `${track}|${cleanSecondary ?? ''}`;
    const sameTrack =
      this.currentTrack === track && this.currentSecondaryTrack === cleanSecondary;

    this.currentTrack = track;
    this.currentSecondaryTrack = cleanSecondary;
    this.isPlaying = true;

    if (fromUserGesture) {
      this.assertPlaybackAudioSession();
      if (!this.wavUrlCache.has(key)) {
        // Bless <audio> synchronously inside user gesture before awaiting dynamic import
        this.blessAudioElementSynchronously(el);
      }
    }

    let wavUrl: string;
    try {
      wavUrl = await this.getOrBuildWavUrl(track, cleanSecondary);
    } catch {
      if (mySeq !== this.playSeq) return !el.paused;
      this.isPlaying = false;
      this.notifyState(false);
      return false;
    }

    if (mySeq !== this.playSeq || !this.isPlaying) {
      return !el.paused;
    }

    if (!sameTrack || el.src !== wavUrl) {
      el.src = wavUrl;
      el.currentTime = 0;
    }
    el.volume = this.volume;
    el.muted = this.muted;

    try {
      await el.play();
      this.audioBlessed = true;
      if (mySeq !== this.playSeq) return !el.paused;
      this.updateMediaSession(track, cleanSecondary, true);
      this.notifyState(true);
      return true;
    } catch {
      if (mySeq !== this.playSeq) return !el.paused;
      this.notifyState(false);
      return false;
    }
  }

  public stop(): void {
    this.playSeq++;
    this.isPlaying = false;
    this.currentTrack = null;
    this.currentSecondaryTrack = null;
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'none';
      } catch {
        // ignore
      }
    }
    this.notifyState(false);
  }

  public setVolume(vol: number): void {
    this.volume = Math.min(Math.max(vol, 0), 1);
    if (this.audioEl) {
      try {
        this.audioEl.volume = this.volume;
      } catch {
        // iOS Safari volume is hardware-controlled (read-only)
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audioEl) {
      this.audioEl.muted = muted;
    }
  }

  public getMuted(): boolean {
    return this.muted;
  }

  public isAudioUnlocked(): boolean {
    return this.isRunning();
  }

  private renderChimeNow(
    ctx: AudioContext,
    variant: 'nudge' | 'reveal' | 'purr' | 'windchime' | 'lamp' | 'vinyl' | 'jingle'
  ): void {
    if (!this.sfxComp || this.muted) return;
    const now = ctx.currentTime;

    if (variant === 'jingle') {
      const notes = [659.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = now + i * 0.11;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.2, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.65);
        osc.connect(gain);
        gain.connect(this.sfxComp!);
        osc.start(start);
        osc.stop(start + 0.7);
      });
      return;
    }

    if (variant === 'purr') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.value = 118;
      lfo.type = 'sine';
      lfo.frequency.value = 24;
      lfoGain.gain.value = 0.11;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      osc.connect(gain);
      gain.connect(this.sfxComp);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.75);
      lfo.stop(now + 0.75);
      return;
    }

    if (variant === 'lamp') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.045);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(this.sfxComp);
      osc.start(now);
      osc.stop(now + 0.1);
      return;
    }

    if (variant === 'windchime') {
      const chimeNotes = [1046.5, 1318.5, 1567.98, 2093.0];
      chimeNotes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = now + i * 0.075;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.05);
        osc.connect(gain);
        gain.connect(this.sfxComp!);
        osc.start(start);
        osc.stop(start + 1.1);
      });
      return;
    }

    if (variant === 'vinyl') {
      const chord = [261.63, 329.63, 392.0, 493.88];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        lp.type = 'lowpass';
        lp.frequency.value = 900;
        const start = now + i * 0.05;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 1.35);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(this.sfxComp!);
        osc.start(start);
        osc.stop(start + 1.4);
      });
      return;
    }

    const notes = variant === 'reveal' ? [392.0, 493.88, 587.33] : [440.0, 554.37];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = now + i * 0.085;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.62);
      osc.connect(gain);
      gain.connect(this.sfxComp!);
      osc.start(start);
      osc.stop(start + 0.66);
    });
  }

  public playPentatonicNote(noteIndex: number, timbre: 'chime' | 'echo' = 'chime'): void {
    if (this.muted) return;
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    // C-major pentatonic scale (C5, D5, E5, G5, A5) — every combination sounds harmonious
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0];
    const safeIdx = Math.max(0, Math.min(scale.length - 1, Math.floor(noteIndex) || 0));
    const freq = scale[safeIdx];

    const trigger = () => {
      if (!this.sfxComp || this.muted || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (timbre === 'echo') {
        // Warm Sky-inspired resonant call: gentle fundamental + airy octave overtone
        const fundamental = freq * 0.5;
        [
          { f: fundamental, peak: 0.16, dur: 1.45, attack: 0.045, type: 'sine' as OscillatorType },
          { f: freq, peak: 0.09, dur: 1.15, attack: 0.06, type: 'triangle' as OscillatorType },
        ].forEach(({ f, peak, dur, attack, type }) => {
          const osc = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(f, now);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1600, now);
          gain.gain.setValueAtTime(0.0008, now);
          gain.gain.linearRampToValueAtTime(peak, now + attack);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
          osc.connect(lp);
          lp.connect(gain);
          gain.connect(this.sfxComp!);
          osc.start(now);
          osc.stop(now + dur + 0.05);
        });
        return;
      }

      // Crystalline glass wind-chime note: clear sine + soft 2nd harmonic shimmer
      [
        { f: freq, peak: 0.2, dur: 1.3 },
        { f: freq * 2.003, peak: 0.055, dur: 0.65 },
      ].forEach(({ f, peak, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.0008, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        osc.connect(gain);
        gain.connect(this.sfxComp!);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      });
    };

    if (ctx.state === 'running') {
      trigger();
    } else {
      void ctx
        .resume()
        .then(trigger)
        .catch(() => {});
    }
  }

  public playGentleChime(
    variant: 'nudge' | 'reveal' | 'purr' | 'windchime' | 'lamp' | 'vinyl' | 'jingle' = 'nudge'
  ): void {
    if (this.muted) return;
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    if (ctx.state === 'running') {
      this.renderChimeNow(ctx, variant);
    } else {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') {
            this.renderChimeNow(ctx, variant);
          }
        })
        .catch(() => {});
    }
  }
}

export const audioEngine = new TwoNookAudioEngine();
