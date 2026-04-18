import React, { useMemo } from 'react';
import { encodeQR, QR_SIZE } from './qr';
import './QRCode.scss';

export interface QRCodeProps {
  text: string;
  /** Rendered pixel size of the outer SVG (defaults to 160). */
  size?: number;
  /** Foreground color. */
  fg?: string;
  /** Background color. */
  bg?: string;
  /** Optional small label rendered below the canvas. */
  label?: string;
}

/**
 * QR-style visual block generated client-side (see ./qr.ts for caveats).
 *
 * Rendered as a single `<svg>` with one `<rect>` per dark module; memoised
 * on `text` so repeated renders don't recompute the matrix.
 */
export const QRCode: React.FC<QRCodeProps> = ({
  text,
  size = 160,
  fg = '#0b0f0c',
  bg = '#ffffff',
  label,
}) => {
  const matrix = useMemo(() => encodeQR(text), [text]);
  const cell = size / QR_SIZE;

  return (
    <div className="qrcode" aria-label={`QR code for ${text}`}>
      <svg
        className="qrcode__svg"
        width={size}
        height={size}
        viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`}
        role="img"
        aria-hidden
      >
        <rect x={0} y={0} width={QR_SIZE} height={QR_SIZE} fill={bg} />
        {matrix.map((row, r) =>
          row.map((on, c) =>
            on ? <rect key={`${r}-${c}`} x={c} y={r} width={1.02} height={1.02} fill={fg} /> : null,
          ),
        )}
      </svg>
      {label && <span className="qrcode__label">{label}</span>}
      {/* cell var used for future sizing overrides via CSS */}
      <span hidden style={{ ['--cell' as any]: `${cell}px` }} aria-hidden />
    </div>
  );
};

export default QRCode;
