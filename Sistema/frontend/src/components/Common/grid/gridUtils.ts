import type { CellCoordinate, GridColumn, GridNumericFieldSpec, SelectOptionItem, ValidationAlert } from './types';
import { getPrecisionSpecForKey, stepToDecimals } from './gridValidation';

const TAILWIND_WIDTH_MAP: Record<string, number> = {
  'w-10': 40,
  'w-12': 48,
  'w-14': 56,
  'w-16': 64,
  'w-18': 72,
  'w-20': 80,
  'w-24': 96,
  'w-28': 112,
  'w-32': 128,
  'w-36': 144,
  'w-40': 160,
  'w-44': 176,
  'w-48': 192,
  'w-52': 208,
  'w-56': 224,
  'w-64': 256,
};

export function resolveColumnWidthPx<T>(
  col: GridColumn<T>,
  customWidths?: Record<string, number>
): number {
  const key = String(col.key);
  if (customWidths && typeof customWidths[key] === 'number' && customWidths[key] > 0) {
    return customWidths[key];
  }
  if (typeof col.widthPx === 'number' && col.widthPx > 0) {
    return col.widthPx;
  }
  const wClass = (col.width || '').trim();
  if (wClass in TAILWIND_WIDTH_MAP) {
    return TAILWIND_WIDTH_MAP[wClass];
  }
  const arbitrary = wClass.match(/^w-\[(\d+)px\]$/);
  if (arbitrary) {
    return parseInt(arbitrary[1], 10);
  }
  return 96;
}

export interface StickyOffsets {
  leftByCol: Record<string, number>;
  rightByCol: Record<string, number>;
}

export interface StickyLayoutOptions {
  maxLeftSticky?: number;
  disableRightSticky?: boolean;
}

export function computeStickyLayout<T>(
  columns: GridColumn<T>[],
  customWidths?: Record<string, number>,
  options?: StickyLayoutOptions
): StickyOffsets {
  const leftByCol: Record<string, number> = {};
  const rightByCol: Record<string, number> = {};

  let leftAcc = 0;
  let leftCount = 0;
  const maxLeft = options?.maxLeftSticky ?? Infinity;
  for (const col of columns) {
    if (col.isSticky && leftCount < maxLeft) {
      const k = String(col.key);
      leftByCol[k] = leftAcc;
      leftAcc += resolveColumnWidthPx(col, customWidths);
      leftCount += 1;
    }
  }

  if (!options?.disableRightSticky) {
    let rightAcc = 0;
    for (let i = columns.length - 1; i >= 0; i--) {
      const col = columns[i];
      const k = String(col.key);
      const isRight = Boolean(col.isStickyRight) || k === 'accion';
      if (isRight) {
        rightByCol[k] = rightAcc;
        rightAcc += resolveColumnWidthPx(col, customWidths);
      }
    }
  }

  return { leftByCol, rightByCol };
}

export function extractAlertColAndRow(
  alert: ValidationAlert,
  idPrefix: string
): { rowIdx: number; colKey: string } | null {
  const raw = (alert.fieldId ?? alert.field ?? '').trim();
  if (!raw) return null;

  const rowMatch = raw.match(/-(\d+)$/);
  if (!rowMatch) return null;
  const rowIdx = parseInt(rowMatch[1], 10);
  if (Number.isNaN(rowIdx)) return null;

  const withoutIdx = raw.slice(0, raw.length - rowMatch[0].length);
  let colKey: string;

  const prefixDash = `${idPrefix}-`;
  if (withoutIdx.startsWith(prefixDash)) {
    colKey = withoutIdx.slice(prefixDash.length);
  } else if (withoutIdx.startsWith('plt-')) {
    colKey = withoutIdx.slice('plt-'.length);
  } else if (withoutIdx.startsWith('joint-')) {
    colKey = withoutIdx.slice('joint-'.length);
  } else {
    colKey = withoutIdx;
  }

  if (!colKey && alert.field) {
    colKey = String(alert.field);
  }
  return { rowIdx, colKey: colKey || String(alert.field || '') };
}

function alertSeverityRank(alert: ValidationAlert): number {
  const t = String(alert.type || '').toUpperCase();
  if (t === 'CRITICA' || t === 'CRITICAL' || t === 'ALERTA' || t === 'VACIO') return 3;
  if (t === 'ADVERTENCIA' || t === 'WARNING') return 2;
  return 1;
}

export function buildCellAlertIndex(
  alerts: ValidationAlert[],
  idPrefix: string
): Map<number, Map<string, ValidationAlert>> {
  const rowMap = new Map<number, Map<string, ValidationAlert>>();
  for (const alert of alerts) {
    const parsed = extractAlertColAndRow(alert, idPrefix);
    if (!parsed) continue;
    let colMap = rowMap.get(parsed.rowIdx);
    if (!colMap) {
      colMap = new Map<string, ValidationAlert>();
      rowMap.set(parsed.rowIdx, colMap);
    }
    const candidates = [parsed.colKey, alert.field ? String(alert.field) : ''].filter(Boolean);
    for (const k of candidates) {
      const existing = colMap.get(k);
      if (!existing || alertSeverityRank(alert) > alertSeverityRank(existing)) {
        colMap.set(k, alert);
      }
    }
  }
  return rowMap;
}

