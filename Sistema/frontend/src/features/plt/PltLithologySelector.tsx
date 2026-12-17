import React, { useEffect, useId, useMemo, useState } from 'react';
import { FormulaTooltipTrigger } from '../../components/Common/FormulaTooltip';
import { LITHOLOGY_CLASSIFICATION } from '../../utils/catalogData';
import {
  LITHOLOGY_GROUP_COLORS,
  normalizeLithologyGroup,
  resolveLithologyStyleEntry,
} from '../../utils/lithologyColors';
import { getContrastTextForHex } from './PltLithoBadge';
import { getPltFieldLimits, sanitizePltDecimal } from './PltNumericField';

interface PltLithologySelectorProps {
  lito1?: string | null;
  lito2?: string | null;
  lito3?: string | null;
  grupo?: string | null;
  factorK?: number | string | null;
  proyecto?: string | null;
  title?: string;
  showFormulas?: boolean;
  factorKInputId?: string;
  headerRight?: React.ReactNode;
  onChangeField: (
    key: 'litologia_1' | 'litologia_2' | 'litologia_3' | 'factor_conversion_k',
    value: any
  ) => void;
}

/**
 * Sub-bloque de Clasificación Litológica idéntico al estándar visual de Logueo (RunLithologySection):
 * - Selects Lito 1 / Lito 2 / Lito 3 con barra cromática lateral izquierda
 * - Tarjetas pill coloreadas para Grupo Litológico y Factor K (sin fallback falso a 10)
 * Reutilizado exactamente igual en Sección 2 (lote) y Sección 3 (individual).
 */
