import { useState, useEffect, useMemo } from 'react';
import { Calendar, FileSpreadsheet, Layers, RefreshCw, Sliders, AlertCircle } from 'lucide-react';
import { AuditWizardModal } from '../ui/AuditWizardModal';
import { AuditDropzone } from '../ui/AuditDropzone';
import { AuditProjectPicker } from '../ui/AuditProjectPicker';
import { AuditCampaignChips } from '../ui/AuditCampaignChips';
import { AuditColumnMapper } from '../ui/AuditColumnMapper';
import { AuditConfirmSummary, type ConfirmSummaryItem } from '../ui/AuditConfirmSummary';
import {
    buildBackendColumnConfig,
    buildMappingState,
    readWorkbookHeaderPreview,
    scoreSheetAndHeader,
    type ColumnMappingState,
    type SimpleMappingField,
    type SimpleWorkbookPreview,
} from '../ui/workbookPreview';

export type PltProjectType = 'ferrobamba' | 'chalco';

export interface PltIrregColumnConfig {
    sheet: string;
    header_row_idx: number;
    column_map: Record<string, string>;
}

const PLT_IRREG_FIELDS: SimpleMappingField[] = [
    { key: 'campania', label: 'Campaña', canonicalHeader: 'CAMPANA SRK', synonyms: ['CAMPANA SRK', 'CAMPANA', 'CAMPANIA', 'ANO', 'CAMPAIGN', 'YEAR'] },
    { key: 'fecha_ensayo', label: 'Fecha de ensayo', canonicalHeader: 'FECHA DE ENSAYO', synonyms: ['FECHA DE ENSAYO2', 'FECHA DE ENSAYO', 'FECHA ENSAYO', 'FECHA', 'DATE'] },
    { key: 'tipo_ensayo', label: 'Tipo de ensayo', canonicalHeader: 'TIPO DE ENSAYO', synonyms: ['TIPO DE ENSAYO', 'TIPO ENSAYO', 'TEST TYPE'] },
    { key: 'ejecutado_por', label: 'Ejecutado por', canonicalHeader: 'EJECUTADO POR', synonyms: ['EJECUTADO POR', 'EJECUCION DE ENSAYO', 'TESTED BY'] },
    { key: 'zona_muestreo', label: 'Zona de muestreo', canonicalHeader: 'ZONA DE MUESTREO', synonyms: ['ZONA DE MUESTREO', 'ZONA MUESTREO', 'ZONA DE MAPEO', 'ZONA MAPEO', 'ZONA'] },
    { key: 'nivel', label: 'Nivel', canonicalHeader: 'NIVEL', synonyms: ['NIVEL', 'LEVEL'] },
    { key: 'celda_mapeo', label: 'Celda de mapeo', canonicalHeader: 'CELDA DE MAPEO', synonyms: ['CELDA DE MAPEO', 'CELDA', 'ESTACION'], required: true },
    { key: 'muestra', label: 'Muestra', canonicalHeader: 'MUESTRA', synonyms: ['MUESTRA', 'LETRA MUESTRA', 'SAMPLE'], required: true },
    { key: 'codigo_muestra', label: 'Código de muestra', canonicalHeader: 'CODIGO DE MUESTRA', synonyms: ['CODIGO DE MUESTRA', 'CODIGO MUESTRA', 'COD MUESTRA', 'ID MUESTRA', 'SAMPLE CODE'] },
    { key: 'litologia_1', label: 'Litología 1', canonicalHeader: 'LITOLOGIA 1', synonyms: ['LITOLOGIA 1', 'LITO 1', 'LITHO 1'] },
    { key: 'litologia_2', label: 'Litología 2', canonicalHeader: 'LITOLOGIA 2', synonyms: ['LITOLOGIA 2', 'LITO 2', 'LITHO 2'] },
    { key: 'litologia_3', label: 'Litología 3', canonicalHeader: 'LITOLOGIA 3', synonyms: ['LITOLOGIA 3', 'LITO 3', 'LITHO 3'] },
    { key: 'tipo_litologico', label: 'Tipo litológico', canonicalHeader: 'TIPO LITOLOGICO', synonyms: ['TIPO LITOLOGICO', 'TIPO LITOLICO', 'GRUPO LITOLOGICO', 'UNIDAD LITOLOGICA'] },
    { key: 'este', label: 'Este (m)', canonicalHeader: 'ESTE (M)', synonyms: ['ESTE M', 'ESTE', 'EAST', 'EASTING'] },
    { key: 'norte', label: 'Norte (m)', canonicalHeader: 'NORTE (M)', synonyms: ['NORTE M', 'NORTE', 'NORTH', 'NORTHING'] },
    { key: 'elevacion', label: 'Elevación (msnm)', canonicalHeader: 'ELEVACION (MSNM)', synonyms: ['ELEVACION MSNM', 'ELEVACION', 'ELEVATION', 'COTA', 'RL', 'MSNM'] },
    { key: 'espesor_d', label: 'Espesor D (cm)', canonicalHeader: 'ESPESOR D (CM)', synonyms: ['ESPESOR D CM', 'ESPESOR D', 'ESPESOR', 'D CM', 'D'], required: true },
    { key: 'longitud_l', label: 'Longitud L (cm)', canonicalHeader: 'LONGITUD L (CM)', synonyms: ['LONGITUD L CM', 'LONGITUD L', 'LONGITUD', 'L CM', 'L'] },
    { key: 'ancho_w1', label: 'Ancho W1 (cm)', canonicalHeader: 'ANCHO W1 (CM)', synonyms: ['ANCHO W1 CM', 'ANCHO W1', 'W1 CM', 'W1'] },
    { key: 'ancho_w2', label: 'Ancho W2 (cm)', canonicalHeader: 'ANCHO W2 (CM)', synonyms: ['ANCHO W2 CM', 'ANCHO W2', 'W2 CM', 'W2'] },
    { key: 'ancho_w', label: 'Ancho W (cm)', canonicalHeader: 'ANCHO W (CM)', synonyms: ['ANCHO W CM', 'ANCHO W', 'W CM', 'W'] },
    { key: 'muestra_valida_long', label: 'Muestra válida - longitud', canonicalHeader: 'MUESTRA VALIDA - LONGITUD', synonyms: ['MUESTRA VALIDA LONGITUD', 'VALIDA LONGITUD', 'VERIF LONGITUD', 'VERIF DE LONGITUD'] },
    { key: 'muestra_valida_ancho', label: 'Muestra válida - ancho', canonicalHeader: 'MUESTRA VALIDA - ANCHO', synonyms: ['MUESTRA VALIDA ANCHO', 'MUESTRA VALIDA ANCHP', 'VALIDA ANCHO', 'VERIF ANCHO'] },
    { key: 'fuerza_p', label: 'Fuerza P (kN)', canonicalHeader: 'FUERZA P (KN)', synonyms: ['FUERZA P KN', 'FUERZA P', 'FUERZA', 'CARGA P KN', 'CARGA P', 'P KN', 'P INSTR KN'], required: true },
    { key: 'direccion_rotura', label: 'Dirección de rotura', canonicalHeader: 'DIRECCION DE ROTURA', synonyms: ['DIRECCION DE ROTURA', 'DIRECCION DE RUPTURA', 'DIRECCION ROTURA', 'DIR ROTURA'] },
    { key: 'tipo_fractura', label: 'Tipo de fractura', canonicalHeader: 'TIPO DE FRACTURA', synonyms: ['TIPO DE FRACTURA', 'TIPO FRACTURA', 'TIPO DE ROTURA', 'TIPO ROTURA'] },
    { key: 'diametro_equiv', label: 'Diámetro equiv. (cm)', canonicalHeader: 'DIAMETRO EQUIVALENTE (CM)', synonyms: ['DIAMETRO EQUIVALENTE CM', 'DIAMETRO EQUIVALENTE', 'DIAM EQUIV', 'DE CM'] },
    { key: 'f', label: 'Factor F', canonicalHeader: 'F', synonyms: ['F', 'FACTOR F', 'FACT CORR', 'FACTOR DE CORRECCION'] },
    { key: 'is_mpa', label: 'Is (MPa)', canonicalHeader: 'IS (MPA)', synonyms: ['IS MPA', 'IS'] },
    { key: 'is50_mpa', label: 'Is(50) (MPa)', canonicalHeader: 'IS(50) (MPA)', synonyms: ['IS 50 MPA', 'IS50 MPA', 'IS50', 'IS 50'] },
    { key: 'factor_k', label: 'Factor K', canonicalHeader: 'FACTOR DE CONVERSION K', synonyms: ['FACTOR DE CONVERSION K', 'FACTOR CONVERSION K', 'FACTOR DE CONVERSION', 'FACTOR CONVERSION', 'FACTOR K', 'K'] },
    { key: 'ucs_mpa', label: 'UCS (MPa)', canonicalHeader: 'RCS/UCS (MPA)', synonyms: ['RCS UCS MPA', 'RCS MPA', 'UCS MPA', 'RCU MPA', 'RCS', 'UCS', 'RCU'] },
    { key: 'resistencia_isrm', label: 'Resistencia ISRM', canonicalHeader: 'RESISTENCIA ISRM', synonyms: ['RESISTENCIA ISRM', 'ISRM INDICE R', 'INDICE ISRM', 'ISRM'] },
    { key: 'observaciones', label: 'Observaciones', canonicalHeader: 'OBSERVACIONES', synonyms: ['OBSERVACIONES', 'OBSERVACION', 'COMENTARIOS', 'COMENTARIO', 'OBS'] },
];

