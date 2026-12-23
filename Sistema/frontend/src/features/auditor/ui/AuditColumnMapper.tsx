import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import type { ColumnMappingState, SimpleMappingField } from './workbookPreview';

interface AuditColumnMapperProps {
    title: string;
    fileName: string;
    icon: React.ReactNode;
    sheets: string[];
    fields: SimpleMappingField[];
    state: ColumnMappingState;
    defaultExpanded?: boolean;
    onSheetChange: (sheetName: string) => void;
    onHeaderRowChange?: (rowIdx: number) => void;
    onMappingChange: (fieldKey: string, colIdx: number | null) => void;
}

/**
 * Panel unificado de asignación de hoja y columnas (Paso 2 — Asignación).
 * Mismo diseño en los 4 módulos de revisión y adaptado al tema (violeta Mapeo / cyan Logueo).
 */
export function AuditColumnMapper({
    title,
    fileName,
    icon,
    sheets,
    fields,
    state,
    defaultExpanded = true,
    onSheetChange,
    onHeaderRowChange,
    onMappingChange,
}: AuditColumnMapperProps) {
    const [expanded, setExpanded] = useState<boolean>(defaultExpanded);

    const mappedCount = fields.filter((f) => state.mappings[f.key] !== undefined).length;
    const missingReq = fields.filter((f) => f.required && state.mappings[f.key] === undefined).length;

    return (
        <div
            className={`border rounded-2xl transition-colors overflow-hidden ${
                missingReq > 0
                    ? 'border-rose-500/50 bg-rose-500/5'
                    : 'border-navy-800 bg-navy-900/60'
            }`}
        >
            <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="w-full flex flex-wrap items-center justify-between gap-3 p-4 text-left cursor-pointer hover:bg-navy-900/90 transition-colors audit-accent-ring"
            >
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            missingReq > 0
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/35'
                                : 'audit-accent-icon-box'
                        }`}
                    >
                        {icon}
                    </div>
                    <div className="min-w-0">
                        <h4 className="text-xs font-extrabold text-slate-100 uppercase tracking-wide">
                            {title}
                        </h4>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                            {fileName} · Hoja: <span className="font-semibold text-slate-200">{state.sheetName}</span> · {mappedCount}/{fields.length} columnas
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                    {missingReq > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-500/15 border border-rose-500/35 text-rose-800 dark:text-rose-200 text-xs font-bold rounded-lg">
                            <AlertCircle size={13} aria-hidden="true" />
                            Faltan {missingReq} req.
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-500/15 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200 text-xs font-bold rounded-lg">
                            <CheckCircle2 size={13} aria-hidden="true" />
                            Correcto
                        </span>
                    )}
                    {expanded ? (
                        <ChevronUp size={18} className="text-slate-400" aria-hidden="true" />
                    ) : (
                        <ChevronDown size={18} className="text-slate-400" aria-hidden="true" />
                    )}
                </div>
            </button>

            {expanded && (
                <div className="p-4 border-t border-navy-800 bg-navy-950 space-y-4">
                    <div className="flex flex-wrap items-center gap-3 bg-navy-900 p-3 rounded-xl border border-navy-800">
                        {sheets.length > 1 && (
                            <div className="flex items-center gap-2">
                                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                    Hoja:
                                </label>
                                <select
                                    value={state.sheetName}
                                    onChange={(e) => onSheetChange(e.target.value)}
                                    className="bg-navy-950 border border-navy-800 text-slate-100 text-xs px-3 py-1.5 rounded-lg audit-accent-focus"
                                >
                                    {sheets.map((s) => (
                                        <option key={s} value={s}>
                                            {s}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        {onHeaderRowChange && (
                            <div className="flex items-center gap-2">
                                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                                    Fila encabezado:
                                </label>
                                <select
                                    value={state.headerRowIdx}
                                    onChange={(e) => onHeaderRowChange(parseInt(e.target.value, 10))}
                                    className="bg-navy-950 border border-navy-800 text-slate-100 text-xs px-2.5 py-1.5 rounded-lg font-mono audit-accent-focus"
                                >
                                    {Array.from({ length: 10 }, (_, idx) => (
                                        <option key={idx} value={idx}>
                                            Fila {idx + 1}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[320px] overflow-y-auto pr-1 scrollbar-thin">
                        {fields.map((field) => {
                            const colIdx = state.mappings[field.key];
                            const isMapped = colIdx !== undefined;
                            const isMissingReq = Boolean(field.required && !isMapped);

                            return (
                                <div
                                    key={field.key}
                                    className={`p-2.5 rounded-xl border text-xs flex flex-col gap-1.5 ${
                                        isMissingReq
                                            ? 'bg-rose-500/10 border-rose-500/45'
                                            : isMapped
                                            ? 'bg-navy-900 border-navy-800'
                                            : 'bg-navy-900/40 border-navy-800/70'
                                    }`}
                                >
                                    <div className="flex justify-between items-center gap-1.5">
                                        <span className="font-bold text-slate-100 truncate" title={field.label}>
                                            {field.label}
                                        </span>
                                        {field.required && (
                                            <span className="text-xs bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/35 px-1.5 py-0.5 rounded font-bold leading-none shrink-0">
                                                REQ
                                            </span>
                                        )}
                                    </div>
                                    <select
                                        aria-label={`Columna Excel para ${field.label}`}
                                        value={isMapped ? colIdx : -1}
                                        onChange={(e) => {
                                            const val = parseInt(e.target.value, 10);
                                            onMappingChange(field.key, val === -1 ? null : val);
                                        }}
                                        className={`w-full bg-navy-950 border rounded-lg px-2 py-1.5 text-xs audit-accent-focus ${
                                            isMissingReq
                                                ? 'border-rose-500/50 text-rose-800 dark:text-rose-300'
                                                : 'border-navy-800 text-slate-200'
                                        }`}
                                    >
                                        <option value="-1">— Sin asignar —</option>
                                        {state.headers.map((h, i) => (
                                            <option key={i} value={i}>
                                                {h}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
