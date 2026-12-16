import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Activity,
  Download,
  FileSpreadsheet,
  Layers,
  Plus,
  Search,
} from 'lucide-react';
import PltExcelImportModal from '../modals/PltExcelImportModal';
import { VirtualizedGrid, type CellAlertInfo } from '../../features/grid';
import PltResumenTab from '../../features/plt/PltResumenTab';
import PltExplorerTab from '../../features/plt/PltExplorerTab';
import PltQaqcTab from '../../features/plt/PltQaqcTab';
import type { PltSearchParams } from '../../features/plt/pltApi';
import type { WindowHeader } from '../../utils/rmrCalculator';
import type { QaQcAlert } from '../../utils/qaQcRules';
import {
  PLT_COLUMN_DEFS as COLS,
  ISRM_TABLE,
  applyPltFormulas,
  normalizeCeldaCode,
} from '../../utils/geomecColumns';

export type PltSubTab = 'resumen' | 'explorador' | 'registro' | 'qaqc';

interface PltEnsayosViewProps {
  apiBase?: string;
  pltEnsayos: any[];
  onChange: (rows: any[]) => void;
  activeWindowCelda: string | null;
  activeHeader?: WindowHeader | null;
  alerts?: QaQcAlert[];
  showFormulas?: boolean;
  darkMode?: boolean;
  knownCells?: string[];
  activeSubTab?: PltSubTab;
  onSubTabChange?: (tab: PltSubTab) => void;
  /** Handler único de import (App: agrega, persiste y cambia la vista si aplica). */
  onImportToCell?: (celda: string, rows: any[]) => void;
  /** Abre una celda existente (o histórica de PLT) permaneciendo en la pestaña PLT. */
  onOpenCell?: (celda: string) => Promise<void> | void;
}

