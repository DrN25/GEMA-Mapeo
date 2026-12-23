import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useAuditTheme } from './AuditThemeContext';

interface AuditModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
    maxWidthClass?: string;
    footer?: React.ReactNode;
    children: React.ReactNode;
    closeDisabled?: boolean;
}

/**
 * Modal accesible renderizado mediante React Portal en `document.body`.
 * Garantiza que el fondo oscuro y blur cubran TODA la ventana (incluidos sidebar y topbar),
 * heredando automáticamente el tema del módulo (violeta en Mapeo, cyan en Logueo).
 */
export function AuditModal({
    isOpen,
    onClose,
    title,
    subtitle,
    icon,
    maxWidthClass = 'max-w-2xl',
    footer,
    children,
    closeDisabled = false,
}: AuditModalProps) {
    const titleId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const theme = useAuditTheme();

    useEffect(() => {
        if (!isOpen) return;
        const prevFocused = document.activeElement as HTMLElement | null;
        dialogRef.current?.focus();

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !closeDisabled) {
                e.stopPropagation();
                onClose();
            }
        };
        document.addEventListener('keydown', handleKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener('keydown', handleKey);
            prevFocused?.focus?.();
        };
    }, [isOpen, closeDisabled, onClose]);

    if (!isOpen) return null;

    const modal = (
        <div
            data-audit-theme={theme}
            className="view-modal fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-6 bg-[#020617]/70 dark:bg-black/80 backdrop-blur-md animate-fade-in"
            onClick={() => {
                if (!closeDisabled) onClose();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
                className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col rounded-2xl border border-navy-800 bg-navy-950 text-slate-100 shadow-2xl overflow-hidden animate-scale-up focus-visible:outline-none audit-accent-ring`}
            >
                <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-navy-800 bg-navy-900 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        {icon && (
                            <div className="w-10 h-10 rounded-xl audit-accent-icon-box flex items-center justify-center shrink-0">
                                {icon}
                            </div>
                        )}
                        <div className="min-w-0">
                            <h2 id={titleId} className="text-sm sm:text-base font-extrabold text-slate-100 truncate">
                                {title}
                            </h2>
                            {subtitle && (
                                <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={closeDisabled}
                        aria-label="Cerrar ventana"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-navy-850 transition-colors shrink-0 disabled:opacity-40 cursor-pointer audit-accent-ring"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 scrollbar-thin">
                    {children}
                </div>

                {footer && (
                    <div className="flex flex-wrap items-center justify-end gap-2.5 px-5 sm:px-6 py-4 border-t border-navy-800 bg-navy-900 shrink-0">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
