import React from 'react';
import { Eye, EyeOff, Filter, Upload, Download, Plus } from 'lucide-react';
import SectionHeader from '../ui/SectionHeader';

interface SubTab {
  id: string;
  label: string;
  badge?: number;
}

interface GeotechModuleLayoutProps<T extends string = string> {
  activeSubTab: T;
  setActiveSubTab: (tab: T) => void;
  subTabs: SubTab[];
  gridTabId?: string;
  /** Acción extra alineada a la derecha en la barra de pestañas (ej. Vista interactiva). */
  tabBarExtra?: React.ReactNode;

  // Encabezado
  title: string;
  subtitle: string;
  badge?: React.ReactNode;
  icon: React.ReactNode;
  accent?: 'violet' | 'cyan';
  showKpis: boolean;
  setShowKpis: (show: boolean) => void;

  // Acciones Superiores
  showFilters: boolean;
  setShowFilters: (show: boolean) => void;
  onImportClick: () => void;
  onExportClick: () => void;
  isExportDisabled?: boolean;
  filterContent?: React.ReactNode;

  // Barra de Herramientas de la Grilla
  activeUnitName: string;
  executorName?: string;
  onAddRow: () => void;
  addBtnLabel?: string;
  extraToolbarActions?: React.ReactNode;
  recordCount: number;
  recordLabel?: string;

  // Contenido de la Rejilla o Vistas Alternativas (QA/QC)
  children: React.ReactNode;
}

