import { BookOpen, GitCompare } from 'lucide-react';
import { AuditHistoryStrip } from '../ui/AuditHistoryStrip';
import { AuditButton } from '../ui/AuditPrimitives';

export interface AuditHistoryItem {
    audit_id: string;
    fecha: string;
    archivo: string;
    proyecto?: string;
    total_filas: number;
    total_vacios: number;
    total_advertencias: number;
    total_alertas: number;
}

interface AuditHistoryProps {
    history: AuditHistoryItem[];
    selectedAuditId: string;
    onSelectAudit: (auditId: string) => void;
    onOpenCompare: () => void;
    onOpenRules?: () => void;
}

export default function AuditHistory({
    history,
    selectedAuditId,
    onSelectAudit,
    onOpenCompare,
    onOpenRules,
}: AuditHistoryProps) {
    return (
        <AuditHistoryStrip
            title="Historial de Revisiones de Ventanas"
            selectedAuditId={selectedAuditId}
            onSelect={onSelectAudit}
            emptyText="No hay revisiones de ventanas registradas todavía."
            items={history.map((a) => ({
                audit_id: a.audit_id,
                archivo: a.archivo,
                fecha: a.fecha,
                badge: (a.proyecto || 'ferrobamba').toUpperCase(),
                totalRegistros: a.total_filas,
                totalAlertas: a.total_alertas,
            }))}
            actions={
                <>
                    {onOpenRules && (
                        <AuditButton variant="outline" size="sm" onClick={onOpenRules}>
                            <BookOpen size={13} aria-hidden="true" />
                            <span>Catálogo de reglas</span>
                        </AuditButton>
                    )}
                    {history.length >= 2 && (
                        <AuditButton variant="secondary" size="sm" onClick={onOpenCompare}>
                            <GitCompare size={13} aria-hidden="true" />
                            <span>Comparar (A vs B)</span>
                        </AuditButton>
                    )}
                </>
            }
        />
    );
}
