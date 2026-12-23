import { useState, useEffect, useRef } from 'react';
import { getAuthHeaders, confirmConnection, isConnectionFailureStatus } from '../../utils/apiClient';
import {
    FileSpreadsheet, Database, ShieldCheck, Download,
    Loader2, RefreshCw, Trash2, X, BookOpen
} from 'lucide-react';
import BulkImportWizard from './BulkImportWizard';
import AuditErrorCard, { type AuditErrorKind } from './components/AuditErrorCard';
import { uploadFormDataWithProgress, validateExcelFile } from './auditUpload';

// Subcomponentes del módulo
import AuditHistory from './components/AuditHistory';
import type { AuditHistoryItem } from './components/AuditHistory';
import KpiMetrics from './components/KpiMetrics';
import ConsolidatedDeviations from './components/ConsolidatedDeviations';
import DistributionBreakdown from './components/DistributionBreakdown';
import AnomaliesViewer from './components/AnomaliesViewer';
import ComparativoModal from './components/ComparativoModal';

interface BulkAuditorProps {
    apiBase: string;
    onNavigateToRules?: () => void;
    variant?: 'full' | 'simplified';
}

export default function BulkAuditor({ apiBase, onNavigateToRules, variant = 'full' }: BulkAuditorProps) {
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [status, setStatus] = useState<'idle' | 'uploading' | 'processing' | 'loaded' | 'error'>(() => {
        const saved = localStorage.getItem('geomec_bulk_auditor_status');
        return (saved as any) || 'idle';
    });

    const [message, setMessage] = useState<string>(() => {
        return localStorage.getItem('geomec_bulk_auditor_message') || '';
    });

    const [selectedAuditId, setSelectedAuditId] = useState<string>(() => {
        return localStorage.getItem('geomec_bulk_auditor_audit_id') || '';
    });

    const [excelReady, setExcelReady] = useState<boolean>(false);
    const [uploadProgress, setUploadProgress] = useState<number>(0);
    const [errorKind, setErrorKind] = useState<AuditErrorKind | null>(() => {
        return (localStorage.getItem('geomec_bulk_auditor_error_kind') as AuditErrorKind) || null;
    });
    const [auditVerified, setAuditVerified] = useState<boolean>(false);
    const [isWizardOpen, setIsWizardOpen] = useState<boolean>(false);
    const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);

    // Historial e indicadores KPI
    const [history, setHistory] = useState<AuditHistoryItem[]>([]);
    const [kpis, setKpis] = useState<any>(null);

    // Paginación y filtros
    const [incidencias, setIncidencias] = useState<any[]>([]);
    const [page, setPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalRecords, setTotalRecords] = useState<number>(0);

    const [filterTipo, setFilterTipo] = useState<string>('');
    const [filterCelda, setFilterCelda] = useState<string>('');
    const [filterCampania, setFilterCampania] = useState<string>('');
    const [filterGeotecnico, setFilterGeotecnico] = useState<string>('');
    const [filterSearch, setFilterSearch] = useState<string>('');

    const [selectedYears, setSelectedYears] = useState<string[]>([]);
    const [selectedObservation, setSelectedObservation] = useState<string | null>(null);
    const [isConsolidatedExpanded, setIsConsolidatedExpanded] = useState<boolean>(false);

    // Hilos de procesamiento asíncrono
    const [processingAuditId, setProcessingAuditId] = useState<string>(() => {
        return localStorage.getItem('geomec_bulk_auditor_processing_id') || '';
    });
    const [processingFileName, setProcessingFileName] = useState<string>(() => {
        return localStorage.getItem('geomec_bulk_auditor_processing_file') || '';
    });
    const [showProgressToast, setShowProgressToast] = useState<string>('');
    const [loadingTable, setLoadingTable] = useState<boolean>(false);

    const pollingRef = useRef<any>(null);
    const tableAbortRef = useRef<AbortController | null>(null);
    const selectedAuditIdRef = useRef(selectedAuditId);

    useEffect(() => {
        selectedAuditIdRef.current = selectedAuditId;
    }, [selectedAuditId]);

    // Sincronización del estado con el almacenamiento local
    useEffect(() => {
        localStorage.setItem('geomec_bulk_auditor_status', status);
    }, [status]);

    useEffect(() => {
        localStorage.setItem('geomec_bulk_auditor_message', message);
    }, [message]);

    useEffect(() => {
        if (errorKind) {
            localStorage.setItem('geomec_bulk_auditor_error_kind', errorKind);
        } else {
            localStorage.removeItem('geomec_bulk_auditor_error_kind');
        }
    }, [errorKind]);

    useEffect(() => {
        localStorage.setItem('geomec_bulk_auditor_audit_id', selectedAuditId);
    }, [selectedAuditId]);

    useEffect(() => {
        if (processingAuditId) {
            localStorage.setItem('geomec_bulk_auditor_processing_id', processingAuditId);
        } else {
            localStorage.removeItem('geomec_bulk_auditor_processing_id');
        }
    }, [processingAuditId]);

    useEffect(() => {
        if (processingFileName) {
            localStorage.setItem('geomec_bulk_auditor_processing_file', processingFileName);
        } else {
            localStorage.removeItem('geomec_bulk_auditor_processing_file');
        }
    }, [processingFileName]);

    // Cuando ya no hay procesamiento activo, limpiar el nombre del archivo
    useEffect(() => {
        if (!processingAuditId) setProcessingFileName('');
    }, [processingAuditId]);

    useEffect(() => {
        fetchHistory();
    }, []);

    // Al montar con un dashboard persistido (recarga / reapertura del navegador):
    // verificar contra el backend que la revisión sigue existiendo. Si la data se
    // perdió (p.ej. el servidor se reinició), se muestra un error claro — nunca una
    // pantalla en blanco.
    useEffect(() => {
        // Estados obsoletos de localStorage (sesiones previas): 'uploading' no puede
        // sobrevivir a una recarga (no hay subida en vuelo), y 'processing' sin
        // processingAuditId no tiene poller → volver al inicio en lugar de cargar infinito.
        if (status === 'uploading' || (status === 'processing' && !processingAuditId)) {
            setStatus('idle');
            return;
        }
        if (status === 'loaded' && selectedAuditId) {
            verifyAuditExists(selectedAuditId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Poller único de estado: corre solo mientras haya una revisión procesando.
    // El primer poll decide la verdad: si el backend ya no procesa (o murió), sale del estado de carga.
    useEffect(() => {
        if (processingAuditId) {
            startStatusPolling(processingAuditId);
        } else {
            stopStatusPolling();
        }
    }, [processingAuditId]);

    // Al desmontar (cambiar de vista en la app) detener el poller: el estado se
    // conserva en localStorage y la verificación al volver decide si continúa.
    useEffect(() => () => { stopStatusPolling(); tableAbortRef.current?.abort(); }, []);

    // KPIs: el backend solo los afecta por revisión y años seleccionados — los demás
    // filtros NO cambian el compact, así que no debe re-descargarse (~1.1 MB por interacción ahorrado).
    useEffect(() => {
        if (status === 'loaded' && selectedAuditId && auditVerified) {
            fetchKpis(selectedAuditId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status, selectedAuditId, selectedYears, auditVerified]);

    // Incidencias paginadas: el filtrado es server-side. No consultar en modo simplified (la tabla no se renderiza).
    useEffect(() => {
        if (variant !== 'full') return;
        if (status !== 'loaded' || !selectedAuditId || !auditVerified) return;
        const delay = filterSearch ? 300 : 0;
        const timer = window.setTimeout(() => {
            fetchPaginatedIncidencias(1);
        }, delay);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [variant, status, selectedAuditId, selectedYears, filterTipo, filterCelda, filterCampania, filterGeotecnico, filterSearch, auditVerified]);

    // --- POLLER ÚNICO DE ESTADO (GET /status) ---
    // Mientras procesa: respuestas de ~200 bytes. El resumen completo (1.1 MB) solo se
    // descarga cuando el backend reporta "listo".
    const MAX_CONSECUTIVE_FAILURES = 4;
    const POLL_INTERVAL_MS = 5000;

    const startStatusPolling = (auditId: string) => {
        stopStatusPolling();
        let fails = 0;

        const tick = async () => {
            try {
                const res = await fetch(`${apiBase}/api/geomecanica/status?audit_id=${auditId}`, { headers: getAuthHeaders() });
                if (res.status === 404) {
                    failAudit('not_found', 'La revisión ya no existe en el servidor (probablemente se reinició o se perdieron los archivos). Vuelve a cargar tu planilla.', auditId);
                    return;
                }
                if (!res.ok) throw new Error(`HTTP ${res.status}`);

                const data = await res.json();
                fails = 0;

                if (data.status === 'procesando') return; // sigue polleando

                if (data.status === 'error') {
                    failAudit('processing', data.detail || 'El procesamiento falló en el servidor.', auditId);
                    return;
                }

                // "listo": el compact ya existe → mostrar el dashboard de inmediato.
                // El .xlsx del paso 5 puede tardar unos segundos más (o morir si el
                // servidor cae): NO bloqueamos la vista por eso, solo seguimos
                // polleando liviano hasta que reporte_listo habilite la descarga.
                setExcelReady(Boolean(data.reporte_listo));
                setAuditVerified(true);
                if (!data.reporte_listo) {
                    if (selectedAuditIdRef.current === auditId) {
                        setStatus('loaded');
                    }
                    return;
                }

                stopStatusPolling();
                setProcessingAuditId('');
                fetchHistory();
                // Solo saltar al dashboard si esta revisión es la que se está viendo;
                // si quedó en segundo plano (banner), no se cambia la vista actual.
                if (selectedAuditIdRef.current === auditId) {
                    setStatus('loaded');
                }
                setShowProgressToast(`Revisión finalizada. La planilla "${data.nombre_archivo || 'importada'}" se encuentra procesada.`);
            } catch (e) {
                fails += 1;
                if (fails >= MAX_CONSECUTIVE_FAILURES) {
                    failAudit('network', 'No se pudo contactar al servidor. Verifica tu conexión o el estado del servicio.', auditId);
                }
            }
        };

        tick();
        pollingRef.current = setInterval(tick, POLL_INTERVAL_MS);
    };

    const stopStatusPolling = () => {
        if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
        }
    };

    // Maneja cualquier fallo del poller/verificación según el tipo:
    // - 'network': el servidor no responde (se conserva processingAuditId para reintentar)
    // - 'not_found': los archivos de la revisión ya no existen en el backend
    // - 'processing': el pipeline persistió un error en el compact
    const failAudit = (kind: 'network' | 'not_found' | 'processing', msg: string, auditId: string) => {
        stopStatusPolling();
        setErrorKind(kind);
        setMessage(msg);
        setAuditVerified(false);

        // Si la revisión que falló no es la que el usuario está viendo (proceso en
        // segundo plano), no rompemos la vista actual: solo lo notificamos con un toast.
        if (selectedAuditIdRef.current !== auditId) {
            setProcessingAuditId('');
            setShowProgressToast(msg);
            return;
        }

        setStatus('error');
        setKpis(null);
        setIncidencias([]);
        if (kind !== 'network') {
            setSelectedAuditId('');
            setProcessingAuditId('');
        }
    };

    // Verificación única (montaje / selección de revisión previa / reintento):
    // confirma que la data del reporte sigue existiendo antes de renderizar el dashboard.
    const verifyAuditExists = async (auditId: string) => {
        try {
            const res = await fetch(`${apiBase}/api/geomecanica/status?audit_id=${auditId}`, { headers: getAuthHeaders() });
            if (res.status === 404) {
                failAudit('not_found', 'La revisión ya no existe en el servidor (probablemente se reinició o se perdieron los archivos).', auditId);
                return;
            }
            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const data = await res.json();
            if (data.status === 'error') {
                failAudit('processing', data.detail || 'El procesamiento falló en el servidor.', auditId);
                return;
            }
            if (data.status !== 'listo') {
                failAudit('not_found', 'La revisión solicitada no está completa en el servidor.', auditId);
                return;
            }

            setExcelReady(Boolean(data.reporte_listo));
            setAuditVerified(true);
        } catch (e) {
            failAudit('network', 'No se pudo contactar al servidor. Verifica tu conexión o el estado del servicio.', auditId);
        }
    };

    const handleRetry = () => {
        setErrorKind(null);
        setMessage('');
        if (processingAuditId) {
            setStatus('processing');
            startStatusPolling(processingAuditId);
        } else if (selectedAuditId) {
            // Restaurar 'loaded' antes de verificar: si la verificación tiene éxito,
            // los efectos de carga del dashboard deben poder dispararse.
            setStatus('loaded');
            verifyAuditExists(selectedAuditId);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await fetch(`${apiBase}/api/geomecanica/auditorias`, { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                setHistory(data);
            }
        } catch (e) {
            console.error("Fallo de red cargando revisiones previas:", e);
        }
    };

    const fetchKpis = async (auditId: string) => {
        try {
            const yearParam = selectedYears.length > 0 ? selectedYears.join(",") : "TODOS";
            const res = await fetch(`${apiBase}/api/geomecanica/resumen-ligero?audit_id=${auditId}&years=${yearParam}`, { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                setKpis(data);
            } else if (res.status === 404) {
                failAudit('not_found', 'La revisión ya no existe en el servidor (probablemente se reinició o se perdieron los archivos).', auditId);
            } else if (res.status === 400) {
                const data = await res.json().catch(() => null);
                failAudit('processing', data?.detail || 'El procesamiento falló en el servidor.', auditId);
            }
        } catch (e) {
            failAudit('network', 'No se pudo contactar al servidor. Verifica tu conexión o el estado del servicio.', auditId);
        }
    };

    const fetchPaginatedIncidencias = async (currentPage: number) => {
        tableAbortRef.current?.abort();
        const controller = new AbortController();
        tableAbortRef.current = controller;
        setLoadingTable(true);
        try {
            const queryParams = new URLSearchParams();
            queryParams.append('page', String(currentPage));
            queryParams.append('limit', '50');
            if (selectedAuditId) queryParams.append('audit_id', selectedAuditId);
            if (filterTipo) queryParams.append('tipo', filterTipo);
            if (filterCelda) queryParams.append('celda', filterCelda);

            if (selectedYears.length > 0) {
                queryParams.append('campania', selectedYears.join(","));
            } else if (filterCampania) {
                queryParams.append('campania', filterCampania);
            }

            if (filterGeotecnico) queryParams.append('geotecnico', filterGeotecnico);
            if (filterSearch) queryParams.append('search', filterSearch);

            const res = await fetch(`${apiBase}/api/geomecanica/incidencias-paginadas?${queryParams.toString()}`, {
                headers: getAuthHeaders(),
                signal: controller.signal,
            });
            if (res.ok) {
                const data = await res.json();
                setIncidencias(data.data);
                setPage(data.page);
                setTotalPages(data.total_pages);
                setTotalRecords(data.total_records);
            }
        } catch (e: any) {
            if (e?.name !== 'AbortError') {
                console.error("Fallo obteniendo las incidencias paginadas:", e);
            }
        } finally {
            if (tableAbortRef.current === controller) {
                setLoadingTable(false);
            }
        }
    };

    const handleWizardConfirm = async (payload: any) => {
        const validationErr = validateExcelFile(payload.file, ['.xlsx']);
        if (validationErr) {
            setIsWizardOpen(false);
            setErrorKind('bad_file');
            setStatus('error');
            setMessage(validationErr);
            return;
        }
        setIsWizardOpen(false);
        setStatus('uploading');
        setUploadProgress(0);
        setErrorKind(null);
        setMessage(`Subiendo ${payload.file.name}...`);

        const formData = new FormData();
        formData.append('file', payload.file);
        if (payload.proyecto) {
            formData.append('proyecto', payload.proyecto);
        }

        const cleanBase = apiBase ? apiBase.replace(/\/+$/, '') : '';
        const resp = await uploadFormDataWithProgress(
            `${cleanBase}/api/geomecanica/importar-excel-bulk`,
            formData,
            {
                headers: getAuthHeaders(),
                onProgress: (pct) => {
                    setUploadProgress(pct);
                    if (pct >= 100) {
                        setStatus('processing');
                        setMessage('Ejecutando cálculos de celdas y revisión geomecánica masiva...');
                    }
                },
            },
        );

        if (resp.ok) {
            const data = resp.data || {};
            setSelectedAuditId(data.audit_id);
            setProcessingAuditId(data.audit_id);
            setProcessingFileName(data.filename || payload.file.name);
            setStatus('processing');
            setMessage('Ejecutando cálculos de celdas y revisión geomecánica masiva...');
        } else {
            if (isConnectionFailureStatus(resp.status) || resp.errorKind === 'network') {
                void confirmConnection(cleanBase);
            }
            setErrorKind(resp.errorKind || 'processing');
            setStatus('error');
            setMessage(resp.errorMessage || `Error del servidor (HTTP ${resp.status})`);
        }
    };

    // Cierra la vista actual (dashboard/error) y vuelve al inicio, pero CONSERVA
    // processingAuditId: si hay una auditoría procesando en segundo plano, el banner
    // de progreso sigue visible desde la vista de inicio y el poller continúa
    // (por eso NO se detiene aquí: se detiene solo cuando processingAuditId se limpia).
    const handleCloseView = () => {
        setStatus('idle');
        setSelectedAuditId('');
        setKpis(null);
        setIncidencias([]);
        setMessage('');
        setExcelReady(false);
        setErrorKind(null);
        setAuditVerified(false);

        localStorage.removeItem('geomec_bulk_auditor_status');
        localStorage.removeItem('geomec_bulk_auditor_message');
        localStorage.removeItem('geomec_bulk_auditor_audit_id');
        localStorage.removeItem('geomec_bulk_auditor_error_kind');
    };

    // Cancela de verdad la revisión en curso: avisa al backend (flag de cancelación)
    // y limpia TODO el estado, incluido el procesamiento en segundo plano.
    const handleCancelProcessing = async () => {
        const target = processingAuditId;
        if (target && !window.confirm('¿Cancelar la revisión en curso? Se detendrá el procesamiento en el servidor y se eliminarán sus archivos parciales.')) return;
        try {
            if (target) {
                await fetch(`${apiBase}/api/geomecanica/cancelar?audit_id=${target}`, { method: 'POST', headers: getAuthHeaders() });
            }
        } catch (e) {
            console.warn("No se pudo notificar la cancelación al servidor:", e);
        }
        handleCloseView();
        setProcessingAuditId('');
        setProcessingFileName('');
        localStorage.removeItem('geomec_bulk_auditor_processing_id');
        localStorage.removeItem('geomec_bulk_auditor_processing_file');
        if (target) setShowProgressToast('Revisión cancelada.');
    };

    const clearAllFilters = () => {
        setFilterTipo('');
        setFilterCelda('');
        setFilterCampania('');
        setFilterGeotecnico('');
        setFilterSearch('');
        setSelectedYears([]);
        setSelectedObservation(null);
    };

    const handleSelectPastAudit = (auditId: string) => {
        setSelectedAuditId(auditId);
        clearAllFilters();
        setStatus('loaded');
        setAuditVerified(false);
        verifyAuditExists(auditId);
    };

    const handleExportExcel = async () => {
        if (!excelReady || !selectedAuditId || isExporting) return;
        try {
            setIsExporting(true);
            const params = new URLSearchParams();
            params.append('audit_id', selectedAuditId);
            if (filterTipo) params.append('tipo', filterTipo);
            if (filterCelda) params.append('celda', filterCelda);
            if (filterGeotecnico) params.set('geotecnico', filterGeotecnico);
            if (filterSearch) params.set('search', filterSearch);
            if (selectedYears && selectedYears.length > 0) {
                params.set('campania', selectedYears.join(','));
            } else if (filterCampania) {
                params.set('campania', filterCampania);
            }

            const res = await fetch(`${apiBase}/api/geomecanica/reporte-excel?${params.toString()}`, {
                method: 'GET',
                headers: getAuthHeaders(),
            });

            if (!res.ok) {
                throw new Error(`Error en la descarga del reporte: ${res.status} ${res.statusText}`);
            }

            const blob = await res.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;

            const disposition = res.headers.get('content-disposition');
            let filename = `reporte_revision_${selectedAuditId}.xlsx`;
            if (disposition && disposition.includes('filename=')) {
                const match = disposition.match(/filename=["']?([^"';]+)["']?/);
                if (match && match[1]) filename = match[1];
            }
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(downloadUrl);
        } catch (err) {
            console.error('Error al exportar reporte Excel:', err);
            setShowProgressToast('Error al descargar el reporte Excel. Por favor verifique la conexión.');
        } finally {
            setIsExporting(false);
        }
    };

    const numCeldasPadre = kpis?.familia1?.num_celdas_padre || 0;
    const totalDiscontinuidades = kpis?.familia1?.total_discontinuidades || 0;
    const totalMetrosMapped = kpis?.familia1?.total_metros || 0;

    const coreObservationTypes = kpis?.consolidado_observaciones
        ? Array.from(
            new Set(
                Object.values(kpis.consolidado_observaciones).flatMap((yearData: any) =>
                    Object.keys(yearData).filter(k => k !== 'severity' && k !== 'total_incidents')
                )
            )
        ).sort()
        : [];

    const uniqueYears = kpis?.consolidado_observaciones
        ? Object.keys(kpis.consolidado_observaciones).sort()
        : [];

    const periodLabel = selectedYears.length > 0
        ? `Campañas: ${selectedYears.join(', ')}`
        : 'Todas las campañas registradas';

    return (
        <div className="space-y-6 text-left animate-fade-in text-slate-200 p-4">

            <BulkImportWizard
                isOpen={isWizardOpen}
                onClose={() => setIsWizardOpen(false)}
                onConfirm={handleWizardConfirm}
            />

            <ComparativoModal
                isOpen={isCompareOpen}
                onClose={() => setIsCompareOpen(false)}
                history={history}
                apiBase={apiBase}
            />

            {status !== 'uploading' && (
                <AuditHistory
                    history={history}
                    selectedAuditId={selectedAuditId}
                    onSelectAudit={handleSelectPastAudit}
                    onOpenCompare={() => setIsCompareOpen(true)}
                    onOpenRules={onNavigateToRules}
                />
            )}

            {showProgressToast && (
                <div role="status" className="bg-emerald-500/15 border border-emerald-500/35 rounded-xl p-3.5 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-200 font-semibold animate-fade-in">
                    <div className="flex items-center gap-2">
                        <ShieldCheck size={16} className="text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                        <span>{showProgressToast}</span>
                    </div>
                    <button type="button" aria-label="Cerrar notificación" onClick={() => setShowProgressToast('')} className="text-slate-400 hover:text-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded p-0.5">
                        <X size={14} aria-hidden="true" />
                    </button>
                </div>
            )}

            {processingAuditId && (status === 'loaded' || status === 'idle') && (
                <div role="status" className="bg-cyan-500/15 border border-cyan-500/35 rounded-xl p-3.5 flex flex-wrap gap-2 items-center justify-between text-xs text-cyan-900 dark:text-cyan-200 font-semibold shadow-sm animate-fade-in">
                    <div className="flex items-center gap-2">
                        <Loader2 size={14} className="animate-spin text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                        <span>Generando otra revisión en segundo plano{processingFileName ? `: ${processingFileName}` : ''}...</span>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedAuditId(processingAuditId);
                                setStatus('processing');
                            }}
                            className="audit-btn-primary bg-cyan-700 hover:bg-cyan-800 text-white dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer shadow-sm"
                        >
                            Ver Progreso
                        </button>
                        <button
                            type="button"
                            onClick={handleCancelProcessing}
                            className="bg-rose-500/15 hover:bg-rose-600 border border-rose-500/40 text-rose-800 dark:text-rose-200 hover:text-white px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer"
                        >
                            Cancelar
                        </button>
                    </div>
                </div>
            )}

            {status !== 'loaded' && !selectedAuditId && status !== 'uploading' && status !== 'processing' && status !== 'error' && (
                <div className="glass-panel rounded-2xl border border-cyan-600/25 dark:border-cyan-500/20 p-6 sm:p-10 space-y-6 max-w-xl mx-auto shadow-lg mt-6 sm:mt-10">
                    <div className="text-center space-y-3">
                        <div className="p-3 bg-cyan-500/15 border border-cyan-600/30 text-cyan-800 dark:text-cyan-300 rounded-full w-14 h-14 flex items-center justify-center mx-auto">
                            <Database size={24} aria-hidden="true" />
                        </div>
                        <div>
                            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-100">Nueva Revisión Geomecánica</h3>
                            <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto mt-2 leading-relaxed">
                                Sube una planilla de mapeo de celdas para realizar validaciones cruzadas RMR y control de calidad estructural.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsWizardOpen(true)}
                        className="w-full border-2 border-dashed border-cyan-600/40 hover:border-cyan-600 bg-cyan-500/5 hover:bg-cyan-500/10 rounded-2xl p-6 sm:p-8 text-center transition-colors cursor-pointer group flex flex-col items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        <FileSpreadsheet size={34} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                        <div>
                            <span className="text-sm font-extrabold text-slate-100 block">
                                Iniciar Asistente de Carga
                            </span>
                            <span className="text-xs text-slate-400 block mt-1">
                                Carga un libro Excel (.xlsx) de celdas de mapeo o BD consolidada.
                            </span>
                        </div>
                    </button>
                    {onNavigateToRules && (
                        <div className="text-center pt-2">
                            <button
                                onClick={onNavigateToRules}
                                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 font-bold transition-all hover:underline cursor-pointer"
                            >
                                <BookOpen size={13} />
                                <span>Ver Diccionario de Reglas y Criterios QA/QC &rarr;</span>
                            </button>
                        </div>
                    )}
                </div>
            )}

            {status === 'error' && (
                <AuditErrorCard
                    kind={errorKind || 'processing'}
                    message={message}
                    onRetry={errorKind === 'network' && (processingAuditId || selectedAuditId) ? handleRetry : undefined}
                    onClose={handleCloseView}
                />
            )}

            {(status === 'uploading' || status === 'processing') && (
                <div className="glass-panel rounded-2xl border border-cyan-600/25 dark:border-cyan-500/20 text-center space-y-5 max-w-lg mx-auto p-6 sm:p-10 shadow-xl mt-6 sm:mt-10 animate-fade-in">
                    <div className="relative w-16 h-16 mx-auto">
                        <div className="absolute inset-0 border-4 border-cyan-500/20 rounded-full"></div>
                        <div className="absolute inset-0 border-4 border-t-cyan-400 border-r-cyan-400 rounded-full animate-spin"></div>
                    </div>
                    <div className="space-y-2">
                        <p className="text-xs font-black uppercase tracking-widest text-cyan-400 flex items-center justify-center gap-1.5">
                            <RefreshCw size={14} className="animate-spin" />
                            <span>
                                {status === 'uploading'
                                    ? `Subiendo archivo... ${uploadProgress}%`
                                    : (processingFileName ? `Procesando: ${processingFileName}` : 'Procesando Reglas de Consistencia')}
                            </span>
                        </p>
                        {status === 'uploading' && (
                            <div className="w-full h-2 bg-navy-850 rounded-full overflow-hidden border border-navy-800">
                                <div
                                    className="h-full bg-cyan-500 transition-all duration-200"
                                    style={{ width: `${uploadProgress}%` }}
                                />
                            </div>
                        )}
                        <p className="text-xs text-slate-400 leading-relaxed font-semibold">
                            Calculando RQD polinómico, espaciamiento R76/R89, saturando variables de rugosidad, forma y JRC, y cruzando correlaciones litológicas.
                        </p>
                    </div>
                    <div className="pt-2">
                        <button
                            type="button"
                            onClick={handleCancelProcessing}
                            className="w-full flex items-center justify-center gap-2 bg-rose-500/15 hover:bg-rose-600 border border-rose-500/40 text-rose-800 dark:text-rose-200 hover:text-white px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                            <Trash2 size={14} />
                            <span>Cancelar Proceso</span>
                        </button>
                    </div>
                </div>
            )}

            {(status === 'loaded' || selectedAuditId) && kpis && status !== 'uploading' && status !== 'processing' && status !== 'error' && (
                <div className="space-y-6 animate-fade-in">

                    <div className="glass-panel flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 border border-navy-800 rounded-xl gap-4">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto min-w-0">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="p-2 bg-cyan-500/15 border border-cyan-600/30 text-cyan-800 dark:text-cyan-300 rounded-lg shrink-0">
                                    <ShieldCheck size={18} aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h1 className="text-xs font-extrabold uppercase tracking-wider text-slate-100">Revisión Geotécnica de Integridad</h1>
                                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-600/30 text-cyan-800 dark:text-cyan-300 font-bold uppercase">
                                            {kpis?.proyecto?.toUpperCase() || 'FERROBAMBA'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                                        Planilla Activa: <span className="font-bold text-slate-100">{kpis?.nombre_archivo || 'Por Defecto'}</span>
                                    </p>
                                </div>
                            </div>

                            {kpis.distribucion_campania && kpis.distribucion_campania.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 bg-navy-900 border border-navy-800 rounded-xl p-1">
                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">Campañas:</span>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedYears([])}
                                        aria-pressed={selectedYears.length === 0}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${selectedYears.length === 0 ? 'audit-btn-primary bg-cyan-700 text-white dark:bg-cyan-400 dark:text-[#020617] shadow-sm' : 'text-slate-300 hover:bg-navy-850'}`}
                                    >
                                        Todas
                                    </button>
                                    {uniqueYears.map(yr => {
                                        const isSelected = selectedYears.includes(yr);
                                        return (
                                            <button
                                                type="button"
                                                key={yr}
                                                aria-pressed={isSelected}
                                                onClick={() => {
                                                    setSelectedYears(prev => prev.includes(yr) ? prev.filter(y => y !== yr) : [...prev, yr]);
                                                }}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${isSelected ? 'audit-btn-primary bg-cyan-700 text-white dark:bg-cyan-400 dark:text-[#020617] shadow-sm' : 'text-slate-300 hover:bg-navy-850'}`}
                                            >
                                                {yr}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-wrap gap-2 w-full sm:w-auto shrink-0 justify-end items-center">
                            <button
                                type="button"
                                onClick={handleCloseView}
                                className="flex items-center gap-1.5 bg-navy-850 hover:bg-navy-800 border border-navy-800 text-slate-100 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                            >
                                <Trash2 size={14} className="text-rose-700 dark:text-rose-400" aria-hidden="true" />
                                <span>Cerrar</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setIsWizardOpen(true)}
                                className="flex items-center gap-1.5 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-600/35 text-cyan-800 dark:text-cyan-300 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                                title="Procesar otro archivo Excel"
                            >
                                <FileSpreadsheet size={14} aria-hidden="true" />
                                <span>Procesar otro Excel</span>
                            </button>

                            <button
                                type="button"
                                disabled={!excelReady || isExporting}
                                onClick={handleExportExcel}
                                className={`flex items-center gap-1.5 border px-4 py-2 rounded-lg text-xs font-bold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${excelReady && !isExporting
                                    ? 'audit-btn-primary bg-cyan-700 hover:bg-cyan-800 border-cyan-800/40 text-white dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] cursor-pointer'
                                    : 'bg-navy-850 border-navy-800 text-slate-400 cursor-not-allowed opacity-70'
                                    }`}
                            >
                                {(!excelReady || isExporting) ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin text-cyan-400" />
                                        <span>{isExporting ? 'Descargando...' : 'Cargando...'}</span>
                                    </>
                                ) : (
                                    <>
                                        <Download size={14} />
                                        <span>Reporte Excel</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    <KpiMetrics
                        kpis={kpis}
                        numCeldasPadre={numCeldasPadre}
                        totalDiscontinuidades={totalDiscontinuidades}
                        totalMetrosMapped={totalMetrosMapped}
                        periodLabel={periodLabel}
                        filterTipo={filterTipo}
                        onFilterTipo={(tipo) => setFilterTipo(prev => prev === tipo ? '' : tipo)}
                        variant={variant}
                    />

                    {variant === 'full' && (
                        <>
                            <ConsolidatedDeviations
                                kpis={kpis}
                                uniqueYears={uniqueYears}
                                coreObservationTypes={coreObservationTypes}
                                selectedObservation={selectedObservation}
                                setSelectedObservation={setSelectedObservation}
                                isConsolidatedExpanded={isConsolidatedExpanded}
                                setIsConsolidatedExpanded={setIsConsolidatedExpanded}
                            />

                            <DistributionBreakdown
                                kpis={kpis}
                                filterCampania={filterCampania}
                                onFilterCampania={(camp) => setFilterCampania(prev => prev === camp ? '' : camp)}
                                filterCelda={filterCelda}
                                onFilterCelda={(celda) => setFilterCelda(prev => prev === celda ? '' : celda)}
                                filterGeotecnico={filterGeotecnico}
                                onFilterGeotecnico={(geo) => setFilterGeotecnico(prev => prev === geo ? '' : geo)}
                            />

                            <AnomaliesViewer
                                incidencias={incidencias}
                                totalRecords={totalRecords}
                                filterSearch={filterSearch}
                                onFilterSearch={(search) => setFilterSearch(search)}
                                page={page}
                                totalPages={totalPages}
                                onPageChange={(newPage) => {
                                    setPage(newPage);
                                    fetchPaginatedIncidencias(newPage);
                                }}
                                kpis={kpis}
                                isLoading={loadingTable}
                            />
                        </>
                    )}

                </div>
            )}

        </div>
    );
}