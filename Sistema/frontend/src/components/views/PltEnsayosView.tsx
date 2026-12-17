import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Download,
  FileSpreadsheet,
  Layers,
  Plus,
  Search,
  ShieldAlert,
  Table2,
} from 'lucide-react';
import PltExcelImportModal from '../modals/PltExcelImportModal';
import { VirtualizedGrid, type CellAlertInfo } from '../../features/grid';
import PltResumenTab from '../../features/plt/PltResumenTab';
import PltExplorerTab from '../../features/plt/PltExplorerTab';
import PltQaqcTab from '../../features/plt/PltQaqcTab';
import PltInteractiveRegistro from '../../features/plt/PltInteractiveRegistro';
import {
  fetchVentanasPicker,
  type PltPickerItem,
  type PltSearchParams,
} from '../../features/plt/pltApi';
import type { PltSubTab } from '../Layout/Sidebar';
import type { WindowHeader } from '../../utils/rmrCalculator';
import type { QaQcAlert } from '../../utils/qaQcRules';
import { getCampaniaYear } from '../../utils/campaniasCatalog';
import {
  PLT_COLUMN_DEFS as COLS,
  ISRM_TABLE,
  applyLitoCascade,
  applyPltFormulas,
  formatPltCodigoMuestra,
  normalizeCeldaCode,
} from '../../utils/geomecColumns';

export type { PltSubTab };

interface PltEnsayosViewProps {
  apiBase?: string;
  pltEnsayos: any[];
  onChange: (rows: any[]) => void;
  activeWindowCelda: string | null;
  activeHeader?: WindowHeader | null;
  activeMapeoCelda?: string | null;
  alerts?: QaQcAlert[];
  showFormulas?: boolean;
  darkMode?: boolean;
  knownCells?: string[];
  activeSubTab?: PltSubTab;
  onSubTabChange?: (tab: PltSubTab) => void;
  onImportToCell?: (celda: string, rows: any[]) => void;
  onOpenCell?: (celda: string) => Promise<void> | void;
  onResetToMapeoCell?: () => Promise<void> | void;
}

