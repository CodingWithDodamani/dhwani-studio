/**
 * SECTION: Export Page
 * Provides 6 tactile encoding option groups:
 * Format (WAV / MP3), Quality (16-bit / 24-bit), Sample rate (48 / 44.1 kHz),
 * Channels (Stereo / Mono), Loudness (-14 / -16 LUFS), and Peak limit (-1 / -2 dB).
 */

import {
  CleanFxState,
  EffectsFxState,
  ExportOptions,
  buildExportSummary,
  estimateExportBytes,
  formatBytes,
} from '../utils/audioEngine';

interface ExportPanelSectionProps {
  fx: CleanFxState;
  efx: EffectsFxState;
  exportOpts: ExportOptions;
  duration: number;
  sampleRate: number;
  sampleCount: number;
  isTrimmed: boolean;
  isEncoding: boolean;
  lufs: number | null;
  peakDb: number | null;
  downloadFilename: string;
  hasAudio: boolean;
  onExportOptsChange: (patch: Partial<ExportOptions>) => void;
  onSelectLoudness: (target: -14 | -16) => void;
  onDownload: () => void;
}

export function ExportPanelSection({
  fx,
  efx,
  exportOpts,
  duration,
  sampleRate,
  sampleCount,
  isTrimmed,
  isEncoding,
  lufs,
  peakDb,
  downloadFilename,
  hasAudio,
  onExportOptsChange,
  onSelectLoudness,
  onDownload,
}: ExportPanelSectionProps) {
  const numChannels = exportOpts.channels === 'stereo' ? 2 : 1;
  const legacyFmt = exportOpts.format === 'mp3' ? 'mp3' : 'wav24';
  const durationSec = sampleRate > 0 ? sampleCount / sampleRate : duration;
  const estSamplesAtTargetRate = Math.round(durationSec * exportOpts.sampleRate);
  const estSize = formatBytes(
    estimateExportBytes(
      estSamplesAtTargetRate,
      exportOpts.sampleRate,
      legacyFmt,
      numChannels,
      exportOpts.bitDepth
    )
  );
  const items = buildExportSummary(
    fx,
    efx,
    duration,
    sampleRate,
    legacyFmt,
    lufs,
    peakDb,
    exportOpts.channels === 'stereo',
    exportOpts
  );

  return (
    <section
      className="panel exportp azx"
      id="exportPanel"
      aria-label="Export"
      data-testid="export-panel"
    >
      <div className="ex-top-row">
        <div className="ex-opts-grid">
          {/* Format */}
          <div className="ex-group">
            <div className="sublab">Format</div>
            <div className="seg ex-seg" role="group" aria-label="Export format">
              <button
                type="button"
                aria-pressed={exportOpts.format === 'wav'}
                onClick={() => onExportOptsChange({ format: 'wav' })}
              >
                WAV
                <small>Best quality</small>
              </button>
              <button
                type="button"
                aria-pressed={exportOpts.format === 'mp3'}
                onClick={() => onExportOptsChange({ format: 'mp3' })}
              >
                MP3
                <small>Small file</small>
              </button>
            </div>
          </div>

          {/* Quality (Bit depth) */}
          <div className="ex-group">
            <div className="sublab">Quality</div>
            <div className="seg ex-seg" role="group" aria-label="Bit depth">
              <button
                type="button"
                disabled={exportOpts.format === 'mp3'}
                aria-pressed={exportOpts.bitDepth === 16}
                onClick={() => onExportOptsChange({ bitDepth: 16 })}
              >
                16 bit
                <small>CD</small>
              </button>
              <button
                type="button"
                disabled={exportOpts.format === 'mp3'}
                aria-pressed={exportOpts.bitDepth === 24}
                onClick={() => onExportOptsChange({ bitDepth: 24 })}
              >
                24 bit
                <small>Studio</small>
              </button>
            </div>
          </div>

          {/* Sample rate */}
          <div className="ex-group">
            <div className="sublab">Sample rate</div>
            <div className="seg ex-seg" role="group" aria-label="Sample rate">
              <button
                type="button"
                aria-pressed={exportOpts.sampleRate === 48000}
                onClick={() => onExportOptsChange({ sampleRate: 48000 })}
              >
                48 kHz
                <small>Video</small>
              </button>
              <button
                type="button"
                aria-pressed={exportOpts.sampleRate === 44100}
                onClick={() => onExportOptsChange({ sampleRate: 44100 })}
              >
                44.1 kHz
                <small>Music · CD</small>
              </button>
            </div>
          </div>

          {/* Channels */}
          <div className="ex-group">
            <div className="sublab">Channels</div>
            <div className="seg ex-seg" role="group" aria-label="Channels">
              <button
                type="button"
                aria-pressed={exportOpts.channels === 'stereo'}
                onClick={() => onExportOptsChange({ channels: 'stereo' })}
              >
                Stereo
                <small>2 channels</small>
              </button>
              <button
                type="button"
                aria-pressed={exportOpts.channels === 'mono'}
                onClick={() => onExportOptsChange({ channels: 'mono' })}
              >
                Mono
                <small>Half the size</small>
              </button>
            </div>
          </div>

          {/* Loudness */}
          <div className="ex-group">
            <div className="sublab">Loudness</div>
            <div className="seg ex-seg" role="group" aria-label="Loudness target">
              <button
                type="button"
                aria-pressed={fx.loud.target === -14}
                onClick={() => onSelectLoudness(-14)}
              >
                −14 LUFS
                <small>YouTube · Reels</small>
              </button>
              <button
                type="button"
                aria-pressed={fx.loud.target === -16}
                onClick={() => onSelectLoudness(-16)}
              >
                −16 LUFS
                <small>Podcast</small>
              </button>
            </div>
          </div>

          {/* Peak limit */}
          <div className="ex-group">
            <div className="sublab">Peak limit</div>
            <div className="seg ex-seg" role="group" aria-label="Peak limit ceiling">
              <button
                type="button"
                aria-pressed={exportOpts.peakCeilingDb === -1}
                onClick={() => onExportOptsChange({ peakCeilingDb: -1 })}
              >
                −1 dB
                <small>YouTube · Spotify</small>
              </button>
              <button
                type="button"
                aria-pressed={exportOpts.peakCeilingDb === -2}
                onClick={() => onExportOptsChange({ peakCeilingDb: -2 })}
              >
                −2 dB
                <small>Extra safe</small>
              </button>
            </div>
          </div>
        </div>

        {/* Download CTA column */}
        <div className="ex-cta-box">
          <button
            type="button"
            className="download-btn"
            id="exportDownloadBtn"
            disabled={!hasAudio || isEncoding}
            onClick={onDownload}
          >
            {isEncoding
              ? 'encoding mp3…'
              : exportOpts.format === 'wav'
              ? 'download wav'
              : 'download mp3'}
          </button>
          <p className="dl-filename">
            {downloadFilename} · about {estSize}
          </p>
          {exportOpts.format === 'mp3' && (
            <p className="note">192 kbps CBR MP3 encoded offline via LAME JS.</p>
          )}
        </div>
      </div>

      {/* Your file & active processing chain */}
      <div className="ex-summary">
        <div className="sublab">
          Your file{isTrimmed ? ' · trimmed' : ''}
        </div>
        <ul className="exlist" id="exList">
          {items.map((item) => (
            <li key={item.label} className={item.active ? '' : 'muted-item'}>
              <span>{item.label}</span>
              <b>{item.value}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
