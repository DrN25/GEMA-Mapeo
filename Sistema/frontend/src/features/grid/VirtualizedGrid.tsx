// src/features/grid/VirtualizedGrid.tsx
import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
  type HeaderGroup,
  type Header
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Plus, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import type { GridColumnDef, FloatingEditorPosition, ColumnPinned } from './types';
import { getPltGridColumns } from './columnsDefinition';
import { useGridStore } from './gridStore';
import { FloatingEditor } from './FloatingEditor';
import { FormulaTooltipTrigger } from '../../components/Common/FormulaTooltip';
import { PltLithoBadge, PltUnitBadge } from '../plt/PltLithoBadge';
import { ISRM_PALETTE } from '../plt/pltApi';
import '../plt/pltStation.css';

function getPltGroupHeaderClass(groupLabel?: string): string {
  switch (groupLabel) {
    case '#':
    case 'Acciones':
      return 'th-grid-sticky';
    case 'Identificación de Muestra':
      return 'th-grid-indigo';
    case 'Coordenadas WGS84':
      return 'th-grid-blue';
    case 'Geometría del Bloque':
      return 'th-grid-purple';
    case 'Datos del Ensayo':
      return 'th-grid-amber';
    case 'Índice de Carga Puntual':
      return 'th-grid-blue';
    case 'Resistencia Intacta':
      return 'th-grid-emerald';
    default:
      return 'th-grid-neutral';
  }
}

export interface CellAlertInfo {
  severity: 'CRITICA' | 'ADVERTENCIA' | 'VACIO';
  messages: string[];
}

export interface VirtualizedGridProps {
  initialRecords?: Record<string, any>[];
  rowKey?: string;
  height?: string | number;
  pinnedConfig?: Record<string, ColumnPinned>;
  onColumnResize?: (colId: string, newWidth: number) => void;
  onDeleteRow?: (rowId: number) => void;
  onChange?: (records: Record<string, any>[]) => void;
  defaultPageSize?: number;
  isLoading?: boolean;
  alertsByRowId?: Map<number, Record<string, CellAlertInfo>>;
  rowIndexById?: Map<number, number>;
  showFormulas?: boolean;
}

const EMPTY_DATA: any[] = [];

export function formatDisplayValue(val: any, colDef?: GridColumnDef): string {
  if (val === null || val === undefined || val === '') return '—';

  if (colDef?.format) {
    const formatted = colDef.format(val);
    return formatted === '' ? '—' : formatted;
  }

  if (colDef?.type === 'number') {
    const num = typeof val === 'number' ? val : parseFloat(String(val));
    if (isNaN(num)) return '—';
    const dec = colDef.decimals ?? 2;
    return String(parseFloat(num.toFixed(dec)));
  }

  const s = String(val).trim();
  return s === '' ? '—' : s;
}

export function getPltFormulaConfig(
  colKey: string,
  record: Record<string, any>,
  rawVal: any
): { formulaId: string; params: Record<string, any> } | null {
  switch (colKey) {
    case 'ancho_w':
      return { formulaId: 'plt_ancho_w', params: { w1: record.ancho_w1, w2: record.ancho_w2, val: rawVal } };
    case 'muestra_valida_longitud':
      return { formulaId: 'plt_valida_long', params: { l: record.longitud_l, d: record.espesor_d, val: rawVal } };
    case 'muestra_valida_ancho':
      return { formulaId: 'plt_valida_ancho', params: { d: record.espesor_d, w: record.ancho_w, val: rawVal } };
    case 'diametro_equivalente':
      return { formulaId: 'plt_diam_equiv', params: { d: record.espesor_d, w: record.ancho_w, val: rawVal } };
    case 'f':
      return { formulaId: 'plt_f_factor', params: { de: record.diametro_equivalente, val: rawVal } };
    case 'is_mpa':
      return { formulaId: 'plt_is_mpa', params: { p: record.fuerza_p, de: record.diametro_equivalente, val: rawVal } };
    case 'is_50':
      return { formulaId: 'plt_is50', params: { isVal: record.is_mpa, f: record.f, val: rawVal } };
    case 'ucs':
      return { formulaId: 'plt_ucs', params: { is50: record.is_50, k: record.factor_conversion_k, val: rawVal } };
    case 'resistencia_isrm':
    case 'denominacion_isrm':
      return { formulaId: 'plt_isrm', params: { ucs: record.ucs, val: rawVal } };
    default:
      return null;
  }
}

// =========================================================================
// HEADER AISLADO MEMOIZADO
// =========================================================================
interface GridHeaderProps {
  headerGroups: HeaderGroup<any>[];
  colWidths: Record<string, number>;
  onResizeCommit: (colId: string, newWidth: number) => void;
}

