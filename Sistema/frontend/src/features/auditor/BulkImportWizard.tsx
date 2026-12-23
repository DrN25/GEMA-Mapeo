import React, { useState, useRef, useEffect } from 'react';
import { X, UploadCloud, FileSpreadsheet, CheckCircle2, Layers } from 'lucide-react';

export type ProjectType = 'ferrobamba' | 'chalco';

interface BulkImportWizardProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (payload: { file: File; proyecto: ProjectType }) => void;
}

export default function BulkImportWizard({ isOpen, onClose, onConfirm }: BulkImportWizardProps) {
    const [file, setFile] = useState<File | null>(null);
    const [proyecto, setProyecto] = useState<ProjectType>('ferrobamba');
    const [errorMsg, setErrorMsg] = useState<string>('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!isOpen) {
            setFile(null);
            setProyecto('ferrobamba');
            setErrorMsg('');
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            if (!selectedFile.name.toLowerCase().endsWith('.xlsx')) {
                setFile(null);
                setErrorMsg('Formato no soportado. Solo se aceptan archivos .xlsx (Excel 2007+).');
                return;
            }
            setErrorMsg('');
            setFile(selectedFile);
        }
    };

    const handleConfirmClick = () => {
        if (file) {
            onConfirm({ file, proyecto });
        }
    };

    return (
        <div
            className="fixed inset-0 view-modal z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in text-left"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="mapeo-bulk-import-title"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg max-h-[90vh] bg-navy-950 border border-navy-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
            >

                {/* Cabecera */}
                <div className="shrink-0 border-b border-navy-800 bg-navy-900 p-5 flex justify-between items-center gap-3">
                    <div>
                        <h2 id="mapeo-bulk-import-title" className="text-base font-black text-slate-100 uppercase tracking-wider">Cargar Planilla Geomecánica</h2>
                        <p className="text-xs text-slate-400 mt-1">Sube el archivo Excel de mapeo para iniciar el análisis masivo.</p>
                    </div>
                    <button
                        type="button"
                        aria-label="Cerrar asistente de carga"
                        onClick={onClose}
                        className="p-2 rounded-lg text-slate-400 hover:bg-navy-850 hover:text-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 shrink-0"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                {/* Cuerpo del Asistente */}
                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                    {/* Selector de Proyecto Geológico */}
                    <div>
                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-200 uppercase tracking-wider mb-2">
                            <Layers size={14} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                            <span>Proyecto Geológico (Catálogo Litológico)</span>
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                type="button"
                                aria-pressed={proyecto === 'ferrobamba'}
                                onClick={() => setProyecto('ferrobamba')}
                                className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                    proyecto === 'ferrobamba'
                                        ? 'bg-cyan-500/15 border-cyan-600 dark:border-cyan-500 text-cyan-900 dark:text-cyan-300 shadow-sm'
                                        : 'bg-navy-900 border-navy-800 text-slate-300 hover:border-cyan-500/50'
                                }`}
                            >
                                <div className="flex items-center justify-between w-full">
                                    <span className="text-xs font-black uppercase">Ferrobamba</span>
                                    {proyecto === 'ferrobamba' && <CheckCircle2 size={14} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />}
                                </div>
                                <span className="text-[11px] text-slate-400 mt-1">Tajo Ferrobamba (Reglas Oficiales)</span>
                            </button>

                            <button
                                type="button"
                                aria-pressed={proyecto === 'chalco'}
                                onClick={() => setProyecto('chalco')}
                                className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                    proyecto === 'chalco'
                                        ? 'bg-cyan-500/15 border-cyan-600 dark:border-cyan-500 text-cyan-900 dark:text-cyan-300 shadow-sm'
                                        : 'bg-navy-900 border-navy-800 text-slate-300 hover:border-cyan-500/50'
                                }`}
                            >
                                <div className="flex items-center justify-between w-full">
                                    <span className="text-xs font-black uppercase">Chalcobamba</span>
                                    {proyecto === 'chalco' && <CheckCircle2 size={14} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />}
                                </div>
                                <span className="text-[11px] text-slate-400 mt-1">Tajo Chalco (Reglas Chalco)</span>
                            </button>
                        </div>
                    </div>

                    <div className="bg-cyan-500/10 border border-cyan-500/30 p-3.5 rounded-xl text-xs text-slate-200 leading-relaxed font-normal">
                        Las reglas de correlación litológica (Lito 1, 2, 3 y factor K) se ajustarán dinámicamente según el proyecto seleccionado ({proyecto === 'ferrobamba' ? 'Ferrobamba' : 'Chalcobamba'}).
                    </div>

                    <div
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                inputRef.current?.click();
                            }
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                            e.preventDefault();
                            const dropped = e.dataTransfer.files?.[0];
                            if (!dropped) return;
                            if (!dropped.name.toLowerCase().endsWith('.xlsx')) {
                                setFile(null);
                                setErrorMsg('Formato no soportado. Solo se aceptan archivos .xlsx (Excel 2007+).');
                                return;
                            }
                            setErrorMsg('');
                            setFile(dropped);
                        }}
                        className={`border-2 border-dashed rounded-xl p-7 flex flex-col items-center justify-center text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${file ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-cyan-500/40 hover:border-cyan-500 bg-navy-900'
                            }`}
                        onClick={() => inputRef.current?.click()}
                    >
                        <input
                            type="file"
                            aria-label="Seleccionar archivo Excel de celdas (.xlsx)"
                            className="hidden"
                            accept=".xlsx"
                            ref={inputRef}
                            onChange={handleFileChange}
                        />
                        <FileSpreadsheet size={36} className={file ? 'text-emerald-700 dark:text-emerald-400 mb-2' : 'text-cyan-700 dark:text-cyan-400 mb-2'} aria-hidden="true" />
                        <h3 className="text-sm font-bold text-slate-100">Archivo Excel de Celdas (.xlsx)</h3>
                        <p className="text-xs text-slate-400 mt-1 break-all">
                            {file ? file.name : 'Haz clic aquí o arrastra tu archivo para explorar'}
                        </p>
                        {file && (
                            <span className="text-[11px] bg-emerald-500/15 border border-emerald-500/35 text-emerald-900 dark:text-emerald-300 font-mono px-2 py-0.5 rounded mt-2">
                                {(file.size / 1024).toFixed(1)} KB
                            </span>
                        )}
                    </div>

                    {errorMsg && (
                        <div role="alert" className="p-3 rounded-lg bg-red-500/15 border border-red-500/35 text-red-900 dark:text-red-300 text-xs font-semibold animate-fade-in">
                            {errorMsg}
                        </div>
                    )}

                    {file && (
                        <div className="flex gap-2.5 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-900 dark:text-emerald-300 text-xs font-semibold animate-fade-in">
                            <CheckCircle2 size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                            <span>Archivo listo para procesar bajo perfil <strong>{proyecto.toUpperCase()}</strong>. Presione "Iniciar Revisión Masiva".</span>
                        </div>
                    )}
                </div>

                {/* Controles del Pie */}
                <div className="shrink-0 p-4 border-t border-navy-800 bg-navy-900 flex flex-wrap gap-2 justify-between items-center">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg font-bold text-xs bg-navy-850 hover:bg-navy-800 border border-navy-800 text-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        disabled={!file}
                        onClick={handleConfirmClick}
                        className="audit-btn-primary flex items-center gap-2 px-5 py-2.5 rounded-lg font-black text-xs bg-cyan-700 hover:bg-cyan-800 text-white dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        <span>Iniciar Revisión Masiva</span>
                        <UploadCloud size={14} aria-hidden="true" />
                    </button>
                </div>
            </div>
        </div>
    );
}
