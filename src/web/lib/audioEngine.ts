import type { SoundTrackId } from '@shared/protocol';

/**
 * Pure Web Audio API ambient soundscape & micro-SFX synthesizer for TwoNook.
 * - Zero audio file downloads / zero bandwidth cost
 * - Audible-band pre-filtering before RMS normalization (-12 dBFS) so phone & laptop speakers reproduce all 4 tracks clearly
 * - Master DynamicsCompressorNode prevents clipping at any volume
 * - iOS Safari & WeChat WebView unlock (audioSession.type = 'playback' + silent buffer kick + awaited resume)
 */

const TARGET_RMS = Math.pow(10, -11 / 20); // ~0.282 (-11 dBFS)

/** Remove inaudible sub-bass / DC offset (< ~80Hz) before RMS calc so phone speakers don't lose loudness */
function highPassDcBlock(data: Float32Array, alpha = 0.988): void {
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = alpha * (prevOut + x - prevIn);
    prevIn = x;
    prevOut = y;
    data[i] = y;
  }
}

function normalizeBufferRms(buffer: AudioBuffer, targetRms = TARGET_RMS): void {
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    highPassDcBlock(data);

    let sumSq = 0;
    for (let i = 0; i < data.length; i++) {
      sumSq += data[i] * data[i];
    }
    const rms = Math.sqrt(sumSq / data.length);
    if (rms < 1e-6) continue;
    const scale = targetRms / rms;
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.tanh(data[i] * scale * 0.85) * 0.96;
    }
  }
}

function crossfadeLoop(out: Float32Array, sampleRate: number, fadeSec = 0.22): void {
  const fade = Math.min(Math.floor(sampleRate * fadeSec), Math.floor(out.length / 4));
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    const tailIdx = out.length - fade + i;
    out[tailIdx] = out[tailIdx] * (1 - t) + out[i] * t;
  }
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 8): AudioBuffer {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
    }
    crossfadeLoop(out, ctx.sampleRate, 0.22);
  }
  normalizeBufferRms(buffer);
  return buffer;
}

function createRainBuffer(ctx: AudioContext, seconds = 8): AudioBuffer {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let last = 0;
    let dropEnv = 0;
    let dropPhase = 0;
    let dropFreq = 1200;
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Steady natural rainfall bed
      b0 = 0.994 * b0 + white * 0.06;
      b1 = 0.975 * b1 + white * 0.15;
      b2 = 0.90 * b2 + white * 0.30;
      let sample = (b0 + b1 + b2) * 0.52 + white * 0.08;

      // Crisp gentle raindrops tapping glass/eaves
      if (Math.random() < 0.00095) {
        dropEnv = 0.45 + Math.random() * 0.55;
        dropFreq = 900 + Math.random() * 1900;
        dropPhase = 0;
      }
      if (dropEnv > 0.002) {
        dropPhase += (2 * Math.PI * dropFreq) / ctx.sampleRate;
        sample += (Math.sin(dropPhase) * 0.45 + white * 0.55) * dropEnv * 0.72;
        dropEnv *= 0.968;
      }

      last = last * 0.28 + sample * 0.72;
      out[i] = last;
    }
    crossfadeLoop(out, ctx.sampleRate, 0.25);
  }
  normalizeBufferRms(buffer);
  return buffer;
}

function createFireplaceBuffer(ctx: AudioContext, seconds = 8): AudioBuffer {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let warmBed = 0;
    let crackleEnv = 0;
    let popEnv = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Audible warm flame roar (kept in 120-500Hz range instead of inaudible sub-bass!)
      warmBed = warmBed * 0.92 + white * 0.08;
      let sample = warmBed * 2.2;

      // Soft resin wood crackle bursts
      if (Math.random() < 0.00085) {
        crackleEnv = 0.55 + Math.random() * 0.75;
      }
      if (crackleEnv > 0.002) {
        sample += white * crackleEnv * 0.95;
        crackleEnv *= 0.972;
      }

      // Crisp bright ember snap/pop
      if (Math.random() < 0.00055) {
        popEnv = 0.85 + Math.random() * 0.75;
      }
      if (popEnv > 0.003) {
        sample += (Math.random() > 0.5 ? 1 : -1) * popEnv * 1.1;
        popEnv *= 0.86;
      }

      out[i] = sample;
    }
    crossfadeLoop(out, ctx.sampleRate, 0.25);
  }
  normalizeBufferRms(buffer);
  return buffer;
}

class TwoNookAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private trackGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private buffers = new Map<string, AudioBuffer>();

  private currentTrack: SoundTrackId | null = null;
  private isPlaying = false;
  private volume = 0.72;
  private muted = false;
  private playSeq = 0;
  private stateListeners = new Set<(running: boolean) => void>();

  public onStateChange(listener: (running: boolean) => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      // Safari iOS silent-switch playback compatibility
      try {
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) {
          nav.audioSession.type = 'playback';
        }
      } catch {
        // Ignore if unsupported
      }

      this.ctx = new AudioCtx();
      this.ctx.onstatechange = () => {
        const running = this.ctx?.state === 'running';
        if (running && this.isPlaying && this.trackGain && this.ctx) {
          // Ensure track gain ramps cleanly once iOS Safari wakes AudioContext
          const now = this.ctx.currentTime;
          this.trackGain.gain.cancelScheduledValues(now);
          this.trackGain.gain.setTargetAtTime(1.0, now, 0.25);
        }
        for (const fn of this.stateListeners) {
          fn(running);
        }
      };
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -6;
      this.compressor.knee.value = 14;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.trackGain = this.ctx.createGain();
      this.trackGain.gain.value = 0.0001;

      this.trackGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }

    return this.ctx;
  }

  /** Must be called synchronously inside any user gesture to unlock iOS Safari & WeChat WebView audio */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Re-assert iOS playback session inside the gesture so mute switch doesn't silence audio
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore if unsupported
    }

    // Handle BOTH 'suspended' and iOS Safari's 'interrupted' state!
    if (ctx.state !== 'running') {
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
  }

  private stopNodesImmediate(
    sources: AudioScheduledSourceNode[],
    nodes: AudioNode[]
  ): void {
    for (const src of sources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Already stopped
      }
    }
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }
  }

  public async playTrack(track: SoundTrackId, fromUserGesture = false): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.trackGain) return false;

    if (fromUserGesture) {
      this.unlock();
    }
    const mySeq = ++this.playSeq;

    if (ctx.state !== 'running') {
      try {
        // Race resume() with a 500ms timeout because iOS Safari hangs resume() outside a user gesture!
        await Promise.race([
          ctx.resume(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 500)),
        ]);
      } catch {
        // Autoplay policy blocked resume outside gesture
      }
    }

    // Abort if a newer playTrack/stop superseded this call while awaiting resume
    if (mySeq !== this.playSeq) {
      return ctx.state === 'running';
    }

    if (this.isPlaying && this.currentTrack === track) {
      if (ctx.state === 'running') {
        const now = ctx.currentTime;
        this.trackGain.gain.cancelScheduledValues(now);
        this.trackGain.gain.setTargetAtTime(1.0, now, 0.25);
        this.setMuted(this.muted);
      }
      return ctx.state === 'running';
    }

    this.stopNodesImmediate(this.activeSources, this.activeNodes);
    this.activeSources = [];
    this.activeNodes = [];

    this.currentTrack = track;
    this.isPlaying = true;

    const now = ctx.currentTime;
    this.trackGain.gain.cancelScheduledValues(now);
    this.trackGain.gain.setValueAtTime(0.001, now);

    if (track === 'rain') {
      let rainBuf = this.buffers.get('rain');
      if (!rainBuf) {
        rainBuf = createRainBuffer(ctx, 8);
        this.buffers.set('rain', rainBuf);
      }
      let pinkBuf = this.buffers.get('pink');
      if (!pinkBuf) {
        pinkBuf = createPinkNoiseBuffer(ctx, 8);
        this.buffers.set('pink', pinkBuf);
      }

      // Layer 1: Crisp rain tapping glass with slow organic swell
      const src1 = ctx.createBufferSource();
      src1.buffer = rainBuf;
      src1.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 180;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;
      lp.Q.value = 0.5;

      const swellLfo = ctx.createOscillator();
      swellLfo.type = 'sine';
      swellLfo.frequency.value = 0.065;
      const swellDepth = ctx.createGain();
      swellDepth.gain.value = 550;
      swellLfo.connect(swellDepth);
      swellDepth.connect(lp.frequency);

      const g1 = ctx.createGain();
      g1.gain.value = 1.15;

      src1.connect(hp);
      hp.connect(lp);
      lp.connect(g1);
      g1.connect(this.trackGain);

      // Layer 2: Soft warm rain ambiance bed
      const src2 = ctx.createBufferSource();
      src2.buffer = pinkBuf;
      src2.loop = true;

      const warmLp = ctx.createBiquadFilter();
      warmLp.type = 'lowpass';
      warmLp.frequency.value = 780;

      const g2 = ctx.createGain();
      g2.gain.value = 0.5;

      src2.connect(warmLp);
      warmLp.connect(g2);
      g2.connect(this.trackGain);

      src1.start();
      src2.start(0, 2.3);
      swellLfo.start();

      this.activeSources.push(src1, src2, swellLfo);
      this.activeNodes.push(hp, lp, swellDepth, g1, warmLp, g2);
    } else if (track === 'fireplace') {
      let fireBuf = this.buffers.get('fireplace');
      if (!fireBuf) {
        fireBuf = createFireplaceBuffer(ctx, 8);
        this.buffers.set('fireplace', fireBuf);
      }

      // Layer 1: Crisp crackles & warm hearth presence
      const src1 = ctx.createBufferSource();
      src1.buffer = fireBuf;
      src1.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 4200;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.15;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 350;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);

      const g1 = ctx.createGain();
      g1.gain.value = 1.25;

      // Layer 2: Offset lower hearth warmth
      const src2 = ctx.createBufferSource();
      src2.buffer = fireBuf;
      src2.loop = true;
      src2.playbackRate.value = 0.88;

      const subLp = ctx.createBiquadFilter();
      subLp.type = 'lowpass';
      subLp.frequency.value = 480;

      const g2 = ctx.createGain();
      g2.gain.value = 0.7;

      src1.connect(lp);
      lp.connect(g1);
      g1.connect(this.trackGain);

      src2.connect(subLp);
      subLp.connect(g2);
      g2.connect(this.trackGain);

      src1.start();
      src2.start(0, 3.1);
      lfo.start();

      this.activeSources.push(src1, src2, lfo);
      this.activeNodes.push(lp, lfoGain, g1, subLp, g2);
    } else if (track === 'wind') {
      let buf = this.buffers.get('pink');
      if (!buf) {
        buf = createPinkNoiseBuffer(ctx, 8);
        this.buffers.set('pink', buf);
      }

      // Dual detuned pine-breeze layers with makeup gain so bandpass wind stays rich & audible
      const src1 = ctx.createBufferSource();
      src1.buffer = buf;
      src1.loop = true;
      const band1 = ctx.createBiquadFilter();
      band1.type = 'bandpass';
      band1.frequency.value = 440;
      band1.Q.value = 1.1;

      const lfo1 = ctx.createOscillator();
      lfo1.type = 'sine';
      lfo1.frequency.value = 0.11;
      const lfoGain1 = ctx.createGain();
      lfoGain1.gain.value = 210;
      lfo1.connect(lfoGain1);
      lfoGain1.connect(band1.frequency);

      const g1 = ctx.createGain();
      g1.gain.value = 2.1;

      // Airy leaf-rustle upper breeze layer
      const src2 = ctx.createBufferSource();
      src2.buffer = buf;
      src2.loop = true;
      const band2 = ctx.createBiquadFilter();
      band2.type = 'bandpass';
      band2.frequency.value = 980;
      band2.Q.value = 1.3;

      const lfo2 = ctx.createOscillator();
      lfo2.type = 'sine';
      lfo2.frequency.value = 0.068;
      const lfoGain2 = ctx.createGain();
      lfoGain2.gain.value = 280;
      lfo2.connect(lfoGain2);
      lfoGain2.connect(band2.frequency);

      const g2 = ctx.createGain();
      g2.gain.value = 1.25;

      src1.connect(band1);
      band1.connect(g1);
      g1.connect(this.trackGain);

      src2.connect(band2);
      band2.connect(g2);
      g2.connect(this.trackGain);

      src1.start();
      src2.start(0, 3.7);
      lfo1.start();
      lfo2.start();

      this.activeSources.push(src1, src2, lfo1, lfo2);
      this.activeNodes.push(band1, lfoGain1, g1, band2, lfoGain2, g2);
    } else {
      // Warm velvety pink noise
      let buf = this.buffers.get('pink');
      if (!buf) {
        buf = createPinkNoiseBuffer(ctx, 8);
        this.buffers.set('pink', buf);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2000;

      const g = ctx.createGain();
      g.gain.value = 1.1;

      src.connect(lp);
      lp.connect(g);
      g.connect(this.trackGain);
      src.start();
      this.activeSources.push(src);
      this.activeNodes.push(lp, g);
    }

    this.trackGain.gain.exponentialRampToValueAtTime(1.0, now + 0.65);
    return ctx.state === 'running';
  }

  public stop(): void {
    this.playSeq++;
    if (!this.ctx || !this.trackGain) {
      this.isPlaying = false;
      this.currentTrack = null;
      return;
    }

    const sourcesToStop = [...this.activeSources];
    const nodesToDisconnect = [...this.activeNodes];
    this.activeSources = [];
    this.activeNodes = [];
    this.isPlaying = false;
    this.currentTrack = null;

    if (sourcesToStop.length === 0) return;

    const now = this.ctx.currentTime;
    this.trackGain.gain.cancelScheduledValues(now);
    this.trackGain.gain.setValueAtTime(Math.max(this.trackGain.gain.value, 0.001), now);
    this.trackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    window.setTimeout(() => {
      this.stopNodesImmediate(sourcesToStop, nodesToDisconnect);
    }, 360);
  }

  public setVolume(vol: number): void {
    this.volume = Math.min(Math.max(vol, 0), 1);
    if (this.ctx && this.masterGain && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public isAudioUnlocked(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  private renderChimeNow(ctx: AudioContext, variant: 'nudge' | 'reveal' | 'purr'): void {
    if (!this.compressor || this.muted) return;
    const now = ctx.currentTime;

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
      gain.connect(this.compressor);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.75);
      lfo.stop(now + 0.75);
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
      gain.gain.linearRampToValueAtTime(0.26, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.62);
      osc.connect(gain);
      gain.connect(this.compressor!);
      osc.start(start);
      osc.stop(start + 0.66);
    });
  }

  public playGentleChime(variant: 'nudge' | 'reveal' | 'purr' = 'nudge'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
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
