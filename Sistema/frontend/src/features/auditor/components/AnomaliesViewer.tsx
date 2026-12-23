import { AlertOctagon, AlertTriangle } from 'lucide-react';
import { AuditAnomaliesTable, type AnomalyColumn } from '../ui/AuditAnomaliesTable';
import { AuditCard, SeverityBadge } from '../ui/AuditPrimitives';

interface AnomaliesViewerProps {
    incidencias: any[];
    totalRecords: number;
    filterSearch: string;
    onFilterSearch: (search: string) => void;
    page: number;
    totalPages: number;
    onPageChange: (newPage: number) => void;
    kpis: any;
    isLoading?: boolean;
}

export default function AnomaliesViewer({
    incidencias,
    totalRecords,
    filterSearch,
    onFilterSearch,
    page,
    totalPages,
    onPageChange,
    kpis,
    isLoading = false,
}: AnomaliesViewerProps) {
    if (!kpis) return null;

    const alertas = kpis.error_types_detailed?.alertas || [];
    const advertencias = kpis.error_types_detailed?.advertencias || [];

    const topSlot =
        alertas.length > 0 || advertencias.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                {[
                    {
                        title: 'Alertas más frecuentes',
                        icon: <AlertOctagon size={14} className="text-rose-700 dark:text-rose-400" aria-hidden="true" />,
                        items: alertas,
                        emptyText: 'Sin alertas registradas.',
                        activeCls: 'bg-rose-500/15 border-rose-500/60',
                        pctCls: 'text-rose-700 dark:text-rose-300',
                    },
                    {
                        title: 'Advertencias más frecuentes',
                        icon: <AlertTriangle size={14} className="text-amber-700 dark:text-amber-400" aria-hidden="true" />,
                        items: advertencias,
                        emptyText: 'Sin advertencias registradas.',
                        activeCls: 'bg-amber-500/15 border-amber-500/60',
                        pctCls: 'text-amber-800 dark:text-amber-300',
                    },
                ].map((box) => (
                    <AuditCard key={box.title} className="p-4 sm:p-5 space-y-3">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 border-b border-navy-800 pb-2 flex items-center gap-2">
                            {box.icon}
                            <span>{box.title}</span>
                        </h3>
                        <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin pr-1">
                            {box.items.length === 0 ? (
                                <p className="text-xs text-slate-400 py-3 text-center">{box.emptyText}</p>
                            ) : (
                                box.items.map((item: any, idx: number) => {
                                    const isFiltered = filterSearch === item.mensaje;
                                    return (
                                        <button
                                            key={`${box.title}-${idx}`}
                                            type="button"
                                            aria-pressed={isFiltered}
                                            onClick={() => onFilterSearch(isFiltered ? '' : item.mensaje)}
                                            className={`w-full flex items-start justify-between gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                                isFiltered
                                                    ? box.activeCls
                                                    : 'bg-navy-900/60 border-navy-800 hover:border-cyan-500/40 hover:bg-navy-900'
                                            }`}
                                        >
                                            <div className="flex items-start gap-2.5 min-w-0">
                                                <span className="px-1.5 py-0.5 rounded text-xs font-mono font-bold bg-navy-850 text-slate-200 border border-navy-800 shrink-0">
                                                    #{idx + 1}
                                                </span>
                                                <span className="text-xs font-semibold text-slate-100 break-words leading-snug">
                                                    {item.mensaje}
                                                </span>
                                            </div>
                                            <div className="text-right font-mono text-xs shrink-0">
                                                <div className="font-bold text-slate-100">{item.cantidad}</div>
                                                <div className={`font-bold ${box.pctCls}`}>
                                                    {typeof item.pct === 'number' ? `${item.pct.toFixed(1)}%` : '0.0%'}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </AuditCard>
                ))}
            </div>
        ) : undefined;

    const columns: AnomalyColumn<any>[] = [
        { key: 'fila', label: 'Fila', align: 'center', className: 'font-mono text-slate-300', render: (i) => i.fila_excel },
        { key: 'padre', label: 'Estación', render: (i) => <span className="font-bold text-slate-100 whitespace-nowrap">{i.celda_padre}</span> },
        { key: 'hija', label: 'Celda hija', render: (i) => <span className="text-slate-200 whitespace-nowrap">{i.celda_hija || '—'}</span> },
        { key: 'camp', label: 'Campaña', align: 'center', className: 'font-mono text-slate-300', render: (i) => i.campania || '—' },
        { key: 'geo', label: 'Geotécnico', render: (i) => <span className="text-slate-300 truncate block max-w-[110px]">{i.geotecnico || '—'}</span> },
        { key: 'sector', label: 'Sector', align: 'center', className: 'text-slate-300', render: (i) => i.sector_geotecnico || '—' },
        { key: 'col', label: 'Columna', className: 'font-mono font-semibold text-cyan-800 dark:text-cyan-300', render: (i) => i.columna },
        {
            key: 'val',
            label: 'Valor',
            align: 'center',
            className: 'font-mono text-slate-200',
            render: (i) => {
                const raw = i.valor_actual;
                return raw === null || raw === undefined || String(raw).trim() === '' || String(raw) === '-1' ? '—' : String(raw);
            },
        },
        { key: 'sev', label: 'Gravedad', align: 'center', render: (i) => <SeverityBadge severity={i.tipo_incidencia} /> },
        { key: 'msg', label: 'Observación', render: (i) => <span className="text-slate-200 leading-relaxed min-w-[220px] block">{i.mensaje}</span> },
    ];

    return (
        <AuditAnomaliesTable
            title="Detalle de incidencias"
            rows={incidencias}
            totalRecords={totalRecords}
            columns={columns}
            getRowKey={(item, idx) => `${item.fila_excel}-${item.columna}-${idx}`}
            searchValue={filterSearch}
            onSearchChange={onFilterSearch}
            searchPlaceholder="Buscar celda, columna o mensaje..."
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            isLoading={isLoading}
            topSlot={topSlot}
        />
    );
}
