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
  q?: string;
  proyecto?: string;
  campana?: string;
  sector?: string;
  lito1?: string;
  tipo_litologico?: string;
  tipo_fractura?: string;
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

export const ISRM_PALETTE: Record<string, { bar: string; hex: string; badge: string }> = {
  Suelo: { bar: 'bg-slate-400', hex: '#94a3b8', badge: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30' },
  R0: { bar: 'bg-rose-500', hex: '#f43f5e', badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
  R1: { bar: 'bg-orange-500', hex: '#f97316', badge: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30' },
  R2: { bar: 'bg-amber-500', hex: '#f59e0b', badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  R3: { bar: 'bg-yellow-500', hex: '#eab308', badge: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30' },
  R4: { bar: 'bg-emerald-500', hex: '#10b981', badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  R5: { bar: 'bg-cyan-500', hex: '#06b6d4', badge: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30' },
  R6: { bar: 'bg-indigo-500', hex: '#6366f1', badge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30' },
  'Sin clase': { bar: 'bg-slate-500', hex: '#64748b', badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' },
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
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'plt_ensayos_irregulares.xlsx';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
