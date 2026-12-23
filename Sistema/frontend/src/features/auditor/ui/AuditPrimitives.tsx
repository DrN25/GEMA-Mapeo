import React from 'react';
import {
    AlertOctagon,
    AlertTriangle,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    FileSpreadsheet,
    HelpCircle,
    Info,
    Search,
    X,
} from 'lucide-react';
import type { AuditSeverity } from '../types';

export type AuditButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

interface AuditButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: AuditButtonVariant;
    size?: 'sm' | 'md';
}

const BUTTON_VARIANTS: Record<AuditButtonVariant, string> = {
    primary: 'audit-btn-primary shadow-sm',
    secondary:
        'bg-navy-850 hover:bg-navy-800 text-slate-100 border border-navy-800',
    outline: 'audit-btn-outline',
    danger:
        'bg-rose-500/15 hover:bg-rose-600 text-rose-800 hover:text-white border border-rose-500/40 ' +
        'dark:bg-rose-500/15 dark:hover:bg-rose-600 dark:text-rose-200 dark:hover:text-white dark:border-rose-500/35',
    ghost:
        'bg-transparent hover:bg-navy-850 text-slate-200 border border-transparent',
};

const BUTTON_SIZES: Record<'sm' | 'md', string> = {
    sm: 'px-3 py-1.5 text-xs min-h-[32px]',
    md: 'px-3.5 py-2 text-xs min-h-[36px]',
};

export function AuditButton({
    variant = 'secondary',
    size = 'md',
    type = 'button',
    className = '',
    ...rest
}: AuditButtonProps) {
    return (
        <button
            type={type}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed audit-accent-ring ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
            {...rest}
        />
    );
}

export function AuditCard({
    children,
    className = '',
    accent = false,
}: {
    children: React.ReactNode;
    className?: string;
    accent?: boolean;
}) {
    return (
        <div className={`audit-panel ${accent ? 'audit-panel-accent' : ''} rounded-xl ${className}`}>
            {children}
        </div>
    );
}

export function SeverityBadge({
    severity,
    label,
}: {
    severity: AuditSeverity | string;
    label?: string;
}) {
    const up = String(severity || '').toUpperCase();
    if (up === 'ALERTA') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border bg-rose-500/15 text-rose-800 border-rose-500/35 dark:text-rose-200 dark:border-rose-500/40 whitespace-nowrap">
                <AlertOctagon size={12} aria-hidden="true" />
                <span>{label || 'Alerta'}</span>
            </span>
        );
    }
    if (up === 'ADVERTENCIA') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border bg-amber-500/15 text-amber-900 border-amber-500/40 dark:text-amber-200 dark:border-amber-500/40 whitespace-nowrap">
                <AlertTriangle size={12} aria-hidden="true" />
                <span>{label || 'Advertencia'}</span>
            </span>
        );
    }
    if (up === 'INFORMATIVA') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border bg-violet-500/15 text-violet-900 border-violet-500/40 dark:text-violet-200 dark:border-violet-500/40 whitespace-nowrap">
                <Info size={12} aria-hidden="true" />
                <span>{label || 'Informativa'}</span>
            </span>
        );
    }
    if (up === 'SIN_INFORMACION') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border bg-indigo-500/15 text-indigo-900 border-indigo-500/40 dark:text-indigo-200 dark:border-indigo-500/40 whitespace-nowrap">
                <HelpCircle size={12} aria-hidden="true" />
                <span>{label || 'Sin info (-1)'}</span>
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border bg-sky-500/15 text-sky-900 border-sky-500/40 dark:text-sky-200 dark:border-sky-500/40 whitespace-nowrap">
            <HelpCircle size={12} aria-hidden="true" />
            <span>{label || 'Vacío'}</span>
        </span>
    );
}

