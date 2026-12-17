/**
 * Paleta cromática única y estandarizada para Tipo / Grupo Litológico en todo el ecosistema GEMA
 * (Intrusivos, Sedimentarias, Metamórficas, Brechas, Endoskarn y Sin clasificar).
 *
 * Basada en los colores oficiales de catálogo de GEMA, llevados a tonos base vivos y equilibrados
 * para mantener identidad visual y legibilidad consistente tanto en modo oscuro como en modo claro.
 *
 * Escala:
 * - INTRUSIVOS:    Rosa Intenso   (#ec4899)
 * - SEDIMENTARIOS: Cian Vivo      (#06b6d4)
 * - METAMORFICAS:  Verde Lima     (#84cc16)
 * - BRECHAS:       Ámbar Dorado   (#f59e0b)
 * - ENDOSKARN:     Púrpura        (#9333ea)
 * - DESCONOCIDO:   Pizarra Neutro (#64748b)
 */

export type CanonicalLithoUnitKey =
  | 'INTRUSIVOS'
  | 'SEDIMENTARIOS'
  | 'METAMORFICAS'
  | 'BRECHAS'
  | 'ENDOSKARN'
  | 'DESCONOCIDO';

export interface UnifiedLithoUnitEntry {
  key: CanonicalLithoUnitKey;
  label: string;
  /** Hex base equilibrado para gráficos, barras, SVG, selectores y badges */
  hex: string;
  /** RGB base para variables CSS y superficies translúcidas */
  rgb: string;
  /** Color de texto de alto contraste sobre el hex sólido */
  solidInk: string;
  /** Fondo translúcido para áreas/series */
  fill: string;
  /** Barra sólida en gráficos (inmune a overrides de modo claro) */
  bar: string;
  /** Badge sólido vibrante (tablas PLT, celdas de grupo y cabeceras) */
  badge: string;
  /** Chip tintado de alta legibilidad (catálogos, paneles, etiquetas) */
  chip: string;
  /** Superficie con borde destacado */
  surface: string;
  /** Texto temático legible en claro y oscuro */
  text: string;
  /** Clase Tailwind de apoyo para textos simples */
  textClass: string;
}

