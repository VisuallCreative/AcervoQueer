import { CutsceneAct } from './launchCutscene';

export type CutsceneAudioStatus = 'active' | 'blocked' | 'muted' | 'unsupported';

export interface ToneCue {
  freq: number;
  delaySec: number;
  durationSec: number;
  gain: number;
  type: OscillatorType;
  attackSec?: number;
}

export interface ActAudioPlan {
  filterHz: number;
  padChords: ToneCue[];
  sparkleNotes: ToneCue[];
  hasBoom: boolean;
  boomFromHz?: number;
  boomToHz?: number;
  boomGain?: number;
  hasWhoosh: boolean;
  whooshFromHz?: number;
  whooshToHz?: number;
  whooshDurationSec?: number;
  whooshGain?: number;
}

const ACT_AUDIO_PLANS: Record<CutsceneAct, ActAudioPlan> = {
  awakening: {
    filterHz: 1100,
    padChords: [
      { freq: 130.81, delaySec: 0, durationSec: 2.8, gain: 0.09, type: 'sine', attackSec: 0.55 },
      { freq: 196.0, delaySec: 0.15, durationSec: 2.6, gain: 0.06, type: 'triangle', attackSec: 0.7 },
    ],
    sparkleNotes: [
      { freq: 659.25, delaySec: 0.55, durationSec: 1.1, gain: 0.055, type: 'sine', attackSec: 0.03 },
      { freq: 987.77, delaySec: 0.92, durationSec: 1.35, gain: 0.045, type: 'sine', attackSec: 0.04 },
    ],
    hasBoom: true,
    boomFromHz: 96,
    boomToHz: 42,
    boomGain: 0.22,
    hasWhoosh: true,
    whooshFromHz: 260,
    whooshToHz: 2200,
    whooshDurationSec: 1.6,
    whooshGain: 0.085,
  },
  brand: {
    filterHz: 2600,
    padChords: [
      { freq: 130.81, delaySec: 0, durationSec: 3.1, gain: 0.095, type: 'triangle', attackSec: 0.22 },
      { freq: 196.0, delaySec: 0.03, durationSec: 3.0, gain: 0.065, type: 'sine', attackSec: 0.35 },
      { freq: 246.94, delaySec: 0.06, durationSec: 2.8, gain: 0.052, type: 'sine', attackSec: 0.4 },
      { freq: 293.66, delaySec: 0.1, durationSec: 2.7, gain: 0.045, type: 'triangle', attackSec: 0.48 },
      { freq: 329.63, delaySec: 0.14, durationSec: 2.6, gain: 0.048, type: 'sine', attackSec: 0.5 },
    ],
    sparkleNotes: [
      { freq: 392.0, delaySec: 0.18, durationSec: 1.0, gain: 0.048, type: 'sine', attackSec: 0.02 },
      { freq: 493.88, delaySec: 0.32, durationSec: 1.1, gain: 0.046, type: 'sine', attackSec: 0.02 },
      { freq: 587.33, delaySec: 0.46, durationSec: 1.2, gain: 0.044, type: 'sine', attackSec: 0.02 },
      { freq: 659.25, delaySec: 0.62, durationSec: 1.4, gain: 0.048, type: 'sine', attackSec: 0.03 },
      { freq: 783.99, delaySec: 0.8, durationSec: 1.55, gain: 0.042, type: 'sine', attackSec: 0.03 },
    ],
    hasBoom: true,
    boomFromHz: 132,
    boomToHz: 46,
    boomGain: 0.28,
    hasWhoosh: true,
    whooshFromHz: 320,
    whooshToHz: 3400,
    whooshDurationSec: 0.9,
    whooshGain: 0.075,
  },
  manifesto: {
    filterHz: 3600,
    padChords: [
      { freq: 174.61, delaySec: 0, durationSec: 2.6, gain: 0.085, type: 'triangle', attackSec: 0.38 },
      { freq: 261.63, delaySec: 0.05, durationSec: 2.5, gain: 0.06, type: 'sine', attackSec: 0.42 },
      { freq: 329.63, delaySec: 0.1, durationSec: 2.4, gain: 0.052, type: 'sine', attackSec: 0.46 },
      { freq: 440.0, delaySec: 0.16, durationSec: 2.3, gain: 0.04, type: 'triangle', attackSec: 0.55 },
    ],
    sparkleNotes: [
      { freq: 659.25, delaySec: 0.24, durationSec: 1.15, gain: 0.046, type: 'sine', attackSec: 0.03 },
      { freq: 587.33, delaySec: 0.64, durationSec: 1.1, gain: 0.042, type: 'sine', attackSec: 0.03 },
      { freq: 523.25, delaySec: 1.08, durationSec: 1.25, gain: 0.046, type: 'sine', attackSec: 0.03 },
      { freq: 587.33, delaySec: 1.54, durationSec: 1.3, gain: 0.044, type: 'sine', attackSec: 0.03 },
    ],
    hasBoom: false,
    hasWhoosh: true,
    whooshFromHz: 480,
    whooshToHz: 2600,
    whooshDurationSec: 0.75,
    whooshGain: 0.05,
  },
  welcome: {
    filterHz: 6600,
    padChords: [
      { freq: 130.81, delaySec: 0, durationSec: 3.4, gain: 0.105, type: 'triangle', attackSec: 0.2 },
      { freq: 196.0, delaySec: 0.02, durationSec: 3.3, gain: 0.075, type: 'sine', attackSec: 0.28 },
      { freq: 261.63, delaySec: 0.04, durationSec: 3.2, gain: 0.068, type: 'triangle', attackSec: 0.3 },
      { freq: 329.63, delaySec: 0.06, durationSec: 3.1, gain: 0.06, type: 'sine', attackSec: 0.34 },
      { freq: 392.0, delaySec: 0.09, durationSec: 3.0, gain: 0.052, type: 'sine', attackSec: 0.38 },
      { freq: 493.88, delaySec: 0.12, durationSec: 2.9, gain: 0.046, type: 'sine', attackSec: 0.42 },
      { freq: 587.33, delaySec: 0.16, durationSec: 2.8, gain: 0.038, type: 'sine', attackSec: 0.48 },
    ],
    sparkleNotes: [
      { freq: 523.25, delaySec: 0.08, durationSec: 1.15, gain: 0.052, type: 'sine', attackSec: 0.02 },
      { freq: 659.25, delaySec: 0.2, durationSec: 1.25, gain: 0.052, type: 'sine', attackSec: 0.02 },
      { freq: 783.99, delaySec: 0.34, durationSec: 1.35, gain: 0.05, type: 'sine', attackSec: 0.02 },
      { freq: 987.77, delaySec: 0.5, durationSec: 1.5, gain: 0.048, type: 'sine', attackSec: 0.025 },
      { freq: 1174.66, delaySec: 0.68, durationSec: 1.7, gain: 0.042, type: 'sine', attackSec: 0.03 },
      { freq: 1046.5, delaySec: 0.92, durationSec: 2.0, gain: 0.045, type: 'sine', attackSec: 0.04 },
    ],
    hasBoom: true,
    boomFromHz: 146,
    boomToHz: 48,
    boomGain: 0.26,
    hasWhoosh: true,
    whooshFromHz: 420,
    whooshToHz: 5200,
    whooshDurationSec: 1.05,
    whooshGain: 0.085,
  },
};

