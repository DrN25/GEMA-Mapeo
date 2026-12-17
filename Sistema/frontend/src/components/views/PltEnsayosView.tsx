import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import { AlertTriangle, FlaskConical, Layers, Plus, X } from 'lucide-react';
import PltExcelImportModal from '../modals/PltExcelImportModal';
import BaseEditableGrid from '../Common/BaseEditableGrid';
import GeotechModuleLayout from '../Layout/GeotechModuleLayout';
import { dispatchFocusGridCell } from '../Common/grid/types';
import PltResumenTab from '../../features/plt/PltResumenTab';
import PltExplorerTab from '../../features/plt/PltExplorerTab';
import PltQaqcTab from '../../features/plt/PltQaqcTab';
import PltInteractiveRegistro from '../../features/plt/PltInteractiveRegistro';
import { getPltTableColumns, type PltEnrichedRow } from '../../features/plt/pltTableColumns';
import {
  fetchVentanasPicker,
  type PltPickerItem,
  type PltSearchParams,
} from '../../features/plt/pltApi';
import type { PltSubTab } from '../Layout/Sidebar';
import type { WindowHeader } from '../../utils/rmrCalculator';
import type { QaQcAlert } from '../../types/validation';
import { getCampaniaYear } from '../../utils/campaniasCatalog';
import {
  PLT_COLUMN_DEFS as COLS,
  CAT_DIRECCION_ROTURA,
  CAT_TIPO_FRACTURA,
  ISRM_TABLE,
  applyLitoCascade,
  applyPltFormulas,
  formatPltCodigoMuestra,
  normalizeCeldaCode,
} from '../../utils/geomecColumns';

export type { PltSubTab };

