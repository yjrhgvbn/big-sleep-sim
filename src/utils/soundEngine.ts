/**
 * Lightweight zero-dependency Web Audio synthesizer for Neo-Risograph Hibernation Bureau.
 * Features:
 * - Master GainNode -> DynamicsCompressorNode limiter chain (prevents clipping during rapid hold/swipe)
 * - Automatic visibilitychange / pagehide suspend so WeChat / mobile tabs never leak background audio
 * - Gesture-gated AudioContext resume, subtle pitch/gain jitter, and persistent mute state
 */

export type SoundCue =
  | 'tick'
  | 'choiceAlert'
  | 'positive'
  | 'negative'
  | 'gambleWin'
  | 'gambleLose'
  | 'stamp'
  | 'toggle'
  | 'curtain'
  | 'cardSwipe'
  | 'coinFlip'
  | 'paperSlide'
  | 'regimeShift'
  | 'morph'
  | 'relocate';

const MUTE_STORAGE_KEY = 'big_sleep_sim_muted_v1';

interface AudioBus {
  ctx: AudioContext;
  masterGain: GainNode;
  compressor: DynamicsCompressorNode;
  noiseBuffer: AudioBuffer;
}

let sharedBus: AudioBus | null = null;
let cachedMuted: boolean | null = null;
let lifecycleListenersBound = false;

function readStoredMuted(): boolean {
  if (cachedMuted !== null) return cachedMuted;
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      cachedMuted = globalThis.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      return cachedMuted;
    }
  } catch {
    // Ignore restricted storage environments
  }
  cachedMuted = false;
  return false;
}

export function isSoundMuted(): boolean {
  return readStoredMuted();
}

export function setSoundMuted(muted: boolean): void {
  cachedMuted = muted;
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      globalThis.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    }
  } catch {
    // Ignore storage errors
  }

  if (sharedBus && sharedBus.ctx.state !== 'closed') {
    const now = sharedBus.ctx.currentTime;
    sharedBus.masterGain.gain.setTargetAtTime(muted ? 0 : 0.88, now, 0.015);
    if (muted && sharedBus.ctx.state === 'running') {
      sharedBus.ctx.suspend().catch(() => {
        // Ignore suspend failures in restricted WebViews
      });
    }
  }
}

function bindVisibilityLifecycle(): void {
  if (lifecycleListenersBound || typeof document === 'undefined') return;
  lifecycleListenersBound = true;

  const suspendAudio = () => {
    if (sharedBus && sharedBus.ctx.state === 'running') {
      sharedBus.ctx.suspend().catch(() => {
        // Ignore suspend errors
      });
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      suspendAudio();
    }
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', suspendAudio);
  }
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.4));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function getAudioBus(): AudioBus | null {
  if (typeof window === 'undefined') return null;
  if (typeof document !== 'undefined' && document.hidden) return null;

  bindVisibilityLifecycle();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedBus || sharedBus.ctx.state === 'closed') {
    try {
      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      masterGain.gain.value = readStoredMuted() ? 0 : 0.88;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(12, ctx.currentTime);
      compressor.ratio.setValueAtTime(8, ctx.currentTime);
      compressor.attack.setValueAtTime(0.004, ctx.currentTime);
      compressor.release.setValueAtTime(0.12, ctx.currentTime);

      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      sharedBus = {
        ctx,
        masterGain,
        compressor,
        noiseBuffer: createNoiseBuffer(ctx),
      };
    } catch {
      return null;
    }
  }

  if (sharedBus.ctx.state === 'suspended') {
    sharedBus.ctx.resume().catch(() => {
      // Browser autoplay gate will unlock on next gesture
    });
  }

  return sharedBus;
}

function jitter(base: number, pct = 0.04): number {
  return base * (1 + (Math.random() * 2 - 1) * pct);
}

function playTone(
  bus: AudioBus,
  opts: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    startOffset?: number;
    duration: number;
    peakGain: number;
    lowpassHz?: number;
  },
): void {
  const { ctx, masterGain } = bus;
  const now = ctx.currentTime + (opts.startOffset ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.freqEnd),
      now + opts.duration,
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.peakGain, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  if (opts.lowpassHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.lowpassHz, now);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(masterGain);

  osc.start(now);
  osc.stop(now + opts.duration + 0.025);
}