export default function PltLithologySelector({
  lito1,
  lito2,
  lito3,
  grupo,
  factorK,
  proyecto,
  title = 'Clasificación Litológica',
  showFormulas = true,
  factorKInputId,
  headerRight,
  onChangeField,
}: PltLithologySelectorProps) {
  const uid = useId();
  const l1Clean = String(lito1 || '').trim();
  const l2Clean = String(lito2 || '').trim();
  const l3Clean = String(lito3 || '').trim();

  const allLito1Options = useMemo(
    () => Array.from(new Set(LITHOLOGY_CLASSIFICATION.map((i) => i.unidad))).sort(),
    [LITHOLOGY_CLASSIFICATION.length]
  );

  const lito2Options = useMemo(() => {
    if (!l1Clean) return [];
    return Array.from(
      new Set(
        LITHOLOGY_CLASSIFICATION.filter((i) => i.unidad === l1Clean).map(
          (i) => i.litologia
        )
      )
    ).sort();
  }, [l1Clean]);

  const lito3Options = useMemo(() => {
    if (!l1Clean || !l2Clean) return [];
    return Array.from(
      new Set(
        LITHOLOGY_CLASSIFICATION.filter(
          (i) => i.unidad === l1Clean && i.litologia === l2Clean
        ).map((i) => i.codigo)
      )
    ).sort();
  }, [l1Clean, l2Clean]);

  const l1List =
    l1Clean && !allLito1Options.includes(l1Clean)
      ? [l1Clean, ...allLito1Options]
      : allLito1Options;
  const l2List =
    l2Clean && !lito2Options.includes(l2Clean)
      ? [l2Clean, ...lito2Options]
      : lito2Options;
  const l3List =
    l3Clean && !lito3Options.includes(l3Clean)
      ? [l3Clean, ...lito3Options]
      : lito3Options;

  const isLito2Disabled = !l1Clean && !l2Clean;
  const isLito3Disabled = (!l1Clean || !l2Clean) && !l3Clean;

  const groupClean = String(grupo || '').trim();
  const groupKey = normalizeLithologyGroup(groupClean);
  const hasGroupColor = Boolean(groupClean && groupKey !== 'DESCONOCIDO');
  const groupPalette = LITHOLOGY_GROUP_COLORS[groupKey];
  const groupContrastText = hasGroupColor
    ? getContrastTextForHex(groupPalette.bg)
    : undefined;

  const kLimits = useMemo(() => getPltFieldLimits('factor_conversion_k'), []);
  const formatK = (v: unknown) => {
    if (v === null || v === undefined || v === '') return '';
    const n = Number(v);
    return Number.isFinite(n) ? String(n) : '';
  };

  const [kDraft, setKDraft] = useState<string>(() => formatK(factorK));
  const [kFocused, setKFocused] = useState(false);
  const [kHint, setKHint] = useState<string | null>(null);
  const resolvedFactorKId = factorKInputId || `${uid}-factor_k`;

  useEffect(() => {
    if (!kFocused) {
      setKDraft(formatK(factorK));
      setKHint(null);
    }
  }, [factorK, kFocused]);

  const kNum = useMemo(() => {
    const t = kDraft.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }, [kDraft]);

  const kOutOfBounds = kNum !== null && (kNum < 5 || kNum > 30);

  const boxStyle = hasGroupColor
    ? {
        backgroundColor: groupPalette.bg,
        borderColor: groupPalette.solid,
      }
    : undefined;

  return (
    <div className="plt-subblock-surface rounded-xl border p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5">
        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
          {title}
        </span>
        {headerRight}
      </div>

      {/* Selects Lito 1 / Lito 2 / Lito 3 con barra lateral cromática izquierda (estilo Logueo) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {(
          [
            {
              key: 'litologia_1' as const,
              label: 'Lito 1',
              val: l1Clean,
              opts: l1List,
              disabled: false,
            },
            {
              key: 'litologia_2' as const,
              label: 'Lito 2',
              val: l2Clean,
              opts: l2List,
              disabled: isLito2Disabled,
            },
            {
              key: 'litologia_3' as const,
              label: 'Lito 3',
              val: l3Clean,
              opts: l3List,
              disabled: isLito3Disabled,
            },
          ] as const
        ).map((item) => {
          const style = resolveLithologyStyleEntry(item.val, proyecto);
          const selectId = `${uid}-${item.key}`;
          return (
            <div
              key={item.key}
              className={`min-w-0 space-y-1 ${item.disabled ? 'opacity-55' : ''}`}
              title={style?.name || item.label}
            >
              <label
                htmlFor={selectId}
                className="flex min-h-[18px] items-center truncate text-[11px] font-bold uppercase tracking-wider text-slate-400"
              >
                {item.label}
              </label>
              <div className="plt-input-surface flex h-[34px] items-stretch overflow-hidden rounded-lg border transition-colors focus-within:ring-1 focus-within:ring-sky-500/60">
                <span
                  aria-hidden="true"
                  className="w-2.5 shrink-0 border-r border-navy-800/40 transition-colors"
                  style={{ backgroundColor: style?.bg || '#94a3b8' }}
                />
                <select
                  id={selectId}
                  value={item.val}
                  disabled={item.disabled}
                  onChange={(e) => onChangeField(item.key, e.target.value)}
                  className={`w-full min-w-0 bg-transparent px-2 py-1 font-mono text-xs font-black text-slate-100 focus:outline-none ${
                    item.disabled ? 'cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <option value="" className="bg-navy-950 text-slate-400">
                    {item.disabled ? 'Bloq.' : '—'}
                  </option>
                  {item.opts.map((opt) => (
                    <option
                      key={opt}
                      value={opt}
                      className="bg-navy-950 text-slate-100"
                    >
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </div>

      {/* Grupo Litológico + Factor K en cajas pill coloreadas idénticas a Logueo */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="min-w-0 space-y-1">
          <span className="flex min-h-[18px] items-center truncate text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Grupo Litológico
          </span>
          <div
            aria-readonly="true"
            style={boxStyle}
            className={`flex h-[36px] items-center justify-center rounded-lg border-[1.5px] px-2 font-mono text-xs font-black uppercase tracking-wide transition-colors ${
              hasGroupColor
                ? 'border-solid shadow-xs'
                : 'plt-computed-neutral border-dashed'
            }`}
          >
            <span style={hasGroupColor ? { color: groupContrastText } : undefined} className="truncate">
              {groupClean || '—'}
            </span>
          </div>
        </div>

        <div className="min-w-0 space-y-1">
          <label
            htmlFor={resolvedFactorKId}
            className="flex min-h-[18px] items-center justify-between gap-1 truncate text-[11px] font-bold uppercase tracking-wider text-slate-400"
          >
            <span>
              Factor K{proyecto ? ` (${proyecto})` : ''}
            </span>
            {(kHint || kOutOfBounds) && (
              <span className="text-[10px] font-bold text-rose-500">{kHint || 'Rango 5–30'}</span>
            )}
          </label>
          <FormulaTooltipTrigger
            formulaId="plt_factor_k"
            params={{
              l1: l1Clean,
              l2: l2Clean,
              l3: l3Clean,
              proyecto: proyecto || '',
              val: kNum ?? (factorK !== null && factorK !== undefined && String(factorK).trim() !== '' ? factorK : '—'),
            }}
            position="top"
            enabled={showFormulas}
          >
            <div
              style={kNum !== null && hasGroupColor ? boxStyle : undefined}
              className={`flex h-[36px] items-center justify-center rounded-lg border-[1.5px] px-2 transition-colors focus-within:ring-1 focus-within:ring-sky-500/60 ${
                kOutOfBounds
                  ? 'border-rose-500 bg-rose-500/15'
                  : kNum !== null && hasGroupColor
                  ? 'border-solid shadow-xs'
                  : kNum !== null
                  ? 'plt-computed-amber border-dashed'
                  : 'plt-computed-neutral border-dashed'
              }`}
            >
              <input
                id={resolvedFactorKId}
                aria-label={`Factor K${proyecto ? ` (${proyecto})` : ''}`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={kDraft}
                placeholder="—"
                title={showFormulas ? undefined : 'Factor de conversión K (derivado de litología o editable entre 5 y 30)'}
                style={
                  kNum !== null && hasGroupColor && !kOutOfBounds
                    ? { color: groupContrastText }
                    : undefined
                }
                onFocus={() => setKFocused(true)}
                onChange={(e) => {
                  const san = sanitizePltDecimal(
                    e.target.value,
                    kLimits.intDigits,
                    kLimits.decDigits
                  );
                  setKDraft(san);
                  if (!san) {
                    setKHint(null);
                    onChangeField('factor_conversion_k', null);
                  } else if (!san.endsWith('.')) {
                    const n = Number(san);
                    if (Number.isFinite(n)) {
                      if (n >= 5 && n <= 30) {
                        setKHint(null);
                        onChangeField('factor_conversion_k', n);
                      } else {
                        setKHint('Rango 5–30');
                      }
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  } else if (e.key === 'Escape') {
                    setKHint(null);
                    setKDraft(formatK(factorK));
                    e.currentTarget.blur();
                  }
                }}
                onWheel={(e) => e.currentTarget.blur()}
                onBlur={() => {
                  setKFocused(false);
                  const t = kDraft.trim();
                  if (!t) {
                    setKHint(null);
                    onChangeField('factor_conversion_k', null);
                    return;
                  }
                  const n = Number(t);
                  if (Number.isFinite(n)) {
                    const rounded = Number(n.toFixed(kLimits.decDigits));
                    if (rounded < 5 || rounded > 30) {
                      setKHint('Rango 5–30');
                      setKDraft(formatK(factorK));
                      return;
                    }
                    setKHint(null);
                    setKDraft(String(rounded));
                    onChangeField('factor_conversion_k', rounded);
                  } else {
                    setKHint(null);
                    setKDraft(formatK(factorK));
                  }
                }}
                className={`w-full bg-transparent text-center font-mono text-sm font-black tabular-nums placeholder:font-normal placeholder:text-slate-400 focus:outline-none ${
                  kNum !== null && !hasGroupColor ? 'text-amber-600 dark:text-amber-300' : 'text-slate-100'
                }`}
              />
            </div>
          </FormulaTooltipTrigger>
        </div>
      </div>
    </div>
  );
}
