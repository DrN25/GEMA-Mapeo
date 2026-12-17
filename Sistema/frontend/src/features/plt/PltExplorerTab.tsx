import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import {
  Database,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Filter,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import SectionHeader from '../../components/ui/SectionHeader';
import PaginationControl from '../../components/Common/PaginationControl';
import { ISRM_TABLE, PLT_COLUMN_DEFS } from '../../utils/geomecColumns';
import PltCellPicker from './PltCellPicker';
import PltGlobalTable from './PltGlobalTable';
import {
  downloadPltFilteredExcel,
  fetchPltResumen,
  fetchPltSearch,
  type PltPickerItem,
  type PltResumenData,
  type PltSearchParams,
  type PltSearchResponse,
} from './pltApi';

interface PltExplorerTabProps {
  apiBase: string;
  darkMode?: boolean;
  pickerCells?: PltPickerItem[];
  pickerLoading?: boolean;
  initialFilters?: Partial<PltSearchParams> | null;
  onOpenCell: (celda: string) => void;
  onGoToRegister: () => void;
}

const fmtInt = new Intl.NumberFormat('es-PE');

const EMPTY_DRAFT = {
  celda: '',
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
};

const SORT_LABELS: Record<string, string> = {
  id: 'Recientes',
  codigo_muestra: 'Código Muestra',
  campana: 'Campaña',
  fecha_ensayo: 'Fecha',
  espesor_d: 'D (cm)',
  longitud_l: 'L (cm)',
  ancho_w: 'W (cm)',
  fuerza_p: 'P (kN)',
  tipo_fractura: 'Tipo Fractura',
  is_50: 'Is(50)',
  factor_conversion_k: 'Factor K',
  ucs: 'UCS (MPa)',
};

const fieldCls =
  'w-full rounded-lg border border-navy-800 bg-navy-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 placeholder:font-normal placeholder:text-slate-400 hover:border-navy-700 focus:border-violet-500 focus:outline-none';

export default function PltExplorerTab({
  apiBase,
  darkMode = true,
  pickerCells = [],
  pickerLoading = false,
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
  const [focusMode, setFocusMode] = useState(false);

  const [catalogs, setCatalogs] = useState<PltResumenData['catalogs'] | null>(null);
  const [response, setResponse] = useState<PltSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportScope, setExportScope] = useState<'all' | 'page'>('all');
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
        setError(err?.message || 'Error al consultar ensayos PLT.');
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

  const handleResetSort = () => {
    setApplied((prev) => ({ ...prev, sort_by: 'id', sort_dir: 'desc' }));
    setPage(1);
  };

  useEffect(() => {
    if (!showExportModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exporting) setShowExportModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showExportModal, exporting]);

  const handleOpenExportModal = () => {
    setExportScope('all');
    setShowExportModal(true);
  };

  const handleExportCurrentPage = () => {
    const dataToExport = items.map((r, idx) => {
      const obj: Record<string, any> = { '#': (page - 1) * pageSize + idx + 1 };
      PLT_COLUMN_DEFS.forEach((c) => {
        obj[c.label] = r[c.key] ?? '';
      });
      return obj;
    });
    const mRows = items.filter(
      (r) => String(r?.tipo_fractura || '').trim().toUpperCase() === 'M'
    );
    const is50V = mRows.map((r) => r.is_50).filter((v): v is number => typeof v === 'number');
    const ucsV = mRows.map((r) => r.ucs).filter((v): v is number => typeof v === 'number');
    const summaryRows = [
      { Indicador: 'Página exportada', Valor: `${page} de ${response?.total_pages ?? 1}` },
      { Indicador: 'Registros exportados', Valor: items.length },
      { Indicador: 'Tipo de Rotura M (Matriz)', Valor: mRows.length },
      {
        Indicador: 'Is(50) Promedio M (MPa)',
        Valor: is50V.length ? Number((is50V.reduce((a, b) => a + b, 0) / is50V.length).toFixed(4)) : '',
      },
      {
        Indicador: 'UCS Promedio M (MPa)',
        Valor: ucsV.length ? Number((ucsV.reduce((a, b) => a + b, 0) / ucsV.length).toFixed(2)) : '',
      },
      ...ISRM_TABLE.map((row) => ({
        Indicador: `ISRM ${row.indice} (${row.denominacion})`,
        Valor: mRows.filter((r) => r.resistencia_isrm === row.indice).length,
      })),
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataToExport), `PLT Pagina ${page}`);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Resumen Tipo M');
    XLSX.writeFile(wb, `plt_consulta_pag_${page}.xlsx`);
  };

  const handleConfirmExport = async () => {
    setExporting(true);
    setError(null);
    try {
      if (exportScope === 'page') {
        handleExportCurrentPage();
      } else {
        await downloadPltFilteredExcel(apiBase, applied);
      }
      setShowExportModal(false);
    } catch (err: any) {
      setError(err?.message || 'No se pudo exportar a Excel.');
    } finally {
      setExporting(false);
    }
  };

  const items = response?.items ?? [];

  const projectOptions = catalogs?.proyectos?.length
    ? catalogs.proyectos
    : ['Ferrobamba', 'Chalcobamba'];

  const activeAdvancedCount = useMemo(
    () =>
      [
        draft.lito1,
        draft.tipo_litologico,
        draft.tipo_fractura,
        draft.direccion,
        draft.isrm,
        draft.ucs_min,
        draft.ucs_max,
        draft.fecha_desde,
        draft.fecha_hasta,
      ].filter(Boolean).length,
    [draft]
  );

  const sortBy = applied.sort_by || 'id';
  const sortDir = (applied.sort_dir as 'asc' | 'desc') || 'desc';

  return (
    <div className="h-full w-full flex flex-col min-h-0 min-w-0 overflow-hidden gap-2.5 animate-fade-in text-left select-none">
      {/* Cabecera estilo Vista Tabla o barra compacta en Modo Enfoque */}
      {focusMode ? (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-800 bg-navy-900/60 px-3 py-1.5 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-100">Consulta Global PLT</span>
            {response && (
              <span className="rounded-full border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-violet-300">
                {fmtInt.format(response.total_filtered)} de {fmtInt.format(response.total_global)}
              </span>
            )}
            {sortBy !== 'id' && (
              <button
                type="button"
                onClick={handleResetSort}
                className="inline-flex items-center gap-1 rounded-full border border-navy-700 bg-navy-950/70 px-2 py-0.5 text-[11px] font-bold text-slate-300 hover:text-slate-100 cursor-pointer"
              >
                <span>
                  {SORT_LABELS[sortBy] || sortBy} {sortDir === 'asc' ? '↑' : '↓'}
                </span>
                <X size={11} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenExportModal}
              disabled={exporting || (response?.total_filtered ?? 0) === 0}
              className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-lg text-xs font-bold disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Download size={12} />
              <span>Exportar Excel</span>
            </button>

            <button
              type="button"
              onClick={() => setFocusMode(false)}
              className="flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-navy-850 cursor-pointer whitespace-nowrap"
              title="Mostrar cabecera y filtros"
            >
              <Eye size={13} />
              <span>Mostrar cabecera</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="shrink-0 relative z-50 space-y-2.5">
          <SectionHeader
            accent="violet"
            icon={<Database size={18} />}
            title="Consulta Global PLT"
            subtitle="Búsqueda transversal de ensayos PLT irregulares"
            badge={
              <div className="flex flex-wrap items-center gap-1.5">
                {response && (
                  <span className="rounded-full border border-violet-500/35 bg-violet-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-violet-300">
                    {fmtInt.format(response.total_filtered)} de {fmtInt.format(response.total_global)}
                  </span>
                )}
                {sortBy !== 'id' && (
                  <button
                    type="button"
                    onClick={handleResetSort}
                    className="inline-flex items-center gap-1 rounded-full border border-navy-700 bg-navy-900/60 px-2 py-0.5 text-[11px] font-bold text-slate-300 hover:text-slate-100 cursor-pointer"
                    title="Restablecer orden"
                  >
                    <span>
                      {SORT_LABELS[sortBy] || sortBy} {sortDir === 'asc' ? '↑' : '↓'}
                    </span>
                    <X size={11} />
                  </button>
                )}
              </div>
            }
            actions={
              <>
                <button
                  type="button"
                  onClick={() => setFocusMode(true)}
                  className="flex items-center gap-1.5 bg-navy-900 border border-navy-700 text-slate-300 hover:bg-navy-850 hover:text-slate-100 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
                  title="Ocultar cabecera y filtros para maximizar filas"
                >
                  <EyeOff size={13} />
                  <span>Modo Enfoque</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className={`flex items-center gap-1.5 border px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap ${
                    showAdvanced || activeAdvancedCount > 0
                      ? 'bg-violet-500/15 border-violet-500/50 text-violet-300'
                      : 'bg-navy-900 border-navy-700 text-slate-300 hover:bg-navy-850 hover:text-slate-100'
                  }`}
                >
                  <Filter size={13} />
                  <span>{showAdvanced ? 'Ocultar avanzados' : 'Filtros avanzados'}</span>
                  {activeAdvancedCount > 0 && (
                    <span className="rounded-full bg-violet-600 px-1.5 py-0.2 font-mono text-[10px] text-white">
                      {activeAdvancedCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenExportModal}
                  disabled={exporting || (response?.total_filtered ?? 0) === 0}
                  className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  <Download size={13} />
                  <span>{exporting ? 'Exportando…' : 'Exportar Excel'}</span>
                </button>

                <button
                  type="button"
                  onClick={onGoToRegister}
                  className="flex items-center gap-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus size={14} />
                  <span>Nuevo Registro</span>
                </button>
              </>
            }
          />

        {/* Consola de filtros con selector de ventana al inicio */}
        <form
          onSubmit={handleSearch}
          className="glass-panel relative z-30 overflow-visible rounded-xl border border-navy-800 bg-navy-900/40 p-3 space-y-3"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.3fr_1.2fr_0.85fr_0.75fr_0.8fr_auto] items-end">
            <PltCellPicker
              cells={pickerCells}
              selectedCelda={draft.celda || null}
              loading={pickerLoading}
              label="Ventana / Celda"
              labelClassName="block text-[10px] font-bold uppercase tracking-wider text-slate-400"
              inputClassName="w-full min-w-0 rounded-lg border border-navy-800 bg-navy-950 py-1.5 pl-8 pr-12 font-mono text-xs font-semibold text-slate-200 placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 hover:border-navy-700 focus:border-violet-500 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
              placeholder="Todas las ventanas..."
              allowClear
              filterMode
              onSelect={(celda) => {
                const next = { ...draft, celda };
                setDraft(next);
                setApplied((prev) => ({
                  ...next,
                  sort_by: prev.sort_by || 'id',
                  sort_dir: prev.sort_dir || 'desc',
                }));
                setPage(1);
              }}
            />

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Código muestra / Zona / Ejecutor
              </label>
              <input
                type="text"
                placeholder="Ej: AG57A, Zona 1, SS..."
                value={draft.q}
                onChange={(e) => setDraft({ ...draft, q: e.target.value })}
                className={fieldCls}
              />
            </div>

            <div className="space-y-1">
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

            <div className="space-y-1">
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

            <div className="space-y-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Sector
              </label>
              <input
                type="text"
                placeholder="Ej: NW1_B, CW..."
                value={draft.sector}
                onChange={(e) => setDraft({ ...draft, sector: e.target.value })}
                className={fieldCls}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-violet-500 cursor-pointer whitespace-nowrap"
              >
                <Search size={13} />
                <span>Buscar</span>
              </button>

              <button
                type="button"
                onClick={handleClear}
                title="Limpiar filtros"
                className="rounded-lg border border-navy-800 bg-navy-950 p-1.5 text-slate-300 transition-colors hover:text-slate-100 cursor-pointer"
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
        </form>
        </div>
      )}

      {error && (
        <div role="alert" className="shrink-0 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Grilla virtualizada unificada con scroll horizontal fijo sobre paginación */}
      <PltGlobalTable
        items={items}
        loading={loading}
        sortBy={sortBy}
        sortDir={sortDir}
        onSort={handleSort}
        onOpenCell={onOpenCell}
        darkMode={darkMode}
      />

      {/* Paginación estándar GEMA (hasta 1000 filas por página) */}
      {response && (
        <PaginationControl
          page={response.page}
          pageSize={pageSize}
          totalPages={response.total_pages}
          totalFiltered={response.total_filtered}
          onPageChange={(nextPage) => setPage(nextPage)}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
          pageSizeOptions={[50, 100, 250, 500, 1000]}
          className="shrink-0 pt-0.5 px-1"
        />
      )}

      {/* Modal de Exportación Excel (Todo el registro vs Página actual) */}
      {showExportModal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Exportar ensayos PLT a Excel"
            onClick={() => !exporting && setShowExportModal(false)}
            className="fixed inset-0 view-modal z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-md animate-fade-in text-left"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="glass-panel w-full max-w-md overflow-hidden rounded-2xl border border-navy-800 bg-navy-950 text-slate-100 shadow-2xl"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />

              <div className="flex items-center justify-between border-b border-navy-800 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 p-2 text-emerald-400">
                    <FileSpreadsheet size={18} />
                  </span>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-100">
                      Exportar Ensayos PLT
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Selecciona el alcance de exportación (.xlsx)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => setShowExportModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-navy-800 hover:text-slate-100 disabled:opacity-40 cursor-pointer"
                  aria-label="Cerrar modal de exportación"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 p-5 text-xs">
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
                    exportScope === 'all'
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-navy-800 bg-navy-950 hover:border-navy-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="pltExportScope"
                    value="all"
                    checked={exportScope === 'all'}
                    onChange={() => setExportScope('all')}
                    className="mt-0.5 accent-emerald-500 cursor-pointer"
                  />
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-100">
                      Todo el registro filtrado{' '}
                      <span className="ml-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-400">
                        {fmtInt.format(response?.total_filtered ?? 0)} registros
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Incluye hojas de datos completos, resumen Tipo M y fórmulas ASTM.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
                    exportScope === 'page'
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-navy-800 bg-navy-950 hover:border-navy-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="pltExportScope"
                    value="page"
                    checked={exportScope === 'page'}
                    onChange={() => setExportScope('page')}
                    className="mt-0.5 accent-emerald-500 cursor-pointer"
                  />
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-100">
                      Solo página actual{' '}
                      <span className="ml-1 rounded bg-navy-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 border border-navy-700">
                        Pág. {page} · {items.length} registros
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Exporta únicamente las filas visibles en esta página.
                    </p>
                  </div>
                </label>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => setShowExportModal(false)}
                    className="rounded-lg border border-navy-800 bg-navy-950 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-navy-900 disabled:opacity-40 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleConfirmExport}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                  >
                    {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                    <span>{exporting ? 'Exportando…' : 'Exportar Excel'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
