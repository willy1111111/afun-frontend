import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './Overlay.scss';

type ModalProps = { open: boolean; onClose: () => void; title: string; children: React.ReactNode };

export const Modal: React.FC<ModalProps> = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">{title}</span>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
};

const ToastItem: React.FC<{ msg: string; type: string; onDone: () => void }> = ({ msg, type, onDone }) => {
  useEffect(() => { const t = setTimeout(onDone, 3000); return () => clearTimeout(t); }, [onDone]);
  return <div className={`toast toast--${type}`}>{msg}</div>;
};

let container: HTMLDivElement | null = null;
let root: ReturnType<typeof createRoot> | null = null;
let toasts: { id: number; msg: string; type: string }[] = [];
let nextId = 0;

function render() {
  if (!container) { container = document.createElement('div'); container.className = 'toast-container'; document.body.appendChild(container); root = createRoot(container); }
  const remove = (id: number) => { toasts = toasts.filter(t => t.id !== id); render(); };
  root!.render(<>{toasts.map(t => <ToastItem key={t.id} msg={t.msg} type={t.type} onDone={() => remove(t.id)} />)}</>);
}

function show(msg: string, type: string) { toasts = [...toasts, { id: nextId++, msg, type }]; render(); }

export const Toast = {
  success: (msg: string) => show(msg, 'success'),
  error: (msg: string) => show(msg, 'error'),
  info: (msg: string) => show(msg, 'info'),
};
