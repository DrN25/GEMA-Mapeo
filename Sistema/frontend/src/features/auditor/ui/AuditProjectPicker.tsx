import { CheckCircle2, Layers } from 'lucide-react';

export type AuditProjectOption = {
    id: string;
    label: string;
    hint?: string;
};

const DEFAULT_PROJECTS: AuditProjectOption[] = [
    { id: 'ferrobamba', label: 'Ferrobamba', hint: 'Catálogo Ferrobamba' },
    { id: 'chalco', label: 'Chalcobamba', hint: 'Catálogo Chalcobamba' },
];

interface AuditProjectPickerProps {
    value: string;
    onChange: (value: string) => void;
    options?: AuditProjectOption[];
    label?: string;
}

export function AuditProjectPicker({
    value,
    onChange,
    options = DEFAULT_PROJECTS,
    label = 'Proyecto',
}: AuditProjectPickerProps) {
    return (
        <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 uppercase tracking-wider">
                <Layers size={14} className="audit-accent-text" aria-hidden="true" />
                <span>{label}</span>
            </span>
            <div className={`grid grid-cols-1 ${options.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5`}>
                {options.map((opt) => {
                    const active = value === opt.id;
                    return (
                        <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChange(opt.id)}
                            className={`flex flex-col items-start p-3.5 rounded-xl border text-left transition-all cursor-pointer audit-accent-ring ${
                                active
                                    ? 'audit-accent-chip shadow-sm'
                                    : 'bg-navy-900 border-navy-800 text-slate-200 hover:bg-navy-850'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2 w-full">
                                <span className="text-xs font-extrabold uppercase tracking-wide">{opt.label}</span>
                                {active && (
                                    <CheckCircle2
                                        size={15}
                                        className="audit-accent-text shrink-0"
                                        aria-hidden="true"
                                    />
                                )}
                            </div>
                            {opt.hint && (
                                <span className="text-xs text-slate-400 mt-1">{opt.hint}</span>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
