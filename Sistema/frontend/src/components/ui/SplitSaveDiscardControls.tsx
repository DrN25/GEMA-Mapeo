import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Save,
  ChevronDown,
  RotateCcw,
  Layers,
  Activity,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { PersistenceScope } from '../../persistence/canonical';

export interface ScopeActionSummary {
  scope: PersistenceScope;
  label: string;
  entityName?: string | null;
  activeDirty: boolean;
  pendingCount: number;
  pendingNames: string[];
  /** Cantidad de errores bloqueantes propios de ESTE módulo únicamente (nunca del otro). */
  blockingCount?: number;
}

interface SplitSaveDiscardControlsProps {
  activeScope: PersistenceScope;
  activeEntityName: string | null;
  core: ScopeActionSummary;
  plt: ScopeActionSummary;
  /** En Mapeo, p. ej. coordenadas proyectadas locales que solo aplican a Descartar (no BD). */
  hasLocalOnlyDiscard?: boolean;
  isSaving?: boolean;
  isBusy?: boolean;
  onOpenSaveModal: (scope: PersistenceScope, target: 'active' | 'all') => void;
  onOpenDiscardModal: (scope: PersistenceScope, target: 'active' | 'all') => void;
}

export function SplitSaveDiscardControls({
  activeScope,
  activeEntityName,
  core,
  plt,
  hasLocalOnlyDiscard = false,
  isSaving = false,
  isBusy = false,
  onOpenSaveModal,
  onOpenDiscardModal,
}: SplitSaveDiscardControlsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const splitGroupRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuCoords, setMenuCoords] = useState<{
    top: number;
    bottom?: number;
    right: number;
    openUpwards: boolean;
  }>({ top: 64, right: 16, openUpwards: false });

  const coreCount = Math.max(core.pendingCount, core.activeDirty ? 1 : 0);
  const pltCount = Math.max(plt.pendingCount, plt.activeDirty ? 1 : 0);
  const totalSavePending = coreCount + pltCount;
  const hasAnyMenuChanges = totalSavePending > 0 || hasLocalOnlyDiscard;

  // Separación estricta: los botones principales reflejan ÚNICAMENTE el módulo activo.
  // La flecha desplegable expone ambos módulos de forma independiente vía portal flotante.
  const primaryModule = activeScope === 'plt' ? plt : core;
  const primaryCount = activeScope === 'plt' ? pltCount : coreCount;
  const hasPrimarySaveChanges = primaryCount > 0;
  const hasPrimaryDiscardChanges =
    hasPrimarySaveChanges || (activeScope === 'core' && hasLocalOnlyDiscard);
  const primaryTarget: 'active' | 'all' = primaryModule.activeDirty ? 'active' : 'all';

  const updateMenuPosition = () => {
    const anchor = splitGroupRef.current ?? containerRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpwards = spaceBelow < 320 && rect.top > 320;
    const right = Math.max(8, window.innerWidth - rect.right);
    if (openUpwards) {
      setMenuCoords({
        top: 0,
        bottom: Math.max(8, window.innerHeight - rect.top + 8),
        right,
        openUpwards: true,
      });
    } else {
      setMenuCoords({
        top: Math.max(8, rect.bottom + 8),
        right,
        openUpwards: false,
      });
    }
  };

  useLayoutEffect(() => {
    if (!menuOpen) return;
    updateMenuPosition();
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const inContainer = containerRef.current?.contains(target);
      const inMenu = menuRef.current?.contains(target);
      if (!inContainer && !inMenu) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onRelayout = () => updateMenuPosition();

    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onRelayout);
    window.addEventListener('scroll', onRelayout, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onRelayout);
      window.removeEventListener('scroll', onRelayout, true);
    };
  }, [menuOpen]);

  const renderScopeMenuSection = (mod: ScopeActionSummary, isCurrentModule: boolean) => {
    const modEntityName = mod.entityName !== undefined ? mod.entityName : activeEntityName;
    const count = Math.max(mod.pendingCount, mod.activeDirty ? 1 : 0);
    const hasLocalOnly = mod.scope === 'core' && hasLocalOnlyDiscard;
    const hasChanges = count > 0 || hasLocalOnly;
    const isPlt = mod.scope === 'plt';
    const Icon = isPlt ? Activity : Layers;

    const badgeClasses = isPlt
      ? 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300 border-cyan-300 dark:border-cyan-500/40'
      : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40';

    const canSaveActive = Boolean(mod.activeDirty && modEntityName && count > 0);
    const canDiscardActive = Boolean((mod.activeDirty || hasLocalOnly) && modEntityName);
    const singlePendingName = count === 1 ? mod.pendingNames[0] || modEntityName : null;

    return (
      <div
        key={mod.scope}
        className={`p-3 rounded-xl border transition-colors ${
          isCurrentModule
            ? 'border-amber-400 dark:border-amber-500/50 bg-amber-50/90 dark:bg-amber-500/[0.08]'
            : 'border-[#cbd5e1] dark:border-[#1e3354] bg-[#f8fafc] dark:bg-[#071022]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`p-1 rounded-md border shrink-0 ${badgeClasses}`}>
              <Icon size={12} />
            </span>
            <span className="text-xs font-black uppercase tracking-wider text-[#0f172a] dark:text-[#f1f5f9] truncate">
              {mod.label}
            </span>
          </div>
          {count > 0 ? (
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-[#0f172a] shrink-0">
              {count} pend.
            </span>
          ) : hasLocalOnly ? (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-500/35 shrink-0">
              Solo local
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-[#475569] dark:text-[#94a3b8] inline-flex items-center gap-1 shrink-0">
              <CheckCircle2 size={11} className="text-emerald-600 dark:text-emerald-400" />
              Al día
            </span>
          )}
        </div>

        {mod.pendingNames.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 mb-2">
            {mod.pendingNames.slice(0, 4).map((name) => (
              <span
                key={name}
                className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white dark:bg-[#0d1930] border border-[#cbd5e1] dark:border-[#243c63] text-[#1e293b] dark:text-[#cbd5e1]"
              >
                {name}
              </span>
            ))}
            {mod.pendingNames.length > 4 && (
              <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8]">
                +{mod.pendingNames.length - 4} más
              </span>
            )}
          </div>
        )}

        {(mod.blockingCount ?? 0) > 0 && (
          <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/35 text-[11px] font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
            <AlertCircle size={12} className="shrink-0" />
            <span>{mod.blockingCount} error(es) QA/QC en este módulo</span>
          </div>
        )}

        {hasChanges ? (
          <div className="grid grid-cols-2 gap-1.5">
            {canSaveActive ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSaveModal(mod.scope, 'active');
                }}
                className={`flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white border border-emerald-800 dark:border-emerald-400/30 transition-colors shadow-xs truncate ${
                  count <= 1 && !canDiscardActive ? 'col-span-2' : ''
                }`}
                title={`Guardar solo ${modEntityName} en ${mod.label}`}
              >
                <Save size={11} className="shrink-0" />
                <span className="truncate">Guardar actual</span>
              </button>
            ) : count > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSaveModal(mod.scope, 'all');
                }}
                className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-700 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white border border-emerald-800 dark:border-emerald-400/30 transition-colors shadow-xs truncate"
                title={
                  singlePendingName
                    ? `Guardar registro pendiente ${singlePendingName}`
                    : `Guardar todos los registros pendientes de ${mod.label}`
                }
              >
                <Save size={11} className="shrink-0" />
                <span className="truncate">
                  {singlePendingName ? `Guardar ${singlePendingName}` : `Guardar todos (${count})`}
                </span>
              </button>
            ) : null}

            {canDiscardActive ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDiscardModal(mod.scope, 'active');
                }}
                className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white border border-rose-700/70 dark:border-rose-400/30 transition-colors shadow-xs truncate"
                title={`Descartar cambios de ${modEntityName} en ${mod.label}`}
              >
                <RotateCcw size={11} className="shrink-0" />
                <span className="truncate">Descartar actual</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDiscardModal(mod.scope, 'all');
                }}
                className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-500 text-white border border-rose-700/70 dark:border-rose-400/30 transition-colors shadow-xs truncate"
                title={
                  singlePendingName
                    ? `Descartar pendiente ${singlePendingName}`
                    : `Descartar todos los cambios de ${mod.label}`
                }
              >
                <RotateCcw size={11} className="shrink-0" />
                <span className="truncate">
                  {singlePendingName ? `Descartar ${singlePendingName}` : `Descartar todos`}
                </span>
              </button>
            )}

            {canSaveActive && count > 1 && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSaveModal(mod.scope, 'all');
                }}
                className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-emerald-500/50 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 transition-colors truncate"
                title={`Guardar todos los registros pendientes de ${mod.label}`}
              >
                <Save size={11} className="shrink-0" />
                <span className="truncate">Guardar todos ({count})</span>
              </button>
            )}

            {canDiscardActive && count > 1 && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDiscardModal(mod.scope, 'all');
                }}
                className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-rose-400/60 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-800 dark:text-rose-200 transition-colors truncate"
                title={`Descartar todos los cambios de ${mod.label}`}
              >
                <RotateCcw size={11} className="shrink-0" />
                <span className="truncate">Descartar todos ({count})</span>
              </button>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] italic">
            Sin cambios pendientes por sincronizar.
          </p>
        )}
      </div>
    );
  };

  const activeHeadlineName = primaryModule.entityName !== undefined ? primaryModule.entityName : activeEntityName;

  const menuPortal =
    menuOpen && hasAnyMenuChanges && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: 'fixed',
              ...(menuCoords.openUpwards
                ? { bottom: `${menuCoords.bottom}px` }
                : { top: `${menuCoords.top}px` }),
              right: `${menuCoords.right}px`,
              zIndex: 9999,
            }}
            className="view-modal w-[21rem] max-w-[calc(100vw-16px)] rounded-2xl border border-[#cbd5e1] dark:border-[#1e3a5f] bg-white dark:bg-[#0b1528] shadow-2xl p-3 space-y-2.5 text-left text-[#0f172a] dark:text-[#f1f5f9] animate-fade-in"
          >
            <div className="flex items-center justify-between px-1 pb-1 border-b border-[#e2e8f0] dark:border-[#182947]">
              <span className="text-[11px] font-black uppercase tracking-widest text-[#475569] dark:text-[#94a3b8]">
                Avances independientes
              </span>
              <span className="text-[11px] font-semibold text-[#475569] dark:text-[#94a3b8] truncate max-w-[140px]">
                {activeHeadlineName ? `Activo: ${activeHeadlineName}` : 'Sin selección'}
              </span>
            </div>

            {renderScopeMenuSection(core, activeScope === 'core')}
            {renderScopeMenuSection(plt, activeScope === 'plt')}
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className="relative flex items-center gap-2 shrink-0">
      {/* Botón Descartar principal sólido (refleja ÚNICAMENTE el módulo activo) */}
      {hasPrimaryDiscardChanges && (
        <button
          type="button"
          onClick={() => onOpenDiscardModal(primaryModule.scope, primaryTarget)}
          disabled={isBusy || isSaving}
          className="flex items-center gap-1.5 px-2.5 xl:px-3 h-8 sm:h-9 rounded-lg text-xs font-bold transition-all shadow-sm active:scale-95 border bg-rose-600 hover:bg-rose-500 text-white border-rose-700 dark:border-rose-400/40 shrink-0 whitespace-nowrap disabled:opacity-50"
          title={`Descartar cambios en ${primaryModule.label}`}
        >
          <RotateCcw size={14} className="shrink-0" />
          <span className="hidden md:inline">
            Descartar<span className="hidden 2xl:inline"> Cambios</span>{primaryCount > 1 ? ` (${primaryCount})` : ''}
          </span>
        </button>
      )}

      {/* Grupo Split: Botón Guardar sólido + Flecha desplegable portaleada */}
      <div ref={splitGroupRef} className="inline-flex items-stretch rounded-lg shadow-sm shrink-0">
        <button
          type="button"
          onClick={() => onOpenSaveModal(primaryModule.scope, primaryTarget)}
          disabled={isBusy || isSaving || !hasPrimarySaveChanges}
          className={`flex items-center gap-1.5 px-2.5 xl:px-3.5 h-8 sm:h-9 text-xs font-bold transition-all border whitespace-nowrap ${
            hasAnyMenuChanges ? 'rounded-l-lg' : 'rounded-lg'
          } ${
            isSaving
              ? 'bg-blue-600 border-blue-700 dark:border-blue-400/40 text-white cursor-wait opacity-95'
              : hasPrimarySaveChanges && !isBusy
                ? 'bg-amber-500 hover:bg-amber-400 text-[#0f172a] border-amber-600 dark:border-amber-300/50 font-black cursor-pointer active:scale-[0.98]'
                : 'bg-[#e2e8f0] dark:bg-[#0d172c] border-[#cbd5e1] dark:border-[#1e3354] text-[#475569] dark:text-[#64748b] cursor-not-allowed'
          }`}
          title={
            !hasPrimarySaveChanges
              ? `Sin cambios pendientes en ${primaryModule.label}`
              : isSaving
                ? 'Guardando cambios en SQL Server...'
                : `Guardar cambios de ${primaryModule.label}`
          }
        >
          <Save size={14} className={isSaving ? 'animate-spin shrink-0' : 'shrink-0'} />
          <span>
            {isSaving ? (
              'Guardando...'
            ) : activeScope === 'plt' ? (
              'GUARDAR PLT'
            ) : (
              <>
                <span className="2xl:hidden">GUARDAR</span>
                <span className="hidden 2xl:inline">GUARDAR CAMBIOS</span>
              </>
            )}
          </span>
          {hasPrimarySaveChanges && !isSaving && (
            <span className="ml-0.5 bg-[#1e293b] text-[#fde68a] border border-[#0f172a]/35 font-black text-[10px] px-1.5 py-0.5 rounded-full leading-none">
              {primaryCount}
            </span>
          )}
        </button>

        {hasAnyMenuChanges && (
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            disabled={isBusy || isSaving}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="Seleccionar módulo o alcance para guardar o descartar"
            className={`flex items-center justify-center px-2 rounded-r-lg border border-l-0 transition-colors cursor-pointer disabled:opacity-50 ${
              hasPrimarySaveChanges
                ? 'border-amber-600 dark:border-amber-300/50 bg-amber-600 hover:bg-amber-500 text-[#0f172a]'
                : 'border-cyan-700 dark:border-cyan-400/40 bg-cyan-600 hover:bg-cyan-500 text-white'
            }`}
            title="Ver avances y opciones por módulo (actual / todos)"
          >
            <ChevronDown size={14} className={`transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {menuPortal}
    </div>
  );
}
