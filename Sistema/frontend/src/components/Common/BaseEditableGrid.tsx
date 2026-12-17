import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { FloatingEditor, type CommitResult } from './grid/FloatingEditor';
import {
  buildCellAlertIndex,
  computeStickyLayout,
  formatDefaultCellValue,
  resolveColumnWidthPx,
  type NavigationDirection,
  type StickyOffsets,
} from './grid/gridUtils';
import { useGridKeyboard } from './grid/useGridKeyboard';
import {
  FOCUS_GRID_CELL_EVENT,
  type CellCoordinate,
  type FloatingEditorPosition,
  type FocusCellEventDetail,
  type GridColumn,
  type ValidationAlert,
} from './grid/types';

export type { GridColumn } from './grid/types';

interface BaseEditableGridProps<T> {
  data: T[];
  columns: GridColumn<T>[];
  selectedRowIndex: number | null;
  onSelectRow: (index: number) => void;
  onCellChange: (index: number, field: keyof T, value: unknown) => void;
  alerts: ValidationAlert[];
  idPrefix: string;
  onAddRow?: () => void;
  onDeleteRow?: (index: number) => void;
  getRowKey: (row: T, index: number) => string | number;
  editableFields: (keyof T)[];
  darkMode?: boolean;
  minWidth?: string;
  emptyMessage?: string;
  getAlertRowIndex?: (row: T, displayIndex: number) => number;
}

const ROW_HEIGHT_PX = 36;

function getHeaderStyle<T>(
  col: GridColumn<T>,
  widthPx: number,
  stickyLayout: StickyOffsets
): React.CSSProperties {
  const k = String(col.key);
  const isStickyLeft = k in stickyLayout.leftByCol;
  const isStickyRight = k in stickyLayout.rightByCol;

  const style: React.CSSProperties = {
    width: `${widthPx}px`,
    minWidth: `${widthPx}px`,
    maxWidth: `${widthPx}px`,
    position: 'sticky',
    top: 0,
    backgroundColor: 'rgb(var(--navy-900))',
    zIndex: isStickyLeft || isStickyRight ? 40 : 25,
    boxShadow:
      'inset -1px 0 0 0 var(--grid-cell-border), inset 0 -1px 0 0 var(--grid-sticky-border)',
  };

  if (isStickyLeft) {
    style.left = stickyLayout.leftByCol[k];
    style.boxShadow =
      'inset -1px 0 0 0 var(--grid-sticky-border), inset 0 -1px 0 0 var(--grid-sticky-border), 2px 0 6px -2px rgba(0, 0, 0, 0.35)';
  } else if (isStickyRight) {
    style.right = stickyLayout.rightByCol[k];
    style.boxShadow =
      'inset 1px 0 0 0 var(--grid-sticky-border), inset 0 -1px 0 0 var(--grid-sticky-border), -2px 0 6px -2px rgba(0, 0, 0, 0.35)';
  }

  return style;
}

