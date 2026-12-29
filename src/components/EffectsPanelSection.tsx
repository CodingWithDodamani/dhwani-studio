/**
 * SECTION: Effects Page (Folder-Tabbed: Space & depth · Voice)
 * Features compact PresetSteppers for Reverb (9)
 * and Character (9), per-tab all-off controls, active summary readouts,
 * live semicircular L-M-R StereoWidthGauge, and "Switch on first" toast hint.
 */

import { useState } from 'react';
import {
  CHARACTER_PRESETS,
  CharacterPresetId,
  EffectsFxState,
  PITCH_PRESETS,
  REVERB_PRESETS,
  ReverbPresetId,
  TUNE_KEYS,
} from '../utils/audioEngine';
import { MiniPianoKeyboard } from './MiniPianoKeyboard';
import { PresetStepper } from './PresetStepper';
import { RotaryKnob } from './RotaryKnob';
import { StereoWidthGauge } from './StereoWidthGauge';

export type EffectsTabId = 'space' | 'voice';

interface EffectsPanelSectionProps {
  efx: EffectsFxState;
  isPlaying: boolean;
  onUpdate: (updater: (prev: EffectsFxState) => EffectsFxState, commit?: boolean) => void;
  onNotify: (msg: string) => void;
}

export function EffectsPanelSection({
  efx,
  isPlaying,
  onUpdate,
  onNotify,
}: EffectsPanelSectionProps) {
  const [tab, setTab] = useState<EffectsTabId>('space');

  const revIdx = Math.max(
    0,
    REVERB_PRESETS.findIndex((p) => p.id === efx.rev.preset)
  );
  const activeRev = REVERB_PRESETS[revIdx] ?? REVERB_PRESETS[3];

  const charIdx = Math.max(
    0,
    CHARACTER_PRESETS.findIndex((p) => p.id === efx.char.type)
  );
  const activeChar = CHARACTER_PRESETS[charIdx] ?? CHARACTER_PRESETS[0];

  const spaceOnCount =
    (efx.rev.on ? 1 : 0) +
    (efx.dly.on ? 1 : 0) +
    (efx.width.on ? 1 : 0) +
    (efx.choir.on ? 1 : 0);

  const voiceOnCount =
    (efx.char.on ? 1 : 0) +
    (efx.pitch.on ? 1 : 0) +
    (efx.tune.on ? 1 : 0) +
    (efx.fade.on ? 1 : 0);

  const warnSwitchOn = () => onNotify('Switch on first');

  const handleTurnOffSpace = () =>
    onUpdate(
      (p) => ({
        ...p,
        rev: { ...p.rev, on: false },
        dly: { ...p.dly, on: false },
        width: { ...p.width, on: false },
        choir: { ...p.choir, on: false },
      }),
      true
    );

  const handleTurnOffVoice = () =>
    onUpdate(
      (p) => ({
        ...p,
        char: { ...p.char, on: false },
        pitch: { ...p.pitch, on: false },
        tune: { ...p.tune, on: false },
        fade: { ...p.fade, on: false },
      }),
      true
    );

  const stepReverb = (dir: -1 | 1) => {
    const nextIdx = (revIdx + dir + REVERB_PRESETS.length) % REVERB_PRESETS.length;
    const nextPreset = REVERB_PRESETS[nextIdx];
    onUpdate((p) => ({ ...p, rev: { ...p.rev, on: true, preset: nextPreset.id } }), true);
  };

  const stepCharacter = (dir: -1 | 1) => {
    const nextIdx = (charIdx + dir + CHARACTER_PRESETS.length) % CHARACTER_PRESETS.length;
    const nextPreset = CHARACTER_PRESETS[nextIdx];
    onUpdate((p) => ({ ...p, char: { ...p.char, on: true, type: nextPreset.id } }), true);
  };

  return (
    <section
      className="panel spacep az-panel"
      id="spacePanel"
      aria-label="Effects"
      data-testid="effects-panel"
    >
      {/* Folder Tabs: Space & depth · Voice */}
      <div className="az-tabs" role="tablist" aria-label="Effect groups">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'space'}
          className={`az-tab${tab === 'space' ? ' active' : ''}`}
          onClick={() => setTab('space')}
        >
          <span className="az-tab-head">
            <span className="az-tab-title">Space &amp; depth</span>
            {spaceOnCount > 0 ? (
              <span
                role="button"
                tabIndex={0}
                className="az-off-chip"
                onClick={(e) => {
                  e.stopPropagation();
                  handleTurnOffSpace();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleTurnOffSpace();
                  }
                }}
              >
                {spaceOnCount} on · all off
              </span>
            ) : (
              <span className="az-tab-status">all off</span>
            )}
          </span>
          <span className="az-tab-pills">
            <span className={`az-pill${efx.rev.on ? ' on' : ''}`}>Reverb</span>
            <span className={`az-pill${efx.dly.on ? ' on' : ''}`}>Delay</span>
            <span className={`az-pill${efx.width.on ? ' on' : ''}`}>Width</span>
            <span className={`az-pill${efx.choir.on ? ' on' : ''}`}>Choir</span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'voice'}
          className={`az-tab${tab === 'voice' ? ' active' : ''}`}
          onClick={() => setTab('voice')}
        >
          <span className="az-tab-head">
            <span className="az-tab-title">Voice</span>
            {voiceOnCount > 0 ? (
              <span
                role="button"
                tabIndex={0}
                className="az-off-chip"
                onClick={(e) => {
                  e.stopPropagation();
                  handleTurnOffVoice();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleTurnOffVoice();
                  }
                }}
              >
                {voiceOnCount} on · all off
              </span>
            ) : (
              <span className="az-tab-status">all off</span>
            )}
          </span>
          <span className="az-tab-pills">
            <span className={`az-pill${efx.char.on ? ' on' : ''}`}>Character</span>
            <span className={`az-pill${efx.pitch.on ? ' on' : ''}`}>Pitch</span>
            <span className={`az-pill${efx.tune.on ? ' on' : ''}`}>Auto-tune</span>
            <span className={`az-pill${efx.fade.on ? ' on' : ''}`}>Ending</span>
          </span>
        </button>
      </div>

      {/* Tab Body: Space & depth (4 horizontal columns matching reference) */}
      {tab === 'space' && (
        <div className="az-body az-cols-4" role="tabpanel" aria-label="Space and depth">
          {/* Reverb */}
          <section className={`fx az-mod${efx.rev.on ? '' : ' off'}`} data-fx="rev">
            <div className="az-mod-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={efx.rev.on}
                aria-label="Reverb on/off"
                onClick={() => onUpdate((p) => ({ ...p, rev: { ...p.rev, on: !p.rev.on } }), true)}
              >
                ON
              </button>
              <span className="fxtitle">Reverb</span>
            </div>
            <div
              className="az-mod-body"
              onPointerDownCapture={() => {
                if (!efx.rev.on) warnSwitchOn();
              }}
            >
              <PresetStepper
                label={activeRev.label}
                counter={`${revIdx + 1}/${REVERB_PRESETS.length}`}
                value={efx.rev.preset}
                ariaLabel="reverb space"
                options={REVERB_PRESETS.map((rp) => ({ value: rp.id, label: rp.label }))}
                onStep={stepReverb}
                onSelect={(val) =>
                  onUpdate(
                    (p) => ({ ...p, rev: { ...p.rev, on: true, preset: val as ReverbPresetId } }),
                    true
                  )
                }
              />
              <div className="knobs">
                <RotaryKnob
                  id="rAmt"
                  label="Amount"
                  size="sm"
                  value={efx.rev.amt}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={30}
                  displayValue={`${efx.rev.amt}%`}
                  dimmed={!efx.rev.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, rev: { ...p.rev, amt: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
                <RotaryKnob
                  id="rSize"
                  label="Size"
                  size="sm"
                  value={efx.rev.size}
                  min={50}
                  max={150}
                  step={5}
                  defaultValue={100}
                  displayValue={`${efx.rev.size}%`}
                  dimmed={!efx.rev.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, rev: { ...p.rev, size: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
                <RotaryKnob
                  id="rTone"
                  label="Tone"
                  size="sm"
                  value={efx.rev.tone}
                  min={-5}
                  max={5}
                  step={1}
                  defaultValue={0}
                  displayValue={`${efx.rev.tone > 0 ? '+' : ''}${efx.rev.tone}`}
                  dimmed={!efx.rev.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, rev: { ...p.rev, tone: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
              </div>
              <p className="note" id="revNote">
                {activeRev.desc}
              </p>
            </div>
          </section>

          {/* Delay / Echo */}
          <section className={`fx az-mod${efx.dly.on ? '' : ' off'}`} data-fx="dly">
            <div className="az-mod-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={efx.dly.on}
                aria-label="Delay / Echo on/off"
                onClick={() => onUpdate((p) => ({ ...p, dly: { ...p.dly, on: !p.dly.on } }), true)}
              >
                ON
              </button>
              <span className="fxtitle">Delay / Echo</span>
            </div>
            <div
              className="az-mod-body"
              onPointerDownCapture={() => {
                if (!efx.dly.on) warnSwitchOn();
              }}
            >
              <div className="knobs">
                <RotaryKnob
                  id="dAmt"
                  label="Amount"
                  size="sm"
                  value={efx.dly.amt}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={25}
                  displayValue={`${efx.dly.amt}%`}
                  dimmed={!efx.dly.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, dly: { ...p.dly, amt: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
                <RotaryKnob
                  id="dTime"
                  label="Time"
                  size="sm"
                  value={efx.dly.timeMs}
                  min={100}
                  max={700}
                  step={10}
                  defaultValue={300}
                  displayValue={`${efx.dly.timeMs} ms`}
                  dimmed={!efx.dly.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, dly: { ...p.dly, timeMs: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
                <RotaryKnob
                  id="dFb"
                  label="Repeats"
                  size="sm"
                  value={efx.dly.repeats}
                  min={1}
                  max={10}
                  step={1}
                  defaultValue={3}
                  displayValue={String(efx.dly.repeats)}
                  dimmed={!efx.dly.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, dly: { ...p.dly, repeats: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
              </div>
              <p className="note">
                Echoes of the voice. Keep low under reverb, or solo for a crisp repeat.
              </p>
            </div>
          </section>

          {/* Width + Live Semicircular L-M-R Vectorscope Gauge */}
          <section className={`fx az-mod${efx.width.on ? '' : ' off'}`} data-fx="width">
            <div className="az-mod-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={efx.width.on}
                aria-label="Stereo width on/off"
                onClick={() =>
                  onUpdate((p) => ({ ...p, width: { ...p.width, on: !p.width.on } }), true)
                }
              >
                ON
              </button>
              <span className="fxtitle">Width</span>
            </div>
            <div
              className="az-mod-body"
              onPointerDownCapture={() => {
                if (!efx.width.on) warnSwitchOn();
              }}
            >
              <div className="width-row">
                <RotaryKnob
                  id="wdAmt"
                  label="Amount"
                  size="sm"
                  value={efx.width.amt}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={60}
                  displayValue={`${efx.width.amt}%`}
                  dimmed={!efx.width.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, width: { ...p.width, amt: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
                <StereoWidthGauge
                  active={efx.width.on}
                  amount={efx.width.amt}
                  isPlaying={isPlaying}
                />
              </div>
              <p className="note">
                Widens the stereo field on headphones and speakers.
              </p>
            </div>
          </section>

          {/* Choir */}
          <section className={`fx az-mod${efx.choir.on ? '' : ' off'}`} data-fx="choir">
            <div className="az-mod-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={efx.choir.on}
                aria-label="Choir on/off"
                onClick={() =>
                  onUpdate((p) => ({ ...p, choir: { ...p.choir, on: !p.choir.on } }), true)
                }
              >
                ON
              </button>
              <span className="fxtitle">Choir</span>
            </div>
            <div
              className="az-mod-body"
              onPointerDownCapture={() => {
                if (!efx.choir.on) warnSwitchOn();
              }}
            >
              <div className="seg seg3" id="choirVoices" role="group" aria-label="Choir voices">
                {([2, 4, 6] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={efx.choir.voices === v}
                    onClick={() =>
                      onUpdate((p) => ({ ...p, choir: { ...p.choir, on: true, voices: v } }), true)
                    }
                  >
                    {v} voices
                  </button>
                ))}
              </div>
              <div className="knobs">
                <RotaryKnob
                  id="chAmt"
                  label="Amount"
                  size="sm"
                  value={efx.choir.amt}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={50}
                  displayValue={`${efx.choir.amt}%`}
                  dimmed={!efx.choir.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, choir: { ...p.choir, amt: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
                <RotaryKnob
                  id="chSpread"
                  label="Spread"
                  size="sm"
                  value={efx.choir.spread}
                  min={5}
                  max={40}
                  step={1}
                  defaultValue={25}
                  displayValue={`${efx.choir.spread} ms`}
                  dimmed={!efx.choir.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, choir: { ...p.choir, spread: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
                <RotaryKnob
                  id="chMod"
                  label="Mod"
                  size="sm"
                  value={efx.choir.mod}
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={50}
                  displayValue={`${efx.choir.mod}%`}
                  dimmed={!efx.choir.on}
                  onChange={(v) => onUpdate((p) => ({ ...p, choir: { ...p.choir, mod: v } }))}
                  onCommit={() => onUpdate((p) => p, true)}
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Tab Body: Voice (3-column hairline strip matching reference + compact Ending strip below) */}
      {tab === 'voice' && (
        <div className="az-voice-wrap" role="tabpanel" aria-label="Voice effects">
          <div className="az-body az-voice-strip">
            {/* Character with shared PresetStepper */}
            <section className={`fx az-mod${efx.char.on ? '' : ' off'}`} data-fx="char">
              <div className="az-mod-head">
                <button
                  type="button"
                  className="oncap"
                  role="switch"
                  aria-checked={efx.char.on}
                  aria-label="Character voice on/off"
                  onClick={() =>
                    onUpdate((p) => ({ ...p, char: { ...p.char, on: !p.char.on } }), true)
                  }
                >
                  ON
                </button>
                <span className="fxtitle">Character</span>
              </div>
              <div
                className="az-mod-body"
                onPointerDownCapture={() => {
                  if (!efx.char.on) warnSwitchOn();
                }}
              >
                <PresetStepper
                  label={activeChar.label}
                  counter={`${charIdx + 1}/${CHARACTER_PRESETS.length}`}
                  value={efx.char.type}
                  ariaLabel="character voice"
                  options={CHARACTER_PRESETS.map((cp) => ({ value: cp.id, label: cp.label }))}
                  onStep={stepCharacter}
                  onSelect={(val) =>
                    onUpdate(
                      (p) => ({ ...p, char: { ...p.char, on: true, type: val as CharacterPresetId } }),
                      true
                    )
                  }
                />
                <div className="knobs">
                  <RotaryKnob
                    id="cAmt"
                    label="Amount"
                    size="sm"
                    value={efx.char.amt}
                    min={0}
                    max={100}
                    step={1}
                    defaultValue={70}
                    displayValue={`${efx.char.amt}%`}
                    dimmed={!efx.char.on}
                    onChange={(v) => onUpdate((p) => ({ ...p, char: { ...p.char, amt: v } }))}
                    onCommit={() => onUpdate((p) => p, true)}
                  />
                  <RotaryKnob
                    id="cNoise"
                    label="Signal"
                    size="sm"
                    value={efx.char.signal}
                    min={0}
                    max={100}
                    step={1}
                    defaultValue={80}
                    displayValue={`${efx.char.signal}%`}
                    dimmed={!efx.char.on}
                    onChange={(v) => onUpdate((p) => ({ ...p, char: { ...p.char, signal: v } }))}
                    onCommit={() => onUpdate((p) => p, true)}
                  />
                  <RotaryKnob
                    id="cStat"
                    label="Static"
                    size="sm"
                    value={efx.char.static}
                    min={0}
                    max={100}
                    step={1}
                    defaultValue={20}
                    displayValue={`${efx.char.static}%`}
                    dimmed={!efx.char.on}
                    onChange={(v) => onUpdate((p) => ({ ...p, char: { ...p.char, static: v } }))}
                    onCommit={() => onUpdate((p) => p, true)}
                  />
                </div>
                <p className="note" id="charNote">
                  {activeChar.desc}
                </p>
              </div>
            </section>

            {/* Pitch & Formant with PresetStepper */}
            <section className={`fx az-mod${efx.pitch.on ? '' : ' off'}`} data-fx="pitch">
              <div className="az-mod-head">
                <button
                  type="button"
                  className="oncap"
                  role="switch"
                  aria-checked={efx.pitch.on}
                  aria-label="Pitch shift on/off"
                  onClick={() =>
                    onUpdate((p) => ({ ...p, pitch: { ...p.pitch, on: !p.pitch.on } }), true)
                  }
                >
                  ON
                </button>
                <span className="fxtitle">Pitch</span>
              </div>
              <div
                className="az-mod-body"
                onPointerDownCapture={() => {
                  if (!efx.pitch.on) warnSwitchOn();
                }}
              >
                {(() => {
                  const pitchOptions = [
                    { value: 'custom', label: 'Custom' },
                    ...PITCH_PRESETS.map((pp) => ({ value: pp.id, label: pp.label })),
                  ];
                  const curPitchIdx = Math.max(
                    0,
                    pitchOptions.findIndex((opt) => opt.value === efx.pitch.preset)
                  );
                  const activePitchLabel = pitchOptions[curPitchIdx]?.label ?? 'Custom';
                  const stepPitch = (dir: -1 | 1) => {
                    const nextIdx = (curPitchIdx + dir + pitchOptions.length) % pitchOptions.length;
                    const opt = pitchOptions[nextIdx];
                    if (opt.value === 'custom') {
                      onUpdate((p) => ({ ...p, pitch: { ...p.pitch, on: true, preset: 'custom' } }), true);
                    } else {
                      const found = PITCH_PRESETS.find((pp) => pp.id === opt.value);
                      if (found) {
                        onUpdate(
                          (p) => ({
                            ...p,
                            pitch: { on: true, preset: found.id, shift: found.shift, formant: found.formant },
                          }),
                          true
                        );
                      }
                    }
                  };
                  return (
                    <PresetStepper
                      label={activePitchLabel}
                      counter={`${efx.pitch.shift > 0 ? '+' : ''}${efx.pitch.shift} notes`}
                      value={efx.pitch.preset}
                      ariaLabel="pitch preset"
                      options={pitchOptions}
                      onStep={stepPitch}
                      onSelect={(val) => {
                        if (val === 'custom') {
                          onUpdate((p) => ({ ...p, pitch: { ...p.pitch, on: true, preset: 'custom' } }), true);
                          return;
                        }
                        const found = PITCH_PRESETS.find((pp) => pp.id === val);
                        if (found) {
                          onUpdate(
                            (p) => ({
                              ...p,
                              pitch: { on: true, preset: found.id, shift: found.shift, formant: found.formant },
                            }),
                            true
                          );
                        }
                      }}
                    />
                  );
                })()}
                <div className="knobs knobs-2">
                  <RotaryKnob
                    id="pShift"
                    label="Pitch"
                    size="sm"
                    value={efx.pitch.shift}
                    min={-12}
                    max={12}
                    step={1}
                    defaultValue={0}
                    displayValue={`${efx.pitch.shift > 0 ? '+' : ''}${efx.pitch.shift} notes`}
                    dimmed={!efx.pitch.on}
                    onChange={(v) =>
                      onUpdate((p) => ({ ...p, pitch: { ...p.pitch, preset: 'custom', shift: v } }))
                    }
                    onCommit={() => onUpdate((p) => p, true)}
                  />
                  <RotaryKnob
                    id="pFmt"
                    label="Formant"
                    size="sm"
                    value={efx.pitch.formant}
                    min={-12}
                    max={12}
                    step={0.5}
                    defaultValue={0}
                    displayValue={`${efx.pitch.formant > 0 ? '+' : ''}${efx.pitch.formant}`}
                    dimmed={!efx.pitch.on}
                    onChange={(v) =>
                      onUpdate((p) => ({ ...p, pitch: { ...p.pitch, preset: 'custom', formant: v } }))
                    }
                    onCommit={() => onUpdate((p) => p, true)}
                  />
                </div>
              </div>
            </section>

            {/* Auto-tune with Hard/Natural, orange Glide slider, Auto Key stepper & MiniPianoKeyboard */}
            <section className={`fx az-mod az-autotune-col${efx.tune.on ? '' : ' off'}`} data-fx="tune">
              <div className="az-mod-head">
                <button
                  type="button"
                  className="oncap"
                  role="switch"
                  aria-checked={efx.tune.on}
                  aria-label="Auto-tune on/off"
                  onClick={() =>
                    onUpdate((p) => ({ ...p, tune: { ...p.tune, on: !p.tune.on } }), true)
                  }
                >
                  ON
                </button>
                <span className="fxtitle">Auto-tune</span>
              </div>
              <div
                className="az-mod-body autotune-grid"
                onPointerDownCapture={(e) => {
                  if ((e.target as HTMLElement | null)?.closest('.mini-piano')) return;
                  if (!efx.tune.on) warnSwitchOn();
                }}
              >
                <div className="at-left">
                  <div className="seg at-modes" id="tuneModes" role="group" aria-label="Auto-tune mode">
                    {(['hard', 'natural'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={efx.tune.mode === m}
                        onClick={() =>
                          onUpdate((p) => ({ ...p, tune: { ...p.tune, on: true, mode: m } }), true)
                        }
                      >
                        {m === 'hard' ? 'Hard' : 'Natural'}
                      </button>
                    ))}
                  </div>
                  <div className="at-glide-box">
                    <input
                      type="range"
                      id="tSpeed"
                      className="orange-hslider"
                      min={0}
                      max={100}
                      step={1}
                      value={efx.tune.glide}
                      aria-label="Auto-tune glide speed"
                      onChange={(e) =>
                        onUpdate((p) => ({ ...p, tune: { ...p.tune, glide: Number(e.target.value) } }))
                      }
                      onPointerUp={() => onUpdate((p) => p, true)}
                    />
                    <div className="at-glide-meta">
                      <span className="sublab">Glide</span>
                      <span className="val">
                        {efx.tune.glide <= 2 ? 'instant' : `${efx.tune.glide}%`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="at-right">
                  {(() => {
                    const keyOpts = [
                      { value: 'auto', label: 'Auto Key' },
                      ...TUNE_KEYS.map((k, idx) => ({ value: String(idx), label: `${k}` })),
                    ];
                    const curIdx =
                      efx.tune.key === 'auto' ? 0 : Math.max(0, Number(efx.tune.key) + 1);
                    const label = keyOpts[curIdx]?.label ?? 'Auto Key';
                    const counter = efx.tune.key === 'auto' ? 'auto' : efx.tune.scale;
                    const stepKey = (dir: -1 | 1) => {
                      const nextIdx = (curIdx + dir + keyOpts.length) % keyOpts.length;
                      const nextVal = keyOpts[nextIdx].value;
                      onUpdate(
                        (p) => ({
                          ...p,
                          tune: {
                            ...p.tune,
                            on: true,
                            key: nextVal === 'auto' ? 'auto' : Number(nextVal),
                          },
                        }),
                        true
                      );
                    };
                    return (
                      <PresetStepper
                        label={label}
                        counter={counter}
                        value={String(efx.tune.key)}
                        ariaLabel="auto-tune key"
                        options={keyOpts}
                        onStep={stepKey}
                        onSelect={(val) =>
                          onUpdate(
                            (p) => ({
                              ...p,
                              tune: {
                                ...p.tune,
                                on: true,
                                key: val === 'auto' ? 'auto' : Number(val),
                              },
                            }),
                            true
                          )
                        }
                      />
                    );
                  })()}

                  <MiniPianoKeyboard
                    selectedKey={efx.tune.key}
                    disabled={!efx.tune.on}
                    onSelectKey={(keyIdx) =>
                      onUpdate((p) => ({ ...p, tune: { ...p.tune, on: true, key: keyIdx } }), true)
                    }
                  />

                  <div className="seg seg3" id="tuneScales" role="group" aria-label="Scale">
                    {(
                      [
                        { id: 'major' as const, label: 'Major' },
                        { id: 'minor' as const, label: 'Minor' },
                        { id: 'chromatic' as const, label: 'All' },
                      ]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={efx.tune.scale === s.id}
                        onClick={() =>
                          onUpdate((p) => ({ ...p, tune: { ...p.tune, scale: s.id } }), true)
                        }
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Slim horizontal Ending strip preserved below Voice modules */}
          <section className={`fx az-ending-bar${efx.fade.on ? '' : ' off'}`} data-fx="fade">
            <div className="az-ending-head">
              <button
                type="button"
                className="oncap"
                role="switch"
                aria-checked={efx.fade.on}
                aria-label="Fade in/out ending on/off"
                onClick={() =>
                  onUpdate((p) => ({ ...p, fade: { ...p.fade, on: !p.fade.on } }), true)
                }
              >
                ON
              </button>
              <span className="fxtitle">Ending</span>
              <span className="note">Fade in / out &amp; echo tail</span>
            </div>
            <div
              className="az-ending-controls"
              onPointerDownCapture={() => {
                if (!efx.fade.on) warnSwitchOn();
              }}
            >
              <label className="end-ctrl">
                <span className="sublab">Fade in</span>
                <input
                  type="range"
                  className="orange-hslider sm"
                  id="fIn"
                  min={0}
                  max={5}
                  step={0.1}
                  value={efx.fade.fadeIn}
                  onChange={(e) =>
                    onUpdate((p) => ({ ...p, fade: { ...p.fade, fadeIn: Number(e.target.value) } }))
                  }
                  onPointerUp={() => onUpdate((p) => p, true)}
                />
                <span className="val">{efx.fade.fadeIn.toFixed(1)} s</span>
              </label>

              <label className="end-ctrl">
                <span className="sublab">Fade out</span>
                <input
                  type="range"
                  className="orange-hslider sm"
                  id="fOut"
                  min={0}
                  max={8}
                  step={0.1}
                  value={efx.fade.fadeOut}
                  onChange={(e) =>
                    onUpdate((p) => ({ ...p, fade: { ...p.fade, fadeOut: Number(e.target.value) } }))
                  }
                  onPointerUp={() => onUpdate((p) => p, true)}
                />
                <span className="val">{efx.fade.fadeOut.toFixed(1)} s</span>
              </label>

              <button
                type="button"
                className="mini ledbtn"
                id="tailBtn"
                aria-pressed={efx.fade.echoTail}
                onClick={() =>
                  onUpdate(
                    (p) => ({ ...p, fade: { ...p.fade, echoTail: !p.fade.echoTail } }),
                    true
                  )
                }
              >
                Echo tail
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
