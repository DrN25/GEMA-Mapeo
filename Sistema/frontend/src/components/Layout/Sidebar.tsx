import React, { useState } from 'react';
import { Home, Map, TrendingUp, Share2, Moon, Sun, FileSpreadsheet, Users, LogOut, ShieldAlert, Key, BarChart3, Search, Layers, ChevronDown, ChevronRight, X } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { ChangePasswordModal } from '../modals/ChangePasswordModal';

export type PltSubTab = 'resumen' | 'explorador' | 'registro';

interface SidebarProps {
  currentView: string;
  onViewChange: (view: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  selectedWindow: string | null;
  isCollapsed: boolean;
  onCloseMobile?: () => void;
  pltSubTab?: PltSubTab;
  onPltSubTabChange?: (tab: PltSubTab) => void;
  pltAlertCount?: number;
}

export default function Sidebar({
  currentView,
  onViewChange,
  darkMode,
  onToggleDarkMode,
  selectedWindow,
  isCollapsed,
  onCloseMobile,
  pltSubTab = 'resumen',
  onPltSubTabChange,
  pltAlertCount = 0,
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
    { id: 'auditoria_masiva', label: 'Carga para Revision', icon: FileSpreadsheet, category: 'REVISION GENERAL' }
  ];

  if (hasRole(['admin'])) {
    menuItems.push({ id: 'admin_usuarios', label: 'Gestión de Usuarios', icon: Users, category: 'ADMINISTRACIÓN' });
  }

  const categories = ['GENERAL', 'REGISTRO DE CAMPO', 'VISUALIZACIÓN', 'ENSAYOS', 'REVISION GENERAL', 'ADMINISTRACIÓN'];

  return (
    <>
      <aside className={`glass-panel chrome-dark flex flex-col h-screen text-slate-300 select-none shadow-2xl relative z-20 transition-all duration-300 ease-in-out ${isCollapsed
        ? 'w-0 opacity-0 border-r-0 pointer-events-none overflow-hidden'
        : 'w-64 opacity-100 border-r border-navy-800/80'
        }`}>
        {/* Contenedor estático para evitar que los textos internos se amontonen o deformen durante la animación */}
        <div className="w-64 flex flex-col h-full shrink-0">
          {/* Brand Header */}
          <div className="p-5 border-b border-navy-800/80 flex items-center justify-between">
            <div>
              <h1 className="text-base font-black text-slate-100 tracking-widest bg-gradient-to-r from-indigo-400 via-violet-400 to-indigo-500 bg-clip-text text-transparent">VENTANAS 2.0</h1>
              <p className="text-[10px] text-indigo-400 font-extrabold uppercase tracking-widest mt-1">
                {selectedWindow ? `Celda: ${selectedWindow}` : 'Ninguna Celda'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={onToggleDarkMode}
                className="p-2 rounded-lg bg-navy-900 hover:bg-navy-850 border border-navy-800 text-slate-400 hover:text-slate-100 transition-all shadow-md active:scale-95"
                title="Alternar Modo Claro/Oscuro"
              >
                {darkMode ? <Sun size={15} /> : <Moon size={15} />}
              </button>
              {onCloseMobile && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Cerrar menú lateral"
                  className="lg:hidden p-2 rounded-lg bg-navy-900 hover:bg-navy-850 border border-navy-800 text-slate-400 hover:text-slate-100 transition-all shadow-md active:scale-95"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-4 space-y-6">
            {categories.map(category => {
              const items = menuItems.filter(item => item.category === category);
              if (items.length === 0) return null;

              return (
                <div key={category} className="space-y-1.5">
                  <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-3 mb-2 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-navy-800" />
                    <span>{category}</span>
                  </h3>
                  {items.map(item => {
                    const isActive = currentView === item.id;
                    const Icon = item.icon;
                    const isPltParent = item.id === 'plt_ensayos';
                    const pltChildren: { id: PltSubTab; label: string; icon: typeof BarChart3; badge?: string | number; badgeTone?: string }[] = [
                      { id: 'resumen', label: 'Resumen', icon: BarChart3 },
                      {
                        id: 'registro',
                        label: 'Registro por Celda',
                        icon: Layers,
                        ...(selectedWindow
                          ? { badge: selectedWindow, badgeTone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' }
                          : {}),
                      },
                      { id: 'explorador', label: 'Consulta Global', icon: Search },
                    ];

                    if (isPltParent) {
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
                              className={`flex-1 min-w-0 flex items-center gap-3 px-3.5 py-3 rounded-l-lg text-xs text-left transition-all relative group ${isActive
                                ? 'bg-indigo-600/10 text-indigo-400 font-bold border-l-2 border-indigo-500 shadow-[inset_0_0_10px_rgba(99,102,241,0.05)]'
                                : 'hover:bg-navy-900/30 hover:text-slate-200 text-slate-400'
                                }`}
                            >
                              <Icon
                                size={16}
                                className={`${isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-indigo-400'
                                  } transition-colors shrink-0`}
                              />
                              <span className="leading-tight break-words font-semibold tracking-wide">{item.label}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsPltExpanded((expanded) => !expanded)}
                              aria-expanded={isPltExpanded}
                              aria-controls="sidebar-plt-sections"
                              aria-label={isPltExpanded ? 'Ocultar secciones de Ensayos PLT' : 'Mostrar secciones de Ensayos PLT'}
                              className="rounded-r-lg px-2 text-slate-500 transition-colors hover:bg-navy-900/40 hover:text-slate-200 cursor-pointer"
                            >
                              {isPltExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            </button>
                          </div>

                          {onPltSubTabChange && (
                            <div
                              id="sidebar-plt-sections"
                              hidden={!isPltExpanded}
                              className="ml-4 mt-1 space-y-0.5 border-l border-navy-800 pl-3"
                            >
                              {pltChildren.map(({ id: subId, label: subLabel, icon: SubIcon, badge, badgeTone }) => {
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
                                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors group ${
                                      subActive
                                        ? 'bg-violet-500/10 text-violet-400 font-bold border-l-2 border-violet-500'
                                        : 'text-slate-400 hover:text-slate-200 hover:bg-navy-900/30'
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
                                    {badge !== undefined && (
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold shrink-0 ${badgeTone || ''}`}>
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
                      <div key={item.id}>
                        <button
                          onClick={() => onViewChange(item.id)}
                          className={`w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-xs text-left transition-all relative group ${isActive
                            ? 'bg-indigo-600/10 text-indigo-400 font-bold border-l-2 border-indigo-500 shadow-[inset_0_0_10px_rgba(99,102,241,0.05)]'
                            : 'hover:bg-navy-900/30 hover:text-slate-200 text-slate-400'
                            }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon
                              size={16}
                              className={`${isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-indigo-400'
                                } transition-colors shrink-0`}
                            />
                            <span className="leading-tight break-words font-semibold tracking-wide">{item.label}</span>
                          </div>

                          {isActive && (
                            <span className="absolute right-0 top-1 bottom-1 w-1 bg-indigo-500 rounded-l-md shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          {/* User Profile & Logout Footer */}
          {user && (
            <div className="p-3 mx-3 mb-2 rounded-xl bg-navy-900/90 border border-navy-800 space-y-2.5 shadow-inner">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0">
                  {user.usuario.substring(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-100 truncate leading-tight">{user.usuario}</p>
                  <p className="text-[10px] text-indigo-400 font-extrabold uppercase tracking-wider truncate leading-tight">{user.rol_nombre}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setShowChangePasswordModal(true)}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 text-[11px] font-bold transition-all active:scale-95 shadow-sm"
                  title="Cambiar Mi Contraseña"
                >
                  <Key size={13} />
                  <span>Contraseña</span>
                </button>

                <button
                  onClick={() => setShowLogoutModal(true)}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[11px] font-bold transition-all active:scale-95 shadow-sm"
                  title="Cerrar Sesión del Sistema"
                >
                  <LogOut size={13} />
                  <span>Salir</span>
                </button>
              </div>
            </div>
          )}

          <div className="p-3 border-t border-navy-800/80 text-[10px] text-slate-500 text-center font-black uppercase tracking-wider">
            Mapeo de Ventanas &copy; 2026
          </div>
        </div>
      </aside>

      {/* Modal Confirmación de Cerrar Sesión */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-[#02040a]/80 backdrop-blur-md flex justify-center items-center p-4 z-[100] animate-fade-in font-sans select-none">
          <div className="bg-[#090f1d] border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-2xl flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6 text-rose-400" />
            </div>

            <h3 className="text-base font-bold text-slate-100 uppercase tracking-wide">
              ¿Cerrar Sesión?
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed">
              ¿Está seguro de que desea salir del sistema GEMA? Se cerrará la sesión del usuario{' '}
              <span className="font-bold text-indigo-400">{user?.usuario}</span>.
            </p>

            <div className="flex justify-center gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="px-4 py-2 bg-slate-800 text-slate-300 text-xs font-bold rounded-xl hover:bg-slate-750 transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutModal(false);
                  logout();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-rose-600/20 uppercase tracking-wider transition-all flex items-center gap-2"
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