interface PltImportWizardProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (payload: {
        file: File;
        tolerance: number;
        proyecto: PltProjectType;
        campaigns: string[];
        config?: PltIrregColumnConfig;
    }) => void;
}

function buildDefaultYears(): string[] {
    const cur = new Date().getFullYear();
    const out: string[] = [];
    for (let y = 2019; y <= cur; y += 1) out.push(String(y));
    return out;
}

function fmtSize(file: File | null): string | undefined {
    if (!file) return undefined;
    return file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
}

export default function PltImportWizard({ isOpen, onClose, onConfirm }: PltImportWizardProps) {
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [file, setFile] = useState<File | null>(null);
    const [proyecto, setProyecto] = useState<PltProjectType>('ferrobamba');
    const [tolerance, setTolerance] = useState<number>(0.1);
    const [campaigns, setCampaigns] = useState<string[]>([]);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [preview, setPreview] = useState<SimpleWorkbookPreview | null>(null);
    const [loadingPreview, setLoadingPreview] = useState<boolean>(false);
    const [mapState, setMapState] = useState<ColumnMappingState | null>(null);
    const yearOptions = useMemo(() => buildDefaultYears(), []);

    useEffect(() => {
        if (!isOpen) {
            setStep(1);
            setFile(null);
            setProyecto('ferrobamba');
            setTolerance(0.1);
            setCampaigns([]);
            setErrorMsg(null);
            setPreview(null);
            setLoadingPreview(false);
            setMapState(null);
        }
    }, [isOpen]);

    const handleFileSelect = async (picked: File | null) => {
        if (!picked) {
            setFile(null);
            setErrorMsg(null);
            setPreview(null);
            setMapState(null);
            return;
        }
        const name = picked.name.toLowerCase();
        if (!name.endsWith('.xlsx') && !name.endsWith('.xlsm') && !name.endsWith('.xls')) {
            setFile(null);
            setPreview(null);
            setMapState(null);
            setErrorMsg('Solo se admiten archivos .xlsx, .xlsm o .xls.');
            return;
        }
        setErrorMsg(null);
        setFile(picked);
        setLoadingPreview(true);
        try {
            const p = await readWorkbookHeaderPreview(picked, 12);
            setPreview(p);
            const best = scoreSheetAndHeader(p, PLT_IRREG_FIELDS, /plt|ensayo|irregular/i);
            setMapState(buildMappingState(p, best.sheetName, PLT_IRREG_FIELDS, best.headerRowIdx));
        } catch {
            setPreview(null);
            setMapState(null);
            setErrorMsg('No se pudieron leer las hojas del archivo Excel.');
        } finally {
            setLoadingPreview(false);
        }
    };

    const missingReq = mapState
        ? PLT_IRREG_FIELDS.filter((f) => f.required && mapState.mappings[f.key] === undefined).length
        : 0;
    const mappedCount = mapState
        ? PLT_IRREG_FIELDS.filter((f) => mapState.mappings[f.key] !== undefined).length
        : 0;

    const handleNext = () => {
        if (step < 3) {
            setStep((step + 1) as 2 | 3);
        } else if (file) {
            onConfirm({
                file,
                tolerance,
                proyecto,
                campaigns,
                config: mapState ? buildBackendColumnConfig(mapState, PLT_IRREG_FIELDS) : undefined,
            });
        }
    };

    const summaryItems: ConfirmSummaryItem[] = [
        {
            label: 'Planilla PLT Irregulares',
            value: file?.name || '—',
            badge: fmtSize(file),
            tone: 'emerald',
            fullWidth: true,
        },
        {
            label: 'Proyecto',
            value: proyecto === 'ferrobamba' ? 'Ferrobamba' : 'Chalcobamba',
            icon: <Layers size={16} aria-hidden="true" />,
            tone: 'accent',
        },
        {
            label: 'Tolerancia numérica',
            value: `± ${tolerance.toFixed(2)}`,
            icon: <Sliders size={16} aria-hidden="true" />,
            tone: 'accent',
        },
        {
            label: 'Hoja y columnas',
            value: mapState ? mapState.sheetName : 'Autodetección',
            badge: mapState ? `${mappedCount}/${PLT_IRREG_FIELDS.length} col` : undefined,
            tone: 'accent',
        },
        {
            label: 'Campañas a visualizar',
            value: campaigns.length === 0 ? 'Todas las campañas' : campaigns.join(', '),
            icon: <Calendar size={16} aria-hidden="true" />,
            tone: 'accent',
        },
    ];

    return (
        <AuditWizardModal
            isOpen={isOpen}
            onClose={onClose}
            title="Importar PLT Irregulares"
            subtitle="Configura parámetros, verifica el mapeo de columnas y confirma."
            icon={<FileSpreadsheet size={18} aria-hidden="true" />}
            step={step}
            maxWidthClass="max-w-4xl"
            isBusy={loadingPreview}
            canNext={!loadingPreview && (step === 1 ? Boolean(file) : step === 2 ? missingReq === 0 : Boolean(file))}
            nextHint={step === 2 && missingReq > 0 ? `Faltan ${missingReq} columna(s) obligatoria(s).` : null}
            onBack={() => setStep((step - 1) as 1 | 2)}
            onNext={handleNext}
        >
            {step === 1 && (
                <div className="space-y-4">
                    <AuditProjectPicker
                        label="Proyecto (factor K y litologías)"
                        value={proyecto}
                        onChange={(v) => setProyecto(v as PltProjectType)}
                    />

                    <div className="p-3.5 rounded-xl bg-navy-900/60 border border-navy-800 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <label htmlFor="plt-tolerance-range" className="inline-flex items-center gap-2 text-slate-200 font-bold">
                                <Sliders size={14} className="audit-accent-text" aria-hidden="true" />
                                <span>Tolerancia numérica</span>
                            </label>
                            <span className="font-mono font-bold audit-accent-chip px-2 py-0.5 rounded-md">
                                ± {tolerance.toFixed(2)}
                            </span>
                        </div>
                        <input
                            id="plt-tolerance-range"
                            type="range"
                            min="0.01"
                            max="0.5"
                            step="0.01"
                            value={tolerance}
                            onChange={(e) => setTolerance(parseFloat(e.target.value))}
                            className="w-full h-1.5 bg-navy-800 rounded-lg appearance-none cursor-pointer accent-violet-600"
                        />
                        <p className="text-xs text-slate-400">
                            Margen admitido al verificar W, De, Is, Is(50), K y UCS.
                        </p>
                    </div>

                    <AuditCampaignChips
                        label="Campañas a visualizar"
                        years={yearOptions}
                        selectedYears={campaigns}
                        onChange={setCampaigns}
                    />

                    <div className="space-y-1.5">
                        <AuditDropzone
                            label="Planilla PLT Irregulares (.xlsx, .xlsm, .xls)"
                            size="lg"
                            accept=".xlsx,.xlsm,.xls"
                            file={file}
                            onFileSelect={handleFileSelect}
                            required
                            error={errorMsg}
                            disabled={loadingPreview}
                        />
                        {loadingPreview && (
                            <p role="status" className="text-xs audit-accent-text font-semibold flex items-center justify-center gap-1.5">
                                <RefreshCw size={12} className="animate-spin" aria-hidden="true" />
                                Leyendo hojas y encabezados...
                            </p>
                        )}
                    </div>
                </div>
            )}

            {step === 2 && (
                <div className="space-y-4">
                    {!mapState || !preview ? (
                        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2 font-semibold">
                            <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
                            <span>No se pudo previsualizar la hoja. El servidor detectará las columnas automáticamente al iniciar.</span>
                        </div>
                    ) : (
                        <>
                            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 font-semibold">
                                Verifica que cada columna esperada coincida con la columna real de la planilla PLT.
                            </div>
                            <AuditColumnMapper
                                title="Ensayos PLT Irregulares"
                                fileName={file?.name || ''}
                                icon={<FileSpreadsheet size={18} aria-hidden="true" />}
                                sheets={preview.sheets}
                                fields={PLT_IRREG_FIELDS}
                                state={mapState}
                                defaultExpanded
                                onSheetChange={(sname) =>
                                    setMapState(buildMappingState(preview, sname, PLT_IRREG_FIELDS))
                                }
                                onHeaderRowChange={(rowIdx) =>
                                    setMapState(buildMappingState(preview, mapState.sheetName, PLT_IRREG_FIELDS, rowIdx))
                                }
                                onMappingChange={(fieldKey, colIdx) => {
                                    setMapState((prev) => {
                                        if (!prev) return prev;
                                        const next = { ...prev.mappings };
                                        if (colIdx === null) delete next[fieldKey];
                                        else next[fieldKey] = colIdx;
                                        return { ...prev, mappings: next };
                                    });
                                }}
                            />
                        </>
                    )}
                </div>
            )}

            {step === 3 && (
                <AuditConfirmSummary
                    title="Listo para iniciar revisión PLT"
                    subtitle="La planilla y las asignaciones de columnas se validarán en el servidor."
                    items={summaryItems}
                />
            )}
        </AuditWizardModal>
    );
}
