/**
 * SECTION: Header & Navigation — ಧ್ವನಿ (Dhvani) Studio
 */

import { useEffect, useRef, useState } from 'react';
import { CleanMode, StudioPage } from '../utils/audioEngine';

export type ThemeMode = 'light' | 'dark';

const MOBILE_MEDIA_QUERY = '(max-width: 720px)';

export const HEADER_CONTENT = {
  brandTitle: 'ಧ್ವನಿ Studio',
  modes: [
    { id: 'basic' as const, label: 'Basic', title: 'The essentials: noise, voice preset, loudness' },
    { id: 'advanced' as const, label: 'Advanced', title: 'Every control: hum, room tone, 10-band EQ, saturation' },
    { id: 'fx' as const, label: 'FX', title: 'Creative throws: whoosh-in and echo on a word' },
  ],
  guideLink: {
    label: 'Guide',
    unitLabel: 'Back to studio',
    href: '#guide',
    title: 'How to use ಧ್ವನಿ (Dhvani) Studio (opens the user guide)',
  },
  supportLink: {
    label: 'Support',
    href: '#support',
    title: 'Support project (placeholder link)',
  },
  themeButton: {
    toDarkLabel: 'Dark',
    toLightLabel: 'Light',
    ariaLabel: 'Switch light or dark theme',
    title: 'Light / dark',
  },
  menuToggle: {
    label: 'Menu',
    closeLabel: 'Close',
    openAria: 'Open navigation menu',
    closeAria: 'Close navigation menu',
  },
};

interface HeaderSectionProps {
  page: StudioPage;
  mode: CleanMode;
  onModeChange: (mode: CleanMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onToggleGuide: () => void;
}

export function HeaderSection({
  page,
  mode,
  onModeChange,
  theme,
  onToggleTheme,
  onToggleGuide,
}: HeaderSectionProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(MOBILE_MEDIA_QUERY).matches : false
  );
  const headerRef = useRef<HTMLElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  // Sync breakpoint state and auto-close menu when resizing to tablet/desktop
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      if (!e.matches) {
        setIsMenuOpen(false);
      }
    };
    setIsMobile(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Close on Escape key or outside click while mobile menu is open
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        toggleRef.current?.focus();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isMenuOpen]);

  const handleModeSelect = (nextMode: CleanMode) => {
    onModeChange(nextMode);
    if (isMobile) setIsMenuOpen(false);
  };

  const handleGuideClick = () => {
    onToggleGuide();
    if (isMobile) setIsMenuOpen(false);
  };

  const handleSupportClick = () => {
    if (isMobile) setIsMenuOpen(false);
  };

  const panelHidden = isMobile && !isMenuOpen;

  return (
    <header
      ref={headerRef}
      className={`unit-header${isMenuOpen ? ' menu-open' : ''}`}
      data-testid="unit-header"
    >
      <div className="hdr-top">
        <h1 className="brand-title">{HEADER_CONTENT.brandTitle}</h1>

        <button
          ref={toggleRef}
          type="button"
          className="mini nav-toggle"
          aria-expanded={isMenuOpen}
          aria-controls="hdrNavPanel"
          aria-label={isMenuOpen ? HEADER_CONTENT.menuToggle.closeAria : HEADER_CONTENT.menuToggle.openAria}
          onClick={() => setIsMenuOpen((prev) => !prev)}
        >
          <span className="hb-icon" aria-hidden="true">
            <span className="hb-line hb-top" />
            <span className="hb-line hb-mid" />
            <span className="hb-line hb-bot" />
          </span>
          <span className="nav-toggle-label">
            {isMenuOpen ? HEADER_CONTENT.menuToggle.closeLabel : HEADER_CONTENT.menuToggle.label}
          </span>
        </button>
      </div>

      <div
        id="hdrNavPanel"
        className={`hdr-collapse${isMenuOpen ? ' is-open' : ''}`}
        data-open={isMenuOpen ? 'true' : 'false'}
        aria-hidden={panelHidden || undefined}
      >
        <div className="hdr-collapse-inner">
          <div className="hdr-panel-row">
            {page === 'clean' && (
              <div
                className="seg tabsel hdr-mode-seg"
                id="modeSel"
                role="group"
                aria-label="Basic, advanced, or FX controls"
              >
                {HEADER_CONTENT.modes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-mode={m.id}
                    aria-pressed={mode === m.id}
                    title={m.title}
                    onClick={() => handleModeSelect(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            <nav className="hdr-right" aria-label="Primary header navigation">
              <a
                className="mini guidebtn"
                id="guideLink"
                href={HEADER_CONTENT.guideLink.href}
                aria-current={page === 'guide' ? 'page' : undefined}
                title={HEADER_CONTENT.guideLink.title}
                onClick={(e) => {
                  e.preventDefault();
                  handleGuideClick();
                }}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2.5 3.2c1.8-.6 3.7-.4 5.5.8v9.3c-1.8-1.2-3.7-1.4-5.5-.8zM13.5 3.2c-1.8-.6-3.7-.4-5.5.8v9.3c1.8-1.2 3.7-1.4 5.5-.8z" />
                </svg>
                <span>
                  {page === 'guide'
                    ? HEADER_CONTENT.guideLink.unitLabel
                    : HEADER_CONTENT.guideLink.label}
                </span>
              </a>

              <a
                className="mini guidebtn"
                id="supportLink"
                href={HEADER_CONTENT.supportLink.href}
                title={HEADER_CONTENT.supportLink.title}
                onClick={(e) => {
                  e.preventDefault();
                  handleSupportClick();
                }}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 13.6C8 13.6 2 10.2 2 5.9 2 4 3.5 2.6 5.3 2.6 6.4 2.6 7.4 3.2 8 4.1 8.6 3.2 9.6 2.6 10.7 2.6 12.5 2.6 14 4 14 5.9 14 10.2 8 13.6 8 13.6Z" />
                </svg>
                <span>{HEADER_CONTENT.supportLink.label}</span>
              </a>

              <button
                type="button"
                className="mini themebtn"
                id="themeBtn"
                aria-label={HEADER_CONTENT.themeButton.ariaLabel}
                title={HEADER_CONTENT.themeButton.title}
                onClick={onToggleTheme}
              >
                <svg className="sun" viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="8" cy="8" r="3" />
                  <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" />
                </svg>
                <svg className="moon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M13.5 9.8A5.8 5.8 0 0 1 6.2 2.5a5.8 5.8 0 1 0 7.3 7.3z" />
                </svg>
                <span id="themeLabel">
                  {theme === 'dark'
                    ? HEADER_CONTENT.themeButton.toLightLabel
                    : HEADER_CONTENT.themeButton.toDarkLabel}
                </span>
              </button>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
