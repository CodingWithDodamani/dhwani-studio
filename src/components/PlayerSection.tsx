/**
 * SECTION: Player Unit — ಧ್ವನಿ (Dhvani) Studio
 * Includes Waveform/Spectrum LCD, Before/After A/B compare with level-match,
 * reveal word drag highlight (in FX throw mode), manual clean green LCD, VU & PPM meters.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AbChoice,
  CleanFxState,
  CleanMode,
  ClickMarker,
  MuteRegion,
  SPECTRUM_MAX_HZ,
  SPECTRUM_MIN_HZ,
  StudioPage,
  TimeRegion,
  computeStaticBandLevels,
  findPeakFrequency,
  formatFrequencyLabel,
  formatTime,
  formatZoomLevel,
  mapFftToLogBands,
  stepPeakHold,
  vuDbToAngle,
  vuPolarToCartesian,
} from '../utils/audioEngine';

export type ScreenView = 'wave' | 'spec';

interface PlayerSectionProps {
  page: StudioPage;
  mode: CleanMode;
  fx: CleanFxState;
  rawAudio: Float32Array | null;
  processedAudio: Float32Array | null;
  clicks: ClickMarker[];
  sampleRate: number;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  isLooping: boolean;
  isRecording: boolean;
  recSeconds: number;
  recLevel: number;
  manualCleanActive: boolean;
  screenView: ScreenView;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  zoomWindow: [number, number] | null;
  trimRange: [number, number] | null;
  hasPreCut: boolean;
  editNote: string;
  abChoice: AbChoice;
  levelMatch: boolean;
  revealWord: TimeRegion | null;
  compactMode?: boolean;
  noiseSelectActive?: boolean;
  noiseRegion?: TimeRegion | null;
  onCaptureNoiseRegion?: (region: TimeRegion) => void;
  onTrimChange: (range: [number, number] | null) => void;
  onResetTrim: () => void;
  onCutSilences: () => void;
  onUndoCut: () => void;
  canUndo: boolean;
  canRedo: boolean;
  fileName: string;
  lufsClean: number | null;
  peakDb: number | null;
  isDraggingFile: boolean;
  statusError: string;
  onScreenViewChange: (view: ScreenView) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onZoomPan: (startSec: number, endSec: number) => void;
  onSeek: (timeSec: number) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleLoop: () => void;
  onToggleMaster: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleManualClean: () => void;
  onToggleRecord: () => void;
  onFileOpen: (file: File) => void;
  onAddMuteRegion: (region: MuteRegion) => void;
  onRemoveMuteRegion: (index: number) => void;
  onSetRevealWord: (region: TimeRegion) => void;
  onAbChange: (choice: AbChoice) => void;
  onToggleLevelMatch: () => void;
}

const VU_TICKS: ReadonlyArray<readonly [number, number]> = [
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
const VU_LABELED = new Set([-20, -10, -7, -5, -3, 0, 3]);
const PPM_MARKS = [-48, -36, -24, -18, -12, -6, -3, 0];

function buildSvgArc(a0: number, a1: number, radius: number) {
  const [x0, y0] = vuPolarToCartesian(a0, radius);
  const [x1, y1] = vuPolarToCartesian(a1, radius);
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${radius} ${radius} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

export function PlayerSection({
  page,
  mode,
  fx,
  rawAudio,
  processedAudio,
  clicks,
  sampleRate,
  duration,
  currentTime,
  isPlaying,
  isLooping,
  isRecording,
  recSeconds,
  recLevel,
  manualCleanActive,
  screenView,
  analyserRef,
  zoomWindow,
  trimRange,
  hasPreCut,
  editNote,
  abChoice,
  levelMatch,
  revealWord,
  compactMode = false,
  noiseSelectActive = false,
  noiseRegion = null,
  onCaptureNoiseRegion,
  onTrimChange,
  onResetTrim,
  onCutSilences,
  onUndoCut,
  canUndo,
  canRedo,
  fileName,
  lufsClean,
  peakDb,
  isDraggingFile,
  statusError,
  onScreenViewChange,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  onZoomPan,
  onSeek,
  onTogglePlay,
  onStop,
  onToggleLoop,
  onToggleMaster,
  onUndo,
  onRedo,
  onToggleManualClean,
  onToggleRecord,
  onFileOpen,
  onAddMuteRegion,
  onRemoveMuteRegion,
  onSetRevealWord,
  onAbChange,
  onToggleLevelMatch,
}: PlayerSectionProps) {
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ppmCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoomBarRef = useRef<HTMLDivElement | null>(null);
  const [dragSel, setDragSel] = useState<TimeRegion | null>(null);
  const [hoverTrimHandle, setHoverTrimHandle] = useState<'in' | 'out' | null>(null);
  const dragModeRef = useRef<'seek' | 'select' | 'word' | 'noise' | 'trim-in' | 'trim-out' | null>(null);
  const dragOriginTimeRef = useRef<number>(0);
  const zoomDragRef = useRef<boolean>(false);

  const isThrowMode = page === 'clean' && mode === 'fx';
  const hearingProcessed = fx.master && abChoice === 'after';

  const [vuNeedleAngle, setVuNeedleAngle] = useState(() => vuDbToAngle(-24));
  const specPeaksRef = useRef<Float32Array>(new Float32Array(0));
  const specHoldTimersRef = useRef<Float32Array>(new Float32Array(0));
  const specSmoothRef = useRef<Float32Array>(new Float32Array(0));
  const specFftBufRef = useRef<Uint8Array<ArrayBuffer>>(new Uint8Array(new ArrayBuffer(1024)));
  const currentTimeRef = useRef<number>(currentTime);
  currentTimeRef.current = currentTime;
  const ppmHoldRef = useRef<{ level: [number, number]; peak: [number, number]; time: [number, number] }>({
    level: [-54, -54],
    peak: [-54, -54],
    time: [0, 0],
  });

  const activeWindow: [number, number] = useMemo(
    () => zoomWindow ?? [0, Math.max(0.1, duration)],
    [zoomWindow, duration]
  );

  // VU needle and PPM peak-hold meter animation loop
  useEffect(() => {
    const src = hearingProcessed && processedAudio ? processedAudio : rawAudio;
    let rafId = 0;

    const tick = (now: number) => {
      let targetRmsDb = -24;
      let instPeakDb = -54;

      if (isPlaying && src && sampleRate > 0) {
        const idx = Math.floor(currentTime * sampleRate);
        const win = Math.round(0.05 * sampleRate);
        const start = Math.max(0, idx - win);
        let sumSq = 0;
        let maxAbs = 0;
        let count = 0;
        for (let i = start; i < idx && i < src.length; i++) {
          const s = src[i];
          const abs = s < 0 ? -s : s;
          sumSq += s * s;
          if (abs > maxAbs) maxAbs = abs;
          count++;
        }
        if (count > 0) {
          targetRmsDb = 10 * Math.log10(sumSq / count + 1e-12) + 14;
          instPeakDb = 20 * Math.log10(maxAbs + 1e-12);
        }
      }

      setVuNeedleAngle((prevAngle) => {
        const targetAngle = vuDbToAngle(targetRmsDb);
        return prevAngle + (targetAngle - prevAngle) * 0.25;
      });

      const ppmCanvas = ppmCanvasRef.current;
      if (ppmCanvas) {
        const dpr = window.devicePixelRatio || 1;
        const w = ppmCanvas.clientWidth;
        const h = ppmCanvas.clientHeight;
        if (w > 0 && h > 0) {
          if (ppmCanvas.width !== Math.round(w * dpr) || ppmCanvas.height !== Math.round(h * dpr)) {
            ppmCanvas.width = Math.round(w * dpr);
            ppmCanvas.height = Math.round(h * dpr);
          }
          const ctx = ppmCanvas.getContext('2d');
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);
            const hold = ppmHoldRef.current;
            const minDb = -48;
            for (let ch = 0; ch < 2; ch++) {
              const chDb = ch === 0 ? instPeakDb : instPeakDb - 0.8;
              hold.level[ch] =
                chDb >= hold.level[ch] ? chDb : Math.max(chDb, hold.level[ch] - 0.8);
              if (hold.level[ch] >= hold.peak[ch]) {
                hold.peak[ch] = hold.level[ch];
                hold.time[ch] = now;
              } else if (now - hold.time[ch] > 1500) {
                hold.peak[ch] = Math.max(hold.level[ch], hold.peak[ch] - 0.9);
              }
            }

            const leftPad = 22;
            const rightPad = w - 12;
            const xOfDb = (db: number) =>
              leftPad + ((Math.max(minDb, Math.min(0, db)) - minDb) / -minDb) * (rightPad - leftPad);
            const ys = [9, 22];
            const barH = 8;
            const segW = 3;
            const gap = 1;

            ctx.font = '13px VT323, monospace';
            ctx.fillStyle = 'rgba(42,22,4,0.55)';
            ctx.fillText('L', 9, ys[0] + 7);
            ctx.fillText('R', 9, ys[1] + 7);

            for (let ch = 0; ch < 2; ch++) {
              const y = ys[ch];
              const fillX = xOfDb(hold.level[ch]);
              for (let x = leftPad; x + segW <= rightPad; x += segW + gap) {
                const segDb = minDb + ((x - leftPad) / (rightPad - leftPad)) * -minDb;
                const lit = x + segW <= fillX && hold.level[ch] > minDb;
                if (segDb > -3) {
                  ctx.fillStyle = lit ? '#b3261e' : 'rgba(179,38,30,0.18)';
                } else {
                  ctx.fillStyle = lit ? 'rgba(42,22,4,0.92)' : 'rgba(42,22,4,0.12)';
                }
                ctx.fillRect(x, y, segW, barH);
              }
              if (hold.peak[ch] > minDb) {
                ctx.fillStyle = hold.peak[ch] > -3 ? '#b3261e' : 'rgba(42,22,4,0.95)';
                ctx.fillRect(Math.min(rightPad - 2, xOfDb(hold.peak[ch])), y - 1, 2, barH + 2);
              }
            }

            ctx.textAlign = 'center';
            ctx.font = '13px VT323, monospace';
            ctx.fillStyle = 'rgba(42,22,4,0.5)';
            for (const m of PPM_MARKS) {
              const x = xOfDb(m);
              ctx.fillRect(x - 0.5, ys[1] + barH + 2, 1, 3);
              if (m !== -3) {
                ctx.fillText(String(m), Math.min(w - 8, Math.max(8, x)), h - 5);
              }
            }
            ctx.textAlign = 'left';
          }
        }
      }

      if (isPlaying) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, currentTime, rawAudio, processedAudio, hearingProcessed, sampleRate]);

  // Waveform / Real-time Segmented Spectrum LCD canvas
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    let lastPerf = performance.now();
    const isSpec = screenView === 'spec';

    const drawSpectrum = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      inkRgb: string,
      rgba: (a: number) => string,
      dtSec: number
    ): boolean => {
      const padLeft = 36;
      const padRight = 12;
      const topY = 44;
      const botY = h - 20;
      const plotW = Math.max(40, w - padLeft - padRight);
      const plotH = Math.max(40, botY - topY);

      const bandCount = Math.min(48, Math.max(20, Math.floor(plotW / 13)));
      if (specPeaksRef.current.length !== bandCount) {
        specPeaksRef.current = new Float32Array(bandCount);
        specHoldTimersRef.current = new Float32Array(bandCount);
        specSmoothRef.current = new Float32Array(bandCount);
      }

      const activeBuf = hearingProcessed && processedAudio ? processedAudio : rawAudio;
      const analyser = analyserRef.current;

      let targetBands: Float32Array | null = null;
      let peakHz: number | null = null;
      let usedLiveFft = false;

      if (isPlaying && analyser) {
        const bins = analyser.frequencyBinCount;
        if (specFftBufRef.current.length !== bins) {
          specFftBufRef.current = new Uint8Array(new ArrayBuffer(bins));
        }
        analyser.getByteFrequencyData(specFftBufRef.current);
        let energySum = 0;
        for (let i = 0; i < bins; i += 4) energySum += specFftBufRef.current[i];
        if (energySum > 40) {
          usedLiveFft = true;
          const sr = analyser.context.sampleRate || sampleRate;
          targetBands = mapFftToLogBands(
            specFftBufRef.current,
            sr,
            bandCount,
            SPECTRUM_MIN_HZ,
            SPECTRUM_MAX_HZ
          );
          const pk = findPeakFrequency(specFftBufRef.current, sr, SPECTRUM_MIN_HZ, SPECTRUM_MAX_HZ);
          peakHz = pk ? pk.hz : null;
        }
      }

      if (!usedLiveFft && activeBuf) {
        const snap = computeStaticBandLevels(
          activeBuf,
          sampleRate,
          currentTimeRef.current,
          bandCount,
          SPECTRUM_MIN_HZ,
          SPECTRUM_MAX_HZ
        );
        targetBands = snap.bands;
        peakHz = snap.peakHz;
      }

      const smooth = specSmoothRef.current;
      const blend = isPlaying ? Math.min(1, dtSec * 18) : 0.42;
      for (let b = 0; b < bandCount; b++) {
        const target = targetBands ? targetBands[b] : 0;
        if (target >= smooth[b]) {
          smooth[b] = smooth[b] + (target - smooth[b]) * Math.min(1, blend * 1.6);
        } else {
          smooth[b] = smooth[b] + (target - smooth[b]) * blend;
        }
      }

      const capsMoving = stepPeakHold(
        smooth,
        specPeaksRef.current,
        specHoldTimersRef.current,
        dtSec,
        0.14,
        0.55
      );

      // Horizontal dB grid lines
      ctx.font = '12px VT323, monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      for (const db of [0, -12, -24, -36, -48]) {
        const frac = (db + 48) / 48;
        const y = Math.round(botY - frac * plotH);
        ctx.fillStyle = rgba(db === 0 ? 0.22 : 0.13);
        for (let px = padLeft; px < w - padRight; px += 6) {
          ctx.fillRect(px, y, 3, 1);
        }
        ctx.fillStyle = rgba(0.62);
        ctx.fillText(db === 0 ? '0 dB' : `${db}`, 6, y);
      }

      // Vertical logarithmic Hz guide ticks & bottom labels
      const hzTicks: Array<[number, string]> =
        w < 460
          ? [
              [100, '100'],
              [250, '250'],
              [500, '500'],
              [1000, '1k'],
              [2000, '2k'],
              [4000, '4k'],
              [8000, '8k'],
            ]
          : [
              [60, '60'],
              [125, '125'],
              [250, '250'],
              [500, '500'],
              [1000, '1k'],
              [2000, '2k'],
              [4000, '4k'],
              [8000, '8k'],
              [12000, '12k'],
            ];

      const logRatio = Math.log(SPECTRUM_MAX_HZ / SPECTRUM_MIN_HZ);
      ctx.textBaseline = 'bottom';
      for (let ti = 0; ti < hzTicks.length; ti++) {
        const [hz, label] = hzTicks[ti];
        const frac = Math.log(hz / SPECTRUM_MIN_HZ) / logRatio;
        const x = Math.round(padLeft + frac * plotW);
        ctx.fillStyle = rgba(0.08);
        ctx.fillRect(x, topY, 1, plotH);
        ctx.fillStyle = rgba(0.65);
        ctx.textAlign = ti === hzTicks.length - 1 && frac > 0.94 ? 'right' : 'center';
        ctx.fillText(label, x, h - 3);
      }

      // Subtle live peak frequency readout cleanly positioned below timecode
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.font = '13px VT323, monospace';
      ctx.fillStyle = peakHz && hearingProcessed && !manualCleanActive
        ? 'rgba(182,58,8,0.9)'
        : rgba(0.75);
      ctx.fillText(`PEAK ${peakHz ? formatFrequencyLabel(peakHz) : '—'}`, w - padRight, topY - 7);

      // Segmented LCD vertical bars + falling peak-hold caps
      const colStep = plotW / bandCount;
      const barGap = Math.max(1.5, Math.min(3, colStep * 0.2));
      const barW = Math.max(3, colStep - barGap);
      const segStep = 5;
      const segH = 3.2;
      const totalSegs = Math.max(6, Math.floor(plotH / segStep));

      const crestFill = manualCleanActive
        ? 'rgba(26,98,20,0.92)'
        : hearingProcessed
        ? 'rgba(202,62,8,0.92)'
        : `rgba(${inkRgb},0.9)`;

      for (let b = 0; b < bandCount; b++) {
        const x = padLeft + b * colStep + barGap * 0.5;
        const val = smooth[b];
        const peakVal = specPeaksRef.current[b];
        const litSegs = Math.round(val * totalSegs);
        const peakSeg = Math.round(peakVal * totalSegs);

        for (let s = 0; s < totalSegs; s++) {
          const sy = botY - (s + 1) * segStep + (segStep - segH);
          const frac = (s + 1) / totalSegs;
          if (s < litSegs) {
            if (frac > 0.8) {
              ctx.fillStyle = crestFill;
            } else {
              const alpha = hearingProcessed ? 0.55 + frac * 0.36 : 0.42 + frac * 0.34;
              ctx.fillStyle = rgba(alpha);
            }
          } else {
            // Faint unlit LCD segment grid
            ctx.fillStyle = rgba(0.055);
          }
          ctx.fillRect(x, sy, barW, segH);
        }

        // Falling peak-hold cap
        if (peakSeg > 0) {
          const capY = Math.max(topY, botY - peakSeg * segStep);
          ctx.fillStyle = peakVal > 0.8 ? crestFill : rgba(0.95);
          ctx.fillRect(x, capY, barW, 2.2);
        }
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      return isPlaying || capsMoving;
    };

    const draw = (nowPerf: number) => {
      const dtSec = Math.max(0.001, Math.min(0.1, (nowPerf - lastPerf) / 1000));
      lastPerf = nowPerf;

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (!rawAudio || duration <= 0) return;

      const inkRgb = manualCleanActive
        ? '22,48,10'
        : hearingProcessed
        ? '42,22,4'
        : '38,38,36';
      const rgba = (a: number) => `rgba(${inkRgb},${a})`;

      if (isSpec) {
        const keepAnimating = drawSpectrum(ctx, w, h, inkRgb, rgba, dtSec);
        if (keepAnimating) {
          rafId = requestAnimationFrame(draw);
        }
        return;
      }

      const [tStart, tEnd] = activeWindow;
      const tSpan = Math.max(0.05, tEnd - tStart);
      const topY = 32;
      const botY = h - 17;
      const midY = (topY + botY) / 2;
      const halfAmp = (botY - topY) / 2;
      const xOfTime = (t: number) => ((t - tStart) / tSpan) * w;
      const playheadX = xOfTime(currentTime);

      const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
      const tickStep = steps.find((s) => tSpan / s <= Math.max(3, Math.min(10, w / 75))) || 600;
      ctx.font = '14px VT323, monospace';
      for (
        let t = Math.max(tickStep, Math.ceil(tStart / tickStep - 1e-9) * tickStep);
        t < tEnd - tickStep * 0.2;
        t += tickStep
      ) {
        const tx = Math.round(xOfTime(t));
        ctx.fillStyle = rgba(0.1);
        ctx.fillRect(tx, topY - 6, 1, botY - topY + 12);
        ctx.fillStyle = rgba(0.5);
        const label = tickStep < 0.1 ? `${t.toFixed(2)}s` : formatTime(t).replace(/\.0$/, '');
        ctx.fillText(label, tx + 3, h - 4);
      }

      ctx.fillStyle = rgba(0.22);
      ctx.fillRect(0, Math.round(midY), w, 1);
      for (const db of [0, -6, -12]) {
        const offset = Math.pow(10, db / 20) * halfAmp;
        for (const dy of [Math.round(midY - offset), Math.round(midY + offset)]) {
          ctx.fillStyle = rgba(db === 0 ? 0.28 : 0.13);
          for (let px = 34; px < w; px += 6) ctx.fillRect(px, dy, 3, 1);
        }
      }

      const drawEnvelope = (buf: Float32Array, clipLeft: number, clipRight: number, fill: string) => {
        if (clipRight <= clipLeft) return;
        const len = buf.length;
        const sStart = (tStart / duration) * len;
        const sEnd = (tEnd / duration) * len;
        const maxArr = new Float32Array(Math.ceil(w));
        const minArr = new Float32Array(Math.ceil(w));

        for (let px = 0; px < w; px++) {
          const i0 = Math.min(len - 1, Math.floor(sStart + (px / w) * (sEnd - sStart)));
          const i1 = Math.max(i0 + 1, Math.min(len, Math.floor(sStart + ((px + 1) / w) * (sEnd - sStart))));
          const stride = Math.max(1, Math.floor((i1 - i0) / 120));
          let hi = 0;
          let lo = 0;
          for (let i = i0; i < i1; i += stride) {
            const v = buf[i];
            if (v > hi) hi = v;
            if (v < lo) lo = v;
          }
          maxArr[px] = hi;
          minArr[px] = lo;
        }

        ctx.save();
        ctx.beginPath();
        ctx.rect(clipLeft, 0, clipRight - clipLeft, h);
        ctx.clip();

        ctx.beginPath();
        ctx.moveTo(0, midY - Math.min(1, maxArr[0]) * halfAmp);
        for (let px = 1; px < w; px++) {
          ctx.lineTo(px, midY - Math.min(1, maxArr[px]) * halfAmp - 0.5);
        }
        for (let px = Math.floor(w) - 1; px >= 0; px--) {
          ctx.lineTo(px, midY - Math.max(-1, minArr[px]) * halfAmp + 0.5);
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.restore();
      };

      const splitX = Math.max(0, Math.min(w, playheadX));
      if (hearingProcessed && processedAudio) {
        drawEnvelope(rawAudio, 0, splitX, rgba(0.16));
        drawEnvelope(processedAudio, 0, splitX, rgba(1));
        drawEnvelope(rawAudio, splitX, w, rgba(0.1));
        drawEnvelope(processedAudio, splitX, w, rgba(0.34));
      } else {
        drawEnvelope(rawAudio, 0, splitX, rgba(1));
        drawEnvelope(rawAudio, splitX, w, rgba(0.34));
      }

      // Highlighted reveal word for FX Throw mode
      if (isThrowMode && revealWord) {
        const rx = xOfTime(revealWord.start);
        const rw = Math.max(4, xOfTime(revealWord.end) - rx);
        ctx.fillStyle = 'rgba(218,107,0,0.22)';
        ctx.fillRect(rx, topY - 4, rw, botY - topY + 8);
        ctx.fillStyle = 'rgba(218,107,0,0.95)';
        ctx.fillRect(rx, topY - 4, 2, botY - topY + 8);
        ctx.fillRect(rx + rw - 2, topY - 4, 2, botY - topY + 8);
        ctx.font = '12px VT323, monospace';
        ctx.fillText('WORD', rx + 4, topY + 8);
      }

      // Captured Noise Profile region overlay (teal/slate)
      if (noiseRegion && fx.nr.mode === 'profile') {
        const nx = xOfTime(noiseRegion.start);
        const nw = Math.max(4, xOfTime(noiseRegion.end) - nx);
        ctx.fillStyle = 'rgba(13,148,136,0.24)';
        ctx.fillRect(nx, topY - 4, nw, botY - topY + 8);
        ctx.fillStyle = 'rgba(15,118,110,0.95)';
        ctx.fillRect(nx, topY - 4, 2, botY - topY + 8);
        ctx.fillRect(nx + nw - 2, topY - 4, 2, botY - topY + 8);
        ctx.font = '12px VT323, monospace';
        ctx.fillText('NOISE', nx + 4, topY + 8);
      }

      ctx.font = '13px VT323, monospace';
      ctx.save();
      ctx.shadowColor = manualCleanActive
        ? 'rgba(240,249,230,0.95)'
        : hearingProcessed
        ? 'rgba(247,206,118,0.95)'
        : 'rgba(202,200,194,0.95)';
      ctx.shadowBlur = 4;
      for (const db of [0, -6, -12]) {
        const off = Math.pow(10, db / 20) * halfAmp;
        for (const [y, dy] of [
          [Math.round(midY - off), 11],
          [Math.round(midY + off), -3],
        ]) {
          ctx.fillStyle = rgba(0.6);
          ctx.fillText(`${db} dB`, 6, y + dy);
        }
      }
      ctx.restore();

      if (hearingProcessed && fx.click.on && clicks.length > 0) {
        for (const c of clicks) {
          const cx = Math.round(xOfTime((c.start + c.end) / 2));
          if (cx < -10 || cx > w + 10) continue;
          ctx.fillStyle = 'rgba(205,28,18,0.45)';
          ctx.fillRect(cx, topY - 4, 1, botY - topY + 8);
          ctx.fillStyle = 'rgba(205,28,18,0.95)';
          ctx.beginPath();
          ctx.moveTo(cx - 3.5, topY - 9);
          ctx.lineTo(cx + 4.5, topY - 9);
          ctx.lineTo(cx + 0.5, topY - 3);
          ctx.fill();
        }
      }

      if (hearingProcessed && fx.mutes.length > 0) {
        for (const m of fx.mutes) {
          const mx0 = xOfTime(m.start);
          const mx1 = Math.max(mx0 + 2, xOfTime(m.end));
          ctx.save();
          ctx.beginPath();
          ctx.rect(mx0, topY - 4, mx1 - mx0, botY - topY + 8);
          ctx.clip();
          ctx.fillStyle = 'rgba(205,28,18,0.08)';
          ctx.fillRect(mx0, topY - 4, mx1 - mx0, botY - topY + 8);
          ctx.strokeStyle = 'rgba(205,28,18,0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let sx = mx0 - (botY - topY); sx < mx1; sx += 6) {
            ctx.moveTo(sx, botY + 4);
            ctx.lineTo(sx + (botY - topY) + 8, topY - 4);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      if (dragSel) {
        const sx = xOfTime(dragSel.start);
        const sw = Math.max(1, xOfTime(dragSel.end) - sx);
        ctx.fillStyle = noiseSelectActive
          ? 'rgba(13,148,136,0.34)'
          : isThrowMode
          ? 'rgba(218,107,0,0.34)'
          : 'rgba(214,40,28,0.32)';
        ctx.fillRect(sx, topY - 4, sw, botY - topY + 8);
        ctx.fillStyle = noiseSelectActive
          ? 'rgba(15,118,110,0.95)'
          : isThrowMode
          ? 'rgba(218,107,0,0.95)'
          : 'rgba(200,30,20,0.95)';
        ctx.fillRect(sx, topY - 4, 1.5, botY - topY + 8);
        ctx.fillRect(sx + sw - 1.5, topY - 4, 1.5, botY - topY + 8);
      }

      // Non-destructive interactive IN / OUT trim region overlay & edge handles
      const trimS = trimRange ? Math.max(0, Math.min(duration - 0.1, trimRange[0])) : 0;
      const trimE = trimRange ? Math.max(trimS + 0.1, Math.min(duration, trimRange[1])) : duration;
      const txIn = xOfTime(trimS);
      const txOut = xOfTime(trimE);

      if (trimRange) {
        ctx.fillStyle = rgba(0.24);
        if (txIn > 0) ctx.fillRect(0, topY - 4, Math.min(w, txIn), botY - topY + 8);
        if (txOut < w) ctx.fillRect(Math.max(0, txOut), topY - 4, w - Math.max(0, txOut), botY - topY + 8);
      }

      // Always render subtle interactive edge rails so creators immediately see trim handles
      const drawTrimHandle = (xPos: number, side: 'in' | 'out', active: boolean) => {
        const clampedX = Math.max(1, Math.min(w - 1, Math.round(xPos)));
        const col = active || trimRange ? 'rgba(218,107,0,0.95)' : rgba(0.45);
        const tabW = 22;
        const tabH = 12;
        const tabY = botY + 3;
        const tabX = side === 'in' ? Math.min(w - tabW, clampedX) : Math.max(0, clampedX - tabW);
        ctx.fillStyle = col;
        ctx.fillRect(clampedX - 1, topY - 4, 2.5, tabY - (topY - 4) + 1);
        // Handle tab pill in bottom timeline strip (clear of 0 dB waveform labels)
        ctx.fillRect(tabX, tabY, tabW, tabH);
        ctx.fillStyle = active || trimRange ? '#fff7eb' : 'rgba(247,206,118,0.95)';
        ctx.font = '10px VT323, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(side === 'in' ? 'IN' : 'OUT', tabX + tabW / 2, tabY + tabH / 2 + 0.5);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      };

      if (txIn >= -4 && txIn <= w + 4) {
        drawTrimHandle(txIn, 'in', hoverTrimHandle === 'in');
      }
      if (txOut >= -4 && txOut <= w + 4) {
        drawTrimHandle(txOut, 'out', hoverTrimHandle === 'out');
      }

      if (playheadX >= -1 && playheadX <= w + 1 && (isPlaying || currentTime > 0.001)) {
        ctx.fillStyle = hearingProcessed ? '#2a1704' : '#262624';
        ctx.fillRect(Math.round(playheadX) - 1, 0, 2, h);
      }
    };

    const scheduleDraw = () => {
      cancelAnimationFrame(rafId);
      draw(performance.now());
    };

    scheduleDraw();
    const ro = new ResizeObserver(scheduleDraw);
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [
    rawAudio,
    processedAudio,
    clicks,
    sampleRate,
    duration,
    isPlaying,
    // Re-render waveform/static spectrum frame when paused and playhead moves;
    // during active playback in spectrum view, the RAF loop reads currentTimeRef directly.
    isPlaying && screenView === 'spec' ? -1 : currentTime,
    manualCleanActive,
    screenView,
    analyserRef,
    activeWindow,
    trimRange,
    hoverTrimHandle,
    fx,
    hearingProcessed,
    isThrowMode,
    revealWord,
    noiseSelectActive,
    noiseRegion,
    compactMode,
    dragSel,
  ]);

  const timeFromClientX = (clientX: number) => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return 0;
    const rect = canvas.getBoundingClientRect();
    const [t0, t1] = activeWindow;
    return Math.max(0, Math.min(duration, t0 + ((clientX - rect.left) / rect.width) * (t1 - t0)));
  };

  const hitTrimHandle = (clientX: number): 'in' | 'out' | null => {
    const canvas = waveCanvasRef.current;
    if (!canvas || duration <= 0) return null;
    const rect = canvas.getBoundingClientRect();
    const [t0, t1] = activeWindow;
    const span = Math.max(0.05, t1 - t0);
    const xOfT = (t: number) => ((t - t0) / span) * rect.width;
    const px = clientX - rect.left;
    const trimS = trimRange ? trimRange[0] : 0;
    const trimE = trimRange ? trimRange[1] : duration;
    const dIn = Math.abs(px - xOfT(trimS));
    const dOut = Math.abs(px - xOfT(trimE));
    if (dIn <= 14 && dIn <= dOut) return 'in';
    if (dOut <= 14) return 'out';
    return null;
  };

  const handleWavePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!rawAudio || screenView === 'spec') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const t = timeFromClientX(e.clientX);
    dragOriginTimeRef.current = t;

    const hit = !manualCleanActive && !isThrowMode && !noiseSelectActive ? hitTrimHandle(e.clientX) : null;
    if (hit) {
      dragModeRef.current = hit === 'in' ? 'trim-in' : 'trim-out';
      return;
    }

    if (noiseSelectActive) {
      dragModeRef.current = 'noise';
      setDragSel({ start: t, end: t });
    } else if (manualCleanActive) {
      const hitIdx = fx.mutes.findIndex((m) => t >= m.start - 0.01 && t <= m.end + 0.01);
      if (hitIdx >= 0) {
        dragModeRef.current = null;
        onRemoveMuteRegion(hitIdx);
        return;
      }
      dragModeRef.current = 'select';
      setDragSel({ start: t, end: t });
    } else if (isThrowMode) {
      dragModeRef.current = 'word';
      setDragSel({ start: t, end: t });
    } else {
      dragModeRef.current = 'seek';
      onSeek(t);
    }
  };

  const handleWavePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragModeRef.current) {
      if (screenView === 'wave' && !manualCleanActive && !isThrowMode) {
        setHoverTrimHandle(hitTrimHandle(e.clientX));
      } else if (hoverTrimHandle) {
        setHoverTrimHandle(null);
      }
      return;
    }
    const t = timeFromClientX(e.clientX);
    if (dragModeRef.current === 'trim-in') {
      const curOut = trimRange ? trimRange[1] : duration;
      const nextIn = Math.max(0, Math.min(curOut - 0.25, t));
      onTrimChange([nextIn, curOut]);
    } else if (dragModeRef.current === 'trim-out') {
      const curIn = trimRange ? trimRange[0] : 0;
      const nextOut = Math.min(duration, Math.max(curIn + 0.25, t));
      onTrimChange([curIn, nextOut]);
    } else if (dragModeRef.current === 'seek') {
      onSeek(t);
    } else {
      const t0 = dragOriginTimeRef.current;
      setDragSel({ start: Math.min(t0, t), end: Math.max(t0, t) });
    }
  };

  const handleWavePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const modeNow = dragModeRef.current;
    dragModeRef.current = null;
    if (modeNow === 'trim-in' || modeNow === 'trim-out') {
      if (trimRange && trimRange[0] <= 0.04 && trimRange[1] >= duration - 0.04) {
        onResetTrim();
      }
      return;
    }
    if (modeNow === 'select' || modeNow === 'word' || modeNow === 'noise') {
      const t = timeFromClientX(e.clientX);
      const t0 = dragOriginTimeRef.current;
      const start = Math.min(t0, t);
      const end = Math.max(t0, t);
      setDragSel(null);
      if (end - start >= 0.05) {
        if (modeNow === 'noise' && onCaptureNoiseRegion) onCaptureNoiseRegion({ start, end });
        else if (modeNow === 'select') onAddMuteRegion({ start, end });
        else onSetRevealWord({ start, end });
      } else {
        onSeek(t);
      }
    }
  };

  const handleZoomBarMove = (clientX: number) => {
    const bar = zoomBarRef.current;
    if (!bar || !zoomWindow) return;
    const rect = bar.getBoundingClientRect();
    const span = zoomWindow[1] - zoomWindow[0];
    const center = ((clientX - rect.left) / rect.width) * duration;
    const s = Math.max(0, Math.min(duration - span, center - span / 2));
    onZoomPan(s, s + span);
  };

  const lcdLeftLabel = `${isPlaying ? '▶ ' : ''}${
    noiseSelectActive
      ? 'SELECT NOISE PAUSE · DRAG'
      : manualCleanActive
      ? 'MANUAL CLEAN'
      : !rawAudio
      ? 'LOADING'
      : !fx.master
      ? 'BYPASSED · ORIGINAL'
      : abChoice === 'before'
      ? `BEFORE${levelMatch ? ' · LEVEL-MATCH' : ''}`
      : isThrowMode
      ? 'FX THROW · DRAG WORD'
      : 'AFTER · PROCESSED'
  }`;

  const [needleX2, needleY2] = vuPolarToCartesian(vuNeedleAngle, 104);
  const zoomRatio = zoomWindow ? (zoomWindow[1] - zoomWindow[0]) / Math.max(0.1, duration) : 1;
  const zoomLeftPct = zoomWindow ? (zoomWindow[0] / Math.max(0.1, duration)) * 100 : 0;

  return (
    <section
      className={`panel unit player${compactMode ? ' compact' : ''}`}
      aria-label="Player unit"
      data-testid="player-unit"
    >
      <div className="unitmain">
        {/* Screen toolbar */}
        {!compactMode && <div className="screenkeys" role="toolbar" aria-label="Screen controls">
          <div className="seg tabsel viewsel" id="viewSel" role="group" aria-label="Screen view">
            <button
              type="button"
              data-view="wave"
              aria-pressed={screenView === 'wave'}
              onClick={() => onScreenViewChange('wave')}
            >
              Waveform
            </button>
            <button
              type="button"
              data-view="spec"
              aria-pressed={screenView === 'spec'}
              onClick={() => onScreenViewChange('spec')}
            >
              Spectrum
            </button>
          </div>

          <i className="grow" aria-hidden="true" />

          <div className="zoomkeys" role="group" aria-label="Zoom">
            <span className="sklab">Zoom</span>
            <button
              type="button"
              className="mini"
              id="zOut"
              disabled={!zoomWindow}
              aria-label="Zoom out"
              onClick={onZoomOut}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="7" cy="7" r="4.6" />
                <path d="M4.8 7h4.4M10.4 10.4 14 14" />
              </svg>
            </button>
            <b id="zLev" aria-live="polite">
              {formatZoomLevel(zoomWindow, duration)}
            </b>
            <button
              type="button"
              className="mini"
              id="zIn"
              disabled={!rawAudio || (zoomWindow ? zoomWindow[1] - zoomWindow[0] <= 0.055 : false)}
              aria-label="Zoom in"
              onClick={onZoomIn}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="7" cy="7" r="4.6" />
                <path d="M4.8 7h4.4M7 4.8v4.4M10.4 10.4 14 14" />
              </svg>
            </button>
            <button type="button" className="mini" id="zFit" disabled={!zoomWindow} onClick={onZoomFit}>
              Fit
            </button>
          </div>
        </div>}

        {/* LCD Waveform / Spectrum Stage */}
        <div className="stage">
          <div className={`lcd${manualCleanActive ? ' cleaning' : ''}`}>
            <div className="lcdlight" aria-hidden="true" />
            <canvas
              ref={waveCanvasRef}
              id="wave"
              className={
                hoverTrimHandle
                  ? 'trim-cursor'
                  : manualCleanActive || isThrowMode || noiseSelectActive
                  ? 'muting'
                  : ''
              }
              aria-label={
                screenView === 'spec'
                  ? 'Audio frequency spectrum analyzer display'
                  : 'Audio waveform display'
              }
              onPointerDown={handleWavePointerDown}
              onPointerMove={handleWavePointerMove}
              onPointerUp={handleWavePointerUp}
              onPointerCancel={handleWavePointerUp}
            />
            <span className="lcdtxt l" id="lcdLabel">
              {lcdLeftLabel}
            </span>
            <span className="lcdtxt r" id="tNow">
              {`${formatTime(currentTime)} / ${formatTime(duration)}`}
            </span>
            {zoomWindow && (
              <div
                ref={zoomBarRef}
                className="zoombar"
                id="zoomBar"
                onPointerDown={(e) => {
                  zoomDragRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleZoomBarMove(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (zoomDragRef.current) handleZoomBarMove(e.clientX);
                }}
                onPointerUp={() => {
                  zoomDragRef.current = false;
                }}
              >
                <i
                  id="zoomThumb"
                  style={{
                    left: `${zoomLeftPct}%`,
                    width: `${Math.max(1.5, zoomRatio * 100)}%`,
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Live Microphone Recording Bar */}
        {isRecording && (
          <div className="recbar" id="recBar">
            <i className="recdot live" />
            <b id="recTime">{formatTime(recSeconds)}</b>
            <div className="meter">
              <div id="recMeter" style={{ width: `${Math.min(100, Math.round(recLevel * 100))}%` }} />
            </div>
            <span className="rechint">Recording raw microphone audio. Press Stop when done.</span>
          </div>
        )}

        {/* Manual Clean Guidance Banner */}
        {manualCleanActive && (
          <div className="mchelp" id="mcHelp">
            <h3>Manual clean</h3>
            <p>Drag across a cough, chair creak, or click to replace it with quiet room tone.</p>
            <button type="button" className="btn" id="mcDone" onClick={onToggleManualClean}>
              Done
            </button>
            <ol>
              <li>Zoom in with + above the screen to isolate the stray sound.</li>
              <li>Drag across it on the screen to mute with smooth crossfades.</li>
              <li>Play to check. Click a red-striped region to restore, or press Undo.</li>
            </ol>
          </div>
        )}

        {/* Transport Keys */}
        <div className="transport">
          <button
            type="button"
            className={`key sq orange${isPlaying ? ' on' : ''}`}
            id="play"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={onTogglePlay}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              {isPlaying ? (
                <path d="M4 3h3v10H4zM9 3h3v10H9z" />
              ) : (
                <path d="M4 2.5v11l9-5.5z" />
              )}
            </svg>
          </button>

          <button
            type="button"
            className="key sq"
            id="stop"
            aria-label="Stop"
            disabled={!isPlaying && currentTime <= 0.001}
            onClick={onStop}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" style={{ width: 13, height: 13 }}>
              <path d="M3 3h10v10H3z" />
            </svg>
          </button>

          <button
            type="button"
            className="key ikey"
            id="loop"
            aria-pressed={isLooping}
            onClick={onToggleLoop}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 7V6a2.5 2.5 0 0 1 2.5-2.5h7.5M10.5 1.5l2 2-2 2M13.5 9v1a2.5 2.5 0 0 1-2.5 2.5H3.5M5.5 14.5l-2-2 2-2" />
            </svg>
            Loop
          </button>

          <i className="sep" aria-hidden="true" />

          <button
            type="button"
            className="key master ikey"
            id="master"
            role="switch"
            aria-checked={fx.master}
            onClick={onToggleMaster}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 13.5 10 6M8.8 4.6l2.6 2.6" />
              <path d="M12 1.6v2.2M10.9 2.7h2.2M4.5 2.2v1.6M3.7 3h1.6M13.3 8.6v1.6M12.5 9.4h1.6" />
            </svg>
            <span className="mlabel">{fx.master ? 'Effects' : 'Bypass ON'}</span>
          </button>

          <span className="undo-pair">
            <button
              type="button"
              className="key sq hist"
              id="undoBtn"
              aria-label="Undo"
              disabled={!canUndo}
              onClick={onUndo}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M5.5 3.5 2.5 6.5l3 3M2.8 6.5h6.7a4 4 0 0 1 0 8H7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <button
              type="button"
              className="key sq hist"
              id="redoBtn"
              aria-label="Redo"
              disabled={!canRedo}
              onClick={onRedo}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M10.5 3.5l3 3-3 3M13.2 6.5H6.5a4 4 0 0 0 0 8H9"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </span>

          <button
            type="button"
            className="key mcbtn"
            id="muteBtn"
            aria-pressed={manualCleanActive}
            onClick={onToggleManualClean}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M9.6 2.6 13.4 6.4 7.3 12.5H4.2L2.6 10.9a1 1 0 0 1 0-1.4z" />
              <path d="M6.1 6.1 9.9 9.9M7.3 12.5H14" />
            </svg>
            Manual clean
          </button>

          <i className="grow" aria-hidden="true" />

          <button
            type="button"
            className={`key recbtn${isRecording ? ' on' : ''}`}
            id="recBtn"
            onClick={onToggleRecord}
          >
            <i className="recdot" />
            <span id="recLabel">{isRecording ? 'Stop' : 'Rec'}</span>
          </button>

          <label className="btn" htmlFor="fileIn">
            Open file
            <input
              type="file"
              id="fileIn"
              accept="audio/*,video/*,.wav,.mp4,.mov,.m4a"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFileOpen(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {/* Before / After A/B Compare strip */}
        {!compactMode && <div className="abbar">
          <div className="seg" id="abSel" role="group" aria-label="Compare before and after">
            <button
              type="button"
              data-ab="before"
              aria-pressed={abChoice === 'before'}
              onClick={() => onAbChange('before')}
            >
              Before
            </button>
            <button
              type="button"
              data-ab="after"
              aria-pressed={abChoice === 'after'}
              onClick={() => onAbChange('after')}
            >
              After
            </button>
          </div>
          <button
            type="button"
            className="mini ledbtn"
            id="lvlMatch"
            aria-pressed={levelMatch}
            onClick={onToggleLevelMatch}
          >
            Before level-match
          </button>
          <button
            type="button"
            className="mini cutbtn"
            id="cutSilBtn"
            disabled={!rawAudio}
            title="Automatically detect and remove long silent pauses with smooth crossfades"
            onClick={onCutSilences}
          >
            Cut silences
          </button>
          {hasPreCut && (
            <button
              type="button"
              className="mini"
              id="undoCutBtn"
              title="Restore audio from before Cut silences"
              onClick={onUndoCut}
            >
              Undo cut
            </button>
          )}
          {trimRange && (
            <button
              type="button"
              className="mini"
              id="resetTrimBtn"
              title="Restore full clip trim bounds"
              onClick={onResetTrim}
            >
              Reset trim ({formatTime(trimRange[0])}–{formatTime(trimRange[1])})
            </button>
          )}
          {editNote && <span className="edit-note">{editNote}</span>}
          <span className="ab-file" id="fileName">
            {fileName}
          </span>
        </div>}

        {/* Drag-over File Strip */}
        {!compactMode && (
          <div className={`drop${isDraggingFile ? ' over' : ''}`} id="drop">
            <span className="hint">
              Drop an audio or video file anywhere (WAV, MP3, M4A, MP4, MOV) · nothing is uploaded
            </span>
          </div>
        )}

        {statusError && (
          <div className="statusrow">
            <div className="status err" role="status">
              {statusError}
            </div>
          </div>
        )}
      </div>

      {/* Analog VU + Peak PPM Meter Column */}
      {!compactMode && <div className="vucol">
        <div className="vu" aria-hidden="true">
          <svg id="vuSvg" viewBox="24 26 202 138">
            <path d={buildSvgArc(-50, 48, 100)} fill="none" stroke="#2a1704" strokeWidth="1.4" />
            <path d={buildSvgArc(23, 48, 104)} fill="none" stroke="#b3261e" strokeWidth="5" />
            {VU_TICKS.map(([db, ang]) => {
              const major = VU_LABELED.has(db);
              const [x1, y1] = vuPolarToCartesian(ang, 100);
              const [x2, y2] = vuPolarToCartesian(ang, 100 - (major ? 9 : 5));
              const [tx, ty] = vuPolarToCartesian(ang, 113);
              return (
                <g key={db}>
                  <line
                    x1={x1.toFixed(1)}
                    y1={y1.toFixed(1)}
                    x2={x2.toFixed(1)}
                    y2={y2.toFixed(1)}
                    stroke={db > 0 ? '#b3261e' : '#2a1704'}
                    strokeWidth={major ? 1.4 : 1}
                  />
                  {major && (
                    <text
                      x={tx.toFixed(1)}
                      y={(ty + 3).toFixed(1)}
                      textAnchor="middle"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="7.2"
                      fill={db > 0 ? '#b3261e' : '#2a1704'}
                    >
                      {db > 0 ? `+${db}` : db}
                    </text>
                  )}
                </g>
              );
            })}
            <text
              x="125"
              y="112"
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
              fontSize="10"
              fontWeight="600"
              letterSpacing="1"
              fill="#2a1704"
            >
              VU
            </text>
            <line
              id="vuNeedle"
              x1="125"
              y1="152"
              x2={needleX2.toFixed(1)}
              y2={needleY2.toFixed(1)}
              stroke="#2a1704"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="125" cy="152" r="8" fill="#2a1704" />
          </svg>
        </div>

        <div className="ppm" aria-hidden="true">
          <canvas ref={ppmCanvasRef} id="ppm" />
        </div>

        <div className="vuread">
          <span>Output</span>
          <span>
            <b id="vuLufs">{lufsClean != null ? `${lufsClean.toFixed(1)} LUFS` : '-- LUFS'}</b>
            {' · '}
            <b id="vuPeak" className={peakDb != null && peakDb >= -0.3 ? 'clip' : ''}>
              {peakDb != null ? `PEAK ${peakDb.toFixed(1)} dB` : '-- dB'}
            </b>
          </span>
        </div>
      </div>}
    </section>
  );
}
