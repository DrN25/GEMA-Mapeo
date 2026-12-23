import React, { useState, useMemo, useEffect } from 'react';
import { ShieldCheck, Search, X, CheckCircle2, AlertTriangle, AlertOctagon, Shuffle } from 'lucide-react';

interface PltCellIntegrityTableProps {
    resumenPorCelda: Record<string, any>;
    filterSecuencia?: string;
    onSelectCell?: (celda: string) => void;
}

export default function PltCellIntegrityTable({
    resumenPorCelda,
    filterSecuencia = '',
    onSelectCell,
}: PltCellIntegrityTableProps) {
    const [search, setSearch] = useState<string>('');
    const [stateFilter, setStateFilter] = useState<string>(filterSecuencia || 'ALL');

    useEffect(() => {
        setStateFilter(filterSecuencia || 'ALL');
    }, [filterSecuencia]);

    const cellList = useMemo(() => {
        if (!resumenPorCelda) return [];
        return Object.entries(resumenPorCelda).map(([key, val]) => ({
            id: key,
            ...val,
        }));
    }, [resumenPorCelda]);

    const filteredCells = useMemo(() => {
        return cellList.filter(c => {
            if (stateFilter !== 'ALL') {
                if (stateFilter === 'CORRECTO' && !c.estado_secuencia?.includes('CORRECTO')) return false;
                if (stateFilter === 'DESORDEN' && !c.estado_secuencia?.includes('ORDEN')) return false;
                if (stateFilter === 'INCOMPLETA' && !c.estado_secuencia?.includes('INCOMPLETA')) return false;
                if (stateFilter === 'EXCEDENTE' && !c.estado_secuencia?.includes('EXCEDENTE')) return false;
                if (stateFilter === 'ANOMALA' && !c.estado_secuencia?.includes('ANÓMALA')) return false;
            }

            if (search) {
                const q = search.trim().toUpperCase();
                const matchCelda = String(c.celda || '').toUpperCase().includes(q);
                const matchLito = String(c.tipo_litologico || '').toUpperCase().includes(q);
                const matchCamp = String(c.campania || '').toUpperCase().includes(q);
                const matchSec = String(c.secuencia || '').toUpperCase().includes(q);
                if (!matchCelda && !matchLito && !matchCamp && !matchSec) return false;
            }

            return true;
        });
    }, [cellList, search, stateFilter]);

    const getStateBadge = (state: string) => {
        if (!state) return null;
        if (state.includes('CORRECTO')) {
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 size={11} />
                    <span>CORRECTO (4/4 ABCD)</span>
                </span>
            );
        }
        if (state.includes('ORDEN')) {
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-yellow-500/10 text-yellow-500 border border-yellow-500/20">
                    <Shuffle size={11} />
                    <span>EN DESORDEN</span>
                </span>
            );
        }
        if (state.includes('INCOMPLETA')) {
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-orange-500/10 text-orange-400 border border-orange-500/20">
                    <AlertTriangle size={11} />
                    <span>INCOMPLETA (&lt;4)</span>
                </span>
            );
        }
        if (state.includes('EXCEDENTE')) {
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-rose-500/10 text-rose-400 border border-rose-500/20">
                    <AlertOctagon size={11} />
                    <span>EXCEDENTE (&gt;4)</span>
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-red-500/10 text-red-400 border border-red-500/20">
                <AlertOctagon size={11} />
                <span>ANÓMALA (#ERR)</span>
            </span>
        );
    };

    return (
        <div className="rounded-xl border border-cyan-500/15 bg-navy-900/50 p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-100 flex items-center gap-2">
                        <ShieldCheck size={16} className="text-cyan-400 shrink-0" aria-hidden="true" />
                        <span>Tabla de Integridad de Secuencias ABCD por Celda</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 font-semibold">
                        Verifica el cumplimiento de 4 muestras en orden secuencial por cada estación de ensayo.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                    {/* Búsqueda */}
                    <div className="flex items-center gap-2 bg-navy-950 border border-navy-800 rounded-lg px-3 py-1.5 w-full sm:w-56">
                        <Search size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
                        <input
                            type="text"
                            aria-label="Buscar celda, litología, campaña o secuencia"
                            placeholder="Buscar celda, lito..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="bg-transparent text-xs text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded w-full font-bold"
                        />
                        {search && (
                            <button
                                type="button"
                                aria-label="Limpiar búsqueda de celdas"
                                onClick={() => setSearch('')}
                                className="inline-flex items-center justify-center w-6 h-6 rounded text-slate-400 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 cursor-pointer"
                            >
                                <X size={13} aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    {/* Selector de Estado */}
                    <select
                        aria-label="Filtrar celdas por estado de secuencia"
                        value={stateFilter}
                        onChange={(e) => setStateFilter(e.target.value)}
                        className="bg-navy-950 border border-navy-800 rounded-lg px-3 py-1.5 text-xs text-slate-300 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        <option value="ALL">Todos los Estados</option>
                        <option value="CORRECTO">Solo Correctas (ABCD)</option>
                        <option value="DESORDEN">En Desorden</option>
                        <option value="INCOMPLETA">Incompletas (&lt;4)</option>
                        <option value="EXCEDENTE">Excedentes (&gt;4)</option>
                        <option value="ANOMALA">Anómalas (#ERR)</option>
                    </select>
                </div>
            </div>

            {/* Tabla */}
            <div className="rounded-xl border border-navy-850 bg-navy-950/20 overflow-hidden">
                <div className="max-h-72 overflow-y-auto overflow-x-auto scrollbar-thin">
                    <table className="w-full text-xs text-left border-collapse">
                        <thead className="sticky top-0 z-10 bg-navy-900 text-slate-400 font-extrabold border-b border-navy-850 uppercase tracking-wider text-xs">
                            <tr>
                                <th className="py-2.5 px-3">Celda Mapeo</th>
                                <th className="py-2.5 px-3">Fecha Ensayo</th>
                                <th className="py-2.5 px-3 text-center">Campaña</th>
                                <th className="py-2.5 px-3">Tipo Litológico</th>
                                <th className="py-2.5 px-3 text-center">Nivel</th>
                                <th className="py-2.5 px-3 text-center">Muestras</th>
                                <th className="py-2.5 px-3 text-center">Secuencia</th>
                                <th className="py-2.5 px-3 text-center">Estado Secuencia</th>
                                <th className="py-2.5 px-3 text-center text-red-400">Alertas</th>
                                <th className="py-2.5 px-3 text-center text-orange-400">Advs</th>
                                <th className="py-2.5 px-3 text-center text-yellow-400">Vacíos</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredCells.length === 0 ? (
                                <tr>
                                    <td colSpan={11} className="py-6 text-center text-xs text-slate-400 italic font-semibold">
                                        No se encontraron celdas con los filtros aplicados.
                                    </td>
                                </tr>
                            ) : (
                                filteredCells.map((row) => (
                                    <tr
                                        key={row.id}
                                        role={onSelectCell ? 'button' : undefined}
                                        tabIndex={onSelectCell ? 0 : undefined}
                                        onClick={() => onSelectCell && onSelectCell(row.celda)}
                                        onKeyDown={(e) => {
                                            if (onSelectCell && (e.key === 'Enter' || e.key === ' ')) {
                                                e.preventDefault();
                                                onSelectCell(row.celda);
                                            }
                                        }}
                                        className={`border-b border-navy-900/60 hover:bg-navy-850/40 transition-all font-normal ${onSelectCell ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500' : ''}`}
                                    >
                                        <td className="py-2 px-3 font-bold text-slate-200">{row.celda}</td>
                                        <td className="py-2 px-3 font-mono text-slate-400">{row.fecha || '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono text-slate-400">{row.campania || '—'}</td>
                                        <td className="py-2 px-3 text-slate-300">{row.tipo_litologico || '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono text-slate-400">{row.nivel ?? '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-slate-200">{row.total_muestras}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-cyan-400">{row.secuencia}</td>
                                        <td className="py-2 px-3 text-center">{getStateBadge(row.estado_secuencia)}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-red-400">{row.alertas || '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-orange-400">{row.advertencias || '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-yellow-400">{row.vacios || '—'}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
