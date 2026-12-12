import { apiFetch } from '../utils/apiClient';
import type { QaQcAlert } from '../types/validation';

// Identities and wire fields only: admitted values and validation live in Python.
export const PLT_CATALOG_IDS = ['PLT_TIPO_FRACTURA_INVALIDO', 'PLT_DIRECCION_ROTURA_INVALIDA'] as const;
export const pltCatalogRows = (rows: any[]) => rows.map(row => ({
  direccion_rotura: String(row?.direccion_rotura ?? '').trim(),
  tipo_fractura: String(row?.tipo_fractura ?? '').trim(),
}));
export interface PltCatalogValidation {
  status: 'complete'; coverage: string[]; row_count: number; issues: QaQcAlert[]; ruleset_version: string;
}
let revision = 0;
export async function validatePltCatalogs(apiBase: string, rows: any[], signal?: AbortSignal,
  operation: 'plt_preview' | 'plt_save' = 'plt_preview'): Promise<PltCatalogValidation> {
  const id = ++revision;
  const projected = pltCatalogRows(rows);
  const res = await apiFetch(`${apiBase}/api/validation/plt/catalogs/preview`, {
    method: 'POST', retries: 0, timeoutMs: 15000, signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request_id: String(id), draft_revision: id, operation, rows: projected }),
  });
  if (!res.ok) throw new Error(`No se pudieron validar los catálogos PLT (HTTP ${res.status}).`);
  const data = await res.json();
  const fields: Record<string, string> = {PLT_TIPO_FRACTURA_INVALIDO:'tipo_fractura', PLT_DIRECCION_ROTURA_INVALIDA:'direccion_rotura'};
  if (data.request_id !== String(id) || data.draft_revision !== id || data.status !== 'complete'
    || data.row_count !== rows.length || typeof data.ruleset_version !== 'string' || !data.ruleset_version
    || !Array.isArray(data.coverage) || data.coverage.length !== PLT_CATALOG_IDS.length
    || new Set(data.coverage).size !== PLT_CATALOG_IDS.length
    || !PLT_CATALOG_IDS.every(id => data.coverage.includes(id)) || !Array.isArray(data.issues)
    || data.issues.some((issue: QaQcAlert) => {
      if (!issue || !fields[issue.ruleId] || !['CRITICA','ADVERTENCIA','VACIO'].includes(issue.type)
        || typeof issue.message !== 'string' || !issue.message || issue.section !== 'ENSAYOS PLT IRREGULARES') return true;
      const prefix = `plt-${fields[issue.ruleId]}-`;
      if (typeof issue.fieldId !== 'string' || !issue.fieldId.startsWith(prefix)) return true;
      const index = issue.fieldId.slice(prefix.length);
      return !/^(0|[1-9][0-9]*)$/.test(index) || Number(index) >= rows.length;
    })) throw new Error('La respuesta de catálogos PLT está incompleta o no corresponde al borrador.');
  return data;
}


export interface PltCatalogRule {
  id: string; source_id: string; field: 'direccion_rotura' | 'tipo_fractura';
  enabled: boolean; severity: QaQcAlert['type']; scope: string[]; operations: string[];
  description: string; parameters: {allowed: string[]};
}
export interface PltCatalogData {
  schema_version: '1'; ruleset_version: string; rules: PltCatalogRule[];
}
export type PltCatalogOptions = Record<PltCatalogRule['field'], string[]>;
export async function loadPltCatalogs(apiBase: string, signal?: AbortSignal): Promise<PltCatalogData> {
  const res = await apiFetch(`${apiBase}/api/validation/plt/catalogs`, {retries:0,timeoutMs:15000,signal});
  if (!res.ok) throw new Error(`No se pudieron cargar las opciones PLT (HTTP ${res.status}).`);
  const data = await res.json();
  const expected: Record<string, string> = {PLT_TIPO_FRACTURA_INVALIDO:'tipo_fractura', PLT_DIRECCION_ROTURA_INVALIDA:'direccion_rotura'};
  if (!data || data.schema_version !== '1' || typeof data.ruleset_version !== 'string' || !data.ruleset_version
    || !Array.isArray(data.rules) || data.rules.length !== PLT_CATALOG_IDS.length
    || new Set(data.rules.map((rule: PltCatalogRule) => rule?.id)).size !== PLT_CATALOG_IDS.length
    || data.rules.some((rule: PltCatalogRule) => !rule || !expected[rule.id] || rule.field !== expected[rule.id]
      || typeof rule.source_id !== 'string' || !rule.source_id || typeof rule.enabled !== 'boolean'
      || !['CRITICA','ADVERTENCIA','VACIO'].includes(rule.severity) || typeof rule.description !== 'string'
      || !Array.isArray(rule.scope) || !rule.scope.every(value => typeof value === 'string')
      || !Array.isArray(rule.operations) || !rule.operations.every(value => typeof value === 'string')
      || !Array.isArray(rule.parameters?.allowed) || !rule.parameters.allowed.length
      || rule.parameters.allowed.some(value => typeof value !== 'string' || !value.trim() || value !== value.trim())
      || new Set(rule.parameters.allowed.map(value => value.toUpperCase())).size !== rule.parameters.allowed.length)) {
    throw new Error('El catálogo de opciones PLT está incompleto o no tiene un formato válido.');
  }
  return data;
}
export function pltCatalogOptions(data: PltCatalogData): PltCatalogOptions {
  return Object.fromEntries(data.rules.map(rule => [rule.field,[...rule.parameters.allowed]])) as PltCatalogOptions;
}
