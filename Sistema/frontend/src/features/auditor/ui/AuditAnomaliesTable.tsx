import React from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { AuditCard, AuditPagination, AuditSearchInput } from './AuditPrimitives';

export interface AnomalyColumn<T> {
    key: string;
    label: string;
    align?: 'left' | 'center' | 'right';
    className?: string;
    render: (row: T, index: number) => React.ReactNode;
}

interface AuditAnomaliesTableProps<T> {
    title?: string;
    rows: T[];
    totalRecords: number;
    columns: AnomalyColumn<T>[];
    getRowKey: (row: T, index: number) => string;
    searchValue: string;
    onSearchChange: (val: string) => void;
    searchPlaceholder?: string;
    page: number;
    totalPages: number;
    onPageChange: (nextPage: number) => void;
    isLoading?: boolean;
    emptyText?: string;
    headerExtra?: React.ReactNode;
    topSlot?: React.ReactNode;
}

/**
 * Sección unificada de anomalías (diseño Logueo):
 * slot superior opcional (ranking top errores), buscador con botón X,
 * tabla con encabezado sticky y paginación accesible.
 */
export function AuditAnomaliesTable<T>({
    title = 'Detalle de Incidencias',
    rows,
    totalRecords,
    columns,
    getRowKey,
    searchValue,
    onSearchChange,
    searchPlaceholder = 'Buscar por celda, columna o mensaje...',
    page,
    totalPages,
    onPageChange,
    isLoading = false,
    emptyText = 'No se encontraron incidencias con los filtros activos.',
    headerExtra,
    topSlot,
}: AuditAnomaliesTableProps<T>) {
    return (
        <div className="space-y-4">
            {topSlot}

            <AuditCard className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 flex items-center gap-2">
                            <FileText size={15} className="text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                            <span>{title}</span>
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                            {totalRecords.toLocaleString()} registros encontrados
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {headerExtra}
                        <AuditSearchInput
                            value={searchValue}
                            onChange={onSearchChange}
                            placeholder={searchPlaceholder}
                            ariaLabel={`Buscar en ${title}`}
                        />
                    </div>
                </div>

                <div className="overflow-x-auto max-h-[480px] overflow-y-auto border border-navy-800 rounded-xl bg-navy-950 scrollbar-thin">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-navy-900 border-b border-navy-800 text-slate-300 font-bold uppercase tracking-wider sticky top-0 z-10">
                            <tr>
                                {columns.map((col) => (
                                    <th
                                        key={col.key}
                                        className={`px-3 py-2.5 whitespace-nowrap ${
                                            col.align === 'right'
                                                ? 'text-right'
                                                : col.align === 'center'
                                                ? 'text-center'
                                                : 'text-left'
                                        }`}
                                    >
                                        {col.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody
                            className={`divide-y divide-navy-800/60 transition-opacity ${
                                isLoading && rows.length > 0 ? 'opacity-50 pointer-events-none' : ''
                            }`}
                        >
                            {isLoading && rows.length === 0 ? (
                                <tr>
                                    <td colSpan={columns.length} className="px-3 py-10 text-center text-slate-400">
                                        <span className="inline-flex items-center gap-2 font-semibold">
                                            <Loader2 size={15} className="animate-spin text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                                            <span>Cargando incidencias...</span>
                                        </span>
                                    </td>
                                </tr>
                            ) : rows.length === 0 ? (
                                <tr>
                                    <td colSpan={columns.length} className="px-3 py-10 text-center text-slate-400 font-semibold">
                                        {emptyText}
                                    </td>
                                </tr>
                            ) : (
                                rows.map((row, idx) => (
                                    <tr key={getRowKey(row, idx)} className="hover:bg-navy-900/60 transition-colors">
                                        {columns.map((col) => (
                                            <td
                                                key={col.key}
                                                className={`px-3 py-2.5 align-top ${
                                                    col.align === 'right'
                                                        ? 'text-right'
                                                        : col.align === 'center'
                                                        ? 'text-center'
                                                        : 'text-left'
                                                } ${col.className || ''}`}
                                            >
                                                {col.render(row, idx)}
                                            </td>
                                        ))}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <AuditPagination
                    page={page}
                    totalPages={totalPages}
                    totalRecords={totalRecords}
                    shownCount={rows.length}
                    onPageChange={onPageChange}
                />
            </AuditCard>
        </div>
    );
}
