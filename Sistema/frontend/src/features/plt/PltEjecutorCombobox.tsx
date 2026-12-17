import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus, UserCheck } from 'lucide-react';
import { getAuthHeaders } from '../../utils/apiClient';

interface PltEjecutorComboboxProps {
  id: string;
  value: string;
  ariaLabel?: string;
  placeholder?: string;
  suggestions?: string[];
  apiBase?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

/**
 * Selector editable de responsable de ejecución conectado a dbo.Geotecnicos (idéntico al campo Geólogo de Logueo LGG).
 * Carga los geotécnicos activos desde /api/filtros/opciones, admite filtrado en vivo y creación vía POST /api/geotecnicos.
 */
export default function PltEjecutorCombobox({
  id,
  value,
  ariaLabel = 'Ejecutado por',
  placeholder = 'Iniciales (ej. JCH)...',
  suggestions = [],
  apiBase = '',
  disabled = false,
  onChange,
}: PltEjecutorComboboxProps) {
  const [open, setOpen] = useState(false);
  const [catalogOptions, setCatalogOptions] = useState<string[]>([]);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
    openUp: boolean;
  }>({ top: 0, left: 0, width: 220, maxHeight: 224, openUp: false });

  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const cleanBase = apiBase ? apiBase.replace(/\/+$/, '') : '';

  useEffect(() => {
    if (typeof fetch !== 'function') return;
    const controller = new AbortController();
    fetch(`${cleanBase}/api/filtros/opciones`, {
      headers: getAuthHeaders(),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const rawList: unknown[] = Array.isArray(data.mapeadores)
          ? data.mapeadores.map((m: any) => (typeof m === 'string' ? m : m?.nombre ?? m?.codigo ?? ''))
          : Array.isArray(data.geotecnicos)
          ? data.geotecnicos
          : [];
        setCatalogOptions(
          rawList
            .map((g) => String(g ?? '').trim().toUpperCase())
            .filter((g) => g && g !== '-1' && !/^\d+$/.test(g))
        );
      })
      .catch(() => {
        // Fallback silencioso a sugerencias locales del lote
      });
    return () => controller.abort();
  }, [cleanBase]);

  const updateCoords = () => {
    if (!containerRef.current) return;
    const r = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom - 8;
    const spaceAbove = r.top - 8;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(110, Math.min(224, openUp ? spaceAbove : spaceBelow));
    const width = Math.min(Math.max(r.width, 210), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    setCoords({
      top: openUp ? undefined : r.bottom + 4,
      bottom: openUp ? window.innerHeight - r.top + 4 : undefined,
      left,
      width,
      maxHeight,
      openUp,
    });
  };

  useEffect(() => {
    if (!open) return;
    updateCoords();
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);
    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [open]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (containerRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  const allOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of [...catalogOptions, ...suggestions]) {
      const clean = String(s || '').trim().toUpperCase();
      if (clean && clean !== '-1' && !/^\d+$/.test(clean)) {
        set.add(clean);
      }
    }
    return Array.from(set).sort();
  }, [catalogOptions, suggestions]);

  const normalizedQuery = value.trim().toUpperCase();
  const isNumericQuery = /^\d+$/.test(normalizedQuery);
  const filtered = useMemo(
    () => allOptions.filter((s) => !normalizedQuery || s.includes(normalizedQuery)),
    [allOptions, normalizedQuery]
  );

  const exactMatch = allOptions.some((s) => s === normalizedQuery);

  const sanitizeCandidate = (rawVal: string) =>
    rawVal.replace(/[\r\n]+/g, ' ').toUpperCase().slice(0, 25);

  const handleSelect = (val: string) => {
    onChange(sanitizeCandidate(val));
    setOpen(false);
  };

