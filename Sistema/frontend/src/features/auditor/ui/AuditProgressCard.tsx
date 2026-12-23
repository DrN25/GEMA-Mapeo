import { CheckCircle2, Circle, Loader2, Trash2 } from 'lucide-react';
import { AuditButton } from './AuditPrimitives';

export type AuditProgressPhase = 'uploading' | 'processing';

interface AuditProgressCardProps {
    phase: AuditProgressPhase;
    uploadProgress: number;
    fileName?: string;
    excelReady?: boolean;
    validationLabel?: string;
    onCancel?: () => void;
    cancelLabel?: string;
}

export function AuditProgressCard({
    phase,
    uploadProgress,
    fileName,
    excelReady = false,
    validationLabel = 'Validando reglas y compilando métricas',
    onCancel,
    cancelLabel = 'Cancelar',
}: AuditProgressCardProps) {
    const safePct = Math.min(100, Math.max(0, Math.round(uploadProgress || 0)));
    const uploadDone = phase === 'processing' || safePct >= 100;

    const stages: Array<{ id: string; label: string; state: 'done' | 'active' | 'pending' }> = [
        {
            id: 'upload',
            label: uploadDone ? 'Archivo recibido por el servidor' : `Subiendo archivo (${safePct}%)`,
            state: uploadDone ? 'done' : 'active',
        },
        {
            id: 'validate',
            label: validationLabel,
            state: phase === 'processing' ? (excelReady ? 'done' : 'active') : 'pending',
        },
        {
            id: 'excel',
            label: 'Preparando reporte Excel',
            state: excelReady ? 'done' : 'pending',
        },
    ];

    return (
        <div
            role="status"
            aria-live="polite"
            className="audit-panel audit-panel-accent rounded-2xl max-w-lg mx-auto p-6 sm:p-8 mt-6 sm:mt-10 space-y-6 animate-fade-in"
        >
            <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl audit-accent-icon-box flex items-center justify-center shrink-0">
                    <Loader2 size={20} className="animate-spin" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-100 truncate">
                        {phase === 'uploading' ? `Subiendo archivo · ${safePct}%` : 'Procesando revisión'}
                    </h3>
                    {fileName && (
                        <p className="text-xs text-slate-400 truncate mt-0.5" title={fileName}>
                            {fileName}
                        </p>
                    )}
                </div>
            </div>

            <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-300">Transferencia</span>
                    <span className="font-mono audit-accent-text font-bold tabular-nums">{safePct}%</span>
                </div>
                <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={safePct}
                    aria-label="Progreso de carga del archivo"
                    className="w-full h-2.5 bg-navy-850 rounded-full overflow-hidden border border-navy-800"
                >
                    <div
                        className="audit-progress-bar h-full transition-all duration-200 rounded-full"
                        style={{ width: `${safePct}%` }}
                    />
                </div>
            </div>

            <ol className="space-y-2.5 pt-2 border-t border-navy-800">
                {stages.map((st) => (
                    <li key={st.id} className="flex items-center gap-2.5 text-xs font-semibold">
                        {st.state === 'done' ? (
                            <CheckCircle2 size={16} className="text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                        ) : st.state === 'active' ? (
                            <Loader2 size={16} className="audit-accent-text animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                            <Circle size={16} className="text-slate-400/70 shrink-0" aria-hidden="true" />
                        )}
                        <span
                            className={
                                st.state === 'done'
                                    ? 'text-emerald-800 dark:text-emerald-300'
                                    : st.state === 'active'
                                    ? 'text-slate-100'
                                    : 'text-slate-400'
                            }
                        >
                            {st.label}
                        </span>
                    </li>
                ))}
            </ol>

            {phase === 'processing' && (
                <p className="text-xs text-slate-400 leading-relaxed bg-navy-900 border border-navy-800 rounded-xl p-3">
                    Se ejecuta en segundo plano en el servidor. Puedes cambiar de vista sin interrumpir el análisis.
                </p>
            )}

            {onCancel && (
                <AuditButton variant="danger" onClick={onCancel} className="w-full py-2.5">
                    <Trash2 size={14} aria-hidden="true" />
                    <span>{cancelLabel}</span>
                </AuditButton>
            )}
        </div>
    );
}
