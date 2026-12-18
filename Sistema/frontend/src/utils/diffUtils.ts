/**
 * diffUtils.ts — Calculador canónico de diferencias para GEMA-Mapeo (Cabecera/Estructuras vs PLT).
 *
 * Corrige el falso dirty cuando `before === null` en celdas existentes: solo marca
 * `isNew` cuando la celda pertenece a un borrador nuevo explícito (origin === 'new')
 * y nunca por simple ausencia temporal de snapshot en localStorage.
 */
import type { ArrayRowDelta, ScalarFieldChange } from '../persistence/canonical';
import type { WindowHeader, JointRow } from './rmrCalculator';
import {
  canonicalizePltIrregularRows,
  diffPltIrregularRows,
  diffWindowHeaders,
  diffWindowJoints,
  isJointVacant,
  mapeoDraftStore,
} from '../persistence/mapeoSpecs';

export interface WindowData {
  header: WindowHeader;
  joints: JointRow[];
}

export interface WindowDiffResult {
  celda: string;
  isNew: boolean;
  headerEditsCount: number;
  headerEditsLabels: string[];
  headerChanges?: ScalarFieldChange[];
  jointsEditsCount: number;
  jointsAddedCount: number;
  jointsDeletedCount: number;
  jointRowDeltas?: ArrayRowDelta[];
  totalJointsAfter: number;
  totalEdits: number;
  hasChanges: boolean;
}

export interface AllWindowsDiffSummary {
  totalWindowsWithChanges: number;
  totalCellEditsAll: number;
  totalJointsAddedAll: number;
  totalJointsDeletedAll: number;
  unsavedCeldas: string[];
  detailsByCell: WindowDiffResult[];
  windowsList: { celda: string; diff: WindowDiffResult }[];
  activeDiff: WindowDiffResult;
}

export function isNonVacantJoint(j: JointRow): boolean {
  return !isJointVacant(j);
}

function emptyWindowDiff(celda: string, totalJointsAfter = 0, isNew = false): WindowDiffResult {
  return {
    celda,
    isNew,
    headerEditsCount: 0,
    headerEditsLabels: [],
    jointsEditsCount: 0,
    jointsAddedCount: 0,
    jointsDeletedCount: 0,
    totalJointsAfter,
    totalEdits: 0,
    hasChanges: isNew,
  };
}

export function computeWindowDiff(
  before: WindowData | null,
  after: WindowData | null,
  options?: { isNewEntity?: boolean }
): WindowDiffResult {
  if (!after) {
    return emptyWindowDiff(before?.header?.celda || 'Desconocida');
  }

  const celda = after.header.celda || 'Desconocida';
  const afterJoints = (after.joints || []).filter((j) => isNonVacantJoint(j));

  // Fallback seguro a baseline guardado dentro del propio draft envelope si before es null
  const coreEnv = mapeoDraftStore.getDraft<WindowData>('core', celda);
  const resolvedBefore = before ?? coreEnv?.baseline ?? null;
  const explicitIsNew = Boolean(
    options?.isNewEntity ?? (coreEnv?.origin === 'new')
  );

  if (!resolvedBefore) {
    // Nunca marcar "Celda Nueva" solo porque localStorage perdió geolog_window_snapshot_*
    return emptyWindowDiff(celda, afterJoints.length, explicitIsNew);
  }

  const headerChanges = diffWindowHeaders(resolvedBefore.header, after.header);
  const jointsDiff = diffWindowJoints(resolvedBefore.joints || [], afterJoints);

  const totalEdits =
    headerChanges.length +
    jointsDiff.fieldsChanged +
    jointsDiff.added +
    jointsDiff.deleted;

  return {
    celda,
    isNew: false,
    headerEditsCount: headerChanges.length,
    headerEditsLabels: headerChanges.map((c) => c.label),
    headerChanges,
    jointsEditsCount: jointsDiff.fieldsChanged,
    jointsAddedCount: jointsDiff.added,
    jointsDeletedCount: jointsDiff.deleted,
    jointRowDeltas: jointsDiff.rowDeltas,
    totalJointsAfter: afterJoints.length,
    totalEdits,
    hasChanges: totalEdits > 0,
  };
}

