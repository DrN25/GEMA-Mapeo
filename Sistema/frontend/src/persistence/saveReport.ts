import type { PersistenceScope } from './canonical';
import {
  diffPltIrregularRows,
  diffWindowHeaders,
  diffWindowJoints,
  isJointVacant,
  mapeoDraftStore,
} from './mapeoSpecs';
import {
  arrayDiffToSectionReport,
  scalarChangesToReport,
  type SaveAuditReport,
  type SaveEntityReport,
  type SaveSectionReport,
} from './saveReportTypes';
import type { WindowData } from '../utils/diffUtils';
import { getPltDelta } from '../utils/storageManager';

export type {
  SaveAuditReport,
  SaveEntityReport,
  SaveRowDelta,
  SaveRowFieldChange,
  SaveSectionReport,
} from './saveReportTypes';

export function buildMapeoCoreEntityReport(
  celda: string,
  before: WindowData | null | undefined,
  after: WindowData | null | undefined,
  options?: {
    isNew?: boolean;
    errorMessage?: string;
    committed?: boolean;
  }
): SaveEntityReport {
  const cleanName = String(celda || after?.header?.celda || before?.header?.celda || 'Desconocida').trim();
  const sections: SaveSectionReport[] = [];
  let totalFieldsChanged = 0;
  let totalRowsAdded = 0;
  let totalRowsDeleted = 0;

  const afterJoints = (after?.joints || []).filter((j) => !isJointVacant(j));
  const beforeJoints = (before?.joints || []).filter((j) => !isJointVacant(j));

  let headerScalar = scalarChangesToReport(diffWindowHeaders(before?.header ?? {}, after?.header ?? {}));
  if (!before) {
    headerScalar = headerScalar.filter((c) => c.to !== '(vacío)' && c.to !== '-1 (S/D)');
  }
  if (headerScalar.length > 0) {
    sections.push({
      sectionId: 'header',
      sectionLabel: 'Cabecera de Ventana y RMR/GSI',
      added: 0,
      modifiedRows: 1,
      deleted: 0,
      fieldsChanged: headerScalar.length,
      scalarChanges: headerScalar,
    });
    totalFieldsChanged += headerScalar.length;
  }

  const jointsDiff = diffWindowJoints(beforeJoints, afterJoints);
  const jointsSec = arrayDiffToSectionReport('joints', 'Discontinuidades / Estructuras', jointsDiff);
  if (jointsSec) {
    sections.push(jointsSec);
    totalFieldsChanged += jointsSec.fieldsChanged;
    totalRowsAdded += jointsSec.added;
    totalRowsDeleted += jointsSec.deleted;
  }

  const errorMessage = options?.errorMessage;
  const status: SaveEntityReport['status'] = errorMessage
    ? 'error'
    : options?.committed
      ? 'saved'
      : 'pending';

  return {
    entityName: cleanName,
    isNew: Boolean(options?.isNew ?? !before),
    status,
    errorMessage,
    totalFieldsChanged,
    totalRowsAdded,
    totalRowsDeleted,
    sections,
  };
}

export function buildMapeoPltEntityReport(
  celda: string,
  beforeRows: Record<string, any>[] | null | undefined,
  afterRows: Record<string, any>[] | null | undefined,
  options?: {
    errorMessage?: string;
    committed?: boolean;
  }
): SaveEntityReport {
  const cleanName = String(celda || 'Desconocida').trim().toUpperCase();
  const pltDiff = diffPltIrregularRows(beforeRows || [], afterRows || []);
  const sec = arrayDiffToSectionReport('plt', 'Ensayos PLT Irregulares', pltDiff);
  const sections: SaveSectionReport[] = sec ? [sec] : [];
  const errorMessage = options?.errorMessage;
  const status: SaveEntityReport['status'] = errorMessage
    ? 'error'
    : options?.committed
      ? 'saved'
      : 'pending';

  return {
    entityName: cleanName,
    isNew: false,
    status,
    errorMessage,
    totalFieldsChanged: sec?.fieldsChanged ?? 0,
    totalRowsAdded: sec?.added ?? 0,
    totalRowsDeleted: sec?.deleted ?? 0,
    sections,
  };
}

export interface BuildMapeoAuditParams {
  phase: 'preview' | 'committed';
  moduleScope: PersistenceScope;
  target: 'active' | 'all';
  activeWindow?: WindowData | null;
  dbSnapshotData?: WindowData | null;
  isActiveNewWindow?: boolean;
  activePltCelda?: string | null;
  pltEnsayos?: any[];
  pltSnapshot?: any[];
  pendingPltCells?: string[];
  otherModulePendingNames?: string[];
  entityErrors?: Record<string, string>;
  timestampIso?: string;
}