function playFilteredNoise(
  bus: AudioBus,
  opts: {
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd: number;
    q?: number;
    startOffset?: number;
    duration: number;
    peakGain: number;
  },
): void {
  const { ctx, masterGain, noiseBuffer } = bus;
  const now = ctx.currentTime + (opts.startOffset ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.Q.setValueAtTime(opts.q ?? 1.2, now);
  filter.frequency.setValueAtTime(opts.freqStart, now);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(40, opts.freqEnd),
    now + opts.duration,
  );

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.peakGain, now + Math.min(0.02, opts.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  src.start(now);
  src.stop(now + opts.duration + 0.025);
}

export function playSound(cue: SoundCue): void {
  if (readStoredMuted()) return;
  const bus = getAudioBus();
  if (!bus || bus.ctx.state === 'closed') return;

  switch (cue) {
    case 'tick':
      // Soft mechanical date-flip tick
      playTone(bus, {
        type: 'sine',
        freqStart: jitter(410, 0.05),
        freqEnd: jitter(295, 0.04),
        duration: 0.065,
        peakGain: jitter(0.05, 0.08),
      });
      break;

    case 'toggle':
      playTone(bus, {
        type: 'triangle',
        freqStart: jitter(520, 0.03),
        freqEnd: 640,
        duration: 0.055,
        peakGain: 0.045,
      });
      break;

    case 'choiceAlert':
      // Gentle bedside monitor double-chime
      playTone(bus, {
        type: 'sine',
        freqStart: 587.33, // D5
        duration: 0.13,
        peakGain: 0.075,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 783.99, // G5
        startOffset: 0.09,
        duration: 0.18,
        peakGain: 0.07,
      });
      break;

    case 'positive':
      // Bright airy major triad arpeggio (deflation milestone / big wake boost)
      playTone(bus, {
        type: 'triangle',
        freqStart: 523.25, // C5
        duration: 0.14,
        peakGain: 0.07,
      });
      playTone(bus, {
        type: 'triangle',
        freqStart: 659.25, // E5
        startOffset: 0.07,
        duration: 0.16,
        peakGain: 0.075,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 783.99, // G5
        startOffset: 0.14,
        duration: 0.24,
        peakGain: 0.08,
      });
      break;

    case 'negative':
      // Muted bedside warning drop
      playTone(bus, {
        type: 'triangle',
        freqStart: 250,
        freqEnd: 175,
        duration: 0.18,
        peakGain: 0.085,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 190,
        freqEnd: 130,
        startOffset: 0.09,
        duration: 0.22,
        peakGain: 0.075,
      });
      break;

    case 'gambleWin':
      playTone(bus, {
        type: 'triangle',
        freqStart: 587.33, // D5
        duration: 0.1,
        peakGain: 0.075,
      });
      playTone(bus, {
        type: 'triangle',
        freqStart: 880, // A5
        startOffset: 0.075,
        duration: 0.14,
        peakGain: 0.08,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 1174.66, // D6
        startOffset: 0.15,
        duration: 0.24,
        peakGain: 0.075,
      });
      break;

    case 'gambleLose':
      playTone(bus, {
        type: 'sawtooth',
        freqStart: 215,
        freqEnd: 102,
        duration: 0.28,
        peakGain: 0.065,
        lowpassHz: 680,
      });
      break;

    case 'stamp':
      // Heavy clinic rubber-stamp thump + crisp ink-pad slap
      playTone(bus, {
        type: 'sine',
        freqStart: 168,
        freqEnd: 54,
        duration: 0.16,
        peakGain: 0.135,
      });
      playFilteredNoise(bus, {
        filterType: 'bandpass',
        freqStart: 1200,
        freqEnd: 420,
        q: 1.4,
        duration: 0.055,
        peakGain: 0.075,
      });
      playTone(bus, {
        type: 'triangle',
        freqStart: 420,
        freqEnd: 240,
        startOffset: 0.018,
        duration: 0.055,
        peakGain: 0.045,
      });
      break;

    case 'curtain':
      // 320ms blackout curtain pull-down whoosh + gentle darkroom settle
      playFilteredNoise(bus, {
        filterType: 'bandpass',
        freqStart: 920,
        freqEnd: 230,
        q: 0.9,
        duration: 0.28,
        peakGain: 0.085,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 210,
        freqEnd: 112,
        startOffset: 0.04,
        duration: 0.24,
        peakGain: 0.055,
      });
      break;

    case 'cardSwipe':
      // Crisp cardstock dream-card flick
      playFilteredNoise(bus, {
        filterType: 'highpass',
        freqStart: 1500,
        freqEnd: 2600,
        q: 0.7,
        duration: 0.068,
        peakGain: jitter(0.055, 0.1),
      });
      playTone(bus, {
        type: 'triangle',
        freqStart: jitter(330, 0.04),
        freqEnd: jitter(460, 0.04),
        duration: 0.058,
        peakGain: 0.038,
      });
      break;

    case 'coinFlip':
      // Suspenseful 3-beat card/coin flutter strictly aligned to the 480ms flip window
      playTone(bus, {
        type: 'triangle',
        freqStart: 660,
        freqEnd: 880,
        startOffset: 0,
        duration: 0.11,
        peakGain: 0.06,
      });
      playTone(bus, {
        type: 'triangle',
        freqStart: 784,
        freqEnd: 1046,
        startOffset: 0.14,
        duration: 0.12,
        peakGain: 0.065,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 988,
        freqEnd: 740,
        startOffset: 0.3,
        duration: 0.18,
        peakGain: 0.06,
      });
      playFilteredNoise(bus, {
        filterType: 'bandpass',
        freqStart: 1800,
        freqEnd: 900,
        q: 1.5,
        startOffset: 0.02,
        duration: 0.12,
        peakGain: 0.04,
      });
      break;

    case 'paperSlide':
      // Thermal diagnosis slip sliding out of clinic printer
      playFilteredNoise(bus, {
        filterType: 'bandpass',
        freqStart: 640,
        freqEnd: 1550,
        q: 1.1,
        duration: 0.19,
        peakGain: 0.065,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 280,
        freqEnd: 390,
        startOffset: 0.03,
        duration: 0.14,
        peakGain: 0.03,
      });
      break;

    case 'regimeShift':
      // 《时代号外》霸权确立转场：120ms 轻度电台白噪 + 三音号外铜管动机
      playFilteredNoise(bus, {
        filterType: 'bandpass',
        freqStart: 1950,
        freqEnd: 760,
        q: 2.1,
        startOffset: 0,
        duration: 0.12,
        peakGain: 0.065,
      });
      playTone(bus, {
        type: 'sawtooth',
        freqStart: 293.66, // D4
        startOffset: 0.1,
        duration: 0.12,
        peakGain: 0.055,
        lowpassHz: 1150,
      });
      playTone(bus, {
        type: 'sawtooth',
        freqStart: 349.23, // F4
        startOffset: 0.21,
        duration: 0.12,
        peakGain: 0.06,
        lowpassHz: 1280,
      });
      playTone(bus, {
        type: 'triangle',
        freqStart: 440, // A4
        startOffset: 0.33,
        duration: 0.28,
        peakGain: 0.08,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 220, // A3 厚度低音
        startOffset: 0.33,
        duration: 0.28,
        peakGain: 0.05,
      });
      break;

    case 'morph':
      // 存在形态切换（义体/电饭煲/营养缸/分身/穿模游魂）：顺滑科幻谐波滑音 + 锁定清音
      playTone(bus, {
        type: 'sine',
        freqStart: 260,
        freqEnd: 660,
        startOffset: 0,
        duration: 0.26,
        peakGain: 0.075,
      });
      playTone(bus, {
        type: 'triangle',
        freqStart: 390,
        freqEnd: 990,
        startOffset: 0.04,
        duration: 0.26,
        peakGain: 0.048,
        lowpassHz: 2400,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 1318.51, // E6
        startOffset: 0.24,
        duration: 0.18,
        peakGain: 0.042,
      });
      break;

    case 'relocate':
      // 栖息地迁徙搬家：行李箱扣锁轻响 + 双音到站提示铃
      playFilteredNoise(bus, {
        filterType: 'bandpass',
        freqStart: 2200,
        freqEnd: 920,
        q: 1.8,
        startOffset: 0,
        duration: 0.048,
        peakGain: 0.072,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 210,
        freqEnd: 96,
        startOffset: 0,
        duration: 0.06,
        peakGain: 0.068,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 523.25, // C5
        startOffset: 0.09,
        duration: 0.14,
        peakGain: 0.065,
      });
      playTone(bus, {
        type: 'sine',
        freqStart: 659.25, // E5
        startOffset: 0.2,
        duration: 0.24,
        peakGain: 0.075,
      });
      playTone(bus, {
        type: 'triangle',
        freqStart: 1318.51, // E6 泛音
        startOffset: 0.2,
        duration: 0.15,
        peakGain: 0.025,
      });
      break;
  }
}
