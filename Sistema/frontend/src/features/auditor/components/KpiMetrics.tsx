import { Map, Layers, Activity, AlertTriangle, Check } from 'lucide-react';
import { KpiCard } from '../../../components/ui/KpiCard';
import { AuditCard } from '../ui/AuditPrimitives';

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

    const f2 = kpis.familia2 || {};
    const totalFields = f2.total_fields || 1;
    const pctFieldsCorrectos = (((f2.total_correctos || 0) / totalFields) * 100).toFixed(1);
    const pctFieldsVacios = (((f2.total_vacios || 0) / totalFields) * 100).toFixed(1);
    const pctFieldsAdvs = (((f2.total_advertencias || 0) / totalFields) * 100).toFixed(1);
    const pctFieldsAlertas = (((f2.total_alertas || 0) / totalFields) * 100).toFixed(1);

    const totalAlertas = f2.total_alertas || 0;
    const totalAdvertencias = f2.total_advertencias || 0;
    const totalVacios = f2.total_vacios || 0;
    const totalInconsistencias = totalAlertas + totalAdvertencias + totalVacios;

    if (variant === 'simplified') {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <KpiCard tone="cyan" label="Estaciones" value={numCeldasPadre.toLocaleString()} subtitle={periodLabel} accentValue icon={<Map size={22} />} />
                <KpiCard tone="sky" label="Estructuras" value={totalDiscontinuidades.toLocaleString()} subtitle={periodLabel} accentValue icon={<Layers size={22} />} />
                <KpiCard tone="emerald" label="Metros mapeados" value={totalMetrosMapped.toLocaleString()} unit="m" subtitle={periodLabel} accentValue icon={<Activity size={22} />} />
                <KpiCard
                    tone="rose"
                    label="Inconsistencias"
                    value={totalInconsistencias.toLocaleString()}
                    accentValue
                    icon={<AlertTriangle size={22} />}
                    footer={
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-navy-800 text-xs font-mono font-bold">
                            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/35">
                                Alertas: {totalAlertas.toLocaleString()}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/40">
                                Advs: {totalAdvertencias.toLocaleString()}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-900 dark:text-sky-200 border border-sky-500/40">
                                Vacíos: {totalVacios.toLocaleString()}
                            </span>
                        </div>
                    }
                />
            </div>
        );
    }

    const f3 = kpis.familia3 || {};
    const totalRows = f3.total_discontinuidades || 1;
    const pctDiscsCorrectas = (((f3.discontinuidades_correctas || 0) / totalRows) * 100).toFixed(1);
    const pctDiscsVacias = (((f3.discontinuidades_vacios || 0) / totalRows) * 100).toFixed(1);
    const pctDiscsAdvs = (((f3.discontinuidades_advertencias || 0) / totalRows) * 100).toFixed(1);
    const pctDiscsAlertas = (((f3.discontinuidades_alertas || 0) / totalRows) * 100).toFixed(1);

    const filterHint = (active: boolean) =>
        active ? (
            <span className="inline-flex items-center gap-1">
                <Check size={11} aria-hidden="true" /> Filtro activo
            </span>
        ) : (
            'Clic para filtrar'
        );

    return (
        <div className="space-y-5">
            {kpis.familia1 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <KpiCard
                        tone="cyan"
                        label="Estaciones evaluadas"
                        value={numCeldasPadre.toLocaleString()}
                        subtitle={periodLabel}
                        accentValue
                        icon={<Map size={22} />}
                    />
                    <KpiCard
                        tone="sky"
                        label="Total de filas procesadas"
                        value={totalDiscontinuidades.toLocaleString()}
                        subtitle={periodLabel}
                        accentValue
                        icon={<Layers size={22} />}
                    />
                    <KpiCard
                        tone="emerald"
                        label="Metros mapeados"
                        value={totalMetrosMapped.toLocaleString()}
                        unit="metros"
                        subtitle={periodLabel}
                        accentValue
                        icon={<Activity size={22} />}
                    />
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {kpis.familia2 && (
                    <AuditCard className="p-4 sm:p-5 space-y-4">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 border-b border-navy-800 pb-2 flex flex-wrap items-center justify-between gap-2">
                            <span>Revisión por celdas individuales</span>
                            <span className="text-xs bg-navy-850 text-slate-300 px-2 py-0.5 rounded font-mono border border-navy-800">
                                {(kpis.familia2.total_fields || 0).toLocaleString()} celdas
                            </span>
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <KpiCard
                                tone="emerald"
                                layout="compact"
                                label="Celdas OK"
                                value={(kpis.familia2.total_correctos || 0).toLocaleString()}
                                accentValue
                                headerRight={`${pctFieldsCorrectos}%`}
                            />
                            <KpiCard
                                tone="sky"
                                layout="compact"
                                label="Vacíos"
                                value={(kpis.familia2.total_vacios || 0).toLocaleString()}
                                accentValue
                                headerRight={`${pctFieldsVacios}%`}
                                subtitle={filterHint(filterTipo === 'VACIO')}
                                active={filterTipo === 'VACIO'}
                                onClick={() => onFilterTipo('VACIO')}
                            />
                            <KpiCard
                                tone="amber"
                                layout="compact"
                                label="Advertencias"
                                value={(kpis.familia2.total_advertencias || 0).toLocaleString()}
                                accentValue
                                headerRight={`${pctFieldsAdvs}%`}
                                subtitle={filterHint(filterTipo === 'ADVERTENCIA')}
                                active={filterTipo === 'ADVERTENCIA'}
                                onClick={() => onFilterTipo('ADVERTENCIA')}
                            />
                            <KpiCard
                                tone="rose"
                                layout="compact"
                                label="Alertas"
                                value={(kpis.familia2.total_alertas || 0).toLocaleString()}
                                accentValue
                                headerRight={`${pctFieldsAlertas}%`}
                                subtitle={filterHint(filterTipo === 'ALERTA')}
                                active={filterTipo === 'ALERTA'}
                                onClick={() => onFilterTipo('ALERTA')}
                            />
                        </div>
                    </AuditCard>
                )}

                {kpis.familia3 && (
                    <AuditCard className="p-4 sm:p-5 space-y-4">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 border-b border-navy-800 pb-2 flex flex-wrap items-center justify-between gap-2">
                            <span>Revisión por filas de registro</span>
                            <span className="text-xs bg-navy-850 text-slate-300 px-2 py-0.5 rounded font-mono border border-navy-800">
                                {(kpis.familia3.total_discontinuidades || 0).toLocaleString()} filas
                            </span>
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <KpiCard
                                tone="emerald"
                                layout="compact"
                                label="Filas OK"
                                value={(kpis.familia3.discontinuidades_correctas || 0).toLocaleString()}
                                accentValue
                                headerRight={`${pctDiscsCorrectas}%`}
                            />
                            <KpiCard
                                tone="sky"
                                layout="compact"
                                label="Con vacíos"
                                value={(kpis.familia3.discontinuidades_vacios || 0).toLocaleString()}
                                accentValue
                                headerRight={`${pctDiscsVacias}%`}
                            />
                            <KpiCard
                                tone="amber"
                                layout="compact"
                                label="Con advs."
                                value={(kpis.familia3.discontinuidades_advertencias || 0).toLocaleString()}
                                accentValue
                                headerRight={`${pctDiscsAdvs}%`}
                            />
                            <KpiCard
                                tone="rose"
                                layout="compact"
                                label="Con alertas"
                                value={(kpis.familia3.discontinuidades_alertas || 0).toLocaleString()}
                                accentValue
                                headerRight={`${pctDiscsAlertas}%`}
                            />
                        </div>
                    </AuditCard>
                )}
            </div>
        </div>
    );
}
