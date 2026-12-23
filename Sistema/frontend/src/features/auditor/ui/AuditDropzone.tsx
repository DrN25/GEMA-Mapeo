import React, { useId, useState } from 'react';
import { FileSpreadsheet, UploadCloud, X } from 'lucide-react';

interface AuditDropzoneProps {
    label: string;
    helperText?: string;
    accept?: string;
    file: File | null;
    onFileSelect: (file: File | null) => void;
    required?: boolean;
    error?: string | null;
    disabled?: boolean;
}

/** Dropzone accesible con Drag & Drop REAL, teclado y vista previa de archivo. */
export function AuditDropzone({
    label,
    helperText = 'Arrastra un archivo Excel o haz clic para seleccionarlo',
    accept = '.xlsx,.xlsm',
    file,
    onFileSelect,
    required = false,
    error,
    disabled = false,
}: AuditDropzoneProps) {
    const inputId = useId();
    const [dragging, setDragging] = useState(false);

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragging(false);
        if (disabled) return;
        const dropped = e.dataTransfer.files?.[0] || null;
        if (dropped) onFileSelect(dropped);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = e.target.files?.[0] || null;
        onFileSelect(picked);
        e.target.value = '';
    };

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
                <label htmlFor={inputId} className="text-xs font-bold text-slate-200">
                    {label}
                    {required && <span className="text-rose-600 dark:text-rose-400 ml-1">*</span>}
                </label>
                {file && !disabled && (
                    <button
                        type="button"
                        onClick={() => onFileSelect(null)}
                        aria-label={`Quitar ${file.name}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-rose-700 hover:bg-rose-500/10 dark:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                        <X size={12} aria-hidden="true" />
                        <span>Quitar</span>
                    </button>
                )}
            </div>

            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    if (!disabled) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`relative rounded-xl border-2 border-dashed p-4 sm:p-5 transition-colors ${
                    error
                        ? 'border-rose-500/60 bg-rose-500/5'
                        : dragging
                        ? 'border-cyan-600 bg-cyan-500/10 dark:border-cyan-400'
                        : file
                        ? 'border-emerald-600/50 bg-emerald-500/10 dark:border-emerald-500/40'
                        : 'border-navy-800 hover:border-cyan-500/60 bg-navy-900/60'
                }`}
            >
                <input
                    id={inputId}
                    type="file"
                    accept={accept}
                    onChange={handleChange}
                    disabled={disabled}
                    className="sr-only peer"
                />
                <label
                    htmlFor={inputId}
                    className="flex flex-col sm:flex-row items-center gap-3 cursor-pointer peer-disabled:cursor-not-allowed peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-500 rounded-lg p-1"
                >
                    <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                            file
                                ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                                : 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-300'
                        }`}
                    >
                        {file ? <FileSpreadsheet size={20} aria-hidden="true" /> : <UploadCloud size={20} aria-hidden="true" />}
                    </div>
                    <div className="min-w-0 flex-1 text-center sm:text-left">
                        <p className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                            {file ? file.name : helperText}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                            {file
                                ? `${(file.size / (1024 * 1024)).toFixed(2)} MB — Clic para reemplazar`
                                : `Formatos admitidos: ${accept}`}
                        </p>
                    </div>
                </label>
            </div>

            {error && (
                <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {error}
                </p>
            )}
        </div>
    );
}
