import React from 'react';
import { CheckCircle2, FileSpreadsheet, UploadCloud } from 'lucide-react';

export interface ConfirmSummaryItem {
    label: string;
    value: string;
    badge?: string;
    tone?: 'accent' | 'emerald' | 'neutral';
    icon?: React.ReactNode;
    fullWidth?: boolean;
}

/**
 * Paso 3 (Confirmar) enriquecido y visualmente equilibrado, sin texto de relleno.
 */
export function AuditConfirmSummary({
    title = 'Listo para iniciar revisión',
    subtitle = 'Verifica los archivos y parámetros antes de ejecutar el análisis.',
    items,
}: {
    title?: string;
    subtitle?: string;
    items: ConfirmSummaryItem[];
}) {
    return (
        <div className="space-y-6 py-2 animate-fade-in max-w-2xl mx-auto">
            <div className="text-center space-y-3">
                <div className="w-16 h-16 rounded-2xl audit-confirm-hero flex items-center justify-center mx-auto">
                    <UploadCloud size={30} aria-hidden="true" />
                </div>
                <div className="space-y-1">
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-100 tracking-tight">
                        {title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                        {subtitle}
                    </p>
                </div>
            </div>

            <div className="rounded-2xl border border-navy-800 bg-navy-900/70 p-4 sm:p-5 shadow-md">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {items.map((item, idx) => (
                        <div
                            key={`${item.label}-${idx}`}
                            className={`rounded-xl border border-navy-800 bg-navy-950 p-3.5 flex items-start gap-3 ${
                                item.fullWidth ? 'sm:col-span-2' : ''
                            }`}
                        >
                            <div
                                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                    item.tone === 'emerald'
                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                                        : item.tone === 'neutral'
                                        ? 'bg-navy-850 text-slate-300 border border-navy-800'
                                        : 'audit-accent-icon-box'
                                }`}
                            >
                                {item.icon ??
                                    (item.tone === 'emerald' ? (
                                        <CheckCircle2 size={16} aria-hidden="true" />
                                    ) : (
                                        <FileSpreadsheet size={16} aria-hidden="true" />
                                    ))}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                    {item.label}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                    <span className="text-xs sm:text-sm font-extrabold text-slate-100 break-all">
                                        {item.value}
                                    </span>
                                    {item.badge && (
                                        <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold audit-accent-chip shrink-0">
                                            {item.badge}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
