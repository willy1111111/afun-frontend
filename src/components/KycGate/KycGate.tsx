import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useFetch } from '../../hooks/useFetch';
import './KycGate.scss';

/**
 * Response from A5's `GET /member/kyc/status`. Conservative: if the call 404s
 * or returns an unexpected shape we treat the user as `tier = 0` so the gate
 * closes (safer default for a compliance gate).
 *
 * Backend payload shape is not documented yet — A5 shipped the endpoint but
 * the DTO may evolve. We probe a few candidate field names.
 */
interface KycStatusPayload {
  tier?: number;
  kycTier?: number;
  level?: number;
  status?: string;
}

export interface KycGateProps {
  /** Minimum KYC tier required to see `children`. Default 2 per spec §6.11 / A10 brief. */
  minTier?: number;
  /** Element rendered when gate is OPEN (tier >= minTier). */
  children: React.ReactNode;
  /**
   * Optional override for the blocked state. Receives the current tier so a
   * caller can mix in extra copy. If omitted, a default card is rendered
   * with the CN copy mandated by the A10 brief.
   */
  fallback?: (ctx: { tier: number; goKyc: () => void }) => React.ReactNode;
  /** Hide gate entirely (e.g. BE is confirmed down) and render children. */
  disabled?: boolean;
}

function extractTier(payload: KycStatusPayload | null | undefined): number {
  if (!payload) return 0;
  const t = payload.tier ?? payload.kycTier ?? payload.level;
  if (typeof t === 'number' && isFinite(t)) return t;
  // Some BEs return status strings; map conservatively.
  if (payload.status === 'VERIFIED' || payload.status === 'APPROVED') return 2;
  if (payload.status === 'PENDING') return 1;
  return 0;
}

/**
 * KYC tier wrapper (spec §5 KycGate).
 *
 * Reads `/member/kyc/status` and blocks `children` until the returned tier
 * meets `minTier`. While loading we render a lightweight skeleton rather than
 * the form — it's more honest than flashing the form and then stealing it back.
 *
 * BE caveat: the whole `/member/kyc/*` surface is MISSING per §6.16 of the
 * master spec. A5 shipped the route shell (returns 404 or an empty tier) and
 * the real data lands with BT-07. Until then a conservative failure mode is
 * tier=0 → gate closed, which matches the spec's KYC gate requirement.
 */
export const KycGate: React.FC<KycGateProps> = ({ minTier = 2, children, fallback, disabled }) => {
  const nav = useNavigate();
  const { data, loading, error, refetch } = useFetch<KycStatusPayload>('/member/kyc/status', {
    method: 'GET',
    enabled: !disabled,
  });

  if (disabled) return <>{children}</>;

  if (loading) {
    return (
      <div className="kyc-gate kyc-gate--loading" aria-busy="true">
        <div className="kyc-gate__skeleton" />
        <div className="kyc-gate__skeleton kyc-gate__skeleton--sm" />
      </div>
    );
  }

  const tier = extractTier(data);
  if (tier >= minTier) return <>{children}</>;

  const goKyc = () => nav('/kyc');

  if (fallback) return <>{fallback({ tier, goKyc })}</>;

  return (
    <div className="kyc-gate kyc-gate--blocked" role="alert">
      <div className="kyc-gate__icon" aria-hidden>🪪</div>
      <h3 className="kyc-gate__title">请完成身份验证以提款</h3>
      <p className="kyc-gate__subtitle">
        Withdrawal requires verified identity. Tier {tier} / {minTier}.
      </p>
      {error && (
        <p className="kyc-gate__error">
          Couldn't load verification status.{' '}
          <button type="button" className="kyc-gate__retry" onClick={refetch}>Retry</button>
        </p>
      )}
      <button type="button" className="kyc-gate__cta" onClick={goKyc}>
        Verify Identity
      </button>
    </div>
  );
};

export default KycGate;
