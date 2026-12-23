import { Calendar, BarChart3, User } from 'lucide-react';
import { AuditDistributionGrid, type DistributionPanelConfig } from '../ui/AuditDistributionGrid';

interface DistributionBreakdownProps {
    kpis: any;
    filterCampania: string;
    onFilterCampania: (camp: string) => void;
    filterCelda: string;
    onFilterCelda: (celda: string) => void;
    filterGeotecnico: string;
    onFilterGeotecnico: (geo: string) => void;
}

const fmtPct = (n: any) => (typeof n === 'number' && Number.isFinite(n) ? `${n.toFixed(1)}%` : '0.0%');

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

    const panels: DistributionPanelConfig<any>[] = [
        {
            id: 'campania',
            title: 'Por campaña',
            icon: <Calendar size={14} aria-hidden="true" />,
            rows: kpis.distribucion_campania || [],
            getRowKey: (row) => String(row.campania),
            activeKey: filterCampania,
            onRowSelect: (key) => onFilterCampania(key),
            onClearFilter: () => onFilterCampania(filterCampania),
            emptyText: 'Sin datos por campaña.',
            columns: [
                { key: 'campania', label: 'Campaña', render: (r) => <span className="font-bold text-slate-100">{r.campania}</span> },
                { key: 'n', label: 'Filas', align: 'center', render: (r) => r.discontinuidades ?? 0 },
                { key: 'alertas', label: 'Alertas', align: 'center', render: (r) => <span className="font-bold text-rose-700 dark:text-rose-300">{r.alertas_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.alertas_pct)})</span></span> },
                { key: 'advs', label: 'Advs.', align: 'center', render: (r) => <span className="font-bold text-amber-800 dark:text-amber-300">{r.advertencias_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.advertencias_pct)})</span></span> },
                { key: 'vacios', label: 'Vacíos', align: 'center', render: (r) => <span className="font-bold text-sky-800 dark:text-sky-300">{r.vacios_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.vacios_pct)})</span></span> },
            ],
        },
        {
            id: 'celdas',
            title: 'Estaciones con más fallas',
            icon: <BarChart3 size={14} aria-hidden="true" />,
            rows: (kpis.worst_cells || []).slice(0, 10),
            getRowKey: (row) => String(row.celda),
            activeKey: filterCelda,
            onRowSelect: (key) => onFilterCelda(key),
            onClearFilter: () => onFilterCelda(filterCelda),
            emptyText: 'Sin estaciones con fallas.',
            columns: [
                { key: 'celda', label: 'Celda padre', render: (r) => <span className="font-bold text-slate-100">{r.celda}</span> },
                { key: 'n', label: 'Filas', align: 'center', render: (r) => r.total_hijas ?? 0 },
                { key: 'alertas', label: 'Alertas', align: 'center', render: (r) => <span className="font-bold text-rose-700 dark:text-rose-300">{r.alertas ?? 0}</span> },
                { key: 'advs', label: 'Advs.', align: 'center', render: (r) => <span className="font-bold text-amber-800 dark:text-amber-300">{r.advertencias ?? 0}</span> },
                { key: 'vacios', label: 'Vacíos', align: 'center', render: (r) => <span className="font-bold text-sky-800 dark:text-sky-300">{r.vacios ?? 0}</span> },
            ],
        },
        {
            id: 'geotecnico',
            title: 'Por geotécnico',
            icon: <User size={14} aria-hidden="true" />,
            rows: kpis.distribucion_geotecnico || [],
            getRowKey: (row) => String(row.geotecnico),
            activeKey: filterGeotecnico,
            onRowSelect: (key) => onFilterGeotecnico(key),
            onClearFilter: () => onFilterGeotecnico(filterGeotecnico),
            emptyText: 'Sin datos por geotécnico.',
            columns: [
                { key: 'geo', label: 'Geotécnico', render: (r) => <span className="font-bold text-slate-100 truncate block max-w-[120px]">{r.geotecnico}</span> },
                { key: 'n', label: 'Filas', align: 'center', render: (r) => r.discontinuidades ?? 0 },
                { key: 'alertas', label: 'Alertas', align: 'center', render: (r) => <span className="font-bold text-rose-700 dark:text-rose-300">{r.alertas_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.alertas_pct)})</span></span> },
                { key: 'advs', label: 'Advs.', align: 'center', render: (r) => <span className="font-bold text-amber-800 dark:text-amber-300">{r.advertencias_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.advertencias_pct)})</span></span> },
                { key: 'vacios', label: 'Vacíos', align: 'center', render: (r) => <span className="font-bold text-sky-800 dark:text-sky-300">{r.vacios_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.vacios_pct)})</span></span> },
            ],
        },
    ];

    return <AuditDistributionGrid panels={panels} />;
}
