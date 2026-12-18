import { useState, useMemo, useEffect } from 'react';
import {
  Save,
  AlertTriangle,
  Check,
  Database,
  X,
  Activity,
  AlertCircle,
  BookOpen,
  FileSearch,
  Layers,
} from 'lucide-react';
import type { PersistenceScope } from '../../persistence/canonical';
import { buildMapeoSaveAuditReport, type SaveAuditReport } from '../../persistence/saveReport';
import { SaveDiffDetailModal } from '../ui/SaveDiffDetailModal';
import type { WindowData, AllWindowsDiffSummary } from '../../utils/diffUtils';
import { validatePltEnsayosList } from '../../utils/mandatoryRules';
import { validateWindowDuplicateCelda } from '../../utils/qaqcValidator';
import { validatePltQAQC } from '../../utils/pltQaQcRules';
import type { QaQcAlert } from '../../types/validation';
import type { PendingValidation } from '../../utils/cellRegistry';

export interface PltDiffSummary {
  added: number;
  modified: number;
  deleted: number;
  totalChanges: number;
  totalRows: number;
}

interface SaveConfirmModalProps {
  validationAlerts: QaQcAlert[];
  validationPending: boolean;
  validationError?: string;
  isOpen: boolean;
  moduleScope: PersistenceScope;
  initialTarget?: 'active' | 'all';
  onClose: () => void;
  onConfirmSave: (scope: 'active' | 'all') => void;
  activeWindow: WindowData | null;
  dbSnapshotData?: WindowData | null;
  isActiveNewWindow?: boolean;
  workspaceDiff: AllWindowsDiffSummary;
  pltDiff?: PltDiffSummary;
  pltEnsayos?: any[];
  pltSnapshot?: any[];
  pltHeader?: WindowData['header'] | null;
  pltCeldaName?: string | null;
  pendingPltCells?: string[];
  otherModulePendingNames?: string[];
  onOpenCatalogs?: () => void;
  /** Celdas pendientes con estado de validación inválido (persistido). */
  invalidPendingCells?: PendingValidation[];
  dbCellNames?: string[];
  originalCelda?: string | null;
  knownCells?: string[];
}

