import React from 'react';
import './InviteStatsRow.scss';

export interface InviteStat {
  key: string;
  label: string;
  value: string;
  /** Optional delta chip, e.g. "+3 this week". */
  trend?: string;
}

export interface InviteStatsRowProps {
  stats: InviteStat[];
}

export const InviteStatsRow: React.FC<InviteStatsRowProps> = ({ stats }) => {
  return (
    <div className="inv-stats-row" role="group" aria-label="Invite statistics">
      {stats.map(s => (
        <div key={s.key} className="inv-stats-row__item">
          <span className="inv-stats-row__label">{s.label}</span>
          <span className="inv-stats-row__val">{s.value}</span>
          {s.trend && <span className="inv-stats-row__trend">{s.trend}</span>}
        </div>
      ))}
    </div>
  );
};

export default InviteStatsRow;
