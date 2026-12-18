import type { ArrayDiffSummary, PersistenceScope, ScalarFieldChange } from './canonical';

export interface SaveRowFieldChange {
  fieldKey: string;
  fieldLabel: string;
  from: string;
  to: string;
}

export interface SaveRowDelta {
  rowLabel: string;
  status: 'added' | 'modified' | 'deleted';
  changes: SaveRowFieldChange[];
}

export interface SaveSectionReport {
  sectionId: string;
  sectionLabel: string;
  added: number;
  modifiedRows: number;
  deleted: number;
  fieldsChanged: number;
  scalarChanges?: SaveRowFieldChange[];
  rowDeltas?: SaveRowDelta[];
}

export interface SaveEntityReport {
  entityName: string;
  isNew: boolean;
  status: 'pending' | 'saved' | 'error';
  errorMessage?: string;
  totalFieldsChanged: number;
  totalRowsAdded: number;
  totalRowsDeleted: number;
  sections: SaveSectionReport[];
}

export interface SaveAuditReport {
  phase: 'preview' | 'committed';
  moduleScope: PersistenceScope;
  moduleLabel: string;
  target: 'active' | 'all';
  timestampIso?: string;
  otherModuleLabel: string;
  otherModulePendingCount: number;
  otherModulePendingNames: string[];
  entities: SaveEntityReport[];
}

export function scalarChangesToReport(changes: ScalarFieldChange[] | undefined): SaveRowFieldChange[] {
  if (!changes?.length) return [];
  return changes.map((c) => ({
    fieldKey: c.key,
    fieldLabel: c.label,
    from: c.from,
    to: c.to,
  }));
}

export function arrayDiffToSectionReport(
  sectionId: string,
  sectionLabel: string,
  diff: ArrayDiffSummary
): SaveSectionReport | null {
  if (
    diff.fieldsChanged === 0 &&
    diff.added === 0 &&
    diff.deleted === 0 &&
    diff.modifiedRows === 0
  ) {
    return null;
  }
  return {
    sectionId,
    sectionLabel,
    added: diff.added,
    modifiedRows: diff.modifiedRows,
    deleted: diff.deleted,
    fieldsChanged: diff.fieldsChanged,
    rowDeltas: (diff.rowDeltas || []).map((row) => ({
      rowLabel: row.rowLabel,
      status: row.status,
      changes: scalarChangesToReport(row.changes),
    })),
  };
}
