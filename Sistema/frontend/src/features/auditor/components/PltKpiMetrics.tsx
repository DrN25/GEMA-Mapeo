import { Map, Layers, Activity, ShieldCheck, Check } from 'lucide-react';
import { KpiCard } from '../../../components/ui/KpiCard';
import { AuditCard } from '../ui/AuditPrimitives';

interface PltKpiMetricsProps {
    kpis: any;
    filterTipo: string;
    onFilterTipo: (tipo: string) => void;
    filterSecuencia?: string;
    onFilterSecuencia?: (sec: string) => void;
}

export default function PltKpiMetrics({
    kpis,
    filterTipo,
    onFilterTipo,
    filterSecuencia = '',
    onFilterSecuencia,
}: PltKpiMetricsProps) {
    if (!kpis) return null;

    const f2 = kpis.familia2 || {};
    const totalFields = f2.total_fields || 1;
    const pctFieldsCorrectos = (((f2.total_correctos || 0) / totalFields) * 100).toFixed(1);
    const pctFieldsVacios = (((f2.total_vacios || 0) / totalFields) * 100).toFixed(1);
    const pctFieldsAdvs = (((f2.total_advertencias || 0) / totalFields) * 100).toFixed(1);
    const pctFieldsAlertas = (((f2.total_alertas || 0) / totalFields) * 100).toFixed(1);

    const f3 = kpis.familia3 || {};
    const totalFilas = f3.total_registros || 1;
    const pctFilasCorrectas = (((f3.registros_correctos || 0) / totalFilas) * 100).toFixed(1);
    const pctFilasVacias = (((f3.registros_vacio || 0) / totalFilas) * 100).toFixed(1);
    const pctFilasAdvs = (((f3.registros_advertencia || 0) / totalFilas) * 100).toFixed(1);
    const pctFilasAlertas = (((f3.registros_alerta || 0) / totalFilas) * 100).toFixed(1);

    const integ = kpis.integridad_celdas || {};
    const totalCeldas = integ.total_celdas || 1;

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
                        label="Celdas de mapeo"
                        value={kpis.familia1.total_celdas?.toLocaleString() ?? 0}
                        subtitle="Estaciones evaluadas"
                        accentValue
                        icon={<Map size={22} />}
                    />
                    <KpiCard
                        tone="sky"
                        label="Total ensayos PLT"
                        value={kpis.familia1.total_registros?.toLocaleString() ?? 0}
                        subtitle="Muestras evaluadas"
                        accentValue
                        icon={<Layers size={22} />}
                    />
                    <KpiCard
                        tone="emerald"
                        label="Muestras / celda"
                        value={kpis.familia1.promedio_muestras_por_celda ?? 4}
                        subtitle="Referencia: 4.0 (A-B-C-D)"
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
                            <KpiCard tone="emerald" layout="compact" label="Celdas OK" value={(kpis.familia2.total_correctos || 0).toLocaleString()} accentValue headerRight={`${pctFieldsCorrectos}%`} />
                            <KpiCard tone="sky" layout="compact" label="Vacíos" value={(kpis.familia2.total_vacios || 0).toLocaleString()} accentValue headerRight={`${pctFieldsVacios}%`} subtitle={filterHint(filterTipo === 'VACIO')} active={filterTipo === 'VACIO'} onClick={() => onFilterTipo('VACIO')} />
                            <KpiCard tone="amber" layout="compact" label="Advertencias" value={(kpis.familia2.total_advertencias || 0).toLocaleString()} accentValue headerRight={`${pctFieldsAdvs}%`} subtitle={filterHint(filterTipo === 'ADVERTENCIA')} active={filterTipo === 'ADVERTENCIA'} onClick={() => onFilterTipo('ADVERTENCIA')} />
                            <KpiCard tone="rose" layout="compact" label="Alertas" value={(kpis.familia2.total_alertas || 0).toLocaleString()} accentValue headerRight={`${pctFieldsAlertas}%`} subtitle={filterHint(filterTipo === 'ALERTA')} active={filterTipo === 'ALERTA'} onClick={() => onFilterTipo('ALERTA')} />
                        </div>
                    </AuditCard>
                )}

                {kpis.familia3 && (
                    <AuditCard className="p-4 sm:p-5 space-y-4">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 border-b border-navy-800 pb-2 flex flex-wrap items-center justify-between gap-2">
                            <span>Revisión por filas de muestra</span>
                            <span className="text-xs bg-navy-850 text-slate-300 px-2 py-0.5 rounded font-mono border border-navy-800">
                                {(kpis.familia3.total_registros || 0).toLocaleString()} filas
                            </span>
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <KpiCard tone="emerald" layout="compact" label="Filas OK" value={(kpis.familia3.registros_correctos || 0).toLocaleString()} accentValue headerRight={`${pctFilasCorrectas}%`} />
                            <KpiCard tone="sky" layout="compact" label="Con vacíos" value={(kpis.familia3.registros_vacio || 0).toLocaleString()} accentValue headerRight={`${pctFilasVacias}%`} />
                            <KpiCard tone="amber" layout="compact" label="Con advs." value={(kpis.familia3.registros_advertencia || 0).toLocaleString()} accentValue headerRight={`${pctFilasAdvs}%`} />
                            <KpiCard tone="rose" layout="compact" label="Con alertas" value={(kpis.familia3.registros_alerta || 0).toLocaleString()} accentValue headerRight={`${pctFilasAlertas}%`} />
                        </div>
                    </AuditCard>
                )}
            </div>

            {kpis.integridad_celdas && (
                <AuditCard className="p-4 sm:p-5 space-y-4">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 border-b border-navy-800 pb-2 flex flex-wrap justify-between items-center gap-2">
                        <span className="flex items-center gap-2">
                            <ShieldCheck size={15} className="text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                            <span>Secuencias A-B-C-D por celda</span>
                        </span>
                        <span className="text-xs bg-navy-850 text-slate-300 px-2 py-0.5 rounded font-mono border border-navy-800">
                            {totalCeldas.toLocaleString()} celdas
                        </span>
                    </h3>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        <KpiCard tone="emerald" layout="compact" label="Correctas (4/4)" value={integ.correctas_abcd ?? 0} accentValue headerRight={`${(((integ.correctas_abcd || 0) / totalCeldas) * 100).toFixed(1)}%`} active={filterSecuencia === 'CORRECTO'} onClick={() => onFilterSecuencia?.(filterSecuencia === 'CORRECTO' ? '' : 'CORRECTO')} />
                        <KpiCard tone="amber" layout="compact" label="En desorden" value={integ.desorden_abcd ?? 0} accentValue headerRight={`${(((integ.desorden_abcd || 0) / totalCeldas) * 100).toFixed(1)}%`} active={filterSecuencia === 'DESORDEN'} onClick={() => onFilterSecuencia?.(filterSecuencia === 'DESORDEN' ? '' : 'DESORDEN')} />
                        <KpiCard tone="sky" layout="compact" label="Incompletas (<4)" value={integ.incompletas_abcd ?? 0} accentValue headerRight={`${(((integ.incompletas_abcd || 0) / totalCeldas) * 100).toFixed(1)}%`} active={filterSecuencia === 'INCOMPLETA'} onClick={() => onFilterSecuencia?.(filterSecuencia === 'INCOMPLETA' ? '' : 'INCOMPLETA')} />
                        <KpiCard tone="orange" layout="compact" label="Excedentes (>4)" value={integ.excedentes_abcd ?? 0} accentValue headerRight={`${(((integ.excedentes_abcd || 0) / totalCeldas) * 100).toFixed(1)}%`} active={filterSecuencia === 'EXCEDENTE'} onClick={() => onFilterSecuencia?.(filterSecuencia === 'EXCEDENTE' ? '' : 'EXCEDENTE')} />
                        <KpiCard tone="rose" layout="compact" label="Anómalas" value={integ.anomalas_abcd ?? 0} accentValue headerRight={`${(((integ.anomalas_abcd || 0) / totalCeldas) * 100).toFixed(1)}%`} active={filterSecuencia === 'ANOMALA'} onClick={() => onFilterSecuencia?.(filterSecuencia === 'ANOMALA' ? '' : 'ANOMALA')} />
                    </div>
                </AuditCard>
            )}
        </div>
    );
}
