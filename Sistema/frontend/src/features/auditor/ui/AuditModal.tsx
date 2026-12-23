import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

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

/** Modal accesible (WCAG 2.2 AA): role="dialog", aria-modal, Escape, scrim oscuro real y scroll interno. */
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

    useEffect(() => {
        if (!isOpen) return;
        const prevFocused = document.activeElement as HTMLElement | null;
        dialogRef.current?.focus();

        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !closeDisabled) {
                e.stopPropagation();
                onClose();
            }
        };
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('keydown', handleKey);
            prevFocused?.focus?.();
        };
    }, [isOpen, closeDisabled, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="view-modal fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-fade-in"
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
                className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col rounded-2xl border border-navy-800 bg-navy-950 text-slate-100 shadow-2xl overflow-hidden animate-scale-up focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500`}
            >
                <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-navy-800 bg-navy-900 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        {icon && (
                            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-600/30 text-cyan-800 dark:text-cyan-300 flex items-center justify-center shrink-0">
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
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-navy-850 transition-colors shrink-0 disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 scrollbar-thin">
                    {children}
                </div>

                {footer && (
                    <div className="flex flex-wrap items-center justify-end gap-2.5 px-4 sm:px-6 py-3.5 border-t border-navy-800 bg-navy-900 shrink-0">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}
