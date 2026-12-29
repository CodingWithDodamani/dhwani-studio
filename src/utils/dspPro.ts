/**
 * Pure client-side Pro DSP engine for ಧ್ವನಿ (Dhvani) Studio.
 * 100% local & offline in the browser — zero uploads, zero WASM dependencies.
 *
 * Includes:
 * - Cascaded biquad harmonic notch hum removal (50/60 Hz + 2f, 3f, 4f)
 * - Overlap-add STFT spectral noise reduction with automatic noise-floor estimation
 * - Algorithmic Schroeder/Freeverb stereo reverb (parallel damped combs + series all-pass)
 * - Automatic silence detection & raised-cosine splice cutting
 * - Pure JS MP3 encoding (192 kbps mono/stereo) via @breezystack/lamejs
 */

import { Mp3Encoder } from '@breezystack/lamejs';

// =========================================================================
// 1. Harmonic Biquad Notch Hum Removal (50/60 Hz + harmonics 2x, 3x, 4x)
// =========================================================================

export function applyHarmonicNotchHum(
  input: Float32Array,
  sampleRate: number,
  mainsHz: 50 | 60,
  q = 22,
  harmonics = 4
): Float32Array {
  const len = input.length;
  const out = new Float32Array(input);
  if (len === 0 || sampleRate <= 0) return out;

  const nyquistLimit = sampleRate * 0.45;
  for (let h = 1; h <= harmonics; h++) {
    const f0 = mainsHz * h;
    if (f0 >= nyquistLimit) break;

    const w0 = (2 * Math.PI * f0) / sampleRate;
    const cosW0 = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * q);
    const norm = 1 / (1 + alpha);

    // Standard RBJ Audio EQ Cookbook Notch Biquad coefficients
    const b0 = 1 * norm;
    const b1 = -2 * cosW0 * norm;
    const b2 = 1 * norm;
    const a1 = -2 * cosW0 * norm;
    const a2 = (1 - alpha) * norm;

    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;

    for (let i = 0; i < len; i++) {
      const x0 = out[i];
      const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x0;
      y2 = y1;
      y1 = y0;
      out[i] = y0;
    }
  }

  return out;
}

// =========================================================================
// 2. Radix-2 Cooley-Tukey In-Place FFT / IFFT (power-of-two lengths)
// =========================================================================

export function fftInPlace(re: Float32Array, im: Float32Array, inverse = false): void {
  const n = re.length;
  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (sign * 2 * Math.PI) / len;
    const wLenR = Math.cos(ang);
    const wLenI = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      for (let j = 0; j < half; j++) {
        const uR = re[i + j];
        const uI = im[i + j];
        const k = i + j + half;
        const vR = re[k] * wr - im[k] * wi;
        const vI = re[k] * wi + im[k] * wr;
        re[i + j] = uR + vR;
        im[i + j] = uI + vI;
        re[k] = uR - vR;
        im[k] = uI - vI;
        const nwr = wr * wLenR - wi * wLenI;
        wi = wr * wLenI + wi * wLenR;
        wr = nwr;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

// =========================================================================
// 3. STFT Spectral Noise Reduction (Auto Noise-Floor Estimation)
// =========================================================================

export function computeNoiseProfile(
  input: Float32Array,
  startSec: number,
  endSec: number,
  sampleRate: number
): Float32Array | null {
  if (input.length < 512 || sampleRate <= 0) return null;
  const frameSize = 512;
  const hop = 128;
  const halfBins = frameSize / 2 + 1;

  const sIdx = Math.max(0, Math.min(input.length - frameSize, Math.floor(Math.min(startSec, endSec) * sampleRate)));
  const eIdx = Math.max(sIdx + frameSize, Math.min(input.length, Math.ceil(Math.max(startSec, endSec) * sampleRate)));
  const win = new Float32Array(frameSize);
  for (let i = 0; i < frameSize; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / frameSize));
  }

  const profile = new Float32Array(halfBins);
  const re = new Float32Array(frameSize);
  const im = new Float32Array(frameSize);
  let count = 0;
  for (let s = sIdx; s + frameSize <= eIdx; s += hop) {
    for (let i = 0; i < frameSize; i++) {
      re[i] = input[s + i] * win[i];
      im[i] = 0;
    }
    fftInPlace(re, im, false);
    for (let k = 0; k < halfBins; k++) {
      profile[k] += Math.hypot(re[k], im[k]);
    }
    count++;
  }
  if (count === 0) return null;
  for (let k = 0; k < halfBins; k++) {
    profile[k] /= count;
  }
  return profile;
}

