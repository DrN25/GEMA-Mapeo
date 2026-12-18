import { useEffect, useState } from 'react';
import { RotateCcw, AlertOctagon, Check, X, Database, Layers } from 'lucide-react';
import type { PersistenceScope } from '../../persistence/canonical';
import type { WindowData, AllWindowsDiffSummary, PltDiffBreakdown } from '../../utils/diffUtils';

interface DiscardModalProps {
  isOpen: boolean;
  moduleScope: PersistenceScope;
  initialTarget?: 'active' | 'all';
  onClose: () => void;
  onConfirmDiscard: (scope: 'active' | 'all') => void;
  activeWindow: WindowData | null;
  workspaceDiff: AllWindowsDiffSummary;
  pltCeldaName?: string | null;
  pltDiff?: PltDiffBreakdown | null;
  pendingPltCells?: string[];
  /** Borradores locales puros (sin respaldo en BD): se ELIMINARÁN, no se restaurarán. */
  localOnlyCells: string[];
}

export default function DiscardModal({
  isOpen,
  moduleScope,
  initialTarget,
  onClose,
  onConfirmDiscard,
  activeWindow,
  workspaceDiff,
  pltCeldaName = null,
  pltDiff = null,
  pendingPltCells = [],
  localOnlyCells = [],
}: DiscardModalProps) {
  const isPltModule = moduleScope === 'plt';
  const activeHasWindowChanges = workspaceDiff.activeDiff.hasChanges;
  const activeHasPltChanges = Boolean(pltDiff && pltDiff.totalChanges > 0);
  const activeHasChanges = isPltModule ? activeHasPltChanges : activeHasWindowChanges;

  const [selectedScope, setSelectedScope] = useState<'active' | 'all'>(
    initialTarget === 'active' && activeHasChanges ? 'active' : activeHasChanges && initialTarget !== 'all' ? 'active' : 'all'
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedScope(
        initialTarget === 'active' && activeHasChanges
          ? 'active'
          : activeHasChanges && initialTarget !== 'all'
            ? 'active'
            : 'all'
      );
    }
  }, [isOpen, initialTarget, moduleScope, activeHasChanges]);

  if (!isOpen) return null;

  const moduleTitle = isPltModule ? 'Ensayos PLT Irregulares' : 'Mapeo Cabecera / Estructuras';
  const activeEntityLabel = isPltModule
    ? pltCeldaName || activeWindow?.header.celda || 'Celda Activa'
    : activeWindow?.header.celda || 'Celda Activa';
  const pltPendingList = [
    ...new Set([
      ...pendingPltCells,
      ...(activeHasPltChanges && pltCeldaName ? [pltCeldaName] : []),
    ]),
  ];
  const totalPltCells = pltPendingList.length;
  const totalCoreCells = workspaceDiff.totalWindowsWithChanges;
  const singlePendingName = isPltModule
    ? totalPltCells === 1
      ? pltPendingList[0]
      : null
    : totalCoreCells === 1
      ? workspaceDiff.unsavedCeldas[0]
      : null;

  const isScopeActive = selectedScope === 'active' && activeHasChanges;

  return (
    <div className="fixed inset-0 view-modal z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-md animate-fade-in text-left">
      <div className="w-full max-w-xl flex flex-col border border-[#cbd5e1] dark:border-rose-500/35 rounded-2xl shadow-2xl relative overflow-hidden bg-white dark:bg-[#0b1528] text-[#0f172a] dark:text-[#f1f5f9]">
        {/* Línea superior de acento */}
        <div className="h-1.5 bg-gradient-to-r from-rose-600 via-red-500 to-amber-500 w-full shrink-0" />

        {/* Cabecera */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-[#e2e8f0] dark:border-[#182947] bg-[#f8fafc] dark:bg-[#060d1b] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-100 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/35 text-rose-700 dark:text-rose-400 rounded-xl">
              <RotateCcw size={20} />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#0f172a] dark:text-[#f1f5f9] uppercase tracking-wider">
                Descartar Cambios · {moduleTitle}
              </h3>
              <p className="text-xs text-[#475569] dark:text-[#94a3b8]">
                Solo revertirá borradores del módulo {moduleTitle} sin afectar el otro módulo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#14233f] text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[75vh]">
          <div className="space-y-3">
            <label className="text-xs font-black text-[#334155] dark:text-[#cbd5e1] uppercase tracking-wider block">
              Seleccione el Alcance a Descartar:
            </label>

            <div className="grid grid-cols-1 gap-3">
              {activeHasChanges && (
                <button
                  type="button"
                  onClick={() => setSelectedScope('active')}
                  className={`p-4 rounded-xl border text-left transition-all relative flex items-start gap-3 ${
                    isScopeActive
                      ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-500 dark:border-rose-500/60 ring-1 ring-rose-500/30'
                      : 'bg-[#f8fafc] dark:bg-[#071022] border-[#cbd5e1] dark:border-[#1e3354] hover:border-[#94a3b8] dark:hover:border-[#2e4b77]'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                      isScopeActive
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-[#94a3b8] dark:border-[#475569]'
                    }`}
                  >
                    {isScopeActive && <Check size={10} className="stroke-[3]" />}
                  </div>
                  <div className="space-y-0.5 flex-1">
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-xs font-bold text-[#0f172a] dark:text-[#f1f5f9] inline-flex items-center gap-1.5">
                        <Database size={13} className="text-cyan-700 dark:text-cyan-400" />
                        Solo Celda Activa:{' '}
                        <strong className="text-cyan-800 dark:text-cyan-300">{activeEntityLabel}</strong>
                      </span>
                      <span className="text-[11px] font-extrabold text-rose-800 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 rounded border border-rose-300 dark:border-rose-500/35 shrink-0">
                        {isPltModule ? `${pltDiff?.totalChanges ?? 0} cambios PLT` : `${workspaceDiff.activeDiff.totalEdits} cambios`}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-[#94a3b8]">
                      {isPltModule
                        ? 'Revierte únicamente los ensayos PLT editados para esta celda.'
                        : 'Descarta solo los cambios de cabecera, estructuras y proyectadas de esta celda.'}
                    </p>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedScope('all')}
                className={`p-4 rounded-xl border text-left transition-all relative flex items-start gap-3 ${
                  !isScopeActive
                    ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-500 dark:border-rose-500/60 ring-1 ring-rose-500/30'
                    : 'bg-[#f8fafc] dark:bg-[#071022] border-[#cbd5e1] dark:border-[#1e3354] hover:border-[#94a3b8] dark:hover:border-[#2e4b77]'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                    !isScopeActive
                      ? 'border-rose-600 bg-rose-600 text-white'
                      : 'border-[#94a3b8] dark:border-[#475569]'
                  }`}
                >
                  {!isScopeActive && <Check size={10} className="stroke-[3]" />}
                </div>
                <div className="space-y-0.5 flex-1">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-xs font-bold text-[#0f172a] dark:text-[#f1f5f9] inline-flex items-center gap-1.5">
                      <Layers size={13} className="text-rose-700 dark:text-rose-400" />
                      {singlePendingName
                        ? `Descartar celda pendiente: ${singlePendingName}`
                        : isPltModule
                          ? `TODOS los PLT pendientes (${Math.max(totalPltCells, 1)} celda(s))`
                          : `TODAS las celdas pendientes (${totalCoreCells} celdas)`}
                    </span>
                    <span className="text-[11px] font-extrabold text-rose-800 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 rounded border border-rose-300 dark:border-rose-500/35 shrink-0">
                      {isPltModule
                        ? `${pltDiff?.totalChanges ?? 0}+ cambios`
                        : `${workspaceDiff.totalCellEditsAll + workspaceDiff.totalJointsAddedAll + workspaceDiff.totalJointsDeletedAll} cambios totales`}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#94a3b8]">
                    {isPltModule
                      ? 'Elimina todos los deltas locales de Ensayos PLT sin modificar cabecera ni estructuras.'
                      : 'Descarta todas las modificaciones pendientes de Mapeo sin afectar Ensayos PLT.'}
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3.5 bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/30 rounded-xl text-rose-900 dark:text-rose-200 text-xs">
            <AlertOctagon size={20} className="shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              ATENCIÓN: Esta acción es irreversible. Se perderán las modificaciones no guardadas de{' '}
              <strong>{moduleTitle}</strong>.
            </span>
          </div>

          {!isPltModule && localOnlyCells.length > 0 && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/70 border-2 border-rose-400 dark:border-rose-500/60 rounded-xl text-rose-900 dark:text-rose-200 text-xs space-y-2">
              <div className="flex items-center gap-2">
                <AlertOctagon size={18} className="shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="font-black uppercase tracking-wider">
                  Borradores que se eliminarán definitivamente
                </span>
              </div>
              <p className="leading-relaxed">
                Estas celdas <strong>aún no existen en la base de datos</strong>. Al descartarlas se borrarán
                sin posibilidad de recuperación:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {localOnlyCells.map((c) => (
                  <span
                    key={c}
                    className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200 font-mono font-bold text-[11px] border border-rose-300 dark:border-rose-500/40"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Pie */}
        <div className="px-6 py-4 border-t border-[#e2e8f0] dark:border-[#182947] bg-[#f8fafc] dark:bg-[#071022] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-[#475569] dark:text-[#94a3b8] font-semibold">
            Esta acción no se puede deshacer.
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
              onClick={() => onConfirmDiscard(isScopeActive ? 'active' : 'all')}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white border border-rose-700 dark:border-rose-400/35 text-xs font-black tracking-wider transition-all shadow-sm active:scale-95 flex items-center gap-1.5 uppercase"
            >
              <RotateCcw size={14} />
              <span>Sí, Descartar Cambios</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
