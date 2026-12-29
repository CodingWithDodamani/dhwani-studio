/**
 * SECTION: Advanced Clean Console (Folder-Tabbed: Cleanup · Tone · EQ)
 * Features compact above-the-fold folder tabs,
 * illuminated ON push-cap switches, Noise Auto/Profile + Select drag trigger,
 * shared PresetStepper, live before/after EQ spectrum curve, and 10-band / Parametric EQ.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  CleanFxState,
  EQ_BANDS_HZ,
  EqPresetDef,
  NoiseMode,
  TimeRegion,
  computeEffectiveEqGains,
  eqCanvasYToDb,
  eqFreqToNormX,
  evaluateEqCurveDb,
  findNearestEqBand,
  formatTime,
} from '../utils/audioEngine';
import { PresetStepper } from './PresetStepper';
import { RotaryKnob } from './RotaryKnob';

export type AdvTabId = 'cleanup' | 'tone' | 'eq';

interface AdvancedRackSectionProps {
  fx: CleanFxState;
  presetsList: Array<{ key: string; preset: EqPresetDef }>;
  rawAudio: Float32Array | null;
  cleanAudio: Float32Array | null;
  sampleRate: number;
  noiseSelectActive: boolean;
  noiseRegion: TimeRegion | null;
  hasCustomProfile: boolean;
  presetNameInput: string;
  saveStatusNote: string;
  downloadFilename: string;
  downloadLabel: string;
  isEncoding: boolean;
  hasAudio: boolean;
  onPresetNameInputChange: (val: string) => void;
  onToggleFxFlag: (key: 'nr' | 'click' | 'deess' | 'lev' | 'room' | 'hum' | 'eq' | 'sat') => void;
  onNoiseModeChange: (mode: NoiseMode) => void;
  onToggleNoiseSelect: () => void;
  onClearNoiseProfile: () => void;
  onToggleProTone: () => void;
  onTogglePb: () => void;
  onKnobChange: (
    field:
      | 'str'
      | 'sens'
      | 'room'
      | 'warmth'
      | 'clarity'
      | 'air'
      | 'proTone'
      | 'sat'
      | 'pbFreq'
      | 'pbGain'
      | 'pbQ',
    val: number
  ) => void;
  onKnobCommit: () => void;
  onClickSizeChange: (size: 'small' | 'large') => void;
  onHumHzChange: (hz: 50 | 60) => void;
  onSelectLoudness: (target: -14 | -16) => void;
  onSelectPreset: (key: string) => void;
  onStepPreset: (dir: -1 | 1) => void;
  onToggleLowCut: () => void;
  onBandChange: (bandIdx: number, db: number) => void;
  onBandCommit: () => void;
  onFlattenEq: () => void;
  onSavePreset: () => void;
  onDeletePreset: () => void;
  onDownloadWav: () => void;
  onSaveSettings: () => void;
  onResetDefaults: () => void;
  onNotify: (msg: string) => void;
}

export function AdvancedRackSection({
  fx,
  presetsList,
  rawAudio,
  cleanAudio,
  sampleRate,
  noiseSelectActive,
  noiseRegion,
  hasCustomProfile,
  presetNameInput,
  saveStatusNote,
  onPresetNameInputChange,
  onToggleFxFlag,
  onNoiseModeChange,
  onToggleNoiseSelect,
  onClearNoiseProfile,
  onToggleProTone,
  onTogglePb,
  onKnobChange,
  onKnobCommit,
  onClickSizeChange,
  onHumHzChange,
  onSelectPreset,
  onStepPreset,
  onToggleLowCut,
  onBandChange,
  onBandCommit,
  onFlattenEq,
  onSavePreset,
  onDeletePreset,
  onNotify,
}: AdvancedRackSectionProps) {
  const [tab, setTab] = useState<AdvTabId>('cleanup');
  const [eqView, setEqView] = useState<'graphic' | 'parametric'>('graphic');
  const [dragBandIdx, setDragBandIdx] = useState<number | null>(null);
  const eqCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const eqLcdCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragBandRef = useRef<number | null>(null);

  const activeIdx = Math.max(
    0,
    presetsList.findIndex((item) => item.key === fx.eq.preset)
  );
  const currentPreset = presetsList[activeIdx]?.preset;
  const presetName =
    fx.eq.preset === 'custom' ? 'Custom' : (currentPreset?.name ?? 'Natural');
  const presetCounter =
    fx.eq.preset === 'custom'
      ? 'CUSTOM'
      : `${String(activeIdx + 1).padStart(2, '0')}/${String(presetsList.length).padStart(2, '0')}`;

  const pbHzDisplay = Math.round(20 * Math.pow(1000, fx.eq.pb.freq / 1000));
  const warnSwitchOn = () => onNotify('Switch on first');

  useEffect(() => {
    if (tab !== 'tone') return;
    const canvas = eqCanvasRef.current;
    if (!canvas) return;

    const draw = () => {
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

      const xOfFreq = (hz: number) => (Math.log(hz / 20) / Math.log(20000 / 20)) * w;
      const yOfDb = (db: number) => h / 2 - (db / 15) * (h / 2 - 6);

      ctx.strokeStyle = '#262626';
      ctx.lineWidth = 1;
      for (const db of [-12, -6, 0, 6, 12]) {
        const y = Math.round(yOfDb(db)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (const hz of EQ_BANDS_HZ) {
        const x = Math.round(xOfFreq(hz)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      if (rawAudio && sampleRate > 0) {
        const drawSpectrumOutline = (isAfter: boolean, fill: string, stroke: string) => {
          const steps = 64;
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let i = 0; i <= steps; i++) {
            const frac = i / steps;
            const hz = 20 * Math.pow(1000, frac);
            const speechShape =
              -0.45 * Math.pow(Math.log2(hz / 280), 2) +
              0.18 * Math.sin(frac * Math.PI * 5) +
              (isAfter && fx.eq.on
                ? evaluateEqCurveDb(computeEffectiveEqGains(fx.eq), fx.eq.lowcut, hz) * 0.045
                : 0);
            const yNorm = Math.max(0.08, Math.min(0.88, 0.72 + speechShape * 0.4));
            const y = h - yNorm * (h - 6);
            ctx.lineTo(frac * w, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        };

        drawSpectrumOutline(false, 'rgba(120,120,120,0.18)', 'rgba(150,150,150,0.45)');
        if (cleanAudio) {
          drawSpectrumOutline(true, 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0.45)');
        }
      }

      const eff = computeEffectiveEqGains(fx.eq);
      ctx.beginPath();
      const curveSteps = 120;
      for (let i = 0; i <= curveSteps; i++) {
        const frac = i / curveSteps;
        const hz = 20 * Math.pow(1000, frac);
        const db = fx.eq.on ? evaluateEqCurveDb(eff, fx.eq.lowcut, hz) : 0;
        const x = frac * w;
        const y = yOfDb(db);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = fx.eq.on && fx.master ? '#ffffff' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = '9px "IBM Plex Mono", monospace';
      ctx.fillText('+12', 4, 11);
      ctx.fillText('-12', 4, h - 4);
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [tab, fx, rawAudio, cleanAudio, sampleRate]);

  // Wide interactive amber EQ curve LCD (EQ tab -> Graphic)
  useEffect(() => {
    if (tab !== 'eq' || eqView !== 'graphic') return;
    const canvas = eqLcdCanvasRef.current;
    if (!canvas) return;

    const draw = () => {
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

      const padY = 14;
      const yOfDb = (db: number) =>
        padY + ((12 - Math.max(-12, Math.min(12, db))) / 24) * (h - padY * 2);
      const xOfFreq = (hz: number) => eqFreqToNormX(hz) * w;

      // Subtle amber grid lines
      ctx.lineWidth = 1;
      for (const db of [-12, -6, 0, 6, 12]) {
        const y = Math.round(yOfDb(db)) + 0.5;
        ctx.strokeStyle = db === 0 ? 'rgba(60, 34, 8, 0.28)' : 'rgba(60, 34, 8, 0.14)';
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      const freqTicks: Array<{ hz: number; label: string }> = [
        { hz: 50, label: '50' },
        { hz: 100, label: '100' },
        { hz: 200, label: '200' },
        { hz: 500, label: '500' },
        { hz: 1000, label: '1k' },
        { hz: 2000, label: '2k' },
        { hz: 5000, label: '5k' },
        { hz: 10000, label: '10k' },
      ];
      for (const t of freqTicks) {
        const x = Math.round(xOfFreq(t.hz)) + 0.5;
        ctx.strokeStyle = 'rgba(60, 34, 8, 0.12)';
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // Translucent voice spectrum silhouette
      if (rawAudio && sampleRate > 0) {
        const steps = 80;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps;
          const hz = 20 * Math.pow(1000, frac);
          const speechShape =
            -0.38 * Math.pow(Math.log2(hz / 320), 2) +
            0.14 * Math.sin(frac * Math.PI * 6) +
            0.08 * Math.cos(frac * Math.PI * 11);
          const yNorm = Math.max(0.08, Math.min(0.84, 0.62 + speechShape * 0.48));
          const y = h - yNorm * (h - 14);
          ctx.lineTo(frac * w, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = 'rgba(92, 54, 14, 0.12)';
        ctx.fill();
      }

      // Axis labels
      ctx.fillStyle = 'rgba(62, 36, 8, 0.72)';
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      for (const db of [12, 6, 0, -6, -12]) {
        const lbl = db > 0 ? `+${db}` : String(db);
        const y = db === -12 ? yOfDb(db) - 4 : Math.max(10, Math.min(h - 4, yOfDb(db) + 3));
        ctx.fillText(lbl, 6, y);
      }
      ctx.textAlign = 'center';
      for (const t of freqTicks) {
        ctx.fillText(t.label, xOfFreq(t.hz), h - 5);
      }

      // Active preset name top-right
      ctx.textAlign = 'right';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(46, 26, 6, 0.85)';
      ctx.fillText(presetName.toUpperCase(), w - 10, 18);

      // Bold dark frequency-response curve
      const eff = computeEffectiveEqGains(fx.eq);
      ctx.beginPath();
      const curveSteps = 160;
      for (let i = 0; i <= curveSteps; i++) {
        const frac = i / curveSteps;
        const hz = 20 * Math.pow(1000, frac);
        const db = fx.eq.on ? evaluateEqCurveDb(eff, fx.eq.lowcut, hz) : 0;
        const x = frac * w;
        const y = yOfDb(db);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = fx.eq.on && fx.master ? '#4a2605' : 'rgba(74, 38, 5, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // 10 draggable octave band nodes
      for (let i = 0; i < EQ_BANDS_HZ.length; i++) {
        const x = xOfFreq(EQ_BANDS_HZ[i]);
        const y = yOfDb(fx.eq.gains[i] ?? 0);
        const isActive = dragBandIdx === i;
        ctx.beginPath();
        ctx.arc(x, y, isActive ? 6.5 : 4.2, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? '#ff8c1a' : '#3a1e04';
        ctx.fill();
        if (isActive) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#fff5dc';
          ctx.stroke();
        }
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [tab, eqView, fx, rawAudio, sampleRate, presetName, dragBandIdx]);

  const applyEqPointerAt = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number,
    bandOverride?: number | null
  ) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return 0;
    const normX = (clientX - rect.left) / rect.width;
    const bandIdx = bandOverride ?? findNearestEqBand(normX);
    const db = eqCanvasYToDb(clientY - rect.top, rect.height, 14, -12, 12, 0.5);
    onBandChange(bandIdx, db);
    return bandIdx;
  };

  const formatDbLabel = (db: number) => {
    const sign = db > 0 ? '+' : '';
    return `${sign}${Number.isInteger(db) ? db : db.toFixed(1)}`;
  };
  const formatHzShort = (hz: number) => (hz >= 1000 ? `${hz / 1000}k` : String(hz));

  return (
    <section
      className="panel az-panel"
      id="cleanAz"
      aria-label="Advanced clean controls"
      data-testid="advanced-rack"
    >
      {/* 3 Folder Tabs: Cleanup · Tone · EQ */}
      <div className="az-tabs az-tabs-3" role="tablist" aria-label="Clean console sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'cleanup'}
          className={`az-tab${tab === 'cleanup' ? ' active' : ''}`}
          onClick={() => setTab('cleanup')}
        >
          <span className="az-tab-head">
            <span className="az-tab-title">Cleanup</span>
          </span>
          <span className="az-tab-pills">
            <span className={`az-pill${fx.nr.on ? ' on' : ''}`}>Noise</span>
            <span className={`az-pill${fx.click.on ? ' on' : ''}`}>Clicks</span>
            <span className={`az-pill${fx.deess.on ? ' on' : ''}`}>De-esser</span>
            <span className={`az-pill${fx.lev.on ? ' on' : ''}`}>Leveler</span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'tone'}
          className={`az-tab${tab === 'tone' ? ' active' : ''}`}
          onClick={() => setTab('tone')}
        >
          <span className="az-tab-head">
            <span className="az-tab-title">Tone</span>
          </span>
          <span className="az-tab-pills">
            <span className={`az-pill${fx.eq.on ? ' on' : ''}`}>Voice EQ</span>
            <span className={`az-pill${fx.eq.lowcut ? ' on' : ''}`}>Low cut</span>
            <span className={`az-pill${fx.sat.on ? ' on' : ''}`}>Saturation</span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'eq'}
          className={`az-tab${tab === 'eq' ? ' active' : ''}`}
          onClick={() => setTab('eq')}
        >
          <span className="az-tab-head">
            <span className="az-tab-title">EQ</span>
          </span>
          <span className="az-tab-pills">
            <span className={`az-pill${fx.eq.on ? ' on' : ''}`}>
              {eqView === 'graphic' ? 'Graphic' : 'Parametric'}
            </span>
          </span>
        </button>
      </div>

      {/* TAB 1: Cleanup — Flat single-row 5-column strip + slim Noise Profile & Hum bar */}
      {tab === 'cleanup' && (
        <div className="az-panel-stack" role="tabpanel" aria-label="Cleanup">
          <div className="az-body az-cleanup-strip">
            {/* Noise */}
            <section className={`fx az-strip-col az-inline-knob${fx.nr.on ? '' : ' off'}`} data-fx="nr">
              <div className="az-inline-meta">
                <button
                  type="button"
                  className="oncap"
                  role="switch"
                  aria-checked={fx.nr.on}
                  aria-label="Noise on/off"
                  onClick={() => onToggleFxFlag('nr')}
                >
                  ON
                </button>
                <div className="az-inline-text">
                  <span className="fxtitle">Noise</span>
                  <span className="az-val-amber">
                    {fx.nr.on
                      ? `${fx.nr.mode === 'profile' ? 'Profile' : 'Strength'} ${fx.nr.str}%`
                      : 'off'}
                  </span>
                </div>
              </div>
              <div
                onPointerDownCapture={() => {
                  if (!fx.nr.on) warnSwitchOn();
                }}
              >
                <RotaryKnob
                  id="advStr"
                  label="Strength"
                  size="sm"
                  hideCaption
                  value={fx.nr.str}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={85}
                  displayValue={`${fx.nr.str}%`}
                  dimmed={!fx.nr.on}
                  onChange={(v) => onKnobChange('str', v)}
                  onCommit={onKnobCommit}
                />
              </div>
            </section>

            {/* Clicks */}
            <section className={`fx az-strip-col az-inline-knob${fx.click.on ? '' : ' off'}`} data-fx="click">
              <div className="az-inline-meta">
                <button
                  type="button"
                  className="oncap"
                  role="switch"
                  aria-checked={fx.click.on}
                  aria-label="Clicks on/off"
                  onClick={() => onToggleFxFlag('click')}
                >
                  ON
                </button>
                <div className="az-inline-text">
                  <span className="fxtitle">Clicks</span>
                  <span className="az-val-amber">
                    {fx.click.on ? `Sensitivity ${fx.click.sens}%` : 'off'}
                  </span>
                  <div className="lever lever-sm" role="group" aria-label="Click size">
                    <button
                      type="button"
                      data-csize="small"
                      aria-pressed={fx.click.size === 'small'}
                      onClick={() => onClickSizeChange('small')}
                    >
                      Small
                    </button>
                    <span
                      className="lv"
                      aria-hidden="true"
                      onClick={() => onClickSizeChange(fx.click.size === 'small' ? 'large' : 'small')}
                    />
                    <button
                      type="button"
                      data-csize="large"
                      aria-pressed={fx.click.size === 'large'}
                      onClick={() => onClickSizeChange('large')}
                    >
                      Large
                    </button>
                  </div>
                </div>
              </div>
              <div
                onPointerDownCapture={() => {
                  if (!fx.click.on) warnSwitchOn();
                }}
              >
                <RotaryKnob
                  id="advSens"
                  label="Sensitivity"
                  size="sm"
                  hideCaption
                  value={fx.click.sens}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={50}
                  displayValue={`${fx.click.sens}%`}
                  dimmed={!fx.click.on}
                  onChange={(v) => onKnobChange('sens', v)}
                  onCommit={onKnobCommit}
                />
              </div>
            </section>

            {/* De-esser */}
            <section className={`fx az-strip-col az-inline-switch${fx.deess.on ? '' : ' off'}`} data-fx="deess">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={fx.deess.on}
                aria-label="De-esser on/off"
                onClick={() => onToggleFxFlag('deess')}
              >
                ON
              </button>
              <div className="az-inline-text">
                <span className="fxtitle">De-esser</span>
                <span className="note">Softens harsh S sounds</span>
              </div>
            </section>

            {/* Leveler */}
            <section className={`fx az-strip-col az-inline-switch${fx.lev.on ? '' : ' off'}`} data-fx="lev">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={fx.lev.on}
                aria-label="Leveler on/off"
                onClick={() => onToggleFxFlag('lev')}
              >
                ON
              </button>
              <div className="az-inline-text">
                <span className="fxtitle">Leveler</span>
                <span className="note">Evens out loud and soft parts</span>
              </div>
            </section>

            {/* Room tone */}
            <section className={`fx az-strip-col az-inline-knob${fx.room.on ? '' : ' off'}`} data-fx="room">
              <div className="az-inline-meta">
                <button
                  type="button"
                  className="oncap"
                  role="switch"
                  aria-checked={fx.room.on}
                  aria-label="Room tone on/off"
                  onClick={() => onToggleFxFlag('room')}
                >
                  ON
                </button>
                <div className="az-inline-text">
                  <span className="fxtitle">Room tone</span>
                  <span className="az-val-amber">
                    {fx.room.on ? `${fx.room.amt}%` : 'off'}
                  </span>
                </div>
              </div>
              <div
                onPointerDownCapture={() => {
                  if (!fx.room.on) warnSwitchOn();
                }}
              >
                <RotaryKnob
                  id="advRoom"
                  label="Amount"
                  size="sm"
                  hideCaption
                  value={fx.room.amt}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={30}
                  displayValue={`${fx.room.amt}%`}
                  dimmed={!fx.room.on}
                  onChange={(v) => onKnobChange('room', v)}
                  onCommit={onKnobCommit}
                />
              </div>
            </section>
          </div>

          {/* Slim secondary hairline bar preserving Noise Profile & Hum notch extras */}
          <div className="az-extras-bar">
            <div className="az-extra-group">
              <span className="sublab">Noise mode</span>
              <div className="seg seg-compact" role="group" aria-label="Noise reduction mode">
                <button
                  type="button"
                  aria-pressed={fx.nr.mode === 'auto'}
                  onClick={() => onNoiseModeChange('auto')}
                >
                  Auto
                </button>
                <button
                  type="button"
                  aria-pressed={fx.nr.mode === 'profile'}
                  onClick={() => onNoiseModeChange('profile')}
                >
                  Profile
                </button>
              </div>
              {fx.nr.mode === 'profile' && (
                <div className="noise-prof-row">
                  <button
                    type="button"
                    className={`mini ledbtn${noiseSelectActive ? ' active-sel' : ''}`}
                    id="noiseSelectBtn"
                    aria-pressed={noiseSelectActive}
                    onClick={onToggleNoiseSelect}
                  >
                    {noiseSelectActive ? 'Drag on wave…' : 'Select'}
                  </button>
                  {hasCustomProfile && noiseRegion && (
                    <button
                      type="button"
                      className="mini"
                      title="Clear captured noise profile"
                      onClick={onClearNoiseProfile}
                    >
                      {formatTime(noiseRegion.start)}–{formatTime(noiseRegion.end)} ×
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="az-extra-group" data-fx="hum">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={fx.hum.on}
                aria-label="Hum removal on/off"
                onClick={() => onToggleFxFlag('hum')}
              >
                ON
              </button>
              <span className="fxtitle">Hum notch</span>
              <div
                className="seg seg-compact"
                role="group"
                aria-label="Mains hum frequency"
                onPointerDownCapture={() => {
                  if (!fx.hum.on) warnSwitchOn();
                }}
              >
                <button
                  type="button"
                  aria-pressed={fx.hum.hz === 50}
                  onClick={() => onHumHzChange(50)}
                >
                  50 Hz
                </button>
                <button
                  type="button"
                  aria-pressed={fx.hum.hz === 60}
                  onClick={() => onHumHzChange(60)}
                >
                  60 Hz
                </button>
              </div>
              <span className="note">{fx.hum.on ? `${fx.hum.hz} Hz + overtones` : 'off'}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Tone — Flat 3-column hairline strip matching Screenshot 2 */}
      {tab === 'tone' && (
        <div className="az-body az-tone-strip" role="tabpanel" aria-label="Tone">
          <section className={`fx az-strip-col az-tone-main${fx.eq.on ? '' : ' off'}`} data-fx="eq">
            <div className="az-mod-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={fx.eq.on}
                aria-label="Voice EQ on/off"
                onClick={() => onToggleFxFlag('eq')}
              >
                ON
              </button>
              <span className="fxtitle">Voice EQ</span>
              <span className="az-head-rule" aria-hidden="true" />
            </div>
            <div
              className="az-mod-body"
              onPointerDownCapture={() => {
                if (!fx.eq.on) warnSwitchOn();
              }}
            >
              <PresetStepper
                label={presetName}
                counter={presetCounter}
                value={fx.eq.preset}
                ariaLabel="EQ preset"
                options={[
                  ...presetsList.map(({ key, preset }) => ({ value: key, label: preset.name })),
                  { value: 'custom', label: 'Custom', disabled: true },
                ]}
                onStep={onStepPreset}
                onSelect={onSelectPreset}
              />
              <div className="tone-split">
                <div className="knobs">
                  <RotaryKnob
                    id="eqWarmth"
                    label="Warmth"
                    size="sm"
                    value={fx.eq.warmth}
                    min={-6}
                    max={6}
                    step={0.5}
                    defaultValue={0}
                    displayValue={`${fx.eq.warmth > 0 ? '+' : ''}${fx.eq.warmth} dB`}
                    dimmed={!fx.eq.on}
                    onChange={(v) => onKnobChange('warmth', v)}
                    onCommit={onKnobCommit}
                  />
                  <RotaryKnob
                    id="eqClarity"
                    label="Clarity"
                    size="sm"
                    value={fx.eq.clarity}
                    min={-6}
                    max={6}
                    step={0.5}
                    defaultValue={0}
                    displayValue={`${fx.eq.clarity > 0 ? '+' : ''}${fx.eq.clarity} dB`}
                    dimmed={!fx.eq.on}
                    onChange={(v) => onKnobChange('clarity', v)}
                    onCommit={onKnobCommit}
                  />
                  <RotaryKnob
                    id="eqAir"
                    label="Air"
                    size="sm"
                    value={fx.eq.air}
                    min={-6}
                    max={6}
                    step={0.5}
                    defaultValue={0}
                    displayValue={`${fx.eq.air > 0 ? '+' : ''}${fx.eq.air} dB`}
                    dimmed={!fx.eq.on}
                    onChange={(v) => onKnobChange('air', v)}
                    onCommit={onKnobCommit}
                  />
                </div>
                <div className="tone-curve-wrap">
                  <canvas id="eqCurve" ref={eqCanvasRef} />
                  <div className="speclegend">
                    <span>
                      <i className="sw before" /> before
                    </span>
                    <span>
                      <i className="sw after" /> after · line = eq
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className={`fx az-strip-col${fx.eq.lowcut ? '' : ' off'}`}>
            <div className="az-mod-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={fx.eq.lowcut}
                aria-label="Low cut on/off"
                onClick={onToggleLowCut}
              >
                ON
              </button>
              <span className="fxtitle">Low cut</span>
              <span className="az-head-rule" aria-hidden="true" />
            </div>
            <p className="note">Cuts rumble below 80 Hz.</p>
            <div className="divider" />
            <div className="az-mod-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={fx.eq.proTone.on}
                aria-label="Pro Tone on/off"
                onClick={onToggleProTone}
              >
                ON
              </button>
              <span className="fxtitle">Pro Tone</span>
            </div>
            <div
              onPointerDownCapture={() => {
                if (!fx.eq.proTone.on) warnSwitchOn();
              }}
            >
              <RotaryKnob
                id="proToneAmt"
                label="Strength"
                size="sm"
                value={fx.eq.proTone.amt}
                min={0}
                max={100}
                step={1}
                defaultValue={50}
                displayValue={`${fx.eq.proTone.amt}%`}
                dimmed={!fx.eq.proTone.on}
                onChange={(v) => onKnobChange('proTone', v)}
                onCommit={onKnobCommit}
              />
            </div>
          </section>

          <section className={`fx az-strip-col${fx.sat.on ? '' : ' off'}`} data-fx="sat">
            <div className="az-mod-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={fx.sat.on}
                aria-label="Saturation on/off"
                onClick={() => onToggleFxFlag('sat')}
              >
                ON
              </button>
              <span className="fxtitle">Saturation</span>
              <span className="az-head-rule" aria-hidden="true" />
            </div>
            <div
              className="az-mod-body"
              onPointerDownCapture={() => {
                if (!fx.sat.on) warnSwitchOn();
              }}
            >
              <p className="note">Tape warmth. Keep it low for speech (20–40%).</p>
              <RotaryKnob
                id="satAmt"
                label="Drive"
                size="sm"
                value={fx.sat.amt}
                min={0}
                max={100}
                step={1}
                defaultValue={35}
                displayValue={`${fx.sat.amt}%`}
                dimmed={!fx.sat.on}
                onChange={(v) => onKnobChange('sat', v)}
                onCommit={onKnobCommit}
              />
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: EQ (Wide interactive amber LCD + orange 10-band faders / Parametric) */}
      {tab === 'eq' && (
        <div className="az-body eq-tab-body" role="tabpanel" aria-label="EQ">
          <div className="eq-toolbar">
            <div className="seg seg-compact" role="group" aria-label="EQ view">
              <button
                type="button"
                aria-pressed={eqView === 'graphic'}
                onClick={() => setEqView('graphic')}
              >
                Graphic
              </button>
              <button
                type="button"
                aria-pressed={eqView === 'parametric'}
                onClick={() => setEqView('parametric')}
              >
                Parametric
              </button>
            </div>
            <button type="button" className="mini" onClick={onFlattenEq}>
              — Flat
            </button>
            <span className="note eq-hint">
              10 bands, one octave each. Drag a fader or LCD dot; double-click to reset.
            </span>
            <div className="eqsave">
              <input
                type="text"
                placeholder="Preset name"
                aria-label="Custom preset name"
                value={presetNameInput}
                onChange={(e) => onPresetNameInputChange(e.target.value)}
              />
              <button type="button" className="mini" onClick={onSavePreset}>
                Save
              </button>
              {fx.eq.preset.startsWith('c:') && (
                <button type="button" className="mini" onClick={onDeletePreset}>
                  Delete
                </button>
              )}
            </div>
            {saveStatusNote && <span className="note">{saveStatusNote}</span>}
          </div>

          {eqView === 'graphic' ? (
            <>
              <div className="eq-lcd-shell">
                <canvas
                  id="eqGraphicLcd"
                  ref={eqLcdCanvasRef}
                  className="eq-lcd-canvas"
                  aria-label="Interactive EQ curve display. Drag points to shape frequency bands."
                  onPointerDown={(e) => {
                    if (!fx.eq.on) {
                      warnSwitchOn();
                      return;
                    }
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const idx = applyEqPointerAt(e.currentTarget, e.clientX, e.clientY);
                    dragBandRef.current = idx;
                    setDragBandIdx(idx);
                  }}
                  onPointerMove={(e) => {
                    if (dragBandRef.current === null) return;
                    applyEqPointerAt(e.currentTarget, e.clientX, e.clientY, dragBandRef.current);
                  }}
                  onPointerUp={() => {
                    if (dragBandRef.current !== null) {
                      dragBandRef.current = null;
                      setDragBandIdx(null);
                      onBandCommit();
                    }
                  }}
                  onPointerCancel={() => {
                    dragBandRef.current = null;
                    setDragBandIdx(null);
                  }}
                  onDoubleClick={(e) => {
                    if (!fx.eq.on) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    if (!rect.width) return;
                    const idx = findNearestEqBand((e.clientX - rect.left) / rect.width);
                    onBandChange(idx, 0);
                    onBandCommit();
                  }}
                />
                <div className="lcdlight" aria-hidden="true" />
              </div>

              <div className={`geq orange-faders${fx.eq.on ? '' : ' dimmed'}`}>
                {EQ_BANDS_HZ.map((hz, i) => {
                  const db = fx.eq.gains[i] ?? 0;
                  const pct = ((db + 12) / 24) * 100;
                  const lo = Math.min(50, pct);
                  const hi = Math.max(50, pct);
                  return (
                    <div className="band" key={hz}>
                      <span className="db">{formatDbLabel(db)}</span>
                      <div className="fader-well">
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={db}
                          aria-label={`${formatHzShort(hz)} Hz band`}
                          style={{ ['--lo' as string]: `${lo}%`, ['--hi' as string]: `${hi}%` } as React.CSSProperties}
                          onDoubleClick={() => {
                            onBandChange(i, 0);
                            onBandCommit();
                          }}
                          onChange={(e) => onBandChange(i, Number(e.target.value))}
                          onPointerUp={onBandCommit}
                        />
                      </div>
                      <span className="hz">{formatHzShort(hz)}</span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <section className={`fx az-mod${fx.eq.pb.on ? '' : ' off'}`}>
              <div className="az-mod-head">
                <button
                  type="button"
                  className="oncap"
                  role="switch"
                  aria-checked={fx.eq.pb.on}
                  aria-label="Parametric band on/off"
                  onClick={onTogglePb}
                >
                  ON
                </button>
                <span className="fxtitle">Parametric Band</span>
                <span className="az-mod-sub">{pbHzDisplay} Hz</span>
              </div>
              <div className="knobs">
                <RotaryKnob
                  id="pbFreq"
                  label="Freq"
                  size="sm"
                  value={fx.eq.pb.freq}
                  min={0}
                  max={1000}
                  step={10}
                  defaultValue={500}
                  displayValue={
                    pbHzDisplay >= 1000 ? `${(pbHzDisplay / 1000).toFixed(1)} kHz` : `${pbHzDisplay} Hz`
                  }
                  dimmed={!fx.eq.pb.on}
                  onChange={(v) => onKnobChange('pbFreq', v)}
                  onCommit={onKnobCommit}
                />
                <RotaryKnob
                  id="pbGain"
                  label="Gain"
                  size="sm"
                  value={fx.eq.pb.gain}
                  min={-12}
                  max={12}
                  step={0.5}
                  defaultValue={0}
                  displayValue={`${fx.eq.pb.gain > 0 ? '+' : ''}${fx.eq.pb.gain} dB`}
                  dimmed={!fx.eq.pb.on}
                  onChange={(v) => onKnobChange('pbGain', v)}
                  onCommit={onKnobCommit}
                />
                <RotaryKnob
                  id="pbQ"
                  label="Width"
                  size="sm"
                  value={fx.eq.pb.q}
                  min={0.5}
                  max={5}
                  step={0.1}
                  defaultValue={1.4}
                  displayValue={`Q ${fx.eq.pb.q.toFixed(1)}`}
                  dimmed={!fx.eq.pb.on}
                  onChange={(v) => onKnobChange('pbQ', v)}
                  onCommit={onKnobCommit}
                />
              </div>
            </section>
          )}
        </div>
      )}
    </section>
  );
}
