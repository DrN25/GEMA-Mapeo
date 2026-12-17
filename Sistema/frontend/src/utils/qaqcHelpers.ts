export type QaqcSeverityFilter = 'ALL' | 'CRITICA' | 'ADVERTENCIA' | 'VACIO';

export const normalizeSeverityKey = (rawType?: string): Exclude<QaqcSeverityFilter, 'ALL'> => {
  const upper = (rawType || '').toUpperCase();
  if (upper === 'CRITICA' || upper === 'CRITICAL' || upper === 'ALERTA') return 'CRITICA';
  if (upper === 'ADVERTENCIA' || upper === 'WARNING') return 'ADVERTENCIA';
  return 'VACIO';
};
