import type { SoundTrackId } from '@shared/protocol';

/**
 * TwoNook Hybrid Audio Engine (v2 — Mobile Lock-Screen Resilient + 6 Distinct Soundscapes):
 *
 * 1. Ambient soundscapes are synthesized locally in pure Float32 stereo PCM (32 kHz, 12–16s
 *    seamless circular loops, zero audio file downloads) and encoded to an in-memory WAV Blob
 *    played via a persistent HTML5 <audio loop playsinline> element + MediaSession API.
 *    -> Why? iOS Safari & Android Chrome treat <audio> media playback as a first-class OS media
 *       stream that SURVIVES SCREEN LOCK (unlike raw AudioContext which iOS suspends/interrupts),
 *       shows Lock Screen Now Playing controls, and never suffers sudden Web Audio dropouts.
 * 2. Dual-layer mixing (e.g. Rain + Hearth or Stream + Singing Bowl) is baked directly into the
 *    PCM mix so iOS Safari (where HTMLAudioElement.volume is read-only) reproduces balanced layers.
 * 3. Micro-SFX chimes (nudge, cat purr, wind chime, lamp click, vinyl chord) stay on Web Audio API
 *    for instant zero-latency tactile feedback.
 */

const SAMPLE_RATE = 32_000;

interface StereoPcm {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
}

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

// Deterministic fast PRNG so track generation is crisp, reproducible, and GC-free
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function crossfadeCircular(ch: Float32Array, fadeSamples: number): void {
  const n = ch.length;
  const f = Math.min(fadeSamples, Math.floor(n / 4));
  for (let i = 0; i < f; i++) {
    const t = i / f;
    // Equal-power-like smooth cosine fade across loop seam
    const wOut = Math.cos(t * Math.PI * 0.5);
    const wIn = Math.sin(t * Math.PI * 0.5);
    const tail = n - f + i;
    ch[tail] = ch[tail] * wOut + ch[i] * wIn;
  }
}

function normalizeStereo(pcm: StereoPcm, targetRms: number, peakCeiling = 0.92): StereoPcm {
  for (const ch of [pcm.left, pcm.right]) {
    // Gentle DC block (~40 Hz)
    let prevIn = 0;
    let prevOut = 0;
    let sumSq = 0;
    for (let i = 0; i < ch.length; i++) {
      const x = ch[i];
      const y = 0.992 * (prevOut + x - prevIn);
      prevIn = x;
      prevOut = y;
      ch[i] = y;
      sumSq += y * y;
    }
    const rms = Math.sqrt(sumSq / ch.length);
    if (rms < 1e-6) continue;
    const gain = targetRms / rms;
    for (let i = 0; i < ch.length; i++) {
      ch[i] = Math.tanh((ch[i] * gain) / peakCeiling) * peakCeiling;
    }
  }
  return pcm;
}

/** 1. Window Rain: airy rainfall mist + bright window-glass droplet pings + organic breath */
function synthRainPcm(seconds = 12): StereoPcm {
  const n = SAMPLE_RATE * seconds;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(101);

  for (let c = 0; c < 2; c++) {
    const out = c === 0 ? left : right;
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      hpPrev = 0,
      hpOut = 0,
      lp = 0;
    let dropEnv = 0,
      dropPhase = 0,
      dropFreq = 2200;

    for (let i = 0; i < n; i++) {
      const w = rand() * 2 - 1;
      // Airy rain sheet (mid-high presence distinct from low hearth!)
      b0 = 0.985 * b0 + w * 0.08;
      b1 = 0.94 * b1 + w * 0.16;
      b2 = 0.82 * b2 + w * 0.28;
      const rawBed = b0 * 0.35 + b1 * 0.45 + b2 * 0.55 + w * 0.14;
      // High-pass around ~320Hz to keep rain bright & crisp
      hpOut = 0.94 * (hpOut + rawBed - hpPrev);
      hpPrev = rawBed;

      const swell = 0.85 + 0.15 * Math.sin((2 * Math.PI * i * 2) / n + c * 1.1);
      let s = hpOut * swell;

      // Crisp raindrops tapping windowpane
      if (rand() < 0.0014) {
        dropEnv = 0.35 + rand() * 0.55;
        dropFreq = 1350 + rand() * 2600;
        dropPhase = 0;
      }
      if (dropEnv > 0.002) {
        dropPhase += (2 * Math.PI * dropFreq) / SAMPLE_RATE;
        s += (Math.sin(dropPhase) * 0.55 + w * 0.45) * dropEnv * 0.65;
        dropEnv *= 0.962;
      }

      lp = lp * 0.24 + s * 0.76;
      out[i] = lp;
    }
    crossfadeCircular(out, Math.floor(SAMPLE_RATE * 0.4));
  }

  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.22);
}

/**
 * 2. Hearth Fireplace: COMPLETELY distinct from rain!
 *    Zero steady high-frequency hiss — deep warm flickering low-end ember bed (< 220 Hz)
 *    paired with crisp, dry pine-wood crackle bursts & resonant log pops across near-quiet air.
 */
