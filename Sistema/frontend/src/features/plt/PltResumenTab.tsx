import React, { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronRight,
  Database,
  Gauge,
  Layers,
  MapPin,
  Pickaxe,
  Plus,
  Ruler,
  Shield,
} from 'lucide-react';
import {
  fetchPltResumen,
  ISRM_PALETTE,
  LITHOLOGY_UNIT_PALETTE,
  type PltIsrmBucket,
  type PltResumenData,
  type PltSearchParams,
  type PltUnidadBucket,
  type PltZonaBucket,
} from './pltApi';
import { PltLithoBadge } from './PltLithoBadge';

interface PltResumenTabProps {
  apiBase: string;
  darkMode?: boolean;
  onExplore: (preset?: Partial<PltSearchParams>) => void;
  onOpenCell: (celda: string) => void;
  onNewRegister?: () => void;
}

const fmtInt = new Intl.NumberFormat('es-PE');
const tooltipPalette =
  'border border-[#1e3a8a] bg-[#172554] text-white dark:border-transparent dark:bg-slate-100 dark:text-slate-900';

function scaleFor(values: number[]) {
  const peak = values.reduce((max, entry) => Math.max(max, entry), 1);
  const step = Math.max(1, Math.ceil(peak / 4));
  const maximum = Math.ceil(peak / step) * step;
  const ticks = Array.from({ length: maximum / step + 1 }, (_, index) => index * step);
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
      <span className="relative block h-1.5 w-full rounded-full bg-navy-900" aria-hidden="true">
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

function ChartCard({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={subtitle}
      className="glass-panel flex h-full min-w-0 flex-col rounded-xl border border-navy-800 p-4 shadow-lg sm:p-5"
    >
      <div className="mb-4 flex shrink-0 items-center gap-3 border-b border-navy-800 pb-4">
        {icon}
        <div>
          <h3 className="text-sm font-bold text-slate-100">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col justify-between">{children}</div>
    </section>
  );
}

function ChartStatus({ loading, available }: { loading: boolean; available: boolean }) {
  return (
    <p role="status" className="grid min-h-[260px] flex-1 place-items-center text-center text-sm text-slate-400">
      {loading
        ? 'Cargando distribución…'
        : available
        ? 'Sin ensayos registrados en esta selección.'
        : 'No se pudo cargar la distribución.'}
    </p>
  );
}

function CampaignColumnChart({
  data,
  onSelectCampaign,
}: {
  data: { etiqueta: string; ensayos: number }[];
  onSelectCampaign: (anio: string) => void;
}) {
  const { maximum, ticks } = scaleFor(data.map((d) => d.ensayos));

  return (
    <div className="flex flex-1 flex-col justify-between overflow-x-auto pb-1">
      <div style={{ minWidth: Math.max(250, data.length * 62 + 48) }} className="flex flex-1 flex-col justify-between">
        <div className="mb-6 text-xs font-semibold text-slate-400">Ensayos</div>
        <div className="relative ml-12 h-52 border-b border-l border-navy-800">
          {ticks.slice(1).map((tick) => (
            <div
              key={tick}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 border-t border-navy-800/70"
              style={{ bottom: `${(tick / maximum) * 100}%` }}
            >
              <span className="absolute right-full mr-2 -translate-y-1/2 whitespace-nowrap font-mono text-[10px] text-slate-400">
                {fmtInt.format(tick)}
              </span>
            </div>
          ))}
          <span
            aria-hidden="true"
            className="absolute right-full bottom-0 mr-2 translate-y-1/2 font-mono text-[10px] text-slate-400"
          >
            0
          </span>
          <ul className="relative z-0 flex h-full">
            {data.map((campaign, index) => {
              const heightPct = (campaign.ensayos / maximum) * 100;
              const yearMatch = /\b(20\d{2})\b/.exec(campaign.etiqueta)?.[1] ?? campaign.etiqueta;
              const tooltipPos =
                index === 0 ? 'left-0' : index === data.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2';
              return (
                <li
                  key={campaign.etiqueta}
                  className="group relative flex h-full min-w-0 flex-1 items-end justify-center"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCampaign(yearMatch)}
                    aria-label={`${campaign.etiqueta}: ${fmtInt.format(campaign.ensayos)} ensayos`}
                    className="w-3/5 max-w-11 rounded-t-md bg-violet-500 transition-all hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 cursor-pointer"
                    style={{ height: `${Math.max(heightPct, 2)}%` }}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none invisible absolute z-20 w-max rounded-md px-2 py-1.5 text-[11px] leading-tight shadow-md group-hover:visible group-focus-within:visible ${tooltipPalette} ${tooltipPos}`}
                    style={{ bottom: `calc(${Math.max(heightPct, 2)}% + 6px)` }}
                  >
                    <p className="font-semibold">
                      {campaign.etiqueta} · {fmtInt.format(campaign.ensayos)} ensayos
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <div
          aria-hidden="true"
          className="ml-12 mt-2 flex items-start text-center text-[11px] font-medium leading-tight text-slate-400"
        >
          {data.map(({ etiqueta }) => (
            <span key={etiqueta} className="min-w-0 flex-1 break-words px-0.5">
              {etiqueta.replace('Campaña ', '')}
            </span>
          ))}
        </div>
        <p className="ml-12 mt-3 text-center text-xs font-semibold text-slate-400">Campaña</p>
      </div>
    </div>
  );
}

function HorizontalBarChart({
  rows,
  barColor,
  axisLabel,
  onSelectRow,
  getTooltip,
}: {
  rows: { label: string; value: number; filterKey: string; disabled?: boolean; title?: string; barClass?: string }[];
  barColor?: string;
  axisLabel: string;
  onSelectRow: (filterKey: string) => void;
  getTooltip?: (row: { label: string; value: number }) => string;
}) {
  const { maximum, ticks } = scaleFor(rows.map((r) => r.value));
  const grid = 'grid grid-cols-[minmax(6.8rem,2.1fr)_minmax(0,5fr)_3.25rem] items-center gap-2.5';

  return (
    <div className="flex flex-1 flex-col justify-between min-h-[260px]">
      <div className="my-auto py-1">
        <ul className="space-y-2.5">
          {rows.map((row) => {
            const widthPct = (row.value / maximum) * 100;
            const tip = getTooltip ? getTooltip(row) : `${row.label} · ${fmtInt.format(row.value)} ensayos`;
            const activeBarClass = row.barClass || barColor || 'bg-violet-500';

            return (
              <li key={row.label} className={`${grid} group relative`}>
                <span className="truncate text-xs font-semibold text-slate-100" title={row.title || row.label}>
                  {row.label}
                </span>

                <button
                  type="button"
                  disabled={row.disabled}
                  onClick={() => !row.disabled && onSelectRow(row.filterKey)}
                  aria-label={tip}
                  className={`relative flex h-7 items-center rounded-md bg-navy-900/70 text-left ${
                    row.disabled
                      ? 'cursor-default'
                      : 'cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500'
                  }`}
                >
                  {ticks.slice(1, -1).map((tick) => (
                    <span
                      key={tick}
                      aria-hidden="true"
                      className="absolute inset-y-0 border-l border-navy-800"
                      style={{ left: `${(tick / maximum) * 100}%` }}
                    />
                  ))}
                  <span
                    className={`relative h-3/4 rounded-r-md transition-all group-hover:brightness-110 ${activeBarClass}`}
                    style={{ width: `${Math.max(widthPct, 2)}%` }}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none invisible absolute bottom-full right-0 z-20 mb-1 w-max max-w-56 rounded-md px-2 py-1 text-[11px] font-semibold shadow-md group-hover:visible ${tooltipPalette}`}
                  >
                    {tip}
                  </span>
                </button>

                <span className="text-right font-mono text-[11px] font-bold tabular-nums text-slate-300">
                  {fmtInt.format(row.value)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <div className={`${grid} mt-2`} aria-hidden="true">
          <span />
          <div className="relative h-5 border-t border-navy-800">
            {ticks.map((tick, index) => (
              <span
                key={tick}
                style={{ left: `${(tick / maximum) * 100}%` }}
                className={`absolute pt-1 font-mono text-[10px] text-slate-400 ${
                  index === 0 ? '' : tick === maximum ? '-translate-x-full' : '-translate-x-1/2'
                }`}
              >
                {fmtInt.format(tick)}
              </span>
            ))}
          </div>
          <span />
        </div>
        <div className={grid} aria-hidden="true">
          <span />
          <span className="text-center text-xs font-semibold text-slate-400">{axisLabel}</span>
          <span />
        </div>
      </div>
    </div>
  );
}

function IsrmColumnChart({
  data,
  totalM,
  onSelectIsrm,
}: {
  data: PltIsrmBucket[];
  totalM: number;
  onSelectIsrm: (indice: string) => void;
}) {
  const { maximum, ticks } = scaleFor(data.map((d) => d.ensayos));

  return (
    <div className="flex flex-1 flex-col justify-between overflow-x-auto pb-1">
      <div style={{ minWidth: Math.max(260, data.length * 46 + 48) }} className="flex flex-1 flex-col justify-between">
        <div className="mb-6 text-xs font-semibold text-slate-400">Ensayos (Tipo M)</div>
        <div className="relative ml-12 h-52 border-b border-l border-navy-800">
          {ticks.slice(1).map((tick) => (
            <div
              key={tick}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 border-t border-navy-800/70"
              style={{ bottom: `${(tick / maximum) * 100}%` }}
            >
              <span className="absolute right-full mr-2 -translate-y-1/2 whitespace-nowrap font-mono text-[10px] text-slate-400">
                {fmtInt.format(tick)}
              </span>
            </div>
          ))}
          <span
            aria-hidden="true"
            className="absolute right-full bottom-0 mr-2 translate-y-1/2 font-mono text-[10px] text-slate-400"
          >
            0
          </span>
          <ul className="relative z-0 flex h-full">
            {data.map((item, index) => {
              const heightPct = item.ensayos > 0 ? (item.ensayos / maximum) * 100 : 0;
              const pct = totalM > 0 ? ((item.ensayos / totalM) * 100).toFixed(1) : '0.0';
              const palette = ISRM_PALETTE[item.indice] || ISRM_PALETTE['Sin clase'];
              const tooltipPos =
                index === 0 ? 'left-0' : index === data.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2';
              return (
                <li
                  key={item.indice}
                  className="group relative flex h-full min-w-0 flex-1 items-end justify-center"
                >
                  <button
                    type="button"
                    onClick={() => onSelectIsrm(item.indice)}
                    aria-label={`${item.indice} ${item.denominacion}: ${fmtInt.format(item.ensayos)} ensayos (${pct}%)`}
                    className={`w-3/5 max-w-10 rounded-t-md transition-all hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 cursor-pointer ${palette.bar}`}
                    style={{ height: `${item.ensayos > 0 ? Math.max(heightPct, 3) : 1}%`, opacity: item.ensayos > 0 ? 1 : 0.25 }}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none invisible absolute z-20 w-max rounded-md px-2 py-1.5 text-[11px] leading-tight shadow-md group-hover:visible group-focus-within:visible ${tooltipPalette} ${tooltipPos}`}
                    style={{ bottom: `calc(${Math.max(heightPct, 3)}% + 6px)` }}
                  >
                    <p className="font-semibold">
                      {item.indice} · {item.denominacion}
                    </p>
                    <p className="mt-0.5 font-mono">
                      {fmtInt.format(item.ensayos)} ({pct}%)
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <div
          aria-hidden="true"
          className="ml-12 mt-2 flex items-start text-center text-[11px] font-mono font-bold leading-tight text-slate-300"
        >
          {data.map(({ indice }) => (
            <span key={indice} className="min-w-0 flex-1 px-0.5 truncate">
              {indice}
            </span>
          ))}
        </div>
        <p className="ml-12 mt-3 text-center text-xs font-semibold text-slate-400">Clase de Resistencia ISRM</p>
      </div>
    </div>
  );
}

export default function PltResumenTab({
  apiBase,
  onExplore,
  onOpenCell,
  onNewRegister,
}: PltResumenTabProps) {
  const [proyecto, setProyecto] = useState('');
  const [campana, setCampana] = useState('');
  const [result, setResult] = useState<{ key: string; data: PltResumenData | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [focusedChart, setFocusedChart] = useState<'isrm' | 'unit' | null>(null);
  const isrmChartRef = useRef<HTMLDivElement>(null);
  const unitChartRef = useRef<HTMLDivElement>(null);

  const focusChartSection = (target: 'isrm' | 'unit') => {
    const el = target === 'isrm' ? isrmChartRef.current : unitChartRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
    setFocusedChart(target);
  };

  useEffect(() => {
    if (!focusedChart) return;
    const timer = window.setTimeout(() => setFocusedChart(null), 1800);
    return () => window.clearTimeout(timer);
  }, [focusedChart]);

  const filterKey = `${proyecto}::${campana}`;

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    fetchPltResumen(apiBase, { proyecto, campana }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setResult({ key: filterKey, data: res });
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err?.message || 'No se pudo cargar el resumen de ensayos PLT.');
        setResult({ key: filterKey, data: null });
      });
    return () => controller.abort();
  }, [apiBase, filterKey, proyecto, campana]);

  const currentResult = result?.key === filterKey ? result : null;
  const loading = currentResult === null;
  const data = currentResult?.data ?? null;

  const basePreset: Partial<PltSearchParams> = useMemo(
    () => ({
      ...(proyecto ? { proyecto } : {}),
      ...(campana ? { campana } : {}),
    }),
    [proyecto, campana]
  );

  const totalAll = data?.total_ensayos ?? 0;
  const vinculados = data?.vinculados_ventana ?? 0;
  const pctVinculado = totalAll > 0 ? Math.round((vinculados / totalAll) * 100) : 0;
  const totalM = data?.tipo_rotura?.M ?? 0;

  const isrmPred = data?.isrm_predominante;
  const unitPred = data?.unidad_predominante;
  const unitsList: PltUnidadBucket[] = data?.por_unidad ?? [];

  const zoneRows = useMemo(
    () =>
      (data?.por_zona ?? []).map((z: PltZonaBucket) => ({
        label: z.etiqueta,
        value: z.ensayos,
        filterKey: z.filtro_sector || z.etiqueta,
      })),
    [data]
  );

  const unitRows = useMemo(
    () =>
      (data?.por_unidad ?? []).map((u: PltUnidadBucket) => {
        const pal = LITHOLOGY_UNIT_PALETTE[u.grupo];
        return {
          label: pal?.label ?? u.grupo,
          title: `${pal?.label ?? u.grupo} (${u.pct}%)`,
          value: u.ensayos,
          filterKey: u.grupo,
          barClass: pal?.bar ?? 'bg-slate-500',
          pct: u.pct,
          litoTop: u.lito_top,
          ucsProm: u.ucs_prom,
        };
      }),
    [data]
  );

  const projectOptions = useMemo(() => {
    const base = data?.catalogs?.proyectos?.length ? data.catalogs.proyectos : ['Ferrobamba', 'Chalcobamba'];
    return base.filter((p) => p === 'Ferrobamba' || p === 'Chalcobamba').length
      ? base
      : ['Ferrobamba', 'Chalcobamba'];
  }, [data]);

  return (
    <div className="space-y-6 select-none w-full animate-fade-in text-left view-dashboard">
      {/* Cabecera limpia fiel a Ensayos Especiales */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-2.5 text-violet-700 dark:text-violet-300">
            <BarChart3 size={20} aria-hidden="true" />
          </span>
          <h2 className="text-xl font-black tracking-wide text-slate-100">Ensayos PLT Irregulares</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-300">
            <span>Campaña</span>
            <select
              value={campana}
              onChange={(e) => setCampana(e.target.value)}
              className="min-w-28 rounded-lg border border-navy-700/70 bg-navy-900/40 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
            >
              <option value="">Todas</option>
              {(data?.catalogs.campanas ?? []).map((c) => (
                <option key={c.id} value={c.anio}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-sm font-semibold text-slate-300">
            <span>Proyecto</span>
            <select
              value={proyecto}
              onChange={(e) => setProyecto(e.target.value)}
              className="min-w-32 rounded-lg border border-navy-700/70 bg-navy-900/40 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:outline-none focus:ring-1 focus:ring-violet-500/50"
            >
              <option value="">Todos</option>
              {projectOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          {onNewRegister && (
            <button
              type="button"
              onClick={onNewRegister}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-violet-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
            >
              <Plus size={14} aria-hidden="true" />
              <span>Nuevo Registro</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Hero Card clickable -> Explorador Global */}
      <button
        type="button"
        onClick={() => onExplore(basePreset)}
        className="glass-panel group flex w-full flex-wrap items-center justify-between gap-4 rounded-xl border border-navy-800 border-l-4 border-l-violet-500 px-4 py-4 text-left transition-colors hover:border-violet-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 sm:px-6"
      >
        <span className="flex items-center gap-3 sm:gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-200">
            <Database size={23} aria-hidden="true" />
          </span>
          <span>
            <span className="block text-base font-black leading-tight text-slate-100 sm:text-lg">
              Total de ensayos
            </span>
            <span className="mt-1 block text-xs font-medium text-slate-400">
              {loading
                ? 'Cargando resumen…'
                : `${data?.cobertura.campanas ?? 0} campañas · ${fmtInt.format(data?.cobertura.ventanas ?? 0)} ventanas vinculadas`}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-2">
          <strong className="text-lg font-black tabular-nums text-slate-100 sm:text-xl">
            {data ? fmtInt.format(totalAll) : '—'}
          </strong>
          <ChevronRight
            size={19}
            className="text-slate-400 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </button>

      {/* Fila de 6 KPIs clave con estructura tipo AssayTypeCards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400">
            <span>Indicadores geotécnicos y cobertura</span>
          </h3>
          <button
            type="button"
            onClick={() => onExplore(basePreset)}
            className="flex items-center gap-1 text-xs font-bold text-violet-600 hover:text-violet-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 rounded px-1 dark:text-violet-400 dark:hover:text-violet-300"
          >
            <span>Explorar registros</span>
            <ChevronRight size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {/* 1. Is(50) Promedio + locator min..max */}
          <article className="glass-panel flex min-h-36 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-4 text-left">
            <span className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-700 px-2 py-1.5 text-xs font-extrabold text-white">
                <Activity size={14} aria-hidden="true" /> Is(50)
              </span>
              <span className="font-mono text-xs font-bold text-slate-400">MPa</span>
            </span>
            <span className="block">
              <span className="block font-mono text-2xl font-black leading-tight text-slate-100">
                {data?.metricas_tipo_m.is50_prom != null ? data.metricas_tipo_m.is50_prom.toFixed(2) : '—'}
              </span>
              <span className="mt-1 block text-[13px] font-bold leading-snug text-slate-200">
                Is(50) promedio
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-400">
                Factor K prom.: {data?.metricas_tipo_m.factor_k_prom ?? '—'}
              </span>
            </span>
            <RangeLocatorBar
              min={data?.metricas_tipo_m.is50_min}
              max={data?.metricas_tipo_m.is50_max}
              avg={data?.metricas_tipo_m.is50_prom}
              accentBar="bg-sky-600 dark:bg-sky-500"
              accentPin="bg-sky-500 dark:bg-sky-300"
              decimals={2}
            />
          </article>

          {/* 2. UCS Promedio + locator min..max */}
          <article className="glass-panel flex min-h-36 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-4 text-left">
            <span className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-700 px-2 py-1.5 text-xs font-extrabold text-white">
                <Gauge size={14} aria-hidden="true" /> UCS
              </span>
              <span className="font-mono text-xs font-bold text-slate-400">
                {data?.metricas_tipo_m.ucs_cv != null ? `CV ${data.metricas_tipo_m.ucs_cv}%` : 'MPa'}
              </span>
            </span>
            <span className="block">
              <span className="block font-mono text-2xl font-black leading-tight text-slate-100">
                {data?.metricas_tipo_m.ucs_prom != null ? data.metricas_tipo_m.ucs_prom.toFixed(1) : '—'}
              </span>
              <span className="mt-1 block text-[13px] font-bold leading-snug text-slate-200">
                UCS promedio (M)
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-400">
                Mediana: {data?.metricas_tipo_m.ucs_mediana ?? '—'} MPa
              </span>
            </span>
            <RangeLocatorBar
              min={data?.metricas_tipo_m.ucs_min}
              max={data?.metricas_tipo_m.ucs_max}
              avg={data?.metricas_tipo_m.ucs_prom}
              accentBar="bg-amber-600 dark:bg-amber-500"
              accentPin="bg-amber-500 dark:bg-amber-300"
              decimals={0}
            />
          </article>

          {/* 3. ISRM Predominante + espectro R0..R6 */}
          <button
            type="button"
            onClick={() => focusChartSection('isrm')}
            title="Enfocar gráfico de clases ISRM"
            className="glass-panel group flex min-h-36 cursor-pointer flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-4 text-left transition-all hover:border-emerald-500/40 hover:bg-navy-900/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 active:scale-[0.98]"
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-2 py-1.5 text-xs font-extrabold text-white">
                <Shield size={14} aria-hidden="true" /> ISRM
              </span>
              <span className="font-mono text-xs font-bold text-slate-400">
                {isrmPred ? `${isrmPred.pct}%` : '—'}
              </span>
            </span>
            <span className="block">
              <span className="block font-mono text-2xl font-black leading-tight text-slate-100">
                {isrmPred ? isrmPred.indice : '—'}
              </span>
              <span className="mt-1 block text-[13px] font-bold leading-snug text-slate-200">
                Resistencia predominante
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-400">
                {isrmPred ? `${isrmPred.denominacion} · ${fmtInt.format(isrmPred.ensayos)}` : 'Sin datos'}
              </span>
            </span>
            <span className="block w-full">
              <span className="flex h-1.5 w-full overflow-hidden rounded-full bg-navy-900" aria-hidden="true">
                {(data?.por_isrm ?? [])
                  .filter((b) => b.indice !== 'Suelo')
                  .map((b) => {
                    const share = totalM > 0 ? (b.ensayos / totalM) * 100 : 0;
                    if (share <= 0) return null;
                    const palette = ISRM_PALETTE[b.indice] || ISRM_PALETTE['Sin clase'];
                    return (
                      <span
                        key={b.indice}
                        className={`h-full ${palette.bar}`}
                        style={{ width: `${share}%` }}
                      />
                    );
                  })}
              </span>
              <span className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>R0</span>
                <span>R3</span>
                <span>R6</span>
              </span>
            </span>
          </button>

          {/* 4. Unidad Litológica Predominante + composición con colores Logueo */}
          <button
            type="button"
            onClick={() => focusChartSection('unit')}
            title="Enfocar gráfico de tipo litológico"
            className="glass-panel group flex min-h-36 cursor-pointer flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-4 text-left transition-all hover:border-rose-500/40 hover:bg-navy-900/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 active:scale-[0.98]"
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-700 px-2 py-1.5 text-xs font-extrabold text-white">
                <Pickaxe size={14} aria-hidden="true" /> ROCA
              </span>
              <span className="font-mono text-xs font-bold text-slate-400">
                {unitPred ? `${unitPred.pct}%` : '—'}
              </span>
            </span>
            <span className="block">
              <span className="block truncate font-mono text-lg font-black leading-tight tracking-tight text-slate-100">
                {unitPred ? unitPred.grupo : '—'}
              </span>
              <span className="mt-1 block text-[13px] font-bold leading-snug text-slate-200">
                Unidad predominante
              </span>
              <span className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                {unitPred?.lito_top ? (
                  <>
                    <PltLithoBadge code={unitPred.lito_top} proyecto={proyecto} grupo={unitPred.grupo} size="xs" />
                    <span>· {fmtInt.format(unitPred.ensayos)}</span>
                  </>
                ) : (
                  'Sin clasificar'
                )}
              </span>
            </span>
            <span className="block w-full">
              <span className="flex h-1.5 w-full overflow-hidden rounded-full bg-navy-900" aria-hidden="true">
                {unitsList.map((u) => {
                  const pal = LITHOLOGY_UNIT_PALETTE[u.grupo];
                  return (
                    <span
                      key={u.grupo}
                      className={`h-full ${pal?.bar ?? 'bg-slate-500'}`}
                      style={{ width: `${u.pct}%` }}
                    />
                  );
                })}
              </span>
              <span className="mt-1 block truncate font-mono text-[10px] text-slate-400">
                {unitsList.slice(0, 3).map((u) => `${u.grupo.slice(0, 4)} ${u.pct}%`).join(' · ')}
              </span>
            </span>
          </button>

          {/* 5. Ancho W Promedio + locator min..max */}
          <article className="glass-panel flex min-h-36 flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-4 text-left">
            <span className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-cyan-800 px-2 py-1.5 text-xs font-extrabold text-white">
                <Ruler size={14} aria-hidden="true" /> ANCHO W
              </span>
              <span className="font-mono text-xs font-bold text-slate-400">cm</span>
            </span>
            <span className="block">
              <span className="block font-mono text-2xl font-black leading-tight text-slate-100">
                {data?.geometria?.w_prom != null ? data.geometria.w_prom.toFixed(2) : '—'}
              </span>
              <span className="mt-1 block text-[13px] font-bold leading-snug text-slate-200">
                Ancho W promedio
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-400">
                Espesor D prom.: {data?.geometria?.d_prom != null ? `${data.geometria.d_prom.toFixed(2)} cm` : '—'}
              </span>
            </span>
            <RangeLocatorBar
              min={data?.geometria?.w_min}
              max={data?.geometria?.w_max}
              avg={data?.geometria?.w_prom}
              accentBar="bg-cyan-700 dark:bg-cyan-500"
              accentPin="bg-cyan-600 dark:bg-cyan-300"
              decimals={1}
            />
          </article>

          {/* 6. Cobertura de Ventanas + Sectores */}
          <button
            type="button"
            onClick={() => onExplore(basePreset)}
            className="glass-panel group flex min-h-36 cursor-pointer flex-col justify-between gap-2 rounded-xl border border-navy-800 bg-navy-950/25 p-4 text-left transition-all hover:border-violet-500/40 hover:bg-navy-900/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 active:scale-[0.98]"
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-violet-700 px-2 py-1.5 text-xs font-extrabold text-white">
                <MapPin size={14} aria-hidden="true" /> COBERTURA
              </span>
              <span className="font-mono text-xs font-bold text-slate-400">{pctVinculado}%</span>
            </span>
            <span className="block">
              <span className="block font-mono text-2xl font-black leading-tight text-slate-100">
                {data ? fmtInt.format(data.cobertura.ventanas ?? 0) : '—'}
              </span>
              <span className="mt-1 block text-[13px] font-bold leading-snug text-slate-200">
                Ventanas con PLT
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-400">
                {data?.cobertura.sectores ?? 0} sectores · {data?.cobertura.litologias ?? 0} litologías
              </span>
            </span>
            <span className="block w-full">
              <span className="block h-1.5 w-full overflow-hidden rounded-full bg-navy-900" aria-hidden="true">
                <span
                  className="block h-full rounded-full bg-violet-600 transition-all duration-500 dark:bg-violet-400"
                  style={{ width: `${Math.min(100, pctVinculado)}%` }}
                />
              </span>
              <span className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>{fmtInt.format(vinculados)} vinc.</span>
                <span>{fmtInt.format(Math.max(0, totalAll - vinculados))} s/v</span>
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* Gráficos principales fila 1: Campaña (simple) y Zona */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <ChartCard
          title="Distribución"
          subtitle="Ensayos por campaña anual"
          icon={<CalendarDays size={18} className="text-violet-600 dark:text-violet-300" />}
        >
          {data?.por_campana?.length ? (
            <CampaignColumnChart
              data={data.por_campana}
              onSelectCampaign={(anio) => onExplore({ ...basePreset, campana: anio })}
            />
          ) : (
            <ChartStatus loading={loading} available={Boolean(data?.por_campana)} />
          )}
        </ChartCard>

        <ChartCard
          title="Distribución"
          subtitle="Ensayos por zona (sector geotécnico)"
          icon={<MapPin size={18} className="text-emerald-600 dark:text-emerald-300" />}
        >
          {zoneRows.length ? (
            <HorizontalBarChart
              rows={zoneRows}
              barColor="bg-emerald-600 dark:bg-emerald-400"
              axisLabel="Ensayos"
              onSelectRow={(sectorKey) => onExplore({ ...basePreset, sector: sectorKey })}
            />
          ) : (
            <ChartStatus loading={loading} available={Boolean(data?.por_zona)} />
          )}
        </ChartCard>
      </div>

      {/* Gráficos fila 2: Tipo Litológico (colores UI naturales) e ISRM */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <div
          ref={unitChartRef}
          tabIndex={-1}
          className={`h-full rounded-xl transition-all duration-300 focus:outline-none ${
            focusedChart === 'unit' ? 'ring-2 ring-sky-500/80 shadow-[0_0_24px_rgba(14,165,233,0.22)]' : ''
          }`}
        >
          <ChartCard
            title="Distribución"
            subtitle="Ensayos por tipo litológico"
            icon={<Layers size={18} className="text-sky-700 dark:text-sky-300" />}
          >
            {unitRows.length ? (
              <HorizontalBarChart
                rows={unitRows}
                axisLabel="Ensayos"
                onSelectRow={(grupoKey) => onExplore({ ...basePreset, tipo_litologico: grupoKey })}
                getTooltip={(row: any) => {
                  const parts = [`${row.label} · ${fmtInt.format(row.value)} (${row.pct}%)`];
                  if (row.ucsProm != null) parts.push(`UCS prom. ${row.ucsProm} MPa`);
                  if (row.litoTop) parts.push(`Lito top: ${row.litoTop}`);
                  return parts.join(' · ');
                }}
              />
            ) : (
              <ChartStatus loading={loading} available={Boolean(data?.por_unidad)} />
            )}
          </ChartCard>
        </div>

        <div
          ref={isrmChartRef}
          tabIndex={-1}
          className={`h-full rounded-xl transition-all duration-300 focus:outline-none ${
            focusedChart === 'isrm' ? 'ring-2 ring-emerald-500/80 shadow-[0_0_24px_rgba(16,185,129,0.22)]' : ''
          }`}
        >
          <ChartCard
            title="Distribución"
            subtitle="Clases de resistencia ISRM (Tipo M)"
            icon={<Shield size={18} className="text-amber-600 dark:text-amber-300" />}
          >
            {data?.por_isrm?.length ? (
              <IsrmColumnChart
                data={data.por_isrm.filter((b) => b.indice !== 'Suelo' || b.ensayos > 0)}
                totalM={totalM}
                onSelectIsrm={(indice) => onExplore({ ...basePreset, tipo_fractura: 'M', isrm: indice })}
              />
            ) : (
              <ChartStatus loading={loading} available={Boolean(data?.por_isrm)} />
            )}
          </ChartCard>
        </div>
      </div>

      {/* Tabla inferior: Muestras Geotécnicas Recientes */}
      <div className="glass-panel space-y-4 rounded-xl border border-navy-800 bg-navy-950/15 p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-100">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>Muestras Geotécnicas Recientes</span>
            </h3>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
              Últimos registros procesados en plt.EnsayoPLT
            </p>
          </div>
          <button
            type="button"
            onClick={() => onExplore(basePreset)}
            className="flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-bold text-violet-700 shadow-sm transition-all hover:bg-violet-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 active:scale-95 dark:text-violet-300"
          >
            <span>Ver Toda la Matriz</span>
            <ChevronRight size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] table-fixed border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-navy-800 bg-navy-900/80 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="w-[13%] whitespace-nowrap px-3 py-2.5">Celda de Mapeo</th>
                <th className="w-[15%] whitespace-nowrap px-3 py-2.5">Código Muestra</th>
                <th className="w-[11%] whitespace-nowrap px-3 py-2.5 text-center">Is(50)</th>
                <th className="w-[11%] whitespace-nowrap px-3 py-2.5 text-center">UCS</th>
                <th className="w-[14%] whitespace-nowrap px-3 py-2.5">Sector</th>
                <th className="w-[13%] whitespace-nowrap px-3 py-2.5">Proyecto</th>
                <th className="w-[10%] whitespace-nowrap px-3 py-2.5 text-center">Campaña</th>
                <th className="w-[13%] whitespace-nowrap px-3 py-2.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-900 font-sans text-slate-300">
              {loading && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Cargando muestras recientes…
                  </td>
                </tr>
              )}
              {!loading && (data?.recientes ?? []).map((rec) => {
                const targetCell = rec.celda_mapeo || rec.codigo_muestra || '';
                return (
                  <tr key={rec.id ?? rec.codigo_muestra} className="transition-colors hover:bg-navy-900/40">
                    <td className="truncate whitespace-nowrap px-3 py-2.5 font-bold text-slate-100">{rec.celda_mapeo || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate font-mono font-semibold text-violet-700 dark:text-violet-300">
                          {rec.codigo_muestra || '—'}
                        </span>
                        {rec.litologia_1 && (
                          <PltLithoBadge
                            code={rec.litologia_1}
                            proyecto={rec.proyecto}
                            grupo={rec.tipo_litologico}
                            size="xs"
                          />
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono tabular-nums text-sky-700 dark:text-sky-300">
                      {typeof rec.is_50 === 'number' ? `${rec.is_50.toFixed(2)} MPa` : '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono font-bold tabular-nums text-slate-100">
                      {typeof rec.ucs === 'number' ? `${rec.ucs.toFixed(1)} MPa` : '—'}
                    </td>
                    <td className="truncate whitespace-nowrap px-3 py-2.5 font-mono text-slate-300">{rec.sector_geotecnico || '—'}</td>
                    <td className="truncate whitespace-nowrap px-3 py-2.5 text-slate-400">{rec.proyecto || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono text-slate-400">{rec.campana ?? '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={!targetCell}
                        onClick={() => targetCell && onOpenCell(targetCell)}
                        className="inline-flex items-center gap-1 rounded-lg border border-violet-500/25 bg-violet-500/10 px-2.5 py-1 text-[11px] font-bold text-violet-700 transition-all hover:bg-violet-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-40 dark:text-violet-300"
                      >
                        <span>Inspeccionar</span>
                        <ChevronRight size={12} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!loading && !(data?.recientes?.length) && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No se encontraron registros en la base de datos.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
