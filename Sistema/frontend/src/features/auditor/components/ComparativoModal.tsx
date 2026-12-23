import React, { useState, useEffect } from 'react';
import { ArrowDown, AlertTriangle, FileSpreadsheet, Loader2, Download } from 'lucide-react';
import { getAuthHeaders } from '../../../utils/apiClient';
import { formatHttpErrorMessage, validateExcelFile } from '../auditUpload';
import { AuditModal } from '../ui/AuditModal';
import { AuditDropzone } from '../ui/AuditDropzone';
import { AuditButton, AuditStatusBanner } from '../ui/AuditPrimitives';
import type { AuditHistoryItem } from './AuditHistory';

interface ComparativoModalProps {
    isOpen: boolean;
    onClose: () => void;
    history: AuditHistoryItem[];
    apiBase: string;
}

export default function ComparativoModal({ isOpen, onClose, history, apiBase }: ComparativoModalProps) {
    const [tab, setTab] = useState<'history' | 'files'>('history');
    const [auditA, setAuditA] = useState<string>('');
    const [auditB, setAuditB] = useState<string>('');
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

    const downloadBlob = async (res: Response, fallbackName: string) => {
        const cd = res.headers.get('content-disposition') || '';
        const match = /filename=["']?([^"';]+)["']?/i.exec(cd);
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = match?.[1] || fallbackName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
    };

    const handleCompareHistory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!auditA || !auditB) {
            setError('Selecciona ambas revisiones para comparar.');
            return;
        }
        if (auditA === auditB) {
            setError('Selecciona dos revisiones diferentes.');
            return;
        }

        setLoading(true);
        setError('');
        try {
            const url = `${apiBase}/api/geomecanica/comparativo/reporte?audit_id_a=${encodeURIComponent(auditA)}&audit_id_b=${encodeURIComponent(auditB)}`;
            const res = await fetch(url, { headers: getAuthHeaders() });
            if (!res.ok) {
                const raw = await res.text().catch(() => '');
                throw new Error(formatHttpErrorMessage(res.status, raw, 'No se pudo generar el comparativo.'));
            }
            await downloadBlob(res, `comparativo_${auditA}_vs_${auditB}_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
            setError('Selecciona ambos archivos Excel (.xlsx).');
            return;
        }

        setLoading(true);
        setError('');
        const formData = new FormData();
        formData.append('file_a', fileA);
        formData.append('file_b', fileB);

        try {
            const res = await fetch(`${apiBase}/api/geomecanica/comparativo/importar-y-comparar`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData,
            });
            if (!res.ok) {
                const raw = await res.text().catch(() => '');
                throw new Error(formatHttpErrorMessage(res.status, raw, 'No se pudieron comparar las planillas.'));
            }
            await downloadBlob(res, `comparativo_carga_directa_${new Date().toISOString().slice(0, 10)}.xlsx`);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Error procesando las planillas.');
        } finally {
            setLoading(false);
        }
    };

    const handlePickFile = (f: File | null, side: 'a' | 'b') => {
        const setTarget = side === 'a' ? setFileA : setFileB;
        if (!f) {
            setTarget(null);
            return;
        }
        const err = validateExcelFile(f, ['.xlsx']);
        if (err) {
            setTarget(null);
            setError(err);
            return;
        }
        setError('');
        setTarget(f);
    };

    return (
        <AuditModal
            isOpen={isOpen}
            onClose={onClose}
            title="Comparativa de revisiones"
            subtitle="Compara dos revisiones del historial o sube dos archivos .xlsx."
            icon={<FileSpreadsheet size={18} aria-hidden="true" />}
            maxWidthClass="max-w-lg"
            closeDisabled={loading}
        >
            <div className="space-y-4">
                <div role="tablist" aria-label="Modo de comparación" className="grid grid-cols-2 p-1 rounded-xl border border-navy-800 bg-navy-900 gap-1">
                    {([
                        { id: 'history', label: 'Desde historial' },
                        { id: 'files', label: 'Importar Excels' },
                    ] as const).map((t) => {
                        const active = tab === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                disabled={loading}
                                onClick={() => {
                                    setTab(t.id);
                                    setError('');
                                }}
                                className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                    active
                                        ? 'audit-btn-primary shadow-sm'
                                        : 'text-slate-300 hover:bg-navy-850 hover:text-slate-100'
                                }`}
                            >
                                {t.label}
                            </button>
                        );
                    })}
                </div>

                {error && (
                    <AuditStatusBanner
                        tone="danger"
                        icon={<AlertTriangle size={14} className="shrink-0" aria-hidden="true" />}
                        message={error}
                        onDismiss={() => setError('')}
                    />
                )}

                {tab === 'history' ? (
                    <form onSubmit={handleCompareHistory} className="space-y-4">
                        <div className="space-y-3">
                            <div>
                                <label htmlFor="comparativo-audit-a" className="text-xs font-bold text-slate-200 block mb-1">
                                    Base (A — Referencia)
                                </label>
                                <select
                                    id="comparativo-audit-a"
                                    value={auditA}
                                    onChange={(e) => setAuditA(e.target.value)}
                                    disabled={loading}
                                    className="w-full bg-navy-900 border border-navy-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                                >
                                    <option value="">Seleccionar revisión base...</option>
                                    {history.map((h) => (
                                        <option key={h.audit_id} value={h.audit_id}>
                                            {h.archivo} ({h.fecha} · {h.total_filas} filas)
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex justify-center" aria-hidden="true">
                                <span className="w-7 h-7 rounded-full border border-navy-800 bg-navy-900 flex items-center justify-center text-cyan-700 dark:text-cyan-400">
                                    <ArrowDown size={14} />
                                </span>
                            </div>

                            <div>
                                <label htmlFor="comparativo-audit-b" className="text-xs font-bold text-slate-200 block mb-1">
                                    Actual (B — Comparar)
                                </label>
                                <select
                                    id="comparativo-audit-b"
                                    value={auditB}
                                    onChange={(e) => setAuditB(e.target.value)}
                                    disabled={loading}
                                    className="w-full bg-navy-900 border border-navy-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                                >
                                    <option value="">Seleccionar revisión actual...</option>
                                    {history.map((h) => (
                                        <option key={h.audit_id} value={h.audit_id}>
                                            {h.archivo} ({h.fecha} · {h.total_filas} filas)
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <AuditButton
                            type="submit"
                            variant="primary"
                            disabled={loading || !auditA || !auditB}
                            className="w-full py-2.5"
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                    <span>Generando comparativo...</span>
                                </>
                            ) : (
                                <>
                                    <Download size={14} aria-hidden="true" />
                                    <span>Generar reporte comparativo</span>
                                </>
                            )}
                        </AuditButton>
                    </form>
                ) : (
                    <form onSubmit={handleCompareFiles} className="space-y-4">
                        <AuditDropzone
                            label="Planilla base (A — Referencia)"
                            size="md"
                            accept=".xlsx"
                            file={fileA}
                            onFileSelect={(f) => handlePickFile(f, 'a')}
                            required
                            disabled={loading}
                        />
                        <AuditDropzone
                            label="Planilla actual (B — Comparar)"
                            size="md"
                            accept=".xlsx"
                            file={fileB}
                            onFileSelect={(f) => handlePickFile(f, 'b')}
                            required
                            disabled={loading}
                        />

                        <p className="p-3 rounded-xl audit-accent-chip text-xs leading-relaxed">
                            El servidor revisará ambas planillas secuencialmente antes de descargar el reporte.
                        </p>

                        <AuditButton
                            type="submit"
                            variant="primary"
                            disabled={loading || !fileA || !fileB}
                            className="w-full py-2.5"
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                    <span>Procesando y comparando...</span>
                                </>
                            ) : (
                                <>
                                    <Download size={14} aria-hidden="true" />
                                    <span>Subir y comparar planillas</span>
                                </>
                            )}
                        </AuditButton>
                    </form>
                )}
            </div>
        </AuditModal>
    );
}
