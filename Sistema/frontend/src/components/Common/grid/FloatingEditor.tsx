import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  confirmGridNumericValue,
  resolveGridNumericCommit,
  sanitizeGridNumericTyping,
  sanitizeGridTextTyping,
} from './gridValidation';
import {
  normalizeSelectOptions,
  resolveFieldSpecForColumn,
  resolveNumericSpecForColumn,
  type NavigationDirection,
} from './gridUtils';
import type { FloatingEditorPosition, GridColumn } from './types';

export interface CommitResult {
  nextValue: unknown;
  accepted: boolean;
  rejectionMessage?: string;
}

interface FloatingEditorProps<T> {
  position: FloatingEditorPosition;
  column: GridColumn<T>;
  row: T;
  rowIndex: number;
  idPrefix: string;
  initialDraft?: string | null;
  alertMessage?: string;
  alertSeverity?: string;
  darkMode?: boolean;
  onCommit: (result: CommitResult, navDirection: NavigationDirection | null) => void;
  onCancel: () => void;
}

export function FloatingEditor<T>({
  position,
  column,
  row,
  rowIndex,
  idPrefix,
  initialDraft,
  alertMessage,
  alertSeverity,
  darkMode = true,
  onCommit,
  onCancel,
}: FloatingEditorProps<T>) {
  const baselineValue = useMemo(
    () =>
      column.getValue
        ? column.getValue(row, rowIndex)
        : (row as Record<string, unknown>)[column.key as string],
    [column, row, rowIndex]
  );

  const fieldSpec = useMemo(() => resolveFieldSpecForColumn(column), [column]);

  const numericSpec = useMemo(() => {
    if (column.type !== 'number') return null;
    return resolveNumericSpecForColumn(column);
  }, [column]);

  const hasInitialDraft = initialDraft !== undefined && initialDraft !== null;
  const rawInitialDraft = initialDraft ?? '';

  const initialComputed = useMemo(() => {
    if (!hasInitialDraft) {
      if (baselineValue === undefined || baselineValue === null) {
        return { value: '', warning: null as string | null };
      }
      return { value: String(baselineValue), warning: null as string | null };
    }
    if (column.type === 'number' && numericSpec) {
      const check = sanitizeGridNumericTyping(rawInitialDraft, numericSpec);
      return check.accepted
        ? { value: check.value, warning: null }
        : { value: '', warning: check.message || 'Entrada inválida.' };
    }
    if (column.type === 'text' && fieldSpec) {
      const check = sanitizeGridTextTyping(rawInitialDraft, fieldSpec);
      return check.accepted
        ? { value: check.value, warning: check.message || null }
        : { value: '', warning: check.message || 'Entrada inválida.' };
    }
    return { value: rawInitialDraft, warning: null as string | null };
  }, [hasInitialDraft, rawInitialDraft, baselineValue, column.type, numericSpec, fieldSpec]);

  const [draft, setDraft] = useState<string>(initialComputed.value);
  const [typingWarning, setTypingWarning] = useState<string | null>(initialComputed.warning);
  const typingTimerRef = useRef<number | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const finishedRef = useRef(false);

  const isSelect = column.type === 'select';

  const triggerTypingWarning = (msg: string | null) => {
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    setTypingWarning(msg);
    if (msg) {
      typingTimerRef.current = window.setTimeout(() => {
        setTypingWarning(null);
        typingTimerRef.current = null;
      }, 2400);
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    };
  }, []);

  const selectOptions = useMemo(() => {
    if (!isSelect) return [];
    const dynamicOpts = column.getOptions ? column.getOptions(row, rowIndex) : column.options;
    return normalizeSelectOptions(dynamicOpts, draft || baselineValue, column.formatOptionLabel);
  }, [isSelect, column, row, rowIndex, draft, baselineValue]);

  const liveNumericFeedback = useMemo(() => {
    if (column.type !== 'number' || !numericSpec) return null;
    const trimmed = draft.trim();
    if (trimmed === '' || trimmed === '-' || trimmed.endsWith('.')) return null;
    const check = confirmGridNumericValue(trimmed, numericSpec);
    if (!check.ok) {
      return check.message || 'Valor inválido.';
    }
    return null;
  }, [column.type, numericSpec, draft]);

  useEffect(() => {
    finishedRef.current = false;
    if (isSelect && selectRef.current) {
      selectRef.current.focus({ preventScroll: true });
      return;
    }
    if (inputRef.current) {
      inputRef.current.focus({ preventScroll: true });
      if (column.type !== 'date') {
        if (hasInitialDraft) {
          const len = inputRef.current.value.length;
          try {
            inputRef.current.setSelectionRange(len, len);
          } catch {
            // ignorar en inputs sin selección
          }
        } else {
          inputRef.current.select();
        }
      }
    }
  }, [isSelect, column.type, hasInitialDraft, rowIndex, column.key]);

  const resolveAndCommit = (navDirection: NavigationDirection | null, rawOverride?: string) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const valueToCommit = rawOverride !== undefined ? rawOverride : draft;

    if (column.type === 'number' && numericSpec) {
      const decision = resolveGridNumericCommit(valueToCommit, numericSpec, baselineValue);
      const formatted =
        decision.accepted && column.formatCommitValue && decision.nextValue !== '' && decision.nextValue !== null
          ? column.formatCommitValue(String(decision.nextValue), row)
          : decision.nextValue;
      onCommit(
        {
          nextValue: formatted,
          accepted: decision.accepted,
          rejectionMessage: decision.rejectionMessage,
        },
        navDirection
      );
      return;
    }

    const sanitizedFinal =
      column.type === 'text' && fieldSpec
        ? sanitizeGridTextTyping(valueToCommit, fieldSpec).value.trim()
        : valueToCommit;
    const nextValue = column.formatCommitValue
      ? column.formatCommitValue(sanitizedFinal, row)
      : sanitizedFinal;
    onCommit({ nextValue, accepted: true }, navDirection);
  };

  const handleCancel = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCancel();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      resolveAndCommit(e.shiftKey ? 'tab-prev' : 'tab-next');
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      resolveAndCommit(e.shiftKey ? 'tab-prev' : 'tab-next');
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      handleCancel();
      return;
    }
    if (!isSelect && column.type !== 'date') {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        resolveAndCommit('down');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        resolveAndCommit('up');
      }
    }
  };

  const tooltipText = typingWarning || liveNumericFeedback || alertMessage;
  const isCriticalTooltip =
    Boolean(typingWarning) ||
    Boolean(liveNumericFeedback) ||
    alertSeverity === 'CRITICA' ||
    alertSeverity === 'CRITICAL' ||
    alertSeverity === 'ALERTA' ||
    alertSeverity === 'VACIO';

  const borderClass = typingWarning || liveNumericFeedback
    ? 'border-rose-500 ring-2 ring-rose-500/30'
    : isCriticalTooltip && alertMessage
      ? 'border-rose-400 ring-2 ring-rose-400/25'
      : alertMessage
        ? 'border-amber-400 ring-2 ring-amber-400/25'
        : 'border-cyan-400 ring-2 ring-cyan-400/25';

  const handleInputChange = (rawNext: string) => {
    if (column.type === 'number' && numericSpec) {
      const res = sanitizeGridNumericTyping(rawNext, numericSpec);
      if (!res.accepted) {
        triggerTypingWarning(res.message || 'Valor inválido.');
        return;
      }
      triggerTypingWarning(null);
      setDraft(res.value);
      return;
    }
    if (column.type === 'text' && fieldSpec) {
      const res = sanitizeGridTextTyping(rawNext, fieldSpec);
      if (!res.accepted) {
        triggerTypingWarning(res.message || 'Texto inválido.');
        return;
      }
      triggerTypingWarning(res.message || null);
      setDraft(res.value);
      return;
    }
    triggerTypingWarning(null);
    setDraft(rawNext);
  };

  const localTodayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const surfaceClass = darkMode
    ? 'bg-[#0b1629] text-[#f1f5f9]'
    : 'bg-[#ffffff] text-[#0f172a]';

  const optionStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0b1629' : '#ffffff',
    color: darkMode ? '#f1f5f9' : '#0f172a',
  };

  return (
    <div
      data-testid="floating-editor-wrapper"
      style={{
        position: 'absolute',
        top: `${position.top}px`,
        left: `${position.left}px`,
        width: `${Math.max(position.width, 64)}px`,
        height: `${position.height}px`,
        zIndex: 45,
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {isSelect ? (
        <select
          ref={selectRef}
          data-testid="floating-select"
          aria-label={column.label}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => resolveAndCommit(null)}
          onKeyDown={handleKeyDown}
          className={`grid-floating-input w-full h-full px-1.5 text-center text-xs font-bold rounded-sm border-2 ${borderClass} ${surfaceClass} shadow-xl outline-none cursor-pointer`}
        >
          {selectOptions.map((opt) => (
            <option
              key={opt.value || '__empty__'}
              value={opt.value}
              style={optionStyle}
              className={darkMode ? 'bg-[#0b1629] text-[#f1f5f9]' : 'bg-[#ffffff] text-[#0f172a]'}
            >
              {opt.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          ref={inputRef}
          data-testid="floating-input"
          aria-label={column.label}
          type={column.type === 'date' ? 'date' : 'text'}
          inputMode={column.type === 'number' ? 'decimal' : undefined}
          maxLength={column.type === 'text' ? fieldSpec?.max_length : undefined}
          max={column.type === 'date' && idPrefix === 'plt' ? localTodayIso : undefined}
          value={draft}
          onChange={(e) => handleInputChange(e.target.value)}
          onBlur={() => resolveAndCommit(null)}
          onKeyDown={handleKeyDown}
          onWheel={column.type === 'number' ? (e) => e.currentTarget.blur() : undefined}
          className={`grid-floating-input w-full h-full px-2 text-center text-xs font-bold rounded-sm border-2 ${borderClass} ${surfaceClass} shadow-xl outline-none`}
        />
      )}

      {tooltipText && (
        <div
          data-testid="floating-editor-tooltip"
          className={`absolute top-full left-0 mt-1 px-2.5 py-1 text-xs font-medium rounded-md shadow-2xl whitespace-nowrap max-w-[340px] truncate z-50 pointer-events-none border ${
            isCriticalTooltip
              ? 'bg-rose-50 dark:bg-rose-950/95 border-rose-500 text-rose-950 dark:text-rose-100'
              : 'bg-amber-50 dark:bg-amber-950/95 border-amber-500 text-amber-950 dark:text-amber-100'
          }`}
        >
          {tooltipText}
        </div>
      )}
    </div>
  );
}
