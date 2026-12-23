import type { AuditErrorKind } from './components/AuditErrorCard';

export const DEFAULT_MAX_UPLOAD_MB = 95;

export function validateExcelFile(
    file: File,
    allowedExtensions: string[] = ['.xlsx', '.xlsm', '.xls'],
    maxMb: number = DEFAULT_MAX_UPLOAD_MB,
): string | null {
    const name = (file.name || '').toLowerCase();
    const okExt = allowedExtensions.some((ext) => name.endsWith(ext.toLowerCase()));
    if (!okExt) {
        return `Formato no soportado (${file.name}). Solo se aceptan archivos ${allowedExtensions.join(', ')}.`;
    }
    if (!file.size || file.size <= 0) {
        return `El archivo "${file.name}" está vacío (0 bytes). Verifica que esté guardado correctamente.`;
    }
    const maxBytes = maxMb * 1024 * 1024;
    if (file.size > maxBytes) {
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
        return `El archivo "${file.name}" pesa ${sizeMb} MB y supera el límite recomendado de ${maxMb} MB.`;
    }
    return null;
}

export function classifyHttpError(status: number): AuditErrorKind {
    if (status === 401 || status === 403) return 'auth';
    if (status === 404) return 'not_found';
    if (status === 400 || status === 413 || status === 415 || status === 422) return 'bad_file';
    if (status === 0 || status === 502 || status === 503 || status === 504 || status === 524) return 'network';
    return 'processing';
}

export function formatHttpErrorMessage(status: number, rawBody: string, fallback?: string): string {
    if (status === 413) {
        return 'El archivo supera el límite de tamaño permitido por el servidor o proxy (máx. ~100 MB).';
    }
    if (status === 504 || status === 524) {
        return 'Tiempo de espera agotado al procesar el archivo en el servidor. Intenta nuevamente.';
    }
    if (status === 401 || status === 403) {
        return 'Tu sesión expiró o no tienes permisos para esta acción. Inicia sesión nuevamente.';
    }
    if (rawBody) {
        try {
            const parsed = JSON.parse(rawBody);
            if (typeof parsed?.detail === 'string' && parsed.detail.trim()) return parsed.detail.trim();
            if (typeof parsed?.message === 'string' && parsed.message.trim()) return parsed.message.trim();
        } catch {
            const clean = rawBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            if (clean && clean.length < 240) return clean;
        }
    }
    return fallback || `Error del servidor (HTTP ${status}).`;
}

export interface UploadResponse {
    ok: boolean;
    status: number;
    data: any;
    errorKind?: AuditErrorKind;
    errorMessage?: string;
}

export function uploadFormDataWithProgress(
    url: string,
    formData: FormData,
    options: {
        headers?: Record<string, string>;
        onProgress?: (percent: number) => void;
    } = {},
): Promise<UploadResponse> {
    return new Promise((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);

        if (options.headers) {
            for (const [k, v] of Object.entries(options.headers)) {
                if (v !== undefined && v !== null) {
                    xhr.setRequestHeader(k, v);
                }
            }
        }

        if (xhr.upload && options.onProgress) {
            xhr.upload.onprogress = (ev) => {
                if (ev.lengthComputable && ev.total > 0) {
                    const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
                    options.onProgress?.(pct);
                }
            };
        }

        xhr.onload = () => {
            const status = xhr.status;
            const text = xhr.responseText || '';
            if (status >= 200 && status < 300) {
                let parsed: any = null;
                try {
                    parsed = text ? JSON.parse(text) : {};
                } catch {
                    parsed = {};
                }
                resolve({ ok: true, status, data: parsed });
            } else {
                resolve({
                    ok: false,
                    status,
                    data: null,
                    errorKind: classifyHttpError(status),
                    errorMessage: formatHttpErrorMessage(status, text),
                });
            }
        };

        xhr.onerror = () => {
            resolve({
                ok: false,
                status: 0,
                data: null,
                errorKind: 'network',
                errorMessage: 'No se pudo conectar con el servidor. Verifica tu conexión o el estado del servicio.',
            });
        };

        xhr.ontimeout = () => {
            resolve({
                ok: false,
                status: 504,
                data: null,
                errorKind: 'network',
                errorMessage: 'Tiempo de espera agotado al subir el archivo. Intenta nuevamente.',
            });
        };

        xhr.send(formData);
    });
}
