import React, { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import type { PltPickerItem } from './pltApi';
import { PltLithoBadge } from './PltLithoBadge';

interface PltCellPickerProps {
  cells: PltPickerItem[];
  selectedCelda: string | null;
  loading?: boolean;
  label?: string;
  labelClassName?: string;
  inputClassName?: string;
  placeholder?: string;
  allowClear?: boolean;
  filterMode?: boolean;
  headerAction?: React.ReactNode;
  onSelect: (celda: string) => void;
}

export default function PltCellPicker({
  cells,
  selectedCelda,
  loading = false,
  label = 'Celda / Ventana de mapeo',
  labelClassName = 'block text-[11px] font-bold uppercase tracking-wide text-slate-400',
  inputClassName = 'plt-input-surface w-full min-w-0 rounded-lg border py-1.5 pl-8 pr-8 font-mono text-xs font-bold placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:normal-case focus:outline-none focus:ring-1 focus:ring-sky-500/50 [&::-webkit-search-cancel-button]:appearance-none',
  placeholder = 'Buscar celda (ej. AG57, WW3, C1)...',
  allowClear = false,
  filterMode = false,
  headerAction,
  onSelect,
}: PltCellPickerProps) {
  const id = useId();
  const safeUid = id.replace(/[^a-zA-Z0-9_-]/g, '');
  const listId = `${id}-options`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(-1);
  const [displayLimit, setDisplayLimit] = useState(120);
  const pickerRef = useRef<HTMLDivElement>(null);

  const selectedItem = useMemo(() => {
    if (!selectedCelda) return null;
    const up = selectedCelda.trim().toUpperCase();
    return (
      cells.find((c) => c.codigo.toUpperCase() === up) ?? {
        codigo: up,
        proyecto: null,
        sector: null,
        nivel: null,
      }
    );
  }, [cells, selectedCelda]);

  const term = query.trim().toUpperCase();
  const { visibleMatches, totalMatches } = useMemo(() => {
    if (!term) {
      return {
        visibleMatches: cells.slice(0, displayLimit),
        totalMatches: cells.length,
      };
    }
    const exact: PltPickerItem[] = [];
    const prefix: PltPickerItem[] = [];
    const codeContains: PltPickerItem[] = [];
    const metaContains: PltPickerItem[] = [];
    for (const c of cells) {
      const codeUp = c.codigo.toUpperCase();
      if (codeUp === term) exact.push(c);
      else if (codeUp.startsWith(term)) prefix.push(c);
      else if (codeUp.includes(term)) codeContains.push(c);
      else if (
        (c.sector || '').toUpperCase().includes(term) ||
        (c.lito1 || '').toUpperCase().includes(term) ||
        (c.lito2 || '').toUpperCase().includes(term) ||
        (c.proyecto || '').toUpperCase().includes(term)
      ) {
        metaContains.push(c);
      }
    }
    const ordered = [...exact, ...prefix, ...codeContains, ...metaContains];
    return {
      visibleMatches: ordered.slice(0, displayLimit),
      totalMatches: ordered.length,
    };
  }, [cells, term, displayLimit]);
  const matches = visibleMatches;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: PointerEvent) => {
      if (ev.target instanceof Node && !pickerRef.current?.contains(ev.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  const openList = () => {
    setQuery('');
    setActiveIdx(-1);
    setDisplayLimit(120);
    setOpen(true);
  };

  const commitSelection = (codigo: string) => {
    const clean = codigo.trim().toUpperCase();
    if (!clean) return;
    onSelect(clean);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openList();
        return;
      }
      if (!matches.length) return;
      const next =
        activeIdx < 0
          ? e.key === 'ArrowDown'
            ? 0
            : matches.length - 1
          : Math.max(
              0,
              Math.min(matches.length - 1, activeIdx + (e.key === 'ArrowDown' ? 1 : -1))
            );
      setActiveIdx(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (open && matches[activeIdx]) {
        commitSelection(matches[activeIdx].codigo);
      } else if (term) {
        const exact = matches.find((m) => m.codigo.toUpperCase() === term);
        commitSelection(exact ? exact.codigo : term);
      }
    }
  };

  const displayValue = open ? query : selectedItem ? selectedItem.codigo : '';

  return (
    <div ref={pickerRef} className="relative z-40 min-w-0 space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className={labelClassName}>
          {label}
        </label>
        {headerAction}
      </div>
      <div className="relative flex items-center">
        <Search size={13} className="pointer-events-none absolute left-2.5 text-slate-400" />
        <input
          id={id}
          name={`gema_plt_cell_nobf_${safeUid}`}
          type="search"
          role="combobox"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-lpignore="true"
          data-form-type="other"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          value={displayValue}
          placeholder={loading ? 'Cargando ventanas…' : placeholder}
          onFocus={openList}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(0);
            setDisplayLimit(120);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className={inputClassName}
        />
        {allowClear && selectedCelda && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Limpiar celda seleccionada"
            onClick={() => {
              onSelect('');
              setQuery('');
              setOpen(false);
            }}
            className="absolute right-7 rounded p-0.5 text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X size={12} />
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Abrir listado de celdas"
          onClick={() => (open ? setOpen(false) : openList())}
          className="absolute right-1.5 rounded p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
        >
          <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40 && visibleMatches.length < totalMatches) {
              setDisplayLimit((n) => n + 150);
            }
          }}
          className="plt-dropdown-menu absolute left-0 right-0 z-[70] mt-1 max-h-72 w-full max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border p-1.5"
        >
          <li className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 flex items-center justify-between border-b border-navy-800/40 mb-1">
            <span>
              {totalMatches} {totalMatches === 1 ? 'ventana encontrada' : 'ventanas disponibles'}
              {totalMatches > visibleMatches.length ? ` (mostrando ${visibleMatches.length})` : ''}
            </span>
            {totalMatches > visibleMatches.length && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setDisplayLimit((n) => n + 250)}
                className="text-sky-600 dark:text-sky-400 font-bold hover:underline cursor-pointer"
              >
                Cargar más
              </button>
            )}
          </li>
          {matches.length === 0 && !term && (
            <li className="px-3 py-2 text-xs text-slate-400">Sin ventanas registradas.</li>
          )}
          {matches.length === 0 && term && (
            <li>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commitSelection(term)}
                className="plt-picker-item flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold text-sky-600 dark:text-sky-400 cursor-pointer"
              >
                <span>
                  {filterMode ? 'Filtrar por celda ' : 'Abrir o crear ensayos para celda '}
                  <strong className="font-mono">{term}</strong>
                </span>
              </button>
            </li>
          )}
          {matches.map((item, idx) => {
            const isSel = selectedCelda?.toUpperCase() === item.codigo.toUpperCase();
            const isAct = idx === activeIdx;
            const isChb = String(item.proyecto || '').toLowerCase().includes('chalco');
            const litos = [item.lito1, item.lito2, item.lito3].filter(
              (v): v is string => Boolean(v && v !== '-' && v !== '-1' && v !== 'NR')
            );
            return (
              <li
                key={item.codigo}
                id={`${listId}-${idx}`}
                role="option"
                aria-selected={isSel}
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => commitSelection(item.codigo)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    isAct || isSel
                      ? 'plt-picker-item-active font-semibold'
                      : 'plt-picker-item'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 font-mono font-black text-slate-100">
                      {item.codigo}
                    </span>
                    {item.sector && (
                      <span className="truncate font-mono text-[10px] text-slate-400">
                        {item.sector}
                      </span>
                    )}
                    {litos.length > 0 && (
                      <span className="hidden sm:inline-flex items-center gap-1 shrink-0">
                        {litos.slice(0, 3).map((lCode, li) => (
                          <PltLithoBadge
                            key={`${lCode}-${li}`}
                            code={lCode}
                            proyecto={item.proyecto}
                            fallbackCode={item.lito1}
                            size="xs"
                          />
                        ))}
                      </span>
                    )}
                  </span>
                  {item.proyecto && (
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                        isChb
                          ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                          : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                      }`}
                    >
                      {item.proyecto}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
