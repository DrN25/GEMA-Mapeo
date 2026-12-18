/**
 * mapeoSpecs.ts — Contratos canónicos exhaustivos de campos persistibles en BD para GEMA-Mapeo.
 *
 * Garantiza:
 *  - Separación estricta entre dominio Core (Cabecera Ventana + Discontinuidades)
 *    y dominio PLT (Ensayos PLT Irregulares).
 *  - Cobertura 100% de los 37 campos de WindowHeader (incluyendo celda y largo),
 *    los 18 campos de JointRow y los 37 campos de EnsayoPLT Irregular.
 *  - Una sola fuente de verdad alimenta hashing, diffs, detección dirty y draftStore.
 */
import {
  computeCanonicalHash,
  diffArraysBySpec,
  diffRecordsBySpec,
  projectRecordBySpec,
  type ArrayDiffSummary,
  type FieldSpec,
  type ScalarFieldChange,
} from './canonical';
import { createDraftStore } from './draftStore';
import type { JointRow, WindowHeader } from '../utils/rmrCalculator';

export const mapeoDraftStore = createDraftStore('gema_mapeo');

export const WINDOW_HEADER_SPECS: readonly FieldSpec<WindowHeader>[] = [
  { key: 'celda', label: 'Celda / Ventana', kind: 'upper' },
  { key: 'este_from', label: 'Este Inicio', kind: 'num' },
  { key: 'norte_from', label: 'Norte Inicio', kind: 'num' },
  { key: 'cota_from', label: 'Cota Inicio', kind: 'num' },
  { key: 'este_to', label: 'Este Fin', kind: 'num' },
  { key: 'norte_to', label: 'Norte Fin', kind: 'num' },
  { key: 'cota_to', label: 'Cota Fin', kind: 'num' },
  { key: 'largo', label: 'Largo', kind: 'num' },
  { key: 'altura', label: 'Altura', kind: 'num' },
  { key: 'dip_talud', label: 'Dip Talud', kind: 'num' },
  { key: 'dipdir_talud', label: 'DipDir Talud', kind: 'num' },
  { key: 'dip_hw', label: 'Dip Ventana', kind: 'num' },
  { key: 'az_hw', label: 'Azimut Ventana', kind: 'num' },
  { key: 'unidad_litologica', label: 'Unidad Litológica', kind: 'str' },
  { key: 'lito_1', label: 'Litología 1', kind: 'str' },
  { key: 'lito_2', label: 'Litología 2', kind: 'str' },
  { key: 'lito_3', label: 'Litología 3', kind: 'str' },
  { key: 'sector', label: 'Sector', kind: 'str' },
  { key: 'fase', label: 'Fase', kind: 'str' },
  { key: 'nivel', label: 'Nivel', kind: 'str' },
  { key: 'fecha', label: 'Fecha Mapeo', kind: 'date' },
  { key: 'mapeador', label: 'Mapeador', kind: 'str' },
  { key: 'sect_geot', label: 'Sector Geotécnico', kind: 'str' },
  { key: 'intemperia', label: 'Intemperia', kind: 'str' },
  { key: 'alteracion', label: 'Alteración', kind: 'str' },
  { key: 'alt_mapeo', label: 'Alt. Mapeo', kind: 'str' },
  { key: 'condicion_agua', label: 'Condición Agua', kind: 'str' },
  { key: 'resistencia_ucs', label: 'Resistencia UCS', kind: 'str' },
  { key: 'comentario', label: 'Comentario', kind: 'str' },
  { key: 'campania', label: 'Campaña', kind: 'num' },
  { key: 'gsi_estructura', label: 'GSI Estructura', kind: 'str' },
  { key: 'gsi_superficie', label: 'GSI Superficie', kind: 'str' },
  { key: 'gsi_visual', label: 'GSI Visual', kind: 'num' },
  { key: 'control_estructural', label: 'Control Estructural', kind: 'num' },
  { key: 'efectos_voladura', label: 'Efectos Voladura', kind: 'num' },
  { key: 'ucs_mpa', label: 'UCS (MPa)', kind: 'num' },
  { key: 'is50_mpa', label: 'Is50 (MPa)', kind: 'num' },
];

