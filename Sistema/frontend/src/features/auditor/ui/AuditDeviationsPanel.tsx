import React from 'react';
import { BarChart3 } from 'lucide-react';
import { AuditCard, AuditButton } from './AuditPrimitives';

interface AuditDeviationsPanelProps {
    title?: string;
    subtitle?: string;
    toggleLabel?: string;
    toggleActive?: boolean;
    onToggle?: () => void;
    actions?: React.ReactNode;
    children: React.ReactNode;
}

/**
 * Contenedor unificado para el panel de desviaciones (matriz anual o ranking de reglas)
 * en los 4 módulos de revisión.
 */
export function AuditDeviationsPanel({
    title = 'Consolidado de Desviaciones',
    subtitle,
    toggleLabel,
    toggleActive,
    onToggle,
    actions,
    children,
}: AuditDeviationsPanelProps) {
    return (
        <AuditCard className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 flex items-center gap-2">
                        <BarChart3 size={15} className="text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                        <span>{title}</span>
                    </h3>
                    {subtitle && (
                        <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {actions}
                    {onToggle && toggleLabel && (
                        <AuditButton
                            variant={toggleActive ? 'secondary' : 'primary'}
                            size="sm"
                            aria-expanded={toggleActive}
                            onClick={onToggle}
                        >
                            {toggleLabel}
                        </AuditButton>
                    )}
                </div>
            </div>
            {children}
        </AuditCard>
    );
}
