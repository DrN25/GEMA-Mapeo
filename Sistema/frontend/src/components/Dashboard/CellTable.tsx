import React from 'react';
import { Trash2, Check, Plus, ArrowUpDown } from 'lucide-react';
import type { WindowSummary } from './Dashboard';
import type { PendingCellSummary } from '../../utils/cellRegistry';
import { CELL_SOURCE_LABELS } from '../../utils/cellRegistry';

export type DashboardSortCol =
  | 'codigo_celda'
  | 'fecha_mapeo'
  | 'proyecto'
  | 'sector'
  | 'plt_count'
  | 'rmr76_total'
  | 'rmr89_total'
  | 'rqd_rmr76'
  | 'rqd_rmr89'
  | 'gsi_visual_rmr89';

const getProyectoBadgeCls = (proyecto?: string): string => {
  const norm = (proyecto || '').trim().toLowerCase();
  if (norm === 'ferrobamba') {
    return 'bg-cyan-500/10 border-cyan-500/35 text-cyan-700 dark:text-cyan-300';
  }
  if (norm === 'chalcobamba') {
    return 'bg-amber-500/10 border-amber-500/35 text-amber-700 dark:text-amber-300';
  }
  return 'bg-zinc-100 border-zinc-300 text-zinc-700 dark:bg-zinc-800/80 dark:border-zinc-700 dark:text-zinc-200';
};

export interface CellTableProps {
  windows: WindowSummary[];
  loading: boolean;
  pageSize: number;
  pendingCells?: PendingCellSummary[];
  pendingCellNames?: string[];
  mode?: 'dashboard' | 'select';
  onSelectWindow?: (name: string) => void;
  onDeleteWindow?: (name: string) => void;
  selectedCellNames?: string[];
  onToggleSelectCell?: (name: string) => void;
  selectedProject?: string;
  activeFilterProyecto?: string;
  onFilterProject?: (proj: string) => void;
  orderBy?: DashboardSortCol;
  orderDir?: 'asc' | 'desc';
  onSortChange?: (col: DashboardSortCol) => void;
  emptyMessage?: string;
  className?: string;
}

