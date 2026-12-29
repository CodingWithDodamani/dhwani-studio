/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AbChoice,
  BUILTIN_EQ_PRESETS,
  CleanFxState,
  CleanMode,
  ClickMarker,
  EffectsFxState,
  EqPresetDef,
  ExportOptions,
  MuteRegion,
  StudioPage,
  TimeRegion,
  buildCleanedAudioBuffer,
  buildStudioStereoBuffers,
  computeZoomWindow,
  countActiveCreativeEffects,
  createDefaultEffectsState,
  createDefaultExportOptions,
  createDefaultFxState,
  detectRevealWord,
  encodeWav24Bit,
  generateSampleVoiceData,
} from './utils/audioEngine';
import {
  applyPeakCeiling,
  computeNoiseProfile,
  detectAndCutSilences,
  encodeMp3192,
  encodeWav16Bit,
  prepareExportChannels,
  resampleChannel,
  sliceChannelsForTrim,
} from './utils/dspPro';
import { HeaderSection, ThemeMode } from './components/HeaderSection';
import { PlayerSection, ScreenView } from './components/PlayerSection';
import { BasicPanelSection } from './components/BasicPanelSection';
import { AdvancedRackSection } from './components/AdvancedRackSection';
import { ThrowRackSection } from './components/ThrowRackSection';
import { EffectsPanelSection } from './components/EffectsPanelSection';
import { ExportPanelSection } from './components/ExportPanelSection';
import { PageBarDock } from './components/PageBarDock';
import { GuideSection } from './components/GuideSection';
import { FooterSection } from './components/FooterSection';

const STORAGE_THEME_KEY = 'dhvaniStudio.theme';
const STORAGE_SETTINGS_KEY = 'dhvaniStudio.settings.v1';
const STORAGE_PRESETS_KEY = 'dhvaniStudio.eqPresets.v1';

const LEGACY_THEME_KEY = 'awazReplica.theme';
const LEGACY_SETTINGS_KEY = 'awazReplica.settings.v1';
const LEGACY_PRESETS_KEY = 'awazReplica.eqPresets.v1';

function readStorageWithFallback(primaryKey: string, fallbackKey: string): string | null {
  return localStorage.getItem(primaryKey) ?? localStorage.getItem(fallbackKey);
}

interface HistorySnapshot {
  fx: CleanFxState;
  efx: EffectsFxState;
}

function cloneFx(fx: CleanFxState): CleanFxState {
  return {
    ...fx,
    nr: { ...fx.nr },
    click: { ...fx.click },
    deess: { ...fx.deess },
    lev: { ...fx.lev },
    room: { ...fx.room },
    hum: { ...fx.hum },
    loud: { ...fx.loud },
    eq: {
      ...fx.eq,
      gains: [...fx.eq.gains],
      proTone: { ...fx.eq.proTone },
      pb: { ...fx.eq.pb },
    },
    sat: { ...fx.sat },
    mutes: fx.mutes.map((m) => ({ ...m })),
  };
}

