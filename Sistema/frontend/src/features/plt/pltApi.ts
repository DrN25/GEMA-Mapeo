import { getAuthHeaders } from '../../utils/apiClient';

export interface PltSeriesItem {
  etiqueta: string;
  ensayos: number;
}

export interface PltCampaignBucket {
  etiqueta: string;
  ensayos: number;
  series: PltSeriesItem[];
}

export interface PltLithoBucket {
  etiqueta: string;
  ensayos: number;
  m_count: number;
  ucs_prom: number | null;
  is50_prom: number | null;
  series: PltSeriesItem[];
}

export interface PltIsrmBucket {
  indice: string;
  denominacion: string;
  ensayos: number;
}

export interface PltCatalogCampana {
  id: number;
  nombre: string;
  anio: string;
}

export interface PltZonaBucket {
  etiqueta: string;
  ensayos: number;
  filtro_sector: string;
}

export interface PltUnidadBucket {
  grupo: string;
  ensayos: number;
  pct: number;
  lito_top?: string | null;
  ucs_prom?: number | null;
}

export interface PltResumenData {
  total_ensayos: number;
  vinculados_ventana: number;
  tipo_rotura: {
    M: number;
    E: number;
    C: number;
    'M-E'?: number;
    'E-M'?: number;
    sin_clasificar: number;
  };
  validez: {
    ambos: number;
    longitud: number;
    ancho: number;
    pct_ambos: number;
  };
  metricas_tipo_m: {
    count: number;
    is50_prom: number | null;
    is50_min?: number | null;
    is50_max?: number | null;
    ucs_prom: number | null;
    ucs_mediana: number | null;
    ucs_cv: number | null;
    ucs_min: number | null;
    ucs_max: number | null;
    factor_k_prom: number | null;
  };
  geometria?: {
    w_prom: number | null;
    w_min: number | null;
    w_max: number | null;
    d_prom: number | null;
    d_min: number | null;
    d_max: number | null;
  };
  isrm_predominante?: {
    indice: string;
    denominacion: string;
    ensayos: number;
    pct: number;
  } | null;
  unidad_predominante?: PltUnidadBucket | null;
  por_unidad?: PltUnidadBucket[];
  cobertura: {
    ventanas?: number;
    sectores: number;
    zonas: number;
    litologias: number;
    campanas: number;
  };
  por_isrm: PltIsrmBucket[];
  por_campana: PltCampaignBucket[];
  por_zona?: PltZonaBucket[];
  por_litologia: PltLithoBucket[];
  recientes: Record<string, any>[];
  catalogs: {
    campanas: PltCatalogCampana[];
    litologias: string[];
    proyectos: string[];
  };
}

export interface PltSearchParams {
  page: number;
  page_size: number;
  celda?: string;
  q?: string;
  proyecto?: string;
  campana?: string;
  sector?: string;
  lito1?: string;
  tipo_litologico?: string;
  tipo_fractura?: string;
  direccion?: string;
  isrm?: string;
  ucs_min?: string;
  ucs_max?: string;
  is50_min?: string;
  is50_max?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
  solo_validos?: boolean;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
}

export interface PltSearchKpis {
  total_filtered: number;
  tipo_m_count: number;
  geom_valid_count: number;
  is50_avg_m: number | null;
  ucs_avg_m: number | null;
  zonas_count: number;
}

export interface PltSearchResponse {
  items: Record<string, any>[];
  page: number;
  page_size: number;
  total_filtered: number;
  total_pages: number;
  total_global: number;
  kpis: PltSearchKpis;
}

export const LITHOLOGY_UNIT_PALETTE: Record<string, { label: string; bar: string; hex: string }> = {
  INTRUSIVOS: { label: 'Intrusivos', bar: 'bg-rose-500 dark:bg-rose-400', hex: '#f43f5e' },
  SEDIMENTARIAS: { label: 'Sedimentarias', bar: 'bg-sky-500 dark:bg-sky-400', hex: '#0ea5e9' },
  METAMORFICAS: { label: 'Metamórficas', bar: 'bg-lime-600 dark:bg-lime-400', hex: '#84cc16' },
  BRECHAS: { label: 'Brechas', bar: 'bg-amber-500 dark:bg-amber-400', hex: '#f59e0b' },
  ENDOSKARN: { label: 'Endoskarn', bar: 'bg-purple-600 dark:bg-purple-400', hex: '#9333ea' },
};

