import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { getFieldPrecision } from '../../utils/numericPrecision';

export interface PltNumericLimits {
  intDigits: number;
  decDigits: number;
}

/**
 * Obtiene topes de dígitos enteros y decimales desde el SSOT numericPrecision.
 * Permite escribir hasta max(display, storage) decimales para no cortar datos válidos de BD
 * (ej. espesor_d y longitud_l con 2 decimales en Numeric(5,2)/(6,2)).
 */
export function getPltFieldLimits(field: string): PltNumericLimits {
  const p = getFieldPrecision(field);
  if (!p) return { intDigits: 5, decDigits: 2 };
  return {
    intDigits: p.intDigits ?? 5,
    decDigits: Math.max(p.display, p.storage),
  };
}

/**
 * Sanitiza entrada decimal positiva: convierte coma -> punto, impide letras/negativos
 * y trunca a `intDigits` enteros y `decDigits` decimales.
 */
export function sanitizePltDecimal(
  raw: string,
  intDigits: number,
  decDigits: number
): string {
  const replaced = raw.replace(/,/g, '.');
  const cleaned = replaced.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';

  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) {
    return cleaned.slice(0, intDigits);
  }

  const intPart = (cleaned.slice(0, firstDot) || '0').slice(0, intDigits);
  const decRaw = cleaned.slice(firstDot + 1).replace(/\./g, '');
  if (decDigits <= 0) return intPart;
  return `${intPart}.${decRaw.slice(0, decDigits)}`;
}

function formatInitial(v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  return String(v).trim();
}

interface PltNumericFieldProps {
  id?: string;
  label?: string;
  unit?: string;
  field: string;
  value: unknown;
  onCommit: (nextValue: number | null) => void;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  showStepper?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  compact?: boolean;
  hint?: string;
  warning?: string | null;
  error?: string | null;
  accent?: 'default' | 'rose' | 'amber' | 'sky' | 'emerald';
  align?: 'left' | 'center' | 'right';
}

/**
 * Campo numérico estandarizado para Mapeo PLT siguiendo PolicyNumericField (Logueo) + VentanaForm:
 * - Preserva `draft` local durante la escritura (nunca traga `.` ni `.0` mientras se escribe).
 * - Respeta exactamente intDigits y decDigits del SSOT numericPrecision.
 * - Soporta steppers -/+ sincronizados y coherencia de contraste en Dark & Light Mode.
 */
