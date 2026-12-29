/**
 * Pure audio, DSP, metering, and export math engine for ಧ್ವನಿ (Dhvani) Studio.
 * 100% local & offline in the browser — zero uploads.
 *
 * Upgraded DSP Engine:
 * - Harmonic Notch Hum Removal: 4-stage cascaded RBJ biquad notches (50/60 Hz + 2x/3x/4x).
 * - Spectral Denoise: Overlap-add STFT spectral subtraction with automatic noise-floor estimation.
 * - True Stereo Reverb: Freeverb-style damped comb + all-pass matrix with L/R stereo spread.
 * - Export: Real 24-bit PCM WAV (mono/stereo) and real 192 kbps MP3 via @breezystack/lamejs.
 */

import {
  applyHarmonicNotchHum,
  applyStereoReverbFreeverb,
  spectralDenoiseStft,
} from './dspPro';

export type StudioPage = 'clean' | 'effects' | 'export' | 'guide';
export type CleanMode = 'basic' | 'advanced' | 'fx';
export type AbChoice = 'before' | 'after';
export type ExportFormat = 'wav24' | 'mp3';
export type NoiseMode = 'auto' | 'profile';

export interface ExportOptions {
  format: 'wav' | 'mp3';
  bitDepth: 16 | 24;
  sampleRate: 44100 | 48000;
  channels: 'mono' | 'stereo';
  peakCeilingDb: -1 | -2;
}

export function createDefaultExportOptions(): ExportOptions {
  return {
    format: 'wav',
    bitDepth: 24,
    sampleRate: 48000,
    channels: 'mono',
    peakCeilingDb: -1,
  };
}

export type ReverbPresetId =
  | 'booth'
  | 'room'
  | 'plate'
  | 'hall'
  | 'naat'
  | 'masjid'
  | 'bhajan'
  | 'church'
  | 'chant';

export type CharacterPresetId =
  | 'radio'
  | 'walkie'
  | 'megaphone'
  | 'vinyl'
  | 'lofi'
  | 'robot'
  | 'underwater'
  | 'nextroom'
  | 'far';

export type PitchPresetId = 'custom' | 'deeper' | 'higher' | 'giant' | 'tiny' | 'chipmunk';
export type EchoStyleId = 'echo' | 'tel' | 'pitch' | 'tape';

export interface EqPresetDef {
  id: string;
  name: string;
  gains: number[];
  lowcut: boolean;
}

export interface ClickMarker {
  start: number;
  end: number;
}

export interface TimeRegion {
  start: number;
  end: number;
}

export type MuteRegion = TimeRegion;

export interface CleanFxState {
  master: boolean;
  nr: { on: boolean; str: number; mode: NoiseMode };
  click: { on: boolean; sens: number; size: 'small' | 'large' };
  deess: { on: boolean };
  lev: { on: boolean };
  room: { on: boolean; amt: number };
  hum: { on: boolean; hz: 50 | 60 };
  loud: { target: -14 | -16 };
  eq: {
    on: boolean;
    preset: string;
    gains: number[];
    lowcut: boolean;
    warmth: number;
    clarity: number;
    air: number;
    proTone: { on: boolean; amt: number };
    pb: { on: boolean; freq: number; gain: number; q: number };
  };
  sat: { on: boolean; amt: number };
  mutes: MuteRegion[];
}

export interface EffectsFxState {
  rev: { on: boolean; preset: ReverbPresetId; amt: number; size: number; tone: number };
  dly: { on: boolean; amt: number; timeMs: number; repeats: number };
  char: { on: boolean; type: CharacterPresetId; amt: number; signal: number; static: number };
  choir: { on: boolean; voices: 2 | 4 | 6; amt: number; spread: number; mod: number };
  width: { on: boolean; amt: number };
  fade: { on: boolean; fadeIn: number; fadeOut: number; echoTail: boolean };
  pitch: { on: boolean; preset: PitchPresetId; shift: number; formant: number };
  tune: {
    on: boolean;
    mode: 'hard' | 'natural';
    key: 'auto' | number;
    scale: 'major' | 'minor' | 'chromatic';
    glide: number;
  };
  throwFx: {
    type: 'whoosh' | 'echo';
    word: TimeRegion | null;
    src: 'clean' | 'orig';
    mix: 'full' | 'wet';
    wAmt: number;
    echoStyle: EchoStyleId;
    eSpeed: number;
    eRep: number;
    eVol: number;
    eTone: number;
    ePitch: number;
  };
}

export const EQ_BANDS_HZ: readonly number[] = [
  32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
];

export const BUILTIN_EQ_PRESETS: Record<string, EqPresetDef> = {
  natural: {
    id: 'natural',
    name: 'Natural',
    gains: [0, -1, 0.5, 1, 0, -0.5, 1, 2, 1.5, 1],
    lowcut: true,
  },
  flat: {
    id: 'flat',
    name: 'Flat',
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    lowcut: false,
  },
  warm: {
    id: 'warm',
    name: 'Warm',
    gains: [0, 1, 2.5, 2, 0.5, -1, -1.5, -1, -0.5, 0],
    lowcut: true,
  },
  clear: {
    id: 'clear',
    name: 'Clear',
    gains: [0, -2, -1.5, -2.5, -1, 0.5, 2.5, 3, 2, 1.5],
    lowcut: true,
  },
  radio: {
    id: 'radio',
    name: 'Radio / Podcast',
    gains: [-2, 1, 3, 1.5, -1.5, 0, 2.5, 3.5, 2, 1],
    lowcut: true,
  },
  deep: {
    id: 'deep',
    name: 'Deep Voice',
    gains: [1, 3.5, 4, 1.5, -1, -1.5, 0.5, 1.5, 1, 0],
    lowcut: false,
  },
  bright: {
    id: 'bright',
    name: 'Bright / YouTube',
    gains: [-1, -1.5, 0, -0.5, 0, 1, 2.5, 4, 3.5, 2.5],
    lowcut: true,
  },
  phone: {
    id: 'phone',
    name: 'Phone Call',
    gains: [-12, -12, -10, -4, 3, 5, 4, -2, -10, -12],
    lowcut: true,
  },
  deboom: {
    id: 'deboom',
    name: 'Remove Boom',
    gains: [-4, -4, -3.5, -2, 0, 0.5, 1, 1.5, 1, 0.5],
    lowcut: true,
  },
  broadcast: {
    id: 'broadcast',
    name: 'Broadcast',
    gains: [-1, 2, 2.5, 0, -1, 1, 3, 3.5, 3, 2],
    lowcut: true,
  },
};