export function getCutsceneActAudioPlan(act: CutsceneAct): ActAudioPlan {
  return ACT_AUDIO_PLANS[act];
}

export function resolveCutsceneAudioStatus(params: {
  supported: boolean;
  muted: boolean;
  contextState: AudioContextState | 'none';
}): CutsceneAudioStatus {
  if (!params.supported) return 'unsupported';
  if (params.muted) return 'muted';
  if (params.contextState === 'running') return 'active';
  return 'blocked';
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as typeof window & {
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Subtle pink-leaning noise for warm cinema whooshes
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
  }
  return buffer;
}

function createReverbImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const raw = (Math.random() * 2 - 1) * env;
      lp = lp * 0.55 + raw * 0.45;
      data[i] = lp;
    }
  }
  return impulse;
}

export interface CutsceneAudioEngine {
  readonly isSupported: boolean;
  startOrResume: () => Promise<CutsceneAudioStatus>;
  playAct: (act: CutsceneAct) => void;
  playConfirm: () => void;
  setMuted: (muted: boolean) => CutsceneAudioStatus;
  toggleMute: () => Promise<CutsceneAudioStatus>;
  getStatus: () => CutsceneAudioStatus;
  dispose: (fadeMs?: number) => void;
}

const MASTER_TARGET_GAIN = 0.62;

