/**
 * Reusable recessed amber LCD preset stepper (<  Label  NN/MM ▼  >)
 * Shared across Voice EQ, Reverb (9 spaces), and Character (9 presets).
 */

export interface PresetStepperOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface PresetStepperProps {
  label: string;
  counter: string;
  value: string;
  options: PresetStepperOption[];
  ariaLabel: string;
  onStep: (dir: -1 | 1) => void;
  onSelect: (value: string) => void;
  onDisabledInteract?: () => void;
  disabled?: boolean;
}

export function PresetStepper({
  label,
  counter,
  value,
  options,
  ariaLabel,
  onStep,
  onSelect,
  onDisabledInteract,
  disabled = false,
}: PresetStepperProps) {
  return (
    <div
      className="pstrip"
      onClick={() => {
        if (disabled && onDisabledInteract) onDisabledInteract();
      }}
    >
      <button
        type="button"
        className="key psk"
        aria-label={`Previous ${ariaLabel}`}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          onStep(-1);
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M10.5 3 5 8l5.5 5z" />
        </svg>
      </button>
      <div className="pscr">
        <span>{label}</span>
        <small>{counter}</small>
        <i aria-hidden="true">▼</i>
        <select
          aria-label={ariaLabel}
          value={value}
          disabled={disabled}
          onChange={(e) => onSelect(e.target.value)}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className="key psk"
        aria-label={`Next ${ariaLabel}`}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          onStep(1);
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M5.5 3 11 8l-5.5 5z" />
        </svg>
      </button>
    </div>
  );
}
