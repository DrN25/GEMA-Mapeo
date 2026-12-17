import { useCallback, useMemo } from 'react';
import { computeNextCellCoordinate, type NavigationDirection } from './gridUtils';
import type { CellCoordinate, GridColumn } from './types';

interface UseGridKeyboardParams<T> {
  dataLength: number;
  columns: GridColumn<T>[];
  navigableColKeys: string[];
  editableColKeys: string[];
  activeCell: CellCoordinate | null;
  isEditing: boolean;
  onMoveActiveCell: (next: CellCoordinate) => void;
  onOpenEditor: (rowIdx: number, colKey: string, initialDraft?: string) => void;
  onClearCell: (rowIdx: number, colKey: string) => void;
  onAddRow?: () => void;
}

const NUMERIC_STARTER_REGEX = /^[0-9.,\-+]$/;

export function useGridKeyboard<T>({
  dataLength,
  columns,
  navigableColKeys,
  editableColKeys,
  activeCell,
  isEditing,
  onMoveActiveCell,
  onOpenEditor,
  onClearCell,
  onAddRow,
}: UseGridKeyboardParams<T>) {
  const editableSet = useMemo(() => new Set(editableColKeys), [editableColKeys]);
  const colMap = useMemo(
    () => new Map(columns.map((c) => [String(c.key), c])),
    [columns]
  );

  const navigate = useCallback(
    (direction: NavigationDirection, current: CellCoordinate, allowAddRowOnEnd: boolean) => {
      const nav = computeNextCellCoordinate(
        current,
        direction,
        dataLength,
        navigableColKeys,
        editableColKeys
      );
      if (nav.coord) {
        onMoveActiveCell(nav.coord);
        return;
      }
      if (allowAddRowOnEnd && nav.reachedEndOfGrid && onAddRow && editableColKeys.length > 0) {
        const nextRowIdx = dataLength;
        onAddRow();
        requestAnimationFrame(() => {
          onMoveActiveCell({ rowIdx: nextRowIdx, colKey: editableColKeys[0] });
        });
      }
    },
    [dataLength, navigableColKeys, editableColKeys, onMoveActiveCell, onAddRow]
  );

  const handleContainerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (isEditing) return;
      if (dataLength === 0 || navigableColKeys.length === 0) return;

      const current: CellCoordinate = activeCell ?? {
        rowIdx: 0,
        colKey: editableColKeys[0] ?? navigableColKeys[0],
      };

      const colDef = colMap.get(current.colKey);
      const isEditableCell =
        Boolean(colDef) &&
        colDef!.type !== 'readonly' &&
        (editableSet.size === 0 || editableSet.has(current.colKey));

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        navigate('down', current, false);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        navigate('up', current, false);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigate('right', current, false);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigate('left', current, false);
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        navigate(e.shiftKey ? 'tab-prev' : 'tab-next', current, false);
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        onMoveActiveCell({
          rowIdx: e.ctrlKey ? 0 : current.rowIdx,
          colKey: navigableColKeys[0],
        });
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        onMoveActiveCell({
          rowIdx: e.ctrlKey ? dataLength - 1 : current.rowIdx,
          colKey: navigableColKeys[navigableColKeys.length - 1],
        });
        return;
      }
      if (e.key === 'PageDown') {
        e.preventDefault();
        onMoveActiveCell({
          rowIdx: Math.min(dataLength - 1, current.rowIdx + 12),
          colKey: current.colKey,
        });
        return;
      }
      if (e.key === 'PageUp') {
        e.preventDefault();
        onMoveActiveCell({
          rowIdx: Math.max(0, current.rowIdx - 12),
          colKey: current.colKey,
        });
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (isEditableCell) {
          onOpenEditor(current.rowIdx, current.colKey);
        } else {
          navigate('down', current, Boolean(onAddRow));
        }
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        if (isEditableCell) {
          onOpenEditor(current.rowIdx, current.colKey);
        }
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (isEditableCell) {
          e.preventDefault();
          onClearCell(current.rowIdx, current.colKey);
        }
        return;
      }

      if (
        isEditableCell &&
        e.key.length === 1 &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        if (colDef!.type === 'select') {
          if (e.key === ' ' || /^[a-zA-Z0-9-]$/.test(e.key)) {
            e.preventDefault();
            onOpenEditor(current.rowIdx, current.colKey);
          }
          return;
        }
        if (colDef!.type === 'number') {
          if (NUMERIC_STARTER_REGEX.test(e.key)) {
            e.preventDefault();
            onOpenEditor(current.rowIdx, current.colKey, e.key);
          }
          return;
        }
        if (colDef!.type === 'text') {
          e.preventDefault();
          onOpenEditor(current.rowIdx, current.colKey, e.key);
        }
      }
    },
    [
      isEditing,
      dataLength,
      navigableColKeys,
      editableColKeys,
      activeCell,
      colMap,
      editableSet,
      navigate,
      onMoveActiveCell,
      onOpenEditor,
      onClearCell,
      onAddRow,
    ]
  );

  return { handleContainerKeyDown, navigate };
}
