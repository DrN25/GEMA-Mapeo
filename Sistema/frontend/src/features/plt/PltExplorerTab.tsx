import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Filter,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { ISRM_TABLE } from '../../utils/geomecColumns';
import PltGlobalTable from './PltGlobalTable';
import {
  downloadPltFilteredExcel,
  fetchPltResumen,
  fetchPltSearch,
  type PltResumenData,
  type PltSearchParams,
  type PltSearchResponse,
} from './pltApi';

interface PltExplorerTabProps {
  apiBase: string;
  initialFilters?: Partial<PltSearchParams> | null;
  onOpenCell: (celda: string) => void;
  onGoToRegister: () => void;
}

const fmtInt = new Intl.NumberFormat('es-PE');

const EMPTY_DRAFT = {
  q: '',
  proyecto: '',
  campana: '',
  sector: '',
  lito1: '',
  tipo_litologico: '',
  tipo_fractura: '',
  direccion: '',
  isrm: '',
  ucs_min: '',
  ucs_max: '',
  fecha_desde: '',
  fecha_hasta: '',
  solo_validos: false,
};

const fieldCls =
  'w-full rounded-lg border border-navy-700/70 bg-navy-900/40 px-2.5 py-1.5 text-xs font-semibold text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-violet-500/50';

export default function PltExplorerTab({
  apiBase,
  initialFilters,
  onOpenCell,
  onGoToRegister,
}: PltExplorerTabProps) {
  const [draft, setDraft] = useState({ ...EMPTY_DRAFT, ...initialFilters });
  const [applied, setApplied] = useState<Omit<PltSearchParams, 'page' | 'page_size'>>({
    ...EMPTY_DRAFT,
    ...initialFilters,
    sort_by: 'id',
    sort_dir: 'desc',
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [catalogs, setCatalogs] = useState<PltResumenData['catalogs'] | null>(null);
  const [response, setResponse] = useState<PltSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialFilters) return;
    const merged = { ...EMPTY_DRAFT, ...initialFilters };
    setDraft(merged);
    setApplied((prev) => ({
      ...merged,
      sort_by: prev.sort_by || 'id',
      sort_dir: prev.sort_dir || 'desc',
    }));
    setPage(1);
  }, [initialFilters]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPltResumen(apiBase, {}, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setCatalogs(res.catalogs);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [apiBase]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchPltSearch(apiBase, { ...applied, page, page_size: pageSize }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setResponse(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err?.message || 'Error al consultar ensayos PLT en el servidor.');
        setLoading(false);
      });
    return () => controller.abort();
  }, [apiBase, applied, page, pageSize]);

  const handleSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    setApplied((prev) => ({
      ...draft,
      sort_by: prev.sort_by || 'id',
      sort_dir: prev.sort_dir || 'desc',
    }));
    setPage(1);
  };

  const handleClear = () => {
    setDraft(EMPTY_DRAFT);
    setApplied({ ...EMPTY_DRAFT, sort_by: 'id', sort_dir: 'desc' });
    setPage(1);
  };

  const handleSort = (col: string) => {
    setApplied((prev) => ({
      ...prev,
      sort_by: col,
      sort_dir: prev.sort_by === col && prev.sort_dir === 'desc' ? 'asc' : 'desc',
    }));
    setPage(1);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadPltFilteredExcel(apiBase, applied);
    } catch (err: any) {
      setError(err?.message || 'No se pudo exportar a Excel.');
    } finally {
      setExporting(false);
    }
  };

  const items = response?.items ?? [];
  const kpis = response?.kpis;

  const projectOptions = catalogs?.proyectos?.length
    ? catalogs.proyectos
    : ['Ferrobamba', 'Chalcobamba'];

  const activeAdvancedCount = [
    draft.lito1,
    draft.tipo_litologico,
    draft.tipo_fractura,
    draft.direccion,
    draft.isrm,
    draft.ucs_min,
    draft.ucs_max,
    draft.fecha_desde,
    draft.fecha_hasta,
  ].filter(Boolean).length;

  return (
    <div className="space-y-4 animate-fade-in select-none text-left view-dashboard">
      {/* Cabecera limpia estilo GeotechPage / Especiales */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-800 px-4 py-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-2 text-violet-700 dark:text-violet-300">
            <Database size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-black tracking-wide text-slate-100">
              Consulta Global PLT
            </h2>
            <p className="text-xs font-mono text-slate-400">
              {response
                ? `${fmtInt.format(response.total_filtered)} coincidencias · ${fmtInt.format(response.total_global)} en BD`
                : 'Cargando catálogo global…'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || (response?.total_filtered ?? 0) === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-500/20 disabled:opacity-45 dark:text-emerald-300"
          >
            <Download size={13} />
            <span>{exporting ? 'Exportando…' : 'Exportar Excel'}</span>
          </button>

          <button
            type="button"
            onClick={onGoToRegister}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-violet-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
          >
            <Plus size={14} />
            <span>Nuevo Registro</span>
          </button>
        </div>
      </div>

      {/* Consola compacta de filtros */}
      <form
        onSubmit={handleSearch}
        className="glass-panel rounded-xl border border-navy-800 p-4 space-y-3"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Código / Celda / Zona / Ejecutor
            </label>
            <input
              type="text"
              placeholder="Ej: AG57, IK1, C1_13..."
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              className={fieldCls}
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Proyecto
            </label>
            <select
              value={draft.proyecto}
              onChange={(e) => setDraft({ ...draft, proyecto: e.target.value })}
              className={fieldCls}
            >
              <option value="">Todos</option>
              {projectOptions.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Campaña
            </label>
            <select
              value={draft.campana}
              onChange={(e) => setDraft({ ...draft, campana: e.target.value })}
              className={fieldCls}
            >
              <option value="">Todas</option>
              {(catalogs?.campanas ?? []).map((c) => (
                <option key={c.id} value={c.anio}>{c.nombre}</option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Sector
            </label>
            <input
              type="text"
              placeholder="Ej: NW1_B, CW, S1..."
              value={draft.sector}
              onChange={(e) => setDraft({ ...draft, sector: e.target.value })}
              className={fieldCls}
            />
          </div>

          <div className="lg:col-span-2 flex items-center gap-1.5">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-violet-500"
            >
              <Search size={13} />
              <span>Buscar</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              title="Filtros avanzados"
              className={`relative rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                showAdvanced || activeAdvancedCount > 0
                  ? 'border-violet-500/50 bg-violet-500/15 text-violet-700 dark:text-violet-300'
                  : 'border-navy-800 bg-navy-900 text-slate-300 hover:text-slate-100'
              }`}
            >
              <Filter size={13} />
              {activeAdvancedCount > 0 && (
                <span className="ml-1 font-mono text-[10px]">{activeAdvancedCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={handleClear}
              title="Limpiar filtros"
              className="rounded-lg border border-navy-800 bg-navy-900 p-1.5 text-slate-300 transition-colors hover:text-slate-100"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-2 gap-3 border-t border-navy-800/80 pt-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Litología 1
              </label>
              <select
                value={draft.lito1}
                onChange={(e) => setDraft({ ...draft, lito1: e.target.value })}
                className={fieldCls}
              >
                <option value="">Todas</option>
                {(catalogs?.litologias ?? []).map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Unidad Litológica
              </label>
              <select
                value={draft.tipo_litologico}
                onChange={(e) => setDraft({ ...draft, tipo_litologico: e.target.value })}
                className={fieldCls}
              >
                <option value="">Todas</option>
                <option value="INTRUSIVOS">Intrusivos</option>
                <option value="SEDIMENTARIAS">Sedimentarias</option>
                <option value="METAMORFICAS">Metamórficas</option>
                <option value="BRECHAS">Brechas</option>
                <option value="ENDOSKARN">Endoskarn</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Tipo de Rotura
              </label>
              <select
                value={draft.tipo_fractura}
                onChange={(e) => setDraft({ ...draft, tipo_fractura: e.target.value })}
                className={fieldCls}
              >
                <option value="">Todos</option>
                <option value="M">M — Matriz</option>
                <option value="E">E — Estructura</option>
                <option value="C">C — Combinada</option>
                <option value="M-E">M-E — Mixta</option>
                <option value="E-M">E-M — Mixta</option>
                <option value="SIN">Sin clasificar</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Dirección Rotura
              </label>
              <select
                value={draft.direccion}
                onChange={(e) => setDraft({ ...draft, direccion: e.target.value })}
                className={fieldCls}
              >
                <option value="">Todas</option>
                <option value="NA">NA</option>
                <option value="Pa">Pa — Paralela</option>
                <option value="Pe">Pe — Perpendicular</option>
                <option value="Pa/Pe">Pa/Pe — Mixta</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Clase ISRM
              </label>
              <select
                value={draft.isrm}
                onChange={(e) => setDraft({ ...draft, isrm: e.target.value })}
                className={fieldCls}
              >
                <option value="">Todas</option>
                {ISRM_TABLE.map((r) => (
                  <option key={r.indice} value={r.indice}>
                    {r.indice} — {r.denominacion}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                UCS Mín (MPa)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Desde"
                value={draft.ucs_min}
                onChange={(e) => setDraft({ ...draft, ucs_min: e.target.value.replace(/[^0-9.]/g, '') })}
                className={`${fieldCls} font-mono`}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                UCS Máx (MPa)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Hasta"
                value={draft.ucs_max}
                onChange={(e) => setDraft({ ...draft, ucs_max: e.target.value.replace(/[^0-9.]/g, '') })}
                className={`${fieldCls} font-mono`}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Fecha Desde
              </label>
              <input
                type="date"
                value={draft.fecha_desde}
                onChange={(e) => setDraft({ ...draft, fecha_desde: e.target.value })}
                className={`${fieldCls} font-mono`}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Fecha Hasta
              </label>
              <input
                type="date"
                value={draft.fecha_hasta}
                onChange={(e) => setDraft({ ...draft, fecha_hasta: e.target.value })}
                className={`${fieldCls} font-mono`}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-800/80 pt-2.5 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(draft.solo_validos)}
              onChange={(e) => {
                const next = { ...draft, solo_validos: e.target.checked };
                setDraft(next);
                setApplied((prev) => ({
                  ...next,
                  sort_by: prev.sort_by || 'id',
                  sort_dir: prev.sort_dir || 'desc',
                }));
                setPage(1);
              }}
              className="rounded border-navy-700 text-violet-600 focus:ring-violet-500"
            />
            <span>Solo geométricamente válidas</span>
          </label>

          {kpis && (
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
              <span className="text-slate-400">
                Matriz (M): <strong className="text-emerald-700 dark:text-emerald-400">{fmtInt.format(kpis.tipo_m_count)}</strong>
              </span>
              <span className="text-slate-400">
                Válidas: <strong className="text-cyan-700 dark:text-cyan-400">{fmtInt.format(kpis.geom_valid_count)}</strong>
              </span>
              <span className="text-slate-400">
                Is(50) M: <strong className="text-sky-700 dark:text-sky-300">{kpis.is50_avg_m ?? '—'} MPa</strong>
              </span>
              <span className="text-slate-400">
                UCS M: <strong className="text-amber-700 dark:text-amber-300">{kpis.ucs_avg_m ?? '—'} MPa</strong>
              </span>
            </div>
          )}
        </div>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Grilla virtualizada TanStack */}
      <PltGlobalTable
        items={items}
        loading={loading}
        sortBy={applied.sort_by || 'id'}
        sortDir={(applied.sort_dir as 'asc' | 'desc') || 'desc'}
        onSort={handleSort}
        onOpenCell={onOpenCell}
        height="540px"
      />

      {/* Paginación en servidor */}
      {response && (
        <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-800 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <span>Filas por página</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-navy-800 bg-navy-900 px-2 py-1 text-xs font-bold text-slate-100"
            >
              {[50, 100, 250, 500].map((sz) => (
                <option key={sz} value={sz}>{sz}</option>
              ))}
            </select>
            <span className="ml-2 font-mono">
              {fmtInt.format(response.total_filtered)} registros
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-navy-800 bg-navy-900 px-3 py-1.5 font-bold text-slate-200 disabled:opacity-40"
            >
              <ChevronLeft size={14} />
              <span>Anterior</span>
            </button>
            <span className="px-2 font-mono text-xs font-bold text-slate-300">
              {response.page} / {response.total_pages}
            </span>
            <button
              type="button"
              disabled={page >= response.total_pages || loading}
              onClick={() => setPage((p) => Math.min(response.total_pages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-navy-800 bg-navy-900 px-3 py-1.5 font-bold text-slate-200 disabled:opacity-40"
            >
              <span>Siguiente</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
