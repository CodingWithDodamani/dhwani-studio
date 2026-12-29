/**
 * SECTION: Creative FX Throw Rack (Whoosh-in & Echo Throw on a Reveal Word)
 * Provides creative whoosh-in and echo throw controls.
 */

import { EchoStyleId, EffectsFxState, formatTime } from '../utils/audioEngine';
import { RotaryKnob } from './RotaryKnob';

interface ThrowRackSectionProps {
  efx: EffectsFxState;
  downloadFilename: string;
  downloadLabel: string;
  isEncoding: boolean;
  hasAudio: boolean;
  onUpdate: (updater: (prev: EffectsFxState) => EffectsFxState, commit?: boolean) => void;
  onRedetectWord: () => void;
  onJumpBeforeWord: () => void;
  onZoomWord: () => void;
  onDownloadWav: () => void;
}

const ECHO_STYLES: ReadonlyArray<{ id: EchoStyleId; label: string; desc: string }> = [
  { id: 'echo', label: 'Dramatic', desc: 'Bold rhythmic vocal echoes decaying behind the phrase.' },
  { id: 'tel', label: 'Telephone', desc: 'Warm band-limited echo throw for callouts.' },
  { id: 'pitch', label: 'Pitch-drop', desc: 'Falling harmonic tail behind the reveal word.' },
  { id: 'tape', label: 'Tape', desc: 'Soft saturated tape delay feedback trail.' },
];

