import { useState } from 'react';
import {
  CheckCircle2,
  Layers,
  X,
  Edit3,
  PlusCircle,
  Trash2,
  FileSearch,
  Clock,
  Activity,
} from 'lucide-react';
import type { SaveAuditReport } from '../../persistence/saveReportTypes';
import { SaveDiffDetailModal } from '../ui/SaveDiffDetailModal';

interface SaveResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedCount: number;
  totalEdits: number;
  totalJoints: number;
  serverMessage?: string;
  auditReport?: SaveAuditReport | null;
}

export default function SaveResultModal({
  isOpen,
  onClose,
  savedCount,
  totalEdits,
  totalJoints,
  serverMessage = 'Todos los datos fueron validados y guardados exitosamente en SQL Server.',
  auditReport = null,
}: SaveResultModalProps) {
  const [showDetailModal, setShowDetailModal] = useState(false);

  if (!isOpen) return null;

  const entities = auditReport?.entities ?? [];
  const totalSavedEntities =
    entities.length > 0 ? entities.filter((e) => e.status === 'saved').length : savedCount;
  const totalFields =
    entities.length > 0
      ? entities.reduce((acc, e) => acc + e.totalFieldsChanged, 0)
      : totalEdits;
  const totalAdded =
    entities.length > 0
      ? entities.reduce((acc, e) => acc + e.totalRowsAdded, 0)
      : 0;
  const totalDeleted =
    entities.length > 0
      ? entities.reduce((acc, e) => acc + e.totalRowsDeleted, 0)
      : 0;

  const isPlt = auditReport?.moduleScope === 'plt';
  const hasDeepDetails =
    Boolean(auditReport && auditReport.entities.some((e) => e.sections.length > 0 || e.errorMessage));
  const formattedTime = auditReport?.timestampIso
    ? new Date(auditReport.timestampIso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <>
      <div className="fixed inset-0 view-modal z-[60] flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-md animate-fade-in text-left">
        <div className="w-full max-w-xl flex flex-col border border-[#cbd5e1] dark:border-emerald-500/35 rounded-2xl shadow-2xl relative overflow-hidden bg-white dark:bg-[#0b1528] text-[#0f172a] dark:text-[#f1f5f9] max-h-[90vh]">
          {/* Línea superior de acento */}
          <div className="h-1.5 bg-gradient-to-r from-emerald-500 via-cyan-400 to-blue-500 w-full shrink-0" />

          {/* Botón cerrar */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white hover:bg-[#e2e8f0] dark:hover:bg-[#14233f] transition-colors z-10"
            title="Cerrar"
          >
            <X size={18} />
          </button>

          {/* Contenido */}
          <div className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
            {/* Header idéntico a Logueo */}
            <div className="flex items-start gap-4 pr-6">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border bg-emerald-100 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={26} />
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md border bg-emerald-100 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300">
                    Guardado Exitoso
                  </span>
                  {auditReport && (
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${
                        isPlt
                          ? 'bg-cyan-100 dark:bg-cyan-500/20 border-cyan-300 dark:border-cyan-500/35 text-cyan-800 dark:text-cyan-200'
                          : 'bg-cyan-100 dark:bg-cyan-500/20 border-cyan-300 dark:border-cyan-500/35 text-cyan-800 dark:text-cyan-200'
                      }`}
                    >
                      {auditReport.moduleLabel}
                    </span>
                  )}
                  {formattedTime && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569] dark:text-[#94a3b8]">
                      <Clock size={11} />
                      {formattedTime}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[#1e293b] dark:text-[#e2e8f0] leading-snug">
                  {serverMessage}
                </p>
              </div>
            </div>

            {/* Desglose Post-Guardado */}
            <div className="space-y-3 pt-3 border-t border-[#e2e8f0] dark:border-[#182947]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-[#0f172a] dark:text-[#f1f5f9] uppercase tracking-wider flex items-center gap-1.5">
                  <Activity size={15} className="text-cyan-700 dark:text-cyan-400" />
                  <span>Resumen Sincronizado en SQL Server</span>
                </span>
                {hasDeepDetails && (
                  <button
                    type="button"
                    onClick={() => setShowDetailModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-700 hover:bg-cyan-600 dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white border border-cyan-800 dark:border-cyan-400/35 text-[11px] font-bold transition-colors shadow-xs"
                  >
                    <FileSearch size={13} />
                    <span>Ver reporte completo</span>
                  </button>
                )}
              </div>

              {/* KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="bg-[#f8fafc] dark:bg-[#071022] border border-[#cbd5e1] dark:border-[#1e3354] p-2.5 rounded-xl text-center">
                  <div className="text-[10px] font-bold text-[#475569] dark:text-[#94a3b8] uppercase">
                    Registros
                  </div>
                  <div className="text-base font-black text-[#0f172a] dark:text-[#f1f5f9]">
                    {totalSavedEntities}
                  </div>
                </div>

                <div className="bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-300 dark:border-cyan-500/25 p-2.5 rounded-xl text-center">
                  <div className="text-[10px] font-bold text-cyan-900 dark:text-cyan-200 uppercase">
                    Editados
                  </div>
                  <div className="text-base font-black text-cyan-800 dark:text-cyan-300 flex items-center justify-center gap-1">
                    <Edit3 size={13} />
                    <span>{totalFields}</span>
                  </div>
                </div>

                <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/25 p-2.5 rounded-xl text-center">
                  <div className="text-[10px] font-bold text-emerald-900 dark:text-emerald-200 uppercase">
                    Agregadas
                  </div>
                  <div className="text-base font-black text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-1">
                    <PlusCircle size={13} />
                    <span>+{totalAdded}</span>
                  </div>
                </div>

                <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/25 p-2.5 rounded-xl text-center">
                  <div className="text-[10px] font-bold text-rose-900 dark:text-rose-200 uppercase">
                    Eliminadas
                  </div>
                  <div className="text-base font-black text-rose-800 dark:text-rose-300 flex items-center justify-center gap-1">
                    <Trash2 size={13} />
                    <span>-{totalDeleted}</span>
                  </div>
                </div>
              </div>

              {!isPlt && totalJoints > 0 && (
                <div className="text-xs text-[#475569] dark:text-[#94a3b8] font-medium flex items-center justify-between px-3 py-2 rounded-lg bg-[#f8fafc] dark:bg-[#071022] border border-[#e2e8f0] dark:border-[#1c3050]">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Layers size={13} className="text-cyan-700 dark:text-cyan-400" />
                    Total de discontinuidades activas persistidas:
                  </span>
                  <strong className="font-mono text-[#0f172a] dark:text-[#f1f5f9]">{totalJoints}</strong>
                </div>
              )}

              {/* Lista por entidad y secciones */}
              {entities.length > 0 && (
                <div className="bg-[#f8fafc] dark:bg-[#071022] border border-[#cbd5e1] dark:border-[#1e3354] rounded-xl p-3 space-y-2.5 max-h-52 overflow-y-auto">
                  {entities.map((ent) => (
                    <div
                      key={ent.entityName}
                      className="rounded-lg border border-[#e2e8f0] dark:border-[#1b2e4d] bg-white dark:bg-[#0b1528] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-black text-[#0f172a] dark:text-[#f1f5f9]">
                          {ent.entityName}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            ent.status === 'error'
                              ? 'bg-rose-600 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {ent.status === 'error' ? 'Error' : ent.isNew ? 'Creado en BD' : 'Actualizado'}
                        </span>
                      </div>
                      {ent.sections.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {ent.sections.map((sec) => (
                            <span
                              key={sec.sectionId}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#f1f5f9] dark:bg-[#11203b] border border-[#cbd5e1] dark:border-[#243c63] text-[11px] font-semibold text-[#1e293b] dark:text-[#e2e8f0]"
                            >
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
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Estado del otro módulo */}
              {auditReport && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                    auditReport.otherModulePendingCount > 0
                      ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/35 text-amber-950 dark:text-amber-200'
                      : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-950 dark:text-emerald-200'
                  }`}
                >
                  <Layers size={15} className="shrink-0 mt-0.5" />
                  <span>
                    {auditReport.otherModulePendingCount > 0 ? (
                      <>
                        <strong>{auditReport.otherModuleLabel}</strong> conserva{' '}
                        <strong>{auditReport.otherModulePendingCount}</strong> borrador(es) pendientes en sesión (
                        {auditReport.otherModulePendingNames.join(', ')}).
                      </>
                    ) : (
                      <>
                        <strong>{auditReport.otherModuleLabel}</strong> también se encuentra al día en sesión.
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Pie */}
          <div className="px-6 py-4 border-t border-[#e2e8f0] dark:border-[#182947] bg-[#f8fafc] dark:bg-[#060d1b] flex items-center justify-between gap-3 shrink-0">
            {hasDeepDetails ? (
              <button
                type="button"
                onClick={() => setShowDetailModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-cyan-500/50 bg-cyan-50 dark:bg-cyan-500/15 hover:bg-cyan-100 dark:hover:bg-cyan-500/25 text-cyan-900 dark:text-cyan-200 transition-colors"
              >
                <FileSearch size={14} />
                <span>Ver reporte detallado</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white border border-emerald-800 dark:border-emerald-400/35 text-xs font-black tracking-wider transition-all shadow-sm active:scale-95 uppercase"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>

      <SaveDiffDetailModal
        isOpen={showDetailModal}
        report={auditReport}
        onClose={() => setShowDetailModal(false)}
      />
    </>
  );
}
