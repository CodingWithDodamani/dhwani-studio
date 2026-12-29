/**
 * Semicircular L-M-R Stereo Field Goniometer / Vectorscope Gauge
 * Matches the tactile LCD aesthetic inside the Effects -> Width module.
 */

interface StereoWidthGaugeProps {
  active: boolean;
  amount: number; // 0..100
  isPlaying: boolean;
}

export function StereoWidthGauge({ active, amount, isPlaying }: StereoWidthGaugeProps) {
  const norm = active ? Math.max(0, Math.min(1, amount / 100)) : 0;
  // Half-angle of stereo spread lobe (in degrees from vertical Mid axis)
  const spreadDeg = norm * 62;
  const cx = 80;
  const cy = 72;
  const r = 56;

  const toXY = (degFromMid: number, radius: number) => {
    const rad = ((degFromMid - 90) * Math.PI) / 180;
    return [cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius];
  };

  const [lx, ly] = toXY(-spreadDeg, r * (0.42 + norm * 0.52));
  const [rx, ry] = toXY(spreadDeg, r * (0.42 + norm * 0.52));
  const [mx, my] = toXY(0, r * 0.9);

  // Inner reference arcs
  const buildArc = (radius: number) =>
    `M ${(cx - radius).toFixed(1)} ${cy} A ${radius} ${radius} 0 0 1 ${(cx + radius).toFixed(1)} ${cy}`;

  // Lobe fan shape showing L-M-R stereo energy envelope
  const lobePath = `M ${cx} ${cy} Q ${((cx + lx) * 0.5 - norm * 12).toFixed(1)} ${(
    (cy + ly) * 0.5 -
    10
  ).toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)} Q ${mx.toFixed(1)} ${(
    my -
    10 -
    norm * 6
  ).toFixed(1)} ${rx.toFixed(1)} ${ry.toFixed(1)} Q ${((cx + rx) * 0.5 + norm * 12).toFixed(1)} ${(
    (cy + ry) * 0.5 -
    10
  ).toFixed(1)} ${cx} ${cy} Z`;

  return (
    <div
      className={`width-scope${active ? ' on' : ''}${isPlaying && active ? ' live' : ''}`}
      aria-label={`Stereo width field ${active ? `${amount}%` : 'mono'}`}
    >
      <svg viewBox="0 0 160 82" role="img" aria-hidden="true">
        <path d={buildArc(56)} className="ws-grid" />
        <path d={buildArc(40)} className="ws-grid-dim" />
        <path d={buildArc(24)} className="ws-grid-dim" />
        <line x1={cx} y1={cy} x2={cx} y2={cy - r} className="ws-grid-mid" />
        <line
          x1={cx}
          y1={cy}
          x2={toXY(-45, r)[0]}
          y2={toXY(-45, r)[1]}
          className="ws-grid-dim"
        />
        <line
          x1={cx}
          y1={cy}
          x2={toXY(45, r)[0]}
          y2={toXY(45, r)[1]}
          className="ws-grid-dim"
        />
        <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} className="ws-grid" />

        {active && norm > 0.01 ? (
          <>
            <path d={lobePath} className="ws-lobe" />
            <line x1={cx} y1={cy} x2={lx} y2={ly} className="ws-ray" />
            <line x1={cx} y1={cy} x2={rx} y2={ry} className="ws-ray" />
          </>
        ) : (
          <line x1={cx} y1={cy} x2={cx} y2={cy - 44} className="ws-mono-needle" />
        )}

        <text x={cx - r - 3} y={cy + 2} textAnchor="end" className="ws-label">
          L
        </text>
        <text x={cx} y={cy - r - 5} textAnchor="middle" className="ws-label">
          M
        </text>
        <text x={cx + r + 3} y={cy + 2} textAnchor="start" className="ws-label">
          R
        </text>
        <circle cx={cx} cy={cy} r={2.4} className="ws-hub" />
      </svg>
    </div>
  );
}
