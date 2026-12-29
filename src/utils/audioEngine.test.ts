import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EQ_BANDS_HZ,
  buildCleanedAudioBuffer,
  buildExportSummary,
  buildStudioAudioBuffer,
  clampAndSnapKnobValue,
  computeEffectiveEqGains,
  computeStaticBandLevels,
  computeZoomWindow,
  createDefaultEffectsState,
  createDefaultFxState,
  detectRevealWord,
  encodeWav24Bit,
  eqCanvasYToDb,
  eqFreqToNormX,
  estimateExportBytes,
  evaluateEqCurveDb,
  findNearestEqBand,
  findPeakFrequency,
  formatBytes,
  formatFrequencyLabel,
  formatTime,
  formatZoomLevel,
  generateSampleVoiceData,
  hasAnyCreativeEffectOn,
  mapFftToLogBands,
  stepPeakHold,
  valueToKnobDeg,
  vuDbToAngle,
  vuPolarToCartesian,
} from './audioEngine';

test('formatTime formats seconds to m:ss.t', () => {
  assert.equal(formatTime(0), '0:00.0');
  assert.equal(formatTime(27.6), '0:27.6');
  assert.equal(formatTime(75.39), '1:15.3');
  assert.equal(formatTime(-5), '0:00.0');
});

test('knob rotation and clamping snap accurately', () => {
  assert.equal(valueToKnobDeg(0, 0, 100), -135);
  assert.equal(valueToKnobDeg(50, 0, 100), 0);
  assert.equal(valueToKnobDeg(100, 0, 100), 135);
  assert.equal(clampAndSnapKnobValue(12.3, 0, 100, 5), 10);
  assert.equal(clampAndSnapKnobValue(-20, 0, 100, 1), 0);
  assert.equal(clampAndSnapKnobValue(3.26, -6, 6, 0.5), 3.5);
});

test('VU calibration interpolates angles and polar points', () => {
  assert.equal(vuDbToAngle(-20), -50);
  assert.equal(vuDbToAngle(0), 23);
  assert.equal(vuDbToAngle(3), 48);
  assert.ok(vuDbToAngle(-5) > vuDbToAngle(-10));
  const [x, y] = vuPolarToCartesian(0, 100);
  assert.equal(Math.round(x), 125);
  assert.equal(Math.round(y), 52);
});

test('EQ gains combine macro knobs, proTone, parametric band, and low cut', () => {
  const fx = createDefaultFxState();
  fx.eq.gains = EQ_BANDS_HZ.map(() => 0);
  fx.eq.warmth = 4;
  fx.eq.pb = { on: true, freq: 500, gain: 6, q: 1.5 };
  const eff = computeEffectiveEqGains(fx.eq);
  assert.ok(eff[3] > 3.5);
  assert.ok(eff[5] > 2);
  assert.ok(evaluateEqCurveDb(eff, true, 40) < -5);
  assert.ok(evaluateEqCurveDb(eff, false, 40) > evaluateEqCurveDb(eff, true, 40));
});

test('zoom window computes bounded intervals and labels', () => {
  assert.equal(formatZoomLevel(null, 27.6), '1×');
  const z1 = computeZoomWindow(null, 27.6, 2, 13.8);
  assert.ok(z1 !== null);
  assert.equal(formatZoomLevel(z1, 27.6), '2×');
  const zOut = computeZoomWindow(z1, 27.6, 0.5, 13.8);
  assert.equal(zOut, null);
});

test('generateSampleVoiceData and detectRevealWord locate final speech phrase', () => {
  const s1 = generateSampleVoiceData(8000, 27.6);
  const s2 = generateSampleVoiceData(8000, 27.6);
  assert.equal(s1.raw.length, Math.floor(8000 * 27.6));
  assert.equal(s1.clicks.length, 2);
  assert.equal(s1.raw[1000], s2.raw[1000]);

  const word = detectRevealWord(s1.raw, 8000);
  assert.ok(word.end > 25 && word.end <= 27.6);
  assert.ok(word.start < word.end && word.start >= 24);
});

test('DSP cleans clicks, applies creative effects, and encodes 24-bit WAV', () => {
  const { raw, clicks } = generateSampleVoiceData(8000, 27.6);
  const fx = createDefaultFxState();
  const clean = buildCleanedAudioBuffer(raw, 8000, fx, clicks);
  const clickIdx = Math.floor(10.456 * 8000);
  assert.ok(Math.abs(clean[clickIdx]) < Math.abs(raw[clickIdx]));

  const efx = createDefaultEffectsState();
  assert.equal(hasAnyCreativeEffectOn(efx), false);
  efx.rev.on = true;
  efx.char.on = true;
  efx.char.type = 'radio';
  efx.throwFx.word = detectRevealWord(raw, 8000);
  assert.equal(hasAnyCreativeEffectOn(efx), true);

  const styled = buildStudioAudioBuffer(raw, clean, 8000, efx, true);
  assert.equal(styled.length, raw.length);
  assert.ok(styled.some((v, i) => Math.abs(v - clean[i]) > 0.01));

  const wav = encodeWav24Bit([styled.slice(0, 100)], 8000);
  assert.equal(wav.length, 44 + 100 * 3);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wav.slice(8, 12)), 'WAVE');
});

