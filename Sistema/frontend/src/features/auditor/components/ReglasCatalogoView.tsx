import React, { useState, useMemo, useEffect } from 'react';
import {
    BookOpen, Copy, Check, X, ArrowRight, Tag, RefreshCw,
    Layers, ShieldCheck, Compass, CheckCircle2, XCircle, AlertCircle,
} from 'lucide-react';
import { getAuthHeaders } from '../../../utils/apiClient';
import { readAuditStorage, writeAuditStorage } from '../hooks/useAuditStorage';
import { AuditModal } from '../ui/AuditModal';
import { AuditButton, AuditCard, AuditSearchInput, SeverityBadge } from '../ui/AuditPrimitives';

export interface ReglaCatalogo {
    code: string;
    scope?: string[];
    views?: string[];
    enabled?: boolean;
    category_code: string;
    category_name: string;
    columns: string[];
    severity: 'ALERTA' | 'ADVERTENCIA' | 'VACIO' | 'INFORMATIVA' | string;
    description: string;
    technical_formula?: string;
    example_ok?: string;
    example_error?: string;
    tipo_mapeo: string;
    message_template?: string;
}

interface ReglasCatalogoViewProps {
    apiBase: string;
    initialSelectedRule?: string | null;
    onBackToAudit?: () => void;
}

const CACHE_KEY = 'gema_rules_catalog_v1';

