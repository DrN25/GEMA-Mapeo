import { getFieldPrecision } from '../../../utils/numericPrecision';
import type { GridNumericFieldSpec } from './types';

export interface TypingCheckResult {
  accepted: boolean;
  value: string;
  message?: string;
}

export interface NumericConfirmResult {
  ok: boolean;
  value: number | null;
  message?: string;
}

export function stepToDecimals(step?: string): number {
  if (!step || !step.includes('.')) return 2;
  return step.split('.')[1]?.length || 2;
}

export function getPrecisionSpecForKey(colKey: string, fallbackDecimals = 2): GridNumericFieldSpec {
  const prec = getFieldPrecision(colKey);
  if (prec) {
    return {
      kind: prec.storage === 0 ? 'integer' : 'decimal',
      decimals: Math.max(prec.display, prec.storage),
      int_digits: prec.intDigits ?? 5,
      allow_negative: false,
    };
  }
  return {
    kind: fallbackDecimals === 0 ? 'integer' : 'decimal',
    decimals: fallbackDecimals,
    int_digits: 6,
    allow_negative: false,
  };
}

export function sanitizeGridNumericTyping(raw: string, spec: GridNumericFieldSpec): TypingCheckResult {
  const normalized = raw.replace(/,/g, '.');
  if (normalized === '') return { accepted: true, value: '' };

  if (normalized.startsWith('-')) {
    if (!spec.allow_negative) {
      return { accepted: false, value: raw, message: 'No se admiten valores negativos.' };
    }
  }

  const pattern = spec.allow_negative ? /^-?[0-9]*\.?[0-9]*$/ : /^[0-9]*\.?[0-9]*$/;
  if (!pattern.test(normalized)) {
    return { accepted: false, value: raw, message: 'Ingrese solo números válidos.' };
  }

  const unsigned = normalized.startsWith('-') ? normalized.slice(1) : normalized;
  const [intPart = '', decPart] = unsigned.split('.');
  const maxInts = spec.int_digits ?? 6;
  if (intPart.length > maxInts) {
    return { accepted: false, value: raw, message: `Máximo ${maxInts} dígitos enteros.` };
  }

  const maxDec = spec.decimals ?? 2;
  if (decPart !== undefined) {
    if (maxDec === 0) {
      return { accepted: false, value: raw, message: 'Este campo solo admite enteros.' };
    }
    if (decPart.length > maxDec) {
      return { accepted: false, value: raw, message: `Máximo ${maxDec} decimales.` };
    }
  }

  return { accepted: true, value: normalized };
}

export function confirmGridNumericValue(raw: string, spec: GridNumericFieldSpec): NumericConfirmResult {
  const trimmed = raw.trim().replace(/,/g, '.');
  if (trimmed === '') return { ok: true, value: null };
  if (trimmed === '-' || trimmed === '.') {
    return { ok: false, value: null, message: 'Número incompleto.' };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return { ok: false, value: null, message: 'Valor numérico inválido.' };
  }
  if (!spec.allow_negative && parsed < 0) {
    return { ok: false, value: null, message: 'El valor no puede ser negativo.' };
  }
  if (spec.min !== undefined && parsed < spec.min) {
    return { ok: false, value: parsed, message: `Mínimo permitido: ${spec.min}.` };
  }
  if (spec.max !== undefined && parsed > spec.max) {
    return { ok: false, value: parsed, message: `Máximo permitido: ${spec.max}.` };
  }
  const dec = spec.decimals ?? 2;
  const factor = 10 ** dec;
  const rounded = Math.round((parsed + Number.EPSILON) * factor) / factor;
  return { ok: true, value: Object.is(rounded, -0) ? 0 : rounded };
}

export function sanitizeGridTextTyping(raw: string, spec: GridNumericFieldSpec): TypingCheckResult {
  let next = spec.uppercase ? raw.toUpperCase() : raw;
  if (spec.max_length && next.length > spec.max_length) {
    next = next.slice(0, spec.max_length);
    return {
      accepted: false,
      value: next,
      message: `Máximo ${spec.max_length} caracteres.`,
    };
  }
  return { accepted: true, value: next };
}

export function resolveGridNumericCommit(
  raw: string,
  spec: GridNumericFieldSpec,
  baselineValue: unknown
): { nextValue: unknown; accepted: boolean; rejectionMessage?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { nextValue: null, accepted: true };
  }
  const check = confirmGridNumericValue(trimmed, spec);
  if (!check.ok) {
    return {
      nextValue: baselineValue ?? null,
      accepted: false,
      rejectionMessage: check.message || 'Valor fuera de rango.',
    };
  }
  return { nextValue: check.value, accepted: true };
}
