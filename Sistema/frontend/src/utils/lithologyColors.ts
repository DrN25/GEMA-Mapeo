/**
 * Paleta oficial de colores litológicos unificada con GEMA-Logueo (Ferrobamba & Chalcobamba)
 * y utilidades de contraste accesible (WCAG) para gráficos y etiquetas.
 */

import {
  UNIFIED_LITHO_UNIT_PALETTE,
  normalizeLithologyUnitKey,
} from './lithologyUnitPalette';

export interface LithologyStyleEntry {
  name: string;
  bg: string;
  text: string;
}

export interface LithologyGroupColor {
  key: 'INTRUSIVOS' | 'SEDIMENTARIOS' | 'METAMORFICAS' | 'BRECHAS' | 'ENDOSKARN' | 'DESCONOCIDO';
  label: string;
  bg: string;
  text: string;
  solid: string;
  fill: string;
}

export const LITHOLOGY_STYLES: Record<string, LithologyStyleEntry> = {
  AN: { name: 'Andesita', bg: '#FFBF00', text: '#000000' },
  BX: { name: 'Brecha', bg: '#F6C270', text: '#000000' },
  DI: { name: 'Diorita', bg: '#DA9694', text: '#000000' },
  DIO_1: { name: 'Diorita 1', bg: '#DA9694', text: '#000000' },
  DIO_2: { name: 'Diorita 2', bg: '#DA9694', text: '#000000' },
  DIO_P: { name: 'Diorita porfírica', bg: '#DA9694', text: '#000000' },
  EGT: { name: 'Endoskarn de granate', bg: '#7030A0', text: '#FFFFFF' },
  ENDO: { name: 'Endoskarn', bg: '#7030A0', text: '#FFFFFF' },
  EPG: { name: 'Endoskarn epidótico', bg: '#7030A0', text: '#FFFFFF' },
  ESK: { name: 'Skarn de epidota', bg: '#BBDD55', text: '#000000' },
  GD: { name: 'Granodiorita', bg: '#C8BFE7', text: '#000000' },
  GSK: { name: 'Skarn de granate', bg: '#BBDD55', text: '#000000' },
  HBX: { name: 'Brecha hidrotermal', bg: '#FFDD99', text: '#000000' },
  HBX_CG: { name: 'Brecha crackle caliza granoblástica', bg: '#FFDD99', text: '#000000' },
  HBX_CI: { name: 'Brecha crackle intrusiva', bg: '#FFDD99', text: '#000000' },
  HBX_CM: { name: 'Brecha crackle mármol/caliza', bg: '#FFDD99', text: '#000000' },
  HBX_CP: { name: 'Brecha crackle caliza parda', bg: '#FFDD99', text: '#000000' },
  HBX_CS: { name: 'Brecha crackle lutita/hornfels', bg: '#FFDD99', text: '#000000' },
  HBX_MG: { name: 'Brecha matriz granate', bg: '#FFDD99', text: '#000000' },
  HBX_MI: { name: 'Brecha matriz intrusiva', bg: '#FFDD99', text: '#000000' },
  HBX_MM: { name: 'Brecha matriz mármol/magnetita', bg: '#FFDD99', text: '#000000' },
  HBX_MP: { name: 'Brecha matriz piroxeno', bg: '#FFDD99', text: '#000000' },
  HBX_MS: { name: 'Brecha matriz sulfuros/sílice', bg: '#FFDD99', text: '#000000' },
  HBX_P: { name: 'Brecha hidrotermal porfírica', bg: '#FFDD99', text: '#000000' },
  HBX_U: { name: 'Brecha hidrotermal indiferenciada', bg: '#FFDD99', text: '#000000' },
  HFL: { name: 'Hornfels', bg: '#73726E', text: '#FFFFFF' },
  LAM: { name: 'Lamprófido', bg: '#FFBF00', text: '#000000' },
  LMT: { name: 'Caliza', bg: '#BBFFFF', text: '#000000' },
  LMT_C: { name: 'Caliza carbonosa', bg: '#BBFFFF', text: '#000000' },
  LMT_M: { name: 'Caliza micrítica', bg: '#BBFFFF', text: '#000000' },
  LMT_MG: { name: 'Caliza magnésica', bg: '#BBFFFF', text: '#000000' },
  LMT_S: { name: 'Caliza sucia', bg: '#BBFFFF', text: '#000000' },
  LMT_S1: { name: 'Caliza sucia 1', bg: '#BBFFFF', text: '#000000' },
  LMT_S2: { name: 'Caliza sucia 2', bg: '#BBFFFF', text: '#000000' },
  LMT_S3: { name: 'Caliza sucia 3', bg: '#BBFFFF', text: '#000000' },
  LMT_S4: { name: 'Caliza sucia 4', bg: '#BBFFFF', text: '#000000' },
  LMT_U: { name: 'Caliza indiferenciada', bg: '#BBFFFF', text: '#000000' },
  MARA: { name: 'Caliza Mara', bg: '#89CFF0', text: '#000000' },
  MARA_BX: { name: 'Brecha Mara', bg: '#F4A460', text: '#000000' },
  MBC: { name: 'Mármol con calcosilicatos', bg: '#0070FF', text: '#FFFFFF' },
  MBF: { name: 'Monzonita biotítica félsica', bg: '#FFDD99', text: '#000000' },
  MBF1: { name: 'Monzonita biotítica félsica 1', bg: '#FFDD99', text: '#000000' },
  MBF2: { name: 'Monzonita biotítica félsica 2', bg: '#FFDD99', text: '#000000' },
  MBF_1: { name: 'Monzonita biotítica félsica 1', bg: '#FFDD99', text: '#000000' },
  MBF_2: { name: 'Monzonita biotítica félsica 2', bg: '#FFDD99', text: '#000000' },
  MBF_P: { name: 'Monzonita biotítica félsica P', bg: '#FFDD99', text: '#000000' },
  MBL: { name: 'Mármol', bg: '#00FFFF', text: '#000000' },
  MBX: { name: 'Brecha mármol', bg: '#FFDD99', text: '#000000' },
  MSK: { name: 'Skarn de magnetita', bg: '#BBDD55', text: '#000000' },
  MZB: { name: 'Monzonita biotítica', bg: '#FFE6CE', text: '#000000' },
  MZB_1: { name: 'Monzonita biotítica 1', bg: '#FFE6CE', text: '#000000' },
  MZB_2: { name: 'Monzonita biotítica 2', bg: '#FFE6CE', text: '#000000' },
  MZB_EQ: { name: 'Monzonita biotítica equigranular', bg: '#FFE6CE', text: '#000000' },
  MZB_P: { name: 'Monzonita biotítica porfírica', bg: '#FFE6CE', text: '#000000' },
  MZD: { name: 'Monzonita diorítica', bg: '#FF6699', text: '#000000' },
  MZH: { name: 'Monzonita hornbléndica', bg: '#FF6699', text: '#000000' },
  MZH_1: { name: 'Monzonita hornbléndica 1', bg: '#FF6699', text: '#000000' },
  MZH_2: { name: 'Monzonita hornbléndica 2', bg: '#FF6699', text: '#000000' },
  MZH_J: { name: 'Monzonita hornbléndica J', bg: '#FF6699', text: '#000000' },
  MZH_K: { name: 'Monzonita hornbléndica K', bg: '#FF6699', text: '#000000' },
  MZM: { name: 'Monzonita máfica', bg: '#FFDDFF', text: '#000000' },
  MZM_1: { name: 'Monzonita máfica 1', bg: '#FFDDFF', text: '#000000' },
  MZM_2: { name: 'Monzonita máfica 2', bg: '#FFDDFF', text: '#000000' },
  MZM_F: { name: 'Monzonita máfica fina', bg: '#FFDDFF', text: '#000000' },
  MZM_M: { name: 'Monzonita máfica masiva', bg: '#FFDDFF', text: '#000000' },
  MZQ: { name: 'Monzonita cuarzosa', bg: '#FFFFD8', text: '#000000' },
  MZQ_1A: { name: 'Monzonita cuarzosa 1A', bg: '#FFFFD8', text: '#000000' },
  MZQ_1B: { name: 'Monzonita cuarzosa 1B', bg: '#DDF5D8', text: '#000000' },
  MZQ_2: { name: 'Monzonita cuarzosa 2', bg: '#FFFF00', text: '#000000' },
  MZQ_3A: { name: 'Monzonita cuarzosa 3A', bg: '#FFBB00', text: '#000000' },
  MZQ_3B: { name: 'Monzonita cuarzosa 3B', bg: '#DAFF00', text: '#000000' },
  NR: { name: 'No recuperado', bg: '#D4D4D8', text: '#000000' },
  OVD: { name: 'Overburden / Cobertura', bg: '#B97A57', text: '#FFFFFF' },
  PSK: { name: 'Skarn de piroxeno', bg: '#BBDD55', text: '#000000' },
  QT: { name: 'Cuaternario', bg: '#EFE4B0', text: '#000000' },
  QZT: { name: 'Cuarcita (metamórfica)', bg: '#FAFBA3', text: '#000000' },
  SHL: { name: 'Lutita / Shale', bg: '#0080FF', text: '#FFFFFF' },
  SHL_MA: { name: 'Lutita / Caliza margosa', bg: '#0080FF', text: '#FFFFFF' },
  SKARN: { name: 'Skarn indiferenciado', bg: '#BBDD55', text: '#000000' },
  SND: { name: 'Arenisca', bg: '#F0FAC9', text: '#000000' },
  TBX: { name: 'Brecha tectónica', bg: '#FFDD99', text: '#000000' },
};

