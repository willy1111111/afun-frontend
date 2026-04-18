// TODO(i18n): migrate — strings still hardcoded English; reuse kyc.* keys.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../apis/services';
import StepWizard from '../../components/StepWizard';
import UploadDropzone from '../../components/UploadDropzone';
import EmptyState from '../../components/EmptyState';
import './KYC.scss';

/**
 * KYC verification flow (brief §P2).
 *
 * Multi-step: doc-type → front → back → selfie → review. The backend A5
 * ships `/member/kyc/status`, `/member/kyc/upload`, `/member/kyc/submit`, and
 * `/member/kyc/resubmit`. The OSS upload step is stubbed server-side; we treat
 * any "stub" presigned URL as a placeholder and let the user submit regardless
 * (marked TODO(oss) for the BE team).
 *
 * Status routing:
 *   - PENDING   → read-only "under review" card
 *   - APPROVED  → success card + CTA to dashboard
 *   - REJECTED  → rejection reason + "Resubmit" CTA that kicks the wizard
 *   - NONE/404  → full wizard
 */

type DocType = 'passport' | 'national_id' | 'driver_license';
type KycStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';

interface KycStatusPayload {
  status?: string;
  state?: string;
  reason?: string;
  rejectReason?: string;
  tier?: number;
}

interface UploadUrlPayload {
  uploadUrl?: string;
  presignedUrl?: string;
  fileUrl?: string;
  url?: string;
  objectUrl?: string;
  key?: string;
  stub?: boolean;
  expiresIn?: number;
}

const DOC_OPTIONS: Array<{ value: DocType; label: string; emoji: string; needsBack: boolean }> = [
  { value: 'passport',        label: 'Passport',       emoji: '\u{1F4D8}', needsBack: false },
  { value: 'national_id',     label: 'National ID',    emoji: '\u{1F194}', needsBack: true  },
  { value: 'driver_license',  label: 'Driver License', emoji: '\u{1F697}', needsBack: true  },
];

const STATUS_MAP: Record<string, KycStatus> = {
  NONE: 'NONE', '': 'NONE',
  PENDING: 'PENDING', SUBMITTED: 'PENDING', REVIEW: 'PENDING', IN_REVIEW: 'PENDING',
  APPROVED: 'APPROVED', VERIFIED: 'APPROVED',
  REJECTED: 'REJECTED', DECLINED: 'REJECTED', FAILED: 'REJECTED',
};

function parseStatus(p: KycStatusPayload | null): KycStatus {
  if (!p) return 'NONE';
  const raw = (p.status ?? p.state ?? '').toString().toUpperCase();
  return STATUS_MAP[raw] ?? 'NONE';
}