export default function ReglasCatalogoView({
    apiBase,
    initialSelectedRule = null,
    onBackToAudit,
}: ReglasCatalogoViewProps) {
    const [reglas, setReglas] = useState<ReglaCatalogo[]>([]);
    const [catalogState, setCatalogState] = useState<string>('Cargando catálogo de reglas...');
    const [loading, setLoading] = useState<boolean>(false);
    const [selectedRule, setSelectedRule] = useState<ReglaCatalogo | null>(null);
    const [copiedCode, setCopiedCode] = useState<string | null>(null);

    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedColumn, setSelectedColumn] = useState<string>('TODAS');
    const [selectedSeverity, setSelectedSeverity] = useState<string>('TODAS');
    const [selectedScope, setSelectedScope] = useState<string>('TODOS');
    const [sortBy, setSortBy] = useState<'code' | 'severity' | 'category'>('code');

    useEffect(() => {
        let isMounted = true;
        const fetchReglas = async () => {
            try {
                setLoading(true);
                const res = await fetch(`${apiBase}/api/validation/rules`, {
                    headers: getAuthHeaders(),
                    cache: 'no-store',
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const payload = await res.json();
                const data = (payload.rules || []).map((r: ReglaCatalogo) => ({
                    ...r,
                    severity: r.severity === 'CRITICA' ? 'ALERTA' : r.severity,
                }));
                if (Array.isArray(data) && data.length > 0 && isMounted) {
                    setReglas(data);
                    setCatalogState(`Reglas activas · ${payload.ruleset_version || 'SSOT'} · ${data.length} reglas`);
                    writeAuditStorage(CACHE_KEY, JSON.stringify({ rules: data, version: payload.ruleset_version }));
                }
            } catch (err) {
                if (isMounted) {
                    setCatalogState('Sin conexión: mostrando último catálogo guardado en caché.');
                    try {
                        const raw = readAuditStorage(CACHE_KEY);
                        const cached = raw ? JSON.parse(raw) : null;
                        if (Array.isArray(cached?.rules)) setReglas(cached.rules);
                    } catch {
                        // Sin caché válido
                    }
                }
                console.warn('Catálogo no disponible:', err);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchReglas();
        return () => {
            isMounted = false;
        };
    }, [apiBase]);

    useEffect(() => {
        if (initialSelectedRule && reglas.length > 0) {
            const found = reglas.find((r) => r.code === initialSelectedRule);
            if (found) setSelectedRule(found);
        }
    }, [initialSelectedRule, reglas]);

    const columnStats = useMemo(() => {
        const counts: Record<string, number> = {};
        reglas.forEach((r) => {
            (r.columns || []).forEach((col) => {
                const trimmed = col.trim();
                if (trimmed) counts[trimmed] = (counts[trimmed] || 0) + 1;
            });
        });
        return Object.entries(counts).sort((a, b) => b[1] - a[1]);
    }, [reglas]);

    const topQuickColumns = useMemo(() => {
        const priorityList = [
            'Nivel', 'Dist.Celda', 'Dist. de estr.', 'TIPO', 'DIP',
            'DIP DIRECTION', 'ESTE_FROM', 'NORTE_FROM', 'COTA_FROM',
            'x', 'y', 'z', 'JRC', 'ABERTURA mm.', 'ESPESOR mm.',
            'Lito 1', 'RQD', 'CELDA',
        ];
        return priorityList.filter((col) => columnStats.some(([c]) => c === col));
    }, [columnStats]);

    const metrics = useMemo(() => {
        const total = reglas.length;
        const alertas = reglas.filter((r) => r.severity === 'ALERTA').length;
        const advertencias = reglas.filter((r) => r.severity === 'ADVERTENCIA').length;
        const vacios = reglas.filter((r) => r.severity === 'VACIO').length;
        const informativas = reglas.filter((r) => r.severity === 'INFORMATIVA').length;
        const celdas = reglas.filter((r) => r.tipo_mapeo?.toLowerCase().includes('celda')).length;
        const estructuras = reglas.filter((r) => r.tipo_mapeo?.toLowerCase().includes('estructura')).length;
        return { total, alertas, advertencias, vacios, informativas, celdas, estructuras };
    }, [reglas]);

    const filteredReglas = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return reglas
            .filter((r) => {
                if (selectedSeverity !== 'TODAS' && r.severity !== selectedSeverity) return false;
                if (selectedScope !== 'TODOS') {
                    const isCelda = r.tipo_mapeo?.toLowerCase().includes('celda');
                    if (selectedScope === 'CELDAS' && !isCelda) return false;
                    if (selectedScope === 'ESTRUCTURAS' && isCelda) return false;
                }
                if (selectedColumn !== 'TODAS') {
                    const hasCol = (r.columns || []).some(
                        (col) => col.toLowerCase() === selectedColumn.toLowerCase(),
                    );
                    if (!hasCol) return false;
                }
                if (q) {
                    const haystack = [
                        r.code,
                        r.category_name,
                        r.description,
                        r.technical_formula || '',
                        ...(r.columns || []),
                    ]
                        .join(' ')
                        .toLowerCase();
                    if (!haystack.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => {
                if (sortBy === 'severity') {
                    const weight = (s: string) =>
                        s === 'ALERTA' ? 4 : s === 'VACIO' ? 3 : s === 'ADVERTENCIA' ? 2 : 1;
                    const diff = weight(b.severity) - weight(a.severity);
                    if (diff !== 0) return diff;
                    return a.code.localeCompare(b.code);
                }
                if (sortBy === 'category') {
                    return (a.category_name || '').localeCompare(b.category_name || '');
                }
                return a.code.localeCompare(b.code);
            });
    }, [reglas, searchTerm, selectedSeverity, selectedScope, selectedColumn, sortBy]);

    const handleCopyCode = async (code: string, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(code);
            setTimeout(() => setCopiedCode(null), 1800);
        } catch {
            // Portapapeles no disponible
        }
    };

    const handleSelectColumnFilter = (col: string) => {
        setSelectedColumn((prev) => (prev === col ? 'TODAS' : col));
    };

    const handleResetFilters = () => {
        setSearchTerm('');
        setSelectedColumn('TODAS');
        setSelectedSeverity('TODAS');
        setSelectedScope('TODOS');
        setSortBy('code');
    };

    const hasActiveFilters =
        searchTerm !== '' ||
        selectedColumn !== 'TODAS' ||
        selectedSeverity !== 'TODAS' ||
        selectedScope !== 'TODOS';

    return (
        <div className="flex-1 flex flex-col min-h-0 overflow-y-auto lg:overflow-hidden bg-navy-950 text-slate-100 font-sans">
            <div className="px-4 sm:px-6 py-1.5 bg-navy-950 border-b border-navy-800 flex items-center justify-between text-xs text-slate-400 shrink-0">
                <span role="status">{catalogState}</span>
                {loading && (
                    <span className="flex items-center gap-1.5 text-cyan-700 dark:text-cyan-400 font-semibold">
                        <RefreshCw size={12} className="animate-spin" aria-hidden="true" />
                        <span>Sincronizando...</span>
                    </span>
                )}
            </div>

            <div className="bg-navy-900 border-b border-navy-800 px-4 sm:px-6 py-4 shrink-0 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-cyan-500/15 border border-cyan-600/30 rounded-xl text-cyan-800 dark:text-cyan-300 shrink-0">
                            <BookOpen size={20} aria-hidden="true" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-100">
                                    Catálogo de Reglas Geomecánicas
                                </h1>
                                <span className="bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-600/30 text-xs font-bold px-2.5 py-0.5 rounded-full">
                                    {metrics.total} reglas
                                </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5">
                                Reglas de validación para celdas y estructuras de mapeo.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <div className="hidden xl:flex items-center gap-1.5 bg-navy-950 p-1.5 rounded-xl border border-navy-800 text-xs">
                            <SeverityBadge severity="ALERTA" label={`${metrics.alertas} Alertas`} />
                            <SeverityBadge severity="ADVERTENCIA" label={`${metrics.advertencias} Advs.`} />
                            <SeverityBadge severity="VACIO" label={`${metrics.vacios} Vacíos`} />
                            {metrics.informativas > 0 && (
                                <SeverityBadge severity="INFORMATIVA" label={`${metrics.informativas} Info`} />
                            )}
                        </div>

                        {onBackToAudit && (
                            <AuditButton variant="primary" size="sm" onClick={onBackToAudit}>
                                <Layers size={14} aria-hidden="true" />
                                <span>Volver a revisión</span>
                            </AuditButton>
                        )}
                    </div>
                </div>

                <div className="flex flex-col xl:flex-row gap-2.5 items-stretch xl:items-center">
                    <AuditSearchInput
                        value={searchTerm}
                        onChange={setSearchTerm}
                        ariaLabel="Buscar regla por código, columna, fórmula o descripción"
                        placeholder="Buscar por código, columna, fórmula o descripción..."
                        className="flex-1 min-w-0"
                    />

                    <div className="inline-flex flex-wrap p-0.5 bg-navy-950 rounded-xl border border-navy-800 shrink-0 gap-0.5">
                        {[
                            { id: 'TODOS', label: 'Todos' },
                            { id: 'CELDAS', label: `Celdas (${metrics.celdas})` },
                            { id: 'ESTRUCTURAS', label: `Estructuras (${metrics.estructuras})` },
                        ].map((s) => (
                            <button
                                key={s.id}
                                type="button"
                                aria-pressed={selectedScope === s.id}
                                onClick={() => setSelectedScope(s.id)}
                                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                    selectedScope === s.id
                                        ? 'audit-btn-primary'
                                        : 'text-slate-300 hover:text-slate-100 hover:bg-navy-850'
                                }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>

                    <div className="inline-flex flex-wrap p-0.5 bg-navy-950 rounded-xl border border-navy-800 shrink-0 gap-0.5">
                        {[
                            { id: 'TODAS', label: 'Todas' },
                            { id: 'ALERTA', label: 'Alertas' },
                            { id: 'ADVERTENCIA', label: 'Advs.' },
                            { id: 'VACIO', label: 'Vacíos' },
                            ...(metrics.informativas > 0 ? [{ id: 'INFORMATIVA', label: 'Info' }] : []),
                        ].map((s) => (
                            <button
                                key={s.id}
                                type="button"
                                aria-pressed={selectedSeverity === s.id}
                                onClick={() => setSelectedSeverity(s.id)}
                                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                    selectedSeverity === s.id
                                        ? 'audit-btn-primary'
                                        : 'text-slate-300 hover:text-slate-100 hover:bg-navy-850'
                                }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>

                    <select
                        aria-label="Ordenar reglas"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as 'code' | 'severity' | 'category')}
                        className="bg-navy-950 border border-navy-800 text-slate-100 text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-bold shrink-0"
                    >
                        <option value="code">Ordenar: Código A–Z</option>
                        <option value="severity">Ordenar: Severidad</option>
                        <option value="category">Ordenar: Categoría</option>
                    </select>
                </div>

                <div className="pt-2.5 border-t border-navy-800 flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 shrink-0">
                        <Tag size={12} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                        <span>Columna:</span>
                    </span>

                    <button
                        type="button"
                        aria-pressed={selectedColumn === 'TODAS'}
                        onClick={() => setSelectedColumn('TODAS')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                            selectedColumn === 'TODAS'
                                ? 'audit-btn-primary'
                                : 'bg-navy-950 text-slate-300 hover:text-slate-100 border border-navy-800'
                        }`}
                    >
                        Todas
                    </button>

                    {topQuickColumns.map((col) => {
                        const count = columnStats.find(([c]) => c === col)?.[1] || 0;
                        const isSelected = selectedColumn.toLowerCase() === col.toLowerCase();
                        return (
                            <button
                                key={col}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => handleSelectColumnFilter(col)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                    isSelected
                                        ? 'audit-btn-primary'
                                        : 'bg-navy-950 text-slate-300 hover:text-slate-100 border border-navy-800 hover:border-cyan-500/40'
                                }`}
                            >
                                <span>{col}</span>
                                <span className={`text-xs px-1 rounded font-sans ${isSelected ? 'bg-black/15 text-inherit' : 'bg-navy-850 text-slate-400'}`}>
                                    {count}
                                </span>
                            </button>
                        );
                    })}

                    {columnStats.length > topQuickColumns.length && (
                        <select
                            aria-label="Filtrar por otra columna"
                            value={topQuickColumns.includes(selectedColumn) || selectedColumn === 'TODAS' ? '' : selectedColumn}
                            onChange={(e) => setSelectedColumn(e.target.value || 'TODAS')}
                            className="bg-navy-950 border border-navy-800 text-slate-200 text-xs rounded-lg px-2.5 py-1 font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500 shrink-0"
                        >
                            <option value="">Otras ({columnStats.length - topQuickColumns.length})...</option>
                            {columnStats
                                .filter(([col]) => !topQuickColumns.includes(col))
                                .map(([col, count]) => (
                                    <option key={col} value={col}>
                                        {col} ({count})
                                    </option>
                                ))}
                        </select>
                    )}

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-rose-800 dark:text-rose-300 bg-rose-500/15 border border-rose-500/35 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                            <X size={12} aria-hidden="true" />
                            <span>Limpiar</span>
                        </button>
                    )}
                </div>
            </div>

            <div className="flex-1 lg:overflow-y-auto p-4 sm:p-6 space-y-4 scrollbar-thin">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>
                        Mostrando <strong className="text-slate-100">{filteredReglas.length}</strong> de {reglas.length} reglas
                        {selectedColumn !== 'TODAS' && (
                            <span className="ml-1.5 text-cyan-800 dark:text-cyan-300 font-semibold">
                                · columna <code className="bg-navy-900 px-1.5 py-0.5 rounded border border-cyan-600/30 font-mono">{selectedColumn}</code>
                            </span>
                        )}
                    </span>
                </div>

                {filteredReglas.length === 0 ? (
                    <AuditCard className="p-10 text-center max-w-md mx-auto space-y-3 border-dashed">
                        <AlertCircle size={32} className="mx-auto text-slate-400" aria-hidden="true" />
                        <h3 className="text-sm font-bold text-slate-100">Sin coincidencias</h3>
                        <p className="text-xs text-slate-400">No hay reglas para los filtros activos.</p>
                        <AuditButton variant="outline" size="sm" onClick={handleResetFilters}>
                            Restablecer filtros
                        </AuditButton>
                    </AuditCard>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredReglas.map((regla) => {
                            const isCelda = regla.tipo_mapeo?.toLowerCase().includes('celda');
                            return (
                                <article
                                    key={regla.code}
                                    className="group bg-navy-900 border border-navy-800 hover:border-cyan-500/50 rounded-xl p-4 transition-colors flex flex-col justify-between gap-3"
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <SeverityBadge severity={regla.severity} />
                                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-navy-950 text-slate-300 border border-navy-800">
                                                    {isCelda ? 'Celdas' : 'Estructuras'}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Copiar código ${regla.code}`}
                                                onClick={(e) => handleCopyCode(regla.code, e)}
                                                className="text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-400 p-1.5 rounded-lg hover:bg-navy-950 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                                            >
                                                {copiedCode === regla.code ? (
                                                    <Check size={14} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                                ) : (
                                                    <Copy size={14} aria-hidden="true" />
                                                )}
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setSelectedRule(regla)}
                                            className="w-full text-left space-y-1.5 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                                        >
                                            <div className="font-mono text-xs font-bold text-cyan-800 dark:text-cyan-300 break-all">
                                                {regla.code}
                                            </div>
                                            <h3 className="text-sm font-bold text-slate-100 line-clamp-2 leading-snug">
                                                {regla.category_name}
                                            </h3>
                                            <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                                                {regla.description || 'Validación geomecánica.'}
                                            </p>
                                        </button>
                                    </div>

                                    <div className="space-y-2.5">
                                        {regla.technical_formula && (
                                            <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 font-mono text-xs text-amber-900 dark:text-amber-200 truncate">
                                                {regla.technical_formula}
                                            </div>
                                        )}

                                        <div className="flex flex-wrap gap-1 items-center">
                                            {(regla.columns || []).slice(0, 4).map((col) => (
                                                <button
                                                    key={col}
                                                    type="button"
                                                    onClick={() => handleSelectColumnFilter(col)}
                                                    className="font-mono text-xs px-2 py-0.5 rounded bg-navy-950 text-slate-300 hover:text-cyan-800 dark:hover:text-cyan-300 border border-navy-800 hover:border-cyan-500/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                                                >
                                                    {col}
                                                </button>
                                            ))}
                                            {(regla.columns || []).length > 4 && (
                                                <span className="text-xs text-slate-400 px-1 font-mono">
                                                    +{(regla.columns || []).length - 4}
                                                </span>
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setSelectedRule(regla)}
                                            className="w-full pt-2 border-t border-navy-800 flex items-center justify-between text-xs text-cyan-800 dark:text-cyan-300 font-bold cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                                        >
                                            <span>Ver detalle y ejemplos</span>
                                            <ArrowRight size={13} aria-hidden="true" />
                                        </button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>

            <AuditModal
                isOpen={Boolean(selectedRule)}
                onClose={() => setSelectedRule(null)}
                title={selectedRule?.code || ''}
                subtitle={selectedRule?.category_name}
                maxWidthClass="max-w-2xl"
                footer={
                    <div className="w-full flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-400">
                            <kbd className="px-1.5 py-0.5 bg-navy-950 border border-navy-800 rounded text-slate-200 font-mono">Esc</kbd> para cerrar
                        </span>
                        <AuditButton variant="primary" size="sm" onClick={() => setSelectedRule(null)}>
                            Cerrar
                        </AuditButton>
                    </div>
                }
            >
                {selectedRule && (
                    <div className="space-y-4 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <SeverityBadge severity={selectedRule.severity} />
                            <span className="font-bold px-2 py-0.5 rounded bg-navy-900 text-slate-200 border border-navy-800">
                                {selectedRule.tipo_mapeo}
                            </span>
                            <span className="font-mono text-slate-400">Cat: {selectedRule.category_code}</span>
                            <button
                                type="button"
                                onClick={() => handleCopyCode(selectedRule.code)}
                                className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-navy-900 border border-navy-800 text-slate-200 hover:border-cyan-500/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                            >
                                {copiedCode === selectedRule.code ? (
                                    <>
                                        <Check size={12} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                        <span>Copiado</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy size={12} aria-hidden="true" />
                                        <span>Copiar código</span>
                                    </>
                                )}
                            </button>
                        </div>

                        <div className="space-y-1.5">
                            <h4 className="font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                <ShieldCheck size={14} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                                <span>Descripción</span>
                            </h4>
                            <p className="p-3.5 bg-navy-900 border border-navy-800 rounded-xl leading-relaxed text-slate-100">
                                {selectedRule.description || selectedRule.category_name}
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <h4 className="font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                <Tag size={14} className="text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                                <span>Columnas involucradas</span>
                            </h4>
                            <div className="flex flex-wrap gap-1.5">
                                {(selectedRule.columns || []).map((col) => (
                                    <span key={col} className="font-mono px-2.5 py-1 rounded-lg bg-navy-900 border border-navy-800 text-cyan-800 dark:text-cyan-300 font-bold">
                                        {col}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {selectedRule.technical_formula && (
                            <div className="space-y-1.5">
                                <h4 className="font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                    <Compass size={14} className="text-amber-700 dark:text-amber-400" aria-hidden="true" />
                                    <span>Condición técnica</span>
                                </h4>
                                <div className="p-3 bg-amber-500/10 border border-amber-500/35 rounded-xl font-mono text-amber-900 dark:text-amber-200 overflow-x-auto">
                                    {selectedRule.technical_formula}
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/35 rounded-xl space-y-1.5">
                                <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-bold">
                                    <CheckCircle2 size={14} aria-hidden="true" />
                                    <span>Caso válido</span>
                                </div>
                                <pre className="text-xs text-slate-100 leading-relaxed font-mono whitespace-pre-wrap">
                                    {selectedRule.example_ok || 'Valores dentro de tolerancia.'}
                                </pre>
                            </div>
                            <div className="p-3.5 bg-rose-500/10 border border-rose-500/35 rounded-xl space-y-1.5">
                                <div className="flex items-center gap-1.5 text-rose-800 dark:text-rose-300 font-bold">
                                    <XCircle size={14} aria-hidden="true" />
                                    <span>Caso con incidencia</span>
                                </div>
                                <pre className="text-xs text-slate-100 leading-relaxed font-mono whitespace-pre-wrap">
                                    {selectedRule.example_error || 'Valor fuera de tolerancia.'}
                                </pre>
                            </div>
                        </div>

                        {selectedRule.message_template && (
                            <div className="space-y-1.5">
                                <h4 className="font-bold uppercase tracking-wider text-slate-400">Mensaje en reporte</h4>
                                <div className="p-3 bg-navy-900 border border-navy-800 rounded-xl font-mono text-slate-200">
                                    "{selectedRule.message_template}"
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </AuditModal>
        </div>
    );
}
