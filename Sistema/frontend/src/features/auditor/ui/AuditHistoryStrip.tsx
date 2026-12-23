import React from 'react';
import { History, Trash2, AlertOctagon, CheckCircle2 } from 'lucide-react';
import type { UnifiedAuditHistoryItem } from '../types';
import { AuditCard } from './AuditPrimitives';

interface AuditHistoryStripProps {
    title?: string;
    items: UnifiedAuditHistoryItem[];
    selectedAuditId: string;
    onSelect: (auditId: string) => void;
    actions?: React.ReactNode;
    onClearAll?: () => void;
    emptyText?: string;
}

/** Tira de historial unificada (Mapeo y Logueo): muestra alertas y salud % cuando existen. */
export function AuditHistoryStrip({
    title = 'Historial de Revisiones',
    items,
    selectedAuditId,
    onSelect,
    actions,
    onClearAll,
    emptyText = 'Aún no hay revisiones guardadas en el historial.',
}: AuditHistoryStripProps) {
    return (
        <AuditCard className="p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <History size={15} className="audit-accent-text shrink-0" aria-hidden="true" />
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-200 truncate">
                        {title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-navy-850 text-slate-300 border border-navy-800">
                        {items.length}
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {actions}
                    {onClearAll && items.length > 0 && (
                        <button
                            type="button"
                            onClick={onClearAll}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-700 hover:bg-rose-500/10 border border-rose-500/35 dark:text-rose-300 dark:hover:bg-rose-500/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                            <Trash2 size={13} aria-hidden="true" />
                            <span>Limpiar historial</span>
                        </button>
                    )}
                </div>
            </div>

            {items.length === 0 ? (
                <p className="text-xs text-slate-400 py-1.5">
                    {emptyText}
                </p>
            ) : (
                <div className="flex gap-2.5 overflow-x-auto pb-1.5 scrollbar-thin">
                    {items.map((item) => {
                        const isActive = selectedAuditId === item.audit_id;
                        return (
                            <button
                                key={item.audit_id}
                                type="button"
                                onClick={() => onSelect(item.audit_id)}
                                aria-pressed={isActive}
                                className={`shrink-0 w-60 sm:w-64 text-left rounded-xl p-3 border transition-all cursor-pointer audit-accent-ring ${
                                    isActive
                                        ? 'audit-accent-chip shadow-sm'
                                        : 'bg-navy-900/70 border-navy-800 hover:bg-navy-900'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <span
                                        className={`text-xs font-bold truncate ${isActive ? 'audit-accent-text-strong' : 'text-slate-100'}`}
                                        title={item.archivo}
                                    >
                                        {item.archivo}
                                    </span>
                                    {item.badge && (
                                        <span className="shrink-0 px-1.5 py-0.5 rounded text-xs font-bold bg-navy-850 text-slate-300 border border-navy-800">
                                            {item.badge}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-400 mt-1 truncate">
                                    {item.fecha}
                                    {item.subtitle ? ` · ${item.subtitle}` : ''}
                                </p>
                                <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-navy-800 text-xs font-semibold">
                                    <span className="text-slate-300">
                                        {typeof item.totalRegistros === 'number'
                                            ? `${item.totalRegistros.toLocaleString()} filas`
                                            : '—'}
                                    </span>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {typeof item.saludPct === 'number' && (
                                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                                                <CheckCircle2 size={12} aria-hidden="true" />
                                                {item.saludPct.toFixed(1)}%
                                            </span>
                                        )}
                                        {typeof item.totalAlertas === 'number' && (
                                            <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                                                <AlertOctagon size={12} aria-hidden="true" />
                                                {item.totalAlertas.toLocaleString()}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}
        </AuditCard>
    );
}
