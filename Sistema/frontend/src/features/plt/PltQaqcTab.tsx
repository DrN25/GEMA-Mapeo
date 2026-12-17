import { useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle,
  Compass,
  FileWarning,
  Layers,
  MapPin,
  Pickaxe,
  PieChart,
  Ruler,
  Scale,
  Tag,
  TrendingUp,
} from 'lucide-react';
import type { QaQcAlert } from '../../types/validation';
import { QaqcAlertFilterBar } from '../../components/Common/QaqcAlertFilterBar';
import { normalizeSeverityKey, type QaqcSeverityFilter } from '../../utils/qaqcHelpers';
import { applyPltFormulas, ISRM_TABLE } from '../../utils/geomecColumns';
import { ISRM_PALETTE } from './pltApi';
import { PltLithoBadge } from './PltLithoBadge';

interface PltQaqcTabProps {
  activeWindowCelda: string | null;
  pltEnsayos: Record<string, any>[];
  alerts: QaQcAlert[];
  onFocusRowInRegister: (rowIndex?: number, fieldId?: string) => void;
}

interface StatSummary {
  count: number;
  min: number | null;
  max: number | null;
  avg: number | null;
  median: number | null;
  cv: number | null;
}

interface DonutSlice {
  key: string;
  label: string;
  sublabel?: string;
  count: number;
  colorHex: string;
}

const TOOLTIP_CLS =
  'border border-[#1e3a8a] bg-[#172554] text-white dark:border-transparent dark:bg-slate-100 dark:text-slate-900';

const safeNum = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

function computeStats(values: number[]): StatSummary {
  if (values.length === 0) {
    return { count: 0, min: null, max: null, avg: null, median: null, cv: null };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((acc, v) => acc + v, 0);
  const avg = sum / values.length;
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  let cv: number | null = null;
  if (values.length >= 2 && avg !== 0) {
    const variance = values.reduce((acc, v) => acc + (v - avg) ** 2, 0) / (values.length - 1);
    cv = (Math.sqrt(variance) / Math.abs(avg)) * 100;
  }
  return {
    count: values.length,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    avg,
    median,
    cv,
  };
}

function scaleFor(values: number[], minFloor = 1) {
  const peak = Math.max(minFloor, ...values);
  const rawStep = peak / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(rawStep, 1e-6))));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = Math.max(0.5, niceNorm * mag);
  const maximum = Math.ceil(peak / step) * step;
  const ticks: number[] = [];
  for (let i = 0; i <= Math.round(maximum / step); i++) {
    ticks.push(Number((i * step).toFixed(2)));
  }
  return { maximum, ticks };
}

