import { Map, Layers, Activity, AlertTriangle } from 'lucide-react';
import { KpiCard } from '../../../components/ui/KpiCard';

interface KpiMetricsProps {
    kpis: any;
    numCeldasPadre: number;
    totalDiscontinuidades: number;
    totalMetrosMapped: number;
    periodLabel: string;
    filterTipo: string;
    onFilterTipo: (tipo: string) => void;
    variant?: 'full' | 'simplified';
}

export default function KpiMetrics({
    kpis,
    numCeldasPadre,
    totalDiscontinuidades,
    totalMetrosMapped,
    periodLabel,
    filterTipo,
    onFilterTipo,
    variant = 'full',
}: KpiMetricsProps) {
    if (!kpis) return null;

    // Cálculo de porcentajes de campos individuales
    const f2 = kpis.familia2 || {};
    const totalFields = f2.total_fields || 1;
    const pctFieldsCorrectos = ((f2.total_correctos || 0) / totalFields * 100).toFixed(1);
    const pctFieldsVacios = ((f2.total_vacios || 0) / totalFields * 100).toFixed(1);
    const pctFieldsAdvs = ((f2.total_advertencias || 0) / totalFields * 100).toFixed(1);
    const pctFieldsAlertas = ((f2.total_alertas || 0) / totalFields * 100).toFixed(1);

    const totalAlertas = f2.total_alertas || 0;
    const totalAdvertencias = f2.total_advertencias || 0;
    const totalVacios = f2.total_vacios || 0;
    const totalInconsistencias = totalAlertas + totalAdvertencias + totalVacios;

    // Variante simplificada: SOLO 4 KPIs
    if (variant === 'simplified') {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <KpiCard
                    tone="cyan"
                    label="Estaciones Evaluadas"
                    value={numCeldasPadre.toLocaleString()}
                    subtitle={periodLabel}
                    accentValue
                    icon={<Map size={22} />}
                />

                <KpiCard
                    tone="sky"
                    label="Estructuras Registradas"
                    value={totalDiscontinuidades.toLocaleString()}
                    subtitle={periodLabel}
                    accentValue
                    icon={<Layers size={22} />}
                />

                <KpiCard
                    tone="emerald"
                    label="Metros Totales Mapeados"
                    value={totalMetrosMapped.toLocaleString()}
                    unit="m"
                    subtitle={periodLabel}
                    accentValue
                    icon={<Activity size={22} />}
                />

                <KpiCard
                    tone="rose"
                    label="Total Inconsistencias"
                    value={totalInconsistencias.toLocaleString()}
                    accentValue
                    icon={<AlertTriangle size={22} />}
                    footer={
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-500/20">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-red-500/15 border border-red-500/30 text-red-500 dark:text-red-400">
                                <span>Alertas Críticas:</span>
                                <span>{totalAlertas.toLocaleString()}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-orange-500/15 border border-orange-500/30 text-orange-600 dark:text-orange-400">
                                <span>Advertencias:</span>
                                <span>{totalAdvertencias.toLocaleString()}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-yellow-500/15 border border-yellow-500/30 text-yellow-700 dark:text-yellow-400">
                                <span>Campos Vacíos:</span>
                                <span>{totalVacios.toLocaleString()}</span>
                            </span>
                        </div>
                    }
                />
            </div>
        );
    }

    // Cálculo de porcentajes de filas estructurales (variante full)
    const f3 = kpis.familia3 || {};
    const totalRows = f3.total_discontinuidades || 1;
    const pctDiscsCorrectas = ((f3.discontinuidades_correctas || 0) / totalRows * 100).toFixed(1);
    const pctDiscsVacias = ((f3.discontinuidades_vacios || 0) / totalRows * 100).toFixed(1);
    const pctDiscsAdvs = ((f3.discontinuidades_advertencias || 0) / totalRows * 100).toFixed(1);
    const pctDiscsAlertas = ((f3.discontinuidades_alertas || 0) / totalRows * 100).toFixed(1);

    return (
        <div className="space-y-6">
            {/* MONITOR KPIS METRICAS GENERALES */}
            {kpis.familia1 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <KpiCard
                        tone="cyan"
                        label="Estaciones Evaluadas"
                        value={numCeldasPadre.toLocaleString()}
                        subtitle={periodLabel}
                        accentValue
                        icon={<Map size={22} />}
                    />
                    <KpiCard
                        tone="sky"
                        label="Estructuras Registradas"
                        value={totalDiscontinuidades.toLocaleString()}
                        subtitle={periodLabel}
                        accentValue
                        icon={<Layers size={22} />}
                    />
                    <KpiCard
                        tone="emerald"
                        label="Metros Mapeados Totales"
                        value={totalMetrosMapped.toLocaleString()}
                        unit="m"
                        subtitle={periodLabel}
                        accentValue
                        icon={<Activity size={22} />}
                    />
                </div>
            )}

            {/* INTEGRIDAD POR CAMPOS VS DISCONTINUIDADES */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* REVISIÓN DE CAMPOS */}
                {kpis.familia2 && (
                    <div className="rounded-xl border border-navy-800 bg-navy-900/50 p-5 sm:p-6 space-y-4">
                        <h3 className="text-xs font-black uppercase text-slate-200 border-b border-navy-850 pb-2 flex flex-wrap items-center justify-between gap-2">
                            <span>Revisión de Datos por Celdas Individuales</span>
                            <span className="text-xs bg-navy-850 text-slate-400 px-2 py-0.5 rounded font-mono">
                                Total: {kpis.familia2.total_fields.toLocaleString()} campos
                            </span>
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                            <KpiCard
                                tone="emerald"
                                layout="compact"
                                label="Campos OK"
                                value={kpis.familia2.total_correctos.toLocaleString()}
                                accentValue
                                headerRight={`${pctFieldsCorrectos}%`}
                            />
                            <KpiCard
                                tone="yellow"
                                layout="compact"
                                label="Campos Vacíos"
                                value={kpis.familia2.total_vacios.toLocaleString()}
                                accentValue
                                headerRight={`${pctFieldsVacios}%`}
                                active={filterTipo === 'VACIO'}
                                onClick={() => onFilterTipo('VACIO')}
                            />
                            <KpiCard
                                tone="orange"
                                layout="compact"
                                label="Advertencias"
                                value={kpis.familia2.total_advertencias.toLocaleString()}
                                accentValue
                                headerRight={`${pctFieldsAdvs}%`}
                                active={filterTipo === 'ADVERTENCIA'}
                                onClick={() => onFilterTipo('ADVERTENCIA')}
                            />
                            <KpiCard
                                tone="rose"
                                layout="compact"
                                label="Alertas"
                                value={kpis.familia2.total_alertas.toLocaleString()}
                                accentValue
                                headerRight={`${pctFieldsAlertas}%`}
                                active={filterTipo === 'ALERTA'}
                                onClick={() => onFilterTipo('ALERTA')}
                            />
                        </div>
                    </div>
                )}

                {/* REVISIÓN DE REGISTROS (FILAS) */}
                {kpis.familia3 && (
                    <div className="rounded-xl border border-navy-800 bg-navy-900/50 p-5 sm:p-6 space-y-4">
                        <h3 className="text-xs font-black uppercase text-slate-200 border-b border-navy-850 pb-2 flex flex-wrap items-center justify-between gap-2">
                            <span>Revisión de Filas de Registro (Corridas/Juntas)</span>
                            <span className="text-xs bg-navy-850 text-slate-400 px-2 py-0.5 rounded font-mono">
                                Total: {kpis.familia3.total_discontinuidades.toLocaleString()} filas
                            </span>
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                            <KpiCard
                                tone="emerald"
                                layout="compact"
                                label="Filas Correctas"
                                value={kpis.familia3.discontinuidades_correctas.toLocaleString()}
                                accentValue
                                headerRight={`${pctDiscsCorrectas}%`}
                            />
                            <KpiCard
                                tone="yellow"
                                layout="compact"
                                label="Filas con Vacíos"
                                value={kpis.familia3.discontinuidades_vacios.toLocaleString()}
                                accentValue
                                headerRight={`${pctDiscsVacias}%`}
                            />
                            <KpiCard
                                tone="orange"
                                layout="compact"
                                label="Filas con Advs"
                                value={kpis.familia3.discontinuidades_advertencias.toLocaleString()}
                                accentValue
                                headerRight={`${pctDiscsAdvs}%`}
                            />
                            <KpiCard
                                tone="rose"
                                layout="compact"
                                label="Filas con Alertas"
                                value={kpis.familia3.discontinuidades_alertas.toLocaleString()}
                                accentValue
                                headerRight={`${pctDiscsAlertas}%`}
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}