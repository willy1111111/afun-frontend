import React, { useMemo } from 'react';
import { useFetch } from '../../hooks/useFetch';
import { LoginHistoryRow, formatTs, maskIp } from './sections';

interface PageEnvelope {
  records?: LoginHistoryRow[];
  rows?: LoginHistoryRow[];
  list?: LoginHistoryRow[];
  total?: number;
}

/**
 * Reads /member/remote/login/days/page. The backend stub currently returns
 * `{ records: [], total: 0 }`; when populated, each row surfaces the IP,
 * device/UA, and timestamp. We cap at 10 rows client-side.
 */
const LoginHistorySection: React.FC = () => {
  const body = useMemo(() => ({ pageNo: 1, pageSize: 10 }), []);
  const { data, loading, error } = useFetch<PageEnvelope>('/member/remote/login/days/page', {
    method: 'POST', body,
  });

  const rows: LoginHistoryRow[] = useMemo(() => {
    if (!data) return [];
    return (data.records || data.rows || data.list || []).slice(0, 10);
  }, [data]);

  if (loading) return <p className="lh-section__state">{'Loading\u2026'}</p>;
  if (error)   return <p className="lh-section__state">Couldn't load history ({error.message}).</p>;
  if (rows.length === 0) {
    return (
      <div className="lh-section__state">
        <p>No recent sign-ins on record.</p>
        <p className="lh-section__sub">History populates once the backend job starts writing events.</p>
      </div>
    );
  }

  return (
    <ul className="lh-section">
      {rows.map((r, i) => (
        <li key={i} className="lh-row">
          <div className="lh-row__main">
            <span className="lh-row__device">{r.device || r.userAgent || 'Unknown device'}</span>
            <span className="lh-row__ts">{formatTs(r.loginTime ?? r.loginDate)}</span>
          </div>
          <div className="lh-row__meta">
            <span>{maskIp(r.ip)}</span>
            {r.location && <span>{'\u00B7 ' + r.location}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
};

export default LoginHistorySection;
