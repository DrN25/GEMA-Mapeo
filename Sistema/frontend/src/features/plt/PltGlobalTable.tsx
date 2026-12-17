import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { ISRM_PALETTE } from './pltApi';
import { GRID_HEADER_TONE, getLithologyCellStyle } from '../../components/Common/grid/gridTheme';

export interface PltGlobalTableProps {
  items: Record<string, any>[];
  loading: boolean;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSort: (colKey: string) => void;
  onOpenCell: (celda: string) => void;
  darkMode?: boolean;
  resetWidthsTrigger?: number;
  onWidthsCustomizedChange?: (customized: boolean) => void;
}

const ROW_HEIGHT_PX = 36;
const WIDTHS_STORAGE_KEY = 'gema_plt_global_col_widths_v2';

const DEFAULT_WIDTHS: Record<string, number> = {
  codigo_muestra: 128,
  celda_mapeo: 94,
  proyecto: 112,
  campana: 88,
  fecha_ensayo: 102,
  ejecutado_por: 92,
  zona: 150,
  litologia_1: 86,
  litologia_2: 86,
  litologia_3: 92,
  tipo_litologico: 132,
  espesor_d: 78,
  longitud_l: 78,
  ancho_w: 78,
  fuerza_p: 86,
  direccion_rotura: 84,
  tipo_fractura: 92,
  is_50: 94,
  factor_conversion_k: 82,
  ucs: 92,
  resistencia_isrm: 80,
  validez: 86,
  observaciones: 200,
  accion: 88,
};

