import { useState, useMemo, useEffect } from 'react';
import { ShieldCheck, CheckCircle2, AlertTriangle, AlertOctagon, Shuffle } from 'lucide-react';
import { AuditCard, AuditSearchInput } from '../ui/AuditPrimitives';

interface PltCellIntegrityTableProps {
    resumenPorCelda: Record<string, any>;
    filterSecuencia?: string;
    selectedCelda?: string;
    onSelectCell?: (celda: string) => void;
}

export default function PltCellIntegrityTable({
    resumenPorCelda,
    filterSecuencia = '',
    selectedCelda = '',
    onSelectCell,
}: PltCellIntegrityTableProps) {
    const [search, setSearch] = useState<string>('');
    const [stateFilter, setStateFilter] = useState<string>(filterSecuencia || 'ALL');

    useEffect(() => {
        setStateFilter(filterSecuencia || 'ALL');
    }, [filterSecuencia]);

    const cellList = useMemo(() => {
        if (!resumenPorCelda) return [];
        return Object.entries(resumenPorCelda).map(([key, val]) => ({ id: key, ...val }));
    }, [resumenPorCelda]);

    const filteredCells = useMemo(() => {
        return cellList.filter((c) => {
            if (stateFilter !== 'ALL') {
                if (stateFilter === 'CORRECTO' && !c.estado_secuencia?.includes('CORRECTO')) return false;
                if (stateFilter === 'DESORDEN' && !c.estado_secuencia?.includes('ORDEN')) return false;
                if (stateFilter === 'INCOMPLETA' && !c.estado_secuencia?.includes('INCOMPLETA')) return false;
                if (stateFilter === 'EXCEDENTE' && !c.estado_secuencia?.includes('EXCEDENTE')) return false;
                if (stateFilter === 'ANOMALA' && !c.estado_secuencia?.includes('ANÓMALA')) return false;
            }
            if (search) {
                const q = search.trim().toUpperCase();
                return (
                    String(c.celda || '').toUpperCase().includes(q) ||
                    String(c.tipo_litologico || '').toUpperCase().includes(q) ||
                    String(c.campania || '').toUpperCase().includes(q) ||
                    String(c.secuencia || '').toUpperCase().includes(q)
                );
            }
            return true;
        });
    }, [cellList, search, stateFilter]);

    const getStateBadge = (state: string) => {
        if (!state) return null;
        if (state.includes('CORRECTO')) {
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border border-emerald-500/35 whitespace-nowrap">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    <span>Correcto (4/4)</span>
                </span>
            );
        }
        if (state.includes('ORDEN')) {
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/40 whitespace-nowrap">
                    <Shuffle size={12} aria-hidden="true" />
                    <span>Desorden</span>
                </span>
            );
        }
        if (state.includes('INCOMPLETA')) {
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-sky-500/15 text-sky-900 dark:text-sky-200 border border-sky-500/40 whitespace-nowrap">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>Incompleta (&lt;4)</span>
                </span>
            );
        }
        if (state.includes('EXCEDENTE')) {
            return (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-orange-500/15 text-orange-900 dark:text-orange-200 border border-orange-500/40 whitespace-nowrap">
                    <AlertOctagon size={12} aria-hidden="true" />
                    <span>Excedente (&gt;4)</span>
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/35 whitespace-nowrap">
                <AlertOctagon size={12} aria-hidden="true" />
                <span>Anómala</span>
            </span>
        );
    };

    return (
        <AuditCard className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 flex items-center gap-2">
                        <ShieldCheck size={15} className="text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                        <span>Secuencias A-B-C-D por celda</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                        {filteredCells.length.toLocaleString()} celdas listadas
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <AuditSearchInput
                        value={search}
                        onChange={setSearch}
                        placeholder="Buscar celda o lito..."
                        ariaLabel="Buscar celda, litología o secuencia"
                        className="w-full sm:w-52"
                    />
                    <select
                        aria-label="Filtrar por estado de secuencia"
                        value={stateFilter}
                        onChange={(e) => setStateFilter(e.target.value)}
                        className="bg-navy-950 border border-navy-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    >
                        <option value="ALL">Todos los estados</option>
                        <option value="CORRECTO">Correctas (4/4)</option>
                        <option value="DESORDEN">En desorden</option>
                        <option value="INCOMPLETA">Incompletas (&lt;4)</option>
                        <option value="EXCEDENTE">Excedentes (&gt;4)</option>
                        <option value="ANOMALA">Anómalas</option>
                    </select>
                </div>
            </div>

            <div className="overflow-x-auto max-h-72 overflow-y-auto border border-navy-800 rounded-xl bg-navy-950 scrollbar-thin">
                <table className="w-full text-xs text-left border-collapse">
                    <thead className="sticky top-0 z-10 bg-navy-900 text-slate-300 font-bold border-b border-navy-800 uppercase tracking-wider">
                        <tr>
                            <th className="py-2.5 px-3 whitespace-nowrap">Celda</th>
                            <th className="py-2.5 px-3 whitespace-nowrap">Fecha</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">Campaña</th>
                            <th className="py-2.5 px-3 whitespace-nowrap">Litología</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">Nivel</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">Muestras</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">Secuencia</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">Estado</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">Alertas</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">Advs.</th>
                            <th className="py-2.5 px-3 text-center whitespace-nowrap">Vacíos</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-navy-800/60">
                        {filteredCells.length === 0 ? (
                            <tr>
                                <td colSpan={11} className="py-6 text-center text-xs text-slate-400">
                                    No se encontraron celdas con los filtros aplicados.
                                </td>
                            </tr>
                        ) : (
                            filteredCells.map((row) => {
                                const isActive = Boolean(selectedCelda) && selectedCelda === row.celda;
                                return (
                                    <tr
                                        key={row.id}
                                        role={onSelectCell ? 'button' : undefined}
                                        tabIndex={onSelectCell ? 0 : undefined}
                                        aria-pressed={onSelectCell ? isActive : undefined}
                                        onClick={() => onSelectCell?.(row.celda)}
                                        onKeyDown={(e) => {
                                            if (onSelectCell && (e.key === 'Enter' || e.key === ' ')) {
                                                e.preventDefault();
                                                onSelectCell(row.celda);
                                            }
                                        }}
                                        className={`transition-colors ${
                                            onSelectCell ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500' : ''
                                        } ${isActive ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-500/40' : 'hover:bg-navy-900/60'}`}
                                    >
                                        <td className="py-2 px-3 font-bold text-slate-100 whitespace-nowrap">{row.celda}</td>
                                        <td className="py-2 px-3 font-mono text-slate-300 whitespace-nowrap">{row.fecha || '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono text-slate-300">{row.campania || '—'}</td>
                                        <td className="py-2 px-3 text-slate-200">{row.tipo_litologico || '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono text-slate-300">{row.nivel ?? '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-slate-100">{row.total_muestras}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-cyan-800 dark:text-cyan-300">{row.secuencia}</td>
                                        <td className="py-2 px-3 text-center">{getStateBadge(row.estado_secuencia)}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-rose-700 dark:text-rose-300">{row.alertas || '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-amber-800 dark:text-amber-300">{row.advertencias || '—'}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold text-sky-800 dark:text-sky-300">{row.vacios || '—'}</td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </AuditCard>
    );
}