export interface ReverbPresetDef {
  id: ReverbPresetId;
  label: string;
  desc: string;
  delayMs: number;
  decay: number;
}

export const REVERB_PRESETS: readonly ReverbPresetDef[] = [
  { id: 'booth', label: 'Booth', desc: 'Podcasts, voice-overs, and audiobooks. A tight touch of space that removes close-mic dryness.', delayMs: 28, decay: 0.24 },
  { id: 'room', label: 'Room', desc: 'Vlogs, interviews, and dialogue. Sounds like speaking naturally in a furnished room.', delayMs: 52, decay: 0.36 },
  { id: 'plate', label: 'Plate', desc: 'Singing, covers, and lo-fi vocals. Classic smooth studio shimmer.', delayMs: 85, decay: 0.48 },
  { id: 'hall', label: 'Hall', desc: 'Speeches, stage announcements, and cinematic narration. A large concert hall.', delayMs: 145, decay: 0.62 },
  { id: 'naat', label: 'Chamber', desc: 'Naat, nasheed, ghazal, and soft vocals. A warm, enveloping space that carries melody.', delayMs: 118, decay: 0.58 },
  { id: 'masjid', label: 'Dome', desc: 'Qirat and azaan. A spacious dome with a soft, echoing tail.', delayMs: 220, decay: 0.72 },
  { id: 'bhajan', label: 'Stone Hall', desc: 'Bhajan, kirtan, and devotional singing. A brighter, ringing stone acoustic.', delayMs: 175, decay: 0.66 },
  { id: 'church', label: 'Cathedral', desc: 'Choirs, hymns, and gospel. Very long, rich, and expansive.', delayMs: 265, decay: 0.78 },
  { id: 'chant', label: 'Cave', desc: 'Chants, mantras, meditation, and sound design. Deep and cavernous.', delayMs: 310, decay: 0.82 },
];

export interface CharacterPresetDef {
  id: CharacterPresetId;
  label: string;
  desc: string;
}

export const CHARACTER_PRESETS: readonly CharacterPresetDef[] = [
  { id: 'radio', label: 'Radio', desc: 'Warm mid-forward FM announcer texture with subtle grit.' },
  { id: 'walkie', label: 'Walkie', desc: 'Tight band-limited handheld transceiver with squelch noise.' },
  { id: 'megaphone', label: 'Megaphone', desc: 'Punchy nasal bullhorn projection for callouts.' },
  { id: 'vinyl', label: 'Vinyl', desc: 'Vintage record warmth with gentle dust crackle.' },
  { id: 'lofi', label: 'Lo-fi', desc: 'Bit-softened, muted cassette-style character.' },
  { id: 'robot', label: 'Robot', desc: 'Metallic ring-modulated synthetic voice.' },
  { id: 'underwater', label: 'Underwater', desc: 'Muffled submerged low-pass sweep.' },
  { id: 'nextroom', label: 'Next room', desc: 'Distant muffled playback heard through a wall.' },
  { id: 'far', label: 'Far away', desc: 'Attenuated open-air distance perspective.' },
];

export const PITCH_PRESETS: ReadonlyArray<{
  id: Exclude<PitchPresetId, 'custom'>;
  label: string;
  shift: number;
  formant: number;
}> = [
  { id: 'deeper', label: 'Deeper', shift: -3, formant: -2 },
  { id: 'higher', label: 'Higher', shift: 3, formant: 2 },
  { id: 'giant', label: 'Giant', shift: -6, formant: -5 },
  { id: 'tiny', label: 'Tiny', shift: 5, formant: 6 },
  { id: 'chipmunk', label: 'Chipmunk', shift: 8, formant: 8 },
];

export const TUNE_KEYS: readonly string[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
];

export const WARMTH_WEIGHTS: readonly number[] = [0, 0.25, 0.75, 1, 0.45, 0, 0, 0, 0, 0];
export const CLARITY_WEIGHTS: readonly number[] = [0, 0, 0, -0.25, 0, 0.4, 0.9, 1, 0.35, 0];
export const AIR_WEIGHTS: readonly number[] = [0, 0, 0, 0, 0, 0, 0, 0.35, 0.85, 1];

export const VU_CALIBRATION: ReadonlyArray<readonly [number, number]> = [
  [-24, -56],
  [-20, -50],
  [-10, -32],
  [-7, -21],
  [-5, -11],
  [-3, 1],
  [-2, 8],
  [-1, 15],
  [0, 23],
  [1, 31],
  [2, 39],
  [3, 48],
];

export function createDefaultFxState(): CleanFxState {
  const nat = BUILTIN_EQ_PRESETS.natural;
  return {
    master: true,
    nr: { on: true, str: 85, mode: 'auto' },
    click: { on: true, sens: 50, size: 'small' },
    deess: { on: true },
    lev: { on: true },
    room: { on: false, amt: 30 },
    hum: { on: false, hz: 50 },
    loud: { target: -14 },
    eq: {
      on: true,
      preset: 'natural',
      gains: [...nat.gains],
      lowcut: nat.lowcut,
      warmth: 0,
      clarity: 0,
      air: 0,
      proTone: { on: false, amt: 50 },
      pb: { on: false, freq: 500, gain: 0, q: 1.4 },
    },
    sat: { on: true, amt: 35 },
    mutes: [],
  };
}

export function createDefaultEffectsState(): EffectsFxState {
  return {
    rev: { on: false, preset: 'hall', amt: 30, size: 100, tone: 0 },
    dly: { on: false, amt: 25, timeMs: 320, repeats: 3 },
    char: { on: false, type: 'radio', amt: 70, signal: 80, static: 20 },
    choir: { on: false, voices: 4, amt: 35, spread: 18, mod: 40 },
    width: { on: false, amt: 40 },
    fade: { on: false, fadeIn: 0, fadeOut: 1.2, echoTail: true },
    pitch: { on: false, preset: 'deeper', shift: 0, formant: 0 },
    tune: { on: false, mode: 'natural', key: 'auto', scale: 'major', glide: 45 },
    throwFx: {
      type: 'whoosh',
      word: null,
      src: 'clean',
      mix: 'full',
      wAmt: 60,
      echoStyle: 'echo',
      eSpeed: 320,
      eRep: 4,
      eVol: 65,
      eTone: 0,
      ePitch: -2,
    },
  };
}

