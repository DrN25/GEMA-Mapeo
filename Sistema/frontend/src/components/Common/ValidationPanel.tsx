import { useState, type ReactNode } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CircleSlash,
  CheckCircle,
  Minimize2,
  MapPin,
  Tag,
  ArrowLeftRight,
  RotateCcw,
} from 'lucide-react';
import type { QaQcAlert } from '../../utils/qaQcRules';
import { PLT_FIELD_LABELS } from '../../utils/mandatoryRules';

interface ValidationPanelProps {
  alerts: QaQcAlert[];
  onFocusField: (fieldId: string) => void;
  moduleLabel?: string;
}

type GroupKey = 'CRITICA' | 'ADVERTENCIA' | 'VACIO';

const normalizeAlertGroup = (rawType: string): GroupKey => {
  const upper = (rawType || '').toUpperCase();
  if (upper === 'CRITICA' || upper === 'CRITICAL' || upper === 'ALERTA') return 'CRITICA';
  if (upper === 'ADVERTENCIA' || upper === 'WARNING') return 'ADVERTENCIA';
  return 'VACIO';
};

export default function ValidationPanel({ alerts, onFocusField, moduleLabel }: ValidationPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<'ALL' | GroupKey>('ALL');
  const [moduleFilter, setModuleFilter] = useState<string>('ALL');
  const [position, setPosition] = useState<'left' | 'right'>(() => {
    try {
      return (localStorage.getItem('geotech_qaqc_panel_pos') as 'left' | 'right') || 'right';
    } catch {
      return 'right';
    }
  });

  const togglePosition = () => {
    const newPos = position === 'right' ? 'left' : 'right';
    setPosition(newPos);
    try {
      localStorage.setItem('geotech_qaqc_panel_pos', newPos);
    } catch {
      // ignore
    }
  };

  const getAlertContext = (fieldId: string): { tab: string; column: string; row?: number | null } => {
    if (!fieldId) return { tab: 'Mapeo', column: 'General' };

    if (fieldId.startsWith('header-')) {
      const parts = fieldId.split('-');
      const colName = parts[1] || '';
      let column = 'Cabecera';
      if (colName === 'celda') column = 'Celda';
      else if (colName === 'este_from') column = 'Este FROM';
      else if (colName === 'norte_from') column = 'Norte FROM';
      else if (colName === 'cota_from') column = 'Cota FROM';
      else if (colName === 'este_to') column = 'Este TO';
      else if (colName === 'norte_to') column = 'Norte TO';
      else if (colName === 'cota_to') column = 'Cota TO';
      else if (colName === 'altura') column = 'Altura';
      else if (colName === 'largo') column = 'Dist. Celda';
      else if (colName === 'dip_talud') column = 'Dip Talud';
      else if (colName === 'dipdir_talud') column = 'DipDir Talud';
      else if (colName === 'dip_hw') column = 'Dip HW';
      else if (colName === 'az_hw') column = 'Azimut HW';
      else if (colName === 'fase') column = 'Fase';
      else if (colName === 'nivel') column = 'Nivel';
      else if (colName === 'fecha') column = 'Fecha';
      else if (colName === 'campania') column = 'Campaña';
      else if (
        colName === 'lito_1' ||
        colName === 'lito_2' ||
        colName === 'lito_3' ||
        colName === 'unidad_litologica'
      ) {
        column = 'Litología';
      } else if (colName === 'gsi_visual') column = 'GSI Visual';
      return { tab: 'Cabecera', column };
    }

    if (fieldId.startsWith('plt-')) {
      const parsed = /^plt-(.+)-(\d+)$/.exec(fieldId);
      const colName = parsed ? parsed[1] : fieldId.replace(/^plt-/, '');
      const rawRow = parsed ? Number(parsed[2]) : NaN;
      return {
        tab: 'PLT',
        column: PLT_FIELD_LABELS[colName] || colName || 'General',
        row: Number.isFinite(rawRow) ? rawRow + 1 : null,
      };
    }

    if (fieldId.startsWith('joint-')) {
      const parts = fieldId.split('-');
      const colName = parts[1] || '';
      const rawRow = parts[2] !== undefined ? Number(parts[2]) : NaN;
      let column = 'Discontinuidad';
      switch (colName) {
        case 'distancia': column = 'Distancia'; break;
        case 'dip': column = 'Buzamiento (Dip)'; break;
        case 'dip_dir': column = 'Buz. Dir. (DipDir)'; break;
        case 'espaciamiento': column = 'Espaciamiento'; break;
        case 'n_estructuras': column = 'Cantidad (N)'; break;
        case 'abertura': column = 'Abertura'; break;
        case 'espesor': column = 'Espesor'; break;
        case 'continuidad': column = 'Persistencia'; break;
        case 'jrc': column = 'JRC'; break;
        case 'rugosidad': column = 'Rugosidad'; break;
      }
      return { tab: 'Estructuras', column, row: Number.isFinite(rawRow) ? rawRow + 1 : null };
    }

    return { tab: 'Mapeo', column: 'General' };
  };

  const criticalAlerts = alerts.filter((a) => normalizeAlertGroup(a.type) === 'CRITICA');
  const warningAlerts = alerts.filter((a) => normalizeAlertGroup(a.type) === 'ADVERTENCIA');
  const vacioAlerts = alerts.filter((a) => normalizeAlertGroup(a.type) === 'VACIO');

  const criticalCount = criticalAlerts.length;
  const warningCount = warningAlerts.length;
  const vacioCount = vacioAlerts.length;
  const totalCount = alerts.length;

  const moduleCounts = alerts.reduce<Record<string, number>>((acc, a) => {
    const tab = getAlertContext(a.fieldId).tab;
    acc[tab] = (acc[tab] || 0) + 1;
    return acc;
  }, {});
  const availableModules = ['Cabecera', 'Estructuras', 'PLT', 'Mapeo'].filter(
    (m) => (moduleCounts[m] || 0) > 0
  );
  const activeModuleFilter = moduleFilter !== 'ALL' && !moduleCounts[moduleFilter] ? 'ALL' : moduleFilter;
  const hasActiveFilter = severityFilter !== 'ALL' || activeModuleFilter !== 'ALL';

  const matchesModule = (a: QaQcAlert) =>
    activeModuleFilter === 'ALL' || getAlertContext(a.fieldId).tab === activeModuleFilter;

  // Prioridad del botón flotante: CRITICA > VACIO > ADVERTENCIA > OK
  const status =
    criticalCount > 0 ? 'critical'
    : vacioCount > 0 ? 'vacio'
    : warningCount > 0 ? 'warning'
    : 'ok';
  const primaryBadgeCount =
    status === 'critical' ? criticalCount
    : status === 'vacio' ? vacioCount
    : status === 'warning' ? warningCount
    : 0;

  if (!isOpen) {
    const statusStyles: Record<string, { btn: string; ping: string; icon: ReactNode; badge: string }> = {
      critical: {
        btn: 'bg-red-500/10 border-red-500/40 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.22)] hover:shadow-[0_0_25px_rgba(239,68,68,0.45)]',
        ping: 'bg-red-500',
        icon: <AlertOctagon size={24} className="animate-pulse" />,
        badge: 'bg-red-600 border-red-400 text-white',
      },
      vacio: {
        btn: 'bg-violet-500/10 border-violet-500/40 text-violet-400 shadow-[0_0_20px_rgba(139,92,246,0.22)] hover:shadow-[0_0_25px_rgba(139,92,246,0.45)]',
        ping: 'bg-violet-500',
        icon: <CircleSlash size={24} className="animate-pulse" />,
        badge: 'bg-violet-600 border-violet-400 text-white',
      },
      warning: {
        btn: 'bg-amber-500/10 border-amber-500/40 text-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.22)] hover:shadow-[0_0_25px_rgba(245,158,11,0.45)]',
        ping: 'bg-amber-500',
        icon: <AlertTriangle size={24} />,
        badge: 'bg-amber-400 border-amber-500 text-[#0f172a]',
      },
      ok: {
        btn: 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.2)] hover:shadow-[0_0_25px_rgba(16,185,129,0.35)]',
        ping: 'bg-emerald-500',
        icon: <CheckCircle size={24} />,
        badge: '',
      },
    };
    const s = statusStyles[status];

    return (
      <div
        className={`qaqc-float-widget view-modal fixed bottom-6 ${
          position === 'right' ? 'right-6' : 'left-6'
        } z-50 flex items-center gap-1.5 group transition-all duration-300`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            togglePosition();
          }}
          className={`qaqc-float-swap w-6 h-6 rounded-full bg-white dark:bg-[#0b1528] border border-cyan-500/50 dark:border-cyan-500/35 hover:border-cyan-600 dark:hover:border-cyan-400 text-cyan-700 dark:text-cyan-400 flex items-center justify-center shadow-md transition-all duration-300 opacity-75 group-hover:opacity-100 active:scale-90 z-50 cursor-pointer ${
            position === 'right' ? 'order-first' : 'order-last'
          }`}
          title="Mover panel al lado opuesto"
        >
          <ArrowLeftRight size={11} />
        </button>

        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className={`qaqc-float-btn qaqc-float-${status} relative w-14 h-14 rounded-full flex items-center justify-center border shadow-2xl transition-all duration-300 hover:scale-110 active:scale-95 backdrop-blur cursor-pointer ${s.btn}`}
          title={
            totalCount > 0
              ? `${criticalCount} críticas · ${vacioCount} vacíos · ${warningCount} advertencias (${totalCount} total). Haz clic para expandir.`
              : 'Sin inconsistencias QA/QC. Haz clic para expandir.'
          }
        >
          {totalCount > 0 && (
            <span className={`absolute inset-0 rounded-full animate-ping opacity-20 group-hover:opacity-35 ${s.ping}`} />
          )}

          {s.icon}

          {primaryBadgeCount > 0 && (
            <span
              className={`absolute -top-1.5 -right-1.5 min-w-6 h-6 px-1.5 rounded-full text-xs font-black flex items-center justify-center border shadow-md ${s.badge}`}
            >
              {primaryBadgeCount}
            </span>
          )}
        </button>
      </div>
    );
  }

  const groups: {
    key: GroupKey;
    items: QaQcAlert[];
    title: string;
    label: string;
    icon: ReactNode;
    cardCls: string;
    badgeCls: string;
  }[] = [
    {
      key: 'CRITICA',
      items: severityFilter === 'ALL' || severityFilter === 'CRITICA' ? criticalAlerts.filter(matchesModule) : [],
      title: 'Alertas Críticas',
      label: 'Crítico',
      icon: <AlertOctagon size={14} className="text-red-700 dark:text-red-400 shrink-0 mt-0.5" />,
      cardCls: 'bg-red-50 dark:bg-red-500/10 border-red-300 dark:border-red-500/35 text-[#0f172a] dark:text-slate-100 hover:bg-red-100 dark:hover:bg-red-500/15',
      badgeCls: 'bg-red-100 dark:bg-red-500/20 border-red-300 dark:border-red-500/40 text-red-800 dark:text-red-300',
    },
    {
      key: 'ADVERTENCIA',
      items: severityFilter === 'ALL' || severityFilter === 'ADVERTENCIA' ? warningAlerts.filter(matchesModule) : [],
      title: 'Advertencias',
      label: 'Aviso',
      icon: <AlertTriangle size={14} className="text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />,
      cardCls: 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/35 text-[#0f172a] dark:text-slate-100 hover:bg-amber-100 dark:hover:bg-amber-500/15',
      badgeCls: 'bg-amber-100 dark:bg-amber-500/20 border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-300',
    },
    {
      key: 'VACIO',
      items: severityFilter === 'ALL' || severityFilter === 'VACIO' ? vacioAlerts.filter(matchesModule) : [],
      title: 'Campos Vacíos',
      label: 'Vacío',
      icon: <CircleSlash size={14} className="text-violet-700 dark:text-violet-400 shrink-0 mt-0.5" />,
      cardCls: 'bg-violet-50 dark:bg-violet-500/10 border-violet-300 dark:border-violet-500/35 text-[#0f172a] dark:text-slate-100 hover:bg-violet-100 dark:hover:bg-violet-500/15',
      badgeCls: 'bg-violet-100 dark:bg-violet-500/20 border-violet-300 dark:border-violet-500/40 text-violet-900 dark:text-violet-300',
    },
  ];
  const filteredTotalCount = groups.reduce((acc, g) => acc + g.items.length, 0);

  return (
    <div
      className={`view-modal fixed bottom-6 ${
        position === 'right' ? 'right-6' : 'left-6'
      } z-50 w-[22rem] max-w-[calc(100vw-2rem)] bg-white/95 dark:bg-[#091224]/95 rounded-xl border border-[#cbd5e1] dark:border-[#1e3a5f] text-[#0f172a] dark:text-[#f1f5f9] shadow-2xl p-4 flex flex-col max-h-[440px] overflow-hidden select-none backdrop-blur animate-fade-in-up`}
    >
      {/* Header */}
      <div className="flex flex-col gap-2 pb-2.5 border-b border-[#e2e8f0] dark:border-[#182947]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-black text-[#334155] dark:text-[#cbd5e1] uppercase tracking-wider truncate">
              Validaciones QA/QC
            </span>
            {moduleLabel && (
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-cyan-100 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/30 uppercase tracking-wider shrink-0">
                {moduleLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={togglePosition}
              className="p-1 rounded-md text-cyan-700 dark:text-cyan-400 hover:bg-cyan-100 dark:hover:bg-cyan-500/10 transition-colors cursor-pointer"
              title="Mover panel al lado opuesto"
            >
              <ArrowLeftRight size={13} />
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-md text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9] hover:bg-[#f1f5f9] dark:hover:bg-[#14233f] transition-colors cursor-pointer"
              title="Minimizar panel"
            >
              <Minimize2 size={14} />
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 flex-wrap items-center">
          {criticalCount > 0 && (
            <button
              type="button"
              onClick={() => setSeverityFilter((prev) => (prev === 'CRITICA' ? 'ALL' : 'CRITICA'))}
              aria-pressed={severityFilter === 'CRITICA'}
              title="Filtrar solo alertas críticas"
              className={`bg-red-100 dark:bg-red-500/20 border border-red-300 dark:border-red-500/40 text-red-800 dark:text-red-300 text-xs font-bold px-2 py-0.5 rounded-md cursor-pointer transition-all ${
                severityFilter === 'CRITICA'
                  ? 'ring-2 ring-red-500 dark:ring-red-400 scale-[1.03]'
                  : severityFilter !== 'ALL'
                  ? 'opacity-50 hover:opacity-100'
                  : 'hover:bg-red-200 dark:hover:bg-red-500/30'
              }`}
            >
              {criticalCount} CRÍT
            </button>
          )}
          {warningCount > 0 && (
            <button
              type="button"
              onClick={() => setSeverityFilter((prev) => (prev === 'ADVERTENCIA' ? 'ALL' : 'ADVERTENCIA'))}
              aria-pressed={severityFilter === 'ADVERTENCIA'}
              title="Filtrar solo advertencias"
              className={`bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-300 text-xs font-bold px-2 py-0.5 rounded-md cursor-pointer transition-all ${
                severityFilter === 'ADVERTENCIA'
                  ? 'ring-2 ring-amber-500 dark:ring-amber-400 scale-[1.03]'
                  : severityFilter !== 'ALL'
                  ? 'opacity-50 hover:opacity-100'
                  : 'hover:bg-amber-200 dark:hover:bg-amber-500/30'
              }`}
            >
              {warningCount} ADV
            </button>
          )}
          {vacioCount > 0 && (
            <button
              type="button"
              onClick={() => setSeverityFilter((prev) => (prev === 'VACIO' ? 'ALL' : 'VACIO'))}
              aria-pressed={severityFilter === 'VACIO'}
              title="Filtrar solo campos vacíos"
              className={`bg-violet-100 dark:bg-violet-500/20 border border-violet-300 dark:border-violet-500/40 text-violet-900 dark:text-violet-300 text-xs font-bold px-2 py-0.5 rounded-md cursor-pointer transition-all ${
                severityFilter === 'VACIO'
                  ? 'ring-2 ring-violet-500 dark:ring-violet-400 scale-[1.03]'
                  : severityFilter !== 'ALL'
                  ? 'opacity-50 hover:opacity-100'
                  : 'hover:bg-violet-200 dark:hover:bg-violet-500/30'
              }`}
            >
              {vacioCount} VACÍO
            </button>
          )}
          {totalCount === 0 && (
            <span className="bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold px-2 py-0.5 rounded-md">
              CONSISTENTE
            </span>
          )}
        </div>
      </div>

      {/* Filtros por Módulo / Severidad */}
      {totalCount > 0 && (
        <div className="flex items-center gap-1 flex-wrap pt-2.5 pb-1.5 border-b border-[#e2e8f0] dark:border-[#182947]">
          <button
            type="button"
            onClick={() => {
              setModuleFilter('ALL');
              setSeverityFilter('ALL');
            }}
            className={`px-2 py-0.5 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
              !hasActiveFilter
                ? 'bg-cyan-100 dark:bg-cyan-500/20 border-cyan-400 dark:border-cyan-500/50 text-cyan-900 dark:text-cyan-300'
                : 'bg-[#f8fafc] dark:bg-[#0d1930] border-[#cbd5e1] dark:border-[#1e3354] text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9]'
            }`}
          >
            Todos ({totalCount})
          </button>
          {availableModules.map((mod) => {
            const active = activeModuleFilter === mod;
            return (
              <button
                key={mod}
                type="button"
                onClick={() => setModuleFilter(active ? 'ALL' : mod)}
                aria-pressed={active}
                className={`px-2 py-0.5 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-100 dark:bg-cyan-500/20 border-cyan-400 dark:border-cyan-500/50 text-cyan-900 dark:text-cyan-300 ring-1 ring-cyan-500/40'
                    : 'bg-[#f8fafc] dark:bg-[#0d1930] border-[#cbd5e1] dark:border-[#1e3354] text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9]'
                }`}
              >
                {mod} ({moduleCounts[mod]})
              </button>
            );
          })}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSeverityFilter('ALL');
                setModuleFilter('ALL');
              }}
              className="ml-auto inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-semibold text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f1f5f9] cursor-pointer"
              title="Restablecer filtros"
            >
              <RotateCcw size={11} />
              Limpiar
            </button>
          )}
        </div>
      )}

      {/* Alert List agrupada por tipo (tarjetas coloreadas de alto contraste) */}
      <div className="flex-1 overflow-y-auto mt-3 space-y-3 pr-1">
        {totalCount === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <CheckCircle size={36} className="text-emerald-600 dark:text-emerald-400 mb-2" />
            <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">Sin inconsistencias</p>
            <p className="text-xs mt-0.5 text-[#475569] dark:text-[#94a3b8]">
              El mapeo cumple con la consistencia geométrica y física.
            </p>
          </div>
        ) : filteredTotalCount === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[#0f172a] dark:text-[#f1f5f9]">Sin alertas para el filtro actual</p>
            <button
              type="button"
              onClick={() => {
                setSeverityFilter('ALL');
                setModuleFilter('ALL');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-100 dark:bg-cyan-500/15 border border-cyan-300 dark:border-cyan-500/40 text-cyan-800 dark:text-cyan-300 text-xs font-bold hover:bg-cyan-200 dark:hover:bg-cyan-500/25 cursor-pointer"
            >
              <RotateCcw size={12} />
              Mostrar todas ({totalCount})
            </button>
          </div>
        ) : (
          groups.map((group) => {
            if (group.items.length === 0) return null;
            return (
              <div key={group.key} className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#475569] dark:text-[#94a3b8]">
                  {group.icon}
                  <span>{group.title}</span>
                  <span className="ml-auto text-xs font-bold px-1.5 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#11203b] border border-[#cbd5e1] dark:border-[#243c63] text-[#1e293b] dark:text-[#e2e8f0]">
                    {group.items.length}
                  </span>
                </div>
                {group.items.map((alert, idx) => {
                  const context = getAlertContext(alert.fieldId);
                  return (
                    <div
                      key={`${group.key}-${idx}`}
                      onClick={() => onFocusField(alert.fieldId)}
                      className={`p-3 rounded-lg border text-left cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] ${group.cardCls}`}
                    >
                      <div className="flex gap-2.5 items-start">
                        {group.icon}
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <span
                              className={`inline-flex items-center text-xs font-bold px-1.5 py-0.5 rounded-full border ${group.badgeCls}`}
                            >
                              {group.label}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-1.5 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#11203b] border border-[#cbd5e1] dark:border-[#243c63] text-[#1e293b] dark:text-[#e2e8f0]">
                              <MapPin size={9} className="text-cyan-700 dark:text-cyan-400 shrink-0" />
                              {context.tab}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-1.5 py-0.5 rounded-full bg-cyan-100 dark:bg-cyan-500/10 border border-cyan-300 dark:border-cyan-500/30 text-cyan-900 dark:text-cyan-300">
                              <Tag size={9} className="shrink-0" />
                              {context.column}
                            </span>
                            {context.row !== undefined && context.row !== null && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold px-1.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-500/10 border border-violet-300 dark:border-violet-500/30 text-violet-900 dark:text-violet-300">
                                Fila {context.row}
                              </span>
                            )}
                          </div>
                          <p className="text-xs leading-snug text-[#0f172a] dark:text-[#e2e8f0] font-medium">
                            {alert.message}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