function synthFireplacePcm(seconds = 12): StereoPcm {
  const n = SAMPLE_RATE * seconds;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(202);

  // Layer A: Deep flickering warm ember glow (double low-pass < 200Hz, zero rain hiss!)
  for (let c = 0; c < 2; c++) {
    const out = c === 0 ? left : right;
    let lp1 = 0,
      lp2 = 0,
      flicker = 0.6;
    for (let i = 0; i < n; i++) {
      const w = rand() * 2 - 1;
      // Slow irregular flame draft flicker
      if (i % 64 === 0) {
        flicker = Math.min(1.25, Math.max(0.35, flicker + (rand() - 0.5) * 0.18));
      }
      lp1 = lp1 * 0.962 + w * 0.038;
      lp2 = lp2 * 0.945 + lp1 * 0.055;
      // Warm gentle hearth draft + faint 95Hz wood stove resonance
      const wave = 0.012 * Math.sin((2 * Math.PI * 92 * i) / SAMPLE_RATE + c * 0.6) * flicker;
      out[i] = lp2 * 5.2 * flicker + wave;
    }
  }

  // Layer B: Dry pine-wood crackle clusters (sharp crisp bursts!)
  const numClusters = Math.floor(seconds * 4.5); // ~54 crackle events in 12s
  for (let k = 0; k < numClusters; k++) {
    const clusterStart = Math.floor(rand() * n);
    const pan = 0.25 + rand() * 0.5;
    const bursts = 1 + Math.floor(rand() * 3); // 1–3 rapid snaps per cluster

    for (let b = 0; b < bursts; b++) {
      const offset = clusterStart + Math.floor(b * (0.012 + rand() * 0.035) * SAMPLE_RATE);
      const isDeepPop = rand() < 0.26;
      const amp = isDeepPop ? 0.55 + rand() * 0.45 : 0.28 + rand() * 0.42;
      const decaySamples = Math.floor((isDeepPop ? 0.018 : 0.0055) * SAMPLE_RATE);
      const bodyFreq = isDeepPop ? 360 + rand() * 320 : 1900 + rand() * 2800;

      for (let j = 0; j < decaySamples * 4; j++) {
        const idx = (offset + j) % n;
        const env = Math.exp(-j / decaySamples);
        const snap =
          (rand() * 2 - 1) * (j < 24 ? 1.4 : 0.45) +
          Math.sin((2 * Math.PI * bodyFreq * j) / SAMPLE_RATE) * (isDeepPop ? 0.85 : 0.45);
        const val = snap * env * amp;
        left[idx] += val * (1 - pan * 0.55);
        right[idx] += val * (0.45 + pan * 0.55);
      }
    }
  }

  crossfadeCircular(left, Math.floor(SAMPLE_RATE * 0.35));
  crossfadeCircular(right, Math.floor(SAMPLE_RATE * 0.35));
  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.20, 0.94);
}

/**
 * 3. Spring Brook (泉水叮咚): Gentle babbling stream + Minnaert rising-pitch water bubbles
 *    + crystalline pentatonic "叮咚" water-drop echoes!
 */
function synthStreamPcm(seconds = 12): StereoPcm {
  const n = SAMPLE_RATE * seconds;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(303);

  // Layer A: Soft meandering brook flow (gentle modulated bandpass 400–1600Hz, much softer than rain)
  for (let c = 0; c < 2; c++) {
    const out = c === 0 ? left : right;
    let bp1 = 0,
      bp2 = 0,
      prev = 0;
    for (let i = 0; i < n; i++) {
      const w = rand() * 2 - 1;
      const flowMod =
        0.65 +
        0.22 * Math.sin((2 * Math.PI * i * 3) / n + c * 1.4) +
        0.13 * Math.sin((2 * Math.PI * i * 7) / n + c * 2.7);
      const hp = w - prev * 0.78;
      prev = w;
      bp1 = bp1 * 0.86 + hp * 0.14;
      bp2 = bp2 * 0.78 + bp1 * 0.22;
      out[i] = bp2 * 0.42 * flowMod;
    }
  }

  // Layer B: Authentic Minnaert rising-pitch water bubbles (f0 -> f0 * 1.85 chirp over 22–52ms)
  const bubbleCount = Math.floor(seconds * 7.5);
  for (let k = 0; k < bubbleCount; k++) {
    const start = Math.floor(rand() * n);
    const dur = Math.floor((0.02 + rand() * 0.036) * SAMPLE_RATE);
    const f0 = 460 + rand() * 980;
    const rise = 0.55 + rand() * 0.75;
    const amp = 0.14 + rand() * 0.22;
    const pan = rand();
    let phase = 0;

    for (let j = 0; j < dur; j++) {
      const u = j / dur;
      const freq = f0 * (1 + rise * u * u);
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;
      const env = Math.sin(Math.PI * u) * Math.exp(-u * 1.6);
      const val = Math.sin(phase) * env * amp;
      const idx = (start + j) % n;
      left[idx] += val * (0.35 + (1 - pan) * 0.65);
      right[idx] += val * (0.35 + pan * 0.65);
    }
  }

  // Layer C: Sparkling pentatonic "叮咚" spring droplets (clear liquid bell echoes!)
  const dingNotes = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
  const dingCount = Math.floor(seconds * 2.2); // ~26 clear musical droplets in 12s
  for (let k = 0; k < dingCount; k++) {
    const start = Math.floor(((k + 0.15 + rand() * 0.65) / dingCount) * n) % n;
    const baseFreq = dingNotes[Math.floor(rand() * dingNotes.length)];
    const amp = 0.16 + rand() * 0.16;
    const pan = rand();
    const len = Math.floor(0.32 * SAMPLE_RATE);
    let phase = 0;

    for (let j = 0; j < len; j++) {
      const tSec = j / SAMPLE_RATE;
      // Subtle upward liquid "bloop" pitch bend in first 18ms -> settles to pure crystal note
      const freq = baseFreq * (1 - 0.14 * Math.exp(-tSec / 0.011));
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;
      const attack = Math.min(1, tSec / 0.004);
      const env = attack * Math.exp(-tSec / 0.085);
      const val = (Math.sin(phase) * 0.82 + Math.sin(phase * 2.0) * 0.18 * Math.exp(-tSec / 0.035)) * env * amp;
      const idx = (start + j) % n;
      left[idx] += val * (0.3 + (1 - pan) * 0.7);
      right[idx] += val * (0.3 + pan * 0.7);
    }
  }

  crossfadeCircular(left, Math.floor(SAMPLE_RATE * 0.4));
  crossfadeCircular(right, Math.floor(SAMPLE_RATE * 0.4));
  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.21);
}

