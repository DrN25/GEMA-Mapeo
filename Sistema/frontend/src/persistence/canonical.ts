/**
 * canonical.ts — Núcleo canónico compartido de normalización, hashing e igualdad estructural.
 *
 * Principios:
 *  - Misma función de proyección canónica alimenta tanto el hash (cyrb53) como el diff:
 *    imposible que el indicador "dirty" y el detalle de cambios diverjan.
 *  - Separa explícitamente vacío (''), "sin dato" (-1 / '-1') y cero (0 / '0').
 *  - Normaliza 12.0, "12.00" y 12 al mismo valor canónico para evitar falsos dirty
 *    entre respuestas numéricas de SQL Server y valores de inputs HTML.
 */

export type PersistenceScope = 'core' | 'plt';
export type PersistenceOrigin = 'db' | 'new';

export type FieldKind = 'str' | 'upper' | 'num' | 'date' | 'bool';

export interface FieldSpec<T = Record<string, any>> {
  key: keyof T & string;
  label: string;
  kind: FieldKind;
  fallback?: string;
}

/** Hash determinista cyrb53 de 53 bits en hexadecimal fijo. */
export function cyrb53Hex(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const num = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return num.toString(16);
}

/** Normalización numérica estricta que NO colapsa '', -1 ni 0 entre sí. */
export function canonNum(val: unknown): number | string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return Object.is(val, -0) ? 0 : val;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim().replace(',', '.');
    if (trimmed === '') return '';
    if (trimmed === '-' || trimmed === '.' || trimmed === '-.') return trimmed;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? (Object.is(parsed, -0) ? 0 : parsed) : trimmed;
  }
  return '';
}

export function canonStr(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  const s = String(val).trim();
  return s === '' ? fallback : s;
}

export function canonUpper(val: unknown, fallback = ''): string {
  const s = canonStr(val, fallback);
  return s === '' ? '' : s.toUpperCase();
}

export function canonDate(val: unknown): string {
  const s = canonStr(val, '');
  if (!s) return '';
  return s.includes('T') ? s.split('T')[0] : s;
}

export function canonBool(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (val === true || String(val).trim().toLowerCase() === 'true') return 'true';
  if (val === false || String(val).trim().toLowerCase() === 'false') return 'false';
  return String(val).trim();
}

export function canonByKind(val: unknown, kind: FieldKind, fallback = ''): number | string {
  switch (kind) {
    case 'num':
      return canonNum(val);
    case 'upper':
      return canonUpper(val, fallback);
    case 'date':
      return canonDate(val);
    case 'bool':
      return canonBool(val);
    case 'str':
    default:
      return canonStr(val, fallback);
  }
}

/** Proyecta cualquier objeto según su FieldSpec en un objeto plano con claves ordenadas. */
export function projectRecordBySpec<T extends Record<string, any>>(
  record: Partial<T> | null | undefined,
  specs: readonly FieldSpec<T>[]
): Record<string, number | string> {
  const out: Record<string, number | string> = {};
  const src = record || {};
  for (const spec of specs) {
    out[spec.key] = canonByKind((src as Record<string, unknown>)[spec.key], spec.kind, spec.fallback ?? '');
  }
  return out;
}

/** Serialización determinista ignorando orden de construcción de propiedades. */
export function canonicalStringify(value: unknown): string {
  if (value === undefined || value === null) return 'null';
  if (Array.isArray(value)) {
    return `[${value.map(canonicalStringify).join(',')}]`;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const parts: string[] = [];
    for (const k of Object.keys(obj).sort()) {
      const v = obj[k];
      if (v === undefined) continue;
      parts.push(`${JSON.stringify(k)}:${canonicalStringify(v)}`);
    }
    return `{${parts.join(',')}}`;
  }
  return JSON.stringify(value);
}

export function computeCanonicalHash(canonicalPayload: unknown): string {
  if (canonicalPayload === null || canonicalPayload === undefined) return 'null';
  return cyrb53Hex(canonicalStringify(canonicalPayload));
}

export function canonicalEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return canonicalStringify(a) === canonicalStringify(b);
}

export interface ScalarFieldChange {
  key: string;
  label: string;
  from: string;
  to: string;
}

export interface ArrayRowDelta {
  rowLabel: string;
  status: 'added' | 'modified' | 'deleted';
  changes: ScalarFieldChange[];
}

export interface ArrayDiffSummary {
  added: number;
  deleted: number;
  modifiedRows: number;
  fieldsChanged: number;
  details: string[];
  rowDeltas: ArrayRowDelta[];
}

function fmtDiffVal(val: number | string): string {
  if (val === '') return '(vacío)';
  if (val === -1 || val === '-1') return '-1 (S/D)';
  return String(val);
}

function summarizeNonEmptyFields<T extends Record<string, any>>(
  row: Partial<T>,
  specs: readonly FieldSpec<T>[],
  mode: 'added' | 'deleted'
): ScalarFieldChange[] {
  const proj = projectRecordBySpec(row, specs);
  const out: ScalarFieldChange[] = [];
  for (const spec of specs) {
    const val = proj[spec.key];
    if (val === '' || val === -1 || val === '-1') continue;
    out.push({
      key: spec.key,
      label: spec.label,
      from: mode === 'added' ? '(nuevo)' : fmtDiffVal(val),
      to: mode === 'added' ? fmtDiffVal(val) : '(eliminado)',
    });
  }
  return out;
}