export const CellTable: React.FC<CellTableProps> = ({
  windows,
  loading,
  pageSize,
  pendingCells = [],
  pendingCellNames = [],
  mode = 'dashboard',
  onSelectWindow,
  onDeleteWindow,
  selectedCellNames = [],
  onToggleSelectCell,
  selectedProject = 'Todos',
  activeFilterProyecto = '',
  onFilterProject,
  orderBy = 'fecha_mapeo',
  orderDir = 'desc',
  onSortChange,
  emptyMessage = 'No se encontraron celdas en este rango.',
  className = ''
}) => {
  const isSelectMode = mode === 'select';

  const renderSortIcon = (col: DashboardSortCol) => {
    const active = orderBy === col;
    return (
      <ArrowUpDown
        size={11}
        className={`shrink-0 transition-opacity ${
          active ? 'opacity-100 text-violet-400' : 'opacity-35'
        } ${active && orderDir === 'asc' ? 'rotate-180' : ''}`}
      />
    );
  };

  const renderSortableHeader = (
    col: DashboardSortCol,
    label: string,
    extraCls = ''
  ) => {
    if (!onSortChange) {
      return <span className={extraCls}>{label}</span>;
    }
    return (
      <button
        type="button"
        onClick={() => onSortChange(col)}
        className={`inline-flex items-center gap-1 hover:opacity-80 cursor-pointer uppercase ${extraCls}`}
      >
        <span>{label}</span>
        {renderSortIcon(col)}
      </button>
    );
  };

  const isCellSelected = (name: string) => {
    const up = name.trim().toUpperCase();
    return selectedCellNames.some(n => n.trim().toUpperCase() === up);
  };

  const handleRowClick = (name: string) => {
    if (isSelectMode) {
      if (onToggleSelectCell) onToggleSelectCell(name);
    } else {
      if (onSelectWindow) onSelectWindow(name);
    }
  };

  return (
    <div className={`overflow-x-auto rounded-xl border border-navy-800 bg-navy-950/30 ${className}`}>
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="text-[10px] text-slate-400 font-black uppercase tracking-wider border-b border-navy-800 bg-navy-900/60 h-9">
            {isSelectMode && (
              <th className="py-2 px-3 text-center w-10">
                <span className="sr-only">Seleccionar</span>
              </th>
            )}
            <th className="py-2 px-2.5">{renderSortableHeader('codigo_celda', 'Celda', 'hover:text-violet-400')}</th>
            <th className="py-2 px-2.5">{renderSortableHeader('fecha_mapeo', 'Fecha', 'hover:text-violet-400')}</th>
            <th className="py-2 px-2.5">{renderSortableHeader('proyecto', 'Proyecto', 'hover:text-violet-400')}</th>
            <th className="py-2 px-2.5">{renderSortableHeader('sector', 'Sector', 'hover:text-violet-400')}</th>
            <th className="py-2 px-2.5 text-center text-purple-400">{renderSortableHeader('plt_count', 'PLT')}</th>
            <th className="py-2 px-2.5 text-center text-amber-400">{renderSortableHeader('rmr76_total', 'RMR 76')}</th>
            <th className="py-2 px-2.5 text-center text-pink-400">{renderSortableHeader('rmr89_total', 'RMR 89')}</th>
            <th className="py-2 px-2.5 text-center text-amber-400">{renderSortableHeader('rqd_rmr76', 'RQD % 76')}</th>
            <th className="py-2 px-2.5 text-center text-pink-400">{renderSortableHeader('rqd_rmr89', 'RQD % 89')}</th>
            <th className="py-2 px-2.5 text-center text-violet-400">{renderSortableHeader('gsi_visual_rmr89', 'GSI Visual')}</th>
            <th className="py-2 px-2.5 text-center">{isSelectMode ? 'Selección' : 'Acción'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-800/60 text-slate-200 font-medium">
          {loading && [...Array(pageSize)].map((_, i) => (
            <tr key={`skeleton-${i}`} className="h-11 animate-pulse">
              {isSelectMode && (
                <td className="py-2.5 px-2.5 text-center">
                  <div className="h-4 w-4 bg-navy-800/60 rounded mx-auto" />
                </td>
              )}
              {[...Array(11)].map((_, j) => (
                <td key={j} className="py-2.5 px-2.5">
                  <div className="h-3 bg-navy-800/60 rounded w-3/4 mx-auto" />
                </td>
              ))}
            </tr>
          ))}

          {/* Celdas Borradores Pendientes (sin sincronizar) */}
          {!loading && pendingCells.length > 0 && pendingCells.map(pc => {
            const selected = isCellSelected(pc.name);
            return (
              <tr
                key={`pend-${pc.name}`}
                onClick={() => handleRowClick(pc.name)}
                className={`cursor-pointer transition-colors h-11 ${
                  selected
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/20 border-l-2 border-emerald-400'
                    : 'bg-amber-500/[0.04] hover:bg-navy-900/40'
                }`}
              >
                {isSelectMode && (
                  <td className="py-2.5 px-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => onToggleSelectCell && onToggleSelectCell(pc.name)}
                      className="w-4 h-4 rounded border-navy-700 bg-navy-900 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-0 cursor-pointer"
                    />
                  </td>
                )}
                <td className="py-2.5 px-2.5 font-black text-slate-100 tracking-wide whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <span>{pc.name}</span>
                    {CELL_SOURCE_LABELS.local && (
                      <span
                        className="text-[9px] bg-amber-500/15 border border-amber-500/30 text-amber-400 font-black px-1.5 py-0.5 rounded uppercase tracking-wider"
                        title="Esta celda aún no se ha guardado en la base de datos (Borrador local)."
                      >
                        {CELL_SOURCE_LABELS.local}
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-2.5 px-2.5 text-slate-400 text-[10px]">{pc.fecha_mapeo || '—'}</td>
                <td className="py-2.5 px-2.5 text-slate-400 text-xs">—</td>
                <td className="py-2.5 px-2.5 text-slate-400">{pc.sector_geotecnico || '—'}</td>
                <td className="py-2.5 px-2.5 text-center text-slate-500">—</td>
                <td className="py-2.5 px-2.5 text-center text-slate-500">—</td>
                <td className="py-2.5 px-2.5 text-center text-slate-500">—</td>
                <td className="py-2.5 px-2.5 text-center text-slate-500">—</td>
                <td className="py-2.5 px-2.5 text-center text-slate-500">—</td>
                <td className="py-2.5 px-2.5 text-center text-slate-500">—</td>
                <td className="py-2.5 px-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                  {isSelectMode ? (
                    <button
                      onClick={() => onToggleSelectCell && onToggleSelectCell(pc.name)}
                      className={`font-bold transition-all shadow-sm active:scale-95 px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 mx-auto ${
                        selected
                          ? 'bg-rose-500/15 border border-rose-500/40 text-rose-400 hover:bg-rose-500/25 hover:border-rose-400 hover:text-rose-300'
                          : 'bg-emerald-600/15 border border-emerald-600/50 text-emerald-400 hover:bg-emerald-600/25 hover:border-emerald-500 hover:text-emerald-300'
                      }`}
                    >
                      {selected ? (
                        <>
                          <Check size={12} />
                          <span>En Cola</span>
                        </>
                      ) : (
                        <>
                          <Plus size={12} />
                          <span>Agregar</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="flex gap-1.5 justify-center">
                      <button
                        onClick={() => onSelectWindow && onSelectWindow(pc.name)}
                        className="bg-violet-500/10 border border-violet-500/40 text-violet-400 hover:bg-violet-500/20 hover:border-violet-400 font-bold transition-all shadow-sm active:scale-95 px-2.5 py-1.5 rounded-lg text-xs"
                      >
                        Mapear
                      </button>
                      {onDeleteWindow && (
                        <button
                          onClick={() => onDeleteWindow(pc.name)}
                          className="p-1.5 rounded-lg border border-red-500/20 bg-red-500/5 text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-all active:scale-90"
                          title="Descartar borrador"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}

          {/* Celdas Sincronizadas / Registradas */}
          {!loading && windows.map(w => {
            const selected = isCellSelected(w.name);
            const isPending = pendingCellNames.some(
              p => p.trim().toUpperCase() === w.name.trim().toUpperCase()
            );
            return (
              <tr
                key={w.name}
                onClick={() => handleRowClick(w.name)}
                className={`cursor-pointer transition-colors h-11 ${
                  selected
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/20 border-l-2 border-emerald-400'
                    : 'hover:bg-navy-900/40'
                }`}
              >
                {isSelectMode && (
                  <td className="py-2.5 px-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => onToggleSelectCell && onToggleSelectCell(w.name)}
                      className="w-4 h-4 rounded border-navy-700 bg-navy-900 text-emerald-500 focus:ring-emerald-500 focus:ring-offset-0 cursor-pointer"
                    />
                  </td>
                )}
                <td className="py-2.5 px-2.5 font-black text-slate-100 tracking-wide whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <span>{w.name}</span>
                    {isPending && (
                      <span
                        className="text-[9px] bg-amber-500/15 border border-amber-500/30 text-amber-400 font-black px-1.5 py-0.5 rounded uppercase tracking-wider"
                        title="Celda con cambios sin guardar."
                      >
                        BORRADOR
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-2.5 px-2.5 text-slate-400 text-[11px] whitespace-nowrap">
                  {w.fecha_mapeo || '—'}
                </td>
                <td className="py-2.5 px-2.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  {w.proyecto ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedProject !== 'Todos' || !onFilterProject) return;
                        onFilterProject(activeFilterProyecto === w.proyecto ? '' : w.proyecto || '');
                      }}
                      title={
                        selectedProject !== 'Todos'
                          ? `Proyecto activo: ${selectedProject}`
                          : activeFilterProyecto === w.proyecto
                            ? 'Clic para quitar filtro de proyecto'
                            : 'Clic para filtrar por este proyecto'
                      }
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition-colors whitespace-nowrap ${getProyectoBadgeCls(w.proyecto)} ${
                        selectedProject === 'Todos' && onFilterProject
                          ? 'hover:brightness-110 cursor-pointer'
                          : 'cursor-default'
                      } ${activeFilterProyecto === w.proyecto ? 'ring-1 ring-violet-400' : ''}`}
                    >
                      {w.proyecto}
                    </button>
                  ) : (
                    <span className="text-slate-500">—</span>
                  )}
                </td>
                <td className="py-2.5 px-2.5 text-slate-400">{w.sector_geotecnico || '—'}</td>
                <td className="py-2.5 px-2.5 text-center">
                  {(w.plt_count ?? 0) > 0 ? (
                    <span className="inline-flex items-center justify-center min-w-[1.5rem] px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 text-purple-400 font-black text-[11px] tabular-nums">
                      {w.plt_count}
                    </span>
                  ) : (
                    <span className="text-slate-500 font-semibold">0</span>
                  )}
                </td>
                <td className="py-2.5 px-2.5 text-center font-bold text-amber-400 tabular-nums">{w.rmr_76.toFixed(2)}</td>
                <td className="py-2.5 px-2.5 text-center font-bold text-pink-400 tabular-nums">{w.rmr_89.toFixed(2)}</td>
                <td className="py-2.5 px-2.5 text-center text-amber-400 tabular-nums">{w.rqd76_pct !== null ? w.rqd76_pct.toFixed(2) : '—'}</td>
                <td className="py-2.5 px-2.5 text-center text-pink-400 tabular-nums">{w.rqd89_pct !== null ? w.rqd89_pct.toFixed(2) : '—'}</td>
                <td className="py-2.5 px-2.5 text-center text-violet-400 tabular-nums">{w.gsi_visual !== null ? Math.round(w.gsi_visual) : '—'}</td>
                <td className="py-2.5 px-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                  {isSelectMode ? (
                    <button
                      onClick={() => onToggleSelectCell && onToggleSelectCell(w.name)}
                      className={`font-bold transition-all shadow-sm active:scale-95 px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-center gap-1.5 mx-auto ${
                        selected
                          ? 'bg-rose-500/15 border border-rose-500/40 text-rose-400 hover:bg-rose-500/25 hover:border-rose-400 hover:text-rose-300'
                          : 'bg-emerald-600/15 border border-emerald-600/50 text-emerald-400 hover:bg-emerald-600/25 hover:border-emerald-500 hover:text-emerald-300'
                      }`}
                    >
                      {selected ? (
                        <>
                          <Check size={12} />
                          <span>En Cola</span>
                        </>
                      ) : (
                        <>
                          <Plus size={12} />
                          <span>Agregar</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="flex gap-1.5 justify-center">
                      <button
                        onClick={() => onSelectWindow && onSelectWindow(w.name)}
                        className="bg-violet-500/10 border border-violet-500/40 text-violet-400 hover:bg-violet-500/20 hover:border-violet-400 font-bold transition-all shadow-sm active:scale-95 px-2.5 py-1.5 rounded-lg text-xs"
                      >
                        Mapear
                      </button>
                      {onDeleteWindow && (
                        <button
                          onClick={() => onDeleteWindow(w.name)}
                          className="p-1.5 rounded-lg border border-red-500/20 bg-red-500/5 text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-all active:scale-90"
                          title="Eliminar celda"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}

          {!loading && windows.length === 0 && pendingCells.length === 0 && (
            <tr>
              <td colSpan={isSelectMode ? 12 : 11} className="py-12 text-center text-slate-500 text-xs font-semibold">
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default CellTable;