export default function PltNumericField({
  id,
  label,
  unit,
  field,
  value,
  onCommit,
  placeholder = '—',
  min,
  max,
  step = 0.1,
  showStepper = false,
  readOnly = false,
  disabled = false,
  compact = false,
  hint,
  warning,
  error,
  accent = 'default',
  align = 'right',
}: PltNumericFieldProps) {
  const limits = useMemo(() => getPltFieldLimits(field), [field]);
  const [draft, setDraft] = useState<string>(() => formatInitial(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatInitial(value));
    }
  }, [value, focused]);

  const commitText = (raw: string) => {
    const trimmed = raw.trim().replace(',', '.');
    if (!trimmed) {
      setDraft('');
      onCommit(null);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setDraft(formatInitial(value));
      return;
    }
    const rounded = Number(parsed.toFixed(limits.decDigits));
    setDraft(String(rounded));
    onCommit(rounded);
  };

  const applyStep = (delta: number) => {
    if (readOnly || disabled) return;
    const base = Number(String(draft || value || '0').replace(',', '.'));
    const cur = Number.isFinite(base) ? base : 0;
    let next = Number((cur + delta).toFixed(limits.decDigits));
    if (min !== undefined && next < min) next = min;
    if (max !== undefined && next > max) next = max;
    const nextStr = sanitizePltDecimal(String(next), limits.intDigits, limits.decDigits);
    const committed = nextStr ? Number(nextStr) : null;
    setDraft(committed !== null ? String(committed) : '');
    onCommit(committed);
  };

  const numericCurrent = useMemo(() => {
    const s = draft.trim().replace(',', '.');
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }, [draft]);

  const outOfRangeMsg = useMemo(() => {
    if (numericCurrent === null) return null;
    if (min !== undefined && numericCurrent < min) return `Mín. ${min}`;
    if (max !== undefined && numericCurrent > max) return `Máx. ${max}`;
    return null;
  }, [numericCurrent, min, max]);

  const effectiveError = error || outOfRangeMsg;

  const borderCls = effectiveError
    ? 'border-rose-500/80 ring-1 ring-rose-500/30'
    : warning
    ? 'border-amber-500/80 ring-1 ring-amber-500/25'
    : accent === 'rose'
    ? 'border-rose-500/45 focus-within:border-rose-500'
    : accent === 'amber'
    ? 'border-amber-500/45 focus-within:border-amber-500'
    : accent === 'sky'
    ? 'border-sky-500/45 focus-within:border-sky-500'
    : accent === 'emerald'
    ? 'border-emerald-500/45 focus-within:border-emerald-500'
    : 'border-navy-700/80 focus-within:border-sky-500 focus-within:ring-1 focus-within:ring-sky-500/40';

  const alignCls =
    align === 'center' ? 'text-center' : align === 'left' ? 'text-left' : 'text-right';

  return (
    <div className="min-w-0 space-y-1">
      {(label || unit) && (
        <div className="flex items-center justify-between gap-1">
          {label && (
            <label
              htmlFor={id}
              className="truncate text-[11px] font-bold uppercase tracking-wide text-slate-400"
            >
              {label}
            </label>
          )}
          {unit && (
            <span className="shrink-0 font-mono text-[10px] font-bold text-slate-500">
              {unit}
            </span>
          )}
        </div>
      )}

      <div
        className={`plt-input-surface flex items-stretch overflow-hidden rounded-lg border transition-colors ${borderCls} ${
          disabled ? 'opacity-50' : ''
        }`}
      >
        {showStepper && !readOnly && (
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => applyStep(-step)}
            aria-label={`Disminuir ${label || field}`}
            className="flex shrink-0 items-center justify-center border-r border-navy-700/70 px-2 text-slate-400 transition-colors hover:bg-navy-800 hover:text-slate-100 disabled:pointer-events-none"
          >
            <Minus size={12} />
          </button>
        )}

        <input
          id={id}
          type="text"
          inputMode="decimal"
          readOnly={readOnly}
          disabled={disabled}
          value={draft}
          placeholder={placeholder}
          title={hint || `${limits.intDigits} ent. · máx. ${limits.decDigits} dec.`}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            const sanitized = sanitizePltDecimal(
              e.target.value,
              limits.intDigits,
              limits.decDigits
            );
            setDraft(sanitized);
            if (!sanitized) {
              onCommit(null);
            } else if (!sanitized.endsWith('.')) {
              const n = Number(sanitized);
              if (Number.isFinite(n)) onCommit(n);
            }
          }}
          onBlur={() => {
            setFocused(false);
            commitText(draft);
          }}
          className={`min-w-0 w-full bg-transparent font-mono font-semibold text-slate-100 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:outline-none ${alignCls} ${
            compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs'
          }`}
        />

        {showStepper && !readOnly && (
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => applyStep(step)}
            aria-label={`Aumentar ${label || field}`}
            className="flex shrink-0 items-center justify-center border-l border-navy-700/70 px-2 text-slate-400 transition-colors hover:bg-navy-800 hover:text-slate-100 disabled:pointer-events-none"
          >
            <Plus size={12} />
          </button>
        )}
      </div>

      {(effectiveError || warning) && (
        <p
          className={`text-[10px] font-semibold leading-tight ${
            effectiveError
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-amber-600 dark:text-amber-400'
          }`}
        >
          {effectiveError || warning}
        </p>
      )}
    </div>
  );
}