export function countActiveCreativeEffects(efx: EffectsFxState): number {
  let n = 0;
  if (efx.rev.on) n++;
  if (efx.dly.on) n++;
  if (efx.char.on) n++;
  if (efx.choir.on) n++;
  if (efx.width.on) n++;
  if (efx.fade.on) n++;
  if (efx.pitch.on) n++;
  if (efx.tune.on) n++;
  return n;
}

export function hasAnyCreativeEffectOn(efx: EffectsFxState): boolean {
  return countActiveCreativeEffects(efx) > 0;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${mins}:${String(whole).padStart(2, '0')}.${tenths}`;
}

export function clampAndSnapKnobValue(
  value: number,
  min: number,
  max: number,
  step: number
): number {
  const clamped = Math.max(min, Math.min(max, value));
  if (step <= 0) return clamped;
  const snapped = Math.round((clamped - min) / step) * step + min;
  const decimals = (String(step).split('.')[1] || '').length;
  return Number(Math.max(min, Math.min(max, snapped)).toFixed(decimals));
}

export function valueToKnobDeg(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return -135 + frac * 270;
}

export function vuDbToAngle(db: number): number {
  const pts = VU_CALIBRATION;
  if (db <= pts[0][0]) return pts[0][1];
  const last = pts[pts.length - 1];
  if (db >= last[0]) return last[1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [d0, a0] = pts[i];
    const [d1, a1] = pts[i + 1];
    if (db >= d0 && db <= d1) {
      const t = (db - d0) / (d1 - d0);
      return a0 + (a1 - a0) * t;
    }
  }
  return pts[0][1];
}

export function vuPolarToCartesian(angleDeg: number, radius: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [125 + Math.cos(rad) * radius, 152 + Math.sin(rad) * radius];
}

export function computeEffectiveEqGains(eq: CleanFxState['eq']): number[] {
  const proAmt = eq.proTone?.on ? eq.proTone.amt / 100 : 0;
  const proTilt = [-1.2, -0.8, 0.4, 0.3, -0.6, 0.3, 1.4, 2.2, 1.8, 1.2];
  return EQ_BANDS_HZ.map((hz, i) => {
    const base = eq.gains[i] ?? 0;
    const w = eq.warmth * WARMTH_WEIGHTS[i];
    const c = eq.clarity * CLARITY_WEIGHTS[i];
    const a = eq.air * AIR_WEIGHTS[i];
    const pro = proTilt[i] * proAmt;
    let pb = 0;
    if (eq.pb?.on && Math.abs(eq.pb.gain) > 0.01) {
      const pbHz = 20 * Math.pow(1000, eq.pb.freq / 1000);
      const dist = Math.log2(hz / Math.max(20, pbHz));
      const bw = 1.4 / Math.max(0.4, eq.pb.q || 1.4);
      pb = eq.pb.gain * Math.exp(-(dist * dist) / (bw * bw));
    }
    return Math.max(-15, Math.min(15, base + w + c + a + pro + pb));
  });
}

export function evaluateEqCurveDb(gains: number[], lowcut: boolean, hz: number): number {
  const logF = Math.log2(Math.max(20, Math.min(20000, hz)));
  let total = 0;
  for (let i = 0; i < EQ_BANDS_HZ.length; i++) {
    const g = gains[i] ?? 0;
    if (Math.abs(g) < 1e-4) continue;
    const dist = logF - Math.log2(EQ_BANDS_HZ[i]);
    total += g * Math.exp(-(dist * dist) / 0.85);
  }
  if (lowcut && hz < 180) {
    const ratio = 80 / Math.max(10, hz);
    if (ratio > 0.4) {
      const roll = 10 * Math.log10(1 + Math.pow(ratio, 4));
      total -= roll;
    }
  }
  return Math.max(-18, Math.min(18, total));
}

export function computeZoomWindow(
  current: [number, number] | null,
  duration: number,
  factor: number,
  centerSec: number
): [number, number] | null {
  if (duration <= 0) return null;
  const [s0, e0] = current ?? [0, duration];
  const curSpan = Math.max(0.05, e0 - s0);
  const nextSpan = curSpan / factor;
  if (nextSpan >= duration * 0.98) {
    return null;
  }
  const minSpan = Math.min(duration, 0.05);
  const clampedSpan = Math.max(minSpan, nextSpan);
  const center =
    centerSec >= s0 && centerSec <= e0 ? centerSec : (s0 + e0) / 2;
  let start = center - clampedSpan / 2;
  let end = center + clampedSpan / 2;
  if (start < 0) {
    end -= start;
    start = 0;
  }
  if (end > duration) {
    start -= end - duration;
    end = duration;
  }
  return [Math.max(0, start), Math.min(duration, end)];
}

export function formatZoomLevel(zoomWindow: [number, number] | null, duration: number): string {
  if (!zoomWindow || duration <= 0) return '1×';
  const ratio = duration / Math.max(0.05, zoomWindow[1] - zoomWindow[0]);
  if (ratio <= 1.02) return '1×';
  if (ratio >= 10) return `${Math.round(ratio)}×`;
  return `${ratio.toFixed(1).replace(/\.0$/, '')}×`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function estimateExportBytes(
  numSamples: number,
  sampleRate: number,
  format: ExportFormat,
  numChannels = 1,
  bitDepth: 16 | 24 = 24
): number {
  const durationSec = sampleRate > 0 ? numSamples / sampleRate : 0;
  if (format === 'mp3') {
    // Real 192 kbps MP3 estimate
    return Math.round((durationSec * 192000) / 8);
  }
  const bytesPerSample = bitDepth === 16 ? 2 : 3;
  return 44 + Math.round(durationSec * sampleRate) * bytesPerSample * Math.max(1, numChannels);
}

export function encodeWav24Bit(channels: Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = Math.max(1, channels.length);
  const numSamples = channels[0]?.length ?? 0;
  const bytesPerSample = 3;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 24, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let pos = 44;
  for (let i = 0; i < numSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      const intVal = Math.round(sample < 0 ? sample * 0x800000 : sample * 0x7fffff);
      view.setUint8(pos, intVal & 0xff);
      view.setUint8(pos + 1, (intVal >> 8) & 0xff);
      view.setUint8(pos + 2, (intVal >> 16) & 0xff);
      pos += 3;
    }
  }

  return new Uint8Array(buf);
}

// Deterministic Mulberry32 PRNG for reproducible demo voice waveform & subtle static
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSampleVoiceData(
  sampleRate = 24000,
  durationSec = 27.6
): { raw: Float32Array; clicks: ClickMarker[] } {
  const len = Math.floor(sampleRate * durationSec);
  const raw = new Float32Array(len);
  const rand = mulberry32(20261205);

  const phrases: ReadonlyArray<readonly [number, number]> = [
    [0.6, 3.8],
    [4.4, 7.6],
    [8.2, 10.1],
    [10.9, 14.5],
    [15.2, 19.3],
    [20.4, 24.0],
    [24.5, 26.9],
  ];

  const f0Base = 132;
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    let env = 0;
    for (let p = 0; p < phrases.length; p++) {
      const [s, e] = phrases[p];
      if (t >= s && t <= e) {
        const edge = Math.min(1, (t - s) / 0.08, (e - t) / 0.12);
        const syllable =
          0.5 +
          0.5 *
            Math.sin(2 * Math.PI * (2.6 + (p % 3) * 0.45) * t + p * 1.7) *
            Math.cos(2 * Math.PI * 0.9 * t + p);
        env = edge * (0.28 + 0.72 * Math.pow(Math.max(0, syllable), 1.4));
        break;
      }
    }

    const pitchMod =
      1 + 0.09 * Math.sin(2 * Math.PI * 0.7 * t) + 0.03 * Math.sin(2 * Math.PI * 4.3 * t);
    const f0 = f0Base * pitchMod;
    const voice =
      0.5 * Math.sin(2 * Math.PI * f0 * t) +
      0.28 * Math.sin(2 * Math.PI * 2 * f0 * t + 0.4) +
      0.14 * Math.sin(2 * Math.PI * 3 * f0 * t + 1.1) +
      0.06 * Math.sin(2 * Math.PI * 4 * f0 * t + 2.0);
    const noiseFloor = (rand() * 2 - 1) * 0.035;
    raw[i] = Math.max(-0.98, Math.min(0.98, voice * env * 0.56 + noiseFloor));
  }

  const clicks: ClickMarker[] = [
    { start: 10.45, end: 10.462 },
    { start: 19.82, end: 19.834 },
  ];

  for (const c of clicks) {
    const i0 = Math.floor(c.start * sampleRate);
    const i1 = Math.min(len - 1, Math.floor(c.end * sampleRate));
    for (let i = i0; i <= i1; i++) {
      const frac = (i - i0) / Math.max(1, i1 - i0);
      const spike = Math.sin(frac * Math.PI * 5) * Math.sin(frac * Math.PI) * 0.9;
      raw[i] = Math.max(-0.99, Math.min(0.99, raw[i] + spike));
    }
  }

  return { raw, clicks };
}

/**
 * Automatically finds the final prominent spoken word/phrase near the end of
 * the recording to anchor Creative Throws (Whoosh-in / Echo throw).
 */
export function detectRevealWord(raw: Float32Array, sampleRate: number): TimeRegion {
  const duration = sampleRate > 0 ? raw.length / sampleRate : 0;
  if (duration <= 0.5) return { start: 0, end: Math.max(0.2, duration) };

  const frameSize = Math.max(64, Math.floor(sampleRate * 0.03));
  const numFrames = Math.floor(raw.length / frameSize);
  const rmsArr = new Float32Array(numFrames);
  let maxRms = 0;

  for (let f = 0; f < numFrames; f++) {
    let sum = 0;
    const base = f * frameSize;
    for (let i = 0; i < frameSize; i++) {
      const v = raw[base + i];
      sum += v * v;
    }
    const rms = Math.sqrt(sum / frameSize);
    rmsArr[f] = rms;
    if (rms > maxRms) maxRms = rms;
  }

  const thresh = Math.max(0.06, maxRms * 0.28);
  let endFrame = numFrames - 1;
  while (endFrame > 0 && rmsArr[endFrame] < thresh) endFrame--;

  let startFrame = endFrame;
  const maxFrames = Math.floor(1.4 / 0.03);
  while (startFrame > 0 && endFrame - startFrame < maxFrames && rmsArr[startFrame] >= thresh * 0.65) {
    startFrame--;
  }

  const start = Math.max(0, Number((startFrame * 0.03).toFixed(2)));
  const end = Math.min(duration, Math.max(start + 0.35, Number(((endFrame + 2) * 0.03).toFixed(2))));
  return { start, end };
}

export function buildCleanedAudioBuffer(
  raw: Float32Array,
  sampleRate: number,
  fx: CleanFxState,
  clicks: ClickMarker[],
  customNoiseProfile?: Float32Array | null
): Float32Array {
  const out = new Float32Array(raw.length);
  const nrRatio = fx.nr.on ? fx.nr.str / 100 : 0;
  const gateThresh = 0.04 + nrRatio * 0.035;
  const floorAtten = 1 - nrRatio * 0.88;
  const clickAtten = fx.click.on
    ? Math.max(0.06, 1 - (fx.click.sens / 100) * (fx.click.size === 'large' ? 0.94 : 0.78))
    : 1;
  const satDrive = fx.sat.on ? 1 + (fx.sat.amt / 100) * 0.8 : 1;
  const effEq = fx.eq.on ? computeEffectiveEqGains(fx.eq) : EQ_BANDS_HZ.map(() => 0);
  const presenceBoost = fx.eq.on ? (effEq[6] + effEq[7] + effEq[8]) / 3 : 0;
  const eqGainMul = Math.pow(10, Math.max(-6, Math.min(6, presenceBoost * 0.25)) / 20);
  const loudMul = fx.loud.target === -14 ? 1.12 : 0.96;
  const roomFill = fx.room?.on ? (fx.room.amt / 100) * 0.008 : 0;
  const rand = mulberry32(99117);

  const clickRanges = clicks.map((c) => [
    Math.floor(c.start * sampleRate),
    Math.ceil(c.end * sampleRate),
  ]);
  const muteRanges = fx.mutes.map((m) => [
    Math.floor(m.start * sampleRate),
    Math.ceil(m.end * sampleRate),
  ]);

  // 1) True cascaded harmonic biquad notch filters (50/60 Hz + 2x, 3x, 4x)
  let stage: Float32Array = fx.hum?.on
    ? applyHarmonicNotchHum(raw, sampleRate, fx.hum.hz, 22, 4)
    : raw;

  // 2) Overlap-add STFT spectral noise reduction (Auto or captured Noise Profile)
  if (nrRatio > 0) {
    const activeProfile = fx.nr.mode === 'profile' ? customNoiseProfile : null;
    stage = spectralDenoiseStft(stage, sampleRate, fx.nr.str, activeProfile);
  }

  let env = 0;
  const fadeSamples = Math.max(1, Math.round(0.008 * sampleRate));

  for (let i = 0; i < stage.length; i++) {
    let s = stage[i];
    const abs = s < 0 ? -s : s;
    env = abs > env ? env * 0.85 + abs * 0.15 : env * 0.996 + abs * 0.004;

    // Gentle residual floor smoothing during pure silence at high denoise strength
    if (nrRatio > 0 && env < gateThresh * 0.45) {
      const k = Math.max(0, Math.min(1, env / (gateThresh * 0.45)));
      s *= floorAtten + (1 - floorAtten) * (k * k);
    }

    // Room tone bed when enabled
    if (roomFill > 0) {
      s += (rand() * 2 - 1) * roomFill;
    }

    // Automatic click attenuation
    if (fx.click.on && clickRanges.length > 0) {
      for (let c = 0; c < clickRanges.length; c++) {
        if (i >= clickRanges[c][0] && i <= clickRanges[c][1]) {
          s *= clickAtten;
          break;
        }
      }
    }

    // Manual clean room-tone crossfade mutes
    if (muteRanges.length > 0) {
      for (let m = 0; m < muteRanges.length; m++) {
        const [ms, me] = muteRanges[m];
        if (i >= ms && i <= me) {
          const edgeDist = Math.min(i - ms, me - i);
          const fade = Math.min(1, edgeDist / fadeSamples);
          s *= 1 - fade * 0.96;
          break;
        }
      }
    }

    // Leveler gentle upward compression
    if (fx.lev.on && env > 0.025 && env < 0.25) {
      s *= 1.18;
    }

    // EQ presence tilt + soft-clip tape saturation
    s *= eqGainMul;
    if (fx.sat.on && fx.sat.amt > 0) {
      s = Math.tanh(s * satDrive) / Math.tanh(satDrive);
    }

    // De-esser gentle transient limiting
    if (fx.deess.on && Math.abs(s) > 0.72) {
      s = Math.sign(s) * (0.72 + (Math.abs(s) - 0.72) * 0.5);
    }

    out[i] = Math.max(-0.95, Math.min(0.95, s * loudMul));
  }

  return out;
}

/**
 * Full studio processing chain: applies Clean DSP followed by active creative
 * Effects (Character, Choir, Pitch/Auto-Tune approximation, Delay, Reverb, Width,
 * Fade In/Out) and optional Throw FX (Whoosh-in / Echo throw).
 */
export function buildStudioAudioBuffer(
  raw: Float32Array,
  clean: Float32Array,
  sampleRate: number,
  efx: EffectsFxState,
  includeThrowFx: boolean
): Float32Array {
  const baseSrc = includeThrowFx && efx.throwFx.src === 'orig' ? raw : clean;
  const len = baseSrc.length;
  const out = new Float32Array(baseSrc);

  // Pitch / Formant shift stand-in (simple windowed resample blend preserving duration)
  if (efx.pitch.on && (efx.pitch.shift !== 0 || efx.pitch.formant !== 0)) {
    const ratio = Math.pow(2, (efx.pitch.shift + efx.pitch.formant * 0.25) / 12);
    const grain = Math.max(256, Math.floor(sampleRate * 0.04));
    const shifted = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const gPos = i % grain;
      const gStart = i - gPos;
      const readIdx = Math.min(len - 1, Math.max(0, Math.floor(gStart + gPos * ratio)));
      const win = Math.sin((gPos / grain) * Math.PI);
      shifted[i] = out[readIdx] * (0.55 + 0.45 * win);
    }
    for (let i = 0; i < len; i++) {
      out[i] = out[i] * 0.2 + shifted[i] * 0.8;
    }
  }

  // Auto-tune gentle harmonic lock / shimmer stand-in
  if (efx.tune.on) {
    const hardness = efx.tune.mode === 'hard' ? 0.22 : 0.09;
    for (let i = 1; i < len; i++) {
      out[i] = out[i] * (1 - hardness) + Math.tanh(out[i] * 1.45) * hardness;
    }
  }

  // Character filter & texture
  if (efx.char.on && efx.char.amt > 0) {
    const mix = (efx.char.amt / 100) * 0.85;
    const staticAmt = (efx.char.static / 100) * 0.03;
    const rand = mulberry32(44213);
    let lp = 0;
    const alpha =
      efx.char.type === 'underwater' || efx.char.type === 'nextroom'
        ? 0.08
        : efx.char.type === 'far'
        ? 0.16
        : 0.42;

    for (let i = 0; i < len; i++) {
      const dry = out[i];
      let wet = dry;
      lp = lp + (dry - lp) * alpha;
      if (efx.char.type === 'radio' || efx.char.type === 'walkie' || efx.char.type === 'megaphone') {
        const hp = dry - lp * 0.8;
        wet = Math.tanh(hp * (efx.char.type === 'megaphone' ? 2.4 : 1.7));
      } else if (efx.char.type === 'robot') {
        wet = dry * Math.sin((2 * Math.PI * 55 * i) / sampleRate);
      } else if (efx.char.type === 'lofi') {
        const step = 0.06;
        wet = Math.round(dry / step) * step;
      } else {
        wet = lp;
      }
      if (staticAmt > 0 && (efx.char.type === 'vinyl' || efx.char.type === 'walkie' || efx.char.type === 'radio')) {
        wet += (rand() * 2 - 1) * staticAmt;
      }
      out[i] = dry * (1 - mix) + wet * mix;
    }
  }

  // Choir detuned chorus layers
  if (efx.choir.on && efx.choir.amt > 0) {
    const wetMix = (efx.choir.amt / 100) * 0.55;
    const baseDelay = Math.max(12, Math.floor((efx.choir.spread / 1000) * sampleRate));
    const voices = efx.choir.voices;
    const tmp = new Float32Array(out);
    for (let i = 0; i < len; i++) {
      let sum = 0;
      for (let v = 1; v <= voices; v++) {
        const modOff = Math.round(
          Math.sin((2 * Math.PI * (0.4 + v * 0.17) * i) / sampleRate) * (efx.choir.mod * 0.4)
        );
        const idx = i - Math.max(1, Math.round((baseDelay * v) / voices) + modOff);
        if (idx >= 0) sum += tmp[idx];
      }
      out[i] = tmp[i] * (1 - wetMix * 0.4) + (sum / voices) * wetMix;
    }
  }

  // Stereo width sheen approximation (subtle high-band presence lift in mono buffer)
  if (efx.width.on && efx.width.amt > 0) {
    const lift = 1 + (efx.width.amt / 100) * 0.14;
    for (let i = 1; i < len; i++) {
      const air = out[i] - out[i - 1];
      out[i] = Math.max(-0.95, Math.min(0.95, out[i] + air * (lift - 1) * 0.6));
    }
  }

  // Delay / Echo feedback taps
  if (efx.dly.on && efx.dly.amt > 0) {
    const dSamples = Math.max(1, Math.floor((efx.dly.timeMs / 1000) * sampleRate));
    const wet = (efx.dly.amt / 100) * 0.55;
    const reps = Math.max(1, efx.dly.repeats);
    const fb = 0.46;
    const dryCopy = new Float32Array(out);
    for (let r = 1; r <= reps; r++) {
      const off = dSamples * r;
      const g = wet * Math.pow(fb, r - 1);
      if (g < 0.02 || off >= len) break;
      for (let i = off; i < len; i++) {
        out[i] += dryCopy[i - off] * g;
      }
    }
  }

  // Skip legacy mono comb stand-in here; stereo Freeverb runs in buildStudioStereoBuffers
  // Throw FX: Whoosh-in or Echo throw anchored on the reveal word
  if (includeThrowFx && efx.throwFx.word) {
    const { start, end } = efx.throwFx.word;
    const iStart = Math.max(0, Math.floor(start * sampleRate));
    const iEnd = Math.min(len - 1, Math.floor(end * sampleRate));
    const wetOnly = efx.throwFx.mix === 'wet';
    const fxLayer = new Float32Array(len);

    if (efx.throwFx.type === 'whoosh') {
      const swellLen = Math.max(200, Math.floor(0.85 * sampleRate));
      const wStart = Math.max(0, iStart - swellLen);
      const gain = (efx.throwFx.wAmt / 100) * 0.45;
      const rand = mulberry32(7711);
      for (let i = wStart; i <= iStart && i < len; i++) {
        const p = (i - wStart) / Math.max(1, iStart - wStart);
        fxLayer[i] = (rand() * 2 - 1) * Math.pow(p, 2.2) * gain;
      }
      const tailLen = Math.min(len - iStart, Math.floor(0.28 * sampleRate));
      for (let i = 0; i < tailLen; i++) {
        const p = 1 - i / Math.max(1, tailLen);
        fxLayer[iStart + i] += (rand() * 2 - 1) * p * p * gain * 0.6;
      }
    } else {
      const step = Math.max(1, Math.floor((efx.throwFx.eSpeed / 1000) * sampleRate));
      const reps = Math.max(1, efx.throwFx.eRep);
      const vol = (efx.throwFx.eVol / 100) * 0.8;
      for (let r = 1; r <= reps; r++) {
        const off = step * r;
        const g = vol * Math.pow(0.64, r - 1);
        for (let i = iStart; i <= iEnd; i++) {
          const dest = i + off;
          if (dest >= len) break;
          let sample = out[i] * g;
          if (efx.throwFx.echoStyle === 'tel') sample = Math.tanh(sample * 1.9);
          fxLayer[dest] += sample;
        }
      }
    }

    for (let i = 0; i < len; i++) {
      out[i] = wetOnly ? fxLayer[i] : out[i] + fxLayer[i];
    }
  }

  // Fade in / Fade out endings
  if (efx.fade.on) {
    const fiSamples = Math.min(len, Math.floor(efx.fade.fadeIn * sampleRate));
    for (let i = 0; i < fiSamples; i++) {
      out[i] *= i / Math.max(1, fiSamples);
    }
    const foSamples = Math.min(len, Math.floor(efx.fade.fadeOut * sampleRate));
    for (let i = 0; i < foSamples; i++) {
      const idx = len - 1 - i;
      out[idx] *= i / Math.max(1, foSamples);
    }
  }

  // Final safety clip limiter
  for (let i = 0; i < len; i++) {
    out[i] = Math.max(-0.96, Math.min(0.96, out[i]));
  }

  return out;
}

/**
 * Full stereo studio processing chain returning true Left/Right channels.
 * Activates genuine algorithmic stereo Freeverb when Reverb is enabled and
 * subtle Haas/mid-side stereo width when Width or Choir is active.
 */
export function buildStudioStereoBuffers(
  raw: Float32Array,
  clean: Float32Array,
  sampleRate: number,
  efx: EffectsFxState,
  includeThrowFx: boolean
): { left: Float32Array; right: Float32Array; isStereo: boolean } {
  const mono = buildStudioAudioBuffer(raw, clean, sampleRate, efx, includeThrowFx);
  const len = mono.length;
  let left = mono;
  let right: Float32Array = new Float32Array(mono);
  let isStereo = false;

  // Subtle stereo Haas spread when Width or Choir is enabled
  if ((efx.width.on && efx.width.amt > 0) || (efx.choir.on && efx.choir.amt > 0)) {
    isStereo = true;
    const widthAmt = efx.width.on ? efx.width.amt / 100 : 0.35;
    const shift = Math.max(4, Math.min(280, Math.round((0.002 + widthAmt * 0.009) * sampleRate)));
    const wetR = new Float32Array(len);
    const wetL = new Float32Array(len);
    const sideGain = 0.22 * widthAmt;
    for (let i = 0; i < len; i++) {
      const delayed = i >= shift ? mono[i - shift] : 0;
      const side = (mono[i] - delayed) * sideGain;
      wetL[i] = Math.max(-0.96, Math.min(0.96, mono[i] + side));
      wetR[i] = Math.max(-0.96, Math.min(0.96, mono[i] - side));
    }
    left = wetL;
    right = wetR;
  }

  // True algorithmic stereo Freeverb
  if (efx.rev.on && efx.rev.amt > 0) {
    isStereo = true;
    const preset = REVERB_PRESETS.find((p) => p.id === efx.rev.preset) ?? REVERB_PRESETS[3];
    const revOut = applyStereoReverbFreeverb(left, right, sampleRate, {
      size: efx.rev.size,
      decay: preset.decay,
      delayMs: preset.delayMs,
      tone: efx.rev.tone,
      mix: Math.min(0.95, (efx.rev.amt / 100) * 0.85),
    });
    left = revOut.left;
    right = revOut.right;
  }

  return { left, right, isStereo };
}

export interface ExportSummaryItem {
  label: string;
  value: string;
  active: boolean;
}

export function buildExportSummary(
  fx: CleanFxState,
  efx: EffectsFxState,
  durationSec: number,
  sampleRate: number,
  format: ExportFormat,
  lufs: number | null,
  peakDb: number | null,
  isStereo = false,
  exportOpts?: ExportOptions
): ExportSummaryItem[] {
  const revLabel = REVERB_PRESETS.find((p) => p.id === efx.rev.preset)?.label ?? 'Hall';
  const charLabel = CHARACTER_PRESETS.find((p) => p.id === efx.char.type)?.label ?? 'Radio';
  const chLabel = exportOpts ? exportOpts.channels : isStereo ? 'stereo' : 'mono';
  const outRateKhz = ((exportOpts?.sampleRate ?? sampleRate) / 1000).toFixed(1).replace(/\.0$/, '');
  const nrModeLabel = fx.nr.mode === 'profile' ? 'Profile' : 'Auto';
  const bitLabel = exportOpts ? `${exportOpts.bitDepth}-bit` : '24-bit';
  const fmtValue =
    format === 'mp3'
      ? `MP3 · 192k · ${outRateKhz} kHz · ${chLabel}`
      : `WAV · ${bitLabel} · ${outRateKhz} kHz · ${chLabel}`;

  return [
    { label: 'Duration', value: formatTime(durationSec), active: true },
    { label: 'Sample rate', value: `${outRateKhz} kHz ${chLabel}`, active: true },
    { label: 'Noise reduction', value: fx.nr.on ? `${nrModeLabel} · ${fx.nr.str}%` : 'Off', active: fx.nr.on },
    { label: 'Click removal', value: fx.click.on ? `${fx.click.sens}% · ${fx.click.size}` : 'Off', active: fx.click.on },
    { label: 'Hum / Room tone', value: `${fx.hum.on ? `${fx.hum.hz} Hz notch (×4)` : 'No hum'} · ${fx.room.on ? `${fx.room.amt}%` : 'Dry'}`, active: fx.hum.on || fx.room.on },
    { label: 'De-esser & Leveler', value: `${fx.deess.on ? 'De-ess ON' : 'De-ess off'} · ${fx.lev.on ? 'Lev ON' : 'Lev off'}`, active: fx.deess.on || fx.lev.on },
    { label: 'Voice EQ & Tone', value: fx.eq.on ? `${BUILTIN_EQ_PRESETS[fx.eq.preset]?.name ?? fx.eq.preset.replace(/^c:/, '★ ')}${fx.eq.lowcut ? ' · Low cut' : ''}` : 'Bypassed', active: fx.eq.on },
    { label: 'Saturation', value: fx.sat.on ? `${fx.sat.amt}% drive` : 'Off', active: fx.sat.on },
    { label: 'Reverb', value: efx.rev.on ? `${revLabel} stereo (${efx.rev.amt}%)` : 'Off', active: efx.rev.on },
    { label: 'Delay / Echo', value: efx.dly.on ? `${efx.dly.timeMs} ms · ${efx.dly.repeats} rep` : 'Off', active: efx.dly.on },
    { label: 'Character & Choir', value: `${efx.char.on ? charLabel : 'Clean'} · ${efx.choir.on ? `${efx.choir.voices} voices` : 'Solo'}`, active: efx.char.on || efx.choir.on },
    { label: 'Pitch & Auto-tune', value: `${efx.pitch.on ? `${efx.pitch.shift >= 0 ? '+' : ''}${efx.pitch.shift} st` : '0 st'} · ${efx.tune.on ? efx.tune.mode : 'Off'}`, active: efx.pitch.on || efx.tune.on },
    { label: 'Loudness & Ceiling', value: `${fx.loud.target} LUFS · ${exportOpts?.peakCeilingDb ?? -1} dB TP`, active: true },
    { label: 'Output meters', value: `${lufs != null ? `${lufs.toFixed(1)} LUFS` : '--'} · ${peakDb != null ? `${peakDb.toFixed(1)} dB peak` : '--'}`, active: true },
    { label: 'Format', value: fmtValue, active: true },
  ];
}

// =========================================================================
// Real-Time Frequency Spectrum Analyzer Math (Pure, unit-tested)
// =========================================================================

export const SPECTRUM_MIN_HZ = 50;
export const SPECTRUM_MAX_HZ = 12000;

export function formatFrequencyLabel(hz: number): string {
  if (!Number.isFinite(hz) || hz <= 0) return '—';
  if (hz >= 1000) {
    const khz = hz / 1000;
    return khz >= 10 ? `${Math.round(khz)} kHz` : `${khz.toFixed(1).replace(/\.0$/, '')} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}