const GridHeader = React.memo<GridHeaderProps>(({
  headerGroups,
  colWidths,
  onResizeCommit
}) => {
  const handleStartResize = useCallback((header: Header<any, unknown>, e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const colDef: GridColumnDef | undefined = (header.column.columnDef.meta as any)?.gridDef;
    const colId = header.id;
    const minW = colDef?.minWidth ?? 45;
    const maxW = colDef?.maxWidth ?? 500;
    const startX = e.clientX;
    const startWidth = colWidths[colId] || header.getSize();

    const handleEl = e.currentTarget;
    try {
      handleEl.setPointerCapture(e.pointerId);
    } catch (_) {}

    const colEl = document.getElementById(`plt-col-${colId}`);
    const thEl = document.querySelector(`th[data-col-id="${colId}"]`) as HTMLElement | null;

    let currentCalculatedWidth = startWidth;

    const onPointerMove = (moveEvt: PointerEvent) => {
      const delta = moveEvt.clientX - startX;
      currentCalculatedWidth = Math.max(minW, Math.min(maxW, Math.round(startWidth + delta)));
      if (colEl) colEl.style.width = `${currentCalculatedWidth}px`;
      if (thEl) thEl.style.width = `${currentCalculatedWidth}px`;
    };

    const onPointerUp = (upEvt: PointerEvent) => {
      try {
        handleEl.releasePointerCapture(upEvt.pointerId);
      } catch (_) {}
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      onResizeCommit(colId, currentCalculatedWidth);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }, [colWidths, onResizeCommit]);

  return (
    <thead className="border-b border-navy-800 text-[10px] font-extrabold uppercase tracking-wider">
      {headerGroups.map((headerGroup, gIdx) => (
        <tr key={headerGroup.id} className="h-7">
          {headerGroup.headers.map(header => {
            const meta: any = header.column.columnDef.meta;
            const isStickyLeft = meta?.isStickyLeft;
            const isStickyRight = meta?.isStickyRight;
            const leftOffset = meta?.stickyOffset ?? 0;
            const rightOffset = meta?.stickyRightOffset ?? 0;
            const colDef: GridColumnDef | undefined = meta?.gridDef;

            // Nivel 0 (Grupos) vs Nivel 1 (Columnas Hoja)
            const isGroupLevel = gIdx === 0;
            const headerHeight = isGroupLevel ? 28 : 34;
            const topOffset = isGroupLevel ? 0 : 28;
            const groupName = colDef?.group || (typeof header.column.columnDef.header === 'string' ? header.column.columnDef.header : '');
            const themeCls = (isStickyLeft || isStickyRight)
              ? 'th-grid-sticky'
              : getPltGroupHeaderClass(groupName);

            let stickyClasses = `${themeCls} sticky select-none`;
            let styleObj: React.CSSProperties = {
              top: topOffset,
              height: headerHeight,
              width: `${header.getSize()}px`,
              minWidth: `${header.getSize()}px`,
              maxWidth: `${header.getSize()}px`
            };

            if (isStickyLeft) {
              stickyClasses += isGroupLevel ? ' z-40 border-r-2 border-navy-800' : ' z-30 border-r-2 border-navy-800';
              styleObj.left = `${leftOffset}px`;
            } else if (isStickyRight) {
              stickyClasses += isGroupLevel ? ' z-40 border-l-2 border-navy-800' : ' z-30 border-l-2 border-navy-800';
              styleObj.right = `${rightOffset}px`;
            } else {
              stickyClasses += ' z-20';
            }

            const headerHint = colDef?.hint || (typeof header.column.columnDef.header === 'string' ? header.column.columnDef.header : undefined);

            return (
              <th
                key={header.id}
                data-col-id={header.id}
                colSpan={header.colSpan}
                style={styleObj}
                title={headerHint}
                className={`px-2 py-1 border-r border-b border-navy-800 font-bold text-center truncate relative ${stickyClasses}`}
              >
                <div
                  className="flex items-center justify-center relative w-full h-full overflow-hidden"
                  title={headerHint}
                >
                  <span className="truncate">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </span>
                  {colDef?.unit && (
                    <span className="text-[10px] opacity-80 font-normal ml-1">({colDef.unit})</span>
                  )}
                </div>

                {!isGroupLevel && colDef && (
                  <div
                    data-testid={`resize-handle-${header.id}`}
                    onPointerDown={(e) => handleStartResize(header, e)}
                    className="absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize select-none hover:bg-cyan-400/80 active:bg-cyan-500 z-50 flex items-center justify-end group"
                    title={`Redimensionar columna ${colDef.header} (${colDef.minWidth ?? 45}px - ${colDef.maxWidth ?? 500}px)`}
                  >
                    <div className="w-[1.5px] h-full bg-navy-700/60 group-hover:bg-cyan-300" />
                  </div>
                )}
              </th>
            );
          })}
        </tr>
      ))}
    </thead>
  );
});

// =========================================================================
// FILA DE DATOS MEMOIZADA
// =========================================================================
interface GridRowProps {
  virtualRow: { index: number; start: number; size: number };
  rowId: number;
  rowDisplayIndex: number;
  origRowIdx?: number;
  record: Record<string, any>;
  rowVersion: number;
  leafColumns: any[];
  activeColKey: string | null;
  rowAlerts?: Record<string, CellAlertInfo>;
  rowAlertsSig?: string;
  showFormulas?: boolean;
  onCellClick: (rowIdx: number, colKey: string, e: React.MouseEvent<HTMLTableCellElement>) => void;
  onCellDoubleClick: (rowIdx: number, colKey: string, e: React.MouseEvent<HTMLTableCellElement>) => void;
  onInsertRowBelow: (rowIdx: number) => void;
  onDeleteRow: (rowId: number) => void;
}

const GridRow = React.memo<GridRowProps>(({
  virtualRow,
  rowId,
  rowDisplayIndex,
  origRowIdx,
  record,
  leafColumns,
  activeColKey,
  rowAlerts,
  showFormulas = true,
  onCellClick,
  onCellDoubleClick,
  onInsertRowBelow,
  onDeleteRow
}) => {
  const isOdd = virtualRow.index % 2 === 1;

  return (
    <tr
      key={rowId}
      style={{ height: `${virtualRow.size}px` }}
      className={`geotech-table-row border-b border-navy-800/50 group transition-colors ${isOdd ? 'geotech-row-odd' : ''}`}
    >
      {leafColumns.map(col => {
        const colKey = col.id;
        const meta: any = col.columnDef.meta;
        const isStickyLeft = meta?.isStickyLeft;
        const isStickyRight = meta?.isStickyRight;
        const leftOffset = meta?.stickyOffset ?? 0;
        const rightOffset = meta?.stickyRightOffset ?? 0;
        const isActive = activeColKey === colKey;
        const colDef: GridColumnDef | undefined = meta?.gridDef;

        // 1. Columna de número de fila
        if (colKey === 'row_num') {
          return (
            <td
              key={colKey}
              style={{ left: `${leftOffset}px` }}
              className="sticky bg-navy-950 px-2 py-1.5 text-center text-[11px] font-mono text-slate-400 font-bold border-r-2 border-b border-navy-800 z-20 select-none"
            >
              {rowDisplayIndex + 1}
            </td>
          );
        }

        // 2. Columna de acciones
        if (colKey === 'acciones_col') {
          return (
            <td
              key={colKey}
              style={{ right: `${rightOffset}px` }}
              className="sticky bg-navy-950 px-2 py-1 text-center border-l-2 border-b border-navy-800 z-20 select-none"
            >
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={() => onInsertRowBelow(virtualRow.index)}
                  className="text-slate-400 hover:text-emerald-500 font-black text-sm px-1 transition-colors select-none"
                  title="Insertar fila abajo"
                >
                  +
                </button>
                <button
                  onClick={() => onDeleteRow(rowId)}
                  className="plt-btn-rose p-1 rounded border transition-colors select-none cursor-pointer"
                  title="Eliminar ensayo PLT"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </td>
          );
        }

        const rawVal = record[colKey];
        const displayVal = formatDisplayValue(rawVal, colDef);

        const isValidaCol = colKey === 'muestra_valida_longitud' || colKey === 'muestra_valida_ancho';
        let formattedDisplay: React.ReactNode = displayVal;
        let semanticCellCls = '';

        if (isValidaCol) {
          formattedDisplay = rawVal === 'SÍ' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-black bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 select-none">
              ✓ SÍ
            </span>
          ) : rawVal === 'NO' ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-black bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 select-none">
              ✗ NO
            </span>
          ) : (
            <span className="text-slate-400 font-semibold select-none">—</span>
          );
        } else if (colKey === 'litologia_1' || colKey === 'litologia_2' || colKey === 'litologia_3') {
          formattedDisplay = (
            <PltLithoBadge
              code={rawVal}
              proyecto={record.proyecto}
              fallbackCode={colKey === 'litologia_3' ? (record.litologia_2 || record.litologia_1) : record.litologia_1}
              grupo={record.tipo_litologico}
              size="xs"
            />
          );
        } else if (colKey === 'tipo_litologico') {
          formattedDisplay = <PltUnitBadge grupo={rawVal} size="xs" />;
        } else if (colKey === 'resistencia_isrm') {
          const code = rawVal ? String(rawVal) : '';
          if (code) {
            const badge = (ISRM_PALETTE[code] || ISRM_PALETTE['Sin clase']).badge;
            formattedDisplay = (
              <span className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${badge}`}>
                {code}
              </span>
            );
          }
        } else if (colKey === 'tipo_fractura' && rawVal) {
          const rot = String(rawVal).trim().toUpperCase();
          const cls =
            rot === 'M'
              ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : rot === 'E'
              ? 'border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300'
              : 'border-violet-500/35 bg-violet-500/15 text-violet-700 dark:text-violet-300';
          formattedDisplay = (
            <span className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${cls}`}>
              {rawVal}
            </span>
          );
        } else if (colKey === 'codigo_muestra') {
          semanticCellCls = 'font-mono font-bold text-violet-700 dark:text-violet-300';
        } else if (colKey === 'is_50') {
          semanticCellCls = 'font-mono font-bold text-sky-700 dark:text-sky-300';
        } else if (colKey === 'ucs') {
          semanticCellCls = 'font-mono font-black text-amber-700 dark:text-amber-300';
        } else if (colKey === 'fuerza_p') {
          semanticCellCls = 'font-mono font-bold text-rose-700 dark:text-rose-300';
        } else if (colKey === 'factor_conversion_k') {
          semanticCellCls = 'font-mono font-bold text-amber-700 dark:text-amber-300';
        }

        let stickyClasses = '';
        let stickyStyle: React.CSSProperties = {};
        if (isStickyLeft) {
          stickyClasses = 'sticky z-10 bg-navy-950 border-r-2 border-navy-800 font-bold';
          stickyStyle = { left: `${leftOffset}px` };
        } else if (isStickyRight) {
          stickyClasses = 'sticky z-10 bg-navy-950 border-l-2 border-navy-800 text-slate-200';
          stickyStyle = { right: `${rightOffset}px` };
        }

        const isReadOnly = colDef?.type === 'readonly';
        const activeRing = isActive
          ? isReadOnly
            ? 'plt-grid-cell-active-readonly'
            : 'plt-grid-cell-active'
          : '';

        const lockedClasses = isReadOnly
          ? 'text-slate-400 cursor-default select-none'
          : 'cursor-cell text-slate-100 font-semibold';

        const cellAlert = rowAlerts?.[colKey];
        let alertClasses = '';
        if (cellAlert?.severity === 'CRITICA') {
          alertClasses = 'plt-grid-alert-critica';
        } else if (cellAlert?.severity === 'VACIO') {
          alertClasses = 'plt-grid-alert-vacio';
        } else if (cellAlert?.severity === 'ADVERTENCIA') {
          alertClasses = 'plt-grid-alert-warn';
        }

        const formulaConfig = getPltFormulaConfig(colKey, record, rawVal);
        const hasActiveFormula = Boolean(formulaConfig && showFormulas);

        let cellTitle: string | undefined = undefined;
        if (cellAlert) {
          cellTitle = cellAlert.messages.join('\n');
        } else if (!hasActiveFormula) {
          if (colDef?.hint) {
            cellTitle = colDef.hint;
          } else if (rawVal !== null && rawVal !== undefined && rawVal !== '') {
            cellTitle = String(rawVal);
          }
        }

        return (
          <td
            key={colKey}
            id={origRowIdx !== undefined ? `plt-${colKey}-${origRowIdx}` : undefined}
            tabIndex={origRowIdx !== undefined ? -1 : undefined}
            title={cellTitle}
            data-testid={`cell-${virtualRow.index}-${colKey}`}
            data-col-key={colKey}
            data-row-idx={virtualRow.index}
            onClick={(e) => onCellClick(virtualRow.index, colKey, e)}
            onDoubleClick={(e) => onCellDoubleClick(virtualRow.index, colKey, e)}
            style={stickyStyle}
            className={`px-2 py-1.5 text-center truncate border-r border-b border-navy-800/60 select-none relative ${stickyClasses} ${lockedClasses} ${semanticCellCls} ${alertClasses} ${activeRing}`}
          >
            {hasActiveFormula && formulaConfig ? (
              <FormulaTooltipTrigger
                formulaId={formulaConfig.formulaId}
                params={formulaConfig.params}
                position="top"
                enabled={showFormulas}
                className="w-full h-full flex items-center justify-center cursor-help"
              >
                {formattedDisplay}
              </FormulaTooltipTrigger>
            ) : (
              formattedDisplay
            )}
          </td>
        );
      })}
    </tr>
  );
}, (prev, next) => {
  return (
    prev.rowId === next.rowId &&
    prev.rowDisplayIndex === next.rowDisplayIndex &&
    prev.origRowIdx === next.origRowIdx &&
    prev.virtualRow.index === next.virtualRow.index &&
    prev.virtualRow.start === next.virtualRow.start &&
    prev.rowVersion === next.rowVersion &&
    prev.activeColKey === next.activeColKey &&
    prev.rowAlertsSig === next.rowAlertsSig &&
    prev.showFormulas === next.showFormulas &&
    prev.leafColumns === next.leafColumns
  );
});