export const UNIFIED_LITHO_UNIT_PALETTE: Record<CanonicalLithoUnitKey, UnifiedLithoUnitEntry> = {
  INTRUSIVOS: {
    key: 'INTRUSIVOS',
    label: 'Intrusivos',
    hex: '#ec4899',
    rgb: '236, 72, 153',
    solidInk: '#ffffff',
    fill: 'rgba(236, 72, 153, 0.22)',
    bar: 'litho-bar litho-intrusivos',
    badge: 'litho-badge litho-intrusivos',
    chip: 'litho-chip litho-intrusivos',
    surface: 'litho-surface litho-intrusivos',
    text: 'litho-text litho-intrusivos',
    textClass: 'text-pink-600 dark:text-pink-400',
  },
  SEDIMENTARIOS: {
    key: 'SEDIMENTARIOS',
    label: 'Sedimentarias',
    hex: '#06b6d4',
    rgb: '6, 182, 212',
    solidInk: '#ffffff',
    fill: 'rgba(6, 182, 212, 0.22)',
    bar: 'litho-bar litho-sedimentarios',
    badge: 'litho-badge litho-sedimentarios',
    chip: 'litho-chip litho-sedimentarios',
    surface: 'litho-surface litho-sedimentarios',
    text: 'litho-text litho-sedimentarios',
    textClass: 'text-cyan-600 dark:text-cyan-400',
  },
  METAMORFICAS: {
    key: 'METAMORFICAS',
    label: 'Metamórficas',
    hex: '#84cc16',
    rgb: '132, 204, 22',
    solidInk: '#1a2e05',
    fill: 'rgba(132, 204, 22, 0.22)',
    bar: 'litho-bar litho-metamorficas',
    badge: 'litho-badge litho-metamorficas',
    chip: 'litho-chip litho-metamorficas',
    surface: 'litho-surface litho-metamorficas',
    text: 'litho-text litho-metamorficas',
    textClass: 'text-lime-700 dark:text-lime-400',
  },
  BRECHAS: {
    key: 'BRECHAS',
    label: 'Brechas',
    hex: '#f59e0b',
    rgb: '245, 158, 11',
    solidInk: '#451a03',
    fill: 'rgba(245, 158, 11, 0.22)',
    bar: 'litho-bar litho-brechas',
    badge: 'litho-badge litho-brechas',
    chip: 'litho-chip litho-brechas',
    surface: 'litho-surface litho-brechas',
    text: 'litho-text litho-brechas',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  ENDOSKARN: {
    key: 'ENDOSKARN',
    label: 'Endoskarn',
    hex: '#9333ea',
    rgb: '147, 51, 234',
    solidInk: '#ffffff',
    fill: 'rgba(147, 51, 234, 0.22)',
    bar: 'litho-bar litho-endoskarn',
    badge: 'litho-badge litho-endoskarn',
    chip: 'litho-chip litho-endoskarn',
    surface: 'litho-surface litho-endoskarn',
    text: 'litho-text litho-endoskarn',
    textClass: 'text-purple-600 dark:text-purple-400',
  },
  DESCONOCIDO: {
    key: 'DESCONOCIDO',
    label: 'Sin clasificar',
    hex: '#64748b',
    rgb: '100, 116, 139',
    solidInk: '#ffffff',
    fill: 'rgba(100, 116, 139, 0.16)',
    bar: 'litho-bar litho-desconocido',
    badge: 'litho-badge litho-desconocido',
    chip: 'litho-chip litho-desconocido',
    surface: 'litho-surface litho-desconocido',
    text: 'litho-text litho-desconocido',
    textClass: 'text-slate-600 dark:text-slate-400',
  },
};

export function normalizeLithologyUnitKey(rawGroup: string | undefined | null): CanonicalLithoUnitKey {
  const g = String(rawGroup || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  if (!g) return 'DESCONOCIDO';
  if (g.includes('ENDOSKARN') || g === 'ENDO') return 'ENDOSKARN';
  if (g.includes('EXOSKARN') || g.includes('METAMORF') || g.includes('ALTERAD') || g === 'SKARN') {
    return 'METAMORFICAS';
  }
  if (g.includes('INTRUS')) return 'INTRUSIVOS';
  if (g.includes('SEDIMENT') || g.includes('CARBONAT')) return 'SEDIMENTARIOS';
  if (g.includes('BRECH')) return 'BRECHAS';
  return 'DESCONOCIDO';
}

export function getLithologyUnitEntry(rawGroup: string | undefined | null): UnifiedLithoUnitEntry {
  return UNIFIED_LITHO_UNIT_PALETTE[normalizeLithologyUnitKey(rawGroup)];
}

/** Construye un mapa con ambas variantes de clave (`SEDIMENTARIOS` y `SEDIMENTARIAS`) para APIs y resúmenes. */
export function buildPltUnitPaletteMap(): Record<
  string,
  { label: string; bar: string; hex: string; badge: string; chip: string; text: string }
> {
  const mapEntry = (entry: UnifiedLithoUnitEntry) => ({
    label: entry.label,
    bar: entry.bar,
    hex: entry.hex,
    badge: entry.badge,
    chip: entry.chip,
    text: entry.text,
  });

  return {
    INTRUSIVOS: mapEntry(UNIFIED_LITHO_UNIT_PALETTE.INTRUSIVOS),
    SEDIMENTARIAS: mapEntry(UNIFIED_LITHO_UNIT_PALETTE.SEDIMENTARIOS),
    SEDIMENTARIOS: mapEntry(UNIFIED_LITHO_UNIT_PALETTE.SEDIMENTARIOS),
    METAMORFICAS: mapEntry(UNIFIED_LITHO_UNIT_PALETTE.METAMORFICAS),
    BRECHAS: mapEntry(UNIFIED_LITHO_UNIT_PALETTE.BRECHAS),
    ENDOSKARN: mapEntry(UNIFIED_LITHO_UNIT_PALETTE.ENDOSKARN),
    DESCONOCIDO: mapEntry(UNIFIED_LITHO_UNIT_PALETTE.DESCONOCIDO),
  };
}
