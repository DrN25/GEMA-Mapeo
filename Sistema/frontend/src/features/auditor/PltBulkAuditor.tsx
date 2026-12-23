import React, { useState, useEffect, useRef } from 'react';
import {
    FileSpreadsheet, Database, ShieldCheck, Download,
    Loader2, RefreshCw, Trash2, X
} from 'lucide-react';
import { confirmConnection, getAuthHeaders, isConnectionFailureStatus } from '../../utils/apiClient';
import AuditErrorCard, { type AuditErrorKind } from './components/AuditErrorCard';
import { uploadFormDataWithProgress, validateExcelFile } from './auditUpload';

import PltImportWizard from './components/PltImportWizard';
import PltAuditHistory, { type PltAuditHistoryItem } from './components/PltAuditHistory';
import PltKpiMetrics from './components/PltKpiMetrics';
import PltConsolidatedDeviations from './components/PltConsolidatedDeviations';
import PltDistributionBreakdown from './components/PltDistributionBreakdown';
import PltCellIntegrityTable from './components/PltCellIntegrityTable';
import PltAnomaliesViewer from './components/PltAnomaliesViewer';

interface PltBulkAuditorProps {
    apiBase: string;
    onNavigateToRules?: () => void;
}

export default function PltBulkAuditor({ apiBase, onNavigateToRules }: PltBulkAuditorProps) {
    const [status, setStatus] = useState<'idle' | 'uploading' | 'processing' | 'loaded' | 'error'>(() => {
        const saved = localStorage.getItem('gema_plt_bulk_auditor_status');
        return (saved as any) || 'idle';
    });

    const [message, setMessage] = useState<string>(() => {
        return localStorage.getItem('gema_plt_bulk_auditor_message') || '';
    });

    const [selectedAuditId, setSelectedAuditId] = useState<string>(() => {
        return localStorage.getItem('gema_plt_bulk_auditor_audit_id') || '';
    });

    const [excelReady, setExcelReady] = useState<boolean>(false);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [uploadProgress, setUploadProgress] = useState<number>(0);
    const [errorKind, setErrorKind] = useState<AuditErrorKind | null>(() => {
        return (localStorage.getItem('gema_plt_bulk_auditor_error_kind') as AuditErrorKind) || null;
    });
    const [auditVerified, setAuditVerified] = useState<boolean>(false);
    const [isWizardOpen, setIsWizardOpen] = useState<boolean>(false);

    // Historial e indicadores KPI
    const [history, setHistory] = useState<PltAuditHistoryItem[]>([]);
    const [kpis, setKpis] = useState<any>(null);

    // Paginación y filtros
    const [incidencias, setIncidencias] = useState<any[]>([]);
    const [page, setPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalRecords, setTotalRecords] = useState<number>(0);

    const [filterTipo, setFilterTipo] = useState<string>('');
    const [filterCelda, setFilterCelda] = useState<string>('');
    const [filterCampania, setFilterCampania] = useState<string>('');
    const [filterLitologia, setFilterLitologia] = useState<string>('');
    const [filterSecuencia, setFilterSecuencia] = useState<string>('');
    const [filterSearch, setFilterSearch] = useState<string>('');

    const [selectedYears, setSelectedYears] = useState<string[]>([]);
    const [selectedObservation, setSelectedObservation] = useState<string | null>(null);
    const [isConsolidatedExpanded, setIsConsolidatedExpanded] = useState<boolean>(false);

    // Procesamiento en segundo plano y toast
    const [processingAuditId, setProcessingAuditId] = useState<string>(() => {
        return localStorage.getItem('gema_plt_bulk_auditor_processing_id') || '';
    });
    const [processingFileName, setProcessingFileName] = useState<string>(() => {
        return localStorage.getItem('gema_plt_bulk_auditor_processing_file') || '';
    });
    const [showProgressToast, setShowProgressToast] = useState<string>('');
    const [loadingTable, setLoadingTable] = useState<boolean>(false);

    const pollingRef = useRef<any>(null);
    const tableAbortRef = useRef<AbortController | null>(null);
    const skipNextKpiFetchRef = useRef<boolean>(false);
    const selectedAuditIdRef = useRef(selectedAuditId);

    useEffect(() => {
        selectedAuditIdRef.current = selectedAuditId;
    }, [selectedAuditId]);

    // Sincronización de estado con localStorage
    useEffect(() => {
        localStorage.setItem('gema_plt_bulk_auditor_status', status);
    }, [status]);

    useEffect(() => {
        localStorage.setItem('gema_plt_bulk_auditor_message', message);
    }, [message]);

    useEffect(() => {
        if (errorKind) {
            localStorage.setItem('gema_plt_bulk_auditor_error_kind', errorKind);
        } else {
            localStorage.removeItem('gema_plt_bulk_auditor_error_kind');
        }
    }, [errorKind]);

    useEffect(() => {
        localStorage.setItem('gema_plt_bulk_auditor_audit_id', selectedAuditId);
    }, [selectedAuditId]);

    useEffect(() => {
        if (processingAuditId) {
            localStorage.setItem('gema_plt_bulk_auditor_processing_id', processingAuditId);
        } else {
            localStorage.removeItem('gema_plt_bulk_auditor_processing_id');
        }
    }, [processingAuditId]);

    useEffect(() => {
        if (processingFileName) {
            localStorage.setItem('gema_plt_bulk_auditor_processing_file', processingFileName);
        } else {
            localStorage.removeItem('gema_plt_bulk_auditor_processing_file');
        }
    }, [processingFileName]);

    useEffect(() => {
        if (!processingAuditId) setProcessingFileName('');
    }, [processingAuditId]);

    useEffect(() => {
        fetchHistory();
    }, []);

    // Verificación inicial al montar (evita pantallas congeladas o estados muertos)
    useEffect(() => {
        if (status === 'uploading' || (status === 'processing' && !processingAuditId)) {
            setStatus('idle');
            return;
        }
        if (status === 'loaded' && selectedAuditId) {
            verifyAuditExists(selectedAuditId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Poller de estado cuando hay procesamiento en curso
    useEffect(() => {
        if (processingAuditId) {
            startStatusPolling(processingAuditId);
        } else {
            stopStatusPolling();
        }
    }, [processingAuditId]);

    useEffect(() => () => { stopStatusPolling(); tableAbortRef.current?.abort(); }, []);

    // Carga de KPIs cuando el dashboard está verificado (se omite una vez si acabamos de recibir kpis del upload)
    useEffect(() => {
        if (status === 'loaded' && selectedAuditId && auditVerified) {
            if (skipNextKpiFetchRef.current) {
                skipNextKpiFetchRef.current = false;
                return;
            }
            fetchKpis(selectedYears, selectedAuditId);
        }
    }, [status, selectedAuditId, selectedYears, auditVerified]);

    // Recargar incidencias paginadas (debounce 300ms en búsqueda)
    useEffect(() => {
        if (status !== 'loaded' || !selectedAuditId || !auditVerified) return;
        const delay = filterSearch ? 300 : 0;
        const timer = window.setTimeout(() => {
            setPage(1);
            fetchPaginatedIncidencias(1);
        }, delay);
        return () => window.clearTimeout(timer);
    }, [status, selectedAuditId, selectedYears, filterTipo, filterCelda, filterCampania, filterLitologia, filterSearch, selectedObservation, auditVerified]);

    // --- POLLER DE ESTADO (GET /status) ---
    const MAX_CONSECUTIVE_FAILURES = 4;
    const POLL_INTERVAL_MS = 2500;

    const startStatusPolling = (auditId: string) => {
        stopStatusPolling();
        let fails = 0;

        const tick = async () => {
            try {
                const params = new URLSearchParams();
                if (auditId) params.set('audit_id', auditId);
                const res = await fetch(`${apiBase}/api/auditoria/plt/status?${params.toString()}`, { headers: getAuthHeaders() });

                if (res.status === 404) {
                    failAudit('not_found', 'La revisión PLT ya no existe en el servidor (probablemente se reinició o se perdieron los archivos). Vuelve a cargar tu planilla.', auditId);
                    return;
                }
                if (!res.ok) throw new Error(`HTTP ${res.status}`);

                const data = await res.json();
                fails = 0;

                if (data.status === 'procesando') return; // sigue procesando

                if (data.status === 'error') {
                    failAudit('processing', data.detail || 'El procesamiento falló en el servidor.', auditId);
                    return;
                }

                // Listo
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

                if (selectedAuditIdRef.current === auditId) {
                    setStatus('loaded');
                }
                setShowProgressToast(`Revisión PLT finalizada. La planilla "${data.nombre_archivo || 'importada'}" se encuentra procesada.`);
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

    const failAudit = (kind: 'network' | 'not_found' | 'processing', msg: string, auditId: string) => {
        stopStatusPolling();
        setErrorKind(kind);
        setMessage(msg);
        setAuditVerified(false);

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

    // Verificación única de existencia de revisión
    const verifyAuditExists = async (auditId: string) => {
        try {
            const params = new URLSearchParams();
            if (auditId) params.set('audit_id', auditId);
            const res = await fetch(`${apiBase}/api/auditoria/plt/status?${params.toString()}`, { headers: getAuthHeaders() });

            if (res.status === 404) {
                failAudit('not_found', 'La revisión PLT ya no existe en el servidor (probablemente se reinició o se perdieron los archivos).', auditId);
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
            setStatus('loaded');
            verifyAuditExists(selectedAuditId);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await fetch(`${apiBase}/api/auditoria/plt/auditorias`, { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                setHistory(data.historial || data || []);
            }
        } catch (e) {
            console.error("Fallo de red cargando historial PLT:", e);
        }
    };

    const fetchKpis = async (campaniasFilter?: string[], auditId?: string) => {
        try {
            const params = new URLSearchParams();
            const years = campaniasFilter !== undefined ? campaniasFilter : selectedYears;
            if (years.length > 0) {
                params.set('campania', years.join(','));
            }
            const effectiveAuditId = auditId !== undefined ? auditId : selectedAuditId;
            if (effectiveAuditId) {
                params.set('audit_id', effectiveAuditId);
            }

            const res = await fetch(`${apiBase}/api/auditoria/plt/resumen-ligero?${params.toString()}`, { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                setKpis(data);
            } else if (res.status === 404) {
                failAudit('not_found', 'La revisión PLT ya no existe en el servidor (probablemente se reinició o se perdieron los archivos).', effectiveAuditId);
            } else if (res.status === 400) {
                const data = await res.json().catch(() => null);
                failAudit('processing', data?.detail || 'El procesamiento falló en el servidor.', effectiveAuditId);
            }
        } catch (e) {
            failAudit('network', 'No se pudo contactar al servidor. Verifica tu conexión o el estado del servicio.', auditId || selectedAuditId);
        }
    };

    const fetchPaginatedIncidencias = async (currentPage = 1) => {
        tableAbortRef.current?.abort();
        const controller = new AbortController();
        tableAbortRef.current = controller;
        setLoadingTable(true);
        try {
            const params = new URLSearchParams();
            params.set('page', String(currentPage));
            params.set('limit', '50');

            if (selectedAuditId) params.set('audit_id', selectedAuditId);
            if (filterTipo) params.set('tipo_incidencia', filterTipo);
            if (selectedYears.length > 0) {
                params.set('campania', selectedYears.join(','));
            } else if (filterCampania) {
                params.set('campania', filterCampania);
            }

            // Filtros independientes: se combinan con AND en el backend
            if (filterCelda) params.set('celda', filterCelda);
            if (filterLitologia) params.set('litologia', filterLitologia);
            if (selectedObservation) params.set('observacion', selectedObservation);
            if (filterSearch) params.set('search', filterSearch);

            const res = await fetch(`${apiBase}/api/auditoria/plt/incidencias-paginadas?${params.toString()}`, {
                headers: getAuthHeaders(),
                signal: controller.signal,
            });
            if (res.ok) {
                const data = await res.json();
                setIncidencias(data.items || []);
                setTotalPages(data.total_pages || 1);
                setTotalRecords(data.total_items || 0);
            }
        } catch (e: any) {
            if (e?.name !== 'AbortError') {
                console.error("Fallo obteniendo incidencias PLT paginadas:", e);
            }
        } finally {
            if (tableAbortRef.current === controller) {
                setLoadingTable(false);
            }
        }
    };

    // Procesar Carga desde el Modal
    const handleWizardConfirm = async (payload: any) => {
        const validationErr = validateExcelFile(payload.file, ['.xlsx', '.xlsm', '.xls']);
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
        const projParam = payload.proyecto ? `&proyecto=${encodeURIComponent(payload.proyecto)}` : '';
        const resp = await uploadFormDataWithProgress(
            `${cleanBase}/api/auditoria/plt/upload?tolerance=${payload.tolerance || 0.1}${projParam}`,
            formData,
            {
                headers: getAuthHeaders(),
                onProgress: (pct) => {
                    setUploadProgress(pct);
                    if (pct >= 100) {
                        setStatus('processing');
                        setMessage('Ejecutando validación integral de 34 columnas y cálculo de secuencias PLT...');
                    }
                },
            },
        );

        if (resp.ok) {
            const data = resp.data || {};
            const newId = data.audit_id || payload.file.name;
            setSelectedAuditId(newId);
            setProcessingAuditId('');
            setProcessingFileName('');
            setKpis(data.metricas);
            setExcelReady(true);
            skipNextKpiFetchRef.current = true;
            setAuditVerified(true);
            setStatus('loaded');
            fetchHistory();
        } else {
            if (isConnectionFailureStatus(resp.status) || resp.errorKind === 'network') {
                void confirmConnection(cleanBase);
            }
            setErrorKind(resp.errorKind || 'processing');
            setStatus('error');
            setMessage(resp.errorMessage || `Error del servidor (HTTP ${resp.status})`);
        }
    };

    // Cerrar Revisión y Volver a la Vista de Carga
    const handleCloseView = () => {
        setStatus('idle');
        setSelectedAuditId('');
        setKpis(null);
        setIncidencias([]);
        setMessage('');
        setExcelReady(false);
        setErrorKind(null);
        setAuditVerified(false);
        clearAllFilters();

        localStorage.removeItem('gema_plt_bulk_auditor_status');
        localStorage.removeItem('gema_plt_bulk_auditor_message');
        localStorage.removeItem('gema_plt_bulk_auditor_audit_id');
        localStorage.removeItem('gema_plt_bulk_auditor_error_kind');
    };

    // Cancelar Proceso en Curso
    const handleCancelProcessing = async () => {
        const target = processingAuditId;
        if (target && !window.confirm('¿Cancelar la revisión PLT en curso? Se detendrá el procesamiento en el servidor y se eliminarán sus archivos parciales.')) return;
        try {
            if (target) {
                await fetch(`${apiBase}/api/auditoria/plt/cancelar?audit_id=${target}`, { method: 'POST', headers: getAuthHeaders() });
            }
        } catch (e) {
            console.warn("No se pudo notificar la cancelación al servidor:", e);
        }
        handleCloseView();
        setProcessingAuditId('');
        setProcessingFileName('');
        localStorage.removeItem('gema_plt_bulk_auditor_processing_id');
        localStorage.removeItem('gema_plt_bulk_auditor_processing_file');
        if (target) setShowProgressToast('Revisión PLT cancelada.');
    };

    const clearAllFilters = () => {
        setFilterTipo('');
        setFilterCelda('');
        setFilterCampania('');
        setFilterLitologia('');
        setFilterSecuencia('');
        setFilterSearch('');
        setSelectedYears([]);
        setSelectedObservation(null);
        setIsConsolidatedExpanded(false);
    };

    const handleSelectPastAudit = (auditId: string) => {
        setSelectedAuditId(auditId);
        clearAllFilters();
        setStatus('loaded');
        setAuditVerified(false);
        verifyAuditExists(auditId);
    };

    // Descargar Reporte Excel
    const handleExportExcel = async () => {
        if (!excelReady || !selectedAuditId || isExporting) return;
        setIsExporting(true);
        try {
            const params = new URLSearchParams();
            if (selectedYears.length > 0) {
                params.set('campania', selectedYears.join(','));
            }
            if (selectedAuditId) {
                params.set('audit_id', selectedAuditId);
            }

            const res = await fetch(`${apiBase}/api/auditoria/plt/reporte-excel?${params.toString()}`, { headers: getAuthHeaders() });
            if (!res.ok) throw new Error('Error al generar el reporte Excel.');

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `reporte_revision_qaqc_plt_${new Date().toISOString().slice(0, 10)}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (e) {
            setShowProgressToast('Error al descargar el reporte Excel PLT. Por favor verifique la conexión.');
        } finally {
            setIsExporting(false);
        }
    };

    const uniqueYears = kpis?.distribucion_campania?.map((c: any) => String(c.campania)).filter((y: string) => y && y !== "N/A" && y !== "Sin Campaña") || [];

    return (
        <div className="space-y-5 text-left animate-fade-in p-4 sm:p-6">
            {/* Modal de Importación */}
            <PltImportWizard
                isOpen={isWizardOpen}
                onClose={() => setIsWizardOpen(false)}
                onConfirm={handleWizardConfirm}
            />

            {/* Historial de Revisiones (Arriba, visible en todo momento salvo durante subida) */}
            {status !== 'uploading' && (
                <PltAuditHistory
                    history={history}
                    selectedAuditId={selectedAuditId}
                    onSelectAudit={handleSelectPastAudit}
                    onOpenRules={onNavigateToRules}
                />
            )}

            {/* Banner de Notificación / Toast */}
            {showProgressToast && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3.5 flex items-center justify-between text-xs text-emerald-400 font-semibold animate-fade-in shadow-lg">
                    <div className="flex items-center gap-2">
                        <ShieldCheck size={16} className="text-emerald-400" />
                        <span>{showProgressToast}</span>
                    </div>
                    <button onClick={() => setShowProgressToast('')} className="text-slate-400 hover:text-slate-200">
                        <X size={14} />
                    </button>
                </div>
            )}

            {/* Banner de Proceso en Segundo Plano */}
            {processingAuditId && (status === 'loaded' || status === 'idle') && (
                <div role="status" className="bg-cyan-500/15 border border-cyan-500/35 rounded-xl p-3.5 flex flex-wrap gap-2 items-center justify-between text-xs text-cyan-900 dark:text-cyan-200 font-semibold shadow-sm animate-fade-in">
                    <div className="flex items-center gap-2">
                        <Loader2 size={14} className="animate-spin text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                        <span>Generando otra revisión PLT en segundo plano{processingFileName ? `: ${processingFileName}` : ''}...</span>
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

            {/* ESTADO IDLE / VACÍO: Tarjeta de Carga Central */}
            {status === 'idle' && !selectedAuditId && (
                <div className="glass-panel rounded-2xl border border-cyan-600/25 dark:border-cyan-500/20 p-6 sm:p-10 space-y-6 max-w-xl mx-auto shadow-lg mt-6 sm:mt-10">
                    <div className="text-center space-y-3">
                        <div className="p-3 bg-cyan-500/15 border border-cyan-600/30 text-cyan-800 dark:text-cyan-300 rounded-full w-14 h-14 flex items-center justify-center mx-auto">
                            <Database size={24} aria-hidden="true" />
                        </div>
                        <div>
                            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-100">
                                Nueva Revisión PLT Irregular
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto mt-2 leading-relaxed">
                                Sube una planilla de Ensayos de Carga Puntual (PLT) para evaluar 34 columnas obligatorias, fórmulas con tolerancia e integridad de secuencias A-B-C-D.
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
                                Iniciar Asistente de Carga PLT
                            </span>
                            <span className="text-xs text-slate-400 block mt-1">
                                Carga un libro Excel (.xlsx / .xlsm) de ensayos PLT o formato de campo compacto.
                            </span>
                        </div>
                    </button>
                </div>
            )}

            {/* ESTADO ERROR: Tarjeta Unificada con Acciones Claras */}
            {status === 'error' && (
                <AuditErrorCard
                    kind={errorKind || 'processing'}
                    message={message}
                    onRetry={errorKind === 'network' && (processingAuditId || selectedAuditId) ? handleRetry : undefined}
                    onClose={handleCloseView}
                />
            )}

            {/* ESTADO CARGANDO / PROCESANDO: Spinner con Progreso y Cancelación */}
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
                                    : (processingFileName ? `Procesando: ${processingFileName}` : 'Procesando Reglas de Consistencia PLT')}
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
                            Evaluando consistencia geométrica, resolviendo cascada litológica, verificando tolerancias en fórmulas y revisando secuencias canónicas A-B-C-D.
                        </p>
                    </div>
                    <div className="pt-2">
                        <button
                            type="button"
                            onClick={handleCancelProcessing}
                            className="w-full flex items-center justify-center gap-2 bg-rose-500/15 hover:bg-rose-600 border border-rose-500/40 text-rose-800 dark:text-rose-200 hover:text-white px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                            <Trash2 size={14} aria-hidden="true" />
                            <span>Cancelar Proceso</span>
                        </button>
                    </div>
                </div>
            )}

            {/* DASHBOARD PRINCIPAL (VERTICAL INTEGRATED) */}
            {(status === 'loaded' || selectedAuditId) && kpis && status !== 'uploading' && status !== 'processing' && status !== 'error' && (
                <div className="space-y-6 animate-fade-in">
                    {/* Barra de Cabecera Activa */}
                    <div className="glass-panel flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 border border-navy-800 rounded-xl gap-4">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto min-w-0">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="p-2 bg-cyan-500/15 border border-cyan-600/30 text-cyan-800 dark:text-cyan-300 rounded-lg shrink-0">
                                    <ShieldCheck size={18} aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h1 className="text-xs font-extrabold uppercase tracking-wider text-slate-100">
                                            Revisión QA/QC Ensayos PLT
                                        </h1>
                                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-600/30 text-cyan-800 dark:text-cyan-300 font-bold uppercase">
                                            {kpis?.proyecto?.toUpperCase() || 'FERROBAMBA'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                                        Planilla Activa: <span className="font-bold text-slate-100">{kpis?.nombre_archivo || selectedAuditId || 'Ensayos PLT'}</span>
                                    </p>
                                </div>
                            </div>

                            {uniqueYears.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 bg-navy-900 border border-navy-800 rounded-xl p-1">
                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">Campañas:</span>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedYears([])}
                                        aria-pressed={selectedYears.length === 0}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                            selectedYears.length === 0 ? 'audit-btn-primary bg-cyan-700 text-white dark:bg-cyan-400 dark:text-[#020617] shadow-sm' : 'text-slate-300 hover:bg-navy-850'
                                        }`}
                                    >
                                        Todas
                                    </button>
                                    {uniqueYears.map((yr: string) => {
                                        const isSelected = selectedYears.includes(yr);
                                        return (
                                            <button
                                                type="button"
                                                key={yr}
                                                aria-pressed={isSelected}
                                                onClick={() => {
                                                    setSelectedYears(prev =>
                                                        isSelected ? prev.filter(y => y !== yr) : [...prev, yr]
                                                    );
                                                }}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                                    isSelected ? 'audit-btn-primary bg-cyan-700 text-white dark:bg-cyan-400 dark:text-[#020617] shadow-sm' : 'text-slate-300 hover:bg-navy-850'
                                                }`}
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
                                title="Procesar otro archivo Excel PLT"
                            >
                                <FileSpreadsheet size={14} aria-hidden="true" />
                                <span>Procesar otro Excel</span>
                            </button>

                            <button
                                type="button"
                                disabled={!excelReady || isExporting}
                                onClick={handleExportExcel}
                                className={`flex items-center gap-1.5 border px-4 py-2 rounded-lg text-xs font-bold transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                    excelReady && !isExporting
                                        ? 'audit-btn-primary bg-cyan-700 hover:bg-cyan-800 border-cyan-800/40 text-white dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] cursor-pointer'
                                        : 'bg-navy-850 border-navy-800 text-slate-400 cursor-not-allowed opacity-70'
                                }`}
                            >
                                {(!excelReady || isExporting) ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin text-cyan-400" />
                                        <span>{isExporting ? 'Exportando...' : 'Cargando...'}</span>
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

                    {/* 1. Tarjetas KPI Métricas */}
                    <PltKpiMetrics
                        kpis={kpis}
                        filterTipo={filterTipo}
                        onFilterTipo={(tipo) => setFilterTipo(prev => prev === tipo ? '' : tipo)}
                        filterSecuencia={filterSecuencia}
                        onFilterSecuencia={(sec) => setFilterSecuencia(prev => prev === sec ? '' : sec)}
                    />

                    {/* 2. Consolidado de Desviaciones */}
                    <PltConsolidatedDeviations
                        kpis={kpis}
                        selectedObservation={selectedObservation}
                        setSelectedObservation={setSelectedObservation}
                        isConsolidatedExpanded={isConsolidatedExpanded}
                        setIsConsolidatedExpanded={setIsConsolidatedExpanded}
                    />

                    {/* 3. Distribución por Campaña, Worst Cells y Litología */}
                    <PltDistributionBreakdown
                        kpis={kpis}
                        filterCampania={filterCampania}
                        onFilterCampania={(camp) => setFilterCampania(prev => prev === camp ? '' : camp)}
                        filterCelda={filterCelda}
                        onFilterCelda={(celda) => setFilterCelda(prev => prev === celda ? '' : celda)}
                        filterLitologia={filterLitologia}
                        onFilterLitologia={(lito) => setFilterLitologia(prev => prev === lito ? '' : lito)}
                    />

                    {/* 4. Tabla de Integridad de Secuencias ABCD por Celda */}
                    <PltCellIntegrityTable
                        resumenPorCelda={kpis?.resumen_por_celda || {}}
                        filterSecuencia={filterSecuencia}
                        onSelectCell={(celda) => {
                            setFilterCelda(prev => prev === celda ? '' : celda);
                        }}
                    />

                    {/* 5. Monitor de Anomalías Paginado */}
                    <PltAnomaliesViewer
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
                </div>
            )}
        </div>
    );
}
