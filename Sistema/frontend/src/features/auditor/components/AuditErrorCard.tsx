import { AlertTriangle, FileX2, Lock, RotateCcw, WifiOff, ArrowLeft } from 'lucide-react';

export type AuditErrorKind = 'network' | 'not_found' | 'auth' | 'bad_file' | 'processing';

interface AuditErrorCardProps {
    kind: AuditErrorKind;
    message: string;
    titleOverride?: string;
    onRetry?: () => void;
    onClose: () => void;
    closeLabel?: string;
    retryLabel?: string;
}

const META: Record<AuditErrorKind, { title: string; iconBg: string; iconColor: string; border: string; Icon: typeof AlertTriangle }> = {
    network: {
        title: 'Conexión con el servidor perdida',
        iconBg: 'bg-amber-500/10 border-amber-500/30',
        iconColor: 'text-amber-500 dark:text-amber-400',
        border: 'border-amber-500/30',
        Icon: WifiOff,
    },
    not_found: {
        title: 'Revisión no encontrada',
        iconBg: 'bg-rose-500/10 border-rose-500/30',
        iconColor: 'text-rose-500 dark:text-rose-400',
        border: 'border-rose-500/30',
        Icon: FileX2,
    },
    auth: {
        title: 'Sesión expirada o sin permisos',
        iconBg: 'bg-violet-500/10 border-violet-500/30',
        iconColor: 'text-violet-500 dark:text-violet-400',
        border: 'border-violet-500/30',
        Icon: Lock,
    },
    bad_file: {
        title: 'Archivo Excel inválido o incompleto',
        iconBg: 'bg-amber-500/10 border-amber-500/30',
        iconColor: 'text-amber-500 dark:text-amber-400',
        border: 'border-amber-500/30',
        Icon: AlertTriangle,
    },
    processing: {
        title: 'Error de procesamiento',
        iconBg: 'bg-rose-500/10 border-rose-500/30',
        iconColor: 'text-rose-500 dark:text-rose-400',
        border: 'border-rose-500/30',
        Icon: AlertTriangle,
    },
};

export default function AuditErrorCard({
    kind,
    message,
    titleOverride,
    onRetry,
    onClose,
    closeLabel = 'Volver al inicio',
    retryLabel = 'Reintentar',
}: AuditErrorCardProps) {
    const meta = META[kind] || META.processing;
    const Icon = meta.Icon;

    return (
        <div
            role="alert"
            className={`glass-panel rounded-2xl border ${meta.border} p-5 sm:p-8 max-w-xl mx-auto shadow-xl mt-6 sm:mt-10 text-center space-y-5`}
        >
            <div className={`p-3.5 rounded-full w-14 h-14 border flex items-center justify-center mx-auto ${meta.iconBg} ${meta.iconColor}`}>
                <Icon size={24} aria-hidden="true" />
            </div>

            <div className="space-y-2">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-100">
                    {titleOverride || meta.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed font-semibold max-w-md mx-auto break-words">
                    {message || 'No se pudo cargar la revisión solicitada.'}
                </p>
            </div>

            <div className="flex flex-wrap gap-2.5 justify-center pt-1">
                {onRetry && (
                    <button
                        type="button"
                        onClick={onRetry}
                        className="audit-btn-primary inline-flex items-center gap-1.5 bg-cyan-700 hover:bg-cyan-800 text-white dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        <RotateCcw size={14} />
                        <span>{retryLabel}</span>
                    </button>
                )}
                <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 bg-navy-850 hover:bg-navy-800 border border-navy-800 text-slate-200 px-4 py-2 rounded-lg text-xs font-black transition-all active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                    <ArrowLeft size={14} />
                    <span>{closeLabel}</span>
                </button>
            </div>
        </div>
    );
}
