/**
 * SHARED HARDWARE WIDGET: Tactile 1-Octave Mini Piano Keyboard
 * Lets users visually select the Auto-Tune root key (C through B).
 */

interface MiniPianoKeyboardProps {
  selectedKey: number | 'auto';
  disabled?: boolean;
  onSelectKey: (keyIdx: number) => void;
  onBlockedClick?: () => void;
}

const WHITE_KEYS: ReadonlyArray<{ idx: number; note: string }> = [
  { idx: 0, note: 'C' },
  { idx: 2, note: 'D' },
  { idx: 4, note: 'E' },
  { idx: 5, note: 'F' },
  { idx: 7, note: 'G' },
  { idx: 9, note: 'A' },
  { idx: 11, note: 'B' },
];

// Position expressed as percentage across the 7 white-key octave width
const BLACK_KEYS: ReadonlyArray<{ idx: number; note: string; leftPct: number }> = [
  { idx: 1, note: 'C#', leftPct: (1 / 7) * 100 },
  { idx: 3, note: 'D#', leftPct: (2 / 7) * 100 },
  { idx: 6, note: 'F#', leftPct: (4 / 7) * 100 },
  { idx: 8, note: 'G#', leftPct: (5 / 7) * 100 },
  { idx: 10, note: 'A#', leftPct: (6 / 7) * 100 },
];

export function MiniPianoKeyboard({
  selectedKey,
  disabled = false,
  onSelectKey,
  onBlockedClick,
}: MiniPianoKeyboardProps) {
  const handlePick = (idx: number) => {
    if (disabled && onBlockedClick) {
      onBlockedClick();
    }
    onSelectKey(idx);
  };

  return (
    <div
      className={`mini-piano${disabled ? ' dimmed' : ''}`}
      role="group"
      aria-label="Auto-tune musical key keyboard"
    >
      <div className="mp-whites">
        {WHITE_KEYS.map((k) => {
          const active = selectedKey === k.idx;
          return (
            <button
              key={k.idx}
              type="button"
              className={`mp-key mp-white${active ? ' active' : ''}`}
              aria-pressed={active}
              aria-label={`Key ${k.note}`}
              title={k.note}
              onClick={() => handlePick(k.idx)}
            >
              <span className="mp-note">{k.note}</span>
            </button>
          );
        })}
      </div>
      <div className="mp-blacks" aria-hidden="false">
        {BLACK_KEYS.map((k) => {
          const active = selectedKey === k.idx;
          return (
            <button
              key={k.idx}
              type="button"
              className={`mp-key mp-black${active ? ' active' : ''}`}
              style={{ left: `${k.leftPct}%` }}
              aria-pressed={active}
              aria-label={`Key ${k.note}`}
              title={k.note}
              onClick={() => handlePick(k.idx)}
            />
          );
        })}
      </div>
    </div>
  );
}