// Upload a File via single-shot multipart POST to /member/kyc/upload. The
// BE writes the bytes to disk and returns a gated object URL. A stubbed
// response (legacy /oss/stub/* shape) still falls through so the submit
// handler can keep moving on older deployments.
async function uploadFile(file: File): Promise<{ url: string; stubbed: boolean }> {
  const form = new FormData();
  form.append('file', file, file.name);
  const resp = await api.postForm<UploadUrlPayload>('/member/kyc/upload', form);
  const data = resp?.data ?? {};
  const url = data.objectUrl || data.fileUrl || data.url || '';
  // Legacy stub markers (FS upload returns /service/member/kyc/file/*).
  const isStub =
    !!data.stub ||
    !url ||
    url.startsWith('stub://') ||
    url.includes('/oss/stub/');
  if (isStub) {
    // eslint-disable-next-line no-console
    console.info('[kyc] upload returned stub URL — submission will likely fail validation');
  }
  return { url: url || `stub://${file.name}`, stubbed: isStub };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function KYC() {
  const nav = useNavigate();

  // --- Status fetch ------------------------------------------------------
  const [statusPayload, setStatusPayload] = useState<KycStatusPayload | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [resubmitting, setResubmitting] = useState(false);

  const fetchStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusErr(null);
    try {
      const r = await api.get<KycStatusPayload>('/member/kyc/status');
      setStatusPayload(r?.data ?? null);
    } catch (e) {
      setStatusErr(e instanceof Error ? e.message : 'Could not load status');
      setStatusPayload(null);
    } finally {
      setStatusLoading(false);
    }
  }, []);
  useEffect(() => { void fetchStatus(); }, [fetchStatus]);

  const status = useMemo(() => parseStatus(statusPayload), [statusPayload]);
  const rejectReason = statusPayload?.reason || statusPayload?.rejectReason || '';

  const handleResubmit = useCallback(async () => {
    setResubmitting(true);
    try {
      await api.post('/member/kyc/resubmit', {});
      await fetchStatus();
    } catch {
      // Non-fatal — the wizard still lets the user re-upload files.
    } finally {
      setResubmitting(false);
    }
  }, [fetchStatus]);

  // --- Wizard state ------------------------------------------------------
  const [stepIdx, setStepIdx] = useState(0);
  const [docType, setDocType] = useState<DocType>('passport');
  const [idNumber, setIdNumber] = useState('');
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  const needsBack = DOC_OPTIONS.find(d => d.value === docType)?.needsBack ?? false;

  // Build steps dynamically — passport skips the back step.
  const steps = useMemo(() => {
    const base = [
      { key: 'type',   label: 'Type' },
      { key: 'front',  label: 'Front' },
    ];
    if (needsBack) base.push({ key: 'back', label: 'Back' });
    base.push({ key: 'selfie', label: 'Selfie' });
    base.push({ key: 'review', label: 'Review' });
    return base;
  }, [needsBack]);

  // When switching from ID/DL to Passport after uploading back, drop back.
  useEffect(() => {
    if (!needsBack) setBack(null);
  }, [needsBack]);

  // Guard against stepIdx drifting out of bounds when steps change.
  useEffect(() => {
    if (stepIdx > steps.length - 1) setStepIdx(steps.length - 1);
  }, [steps, stepIdx]);

  const currentKey = steps[stepIdx]?.key;
  const isLast = stepIdx === steps.length - 1;

  const canProceed = useMemo(() => {
    switch (currentKey) {
      case 'type':   return idNumber.trim().length >= 4 && !!docType;
      case 'front':  return !!front;
      case 'back':   return !!back;
      case 'selfie': return !!selfie;
      case 'review': return true;
      default:       return false;
    }
  }, [currentKey, docType, idNumber, front, back, selfie]);

  const next = () => { if (canProceed) setStepIdx(i => Math.min(i + 1, steps.length - 1)); };
  const prev = () => setStepIdx(i => Math.max(0, i - 1));

  const submit = useCallback(async () => {
    setSubmitting(true);
    setSubmitErr(null);
    try {
      const frontRes = front ? await uploadFile(front) : null;
      const backRes  = needsBack && back ? await uploadFile(back) : null;
      const selfieRes = selfie ? await uploadFile(selfie) : null;
      const anyStub = !!(frontRes?.stubbed || backRes?.stubbed || selfieRes?.stubbed);
      await api.post('/member/kyc/submit', {
        docType,
        idNumber,
        frontUrl:  frontRes?.url ?? null,
        backUrl:   backRes?.url ?? null,
        selfieUrl: selfieRes?.url ?? null,
        // Signal to BE that the client fell back to OSS stub URLs.
        placeholder: anyStub || undefined,
      });
      // Re-pull status so user lands on the "pending" card on success.
      await fetchStatus();
    } catch (e) {
      setSubmitErr(e instanceof Error ? e.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }, [back, docType, fetchStatus, front, idNumber, needsBack, selfie]);

  // -----------------------------------------------------------------------
  // Render — status page variants
  // -----------------------------------------------------------------------

  if (statusLoading) {
    return (
      <div className="kyc-page">
        <header className="kyc-page__hdr"><button className="kyc-page__back" onClick={() => nav(-1)} aria-label="Back">&#8592;</button><span>Identity Verification</span></header>
        <div className="kyc-page__loading" aria-busy="true">Loading status...</div>
      </div>
    );
  }

  if (status === 'PENDING') {
    return (
      <div className="kyc-page">
        <header className="kyc-page__hdr"><button className="kyc-page__back" onClick={() => nav(-1)} aria-label="Back">&#8592;</button><span>Identity Verification</span></header>
        <div className="kyc-page__status kyc-page__status--pending">
          <div className="kyc-page__status-icon" aria-hidden>{'\u231B'}</div>
          <h2>Under review</h2>
          <p>We’re reviewing your documents. This usually takes 1–24 hours.</p>
          <button type="button" className="kyc-page__status-cta" onClick={() => nav('/profile')}>
            Back to profile
          </button>
        </div>
      </div>
    );
  }

  if (status === 'APPROVED') {
    return (
      <div className="kyc-page">
        <header className="kyc-page__hdr"><button className="kyc-page__back" onClick={() => nav(-1)} aria-label="Back">&#8592;</button><span>Identity Verification</span></header>
        <div className="kyc-page__status kyc-page__status--approved">
          <div className="kyc-page__status-icon" aria-hidden>{'\u2705'}</div>
          <h2>You’re verified</h2>
          <p>Withdrawals and higher limits are unlocked. Thanks for verifying.</p>
          <button type="button" className="kyc-page__status-cta" onClick={() => nav('/profile')}>
            Go to profile
          </button>
        </div>
      </div>
    );
  }

  if (status === 'REJECTED') {
    return (
      <div className="kyc-page">
        <header className="kyc-page__hdr"><button className="kyc-page__back" onClick={() => nav(-1)} aria-label="Back">&#8592;</button><span>Identity Verification</span></header>
        <div className="kyc-page__status kyc-page__status--rejected">
          <div className="kyc-page__status-icon" aria-hidden>{'\u26A0'}</div>
          <h2>Verification rejected</h2>
          <p>{rejectReason || 'Some documents could not be verified. Please try again.'}</p>
          <button
            type="button"
            className="kyc-page__status-cta"
            disabled={resubmitting}
            onClick={handleResubmit}
          >
            {resubmitting ? 'Resetting...' : 'Resubmit'}
          </button>
        </div>
      </div>
    );
  }

  // -----------------------------------------------------------------------
  // Render — wizard
  // -----------------------------------------------------------------------

  return (
    <div className="kyc-page">
      <header className="kyc-page__hdr">
        <button
          type="button"
          className="kyc-page__back"
          onClick={() => (stepIdx > 0 ? prev() : nav(-1))}
          aria-label="Back"
        >
          {'\u2190'}
        </button>
        <span>Identity Verification</span>
      </header>

      {statusErr && (
        <p className="kyc-page__banner" role="alert">
          We couldn’t load your current status. Continue — we’ll retry on submit.
        </p>
      )}

      <div className="kyc-page__wizard">
        <StepWizard
          steps={steps}
          current={stepIdx}
          onJump={i => setStepIdx(Math.min(i, stepIdx))}
          className="kyc-page__steps"
        />
      </div>

      <div className="kyc-page__content">
        {currentKey === 'type' && (
          <>
            <p className="kyc-page__info">Choose the document you’ll upload — this must match your account name.</p>
            <div className="kyc-page__docgrid" role="radiogroup" aria-label="Document type">
              {DOC_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={docType === opt.value}
                  className={`kyc-page__doc${docType === opt.value ? ' is-active' : ''}`}
                  onClick={() => setDocType(opt.value)}
                >
                  <span className="kyc-page__doc-icon" aria-hidden>{opt.emoji}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
            <label className="kyc-page__label" htmlFor="kyc-id-number">ID Number</label>
            <input
              id="kyc-id-number"
              className="kyc-page__input"
              placeholder="Enter your document number"
              value={idNumber}
              onChange={e => setIdNumber(e.target.value)}
              autoComplete="off"
            />
          </>
        )}

        {currentKey === 'front' && (
          <>
            <p className="kyc-page__info">Upload a clear photo of the <strong>front</strong> of your {DOC_OPTIONS.find(d => d.value === docType)?.label}.</p>
            <UploadDropzone
              label="Front of document"
              file={front}
              onFile={setFront}
              capture="environment"
              hint="JPG/PNG under 5MB — camera opens on mobile"
            />
          </>
        )}

        {currentKey === 'back' && (
          <>
            <p className="kyc-page__info">Upload the <strong>back</strong> of your {DOC_OPTIONS.find(d => d.value === docType)?.label}.</p>
            <UploadDropzone
              label="Back of document"
              file={back}
              onFile={setBack}
              capture="environment"
              hint="JPG/PNG under 5MB"
            />
          </>
        )}

        {currentKey === 'selfie' && (
          <>
            <p className="kyc-page__info">Take a <strong>selfie</strong> holding your ID next to your face. Make sure both are clearly visible.</p>
            <UploadDropzone
              label="Selfie with ID"
              file={selfie}
              onFile={setSelfie}
              capture="user"
              hint="Front camera opens on mobile"
            />
          </>
        )}

        {currentKey === 'review' && (
          <>
            <p className="kyc-page__info">Review your submission. Tap any row to edit.</p>
            <ul className="kyc-page__review">
              <li onClick={() => setStepIdx(0)}>
                <span>Document</span>
                <span>{DOC_OPTIONS.find(d => d.value === docType)?.label}</span>
              </li>
              <li onClick={() => setStepIdx(0)}>
                <span>ID Number</span>
                <span>{idNumber || '—'}</span>
              </li>
              <li onClick={() => setStepIdx(1)}>
                <span>Front</span>
                <span>{front ? front.name : '—'}</span>
              </li>
              {needsBack && (
                <li onClick={() => setStepIdx(2)}>
                  <span>Back</span>
                  <span>{back ? back.name : '—'}</span>
                </li>
              )}
              <li onClick={() => setStepIdx(needsBack ? 3 : 2)}>
                <span>Selfie</span>
                <span>{selfie ? selfie.name : '—'}</span>
              </li>
            </ul>
            {submitErr && <p className="kyc-page__err" role="alert">{submitErr}</p>}
          </>
        )}

        {status === 'NONE' && !statusPayload && !statusErr && (
          // Defensive: backend returned 200 but no payload at all — show a soft notice
          // so the user isn't confused about why the wizard is blank.
          <EmptyState
            title=""
            subtitle="KYC endpoint not fully wired yet — you can still submit below."
            compact
            glyph="ℹ️"
          />
        )}
      </div>

      <div className="kyc-page__footer">
        {stepIdx > 0 && !isLast && (
          <button type="button" className="kyc-page__back-btn" onClick={prev}>
            Back
          </button>
        )}
        {!isLast ? (
          <button
            type="button"
            className="kyc-page__submit"
            onClick={next}
            disabled={!canProceed}
          >
            Continue
          </button>
        ) : (
          <button
            type="button"
            className="kyc-page__submit"
            onClick={submit}
            disabled={submitting || !canProceed}
          >
            {submitting ? 'Submitting...' : 'Submit verification'}
          </button>
        )}
      </div>
    </div>
  );
}
