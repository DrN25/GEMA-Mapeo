import React from 'react';
import { X } from 'lucide-react';
import { AuditCard } from './AuditPrimitives';

export interface DistributionColumn<T> {
    key: string;
    label: string;
    align?: 'left' | 'center' | 'right';
    render: (row: T) => React.ReactNode;
}

export interface DistributionPanelConfig<T> {
    id: string;
    title: string;
    icon: React.ReactNode;
    rows: T[];
    columns: DistributionColumn<T>[];
    getRowKey: (row: T) => string;
    activeKey?: string;
    onRowSelect?: (key: string) => void;
    onClearFilter?: () => void;
    emptyText?: string;
}

/**
 * Grilla unificada de tablas de distribución (diseño estandarizado de Logueo):
 * filas clicables accesibles, botón "Quitar filtro", overflow-x-auto y tipografía >= text-xs.
 */
export function AuditDistributionGrid({
    panels,
}: {
    panels: DistributionPanelConfig<any>[];
}) {
    const gridCols =
        panels.length >= 3
            ? 'grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3'
            : panels.length === 2
            ? 'grid-cols-1 lg:grid-cols-2'
            : 'grid-cols-1';

    return (
        <div className={`grid ${gridCols} gap-4 sm:gap-5`}>
            {panels.map((panel) => {
                const hasActive = Boolean(panel.activeKey);
                return (
                    <AuditCard key={panel.id} className="p-4 sm:p-5 space-y-3 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 flex items-center gap-2 min-w-0">
                                <span className="text-cyan-700 dark:text-cyan-400 shrink-0">{panel.icon}</span>
                                <span className="truncate">{panel.title}</span>
                            </h3>
                            {hasActive && panel.onClearFilter && (
                                <button
                                    type="button"
                                    onClick={panel.onClearFilter}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-600/30 hover:bg-cyan-500/25 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                                >
                                    <X size={11} aria-hidden="true" />
                                    <span className="truncate max-w-[140px]">Quitar: {panel.activeKey}</span>
                                </button>
                            )}
                        </div>

                        <div className="overflow-x-auto max-h-60 overflow-y-auto border border-navy-800 rounded-xl bg-navy-950 scrollbar-thin">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-navy-900 border-b border-navy-800 text-slate-300 font-bold uppercase tracking-wider sticky top-0 z-10">
                                    <tr>
                                        {panel.columns.map((col) => (
                                            <th
                                                key={col.key}
                                                className={`px-3 py-2 whitespace-nowrap ${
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
                                <tbody className="divide-y divide-navy-800/60">
                                    {panel.rows.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={panel.columns.length}
                                                className="px-3 py-6 text-center text-slate-400"
                                            >
                                                {panel.emptyText || 'Sin registros para mostrar.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        panel.rows.map((row) => {
                                            const rowKey = panel.getRowKey(row);
                                            const isSelected = Boolean(panel.activeKey) && panel.activeKey === rowKey;
                                            const clickable = Boolean(panel.onRowSelect);
                                            return (
                                                <tr
                                                    key={rowKey}
                                                    role={clickable ? 'button' : undefined}
                                                    tabIndex={clickable ? 0 : undefined}
                                                    aria-pressed={clickable ? isSelected : undefined}
                                                    onClick={clickable ? () => panel.onRowSelect!(rowKey) : undefined}
                                                    onKeyDown={
                                                        clickable
                                                            ? (e) => {
                                                                  if (e.key === 'Enter' || e.key === ' ') {
                                                                      e.preventDefault();
                                                                      panel.onRowSelect!(rowKey);
                                                                  }
                                                              }
                                                            : undefined
                                                    }
                                                    className={`transition-colors ${
                                                        clickable ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500' : ''
                                                    } ${
                                                        isSelected
                                                            ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-500/40'
                                                            : 'hover:bg-navy-900/70'
                                                    }`}
                                                >
                                                    {panel.columns.map((col) => (
                                                        <td
                                                            key={col.key}
                                                            className={`px-3 py-2 ${
                                                                col.align === 'right'
                                                                    ? 'text-right font-mono'
                                                                    : col.align === 'center'
                                                                    ? 'text-center font-mono'
                                                                    : 'text-left'
                                                            }`}
                                                        >
                                                            {col.render(row)}
                                                        </td>
                                                    ))}
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </AuditCard>
                );
            })}
        </div>
    );
}