export function buildMapeoSaveAuditReport({
  phase,
  moduleScope,
  target,
  activeWindow = null,
  dbSnapshotData = null,
  isActiveNewWindow = false,
  activePltCelda = null,
  pltEnsayos = [],
  pltSnapshot = [],
  pendingPltCells = [],
  otherModulePendingNames,
  entityErrors = {},
  timestampIso,
}: BuildMapeoAuditParams): SaveAuditReport {
  const otherScope: PersistenceScope = moduleScope === 'core' ? 'plt' : 'core';
  const otherNames = otherModulePendingNames ?? mapeoDraftStore.getPendingIds(otherScope);
  const entities: SaveEntityReport[] = [];
  const seen = new Set<string>();

  if (moduleScope === 'core') {
    const pushCore = (
      celdaName: string,
      before: WindowData | null | undefined,
      after: WindowData | null | undefined,
      isNew: boolean
    ) => {
      const upper = celdaName.trim().toUpperCase();
      if (!upper || seen.has(upper)) return;
      seen.add(upper);
      const errMsg = entityErrors[upper] ?? entityErrors[celdaName];
      const report = buildMapeoCoreEntityReport(celdaName, before, after, {
        isNew,
        errorMessage: errMsg,
        committed: phase === 'committed' && !errMsg,
      });
      if (report.sections.length > 0 || report.isNew || Boolean(errMsg)) {
        entities.push(report);
      }
    };

    const activeCelda = activeWindow?.header?.celda || '';
    if (target === 'active' && activeWindow) {
      pushCore(activeCelda, dbSnapshotData, activeWindow, isActiveNewWindow);
    } else {
      const pendingCore = new Set<string>(mapeoDraftStore.getPendingIds('core'));
      if (typeof localStorage !== 'undefined') {
        try {
          const raw = localStorage.getItem('geolog_unsaved_windows');
          const arr = raw ? JSON.parse(raw) : [];
          if (Array.isArray(arr)) {
            arr.forEach((c) => {
              const clean = String(c || '').trim();
              if (clean) pendingCore.add(clean);
            });
          }
        } catch {
          // ignore storage errors
        }
      }
      if (activeCelda) pendingCore.add(activeCelda);

      for (const name of pendingCore) {
        const isCurr = Boolean(activeWindow && activeCelda.trim().toUpperCase() === name.trim().toUpperCase());
        if (isCurr && activeWindow) {
          pushCore(activeCelda, dbSnapshotData, activeWindow, isActiveNewWindow);
          continue;
        }
        const env = mapeoDraftStore.getDraft<WindowData>('core', name);
        if (env?.draft) {
          pushCore(name, env.baseline, env.draft, env.origin === 'new');
          continue;
        }
        if (typeof localStorage !== 'undefined') {
          try {
            const winRaw = localStorage.getItem(`geolog_window_${name}`);
            const snapRaw = localStorage.getItem(`geolog_window_snapshot_${name}`);
            const winObj = winRaw ? (JSON.parse(winRaw) as WindowData) : null;
            const snapObj = snapRaw ? (JSON.parse(snapRaw) as WindowData) : null;
            if (winObj) {
              pushCore(name, snapObj, winObj, snapRaw === null);
            }
          } catch {
            // ignore corrupted storage
          }
        }
      }
    }
  } else {
    const activeNorm = activePltCelda ? activePltCelda.trim().toUpperCase() : '';
    const pushPlt = (celdaName: string, beforeRows: any[], afterRows: any[]) => {
      const upper = celdaName.trim().toUpperCase();
      if (!upper || seen.has(upper)) return;
      seen.add(upper);
      const errMsg = entityErrors[upper] ?? entityErrors[celdaName];
      const report = buildMapeoPltEntityReport(upper, beforeRows, afterRows, {
        errorMessage: errMsg,
        committed: phase === 'committed' && !errMsg,
      });
      if (report.sections.length > 0 || Boolean(errMsg)) {
        entities.push(report);
      }
    };

    if (target === 'active' && activeNorm) {
      pushPlt(activeNorm, pltSnapshot, pltEnsayos);
    } else {
      const allNames = new Set<string>([
        ...pendingPltCells.map((c) => c.trim().toUpperCase()),
        ...mapeoDraftStore.getPendingIds('plt'),
        ...(activeNorm ? [activeNorm] : []),
      ]);
      for (const name of allNames) {
        if (name === activeNorm) {
          pushPlt(name, pltSnapshot, pltEnsayos);
        } else {
          const env = mapeoDraftStore.getDraft<any[]>('plt', name);
          const beforeRows = env?.baseline ?? [];
          const afterRows = env?.draft ?? getPltDelta(name);
          pushPlt(name, beforeRows, afterRows);
        }
      }
    }
  }

  return {
    phase,
    moduleScope,
    moduleLabel: moduleScope === 'plt' ? 'Ensayos PLT Irregulares' : 'Mapeo Cabecera / Estructuras',
    target,
    timestampIso,
    otherModuleLabel: moduleScope === 'plt' ? 'Mapeo Cabecera / Estructuras' : 'Ensayos PLT Irregulares',
    otherModulePendingCount: otherNames.length,
    otherModulePendingNames: otherNames,
    entities,
  };
}
