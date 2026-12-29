/**
 * SECTION: Contextual Bottom Page Navigation Dock (Clean · Effects [N] · Export)
 * Shows Save my settings / Default on Clean and FX off on Effects.
 */

import { StudioPage } from '../utils/audioEngine';

interface PageBarDockProps {
  activePage: StudioPage;
  activeEffectsCount: number;
  onSelectPage: (page: Exclude<StudioPage, 'guide'>) => void;
  onResetAllEffects: () => void;
  onSaveSettings: () => void;
  onResetDefaults: () => void;
}

export function PageBarDock({
  activePage,
  activeEffectsCount,
  onSelectPage,
  onResetAllEffects,
  onSaveSettings,
  onResetDefaults,
}: PageBarDockProps) {
  const current = activePage === 'guide' ? null : activePage;

  return (
    <div className="pagebar" aria-label="Studio pages">
      <div className="pagebar-spacer" aria-hidden="true" />

      <div className="seg tabsel" id="pageSel" role="group" aria-label="Pages">
        <button
          type="button"
          data-page="clean"
          aria-pressed={current === 'clean'}
          title="Clean the voice: noise, clicks, EQ, loudness"
          onClick={() => onSelectPage('clean')}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M1 10C2.5 6 4 6 5.5 10S8.5 14 10 10" />
            <path
              d="M12 1.5 13 4.5 16 5.5 13 6.5 12 9.5 11 6.5 8 5.5 11 4.5ZM5.5 .8 6 2.2 7.4 2.7 6 3.2 5.5 4.6 5 3.2 3.6 2.7 5 2.2Z"
              className="fill-icon"
            />
          </svg>
          <span>Clean</span>
        </button>

        <button
          type="button"
          data-page="effects"
          aria-pressed={current === 'effects'}
          title="Reverb, delay, character, choir, pitch, and auto-tune"
          onClick={() => onSelectPage('effects')}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 8h1.5M4.5 5v6M7 3v10M9.5 5.5v5M12 7v2M14 8h0" />
          </svg>
          <span>Effects</span>
          <span
            className={`dock-count${activeEffectsCount > 0 ? ' active' : ''}`}
            aria-label={`${activeEffectsCount} active effects`}
          >
            {activeEffectsCount}
          </span>
        </button>

        <button
          type="button"
          data-page="export"
          aria-pressed={current === 'export'}
          title="Review settings and download the finished file"
          onClick={() => onSelectPage('export')}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 2.5v8M4.8 7.5 8 10.7l3.2-3.2M3 13.5h10" />
          </svg>
          <span>Export</span>
        </button>
      </div>

      <div className="pagebar-actions">
        {current === 'clean' && (
          <>
            <button type="button" className="mini" onClick={onSaveSettings}>
              Save my settings
            </button>
            <button type="button" className="mini" onClick={onResetDefaults}>
              Default
            </button>
          </>
        )}
        {current === 'effects' && (
          <button
            type="button"
            className="mini fx-off-btn"
            disabled={activeEffectsCount === 0}
            onClick={onResetAllEffects}
          >
            FX off
          </button>
        )}
      </div>
    </div>
  );
}
