import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Search,
  Layers,
  Activity,
  CheckCircle2,
  XCircle,
  PlusCircle,
  Edit3,
  Trash2,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FileSearch,
  Clock,
} from 'lucide-react';
import type { SaveAuditReport, SaveEntityReport, SaveRowDelta, SaveSectionReport } from '../../persistence/saveReportTypes';

interface SaveDiffDetailModalProps {
  isOpen: boolean;
  report: SaveAuditReport | null;
  onClose: () => void;
}

export function SaveDiffDetailModal({ isOpen, report, onClose }: SaveDiffDetailModalProps) {
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'added' | 'modified' | 'deleted'>('all');
  const [collapsedEntities, setCollapsedEntities] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    setSectionFilter('all');
    setStatusFilter('all');
    setCollapsedEntities({});
  }, [isOpen, report?.phase, report?.moduleScope]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const availableSections = useMemo(() => {
    if (!report) return [];
    const map = new Map<string, string>();
    for (const ent of report.entities) {
      for (const sec of ent.sections) {
        if (!map.has(sec.sectionId)) {
          map.set(sec.sectionId, sec.sectionLabel);
        }
      }
    }
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [report]);

  const filteredEntities = useMemo<SaveEntityReport[]>(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();

    return report.entities
      .map((ent) => {
        const entityMatch = !q || ent.entityName.toLowerCase().includes(q);
        const sections: SaveSectionReport[] = [];

        for (const sec of ent.sections) {
          if (sectionFilter !== 'all' && sec.sectionId !== sectionFilter) continue;

          const scalarMatches = (sec.scalarChanges || []).filter((ch) => {
            if (statusFilter !== 'all' && statusFilter !== 'modified') return false;
            if (!q || entityMatch) return true;
            return (
              ch.fieldLabel.toLowerCase().includes(q) ||
              ch.from.toLowerCase().includes(q) ||
              ch.to.toLowerCase().includes(q) ||
              sec.sectionLabel.toLowerCase().includes(q)
            );
          });

          const rowMatches: SaveRowDelta[] = (sec.rowDeltas || []).filter((row) => {
            if (statusFilter !== 'all' && row.status !== statusFilter) return false;
            if (!q || entityMatch) return true;
            if (row.rowLabel.toLowerCase().includes(q) || sec.sectionLabel.toLowerCase().includes(q)) {
              return true;
            }
            return row.changes.some(
              (c) =>
                c.fieldLabel.toLowerCase().includes(q) ||
                c.from.toLowerCase().includes(q) ||
                c.to.toLowerCase().includes(q)
            );
          });

          if (scalarMatches.length > 0 || rowMatches.length > 0) {
            sections.push({
              ...sec,
              scalarChanges: scalarMatches,
              rowDeltas: rowMatches,
            });
          }
        }

        return { ...ent, sections };
      })
      .filter((ent) => ent.sections.length > 0 || Boolean(ent.errorMessage) || (!search && ent.isNew));
  }, [report, search, sectionFilter, statusFilter]);

  if (!isOpen || !report) return null;

  const isCommitted = report.phase === 'committed';
  const isPlt = report.moduleScope === 'plt';
  const ModuleIcon = isPlt ? Activity : Layers;

  const totals = filteredEntities.reduce(
    (acc, ent) => {
      acc.fields += ent.totalFieldsChanged;
      acc.added += ent.totalRowsAdded;
      acc.deleted += ent.totalRowsDeleted;
      return acc;
    },
    { fields: 0, added: 0, deleted: 0 }
  );

  const toggleEntity = (name: string) => {
    setCollapsedEntities((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const expandAll = (collapse: boolean) => {
    const next: Record<string, boolean> = {};
    for (const e of filteredEntities) {
      next[e.entityName] = collapse;
    }
    setCollapsedEntities(next);
  };

  const formattedTime = report.timestampIso
    ? new Date(report.timestampIso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <div
      className="fixed inset-0 view-modal z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/55 dark:bg-black/75 backdrop-blur-md animate-fade-in text-left"
      role="dialog"
      aria-modal="true"
      aria-label="Inspector detallado de cambios"
    >
      <div className="w-full max-w-5xl h-[88vh] flex flex-col border border-[#cbd5e1] dark:border-[#1e3a5f] rounded-2xl shadow-2xl overflow-hidden bg-white dark:bg-[#091224] text-[#0f172a] dark:text-[#f1f5f9]">
        {/* Banda superior */}
        <div
          className={`h-1.5 w-full shrink-0 bg-gradient-to-r ${
            isCommitted
              ? 'from-emerald-500 via-teal-400 to-cyan-500'
              : 'from-amber-500 via-cyan-400 to-blue-500'
          }`}
        />

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#182947] bg-[#f8fafc] dark:bg-[#060d1b] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`p-2.5 rounded-xl border shrink-0 ${
                isPlt
                  ? 'bg-cyan-100 dark:bg-cyan-500/15 border-cyan-300 dark:border-cyan-500/35 text-cyan-800 dark:text-cyan-300'
                  : 'bg-emerald-100 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              <FileSearch size={20} />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-black uppercase tracking-wider text-[#0f172a] dark:text-[#f1f5f9]">
                  {isCommitted
                    ? 'Reporte Detallado de Sincronización'
                    : 'Auditoría Previa Detallada (Campos y Filas)'}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                    isPlt
                      ? 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 border-cyan-300 dark:border-cyan-500/40'
                      : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40'
                  }`}
                >
                  <ModuleIcon size={11} />
                  {report.moduleLabel}
                </span>
                {formattedTime && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#e2e8f0] dark:bg-[#14233f] text-[#334155] dark:text-[#cbd5e1]">
                    <Clock size={11} />
                    {formattedTime}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#475569] dark:text-[#94a3b8]">
                Desglose celda por celda y fila por fila únicamente del módulo{' '}
                <strong className="text-[#0f172a] dark:text-[#f1f5f9]">{report.moduleLabel}</strong>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#e2e8f0] dark:hover:bg-[#14233f] text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white transition-colors shrink-0"
            title="Cerrar inspector"
          >
            <X size={18} />
          </button>
        </div>

        {/* Barra de métricas y filtros */}
        <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#182947] bg-white dark:bg-[#091224] space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-[#f1f5f9] dark:bg-[#0e1b33] border border-[#cbd5e1] dark:border-[#1e3354] font-bold text-[#0f172a] dark:text-[#f1f5f9]">
                Registros: <strong>{filteredEntities.length}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-300 dark:border-cyan-500/30 font-bold text-cyan-900 dark:text-cyan-200 inline-flex items-center gap-1">
                <Edit3 size={12} />
                {totals.fields} campo(s)
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1">
                <PlusCircle size={12} />
                +{totals.added} fila(s)
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/30 font-bold text-rose-900 dark:text-rose-200 inline-flex items-center gap-1">
                <Trash2 size={12} />
                -{totals.deleted} fila(s)
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => expandAll(false)}
                className="px-2.5 py-1 rounded-lg border border-[#cbd5e1] dark:border-[#1e3354] bg-[#f8fafc] dark:bg-[#0d1930] hover:bg-[#e2e8f0] dark:hover:bg-[#14233f] font-bold text-[#334155] dark:text-[#cbd5e1]"
              >
                Expandir todo
              </button>
              <button
                type="button"
                onClick={() => expandAll(true)}
                className="px-2.5 py-1 rounded-lg border border-[#cbd5e1] dark:border-[#1e3354] bg-[#f8fafc] dark:bg-[#0d1930] hover:bg-[#e2e8f0] dark:hover:bg-[#14233f] font-bold text-[#334155] dark:text-[#cbd5e1]"
              >
                Colapsar todo
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b] dark:text-[#94a3b8]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por código, fila, campo o valor..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#cbd5e1] dark:border-[#243c63] bg-[#f8fafc] dark:bg-[#060d1b] text-[#0f172a] dark:text-[#f1f5f9] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            {availableSections.length > 1 && (
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSectionFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    sectionFilter === 'all'
                      ? 'bg-cyan-600 text-white border-cyan-700'
                      : 'bg-[#f8fafc] dark:bg-[#0d1930] text-[#334155] dark:text-[#cbd5e1] border-[#cbd5e1] dark:border-[#1e3354]'
                  }`}
                >
                  Todas
                </button>
                {availableSections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSectionFilter(sec.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      sectionFilter === sec.id
                        ? 'bg-cyan-600 text-white border-cyan-700'
                        : 'bg-[#f8fafc] dark:bg-[#0d1930] text-[#334155] dark:text-[#cbd5e1] border-[#cbd5e1] dark:border-[#1e3354]'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1">
              {(['all', 'added', 'modified', 'deleted'] as const).map((st) => {
                const labels = {
                  all: 'Todos',
                  added: 'Agregadas',
                  modified: 'Editadas',
                  deleted: 'Eliminadas',
                };
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                      statusFilter === st
                        ? 'bg-cyan-700 dark:bg-amber-500 text-white dark:text-[#0f172a] border-cyan-800 dark:border-amber-400 shadow-xs'
                        : 'bg-[#f8fafc] dark:bg-[#0d1930] text-[#475569] dark:text-[#94a3b8] border-[#cbd5e1] dark:border-[#1e3354]'
                    }`}
                  >
                    {labels[st]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Lista de entidades */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#f8fafc] dark:bg-[#050a15]">
          {filteredEntities.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#64748b] dark:text-[#94a3b8] font-medium">
              No hay coincidencias con los filtros aplicados.
            </div>
          ) : (
            filteredEntities.map((ent) => {
              const isCollapsed = Boolean(collapsedEntities[ent.entityName]);
              return (
                <div
                  key={ent.entityName}
                  className="rounded-xl border border-[#cbd5e1] dark:border-[#1e3354] bg-white dark:bg-[#0b1528] overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => toggleEntity(ent.entityName)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-[#f1f5f9] dark:bg-[#0e1a30] hover:bg-[#e2e8f0]/70 dark:hover:bg-[#132342] border-b border-[#e2e8f0] dark:border-[#182947] transition-colors text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isCollapsed ? (
                        <ChevronRight size={16} className="text-[#475569] dark:text-[#94a3b8] shrink-0" />
                      ) : (
                        <ChevronDown size={16} className="text-[#475569] dark:text-[#94a3b8] shrink-0" />
                      )}
                      <span className="font-mono text-sm font-black text-[#0f172a] dark:text-[#f1f5f9]">
                        {ent.entityName}
                      </span>
                      {ent.isNew && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-500/35 uppercase">
                          Nuevo
                        </span>
                      )}
                      {ent.status === 'saved' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-600 text-white uppercase">
                          <CheckCircle2 size={10} /> Guardado
                        </span>
                      )}
                      {ent.status === 'error' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white uppercase">
                          <XCircle size={10} /> Error
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold shrink-0">
                      {ent.totalFieldsChanged > 0 && (
                        <span className="px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-200">
                          {ent.totalFieldsChanged} campo(s)
                        </span>
                      )}
                      {ent.totalRowsAdded > 0 && (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200">
                          +{ent.totalRowsAdded}
                        </span>
                      )}
                      {ent.totalRowsDeleted > 0 && (
                        <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200">
                          -{ent.totalRowsDeleted}
                        </span>
                      )}
                    </div>
                  </button>

                  {!isCollapsed && (
                    <div className="p-4 space-y-4">
                      {ent.errorMessage && (
                        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/35 text-xs text-rose-900 dark:text-rose-200 font-semibold">
                          Error al guardar: {ent.errorMessage}
                        </div>
                      )}

                      {ent.sections.length === 0 ? (
                        <p className="text-xs text-[#64748b] dark:text-[#94a3b8] italic">
                          Sin cambios detallados en campos para este registro.
                        </p>
                      ) : (
                        ent.sections.map((sec) => (
                          <div
                            key={sec.sectionId}
                            className="rounded-xl border border-[#e2e8f0] dark:border-[#1c3050] overflow-hidden"
                          >
                            <div className="px-3.5 py-2 bg-[#f8fafc] dark:bg-[#071022] border-b border-[#e2e8f0] dark:border-[#1c3050] flex items-center justify-between gap-2">
                              <span className="text-xs font-black uppercase tracking-wider text-[#0f172a] dark:text-[#f1f5f9]">
                                {sec.sectionLabel}
                              </span>
                              <div className="flex items-center gap-2 text-[11px] font-bold">
                                {sec.fieldsChanged > 0 && (
                                  <span className="text-cyan-800 dark:text-cyan-300">
                                    {sec.fieldsChanged} campo(s)
                                  </span>
                                )}
                                {sec.added > 0 && (
                                  <span className="text-emerald-700 dark:text-emerald-300">
                                    +{sec.added} agregado(s)
                                  </span>
                                )}
                                {sec.deleted > 0 && (
                                  <span className="text-rose-700 dark:text-rose-300">
                                    -{sec.deleted} eliminado(s)
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Tabla escalar (Cabecera / Collar) */}
                            {sec.scalarChanges && sec.scalarChanges.length > 0 && (
                              <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="bg-[#f1f5f9] dark:bg-[#0d1930] text-[#475569] dark:text-[#94a3b8] border-b border-[#e2e8f0] dark:border-[#1c3050]">
                                      <th className="text-left px-3.5 py-2 font-bold">Campo</th>
                                      <th className="text-left px-3.5 py-2 font-bold">Antes</th>
                                      <th className="text-left px-3.5 py-2 font-bold">Después</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#e2e8f0] dark:divide-[#162742]">
                                    {sec.scalarChanges.map((ch, idx) => (
                                      <tr key={`${ch.fieldKey}-${idx}`} className="bg-white dark:bg-[#091224]">
                                        <td className="px-3.5 py-2 font-semibold text-[#0f172a] dark:text-[#f1f5f9]">
                                          {ch.fieldLabel}
                                        </td>
                                        <td className="px-3.5 py-2 font-mono text-[#64748b] dark:text-[#94a3b8] line-through">
                                          {ch.from}
                                        </td>
                                        <td className="px-3.5 py-2 font-mono font-bold text-emerald-700 dark:text-emerald-300">
                                          {ch.to}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}

                            {/* Deltas por fila */}
                            {sec.rowDeltas && sec.rowDeltas.length > 0 && (
                              <div className="divide-y divide-[#e2e8f0] dark:divide-[#162742] bg-white dark:bg-[#091224]">
                                {sec.rowDeltas.map((row, rIdx) => {
                                  const badgeStyle =
                                    row.status === 'added'
                                      ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/35'
                                      : row.status === 'deleted'
                                        ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-500/35'
                                        : 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-500/35';
                                  const statusText =
                                    row.status === 'added'
                                      ? 'Agregada'
                                      : row.status === 'deleted'
                                        ? 'Eliminada'
                                        : 'Editada';

                                  return (
                                    <div key={`${row.rowLabel}-${rIdx}`} className="p-3 space-y-2">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-xs font-extrabold text-[#0f172a] dark:text-[#f1f5f9] font-mono">
                                          {row.rowLabel}
                                        </span>
                                        <span
                                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${badgeStyle}`}
                                        >
                                          {statusText}
                                        </span>
                                      </div>

                                      {row.changes.length > 0 && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                                          {row.changes.map((c, cIdx) => (
                                            <div
                                              key={`${c.fieldKey}-${cIdx}`}
                                              className="px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#071022] border border-[#e2e8f0] dark:border-[#1c3050] text-[11px] flex flex-col gap-0.5"
                                            >
                                              <span className="font-bold text-[#334155] dark:text-[#cbd5e1] truncate">
                                                {c.fieldLabel}
                                              </span>
                                              <div className="flex items-center gap-1 font-mono flex-wrap">
                                                <span className="text-[#64748b] dark:text-[#94a3b8] line-through">
                                                  {c.from}
                                                </span>
                                                <ArrowRight size={10} className="text-[#64748b] shrink-0" />
                                                <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                                  {c.to}
                                                </span>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#e2e8f0] dark:border-[#182947] bg-[#f8fafc] dark:bg-[#060d1b] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#475569] dark:text-[#94a3b8]">
            {report.otherModulePendingCount > 0 ? (
              <span>
                Aislamiento de módulo: quedan{' '}
                <strong className="text-amber-700 dark:text-amber-300">
                  {report.otherModulePendingCount}
                </strong>{' '}
                pendiente(s) en <strong>{report.otherModuleLabel}</strong> ({report.otherModulePendingNames.join(', ')}).
              </span>
            ) : (
              <span>Sin pendientes locales en {report.otherModuleLabel}.</span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#1e293b] hover:bg-[#334155] dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white border border-[#0f172a] dark:border-cyan-400/35 text-xs font-black uppercase tracking-wider transition-all active:scale-95"
          >
            Cerrar Detalle
          </button>
        </div>
      </div>
    </div>
  );
}
