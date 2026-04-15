import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './KYC.scss';

const STEPS = ['Personal Info', 'ID Upload', 'Selfie', 'Review'] as const;

export default function KYC() {
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ name: '', dob: '', phone: '', tin: '' });
  const [idFile, setIdFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const idRef = useRef<HTMLInputElement>(null);
  const selfieRef = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));
  const canNext = step === 0 ? form.name && form.dob && form.phone
    : step === 1 ? !!idFile : step === 2 ? !!selfieFile : true;

  const DropZone = ({ label, file, inputRef, onFile }: { label: string; file: File | null; inputRef: React.RefObject<HTMLInputElement | null>; onFile: (f: File) => void }) => (
    <div className="kyc-drop" onClick={() => inputRef.current?.click()}
      onDragOver={e => { e.preventDefault(); e.currentTarget.classList.add('over'); }}
      onDragLeave={e => e.currentTarget.classList.remove('over')}
      onDrop={e => { e.preventDefault(); e.currentTarget.classList.remove('over'); if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]); }}>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={e => { if (e.target.files?.[0]) onFile(e.target.files[0]); }} />
      {file ? <div className="kyc-drop__done">&#10003; {file.name}</div>
        : <><div className="kyc-drop__icon">&#8682;</div><div className="kyc-drop__text">{label}</div><div className="kyc-drop__hint">Drag & drop or tap to browse</div></>}
    </div>
  );

  return (
    <div className="kyc-page">
      <header className="kyc-hdr"><span className="kyc-back" onClick={() => step > 0 ? setStep(step - 1) : nav(-1)}>&#8592;</span>Identity Verification</header>

      <div className="kyc-steps">
        {STEPS.map((s, i) => (
          <div key={s} className={`kyc-step ${i <= step ? 'active' : ''}`}>
            <div className="kyc-dot">{i < step ? '✓' : i + 1}</div>
            {i < STEPS.length - 1 && <div className="kyc-line" />}
            <span className="kyc-step__label">{s}</span>
          </div>
        ))}
      </div>

      <div className="kyc-body">
        {step === 0 && <>
          <div className="kyc-info">Unlock withdrawals, increase limits, and meet PAGCOR compliance.</div>
          <label className="kyc-label">Full Name</label>
          <input className="kyc-input" placeholder="Juan Dela Cruz" value={form.name} onChange={e => set('name', e.target.value)} />
          <label className="kyc-label">Date of Birth</label>
          <input className="kyc-input" type="date" value={form.dob} onChange={e => set('dob', e.target.value)} />
          <label className="kyc-label">Mobile Number</label>
          <input className="kyc-input" placeholder="+63 917 123 4567" value={form.phone} onChange={e => set('phone', e.target.value)} />
          <label className="kyc-label">TIN <span className="kyc-opt">(optional)</span></label>
          <input className="kyc-input" placeholder="Enter TIN number" value={form.tin} onChange={e => set('tin', e.target.value)} />
        </>}
        {step === 1 && <>
          <div className="kyc-info">Upload a clear photo of your valid government-issued ID.</div>
          <DropZone label="Upload ID Document" file={idFile} inputRef={idRef} onFile={setIdFile} />
        </>}
        {step === 2 && <>
          <div className="kyc-info">Take a selfie holding your ID next to your face.</div>
          <DropZone label="Take or Upload Selfie" file={selfieFile} inputRef={selfieRef} onFile={setSelfieFile} />
        </>}
        {step === 3 && <>
          <div className="kyc-info">Review your details before submitting for verification.</div>
          <div className="kyc-review"><span>Name</span><span>{form.name}</span></div>
          <div className="kyc-review"><span>Date of Birth</span><span>{form.dob}</span></div>
          <div className="kyc-review"><span>Phone</span><span>{form.phone}</span></div>
          <div className="kyc-review"><span>ID Document</span><span>{idFile?.name}</span></div>
          <div className="kyc-review"><span>Selfie</span><span>{selfieFile?.name}</span></div>
        </>}
      </div>

      <button className="kyc-submit" disabled={!canNext} onClick={() => step < 3 ? setStep(step + 1) : nav('/profile')}>
        {step < 3 ? 'Continue' : 'Submit Verification'}
      </button>
    </div>
  );
}
