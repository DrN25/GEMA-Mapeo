import React, { useState } from 'react';
import { Plus, Map, User, LayoutGrid, FileSpreadsheet, Calendar, ScanLine, Layers, FlaskConical, Activity } from 'lucide-react';
import CreateWindowModal from '../modals/CreateWindowModal';
import type { PendingCellSummary } from '../../utils/cellRegistry';
import { getAllKnownCellNames } from '../../utils/cellRegistry';
import CellFilters, { type AdvancedFiltersState } from './CellFilters';
import CellTable, { type DashboardSortCol } from './CellTable';
import PaginationControl from '../Common/PaginationControl';
import { KpiCard } from '../ui/KpiCard';

export interface WindowSummary {
  name: string;
  proyecto?: string;
  campania?: string;
  fecha_mapeo: string;
  sector_geotecnico?: string;
  geologo: string;
  lito_1?: string;
  largo: number;
  altura: number;
  nivel?: string;
  rmr_76: number;
  rmr_89: number;
  rqd76_pct: number | null;
  rqd89_pct: number | null;
  gsi_visual: number | null;
  class_89: string;
  plt_count?: number;
}

export interface DashboardKPIs {
  celdas_count: number;
  total_global: number;
  largo_total_m: number;
  largo_hoy_m?: number;
  total_plt?: number;
  plt_sin_ventana?: number;
  rqd_promedio?: number | null;
  rmr_76_promedio?: number | null;
  rmr_89_promedio?: number | null;
  mapeador_mas_reciente: string | null;
  fecha_min: string | null;
  fecha_max: string | null;
}

interface DashboardProps {
  windows: WindowSummary[];
  kpis: DashboardKPIs | null;
  page: number;
  pageSize: number;
  totalFiltered: number;
  totalPages: number;
  loading: boolean;
  pendingCells: PendingCellSummary[];
  /** Todas las celdas con cambios sin guardar (existan o no en BD): marcar su fila normal. */
  pendingCellNames: string[];
  searchTerm: string;
  isGlobalSearch: boolean;
  onSearchSubmit: (term: string, isGlobal: boolean) => void;
  onClearSearch: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onFilterChange: (filters: { dateRange?: string }) => void;
  activeDateRange: string;
  advancedFilters: AdvancedFiltersState;
  onAdvancedFilterChange: (filters: AdvancedFiltersState) => void;
  onClearAdvancedFilters: () => void;
  onSelectWindow: (name: string) => void;
  onCreateWindow: (newWindow: any) => void;
  onDeleteWindow: (name: string) => void;
  onOpenImportModal: () => void;
  onOpenScanModal: () => void;
  onOpenExportModal?: () => void;
  selectedProject?: string;
  availableYears?: number[];
  orderBy?: DashboardSortCol;
  orderDir?: 'asc' | 'desc';
  onSortChange?: (col: DashboardSortCol) => void;
}

