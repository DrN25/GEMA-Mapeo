import { PLT_MATERIAL_POLICY } from './generated/pltMaterialPolicy.generated';
/**
 * Compatibility exports for migrated PLT QA/QC. The QA facade emits nothing:
 * all inventoried controls are evaluated by the backend sample batch.
 * resolveExpectedKStrict remains for the legacy grid schema only. Its policy
 * data comes from the generated backend source; its editor behavior is separate.
 */

import type { WindowHeader } from './rmrCalculator';
import type { QaQcAlert, QaQcSeverity } from './qaQcRules';
import {
  LITHOLOGY_CLASSIFICATION,
  EQUIVALENCIAS_MIGRACION,
} from './catalogData';

export interface PltQaQcRuleDef {
  id: string;
  severity: QaQcSeverity;
  description: string;
}

export const PLT_QAQC_RULE_REGISTRY: Record<string, PltQaQcRuleDef> = {};

/**
 * Resuelve el Factor K oficial únicamente si la combinación litológica existe
 * genuinamente en el catálogo oficial o en EQUIVALENCIAS_MIGRACION (sin usar
 * el fallback por defecto 10.0). Retorna null si el catálogo no está cargado
 * o no hay coincidencia inequívoca.
 */
let _kCacheSignature = '';
let _kExact123 = new Map<string, number>();
let _kBy23 = new Map<string, number>();

function ensureKCache(): void {
  const n = LITHOLOGY_CLASSIFICATION.length;
  const first = LITHOLOGY_CLASSIFICATION[0];
  const last = LITHOLOGY_CLASSIFICATION[n - 1];
  const sig = `${n}|${first?.unidad || ''}|${first?.codigo || ''}|${last?.codigo || ''}|${last?.k ?? ''}`;
  if (sig === _kCacheSignature) return;
  _kCacheSignature = sig;
  _kExact123 = new Map<string, number>();
  _kBy23 = new Map<string, number>();
  for (const item of LITHOLOGY_CLASSIFICATION) {
    if (typeof item?.k !== 'number') continue;
    const iL1 = String(item.unidad || '').trim().toUpperCase();
    const iL2 = String(item.litologia || '').trim().toUpperCase();
    const rawL3 = String(item.codigo || '').trim().toUpperCase();
    const iL3 = !rawL3 || rawL3 === '-' ? 'NR' : rawL3;
    const k123 = `${iL1}|${iL2}|${iL3}`;
    if (!_kExact123.has(k123)) _kExact123.set(k123, item.k);
    const k23 = `${iL2}|${iL3}`;
    if (!_kBy23.has(k23)) _kBy23.set(k23, item.k);
  }
}

const SHIFTED_LITO_SET = new Set(PLT_MATERIAL_POLICY.shifted_codes);

export function resolveExpectedKStrict(row: any): number | null {
  const cleanL1 = String(row?.litologia_1 || '').trim().toUpperCase();
  const cleanL2 = String(row?.litologia_2 || '').trim().toUpperCase();
  let cleanL3 = String(row?.litologia_3 || '').trim().toUpperCase();
  const m2022 = String(row?.model2022 || '').trim().toUpperCase();

  if (m2022) {
    if (m2022 === 'ENDO') return PLT_MATERIAL_POLICY.endo_k;
    if (EQUIVALENCIAS_MIGRACION[m2022]) return EQUIVALENCIAS_MIGRACION[m2022].k;
  }

  if (!LITHOLOGY_CLASSIFICATION || LITHOLOGY_CLASSIFICATION.length === 0) return null;
  if (!cleanL1 && !cleanL2) return null;

  if (!cleanL3 || cleanL3 === '-' || cleanL3 === '-1') cleanL3 = 'NR';

  const isShifted = SHIFTED_LITO_SET.has(cleanL1);

  const finalL1 = cleanL1;
  let finalL2 = cleanL2;
  let finalL3 = cleanL3;

  if (isShifted) {
    finalL2 = cleanL1;
    finalL3 = cleanL2 || 'NR';
  } else if (cleanL3.includes('/')) {
    finalL3 = cleanL3.split('/').pop()?.trim() || cleanL3;
  }

  const normFinalL3 = finalL3 === '-' || !finalL3 ? 'NR' : finalL3;
  ensureKCache();

  // 1. Búsqueda exacta por L1 + L2 + L3 (si L1 no fue desplazado)
  if (!isShifted && finalL1 && finalL2) {
    const kExact = _kExact123.get(`${finalL1}|${finalL2}|${normFinalL3}`);
    if (kExact !== undefined) return kExact;
  }

  // 2. Búsqueda por L2 + L3 (exacto, luego VARIOS, luego NR)
  if (finalL2) {
    const k23 = _kBy23.get(`${finalL2}|${normFinalL3}`);
    if (k23 !== undefined) return k23;
    const kVarios = _kBy23.get(`${finalL2}|VARIOS`);
    if (kVarios !== undefined) return kVarios;
    const kNr = _kBy23.get(`${finalL2}|NR`);
    if (kNr !== undefined) return kNr;
  }
  return null;
}

/** Compatibility facade; all inventoried PLT QA/QC rules are evaluated remotely.
 * resolveExpectedKStrict remains only for the legacy grid validator pending its
 * separate migration; it no longer participates in QA/QC or save review.
 */
export function validatePltQAQC(_rows:any[],_header?:WindowHeader|null):QaQcAlert[] { return []; }
