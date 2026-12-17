import { Check, Copy, Trash2, X } from 'lucide-react';
import type { GridColumn } from '../../components/Common/BaseEditableGrid';
import { GRID_HEADER_TONE, getLithologyCellStyle } from '../../components/Common/grid/gridTheme';
import { FormulaTooltipTrigger } from '../../components/Common/FormulaTooltip';
import {
  CAT_DIRECCION_ROTURA,
  CAT_TIPO_FRACTURA,
  formatPltCodigoMuestra,
  getLito2Options,
  getLito3Options,
} from '../../utils/geomecColumns';
import { LITHOLOGY_CLASSIFICATION } from '../../utils/catalogData';
import { CAMPANA_YEAR_OPTIONS } from '../../utils/campaniasCatalog';
import { ISRM_PALETTE } from './pltApi';

export interface PltEnrichedRow {
  row: Record<string, any>;
  originalIndex: number;
}

const getLito1Options = () =>
  Array.from(new Set(LITHOLOGY_CLASSIFICATION.map((item) => item.unidad))).sort();

interface PltTableColumnBuilderProps {
  darkMode: boolean;
  proyecto?: string;
  duplicateRowBelow: (originalIndex: number) => void;
  deleteRow: (originalIndex: number) => void;
}

export function getPltTableColumns({
  darkMode,
  proyecto,
  duplicateRowBelow,
  deleteRow,
}: PltTableColumnBuilderProps): GridColumn<PltEnrichedRow>[] {
  const isDark = darkMode;
  const stickyHeader = GRID_HEADER_TONE.sticky;
  const neutralHeader = GRID_HEADER_TONE.neutral;
  const indigoHeader = GRID_HEADER_TONE.indigo;
  const blueHeader = GRID_HEADER_TONE.blue;
  const purpleHeader = GRID_HEADER_TONE.purple;
  const amberHeader = GRID_HEADER_TONE.amber;
  const emeraldHeader = GRID_HEADER_TONE.emerald;

  return [
    {
      key: 'row_num',
      label: '#',
      width: 'w-12',
      type: 'readonly',
      isSticky: true,
      headerBgClass: stickyHeader,
      renderCell: (entry) => (
        <div className="text-center font-mono font-bold text-slate-400 py-1.5">
          {entry.originalIndex + 1}
        </div>
      ),
    },
    {
      key: 'celda_mapeo',
      label: 'Celda',
      width: 'w-24',
      type: 'text',
      isSticky: true,
      headerBgClass: stickyHeader,
      numericSpec: { kind: 'text', uppercase: true, max_length: 20 },
      getValue: (entry) => entry.row.celda_mapeo ?? '',
      formatCommitValue: (raw) => raw.trim().toUpperCase(),
      getDisplayValue: (entry) => (
        <span className="font-mono font-bold text-slate-100">{entry.row.celda_mapeo || '—'}</span>
      ),
    },
    {
      key: 'muestra',
      label: 'Muestra',
      width: 'w-20',
      type: 'select',
      options: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
      isSticky: true,
      headerBgClass: stickyHeader,
      getValue: (entry) => entry.row.muestra ?? '',
      formatCommitValue: (raw) => raw.trim().toUpperCase(),
      getDisplayValue: (entry) => (
        <span className="font-mono font-black text-slate-100">{entry.row.muestra || '—'}</span>
      ),
    },
    {
      key: 'codigo_muestra',
      label: 'Código Muestra',
      width: 'w-28',
      type: 'readonly',
      isSticky: true,
      headerBgClass: stickyHeader,
      renderCell: (entry) => {
        const code =
          entry.row.codigo_muestra ||
          formatPltCodigoMuestra(entry.row.celda_mapeo, entry.row.muestra, {
            proyecto: entry.row.proyecto || proyecto,
          });
        return (
          <div className="text-center font-mono font-bold text-violet-600 dark:text-violet-300 truncate px-1 py-1.5">
            {code || '—'}
          </div>
        );
      },
    },
    {
      key: 'campana',
      label: 'Campaña',
      width: 'w-24',
      type: 'select',
      headerBgClass: neutralHeader,
      getValue: (entry) => (entry.row.campana ?? '') === '' ? '' : String(entry.row.campana),
      getOptions: (entry) => {
        const base = [...CAMPANA_YEAR_OPTIONS];
        const cur = entry.row?.campana !== null && entry.row?.campana !== undefined ? String(entry.row.campana).trim() : '';
        if (cur && !base.includes(cur)) base.unshift(cur);
        return base;
      },
      formatCommitValue: (raw) => (raw ? Number(raw) : null),
    },
    {
      key: 'fecha_ensayo',
      label: 'Fecha Ensayo',
      width: 'w-28',
      type: 'date',
      headerBgClass: neutralHeader,
      getValue: (entry) => entry.row.fecha_ensayo ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono text-slate-200">{entry.row.fecha_ensayo || '—'}</span>
      ),
    },
    {
      key: 'ejecutado_por',
      label: 'Ejecutado Por',
      width: 'w-28',
      type: 'text',
      headerBgClass: neutralHeader,
      numericSpec: { kind: 'text', uppercase: true, max_length: 30 },
      getValue: (entry) => entry.row.ejecutado_por ?? '',
      formatCommitValue: (raw) => raw.trim().toUpperCase(),
    },
    {
      key: 'tipo_ensayo',
      label: 'Tipo',
      width: 'w-16',
      type: 'select',
      options: ['i'],
      headerBgClass: neutralHeader,
      getValue: (entry) => entry.row.tipo_ensayo ?? '',
    },
    {
      key: 'nivel',
      label: 'Nivel',
      width: 'w-24',
      type: 'number',
      step: '0.01',
      min: 0.01,
      max: 4999,
      headerBgClass: indigoHeader,
      getValue: (entry) => entry.row.nivel ?? '',
    },
    {
      key: 'litologia_1',
      label: 'Lito 1',
      width: 'w-24',
      type: 'select',
      headerBgClass: purpleHeader,
      getValue: (entry) => entry.row.litologia_1 ?? '',
      getOptions: () => getLito1Options(),
      getCellStyle: (entry) =>
        getLithologyCellStyle(entry.row.litologia_1, isDark, {
          nullable: true,
          proyecto: entry.row.proyecto || proyecto,
        }),
      getDisplayValue: (entry) => (
        <span className="font-bold">{entry.row.litologia_1 || '—'}</span>
      ),
    },
    {
      key: 'litologia_2',
      label: 'Lito 2',
      width: 'w-24',
      type: 'select',
      headerBgClass: purpleHeader,
      getValue: (entry) => entry.row.litologia_2 ?? '',
      getOptions: (entry) => getLito2Options(entry.row.litologia_1),
      getCellStyle: (entry) =>
        getLithologyCellStyle(entry.row.litologia_2, isDark, {
          nullable: true,
          treatDashAsEmpty: true,
          proyecto: entry.row.proyecto || proyecto,
        }),
      getDisplayValue: (entry) => (
        <span className="font-bold">{entry.row.litologia_2 || '—'}</span>
      ),
    },
    {
      key: 'litologia_3',
      label: 'Lito 3',
      width: 'w-28',
      type: 'select',
      headerBgClass: purpleHeader,
      getValue: (entry) => entry.row.litologia_3 ?? '',
      getOptions: (entry) => getLito3Options(entry.row.litologia_1, entry.row.litologia_2),
      getCellStyle: (entry) =>
        getLithologyCellStyle(entry.row.litologia_3, isDark, {
          nullable: true,
          treatDashAsEmpty: true,
          proyecto: entry.row.proyecto || proyecto,
        }),
      getDisplayValue: (entry) => (
        <span className="font-bold">{entry.row.litologia_3 || '—'}</span>
      ),
    },
    {
      key: 'tipo_litologico',
      label: 'Tipo Litológico',
      width: 'w-32',
      type: 'readonly',
      headerBgClass: purpleHeader,
      getCellStyle: (entry) =>
        getLithologyCellStyle(entry.row.tipo_litologico, isDark, {
          nullable: true,
          proyecto: entry.row.proyecto || proyecto,
        }),
      renderCell: (entry) => (
        <div className="text-center font-bold truncate px-1 py-1.5">
          {entry.row.tipo_litologico || '—'}
        </div>
      ),
    },
    {
      key: 'este',
      label: 'Este (m)',
      width: 'w-28',
      type: 'number',
      step: '0.0001',
      min: 0.01,
      headerBgClass: blueHeader,
      getValue: (entry) => entry.row.este ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono">{entry.row.este ?? '—'}</span>
      ),
    },
    {
      key: 'norte',
      label: 'Norte (m)',
      width: 'w-28',
      type: 'number',
      step: '0.0001',
      min: 0.01,
      headerBgClass: blueHeader,
      getValue: (entry) => entry.row.norte ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono">{entry.row.norte ?? '—'}</span>
      ),
    },
    {
      key: 'elevacion',
      label: 'Elevación (msnm)',
      width: 'w-28',
      type: 'number',
      step: '0.001',
      headerBgClass: blueHeader,
      getValue: (entry) => entry.row.elevacion ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono">{entry.row.elevacion ?? '—'}</span>
      ),
    },
    {
      key: 'espesor_d',
      label: 'Espesor D (cm)',
      width: 'w-24',
      type: 'number',
      step: '0.01',
      min: 0.01,
      max: 200,
      headerBgClass: purpleHeader,
      getValue: (entry) => entry.row.espesor_d ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono">{entry.row.espesor_d ?? '—'}</span>
      ),
    },
    {
      key: 'longitud_l',
      label: 'Longitud L (cm)',
      width: 'w-24',
      type: 'number',
      step: '0.01',
      min: 0.01,
      max: 200,
      headerBgClass: purpleHeader,
      getValue: (entry) => entry.row.longitud_l ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono">{entry.row.longitud_l ?? '—'}</span>
      ),
    },
    {
      key: 'ancho_w1',
      label: 'Ancho W1 (cm)',
      width: 'w-24',
      type: 'number',
      step: '0.01',
      min: 0.01,
      max: 200,
      headerBgClass: purpleHeader,
      getValue: (entry) => entry.row.ancho_w1 ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono">{entry.row.ancho_w1 ?? '—'}</span>
      ),
    },
    {
      key: 'ancho_w2',
      label: 'Ancho W2 (cm)',
      width: 'w-24',
      type: 'number',
      step: '0.01',
      min: 0.01,
      max: 200,
      headerBgClass: purpleHeader,
      getValue: (entry) => entry.row.ancho_w2 ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono">{entry.row.ancho_w2 ?? '—'}</span>
      ),
    },
    {
      key: 'ancho_w',
      label: 'Ancho W (cm)',
      width: 'w-24',
      type: 'readonly',
      headerBgClass: purpleHeader,
      renderCell: (entry) => (
        <FormulaTooltipTrigger
          formulaId="plt_ancho_w"
          params={{ w1: entry.row.ancho_w1, w2: entry.row.ancho_w2, val: entry.row.ancho_w }}
          position="bottom"
        >
          <div className="text-center font-mono font-semibold text-slate-300 py-1.5">
            {entry.row.ancho_w ?? '—'}
          </div>
        </FormulaTooltipTrigger>
      ),
    },
    {
      key: 'muestra_valida_longitud',
      label: 'Válida Long.',
      width: 'w-24',
      type: 'readonly',
      headerBgClass: purpleHeader,
      renderCell: (entry) => {
        const val = entry.row.muestra_valida_longitud;
        const ok = val === 'SÍ' || val === 'SI';
        return (
          <FormulaTooltipTrigger
            formulaId="plt_valida_long"
            params={{ l: entry.row.longitud_l, d: entry.row.espesor_d, val }}
            position="bottom"
          >
            <div className="flex justify-center items-center py-1">
              {val ? (
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-black border ${
                    ok
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-400'
                  }`}
                >
                  {ok ? <Check size={10} /> : <X size={10} />}
                  {val}
                </span>
              ) : (
                <span className="text-slate-500">—</span>
              )}
            </div>
          </FormulaTooltipTrigger>
        );
      },
    },
    {
      key: 'muestra_valida_ancho',
      label: 'Válida Ancho',
      width: 'w-24',
      type: 'readonly',
      headerBgClass: purpleHeader,
      renderCell: (entry) => {
        const val = entry.row.muestra_valida_ancho;
        const ok = val === 'SÍ' || val === 'SI';
        return (
          <FormulaTooltipTrigger
            formulaId="plt_valida_ancho"
            params={{ d: entry.row.espesor_d, w: entry.row.ancho_w, val }}
            position="bottom"
          >
            <div className="flex justify-center items-center py-1">
              {val ? (
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-black border ${
                    ok
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
                      : 'bg-rose-500/10 border-rose-500/35 text-rose-400'
                  }`}
                >
                  {ok ? <Check size={10} /> : <X size={10} />}
                  {val}
                </span>
              ) : (
                <span className="text-slate-500">—</span>
              )}
            </div>
          </FormulaTooltipTrigger>
        );
      },
    },
    {
      key: 'fuerza_p',
      label: 'Fuerza P (kN)',
      width: 'w-24',
      type: 'number',
      step: '0.001',
      min: 0.01,
      max: 250,
      headerBgClass: amberHeader,
      getValue: (entry) => entry.row.fuerza_p ?? '',
      getDisplayValue: (entry) => {
        const p = Number(entry.row.fuerza_p);
        const cls =
          Number.isFinite(p) && p > 60
            ? 'text-rose-400 font-black'
            : Number.isFinite(p) && p > 55
            ? 'text-amber-400 font-black'
            : 'text-rose-500 dark:text-rose-300 font-bold';
        return <span className={`font-mono ${cls}`}>{entry.row.fuerza_p ?? '—'}</span>;
      },
    },
    {
      key: 'direccion_rotura',
      label: 'Dir. Rotura',
      width: 'w-24',
      type: 'select',
      options: CAT_DIRECCION_ROTURA,
      headerBgClass: amberHeader,
      getValue: (entry) => entry.row.direccion_rotura ?? '',
    },
    {
      key: 'tipo_fractura',
      label: 'Tipo Fractura',
      width: 'w-24',
      type: 'select',
      options: CAT_TIPO_FRACTURA,
      headerBgClass: amberHeader,
      getValue: (entry) => entry.row.tipo_fractura ?? '',
      getDisplayValue: (entry) => {
        const rot = String(entry.row.tipo_fractura || '').toUpperCase();
        if (!rot) return <span className="text-slate-500">—</span>;
        const cls =
          rot === 'M'
            ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
            : rot === 'E'
            ? 'bg-amber-500/10 border-amber-500/35 text-amber-400'
            : 'bg-violet-500/10 border-violet-500/35 text-violet-400';
        return (
          <span className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-black ${cls}`}>
            {rot}
          </span>
        );
      },
    },
    {
      key: 'diametro_equivalente',
      label: 'De (cm)',
      width: 'w-24',
      type: 'readonly',
      headerBgClass: blueHeader,
      renderCell: (entry) => (
        <FormulaTooltipTrigger
          formulaId="plt_diam_equiv"
          params={{ d: entry.row.espesor_d, w: entry.row.ancho_w, val: entry.row.diametro_equivalente }}
          position="bottom"
        >
          <div className="text-center font-mono text-slate-300 py-1.5">
            {entry.row.diametro_equivalente ?? '—'}
          </div>
        </FormulaTooltipTrigger>
      ),
    },
    {
      key: 'f',
      label: 'Factor F',
      width: 'w-24',
      type: 'readonly',
      headerBgClass: blueHeader,
      renderCell: (entry) => (
        <FormulaTooltipTrigger
          formulaId="plt_f_factor"
          params={{ de: entry.row.diametro_equivalente, val: entry.row.f }}
          position="bottom"
        >
          <div className="text-center font-mono text-slate-300 py-1.5">
            {entry.row.f ?? '—'}
          </div>
        </FormulaTooltipTrigger>
      ),
    },
    {
      key: 'is_mpa',
      label: 'Is (MPa)',
      width: 'w-24',
      type: 'readonly',
      headerBgClass: blueHeader,
      renderCell: (entry) => (
        <FormulaTooltipTrigger
          formulaId="plt_is_mpa"
          params={{ p: entry.row.fuerza_p, de: entry.row.diametro_equivalente, val: entry.row.is_mpa }}
          position="bottom"
        >
          <div className="text-center font-mono text-slate-200 py-1.5 font-semibold">
            {entry.row.is_mpa ?? '—'}
          </div>
        </FormulaTooltipTrigger>
      ),
    },
    {
      key: 'is_50',
      label: 'Is(50) (MPa)',
      width: 'w-28',
      type: 'readonly',
      headerBgClass: blueHeader,
      renderCell: (entry) => (
        <FormulaTooltipTrigger
          formulaId="plt_is50"
          params={{ isVal: entry.row.is_mpa, f: entry.row.f, val: entry.row.is_50 }}
          position="bottom"
        >
          <div className="text-center font-mono font-bold text-sky-400 py-1.5">
            {entry.row.is_50 ?? '—'}
          </div>
        </FormulaTooltipTrigger>
      ),
    },
    {
      key: 'factor_conversion_k',
      label: 'Factor K',
      width: 'w-24',
      type: 'number',
      step: '0.01',
      min: 5,
      max: 30,
      headerBgClass: emeraldHeader,
      getValue: (entry) => entry.row.factor_conversion_k ?? '',
      getDisplayValue: (entry) => (
        <span className="font-mono font-bold text-amber-500 dark:text-amber-300">
          {entry.row.factor_conversion_k ?? '—'}
        </span>
      ),
    },
    {
      key: 'ucs',
      label: 'UCS (MPa)',
      width: 'w-24',
      type: 'readonly',
      headerBgClass: emeraldHeader,
      renderCell: (entry) => (
        <FormulaTooltipTrigger
          formulaId="plt_ucs"
          params={{ is50: entry.row.is_50, k: entry.row.factor_conversion_k, val: entry.row.ucs }}
          position="bottom"
        >
          <div className="text-center font-mono font-black text-emerald-400 py-1.5">
            {typeof entry.row.ucs === 'number' ? entry.row.ucs.toFixed(2) : entry.row.ucs ?? '—'}
          </div>
        </FormulaTooltipTrigger>
      ),
    },
    {
      key: 'resistencia_isrm',
      label: 'ISRM',
      width: 'w-24',
      type: 'readonly',
      headerBgClass: emeraldHeader,
      renderCell: (entry) => {
        const val = entry.row.resistencia_isrm;
        const pal = ISRM_PALETTE[String(val || 'Sin clase')] || ISRM_PALETTE['Sin clase'];
        return (
          <FormulaTooltipTrigger
            formulaId="plt_isrm"
            params={{ ucs: entry.row.ucs, val }}
            position="bottom"
          >
            <div className="flex justify-center items-center py-1">
              {val ? (
                <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-black ${pal.badge}`}>
                  {val}
                </span>
              ) : (
                <span className="text-slate-500">—</span>
              )}
            </div>
          </FormulaTooltipTrigger>
        );
      },
    },
    {
      key: 'sector_geotecnico',
      label: 'Sector Geot.',
      width: 'w-28',
      type: 'text',
      headerBgClass: neutralHeader,
      getValue: (entry) => entry.row.sector_geotecnico ?? '',
    },
    {
      key: 'zona_mapeo',
      label: 'Zona Mapeo',
      width: 'w-32',
      type: 'text',
      headerBgClass: neutralHeader,
      getValue: (entry) => entry.row.zona_mapeo ?? '',
    },
    {
      key: 'observaciones',
      label: 'Observaciones',
      width: 'w-52',
      type: 'text',
      headerBgClass: neutralHeader,
      numericSpec: { kind: 'text', max_length: 300 },
      getValue: (entry) => entry.row.observaciones ?? '',
    },
    {
      key: 'accion',
      label: 'Acciones',
      width: 'w-20',
      type: 'readonly',
      isStickyRight: true,
      headerBgClass: stickyHeader,
      renderCell: (entry, _idx, isSelected) => {
        if (!isSelected) {
          return null;
        }
        return (
          <div className="flex justify-center items-center gap-1.5 h-full px-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                duplicateRowBelow(entry.originalIndex);
              }}
              className="p-1.5 rounded-lg bg-violet-500/10 border border-violet-500/30 text-violet-400 hover:bg-violet-500/20 hover:text-violet-300 transition-all duration-150 active:scale-90 flex items-center justify-center shadow-sm cursor-pointer"
              title="Duplicar este ensayo abajo"
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                deleteRow(entry.originalIndex);
              }}
              className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-all duration-150 active:scale-90 flex items-center justify-center shadow-sm cursor-pointer"
              title="Eliminar este ensayo"
            >
              <Trash2 size={13} />
            </button>
          </div>
        );
      },
    },
  ];
}
