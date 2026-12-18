import { useState } from 'react';
import {
  Home,
  Map,
  TrendingUp,
  Share2,
  Moon,
  Sun,
  FileSpreadsheet,
  Users,
  LogOut,
  ShieldAlert,
  Key,
  BarChart3,
  Search,
  Layers,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { ChangePasswordModal } from '../modals/ChangePasswordModal';

export type PltSubTab = 'resumen' | 'explorador' | 'registro';

interface SidebarProps {
  currentView: string;
  onViewChange: (view: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  selectedWindow: string | null;
  activeWindowInfo?: {
    proyecto?: string;
    campania?: string | number;
    geologo?: string;
  } | null;
  hasUnsavedChanges?: boolean;
  isCollapsed: boolean;
  onCloseMobile?: () => void;
  pltSubTab?: PltSubTab;
  onPltSubTabChange?: (tab: PltSubTab) => void;
  pltAlertCount?: number;
  selectedProject?: string;
  onProjectChange?: (project: string) => void;
}

export default function Sidebar({
  currentView,
  onViewChange,
  darkMode,
  onToggleDarkMode,
  selectedWindow,
  activeWindowInfo,
  hasUnsavedChanges = false,
  isCollapsed,
  onCloseMobile,
  pltSubTab = 'resumen',
  onPltSubTabChange,
  selectedProject = 'Todos',
  onProjectChange,
}: SidebarProps) {
  const { user, logout, hasRole } = useAuth();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [isPltExpanded, setIsPltExpanded] = useState(true);

  const menuItems = [
    { id: 'dashboard', label: 'Home / Dashboard', icon: Home, category: 'GENERAL' },
    { id: 'mapeo', label: 'Mapeo por Ventana', icon: Map, category: 'REGISTRO DE CAMPO' },
    { id: 'grafico', label: 'Gráfico de Estructuras', icon: Share2, category: 'VISUALIZACIÓN' },
    { id: 'plt_ensayos', label: 'Ensayos PLT Irregulares', icon: TrendingUp, category: 'ENSAYOS' },
    { id: 'auditoria_masiva', label: 'Carga para Revisión', icon: FileSpreadsheet, category: 'REVISION GENERAL' },
  ];

  if (hasRole(['admin'])) {
    menuItems.push({ id: 'admin_usuarios', label: 'Gestión de Usuarios', icon: Users, category: 'ADMINISTRACIÓN' });
  }

  const categories = ['GENERAL', 'REGISTRO DE CAMPO', 'VISUALIZACIÓN', 'ENSAYOS', 'REVISION GENERAL', 'ADMINISTRACIÓN'];

  const getYearOnly = (campaniaVal: unknown): string => {
    if (!campaniaVal) return '';
    const str = String(campaniaVal).trim();
    const match = str.match(/\d{4}/);
    return match ? match[0] : str;
  };

  return (
    <>
      <aside
        className={`glass-panel chrome-dark gema-sidebar flex flex-col h-screen text-slate-300 select-none shadow-lg relative z-20 transition-all duration-300 ease-in-out ${
          isCollapsed
            ? 'w-0 opacity-0 border-r-0 pointer-events-none overflow-hidden'
            : 'w-64 opacity-100 border-r border-navy-800 bg-navy-950'
        }`}
      >
        {/* Contenedor estático para evitar deformaciones durante el colapso */}
        <div className="w-64 flex flex-col h-full shrink-0">
          {/* Brand Header (idéntico a Logueo) */}
          <div className="p-5 border-b border-navy-800 flex items-center justify-between bg-navy-950">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-navy-900 border border-violet-500/30 flex items-center justify-center">
                <span className="text-xs font-black text-violet-400">MV</span>
              </div>
              <div>
                <h1 className="text-base font-black tracking-wider bg-gradient-to-r from-violet-300 to-indigo-400 bg-clip-text text-transparent leading-tight">
                  Mapeo
                </h1>
                <p className="text-xs font-bold uppercase tracking-widest leading-none mt-0.5 text-violet-300">
                  Ventanas 2.0
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-1.5 rounded-lg bg-navy-900 hover:bg-navy-850 border border-navy-800 text-violet-400 hover:text-violet-300 transition-all active:scale-95 cursor-pointer"
                title="Alternar Modo Claro/Oscuro"
              >
                {darkMode ? <Sun size={14} className="text-violet-400" /> : <Moon size={14} className="text-violet-400" />}
              </button>
              {onCloseMobile && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Cerrar menú lateral"
                  className="lg:hidden p-1.5 rounded-lg bg-navy-900 hover:bg-navy-850 border border-navy-800 text-slate-300 hover:text-slate-100 transition-all active:scale-95"
                  title="Cerrar menú"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Tarjeta Destacada de Celda Activa (idéntica a Logueo) */}
          <div className="p-4 border-b border-navy-800 bg-navy-950/60">
            {selectedWindow ? (
              <div className="p-3.5 bg-navy-900/90 border border-violet-500/30 rounded-xl shadow-md space-y-2 relative">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-violet-400 uppercase tracking-widest flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                    <span>Celda Activa</span>
                  </span>
                </div>

                <div className="space-y-0.5">
                  <h4 className="text-sm font-black text-slate-100 tracking-wide break-all flex items-center gap-1.5">
                    <Map size={13} className="text-violet-400 shrink-0" />
                    <span>{selectedWindow}</span>
                  </h4>
                  {(() => {
                    const year = getYearOnly(activeWindowInfo?.campania);
                    const details = [
                      activeWindowInfo?.proyecto,
                      year,
                      activeWindowInfo?.geologo,
                    ].filter((val) => val && String(val).trim() !== '' && val !== '-1');

                    if (details.length === 0) return null;
                    return (
                      <p className="text-xs text-slate-400 font-medium truncate pl-4">
                        {details.join(' · ')}
                      </p>
                    );
                  })()}
                </div>

                <div className="pt-2 border-t border-navy-800 flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full border ${
                      hasUnsavedChanges
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    }`}
                  >
                    {hasUnsavedChanges ? (
                      <>
                        <AlertCircle size={10} />
                        <span>Cambios no guardados</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={10} />
                        <span>Todo guardado</span>
                      </>
                    )}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-navy-900/40 border border-navy-800/80 rounded-xl text-center space-y-1">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Sin Celda Seleccionada
                </span>
                <p className="text-xs text-slate-400 font-medium">
                  Selecciona una celda en el Inicio para habilitar el registro.
                </p>
              </div>
            )}
          </div>

          {/* Navigation Menu (idéntico a Logueo) */}
          <nav className="flex-1 overflow-y-auto p-3.5 space-y-5 scrollbar-thin">
            {categories.map((category) => {
              const items = menuItems.filter((item) => item.category === category);
              if (items.length === 0) return null;

              return (
                <div key={category} className="space-y-1">
                  <div className="flex items-center gap-1.5 px-3 mb-1.5">
                    <span className="w-1 h-1 rounded-full bg-violet-500/60" />
                    <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest">
                      {category}
                    </h3>
                  </div>
                  {items.map((item) => {
                    const isActive = currentView === item.id;
                    const Icon = item.icon;
                    const isPltParent = item.id === 'plt_ensayos';

                    if (isPltParent) {
                      const pltChildren: { id: PltSubTab; label: string; icon: typeof BarChart3; badge?: string }[] = [
                        { id: 'resumen', label: 'Resumen', icon: BarChart3 },
                        {
                          id: 'registro',
                          label: 'Registro por Celda',
                          icon: Layers,
                          ...(selectedWindow ? { badge: selectedWindow } : {}),
                        },
                        { id: 'explorador', label: 'Consulta Global', icon: Search },
                      ];

                      return (
                        <div key={item.id}>
                          <div className="flex items-stretch">
                            <button
                              type="button"
                              onClick={() => {
                                if (currentView !== 'plt_ensayos' && onPltSubTabChange) {
                                  onPltSubTabChange('resumen');
                                }
                                setIsPltExpanded(true);
                                onViewChange(item.id);
                              }}
                              aria-current={isActive ? 'page' : undefined}
                              className={`flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-l-lg text-xs text-left transition-all duration-150 group relative ${
                                isActive
                                  ? 'bg-violet-500/10 text-violet-300 font-bold border-l-2 border-violet-400'
                                  : 'hover:bg-navy-900/60 hover:text-slate-100 text-slate-400'
                              }`}
                            >
                              <Icon
                                size={15}
                                className={`${
                                  isActive ? 'text-violet-400' : 'text-slate-500 group-hover:text-violet-400'
                                } transition-colors shrink-0`}
                              />
                              <span className="text-left leading-tight break-words font-medium">
                                {item.label}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsPltExpanded((expanded) => !expanded)}
                              aria-expanded={isPltExpanded}
                              aria-controls="sidebar-plt-sections"
                              aria-label={isPltExpanded ? 'Ocultar secciones de Ensayos PLT' : 'Mostrar secciones de Ensayos PLT'}
                              className="px-2 rounded-r-lg text-slate-400 hover:bg-navy-900/60 hover:text-slate-100 transition-colors cursor-pointer"
                            >
                              {isPltExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                            </button>
                          </div>

                          {onPltSubTabChange && (
                            <div
                              id="sidebar-plt-sections"
                              hidden={!isPltExpanded}
                              className="ml-4 mt-1 space-y-0.5 border-l border-navy-800/80 pl-2.5"
                            >
                              {pltChildren.map(({ id: subId, label: subLabel, icon: SubIcon, badge }) => {
                                const subActive = isActive && pltSubTab === subId;
                                return (
                                  <button
                                    key={subId}
                                    type="button"
                                    onClick={() => {
                                      if (currentView !== 'plt_ensayos') {
                                        onViewChange('plt_ensayos');
                                      }
                                      onPltSubTabChange(subId);
                                    }}
                                    aria-current={subActive ? 'page' : undefined}
                                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors group cursor-pointer ${
                                      subActive
                                        ? 'bg-violet-500/10 text-violet-300 font-bold border-l-2 border-violet-400'
                                        : 'text-slate-400 hover:text-slate-100 hover:bg-navy-900/50'
                                    }`}
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      <SubIcon
                                        size={13}
                                        className={`shrink-0 ${
                                          subActive ? 'text-violet-400' : 'text-slate-500 group-hover:text-violet-400'
                                        }`}
                                        aria-hidden="true"
                                      />
                                      <span className="truncate text-[11px]">{subLabel}</span>
                                    </span>
                                    {badge && (
                                      <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/35 text-[9px] font-mono font-bold shrink-0">
                                        {badge}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onViewChange(item.id)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-left transition-all duration-150 group relative ${
                          isActive
                            ? 'bg-violet-500/10 text-violet-300 font-bold border-l-2 border-violet-400'
                            : 'hover:bg-navy-900/60 hover:text-slate-100 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 text-left min-w-0">
                          <Icon
                            size={15}
                            className={`${
                              isActive ? 'text-violet-400' : 'text-slate-500 group-hover:text-violet-400'
                            } transition-colors shrink-0`}
                          />
                          <span className="text-left leading-tight break-words font-medium">
                            {item.label}
                          </span>
                        </div>

                        {isActive && (
                          <ChevronRight size={12} className="text-violet-400 shrink-0 ml-1" />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          {/* Selector de Proyecto Activo + Perfil de Usuario (mismo estilo Logueo) */}
          <div className="px-3.5 py-3 border-t border-navy-800 bg-navy-950/90 space-y-2.5">
            {onProjectChange && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="mapeo-sidebar-project-selector"
                    className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5"
                  >
                    <Layers size={13} className="text-violet-400 shrink-0" />
                    <span>Proyecto</span>
                  </label>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                      selectedProject === 'Todos'
                        ? 'bg-navy-900 border-navy-800 text-slate-400'
                        : 'bg-violet-500/15 border-violet-500/35 text-violet-300'
                    }`}
                  >
                    {selectedProject === 'Todos' ? 'Global' : 'Filtrado'}
                  </span>
                </div>
                <select
                  id="mapeo-sidebar-project-selector"
                  aria-label="Seleccionar proyecto activo en Mapeo"
                  value={selectedProject}
                  onChange={(e) => onProjectChange(e.target.value)}
                  className="w-full bg-navy-900 hover:bg-navy-850 border border-navy-800 focus:border-violet-500/50 rounded-lg px-2.5 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:ring-1 focus:ring-violet-500/30 cursor-pointer transition-colors"
                >
                  <option value="Todos">Todos (2 proyectos)</option>
                  <option value="Ferrobamba">Ferrobamba</option>
                  <option value="Chalcobamba">Chalcobamba</option>
                </select>
              </div>
            )}

            {user && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-navy-900/90 border border-navy-800">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 flex items-center justify-center font-bold text-[11px] shrink-0">
                    {user.usuario.substring(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-slate-100 truncate leading-tight">{user.usuario}</p>
                    <p className="text-[9px] text-violet-400 font-extrabold uppercase tracking-wider truncate leading-tight">{user.rol_nombre}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowChangePasswordModal(true)}
                    className="p-1.5 rounded-lg bg-navy-900 hover:bg-navy-850 text-violet-300 border border-navy-800 transition-all active:scale-95 cursor-pointer"
                    title="Cambiar Mi Contraseña"
                    aria-label="Cambiar Mi Contraseña"
                  >
                    <Key size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLogoutModal(true)}
                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-all active:scale-95 cursor-pointer"
                    title="Cerrar Sesión del Sistema"
                    aria-label="Cerrar Sesión del Sistema"
                  >
                    <LogOut size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="p-3 border-t border-navy-800 text-xs text-slate-500 text-center font-medium bg-navy-950">
            Mapeo de Ventanas &copy; {new Date().getFullYear()}
          </div>
        </div>
      </aside>

      {/* Modal Confirmación de Cerrar Sesión */}
      {showLogoutModal && (
        <div className="fixed inset-0 view-modal bg-black/55 dark:bg-black/75 backdrop-blur-md flex justify-center items-center p-4 z-[100] animate-fade-in font-sans select-none">
          <div className="bg-white dark:bg-[#0b1528] border border-[#cbd5e1] dark:border-[#1e3a5f] rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4 text-center text-[#0f172a] dark:text-[#f1f5f9]">
            <div className="w-12 h-12 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-500/35 rounded-2xl flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6 text-rose-700 dark:text-rose-400" />
            </div>

            <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f1f5f9] uppercase tracking-wide">
              ¿Cerrar Sesión?
            </h3>

            <p className="text-xs text-[#334155] dark:text-[#cbd5e1] leading-relaxed">
              ¿Está seguro de que desea salir del sistema GEMA? Se cerrará la sesión del usuario{' '}
              <span className="font-bold text-cyan-700 dark:text-cyan-400">{user?.usuario}</span>.
            </p>

            <div className="flex justify-center gap-3 pt-4 border-t border-[#e2e8f0] dark:border-[#182947]">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="px-4 py-2 bg-white dark:bg-[#0d1930] hover:bg-[#f1f5f9] dark:hover:bg-[#14233f] border border-[#cbd5e1] dark:border-[#243c63] text-[#334155] dark:text-[#cbd5e1] text-xs font-bold rounded-xl transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutModal(false);
                  logout();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white border border-rose-700 dark:border-rose-400/35 text-xs font-bold rounded-xl shadow-sm uppercase tracking-wider transition-all flex items-center gap-2"
              >
                <LogOut size={14} />
                <span>Confirmar Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cambiar Mi Contraseña */}
      <ChangePasswordModal
        isOpen={showChangePasswordModal}
        onClose={() => setShowChangePasswordModal(false)}
      />
    </>
  );
}