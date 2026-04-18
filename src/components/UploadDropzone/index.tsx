import React, { useCallback, useRef, useState } from 'react';
import './UploadDropzone.scss';

export interface UploadDropzoneProps {
  /** Human label — e.g. "Front of ID", "Selfie". */
  label: string;
  /** Currently selected file (controlled). */
  file: File | null;
  onFile: (file: File | null) => void;
  /** Accepted MIME — defaults to images only. */
  accept?: string;
  /** Max byte size; oversize files surface an error. Default 5MB. */
  maxBytes?: number;
  /**
   * On mobile, camera capture hint. `environment` for ID cards,
   * `user` for selfies. Undefined lets the OS decide.
   */
  capture?: 'user' | 'environment';
  /** Optional hint string below label (e.g. "JPG/PNG under 5MB"). */
  hint?: string;
  /** Optional CSS class. */
  className?: string;
}

/**
 * Camera-aware file dropzone (spec §6.16 KYC).
 *
 * Renders a drop area + hidden `<input type="file">`. On mobile, `capture`
 * opens the native camera directly when `accept="image/*"` — saving the user
 * a tap. Desktop falls back to a file picker.
 *
 * Shows a thumbnail preview once a file is selected and offers a "Remove"
 * control. Size validation happens in the browser before upload so the user
 * doesn't hit a long upload that fails server-side.
 */
const FIVE_MB = 5 * 1024 * 1024;

export const UploadDropzone: React.FC<UploadDropzoneProps> = ({
  label, file, onFile, accept = 'image/*', maxBytes = FIVE_MB, capture, hint, className,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Revoke blob URL on swap/unmount to avoid leaks.
  React.useEffect(() => {
    if (!file) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => { URL.revokeObjectURL(url); };
  }, [file]);

  const validate = useCallback((f: File): string | null => {
    if (f.size > maxBytes) {
      const mb = (maxBytes / 1024 / 1024).toFixed(0);
      return `File too large. Max ${mb}MB.`;
    }
    if (accept === 'image/*' && !f.type.startsWith('image/')) {
      return 'Please choose an image file.';
    }
    return null;
  }, [accept, maxBytes]);

  const accept2 = useCallback((f: File | undefined | null) => {
    if (!f) return;
    const err = validate(f);
    if (err) { setError(err); return; }
    setError(null);
    onFile(f);
  }, [onFile, validate]);

  const onChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    accept2(e.target.files?.[0]);
    // Reset the native input so picking the same file twice still fires change.
    e.target.value = '';
  }, [accept2]);

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    accept2(e.dataTransfer.files?.[0]);
  }, [accept2]);

  const open = () => inputRef.current?.click();

  const sizeKB = file ? (file.size / 1024).toFixed(0) : null;

  return (
    <div className={`upload-drop${className ? ` ${className}` : ''}`}>
      <div
        className={`upload-drop__box${dragOver ? ' upload-drop__box--over' : ''}${file ? ' upload-drop__box--filled' : ''}`}
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        aria-label={label}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          capture={capture}
          hidden
          onChange={onChange}
        />
        {file && previewUrl ? (
          <>
            <img className="upload-drop__thumb" src={previewUrl} alt={`${label} preview`} />
            <div className="upload-drop__meta">
              <span className="upload-drop__filename" title={file.name}>{file.name}</span>
              <span className="upload-drop__size">{sizeKB} KB</span>
            </div>
          </>
        ) : (
          <>
            <div className="upload-drop__icon" aria-hidden>&#8682;</div>
            <div className="upload-drop__label">{label}</div>
            <div className="upload-drop__hint">{hint || 'Drag & drop, tap to upload, or use camera'}</div>
          </>
        )}
      </div>
      {file && (
        <button
          type="button"
          className="upload-drop__remove"
          onClick={() => { onFile(null); setError(null); }}
        >
          Remove
        </button>
      )}
      {error && <p className="upload-drop__error" role="alert">{error}</p>}
    </div>
  );
};

export default UploadDropzone;