/**
 * 4. Singing Bowl (治愈颂钵): Authentic Tibetan bronze singing bowl with real inharmonic
 *    overtone ratios (1.0, 2.756, 5.404, 8.933) and acoustic beating (±1.3Hz hypnotic shimmer).
 */
function synthSingingBowlPcm(seconds = 16): StereoPcm {
  const n = SAMPLE_RATE * seconds;
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  // Two gentle felt-mallet strikes across the 16s circular loop (F3 174.6Hz & C4-ish 216Hz warm pair)
  const strikes = [
    { timeSec: 0.35, baseHz: 174.61, amp: 0.56, pan: 0.42 },
    { timeSec: 8.35, baseHz: 220.0, amp: 0.46, pan: 0.58 },
  ];

  // Real bronze singing bowl partial ratios, relative amplitudes, decay tau (sec), & beating Hz
  const partials = [
    { ratio: 1.0, gain: 1.0, tau: 6.2, beatHz: 1.15 },
    { ratio: 2.756, gain: 0.52, tau: 4.5, beatHz: -1.55 },
    { ratio: 5.404, gain: 0.22, tau: 2.6, beatHz: 2.1 },
    { ratio: 8.933, gain: 0.09, tau: 1.35, beatHz: -2.8 },
  ];

  for (const strike of strikes) {
    const startIdx = Math.floor(strike.timeSec * SAMPLE_RATE);
    const totalSamples = Math.floor(13.5 * SAMPLE_RATE);

    for (let j = 0; j < totalSamples; j++) {
      const tSec = j / SAMPLE_RATE;
      // Soft felt-mallet swell (65ms attack, zero harsh click)
      const attack = 1 - Math.exp(-tSec / 0.055);
      let sL = 0;
      let sR = 0;

      for (let p = 0; p < partials.length; p++) {
        const part = partials[p];
        const env = attack * Math.exp(-tSec / part.tau);
        const f1 = strike.baseHz * part.ratio;
        const f2 = f1 + part.beatHz;
        const w1 = Math.sin(2 * Math.PI * f1 * tSec);
        const w2 = Math.sin(2 * Math.PI * f2 * tSec + p * 0.7);
        // Subtle stereo beating creates immersive wrap-around meditation space
        sL += (w1 * 0.62 + w2 * 0.38) * part.gain * env;
        sR += (w1 * 0.38 + w2 * 0.62) * part.gain * env;
      }

      const idx = (startIdx + j) % n;
      left[idx] += sL * strike.amp * (1 - strike.pan * 0.25);
      right[idx] += sR * strike.amp * (0.75 + strike.pan * 0.25);
    }
  }

  // Subtle warm continuous harmonic air bed so silence never feels abrupt
  for (let i = 0; i < n; i++) {
    const tSec = i / SAMPLE_RATE;
    const breath = 0.6 + 0.4 * Math.sin((2 * Math.PI * i) / n);
    const drone =
      0.032 * breath * Math.sin(2 * Math.PI * 174.61 * tSec) +
      0.016 * breath * Math.sin(2 * Math.PI * 349.23 * tSec);
    left[i] += drone;
    right[i] += drone;
  }

  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.23, 0.90);
}

