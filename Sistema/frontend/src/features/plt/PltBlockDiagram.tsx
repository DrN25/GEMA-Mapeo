import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Hammer,
  HelpCircle,
  Maximize2,
  MousePointerClick,
  Pickaxe,
  Ruler,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { FormulaTooltipTrigger } from '../../components/Common/FormulaTooltip';
import PltNumericField from './PltNumericField';
import { ISRM_PALETTE } from './pltApi';

type InspectPart = 'P' | 'D' | 'W' | 'L' | 'FRAC';

const INSPECT_TABS: { key: InspectPart; label: string }[] = [
  { key: 'P', label: 'P' },
  { key: 'D', label: 'D' },
  { key: 'W', label: 'W̄' },
  { key: 'L', label: 'L' },
  { key: 'FRAC', label: 'Rotura' },
];

const FRACTURE_CHIPS = [
  { code: 'M', label: 'M' },
  { code: 'E', label: 'E' },
  { code: 'C', label: 'C' },
  { code: 'M-E', label: 'M-E' },
  { code: 'E-M', label: 'E-M' },
] as const;

const DIRECTION_CHIPS = ['Pa', 'Pe', 'Pa/Pe', 'NA'] as const;

interface PltBlockDiagramProps {
  codigoMuestra?: string;
  d?: number | null;
  l?: number | null;
  w1?: number | null;
  w2?: number | null;
  w?: number | null;
  p?: number | null;
  deq?: number | null;
  factorF?: number | null;
  isMpa?: number | null;
  is50?: number | null;
  k?: number | null;
  ucs?: number | null;
  isrm?: string | null;
  denominacionIsrm?: string | null;
  direccion?: string | null;
  fractura?: string | null;
  showFormulas?: boolean;
  darkMode?: boolean;
  onPatchRow?: (patch: Record<string, any>) => void;
}

