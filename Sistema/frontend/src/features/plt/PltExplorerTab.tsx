import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  RotateCcw,
  Search,
} from 'lucide-react';
import { ISRM_TABLE } from '../../utils/geomecColumns';
import {
  downloadPltFilteredExcel,
  fetchPltResumen,
  fetchPltSearch,
  ISRM_PALETTE,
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
  isrm: '',
  ucs_min: '',
  ucs_max: '',
  solo_validos: false,
};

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
  const [pageSize, setPageSize] = useState(50);

  const [catalogs, setCatalogs] = useState<PltResumenData['catalogs'] | null>(null);
  const [response, setResponse] = useState<PltSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sincronizar si el usuario llega haciendo clic en un gráfico/KPI del Resumen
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

  const renderSortIcon = (col: string) => {
    if (applied.sort_by !== col) return <ArrowUpDown size={12} className="opacity-40" />;
    return applied.sort_dir === 'asc'
      ? <ArrowUp size={12} className="text-violet-500" />
      : <ArrowDown size={12} className="text-violet-500" />;
  };

  const items = response?.items ?? [];
  const kpis = response?.kpis;

  return (
    <div className="space-y-4 animate-fade-in select-none text-left">
      {/* Cabecera */}
      <div className="glass-panel p-4 rounded-2xl border border-navy-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
            <Search size={16} className="text-violet-600 dark:text-violet-400" />
            <span>Explorador Global de Ensayos PLT Irregulares</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {response
              ? `Mostrando ${items.length} de ${fmtInt.format(response.total_filtered)} coincidencias (Total en BD: ${fmtInt.format(response.total_global)})`
              : 'Búsqueda directa en SQL Server (sin límite por celda activa)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || (response?.total_filtered ?? 0) === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-all disabled:opacity-50"
          >
            {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            <span>Exportar Excel filtrado</span>
          </button>

          <button
            type="button"
            onClick={onGoToRegister}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-violet-500/10 border border-violet-500/40 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-all"
          >
            <span>Ir a Registro por Celda</span>
          </button>
        </div>
      </div>

      {/* Consola de Filtros Server-Side (2 filas limpias) */}
      <form
        onSubmit={handleSearch}
        className="glass-panel p-4 rounded-2xl border border-navy-800 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Código / Celda / Zona / Ejecutor
            </label>
            <input
              type="text"
              placeholder="Ej: AG57, F5, Muestra..."
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 font-semibold outline-none"
            />
          </div>

          {/* Filtro de Proyecto comentado temporalmente hasta migrar Chalcobamba
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Proyecto
            </label>
            <select
              value={draft.proyecto}
              onChange={(e) => setDraft({ ...draft, proyecto: e.target.value })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-3 py-1.5 text-xs text-slate-100 font-semibold outline-none"
            >
              <option value="">Todos los proyectos</option>
              {(catalogs?.proyectos?.length ? catalogs.proyectos : ['Ferrobamba', 'Chalcobamba']).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          */}

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Campaña
            </label>
            <select
              value={draft.campana}
              onChange={(e) => setDraft({ ...draft, campana: e.target.value })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-3 py-1.5 text-xs text-slate-100 font-semibold outline-none"
            >
              <option value="">Todas las campañas</option>
              {(catalogs?.campanas ?? []).map((c) => (
                <option key={c.id} value={c.anio}>{c.nombre}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Sector / Zona de muestreo
            </label>
            <input
              type="text"
              placeholder="Ej: FASE 5 NORTE..."
              value={draft.sector}
              onChange={(e) => setDraft({ ...draft, sector: e.target.value })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 font-semibold outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Litología 1
            </label>
            <select
              value={draft.lito1}
              onChange={(e) => setDraft({ ...draft, lito1: e.target.value })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 font-semibold outline-none"
            >
              <option value="">Todas</option>
              {(catalogs?.litologias ?? []).map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Tipo de Rotura
            </label>
            <select
              value={draft.tipo_fractura}
              onChange={(e) => setDraft({ ...draft, tipo_fractura: e.target.value })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 font-semibold outline-none"
            >
              <option value="">Todos (M / E / C / M-E / E-M)</option>
              <option value="M">M — Matriz (Roca Intacta)</option>
              <option value="E">E — Estructura</option>
              <option value="C">C — Combinada</option>
              <option value="M-E">M-E — Mixta Matriz-Estructura</option>
              <option value="E-M">E-M — Mixta Estructura-Matriz</option>
              <option value="SIN">Sin clasificar</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Clase ISRM
            </label>
            <select
              value={draft.isrm}
              onChange={(e) => setDraft({ ...draft, isrm: e.target.value })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 font-semibold outline-none"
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
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              UCS Mín (MPa)
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="Desde"
              value={draft.ucs_min}
              onChange={(e) => setDraft({ ...draft, ucs_min: e.target.value.replace(/[^0-9.]/g, '') })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 font-mono outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              UCS Máx (MPa)
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="Hasta"
              value={draft.ucs_max}
              onChange={(e) => setDraft({ ...draft, ucs_max: e.target.value.replace(/[^0-9.]/g, '') })}
              className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 font-mono outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-violet-600 hover:bg-violet-500 text-white shadow-md transition-all active:scale-95"
            >
              <Search size={13} />
              <span>Buscar</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              title="Limpiar filtros"
              className="p-2 rounded-xl border border-navy-800 bg-navy-900 text-slate-300 hover:text-slate-100 transition-all"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>

        {/* Fila inferior: checkbox validez geométrica + KPIs de búsqueda */}
        <div className="pt-2.5 border-t border-navy-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-300">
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
            <span>Solo muestras geométricamente válidas (L ≥ D y 0,3W &lt; D &lt; W)</span>
          </label>

          {kpis && (
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
              <span className="text-slate-400">
                Tipo M: <strong className="text-emerald-700 dark:text-emerald-400">{fmtInt.format(kpis.tipo_m_count)}</strong>
              </span>
              <span className="text-slate-400">
                Geom. Válidas: <strong className="text-cyan-700 dark:text-cyan-400">{fmtInt.format(kpis.geom_valid_count)}</strong>
              </span>
              <span className="text-slate-400">
                Is(50) M: <strong className="text-sky-700 dark:text-sky-300">{kpis.is50_avg_m ?? '—'} MPa</strong>
              </span>
              <span className="text-slate-400">
                UCS M: <strong className="text-amber-700 dark:text-amber-300">{kpis.ucs_avg_m ?? '—'} MPa</strong>
              </span>
              <span className="text-slate-400">
                Zonas: <strong className="text-slate-100">{fmtInt.format(kpis.zonas_count)}</strong>
              </span>
            </div>
          )}
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Tabla paginada en servidor */}
      <div className="glass-panel rounded-2xl border border-navy-800 overflow-hidden">
        <div className="overflow-x-auto max-h-[560px]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-navy-900 border-b border-navy-800 text-slate-400 uppercase text-[10px] font-extrabold tracking-wider">
              <tr>
                <th className="py-2.5 px-3">
                  <button type="button" onClick={() => handleSort('codigo_muestra')} className="inline-flex items-center gap-1 hover:text-slate-100">
                    <span>Código Muestra</span>
                    {renderSortIcon('codigo_muestra')}
                  </button>
                </th>
                <th className="py-2.5 px-2.5">Celda</th>
                <th className="py-2.5 px-2.5">Campaña</th>
                <th className="py-2.5 px-2.5">
                  <button type="button" onClick={() => handleSort('fecha_ensayo')} className="inline-flex items-center gap-1 hover:text-slate-100">
                    <span>Fecha</span>
                    {renderSortIcon('fecha_ensayo')}
                  </button>
                </th>
                <th className="py-2.5 px-2.5">Zona / Sector</th>
                <th className="py-2.5 px-2.5">Lito 1</th>
                <th className="py-2.5 px-2.5 text-center">Rot.</th>
                <th className="py-2.5 px-2.5 text-right">D / W (cm)</th>
                <th className="py-2.5 px-2.5 text-right">P (kN)</th>
                <th className="py-2.5 px-2.5 text-right">
                  <button type="button" onClick={() => handleSort('is_50')} className="inline-flex items-center gap-1 ml-auto hover:text-slate-100">
                    <span>Is(50)</span>
                    {renderSortIcon('is_50')}
                  </button>
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  <button type="button" onClick={() => handleSort('ucs')} className="inline-flex items-center gap-1 ml-auto hover:text-slate-100">
                    <span>UCS (MPa)</span>
                    {renderSortIcon('ucs')}
                  </button>
                </th>
                <th className="py-2.5 px-2.5 text-center">ISRM</th>
                <th className="py-2.5 px-2.5 text-center">Validez L / W</th>
                <th className="py-2.5 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800/60 text-slate-200">
              {loading && (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-xs text-slate-400">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin text-violet-500" />
                      <span>Consultando SQL Server…</span>
                    </span>
                  </td>
                </tr>
              )}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-xs text-slate-400">
                    No hay ensayos PLT que coincidan con los filtros aplicados.
                  </td>
                </tr>
              )}
              {!loading && items.map((row) => {
                const isrmCode = row.resistencia_isrm || 'Sin clase';
                const badgeCls = (ISRM_PALETTE[isrmCode] || ISRM_PALETTE['Sin clase']).badge;
                const rot = row.tipo_fractura || '—';
                const rotCls =
                  rot === 'M'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : rot === 'E'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                    : rot === 'C'
                    ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30'
                    : 'bg-slate-500/10 text-slate-500 border-slate-500/20';
                const targetCell = row.celda_mapeo || row.codigo_muestra || '';
                const vL = row.muestra_valida_longitud;
                const vA = row.muestra_valida_ancho;
                const bothOk = vL === 'SÍ' && vA === 'SÍ';

                return (
                  <tr key={row.id ?? `${row.codigo_muestra}-${row.fecha_ensayo}`} className="hover:bg-navy-900/45 transition-colors">
                    <td className="py-2 px-3 font-mono font-bold text-violet-700 dark:text-violet-300 whitespace-nowrap">
                      {row.codigo_muestra || '—'}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-300 whitespace-nowrap">
                      {row.celda_mapeo || '—'}
                    </td>
                    <td className="py-2 px-2.5 text-slate-300">{row.campana ?? '—'}</td>
                    <td className="py-2 px-2.5 font-mono text-slate-400 whitespace-nowrap">{row.fecha_ensayo || '—'}</td>
                    <td className="py-2 px-2.5 max-w-[160px] truncate" title={row.zona_mapeo || row.sector_geotecnico || ''}>
                      {row.zona_mapeo || row.sector_geotecnico || '—'}
                    </td>
                    <td className="py-2 px-2.5 font-mono font-bold">{row.litologia_1 || '—'}</td>
                    <td className="py-2 px-2.5 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-extrabold ${rotCls}`}>
                        {rot}
                      </span>
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-300 whitespace-nowrap">
                      {row.espesor_d ?? '—'} / {row.ancho_w ?? '—'}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono">{row.fuerza_p ?? '—'}</td>
                    <td className="py-2 px-2.5 text-right font-mono font-semibold text-sky-700 dark:text-sky-300">
                      {typeof row.is_50 === 'number' ? row.is_50.toFixed(2) : '—'}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold text-amber-700 dark:text-amber-300">
                      {typeof row.ucs === 'number' ? row.ucs.toFixed(1) : '—'}
                    </td>
                    <td className="py-2 px-2.5 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${badgeCls}`}>
                        {isrmCode}
                      </span>
                    </td>
                    <td className="py-2 px-2.5 text-center font-mono text-[10px]">
                      <span className={bothOk ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-amber-700 dark:text-amber-400 font-bold'}>
                        {vL || '—'} / {vA || '—'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={!targetCell}
                        onClick={() => targetCell && onOpenCell(targetCell)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-300 text-[11px] font-bold hover:bg-sky-500/20 transition-colors disabled:opacity-40"
                      >
                        <span>Abrir</span>
                        <ExternalLink size={11} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {response && (
          <div className="px-4 py-3 border-t border-navy-800 bg-navy-900/40 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-400">
              <span>Filas por página:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-navy-900 border border-navy-800 rounded-lg px-2 py-1 text-xs font-bold text-slate-100"
              >
                {[50, 100, 250].map((sz) => (
                  <option key={sz} value={sz}>{sz}</option>
                ))}
              </select>
              <span className="ml-2 font-mono">
                Total filtrado: <strong className="text-slate-100">{fmtInt.format(response.total_filtered)}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-navy-800 bg-navy-900 text-slate-200 font-bold disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                <span>Anterior</span>
              </button>
              <span className="font-mono text-xs font-bold text-slate-300 px-2">
                Página {response.page} de {response.total_pages}
              </span>
              <button
                type="button"
                disabled={page >= response.total_pages || loading}
                onClick={() => setPage((p) => Math.min(response.total_pages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-navy-800 bg-navy-900 text-slate-200 font-bold disabled:opacity-40"
              >
                <span>Siguiente</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