export function spectralDenoiseStft(
  input: Float32Array,
  _sampleRate: number,
  strengthPct: number,
  customNoiseProfile?: Float32Array | null
): Float32Array {
  const strength = Math.max(0, Math.min(1, strengthPct / 100));
  const len = input.length;
  if (strength <= 0.001 || len < 512) return new Float32Array(input);

  const frameSize = 512;
  const hop = 128; // 75% overlap
  const halfBins = frameSize / 2 + 1;

  // Periodic Hann analysis/synthesis window
  const win = new Float32Array(frameSize);
  for (let i = 0; i < frameSize; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / frameSize));
  }

  const frameStarts: number[] = [];
  for (let s = 0; s + frameSize <= len; s += hop) {
    frameStarts.push(s);
  }
  const numFrames = frameStarts.length;
  if (numFrames < 4) return new Float32Array(input);

  const re = new Float32Array(frameSize);
  const im = new Float32Array(frameSize);
  let noiseMag: Float32Array;

  if (customNoiseProfile && customNoiseProfile.length === halfBins) {
    noiseMag = customNoiseProfile;
  } else {
    // Estimate per-bin noise magnitude from quietest 15% of frames (at least 2, at most 28)
    const energies: Array<{ idx: number; rms: number }> = new Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      const s = frameStarts[f];
      let sumSq = 0;
      for (let i = 0; i < frameSize; i += 2) {
        const v = input[s + i];
        sumSq += v * v;
      }
      energies[f] = { idx: f, rms: Math.sqrt(sumSq / (frameSize / 2)) };
    }
    energies.sort((a, b) => a.rms - b.rms);

    const noiseCount = Math.min(28, Math.max(2, Math.floor(numFrames * 0.15)));
    noiseMag = new Float32Array(halfBins);
    for (let n = 0; n < noiseCount; n++) {
      const s = frameStarts[energies[n].idx];
      for (let i = 0; i < frameSize; i++) {
        re[i] = input[s + i] * win[i];
        im[i] = 0;
      }
      fftInPlace(re, im, false);
      for (let k = 0; k < halfBins; k++) {
        noiseMag[k] += Math.hypot(re[k], im[k]);
      }
    }
    for (let k = 0; k < halfBins; k++) {
      noiseMag[k] /= noiseCount;
    }
  }

  // Soft-knee oversubtraction + temporal gain smoothing to avoid musical noise
  const out = new Float32Array(len);
  const normW = new Float32Array(len);
  const prevGain = new Float32Array(halfBins);
  prevGain.fill(1);
  const oversub = 1.0 + strength * 2.2;
  const floorGain = 1.0 - strength * 0.86;

  for (let f = 0; f < numFrames; f++) {
    const s = frameStarts[f];
    for (let i = 0; i < frameSize; i++) {
      re[i] = input[s + i] * win[i];
      im[i] = 0;
    }
    fftInPlace(re, im, false);

    for (let k = 0; k < halfBins; k++) {
      const mag = Math.hypot(re[k], im[k]);
      let gain = 1;
      const nMag = noiseMag[k];
      if (mag > 1e-8 && nMag > 1e-8) {
        const sub = mag - oversub * nMag;
        gain = Math.max(floorGain, Math.min(1, sub / mag));
      } else if (mag <= nMag) {
        gain = floorGain;
      }
      // Smooth gain across consecutive frames
      const smoothed = prevGain[k] * 0.58 + gain * 0.42;
      prevGain[k] = smoothed;

      re[k] *= smoothed;
      im[k] *= smoothed;
      if (k > 0 && k < frameSize / 2) {
        const mirror = frameSize - k;
        re[mirror] *= smoothed;
        im[mirror] *= smoothed;
      }
    }

    fftInPlace(re, im, true);
    for (let i = 0; i < frameSize; i++) {
      const w = win[i];
      out[s + i] += re[i] * w;
      normW[s + i] += w * w;
    }
  }

  for (let i = 0; i < len; i++) {
    if (normW[i] > 1e-5) {
      out[i] /= normW[i];
    } else {
      out[i] = input[i];
    }
  }

  return out;
}

// =========================================================================
// 4. Algorithmic Stereo Reverb (Freeverb-style parallel combs + all-pass)
// =========================================================================

class DampedComb {
  private buf: Float32Array;
  private idx = 0;
  private filterStore = 0;