/** Placeholder enriquecido y temático cuando no hay revisión cargada. */
export function AuditEmptyState({
    icon,
    title,
    description,
    actionLabel = 'Importar Excel',
    actionHint,
    onAction,
    onOpenRules,
}: {
    icon: React.ReactNode;
    title: string;
    description: string;
    actionLabel?: string;
    actionHint?: string;
    onAction: () => void;
    onOpenRules?: () => void;
}) {
    return (
        <div className="audit-panel audit-panel-accent rounded-2xl p-6 sm:p-10 space-y-6 max-w-xl mx-auto mt-6 sm:mt-10">
            <div className="text-center space-y-3">
                <div className="audit-confirm-hero rounded-2xl w-14 h-14 flex items-center justify-center mx-auto">
                    {icon}
                </div>
                <div>
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-100">
                        {title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto mt-2 leading-relaxed">
                        {description}
                    </p>
                </div>
            </div>

            <button
                type="button"
                onClick={onAction}
                className="audit-empty-cta w-full rounded-2xl p-7 sm:p-9 text-center transition-all cursor-pointer flex flex-col items-center gap-3 audit-accent-ring"
            >
                <div className="w-12 h-12 rounded-xl audit-accent-icon-box flex items-center justify-center">
                    <FileSpreadsheet size={26} aria-hidden="true" />
                </div>
                <div>
                    <span className="text-sm font-extrabold text-slate-100 block">
                        {actionLabel}
                    </span>
                    {actionHint && (
                        <span className="text-xs text-slate-400 block mt-1">
                            {actionHint}
                        </span>
                    )}
                </div>
            </button>

            {onOpenRules && (
                <div className="text-center pt-1">
                    <button
                        type="button"
                        onClick={onOpenRules}
                        className="inline-flex items-center gap-1.5 text-xs audit-accent-text font-bold transition-colors hover:underline cursor-pointer rounded px-2 py-1 audit-accent-ring"
                    >
                        <BookOpen size={13} aria-hidden="true" />
                        <span>Ver catálogo de reglas</span>
                    </button>
                </div>
            )}
        </div>
    );
}

export function AuditStatusBanner({
    tone = 'success',
    icon,
    message,
    onDismiss,
    actions,
}: {
    tone?: 'success' | 'info' | 'warning' | 'danger';
    icon?: React.ReactNode;
    message: string;
    onDismiss?: () => void;
    actions?: React.ReactNode;
}) {
    const toneClass =
        tone === 'success'
            ? 'bg-emerald-500/15 border-emerald-600/35 text-emerald-900 dark:text-emerald-200'
            : tone === 'warning'
            ? 'bg-amber-500/15 border-amber-600/35 text-amber-900 dark:text-amber-200'
            : tone === 'danger'
            ? 'bg-rose-500/15 border-rose-600/35 text-rose-900 dark:text-rose-200'
            : 'audit-accent-chip';

    return (
        <div
            role={tone === 'danger' ? 'alert' : 'status'}
            className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold animate-fade-in ${toneClass}`}
        >
            <div className="flex items-center gap-2 min-w-0 flex-1">
                {icon}
                <span className="break-words">{message}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
                {actions}
                {onDismiss && (
                    <button
                        type="button"
                        onClick={onDismiss}
                        aria-label="Cerrar notificación"
                        className="inline-flex items-center justify-center w-7 h-7 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer audit-accent-ring"
                    >
                        <X size={14} aria-hidden="true" />
                    </button>
                )}
            </div>
        </div>
    );
}

export function AuditSearchInput({
    value,
    onChange,
    placeholder = 'Buscar...',
    ariaLabel = 'Buscar registros',
    className = 'w-full sm:w-72',
}: {
    value: string;
    onChange: (next: string) => void;
    placeholder?: string;
    ariaLabel?: string;
    className?: string;
}) {
    return (
        <div className={`relative flex items-center ${className}`}>
            <Search size={14} className="absolute left-3 text-slate-400 pointer-events-none" aria-hidden="true" />
            <input
                type="text"
                value={value}
                aria-label={ariaLabel}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full bg-navy-950 border border-navy-800 rounded-lg pl-9 pr-8 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 audit-accent-focus"
            />
            {value && (
                <button
                    type="button"
                    onClick={() => onChange('')}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2 inline-flex items-center justify-center w-5 h-5 rounded text-slate-400 hover:text-slate-100 hover:bg-navy-850 cursor-pointer audit-accent-ring"
                >
                    <X size={12} aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

export function AuditPagination({
    page,
    totalPages,
    totalRecords,
    shownCount,
    onPageChange,
}: {
    page: number;
    totalPages: number;
    totalRecords: number;
    shownCount?: number;
    onPageChange: (nextPage: number) => void;
}) {
    const safeTotal = Math.max(1, totalPages || 1);
    const safePage = Math.min(Math.max(1, page || 1), safeTotal);
    return (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-navy-800 text-xs text-slate-400">
            <span className="font-semibold">
                {typeof shownCount === 'number'
                    ? `Mostrando ${shownCount.toLocaleString()} de ${totalRecords.toLocaleString()} registros`
                    : `${totalRecords.toLocaleString()} registros`}
            </span>
            <div className="flex items-center gap-2">
                <AuditButton
                    variant="secondary"
                    size="sm"
                    disabled={safePage <= 1}
                    aria-label="Página anterior"
                    onClick={() => onPageChange(safePage - 1)}
                >
                    <ChevronLeft size={14} aria-hidden="true" />
                    <span>Anterior</span>
                </AuditButton>
                <span className="px-2 font-mono font-bold text-slate-200 whitespace-nowrap">
                    Página {safePage} de {safeTotal}
                </span>
                <AuditButton
                    variant="secondary"
                    size="sm"
                    disabled={safePage >= safeTotal}
                    aria-label="Página siguiente"
                    onClick={() => onPageChange(safePage + 1)}
                >
                    <span>Siguiente</span>
                    <ChevronRight size={14} aria-hidden="true" />
                </AuditButton>
            </div>
        </div>
    );
}
