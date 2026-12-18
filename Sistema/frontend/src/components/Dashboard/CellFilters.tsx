import React, { useState, useEffect } from 'react';
import { Filter, ChevronDown, RotateCcw, Search, X, Calendar, SlidersHorizontal } from 'lucide-react';
import { limitNumberWithMax } from '../../utils/inputLimits';

export interface AdvancedFiltersState {
  celda: string;
  proyecto?: string;
  sector: string;
  mapeador?: string;
  anio?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  rmr76: string;
  rmr89: string;
  rqd76: string;
  rqd89: string;
  gsi: string;
}

export interface CellFiltersProps {
  activeDateRange: string;
  onFilterChange: (filters: { dateRange?: string }) => void;
  advancedFilters: AdvancedFiltersState;
  onAdvancedFilterChange: (filters: AdvancedFiltersState) => void;
  onClearAdvancedFilters: () => void;
  selectedProject?: string;
  availableYears?: number[];
  hideDateChips?: boolean;
  className?: string;
}

export const DATE_RANGE_OPTIONS = [
  { key: 'todo', label: 'Todo' },
  { key: 'hoy', label: 'Hoy' },
  { key: 'ayer', label: 'Ayer' },
  { key: 'semana', label: 'Últimos 7 días' },
  { key: 'mes', label: 'Últimos 30 días' },
  { key: 'ano', label: 'Este año' },
];

