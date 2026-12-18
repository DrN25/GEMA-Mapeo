import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { WindowHeader, CalculatorResult } from '../../utils/rmrCalculator';
import { HOLE_AUTO } from '../../utils/rmrCalculator';
import { LITHOLOGY_CLASSIFICATION, ALTERACION_CATALOG } from '../../utils/catalogData';
import { AlignLeft, FileSpreadsheet, AlertTriangle, CheckCircle2, BookOpen, Pencil, Info } from 'lucide-react';
import MapeadorCombobox from '../Common/MapeadorCombobox';
import { markFieldTouched } from '../../utils/qaQcTouch';
import { CAMPANAS_HARDCODED } from '../../utils/campaniasCatalog';
import { getFieldPrecision } from '../../utils/numericPrecision';
import { FormulaTooltipTrigger } from '../Common/FormulaTooltip';
import type { ProyectadasCoords } from '../../utils/proyectadas';
import { isProyectadasDirty as checkProyDirty } from '../../utils/proyectadas';

// Helper: marca el campo como tocado (blur) para habilitar su evaluación QA/QC
const touchField = (fieldId: string) => () => markFieldTouched(fieldId);

interface VentanaFormProps {
  header: WindowHeader;
  onChange: (updatedHeader: WindowHeader) => void;
  calculated: CalculatorResult | null;
  onOpenImportModal: () => void;
  onOpenCatalogs?: () => void;
  onOpenRenameModal?: () => void;
  showFormulas?: boolean;
  /** Coordenadas PROYECTADAS (solo locales, nunca van a la BD). */
  proyectadas?: ProyectadasCoords;
  onProyectadasChange?: (coords: ProyectadasCoords) => void;
}

const handleNumberInputLimit = (value: string, intDigits: number, decDigits: number, allowNegative: boolean = false): string => {
  const isNegative = allowNegative && value.startsWith('-');
  const cleaned = value.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length > 2) return (isNegative ? '-' : '') + cleaned.slice(0, -1);

  let integerPart = parts[0];
  let decimalPart = parts[1];

  if (integerPart.length > intDigits) {
    integerPart = integerPart.slice(0, intDigits);
  }
  if (decimalPart !== undefined && decimalPart.length > decDigits) {
    decimalPart = decimalPart.slice(0, decDigits);
  }

  const result = decimalPart !== undefined ? `${integerPart}.${decimalPart}` : integerPart;
  return (isNegative && (integerPart || decimalPart) ? '-' : (isNegative && value === '-' ? '-' : '')) + result;
};

// Sanitizador global de entrada decimal para unificar de coma a punto en tiempo real
const sanitizeDecimalInput = (val: string, intDigits: number, decDigits: number, allowNegative: boolean = false): string => {
  const sanitized = val.replace(',', '.');
  return handleNumberInputLimit(sanitized, intDigits, decDigits, allowNegative);
};

// Precisión de coordenadas desde el SSOT (numericPrecision) — un solo lugar para ajustar
const coordPrecision = (key: string) => {
  const p = getFieldPrecision(key);
  return { intDigits: p?.intDigits ?? 6, decDigits: p?.display ?? 3 };
};

