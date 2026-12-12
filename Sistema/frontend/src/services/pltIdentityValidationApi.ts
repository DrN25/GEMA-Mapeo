import { LITHOLOGY_CLASSIFICATION } from '../utils/catalogData';
import { pltUiNumber } from '../utils/pltUiValues';
import { normalizePltCell } from '../utils/pltUiCells';
import { apiFetch } from '../utils/apiClient';
import type { PltCatalogValidation } from './pltValidationApi';
import type { QaQcAlert } from '../types/validation';

export const PLT_IDENTITY_IDS = ['PLT_MUESTRA_INVALIDA','PLT_CODIGO_MUESTRA_SIN_GUION'] as const;
export const PLT_GROUP_IDS = ['PLT_MUESTRA_DUPLICADA','PLT_MUESTRAS_CANTIDAD_ABCD','PLT_MUESTRAS_ORDEN_ABCD'] as const;
export const PLT_COORDINATE_IDS = ['PLT_COORD_DUPLICADAS'] as const;
export const PLT_MAPPING_IDS = ['PLT_COORD_FUERA_FROM_TO','PLT_ELEVACION_FUERA_MAPEO','PLT_ELEVACION_VARIACION_MAPEO'] as const;
export const PLT_SPECIMEN_IDS = ['PLT_GEOMETRIA_FUERA_NORMA','PLT_DIAMETRO_EQUIV_TOLERANCIA'] as const;
export const PLT_MATERIAL_IDS = ['PLT_LITOLOGIA_DISTINTA_MAPEO','PLT_FACTOR_K_RANGO','PLT_FACTOR_K_INCONGRUENTE'] as const;
export const pltMaterialCatalogReady = () => LITHOLOGY_CLASSIFICATION.length > 0;
export const PLT_SAMPLE_COVERAGE = [...PLT_IDENTITY_IDS,...PLT_GROUP_IDS,...PLT_COORDINATE_IDS,...PLT_MAPPING_IDS,...PLT_SPECIMEN_IDS,...PLT_MATERIAL_IDS] as const;
export type PltMappingHeader = {cell_key:string;lito_1:string;lito_2:string;lito_3:string} & Record<'este_from'|'este_to'|'norte_from'|'norte_to'|'cota_from'|'cota_to',{value:number|null;display:string}>;
export const pltMappingHeader=(header:any):PltMappingHeader|null=>header?({lito_1:String(header.lito_1??''),lito_2:String(header.lito_2??''),lito_3:String(header.lito_3??''),cell_key:normalizePltCell(String(header.celda||'')),...Object.fromEntries(['este_from','este_to','norte_from','norte_to','cota_from','cota_to'].map(field=>[field,{value:pltUiNumber(header[field]),display:String(pltUiNumber(header[field]))}]))} as PltMappingHeader):null;
type PreparedNumber={value:number|null;display:string};
const preparedNumber=(raw:any):PreparedNumber=>{const value=pltUiNumber(raw);return {value,display:value===null?'':String(value)}};
const token=(raw:any)=>({text:String(raw??''),falsy:!raw});
export interface PltIdentityRow {
  specimen:Record<'espesor_d'|'longitud_l'|'ancho_w1'|'ancho_w2'|'raw_de',PreparedNumber>;
  material:{litologia_1:ReturnType<typeof token>;litologia_2:ReturnType<typeof token>;litologia_3:ReturnType<typeof token>;model2022:ReturnType<typeof token>;factor_conversion_k:PreparedNumber};
coordinate_text:Record<'este'|'norte'|'elevacion',string>;cell:string;sample:string;code:string;group_key:string;display_cell:string;coordinates:Record<'este'|'norte'|'elevacion',{value:number|null;display:string}>}
export const pltIdentityRows = (rows:any[]):PltIdentityRow[] => rows.map(row=>({
  specimen:{espesor_d:preparedNumber(row?.espesor_d),longitud_l:preparedNumber(row?.longitud_l),ancho_w1:preparedNumber(row?.ancho_w1),ancho_w2:preparedNumber(row?.ancho_w2),raw_de:preparedNumber(row?._raw_de)},
  material:{litologia_1:token(row?.litologia_1),litologia_2:token(row?.litologia_2),litologia_3:token(row?.litologia_3),model2022:token(row?.model2022),factor_conversion_k:preparedNumber(row?.factor_conversion_k)},
  coordinate_text:{este:String(pltUiNumber(row?.este)),norte:String(pltUiNumber(row?.norte)),elevacion:String(pltUiNumber(row?.elevacion))},
  coordinates:{este:{value:pltUiNumber(row?.este),display:String(row?.este)},norte:{value:pltUiNumber(row?.norte),display:String(row?.norte)},elevacion:{value:pltUiNumber(row?.elevacion),display:String(row?.elevacion)}},
  group_key:normalizePltCell(String(row?.celda_mapeo || '').trim()),display_cell:String(row?.celda_mapeo || '').trim().toUpperCase(),
  cell:String(row?.celda_mapeo || '').trim(),sample:String(row?.muestra ?? '').trim(),code:String(row?.codigo_muestra ?? '').trim(),
}));
let revision = 0;
export async function validatePltIdentityPrepared(apiBase:string,rows:PltIdentityRow[],signal?:AbortSignal,
  operation:'plt_preview'|'plt_save'='plt_preview',mappingHeader:PltMappingHeader|null=null,catalogReady=pltMaterialCatalogReady()):Promise<PltCatalogValidation> {
  const id = ++revision;
  const res = await apiFetch(`${apiBase}/api/validation/plt/identity/preview`,{
    method:'POST',retries:0,timeoutMs:15000,signal,headers:{'Content-Type':'application/json'},
    body:JSON.stringify({request_id:String(id),draft_revision:id,operation,rows,mapping_header:mappingHeader,catalog_ready:catalogReady}),
  });
  if (!res.ok) throw new Error(`No se pudo validar la identidad PLT (HTTP ${res.status}).`);
  const data = await res.json();
  const fields:Record<string,string> = {PLT_GEOMETRIA_FUERA_NORMA:'espesor_d',PLT_DIAMETRO_EQUIV_TOLERANCIA:'diametro_equivalente',PLT_LITOLOGIA_DISTINTA_MAPEO:'litologia_1',PLT_FACTOR_K_RANGO:'factor_conversion_k',PLT_FACTOR_K_INCONGRUENTE:'factor_conversion_k',PLT_COORD_FUERA_FROM_TO:'este',PLT_ELEVACION_FUERA_MAPEO:'elevacion',PLT_ELEVACION_VARIACION_MAPEO:'elevacion',PLT_COORD_DUPLICADAS:'este',PLT_MUESTRA_INVALIDA:'muestra',PLT_CODIGO_MUESTRA_SIN_GUION:'codigo_muestra',PLT_MUESTRA_DUPLICADA:'muestra',PLT_MUESTRAS_CANTIDAD_ABCD:'muestra',PLT_MUESTRAS_ORDEN_ABCD:'muestra'};
  if (!data || data.request_id !== String(id) || data.draft_revision !== id || data.status !== 'complete'
    || data.row_count !== rows.length || typeof data.ruleset_version !== 'string' || !data.ruleset_version
    || !Array.isArray(data.coverage) || data.coverage.length !== PLT_SAMPLE_COVERAGE.length
    || new Set(data.coverage).size !== PLT_SAMPLE_COVERAGE.length || !PLT_SAMPLE_COVERAGE.every(id=>data.coverage.includes(id))
    || !Array.isArray(data.issues) || data.issues.some((issue:QaQcAlert)=>{
      if (!issue || !fields[issue.ruleId] || !['CRITICA','ADVERTENCIA','VACIO'].includes(issue.type)
        || typeof issue.message !== 'string' || !issue.message || issue.section !== 'ENSAYOS PLT IRREGULARES') return true;
      if (typeof issue.fieldId !== 'string') return true;
      const permitted = issue.ruleId === 'PLT_COORD_FUERA_FROM_TO' ? ['este','norte'] : [fields[issue.ruleId]];
      const prefix = permitted.map(field=>`plt-${field}-`).find(prefix=>issue.fieldId.startsWith(prefix));
      if (!prefix) return true;
      const index = issue.fieldId.slice(prefix.length);
      return !/^(0|[1-9][0-9]*)$/.test(index) || Number(index) >= rows.length;
    })) throw new Error('La respuesta de identidad PLT está incompleta o no corresponde al borrador.');
  return data;
}
export function validatePltIdentity(apiBase:string,rows:any[],signal?:AbortSignal,operation:'plt_preview'|'plt_save'='plt_preview',mappingHeader:any=null) {
  return validatePltIdentityPrepared(apiBase,pltIdentityRows(rows),signal,operation,pltMappingHeader(mappingHeader));
}