export function createCutsceneAudioEngine(
  onStatusChange?: (status: CutsceneAudioStatus) => void
): CutsceneAudioEngine {
  const AudioCtx = getAudioContextConstructor();
  const isSupported = Boolean(AudioCtx);

  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let dryBus: GainNode | null = null;
  let wetBus: GainNode | null = null;
  let filterNode: BiquadFilterNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let droneStarted = false;
  let disposed = false;
  let muted = false;
  let lastStatus: CutsceneAudioStatus = isSupported ? 'blocked' : 'unsupported';
  let currentAct: CutsceneAct = 'awakening';
  const playedActs = new Set<CutsceneAct>();
  const activeNodes = new Set<AudioScheduledSourceNode>();

  const emitStatus = (): CutsceneAudioStatus => {
    const status = resolveCutsceneAudioStatus({
      supported: isSupported,
      muted,
      contextState: ctx ? ctx.state : 'none',
    });
    if (status !== lastStatus) {
      lastStatus = status;
      onStatusChange?.(status);
    }
    return status;
  };

  const trackNode = (node: AudioScheduledSourceNode) => {
    activeNodes.add(node);
    node.onended = () => {
      activeNodes.delete(node);
    };
  };

  const ensureGraph = (): AudioContext | null => {
    if (disposed || !AudioCtx) return null;
    if (ctx) return ctx;

    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.22;

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.value = 140;
    warmth.gain.value = 2.8;

    filterNode = ctx.createBiquadFilter();
    filterNode.type = 'lowpass';
    filterNode.frequency.value = 1100;
    filterNode.Q.value = 0.65;

    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0.0001 : MASTER_TARGET_GAIN;

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.88;

    wetBus = ctx.createGain();
    wetBus.gain.value = 0.34;

    const convolver = ctx.createConvolver();
    convolver.buffer = createReverbImpulse(ctx, 1.85, 2.3);

    dryBus.connect(filterNode);
    wetBus.connect(convolver);
    convolver.connect(filterNode);
    filterNode.connect(warmth);
    warmth.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    noiseBuffer = createNoiseBuffer(ctx, 1.8);

    ctx.onstatechange = () => {
      if (!disposed) emitStatus();
    };

    return ctx;
  };

  const startAmbientDrone = () => {
    if (droneStarted || !ctx || !dryBus || !wetBus) return;
    droneStarted = true;
    const now = ctx.currentTime;

    const droneSpecs: Array<{ freq: number; detune: number; gain: number; type: OscillatorType }> = [
      { freq: 65.41, detune: -3, gain: 0.08, type: 'sine' },
      { freq: 65.41, detune: 3, gain: 0.045, type: 'triangle' },
      { freq: 130.81, detune: 4, gain: 0.032, type: 'sine' },
    ];

    for (const spec of droneSpecs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.type;
      osc.frequency.value = spec.freq;
      osc.detune.value = spec.detune;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(spec.gain, now + 1.1);
      osc.connect(gain);
      gain.connect(dryBus);
      gain.connect(wetBus);
      osc.start(now);
      trackNode(osc);
    }
  };

  const scheduleTone = (cue: ToneCue, wetSend = 0.55) => {
    if (!ctx || !dryBus || !wetBus) return;
    const startAt = ctx.currentTime + cue.delaySec;
    const attack = cue.attackSec ?? 0.05;
    const endAt = startAt + cue.durationSec;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const wetGain = ctx.createGain();
    osc.type = cue.type;
    osc.frequency.setValueAtTime(cue.freq, startAt);

    env.gain.setValueAtTime(0.0001, startAt);
    env.gain.linearRampToValueAtTime(cue.gain, startAt + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, endAt);

    wetGain.gain.value = wetSend;

    osc.connect(env);
    env.connect(dryBus);
    env.connect(wetGain);
    wetGain.connect(wetBus);

    osc.start(startAt);
    osc.stop(endAt + 0.06);
    trackNode(osc);
  };

  const scheduleBoom = (fromHz: number, toHz: number, peakGain: number) => {
    if (!ctx || !dryBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fromHz, now);
    osc.frequency.exponentialRampToValueAtTime(toHz, now + 0.55);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    osc.connect(env);
    env.connect(dryBus);
    osc.start(now);
    osc.stop(now + 1.0);
    trackNode(osc);
  };

  const scheduleWhoosh = (
    fromHz: number,
    toHz: number,
    durationSec: number,
    peakGain: number
  ) => {
    if (!ctx || !noiseBuffer || !dryBus || !wetBus) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = false;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(fromHz, now);
    band.frequency.exponentialRampToValueAtTime(toHz, now + durationSec);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + durationSec * 0.58);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(band);
    band.connect(env);
    env.connect(dryBus);
    env.connect(wetBus);

    src.start(now);
    src.stop(now + Math.min(durationSec + 0.08, noiseBuffer.duration));
    trackNode(src);
  };

  const triggerActCues = (act: CutsceneAct) => {
    if (disposed || muted || !ctx || ctx.state !== 'running') return;
    if (playedActs.has(act)) return;
    playedActs.add(act);

    startAmbientDrone();

    const plan = getCutsceneActAudioPlan(act);
    if (filterNode) {
      filterNode.frequency.setTargetAtTime(plan.filterHz, ctx.currentTime, 0.35);
    }

    if (plan.hasBoom && plan.boomFromHz && plan.boomToHz && plan.boomGain) {
      scheduleBoom(plan.boomFromHz, plan.boomToHz, plan.boomGain);
    }
    if (
      plan.hasWhoosh &&
      plan.whooshFromHz &&
      plan.whooshToHz &&
      plan.whooshDurationSec &&
      plan.whooshGain
    ) {
      scheduleWhoosh(plan.whooshFromHz, plan.whooshToHz, plan.whooshDurationSec, plan.whooshGain);
    }
    for (const cue of plan.padChords) {
      scheduleTone(cue, 0.6);
    }
    for (const cue of plan.sparkleNotes) {
      scheduleTone(cue, 0.9);
    }
  };

  const startOrResume = async (): Promise<CutsceneAudioStatus> => {
    if (disposed || !isSupported) return emitStatus();
    const audioCtx = ensureGraph();
    if (!audioCtx) return emitStatus();

    if (audioCtx.state === 'suspended') {
      try {
        await audioCtx.resume();
      } catch {
        // Autoplay blocked until a user gesture occurs
      }
    }

    if (!disposed && !muted && audioCtx.state === 'running') {
      triggerActCues(currentAct);
    }
    return emitStatus();
  };

  const playAct = (act: CutsceneAct) => {
    currentAct = act;
    if (disposed || !isSupported) return;
    if (ctx && ctx.state === 'running' && !muted) {
      triggerActCues(act);
    }
  };

  const playConfirm = () => {
    if (disposed || muted || !ctx || ctx.state !== 'running') return;
    scheduleTone({ freq: 523.25, delaySec: 0, durationSec: 0.42, gain: 0.08, type: 'sine', attackSec: 0.015 }, 0.7);
    scheduleTone({ freq: 783.99, delaySec: 0.055, durationSec: 0.55, gain: 0.07, type: 'sine', attackSec: 0.015 }, 0.85);
    scheduleTone({ freq: 1046.5, delaySec: 0.11, durationSec: 0.7, gain: 0.05, type: 'sine', attackSec: 0.02 }, 0.9);
  };

  const setMuted = (nextMuted: boolean): CutsceneAudioStatus => {
    muted = nextMuted;
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(muted ? 0.0001 : MASTER_TARGET_GAIN, ctx.currentTime, 0.06);
    }
    if (!muted && ctx && ctx.state === 'running') {
      triggerActCues(currentAct);
    }
    return emitStatus();
  };

  const toggleMute = async (): Promise<CutsceneAudioStatus> => {
    if (!isSupported) return emitStatus();
    if (!ctx || ctx.state !== 'running') {
      muted = false;
      const status = await startOrResume();
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(MASTER_TARGET_GAIN, ctx.currentTime, 0.05);
      }
      return status;
    }
    return setMuted(!muted);
  };

  const dispose = (fadeMs = 340) => {
    if (disposed) return;
    disposed = true;
    const localCtx = ctx;
    const localGain = masterGain;

    if (!localCtx) return;

    try {
      if (localGain && localCtx.state === 'running') {
        localGain.gain.cancelScheduledValues(localCtx.currentTime);
        localGain.gain.setTargetAtTime(0.0001, localCtx.currentTime, Math.max(0.04, fadeMs / 4000));
      }
    } catch {
      // Ignore Web Audio teardown issues
    }

    window.setTimeout(() => {
      for (const node of activeNodes) {
        try {
          node.stop();
        } catch {
          // Node may already have stopped
        }
      }
      activeNodes.clear();
      try {
        localCtx.onstatechange = null;
        if (localCtx.state !== 'closed') {
          void localCtx.close();
        }
      } catch {
        // Ignore close errors
      }
    }, Math.max(120, fadeMs));
  };

  return {
    isSupported,
    startOrResume,
    playAct,
    playConfirm,
    setMuted,
    toggleMute,
    getStatus: () => emitStatus(),
    dispose,
  };
}
