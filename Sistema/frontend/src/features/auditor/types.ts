/** Tipos compartidos del módulo de Revisión Excel (Logueo y Mapeo). */
export type AuditLifecycleStatus = 'idle' | 'uploading' | 'processing' | 'loaded' | 'error';

export type AuditSeverity = 'ALERTA' | 'ADVERTENCIA' | 'VACIO' | 'SIN_INFORMACION';

export interface UnifiedAuditHistoryItem {
    audit_id: string;
    archivo: string;
    fecha: string;
    badge?: string;
    subtitle?: string;
    totalRegistros?: number;
    totalAlertas?: number;
    totalAdvertencias?: number;
    totalVacios?: number;
    saludPct?: number;
    proyecto?: string;
}

export interface AuditRecord {
    [key: string]: unknown;
}
