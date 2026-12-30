import { useState, useEffect, useRef, useMemo } from 'react';
import { ArrowLeft, BarChart3, Layers, Gauge, BookOpen, X, Calculator, Menu, FileSpreadsheet, Activity, Loader2, LogOut, User as UserIcon } from 'lucide-react';

import Sidebar, { type PltSubTab } from './components/Layout/Sidebar';
import Dashboard from './components/Dashboard/Dashboard';
import type { WindowSummary } from './components/Dashboard/Dashboard';
import VentanaForm from './components/views/VentanaForm';
import DisconTable from './components/views/DisconTable';
import RmrAnalysis from './components/views/RmrAnalysis';
import StructurePlot from './components/views/StructurePlot';
import ValidationPanel from './components/Common/ValidationPanel';
import ConnectionLostOverlay from './components/Common/ConnectionLostOverlay';
import ExcelImportModal, { type ImportedCellItem } from './components/modals/ExcelImportModal';
import ScanImportModal from './features/scan/ScanImportModal';
import type { ScanImportedCellItem } from './features/scan/types';
import { exportVentanaFromMemory } from './services/excelExportService';

import CatalogsView from './components/views/CatalogsView';
import CommentsPhotos from './components/views/CommentsPhotos';
import PltEnsayosView from './components/views/PltEnsayosView';
import { AdminUsersView } from './components/views/AdminUsersView';

import { AuthProvider, useAuth } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';

import SaveConfirmModal from './components/modals/SaveConfirmModal';
import DiscardModal from './components/modals/DiscardModal';
import SaveResultModal from './components/modals/SaveResultModal';
import SaveErrorModal from './components/modals/SaveErrorModal';
import RenameCellModal from './components/modals/RenameCellModal';
import ExcelExportModal from './components/modals/ExcelExportModal';
import { KpiCard } from './components/ui/KpiCard';

import { fastHashObject, canonicalEqual } from './utils/hashUtils';
import { SplitSaveDiscardControls, type ScopeActionSummary } from './components/ui/SplitSaveDiscardControls';
import type { PersistenceScope } from './persistence/canonical';
import {
  canonicalizePltIrregularRows,
  canonicalizeWindowCore,
  mapeoDraftStore,
} from './persistence/mapeoSpecs';
import {
  buildMapeoSaveAuditReport,
  type SaveAuditReport,
} from './persistence/saveReport';
import { getStoredDarkMode, persistTheme } from './utils/theme';
import {
  EMPTY_PROYECTADAS,
  loadProyectadas,
  saveProyectadas,
  clearProyectadas,
  clearAllProyectadas,
  renameProyectadasKey,
  isProyectadasDirty,
  type ProyectadasCoords
} from './utils/proyectadas';
import { apiFetch, confirmConnection, pingBackendFast, getAuthHeaders, onConnectionChange, getConnectionState, setConnectionState } from './utils/apiClient';
import { CONNECTION_CONFIG } from './config/connection';
import { evictSincronizadas, safeSetItem, addPendingCell, removePendingCell, getCachedCellRaw, canImport, addPendingPltCell, removePendingPltCell, getPendingPltCells, savePltDelta, getPltDelta, getPltDeltaMode, clearPltDelta } from './utils/storageManager';
import {
  discardLocalCell,
  getAllKnownCellNames,
  getInvalidPendingCells,
  getLocalOnlyPendingCells,
  getLocalOnlyPendingSummaries,
  getPendingCellNames,
  getPendingCoreCellNames,
  getPendingCellSummaries,
  isCellPending,
  isCoreCellPending,
  setCellValidation,
  clearCellValidation,
  verifyNameCollisions,
} from './utils/cellRegistry';
import {
  computeAllWindowsDiff,
  computePltIrregularDiff,
  type WindowData,
} from './utils/diffUtils';

// --- MIGRACIÓN AL NUEVO BULK AUDITOR MODULAR ---
import AuditoriaHub from './features/auditor/AuditoriaHub';
import CongruenceAuditor from './features/auditor/CongruenceAuditor';
import { initCatalogs } from './utils/catalogData';

import {
  calculateWindowGeomec,
  suggestGsiVisual,
  GSI_VISUAL_AUTO,
  type WindowHeader,
  type JointRow,
  type CalculatorResult
} from './utils/rmrCalculator';

import { useWindowValidation } from './hooks/useWindowValidation';
import { validateWindows, validationErrorMessage } from './services/validationApi';
import type { QaQcAlert } from './utils/qaQcRules';
import { validateWindowDuplicateCelda, type WindowQaQcExtraCtx } from './utils/qaqcValidator';
import { resetTouchedFields } from './utils/qaQcTouch';
import { validatePltEnsayosList, toVacioAlerts, isBlockingValidationAlert } from './utils/mandatoryRules';
import { validatePltQAQC } from './utils/pltQaQcRules';
import { applyPltFormulas } from './utils/geomecColumns';

// Rutas relativas por defecto: el proxy de Vite (dev) o gateway/túnel (prod) resuelven /api -> backend
const API_BASE = import.meta.env.VITE_API_BASE || '';
const RESOLVED_API_BASE = API_BASE;

import { normalizeJoints, windowFromServerResponse, excelDataToWindowData, applyDistanceCascade } from './utils/windowTransform';
import { HOLE_AUTO } from './utils/rmrCalculator';