export const LITHOLOGY_GROUP_COLORS: Record<LithologyGroupColor['key'], LithologyGroupColor> = {
  INTRUSIVOS: {
    key: 'INTRUSIVOS',
    label: UNIFIED_LITHO_UNIT_PALETTE.INTRUSIVOS.label,
    bg: UNIFIED_LITHO_UNIT_PALETTE.INTRUSIVOS.hex,
    text: UNIFIED_LITHO_UNIT_PALETTE.INTRUSIVOS.solidInk,
    solid: UNIFIED_LITHO_UNIT_PALETTE.INTRUSIVOS.hex,
    fill: UNIFIED_LITHO_UNIT_PALETTE.INTRUSIVOS.fill,
  },
  SEDIMENTARIOS: {
    key: 'SEDIMENTARIOS',
    label: 'Sedimentarios',
    bg: UNIFIED_LITHO_UNIT_PALETTE.SEDIMENTARIOS.hex,
    text: UNIFIED_LITHO_UNIT_PALETTE.SEDIMENTARIOS.solidInk,
    solid: UNIFIED_LITHO_UNIT_PALETTE.SEDIMENTARIOS.hex,
    fill: UNIFIED_LITHO_UNIT_PALETTE.SEDIMENTARIOS.fill,
  },
  METAMORFICAS: {
    key: 'METAMORFICAS',
    label: UNIFIED_LITHO_UNIT_PALETTE.METAMORFICAS.label,
    bg: UNIFIED_LITHO_UNIT_PALETTE.METAMORFICAS.hex,
    text: UNIFIED_LITHO_UNIT_PALETTE.METAMORFICAS.solidInk,
    solid: UNIFIED_LITHO_UNIT_PALETTE.METAMORFICAS.hex,
    fill: UNIFIED_LITHO_UNIT_PALETTE.METAMORFICAS.fill,
  },
  BRECHAS: {
    key: 'BRECHAS',
    label: UNIFIED_LITHO_UNIT_PALETTE.BRECHAS.label,
    bg: UNIFIED_LITHO_UNIT_PALETTE.BRECHAS.hex,
    text: UNIFIED_LITHO_UNIT_PALETTE.BRECHAS.solidInk,
    solid: UNIFIED_LITHO_UNIT_PALETTE.BRECHAS.hex,
    fill: UNIFIED_LITHO_UNIT_PALETTE.BRECHAS.fill,
  },
  ENDOSKARN: {
    key: 'ENDOSKARN',
    label: UNIFIED_LITHO_UNIT_PALETTE.ENDOSKARN.label,
    bg: UNIFIED_LITHO_UNIT_PALETTE.ENDOSKARN.hex,
    text: UNIFIED_LITHO_UNIT_PALETTE.ENDOSKARN.solidInk,
    solid: UNIFIED_LITHO_UNIT_PALETTE.ENDOSKARN.hex,
    fill: UNIFIED_LITHO_UNIT_PALETTE.ENDOSKARN.fill,
  },
  DESCONOCIDO: {
    key: 'DESCONOCIDO',
    label: UNIFIED_LITHO_UNIT_PALETTE.DESCONOCIDO.label,
    bg: UNIFIED_LITHO_UNIT_PALETTE.DESCONOCIDO.hex,
    text: UNIFIED_LITHO_UNIT_PALETTE.DESCONOCIDO.solidInk,
    solid: UNIFIED_LITHO_UNIT_PALETTE.DESCONOCIDO.hex,
    fill: UNIFIED_LITHO_UNIT_PALETTE.DESCONOCIDO.fill,
  },
};

