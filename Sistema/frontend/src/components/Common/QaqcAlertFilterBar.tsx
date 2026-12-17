import React from 'react';
import type { QaQcAlert } from '../../types/validation';
import { normalizeSeverityKey, type QaqcSeverityFilter } from '../../utils/qaqcHelpers';

interface QaqcAlertFilterBarProps {
  alerts: QaQcAlert[];
  value: QaqcSeverityFilter;
  onChange: (next: QaqcSeverityFilter) => void;
}

export const QaqcAlertFilterBar: React.FC<QaqcAlertFilterBarProps> = ({
  alerts,
  value,
  onChange,
}) => {
  if (alerts.length === 0) return null;
  const counts = alerts.reduce(
    (acc, a) => {
      acc[normalizeSeverityKey(a?.type)] += 1;
      return acc;
    },
    { CRITICA: 0, ADVERTENCIA: 0, VACIO: 0 }
  );

  const pills: { key: QaqcSeverityFilter; label: string; count: number; cls: string }[] = [
    {
      key: 'ALL',
      label: 'Todos',
      count: alerts.length,
      cls: 'bg-violet-500/15 border-violet-500/40 text-violet-400',
    },
    {
      key: 'CRITICA',
      label: 'Críticos',
      count: counts.CRITICA,
      cls: 'bg-red-500/15 border-red-500/40 text-red-400',
    },
    {
      key: 'ADVERTENCIA',
      label: 'Avisos',
      count: counts.ADVERTENCIA,
      cls: 'bg-amber-500/15 border-amber-500/40 text-amber-400',
    },
    {
      key: 'VACIO',
      label: 'Vacíos',
      count: counts.VACIO,
      cls: 'bg-violet-500/20 border-violet-500/40 text-violet-300',
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {pills.map((pill) => {
        if (pill.key !== 'ALL' && pill.count === 0) return null;
        const active = value === pill.key;
        return (
          <button
            key={pill.key}
            type="button"
            onClick={() => onChange(active && pill.key !== 'ALL' ? 'ALL' : pill.key)}
            aria-pressed={active}
            className={`px-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              active
                ? `${pill.cls} ring-2 ring-current/40`
                : 'bg-navy-900 border-navy-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {pill.label} ({pill.count})
          </button>
        );
      })}
    </div>
  );
};