export const JOINT_ROW_SPECS: readonly FieldSpec<JointRow>[] = [
  { key: 'familia', label: 'Familia', kind: 'num' },
  { key: 'distancia', label: 'Distancia', kind: 'num' },
  { key: 'tipo_estructura', label: 'Tipo Estructura', kind: 'str' },
  { key: 'dip', label: 'Dip', kind: 'num' },
  { key: 'dip_dir', label: 'DipDir', kind: 'num' },
  { key: 'n_estructuras', label: 'N° Estructuras', kind: 'num' },
  { key: 'abertura', label: 'Abertura', kind: 'num' },
  { key: 'espesor', label: 'Espesor', kind: 'num' },
  { key: 'continuidad', label: 'Persistencia', kind: 'num' },
  { key: 'espaciamiento', label: 'Espaciamiento', kind: 'num' },
  { key: 'extremos_visibles', label: 'Extremos Visibles', kind: 'num' },
  { key: 'terminacion', label: 'Terminación', kind: 'num' },
  { key: 'relleno1', label: 'Relleno 1', kind: 'str' },
  { key: 'relleno2', label: 'Relleno 2', kind: 'str' },
  { key: 'jrc', label: 'JRC', kind: 'num' },
  { key: 'rugosidad', label: 'Rugosidad', kind: 'num' },
  { key: 'forma', label: 'Forma', kind: 'str' },
  { key: 'alteracion', label: 'Alteración', kind: 'str' },
];

export const PLT_IRREGULAR_SPECS: readonly FieldSpec<Record<string, any>>[] = [
  { key: 'campana', label: 'Campaña', kind: 'num' },
  { key: 'fecha_ensayo', label: 'Fecha Ensayo', kind: 'date' },
  { key: 'proyecto', label: 'Proyecto', kind: 'str' },
  { key: 'sector_geotecnico', label: 'Sector Geotécnico', kind: 'str' },
  { key: 'ejecutado_por', label: 'Ejecutado Por', kind: 'str' },
  { key: 'zona_mapeo', label: 'Zona Mapeo', kind: 'str' },
  { key: 'nivel', label: 'Nivel', kind: 'str' },
  { key: 'celda_mapeo', label: 'Celda Mapeo', kind: 'upper' },
  { key: 'muestra', label: 'Muestra', kind: 'str' },
  { key: 'codigo_muestra', label: 'Código Muestra', kind: 'str' },
  { key: 'litologia_1', label: 'Litología 1', kind: 'str' },
  { key: 'litologia_2', label: 'Litología 2', kind: 'str' },
  { key: 'litologia_3', label: 'Litología 3', kind: 'str' },
  { key: 'tipo_litologico', label: 'Tipo Litológico', kind: 'str' },
  { key: 'este', label: 'Este', kind: 'num' },
  { key: 'norte', label: 'Norte', kind: 'num' },
  { key: 'elevacion', label: 'Elevación', kind: 'num' },
  { key: 'espesor_d', label: 'Espesor D (cm)', kind: 'num' },
  { key: 'longitud_l', label: 'Longitud L (cm)', kind: 'num' },
  { key: 'ancho_w1', label: 'Ancho W1 (cm)', kind: 'num' },
  { key: 'ancho_w2', label: 'Ancho W2 (cm)', kind: 'num' },
  { key: 'ancho_w', label: 'Ancho W (cm)', kind: 'num' },
  { key: 'muestra_valida_longitud', label: 'Muestra Válida Long.', kind: 'str' },
  { key: 'muestra_valida_ancho', label: 'Muestra Válida Ancho', kind: 'str' },
  { key: 'fuerza_p', label: 'Fuerza P (kN)', kind: 'num' },
  { key: 'direccion_rotura', label: 'Dirección Rotura', kind: 'upper' },
  { key: 'tipo_fractura', label: 'Tipo Fractura', kind: 'upper' },
  { key: 'diametro_equivalente', label: 'Diámetro Eq. De (mm)', kind: 'num' },
  { key: 'f', label: 'Factor F', kind: 'num' },
  { key: 'is_mpa', label: 'Is (MPa)', kind: 'num' },
  { key: 'is_50', label: 'Is(50) MPa', kind: 'num' },
  { key: 'factor_conversion_k', label: 'Factor K', kind: 'num' },
  { key: 'ucs', label: 'UCS (MPa)', kind: 'num' },
  { key: 'resistencia_isrm', label: 'Resistencia ISRM', kind: 'upper' },
  { key: 'denominacion_isrm', label: 'Denominación ISRM', kind: 'str' },
  { key: 'tipo_ensayo', label: 'Tipo Ensayo', kind: 'upper' },
  { key: 'observaciones', label: 'Observaciones', kind: 'str' },
];

