import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  CircleDashed,
  Compass,
  Copy,
  Download,
  FlaskConical,
  GripVertical,
  Hammer,
  Info,
  Layers3,
  Pickaxe,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FormulaTooltipTrigger } from '../../components/Common/FormulaTooltip';
import './pltStation.css';
import type { WindowHeader } from '../../utils/rmrCalculator';
import type { QaQcAlert } from '../../utils/qaQcRules';
import { getCampaniaYear, getCampaignYearOptions } from '../../utils/campaniasCatalog';
import { applyLitoCascade, applyPltFormulas, formatPltCodigoMuestra } from '../../utils/geomecColumns';
import { ISRM_PALETTE, type PltPickerItem } from './pltApi';
import PltCellPicker from './PltCellPicker';
import PltEjecutorCombobox from './PltEjecutorCombobox';
import PltNumericField, { getPltFieldLimits, sanitizePltDecimal } from './PltNumericField';
import { PltLithoBadge, PltUnitBadge, getLithoAccentColor } from './PltLithoBadge';
import PltLithologySelector from './PltLithologySelector';

interface PltInteractiveRegistroProps {
  apiBase?: string;
  pltEnsayos: any[];
  onChange: (rows: any[]) => void;
  activeWindowCelda: string | null;
  activeHeader: WindowHeader | null;
  activeMapeoCelda: string | null;
  pickerCells: PltPickerItem[];
  pickerLoading?: boolean;
  alerts?: QaQcAlert[];
  showFormulas?: boolean;
  darkMode?: boolean;
  onSelectPltCell: (celda: string) => void;
  onResetToMapeoCell?: () => void;
  onSwitchToTable: (subTab?: 'tabla' | 'qaqc') => void;
  onOpenImport: () => void;
  onExportExcel: () => void;
  onGenerate4Samples: () => void;
  onAddRow: () => void;
}

const FRACTURE_OPTIONS = [
  { code: 'M', label: 'M · Matriz', hint: 'Roca intacta (válida para UCS)' },
  { code: 'E', label: 'E · Estructura', hint: 'Rotura por discontinuidad' },
  { code: 'C', label: 'C · Combinada', hint: 'Rotura cizalla / mixta' },
  { code: 'M-E', label: 'M-E', hint: 'Matriz a estructura' },
  { code: 'E-M', label: 'E-M', hint: 'Estructura a matriz' },
] as const;

const DIRECTION_OPTIONS = [
  { code: 'Pa', label: 'Pa · Paralela' },
  { code: 'Pe', label: 'Pe · Perpendicular' },
  { code: 'Pa/Pe', label: 'Pa/Pe · Mixta' },
  { code: 'NA', label: 'NA · No aplica' },
] as const;

const fieldCls =
  'plt-input-surface w-full min-w-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500/50 disabled:opacity-50';

const leftChevron =
  'polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%)';
const midChevron =
  'polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%, 10px 50%)';

const stepsMeta = [
  { id: 'plt-step-1', label: '1. Celda y Ventana', icon: Layers3 },
  { id: 'plt-step-2', label: '2. Lote y Litología', icon: Box },
  { id: 'plt-step-3', label: '3. Ensayos PLT (A–D)', icon: FlaskConical },
];

function isSpecimenBlank(row: any): boolean {
  if (!row) return true;
  const numKeys = [
    'espesor_d',
    'longitud_l',
    'ancho_w1',
    'ancho_w2',
    'fuerza_p',
    'este',
    'norte',
    'elevacion',
  ];
  const hasNum = numKeys.some((k) => {
    const v = row[k];
    return v !== null && v !== undefined && String(v).trim() !== '';
  });
  if (hasNum) return false;

  const strKeys = ['direccion_rotura', 'tipo_fractura', 'observaciones'];
  return !strKeys.some((k) => Boolean(String(row[k] ?? '').trim()));
}

function getNextAlphabetLetter(rows: any[], fallbackIdx?: number): string {
  const used = new Set(
    rows.map((r) => String(r?.muestra || '').trim().toUpperCase()).filter(Boolean)
  );
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (typeof fallbackIdx === 'number') {
    return alphabet[fallbackIdx] || 'Z';
  }
  for (let i = 0; i < alphabet.length; i++) {
    if (!used.has(alphabet[i])) return alphabet[i];
  }
  return 'Z';
}

function getIsrmDisplay(row: any) {
  const code = String(row?.resistencia_isrm || '').trim().toUpperCase();
  const denom = String(row?.denominacion_isrm || '').trim();
  const palette =
    ISRM_PALETTE[code] ||
    ISRM_PALETTE[row?.resistencia_isrm || ''] ||
    ISRM_PALETTE['Sin clase'];
  const Icon =
    code === 'R0' || code === 'R1'
      ? ShieldAlert
      : code === 'R2' || code === 'R3'
      ? Hammer
      : code === 'R4' || code === 'R5' || code === 'R6'
      ? ShieldCheck
      : code === 'SUELO'
      ? CircleDashed
      : Pickaxe;
  return { code, denom, surface: palette.surface, Icon };
}