export default function PltEnsayosView({
  apiBase = '',
  pltEnsayos,
  onChange,
  activeWindowCelda,
  activeHeader = null,
  activeMapeoCelda = null,
  alerts = [],
  showFormulas = true,
  darkMode = false,
  knownCells = [],
  activeSubTab: controlledSubTab,
  onSubTabChange,
  onImportToCell,
  onOpenCell,
  onResetToMapeoCell,
}: PltEnsayosViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<PltSubTab>('resumen');
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: PltSubTab) => {
    if (onSubTabChange) onSubTabChange(tab);
    else setInternalSubTab(tab);
  };

  // Vista principal de Registro por Celda: interactiva (como LGG), con toggle a Tabla (+ QA/QC)
  const [viewMode, setViewMode] = useState<'interactivo' | 'tabla'>('interactivo');
  const [tableSubTab, setTableSubTab] = useState<'tabla' | 'qaqc'>('tabla');

  const [explorerPreset, setExplorerPreset] = useState<Partial<PltSearchParams> | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Picker global de todas las ventanas (~9,167 celdas de Ferrobamba + Chalcobamba)
  const [pickerCells, setPickerCells] = useState<PltPickerItem[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setPickerLoading(true);
    fetchVentanasPicker(apiBase, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted && Array.isArray(items) && items.length > 0) {
          setPickerCells(items);
        }
      })
      .catch(() => {
        // No pisar pickerCells con knownCells: mergedPickerCells usa knownCells solo como fallback temporal
      })
      .finally(() => {
        if (!controller.signal.aborted) setPickerLoading(false);
      });
    return () => controller.abort();
  }, [apiBase, activeSubTab === 'registro' && pickerCells.length === 0]);

  // Asegurar que las celdas conocidas locales también aparezcan si aún no están en BD
  const mergedPickerCells = useMemo(() => {
    if (pickerCells.length === 0) {
      return knownCells.map((c) => ({ codigo: c, proyecto: null, sector: null, nivel: null }));
    }
    const existing = new Set(pickerCells.map((c) => c.codigo.toUpperCase()));
    const extras: PltPickerItem[] = [];
    for (const c of knownCells) {
      const cu = c.trim().toUpperCase();
      if (cu && !existing.has(cu)) {
        existing.add(cu);
        extras.push({ codigo: cu, proyecto: null, sector: null, nivel: null });
      }
    }
    return extras.length > 0 ? [...extras, ...pickerCells] : pickerCells;
  }, [pickerCells, knownCells]);

  // Filtro rápido exclusivamente local para la grilla editable en Vista Tabla
  const [localSearch, setLocalSearch] = useState('');
  const [localFractura, setLocalFractura] = useState<'' | 'M' | 'E' | 'C'>('');

  useEffect(() => {
    const onFocusPlt = (evt: Event) => {
      const detail = (evt as CustomEvent<{ rowIndex?: number }>).detail;
      if (!detail) return;
      if (viewMode === 'tabla' && tableSubTab === 'qaqc') {
        setTableSubTab('tabla');
      }
      if (typeof detail.rowIndex === 'number' && (localSearch || localFractura)) {
        setLocalSearch('');
        setLocalFractura('');
      }
    };
    window.addEventListener('gema:focus-plt-field', onFocusPlt);
    return () => window.removeEventListener('gema:focus-plt-field', onFocusPlt);
  }, [viewMode, tableSubTab, localSearch, localFractura]);

  const todayLocalIso = () => new Date().toLocaleDateString('en-CA');

  const getNextAlphabeticalMuestra = (rows: any[]): string => {
    const used = new Set(
      rows.map((r) => String(r?.muestra || '').trim().toUpperCase()).filter(Boolean)
    );
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let i = 0; i < alphabet.length; i++) {
      if (!used.has(alphabet[i])) return alphabet[i];
    }
    return 'Z';
  };

  const createEmptyRow = (customId?: number, prefillCelda?: string, letter?: string) => {
    const celdaTarget = (prefillCelda || activeWindowCelda || '').trim().toUpperCase();
    const hdr =
      activeHeader && (!celdaTarget || normalizeCeldaCode(activeHeader.celda) === normalizeCeldaCode(celdaTarget))
        ? activeHeader
        : null;
    const baseRef = pltEnsayos[0] ?? null;
    const muestraLetter = letter ? letter.trim().toUpperCase() : '';
    const hdrNivelRaw =
      hdr?.nivel !== undefined && hdr?.nivel !== null && String(hdr.nivel).trim() !== ''
        ? Number(hdr.nivel)
        : null;
    const hdrCampaniaYear = hdr?.campania ? getCampaniaYear(hdr.campania) : null;
    const pickerMatch = pickerCells.find(
      (c) => c.codigo.toUpperCase() === celdaTarget
    );
    const proyectoTarget =
      baseRef?.proyecto ||
      (hdr as any)?.proyecto ||
      pickerMatch?.proyecto ||
      '';

    let draft: any = {
      id: customId || Date.now(),
      campana: baseRef?.campana ?? hdrCampaniaYear ?? null,
      fecha_ensayo: baseRef?.fecha_ensayo || todayLocalIso(),
      proyecto: proyectoTarget || undefined,
      sector_geotecnico: baseRef?.sector_geotecnico || hdr?.sect_geot || '',
      ejecutado_por: baseRef?.ejecutado_por || '',
      zona_mapeo: baseRef?.zona_mapeo || '',
      tipo_ensayo: 'i',
      nivel:
        baseRef?.nivel ??
        (hdrNivelRaw !== null && Number.isFinite(hdrNivelRaw) ? hdrNivelRaw : null),
      celda_mapeo: celdaTarget,
      muestra: muestraLetter,
      codigo_muestra: formatPltCodigoMuestra(celdaTarget, muestraLetter, {
        proyecto: proyectoTarget,
      }),
      litologia_1: baseRef?.litologia_1 || hdr?.lito_1 || '',
      litologia_2: baseRef?.litologia_2 || hdr?.lito_2 || '',
      litologia_3: baseRef?.litologia_3 || hdr?.lito_3 || '',
      tipo_litologico: baseRef?.tipo_litologico || '',
      factor_conversion_k: baseRef?.factor_conversion_k ?? null,
      este: null,
      norte: null,
      elevacion: null,
      espesor_d: null,
      longitud_l: null,
      ancho_w1: null,
      ancho_w2: null,
      fuerza_p: null,
      // Catálogos propios del espécimen empiezan vacíos (sin preselección automática)
      direccion_rotura: '',
      tipo_fractura: '',
      observaciones: '',
      _dirty: true,
    };

    if (draft.litologia_1 && draft.factor_conversion_k === null) {
      draft = applyLitoCascade('litologia_3', draft.litologia_3 || '', draft);
    }

    return applyPltFormulas(draft);
  };

  const handleAddRow = () => {
    const maxId = pltEnsayos.reduce((mx, r) => Math.max(mx, Number(r?.id) || 0), Date.now());
    const nextLetter = getNextAlphabeticalMuestra(pltEnsayos);
    onChange([...pltEnsayos, createEmptyRow(maxId + 1, undefined, nextLetter)]);
  };

  const handleGenerate4Samples = () => {
    const targetCelda = (activeWindowCelda || activeHeader?.celda || '').trim().toUpperCase();
    if (!targetCelda) return;

    const targetNorm = normalizeCeldaCode(targetCelda);
    const existingForCell = pltEnsayos.filter((r) => {
      const c = String(r?.celda_mapeo || '').trim();
      return !c || normalizeCeldaCode(c) === targetNorm;
    });
    const existingLetters = new Set(
      existingForCell.map((r) => String(r?.muestra || '').trim().toUpperCase()).filter(Boolean)
    );
    const missingLetters = (['A', 'B', 'C', 'D'] as const).filter((l) => !existingLetters.has(l));
    if (missingLetters.length === 0) return;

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

  const pltAlertsCount = useMemo(
    () => alerts.filter((a) => a?.fieldId?.startsWith('plt-')).length,
    [alerts]
  );

  const handleOpenCellAndRegister = async (celda: string) => {
    const clean = celda.trim().toUpperCase();
    if (!clean) return;
    if (onOpenCell) {
      await onOpenCell(clean);
    }
    setViewMode('interactivo');
    setActiveSubTab('registro');
  };

  const handleExploreWithPreset = (preset?: Partial<PltSearchParams>) => {
    setExplorerPreset(preset ? { ...preset } : {});
    setActiveSubTab('explorador');
  };

  const handleGoToNewRegister = () => {
    setViewMode('interactivo');
    setActiveSubTab('registro');
  };

  return (
    <div className="space-y-4 select-none animate-fade-in text-left">
      {/* 1: RESUMEN */}
      {activeSubTab === 'resumen' && (
        <PltResumenTab
          apiBase={apiBase}
          onExplore={handleExploreWithPreset}
          onOpenCell={handleOpenCellAndRegister}
          onNewRegister={handleGoToNewRegister}
        />
      )}

      {/* 2: CONSULTA GLOBAL */}
      {activeSubTab === 'explorador' && (
        <PltExplorerTab
          apiBase={apiBase}
          initialFilters={explorerPreset}
          onOpenCell={handleOpenCellAndRegister}
          onGoToRegister={handleGoToNewRegister}
        />
      )}

      {/* 3: REGISTRO POR CELDA (Interactivo por defecto, o Tabla + QA/QC) */}
      {activeSubTab === 'registro' && (
        viewMode === 'interactivo' ? (
          <PltInteractiveRegistro
            apiBase={apiBase}
            pltEnsayos={pltEnsayos}
            onChange={onChange}
            activeWindowCelda={activeWindowCelda}
            activeHeader={activeHeader}
            activeMapeoCelda={activeMapeoCelda}
            pickerCells={mergedPickerCells}
            pickerLoading={pickerLoading}
            alerts={alerts}
            showFormulas={showFormulas}
            darkMode={darkMode}
            onSelectPltCell={(celda) => onOpenCell && onOpenCell(celda)}
            onResetToMapeoCell={onResetToMapeoCell}
            onSwitchToTable={(sub) => {
              setTableSubTab(sub === 'qaqc' ? 'qaqc' : 'tabla');
              setViewMode('tabla');
            }}
            onOpenImport={() => setIsImportModalOpen(true)}
            onExportExcel={handleExportCellExcel}
            onGenerate4Samples={handleGenerate4Samples}
            onAddRow={handleAddRow}
          />
        ) : (
          <div className="space-y-4">
            {/* Barra superior de Vista Tabla (mismo patrón LggView: subtabs + botón Vista interactiva) */}
            <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-800 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTableSubTab('tabla')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    tableSubTab === 'tabla'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'border border-navy-800 bg-navy-900 text-slate-300 hover:text-slate-100'
                  }`}
                >
                  <Table2 size={13} />
                  <span>Registro PLT ({activeWindowCelda || 'Sin celda'})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTableSubTab('qaqc')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    tableSubTab === 'qaqc'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'border border-navy-800 bg-navy-900 text-slate-300 hover:text-slate-100'
                  }`}
                >
                  <ShieldAlert size={13} />
                  <span>Análisis QA/QC</span>
                  {pltAlertsCount > 0 && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-black text-white">
                      {pltAlertsCount}
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setViewMode('interactivo')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-bold text-violet-700 transition-colors hover:bg-violet-500/20 dark:text-violet-300"
              >
                <Layers size={13} />
                <span>Vista interactiva</span>
              </button>
            </div>

            {tableSubTab === 'qaqc' ? (
              <PltQaqcTab
                activeWindowCelda={activeWindowCelda}
                pltEnsayos={pltEnsayos}
                alerts={alerts}
                onFocusRowInRegister={(rowIdx, fieldId) => {
                  setTableSubTab('tabla');
                  const parsed = fieldId ? /^plt-(.+)-(\d+)$/.exec(fieldId) : null;
                  setTimeout(() => {
                    window.dispatchEvent(
                      new CustomEvent('gema:focus-plt-field', {
                        detail: {
                          fieldId: fieldId || (rowIdx !== undefined ? `plt-espesor_d-${rowIdx}` : ''),
                          colKey: parsed ? parsed[1] : 'espesor_d',
                          rowIndex: parsed ? Number(parsed[2]) : rowIdx,
                          openEditor: true,
                        },
                      })
                    );
                  }, 60);
                }}
              />
            ) : (
              <>
                <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-800 p-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-100">
                      <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
                      <span>Tabla PLT · Celda {activeWindowCelda || '—'}</span>
                    </h2>
                    <span className="rounded-full border border-navy-800 bg-navy-900 px-3 py-0.5 text-xs font-bold text-slate-300">
                      {hasLocalFilter ? `${localFilteredRows.length} / ${pltEnsayos.length}` : pltEnsayos.length} ensayos
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsImportModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      <FileSpreadsheet size={13} />
                      <span>Importar Excel</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportCellExcel}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      <Download size={13} />
                      <span>Exportar Excel</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleGenerate4Samples}
                      disabled={!activeWindowCelda}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-700 hover:bg-cyan-500/20 disabled:opacity-40 dark:text-cyan-300"
                    >
                      <Plus size={13} />
                      <span>Generar 4 muestras (A–D)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleAddRow}
                      disabled={!activeWindowCelda}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-violet-500 disabled:opacity-40"
                    >
                      <Plus size={13} />
                      <span>Nueva Fila</span>
                    </button>
                  </div>
                </div>

                <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-800 px-4 py-2.5">
                  <div className="relative min-w-[220px] max-w-sm flex-1">
                    <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filtrar en esta celda (muestra, código, lito)..."
                      value={localSearch}
                      onChange={(e) => setLocalSearch(e.target.value)}
                      className="w-full rounded-lg border border-navy-800 bg-navy-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-violet-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="mr-1 text-[11px] font-bold text-slate-400">Rotura:</span>
                    {(['', 'M', 'E', 'C'] as const).map((code) => (
                      <button
                        key={code || 'ALL'}
                        type="button"
                        onClick={() => setLocalFractura(code)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          localFractura === code
                            ? 'border-violet-500 bg-violet-600 text-white'
                            : 'border-navy-800 bg-navy-900 text-slate-300 hover:border-violet-500/50'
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
                        className="ml-2 text-xs font-bold text-violet-600 hover:underline dark:text-violet-400"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>

                <VirtualizedGrid
                  initialRecords={localFilteredRows}
                  rowKey="id"
                  height="600px"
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
        )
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
