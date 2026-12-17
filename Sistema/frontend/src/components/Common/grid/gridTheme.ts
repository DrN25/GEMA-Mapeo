import { resolveLithologyStyleEntry } from '../../../utils/lithologyColors';

/**
 * Tokens opacos de cabecera y estilos de celda unificados con GEMA-Logueo.
 * Evitan que las filas con scroll se trasluzcan bajo encabezados y columnas fijas.
 */
export const GRID_HEADER_TONE = {
  sticky: 'th-grid-sticky font-bold border-b-2',
  neutral: 'th-grid-neutral font-semibold border-b-2',
  blue: 'th-grid-blue font-semibold border-b-2',
  purple: 'th-grid-purple font-semibold border-b-2',
  indigo: 'th-grid-indigo font-semibold border-b-2',
  amber: 'th-grid-amber font-bold border-b-2',
  fuchsia: 'th-grid-fuchsia font-bold border-b-2',
  emerald: 'th-grid-emerald font-semibold border-b-2',
} as const;

export type GridHeaderToneKey = keyof typeof GRID_HEADER_TONE;

function parseHexRgb(hexStr: string): [number, number, number] {
  const hex = hexStr.replace('#', '');
  return [
    parseInt(hex.substring(0, 2), 16) || 0,
    parseInt(hex.substring(2, 4), 16) || 0,
    parseInt(hex.substring(4, 6), 16) || 0,
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(rgbA: [number, number, number], rgbB: [number, number, number]): number {
  const lA = relativeLuminance(rgbA);
  const lB = relativeLuminance(rgbB);
  return (Math.max(lA, lB) + 0.05) / (Math.min(lA, lB) + 0.05);
}

/**
 * Calcula colores litológicos con contraste WCAG para Dark & Light Mode,
 * respetando variaciones de proyecto (Ferrobamba / Chalcobamba).
 */
export function getLithologyCellStyle(
  val: string | undefined,
  darkMode: boolean,
  options?: { nullable?: boolean; treatDashAsEmpty?: boolean; proyecto?: string }
): { backgroundColor: string; color: string } {
  const trimmed = (val || '').trim();
  const isEmpty = !trimmed || trimmed === '-1' || (options?.treatDashAsEmpty && trimmed === '-');
  if (isEmpty && (options?.nullable || options?.treatDashAsEmpty)) {
    return darkMode
      ? { backgroundColor: 'transparent', color: '#94a3b8' }
      : { backgroundColor: 'transparent', color: '#475569' };
  }

  const item = resolveLithologyStyleEntry(trimmed, options?.proyecto);
  if (!item) {
    return darkMode
      ? { backgroundColor: 'rgba(139, 92, 246, 0.06)', color: '#cbd5e1' }
      : { backgroundColor: '#f1f5f9', color: '#334155' };
  }

  const bgRgb = parseHexRgb(item.bg);
  if (darkMode) {
    let [r, g, b] = bgRgb;
    const darkSurface: [number, number, number] = [
      Math.round(r * 0.18 + 8 * 0.82),
      Math.round(g * 0.18 + 18 * 0.82),
      Math.round(b * 0.18 + 35 * 0.82),
    ];
    let step = 0;
    while (contrastRatio([r, g, b], darkSurface) < 5.2 && step < 10) {
      r = Math.round(r + (255 - r) * 0.2);
      g = Math.round(g + (255 - g) * 0.2);
      b = Math.round(b + (255 - b) * 0.2);
      step += 1;
    }
    return {
      backgroundColor: `rgba(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]}, 0.18)`,
      color: `rgb(${r}, ${g}, ${b})`,
    };
  }

  const fgRgb = parseHexRgb(item.text);
  const fgColor =
    contrastRatio(fgRgb, bgRgb) >= 4.5
      ? item.text
      : contrastRatio([15, 23, 42], bgRgb) >= contrastRatio([255, 255, 255], bgRgb)
        ? '#0f172a'
        : '#ffffff';
  return { backgroundColor: item.bg, color: fgColor };
}