export default function Dashboard({
  windows,
  kpis,
  page,
  pageSize,
  totalFiltered,
  totalPages,
  loading,
  pendingCells,
  pendingCellNames,
  onPageChange,
  onPageSizeChange,
  onFilterChange,
  activeDateRange,
  advancedFilters,
  onAdvancedFilterChange,
  onClearAdvancedFilters,
  onSelectWindow,
  onCreateWindow,
  onDeleteWindow,
  onOpenImportModal,
  onOpenScanModal,
  onOpenExportModal,
  selectedProject = 'Todos',
  availableYears,
  orderBy = 'fecha_mapeo',
  orderDir = 'desc',
  onSortChange,
}: DashboardProps) {
  const [showModal, setShowModal] = useState(false);

  const formatDate = (d: Date) => {
    const day = d.getDate().toString().padStart(2, '0');
    const month = d.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase().replace('.', '');
    const weekday = d.toLocaleDateString('es-ES', { weekday: 'long' });
    return `${day} ${month} · ${weekday.charAt(0).toUpperCase() + weekday.slice(1)}`;
  };

  const dateObj = new Date();
  const filterLabel = (advancedFilters.anio || '').trim()
    ? `Campaña ${advancedFilters.anio}`
    : (advancedFilters.fechaDesde || advancedFilters.fechaHasta)
      ? (
          <span className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 leading-snug">
            <span className="whitespace-nowrap">{advancedFilters.fechaDesde || 'Inicio'}</span>
            <span aria-hidden="true">→</span>
            <span className="whitespace-nowrap">{advancedFilters.fechaHasta || 'Hoy'}</span>
          </span>
        )
      : activeDateRange === 'hoy'
        ? 'Hoy'
        : activeDateRange === 'ayer'
          ? 'Ayer'
          : activeDateRange === 'semana'
            ? 'Últimos 7 días'
            : activeDateRange === 'mes'
              ? 'Últimos 30 días'
              : activeDateRange === 'ano'
                ? 'Este año'
                : 'Todo';

  const projectPillCls =
    selectedProject === 'Ferrobamba'
      ? 'bg-cyan-500/10 border-cyan-500/45 text-cyan-800 dark:text-cyan-300'
      : selectedProject === 'Chalcobamba'
        ? 'bg-amber-500/10 border-amber-500/45 text-amber-800 dark:text-amber-300'
        : 'bg-zinc-100 border-zinc-300 text-zinc-700 dark:bg-zinc-800/80 dark:border-zinc-700 dark:text-zinc-200';

  const kpiSubset = totalFiltered !== (kpis?.total_global || 0) && kpis
    ? `Sobre ${totalFiltered.toLocaleString()} celdas de ${kpis.total_global.toLocaleString()} totales`
    : `Total: ${(kpis?.total_global || 0).toLocaleString()} celdas`;

  const largoTotalM = kpis?.largo_total_m || 0;
  const largoHoyM = kpis?.largo_hoy_m || 0;

  return (
    <>
      <div className="space-y-5 select-none w-full animate-fade-in text-left view-dashboard">
        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-3.5">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-black text-slate-100 tracking-wide flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.8)] shrink-0" />
                <span>Mapeo Geomecánico de Ventanas de Detalle</span>
              </h2>
              <span
                className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-xl border-2 text-xs sm:text-sm font-black uppercase tracking-wider shadow-sm ${projectPillCls}`}
              >
                <Layers size={14} className="shrink-0" />
                <span>
                  {selectedProject === 'Todos'
                    ? 'Todos los Proyectos'
                    : selectedProject}
                </span>
              </span>
            </div>
            <p className="text-slate-400 text-xs font-semibold">{kpiSubset}</p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap justify-start lg:justify-end">
            {onOpenExportModal && (
              <button
                onClick={onOpenExportModal}
                className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500/20 hover:border-emerald-400 text-emerald-400 px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-[0_0_12px_rgba(16,185,129,0.12)] active:scale-95"
              >
                <FileSpreadsheet size={16} className="text-emerald-400" />
                <span>Exportar Excel</span>
              </button>
            )}
            <button
              onClick={onOpenImportModal}
              className="flex items-center gap-2 bg-teal-500/10 border border-teal-500/40 hover:bg-teal-500/20 hover:border-teal-400 text-teal-400 px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-[0_0_12px_rgba(20,184,166,0.12)] active:scale-95"
            >
              <FileSpreadsheet size={16} className="text-teal-400" />
              <span>Importar Excel</span>
            </button>
            <button
              onClick={onOpenScanModal}
              className="flex items-center gap-2 bg-cyan-500/10 border border-cyan-500/40 hover:bg-cyan-500/20 hover:border-cyan-400 text-cyan-400 px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-[0_0_12px_rgba(6,182,212,0.12)] active:scale-95"
            >
              <ScanLine size={16} className="text-cyan-400" />
              <span>Importar Escaneado</span>
            </button>
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 bg-violet-500/10 border border-violet-500/40 text-violet-400 hover:bg-violet-500/20 hover:border-violet-400 font-bold transition-all duration-200 active:scale-95 shadow-[0_0_12px_rgba(139,92,246,0.12)] px-4 py-2 rounded-lg text-xs"
            >
              <Plus size={16} />
              <span>Nueva Celda</span>
            </button>
          </div>
        </div>

        {/* Filtros de Rango de Fecha y Búsqueda Flexible */}
        <CellFilters
          activeDateRange={activeDateRange}
          onFilterChange={onFilterChange}
          advancedFilters={advancedFilters}
          onAdvancedFilterChange={onAdvancedFilterChange}
          onClearAdvancedFilters={onClearAdvancedFilters}
          selectedProject={selectedProject}
          availableYears={availableYears}
        />

        {/* KPIs contextuales */}
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3.5">
          <KpiCard
            tone="violet"
            label="Filtro Activo"
            value={filterLabel}
            valueClassName="text-sm sm:text-base font-sans"
            subtitle={formatDate(dateObj)}
            icon={<Calendar size={19} />}
          />

          <KpiCard
            tone="cyan"
            label="Total Celdas"
            value={(kpis?.celdas_count || 0).toLocaleString()}
            subtitle={kpiSubset}
            icon={<LayoutGrid size={19} />}
          />

          <KpiCard
            tone="emerald"
            label="Avance Escaneado"
            value={largoTotalM.toFixed(1)}
            unit="m"
            subtitle={`${(largoTotalM / 1000).toFixed(2)} km · Hoy: ${largoHoyM.toFixed(1)} m`}
            accentValue
            icon={<Map size={19} />}
          />

          <KpiCard
            tone="amber"
            label="Total Ensayos PLT"
            value={loading && !kpis ? '...' : (kpis?.total_plt ?? 0).toLocaleString()}
            subtitle={
              (kpis?.plt_sin_ventana ?? 0) > 0
                ? `Incluye ${(kpis?.plt_sin_ventana ?? 0).toLocaleString()} sin ventana`
                : 'Carga puntual irregular'
            }
            accentValue
            icon={<FlaskConical size={19} />}
          />

          <KpiCard
            tone="indigo"
            label="RQD Promedio"
            value={kpis?.rqd_promedio !== null && kpis?.rqd_promedio !== undefined ? `${kpis.rqd_promedio.toFixed(1)}%` : '—'}
            subtitle="Índice RQD de ventanas"
            accentValue
            icon={<Activity size={19} />}
          />

          <KpiCard
            tone="sky"
            label="Último Mapeador"
            value={kpis?.mapeador_mas_reciente || 'N/A'}
            valueClassName="text-sm sm:text-base font-sans"
            subtitle={
              advancedFilters.mapeador && advancedFilters.mapeador === kpis?.mapeador_mas_reciente
                ? 'Filtro activo (clic para quitar)'
                : 'Clic para filtrar sus celdas'
            }
            icon={<User size={19} />}
            active={Boolean(advancedFilters.mapeador && advancedFilters.mapeador === kpis?.mapeador_mas_reciente)}
            title="Clic para filtrar celdas de este mapeador"
            onClick={() => {
              const mapNombre = (kpis?.mapeador_mas_reciente || '').trim();
              if (!mapNombre || mapNombre === 'N/A') return;
              const nextMap = advancedFilters.mapeador === mapNombre ? '' : mapNombre;
              onAdvancedFilterChange({ ...advancedFilters, mapeador: nextMap });
            }}
          />
        </div>

        {/* Tabla de Celdas y Paginación */}
        <div className="glass-panel p-5 rounded-xl border border-navy-800 bg-navy-950/15 shadow-xl space-y-4">
          <CellTable
            windows={windows}
            loading={loading}
            pageSize={pageSize}
            pendingCells={pendingCells}
            pendingCellNames={pendingCellNames}
            mode="dashboard"
            selectedProject={selectedProject}
            activeFilterProyecto={advancedFilters.proyecto || ''}
            onFilterProject={(proj) => onAdvancedFilterChange({ ...advancedFilters, proyecto: proj })}
            orderBy={orderBy}
            orderDir={orderDir}
            onSortChange={onSortChange}
            onSelectWindow={onSelectWindow}
            onDeleteWindow={onDeleteWindow}
            emptyMessage={`No se encontraron celdas en este rango. ${activeDateRange === 'hoy' ? 'Crea la primera del día.' : 'Prueba con otro filtro.'}`}
          />

          <PaginationControl
            page={page}
            pageSize={pageSize}
            totalPages={totalPages}
            totalFiltered={totalFiltered}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>

        {/* Modal para Crear Nueva Celda */}
        <CreateWindowModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          onCreate={onCreateWindow}
          existingCeldas={getAllKnownCellNames(windows.map(w => w.name))}
        />
      </div>
    </>
  );
}