import type React from 'react';
import type { QaQcAlert } from '../../../types/validation';

export type ValidationAlert = QaQcAlert & { field?: string };

export type GridColumnType = 'text' | 'number' | 'date' | 'select' | 'readonly';

export interface SelectOptionItem {
  value: string;
  label: string;
}

export interface GridNumericFieldSpec {
  kind: 'decimal' | 'integer' | 'text';
  decimals?: number;
  int_digits?: number;
  min?: number;
  max?: number;
  allow_negative?: boolean;
  max_length?: number;
  uppercase?: boolean;
  pattern?: RegExp;
}

export interface GridColumn<T> {
  key: keyof T | string;
  label: string;
  width: string;
  widthPx?: number;
  minWidth?: number;
  maxWidth?: number;
  type: GridColumnType;
  options?: Array<string | SelectOptionItem>;
  step?: string;
  min?: number;
  max?: number;
  numericSpec?: GridNumericFieldSpec;
  isSticky?: boolean;
  stickyLeft?: number;
  isStickyRight?: boolean;
  stickyRight?: number;
  headerBgClass?: string;
  cellClassName?: string;
  /** Lee el valor crudo desde la fila al editar. */
  getValue?: (row: T, index: number) => unknown;
  /** Nodo ligero para render en celdas no editadas (sin montar inputs/selects). */
  getDisplayValue?: (row: T, index: number) => React.ReactNode;
  /** Estilo dinámico por celda (ej. colores litológicos o ISRM). */
  getCellStyle?: (row: T, index: number) => React.CSSProperties | undefined;
  /** Opciones dinámicas evaluadas cuando se abre FloatingEditor. */
  getOptions?: (row: T, index: number) => Array<string | SelectOptionItem>;
  /** Transforma el valor al confirmar edición antes de emitir onCellChange. */
  formatCommitValue?: (raw: string, row: T) => unknown;
  /** Formatea etiquetas de opciones en select del FloatingEditor. */
  formatOptionLabel?: (optValue: string) => string;
  /** Render personalizado para columnas readonly / acciones. */
  renderCell?: (row: T, index: number, isSelected: boolean) => React.ReactNode;
}

export interface CellCoordinate {
  rowIdx: number;
  colKey: string;
}

export interface FloatingEditorPosition {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface FocusCellEventDetail {
  idPrefix: string;
  rowIndex: number;
  colKey: string;
  openEditor?: boolean;
}

export const FOCUS_GRID_CELL_EVENT = 'gema:focus-grid-cell';

export function dispatchFocusGridCell(detail: FocusCellEventDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<FocusCellEventDetail>(FOCUS_GRID_CELL_EVENT, { detail }));
}