/** 5. Night Forest Breeze: sweeping resonant wind gusts through pines (unmistakable moving pitch!) */
function synthWindPcm(seconds = 12): StereoPcm {
  const n = SAMPLE_RATE * seconds;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(505);

  for (let c = 0; c < 2; c++) {
    const out = c === 0 ? left : right;
    // Time-varying 2-pole resonant bandpass filter (State Variable Filter)
    let low1 = 0,
      band1 = 0;
    let low2 = 0,
      band2 = 0;
    const q1 = 0.26; // resonant wind whistle
    const q2 = 0.34; // airy leaf rustle

    for (let i = 0; i < n; i++) {
      const w = rand() * 2 - 1;
      const phase1 = (2 * Math.PI * i * 1) / n + c * 1.3;
      const phase2 = (2 * Math.PI * i * 2) / n + c * 2.1;

      const freq1 = 360 + 210 * Math.sin(phase1) + 75 * Math.sin(phase2);
      const freq2 = 880 + 320 * Math.sin(phase2 + 0.8);

      const f1 = Math.min(0.45, 2 * Math.sin((Math.PI * freq1) / SAMPLE_RATE));
      const f2 = Math.min(0.55, 2 * Math.sin((Math.PI * freq2) / SAMPLE_RATE));

      const high1 = w - low1 - q1 * band1;
      band1 += f1 * high1;
      low1 += f1 * band1;

      const high2 = w - low2 - q2 * band2;
      band2 += f2 * high2;
      low2 += f2 * band2;

      const gustEnv = 0.55 + 0.45 * Math.sin(phase1 - 0.4);
      out[i] = (band1 * 0.85 + band2 * 0.42) * gustEnv;
    }
    crossfadeCircular(out, Math.floor(SAMPLE_RATE * 0.5));
  }

  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.21);
}

/** 6. Warm Pink Noise: silky-smooth Paul Kellet pink noise cocoon, zero clicks or modulation */
function synthPinkPcm(seconds = 12): StereoPcm {
  const n = SAMPLE_RATE * seconds;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(606);

  for (let c = 0; c < 2; c++) {
    const out = c === 0 ? left : right;
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0,
      lp = 0;
    for (let i = 0; i < n; i++) {
      const white = rand() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      // Gentle velvety roll-off (~1.6kHz) so it sounds warm and comforting
      lp = lp * 0.72 + pink * 0.28;
      out[i] = lp;
    }
    crossfadeCircular(out, Math.floor(SAMPLE_RATE * 0.35));
  }

  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.20);
}

/**
 * 7. Christmas Music Box (铃儿响叮当): Cozy celesta / wooden music-box rendition of
 *    "Jingle Bells" (32 beats = 16s seamless loop at 120 BPM) with warm chord bed & soft sleigh shimmer.
 */
function synthChristmasPcm(): StereoPcm {
  const seconds = 16;
  const n = SAMPLE_RATE * seconds;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(1225);

  const beatSec = 0.5; // 120 BPM cozy music-box tempo
  const NOTE: Record<string, number> = {
    F3: 174.61,
    G3: 196.0,
    C4: 261.63,
    D4: 293.66,
    E4: 329.63,
    F4: 349.23,
    G4: 392.0,
    A4: 440.0,
    B4: 493.88,
    C5: 523.25,
    D5: 587.33,
    E5: 659.25,
    F5: 698.46,
    G5: 783.99,
  };

  // Classic 8-bar "Jingle Bells" chorus melody: [startBeat, noteName, durationBeats]
  const melody: [number, string, number][] = [
    [0, 'E5', 1], [1, 'E5', 1], [2, 'E5', 2],
    [4, 'E5', 1], [5, 'E5', 1], [6, 'E5', 2],
    [8, 'E5', 1], [9, 'G5', 1], [10, 'C5', 1.5], [11.5, 'D5', 0.5],
    [12, 'E5', 3.6],
    [16, 'F5', 1], [17, 'F5', 1], [18, 'F5', 1.5], [19.5, 'F5', 0.5],
    [20, 'F5', 1], [21, 'E5', 1], [22, 'E5', 1], [23, 'E5', 0.5], [23.5, 'E5', 0.5],
    [24, 'G5', 1], [25, 'G5', 1], [26, 'F5', 1], [27, 'D5', 1],
    [28, 'C5', 3.6],
  ];

  // Warm soft harp/music-box accompaniment chords
  const chords: [number, string[]][] = [
    [0, ['C4', 'G4']],
    [2, ['E4', 'G4']],
    [4, ['C4', 'G4']],
    [6, ['E4', 'G4']],
    [8, ['C4', 'E4', 'G4']],
    [12, ['C4', 'E4', 'G4']],
    [14, ['G4']],
    [16, ['F3', 'C4', 'A4']],
    [18, ['F4', 'A4']],
    [20, ['C4', 'E4', 'G4']],
    [24, ['G3', 'D4', 'B4']],
    [26, ['G3', 'D4', 'F4']],
    [28, ['C4', 'E4', 'G4']],
  ];

  const addBellTone = (startBeat: number, freq: number, amp: number, tauSec: number, pan: number) => {
    const startIdx = Math.floor(startBeat * beatSec * SAMPLE_RATE);
    const len = Math.floor(Math.min(tauSec * 4.5, 3.2) * SAMPLE_RATE);
    for (let j = 0; j < len; j++) {
      const tSec = j / SAMPLE_RATE;
      const atk = Math.min(1, tSec / 0.008);
      const env = atk * Math.exp(-tSec / tauSec);
      const env2 = atk * Math.exp(-tSec / (tauSec * 0.45));
      const env3 = atk * Math.exp(-tSec / (tauSec * 0.2));
      const val =
        (Math.sin(2 * Math.PI * freq * tSec) * 0.72 +
          Math.sin(2 * Math.PI * freq * 2.0 * tSec) * 0.2 +
          Math.sin(2 * Math.PI * freq * 3.01 * tSec) * 0.08 * env3 / (env + 1e-6)) *
        env *
        amp +
        Math.sin(2 * Math.PI * freq * 4.0 * tSec) * 0.04 * env2 * amp;
      const idx = (startIdx + j) % n;
      left[idx] += val * (0.4 + (1 - pan) * 0.6);
      right[idx] += val * (0.4 + pan * 0.6);
    }
  };

  for (const [beat, name, dur] of melody) {
    const freq = NOTE[name];
    if (freq) {
      addBellTone(beat, freq, 0.34, Math.min(1.1, dur * 0.42 + 0.25), 0.56);
    }
  }

  for (const [beat, notes] of chords) {
    notes.forEach((name, idx) => {
      const freq = NOTE[name];
      if (freq) {
        addBellTone(beat + idx * 0.04, freq, 0.14, 0.95, 0.38);
      }
    });
  }

  // Ultra-gentle sleigh bell shimmer on every 2nd beat
  for (let b = 0; b < 32; b += 2) {
    const startIdx = Math.floor(b * beatSec * SAMPLE_RATE);
    const shimmerLen = Math.floor(0.11 * SAMPLE_RATE);
    const f1 = 4200 + rand() * 900;
    const f2 = 6100 + rand() * 1100;
    for (let j = 0; j < shimmerLen; j++) {
      const tSec = j / SAMPLE_RATE;
      const env = Math.min(1, tSec / 0.008) * Math.exp(-tSec / 0.032);
      const val =
        (Math.sin(2 * Math.PI * f1 * tSec) * 0.45 +
          Math.sin(2 * Math.PI * f2 * tSec) * 0.35 +
          (rand() * 2 - 1) * 0.2) *
        env *
        0.048;
      const idx = (startIdx + j) % n;
      left[idx] += val * 0.65;
      right[idx] += val * 0.85;
    }
  }

  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.20, 0.90);
}

