/**
 * SECTION: Basic Controls Panel — ಧ್ವನಿ (Dhvani) Studio Clean Page
 */

import { CleanFxState, EqPresetDef } from '../utils/audioEngine';
import { PresetStepper } from './PresetStepper';
import { RotaryKnob } from './RotaryKnob';

interface BasicPanelSectionProps {
  fx: CleanFxState;
  presetsList: Array<{ key: string; preset: EqPresetDef }>;
  downloadFilename: string;
  downloadLabel: string;
  isEncoding: boolean;
  hasAudio: boolean;
  onToggleFxFlag: (key: 'nr' | 'click' | 'deess' | 'lev') => void;
  onNoiseStrengthChange: (val: number) => void;
  onNoiseStrengthCommit: () => void;
  onSelectPreset: (presetKey: string) => void;
  onStepPreset: (dir: -1 | 1) => void;
  onSelectLoudness: (target: -14 | -16) => void;
  onDownloadWav: () => void;
}

export function BasicPanelSection({
  fx,
  presetsList,
  downloadFilename,
  downloadLabel,
  isEncoding,
  hasAudio,
  onToggleFxFlag,
  onNoiseStrengthChange,
  onNoiseStrengthCommit,
  onSelectPreset,
  onStepPreset,
  onSelectLoudness,
  onDownloadWav,
}: BasicPanelSectionProps) {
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

  return (
    <section
      className="panel easy"
      id="basicPanel"
      aria-label="Basic controls"
      data-testid="basic-panel"
    >
      {/* Cell 1: Noise Knob Box */}
      <div className="ecell">
        <div className="knobbox">
          <section className={`fx${fx.nr.on ? '' : ' off'}`} data-fx="nr">
            <div className="fxhead" onClick={() => onToggleFxFlag('nr')}>
              <span className="fxtitle">Noise</span>
              <button
                type="button"
                className="switch"
                role="switch"
                aria-checked={fx.nr.on}
                aria-label="Noise removal on/off"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFxFlag('nr');
                }}
              />
            </div>
          </section>
          <RotaryKnob
            id="basicStr"
            label="Strength"
            value={fx.nr.str}
            min={0}
            max={100}
            step={1}
            defaultValue={85}
            displayValue={`${fx.nr.str}%`}
            dimmed={!fx.nr.on}
            onChange={onNoiseStrengthChange}
            onCommit={onNoiseStrengthCommit}
          />
        </div>
      </div>

      {/* Cell 2: Voice Preset Strip + 3 Cleanup Switches */}
      <div className="ecell">
        <div className="sublab">Voice</div>
        <PresetStepper
          label={presetName}
          counter={presetCounter}
          value={fx.eq.preset}
          ariaLabel="EQ preset selector"
          options={[
            ...presetsList.map(({ key, preset }) => ({ value: key, label: preset.name })),
            { value: 'custom', label: 'Custom', disabled: true },
          ]}
          onStep={onStepPreset}
          onSelect={onSelectPreset}
        />

        <div className="leds">
          <section className={`fx${fx.click.on ? '' : ' off'}`} data-fx="click">
            <div className="fxhead" onClick={() => onToggleFxFlag('click')}>
              <span className="fxtitle">Clicks</span>
              <button
                type="button"
                className="switch"
                role="switch"
                aria-checked={fx.click.on}
                aria-label="Click removal on/off"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFxFlag('click');
                }}
              />
            </div>
          </section>

          <section className={`fx${fx.deess.on ? '' : ' off'}`} data-fx="deess">
            <div className="fxhead" onClick={() => onToggleFxFlag('deess')}>
              <span className="fxtitle">De-esser</span>
              <button
                type="button"
                className="switch"
                role="switch"
                aria-checked={fx.deess.on}
                aria-label="De-esser on/off"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFxFlag('deess');
                }}
              />
            </div>
          </section>

          <section className={`fx${fx.lev.on ? '' : ' off'}`} data-fx="lev">
            <div className="fxhead" onClick={() => onToggleFxFlag('lev')}>
              <span className="fxtitle">Leveler</span>
              <button
                type="button"
                className="switch"
                role="switch"
                aria-checked={fx.lev.on}
                aria-label="Leveler on/off"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFxFlag('lev');
                }}
              />
            </div>
          </section>
        </div>
      </div>

      {/* Cell 3: Loudness Latching Keys */}
      <div className="ecell">
        <div className="sublab">Loudness</div>
        <div className="seg targets-seg" role="group" aria-label="Loudness target">
          <button
            type="button"
            data-target="-14"
            aria-pressed={fx.loud.target === -14}
            onClick={() => onSelectLoudness(-14)}
          >
            −14 LUFS
            <small>YouTube · Reels</small>
          </button>
          <button
            type="button"
            data-target="-16"
            aria-pressed={fx.loud.target === -16}
            onClick={() => onSelectLoudness(-16)}
          >
            −16 LUFS
            <small>Podcast</small>
          </button>
        </div>
        <p className="note">Matches streaming platform loudness with a gentle safety ceiling.</p>
      </div>

      {/* Cell 4: Download CTA */}
      <div className="ecell dl">
        <button
          type="button"
          className="download-btn"
          id="download"
          disabled={!hasAudio || isEncoding}
          onClick={onDownloadWav}
        >
          {downloadLabel}
        </button>
        <p className="dl-filename" id="dlName">
          {downloadFilename}
        </p>
      </div>
    </section>
  );
}
