import { useState, useEffect, useMemo } from 'react';
import { Calendar, FileSpreadsheet, Layers, RefreshCw, AlertCircle } from 'lucide-react';
import { AuditWizardModal } from './ui/AuditWizardModal';
import { AuditDropzone } from './ui/AuditDropzone';
import { AuditProjectPicker } from './ui/AuditProjectPicker';
import { AuditCampaignChips } from './ui/AuditCampaignChips';
import { AuditColumnMapper } from './ui/AuditColumnMapper';
import { AuditConfirmSummary, type ConfirmSummaryItem } from './ui/AuditConfirmSummary';
import {
    buildBackendColumnConfig,
    buildMappingState,
    readWorkbookHeaderPreview,
    scoreSheetAndHeader,
    type ColumnMappingState,
    type SimpleMappingField,
    type SimpleWorkbookPreview,
} from './ui/workbookPreview';

export type ProjectType = 'ferrobamba' | 'chalco';

export interface VentanasColumnConfig {
    sheet: string;
    header_row_idx: number;
    column_map: Record<string, string>;
}

const VENTANAS_FIELDS: SimpleMappingField[] = [
    { key: 'celda', label: 'CELDA', canonicalHeader: 'CELDA', synonyms: ['CELDA', 'CELDA PADRE', 'ESTACION', 'VENTANA'], required: true },
    { key: 'campania', label: 'Campaña', canonicalHeader: 'Campaña', synonyms: ['CAMPANA', 'CAMPANIA', 'ANO', 'CAMPAIGN', 'YEAR'] },
    { key: 'nivel', label: 'Nivel', canonicalHeader: 'Nivel', synonyms: ['NIVEL', 'LEVEL'] },
    { key: 'sector_geotecnico', label: 'Sector Geotécnico', canonicalHeader: 'sector_geotecnico', synonyms: ['SECTOR GEOTECNICO', 'SECTOR GEOTECNICOS', 'SECT GEOT', 'SECTOR'] },
    { key: 'dist_celda', label: 'Dist.Celda', canonicalHeader: 'Dist.Celda', synonyms: ['DIST CELDA', 'DISTANCIA CELDA', 'LONGITUD CELDA', 'DISTCELDA'] },
    { key: 'fecha', label: 'FECHA', canonicalHeader: 'FECHA', synonyms: ['FECHA', 'FECHA MAPEO', 'DATE'] },
    { key: 'geotecnico', label: 'GEOTECNICO', canonicalHeader: 'GEOTECNICO', synonyms: ['GEOTECNICO', 'MAPEADOR', 'GEOLOGO', 'RESPONSABLE'] },
    { key: 'lito1', label: 'Lito 1', canonicalHeader: 'Lito 1', synonyms: ['LITO 1', 'LITOLOGIA 1', 'LITHO 1'] },
    { key: 'lito2', label: 'Lito 2', canonicalHeader: 'Lito 2', synonyms: ['LITO 2', 'LITOLOGIA 2', 'LITHO 2'] },
    { key: 'lito3', label: 'Lito 3', canonicalHeader: 'Lito 3', synonyms: ['LITO 3', 'LITOLOGIA 3', 'LITHO 3'] },
    { key: 'unidad_lito', label: 'Unidad Litologica', canonicalHeader: 'Unidad Litologica', synonyms: ['UNIDAD LITOLOGICA', 'TIPO LITOLOGICO', 'GRUPO LITOLOGICO'] },
    { key: 'rqd76', label: "RQD '76", canonicalHeader: "RQD  '76", synonyms: ['RQD 76'] },
    { key: 'rqd89', label: "RQD '89", canonicalHeader: "RQD '89", synonyms: ['RQD 89'] },
    { key: 'rmr76', label: "RMR '76", canonicalHeader: "RMR '76", synonyms: ['RMR 76'] },
    { key: 'rmr89', label: "RMR '89", canonicalHeader: "RMR '89", synonyms: ['RMR 89'] },
    { key: 'gsi76', label: "GSI VISUAL '76", canonicalHeader: "GSI VISUAL  '76", synonyms: ['GSI VISUAL 76', 'GSI 76'] },
    { key: 'gsi89', label: "GSI VISUAL '89", canonicalHeader: "GSI VISUAL '89", synonyms: ['GSI VISUAL 89', 'GSI 89'] },
    { key: 'dist_estr', label: 'Dist. de estr.', canonicalHeader: 'Dist. de estr.', synonyms: ['DIST DE ESTR', 'DISTANCIA ESTRUCTURA', 'DISTANCIA DE ESTRUCTURA', 'DIST ESTR'] },
    { key: 'tipo', label: 'TIPO', canonicalHeader: 'TIPO', synonyms: ['TIPO', 'TIPO ESTRUCTURA', 'TIPO DE ESTRUCTURA', 'TIPO DE ESTRUCT'] },
    { key: 'dip', label: 'DIP (Estación)', canonicalHeader: 'DIP', synonyms: ['DIP', 'DIP HW'] },
    { key: 'dip_dir', label: 'DIP DIRECTION', canonicalHeader: 'DIP DIR', synonyms: ['DIP DIR', 'DIP DIRECTION', 'DIPDIR', 'DIR BUZAMIENTO'] },
    { key: 'jrc', label: 'JRC', canonicalHeader: 'JRC', synonyms: ['JRC', 'JRC 10'] },
    { key: 'abertura', label: 'ABERTURA mm.', canonicalHeader: 'ABERTURA mm.', synonyms: ['ABERTURA MM', 'ABERTURA'] },
    { key: 'espesor', label: 'ESPESOR mm.', canonicalHeader: 'ESPESOR mm.', synonyms: ['ESPESOR MM', 'ESPESOR'] },
];

