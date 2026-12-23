import { useMemo } from 'react';
import { Calendar, Check } from 'lucide-react';

interface AuditCampaignChipsProps {
    years: string[];
    selectedYears: string[];
    onChange: (years: string[]) => void;
    compact?: boolean;
    label?: string;
}

/**
 * Selector canónico de campañas (sin opciones rápidas innecesarias).
 * Convención única: `selectedYears = []` significa "Todas las campañas".
 */
export function AuditCampaignChips({
    years,
    selectedYears,
    onChange,
    compact = false,
    label = 'Campañas',
}: AuditCampaignChipsProps) {
    const sortedYears = useMemo(
        () =>
            Array.from(new Set(years.map((y) => String(y).trim()).filter(Boolean))).sort((a, b) => {
                const na = Number(a);
                const nb = Number(b);
                if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
                return a.localeCompare(b, 'es');
            }),
        [years],
    );

    const isAll = selectedYears.length === 0;

    const toggleYear = (yr: string) => {
        if (selectedYears.includes(yr)) {
            onChange(selectedYears.filter((item) => item !== yr));
        } else {
            const next = [...selectedYears, yr].sort((a, b) => Number(a) - Number(b));
            onChange(next);
        }
    };

    if (sortedYears.length === 0) return null;

    if (compact) {
        return (
            <div
                role="group"
                aria-label={label}
                className="flex flex-wrap items-center gap-1 bg-navy-900 border border-navy-800 rounded-xl p-1 max-w-full"
            >
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 uppercase tracking-wider px-2 shrink-0">
                    <Calendar size={12} aria-hidden="true" />
                    <span className="hidden sm:inline">{label}:</span>
                </span>
                <button
                    type="button"
                    aria-pressed={isAll}
                    onClick={() => onChange([])}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer audit-accent-ring ${
                        isAll
                            ? 'audit-btn-primary shadow-sm'
                            : 'text-slate-300 hover:bg-navy-850 hover:text-slate-100'
                    }`}
                >
                    Todas
                </button>
                {sortedYears.map((yr) => {
                    const active = selectedYears.includes(yr);
                    return (
                        <button
                            key={yr}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleYear(yr)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer audit-accent-ring ${
                                active
                                    ? 'audit-btn-primary shadow-sm'
                                    : 'text-slate-300 hover:bg-navy-850 hover:text-slate-100'
                            }`}
                        >
                            {active && <Check size={11} strokeWidth={3} aria-hidden="true" />}
                            <span>{yr}</span>
                        </button>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="rounded-xl border border-navy-800 bg-navy-900/60 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Calendar size={14} className="audit-accent-text" aria-hidden="true" />
                    <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                        {label}
                    </span>
                </div>
                <span className="text-xs font-semibold text-slate-400">
                    {isAll ? `Todas (${sortedYears.length})` : `${selectedYears.length} seleccionada(s)`}
                </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
                <button
                    type="button"
                    aria-pressed={isAll}
                    onClick={() => onChange([])}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer audit-accent-ring ${
                        isAll
                            ? 'audit-btn-primary'
                            : 'bg-navy-950 border-navy-800 text-slate-300 hover:text-slate-100'
                    }`}
                >
                    Todas
                </button>
                {sortedYears.map((yr) => {
                    const active = selectedYears.includes(yr);
                    return (
                        <button
                            key={yr}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleYear(yr)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer audit-accent-ring ${
                                active
                                    ? 'audit-btn-primary'
                                    : 'bg-navy-950 border-navy-800 text-slate-300 hover:text-slate-100'
                            }`}
                        >
                            {active && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                            <span>{yr}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
