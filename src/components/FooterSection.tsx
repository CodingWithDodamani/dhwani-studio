/**
 * SECTION: Footer — ಧ್ವನಿ (Dhvani) Studio
 */

export function FooterSection() {
  return (
    <footer className="foot" data-testid="site-footer">
      <span>
        100% local in your browser — never uploaded. MP3 export uses{' '}
        <a
          href="https://lame.sourceforge.io"
          target="_blank"
          rel="noopener noreferrer"
        >
          LAME
        </a>{' '}
        (LGPL).
      </span>
      <span className="foot-links">
        <a href="#support" onClick={(e) => e.preventDefault()}>
          Support ♥
        </a>
        <span>
          <a href="#home" onClick={(e) => e.preventDefault()}>
            ಧ್ವನಿ (Dhvani) Studio
          </a>
        </span>
      </span>
    </footer>
  );
}
