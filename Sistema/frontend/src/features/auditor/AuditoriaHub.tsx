import { useState, useEffect } from 'react';
import { Layers, Activity, ShieldCheck, BookOpen } from 'lucide-react';
import BulkAuditor from './BulkAuditor';
import PltBulkAuditor from './PltBulkAuditor';
import ReglasCatalogoView from './components/ReglasCatalogoView';
import { readAuditStorage, writeAuditStorage } from './hooks/useAuditStorage';
import { AuditThemeProvider } from './ui/AuditThemeContext';
import './ui/auditTheme.css';

interface AuditoriaHubProps {
    apiBase: string;
}

type AuditMode = 'mapeo' | 'plt' | 'reglas';

const TABS: Array<{ id: AuditMode; label: string; shortLabel: string; badge?: string; icon: typeof Layers }> = [
    { id: 'mapeo', label: 'Mapeo Geomecánico (Ventanas)', shortLabel: 'Ventanas', icon: Layers },
    { id: 'plt', label: 'Ensayos PLT Irregulares', shortLabel: 'PLT Irregulares', badge: 'QA/QC', icon: Activity },
    { id: 'reglas', label: 'Catálogo de Reglas', shortLabel: 'Reglas', badge: 'SSOT', icon: BookOpen },
];

export default function AuditoriaHub({ apiBase }: AuditoriaHubProps) {
    const [auditMode, setAuditMode] = useState<AuditMode>(() => {
        const saved = readAuditStorage('gema_active_audit_mode');
        return saved === 'mapeo' || saved === 'plt' || saved === 'reglas' ? saved : 'mapeo';
    });

    useEffect(() => {
        writeAuditStorage('gema_active_audit_mode', auditMode);
    }, [auditMode]);

    return (
        <AuditThemeProvider theme="mapeo">
        <div data-audit-theme="mapeo" className="audit-scope flex-1 flex flex-col min-w-0 bg-navy-950 overflow-hidden font-sans">
            {/* Barra de selector superior responsiva y accesible */}
            <div className="glass-panel border-b border-navy-800 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0 max-w-full">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0">
                        Revisión:
                    </span>
                    <div
                        role="tablist"
                        aria-label="Módulos de revisión Excel"
                        className="inline-flex flex-wrap sm:flex-nowrap p-1 bg-navy-900 rounded-xl border border-navy-800 gap-1 max-w-full overflow-x-auto scrollbar-none"
                    >
                        {TABS.map(({ id, label, shortLabel, badge, icon: Icon }) => {
                            const active = auditMode === id;
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setAuditMode(id)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                        active
                                            ? 'audit-btn-primary shadow-sm'
                                            : 'text-slate-300 hover:text-slate-100 hover:bg-navy-850'
                                    }`}
                                >
                                    <Icon size={14} aria-hidden="true" />
                                    <span className="hidden md:inline">{label}</span>
                                    <span className="md:hidden">{shortLabel}</span>
                                    {badge && (
                                        <span
                                            className={`text-xs font-bold uppercase px-1.5 py-0.5 rounded ${
                                                active
                                                    ? 'bg-black/25 text-white dark:bg-black/20 dark:text-[#020617]'
                                                    : 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-600/25'
                                            }`}
                                        >
                                            {badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 font-semibold shrink-0">
                    <ShieldCheck size={14} className="audit-accent-text" aria-hidden="true" />
                    <span>Control de Calidad Geotécnica SSOT</span>
                </div>
            </div>

            {/* Contenedor del panel activo (vista completa reactivada en Ventanas) */}
            <div className={`flex-1 flex flex-col min-w-0 ${auditMode === 'reglas' ? 'overflow-hidden min-h-0' : 'overflow-y-auto'}`}>
                {auditMode === 'mapeo' ? (
                    <BulkAuditor apiBase={apiBase} onNavigateToRules={() => setAuditMode('reglas')} variant="full" />
                ) : auditMode === 'plt' ? (
                    <PltBulkAuditor apiBase={apiBase} onNavigateToRules={() => setAuditMode('reglas')} />
                ) : (
                    <ReglasCatalogoView apiBase={apiBase} onBackToAudit={() => setAuditMode('mapeo')} />
                )}
            </div>
        </div>
        </AuditThemeProvider>
    );
}
