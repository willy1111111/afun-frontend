import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './BottomSheet.scss';

export type SnapPoint = 'full' | 'half' | 'auto';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** First item is the initial snap point. TODO(A7): multi-snap drag not yet wired. */
  snapPoints?: SnapPoint[];
  children: React.ReactNode;
}

const DISMISS_THRESHOLD = 80; // px of downward drag before close fires

/**
 * Generic mobile bottom sheet (spec §5 BottomSheet row).
 *
 * Deliberately dependency-free: we avoid pulling framer-motion/@use-gesture so
 * the sheet works without touching package.json (per A7 brief). Motion uses
 * CSS transitions + a hand-rolled pointer drag on the top handle.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  snapPoints,
  children,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dragStartY = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  // `mounted` drives the portal: stays true while the exit transition runs so
  // we don't unmount mid-animation (which would kill the slide-out).
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  // ESC-to-close (desktop).
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  // Lock body scroll while the sheet is open so the backdrop doesn't scroll.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const onHandlePointerDown = useCallback((e: React.PointerEvent) => {
    dragStartY.current = e.clientY;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }, []);

  const onHandlePointerMove = useCallback((e: React.PointerEvent) => {
    if (dragStartY.current == null) return;
    const delta = e.clientY - dragStartY.current;
    // Only allow downward drag — upward pulls clamp at 0.
    setDragOffset(delta > 0 ? delta : 0);
  }, []);

  const onHandlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (dragStartY.current == null) return;
      const delta = e.clientY - dragStartY.current;
      dragStartY.current = null;
      setDragOffset(0);
      if (delta > DISMISS_THRESHOLD) onClose();
    },
    [onClose],
  );

  const onExitTransitionEnd = useCallback(() => {
    if (!open) setMounted(false);
  }, [open]);

  if (!mounted) return null;

  // `snapPoints[0]` drives the max-height class so consumers can hint sizing.
  const snap = snapPoints?.[0] ?? 'auto';

  const sheetStyle: React.CSSProperties = dragOffset
    ? { transform: `translateY(${dragOffset}px)`, transition: 'none' }
    : {};

  const content = (
    <div
      className={`bottom-sheet ${open ? 'bottom-sheet--open' : 'bottom-sheet--closed'}`}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Sheet'}
      onTransitionEnd={onExitTransitionEnd}
    >
      <div className="bottom-sheet__backdrop" onClick={onClose} />
      <div
        ref={sheetRef}
        className={`bottom-sheet__panel bottom-sheet__panel--${snap}`}
        style={sheetStyle}
        onClick={e => e.stopPropagation()}
      >
        <div
          className="bottom-sheet__handle-wrap"
          onPointerDown={onHandlePointerDown}
          onPointerMove={onHandlePointerMove}
          onPointerUp={onHandlePointerUp}
          onPointerCancel={onHandlePointerUp}
        >
          <span className="bottom-sheet__handle" aria-hidden />
        </div>
        {title && <h2 className="bottom-sheet__title">{title}</h2>}
        <div className="bottom-sheet__body">{children}</div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};

export default BottomSheet;
