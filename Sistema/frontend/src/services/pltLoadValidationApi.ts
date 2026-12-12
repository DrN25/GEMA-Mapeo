import { apiFetch } from '../utils/apiClient';
import { isPltMandatoryBlank } from '../utils/mandatoryRules';
import { pltUiNumber } from '../utils/pltUiValues';
import type { PltCatalogValidation } from './pltValidationApi';
import type { QaQcAlert } from '../types/validation';

export const PLT_LOAD_IDS = ['PLT_CARGA_P_PRECAUCION','PLT_CARGA_P_VERIFICACION'] as const;
export const PLT_LOAD_COVERAGE = [...PLT_LOAD_IDS,'ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P'] as const;
export interface PltLoadRow {observation_blank:boolean;fuerza_p:{value:number|null;display:string}}
export const pltLoadRows = (rows:any[]):PltLoadRow[] => rows.map(row => {
  const value = pltUiNumber(row?.fuerza_p);
  return {fuerza_p:{value,display:value === null ? '' : String(value)},observation_blank:isPltMandatoryBlank(row?.observaciones)};
});
let revision = 0;
export async function validatePltLoadPrepared(apiBase:string,rows:PltLoadRow[],signal?:AbortSignal,
  operation:'plt_preview'|'plt_save'='plt_preview'):Promise<PltCatalogValidation> {
  const id = ++revision;
  const res = await apiFetch(`${apiBase}/api/validation/plt/load/preview`,{
    method:'POST',retries:0,timeoutMs:15000,signal,headers:{'Content-Type':'application/json'},
    body:JSON.stringify({request_id:String(id),draft_revision:id,operation,rows}),
  });
  if (!res.ok) throw new Error(`No se pudo validar la carga PLT (HTTP ${res.status}).`);
  const data = await res.json();
  if (!data || data.request_id !== String(id) || data.draft_revision !== id || data.status !== 'complete'
    || data.row_count !== rows.length || typeof data.ruleset_version !== 'string' || !data.ruleset_version
    || !Array.isArray(data.coverage) || data.coverage.length !== PLT_LOAD_COVERAGE.length
    || new Set(data.coverage).size !== PLT_LOAD_COVERAGE.length || !PLT_LOAD_COVERAGE.every(id=>data.coverage.includes(id))
    || !Array.isArray(data.issues) || data.issues.some((issue:QaQcAlert)=>{
      if (!issue || (!PLT_LOAD_IDS.includes(issue.ruleId as typeof PLT_LOAD_IDS[number]) && issue.ruleId !== 'CAMPO_OBLIGATORIO_VACIO')
        || !['CRITICA','ADVERTENCIA','VACIO'].includes(issue.type) || typeof issue.message !== 'string' || !issue.message
        || issue.section !== 'ENSAYOS PLT IRREGULARES') return true;
      const pattern = issue.ruleId === 'CAMPO_OBLIGATORIO_VACIO' ? /^plt-observaciones-(0|[1-9][0-9]*)$/ : /^plt-fuerza_p-(0|[1-9][0-9]*)$/;
      const match = typeof issue.fieldId === 'string' && pattern.exec(issue.fieldId);
      return !match || Number(match[1]) >= rows.length;
    })) throw new Error('La respuesta de carga PLT está incompleta o no corresponde al borrador.');
  return data;
}
export function validatePltLoad(apiBase:string,rows:any[],signal?:AbortSignal,operation:'plt_preview'|'plt_save'='plt_preview') {
  return validatePltLoadPrepared(apiBase,pltLoadRows(rows),signal,operation);
}