export default function PltInteractiveRegistro({
  apiBase = '',
  pltEnsayos,
  onChange,
  activeWindowCelda,
  activeHeader,
  activeMapeoCelda,
  pickerCells,
  pickerLoading = false,
  alerts: _alerts = [],
  showFormulas = true,
  onSelectPltCell,
  onResetToMapeoCell,
  onSwitchToTable,
  onOpenImport,
  onExportExcel,
  onGenerate4Samples,
  onAddRow,
}: PltInteractiveRegistroProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showSpecimenOverride, setShowSpecimenOverride] = useState(false);
  const [deleteCandidateIdx, setDeleteCandidateIdx] = useState<number | null>(null);
  const [showExtraAssayModal, setShowExtraAssayModal] = useState(false);
  const [switchTableModalOpen, setSwitchTableModalOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [section2Scope, setSection2Scope] = useState<'active' | 'batch'>('batch');

  const computedRows = useMemo(
    () => pltEnsayos.map((r) => applyPltFormulas(r)),
    [pltEnsayos]
  );

  useEffect(() => {
    if (computedRows.length === 0) {
      setSelectedIdx(0);
    } else if (selectedIdx >= computedRows.length) {
      setSelectedIdx(computedRows.length - 1);
    }
  }, [computedRows.length, selectedIdx]);

  // Enfoque programático desde alertas QA/QC o ValidationPanel en Vista Interactiva
  useEffect(() => {
    const onFocusPlt = (evt: Event) => {
      const detail = (evt as CustomEvent<{ fieldId?: string; rowIndex?: number; colKey?: string }>).detail;
      if (!detail) return;
      const targetIdx =
        typeof detail.rowIndex === 'number' && detail.rowIndex >= 0 && detail.rowIndex < pltEnsayos.length
          ? detail.rowIndex
          : selectedIdx;

      if (targetIdx !== selectedIdx && targetIdx >= 0 && targetIdx < pltEnsayos.length) {
        setSelectedIdx(targetIdx);
      }

      const rawKey = detail.colKey || 'espesor_d';
      const targetRow = pltEnsayos[targetIdx];
      const baseRow = pltEnsayos[0];
      const isIndivLito =
        (rawKey === 'litologia_1' ||
          rawKey === 'litologia_2' ||
          rawKey === 'litologia_3' ||
          rawKey === 'tipo_litologico' ||
          rawKey === 'factor_conversion_k') &&
        targetRow &&
        baseRow &&
        (String(targetRow.litologia_1 || '') !== String(baseRow.litologia_1 || '') ||
          String(targetRow.litologia_2 || '') !== String(baseRow.litologia_2 || '') ||
          String(targetRow.litologia_3 || '') !== String(baseRow.litologia_3 || ''));

      if (isIndivLito) {
        setShowSpecimenOverride(true);
      }

      const resolveCandidates = (): string[] => {
        if (rawKey === 'ejecutado_por') return ['plt-batch-ejecutado-por'];
        if (rawKey === 'celda_mapeo') return ['plt-step-1'];
        if (rawKey === 'codigo_muestra') return ['plt-interactive-muestra'];
        if (rawKey === 'diametro_equivalente') {
          return ['plt-interactive-diametro_equivalente', 'plt-interactive-espesor_d'];
        }
        if (rawKey === 'factor_conversion_k') {
          return [
            'plt-interactive-factor_conversion_k',
            'plt-batch-factor_conversion_k',
            isIndivLito ? 'plt-interactive-lito-specimen' : 'plt-interactive-lito-batch',
          ];
        }
        if (
          rawKey === 'litologia_1' ||
          rawKey === 'litologia_2' ||
          rawKey === 'litologia_3' ||
          rawKey === 'tipo_litologico'
        ) {
          return [isIndivLito ? 'plt-interactive-lito-specimen' : 'plt-interactive-lito-batch'];
        }
        return [`plt-interactive-${rawKey}`];
      };

      const candidates = resolveCandidates();
      let tries = 0;
      const attemptFocus = () => {
        let el: HTMLElement | null = null;
        for (const cand of candidates) {
          el = document.getElementById(cand);
          if (el) break;
        }
        if (!el) {
          if (tries < 5) {
            tries += 1;
            setTimeout(attemptFocus, 70);
          }
          return;
        }
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        el.classList.remove('plt-focus-pulse');
        void el.offsetWidth;
        el.classList.add('plt-focus-pulse');
        setTimeout(() => el?.classList.remove('plt-focus-pulse'), 1900);

        if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLSelectElement ||
          el instanceof HTMLButtonElement ||
          el instanceof HTMLTextAreaElement
        ) {
          el.focus({ preventScroll: true });
          if (el instanceof HTMLInputElement && el.type !== 'date' && !el.readOnly) {
            el.select();
          }
        } else {
          const innerFocusable = el.querySelector('input, select, button') as HTMLElement | null;
          if (innerFocusable) {
            innerFocusable.focus({ preventScroll: true });
          } else {
            el.focus({ preventScroll: true });
          }
        }
      };

      setTimeout(attemptFocus, 95);
    };

    window.addEventListener('gema:focus-plt-field', onFocusPlt);
    return () => window.removeEventListener('gema:focus-plt-field', onFocusPlt);
  }, [pltEnsayos, selectedIdx]);

  useEffect(() => {
    if (deleteCandidateIdx === null && !showExtraAssayModal && !switchTableModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDeleteCandidateIdx(null);
        setShowExtraAssayModal(false);
        setSwitchTableModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteCandidateIdx, showExtraAssayModal, switchTableModalOpen]);

  const pickerInfo = useMemo(() => {
    if (!activeWindowCelda) return null;
    const up = activeWindowCelda.trim().toUpperCase();
    return pickerCells.find((c) => c.codigo.toUpperCase() === up) ?? null;
  }, [activeWindowCelda, pickerCells]);

  const effectiveProject =
    (activeHeader as any)?.proyecto ||
    pickerInfo?.proyecto ||
    computedRows[0]?.proyecto ||
    '';

  const isIndependentCell = Boolean(
    activeWindowCelda &&
      activeMapeoCelda &&
      activeWindowCelda.trim().toUpperCase() !== activeMapeoCelda.trim().toUpperCase()
  );

  const activeRow = computedRows[selectedIdx] ?? null;
  const activeIsrm = activeRow ? getIsrmDisplay(activeRow) : null;
  const batchRef = computedRows[0] ?? null;
  const batchHeterogeneity = useMemo(() => {
    if (computedRows.length <= 1) {
      return { isMixed: false, mixedFields: [] as string[] };
    }
    const checkFields: { key: string; label: string; upper?: boolean }[] = [
      { key: 'campana', label: 'Campaña' },
      { key: 'fecha_ensayo', label: 'Fecha' },
      { key: 'ejecutado_por', label: 'Ejecutado por', upper: true },
      { key: 'zona_mapeo', label: 'Zona', upper: true },
      { key: 'nivel', label: 'Nivel' },
      { key: 'direccion_rotura', label: 'Dirección', upper: true },
      { key: 'litologia_1', label: 'Litología 1', upper: true },
      { key: 'litologia_2', label: 'Litología 2', upper: true },
      { key: 'litologia_3', label: 'Litología 3', upper: true },
      { key: 'factor_conversion_k', label: 'Factor K' },
    ];
    const mixedFields: string[] = [];
    for (const f of checkFields) {
      const vals = new Set(
        computedRows.map((r) => {
          const raw = r?.[f.key];
          if (raw === null || raw === undefined) return '';
          const s = String(raw).trim();
          return f.upper ? s.toUpperCase() : s;
        })
      );
      if (vals.size > 1) mixedFields.push(f.label);
    }
    return { isMixed: mixedFields.length > 0, mixedFields };
  }, [computedRows]);

  const section2InitKeyRef = useRef<string>('');
  useEffect(() => {
    const key = `${activeWindowCelda || ''}::${computedRows.length > 1 ? 'multi' : 'single'}`;
    if (section2InitKeyRef.current !== key) {
      section2InitKeyRef.current = key;
      setSection2Scope(computedRows.length > 1 && batchHeterogeneity.isMixed ? 'active' : 'batch');
    }
  }, [activeWindowCelda, computedRows.length, batchHeterogeneity.isMixed]);

  const effectiveSection2Scope: 'active' | 'batch' =
    computedRows.length > 1 ? section2Scope : 'batch';
  const section2Ref =
    effectiveSection2Scope === 'active' ? (activeRow ?? batchRef) : batchRef;

  const campaignOptions = useMemo(
    () => getCampaignYearOptions(batchRef?.campana),
    [batchRef?.campana, pltEnsayos.length]
  );

  const standardLettersMissing = useMemo(() => {
    const existing = new Set(
      computedRows.map((r) => String(r?.muestra || '').trim().toUpperCase()).filter(Boolean)
    );
    return (['A', 'B', 'C', 'D'] as const).filter((l) => !existing.has(l));
  }, [computedRows]);

  const nextAlphaLetter = useMemo(() => getNextAlphabetLetter(computedRows), [computedRows]);

  const executorSuggestions = useMemo(() => {
    const out: string[] = [];
    if (activeHeader?.mapeador) out.push(String(activeHeader.mapeador));
    for (const r of pltEnsayos) {
      if (r?.ejecutado_por) out.push(String(r.ejecutado_por));
    }
    return out;
  }, [activeHeader?.mapeador, pltEnsayos]);

  const batchAccent = useMemo(
    () =>
      getLithoAccentColor(
        batchRef?.litologia_1,
        batchRef?.litologia_2,
        batchRef?.litologia_3,
        batchRef?.tipo_litologico,
        effectiveProject
      ),
    [
      batchRef?.litologia_1,
      batchRef?.litologia_2,
      batchRef?.litologia_3,
      batchRef?.tipo_litologico,
      effectiveProject,
    ]
  );

  const updateBatchField = (key: string, val: any) => {
    if (pltEnsayos.length === 0) return;
    const isLito = key === 'litologia_1' || key === 'litologia_2' || key === 'litologia_3';
    const next = pltEnsayos.map((r) => {
      if (!isLito && r?.[key] === val) return r;
      let updated = { ...r, [key]: val, _dirty: true };
      if (isLito) {
        updated = applyLitoCascade(key, val, updated);
      }
      return applyPltFormulas(updated, { changedKeys: [key] });
    });
    onChange(next);
  };

  const applyWindowDefaultsToBatch = () => {
    if (!activeHeader || pltEnsayos.length === 0) return;
    const nivelNum =
      activeHeader.nivel !== undefined &&
      activeHeader.nivel !== null &&
      String(activeHeader.nivel).trim() !== ''
        ? Number(activeHeader.nivel)
        : null;
    const hdrCampYear = activeHeader.campania ? getCampaniaYear(activeHeader.campania) : null;
    const touched: string[] = ['campana', 'sector_geotecnico', 'nivel'];
    if (activeHeader.lito_1) touched.push('litologia_1', 'litologia_2', 'litologia_3');
    const next = pltEnsayos.map((r) => {
      let updated: any = {
        ...r,
        campana: hdrCampYear ?? r.campana,
        sector_geotecnico: activeHeader.sect_geot || r.sector_geotecnico,
        nivel: nivelNum !== null && Number.isFinite(nivelNum) ? nivelNum : r.nivel,
        _dirty: true,
      };
      if (activeHeader.lito_1) {
        updated.litologia_1 = activeHeader.lito_1;
        updated.litologia_2 = activeHeader.lito_2 || '';
        updated.litologia_3 = activeHeader.lito_3 || '';
        updated = applyLitoCascade('litologia_3', updated.litologia_3, updated);
      }
      return applyPltFormulas(updated, { changedKeys: touched });
    });
    onChange(next);
  };

  const updateRowAt = (idx: number, patch: Record<string, any>) => {
    if (!pltEnsayos[idx]) return;
    const patchKeys = Object.keys(patch);
    const next = pltEnsayos.map((r, i) => {
      if (i !== idx) return r;
      let updated = { ...r, ...patch, _dirty: true };
      if ('muestra' in patch) {
        const hadUnderscore = String(r?.codigo_muestra || '').includes('_');
        updated.codigo_muestra = formatPltCodigoMuestra(
          updated.celda_mapeo || activeWindowCelda,
          patch.muestra,
          {
            existingCode: hadUnderscore ? `${updated.celda_mapeo || activeWindowCelda}_${patch.muestra}` : undefined,
            proyecto: effectiveProject,
          }
        );
      }
      if ('litologia_1' in patch) {
        updated = applyLitoCascade('litologia_1', patch.litologia_1, updated);
      } else if ('litologia_2' in patch) {
        updated = applyLitoCascade('litologia_2', patch.litologia_2, updated);
      } else if ('litologia_3' in patch) {
        updated = applyLitoCascade('litologia_3', patch.litologia_3, updated);
      }
      return applyPltFormulas(updated, { changedKeys: patchKeys });
    });
    onChange(next);
  };

  const applySection2Field = (key: string, val: any) => {
    if (effectiveSection2Scope === 'active' && pltEnsayos[selectedIdx]) {
      updateRowAt(selectedIdx, { [key]: val });
    } else {
      updateBatchField(key, val);
    }
  };

  const copyWindowCoordsToRow = (idx: number) => {
    if (!activeHeader) return;
    updateRowAt(idx, {
      este: activeHeader.este_from ?? null,
      norte: activeHeader.norte_from ?? null,
      elevacion: activeHeader.cota_from ?? null,
    });
  };

  const executeDeleteRowAt = (idx: number) => {
    if (!pltEnsayos[idx]) return;
    onChange(pltEnsayos.filter((_, i) => i !== idx));
    if (selectedIdx >= pltEnsayos.length - 1) {
      setSelectedIdx(Math.max(0, pltEnsayos.length - 2));
    }
    setDeleteCandidateIdx(null);
  };

  const requestDeleteRow = (idx: number) => {
    const target = computedRows[idx];
    if (!target) return;
    if (isSpecimenBlank(target)) {
      executeDeleteRowAt(idx);
    } else {
      setDeleteCandidateIdx(idx);
    }
  };

  const handleRequestAddSingle = () => {
    if (computedRows.length >= 4) {
      setShowExtraAssayModal(true);
      return;
    }
    const nextIdx = computedRows.length;
    onAddRow();
    setSelectedIdx(nextIdx);
  };

  const confirmExtraAssay = () => {
    const nextIdx = computedRows.length;
    setShowExtraAssayModal(false);
    onAddRow();
    setSelectedIdx(nextIdx);
  };

  // Drag & drop visual reorder de las muestras
  const handleCardDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    const reordered = [...pltEnsayos];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(targetIdx, 0, moved);

    const activeRowRef = pltEnsayos[selectedIdx];
    const newActiveIdx = activeRowRef ? reordered.indexOf(activeRowRef) : targetIdx;
    onChange(reordered);
    setSelectedIdx(newActiveIdx >= 0 ? newActiveIdx : targetIdx);
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const isrmBadge = (indice?: string | null) => {
    const code = indice || 'Sin clase';
    return (ISRM_PALETTE[code] || ISRM_PALETTE['Sin clase']).badge;
  };

  const batchLitoDiffersFromWindow = useMemo(() => {
    if (!activeHeader?.lito_1 || !batchRef?.litologia_1) return false;
    const w1 = String(activeHeader.lito_1 || '').trim().toUpperCase();
    const w2 = String(activeHeader.lito_2 || '').trim().toUpperCase();
    const w3 = String(activeHeader.lito_3 || '').trim().toUpperCase();
    const b1 = String(batchRef.litologia_1 || '').trim().toUpperCase();
    const b2 = String(batchRef.litologia_2 || '').trim().toUpperCase();
    const b3 = String(batchRef.litologia_3 || '').trim().toUpperCase();
    return w1 !== b1 || w2 !== b2 || w3 !== b3;
  }, [activeHeader, batchRef]);

  const refLitos = useMemo(() => {
    if (!activeHeader) return [];
    return [activeHeader.lito_1, activeHeader.lito_2, activeHeader.lito_3].filter(
      (v): v is string => Boolean(v && v !== '-' && v !== '-1' && v !== 'NR')
    );
  }, [activeHeader]);

  const deleteCandidateRow =
    deleteCandidateIdx !== null ? computedRows[deleteCandidateIdx] ?? null : null;

  return (
    <div className="plt-station-canvas mx-auto w-full min-w-0 max-w-7xl space-y-4 overflow-x-hidden rounded-2xl border p-2.5 sm:p-4 select-none animate-fade-in text-left">
      {/* Barra superior estilo Logueo (Importar / Exportar viven en la tabla de muestras) */}
      <div className="plt-section-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-4 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-100">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
            <span>{activeWindowCelda ? `Celda ${activeWindowCelda}` : 'Sin celda'}</span>
          </span>

          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
              computedRows.length === 4
                ? 'plt-computed-emerald'
                : computedRows.length > 4
                ? 'plt-computed-red'
                : computedRows.length > 0
                ? 'plt-computed-amber'
                : 'border-navy-800 bg-navy-900/60 text-slate-300'
            }`}
          >
            {computedRows.length} / 4 muestras
          </span>

          {effectiveProject && (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                String(effectiveProject).toLowerCase().includes('chalco')
                  ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                  : 'border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
              }`}
            >
              {effectiveProject}
            </span>
          )}

          {isIndependentCell && activeMapeoCelda && onResetToMapeoCell && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              <span>Mapeo en {activeMapeoCelda}</span>
              <button
                type="button"
                onClick={onResetToMapeoCell}
                className="inline-flex items-center gap-0.5 underline hover:no-underline cursor-pointer"
                title={`Volver a celda ${activeMapeoCelda}`}
              >
                <RotateCcw size={10} />
                <span>Volver</span>
              </button>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSwitchTableModalOpen(true)}
            className="plt-btn-amber inline-flex items-center gap-2 h-8 px-3 rounded-lg border-2 text-xs font-black tracking-wide transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            title="Cambiar al modo tabla clásica y análisis QA/QC"
          >
            <Table2 size={14} />
            <span>Vista Tabla</span>
          </button>
        </div>
      </div>

      {/* Cinta Chevron 3 Pasos */}
      <nav aria-label="Secciones de registro PLT">
        <ol className="grid grid-cols-3 gap-1">
          {stepsMeta.map(({ id, label, icon: Icon }, i) => (
            <li key={id} className="min-w-0">
              <a
                href={`#${id}`}
                style={{ clipPath: i === 0 ? leftChevron : midChevron }}
                className={`flex min-h-9 items-center justify-center gap-2 px-3 py-1.5 text-center text-xs font-bold leading-tight transition-all hover:brightness-110 sm:px-5 ${
                  i === 0
                    ? 'rounded-l-lg bg-sky-600 text-white dark:bg-sky-700'
                    : i === 1
                    ? 'bg-violet-600 text-white dark:bg-violet-700'
                    : 'plt-toggle-idle rounded-r-lg border'
                }`}
              >
                <Icon size={14} className="hidden shrink-0 sm:block" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {/* ================================================================
          SECCIÓN 1: CELDA / VENTANA Y REFERENCIA DE MAPEO
          ================================================================ */}
      <section
        id="plt-step-1"
        tabIndex={-1}
        className="plt-section-card relative z-30 overflow-visible rounded-2xl border border-l-4 border-l-sky-500 p-4 shadow-sm sm:p-5 space-y-4 focus:outline-none"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800/80 pb-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Layers3 size={16} />
            </span>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-100">
              1. Celda / Ventana y Referencia
            </h3>
          </div>

          {activeHeader?.fecha && (
            <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-mono text-[11px] font-bold text-sky-700 dark:text-sky-300">
              Mapeo: {activeHeader.fecha}
            </span>
          )}
        </div>

        <div className="plt-subblock-surface rounded-xl border p-3.5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <PltCellPicker
                cells={pickerCells}
                selectedCelda={activeWindowCelda}
                loading={pickerLoading}
                headerAction={
                  activeMapeoCelda && onResetToMapeoCell ? (
                    isIndependentCell ? (
                      <button
                        type="button"
                        onClick={onResetToMapeoCell}
                        className="plt-btn-sky inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer"
                        title={`Seleccionar rápidamente la ventana activa en Mapeo (${activeMapeoCelda})`}
                      >
                        <RotateCcw size={10} />
                        <span>Usar ventana actual ({activeMapeoCelda})</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        Ventana actual en Mapeo
                      </span>
                    )
                  ) : null
                }
                onSelect={onSelectPltCell}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Proyecto
              </label>
              <input
                readOnly
                value={effectiveProject || '—'}
                className={`${fieldCls} cursor-default font-bold`}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Sector Geotécnico
              </label>
              <input
                readOnly
                value={
                  activeHeader?.sect_geot ||
                  pickerInfo?.sector ||
                  batchRef?.sector_geotecnico ||
                  '—'
                }
                className={`${fieldCls} cursor-default font-mono`}
              />
            </div>
          </div>
        </div>

        {/* Datos de Mapeo - GEMA · Referencia (Sin prefijos L1/L2/L3 ni círculos) */}
        <div className="plt-subblock-surface rounded-xl border p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold tracking-wide text-sky-700 dark:text-sky-400">
              Datos de Mapeo – GEMA · Referencia
            </h4>
            {activeHeader && pltEnsayos.length > 0 && (
              <button
                type="button"
                onClick={applyWindowDefaultsToBatch}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-[11px] font-bold text-sky-700 transition-colors hover:bg-sky-500/20 dark:text-sky-300"
              >
                <Sparkles size={12} />
                <span>Heredar cabecera y litología al lote</span>
              </button>
            )}
          </div>

          {activeHeader ? (
            <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-start lg:justify-between lg:gap-x-6 lg:gap-y-3">
              <div className="min-w-0">
                <dt className="text-[10px] font-bold uppercase text-slate-400">Nivel</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-100">
                  {activeHeader.nivel ?? '—'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-bold uppercase text-slate-400">Campaña</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-100">
                  {activeHeader.campania
                    ? getCampaniaYear(activeHeader.campania) ?? activeHeader.campania
                    : '—'}
                </dd>
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-2 lg:col-span-1">
                <dt className="text-[10px] font-bold uppercase text-slate-400">
                  Litología de Ventana
                </dt>
                <dd className="mt-1 flex flex-wrap items-center gap-1.5">
                  {refLitos.length > 0 ? (
                    refLitos.map((code, idx) => (
                      <PltLithoBadge
                        key={`${code}-${idx}`}
                        code={code}
                        proyecto={effectiveProject}
                        fallbackCode={activeHeader.lito_1}
                        grupo={activeHeader.unidad_litologica}
                      />
                    ))
                  ) : (
                    <span className="text-slate-400">Sin clasificar</span>
                  )}
                  {activeHeader.unidad_litologica && (
                    <PltUnitBadge grupo={activeHeader.unidad_litologica} size="xs" />
                  )}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-bold uppercase text-slate-400">
                  Este / Norte (From)
                </dt>
                <dd className="mt-0.5 font-mono text-[11px] font-semibold text-slate-200 tabular-nums whitespace-nowrap">
                  {activeHeader.este_from !== null && activeHeader.este_from !== undefined && String(activeHeader.este_from).trim() !== ''
                    ? Number(activeHeader.este_from).toFixed(2)
                    : '—'}{' '}
                  /{' '}
                  {activeHeader.norte_from !== null && activeHeader.norte_from !== undefined && String(activeHeader.norte_from).trim() !== ''
                    ? Number(activeHeader.norte_from).toFixed(2)
                    : '—'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-bold uppercase text-slate-400">
                  Dureza / UCS Campo
                </dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-100 whitespace-nowrap">
                  {activeHeader.ucs_mpa
                    ? `${activeHeader.ucs_mpa} MPa`
                    : activeHeader.resistencia_ucs || '—'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-xs text-slate-400">
              {activeWindowCelda
                ? 'No se encontró cabecera de ventana en BD para esta celda (puedes registrar los ensayos directamente).'
                : 'Selecciona una celda en el buscador superior para ver su referencia litológica y coordenadas.'}
            </p>
          )}
        </div>
      </section>

      {/* ================================================================
          SECCIÓN 2: LOTE COMPARTIDO Y LITOLOGÍA (2 COLUMNAS COMO LOGUEO)
          ================================================================ */}
      <section
        id="plt-step-2"
        style={batchAccent ? { borderLeftColor: batchAccent.bg } : undefined}
        className="plt-section-card relative z-20 rounded-2xl border border-l-4 border-l-violet-500 p-4 shadow-sm sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800/80 pb-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-500/35 bg-violet-500/15 text-violet-600 dark:text-violet-300">
              <Box size={16} />
            </span>
            <div className="min-w-0">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-100">
                2. Datos del lote de muestras y clasificación litológica
              </h3>
              {computedRows.length > 1 && batchHeterogeneity.isMixed && (
                <p className="text-[10.5px] font-semibold text-amber-600 dark:text-amber-300">
                  Esta celda tiene {computedRows.length} muestras con valores distintos ({batchHeterogeneity.mixedFields.slice(0, 4).join(', ')}{batchHeterogeneity.mixedFields.length > 4 ? '…' : ''}).
                </p>
              )}
            </div>
          </div>

          {computedRows.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Editar:
              </span>
              <div className="inline-flex rounded-lg border border-navy-700/80 bg-navy-950/60 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSection2Scope('active')}
                  className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    effectiveSection2Scope === 'active'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Solo muestra activa ({activeRow?.muestra || `#${selectedIdx + 1}`})
                </button>
                <button
                  type="button"
                  onClick={() => setSection2Scope('batch')}
                  className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    effectiveSection2Scope === 'batch'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Todo el lote ({computedRows.length})
                </button>
              </div>
            </div>
          )}
        </div>

        {!section2Ref ? (
          <div className="plt-subblock-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-5 text-xs text-slate-400">
            <span>
              {activeWindowCelda
                ? `La celda ${activeWindowCelda} aún no tiene ensayos PLT en sesión.`
                : 'Selecciona una celda en el Paso 1 para configurar el lote.'}
            </span>
            {activeWindowCelda && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onGenerate4Samples}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-violet-500 cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Agregar ensayos A–D</span>
                </button>
                <button
                  type="button"
                  onClick={handleRequestAddSingle}
                  className="plt-toggle-idle inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Agregar ensayo</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-start">
            {/* Izquierda: Datos compartidos del lote en sub-bloque 2x3 compacto */}
            <div className="min-w-0 xl:col-span-6 plt-subblock-surface rounded-xl border p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-0.5">
                <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                  Datos del Lote
                </span>
              </div>
              <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Campaña (BD)
                  </label>
                  <select
                    id="plt-interactive-campana"
                    value={section2Ref.campana ? String(section2Ref.campana) : ''}
                    onChange={(e) =>
                      applySection2Field('campana', e.target.value ? Number(e.target.value) : null)
                    }
                    className={fieldCls}
                  >
                    <option value="" className="bg-navy-950 text-slate-400">—</option>
                    {campaignOptions.map((y) => (
                      <option key={y} value={y} className="bg-navy-950 text-slate-100">
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Fecha de ensayo
                  </label>
                  <input
                    id="plt-interactive-fecha_ensayo"
                    type="date"
                    value={section2Ref.fecha_ensayo || ''}
                    onChange={(e) => applySection2Field('fecha_ensayo', e.target.value)}
                    className={`${fieldCls} font-mono`}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="plt-batch-ejecutado-por"
                    className="block text-[11px] font-bold uppercase tracking-wide text-slate-400"
                  >
                    Ejecutado por
                  </label>
                  <PltEjecutorCombobox
                    id="plt-batch-ejecutado-por"
                    value={section2Ref.ejecutado_por || ''}
                    suggestions={executorSuggestions}
                    apiBase={apiBase}
                    placeholder="Iniciales (ej. JCH)..."
                    onChange={(val) => applySection2Field('ejecutado_por', val)}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    Zona de muestreo
                  </label>
                  <input
                    id="plt-interactive-zona_mapeo"
                    type="text"
                    aria-label="Zona de muestreo"
                    maxLength={60}
                    placeholder="Ej: Fase 5W, CW..."
                    value={section2Ref.zona_mapeo || ''}
                    onChange={(e) => applySection2Field('zona_mapeo', e.target.value)}
                    className={fieldCls}
                  />
                </div>

                <PltNumericField
                  id="plt-interactive-nivel"
                  field="nivel"
                  label="Nivel"
                  unit="msnm"
                  value={section2Ref.nivel}
                  placeholder="Nivel"
                  min={1500}
                  max={5500}
                  onCommit={(val) => applySection2Field('nivel', val)}
                />

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    {effectiveSection2Scope === 'active' ? 'Dir. muestra activa' : 'Dir. por lote'}
                  </label>
                  <select
                    value={section2Ref.direccion_rotura || ''}
                    onChange={(e) => applySection2Field('direccion_rotura', e.target.value)}
                    className={`${fieldCls} font-mono`}
                  >
                    <option value="" className="bg-navy-950 text-slate-400">— Por ensayo —</option>
                    {DIRECTION_OPTIONS.map((d) => (
                      <option key={d.code} value={d.code} className="bg-navy-950 text-slate-100">
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Derecha: Bloque único de Litología estilo Logueo */}
            <div id="plt-interactive-lito-batch" tabIndex={-1} className="min-w-0 xl:col-span-6 rounded-xl focus:outline-none">
              <PltLithologySelector
                lito1={section2Ref.litologia_1}
                lito2={section2Ref.litologia_2}
                lito3={section2Ref.litologia_3}
                grupo={section2Ref.tipo_litologico}
                factorK={section2Ref.factor_conversion_k}
                proyecto={effectiveProject}
                showFormulas={showFormulas}
                factorKInputId="plt-batch-factor_conversion_k"
                headerRight={
                  batchLitoDiffersFromWindow ? (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                      <AlertTriangle size={11} />
                      Litología distinta a ventana
                    </span>
                  ) : !section2Ref.litologia_1 || !section2Ref.litologia_2 ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-600 dark:text-sky-400">
                      <Info size={11} />
                      Selecciona Lito 1 y Lito 2
                    </span>
                  ) : null
                }
                onChangeField={(k, v) => applySection2Field(k, v)}
              />
            </div>
          </div>
        )}
      </section>

      {/* ================================================================
          SECCIÓN 3: MUESTRAS Y ENSAYOS PLT (BAHÍA HUNDIDA CONTRASTANTE)
          ================================================================ */}
      <section
        id="plt-step-3"
        className="relative z-10 overflow-hidden rounded-2xl border border-navy-800 shadow-sm"
      >
        <div className="plt-section-card flex flex-wrap items-center justify-between gap-2 border-b border-navy-800/80 border-l-4 border-l-emerald-500 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <FlaskConical size={16} />
            </span>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-100">
              3. Muestras y Ensayos PLT
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onGenerate4Samples}
              disabled={!activeWindowCelda || standardLettersMissing.length === 0}
              className="plt-btn-sky inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Plus size={13} />
              <span>
                {computedRows.length === 0
                  ? 'Agregar ensayos A–D'
                  : standardLettersMissing.length > 0
                  ? `Agregar ensayos A–D (${standardLettersMissing.length})`
                  : 'Serie A–D completa'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleRequestAddSingle}
              disabled={!activeWindowCelda}
              className="plt-btn-violet inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold shadow-sm transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Plus size={13} />
              <span>Agregar ensayo</span>
            </button>
          </div>
        </div>

        {/* Bahía interior contrastante: evita blanco sobre blanco entre tarjetas, diagrama y editor */}
        <div className="plt-workwell p-3.5 sm:p-4 space-y-4">
          {/* Aviso notable cuando hay menos o más de 4 ensayos en la celda */}
          {computedRows.length > 0 && computedRows.length !== 4 && (
            <div
              role="alert"
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                computedRows.length < 4
                  ? 'plt-computed-amber'
                  : 'plt-computed-red'
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>
                  {computedRows.length < 4
                    ? `Muestras incompletas en ${activeWindowCelda || 'celda'}: ${computedRows.length} de 4 ensayos estándar (faltan: ${standardLettersMissing.join(', ')}).`
                    : `Exceso de muestras en ${activeWindowCelda || 'celda'}: ${computedRows.length} registradas (el estándar por celda es 4 muestras A–D). Verifica duplicados o ensayos adicionales.`}
                </span>
              </div>
              {computedRows.length < 4 && (
                <button
                  type="button"
                  onClick={onGenerate4Samples}
                  className="rounded-lg border border-amber-500/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold hover:bg-amber-500/25 cursor-pointer"
                >
                  Completar A–D
                </button>
              )}
            </div>
          )}

          {computedRows.length === 0 ? (
            <div className="plt-section-card rounded-xl border border-dashed p-8 text-center space-y-3">
              <p className="text-xs text-slate-400">
                {activeWindowCelda
                  ? `No hay ensayos PLT registrados para ${activeWindowCelda}.`
                  : 'Elige una celda en la Parte 1 para comenzar el registro.'}
              </p>
              {activeWindowCelda && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={onGenerate4Samples}
                    className="plt-btn-violet inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold shadow-md cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Agregar ensayos A–D</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestAddSingle}
                    className="plt-toggle-idle inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Agregar ensayo</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Contenedor propio para el selector de muestras: separa físicamente la tira A–D del editor inferior */}
              <div className="plt-section-card rounded-xl border p-3">
                <div className="mb-2.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span>Muestras de la celda</span>
                  <span className="font-medium normal-case tracking-normal opacity-80">
                    Selecciona o arrastra para reordenar
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {computedRows.map((row, idx) => {
                  const isActive = idx === selectedIdx;
                  const isDragging = idx === dragIdx;
                  const isDragOver = idx === dragOverIdx && dragIdx !== idx;
                  const blank = isSpecimenBlank(row);
                  const letter = row.muestra || getNextAlphabetLetter([], idx);
                  const rot = String(row.tipo_fractura || '').trim().toUpperCase();

                  const valL = row.muestra_valida_longitud;
                  const valW = row.muestra_valida_ancho;
                  const hasValidity = Boolean(valL && valW);
                  const isGeomValid = valL === 'SÍ' && valW === 'SÍ';

                  const dimsLabel =
                    typeof row.espesor_d === 'number' || typeof row.ancho_w === 'number'
                      ? `${row.espesor_d ?? '—'}×${row.longitud_l ?? '—'}×${row.ancho_w ?? '—'}`
                      : '—';

                  return (
                    <article
                      key={row.id ?? idx}
                      draggable
                      onDragStart={(e) => {
                        setDragIdx(idx);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', String(idx));
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverIdx !== idx) setDragOverIdx(idx);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleCardDrop(idx);
                      }}
                      onDragEnd={() => {
                        setDragIdx(null);
                        setDragOverIdx(null);
                      }}
                      className={`group flex flex-col justify-between overflow-hidden rounded-xl border text-left transition-all duration-150 ${
                        isDragging ? 'opacity-50 scale-[0.98]' : ''
                      } ${
                        isDragOver
                          ? 'border-sky-400 ring-2 ring-sky-400/50 bg-sky-500/10'
                          : isActive
                          ? 'plt-sample-card-active border-2 ring-2 ring-violet-500/20'
                          : 'plt-sample-card'
                      }`}
                    >
                      {/* Cabecera contenida: selector clicable + botón basura hermano */}
                      <div className="plt-sample-head flex items-center justify-between gap-1.5 border-b px-2.5 py-1.5">
                        <button
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => {
                            setSelectedIdx(idx);
                            setShowSpecimenOverride(false);
                          }}
                          className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 rounded-md py-0.5"
                        >
                          <GripVertical
                            size={13}
                            className="shrink-0 cursor-grab text-slate-400 opacity-55 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
                            aria-hidden="true"
                          />
                          <span
                            className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md font-mono text-xs font-black transition-colors ${
                              isActive
                                ? 'bg-violet-600 text-white shadow-sm'
                                : 'plt-toggle-idle border'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="truncate font-mono text-base font-black tracking-tight text-slate-100">
                            {row.codigo_muestra || `${activeWindowCelda || ''}-${letter}`}
                          </span>
                          {isActive && (
                            <span className="ml-auto shrink-0 rounded bg-violet-600 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                              Activa
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => requestDeleteRow(idx)}
                          title={
                            blank
                              ? 'Eliminar ensayo vacío'
                              : `Eliminar ${row.codigo_muestra || letter} (pide confirmación)`
                          }
                          aria-label={`Eliminar ${row.codigo_muestra || letter}`}
                          className="plt-btn-rose shrink-0 inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      {/* Cuerpo seleccionable: geometría arriba + tríada equilibrada (P / Is50 / UCS) + clasificación nativa */}
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => {
                          setSelectedIdx(idx);
                          setShowSpecimenOverride(false);
                        }}
                        className="flex flex-1 flex-col justify-between text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                      >
                        {/* Línea geométrica D×L×W̄ + validez L/W */}
                        <div className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono text-[10.5px] tabular-nums">
                          <span className="truncate text-slate-400" title="Espesor D × Longitud L × Ancho promedio W̄ (cm)">
                            <span className="mr-1 text-[9.5px] font-semibold">D·L·W̄</span>
                            <strong className="font-bold text-slate-100">{dimsLabel}</strong>
                            {dimsLabel !== '—' && <span className="ml-0.5 text-[9.5px] opacity-75">cm</span>}
                          </span>

                          <span
                            className={`shrink-0 inline-flex items-center gap-0.5 font-bold ${
                              hasValidity
                                ? isGeomValid
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-400'
                            }`}
                            title="Validez geométrica Longitud (L ≥ D) y Ancho (0.3W < D < W)"
                          >
                            {hasValidity ? (
                              isGeomValid ? (
                                <CheckCircle2 size={10} />
                              ) : (
                                <AlertTriangle size={10} />
                              )
                            ) : null}
                            <span>L/W:{hasValidity ? (isGeomValid ? 'SÍ' : 'NO') : '—'}</span>
                          </span>
                        </div>

                        {/* Tríada equilibrada P | Is(50) | UCS más protagonista y con igual peso visual */}
                        <div className="plt-sample-triad grid grid-cols-3 border-t font-mono tabular-nums">
                          <div className="px-2 py-2.5 text-center">
                            <span className="block text-[9.5px] font-bold tracking-wider text-slate-400">
                              <span className="uppercase">P</span> (kN)
                            </span>
                            <strong className="mt-0.5 block text-[15px] leading-tight font-black text-slate-100">
                              {typeof row.fuerza_p === 'number' ? row.fuerza_p : '—'}
                            </strong>
                          </div>
                          <div className="px-2 py-2.5 text-center">
                            <span className="block text-[9.5px] font-bold tracking-wider text-slate-400">
                              <span className="uppercase">Is50</span> (MPa)
                            </span>
                            <strong className="mt-0.5 block text-[15px] leading-tight font-black text-sky-600 dark:text-sky-300">
                              {typeof row.is_50 === 'number' ? row.is_50.toFixed(2) : '—'}
                            </strong>
                          </div>
                          <div className="px-2 py-2.5 text-center">
                            <span className="block text-[9.5px] font-bold tracking-wider text-slate-400">
                              <span className="uppercase">UCS</span> (MPa)
                            </span>
                            <strong className="mt-0.5 block text-[15px] leading-tight font-black text-amber-600 dark:text-amber-300">
                              {typeof row.ucs === 'number' ? row.ucs.toFixed(1) : '—'}
                            </strong>
                          </div>
                        </div>

                        {/* Pie de clasificación usando el mismo estilo de Dirección / Fractura que la sección inferior + ISRM */}
                        <div className="plt-sample-footer flex items-center justify-between gap-1.5 border-t px-2.5 py-1.5 text-[10px] font-mono">
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              className={`rounded border px-1.5 py-0.5 font-extrabold shadow-xs ${
                                rot === 'M'
                                  ? 'border-emerald-500 bg-emerald-600 text-white'
                                  : rot
                                  ? 'border-amber-500 bg-amber-600 text-white'
                                  : 'plt-toggle-idle'
                              }`}
                              title="Tipo de fractura"
                            >
                              {rot || '—'}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-bold shadow-xs ${
                                row.direccion_rotura
                                  ? 'border-sky-500 bg-sky-600 text-white'
                                  : 'plt-toggle-idle'
                              }`}
                              title="Dirección de rotura"
                            >
                              {row.direccion_rotura || '—'}
                            </span>
                          </div>

                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 font-black ${isrmBadge(
                              row.resistencia_isrm
                            )}`}
                            title="Índice de resistencia ISRM"
                          >
                            {row.resistencia_isrm || '—'}
                          </span>
                        </div>
                      </button>
                    </article>
                  );
                })}
                </div>
              </div>

            {/* Editor del Ensayo Activo (ancho completo sin diagrama lateral) */}
            {activeRow && (
              <div className="plt-section-card rounded-xl border p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800/80 pb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-violet-600 px-2.5 py-1 font-mono text-sm font-black tracking-tight text-white">
                      {activeRow.codigo_muestra || `${activeWindowCelda || ''}-${activeRow.muestra}`}
                    </span>
                    {activeRow.litologia_1 && (
                      <PltLithoBadge
                        code={activeRow.litologia_1}
                        proyecto={effectiveProject}
                        size="xs"
                      />
                    )}
                    {activeRow.litologia_2 && (
                      <PltLithoBadge
                        code={activeRow.litologia_2}
                        proyecto={effectiveProject}
                        fallbackCode={activeRow.litologia_1}
                        size="xs"
                      />
                    )}
                    {activeRow.litologia_3 &&
                      activeRow.litologia_3 !== 'NR' &&
                      activeRow.litologia_3 !== '-' && (
                        <PltLithoBadge
                          code={activeRow.litologia_3}
                          proyecto={effectiveProject}
                          fallbackCode={activeRow.litologia_2 || activeRow.litologia_1}
                          size="xs"
                        />
                      )}
                  </div>

                  <button
                    type="button"
                    onClick={() => requestDeleteRow(selectedIdx)}
                    className="plt-btn-rose inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Eliminar ensayo</span>
                  </button>
                </div>

                    {/* Sub-bloque 1: Dimensiones y Carga */}
                    <div className="plt-subblock-surface rounded-xl border p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                          Dimensiones y Fuerza de Rotura
                        </span>
                      </div>

                      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                            Muestra
                          </label>
                          <input
                            id="plt-interactive-muestra"
                            type="text"
                            aria-label="Muestra"
                            maxLength={8}
                            placeholder="A, B, C, D"
                            value={activeRow.muestra || ''}
                            onChange={(e) =>
                              updateRowAt(selectedIdx, {
                                muestra: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                              })
                            }
                            className={`${fieldCls} text-center font-mono font-bold`}
                          />
                        </div>

                        <PltNumericField
                          id="plt-interactive-espesor_d"
                          field="espesor_d"
                          label="Espesor D"
                          unit="cm"
                          value={activeRow.espesor_d}
                          min={0.01}
                          max={200}
                          step={0.1}
                          onCommit={(val) => updateRowAt(selectedIdx, { espesor_d: val })}
                        />

                        <PltNumericField
                          id="plt-interactive-longitud_l"
                          field="longitud_l"
                          label="Longitud L"
                          unit="cm"
                          value={activeRow.longitud_l}
                          min={0.01}
                          max={200}
                          step={0.1}
                          onCommit={(val) => updateRowAt(selectedIdx, { longitud_l: val })}
                        />

                        <PltNumericField
                          id="plt-interactive-ancho_w1"
                          field="ancho_w1"
                          label="Ancho W1"
                          unit="cm"
                          value={activeRow.ancho_w1}
                          min={0.01}
                          max={200}
                          step={0.1}
                          onCommit={(val) => updateRowAt(selectedIdx, { ancho_w1: val })}
                        />

                        <PltNumericField
                          id="plt-interactive-ancho_w2"
                          field="ancho_w2"
                          label="Ancho W2"
                          unit="cm"
                          value={activeRow.ancho_w2}
                          min={0.01}
                          max={200}
                          step={0.1}
                          onCommit={(val) => updateRowAt(selectedIdx, { ancho_w2: val })}
                        />

                        <PltNumericField
                          id="plt-interactive-fuerza_p"
                          field="fuerza_p"
                          label="Fuerza P"
                          unit="kN"
                          value={activeRow.fuerza_p}
                          min={0.01}
                          max={250}
                          step={0.25}
                          accent={
                            typeof activeRow.fuerza_p === 'number' && activeRow.fuerza_p > 60
                              ? 'amber'
                              : 'default'
                          }
                          warning={
                            typeof activeRow.fuerza_p === 'number' && activeRow.fuerza_p > 60
                              ? '> 60 kN · Documentar'
                              : typeof activeRow.fuerza_p === 'number' && activeRow.fuerza_p > 55
                              ? '> 55 kN precaución'
                              : null
                          }
                          onCommit={(val) => updateRowAt(selectedIdx, { fuerza_p: val })}
                        />
                      </div>
                    </div>

                    {/* Sub-bloque 2: Modos de Rotura separados en 2 paneles distintos como RunJointSection */}
                    <div className="grid gap-3 sm:grid-cols-2 items-stretch">
                      <div id="plt-interactive-direccion_rotura" tabIndex={-1} className="plt-subblock-surface rounded-xl border p-3 space-y-2 flex flex-col justify-between focus:outline-none">
                        <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400">
                          Dirección de Rotura
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {DIRECTION_OPTIONS.map((opt) => {
                            const active =
                              String(activeRow.direccion_rotura || '').toUpperCase() ===
                              opt.code.toUpperCase();
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                onClick={() =>
                                  updateRowAt(selectedIdx, {
                                    direccion_rotura: active ? '' : opt.code,
                                  })
                                }
                                className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-bold transition-all cursor-pointer ${
                                  active
                                    ? 'border-sky-500 bg-sky-600 text-white shadow-sm'
                                    : 'plt-toggle-idle'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div id="plt-interactive-tipo_fractura" tabIndex={-1} className="plt-subblock-surface rounded-xl border p-3 space-y-2 flex flex-col justify-between focus:outline-none">
                        <span className="block text-[11px] font-black uppercase tracking-widest text-slate-400">
                          Tipo de Fractura
                        </span>
                        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-1.5 sm:grid-cols-3">
                          {FRACTURE_OPTIONS.map((opt) => {
                            const active =
                              String(activeRow.tipo_fractura || '').toUpperCase() === opt.code;
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                onClick={() =>
                                  updateRowAt(selectedIdx, {
                                    tipo_fractura: active ? '' : opt.code,
                                  })
                                }
                                title={opt.hint}
                                className={`rounded-lg border px-2 py-1.5 text-center text-xs font-bold transition-all cursor-pointer ${
                                  active
                                    ? opt.code === 'M'
                                      ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                                      : 'border-amber-500 bg-amber-600 text-white shadow-sm'
                                    : 'plt-toggle-idle'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Sub-bloque 3: Resultados Calculados con Tooltips de Fórmula + Banner ISRM estilo Logueo */}
                    <div className="plt-subblock-surface rounded-xl border p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                          Resultados Calculados y Clasificación ISRM
                        </span>
                      </div>

                      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                            Ancho W̄
                          </span>
                          <FormulaTooltipTrigger
                            formulaId="plt_ancho_w"
                            params={{
                              w1: activeRow.ancho_w1 ?? '—',
                              w2: activeRow.ancho_w2 ?? '—',
                              val: typeof activeRow.ancho_w === 'number' ? activeRow.ancho_w.toFixed(2) : '—',
                            }}
                            position="top"
                            enabled={showFormulas}
                          >
                            <div
                              id="plt-interactive-ancho_w"
                              tabIndex={-1}
                              aria-readonly="true"
                              className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center gap-1 font-mono cursor-help focus:outline-none ${
                                typeof activeRow.ancho_w === 'number'
                                  ? 'plt-computed-slate'
                                  : 'plt-computed-neutral'
                              }`}
                            >
                              <span className="text-xs font-black tabular-nums">
                                {typeof activeRow.ancho_w === 'number' ? activeRow.ancho_w.toFixed(2) : '—'}
                              </span>
                              {typeof activeRow.ancho_w === 'number' && (
                                <span className="text-[10px] font-bold opacity-80 font-sans">cm</span>
                              )}
                            </div>
                          </FormulaTooltipTrigger>
                        </div>

                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                            Deq (cm)
                          </span>
                          <FormulaTooltipTrigger
                            formulaId="plt_diam_equiv"
                            params={{
                              d: activeRow.espesor_d ?? '—',
                              w: typeof activeRow.ancho_w === 'number' ? activeRow.ancho_w.toFixed(2) : '—',
                              val:
                                typeof activeRow.diametro_equivalente === 'number'
                                  ? activeRow.diametro_equivalente.toFixed(4)
                                  : '—',
                            }}
                            position="top"
                            enabled={showFormulas}
                          >
                            <div
                              id="plt-interactive-diametro_equivalente"
                              tabIndex={-1}
                              aria-readonly="true"
                              className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center font-mono cursor-help focus:outline-none ${
                                typeof activeRow.diametro_equivalente === 'number'
                                  ? 'plt-computed-cyan'
                                  : 'plt-computed-neutral'
                              }`}
                            >
                              <span className="text-xs font-black tabular-nums truncate">
                                {typeof activeRow.diametro_equivalente === 'number'
                                  ? activeRow.diametro_equivalente.toFixed(2)
                                  : '—'}
                              </span>
                            </div>
                          </FormulaTooltipTrigger>
                        </div>

                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                            Factor F
                          </span>
                          <FormulaTooltipTrigger
                            formulaId="plt_f_factor"
                            params={{
                              de:
                                typeof activeRow.diametro_equivalente === 'number'
                                  ? activeRow.diametro_equivalente
                                  : '—',
                              val: typeof activeRow.f === 'number' ? activeRow.f.toFixed(4) : '—',
                            }}
                            position="top"
                            enabled={showFormulas}
                          >
                            <div
                              id="plt-interactive-f"
                              tabIndex={-1}
                              aria-readonly="true"
                              className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center font-mono cursor-help focus:outline-none ${
                                typeof activeRow.f === 'number'
                                  ? 'plt-computed-cyan'
                                  : 'plt-computed-neutral'
                              }`}
                            >
                              <span className="text-xs font-black tabular-nums">
                                {typeof activeRow.f === 'number' ? activeRow.f.toFixed(3) : '—'}
                              </span>
                            </div>
                          </FormulaTooltipTrigger>
                        </div>

                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                            Is (MPa)
                          </span>
                          <FormulaTooltipTrigger
                            formulaId="plt_is_mpa"
                            params={{
                              p: activeRow.fuerza_p ?? '—',
                              de:
                                typeof activeRow.diametro_equivalente === 'number'
                                  ? activeRow.diametro_equivalente
                                  : '—',
                              val: typeof activeRow.is_mpa === 'number' ? activeRow.is_mpa.toFixed(4) : '—',
                            }}
                            position="top"
                            enabled={showFormulas}
                          >
                            <div
                              id="plt-interactive-is_mpa"
                              tabIndex={-1}
                              aria-readonly="true"
                              className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center font-mono cursor-help focus:outline-none ${
                                typeof activeRow.is_mpa === 'number'
                                  ? 'plt-computed-indigo'
                                  : 'plt-computed-neutral'
                              }`}
                            >
                              <span className="text-xs font-black tabular-nums">
                                {typeof activeRow.is_mpa === 'number' ? activeRow.is_mpa.toFixed(2) : '—'}
                              </span>
                            </div>
                          </FormulaTooltipTrigger>
                        </div>

                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                            Is(50) (MPa)
                          </span>
                          <FormulaTooltipTrigger
                            formulaId="plt_is50"
                            params={{
                              isVal: typeof activeRow.is_mpa === 'number' ? activeRow.is_mpa.toFixed(4) : '—',
                              f: typeof activeRow.f === 'number' ? activeRow.f.toFixed(4) : '—',
                              val: typeof activeRow.is_50 === 'number' ? activeRow.is_50.toFixed(4) : '—',
                            }}
                            position="top"
                            enabled={showFormulas}
                          >
                            <div
                              id="plt-interactive-is_50"
                              tabIndex={-1}
                              aria-readonly="true"
                              className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center font-mono cursor-help focus:outline-none ${
                                typeof activeRow.is_50 === 'number'
                                  ? 'plt-computed-slate'
                                  : 'plt-computed-neutral'
                              }`}
                            >
                              <span className="text-xs font-black tabular-nums">
                                {typeof activeRow.is_50 === 'number' ? activeRow.is_50.toFixed(2) : '—'}
                              </span>
                            </div>
                          </FormulaTooltipTrigger>
                        </div>

                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                            UCS (MPa)
                          </span>
                          <FormulaTooltipTrigger
                            formulaId="plt_ucs"
                            params={{
                              is50: typeof activeRow.is_50 === 'number' ? activeRow.is_50.toFixed(4) : '—',
                              k: activeRow.factor_conversion_k ?? '—',
                              val: typeof activeRow.ucs === 'number' ? activeRow.ucs.toFixed(2) : '—',
                            }}
                            position="top"
                            enabled={showFormulas}
                          >
                            <div
                              id="plt-interactive-ucs"
                              tabIndex={-1}
                              aria-readonly="true"
                              className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center font-mono cursor-help focus:outline-none ${
                                typeof activeRow.ucs === 'number'
                                  ? 'plt-computed-amber'
                                  : 'plt-computed-neutral'
                              }`}
                            >
                              <span className="text-sm font-black tabular-nums">
                                {typeof activeRow.ucs === 'number' ? activeRow.ucs.toFixed(1) : '—'}
                              </span>
                            </div>
                          </FormulaTooltipTrigger>
                        </div>
                      </div>

                      {activeIsrm && (
                        <FormulaTooltipTrigger
                          formulaId="plt_isrm"
                          params={{
                            ucs: typeof activeRow.ucs === 'number' ? activeRow.ucs : undefined,
                            val: activeIsrm.code || '—',
                          }}
                          position="top"
                          enabled={showFormulas}
                        >
                          <div
                            id="plt-interactive-resistencia_isrm"
                            tabIndex={-1}
                            aria-live="polite"
                            className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-3 flex items-center justify-between gap-2 transition-colors cursor-help focus:outline-none ${activeIsrm.surface}`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <activeIsrm.Icon size={15} className="shrink-0" aria-hidden="true" />
                              <span className="text-xs font-black truncate">
                                {activeIsrm.code
                                  ? `Clasificación ISRM · ${activeIsrm.code}${activeIsrm.denom ? `: ${activeIsrm.denom}` : ''}`
                                  : 'Clasificación ISRM: Completa dimensiones, fuerza P y factor K'}
                              </span>
                            </span>
                            {activeIsrm.code && (
                              <span className="shrink-0 font-mono text-[11px] font-black">
                                {typeof activeRow.ucs === 'number' ? `${activeRow.ucs.toFixed(1)} MPa` : ''}
                              </span>
                            )}
                          </div>
                        </FormulaTooltipTrigger>
                      )}
                    </div>

                    {/* Sub-bloque 4: Coordenadas WGS84 + Observaciones + Litología individual opcional */}
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-stretch">
                      <div className="plt-subblock-surface rounded-xl border p-3 space-y-2 lg:col-span-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Compass size={13} className="text-sky-500" />
                            <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                              Coordenadas WGS84 · Muestra {activeRow.muestra || getNextAlphabetLetter([], selectedIdx)}
                            </span>
                          </div>
                          {activeHeader && (
                            <button
                              type="button"
                              onClick={() => copyWindowCoordsToRow(selectedIdx)}
                              className="plt-btn-sky inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer"
                              title="Copiar coordenadas Este, Norte y Elevación de la ventana mapeada"
                            >
                              <Copy size={10} />
                              <span>Copiar de ventana</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <PltNumericField
                            id="plt-interactive-este"
                            field="este"
                            label="Este"
                            unit="m"
                            value={activeRow.este}
                            placeholder="Este (X)"
                            min={100000}
                            max={999999.9999}
                            onCommit={(val) => updateRowAt(selectedIdx, { este: val })}
                          />
                          <PltNumericField
                            id="plt-interactive-norte"
                            field="norte"
                            label="Norte"
                            unit="m"
                            value={activeRow.norte}
                            placeholder="Norte (Y)"
                            min={1000000}
                            max={9999999.9999}
                            onCommit={(val) => updateRowAt(selectedIdx, { norte: val })}
                          />
                          <PltNumericField
                            id="plt-interactive-elevacion"
                            field="elevacion"
                            label="Elevación"
                            unit="msnm"
                            value={activeRow.elevacion}
                            placeholder="Elevación"
                            min={1500}
                            max={6000}
                            onCommit={(val) => updateRowAt(selectedIdx, { elevacion: val })}
                          />
                        </div>
                      </div>

                      <div className="plt-subblock-surface rounded-xl border p-3 space-y-2 lg:col-span-7">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                            Observaciones del Ensayo
                          </label>
                          <button
                            type="button"
                            onClick={() => setShowSpecimenOverride((v) => !v)}
                            className="text-[11px] font-bold text-violet-600 hover:underline dark:text-violet-400 cursor-pointer"
                          >
                            {showSpecimenOverride
                              ? 'Ocultar litología individual'
                              : '¿Litología distinta en este ensayo?'}
                          </button>
                        </div>
                        <input
                          id="plt-interactive-observaciones"
                          type="text"
                          aria-label="Observaciones del ensayo"
                          maxLength={300}
                          placeholder="Notas específicas de rotura o carga (obligatorio si P > 60 kN)..."
                          value={activeRow.observaciones || ''}
                          onChange={(e) =>
                            updateRowAt(selectedIdx, { observaciones: e.target.value })
                          }
                          className={fieldCls}
                        />
                      </div>
                    </div>

                    {/* MISMO componente PltLithologySelector que Sección 2 (consistencia total) */}
                    {showSpecimenOverride && (
                      <div id="plt-interactive-lito-specimen" tabIndex={-1} className="plt-subblock-surface rounded-xl border p-3 focus:outline-none">
                        <PltLithologySelector
                          title={`Clasificación Litológica · Muestra ${activeRow.muestra || getNextAlphabetLetter([], selectedIdx)}`}
                          lito1={activeRow.litologia_1}
                          lito2={activeRow.litologia_2}
                          lito3={activeRow.litologia_3}
                          grupo={activeRow.tipo_litologico}
                          factorK={activeRow.factor_conversion_k}
                          proyecto={effectiveProject}
                          showFormulas={showFormulas}
                          factorKInputId="plt-interactive-factor_conversion_k"
                          onChangeField={(k, v) => updateRowAt(selectedIdx, { [k]: v })}
                        />
                      </div>
                    )}
              </div>
            )}
          </div>
          )}
        </div>
      </section>

      {/* ================================================================
          MATRIZ DE ESPECÍMENES ESTILO ENSAYOS ESPECIALES
          (Importar CSV/XLSX + Exportar Excel + + Agregar ensayo + Tabla limpia + Pills resumen)
          ================================================================ */}
      {computedRows.length > 0 && (
        <section
          aria-label="Tabla de registro del lote de muestras"
          className="plt-section-card rounded-2xl border p-4 sm:p-5 space-y-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800/80 pb-3">
            <div className="flex items-center gap-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Tabla de registro del lote de muestras
              </h4>
              <span className="rounded-md border border-navy-800 bg-navy-900/50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-400">
                {computedRows.length} {computedRows.length === 1 ? 'ensayo' : 'ensayos'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenImport}
                className="plt-btn-teal inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer"
              >
                <Upload size={13} aria-hidden="true" />
                <span>Importar CSV / XLSX</span>
              </button>
              <button
                type="button"
                onClick={onExportExcel}
                disabled={computedRows.length === 0}
                className="plt-btn-emerald inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Download size={13} aria-hidden="true" />
                <span>Exportar Excel</span>
              </button>
              <button
                type="button"
                onClick={handleRequestAddSingle}
                disabled={!activeWindowCelda}
                className="plt-btn-violet inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold shadow-sm transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Plus size={13} aria-hidden="true" />
                <span>Agregar ensayo</span>
              </button>
            </div>
          </div>

          <div className="plt-table-shell overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="plt-table-head text-xs font-bold">
                <tr>
                  <th className="w-16 px-2 py-2.5 text-center">Muestra</th>
                  <th className="w-24 px-2 py-2.5 text-center">Código</th>
                  <th className="w-20 px-1.5 py-2.5 text-center">D (cm)</th>
                  <th className="w-20 px-1.5 py-2.5 text-center">L (cm)</th>
                  <th className="w-20 px-1.5 py-2.5 text-center">W1 (cm)</th>
                  <th className="w-20 px-1.5 py-2.5 text-center">W2 (cm)</th>
                  <th className="w-20 px-1.5 py-2.5 text-center">P (kN)</th>
                  <th className="w-24 px-1.5 py-2.5 text-center">Dirección</th>
                  <th className="w-24 px-1.5 py-2.5 text-center">Fractura</th>
                  <th className="w-16 px-2 py-2.5 text-center">Is(50)</th>
                  <th className="w-16 px-2 py-2.5 text-center">UCS</th>
                  <th className="w-14 px-2 py-2.5 text-center">ISRM</th>
                  <th className="w-14 px-2 py-2.5 text-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                {computedRows.map((row, idx) => {
                  const isSel = idx === selectedIdx;
                  const letter = row.muestra || getNextAlphabetLetter([], idx);
                  return (
                    <tr
                      key={row.id ?? idx}
                      onClick={() => setSelectedIdx(idx)}
                      className={`plt-table-row border-t cursor-pointer transition-colors ${
                        isSel ? 'plt-table-row-selected' : ''
                      }`}
                    >
                      <td className="px-2 py-1.5">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-black ${
                            isSel ? 'bg-violet-600 text-white' : 'plt-toggle-idle border'
                          }`}
                        >
                          {letter}
                        </span>
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          readOnly
                          aria-label={`Código muestra fila ${idx + 1}`}
                          value={row.codigo_muestra || `${activeWindowCelda || ''}-${letter}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIdx(idx);
                          }}
                          className="plt-input-surface w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs font-bold focus-visible:ring-2 focus-visible:ring-sky-500 focus:outline-none"
                        />
                      </td>
                      {(['espesor_d', 'longitud_l', 'ancho_w1', 'ancho_w2', 'fuerza_p'] as const).map(
                        (k) => {
                          const lim = getPltFieldLimits(k);
                          return (
                            <td key={k} className="px-1.5 py-1.5">
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label={`${k} fila ${idx + 1}`}
                                placeholder="—"
                                value={row[k] ?? ''}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedIdx(idx);
                                }}
                                onChange={(e) => {
                                  const s = sanitizePltDecimal(
                                    e.target.value,
                                    lim.intDigits,
                                    lim.decDigits
                                  );
                                  if (!s) {
                                    updateRowAt(idx, { [k]: null });
                                  } else if (!s.endsWith('.')) {
                                    const n = Number(s);
                                    updateRowAt(idx, { [k]: Number.isFinite(n) ? n : s });
                                  } else {
                                    updateRowAt(idx, { [k]: s });
                                  }
                                }}
                                onBlur={(e) => {
                                  const clean = String(e.target.value || '')
                                    .trim()
                                    .replace(',', '.');
                                  if (!clean) {
                                    updateRowAt(idx, { [k]: null });
                                    return;
                                  }
                                  const n = Number(clean);
                                  updateRowAt(idx, {
                                    [k]: Number.isFinite(n)
                                      ? Number(n.toFixed(lim.decDigits))
                                      : null,
                                  });
                                }}
                                className="plt-input-surface w-full rounded-lg border px-2.5 py-1.5 text-right font-mono text-xs font-semibold tabular-nums focus:outline-none focus:ring-1 focus:ring-sky-500/50"
                              />
                            </td>
                          );
                        }
                      )}
                      <td className="px-1.5 py-1.5">
                        <select
                          aria-label={`Dirección fila ${idx + 1}`}
                          value={row.direccion_rotura || ''}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIdx(idx);
                          }}
                          onChange={(e) =>
                            updateRowAt(idx, { direccion_rotura: e.target.value })
                          }
                          className="plt-input-surface w-full rounded-lg border px-2 py-1.5 font-mono text-xs font-bold focus:outline-none focus:ring-1 focus:ring-sky-500/50"
                        >
                          <option value="" className="bg-navy-950 text-slate-400">—</option>
                          {DIRECTION_OPTIONS.map((d) => (
                            <option key={d.code} value={d.code} className="bg-navy-950 text-slate-100">
                              {d.code}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1.5 py-1.5">
                        <select
                          aria-label={`Fractura fila ${idx + 1}`}
                          value={row.tipo_fractura || ''}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIdx(idx);
                          }}
                          onChange={(e) => updateRowAt(idx, { tipo_fractura: e.target.value })}
                          className="plt-input-surface w-full rounded-lg border px-2 py-1.5 font-mono text-xs font-extrabold focus:outline-none focus:ring-1 focus:ring-sky-500/50"
                        >
                          <option value="" className="bg-navy-950 text-slate-400">—</option>
                          {FRACTURE_OPTIONS.map((f) => (
                            <option key={f.code} value={f.code} className="bg-navy-950 text-slate-100">
                              {f.code}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono font-bold text-sky-600 dark:text-sky-300 tabular-nums">
                        <FormulaTooltipTrigger
                          formulaId="plt_is50"
                          params={{
                            isVal: typeof row.is_mpa === 'number' ? row.is_mpa.toFixed(4) : '—',
                            f: typeof row.f === 'number' ? row.f.toFixed(4) : '—',
                            val: typeof row.is_50 === 'number' ? row.is_50.toFixed(4) : '—',
                          }}
                          position="top"
                          enabled={showFormulas}
                          className="cursor-help"
                        >
                          {typeof row.is_50 === 'number' ? row.is_50.toFixed(2) : '—'}
                        </FormulaTooltipTrigger>
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono font-black text-amber-600 dark:text-amber-300 tabular-nums">
                        <FormulaTooltipTrigger
                          formulaId="plt_ucs"
                          params={{
                            is50: typeof row.is_50 === 'number' ? row.is_50.toFixed(4) : '—',
                            k: row.factor_conversion_k ?? '—',
                            val: typeof row.ucs === 'number' ? row.ucs.toFixed(2) : '—',
                          }}
                          position="top"
                          enabled={showFormulas}
                          className="cursor-help"
                        >
                          {typeof row.ucs === 'number' ? row.ucs.toFixed(1) : '—'}
                        </FormulaTooltipTrigger>
                      </td>
                      <td className="px-2.5 py-1.5 text-center">
                        <FormulaTooltipTrigger
                          formulaId="plt_isrm"
                          params={{
                            ucs: typeof row.ucs === 'number' ? row.ucs : undefined,
                            val: row.resistencia_isrm || '—',
                          }}
                          position="top"
                          enabled={showFormulas}
                          className="cursor-help"
                        >
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-black ${isrmBadge(
                              row.resistencia_isrm
                            )}`}
                          >
                            {row.resistencia_isrm || '—'}
                          </span>
                        </FormulaTooltipTrigger>
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            requestDeleteRow(idx);
                          }}
                          title="Eliminar ensayo"
                          aria-label={`Eliminar fila ${row.codigo_muestra || letter}`}
                          className="plt-btn-rose inline-flex items-center justify-center rounded-md border p-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal de Confirmación al cambiar a Vista Tabla (idéntico a Logueo LggInteractiveStation) */}
      {switchTableModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plt-switch-table-title"
            className="fixed inset-0 view-modal z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs text-left"
            onClick={() => setSwitchTableModalOpen(false)}
          >
            <div
              className="plt-modal-in w-full max-w-md rounded-2xl border border-navy-800 bg-navy-950 p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 shrink-0">
                    <Table2 size={20} />
                  </span>
                  <div>
                    <h3 id="plt-switch-table-title" className="text-sm font-black text-slate-100">
                      ¿Cambiar a Vista Tabla?
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Modo hoja de cálculo y Análisis QA/QC
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSwitchTableModalOpen(false)}
                  aria-label="Cerrar confirmación"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-navy-800/70 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-start gap-2.5 text-xs text-emerald-400">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <p className="font-semibold leading-relaxed">
                  Todos los cambios realizados en los ensayos PLT se mantendrán intactos; no perderás ninguna edición al cambiar de vista.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSwitchTableModalOpen(false)}
                  className="plt-toggle-idle h-9 px-4 rounded-lg border text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSwitchTableModalOpen(false);
                    onSwitchToTable('tabla');
                  }}
                  className="plt-btn-amber inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border-2 text-xs font-black transition-colors cursor-pointer"
                >
                  <Table2 size={14} />
                  <span>Sí, cambiar a Vista Tabla</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Modal de Confirmación al superar las 4 muestras estándar A-D */}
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
                      Celda {activeWindowCelda || 'actual'} ({computedRows.length} registradas)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExtraAssayModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-navy-800 hover:text-slate-100"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <p className="text-slate-300 leading-relaxed">
                  Los ensayos PLT por celda normalmente deben ser <strong>4 muestras (A, B, C y D)</strong>. Ya existen{' '}
                  <strong>{computedRows.length}</strong> muestras registradas. ¿Realmente deseas agregar una muestra adicional{' '}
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

      {/* Modal de Confirmación de Eliminación (solo si el ensayo tiene datos) */}
      {deleteCandidateRow &&
        deleteCandidateIdx !== null &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar eliminación de ensayo PLT"
            onClick={() => setDeleteCandidateIdx(null)}
            className="fixed inset-0 view-modal z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-md animate-fade-in text-left"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="glass-panel w-full max-w-md overflow-hidden rounded-2xl border border-rose-500/35 bg-navy-950 text-slate-100 shadow-2xl"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 via-red-500 to-rose-700" />
              <div className="flex items-center justify-between border-b border-navy-800 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-500">
                    <Trash2 size={16} />
                  </span>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-100">
                      Eliminar ensayo PLT
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Este registro contiene datos ingresados
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteCandidateIdx(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-navy-800 hover:text-slate-100"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <p className="text-slate-300 leading-relaxed">
                  ¿Deseas quitar el ensayo{' '}
                  <strong className="font-mono text-slate-100">
                    {deleteCandidateRow.codigo_muestra ||
                      deleteCandidateRow.muestra ||
                      `#${deleteCandidateIdx + 1}`}
                  </strong>{' '}
                  del lote de la celda{' '}
                  <strong className="font-mono">{activeWindowCelda || '—'}</strong>?
                </p>

                <div className="grid grid-cols-3 gap-2 rounded-xl border border-navy-800 bg-navy-900/45 p-3 font-mono text-[11px]">
                  <div>
                    <span className="block text-[10px] text-slate-400">Fuerza P</span>
                    <strong className="text-slate-100">
                      {typeof deleteCandidateRow.fuerza_p === 'number'
                        ? `${deleteCandidateRow.fuerza_p} kN`
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">UCS</span>
                    <strong className="text-amber-500">
                      {typeof deleteCandidateRow.ucs === 'number'
                        ? `${deleteCandidateRow.ucs.toFixed(1)} MPa`
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">Rotura</span>
                    <strong className="text-slate-100">
                      {deleteCandidateRow.tipo_fractura || '—'}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDeleteCandidateIdx(null)}
                    className="rounded-lg border border-navy-700/70 bg-navy-900/40 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-navy-800"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => executeDeleteRowAt(deleteCandidateIdx)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-500"
                  >
                    <Trash2 size={13} />
                    <span>Sí, eliminar</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
