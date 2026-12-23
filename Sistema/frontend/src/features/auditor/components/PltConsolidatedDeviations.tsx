import { AuditDeviationsPanel } from '../ui/AuditDeviationsPanel';
import { SeverityBadge } from '../ui/AuditPrimitives';

interface PltConsolidatedDeviationsProps {
    kpis: any;
    selectedObservation: string | null;
    setSelectedObservation: (obs: string | null) => void;
    isConsolidatedExpanded: boolean;
    setIsConsolidatedExpanded: (expanded: boolean) => void;
}

export default function PltConsolidatedDeviations({
    kpis,
    selectedObservation,
    setSelectedObservation,
    isConsolidatedExpanded,
    setIsConsolidatedExpanded,
}: PltConsolidatedDeviationsProps) {
    if (!kpis) return null;

    const alertas = (kpis.error_types_detailed?.alertas || []).map((a: any) => ({ ...a, _sev: 'ALERTA' as const }));
    const advertencias = (kpis.error_types_detailed?.advertencias || []).map((a: any) => ({ ...a, _sev: 'ADVERTENCIA' as const }));
    const allItems = [...alertas, ...advertencias];

    if (allItems.length === 0) return null;

    const totalObs = (kpis.familia2?.total_alertas || 0) + (kpis.familia2?.total_advertencias || 0) || 1;
    const displayedItems = isConsolidatedExpanded ? allItems : allItems.slice(0, 5);

    return (
        <AuditDeviationsPanel
            title="Reglas con más desviaciones"
            subtitle="Selecciona una regla para filtrar el detalle de incidencias."
            toggleActive={allItems.length > 5 ? isConsolidatedExpanded : undefined}
            toggleLabel={
                allItems.length > 5
                    ? isConsolidatedExpanded
                        ? 'Ver Top 5'
                        : `Ver todas (${allItems.length})`
                    : undefined
            }
            onToggle={
                allItems.length > 5
                    ? () => {
                          setIsConsolidatedExpanded(!isConsolidatedExpanded);
                          if (isConsolidatedExpanded) setSelectedObservation(null);
                      }
                    : undefined
            }
            actions={
                selectedObservation ? (
                    <button
                        type="button"
                        onClick={() => setSelectedObservation(null)}
                        className="text-xs font-bold text-cyan-800 dark:text-cyan-300 hover:underline cursor-pointer rounded px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        Quitar filtro
                    </button>
                ) : undefined
            }
        >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {displayedItems.map((item) => {
                    const isSelected = selectedObservation === item.mensaje;
                    const pctGlobal = (((item.cantidad || 0) / totalObs) * 100).toFixed(1);
                    const isAlert = item._sev === 'ALERTA';
                    return (
                        <button
                            key={`${item._sev}-${item.mensaje}`}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedObservation(isSelected ? null : item.mensaje)}
                            className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                isSelected
                                    ? 'bg-cyan-500/15 border-cyan-600/60 dark:border-cyan-500/60 ring-1 ring-cyan-500/30'
                                    : 'bg-navy-900/70 border-navy-800 hover:border-cyan-500/50 hover:bg-navy-900'
                            }`}
                        >
                            <div className="flex items-start justify-between gap-2 text-xs">
                                <div className="space-y-1.5 min-w-0 flex-1">
                                    <SeverityBadge severity={item._sev} />
                                    <p className="font-semibold text-slate-100 leading-snug break-words">{item.mensaje}</p>
                                </div>
                                <div className="text-right font-mono shrink-0">
                                    <div className="font-bold text-slate-100">{(item.cantidad || 0).toLocaleString()}</div>
                                    <div className={isAlert ? 'text-rose-700 dark:text-rose-300 font-bold' : 'text-amber-800 dark:text-amber-300 font-bold'}>
                                        {pctGlobal}%
                                    </div>
                                </div>
                            </div>
                            <div className="w-full bg-navy-950 rounded-full h-1.5 mt-2.5 overflow-hidden border border-navy-800">
                                <div
                                    className={`h-full rounded-full transition-all duration-300 ${
                                        isAlert ? 'bg-rose-500' : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${Math.min(100, Math.max(4, parseFloat(pctGlobal)))}%` }}
                                />
                            </div>
                        </button>
                    );
                })}
            </div>
        </AuditDeviationsPanel>
    );
}