function AppContent() {
  const { user, logout, hasRole } = useAuth();
  // Inicializar vista y paginación desde localStorage de forma síncrona para resiliencia ante F5
  const [currentView, setCurrentView] = useState<string>(() => {
    try {
      const savedView = localStorage.getItem('geolog_window_current_view');
      if (savedView) return savedView;
    } catch (e) { }
    return 'dashboard';
  });

  // Salvaguarda RBAC: Si la vista activa es de administración y los permisos cambiaron a no-admin, redirigir limpiamente a 'dashboard'
  useEffect(() => {
    if (currentView === 'admin_usuarios' && !hasRole(['admin'])) {
      setCurrentView('dashboard');
    }
  }, [currentView, user]);

  const [windows, setWindows] = useState<WindowSummary[]>([]);

  // Inicialización síncrona desde localStorage para resiliencia ante recargas (F5)
  const [activeWindow, setActiveWindow] = useState<WindowData | null>(() => {
    try {
      const activeCelda = localStorage.getItem('geolog_active_window_celda');
      if (activeCelda) {
        const cached = localStorage.getItem(`geolog_window_${activeCelda}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          // Mismo criterio que windowFromServerResponse/loadCachedLocal: normalizar
          // con el intemperismo del header para que el hash coincida con el snapshot.
          parsed.joints = normalizeJoints(parsed.joints || [], parsed.header?.intemperia);
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Error al restaurar celda activa desde localStorage:", e);
    }
    return null;
  });

  const [dbSnapshotData, setDbSnapshotData] = useState<WindowData | null>(() => {
    try {
      const activeCelda = localStorage.getItem('geolog_active_window_celda');
      if (activeCelda) {
        const cached = localStorage.getItem(`geolog_window_snapshot_${activeCelda}`);
        if (cached) return JSON.parse(cached);
      }
    } catch (e) { }
    return null;
  });

  const [dbSnapshotHash, setDbSnapshotHash] = useState<string | null>(() => {
    try {
      const activeCelda = localStorage.getItem('geolog_active_window_celda');
      if (activeCelda) {
        return localStorage.getItem(`geolog_window_snapshot_hash_${activeCelda}`);
      }
    } catch (e) { }
    return null;
  });

  const [pltEnsayos, setPltEnsayos] = useState<any[]>([]);
  const [pltStandaloneCelda, setPltStandaloneCelda] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('geolog_mapeo_plt_standalone_celda')?.trim().toUpperCase();
      return saved || null;
    } catch {
      return null;
    }
  });
  const [pltStandaloneHeader, setPltStandaloneHeader] = useState<WindowHeader | null>(null);
  const hydratedPltStandaloneRef = useRef(false);
  const pltSnapshotRef = useRef<any[]>([]);
  const [showFormulas, setShowFormulas] = useState<boolean>(true);

  // Estados de Modales y Bloqueo Transaccional (desacoplados por módulo)
  const [saveModalState, setSaveModalState] = useState<{
    isOpen: boolean;
    scope: PersistenceScope;
    target: 'active' | 'all';
  }>({ isOpen: false, scope: 'core', target: 'active' });
  const [discardModalState, setDiscardModalState] = useState<{
    isOpen: boolean;
    scope: PersistenceScope;
    target: 'active' | 'all';
  }>({ isOpen: false, scope: 'core', target: 'active' });
  const isNewWindowOriginRef = useRef<boolean>(false);
  const [pltSyncTick, setPltSyncTick] = useState<number>(0);
  const [showSaveResultModal, setShowSaveResultModal] = useState<boolean>(false);
  const [saveErrorData, setSaveErrorData] = useState<{ isOpen: boolean; title?: string; errorMessage: string }>({
    isOpen: false,
    errorMessage: ''
  });
  const [isLoadingWindow, setIsLoadingWindow] = useState<boolean>(false);
  const [saveResultData, setSaveResultData] = useState<{
    savedCount: number;
    totalEdits: number;
    totalJoints: number;
    serverMessage?: string;
    auditReport?: SaveAuditReport | null;
  }>({
    savedCount: 0,
    totalEdits: 0,
    totalJoints: 0
  });

  // Paginación y filtros del Dashboard con inicialización desde localStorage
  const [loading, setLoading] = useState<boolean>(false);
  const [kpis, setKpis] = useState<any>(null);
  const [page, setPage] = useState<number>(() => {
    try {
      const savedPage = localStorage.getItem('geolog_window_dashboard_page');
      if (savedPage) {
        const parsed = parseInt(savedPage, 10);
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    } catch (e) { }
    return 1;
  });
  const [pageSize, setPageSize] = useState<number>(() => {
    try {
      const savedSize = localStorage.getItem('geolog_window_dashboard_pagesize');
      if (savedSize) {
        const parsed = parseInt(savedSize, 10);
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    } catch (e) { }
    return 20;
  });

  // Persistir currentView en localStorage
  useEffect(() => {
    try {
      localStorage.setItem('geolog_window_current_view', currentView);
    } catch (e) { }
  }, [currentView]);

  useEffect(() => {
    try {
      if (pltStandaloneCelda) {
        localStorage.setItem('geolog_mapeo_plt_standalone_celda', pltStandaloneCelda);
      } else {
        localStorage.removeItem('geolog_mapeo_plt_standalone_celda');
      }
    } catch { }
  }, [pltStandaloneCelda]);

  // Persistir paginación en localStorage
  useEffect(() => {
    try {
      localStorage.setItem('geolog_window_dashboard_page', String(page));
    } catch (e) { }
  }, [page]);

  useEffect(() => {
    try {
      localStorage.setItem('geolog_window_dashboard_pagesize', String(pageSize));
    } catch (e) { }
  }, [pageSize]);

  // Si la vista requiere celda activa pero no hay ninguna seleccionada, redirigir a dashboard
  // (Ensayos PLT Irregulares ahora soporta acceso global sin celda activa)
  useEffect(() => {
    if (!activeWindow && (currentView === 'mapeo' || currentView === 'grafico')) {
      setCurrentView('dashboard');
    }
  }, [activeWindow, currentView]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [activeDateRange, setActiveDateRange] = useState<string>('todo');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isGlobalSearch, setIsGlobalSearch] = useState<boolean>(false);
  const [selectedProject, setSelectedProject] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('geolog_mapeo_project');
      return saved === 'Ferrobamba' || saved === 'Chalcobamba' ? saved : 'Todos';
    } catch {
      return 'Todos';
    }
  });
  const [availableYears, setAvailableYears] = useState<number[]>([2026, 2025, 2024, 2023, 2022, 2021]);
  const [orderBy, setOrderBy] = useState<'fecha_mapeo' | 'codigo_celda' | 'proyecto' | 'sector' | 'plt_count' | 'rmr76_total' | 'rmr89_total' | 'rqd_rmr76' | 'rqd_rmr89' | 'gsi_visual_rmr89'>('fecha_mapeo');
  const [orderDir, setOrderDir] = useState<'asc' | 'desc'>('desc');
  const [advancedFilters, setAdvancedFilters] = useState<{
    celda: string;
    proyecto?: string;
    sector: string;
    mapeador?: string;
    anio?: string;
    fechaDesde?: string;
    fechaHasta?: string;
    rmr76: string;
    rmr89: string;
    rqd76: string;
    rqd89: string;
    gsi: string;
  }>({
    celda: '',
    proyecto: '',
    sector: '',
    mapeador: '',
    anio: '',
    fechaDesde: '',
    fechaHasta: '',
    rmr76: '',
    rmr89: '',
    rqd76: '',
    rqd89: '',
    gsi: '',
  });
  const [pendingImports, setPendingImports] = useState<string[]>([]);

  // Quita una celda de la marca "recién importada" (al guardarla, descartarla
  // o eliminarla). Evita badges IMPORTADO fantasma sobre celdas ya procesadas.
  const clearPendingImport = (celda: string) => {
    setPendingImports(prev => (prev.includes(celda) ? prev.filter(c => c !== celda) : prev));
  };

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    // En pantallas pequeñas (tablets/móviles) el sidebar inicia colapsado
    return typeof window !== 'undefined' && window.innerWidth < 1024;
  });

  // Auto-colapsar sidebar al cruzar por debajo de 1024px (lg) para evitar aplastar el contenido en móvil/tablet
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const handleMedia = (e: MediaQueryListEvent) => {
      setSidebarCollapsed(e.matches);
    };
    mq.addEventListener('change', handleMedia);
    return () => mq.removeEventListener('change', handleMedia);
  }, []);

  // UI & Theme
  const [darkMode, setDarkMode] = useState<boolean>(() => getStoredDarkMode());
  const [pltSubTab, setPltSubTab] = useState<PltSubTab>(() => {
    try {
      const saved = localStorage.getItem('geolog_mapeo_plt_subtab');
      return saved === 'resumen' || saved === 'registro' || saved === 'explorador' ? saved : 'resumen';
    } catch {
      return 'resumen';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('geolog_mapeo_plt_subtab', pltSubTab);
    } catch { }
  }, [pltSubTab]);
  const [isPltTableView, setIsPltTableView] = useState<boolean>(false);
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(false);
  const [isExportExcelModalOpen, setIsExportExcelModalOpen] = useState<boolean>(false);

  // Backend Sync Status
  const [syncStatus, setSyncStatus] = useState<'synced' | 'unsaved' | 'saving' | 'offline'>('synced');
  const [syncMessage, setSyncMessage] = useState<string>('Conectado al servidor de base de datos SQL Server.');
  // Indicador de conexión: SOLO refleja si la BD responde (verde/rojo).
  // Independiente del estado de cambios pendientes (syncStatus).
  const [dbOnline, setDbOnline] = useState(true);
  // Conexión perdida confirmada: modal bloqueante que obliga a recargar.
  const [connectionLost, setConnectionLost] = useState(false);

  // Boot resiliente: reintentos automáticos mientras el backend despierta (cold start)
  const [bootAttempt, setBootAttempt] = useState<number>(0);
  const [bootFailed, setBootFailed] = useState<boolean>(false);
  const bootLoaderRef = useRef<() => void>(() => { });

  // Real-time calculated results & isolated alerts by module ('core' vs 'plt')
  const [calculated, setCalculated] = useState<CalculatorResult | null>(null);
  const [mappingAlerts, setMappingAlerts] = useState<QaQcAlert[]>([]);
  const [pltAlerts, setPltAlerts] = useState<QaQcAlert[]>([]);
  const [catalogsLoaded, setCatalogsLoaded] = useState<boolean>(false);

  // Photos & Captions states
  const [photos, setPhotos] = useState<string[]>(['', '', '', '']);
  const [captions, setCaptions] = useState<string[]>(['', '', '', '']);

  // Coordenadas PROYECTADAS (From/To): SOLO locales (localStorage), nunca a la BD.
  // No participan del diff/hash de la ventana → NO activan GUARDAR CAMBIOS,
  // pero SÍ cuentan como cambios a DESCARTAR.
  const [proyectadas, setProyectadas] = useState<ProyectadasCoords>(EMPTY_PROYECTADAS);
  const proyectadasDirty = isProyectadasDirty(proyectadas);

  // Cargar las proyectadas de la celda activa (persisten por celda)
  useEffect(() => {
    const celda = activeWindow?.header?.celda;
    setProyectadas(celda ? loadProyectadas(celda) : EMPTY_PROYECTADAS);
  }, [activeWindow?.header?.celda]);

  const handleProyectadasChange = (coords: ProyectadasCoords) => {
    setProyectadas(coords);
    if (activeWindow?.header?.celda) {
      saveProyectadas(activeWindow.header.celda, coords);
    }
  };

  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState<boolean>(false);
  const [isPltCatalogModalOpen, setIsPltCatalogModalOpen] = useState<boolean>(false);
  const [isCommentsExpanded, setIsCommentsExpanded] = useState<boolean>(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState<boolean>(false);

  // 1. Initialize Dark Mode Theme (aplica clase + persiste en localStorage)
  useEffect(() => {
    persistTheme(darkMode);
  }, [darkMode]);

  // Evitar de forma global que el scroll del mouse modifique los valores de inputs numéricos y desplegables
  useEffect(() => {
    const handleGlobalWheel = (e: WheelEvent) => {
      const activeEl = document.activeElement;
      if (activeEl) {
        const isInputNumber = activeEl.tagName === 'INPUT' && (activeEl as HTMLInputElement).type === 'number';
        const isSelect = activeEl.tagName === 'SELECT';

        if (isInputNumber || isSelect) {
          (activeEl as HTMLElement).blur();
        }
      }
    };

    document.addEventListener('wheel', handleGlobalWheel, { passive: true });
    return () => {
      document.removeEventListener('wheel', handleGlobalWheel);
    };
  }, []);

  // 2. Fetch catalogs first, then summaries and PLT trials on mount
  // Boot resiliente: si el backend está dormido (Render free) el primer intento
  // dispara el cold start (~1 min). apiFetch reintenta con backoff internamente;
  // si aún así falla, se muestra error con botón Reintentar y se sigue intentando
  // en segundo plano cada 10s hasta que el servidor responda (sin recargar la página).
  useEffect(() => {
    const loadCatalogs = async () => {
      try {
        const res = await apiFetch(`${API_BASE}/api/catalogs/all`, { retries: 4, timeoutMs: 60000 });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        initCatalogs(data);
        setCatalogsLoaded(true);
        setDbOnline(true);
        setBootAttempt(0);
        setBootFailed(false);
        // No pisar 'unsaved' si hay cambios pendientes (ventana o PLT): el
        // estado de sincronización lo gestiona el efecto reactivo.
        if (!hasPendingRef.current) {
          setSyncStatus('synced');
          setSyncMessage('Conectado al servidor de base de datos SQL Server.');
        }
        fetchWindows();
        fetch(`${API_BASE}/api/ventanas/filtros/opciones`, { headers: getAuthHeaders() })
          .then((r) => (r.ok ? r.json() : null))
          .then((opts) => {
            if (Array.isArray(opts?.anios) && opts.anios.length > 0) {
              setAvailableYears(opts.anios);
            }
          })
          .catch(() => { });
      } catch (err) {
        console.error("Error loading geomechanical catalogs:", err);
        setBootAttempt(a => a + 1);
        setSyncStatus('offline');
        setDbOnline(false);
        setSyncMessage('No se pudo conectar con el servidor. Puede estar despertando o fuera de línea.');
        setBootFailed(true);
        // Reintento automático en segundo plano: el servidor puede tardar en despertar
        setTimeout(() => {
          if (!catalogsLoadedRef.current) bootLoaderRef.current();
        }, 10_000);
      }
    };
    bootLoaderRef.current = loadCatalogs;
    loadCatalogs();
  }, []);

  // Cronómetro de actividad y verificación de conexión (config en config/connection.ts):
  // - Con actividad reciente (pestaña visible): ping rápido cada 20 s; en pestaña
  //   oculta con keep-awake activo: cada 8 min para mantener despierto hasta 45 min.
  // - Tras 45 min sin interacción (stopPingsAfterKeepAwake): se detienen los pings
  //   para no despertar un backend en reposo; al volver a la pestaña o interactuar,
  //   se envía un ping inmediato y se reanuda el ciclo.
  // - Si falla el ping rápido o una petición (red/timeout/502/503/504),
  //   confirmConnection realiza una confirmación corta de 1 intento (confirmMaxAttempts = 1, confirmTimeoutMs = 8000) y solo
  //   entonces marca offline; en offline reintenta cada 4 s y cierra el modal solo.
  const catalogsLoadedRef = useRef(false);
  useEffect(() => {
    catalogsLoadedRef.current = catalogsLoaded;
  }, [catalogsLoaded]);

  const lastActivityRef = useRef(Date.now());
  const scheduleReconnectRef = useRef<() => void>(() => { });

  useEffect(() => {
    let disposed = false;
    let timer: number | undefined;
    let stoppedByKeepAwake = false;
    let inIdleHiddenMode = false;
    let inFlightHeartbeat: Promise<void> | null = null;

    const clearTimer = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    };

    const runHeartbeat = async () => {
      if (disposed) return;
      if (inFlightHeartbeat) return inFlightHeartbeat;

      inFlightHeartbeat = (async () => {
        try {
          if (getConnectionState() === 'offline') {
            const ok = await confirmConnection(API_BASE);
            if (disposed) return;
            if (ok) {
              setDbOnline(true);
              setConnectionLost(false);
            }
            return;
          }

          const ok = await pingBackendFast(API_BASE);
          if (disposed) return;
          if (ok) {
            setConnectionState('online');
            setDbOnline(true);
            setConnectionLost(false);
          } else {
            const confirmedOk = await confirmConnection(API_BASE);
            if (disposed) return;
            if (confirmedOk) {
              setDbOnline(true);
              setConnectionLost(false);
            } else {
              setDbOnline(false);
              setConnectionLost(true);
            }
          }
        } finally {
          inFlightHeartbeat = null;
        }
      })();

      return inFlightHeartbeat;
    };

    const scheduleNext = () => {
      clearTimer();
      if (disposed) return;

      const offline = getConnectionState() === 'offline';
      const inactiveMs = Date.now() - lastActivityRef.current;
      const keepAwakeExpired = inactiveMs >= CONNECTION_CONFIG.keepAwakeMs;

      if (!offline && keepAwakeExpired && CONNECTION_CONFIG.stopPingsAfterKeepAwake) {
        stoppedByKeepAwake = true;
        inIdleHiddenMode = false;
        return;
      }

      stoppedByKeepAwake = false;
      let delay: number;
      if (offline) {
        inIdleHiddenMode = false;
        delay = CONNECTION_CONFIG.reconnectIntervalMs;
      } else if (document.visibilityState === 'visible' && !keepAwakeExpired) {
        inIdleHiddenMode = false;
        delay = CONNECTION_CONFIG.activeIntervalMs;
      } else {
        inIdleHiddenMode = keepAwakeExpired;
        delay = CONNECTION_CONFIG.hiddenIntervalMs;
      }

      timer = window.setTimeout(async () => {
        timer = undefined;
        if (disposed) return;

        const nowOffline = getConnectionState() === 'offline';
        const nowInactiveMs = Date.now() - lastActivityRef.current;
        if (!nowOffline && nowInactiveMs >= CONNECTION_CONFIG.keepAwakeMs && CONNECTION_CONFIG.stopPingsAfterKeepAwake) {
          stoppedByKeepAwake = true;
          inIdleHiddenMode = false;
          return;
        }

        await runHeartbeat();
        if (!disposed) scheduleNext();
      }, delay);
    };

    const triggerImmediateAndReschedule = () => {
      if (disposed) return;
      clearTimer();
      stoppedByKeepAwake = false;
      inIdleHiddenMode = false;
      void runHeartbeat().then(() => {
        if (!disposed) scheduleNext();
      });
    };

    const markActivity = () => {
      lastActivityRef.current = Date.now();
      if (stoppedByKeepAwake || inIdleHiddenMode) {
        triggerImmediateAndReschedule();
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        lastActivityRef.current = Date.now();
        triggerImmediateAndReschedule();
      } else if (!stoppedByKeepAwake && getConnectionState() !== 'offline') {
        scheduleNext();
      }
    };

    scheduleReconnectRef.current = () => {
      if (!disposed) scheduleNext();
    };

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(ev => window.addEventListener(ev, markActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    scheduleNext();

    return () => {
      disposed = true;
      scheduleReconnectRef.current = () => { };
      events.forEach(ev => window.removeEventListener(ev, markActivity));
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimer();
    };
  }, []);

  // Monitor global de conexión: cualquier petición o ping de confirmación que
  // marque 'offline' abre el modal; al volver 'online' se cierra automáticamente.
  useEffect(() => {
    const unsubscribe = onConnectionChange((state) => {
      if (state === 'offline') {
        setDbOnline(false);
        setConnectionLost(true);
        scheduleReconnectRef.current();
      } else {
        setDbOnline(true);
        setConnectionLost(false);
      }
    });
    if (getConnectionState() === 'offline') {
      setDbOnline(false);
      setConnectionLost(true);
      scheduleReconnectRef.current();
    }
    return unsubscribe;
  }, []);

  const handleRetryConnection = async () => {
    const ok = await confirmConnection(API_BASE);
    if (ok) {
      setDbOnline(true);
      setConnectionLost(false);
    }
  };

  const activeScope: PersistenceScope = currentView === 'plt_ensayos' ? 'plt' : 'core';
  const activePltCelda =
    (pltStandaloneCelda || activeWindow?.header?.celda || '').trim().toUpperCase() || null;

  const isActiveWindowNew = Boolean(
    activeWindow &&
    (isNewWindowOriginRef.current ||
      mapeoDraftStore.getDraft('core', activeWindow.header.celda)?.origin === 'new')
  );

  // 3. Revisión reactiva de diferencias y rastreo de celda activa
  const workspaceDiff = computeAllWindowsDiff(activeWindow, dbSnapshotData, {
    isActiveNewEntity: isActiveWindowNew,
  });

  // 3b. Revisión reactiva de cambios en Ensayos PLT (37 campos canónicos)
  const pltDiffSummary = useMemo(
    () => computePltIrregularDiff(pltSnapshotRef.current, pltEnsayos),
    [pltEnsayos, pltSyncTick]
  );

  const pendingPltCellsList = useMemo(
    () => [...new Set([...mapeoDraftStore.getPendingIds('plt'), ...getPendingPltCells()])],
    [pltEnsayos, pltSyncTick]
  );

  const alerts = useMemo(
    () => (activeScope === 'plt' ? pltAlerts : mappingAlerts),
    [activeScope, pltAlerts, mappingAlerts]
  );

  // Resúmenes de los borradores locales para el Dashboard (se recalcula con el diff).
  // Solo los que NO existen en BD: los pendientes que ya existen en BD (p.ej. importados
  // con nombre duplicado) se muestran sobre su fila normal, no como fila BORRADOR aparte.
  const pendingCellSummaries = useMemo(
    () => getLocalOnlyPendingSummaries(windows.map(w => w.name)),
    [workspaceDiff, pendingImports, windows]
  );

  // Nombres de TODAS las celdas pendientes: marcar con badge "PENDIENTE" su fila normal.
  const pendingCellNames = useMemo(
    () => getPendingCellNames(),
    [workspaceDiff, pendingImports]
  );

  // Celdas que existen en el sistema (BD + borradores locales) — SSOT para el
  // modal de import PLT (validación de destinos y estado de cada celda del Excel).
  // Se obtiene con un fetch DEDICADO de todas las celdas (independiente del
  // filtro/búsqueda actual del dashboard, que limitaría la lista).
  const [allCellNames, setAllCellNames] = useState<string[]>([]);
  const refreshAllCellNames = () => {
    fetch(`${API_BASE}/api/ventanas/celdas`, { headers: getAuthHeaders() })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (Array.isArray(data)) {
          setAllCellNames(data);
        }
      })
      .catch(() => { /* sin backend: solo borradores locales */ });
  };
  useEffect(() => {
    refreshAllCellNames();
  }, []);

  // Local storage can change independently of React. Read the current names,
  // but keep the QA/QC dependency stable while their contents are unchanged.
  const knownCellsKey = JSON.stringify([...new Set([...allCellNames, ...pendingCellNames])]);
  const knownCells = useMemo<string[]>(() => JSON.parse(knownCellsKey), [knownCellsKey]);

  const qaqcExtraCtx = useMemo<WindowQaQcExtraCtx>(() => ({
    dbCellNames: allCellNames.length > 0 ? allCellNames : windows.map(w => w.name),
    originalCelda: dbSnapshotData?.header?.celda || null,
    knownCells,
  }), [allCellNames, windows, dbSnapshotData?.header?.celda, knownCells]);

  useEffect(() => {
    if (!activeWindow || isLoadingWindow) return;
    const celda = activeWindow.header.celda;
    const ctx = { activeCelda: celda, pendingImports };
    safeSetItem('geolog_active_window_celda', celda, ctx);

    const existingCoreEnv = mapeoDraftStore.getDraft<WindowData>('core', celda);
    const coreBaseline = dbSnapshotData ?? existingCoreEnv?.baseline ?? null;
    const isNewOrigin = !dbSnapshotData && (isNewWindowOriginRef.current || existingCoreEnv?.origin === 'new');

    if (!isNewOrigin && !coreBaseline) {
      return;
    }

    const syncRes = mapeoDraftStore.syncDraft({
      entityId: celda,
      scope: 'core',
      origin: isNewOrigin ? 'new' : 'db',
      baseline: coreBaseline,
      draft: activeWindow,
      canonicalize: canonicalizeWindowCore,
    });

    if (syncRes.isDirty) {
      safeSetItem(`geolog_window_${celda}`, JSON.stringify(activeWindow), ctx);
      addPendingCell(celda);
    } else {
      localStorage.removeItem(`geolog_window_${celda}`);
      removePendingCell(celda);
    }
    setPltSyncTick((n) => n + 1);
  }, [activeWindow, dbSnapshotData, dbSnapshotHash, pendingImports, isLoadingWindow]);

  useEffect(() => {
    if (!catalogsLoaded) return;
    if (pltStandaloneCelda) {
      if (!hydratedPltStandaloneRef.current) {
        hydratedPltStandaloneRef.current = true;
        void handleSelectPltCell(pltStandaloneCelda);
      }
      return;
    }
    const targetCelda = activeWindow?.header?.celda?.trim()?.toUpperCase();
    if (targetCelda && loadedPltCeldaRef.current !== targetCelda) {
      fetchPltEnsayos(targetCelda, true);
    }
  }, [catalogsLoaded, activeWindow?.header?.celda, pltStandaloneCelda]);

  const corePendingNames = useMemo(() => {
    const names = new Set<string>(getPendingCoreCellNames());
    if (activeWindow && workspaceDiff.activeDiff.hasChanges) {
      names.add(activeWindow.header.celda.trim().toUpperCase());
    }
    return [...names];
  }, [activeWindow, workspaceDiff.activeDiff.hasChanges, pltSyncTick]);

  const activePltDirty = pltDiffSummary.totalChanges > 0;
  const allPltPendingNames = useMemo(() => {
    const names = new Set<string>(pendingPltCellsList);
    if (activePltCelda && activePltDirty) {
      names.add(activePltCelda);
    }
    return [...names];
  }, [pendingPltCellsList, activePltCelda, activePltDirty]);

  const coreBlockingCount = useMemo(
    () => mappingAlerts.filter(a => isBlockingValidationAlert(a.type)).length,
    [mappingAlerts]
  );

  const pltBlockingCount = useMemo(
    () => pltAlerts.filter(a => isBlockingValidationAlert(a.type)).length,
    [pltAlerts]
  );

  const coreSummary = useMemo<ScopeActionSummary>(() => ({
    scope: 'core',
    label: 'Ventana / Estructuras',
    entityName: activeWindow?.header.celda ?? null,
    activeDirty: Boolean(activeWindow && workspaceDiff.activeDiff.hasChanges),
    pendingCount: Math.max(workspaceDiff.totalWindowsWithChanges, corePendingNames.length),
    pendingNames: corePendingNames,
    blockingCount: coreBlockingCount,
  }), [activeWindow, workspaceDiff.activeDiff.hasChanges, workspaceDiff.totalWindowsWithChanges, corePendingNames, coreBlockingCount]);

  const pltSummary = useMemo<ScopeActionSummary>(() => ({
    scope: 'plt',
    label: 'PLT Irregulares',
    entityName: activePltCelda,
    activeDirty: activePltDirty,
    pendingCount: allPltPendingNames.length,
    pendingNames: allPltPendingNames,
    blockingCount: pltBlockingCount,
  }), [activePltCelda, activePltDirty, allPltPendingNames, pltBlockingCount]);

  // Actualización reactiva del estado de sincronización (amarillo / verde)
  // hasPendingRef: espejo SIEMPRE actual del estado pendiente (ventana + PLT),
  // para que los async (fetchWindows/catálogos) no lean valores STALE de un
  // closure anterior al decidir si pisan 'unsaved' (regla: inputs frescos).
  const hasPendingRef = useRef(false);
  useEffect(() => {
    const hasWindowChanges = coreSummary.pendingCount > 0;
    const hasPltChanges = pltSummary.pendingCount > 0;
    hasPendingRef.current = hasWindowChanges || hasPltChanges;
    if (hasWindowChanges || hasPltChanges) {
      setSyncStatus('unsaved');
      setSyncMessage('Cambios pendientes por sincronizar en SQL Server.');
    } else {
      setSyncStatus('synced');
      setSyncMessage('SQL Server Conectado. Todos los datos están sincronizados.');
    }
  }, [coreSummary.pendingCount, pltSummary.pendingCount]);

  const liveValidation = useWindowValidation(API_BASE, activeWindow, catalogsLoaded);
  const activeWindowRef = useRef(activeWindow);
  activeWindowRef.current = activeWindow;

  useEffect(() => {
    if (!activeWindow || !catalogsLoaded) {
      setCalculated(null);
      return;
    }
    const result = calculateWindowGeomec(activeWindow.header, activeWindow.joints);
    const geometry = liveValidation.result?.derived.geometry;
    setCalculated(
      geometry
        ? {
          ...result,
          largo: geometry.length_m,
          dip_hole: geometry.dip_hw,
          az_hole: geometry.az_hw,
          dip_dir_talud: geometry.dipdir_talud,
        }
        : result
    );
  }, [activeWindow, catalogsLoaded, liveValidation.result]);

  useEffect(() => {
    if (!catalogsLoaded) {
      setMappingAlerts([]);
      setPltAlerts([]);
      return;
    }
    const serverMappingAlerts = liveValidation.result?.issues || [];
    const dupAlerts = activeWindow ? validateWindowDuplicateCelda(activeWindow.header, qaqcExtraCtx) : [];
    const pendingAlert: QaQcAlert[] = activeWindow && !liveValidation.result ? [{
      fieldId: 'header-celda',
      ruleId: 'VALIDATION_PENDING',
      type: 'ADVERTENCIA',
      section: 'VALIDACIÓN',
      message: liveValidation.error || 'Validando el borrador con el servidor…',
    }] : [];
    setMappingAlerts([...serverMappingAlerts, ...dupAlerts, ...pendingAlert]);

    const pltHeaderCtx = pltStandaloneCelda ? pltStandaloneHeader : (activeWindow?.header ?? null);
    const pltQaQc = validatePltQAQC(pltEnsayos, pltHeaderCtx);
    const pltVacios = toVacioAlerts(validatePltEnsayosList(pltEnsayos));
    setPltAlerts([...pltQaQc, ...pltVacios]);

    if (activeWindow) {
      const blockingMessages = [
        ...serverMappingAlerts.filter(a => isBlockingValidationAlert(a.type)).map(a => a.message),
        ...dupAlerts.filter(a => isBlockingValidationAlert(a.type)).map(a => a.message),
      ];
      setCellValidation(
        activeWindow.header.celda,
        liveValidation.result ? blockingMessages : ['Borrador pendiente de validación con el servidor.'],
        liveValidation.result
          ? { rulesetVersion: liveValidation.result.ruleset_version, draftFingerprint: fastHashObject(activeWindow) }
          : {}
      );
    }
  }, [activeWindow, pltStandaloneCelda, pltStandaloneHeader, liveValidation.result, liveValidation.error, catalogsLoaded, pltEnsayos, qaqcExtraCtx]);

  // Resetear el registro de campos "tocados" al cambiar de ventana activa
  useEffect(() => {
    resetTouchedFields();
  }, [activeWindow?.header?.celda]);

  // Synchronize photo loading from localStorage when the active window celda changes
  useEffect(() => {
    if (activeWindow?.header.celda) {
      fetch(`${API_BASE}/api/ventanas/${activeWindow.header.celda}/fotos`, { headers: getAuthHeaders() })
        .then(res => {
          if (res.ok) return res.json();
          throw new Error();
        })
        .then(data => {
          const resolvedPhotos = (data.photos || ['', '', '', '']).map((p: string) =>
            p ? (p.startsWith('http') || p.startsWith('data:') ? p : `${API_BASE}${p}`) : ''
          );
          setPhotos(resolvedPhotos);
          setCaptions(data.captions || ['', '', '', '']);
        })
        .catch(() => {
          setPhotos(['', '', '', '']);
          setCaptions(['', '', '', '']);
        });
    } else {
      setPhotos(['', '', '', '']);
      setCaptions(['', '', '', '']);
    }
  }, [activeWindow?.header.celda]);

  const handlePhotosChange = (newPhotos: string[], newCaptions: string[]) => {
    setPhotos(newPhotos);
    setCaptions(newCaptions);
  };

  const [isExportingExcel, setIsExportingExcel] = useState(false);

  const handleExportExcel = async () => {
    if (!activeWindow) return;
    try {
      setIsExportingExcel(true);
      const liveGsi = GSI_VISUAL_AUTO && calculated
        ? (suggestGsiVisual(calculated.rqd_est, calculated.condicion_rating_89) ?? activeWindow.header.gsi_visual)
        : activeWindow.header.gsi_visual;

      const exportData = {
        codigo: activeWindow.header.celda || 'VENTANA',
        header: {
          ...activeWindow.header,
          gsi_visual: liveGsi,
          gsi_visual_rmr76: liveGsi,
          gsi_visual_rmr89: liveGsi,
        },
        joints: activeWindow.joints,
      };
      await exportVentanaFromMemory(exportData, undefined, API_BASE);
    } catch (err: any) {
      console.error('Error al exportar ventana a Excel:', err);
    } finally {
      setIsExportingExcel(false);
    }
  };

  const fetchSeqRef = useRef(0);
  const fetchAbortRef = useRef<AbortController | null>(null);

  const fetchWindows = async (
    p?: number,
    ps?: number,
    dr?: string,
    searchTerm?: string,
    isGlobalSearch?: boolean,
    advFilters?: typeof advancedFilters,
    projOverride?: string,
    orderByOverride?: typeof orderBy,
    orderDirOverride?: typeof orderDir
  ) => {
    const reqId = ++fetchSeqRef.current;
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
    }
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(p || page),
        page_size: String(ps || pageSize),
        order_by: orderByOverride || orderBy,
        order_dir: orderDirOverride || orderDir,
      });

      const af = advFilters || advancedFilters;
      const projActive = projOverride !== undefined ? projOverride : selectedProject;
      const hasCustomDates = Boolean((af.fechaDesde || '').trim() || (af.fechaHasta || '').trim());
      const hasExplicitSearch = Boolean((searchTerm && searchTerm.trim()) || af.celda.trim() || (af.anio || '').trim());
      if (isGlobalSearch !== undefined || hasExplicitSearch) {
        params.set('search_global', String((Boolean(isGlobalSearch) || hasExplicitSearch) && !hasCustomDates));
      }

      if (projActive && projActive !== 'Todos') {
        params.set('proyecto', projActive);
      } else if ((af.proyecto || '').trim()) {
        params.set('proyecto', (af.proyecto || '').trim());
      }
      if (af.celda.trim()) params.set('q', af.celda.trim());
      if (af.sector.trim()) params.set('sector', af.sector.trim());
      if ((af.mapeador || '').trim()) params.set('mapeador', (af.mapeador || '').trim());
      if ((af.anio || '').trim()) params.set('anio', (af.anio || '').trim());
      if (af.rmr76 !== '') params.set('rmr76', String(Number(af.rmr76)));
      if (af.rmr89 !== '') params.set('rmr89', String(Number(af.rmr89)));
      if (af.rqd76 !== '') params.set('rqd76', String(Number(af.rqd76)));
      if (af.rqd89 !== '') params.set('rqd89', String(Number(af.rqd89)));
      if (af.gsi !== '') params.set('gsi', String(Number(af.gsi)));

      // Calcular fecha_desde/fecha_hasta según fechas personalizadas o dateRange (cuando no hay año seleccionado)
      const drActive = dr || activeDateRange;
      if (hasCustomDates) {
        if ((af.fechaDesde || '').trim()) params.set('fecha_desde', (af.fechaDesde || '').trim());
        if ((af.fechaHasta || '').trim()) params.set('fecha_hasta', (af.fechaHasta || '').trim());
      } else if (!(af.anio || '').trim()) {
        const now = new Date();
        if (drActive === 'hoy') {
          const today = now.toISOString().split('T')[0];
          params.set('fecha_desde', today);
          params.set('fecha_hasta', today);
        } else if (drActive === 'ayer') {
          const yesterday = new Date(now);
          yesterday.setDate(yesterday.getDate() - 1);
          params.set('fecha_desde', yesterday.toISOString().split('T')[0]);
          params.set('fecha_hasta', yesterday.toISOString().split('T')[0]);
        } else if (drActive === 'semana') {
          const weekAgo = new Date(now);
          weekAgo.setDate(weekAgo.getDate() - 7);
          params.set('fecha_desde', weekAgo.toISOString().split('T')[0]);
          params.set('fecha_hasta', now.toISOString().split('T')[0]);
        } else if (drActive === 'mes') {
          const monthAgo = new Date(now);
          monthAgo.setMonth(monthAgo.getMonth() - 1);
          params.set('fecha_desde', monthAgo.toISOString().split('T')[0]);
          params.set('fecha_hasta', now.toISOString().split('T')[0]);
        } else if (drActive === 'ano') {
          params.set('fecha_desde', `${now.getFullYear()}-01-01`);
          params.set('fecha_hasta', now.toISOString().split('T')[0]);
        }
      }

      if (searchTerm) params.set('q', searchTerm);

      const res = await fetch(`${API_BASE}/api/ventanas?${params}`, {
        headers: getAuthHeaders(),
        signal: controller.signal,
      });
      if (reqId !== fetchSeqRef.current) return;
      if (res.ok) {
        const data = await res.json();
        if (reqId !== fetchSeqRef.current) return;
        const summaries: WindowSummary[] = data.items.map((v: any) => ({
          name: v.codigo,
          proyecto: v.proyecto || '',
          campania: v.campania || '',
          fecha_mapeo: v.fecha_mapeo || '',
          sector_geotecnico: v.sector_geotecnico || '',
          geologo: v.mapeador || 'N/A',
          lito_1: v.lito_1 || '',
          largo: v.largo_m !== null ? v.largo_m : 0,
          altura: v.altura_m || 0,
          nivel: v.nivel || '',
          rmr_76: v.rmr_76 !== null ? v.rmr_76 : 0,
          rmr_89: v.rmr_89 !== null ? v.rmr_89 : 0,
          rqd76_pct: v.rqd76_pct !== null && v.rqd76_pct !== undefined ? v.rqd76_pct : null,
          rqd89_pct: v.rqd89_pct !== null && v.rqd89_pct !== undefined ? v.rqd89_pct : null,
          gsi_visual: v.gsi_visual !== null && v.gsi_visual !== undefined ? v.gsi_visual : null,
          class_89: v.rmr_89 >= 81 ? 'MUY BUENA' : v.rmr_89 >= 61 ? 'BUENA' : v.rmr_89 >= 41 ? 'MALA' : 'MUY MALA',
          plt_count: typeof v.plt_count === 'number' ? v.plt_count : 0,
        }));
        setWindows(summaries);
        setKpis(data.kpis);
        setTotalFiltered(data.total_filtered);
        setTotalPages(data.total_pages);
        setPage(data.page);
        setDbOnline(true);
        // No pisar 'unsaved': el estado de sincronización lo gestiona el efecto
        // reactivo según los diffs (ventana + PLT). fetchWindows corre al montar
        // y al aplicar filtros; un 'synced' incondicional desactivaría el botón
        // de guardar aunque haya cambios pendientes (p. ej. registros PLT
        // importados y persistidos en localStorage).
        if (!hasPendingRef.current) {
          setSyncStatus('synced');
          setSyncMessage(`${data.total_filtered.toLocaleString()} celdas en ${data.page}/${data.total_pages} páginas.`);
        }
        return data;
      } else {
        throw new Error();
      }
    } catch (e: any) {
      if (e?.name === 'AbortError' || reqId !== fetchSeqRef.current) return;
      console.warn("Backend offline, loading from local cache.", e);
      setSyncStatus('offline');
      setDbOnline(false);
      setSyncMessage("Servidor backend desconectado.");
    } finally {
      if (reqId === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  };

  const loadedPltCeldaRef = useRef<string | null>(null);

  const fetchPltEnsayos = async (celda?: string, force: boolean = false) => {
    const targetCelda = (celda || pltStandaloneCelda || activeWindow?.header?.celda || "").trim().toUpperCase();
    if (!targetCelda) {
      setPltEnsayos([]);
      pltSnapshotRef.current = [];
      loadedPltCeldaRef.current = null;
      return;
    }

    if (!force && loadedPltCeldaRef.current === targetCelda) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/ensayos-plt?celda=${encodeURIComponent(targetCelda)}`, { headers: getAuthHeaders() });
      if (res.ok) {
        const data = await res.json();
        const computed = (data || []).map((r: any) => applyPltFormulas(r));
        // Re-hidratar los registros PLT importados pendientes (delta local):
        // el snapshot queda SOLO con los de BD para que el diff los marque
        // como cambios pendientes (mismo modelo que el import de Mapeo).
        const delta = getPltDelta(targetCelda);
        const deltaMode = getPltDeltaMode(targetCelda);
        if (deltaMode === 'full') {
          const deltaComputed = delta.map((r: any) => applyPltFormulas(r));
          if (computePltIrregularDiff(computed, deltaComputed).totalChanges === 0) {
            clearPltDelta(targetCelda);
            removePendingPltCell(targetCelda);
            mapeoDraftStore.discardDraft('plt', targetCelda);
            setPltEnsayos(computed);
          } else {
            setPltEnsayos(deltaComputed);
          }
        } else if (delta.length > 0) {
          const seenIds = new Set(computed.map((r: any) => String(r?.id ?? '')));
          const extras = delta
            .filter((d: any) => !seenIds.has(String(d?.id ?? '')))
            .map((r: any) => applyPltFormulas(r));
          setPltEnsayos([...computed, ...extras]);
        } else {
          setPltEnsayos(computed);
        }
        pltSnapshotRef.current = JSON.parse(JSON.stringify(computed));
        loadedPltCeldaRef.current = targetCelda;
        setDbOnline(true);
        setPltSyncTick((n) => n + 1);
      }
    } catch (e) {
      console.warn("Failed to fetch PLT trials from database, preserving local baseline.", e);
      setDbOnline(false);
      const pltEnv = mapeoDraftStore.getDraft<any[]>('plt', targetCelda);
      const localDraft = pltEnv?.draft ?? getPltDelta(targetCelda);
      const localMode = getPltDeltaMode(targetCelda);
      const cached = localStorage.getItem(`plt_ensayos_${targetCelda}`);
      let cachedRows: any[] | null = null;
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          cachedRows = parsed.rows || parsed || [];
        } catch {
          cachedRows = null;
        }
      }
      const preservedBaseline = pltEnv?.baseline ?? cachedRows ?? [];
      if (pltEnv?.draft || localMode === 'full' || localDraft.length > 0) {
        const computedDraft = localDraft.map((r: any) => applyPltFormulas(r));
        setPltEnsayos(computedDraft);
        pltSnapshotRef.current = JSON.parse(JSON.stringify(preservedBaseline));
        loadedPltCeldaRef.current = targetCelda;
      } else if (cachedRows) {
        setPltEnsayos(cachedRows);
        pltSnapshotRef.current = JSON.parse(JSON.stringify(cachedRows));
        loadedPltCeldaRef.current = targetCelda;
      } else {
        setPltEnsayos([]);
        pltSnapshotRef.current = [];
        loadedPltCeldaRef.current = targetCelda;
      }
      setPltSyncTick((n) => n + 1);
    }
  };

  const handleSelectPltCell = async (celda: string) => {
    hydratedPltStandaloneRef.current = true;
    const clean = (celda || '').trim().toUpperCase();
    const mapeoCelda = activeWindow?.header?.celda?.trim()?.toUpperCase() || '';
    if (!clean || (mapeoCelda && clean === mapeoCelda)) {
      setPltStandaloneCelda(null);
      setPltStandaloneHeader(null);
      if (mapeoCelda) {
        await fetchPltEnsayos(mapeoCelda, true);
      } else {
        setPltEnsayos([]);
        pltSnapshotRef.current = [];
        loadedPltCeldaRef.current = null;
      }
      return;
    }

    setPltStandaloneCelda(clean);
    // Obtener cabecera referencial de la celda sin tocar activeWindow (Mapeo por Ventana)
    let hdr: WindowHeader | null = null;
    try {
      const res = await fetch(`${API_BASE}/api/ventanas/${encodeURIComponent(clean)}`, { headers: getAuthHeaders() });
      if (res.ok) {
        const v = await res.json();
        hdr = windowFromServerResponse(v).header;
      }
    } catch {
      // ignore
    }
    if (!hdr) {
      const cached = getCachedCellRaw(clean);
      if (cached) {
        try {
          hdr = JSON.parse(cached)?.header ?? null;
        } catch {
          hdr = null;
        }
      }
    }
    setPltStandaloneHeader(hdr);
    await fetchPltEnsayos(clean, true);
  };

  const persistPltDraft = (celda: string, rows: any[], baseline: any[]) => {
    const pltSync = mapeoDraftStore.syncDraft({
      entityId: celda,
      scope: 'plt',
      origin: 'db',
      baseline,
      draft: rows,
      canonicalize: canonicalizePltIrregularRows,
    });
    if (pltSync.isDirty) {
      savePltDelta(celda, rows, 'full');
      addPendingPltCell(celda);
    } else {
      clearPltDelta(celda);
      removePendingPltCell(celda);
    }
  };

  const handlePltChange = (newRows: any[]) => {
    setPltEnsayos(newRows);
    const celda = (pltStandaloneCelda || activeWindow?.header?.celda)?.trim()?.toUpperCase();
    if (celda) {
      persistPltDraft(celda, newRows, pltSnapshotRef.current);
      setPltSyncTick((n) => n + 1);
    }
  };

  /**
   * Importación PLT (una sola vía, mismo modelo que el import de Mapeo):
   * agrega los registros al estado de la celda destino, los PERSISTE como
   * delta local (sobreviven recargas) y los registra como pendientes.
   * Si la celda destino no es la activa, cambia la ventana activa y la vista
   * a Ensayos PLT automáticamente.
   */
  const handlePltImport = async (celda: string, rows: any[]) => {
    if (!celda || !Array.isArray(rows) || rows.length === 0) return;
    // Computar los campos derivados (muestra_valida_*, diam_equiv, f, is, is50,
    // ucs, resistencia) ANTES de entrar al estado: la validación QA/QC los exige
    // y el resto del sistema (fetch BD, grilla) siempre trabaja con filas
    // computadas. Sin esto, las filas importadas nunca podrían guardarse.
    const computedRows = rows.map((r: any) => applyPltFormulas(r));
    const clean = celda.trim().toUpperCase();
    const activePltTarget = (pltStandaloneCelda || activeWindow?.header?.celda || '').trim().toUpperCase();
    if (activePltTarget !== clean) {
      await handleSelectPltCell(clean);
      setPltSubTab('registro');
      setCurrentView('plt_ensayos');
    }
    setPltEnsayos(prev => {
      const merged = [...prev, ...computedRows];
      persistPltDraft(clean, merged, pltSnapshotRef.current);
      return merged;
    });
    setPltSyncTick((n) => n + 1);
  };

  const handleSelectWindow = async (name: string, options?: { stayInPlt?: boolean }) => {
    const stayInPlt = Boolean(options?.stayInPlt);
    setSyncStatus('saving');
    // Carga desde el caché local (borrador). Devuelve true si se cargó.
    const loadCachedLocal = (): boolean => {
      const cached = getCachedCellRaw(name);
      if (!cached) return false;
      try {
        const parsed = JSON.parse(cached);
        // Normalizar SIEMPRE con el mismo criterio que windowFromServerResponse
        // (intemperismo del header): si se usa el default 'd', alteracion difiere
        // del snapshot → hash distinto → la celda se marca pendiente al abrirla
        // sin tocar nada y el diff muestra cambios que no existen.
        parsed.joints = normalizeJoints(parsed.joints || [], parsed.header?.intemperia);
        setActiveWindow(parsed);
        const snapshotRaw = localStorage.getItem(`geolog_window_snapshot_${name}`);
        const coreEnv = mapeoDraftStore.getDraft<WindowData>('core', name);
        if (snapshotRaw) {
          const snapParsed = JSON.parse(snapshotRaw);
          isNewWindowOriginRef.current = false;
          setDbSnapshotData(snapParsed);
          setDbSnapshotHash(fastHashObject(snapParsed));
        } else if (coreEnv?.baseline) {
          isNewWindowOriginRef.current = false;
          setDbSnapshotData(coreEnv.baseline);
          setDbSnapshotHash(fastHashObject(coreEnv.baseline));
        } else {
          isNewWindowOriginRef.current = coreEnv ? coreEnv.origin === 'new' : isCellPending(name);
          setDbSnapshotData(null);
          setDbSnapshotHash(null);
        }
        return true;
      } catch {
        return false; // caché corrupto
      }
    };

    try {
      const res = await fetch(`${API_BASE}/api/ventanas/${name}`, { headers: getAuthHeaders() });
      if (res.ok) {
        const v = await res.json();
        const loadedWindow = windowFromServerResponse(v);
        // Aplicar la política de cascada (distancia ≤ largo) al BASELINE antes
        // de guardarlo como snapshot/hash: así caché y snapshot quedan
        // consistentes y la celda no se marca pendiente con "cambios de
        // discontinuidad" solo por el ajuste automático al abrirla.
        loadedWindow.joints = applyDistanceCascade(
          loadedWindow.header,
          loadedWindow.joints,
          calculateWindowGeomec(loadedWindow.header, loadedWindow.joints).largo
        );

        // Si la celda tiene una versión local con cambios sin guardar (solo CORE),
        // esa versión es el estado activo y la BD solo es el baseline del diff.
        const cachedLocalRaw = getCachedCellRaw(name);
        let hasLocalPending = isCoreCellPending(name) && !!cachedLocalRaw;

        // Reparación silenciosa de residuos viejos: si el borrador local es
        // IDÉNTICO a la BD (mismos valores, ignorando formato/orden de keys),
        // no es un cambio real → se limpia automáticamente para que no marque
        // la celda como pendiente al abrirla sin haber tocado nada.
        if (hasLocalPending && cachedLocalRaw) {
          try {
            const cachedParsed = JSON.parse(cachedLocalRaw);
            const cachedNorm: any = {
              header: cachedParsed.header,
              joints: normalizeJoints(cachedParsed.joints || [], cachedParsed.header?.intemperia),
            };
            if (canonicalEqual(cachedNorm, loadedWindow)) {
              removePendingCell(name);
              mapeoDraftStore.discardDraft('core', name);
              hasLocalPending = false;
            }
          } catch {
            // caché corrupto: se ignora y se usa la versión fresca de BD
            removePendingCell(name);
            mapeoDraftStore.discardDraft('core', name);
            hasLocalPending = false;
          }
        }

        let activeToUse = loadedWindow;
        if (hasLocalPending && cachedLocalRaw) {
          try {
            const localParsed = JSON.parse(cachedLocalRaw);
            localParsed.joints = normalizeJoints(localParsed.joints || [], localParsed.header?.intemperia);
            activeToUse = localParsed;
          } catch {
            activeToUse = loadedWindow; // caché corrupto: usar la versión de BD
          }
        }
        const snapshotHash = fastHashObject(loadedWindow);
        isNewWindowOriginRef.current = false;

        setActiveWindow(activeToUse);
        setDbSnapshotData(loadedWindow);
        setDbSnapshotHash(snapshotHash);

        const ctx = { activeCelda: name, pendingImports };
        safeSetItem('geolog_active_window_celda', name, ctx);
        safeSetItem(`geolog_window_${name}`, JSON.stringify(activeToUse), ctx);
        safeSetItem(`geolog_window_snapshot_${name}`, JSON.stringify(loadedWindow), ctx);
        safeSetItem(`geolog_window_snapshot_hash_${name}`, snapshotHash, ctx);

        // Regla 1 (Opción A): al cambiar de celda, eliminar el caché de todas
        // las celdas no protegidas (activa, pendientes, recién importadas).
        evictSincronizadas(ctx);

        fetchPltEnsayos(name);
        setPltStandaloneCelda(null);
        setPltStandaloneHeader(null);
        setDbOnline(true);
        if (!hasPendingRef.current) {
          setSyncStatus('synced');
        } else {
          setSyncStatus('unsaved');
        }
        setCurrentView(stayInPlt ? 'plt_ensayos' : 'mapeo');
        setSelectedRowIndex(0);
        return;
      }

      if (res.status === 404) {
        // La celda no existe en BD (borrador local): NO es una desconexión.
        // El estado de sincronización lo recalcula el efecto reactivo.
        const loaded = loadCachedLocal();
        if (!loaded && stayInPlt) {
          const cleanName = name.trim().toUpperCase();
          setPltStandaloneCelda(cleanName);
          await fetchPltEnsayos(cleanName, true);
          setCurrentView('plt_ensayos');
          return;
        }
        if (!loaded) {
          if (!hasPendingRef.current) {
            setSyncStatus('synced');
            setSyncMessage('SQL Server Conectado.');
          } else {
            setSyncStatus('unsaved');
          }
        }
        setCurrentView(stayInPlt ? 'plt_ensayos' : 'mapeo');
        return;
      }

      throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      console.warn("Loading cached local window: ", name, e);
      loadCachedLocal();
      setSyncStatus('offline');
      setDbOnline(false);
      setSyncMessage('SQL Server Desconectado.');
      setCurrentView('mapeo');
    }
  };

  const handleCreateWindow = async (newWindow: any) => {
    const formatted: WindowData = {
      header: {
        celda: newWindow.celda,
        este_from: newWindow.este_from,
        norte_from: newWindow.norte_from,
        cota_from: newWindow.cota_from,
        este_to: newWindow.este_to,
        norte_to: newWindow.norte_to,
        cota_to: newWindow.cota_to,
        altura: newWindow.altura,
        dip_talud: newWindow.dip_talud,
        dipdir_talud: newWindow.dipdir_talud,
        dip_hw: newWindow.dip_hw,
        az_hw: newWindow.az_hw,
        unidad_litologica: newWindow.lito_model || '',
        lito_1: newWindow.lito_model || '',
        lito_2: '',
        lito_3: newWindow.lito_3 || '',
        mapeador: newWindow.mapeador,
        sector: newWindow.sector,
        fase: newWindow.fase,
        nivel: newWindow.nivel,
        sect_geot: newWindow.sect_geot,
        fecha: newWindow.fecha,
        condicion_agua: newWindow.condicion_agua || '',
        resistencia_ucs: newWindow.resistencia_ucs || '',
        comentario: '',
        campania: newWindow.campania,
        gsi_estructura: '',
        gsi_superficie: '',
        gsi_visual: 0,
        control_estructural: 0,
        efectos_voladura: 0,
        ucs_mpa: 0,
        is50_mpa: 0
      },
      joints: normalizeJoints([])
    };

    isNewWindowOriginRef.current = true;
    mapeoDraftStore.syncDraft({
      entityId: formatted.header.celda,
      scope: 'core',
      origin: 'new',
      baseline: null,
      draft: formatted,
      canonicalize: canonicalizeWindowCore,
    });
    setActiveWindow(formatted);
    setDbSnapshotData(null);
    setDbSnapshotHash(null);
    safeSetItem('geolog_active_window_celda', formatted.header.celda, { activeCelda: formatted.header.celda, pendingImports });
    // NO escribir geolog_window_* aquí: el useEffect de rastreo lo hará en el siguiente ciclo
    // de render, después de que computeWindowDiff detecte correctamente la celda como nueva.

    // Si el modal de creación capturó coordenadas proyectadas, persistirlas ahora en
    // localStorage (fuera del snapshot/hash de la BD) y sincronizar el estado React.
    if (newWindow.proyectadas && isProyectadasDirty(newWindow.proyectadas)) {
      saveProyectadas(formatted.header.celda, newWindow.proyectadas);
      setProyectadas(newWindow.proyectadas);
    }

    setCurrentView('mapeo');
    setSyncStatus('unsaved');
  };

  const handleDeleteWindow = async (name: string) => {
    // Borrador local puro: no existe en BD (no tiene snapshot). Eliminarlo
    // significa descartarlo del workspace, sin tocar SQL Server.
    const isLocalOnly = isCellPending(name) && !localStorage.getItem(`geolog_window_snapshot_${name}`);
    if (isLocalOnly) {
      if (!confirm(`El borrador local '${name}' aún no está en la base de datos. Al eliminarlo se perderá definitivamente. ¿Continuar?`)) {
        return;
      }
      discardLocalCell(name);
      clearPendingImport(name);
      if (activeWindow?.header.celda === name) {
        setActiveWindow(null);
      }
      setCurrentView('dashboard');
      return;
    }

    if (!confirm(`¿Está seguro de que desea eliminar permanentemente la celda ${name}? Se borrará de SQL Server.`)) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/ventanas/${name}`, { method: 'DELETE', headers: getAuthHeaders() });
      if (res.ok) {
        setDbOnline(true);
        if (!hasPendingRef.current) {
          setSyncStatus('synced');
          setSyncMessage(`Celda ${name} eliminada con éxito.`);
        } else {
          setSyncStatus('unsaved');
        }
        fetchWindows();
        fetch(`${API_BASE}/api/ventanas/filtros/opciones`, { headers: getAuthHeaders() })
          .then((r) => (r.ok ? r.json() : null))
          .then((opts) => {
            if (Array.isArray(opts?.anios) && opts.anios.length > 0) {
              setAvailableYears(opts.anios);
            }
          })
          .catch(() => { });
        refreshAllCellNames();
      } else {
        throw new Error();
      }
    } catch (e) {
      console.warn("Failed to delete from DB, deleting locally.", e);
      const updated = windows.filter(w => w.name !== name);
      setWindows(updated);
      setSyncStatus('offline');
      setDbOnline(false);
    }

    // Limpiar cualquier resto local de la celda (pendientes + caché) en ambos caminos
    discardLocalCell(name);
    clearPendingImport(name);

    if (activeWindow?.header.celda === name) {
      setActiveWindow(null);
    }
    setCurrentView('dashboard');
  };

  /**
   * Fase 2 del import: las celdas del Excel NO se escriben directo en BD.
   * Se convierten en borradores pendientes (localStorage) con su estado de
   * validación, y se suben recién con GUARDAR CAMBIOS (QA/QC + colisiones).
   * Acepta el contrato compartido del importador (Excel y Escaneo IA).
   */
  const handleImportToPending = async (items: ImportedCellItem[]) => {
    if (!Array.isArray(items) || items.length === 0) return;

    // Regla 3 — middleware de espacio: no importar si el navegador no tiene lugar
    const space = canImport(items.length);
    if (!space.ok) {
      alert(
        space.code === 'IMPORT_LIMITED'
          ? `Solo hay espacio en el navegador para ${space.maxCells} celda(s). Guarde sus cambios pendientes o importe menos celdas.`
          : 'El almacenamiento del navegador está lleno. Guarde sus cambios pendientes para liberar espacio e intente de nuevo.'
      );
      return;
    }

    let imported = 0;
    const firstCelda = items[0]?.codigo_final;

    // Baselines: el GET /ventanas/{celda} solo aporta si la celda YA existe
    // en BD (para celdas nuevas devolvía 404 y se descartaba). Se hace solo
    // para las existentes y con concurrencia limitada en vez de secuencial.
    const prepared = items
      .map(item => ({ item, windowData: excelDataToWindowData(item.codigo_final, item.excel_data, item.estructuras) }))
      .filter((p): p is { item: ImportedCellItem; windowData: WindowData } => p.windowData !== null);

    const needBaseline = prepared.filter(({ item, windowData }) => {
      const celda = windowData.header.celda;
      if (celda === firstCelda) return false;
      if (localStorage.getItem(`geolog_window_snapshot_${celda}`)) return false;
      return item.exists_in_db === true;
    });

    const BASELINE_CONCURRENCY = 5;
    for (let i = 0; i < needBaseline.length; i += BASELINE_CONCURRENCY) {
      await Promise.all(needBaseline.slice(i, i + BASELINE_CONCURRENCY).map(async ({ windowData }) => {
        const celda = windowData.header.celda;
        const ctx = { activeCelda: celda };
        try {
          const res = await fetch(`${API_BASE}/api/ventanas/${encodeURIComponent(celda)}`, { headers: getAuthHeaders() });
          if (res.ok) {
            const v = await res.json();
            const baseline = windowFromServerResponse(v);
            // Misma política de cascada que handleSelectWindow: el baseline del
            // import también debe quedar consistente con el caché.
            baseline.joints = applyDistanceCascade(
              baseline.header,
              baseline.joints,
              calculateWindowGeomec(baseline.header, baseline.joints).largo
            );
            safeSetItem(`geolog_window_snapshot_${celda}`, JSON.stringify(baseline), ctx);
            safeSetItem(`geolog_window_snapshot_hash_${celda}`, fastHashObject(baseline), ctx);
          }
        } catch {
          // offline: quedará como borrador nuevo; el guardado avisará si colisiona
        }
      }));
    }

    for (const { item, windowData } of prepared) {
      const celda = windowData.header.celda;
      const ctx = { activeCelda: celda };
      let existingSnap: WindowData | null = null;
      try {
        const snapStr = localStorage.getItem(`geolog_window_snapshot_${celda}`);
        if (snapStr) existingSnap = JSON.parse(snapStr);
      } catch { }
      const isNewImport = !existingSnap && item.exists_in_db !== true;
      mapeoDraftStore.syncDraft({
        entityId: celda,
        scope: 'core',
        origin: isNewImport ? 'new' : 'db',
        baseline: existingSnap,
        draft: windowData,
        canonicalize: canonicalizeWindowCore,
      });
      safeSetItem(`geolog_window_${celda}`, JSON.stringify(windowData), ctx);

      addPendingCell(celda);
      // Estado inicial mientras se ejecuta validación fresca contra el servidor
      setCellValidation(celda, ['Borrador importado pendiente de validación.']);
      imported++;
    }

    if (imported === 0) return;

    const codes = items.map(i => i.codigo_final);
    setPendingImports(prev => [...new Set([...prev, ...codes])]);
    setSyncStatus('unsaved');
    setSyncMessage(`${imported} celda(s) importadas como borradores. Revise los datos y use GUARDAR CAMBIOS para subirlas a la base de datos.`);
    handleSelectWindow(items[0].codigo_final);
  };

  const handleRenameActiveCelda = async (newCeldaName: string) => {
    if (!activeWindow) return;
    const oldCeldaName = activeWindow.header.celda;
    const cleanNewName = newCeldaName.trim().toUpperCase();

    if (!cleanNewName || oldCeldaName === cleanNewName) return;

    // 1. Actualizar estado local inmediatamente
    const updatedHeader: WindowHeader = {
      ...activeWindow.header,
      celda: cleanNewName
    };

    const updatedWindow: WindowData = {
      ...activeWindow,
      header: updatedHeader
    };

    // 2. Intentar actualizar en servidor SQL Server
    try {
      const res = await fetch(`${RESOLVED_API_BASE}/api/ventanas/${encodeURIComponent(oldCeldaName)}/rename`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ new_codigo: cleanNewName })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Error al renombrar la celda en el servidor.");
      }
      setDbOnline(true);
      if (!hasPendingRef.current) {
        setSyncStatus('synced');
        setSyncMessage(`Celda renombrada a '${cleanNewName}' en SQL Server.`);
      } else {
        setSyncStatus('unsaved');
      }
    } catch (err) {
      console.warn("Backend rename offline or failed, applying local snapshot migration:", err);
      setSyncStatus('offline');
      setDbOnline(false);
      setSyncMessage(`Celda renombrada localmente a '${cleanNewName}'.`);
    }

    // 3. Migrar llaves de LocalStorage y snapshot tree
    try {
      const ctx = { activeCelda: cleanNewName, pendingImports };
      const windowCache = localStorage.getItem(`geolog_window_${oldCeldaName}`);
      if (windowCache) {
        const parsed = JSON.parse(windowCache);
        parsed.header.celda = cleanNewName;
        safeSetItem(`geolog_window_${cleanNewName}`, JSON.stringify(parsed), ctx);
        localStorage.removeItem(`geolog_window_${oldCeldaName}`);
      } else {
        safeSetItem(`geolog_window_${cleanNewName}`, JSON.stringify(updatedWindow), ctx);
      }

      const snapshotCache = localStorage.getItem(`geolog_window_snapshot_${oldCeldaName}`);
      if (snapshotCache) {
        const parsedSnap = JSON.parse(snapshotCache);
        parsedSnap.header.celda = cleanNewName;
        safeSetItem(`geolog_window_snapshot_${cleanNewName}`, JSON.stringify(parsedSnap), ctx);
        localStorage.removeItem(`geolog_window_snapshot_${oldCeldaName}`);
      }

      const hashCache = localStorage.getItem(`geolog_window_snapshot_hash_${oldCeldaName}`);
      if (hashCache) {
        safeSetItem(`geolog_window_snapshot_hash_${cleanNewName}`, hashCache, ctx);
        localStorage.removeItem(`geolog_window_snapshot_hash_${oldCeldaName}`);
      }

      const pltCache = localStorage.getItem(`plt_ensayos_${oldCeldaName}`);
      if (pltCache) {
        safeSetItem(`plt_ensayos_${cleanNewName}`, pltCache, ctx);
        localStorage.removeItem(`plt_ensayos_${oldCeldaName}`);
      }

      safeSetItem('geolog_active_window_celda', cleanNewName, ctx);

      // Migrar borradores desacoplados Core / PLT y coordenadas PROYECTADAS
      mapeoDraftStore.renameEntityDraft('core', oldCeldaName, cleanNewName);
      mapeoDraftStore.renameEntityDraft('plt', oldCeldaName, cleanNewName);
      renameProyectadasKey(oldCeldaName, cleanNewName);
    } catch (e) {
      console.error("Error al migrar claves de LocalStorage:", e);
    }

    // 4. Actualizar referencias en estado React
    setActiveWindow(updatedWindow);

    if (dbSnapshotData) {
      setDbSnapshotData({
        ...dbSnapshotData,
        header: { ...dbSnapshotData.header, celda: cleanNewName }
      });
    }

    // Refrescar listado de celdas
    fetchWindows();
    refreshAllCellNames();
  };

  // Paginación y filtros del Dashboard
  const handleSearchSubmit = (term: string, globalSearch: boolean) => {
    setSearchTerm(term);
    setIsGlobalSearch(globalSearch);
    setPage(1);
    fetchWindows(1, pageSize, activeDateRange, term, globalSearch);
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setIsGlobalSearch(false);
    setPage(1);
    fetchWindows(1, pageSize, activeDateRange, '', false);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    fetchWindows(newPage, pageSize, activeDateRange, searchTerm, isGlobalSearch);
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setPage(1);
    fetchWindows(1, newSize, activeDateRange, searchTerm, isGlobalSearch);
  };

  const handleFilterChange = (filters: { dateRange?: string }) => {
    const newDr = filters.dateRange || activeDateRange;
    const nextAdv = {
      ...advancedFilters,
      anio: '',
      fechaDesde: '',
      fechaHasta: '',
    };
    setActiveDateRange(newDr);
    setAdvancedFilters(nextAdv);
    const termToKeep = isGlobalSearch ? searchTerm : '';
    if (!isGlobalSearch) {
      setSearchTerm('');
    }
    setPage(1);
    fetchWindows(1, pageSize, newDr, termToKeep, isGlobalSearch, nextAdv);
  };

  const handleProjectScopeChange = (nextProj: string) => {
    setSelectedProject(nextProj);
    const nextAdv = nextProj !== 'Todos' ? { ...advancedFilters, proyecto: '' } : advancedFilters;
    if (nextProj !== 'Todos') {
      setAdvancedFilters(nextAdv);
    }
    try {
      localStorage.setItem('geolog_mapeo_project', nextProj);
    } catch {
      // ignorar cuota
    }
    setPage(1);
    fetchWindows(1, pageSize, activeDateRange, searchTerm, isGlobalSearch, nextAdv, nextProj);
  };

  const handleSortChange = (col: typeof orderBy) => {
    const nextDir: 'asc' | 'desc' = orderBy === col ? (orderDir === 'asc' ? 'desc' : 'asc') : 'desc';
    setOrderBy(col);
    setOrderDir(nextDir);
    setPage(1);
    fetchWindows(1, pageSize, activeDateRange, searchTerm, isGlobalSearch, advancedFilters, selectedProject, col, nextDir);
  };

  const handleAdvancedFilterChange = (filters: typeof advancedFilters) => {
    setAdvancedFilters(filters);
    setPage(1);
    fetchWindows(1, pageSize, activeDateRange, searchTerm, isGlobalSearch, filters);
  };

  const handleClearAdvancedFilters = () => {
    const cleared = {
      celda: '',
      proyecto: '',
      sector: '',
      mapeador: '',
      anio: '',
      fechaDesde: '',
      fechaHasta: '',
      rmr76: '',
      rmr89: '',
      rqd76: '',
      rqd89: '',
      gsi: '',
    };
    setAdvancedFilters(cleared);
    setPage(1);
    fetchWindows(1, pageSize, activeDateRange, searchTerm, isGlobalSearch, cleared);
  };

  const handleDeleteFamily = (famId: number) => {
    if (!activeWindow) return;

    if (famId <= 3) {
      alert("No se pueden eliminar las familias básicas obligatorias (F1, F2, F3).");
      return;
    }

    const familyJoints = activeWindow.joints.filter(j => j.familia === famId);

    const isBlankVal = (v: any) => v === undefined || v === null || v === -1 || v === '-1' || v === '';

    const hasData = familyJoints.some(j =>
      !isBlankVal(j.distancia) ||
      !isBlankVal(j.dip) ||
      !isBlankVal(j.dip_dir) ||
      !isBlankVal(j.espaciamiento) ||
      !isBlankVal(j.abertura) ||
      !isBlankVal(j.espesor) ||
      !isBlankVal(j.jrc) ||
      !isBlankVal(j.rugosidad) ||
      !isBlankVal(j.tipo_estructura) ||
      !isBlankVal(j.alteracion) ||
      !isBlankVal(j.forma) ||
      !isBlankVal(j.extremos_visibles) ||
      !isBlankVal(j.terminacion) ||
      !isBlankVal(j.relleno1) ||
      !isBlankVal(j.n_estructuras) ||
      !isBlankVal(j.continuidad)
    );

    if (hasData) {
      const confirm1 = window.confirm(`¿Está seguro de que desea eliminar la Familia F${famId}? Contiene datos registrados.`);
      if (!confirm1) return;
      const confirm2 = window.confirm(`ATENCIÓN: Se perderán definitivamente todos los datos de la Familia F${famId}. Las familias posteriores serán reindexadas automáticamente. ¿Confirmar eliminación?`);
      if (!confirm2) return;
    }

    const remainingJoints = activeWindow.joints.filter(j => j.familia !== famId);
    const shiftedJoints = remainingJoints.map(j => {
      if (j.familia > famId) {
        return { ...j, familia: j.familia - 1 };
      }
      return j;
    });

    const normalized = normalizeJoints(shiftedJoints, activeWindow.header.intemperia);

    setActiveWindow({
      ...activeWindow,
      joints: normalized
    });
  };

  const resolveWindowBackupHeader = (celdaName: string): WindowHeader | null => {
    if (pltStandaloneCelda && activePltCelda === celdaName) {
      return pltStandaloneHeader;
    }
    if (activeWindow?.header?.celda?.trim().toUpperCase() === celdaName) {
      return activeWindow.header;
    }
    try {
      const cachedRaw =
        localStorage.getItem(`geolog_window_${celdaName}`) ||
        localStorage.getItem(`geolog_window_snapshot_${celdaName}`);
      if (cachedRaw) return JSON.parse(cachedRaw)?.header ?? null;
    } catch { /* sin cabecera cacheada */ }
    return null;
  };

  const savePltModule = async (target: 'active' | 'all') => {
    const pendingPltList =
      target === 'active'
        ? (activePltCelda ? [activePltCelda] : [])
        : [...allPltPendingNames];

    if (pendingPltList.length === 0) {
      setIsLoadingWindow(false);
      setSyncStatus(coreSummary.pendingCount > 0 ? 'unsaved' : 'synced');
      return;
    }

    const pltBlockingCells: string[] = [];
    for (const celdaName of pendingPltList) {
      const isCurrentActive = activePltCelda === celdaName;
      const rowsToValidate = isCurrentActive
        ? pltEnsayos
        : (mapeoDraftStore.getDraft<any[]>('plt', celdaName)?.draft ?? getPltDelta(celdaName));
      if (!Array.isArray(rowsToValidate) || rowsToValidate.length === 0) continue;

      const cellHeader = resolveWindowBackupHeader(celdaName);
      const pltVacios = validatePltEnsayosList(rowsToValidate);
      const pltCritical = validatePltQAQC(rowsToValidate, cellHeader).filter(a => isBlockingValidationAlert(a.type));
      const totalIssues = pltVacios.length + pltCritical.length;
      if (totalIssues > 0) {
        pltBlockingCells.push(`${celdaName} (${totalIssues} problema(s) PLT)`);
      }
    }

    if (pltBlockingCells.length > 0) {
      setIsLoadingWindow(false);
      setSyncStatus('unsaved');
      setSyncMessage('No se guardó PLT: hay ensayos con campos obligatorios vacíos o errores críticos QA/QC.');
      alert(
        `No se puede guardar ensayos PLT: ${pltBlockingCells.join(', ')}. Revise el panel QA/QC (4 muestras A-B-C-D, coordenadas, código sin guion y observaciones si P > 60 kN).`
      );
      return;
    }

    const prePltReport = buildMapeoSaveAuditReport({
      phase: 'preview',
      moduleScope: 'plt',
      target,
      activeWindow,
      activePltCelda,
      pltEnsayos,
      pltSnapshot: pltSnapshotRef.current,
      pendingPltCells: pendingPltList,
      otherModulePendingNames: corePendingNames,
    });

    let successCount = 0;
    for (const celdaName of pendingPltList) {
      const isCurrentActive = activePltCelda === celdaName;
      const rowsToSave = isCurrentActive
        ? pltEnsayos
        : (mapeoDraftStore.getDraft<any[]>('plt', celdaName)?.draft ?? getPltDelta(celdaName));

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 60_000);
      try {
        const targetUrl = `${API_BASE}/api/ensayos-plt?celda=${encodeURIComponent(celdaName)}`;
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(rowsToSave),
          signal: controller.signal,
        });
        if (res.ok) {
          const savedData = await res.json();
          const computed = (savedData || []).map((r: any) => applyPltFormulas(r));
          if (isCurrentActive) {
            setPltEnsayos(computed);
            pltSnapshotRef.current = JSON.parse(JSON.stringify(computed));
            loadedPltCeldaRef.current = celdaName;
          }
          mapeoDraftStore.markCleanSaved('plt', celdaName, computed, canonicalizePltIrregularRows);
          clearPltDelta(celdaName);
          removePendingPltCell(celdaName);
          setDbOnline(true);
          successCount++;
        } else {
          const errData = await res.json().catch(() => ({}));
          const detailMsg = errData.detail || `Error (${res.status}) al guardar ensayos PLT.`;
          setIsLoadingWindow(false);
          setSyncStatus('unsaved');
          setSyncMessage(`No se guardó PLT: ${detailMsg}`);
          setSaveErrorData({
            isOpen: true,
            title: res.status === 403 ? 'Acceso Denegado' : 'Error al Guardar Ensayos PLT',
            errorMessage: detailMsg
          });
          return;
        }
      } catch (e: any) {
        const isTimeout = e?.name === 'AbortError';
        console.error("Error saving PLT trials to SQL Server for cell", celdaName, e);
        if (!isTimeout) setDbOnline(false);
        setIsLoadingWindow(false);
        setSyncStatus('unsaved');
        const msg = isTimeout
          ? 'El servidor tardó más de 60 segundos en responder al guardar los ensayos PLT.'
          : 'No se pudo comunicar con el servidor backend para guardar los ensayos PLT.';
        setSyncMessage(`No se guardó PLT: ${msg}`);
        setSaveErrorData({
          isOpen: true,
          title: isTimeout ? 'Tiempo de Espera Agotado' : 'Error de Conexión',
          errorMessage: msg
        });
        return;
      } finally {
        window.clearTimeout(timeoutId);
      }
    }

    setPltSyncTick((n) => n + 1);
    setIsLoadingWindow(false);
    setSyncStatus(coreSummary.pendingCount > 0 ? 'unsaved' : 'synced');
    if (coreSummary.pendingCount === 0) {
      setSyncMessage(`${successCount} registro(s) PLT sincronizados con SQL Server.`);
    }
    fetchWindows();
    refreshAllCellNames();

    if (successCount > 0) {
      const committedPltReport: SaveAuditReport = {
        ...prePltReport,
        phase: 'committed',
        timestampIso: new Date().toISOString(),
        otherModulePendingNames: corePendingNames,
        otherModulePendingCount: corePendingNames.length,
        entities: prePltReport.entities.map((e) => ({ ...e, status: 'saved' })),
      };
      setSaveResultData({
        savedCount: successCount,
        totalEdits: pltDiffSummary.totalChanges,
        totalJoints: 0,
        serverMessage: `Ensayos PLT Irregulares de ${successCount} celda(s) guardados en SQL Server.`,
        auditReport: committedPltReport,
      });
      setShowSaveResultModal(true);
    }
  };

  const handleConfirmSave = async (target: 'active' | 'all') => {
    try {
      await runConfirmSave(target);
    } finally {
      setIsLoadingWindow(false);
    }
  };

  const runConfirmSave = async (target: 'active' | 'all') => {
    const saveScope = saveModalState.scope;
    setIsLoadingWindow(true);
    setSaveModalState(prev => ({ ...prev, isOpen: false }));
    setSyncStatus('saving');
    setSyncMessage("Sincronizando con base de datos SQL Server...");

    if (saveScope === 'plt') {
      await savePltModule(target);
      return;
    }

    let windowsToSave: WindowData[] = [];
    if (target === 'active' && activeWindow) {
      windowsToSave = [activeWindow];
    } else {
      const unsavedRaw = localStorage.getItem('geolog_unsaved_windows');
      const unsavedNames: string[] = unsavedRaw ? JSON.parse(unsavedRaw) : [];
      const allNames = new Set([
        ...unsavedNames,
        ...mapeoDraftStore.getPendingIds('core'),
      ]);
      if (activeWindow) allNames.add(activeWindow.header.celda);

      for (const celda of allNames) {
        if (activeWindow && activeWindow.header.celda === celda) {
          windowsToSave.push(activeWindow);
        } else {
          const coreEnv = mapeoDraftStore.getDraft<WindowData>('core', celda);
          if (coreEnv?.draft) {
            windowsToSave.push(coreEnv.draft);
          } else {
            const cachedRaw = localStorage.getItem(`geolog_window_${celda}`);
            if (cachedRaw) {
              windowsToSave.push(JSON.parse(cachedRaw));
            }
          }
        }
      }
    }

    if (windowsToSave.length === 0) {
      setIsLoadingWindow(false);
      setSyncStatus(pltSummary.pendingCount > 0 ? 'unsaved' : 'synced');
      return;
    }

    let successCount = 0;
    let totalJointsSaved = 0;

    // Verificación de colisiones: las celdas NUEVAS (sin snapshot) pudieron ser
    // creadas en BD por otra persona después de crear el borrador local. Ante
    // cualquier duda (celda existente o error de red) se bloquea el guardado.
    const newCellNames = windowsToSave
      .filter(w => {
        const coreOrigin = mapeoDraftStore.getDraft<WindowData>('core', w.header.celda)?.origin;
        return !localStorage.getItem(`geolog_window_snapshot_${w.header.celda}`) && coreOrigin !== 'db';
      })
      .map(w => w.header.celda);
    if (newCellNames.length > 0) {
      const check = await verifyNameCollisions(newCellNames, API_BASE, windows.map(w => w.name));
      if (!check.ok) {
        setIsLoadingWindow(false);
        setSyncStatus('unsaved');
        setSyncMessage('No se guardó: hay celdas cuyo código ya existe en la base de datos.');
        alert(
          `El código ${check.collisions.join(', ')} ya existe en la base de datos ` +
          '(fue creado después de su borrador). Renombre su celda o descarte el borrador antes de guardar.'
        );
        return;
      }
    }

    // Validación fresca en servidor para todo borrador a guardar, más detección de celda duplicada
    const expectedActive = JSON.stringify(activeWindowRef.current);
    const validated = new Map<string, import('./types/validation').WindowValidation>();
    try {
      for (const w of windowsToSave) {
        const coreOrigin = mapeoDraftStore.getDraft<WindowData>('core', w.header.celda)?.origin;
        const isExistingSnapshot = Boolean(
          localStorage.getItem(`geolog_window_snapshot_${w.header.celda}`) || coreOrigin === 'db'
        );
        const dupErrors = validateWindowDuplicateCelda(w.header, {
          dbCellNames: qaqcExtraCtx.dbCellNames,
          originalCelda: isExistingSnapshot ? w.header.celda : null,
          knownCells: qaqcExtraCtx.knownCells,
        });
        if (dupErrors.length > 0) {
          throw new Error(`${w.header.celda}: ${dupErrors.map(e => e.message).join('; ')}`);
        }
      }
      for (let offset = 0; offset < windowsToSave.length; offset += 20) {
        const batch = windowsToSave.slice(offset, offset + 20);
        const response = await validateWindows(API_BASE, batch);
        response.windows.forEach((result, i) => {
          validated.set(batch[i].header.celda, result);
          setCellValidation(
            batch[i].header.celda,
            result.issues.filter(a => isBlockingValidationAlert(a.type)).map(a => a.message),
            { rulesetVersion: result.ruleset_version, draftFingerprint: fastHashObject(batch[i]) }
          );
        });
      }
      if (expectedActive !== JSON.stringify(activeWindowRef.current)) {
        throw new Error('El borrador cambió durante la validación. Vuelva a guardar.');
      }
      const invalid = [...validated.entries()].filter(([, result]) => !result.can_save);
      if (invalid.length) {
        throw new Error(
          invalid
            .map(([code, result]) => `${code}: ${result.issues.filter(i => isBlockingValidationAlert(i.type)).map(i => i.message).join('; ')}`)
            .join('\n')
        );
      }
    } catch (err) {
      setIsLoadingWindow(false);
      setSyncStatus('unsaved');
      const message = err instanceof Error ? err.message : 'No se pudo validar el guardado.';
      setSyncMessage(message);
      alert(message);
      return;
    }

    const preCoreReport = buildMapeoSaveAuditReport({
      phase: 'preview',
      moduleScope: 'core',
      target,
      activeWindow,
      dbSnapshotData,
      isActiveNewWindow: isActiveWindowNew,
      otherModulePendingNames: allPltPendingNames,
    });

    // Guardado por lotes de 4 concurrentes: mismo payload y mismo manejo de
    // errores que el loop secuencial (se aborta al primer error), pero con
    // ~4x menos latencia total. El backend hace commit por celda, así que no
    // hay transacción compartida entre las celdas del lote.
    const SAVE_CONCURRENCY = 4;

    const saveWindow = async (winData: WindowData): Promise<{ ok: true } | { ok: false; title: string; errorMessage: string; connectionError?: boolean }> => {
      const nonVacantJoints = (winData.joints || []).filter(j => !(j.distancia === -1 && j.dip === -1 && j.espaciamiento === -1));
      const winCalc = calculateWindowGeomec(winData.header, winData.joints);
      const effectiveGeometry = validated.get(winData.header.celda)?.derived.geometry;

      const payload = {
        codigo: winData.header.celda,
        fecha_mapeo: winData.header.fecha || new Date().toISOString().split('T')[0],
        mapeador: winData.header.mapeador || 'AS-HM',
        campania: parseInt(String(winData.header.campania)) || 2026,
        este_ini: winData.header.este_from || 0,
        norte_ini: winData.header.norte_from || 0,
        cota_ini: winData.header.cota_from || 0,
        este_fin: winData.header.este_to || 0,
        norte_fin: winData.header.norte_to || 0,
        cota_fin: winData.header.cota_to || 0,
        largo_m: winData.header.largo == null ? effectiveGeometry?.length_m : Number(winData.header.largo),
        altura: winData.header.altura !== undefined && winData.header.altura !== null ? winData.header.altura : null,
        altura_m: winData.header.altura !== undefined && winData.header.altura !== null ? winData.header.altura : null,
        dip: HOLE_AUTO ? (effectiveGeometry?.dip_hw ?? winCalc.dip_hole) : (winData.header.dip_hw !== undefined && winData.header.dip_hw !== null ? winData.header.dip_hw : null),
        dip_hw: HOLE_AUTO ? (effectiveGeometry?.dip_hw ?? winCalc.dip_hole) : (winData.header.dip_hw !== undefined && winData.header.dip_hw !== null ? winData.header.dip_hw : null),
        azimut_hole: HOLE_AUTO ? (effectiveGeometry?.az_hw ?? winCalc.az_hole) : (winData.header.az_hw !== undefined && winData.header.az_hw !== null ? winData.header.az_hw : null),
        az_hw: HOLE_AUTO ? (effectiveGeometry?.az_hw ?? winCalc.az_hole) : (winData.header.az_hw !== undefined && winData.header.az_hw !== null ? winData.header.az_hw : null),
        dip_talud: winData.header.dip_talud !== undefined && winData.header.dip_talud !== null ? winData.header.dip_talud : null,
        dipdir_talud: HOLE_AUTO ? (effectiveGeometry?.dipdir_talud ?? winCalc.dip_dir_talud) : (winData.header.dipdir_talud !== undefined && winData.header.dipdir_talud !== null ? winData.header.dipdir_talud : null),
        alteracion: (winData.header.alteracion || winData.header.alt_mapeo) && (winData.header.alteracion || winData.header.alt_mapeo) !== '-1' ? (winData.header.alteracion || winData.header.alt_mapeo)!.toLowerCase().trim() : null,
        altura_mapeo: (winData.header.alteracion || winData.header.alt_mapeo) && (winData.header.alteracion || winData.header.alt_mapeo) !== '-1' ? (winData.header.alteracion || winData.header.alt_mapeo)!.toLowerCase().trim() : null,
        alteracion_codigo: (winData.header.alteracion || winData.header.alt_mapeo) && (winData.header.alteracion || winData.header.alt_mapeo) !== '-1' ? (winData.header.alteracion || winData.header.alt_mapeo)!.toLowerCase().trim() : null,
        intemperismo: winData.header.intemperia && winData.header.intemperia !== '-1' ? winData.header.intemperia : null,
        intemperismo_codigo: winData.header.intemperia && winData.header.intemperia !== '-1' ? winData.header.intemperia : null,
        lito_1: winData.header.lito_1 || null,
        lito_2: winData.header.lito_2 || null,
        lito_3: winData.header.lito_3 || null,
        unidad_litologica: winData.header.unidad_litologica || null,
        sector: winData.header.sector && winData.header.sector !== '-1' ? winData.header.sector : null,
        fase: winData.header.fase && String(winData.header.fase).trim() !== '' ? parseInt(String(winData.header.fase)) : null,
        nivel: winData.header.nivel ? String(winData.header.nivel) : null,
        sector_geotecnico: winData.header.sect_geot && winData.header.sect_geot !== '-1' ? winData.header.sect_geot : null,
        discontinuidades: nonVacantJoints.map(j => {
          const cj = winCalc.joints.find(c => c.row.id === j.id) || winCalc.joints.find(c => c.row.familia === j.familia && c.row.distancia === j.distancia && c.row.dip === j.dip);
          return {
            estructura_id: j.estructura_id ?? null,
            fam: j.familia,
            dist: j.distancia === -1 ? null : j.distancia,
            tipo: (j.tipo_estructura && j.tipo_estructura !== '-1') ? j.tipo_estructura : null,
            dip: j.dip === -1 ? null : j.dip,
            dipdir: j.dip_dir === -1 ? null : j.dip_dir,
            aber: j.abertura === -1 ? null : j.abertura,
            esp: j.espesor === -1 ? null : j.espesor,
            cont: j.continuidad === -1 ? null : j.continuidad,
            espac: j.espaciamiento === -1 ? null : j.espaciamiento,
            nstr: j.n_estructuras === -1 ? null : j.n_estructuras,
            next: j.extremos_visibles === -1 ? null : j.extremos_visibles,
            term: j.terminacion === -1 ? null : j.terminacion,
            r1: (j.relleno1 && j.relleno1 !== '-1') ? j.relleno1 : null,
            r2: (j.relleno2 && j.relleno2 !== '-1') ? j.relleno2 : null,
            jrc: j.jrc === -1 ? null : j.jrc,
            rug: j.rugosidad === -1 ? null : j.rugosidad,
            forma: (j.forma && j.forma !== '-1') ? j.forma : null,
            alt: (j.alteracion && j.alteracion !== '-1') ? j.alteracion : null,
            teta: cj ? cj.theta : null,
            alfa: cj ? cj.alpha : null,
            x: cj ? cj.x : null,
            y: cj ? cj.y : null,
            z: cj ? cj.z : null,
            altR76: cj ? cj.alteracion_76 : null,
            relR76: cj ? cj.relleno_76 : null,
            contR76: cj ? cj.continuidad_76 : null,
            abR76: cj ? cj.abertura_76 : null,
            rugR76: cj ? cj.rugosidad_76 : null,
            totalR76: cj ? cj.total_condicion_76 : null,
            altR89: cj ? cj.alteracion_89 : null,
            relR89: cj ? cj.relleno_89 : null,
            contR89: cj ? cj.continuidad_89 : null,
            abR89: cj ? cj.abertura_89 : null,
            rugR89: cj ? cj.rugosidad_89 : null,
            totalR89: cj ? cj.total_condicion_89 : null,
          };
        }),
        rmr_input: {
          agua_codigo: (winData.header.condicion_agua && winData.header.condicion_agua !== '-1') ? winData.header.condicion_agua : null,
          resistencia_codigo: (winData.header.resistencia_ucs && winData.header.resistencia_ucs !== '-1') ? winData.header.resistencia_ucs : null,
          gsi_estructura: (winData.header.gsi_estructura && winData.header.gsi_estructura !== '-1') ? winData.header.gsi_estructura : null,
          gsi_superficie: (winData.header.gsi_superficie && winData.header.gsi_superficie !== '-1') ? winData.header.gsi_superficie : null,
          gsi_visual: validated.get(winData.header.celda)?.derived.gsi_visual ?? null,
          control_estructural: winData.header.control_estructural || null,
          efectos_voladura: winData.header.efectos_voladura || null,
          ucs_mpa: winData.header.ucs_mpa || null,
          is50_mpa: winData.header.is50_mpa || null,
          comentario: winData.header.comentario || null
        }
      };

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 60_000);
      try {
        const res = await fetch(`${API_BASE}/api/ventanas`, {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        if (res.ok) {
          successCount++;
          totalJointsSaved += nonVacantJoints.length;
          setDbOnline(true);
          clearPendingImport(winData.header.celda);
          const hash = fastHashObject(winData);
          const ctx = { activeCelda: winData.header.celda, pendingImports };
          mapeoDraftStore.markCleanSaved('core', winData.header.celda, winData, canonicalizeWindowCore);
          safeSetItem(`geolog_window_${winData.header.celda}`, JSON.stringify(winData), ctx);
          safeSetItem(`geolog_window_snapshot_${winData.header.celda}`, JSON.stringify(winData), ctx);
          safeSetItem(`geolog_window_snapshot_hash_${winData.header.celda}`, hash, ctx);
          clearCellValidation(winData.header.celda);

          if (activeWindow && activeWindow.header.celda === winData.header.celda) {
            isNewWindowOriginRef.current = false;
            setDbSnapshotData(winData);
            setDbSnapshotHash(hash);
          }

          removePendingCell(winData.header.celda);
          return { ok: true };
        } else {
          const errData = await res.json().catch(() => ({}));
          const detailMsg = validationErrorMessage(errData.detail, `Error (${res.status}) al guardar la celda en la base de datos.`);
          return {
            ok: false,
            title: res.status === 403 ? 'Acceso Denegado' : 'Error al Guardar',
            errorMessage: detailMsg
          };
        }
      } catch (err: any) {
        const isTimeout = err?.name === 'AbortError';
        console.warn("Save DB failed:", winData.header.celda, err);
        return {
          ok: false,
          title: isTimeout ? 'Tiempo de Espera Agotado' : 'Error de Conexión',
          errorMessage: isTimeout
            ? 'El servidor tardó más de 60 segundos en guardar la ventana.'
            : 'No se pudo comunicar con el servidor backend para guardar los datos.',
          connectionError: !isTimeout
        };
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    for (let i = 0; i < windowsToSave.length; i += SAVE_CONCURRENCY) {
      const batch = windowsToSave.slice(i, i + SAVE_CONCURRENCY);
      const results = await Promise.all(batch.map(winData => saveWindow(winData)));
      const failed = results.find(r => !r.ok);
      if (failed) {
        if (failed.connectionError) setDbOnline(false);
        setIsLoadingWindow(false);
        setSyncStatus('unsaved');
        setSyncMessage(`No se guardó: ${failed.errorMessage}`);
        setSaveErrorData({
          isOpen: true,
          title: failed.title,
          errorMessage: failed.errorMessage
        });
        return;
      }
    }

    setPltSyncTick((n) => n + 1);
    setIsLoadingWindow(false);
    setSyncStatus(pltSummary.pendingCount > 0 ? 'unsaved' : 'synced');
    if (pltSummary.pendingCount === 0) {
      setSyncMessage(`${successCount} celda(s) sincronizadas con SQL Server.`);
    }
    fetchWindows();
    refreshAllCellNames();

    if (successCount > 0) {
      const committedCoreReport: SaveAuditReport = {
        ...preCoreReport,
        phase: 'committed',
        timestampIso: new Date().toISOString(),
        otherModulePendingNames: allPltPendingNames,
        otherModulePendingCount: allPltPendingNames.length,
        entities: preCoreReport.entities.map((e) => ({ ...e, status: 'saved' })),
      };
      setSaveResultData({
        savedCount: successCount,
        totalEdits: workspaceDiff.totalCellEditsAll,
        totalJoints: totalJointsSaved,
        serverMessage: `Mapeo Cabecera / Estructuras de ${successCount} celda(s) sincronizado con SQL Server.`,
        auditReport: committedCoreReport,
      });
      setShowSaveResultModal(true);
    }
  };

  const discardCoreCell = (celda: string) => {
    const existingEnv = mapeoDraftStore.getDraft<WindowData>('core', celda);
    const snapshotRaw = localStorage.getItem(`geolog_window_snapshot_${celda}`);
    const snapshotParsed: WindowData | null = snapshotRaw
      ? JSON.parse(snapshotRaw)
      : (existingEnv?.origin === 'db' ? existingEnv.baseline : null);

    const ctx = { activeCelda: celda, pendingImports };
    if (snapshotParsed) {
      safeSetItem(`geolog_window_${celda}`, JSON.stringify(snapshotParsed), ctx);
      const restoredHash = fastHashObject(snapshotParsed);
      safeSetItem(`geolog_window_snapshot_hash_${celda}`, restoredHash, ctx);
      removePendingCell(celda);
      if (activeWindow && activeWindow.header.celda === celda) {
        isNewWindowOriginRef.current = false;
        setActiveWindow(snapshotParsed);
        setDbSnapshotData(snapshotParsed);
        setDbSnapshotHash(restoredHash);
      }
    } else {
      discardLocalCell(celda);
      if (activeWindow && activeWindow.header.celda === celda) {
        isNewWindowOriginRef.current = false;
        setActiveWindow(null);
        setDbSnapshotData(null);
        setDbSnapshotHash(null);
      }
    }
    mapeoDraftStore.discardDraft('core', celda);
    clearPendingImport(celda);
  };

  const discardPltCell = (celda: string) => {
    clearPltDelta(celda);
    removePendingPltCell(celda);
    mapeoDraftStore.discardDraft('plt', celda);
  };

  const handleConfirmDiscard = (target: 'active' | 'all') => {
    const discardScope = discardModalState.scope;
    setDiscardModalState(prev => ({ ...prev, isOpen: false }));

    if (discardScope === 'plt') {
      if (target === 'active') {
        if (activePltCelda) {
          discardPltCell(activePltCelda);
          setPltEnsayos(JSON.parse(JSON.stringify(pltSnapshotRef.current)));
          void fetchPltEnsayos(activePltCelda, true);
        }
      } else {
        for (const c of allPltPendingNames) {
          discardPltCell(c);
        }
        mapeoDraftStore.discardAllDrafts('plt');
        try {
          localStorage.removeItem('geolog_plt_pending');
        } catch { }
        if (activePltCelda) {
          setPltEnsayos(JSON.parse(JSON.stringify(pltSnapshotRef.current)));
          void fetchPltEnsayos(activePltCelda, true);
        }
      }
      setPltSyncTick((n) => n + 1);
      return;
    }

    if (target === 'active' && activeWindow) {
      const celda = activeWindow.header.celda;
      discardCoreCell(celda);
      clearProyectadas(celda);
      setProyectadas(EMPTY_PROYECTADAS);
    } else {
      try {
        for (const celda of corePendingNames) {
          discardCoreCell(celda);
        }
        mapeoDraftStore.discardAllDrafts('core');
        localStorage.removeItem('geolog_unsaved_windows');
        clearAllProyectadas();
        setProyectadas(EMPTY_PROYECTADAS);
      } catch (e) { }
    }
    setPltSyncTick((n) => n + 1);
  };



  const handleFocusField = (fieldId: string) => {
    if (fieldId.startsWith('header-') || fieldId.startsWith('joint-')) {
      setCurrentView('mapeo');
    } else if (fieldId.startsWith('plt-')) {
      setPltSubTab('registro');
      setCurrentView('plt_ensayos');

      const parsed = /^plt-(.+)-(\d+)$/.exec(fieldId);
      const colKey = parsed ? parsed[1] : fieldId.replace(/^plt-/, '');
      const rowIndex = parsed ? Number(parsed[2]) : undefined;
      const detail = {
        fieldId,
        colKey,
        rowIndex,
        openEditor: true,
      };
      let attempts = 0;
      const tryDispatchPltFocus = () => {
        const isInteractiveReady = Boolean(document.getElementById('plt-step-3'));
        const isGridReady =
          rowIndex !== undefined &&
          Boolean(
            document.getElementById(`plt-${colKey}-${rowIndex}`) ||
            document.querySelector('.geotech-grid-table')
          );
        if (isInteractiveReady || isGridReady || attempts >= 6) {
          window.dispatchEvent(new CustomEvent('gema:focus-plt-field', { detail }));
          return;
        }
        attempts += 1;
        setTimeout(tryDispatchPltFocus, 65);
      };
      setTimeout(tryDispatchPltFocus, 70);
      return;
    }

    setTimeout(() => {
      const el = document.getElementById(fieldId);
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('animate-pulse-ring');
        setTimeout(() => el.classList.remove('animate-pulse-ring'), 2000);
      }
    }, 150);
  };

  if (!catalogsLoaded) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-navy-950 text-slate-100 gap-4">
        <div className="w-12 h-12 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin"></div>
        <p className="text-sm font-semibold tracking-wide text-slate-400">
          {bootFailed
            ? `No se pudo conectar con el servidor. Puede estar despertando o fuera de línea. (intento ${bootAttempt})`
            : bootAttempt > 0
              ? `Despertando servidor... (intento ${bootAttempt + 1})`
              : 'Cargando interfaz de ventanas geomecánicas...'}
        </p>
        {bootFailed && (
          <div className="flex flex-col items-center gap-3">
            <button
              onClick={() => {
                setBootFailed(false);
                setBootAttempt(0);
                bootLoaderRef.current();
              }}
              className="bg-violet-600 hover:bg-violet-500 text-white px-5 py-2 rounded-lg text-sm font-bold transition-all active:scale-95 shadow-md"
            >
              Reintentar
            </button>
            <p className="text-xs text-slate-500 font-semibold">Se reintenta automáticamente cada 10 segundos...</p>
          </div>
        )}

        <ConnectionLostOverlay
          isOpen={connectionLost}
          onRetry={handleRetryConnection}
        />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-navy-950 text-slate-100 font-sans">
      {/* 1. SIDEBAR (Drawer superpuesto en móvil/tablet < 1024px; columna fija en desktop >= 1024px) */}
      {!sidebarCollapsed && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarCollapsed(true)}
          className="fixed inset-0 bg-black/55 backdrop-blur-[1px] z-40 lg:hidden"
        />
      )}
      <div
        className={`fixed inset-y-0 left-0 z-50 lg:static lg:z-auto transition-all duration-300 shrink-0 ${sidebarCollapsed
          ? '-translate-x-full lg:translate-x-0 lg:w-0 overflow-hidden pointer-events-none'
          : 'translate-x-0 w-64'
          }`}
      >
        <Sidebar
          currentView={currentView}
          onViewChange={(view) => {
            setCurrentView(view);
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              setSidebarCollapsed(true);
            }
          }}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
          selectedWindow={activeWindow ? activeWindow.header.celda : null}
          activeWindowInfo={
            activeWindow
              ? {
                proyecto:
                  windows.find((w) => w.name === activeWindow.header.celda)?.proyecto ||
                  (selectedProject !== 'Todos' ? selectedProject : ''),
                campania: activeWindow.header.campania ?? activeWindow.header.fecha,
                geologo: activeWindow.header.mapeador,
              }
              : null
          }
          hasUnsavedChanges={coreSummary.pendingCount + pltSummary.pendingCount > 0 || syncStatus === 'unsaved'}
          isCollapsed={sidebarCollapsed}
          onCloseMobile={() => setSidebarCollapsed(true)}
          pltSubTab={pltSubTab}
          onPltSubTabChange={(tab) => {
            setPltSubTab(tab);
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              setSidebarCollapsed(true);
            }
          }}
          pltAlertCount={pltAlerts.length}
          selectedProject={selectedProject}
          onProjectChange={handleProjectScopeChange}
        />
      </div>

      {/* 2. MAIN CONTAINER */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Sync Status Header */}
        <header className="gema-topbar chrome-dark min-h-14 sm:min-h-16 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 px-2.5 sm:px-4 xl:px-5 py-2 border-b border-navy-800 bg-navy-950/40 backdrop-blur z-30 shrink-0 min-w-0">
          <div className="flex items-center gap-1.5 xl:gap-2.5 min-w-0 shrink-0">

            {/* BOTÓN INTERACTIVO DE COLAPSO */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-2 rounded-lg bg-navy-900 hover:bg-navy-850 border border-navy-800 text-slate-400 hover:text-slate-100 transition-all shadow-md active:scale-95 shrink-0"
              title={sidebarCollapsed ? "Mostrar menú lateral" : "Ocultar menú lateral"}
            >
              <Menu size={16} />
            </button>

            {currentView !== 'dashboard' && (
              <button
                onClick={() => setCurrentView('dashboard')}
                className="flex items-center gap-1.5 bg-navy-900 hover:bg-navy-850 text-slate-300 hover:text-slate-100 border border-navy-800 px-2.5 xl:px-3 h-8 sm:h-9 rounded-lg text-xs font-bold transition-all shadow-sm active:scale-95 whitespace-nowrap shrink-0"
                title="Volver al Panel"
              >
                <ArrowLeft size={14} className="shrink-0" />
                <span className="hidden sm:inline xl:hidden">Volver</span>
                <span className="hidden xl:inline">Volver al Panel</span>
              </button>
            )}

            {/* Etiqueta de Proyecto Activo (solo lectura en Topbar; modificable en el Sidebar) */}
            <div
              aria-label="Proyecto activo en Mapeo"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 h-8 sm:h-9 shadow-sm min-w-0 ${
                selectedProject === 'Ferrobamba'
                  ? 'bg-cyan-500/10 border-cyan-500/40 text-cyan-800 dark:text-cyan-300'
                  : selectedProject === 'Chalcobamba'
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-300'
                    : 'bg-zinc-100 border-zinc-300 text-zinc-700 dark:bg-zinc-800/80 dark:border-zinc-700 dark:text-zinc-200'
              }`}
              title="Proyecto activo — cámbialo desde el selector inferior de la barra lateral"
            >
              <Layers size={13} className="shrink-0 opacity-90" />
              <span className="text-[11px] sm:text-xs font-extrabold tracking-wide truncate max-w-[120px] xl:max-w-none">
                {selectedProject === 'Todos' ? (
                  <>
                    <span className="2xl:hidden">Todos</span>
                    <span className="hidden 2xl:inline">Todos los Proyectos</span>
                  </>
                ) : (
                  selectedProject
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 xl:gap-2.5 flex-wrap lg:flex-nowrap justify-end min-w-0">
            {/* Server Connectivity Indicator */}
            <div
              className="hidden md:flex items-center gap-1.5 pr-2 border-r border-navy-800 whitespace-nowrap shrink-0"
              title={dbOnline ? 'Conectado al servidor de base de datos SQL Server.' : 'SQL Server Desconectado'}
            >
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dbOnline
                ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]'
                : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]'
                }`} />
              <span className="text-xs text-slate-400 font-semibold hidden 2xl:inline">
                {dbOnline ? 'SQL Server Conectado' : 'SQL Server Desconectado'}
              </span>
            </div>

            {/* General Topbar Actions */}
            <div className="flex items-center gap-1.5 flex-wrap lg:flex-nowrap justify-end">

              <button
                onClick={() => setShowFormulas(!showFormulas)}
                className={`flex items-center gap-1.5 border px-2.5 xl:px-3 h-8 sm:h-9 rounded-lg text-xs font-bold transition-all shadow-sm active:scale-95 whitespace-nowrap shrink-0 ${showFormulas
                  ? 'bg-violet-500/10 border-violet-500/40 text-violet-400 hover:bg-violet-500/20 hover:border-violet-400 shadow-[0_0_12px_rgba(139,92,246,0.12)]'
                  : 'bg-navy-900 border-navy-800 text-slate-400 hover:text-slate-200'
                  }`}
                title="Activar/Desactivar visualización de fórmulas al pasar el mouse"
              >
                <Calculator size={14} className={showFormulas ? 'text-violet-400 animate-pulse shrink-0' : 'text-slate-400 shrink-0'} />
                <span className="hidden 2xl:inline">{showFormulas ? 'Fórmulas Activas' : 'Ocultar Fórmulas'}</span>
                <span className="hidden xl:inline 2xl:hidden">Fórmulas</span>
              </button>

              <button
                onClick={() => setIsCatalogModalOpen(true)}
                className="flex items-center gap-1.5 bg-sky-500/10 border border-sky-500/40 hover:bg-sky-500/20 hover:border-sky-400 text-sky-400 px-2.5 xl:px-3 h-8 sm:h-9 rounded-lg text-xs font-bold transition-all shadow-[0_0_12px_rgba(14,165,233,0.12)] active:scale-95 whitespace-nowrap shrink-0"
                title="Ver Catálogos de Referencia Geomecánica de Ventanas"
              >
                <BookOpen size={14} className="text-sky-400 shrink-0" />
                <span className="hidden 2xl:inline">Catálogo de Ventanas</span>
                <span className="hidden lg:inline 2xl:hidden">Cat. Ventanas</span>
              </button>

              <button
                onClick={() => setIsPltCatalogModalOpen(true)}
                className="flex items-center gap-1.5 bg-cyan-500/10 border border-cyan-500/40 hover:bg-cyan-500/20 hover:border-cyan-400 text-cyan-400 px-2.5 xl:px-3 h-8 sm:h-9 rounded-lg text-xs font-bold transition-all shadow-[0_0_12px_rgba(6,182,212,0.12)] active:scale-95 whitespace-nowrap shrink-0"
                title="Ver Catálogos de Referencia de Ensayos PLT"
              >
                <Activity size={14} className="text-cyan-400 shrink-0" />
                <span className="hidden 2xl:inline">Catálogo de Ensayos PLT</span>
                <span className="hidden lg:inline 2xl:hidden">Cat. PLT</span>
              </button>

              <button
                onClick={() => setIsExportExcelModalOpen(true)}
                className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500/20 hover:border-emerald-400 text-emerald-400 px-2.5 xl:px-3 h-8 sm:h-9 rounded-lg text-xs font-bold transition-all shadow-[0_0_12px_rgba(16,185,129,0.12)] active:scale-95 whitespace-nowrap shrink-0"
                title="Exportar Mapeo a Plantilla Excel (Individual o Lote de Celdas)"
              >
                <FileSpreadsheet size={14} className="text-emerald-400 shrink-0" />
                <span className="hidden 2xl:inline">Exportar Excel</span>
                <span className="hidden lg:inline 2xl:hidden">Excel</span>
              </button>

              {/* Guardado / Descarte desacoplado por módulo (Ventana vs PLT) */}
              <SplitSaveDiscardControls
                activeScope={activeScope}
                activeEntityName={activeScope === 'plt' ? activePltCelda : (activeWindow?.header.celda ?? null)}
                core={coreSummary}
                plt={pltSummary}
                hasLocalOnlyDiscard={Boolean(activeWindow && proyectadasDirty)}
                isSaving={syncStatus === 'saving'}
                isBusy={isLoadingWindow}
                onOpenSaveModal={(scope, target) => setSaveModalState({ isOpen: true, scope, target })}
                onOpenDiscardModal={(scope, target) => setDiscardModalState({ isOpen: true, scope, target })}
              />

            </div>
          </div>
        </header>

        {/* Main Content scroll window */}
        <main
          className={
            currentView === 'auditoria_masiva'
              ? 'flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden'
              : currentView === 'plt_ensayos' && isPltTableView
                ? 'flex-1 flex flex-col min-w-0 min-h-0 lg:overflow-hidden overflow-y-auto p-2.5 sm:p-4 lg:p-5'
                : 'flex-1 min-w-0 overflow-y-auto p-2.5 sm:p-4 md:p-6 space-y-6'
          }
        >
          {currentView === 'admin_usuarios' && hasRole(['admin']) && (
            <div className="view-mapeo animate-fade-in">
              <AdminUsersView />
            </div>
          )}

          {currentView === 'dashboard' && (
            <Dashboard
              windows={windows}
              kpis={kpis}
              page={page}
              pageSize={pageSize}
              totalFiltered={totalFiltered}
              totalPages={totalPages}
              loading={loading}
              pendingCells={pendingCellSummaries}
              pendingCellNames={pendingCellNames}
              searchTerm={searchTerm}
              isGlobalSearch={isGlobalSearch}
              onSearchSubmit={handleSearchSubmit}
              onClearSearch={handleClearSearch}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
              onFilterChange={handleFilterChange}
              activeDateRange={activeDateRange}
              advancedFilters={advancedFilters}
              onAdvancedFilterChange={handleAdvancedFilterChange}
              onClearAdvancedFilters={handleClearAdvancedFilters}
              onSelectWindow={handleSelectWindow}
              onCreateWindow={handleCreateWindow}
              onDeleteWindow={handleDeleteWindow}
              onOpenImportModal={() => setIsImportModalOpen(true)}
              onOpenScanModal={() => setIsScanModalOpen(true)}
              onOpenExportModal={() => setIsExportExcelModalOpen(true)}
              selectedProject={selectedProject}
              availableYears={availableYears}
              orderBy={orderBy}
              orderDir={orderDir}
              onSortChange={handleSortChange}
            />
          )}

          {currentView === 'auditoria_masiva' && (
            <div className="view-mapeo animate-fade-in flex-1 flex flex-col min-h-0 overflow-hidden">
              <AuditoriaHub apiBase={RESOLVED_API_BASE} />
            </div>
          )}

          {currentView === 'congruencia' && (
            <div className="view-mapeo animate-fade-in">
              <CongruenceAuditor apiBase={RESOLVED_API_BASE} />
            </div>
          )}

          {currentView === 'mapeo' && activeWindow && (
            <div className="space-y-6 animate-fade-in view-mapeo">
              <VentanaForm
                key={activeWindow.header.celda}
                header={activeWindow.header}
                onChange={(header) => {
                  setActiveWindow({ ...activeWindow, header });
                }}
                calculated={calculated}
                onOpenImportModal={() => setIsImportModalOpen(true)}
                onOpenCatalogs={() => setIsCatalogModalOpen(true)}
                onOpenRenameModal={() => setIsRenameModalOpen(true)}
                showFormulas={showFormulas}
                proyectadas={proyectadas}
                onProyectadasChange={handleProyectadasChange}
              />

              <DisconTable
                joints={activeWindow.joints}
                onChange={(joints) => setActiveWindow({ ...activeWindow, joints })}
                selectedRowIndex={selectedRowIndex}
                onSelectRow={setSelectedRowIndex}
                largoMax={calculated?.largo || 10}
                onDeleteFamily={handleDeleteFamily}
                intemperia={activeWindow.header.intemperia}
                showFormulas={showFormulas} // Nueva Prop
              />

              {/* CENTRO DE MÉTRICAS GEOMECÁNICA */}
              {(() => {
                const getFamilyStyle = (fam: number) => {
                  const styles: Record<number, { dot: string; container: string; badge: string }> = {
                    1: { dot: 'bg-orange-500', container: 'bg-orange-500/5 border border-orange-500/20 text-orange-400', badge: 'bg-orange-500/20 border border-orange-500/30 text-orange-400' },
                    2: { dot: 'bg-emerald-500', container: 'bg-emerald-500/5 border border-emerald-500/20 text-emerald-400', badge: 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400' },
                    3: { dot: 'bg-indigo-500', container: 'bg-indigo-500/5 border border-indigo-500/20 text-indigo-400', badge: 'bg-indigo-500/20 border border-indigo-500/30 text-indigo-400' },
                    4: { dot: 'bg-pink-500', container: 'bg-pink-500/5 border border-pink-500/20 text-pink-400', badge: 'bg-pink-500/20 border border-pink-500/30 text-pink-400' },
                    5: { dot: 'bg-cyan-500', container: 'bg-cyan-500/5 border border-cyan-500/20 text-cyan-400', badge: 'bg-cyan-500/20 border border-cyan-500/30 text-cyan-400' },
                    6: { dot: 'bg-amber-500', container: 'bg-amber-500/5 border border-amber-500/20 text-amber-400', badge: 'bg-amber-500/20 border border-amber-500/30 text-amber-400' },
                    7: { dot: 'bg-red-500', container: 'bg-red-500/5 border border-red-500/20 text-red-400', badge: 'bg-red-500/20 border border-red-500/30 text-red-400' },
                    8: { dot: 'bg-violet-500', container: 'bg-violet-500/5 border border-violet-500/20 text-violet-400', badge: 'bg-violet-500/20 border border-violet-500/30 text-violet-400' },
                    9: { dot: 'bg-teal-500', container: 'bg-teal-500/5 border border-teal-500/20 text-teal-400', badge: 'bg-teal-500/20 border border-teal-500/30 text-teal-400' },
                  };
                  return styles[fam] || { dot: 'bg-slate-500', container: 'bg-slate-500/5 border border-slate-500/20', badge: 'bg-slate-500/20 border border-slate-500/30 text-slate-400' };
                };

                const getJvClassification = (jv: number): string => {
                  if (jv < 1) return "FRACTURAMIENTO MUY BAJO";
                  if (jv <= 3) return "FRACTURAMIENTO BAJO";
                  if (jv <= 10) return "FRACTURAMIENTO MODERADO";
                  if (jv <= 30) return "FRACTURAMIENTO ALTO";
                  if (jv <= 60) return "FRACTURAMIENTO MUY ALTO";
                  return "MACIZO TRITURADO";
                };

                const activeFamiliesList = Array.from(new Set(activeWindow.joints.map(j => j.familia))).sort((a, b) => a - b);

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-10 gap-6 select-none text-left animate-fade-in">

                    {/* Card 1: PROMEDIOS DE ESPACIAMIENTO */}
                    <KpiCard
                      tone="orange"
                      layout="stack"
                      className="lg:col-span-3 p-5"
                      icon={<BarChart3 size={15} />}
                      label="Promedios de Espaciamiento"
                      headerRight={
                        <span className="gema-kpi-chip text-[10px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider">
                          {activeFamiliesList.length} FAMILIAS
                        </span>
                      }
                      value={`${activeFamiliesList.length} ${activeFamiliesList.length === 1 ? 'familia' : 'familias'}`}
                      valueClassName="!text-lg !font-sans"
                      subtitle={
                        <>
                          Promedio aritmético simple por familia: <code>Σ(esp) / N</code>
                        </>
                      }
                    >
                      <div className="mt-3 overflow-y-auto pr-1 max-h-[175px] space-y-2">
                        {activeFamiliesList.map((famId) => {
                          const val = calculated?.familias_spacing[famId];
                          const displayVal = val !== undefined && val !== null ? val.toFixed(4) + ' m' : 'Sin datos';
                          const style = getFamilyStyle(famId);

                          return (
                            <div
                              key={famId}
                              className={`flex items-center justify-between p-2.5 rounded-lg hover:brightness-110 transition-all ${style.container}`}
                            >
                              <div className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${style.dot} shrink-0`} />
                                <span className="text-xs font-bold text-slate-300">Fam {famId}</span>
                              </div>
                              <span className={`text-xs font-black font-mono px-2 py-0.5 rounded border ${style.badge}`}>
                                {displayVal}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </KpiCard>

                    {/* Card 2: ÍNDICE VOLUMÉTRICO */}
                    <KpiCard
                      tone="amber"
                      layout="stack"
                      className="lg:col-span-2 p-5"
                      icon={<Layers size={15} />}
                      label="Índice Volumétrico"
                      headerRight="Jv"
                      value={calculated ? calculated.jv.toFixed(4) : '—'}
                      unit="JTS / M³"
                      accentValue
                      valueClassName="!text-3xl my-2"
                      subtitle="Conteo de discontinuidades volumétricas (Jv)."
                      footer={
                        <div className="gema-kpi-chip rounded-lg py-2 px-3 text-center">
                          <span className="text-xs font-extrabold uppercase tracking-widest">
                            {calculated ? getJvClassification(calculated.jv) : '—'}
                          </span>
                        </div>
                      }
                    />

                    {/* Card 3: RQD ESTIMADO */}
                    <KpiCard
                      tone="sky"
                      layout="stack"
                      className="lg:col-span-5 p-5"
                      icon={<Gauge size={15} />}
                      label="RQD Estimado"
                      headerRight="Palmström"
                      value={calculated ? calculated.rqd_est.toFixed(2) : '—'}
                      unit="%"
                      accentValue
                      valueClassName="!text-3xl my-2"
                      subtitle={
                        <>
                          Fórmula empírica de Palmström: <code className="font-bold">115 - 3.3 · Jv</code>
                        </>
                      }
                      footer={
                        <div className="space-y-2.5">
                          <div className="gema-kpi-track w-full rounded-full h-2.5 overflow-hidden">
                            <div
                              className="gema-kpi-fill h-full rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(100, Math.max(0, calculated ? calculated.rqd_est : 0))}%` }}
                            />
                          </div>
                          <div className="gema-kpi-sub flex justify-between text-[10px] font-extrabold uppercase tracking-wider px-0.5">
                            <span>MALA</span>
                            <span>REGULAR</span>
                            <span>EXCELENTE</span>
                          </div>
                        </div>
                      }
                    />

                  </div>
                );
              })()}

              {/* Comentarios y Fotografías Colapsable */}
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-navy-950/45 p-4 rounded-xl border border-navy-800/80">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-orange-500/10 border border-orange-500/20 text-orange-400 rounded-lg">
                      <BookOpen size={18} className="text-orange-400" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-100 uppercase tracking-widest">
                        Comentarios y Fotografías
                      </h4>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                        Registro de observaciones visuales y fotos de la celda
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsCommentsExpanded(!isCommentsExpanded)}
                    className="px-3 py-1.5 rounded-lg bg-navy-900 border border-navy-700/60 hover:bg-navy-850 text-slate-300 hover:text-orange-400 text-xs font-bold transition-all active:scale-95"
                  >
                    {isCommentsExpanded ? 'Ocultar Detalle' : 'Mostrar Detalle'}
                  </button>
                </div>

                {isCommentsExpanded && (
                  <CommentsPhotos
                    celda={activeWindow.header.celda}
                    comentario={activeWindow.header.comentario || ''}
                    onComentarioChange={(val) => {
                      setActiveWindow({
                        ...activeWindow,
                        header: {
                          ...activeWindow.header,
                          comentario: val
                        }
                      });
                    }}
                    photos={photos}
                    captions={captions}
                    onPhotosChange={handlePhotosChange}
                    apiBase={RESOLVED_API_BASE}
                  />
                )}
              </div>

              {/* ANÁLISIS GEOMECÁNICO RMR SIEMPRE EXPANDIDO */}
              <RmrAnalysis
                effectiveGsi={liveValidation.result?.derived.gsi_visual}
                gsiInvalid={liveValidation.result?.issues.some(i => i.ruleId === 'GSI_VISUAL_RANGO')}
                header={activeWindow.header}
                onChange={(header) => setActiveWindow({ ...activeWindow, header })}
                calculated={calculated}
                showFormulas={showFormulas} // Nueva Prop
              />
            </div>
          )}

          {currentView === 'grafico' && activeWindow && calculated && (
            <div className="view-mapeo space-y-6 animate-fade-in">
              <StructurePlot
                header={activeWindow.header}
                calculatedJoints={calculated.joints}
                largo={calculated.largo}
                showFormulas={showFormulas}
              />
            </div>
          )}

          {currentView === 'plt_ensayos' && (
            <div
              className={
                isPltTableView
                  ? 'view-mapeo animate-fade-in flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden'
                  : 'view-mapeo animate-fade-in'
              }
            >
              <PltEnsayosView
                apiBase={RESOLVED_API_BASE}
                pltEnsayos={pltEnsayos}
                onChange={handlePltChange}
                activeWindowCelda={pltStandaloneCelda || activeWindow?.header.celda || null}
                activeHeader={pltStandaloneCelda ? pltStandaloneHeader : (activeWindow?.header || null)}
                activeMapeoCelda={activeWindow?.header?.celda || null}
                alerts={pltAlerts}
                showFormulas={showFormulas}
                darkMode={darkMode}
                knownCells={knownCells}
                activeSubTab={pltSubTab}
                onSubTabChange={(tab) => setPltSubTab(tab)}
                onTableModeChange={(isTable) => setIsPltTableView(isTable)}
                onImportToCell={handlePltImport}
                onOpenCell={async (celda) => {
                  setPltSubTab('registro');
                  await handleSelectPltCell(celda);
                }}
                onResetToMapeoCell={async () => {
                  await handleSelectPltCell('');
                }}
              />
            </div>
          )}

        </main>

        {/* 3. QA/QC VALIDATION PANEL (desacoplado por módulo) */}
        {(alerts.length > 0 ||
          (activeScope === 'core' && Boolean(activeWindow)) ||
          (activeScope === 'plt' && Boolean(pltStandaloneCelda || activeWindow))) &&
          currentView !== 'auditoria_masiva' && (
            <ValidationPanel
              alerts={alerts}
              onFocusField={handleFocusField}
              moduleLabel={activeScope === 'plt' ? 'PLT Irregulares' : 'Ventana / Est.'}
            />
          )}
      </div>
      <ExcelImportModal
        isOpen={isImportModalOpen}
        apiBase={RESOLVED_API_BASE}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportToPending}
        existingCeldas={getAllKnownCellNames(windows.map(w => w.name))}
      />
      <ScanImportModal
        isOpen={isScanModalOpen}
        apiBase={API_BASE}
        onClose={() => setIsScanModalOpen(false)}
        onImport={(items: ScanImportedCellItem[]) => handleImportToPending(items)}
        targetCelda={activeWindow?.header.celda || null}
        existingCeldas={getAllKnownCellNames(windows.map(w => w.name))}
      />
      {isCatalogModalOpen && (
        <div className="fixed inset-0 view-modal z-50 flex items-center justify-center p-4 bg-navy-950/80 backdrop-blur-sm animate-fade-in text-left">
          <div className="glass-panel w-full max-w-[72vw] max-h-[90vh] flex flex-col border border-navy-800 rounded-2xl shadow-2xl relative overflow-hidden bg-navy-900/95">
            <div className="h-1.5 bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-500 w-full" />

            <div className="flex justify-between items-center px-6 py-4 border-b border-navy-800/80 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-500/10 border border-orange-500/20 text-orange-400 rounded-lg">
                  <BookOpen size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                    Catálogo de Referencia de Ventanas (RMR)
                  </h3>
                  <p className="text-xs text-slate-400">Guía de parámetros y ratings para clasificaciones RMR (Bieniawski)</p>
                </div>
              </div>
              <button
                onClick={() => setIsCatalogModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-navy-800 text-slate-400 hover:text-slate-200 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-navy-950/20">
              <CatalogsView mode="ventanas" />
            </div>
          </div>
        </div>
      )}

      {isPltCatalogModalOpen && (
        <div className="fixed inset-0 view-modal z-50 flex items-center justify-center p-4 bg-navy-950/80 backdrop-blur-sm animate-fade-in text-left">
          <div className="glass-panel w-full max-w-[95vw] max-h-[90vh] flex flex-col border border-navy-800 rounded-2xl shadow-2xl relative overflow-hidden bg-navy-900/95">
            <div className="h-1.5 bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-500 w-full" />

            <div className="flex justify-between items-center px-6 py-4 border-b border-navy-800/80 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 rounded-lg">
                  <Activity size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                    Catálogo de Ensayos PLT y Litologías
                  </h3>
                  <p className="text-xs text-slate-400">Parámetros de resistencia de roca intacta y factores de correlación K</p>
                </div>
              </div>
              <button
                onClick={() => setIsPltCatalogModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-navy-800 text-slate-400 hover:text-slate-200 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-navy-950/20">
              <CatalogsView mode="plt" />
            </div>
          </div>
        </div>
      )}

      {/* Modales de Confirmación, Descarte y Resultados */}
      <SaveConfirmModal
        validationAlerts={saveModalState.scope === 'plt' ? pltAlerts : mappingAlerts}
        validationPending={saveModalState.scope === 'core' && Boolean(activeWindow && !liveValidation.result)}
        validationError={saveModalState.scope === 'core' ? liveValidation.error : undefined}
        isOpen={saveModalState.isOpen}
        moduleScope={saveModalState.scope}
        initialTarget={saveModalState.target}
        onClose={() => setSaveModalState(prev => ({ ...prev, isOpen: false }))}
        onConfirmSave={handleConfirmSave}
        activeWindow={activeWindow}
        dbSnapshotData={saveModalState.scope === 'core' ? dbSnapshotData : null}
        isActiveNewWindow={isActiveWindowNew}
        workspaceDiff={workspaceDiff}
        pltDiff={pltDiffSummary}
        pltEnsayos={pltEnsayos}
        pltSnapshot={pltSnapshotRef.current}
        pltHeader={pltStandaloneCelda ? pltStandaloneHeader : (activeWindow?.header ?? null)}
        pltCeldaName={activePltCelda}
        pendingPltCells={allPltPendingNames}
        otherModulePendingNames={saveModalState.scope === 'plt' ? corePendingNames : allPltPendingNames}
        onOpenCatalogs={() => setIsCatalogModalOpen(true)}
        invalidPendingCells={getInvalidPendingCells()}
        dbCellNames={qaqcExtraCtx.dbCellNames}
        originalCelda={qaqcExtraCtx.originalCelda}
        knownCells={qaqcExtraCtx.knownCells}
      />

      <DiscardModal
        isOpen={discardModalState.isOpen}
        moduleScope={discardModalState.scope}
        initialTarget={discardModalState.target}
        onClose={() => setDiscardModalState(prev => ({ ...prev, isOpen: false }))}
        onConfirmDiscard={handleConfirmDiscard}
        activeWindow={activeWindow}
        workspaceDiff={workspaceDiff}
        pltCeldaName={activePltCelda}
        pltDiff={pltDiffSummary}
        pendingPltCells={allPltPendingNames}
        localOnlyCells={getLocalOnlyPendingCells()}
      />

      <SaveResultModal
        isOpen={showSaveResultModal}
        onClose={() => setShowSaveResultModal(false)}
        savedCount={saveResultData.savedCount}
        totalEdits={saveResultData.totalEdits}
        totalJoints={saveResultData.totalJoints}
        serverMessage={saveResultData.serverMessage}
        auditReport={saveResultData.auditReport}
      />

      <SaveErrorModal
        isOpen={saveErrorData.isOpen}
        onClose={() => setSaveErrorData(prev => ({ ...prev, isOpen: false }))}
        title={saveErrorData.title}
        errorMessage={saveErrorData.errorMessage}
      />

      <RenameCellModal
        isOpen={isRenameModalOpen}
        onClose={() => setIsRenameModalOpen(false)}
        currentCelda={activeWindow?.header?.celda || ''}
        existingCeldas={getAllKnownCellNames(windows.map(w => w.name))}
        onRename={handleRenameActiveCelda}
      />

      {/* Modal de Exportación Excel Multi-Celda */}
      <ExcelExportModal
        isOpen={isExportExcelModalOpen}
        onClose={() => setIsExportExcelModalOpen(false)}
        windows={windows}
        loading={loading}
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        totalFiltered={totalFiltered}
        pendingCells={pendingCellSummaries}
        pendingCellNames={pendingCellNames}
        activeDateRange={activeDateRange}
        advancedFilters={advancedFilters}
        onFilterChange={handleFilterChange}
        onAdvancedFilterChange={handleAdvancedFilterChange}
        onClearAdvancedFilters={handleClearAdvancedFilters}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        activeWindow={activeWindow}
      />

      {/* Glassmorphic UI Loading Lock Overlay */}
      {isLoadingWindow && (
        <div className="fixed inset-0 view-modal z-[100] bg-navy-950/70 backdrop-blur-md flex flex-col items-center justify-center gap-4 text-slate-100 pointer-events-auto select-none">
          <div className="p-6 bg-navy-900 border border-violet-500/30 rounded-2xl shadow-2xl flex flex-col items-center gap-3">
            <Loader2 size={40} className="text-violet-400 animate-spin" />
            <p className="text-xs font-black uppercase tracking-wider text-slate-100">Sincronizando ventanas con SQL Server...</p>
            <p className="text-[11px] text-slate-400 font-medium">Por favor espere a que finalice la transacción en la base de datos.</p>
          </div>
        </div>
      )}

      {/* Modal global de conexión perdida: bloquea todo (z-200) y obliga a recargar */}
      <ConnectionLostOverlay
        isOpen={connectionLost}
        onRetry={handleRetryConnection}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ProtectedRoute>
        <AppContent />
      </ProtectedRoute>
    </AuthProvider>
  );
}
