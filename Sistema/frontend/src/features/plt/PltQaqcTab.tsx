import React, { useMemo } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, FileWarning, ArrowRight } from 'lucide-react';
import type { QaQcAlert } from '../../utils/qaQcRules';

interface PltQaqcTabProps {
  activeWindowCelda: string | null;
  pltEnsayos: Record<string, any>[];
  alerts: QaQcAlert[];
  onFocusRowInRegister: (rowIndex?: number) => void;
}

export default function PltQaqcTab({
  activeWindowCelda,
  pltEnsayos,
  alerts,
  onFocusRowInRegister,
}: PltQaqcTabProps) {
  const pltAlerts = useMemo(
    () => (alerts || []).filter((a) => a?.fieldId && a.fieldId.startsWith('plt-')),
    [alerts]
  );

  const grouped = useMemo(() => {
    const crit = pltAlerts.filter((a) => a.type === 'CRITICA');
    const vac = pltAlerts.filter((a) => a.type === 'VACIO');
    const warn = pltAlerts.filter((a) => a.type === 'ADVERTENCIA');
    return { crit, vac, warn };
  }, [pltAlerts]);

  const extractRowIdx = (fieldId: string): number | undefined => {
    const m = /^plt-.+-(\d+)$/.exec(fieldId);
    if (!m) return undefined;
    const idx = Number(m[1]);
    return Number.isFinite(idx) ? idx : undefined;
  };

  if (!activeWindowCelda) {
    return (
      <div className="glass-panel p-10 rounded-2xl border border-navy-800 text-center space-y-3">
        <FileWarning size={36} className="mx-auto text-slate-500" />
        <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
          Selecciona una celda para auditar QA/QC local
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          El control QA/QC en vivo evalúa las muestras editables de una celda activa. Selecciona o abre una celda desde el Explorador Global o Registro.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in select-none text-left">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="glass-panel p-4 rounded-xl border border-navy-800">
          <div className="text-[11px] font-bold uppercase text-slate-400">Celda Activa</div>
          <div className="mt-1 text-xl font-black font-mono text-violet-700 dark:text-violet-300">
            {activeWindowCelda}
          </div>
          <div className="text-[11px] text-slate-400">{pltEnsayos.length} filas cargadas</div>
        </div>
        <div className="glass-panel p-4 rounded-xl border border-rose-500/30 bg-rose-500/5">
          <div className="text-[11px] font-bold uppercase text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
            <AlertCircle size={13} /> Críticas
          </div>
          <div className="mt-1 text-2xl font-black font-mono text-rose-700 dark:text-rose-300">
            {grouped.crit.length}
          </div>
        </div>
        <div className="glass-panel p-4 rounded-xl border border-purple-500/30 bg-purple-500/5">
          <div className="text-[11px] font-bold uppercase text-purple-700 dark:text-purple-400 flex items-center gap-1.5">
            <FileWarning size={13} /> Vacíos / Obligatorios
          </div>
          <div className="mt-1 text-2xl font-black font-mono text-purple-700 dark:text-purple-300">
            {grouped.vac.length}
          </div>
        </div>
        <div className="glass-panel p-4 rounded-xl border border-amber-500/30 bg-amber-500/5">
          <div className="text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
            <AlertTriangle size={13} /> Advertencias
          </div>
          <div className="mt-1 text-2xl font-black font-mono text-amber-700 dark:text-amber-300">
            {grouped.warn.length}
          </div>
        </div>
      </div>

      {pltAlerts.length === 0 ? (
        <div className="glass-panel p-10 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 text-center space-y-2">
          <CheckCircle2 size={34} className="mx-auto text-emerald-500" />
          <div className="text-sm font-black text-emerald-700 dark:text-emerald-300">
            Sin incidencias QA/QC en la celda {activeWindowCelda}
          </div>
          <p className="text-xs text-slate-400">
            Todas las filas cargadas cumplen geometría, cargas P, factor K y campos obligatorios.
          </p>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl border border-navy-800 divide-y divide-navy-800/70 overflow-hidden">
          {pltAlerts.map((al, idx) => {
            const rowIdx = extractRowIdx(al.fieldId);
            const rowObj = rowIdx !== undefined ? pltEnsayos[rowIdx] : null;
            const sevCls =
              al.type === 'CRITICA'
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                : al.type === 'VACIO'
                ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
            return (
              <div key={`${al.fieldId}-${idx}`} className="p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-navy-900/40">
                <div className="flex items-start gap-3 min-w-0">
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-extrabold shrink-0 mt-0.5 ${sevCls}`}>
                    {al.type}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100">
                      {rowObj?.codigo_muestra || (rowIdx !== undefined ? `Fila #${rowIdx + 1}` : al.fieldId)}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">{al.message}</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onFocusRowInRegister(rowIdx)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/10 border border-violet-500/30 text-violet-700 dark:text-violet-300 text-xs font-bold hover:bg-violet-500/20 shrink-0"
                >
                  <span>Corregir en Registro</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