export function mapFftToLogBands(
  fftBytes: Uint8Array,
  sampleRate: number,
  bandCount: number,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ
): Float32Array {
  const out = new Float32Array(Math.max(1, bandCount));
  if (fftBytes.length === 0 || sampleRate <= 0 || bandCount <= 0) return out;

  const nyquist = sampleRate / 2;
  const clampedMax = Math.min(maxHz, nyquist);
  const clampedMin = Math.min(minHz, clampedMax * 0.5);
  const logRatio = Math.log(clampedMax / clampedMin);
  const binHz = nyquist / fftBytes.length;

  for (let b = 0; b < bandCount; b++) {
    const f0 = clampedMin * Math.exp((b / bandCount) * logRatio);
    const f1 = clampedMin * Math.exp(((b + 1) / bandCount) * logRatio);
    const i0 = Math.max(0, Math.min(fftBytes.length - 1, Math.floor(f0 / binHz)));
    const i1 = Math.max(i0, Math.min(fftBytes.length - 1, Math.ceil(f1 / binHz)));

    let sum = 0;
    let peak = 0;
    let count = 0;
    for (let i = i0; i <= i1; i++) {
      const v = fftBytes[i] / 255;
      sum += v;
      if (v > peak) peak = v;
      count++;
    }
    const avg = count > 0 ? sum / count : 0;
    // Blend peak + average so crisp vocal harmonics stay responsive without jitter
    out[b] = Math.max(0, Math.min(1, peak * 0.65 + avg * 0.35));
  }

  return out;
}

