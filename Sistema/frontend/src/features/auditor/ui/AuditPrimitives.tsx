import React from 'react';
import { AlertOctagon, AlertTriangle, HelpCircle, X } from 'lucide-react';
import type { AuditSeverity } from '../types';

export type AuditButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

interface AuditButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: AuditButtonVariant;
    size?: 'sm' | 'md';
}

const BUTTON_VARIANTS: Record<AuditButtonVariant, string> = {
    // Contraste AA verificado: cyan-700 + blanco (5.36:1) en claro; cyan-400 + #020617 (10.7:1) en oscuro.
    primary:
        'audit-btn-primary bg-cyan-700 hover:bg-cyan-800 text-white border border-cyan-800/40 ' +
        'dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] dark:border-cyan-300/40 shadow-sm',
    secondary:
        'bg-navy-850 hover:bg-navy-800 text-slate-100 border border-navy-800',
    outline:
        'bg-transparent hover:bg-cyan-500/10 text-cyan-800 border border-cyan-700/40 ' +
        'dark:text-cyan-300 dark:border-cyan-500/35 dark:hover:bg-cyan-500/15',
    danger:
        'bg-rose-500/15 hover:bg-rose-600 text-rose-800 hover:text-white border border-rose-500/40 ' +
        'dark:bg-rose-500/15 dark:hover:bg-rose-600 dark:text-rose-200 dark:hover:text-white dark:border-rose-500/35',
    ghost:
        'bg-transparent hover:bg-navy-850 text-slate-200 border border-transparent',
};

const BUTTON_SIZES: Record<'sm' | 'md', string> = {
    sm: 'px-3 py-1.5 text-xs min-h-[32px]',
    md: 'px-4 py-2 text-xs min-h-[36px]',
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
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-1 focus-visible:ring-offset-transparent ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
            {...rest}
        />
    );
}

export function AuditCard({
    children,
    className = '',
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={`glass-panel rounded-xl border border-navy-800 ${className}`}>
            {children}
        </div>
    );
}

export function SeverityBadge({ severity }: { severity: AuditSeverity | string }) {
    const up = String(severity || '').toUpperCase();
    if (up === 'ALERTA') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border bg-rose-500/15 text-rose-800 border-rose-500/35 dark:text-rose-200 dark:border-rose-500/40 whitespace-nowrap">
                <AlertOctagon size={12} aria-hidden="true" />
                <span>Alerta</span>
            </span>
        );
    }
    if (up === 'ADVERTENCIA') {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border bg-amber-500/15 text-amber-900 border-amber-500/40 dark:text-amber-200 dark:border-amber-500/40 whitespace-nowrap">
                <AlertTriangle size={12} aria-hidden="true" />
                <span>Advertencia</span>
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border bg-sky-500/15 text-sky-900 border-sky-500/40 dark:text-sky-200 dark:border-sky-500/40 whitespace-nowrap">
            <HelpCircle size={12} aria-hidden="true" />
            <span>{up === 'SIN_INFORMACION' ? 'Sin info (-1)' : 'Vacío'}</span>
        </span>
    );
}

export function AuditEmptyState({
    icon,
    title,
    description,
    actionLabel,
    onAction,
    secondaryAction,
}: {
    icon: React.ReactNode;
    title: string;
    description: string;
    actionLabel: string;
    onAction: () => void;
    secondaryAction?: React.ReactNode;
}) {
    return (
        <AuditCard className="p-6 sm:p-10 max-w-xl mx-auto text-center space-y-5 mt-4 sm:mt-8 border-dashed border-cyan-600/40 dark:border-cyan-500/35">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-cyan-500/15 border border-cyan-600/30 text-cyan-800 dark:text-cyan-300 flex items-center justify-center mx-auto">
                {icon}
            </div>
            <div className="space-y-1.5">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-100">
                    {title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
                    {description}
                </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
                <AuditButton variant="primary" onClick={onAction}>
                    {actionLabel}
                </AuditButton>
                {secondaryAction}
            </div>
        </AuditCard>
    );
}

export function AuditStatusBanner({
    tone = 'success',
    message,
    onDismiss,
    actions,
}: {
    tone?: 'success' | 'info' | 'warning' | 'danger';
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
            : 'bg-cyan-500/15 border-cyan-600/35 text-cyan-900 dark:text-cyan-200';

    return (
        <div
            role={tone === 'danger' ? 'alert' : 'status'}
            className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold animate-fade-in ${toneClass}`}
        >
            <div className="flex items-center gap-2 min-w-0 flex-1">{message}</div>
            <div className="flex items-center gap-2 shrink-0">
                {actions}
                {onDismiss && (
                    <button
                        type="button"
                        onClick={onDismiss}
                        aria-label="Cerrar notificación"
                        className="inline-flex items-center justify-center w-7 h-7 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        <X size={14} aria-hidden="true" />
                    </button>
                )}
            </div>
        </div>
    );
}