/**
 * 8. Ocean Waves (海浪拍岸): Authentic slow coastal surf in 16s seamless stereo loop.
 *    Two overlapping asymmetric tide cycles (~8s each): deep low-end rolling swell (< 240Hz)
 *    cresting into bright foamy wash (600–3200Hz) that gently retreats across the stereo field!
 */
function synthOceanPcm(seconds = 16): StereoPcm {
  const n = SAMPLE_RATE * seconds;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(808);

  // Two waves per 16s loop -> natural 8-second coastal rhythm
  const waveCycles = 2;

  for (let c = 0; c < 2; c++) {
    const out = c === 0 ? left : right;
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      low1 = 0,
      low2 = 0,
      foamHpPrev = 0,
      foamHpOut = 0,
      foamLp = 0;

    // Slight stereo phase lag makes each wave wash naturally across left -> right shore
    const phaseLag = c === 0 ? 0 : 0.085;

    for (let i = 0; i < n; i++) {
      const w = rand() * 2 - 1;
      // Pinkish ocean noise base
      b0 = 0.992 * b0 + w * 0.055;
      b1 = 0.962 * b1 + w * 0.115;
      b2 = 0.86 * b2 + w * 0.22;
      const pink = b0 * 0.52 + b1 * 0.36 + b2 * 0.24 + w * 0.07;

      // Deep rolling undertow (< 240Hz)
      low1 = low1 * 0.968 + pink * 0.032;
      low2 = low2 * 0.952 + low1 * 0.048;

      // Airy foamy surf wash (band-shaped 500–2800Hz)
      foamHpOut = 0.915 * (foamHpOut + pink - foamHpPrev);
      foamHpPrev = pink;
      foamLp = foamLp * 0.42 + foamHpOut * 0.58;

      // Asymmetric wave phase u in [0, 1): slow swell up (0..0.38), bright foam crest & long gentle retreat (0.38..1)
      const u = ((i / n) * waveCycles + phaseLag) % 1;
      const swell =
        u < 0.38
          ? Math.pow(Math.sin((u / 0.38) * Math.PI * 0.5), 1.45)
          : Math.pow(Math.cos(((u - 0.38) / 0.62) * Math.PI * 0.5), 1.35);

      // Receding foam peaks slightly AFTER the deep water crest (0.42..0.95)
      const foamU = (u + 0.91) % 1;
      const foamEnv =
        foamU < 0.28
          ? Math.pow(foamU / 0.28, 1.8)
          : Math.exp(-((foamU - 0.28) / 0.36));

      // Gentle continuous horizon sea air so troughs feel serene, never dead silent
      const deepLayer = low2 * 5.8 * (0.32 + 0.85 * swell);
      const foamLayer = foamLp * 0.72 * (0.14 + 0.95 * foamEnv);

      out[i] = deepLayer + foamLayer;
    }

    crossfadeCircular(out, Math.floor(SAMPLE_RATE * 0.65));
  }

  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.21, 0.92);
}

/**
 * 9. Jogging & Cycling Groove (轻跑韵律 · 128 BPM, exact 32-beat = 15.0s seamless loop):
 *    Warm four-on-the-floor kick + crisp stereo shaker + bouncy bass + Rhodes-like chord groove.
 */
