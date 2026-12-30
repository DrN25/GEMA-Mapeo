import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  cyrb53Hex,
  parseLosslessNumericInput,
  type FieldSpec,
} from '../src/persistence/canonical';
import {
  WINDOW_HEADER_SPECS,
  JOINT_ROW_SPECS,
  PLT_IRREGULAR_SPECS,
  canonicalizeWindowCore,
  canonicalizePltIrregularRows,
  computeWindowCoreHash,
  computePltIrregularHash,
  mapeoDraftStore,
  type WindowCoreLike,
} from '../src/persistence/mapeoSpecs';
import {
  computeWindowDiff,
  computeAllWindowsDiff,
  computePltIrregularDiff,
} from '../src/utils/diffUtils';
import { buildMapeoSaveAuditReport } from '../src/persistence/saveReport';
import { arePltRowsEqual } from '../src/utils/geomecColumns';
import {
  addPendingCell,
  removePendingCell,
  addPendingPltCell,
  removePendingPltCell,
  getUnsavedCeldas,
  getPendingPltCells,
  isCeldaProtegida,
  savePltDelta,
  getPltDelta,
} from '../src/utils/storageManager';
import {
  getPendingCellNames,
  getPendingCoreCellNames,
  isCellPending,
  isCoreCellPending,
  discardLocalCell,
} from '../src/utils/cellRegistry';
import type { JointRow, WindowHeader } from '../src/utils/rmrCalculator';

function installMemoryStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

function buildBaselineValue(spec: FieldSpec<any>, idx: number): any {
  switch (spec.kind) {
    case 'num':
      return idx + 2.5;
    case 'bool':
      return idx % 2 === 0;
    case 'date':
      return '2026-04-12';
    case 'upper':
      return `BASE_${spec.key.toUpperCase()}`;
    default:
      return `base_${spec.key}`;
  }
}

function buildMutatedValue(spec: FieldSpec<any>, current: any): any {
  switch (spec.kind) {
    case 'num':
      return Number(current) + 7.25;
    case 'bool':
      return !current;
    case 'date':
      return '2026-09-20';
    case 'upper':
      return `MUT_${spec.key.toUpperCase()}`;
    default:
      return `mut_${spec.key}`;
  }
}

function makeRecordFromSpecs<T extends Record<string, any>>(specs: readonly FieldSpec<T>[]): T {
  const rec: Record<string, any> = {};
  specs.forEach((s, idx) => {
    rec[s.key] = buildBaselineValue(s, idx);
  });
  return rec as T;
}

function makeBaseWindow(): WindowCoreLike {
  const header = {
    ...makeRecordFromSpecs(WINDOW_HEADER_SPECS),
    celda: 'WV-TEST-01',
  } as WindowHeader;
  const joint = {
    ...makeRecordFromSpecs(JOINT_ROW_SPECS),
    familia: 1,
    n_estructuras: 3,
  } as JointRow;
  return { header, joints: [joint] };
}

function makeBasePltRow(): Record<string, any> {
  return {
    ...makeRecordFromSpecs(PLT_IRREGULAR_SPECS),
    celda_mapeo: 'WV-TEST-01',
    codigo_muestra: 'M1',
  };
}

