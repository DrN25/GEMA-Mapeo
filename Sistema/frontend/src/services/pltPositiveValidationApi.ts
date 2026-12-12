import { apiFetch } from '../utils/apiClient';
import { pltUiNumber } from '../utils/pltUiValues';
import type { PltCatalogValidation } from './pltValidationApi';
import type { QaQcAlert } from '../types/validation';

export const PLT_POSITIVE_FIELDS = ['espesor_d','longitud_l','ancho_w1','ancho_w2','fuerza_p'] as const;
export const PLT_POSITIVE_IDS = ['PLT_DIMENSION_NO_POSITIVA','PLT_FUERZA_P_NO_POSITIVA'] as const;
export type PltPositiveRow = Record<typeof PLT_POSITIVE_FIELDS[number], {value:number | null; display:string}>;
export const pltPositiveRows = (rows:any[]):PltPositiveRow[] => rows.map(row =>
  Object.fromEntries(PLT_POSITIVE_FIELDS.map(field => {
    const value = pltUiNumber(row?.[field]);
    return [field,{value,display:value === null ? '' : String(value)}];
  })) as PltPositiveRow);

let revision = 0;
export async function validatePltPositivePrepared(apiBase:string, rows:PltPositiveRow[], signal?:AbortSignal,
  operation:'plt_preview' | 'plt_save' = 'plt_preview'):Promise<PltCatalogValidation> {
  const id = ++revision;
  const res = await apiFetch(`${apiBase}/api/validation/plt/positive/preview`, {
    method:'POST',retries:0,timeoutMs:15000,signal,headers:{'Content-Type':'application/json'},
    body:JSON.stringify({request_id:String(id),draft_revision:id,operation,rows}),
  });
  if (!res.ok) throw new Error(`No se pudo validar la positividad PLT (HTTP ${res.status}).`);
  const data = await res.json();
  if (!data || data.request_id !== String(id) || data.draft_revision !== id || data.status !== 'complete'
    || data.row_count !== rows.length || typeof data.ruleset_version !== 'string' || !data.ruleset_version
    || !Array.isArray(data.coverage) || data.coverage.length !== PLT_POSITIVE_IDS.length
    || new Set(data.coverage).size !== PLT_POSITIVE_IDS.length
    || !PLT_POSITIVE_IDS.every(code => data.coverage.includes(code)) || !Array.isArray(data.issues)
    || data.issues.some((issue:QaQcAlert) => {
      if (!issue || !PLT_POSITIVE_IDS.includes(issue.ruleId as typeof PLT_POSITIVE_IDS[number])
        || !['CRITICA','ADVERTENCIA','VACIO'].includes(issue.type)
        || typeof issue.message !== 'string' || !issue.message || issue.section !== 'ENSAYOS PLT IRREGULARES') return true;
      const match = typeof issue.fieldId === 'string' && /^plt-(espesor_d|longitud_l|ancho_w1|ancho_w2|fuerza_p)-(0|[1-9][0-9]*)$/.exec(issue.fieldId);
      return !match || Number(match[2]) >= rows.length
        || (issue.ruleId === 'PLT_FUERZA_P_NO_POSITIVA') !== (match[1] === 'fuerza_p');
    })) throw new Error('La respuesta de positividad PLT está incompleta o no corresponde al borrador.');
  return data;
}
export function validatePltPositive(apiBase:string,rows:any[],signal?:AbortSignal,operation:'plt_preview'|'plt_save'='plt_preview') {
  return validatePltPositivePrepared(apiBase,pltPositiveRows(rows),signal,operation);
}