function synthJogBeatPcm(): StereoPcm {
  const bpm = 128;
  const beatSec = 60 / bpm;
  const totalBeats = 32; // 8 bars of 4/4 = exactly 15.0s
  const n = Math.round(totalBeats * beatSec * SAMPLE_RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(909);

  // Warm punchy kick drum on every quarter beat (0..31)
  for (let b = 0; b < totalBeats; b++) {
    const start = Math.floor(b * beatSec * SAMPLE_RATE);
    const len = Math.floor(0.24 * SAMPLE_RATE);
    let phase = 0;
    for (let j = 0; j < len; j++) {
      const tSec = j / SAMPLE_RATE;
      const freq = 46 + 86 * Math.exp(-tSec * 28);
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;
      const env = Math.min(1, tSec / 0.003) * Math.exp(-tSec * 12.5);
      const val = Math.sin(phase) * env * 0.62;
      const idx = (start + j) % n;
      left[idx] += val;
      right[idx] += val;
    }
  }

  // Crisp stereo shaker & off-beat hi-hat groove (16th-note pulse)
  const totalSixteenths = totalBeats * 4;
  for (let s = 0; s < totalSixteenths; s++) {
    const start = Math.floor((s * 0.25) * beatSec * SAMPLE_RATE);
    const isOffbeatHat = s % 4 === 2;
    const isAccent = s % 2 === 1;
    const dur = Math.floor((isOffbeatHat ? 0.075 : 0.028) * SAMPLE_RATE);
    const amp = isOffbeatHat ? 0.16 : isAccent ? 0.065 : 0.04;
    const pan = s % 2 === 0 ? 0.38 : 0.62;
    let prev = 0;
    for (let j = 0; j < dur; j++) {
      const w = rand() * 2 - 1;
      const hp = w - prev * 0.85;
      prev = w;
      const env = Math.exp(-j / (dur * 0.35));
      const val = hp * env * amp;
      const idx = (start + j) % n;
      left[idx] += val * (1 - pan * 0.45);
      right[idx] += val * (0.55 + pan * 0.45);
    }
  }

  // Soft rim/snap on beats 2 & 4 for clear stepping cadence
  for (let b = 1; b < totalBeats; b += 2) {
    const start = Math.floor(b * beatSec * SAMPLE_RATE);
    const dur = Math.floor(0.06 * SAMPLE_RATE);
    for (let j = 0; j < dur; j++) {
      const tSec = j / SAMPLE_RATE;
      const env = Math.exp(-tSec * 52);
      const val = (Math.sin(2 * Math.PI * 860 * tSec) * 0.45 + (rand() * 2 - 1) * 0.55) * env * 0.16;
      const idx = (start + j) % n;
      left[idx] += val * 0.92;
      right[idx] += val * 1.08;
    }
  }

  // Feel-good 4-bar chord & bouncy bass progression repeated twice (Fmaj7 -> G6 -> Em7 -> Am7)
  const bars: { bass: number; chord: number[] }[] = [
    { bass: 87.31, chord: [261.63, 329.63, 392.0, 440.0] }, // Fmaj7
    { bass: 98.0, chord: [293.66, 329.63, 392.0, 493.88] }, // G6
    { bass: 82.41, chord: [246.94, 293.66, 329.63, 392.0] }, // Em7
    { bass: 110.0, chord: [261.63, 329.63, 392.0, 523.25] }, // Am7
  ];

  for (let barIdx = 0; barIdx < 8; barIdx++) {
    const prog = bars[barIdx % 4];
    const barStartBeat = barIdx * 4;

    // Warm syncopated bass notes on beats 0, 1.5, 2.5, 3.5
    for (const off of [0, 1.5, 2.5, 3.5]) {
      const start = Math.floor((barStartBeat + off) * beatSec * SAMPLE_RATE);
      const dur = Math.floor(0.32 * SAMPLE_RATE);
      for (let j = 0; j < dur; j++) {
        const tSec = j / SAMPLE_RATE;
        const env = Math.min(1, tSec / 0.012) * Math.exp(-tSec * 6.5);
        const val =
          (Math.sin(2 * Math.PI * prog.bass * tSec) * 0.78 +
            Math.sin(2 * Math.PI * prog.bass * 2 * tSec) * 0.22) *
          env *
          0.26;
        const idx = (start + j) % n;
        left[idx] += val;
        right[idx] += val;
      }
    }

    // Silky Rhodes-like electric piano chord stabs on beats 0, 1.5, 3
    for (const off of [0, 1.5, 3.0]) {
      const start = Math.floor((barStartBeat + off) * beatSec * SAMPLE_RATE);
      const dur = Math.floor(0.55 * SAMPLE_RATE);
      for (let j = 0; j < dur; j++) {
        const tSec = j / SAMPLE_RATE;
        const env = Math.min(1, tSec / 0.015) * Math.exp(-tSec * 4.2);
        let sumL = 0;
        let sumR = 0;
        for (let ci = 0; ci < prog.chord.length; ci++) {
          const f = prog.chord[ci];
          const tone = Math.sin(2 * Math.PI * f * tSec) + Math.sin(2 * Math.PI * f * 2 * tSec) * 0.14;
          const p = ci / (prog.chord.length - 1);
          sumL += tone * (0.65 + (1 - p) * 0.35);
          sumR += tone * (0.65 + p * 0.35);
        }
        const idx = (start + j) % n;
        left[idx] += sumL * env * 0.048;
        right[idx] += sumR * env * 0.048;
      }
    }
  }

  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.22, 0.92);
}

