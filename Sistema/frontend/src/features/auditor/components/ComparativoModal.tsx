import React, { useState, useEffect } from 'react';
import { getAuthHeaders } from '../../../utils/apiClient';
import { X, ArrowRight, Upload, AlertTriangle, FileSpreadsheet, Loader2, Download } from 'lucide-react';
import { validateExcelFile } from '../auditUpload';
import type { AuditHistoryItem } from './AuditHistory';

interface ComparativoModalProps {
    isOpen: boolean;
    onClose: () => void;
    history: AuditHistoryItem[];
    apiBase: string;
}

export default function ComparativoModal({ isOpen, onClose, history, apiBase }: ComparativoModalProps) {
    const [tab, setTab] = useState<'history' | 'files'>('history');
    
    // Configuración para comparación por historial
    const [auditA, setAuditA] = useState<string>('');
    const [auditB, setAuditB] = useState<string>('');
    
    // Configuración para comparación por archivos nuevos
    const [fileA, setFileA] = useState<File | null>(null);
    const [fileB, setFileB] = useState<File | null>(null);
    
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');

    useEffect(() => {
        if (!isOpen) {
            setTab('history');
            setAuditA('');
            setAuditB('');
            setFileA(null);
            setFileB(null);
            setError('');
            setLoading(false);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !loading) onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, loading, onClose]);

    if (!isOpen) return null;

    const handleCompareHistory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!auditA || !auditB) {
            setError('Debe seleccionar ambas revisiones para realizar la comparación.');
            return;
        }
        if (auditA === auditB) {
            setError('No puede comparar una revisión consigo misma. Seleccione dos revisiones diferentes.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const url = `${apiBase}/api/geomecanica/comparativo/reporte?audit_id_a=${auditA}&audit_id_b=${auditB}`;
            const res = await fetch(url, { headers: getAuthHeaders() });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({ detail: 'Fallo al generar el reporte comparativo.' }));
                throw new Error(errData.detail || 'Fallo de procesamiento.');
            }
            
            // Descargar el archivo
            const blob = await res.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = `comparativo_${auditA}_vs_${auditB}_${new Date().toISOString().slice(0,10)}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(downloadUrl);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Error de conexión con el servidor.');
        } finally {
            setLoading(false);
        }
    };

    const handleCompareFiles = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fileA || !fileB) {
            setError('Debe seleccionar ambos archivos Excel para realizar la comparación.');
            return;
        }

        setLoading(true);
        setError('');

        const formData = new FormData();
        formData.append('file_a', fileA);
        formData.append('file_b', fileB);

        try {
            const url = `${apiBase}/api/geomecanica/comparativo/importar-y-comparar`;
            const res = await fetch(url, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({ detail: 'Fallo al procesar y comparar las planillas subidas.' }));
                throw new Error(errData.detail || 'Fallo al procesar y comparar.');
            }

            // Descargar el archivo
            const blob = await res.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = `comparativo_carga_directa_${new Date().toISOString().slice(0,10)}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(downloadUrl);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Error de procesamiento. Asegúrese de que ambos archivos tengan el formato correcto.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="fixed inset-0 view-modal z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={() => { if (!loading) onClose(); }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="comparativo-modal-title"
                onClick={(e) => e.stopPropagation()}
                className="bg-navy-950 border border-navy-800 w-full max-w-lg max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100"
            >
                {/* Header */}
                <div className="shrink-0 flex justify-between items-center px-6 py-4 border-b border-navy-800 bg-navy-900">
                    <div className="flex items-center gap-2">
                        <FileSpreadsheet className="text-cyan-700 dark:text-cyan-400" size={18} aria-hidden="true" />
                        <h2 id="comparativo-modal-title" className="text-sm font-black uppercase tracking-widest text-slate-100">
                            Comparativa de Revisiones
                        </h2>
                    </div>
                    <button
                        type="button"
                        aria-label="Cerrar comparativa de revisiones"
                        onClick={onClose}
                        disabled={loading}
                        className="p-2 rounded-lg text-slate-400 hover:bg-navy-850 hover:text-slate-100 transition-colors disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                {/* Tabs */}
                <div role="tablist" aria-label="Modo de comparación" className="shrink-0 flex border-b border-navy-800 bg-navy-900">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'history'}
                        onClick={() => { setTab('history'); setError(''); }}
                        disabled={loading}
                        className={`flex-1 py-3 text-xs font-black uppercase tracking-wider text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500 ${
                            tab === 'history'
                                ? 'text-cyan-700 dark:text-cyan-300 border-b-2 border-cyan-600 dark:border-cyan-400 bg-cyan-500/15'
                                : 'text-slate-300 hover:text-slate-100 hover:bg-navy-850'
                        }`}
                    >
                        Desde Historial
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'files'}
                        onClick={() => { setTab('files'); setError(''); }}
                        disabled={loading}
                        className={`flex-1 py-3 text-xs font-black uppercase tracking-wider text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500 ${
                            tab === 'files'
                                ? 'text-cyan-700 dark:text-cyan-300 border-b-2 border-cyan-600 dark:border-cyan-400 bg-cyan-500/15'
                                : 'text-slate-300 hover:text-slate-100 hover:bg-navy-850'
                        }`}
                    >
                        Importar Nuevos Excels
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 flex-1 overflow-y-auto space-y-4">
                    {error && (
                        <div role="alert" className="p-3 bg-red-500/15 border border-red-500/35 text-red-900 dark:text-red-300 rounded-xl text-xs font-bold flex items-center gap-2">
                            <AlertTriangle size={14} className="shrink-0" aria-hidden="true" />
                            <span>{error}</span>
                        </div>
                    )}

                    {tab === 'history' ? (
                        <form onSubmit={handleCompareHistory} className="space-y-4">
                            <p className="text-xs text-slate-400 leading-relaxed font-semibold">
                                Compare dos revisiones históricas del sistema. La revisión base se tomará como la referencia de origen, y la revisión actual mostrará las diferencias frente a esta.
                            </p>

                            <div className="space-y-3">
                                <div>
                                    <label htmlFor="comparativo-audit-a" className="text-[11px] font-black uppercase tracking-wider text-slate-300 block mb-1">
                                        Revisión Base (A - Referencia)
                                    </label>
                                    <select
                                        id="comparativo-audit-a"
                                        value={auditA}
                                        onChange={(e) => setAuditA(e.target.value)}
                                        disabled={loading}
                                        className="w-full bg-navy-900 border border-navy-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 transition-colors"
                                    >
                                        <option value="">-- Seleccionar revisión base --</option>
                                        {history.map((h) => (
                                            <option key={h.audit_id} value={h.audit_id}>
                                                {h.archivo} ({h.fecha} - {h.total_filas} filas)
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex justify-center py-1" aria-hidden="true">
                                    <div className="w-8 h-8 rounded-full border border-navy-800 bg-navy-900 flex items-center justify-center text-cyan-700 dark:text-cyan-400">
                                        <ArrowRight size={14} className="rotate-90" />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="comparativo-audit-b" className="text-[11px] font-black uppercase tracking-wider text-slate-300 block mb-1">
                                        Revisión Actual (B - Comparar)
                                    </label>
                                    <select
                                        id="comparativo-audit-b"
                                        value={auditB}
                                        onChange={(e) => setAuditB(e.target.value)}
                                        disabled={loading}
                                        className="w-full bg-navy-900 border border-navy-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 transition-colors"
                                    >
                                        <option value="">-- Seleccionar revisión actual --</option>
                                        {history.map((h) => (
                                            <option key={h.audit_id} value={h.audit_id}>
                                                {h.archivo} ({h.fecha} - {h.total_filas} filas)
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading || !auditA || !auditB}
                                className="audit-btn-primary w-full bg-cyan-700 hover:bg-cyan-800 text-white dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] border border-cyan-800/30 disabled:opacity-40 px-4 py-3 rounded-xl text-xs font-black transition-all active:scale-[0.98] shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                        <span>Generando comparación...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download size={14} aria-hidden="true" />
                                        <span>Generar Reporte Comparativo</span>
                                    </>
                                )}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleCompareFiles} className="space-y-4">
                            <p className="text-xs text-slate-400 leading-relaxed font-semibold">
                                Suba directamente dos planillas Excel (.xlsx) sin procesar. El sistema las auditará de manera secuencial en el servidor y le entregará el reporte de comparación.
                            </p>

                            <div className="space-y-3">
                                {/* Archivo A */}
                                <div>
                                    <label htmlFor="comparativo-file-a" className="text-[11px] font-black uppercase tracking-wider text-slate-300 block mb-1">
                                        Planilla Base (A - Referencia)
                                    </label>
                                    <div className="flex items-center gap-2 bg-navy-900 border border-navy-800 rounded-xl px-3 py-2">
                                        <Upload size={14} className="text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                                        <input
                                            id="comparativo-file-a"
                                            type="file"
                                            accept=".xlsx"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0] || null;
                                                if (!f) { setFileA(null); return; }
                                                const err = validateExcelFile(f, ['.xlsx']);
                                                if (err) {
                                                    setFileA(null);
                                                    setError(err);
                                                    return;
                                                }
                                                setError('');
                                                setFileA(f);
                                            }}
                                            disabled={loading}
                                            className="text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded file:hidden w-full cursor-pointer"
                                        />
                                    </div>
                                    {fileA && (
                                        <span className="text-[11px] text-cyan-700 dark:text-cyan-400 font-bold mt-1 block break-all">
                                            {fileA.name} ({Math.round(fileA.size / 1024)} KB)
                                        </span>
                                    )}
                                </div>

                                {/* Archivo B */}
                                <div>
                                    <label htmlFor="comparativo-file-b" className="text-[11px] font-black uppercase tracking-wider text-slate-300 block mb-1">
                                        Planilla Actual (B - Comparar)
                                    </label>
                                    <div className="flex items-center gap-2 bg-navy-900 border border-navy-800 rounded-xl px-3 py-2">
                                        <Upload size={14} className="text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                                        <input
                                            id="comparativo-file-b"
                                            type="file"
                                            accept=".xlsx"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0] || null;
                                                if (!f) { setFileB(null); return; }
                                                const err = validateExcelFile(f, ['.xlsx']);
                                                if (err) {
                                                    setFileB(null);
                                                    setError(err);
                                                    return;
                                                }
                                                setError('');
                                                setFileB(f);
                                            }}
                                            disabled={loading}
                                            className="text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded file:hidden w-full cursor-pointer"
                                        />
                                    </div>
                                    {fileB && (
                                        <span className="text-[11px] text-cyan-700 dark:text-cyan-400 font-bold mt-1 block break-all">
                                            {fileB.name} ({Math.round(fileB.size / 1024)} KB)
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="p-3 bg-cyan-500/15 border border-cyan-500/35 rounded-xl text-[11px] leading-relaxed text-cyan-900 dark:text-cyan-200 font-semibold flex gap-2">
                                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                                <span>
                                    <strong>Nota de Rendimiento:</strong> Auditar dos planillas completas consecutivamente en el servidor y consolidar la diferencia puede demorar de 10 a 30 segundos. Por favor, no cierre esta ventana durante el proceso.
                                </span>
                            </div>

                            <button
                                type="submit"
                                disabled={loading || !fileA || !fileB}
                                className="audit-btn-primary w-full bg-cyan-700 hover:bg-cyan-800 text-white dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] border border-cyan-800/30 disabled:opacity-40 px-4 py-3 rounded-xl text-xs font-black transition-all active:scale-[0.98] shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                        <span>Procesando y Comparando...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download size={14} aria-hidden="true" />
                                        <span>Subir y Comparar Planillas</span>
                                    </>
                                )}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
