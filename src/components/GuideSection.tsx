/**
 * SECTION: User Guide — ಧ್ವನಿ (Dhvani) Studio (6 chapters)
 */

interface GuideSectionProps {
  onOpenUnit: () => void;
}

export function GuideSection({ onOpenUnit }: GuideSectionProps) {
  return (
    <div className="guide-shell" data-testid="guide-view">
      <div className="guide-top">
        <div className="guide-topin">
          <a
            className="guide-brand"
            href="#studio"
            onClick={(e) => {
              e.preventDefault();
              onOpenUnit();
            }}
          >
            ಧ್ವನಿ (Dhvani) Studio <small>guide</small>
          </a>
          <nav className="guide-nav" aria-label="Guide section anchors">
            <a href="#start">Quick start</a>
            <a href="#player">The player</a>
            <a href="#clean">Clean page</a>
            <a href="#effects">Effects page</a>
            <a href="#export">Export page</a>
            <a href="#help">Shortcuts &amp; tips</a>
          </nav>
          <a
            className="guide-btn"
            href="#support"
            onClick={(e) => e.preventDefault()}
          >
            Support
          </a>
          <button type="button" className="guide-btn or" onClick={onOpenUnit}>
            Open studio
          </button>
        </div>
      </div>

      <main className="guide-main">
        <div className="guide-hero">
          <div>
            <h2>ಧ್ವನಿ (Dhvani) Studio user guide</h2>
            <p>Clean, shape, and export broadcast-ready voice audio directly in your browser.</p>
          </div>
          <div className="guide-actions">
            <a
              className="guide-btn"
              href="#download-pdf"
              onClick={(e) => e.preventDefault()}
            >
              Download PDF
            </a>
            <button type="button" className="guide-btn or" onClick={onOpenUnit}>
              Back to studio
            </button>
          </div>
        </div>

        {/* 01 · Quick start */}
        <section className="guide-section" id="start">
          <div className="guide-kicker">01 · Quick start</div>
          <h2>Your first clean file in a minute</h2>
          <p className="guide-lead">
            The studio loads immediately with a sample voice clip so you can test every switch,
            knob, preset, and effect before opening your own audio or video.
          </p>
          <div className="guide-steps">
            <div className="guide-step">
              <div className="n">1</div>
              <div>
                <h3>Open or record</h3>
                <p>Click Open file, drag a WAV/MP3/M4A/MP4/MOV anywhere, or record raw mic audio with Rec.</p>
              </div>
            </div>
            <div className="guide-step">
              <div className="n">2</div>
              <div>
                <h3>Clean &amp; compare</h3>
                <p>Start on Clean (Basic or Advanced). Press Space to play and toggle Before / After with level-match.</p>
              </div>
            </div>
            <div className="guide-step">
              <div className="n">3</div>
              <div>
                <h3>Add space or throws</h3>
                <p>Open Effects from the bottom dock for Reverb, Delay, Character, Choir, Pitch, Auto-tune, or switch to FX for throws.</p>
              </div>
            </div>
            <div className="guide-step">
              <div className="n">4</div>
              <div>
                <h3>Check &amp; download</h3>
                <p>Switch to Export, confirm loudness and active stages, then click download wav or download mp3.</p>
              </div>
            </div>
          </div>
          <div className="guide-note">
            <b>Private by design:</b> Your audio and video stay inside your browser tab and are never uploaded.
          </div>
        </section>

        {/* 02 · The player */}
        <section className="guide-section" id="player">
          <div className="guide-kicker">02 · The player</div>
          <h2>Screen, meter and keys</h2>
          <div className="guide-legend">
            <div><span className="guide-num">1</span><span><b>LCD screen.</b> Amber when processing is active, unlit grey when bypassed, soft green during Manual clean.</span></div>
            <div><span className="guide-num">2</span><span><b>Zoom &amp; Spectrum.</b> Zoom in/out/fit to inspect clicks; switch Waveform or Spectrum in Advanced mode.</span></div>
            <div><span className="guide-num">3</span><span><b>Analog VU &amp; PPM.</b> Track average loudness on the needle and true sample peaks on the dual L/R bar.</span></div>
            <div><span className="guide-num">4</span><span><b>Transport &amp; Undo.</b> Play, Stop, Loop, Effects bypass (B), Undo/Redo, Manual clean, Rec, and Open file.</span></div>
            <div><span className="guide-num">5</span><span><b>Before / After A/B.</b> Compare dry vs. processed audio accurately with Before level-match enabled.</span></div>
            <div><span className="guide-num">6</span><span><b>Bottom page tabs.</b> Jump cleanly between Clean, Effects, and Export without interrupting playback.</span></div>
          </div>
        </section>

        {/* 03 · Clean page */}
        <section className="guide-section" id="clean">
          <div className="guide-kicker">03 · Clean page</div>
          <h2>Cleanup · Tone · EQ · FX Throws</h2>
          <div className="guide-cols">
            <div>
              <h3>Cleanup</h3>
              <p>Noise reduction uses overlap-add STFT spectral subtraction with automatic noise-floor estimation, paired with 4-stage harmonic biquad notch filters for 50/60 Hz hum.</p>
              <p>Clicks detects and softens sharp mouth transients. Switch Small or Large and tune Sensitivity in Advanced mode. Enable Hum (50/60 Hz) or subtle Room tone when needed.</p>
            </div>
            <div>
              <h3>Voice EQ &amp; 10-band EQ</h3>
              <p>Choose one of ten built-in presets, toggle Low cut (80 Hz) or Pro Tone, shape Warmth, Clarity, and Air, or dial in the sweepable parametric band and 10 vertical faders.</p>
              <p>Save custom EQ curves locally in your browser and restore them anytime from the amber preset strip.</p>
            </div>
          </div>
          <table className="guide-table">
            <thead>
              <tr>
                <th>Preset</th>
                <th>Best for</th>
                <th>Preset</th>
                <th>Best for</th>
              </tr>
            </thead>
            <tbody>
              <tr><td><b>Natural</b></td><td>Balanced everyday voice</td><td><b>Deep Voice</b></td><td>Chest weight &amp; authority</td></tr>
              <tr><td><b>Flat</b></td><td>Neutral unmodified curve</td><td><b>Bright / YouTube</b></td><td>Crisp mobile speaker cut</td></tr>
              <tr><td><b>Warm</b></td><td>Smooths harsh upper mids</td><td><b>Phone Call</b></td><td>Tight bandpass effect</td></tr>
              <tr><td><b>Clear</b></td><td>Lifts muddiness &amp; boom</td><td><b>Remove Boom</b></td><td>Trims low-end proximity</td></tr>
              <tr><td><b>Radio / Podcast</b></td><td>Broadcast sheen &amp; punch</td><td><b>Broadcast</b></td><td>Full announcer profile</td></tr>
            </tbody>
          </table>
        </section>

        {/* 04 · Effects page */}
        <section className="guide-section" id="effects">
          <div className="guide-kicker">04 · Effects page</div>
          <h2>Space &amp; depth · Voice</h2>
          <div className="guide-cols">
            <div>
              <h3>Space &amp; depth</h3>
              <p><b>Reverb</b> includes nine spaces from tight Booth and Room to Dome, Stone Hall, Cathedral, and Cave with Amount, Size, and Tone knobs.</p>
              <p><b>Delay / Echo</b> adds rhythmic slapbacks or repeats. Pair with <b>Width</b> and <b>Ending</b> fade in/out to polish intros and outros.</p>
            </div>
            <div>
              <h3>Voice shaping</h3>
              <p><b>Character</b> transforms timbre with Radio, Walkie, Megaphone, Vinyl, Lo-fi, Robot, Underwater, Next room, and Far away.</p>
              <p><b>Choir</b> layers 2, 4, or 6 detuned voices. <b>Pitch</b> shifts semitones/formant with five quick presets, and <b>Auto-tune</b> offers Hard or Natural scale locking.</p>
            </div>
          </div>
          <div className="guide-note green">
            <b>Creative Throws (FX tab on Clean):</b> Highlight a reveal word on the waveform to add a rising Whoosh-in swell or dramatic Echo throw, and export either Full mix or Effect only.
          </div>
        </section>

        {/* 05 · Export page */}
        <section className="guide-section" id="export">
          <div className="guide-kicker">05 · Export page</div>
          <h2>Format and download</h2>
          <p>
            Review every active cleanup stage, effect, duration, sample rate, estimated file size, and
            output loudness/peak before downloading. Real 24-bit PCM WAV export runs directly in your browser.
          </p>
          <p className="note">
            <strong>100% local &amp; offline:</strong> Download real 24-bit WAV (mono or true
            stereo) or genuine 192 kbps MP3 encoded directly in your browser with zero uploads.
          </p>
        </section>

        {/* 06 · Shortcuts & tips */}
        <section className="guide-section" id="help">
          <div className="guide-kicker">06 · Shortcuts &amp; tips</div>
          <h2>Work faster</h2>
          <table className="guide-table">
            <tbody>
              <tr><td><kbd className="guide-kbd">Space</kbd></td><td>Play / pause</td></tr>
              <tr><td><kbd className="guide-kbd">B</kbd></td><td>Toggle Effects bypass (before / after)</td></tr>
              <tr><td><kbd className="guide-kbd">Ctrl/⌘ Z</kbd></td><td>Undo</td></tr>
              <tr><td><kbd className="guide-kbd">Shift Ctrl/⌘ Z</kbd></td><td>Redo</td></tr>
              <tr><td><kbd className="guide-kbd">+ / − / 0</kbd></td><td>Zoom in, zoom out, fit whole file</td></tr>
              <tr><td><kbd className="guide-kbd">Esc</kbd></td><td>Exit Manual clean</td></tr>
              <tr><td><kbd className="guide-kbd">Knobs</kbd></td><td>Drag vertically, hold Shift for fine control, double-click to reset</td></tr>
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
