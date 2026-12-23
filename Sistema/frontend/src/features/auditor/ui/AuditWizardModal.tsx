import React from 'react';
import { Check, ChevronRight, UploadCloud } from 'lucide-react';
import { AuditModal } from './AuditModal';
import { AuditButton } from './AuditPrimitives';

export interface AuditWizardStepDef {
    num: 1 | 2 | 3;
    label: string;
}

const DEFAULT_STEPS: AuditWizardStepDef[] = [
    { num: 1, label: '1. Importar' },
    { num: 2, label: '2. Asignación' },
    { num: 3, label: '3. Confirmar' },
];

interface AuditWizardModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
    step: 1 | 2 | 3;
    steps?: AuditWizardStepDef[];
    canNext: boolean;
    isBusy?: boolean;
    nextHint?: string | null;
    confirmLabel?: string;
    maxWidthClass?: string;
    onBack: () => void;
    onNext: () => void;
    children: React.ReactNode;
}

/**
 * Modal de importación unificado en 3 pasos (1. Importar → 2. Asignación → 3. Confirmar).
 */
export function AuditWizardModal({
    isOpen,
    onClose,
    title,
    subtitle,
    icon,
    step,
    steps = DEFAULT_STEPS,
    canNext,
    isBusy = false,
    nextHint,
    confirmLabel = 'Iniciar revisión',
    maxWidthClass = 'max-w-3xl',
    onBack,
    onNext,
    children,
}: AuditWizardModalProps) {
    const footer = (
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
            <AuditButton variant="secondary" disabled={isBusy} onClick={step === 1 ? onClose : onBack}>
                {step === 1 ? 'Cancelar' : 'Atrás'}
            </AuditButton>

            <div className="flex flex-wrap items-center gap-2.5">
                {nextHint && (
                    <span role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        {nextHint}
                    </span>
                )}
                <AuditButton variant="primary" disabled={!canNext || isBusy} onClick={onNext}>
                    {step === 3 ? (
                        <>
                            <UploadCloud size={14} aria-hidden="true" />
                            <span>{confirmLabel}</span>
                        </>
                    ) : (
                        <>
                            <span>Siguiente</span>
                            <ChevronRight size={15} aria-hidden="true" />
                        </>
                    )}
                </AuditButton>
            </div>
        </div>
    );

    return (
        <AuditModal
            isOpen={isOpen}
            onClose={onClose}
            title={title}
            subtitle={subtitle}
            icon={icon}
            maxWidthClass={maxWidthClass}
            closeDisabled={isBusy}
            footer={footer}
        >
            <div className="space-y-5">
                <ol
                    aria-label="Pasos de importación"
                    className="grid grid-cols-3 rounded-xl overflow-hidden border border-navy-800 bg-navy-900"
                >
                    {steps.map((s) => {
                        const active = step === s.num;
                        const completed = step > s.num;
                        return (
                            <li
                                key={s.num}
                                aria-current={active ? 'step' : undefined}
                                className={`py-2.5 px-2 text-center text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
                                    active
                                        ? 'audit-step-active'
                                        : completed
                                        ? 'border-emerald-600/60 dark:border-emerald-400/60 text-emerald-800 dark:text-emerald-300 bg-emerald-500/10'
                                        : 'border-transparent text-slate-400'
                                }`}
                            >
                                {completed && <Check size={13} strokeWidth={3} aria-hidden="true" />}
                                <span>{s.label}</span>
                            </li>
                        );
                    })}
                </ol>

                {children}
            </div>
        </AuditModal>
    );
}
