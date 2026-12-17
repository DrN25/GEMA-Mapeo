import React, { useMemo, useRef, useState } from 'react';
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
import { PltLithoBadge, PltUnitBadge } from './PltLithoBadge';
import './pltStation.css';

export interface PltGlobalTableProps {
  items: Record<string, any>[];
  loading: boolean;
  sortBy: string;
  sortDir: 'asc' | 'desc';
  onSort: (colKey: string) => void;
  onOpenCell: (celda: string) => void;
  height?: string | number;
}

const WIDTHS_STORAGE_KEY = 'gema_plt_global_col_widths_v1';

const DEFAULT_WIDTHS: Record<string, number> = {
  codigo_muestra: 135,
  celda_mapeo: 95,
  proyecto: 112,
  campana: 84,
  fecha_ensayo: 102,
  zona: 155,
  litologia_1: 90,
  litologia_2: 90,
  litologia_3: 98,
  tipo_litologico: 138,
  espesor_d: 72,
  longitud_l: 72,
  ancho_w: 72,
  fuerza_p: 78,
  direccion_rotura: 68,
  tipo_fractura: 74,
  is_50: 84,
  factor_conversion_k: 68,
  ucs: 88,
  resistencia_isrm: 72,
  validez: 88,
  accion: 92,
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

export default function PltGlobalTable({
  items,
  loading,
  sortBy,
  sortDir,
  onSort,
  onOpenCell,
  height = '540px',
}: PltGlobalTableProps) {
  const [colWidths, setColWidths] = useState<Record<string, number>>(loadSavedWidths);
  const parentRef = useRef<HTMLDivElement>(null);

  const startResize = (e: React.MouseEvent, colId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.pageX;
    const startW = colWidths[colId] ?? 100;

    const onMove = (ev: MouseEvent) => {
      const nextW = Math.max(56, Math.min(420, startW + (ev.pageX - startX)));
      setColWidths((prev) => {
        const updated = { ...prev, [colId]: nextW };
        try {
          localStorage.setItem(WIDTHS_STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    };

    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  const renderSort = (colKey: string, label: string, alignRight = false) => {
    const active = sortBy === colKey;
    const Icon = !active ? ArrowUpDown : sortDir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => onSort(colKey)}
        className={`inline-flex w-full items-center gap-1 hover:text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 ${
          alignRight ? 'justify-end' : 'justify-start'
        }`}
      >
        <span className="truncate">{label}</span>
        <Icon size={11} className={active ? 'shrink-0 text-violet-500' : 'shrink-0 opacity-40'} />
      </button>
    );
  };

  const columns = useMemo<ColumnDef<Record<string, any>>[]>(
    () => [
      {
        id: 'codigo_muestra',
        header: () => renderSort('codigo_muestra', 'Muestra'),
        cell: ({ row }) => (
          <span className="block truncate font-mono font-bold text-violet-700 dark:text-violet-300">
            {row.original.codigo_muestra || '—'}
          </span>
        ),
      },
      {
        id: 'celda_mapeo',
        header: 'Celda',
        cell: ({ row }) => (
          <span className="block truncate font-mono font-bold text-slate-100">
            {row.original.celda_mapeo || '—'}
          </span>
        ),
      },
      {
        id: 'proyecto',
        header: 'Proyecto',
        cell: ({ row }) => {
          const p = row.original.proyecto;
          if (!p) return <span className="text-slate-500">—</span>;
          const isChb = String(p).toLowerCase().includes('chalco');
          return (
            <span
              className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                isChb
                  ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                  : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
              }`}
            >
              {p}
            </span>
          );
        },
      },
      {
        id: 'campana',
        header: 'Campaña',
        cell: ({ row }) => (
          <div className="text-center">
            <span className="inline-block rounded border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300">
              {row.original.campana ?? '—'}
            </span>
          </div>
        ),
      },
      {
        id: 'fecha_ensayo',
        header: () => renderSort('fecha_ensayo', 'Fecha'),
        cell: ({ row }) => (
          <span className="block font-mono text-slate-400">
            {row.original.fecha_ensayo || '—'}
          </span>
        ),
      },
      {
        id: 'zona',
        header: 'Sector / Zona',
        cell: ({ row }) => {
          const txt = row.original.sector_geotecnico || row.original.zona_mapeo || '—';
          return (
            <span className="block truncate text-slate-300" title={row.original.zona_mapeo || txt}>
              {txt}
            </span>
          );
        },
      },
      {
        id: 'litologia_1',
        header: 'Lito 1',
        cell: ({ row }) => (
          <PltLithoBadge
            code={row.original.litologia_1}
            proyecto={row.original.proyecto}
            grupo={row.original.tipo_litologico}
            size="xs"
          />
        ),
      },
      {
        id: 'litologia_2',
        header: 'Lito 2',
        cell: ({ row }) => (
          <PltLithoBadge
            code={row.original.litologia_2}
            proyecto={row.original.proyecto}
            fallbackCode={row.original.litologia_1}
            grupo={row.original.tipo_litologico}
            size="xs"
          />
        ),
      },
      {
        id: 'litologia_3',
        header: 'Lito 3',
        cell: ({ row }) => (
          <PltLithoBadge
            code={row.original.litologia_3}
            proyecto={row.original.proyecto}
            fallbackCode={row.original.litologia_2 || row.original.litologia_1}
            grupo={row.original.tipo_litologico}
            size="xs"
          />
        ),
      },
      {
        id: 'tipo_litologico',
        header: 'Unidad',
        cell: ({ row }) => (
          <PltUnitBadge grupo={row.original.tipo_litologico} size="xs" />
        ),
      },
      {
        id: 'espesor_d',
        header: () => <span className="block text-right">D (cm)</span>,
        cell: ({ row }) => (
          <span className="block text-right font-mono tabular-nums text-slate-300">
            {typeof row.original.espesor_d === 'number' ? row.original.espesor_d.toFixed(2) : '—'}
          </span>
        ),
      },
      {
        id: 'longitud_l',
        header: () => <span className="block text-right">L (cm)</span>,
        cell: ({ row }) => (
          <span className="block text-right font-mono tabular-nums text-slate-300">
            {typeof row.original.longitud_l === 'number' ? row.original.longitud_l.toFixed(2) : '—'}
          </span>
        ),
      },
      {
        id: 'ancho_w',
        header: () => <span className="block text-right">W (cm)</span>,
        cell: ({ row }) => (
          <span className="block text-right font-mono tabular-nums text-slate-300">
            {typeof row.original.ancho_w === 'number' ? row.original.ancho_w.toFixed(2) : '—'}
          </span>
        ),
      },
      {
        id: 'fuerza_p',
        header: () => renderSort('fuerza_p', 'P (kN)', true),
        cell: ({ row }) => (
          <span className="block text-right font-mono font-bold tabular-nums text-rose-700 dark:text-rose-300">
            {typeof row.original.fuerza_p === 'number' ? row.original.fuerza_p.toFixed(2) : '—'}
          </span>
        ),
      },
      {
        id: 'direccion_rotura',
        header: () => <span className="block text-center">Dir.</span>,
        cell: ({ row }) => {
          const d = row.original.direccion_rotura;
          if (!d) return <span className="block text-center text-slate-400">—</span>;
          return (
            <div className="text-center">
              <span className="inline-block rounded border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300">
                {d}
              </span>
            </div>
          );
        },
      },
      {
        id: 'tipo_fractura',
        header: () => <span className="block text-center">Rot.</span>,
        cell: ({ row }) => {
          const rot = row.original.tipo_fractura || '—';
          const cls =
            rot === 'M'
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : rot === 'E'
              ? 'border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300'
              : rot === 'C'
              ? 'border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300'
              : 'border-slate-500/20 bg-slate-500/10 text-slate-500';
          return (
            <div className="text-center">
              <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-extrabold ${cls}`}>
                {rot}
              </span>
            </div>
          );
        },
      },
      {
        id: 'is_50',
        header: () => renderSort('is_50', 'Is(50)', true),
        cell: ({ row }) => (
          <span className="block text-right font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-300">
            {typeof row.original.is_50 === 'number' ? row.original.is_50.toFixed(2) : '—'}
          </span>
        ),
      },
      {
        id: 'factor_conversion_k',
        header: () => <span className="block text-right">K</span>,
        cell: ({ row }) => (
          <span className="block text-right font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
            {typeof row.original.factor_conversion_k === 'number'
              ? row.original.factor_conversion_k.toFixed(2)
              : '—'}
          </span>
        ),
      },
      {
        id: 'ucs',
        header: () => renderSort('ucs', 'UCS (MPa)', true),
        cell: ({ row }) => (
          <span className="block text-right font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
            {typeof row.original.ucs === 'number' ? row.original.ucs.toFixed(1) : '—'}
          </span>
        ),
      },
      {
        id: 'resistencia_isrm',
        header: () => <span className="block text-center">ISRM</span>,
        cell: ({ row }) => {
          const code = row.original.resistencia_isrm || 'Sin clase';
          const badge = (ISRM_PALETTE[code] || ISRM_PALETTE['Sin clase']).badge;
          return (
            <div className="text-center">
              <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge}`}>
                {code}
              </span>
            </div>
          );
        },
      },
      {
        id: 'validez',
        header: () => <span className="block text-center">Val. L / W</span>,
        cell: ({ row }) => {
          const vL = row.original.muestra_valida_longitud;
          const vA = row.original.muestra_valida_ancho;
          const ok = vL === 'SÍ' && vA === 'SÍ';
          return (
            <span
              className={`block text-center font-mono text-[10px] font-bold ${
                ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {vL || '—'} / {vA || '—'}
            </span>
          );
        },
      },
      {
        id: 'accion',
        header: () => <span className="block text-right">Acción</span>,
        cell: ({ row }) => {
          const target = row.original.celda_mapeo || '';
          return (
            <div className="text-right">
              <button
                type="button"
                disabled={!target}
                onClick={(e) => {
                  e.stopPropagation();
                  if (target) onOpenCell(target);
                }}
                className="plt-btn-sky inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition-colors disabled:opacity-35 cursor-pointer"
              >
                <span>Abrir</span>
                <ExternalLink size={10} />
              </button>
            </div>
          );
        },
      },
    ],
    [onOpenCell, onSort, sortBy, sortDir]
  );

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const rows = table.getRowModel().rows;
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 36,
    overscan: 12,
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
    <div className="plt-grid-shell relative overflow-hidden rounded-xl border shadow-2xl">
      {loading && (
        <div
          role="status"
          className="absolute inset-0 z-30 flex items-center justify-center bg-navy-950/60 backdrop-blur-[1px]"
        >
          <span className="inline-flex items-center gap-2 rounded-xl border border-navy-800 bg-navy-900 px-4 py-2 text-xs font-bold text-slate-200 shadow-lg">
            <Loader2 size={15} className="animate-spin text-cyan-400" />
            <span>Consultando base de datos…</span>
          </span>
        </div>
      )}

      <div
        ref={parentRef}
        style={{ height: typeof height === 'number' ? `${height}px` : height }}
        className="w-full overflow-auto"
      >
        <table
          style={{ width: `${totalWidth}px` }}
          className="table-fixed border-collapse text-left text-xs"
        >
          <thead className="sticky top-0 z-20 border-b border-navy-800 text-[10px] font-extrabold uppercase tracking-wider">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const w = colWidths[header.column.id] ?? 100;
                  return (
                    <th
                      key={header.id}
                      style={{ width: `${w}px` }}
                      className="th-grid-neutral relative select-none border-r border-navy-800/70 px-2.5 py-2.5 last:border-r-0"
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      <div
                        onMouseDown={(e) => startResize(e, header.column.id)}
                        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-cyan-400/70"
                        title="Arrastrar para ajustar ancho"
                      />
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody className="divide-y divide-navy-800/50 text-slate-200">
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="py-14 text-center text-xs text-slate-400">
                  No se encontraron ensayos PLT para los filtros seleccionados.
                </td>
              </tr>
            )}

            {paddingTop > 0 && (
              <tr>
                <td colSpan={columns.length} style={{ height: `${paddingTop}px` }} />
              </tr>
            )}

            {virtualRows.map((vr) => {
              const row = rows[vr.index];
              const target = row.original.celda_mapeo || '';
              return (
                <tr
                  key={row.id}
                  data-index={vr.index}
                  onDoubleClick={() => target && onOpenCell(target)}
                  className={`geotech-table-row h-[36px] transition-colors ${
                    vr.index % 2 === 1 ? 'geotech-row-odd' : ''
                  }`}
                >
                  {row.getVisibleCells().map((cell) => {
                    const w = colWidths[cell.column.id] ?? 100;
                    return (
                      <td
                        key={cell.id}
                        style={{ width: `${w}px` }}
                        className="overflow-hidden border-r border-navy-800/40 px-2.5 py-1.5 last:border-r-0"
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {paddingBottom > 0 && (
              <tr>
                <td colSpan={columns.length} style={{ height: `${paddingBottom}px` }} />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
