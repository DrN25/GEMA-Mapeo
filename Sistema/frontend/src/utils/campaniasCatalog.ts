/**
 * utils/campaniasCatalog.ts — SSOT del catálogo de campañas.
 *
 * VentanaForm lo usa para el select y qaQcRules para validar la coherencia
 * campaña ↔ fecha. Si en el futuro se carga dinámicamente desde el backend,
 * basta con reemplazar la fuente de este módulo.
 */

export interface CampaniaItem {
  id: number;
  label: string;
}

// Array reactivo poblado dinámicamente desde /catalogs/all -> dbo.Campañas.
export const CAMPANAS_HARDCODED: CampaniaItem[] = [];
// Lista dinámica de años de campaña extraída de BD (ej. ['2019', ..., '2026']), sin hardcodeos hasta 2028.
export const CAMPANA_YEAR_OPTIONS: string[] = [];

export function initCampaignCatalog(items: CampaniaItem[]) {
  CAMPANAS_HARDCODED.splice(0, CAMPANAS_HARDCODED.length, ...items);

  const years = Array.from(
    new Set(
      items
        .map((c) => {
          const m = String(c.label || '').match(/(\d{4})/);
          return m ? m[1] : null;
        })
        .filter((y): y is string => Boolean(y))
    )
  ).sort((a, b) => Number(b) - Number(a));
  CAMPANA_YEAR_OPTIONS.splice(0, CAMPANA_YEAR_OPTIONS.length, ...years);
}

/** Devuelve años disponibles desde BD, incorporando un valor histórico extra si existiera en fila. */
export function getCampaignYearOptions(extraYear?: string | number | null): string[] {
  const base = CAMPANA_YEAR_OPTIONS.length > 0 ? [...CAMPANA_YEAR_OPTIONS] : [];
  if (extraYear !== undefined && extraYear !== null && String(extraYear).trim() !== '') {
    const clean = String(extraYear).trim();
    if (!base.includes(clean)) base.unshift(clean);
  }
  return base;
}

/** Devuelve el año de una campaña dado su ID, o null si no se conoce. */
export function getCampaniaYear(campaniaId: number | string): number | null {
  const id = typeof campaniaId === 'number' ? campaniaId : parseInt(String(campaniaId), 10);
  const item = CAMPANAS_HARDCODED.find(c => c.id === id);
  if (!item) return null;
  const match = item.label.match(/(\d{4})/);
  return match ? parseInt(match[1], 10) : null;
}

/** Devuelve el ID de campaña dado su año (ej. 2026 → 7), o null si no se conoce. */
export function getCampaniaIdFromYear(year: number | string): number | null {
  const y = String(year).trim();
  if (!/^\d{4}$/.test(y)) return null;
  const item = CAMPANAS_HARDCODED.find(c => c.label.includes(y));
  return item ? item.id : null;
}
