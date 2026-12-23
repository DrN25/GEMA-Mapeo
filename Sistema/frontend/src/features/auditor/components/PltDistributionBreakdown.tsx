import { Calendar, BarChart3, Layers } from 'lucide-react';
import { AuditDistributionGrid, type DistributionPanelConfig } from '../ui/AuditDistributionGrid';

interface PltDistributionBreakdownProps {
    kpis: any;
    filterCampania: string;
    onFilterCampania: (camp: string) => void;
    filterCelda: string;
    onFilterCelda: (celda: string) => void;
    filterLitologia: string;
    onFilterLitologia: (lito: string) => void;
}

const fmtPct = (n: any) => (typeof n === 'number' && Number.isFinite(n) ? `${n.toFixed(1)}%` : '0.0%');

export default function PltDistributionBreakdown({
    kpis,
    filterCampania,
    onFilterCampania,
    filterCelda,
    onFilterCelda,
    filterLitologia,
    onFilterLitologia,
}: PltDistributionBreakdownProps) {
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
                { key: 'n', label: 'Regs.', align: 'center', render: (r) => r.registros ?? 0 },
                { key: 'alertas', label: 'Alertas', align: 'center', render: (r) => <span className="font-bold text-rose-700 dark:text-rose-300">{r.alertas_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.alertas_pct)})</span></span> },
                { key: 'advs', label: 'Advs.', align: 'center', render: (r) => <span className="font-bold text-amber-800 dark:text-amber-300">{r.advertencias_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.advertencias_pct)})</span></span> },
                { key: 'vacios', label: 'Vacíos', align: 'center', render: (r) => <span className="font-bold text-sky-800 dark:text-sky-300">{r.vacios_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.vacios_pct)})</span></span> },
            ],
        },
        {
            id: 'celdas',
            title: 'Celdas con más fallas',
            icon: <BarChart3 size={14} aria-hidden="true" />,
            rows: (kpis.worst_cells || []).slice(0, 10),
            getRowKey: (row) => String(row.celda),
            activeKey: filterCelda,
            onRowSelect: (key) => onFilterCelda(key),
            onClearFilter: () => onFilterCelda(filterCelda),
            emptyText: 'Sin celdas con fallas.',
            columns: [
                { key: 'celda', label: 'Celda', render: (r) => <span className="font-bold text-slate-100">{r.celda}</span> },
                { key: 'n', label: 'Muestras', align: 'center', render: (r) => r.total_muestras ?? r.total_hijas ?? 4 },
                { key: 'alertas', label: 'Alertas', align: 'center', render: (r) => <span className="font-bold text-rose-700 dark:text-rose-300">{r.alertas ?? 0}</span> },
                { key: 'advs', label: 'Advs.', align: 'center', render: (r) => <span className="font-bold text-amber-800 dark:text-amber-300">{r.advertencias ?? 0}</span> },
                { key: 'vacios', label: 'Vacíos', align: 'center', render: (r) => <span className="font-bold text-sky-800 dark:text-sky-300">{r.vacios ?? 0}</span> },
            ],
        },
        {
            id: 'litologia',
            title: 'Por tipo litológico',
            icon: <Layers size={14} aria-hidden="true" />,
            rows: kpis.distribucion_litologia || [],
            getRowKey: (row) => String(row.tipo_litologico),
            activeKey: filterLitologia,
            onRowSelect: (key) => onFilterLitologia(key),
            onClearFilter: () => onFilterLitologia(filterLitologia),
            emptyText: 'Sin datos por litología.',
            columns: [
                { key: 'lito', label: 'Litología', render: (r) => <span className="font-bold text-slate-100 truncate block max-w-[120px]">{r.tipo_litologico}</span> },
                { key: 'n', label: 'Regs.', align: 'center', render: (r) => r.registros ?? 0 },
                { key: 'alertas', label: 'Alertas', align: 'center', render: (r) => <span className="font-bold text-rose-700 dark:text-rose-300">{r.alertas_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.alertas_pct)})</span></span> },
                { key: 'advs', label: 'Advs.', align: 'center', render: (r) => <span className="font-bold text-amber-800 dark:text-amber-300">{r.advertencias_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.advertencias_pct)})</span></span> },
                { key: 'vacios', label: 'Vacíos', align: 'center', render: (r) => <span className="font-bold text-sky-800 dark:text-sky-300">{r.vacios_cant ?? 0} <span className="text-slate-400 font-normal">({fmtPct(r.vacios_pct)})</span></span> },
            ],
        },
    ];

    return <AuditDistributionGrid panels={panels} />;
}