/** Compara dos registros ya canonizados (o sin canonizar) usando el mismo FieldSpec. */
export function diffRecordsBySpec<T extends Record<string, any>>(
  before: Partial<T> | null | undefined,
  after: Partial<T> | null | undefined,
  specs: readonly FieldSpec<T>[]
): ScalarFieldChange[] {
  const bProj = projectRecordBySpec(before, specs);
  const aProj = projectRecordBySpec(after, specs);
  const changes: ScalarFieldChange[] = [];
  for (const spec of specs) {
    if (bProj[spec.key] !== aProj[spec.key]) {
      changes.push({
        key: spec.key,
        label: spec.label,
        from: fmtDiffVal(bProj[spec.key]),
        to: fmtDiffVal(aProj[spec.key]),
      });
    }
  }
  return changes;
}

/** Compara arreglos de registros por índice o clave primaria usando FieldSpec. */
export function diffArraysBySpec<T extends Record<string, any>>(
  beforeArr: Partial<T>[] | null | undefined,
  afterArr: Partial<T>[] | null | undefined,
  specs: readonly FieldSpec<T>[],
  options?: {
    idKey?: keyof T & string;
    beforeIds?: (string | number | null | undefined)[];
    afterIds?: (string | number | null | undefined)[];
    rowLabel?: (row: Partial<T>, idx: number) => string;
    isVacant?: (row: Partial<T>) => boolean;
  }
): ArrayDiffSummary {
  const before = Array.isArray(beforeArr) ? beforeArr : [];
  const after = Array.isArray(afterArr) ? afterArr : [];
  const isVacant = options?.isVacant;
  const rowLabel = options?.rowLabel ?? ((_r, i) => `#${i + 1}`);

  let added = 0;
  let deleted = 0;
  let modifiedRows = 0;
  let fieldsChanged = 0;
  const details: string[] = [];
  const rowDeltas: ArrayRowDelta[] = [];

  const comparePair = (bRow: Partial<T> | undefined, aRow: Partial<T> | undefined, idxLabel: string) => {
    const bActive = bRow ? !(isVacant?.(bRow) ?? false) : false;
    const aActive = aRow ? !(isVacant?.(aRow) ?? false) : false;

    if (!bActive && !aActive) return;
    if (!bActive && aActive && aRow) {
      added++;
      details.push(`${idxLabel} agregado`);
      rowDeltas.push({
        rowLabel: idxLabel,
        status: 'added',
        changes: summarizeNonEmptyFields(aRow, specs, 'added'),
      });
      return;
    }
    if (bActive && !aActive && bRow) {
      deleted++;
      details.push(`${idxLabel} eliminado`);
      rowDeltas.push({
        rowLabel: idxLabel,
        status: 'deleted',
        changes: summarizeNonEmptyFields(bRow, specs, 'deleted'),
      });
      return;
    }
    if (bRow && aRow) {
      const diffs = diffRecordsBySpec(bRow, aRow, specs);
      if (diffs.length > 0) {
        modifiedRows++;
        fieldsChanged += diffs.length;
        details.push(`${idxLabel} (${diffs.map((d) => d.label).slice(0, 3).join(', ')})`);
        rowDeltas.push({
          rowLabel: idxLabel,
          status: 'modified',
          changes: diffs,
        });
      }
    }
  };

  if (options?.idKey || options?.beforeIds || options?.afterIds) {
    const idKey = options.idKey;
    const bMap = new Map<string, Partial<T>>();
    const aMap = new Map<string, Partial<T>>();
    before.forEach((r, i) => {
      const rawId = options.beforeIds ? options.beforeIds[i] : idKey ? r?.[idKey] : undefined;
      const key = rawId !== undefined && rawId !== null && rawId !== '' ? `id:${String(rawId)}` : `__pos_${i}`;
      bMap.set(key, r);
    });
    after.forEach((r, i) => {
      const rawId = options.afterIds ? options.afterIds[i] : idKey ? r?.[idKey] : undefined;
      const key = rawId !== undefined && rawId !== null && rawId !== '' ? `id:${String(rawId)}` : `__pos_${i}`;
      aMap.set(key, r);
    });
    const keys = new Set([...bMap.keys(), ...aMap.keys()]);
    let idx = 0;
    for (const key of keys) {
      const bRow = bMap.get(key);
      const aRow = aMap.get(key);
      comparePair(bRow, aRow, rowLabel((aRow || bRow)!, idx));
      idx++;
    }
  } else {
    const maxLen = Math.max(before.length, after.length);
    for (let i = 0; i < maxLen; i++) {
      comparePair(before[i], after[i], rowLabel((after[i] || before[i])!, i));
    }
  }

  return { added, deleted, modifiedRows, fieldsChanged, details, rowDeltas };
}

/**
 * Helper Lossless para inputs numéricos: conserva borradores parciales ("10.", "-", "12.50")
 * sin truncarlos mientras se escribe o al rehidratar tras recargar.
 */
export function parseLosslessNumericInput(raw: string): {
  buffer: string;
  isIntermediate: boolean;
  numericValue: number | null;
} {
  const sanitized = raw.replace(',', '.').trim();
  if (sanitized === '') {
    return { buffer: '', isIntermediate: false, numericValue: null };
  }
  if (
    sanitized === '-' ||
    sanitized === '.' ||
    sanitized === '-.' ||
    (sanitized.endsWith('.') && /^-?\d*\.$/.test(sanitized)) ||
    (/^-?\d+\.\d*0$/.test(sanitized))
  ) {
    const parsed = Number(sanitized);
    return {
      buffer: sanitized,
      isIntermediate: true,
      numericValue: Number.isFinite(parsed) ? parsed : null,
    };
  }
  const parsed = Number(sanitized);
  if (Number.isFinite(parsed)) {
    return {
      buffer: sanitized,
      isIntermediate: false,
      numericValue: Object.is(parsed, -0) ? 0 : parsed,
    };
  }
  return { buffer: sanitized, isIntermediate: true, numericValue: null };
}