export function findPeakFrequency(
  fftBytes: Uint8Array,
  sampleRate: number,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
  minLevel = 0.08
): { hz: number; level: number } | null {
  if (fftBytes.length === 0 || sampleRate <= 0) return null;
  const nyquist = sampleRate / 2;
  const binHz = nyquist / fftBytes.length;
  const iStart = Math.max(1, Math.floor(minHz / binHz));
  const iEnd = Math.min(fftBytes.length - 1, Math.ceil(Math.min(maxHz, nyquist) / binHz));

  let bestIdx = -1;
  let bestVal = 0;
  for (let i = iStart; i <= iEnd; i++) {
    if (fftBytes[i] > bestVal) {
      bestVal = fftBytes[i];
      bestIdx = i;
    }
  }
  const level = bestVal / 255;
  if (bestIdx < 0 || level < minLevel) return null;
  return { hz: Math.round(bestIdx * binHz), level };
}

export function stepPeakHold(
  current: Float32Array,
  peaks: Float32Array,
  holdTimers: Float32Array,
  dtSec: number,
  holdSec = 0.14,
  fallRatePerSec = 0.55
): boolean {
  const dt = Math.max(0, Math.min(0.1, dtSec));
  let stillMoving = false;

  for (let i = 0; i < current.length; i++) {
    const val = current[i];
    if (val >= peaks[i]) {
      peaks[i] = val;
      holdTimers[i] = holdSec;
      if (val > 0.005) stillMoving = true;
    } else if (holdTimers[i] > 0) {
      holdTimers[i] = Math.max(0, holdTimers[i] - dt);
      if (peaks[i] > 0.005) stillMoving = true;
    } else if (peaks[i] > val) {
      peaks[i] = Math.max(val, peaks[i] - fallRatePerSec * dt);
      if (peaks[i] > 0.005) stillMoving = true;
    }
  }

  return stillMoving;
}

