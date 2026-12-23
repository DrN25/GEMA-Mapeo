import { useState, useEffect, useRef } from 'react';
import { Database, ShieldCheck, Loader2 } from 'lucide-react';
import { AuditActiveBar } from './ui/AuditActiveBar';
import { AuditProgressCard } from './ui/AuditProgressCard';
import { AuditButton, AuditEmptyState, AuditStatusBanner } from './ui/AuditPrimitives';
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
        setSelectedYears(Array.isArray(payload.campaigns) ? payload.campaigns : []);
        setStatus('uploading');
        setUploadProgress(0);
        setErrorKind(null);
        setMessage(`Subiendo ${payload.file.name}...`);

        const formData = new FormData();
        formData.append('file', payload.file);
        if (payload.proyecto) {
            formData.append('proyecto', payload.proyecto);
        }
        if (payload.config) {
            formData.append('config_json', JSON.stringify(payload.config));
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

            const cd = res.headers.get('content-disposition') || '';
            const match = /filename="?([^";]+)"?/i.exec(cd);
            const fallbackName = `reporte_revision_qaqc_plt_${new Date().toISOString().slice(0, 10)}.xlsx`;
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = match?.[1] || fallbackName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch {
            setShowProgressToast('Error al descargar el reporte Excel PLT. Verifica la conexión.');
        } finally {
            setIsExporting(false);
        }
    };

    const uniqueYears = kpis?.distribucion_campania?.map((c: any) => String(c.campania)).filter((y: string) => y && y !== "N/A" && y !== "Sin Campaña") || [];

    return (
        <div className="space-y-5 text-left animate-fade-in p-4 sm:p-6">
            <PltImportWizard
                isOpen={isWizardOpen}
                onClose={() => setIsWizardOpen(false)}
                onConfirm={handleWizardConfirm}
            />

            {status !== 'uploading' && (
                <PltAuditHistory
                    history={history}
                    selectedAuditId={selectedAuditId}
                    onSelectAudit={handleSelectPastAudit}
                    onOpenRules={onNavigateToRules}
                />
            )}

            {showProgressToast && (
                <AuditStatusBanner
                    tone={showProgressToast.toLowerCase().includes('error') ? 'danger' : 'success'}
                    icon={<ShieldCheck size={16} aria-hidden="true" />}
                    message={showProgressToast}
                    onDismiss={() => setShowProgressToast('')}
                />
            )}

            {processingAuditId && (status === 'loaded' || status === 'idle') && (
                <AuditStatusBanner
                    tone="info"
                    icon={<Loader2 size={14} className="animate-spin shrink-0" aria-hidden="true" />}
                    message={`Procesando otra revisión PLT en segundo plano${processingFileName ? `: ${processingFileName}` : ''}...`}
                    actions={
                        <>
                            <AuditButton
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                    setSelectedAuditId(processingAuditId);
                                    setStatus('processing');
                                }}
                            >
                                Ver progreso
                            </AuditButton>
                            <AuditButton variant="danger" size="sm" onClick={handleCancelProcessing}>
                                Cancelar
                            </AuditButton>
                        </>
                    }
                />
            )}

            {status === 'idle' && !selectedAuditId && (
                <AuditEmptyState
                    icon={<Database size={24} aria-hidden="true" />}
                    title="Revisión PLT irregulares"
                    description="Carga una planilla PLT para validar columnas, fórmulas con tolerancia y secuencias A-B-C-D."
                    actionLabel="Importar Excel"
                    actionHint="Libro Excel (.xlsx, .xlsm, .xls) de ensayos PLT."
                    onAction={() => setIsWizardOpen(true)}
                    onOpenRules={onNavigateToRules}
                />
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
                <AuditProgressCard
                    phase={status}
                    uploadProgress={uploadProgress}
                    fileName={processingFileName || undefined}
                    excelReady={excelReady}
                    validationLabel="Validando 34 columnas, fórmulas y secuencias A-B-C-D"
                    onCancel={handleCancelProcessing}
                    cancelLabel="Cancelar proceso"
                />
            )}

            {(status === 'loaded' || selectedAuditId) && kpis && status !== 'uploading' && status !== 'processing' && status !== 'error' && (
                <div className="space-y-5 animate-fade-in">
                    <AuditActiveBar
                        icon={<ShieldCheck size={18} aria-hidden="true" />}
                        title="Revisión PLT irregulares"
                        fileName={kpis?.nombre_archivo || selectedAuditId || 'Ensayos PLT'}
                        badge={(kpis?.proyecto || 'FERROBAMBA').toUpperCase()}
                        years={uniqueYears}
                        selectedYears={selectedYears}
                        onYearsChange={setSelectedYears}
                        onClose={handleCloseView}
                        onNewAudit={() => setIsWizardOpen(true)}
                        onExportExcel={handleExportExcel}
                        excelReady={excelReady}
                        isExporting={isExporting}
                    />

                    <PltKpiMetrics
                        kpis={kpis}
                        filterTipo={filterTipo}
                        onFilterTipo={(tipo) => setFilterTipo(prev => prev === tipo ? '' : tipo)}
                        filterSecuencia={filterSecuencia}
                        onFilterSecuencia={(sec) => setFilterSecuencia(prev => prev === sec ? '' : sec)}
                    />

                    <PltConsolidatedDeviations
                        kpis={kpis}
                        selectedObservation={selectedObservation}
                        setSelectedObservation={setSelectedObservation}
                        isConsolidatedExpanded={isConsolidatedExpanded}
                        setIsConsolidatedExpanded={setIsConsolidatedExpanded}
                    />

                    <PltDistributionBreakdown
                        kpis={kpis}
                        filterCampania={filterCampania}
                        onFilterCampania={(camp) => setFilterCampania(prev => prev === camp ? '' : camp)}
                        filterCelda={filterCelda}
                        onFilterCelda={(celda) => setFilterCelda(prev => prev === celda ? '' : celda)}
                        filterLitologia={filterLitologia}
                        onFilterLitologia={(lito) => setFilterLitologia(prev => prev === lito ? '' : lito)}
                    />

                    <PltCellIntegrityTable
                        resumenPorCelda={kpis?.resumen_por_celda || {}}
                        filterSecuencia={filterSecuencia}
                        selectedCelda={filterCelda}
                        onSelectCell={(celda) => {
                            setFilterCelda(prev => prev === celda ? '' : celda);
                        }}
                    />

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