const EDITABLE_PLT_FIELDS = [
  'celda_mapeo',
  'muestra',
  'campana',
  'fecha_ensayo',
  'ejecutado_por',
  'tipo_ensayo',
  'nivel',
  'litologia_1',
  'litologia_2',
  'litologia_3',
  'este',
  'norte',
  'elevacion',
  'espesor_d',
  'longitud_l',
  'ancho_w1',
  'ancho_w2',
  'fuerza_p',
  'direccion_rotura',
  'tipo_fractura',
  'factor_conversion_k',
  'sector_geotecnico',
  'zona_mapeo',
  'observaciones',
] as const;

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
  onTableModeChange?: (isTable: boolean) => void;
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
  onTableModeChange,
}: PltEnsayosViewProps) {
  const [internalSubTab, setInternalSubTab] = useState<PltSubTab>('resumen');
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: PltSubTab) => {
    if (onSubTabChange) onSubTabChange(tab);
    else setInternalSubTab(tab);
  };

  // Vista principal: interactiva, con conmutador a Vista Tabla idéntica a GEMA Logueo
  const [viewMode, setViewMode] = useState<'interactivo' | 'tabla'>('interactivo');
  const [tableSubTab, setTableSubTab] = useState<'plt' | 'qaqc'>('plt');
  const [showKpis, setShowKpis] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(0);

  const [explorerPreset, setExplorerPreset] = useState<Partial<PltSearchParams> | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [showExtraAssayModal, setShowExtraAssayModal] = useState(false);

  // Avisar a App.tsx si estamos en modo tabla full-height (Vista Tabla o Consulta Global)
  useEffect(() => {
    onTableModeChange?.((activeSubTab === 'registro' && viewMode === 'tabla') || activeSubTab === 'explorador');
    return () => onTableModeChange?.(false);
  }, [activeSubTab, viewMode, onTableModeChange]);

  // Picker global de ventanas
  const [pickerCells, setPickerCells] = useState<PltPickerItem[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);

  useEffect(() => {
    if ((activeSubTab !== 'registro' && activeSubTab !== 'explorador') || pickerCells.length > 0) return;
    const controller = new AbortController();
    setPickerLoading(true);
    fetchVentanasPicker(apiBase, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted && Array.isArray(items) && items.length > 0) {
          setPickerCells(items);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setPickerLoading(false);
      });
    return () => controller.abort();
  }, [apiBase, activeSubTab, pickerCells.length]);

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

  // Filtros locales estilo GeotechModuleLayout (Logueo)
  const [localSearch, setLocalSearch] = useState('');
  const [localFractura, setLocalFractura] = useState('');
  const [localDireccion, setLocalDireccion] = useState('');
  const [localIsrm, setLocalIsrm] = useState('');

  // Escucha de enfoque programático desde ValidationPanel / App.tsx cuando estamos en Vista Tabla
  useEffect(() => {
    const onFocusPlt = (evt: Event) => {
      const detail = (evt as CustomEvent<{ rowIndex?: number; colKey?: string; openEditor?: boolean }>).detail;
      if (!detail || viewMode !== 'tabla') return;
      if (tableSubTab === 'qaqc') {
        setTableSubTab('plt');
      }
      if (typeof detail.rowIndex === 'number' && (localSearch || localFractura || localDireccion || localIsrm)) {
        setLocalSearch('');
        setLocalFractura('');
        setLocalDireccion('');
        setLocalIsrm('');
      }
      if (typeof detail.rowIndex === 'number') {
        setSelectedRowIndex(detail.rowIndex);
        setTimeout(() => {
          dispatchFocusGridCell({
            idPrefix: 'plt',
            rowIndex: detail.rowIndex!,
            colKey: detail.colKey || 'espesor_d',
            openEditor: detail.openEditor !== false,
          });
        }, 70);
      }
    };
    window.addEventListener('gema:focus-plt-field', onFocusPlt);
    return () => window.removeEventListener('gema:focus-plt-field', onFocusPlt);
  }, [viewMode, tableSubTab, localSearch, localFractura, localDireccion, localIsrm]);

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
    const pickerMatch = mergedPickerCells.find(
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

  const handleAddRow = useCallback(() => {
    const maxId = pltEnsayos.reduce((mx, r) => Math.max(mx, Number(r?.id) || 0), Date.now());
    const nextLetter = getNextAlphabeticalMuestra(pltEnsayos);
    const nextRow = createEmptyRow(maxId + 1, undefined, nextLetter);
    onChange([...pltEnsayos, nextRow]);
    setSelectedRowIndex(pltEnsayos.length);
  }, [pltEnsayos, onChange, activeWindowCelda, activeHeader, mergedPickerCells]);

  const nextAlphaLetter = useMemo(
    () => getNextAlphabeticalMuestra(pltEnsayos),
    [pltEnsayos]
  );

  const handleRequestTableAddRow = useCallback(() => {
    if (pltEnsayos.length >= 4) {
      setShowExtraAssayModal(true);
      return;
    }
    handleAddRow();
  }, [pltEnsayos.length, handleAddRow]);

  const confirmExtraAssay = useCallback(() => {
    setShowExtraAssayModal(false);
    handleAddRow();
  }, [handleAddRow]);

  useEffect(() => {
    if (!showExtraAssayModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowExtraAssayModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showExtraAssayModal]);

  const handleGenerate4Samples = useCallback(() => {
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
  }, [pltEnsayos, activeWindowCelda, activeHeader, mergedPickerCells, onChange]);

  const missingStandardCount = useMemo(() => {
    const used = new Set(
      pltEnsayos.map((r) => String(r?.muestra || '').trim().toUpperCase()).filter(Boolean)
    );
    return (['A', 'B', 'C', 'D'] as const).filter((l) => !used.has(l)).length;
  }, [pltEnsayos]);

  const allComputedRows = useMemo(
    () => pltEnsayos.map((r) => applyPltFormulas(r)),
    [pltEnsayos]
  );

  const enrichedFilteredRows = useMemo<PltEnrichedRow[]>(() => {
    const term = localSearch.trim().toUpperCase();
    return allComputedRows
      .map((row, originalIndex) => ({ row, originalIndex }))
      .filter(({ row }) => {
        if (term) {
          const matchTerm =
            (row.codigo_muestra || '').toUpperCase().includes(term) ||
            (row.muestra || '').toUpperCase().includes(term) ||
            (row.litologia_1 || '').toUpperCase().includes(term) ||
            (row.ejecutado_por || '').toUpperCase().includes(term);
          if (!matchTerm) return false;
        }
        if (localFractura && String(row.tipo_fractura || '').trim().toUpperCase() !== localFractura) {
          return false;
        }
        if (localDireccion && String(row.direccion_rotura || '').trim().toUpperCase() !== localDireccion.toUpperCase()) {
          return false;
        }
        if (localIsrm && String(row.resistencia_isrm || '').trim().toUpperCase() !== localIsrm.toUpperCase()) {
          return false;
        }
        return true;
      });
  }, [allComputedRows, localSearch, localFractura, localDireccion, localIsrm]);

  const effectiveProject = useMemo(() => {
    const hdrProj = (activeHeader as any)?.proyecto;
    if (hdrProj) return String(hdrProj);
    const cellUp = (activeWindowCelda || '').trim().toUpperCase();
    const pickerHit = mergedPickerCells.find((c) => c.codigo.toUpperCase() === cellUp);
    if (pickerHit?.proyecto) return pickerHit.proyecto;
    return pltEnsayos[0]?.proyecto ? String(pltEnsayos[0].proyecto) : '';
  }, [activeHeader, activeWindowCelda, mergedPickerCells, pltEnsayos]);

  const handleGridCellChange = useCallback(
    (origIdx: number, field: string, value: unknown) => {
      const curr = pltEnsayos[origIdx];
      if (!curr) return;

      let updated: any = {
        ...curr,
        [field]: value,
        _dirty: true,
      };

      if (field === 'celda_mapeo' || field === 'muestra') {
        const cleanCelda = String(updated.celda_mapeo || '').trim().toUpperCase();
        const cleanMuestra = String(updated.muestra || '').trim().toUpperCase();
        updated.celda_mapeo = cleanCelda;
        updated.muestra = cleanMuestra;
        updated.codigo_muestra = formatPltCodigoMuestra(cleanCelda, cleanMuestra, {
          proyecto: updated.proyecto || effectiveProject,
        });
      }

      if (field === 'litologia_1' || field === 'litologia_2' || field === 'litologia_3') {
        updated = applyLitoCascade(field, String(value ?? ''), updated);
      }

      updated = applyPltFormulas(updated);
      const next = pltEnsayos.map((r, idx) => (idx === origIdx ? updated : r));
      onChange(next);
    },
    [pltEnsayos, onChange, effectiveProject]
  );

  const handleDuplicateRowBelow = useCallback(
    (origIdx: number) => {
      const src = pltEnsayos[origIdx];
      if (!src) return;
      const maxId = pltEnsayos.reduce((mx, r) => Math.max(mx, Number(r?.id) || 0), Date.now());
      const nextLetter = getNextAlphabeticalMuestra(pltEnsayos);
      const clone: any = applyPltFormulas({
        ...src,
        id: maxId + 1,
        muestra: nextLetter,
        codigo_muestra: formatPltCodigoMuestra(src.celda_mapeo, nextLetter, {
          proyecto: src.proyecto || effectiveProject,
        }),
        _dirty: true,
      });
      const next = [...pltEnsayos];
      next.splice(origIdx + 1, 0, clone);
      onChange(next);
      setSelectedRowIndex(origIdx + 1);
    },
    [pltEnsayos, onChange, effectiveProject]
  );

  const handleDeleteRow = useCallback(
    (origIdx: number) => {
      const target = pltEnsayos[origIdx];
      if (!target) return;
      if (!confirm(`¿Eliminar el ensayo PLT ${target.codigo_muestra || `#${origIdx + 1}`}?`)) return;
      const next = pltEnsayos.filter((_, i) => i !== origIdx);
      onChange(next);
      setSelectedRowIndex((prev) => {
        if (next.length === 0) return null;
        if (prev === null) return 0;
        return Math.min(prev, next.length - 1);
      });
    },
    [pltEnsayos, onChange]
  );

  // Refs estables para no recrear columnas en cada edición (patrón LggView / StructuralView)
  const duplicateRef = useRef(handleDuplicateRowBelow);
  const deleteRef = useRef(handleDeleteRow);
  duplicateRef.current = handleDuplicateRowBelow;
  deleteRef.current = handleDeleteRow;

  const stableDuplicate = useCallback((idx: number) => duplicateRef.current(idx), []);
  const stableDelete = useCallback((idx: number) => deleteRef.current(idx), []);

  const tableColumns = useMemo(
    () =>
      getPltTableColumns({
        darkMode,
        proyecto: effectiveProject,
        duplicateRowBelow: stableDuplicate,
        deleteRow: stableDelete,
      }),
    [darkMode, effectiveProject, stableDuplicate, stableDelete]
  );

  const handleExportCellExcel = () => {
    const dataToExport = enrichedFilteredRows.map(({ row: r }, idx) => {
      const obj: Record<string, any> = { '#': idx + 1 };
      COLS.forEach((c) => {
        obj[c.label] = r[c.key] ?? '';
      });
      return obj;
    });
    const mRows = enrichedFilteredRows
      .map((e) => e.row)
      .filter((r) => String(r?.tipo_fractura || '').trim().toUpperCase() === 'M');
    const is50V = mRows.map((r) => r.is_50).filter((v): v is number => typeof v === 'number');
    const ucsV = mRows.map((r) => r.ucs).filter((v): v is number => typeof v === 'number');
    const summaryRows = [
      { Indicador: 'Celda activa', Valor: activeWindowCelda || '—' },
      { Indicador: 'Total ensayos PLT', Valor: enrichedFilteredRows.length },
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

  const pltAlertsCount = useMemo(
    () => alerts.filter((a) => a?.fieldId?.startsWith('plt-')).length,
    [alerts]
  );

  const tableSubTabs = useMemo(
    () => [
      { id: 'plt', label: 'Registro de Ensayos PLT' },
      { id: 'qaqc', label: 'Análisis QA/QC', badge: pltAlertsCount },
    ],
    [pltAlertsCount]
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

  const handleAlertFix = (rowIdx?: number, fieldId?: string) => {
    setTableSubTab('plt');
    setLocalSearch('');
    setLocalFractura('');
    setLocalDireccion('');
    setLocalIsrm('');

    const parsed = fieldId ? /^plt-(.+)-(\d+)$/.exec(fieldId) : null;
    const targetRowIdx = parsed ? Number(parsed[2]) : rowIdx ?? 0;
    const targetColKey = parsed ? parsed[1] : 'espesor_d';

    setSelectedRowIndex(targetRowIdx);
    setTimeout(() => {
      dispatchFocusGridCell({
        idPrefix: 'plt',
        rowIndex: targetRowIdx,
        colKey: targetColKey,
        openEditor: true,
      });
    }, 60);
  };

  // Panel de filtros colapsable (idéntico al grid 4 cols de LggView / StructuralView)
  const filterPanelContent = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-navy-950/40 p-3.5 sm:p-4 border border-navy-800/60 rounded-xl">
      <div className="space-y-1">
        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
          Buscar Muestra / Lito
        </label>
        <input
          type="text"
          placeholder="ej. WW10-A, LMT..."
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          className="w-full bg-navy-950 border border-navy-800 hover:border-navy-700 rounded-lg px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none focus:border-violet-500"
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
          Tipo de Fractura
        </label>
        <select
          value={localFractura}
          onChange={(e) => setLocalFractura(e.target.value)}
          className="w-full bg-navy-950 border border-navy-800 hover:border-navy-700 rounded-lg px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none"
        >
          <option value="">TODAS</option>
          {CAT_TIPO_FRACTURA.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
          Dirección de Rotura
        </label>
        <select
          value={localDireccion}
          onChange={(e) => setLocalDireccion(e.target.value)}
          className="w-full bg-navy-950 border border-navy-800 hover:border-navy-700 rounded-lg px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none"
        >
          <option value="">TODAS</option>
          {CAT_DIRECCION_ROTURA.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
          Resistencia ISRM
        </label>
        <select
          value={localIsrm}
          onChange={(e) => setLocalIsrm(e.target.value)}
          className="w-full bg-navy-950 border border-navy-800 hover:border-navy-700 rounded-lg px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none"
        >
          <option value="">TODAS</option>
          {ISRM_TABLE.map((row) => (
            <option key={row.indice} value={row.indice}>
              {row.indice} ({row.denominacion})
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  const selectedDisplayIndex =
    selectedRowIndex !== null
      ? enrichedFilteredRows.findIndex((r) => r.originalIndex === selectedRowIndex)
      : null;

  const isTableViewActive = (activeSubTab === 'registro' && viewMode === 'tabla') || activeSubTab === 'explorador';

  return (
    <div
      className={
        isTableViewActive
          ? 'h-full w-full flex flex-col min-h-0 min-w-0 animate-fade-in text-left'
          : 'space-y-4 select-none animate-fade-in text-left'
      }
    >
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
          darkMode={darkMode}
          pickerCells={mergedPickerCells}
          pickerLoading={pickerLoading}
          initialFilters={explorerPreset}
          onOpenCell={handleOpenCellAndRegister}
          onGoToRegister={handleGoToNewRegister}
        />
      )}

      {/* 3: REGISTRO POR CELDA (Interactivo por defecto, o Tabla idéntica a GEMA Logueo) */}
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
              setTableSubTab(sub === 'qaqc' ? 'qaqc' : 'plt');
              setViewMode('tabla');
            }}
            onOpenImport={() => setIsImportModalOpen(true)}
            onExportExcel={handleExportCellExcel}
            onGenerate4Samples={handleGenerate4Samples}
            onAddRow={handleAddRow}
          />
        ) : (
          <GeotechModuleLayout
            activeSubTab={tableSubTab}
            setActiveSubTab={setTableSubTab}
            subTabs={tableSubTabs}
            gridTabId="plt"
            accent="violet"
            tabBarExtra={
              <button
                type="button"
                onClick={() => setViewMode('interactivo')}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                title="Cambiar a la vista interactiva por muestra"
              >
                <Layers size={13} />
                <span className="hidden sm:inline">Vista interactiva</span>
              </button>
            }
            title={`Registro de Ensayos PLT Irregulares · Celda ${activeWindowCelda || '—'}`}
            subtitle="Ensayos de carga puntual irregulares, geometría W/De, UCS e índice ISRM"
            badge={
              effectiveProject ? (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                    effectiveProject.toLowerCase().includes('chalco')
                      ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                      : 'border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  }`}
                >
                  {effectiveProject}
                </span>
              ) : undefined
            }
            icon={<FlaskConical size={18} />}
            showKpis={showKpis}
            setShowKpis={setShowKpis}
            showFilters={showFilters}
            setShowFilters={setShowFilters}
            onImportClick={() => setIsImportModalOpen(true)}
            onExportClick={handleExportCellExcel}
            isExportDisabled={enrichedFilteredRows.length === 0}
            filterContent={filterPanelContent}
            activeUnitName={activeWindowCelda || 'SIN CELDA'}
            executorName={pltEnsayos[0]?.ejecutado_por || ''}
            onAddRow={handleRequestTableAddRow}
            addBtnLabel="Agregar ensayo"
            extraToolbarActions={
              <button
                type="button"
                onClick={handleGenerate4Samples}
                disabled={missingStandardCount === 0 || !activeWindowCelda}
                className="flex items-center gap-1.5 bg-cyan-500/10 border border-cyan-500/35 hover:bg-cyan-500/20 text-cyan-300 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                title={
                  !activeWindowCelda
                    ? 'Selecciona una celda activa'
                    : missingStandardCount > 0
                    ? `Crear muestras faltantes (${missingStandardCount}) del lote estándar A–D`
                    : 'Las 4 muestras estándar A–D ya están registradas'
                }
              >
                <Plus size={13} />
                <span>
                  {pltEnsayos.length === 0
                    ? 'Agregar ensayos A–D'
                    : missingStandardCount > 0
                    ? `Completar A–D (${missingStandardCount})`
                    : 'Lote A–D completo'}
                </span>
              </button>
            }
            recordCount={enrichedFilteredRows.length}
            recordLabel={enrichedFilteredRows.length === 1 ? 'ensayo' : 'ensayos'}
          >
            {tableSubTab === 'plt' ? (
              <BaseEditableGrid<PltEnrichedRow>
                data={enrichedFilteredRows}
                columns={tableColumns}
                selectedRowIndex={selectedDisplayIndex !== -1 ? selectedDisplayIndex : null}
                onSelectRow={(displayIdx) => {
                  const orig = enrichedFilteredRows[displayIdx]?.originalIndex;
                  setSelectedRowIndex(orig !== undefined ? orig : null);
                }}
                onCellChange={(displayIdx, field, val) => {
                  const orig = enrichedFilteredRows[displayIdx]?.originalIndex;
                  if (orig !== undefined) {
                    handleGridCellChange(orig, String(field), val);
                  }
                }}
                alerts={alerts}
                idPrefix="plt"
                onAddRow={handleRequestTableAddRow}
                getRowKey={(entry) => entry.row?.id ?? entry.originalIndex}
                getAlertRowIndex={(entry) => entry.originalIndex}
                editableFields={[...EDITABLE_PLT_FIELDS] as any}
                darkMode={darkMode}
                emptyMessage="Sin ensayos PLT para los filtros actuales."
              />
            ) : (
              <PltQaqcTab
                activeWindowCelda={activeWindowCelda}
                pltEnsayos={pltEnsayos}
                alerts={alerts}
                onFocusRowInRegister={handleAlertFix}
              />
            )}
          </GeotechModuleLayout>
        )
      )}

      {/* Modal de confirmación al superar 4 muestras en Vista Tabla */}
      {showExtraAssayModal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar ensayo adicional por encima de 4 muestras"
            onClick={() => setShowExtraAssayModal(false)}
            className="fixed inset-0 view-modal z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-md animate-fade-in text-left"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="glass-panel w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/40 bg-navy-950 text-slate-100 shadow-2xl"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600" />
              <div className="flex items-center justify-between border-b border-navy-800 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg border border-amber-500/35 bg-amber-500/15 p-2 text-amber-500">
                    <AlertTriangle size={16} />
                  </span>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-100">
                      Supera el estándar de 4 muestras
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Celda {activeWindowCelda || 'actual'} ({pltEnsayos.length} registradas)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExtraAssayModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-navy-800 hover:text-slate-100"
                  aria-label="Cerrar confirmación"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <p className="text-slate-300 leading-relaxed">
                  Los ensayos PLT por celda normalmente deben ser <strong>4 muestras (A, B, C y D)</strong>. Ya existen{' '}
                  <strong>{pltEnsayos.length}</strong> muestras registradas. ¿Realmente deseas agregar una muestra adicional{' '}
                  <strong className="font-mono text-violet-500">{nextAlphaLetter}</strong>?
                </p>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowExtraAssayModal(false)}
                    className="rounded-lg border border-navy-700/70 bg-navy-900/40 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-navy-800"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={confirmExtraAssay}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-500"
                  >
                    <Plus size={13} />
                    <span>Sí, agregar muestra {nextAlphaLetter}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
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