test('export summary and size helpers reflect active processing', () => {
  const fx = createDefaultFxState();
  const efx = createDefaultEffectsState();
  efx.rev.on = true;
  const summary = buildExportSummary(fx, efx, 27.6, 24000, 'wav24', -14.3, -1.9);
  assert.equal(summary.length, 15);
  assert.equal(summary.find((s) => s.label === 'Reverb')?.value, 'Hall stereo (30%)');
  const bytes = estimateExportBytes(24000 * 10, 24000, 'wav24');
  assert.equal(bytes, 44 + 24000 * 10 * 3);
  assert.ok(formatBytes(bytes).includes('KB'));
});

test('spectrum analyzer helpers map log bands, detect peaks, and decay peak caps', () => {
  assert.equal(formatFrequencyLabel(420), '420 Hz');
  assert.equal(formatFrequencyLabel(2400), '2.4 kHz');
  assert.equal(formatFrequencyLabel(12000), '12 kHz');
  assert.equal(formatFrequencyLabel(0), '—');

  // Synthesize FFT byte array with a strong tone near ~1 kHz (sampleRate 24000, 1024 bins)
  const sampleRate = 24000;
  const fft = new Uint8Array(1024);
  const binHz = (sampleRate / 2) / fft.length;
  const targetBin = Math.round(1000 / binHz);
  fft[targetBin] = 240;

  const bands = mapFftToLogBands(fft, sampleRate, 32, 50, 12000);
  assert.equal(bands.length, 32);
  let maxBandIdx = 0;
  for (let i = 1; i < bands.length; i++) {
    if (bands[i] > bands[maxBandIdx]) maxBandIdx = i;
  }
  // 1 kHz sits just past halfway logarithmically between 50 Hz and 12 kHz
  assert.ok(maxBandIdx >= 15 && maxBandIdx <= 20, `Expected max band near middle, got ${maxBandIdx}`);

  const peak = findPeakFrequency(fft, sampleRate, 50, 12000);
  assert.ok(peak !== null);
  assert.ok(Math.abs(peak.hz - 1000) <= binHz * 2);

  // Peak hold stays steady during hold window, then falls after expiry
  const cur = new Float32Array([0.2, 0.8]);
  const peaks = new Float32Array([0.9, 0.4]);
  const timers = new Float32Array([0.1, 0]);
  stepPeakHold(cur, peaks, timers, 0.05, 0.14, 0.5);
  assert.ok(Math.abs(peaks[0] - 0.9) < 1e-6);
  assert.ok(Math.abs(peaks[1] - 0.8) < 1e-6);
  stepPeakHold(cur, peaks, timers, 0.06, 0.14, 0.5);
  assert.ok(Math.abs(peaks[0] - 0.9) < 1e-6); // still holding
  stepPeakHold(cur, peaks, timers, 0.08, 0.14, 0.5);
  assert.ok(peaks[0] < 0.89 && peaks[0] > 0.2); // falling

  // Static Goertzel DFT snapshot detects 440 Hz sine wave
  const sine = new Float32Array(1024);
  for (let i = 0; i < sine.length; i++) {
    sine[i] = 0.6 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
  }
  const snap = computeStaticBandLevels(sine, sampleRate, 0.02, 32, 50, 12000);
  assert.ok(snap.peakHz !== null && Math.abs(snap.peakHz - 440) < 80);
});

test('interactive EQ LCD helpers map frequency X and Y coordinates accurately', () => {
  assert.equal(findNearestEqBand(eqFreqToNormX(31)), 0);
  assert.equal(findNearestEqBand(eqFreqToNormX(1000)), 5);
  assert.equal(findNearestEqBand(eqFreqToNormX(16000)), 9);
  assert.equal(eqCanvasYToDb(14, 170, 14), 12);
  assert.equal(eqCanvasYToDb(85, 170, 14), 0);
  assert.equal(eqCanvasYToDb(156, 170, 14), -12);
  assert.equal(eqCanvasYToDb(-20, 170, 14), 12);
  assert.equal(eqCanvasYToDb(250, 170, 14), -12);
});


