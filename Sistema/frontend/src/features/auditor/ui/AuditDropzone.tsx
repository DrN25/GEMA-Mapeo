import React, { useId, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Trash2, UploadCloud } from 'lucide-react';

interface AuditDropzoneProps {
    label: string;
    helperText?: string;
    accept?: string;
    file: File | null;
    onFileSelect: (file: File | null) => void;
    required?: boolean;
    error?: string | null;
    disabled?: boolean;
    size?: 'md' | 'lg';
    icon?: React.ReactNode;
    statusHint?: string;
}

/**
 * Zona de carga destacada, cuadrada y centrada (con Drag & Drop real y teclado).
 * Respeta la paleta temática del módulo (violeta en Mapeo, cyan en Logueo).
 */
export function AuditDropzone({
    label,
    helperText = 'Haz clic para explorar o arrastra tu archivo aquí',
    accept = '.xlsx,.xlsm,.xls',
    file,
    onFileSelect,
    required = false,
    error,
    disabled = false,
    size = 'lg',
    icon,
    statusHint,
}: AuditDropzoneProps) {
    const inputId = useId();
    const [dragging, setDragging] = useState(false);
    const isLarge = size === 'lg';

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

    const stateClass = error
        ? 'border-rose-500/60 bg-rose-500/10'
        : dragging
        ? 'audit-dropzone-drag'
        : file
        ? 'border-emerald-600/55 bg-emerald-500/10 dark:border-emerald-500/45 shadow-[0_0_20px_rgba(16,185,129,0.12)]'
        : 'audit-dropzone-idle';

    return (
        <div className="space-y-1.5 flex flex-col">
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    if (!disabled) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`relative flex-1 rounded-2xl border-2 border-dashed transition-all duration-200 ${stateClass} ${
                    isLarge ? 'min-h-[172px]' : 'min-h-[146px]'
                }`}
            >
                <input
                    id={inputId}
                    type="file"
                    accept={accept}
                    onChange={handleChange}
                    disabled={disabled}
                    aria-label={label}
                    className="sr-only peer"
                />
                <label
                    htmlFor={inputId}
                    className={`w-full h-full flex flex-col items-center justify-center text-center cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-60 rounded-2xl peer-focus-visible:ring-2 ${
                        isLarge ? 'p-6 sm:p-7 gap-2.5' : 'p-5 gap-2'
                    }`}
                >
                    <div
                        className={`flex items-center justify-center rounded-2xl transition-transform ${
                            isLarge ? 'w-14 h-14' : 'w-12 h-12'
                        } ${
                            file
                                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                                : 'audit-accent-icon-box'
                        }`}
                    >
                        {file ? (
                            <FileSpreadsheet size={isLarge ? 28 : 24} aria-hidden="true" />
                        ) : icon ? (
                            icon
                        ) : (
                            <UploadCloud size={isLarge ? 28 : 24} aria-hidden="true" />
                        )}
                    </div>

                    <div className="space-y-1 max-w-md px-1">
                        <div className={`${isLarge ? 'text-sm' : 'text-xs'} font-extrabold text-slate-100 leading-snug`}>
                            {label}
                            {required && <span className="text-rose-600 dark:text-rose-400 ml-1">*</span>}
                        </div>

                        {file ? (
                            <div className="space-y-1.5 pt-0.5">
                                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 break-all">
                                    {file.name}
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 border border-emerald-500/35 text-emerald-900 dark:text-emerald-200">
                                        <CheckCircle2 size={12} aria-hidden="true" />
                                        {file.size >= 1024 * 1024
                                            ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                                            : `${Math.max(1, Math.round(file.size / 1024))} KB`}
                                    </span>
                                    {statusHint && (
                                        <span className="px-2 py-0.5 rounded-full text-xs font-bold audit-accent-chip">
                                            {statusHint}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <>
                                <p className="text-xs text-slate-400 leading-snug">{helperText}</p>
                                <p className="text-xs font-mono text-slate-400/90 pt-0.5">{accept}</p>
                            </>
                        )}
                    </div>
                </label>

                {file && !disabled && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onFileSelect(null);
                        }}
                        aria-label={`Quitar ${file.name}`}
                        className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/15 hover:bg-rose-600 text-rose-800 hover:text-white border border-rose-500/35 dark:text-rose-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                        <Trash2 size={12} aria-hidden="true" />
                        <span>Quitar</span>
                    </button>
                )}
            </div>

            {error && (
                <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300 text-center">
                    {error}
                </p>
            )}
        </div>
    );
}