function cloneEfx(efx: EffectsFxState): EffectsFxState {
  return {
    rev: { ...efx.rev },
    dly: { ...efx.dly },
    char: { ...efx.char },
    choir: { ...efx.choir },
    width: { ...efx.width },
    fade: { ...efx.fade },
    pitch: { ...efx.pitch },
    tune: { ...efx.tune },
    throwFx: {
      ...efx.throwFx,
      word: efx.throwFx.word ? { ...efx.throwFx.word } : null,
    },
  };
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = readStorageWithFallback(STORAGE_THEME_KEY, LEGACY_THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage failure
    }
    return 'light';
  });

  const [page, setPage] = useState<StudioPage>('clean');
  const [lastStudioPage, setLastStudioPage] = useState<Exclude<StudioPage, 'guide'>>('clean');
  const [mode, setMode] = useState<CleanMode>('basic');
  const [screenView, setScreenView] = useState<ScreenView>('wave');
  const [abChoice, setAbChoice] = useState<AbChoice>('after');
  const [levelMatch, setLevelMatch] = useState(true);
  const [exportOpts, setExportOpts] = useState<ExportOptions>(() =>
    createDefaultExportOptions()
  );

  const [customPresets, setCustomPresets] = useState<Record<string, EqPresetDef>>(() => {
    try {
      const raw = readStorageWithFallback(STORAGE_PRESETS_KEY, LEGACY_PRESETS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {};
  });

  const [fx, setFx] = useState<CleanFxState>(() => {
    try {
      const raw = readStorageWithFallback(STORAGE_SETTINGS_KEY, LEGACY_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = createDefaultFxState();
        const savedFx = parsed.fx ?? parsed;
        return {
          ...def,
          ...savedFx,
          nr: { ...def.nr, ...savedFx.nr },
          click: { ...def.click, ...savedFx.click },
          deess: { ...def.deess, ...savedFx.deess },
          lev: { ...def.lev, ...savedFx.lev },
          room: { ...def.room, ...savedFx.room },
          hum: { ...def.hum, ...savedFx.hum },
          loud: { ...def.loud, ...savedFx.loud },
          eq: {
            ...def.eq,
            ...savedFx.eq,
            gains: Array.isArray(savedFx.eq?.gains) ? savedFx.eq.gains : def.eq.gains,
            proTone: { ...def.eq.proTone, ...savedFx.eq?.proTone },
            pb: { ...def.eq.pb, ...savedFx.eq?.pb },
          },
          sat: { ...def.sat, ...savedFx.sat },
          mutes: [],
        };
      }
    } catch {
      // ignore
    }
    return createDefaultFxState();
  });

  const [efx, setEfx] = useState<EffectsFxState>(() => {
    try {
      const raw = readStorageWithFallback(STORAGE_SETTINGS_KEY, LEGACY_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.efx) {
          const def = createDefaultEffectsState();
          return {
            rev: { ...def.rev, ...parsed.efx.rev },
            dly: { ...def.dly, ...parsed.efx.dly },
            char: { ...def.char, ...parsed.efx.char },
            choir: { ...def.choir, ...parsed.efx.choir },
            width: { ...def.width, ...parsed.efx.width },
            fade: { ...def.fade, ...parsed.efx.fade },
            pitch: { ...def.pitch, ...parsed.efx.pitch },
            tune: { ...def.tune, ...parsed.efx.tune },
            throwFx: { ...def.throwFx, ...parsed.efx.throwFx, word: null },
          };
        }
      }
    } catch {
      // ignore
    }
    return createDefaultEffectsState();
  });

  // Undo / Redo history across Clean + Effects state
  const [history, setHistory] = useState<{ stack: HistorySnapshot[]; idx: number }>(() => ({
    stack: [{ fx: cloneFx(fx), efx: cloneEfx(efx) }],
    idx: 0,
  }));

  const pushHistory = useCallback((nextFx: CleanFxState, nextEfx: EffectsFxState) => {
    setHistory((prev) => {
      const sliced = prev.stack.slice(0, prev.idx + 1);
      const nextStack = [...sliced, { fx: cloneFx(nextFx), efx: cloneEfx(nextEfx) }].slice(-40);
      return { stack: nextStack, idx: nextStack.length - 1 };
    });
  }, []);

  // Audio buffer state
  const [sampleRate, setSampleRate] = useState(24000);
  const [rawAudio, setRawAudio] = useState<Float32Array | null>(null);
  const [clicks, setClicks] = useState<ClickMarker[]>([]);
  const [fileName, setFileName] = useState('voice_sample.wav (built-in demo)');
  const [baseName, setBaseName] = useState('voice_sample');

  // Playback & Transport state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [zoomWindow, setZoomWindow] = useState<[number, number] | null>(null);
  const [trimRange, setTrimRange] = useState<[number, number] | null>(null);
  const [preCutSnapshot, setPreCutSnapshot] = useState<{
    raw: Float32Array;
    clicks: ClickMarker[];
    trimRange: [number, number] | null;
  } | null>(null);
  const [editNote, setEditNote] = useState('');
  const [isEncoding, setIsEncoding] = useState(false);
  const [manualCleanActive, setManualCleanActive] = useState(false);

  // Noise profile capture state
  const [noiseSelectActive, setNoiseSelectActive] = useState(false);
  const [noiseRegion, setNoiseRegion] = useState<TimeRegion | null>(null);
  const [customNoiseProfile, setCustomNoiseProfile] = useState<Float32Array | null>(null);

  // Accessible status toast
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg('');
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Recording & Drag-drop state
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recLevel, setRecLevel] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [statusError, setStatusError] = useState('');

  // Custom preset input & save note
  const [presetNameInput, setPresetNameInput] = useState('');
  const [saveStatusNote, setSaveStatusNote] = useState('');

  // Load deterministic sample voice + auto-detect reveal word on mount
  useEffect(() => {
    const sample = generateSampleVoiceData(24000, 27.6);
    setSampleRate(24000);
    setRawAudio(sample.raw);
    setClicks(sample.clicks);
    const word = detectRevealWord(sample.raw, 24000);
    setEfx((prev) => ({
      ...prev,
      throwFx: { ...prev.throwFx, word },
    }));
  }, []);

  // Sync theme, mode, page, and fxoff attributes on <html>
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    document.documentElement.dataset.page = page;
  }, [mode, page]);

  useEffect(() => {
    document.documentElement.classList.toggle('fxoff', !fx.master || abChoice === 'before');
  }, [fx.master, abChoice]);

  // Keyboard Tab focus outline helper
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') document.documentElement.classList.add('kbdnav');
    };
    const onPtr = () => document.documentElement.classList.remove('kbdnav');
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPtr, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPtr, true);
    };
  }, []);

  const duration = useMemo(
    () => (rawAudio && sampleRate > 0 ? rawAudio.length / sampleRate : 0),
    [rawAudio, sampleRate]
  );

  const cleanAudio = useMemo(() => {
    if (!rawAudio) return null;
    return buildCleanedAudioBuffer(rawAudio, sampleRate, fx, clicks, customNoiseProfile);
  }, [rawAudio, sampleRate, fx, clicks, customNoiseProfile]);

  const includeThrowFx = page === 'clean' && mode === 'fx';

  const stereoResult = useMemo(() => {
    if (!rawAudio || !cleanAudio) return null;
    return buildStudioStereoBuffers(rawAudio, cleanAudio, sampleRate, efx, includeThrowFx);
  }, [rawAudio, cleanAudio, sampleRate, efx, includeThrowFx]);

  const processedAudio = stereoResult?.left ?? null;
  const processedRight = stereoResult?.isStereo ? stereoResult.right : null;
  const isStereoOutput = !!(stereoResult?.isStereo && processedRight);

  const trimStartSec = trimRange ? Math.max(0, Math.min(duration - 0.1, trimRange[0])) : 0;
  const trimEndSec = trimRange ? Math.max(trimStartSec + 0.1, Math.min(duration, trimRange[1])) : duration;
  const exportedDuration = Math.max(0, trimEndSec - trimStartSec);
  const exportedSampleCount = Math.max(0, Math.round(exportedDuration * sampleRate));

  const hearingProcessed = fx.master && abChoice === 'after';

  const { lufsClean, peakDb } = useMemo(() => {
    const buf = hearingProcessed && processedAudio ? processedAudio : rawAudio;
    if (!buf || buf.length === 0) return { lufsClean: null, peakDb: null };
    let peak = 0;
    let sumSq = 0;
    const step = Math.max(1, Math.floor(buf.length / 8000));
    let n = 0;
    for (let i = 0; i < buf.length; i += step) {
      const v = buf[i];
      const abs = v < 0 ? -v : v;
      if (abs > peak) peak = abs;
      sumSq += v * v;
      n++;
    }
    const computedPeak = 20 * Math.log10(peak + 1e-12);
    const computedLufs = hearingProcessed
      ? fx.loud.target - 0.3
      : -0.691 + 10 * Math.log10(sumSq / Math.max(1, n) + 1e-12);
    return { lufsClean: computedLufs, peakDb: computedPeak };
  }, [rawAudio, processedAudio, hearingProcessed, fx.loud.target]);

  const presetsList = useMemo(() => {
    const list: Array<{ key: string; preset: EqPresetDef }> = [];
    for (const [k, v] of Object.entries(BUILTIN_EQ_PRESETS)) {
      list.push({ key: k, preset: v });
    }
    for (const [k, v] of Object.entries(customPresets)) {
      list.push({ key: `c:${k}`, preset: { ...v, name: `★ ${v.name}` } });
    }
    return list;
  }, [customPresets]);

  // Web Audio playback engine with fallback clock
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const playStartPerfRef = useRef<number>(0);
  const playStartOffsetRef = useRef<number>(0);

  const stopAudioSource = useCallback(() => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
  }, []);

  const startAudioSourceAt = useCallback(
    (offsetSec: number) => {
      stopAudioSource();
      const buf = hearingProcessed && processedAudio ? processedAudio : rawAudio;
      if (!buf || duration <= 0) return;

      playStartPerfRef.current = performance.now();
      playStartOffsetRef.current = offsetSec;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const useStereo = hearingProcessed && isStereoOutput && processedRight;
        const audioBuf = ctx.createBuffer(useStereo ? 2 : 1, buf.length, sampleRate);
        audioBuf.getChannelData(0).set(buf);
        if (useStereo && processedRight) {
          audioBuf.getChannelData(1).set(processedRight);
        }
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.loop = isLooping;
        if (trimRange) {
          src.loopStart = trimStartSec;
          src.loopEnd = trimEndSec;
        }
        if (!analyserRef.current) {
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 2048;
          analyser.smoothingTimeConstant = 0.72;
          analyser.minDecibels = -85;
          analyser.maxDecibels = -12;
          analyserRef.current = analyser;
        }
        const gainNode = ctx.createGain();
        // Optional loudness match when listening to Before so louder doesn't trick the ear
        gainNode.gain.value = !hearingProcessed && levelMatch ? 1.15 : 1;
        src.connect(gainNode);
        gainNode.connect(analyserRef.current);
        analyserRef.current.connect(ctx.destination);
        const startPos = Math.max(trimStartSec, Math.min(Math.max(trimStartSec, trimEndSec - 0.01), offsetSec));
        playStartOffsetRef.current = startPos;
        if (trimRange && !isLooping) {
          src.start(0, startPos, Math.max(0.01, trimEndSec - startPos));
        } else {
          src.start(0, startPos);
        }
        sourceNodeRef.current = src;
      } catch {
        // Fallback purely to visual clock if audio hardware is unavailable
      }
    },
    [
      processedAudio,
      processedRight,
      isStereoOutput,
      rawAudio,
      duration,
      trimRange,
      trimStartSec,
      trimEndSec,
      hearingProcessed,
      levelMatch,
      isLooping,
      sampleRate,
      stopAudioSource,
    ]
  );

  useEffect(() => {
    if (isPlaying) {
      startAudioSourceAt(currentTime);
    } else {
      stopAudioSource();
    }
    return () => stopAudioSource();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, hearingProcessed, processedAudio, processedRight, levelMatch, isLooping, trimStartSec, trimEndSec]);

  useEffect(() => {
    if (!isPlaying || duration <= 0) return;
    let rafId = 0;
    const playEnd = trimRange ? trimEndSec : duration;
    const playStart = trimRange ? trimStartSec : 0;
    const span = Math.max(0.05, playEnd - playStart);

    const tick = () => {
      const elapsed = (performance.now() - playStartPerfRef.current) / 1000;
      let nextPos = playStartOffsetRef.current + elapsed;
      if (nextPos >= playEnd) {
        if (isLooping) {
          nextPos = playStart + ((nextPos - playStart) % span);
          playStartPerfRef.current = performance.now();
          playStartOffsetRef.current = nextPos;
        } else {
          setCurrentTime(playStart);
          setIsPlaying(false);
          return;
        }
      }
      setCurrentTime(nextPos);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isLooping, duration, trimRange, trimStartSec, trimEndSec]);

  const handleTogglePlay = useCallback(() => {
    if (!rawAudio) return;
    if (!isPlaying && trimRange && (currentTime < trimStartSec || currentTime >= trimEndSec - 0.02)) {
      setCurrentTime(trimStartSec);
    }
    setIsPlaying((prev) => !prev);
  }, [rawAudio, isPlaying, trimRange, currentTime, trimStartSec, trimEndSec]);

  const handleStop = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    stopAudioSource();
  }, [stopAudioSource]);

  const handleSeek = useCallback(
    (timeSec: number) => {
      const clamped = Math.max(0, Math.min(duration, timeSec));
      setCurrentTime(clamped);
      playStartOffsetRef.current = clamped;
      playStartPerfRef.current = performance.now();
      if (isPlaying) {
        startAudioSourceAt(clamped);
      }
    },
    [duration, isPlaying, startAudioSourceAt]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.idx <= 0) return prev;
      const nextIdx = prev.idx - 1;
      const snap = prev.stack[nextIdx];
      setFx(cloneFx(snap.fx));
      setEfx(cloneEfx(snap.efx));
      return { ...prev, idx: nextIdx };
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.idx >= prev.stack.length - 1) return prev;
      const nextIdx = prev.idx + 1;
      const snap = prev.stack[nextIdx];
      setFx(cloneFx(snap.fx));
      setEfx(cloneEfx(snap.efx));
      return { ...prev, idx: nextIdx };
    });
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inputType = (e.target as HTMLInputElement | null)?.type;
      const isTextField = tag === 'INPUT' && inputType !== 'range';
      if (isTextField || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' && tag !== 'BUTTON') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        setFx((prev) => {
          const next = { ...prev, master: !prev.master };
          pushHistory(next, efx);
          return next;
        });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        setZoomWindow((prev) => computeZoomWindow(prev, duration, 2, currentTime));
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setZoomWindow((prev) => computeZoomWindow(prev, duration, 0.5, currentTime));
      } else if (e.key === '0') {
        e.preventDefault();
        setZoomWindow(null);
      } else if (e.key === 'Escape' && (manualCleanActive || noiseSelectActive)) {
        setManualCleanActive(false);
        setNoiseSelectActive(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleTogglePlay,
    handleUndo,
    handleRedo,
    pushHistory,
    efx,
    duration,
    currentTime,
    manualCleanActive,
    noiseSelectActive,
  ]);

  const handleFileOpen = useCallback(async (file: File) => {
    setStatusError('');
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) throw new Error('Web Audio API unavailable');
      const ctx = audioCtxRef.current || new AudioCtx();
      audioCtxRef.current = ctx;
      const arrBuf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrBuf);
      const ch0 = decoded.getChannelData(0);
      const mono = new Float32Array(ch0.length);
      if (decoded.numberOfChannels > 1) {
        const ch1 = decoded.getChannelData(1);
        for (let i = 0; i < ch0.length; i++) {
          mono[i] = (ch0[i] + ch1[i]) * 0.5;
        }
      } else {
        mono.set(ch0);
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setZoomWindow(null);
      setTrimRange(null);
      setPreCutSnapshot(null);
      setNoiseSelectActive(false);
      setNoiseRegion(null);
      setCustomNoiseProfile(null);
      setEditNote('');
      setSampleRate(decoded.sampleRate);
      setRawAudio(mono);
      setClicks([]);
      setFileName(file.name);
      setBaseName(file.name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_'));
      const word = detectRevealWord(mono, decoded.sampleRate);
      setEfx((prev) => ({ ...prev, throwFx: { ...prev.throwFx, word } }));
    } catch {
      setStatusError('Could not decode file. Please try WAV, MP3, M4A, or MP4.');
    }
  }, []);

  const handleCutSilences = useCallback(() => {
    if (!rawAudio) return;
    const res = detectAndCutSilences(rawAudio, sampleRate, {
      minPauseSec: 0.45,
      padSec: 0.1,
      fadeSec: 0.012,
    });
    if (res.removedCount === 0) {
      setEditNote('No long pauses found to cut.');
      return;
    }
    setPreCutSnapshot({ raw: rawAudio, clicks, trimRange });
    setIsPlaying(false);
    setCurrentTime(0);
    setZoomWindow(null);
    setTrimRange(null);
    setNoiseSelectActive(false);
    setNoiseRegion(null);
    setCustomNoiseProfile(null);
    setClicks([]);
    setRawAudio(res.audio);
    const word = detectRevealWord(res.audio, sampleRate);
    setEfx((prev) => ({ ...prev, throwFx: { ...prev.throwFx, word } }));
    setEditNote(
      `Removed ${res.removedCount} pause${res.removedCount === 1 ? '' : 's'} · saved ${res.savedSec.toFixed(1)}s`
    );
  }, [rawAudio, sampleRate, clicks, trimRange]);

  const handleUndoCut = useCallback(() => {
    if (!preCutSnapshot) return;
    setIsPlaying(false);
    setCurrentTime(0);
    setZoomWindow(null);
    setRawAudio(preCutSnapshot.raw);
    setClicks(preCutSnapshot.clicks);
    setTrimRange(preCutSnapshot.trimRange);
    const word = detectRevealWord(preCutSnapshot.raw, sampleRate);
    setEfx((prev) => ({ ...prev, throwFx: { ...prev.throwFx, word } }));
    setPreCutSnapshot(null);
    setEditNote('Restored original uncut audio.');
  }, [preCutSnapshot, sampleRate]);

  const handleResetTrim = useCallback(() => {
    setTrimRange(null);
    setEditNote('');
  }, []);

  const recorderRef = useRef<{
    stream: MediaStream;
    recorder: MediaRecorder;
    chunks: Blob[];
    timer: number;
  } | null>(null);

  const handleToggleRecord = useCallback(async () => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.recorder.stop();
      window.clearInterval(recorderRef.current.timer);
      setIsRecording(false);
      return;
    }

    setStatusError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const file = new File([blob], 'mic_recording.webm', { type: blob.type });
        await handleFileOpen(file);
        recorderRef.current = null;
      };
      const startMs = performance.now();
      const timer = window.setInterval(() => {
        setRecSeconds((performance.now() - startMs) / 1000);
        setRecLevel(0.25 + Math.random() * 0.5);
      }, 80);
      recorder.start();
      recorderRef.current = { stream, recorder, chunks, timer };
      setRecSeconds(0);
      setIsRecording(true);
    } catch {
      setStatusError('Microphone permission denied or unavailable.');
    }
  }, [isRecording, handleFileOpen]);

  const matchPresetKey = useCallback(
    (gains: number[], lowcut: boolean): string => {
      for (const { key, preset } of presetsList) {
        if (
          preset.lowcut === lowcut &&
          preset.gains.every((g, i) => Math.abs(g - gains[i]) < 0.01)
        ) {
          return key;
        }
      }
      return 'custom';
    },
    [presetsList]
  );

  const handleSelectPreset = (key: string) => {
    const found = presetsList.find((p) => p.key === key);
    if (!found) return;
    setFx((prev) => {
      const next: CleanFxState = {
        ...prev,
        eq: {
          ...prev.eq,
          preset: key,
          gains: [...found.preset.gains],
          lowcut: found.preset.lowcut,
          warmth: 0,
          clarity: 0,
          air: 0,
        },
      };
      pushHistory(next, efx);
      return next;
    });
  };

  const handleStepPreset = (dir: -1 | 1) => {
    const curIdx = Math.max(
      0,
      presetsList.findIndex((p) => p.key === fx.eq.preset)
    );
    const nextIdx = (curIdx + dir + presetsList.length) % presetsList.length;
    handleSelectPreset(presetsList[nextIdx].key);
  };

  const handleUpdateEffects = (
    updater: (prev: EffectsFxState) => EffectsFxState,
    commit = false
  ) => {
    setEfx((prev) => {
      const next = updater(prev);
      if (commit) pushHistory(fx, next);
      return next;
    });
  };

  const handleSaveSettings = () => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify({ fx, efx }));
    } catch {
      // ignore
    }
    setSaveStatusNote('Settings saved in this browser.');
    showToast('Settings saved');
  };

  const handleResetDefaults = () => {
    const defFx = createDefaultFxState();
    const defEfx = createDefaultEffectsState();
    if (rawAudio) {
      defEfx.throwFx.word = detectRevealWord(rawAudio, sampleRate);
    }
    setFx(defFx);
    setEfx(defEfx);
    setNoiseSelectActive(false);
    setNoiseRegion(null);
    setCustomNoiseProfile(null);
    pushHistory(defFx, defEfx);
    try {
      localStorage.removeItem(STORAGE_SETTINGS_KEY);
    } catch {
      // ignore
    }
    setSaveStatusNote('Reset to factory defaults.');
    showToast('Reset to defaults');
  };

  const handleResetAllEffects = () => {
    const reset = createDefaultEffectsState();
    reset.throwFx = efx.throwFx;
    setEfx(reset);
    pushHistory(fx, reset);
    showToast('All effects turned off');
  };

  const handleCaptureNoiseRegion = useCallback(
    (region: TimeRegion) => {
      if (!rawAudio) return;
      const profile = computeNoiseProfile(rawAudio, region.start, region.end, sampleRate);
      if (!profile) {
        showToast('Select a slightly longer pause');
        return;
      }
      setNoiseRegion(region);
      setCustomNoiseProfile(profile);
      setNoiseSelectActive(false);
      setFx((prev) => {
        const next: CleanFxState = {
          ...prev,
          nr: { ...prev.nr, on: true, mode: 'profile' },
        };
        pushHistory(next, efx);
        return next;
      });
      showToast('Noise profile captured');
    },
    [rawAudio, sampleRate, efx, pushHistory, showToast]
  );

  const downloadFilename = `${baseName}-DhvaniStudio.${exportOpts.format === 'mp3' ? 'mp3' : 'wav'}`;
  const downloadLabel = isEncoding
    ? 'encoding mp3…'
    : exportOpts.format === 'mp3'
    ? 'download mp3'
    : 'download wav';

  const handleDownloadWav = () => {
    const leftBuf = hearingProcessed && processedAudio ? processedAudio : rawAudio;
    if (!leftBuf || isEncoding) return;
    const rightBuf = hearingProcessed && isStereoOutput ? processedRight : null;
    const trimmed = sliceChannelsForTrim(leftBuf, rightBuf, sampleRate, trimRange);
    const routed = prepareExportChannels(
      trimmed[0],
      trimmed.length > 1 ? trimmed[1] : null,
      exportOpts.channels
    );
    const resampled =
      sampleRate !== exportOpts.sampleRate
        ? routed.map((ch) => resampleChannel(ch, sampleRate, exportOpts.sampleRate))
        : routed;
    const limited = applyPeakCeiling(resampled, exportOpts.peakCeilingDb);

    if (exportOpts.format === 'mp3') {
      setIsEncoding(true);
      window.setTimeout(() => {
        try {
          const mp3Bytes = encodeMp3192(limited, exportOpts.sampleRate, 192);
          const blob = new Blob([mp3Bytes.buffer as ArrayBuffer], { type: 'audio/mpeg' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = downloadFilename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        } finally {
          setIsEncoding(false);
        }
      }, 16);
      return;
    }

    const wavBytes =
      exportOpts.bitDepth === 16
        ? encodeWav16Bit(limited, exportOpts.sampleRate)
        : encodeWav24Bit(limited, exportOpts.sampleRate);
    const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div
      className="wrap"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const f = e.dataTransfer.files?.[0];
        if (f) handleFileOpen(f);
      }}
    >
      <HeaderSection
        page={page}
        mode={mode}
        onModeChange={(nextMode) => setMode(nextMode)}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onToggleGuide={() => {
          if (page === 'guide') {
            setPage(lastStudioPage);
          } else {
            setLastStudioPage(page);
            setPage('guide');
          }
        }}
      />

      {page === 'guide' ? (
        <GuideSection onOpenUnit={() => setPage(lastStudioPage)} />
      ) : (
        <main className="studio-main">
          <PlayerSection
            page={page}
            mode={mode}
            fx={fx}
            rawAudio={rawAudio}
            processedAudio={processedAudio}
            clicks={clicks}
            sampleRate={sampleRate}
            duration={duration}
            currentTime={currentTime}
            isPlaying={isPlaying}
            isLooping={isLooping}
            isRecording={isRecording}
            recSeconds={recSeconds}
            recLevel={recLevel}
            manualCleanActive={manualCleanActive}
            screenView={screenView}
            analyserRef={analyserRef}
            zoomWindow={zoomWindow}
            trimRange={trimRange}
            hasPreCut={!!preCutSnapshot}
            editNote={editNote}
            abChoice={abChoice}
            levelMatch={levelMatch}
            revealWord={efx.throwFx.word}
            compactMode={page === 'export'}
            noiseSelectActive={noiseSelectActive}
            noiseRegion={noiseRegion}
            onCaptureNoiseRegion={handleCaptureNoiseRegion}
            onTrimChange={setTrimRange}
            onResetTrim={handleResetTrim}
            onCutSilences={handleCutSilences}
            onUndoCut={handleUndoCut}
            canUndo={history.idx > 0}
            canRedo={history.idx < history.stack.length - 1}
            fileName={fileName}
            lufsClean={lufsClean}
            peakDb={peakDb}
            isDraggingFile={isDraggingFile}
            statusError={statusError}
            onScreenViewChange={setScreenView}
            onZoomIn={() =>
              setZoomWindow((prev) => computeZoomWindow(prev, duration, 2, currentTime))
            }
            onZoomOut={() =>
              setZoomWindow((prev) => computeZoomWindow(prev, duration, 0.5, currentTime))
            }
            onZoomFit={() => setZoomWindow(null)}
            onZoomPan={(s, e) => setZoomWindow([s, e])}
            onSeek={handleSeek}
            onTogglePlay={handleTogglePlay}
            onStop={handleStop}
            onToggleLoop={() => setIsLooping((p) => !p)}
            onToggleMaster={() =>
              setFx((prev) => {
                const next = { ...prev, master: !prev.master };
                pushHistory(next, efx);
                return next;
              })
            }
            onUndo={handleUndo}
            onRedo={handleRedo}
            onToggleManualClean={() =>
              setManualCleanActive((p) => {
                if (!p) setNoiseSelectActive(false);
                return !p;
              })
            }
            onToggleRecord={handleToggleRecord}
            onFileOpen={handleFileOpen}
            onAddMuteRegion={(region: MuteRegion) =>
              setFx((prev) => {
                const next = { ...prev, mutes: [...prev.mutes, region] };
                pushHistory(next, efx);
                return next;
              })
            }
            onRemoveMuteRegion={(idx: number) =>
              setFx((prev) => {
                const next = { ...prev, mutes: prev.mutes.filter((_, i) => i !== idx) };
                pushHistory(next, efx);
                return next;
              })
            }
            onSetRevealWord={(region: TimeRegion) =>
              handleUpdateEffects((prev) => ({
                ...prev,
                throwFx: { ...prev.throwFx, word: region },
              }), true)
            }
            onAbChange={setAbChoice}
            onToggleLevelMatch={() => setLevelMatch((p) => !p)}
          />

          {page === 'clean' && mode === 'basic' && (
            <BasicPanelSection
              fx={fx}
              presetsList={presetsList}
              downloadFilename={downloadFilename}
              downloadLabel={downloadLabel}
              isEncoding={isEncoding}
              hasAudio={!!rawAudio}
              onToggleFxFlag={(key) =>
                setFx((prev) => {
                  const next = cloneFx(prev);
                  next[key].on = !next[key].on;
                  pushHistory(next, efx);
                  return next;
                })
              }
              onNoiseStrengthChange={(val) =>
                setFx((prev) => ({ ...prev, nr: { ...prev.nr, str: val } }))
              }
              onNoiseStrengthCommit={() => pushHistory(fx, efx)}
              onSelectPreset={handleSelectPreset}
              onStepPreset={handleStepPreset}
              onSelectLoudness={(target) =>
                setFx((prev) => {
                  const next = { ...prev, loud: { target } };
                  pushHistory(next, efx);
                  return next;
                })
              }
              onDownloadWav={handleDownloadWav}
            />
          )}

          {page === 'clean' && mode === 'advanced' && (
            <AdvancedRackSection
              fx={fx}
              presetsList={presetsList}
              rawAudio={rawAudio}
              cleanAudio={cleanAudio}
              sampleRate={sampleRate}
              noiseSelectActive={noiseSelectActive}
              noiseRegion={noiseRegion}
              hasCustomProfile={!!customNoiseProfile}
              presetNameInput={presetNameInput}
              saveStatusNote={saveStatusNote}
              downloadFilename={downloadFilename}
              downloadLabel={downloadLabel}
              isEncoding={isEncoding}
              hasAudio={!!rawAudio}
              onPresetNameInputChange={setPresetNameInput}
              onToggleFxFlag={(key) =>
                setFx((prev) => {
                  const next = cloneFx(prev);
                  next[key].on = !next[key].on;
                  pushHistory(next, efx);
                  return next;
                })
              }
              onNoiseModeChange={(nextMode) =>
                setFx((prev) => {
                  const next = cloneFx(prev);
                  next.nr.mode = nextMode;
                  pushHistory(next, efx);
                  return next;
                })
              }
              onToggleNoiseSelect={() =>
                setNoiseSelectActive((p) => {
                  const next = !p;
                  if (next) {
                    setManualCleanActive(false);
                    showToast('Drag over a quiet pause on the waveform');
                  }
                  return next;
                })
              }
              onClearNoiseProfile={() => {
                setNoiseRegion(null);
                setCustomNoiseProfile(null);
                setNoiseSelectActive(false);
                setFx((prev) => {
                  const next = cloneFx(prev);
                  next.nr.mode = 'auto';
                  pushHistory(next, efx);
                  return next;
                });
                showToast('Noise profile cleared');
              }}
              onToggleProTone={() =>
                setFx((prev) => {
                  const next = cloneFx(prev);
                  next.eq.proTone.on = !next.eq.proTone.on;
                  pushHistory(next, efx);
                  return next;
                })
              }
              onTogglePb={() =>
                setFx((prev) => {
                  const next = cloneFx(prev);
                  next.eq.pb.on = !next.eq.pb.on;
                  pushHistory(next, efx);
                  return next;
                })
              }
              onKnobChange={(field, val) =>
                setFx((prev) => {
                  const next = cloneFx(prev);
                  if (field === 'str') next.nr.str = val;
                  else if (field === 'sens') next.click.sens = val;
                  else if (field === 'room') next.room.amt = val;
                  else if (field === 'warmth') next.eq.warmth = val;
                  else if (field === 'clarity') next.eq.clarity = val;
                  else if (field === 'air') next.eq.air = val;
                  else if (field === 'proTone') next.eq.proTone.amt = val;
                  else if (field === 'sat') next.sat.amt = val;
                  else if (field === 'pbFreq') next.eq.pb.freq = val;
                  else if (field === 'pbGain') next.eq.pb.gain = val;
                  else if (field === 'pbQ') next.eq.pb.q = val;
                  return next;
                })
              }
              onKnobCommit={() => pushHistory(fx, efx)}
              onClickSizeChange={(size) =>
                setFx((prev) => {
                  const next = { ...prev, click: { ...prev.click, size } };
                  pushHistory(next, efx);
                  return next;
                })
              }
              onHumHzChange={(hz) =>
                setFx((prev) => {
                  const next = { ...prev, hum: { on: true, hz } };
                  pushHistory(next, efx);
                  return next;
                })
              }
              onSelectLoudness={(target) =>
                setFx((prev) => {
                  const next = { ...prev, loud: { target } };
                  pushHistory(next, efx);
                  return next;
                })
              }
              onSelectPreset={handleSelectPreset}
              onStepPreset={handleStepPreset}
              onToggleLowCut={() =>
                setFx((prev) => {
                  const lowcut = !prev.eq.lowcut;
                  const preset = matchPresetKey(prev.eq.gains, lowcut);
                  const next = { ...prev, eq: { ...prev.eq, lowcut, preset } };
                  pushHistory(next, efx);
                  return next;
                })
              }
              onBandChange={(bandIdx, db) =>
                setFx((prev) => {
                  const gains = [...prev.eq.gains];
                  gains[bandIdx] = db;
                  const preset = matchPresetKey(gains, prev.eq.lowcut);
                  return { ...prev, eq: { ...prev.eq, gains, preset } };
                })
              }
              onBandCommit={() => pushHistory(fx, efx)}
              onFlattenEq={() =>
                setFx((prev) => {
                  const gains = prev.eq.gains.map(() => 0);
                  const preset = matchPresetKey(gains, false);
                  const next: CleanFxState = {
                    ...prev,
                    eq: {
                      ...prev.eq,
                      gains,
                      lowcut: false,
                      warmth: 0,
                      clarity: 0,
                      air: 0,
                      preset,
                    },
                  };
                  pushHistory(next, efx);
                  return next;
                })
              }
              onSavePreset={() => {
                const name = presetNameInput.trim();
                if (!name) return;
                const nextMap = {
                  ...customPresets,
                  [name]: {
                    id: `c:${name}`,
                    name,
                    gains: [...fx.eq.gains],
                    lowcut: fx.eq.lowcut,
                  },
                };
                setCustomPresets(nextMap);
                try {
                  localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(nextMap));
                } catch {
                  // ignore
                }
                setPresetNameInput('');
                setFx((prev) => ({
                  ...prev,
                  eq: { ...prev.eq, preset: `c:${name}` },
                }));
              }}
              onDeletePreset={() => {
                if (!fx.eq.preset.startsWith('c:')) return;
                const key = fx.eq.preset.slice(2);
                const nextMap = { ...customPresets };
                delete nextMap[key];
                setCustomPresets(nextMap);
                try {
                  localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(nextMap));
                } catch {
                  // ignore
                }
                handleSelectPreset('natural');
              }}
              onDownloadWav={handleDownloadWav}
              onSaveSettings={handleSaveSettings}
              onResetDefaults={handleResetDefaults}
              onNotify={showToast}
            />
          )}

          {page === 'clean' && mode === 'fx' && (
            <ThrowRackSection
              efx={efx}
              downloadFilename={downloadFilename}
              downloadLabel={downloadLabel}
              isEncoding={isEncoding}
              hasAudio={!!rawAudio}
              onUpdate={handleUpdateEffects}
              onRedetectWord={() => {
                if (!rawAudio) return;
                const word = detectRevealWord(rawAudio, sampleRate);
                handleUpdateEffects((prev) => ({ ...prev, throwFx: { ...prev.throwFx, word } }), true);
              }}
              onJumpBeforeWord={() => {
                const word = efx.throwFx.word;
                if (!word) return;
                handleSeek(Math.max(0, word.start - 2));
                setIsPlaying(true);
              }}
              onZoomWord={() => {
                const word = efx.throwFx.word;
                if (!word) return;
                const pad = 1.2;
                setZoomWindow([Math.max(0, word.start - pad), Math.min(duration, word.end + pad)]);
              }}
              onDownloadWav={handleDownloadWav}
            />
          )}

          {page === 'effects' && (
            <EffectsPanelSection
              efx={efx}
              isPlaying={isPlaying}
              onUpdate={handleUpdateEffects}
              onNotify={showToast}
            />
          )}

          {page === 'export' && (
            <ExportPanelSection
              fx={fx}
              efx={efx}
              exportOpts={exportOpts}
              duration={exportedDuration}
              sampleRate={sampleRate}
              sampleCount={exportedSampleCount}
              isTrimmed={!!trimRange}
              isEncoding={isEncoding}
              lufs={lufsClean}
              peakDb={peakDb}
              downloadFilename={downloadFilename}
              hasAudio={!!rawAudio}
              onExportOptsChange={(patch) =>
                setExportOpts((prev) => ({ ...prev, ...patch }))
              }
              onSelectLoudness={(target) =>
                setFx((prev) => {
                  const next = { ...prev, loud: { target } };
                  pushHistory(next, efx);
                  return next;
                })
              }
              onDownload={handleDownloadWav}
            />
          )}
        </main>
      )}

      <FooterSection />

      {toastMsg && (
        <div className="status-toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}

      {page !== 'guide' && (
        <PageBarDock
          activePage={page}
          activeEffectsCount={countActiveCreativeEffects(efx)}
          onSelectPage={(nextPage) => {
            setLastStudioPage(nextPage);
            setPage(nextPage);
          }}
          onResetAllEffects={handleResetAllEffects}
          onSaveSettings={handleSaveSettings}
          onResetDefaults={handleResetDefaults}
        />
      )}
    </div>
  );
}