export function computeAllWindowsDiff(
  activeWindow: WindowData | null,
  activeSnapshot: WindowData | null,
  options?: { isActiveNewEntity?: boolean }
): AllWindowsDiffSummary {
  const activeDiff = computeWindowDiff(activeSnapshot, activeWindow, {
    isNewEntity: options?.isActiveNewEntity,
  });

  const unsavedList: string[] = [...mapeoDraftStore.getPendingIds('core')];
  try {
    const raw = localStorage.getItem('geolog_unsaved_windows');
    if (raw) {
      const legacy = JSON.parse(raw);
      if (Array.isArray(legacy)) {
        for (const item of legacy) {
          const clean = String(item || '').trim();
          if (clean && !unsavedList.some((x) => x.toUpperCase() === clean.toUpperCase())) {
            unsavedList.push(clean);
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }

  const detailsByCell: WindowDiffResult[] = [];
  let totalCellEditsAll = 0;
  let totalJointsAddedAll = 0;
  let totalJointsDeletedAll = 0;

  const activeCeldaUpper = activeWindow?.header?.celda?.trim().toUpperCase();
  const handled = new Set<string>();

  for (const celdaName of unsavedList) {
    const upper = celdaName.trim().toUpperCase();
    if (!upper || handled.has(upper)) continue;
    handled.add(upper);

    if (activeCeldaUpper && upper === activeCeldaUpper) {
      if (activeDiff.hasChanges) {
        detailsByCell.push(activeDiff);
        totalCellEditsAll += activeDiff.headerEditsCount + activeDiff.jointsEditsCount;
        totalJointsAddedAll += activeDiff.jointsAddedCount;
        totalJointsDeletedAll += activeDiff.jointsDeletedCount;
      }
      continue;
    }

    const env = mapeoDraftStore.getDraft<WindowData>('core', upper);
    if (env) {
      const diff = computeWindowDiff(env.baseline, env.draft, {
        isNewEntity: env.origin === 'new',
      });
      if (diff.hasChanges) {
        detailsByCell.push(diff);
        totalCellEditsAll += diff.headerEditsCount + diff.jointsEditsCount;
        totalJointsAddedAll += diff.jointsAddedCount;
        totalJointsDeletedAll += diff.jointsDeletedCount;
      }
      continue;
    }

    try {
      const winRaw = localStorage.getItem(`geolog_window_${celdaName}`);
      const snapRaw = localStorage.getItem(`geolog_window_snapshot_${celdaName}`);
      const winObj: WindowData | null = winRaw ? JSON.parse(winRaw) : null;
      const snapObj: WindowData | null = snapRaw ? JSON.parse(snapRaw) : null;
      if (winObj) {
        const diff = computeWindowDiff(snapObj, winObj, {
          isNewEntity: snapRaw === null && Boolean(winObj?.header?.celda),
        });
        if (diff.hasChanges) {
          detailsByCell.push(diff);
          totalCellEditsAll += diff.headerEditsCount + diff.jointsEditsCount;
          totalJointsAddedAll += diff.jointsAddedCount;
          totalJointsDeletedAll += diff.jointsDeletedCount;
        }
      }
    } catch {
      // ignore corrupted legacy cache
    }
  }

  if (activeDiff.hasChanges && activeCeldaUpper && !handled.has(activeCeldaUpper)) {
    detailsByCell.push(activeDiff);
    totalCellEditsAll += activeDiff.headerEditsCount + activeDiff.jointsEditsCount;
    totalJointsAddedAll += activeDiff.jointsAddedCount;
    totalJointsDeletedAll += activeDiff.jointsDeletedCount;
  }

  const finalNames = detailsByCell.map((d) => d.celda);
  return {
    totalWindowsWithChanges: detailsByCell.length,
    totalCellEditsAll,
    totalJointsAddedAll,
    totalJointsDeletedAll,
    unsavedCeldas: finalNames,
    detailsByCell,
    windowsList: detailsByCell.map((d) => ({ celda: d.celda, diff: d })),
    activeDiff,
  };
}

export interface PltDiffBreakdown {
  added: number;
  modified: number;
  deleted: number;
  totalRows: number;
  totalChanges: number;
  fieldsChanged?: number;
  rowDeltas?: ArrayRowDelta[];
}

export function computePltIrregularDiff(
  beforeRows: Record<string, any>[] | null | undefined,
  afterRows: Record<string, any>[] | null | undefined
): PltDiffBreakdown {
  const bCanon = canonicalizePltIrregularRows(beforeRows);
  const aCanon = canonicalizePltIrregularRows(afterRows);
  const res = diffPltIrregularRows(bCanon, aCanon);
  const totalChanges = res.added + res.deleted + res.modifiedRows;
  return {
    added: res.added,
    modified: res.modifiedRows,
    deleted: res.deleted,
    totalRows: aCanon.length,
    totalChanges,
    fieldsChanged: res.fieldsChanged,
    rowDeltas: res.rowDeltas,
  };
}