export const CellFilters: React.FC<CellFiltersProps> = ({
  activeDateRange,
  onFilterChange,
  advancedFilters,
  onAdvancedFilterChange,
  onClearAdvancedFilters,
  selectedProject = 'Todos',
  availableYears = [2026, 2025, 2024, 2023, 2022, 2021],
  hideDateChips = false,
  className = '',
}) => {
  const [localAdv, setLocalAdv] = useState<AdvancedFiltersState>(advancedFilters);

  const secondaryCount = [
    selectedProject === 'Todos' ? (advancedFilters.proyecto || '').trim() : '',
    advancedFilters.sector.trim(),
    (advancedFilters.mapeador || '').trim(),
    (advancedFilters.fechaDesde || '').trim(),
    (advancedFilters.fechaHasta || '').trim(),
    advancedFilters.rmr76,
    advancedFilters.rmr89,
    advancedFilters.rqd76,
    advancedFilters.rqd89,
    advancedFilters.gsi,
  ].filter(Boolean).length;

  const [filtersOpen, setFiltersOpen] = useState<boolean>(() => secondaryCount > 0);

  useEffect(() => {
    setLocalAdv(advancedFilters);
  }, [advancedFilters]);

  useEffect(() => {
    if (secondaryCount > 0) setFiltersOpen(true);
  }, [secondaryCount]);

  const hasAnyFilter = !!(
    localAdv.celda.trim() ||
    (localAdv.anio || '').trim() ||
    (selectedProject === 'Todos' && (localAdv.proyecto || '').trim()) ||
    localAdv.sector.trim() ||
    (localAdv.mapeador || '').trim() ||
    (localAdv.fechaDesde || '').trim() ||
    (localAdv.fechaHasta || '').trim() ||
    localAdv.rmr76 !== '' ||
    localAdv.rmr89 !== '' ||
    localAdv.rqd76 !== '' ||
    localAdv.rqd89 !== '' ||
    localAdv.gsi !== ''
  );

  const applyFilters = (override?: Partial<AdvancedFiltersState>) => {
    const merged: AdvancedFiltersState = { ...localAdv, ...override };
    onAdvancedFilterChange({
      ...merged,
      celda: merged.celda.trim(),
      proyecto: selectedProject === 'Todos' ? (merged.proyecto || '').trim() : '',
      sector: merged.sector.trim(),
      mapeador: (merged.mapeador || '').trim(),
      anio: (merged.anio || '').trim(),
      fechaDesde: (merged.fechaDesde || '').trim(),
      fechaHasta: (merged.fechaHasta || '').trim(),
    });
  };

  const handleYearChange = (yr: string) => {
    const next: AdvancedFiltersState = {
      ...localAdv,
      anio: yr,
      fechaDesde: '',
      fechaHasta: '',
    };
    setLocalAdv(next);
    applyFilters(next);
  };

  const yearOptions = Array.from(
    new Set([...availableYears, 2026, 2025, 2024, 2023, 2022, 2021])
  ).sort((a, b) => b - a);

  return (
    <div className={`glass-panel p-3 sm:p-3.5 rounded-xl border border-navy-800 bg-navy-950/35 space-y-3 shadow-md ${className}`}>
      {/* Nivel 1: Buscador rápido + Año/Campaña + Más filtros */}
      <div className="flex flex-col xl:flex-row xl:items-center gap-2.5">
        <div className="relative flex-1 min-w-0 flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-violet-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por código de celda, sector, mapeador o año (ej. 2023)..."
              value={localAdv.celda}
              onChange={(e) => setLocalAdv({ ...localAdv, celda: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyFilters();
              }}
              className="w-full h-9 bg-navy-950 border border-navy-800 focus:border-violet-500/60 rounded-lg pl-9 pr-8 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all"
            />
            {localAdv.celda && (
              <button
                type="button"
                onClick={() => {
                  const next = { ...localAdv, celda: '' };
                  setLocalAdv(next);
                  applyFilters(next);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
                title="Limpiar búsqueda"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => applyFilters()}
            className="h-9 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
          >
            Buscar
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 h-9 rounded-lg border border-navy-800 bg-navy-950 px-2.5">
            <Calendar size={13} className="text-violet-400 shrink-0" />
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">Campaña:</span>
            <select
              aria-label="Filtrar por campaña"
              value={localAdv.anio || ''}
              onChange={(e) => handleYearChange(e.target.value)}
              className="bg-transparent text-xs font-black text-slate-100 focus:outline-none cursor-pointer pr-1"
            >
              <option value="" className="bg-navy-950 text-slate-100">Todos</option>
              {yearOptions.map((y) => (
                <option key={y} value={String(y)} className="bg-navy-950 text-slate-100">
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
              filtersOpen || secondaryCount > 0
                ? 'bg-violet-500/15 border-violet-500/50 text-violet-300'
                : 'bg-navy-900/50 border-navy-800 text-slate-300 hover:border-navy-700'
            }`}
          >
            <SlidersHorizontal size={13} />
            <span>Más filtros</span>
            {secondaryCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-violet-500 text-white text-[10px] font-black">
                {secondaryCount}
              </span>
            )}
            <ChevronDown size={13} className={`transition-transform ${filtersOpen ? 'rotate-180' : ''}`} />
          </button>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={onClearAdvancedFilters}
              className="h-9 inline-flex items-center gap-1 px-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold transition-all cursor-pointer"
              title="Limpiar todos los filtros"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Limpiar</span>
            </button>
          )}
        </div>
      </div>

      {/* Chips rápidos de período */}
      {!hideDateChips && (
        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_RANGE_OPTIONS.map((chip) => {
            const isChipActive =
              !(advancedFilters.anio || '').trim() &&
              !(advancedFilters.fechaDesde || '').trim() &&
              !(advancedFilters.fechaHasta || '').trim() &&
              activeDateRange === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => onFilterChange({ dateRange: chip.key })}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all active:scale-95 border cursor-pointer ${
                  isChipActive
                    ? 'bg-violet-500/20 border-violet-500/50 text-violet-300 shadow-[0_0_8px_rgba(139,92,246,0.12)]'
                    : 'bg-navy-900/40 border-navy-800 text-slate-400 hover:text-slate-200 hover:border-navy-700'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Nivel 2: Filtros secundarios colapsables */}
      {filtersOpen && (
        <div className="pt-3 border-t border-navy-800/80 space-y-3 animate-fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Proyecto
              </label>
              <select
                aria-label="Filtrar por proyecto"
                value={selectedProject === 'Todos' ? (localAdv.proyecto || '') : selectedProject}
                disabled={selectedProject !== 'Todos'}
                onChange={(e) => {
                  const next = { ...localAdv, proyecto: e.target.value };
                  setLocalAdv(next);
                  applyFilters(next);
                }}
                className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-2.5 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-violet-500 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
              >
                {selectedProject === 'Todos' ? (
                  <>
                    <option value="">Todos</option>
                    <option value="Ferrobamba">Ferrobamba</option>
                    <option value="Chalcobamba">Chalcobamba</option>
                  </>
                ) : (
                  <option value={selectedProject}>{selectedProject}</option>
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Sector</label>
              <input
                type="text"
                placeholder="NW1_B, E1..."
                value={localAdv.sector}
                onChange={(e) => setLocalAdv({ ...localAdv, sector: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }}
                className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">Mapeador</label>
              <input
                type="text"
                placeholder="EQ-AS, JQ..."
                value={localAdv.mapeador || ''}
                onChange={(e) => setLocalAdv({ ...localAdv, mapeador: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }}
                className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider block">
                Rango de Mapeo (Desde / Hasta)
              </label>
              <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-1.5">
                <input
                  type="date"
                  aria-label="Fecha mapeo desde"
                  value={localAdv.fechaDesde || ''}
                  onChange={(e) => setLocalAdv({ ...localAdv, fechaDesde: e.target.value, anio: '' })}
                  className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-1.5 text-[11px] text-slate-100 focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
                <input
                  type="date"
                  aria-label="Fecha mapeo hasta"
                  value={localAdv.fechaHasta || ''}
                  onChange={(e) => setLocalAdv({ ...localAdv, fechaHasta: e.target.value, anio: '' })}
                  className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-1.5 text-[11px] text-slate-100 focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-amber-400 uppercase tracking-wider block">RMR 76 exacto</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="55.25"
                value={localAdv.rmr76}
                onChange={(e) => {
                  const v = limitNumberWithMax(e.target.value, 3, 2, 100);
                  if (v !== null) setLocalAdv({ ...localAdv, rmr76: v });
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }}
                className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-pink-400 uppercase tracking-wider block">RMR 89 exacto</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="55.25"
                value={localAdv.rmr89}
                onChange={(e) => {
                  const v = limitNumberWithMax(e.target.value, 3, 2, 100);
                  if (v !== null) setLocalAdv({ ...localAdv, rmr89: v });
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }}
                className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-pink-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-amber-400 uppercase tracking-wider block">RQD % 76</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="80.5"
                value={localAdv.rqd76}
                onChange={(e) => {
                  const v = limitNumberWithMax(e.target.value, 3, 2, 100);
                  if (v !== null) setLocalAdv({ ...localAdv, rqd76: v });
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }}
                className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-pink-400 uppercase tracking-wider block">RQD % 89</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="80.5"
                value={localAdv.rqd89}
                onChange={(e) => {
                  const v = limitNumberWithMax(e.target.value, 3, 2, 100);
                  if (v !== null) setLocalAdv({ ...localAdv, rqd89: v });
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }}
                className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-pink-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-violet-400 uppercase tracking-wider block">GSI Visual</label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="60"
                value={localAdv.gsi}
                onChange={(e) => {
                  const v = limitNumberWithMax(e.target.value, 3, 0, 100);
                  if (v !== null) setLocalAdv({ ...localAdv, gsi: v });
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') applyFilters(); }}
                className="w-full h-8 bg-navy-950 border border-navy-800 rounded-lg px-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => applyFilters()}
              className="bg-violet-500/15 border border-violet-500/45 text-violet-300 hover:bg-violet-500/25 px-4 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <Filter size={13} />
              <span>Aplicar filtros</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CellFilters;