// =========================================================================
// COMPONENTE PRINCIPAL VIRTUALIZED GRID
// =========================================================================
export const VirtualizedGrid: React.FC<VirtualizedGridProps> = ({
  initialRecords,
  rowKey = 'id',
  height = '520px',
  pinnedConfig,
  onColumnResize,
  onDeleteRow,
  onChange,
  defaultPageSize = 50,
  isLoading = false,
  alertsByRowId,
  rowIndexById,
  showFormulas = true
}) => {
  const rowIds = useGridStore(s => s.rowIds);
  const rowVersions = useGridStore(s => s.rowVersions);
  const activeCell = useGridStore(s => s.activeCell);
  const editingCell = useGridStore(s => s.editingCell);
  const isEditing = editingCell !== null;
  const setInitialRecords = useGridStore(s => s.setInitialRecords);
  const getRowById = useGridStore(s => s.getRowById);
  const getAllRecords = useGridStore(s => s.getAllRecords);
  const setActiveCell = useGridStore(s => s.setActiveCell);
  const startEditing = useGridStore(s => s.startEditing);
  const cancelEditing = useGridStore(s => s.cancelEditing);
  const commitEditing = useGridStore(s => s.commitEditing);
  const insertRowBelow = useGridStore(s => s.insertRowBelow);
  const deleteRowStore = useGridStore(s => s.deleteRow);
  const dataVersion = useGridStore(s => s.dataVersion);
  const qaqcAlertsByRowId = useGridStore(s => s.qaqcAlertsByRowId);

  const containerRef = useRef<HTMLDivElement>(null);

  // Estados locales de ancho de columnas y editor flotante
  const [colWidths, setColWidths] = useState<Record<string, number>>({});
  const [editorPos, setEditorPos] = useState<FloatingEditorPosition | null>(null);

  // Estado de Paginación configurable (50 por defecto, opciones 50, 100, 250)
  const [pageSize, setPageSize] = useState<number>(defaultPageSize);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Carga inicial y reactiva
  const prevKeyRef = useRef<string>('');
  useEffect(() => {
    if (!initialRecords) return;
    const len = initialRecords.length;
    const firstId = len > 0 ? initialRecords[0]?.[rowKey] : '';
    const lastId = len > 0 ? initialRecords[len - 1]?.[rowKey] : '';
    const syncKey = `${len}:${firstId}:${lastId}`;

    if (prevKeyRef.current !== syncKey) {
      prevKeyRef.current = syncKey;
      setInitialRecords(initialRecords, rowKey);
      setCurrentPage(1);
    }
  }, [initialRecords, rowKey, setInitialRecords]);

  // Notificar cambios al componente padre (PltEnsayosView / App.tsx)
  const prevVerRef = useRef<number>(dataVersion);
  useEffect(() => {
    if (dataVersion !== prevVerRef.current) {
      prevVerRef.current = dataVersion;
      if (onChange) {
        onChange(getAllRecords());
      }
    }
  }, [dataVersion, onChange, getAllRecords]);

  // Definición de columnas
  const gridColumns = useMemo(() => getPltGridColumns(), []);

  // Filas paginadas activas
  const totalRecords = rowIds.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const validPage = Math.min(currentPage, totalPages);

  const paginatedRowIds = useMemo(() => {
    const start = (validPage - 1) * pageSize;
    return rowIds.slice(start, start + pageSize);
  }, [rowIds, validPage, pageSize]);

  // Construir columnas de TanStack Table agrupadas con sticky offsets
  const tanstackColumns = useMemo<ColumnDef<any, any>[]>(() => {
    const groupsMap = new Map<string, GridColumnDef[]>();
    for (const col of gridColumns) {
      const g = col.group || 'General';
      if (!groupsMap.has(g)) groupsMap.set(g, []);
      groupsMap.get(g)!.push(col);
    }

    const rightPinnedCols = gridColumns.filter(c => (pinnedConfig?.[c.id] ?? c.pinned) === 'right');
    const rightOffsets: Record<string, number> = {};
    let rightAcc = 0;
    for (let i = rightPinnedCols.length - 1; i >= 0; i--) {
      const col = rightPinnedCols[i];
      rightOffsets[col.id] = rightAcc;
      rightAcc += (colWidths[col.id] || col.defaultWidth);
    }

    let leftAccumulator = 0;
    const result: ColumnDef<any, any>[] = [];

    for (const [groupTitle, cols] of groupsMap.entries()) {
      let groupLeftStart = leftAccumulator;
      let groupRightOffsetMin = Infinity;

      const childCols: ColumnDef<any, any>[] = cols.map(c => {
        const width = colWidths[c.id] || c.defaultWidth;
        const pinSetting = pinnedConfig?.[c.id] ?? c.pinned;
        const isStickyLeft = pinSetting === 'left';
        const isStickyRight = pinSetting === 'right';

        let offset = 0;
        let rightOffset = 0;
        if (isStickyLeft) {
          offset = leftAccumulator;
          leftAccumulator += width;
        } else if (isStickyRight) {
          rightOffset = rightOffsets[c.id] ?? 0;
          if (rightOffset < groupRightOffsetMin) groupRightOffsetMin = rightOffset;
        }

        return {
          id: c.id,
          accessorKey: c.accessorKey,
          header: c.header,
          size: width,
          meta: {
            gridDef: c,
            pinned: pinSetting,
            stickyOffset: offset,
            stickyRightOffset: rightOffset,
            isStickyLeft,
            isStickyRight
          }
        };
      });

      const allStickyLeft = childCols.length > 0 && childCols.every(c => (c.meta as any)?.isStickyLeft);
      const allStickyRight = childCols.length > 0 && childCols.every(c => (c.meta as any)?.isStickyRight);

      result.push({
        id: `group_${groupTitle}`,
        header: groupTitle,
        columns: childCols,
        meta: {
          isGroup: true,
          isStickyLeft: allStickyLeft,
          isStickyRight: allStickyRight,
          stickyOffset: allStickyLeft ? groupLeftStart : undefined,
          stickyRightOffset: allStickyRight ? (groupRightOffsetMin === Infinity ? 0 : groupRightOffsetMin) : undefined,
          groupTitle,
          groupBg: cols[0]?.groupBg
        }
      });
    }

    return result;
  }, [gridColumns, colWidths, pinnedConfig]);

  const table = useReactTable({
    data: EMPTY_DATA,
    columns: tanstackColumns,
    getCoreRowModel: getCoreRowModel()
  });

  const leafColumns = useMemo(() => table.getAllLeafColumns(), [table]);

  // Virtualizador de filas sobre paginatedRowIds
  const rowVirtualizer = useVirtualizer({
    count: paginatedRowIds.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 36,
    overscan: 8
  });

  const virtualRows = rowVirtualizer.getVirtualItems();
  const totalVirtualSize = rowVirtualizer.getTotalSize();
  const virtualPaddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const virtualPaddingBottom = virtualRows.length > 0
    ? totalVirtualSize - virtualRows[virtualRows.length - 1].end
    : 0;

  const handleResizeCommit = useCallback((colId: string, newWidth: number) => {
    setColWidths(prev => ({ ...prev, [colId]: newWidth }));
    onColumnResize?.(colId, newWidth);
  }, [onColumnResize]);

  const ensureCellHorizontallyVisible = useCallback((cellEl: HTMLElement | null) => {
    const container = containerRef.current;
    if (!container || !cellEl) return;

    let leftStickyWidth = 0;
    let rightStickyWidth = 0;
    for (const col of leafColumns) {
      const meta: any = col.columnDef.meta;
      const w = colWidths[col.id] || col.getSize();
      if (meta?.isStickyLeft) leftStickyWidth += w;
      else if (meta?.isStickyRight) rightStickyWidth += w;
    }

    const cRect = container.getBoundingClientRect();
    const cellRect = cellEl.getBoundingClientRect();
    const minLeft = cRect.left + leftStickyWidth + 4;
    const maxRight = cRect.right - rightStickyWidth - 4;

    if (cellRect.left < minLeft) {
      container.scrollLeft -= (minLeft - cellRect.left);
    } else if (cellRect.right > maxRight) {
      container.scrollLeft += (cellRect.right - maxRight);
    }
  }, [leafColumns, colWidths]);

  const moveActiveCell = useCallback((nextRowIdx: number, nextColKey: string) => {
    if (nextRowIdx < 0 || nextRowIdx >= paginatedRowIds.length) return;
    const rowId = paginatedRowIds[nextRowIdx];
    if (rowId === undefined) return;
    setActiveCell({ rowIdx: nextRowIdx, colKey: nextColKey, rowId });
    rowVirtualizer.scrollToIndex(nextRowIdx, { align: 'auto' });

    requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      const cellEl = container.querySelector(
        `[data-testid="cell-${nextRowIdx}-${nextColKey}"]`
      ) as HTMLElement | null;
      if (cellEl) ensureCellHorizontallyVisible(cellEl);
    });
  }, [paginatedRowIds, setActiveCell, rowVirtualizer, ensureCellHorizontallyVisible]);

  // Editor flotante
  const openEditorForCell = useCallback((rowIdx: number, colKey: string) => {
    const colDef = gridColumns.find(c => c.id === colKey);
    if (!colDef || colDef.editor === 'none' || colDef.type === 'readonly') return;

    const rowId = paginatedRowIds[rowIdx];
    if (rowId === undefined) return;
    const rec = getRowById(rowId);
    if (!rec) return;

    rowVirtualizer.scrollToIndex(rowIdx, { align: 'auto' });

    const tryMeasureAndOpen = (attemptsLeft: number) => {
      const container = containerRef.current;
      if (!container) return;
      const cellEl = container.querySelector(
        `[data-testid="cell-${rowIdx}-${colKey}"]`
      ) as HTMLElement | null;

      if (cellEl) {
        ensureCellHorizontallyVisible(cellEl);
        const cRect = container.getBoundingClientRect();
        const cellRect = cellEl.getBoundingClientRect();

        setEditorPos({
          top: cellRect.top - cRect.top + container.scrollTop,
          left: cellRect.left - cRect.left + container.scrollLeft,
          width: cellRect.width,
          height: cellRect.height
        });
        startEditing({ rowIdx, colKey, rowId });
        return;
      }

      if (attemptsLeft > 0) {
        requestAnimationFrame(() => tryMeasureAndOpen(attemptsLeft - 1));
      } else {
        startEditing({ rowIdx, colKey, rowId });
      }
    };

    tryMeasureAndOpen(3);
  }, [paginatedRowIds, gridColumns, getRowById, startEditing, rowVirtualizer, ensureCellHorizontallyVisible]);

  const handleCellClick = useCallback((rowIdx: number, colKey: string) => {
    const rowId = paginatedRowIds[rowIdx];
    if (rowId === undefined) return;
    if (isEditing) {
      commitEditing();
      setEditorPos(null);
    }
    setActiveCell({ rowIdx, colKey, rowId });
    requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      container.focus({ preventScroll: true });
      const cellEl = container.querySelector(
        `[data-testid="cell-${rowIdx}-${colKey}"]`
      ) as HTMLElement | null;
      if (cellEl) ensureCellHorizontallyVisible(cellEl);
    });
  }, [paginatedRowIds, isEditing, commitEditing, setActiveCell, ensureCellHorizontallyVisible]);

  const handleCellDoubleClick = useCallback((rowIdx: number, colKey: string) => {
    openEditorForCell(rowIdx, colKey);
  }, [openEditorForCell]);

  // Enfoque programático desde alertas QA/QC o ValidationPanel
  useEffect(() => {
    const handleFocusPltEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<{ fieldId?: string; rowIndex?: number; colKey?: string; openEditor?: boolean }>).detail;
      if (!detail) return;
      const targetOrigIdx = typeof detail.rowIndex === 'number' ? detail.rowIndex : 0;
      const targetColKey = detail.colKey || 'espesor_d';

      let globalIdx = -1;
      if (rowIndexById) {
        globalIdx = rowIds.findIndex((id) => rowIndexById.get(id) === targetOrigIdx);
      }
      if (globalIdx === -1 && targetOrigIdx >= 0 && targetOrigIdx < rowIds.length) {
        globalIdx = targetOrigIdx;
      }
      if (globalIdx === -1) return;

      const targetPage = Math.floor(globalIdx / pageSize) + 1;
      const localRowIdx = globalIdx % pageSize;
      const targetRowId = rowIds[globalIdx];

      if (targetPage !== validPage) {
        setCurrentPage(targetPage);
      }

      const executeFocus = (attemptsLeft: number) => {
        const container = containerRef.current;
        if (!container) return;
        container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        setActiveCell({ rowIdx: localRowIdx, colKey: targetColKey, rowId: targetRowId });
        rowVirtualizer.scrollToIndex(localRowIdx, { align: 'center' });

        requestAnimationFrame(() => {
          const cellEl = container.querySelector(
            `[data-testid="cell-${localRowIdx}-${targetColKey}"]`
          ) as HTMLElement | null;
          if (cellEl) {
            ensureCellHorizontallyVisible(cellEl);
            container.focus({ preventScroll: true });
            cellEl.classList.add('plt-focus-pulse');
            setTimeout(() => cellEl.classList.remove('plt-focus-pulse'), 1800);
            if (detail.openEditor !== false) {
              openEditorForCell(localRowIdx, targetColKey);
            }
            return;
          }
          if (attemptsLeft > 0) {
            setTimeout(() => executeFocus(attemptsLeft - 1), 40);
          }
        });
      };

      requestAnimationFrame(() => executeFocus(6));
    };

    window.addEventListener('gema:focus-plt-field', handleFocusPltEvent);
    return () => window.removeEventListener('gema:focus-plt-field', handleFocusPltEvent);
  }, [rowIds, rowIndexById, pageSize, validPage, setActiveCell, rowVirtualizer, ensureCellHorizontallyVisible, openEditorForCell]);

  // Navegación por teclado (Flechas y Tab/Shift+Tab)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!activeCell) return;
    const { rowIdx, colKey } = activeCell;
    const colIdx = leafColumns.findIndex(c => c.id === colKey);

    if (isEditing) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (rowIdx < paginatedRowIds.length - 1) {
        moveActiveCell(rowIdx + 1, colKey);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (rowIdx > 0) {
        moveActiveCell(rowIdx - 1, colKey);
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (colIdx < leafColumns.length - 1) {
        moveActiveCell(rowIdx, leafColumns[colIdx + 1].id);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (colIdx > 0) {
        moveActiveCell(rowIdx, leafColumns[colIdx - 1].id);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const dir = e.shiftKey ? -1 : 1;
      const nextIdx = colIdx + dir;
      if (nextIdx >= 0 && nextIdx < leafColumns.length) {
        moveActiveCell(rowIdx, leafColumns[nextIdx].id);
      } else if (dir === 1 && rowIdx < paginatedRowIds.length - 1) {
        moveActiveCell(rowIdx + 1, leafColumns[1].id);
      } else if (dir === -1 && rowIdx > 0) {
        moveActiveCell(rowIdx - 1, leafColumns[leafColumns.length - 2].id);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      openEditorForCell(rowIdx, colKey);
    }
  };

  const handleNavigateNext = useCallback((direction: 'down' | 'right' | 'up' | 'left') => {
    if (!activeCell) return;
    const { rowIdx, colKey } = activeCell;
    const colIdx = leafColumns.findIndex(c => c.id === colKey);

    if (direction === 'down' && rowIdx < paginatedRowIds.length - 1) {
      moveActiveCell(rowIdx + 1, colKey);
    } else if (direction === 'up' && rowIdx > 0) {
      moveActiveCell(rowIdx - 1, colKey);
    } else if (direction === 'right') {
      if (colIdx < leafColumns.length - 1) {
        moveActiveCell(rowIdx, leafColumns[colIdx + 1].id);
      } else if (rowIdx < paginatedRowIds.length - 1) {
        moveActiveCell(rowIdx + 1, leafColumns[1].id);
      }
    } else if (direction === 'left') {
      if (colIdx > 0) {
        moveActiveCell(rowIdx, leafColumns[colIdx - 1].id);
      }
    }
  }, [activeCell, leafColumns, paginatedRowIds, moveActiveCell]);

  const handleInsertRow = useCallback((rowIdx: number) => {
    const actualGlobalIdx = (validPage - 1) * pageSize + rowIdx;
    insertRowBelow(actualGlobalIdx);
  }, [validPage, pageSize, insertRowBelow]);

  const handleDeleteRow = useCallback((rowId: number) => {
    if (confirm('¿Estás seguro de que deseas eliminar este registro de ensayo PLT?')) {
      if (onDeleteRow) onDeleteRow(rowId);
      deleteRowStore(rowId);
    }
  }, [onDeleteRow, deleteRowStore]);

  const activeColumnDef = editingCell ? gridColumns.find(c => c.id === editingCell.colKey) : undefined;
  const headerGroups = useMemo(() => table.getHeaderGroups(), [table]);

  return (
    <div className="plt-grid-shell relative w-full border rounded-xl overflow-hidden font-sans shadow-2xl flex flex-col">
      <div
        ref={containerRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        style={{ height, overflow: 'auto', position: 'relative' }}
        className="w-full focus:outline-none scrollbar-thin scrollbar-thumb-navy-700 scrollbar-track-navy-950"
      >
        <table className="border-collapse text-xs select-none" style={{ tableLayout: 'fixed', width: 'max-content' }}>
          <colgroup>
            {leafColumns.map(col => (
              <col
                key={col.id}
                id={`plt-col-${col.id}`}
                style={{ width: `${colWidths[col.id] || col.getSize()}px` }}
              />
            ))}
          </colgroup>

          <GridHeader
            headerGroups={headerGroups}
            colWidths={colWidths}
            onResizeCommit={handleResizeCommit}
          />

          <tbody>
            {virtualPaddingTop > 0 && (
              <tr style={{ height: `${virtualPaddingTop}px` }}>
                <td colSpan={leafColumns.length} style={{ height: `${virtualPaddingTop}px`, padding: 0, border: 0 }} />
              </tr>
            )}

            {virtualRows.map(virtualRow => {
              const rowId = paginatedRowIds[virtualRow.index];
              const rec = rowId !== undefined ? getRowById(rowId) : undefined;
              if (!rec) return null;

              const activeColKey = activeCell?.rowIdx === virtualRow.index ? activeCell.colKey : null;
              const rowVersion = rowVersions.get(rowId) || 1;
              const extRowAlerts = alertsByRowId?.get(rowId);
              const storeAlerts = qaqcAlertsByRowId.get(rowId) || [];
              let mergedRowAlerts: Record<string, CellAlertInfo> | undefined = extRowAlerts;

              if (storeAlerts.length > 0) {
                const rank: Record<'CRITICA' | 'VACIO' | 'ADVERTENCIA', number> = {
                  CRITICA: 3,
                  VACIO: 2,
                  ADVERTENCIA: 1,
                };
                mergedRowAlerts = extRowAlerts ? { ...extRowAlerts } : {};
                for (const sa of storeAlerts) {
                  const sev: 'CRITICA' | 'ADVERTENCIA' = sa.type === 'CRÍTICO' ? 'CRITICA' : 'ADVERTENCIA';
                  const cur = mergedRowAlerts[sa.field];
                  if (!cur) {
                    mergedRowAlerts[sa.field] = { severity: sev, messages: [sa.message] };
                  } else {
                    const nextSev = rank[sev] > rank[cur.severity] ? sev : cur.severity;
                    const msgs = cur.messages.includes(sa.message) ? cur.messages : [...cur.messages, sa.message];
                    mergedRowAlerts[sa.field] = { severity: nextSev, messages: msgs };
                  }
                }
              }

              const rowAlertsSig = mergedRowAlerts
                ? Object.entries(mergedRowAlerts)
                    .map(([k, v]) => `${k}:${v.severity}:${v.messages.length}`)
                    .sort()
                    .join('|')
                : '';

              const actualGlobalIdx = (validPage - 1) * pageSize + virtualRow.index;
              const origRowIdx = rowIndexById ? rowIndexById.get(rowId) : actualGlobalIdx;

              return (
                <GridRow
                  key={rowId}
                  virtualRow={virtualRow}
                  rowId={rowId}
                  rowDisplayIndex={actualGlobalIdx}
                  origRowIdx={origRowIdx}
                  record={rec}
                  rowVersion={rowVersion}
                  leafColumns={leafColumns}
                  activeColKey={activeColKey}
                  rowAlerts={mergedRowAlerts}
                  rowAlertsSig={rowAlertsSig}
                  showFormulas={showFormulas}
                  onCellClick={handleCellClick}
                  onCellDoubleClick={handleCellDoubleClick}
                  onInsertRowBelow={handleInsertRow}
                  onDeleteRow={handleDeleteRow}
                />
              );
            })}

            {virtualPaddingBottom > 0 && (
              <tr style={{ height: `${virtualPaddingBottom}px` }}>
                <td colSpan={leafColumns.length} style={{ height: `${virtualPaddingBottom}px`, padding: 0, border: 0 }} />
              </tr>
            )}

            {paginatedRowIds.length === 0 && (
              <tr>
                <td
                  colSpan={leafColumns.length}
                  className="py-16 text-center text-slate-400 italic bg-navy-950 border-b border-navy-800 text-xs font-semibold select-none"
                >
                  No se registran ensayos PLT para los filtros aplicados.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Editor Flotante Único */}
        {isEditing && editorPos && activeColumnDef && (
          <FloatingEditor
            position={editorPos}
            column={activeColumnDef}
            onCommit={() => {
              commitEditing();
              setEditorPos(null);
            }}
            onCancel={() => {
              cancelEditing();
              setEditorPos(null);
            }}
            onNavigateNext={handleNavigateNext}
          />
        )}
      </div>

      {/* Barra de Paginación Rápida: 50 por defecto, 100, 250 */}
      <div
        data-testid="grid-pagination-bar"
        className="flex flex-wrap items-center justify-between px-4 py-2.5 bg-navy-950/95 border-t border-navy-800 text-xs text-slate-400 gap-3 select-none"
      >
        <div className="flex items-center gap-3">
          <span>
            Página <span className="font-bold text-slate-200">{validPage}</span> de{' '}
            <span className="font-bold text-slate-200">{totalPages}</span>
            <span className="text-slate-500 ml-1.5 font-mono">
              ({totalRecords.toLocaleString()} registros totales)
            </span>
          </span>

          <div className="flex items-center gap-1.5 pl-3 border-l border-navy-800">
            <span className="text-slate-500 text-[11px]">Mostrar:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-navy-900 border border-navy-800 rounded px-2 py-0.5 text-xs text-slate-300 outline-none cursor-pointer hover:border-navy-700"
            >
              <option value={50}>50 filas</option>
              <option value={100}>100 filas</option>
              <option value={250}>250 filas</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={validPage <= 1 || isLoading}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-navy-800 bg-navy-900 text-slate-300 hover:bg-navy-800 hover:text-slate-100 transition-all disabled:opacity-30 disabled:pointer-events-none font-semibold text-xs"
          >
            <ChevronLeft size={13} />
            <span>Anterior</span>
          </button>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={validPage >= totalPages || isLoading}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-navy-800 bg-navy-900 text-slate-300 hover:bg-navy-800 hover:text-slate-100 transition-all disabled:opacity-30 disabled:pointer-events-none font-semibold text-xs"
          >
            <span>Siguiente</span>
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};