  constructor(size: number) {
    this.buf = new Float32Array(Math.max(4, size));
  }

  process(input: number, feedback: number, damp1: number, damp2: number): number {
    const out = this.buf[this.idx];
    this.filterStore = out * damp2 + this.filterStore * damp1;
    this.buf[this.idx] = input + this.filterStore * feedback;
    this.idx = (this.idx + 1) % this.buf.length;
    return out;
  }
}

class AllPass {
  private buf: Float32Array;
  private idx = 0;

  constructor(size: number) {
    this.buf = new Float32Array(Math.max(4, size));
  }

  process(input: number): number {
    const bufOut = this.buf[this.idx];
    const out = -input + bufOut;
    this.buf[this.idx] = input + bufOut * 0.5;
    this.idx = (this.idx + 1) % this.buf.length;
    return out;
  }
}

export interface StereoReverbOptions {
  /** Room size 20..200 (%) */
  size: number;
  /** Preset decay multiplier 0.3..0.9 */
  decay: number;
  /** Preset base delay scale in ms */
  delayMs: number;
  /** Tone -10..10 (negative = darker/warmer, positive = brighter) */
  tone: number;
  /** Wet mix 0..1 */
  mix: number;
}

export function applyStereoReverbFreeverb(
  leftIn: Float32Array,
  rightIn: Float32Array,
  sampleRate: number,
  opts: StereoReverbOptions
): { left: Float32Array; right: Float32Array } {
  const len = leftIn.length;
  const outL = new Float32Array(len);
  const outR = new Float32Array(len);
  if (len === 0 || opts.mix <= 0.001) {
    outL.set(leftIn);
    outR.set(rightIn);
    return { left: outL, right: outR };
  }

  const sizeScale = Math.max(0.4, Math.min(2.2, opts.size / 100)) * Math.max(0.65, Math.min(1.6, opts.delayMs / 95));
  const srScale = (sampleRate / 44100) * sizeScale;
  const spread = Math.round(23 * (sampleRate / 44100));

  const combTuning = [1116, 1188, 1277, 1356, 1422, 1617];
  const allPassTuning = [556, 441];

  const combsL = combTuning.map((t) => new DampedComb(Math.round(t * srScale)));
  const combsR = combTuning.map((t) => new DampedComb(Math.round(t * srScale) + spread));
  const apsL = allPassTuning.map((t) => new AllPass(Math.round(t * srScale)));
  const apsR = allPassTuning.map((t) => new AllPass(Math.round(t * srScale) + spread));

  const feedback = Math.max(0.45, Math.min(0.92, opts.decay * 0.88 + 0.06));
  // Higher tone => less damping (brighter tail)
  const damp1 = Math.max(0.08, Math.min(0.72, 0.36 - (opts.tone / 10) * 0.24));
  const damp2 = 1 - damp1;
  const wet = Math.max(0, Math.min(1, opts.mix));
  const dry = 1 - wet * 0.28;
  const wetScale = wet * 0.24;

  for (let i = 0; i < len; i++) {
    const inL = leftIn[i];
    const inR = rightIn[i];
    const monoIn = (inL + inR) * 0.5;

    let accL = 0;
    let accR = 0;
    for (let c = 0; c < combsL.length; c++) {
      accL += combsL[c].process(monoIn, feedback, damp1, damp2);
      accR += combsR[c].process(monoIn, feedback, damp1, damp2);
    }
    for (let a = 0; a < apsL.length; a++) {
      accL = apsL[a].process(accL);
      accR = apsR[a].process(accR);
    }

    outL[i] = Math.max(-0.96, Math.min(0.96, inL * dry + accL * wetScale));
    outR[i] = Math.max(-0.96, Math.min(0.96, inR * dry + accR * wetScale));
  }

  return { left: outL, right: outR };
}

// =========================================================================
// 5. Automatic Silence Detection & Smooth Splice Cutting
// =========================================================================

export interface CutSilencesOptions {
  /** Minimum pause length to cut (seconds) */
  minPauseSec?: number;
  /** Natural breath padding preserved around speech (seconds) */
  padSec?: number;
  /** Raised-cosine crossfade duration at splice points (seconds) */
  fadeSec?: number;
  /** Override silence RMS threshold (linear 0..1) */
  thresholdLinear?: number;
}

export interface CutSilencesResult {
  audio: Float32Array;
  removedCount: number;
  savedSec: number;
}