// Paleta ISRM alineada al estándar cromático de Logueo LGG (R0/R1 rojo, R2 naranja, R3 ámbar, R4 lima, R5/R6 esmeralda)
export const ISRM_PALETTE: Record<string, { bar: string; hex: string; badge: string; surface: string; tone: 'danger' | 'orange' | 'amber' | 'lime' | 'emerald' | 'neutral' }> = {
  Suelo: {
    bar: 'bg-slate-500',
    hex: '#64748b',
    badge: 'bg-slate-600 text-white border-slate-500 shadow-xs',
    surface: 'plt-computed-neutral',
    tone: 'neutral',
  },
  R0: {
    bar: 'bg-red-600',
    hex: '#ef4444',
    badge: 'bg-red-600 text-white border-red-500 shadow-xs',
    surface: 'plt-computed-red',
    tone: 'danger',
  },
  R1: {
    bar: 'bg-red-500',
    hex: '#f87171',
    badge: 'bg-red-600 text-white border-red-500 shadow-xs',
    surface: 'plt-computed-red',
    tone: 'danger',
  },
  R2: {
    bar: 'bg-orange-500',
    hex: '#fb923c',
    badge: 'bg-orange-700 text-white border-orange-500 shadow-xs',
    surface: 'plt-computed-orange',
    tone: 'orange',
  },
  R3: {
    bar: 'bg-amber-500',
    hex: '#f59e0b',
    badge: 'bg-amber-700 text-white border-amber-500 shadow-xs',
    surface: 'plt-computed-amber',
    tone: 'amber',
  },
  R4: {
    bar: 'bg-lime-500',
    hex: '#84cc16',
    badge: 'bg-lime-700 text-white border-lime-500 shadow-xs',
    surface: 'plt-computed-lime',
    tone: 'lime',
  },
  R5: {
    bar: 'bg-emerald-500',
    hex: '#10b981',
    badge: 'bg-emerald-700 text-white border-emerald-500 shadow-xs',
    surface: 'plt-computed-emerald',
    tone: 'emerald',
  },
  R6: {
    bar: 'bg-emerald-700',
    hex: '#059669',
    badge: 'bg-emerald-800 text-white border-emerald-600 shadow-xs',
    surface: 'plt-computed-emerald',
    tone: 'emerald',
  },
  'Sin clase': {
    bar: 'bg-slate-500',
    hex: '#64748b',
    badge: 'plt-computed-neutral',
    surface: 'plt-computed-neutral',
    tone: 'neutral',
  },
};

function buildQuery(params: Record<string, any>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '' || v === false) return;
    sp.set(k, String(v));
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchPltResumen(
  apiBase: string,
  filters: { proyecto?: string; campana?: string; lito1?: string },
  signal?: AbortSignal
): Promise<PltResumenData> {
  const qs = buildQuery(filters);
  const res = await fetch(`${apiBase}/api/ensayos-plt/resumen${qs}`, {
    headers: getAuthHeaders(),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Error ${res.status} al cargar resumen PLT`);
  }
  return res.json();
}

export async function fetchPltSearch(
  apiBase: string,
  params: PltSearchParams,
  signal?: AbortSignal
): Promise<PltSearchResponse> {
  const qs = buildQuery(params);
  const res = await fetch(`${apiBase}/api/ensayos-plt/search${qs}`, {
    headers: getAuthHeaders(),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Error ${res.status} al buscar ensayos PLT`);
  }
  return res.json();
}

function extractFilenameFromDisposition(res: Response, fallback: string): string {
  const disp = res.headers.get('Content-Disposition') || res.headers.get('content-disposition') || '';
  const utf8Match = disp.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = disp.match(/filename="?([^";\n]+)"?/i);
  return plainMatch?.[1]?.trim() || fallback;
}

function triggerXlsxDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadPltFilteredExcel(
  apiBase: string,
  params: Omit<PltSearchParams, 'page' | 'page_size'>
): Promise<void> {
  const qs = buildQuery(params);
  const res = await fetch(`${apiBase}/api/ensayos-plt/export${qs}`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Error ${res.status} al exportar Excel PLT`);
  }
  const blob = await res.blob();
  const projLow = (params.proyecto || '').toLowerCase();
  const fallback = projLow.includes('chalco')
    ? 'GT_CHB_PLT_IRREGULAR.xlsx'
    : projLow.includes('ferro')
    ? 'GT_FBB_PLT_IRREGULAR.xlsx'
    : 'GT_PLT_IRREGULAR.xlsx';
  triggerXlsxDownload(blob, extractFilenameFromDisposition(res, fallback));
}

export async function exportPltRowsFromTemplate(
  apiBase: string,
  payload: {
    items: Record<string, any>[];
    proyecto?: string | null;
    celda?: string | null;
  },
  fallbackFilename?: string
): Promise<void> {
  const res = await fetch(`${apiBase}/api/ensayos-plt/exportar-template`, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    throw new Error(errJson?.detail || `Error ${res.status} al exportar plantilla PLT`);
  }
  const blob = await res.blob();
  const projLow = (payload.proyecto || '').toLowerCase();
  const prefix = projLow.includes('chalco') ? 'GT_CHB_PLT_IRREGULAR' : projLow.includes('ferro') ? 'GT_FBB_PLT_IRREGULAR' : 'GT_PLT_IRREGULAR';
  const defaultName = fallbackFilename || `${prefix}.xlsx`;
  triggerXlsxDownload(blob, extractFilenameFromDisposition(res, defaultName));
}

export interface PltPickerItem {
  codigo: string;
  proyecto: string | null;
  sector: string | null;
  nivel: string | null;
  lito1?: string | null;
  lito2?: string | null;
  lito3?: string | null;
}

export async function fetchVentanasPicker(
  apiBase: string,
  signal?: AbortSignal
): Promise<PltPickerItem[]> {
  const res = await fetch(`${apiBase}/api/ventanas/picker`, {
    headers: getAuthHeaders(),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Error ${res.status} al cargar lista de ventanas`);
  }
  return res.json();
}