export function isJointVacant(j: Partial<JointRow> | null | undefined): boolean {
  if (!j) return true;
  const distEmpty =
    j.distancia === undefined || j.distancia === null || String(j.distancia).trim() === '';
  const nEmpty =
    j.n_estructuras === undefined || j.n_estructuras === null || Number(j.n_estructuras) === 0;
  const dipEmpty = j.dip === undefined || j.dip === null || String(j.dip).trim() === '';
  const dirEmpty = j.dip_dir === undefined || j.dip_dir === null || String(j.dip_dir).trim() === '';
  const tipoEmpty = !j.tipo_estructura || String(j.tipo_estructura).trim() === '';
  const relEmpty = !j.relleno1 || String(j.relleno1).trim() === '';
  const formEmpty = !j.forma || String(j.forma).trim() === '';
  const altEmpty = !j.alteracion || String(j.alteracion).trim() === '';
  return distEmpty && nEmpty && dipEmpty && dirEmpty && tipoEmpty && relEmpty && formEmpty && altEmpty;
}

export interface WindowCoreLike {
  header: WindowHeader;
  joints: JointRow[];
}

export interface CanonicalWindowCore {
  header: Record<string, number | string>;
  joints: Record<string, number | string>[];
}

export function canonicalizeWindowCore(w: WindowCoreLike | null | undefined): CanonicalWindowCore | null {
  if (!w) return null;
  const activeJoints = Array.isArray(w.joints) ? w.joints.filter((j) => !isJointVacant(j)) : [];
  return {
    header: projectRecordBySpec(w.header, WINDOW_HEADER_SPECS),
    joints: activeJoints.map((j) => projectRecordBySpec(j, JOINT_ROW_SPECS)),
  };
}

export function canonicalizePltIrregularRows(rows: Record<string, any>[] | null | undefined): Record<string, number | string>[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => projectRecordBySpec(r, PLT_IRREGULAR_SPECS));
}

export function computeWindowCoreHash(w: WindowCoreLike | null | undefined): string {
  return computeCanonicalHash(canonicalizeWindowCore(w));
}

export function computePltIrregularHash(rows: Record<string, any>[] | null | undefined): string {
  return computeCanonicalHash(canonicalizePltIrregularRows(rows));
}

export function diffWindowHeaders(
  before: Partial<WindowHeader> | null | undefined,
  after: Partial<WindowHeader> | null | undefined
): ScalarFieldChange[] {
  return diffRecordsBySpec(before, after, WINDOW_HEADER_SPECS);
}

export function diffWindowJoints(
  before: Partial<JointRow>[] | null | undefined,
  after: Partial<JointRow>[] | null | undefined
): ArrayDiffSummary {
  return diffArraysBySpec(before, after, JOINT_ROW_SPECS, {
    rowLabel: (r, i) => {
      const fam = r.familia !== undefined && r.familia !== null ? `F${r.familia} · ` : '';
      const dist = r.distancia !== undefined && r.distancia !== null && r.distancia !== -1 ? ` (${r.distancia} m)` : '';
      return `${fam}Est. #${i + 1}${dist}`;
    },
    isVacant: (r) => isJointVacant(r),
  });
}

export function diffPltIrregularRows(
  before: Record<string, any>[] | null | undefined,
  after: Record<string, any>[] | null | undefined
): ArrayDiffSummary {
  const beforeIds = Array.isArray(before) ? before.map((r) => r?.id) : undefined;
  const afterIds = Array.isArray(after) ? after.map((r) => r?.id) : undefined;
  return diffArraysBySpec(before, after, PLT_IRREGULAR_SPECS, {
    beforeIds,
    afterIds,
    rowLabel: (r, i) => `PLT #${r.codigo_muestra || r.muestra || i + 1}`,
  });
}