export function ThrowRackSection({
  efx,
  downloadFilename,
  downloadLabel,
  isEncoding,
  hasAudio,
  onUpdate,
  onRedetectWord,
  onJumpBeforeWord,
  onZoomWord,
  onDownloadWav,
}: ThrowRackSectionProps) {
  const th = efx.throwFx;
  const wordLen = th.word ? Math.max(0, th.word.end - th.word.start) : 0;

  return (
    <div className="rack throw-rack" id="throwRack" aria-label="FX throw" data-testid="throw-rack">
      {/* Column 01: Target & Reveal Word */}
      <div className="rackcol c1">
        <div className="colhead">
          <h2>effect</h2>
          <span>01</span>
        </div>

        <div className="seg" id="fxType" role="group" aria-label="Throw effect type">
          <button
            type="button"
            data-fx="whoosh"
            aria-pressed={th.type === 'whoosh'}
            onClick={() => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, type: 'whoosh' } }), true)}
          >
            Whoosh-in
          </button>
          <button
            type="button"
            data-fx="echo"
            aria-pressed={th.type === 'echo'}
            onClick={() => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, type: 'echo' } }), true)}
          >
            Echo throw
          </button>
        </div>

        <div className="sublab">Reveal word · drag on the screen</div>
        <div className="pscr wordscr">
          <span id="eWord">
            {th.word ? `${formatTime(th.word.start)} → ${formatTime(th.word.end)}` : '— → —'}
          </span>
          <small id="eLen">{th.word ? `${wordLen.toFixed(2)}s` : ''}</small>
        </div>

        <div className="ekeys">
          <button
            type="button"
            className="key"
            id="eJump"
            disabled={!th.word}
            title="Play from 2 s before the word"
            onClick={onJumpBeforeWord}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 2.5v11l9-5.5z" />
            </svg>
            Before word
          </button>
          <button
            type="button"
            className="key"
            id="eRedetect"
            disabled={!hasAudio}
            title="Find the last spoken word again"
            onClick={onRedetectWord}
          >
            Re-detect
          </button>
        </div>

        <button
          type="button"
          className="mini ledbtn"
          id="eZoom"
          disabled={!th.word}
          onClick={onZoomWord}
        >
          Zoom on word
        </button>

        <div className="divider" />

        <div className="sublab">Put it on</div>
        <div className="seg" id="eSrc" role="group" aria-label="Source signal">
          <button
            type="button"
            data-src="clean"
            aria-pressed={th.src === 'clean'}
            onClick={() => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, src: 'clean' } }), true)}
          >
            Clean voice
          </button>
          <button
            type="button"
            data-src="orig"
            aria-pressed={th.src === 'orig'}
            onClick={() => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, src: 'orig' } }), true)}
          >
            Original
          </button>
        </div>
        <p className="note" id="eSrcNote">
          {th.src === 'clean'
            ? 'Applies the throw after noise removal, clicks, and EQ.'
            : 'Applies the throw directly to the raw recording.'}
        </p>
      </div>

      {/* Column 02: Whoosh / Echo Parameters */}
      <div className="rackcol c2">
        <div className="colhead">
          <h2 id="fxColTitle">{th.type === 'whoosh' ? 'whoosh' : 'echo throw'}</h2>
          <span>02</span>
        </div>

        {th.type === 'whoosh' ? (
          <div id="whooshCtl" className="fxbody">
            <div className="knobs knobs-1">
              <RotaryKnob
                id="wAmt"
                label="Amount"
                value={th.wAmt}
                min={0}
                max={100}
                step={1}
                defaultValue={60}
                displayValue={`${th.wAmt}%`}
                onChange={(v) => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, wAmt: v } }))}
                onCommit={() => onUpdate((p) => p, true)}
              />
            </div>
            <p className="note" id="wNote">
              Builds a rising air swell leading straight into the highlighted reveal word. Drag a
              new word span directly on the LCD waveform above to re-anchor it.
            </p>
          </div>
        ) : (
          <div id="echoCtl" className="fxbody">
            <div className="sublab">Style</div>
            <div className="seg seg-wrap" id="eStyles" role="group" aria-label="Echo throw style">
              {ECHO_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  data-style={st.id}
                  aria-pressed={th.echoStyle === st.id}
                  onClick={() =>
                    onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, echoStyle: st.id } }), true)
                  }
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="knobs">
              <RotaryKnob
                id="eSpeed"
                label="Speed"
                size="sm"
                value={th.eSpeed}
                min={120}
                max={650}
                step={10}
                defaultValue={320}
                displayValue={`${th.eSpeed} ms`}
                onChange={(v) => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, eSpeed: v } }))}
                onCommit={() => onUpdate((p) => p, true)}
              />
              <RotaryKnob
                id="eRep"
                label="Repeats"
                size="sm"
                value={th.eRep}
                min={1}
                max={8}
                step={1}
                defaultValue={4}
                displayValue={String(th.eRep)}
                onChange={(v) => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, eRep: v } }))}
                onCommit={() => onUpdate((p) => p, true)}
              />
              <RotaryKnob
                id="eVol"
                label="Volume"
                size="sm"
                value={th.eVol}
                min={0}
                max={100}
                step={1}
                defaultValue={65}
                displayValue={`${th.eVol}%`}
                onChange={(v) => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, eVol: v } }))}
                onCommit={() => onUpdate((p) => p, true)}
              />
              <RotaryKnob
                id="eTone"
                label="Tone"
                size="sm"
                value={th.eTone}
                min={-6}
                max={6}
                step={1}
                defaultValue={0}
                displayValue={`${th.eTone > 0 ? '+' : ''}${th.eTone}`}
                onChange={(v) => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, eTone: v } }))}
                onCommit={() => onUpdate((p) => p, true)}
              />
              <RotaryKnob
                id="ePitch"
                label="Pitch-drop"
                size="sm"
                value={th.ePitch}
                min={-12}
                max={12}
                step={1}
                defaultValue={-2}
                displayValue={`${th.ePitch > 0 ? '+' : ''}${th.ePitch} st`}
                onChange={(v) => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, ePitch: v } }))}
                onCommit={() => onUpdate((p) => p, true)}
              />
            </div>

            <button
              type="button"
              className="mini"
              id="eReset"
              onClick={() =>
                onUpdate(
                  (p) => ({
                    ...p,
                    throwFx: {
                      ...p.throwFx,
                      echoStyle: 'echo',
                      eSpeed: 320,
                      eRep: 4,
                      eVol: 65,
                      eTone: 0,
                      ePitch: -2,
                    },
                  }),
                  true
                )
              }
            >
              Defaults
            </button>
          </div>
        )}
      </div>

      {/* Column 03: Mix & Export */}
      <div className="rackcol c3">
        <div className="colhead">
          <h2>export</h2>
          <span>03</span>
        </div>
        <div className="sublab">Output mix</div>
        <div className="seg" id="fxModes" role="group" aria-label="Throw mix mode">
          <button
            type="button"
            data-mix="full"
            aria-pressed={th.mix === 'full'}
            onClick={() => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, mix: 'full' } }), true)}
          >
            Full mix
          </button>
          <button
            type="button"
            data-mix="wet"
            aria-pressed={th.mix === 'wet'}
            onClick={() => onUpdate((p) => ({ ...p, throwFx: { ...p.throwFx, mix: 'wet' } }), true)}
          >
            Effect only
          </button>
        </div>
        <p className="note" id="fxModeNote">
          {th.mix === 'full'
            ? 'Renders voice and throw effect together ready for your timeline.'
            : 'Exports only the isolated whoosh or echo tail to drop onto another track.'}
        </p>

        <div className="exportbox">
          <button
            type="button"
            className="download-btn"
            id="fxDownload"
            disabled={!hasAudio || isEncoding}
            onClick={onDownloadWav}
          >
            {downloadLabel}
          </button>
          <p className="dl-filename" id="fxName">
            {downloadFilename}
          </p>
        </div>
      </div>
    </div>
  );
}
