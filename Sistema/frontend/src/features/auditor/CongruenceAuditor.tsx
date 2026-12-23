import React, { useState } from 'react';
import {
    FileSpreadsheet, Download, CheckCircle2, AlertCircle,
    GitCompare, ArrowRightLeft, Shield, Sliders, Loader2,
} from 'lucide-react';
import { getAuthHeaders } from '../../utils/apiClient';
import { formatHttpErrorMessage, validateExcelFile } from './auditUpload';
import { AuditDropzone } from './ui/AuditDropzone';
import { AuditButton, AuditCard, AuditStatusBanner } from './ui/AuditPrimitives';
import { AuditThemeProvider } from './ui/AuditThemeContext';
import './ui/auditTheme.css';

interface CongruenceAuditorProps {
    apiBase: string;
}

export default function CongruenceAuditor({ apiBase }: CongruenceAuditorProps) {
    const [fileAudit, setFileAudit] = useState<File | null>(null);
    const [auditLoading, setAuditLoading] = useState<boolean>(false);
    const [auditSuccess, setAuditSuccess] = useState<boolean>(false);
    const [auditError, setAuditError] = useState<string | null>(null);

    const [fileAntes, setFileAntes] = useState<File | null>(null);
    const [fileDespues, setFileDespues] = useState<File | null>(null);
    const [compareLoading, setCompareLoading] = useState<boolean>(false);
    const [compareSuccess, setCompareSuccess] = useState<boolean>(false);
    const [compareError, setCompareError] = useState<string | null>(null);

    const handlePickAudit = (f: File | null) => {
        setAuditSuccess(false);
        if (!f) {
            setFileAudit(null);
            setAuditError(null);
            return;
        }
        const err = validateExcelFile(f, ['.xlsx']);
        if (err) {
            setFileAudit(null);
            setAuditError(err);
            return;
        }
        setAuditError(null);
        setFileAudit(f);
    };

    const handlePickCompare = (f: File | null, side: 'antes' | 'despues') => {
        setCompareSuccess(false);
        const setTarget = side === 'antes' ? setFileAntes : setFileDespues;
        if (!f) {
            setTarget(null);
            return;
        }
        const err = validateExcelFile(f, ['.xlsx']);
        if (err) {
            setTarget(null);
            setCompareError(err);
            return;
        }
        setCompareError(null);
        setTarget(f);
    };

    const triggerBlobDownload = async (res: Response, fallbackName: string) => {
        const cd = res.headers.get('content-disposition') || '';
        const match = /filename=["']?([^"';]+)["']?/i.exec(cd);
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', match?.[1] || fallbackName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    };

    const handleAuditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fileAudit) return;

        setAuditLoading(true);
        setAuditSuccess(false);
        setAuditError(null);

        const formData = new FormData();
        formData.append('file', fileAudit);

        try {
            const cleanBase = apiBase ? apiBase.replace(/\/+$/, '') : '';
            const res = await fetch(`${cleanBase}/api/congruencia/auditar`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData,
            });
            if (!res.ok) {
                const raw = await res.text().catch(() => '');
                throw new Error(formatHttpErrorMessage(res.status, raw, 'Error procesando la revisión de congruencia.'));
            }
            await triggerBlobDownload(res, `Revision_Congruencia_${fileAudit.name}`);
            setAuditSuccess(true);
        } catch (err: any) {
            setAuditError(err.message || 'Error de conexión con el servidor.');
        } finally {
            setAuditLoading(false);
        }
    };

    const handleCompareSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fileAntes || !fileDespues) return;

        setCompareLoading(true);
        setCompareSuccess(false);
        setCompareError(null);

        const formData = new FormData();
        formData.append('antes', fileAntes);
        formData.append('despues', fileDespues);

        try {
            const cleanBase = apiBase ? apiBase.replace(/\/+$/, '') : '';
            const res = await fetch(`${cleanBase}/api/congruencia/comparar`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData,
            });
            if (!res.ok) {
                const raw = await res.text().catch(() => '');
                throw new Error(formatHttpErrorMessage(res.status, raw, 'Error procesando la comparación.'));
            }
            await triggerBlobDownload(res, 'Comparativo_Congruencia_Celdas.xlsx');
            setCompareSuccess(true);
        } catch (err: any) {
            setCompareError(err.message || 'Error de conexión con el servidor.');
        } finally {
            setCompareLoading(false);
        }
    };

    return (
        <AuditThemeProvider theme="mapeo">
        <div data-audit-theme="mapeo" className="audit-scope space-y-5 text-left animate-fade-in max-w-7xl mx-auto p-4 sm:p-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-navy-800 pb-4">
                <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-100 uppercase tracking-wider flex items-center gap-2.5">
                        <ArrowRightLeft className="text-cyan-700 dark:text-cyan-400 shrink-0" size={22} aria-hidden="true" />
                        <span>Congruencia de Celdas Padre</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                        Revisión de RQD y Resistencia según el criterio normativo de cada campaña.
                    </p>
                </div>
            </div>

            <AuditCard className="p-4 sm:p-5 text-xs text-slate-200 grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                    <span className="font-extrabold text-xs uppercase text-cyan-800 dark:text-cyan-300 tracking-wider flex items-center gap-1.5">
                        <Shield size={14} aria-hidden="true" />
                        <span>Resistencia por campaña</span>
                    </span>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300 leading-relaxed">
                        <li><strong className="text-slate-100">Resistencia '76 (todas):</strong> Tabla discreta Bieniawski 76 (0, 1, 2, 4, 7, 12, 15).</li>
                        <li><strong className="text-slate-100">Resistencia '89 (2021–2023):</strong> Ábaco continuo PCHIP UCS (MPa).</li>
                        <li><strong className="text-slate-100">Resistencia '89 (2024+):</strong> Tabla discreta Bieniawski 89 (0, 1, 2, 4, 7, 12, 15).</li>
                    </ul>
                </div>
                <div className="space-y-2">
                    <span className="font-extrabold text-xs uppercase text-cyan-800 dark:text-cyan-300 tracking-wider flex items-center gap-1.5">
                        <Sliders size={14} aria-hidden="true" />
                        <span>RQD por campaña</span>
                    </span>
                    <ul className="list-disc pl-4 space-y-1 text-slate-300 leading-relaxed">
                        <li><strong className="text-slate-100">RQD '76 (todas):</strong> Tabla discreta (entero) Bieniawski 76.</li>
                        <li><strong className="text-slate-100">RQD '89 (2021):</strong> Tabla discreta (entero) Bieniawski 89.</li>
                        <li><strong className="text-slate-100">RQD '89 (2022+):</strong> Spline cúbica RQD (%) con tolerancia ±0.2.</li>
                    </ul>
                </div>
            </AuditCard>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <AuditCard className="p-5 sm:p-6 flex flex-col justify-between space-y-5">
                    <div className="space-y-4">
                        <h3 className="text-xs font-extrabold text-slate-100 uppercase tracking-wider flex items-center gap-2 border-b border-navy-800 pb-3">
                            <FileSpreadsheet className="text-cyan-700 dark:text-cyan-400" size={16} aria-hidden="true" />
                            <span>Revisión individual</span>
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                            Sube una planilla Excel de mapeo (.xlsx). Se genera un reporte de 4 hojas con desviaciones y valor esperado.
                        </p>

                        <form onSubmit={handleAuditSubmit} className="space-y-4">
                            <AuditDropzone
                                label="Planilla de mapeo (.xlsx)"
                                accept=".xlsx"
                                file={fileAudit}
                                onFileSelect={handlePickAudit}
                                required
                                disabled={auditLoading}
                            />

                            {auditError && (
                                <AuditStatusBanner
                                    tone="danger"
                                    icon={<AlertCircle size={15} className="shrink-0" aria-hidden="true" />}
                                    message={auditError}
                                    onDismiss={() => setAuditError(null)}
                                />
                            )}

                            {auditSuccess && (
                                <AuditStatusBanner
                                    tone="success"
                                    icon={<CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />}
                                    message="Reporte de congruencia generado y descargado."
                                    onDismiss={() => setAuditSuccess(false)}
                                />
                            )}

                            <AuditButton
                                type="submit"
                                variant="primary"
                                disabled={!fileAudit || auditLoading}
                                className="w-full py-2.5"
                            >
                                {auditLoading ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                        <span>Procesando...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download size={14} aria-hidden="true" />
                                        <span>Revisar y descargar reporte</span>
                                    </>
                                )}
                            </AuditButton>
                        </form>
                    </div>
                </AuditCard>

                <AuditCard className="p-5 sm:p-6 flex flex-col justify-between space-y-5">
                    <div className="space-y-4">
                        <h3 className="text-xs font-extrabold text-slate-100 uppercase tracking-wider flex items-center gap-2 border-b border-navy-800 pb-3">
                            <GitCompare className="text-cyan-700 dark:text-cyan-400" size={16} aria-hidden="true" />
                            <span>Comparar Antes vs Después</span>
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                            Sube dos versiones (.xlsx) para emparejar celdas padre y listar diferencias o celdas faltantes.
                        </p>

                        <form onSubmit={handleCompareSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <AuditDropzone
                                    label="Antes (referencia)"
                                    helperText="Haz clic o arrastra .xlsx"
                                    accept=".xlsx"
                                    size="md"
                                    file={fileAntes}
                                    onFileSelect={(f) => handlePickCompare(f, 'antes')}
                                    required
                                    disabled={compareLoading}
                                />
                                <AuditDropzone
                                    label="Después (nueva)"
                                    helperText="Haz clic o arrastra .xlsx"
                                    accept=".xlsx"
                                    size="md"
                                    file={fileDespues}
                                    onFileSelect={(f) => handlePickCompare(f, 'despues')}
                                    required
                                    disabled={compareLoading}
                                />
                            </div>

                            {compareError && (
                                <AuditStatusBanner
                                    tone="danger"
                                    icon={<AlertCircle size={15} className="shrink-0" aria-hidden="true" />}
                                    message={compareError}
                                    onDismiss={() => setCompareError(null)}
                                />
                            )}

                            {compareSuccess && (
                                <AuditStatusBanner
                                    tone="success"
                                    icon={<CheckCircle2 size={15} className="shrink-0" aria-hidden="true" />}
                                    message="Reporte comparativo generado y descargado."
                                    onDismiss={() => setCompareSuccess(false)}
                                />
                            )}

                            <AuditButton
                                type="submit"
                                variant="primary"
                                disabled={!fileAntes || !fileDespues || compareLoading}
                                className="w-full py-2.5"
                            >
                                {compareLoading ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                        <span>Comparando...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download size={14} aria-hidden="true" />
                                        <span>Comparar y descargar reporte</span>
                                    </>
                                )}
                            </AuditButton>
                        </form>
                    </div>
                </AuditCard>
            </div>
        </div>
        </AuditThemeProvider>
    );
}
