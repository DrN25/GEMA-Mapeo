import React from 'react';
import {
  LITHOLOGY_GROUP_COLORS,
  normalizeLithologyGroup,
  resolveLithologyStyleEntry,
} from '../../utils/lithologyColors';

/** Contrast checker YIQ igual a Logueo para garantizar legibilidad WCAG AA sobre cualquier color hex. */
export function getContrastTextForHex(hex: string | undefined | null): string {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#0f172a';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 150 ? '#0f172a' : '#ffffff';
}

interface PltLithoBadgeProps {
  code?: string | null;
  proyecto?: string | null;
  fallbackCode?: string | null;
  grupo?: string | null;
  size?: 'xs' | 'sm';
  className?: string;
}

/**
 * Insignia cromática oficial GEMA para códigos litológicos (MZB, LMT, GSK, TBX, etc.).
 * Sin círculos internos: relleno sólido oficial y texto contrastado.
 */
export function PltLithoBadge({
  code,
  proyecto,
  fallbackCode,
  grupo,
  size = 'sm',
  className = '',
}: PltLithoBadgeProps) {
  const clean = String(code || '').trim();
  if (!clean || clean === '-' || clean === '—' || clean === '-1') {
    return (
      <span className={`font-mono text-[11px] text-slate-400 ${className}`}>—</span>
    );
  }

  const entry =
    resolveLithologyStyleEntry(clean, proyecto) ||
    (fallbackCode ? resolveLithologyStyleEntry(fallbackCode, proyecto) : null) ||
    (grupo ? resolveLithologyStyleEntry(grupo, proyecto) : null);

  const sizeCls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px] rounded'
      : 'px-2 py-0.5 text-[11px] rounded-md';

  if (!entry) {
    return (
      <span
        className={`inline-flex items-center border border-navy-700/70 bg-navy-900/50 font-mono font-bold text-slate-200 ${sizeCls} ${className}`}
      >
        {clean}
      </span>
    );
  }

  return (
    <span
      title={`${clean} — ${entry.name}`}
      style={{
        backgroundColor: entry.bg,
        color: getContrastTextForHex(entry.bg),
        borderColor: 'rgba(15, 23, 42, 0.24)',
      }}
      className={`inline-flex max-w-full items-center border font-mono font-extrabold tracking-tight shadow-xs ${sizeCls} ${className}`}
    >
      <span className="truncate">{clean}</span>
    </span>
  );
}

interface PltUnitBadgeProps {
  grupo?: string | null;
  size?: 'xs' | 'sm';
  className?: string;
}

/**
 * Insignia cromática oficial para Unidades / Grupos Litológicos (INTRUSIVOS, SEDIMENTARIOS, etc.).
 * Sin círculos internos.
 */
export function PltUnitBadge({
  grupo,
  size = 'sm',
  className = '',
}: PltUnitBadgeProps) {
  const clean = String(grupo || '').trim();
  if (!clean || clean === '—') {
    return <span className={`font-mono text-[11px] text-slate-400 ${className}`}>—</span>;
  }

  const key = normalizeLithologyGroup(clean);
  const groupTheme = LITHOLOGY_GROUP_COLORS[key];
  const sizeCls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px] rounded'
      : 'px-2 py-0.5 text-[11px] rounded-md';

  return (
    <span
      title={groupTheme.label}
      style={{
        backgroundColor: groupTheme.bg,
        color: getContrastTextForHex(groupTheme.bg),
        borderColor: groupTheme.solid,
      }}
      className={`inline-flex items-center border font-mono font-extrabold uppercase tracking-tight shadow-xs ${sizeCls} ${className}`}
    >
      <span className="truncate">{clean}</span>
    </span>
  );
}

/**
 * Obtiene el color acento principal dada una combinación lito1/lito2/lito3/grupo.
 */
export function getLithoAccentColor(
  l1?: string | null,
  l2?: string | null,
  l3?: string | null,
  grupo?: string | null,
  proyecto?: string | null
): { bg: string; text: string; name: string } | null {
  const candidates = [l3, l2, l1, grupo];
  for (const c of candidates) {
    const clean = String(c || '').trim();
    if (!clean || clean === '-' || clean === 'NR' || clean === '-1') continue;
    const entry = resolveLithologyStyleEntry(clean, proyecto);
    if (entry) return entry;
  }
  return null;
}
