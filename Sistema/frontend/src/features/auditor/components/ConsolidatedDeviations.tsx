import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { AuditDeviationsPanel } from '../ui/AuditDeviationsPanel';

interface ConsolidatedDeviationsProps {
    kpis: any;
    uniqueYears: string[];
    coreObservationTypes: string[];
    selectedObservation: string | null;
    setSelectedObservation: (obs: string | null) => void;
    isConsolidatedExpanded: boolean;
    setIsConsolidatedExpanded: (expanded: boolean) => void;
}

export default function ConsolidatedDeviations({
    kpis,
    uniqueYears,
    coreObservationTypes,
    selectedObservation,
    setSelectedObservation,
    isConsolidatedExpanded,
    setIsConsolidatedExpanded,
}: ConsolidatedDeviationsProps) {
    if (!kpis || !kpis.consolidado_observaciones) return null;

    return (
        <AuditDeviationsPanel
            title="Consolidado de desviaciones"
            subtitle="Inconsistencias agrupadas por campaña."
            toggleActive={isConsolidatedExpanded}
            toggleLabel={
                (isConsolidatedExpanded ? 'Ocultar matriz' : 'Ver matriz') as string
            }
            onToggle={() => {
                setIsConsolidatedExpanded(!isConsolidatedExpanded);
                if (isConsolidatedExpanded) setSelectedObservation(null);
            }}
            actions={
                <span className="text-slate-400" aria-hidden="true">
                    {isConsolidatedExpanded ? <EyeOff size={14} /> : <Eye size={14} />}
                </span>
            }
        >
            {isConsolidatedExpanded && (
                <div className="border-t border-navy-800 pt-4 space-y-5 animate-fade-in">
                    {!selectedObservation ? (
                        <div className="space-y-3">
                            <p className="text-xs text-slate-400">
                                Selecciona una observación para ver tendencia por campaña y estaciones más afectadas.
                            </p>

                            <div className="overflow-x-auto rounded-xl border border-navy-800 bg-navy-950 scrollbar-thin">
                                <table className="w-full text-xs text-left border-collapse">
                                    <thead className="bg-navy-900 text-slate-300 font-bold uppercase tracking-wider border-b border-navy-800">
                                        <tr>
                                            <th className="py-2.5 px-4">Tipo de inconsistencia</th>
                                            {uniqueYears.map((yr) => {
                                                const sev = kpis.consolidado_observaciones[yr]?.severity || 'OK';
                                                const badgeColor =
                                                    sev === 'CRÍTICO'
                                                        ? 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/35'
                                                        : sev === 'MODERADO'
                                                        ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/40'
                                                        : 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border border-emerald-500/35';
                                                return (
                                                    <th key={yr} className="py-2.5 px-3 text-center min-w-[110px]">
                                                        <div className="font-mono font-extrabold text-slate-100">{yr}</div>
                                                        <div className={`mt-1 inline-block text-xs font-bold px-2 py-0.5 rounded uppercase ${badgeColor}`}>
                                                            {sev}
                                                        </div>
                                                    </th>
                                                );
                                            })}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-navy-800/60 text-slate-200">
                                        {coreObservationTypes.length === 0 ? (
                                            <tr>
                                                <td colSpan={uniqueYears.length + 1} className="py-6 text-center text-slate-400">
                                                    Sin desviaciones registradas.
                                                </td>
                                            </tr>
                                        ) : (
                                            coreObservationTypes.map((obsType) => (
                                                <tr
                                                    key={obsType}
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={() => setSelectedObservation(obsType)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                            e.preventDefault();
                                                            setSelectedObservation(obsType);
                                                        }
                                                    }}
                                                    className="hover:bg-cyan-500/10 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500"
                                                >
                                                    <td className="py-2.5 px-4 text-slate-100 font-semibold">{obsType}</td>
                                                    {uniqueYears.map((yr) => {
                                                        const val = kpis.consolidado_observaciones[yr]?.[obsType]?.incidents || 0;
                                                        return (
                                                            <td key={yr} className="py-2.5 px-3 text-center font-mono">
                                                                <span
                                                                    className={`inline-block px-2 py-0.5 rounded text-xs font-bold border ${
                                                                        val > 50
                                                                            ? 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/35'
                                                                            : val > 10
                                                                            ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/40'
                                                                            : val > 0
                                                                            ? 'bg-sky-500/15 text-sky-900 dark:text-sky-200 border-sky-500/40'
                                                                            : 'text-slate-400 border-transparent'
                                                                    }`}
                                                                >
                                                                    {val.toLocaleString()}
                                                                </span>
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            <div className="border-b border-navy-800 pb-3 space-y-1.5">
                                <button
                                    type="button"
                                    onClick={() => setSelectedObservation(null)}
                                    className="inline-flex items-center gap-1.5 text-xs text-cyan-800 dark:text-cyan-300 hover:underline font-bold cursor-pointer rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                                >
                                    <ArrowLeft size={14} aria-hidden="true" />
                                    <span>Volver al consolidado</span>
                                </button>
                                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-100">
                                    {selectedObservation}
                                </h4>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                {[
                                    { key: 'incidents', title: 'Ocurrencias por campaña', threshold: 25, altTone: 'bg-amber-500/25 border-amber-500' },
                                    { key: 'affected_stations', title: 'Estaciones afectadas por año', threshold: 5, altTone: 'bg-sky-500/25 border-sky-500' },
                                ].map((chart) => {
                                    const maxVal = Math.max(
                                        ...uniqueYears.map((y) => kpis.consolidado_observaciones[y]?.[selectedObservation]?.[chart.key] || 0),
                                        1,
                                    );
                                    return (
                                        <div key={chart.key} className="bg-navy-900/60 border border-navy-800 p-4 rounded-xl space-y-3">
                                            <h5 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                                                {chart.title}
                                            </h5>
                                            <div className="overflow-x-auto pb-1">
                                                <div className="flex justify-between items-end h-44 min-w-[300px] gap-2 border-b border-navy-800 pb-2">
                                                    {uniqueYears.map((yr) => {
                                                        const val = kpis.consolidado_observaciones[yr]?.[selectedObservation]?.[chart.key] || 0;
                                                        const heightPct = val > 0 ? 8 + (val / maxVal) * 84 : 0;
                                                        return (
                                                            <div key={yr} className="flex flex-col items-center justify-end flex-1 min-w-[44px] h-full">
                                                                <span className="text-xs font-mono font-bold text-cyan-800 dark:text-cyan-300 mb-1">
                                                                    {val}
                                                                </span>
                                                                <div
                                                                    style={{ height: `${heightPct}%` }}
                                                                    className={`w-8 rounded-t border-t-2 transition-all ${
                                                                        val > chart.threshold ? 'bg-rose-500/25 border-rose-500' : chart.altTone
                                                                    }`}
                                                                />
                                                                <span className="text-xs font-mono font-semibold text-slate-400 mt-1.5">{yr}</span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="space-y-2.5">
                                <h5 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                                    Top 3 estaciones por campaña
                                </h5>
                                <div className="overflow-x-auto rounded-xl border border-navy-800 bg-navy-950">
                                    <table className="w-full text-xs text-left border-collapse">
                                        <thead className="bg-navy-900 text-slate-300 font-bold uppercase tracking-wider border-b border-navy-800">
                                            <tr>
                                                <th className="py-2.5 px-3 text-center w-24">Campaña</th>
                                                <th className="py-2.5 px-3">1° crítica</th>
                                                <th className="py-2.5 px-3">2° crítica</th>
                                                <th className="py-2.5 px-3">3° crítica</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-navy-800/60 text-slate-200">
                                            {uniqueYears.map((yr) => {
                                                const topList = kpis.consolidado_observaciones[yr]?.[selectedObservation]?.top_stations || [];
                                                return (
                                                    <tr key={yr}>
                                                        <td className="py-2.5 px-3 text-center font-mono font-bold">{yr}</td>
                                                        {[
                                                            'text-rose-800 dark:text-rose-200 bg-rose-500/15 border-rose-500/35',
                                                            'text-amber-900 dark:text-amber-200 bg-amber-500/15 border-amber-500/40',
                                                            'text-sky-900 dark:text-sky-200 bg-sky-500/15 border-sky-500/40',
                                                        ].map((badgeCls, idx) => (
                                                            <td key={idx} className="py-2.5 px-3">
                                                                {topList[idx] ? (
                                                                    <span className={`inline-block font-bold border px-2 py-0.5 rounded text-xs ${badgeCls}`}>
                                                                        {topList[idx].celda} <span className="font-mono">({topList[idx].count})</span>
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-slate-400">—</span>
                                                                )}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </AuditDeviationsPanel>
    );
}