export function detectAndCutSilences(
  raw: Float32Array,
  sampleRate: number,
  opts: CutSilencesOptions = {}
): CutSilencesResult {
  const len = raw.length;
  if (len === 0 || sampleRate <= 0) {
    return { audio: new Float32Array(raw), removedCount: 0, savedSec: 0 };
  }

  const minPauseSec = opts.minPauseSec ?? 0.45;
  const padSec = opts.padSec ?? 0.1;
  const fadeSec = opts.fadeSec ?? 0.012;

  const block = Math.max(64, Math.floor(0.02 * sampleRate)); // 20 ms analysis windows
  const numBlocks = Math.ceil(len / block);
  const rmsArr = new Float32Array(numBlocks);

  let maxRms = 0;
  for (let b = 0; b < numBlocks; b++) {
    const s = b * block;
    const e = Math.min(len, s + block);
    let sumSq = 0;
    for (let i = s; i < e; i++) {
      sumSq += raw[i] * raw[i];
    }
    const r = Math.sqrt(sumSq / Math.max(1, e - s));
    rmsArr[b] = r;
    if (r > maxRms) maxRms = r;
  }

  // Adaptive threshold ~ -34 dB below peak speech (clamped to sensible range)
  const threshold =
    opts.thresholdLinear ?? Math.max(0.008, Math.min(0.032, maxRms * 0.055));

  const minPauseBlocks = Math.max(2, Math.ceil(minPauseSec / (block / sampleRate)));
  const padBlocks = Math.max(1, Math.floor(padSec / (block / sampleRate)));

  // Find quiet runs long enough to cut
  const removeRanges: Array<[number, number]> = [];
  let runStart = -1;
  for (let b = 0; b <= numBlocks; b++) {
    const quiet = b < numBlocks && rmsArr[b] < threshold;
    if (quiet && runStart < 0) {
      runStart = b;
    } else if (!quiet && runStart >= 0) {
      const runLen = b - runStart;
      if (runLen >= minPauseBlocks) {
        const keepStart = runStart === 0 ? 0 : runStart + padBlocks;
        const keepEnd = b === numBlocks ? numBlocks : b - padBlocks;
        if (keepEnd - keepStart >= 2) {
          removeRanges.push([keepStart * block, Math.min(len, keepEnd * block)]);
        }
      }
      runStart = -1;
    }
  }

  if (removeRanges.length === 0) {
    return { audio: new Float32Array(raw), removedCount: 0, savedSec: 0 };
  }

  // Invert removed ranges into kept segments
  const keepSegments: Array<[number, number]> = [];
  let cursor = 0;
  for (const [rs, re] of removeRanges) {
    if (rs > cursor) keepSegments.push([cursor, rs]);
    cursor = re;
  }
  if (cursor < len) keepSegments.push([cursor, len]);

  if (keepSegments.length === 0) {
    return { audio: new Float32Array(raw), removedCount: 0, savedSec: 0 };
  }

  const fadeSamples = Math.max(16, Math.floor(fadeSec * sampleRate));
  const totalOut = keepSegments.reduce((acc, [s, e]) => acc + (e - s), 0);
  const out = new Float32Array(totalOut);
  let writePos = 0;

  for (let segIdx = 0; segIdx < keepSegments.length; segIdx++) {
    const [s, e] = keepSegments[segIdx];
    const segLen = e - s;
    const fIn = segIdx === 0 ? 0 : Math.min(fadeSamples, Math.floor(segLen / 4));
    const fOut =
      segIdx === keepSegments.length - 1 ? 0 : Math.min(fadeSamples, Math.floor(segLen / 4));

    for (let i = 0; i < segLen; i++) {
      let gain = 1;
      if (fIn > 0 && i < fIn) {
        gain *= 0.5 * (1 - Math.cos((Math.PI * i) / fIn));
      }
      if (fOut > 0 && i >= segLen - fOut) {
        const rem = segLen - 1 - i;
        gain *= 0.5 * (1 - Math.cos((Math.PI * rem) / fOut));
      }
      out[writePos++] = raw[s + i] * gain;
    }
  }

  return {
    audio: out,
    removedCount: removeRanges.length,
    savedSec: Math.max(0, (len - out.length) / sampleRate),
  };
}

// =========================================================================
// 6. Non-Destructive Trim Slicing
// =========================================================================