function RangeLocatorBar({
  min,
  max,
  avg,
  accentBar,
  accentPin,
  unit = '',
  decimals = 1,
}: {
  min?: number | null;
  max?: number | null;
  avg?: number | null;
  accentBar: string;
  accentPin: string;
  unit?: string;
  decimals?: number;
}) {
  const hasRange =
    typeof min === 'number' &&
    typeof max === 'number' &&
    typeof avg === 'number' &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    Number.isFinite(avg) &&
    max > min;

  const pct = hasRange
    ? Math.max(4, Math.min(96, ((avg! - min!) / (max! - min!)) * 100))
    : 0;

  return (
    <span className="block w-full">
      <span className="relative block h-1.5 w-full rounded-full bg-slate-800/75" aria-hidden="true">
        {hasRange && (
          <>
            <span
              className={`block h-full rounded-full transition-all duration-500 ${accentBar}`}
              style={{ width: `${pct}%` }}
            />
            <span
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full ring-2 ring-navy-950 shadow ${accentPin}`}
              style={{ left: `${pct}%` }}
            />
          </>
        )}
      </span>
      <span className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
        <span>{typeof min === 'number' ? `${min.toFixed(decimals)}${unit ? ` ${unit}` : ''}` : '—'}</span>
        <span>{typeof max === 'number' ? `${max.toFixed(decimals)}${unit ? ` ${unit}` : ''}` : '—'}</span>
      </span>
    </span>
  );
}

function PanelCard({
  title,
  badge,
  icon,
  rightSlot,
  children,
}: {
  title: string;
  badge?: string;
  icon: ReactNode;
  rightSlot?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="glass-panel flex h-full min-w-0 flex-col rounded-xl border border-navy-800 bg-navy-950/25 p-4 shadow-md sm:p-5">
      <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-navy-800/80 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon}
          <h3 className="text-sm font-bold text-slate-100 truncate">{title}</h3>
          {badge && (
            <span className="rounded-md border border-navy-700/70 bg-navy-900/50 px-2 py-0.5 text-[11px] font-semibold text-slate-400 whitespace-nowrap">
              {badge}
            </span>
          )}
        </div>
        {rightSlot}
      </div>
      <div className="flex flex-1 flex-col justify-between">{children}</div>
    </section>
  );
}

function InteractiveDonutChart({
  slices,
  total,
  centerLabel,
  emptyText,
}: {
  slices: DonutSlice[];
  total: number;
  centerLabel: string;
  emptyText: string;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  const activeSlice = useMemo(
    () => (hoveredKey ? slices.find((s) => s.key === hoveredKey && s.count > 0) || null : null),
    [slices, hoveredKey]
  );

  if (total === 0) {
    return (
      <div className="flex min-h-[168px] items-center justify-center rounded-lg border border-dashed border-navy-800/70 p-4 text-xs text-slate-400">
        {emptyText}
      </div>
    );
  }

  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5 py-1">
      <div className="relative w-36 h-36 sm:w-40 sm:h-40 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" role="img" aria-label={centerLabel}>
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="transparent"
            className="stroke-slate-800"
            strokeWidth="12"
          />
          {slices.map((slice) => {
            if (slice.count <= 0) return null;
            const fraction = slice.count / total;
            const dashLength = Math.max(fraction * circumference, 1.5);
            const dashArray = `${dashLength} ${circumference}`;
            const dashOffset = -cumulative * circumference;
            cumulative += fraction;
            const isHovered = hoveredKey === slice.key;
            const dimmed = hoveredKey !== null && !isHovered;

            return (
              <circle
                key={slice.key}
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke={slice.colorHex}
                strokeWidth={isHovered ? 15 : 12}
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                opacity={dimmed ? 0.35 : 1}
                className="transition-all duration-200 cursor-pointer outline-none"
                onMouseEnter={() => setHoveredKey(slice.key)}
                onMouseLeave={() => setHoveredKey(null)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          {activeSlice ? (
            <>
              <span className="font-mono text-lg font-black text-slate-100 tabular-nums leading-none">
                {((activeSlice.count / total) * 100).toFixed(0)}%
              </span>
              <span className="mt-1 text-[11px] font-bold text-slate-300 leading-tight truncate max-w-full">
                {activeSlice.label}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {activeSlice.count} / {total}
              </span>
            </>
          ) : (
            <>
              <span className="font-mono text-2xl font-black text-slate-100 tabular-nums leading-none">
                {total}
              </span>
              <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {centerLabel}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="w-full flex-1 space-y-1 text-xs min-w-0">
        {slices.map((slice) => {
          const pct = total > 0 ? (slice.count / total) * 100 : 0;
          const isHovered = hoveredKey === slice.key;
          return (
            <div
              key={slice.key}
              onMouseEnter={() => slice.count > 0 && setHoveredKey(slice.key)}
              onMouseLeave={() => setHoveredKey(null)}
              className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 transition-colors ${
                slice.count === 0
                  ? 'opacity-45'
                  : isHovered
                  ? 'bg-navy-900/70'
                  : 'hover:bg-navy-900/40'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.colorHex }}
                />
                <span className="font-semibold text-slate-200 truncate">
                  {slice.label}
                  {slice.sublabel && (
                    <span className="ml-1 font-normal text-slate-400">{slice.sublabel}</span>
                  )}
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-slate-300 tabular-nums shrink-0">
                {slice.count}{' '}
                <span className="text-[11px] font-normal text-slate-400">({pct.toFixed(0)}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PltQaqcTab({
  activeWindowCelda,
  pltEnsayos,
  alerts,
  onFocusRowInRegister,
}: PltQaqcTabProps) {
  const [severityFilter, setSeverityFilter] = useState<QaqcSeverityFilter>('ALL');
  const [specimenMetric, setSpecimenMetric] = useState<'ucs' | 'fuerza_p'>('ucs');

  const safePlts = Array.isArray(pltEnsayos) ? pltEnsayos : [];
  const pltAlerts = useMemo(
    () => (alerts || []).filter((a) => a?.fieldId && a.fieldId.startsWith('plt-')),
    [alerts]
  );

  const extractRowIdx = (fieldId: string): number | undefined => {
    const m = /^plt-.+-(\d+)$/.exec(fieldId);
    if (!m) return undefined;
    const idx = Number(m[1]);
    return Number.isFinite(idx) ? idx : undefined;
  };

  const getAlertColumnLabel = (fieldId: string): string => {
    const m = /^plt-(.+)-(\d+)$/.exec(fieldId);
    const key = m ? m[1] : fieldId.replace(/^plt-/, '');
    switch (key) {
      case 'campana': return 'Campaña';
      case 'fecha_ensayo': return 'Fecha';
      case 'ejecutado_por': return 'Ejecutado por';
      case 'nivel': return 'Nivel';
      case 'celda_mapeo': return 'Celda';
      case 'muestra': return 'Muestra';
      case 'codigo_muestra': return 'Código muestra';
      case 'litologia_1': return 'Litología 1';
      case 'factor_conversion_k': return 'Factor K';
      case 'este': return 'Este (m)';
      case 'norte': return 'Norte (m)';
      case 'elevacion': return 'Elevación';
      case 'espesor_d': return 'Espesor D';
      case 'longitud_l': return 'Longitud L';
      case 'ancho_w1': return 'Ancho W1';
      case 'ancho_w2': return 'Ancho W2';
      case 'fuerza_p': return 'Fuerza P';
      case 'direccion_rotura': return 'Dir. rotura';
      case 'tipo_fractura': return 'Fractura';
      case 'observaciones': return 'Observaciones';
      default: return 'Ensayo PLT';
    }
  };

  const analysis = useMemo(() => {
    const computed = safePlts.map((raw, origIdx) => ({
      origIdx,
      row: applyPltFormulas(raw),
    }));

    const intact = computed.filter(
      ({ row }) => String(row?.tipo_fractura || '').trim().toUpperCase() === 'M'
    );

    const pVals: number[] = [];
    let pOver60 = 0;
    let pWarn55 = 0;
    let valL = 0;
    let valA = 0;
    let bothValid = 0;

    const fracCounts: Record<string, number> = {
      M: 0,
      E: 0,
      C: 0,
      'M-E': 0,
      'E-M': 0,
      SIN: 0,
    };

    const dirCounts: Record<string, number> = {
      Pa: 0,
      Pe: 0,
      'Pa/Pe': 0,
      NA: 0,
      SIN: 0,
    };

    const presentLetters = new Set<string>();
    const lithoMap = new Map<
      string,
      { l1: string; l2: string; l3: string; proyecto: string; tipo: string; count: number }
    >();

    for (const { row } of computed) {
      const mLetter = String(row?.muestra || '').trim().toUpperCase();
      if (mLetter) presentLetters.add(mLetter);

      const p = safeNum(row?.fuerza_p);
      if (p !== null && p > 0) {
        pVals.push(p);
        if (p > 60) pOver60++;
        else if (p > 55) pWarn55++;
      }

      const okL = row?.muestra_valida_longitud === 'SÍ';
      const okA = row?.muestra_valida_ancho === 'SÍ';
      if (okL) valL++;
      if (okA) valA++;
      if (okL && okA) bothValid++;

      const frac = String(row?.tipo_fractura || '').trim().toUpperCase();
      if (frac in fracCounts) fracCounts[frac]++;
      else fracCounts.SIN++;

      const rawDir = String(row?.direccion_rotura || '').trim();
      const upDir = rawDir.toUpperCase();
      if (upDir === 'PA') dirCounts.Pa++;
      else if (upDir === 'PE') dirCounts.Pe++;
      else if (upDir === 'PA/PE') dirCounts['Pa/Pe']++;
      else if (upDir === 'NA' || upDir === 'N/A') dirCounts.NA++;
      else dirCounts.SIN++;

      const l1 = String(row?.litologia_1 || '').trim().toUpperCase();
      const l2 = String(row?.litologia_2 || '').trim().toUpperCase();
      const l3 = String(row?.litologia_3 || '').trim().toUpperCase();
      if (l1) {
        const key = `${l1}|${l2}|${l3}`;
        const prev = lithoMap.get(key);
        if (prev) prev.count++;
        else {
          lithoMap.set(key, {
            l1,
            l2,
            l3,
            proyecto: String(row?.proyecto || ''),
            tipo: String(row?.tipo_litologico || ''),
            count: 1,
          });
        }
      }
    }

    const isVals = intact
      .map(({ row }) => safeNum(row?.is_mpa))
      .filter((v): v is number => v !== null);
    const is50Vals = intact
      .map(({ row }) => safeNum(row?.is_50))
      .filter((v): v is number => v !== null);
    const ucsVals = intact
      .map(({ row }) => safeNum(row?.ucs))
      .filter((v): v is number => v !== null);
    const kVals = intact
      .map(({ row }) => safeNum(row?.factor_conversion_k))
      .filter((v): v is number => v !== null);

    const isrmCounts: Record<string, number> = {};
    ISRM_TABLE.forEach((r) => {
      isrmCounts[r.indice] = 0;
    });
    for (const { row } of intact) {
      const cls = String(row?.resistencia_isrm || '').trim().toUpperCase();
      if (cls in isrmCounts) isrmCounts[cls]++;
    }

    const alertSummary = pltAlerts.reduce(
      (acc, a) => {
        const k = normalizeSeverityKey(a?.type);
        acc[k]++;
        return acc;
      },
      { CRITICA: 0, ADVERTENCIA: 0, VACIO: 0 }
    );

    return {
      computed,
      total: computed.length,
      intactCount: intact.length,
      nonIntactCount: computed.length - intact.length,
      presentLetters,
      valL,
      valA,
      bothValid,
      bothValidPct: computed.length > 0 ? (bothValid / computed.length) * 100 : 0,
      valLPct: computed.length > 0 ? (valL / computed.length) * 100 : 0,
      valAPct: computed.length > 0 ? (valA / computed.length) * 100 : 0,
      pStats: computeStats(pVals),
      pOver60,
      pWarn55,
      isStats: computeStats(isVals),
      is50Stats: computeStats(is50Vals),
      ucsStats: computeStats(ucsVals),
      kStats: computeStats(kVals),
      fracCounts,
      isrmCounts,
      dirCounts,
      lithoEntries: Array.from(lithoMap.values()).sort((a, b) => b.count - a.count),
      alertSummary,
    };
  }, [safePlts, pltAlerts]);

  const isrmSlices: DonutSlice[] = useMemo(
    () =>
      [...ISRM_TABLE].reverse().map((r) => ({
        key: r.indice,
        label: r.indice,
        sublabel: r.denominacion,
        count: analysis.isrmCounts[r.indice] || 0,
        colorHex: (ISRM_PALETTE[r.indice] || ISRM_PALETTE['Sin clase']).hex,
      })),
    [analysis.isrmCounts]
  );

  const fractureSlices: DonutSlice[] = useMemo(
    () => [
      { key: 'M', label: 'M · Matriz', sublabel: '(Intacta)', count: analysis.fracCounts.M, colorHex: '#10b981' },
      { key: 'E', label: 'E · Estructura', count: analysis.fracCounts.E, colorHex: '#f59e0b' },
      { key: 'C', label: 'C · Combinada', count: analysis.fracCounts.C, colorHex: '#8b5cf6' },
      {
        key: 'MIX',
        label: 'M-E / E-M',
        count: analysis.fracCounts['M-E'] + analysis.fracCounts['E-M'],
        colorHex: '#06b6d4',
      },
      { key: 'SIN', label: 'Sin clasificar', count: analysis.fracCounts.SIN, colorHex: '#64748b' },
    ],
    [analysis.fracCounts]
  );

  const specimenChartScale = useMemo(() => {
    const values = analysis.computed.map(({ row }) =>
      specimenMetric === 'ucs' ? safeNum(row?.ucs) ?? 0 : safeNum(row?.fuerza_p) ?? 0
    );
    const floor = specimenMetric === 'fuerza_p' ? 60 : 50;
    return scaleFor(values, floor);
  }, [analysis.computed, specimenMetric]);

  const filteredAlerts = useMemo(() => {
    return [...pltAlerts]
      .filter((a) => severityFilter === 'ALL' || normalizeSeverityKey(a?.type) === severityFilter)
      .sort((a, b) => {
        const rank = (t?: string) => (t === 'CRITICA' ? 0 : t === 'VACIO' ? 1 : 2);
        return rank(a?.type) - rank(b?.type);
      });
  }, [pltAlerts, severityFilter]);

  if (!activeWindowCelda) {
    return (
      <div className="glass-panel p-10 rounded-xl border border-navy-800 text-center space-y-2 my-4">
        <FileWarning size={34} className="mx-auto text-slate-500" />
        <h3 className="text-sm font-bold text-slate-100">Sin celda activa</h3>
        <p className="text-xs text-slate-400">
          Selecciona una celda para visualizar gráficos y alertas QA/QC.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8 text-left select-none animate-fade-in">
      {/* 1. KPIs por celda (diseño consistente con PltResumenTab) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* KPI 1: Muestras A-D */}
        <article className="glass-panel flex min-h-32 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-3.5 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-violet-700 px-2 py-1 text-[11px] font-extrabold text-white">
              <Layers size={13} /> Muestras
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-400">A–D</span>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-slate-100 tabular-nums leading-tight">
              {analysis.total} <span className="text-xs font-bold text-slate-400">/ 4</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {(['A', 'B', 'C', 'D'] as const).map((letter) => {
                const ok = analysis.presentLetters.has(letter);
                return (
                  <span
                    key={letter}
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${
                      ok
                        ? 'bg-emerald-700 text-white'
                        : 'border border-navy-800 bg-navy-900 text-slate-400'
                    }`}
                  >
                    {letter}
                  </span>
                );
              })}
            </div>
          </div>
          <div className="text-[11px] font-medium text-slate-400">
            {analysis.intactCount} Tipo M · {analysis.nonIntactCount} E/C/otro
          </div>
        </article>

        {/* KPI 2: Validez ASTM */}
        <article className="glass-panel flex min-h-32 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-3.5 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-2 py-1 text-[11px] font-extrabold text-white">
              <Ruler size={13} /> Validez ASTM
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-400">
              {analysis.bothValid}/{analysis.total}
            </span>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-slate-100 tabular-nums leading-tight">
              {analysis.bothValidPct.toFixed(0)}%
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800/75 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${analysis.bothValidPct}%` }}
              />
            </div>
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            L≥D: {analysis.valL}/{analysis.total} · 0.3W&lt;D&lt;W: {analysis.valA}/{analysis.total}
          </div>
        </article>

        {/* KPI 3: Carga P (kN) */}
        <article className="glass-panel flex min-h-32 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-3.5 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-700 px-2 py-1 text-[11px] font-extrabold text-white">
              <Scale size={13} /> Carga P
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-400">kN</span>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-slate-100 tabular-nums leading-tight">
              {analysis.pStats.avg !== null ? analysis.pStats.avg.toFixed(2) : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {analysis.pOver60 > 0
                ? `${analysis.pOver60} sobre 60 kN`
                : analysis.pWarn55 > 0
                ? `${analysis.pWarn55} en 55–60 kN`
                : 'Promedio celda'}
            </div>
          </div>
          <RangeLocatorBar
            min={analysis.pStats.min}
            max={analysis.pStats.max}
            avg={analysis.pStats.avg}
            accentBar="bg-amber-600 dark:bg-amber-500"
            accentPin="bg-amber-500 dark:bg-amber-300"
            decimals={1}
          />
        </article>

        {/* KPI 4: Is(50) Tipo M */}
        <article className="glass-panel flex min-h-32 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-3.5 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-700 px-2 py-1 text-[11px] font-extrabold text-white">
              <Activity size={13} /> Is(50) M
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-400">MPa</span>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-slate-100 tabular-nums leading-tight">
              {analysis.is50Stats.avg !== null ? analysis.is50Stats.avg.toFixed(2) : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Factor K: {analysis.kStats.avg !== null ? analysis.kStats.avg.toFixed(2) : '—'}
            </div>
          </div>
          <RangeLocatorBar
            min={analysis.is50Stats.min}
            max={analysis.is50Stats.max}
            avg={analysis.is50Stats.avg}
            accentBar="bg-sky-600 dark:bg-sky-500"
            accentPin="bg-sky-500 dark:bg-sky-300"
            decimals={2}
          />
        </article>

        {/* KPI 5: UCS Tipo M */}
        <article className="glass-panel flex min-h-32 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-3.5 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-cyan-700 px-2 py-1 text-[11px] font-extrabold text-white">
              <Pickaxe size={13} /> UCS M
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-400">MPa</span>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-slate-100 tabular-nums leading-tight">
              {analysis.ucsStats.avg !== null ? analysis.ucsStats.avg.toFixed(1) : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Med: {analysis.ucsStats.median !== null ? analysis.ucsStats.median.toFixed(1) : '—'} · CV:{' '}
              {analysis.ucsStats.cv !== null ? `${analysis.ucsStats.cv.toFixed(0)}%` : '—'}
            </div>
          </div>
          <RangeLocatorBar
            min={analysis.ucsStats.min}
            max={analysis.ucsStats.max}
            avg={analysis.ucsStats.avg}
            accentBar="bg-cyan-600 dark:bg-cyan-400"
            accentPin="bg-cyan-500 dark:bg-cyan-300"
            decimals={1}
          />
        </article>

        {/* KPI 6: Alertas QA/QC */}
        <article className="glass-panel flex min-h-32 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-3.5 text-left">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-extrabold text-white ${
                analysis.alertSummary.CRITICA > 0
                  ? 'bg-red-700'
                  : pltAlerts.length > 0
                  ? 'bg-amber-700'
                  : 'bg-emerald-700'
              }`}
            >
              <AlertTriangle size={13} /> Alertas
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-400">QA/QC</span>
          </div>
          <div>
            <div className="font-mono text-2xl font-black text-slate-100 tabular-nums leading-tight">
              {pltAlerts.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {pltAlerts.length === 0 ? 'Celda conforme' : `${activeWindowCelda}`}
            </div>
          </div>
          <div className="flex flex-wrap gap-1 font-mono text-[10px] font-bold">
            {analysis.alertSummary.CRITICA > 0 && (
              <span className="rounded px-1.5 py-0.5 bg-red-700 text-white">
                {analysis.alertSummary.CRITICA} crít.
              </span>
            )}
            {analysis.alertSummary.VACIO > 0 && (
              <span className="rounded px-1.5 py-0.5 bg-violet-700 text-white">
                {analysis.alertSummary.VACIO} vac.
              </span>
            )}
            {analysis.alertSummary.ADVERTENCIA > 0 && (
              <span className="rounded px-1.5 py-0.5 bg-amber-700 text-white">
                {analysis.alertSummary.ADVERTENCIA} avis.
              </span>
            )}
          </div>
        </article>
      </div>

      {/* 2. Gráficos de anillo + comparativa por probeta + parámetros */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Gráfico 1: Anillo ISRM (Solo Tipo M) */}
        <PanelCard
          title="Distribución ISRM"
          badge="Solo Tipo M · R0–R6"
          icon={
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <PieChart size={16} />
            </span>
          }
        >
          <InteractiveDonutChart
            slices={isrmSlices}
            total={analysis.intactCount}
            centerLabel="Tipo M"
            emptyText="Sin ensayos Tipo M clasificados en ISRM."
          />
        </PanelCard>

        {/* Gráfico 2: Anillo Modos de Fractura + Geometría ASTM */}
        <PanelCard
          title="Modos de fractura"
          badge={`${analysis.total} probetas`}
          icon={
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-700 text-white">
              <Layers size={16} />
            </span>
          }
        >
          <div className="space-y-4">
            <InteractiveDonutChart
              slices={fractureSlices}
              total={analysis.total}
              centerLabel="Probetas"
              emptyText="Sin probetas registradas en esta celda."
            />

            <div className="grid grid-cols-2 gap-3 border-t border-navy-800/70 pt-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                  <span>Longitud (L ≥ D)</span>
                  <span className="font-mono text-slate-400">
                    {analysis.valL}/{analysis.total} ({analysis.valLPct.toFixed(0)}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800/75 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                    style={{ width: `${analysis.valLPct}%` }}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                  <span>Ancho (0.3W &lt; D &lt; W)</span>
                  <span className="font-mono text-slate-400">
                    {analysis.valA}/{analysis.total} ({analysis.valAPct.toFixed(0)}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800/75 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-600 transition-all duration-500"
                    style={{ width: `${analysis.valAPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </PanelCard>

        {/* Gráfico 3: Comparativa por probeta (UCS vs Carga P) */}
        <PanelCard
          title="Comparativa por probeta"
          badge={specimenMetric === 'ucs' ? 'MPa · clic para editar' : 'kN · límite 60 kN'}
          icon={
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-700 text-white">
              <BarChart3 size={16} />
            </span>
          }
          rightSlot={
            <div className="inline-flex rounded-lg border border-navy-800 bg-navy-900/60 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setSpecimenMetric('ucs')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  specimenMetric === 'ucs'
                    ? 'bg-sky-700 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                UCS (MPa)
              </button>
              <button
                type="button"
                onClick={() => setSpecimenMetric('fuerza_p')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  specimenMetric === 'fuerza_p'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Carga P (kN)
              </button>
            </div>
          }
        >
          {analysis.computed.length === 0 ? (
            <div className="flex min-h-[210px] items-center justify-center rounded-lg border border-dashed border-navy-800/70 text-xs text-slate-400">
              Sin probetas para graficar.
            </div>
          ) : (
            <div className="flex flex-1 flex-col overflow-x-auto pb-1">
              <div
                style={{ minWidth: Math.max(260, analysis.computed.length * 54 + 44) }}
                className="flex flex-1 flex-col"
              >
                <div className="relative ml-10 mt-3 flex-1 min-h-[12.5rem] border-b border-l border-navy-800">
                  {specimenChartScale.ticks.slice(1).map((tick) => (
                    <div
                      key={tick}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 border-t border-navy-800/60"
                      style={{ bottom: `${(tick / specimenChartScale.maximum) * 100}%` }}
                    >
                      <span className="absolute right-full mr-2 -translate-y-1/2 font-mono text-[10px] text-slate-400">
                        {tick}
                      </span>
                    </div>
                  ))}
                  <span
                    aria-hidden="true"
                    className="absolute right-full bottom-0 mr-2 translate-y-1/2 font-mono text-[10px] text-slate-400"
                  >
                    0
                  </span>

                  {specimenMetric === 'fuerza_p' && 60 <= specimenChartScale.maximum && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-red-500/70"
                      style={{ bottom: `${(60 / specimenChartScale.maximum) * 100}%` }}
                    >
                      <span className="absolute right-1 -top-4 rounded bg-red-700 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                        60 kN
                      </span>
                    </div>
                  )}

                  <ul className="relative z-0 flex h-full items-end">
                    {analysis.computed.map(({ origIdx, row }, index) => {
                      const val =
                        specimenMetric === 'ucs'
                          ? safeNum(row?.ucs) ?? 0
                          : safeNum(row?.fuerza_p) ?? 0;
                      const heightPct =
                        specimenChartScale.maximum > 0
                          ? (val / specimenChartScale.maximum) * 100
                          : 0;
                      const frac = String(row?.tipo_fractura || '').trim().toUpperCase() || '—';
                      const isrm = String(row?.resistencia_isrm || 'Sin clase');
                      const isrmBar = (ISRM_PALETTE[isrm] || ISRM_PALETTE['Sin clase']).bar;
                      const pBar =
                        val > 60 ? 'bg-red-600' : val > 55 ? 'bg-amber-600' : 'bg-cyan-600';
                      const barCls = specimenMetric === 'ucs' ? isrmBar : pBar;
                      const sampleLabel =
                        String(row?.muestra || '').trim().toUpperCase() || `#${origIdx + 1}`;
                      const geomOk =
                        row?.muestra_valida_longitud === 'SÍ' &&
                        row?.muestra_valida_ancho === 'SÍ';
                      const tooltipPos =
                        index === 0
                          ? 'left-0'
                          : index === analysis.computed.length - 1
                          ? 'right-0'
                          : 'left-1/2 -translate-x-1/2';

                      return (
                        <li
                          key={row?.id ?? origIdx}
                          className="group relative flex h-full min-w-0 flex-1 items-end justify-center px-1"
                        >
                          {val > 0 && analysis.computed.length <= 10 && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute font-mono text-[10px] font-bold text-slate-300 tabular-nums"
                              style={{ bottom: `calc(${Math.min(91, Math.max(heightPct, 4))}% + 3px)` }}
                            >
                              {specimenMetric === 'ucs' ? val.toFixed(0) : val.toFixed(1)}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onFocusRowInRegister(
                                origIdx,
                                `plt-${specimenMetric === 'ucs' ? 'espesor_d' : 'fuerza_p'}-${origIdx}`
                              )
                            }
                            style={{
                              height: `${val > 0 ? Math.max(heightPct, 4) : 2}%`,
                              opacity:
                                val === 0
                                  ? 0.25
                                  : specimenMetric === 'ucs' && frac !== 'M'
                                  ? 0.5
                                  : 1,
                            }}
                            aria-label={`Muestra ${sampleLabel}: ${
                              specimenMetric === 'ucs' ? `${val.toFixed(1)} MPa` : `${val.toFixed(2)} kN`
                            }`}
                            className={`w-3/5 max-w-11 rounded-t-md transition-all hover:brightness-110 cursor-pointer ${barCls} ${
                              !geomOk && val > 0 ? 'ring-2 ring-amber-400/80' : ''
                            }`}
                          />
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none invisible absolute z-20 w-max rounded-lg px-2.5 py-2 text-[11px] leading-snug shadow-lg group-hover:visible ${TOOLTIP_CLS} ${tooltipPos}`}
                            style={{ bottom: `calc(${Math.min(82, Math.max(heightPct, 4))}% + 8px)` }}
                          >
                            <div className="font-bold">
                              {row?.codigo_muestra || `Muestra ${sampleLabel}`} · {frac}
                            </div>
                            <div className="font-mono mt-0.5">
                              P: {safeNum(row?.fuerza_p)?.toFixed(2) ?? '—'} kN · Is(50):{' '}
                              {safeNum(row?.is_50)?.toFixed(2) ?? '—'}
                            </div>
                            <div className="font-mono">
                              UCS: {safeNum(row?.ucs)?.toFixed(1) ?? '—'} MPa · {isrm}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="ml-10 mt-2 flex shrink-0 items-start text-center text-[11px] font-mono font-bold text-slate-300">
                  {analysis.computed.map(({ origIdx, row }) => {
                    const sampleLabel =
                      String(row?.muestra || '').trim().toUpperCase() || `#${origIdx + 1}`;
                    const frac = String(row?.tipo_fractura || '').trim().toUpperCase();
                    return (
                      <span key={row?.id ?? origIdx} className="min-w-0 flex-1 px-0.5 truncate">
                        {sampleLabel}
                        {frac && (
                          <span className="ml-0.5 text-[10px] font-normal text-slate-400">
                            ({frac})
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </PanelCard>

        {/* Gráfico 4: Dirección de rotura + Litologías + Estadística Descriptiva Tipo M */}
        <PanelCard
          title="Dirección de rotura y estadística"
          badge="Tipo M · MPa"
          icon={
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-700 text-white">
              <TrendingUp size={16} />
            </span>
          }
        >
          <div className="space-y-4">
            {/* Dirección de rotura + litologías */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Compass size={12} /> Dirección de rotura
                </div>
                {[
                  { key: 'Pa', label: 'Pa · Paralela', color: 'bg-sky-600' },
                  { key: 'Pe', label: 'Pe · Perpendicular', color: 'bg-indigo-600' },
                  { key: 'Pa/Pe', label: 'Pa/Pe · Mixta', color: 'bg-violet-600' },
                  { key: 'NA', label: 'NA · No aplica', color: 'bg-slate-500' },
                ].map((d) => {
                  const cnt = analysis.dirCounts[d.key] || 0;
                  const pct = analysis.total > 0 ? (cnt / analysis.total) * 100 : 0;
                  return (
                    <div key={d.key} className="space-y-0.5">
                      <div className="flex justify-between text-[11px] font-semibold text-slate-300">
                        <span>{d.label}</span>
                        <span className="font-mono text-slate-400">{cnt}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800/75 overflow-hidden">
                        <div className={`h-full rounded-full ${d.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Litologías en celda
                </div>
                {analysis.lithoEntries.length === 0 ? (
                  <p className="text-xs text-slate-400">Sin litología asignada.</p>
                ) : (
                  <div className="space-y-1.5">
                    {analysis.lithoEntries.map((item, idx) => (
                      <div
                        key={`${item.l1}-${item.l2}-${item.l3}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-navy-800/60 bg-navy-900/35 px-2.5 py-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-1 min-w-0">
                          <PltLithoBadge code={item.l1} proyecto={item.proyecto} grupo={item.tipo} size="xs" />
                          {item.l2 && <PltLithoBadge code={item.l2} proyecto={item.proyecto} size="xs" />}
                          {item.l3 && <PltLithoBadge code={item.l3} proyecto={item.proyecto} size="xs" />}
                        </div>
                        <span className="font-mono text-[11px] font-bold text-slate-300 shrink-0">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Tabla Estadística Descriptiva Tipo M */}
            <div className="overflow-x-auto border-t border-navy-800/70 pt-3">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-navy-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-1.5 pr-2">Parámetro (M)</th>
                    <th className="py-1.5 px-2 text-right">Mín</th>
                    <th className="py-1.5 px-2 text-right">Máx</th>
                    <th className="py-1.5 px-2 text-right">Prom.</th>
                    <th className="py-1.5 px-2 text-right">Med.</th>
                    <th className="py-1.5 pl-2 text-right">CV%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-800/50 font-mono text-xs text-slate-200 tabular-nums">
                  {[
                    { label: 'Is (MPa)', stat: analysis.isStats, dec: 3 },
                    { label: 'Is(50) (MPa)', stat: analysis.is50Stats, dec: 2 },
                    { label: 'UCS (MPa)', stat: analysis.ucsStats, dec: 1 },
                    { label: 'Factor K', stat: analysis.kStats, dec: 2 },
                  ].map((row) => (
                    <tr key={row.label} className="hover:bg-navy-900/35">
                      <td className="py-2 pr-2 font-sans font-bold text-slate-200">{row.label}</td>
                      <td className="py-2 px-2 text-right text-slate-300">
                        {row.stat.min !== null ? row.stat.min.toFixed(row.dec) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-300">
                        {row.stat.max !== null ? row.stat.max.toFixed(row.dec) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-bold text-slate-100">
                        {row.stat.avg !== null ? row.stat.avg.toFixed(row.dec) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-300">
                        {row.stat.median !== null ? row.stat.median.toFixed(row.dec) : '—'}
                      </td>
                      <td className="py-2 pl-2 text-right text-slate-400">
                        {row.stat.cv !== null ? `${row.stat.cv.toFixed(0)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </PanelCard>
      </div>

      {/* 3. Listado de Alertas QA/QC (abajo de gráficos, sin texto relleno) */}
      <section className="glass-panel p-4 sm:p-5 rounded-xl border border-navy-800 bg-navy-950/25 space-y-4 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-bold text-slate-100">Alertas QA/QC</h3>
            <span className="rounded-md border border-navy-700/70 bg-navy-900/50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-300">
              {pltAlerts.length}
            </span>
          </div>
          <QaqcAlertFilterBar
            alerts={pltAlerts}
            value={severityFilter}
            onChange={setSeverityFilter}
          />
        </div>

        <div className="space-y-2">
          {pltAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center border border-dashed border-navy-800 rounded-lg">
              <CheckCircle size={32} className="text-emerald-500/40 mb-1.5" />
              <p className="text-xs font-bold text-slate-200">Sin observaciones en {activeWindowCelda}</p>
            </div>
          ) : (
            filteredAlerts.map((alert, idx) => {
              const rowIdx = extractRowIdx(alert.fieldId);
              const rowObj = rowIdx !== undefined ? safePlts[rowIdx] : null;
              const sev = normalizeSeverityKey(alert.type);
              const isCritical = sev === 'CRITICA';
              const isVacio = sev === 'VACIO';
              const colLabel = getAlertColumnLabel(alert.fieldId);

              const cardTone = isCritical
                ? 'bg-red-500/5 border-red-500/25 hover:bg-red-500/10 hover:border-red-500/40'
                : isVacio
                ? 'bg-violet-500/5 border-violet-500/25 hover:bg-violet-500/20 hover:border-violet-500/40'
                : 'bg-amber-500/5 border-amber-500/25 hover:bg-amber-500/10 hover:border-amber-500/40';

              const pillTone = isCritical
                ? 'bg-red-700 text-white'
                : isVacio
                ? 'bg-violet-700 text-white'
                : 'bg-amber-700 text-white';

              return (
                <div
                  key={`${alert.fieldId}-${idx}`}
                  onClick={() => onFocusRowInRegister(rowIdx, alert.fieldId)}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-all hover:translate-x-0.5 flex flex-wrap justify-between items-center gap-3 ${cardTone}`}
                >
                  <div className="flex gap-3 items-start flex-1 min-w-0">
                    {isCritical ? (
                      <AlertOctagon size={17} className="text-red-400 shrink-0 mt-0.5" />
                    ) : isVacio ? (
                      <FileWarning size={17} className="text-violet-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle size={17} className="text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full ${pillTone}`}>
                          {isCritical ? 'Crítico' : isVacio ? 'Obligatorio' : 'Aviso'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-navy-900/70 border border-navy-700 text-slate-300">
                          <MapPin size={10} className="text-violet-400 shrink-0" />
                          {rowObj?.codigo_muestra || (rowIdx !== undefined ? `Fila #${rowIdx + 1}` : activeWindowCelda)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-navy-900/70 border border-navy-700 text-slate-300">
                          <Tag size={10} className="shrink-0" />
                          {colLabel}
                        </span>
                      </div>
                      <p className="text-xs leading-snug text-slate-200 font-medium">
                        {alert.message}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFocusRowInRegister(rowIdx, alert.fieldId);
                    }}
                    className="flex items-center gap-1 bg-navy-950 hover:bg-navy-900 border border-navy-800 hover:border-violet-500/50 text-slate-300 hover:text-violet-300 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer"
                  >
                    <span>Corregir</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