  const handleCreateNew = async () => {
    if (!normalizedQuery || isNumericQuery || normalizedQuery === '-1') return;
    const clean = normalizedQuery.slice(0, 25);
    setCatalogOptions((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    handleSelect(clean);

    if (typeof fetch !== 'function') return;
    try {
      await fetch(`${cleanBase}/api/geotecnicos`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ nombre: clean }),
      });
    } catch {
      // Silencioso: el guardado principal persiste el ejecutado_por directamente
    }
  };

  return (
    <div ref={containerRef} className={`relative ${disabled ? 'opacity-60' : ''}`}>
      <div className="plt-input-surface h-[34px] flex items-center rounded-lg border overflow-hidden focus-within:border-sky-500 focus-within:ring-1 focus-within:ring-sky-500/40 transition-colors">
        <span className="pl-2.5 text-sky-500 shrink-0" aria-hidden="true">
          <UserCheck size={14} />
        </span>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open && !disabled}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={value}
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          onChange={(e) => {
            if (disabled) return;
            onChange(sanitizeCandidate(e.target.value));
            if (!open) setOpen(true);
          }}
          onBlur={() => {
            if (disabled) return;
            const cleaned = value.replace(/[\r\n]+/g, ' ').trim().toUpperCase().slice(0, 25);
            if (
              cleaned === 'NONE' ||
              cleaned === 'NULL' ||
              cleaned === 'NAN' ||
              cleaned === 'N/A' ||
              cleaned === '-1' ||
              /^-?\d+(?:\.\d+)?$/.test(cleaned)
            ) {
              onChange('');
              return;
            }
            if (cleaned !== value) {
              onChange(cleaned);
            }
          }}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === 'Enter' && normalizedQuery) {
              e.preventDefault();
              if (exactMatch) {
                const match = allOptions.find((o) => o === normalizedQuery);
                if (match) handleSelect(match);
              } else if (!isNumericQuery) {
                void handleCreateNew();
              }
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          maxLength={25}
          className="w-full min-w-0 bg-transparent px-2 py-1 font-mono text-xs font-bold text-slate-100 placeholder:font-sans placeholder:font-normal placeholder:normal-case focus:outline-none focus-visible:ring-1 focus-visible:ring-sky-500/40"
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label="Mostrar opciones de ejecutado por"
          onClick={() => {
            if (!disabled) setOpen((v) => !v);
          }}
          className="px-2 h-full inline-flex items-center text-slate-400 hover:text-slate-200 border-l border-navy-800/70 transition-colors cursor-pointer shrink-0 disabled:cursor-not-allowed"
        >
          <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open &&
        !disabled &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              ...(coords.openUp ? { bottom: `${coords.bottom}px` } : { top: `${coords.top}px` }),
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              maxHeight: `${coords.maxHeight}px`,
              zIndex: 180,
            }}
            className="plt-dropdown-menu overflow-y-auto rounded-xl border p-1.5 text-xs"
          >
            {filtered.length > 0 ? (
              filtered.map((opt) => {
                const selected = normalizedQuery === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleSelect(opt)}
                    className={`plt-menu-item w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left font-mono font-bold transition-colors cursor-pointer ${
                      selected ? 'plt-menu-item-selected' : ''
                    }`}
                  >
                    <span className="truncate">{opt}</span>
                    {selected && <Check size={13} className="shrink-0 text-sky-500" />}
                  </button>
                );
              })
            ) : (
              <div className="px-2.5 py-2 text-xs text-slate-400">
                Sin coincidencias en catálogo.
              </div>
            )}

            {normalizedQuery && !exactMatch && !isNumericQuery && normalizedQuery !== '-1' && (
              <button
                type="button"
                onClick={() => void handleCreateNew()}
                className="plt-menu-create w-full mt-1 pt-1.5 border-t border-navy-800/40 flex items-center gap-1.5 px-2.5 py-2 rounded-lg font-bold text-left cursor-pointer transition-colors"
              >
                <Plus size={13} className="shrink-0" />
                <span className="truncate">Crear geotécnico &quot;{normalizedQuery}&quot;</span>
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