interface BulkImportWizardProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (payload: {
        file: File;
        proyecto: ProjectType;
        campaigns: string[];
        config?: VentanasColumnConfig;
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

export default function BulkImportWizard({ isOpen, onClose, onConfirm }: BulkImportWizardProps) {
    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [file, setFile] = useState<File | null>(null);
    const [proyecto, setProyecto] = useState<ProjectType>('ferrobamba');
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
        if (!picked.name.toLowerCase().endsWith('.xlsx')) {
            setFile(null);
            setPreview(null);
            setMapState(null);
            setErrorMsg('Solo se admiten archivos .xlsx (Excel 2007+).');
            return;
        }
        setErrorMsg(null);
        setFile(picked);
        setLoadingPreview(true);
        try {
            const p = await readWorkbookHeaderPreview(picked, 10);
            setPreview(p);
            const best = scoreSheetAndHeader(p, VENTANAS_FIELDS, /mapeo|celda|geomec|bd/i);
            setMapState(buildMappingState(p, best.sheetName, VENTANAS_FIELDS, best.headerRowIdx));
        } catch {
            setPreview(null);
            setMapState(null);
            setErrorMsg('No se pudieron leer las hojas del archivo Excel.');
        } finally {
            setLoadingPreview(false);
        }
    };

    const missingReq = mapState
        ? VENTANAS_FIELDS.filter((f) => f.required && mapState.mappings[f.key] === undefined).length
        : 0;
    const mappedCount = mapState
        ? VENTANAS_FIELDS.filter((f) => mapState.mappings[f.key] !== undefined).length
        : 0;

    const handleNext = () => {
        if (step < 3) {
            setStep((step + 1) as 2 | 3);
        } else if (file) {
            onConfirm({
                file,
                proyecto,
                campaigns,
                config: mapState ? buildBackendColumnConfig(mapState, VENTANAS_FIELDS) : undefined,
            });
        }
    };

    const summaryItems: ConfirmSummaryItem[] = [
        {
            label: 'Planilla Excel',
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
            label: 'Hoja y columnas',
            value: mapState ? mapState.sheetName : 'Autodetección',
            badge: mapState ? `${mappedCount}/${VENTANAS_FIELDS.length} col` : undefined,
            tone: 'accent',
        },
        {
            label: 'Campañas a visualizar',
            value: campaigns.length === 0 ? 'Todas las campañas' : campaigns.join(', '),
            icon: <Calendar size={16} aria-hidden="true" />,
            tone: 'accent',
            fullWidth: true,
        },
    ];

    return (
        <AuditWizardModal
            isOpen={isOpen}
            onClose={onClose}
            title="Importar Ventanas de Mapeo"
            subtitle="Carga la planilla, verifica el mapeo de columnas y confirma."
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
                        label="Proyecto geológico (catálogo litológico)"
                        value={proyecto}
                        onChange={(v) => setProyecto(v as ProjectType)}
                    />

                    <AuditCampaignChips
                        label="Campañas a visualizar"
                        years={yearOptions}
                        selectedYears={campaigns}
                        onChange={setCampaigns}
                    />

                    <div className="space-y-1.5">
                        <AuditDropzone
                            label="Archivo Excel de Celdas (.xlsx)"
                            size="lg"
                            accept=".xlsx"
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
                            <span>No se pudo previsualizar la hoja. El servidor leerá la primera hoja automáticamente al iniciar.</span>
                        </div>
                    ) : (
                        <>
                            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 font-semibold">
                                Verifica la hoja y el mapeo de columnas principales detectadas antes de iniciar la revisión.
                            </div>
                            <AuditColumnMapper
                                title="Mapeo Geomecánico (Ventanas)"
                                fileName={file?.name || ''}
                                icon={<FileSpreadsheet size={18} aria-hidden="true" />}
                                sheets={preview.sheets}
                                fields={VENTANAS_FIELDS}
                                state={mapState}
                                defaultExpanded
                                onSheetChange={(sname) =>
                                    setMapState(buildMappingState(preview, sname, VENTANAS_FIELDS))
                                }
                                onHeaderRowChange={(rowIdx) =>
                                    setMapState(buildMappingState(preview, mapState.sheetName, VENTANAS_FIELDS, rowIdx))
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
                    title="Listo para iniciar revisión de ventanas"
                    subtitle="La planilla y las asignaciones de columnas se procesarán en segundo plano."
                    items={summaryItems}
                />
            )}
        </AuditWizardModal>
    );
}
