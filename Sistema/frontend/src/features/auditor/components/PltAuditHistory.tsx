import { BookOpen } from 'lucide-react';
import { AuditHistoryStrip } from '../ui/AuditHistoryStrip';
import { AuditButton } from '../ui/AuditPrimitives';

export interface PltAuditHistoryItem {
    id: string;
    fecha: string;
    archivo: string;
    proyecto?: string;
    total_registros: number;
    total_vacios: number;
    total_advertencias: number;
    total_alertas: number;
}

interface PltAuditHistoryProps {
    history: PltAuditHistoryItem[];
    selectedAuditId: string;
    onSelectAudit: (auditId: string) => void;
    onOpenRules?: () => void;
}

export default function PltAuditHistory({
    history,
    selectedAuditId,
    onSelectAudit,
    onOpenRules,
}: PltAuditHistoryProps) {
    return (
        <AuditHistoryStrip
            title="Historial de Revisiones PLT Irregulares"
            selectedAuditId={selectedAuditId}
            onSelect={onSelectAudit}
            emptyText="No hay revisiones PLT registradas todavía."
            items={history.map((a) => ({
                audit_id: a.id,
                archivo: a.archivo,
                fecha: a.fecha,
                badge: (a.proyecto || 'ferrobamba').toUpperCase(),
                totalRegistros: a.total_registros,
                totalAlertas: a.total_alertas,
            }))}
            actions={
                onOpenRules ? (
                    <AuditButton variant="outline" size="sm" onClick={onOpenRules}>
                        <BookOpen size={13} aria-hidden="true" />
                        <span>Catálogo de reglas</span>
                    </AuditButton>
                ) : undefined
            }
        />
    );
}
