import React, { useEffect, useMemo, useRef, useState } from 'react';
import './WheelWidget.scss';

/**
 * WheelWidget — 8-segment SVG spinner.
 *
 * Rendering
 * ---------
 * Each segment is an SVG `<path>` wedge (arc + two radii). Labels live
 * on the same `<g>` as the wedge so they rotate with the wheel, and
 * they're re-rotated back at the segment midpoint so they read
 * upright. The landing pointer sits outside the `<svg>` so it stays
 * fixed while the wheel turns.
 *
 * Animation
 * ---------
 * `transform: rotate(Xdeg)` with a bouncy cubic-bezier on `transition`.
 * On spin, we compute `target = segment_center_offset + 5 extra turns`
 * so the wheel over-rotates for drama and lands on the winning
 * segment. When `prefers-reduced-motion` is active we short-circuit
 * the rotation entirely and just flash the landing segment.
 *
 * Accessibility
 * -------------
 * The SPIN button is a plain `<button>` — aria-label updates during
 * spin so screen readers announce "spinning" / "stopped on ₱100". The
 * wheel itself has `aria-hidden` because the button's label carries
 * the semantic payload.
 */

export interface WheelSegment {
  segmentIdx: number;
  label: string;
  /** 0=empty, 1=cash, 2=bonus, 3=free-spin, 4=re-spin */
  prizeType: number;
  prizeAmount: number;
  weight?: number;
}

export interface WheelWidgetProps {
  segments: WheelSegment[];
  /** Index to land on after the spin animation completes. */
  landingIdx: number | null;
  /** Fires once the settle animation ends (or immediately if reduced-motion). */
  onSettle?: (idx: number) => void;
  /** Called when the user presses the SPIN button. */
  onSpin: () => void;
  disabled?: boolean;
  /** Small hint line under the button ("Come back tomorrow" etc). */
  hint?: string;
  /** Button label — default "SPIN". */
  buttonLabel?: string;
  /** When true, disable animation + flash the landing segment instead. */
  reducedMotion?: boolean;
}

