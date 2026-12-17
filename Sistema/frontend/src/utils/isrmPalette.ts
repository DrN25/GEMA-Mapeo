/**
 * Paleta cromática única y estandarizada para la clasificación de resistencia ISRM (R0–R6, Suelo).
 * Basada en el catálogo oficial de Resistencia Uniaxial (ISRM) de GEMA Logueo con colores base
 * equilibrados y consistentes en modo oscuro y modo claro en todo el ecosistema GEMA.
 *
 * Escala:
 * - R6 (Extremadamente resistente): Esmeralda (#10b981)
 * - R5 (Muy resistente):            Verde Agua / Teal (#14b8a6)
 * - R4 (Resistente):                Cian (#06b6d4)
 * - R3 (Moderadamente resistente):  Amarillo Dorado (#eab308)
 * - R2 (Débil):                     Naranja (#f97316)
 * - R1 (Muy débil):                 Rojo Coral / Rosa (#f43f5e)
 * - R0 (Extremadamente débil):      Rojo Intenso (#dc2626)
 * - Suelo / Sin clasificar:         Pizarra neutro (#64748b)
 */

export type CanonicalIsrmKey =
  | 'R0'
  | 'R1'
  | 'R2'
  | 'R3'
  | 'R4'
  | 'R5'
  | 'R6'
  | 'SUELO'
  | 'NONE';

export type IsrmTone =
  | 'danger'
  | 'rose'
  | 'orange'
  | 'amber'
  | 'cyan'
  | 'teal'
  | 'emerald'
  | 'neutral';

export interface UnifiedIsrmPaletteEntry {
  key: CanonicalIsrmKey;
  /** Hex base vivo usado en SVG, Canvas y gráficos */
  hex: string;
  /** RGB base para sombras e indicadores en CSS */
  rgb: string;
  /** Barra sólida en gráficos (independiente de overrides oscuros de modo claro) */
  bar: string;
  /** Badge sólido vibrante (tablas PLT, modales y cabeceras) */
  badge: string;
  /** Chip tintado de alta legibilidad (catálogos, paneles de estado, alertas) */
  chip: string;
  /** Superficie computada con borde discontinuo (PLT Registro, Estación interactiva) */
  surface: string;
  /** Botón sólido activo en selectores ISRM */
  activeButton: string;
  /** Clase de texto con contraste seguro en claro y oscuro */
  text: string;
  tone: IsrmTone;
}

export const UNIFIED_ISRM_PALETTE: Record<CanonicalIsrmKey, UnifiedIsrmPaletteEntry> = {
  R0: {
    key: 'R0',
    hex: '#dc2626',
    rgb: '220, 38, 38',
    bar: 'isrm-bar isrm-r0',
    badge: 'isrm-badge isrm-r0',
    chip: 'isrm-chip isrm-r0',
    surface: 'isrm-surface isrm-r0',
    activeButton: 'isrm-btn isrm-r0',
    text: 'isrm-text isrm-r0',
    tone: 'danger',
  },
  R1: {
    key: 'R1',
    hex: '#f43f5e',
    rgb: '244, 63, 94',
    bar: 'isrm-bar isrm-r1',
    badge: 'isrm-badge isrm-r1',
    chip: 'isrm-chip isrm-r1',
    surface: 'isrm-surface isrm-r1',
    activeButton: 'isrm-btn isrm-r1',
    text: 'isrm-text isrm-r1',
    tone: 'rose',
  },
  R2: {
    key: 'R2',
    hex: '#f97316',
    rgb: '249, 115, 22',
    bar: 'isrm-bar isrm-r2',
    badge: 'isrm-badge isrm-r2',
    chip: 'isrm-chip isrm-r2',
    surface: 'isrm-surface isrm-r2',
    activeButton: 'isrm-btn isrm-r2',
    text: 'isrm-text isrm-r2',
    tone: 'orange',
  },
  R3: {
    key: 'R3',
    hex: '#eab308',
    rgb: '234, 179, 8',
    bar: 'isrm-bar isrm-r3',
    badge: 'isrm-badge isrm-r3',
    chip: 'isrm-chip isrm-r3',
    surface: 'isrm-surface isrm-r3',
    activeButton: 'isrm-btn isrm-r3',
    text: 'isrm-text isrm-r3',
    tone: 'amber',
  },
  R4: {
    key: 'R4',
    hex: '#06b6d4',
    rgb: '6, 182, 212',
    bar: 'isrm-bar isrm-r4',
    badge: 'isrm-badge isrm-r4',
    chip: 'isrm-chip isrm-r4',
    surface: 'isrm-surface isrm-r4',
    activeButton: 'isrm-btn isrm-r4',
    text: 'isrm-text isrm-r4',
    tone: 'cyan',
  },
  R5: {
    key: 'R5',
    hex: '#14b8a6',
    rgb: '20, 184, 166',
    bar: 'isrm-bar isrm-r5',
    badge: 'isrm-badge isrm-r5',
    chip: 'isrm-chip isrm-r5',
    surface: 'isrm-surface isrm-r5',
    activeButton: 'isrm-btn isrm-r5',
    text: 'isrm-text isrm-r5',
    tone: 'teal',
  },
  R6: {
    key: 'R6',
    hex: '#10b981',
    rgb: '16, 185, 129',
    bar: 'isrm-bar isrm-r6',
    badge: 'isrm-badge isrm-r6',
    chip: 'isrm-chip isrm-r6',
    surface: 'isrm-surface isrm-r6',
    activeButton: 'isrm-btn isrm-r6',
    text: 'isrm-text isrm-r6',
    tone: 'emerald',
  },
  SUELO: {
    key: 'SUELO',
    hex: '#64748b',
    rgb: '100, 116, 139',
    bar: 'isrm-bar isrm-suelo',
    badge: 'isrm-badge isrm-suelo',
    chip: 'isrm-chip isrm-suelo',
    surface: 'isrm-surface isrm-suelo',
    activeButton: 'isrm-btn isrm-suelo',
    text: 'isrm-text isrm-suelo',
    tone: 'neutral',
  },
  NONE: {
    key: 'NONE',
    hex: '#64748b',
    rgb: '100, 116, 139',
    bar: 'isrm-bar isrm-none',
    badge: 'isrm-badge isrm-none',
    chip: 'isrm-chip isrm-none',
    surface: 'isrm-surface isrm-none',
    activeButton: 'isrm-btn isrm-none',
    text: 'isrm-text isrm-none',
    tone: 'neutral',
  },
};