export default function GeotechModuleLayout<T extends string = string>({
  activeSubTab,
  setActiveSubTab,
  subTabs,
  gridTabId,
  tabBarExtra,
  title,
  subtitle,
  badge,
  icon,
  accent = 'violet',
  showKpis,
  setShowKpis,
  showFilters,
  setShowFilters,
  onImportClick,
  onExportClick,
  isExportDisabled = false,
  filterContent,
  activeUnitName,
  executorName,
  onAddRow,
  addBtnLabel = 'Agregar ensayo',
  extraToolbarActions,
  recordCount,
  recordLabel = 'regs.',
  children,
}: GeotechModuleLayoutProps<T>) {
  const resolvedGridTabId = gridTabId ?? subTabs[0]?.id;

  const palette =
    accent === 'cyan'
      ? {
          tabActive: 'border-cyan-400 text-cyan-400 font-extrabold',
          focusBtnInactive: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20',
          filterActive: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300',
          unitPill: 'text-cyan-400 bg-cyan-500/10 border border-cyan-500/20',
          addBtn: 'bg-cyan-500/10 border-cyan-500/30 hover:bg-cyan-500/20 text-cyan-400',
          countText: 'text-cyan-300 font-bold',
        }
      : {
          tabActive: 'border-violet-400 text-violet-400 font-extrabold',
          focusBtnInactive: 'bg-violet-500/10 border-violet-500/30 text-violet-400 hover:bg-violet-500/20',
          filterActive: 'bg-violet-500/15 border-violet-500/40 text-violet-300',
          unitPill: 'text-violet-400 bg-violet-500/10 border border-violet-500/25',
          addBtn: 'bg-violet-500/10 border-violet-500/30 hover:bg-violet-500/20 text-violet-400',
          countText: 'text-violet-300 font-bold',
        };

  return (
    <div className="h-full w-full flex flex-col select-none min-h-0 min-w-0 overflow-hidden">
      {/* Sub-Pestañas Superiores - Idénticas a Logueo */}
      <div className="flex flex-wrap border-b border-navy-850 dark:border-navy-800 shrink-0 mb-3 justify-between items-center gap-2 min-w-0">
        <div className="flex items-center overflow-x-auto no-scrollbar min-w-0 max-w-full">
          {subTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id as T)}
              className={`px-3 sm:px-5 py-2.5 font-bold text-xs tracking-wide transition-all border-b-2 -mb-[2px] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                activeSubTab === tab.id
                  ? palette.tabActive
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-navy-700'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-black leading-none text-white">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 pb-1">
          {tabBarExtra}
          {activeSubTab === resolvedGridTabId && (
            <button
              type="button"
              onClick={() => setShowKpis(!showKpis)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-sm whitespace-nowrap ${
                showKpis
                  ? 'bg-navy-900/90 border-navy-700 text-slate-300 hover:text-slate-100 hover:bg-navy-850'
                  : palette.focusBtnInactive
              }`}
              title={showKpis ? 'Ocultar cabecera para maximizar filas' : 'Mostrar cabecera'}
            >
              {showKpis ? <EyeOff size={13} /> : <Eye size={13} />}
              <span className="hidden sm:inline">{showKpis ? 'Modo Enfoque' : 'Mostrar Cabecera'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-2.5 min-h-0 min-w-0 overflow-hidden relative">
        {activeSubTab === resolvedGridTabId ? (
          <>
            {/* Cabecera Colapsable Fluida */}
            {showKpis && (
              <div className="shrink-0 space-y-2.5 w-full min-w-0">
                <SectionHeader
                  icon={icon}
                  title={title}
                  subtitle={subtitle}
                  badge={badge}
                  accent={accent}
                  actions={
                    <>
                      {filterContent && (
                        <button
                          type="button"
                          onClick={() => setShowFilters(!showFilters)}
                          className={`flex items-center gap-1.5 border active:scale-95 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap ${
                            showFilters
                              ? palette.filterActive
                              : 'bg-navy-900 border-navy-700 text-slate-300 hover:bg-navy-850 hover:text-slate-100'
                          }`}
                        >
                          <Filter size={13} />
                          <span>{showFilters ? 'Ocultar Filtros' : 'Filtros'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onImportClick}
                        className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 active:scale-95 text-emerald-400 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
                      >
                        <Upload size={13} />
                        <span>Importar Excel</span>
                      </button>
                      <button
                        type="button"
                        onClick={onExportClick}
                        disabled={isExportDisabled}
                        className="flex items-center gap-1.5 bg-blue-500/10 border border-blue-500/30 hover:bg-blue-500/20 active:scale-95 text-blue-400 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                      >
                        <Download size={13} />
                        <span>Exportar Excel</span>
                      </button>
                    </>
                  }
                />

                {showFilters && filterContent && (
                  <div className="w-full min-w-0">{filterContent}</div>
                )}
              </div>
            )}

            {/* Barra de Herramientas Responsiva */}
            <div className="w-full min-w-0 shrink-0 flex flex-wrap justify-between items-center gap-2 bg-navy-900/60 p-2 sm:p-2.5 rounded-xl border border-navy-800 backdrop-blur-md shadow-md">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {!showKpis && (
                  <div className="flex items-center gap-2 border-r border-navy-800 pr-2.5 mr-0.5">
                    <span className={`text-xs font-black px-2 py-0.5 rounded-md tracking-wider whitespace-nowrap ${palette.unitPill}`}>
                      {activeUnitName}
                    </span>
                    {executorName && (
                      <span className="text-xs font-bold text-slate-400 truncate max-w-[110px] hidden sm:inline">
                        {executorName}
                      </span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onAddRow}
                  className={`flex items-center gap-1.5 border px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer whitespace-nowrap ${palette.addBtn}`}
                >
                  <Plus size={14} />
                  <span>{addBtnLabel}</span>
                </button>

                {extraToolbarActions}

                {!showKpis && (
                  <div className="flex items-center gap-1.5 pl-1.5 border-l border-navy-800">
                    <button
                      type="button"
                      onClick={onImportClick}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold transition-all border border-emerald-500/30 active:scale-95 cursor-pointer whitespace-nowrap"
                      title="Importar Excel"
                    >
                      <Upload size={13} />
                      <span className="hidden sm:inline">Importar</span>
                    </button>
                    <button
                      type="button"
                      onClick={onExportClick}
                      disabled={isExportDisabled}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-xs font-bold transition-all border border-blue-500/30 active:scale-95 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      title="Exportar Excel"
                    >
                      <Download size={13} />
                      <span className="hidden sm:inline">Exportar</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-1.5 bg-navy-950/80 border border-navy-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-400 shadow-inner whitespace-nowrap">
                  <span className={palette.countText}>{recordCount}</span>
                  <span className="text-slate-400 font-medium">{recordLabel}</span>
                </div>
              </div>

              <div className="text-xs text-slate-400 font-medium hidden xl:block whitespace-nowrap">
                <span className="font-bold text-slate-300">Flechas / Tab</span> navegar •{' '}
                <span className="font-bold text-slate-300">ENTER / F2 / Escribir</span> editar •{' '}
                <span className="font-bold text-slate-300">ESC</span> cancelar.
              </div>
            </div>

            {/* Rejilla virtualizada */}
            <div className="flex-1 min-h-0 min-w-0 flex flex-col">{children}</div>
          </>
        ) : (
          <div className="flex-1 min-h-0 min-w-0 w-full flex flex-col overflow-y-auto pr-1">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
