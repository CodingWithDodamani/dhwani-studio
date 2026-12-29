/**
 * SHARED HARDWARE CONTROL: Tactile Cone Rotary Knob
 *
 * Supports vertical pointer drag (Shift for 0.25x fine control),
 * mousewheel steps, keyboard navigation (Arrow/Page/Home/End), and double-click reset.
 */

import React, { useRef } from 'react';
import { clampAndSnapKnobValue, valueToKnobDeg } from '../utils/audioEngine';

interface RotaryKnobProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  displayValue: string;
  size?: 'lg' | 'sm';
  hideCaption?: boolean;
  disabled?: boolean;
  dimmed?: boolean;
  onChange: (nextVal: number) => void;
  onCommit?: (finalVal: number) => void;
}

const TICK_INDICES = Array.from({ length: 11 }, (_, i) => i);

export function RotaryKnob({
  id,
  label,
  value,
  min,
  max,
  step,
  defaultValue,
  displayValue,
  size = 'lg',
  hideCaption = false,
  disabled = false,
  dimmed = false,
  onChange,
  onCommit,
}: RotaryKnobProps) {
  const dragRef = useRef<{ startY: number; startVal: number; moved: boolean } | null>(null);
  const wheelTimerRef = useRef<number | null>(null);

  const deg = valueToKnobDeg(value, min, max);

  const commitChange = (nextVal: number) => {
    const snapped = clampAndSnapKnobValue(nextVal, min, max, step);
    if (snapped !== value) {
      onChange(snapped);
      return snapped;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startVal: value, moved: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const fine = e.shiftKey ? 0.25 : 1;
    const delta = ((drag.startY - e.clientY) / 160) * (max - min) * fine;
    const updated = commitChange(drag.startVal + delta);
    if (updated !== null) {
      drag.moved = true;
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag && drag.moved && onCommit) {
      onCommit(value);
    }
    dragRef.current = null;
  };

  const handleDoubleClick = () => {
    if (disabled) return;
    const updated = commitChange(defaultValue);
    if (updated !== null && onCommit) {
      onCommit(updated);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? step : -step;
    const updated = commitChange(value + delta);
    if (updated !== null && onCommit) {
      if (wheelTimerRef.current) window.clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = window.setTimeout(() => onCommit(updated), 350);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const bigStep = (max - min) / 10;
    let target: number | null = null;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') target = value + step;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') target = value - step;
    else if (e.key === 'PageUp') target = value + bigStep;
    else if (e.key === 'PageDown') target = value - bigStep;
    else if (e.key === 'Home') target = min;
    else if (e.key === 'End') target = max;
    if (target === null) return;
    e.preventDefault();
    const updated = commitChange(target);
    if (updated !== null && onCommit) {
      onCommit(updated);
    }
  };

  return (
    <div className={`slider kn${dimmed ? ' dimmed' : ''}`}>
      <div
        className={`knob${size === 'sm' ? ' sm' : ''}`}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={displayValue}
        aria-disabled={disabled ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
      >
        {TICK_INDICES.map((i) => (
          <i
            key={i}
            className={`tk${i % 5 === 0 ? ' big' : ''}`}
            style={{ transform: `rotate(${-135 + i * 27}deg)` }}
            aria-hidden="true"
          />
        ))}
        <div className="cone">
          <div className="top" />
          <div className="rot" style={{ transform: `rotate(${deg}deg)` }}>
            <i className="ind" />
          </div>
        </div>
      </div>
      <input
        type="range"
        className="vh"
        id={id}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        tabIndex={-1}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {!hideCaption && (
        <>
          <label htmlFor={id}>{label}</label>
          <span className="val">{displayValue}</span>
        </>
      )}
    </div>
  );
}