export default function SaveConfirmModal({
  validationAlerts,
  validationPending,
  validationError,
  isOpen,
  moduleScope,
  initialTarget,
  onClose,
  onConfirmSave,
  activeWindow,
  dbSnapshotData = null,
  isActiveNewWindow = false,
  workspaceDiff,
  pltDiff,
  pltEnsayos = [],
  pltSnapshot = [],
  pltHeader = null,
  pltCeldaName = null,
  pendingPltCells = [],
  otherModulePendingNames,
  onOpenCatalogs,
  invalidPendingCells = [],
  dbCellNames = [],
  originalCelda = null,
  knownCells = [],
}: SaveConfirmModalProps) {
  const isPltModule = moduleScope === 'plt';
  const activeHasChanges = isPltModule
    ? Boolean(pltDiff && pltDiff.totalChanges > 0)
    : workspaceDiff.activeDiff.hasChanges;
  const hasPltChanges =
    isPltModule && Boolean((pltDiff && pltDiff.totalChanges > 0) || pendingPltCells.length > 0);
  const hasAnyWindowChanges = !isPltModule && workspaceDiff.totalWindowsWithChanges > 0;

  const pltPendingList = useMemo(
    () => [
      ...new Set([
        ...pendingPltCells,
        ...(pltDiff && pltDiff.totalChanges > 0 && pltCeldaName ? [pltCeldaName] : []),
      ]),
    ],
    [pendingPltCells, pltDiff, pltCeldaName]
  );
  const totalPltCellsCount = pltPendingList.length;

  const mapeoIssues = useMemo(
    () =>
      isPltModule
        ? []
        : validationAlerts.filter((a) => a.type === 'VACIO' && !a.fieldId?.startsWith('plt-')),
    [isPltModule, validationAlerts]
  );

  const pltIssues = useMemo(() => {
    if (!isPltModule) return [];
    return Array.isArray(pltEnsayos) && pltEnsayos.length > 0 ? validatePltEnsayosList(pltEnsayos) : [];
  }, [isPltModule, pltEnsayos]);

  const qaqcAlerts = useMemo(() => {
    if (isPltModule) {
      const serverPltAlerts = validationAlerts.filter(
        (a) => a.type !== 'VACIO' && a.fieldId?.startsWith('plt-')
      );
      const localPltAlerts =
        Array.isArray(pltEnsayos) && pltEnsayos.length > 0
          ? validatePltQAQC(pltEnsayos, pltHeader ?? activeWindow?.header ?? null)
          : [];
      const seen = new Set<string>();
      const combined: QaQcAlert[] = [];
      for (const item of [...serverPltAlerts, ...localPltAlerts]) {
        const key = `${item.ruleId}|${item.fieldId}|${item.message}`;
        if (!seen.has(key)) {
          seen.add(key);
          combined.push(item);
        }
      }
      return combined;
    }

    const dupAlerts = activeWindow
      ? validateWindowDuplicateCelda(activeWindow.header, { dbCellNames, originalCelda, knownCells })
      : [];
    const serverCoreAlerts = validationAlerts.filter(
      (a) => a.type !== 'VACIO' && !a.fieldId?.startsWith('plt-')
    );
    return [...serverCoreAlerts, ...dupAlerts];
  }, [
    isPltModule,
    validationAlerts,
    activeWindow,
    pltEnsayos,
    pltHeader,
    dbCellNames,
    originalCelda,
    knownCells,
  ]);

  const qaqcCriticas = qaqcAlerts.filter((a) => a.type === 'CRITICA');
  const qaqcAdvertencias = qaqcAlerts.filter((a) => a.type === 'ADVERTENCIA');

  const resolveScope = (): 'active' | 'all' => {
    const batchCount = isPltModule ? totalPltCellsCount : workspaceDiff.totalWindowsWithChanges;
    if (initialTarget === 'active' && activeHasChanges) return 'active';
    if (initialTarget === 'all') return activeHasChanges && batchCount <= 1 ? 'active' : 'all';
    return activeHasChanges ? 'active' : 'all';
  };

  const [selectedScope, setSelectedScope] = useState<'active' | 'all'>(resolveScope);
  const [showDetailInspector, setShowDetailInspector] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedScope(resolveScope());
      setShowDetailInspector(false);
    }
  }, [isOpen, initialTarget, moduleScope, activeHasChanges, totalPltCellsCount, workspaceDiff.totalWindowsWithChanges]);

  const previewReport: SaveAuditReport | null = useMemo(() => {
    if (!isOpen) return null;
    const effectiveTarget: 'active' | 'all' = selectedScope === 'active' && activeHasChanges ? 'active' : 'all';
    return buildMapeoSaveAuditReport({
      phase: 'preview',
      moduleScope,
      target: effectiveTarget,
      activeWindow,
      dbSnapshotData,
      isActiveNewWindow,
      activePltCelda: pltCeldaName || activeWindow?.header?.celda || null,
      pltEnsayos,
      pltSnapshot,
      pendingPltCells: pltPendingList,
      otherModulePendingNames,
    });
  }, [
    isOpen,
    selectedScope,
    activeHasChanges,
    moduleScope,
    activeWindow,
    dbSnapshotData,
    isActiveNewWindow,
    pltCeldaName,
    pltEnsayos,
    pltSnapshot,
    pltPendingList,
    otherModulePendingNames,
  ]);

  const otherInvalidCells =
    !isPltModule && selectedScope === 'all'
      ? invalidPendingCells.filter((v) => v.celda !== activeWindow?.header.celda)
      : [];

  const totalBlockingIssuesCount = mapeoIssues.length + pltIssues.length + qaqcCriticas.length;
  const scopedValidationPending = !isPltModule && Boolean(activeWindow && validationPending);
  const hasBlockingErrors = totalBlockingIssuesCount > 0 || scopedValidationPending;

  if (!isOpen) return null;

  const moduleTitle = isPltModule ? 'Ensayos PLT Irregulares' : 'Mapeo Cabecera / Estructuras';
  const activeEntityName = isPltModule
    ? pltCeldaName || activeWindow?.header.celda || 'Celda Activa'
    : activeWindow?.header.celda || 'Celda Activa';
  const isScopeActive = selectedScope === 'active' && activeHasChanges;

  const reportEntities = previewReport?.entities ?? [];
  const totalFieldsReport = reportEntities.reduce((acc, e) => acc + e.totalFieldsChanged, 0);
  const totalAddedReport = reportEntities.reduce((acc, e) => acc + e.totalRowsAdded, 0);
  const totalDeletedReport = reportEntities.reduce((acc, e) => acc + e.totalRowsDeleted, 0);
  const hasInspectableChanges =
    totalFieldsReport > 0 ||
    totalAddedReport > 0 ||
    totalDeletedReport > 0 ||
    reportEntities.some((e) => e.isNew);

  const singlePendingName = isPltModule
    ? totalPltCellsCount === 1
      ? pltPendingList[0]
      : null
    : workspaceDiff.totalWindowsWithChanges === 1
      ? workspaceDiff.unsavedCeldas[0]
      : null;

  return (
    <>
      <div className="fixed inset-0 view-modal z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-md animate-fade-in text-left">
        <div className="w-full max-w-2xl flex flex-col border border-[#cbd5e1] dark:border-[#1e3a5f] rounded-2xl shadow-2xl relative overflow-hidden bg-white dark:bg-[#0b1528] text-[#0f172a] dark:text-[#f1f5f9] max-h-[90vh]">
          {/* Línea superior de acento */}
          <div
            className={`h-1.5 w-full shrink-0 bg-gradient-to-r ${
              isPltModule
                ? 'from-cyan-500 via-teal-400 to-blue-500'
                : 'from-emerald-500 via-cyan-400 to-blue-500'
            }`}
          />

          {/* Cabecera */}
          <div className="flex justify-between items-center px-6 py-4 border-b border-[#e2e8f0] dark:border-[#182947] bg-[#f8fafc] dark:bg-[#060d1b] shrink-0">
            <div className="flex items-center gap-3">
              <div
                className={`p-2 rounded-xl border ${
                  isPltModule
                    ? 'bg-cyan-100 dark:bg-cyan-500/15 border-cyan-300 dark:border-cyan-500/35 text-cyan-800 dark:text-cyan-300'
                    : 'bg-emerald-100 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-400'
                }`}
              >
                <Save size={20} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-[#0f172a] dark:text-[#f1f5f9] uppercase tracking-wider">
                  Guardar Cambios · {moduleTitle}
                </h3>
                <p className="text-xs text-[#475569] dark:text-[#94a3b8]">
                  Sincronización aislada del módulo <strong>{moduleTitle}</strong> hacia SQL Server
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[#e2e8f0] dark:hover:bg-[#14233f] text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Contenido */}
          <div className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
            {/* Selector de Alcance */}
            {(hasPltChanges || hasAnyWindowChanges) && (
              <div className="space-y-2.5">
                <label className="text-xs font-black text-[#334155] dark:text-[#cbd5e1] uppercase tracking-wider block">
                  Alcance del Guardado ({moduleTitle}):
                </label>

                <div className="grid grid-cols-1 gap-2.5">
                  {activeHasChanges && (
                    <button
                      type="button"
                      onClick={() => setSelectedScope('active')}
                      className={`p-3.5 rounded-xl border text-left transition-all relative flex items-start gap-3 ${
                        isScopeActive
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 dark:border-emerald-500/60 ring-1 ring-emerald-500/30'
                          : 'bg-[#f8fafc] dark:bg-[#071022] border-[#cbd5e1] dark:border-[#1e3354] hover:border-[#94a3b8] dark:hover:border-[#2e4b77]'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                          isScopeActive
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-[#94a3b8] dark:border-[#475569]'
                        }`}
                      >
                        {isScopeActive && <Check size={11} className="stroke-[3]" />}
                      </div>
                      <div className="space-y-0.5 flex-1">
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-xs font-bold text-[#0f172a] dark:text-[#f1f5f9] inline-flex items-center gap-1.5">
                            <Database size={13} className="text-cyan-700 dark:text-cyan-400" />
                            Solo Celda Activa:{' '}
                            <strong className="text-cyan-800 dark:text-cyan-300">{activeEntityName}</strong>
                          </span>
                          <span className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-500/35 shrink-0">
                            {isPltModule
                              ? `${pltDiff?.totalChanges ?? 0} cambios PLT`
                              : `${workspaceDiff.activeDiff.totalEdits} cambios`}
                          </span>
                        </div>
                        <p className="text-xs text-[#475569] dark:text-[#94a3b8]">
                          Sincronizará únicamente las modificaciones de {moduleTitle} en esta celda.
                        </p>
                      </div>
                    </button>
                  )}

                  {(!activeHasChanges ||
                    (isPltModule ? totalPltCellsCount > 1 : workspaceDiff.totalWindowsWithChanges > 1)) && (
                    <button
                      type="button"
                      onClick={() => setSelectedScope('all')}
                      className={`p-3.5 rounded-xl border text-left transition-all relative flex items-start gap-3 ${
                        !isScopeActive
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 dark:border-emerald-500/60 ring-1 ring-emerald-500/30'
                          : 'bg-[#f8fafc] dark:bg-[#071022] border-[#cbd5e1] dark:border-[#1e3354] hover:border-[#94a3b8] dark:hover:border-[#2e4b77]'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                          !isScopeActive
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-[#94a3b8] dark:border-[#475569]'
                        }`}
                      >
                        {!isScopeActive && <Check size={11} className="stroke-[3]" />}
                      </div>
                      <div className="space-y-0.5 flex-1">
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-xs font-bold text-[#0f172a] dark:text-[#f1f5f9] inline-flex items-center gap-1.5">
                            <Layers size={13} className="text-emerald-700 dark:text-emerald-400" />
                            {singlePendingName
                              ? `Celda pendiente: ${singlePendingName}`
                              : isPltModule
                                ? `TODOS los PLT pendientes (${Math.max(totalPltCellsCount, 1)})`
                                : `TODAS las celdas pendientes (${workspaceDiff.totalWindowsWithChanges})`}
                          </span>
                          <span className="text-[11px] font-extrabold text-cyan-800 dark:text-cyan-200 bg-cyan-100 dark:bg-cyan-500/20 px-2 py-0.5 rounded border border-cyan-300 dark:border-cyan-500/35 shrink-0">
                            {isPltModule
                              ? `${Math.max(totalPltCellsCount, 1)} reg.`
                              : `${workspaceDiff.totalCellEditsAll + workspaceDiff.totalJointsAddedAll + workspaceDiff.totalJointsDeletedAll} cambios`}
                          </span>
                        </div>
                        <p className="text-xs text-[#475569] dark:text-[#94a3b8]">
                          {isPltModule
                            ? `Incluye: ${pltPendingList.join(', ') || activeEntityName}`
                            : `Incluye: ${workspaceDiff.unsavedCeldas.join(', ')}`}
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Resumen Pre-Guardado Desglosado */}
            <div className="bg-[#f8fafc] dark:bg-[#071022] border border-[#cbd5e1] dark:border-[#1e3354] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-cyan-800 dark:text-cyan-300 uppercase tracking-wider">
                  <Activity size={15} />
                  <span>Resumen de Cambios a Enviar a SQL Server</span>
                </div>
                {hasInspectableChanges && (
                  <button
                    type="button"
                    onClick={() => setShowDetailInspector(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-700 hover:bg-cyan-600 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white border border-cyan-800 dark:border-cyan-400/35 text-[11px] font-bold transition-colors shadow-xs"
                  >
                    <FileSearch size={13} />
                    <span>Ver detalle completo</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white dark:bg-[#0d1930] border border-[#e2e8f0] dark:border-[#1e3354] rounded-lg p-2.5 text-center">
                  <div className="text-[11px] font-bold text-[#475569] dark:text-[#94a3b8] uppercase">
                    Campos Editados
                  </div>
                  <div className="text-base font-black text-cyan-700 dark:text-cyan-300">
                    {totalFieldsReport}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0d1930] border border-[#e2e8f0] dark:border-[#1e3354] rounded-lg p-2.5 text-center">
                  <div className="text-[11px] font-bold text-[#475569] dark:text-[#94a3b8] uppercase">
                    {isPltModule ? 'Ensayos Nuevos' : 'Est. Nuevas'}
                  </div>
                  <div className="text-base font-black text-emerald-700 dark:text-emerald-300">
                    +{totalAddedReport}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#0d1930] border border-[#e2e8f0] dark:border-[#1e3354] rounded-lg p-2.5 text-center">
                  <div className="text-[11px] font-bold text-[#475569] dark:text-[#94a3b8] uppercase">
                    {isPltModule ? 'Ensayos Elim.' : 'Est. Eliminadas'}
                  </div>
                  <div className="text-base font-black text-rose-700 dark:text-rose-300">
                    -{totalDeletedReport}
                  </div>
                </div>
              </div>

              {reportEntities.length > 0 && (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {reportEntities.map((ent) => (
                    <div
                      key={ent.entityName}
                      className="rounded-lg border border-[#e2e8f0] dark:border-[#1b2e4d] bg-white dark:bg-[#0b1528] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-black text-[#0f172a] dark:text-[#f1f5f9]">
                          {ent.entityName}
                        </span>
                        <span className="text-[11px] font-bold text-[#475569] dark:text-[#94a3b8]">
                          {ent.isNew ? 'Celda nueva' : `${ent.sections.length} sección(es)`}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ent.sections.map((sec) => (
                          <span
                            key={sec.sectionId}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#f1f5f9] dark:bg-[#11203b] border border-[#cbd5e1] dark:border-[#243c63] text-[#1e293b] dark:text-[#e2e8f0]"
                          >
                            {sec.sectionId === 'plt' ? (
                              <Activity size={11} className="text-cyan-700 dark:text-cyan-400" />
                            ) : (
                              <Layers size={11} className="text-amber-700 dark:text-amber-400" />
                            )}
                            <span>{sec.sectionLabel}:</span>
                            {sec.fieldsChanged > 0 && (
                              <strong className="text-cyan-800 dark:text-cyan-300">{sec.fieldsChanged}c</strong>
                            )}
                            {sec.added > 0 && (
                              <strong className="text-emerald-700 dark:text-emerald-300">+{sec.added}</strong>
                            )}
                            {sec.deleted > 0 && (
                              <strong className="text-rose-700 dark:text-rose-300">-{sec.deleted}</strong>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Nota de aislamiento del otro módulo */}
            {previewReport && previewReport.otherModulePendingCount > 0 && (
              <div className="bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-300 dark:border-cyan-500/35 rounded-xl p-3 text-xs text-cyan-950 dark:text-cyan-200 flex items-start gap-2.5">
                <Layers size={16} className="shrink-0 text-cyan-700 dark:text-cyan-300 mt-0.5" />
                <div>
                  <span className="font-bold">Aislamiento activo:</span> Tienes{' '}
                  <strong>{previewReport.otherModulePendingCount}</strong> celda(s) pendientes en{' '}
                  <strong>{previewReport.otherModuleLabel}</strong> ({previewReport.otherModulePendingNames.join(', ')}).
                  Permanecerán intactas en tu sesión local.
                </div>
              </div>
            )}

            {/* Banner de Bloqueo Crítico */}
            {hasBlockingErrors && (
              <div className="bg-rose-50 dark:bg-rose-950/80 border-2 border-rose-500 rounded-2xl p-4 space-y-3 text-rose-950 dark:text-rose-100">
                <div className="flex items-start gap-3 border-b border-rose-300 dark:border-rose-500/30 pb-3">
                  <div className="p-2 bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/50 text-rose-700 dark:text-rose-400 rounded-xl shrink-0">
                    <AlertCircle size={22} />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-rose-900 dark:text-rose-100 uppercase tracking-wide">
                      ¡GUARDADO BLOQUEADO!
                    </h4>
                    <p className="text-xs text-rose-800 dark:text-rose-300 font-medium mt-0.5">
                      {scopedValidationPending
                        ? validationError || 'Esperando la validación actual del servidor.'
                        : `Se detectaron ${totalBlockingIssuesCount} inconsistencia(s) en ${moduleTitle} que impiden guardar.`}
                    </p>
                  </div>
                </div>

                <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                  {qaqcCriticas.map((err, idx) => (
                    <div
                      key={`qaqc-${idx}`}
                      className="text-xs bg-white dark:bg-red-950/70 border border-red-300 dark:border-red-500/50 rounded-xl p-3 flex items-center justify-between text-red-950 dark:text-red-100 shadow-xs"
                    >
                      <span className="font-semibold leading-tight">{err.message}</span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-red-100 dark:bg-red-500/30 text-red-800 dark:text-red-200 uppercase shrink-0 ml-2 border border-red-300 dark:border-red-500/40">
                        Crítico
                      </span>
                    </div>
                  ))}
                  {mapeoIssues.map((issue, idx) => (
                    <div
                      key={`map-${idx}`}
                      className="text-xs bg-white dark:bg-violet-900/60 border border-violet-300 dark:border-violet-500/40 rounded-xl p-3 flex items-center justify-between text-violet-950 dark:text-violet-100 shadow-xs"
                    >
                      <span className="font-semibold leading-tight">{issue.message}</span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-violet-100 dark:bg-violet-500/30 text-violet-800 dark:text-violet-200 uppercase shrink-0 ml-2 border border-violet-300 dark:border-violet-500/40">
                        {issue.section}
                      </span>
                    </div>
                  ))}
                  {pltIssues.map((issue, idx) => (
                    <div
                      key={`plt-${idx}`}
                      className="text-xs bg-white dark:bg-violet-900/60 border border-violet-300 dark:border-violet-500/40 rounded-xl p-3 flex items-center justify-between text-violet-950 dark:text-violet-100 shadow-xs"
                    >
                      <span className="font-semibold leading-tight">{issue.message}</span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-violet-100 dark:bg-violet-500/30 text-violet-800 dark:text-violet-200 uppercase shrink-0 ml-2 border border-violet-300 dark:border-violet-500/40">
                        Ensayos PLT
                      </span>
                    </div>
                  ))}
                  {otherInvalidCells.map((v) => (
                    <div
                      key={`other-${v.celda}`}
                      className="text-xs bg-white dark:bg-violet-900/60 border border-violet-300 dark:border-violet-500/40 rounded-xl p-3 text-violet-950 dark:text-violet-100 shadow-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black uppercase tracking-wider">{v.celda}</span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-violet-100 dark:bg-violet-500/30 text-violet-800 dark:text-violet-200 uppercase">
                          {v.count} problema(s)
                        </span>
                      </div>
                      <div className="mt-1 space-y-0.5">
                        {v.issues.slice(0, 4).map((msg, i) => (
                          <p key={i} className="text-[11px] leading-snug">• {msg}</p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {onOpenCatalogs && !isPltModule && (
                  <div className="bg-amber-50 dark:bg-amber-500/15 border border-amber-400 dark:border-amber-500/50 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-amber-950 dark:text-amber-100 text-xs">
                    <span className="font-semibold">
                      Verifique combinaciones válidas en el Catálogo Geomecánico de Ventanas.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCatalogs();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0f172a] font-black text-xs transition-all active:scale-95"
                    >
                      <BookOpen size={13} />
                      <span>Ver Catálogos</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Advertencias QA/QC */}
            {qaqcAdvertencias.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-500/40 rounded-xl p-3.5 space-y-2 text-amber-950 dark:text-amber-100">
                <div className="flex items-center justify-between gap-2 border-b border-amber-200 dark:border-amber-500/25 pb-2">
                  <div className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                    <AlertTriangle size={15} className="text-amber-700 dark:text-amber-400 shrink-0" />
                    <span>Advertencias QA/QC (No bloquean guardado)</span>
                  </div>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-500/25 text-amber-950 dark:text-amber-100">
                    {qaqcAdvertencias.length}
                  </span>
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                  {qaqcAdvertencias.map((err, idx) => (
                    <div
                      key={`qaqc-warn-${idx}`}
                      className="text-xs bg-white dark:bg-amber-950/60 border border-amber-200 dark:border-amber-500/35 rounded-lg p-2 flex items-center justify-between"
                    >
                      <span className="font-semibold leading-tight">{err.message}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/25 text-amber-900 dark:text-amber-200 uppercase shrink-0 ml-2">
                        Advertencia
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!hasBlockingErrors && (
              <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 rounded-xl text-amber-900 dark:text-amber-200 text-xs">
                <AlertTriangle size={16} className="shrink-0 text-amber-700 dark:text-amber-400" />
                <span>
                  Al confirmar, los datos de <strong>{moduleTitle}</strong> serán guardados y auditados en SQL Server.
                </span>
              </div>
            )}
          </div>

          {/* Pie */}
          <div className="px-6 py-4 border-t border-[#e2e8f0] dark:border-[#182947] bg-[#f8fafc] dark:bg-[#060d1b] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-[#475569] dark:text-[#94a3b8] font-semibold">
              {scopedValidationPending
                ? 'Validando borrador en el servidor...'
                : hasBlockingErrors
                  ? 'Corrija los errores señalados para habilitar el guardado.'
                  : 'Revise el resumen o abra el detalle antes de confirmar.'}
            </span>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white dark:bg-[#0d1930] hover:bg-[#f1f5f9] dark:hover:bg-[#14233f] border border-[#cbd5e1] dark:border-[#243c63] text-[#334155] dark:text-[#cbd5e1] text-xs font-bold transition-all active:scale-95"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={hasBlockingErrors}
                onClick={() => !hasBlockingErrors && onConfirmSave(isScopeActive ? 'active' : 'all')}
                className={`flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-black tracking-wide transition-all uppercase ${
                  hasBlockingErrors
                    ? 'bg-[#e2e8f0] dark:bg-[#13223b] border border-[#cbd5e1] dark:border-[#1e3354] text-[#64748b] cursor-not-allowed'
                    : 'bg-emerald-700 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white border border-emerald-800 dark:border-emerald-400/35 shadow-sm active:scale-95'
                }`}
              >
                <Save size={14} />
                <span>Sí, Guardar Cambios</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <SaveDiffDetailModal
        isOpen={showDetailInspector}
        report={previewReport}
        onClose={() => setShowDetailInspector(false)}
      />
    </>
  );
}
