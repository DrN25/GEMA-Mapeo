import React from 'react';
import { Download, Loader2, PlusCircle, X } from 'lucide-react';
import { AuditButton, AuditCard } from './AuditPrimitives';
import { AuditCampaignChips } from './AuditCampaignChips';

interface AuditActiveBarProps {
    icon: React.ReactNode;
    title: string;
    fileName: string;
    badge?: string;
    years: string[];
    selectedYears: string[];
    onYearsChange: (years: string[]) => void;
    onClose: () => void;
    onNewAudit: () => void;
    onExportExcel: () => void;
    excelReady: boolean;
    isExporting?: boolean;
}

/**
 * Cabecera de revisión activa unificada:
 * Estructura de Mapeo + diseño estandarizado de Logueo.
 * Únicamente 3 acciones: Cerrar revisión, Nueva revisión (abre modal sin limpiar el dashboard)
 * y Reporte Excel, junto con el selector de campañas.
 */
export function AuditActiveBar({
    icon,
    title,
    fileName,
    badge,
    years,
    selectedYears,
    onYearsChange,
    onClose,
    onNewAudit,
    onExportExcel,
    excelReady,
    isExporting = false,
}: AuditActiveBarProps) {
    return (
        <AuditCard accent className="p-3.5 sm:p-4 flex flex-col gap-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 audit-accent-icon-box rounded-xl shrink-0">
                        {icon}
                    </div>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-100">
                                {title}
                            </h2>
                            {badge && (
                                <span className="px-2 py-0.5 rounded-md text-xs font-bold uppercase audit-accent-chip">
                                    {badge}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 truncate" title={fileName}>
                            Planilla activa: <span className="font-bold text-slate-100">{fileName}</span>
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 lg:justify-end">
                    <AuditButton variant="secondary" onClick={onClose}>
                        <X size={14} aria-hidden="true" />
                        <span>Cerrar revisión</span>
                    </AuditButton>

                    <AuditButton variant="outline" onClick={onNewAudit}>
                        <PlusCircle size={14} aria-hidden="true" />
                        <span>Nueva revisión</span>
                    </AuditButton>

                    <AuditButton
                        variant="primary"
                        disabled={!excelReady || isExporting}
                        onClick={onExportExcel}
                        title={!excelReady ? 'El reporte Excel se está generando en el servidor' : 'Descargar reporte Excel'}
                    >
                        {!excelReady || isExporting ? (
                            <>
                                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                                <span>{isExporting ? 'Descargando...' : 'Generando...'}</span>
                            </>
                        ) : (
                            <>
                                <Download size={14} aria-hidden="true" />
                                <span>Reporte Excel</span>
                            </>
                        )}
                    </AuditButton>
                </div>
            </div>

            {years.length > 0 && (
                <div className="pt-2 border-t border-navy-800 flex items-center overflow-x-auto scrollbar-thin">
                    <AuditCampaignChips
                        years={years}
                        selectedYears={selectedYears}
                        onChange={onYearsChange}
                        compact
                        label="Campañas"
                    />
                </div>
            )}
        </AuditCard>
    );
}
