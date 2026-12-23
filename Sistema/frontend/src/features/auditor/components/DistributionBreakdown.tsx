import { Calendar, BarChart3, User } from 'lucide-react';

interface DistributionBreakdownProps {
    kpis: any;
    filterCampania: string;
    onFilterCampania: (camp: string) => void;
    filterCelda: string;
    onFilterCelda: (celda: string) => void;
    filterGeotecnico: string;
    onFilterGeotecnico: (geo: string) => void;
}

export default function DistributionBreakdown({
    kpis,
    filterCampania,
    onFilterCampania,
    filterCelda,
    onFilterCelda,
    filterGeotecnico,
    onFilterGeotecnico,
}: DistributionBreakdownProps) {
    if (!kpis) return null;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
            {/* DISTRIBUCIÓN POR CAMPAÑA */}
            <div className="rounded-xl border border-cyan-500/15 bg-navy-900/50 p-5 space-y-4 shadow-md">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-200 border-b border-navy-850 pb-2 flex items-center gap-2">
                    <Calendar size={14} className="text-cyan-400 shrink-0" aria-hidden="true" />
                    <span>Distribución por Campaña Geotécnica</span>
                </h3>
                <div className="rounded-xl border border-navy-800 overflow-hidden bg-navy-950">
                    <div className="max-h-56 overflow-y-auto overflow-x-auto scrollbar-thin">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead className="sticky top-0 z-10 bg-navy-900 text-slate-400 font-extrabold border-b border-navy-800">
                                <tr>
                                    <th className="py-2.5 px-3">Campaña</th>
                                    <th className="py-2.5 px-3 text-center">Filas (N)</th>
                                    <th className="py-2.5 px-3 text-center text-red-400">Alertas (%)</th>
                                    <th className="py-2.5 px-3 text-center text-orange-400">Advs (%)</th>
                                    <th className="py-2.5 px-3 text-center text-yellow-400">Vacíos (%)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(kpis.distribucion_campania?.length ?? 0) === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-5 px-3 text-center text-xs text-slate-400 italic">
                                            Sin datos por campaña.
                                        </td>
                                    </tr>
                                ) : kpis.distribucion_campania.map((row: any) => {
                                    const isFiltered = filterCampania === row.campania;
                                    return (
                                        <tr
                                            key={row.campania}
                                            role="button"
                                            tabIndex={0}
                                            aria-pressed={isFiltered}
                                            onClick={() => onFilterCampania(row.campania)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    onFilterCampania(row.campania);
                                                }
                                            }}
                                            className={`border-b border-navy-900/60 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500 ${isFiltered ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-500/40' : 'hover:bg-navy-800/30'}`}
                                        >
                                            <td className="py-2 px-3 font-bold text-slate-200">{row.campania}</td>
                                            <td className="py-2 px-3 text-center font-mono">{row.discontinuidades}</td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-red-400">
                                                {row.alertas_cant} <span className="text-xs text-slate-400 font-normal">({row.alertas_pct.toFixed(1)}%)</span>
                                            </td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-orange-400">
                                                {row.advertencias_cant} <span className="text-xs text-slate-400 font-normal">({row.advertencias_pct.toFixed(1)}%)</span>
                                            </td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-yellow-400">
                                                {row.vacios_cant} <span className="text-xs text-slate-400 font-normal">({row.vacios_pct.toFixed(1)}%)</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* DISTRIBUCIÓN POR CELDAS MÁS AFECTADAS */}
            <div className="rounded-xl border border-cyan-500/15 bg-navy-900/50 p-5 space-y-4 shadow-md">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-200 border-b border-navy-850 pb-2 flex items-center gap-2">
                    <BarChart3 size={14} className="text-cyan-400 shrink-0" aria-hidden="true" />
                    <span>Estaciones Geomecánicas con Más Fallas</span>
                </h3>
                <div className="rounded-xl border border-navy-800 overflow-hidden bg-navy-950">
                    <div className="max-h-56 overflow-y-auto overflow-x-auto scrollbar-thin">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead className="sticky top-0 z-10 bg-navy-900 text-slate-400 font-extrabold border-b border-navy-800">
                                <tr>
                                    <th className="py-2.5 px-3">Celda Padre</th>
                                    <th className="py-2.5 px-3 text-center">Filas (N)</th>
                                    <th className="py-2.5 px-3 text-center text-red-400">Alertas</th>
                                    <th className="py-2.5 px-3 text-center text-orange-400">Advs</th>
                                    <th className="py-2.5 px-3 text-center text-yellow-400">Vacíos</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(kpis.worst_cells?.length ?? 0) === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-5 px-3 text-center text-xs text-slate-400 italic">
                                            Sin estaciones con fallas.
                                        </td>
                                    </tr>
                                ) : kpis.worst_cells.slice(0, 10).map((row: any) => {
                                    const isFiltered = filterCelda === row.celda;
                                    return (
                                        <tr
                                            key={row.celda}
                                            role="button"
                                            tabIndex={0}
                                            aria-pressed={isFiltered}
                                            onClick={() => onFilterCelda(row.celda)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    onFilterCelda(row.celda);
                                                }
                                            }}
                                            className={`border-b border-navy-900/60 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500 ${isFiltered ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-500/40' : 'hover:bg-navy-800/30'}`}
                                        >
                                            <td className="py-2 px-3 font-bold text-slate-200">{row.celda}</td>
                                            <td className="py-2 px-3 text-center font-mono">{row.total_hijas}</td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-red-400">{row.alertas}</td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-orange-400">{row.advertencias}</td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-yellow-400">{row.vacios}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* RESPONSABLE / GEÓLOGOS */}
            <div className="rounded-xl border border-cyan-500/15 bg-navy-900/50 p-5 space-y-4 shadow-md">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-200 border-b border-navy-850 pb-2 flex items-center gap-2">
                    <User size={14} className="text-cyan-400 shrink-0" aria-hidden="true" />
                    <span>Fallas Agrupadas por Geotecnista</span>
                </h3>
                <div className="rounded-xl border border-navy-800 overflow-hidden bg-navy-950">
                    <div className="max-h-56 overflow-y-auto overflow-x-auto scrollbar-thin">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead className="sticky top-0 z-10 bg-navy-900 text-slate-400 font-extrabold border-b border-navy-800">
                                <tr>
                                    <th className="py-2.5 px-3">Geotécnico</th>
                                    <th className="py-2.5 px-3 text-center">Registros (N)</th>
                                    <th className="py-2.5 px-3 text-center text-red-400">Alertas (%)</th>
                                    <th className="py-2.5 px-3 text-center text-orange-400">Advs (%)</th>
                                    <th className="py-2.5 px-3 text-center text-yellow-400">Vacíos (%)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(kpis.distribucion_geotecnico?.length ?? 0) === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-5 px-3 text-center text-xs text-slate-400 italic">
                                            Sin datos por geotecnista.
                                        </td>
                                    </tr>
                                ) : kpis.distribucion_geotecnico.map((row: any) => {
                                    const isFiltered = filterGeotecnico === row.geotecnico;
                                    return (
                                        <tr
                                            key={row.geotecnico}
                                            role="button"
                                            tabIndex={0}
                                            aria-pressed={isFiltered}
                                            onClick={() => onFilterGeotecnico(row.geotecnico)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    onFilterGeotecnico(row.geotecnico);
                                                }
                                            }}
                                            className={`border-b border-navy-900/60 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500 ${isFiltered ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-500/40' : 'hover:bg-navy-800/30'}`}
                                        >
                                            <td className="py-2 px-3 font-bold text-slate-200 truncate max-w-[100px]">{row.geotecnico}</td>
                                            <td className="py-2 px-3 text-center font-mono">{row.discontinuidades}</td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-red-400">
                                                {row.alertas_cant} <span className="text-xs text-slate-400 font-normal">({row.alertas_pct.toFixed(1)}%)</span>
                                            </td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-orange-400">
                                                {row.advertencias_cant} <span className="text-xs text-slate-400 font-normal">({row.advertencias_pct.toFixed(1)}%)</span>
                                            </td>
                                            <td className="py-2 px-3 text-center font-mono font-bold text-yellow-400">
                                                {row.vacios_cant} <span className="text-xs text-slate-400 font-normal">({row.vacios_pct.toFixed(1)}%)</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}