export function computeStaticBandLevels(
  samples: Float32Array,
  sampleRate: number,
  timeSec: number,
  bandCount: number,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ
): { bands: Float32Array; peakHz: number | null } {
  const bands = new Float32Array(Math.max(1, bandCount));
  if (samples.length === 0 || sampleRate <= 0 || bandCount <= 0) {
    return { bands, peakHz: null };
  }

  const winSize = Math.min(512, samples.length);
  const centerIdx = Math.max(0, Math.min(samples.length - 1, Math.floor(timeSec * sampleRate)));
  const startIdx = Math.max(0, Math.min(samples.length - winSize, centerIdx - Math.floor(winSize / 2)));

  // Precompute Hann-windowed frame
  const frame = new Float32Array(winSize);
  let energy = 0;
  for (let n = 0; n < winSize; n++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * n) / Math.max(1, winSize - 1)));
    const s = samples[startIdx + n] * w;
    frame[n] = s;
    energy += s * s;
  }
  if (Math.sqrt(energy / Math.max(1, winSize)) < 0.002) {
    return { bands, peakHz: null };
  }

  const nyquist = sampleRate / 2;
  const clampedMax = Math.min(maxHz, nyquist * 0.96);
  const clampedMin = Math.min(minHz, clampedMax * 0.5);
  const logRatio = Math.log(clampedMax / clampedMin);

  let bestBandHz: number | null = null;
  let bestLevel = 0;

  for (let b = 0; b < bandCount; b++) {
    const centerHz = clampedMin * Math.exp(((b + 0.5) / bandCount) * logRatio);
    // Goertzel magnitude at centerHz
    const omega = (2 * Math.PI * centerHz) / sampleRate;
    const coeff = 2 * Math.cos(omega);
    let q0 = 0;
    let q1 = 0;
    let q2 = 0;
    for (let n = 0; n < winSize; n++) {
      q0 = coeff * q1 - q2 + frame[n];
      q2 = q1;
      q1 = q0;
    }
    const mag = Math.sqrt(Math.max(0, q1 * q1 + q2 * q2 - q1 * q2 * coeff)) / (winSize * 0.25);
    const db = 20 * Math.log10(Math.max(1e-6, mag));
    // Map -60 dB .. 0 dB into 0 .. 1 with slight vocal presence tilt
    const normalized = Math.max(0, Math.min(1, (db + 58) / 58));
    bands[b] = normalized;
    if (normalized > bestLevel) {
      bestLevel = normalized;
      bestBandHz = Math.round(centerHz);
    }
  }

  return { bands, peakHz: bestLevel >= 0.14 ? bestBandHz : null };
}

export function eqFreqToNormX(hz: number, minHz = 20, maxHz = 20000): number {
  const clamped = Math.max(minHz, Math.min(maxHz, hz));
  return Math.log(clamped / minHz) / Math.log(maxHz / minHz);
}

export function findNearestEqBand(
  normX: number,
  bands: readonly number[] = EQ_BANDS_HZ
): number {
  const clamped = Math.max(0, Math.min(1, normX));
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < bands.length; i++) {
    const dist = Math.abs(eqFreqToNormX(bands[i]) - clamped);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function eqCanvasYToDb(
  y: number,
  height: number,
  padY = 14,
  minDb = -12,
  maxDb = 12,
  step = 0.5
): number {
  const span = Math.max(1, height - padY * 2);
  const norm = Math.max(0, Math.min(1, (y - padY) / span));
  const raw = maxDb - norm * (maxDb - minDb);
  const snapped = Math.round(raw / step) * step;
  return Math.max(minDb, Math.min(maxDb, snapped));
}