function getCellTdStyle<T>(
  col: GridColumn<T>,
  row: T,
  rowIndex: number,
  stickyLayout: StickyOffsets,
  isRowSelected: boolean,
  isActiveCell: boolean,
  darkMode: boolean,
  cellAlert?: ValidationAlert
): React.CSSProperties {
  const k = String(col.key);
  const isStickyLeft = k in stickyLayout.leftByCol;
  const isStickyRight = k in stickyLayout.rightByCol;
  const isStickyAny = isStickyLeft || isStickyRight;

  const style: React.CSSProperties = {};
  let borderShadow =
    'inset -1px 0 0 0 var(--grid-cell-border), inset 0 -1px 0 0 var(--grid-cell-border)';

  if (isStickyLeft) {
    borderShadow =
      'inset -1px 0 0 0 var(--grid-sticky-border), inset 0 -1px 0 0 var(--grid-cell-border), 1px 0 0 0 var(--grid-sticky-border)';
    style.position = 'sticky';
    style.left = stickyLayout.leftByCol[k];
    style.zIndex = isActiveCell ? 15 : 10;
  } else if (isStickyRight) {
    borderShadow =
      'inset 1px 0 0 0 var(--grid-sticky-border), inset 0 -1px 0 0 var(--grid-cell-border), -1px 0 0 0 var(--grid-sticky-border)';
    style.position = 'sticky';
    style.right = stickyLayout.rightByCol[k];
    style.zIndex = isActiveCell ? 15 : 10;
  }

  const customCellStyle = col.getCellStyle ? col.getCellStyle(row, rowIndex) : undefined;
  let baseBg: string | undefined;
  if (customCellStyle?.backgroundColor) {
    baseBg = isStickyAny
      ? `linear-gradient(${customCellStyle.backgroundColor}, ${customCellStyle.backgroundColor}), rgb(var(--navy-950))`
      : customCellStyle.backgroundColor;
  } else if (isStickyAny) {
    baseBg = 'rgb(var(--navy-950))';
  }

  if (customCellStyle?.color) {
    style.color = customCellStyle.color;
  }

  if (isRowSelected && !customCellStyle?.backgroundColor) {
    baseBg = baseBg
      ? `linear-gradient(rgba(148, 163, 184, 0.08), rgba(148, 163, 184, 0.08)), ${baseBg}`
      : 'rgba(148, 163, 184, 0.05)';
  }

  if (cellAlert) {
    const t = String(cellAlert.type || '').toUpperCase();
    const isCritical = t === 'CRITICA' || t === 'CRITICAL' || t === 'ALERTA';
    const isVacio = t === 'VACIO';
    const alertColor = isCritical
      ? 'rgba(239, 68, 68, 0.85)'
      : isVacio
      ? 'rgba(168, 85, 247, 0.80)'
      : 'rgba(245, 158, 11, 0.78)';
    const alertBg = isCritical
      ? 'rgba(239, 68, 68, 0.14)'
      : isVacio
      ? 'rgba(168, 85, 247, 0.13)'
      : 'rgba(245, 158, 11, 0.12)';
    style.boxShadow = `inset 0 0 0 2px ${alertColor}, ${borderShadow}`;
    style.background = baseBg ? `linear-gradient(${alertBg}, ${alertBg}), ${baseBg}` : alertBg;
  } else {
    if (baseBg) style.background = baseBg;
    style.boxShadow = borderShadow;
  }

  if (isActiveCell) {
    const focusRing = darkMode ? 'rgb(34, 211, 238)' : 'rgb(8, 145, 178)';
    style.boxShadow = `inset 0 0 0 2px ${focusRing}, ${borderShadow}`;
  }

  return style;
}

interface GridHeaderProps<T> {
  columns: GridColumn<T>[];
  colWidths: Record<string, number>;
  stickyLayout: StickyOffsets;
  idPrefix: string;
  onResizeCommit: (colKey: string, newWidth: number) => void;
}