export function normalizeIsrmCode(raw?: string | number | null): CanonicalIsrmKey {
  const clean = String(raw ?? '').trim().toUpperCase();
  if (clean === 'R0' || clean === 'R1' || clean === 'R2' || clean === 'R3' || clean === 'R4' || clean === 'R5' || clean === 'R6') {
    return clean;
  }
  if (clean === 'SUELO') return 'SUELO';
  return 'NONE';
}

export function getUnifiedIsrmEntry(raw?: string | number | null): UnifiedIsrmPaletteEntry {
  return UNIFIED_ISRM_PALETTE[normalizeIsrmCode(raw)];
}

/**
 * Mapa compatible con los consumidores actuales que indexan por 'R0'..'R6', 'Suelo', 'SUELO' o 'Sin clase'.
 */
export const ISRM_PALETTE: Record<string, UnifiedIsrmPaletteEntry> = {
  R0: UNIFIED_ISRM_PALETTE.R0,
  R1: UNIFIED_ISRM_PALETTE.R1,
  R2: UNIFIED_ISRM_PALETTE.R2,
  R3: UNIFIED_ISRM_PALETTE.R3,
  R4: UNIFIED_ISRM_PALETTE.R4,
  R5: UNIFIED_ISRM_PALETTE.R5,
  R6: UNIFIED_ISRM_PALETTE.R6,
  Suelo: UNIFIED_ISRM_PALETTE.SUELO,
  SUELO: UNIFIED_ISRM_PALETTE.SUELO,
  'Sin clase': UNIFIED_ISRM_PALETTE.NONE,
};

/**
 * Estilo inline para celdas de grilla (ej. Logueo LGG / Mapeo) respetando el color exacto R0–R6 en dark y light.
 */
export function getIsrmGridCellStyle(raw: string | number | null | undefined, darkMode: boolean): {
  backgroundColor: string;
  color: string;
} {
  const key = normalizeIsrmCode(raw);
  if (key === 'NONE') {
    return darkMode
      ? { backgroundColor: 'rgba(168, 85, 247, 0.05)', color: '#cbd5e1' }
      : { backgroundColor: 'rgba(0, 0, 0, 0.02)', color: '#64748b' };
  }

  const LIGHT_CELL: Record<Exclude<CanonicalIsrmKey, 'NONE'>, { bg: string; fg: string }> = {
    R6: { bg: '#d1fae5', fg: '#065f46' },
    R5: { bg: '#ccfbf1', fg: '#115e59' },
    R4: { bg: '#cffafe', fg: '#155e75' },
    R3: { bg: '#fef9c3', fg: '#854d0e' },
    R2: { bg: '#ffedd5', fg: '#9a3412' },
    R1: { bg: '#ffe4e6', fg: '#9f1239' },
    R0: { bg: '#fee2e2', fg: '#991b1b' },
    SUELO: { bg: '#f1f5f9', fg: '#334155' },
  };

  const DARK_CELL: Record<Exclude<CanonicalIsrmKey, 'NONE'>, { bg: string; fg: string }> = {
    R6: { bg: 'rgba(16, 185, 129, 0.16)', fg: '#6ee7b7' },
    R5: { bg: 'rgba(20, 184, 166, 0.16)', fg: '#5eead4' },
    R4: { bg: 'rgba(6, 182, 212, 0.16)', fg: '#67e8f9' },
    R3: { bg: 'rgba(234, 179, 8, 0.16)', fg: '#fde047' },
    R2: { bg: 'rgba(249, 115, 22, 0.18)', fg: '#fdba74' },
    R1: { bg: 'rgba(244, 63, 94, 0.18)', fg: '#fda4af' },
    R0: { bg: 'rgba(220, 38, 38, 0.20)', fg: '#fca5a5' },
    SUELO: { bg: 'rgba(100, 116, 139, 0.18)', fg: '#cbd5e1' },
  };

  const palette = darkMode ? DARK_CELL[key] : LIGHT_CELL[key];
  return { backgroundColor: palette.bg, color: palette.fg };
}