const CHALCO_STYLE_OVERRIDES: Record<string, LithologyStyleEntry> = {
  LMT_S: { name: 'Caliza sucia', bg: '#A6A6A6', text: '#000000' },
  LMT_S1: { name: 'Caliza sucia 1', bg: '#A6A6A6', text: '#000000' },
  LMT_S2: { name: 'Caliza sucia 2', bg: '#A6A6A6', text: '#000000' },
  LMT_S3: { name: 'Caliza sucia 3', bg: '#A6A6A6', text: '#000000' },
  LMT_S4: { name: 'Caliza sucia 4', bg: '#A6A6A6', text: '#000000' },
  LMT_C: { name: 'Caliza carbonosa', bg: '#A6A6A6', text: '#000000' },
  HFL: { name: 'Hornfels', bg: '#0080FF', text: '#FFFFFF' },
};

export function normalizeLithologyGroup(rawGroup: string | undefined | null): LithologyGroupColor['key'] {
  return normalizeLithologyUnitKey(rawGroup);
}

export function resolveLithologyStyleEntry(
  rawCode: string | undefined | null,
  proyecto?: string | null
): LithologyStyleEntry | null {
  const trimmed = String(rawCode || '').trim();
  if (!trimmed || trimmed === '-1' || trimmed === '-' || trimmed === '—' || trimmed === '---') {
    return null;
  }
  const upper = trimmed.toUpperCase();

  if (String(proyecto || '').toLowerCase().includes('chalco') && CHALCO_STYLE_OVERRIDES[upper]) {
    return CHALCO_STYLE_OVERRIDES[upper];
  }
  if (LITHOLOGY_STYLES[upper]) {
    return LITHOLOGY_STYLES[upper];
  }

  const groupKey = normalizeLithologyGroup(trimmed);
  if (groupKey !== 'DESCONOCIDO') {
    const grp = LITHOLOGY_GROUP_COLORS[groupKey];
    return { name: grp.label, bg: grp.bg, text: grp.text };
  }

  if (upper.includes('/')) {
    const firstToken = upper.split('/')[0].trim();
    if (LITHOLOGY_STYLES[firstToken]) {
      return LITHOLOGY_STYLES[firstToken];
    }
  }

  return null;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      case bn: h = (rn - gn) / d + 4; break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const col = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * col).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function relativeLuminance(r: number, g: number, b: number): number {
  const chan = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

/** Garantiza contraste >= 3.5:1 en gráficos tanto sobre fondo blanco (claro) como oscuro. */
export function ensureChartContrast(hex: string, darkMode: boolean): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return darkMode ? '#38bdf8' : '#0284c7';
  const [r, g, b] = rgb;
  const lum = relativeLuminance(r, g, b);
  const [h, s, l] = rgbToHsl(r, g, b);

  if (!darkMode) {
    if (lum > 0.21) {
      const targetS = s < 25 ? Math.max(s, 35) : Math.min(92, Math.max(s, 68));
      const maxL = h >= 42 && h <= 85 ? 36 : 42;
      let nextL = Math.min(l, maxL);
      let candidate = hslToHex(h, targetS, nextL);
      let cRgb = hexToRgb(candidate);
      while (cRgb && relativeLuminance(...cRgb) > 0.21 && nextL > 18) {
        nextL -= 4;
        candidate = hslToHex(h, targetS, nextL);
        cRgb = hexToRgb(candidate);
      }
      return candidate;
    }
    return hex;
  }

  if (lum < 0.16) {
    const targetS = Math.min(92, Math.max(s, 65));
    return hslToHex(h, targetS, Math.max(l, 56));
  }
  return hex;
}

export function getLitoColor(rawCode: string | undefined | null, proyecto?: string | null): string {
  const entry = resolveLithologyStyleEntry(rawCode, proyecto);
  return entry?.bg ?? '#64748b';
}

export function getLitoChartColor(
  rawCode: string | undefined | null,
  _darkMode: boolean,
  proyecto?: string | null
): string {
  return getLitoColor(rawCode, proyecto);
}

export function getLitoGroupColor(rawGroup: string | undefined | null, _darkMode: boolean): string {
  const key = normalizeLithologyGroup(rawGroup);
  return LITHOLOGY_GROUP_COLORS[key].solid;
}