describe('GEMA-Mapeo persistence contracts, separation & immutability', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('never marks an existing window as "Celda Nueva" merely because snapshot storage is missing', () => {
    const win = makeBaseWindow();
    const diffWithoutExplicitNew = computeWindowDiff(null, win);
    assert.equal(diffWithoutExplicitNew.isNew, false);
    assert.equal(diffWithoutExplicitNew.hasChanges, false);
    assert.equal(diffWithoutExplicitNew.totalEdits, 0);

    const diffWithExplicitNew = computeWindowDiff(null, win, { isNewEntity: true });
    assert.equal(diffWithExplicitNew.isNew, true);
    assert.equal(diffWithExplicitNew.hasChanges, true);

    const workspaceSummary = computeAllWindowsDiff(win, null, { isActiveNewEntity: false });
    assert.equal(workspaceSummary.totalWindowsWithChanges, 0);
    assert.equal(workspaceSummary.activeDiff.isNew, false);
  });

  it('detects zero phantom dirty across numeric string equivalents and auto-clears reverted drafts', () => {
    const win = makeBaseWindow();
    const equiv = structuredClone(win) as any;
    equiv.header.este_from = `${win.header.este_from}00`;
    equiv.header.celda = ' wv-test-01 ';

    assert.equal(computeWindowCoreHash(equiv), computeWindowCoreHash(win));
    assert.equal(computeWindowDiff(win, equiv).hasChanges, false);

    // Non-vacant vs vacant joint consistency check + revert cleanup
    const edited = structuredClone(win);
    edited.header.comentario = 'Cambio temporal';

    const syncDirty = mapeoDraftStore.syncDraft({
      entityId: win.header.celda,
      scope: 'core',
      origin: 'db',
      baseline: win,
      draft: edited,
      canonicalize: canonicalizeWindowCore,
    });
    assert.equal(syncDirty.isDirty, true);
    assert.deepEqual(mapeoDraftStore.getPendingIds('core'), ['WV-TEST-01']);

    const syncReverted = mapeoDraftStore.syncDraft({
      entityId: win.header.celda,
      scope: 'core',
      origin: 'db',
      baseline: win,
      draft: structuredClone(win),
      canonicalize: canonicalizeWindowCore,
    });
    assert.equal(syncReverted.isDirty, false);
    assert.deepEqual(mapeoDraftStore.getPendingIds('core'), []);
    assert.equal(mapeoDraftStore.getDraft('core', win.header.celda), null);
  });

  it('strictly isolates Cabecera/Estructuras (core) and PLT Irregulares (plt) drafts & diffs', () => {
    const win = makeBaseWindow();
    const editedWin = structuredClone(win);
    editedWin.header.sector = 'SECTOR_NORTE_2';

    const basePlt = [makeBasePltRow()];
    const editedPlt = [
      {
        ...basePlt[0],
        proyecto: 'CHALCOBAMBA',
        ancho_w: 55.2,
        ucs: 142.8,
        muestra_valida_longitud: 'NO',
      },
    ];

    mapeoDraftStore.syncDraft({
      entityId: win.header.celda,
      scope: 'core',
      origin: 'db',
      baseline: win,
      draft: editedWin,
      canonicalize: canonicalizeWindowCore,
    });
    mapeoDraftStore.syncDraft({
      entityId: win.header.celda,
      scope: 'plt',
      origin: 'db',
      baseline: basePlt,
      draft: editedPlt,
      canonicalize: canonicalizePltIrregularRows,
    });

    assert.deepEqual(mapeoDraftStore.getPendingIds('core'), ['WV-TEST-01']);
    assert.deepEqual(mapeoDraftStore.getPendingIds('plt'), ['WV-TEST-01']);
    assert.equal(arePltRowsEqual(basePlt[0], editedPlt[0]), false);

    // Discarding PLT keeps core intact, and vice versa
    mapeoDraftStore.discardDraft('plt', win.header.celda);
    assert.deepEqual(mapeoDraftStore.getPendingIds('plt'), []);
    assert.deepEqual(mapeoDraftStore.getPendingIds('core'), ['WV-TEST-01']);

    mapeoDraftStore.markCleanSaved('core', win.header.celda, editedWin, canonicalizeWindowCore);
    assert.deepEqual(mapeoDraftStore.getPendingIds('core'), []);
  });

  it('covers 100% of WindowHeader (37), JointRow (18) and PLT Irregular (37) fields', () => {
    assert.equal(WINDOW_HEADER_SPECS.length, 37);
    assert.equal(JOINT_ROW_SPECS.length, 18);
    assert.equal(PLT_IRREGULAR_SPECS.length, 37);

    const win = makeBaseWindow();
    const baseWinHash = computeWindowCoreHash(win);

    for (const spec of WINDOW_HEADER_SPECS) {
      const next = structuredClone(win) as any;
      next.header[spec.key] = buildMutatedValue(spec, next.header[spec.key]);
      assert.notEqual(
        computeWindowCoreHash(next),
        baseWinHash,
        `WindowHeader field '${spec.key}' must alter canonical hash`
      );
      const diff = computeWindowDiff(win, next);
      assert.equal(diff.hasChanges, true, `WindowHeader field '${spec.key}' must trigger diff`);
    }

    for (const spec of JOINT_ROW_SPECS) {
      const next = structuredClone(win) as any;
      next.joints[0][spec.key] = buildMutatedValue(spec, next.joints[0][spec.key]);
      assert.notEqual(
        computeWindowCoreHash(next),
        baseWinHash,
        `JointRow field '${spec.key}' must alter canonical hash`
      );
      const diff = computeWindowDiff(win, next);
      assert.equal(diff.jointsEditsCount, 1, `JointRow field '${spec.key}' must trigger joint diff`);
    }

    const basePlt = [makeBasePltRow()];
    const basePltHash = computePltIrregularHash(basePlt);

    for (const spec of PLT_IRREGULAR_SPECS) {
      const nextPlt = [structuredClone(basePlt[0])];
      nextPlt[0][spec.key] = buildMutatedValue(spec, nextPlt[0][spec.key]);
      assert.notEqual(
        computePltIrregularHash(nextPlt),
        basePltHash,
        `PLT irregular field '${spec.key}' must alter canonical hash`
      );
      assert.equal(
        arePltRowsEqual(basePlt[0], nextPlt[0]),
        false,
        `arePltRowsEqual must detect change in '${spec.key}'`
      );
      const pltDiff = computePltIrregularDiff(basePlt, nextPlt);
      assert.equal(pltDiff.totalChanges, 1, `computePltIrregularDiff must detect '${spec.key}'`);
    }
  });

  it('preserves intermediate numeric inputs without coercion loss', () => {
    assert.match(cyrb53Hex('mapeo-check'), /^[0-9a-f]+$/);
    assert.deepEqual(parseLosslessNumericInput('15.'), {
      buffer: '15.',
      isIntermediate: true,
      numericValue: 15,
    });
    assert.deepEqual(parseLosslessNumericInput('-'), {
      buffer: '-',
      isIntermediate: true,
      numericValue: null,
    });
  });

  it('builds separated Mapeo core vs PLT save audit reports with cell and row deltas', () => {
    const win = makeBaseWindow();
    const editedWin = structuredClone(win);
    editedWin.header.mapeador = 'ING_QAQC';
    editedWin.joints[0].dip = 72;
    editedWin.joints.push({ ...win.joints[0], familia: 2, distancia: 6.5 });

    const basePlt = [makeBasePltRow()];
    const editedPlt = [
      { ...basePlt[0], fuerza_p: 68.4 },
      { ...basePlt[0], codigo_muestra: 'M2', fuerza_p: 24.5 },
    ];

    mapeoDraftStore.syncDraft({
      entityId: win.header.celda,
      scope: 'core',
      origin: 'db',
      baseline: win,
      draft: editedWin,
      canonicalize: canonicalizeWindowCore,
    });
    mapeoDraftStore.syncDraft({
      entityId: win.header.celda,
      scope: 'plt',
      origin: 'db',
      baseline: basePlt,
      draft: editedPlt,
      canonicalize: canonicalizePltIrregularRows,
    });

    const coreReport = buildMapeoSaveAuditReport({
      phase: 'preview',
      moduleScope: 'core',
      target: 'active',
      activeWindow: editedWin,
      dbSnapshotData: win,
    });

    assert.equal(coreReport.moduleScope, 'core');
    assert.equal(coreReport.otherModulePendingCount, 1);
    assert.deepEqual(coreReport.otherModulePendingNames, ['WV-TEST-01']);
    assert.equal(coreReport.entities.length, 1);

    const headerSec = coreReport.entities[0].sections.find((s) => s.sectionId === 'header');
    assert.ok(headerSec?.scalarChanges?.some((c) => c.fieldKey === 'mapeador' && c.to === 'ING_QAQC'));

    const jointsSec = coreReport.entities[0].sections.find((s) => s.sectionId === 'joints');
    assert.equal(jointsSec?.added, 1);
    assert.ok(jointsSec?.rowDeltas?.some((r) => r.status === 'modified' && r.changes.some((c) => c.fieldKey === 'dip')));
    assert.ok(jointsSec?.rowDeltas?.some((r) => r.status === 'added'));

    const pltReport = buildMapeoSaveAuditReport({
      phase: 'committed',
      moduleScope: 'plt',
      target: 'all',
      activeWindow: editedWin,
      activePltCelda: 'WV-TEST-01',
      pltEnsayos: editedPlt,
      pltSnapshot: basePlt,
      pendingPltCells: ['WV-TEST-01'],
      timestampIso: '2026-12-17T19:35:00.000Z',
    });

    assert.equal(pltReport.moduleScope, 'plt');
    assert.equal(pltReport.phase, 'committed');
    assert.equal(pltReport.entities[0].sections.length, 1);
    assert.equal(pltReport.entities[0].sections[0].added, 1);
    assert.equal(pltReport.entities[0].sections[0].rowDeltas?.length, 2);
  });

  it('prevents sticky origin="new" false dirty when a matching DB baseline is provided', () => {
    const win = makeBaseWindow();
    const res = mapeoDraftStore.syncDraft({
      entityId: win.header.celda,
      scope: 'core',
      origin: 'new',
      baseline: win,
      draft: structuredClone(win),
      canonicalize: canonicalizeWindowCore,
    });
    assert.equal(res.isDirty, false);
    assert.deepEqual(mapeoDraftStore.getPendingIds('core'), []);
    assert.equal(mapeoDraftStore.getDraft('core', win.header.celda), null);
  });

  it('keeps legacy pending lists case-insensitive, isolates core from PLT, and cleans fully on discard', () => {
    // Mixed-case legacy entries must match/remove cleanly regardless of casing
    localStorage.setItem('geolog_unsaved_windows', JSON.stringify(['rtf_001']));
    localStorage.setItem('geolog_plt_pending', JSON.stringify(['plt_002']));
    assert.equal(isCeldaProtegida('RTF_001'), true);
    addPendingCell('RTF_001');
    assert.deepEqual(getUnsavedCeldas(), ['rtf_001']);
    removePendingCell('RTF_001');
    assert.deepEqual(getUnsavedCeldas(), []);
    assert.equal(localStorage.getItem('geolog_unsaved_windows'), null);

    // PLT pending cell must NOT leak into getPendingCoreCellNames / isCoreCellPending
    assert.equal(isCoreCellPending('PLT_002'), false);
    assert.equal(isCellPending('PLT_002'), true);
    assert.deepEqual(getPendingCoreCellNames(), []);
    assert.deepEqual(getPendingCellNames(), ['PLT_002']);

    addPendingPltCell('plt_002');
    assert.deepEqual(getPendingPltCells(), ['plt_002']);
    removePendingPltCell('PLT_002');
    assert.deepEqual(getPendingPltCells(), []);
    assert.equal(localStorage.getItem('geolog_plt_pending'), null);

    // discardLocalCell clears core + plt + delta + legacy keys
    const win = makeBaseWindow();
    const edited = structuredClone(win);
    edited.header.comentario = 'temp';
    mapeoDraftStore.syncDraft({
      entityId: win.header.celda,
      scope: 'core',
      origin: 'db',
      baseline: win,
      draft: edited,
      canonicalize: canonicalizeWindowCore,
    });
    addPendingCell(win.header.celda);
    addPendingPltCell(win.header.celda);
    savePltDelta(win.header.celda, [makeBasePltRow()], 'full');

    discardLocalCell(win.header.celda);
    assert.deepEqual(mapeoDraftStore.getPendingIds('core'), []);
    assert.deepEqual(mapeoDraftStore.getPendingIds('plt'), []);
    assert.deepEqual(getUnsavedCeldas(), []);
    assert.deepEqual(getPendingPltCells(), []);
    assert.deepEqual(getPltDelta(win.header.celda), []);
  });
});
