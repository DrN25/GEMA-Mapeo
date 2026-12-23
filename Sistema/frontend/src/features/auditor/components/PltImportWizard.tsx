import React, { useState, useRef, useEffect } from 'react';
import { X, UploadCloud, FileSpreadsheet, CheckCircle2, Sliders, Layers } from 'lucide-react';

export type PltProjectType = 'ferrobamba' | 'chalco';

interface PltImportWizardProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (payload: { file: File; tolerance: number; proyecto: PltProjectType }) => void;
}

export default function PltImportWizard({ isOpen, onClose, onConfirm }: PltImportWizardProps) {
    const [file, setFile] = useState<File | null>(null);
    const [proyecto, setProyecto] = useState<PltProjectType>('ferrobamba');
    const [tolerance, setTolerance] = useState<number>(0.1);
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
            const name = selectedFile.name.toLowerCase();
            if (!name.endsWith('.xlsx') && !name.endsWith('.xlsm') && !name.endsWith('.xls')) {
                setFile(null);
                setErrorMsg('Formato no soportado. Solo se aceptan archivos Excel (.xlsx, .xlsm, .xls).');
                return;
            }
            setErrorMsg('');
            setFile(selectedFile);
        }
    };

    const handleConfirmClick = () => {
        if (file) {
            onConfirm({ file, tolerance, proyecto });
        }
    };

    return (
        <div
            className="fixed inset-0 view-modal z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in text-left font-sans"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="mapeo-plt-import-title"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg max-h-[90vh] bg-navy-950 border border-navy-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
            >

                {/* Cabecera */}
                <div className="shrink-0 border-b border-navy-800 bg-navy-900 p-5 flex justify-between items-center gap-3">
                    <div>
                        <h2 id="mapeo-plt-import-title" className="text-base font-black text-slate-100 uppercase tracking-wider">Cargar Planilla Ensayos PLT</h2>
                        <p className="text-xs text-slate-400 mt-1">Sube el archivo Excel de ensayos de carga puntual (34 columnas / compacto)</p>
                    </div>
                    <button
                        type="button"
                        aria-label="Cerrar asistente de carga PLT"
                        onClick={onClose}
                        className="text-slate-400 hover:text-slate-100 p-2 rounded-lg hover:bg-navy-850 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 shrink-0"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>

                {/* Cuerpo */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {/* Selector de Proyecto */}
                    <div>
                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-200 uppercase tracking-wider mb-2">
                            <Layers size={14} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                            <span>Proyecto Geológico (Factor K y Litologías)</span>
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

                    {/* Zona Drag & Drop */}
                    <div
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                inputRef.current?.click();
                            }
                        }}
                        onClick={() => inputRef.current?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                            e.preventDefault();
                            const droppedFile = e.dataTransfer.files?.[0];
                            if (droppedFile) {
                                const name = droppedFile.name.toLowerCase();
                                if (!name.endsWith('.xlsx') && !name.endsWith('.xlsm') && !name.endsWith('.xls')) {
                                    setErrorMsg('Formato no soportado. Solo se aceptan archivos Excel (.xlsx, .xlsm, .xls).');
                                    return;
                                }
                                setErrorMsg('');
                                setFile(droppedFile);
                            }
                        }}
                        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                            file
                                ? 'border-cyan-500/60 bg-cyan-500/10'
                                : 'border-navy-800 hover:border-cyan-500/60 bg-navy-900'
                        }`}
                    >
                        <input
                            ref={inputRef}
                            type="file"
                            aria-label="Seleccionar planilla Excel de ensayos PLT"
                            accept=".xlsx,.xlsm,.xls"
                            className="hidden"
                            onChange={handleFileChange}
                        />

                        {file ? (
                            <>
                                <div className="p-2.5 bg-cyan-500/15 border border-cyan-500/35 text-cyan-700 dark:text-cyan-300 rounded-xl shadow-sm">
                                    <FileSpreadsheet size={26} aria-hidden="true" />
                                </div>
                                <div className="space-y-0.5">
                                    <p className="text-xs font-black text-slate-100 break-all">{file.name}</p>
                                    <p className="text-[11px] text-slate-400 font-mono">{(file.size / 1024).toFixed(1)} KB</p>
                                </div>
                                <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-500/15 px-2 py-0.5 rounded border border-cyan-500/30">
                                    Clic para cambiar archivo
                                </span>
                            </>
                        ) : (
                            <>
                                <div className="p-2.5 bg-navy-850 text-slate-300 rounded-xl border border-navy-800">
                                    <UploadCloud size={26} aria-hidden="true" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-slate-100">
                                        Haz clic para seleccionar o arrastra el archivo aquí
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-0.5 font-semibold">
                                        Archivos Excel .xlsx, .xlsm o .xls (formatos estándar y compactos)
                                    </p>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Tolerancia de fórmulas */}
                    <div className="p-3.5 rounded-xl bg-navy-900 border border-navy-800 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <label htmlFor="plt-tolerance-range" className="flex items-center gap-2 text-slate-200 font-bold">
                                <Sliders size={14} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                                <span>Tolerancia de Fórmulas Numéricas</span>
                            </label>
                            <span className="font-mono text-cyan-700 dark:text-cyan-300 font-black bg-cyan-500/15 px-2 py-0.5 rounded border border-cyan-500/30">
                                ± {tolerance.toFixed(2)}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed font-normal">
                            Tolerancia admitida para verificar cálculos de Ancho W, De, Is, Is(50), K y UCS.
                        </p>
                        <input
                            id="plt-tolerance-range"
                            type="range"
                            min="0.01"
                            max="0.5"
                            step="0.01"
                            value={tolerance}
                            onChange={(e) => setTolerance(parseFloat(e.target.value))}
                            className="w-full h-1.5 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                        />
                    </div>

                    {errorMsg && (
                        <div role="alert" className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-900 dark:text-red-300 text-xs font-semibold">
                            {errorMsg}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="shrink-0 border-t border-navy-800 bg-navy-900 p-4 flex flex-wrap gap-2 justify-between items-center">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 bg-navy-850 hover:bg-navy-800 border border-navy-800 text-slate-100 text-xs font-bold rounded-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        disabled={!file}
                        onClick={handleConfirmClick}
                        className="audit-btn-primary px-5 py-2 bg-cyan-700 hover:bg-cyan-800 disabled:opacity-40 disabled:cursor-not-allowed text-white dark:bg-cyan-400 dark:hover:bg-cyan-300 dark:text-[#020617] text-xs font-black uppercase tracking-wider rounded-lg transition-all shadow-sm active:scale-95 flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                    >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>Procesar Planilla PLT</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