/**
 * 10. Cardio & Aerobics Rhythm (跳操节拍 · 136 BPM, exact 32-beat = ~14.12s seamless loop):
 *     Punchy energetic workout kick + crisp stereo claps + octave disco bass + upbeat pluck synth!
 */
function synthCardioRhythmPcm(): StereoPcm {
  const bpm = 136;
  const beatSec = 60 / bpm;
  const totalBeats = 32; // 8 bars of 4/4
  const n = Math.round(totalBeats * beatSec * SAMPLE_RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = mulberry32(1010);

  // Energetic four-on-the-floor kick
  for (let b = 0; b < totalBeats; b++) {
    const start = Math.floor(b * beatSec * SAMPLE_RATE);
    const len = Math.floor(0.22 * SAMPLE_RATE);
    let phase = 0;
    for (let j = 0; j < len; j++) {
      const tSec = j / SAMPLE_RATE;
      const freq = 48 + 108 * Math.exp(-tSec * 34);
      phase += (2 * Math.PI * freq) / SAMPLE_RATE;
      const env = Math.min(1, tSec / 0.002) * Math.exp(-tSec * 14);
      const val = Math.sin(phase) * env * 0.68;
      const idx = (start + j) % n;
      left[idx] += val;
      right[idx] += val;
    }
  }

  // Snappy layered stereo claps on beats 2 & 4
  for (let b = 1; b < totalBeats; b += 2) {
    const baseStart = Math.floor(b * beatSec * SAMPLE_RATE);
    for (const microMs of [0, 9, 19]) {
      const start = baseStart + Math.floor((microMs / 1000) * SAMPLE_RATE);
      const dur = Math.floor(0.085 * SAMPLE_RATE);
      let bp = 0;
      let prev = 0;
      for (let j = 0; j < dur; j++) {
        const w = rand() * 2 - 1;
        const hp = w - prev * 0.8;
        prev = w;
        bp = bp * 0.55 + hp * 0.45;
        const env = Math.exp(-j / (dur * 0.28));
        const val = bp * env * 0.22;
        const idx = (start + j) % n;
        left[idx] += val * (microMs === 9 ? 1.15 : 0.88);
        right[idx] += val * (microMs === 9 ? 0.88 : 1.15);
      }
    }
  }

  // Upbeat off-beat hi-hats
  for (let b = 0; b < totalBeats; b++) {
    const start = Math.floor((b + 0.5) * beatSec * SAMPLE_RATE);
    const dur = Math.floor(0.07 * SAMPLE_RATE);
    let prev = 0;
    for (let j = 0; j < dur; j++) {
      const w = rand() * 2 - 1;
      const hp = w - prev * 0.9;
      prev = w;
      const env = Math.exp(-j / (dur * 0.34));
      const val = hp * env * 0.14;
      const idx = (start + j) % n;
      left[idx] += val * 0.85;
      right[idx] += val * 1.15;
    }
  }

  // Uplifting C -> G -> Am -> F octave bassline + lively pluck arpeggio
  const roots = [130.81, 98.0, 110.0, 87.31];
  const arpChords = [
    [261.63, 329.63, 392.0, 523.25], // C
    [293.66, 392.0, 493.88, 587.33], // G
    [261.63, 329.63, 440.0, 523.25], // Am
    [261.63, 349.23, 440.0, 523.25], // F
  ];

  for (let bar = 0; bar < 8; bar++) {
    const root = roots[bar % 4];
    const arp = arpChords[bar % 4];
    const barBeat = bar * 4;

    // 8th-note bouncy octave bass (low-high-low-high)
    for (let e = 0; e < 8; e++) {
      const freq = e % 2 === 0 ? root * 0.5 : root;
      const start = Math.floor((barBeat + e * 0.5) * beatSec * SAMPLE_RATE);
      const dur = Math.floor(0.18 * SAMPLE_RATE);
      for (let j = 0; j < dur; j++) {
        const tSec = j / SAMPLE_RATE;
        const env = Math.min(1, tSec / 0.006) * Math.exp(-tSec * 12);
        const val =
          (Math.sin(2 * Math.PI * freq * tSec) * 0.72 +
            Math.sin(2 * Math.PI * freq * 2 * tSec) * 0.28) *
          env *
          0.24;
        const idx = (start + j) % n;
        left[idx] += val;
        right[idx] += val;
      }
    }

    // Cheerful rhythmic synth plucks on 8th beats
    const pattern = [0, 2, 1, 3, 2, 3, 1, 2];
    for (let e = 0; e < 8; e++) {
      const f = arp[pattern[e]];
      const start = Math.floor((barBeat + e * 0.5) * beatSec * SAMPLE_RATE);
      const dur = Math.floor(0.17 * SAMPLE_RATE);
      const pan = e % 2 === 0 ? 0.35 : 0.65;
      for (let j = 0; j < dur; j++) {
        const tSec = j / SAMPLE_RATE;
        const env = Math.min(1, tSec / 0.005) * Math.exp(-tSec * 14);
        const val =
          (Math.sin(2 * Math.PI * f * tSec) * 0.68 +
            Math.sin(2 * Math.PI * f * 2 * tSec) * 0.24 +
            Math.sin(2 * Math.PI * f * 3 * tSec) * 0.08) *
          env *
          0.11;
        const idx = (start + j) % n;
        left[idx] += val * (1 - pan * 0.45);
        right[idx] += val * (0.55 + pan * 0.45);
      }
    }
  }

  return normalizeStereo({ left, right, sampleRate: SAMPLE_RATE }, 0.22, 0.92);
}

function generateTrackPcm(track: SoundTrackId): StereoPcm {
  switch (track) {
    case 'rain':
      return synthRainPcm(12);
    case 'ocean':
      return synthOceanPcm(16);
    case 'fireplace':
      return synthFireplacePcm(12);
    case 'christmas':
      return synthChristmasPcm();
    case 'stream':
      return synthStreamPcm(12);
    case 'bowl':
      return synthSingingBowlPcm(16);
    case 'wind':
      return synthWindPcm(12);
    case 'jog_beat':
      return synthJogBeatPcm();
    case 'cardio_rhythm':
      return synthCardioRhythmPcm();
    case 'pink':
    default:
      return synthPinkPcm(12);
  }
}

function mixStereoPcm(primary: StereoPcm, secondary: StereoPcm): StereoPcm {
  // Use the longer buffer length and wrap the shorter one seamlessly
  const n = Math.max(primary.left.length, secondary.left.length);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const pLen = primary.left.length;
  const sLen = secondary.left.length;

  for (let i = 0; i < n; i++) {
    const l = primary.left[i % pLen] * 0.76 + secondary.left[i % sLen] * 0.54;
    const r = primary.right[i % pLen] * 0.76 + secondary.right[i % sLen] * 0.54;
    left[i] = Math.tanh(l);
    right[i] = Math.tanh(r);
  }
  return { left, right, sampleRate: primary.sampleRate };
}

function encodeStereoWavBlob(pcm: StereoPcm): Blob {
  const numFrames = pcm.left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataBytes = numFrames * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, pcm.sampleRate, true);
  view.setUint32(28, pcm.sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, pcm.left[i]));
    const r = Math.max(-1, Math.min(1, pcm.right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    offset += 2;
    view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

class TwoNookAudioEngine {
  private audioEl: HTMLAudioElement | null = null;
  private pcmCache = new Map<SoundTrackId, StereoPcm>();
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
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Unsupported browser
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
        this.notifyState(true);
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

  private getOrBuildWavUrl(track: SoundTrackId, secondaryTrack: SoundTrackId | null): string {
    const key = `${track}|${secondaryTrack ?? ''}`;
    const existing = this.wavUrlCache.get(key);
    if (existing) return existing;

    let p = this.pcmCache.get(track);
    if (!p) {
      p = generateTrackPcm(track);
      this.pcmCache.set(track, p);
    }

    let finalPcm = p;
    if (secondaryTrack && secondaryTrack !== track) {
      let s = this.pcmCache.get(secondaryTrack);
      if (!s) {
        s = generateTrackPcm(secondaryTrack);
        this.pcmCache.set(secondaryTrack, s);
      }
      finalPcm = mixStereoPcm(p, s);
    }

    const blob = encodeStereoWavBlob(finalPcm);
    const url = URL.createObjectURL(blob);
    this.wavUrlCache.set(key, url);
    return url;
  }

  private updateMediaSession(track: SoundTrackId, secondaryTrack: SoundTrackId | null, playing: boolean): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const label = secondaryTrack
        ? `${TRACK_LABELS_ZH[track]} + ${TRACK_LABELS_ZH[secondaryTrack]}`
        : TRACK_LABELS_ZH[track];
      navigator.mediaSession.metadata = new MediaMetadata({
        title: label,
        artist: 'TwoNook · 两个人的安静角落',
        album: 'Quiet Sanctuary',
        artwork: [{ src: `${window.location.origin}/icon.svg`, sizes: '512x512', type: 'image/svg+xml' }],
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
    if (this.isPlaying && !this.muted && this.audioEl && this.audioEl.paused) {
      void this.audioEl.play().catch(() => {});
    }
  }

  public async playTrack(
    track: SoundTrackId,
    fromUserGesture = false,
    secondaryTrack: SoundTrackId | null = null
  ): Promise<boolean> {
    const el = this.ensureAudioElement();
    if (!el) return false;

    if (fromUserGesture) {
      this.assertPlaybackAudioSession();
    }

    const mySeq = ++this.playSeq;
    const cleanSecondary = secondaryTrack && secondaryTrack !== track ? secondaryTrack : null;
    const sameTrack =
      this.currentTrack === track && this.currentSecondaryTrack === cleanSecondary;

    this.currentTrack = track;
    this.currentSecondaryTrack = cleanSecondary;
    this.isPlaying = true;

    const wavUrl = this.getOrBuildWavUrl(track, cleanSecondary);
    if (!sameTrack || el.src !== wavUrl) {
      el.src = wavUrl;
      el.currentTime = 0;
    }
    el.volume = this.volume;
    el.muted = this.muted;

    try {
      // Called synchronously before any await so iOS Safari & WeChat honor the user gesture!
      await el.play();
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
      // Quick sparkling 3-note Jingle Bells music-box twinkle (E5-E5-G5)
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