function loadSavedWidths(): Record<string, number> {
  try {
    const raw = localStorage.getItem(WIDTHS_STORAGE_KEY);
    if (raw) return { ...DEFAULT_WIDTHS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { ...DEFAULT_WIDTHS };
}

interface GlobalColMeta {
  sticky?: 'left' | 'right';
  headerTone: string;
  getCellStyle?: (row: Record<string, any>) => { backgroundColor: string; color: string } | undefined;
}

export default function PltGlobalTable({
  items,
  loading,
  sortBy,
  sortDir,
  onSort,
  onOpenCell,
  darkMode = true,
  resetWidthsTrigger = 0,
  onWidthsCustomizedChange,
}: PltGlobalTableProps) {
  const [colWidths, setColWidths] = useState<Record<string, number>>(loadSavedWidths);
  const [selectedRowIdx, setSelectedRowIdx] = useState<number | null>(null);
  const [enableSticky, setEnableSticky] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia('(max-width: 767px)').matches;
  });
  const parentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setEnableSticky(!e.matches);
    setEnableSticky(!mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (resetWidthsTrigger <= 0) return;
    setColWidths({ ...DEFAULT_WIDTHS });
    try {
      localStorage.removeItem(WIDTHS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [resetWidthsTrigger]);

  useEffect(() => {
    if (!onWidthsCustomizedChange) return;
    const isCustom = Object.keys(DEFAULT_WIDTHS).some(
      (k) => colWidths[k] !== DEFAULT_WIDTHS[k]
    );
    onWidthsCustomizedChange(isCustom);
  }, [colWidths, onWidthsCustomizedChange]);

  useEffect(() => {
    setSelectedRowIdx((prev) => {
      if (prev === null) return null;
      if (items.length === 0) return null;
      return Math.min(prev, items.length - 1);
    });
  }, [items.length]);

  const startResize = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, colId: string) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startW = colWidths[colId] ?? 100;
      const handleEl = e.currentTarget;

      try {
        handleEl.setPointerCapture(e.pointerId);
      } catch {
        // noop
      }

      const colEl = document.getElementById(`plt-global-col-${colId}`);
      const thEl = handleEl.closest('th') as HTMLElement | null;
      let nextWidth = startW;

      const onMove = (ev: PointerEvent) => {
        nextWidth = Math.max(56, Math.min(460, Math.round(startW + (ev.clientX - startX))));
        if (colEl) colEl.style.width = `${nextWidth}px`;
        if (thEl) {
          thEl.style.width = `${nextWidth}px`;
          thEl.style.minWidth = `${nextWidth}px`;
          thEl.style.maxWidth = `${nextWidth}px`;
        }
      };

      const onUp = (ev: PointerEvent) => {
        handleEl.removeEventListener('pointermove', onMove);
        handleEl.removeEventListener('pointerup', onUp);
        try {
          handleEl.releasePointerCapture(ev.pointerId);
        } catch {
          // noop
        }
        setColWidths((prev) => {
          const updated = { ...prev, [colId]: nextWidth };
          try {
            localStorage.setItem(WIDTHS_STORAGE_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        });
      };

      handleEl.addEventListener('pointermove', onMove);
      handleEl.addEventListener('pointerup', onUp);
    },
    [colWidths]
  );

  const renderSort = useCallback(
    (colKey: string, label: string) => {
      const active = sortBy === colKey;
      const Icon = !active ? ArrowUpDown : sortDir === 'asc' ? ArrowUp : ArrowDown;
      return (
        <button
          type="button"
          onClick={() => onSort(colKey)}
          title={`Ordenar por ${label}`}
          className="inline-flex w-full items-center justify-center gap-1 text-center uppercase hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 cursor-pointer"
        >
          <span className="leading-tight whitespace-normal break-words text-center">{label}</span>
          <Icon
            size={11}
            className={active ? 'shrink-0 text-violet-400' : 'shrink-0 opacity-45'}
          />
        </button>
      );
    },
    [onSort, sortBy, sortDir]
  );

  const columns = useMemo<ColumnDef<Record<string, any>, any>[]>(() => {
    const stickyHeader = GRID_HEADER_TONE.sticky;
    const neutralHeader = GRID_HEADER_TONE.neutral;
    const indigoHeader = GRID_HEADER_TONE.indigo;
    const blueHeader = GRID_HEADER_TONE.blue;
    const purpleHeader = GRID_HEADER_TONE.purple;
    const amberHeader = GRID_HEADER_TONE.amber;
    const emeraldHeader = GRID_HEADER_TONE.emerald;

    return [
      {
        id: 'codigo_muestra',
        meta: { sticky: 'left', headerTone: stickyHeader } satisfies GlobalColMeta,
        header: () => renderSort('codigo_muestra', 'Código Muestra'),
        cell: ({ row }) => (
          <div className="truncate text-center font-mono font-black text-violet-400">
            {row.original.codigo_muestra || '—'}
          </div>
        ),
      },
      {
        id: 'celda_mapeo',
        meta: { headerTone: neutralHeader } satisfies GlobalColMeta,
        header: () => <span>Celda</span>,
        cell: ({ row }) => (
          <div className="truncate text-center font-mono font-bold text-slate-100">
            {row.original.celda_mapeo || '—'}
          </div>
        ),
      },
      {
        id: 'proyecto',
        meta: { headerTone: indigoHeader } satisfies GlobalColMeta,
        header: () => <span>Proyecto</span>,
        cell: ({ row }) => {
          const p = row.original.proyecto;
          if (!p) return <div className="text-center text-slate-400">—</div>;
          const isChb = String(p).toLowerCase().includes('chalco');
          return (
            <div className="text-center">
              <span
                className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                  isChb
                    ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300'
                    : 'border-indigo-500/35 bg-indigo-500/10 text-indigo-300'
                }`}
              >
                {p}
              </span>
            </div>
          );
        },
      },
      {
        id: 'campana',
        meta: { headerTone: neutralHeader } satisfies GlobalColMeta,
        header: () => renderSort('campana', 'Campaña'),
        cell: ({ row }) => (
          <div className="text-center font-mono font-semibold text-slate-200">
            {row.original.campana ?? '—'}
          </div>
        ),
      },
      {
        id: 'fecha_ensayo',
        meta: { headerTone: neutralHeader } satisfies GlobalColMeta,
        header: () => renderSort('fecha_ensayo', 'Fecha'),
        cell: ({ row }) => (
          <div className="text-center font-mono text-slate-300">
            {row.original.fecha_ensayo || '—'}
          </div>
        ),
      },
      {
        id: 'ejecutado_por',
        meta: { headerTone: neutralHeader } satisfies GlobalColMeta,
        header: () => <span>Ejecutado por</span>,
        cell: ({ row }) => (
          <div className="truncate text-center font-semibold text-slate-200">
            {row.original.ejecutado_por || '—'}
          </div>
        ),
      },
      {
        id: 'zona',
        meta: { headerTone: neutralHeader } satisfies GlobalColMeta,
        header: () => <span>Sector / Zona</span>,
        cell: ({ row }) => {
          const txt = row.original.sector_geotecnico || row.original.zona_mapeo || '—';
          return (
            <div className="truncate text-center text-slate-300" title={row.original.zona_mapeo || txt}>
              {txt}
            </div>
          );
        },
      },
      {
        id: 'litologia_1',
        meta: {
          headerTone: purpleHeader,
          getCellStyle: (r) =>
            getLithologyCellStyle(r.litologia_1, darkMode, {
              nullable: true,
              proyecto: r.proyecto,
            }),
        } satisfies GlobalColMeta,
        header: () => <span>Lito 1</span>,
        cell: ({ row }) => (
          <div className="truncate text-center font-mono font-bold">
            {row.original.litologia_1 || '—'}
          </div>
        ),
      },
      {
        id: 'litologia_2',
        meta: {
          headerTone: purpleHeader,
          getCellStyle: (r) =>
            getLithologyCellStyle(r.litologia_2, darkMode, {
              nullable: true,
              proyecto: r.proyecto,
            }),
        } satisfies GlobalColMeta,
        header: () => <span>Lito 2</span>,
        cell: ({ row }) => (
          <div className="truncate text-center font-mono font-bold">
            {row.original.litologia_2 || '—'}
          </div>
        ),
      },
      {
        id: 'litologia_3',
        meta: {
          headerTone: purpleHeader,
          getCellStyle: (r) =>
            getLithologyCellStyle(r.litologia_3, darkMode, {
              nullable: true,
              treatDashAsEmpty: true,
              proyecto: r.proyecto,
            }),
        } satisfies GlobalColMeta,
        header: () => <span>Lito 3</span>,
        cell: ({ row }) => (
          <div className="truncate text-center font-mono font-bold">
            {row.original.litologia_3 || '—'}
          </div>
        ),
      },
      {
        id: 'tipo_litologico',
        meta: {
          headerTone: purpleHeader,
          getCellStyle: (r) =>
            getLithologyCellStyle(r.tipo_litologico, darkMode, {
              nullable: true,
              proyecto: r.proyecto,
            }),
        } satisfies GlobalColMeta,
        header: () => <span>Tipo Litológico</span>,
        cell: ({ row }) => (
          <div className="truncate text-center text-[11px] font-bold">
            {row.original.tipo_litologico || '—'}
          </div>
        ),
      },
      {
        id: 'espesor_d',
        meta: { headerTone: indigoHeader } satisfies GlobalColMeta,
        header: () => renderSort('espesor_d', 'D (cm)'),
        cell: ({ row }) => (
          <div className="text-center font-mono tabular-nums text-slate-200">
            {typeof row.original.espesor_d === 'number' ? row.original.espesor_d.toFixed(2) : '—'}
          </div>
        ),
      },
      {
        id: 'longitud_l',
        meta: { headerTone: indigoHeader } satisfies GlobalColMeta,
        header: () => renderSort('longitud_l', 'L (cm)'),
        cell: ({ row }) => (
          <div className="text-center font-mono tabular-nums text-slate-200">
            {typeof row.original.longitud_l === 'number' ? row.original.longitud_l.toFixed(2) : '—'}
          </div>
        ),
      },
      {
        id: 'ancho_w',
        meta: { headerTone: indigoHeader } satisfies GlobalColMeta,
        header: () => renderSort('ancho_w', 'W (cm)'),
        cell: ({ row }) => (
          <div className="text-center font-mono tabular-nums text-slate-200">
            {typeof row.original.ancho_w === 'number' ? row.original.ancho_w.toFixed(2) : '—'}
          </div>
        ),
      },
      {
        id: 'fuerza_p',
        meta: { headerTone: amberHeader } satisfies GlobalColMeta,
        header: () => renderSort('fuerza_p', 'P (kN)'),
        cell: ({ row }) => {
          const p = row.original.fuerza_p;
          const num = typeof p === 'number' ? p : null;
          const cls =
            num !== null && num > 60
              ? 'text-rose-400 font-black'
              : num !== null && num > 55
              ? 'text-amber-400 font-black'
              : 'text-rose-500 dark:text-rose-300 font-bold';
          return (
            <div className={`text-center font-mono tabular-nums ${cls}`}>
              {num !== null ? num.toFixed(2) : '—'}
            </div>
          );
        },
      },
      {
        id: 'direccion_rotura',
        meta: { headerTone: amberHeader } satisfies GlobalColMeta,
        header: () => <span>Dir. Rotura</span>,
        cell: ({ row }) => (
          <div className="text-center font-mono font-semibold text-slate-200">
            {row.original.direccion_rotura || '—'}
          </div>
        ),
      },
      {
        id: 'tipo_fractura',
        meta: { headerTone: amberHeader } satisfies GlobalColMeta,
        header: () => renderSort('tipo_fractura', 'Tipo Fractura'),
        cell: ({ row }) => {
          const rot = String(row.original.tipo_fractura || '').trim().toUpperCase();
          if (!rot) return <div className="text-center text-slate-400">—</div>;
          const cls =
            rot === 'M'
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
              : rot === 'E'
              ? 'bg-amber-500/10 border-amber-500/35 text-amber-400'
              : 'bg-violet-500/10 border-violet-500/35 text-violet-400';
          return (
            <div className="text-center">
              <span className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-black ${cls}`}>
                {rot}
              </span>
            </div>
          );
        },
      },
      {
        id: 'is_50',
        meta: { headerTone: blueHeader } satisfies GlobalColMeta,
        header: () => renderSort('is_50', 'Is(50) (MPa)'),
        cell: ({ row }) => (
          <div className="text-center font-mono font-bold tabular-nums text-sky-400">
            {typeof row.original.is_50 === 'number' ? row.original.is_50.toFixed(2) : '—'}
          </div>
        ),
      },
      {
        id: 'factor_conversion_k',
        meta: { headerTone: emeraldHeader } satisfies GlobalColMeta,
        header: () => renderSort('factor_conversion_k', 'Factor K'),
        cell: ({ row }) => (
          <div className="text-center font-mono font-bold tabular-nums text-amber-500 dark:text-amber-300">
            {typeof row.original.factor_conversion_k === 'number'
              ? row.original.factor_conversion_k.toFixed(2)
              : '—'}
          </div>
        ),
      },
      {
        id: 'ucs',
        meta: { headerTone: emeraldHeader } satisfies GlobalColMeta,
        header: () => renderSort('ucs', 'UCS (MPa)'),
        cell: ({ row }) => (
          <div className="text-center font-mono font-black tabular-nums text-emerald-400">
            {typeof row.original.ucs === 'number' ? row.original.ucs.toFixed(1) : '—'}
          </div>
        ),
      },
      {
        id: 'resistencia_isrm',
        meta: { headerTone: emeraldHeader } satisfies GlobalColMeta,
        header: () => <span>ISRM</span>,
        cell: ({ row }) => {
          const val = row.original.resistencia_isrm;
          const pal = ISRM_PALETTE[String(val || 'Sin clase')] || ISRM_PALETTE['Sin clase'];
          return (
            <div className="text-center">
              {val ? (
                <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-black ${pal.badge}`}>
                  {val}
                </span>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </div>
          );
        },
      },
      {
        id: 'validez',
        meta: { headerTone: blueHeader } satisfies GlobalColMeta,
        header: () => <span>Val. L / W</span>,
        cell: ({ row }) => {
          const vL = row.original.muestra_valida_longitud;
          const vA = row.original.muestra_valida_ancho;
          const ok = vL === 'SÍ' && vA === 'SÍ';
          return (
            <div
              className={`text-center font-mono text-[11px] font-bold ${
                ok ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {vL || '—'} / {vA || '—'}
            </div>
          );
        },
      },
      {
        id: 'observaciones',
        meta: { headerTone: neutralHeader } satisfies GlobalColMeta,
        header: () => <span>Observaciones</span>,
        cell: ({ row }) => (
          <div
            className="truncate text-left text-slate-300"
            title={row.original.observaciones || undefined}
          >
            {row.original.observaciones || '—'}
          </div>
        ),
      },
      {
        id: 'accion',
        meta: { sticky: 'right', headerTone: stickyHeader } satisfies GlobalColMeta,
        header: () => <span>Acciones</span>,
        cell: ({ row }) => {
          const target = row.original.celda_mapeo || '';
          return (
            <div className="flex items-center justify-center">
              <button
                type="button"
                disabled={!target}
                onClick={(e) => {
                  e.stopPropagation();
                  if (target) onOpenCell(target);
                }}
                title={target ? `Abrir celda ${target} en Registro` : 'Sin celda asignada'}
                className="inline-flex items-center gap-1 rounded-lg border border-violet-500/35 bg-violet-500/10 px-2 py-1 text-[11px] font-bold text-violet-300 transition-colors hover:bg-violet-500/20 disabled:opacity-35 cursor-pointer"
              >
                <span>Abrir</span>
                <ExternalLink size={10} />
              </button>
            </div>
          );
        },
      },
    ];
  }, [darkMode, onOpenCell, renderSort]);

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const rows = table.getRowModel().rows;
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT_PX,
    overscan: 14,
  });

  const totalWidth = useMemo(
    () =>
      table
        .getAllLeafColumns()
        .reduce((acc, c) => acc + (colWidths[c.id] ?? 100), 0),
    [colWidths, table]
  );

  const virtualRows = rowVirtualizer.getVirtualItems();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const paddingBottom =
    virtualRows.length > 0
      ? rowVirtualizer.getTotalSize() - virtualRows[virtualRows.length - 1].end
      : 0;

  return (
    <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden border border-navy-800/80 rounded-xl bg-navy-950 shadow-2xl">
      {loading && (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-navy-950/45 backdrop-blur-[1px]"
        >
          <span className="inline-flex items-center gap-2 rounded-xl border border-navy-800 bg-navy-900/95 px-4 py-2 text-xs font-bold text-slate-200 shadow-lg">
            <Loader2 size={15} className="animate-spin text-violet-400" />
            <span>Consultando base de datos…</span>
          </span>
        </div>
      )}

      <div
        ref={parentRef}
        tabIndex={0}
        data-testid="plt-global-grid"
        className="flex-1 overflow-auto relative min-h-[340px] lg:min-h-[240px] focus:outline-none"
      >
        <table
          className="geotech-grid-table border-separate text-xs text-left"
        style={{
          borderSpacing: 0,
          tableLayout: 'fixed',
          width: `${totalWidth}px`,
          minWidth: '100%',
        }}
      >
        <colgroup>
          {table.getAllLeafColumns().map((col) => {
            const w = colWidths[col.id] ?? 100;
            return (
              <col
                key={col.id}
                id={`plt-global-col-${col.id}`}
                style={{ width: `${w}px` }}
              />
            );
          })}
        </colgroup>

        <thead className="sticky top-0 z-30 font-bold uppercase tracking-wider text-center select-none text-xs">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header) => {
                const colId = header.column.id;
                const w = colWidths[colId] ?? 100;
                const meta = header.column.columnDef.meta as GlobalColMeta | undefined;
                const isStickyLeft = enableSticky && meta?.sticky === 'left';
                const isStickyRight = enableSticky && meta?.sticky === 'right';

                const thStyle: React.CSSProperties = {
                  width: `${w}px`,
                  minWidth: `${w}px`,
                  maxWidth: `${w}px`,
                  position: 'sticky',
                  top: 0,
                  backgroundColor: 'rgb(var(--navy-900))',
                  zIndex: isStickyLeft || isStickyRight ? 40 : 25,
                  boxShadow: isStickyLeft
                    ? 'inset -1px 0 0 0 var(--grid-sticky-border), inset 0 -1px 0 0 var(--grid-sticky-border), 2px 0 6px -2px rgba(0, 0, 0, 0.35)'
                    : isStickyRight
                    ? 'inset 1px 0 0 0 var(--grid-sticky-border), inset 0 -1px 0 0 var(--grid-sticky-border), -2px 0 6px -2px rgba(0, 0, 0, 0.35)'
                    : 'inset -1px 0 0 0 var(--grid-cell-border), inset 0 -1px 0 0 var(--grid-sticky-border)',
                };
                if (isStickyLeft) thStyle.left = 0;
                if (isStickyRight) thStyle.right = 0;

                return (
                  <th
                    key={header.id}
                    style={thStyle}
                    className={`relative align-middle text-center ${meta?.headerTone || GRID_HEADER_TONE.neutral}`}
                  >
                    <div className="px-2 py-1.5 min-h-[48px] flex items-center justify-center text-center leading-tight whitespace-normal break-words">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </div>

                    {colId !== 'accion' && (
                      <div
                        onPointerDown={(e) => startResize(e, colId)}
                        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-cyan-500/60 bg-navy-800/30 z-40 transition-colors"
                        title="Arrastrar para ajustar ancho"
                      />
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>

        <tbody>
          {!loading && rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="py-14 text-center text-xs font-semibold text-slate-400 italic"
              >
                No se encontraron ensayos PLT para los filtros seleccionados.
              </td>
            </tr>
          ) : (
            <>
              {paddingTop > 0 && (
                <tr aria-hidden="true" style={{ height: `${paddingTop}px` }}>
                  <td colSpan={columns.length} style={{ height: `${paddingTop}px`, padding: 0, border: 0 }} />
                </tr>
              )}

              {virtualRows.map((vr) => {
                const row = rows[vr.index];
                if (!row) return null;
                const target = row.original.celda_mapeo || '';
                const isSelected = selectedRowIdx === vr.index;

                return (
                  <tr
                    key={row.id}
                    data-row-index={vr.index}
                    onClick={() => setSelectedRowIdx(vr.index)}
                    onDoubleClick={() => target && onOpenCell(target)}
                    style={{ height: `${ROW_HEIGHT_PX}px` }}
                    className={`geotech-table-row border-b border-navy-900/60 text-slate-100 font-medium group cursor-pointer ${
                      isSelected ? 'geotech-row-selected' : ''
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const colId = cell.column.id;
                      const meta = cell.column.columnDef.meta as GlobalColMeta | undefined;
                      const isStickyLeft = enableSticky && meta?.sticky === 'left';
                      const isStickyRight = enableSticky && meta?.sticky === 'right';
                      const isStickyAny = isStickyLeft || isStickyRight;

                      const customStyle = meta?.getCellStyle ? meta.getCellStyle(row.original) : undefined;
                      const tdStyle: React.CSSProperties = {
                        boxShadow: isStickyLeft
                          ? 'inset -1px 0 0 0 var(--grid-sticky-border), inset 0 -1px 0 0 var(--grid-cell-border), 2px 0 6px -2px rgba(0, 0, 0, 0.25)'
                          : isStickyRight
                          ? 'inset 1px 0 0 0 var(--grid-sticky-border), inset 0 -1px 0 0 var(--grid-cell-border), -2px 0 6px -2px rgba(0, 0, 0, 0.25)'
                          : 'inset -1px 0 0 0 var(--grid-cell-border), inset 0 -1px 0 0 var(--grid-cell-border)',
                      };

                      if (isStickyLeft) {
                        tdStyle.position = 'sticky';
                        tdStyle.left = 0;
                        tdStyle.zIndex = 10;
                      } else if (isStickyRight) {
                        tdStyle.position = 'sticky';
                        tdStyle.right = 0;
                        tdStyle.zIndex = 10;
                      }

                      if (customStyle?.backgroundColor) {
                        tdStyle.background = customStyle.backgroundColor;
                      } else if (isStickyAny) {
                        tdStyle.background = isSelected
                          ? darkMode
                            ? 'rgb(15, 23, 42)'
                            : 'rgb(241, 245, 249)'
                          : 'rgb(var(--navy-950))';
                      } else if (isSelected) {
                        tdStyle.background = 'rgba(148, 163, 184, 0.08)';
                      }

                      if (customStyle?.color) {
                        tdStyle.color = customStyle.color;
                      }

                      return (
                        <td
                          key={cell.id}
                          style={tdStyle}
                          className={`px-2 py-1 align-middle text-xs overflow-hidden ${
                            isStickyAny ? 'bg-navy-950' : ''
                          }`}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {paddingBottom > 0 && (
                <tr aria-hidden="true" style={{ height: `${paddingBottom}px` }}>
                  <td colSpan={columns.length} style={{ height: `${paddingBottom}px`, padding: 0, border: 0 }} />
                </tr>
              )}
            </>
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
}
