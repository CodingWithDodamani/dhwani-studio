import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyHarmonicNotchHum,
  applyPeakCeiling,
  applyStereoReverbFreeverb,
  computeNoiseProfile,
  detectAndCutSilences,
  encodeMp3192,
  encodeWav16Bit,
  fftInPlace,
  prepareExportChannels,
  resampleChannel,
  sliceChannelsForTrim,
  spectralDenoiseStft,
} from './dspPro';

function rms(arr: Float32Array, start = 0, end = arr.length): number {
  let sum = 0;
  const n = Math.max(1, end - start);
  for (let i = start; i < end; i++) sum += arr[i] * arr[i];
  return Math.sqrt(sum / n);
}

test('fftInPlace round-trips cleanly with inverse FFT', () => {
  const n = 256;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  const orig = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = Math.sin((2 * Math.PI * 7 * i) / n) + 0.4 * Math.cos((2 * Math.PI * 19 * i) / n);
    re[i] = v;
    orig[i] = v;
  }
  fftInPlace(re, im, false);
  fftInPlace(re, im, true);
  for (let i = 0; i < n; i++) {
    assert.ok(Math.abs(re[i] - orig[i]) < 1e-4, `Mismatch at ${i}: ${re[i]} vs ${orig[i]}`);
  }
});

test('applyHarmonicNotchHum surgically suppresses 60 Hz hum and harmonics while keeping speech tone', () => {
  const sr = 24000;
  const len = sr * 1; // 1 second
  const hum = new Float32Array(len);
  const voice = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    hum[i] = 0.5 * Math.sin(2 * Math.PI * 60 * t) + 0.3 * Math.sin(2 * Math.PI * 120 * t);
    voice[i] = 0.5 * Math.sin(2 * Math.PI * 440 * t);
  }

  const notchedHum = applyHarmonicNotchHum(hum, sr, 60, 22, 4);
  const notchedVoice = applyHarmonicNotchHum(voice, sr, 60, 22, 4);

  // Measure steady-state second half after filter settle
  assert.ok(
    rms(notchedHum, sr / 2) < rms(hum, sr / 2) * 0.15,
    '60/120 Hz hum should be heavily attenuated'
  );
  assert.ok(
    rms(notchedVoice, sr / 2) > rms(voice, sr / 2) * 0.9,
    '440 Hz vocal tone should remain largely untouched'
  );
});

test('spectralDenoiseStft attenuates stationary noise floor while preserving voiced burst', () => {
  const sr = 16000;
  const len = sr * 2;
  const sig = new Float32Array(len);
  // Deterministic white-ish noise floor
  let seed = 42;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n = ((seed / 0xffffffff) * 2 - 1) * 0.05;
    // Voiced tone in middle second
    const tone = i >= sr * 0.6 && i <= sr * 1.4 ? 0.5 * Math.sin((2 * Math.PI * 300 * i) / sr) : 0;
    sig[i] = n + tone;
  }

  const denoised = spectralDenoiseStft(sig, sr, 85);
  const noiseBefore = rms(sig, 1000, 6000);
  const noiseAfter = rms(denoised, 1000, 6000);
  const voiceBefore = rms(sig, sr * 0.8, sr * 1.2);
  const voiceAfter = rms(denoised, sr * 0.8, sr * 1.2);

  assert.ok(noiseAfter < noiseBefore * 0.55, `Expected noise reduction, got ${noiseAfter} vs ${noiseBefore}`);
  assert.ok(voiceAfter > voiceBefore * 0.72, `Expected voice preserved, got ${voiceAfter} vs ${voiceBefore}`);
});

test('applyStereoReverbFreeverb creates decorrelated left/right stereo reverb tails', () => {
  const sr = 24000;
  const len = Math.floor(sr * 0.8);
  const dry = new Float32Array(len);
  // Short impulse burst at start
  for (let i = 0; i < 400; i++) {
    dry[i] = 0.8 * Math.sin((2 * Math.PI * 440 * i) / sr);
  }

  const rev = applyStereoReverbFreeverb(dry, dry, sr, {
    size: 110,
    decay: 0.78,
    delayMs: 110,
    tone: 0,
    mix: 0.65,
  });

  // Verify lush tail exists well after the dry impulse ended
  const tailEnergy = rms(rev.left, 4000, 14000);
  assert.ok(tailEnergy > 0.01, `Expected reverb tail energy, got ${tailEnergy}`);

  // Verify genuine L/R stereo decorrelation
  let diffSum = 0;
  for (let i = 2000; i < 14000; i++) {
    diffSum += Math.abs(rev.left[i] - rev.right[i]);
  }
  assert.ok(diffSum / 12000 > 0.005, 'Expected L/R reverb channels to differ for true stereo width');
});