export default function PltEnsayosView({
  apiBase = '',
  pltEnsayos,
  onChange,
  activeWindowCelda,
  activeHeader = null,
  alerts = [],
  showFormulas = true,
  darkMode = true,
  knownCells = [],
  activeSubTab: controlledSubTab,
  onSubTabChange,
  onImportToCell,
  onOpenCell,
}: PltEnsayosViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<PltSubTab>('resumen');
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: PltSubTab) => {
    if (onSubTabChange) onSubTabChange(tab);
    else setInternalSubTab(tab);
  };
  const [explorerPreset, setExplorerPreset] = useState<Partial<PltSearchParams> | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Filtro rápido exclusivamente local para la grilla editable de la celda activa
  const [localSearch, setLocalSearch] = useState('');
  const [localFractura, setLocalFractura] = useState<'' | 'M' | 'E' | 'C'>('');
  const [cellPickerInput, setCellPickerInput] = useState('');

  const createEmptyRow = (customId?: number, prefillCelda?: string, letter?: string) => {
    const celdaTarget = (prefillCelda || activeWindowCelda || '').trim().toUpperCase();
    const hdr =
      activeHeader && (!celdaTarget || normalizeCeldaCode(activeHeader.celda) === normalizeCeldaCode(celdaTarget))
        ? activeHeader
        : null;
    const muestraLetter = letter ? letter.trim().toUpperCase() : '';
    const hdrNivelRaw =
      hdr?.nivel !== undefined && hdr?.nivel !== null && String(hdr.nivel).trim() !== ''
        ? Number(hdr.nivel)
        : null;

    return applyPltFormulas({
      id: customId || Date.now(),
      campana: hdr?.campania || new Date().getFullYear(),
      fecha_ensayo: new Date().toISOString().split('T')[0],
      sector_geotecnico: hdr?.sect_geot || '',
      ejecutado_por: '',
      zona_mapeo: '',
      tipo_ensayo: 'i',
      nivel: hdrNivelRaw !== null && Number.isFinite(hdrNivelRaw) ? hdrNivelRaw : null,
      celda_mapeo: celdaTarget,
      muestra: muestraLetter,
      codigo_muestra: celdaTarget && muestraLetter ? `${celdaTarget}${muestraLetter}` : '',
      litologia_1: hdr?.lito_1 || '',
      litologia_2: hdr?.lito_2 || '',
      litologia_3: hdr?.lito_3 || '',
      tipo_litologico: '',
      este: null,
      norte: null,
      elevacion: null,
      espesor_d: null,
      longitud_l: null,
      ancho_w1: null,
      ancho_w2: null,
      fuerza_p: null,
      direccion_rotura: '',
      tipo_fractura: '',
      factor_conversion_k: null,
      observaciones: '',
      _dirty: true,
    });
  };

  const handleAddRow = () => {
    const maxId = pltEnsayos.reduce((mx, r) => Math.max(mx, Number(r?.id) || 0), Date.now());
    onChange([...pltEnsayos, createEmptyRow(maxId + 1)]);
  };

  const handleGenerate4Samples = () => {
    const targetCelda = (activeWindowCelda || activeHeader?.celda || '').trim().toUpperCase();
    if (!targetCelda) {
      alert('Seleccione o abra una celda antes de generar las 4 muestras A, B, C y D.');
      return;
    }
    const targetNorm = normalizeCeldaCode(targetCelda);
    const existingForCell = pltEnsayos.filter((r) => {
      const c = String(r?.celda_mapeo || '').trim();
      return !c || normalizeCeldaCode(c) === targetNorm;
    });
    const existingLetters = new Set(
      existingForCell.map((r) => String(r?.muestra || '').trim().toUpperCase()).filter(Boolean)
    );
    const missingLetters = (['A', 'B', 'C', 'D'] as const).filter((l) => !existingLetters.has(l));
    if (missingLetters.length === 0) {
      alert(`La celda ${targetCelda} ya tiene registradas las 4 muestras obligatorias (A, B, C y D).`);
      return;
    }
    const baseId = pltEnsayos.reduce((mx, r) => Math.max(mx, Number(r?.id) || 0), Date.now());
    const newRows = missingLetters.map((letter, idx) =>
      createEmptyRow(baseId + idx + 1, targetCelda, letter)
    );
    onChange([...pltEnsayos, ...newRows]);
  };

  const allComputedRows = useMemo(
    () => pltEnsayos.map((r) => applyPltFormulas(r)),
    [pltEnsayos]
  );

  const localFilteredRows = useMemo(() => {
    let rows = allComputedRows;
    if (localSearch.trim()) {
      const term = localSearch.trim().toUpperCase();
      rows = rows.filter(
        (r) =>
          (r.codigo_muestra || '').toUpperCase().includes(term) ||
          (r.muestra || '').toUpperCase().includes(term) ||
          (r.litologia_1 || '').toUpperCase().includes(term) ||
          (r.ejecutado_por || '').toUpperCase().includes(term)
      );
    }
    if (localFractura) {
      rows = rows.filter(
        (r) => String(r.tipo_fractura || '').trim().toUpperCase() === localFractura
      );
    }
    return rows;
  }, [allComputedRows, localSearch, localFractura]);

  const hasLocalFilter = localSearch.trim() !== '' || localFractura !== '';

  const handleExportCellExcel = () => {
    const dataToExport = localFilteredRows.map((r, idx) => {
      const obj: Record<string, any> = { '#': idx + 1 };
      COLS.forEach((c) => {
        obj[c.label] = r[c.key] ?? '';
      });
      return obj;
    });
    const mRows = localFilteredRows.filter((r) => String(r?.tipo_fractura || '').trim().toUpperCase() === 'M');
    const is50V = mRows.map((r) => r.is_50).filter((v): v is number => typeof v === 'number');
    const ucsV = mRows.map((r) => r.ucs).filter((v): v is number => typeof v === 'number');
    const summaryRows = [
      { Indicador: 'Celda activa', Valor: activeWindowCelda || '—' },
      { Indicador: 'Total ensayos PLT', Valor: localFilteredRows.length },
      { Indicador: 'Tipo de Rotura M (Matriz)', Valor: mRows.length },
      { Indicador: 'Is(50) Promedio M (MPa)', Valor: is50V.length ? Number((is50V.reduce((a, b) => a + b, 0) / is50V.length).toFixed(4)) : '' },
      { Indicador: 'UCS Promedio M (MPa)', Valor: ucsV.length ? Number((ucsV.reduce((a, b) => a + b, 0) / ucsV.length).toFixed(2)) : '' },
      ...ISRM_TABLE.map((row) => ({
        Indicador: `ISRM ${row.indice} (${row.denominacion})`,
        Valor: mRows.filter((r) => r.resistencia_isrm === row.indice).length,
      })),
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dataToExport), 'PLT Celda');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Resumen Tipo M');
    const safeCell = (activeWindowCelda || 'celda').replace(/[^A-Za-z0-9_-]+/g, '_');
    XLSX.writeFile(wb, `plt_${safeCell}.xlsx`);
  };

  const rowIndexById = useMemo(() => {
    const map = new Map<number, number>();
    pltEnsayos.forEach((r, idx) => {
      const idNum = Number(r?.id);
      if (Number.isFinite(idNum)) map.set(idNum, idx);
    });
    return map;
  }, [pltEnsayos]);

  const alertsByRowId = useMemo(() => {
    const map = new Map<number, Record<string, CellAlertInfo>>();
    if (!Array.isArray(alerts) || alerts.length === 0) return map;

    const rank: Record<'CRITICA' | 'VACIO' | 'ADVERTENCIA', number> = {
      CRITICA: 3,
      VACIO: 2,
      ADVERTENCIA: 1,
    };

    for (const al of alerts) {
      if (!al?.fieldId || !al.fieldId.startsWith('plt-')) continue;
      const m = /^plt-(.+)-(\d+)$/.exec(al.fieldId);
      if (!m) continue;
      const colKey = m[1];
      const origIdx = Number(m[2]);
      const targetRow = pltEnsayos[origIdx];
      if (!targetRow) continue;
      const rowId = Number(targetRow.id);
      if (!Number.isFinite(rowId)) continue;

      let recAlerts = map.get(rowId);
      if (!recAlerts) {
        recAlerts = {};
        map.set(rowId, recAlerts);
      }
      const existing = recAlerts[colKey];
      const sev: 'CRITICA' | 'VACIO' | 'ADVERTENCIA' =
        al.type === 'CRITICA' ? 'CRITICA' : al.type === 'VACIO' ? 'VACIO' : 'ADVERTENCIA';
      if (!existing) {
        recAlerts[colKey] = { severity: sev, messages: [al.message] };
      } else {
        const nextSev = rank[sev] > rank[existing.severity] ? sev : existing.severity;
        const msgs = existing.messages.includes(al.message) ? existing.messages : [...existing.messages, al.message];
        recAlerts[colKey] = { severity: nextSev, messages: msgs };
      }
    }
    return map;
  }, [alerts, pltEnsayos]);

  const handleOpenCellAndRegister = async (celda: string) => {
    const clean = celda.trim().toUpperCase();
    if (!clean) return;
    if (onOpenCell) {
      await onOpenCell(clean);
    }
    setActiveSubTab('registro');
  };

  const handleExploreWithPreset = (preset?: Partial<PltSearchParams>) => {
    setExplorerPreset(preset ? { ...preset } : {});
    setActiveSubTab('explorador');
  };

  const matchingKnownCells = useMemo(() => {
    const q = cellPickerInput.trim().toUpperCase();
    const sorted = [...knownCells].sort();
    return (q ? sorted.filter((c) => c.toUpperCase().includes(q)) : sorted).slice(0, 12);
  }, [knownCells, cellPickerInput]);

  return (
    <div className="space-y-4 select-none animate-fade-in text-left">
      {/* PESTAÑA 1: RESUMEN */}
      {activeSubTab === 'resumen' && (
        <PltResumenTab
          apiBase={apiBase}
          darkMode={darkMode}
          onExplore={handleExploreWithPreset}
          onOpenCell={handleOpenCellAndRegister}
        />
      )}

      {/* PESTAÑA 2: EXPLORADOR GLOBAL */}
      {activeSubTab === 'explorador' && (
        <PltExplorerTab
          apiBase={apiBase}
          initialFilters={explorerPreset}
          onOpenCell={handleOpenCellAndRegister}
          onGoToRegister={() => setActiveSubTab('registro')}
        />
      )}

      {/* PESTAÑA 3: REGISTRO POR CELDA */}
      {activeSubTab === 'registro' && (
        <div className="space-y-4">
          {!activeWindowCelda ? (
            <div className="glass-panel p-6 rounded-2xl border border-navy-800 max-w-2xl mx-auto space-y-4 text-center">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-600 dark:text-violet-300">
                <Layers size={22} />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                  Selecciona o escribe una celda para registrar ensayos PLT
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  El registro editable trabaja agrupado por celda (muestras A–D). También puedes abrir cualquier registro desde el Explorador Global o importar un Excel directamente.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <input
                  type="text"
                  placeholder="Código de celda (ej. AG57)..."
                  value={cellPickerInput}
                  onChange={(e) => setCellPickerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && cellPickerInput.trim()) {
                      handleOpenCellAndRegister(cellPickerInput);
                    }
                  }}
                  className="bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-xl px-3.5 py-2 text-xs text-slate-100 font-mono uppercase w-60 outline-none"
                />
                <button
                  type="button"
                  disabled={!cellPickerInput.trim()}
                  onClick={() => handleOpenCellAndRegister(cellPickerInput)}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold disabled:opacity-40"
                >
                  Cargar celda
                </button>
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-500/20 inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet size={14} />
                  <span>Importar Excel</span>
                </button>
              </div>

              {matchingKnownCells.length > 0 && (
                <div className="pt-3 border-t border-navy-800">
                  <div className="text-[11px] font-bold uppercase text-slate-400 mb-2">
                    Celdas disponibles en el sistema
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {matchingKnownCells.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => handleOpenCellAndRegister(c)}
                        className="px-2.5 py-1 rounded-lg bg-navy-900 border border-navy-800 hover:border-violet-500 text-xs font-mono font-bold text-slate-200 transition-colors"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Toolbar enfocado en captura de celda */}
              <div className="glass-panel p-4 rounded-2xl border border-navy-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xs font-black text-slate-100 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-violet-500" />
                    <span>Registro PLT · Celda {activeWindowCelda}</span>
                  </h2>
                  <span className="text-xs bg-navy-900 border border-navy-800 text-slate-300 font-bold px-3 py-1 rounded-full">
                    {hasLocalFilter ? `${localFilteredRows.length} / ${pltEnsayos.length}` : pltEnsayos.length} ensayos
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsImportModalOpen(true)}
                    className="px-3.5 py-2 bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                  >
                    <FileSpreadsheet size={14} />
                    <span>Importar Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCellExcel}
                    className="px-3.5 py-2 bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                  >
                    <Download size={14} />
                    <span>Exportar Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleGenerate4Samples}
                    className="px-3.5 py-2 bg-cyan-500/10 border border-cyan-500/40 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                    title="Generar muestras obligatorias A, B, C y D para la celda activa"
                  >
                    <Plus size={14} />
                    <span>Generar 4 muestras (A–D)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="px-3.5 py-2 bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-md transition-all"
                  >
                    <Plus size={14} />
                    <span>Nueva Fila</span>
                  </button>
                </div>
              </div>

              {/* Barra rápida local (solo búsqueda dentro de la celda activa) */}
              <div className="glass-panel px-4 py-2.5 rounded-xl border border-navy-800 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filtrar en esta celda (muestra, código, lito)..."
                    value={localSearch}
                    onChange={(e) => setLocalSearch(e.target.value)}
                    className="w-full bg-navy-900 border border-navy-800 focus:border-violet-500 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Rotura:</span>
                  {(['', 'M', 'E', 'C'] as const).map((code) => (
                    <button
                      key={code || 'ALL'}
                      type="button"
                      onClick={() => setLocalFractura(code)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        localFractura === code
                          ? 'bg-violet-600 border-violet-500 text-white'
                          : 'bg-navy-900 border-navy-800 text-slate-300 hover:border-violet-500/50'
                      }`}
                    >
                      {code === '' ? 'Todas' : code}
                    </button>
                  ))}
                  {hasLocalFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocalSearch('');
                        setLocalFractura('');
                      }}
                      className="ml-2 text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              {/* Grid Virtualizada Editable */}
              <VirtualizedGrid
                initialRecords={localFilteredRows}
                rowKey="id"
                height="620px"
                defaultPageSize={50}
                alertsByRowId={alertsByRowId}
                rowIndexById={rowIndexById}
                showFormulas={showFormulas}
                onChange={(updatedRecords) => {
                  if (!hasLocalFilter) {
                    onChange(updatedRecords);
                    return;
                  }
                  const currentFilteredIds = new Set(localFilteredRows.map((r) => r.id));
                  const updatedIds = new Set(updatedRecords.map((r) => r.id));
                  const updatedMap = new Map(updatedRecords.map((r) => [r.id, r]));

                  const nextFull = pltEnsayos
                    .filter((orig) => !currentFilteredIds.has(orig.id) || updatedIds.has(orig.id))
                    .map((orig) => updatedMap.get(orig.id) || orig);

                  for (const r of updatedRecords) {
                    if (!pltEnsayos.some((orig) => orig.id === r.id)) {
                      nextFull.push(r);
                    }
                  }
                  onChange(nextFull);
                }}
                onDeleteRow={(deletedId) => {
                  onChange(pltEnsayos.filter((r) => r.id !== deletedId));
                }}
              />
            </>
          )}
        </div>
      )}

      {/* PESTAÑA 4: QA/QC PLT */}
      {activeSubTab === 'qaqc' && (
        <PltQaqcTab
          activeWindowCelda={activeWindowCelda}
          pltEnsayos={pltEnsayos}
          alerts={alerts}
          onFocusRowInRegister={() => setActiveSubTab('registro')}
        />
      )}

      {/* Importador Excel modular */}
      <PltExcelImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportToCell={(celda, importedRows) => {
          onImportToCell && onImportToCell(celda, importedRows);
          setActiveSubTab('registro');
        }}
        activeWindowCelda={activeWindowCelda}
        knownCells={knownCells}
      />
    </div>
  );
}
