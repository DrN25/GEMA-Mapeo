import { Layers, Activity, ShieldCheck } from 'lucide-react';
import { KpiCard } from '../../../components/ui/KpiCard';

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

    // Cálculo de porcentajes de campos individuales (familia2)
    const f2 = kpis.familia2 || {};
    const totalFields = f2.total_fields || 1;
    const pctFieldsCorrectos = ((f2.total_correctos || 0) / totalFields * 100).toFixed(1);
    const pctFieldsVacios = ((f2.total_vacios || 0) / totalFields * 100).toFixed(1);
    const pctFieldsAdvs = ((f2.total_advertencias || 0) / totalFields * 100).toFixed(1);
    const pctFieldsAlertas = ((f2.total_alertas || 0) / totalFields * 100).toFixed(1);

    // Cálculo de porcentajes a nivel de fila (familia3)
    const f3 = kpis.familia3 || {};
    const totalFilas = f3.total_registros || 1;
    const pctFilasCorrectas = ((f3.registros_correctos || 0) / totalFilas * 100).toFixed(1);
    const pctFilasVacias = ((f3.registros_vacio || 0) / totalFilas * 100).toFixed(1);
    const pctFilasAdvs = ((f3.registros_advertencia || 0) / totalFilas * 100).toFixed(1);
    const pctFilasAlertas = ((f3.registros_alerta || 0) / totalFilas * 100).toFixed(1);

    // Integridad Celdas ABCD
    const integ = kpis.integridad_celdas || {};
    const totalCeldas = integ.total_celdas || 1;

    return (
        <div className="space-y-6">
            {/* REVISIÓN GENERAL / FAMILIA 1 */}
            {kpis.familia1 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <KpiCard
                        tone="cyan"
                        label="Total Ensayos / Muestras"
                        value={kpis.familia1.total_registros?.toLocaleString() ?? 0}
                        subtitle="Total de muestras evaluadas en la planilla"
                        icon={<Layers size={20} />}
                    />
                    <KpiCard
                        tone="sky"
                        label="Celdas de Mapeo"
                        value={kpis.familia1.total_celdas?.toLocaleString() ?? 0}
                        subtitle="Estaciones de ensayo independientes"
                        icon={<Activity size={20} />}
                    />
                    <KpiCard
                        tone="indigo"
                        label="Muestras / Celda Promedio"
                        value={kpis.familia1.promedio_muestras_por_celda ?? 4}
                        subtitle="Razón estándar esperada: 4.0 (A-B-C-D)"
                        icon={<Layers size={20} />}
                    />
                </div>
            )}

            {/* REVISIÓN DE CAMPOS INDIVIDUALES (FAMILIA 2) */}
            {kpis.familia2 && (
                <div className="rounded-xl border border-navy-800 bg-navy-900/50 p-5 sm:p-6 space-y-4">
                    <h3 className="text-xs font-black uppercase text-slate-200 border-b border-navy-850 pb-2 flex flex-wrap items-center justify-between gap-2">
                        <span>Revisión de Datos por Celdas Individuales (34 Columnas)</span>
                        <span className="text-xs bg-navy-850 text-slate-400 px-2 py-0.5 rounded font-mono">
                            Total: {kpis.familia2.total_fields?.toLocaleString() ?? 0} campos
                        </span>
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                        <KpiCard
                            tone="emerald"
                            layout="compact"
                            label="Campos OK"
                            value={kpis.familia2.total_correctos?.toLocaleString() ?? 0}
                            accentValue
                            headerRight={`${pctFieldsCorrectos}%`}
                        />
                        <KpiCard
                            tone="yellow"
                            layout="compact"
                            label="Campos Vacíos"
                            value={kpis.familia2.total_vacios?.toLocaleString() ?? 0}
                            accentValue
                            headerRight={`${pctFieldsVacios}%`}
                            active={filterTipo === 'VACIO'}
                            onClick={() => onFilterTipo('VACIO')}
                        />
                        <KpiCard
                            tone="orange"
                            layout="compact"
                            label="Advertencias"
                            value={kpis.familia2.total_advertencias?.toLocaleString() ?? 0}
                            accentValue
                            headerRight={`${pctFieldsAdvs}%`}
                            active={filterTipo === 'ADVERTENCIA'}
                            onClick={() => onFilterTipo('ADVERTENCIA')}
                        />
                        <KpiCard
                            tone="rose"
                            layout="compact"
                            label="Alertas Críticas"
                            value={kpis.familia2.total_alertas?.toLocaleString() ?? 0}
                            accentValue
                            headerRight={`${pctFieldsAlertas}%`}
                            active={filterTipo === 'ALERTA'}
                            onClick={() => onFilterTipo('ALERTA')}
                        />
                    </div>
                </div>
            )}

            {/* REVISIÓN DE FILAS (FAMILIA 3) */}
            {kpis.familia3 && (
                <div className="rounded-xl border border-navy-800 bg-navy-900/50 p-5 sm:p-6 space-y-4">
                    <h3 className="text-xs font-black uppercase text-slate-200 border-b border-navy-850 pb-2 flex flex-wrap items-center justify-between gap-2">
                        <span>Revisión a Nivel de Registro (Filas de Muestra)</span>
                        <span className="text-xs bg-navy-850 text-slate-400 px-2 py-0.5 rounded font-mono">
                            Total: {kpis.familia3.total_registros?.toLocaleString() ?? 0} filas
                        </span>
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                        <KpiCard
                            tone="emerald"
                            layout="compact"
                            label="Filas Sin Errores"
                            value={kpis.familia3.registros_correctos?.toLocaleString() ?? 0}
                            accentValue
                            headerRight={`${pctFilasCorrectas}%`}
                        />
                        <KpiCard
                            tone="yellow"
                            layout="compact"
                            label="Filas con Vacíos"
                            value={kpis.familia3.registros_vacio?.toLocaleString() ?? 0}
                            accentValue
                            headerRight={`${pctFilasVacias}%`}
                        />
                        <KpiCard
                            tone="orange"
                            layout="compact"
                            label="Filas con Advs"
                            value={kpis.familia3.registros_advertencia?.toLocaleString() ?? 0}
                            accentValue
                            headerRight={`${pctFilasAdvs}%`}
                        />
                        <KpiCard
                            tone="rose"
                            layout="compact"
                            label="Filas con Alertas"
                            value={kpis.familia3.registros_alerta?.toLocaleString() ?? 0}
                            accentValue
                            headerRight={`${pctFilasAlertas}%`}
                        />
                    </div>
                </div>
            )}

            {/* REVISIÓN DE INTEGRIDAD DE SECUENCIAS ABCD */}
            {kpis.integridad_celdas && (
                <div className="rounded-xl border border-navy-800 bg-navy-900/50 p-5 sm:p-6 space-y-4">
                    <h3 className="text-xs font-black uppercase text-slate-200 border-b border-navy-850 pb-2 flex flex-wrap justify-between items-center gap-2">
                        <div className="flex items-center gap-2">
                            <ShieldCheck size={16} className="text-cyan-400 shrink-0" aria-hidden="true" />
                            <span>Integridad de Secuencias A-B-C-D por Celda</span>
                        </div>
                        <span className="text-xs bg-navy-850 text-slate-400 px-2 py-0.5 rounded font-mono">
                            Total: {totalCeldas} celdas
                        </span>
                    </h3>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        <KpiCard
                            tone="emerald"
                            layout="compact"
                            label="Correctas (4/4)"
                            value={integ.correctas_abcd ?? 0}
                            accentValue
                            headerRight={`${((integ.correctas_abcd || 0) / totalCeldas * 100).toFixed(1)}%`}
                            active={filterSecuencia === 'CORRECTO'}
                            onClick={() => onFilterSecuencia && onFilterSecuencia(filterSecuencia === 'CORRECTO' ? '' : 'CORRECTO')}
                        />
                        <KpiCard
                            tone="yellow"
                            layout="compact"
                            label="En Desorden"
                            value={integ.desorden_abcd ?? 0}
                            accentValue
                            headerRight={`${((integ.desorden_abcd || 0) / totalCeldas * 100).toFixed(1)}%`}
                            active={filterSecuencia === 'DESORDEN'}
                            onClick={() => onFilterSecuencia && onFilterSecuencia(filterSecuencia === 'DESORDEN' ? '' : 'DESORDEN')}
                        />
                        <KpiCard
                            tone="orange"
                            layout="compact"
                            label="Incompletas (< 4)"
                            value={integ.incompletas_abcd ?? 0}
                            accentValue
                            headerRight={`${((integ.incompletas_abcd || 0) / totalCeldas * 100).toFixed(1)}%`}
                            active={filterSecuencia === 'INCOMPLETA'}
                            onClick={() => onFilterSecuencia && onFilterSecuencia(filterSecuencia === 'INCOMPLETA' ? '' : 'INCOMPLETA')}
                        />
                        <KpiCard
                            tone="rose"
                            layout="compact"
                            label="Excedentes (> 4)"
                            value={integ.excedentes_abcd ?? 0}
                            accentValue
                            headerRight={`${((integ.excedentes_abcd || 0) / totalCeldas * 100).toFixed(1)}%`}
                            active={filterSecuencia === 'EXCEDENTE'}
                            onClick={() => onFilterSecuencia && onFilterSecuencia(filterSecuencia === 'EXCEDENTE' ? '' : 'EXCEDENTE')}
                        />
                        <KpiCard
                            tone="rose"
                            layout="compact"
                            label="Anómalas (#ERR)"
                            value={integ.anomalas_abcd ?? 0}
                            accentValue
                            headerRight={`${((integ.anomalas_abcd || 0) / totalCeldas * 100).toFixed(1)}%`}
                            active={filterSecuencia === 'ANOMALA'}
                            onClick={() => onFilterSecuencia && onFilterSecuencia(filterSecuencia === 'ANOMALA' ? '' : 'ANOMALA')}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