export function sliceChannelsForTrim(
  left: Float32Array,
  right: Float32Array | null,
  sampleRate: number,
  trimRange: [number, number] | null
): Float32Array[] {
  const len = left.length;
  if (!trimRange || sampleRate <= 0 || len === 0) {
    return right ? [left, right] : [left];
  }
  const s = Math.max(0, Math.min(len - 1, Math.floor(trimRange[0] * sampleRate)));
  const e = Math.max(s + 1, Math.min(len, Math.ceil(trimRange[1] * sampleRate)));
  const lSlice = left.slice(s, e);
  if (right && right.length >= e) {
    return [lSlice, right.slice(s, e)];
  }
  return [lSlice];
}

// =========================================================================
// 7. True Offline MP3 Encoding (192 kbps mono/stereo via @breezystack/lamejs)
// =========================================================================

function floatToInt16(src: Float32Array): Int16Array {
  const out = new Int16Array(src.length);
  for (let i = 0; i < src.length; i++) {
    const v = Math.max(-1, Math.min(1, src[i]));
    out[i] = v < 0 ? Math.round(v * 32768) : Math.round(v * 32767);
  }
  return out;
}

export function encodeMp3192(
  channels: Float32Array[],
  sampleRate: number,
  kbps = 192
): Uint8Array {
  const numChannels = Math.min(2, Math.max(1, channels.length));
  const left = floatToInt16(channels[0]);
  const right = numChannels === 2 ? floatToInt16(channels[1]) : undefined;

  const encoder = new Mp3Encoder(numChannels, sampleRate, kbps);
  const blockSize = 1152;
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  for (let i = 0; i < left.length; i += blockSize) {
    const lChunk = left.subarray(i, Math.min(i + blockSize, left.length));
    const mp3buf = right
      ? encoder.encodeBuffer(lChunk, right.subarray(i, Math.min(i + blockSize, right.length)))
      : encoder.encodeBuffer(lChunk);
    if (mp3buf.length > 0) {
      const copy = new Uint8Array(mp3buf);
      chunks.push(copy);
      totalBytes += copy.length;
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    const copy = new Uint8Array(tail);
    chunks.push(copy);
    totalBytes += copy.length;
  }

  const result = new Uint8Array(totalBytes);
  let offset = 0;
  for (const c of chunks) {
    result.set(c, offset);
    offset += c.length;
  }
  return result;
}

// =========================================================================
// 8. Export Resampling, Peak Ceiling Limiter, Channel Routing & 16-bit WAV
// =========================================================================

export function resampleChannel(
  input: Float32Array,
  srcRate: number,
  dstRate: number
): Float32Array {
  if (input.length === 0 || srcRate <= 0 || dstRate <= 0 || srcRate === dstRate) {
    return new Float32Array(input);
  }
  const ratio = srcRate / dstRate;
  const outLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLen);
  const maxSrcIdx = input.length - 1;
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(maxSrcIdx, i0 + 1);
    const frac = pos - i0;
    out[i] = input[i0] * (1 - frac) + input[i1] * frac;
  }
  return out;
}

export function prepareExportChannels(
  left: Float32Array,
  right: Float32Array | null,
  mode: 'mono' | 'stereo'
): Float32Array[] {
  if (mode === 'mono') {
    if (!right || right.length !== left.length) return [new Float32Array(left)];
    const mono = new Float32Array(left.length);
    for (let i = 0; i < left.length; i++) {
      mono[i] = 0.5 * (left[i] + right[i]);
    }
    return [mono];
  }
  if (right && right.length === left.length) {
    return [new Float32Array(left), new Float32Array(right)];
  }
  return [new Float32Array(left), new Float32Array(left)];
}

export function applyPeakCeiling(channels: Float32Array[], ceilingDb: -1 | -2): Float32Array[] {
  const ceilingLin = Math.pow(10, ceilingDb / 20);
  let maxAbs = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const a = ch[i] < 0 ? -ch[i] : ch[i];
      if (a > maxAbs) maxAbs = a;
    }
  }
  if (maxAbs <= ceilingLin || maxAbs < 1e-8) {
    return channels;
  }
  const scale = ceilingLin / maxAbs;
  return channels.map((ch) => {
    const out = new Float32Array(ch.length);
    for (let i = 0; i < ch.length; i++) {
      out[i] = ch[i] * scale;
    }
    return out;
  });
}

export function encodeWav16Bit(channels: Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = Math.max(1, channels.length);
  const numSamples = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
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
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let pos = 44;
  for (let i = 0; i < numSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      const intVal = sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767);
      view.setInt16(pos, intVal, true);
      pos += 2;
    }
  }

  return new Uint8Array(buf);
}