// Alternating segment fills — gold + plum + teal accents so adjacent
// wedges always contrast.
const SEG_FILLS = [
  '#F7B500', '#3b1e6e', '#FFD166', '#4c2a80',
  '#FF6B35', '#2dee88', '#FFB347', '#6d3bbd',
];

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function wedgePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const [sx, sy] = polar(cx, cy, r, startDeg);
  const [ex, ey] = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M${cx},${cy} L${sx.toFixed(2)},${sy.toFixed(2)} A${r},${r} 0 ${large} 1 ${ex.toFixed(2)},${ey.toFixed(2)} Z`;
}

const VIEW = 200;
const CX = VIEW / 2;
const CY = VIEW / 2;
const RADIUS = 96;

const WheelWidget: React.FC<WheelWidgetProps> = ({
  segments,
  landingIdx,
  onSettle,
  onSpin,
  disabled,
  hint,
  buttonLabel = 'SPIN',
  reducedMotion = false,
}) => {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [flashIdx, setFlashIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const settledRef = useRef(false);

  const count = segments.length || 8;
  const step = 360 / count;

  // When landingIdx changes (caller received server response), kick off
  // the settle animation. We always rotate forward (accumulating across
  // multiple spins) so the wheel never appears to "snap back" when the
  // server returns a smaller index than last time.
  useEffect(() => {
    if (landingIdx === null || landingIdx === undefined) return;
    if (reducedMotion) {
      setFlashIdx(landingIdx);
      onSettle?.(landingIdx);
      const t = window.setTimeout(() => setFlashIdx(null), 1800);
      return () => window.clearTimeout(t);
    }

    settledRef.current = false;
    setSpinning(true);

    // Current rotation normalized to [0, 360). We always add ≥5 full
    // turns on top so the user sees a real spin even when the previous
    // and new landings are the same segment.
    const TURNS = 5;
    const current = ((rotation % 360) + 360) % 360;
    // The pointer sits at the top (0°). To park segment `landingIdx`
    // under the pointer, the wheel needs to end rotated so that the
    // segment's *mid-angle* = 0°. Segment i's mid is at i*step + step/2
    // degrees clockwise from the 12-o'clock mark pre-rotation.
    const segMid = landingIdx * step + step / 2;
    // Negative rotation (counter-clockwise) parks a clockwise segment
    // under the top pointer — express as "how much more CCW to add".
    const baseOffset = (360 - segMid) % 360;
    const delta = TURNS * 360 + ((baseOffset - current + 360) % 360);
    const next = rotation + delta;
    setRotation(next);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landingIdx, reducedMotion]);

  // Attach transitionend to know when the spin is over. A safety
  // timeout also fires in case the browser suppresses transitionend
  // (tab backgrounded, etc).
  useEffect(() => {
    if (!spinning) return;
    const el = svgRef.current;
    if (!el) return;
    const finish = () => {
      if (settledRef.current) return;
      settledRef.current = true;
      setSpinning(false);
      if (landingIdx !== null && landingIdx !== undefined) {
        setFlashIdx(landingIdx);
        onSettle?.(landingIdx);
        window.setTimeout(() => setFlashIdx(null), 1800);
      }
    };
    el.addEventListener('transitionend', finish, { once: true });
    const safety = window.setTimeout(finish, 4400);
    return () => {
      el.removeEventListener('transitionend', finish);
      window.clearTimeout(safety);
    };
  }, [spinning, landingIdx, onSettle]);

  const wedges = useMemo(() => {
    return Array.from({ length: count }).map((_, i) => {
      const seg = segments[i];
      const startDeg = i * step;
      const endDeg = startDeg + step;
      const mid = startDeg + step / 2;
      const [lx, ly] = polar(CX, CY, RADIUS * 0.62, mid);
      const d = wedgePath(CX, CY, RADIUS, startDeg, endDeg);
      const fill = SEG_FILLS[i % SEG_FILLS.length];
      const label = seg?.label ?? '—';
      // Keep long labels readable — wrap after ~8 chars.
      const parts = label.length > 10 ? label.split(' ') : [label];
      const needsLightText = i % 2 === 1; // dark wedges
      return (
        <g key={i} className={flashIdx === i ? 'wheel__flash' : undefined}>
          <path d={d} fill={fill} stroke="#1b1035" strokeWidth="1" />
          <g transform={`rotate(${mid} ${lx} ${ly})`}>
            {parts.map((p, pi) => (
              <text
                key={pi}
                x={lx}
                y={ly + (pi - (parts.length - 1) / 2) * 13}
                className={`wheel__label${needsLightText ? ' wheel__label--light' : ''}`}
              >
                {p}
              </text>
            ))}
          </g>
        </g>
      );
    });
  }, [count, flashIdx, segments, step]);

  return (
    <div className="wheel" aria-live="polite">
      <div className="wheel__stage">
        {/* Triangle pointer */}
        <svg className="wheel__pointer" viewBox="0 0 28 36" aria-hidden>
          <path d="M14 36 L0 4 L28 4 Z" fill="currentColor" />
          <circle cx="14" cy="6" r="3" fill="#FFD166" />
        </svg>
        <svg
          ref={svgRef}
          className={`wheel__svg${reducedMotion ? ' no-anim' : ''}`}
          viewBox={`0 0 ${VIEW} ${VIEW}`}
          style={{ transform: `rotate(${rotation}deg)` }}
          aria-hidden
        >
          <circle cx={CX} cy={CY} r={RADIUS + 4} fill="#0e0822" />
          <circle cx={CX} cy={CY} r={RADIUS + 2} fill="none" stroke="#F7B500" strokeWidth="3" />
          {wedges}
        </svg>
        <div className="wheel__hub" aria-hidden />
      </div>
      <button
        type="button"
        className="wheel__spin"
        onClick={onSpin}
        disabled={disabled || spinning}
        aria-label={spinning ? 'Spinning' : buttonLabel}
      >
        {spinning ? '…' : buttonLabel}
      </button>
      {hint ? <div className="wheel__hint">{hint}</div> : null}
    </div>
  );
};

export default WheelWidget;