export default function VentanaForm({
  header,
  onChange,
  calculated,
  onOpenImportModal,
  onOpenCatalogs,
  onOpenRenameModal,
  showFormulas = true,
  proyectadas = { este_from: '', norte_from: '', cota_from: '', este_to: '', norte_to: '', cota_to: '' },
  onProyectadasChange
}: VentanaFormProps) {

  const [localValues, setLocalValues] = React.useState<Record<string, string>>({});
  // Estado de acordeones: proyectadas abierto por defecto, oficiales colapsado
  const [coordOficialesOpen, setCoordOficialesOpen] = React.useState(false);
  const [coordProyectadasOpen, setCoordProyectadasOpen] = React.useState(true);
  const isProyectadasDirty = checkProyDirty(proyectadas);

  // Formateo de valores autocalculados (read-only) a 2 decimales
  const fmtAuto = (val: number | undefined | null): string =>
    val === undefined || val === null || isNaN(val) ? '—' : val.toFixed(2);

  const handleChange = (field: keyof WindowHeader, val: any) => {
    onChange({
      ...header,
      [field]: val
    });
  };

  const getInputValue = (field: keyof WindowHeader, stateVal: any): string => {
    if (localValues[field as string] !== undefined) return localValues[field as string];
    if (stateVal === undefined || stateVal === null) return '';
    return String(stateVal);
  };

  const handleCoordinateInputChange = (field: keyof WindowHeader, val: string, intDigits: number, decDigits: number) => {
    const sanitized = val.replace(',', '.');
    const restricted = handleNumberInputLimit(sanitized, intDigits, decDigits, false);
    setLocalValues(prev => ({ ...prev, [field as string]: restricted }));

    const num = parseFloat(restricted);
    if (!isNaN(num) && restricted !== '' && !restricted.endsWith('.')) {
      handleChange(field, num);
    } else if (restricted === '') {
      handleChange(field, undefined);
    }
  };

  const handleCoordinateInputBlur = (field: keyof WindowHeader, val: string) => {
    setLocalValues(prev => {
      const copy = { ...prev };
      delete copy[field as string];
      return copy;
    });
    if (!val || val.trim() === '') {
      handleChange(field, undefined);
      return;
    }
    const num = parseFloat(val);
    if (isNaN(num)) {
      handleChange(field, undefined);
    } else {
      handleChange(field, num);
    }
  };

  // Coordenadas PROYECTADAS: solo locales (localStorage), mismas reglas de
  // precisión que las oficiales (los keys coinciden con el SSOT).
  const handleProyInputChange = (field: keyof ProyectadasCoords, val: string) => {
    if (!onProyectadasChange) return;
    const restricted = handleNumberInputLimit(
      val.replace(',', '.'),
      coordPrecision(field).intDigits,
      coordPrecision(field).decDigits,
      false
    );
    onProyectadasChange({ ...proyectadas, [field]: restricted });
  };

  // renderProyVector devuelve solo el contenido interior del input group (sin wrapper externo).
  // El contenedor estilizado lo provee el acordeón (FROM/TO separados con label fijo).
  const renderProyVector = (prefix: 'From' | 'To', coords: ProyectadasCoords) => {
    const fields = prefix === 'From'
      ? { este: 'este_from' as const, norte: 'norte_from' as const, cota: 'cota_from' as const }
      : { este: 'este_to' as const, norte: 'norte_to' as const, cota: 'cota_to' as const };
    return (
      <div className="flex-1 flex items-center h-full">
        <span className="pl-2.5 text-xs font-bold text-slate-500 select-none">E</span>
        <input
          type="text"
          placeholder="Este (X)"
          value={coords[fields.este]}
          onChange={(e) => handleProyInputChange(fields.este, e.target.value)}
          className="w-full bg-transparent text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
        />
        <div className="w-[1px] h-5 bg-navy-700/80 shrink-0" />
        <span className="pl-2 text-xs font-bold text-slate-500 select-none">N</span>
        <input
          type="text"
          placeholder="Norte (Y)"
          value={coords[fields.norte]}
          onChange={(e) => handleProyInputChange(fields.norte, e.target.value)}
          className="w-full bg-transparent text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
        />
        <div className="w-[1px] h-5 bg-navy-700/80 shrink-0" />
        <span className="pl-2 text-xs font-bold text-slate-500 select-none">C</span>
        <input
          type="text"
          placeholder="Cota (C)"
          value={coords[fields.cota]}
          onChange={(e) => handleProyInputChange(fields.cota, e.target.value)}
          className="w-full bg-transparent text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
        />
      </div>
    );
  };

  const uniqueLito1 = React.useMemo(() => {
    const set = new Set<string>();
    LITHOLOGY_CLASSIFICATION.forEach(item => {
      if (item.unidad) set.add(item.unidad);
    });
    if (header.lito_1) set.add(header.lito_1);
    return Array.from(set).filter(x => x && x !== '-' && x !== 'NR').sort();
  }, [header.lito_1]);

  const uniqueLito2 = React.useMemo(() => {
    const set = new Set<string>();
    LITHOLOGY_CLASSIFICATION.forEach(item => {
      if (item.litologia) set.add(item.litologia);
    });
    if (header.lito_2 && header.lito_2 !== '-1') set.add(header.lito_2);
    return Array.from(set).filter(x => x && x !== '-' && x !== 'NR').sort();
  }, [header.lito_2]);

  const uniqueLito3 = React.useMemo(() => {
    const set = new Set<string>();
    LITHOLOGY_CLASSIFICATION.forEach(item => {
      if (item.codigo) set.add(item.codigo);
    });
    if (header.lito_3 && header.lito_3 !== '-1') set.add(header.lito_3);
    return Array.from(set).filter(x => x && x !== '-' && x !== 'NR').sort();
  }, [header.lito_3]);

  const uniqueUnidades = React.useMemo(() => {
    const set = new Set<string>();
    LITHOLOGY_CLASSIFICATION.forEach(item => {
      if (item.grupo) set.add(item.grupo);
    });
    if (header.unidad_litologica) set.add(header.unidad_litologica);
    return Array.from(set).filter(x => x && x !== '-' && x !== 'NR').sort();
  }, [header.unidad_litologica]);

  const litoValidation = React.useMemo(() => {
    const u = (header.lito_1 || '').trim().toUpperCase();
    const l = (header.lito_2 || '').trim().toUpperCase();
    const c = (header.lito_3 || '').trim().toUpperCase();

    const isL1Empty = !u || u === '-1';
    const isL2Empty = !l || l === '-1';
    const isL3Empty = !c || c === '-1' || c === '-' || c === 'NR';

    // Lito 1 y Lito 2 son obligatorios: ninguna combinación del catálogo los tiene vacíos.
    // Lito 3 SÍ puede estar vacío: en el catálogo se representa como '-' o 'NR'
    // (el select no ofrece esas opciones, solo se deja sin seleccionar).
    if (isL1Empty || isL2Empty) {
      return { isInvalid: false, matchedItem: null, reason: null, incomplete: true };
    }

    // Buscar en el catálogo la combinación exacta de las 3 litos.
    // Si lito3 está vacío, matchea los items cuyo lito3 sea comodín ('-' o 'NR').
    const matches = LITHOLOGY_CLASSIFICATION.filter(item => {
      const itemU = (item.unidad || '').toUpperCase();
      const itemL = (item.litologia || '').toUpperCase();
      const itemC = (item.codigo || '').toUpperCase();

      const uMatch = itemU === u;
      const lMatch = itemL === l;
      const cMatch = isL3Empty
        ? (itemC === '-' || itemC === 'NR' || !itemC)
        : (itemC === c);

      return uMatch && lMatch && cMatch;
    });

    if (matches.length === 0) {
      return {
        isInvalid: true,
        matchedItem: null,
        reason: `Combinación no existente en GEMA: Lito 1 (${header.lito_1 || '—'}) / Lito 2 (${header.lito_2 || '—'}) / Lito 3 (${header.lito_3 || '—'}).`
      };
    }

    return { isInvalid: false, matchedItem: matches[0], reason: null, incomplete: false };
  }, [header.lito_1, header.lito_2, header.lito_3]);

  const handleLito1Change = (val: string) => {
    handleChange('lito_1', val);
  };

  const handleLito2Change = (val: string) => {
    handleChange('lito_2', val);
  };

  const handleLito3Change = (val: string) => {
    handleChange('lito_3', val);
  };

  // UNIDAD LITOLÓGICA AUTOMÁTICA: se actualiza en CADA cambio de Lito 1/2/3.
  // Si hay combinación válida → se deriva del grupo del match.
  // Si la combinación deja de ser válida (litos vacíos, incompletos o inexistentes)
  // → la unidad se limpia, para no confundir al usuario con valores obsoletos.
  // NO muta el header al montar: si lo hiciera, la celda se marcaría como
  // pendiente (BORRADOR) sin que el usuario toque nada (el catálogo puede
  // derivar un grupo distinto al valor guardado en BD).
  const prevLitoKeyRef = React.useRef<string | null>(null);
  const litoMountedRef = React.useRef(false);

  const prevLitoCellRef = React.useRef(header.celda);

  React.useEffect(() => {
    const currentLitoKey = JSON.stringify([header.lito_1, header.lito_2, header.lito_3]);
    if (!litoMountedRef.current || prevLitoCellRef.current !== header.celda) {
      litoMountedRef.current = true;
      prevLitoCellRef.current = header.celda;
      prevLitoKeyRef.current = currentLitoKey;
      return;
    }
    if (currentLitoKey === prevLitoKeyRef.current) return;
    prevLitoKeyRef.current = currentLitoKey;

    const grupo = litoValidation.matchedItem?.grupo;
    if (grupo && header.unidad_litologica !== grupo) {
      handleChange('unidad_litologica', grupo);
    } else if (!grupo && header.unidad_litologica) {
      handleChange('unidad_litologica', undefined);
    }
  }, [litoValidation.matchedItem]);

  const handleSectGeotChange = (val: string) => {
    onChange({
      ...header,
      sect_geot: val,
      sector: val
    });
  };

  const ix = parseFloat(String(header.este_from));
  const iy = parseFloat(String(header.norte_from));
  const ic = parseFloat(String(header.cota_from));
  const fx = parseFloat(String(header.este_to));
  const fy = parseFloat(String(header.norte_to));
  const fc = parseFloat(String(header.cota_to));

  const hasCoords = [ix, iy, ic, fx, fy, fc].every(n => !isNaN(n) && n !== 0);
  const calculatedLargo = hasCoords
    ? Math.round(Math.hypot(fx - ix, fy - iy, fc - ic) * 1000) / 1000
    : null;
  const headerLargoNum = header.largo !== undefined && header.largo !== null ? Number(header.largo) : NaN;
  const displayLargo = Number.isFinite(headerLargoNum) ? headerLargoNum : calculatedLargo;

  // NO recalcular el largo al montar: mutar el header en el primer render marca
  // la celda como pendiente (BORRADOR) sin interacción del usuario. Solo se
  // recalcula cuando las coordenadas CAMBIAN por interacción del usuario.
  const prevCoordsKeyRef = React.useRef<string | null>(null);
  const prevCellRef = React.useRef(header.celda);

  React.useEffect(() => {
    const coordsKey = `${header.este_from}-${header.norte_from}-${header.cota_from}-${header.este_to}-${header.norte_to}-${header.cota_to}`;
    if (prevCoordsKeyRef.current === null || prevCellRef.current !== header.celda) {
      prevCellRef.current = header.celda;
      prevCoordsKeyRef.current = coordsKey;
      return;
    }
    if (coordsKey === prevCoordsKeyRef.current) return;
    prevCoordsKeyRef.current = coordsKey;

    if (calculatedLargo !== null) {
      if (Number(header.largo) !== calculatedLargo) {
        handleChange('largo', calculatedLargo);
      }
    }
    // Si no hay coordenadas calculables pero la celda trae un largo de BD (importado),
    // asegurar que header.largo lo conserve para las validaciones de guardado.
    else if (!isNaN(headerLargoNum) && headerLargoNum > 0 && Number(header.largo) !== headerLargoNum) {
      handleChange('largo', headerLargoNum);
    }
  }, [calculatedLargo, headerLargoNum]);

  return (
    <div className="space-y-4 select-none text-left">
      {/* TARJETA UNIFICADA PREMIUM CON BORDE IZQUIERDO VIOLETA DE NEÓN */}
      <div className="glass-panel p-6 rounded-2xl border border-navy-800 bg-navy-950/20 border-l-4 border-l-violet-500 shadow-xl relative overflow-hidden">

        {/* ENCABEZADO PRINCIPAL (CORREGIDO: Jerarquía unificada idéntica a "Comentarios y Fotos") */}
        <div className="flex items-center justify-between border-b border-navy-900 pb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-violet-500/10 border border-violet-500/20 text-violet-400 rounded-lg">
              <AlignLeft size={18} className="text-violet-400" />
            </div>
            <div>
              <h4 className="text-xs font-black text-slate-100 uppercase tracking-widest">
                Datos de Registro
              </h4>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                Identificación y geometría espacial de la celda de mapeo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenImportModal}
            className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500/20 hover:border-emerald-400 text-emerald-400 px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 shadow-[0_0_12px_rgba(16,185,129,0.12)]"
          >
            <FileSpreadsheet size={14} className="text-emerald-400" />
            <span>Importar Excel</span>
          </button>
        </div>

        {/* ESTRUCTURA SPLIT GEOMECÁNICA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-6">

          {/* ========================================================
              COLUMNA IZQUIERDA: DEFINICIÓN ESPACIAL Y DE PLANOS (5 COLS)
              ======================================================== */}
          <div className="lg:col-span-5 space-y-5">

            {/* Celda & Largo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Celda</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    id="header-celda"
                    readOnly
                    value={header.celda || ''}
                    title="El código de celda no se edita directamente para evitar duplicados. Use el botón 'Editar'."
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-200 font-black tracking-wider text-xs text-center cursor-not-allowed select-none opacity-90"
                  />
                  {onOpenRenameModal && (
                    <button
                      type="button"
                      onClick={onOpenRenameModal}
                      className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/40 text-indigo-400 hover:text-indigo-300 font-bold text-xs transition-all active:scale-95 shrink-0"
                      title="Editar o renombrar el código de esta celda"
                    >
                      <Pencil size={13} />
                      <span>Editar</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between block w-full">
                  <span>Dist. Celda (m)</span>
                  <span className="text-[9px] bg-orange-500/10 text-orange-400 font-black px-1.5 py-0.5 rounded-full tracking-widest select-none">
                    AUTO
                  </span>
                </label>
                <FormulaTooltipTrigger
                  formulaId="largo"
                  params={{
                    este_from: header.este_from,
                    norte_from: header.norte_from,
                    cota_from: header.cota_from,
                    este_to: header.este_to,
                    norte_to: header.norte_to,
                    cota_to: header.cota_to,
                    val: calculated?.largo
                  }}
                  position="bottom"
                  enabled={showFormulas}
                >
                  <div
                    id="header-largo"
                    title="Calculado automáticamente desde coordenadas FROM→TO"
                    className="w-full border border-dashed border-orange-500/40 bg-orange-500/[0.04] rounded-lg px-3 py-1.5 text-xs font-bold text-center text-orange-400 cursor-not-allowed select-none"
                  >
                    {displayLargo !== null ? `${displayLargo} m` : '—'}
                  </div>
                </FormulaTooltipTrigger>
              </div>
            </div>


            {/* ===== BLOQUE UNIFICADO DE COORDENADAS ===== */}

            {/* ACORDEÓN: COORDENADAS PROYECTADAS — FROM + TO juntos (primero, abierto por defecto) */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setCoordProyectadasOpen(o => !o)}
                className="w-full flex items-center justify-between text-left group py-0.5"
              >
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  Coordenadas Proyectadas
                  {isProyectadasDirty && (
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.8)] animate-pulse" title="Tiene coordenadas proyectadas ingresadas" />
                  )}
                </span>
                <span className={`flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md border transition-all select-none ${
                  coordProyectadasOpen
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-400'
                    : 'bg-navy-900/60 border-navy-700/60 text-slate-400 group-hover:text-slate-200'
                }`}>
                  <span>{coordProyectadasOpen ? 'Ocultar' : 'Mostrar'}</span>
                  {coordProyectadasOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </span>
              </button>

              {coordProyectadasOpen && (
                <div className="space-y-2 border border-sky-500/20 rounded-xl p-2.5 bg-sky-500/[0.03]">
                  {/* FROM proyectadas */}
                  <div className="flex items-center w-full bg-navy-900/40 border border-sky-500/30 rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-sky-500/50 focus-within:border-sky-500 transition-all">
                    <div className="px-2.5 text-sky-400 font-extrabold border-r border-sky-500/30 text-[10px] select-none uppercase tracking-widest shrink-0 min-w-[42px] text-center">
                      FROM
                    </div>
                    {renderProyVector('From', proyectadas)}
                  </div>

                  {/* TO proyectadas */}
                  <div className="flex items-center w-full bg-navy-900/40 border border-sky-500/30 rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-sky-500/50 focus-within:border-sky-500 transition-all">
                    <div className="px-2.5 text-sky-400 font-extrabold border-r border-sky-500/30 text-[10px] select-none uppercase tracking-widest shrink-0 min-w-[42px] text-center">
                      TO
                    </div>
                    {renderProyVector('To', proyectadas)}
                  </div>
                </div>
              )}
            </div>

            {/* ACORDEÓN: COORDENADAS OFICIALES — FROM + TO juntos (segundo, colapsado por defecto) */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setCoordOficialesOpen(o => !o)}
                className="w-full flex items-center justify-between text-left group py-0.5"
              >
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Coordenadas Oficiales
                </span>
                <span className={`flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md border transition-all select-none ${
                  coordOficialesOpen
                    ? 'bg-violet-500/10 border-violet-500/30 text-violet-400'
                    : 'bg-navy-900/60 border-navy-700/60 text-slate-400 group-hover:text-slate-200'
                }`}>
                  <span>{coordOficialesOpen ? 'Ocultar' : 'Mostrar'}</span>
                  {coordOficialesOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </span>
              </button>

              {coordOficialesOpen && (
                <div className="space-y-2 border border-navy-700/40 rounded-xl p-2.5 bg-navy-900/20">
                  {/* FROM oficial */}
                  <div className="flex items-center w-full bg-navy-900/40 border border-navy-700/70 rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-violet-500/50 focus-within:border-violet-500 transition-all">
                    <div className="px-2.5 text-violet-500/70 font-extrabold border-r border-navy-700/70 text-[10px] select-none uppercase tracking-widest shrink-0 min-w-[42px] text-center">
                      FROM
                    </div>
                    <div className="flex-1 flex items-center h-full">
                      <span className="pl-2.5 text-xs font-bold text-slate-500 select-none">E</span>
                      <input
                        type="text"
                        placeholder="Este (X)"
                        value={getInputValue('este_from', header.este_from)}
                        id="header-este_from"
                        onChange={(e) => handleCoordinateInputChange('este_from', e.target.value, coordPrecision('este_from').intDigits, coordPrecision('este_from').decDigits)}
                        onBlur={(e) => handleCoordinateInputBlur('este_from', e.target.value)}
                        className="w-full bg-transparent text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
                      />
                      <div className="w-[1px] h-5 bg-navy-700/80 shrink-0" />
                      <span className="pl-2 text-xs font-bold text-slate-500 select-none">N</span>
                      <input
                        type="text"
                        placeholder="Norte (Y)"
                        value={getInputValue('norte_from', header.norte_from)}
                        id="header-norte_from"
                        onChange={(e) => handleCoordinateInputChange('norte_from', e.target.value, coordPrecision('norte_from').intDigits, coordPrecision('norte_from').decDigits)}
                        onBlur={(e) => handleCoordinateInputBlur('norte_from', e.target.value)}
                        className="w-full bg-navy-900/10 text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
                      />
                      <div className="w-[1px] h-5 bg-navy-700/80 shrink-0" />
                      <span className="pl-2 text-xs font-bold text-slate-500 select-none">C</span>
                      <input
                        type="text"
                        placeholder="Cota (C)"
                        value={getInputValue('cota_from', header.cota_from)}
                        id="header-cota_from"
                        onChange={(e) => handleCoordinateInputChange('cota_from', e.target.value, coordPrecision('cota_from').intDigits, coordPrecision('cota_from').decDigits)}
                        onBlur={(e) => handleCoordinateInputBlur('cota_from', e.target.value)}
                        className="w-full bg-transparent text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
                      />
                    </div>
                  </div>

                  {/* TO oficial */}
                  <div className="flex items-center w-full bg-navy-900/40 border border-navy-700/70 rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-violet-500/50 focus-within:border-violet-500 transition-all">
                    <div className="px-2.5 text-violet-500/70 font-extrabold border-r border-navy-700/70 text-[10px] select-none uppercase tracking-widest shrink-0 min-w-[42px] text-center">
                      TO
                    </div>
                    <div className="flex-1 flex items-center h-full">
                      <span className="pl-2.5 text-xs font-bold text-slate-500 select-none">E</span>
                      <input
                        type="text"
                        placeholder="Este (X)"
                        value={getInputValue('este_to', header.este_to)}
                        id="header-este_to"
                        onChange={(e) => handleCoordinateInputChange('este_to', e.target.value, coordPrecision('este_to').intDigits, coordPrecision('este_to').decDigits)}
                        onBlur={(e) => handleCoordinateInputBlur('este_to', e.target.value)}
                        className="w-full bg-transparent text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
                      />
                      <div className="w-[1px] h-5 bg-navy-700/80 shrink-0" />
                      <span className="pl-2 text-xs font-bold text-slate-500 select-none">N</span>
                      <input
                        type="text"
                        placeholder="Norte (Y)"
                        value={getInputValue('norte_to', header.norte_to)}
                        id="header-norte_to"
                        onChange={(e) => handleCoordinateInputChange('norte_to', e.target.value, coordPrecision('norte_to').intDigits, coordPrecision('norte_to').decDigits)}
                        onBlur={(e) => handleCoordinateInputBlur('norte_to', e.target.value)}
                        className="w-full bg-navy-900/10 text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
                      />
                      <div className="w-[1px] h-5 bg-navy-700/80 shrink-0" />
                      <span className="pl-2 text-xs font-bold text-slate-500 select-none">C</span>
                      <input
                        type="text"
                        placeholder="Cota (C)"
                        value={getInputValue('cota_to', header.cota_to)}
                        id="header-cota_to"
                        onChange={(e) => handleCoordinateInputChange('cota_to', e.target.value, coordPrecision('cota_to').intDigits, coordPrecision('cota_to').decDigits)}
                        onBlur={(e) => handleCoordinateInputBlur('cota_to', e.target.value)}
                        className="w-full bg-transparent text-slate-100 text-xs font-normal focus:outline-none font-mono text-center py-1.5"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Geometría y Orientación de Talud (Estandarizado a inputs de texto con formateo a punto ".") */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase block">Altura (m)</label>
                <input
                  type="text"
                  id="header-altura"
                  placeholder="Altura"
                  value={getInputValue('altura', header.altura)}
                  onChange={(e) => {
                    const limited = sanitizeDecimalInput(e.target.value, 2, 1, false);
                    handleChange('altura', limited);
                  }}
                  onBlur={(e) => {
                    touchField('header-altura')();
                    const val = e.target.value.trim();
                    if (val === '') {
                      handleChange('altura', undefined);
                      return;
                    }
                    const num = parseFloat(val);
                    handleChange('altura', isNaN(num) ? undefined : num);
                  }}
                  className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-100 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-violet-500/50 text-center"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase block">Dip Talud°</label>
                <input
                  type="text"
                  id="header-dip_talud"
                  placeholder="-90 a 90"
                  value={getInputValue('dip_talud', header.dip_talud)}
                  onChange={(e) => {
                    const limited = sanitizeDecimalInput(e.target.value, 2, 2, true);
                    handleChange('dip_talud', limited);
                  }}
                  onBlur={(e) => {
                    touchField('header-dip_talud')();
                    const val = e.target.value.trim();
                    if (val === '') {
                      handleChange('dip_talud', undefined);
                      return;
                    }
                    const num = parseFloat(val);
                    handleChange('dip_talud', isNaN(num) ? undefined : num);
                  }}
                  className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-100 text-xs font-normal focus:outline-none focus:ring-1 focus:ring-violet-500/50 text-center"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase block flex items-center justify-between">
                  <span>DipDir Talud°</span>
                  {HOLE_AUTO && (
                    <span className="text-[9px] bg-orange-500/10 text-orange-400 font-black px-1.5 py-0.5 rounded-full tracking-widest select-none">AUTO</span>
                  )}
                </label>
                {HOLE_AUTO ? (
                  <FormulaTooltipTrigger
                    formulaId="dip_dir_talud"
                    params={{ az_hole: calculated?.az_hole, val: calculated?.dip_dir_talud }}
                    position="bottom"
                    enabled={showFormulas}
                  >
                    <div
                      id="header-dipdir_talud"
                      title="Autocalculado: (AZ_Hole + 90) mod 360"
                      className="w-full border border-dashed border-orange-500/40 bg-orange-500/[0.04] rounded-lg px-3 py-1.5 text-xs font-bold text-center text-orange-400 cursor-not-allowed select-none"
                    >
                      {fmtAuto(calculated?.dip_dir_talud)}
                    </div>
                  </FormulaTooltipTrigger>
                ) : (
                  <input
                    type="text"
                    id="header-dipdir_talud"
                    placeholder="0-359"
                    value={getInputValue('dipdir_talud', header.dipdir_talud)}
                    onChange={(e) => {
                      const limited = sanitizeDecimalInput(e.target.value, 3, 2, false);
                      handleChange('dipdir_talud', limited);
                    }}
                    onBlur={(e) => {
                      touchField('header-dipdir_talud')();
                      const val = e.target.value.trim();
                      if (val === '') {
                        handleChange('dipdir_talud', undefined);
                        return;
                      }
                      const num = parseFloat(val);
                      handleChange('dipdir_talud', isNaN(num) ? undefined : num);
                    }}
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-100 text-xs font-normal focus:outline-none focus:ring-1 focus:ring-violet-500/50 text-center"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase block flex items-center justify-between">
                  <span>DIP°</span>
                  {HOLE_AUTO && (
                    <span className="text-[9px] bg-orange-500/10 text-orange-400 font-black px-1.5 py-0.5 rounded-full tracking-widest select-none">AUTO</span>
                  )}
                </label>
                {HOLE_AUTO ? (
                  <FormulaTooltipTrigger
                    formulaId="dip_hole"
                    params={{
                      cota_from: header.cota_from,
                      cota_to: header.cota_to,
                      largo: calculated?.largo,
                      val: calculated?.dip_hole
                    }}
                    position="bottom"
                    enabled={showFormulas}
                  >
                    <div
                      id="header-dip_hw"
                      title="Autocalculado: asin(ΔZ / L) × 180/π"
                      className="w-full border border-dashed border-orange-500/40 bg-orange-500/[0.04] rounded-lg px-3 py-1.5 text-xs font-bold text-center text-orange-400 cursor-not-allowed select-none"
                    >
                      {fmtAuto(calculated?.dip_hole)}
                    </div>
                  </FormulaTooltipTrigger>
                ) : (
                  <input
                    type="text"
                    id="header-dip_hw"
                    placeholder="-90-90"
                    value={getInputValue('dip_hw', header.dip_hw)}
                    onChange={(e) => {
                      const limited = sanitizeDecimalInput(e.target.value, 3, 2, true);
                      handleChange('dip_hw', limited);
                    }}
                    onBlur={(e) => {
                      touchField('header-dip_hw')();
                      const val = e.target.value.trim();
                      if (val === '') {
                        handleChange('dip_hw', undefined);
                        return;
                      }
                      const num = parseFloat(val);
                      handleChange('dip_hw', isNaN(num) ? undefined : num);
                    }}
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-100 text-xs font-normal focus:outline-none focus:ring-1 focus:ring-violet-500/50 text-center"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase block flex items-center justify-between">
                  <span>AZ_HOLE°</span>
                  {HOLE_AUTO && (
                    <span className="text-[9px] bg-orange-500/10 text-orange-400 font-black px-1.5 py-0.5 rounded-full tracking-widest select-none">AUTO</span>
                  )}
                </label>
                {HOLE_AUTO ? (
                  <FormulaTooltipTrigger
                    formulaId="az_hole"
                    params={{
                      este_from: header.este_from,
                      norte_from: header.norte_from,
                      este_to: header.este_to,
                      norte_to: header.norte_to,
                      val: calculated?.az_hole
                    }}
                    position="bottom"
                    enabled={showFormulas}
                  >
                    <div
                      id="header-az_hw"
                      title="Autocalculado: (atan2(ΔE, ΔN) × 180/π + 360) mod 360"
                      className="w-full border border-dashed border-orange-500/40 bg-orange-500/[0.04] rounded-lg px-3 py-1.5 text-xs font-bold text-center text-orange-400 cursor-not-allowed select-none"
                    >
                      {fmtAuto(calculated?.az_hole)}
                    </div>
                  </FormulaTooltipTrigger>
                ) : (
                  <input
                    type="text"
                    id="header-az_hw"
                    placeholder="0-359"
                    value={getInputValue('az_hw', header.az_hw)}
                    onChange={(e) => {
                      const limited = sanitizeDecimalInput(e.target.value, 3, 2, false);
                      handleChange('az_hw', limited);
                    }}
                    onBlur={(e) => {
                      touchField('header-az_hw')();
                      const val = e.target.value.trim();
                      if (val === '') {
                        handleChange('az_hw', undefined);
                        return;
                      }
                      const num = parseFloat(val);
                      handleChange('az_hw', isNaN(num) ? undefined : num);
                    }}
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-100 text-xs font-normal focus:outline-none focus:ring-1 focus:ring-violet-500/50 text-center"
                  />
                )}
              </div>
            </div>

          </div>

          {/* ========================================================
              COLUMNA DERECHA: LITOLOGÍA, METADATOS Y ZONIFICACIÓN (7 COLS)
              Con divisor vertical sutil e indentación horizontal
              ======================================================== */}
          <div className="lg:col-span-7 space-y-5 lg:border-l lg:border-navy-900 lg:pl-6">

            {/* Bloque Litológico con Selección Independiente y Validación Reactiva */}
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Lito 1</label>
                  <select
                    id="header-lito_1"
                    value={header.lito_1 || ''}
                    onChange={(e) => handleLito1Change(e.target.value)}
                    onBlur={touchField('header-lito_1')}
                    className={`w-full bg-navy-900/40 border rounded-lg px-2 py-1.5 text-slate-100 text-xs font-normal cursor-pointer text-center ${litoValidation.isInvalid ? 'border-amber-500/80 bg-amber-950/20 text-amber-300' : 'border-navy-700/70'
                      }`}
                  >
                    <option value="">— Lito 1 —</option>
                    {uniqueLito1.map(l => (
                      <option key={l} value={l} className="bg-navy-900 text-slate-100 text-xs">{l}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Lito 2</label>
                  <select
                    id="header-lito_2"
                    value={header.lito_2 || '-1'}
                    onChange={(e) => handleLito2Change(e.target.value)}
                    onBlur={touchField('header-lito_2')}
                    className={`w-full bg-navy-900/40 border rounded-lg px-2 py-1.5 text-xs font-normal cursor-pointer text-center ${litoValidation.isInvalid ? 'border-amber-500/80 bg-amber-950/20 text-amber-300' : 'border-navy-700/70 text-slate-100'
                      }`}
                  >
                    <option value="-1">— Lito 2 —</option>
                    {uniqueLito2.map(l => (
                      <option key={l} value={l} className="bg-navy-900 text-slate-100 text-xs">{l}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Lito 3</label>
                  <select
                    id="header-lito_3"
                    value={header.lito_3 || '-1'}
                    onChange={(e) => handleLito3Change(e.target.value)}
                    onBlur={touchField('header-lito_3')}
                    className={`w-full bg-navy-900/40 border rounded-lg px-2 py-1.5 text-xs font-normal cursor-pointer text-center ${litoValidation.isInvalid ? 'border-amber-500/80 bg-amber-950/20 text-amber-300' : 'border-navy-700/70 text-orange-400'
                      }`}
                  >
                    <option value="-1">— Lito 3 —</option>
                    {uniqueLito3.map(l => (
                      <option key={l} value={l} className="bg-navy-900 text-slate-100 text-xs">{l}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Unidad Litológica</label>
                  <div
                    title="Se deriva automáticamente de la combinación de litologías válida"
                    className={`w-full bg-navy-900/40 border rounded-lg px-2 py-1.5 text-xs font-normal text-center select-none ${litoValidation.isInvalid ? 'border-amber-500/80 bg-amber-950/20 text-amber-300' : 'border-navy-700/70 text-slate-100'
                      }`}
                  >
                    {header.unidad_litologica || '—'}
                  </div>
                </div>
              </div>

              {/* Banners Prominentes de Validación Litológica */}
              {litoValidation.isInvalid ? (
                <div className="p-4 rounded-xl bg-amber-950/80 border-2 border-amber-500/80 text-amber-200 text-xs space-y-3 shadow-[0_0_20px_rgba(245,158,11,0.2)] animate-fade-in">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-amber-500/20 border border-amber-500/40 text-amber-400 rounded-lg shrink-0">
                      <AlertTriangle size={20} className="stroke-[2.5]" />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-xs font-black text-amber-300 uppercase tracking-wide">
                        ¡COMBINACIÓN LITOLÓGICA INVÁLIDA O INCOMPATIBLE EN GEMA!
                      </h4>
                      <p className="text-xs text-amber-200/90 mt-1 font-semibold leading-relaxed">
                        {litoValidation.reason}
                      </p>
                    </div>
                  </div>

                  {/* Tarjeta Prominente de Recomendación de Catálogo con Botón Directo */}
                  <div className="bg-amber-500/15 border border-amber-500/40 rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-100">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <BookOpen size={16} className="text-amber-400 shrink-0" />
                      <span>
                        Se recomienda revisar el <strong>Catálogo Geomecánico de Referencia</strong> para verificar las combinaciones compatibles de <strong>Unidad Litológica, Lito 1, Lito 2 y Lito 3</strong>.
                      </span>
                    </div>
                    {onOpenCatalogs && (
                      <button
                        type="button"
                        onClick={onOpenCatalogs}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-navy-950 font-black text-xs transition-all shadow-[0_0_12px_rgba(245,158,11,0.3)] active:scale-95 shrink-0 self-end sm:self-auto"
                      >
                        <BookOpen size={14} />
                        <span>Ver Catálogo</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : litoValidation.incomplete ? (
                <div className="p-2 px-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs flex items-center gap-2 shadow-sm">
                  <Info size={16} className="text-sky-400 shrink-0" />
                  <span>Seleccione <strong>Lito 1</strong> y <strong>Lito 2</strong> para validar la combinación litológica. <strong>Lito 3</strong> puede quedar vacío si la combinación lo permite.</span>
                </div>
              ) : litoValidation.matchedItem ? (
                <div className="p-2 px-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center justify-between shadow-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                    <span>Combinación Válida GEMA: <strong>{litoValidation.matchedItem.grupo}</strong> (Lito 1: {litoValidation.matchedItem.unidad} | Lito 2: {litoValidation.matchedItem.litologia} | Lito 3: {litoValidation.matchedItem.codigo || '—'})</span>
                  </div>
                  {litoValidation.matchedItem.k !== undefined && (
                    <span className="bg-emerald-500/20 px-2.5 py-0.5 rounded-md text-xs font-bold text-emerald-300 border border-emerald-500/30">
                      Factor K: {litoValidation.matchedItem.k}
                    </span>
                  )}
                </div>
              ) : null}
            </div>

            {/* Divisor de Sección: Zonificación */}
            <div className="border-t border-navy-900/60 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Sector Geotécnico</label>
                  <input
                    type="text"
                    id="header-sect_geot"
                    value={header.sect_geot || ''}
                    onChange={(e) => handleSectGeotChange(e.target.value)}
                    onBlur={touchField('header-sect_geot')}
                    placeholder="Sector Geot."
                    maxLength={12}
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-200 text-xs font-normal focus:outline-none focus:ring-1 focus:ring-violet-500/50"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Intemperismo / Meteorización</label>
                  <select
                    id="header-intemperia"
                    value={header.intemperia || ''}
                    onChange={(e) => handleChange('intemperia', e.target.value)}
                    onBlur={touchField('header-intemperia')}
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-200 text-xs font-normal focus:outline-none focus:ring-1 focus:ring-violet-500/50 cursor-pointer"
                  >
                    <option value="" className="bg-navy-950 text-slate-500">— Seleccionar —</option>
                    {Object.entries(ALTERACION_CATALOG).map(([key, item]) => {
                      const parts = item.name.split(' — ');
                      const desc = parts[1] || item.name;
                      return (
                        <option key={key} value={key} className="bg-navy-950 text-slate-100 text-xs">
                          {key} ({desc})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Alteración</label>
                  <select
                    value={header.alteracion || header.alt_mapeo || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      handleChange('alteracion', val);
                      handleChange('alt_mapeo', val);
                    }}
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-3 py-1.5 text-slate-200 text-xs font-normal focus:outline-none focus:ring-1 focus:ring-violet-500/50 cursor-pointer"
                  >
                    <option value="" className="bg-navy-950 text-slate-500">— Seleccionar —</option>
                    {Object.entries(ALTERACION_CATALOG).map(([key, item]) => {
                      const parts = item.name.split(' — ');
                      const desc = parts[1] || item.name;
                      return (
                        <option key={key} value={key} className="bg-navy-950 text-slate-100 text-xs">
                          {key} ({desc})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>

            {/* Divisor de Sección: Metadatos y Control de Campaña */}
            <div className="border-t border-navy-900/60 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Campaña</label>
                  <select
                    id="header-campania"
                    value={header.campania !== undefined && header.campania !== null ? String(header.campania) : ''}
                    onChange={(e) => handleChange('campania', e.target.value === '' ? undefined : parseInt(e.target.value, 10))}
                    onBlur={touchField('header-campania')}
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-2 py-1.5 text-slate-200 text-xs text-center font-normal cursor-pointer focus:outline-none focus:ring-1 focus:ring-violet-500/50"
                  >
                    <option value="" className="bg-navy-950 text-slate-500">— Campaña —</option>
                    {CAMPANAS_HARDCODED.map(c => (
                      <option key={c.id} value={c.id} className="bg-navy-950 text-slate-100 text-xs">{c.label}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Fase</label>
                  <input
                    type="text"
                    id="header-fase"
                    inputMode="numeric"
                    value={header.fase || ''}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/\D/g, '').slice(0, 2);
                      handleChange('fase', cleaned === '' ? '' : parseInt(cleaned, 10));
                    }}
                    onBlur={touchField('header-fase')}
                    placeholder="Fase"
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-2 py-1.5 text-slate-200 text-xs text-center font-normal"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Nivel</label>
                  <input
                    type="text"
                    id="header-nivel"
                    value={header.nivel || ''}
                    onChange={(e) => {
                      const val = e.target.value.replace('-', '');
                      const limited = handleNumberInputLimit(val, 4, 2);
                      handleChange('nivel', limited);
                    }}
                    onBlur={touchField('header-nivel')}
                    placeholder="Nivel"
                    className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-2 py-1.5 text-slate-200 text-xs text-center font-normal"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Fecha</label>
                  <div className="relative">
                    <input
                      type="date"
                      id="header-fecha"
                      value={header.fecha || ''}
                      onChange={(e) => handleChange('fecha', e.target.value)}
                      onBlur={touchField('header-fecha')}
                      className="w-full bg-navy-900/40 border border-navy-700/70 rounded-lg px-2 py-1.5 text-slate-200 text-xs text-center font-normal cursor-pointer"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase block">Mapeador</label>
                  <MapeadorCombobox
                    inputId="header-mapeador"
                    value={header.mapeador || ''}
                    onChange={(val) => handleChange('mapeador', val)}
                    placeholder="Buscar o crear mapeador..."
                  />
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