export default function PltBlockDiagram({
  codigoMuestra,
  d,
  l,
  w1,
  w2,
  w,
  p,
  deq,
  factorF,
  isMpa,
  is50,
  k,
  ucs,
  isrm,
  denominacionIsrm,
  direccion,
  fractura,
  showFormulas = true,
  darkMode = false,
  onPatchRow,
}: PltBlockDiagramProps) {
  const uid = useId().replace(/:/g, '');
  const [hoveredPart, setHoveredPart] = useState<InspectPart | null>(null);
  const [pinnedPart, setPinnedPart] = useState<InspectPart | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const activePart = hoveredPart ?? pinnedPart;

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [fullscreen]);

  const numD = typeof d === 'number' && d > 0 ? d : null;
  const numL = typeof l === 'number' && l > 0 ? l : null;
  const numW = typeof w === 'number' && w > 0 ? w : null;
  const numW1 = typeof w1 === 'number' && w1 > 0 ? w1 : numW;
  const numW2 = typeof w2 === 'number' && w2 > 0 ? w2 : numW;
  const numP = typeof p === 'number' && p > 0 ? p : null;

  const validLong = numL !== null && numD !== null ? numL >= numD : null;
  const validWidth =
    numD !== null && numW !== null ? numD > 0.3 * numW && numD < numW : null;

  const fCode = String(fractura || '').trim().toUpperCase();
  const fracColor =
    fCode === 'M'
      ? '#10b981'
      : fCode === 'E'
      ? '#f59e0b'
      : fCode === 'C' || fCode === 'M-E' || fCode === 'E-M'
      ? '#0ea5e9'
      : darkMode
      ? '#94a3b8'
      : '#64748b';

  const wellBg = darkMode ? '#060d1b' : '#eef3f8';
  const wellBorder = darkMode ? '#1e3354' : '#cbd5e1';
  const dimStroke = darkMode ? '#94a3b8' : '#475569';
  const dimText = darkMode ? '#e2e8f0' : '#0f172a';
  const prismStroke = darkMode ? '#64748b' : '#475569';
  const sideFill = darkMode ? '#1e293b' : '#cbd5e1';
  const platenFill = darkMode ? '#94a3b8' : '#64748b';
  const platenStroke = darkMode ? '#cbd5e1' : '#334155';

  const isrmCode = String(isrm || '').trim().toUpperCase();
  const isrmInfo = ISRM_PALETTE[isrmCode] || ISRM_PALETTE['Sin clase'];
  const isrmBadge = isrmInfo.badge;
  const IsrmIcon =
    isrmCode === 'R0' || isrmCode === 'R1'
      ? ShieldAlert
      : isrmCode === 'R2' || isrmCode === 'R3'
      ? Hammer
      : isrmCode === 'R4' || isrmCode === 'R5' || isrmCode === 'R6'
      ? ShieldCheck
      : isrmCode === 'SUELO'
      ? CircleDashed
      : Pickaxe;

  const inspectDetails: Record<InspectPart, { title: string; metric: string; body: string }> = {
    P: {
      title: 'Carga Puntual (P)',
      metric: numP !== null ? `${numP.toFixed(2)} kN` : 'Sin carga',
      body:
        numP !== null
          ? `Conos ASTM D5731 (60°)${
              numP > 60
                ? ' · > 60 kN exige observación'
                : numP > 55
                ? ' · > 55 kN precaución'
                : ' · Carga dentro de rango operativo'
            }`
          : 'Fuerza aplicada entre puntas cónicas hasta la rotura (kN)',
    },
    D: {
      title: 'Espesor entre Puntas (D)',
      metric: numD !== null ? `${numD.toFixed(2)} cm` : 'Sin espesor',
      body:
        numW !== null
          ? `Intervalo válido 0.3·W̄ < D < W̄ (${(0.3 * numW).toFixed(2)} – ${numW.toFixed(2)} cm)`
          : 'Distancia D medida entre ambas puntas cónicas (cm)',
    },
    W: {
      title: 'Ancho Promedio (W̄)',
      metric: numW !== null ? `${numW.toFixed(2)} cm` : 'Sin ancho',
      body:
        numW !== null
          ? `Promedio (W1 + W2) / 2 · W1: ${numW1?.toFixed(2) ?? '—'} cm · W2: ${
              numW2?.toFixed(2) ?? '—'
            } cm`
          : 'Promedio de las dos caras transversales W1 y W2 (cm)',
    },
    L: {
      title: 'Longitud Libre (L)',
      metric: numL !== null ? `${numL.toFixed(2)} cm` : 'Sin longitud',
      body:
        numD !== null
          ? `Norma L ≥ D (borde libre mín. 0.5·D = ${(0.5 * numD).toFixed(2)} cm)`
          : 'Longitud axial total L de la probeta irregular (L ≥ D)',
    },
    FRAC: {
      title: `Modo de Rotura · ${fCode || 'Sin clasificar'}`,
      metric: direccion ? `Dir: ${direccion}` : 'Sin dirección',
      body:
        fCode === 'M'
          ? 'Rotura neta por matriz intacta (válida para estimar UCS)'
          : fCode === 'E'
          ? 'Rotura controlada por discontinuidad preexistente'
          : fCode
          ? 'Rotura combinada matriz / estructura'
          : 'Selecciona el tipo de fractura (M, E, C, M-E, E-M)',
    },
  };

  const togglePinPart = (part: InspectPart) => {
    setPinnedPart((prev) => (prev === part ? null : part));
  };

  const renderIsoSvg = (large: boolean) => {
    const ratioW =
      numW && numD ? Math.max(0.65, Math.min(2.2, numW / Math.max(numD, 0.1))) : 1.45;
    const ratioL =
      numL && numD ? Math.max(0.85, Math.min(2.4, numL / Math.max(numD, 0.1))) : 1.7;

    const vbW = large ? 320 : 284;
    const vbH = large ? 196 : 166;

    const scale = large ? 1.05 : 0.92;
    const boxW = Math.round(Math.min(126, Math.max(64, 62 * ratioW)) * scale);
    const boxH = Math.round(
      Math.min(68, Math.max(36, 68 / Math.max(0.9, ratioW * 0.58))) * scale
    );
    const depthX = Math.round(Math.min(42, Math.max(22, 18 * ratioL)) * scale);
    const depthY = Math.round(depthX * 0.5);

    const cx = vbW / 2 - 4;
    const cy = vbH / 2 + 8;
    const x0 = cx - boxW / 2 - depthX / 3;
    const y0 = cy - boxH / 2 + depthY / 3;

    const skew =
      numW1 && numW2 ? Math.max(-10, Math.min(10, (numW2 - numW1) * 2.1)) * scale : 0;

    const coneH = large ? 13 : 10;
    const coneW = large ? 7.5 : 5.5;
    const midX = x0 + boxW / 2;
    const arrowLen = large ? 20 : 15;

    const isHi = (part: InspectPart) => activePart === part;
    const gId = `${uid}-${large ? 'lg' : 'sm'}`;

    return (
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className={`w-full select-none rounded-lg border ${
          large ? 'h-full max-h-[205px]' : 'max-h-[172px]'
        }`}
        style={{ background: wellBg, borderColor: wellBorder }}
        role="img"
        aria-label="Diagrama isométrico del bloque irregular PLT"
        onMouseLeave={() => setHoveredPart(null)}
      >
        <defs>
          <linearGradient id={`${gId}-front`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={darkMode ? '#334155' : '#f1f5f9'} />
            <stop offset="100%" stopColor={darkMode ? '#1e293b' : '#cbd5e1'} />
          </linearGradient>
          <linearGradient id={`${gId}-top`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={darkMode ? '#475569' : '#ffffff'} />
            <stop offset="100%" stopColor={darkMode ? '#334155' : '#e2e8f0'} />
          </linearGradient>
        </defs>

        {/* Eje axial de referencia */}
        <line
          x1={midX}
          y1={y0 - coneH - arrowLen - 6}
          x2={midX}
          y2={y0 + boxH + coneH + 10}
          stroke={dimStroke}
          strokeOpacity={0.28}
          strokeDasharray="3 3"
          strokeWidth={1}
        />

        {/* Cara superior */}
        <polygon
          points={`${x0},${y0} ${x0 + depthX},${y0 - depthY} ${x0 + boxW + depthX + skew},${y0 - depthY} ${x0 + boxW},${y0}`}
          fill={`url(#${gId}-top)`}
          stroke={isHi('L') || isHi('W') ? '#0ea5e9' : prismStroke}
          strokeWidth={isHi('L') || isHi('W') ? 2.2 : 1.3}
        />

        {/* Cara lateral derecha */}
        <polygon
          points={`${x0 + boxW},${y0} ${x0 + boxW + depthX + skew},${y0 - depthY} ${x0 + boxW + depthX + skew},${y0 + boxH - depthY} ${x0 + boxW},${y0 + boxH}`}
          fill={sideFill}
          stroke={isHi('L') ? '#0ea5e9' : prismStroke}
          strokeWidth={isHi('L') ? 2.2 : 1.3}
        />

        {/* Cara frontal */}
        <rect
          x={x0}
          y={y0}
          width={boxW}
          height={boxH}
          rx={2}
          fill={`url(#${gId}-front)`}
          stroke={isHi('D') || isHi('W') ? '#0ea5e9' : prismStroke}
          strokeWidth={isHi('D') || isHi('W') ? 2.3 : 1.5}
        />

        {/* Traza de fractura */}
        <g
          className="cursor-pointer"
          onMouseEnter={() => setHoveredPart('FRAC')}
          onClick={() => togglePinPart('FRAC')}
        >
          <line
            x1={midX}
            y1={y0 - 2}
            x2={midX + (fCode === 'E' ? 8 * scale : 0)}
            y2={y0 + boxH + 2}
            stroke="transparent"
            strokeWidth={14}
          />
          <path
            d={`M ${midX} ${y0 - 1} L ${midX + (fCode === 'E' ? 4 : -2) * scale} ${
              y0 + boxH * 0.35
            } L ${midX + (fCode === 'E' ? 6 : 2) * scale} ${
              y0 + boxH * 0.68
            } L ${midX + (fCode === 'E' ? 9 : 0) * scale} ${y0 + boxH + 1}`}
            fill="none"
            stroke={fracColor}
            strokeWidth={isHi('FRAC') ? 3.4 : 2.3}
            strokeDasharray={fCode === 'M' ? undefined : '4 2.5'}
            strokeLinecap="round"
          />
        </g>

        {/* Puntas cónicas metálicas ASTM 60° + vector único de fuerza P (sin doble flecha roja) */}
        <g
          className="cursor-pointer"
          onMouseEnter={() => setHoveredPart('P')}
          onClick={() => togglePinPart('P')}
        >
          <rect
            x={midX - 38}
            y={y0 - coneH - arrowLen - 22}
            width={76}
            height={boxH + coneH * 2 + arrowLen + 26}
            fill="transparent"
          />

          {/* Platina cónica superior de acero */}
          <rect
            x={midX - coneW}
            y={y0 - coneH - 3}
            width={coneW * 2}
            height={3.2}
            rx={1}
            fill={platenFill}
            stroke={platenStroke}
            strokeWidth={0.8}
          />
          <polygon
            points={`${midX},${y0} ${midX - coneW},${y0 - coneH} ${midX + coneW},${y0 - coneH}`}
            fill={isHi('P') ? '#0ea5e9' : platenFill}
            stroke={platenStroke}
            strokeWidth={0.9}
          />

          {/* Vector único de carga P (astil + una sola cabeza de flecha roja) */}
          <line
            x1={midX}
            y1={y0 - coneH - arrowLen - 4}
            x2={midX}
            y2={y0 - coneH - 9}
            stroke="#ef4444"
            strokeWidth={isHi('P') ? 3 : 2.2}
            strokeLinecap="round"
          />
          <polygon
            points={`${midX},${y0 - coneH - 4} ${midX - 4.2},${y0 - coneH - 11} ${midX + 4.2},${y0 - coneH - 11}`}
            fill="#ef4444"
          />

          {/* Platina cónica inferior de apoyo (acero) */}
          <polygon
            points={`${midX},${y0 + boxH} ${midX - coneW},${y0 + boxH + coneH} ${midX + coneW},${y0 + boxH + coneH}`}
            fill={isHi('P') ? '#0ea5e9' : platenFill}
            stroke={platenStroke}
            strokeWidth={0.9}
          />
          <rect
            x={midX - coneW}
            y={y0 + boxH + coneH}
            width={coneW * 2}
            height={3.2}
            rx={1}
            fill={platenFill}
            stroke={platenStroke}
            strokeWidth={0.8}
          />

          <text
            x={midX}
            y={y0 - coneH - arrowLen - 9}
            textAnchor="middle"
            fontSize={large ? 11 : 10}
            fontWeight="800"
            fill={darkMode ? '#fca5a5' : '#b91c1c'}
            fontFamily="monospace"
          >
            P = {numP !== null ? `${numP.toFixed(2)} kN` : '—'}
          </text>
        </g>

        {/* Cota D */}
        <g
          className="cursor-pointer"
          onMouseEnter={() => setHoveredPart('D')}
          onClick={() => togglePinPart('D')}
        >
          <rect x={x0 - 52} y={y0 - 4} width={48} height={boxH + 8} fill="transparent" />
          <line
            x1={x0 - 12}
            y1={y0}
            x2={x0 - 12}
            y2={y0 + boxH}
            stroke={isHi('D') ? '#0ea5e9' : dimStroke}
            strokeWidth={isHi('D') ? 2.1 : 1.2}
          />
          <line x1={x0 - 16} y1={y0} x2={x0 - 8} y2={y0} stroke={isHi('D') ? '#0ea5e9' : dimStroke} strokeWidth={1.2} />
          <line x1={x0 - 16} y1={y0 + boxH} x2={x0 - 8} y2={y0 + boxH} stroke={isHi('D') ? '#0ea5e9' : dimStroke} strokeWidth={1.2} />
          <text
            x={x0 - 18}
            y={y0 + boxH / 2 + 4}
            textAnchor="end"
            fontSize={large ? 10.5 : 10}
            fontWeight="800"
            fill={isHi('D') ? '#0284c7' : dimText}
            fontFamily="monospace"
          >
            D:{numD !== null ? `${numD}` : '—'}
          </text>
        </g>

        {/* Cota W̄ */}
        <g
          className="cursor-pointer"
          onMouseEnter={() => setHoveredPart('W')}
          onClick={() => togglePinPart('W')}
        >
          <rect x={x0 - 4} y={y0 + boxH + 10} width={boxW + 8} height={26} fill="transparent" />
          <line
            x1={x0}
            y1={y0 + boxH + 18}
            x2={x0 + boxW}
            y2={y0 + boxH + 18}
            stroke={isHi('W') ? '#0ea5e9' : dimStroke}
            strokeWidth={isHi('W') ? 2.1 : 1.2}
          />
          <line x1={x0} y1={y0 + boxH + 14} x2={x0} y2={y0 + boxH + 22} stroke={isHi('W') ? '#0ea5e9' : dimStroke} strokeWidth={1.2} />
          <line x1={x0 + boxW} y1={y0 + boxH + 14} x2={x0 + boxW} y2={y0 + boxH + 22} stroke={isHi('W') ? '#0ea5e9' : dimStroke} strokeWidth={1.2} />
          <text
            x={midX}
            y={y0 + boxH + (large ? 32 : 31)}
            textAnchor="middle"
            fontSize={large ? 10.5 : 10}
            fontWeight="800"
            fill={isHi('W') ? '#0284c7' : dimText}
            fontFamily="monospace"
          >
            W̄:{numW !== null ? `${numW.toFixed(2)} cm` : '—'}
          </text>
        </g>

        {/* Cota L */}
        <g
          className="cursor-pointer"
          onMouseEnter={() => setHoveredPart('L')}
          onClick={() => togglePinPart('L')}
        >
          <line
            x1={x0 + boxW + 8}
            y1={y0 + boxH + 4}
            x2={x0 + boxW + depthX + 8 + skew}
            y2={y0 + boxH - depthY + 4}
            stroke={isHi('L') ? '#0ea5e9' : dimStroke}
            strokeWidth={isHi('L') ? 2.2 : 1.2}
          />
          <line
            x1={x0 + boxW + 8}
            y1={y0 + boxH + 4}
            x2={x0 + boxW + depthX + 8 + skew}
            y2={y0 + boxH - depthY + 4}
            stroke="transparent"
            strokeWidth={16}
          />
          <text
            x={x0 + boxW + depthX / 2 + 15}
            y={y0 + boxH - depthY / 2 + 12}
            textAnchor="start"
            fontSize={large ? 10.5 : 10}
            fontWeight="800"
            fill={isHi('L') ? '#0284c7' : dimText}
            fontFamily="monospace"
          >
            L:{numL !== null ? `${numL}` : '—'}
          </text>
        </g>
      </svg>
    );
  };

  /** Panel fijo de inspección debajo del diagrama (nunca cubre el SVG). Responde a hover o clic. */
  const renderInspectorPanel = (compact: boolean) => {
    const detail = activePart ? inspectDetails[activePart] : null;
    return (
      <div className={`plt-inspector-box rounded-xl border p-2.5 flex flex-col justify-start gap-2.5 ${compact ? '' : 'h-full'}`}>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            <MousePointerClick size={11} className="text-sky-500" />
            <span>Inspección</span>
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {INSPECT_TABS.map((t) => {
              const selected = activePart === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onMouseEnter={() => setHoveredPart(t.key)}
                  onMouseLeave={() => setHoveredPart(null)}
                  onClick={() => togglePinPart(t.key)}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'plt-toggle-idle'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className={`${compact ? 'min-h-[42px]' : 'min-h-[38px]'} flex flex-col justify-center`}>
          {detail ? (
            <>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-sky-600 dark:text-sky-400 truncate">
                  {detail.title}
                </span>
                <span className="shrink-0 font-mono font-black text-slate-100">
                  {detail.metric}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-slate-400 mt-0.5">
                {detail.body}
              </p>
            </>
          ) : (
            <p className="text-[11px] leading-snug text-slate-400">
              Pasa el cursor o haz clic sobre <strong className="font-semibold text-slate-300">P, D, W̄, L</strong> o la traza de rotura para inspeccionar su criterio ASTM D5731.
            </p>
          )}
        </div>
      </div>
    );
  };

  /** Gauge normativo limpio en HTML/CSS (reemplaza el SVG escalado con texto gigante). */
  const renderNormativeGauges = () => {
    const scaleMaxW = numW ? Math.max(numW * 1.25, numD ? numD * 1.15 : 0) : 15;
    const toPctW = (v: number) => Math.min(98, Math.max(2, (v / scaleMaxW) * 100));
    const wMinPct = numW !== null ? toPctW(0.3 * numW) : 25;
    const wMaxPct = numW !== null ? toPctW(numW) : 80;
    const dPosPct = numD !== null ? toPctW(numD) : null;

    const maxLD = Math.max(numL ?? 0, numD ?? 0, 1);
    const dReqPct = numD !== null ? Math.min(100, (numD / (maxLD * 1.15)) * 100) : 0;
    const lFillPct = numL !== null ? Math.min(100, (numL / (maxLD * 1.15)) * 100) : 0;

    return (
      <div className="space-y-3.5">
        {/* Gauge 1: Ventana Espesor / Ancho */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-200">
              Relación Espesor / Ancho <span className="font-mono text-slate-400">(0.3·W̄ &lt; D &lt; W̄)</span>
            </span>
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${
                validWidth === null
                  ? 'plt-computed-neutral'
                  : validWidth
                  ? 'plt-computed-emerald'
                  : 'plt-computed-red'
              }`}
            >
              {numD !== null
                ? `D = ${numD.toFixed(2)} cm · ${validWidth ? 'En rango' : validWidth === false ? 'Fuera' : 'Falta W̄'}`
                : 'Completa D y W̄'}
            </span>
          </div>

          <div
            className="relative h-4 w-full overflow-hidden rounded-full border"
            style={{ background: wellBg, borderColor: wellBorder }}
          >
            {/* Zonas laterales fuera de norma */}
            <div
              className="absolute inset-0"
              style={{
                background: darkMode ? 'rgba(239, 68, 68, 0.14)' : 'rgba(244, 63, 94, 0.10)',
              }}
            />
            {/* Banda verde normativa */}
            <div
              className="absolute top-0 bottom-0 border-x-2 border-emerald-500 transition-all"
              style={{
                left: `${wMinPct}%`,
                width: `${Math.max(4, wMaxPct - wMinPct)}%`,
                background: darkMode ? 'rgba(16, 185, 129, 0.28)' : 'rgba(16, 185, 129, 0.24)',
              }}
            />
            {/* Posición actual de D */}
            {dPosPct !== null && (
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all"
                style={{ left: `${dPosPct}%` }}
              >
                <span
                  className={`block h-3 w-3 rounded-full border-2 border-white shadow-sm ${
                    validWidth ? 'bg-sky-500' : 'bg-rose-500'
                  }`}
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between font-mono text-[11px] font-semibold text-slate-400">
            <span>0 cm</span>
            <span className="text-emerald-600 dark:text-emerald-400">
              Mín 0.3·W̄: {numW !== null ? `${(0.3 * numW).toFixed(2)} cm` : '—'}
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              Máx W̄: {numW !== null ? `${numW.toFixed(2)} cm` : '—'}
            </span>
          </div>
        </div>

        {/* Gauge 2: Longitud mínima al borde libre */}
        <div className="space-y-1 border-t border-navy-800/40 pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-200">
              Longitud Libre al Borde <span className="font-mono text-slate-400">(L ≥ D · L/2 ≥ 0.5·D)</span>
            </span>
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${
                validLong === null
                  ? 'plt-computed-neutral'
                  : validLong
                  ? 'plt-computed-emerald'
                  : 'plt-computed-red'
              }`}
            >
              {numL !== null && numD !== null
                ? `L ${numL.toFixed(2)} ${validLong ? '≥' : '<'} D ${numD.toFixed(2)} cm`
                : 'Completa L y D'}
            </span>
          </div>

          <div
            className="relative h-3.5 w-full overflow-hidden rounded-full border"
            style={{ background: wellBg, borderColor: wellBorder }}
          >
            {numD !== null && (
              <div
                className="absolute top-0 bottom-0 left-0 border-r-2 border-amber-500/80 transition-all"
                style={{
                  width: `${dReqPct}%`,
                  background: darkMode ? 'rgba(245, 158, 11, 0.20)' : 'rgba(245, 158, 11, 0.16)',
                }}
              />
            )}
            {numL !== null && (
              <div
                className={`absolute top-0.5 bottom-0.5 left-0 rounded-full transition-all ${
                  validLong === false ? 'bg-rose-500/85' : 'bg-emerald-500/85'
                }`}
                style={{ width: `${lFillPct}%` }}
              />
            )}
          </div>

          <div className="flex items-center justify-between font-mono text-[11px] font-semibold text-slate-400">
            <span>
              D requerido: {numD !== null ? `${numD.toFixed(2)} cm` : '—'}
            </span>
            <span>
              L actual: {numL !== null ? `${numL.toFixed(2)} cm` : '—'}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const statusPill = (ok: boolean | null, label: string, detail: string) => {
    if (ok === null) {
      return (
        <div className="plt-computed-neutral flex items-center justify-between gap-2 rounded-lg border border-dashed px-2.5 py-1.5 text-[11px]">
          <span className="flex items-center gap-1.5 font-semibold">
            <HelpCircle size={13} className="opacity-75" />
            <span>{label}</span>
          </span>
          <span className="font-mono text-[10px] font-bold">—</span>
        </div>
      );
    }
    return (
      <div
        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
          ok ? 'plt-computed-emerald' : 'plt-computed-red'
        }`}
      >
        <span className="flex items-center gap-1.5">
          {ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
          <span>{label}</span>
        </span>
        <span className="font-mono text-[10px] font-black">{detail}</span>
      </div>
    );
  };

  return (
    <>
      <div className="plt-section-card rounded-xl border p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-sky-500/35 bg-sky-500/15 text-sky-600 dark:text-sky-300">
              <Ruler size={13} />
            </span>
            <span className="truncate text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
              Diagrama del Bloque
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {direccion && (
              <span className="plt-toggle-idle rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold">
                Dir: {direccion}
              </span>
            )}
            {/* Botón únicamente con icono idéntico a FullscreenButton de Logueo */}
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              title="Abrir diagrama en pantalla completa"
              aria-label="Abrir diagrama en pantalla completa"
              className="plt-toggle-idle inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border shadow-sm transition-colors hover:border-cyan-500/60 hover:text-cyan-500 cursor-pointer"
            >
              <Maximize2 size={14} />
            </button>
          </div>
        </div>

        {renderIsoSvg(false)}

        {/* Sección fija de inspección fuera del diagrama SVG (llena verticalmente y evita tapar la figura) */}
        {renderInspectorPanel(true)}

        {/* Campos autocalculados estilo ComputedField de Logueo con tooltip de fórmula en hover */}
        <div className="plt-subblock-surface rounded-xl border p-2.5 space-y-2">
          <div className="grid grid-cols-3 gap-2 text-left">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Ancho W̄
              </span>
              <FormulaTooltipTrigger
                formulaId="plt_ancho_w"
                params={{
                  w1: numW1 ?? '—',
                  w2: numW2 ?? '—',
                  val: numW !== null ? numW.toFixed(2) : '—',
                }}
                position="top"
                enabled={showFormulas}
              >
                <div
                  aria-readonly="true"
                  className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center gap-1 font-mono cursor-help ${
                    numW !== null ? 'plt-computed-slate' : 'plt-computed-neutral'
                  }`}
                >
                  <span className="text-xs font-black tabular-nums">
                    {numW !== null ? numW.toFixed(2) : '—'}
                  </span>
                  {numW !== null && <span className="text-[10px] font-bold opacity-80 font-sans">cm</span>}
                </div>
              </FormulaTooltipTrigger>
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Deq
              </span>
              <FormulaTooltipTrigger
                formulaId="plt_diam_equiv"
                params={{
                  d: numD ?? '—',
                  w: numW !== null ? numW.toFixed(2) : '—',
                  val: typeof deq === 'number' ? deq.toFixed(4) : '—',
                }}
                position="top"
                enabled={showFormulas}
              >
                <div
                  aria-readonly="true"
                  className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center gap-1 font-mono cursor-help ${
                    typeof deq === 'number' ? 'plt-computed-cyan' : 'plt-computed-neutral'
                  }`}
                >
                  <span className="text-xs font-black tabular-nums">
                    {typeof deq === 'number' ? deq.toFixed(2) : '—'}
                  </span>
                  {typeof deq === 'number' && <span className="text-[10px] font-bold opacity-80 font-sans">cm</span>}
                </div>
              </FormulaTooltipTrigger>
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Factor F
              </span>
              <FormulaTooltipTrigger
                formulaId="plt_f_factor"
                params={{
                  de: typeof deq === 'number' ? deq : '—',
                  val: typeof factorF === 'number' ? factorF.toFixed(4) : '—',
                }}
                position="top"
                enabled={showFormulas}
              >
                <div
                  aria-readonly="true"
                  className={`h-[34px] rounded-lg border-[1.5px] border-dashed px-2 flex items-center justify-center gap-1 font-mono cursor-help ${
                    typeof factorF === 'number' ? 'plt-computed-amber' : 'plt-computed-neutral'
                  }`}
                >
                  <span className="text-xs font-black tabular-nums">
                    {typeof factorF === 'number' ? factorF.toFixed(3) : '—'}
                  </span>
                </div>
              </FormulaTooltipTrigger>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <FormulaTooltipTrigger
              formulaId="plt_valida_long"
              params={{
                l: numL ?? '—',
                d: numD ?? '—',
                val: validLong === null ? '—' : validLong ? 'SÍ' : 'NO',
              }}
              position="top"
              enabled={showFormulas}
            >
              <div className="cursor-help">
                {statusPill(validLong, 'Long. (L ≥ D)', validLong ? 'SÍ' : 'NO')}
              </div>
            </FormulaTooltipTrigger>
            <FormulaTooltipTrigger
              formulaId="plt_valida_ancho"
              params={{
                d: numD ?? '—',
                w: numW !== null ? numW.toFixed(2) : '—',
                val: validWidth === null ? '—' : validWidth ? 'SÍ' : 'NO',
              }}
              position="top"
              enabled={showFormulas}
            >
              <div className="cursor-help">
                {statusPill(validWidth, 'Ancho (0.3W<D<W)', validWidth ? 'SÍ' : 'NO')}
              </div>
            </FormulaTooltipTrigger>
          </div>
        </div>
      </div>

      {/* Modal Fullscreen estilo EstOrientationDiagram de Logueo (sin modal flotante sobre SVG ni letras gigantes) */}
      {fullscreen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Geometría e Inspección de Probeta PLT Irregular"
            onClick={() => setFullscreen(false)}
            className="fixed inset-0 view-modal z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6 backdrop-blur-md animate-fade-in text-left"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="plt-modal-panel flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
            >
              <div className="plt-modal-header flex items-center justify-between gap-3 border-b px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-lg border border-sky-500/35 bg-sky-500/15 p-1.5 text-sky-500">
                    <Ruler size={17} />
                  </span>
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-wider text-slate-100">
                      Geometría e Inspección de Probeta PLT Irregular
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Norma ASTM D5731 / ISRM · {codigoMuestra || 'Ensayo actual'}
                    </p>
                  </div>
                  <span className={`ml-2 rounded border px-2 py-0.5 font-mono text-xs font-black ${isrmBadge}`}>
                    {isrm || '—'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFullscreen(false)}
                  className="plt-toggle-idle rounded-lg border p-1.5 transition-colors cursor-pointer"
                  aria-label="Cerrar modal"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="plt-workwell grid gap-3 overflow-y-auto p-3.5 sm:p-4 lg:grid-cols-12 items-start">
                {/* Columna Izquierda: Perspectiva 3D con Inspector lateral + Ventanas Normativas compactas */}
                <div className="space-y-3 lg:col-span-7">
                  <div className="plt-section-card rounded-xl border p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      <span>1. Perspectiva Isométrica 3D y Puntas ASTM (60°)</span>
                      <span className="font-mono text-sky-500">
                        {fractura ? `Rotura ${fractura}` : 'Sin rotura'}
                      </span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-12 items-stretch">
                      <div className="md:col-span-7 flex items-center justify-center">
                        {renderIsoSvg(true)}
                      </div>
                      <div className="md:col-span-5">
                        {renderInspectorPanel(false)}
                      </div>
                    </div>
                  </div>

                  <div className="plt-section-card rounded-xl border p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      <span>2. Ventanas Normativas de Geometría</span>
                      <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-500">
                        ASTM D5731
                      </span>
                    </div>

                    <div className="plt-subblock-surface rounded-xl border p-3">
                      {renderNormativeGauges()}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <FormulaTooltipTrigger
                        formulaId="plt_valida_long"
                        params={{
                          l: numL ?? '—',
                          d: numD ?? '—',
                          val: validLong === null ? '—' : validLong ? 'SÍ' : 'NO',
                        }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div className="cursor-help">
                          {statusPill(validLong, 'Válida Long. (L ≥ D)', validLong ? 'SÍ' : 'NO')}
                        </div>
                      </FormulaTooltipTrigger>
                      <FormulaTooltipTrigger
                        formulaId="plt_valida_ancho"
                        params={{
                          d: numD ?? '—',
                          w: numW !== null ? numW.toFixed(2) : '—',
                          val: validWidth === null ? '—' : validWidth ? 'SÍ' : 'NO',
                        }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div className="cursor-help">
                          {statusPill(validWidth, 'Válida Ancho (0.3W<D<W)', validWidth ? 'SÍ' : 'NO')}
                        </div>
                      </FormulaTooltipTrigger>
                    </div>
                  </div>
                </div>

                {/* Columna Derecha: Ajuste Sincronizado + Cálculo Geomecánico */}
                <div className="space-y-3 lg:col-span-5">
                  <div className="plt-section-card rounded-xl border p-3.5 space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
                      Ajuste Numérico Sincronizado
                    </h4>
                    <div className="plt-subblock-surface rounded-xl border p-2.5 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <PltNumericField
                          field="espesor_d"
                          label="Espesor D"
                          unit="cm"
                          value={d}
                          min={0.01}
                          max={200}
                          step={0.1}
                          showStepper
                          onCommit={(val) => onPatchRow && onPatchRow({ espesor_d: val })}
                        />
                        <PltNumericField
                          field="longitud_l"
                          label="Longitud L"
                          unit="cm"
                          value={l}
                          min={0.01}
                          max={200}
                          step={0.1}
                          showStepper
                          onCommit={(val) => onPatchRow && onPatchRow({ longitud_l: val })}
                        />
                        <PltNumericField
                          field="ancho_w1"
                          label="Ancho W1"
                          unit="cm"
                          value={w1}
                          min={0.01}
                          max={200}
                          step={0.1}
                          showStepper
                          onCommit={(val) => onPatchRow && onPatchRow({ ancho_w1: val })}
                        />
                        <PltNumericField
                          field="ancho_w2"
                          label="Ancho W2"
                          unit="cm"
                          value={w2}
                          min={0.01}
                          max={200}
                          step={0.1}
                          showStepper
                          onCommit={(val) => onPatchRow && onPatchRow({ ancho_w2: val })}
                        />
                        <div className="col-span-2">
                          <PltNumericField
                            field="fuerza_p"
                            label="Fuerza P"
                            unit="kN"
                            value={p}
                            min={0.01}
                            max={250}
                            step={0.25}
                            showStepper
                            accent={numP !== null && numP > 60 ? 'amber' : 'default'}
                            warning={
                              numP !== null && numP > 60
                                ? '> 60 kN: obligatorio documentar en Observaciones'
                                : numP !== null && numP > 55
                                ? 'Carga elevada (55–60 kN)'
                                : null
                            }
                            onCommit={(val) => onPatchRow && onPatchRow({ fuerza_p: val })}
                          />
                        </div>
                      </div>

                      {onPatchRow && (
                        <div className="grid grid-cols-2 gap-3 border-t border-navy-800/40 pt-3">
                          <div className="space-y-1.5">
                            <span className="block text-[10px] font-bold uppercase text-slate-400">
                              Dirección
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {DIRECTION_CHIPS.map((code) => (
                                <button
                                  key={code}
                                  type="button"
                                  onClick={() => onPatchRow({ direccion_rotura: code })}
                                  className={`rounded-md border px-2 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                                    String(direccion || '').toUpperCase() === code.toUpperCase()
                                      ? 'border-sky-500 bg-sky-600 text-white'
                                      : 'plt-toggle-idle'
                                  }`}
                                >
                                  {code}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <span className="block text-[10px] font-bold uppercase text-slate-400">
                              Tipo Fractura
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {FRACTURE_CHIPS.map((f) => (
                                <button
                                  key={f.code}
                                  type="button"
                                  onClick={() => onPatchRow({ tipo_fractura: f.code })}
                                  className={`rounded-md border px-2 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                                    fCode === f.code
                                      ? f.code === 'M'
                                        ? 'border-emerald-500 bg-emerald-600 text-white'
                                        : 'border-amber-500 bg-amber-600 text-white'
                                      : 'plt-toggle-idle'
                                  }`}
                                >
                                  {f.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="plt-section-card rounded-xl border p-3.5 space-y-2.5 text-xs">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
                      Cálculo Geomecánico en Vivo
                    </h4>
                    <div className="plt-subblock-surface rounded-xl border p-2.5 space-y-1 font-mono text-[11px]">
                      <FormulaTooltipTrigger
                        formulaId="plt_ancho_w"
                        params={{ w1: numW1 ?? '—', w2: numW2 ?? '—', val: numW !== null ? numW.toFixed(2) : '—' }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div className="plt-formula-row flex justify-between gap-2 cursor-help rounded px-2 py-1">
                          <span className="text-slate-400">W̄ = (W1 + W2) / 2</span>
                          <span className="font-bold text-slate-100">
                            {numW !== null ? `${numW.toFixed(2)} cm` : '—'}
                          </span>
                        </div>
                      </FormulaTooltipTrigger>
                      <FormulaTooltipTrigger
                        formulaId="plt_diam_equiv"
                        params={{ d: numD ?? '—', w: numW !== null ? numW.toFixed(2) : '—', val: typeof deq === 'number' ? deq.toFixed(4) : '—' }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div className="plt-formula-row flex justify-between gap-2 cursor-help rounded px-2 py-1">
                          <span className="text-slate-400">De = √(4·D·W̄ / π)</span>
                          <span className="font-bold text-sky-600 dark:text-sky-400">
                            {typeof deq === 'number' ? `${deq.toFixed(4)} cm` : '—'}
                          </span>
                        </div>
                      </FormulaTooltipTrigger>
                      <FormulaTooltipTrigger
                        formulaId="plt_f_factor"
                        params={{ de: typeof deq === 'number' ? deq : '—', val: typeof factorF === 'number' ? factorF.toFixed(4) : '—' }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div className="plt-formula-row flex justify-between gap-2 cursor-help rounded px-2 py-1">
                          <span className="text-slate-400">
                            F = (De_mm / 50)^{typeof deq === 'number' && deq >= 4.5 && deq <= 5.5 ? '0.50' : '0.45'}
                          </span>
                          <span className="font-bold text-slate-100">
                            {typeof factorF === 'number' ? factorF.toFixed(4) : '—'}
                          </span>
                        </div>
                      </FormulaTooltipTrigger>
                      <FormulaTooltipTrigger
                        formulaId="plt_is_mpa"
                        params={{ p: numP ?? '—', de: typeof deq === 'number' ? deq : '—', val: typeof isMpa === 'number' ? isMpa.toFixed(4) : '—' }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div className="plt-formula-row flex justify-between gap-2 cursor-help rounded px-2 py-1">
                          <span className="text-slate-400">Is = P·1000 / De_mm²</span>
                          <span className="font-bold text-slate-100">
                            {typeof isMpa === 'number' ? `${isMpa.toFixed(4)} MPa` : '—'}
                          </span>
                        </div>
                      </FormulaTooltipTrigger>
                      <FormulaTooltipTrigger
                        formulaId="plt_is50"
                        params={{ isVal: typeof isMpa === 'number' ? isMpa.toFixed(4) : '—', f: typeof factorF === 'number' ? factorF.toFixed(4) : '—', val: typeof is50 === 'number' ? is50.toFixed(4) : '—' }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div className="plt-formula-row flex justify-between gap-2 border-t border-navy-800/40 pt-1.5 cursor-help rounded px-2 py-1">
                          <span className="text-slate-300 font-bold">Is(50) = F · Is (si 0.3W&lt;D&lt;W)</span>
                          <span className="font-black text-sky-600 dark:text-sky-400">
                            {typeof is50 === 'number' ? `${is50.toFixed(4)} MPa` : '—'}
                          </span>
                        </div>
                      </FormulaTooltipTrigger>
                      <FormulaTooltipTrigger
                        formulaId="plt_ucs"
                        params={{ is50: typeof is50 === 'number' ? is50.toFixed(4) : '—', k: typeof k === 'number' ? k : '—', val: typeof ucs === 'number' ? ucs.toFixed(2) : '—' }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div className="plt-formula-row flex justify-between gap-2 cursor-help rounded px-2 py-1">
                          <span className="text-slate-300 font-bold">
                            UCS = Is(50) × K ({typeof k === 'number' ? k : '—'})
                          </span>
                          <span className="text-sm font-black text-amber-600 dark:text-amber-400">
                            {typeof ucs === 'number' ? `${ucs.toFixed(2)} MPa` : '—'}
                          </span>
                        </div>
                      </FormulaTooltipTrigger>
                      <FormulaTooltipTrigger
                        formulaId="plt_isrm"
                        params={{ ucs: typeof ucs === 'number' ? ucs : undefined, val: isrm || '—' }}
                        position="top"
                        enabled={showFormulas}
                      >
                        <div
                          className={`mt-1.5 h-[34px] rounded-lg border-[1.5px] border-dashed px-2.5 flex items-center gap-2 font-sans cursor-help ${isrmInfo.surface}`}
                        >
                          <IsrmIcon size={15} className="shrink-0" aria-hidden="true" />
                          <span className="text-xs font-black truncate">
                            {isrm ? `${isrm}${denominacionIsrm ? `: ${denominacionIsrm}` : ''}` : 'Sin clasificación ISRM'}
                          </span>
                        </div>
                      </FormulaTooltipTrigger>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