export function resolveFieldSpecForColumn<T>(colDef: GridColumn<T>): GridNumericFieldSpec | null {
  if (colDef.numericSpec) return colDef.numericSpec;
  if (colDef.type === 'number') {
    const base = getPrecisionSpecForKey(String(colDef.key), stepToDecimals(colDef.step));
    return {
      ...base,
      min: colDef.min ?? base.min,
      max: colDef.max ?? base.max,
    };
  }
  return null;
}

export function resolveNumericSpecForColumn<T>(colDef: GridColumn<T>): GridNumericFieldSpec {
  const resolved = resolveFieldSpecForColumn(colDef);
  if (resolved) return resolved;
  return {
    kind: 'decimal',
    decimals: stepToDecimals(colDef.step),
    int_digits: 6,
    min: colDef.min,
    max: colDef.max,
    allow_negative: false,
  };
}

export function normalizeSelectOptions(
  rawOpts: Array<string | SelectOptionItem> | undefined,
  currentValue: unknown,
  formatLabel?: (v: string) => string
): SelectOptionItem[] {
  const items: SelectOptionItem[] = [];
  const seen = new Set<string>();

  const pushOpt = (value: string, label?: string) => {
    if (seen.has(value)) return;
    seen.add(value);
    const resolvedLabel =
      label ??
      (formatLabel
        ? formatLabel(value)
        : value === ''
          ? '—'
          : value === '-1'
            ? 'S/D (-1)'
            : value);
    items.push({ value, label: resolvedLabel });
  };

  pushOpt('');
  if (rawOpts) {
    for (const opt of rawOpts) {
      if (typeof opt === 'string') {
        pushOpt(opt);
      } else {
        pushOpt(String(opt.value), opt.label);
      }
    }
  }

  const cur = currentValue === undefined || currentValue === null ? '' : String(currentValue);
  if (cur !== '' && !seen.has(cur)) {
    pushOpt(cur, cur);
  }

  return items;
}

export function formatDefaultCellValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  const s = String(val);
  if (s === '-1') return '-';
  return s;
}

export type NavigationDirection = 'up' | 'down' | 'left' | 'right' | 'tab-next' | 'tab-prev';

export interface NavigationResult {
  coord: CellCoordinate | null;
  reachedEndOfGrid?: boolean;
}

export function computeNextCellCoordinate(
  current: CellCoordinate,
  direction: NavigationDirection,
  totalRows: number,
  allNavigableCols: string[],
  editableCols: string[]
): NavigationResult {
  if (totalRows <= 0 || allNavigableCols.length === 0) {
    return { coord: null };
  }

  const rowIdx = Math.max(0, Math.min(totalRows - 1, current.rowIdx));
  const navIdx = Math.max(0, allNavigableCols.indexOf(current.colKey));

  if (direction === 'up') {
    if (rowIdx <= 0) return { coord: { rowIdx: 0, colKey: allNavigableCols[navIdx] } };
    return { coord: { rowIdx: rowIdx - 1, colKey: allNavigableCols[navIdx] } };
  }

  if (direction === 'down') {
    if (rowIdx >= totalRows - 1) {
      return { coord: { rowIdx: totalRows - 1, colKey: allNavigableCols[navIdx] } };
    }
    return { coord: { rowIdx: rowIdx + 1, colKey: allNavigableCols[navIdx] } };
  }

  if (direction === 'left') {
    if (navIdx <= 0) return { coord: { rowIdx, colKey: allNavigableCols[0] } };
    return { coord: { rowIdx, colKey: allNavigableCols[navIdx - 1] } };
  }

  if (direction === 'right') {
    if (navIdx >= allNavigableCols.length - 1) {
      return { coord: { rowIdx, colKey: allNavigableCols[allNavigableCols.length - 1] } };
    }
    return { coord: { rowIdx, colKey: allNavigableCols[navIdx + 1] } };
  }

  if (editableCols.length === 0) {
    return { coord: { rowIdx, colKey: allNavigableCols[navIdx] } };
  }

  if (direction === 'tab-next') {
    const edIdx = editableCols.indexOf(current.colKey);
    if (edIdx === -1) {
      const afterKey = allNavigableCols.slice(navIdx + 1).find((k) => editableCols.includes(k));
      if (afterKey) return { coord: { rowIdx, colKey: afterKey } };
      if (rowIdx < totalRows - 1) return { coord: { rowIdx: rowIdx + 1, colKey: editableCols[0] } };
      return { coord: null, reachedEndOfGrid: true };
    }
    if (edIdx < editableCols.length - 1) {
      return { coord: { rowIdx, colKey: editableCols[edIdx + 1] } };
    }
    if (rowIdx < totalRows - 1) {
      return { coord: { rowIdx: rowIdx + 1, colKey: editableCols[0] } };
    }
    return { coord: null, reachedEndOfGrid: true };
  }

  const edIdx = editableCols.indexOf(current.colKey);
  if (edIdx === -1) {
    const beforeKey = [...allNavigableCols.slice(0, navIdx)].reverse().find((k) => editableCols.includes(k));
    if (beforeKey) return { coord: { rowIdx, colKey: beforeKey } };
    if (rowIdx > 0) return { coord: { rowIdx: rowIdx - 1, colKey: editableCols[editableCols.length - 1] } };
    return { coord: { rowIdx: 0, colKey: editableCols[0] } };
  }
  if (edIdx > 0) {
    return { coord: { rowIdx, colKey: editableCols[edIdx - 1] } };
  }
  if (rowIdx > 0) {
    return { coord: { rowIdx: rowIdx - 1, colKey: editableCols[editableCols.length - 1] } };
  }
  return { coord: { rowIdx: 0, colKey: editableCols[0] } };
}