test('detectAndCutSilences tightens long quiet gaps and preserves speech', () => {
  const sr = 8000;
  const total = sr * 4;
  const clip = new Float32Array(total);
  // Word 1: 0.2s..1.0s, long silence: 1.0s..2.8s (1.8s), Word 2: 2.8s..3.6s
  for (let i = Math.floor(0.2 * sr); i < Math.floor(1.0 * sr); i++) {
    clip[i] = 0.5 * Math.sin((2 * Math.PI * 220 * i) / sr);
  }
  for (let i = Math.floor(2.8 * sr); i < Math.floor(3.6 * sr); i++) {
    clip[i] = 0.5 * Math.sin((2 * Math.PI * 260 * i) / sr);
  }

  const res = detectAndCutSilences(clip, sr, { minPauseSec: 0.45, padSec: 0.1, fadeSec: 0.01 });
  assert.ok(res.removedCount >= 1);
  assert.ok(res.savedSec > 1.0, `Expected >1s saved, got ${res.savedSec}`);
  assert.ok(res.audio.length < clip.length);

  // Trim helper slices mono & stereo cleanly
  const trimmed = sliceChannelsForTrim(clip, clip, sr, [0.5, 1.5]);
  assert.equal(trimmed.length, 2);
  assert.equal(trimmed[0].length, sr);
});

test('encodeMp3192 produces valid MP3 frame data in mono and stereo', () => {
  const sr = 24000;
  const len = Math.floor(sr * 0.5);
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    left[i] = 0.4 * Math.sin((2 * Math.PI * 440 * i) / sr);
    right[i] = 0.4 * Math.sin((2 * Math.PI * 660 * i) / sr);
  }

  const monoMp3 = encodeMp3192([left], sr, 192);
  assert.ok(monoMp3.length > 1000, `Expected non-trivial mono MP3 bytes, got ${monoMp3.length}`);
  // Valid MPEG frame sync word starts with 0xFF 0xE0..0xFF
  assert.equal(monoMp3[0], 0xff);
  assert.ok((monoMp3[1] & 0xe0) === 0xe0);

  const stereoMp3 = encodeMp3192([left, right], sr, 192);
  assert.ok(stereoMp3.length > 1000, `Expected non-trivial stereo MP3 bytes, got ${stereoMp3.length}`);
  assert.equal(stereoMp3[0], 0xff);
  assert.ok((stereoMp3[1] & 0xe0) === 0xe0);
});

test('computeNoiseProfile extracts spectral fingerprint and guides custom subtraction', () => {
  const sr = 16000;
  const len = sr * 1.5;
  const sig = new Float32Array(len);
  let seed = 1337;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n = ((seed / 0xffffffff) * 2 - 1) * 0.08;
    const tone = i >= sr * 0.7 ? 0.45 * Math.sin((2 * Math.PI * 350 * i) / sr) : 0;
    sig[i] = n + tone;
  }
  const profile = computeNoiseProfile(sig, 0.0, 0.5, sr);
  assert.ok(profile && profile.length === 257, 'Expected 257-bin STFT noise profile');
  const denoised = spectralDenoiseStft(sig, sr, 90, profile);
  assert.ok(rms(denoised, 1000, 6000) < rms(sig, 1000, 6000) * 0.55);
  assert.ok(rms(denoised, sr * 0.85, sr * 1.35) > rms(sig, sr * 0.85, sr * 1.35) * 0.7);
});

test('resampleChannel converts sample count accurately for 44.1 kHz and 48 kHz export', () => {
  const srcRate = 24000;
  const input = new Float32Array(srcRate); // 1 second
  for (let i = 0; i < input.length; i++) {
    input[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / srcRate);
  }
  const out48 = resampleChannel(input, srcRate, 48000);
  const out44 = resampleChannel(input, srcRate, 44100);
  assert.equal(out48.length, 48000);
  assert.equal(out44.length, 44100);
});

test('applyPeakCeiling enforces -1 dB and -2 dB true-peak limits and prepareExportChannels routes mono/stereo', () => {
  const left = new Float32Array([0.99, -0.5, 0.25]);
  const right = new Float32Array([0.1, 0.5, 0.25]);
  const mono = prepareExportChannels(left, right, 'mono');
  assert.equal(mono.length, 1);
  assert.ok(Math.abs(mono[0][0] - 0.545) < 1e-4);

  const stereo = prepareExportChannels(left, null, 'stereo');
  assert.equal(stereo.length, 2);

  const lim1 = applyPeakCeiling([left, right], -1);
  const lim2 = applyPeakCeiling([left, right], -2);
  assert.ok(Math.max(...lim1[0].map(Math.abs)) <= Math.pow(10, -1 / 20) + 1e-5);
  assert.ok(Math.max(...lim2[0].map(Math.abs)) <= Math.pow(10, -2 / 20) + 1e-5);
});

test('encodeWav16Bit writes valid RIFF 16-bit PCM header and exact byte size', () => {
  const sr = 44100;
  const n = 1000;
  const ch = new Float32Array(n).fill(0.25);
  const wav = encodeWav16Bit([ch, ch], sr);
  assert.equal(wav.length, 44 + n * 2 * 2);
  const view = new DataView(wav.buffer);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(view.getUint16(22, true), 2);
  assert.equal(view.getUint32(24, true), sr);
  assert.equal(view.getUint16(34, true), 16);
});

