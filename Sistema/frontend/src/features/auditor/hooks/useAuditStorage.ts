import { useEffect, useState } from 'react';

/** Lectura segura de localStorage (tolera modo privado o cuotas llenas). */
export function readAuditStorage(key: string, fallback = ''): string {
    try {
        return localStorage.getItem(key) ?? fallback;
    } catch {
        return fallback;
    }
}

export function writeAuditStorage(key: string, value: string | null): void {
    try {
        if (value === null || value === '') {
            localStorage.removeItem(key);
        } else {
            localStorage.setItem(key, value);
        }
    } catch {
        // Ignorar errores de cuota/privacidad sin romper la UI.
    }
}

/** Retrasa la propagación de un valor (ej. texto de búsqueda). */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
    const [debounced, setDebounced] = useState<T>(value);
    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(value), delayMs);
        return () => window.clearTimeout(timer);
    }, [value, delayMs]);
    return debounced;
}