const GridHeaderInner = <T,>({
  columns,
  colWidths,
  stickyLayout,
  idPrefix,
  onResizeCommit,
}: GridHeaderProps<T>) => {
  const handleStartResize = useCallback(
    (col: GridColumn<T>, e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();

      const colKey = String(col.key);
      const minW = col.minWidth ?? 48;
      const maxW = col.maxWidth ?? 600;
      const startX = e.clientX;
      const startWidth = resolveColumnWidthPx(col, colWidths);

      const handleEl = e.currentTarget;
      try {
        handleEl.setPointerCapture(e.pointerId);
      } catch {
        // fallback cuando no soporta pointer capture
      }

      const colEl = document.getElementById(`grid-col-${idPrefix}-${colKey}`);
      const thEl = handleEl.closest('th') as HTMLElement | null;
      let nextWidth = startWidth;

      const onPointerMove = (moveEvt: PointerEvent) => {
        const delta = moveEvt.clientX - startX;
        nextWidth = Math.max(minW, Math.min(maxW, Math.round(startWidth + delta)));
        if (colEl) colEl.style.width = `${nextWidth}px`;
        if (thEl) {
          thEl.style.width = `${nextWidth}px`;
          thEl.style.minWidth = `${nextWidth}px`;
          thEl.style.maxWidth = `${nextWidth}px`;
        }
      };

      const onPointerUp = (upEvt: PointerEvent) => {
        handleEl.removeEventListener('pointermove', onPointerMove);
        handleEl.removeEventListener('pointerup', onPointerUp);
        try {
          handleEl.releasePointerCapture(upEvt.pointerId);
        } catch {
          // noop
        }
        onResizeCommit(colKey, nextWidth);
      };

      handleEl.addEventListener('pointermove', onPointerMove);
      handleEl.addEventListener('pointerup', onPointerUp);
    },
    [colWidths, idPrefix, onResizeCommit]
  );

  return (
    <thead className="sticky top-0 z-30 font-bold uppercase tracking-wider text-center select-none text-xs">
      <tr>
        {columns.map((col) => {
          const colKey = String(col.key);
          const widthPx = resolveColumnWidthPx(col, colWidths);
          return (
            <th
              key={colKey}
              data-col-id={colKey}
              className={`relative align-middle ${col.headerBgClass || 'th-grid-neutral'}`}
              style={getHeaderStyle(col, widthPx, stickyLayout)}
            >
              <div className="px-1.5 py-1.5 min-h-[54px] flex items-center justify-center text-center leading-tight whitespace-normal break-words">
                {col.label}
              </div>

              {colKey !== 'accion' && (
                <div
                  onPointerDown={(e) => handleStartResize(col, e)}
                  className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-cyan-500/60 bg-navy-800/30 z-40 transition-colors"
                  title="Arrastrar para ajustar ancho"
                />
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );
};

const GridHeader = memo(GridHeaderInner) as typeof GridHeaderInner;

interface GridRowProps<T> {
  row: T;
  rowIndex: number;
  columns: GridColumn<T>[];
  stickyLayout: StickyOffsets;
  isRowSelected: boolean;
  activeColKey: string | null;
  rowAlertMap?: Map<string, ValidationAlert>;
  alertRowIndex: number;
  idPrefix: string;
  darkMode: boolean;
  onCellClick: (rowIdx: number, colKey: string) => void;
  onCellDoubleClick: (rowIdx: number, colKey: string) => void;
}

function GridRowInner<T>({
  row,
  rowIndex,
  columns,
  stickyLayout,
  isRowSelected,
  activeColKey,
  rowAlertMap,
  alertRowIndex,
  idPrefix,
  darkMode,
  onCellClick,
  onCellDoubleClick,
}: GridRowProps<T>) {
  return (
    <tr
      data-row-index={rowIndex}
      style={{ height: `${ROW_HEIGHT_PX}px` }}
      className={`geotech-table-row border-b border-navy-900/60 text-slate-100 font-medium group ${
        isRowSelected ? 'geotech-row-selected' : ''
      }`}
    >
      {columns.map((col) => {
        const colKey = String(col.key);
        const isActive = activeColKey === colKey;
        const cellAlert = rowAlertMap?.get(colKey);
        const cellStyle = getCellTdStyle(
          col,
          row,
          rowIndex,
          stickyLayout,
          isRowSelected,
          isActive,
          darkMode,
          cellAlert
        );
        const isStickyAny =
          Boolean(col.isSticky) || Boolean(col.isStickyRight) || colKey === 'accion';

        let content: React.ReactNode;
        if (col.renderCell) {
          content = col.renderCell(row, rowIndex, isRowSelected);
        } else if (col.getDisplayValue) {
          content = (
            <div className="w-full truncate text-center font-semibold py-0.5">
              {col.getDisplayValue(row, rowIndex)}
            </div>
          );
        } else {
          const rawVal = col.getValue
            ? col.getValue(row, rowIndex)
            : (row as Record<string, unknown>)[col.key as string];
          content = (
            <span
              className={`block text-center truncate py-0.5 font-semibold ${
                isActive && col.type !== 'readonly'
                  ? darkMode
                    ? 'text-cyan-200 font-bold'
                    : 'text-cyan-800 font-bold'
                  : col.type === 'readonly'
                  ? 'text-slate-400'
                  : 'text-slate-100'
              }`}
            >
              {formatDefaultCellValue(rawVal)}
            </span>
          );
        }

        return (
          <td
            key={colKey}
            id={`${idPrefix}-${colKey}-${alertRowIndex}`}
            data-testid={`${idPrefix}-td-${alertRowIndex}-${colKey}`}
            data-grid-cell={`${rowIndex}:${colKey}`}
            data-row-idx={rowIndex}
            data-col-key={colKey}
            onClick={() => onCellClick(rowIndex, colKey)}
            onDoubleClick={() => onCellDoubleClick(rowIndex, colKey)}
            title={cellAlert?.message}
            className={`relative align-middle overflow-hidden ${
              isStickyAny ? 'text-center' : 'px-1'
            } ${col.type !== 'readonly' ? 'cursor-cell' : ''} ${col.cellClassName || ''}`}
            style={cellStyle}
          >
            {content}
          </td>
        );
      })}
    </tr>
  );
}

function areRowPropsEqual<T>(prev: GridRowProps<T>, next: GridRowProps<T>): boolean {
  return (
    prev.row === next.row &&
    prev.rowIndex === next.rowIndex &&
    prev.columns === next.columns &&
    prev.stickyLayout === next.stickyLayout &&
    prev.isRowSelected === next.isRowSelected &&
    prev.activeColKey === next.activeColKey &&
    prev.rowAlertMap === next.rowAlertMap &&
    prev.alertRowIndex === next.alertRowIndex &&
    prev.idPrefix === next.idPrefix &&
    prev.darkMode === next.darkMode
  );
}

const GridRow = memo(GridRowInner, areRowPropsEqual) as typeof GridRowInner;

export default function BaseEditableGrid<T>({
  data,
  columns,
  selectedRowIndex,
  onSelectRow,
  onCellChange,
  alerts,
  idPrefix,
  onAddRow,
  getRowKey,
  editableFields,
  darkMode = true,
  emptyMessage = 'No existen registros en esta vista.',
  getAlertRowIndex,
}: BaseEditableGridProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [colWidths, setColWidths] = useState<Record<string, number>>({});
  const [containerWidth, setContainerWidth] = useState<number>(1200);
  const [activeCell, setActiveCell] = useState<CellCoordinate | null>(null);
  const [editingState, setEditingState] = useState<{
    coord: CellCoordinate;
    pos: FloatingEditorPosition;
    initialDraft?: string;
  } | null>(null);
  const [rejectionBanner, setRejectionBanner] = useState<string | null>(null);
  const rejectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showRejection = useCallback((msg: string) => {
    setRejectionBanner(msg);
    if (rejectionTimerRef.current) clearTimeout(rejectionTimerRef.current);
    rejectionTimerRef.current = setTimeout(() => setRejectionBanner(null), 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (rejectionTimerRef.current) clearTimeout(rejectionTimerRef.current);
    };
  }, []);

  const isNarrowViewport = containerWidth > 0 && containerWidth < 840;

  const stickyLayout = useMemo(
    () =>
      computeStickyLayout(columns, colWidths, {
        maxLeftSticky: isNarrowViewport ? 1 : undefined,
        disableRightSticky: isNarrowViewport,
      }),
    [columns, colWidths, isNarrowViewport]
  );

  const totalTableWidth = useMemo(
    () => columns.reduce((sum, col) => sum + resolveColumnWidthPx(col, colWidths), 0),
    [columns, colWidths]
  );

  const leftStickyTotal = useMemo(() => {
    return columns
      .filter((c) => String(c.key) in stickyLayout.leftByCol)
      .reduce((sum, c) => sum + resolveColumnWidthPx(c, colWidths), 0);
  }, [columns, colWidths, stickyLayout.leftByCol]);

  const rightStickyTotal = useMemo(() => {
    return columns
      .filter((c) => String(c.key) in stickyLayout.rightByCol)
      .reduce((sum, c) => sum + resolveColumnWidthPx(c, colWidths), 0);
  }, [columns, colWidths, stickyLayout.rightByCol]);

  const colByKey = useMemo(
    () => new Map(columns.map((c) => [String(c.key), c])),
    [columns]
  );

  const navigableColKeys = useMemo(
    () => columns.map((c) => String(c.key)).filter((k) => k !== 'accion'),
    [columns]
  );

  const editableColKeys = useMemo(() => {
    if (editableFields.length > 0) {
      return editableFields
        .map((f) => String(f))
        .filter((k) => {
          const col = colByKey.get(k);
          return col && col.type !== 'readonly';
        });
    }
    return columns.filter((c) => c.type !== 'readonly').map((c) => String(c.key));
  }, [editableFields, columns, colByKey]);

  const cellAlertIndex = useMemo(
    () => buildCellAlertIndex(alerts, idPrefix),
    [alerts, idPrefix]
  );

  const rowVirtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => ROW_HEIGHT_PX,
    overscan: 8,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let wasZero = el.clientHeight === 0;
    if (el.clientWidth > 0) setContainerWidth(el.clientWidth);
    const obs = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      const h = rect?.height ?? 0;
      const w = rect?.width ?? 0;
      if (w > 0) setContainerWidth(w);
      if (wasZero && h > 0) {
        rowVirtualizer.measure();
      }
      wasZero = h === 0;
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [rowVirtualizer]);

  const virtualRows = rowVirtualizer.getVirtualItems();
  const totalVirtualSize = rowVirtualizer.getTotalSize();
  const virtualPaddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const virtualPaddingBottom =
    virtualRows.length > 0
      ? Math.max(0, totalVirtualSize - virtualRows[virtualRows.length - 1].end)
      : 0;

  useEffect(() => {
    if (selectedRowIndex === null || selectedRowIndex < 0 || selectedRowIndex >= data.length) {
      return;
    }
    setActiveCell((prev) => {
      if (prev && prev.rowIdx === selectedRowIndex) return prev;
      return {
        rowIdx: selectedRowIndex,
        colKey: prev?.colKey ?? editableColKeys[0] ?? navigableColKeys[0] ?? '',
      };
    });
  }, [selectedRowIndex, data.length, editableColKeys, navigableColKeys]);

  useEffect(() => {
    if (data.length === 0) {
      setActiveCell(null);
      setEditingState(null);
      return;
    }
    setActiveCell((prev) => {
      if (!prev) return null;
      if (prev.rowIdx < data.length) return prev;
      return { rowIdx: data.length - 1, colKey: prev.colKey };
    });
  }, [data.length]);

  const ensureCellHorizontallyVisible = useCallback(
    (cellEl: HTMLElement) => {
      const container = containerRef.current;
      if (!container) return;
      const colKey = cellEl.getAttribute('data-col-key') || '';
      const colDef = colByKey.get(colKey);
      if (colDef?.isSticky || colDef?.isStickyRight || colKey === 'accion') return;

      const cRect = container.getBoundingClientRect();
      const cellRect = cellEl.getBoundingClientRect();
      const visibleLeft = cRect.left + leftStickyTotal;
      const visibleRight = cRect.right - rightStickyTotal;

      if (cellRect.left < visibleLeft) {
        container.scrollLeft -= visibleLeft - cellRect.left + 8;
      } else if (cellRect.right > visibleRight) {
        container.scrollLeft += cellRect.right - visibleRight + 8;
      }
    },
    [colByKey, leftStickyTotal, rightStickyTotal]
  );

  const measureCellPosition = useCallback(
    (rowIdx: number, colKey: string): FloatingEditorPosition | null => {
      const container = containerRef.current;
      if (!container) return null;
      const cellEl = container.querySelector(
        `[data-grid-cell="${rowIdx}:${colKey}"]`
      ) as HTMLElement | null;
      if (!cellEl) return null;

      ensureCellHorizontallyVisible(cellEl);
      const cRect = container.getBoundingClientRect();
      const cellRect = cellEl.getBoundingClientRect();
      return {
        top: cellRect.top - cRect.top + container.scrollTop,
        left: cellRect.left - cRect.left + container.scrollLeft,
        width: cellRect.width,
        height: cellRect.height,
      };
    },
    [ensureCellHorizontallyVisible]
  );

  const moveActiveCell = useCallback(
    (next: CellCoordinate) => {
      if (next.rowIdx < 0 || next.rowIdx >= data.length) return;
      setActiveCell(next);
      if (next.rowIdx !== selectedRowIndex) {
        onSelectRow(next.rowIdx);
      }
      rowVirtualizer.scrollToIndex(next.rowIdx, { align: 'auto' });
      requestAnimationFrame(() => {
        const container = containerRef.current;
        if (!container) return;
        const cellEl = container.querySelector(
          `[data-grid-cell="${next.rowIdx}:${next.colKey}"]`
        ) as HTMLElement | null;
        if (cellEl) ensureCellHorizontallyVisible(cellEl);
      });
    },
    [data.length, selectedRowIndex, onSelectRow, rowVirtualizer, ensureCellHorizontallyVisible]
  );

  const openEditorForCell = useCallback(
    (rowIdx: number, colKey: string, initialDraft?: string) => {
      const colDef = colByKey.get(colKey);
      if (!colDef || colDef.type === 'readonly') return;
      if (editableColKeys.length > 0 && !editableColKeys.includes(colKey)) return;
      if (rowIdx < 0 || rowIdx >= data.length) return;

      rowVirtualizer.scrollToIndex(rowIdx, { align: 'auto' });
      const pos = measureCellPosition(rowIdx, colKey);
      if (pos) {
        setActiveCell({ rowIdx, colKey });
        if (rowIdx !== selectedRowIndex) onSelectRow(rowIdx);
        setEditingState({ coord: { rowIdx, colKey }, pos, initialDraft });
        return;
      }

      requestAnimationFrame(() => {
        const retryPos = measureCellPosition(rowIdx, colKey);
        if (!retryPos) return;
        setActiveCell({ rowIdx, colKey });
        if (rowIdx !== selectedRowIndex) onSelectRow(rowIdx);
        setEditingState({ coord: { rowIdx, colKey }, pos: retryPos, initialDraft });
      });
    },
    [colByKey, editableColKeys, data.length, rowVirtualizer, measureCellPosition, selectedRowIndex, onSelectRow]
  );

  const clearCell = useCallback(
    (rowIdx: number, colKey: string) => {
      const colDef = colByKey.get(colKey);
      if (!colDef || colDef.type === 'readonly') return;
      onCellChange(rowIdx, colKey as keyof T, '');
    },
    [colByKey, onCellChange]
  );

  const { handleContainerKeyDown, navigate } = useGridKeyboard({
    dataLength: data.length,
    columns,
    navigableColKeys,
    editableColKeys,
    activeCell,
    isEditing: editingState !== null,
    onMoveActiveCell: moveActiveCell,
    onOpenEditor: openEditorForCell,
    onClearCell: clearCell,
    onAddRow,
  });

  useEffect(() => {
    const handleFocusEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<FocusCellEventDetail>).detail;
      if (!detail || detail.idPrefix !== idPrefix) return;

      const displayIdx = data.findIndex((row, idx) => {
        const origIdx = getAlertRowIndex ? getAlertRowIndex(row, idx) : idx;
        return origIdx === detail.rowIndex;
      });
      if (displayIdx === -1) return;

      rowVirtualizer.scrollToIndex(displayIdx, { align: 'center' });
      onSelectRow(displayIdx);
      setActiveCell({ rowIdx: displayIdx, colKey: detail.colKey });

      let attempts = 0;
      const tryFocusCell = () => {
        const container = containerRef.current;
        if (!container) return;
        const pos = measureCellPosition(displayIdx, detail.colKey);
        if (pos) {
          container.focus({ preventScroll: true });
          const cellEl = container.querySelector(
            `[data-grid-cell="${displayIdx}:${detail.colKey}"]`
          ) as HTMLElement | null;
          if (cellEl) {
            cellEl.classList.add('plt-focus-pulse');
            setTimeout(() => cellEl.classList.remove('plt-focus-pulse'), 1800);
          }
          if (detail.openEditor !== false) {
            const colDef = colByKey.get(detail.colKey);
            if (colDef && colDef.type !== 'readonly') {
              setEditingState({ coord: { rowIdx: displayIdx, colKey: detail.colKey }, pos });
            }
          }
          return;
        }
        if (attempts < 4) {
          attempts += 1;
          requestAnimationFrame(tryFocusCell);
        }
      };
      requestAnimationFrame(tryFocusCell);
    };

    window.addEventListener(FOCUS_GRID_CELL_EVENT, handleFocusEvent);
    return () => window.removeEventListener(FOCUS_GRID_CELL_EVENT, handleFocusEvent);
  }, [idPrefix, data, getAlertRowIndex, rowVirtualizer, onSelectRow, measureCellPosition, colByKey]);

  const handleCellClick = useCallback(
    (rowIdx: number, colKey: string) => {
      const wasEditing = editingState !== null;
      const isAlreadyActive =
        !wasEditing && activeCell?.rowIdx === rowIdx && activeCell?.colKey === colKey;

      setActiveCell({ rowIdx, colKey });
      if (rowIdx !== selectedRowIndex) {
        onSelectRow(rowIdx);
      }
      containerRef.current?.focus({ preventScroll: true });

      requestAnimationFrame(() => {
        const container = containerRef.current;
        if (!container) return;
        const cellEl = container.querySelector(
          `[data-grid-cell="${rowIdx}:${colKey}"]`
        ) as HTMLElement | null;
        if (cellEl) ensureCellHorizontallyVisible(cellEl);
      });

      if (isAlreadyActive) {
        openEditorForCell(rowIdx, colKey);
      }
    },
    [editingState, activeCell, selectedRowIndex, onSelectRow, openEditorForCell, ensureCellHorizontallyVisible]
  );

  const handleCellDoubleClick = useCallback(
    (rowIdx: number, colKey: string) => {
      openEditorForCell(rowIdx, colKey);
    },
    [openEditorForCell]
  );

  const handleEditorCommit = useCallback(
    (result: CommitResult, navDirection: NavigationDirection | null) => {
      if (!editingState) return;
      const { coord } = editingState;
      const colDef = colByKey.get(coord.colKey);
      const currentRow = data[coord.rowIdx];
      const currentVal = currentRow
        ? colDef?.getValue
          ? colDef.getValue(currentRow, coord.rowIdx)
          : (currentRow as Record<string, unknown>)[coord.colKey]
        : undefined;

      if (!result.accepted && result.rejectionMessage) {
        showRejection(result.rejectionMessage);
      }
      if (result.nextValue !== currentVal) {
        onCellChange(coord.rowIdx, coord.colKey as keyof T, result.nextValue);
      }
      setEditingState(null);

      if (navDirection) {
        navigate(navDirection, coord, navDirection === 'tab-next');
        requestAnimationFrame(() => {
          containerRef.current?.focus({ preventScroll: true });
        });
      }
    },
    [editingState, colByKey, data, showRejection, onCellChange, navigate]
  );

  const handleEditorCancel = useCallback(() => {
    setEditingState(null);
    requestAnimationFrame(() => {
      containerRef.current?.focus({ preventScroll: true });
    });
  }, []);

  const handleResizeCommit = useCallback((colKey: string, newWidth: number) => {
    setColWidths((prev) => ({ ...prev, [colKey]: newWidth }));
  }, []);

  const editingColumn = editingState ? colByKey.get(editingState.coord.colKey) : undefined;
  const editingRow = editingState ? data[editingState.coord.rowIdx] : undefined;
  const editingAlert = useMemo(() => {
    if (!editingState || !editingRow) return undefined;
    const alertRowIdx = getAlertRowIndex
      ? getAlertRowIndex(editingRow, editingState.coord.rowIdx)
      : editingState.coord.rowIdx;
    return cellAlertIndex.get(alertRowIdx)?.get(editingState.coord.colKey);
  }, [editingState, editingRow, getAlertRowIndex, cellAlertIndex]);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      data-testid={`${idPrefix}-grid`}
      className="flex-1 overflow-auto border border-navy-800/80 rounded-xl bg-navy-950 shadow-2xl relative min-h-[260px] focus:outline-none"
    >
      {rejectionBanner && (
        <div
          data-testid="grid-rejection-banner"
          className="sticky top-14 left-4 z-50 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/95 border border-rose-500 text-rose-950 dark:text-rose-100 text-xs font-semibold shadow-xl pointer-events-none"
        >
          <span>{rejectionBanner}</span>
        </div>
      )}

      <table
        className="geotech-grid-table border-separate text-xs text-left"
        style={{
          borderSpacing: 0,
          tableLayout: 'fixed',
          width: `${totalTableWidth}px`,
          minWidth: '100%',
        }}
      >
        <colgroup>
          {columns.map((col) => {
            const colKey = String(col.key);
            const widthPx = resolveColumnWidthPx(col, colWidths);
            return (
              <col
                key={colKey}
                id={`grid-col-${idPrefix}-${colKey}`}
                style={{ width: `${widthPx}px` }}
              />
            );
          })}
        </colgroup>

        <GridHeader
          columns={columns}
          colWidths={colWidths}
          stickyLayout={stickyLayout}
          idPrefix={idPrefix}
          onResizeCommit={handleResizeCommit}
        />

        <tbody>
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="py-14 text-center text-xs font-semibold text-slate-400 italic"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            <>
              {virtualPaddingTop > 0 && (
                <tr aria-hidden="true" style={{ height: `${virtualPaddingTop}px` }}>
                  <td
                    colSpan={columns.length}
                    style={{ height: `${virtualPaddingTop}px`, padding: 0, border: 0 }}
                  />
                </tr>
              )}

              {virtualRows.map((virtualRow) => {
                const rowIndex = virtualRow.index;
                const row = data[rowIndex];
                if (!row) return null;

                const alertRowIndex = getAlertRowIndex ? getAlertRowIndex(row, rowIndex) : rowIndex;
                const isRowSelected = selectedRowIndex === rowIndex;
                const activeColKey = activeCell?.rowIdx === rowIndex ? activeCell.colKey : null;
                const rowAlertMap = cellAlertIndex.get(alertRowIndex);

                return (
                  <GridRow
                    key={getRowKey(row, rowIndex)}
                    row={row}
                    rowIndex={rowIndex}
                    columns={columns}
                    stickyLayout={stickyLayout}
                    isRowSelected={isRowSelected}
                    activeColKey={activeColKey}
                    rowAlertMap={rowAlertMap}
                    alertRowIndex={alertRowIndex}
                    idPrefix={idPrefix}
                    darkMode={darkMode}
                    onCellClick={handleCellClick}
                    onCellDoubleClick={handleCellDoubleClick}
                  />
                );
              })}

              {virtualPaddingBottom > 0 && (
                <tr aria-hidden="true" style={{ height: `${virtualPaddingBottom}px` }}>
                  <td
                    colSpan={columns.length}
                    style={{ height: `${virtualPaddingBottom}px`, padding: 0, border: 0 }}
                  />
                </tr>
              )}
            </>
          )}
        </tbody>
      </table>

      {editingState && editingColumn && editingRow && (
        <FloatingEditor
          position={editingState.pos}
          column={editingColumn}
          row={editingRow}
          rowIndex={editingState.coord.rowIdx}
          idPrefix={idPrefix}
          initialDraft={editingState.initialDraft}
          alertMessage={editingAlert?.message}
          alertSeverity={editingAlert?.type}
          darkMode={darkMode}
          onCommit={handleEditorCommit}
          onCancel={handleEditorCancel}
        />
      )}
    </div>
  );
}
